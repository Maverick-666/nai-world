import { jsonResponse } from "./_shared.js";
import { emptyBallot, sanitizeNomination, submitRoundChoice } from "./vote-round.js";

export async function onRequestOptions() {
  return jsonResponse({ ok: true });
}

export async function onRequestPost({ request, env }) {
  let body = {};
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: "invalid_json", ballot: emptyBallot() }, 400);
  }

  return submitRoundChoice(env?.STATS_KV, request, body?.deviceId, "nominations", sanitizeNomination(body?.name), env);
}
