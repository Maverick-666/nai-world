import { CANDIDATE_IDS, jsonResponse, incrementInt } from "./_shared.js";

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

  const candidate = String(body.candidate || "");
  if (!CANDIDATE_IDS.includes(candidate)) {
    return jsonResponse({ error: "Unknown candidate" }, 400);
  }

  const count = await incrementInt(env.STATS_KV, `vote:${candidate}`, 1);
  return jsonResponse({ candidate, count });
}
