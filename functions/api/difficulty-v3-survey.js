import { jsonResponse, sanitizePlainText } from "./_shared.js";

const DEVICE_ID = /^d_[a-z0-9]{6,32}$/;
const CHOICES = ["much_better", "still_hard", "other"];

function responsePrefix(request) {
  const isProduction = new URL(request.url).hostname === "nai-world.pages.dev";
  return isProduction ? "difficulty_v3_survey_v1:" : "difficulty_v3_survey_preview_v1:";
}

export async function readDifficultyV3Survey(kv, request) {
  const counts = Object.fromEntries(CHOICES.map((c) => [c, 0]));
  const notes = [];
  if (!kv) return { counts, notes };

  const prefix = responsePrefix(request);
  let cursor;
  do {
    const page = await kv.list({ prefix, cursor });
    for (const { name, metadata } of page.keys) {
      if (!CHOICES.includes(metadata?.choice)) continue;
      counts[metadata.choice]++;
      if (metadata.note) {
        notes.push({ id: name.slice(prefix.length), note: metadata.note, createdAt: metadata.createdAt });
      }
    }
    cursor = page.list_complete ? undefined : page.cursor;
  } while (cursor);

  notes.sort((a, b) => (Number(b.createdAt) || 0) - (Number(a.createdAt) || 0));
  return { counts, notes };
}

export async function deleteDifficultyV3SurveyNote(kv, request, id) {
  if (!kv || !DEVICE_ID.test(id)) return;
  const key = responsePrefix(request) + id;
  const record = await kv.get(key, "json");
  if (record?.note) {
    const metadata = { ...record, note: "" };
    await kv.put(key, JSON.stringify(metadata), { metadata });
  }
}

export async function onRequestPost({ request, env }) {
  const kv = env?.STATS_KV;
  if (!kv) return jsonResponse({ error: "storage_unavailable" }, 503);

  const body = await request.json().catch(() => null);
  const { choice, deviceId } = body || {};
  if (!CHOICES.includes(choice) || typeof deviceId !== "string" || !DEVICE_ID.test(deviceId)) {
    return jsonResponse({ error: "invalid_response" }, 400);
  }

  const note = choice === "other" ? sanitizePlainText(body.note, 150) : "";
  if (choice === "other" && !note) return jsonResponse({ error: "note_required" }, 400);

  const key = responsePrefix(request) + deviceId;
  const existing = await kv.get(key, "json");
  if (existing) return jsonResponse({ choice: existing.choice });

  const metadata = { choice, note, createdAt: Date.now() };
  await kv.put(key, JSON.stringify(metadata), { metadata });
  return jsonResponse({ choice });
}
