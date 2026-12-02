export const SPECIES_IDS = ["crab", "bird", "elephant", "rabbit", "scorpion", "mouse", "shrimp", "cat", "dog"];

export const CANDIDATE_IDS = [
  "capybara",
  "fox",
  "turtle",
  "pig",
  "octopus",
  "penguin",
  "panda",
  "duck",
];

export function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
    },
  });
}

export async function readInt(kv, key) {
  if (!kv) return 0;
  const raw = await kv.get(key);
  const n = Number.parseInt(raw || "0", 10);
  return Number.isFinite(n) && n >= 0 ? n : 0;
}

export async function incrementInt(kv, key, delta = 1) {
  if (!kv) return delta;
  const cur = await readInt(kv, key);
  const next = cur + delta;
  await kv.put(key, String(next));
  return next;
}
