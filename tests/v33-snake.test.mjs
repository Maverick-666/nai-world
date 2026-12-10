import assert from "node:assert/strict";
import { test } from "node:test";
import { SPECIES_IDS, MAX_TOTAL_STATES, CANDIDATE_IDS } from "../functions/api/_shared.js";
import { onRequestPost as postDifficultyV2 } from "../functions/api/difficulty-v2-survey.js";
import { onRequestPost as postDifficultyV3 } from "../functions/api/difficulty-v3-survey.js";
import { onRequestPost as postDeviceSurvey } from "../functions/api/device-survey.js";
import { onRequestGet as getLeaderboard, onRequestPost as postLeaderboard } from "../functions/api/leaderboard.js";
import { onRequestGet as getAdmin, onRequestPost as postAdmin } from "../functions/api/admin.js";

function createStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
  };
}

function installSceneStubs(storage) {
  globalThis.window = {
    location: { hostname: "localhost" },
    matchMedia: () => ({ matches: false }),
  };
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: storage,
  });
  globalThis.Image = class {
    constructor() {
      this.complete = true;
      this.naturalWidth = 640;
      this.naturalHeight = 640;
    }
    addEventListener() {}
  };
}

function createMockAudio() {
  const calls = [];
  return {
    calls,
    playSnakeHiss: () => calls.push("hiss"),
    playSnakeChomp: () => calls.push("chomp"),
    playSnakeGulp: () => calls.push("gulp"),
    playFluteNote: (i) => calls.push(`flute:${i}`),
    playSnakePortalTransition: () => calls.push("portal"),
    playSnakeArcadeEat: (g) => calls.push(g ? "arcade_gold" : "arcade_eat"),
    playSnakeArcadeBonk: () => calls.push("arcade_bonk"),
    playSnakeArcadeWin: () => calls.push("arcade_win"),
    startSnakeArcadeBgm: (r) => calls.push(`bgm_start:${r}`),
    setSnakeArcadeBgmRate: (r) => calls.push(`bgm_rate:${r}`),
    stopSnakeArcadeBgm: () => calls.push("bgm_stop"),
    playSparkleChime: () => calls.push("chime"),
    playBubble: () => calls.push("pop"),
    playSandShuffle: () => calls.push("shuffle"),
    playNailongLaugh: () => {
      calls.push("laugh");
      return 3.0;
    },
  };
}

test("V3.3+ catalog & backend constants register 18 species, 101 states, and hedgehog candidate", async () => {
  const storage = createStorage();
  installSceneStubs(storage);
  const { SPECIES_CATALOG, NEXT_CANDIDATES, isSpeciesNew, generateRandomNaiName } = await import("../js/community.js?v33_test=2");

  assert.equal(SPECIES_IDS.length, 18);
  assert.equal(SPECIES_IDS.includes("snake"), true);
  assert.equal(SPECIES_IDS.includes("teabag"), true);
  assert.equal(MAX_TOTAL_STATES, 101);
  assert.equal(CANDIDATE_IDS.length, 8);
  assert.equal(CANDIDATE_IDS.includes("hedgehog"), true);
  assert.equal(CANDIDATE_IDS.includes("snake"), false);

  const totalStates = SPECIES_CATALOG.reduce((sum, s) => sum + s.states.length, 0);
  assert.equal(totalStates, 101);
  const snake = SPECIES_CATALOG.find((s) => s.id === "snake");
  const teabag = SPECIES_CATALOG.find((s) => s.id === "teabag");
  assert.ok(snake);
  assert.ok(teabag);
  assert.equal(snake.states.length, 5);
  assert.equal(teabag.states.length, 5);
  assert.equal(isSpeciesNew({ ...teabag, releasedAt: new Date().toISOString() }), true);
  assert.equal(NEXT_CANDIDATES.some((c) => c.id === "hedgehog"), true);
  assert.equal(NEXT_CANDIDATES.some((c) => c.id === "snake"), false);

  const randName = generateRandomNaiName();
  assert.equal(randName.length <= 8, true);
});

