import { SPECIES_IDS, CANDIDATE_IDS, jsonResponse, readInt } from "./_shared.js";

export async function onRequestOptions() {
  return jsonResponse({ ok: true });
}

export async function onRequestGet({ env }) {
  const kv = env.STATS_KV;
  const [visits, likeCounts, voteCounts] = await Promise.all([
    readInt(kv, "visits"),
    Promise.all(SPECIES_IDS.map((id) => readInt(kv, `like:${id}`))),
    Promise.all(CANDIDATE_IDS.map((id) => readInt(kv, `vote:${id}`))),
  ]);

  const likes = {};
  SPECIES_IDS.forEach((id, i) => {
    likes[id] = likeCounts[i];
  });

  const votes = {};
  CANDIDATE_IDS.forEach((id, i) => {
    votes[id] = voteCounts[i];
  });

  return jsonResponse({ visits, likes, votes });
}
