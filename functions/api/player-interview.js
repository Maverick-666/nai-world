import { INTERVIEW_QUESTIONS } from "../../js/player-interview.js";
import { jsonResponse } from "./_shared.js";


function interviewPrefix(request) {
  const scope = new URL(request.url).hostname === "nai-world.pages.dev" ? "prod" : "preview";
  return `player_interview_v1:${scope}:`;
}

export async function onRequestPost() {
  return jsonResponse({ error: "survey_archived" }, 410);
}

export async function readPlayerInterview(db, request) {
  const counts = Object.fromEntries(INTERVIEW_QUESTIONS.map(({ id, choices }) => [
    id, Object.fromEntries(Object.keys(choices).map(choice => [choice, 0])),
  ]));
  const summary = { total: 0, counts, proposals: [], notes: [] };
  if (!db) return summary;

  const prefix = interviewPrefix(request);
  const { results } = await db.prepare(
    "SELECT key, value, updated_at FROM kv_json WHERE key >= ? AND key < ? ORDER BY updated_at, rowid"
  ).bind(prefix, prefix + "~").all();

  for (const row of results) {
    const { answers, frictionNote, shareNote, proposal, extraAt } = JSON.parse(row.value);
    const deviceId = row.key.slice(prefix.length);
    const createdAt = extraAt || row.updated_at;
    summary.total++;
    for (const { id } of INTERVIEW_QUESTIONS) counts[id][answers[id]]++;
    if (proposal) summary.proposals.push({ deviceId, createdAt, proposal });
    if (frictionNote || shareNote) summary.notes.push({ deviceId, createdAt, frictionNote, shareNote });
  }
  summary.proposals.sort((a,b) => a.createdAt - b.createdAt);
  summary.notes.sort((a,b) => a.createdAt - b.createdAt);
  return summary;
}