test("difficulty_v2 survey validates, stores in separate KV namespace, and moderates cleanly in admin", async () => {
  const store = new Map();
  const metaMap = new Map();
  const kv = {
    async get(k, type) {
      const val = store.get(k);
      if (val == null) return null;
      return type === "json" ? JSON.parse(val) : val;
    },
    async put(k, v, opts = {}) {
      store.set(k, v);
      metaMap.set(k, opts.metadata || null);
    },
    async list({ prefix = "" } = {}) {
      const keys = [];
      for (const name of store.keys()) {
        if (name.startsWith(prefix)) keys.push({ name, metadata: metaMap.get(name) });
      }
      return { keys, list_complete: true };
    },
  };
  const env = { STATS_KV: kv, ADMIN_PASSWORD: "secret-admin-password" };

  await kv.put(
    "difficulty_survey_v1:d_legacy01",
    JSON.stringify({ choice: "too_hard", note: "old note", createdAt: 100 }),
    { metadata: { choice: "too_hard", note: "old note", createdAt: 100 } }
  );

  const badRes = await postDifficultyV2({
    env,
    request: new Request("https://nai-world.pages.dev/api/difficulty-v2-survey", {
      method: "POST",
      body: JSON.stringify({ deviceId: "d_snakeuser1", choice: "other", note: "   " }),
    }),
  });
  assert.equal(badRes.status, 400);

  const r1 = await postDifficultyV2({
    env,
    request: new Request("https://nai-world.pages.dev/api/difficulty-v2-survey", {
      method: "POST",
      body: JSON.stringify({ deviceId: "d_snakeuser1", choice: "other", note: "好多了但第5关还可以慢一点" }),
    }),
  });
  assert.equal(r1.status, 200);
  assert.equal((await r1.json()).choice, "other");

  const r1Dup = await postDifficultyV2({
    env,
    request: new Request("https://nai-world.pages.dev/api/difficulty-v2-survey", {
      method: "POST",
      body: JSON.stringify({ deviceId: "d_snakeuser1", choice: "much_better" }),
    }),
  });
  assert.equal(r1Dup.status, 200);
  assert.equal((await r1Dup.json()).choice, "other");

  const r2 = await postDifficultyV2({
    env,
    request: new Request("https://nai-world.pages.dev/api/difficulty-v2-survey", {
      method: "POST",
      body: JSON.stringify({ deviceId: "d_snakeuser2", choice: "much_better" }),
    }),
  });
  assert.equal(r2.status, 200);

  const adminBefore = await (
    await getAdmin({
      env,
      request: new Request("https://nai-world.pages.dev/api/admin", {
        headers: { "X-Admin-Password": "secret-admin-password" },
      }),
    })
  ).json();

  assert.equal(adminBefore.difficultyV2Survey.counts.much_better, 1);
  assert.equal(adminBefore.difficultyV2Survey.counts.other, 1);
  assert.equal(adminBefore.difficultyV2Survey.notes.length, 1);
  assert.equal(adminBefore.difficultySurvey.counts.too_hard, 1);
  assert.equal(adminBefore.difficultySurvey.notes.length, 1);

  const adminAfter = await (
    await postAdmin({
      env,
      request: new Request("https://nai-world.pages.dev/api/admin", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Admin-Password": "secret-admin-password",
        },
        body: JSON.stringify({ action: "delete_difficulty_v2_survey_note", id: "d_snakeuser1" }),
      }),
    })
  ).json();

  assert.equal(adminAfter.difficultyV2Survey.notes.length, 0);
  assert.equal(adminAfter.difficultyV2Survey.counts.other, 1);
});

