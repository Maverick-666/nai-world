import { jsonResponse, SPECIES_IDS } from "./_shared.js";
import { playerScope } from "./player.js";
import { APP_VERSION, acceptsTelemetry } from "../../js/release.js";

const DAY = 86400000;
const stages = ["open", "enter", "scene", "input", "feedback"];
const shanghaiDate = (now = Date.now()) =>
  new Date(now + 8 * 3600000).toISOString().slice(0, 10);
const shiftDate = (date, amount) =>
  new Date(Date.parse(date + "T00:00:00Z") + amount * DAY).toISOString().slice(0, 10);
const funnelPrefix = (request, version) => `funnel_v1:${playerScope(request)}:${version}:`;

async function mark(db, key, value = "1") {
  const row = await db.prepare(`
    INSERT INTO kv_json (key,value,updated_at) VALUES (?,?,?)
    ON CONFLICT(key) DO NOTHING RETURNING key
  `).bind(key, value, Date.now()).first();
  return Boolean(row?.key);
}

async function increment(db, key) {
  await db.prepare(`
    INSERT INTO counters (key,value,updated_at) VALUES (?,?,?)
    ON CONFLICT(key) DO UPDATE SET value=value+excluded.value, updated_at=excluded.updated_at
  `).bind(key, 1, Date.now()).run();
}

export async function onRequestPost({ request, env }) {
  const body = await request.json().catch(() => null) || {};
  const { deviceId, stage, version } = body;
  if (!acceptsTelemetry(version) || typeof deviceId !== "string" || !/^d_[a-z0-9]{6,32}$/.test(deviceId) ||
      !stages.includes(stage)) return jsonResponse({ error: "invalid_event" }, 400);
  if (!env.STATS_DB) return jsonResponse({ error: "storage_unavailable" }, 503);

  const date = shanghaiDate();
  const prefix = funnelPrefix(request, version);
  const key = `${prefix}${date}:${stage}:${deviceId}`;
  const species = SPECIES_IDS.includes(body.species) ? body.species : "unknown";
  const device = ["mobile","tablet","desktop"].includes(body.device) ? body.device : "unknown";
  const value = stage === "open" ? JSON.stringify({device, entry: body.species === "default" ? "default" : species})
    : stage === "scene" ? JSON.stringify({species}) : "1";
  if (await mark(env.STATS_DB, key, value)) {
    await increment(env.STATS_DB, `${prefix}${date}:${stage}`);
    if (stage === "feedback") {
      const previous = `${prefix}${shiftDate(date, -1)}:feedback:${deviceId}`;
      if (await env.STATS_DB.prepare("SELECT key FROM kv_json WHERE key=?").bind(previous).first()) {
        const d1 = `${prefix}${date}:d1:${deviceId}`;
        if (await mark(env.STATS_DB, d1)) await increment(env.STATS_DB, `${prefix}${date}:d1`);
      }
    }
  }
  return jsonResponse({ ok: true, date });
}

export async function readFunnel(db, request) {
  if (!db) return [];
  const today = shanghaiDate();
  const prefix = funnelPrefix(request, APP_VERSION);
  const start = shiftDate(today, -29);
  const { results } = await db.prepare(
    "SELECT key,value FROM counters WHERE key>=? AND key<?"
  ).bind(prefix + start, prefix + shiftDate(today, 1)).all();
  const days = new Map();
  for (const row of results || []) {
    const [, , , date, stage] = row.key.split(":");
    if (!date || !stage) continue;
    if (!days.has(date)) days.set(date, { date, today: date === today });
    days.get(date)[stage] = Number(row.value) || 0;
  }
  return [...days.values()].sort((a, b) => b.date.localeCompare(a.date));
}
