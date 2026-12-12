import { jsonResponse, sanitizePlainText } from "./_shared.js";
import { playerScope } from "./player.js";

const validId = id => typeof id === "string" && /^d_[a-z0-9]{6,32}$/.test(id);
const prefix = request => "desk_beta_1:" + playerScope(request) + ":";
const occupied = status => status === "active" || status === "invited";

function feedback(body) {
  const { layout, switching, space, issue } = body;
  if (!["new", "classic", "both"].includes(layout) ||
      !["easier", "same", "harder"].includes(switching) ||
      !["much", "some", "none"].includes(space) ||
      !["yes", "no"].includes(issue)) return null;
  const problem = issue === "yes" ? sanitizePlainText(body.problem, 240) : "";
  if (issue === "yes" && !problem) return null;
  return { layout, switching, space, issue, problem, idea: sanitizePlainText(body.idea, 240) };
}

function publicState(row) {
  return { status: row.status || "none", tried: !!row.tried, submitted: !!row.feedback, founder: !!row.awardedAt };
}

async function change(db, request, body, admin) {
  const { deviceId, action } = body;
  if (!validId(deviceId)) return jsonResponse({ error: "invalid_device" }, 400);
  const start = prefix(request);
  const key = start + deviceId;
  const old = await db.prepare("SELECT value FROM kv_json WHERE key = ?").bind(key).first();
  const row = old ? JSON.parse(old.value) : {};
  const wasOccupied = occupied(row.status);
  const now = Date.now();
  if (admin) {
    if (action === "beta_invite" && !row.status) {
      row.status = "invited";
      row.source = "invite";
      row.group = body.group === "feedback" ? "feedback" : "rank";
    } else if (action === "beta_grant" && row.status !== "active") {
      row.source = row.status === "applied" ? "apply" : row.status === "invited" ? "invite" : "manual";
      row.status = "active";
    } else if (action === "beta_revoke" && (wasOccupied || row.status === "applied")) {
      row.status = "revoked";
    } else if (action === "beta_award" && row.feedback && !row.awardedAt) {
      row.awardedAt = now;
    } else return jsonResponse({ error: "invalid_transition" }, 409);
  } else if (action === "status") {
    return jsonResponse(publicState(row));
  } else if (action === "apply" && !row.status && ["desktop", "tablet", "both"].includes(body.device) && body.willing === true) {
    row.status = "applied";
    row.device = body.device;
    row.source = "apply";
  } else if (row.status === "invited" && ["accept", "decline"].includes(action)) {
    row.status = action === "accept" ? "active" : "declined";
  } else if (row.status === "active" && action === "try") {
    if (row.tried) return jsonResponse(publicState(row));
    row.tried = now;
  } else if (row.status === "active" && row.tried && !row.feedback && action === "feedback") {
    row.feedback = feedback(body);
    if (!row.feedback) return jsonResponse({ error: "invalid_feedback" }, 400);
  } else return jsonResponse({ error: "invalid_transition" }, 409);

  // 在同一条写语句内检查名额及旧值，避免两次审批同时抢到最后一席或覆盖撤销。
  const takeSeat = !wasOccupied && occupied(row.status);
  const limit = row.source === "invite" ? 6 : row.source === "apply" ? 4 : 10;
  const saved = await db.prepare(`
    INSERT INTO kv_json (key, value, updated_at)
    SELECT ?, ?, ? WHERE ? = 0 OR (
      SELECT count(*) < 10 AND count(CASE WHEN json_extract(value,'$.source') = ? THEN 1 END) < ?
      FROM kv_json WHERE key >= ? AND key < ? AND json_extract(value,'$.status') IN ('invited','active')
    )
    ON CONFLICT(key) DO UPDATE SET value=excluded.value, updated_at=excluded.updated_at
    WHERE kv_json.value = ? RETURNING key
  `).bind(key, JSON.stringify(row), now, Number(takeSeat), row.source, limit, start, start + "~", old?.value ?? null).first();
  if (!saved) return jsonResponse({ error: "full_or_changed" }, 409);
  return jsonResponse(publicState(row));
}

export async function onRequestPost({ request, env }) {
  const body = await request.json().catch(() => null);
  if (!body) return jsonResponse({ error: "invalid_request" }, 400);
  if (!env.STATS_DB) return jsonResponse({ error: "storage_unavailable" }, 503);
  return change(env.STATS_DB, request, body, false);
}

export function adminBeta(db, request, body) {
  return change(db, request, body, true);
}

export async function founderIds(db, request) {
  if (!db) return new Set();
  const start = prefix(request);
  const { results } = await db.prepare(
    "SELECT key, value, updated_at FROM kv_json WHERE key >= ? AND key < ? AND json_extract(value,'$.awardedAt') IS NOT NULL"
  ).bind(start, start + "~").all();
  return new Set(results.map(r => r.key.slice(start.length)));
}

export async function betaOverview(db, request) {
  const start = prefix(request);
  const visits = "opens:" + playerScope(request) + ":";
  const [records, activity, registered] = await Promise.all([
    db.prepare("SELECT key, value, updated_at FROM kv_json WHERE key >= ? AND key < ? ORDER BY updated_at")
      .bind(start, start + "~").all(),
    db.prepare("SELECT key, value, updated_at FROM counters WHERE key >= ? AND key < ?")
      .bind(visits, visits + "~").all(),
    db.prepare("SELECT device_id, created_at FROM players WHERE scope = ?").bind(playerScope(request)).all(),
  ]);
  return {
    firstSeen: Object.fromEntries(registered.results.map(r => [r.device_id, r.created_at])),
    entries: records.results.map(r => ({ deviceId: r.key.slice(start.length), ...JSON.parse(r.value), updatedAt: r.updated_at })),
    opens: Object.fromEntries(activity.results.map(r => [r.key.slice(visits.length), [r.value, r.updated_at]])),
  };
}