test("SnakeArcadeGame supports retro BGM, wall-edge endless ready-freeze, 3 lives, +1 heart per 5 meats, and safe rocks", async () => {
  const storage = createStorage();
  installSceneStubs(storage);
  const {
    SnakeArcadeGame,
    GRID_COLS,
    GRID_ROWS,
    TARGET_SCORE,
    BASE_SPEED,
    MAX_SPEED,
    ENDLESS_MAX_SPEED,
    OBSTACLE_INTERVAL,
    MAX_OBSTACLES,
    ENDLESS_MAX_LIVES,
    ENDLESS_HEAL_MEATS,
  } = await import("../js/scenes/snakeArcade.js?v33_test=3");
  const audio = createMockAudio();
  let winCount = 0;
  const runEnds = [];
  let rngStep = 0;
  const game = new SnakeArcadeGame(audio, {
    onWin: () => {
      winCount += 1;
    },
    onRunEnd: (info) => runEnds.push(info),
    rng: () => {
      rngStep = (rngStep + 0.37) % 1;
      return rngStep;
    },
  });

  assert.equal(GRID_COLS, 16);
  assert.equal(GRID_ROWS, 10);
  assert.equal(TARGET_SCORE, 12);
  assert.equal(BASE_SPEED, 4.2);
  assert.equal(MAX_SPEED, 5.6);
  assert.equal(ENDLESS_MAX_SPEED, 6.8);
  assert.equal(OBSTACLE_INTERVAL, 2);
  assert.equal(MAX_OBSTACLES, 18);
  assert.equal(ENDLESS_MAX_LIVES, 3);
  assert.equal(ENDLESS_HEAL_MEATS, 5);

  game.start();
  assert.equal(game.active, true);
  assert.equal(game.phase, "playing");
  assert.equal(game.lives, 0);
  assert.equal(audio.calls.includes("bgm_start:1"), true);
  assert.equal(game.obstacles.length, 0);
  assert.equal(Math.abs(game.stepInterval - 1 / 4.2) < 1e-6, true);

  // Reverse 180 deg directly from right -> left must be rejected
  assert.equal(game.queueDirection(-1, 0), false);
  assert.equal(game.queueDirection(0, -1), true);
  assert.equal(game.queueDirection(-1, 0), true);
  assert.equal(game.dirQueue.length, 2);

  // Eat 4 meats -> 2 rocks spawned + goldMeat spawned at 4
  game.dirQueue = [];
  game.dir = { x: 1, y: 0 };
  game.segments = [{ x: 5, y: 5 }, { x: 4, y: 5 }, { x: 3, y: 5 }];
  for (let i = 1; i <= 4; i++) {
    game.meat = { x: 5 + i, y: 5 };
    game.update(game.stepInterval + 0.001);
  }
  assert.equal(game.score, 4);
  assert.equal(game.meatsEaten, 4);
  assert.equal(game.obstacles.length, 2);
  assert.ok(game.goldMeat, "4th meat must spawn golden steak");

  // Eat golden steak (+2 score -> 6)
  const gm = game.goldMeat;
  game.segments = [{ x: gm.x - 1, y: gm.y }, { x: gm.x - 2, y: gm.y }];
  game.dir = { x: 1, y: 0 };
  game.dirQueue = [];
  game.update(game.stepInterval + 0.001);
  assert.equal(game.score, 6);
  assert.equal(game.goldMeat, null);
  assert.equal(Math.abs(game.stepInterval - 1 / 4.9) < 1e-6, true);

  // Reach 12 right at the RIGHT WALL edge (15, 3) -> won
  game.score = 11;
  game.segments = [{ x: GRID_COLS - 2, y: 3 }, { x: GRID_COLS - 3, y: 3 }, { x: GRID_COLS - 4, y: 3 }];
  game.dir = { x: 1, y: 0 };
  game.dirQueue = [];
  game.obstacles = [];
  game.meat = { x: GRID_COLS - 1, y: 3 };
  game.update(game.stepInterval + 0.001);
  assert.equal(game.phase, "won");
  assert.equal(winCount, 1);
  assert.equal(audio.calls.includes("bgm_stop"), true);

  // Continue endless -> freezes in "ready" at (15, 3) with 3 lives; update() must NOT move until safe swipe
  assert.equal(game.continueEndless(), true);
  assert.equal(game.endless, true);
  assert.equal(game.lives, 3);
  assert.equal(game.phase, "ready");
  assert.equal(game.readyReason, "endless");
  game.update(1.0);
  assert.equal(game.phase, "ready");
  assert.equal(game.segments[0].x, GRID_COLS - 1);

  // Unsafe right-wall swipe while "ready" is safely ignored without crashing
  assert.equal(game.queueDirection(1, 0), false);
  assert.equal(game.phase, "ready");

  // Safe downward direction resumes to "playing" and eats meat at (15, 4) -> score 13
  game.meat = { x: GRID_COLS - 1, y: 4 };
  assert.equal(game.queueDirection(0, 1), true);
  assert.equal(game.phase, "playing");
  game.update(game.stepInterval + 0.001);
  assert.equal(game.score, 13);

  // Endless collision 1 (3 -> 2 lives): freezes in ready state ("hurt") instead of game over
  game.obstacles = [{ x: 9, y: 4, bornAt: 0 }];
  game.segments = [{ x: 8, y: 4 }, { x: 7, y: 4 }, { x: 6, y: 4 }];
  game.dir = { x: 1, y: 0 };
  game.dirQueue = [];
  game.update(game.stepInterval + 0.001);
  assert.equal(game.lives, 2);
  assert.equal(game.phase, "ready");
  assert.equal(game.readyReason, "hurt");

  // Resume with safe down dir and eat 5 meats -> restores +1 life (2 -> 3)
  game.obstacles = [];
  assert.equal(game.queueDirection(0, 1), true);
  assert.equal(game.phase, "playing");
  game.segments = [{ x: 2, y: 6 }, { x: 1, y: 6 }, { x: 0, y: 6 }];
  game.dir = { x: 1, y: 0 };
  game.dirQueue = [];
  for (let i = 1; i <= 5; i++) {
    game.meat = { x: 2 + i, y: 6 };
    game.update(game.stepInterval + 0.001);
  }
  assert.equal(game.lives, 3);

  // Lose all 3 lives -> finally triggers bonked + stops BGM
  const killIntoWall = () => {
    game.obstacles = [];
    game.segments = [{ x: GRID_COLS - 1, y: 1 }, { x: GRID_COLS - 2, y: 1 }, { x: GRID_COLS - 3, y: 1 }];
    game.dir = { x: 1, y: 0 };
    game.dirQueue = [];
    game.update(game.stepInterval + 0.001);
  };
  killIntoWall();
  assert.equal(game.lives, 2);
  assert.equal(game.phase, "ready");
  game.queueDirection(0, 1);
  killIntoWall();
  assert.equal(game.lives, 1);
  assert.equal(game.phase, "ready");
  game.queueDirection(0, 1);
  killIntoWall();
  assert.equal(game.lives, 0);
  assert.equal(game.phase, "bonked");
  assert.equal(runEnds[runEnds.length - 1].endless, true);
  assert.equal(audio.calls.filter((c) => c === "bgm_stop").length >= 2, true);
});

