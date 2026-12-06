import { readInt, incrementInt } from "./_shared.js";

export function getDb(storage) {
  return storage?.STATS_DB || null;
}

export function getKv(storage) {
  if (!storage) return null;
  if (typeof storage.get === "function") return storage;
  return storage.STATS_KV || null;
}

export async function readCounter(storage, key) {
  const db = getDb(storage);
  const kv = getKv(storage);
  if (db) {
    try {
      const row = await db.prepare("SELECT value FROM counters WHERE key = ?").bind(key).first();
      if (row && row.value !== undefined && row.value !== null) {
        const n = Number.parseInt(String(row.value), 10);
        return Number.isFinite(n) && n >= 0 ? n : 0;
      }
    } catch {
      // Fallback to KV if D1 read fails unexpectedly
    }
  }
  return readInt(kv, key);
}

export async function readCountersBatch(storage, keys) {
  if (!Array.isArray(keys) || keys.length === 0) return {};
  const db = getDb(storage);
  const kv = getKv(storage);
  if (db) {
    try {
      const placeholders = keys.map(() => "?").join(",");
      const res = await db
        .prepare(`SELECT key, value FROM counters WHERE key IN (${placeholders})`)
        .bind(...keys)
        .all();
      const rows = Array.isArray(res?.results) ? res.results : [];
      if (rows.length > 0 || !kv) {
        const out = Object.fromEntries(keys.map((k) => [k, 0]));
        for (const row of rows) {
          if (row && typeof row.key === "string" && row.key in out) {
            const n = Number.parseInt(String(row.value ?? "0"), 10);
            out[row.key] = Number.isFinite(n) && n >= 0 ? n : 0;
          }
        }
        return out;
      }
    } catch {
      // Fallback to KV if D1 batch read fails unexpectedly
    }
  }
  const vals = await Promise.all(keys.map((k) => readInt(kv, k)));
  const out = {};
  keys.forEach((k, i) => {
    out[k] = vals[i];
  });
  return out;
}

export async function incrementCounter(storage, key, delta = 1) {
  const db = getDb(storage);
  if (db) {
    const now = Date.now();
    const row = await db
      .prepare(
        "INSERT INTO counters (key, value, updated_at) VALUES (?, ?, ?) " +
          "ON CONFLICT(key) DO UPDATE SET value = value + excluded.value, updated_at = excluded.updated_at " +
          "RETURNING value"
      )
      .bind(key, delta, now)
      .first();
    const n = Number.parseInt(String(row?.value ?? delta), 10);
    return Number.isFinite(n) && n >= 0 ? n : delta;
  }
  return incrementInt(getKv(storage), key, delta);
}

export async function recordUniquePlayer(storage, scope, deviceId) {
  const db = getDb(storage);
  if (db) {
    await db
      .prepare("INSERT OR IGNORE INTO players (scope, device_id, created_at) VALUES (?, ?, ?)")
      .bind(scope, deviceId, Date.now())
      .run();
    return true;
  }
  const kv = getKv(storage);
  if (!kv) throw new Error("storage_unavailable");
  const key = `players:${scope}:${deviceId}`;
  if ((await kv.get(key)) === null) {
    await kv.put(key, "1");
  }
  return true;
}

export async function countUniquePlayers(storage, scope) {
  const db = getDb(storage);
  if (db) {
    const row = await db.prepare("SELECT COUNT(*) AS count FROM players WHERE scope = ?").bind(scope).first();
    return Math.max(0, Number(row?.count) || 0);
  }
  const kv = getKv(storage);
  if (!kv) return null;
  const prefix = `players:${scope}:`;
  let count = 0;
  let cursor;
  do {
    const page = await kv.list({ prefix, cursor });
    count += page.keys.length;
    cursor = page.list_complete ? undefined : page.cursor;
  } while (cursor);
  return count;
}

export async function readJsonDoc(storage, key, fallback) {
  const db = getDb(storage);
  const kv = getKv(storage);
  if (db) {
    try {
      const row = await db.prepare("SELECT value FROM kv_json WHERE key = ?").bind(key).first();
      if (row && typeof row.value === "string") {
        const parsed = JSON.parse(row.value);
        return parsed ?? fallback;
      }
    } catch {
      // Fall through to KV fallback or default
    }
  }
  if (!kv) return fallback;
  try {
    const raw = await kv.get(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}

export async function writeJsonDoc(storage, key, obj) {
  const db = getDb(storage);
  if (db) {
    await db
      .prepare(
        "INSERT INTO kv_json (key, value, updated_at) VALUES (?, ?, ?) " +
          "ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at"
      )
      .bind(key, JSON.stringify(obj), Date.now())
      .run();
    return true;
  }
  const kv = getKv(storage);
  if (!kv) return false;
  await kv.put(key, JSON.stringify(obj));
  return true;
}
