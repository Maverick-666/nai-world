import { jsonResponse } from "./_shared.js";

export const SURVEY_KEY = "survey_channel_v1";
export const VALID_CHOICES = ["naiwa", "friend", "xhs", "douyin", "channels", "other"];
const MAX_NOTES = 120;

function emptyCounts() {
  return {
    naiwa: 0,
    friend: 0,
    xhs: 0,
    douyin: 0,
    channels: 0,
    other: 0,
  };
}

function sanitizeNote(raw) {
  if (typeof raw !== "string") return "";
  return raw
    .replace(/[\u0000-\u001F\u007F]/g, "")
    .replace(/[<>]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 150);
}

async function readSurvey(kv) {
  const empty = {
    counts: emptyCounts(),
    notes: [],
  };
  if (!kv) return empty;
  try {
    const raw = await kv.get(SURVEY_KEY);
    if (!raw) return empty;
    const parsed = JSON.parse(raw);
    const counts = emptyCounts();
    for (const k of VALID_CHOICES) {
      counts[k] = Number(parsed?.counts?.[k]) || 0;
    }
    return {
      counts,
      notes: Array.isArray(parsed?.notes) ? parsed.notes : [],
    };
  } catch {
    return empty;
  }
}

function summarize(data) {
  let total = 0;
  for (const k of VALID_CHOICES) {
    total += Number(data.counts[k]) || 0;
  }
  return {
    counts: data.counts,
    total,
    notes: data.notes,
  };
}

export async function onRequestOptions() {
  return jsonResponse({ ok: true });
}

export async function onRequestGet({ env }) {
  const data = await readSurvey(env?.STATS_KV);
  return jsonResponse(summarize(data));
}

export async function onRequestPost(context) {
  const kv = context.env?.STATS_KV;
  let body = {};
  try {
    body = await context.request.json();
  } catch {
    return jsonResponse({ error: "invalid_json" }, 400);
  }

  const choice = String(body.choice || "");
  if (!VALID_CHOICES.includes(choice)) {
    return jsonResponse({ error: "invalid_choice" }, 400);
  }

  const note = sanitizeNote(body.note);
  const data = await readSurvey(kv);
  data.counts[choice] = (Number(data.counts[choice]) || 0) + 1;

  if (note.length > 0) {
    data.notes.unshift({
      id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      choice,
      note,
      createdAt: Date.now(),
    });
    data.notes = data.notes.slice(0, MAX_NOTES);
  }

  if (kv) {
    await kv.put(SURVEY_KEY, JSON.stringify(data));
  }

  return jsonResponse(summarize(data));
}