test("SnakeScene handles slither target, eat->bulge sequence, 4 classic songs, no blank-canvas flute click, and portal transition", async () => {
  const storage = createStorage();
  installSceneStubs(storage);
  const { SnakeScene, FLUTE_SONGS } = await import("../js/scenes/snakeScene.js?v33_test=2");
  const audio = createMockAudio();
  const scene = new SnakeScene(audio);
  scene.init(960, 600);

  // 1. Clicking empty moss rock starts slithering
  scene.onPointerDown({ x: 320, y: 430 }, { tool: "primary", down: true }, 960, 600, null);
  assert.ok(scene.snake.slitherTarget);
  assert.equal(scene.snake.pose, "idle");

  // 2. Feeding meat transitions eat -> bulge sequentially
  scene.snake.slitherTarget = null;
  scene.onPointerDown({ x: scene.snake.x + 50, y: scene.snake.y }, { tool: "secondary", down: true }, 960, 600, null);
  for (let i = 0; i < 15; i++) scene.update(0.05, { tool: "secondary", down: false }, 960, 600, false, null);
  assert.equal(scene.didEatFlag, true);
  assert.equal(scene.snake.pose, "eat");
  assert.equal(audio.calls.includes("chomp"), true);
  assert.equal(audio.calls.includes("gulp"), false);

  for (let i = 0; i < 16; i++) scene.update(0.05, { tool: "secondary", down: false }, 960, 600, false, null);
  assert.equal(scene.snake.pose, "bulge");
  assert.equal(audio.calls.includes("gulp"), true);

  // 3. 4 classic songs + blank-canvas flute click is ignored
  assert.equal(FLUTE_SONGS.length, 4);
  const beforeFluteCalls = audio.calls.length;
  scene.onPointerDown({ x: 250, y: 250 }, { tool: "tertiary", down: true }, 960, 600, null);
  assert.equal(audio.calls.length, beforeFluteCalls);
  assert.equal(scene.melodyStep, 0);

  // Switch song -> 茉莉花 (11 notes)
  const song = scene.nextSong();
  assert.equal(song.title, "茉莉花");
  scene.playFluteHole(song.notes[0]);
  assert.equal(scene.melodyStep, 1);
  // Wrong note does not reset progress
  scene.playFluteHole((song.notes[1] + 3) % 8);
  assert.equal(scene.melodyStep, 1);

  for (let i = 1; i < song.notes.length; i++) {
    scene.playFluteHole(song.notes[i]);
  }
  assert.equal(scene.didDanceFlag, true);
  assert.equal(scene.portalActive, true);
  assert.equal(audio.calls.includes("portal"), true);

  // Portal fades in -> starts arcade at t >= 0.62 -> finishes portal at t >= 1.25
  for (let i = 0; i < 14; i++) scene.update(0.05, { tool: "tertiary", down: false }, 960, 600, false, null);
  assert.equal(scene.arcadeActive, true);
  assert.equal(scene.portalActive, true);
  for (let i = 0; i < 14; i++) scene.update(0.05, { tool: "tertiary", down: false }, 960, 600, false, null);
  assert.equal(scene.portalActive, false);
});

