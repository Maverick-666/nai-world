import { jsonResponse } from "./_shared.js";
import { incrementCounter } from "./_d1.js";

import { playerScope } from "./player.js";

export async function onRequestOptions() {
  return jsonResponse({ ok: true });
}

export async function onRequestPost({ env, request }) {
  try {
    const visits = await incrementCounter(env, "visits", 1);
    const body = await request?.json().catch(() => null);
    if (env.STATS_DB && typeof body?.deviceId === "string" && /^d_[a-z0-9]{6,32}$/.test(body.deviceId)) {
      // 设备统计独立失败时，全站计数仍应正常返回。
      await incrementCounter(env, "opens:" + playerScope(request) + ":" + body.deviceId).catch(() => {});
    }
    return jsonResponse({ visits });
  } catch {
    return jsonResponse({ error: "storage_unavailable" }, 503);
  }
}
