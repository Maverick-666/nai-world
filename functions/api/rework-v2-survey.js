import { playerScope } from "./player.js";
import { jsonResponse, SPECIES_IDS } from "./_shared.js";

function prefix(request) {
  const scope = playerScope(request);
  return `rework_survey_v2:${scope}:`;
}

export async function onRequestPost() {
  return jsonResponse({ error: "survey_archived" }, 410);
}

export async function readReworkV2Survey(db, request) {
  // 归档时名单截止奶狐狸。
  const counts = Object.fromEntries(SPECIES_IDS.slice(0, 20).map(id => [id, 0]));
  if (!db) return { total: 0, counts };
  const start = prefix(request);
  const { results } = await db.prepare("SELECT value FROM kv_json WHERE key >= ? AND key < ?")
    .bind(start, start + "~").all();
  for (const row of results) {
    for (const id of JSON.parse(row.value)) counts[id]++;
  }
  return { total: results.length, counts };
}
