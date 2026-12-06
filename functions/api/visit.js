import { jsonResponse } from "./_shared.js";
import { incrementCounter } from "./_d1.js";

export async function onRequestOptions() {
  return jsonResponse({ ok: true });
}

export async function onRequestPost({ env }) {
  try {
    const visits = await incrementCounter(env, "visits", 1);
    return jsonResponse({ visits });
  } catch {
    return jsonResponse({ error: "storage_unavailable" }, 503);
  }
}
