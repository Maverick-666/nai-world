export const SPECIES_IDS = ["crab", "bird", "elephant", "rabbit", "scorpion", "mouse", "shrimp", "cat", "dog", "penguin", "pterosaur", "turtle", "egg", "chicken", "capybara", "snake", "teabag", "lamp", "panda", "fox", "octopus"];
export const MAX_TOTAL_STATES = 162;

export const CANDIDATE_IDS = [
  "pufferfish",
  "fox",
  "sigma",
  "pig",
  "octopus",
  "horse",
  "seal",
  "panda",
  "duck",
  "hedgehog",
];

export const CANDIDATE_NAME_TO_ID = {
  奶河豚: "pufferfish",
  奶狐狸: "fox",
  西格玛奶蛙: "sigma",
  奶猪: "pig",
  奶章鱼: "octopus",
  奶马: "horse",
  奶海豹: "seal",
  奶熊猫: "panda",
  奶鸭: "duck",
  奶刺猬: "hedgehog",
};

export function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type, X-Admin-Password",
    },
  });
}

export function sanitizePlainText(raw, maxLen) {
  if (typeof raw !== "string") return "";
  return raw
    .replace(/[\u0000-\u001F\u007F]/g, "")
    .replace(/[<>&"'`\\\/]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLen);
}

export function hasSpamContent(text) {
  return /(https?:\/\/|www\.|\.com\b|\.cn\b|\.net\b|加微信|vx[:：]|v信|代购|刷单|兼职|博彩)/i.test(text);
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
