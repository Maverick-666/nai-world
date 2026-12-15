import { INTERVIEW_QUESTIONS } from "../../js/player-interview.js";
import { jsonResponse, sanitizePlainText } from "./_shared.js";

const DEVICE_ID = /^d_[a-z0-9]{6,32}$/;

function interviewPrefix(request) {
  const scope = new URL(request.url).hostname === "nai-world.pages.dev" ? "prod" : "preview";
  return `player_interview_v1:${scope}:`;
}

export async function onRequestPost({ request, env }) {
  const body = await request.json().catch(() => null);
  if (typeof body?.deviceId !== "string" || !DEVICE_ID.test(body.deviceId)) {
    return jsonResponse({ error: "invalid_response" }, 400);
  }

  const { deviceId, supplementId } = body;
  const extra = body.action === "supplement";
  const invalid = () => jsonResponse({ error: "invalid_response" }, 400);
  if (extra && body.answers !== undefined) return invalid();
  if ((extra || supplementId !== undefined) &&
      (typeof supplementId !== "string" || !/^[a-f0-9]{36}$/.test(supplementId))) return invalid();
  const notes = {};
  for (const field of ["frictionNote", "shareNote", "proposal"]) {
    if (body[field] !== undefined && typeof body[field] !== "string") return invalid();
    notes[field] = sanitizePlainText(body[field], 150);
  }

  const db = env?.STATS_DB;
  if (!db) return jsonResponse({ error: "storage_unavailable" }, 503);
  const key = interviewPrefix(request) + deviceId;
  try {
    if (extra) {
      const row = await db.prepare("SELECT value FROM kv_json WHERE key=?").bind(key).first();
      const saved = row && JSON.parse(row.value);
      const conflict = () => jsonResponse({ error: "supplement_unavailable" }, 409);
      if (saved?.supplementId !== supplementId) return conflict();
      if (saved.answers.share !== "considered") notes.shareNote = "";
      if (!Object.values(notes).some(Boolean)) return invalid();
      if (saved.extraAt) {
        // 网络中断后重发同一份补充，不改动礼物提案的首提时间。
        return Object.keys(notes).every(k => notes[k] === saved[k]) ? jsonResponse({ ok: true }) : conflict();
      }
      const written = await db.prepare(
        "UPDATE kv_json SET value=json_patch(value,?) WHERE key=? AND value=? RETURNING key"
      ).bind(JSON.stringify({ ...notes, extraAt: Date.now() }), key, row.value).first();
      return written ? jsonResponse({ ok: true }) : conflict();
    }

    const answers = {};
    for (const { id, choices } of INTERVIEW_QUESTIONS) {
      const answer = body.answers?.[id];
      if (typeof answer !== "string" || !Object.hasOwn(choices, answer)) return invalid();
      answers[id] = answer;
    }
    // 旧版仍可一次提交全部内容，新版五题与补充分开保存。
    if (supplementId && Object.values(notes).some(Boolean)) return invalid();
    if (answers.share !== "considered") notes.shareNote = "";
    const response = { answers, ...notes, supplementId };
    const inserted = await db.prepare("INSERT OR IGNORE INTO kv_json (key, value, updated_at) VALUES (?, ?, ?) RETURNING key")
      .bind(key, JSON.stringify(response), Date.now()).first();
    if (supplementId) {
      const saved = inserted ? response : JSON.parse((await db.prepare("SELECT value FROM kv_json WHERE key=?").bind(key).first()).value);
      const allowExtra = saved.supplementId === supplementId && !saved.extraAt;
      return jsonResponse({ ok: true, allowExtra, askShare: allowExtra && saved.answers.share === "considered" });
    }
  } catch {
    return jsonResponse({ error: "storage_unavailable" }, 503);
  }
  return jsonResponse({ ok: true });
}

export async function readPlayerInterview(db, request) {
  const counts = Object.fromEntries(INTERVIEW_QUESTIONS.map(({ id, choices }) => [
    id, Object.fromEntries(Object.keys(choices).map(choice => [choice, 0])),
  ]));
  const summary = { total: 0, counts, proposals: [], notes: [] };
  if (!db) return summary;

  const prefix = interviewPrefix(request);
  const { results } = await db.prepare(
    "SELECT key, value, updated_at FROM kv_json WHERE key >= ? AND key < ? ORDER BY updated_at, rowid"
  ).bind(prefix, prefix + "~").all();

  for (const row of results) {
    const { answers, frictionNote, shareNote, proposal, extraAt } = JSON.parse(row.value);
    const deviceId = row.key.slice(prefix.length);
    const createdAt = extraAt || row.updated_at;
    summary.total++;
    for (const { id } of INTERVIEW_QUESTIONS) counts[id][answers[id]]++;
    if (proposal) summary.proposals.push({ deviceId, createdAt, proposal });
    if (frictionNote || shareNote) summary.notes.push({ deviceId, createdAt, frictionNote, shareNote });
  }
  summary.proposals.sort((a,b) => a.createdAt - b.createdAt);
  summary.notes.sort((a,b) => a.createdAt - b.createdAt);
  return summary;
}
