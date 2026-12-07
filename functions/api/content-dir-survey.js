import { jsonResponse } from "./_shared.js";

const DEVICE_ID = /^d_[a-z0-9]{6,32}$/;
const CHOICES = ["animals", "cross_quest", "other_series", "rework_old"];

function responsePrefix(request) {
  const isProduction = new URL(request.url).hostname === "nai-world.pages.dev";
  return isProduction ? "content_dir_survey_v1:" : "content_dir_survey_preview_v1:";
}

export async function readContentDirSurvey(kv, request) {
  const counts = Object.fromEntries(CHOICES.map((c) => [c, 0]));
  if (!kv) return { counts };

  const prefix = responsePrefix(request);
  let cursor;
  do {
    const page = await kv.list({ prefix, cursor });
    for (const { metadata } of page.keys) {
      if (CHOICES.includes(metadata?.choice)) counts[metadata.choice]++;
    }
    cursor = page.list_complete ? undefined : page.cursor;
  } while (cursor);

  return { counts };
}

export async function onRequestPost({ request, env }) {
  const kv = env?.STATS_KV;
  if (!kv) return jsonResponse({ error: "storage_unavailable" }, 503);

  const body = await request.json().catch(() => null);
  const { choice, deviceId } = body || {};
  if (!CHOICES.includes(choice) || typeof deviceId !== "string" || !DEVICE_ID.test(deviceId)) {
    return jsonResponse({ error: "invalid_response" }, 400);
  }

  const key = responsePrefix(request) + deviceId;
  const existing = await kv.get(key, "json");
  if (existing) return jsonResponse({ choice: existing.choice });

  const metadata = { choice, createdAt: Date.now() };
  await kv.put(key, JSON.stringify(metadata), { metadata });
  return jsonResponse({ choice });
}
