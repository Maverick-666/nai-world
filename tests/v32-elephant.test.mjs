import assert from "node:assert/strict";
import { test } from "node:test";
import { ScreenWaterOverlay, LS_SCREEN_WATER_KEY, CLEAR_THRESHOLD } from "../js/screenWater.js";
import { onRequestPost as postContentDir } from "../functions/api/content-dir-survey.js";
import { onRequestPost as postDifficulty } from "../functions/api/difficulty-survey.js";
import { onRequestGet as getAdmin, onRequestPost as postAdmin } from "../functions/api/admin.js";
import { MAX_TOTAL_STATES } from "../functions/api/_shared.js";
import { ACTIVE_TEMPORARY_SURVEYS, FEEDBACK_REVISION, RELEASE_ROUND } from "../js/release.js";

function createStorage() {
  const map = new Map();
  return {
    _map: map,
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
  };
}

function createNoopCtx2d() {
  const grad = { addColorStop() {} };
  const target = {
    canvas: { width: 1280, height: 800 },
    save() {},
    restore() {},
    beginPath() {},
    closePath() {},
    moveTo() {},
    lineTo() {},
    quadraticCurveTo() {},
    bezierCurveTo() {},
    arc() {},
    ellipse() {},
    rect() {},
    roundRect() {},
    fill() {},
    stroke() {},
    fillRect() {},
    clearRect() {},
    strokeRect() {},
    translate() {},
    rotate() {},
    scale() {},
    clip() {},
    drawImage() {},
    getImageData: (_x, _y, w, h) => ({
      data: new Uint8ClampedArray(Math.max(4, Math.ceil(w) * Math.ceil(h) * 4)),
    }),
    putImageData() {},
    createLinearGradient: () => grad,
    createRadialGradient: () => grad,
    measureText: (t) => ({ width: String(t || "").length * 8 }),
    fillText() {},
    strokeText() {},
  };
  return new Proxy(target, {
    get(obj, prop) {
      if (prop in obj) return obj[prop];
      return () => {};
    },
  });
}

function installSceneStubs(storage) {
  globalThis.window = {
    location: { hostname: "localhost", protocol: "http:" },
    innerWidth: 1280,
    innerHeight: 800,
    matchMedia: () => ({ matches: false }),
  };
  globalThis.document = {
    createElement: (tag) => {
      if (tag === "canvas") {
        const ctx = createNoopCtx2d();
        return { width: 1280, height: 800, getContext: () => ctx };
      }
      return {};
    },
  };
  globalThis.Image = class MockImage {
    constructor() {
      this.naturalWidth = 640;
      this.naturalHeight = 480;
    }
    set src(_v) {}
  };
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: storage,
  });
}

function createMockAudio() {
  const calls = [];
  const base = {
    calls,
    playSeedDrop: () => calls.push("seedDrop"),
    playMunch: () => calls.push("munch"),
    playElephantStep: () => calls.push("step"),
    playElephantRumble: () => calls.push("rumble"),
    playElephantSpray: () => calls.push("elephantSpray"),
    playWaterSpray: () => calls.push("waterSpray"),
    playGlassWipe: (spd) => calls.push(["glassWipe", spd]),
    playMudSplat: () => calls.push("mudSplat"),
    playMelonBounce: (c) => calls.push(["melonBounce", c]),
    playMelonCrack: () => calls.push("melonCrack"),
    playPteroSwoop: () => calls.push("pteroSwoop"),
  };
  return new Proxy(base, {
    get(obj, prop) {
      if (prop in obj) return obj[prop];
      return () => {};
    },
  });
}

function createMockKV() {
  const store = new Map();
  return {
    _store: store,
    async get(key, type) {
      if (!store.has(key)) return null;
      const entry = store.get(key);
      if (type === "json") return JSON.parse(entry.value);
      return entry.value;
    },
    async put(key, val, opts = {}) {
      store.set(key, { value: String(val), metadata: opts.metadata || null });
    },
    async list({ prefix = "", cursor } = {}) {
      const keys = [];
      for (const [name, entry] of store.entries()) {
        if (name.startsWith(prefix)) keys.push({ name, metadata: entry.metadata });
      }
      void cursor;
      return { keys, list_complete: true };
    },
  };
}