test("Unified main leaderboard uses snakeBestScore as 3rd ranking tier for full-dex players and syncs via CommunityStore", async () => {
  const store = new Map();
  const kv = {
    async get(k) {
      return store.get(k) ?? null;
    },
    async put(k, v) {
      store.set(k, v);
    },
    async list() {
      return { keys: [], list_complete: true };
    },
  };
  const env = { STATS_KV: kv, ADMIN_PASSWORD: "secret-admin-password" };

  // Two full-dex players (91 states, 16 species) differentiated by snakeBestScore
  await postLeaderboard({
    env,
    request: new Request("https://nai-world.pages.dev/api/leaderboard", {
      method: "POST",
      body: JSON.stringify({
        deviceId: "dev_full_low",
        name: "全图鉴一号",
        unlockedSpecies: 16,
        unlockedStates: 91,
        snakeBestScore: 15,
      }),
    }),
  });
  await postLeaderboard({
    env,
    request: new Request("https://nai-world.pages.dev/api/leaderboard", {
      method: "POST",
      body: JSON.stringify({
        deviceId: "dev_full_high",
        name: "全图鉴蛇王",
        unlockedSpecies: 16,
        unlockedStates: 91,
        snakeBestScore: 42,
      }),
    }),
  });
  await postLeaderboard({
    env,
    request: new Request("https://nai-world.pages.dev/api/leaderboard", {
      method: "POST",
      body: JSON.stringify({
        deviceId: "dev_full_tie",
        name: "同分双强",
        unlockedSpecies: 16,
        unlockedStates: 91,
        snakeBestScore: 42,
      }),
    }),
  });
  // Partial-dex player with massive snake score stays below full-dex players
  await postLeaderboard({
    env,
    request: new Request("https://nai-world.pages.dev/api/leaderboard", {
      method: "POST",
      body: JSON.stringify({
        deviceId: "dev_partial",
        name: "纯蛇高手",
        unlockedSpecies: 4,
        unlockedStates: 25,
        snakeBestScore: 99,
      }),
    }),
  });

  // Lower repeat snake score retains 42
  await postLeaderboard({
    env,
    request: new Request("https://nai-world.pages.dev/api/leaderboard", {
      method: "POST",
      body: JSON.stringify({
        deviceId: "dev_full_high",
        name: "全图鉴蛇王",
        unlockedSpecies: 16,
        unlockedStates: 91,
        snakeBestScore: 10,
      }),
    }),
  });

  const lbRes = await (
    await getLeaderboard({
      env,
      request: new Request("https://nai-world.pages.dev/api/leaderboard?deviceId=dev_full_low"),
    })
  ).json();

  assert.equal(lbRes.entries.length, 4);
  assert.equal(lbRes.entries[0].name, "全图鉴蛇王");
  assert.equal(lbRes.entries[0].rank, 1);
  assert.equal(lbRes.entries[0].tied, true);
  assert.equal(lbRes.entries[0].snakeBestScore, 42);
  assert.equal(lbRes.entries[1].name, "同分双强");
  assert.equal(lbRes.entries[1].rank, 1);
  assert.equal(lbRes.entries[1].tied, true);
  assert.equal(lbRes.entries[2].name, "全图鉴一号");
  assert.equal(lbRes.entries[2].rank, 3);
  assert.equal(lbRes.entries[2].tied, false);
  assert.equal(lbRes.entries[3].name, "纯蛇高手");
  assert.equal(lbRes.entries[3].rank, 4);
  assert.equal(lbRes.me.rank, 3);

  const adminData = await (
    await getAdmin({
      env,
      request: new Request("https://nai-world.pages.dev/api/admin", {
        headers: { "X-Admin-Password": "secret-admin-password" },
      }),
    })
  ).json();
  assert.equal(adminData.leaderboard[0].snakeBestScore, 42);
  assert.equal(adminData.snakeLeaderboard, undefined);

  // Verify CommunityStore.recordSnakeScore updates local storage & syncs on flush
  const storage = createStorage();
  storage.setItem("nai_world_lb_name_v1", "爱笑的奶蛇");
  installSceneStubs(storage);
  const posted = [];
  globalThis.window.location = { hostname: "nai-world.pages.dev", protocol: "https:" };
  globalThis.fetch = async (url, init = {}) => {
    posted.push({ url: String(url), method: init.method || "GET", body: init.body ? JSON.parse(init.body) : null });
    return { ok: true, async json() { return { ok: true, entries: [], me: null }; } };
  };
  const { CommunityStore } = await import("../js/community.js?v33_lb_sync=1");
  const cs = new CommunityStore();
  assert.equal(cs.recordSnakeScore(28), true);
  assert.equal(cs.getSnakeBestScore(), 28);
  assert.equal(cs.hasPendingLeaderboardSync(), true);
  await cs.flushLeaderboardSync();
  assert.equal(posted.length, 1);
  assert.equal(posted[0].url, "/api/leaderboard");
  assert.equal(posted[0].body.snakeBestScore, 28);
});

