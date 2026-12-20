import { playerScope } from "./player.js";
import { jsonResponse, sanitizePlainText } from "./_shared.js";
import { hasSpamUrl, sanitizeText } from "./comments.js";

const DEVICE_ID_RE = /^d_[a-z0-9]{6,32}$/;
const MESSAGE_ID_RE = /^[a-z0-9-]{6,48}$/i;

function inboxPrefix(request) {
  const isProduction = playerScope(request) === "prod";
  return isProduction ? "author_inbox_v1:" : "author_inbox_preview_v1:";
}

// 只短暂保存待收信的设备与信件编号。正文、回复及忽略状态每次从 KV 核实。
const recipientIndex = new WeakMap();

export async function readAuthorMessages(kv, request, deviceId = "") {
  if (!kv) return [];
  const prefix = inboxPrefix(request);
  const cached = recipientIndex.get(kv);
  const list = [];
  let complete = true;
  async function readBatch(ids) {
    for (let i = 0; i < ids.length; i += 8) {
      const batch = ids.slice(i, i + 8);
      const docs = await Promise.all(batch.map(id => kv.get(prefix + id, "json").catch(() => {
        complete = false;
        return null;
      })));
      docs.forEach((doc, j) => {
        if (doc && typeof doc === "object") list.push({ id: batch[j], ...doc });
      });
    }
  }
  if (deviceId && cached?.prefix === prefix && cached.until > Date.now()) {
    await readBatch(cached.byDevice.get(deviceId) || []);
    return list;
  }
  let cursor;
  do {
    const page = await kv.list({ prefix, cursor });
    await readBatch(page.keys.map(({ name }) => name.slice(prefix.length)));
    cursor = page.list_complete ? undefined : page.cursor;
  } while (cursor);
  list.sort((a, b) => (Number(b.createdAt) || 0) - (Number(a.createdAt) || 0));
  if (!complete) return list;
  const byDevice = new Map();
  for (const letter of list) {
    const target = letter.targetDeviceId;
    if (!target || !matchesTarget(letter, target)) continue;
    if (!byDevice.has(target)) byDevice.set(target, []);
    byDevice.get(target).push(letter.id);
  }
  recipientIndex.set(kv, { prefix, byDevice, until: Date.now() + 60000 });
  return list;
}

export async function createAuthorMessage(kv, request, payload) {
  if (!kv) return { ok: false, error: "storage_unavailable" };
  const targetDeviceId =
    typeof payload?.targetDeviceId === "string" && DEVICE_ID_RE.test(payload.targetDeviceId)
      ? payload.targetDeviceId
      : "";
  const targetName = sanitizePlainText(payload?.targetName || "", 16);
  const message = sanitizeText(payload?.message || "", 300);

  if (!targetDeviceId) {
    return { ok: false, error: "target_required" };
  }
  if (message.length < 2) {
    return { ok: false, error: "empty_message" };
  }

  const id = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  const doc = {
    targetDeviceId,
    targetName,
    message,
    createdAt: Date.now(),
    dismissedBy: [],
    reply: null,
  };
  await kv.put(inboxPrefix(request) + id, JSON.stringify(doc));
  recipientIndex.delete(kv);
  return { ok: true, id, doc };
}

export async function deleteAuthorMessage(kv, request, id) {
  if (!kv || !MESSAGE_ID_RE.test(id)) return;
  await kv.delete(inboxPrefix(request) + id);
}

function matchesTarget(letter, deviceId) {
  if (letter.reply) return false;
  if (Array.isArray(letter.dismissedBy) && deviceId && letter.dismissedBy.includes(deviceId)) {
    return false;
  }
  return Boolean(deviceId && letter.targetDeviceId === deviceId);
}

export async function onRequestOptions() {
  return jsonResponse({ ok: true });
}

export async function onRequestGet({ request, env }) {
  const url = new URL(request.url);
  const rawDid = url.searchParams.get("deviceId") || "";
  const deviceId = DEVICE_ID_RE.test(rawDid) ? rawDid : "";
  if (!deviceId) {
    return jsonResponse({ messages: [] });
  }
  const all = await readAuthorMessages(env?.STATS_KV, request, deviceId);
  const matched = all
    .filter((m) => matchesTarget(m, deviceId))
    .map((m) => ({
      id: m.id,
      message: m.message,
      createdAt: Number(m.createdAt) || 0,
    }));
  return jsonResponse({ messages: matched });
}

export async function onRequestPost({ request, env }) {
  const kv = env?.STATS_KV;
  if (!kv) return jsonResponse({ error: "storage_unavailable" }, 503);

  const body = await request.json().catch(() => null);
  const action = String(body?.action || "");
  const id = String(body?.id || "");
  const deviceId = typeof body?.deviceId === "string" && DEVICE_ID_RE.test(body.deviceId) ? body.deviceId : "";
  if (!MESSAGE_ID_RE.test(id) || !deviceId) {
    return jsonResponse({ error: "invalid_request" }, 400);
  }

  const key = inboxPrefix(request) + id;
  const letter = await kv.get(key, "json").catch(() => null);
  if (!letter) return jsonResponse({ error: "not_found" }, 404);
  if (!matchesTarget(letter, deviceId)) {
    return jsonResponse({ error: "forbidden" }, 403);
  }

  if (action === "dismiss") {
    const dismissedBy = Array.isArray(letter.dismissedBy) ? [...letter.dismissedBy] : [];
    if (deviceId && !dismissedBy.includes(deviceId)) dismissedBy.push(deviceId);
    await kv.put(key, JSON.stringify({ ...letter, dismissedBy }));
    return jsonResponse({ ok: true });
  }

  if (action === "reply") {
    const text = sanitizeText(body?.text || "", 300);
    if (text.length < 2) return jsonResponse({ error: "too_short" }, 400);
    if (hasSpamUrl(text)) return jsonResponse({ error: "spam_blocked" }, 400);
    await kv.put(
      key,
      JSON.stringify({
        ...letter,
        reply: {
          text,
          repliedAt: Date.now(),
          deviceId,
        },
      })
    );
    return jsonResponse({ ok: true });
  }

  return jsonResponse({ error: "unknown_action" }, 400);
}