test("ScreenWaterOverlay spray intercepts clicks everywhere, stays active after partial wipe, persists across reload, and clears at >= 94%", () => {
  const storage = createStorage();
  const audio = createMockAudio();
  const water = new ScreenWaterOverlay({ audio, storage, document: null, window: { innerWidth: 1280, innerHeight: 720, devicePixelRatio: 1 } });

  water.spray();
  assert.equal(water.active, true);
  assert.equal(water.droplets.length, 132);
  assert.equal(water.getClearedRatio(), 0);
  assert.equal(water.isWetAtClient(640, 360), true);
  assert.equal(water.isWetAtClient(120, 80), true);

  // Two short wipes only clear local strip: wiped spot allows click-through, distant spot still blocked
  water.wipeSegment(600, 360, 680, 360, 260);
  water.wipeSegment(680, 360, 620, 360, 260);
  assert.equal(water.isWetAtClient(640, 360), false);
  assert.equal(water.isWetAtClient(120, 80), true);
  assert.equal(water.active, true);
  assert.ok(water.getClearedRatio() > 0 && water.getClearedRatio() < CLEAR_THRESHOLD);

  // Persist across refresh / species change
  water.saveState();
  assert.ok(storage.getItem(LS_SCREEN_WATER_KEY));

  const reloaded = new ScreenWaterOverlay({ audio, storage, document: null, window: { innerWidth: 1280, innerHeight: 720, devicePixelRatio: 1 } });
  assert.equal(reloaded.active, true);
  assert.equal(reloaded.isWetAtClient(640, 360), false);
  assert.equal(reloaded.isWetAtClient(120, 80), true);

  // Scrubbing across whole screen clears >= 94% and removes persisted state
  for (let y = 20; y <= 700; y += 52) {
    reloaded.wipeSegment(10, y, 1270, y, 360);
  }
  assert.equal(reloaded.active, false);
  assert.equal(storage.getItem(LS_SCREEN_WATER_KEY), null);
});