test("permanent device survey validates, allows optional note, deduplicates, isolates env, and moderates in admin", async () => {
  const { PERMANENT_SURVEYS, SURVEY_RESPONSE_KEYS } = await import("../js/release.js?device_test=1");
  assert.deepEqual(PERMANENT_SURVEYS, ["source", "device"]);
  assert.equal(SURVEY_RESPONSE_KEYS.device, "nai_world_device_survey_v1");

  const store = new Map();
  const metaMap = new Map();
  const kv = {
    async get(k, type) {
      const val = store.get(k);
      if (val == null) return null;
      return type === "json" ? JSON.parse(val) : val;
    },
    async put(k, v, opts = {}) {
      store.set(k, v);
      metaMap.set(k, opts.metadata || null);
    },
    async list({ prefix = "" } = {}) {
      const keys = [];
      for (const name of store.keys()) {
        if (name.startsWith(prefix)) keys.push({ name, metadata: metaMap.get(name) });
      }
      return { keys, list_complete: true };
    },
  };
  const env = { STATS_KV: kv, ADMIN_PASSWORD: "secret-admin-password" };

  // Invalid choice & invalid deviceId -> 400
  const badChoice = await postDeviceSurvey({
    env,
    request: new Request("https://nai-world.pages.dev/api/device-survey", {
      method: "POST",
      body: JSON.stringify({ deviceId: "d_devuser1", choice: "tv" }),
    }),
  });
  assert.equal(badChoice.status, 400);

  const badId = await postDeviceSurvey({
    env,
    request: new Request("https://nai-world.pages.dev/api/device-survey", {
      method: "POST",
      body: JSON.stringify({ deviceId: "bad", choice: "mobile" }),
    }),
  });
  assert.equal(badId.status, 400);

  // Valid choices including "other" with empty note and "other" with note
  for (const [deviceId, choice, note] of [
    ["d_devuser1", "mobile", ""],
    ["d_devuser2", "desktop", ""],
    ["d_devuser3", "both", ""],
    ["d_devuser4", "other", ""],
    ["d_devuser5", "other", "iPad Pro"],
  ]) {
    const res = await postDeviceSurvey({
      env,
      request: new Request("https://nai-world.pages.dev/api/device-survey", {
        method: "POST",
        body: JSON.stringify({ deviceId, choice, note }),
      }),
    });
    assert.equal(res.status, 200);
    assert.equal((await res.json()).choice, choice);
  }

  // Deduplicates repeat submission per deviceId
  const dup = await postDeviceSurvey({
    env,
    request: new Request("https://nai-world.pages.dev/api/device-survey", {
      method: "POST",
      body: JSON.stringify({ deviceId: "d_devuser1", choice: "desktop" }),
    }),
  });
  assert.equal(dup.status, 200);
  assert.equal((await dup.json()).choice, "mobile");

  // Preview submission is isolated from production namespace
  const previewRes = await postDeviceSurvey({
    env,
    request: new Request("https://preview.nai-world.pages.dev/api/device-survey", {
      method: "POST",
      body: JSON.stringify({ deviceId: "d_prevuser1", choice: "mobile" }),
    }),
  });
  assert.equal(previewRes.status, 200);

  const adminBefore = await (
    await getAdmin({
      env,
      request: new Request("https://nai-world.pages.dev/api/admin", {
        headers: { "X-Admin-Password": "secret-admin-password" },
      }),
    })
  ).json();
  assert.deepEqual(adminBefore.deviceSurvey.counts, { mobile: 1, desktop: 1, both: 1, other: 2 });
  assert.equal(adminBefore.deviceSurvey.notes.length, 1);
  assert.equal(adminBefore.deviceSurvey.notes[0].id, "d_devuser5");
  assert.equal(adminBefore.deviceSurvey.notes[0].note, "iPad Pro");

  const adminAfter = await (
    await postAdmin({
      env,
      request: new Request("https://nai-world.pages.dev/api/admin", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Admin-Password": "secret-admin-password",
        },
        body: JSON.stringify({ action: "delete_device_survey_note", id: "d_devuser5" }),
      }),
    })
  ).json();
  assert.equal(adminAfter.deviceSurvey.notes.length, 0);
  assert.deepEqual(adminAfter.deviceSurvey.counts, { mobile: 1, desktop: 1, both: 1, other: 2 });
});

