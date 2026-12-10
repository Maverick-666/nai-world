import { jsonResponse } from "./_shared.js";
import { getDb, readJsonDoc } from "./_d1.js";
import { RELEASE_ROUND } from "../../js/release.js";

const MAX_INVITER_BONUS = 2;
const CLAIMER_BONUS = 1;

function roundKey(request, round) {
  const scope = new URL(request.url).hostname === "nai-world.pages.dev" ? "prod" : "preview";
  return `referral_round_${scope}_${round}`;
}

export async function readReferralTotals(env, request) {
  if (!getDb(env)) return null;
  const doc = await readJsonDoc({ STATS_DB: env.STATS_DB }, roundKey(request, RELEASE_ROUND), {});
  const successful = Object.keys(doc.claimedBy || {}).length;
  const inviterAwards = Object.values(doc.inviters || {}).reduce((sum, inviter) => sum + inviter.bonus, 0);
  return { successful, awards: successful + inviterAwards };
}

function status(doc, deviceId) {
  const inviter = doc.inviters[deviceId];
  return {
    ok: true, code: doc.deviceToCode[deviceId] || null,
    inviterBonus: inviter?.bonus || 0, claimerBonus: doc.claimedBy[deviceId] ? CLAIMER_BONUS : 0,
    totalReferrals: inviter?.claimers.length || 0, maxBonus: MAX_INVITER_BONUS,
  };
}

async function handle({ request, env }, body, action) {
  const { deviceId, round, ref } = body || {};
  if (typeof deviceId !== "string" || !/^d_[a-z0-9]{6,32}$/.test(deviceId)) return jsonResponse({ error: "invalid_device_id" }, 400);
  if (typeof round !== "string" || !round.trim() || round.length > 64) return jsonResponse({ error: "invalid_round" }, 400);
  if (action === "claim" && (typeof ref !== "string" || !/^[a-zA-Z0-9]{8}$/.test(ref))) return jsonResponse({ error: "invalid_ref" }, 400);
  const key = roundKey(request, round);
  const db = getDb(env);
  if (!db) return jsonResponse({ error: "storage_unavailable" }, 503);
  try {
    for (let attempt = 0; attempt < 8; attempt++) {
      const row = await db.prepare("SELECT value FROM kv_json WHERE key = ?").bind(key).first();
      const doc = row ? JSON.parse(row.value) : { codeToDevice: {}, deviceToCode: {}, inviters: {}, claimedBy: {} };
      const current = status(doc, deviceId);
      let result;
      if (action === "status" || (action === "register" && current.code)) return jsonResponse(current);
      if (action === "register") {
        let code;
        do { code = crypto.randomUUID().slice(0, 8); } while (Object.hasOwn(doc.codeToDevice, code));
        doc.codeToDevice[code] = deviceId;
        doc.deviceToCode[deviceId] = code;
        result = status(doc, deviceId);
      } else if (action === "claim") {
        if (!Object.hasOwn(doc.codeToDevice, ref)) return jsonResponse({ error: "unknown_ref" }, 404);
        const owner = doc.codeToDevice[ref];
        if (owner === deviceId) return jsonResponse({ ...current, rewarded: false, reason: "self_referral" });
        if (doc.claimedBy[deviceId]) return jsonResponse({ ...current, rewarded: false, reason: "already_claimed" });
        doc.claimedBy[deviceId] = ref;
        const inviter = doc.inviters[owner] ||= { bonus: 0, claimers: [] };
        inviter.claimers.push(deviceId);
        inviter.bonus = Math.min(MAX_INVITER_BONUS, inviter.claimers.length);
        result = { ok: true, rewarded: true, claimerBonus: CLAIMER_BONUS, inviterBonus: inviter.bonus, maxBonus: MAX_INVITER_BONUS };
      } else {
        return jsonResponse({ error: "unknown_action" }, 400);
      }
      // writeJsonDoc unconditionally replaces the round. Compare the snapshot inside
      // the SQL write so concurrent requests cannot undo another device's reward.
      const write = await db.prepare(
        "INSERT INTO kv_json (key, value, updated_at) VALUES (?, ?, ?) " +
        "ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at WHERE kv_json.value = ?"
      ).bind(key, JSON.stringify(doc), Date.now(), row?.value ?? null).run();
      if (write.meta.changes === 1) return jsonResponse(result);
    }
  } catch {
    return jsonResponse({ error: "storage_unavailable" }, 503);
  }
  return jsonResponse({ error: "retry_later" }, 503);
}

export function onRequestGet(context) {
  return handle(context, Object.fromEntries(new URL(context.request.url).searchParams), "status");
}

export async function onRequestPost(context) {
  const body = await context.request.json().catch(() => null);
  if (!["register", "claim"].includes(body?.action)) return jsonResponse({ error: "unknown_action" }, 400);
  return handle(context, body, body.action);
}
