import { jsonResponse } from "./_shared.js";

const CUSTOM_KEY = "custom_nominations";
const MAX_STORED_ITEMS = 60;

function sanitizeLabel(raw) {
  if (typeof raw !== "string") return "";
  return raw
    .replace(/[<>&"'`\\]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 12);
}

export async function onRequestOptions() {
  return jsonResponse({ ok: true });
}

export async function onRequestPost(context) {
  const kv = context.env?.STATS_KV;
  let body = {};
  try {
    body = await context.request.json();
  } catch {
    return jsonResponse({ error: "invalid_json" }, 400);
  }

  const label = sanitizeLabel(body.name);
  if (!label || label.length < 1) {
    return jsonResponse({ error: "empty_name" }, 400);
  }

  let map = {};
  if (kv) {
    try {
      const raw = await kv.get(CUSTOM_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
          map = parsed;
        }
      }
    } catch {
      map = {};
    }
  }

  const prev = Number(map[label]) || 0;
  map[label] = prev + 1;

  // 只保留票数最高的 60 个自定义提名，保持单 key 轻量高速
  const entries = Object.entries(map)
    .filter(([k, v]) => typeof k === "string" && k.length > 0 && Number(v) > 0)
    .sort((a, b) => b[1] - a[1])
    .slice(0, MAX_STORED_ITEMS);
  const pruned = Object.fromEntries(entries);

  if (kv) {
    await kv.put(CUSTOM_KEY, JSON.stringify(pruned));
  }

  return jsonResponse({
    name: label,
    count: pruned[label] || prev + 1,
    customNominations: entries.map(([name, votes]) => ({ name, votes })),
  });
}