test("difficulty_v3 survey & clearer chicken fog clues validate cleanly", async () => {
  const { EGG_RIDDLES } = await import("../js/community.js?v33_clues_check=1");
  const { ACTIVE_TEMPORARY_SURVEYS, FEEDBACK_REVISION } = await import("../js/release.js?v33_clues_check=1");
  assert.deepEqual(ACTIVE_TEMPORARY_SURVEYS, ["content_dir", "difficulty_v3"]);
  assert.equal(FEEDBACK_REVISION, "3.4.0");
  assert.ok(EGG_RIDDLES["chicken:egg_catch_master"].riddle.includes("接蛋牧场"));
  assert.ok(EGG_RIDDLES["chicken:egg_catch_master"].riddle.includes("第 5 关"));
  assert.ok(EGG_RIDDLES["chicken:egg_clean_catch"].riddle.includes("奶屎"));

  const store = new Map();
  const metaMap = new Map();
  const kv = {
    async get(k, type) {
      const val = store.get(k);
      if (val == null) return null;
      return type === "json" ? JSON.parse(val) : val;
    },
    async put(k, v, opts = {}) {
      store.set(k, v);
      metaMap.set(k, opts.metadata || null);
    },
    async list({ prefix = "" } = {}) {
      const keys = [];
      for (const name of store.keys()) {
        if (name.startsWith(prefix)) keys.push({ name, metadata: metaMap.get(name) });
      }
      return { keys, list_complete: true };
    },
  };
  const env = { STATS_KV: kv, ADMIN_PASSWORD: "secret-admin-password" };

  const badRes = await postDifficultyV3({
    env,
    request: new Request("https://nai-world.pages.dev/api/difficulty-v3-survey", {
      method: "POST",
      body: JSON.stringify({ deviceId: "d_chkuser1", choice: "other", note: "  " }),
    }),
  });
  assert.equal(badRes.status, 400);

  const okRes1 = await postDifficultyV3({
    env,
    request: new Request("https://nai-world.pages.dev/api/difficulty-v3-survey", {
      method: "POST",
      body: JSON.stringify({ deviceId: "d_chkuser1", choice: "much_better" }),
    }),
  });
  assert.equal(okRes1.status, 200);

  const okRes2 = await postDifficultyV3({
    env,
    request: new Request("https://nai-world.pages.dev/api/difficulty-v3-survey", {
      method: "POST",
      body: JSON.stringify({ deviceId: "d_chkuser2", choice: "other", note: "第5关好多了" }),
    }),
  });
  assert.equal(okRes2.status, 200);

  const adminBefore = await (
    await getAdmin({
      env,
      request: new Request("https://nai-world.pages.dev/api/admin", {
        headers: { "X-Admin-Password": "secret-admin-password" },
      }),
    })
  ).json();
  assert.equal(adminBefore.difficultyV3Survey.counts.much_better, 1);
  assert.equal(adminBefore.difficultyV3Survey.counts.other, 1);
  assert.equal(adminBefore.difficultyV3Survey.notes.length, 1);

  const adminAfter = await (
    await postAdmin({
      env,
      request: new Request("https://nai-world.pages.dev/api/admin", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Admin-Password": "secret-admin-password",
        },
        body: JSON.stringify({ action: "delete_difficulty_v3_survey_note", id: "d_chkuser2" }),
      }),
    })
  ).json();
  assert.equal(adminAfter.difficultyV3Survey.notes.length, 0);
  assert.equal(adminAfter.difficultyV3Survey.counts.other, 1);
});
