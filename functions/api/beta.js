import { jsonResponse, sanitizePlainText } from "./_shared.js";
import { playerScope } from "./player.js";

const validId = id => typeof id === "string" && /^d_[a-z0-9]{6,32}$/.test(id);
const prefix = request => "desk_beta_1:" + playerScope(request) + ":";
const occupied = status => status === "active" || status === "invited";

function feedback(body) {
  const { layout, switching, space, issue } = body;
  if (!["new", "classic", "both"].includes(layout) ||
      !["easier", "same", "harder"].includes(switching) ||
      !["much", "some", "none", "roomier", "tighter"].includes(space) ||
      !["yes", "no"].includes(issue)) return null;
  const problem = issue === "yes" ? sanitizePlainText(body.problem, 240) : "";
  const idea = sanitizePlainText(body.idea, 240);
  if (!idea || (issue === "yes" && !problem)) return null;
  return { layout, switching, space, issue, problem, idea };
}

function publicState(row) {
  return { status: row.status || "none", tried: !!row.tried, submitted: !!row.feedback, approved: !!(row.approvedAt || row.awardedAt), founder: !!row.awardedAt };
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
    } else if (action === "beta_award" && row.feedback && !row.approvedAt && !row.awardedAt) {
      row.approvedAt = now;
    } else if (action === "beta_unaward" && row.awardedAt) {
      row.approvedAt ||= row.awardedAt;
      row.awardRevokedAt = now;
      delete row.awardedAt;
    } else if (action === "beta_restore" && row.awardRevokedAt) {
      delete row.awardRevokedAt;
    } else return jsonResponse({ error: "invalid_transition" }, 409);
  } else if (action === "status") {
    return jsonResponse(publicState(row));
  } else if (action === "apply" && !row.status && ["desktop", "tablet", "both"].includes(body.device) && body.willing === true) {
    row.status = "applied";
    row.device = body.device;
    row.source = "apply";
  } else if (row.status === "invited" && ["accept", "decline"].includes(action)) {
    row.status = action === "accept" ? "active" : "declined";
  } else if (action === "try" && row.status !== "revoked") {
    if (!["desktop","tablet"].includes(body.device)) return jsonResponse({ error: "invalid_device_type" }, 400);
    row.source = row.status === "invited" ? "invite" : row.source || "self";
    row.device = body.device;
    row.status = "active";
    if (row.tried) return jsonResponse(publicState(row));
    row.tried = now;
  } else if (row.status === "active" && row.tried && !row.feedback && action === "feedback") {
    row.feedback = feedback(body);
    if (!row.feedback) return jsonResponse({ error: "invalid_feedback" }, 400);
  } else return jsonResponse({ error: "invalid_transition" }, 409);

  // 审核和最后一席称号的判断在同一条写语句完成。满额后仍保存有效反馈。
  const value = JSON.stringify(row);
  const saved = await db.prepare(`
    INSERT INTO kv_json (key, value, updated_at)
    SELECT ?, CASE WHEN ? = 1 AND (
      SELECT count(*) FROM kv_json WHERE key >= ? AND key < ?
        AND json_extract(value,'$.awardedAt') IS NOT NULL
    ) < 10 THEN json_set(?, '$.awardedAt', ?) ELSE ? END, ? WHERE true
    ON CONFLICT(key) DO UPDATE SET value=excluded.value, updated_at=excluded.updated_at
    WHERE kv_json.value = ? RETURNING value
  `).bind(key, Number(action === "beta_award" || action === "beta_restore"), start, start + "~", value, now,
    action === "beta_restore" ? old.value : value, now, old?.value ?? null).first();
  if (!saved) return jsonResponse({ error: "state_changed" }, 409);
  const state = publicState(JSON.parse(saved.value));
  if (action === "beta_restore" && !state.founder) return jsonResponse({ error: "no_seat" }, 409);
  return jsonResponse(state);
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

export async function pendingFeedback(db, request) {
  if (!db) return null;
  const start = prefix(request);
  const row = await db.prepare(`
    SELECT count(*) AS pending FROM kv_json WHERE key >= ? AND key < ?
      AND json_extract(value,'$.feedback') IS NOT NULL
      AND json_extract(value,'$.approvedAt') IS NULL AND json_extract(value,'$.awardedAt') IS NULL
  `).bind(start, start + "~").first();
  return row.pending;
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
