import { SPECIES_IDS, CANDIDATE_IDS, jsonResponse, readInt } from "./_shared.js";

export async function onRequestOptions() {
  return jsonResponse({ ok: true });
}

export async function onRequestGet({ env }) {
  const kv = env.STATS_KV;
  const [visits, likeCounts, voteCounts, rawCustom] = await Promise.all([
    readInt(kv, "visits"),
    Promise.all(SPECIES_IDS.map((id) => readInt(kv, `like:${id}`))),
    Promise.all(CANDIDATE_IDS.map((id) => readInt(kv, `vote:${id}`))),
    kv ? kv.get("custom_nominations") : Promise.resolve(null),
  ]);

  const likes = {};
  SPECIES_IDS.forEach((id, i) => {
    likes[id] = likeCounts[i];
  });

  const votes = {};
  CANDIDATE_IDS.forEach((id, i) => {
    votes[id] = voteCounts[i];
  });

  let customNominations = [];
  if (rawCustom) {
    try {
      const parsed = JSON.parse(rawCustom);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        customNominations = Object.entries(parsed)
          .filter(([name, count]) => typeof name === "string" && name.length > 0 && Number(count) > 0)
          .sort((a, b) => Number(b[1]) - Number(a[1]))
          .slice(0, 60)
          .map(([name, votes]) => ({ name, votes: Number(votes) }));
      }
    } catch {
      customNominations = [];
    }
  }

  return jsonResponse({ visits, likes, votes, customNominations });
}
