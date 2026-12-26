import { V5_SURVEYS, showDetail } from "../../js/v5-surveys.js";
import { jsonResponse, sanitizePlainText } from "./_shared.js";
import { playerScope } from "./player.js";

const prefix = request => "v5_survey:" + playerScope(request) + ":";

export async function onRequestPost({ request, env }) {
  const { deviceId, survey, choice, detail = "", note, check } = await request.json().catch(() => null) || {};
  if (typeof deviceId !== "string" || !/^d_[a-z0-9]{6,32}$/.test(deviceId) ||
      typeof survey !== "string" || !Object.hasOwn(V5_SURVEYS, survey) ||
      (check !== undefined && (check !== true || survey !== "return_v51"))) {
    return jsonResponse({ error: "invalid_response" }, 400);
  }
  const db = env?.STATS_DB;
  if (!db) return jsonResponse({ error: "storage_unavailable" }, 503);
  if (survey === "return_v51") {
    const today = new Date(Date.now()+8*3600000).toISOString().slice(0,10);
    const start = "activity_v1:" + playerScope(request) + ":";
    const played = await db.prepare(
      "SELECT 1 FROM kv_json WHERE key>=? AND key<? AND substr(key,?)=? AND value IN ('\"scene\"','\"game\"','\"quest\"') LIMIT 1"
    ).bind(start,start+today,start.length+12,deviceId).first();
    if (check) return jsonResponse({eligible:!!played});
    if (!played) return jsonResponse({error:"not_returning"},403);
  }
  if (typeof choice !== "string" || !Object.hasOwn(V5_SURVEYS[survey].choices, choice) ||
      typeof detail !== "string" || (detail && (!Object.hasOwn(V5_SURVEYS[survey].options, detail) ||
        !showDetail(survey,choice)))) {
    return jsonResponse({ error: "invalid_response" }, 400);
  }

  const key = prefix(request) + survey + ":" + deviceId;
  const answer = { choice, detail, note: sanitizePlainText(note, 150) };
  const result = await db.prepare("INSERT OR IGNORE INTO kv_json (key,value,updated_at) VALUES (?,?,?)")
    .bind(key, JSON.stringify(answer), Date.now()).run();
  if (result.meta.changes) return jsonResponse({ choice });
  const saved = await db.prepare("SELECT value FROM kv_json WHERE key = ?").bind(key).first();
  return jsonResponse({ choice: JSON.parse(saved.value).choice });
}

export async function readV5Surveys(db, request) {
  const totals = Object.fromEntries(Object.keys(V5_SURVEYS).map(id =>
    [id, { total: 0, counts: {}, details: {}, notes: [] }]));
  if (!db) return totals;
  const start = prefix(request);
  const { results } = await db.prepare(
    "SELECT key, value, updated_at FROM kv_json WHERE key >= ? AND key < ? ORDER BY updated_at DESC"
  ).bind(start, start + "~").all();
  for (const row of results) {
    const survey = row.key.slice(start.length).split(":")[0];
    const { choice, detail, note } = JSON.parse(row.value);
    const group = totals[survey];
    group.total++;
    group.counts[choice] = (group.counts[choice] || 0) + 1;
    if (detail) group.details[detail] = (group.details[detail] || 0) + 1;
    if (note) group.notes.push({ choice, detail, note, createdAt: row.updated_at });
  }
  return totals;
}