test("ElephantScene partial & full mud baths wade slowly into waterhole to soak clean, exit only on dry-land click, and clean waterhole click sprays screen", async () => {
  const storage = createStorage();
  installSceneStubs(storage);
  const { ElephantScene } = await import("../js/scenes/elephantScene.js?v32_test=1");

  const audio = createMockAudio();
  let screenSprayCount = 0;
  const scene = new ElephantScene(audio, {
    onScreenSpray: () => {
      screenSprayCount += 1;
    },
  });
  const W = 1280;
  const H = 800;
  scene.init(W, H);

  const mockEgg = { active: false, getSuspicionLevel: () => 0, addProvocation: () => {} };
  const input = { tool: "tertiary", active: true, down: false, x: scene.elephant.x, y: scene.elephant.y - 60 };

  // 1) Partial mud (1 hit) -> click waterhole -> wades in & soaks clean without spraying screen
  scene.onPointerDown({ x: scene.elephant.x, y: scene.elephant.y - 60 }, input, W, H, mockEgg);
  for (let i = 0; i < 30; i++) scene.update(0.02, input, W, H, false, mockEgg);
  assert.equal(scene.elephant.mudHits, 1);

  input.tool = "primary";
  scene.onPointerDown({ x: W * 0.8, y: H * 0.72 }, input, W, H, mockEgg);
  assert.equal(scene.elephant.state, "wadingIn");
  for (let i = 0; i < 400; i++) scene.update(0.025, input, W, H, false, mockEgg);
  assert.equal(scene.elephant.state, "soaking");
  assert.equal(scene.elephant.bathDepth, 1);
  assert.equal(scene.elephant.mudHits, 0);
  assert.equal(screenSprayCount, 0);

  // Stays soaking over extended idle updates until user clicks dry land
  for (let i = 0; i < 200; i++) scene.update(0.03, input, W, H, false, mockEgg);
  assert.equal(scene.elephant.state, "soaking");

  // Click dry land -> wades back out cleanly onto savanna
  scene.onPointerDown({ x: W * 0.28, y: H * 0.74 }, input, W, H, mockEgg);
  assert.equal(scene.elephant.state, "wadingOut");
  for (let i = 0; i < 360; i++) scene.update(0.025, input, W, H, false, mockEgg);
  assert.equal(scene.elephant.state, "idle");
  assert.equal(scene.elephant.bathDepth, 0);
  assert.equal(screenSprayCount, 0);

  // 2) Full mud (3 hits -> elephant-muddy) -> click waterhole -> wades in, rinses clean & soaks
  input.tool = "tertiary";
  for (let hit = 0; hit < 3; hit++) {
    scene.onPointerDown({ x: scene.elephant.x, y: scene.elephant.y - 60 }, input, W, H, mockEgg);
    for (let i = 0; i < 30; i++) scene.update(0.02, input, W, H, false, mockEgg);
  }
  assert.equal(scene.elephant.isMuddy(), true);
  assert.equal(scene.didMudFlag, true);

  input.tool = "primary";
  scene.onPointerDown({ x: W * 0.8, y: H * 0.72 }, input, W, H, mockEgg);
  assert.equal(scene.elephant.state, "wadingIn");
  for (let i = 0; i < 400; i++) scene.update(0.025, input, W, H, false, mockEgg);
  assert.equal(scene.elephant.state, "soaking");
  assert.equal(scene.elephant.isMuddy(), false);
  assert.equal(screenSprayCount, 0);

  // Exit water, then click waterhole while clean -> triggers drink -> spray -> onScreenSpray
  scene.onPointerDown({ x: W * 0.35, y: H * 0.74 }, input, W, H, mockEgg);
  for (let i = 0; i < 360; i++) scene.update(0.025, input, W, H, false, mockEgg);
  assert.equal(scene.elephant.state, "idle");

  const spot = scene.habitat.getWaterDrinkSpot();
  scene.elephant.x = spot.x;
  scene.elephant.y = spot.y;
  scene.onPointerDown({ x: W * 0.8, y: H * 0.72 }, input, W, H, mockEgg);
  assert.equal(scene.elephant.state, "drinking");

  for (let i = 0; i < 80; i++) scene.update(0.02, input, W, H, false, mockEgg);
  assert.equal(scene.didDrinkFlag, true);
  assert.equal(screenSprayCount, 1);

  // 3) Autonomous idle wandering over 60+ seconds NEVER auto-walks to spray water
  scene.elephant.state = "idle";
  scene.elephant.x = W * 0.35;
  for (let i = 0; i < 1500; i++) {
    scene.update(0.05, { tool: "primary", active: false, down: false, x: 10, y: 10 }, W, H, false, mockEgg);
    assert.notEqual(scene.elephant.state, "drinking");
    assert.notEqual(scene.elephant.state, "spraying");
    assert.equal(scene.habitat.isWaterholePoint(scene.elephant.x, scene.elephant.y), false);
  }
  assert.equal(screenSprayCount, 1);
});

