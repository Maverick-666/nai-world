import { playerScope } from "./player.js";
import { jsonResponse, sanitizePlainText } from "./_shared.js";

const DEVICE_ID = /^d_[a-z0-9]{6,32}$/;
const CHOICES = ["much_better", "still_hard", "other"];

function responsePrefix(request) {
  const isProduction = playerScope(request) === "prod";
  return isProduction ? "difficulty_v2_survey_v1:" : "difficulty_v2_survey_preview_v1:";
}

export async function readDifficultyV2Survey(kv, request) {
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

export async function deleteDifficultyV2SurveyNote(kv, request, id) {
  if (!kv || !DEVICE_ID.test(id)) return;
  const key = responsePrefix(request) + id;
  const record = await kv.get(key, "json");
  if (record?.note) {
    const metadata = { ...record, note: "" };
    await kv.put(key, JSON.stringify(metadata), { metadata });
  }
}

export async function onRequestPost() {
  return jsonResponse({ error: "survey_archived" }, 410);
}
