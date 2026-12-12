import { SPECIES_IDS, jsonResponse } from "./_shared.js";
import { getLeaderboardRankMap } from "./leaderboard.js";

const COMMENTS_KEY = "guestbook_comments";
const MAX_COMMENTS = 100;
const DEVICE_ID_RE = /^d_[a-z0-9]{6,32}$/;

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

export async function readComments(kv) {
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

function rankToTier(rank) {
  const n = Number(rank);
  if (!Number.isFinite(n) || n < 1 || n > 10) return null;
  if (n === 1) return 1;
  if (n <= 3) return 3;
  return 10;
}

export function publicizeComment(comment, rankMap = null) {
  if (!comment || typeof comment !== "object") return null;
  const liveRank = comment.deviceId && rankMap ? rankMap.get(comment.deviceId) : null;
  const rankTier = rankToTier(liveRank ?? comment.authorRank);
  return {
    id: comment.id,
    author: comment.author || "匿名观察员",
    text: comment.text || "",
    species: comment.species || "all",
    likes: Number(comment.likes) || 0,
    createdAt: Number(comment.createdAt) || 0,
    rankTier,
    authorReply: comment.authorReply?.text
      ? {
          text: comment.authorReply.text,
          updatedAt: Number(comment.authorReply.updatedAt) || Number(comment.createdAt) || 0,
        }
      : null,
  };
}

export async function publicizeComments(env, comments, request) {
  const hasDeviceComments = Array.isArray(comments) && comments.some((c) => Boolean(c?.deviceId));
  const rankMap = hasDeviceComments ? await getLeaderboardRankMap(env, request).catch(() => new Map()) : new Map();
  return (Array.isArray(comments) ? comments : []).map((c) => publicizeComment(c, rankMap)).filter(Boolean);
}

export async function onRequestOptions() {
  return jsonResponse({ ok: true });
}

export async function onRequestGet({ env, request }) {
  const comments = await readComments(env?.STATS_KV);
  return jsonResponse({ comments: await publicizeComments(env, comments, request) });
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
  const deviceId = typeof body.deviceId === "string" && DEVICE_ID_RE.test(body.deviceId) ? body.deviceId : "";
  const rankMap = deviceId ? await getLeaderboardRankMap(context.env, context.request).catch(() => new Map()) : new Map();
  const rank = deviceId ? rankMap.get(deviceId) ?? null : null;

  const comment = {
    id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    author,
    text,
    species,
    likes: 0,
    createdAt: Date.now(),
    ...(deviceId ? { deviceId } : {}),
    ...(rank && rank <= 10 ? { authorRank: rank } : {}),
  };

  comments.unshift(comment);
  const trimmed = comments.slice(0, MAX_COMMENTS);
  if (kv) {
    await kv.put(COMMENTS_KEY, JSON.stringify(trimmed));
  }

  return jsonResponse({
    comment: publicizeComment(comment, rankMap),
    comments: await publicizeComments(context.env, trimmed, context.request),
  });
}
