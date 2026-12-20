import { playerScope } from "./player.js";
import { SPECIES_IDS, jsonResponse } from "./_shared.js";
import { hasSpamUrl, sanitizeText } from "./comments.js";

const DEVICE_ID_RE = /^d_[a-z0-9]{6,32}$/;

function inboxPrefix(request) {
  const production = playerScope(request) === "prod";
  return production ? "guestbook_private:" : "guestbook_private_preview:";
}

export async function readPrivateComments(kv, request) {
  if (!kv) return [];
  const comments = [];
  const prefix = inboxPrefix(request);
  let cursor;
  do {
    const page = await kv.list({ prefix, cursor });
    for (const { name, metadata } of page.keys) {
      if (metadata) comments.push({
        id: name.slice(prefix.length),
        ...metadata,
        author: "匿名观察员",
        private: true,
      });
    }
    cursor = page.list_complete ? undefined : page.cursor;
  } while (cursor);
  return comments;
}

export async function deletePrivateComment(kv, request, id) {
  if (kv && /^[a-f0-9-]{36}$/.test(id)) await kv.delete(inboxPrefix(request) + id);
}

export async function onRequestPost({ request, env }) {
  const kv = env?.STATS_KV;
  if (!kv) return jsonResponse({ error: "storage_unavailable" }, 503);
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") return jsonResponse({ error: "invalid_json" }, 400);

  const text = sanitizeText(body.text, 120);
  if (text.length < 2) return jsonResponse({ error: "too_short" }, 400);
  if (hasSpamUrl(text)) return jsonResponse({ error: "spam_blocked" }, 400);

  const deviceId = typeof body.deviceId === "string" && DEVICE_ID_RE.test(body.deviceId) ? body.deviceId : "";
  const note = {
    text,
    species: SPECIES_IDS.includes(body.species) ? body.species : "all",
    createdAt: Date.now(),
    ...(deviceId ? { deviceId } : {}),
  };
  try {
    await kv.put(inboxPrefix(request) + crypto.randomUUID(), "", { metadata: note });
  } catch {
    return jsonResponse({ error: "storage_unavailable" }, 503);
  }
  return jsonResponse({ ok: true });
}
