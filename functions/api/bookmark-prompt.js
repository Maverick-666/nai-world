import { jsonResponse } from "./_shared.js";
import { readJsonDoc, writeJsonDoc } from "./_d1.js";

export const BOOKMARK_PROMPT_KEY = "bookmark_prompt_stats_v1";
const VALID_CHOICES = new Set(["got_it", "no_listen"]);

export async function readBookmarkPromptStats(storage) {
  const fallback = { got_it: 0, no_listen: 0, updatedAt: 0 };
  const parsed = await readJsonDoc(storage, BOOKMARK_PROMPT_KEY, null);
  if (!parsed || typeof parsed !== "object") return fallback;
  return {
    got_it: Math.max(0, Number(parsed.got_it) || 0),
    no_listen: Math.max(0, Number(parsed.no_listen) || 0),
    updatedAt: Number(parsed.updatedAt) || 0,
  };
}

export async function onRequestOptions() {
  return jsonResponse({ ok: true });
}

export async function onRequestPost({ request, env }) {
  let body = {};
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: "invalid_json" }, 400);
  }

  const choice = String(body.choice || "");
  if (!VALID_CHOICES.has(choice)) {
    return jsonResponse({ error: "invalid_choice" }, 400);
  }

  const stats = await readBookmarkPromptStats(env);
  stats[choice] = (Number(stats[choice]) || 0) + 1;
  stats.updatedAt = Date.now();

  await writeJsonDoc(env, BOOKMARK_PROMPT_KEY, stats);

  return jsonResponse({
    ok: true,
    stats: {
      ...stats,
      total: stats.got_it + stats.no_listen,
    },
  });
}
