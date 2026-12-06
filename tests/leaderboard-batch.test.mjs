import assert from "node:assert/strict";
import { test } from "node:test";
import { onRequestPost as postLeaderboard } from "../functions/api/leaderboard.js";

function createMockKV(initial = {}) {
  const store = new Map(Object.entries(initial));
  let putCalls = 0;
  let throwOnPut = false;
  return {
    get putCalls() {
      return putCalls;
    },
    setThrowOnPut(val) {
      throwOnPut = Boolean(val);
    },
    async get(key) {
      return store.get(key) ?? null;
    },
    async put(key, value) {
      if (throwOnPut) {
        throw new Error("KV put() limit exceeded for the day.");
      }
      putCalls += 1;
      store.set(key, value);
    },
  };
}

test("leaderboard POST skips KV write when name and progress are unchanged and handles KV quota errors", async () => {
  const kv = createMockKV();
  const makePost = (payload) =>
    postLeaderboard({
      env: { STATS_KV: kv },
      request: new Request("https://nai-world.pages.dev/api/leaderboard", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      }),
    });

  // 1. First submission writes once
  const r1 = await makePost({
    deviceId: "d_batchtest1",
    name: "摸鱼的奶蟹",
    unlockedSpecies: 1,
    unlockedStates: 5,
  });
  assert.equal(r1.status, 200);
  const d1 = await r1.json();
  assert.equal(d1.ok, true);
  assert.equal(d1.unchanged, undefined);
  assert.equal(kv.putCalls, 1);

  // 2. Identical resubmission skips KV write
  const r2 = await makePost({
    deviceId: "d_batchtest1",
    name: "摸鱼的奶蟹",
    unlockedSpecies: 1,
    unlockedStates: 5,
  });
  assert.equal(r2.status, 200);
  const d2 = await r2.json();
  assert.equal(d2.ok, true);
  assert.equal(d2.unchanged, true);
  assert.equal(kv.putCalls, 1);

  // 3. Improved progress writes once
  const r3 = await makePost({
    deviceId: "d_batchtest1",
    name: "摸鱼的奶蟹",
    unlockedSpecies: 1,
    unlockedStates: 7,
  });
  assert.equal(r3.status, 200);
  const d3 = await r3.json();
  assert.equal(d3.ok, true);
  assert.equal(d3.unchanged, undefined);
  assert.equal(kv.putCalls, 2);

  // 4. Simulated KV write failure returns clean 503 JSON
  kv.setThrowOnPut(true);
  const r4 = await makePost({
    deviceId: "d_batchtest1",
    name: "摸鱼的奶蟹",
    unlockedSpecies: 2,
    unlockedStates: 10,
  });
  assert.equal(r4.status, 503);
  const d4 = await r4.json();
  assert.equal(d4.error, "kv_write_failed");
});

test("CommunityStore batches rapid unlocks, flushes on leaderboard open, and deduplicates keepalive flushes", async () => {
  const storage = new Map();
  storage.set("nai_world_device_id_v1", "d_clientbatch1");
  storage.set("nai_world_lb_name_v1", "干饭的奶猫");

  globalThis.window = { location: { hostname: "nai-world.pages.dev", protocol: "https:" } };
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: {
      getItem: (key) => storage.get(key) ?? null,
      setItem: (key, value) => storage.set(key, String(value)),
    },
  });

  const fetchCalls = [];
  let serverEntry = {
    uid: "u1",
    isSelf: true,
    rank: 1,
    tied: false,
    name: "干饭的奶猫",
    unlockedSpecies: 0,
    unlockedStates: 0,
  };

  let resolvePostGate = null;
  let postGatePromise = null;

  globalThis.fetch = async (url, init = {}) => {
    fetchCalls.push({ url: String(url), method: init.method || "GET", keepalive: Boolean(init.keepalive), body: init.body });
    if (String(url).startsWith("/api/leaderboard") && (init.method || "GET") === "POST") {
      if (postGatePromise) await postGatePromise;
      const body = JSON.parse(init.body);
      serverEntry = {
        ...serverEntry,
        name: body.name,
        unlockedSpecies: body.unlockedSpecies,
        unlockedStates: body.unlockedStates,
      };
      return {
        ok: true,
        async json() {
          return { ok: true, entries: [serverEntry], totalPlayers: 1, me: serverEntry };
        },
      };
    }
    if (String(url).startsWith("/api/leaderboard")) {
      return {
        ok: true,
        async json() {
          return { entries: [serverEntry], totalPlayers: 1, me: serverEntry };
        },
      };
    }
    return { ok: true, async json() { return {}; } };
  };

  const { CommunityStore, LB_SYNC_BATCH_MS } = await import("../js/community.js?batch_test=1");
  assert.equal(LB_SYNC_BATCH_MS, 180000);

  const store = new CommunityStore();

  // Rapidly unlock 4 states on crab
  store.recordState("crab", "pet");
  store.recordState("crab", "burrow");
  store.recordState("crab", "pinch");
  store.recordState("crab", "prop");

  // Must NOT fire immediately after 1.2s; only 1 batched timer should be scheduled
  assert.ok(store._lbSyncTimer !== null);
  assert.equal(fetchCalls.length, 0);
  assert.equal(store.hasPendingLeaderboardSync(), true);

  // Opening leaderboard while dirty flushes once via POST and skips redundant GET
  await store.syncAndFetchLeaderboard();
  assert.equal(fetchCalls.length, 1);
  assert.equal(fetchCalls[0].method, "POST");
  assert.equal(JSON.parse(fetchCalls[0].body).unlockedStates, 4);
  assert.equal(store.hasPendingLeaderboardSync(), false);
  assert.equal(store._lbSyncTimer, null);

  // Opening leaderboard when clean only performs a GET (0 POST writes)
  fetchCalls.length = 0;
  await store.syncAndFetchLeaderboard();
  assert.equal(fetchCalls.length, 1);
  assert.equal(fetchCalls[0].method, "GET");

  // Unlock another state, then trigger concurrent flushes (e.g. visibilitychange + pagehide)
  store.recordState("crab", "laugh");
  assert.equal(store.hasPendingLeaderboardSync(), true);
  fetchCalls.length = 0;
  postGatePromise = new Promise((resolve) => {
    resolvePostGate = resolve;
  });

  const p1 = store.flushLeaderboardSync({ keepalive: true });
  const p2 = store.flushLeaderboardSync({ keepalive: true });
  assert.equal(fetchCalls.length, 1);
  assert.equal(fetchCalls[0].keepalive, true);

  resolvePostGate();
  await Promise.all([p1, p2]);
  assert.equal(fetchCalls.length, 1);
  assert.equal(store.hasPendingLeaderboardSync(), false);
});
