import { SPECIES_IDS, jsonResponse } from "./_shared.js";

const COMMENTS_KEY = "guestbook_comments";
const MAX_COMMENTS = 100;

export function sanitizeText(raw, maxLen) {
  if (typeof raw !== "string") return "";
  return raw
    .replace(/[\u0000-\u001F\u007F]/g, "")
    .replace(/[<>]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLen);
}

export function hasSpamUrl(text) {
  return /(https?:\/\/|www\.|\.com\/|\.cn\/|加微信|vx[:：]|代购|刷单)/i.test(text);
}

async function readComments(kv) {
  if (!kv) return [];
  try {
    const raw = await kv.get(COMMENTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function onRequestOptions() {
  return jsonResponse({ ok: true });
}

export async function onRequestGet({ env }) {
  const comments = await readComments(env?.STATS_KV);
  return jsonResponse({ comments });
}

export async function onRequestPost(context) {
  const kv = context.env?.STATS_KV;
  let body = {};
  try {
    body = await context.request.json();
  } catch {
    return jsonResponse({ error: "invalid_json" }, 400);
  }

  const action = body.action || "post";
  const comments = await readComments(kv);

  if (action === "like") {
    const id = String(body.id || "");
    const target = comments.find((c) => c.id === id);
    if (!target) return jsonResponse({ error: "not_found" }, 404);
    target.likes = (Number(target.likes) || 0) + 1;
    if (kv) {
      await kv.put(COMMENTS_KEY, JSON.stringify(comments));
    }
    return jsonResponse({ id, likes: target.likes });
  }

  const text = sanitizeText(body.text, 120);
  if (text.length < 2) {
    return jsonResponse({ error: "too_short" }, 400);
  }
  if (hasSpamUrl(text)) {
    return jsonResponse({ error: "spam_blocked" }, 400);
  }

  const author = sanitizeText(body.author, 16) || "匿名观察员";
  const species = SPECIES_IDS.includes(body.species) ? body.species : "all";

  const comment = {
    id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    author,
    text,
    species,
    likes: 0,
    createdAt: Date.now(),
  };

  comments.unshift(comment);
  const trimmed = comments.slice(0, MAX_COMMENTS);
  if (kv) {
    await kv.put(COMMENTS_KEY, JSON.stringify(trimmed));
  }

  return jsonResponse({ comment, comments: trimmed });
}