test("ElephantScene 5-bounce watermelon juggle spawns pterosaur from elephant's closer screen edge; drop cracks melon", async () => {
  const storage = createStorage();
  installSceneStubs(storage);
  const { ElephantScene } = await import("../js/scenes/elephantScene.js?v32_test=2");

  const audio = createMockAudio();
  const scene = new ElephantScene(audio);
  const W = 1280;
  const H = 800;
  scene.init(W, H);
  scene.elephant.x = W * 0.25; // left side -> ptero must swoop from left

  const mockEgg = { active: false, getSuspicionLevel: () => 0, addProvocation: () => {} };
  const input = { tool: "quaternary", active: true, down: false, x: W * 0.5, y: H * 0.5 };

  // 1) Launch and drop without bouncing -> cracks into splitMelon and eats watermelon (NEVER banana happy sprite)
  scene.onPointerDown({ x: W * 0.5, y: H * 0.5 }, input, W, H, mockEgg);
  assert.ok(scene.melon);
  for (let i = 0; i < 160; i++) {
    scene.update(0.02, input, W, H, false, mockEgg);
    if (scene.splitMelon) break;
  }
  assert.ok(scene.splitMelon);
  assert.equal(scene.didMelonFlag, true);

  for (let i = 0; i < 160; i++) {
    scene.update(0.02, input, W, H, false, mockEgg);
    if (scene.elephant.state === "melonEat") break;
  }
  assert.equal(scene.elephant.state, "melonEat");
  assert.equal(scene.elephant.getCurrentPoseKey(), "idle");
  scene.elephant.spritesLoaded.eatMelon = true;
  assert.equal(scene.elephant.getCurrentPoseKey(), "eatMelon");
  assert.notEqual(scene.elephant.getCurrentPoseKey(), "happy");
  scene.elephant.state = "idle";

  // 2) Launch and bounce cleanly up to combo 5 on left side -> pterosaur approaches from left
  scene.splitMelon = null;
  scene.onPointerDown({ x: W * 0.5, y: H * 0.5 }, input, W, H, mockEgg);
  for (let frame = 0; frame < 400; frame++) {
    if (scene.melon?.phase === "juggle" && scene.melon.vy > 0 && scene.melon.combo < 5) {
      const s = scene.elephant.getScale(W);
      if (scene.melon.y >= scene.elephant.y - 250 * s && scene.melon.y <= scene.elephant.y - 20 * s) {
        scene.onPointerDown({ x: W * 0.5, y: H * 0.5 }, input, W, H, mockEgg);
      }
    }
    scene.update(0.016, input, W, H, false, mockEgg);
    if (scene.pteroSteal) break;
  }
  assert.ok(scene.pteroSteal, "pteroSteal should trigger after 5 bounces");
  assert.equal(scene.pteroSteal.fromLeft, true);

  for (let frame = 0; frame < 120; frame++) {
    scene.update(0.016, input, W, H, false, mockEgg);
  }
  assert.equal(scene.didPteroStealFlag, true);
  assert.equal(scene.elephant.state, "shocked");

  // 3) Repeat with elephant on right side -> ptero swoops from right (fromLeft === false)
  scene.elephant.x = W * 0.78;
  scene.elephant.state = "idle";
  scene.didPteroStealFlag = false;
  scene.pteroSteal = null;
  scene.melon = null;
  scene.onPointerDown({ x: W * 0.5, y: H * 0.5 }, input, W, H, mockEgg);
  for (let frame = 0; frame < 400; frame++) {
    if (scene.melon?.phase === "juggle" && scene.melon.vy > 0 && scene.melon.combo < 5) {
      const s = scene.elephant.getScale(W);
      if (scene.melon.y >= scene.elephant.y - 250 * s && scene.melon.y <= scene.elephant.y - 20 * s) {
        scene.onPointerDown({ x: W * 0.5, y: H * 0.5 }, input, W, H, mockEgg);
      }
    }
    scene.update(0.016, input, W, H, false, mockEgg);
    if (scene.pteroSteal) break;
  }
  assert.ok(scene.pteroSteal);
  assert.equal(scene.pteroSteal.fromLeft, false);
});

