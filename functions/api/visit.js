import { jsonResponse, incrementInt } from "./_shared.js";

export async function onRequestOptions() {
  return jsonResponse({ ok: true });
}

export async function onRequestPost({ env }) {
  const visits = await incrementInt(env.STATS_KV, "visits", 1);
  return jsonResponse({ visits });
}
