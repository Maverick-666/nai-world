import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { test } from "node:test";
import { onRequestPost as visit } from "../functions/api/visit.js";
import { onRequestPost as like } from "../functions/api/like.js";
import { onRequestPost as player } from "../functions/api/player.js";
import { onRequestGet as stats } from "../functions/api/stats.js";
import { onRequestGet as getLeaderboard, onRequestPost as postLeaderboard } from "../functions/api/leaderboard.js";
import { onRequestPost as clueReveal } from "../functions/api/clue-reveal.js";
import { onRequestPost as bookmarkPrompt } from "../functions/api/bookmark-prompt.js";
import { onRequestGet as adminGet, onRequestPost as adminPost } from "../functions/api/admin.js";

function createMockD1() {
  const counters = new Map();
  const players = new Set();
  const kvJson = new Map();

  return {
    counters,
    players,
    kvJson,
    prepare(sql) {
      let args = [];
      const stmt = {
        bind(...params) {
          args = params;
          return stmt;
        },
        async first() {
          if (sql.startsWith("SELECT value FROM counters WHERE key = ?")) {
            const key = args[0];
            return counters.has(key) ? { value: counters.get(key) } : null;
          }
          if (sql.startsWith("INSERT INTO counters (key, value, updated_at)")) {
            const [key, delta] = args;
            const next = (counters.get(key) || 0) + Number(delta || 0);
            counters.set(key, next);
            return { value: next };
          }
          if (sql.startsWith("SELECT COUNT(*) AS count FROM players WHERE scope = ?")) {
            const scope = args[0];
            let count = 0;
            for (const entry of players) {
              if (entry.startsWith(`${scope}:`)) count += 1;
            }
            return { count };
          }
          if (sql.startsWith("SELECT value FROM kv_json WHERE key = ?")) {
            const key = args[0];
            return kvJson.has(key) ? { value: kvJson.get(key) } : null;
          }
          throw new Error(`Unhandled first() SQL: ${sql}`);
        },
        async all() {
          if (sql.startsWith("SELECT key, value FROM counters WHERE key IN (")) {
            const results = [];
            for (const k of args) {
              if (counters.has(k)) results.push({ key: k, value: counters.get(k) });
            }
            return { results };
          }
          if (sql.startsWith("SELECT key, value, updated_at FROM kv_json WHERE key >= ?") ||
              sql.startsWith("SELECT value FROM kv_json WHERE key >= ?")) {
            return { results: [] };
          }
          throw new Error(`Unhandled all() SQL: ${sql}`);
        },
        async run() {
          if (sql.startsWith("INSERT OR IGNORE INTO players")) {
            const [scope, deviceId] = args;
            players.add(`${scope}:${deviceId}`);
            return { success: true };
          }
          if (sql.startsWith("INSERT INTO kv_json (key, value, updated_at)")) {
            const [key, value] = args;
            kvJson.set(key, value);
            return { success: true };
          }
          throw new Error(`Unhandled run() SQL: ${sql}`);
        },
      };
      return stmt;
    },
  };
}

function createSpyKV() {
  let putCalls = 0;
  return {
    get putCalls() {
      return putCalls;
    },
    async get() {
      return null;
    },
    async list() {
      return { keys: [], list_complete: true };
    },
    async put() {
      putCalls += 1;
    },
  };
}