test("v3.2 temporary survey endpoints + admin aggregation + note deletion", async () => {
  const kv = createMockKV();
  const env = { STATS_KV: kv, ADMIN_PASSWORD: "test-secret" };

  // content-dir-survey accepts other_series and rejects invalid choice
  const badDir = await postContentDir({
    env,
    request: new Request("https://nai-world.pages.dev/api/content-dir-survey", {
      method: "POST",
      body: JSON.stringify({ choice: "unknown", deviceId: "d_user001" }),
    }),
  });
  assert.equal(badDir.status, 400);

  const okDir = await postContentDir({
    env,
    request: new Request("https://nai-world.pages.dev/api/content-dir-survey", {
      method: "POST",
      body: JSON.stringify({ choice: "other_series", deviceId: "d_user001" }),
    }),
  });
  assert.equal(okDir.status, 200);
  assert.equal((await okDir.json()).choice, "other_series");

  // difficulty-survey requires note when choice === "other"
  const badDiff = await postDifficulty({
    env,
    request: new Request("https://nai-world.pages.dev/api/difficulty-survey", {
      method: "POST",
      body: JSON.stringify({ choice: "other", deviceId: "d_user001", note: "   " }),
    }),
  });
  assert.equal(badDiff.status, 400);

  const okDiff = await postDifficulty({
    env,
    request: new Request("https://nai-world.pages.dev/api/difficulty-survey", {
      method: "POST",
      body: JSON.stringify({ choice: "other", deviceId: "d_user001", note: "奶龟最后冲刺略紧" }),
    }),
  });
  assert.equal(okDiff.status, 200);

  // Preview isolation should not leak into prod admin stats
  await postContentDir({
    env,
    request: new Request("https://preview.nai-world.pages.dev/api/content-dir-survey", {
      method: "POST",
      body: JSON.stringify({ choice: "animals", deviceId: "d_prev001" }),
    }),
  });

  const adminRes = await getAdmin({
    env,
    request: new Request("https://nai-world.pages.dev/api/admin", {
      headers: { "X-Admin-Password": "test-secret" },
    }),
  });
  assert.equal(adminRes.status, 200);
  const adminData = await adminRes.json();
  assert.equal(adminData.contentDirSurvey.counts.other_series, 1);
  assert.equal(adminData.contentDirSurvey.counts.animals, 0);
  assert.equal(adminData.difficultySurvey.counts.other, 1);
  assert.equal(adminData.difficultySurvey.notes.length, 1);

  // Admin can delete note while preserving choice vote
  await postAdmin({
    env,
    request: new Request("https://nai-world.pages.dev/api/admin", {
      method: "POST",
      headers: { "X-Admin-Password": "test-secret" },
      body: JSON.stringify({ action: "delete_difficulty_survey_note", id: "d_user001" }),
    }),
  });
  const afterDel = await (
    await getAdmin({
      env,
      request: new Request("https://nai-world.pages.dev/api/admin", {
        headers: { "X-Admin-Password": "test-secret" },
      }),
    })
  ).json();
  assert.equal(afterDel.difficultySurvey.notes.length, 0);
  assert.equal(afterDel.difficultySurvey.counts.other, 1);
});

test("CommunityStore V3.2+ resets altered elephant states once and catalog sums to 91 states", async () => {
  const storage = createStorage();
  installSceneStubs(storage);

  // Seed legacy dex containing old rainbow egg + altered drink/mud/melon states
  storage.setItem(
    "nai_world_state_dex_v2",
    JSON.stringify({
      elephant: ["drink", "mud", "melon", "egg_rainbow", "eat", "trumpet", "laugh"],
      capybara: ["pet"],
    })
  );

  const { CommunityStore, SPECIES_CATALOG, isSpeciesNew } = await import("../js/community.js?v32_test=1");
  assert.equal(RELEASE_ROUND, "4.1");
  assert.equal(FEEDBACK_REVISION, "3.4.0");
  assert.deepEqual(ACTIVE_TEMPORARY_SURVEYS, ["content_dir", "difficulty_v3"]);

  const totalStates = SPECIES_CATALOG.reduce((sum, s) => sum + s.states.length, 0);
  assert.equal(totalStates, MAX_TOTAL_STATES);
  assert.equal(MAX_TOTAL_STATES, 101);

  const elephant = SPECIES_CATALOG.find((s) => s.id === "elephant");
  assert.equal(isSpeciesNew({ releasedAt: new Date(Date.now() - 3600 * 1000).toISOString() }), true);
  assert.equal(isSpeciesNew({ releasedAt: new Date(Date.now() - 25 * 3600 * 1000).toISOString() }), false);
  assert.equal(elephant.states.length, 7);
  assert.equal(elephant.states.some((st) => st.key === "egg_melon"), true);
  assert.equal(elephant.states.some((st) => st.key === "egg_rainbow"), false);

  const store = new CommunityStore();
  assert.deepEqual([...store.stateDex.elephant].sort(), ["eat", "laugh", "trumpet"]);
  assert.deepEqual([...store.stateDex.capybara], ["pet"]);
  assert.equal(storage.getItem("nai_world_dex_mig_v3_2_elephant"), "1");
});
