import { jsonResponse } from "./_shared.js";

export const BOOKMARK_PROMPT_KEY = "bookmark_prompt_stats_v1";
const VALID_CHOICES = new Set(["got_it", "no_listen"]);

export async function readBookmarkPromptStats(kv) {
  const fallback = { got_it: 0, no_listen: 0, updatedAt: 0 };
  if (!kv) return fallback;
  try {
    const raw = await kv.get(BOOKMARK_PROMPT_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return fallback;
    return {
      got_it: Math.max(0, Number(parsed.got_it) || 0),
      no_listen: Math.max(0, Number(parsed.no_listen) || 0),
      updatedAt: Number(parsed.updatedAt) || 0,
    };
  } catch {
    return fallback;
  }
}

export async function onRequestOptions() {
  return jsonResponse({ ok: true });
}

export async function onRequestPost({ request, env }) {
  const kv = env?.STATS_KV;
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

  const stats = await readBookmarkPromptStats(kv);
  stats[choice] = (Number(stats[choice]) || 0) + 1;
  stats.updatedAt = Date.now();

  if (kv) {
    await kv.put(BOOKMARK_PROMPT_KEY, JSON.stringify(stats));
  }

  return jsonResponse({
    ok: true,
    stats: {
      ...stats,
      total: stats.got_it + stats.no_listen,
    },
  });
}