test("high-frequency endpoints read/write D1 with zero KV puts", async () => {
  const db = createMockD1();
  const kv = createSpyKV();
  const env = { ADMIN_PASSWORD: "test-password", STATS_DB: db, STATS_KV: kv };

  // 1. Visits & Likes
  const v1 = await visit({ env });
  assert.equal((await v1.json()).visits, 1);
  const v2 = await visit({ env });
  assert.equal((await v2.json()).visits, 2);

  const l1 = await like({
    env,
    request: new Request("https://nai-world.pages.dev/api/like", {
      method: "POST",
      body: JSON.stringify({ species: "crab", delta: 3 }),
    }),
  });
  assert.deepEqual(await l1.json(), { species: "crab", count: 3 });

  // 2. Players deduplication across scopes
  for (const [origin, deviceId] of [
    ["https://nai-world.pages.dev", "d_player01"],
    ["https://nai-world.pages.dev", "d_player01"],
    ["https://nai-world.pages.dev", "d_player02"],
    ["https://preview.nai-world.pages.dev", "d_player03"],
  ]) {
    const res = await player({
      env,
      request: new Request(`${origin}/api/player`, {
        method: "POST",
        body: JSON.stringify({ deviceId }),
      }),
    });
    assert.equal(res.status, 200);
  }

  // 3. Stats batch read + hourly rank initialization in D1
  const stRes = await stats({
    env,
    request: new Request("https://nai-world.pages.dev/api/stats"),
  });
  const stData = await stRes.json();
  assert.equal(stData.visits, 2);
  assert.equal(stData.likes.crab, 3);
  assert.equal(stData.hourlyOrder[0], "crab");
  assert.ok(db.kvJson.has("hourly_rank_state_v1"));

  // 4. Leaderboard submit, unchanged skip, improved write, GET read
  const lb1 = await postLeaderboard({
    env,
    request: new Request("https://nai-world.pages.dev/api/leaderboard", {
      method: "POST",
      body: JSON.stringify({ deviceId: "d_player01", name: "摸鱼的奶蟹", unlockedSpecies: 2, unlockedStates: 10 }),
    }),
  });
  assert.equal((await lb1.json()).totalPlayers, 1);

  const lbSame = await postLeaderboard({
    env,
    request: new Request("https://nai-world.pages.dev/api/leaderboard", {
      method: "POST",
      body: JSON.stringify({ deviceId: "d_player01", name: "摸鱼的奶蟹", unlockedSpecies: 2, unlockedStates: 10 }),
    }),
  });
  assert.equal((await lbSame.json()).unchanged, true);

  const lbGet = await getLeaderboard({
    env,
    request: new Request("https://nai-world.pages.dev/api/leaderboard?deviceId=d_player01"),
  });
  const lbGetData = await lbGet.json();
  assert.equal(lbGetData.me.name, "摸鱼的奶蟹");
  assert.equal(lbGetData.me.unlockedStates, 10);

  // 5. Clue reveal & bookmark prompt via D1
  const clueRes = await clueReveal({
    env,
    request: new Request("https://nai-world.pages.dev/api/clue-reveal", {
      method: "POST",
      body: JSON.stringify({ speciesId: "crab", stateKey: "prop" }),
    }),
  });
  assert.equal((await clueRes.json()).stats.counts["crab:prop"], 1);

  const bmRes = await bookmarkPrompt({
    env,
    request: new Request("https://nai-world.pages.dev/api/bookmark-prompt", {
      method: "POST",
      body: JSON.stringify({ choice: "got_it" }),
    }),
  });
  assert.equal((await bmRes.json()).stats.got_it, 1);

  // 6. Admin read, rename, delete via D1
  const adm1 = await adminGet({
    env,
    request: new Request("https://nai-world.pages.dev/api/admin", {
      headers: { "X-Admin-Password": "test-password" },
    }),
  });
  const admData = await adm1.json();
  assert.deepEqual(admData.traffic, { visits: 2, uniquePlayers: 2, referrals: { successful: 0, awards: 0 } });
  assert.equal(admData.bookmarkPrompt.got_it, 1);
  assert.equal(admData.clueStats.total, 1);
  assert.equal(admData.leaderboard[0].name, "摸鱼的奶蟹");

  const admRename = await adminPost({
    env,
    request: new Request("https://nai-world.pages.dev/api/admin", {
      method: "POST",
      headers: { "X-Admin-Password": "test-password" },
      body: JSON.stringify({ action: "rename_leaderboard", deviceId: "d_player01", name: "改名奶蟹" }),
    }),
  });
  assert.equal((await admRename.json()).leaderboard[0].name, "改名奶蟹");

  const admDel = await adminPost({
    env,
    request: new Request("https://nai-world.pages.dev/api/admin", {
      method: "POST",
      headers: { "X-Admin-Password": "test-password" },
      body: JSON.stringify({ action: "delete_leaderboard", deviceId: "d_player01" }),
    }),
  });
  assert.equal((await admDel.json()).leaderboard.length, 0);

  // Zero KV writes for all high-frequency operations!
  assert.equal(kv.putCalls, 0);
});

test("Pages preview bindings are separate from production", () => {
  const config = JSON.parse(readFileSync(new URL("../wrangler.jsonc", import.meta.url), "utf8"));
  for (const [group, id] of [["kv_namespaces","id"],["d1_databases","database_id"]]) {
    const live = config[group][0], preview = config.env?.preview?.[group]?.[0];
    assert.ok(preview?.[id]);
    assert.equal(preview.binding, live.binding);
    assert.notEqual(preview[id], live[id]);
  }
});
