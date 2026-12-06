import { SPECIES_IDS, jsonResponse } from "./_shared.js";
import { incrementCounter } from "./_d1.js";

export async function onRequestOptions() {
  return jsonResponse({ ok: true });
}

export async function onRequestPost({ request, env }) {
  let body = {};
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: "Invalid JSON" }, 400);
  }

  const species = String(body.species || "");
  if (!SPECIES_IDS.includes(species)) {
    return jsonResponse({ error: "Unknown species" }, 400);
  }

  const rawDelta = Number.parseInt(String(body.delta ?? 1), 10);
  const delta = Number.isFinite(rawDelta) ? Math.max(1, Math.min(5, rawDelta)) : 1;
  try {
    const count = await incrementCounter(env, `like:${species}`, delta);
    return jsonResponse({ species, count });
  } catch {
    return jsonResponse({ error: "storage_unavailable" }, 503);
  }
}
