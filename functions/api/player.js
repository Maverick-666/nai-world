import { jsonResponse } from "./_shared.js";

function playerPrefix(request) {
  const scope = new URL(request.url).hostname === "nai-world.pages.dev" ? "prod" : "preview";
  return `players:${scope}:`;
}

export async function countPlayers(kv, request) {
  if (!kv) return null;
  const prefix = playerPrefix(request);
  let count = 0;
  let cursor;
  do {
    const page = await kv.list({ prefix, cursor });
    count += page.keys.length;
    cursor = page.list_complete ? undefined : page.cursor;
  } while (cursor);
  return count;
}

export async function onRequestPost({ request, env }) {
  const body = await request.json().catch(() => null);
  const deviceId = body?.deviceId;
  if (typeof deviceId !== "string" || !/^d_[a-z0-9]{6,32}$/.test(deviceId)) {
    return jsonResponse({ error: "invalid_device_id" }, 400);
  }
  const kv = env.STATS_KV;
  if (!kv) return jsonResponse({ error: "storage_unavailable" }, 503);
  const key = playerPrefix(request) + deviceId;
  try {
    if (await kv.get(key) === null) await kv.put(key, "1");
  } catch {
    return jsonResponse({ error: "storage_unavailable" }, 503);
  }
  return jsonResponse({ ok: true });
}
