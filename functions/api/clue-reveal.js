import { SPECIES_IDS, jsonResponse } from "./_shared.js";

export const CLUE_REVEAL_KEY = "clue_reveal_stats_v1";
const VALID_SPECIES = new Set(SPECIES_IDS);
const KEY_RE = /^[a-z0-9_]{1,24}$/;

export async function readClueRevealStats(kv) {
  const fallback = { counts: {}, total: 0, updatedAt: 0 };
  if (!kv) return fallback;
  try {
    const raw = await kv.get(CLUE_REVEAL_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return fallback;
    const counts = parsed.counts && typeof parsed.counts === "object" && !Array.isArray(parsed.counts) ? parsed.counts : {};
    const total = Object.values(counts).reduce((acc, v) => acc + Math.max(0, Number(v) || 0), 0);
    return {
      counts,
      total,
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

  const speciesId = String(body.speciesId || "");
  const stateKey = String(body.stateKey || "");
  if (!VALID_SPECIES.has(speciesId) || !KEY_RE.test(stateKey)) {
    return jsonResponse({ error: "invalid_clue_key" }, 400);
  }

  const pairKey = `${speciesId}:${stateKey}`;
  const stats = await readClueRevealStats(kv);
  stats.counts[pairKey] = (Number(stats.counts[pairKey]) || 0) + 1;
  stats.total = Object.values(stats.counts).reduce((acc, v) => acc + Math.max(0, Number(v) || 0), 0);
  stats.updatedAt = Date.now();

  if (kv) {
    await kv.put(CLUE_REVEAL_KEY, JSON.stringify(stats));
  }

  return jsonResponse({ ok: true, stats });
}
