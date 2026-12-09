import { jsonResponse } from "./_shared.js";
import { emptyBallot, submitRoundChoice } from "./vote-round.js";

export async function onRequestOptions() {
  return jsonResponse({ ok: true });
}

export async function onRequestPost({ request, env }) {
  let body = {};
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: "Invalid JSON", ballot: emptyBallot() }, 400);
  }

  return submitRoundChoice(env?.STATS_KV, request, body?.deviceId, "candidates", body?.candidate, env);
}
