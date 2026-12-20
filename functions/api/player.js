import { LIVE_HOST } from "../../js/release.js";
import { jsonResponse } from "./_shared.js";
import { countUniquePlayers, getDb, getKv, recordUniquePlayer } from "./_d1.js";

export function playerScope(request) {
  return new URL(request.url).hostname === LIVE_HOST ? "prod" : "preview";
}

export async function countPlayers(storage, request) {
  return countUniquePlayers(storage, playerScope(request));
}

export async function onRequestPost({ request, env }) {
  const body = await request.json().catch(() => null);
  const deviceId = body?.deviceId;
  if (typeof deviceId !== "string" || !/^d_[a-z0-9]{6,32}$/.test(deviceId)) {
    return jsonResponse({ error: "invalid_device_id" }, 400);
  }
  if (!getDb(env) && !getKv(env)) {
    return jsonResponse({ error: "storage_unavailable" }, 503);
  }
  try {
    await recordUniquePlayer(env, playerScope(request), deviceId);
  } catch {
    return jsonResponse({ error: "storage_unavailable" }, 503);
  }
  return jsonResponse({ ok: true });
}
