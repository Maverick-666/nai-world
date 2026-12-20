import { playerScope } from "./player.js";
import { jsonResponse } from "./_shared.js";
import { getDb, readJsonDoc, writeJsonDoc } from "./_d1.js";

const discoveries = ["01", "02", "03"];

export function boardKey(request) {
  return !request || playerScope(request) === "prod"
    ? "dex_leaderboard_v1" : "dex_leaderboard_preview_v42";
}

function recordKey(request, deviceId, id) {
  return boardKey(request) + ":find:" + id + ":" + deviceId;
}

export async function countFinds(env, request, deviceId) {
  const records = await Promise.all(discoveries.map(id =>
    readJsonDoc(env, recordKey(request, deviceId, id), null)));
  return records.filter(record => record?.earned).length;
}

// 各设备独立记录。榜单只是展示快照，改名、退出榜单都不删除已获得的记录。
export async function onRequestPost({ request, env }) {
  const body = await request.json().catch(() => null);
  if (typeof body?.deviceId !== "string" || !/^d_[a-z0-9]{6,32}$/.test(body?.deviceId || "") || !["begin","finish"].includes(body.action)) {
    return jsonResponse({ error: "invalid_request" }, 400);
  }
  const id = body.id ?? "01";
  if (!discoveries.includes(id)) return jsonResponse({ error:"invalid_find" }, 400);
  const key = recordKey(request, body.deviceId, id);
  const prior = await readJsonDoc(env, key, null);
  if (prior?.earned) return jsonResponse({ earned: true });
  const now = Date.now();
  let next;
  if (body.action === "begin") {
    if (prior) return jsonResponse({ ticket: prior.ticket });
    next = { start: now, ticket: crypto.randomUUID() };
    // 同一设备多个页面同时进入时共用首次计时，不覆盖先前已授予的记录。
    const db = getDb(env);
    if (db) {
      const row = await db.prepare("INSERT INTO kv_json (key, value, updated_at) VALUES (?, ?, ?) ON CONFLICT(key) DO NOTHING RETURNING value")
        .bind(key, JSON.stringify(next), now).first();
      const saved = row ? next : await readJsonDoc(env, key, null);
      if (!saved) return jsonResponse({ error: "unavailable" }, 503);
      return jsonResponse(saved.earned ? { earned: true } : { ticket: saved.ticket });
    }
  } else {
    if (!prior || !prior.ticket || body.ticket !== prior.ticket) return jsonResponse({ error: "invalid_ticket" }, 409);
    const wait = prior.start + (id === "01" ? 45000 : 10000) - now;
    if (wait > 0) return jsonResponse({ wait }, 425);
    next = { earned: now };
  }
  if (!await writeJsonDoc(env, key, next)) return jsonResponse({ error: "unavailable" }, 503);
  return jsonResponse(next.earned ? { earned: true } : { ticket: next.ticket });
}
