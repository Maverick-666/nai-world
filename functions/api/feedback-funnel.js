import { jsonResponse } from "./_shared.js";
import { playerScope } from "./player.js";

const surveys = { interview: "player_interview_v1", rework: "rework_survey_v2" };
const open = ["source", "device", "lag_v5", "laugh_v5", "performance_v51", "return_v51"];
const entries = [...open, "trial", "invite", "comparison"];
const allowed = ["eligible", "shown", "clicked", "started", "completed"];
const prefix = (request, survey) => "funnel_v1:" + playerScope(request) + ":" + survey + ":";

export async function onRequestPost({ request, env }) {
  const { deviceId, survey, stages } = await request.json().catch(() => null) || {};
  if (typeof deviceId !== "string" || !/^d_[a-z0-9]{6,32}$/.test(deviceId) ||
      typeof survey !== "string" || (!Object.hasOwn(surveys, survey) && !entries.includes(survey)) ||
      !Array.isArray(stages) || !stages.length || stages.length > allowed.length ||
      !stages.every(s => allowed.includes(s))) return jsonResponse({ error: "invalid_event" }, 400);

  if (!open.includes(survey)) return jsonResponse({ error: "survey_archived" }, 410);

  const data = Object.fromEntries(stages.map(s => [s, 1]));
  // 只合并到达过的节点，避免多个标签页或迟到的请求把进度覆盖回去。
  await env.STATS_DB.prepare(
    "INSERT INTO kv_json (key,value,updated_at) VALUES (?,?,?) " +
    "ON CONFLICT(key) DO UPDATE SET value=json_patch(kv_json.value,excluded.value)"
  ).bind(prefix(request,survey) + deviceId, JSON.stringify(data), Date.now()).run();
  return jsonResponse({ ok: true });
}

export async function readFunnels(db, request) {
  if (!db) return {};
  const totals = {};
  for (const [survey, response] of Object.entries(surveys)) {
    const start = prefix(request,survey);
    // 成功数仅来自实际答卷，未点邀请而自行作答的单列。
    const { results } = await db.prepare(`
      WITH events AS (
        SELECT json_extract(f.value,'$.eligible') eligible, json_extract(f.value,'$.shown') shown,
          json_extract(f.value,'$.clicked') clicked, json_extract(f.value,'$.started') started,
          json_extract(f.value,'$.completed') completed, r.key receipt
        FROM kv_json f LEFT JOIN kv_json r ON r.key = ? || substr(f.key, ?)
        WHERE f.key >= ? AND f.key < ?
      )
      SELECT count(eligible) eligible, count(shown) shown, count(clicked) clicked,
        count(started) FILTER (WHERE clicked) started,
        count(completed) FILTER (WHERE clicked) completed,
        count(receipt) FILTER (WHERE clicked AND completed) saved,
        count(started) FILTER (WHERE clicked IS NULL) direct,
        count(receipt) FILTER (WHERE clicked IS NULL AND completed) directSaved
      FROM events
    `).bind(response + ":" + playerScope(request) + ":", start.length + 1, start, start + "~").all();
    totals[survey] = results[0];
  }
  for (const kind of entries) {
    const start = prefix(request,kind);
    const { results } = await db.prepare(`
      SELECT count(json_extract(value,'$.eligible')) eligible,
        count(json_extract(value,'$.shown')) shown,
        count(json_extract(value,'$.clicked')) clicked,
        count(json_extract(value,'$.completed')) completed
      FROM kv_json WHERE key >= ? AND key < ?
    `).bind(start, start + "~").all();
    totals[kind] = results[0];
  }
  return totals;
}
