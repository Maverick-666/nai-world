import { jsonResponse, SPECIES_IDS } from "./_shared.js";

function prefix(request) {
  const scope = new URL(request.url).hostname === "nai-world.pages.dev" ? "prod" : "preview";
  return `rework_survey_v2:${scope}:`;
}

export async function onRequestPost({ request, env }) {
  const { deviceId, choices } = await request.json().catch(() => null) || {};
  if (typeof deviceId !== "string" || !/^d_[a-z0-9]{6,32}$/.test(deviceId) ||
      !Array.isArray(choices) || choices.length < 1 || choices.length > 2 ||
      new Set(choices).size !== choices.length || !choices.every(id => SPECIES_IDS.includes(id))) {
    return jsonResponse({ error: "invalid_response" }, 400);
  }

  const db = env.STATS_DB;
  if (!db) return jsonResponse({ error: "storage_unavailable" }, 503);
  const key = prefix(request) + deviceId;
  try {
    const saved = await db.prepare("INSERT OR IGNORE INTO kv_json (key, value, updated_at) VALUES (?, ?, ?) RETURNING value")
      .bind(key, JSON.stringify(choices), Date.now()).first();
    const row = saved || await db.prepare("SELECT value FROM kv_json WHERE key = ?").bind(key).first();
    return jsonResponse({ choices: JSON.parse(row.value) });
  } catch {
    return jsonResponse({ error: "storage_unavailable" }, 503);
  }
}

export async function readReworkV2Survey(db, request) {
  const counts = Object.fromEntries(SPECIES_IDS.map(id => [id, 0]));
  if (!db) return { total: 0, counts };
  const start = prefix(request);
  const { results } = await db.prepare("SELECT value FROM kv_json WHERE key >= ? AND key < ?")
    .bind(start, start + "~").all();
  for (const row of results) {
    for (const id of JSON.parse(row.value)) counts[id]++;
  }
  return { total: results.length, counts };
}
