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

  const answers = {};
  for (const { id, choices } of INTERVIEW_QUESTIONS) {
    const answer = body.answers?.[id];
    if (typeof answer !== "string" || !Object.hasOwn(choices, answer)) {
      return jsonResponse({ error: "invalid_response" }, 400);
    }
    answers[id] = answer;
  }

  for (const field of ["frictionNote", "shareNote", "proposal"]) {
    if (body[field] !== undefined && typeof body[field] !== "string") {
      return jsonResponse({ error: "invalid_response" }, 400);
    }
  }

  const db = env?.STATS_DB;
  if (!db) return jsonResponse({ error: "storage_unavailable" }, 503);
  const response = {
    answers,
    frictionNote: sanitizePlainText(body.frictionNote, 150),
    shareNote: answers.share === "considered" ? sanitizePlainText(body.shareNote, 150) : "",
    proposal: sanitizePlainText(body.proposal, 150),
  };
  try {
    await db.prepare("INSERT OR IGNORE INTO kv_json (key, value, updated_at) VALUES (?, ?, ?)")
      .bind(interviewPrefix(request) + body.deviceId, JSON.stringify(response), Date.now())
      .run();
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
    const { answers, frictionNote, shareNote, proposal } = JSON.parse(row.value);
    const deviceId = row.key.slice(prefix.length);
    const createdAt = row.updated_at;
    summary.total++;
    for (const { id } of INTERVIEW_QUESTIONS) counts[id][answers[id]]++;
    if (proposal) summary.proposals.push({ deviceId, createdAt, proposal });
    if (frictionNote || shareNote) summary.notes.push({ deviceId, createdAt, frictionNote, shareNote });
  }
  return summary;
}
