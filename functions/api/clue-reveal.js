import { SPECIES_IDS, jsonResponse } from "./_shared.js";
import { readJsonDoc, writeJsonDoc } from "./_d1.js";

export const CLUE_REVEAL_KEY = "clue_reveal_stats_v1";
const VALID_SPECIES = new Set(SPECIES_IDS);
const KEY_RE = /^[a-z0-9_]{1,24}$/;

export async function readClueRevealStats(storage) {
  const fallback = { counts: {}, total: 0, updatedAt: 0 };
  const parsed = await readJsonDoc(storage, CLUE_REVEAL_KEY, null);
  if (!parsed || typeof parsed !== "object") return fallback;
  const counts = parsed.counts && typeof parsed.counts === "object" && !Array.isArray(parsed.counts) ? parsed.counts : {};
  const total = Object.values(counts).reduce((acc, v) => acc + Math.max(0, Number(v) || 0), 0);
  return {
    counts,
    total,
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

  const speciesId = String(body.speciesId || "");
  const stateKey = String(body.stateKey || "");
  if (!VALID_SPECIES.has(speciesId) || !KEY_RE.test(stateKey)) {
    return jsonResponse({ error: "invalid_clue_key" }, 400);
  }

  const pairKey = `${speciesId}:${stateKey}`;
  const stats = await readClueRevealStats(env);
  stats.counts[pairKey] = (Number(stats.counts[pairKey]) || 0) + 1;
  stats.total = Object.values(stats.counts).reduce((acc, v) => acc + Math.max(0, Number(v) || 0), 0);
  stats.updatedAt = Date.now();

  await writeJsonDoc(env, CLUE_REVEAL_KEY, stats);

  return jsonResponse({ ok: true, stats });
}
