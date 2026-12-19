import { jsonResponse } from "./_shared.js";
import { playerScope } from "./player.js";

const validId = id => typeof id === "string" && /^d_[a-z0-9]{6,32}$/.test(id);
const prefix = request => "desk_beta_1:" + playerScope(request) + ":";
function publicState(row) {
  return { status: row.status || "none", tried: !!row.tried, submitted: !!row.feedback, approved: !!(row.approvedAt || row.awardedAt), founder: !!row.awardedAt, compensated: !!row.compensatedAt };
}

async function change(db, request, body, admin) {
  const { deviceId, action } = body;
  if (!validId(deviceId)) return jsonResponse({ error: "invalid_device" }, 400);
  const start = prefix(request);
  const key = start + deviceId;
  const old = await db.prepare("SELECT value FROM kv_json WHERE key = ?").bind(key).first();
  const row = old ? JSON.parse(old.value) : {};
  if (!admin && action === "status") return jsonResponse({ ...publicState(row), status: "closed" });
  if (!admin || !["beta_unaward", "beta_restore", "beta_compensate"].includes(action)) {
    return jsonResponse({ error: "beta_closed" }, 410);
  }

  // 收官后只能管理已有称号。恢复时在同一条写入中检查四席上限。
  const now = Date.now();
  if (action === "beta_compensate" && row.approvedAt && !row.awardedAt && !row.compensatedAt) {
    row.compensatedAt = now;
  } else if (action === "beta_unaward" && row.awardedAt) {
    row.approvedAt ||= row.awardedAt;
    row.awardRevokedAt = now;
    delete row.awardedAt;
  } else if (action === "beta_restore" && row.awardRevokedAt) {
    row.awardedAt = row.approvedAt || now;
    delete row.awardRevokedAt;
  } else return jsonResponse({ error: "invalid_transition" }, 409);

  const saved = await db.prepare(`
    UPDATE kv_json SET value=?, updated_at=? WHERE key=? AND value=? AND
      (?=0 OR (SELECT count(*) FROM kv_json WHERE key>=? AND key<?
        AND json_extract(value,'$.awardedAt') IS NOT NULL) < 4)
    RETURNING value
  `).bind(JSON.stringify(row), now, key, old.value, Number(action === "beta_restore"), start, start + "~").first();
  if (!saved) return jsonResponse({ error: "state_changed" }, 409);
  return jsonResponse(publicState(JSON.parse(saved.value)));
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
