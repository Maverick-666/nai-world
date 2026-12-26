import assert from "node:assert/strict";
import { test } from "node:test";
import { SPECIES_IDS, MAX_TOTAL_STATES, CANDIDATE_IDS } from "../functions/api/_shared.js";
import { onRequestPost as postLeaderboard, onRequestGet as getLeaderboard, buildRankedEntries } from "../functions/api/leaderboard.js";

function installDomStubs() {
  globalThis.window = {
    location: { hostname: "localhost", protocol: "http:" },
    innerWidth: 960,
    innerHeight: 600,
    matchMedia: () => ({ matches: false }),
  };
  if (!globalThis.Image) {
    globalThis.Image = class MockImage {
      constructor() {
        this.naturalWidth = 640;
        this.naturalHeight = 611;
      }
      set src(_v) {}
    };
  }
  const storage = new Map();
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: {
      getItem: (k) => storage.get(k) ?? null,
      setItem: (k, v) => storage.set(k, String(v)),
      removeItem: (k) => storage.delete(k),
    },
  });
  return storage;
}

test("v3.1+ shared config exposes 21 species, 162 states, and pufferfish in candidates", () => {
  assert.equal(SPECIES_IDS.length, 21);
  assert.equal(SPECIES_IDS.includes("capybara"), true);
  assert.equal(MAX_TOTAL_STATES, 162);
  assert.equal(CANDIDATE_IDS.length, 10);
  assert.equal(CANDIDATE_IDS.includes("pufferfish"), true);
  assert.equal(CANDIDATE_IDS.includes("capybara"), false);
});

test("v3.1 leaderboard prioritizes unlockedStates over unlockedSpecies with exact ties", async () => {
  const { ranked } = buildRankedEntries(
    [
      { deviceId: "d_playerB", name: "物种多态少", unlockedSpecies: 2, unlockedStates: 12, achievedAt: 100 },
      { deviceId: "d_playerA", name: "态多物种少", unlockedSpecies: 1, unlockedStates: 20, achievedAt: 200 },
      { deviceId: "d_playerC", name: "双高冠军", unlockedSpecies: 2, unlockedStates: 20, achievedAt: 300 },
      { deviceId: "d_playerD", name: "同分并列", unlockedSpecies: 1, unlockedStates: 20, achievedAt: 250 },
    ],
    "d_playerA"
  );

  // Order: C (20st, 2sp) -> A (20st, 1sp, t=200) -> D (20st, 1sp, t=250) -> B (12st, 2sp)
  assert.deepEqual(
    ranked.map((r) => [r.name, r.rank, r.tied]),
    [
      ["双高冠军", 1, false],
      ["态多物种少", 2, true],
      ["同分并列", 2, true],
      ["物种多态少", 4, false],
    ]
  );
  assert.equal(ranked[1].isSelf, true);

  // End-to-end POST/GET verification on backend endpoint with mock KV
  const store = new Map();
  const env = {
    STATS_KV: {
      async get(key) { return store.get(key) ?? null; },
      async put(key, val) { store.set(key, val); },
    },
  };
  await postLeaderboard({
    env,
    request: new Request("https://nai-world.pages.dev/api/leaderboard", {
      method: "POST",
      body: JSON.stringify({ deviceId: "d_more_sp", name: "物种二号", unlockedSpecies: 2, unlockedStates: 12 }),
    }),
  });
  await postLeaderboard({
    env,
    request: new Request("https://nai-world.pages.dev/api/leaderboard", {
      method: "POST",
      body: JSON.stringify({ deviceId: "d_more_st", name: "态数第一", unlockedSpecies: 1, unlockedStates: 20 }),
    }),
  });
  const res = await getLeaderboard({
    env,
    request: new Request("https://nai-world.pages.dev/api/leaderboard?deviceId=d_more_st"),
  });
  const data = await res.json();
  assert.equal(data.entries[0].name, "态数第一");
  assert.equal(data.entries[1].name, "物种二号");
});

test("CommunityStore local leaderboard sorts by unlockedStates first and includes capybara (5 states)", async () => {
  const storage = installDomStubs();
  const { CommunityStore, SPECIES_CATALOG, NEXT_CANDIDATES } = await import("../js/community.js?v31_test=1");

  assert.equal(SPECIES_CATALOG.length, 21);
  const capy = SPECIES_CATALOG.find((s) => s.id === "capybara");
  assert.ok(capy);
  assert.equal(capy.states.length, 5);
  assert.equal(capy.states.some((st) => st.key === "tangerine"), false);
  const totalStates = SPECIES_CATALOG.reduce((sum, s) => sum + (s.states?.length || 0), 0);
  assert.equal(totalStates, 162);
  assert.equal(NEXT_CANDIDATES.some((c) => c.id === "pufferfish"), true);

  storage.set(
    "nai_world_local_lb_v1",
    JSON.stringify([
      { deviceId: "d_one", name: "物种多", unlockedSpecies: 2, unlockedStates: 12, achievedAt: 10 },
      { deviceId: "d_two", name: "态数多", unlockedSpecies: 1, unlockedStates: 18, achievedAt: 20 },
    ])
  );
  const store = new CommunityStore();
  const list = await store.fetchLeaderboard();
  assert.equal(list[0].name, "态数多");
  assert.equal(list[1].name, "物种多");
});

test("CapybaraScene physics: pet, submerge+release, ladle, 5-tier tangerine stacking, collapse, and zen defense", async () => {
  installDomStubs();
  const { CapybaraScene, TIER_SPEEDS } = await import("../js/scenes/capybaraScene.js?v31_test=1");
  assert.deepEqual(TIER_SPEEDS, [1.0, 1.38, 1.48, 1.68, 1.86]);

  const calls = [];
  const mockAudio = {
    playSquish: () => calls.push("squish"),
    playOnsenSubmerge: (rising) => calls.push(rising ? "rise" : "submerge"),
    playOnsenScoop: () => calls.push("scoop"),
    playOnsenPour: () => calls.push("pour"),
    playTangerineDrop: (tier) => calls.push(`drop:${tier}`),
    playTangerineCollapse: () => calls.push("collapse"),
    playSparkleChime: () => calls.push("chime"),
    playZenSteam: () => calls.push("steam"),
    _playBambooKnock: () => calls.push("knock"),
  };
  let eggTriggered = 0;
  let eggDoneCb = null;
  const mockEasterEgg = {
    active: false,
    trigger: (_x, _y, onBurst) => {
      eggTriggered += 1;
      mockEasterEgg.active = true;
      eggDoneCb = onBurst;
    },
  };

  const scene = new CapybaraScene(mockAudio);
  scene.init(960, 600);
  const m = scene._getDrawMetrics(960, 600);

  // 1. Pet unlocks didPetFlag
  scene.onPointerDown({ x: m.foreheadX, y: m.foreheadTopY + 30 }, { tool: "primary", down: true }, 960, 600, mockEasterEgg);
  assert.equal(scene.didPetFlag, true);

  // 2. Holding down submerges capybara, releasing unlocks didSubmergeFlag
  for (let i = 0; i < 30; i++) {
    scene.update(0.03, { tool: "primary", down: true, x: m.cx, y: m.curY - 30, speed: 0 }, 960, 600, false, mockEasterEgg);
  }
  assert.ok(scene.capy.submergeDepth > 0.55);
  scene.onPointerUp();
  assert.equal(scene.didSubmergeFlag, true);
  assert.ok(calls.includes("submerge") && calls.includes("rise"));

  // Let it float back
  for (let i = 0; i < 40; i++) {
    scene.update(0.03, { tool: "primary", down: false, x: m.cx, y: m.curY, speed: 0 }, 960, 600, false, mockEasterEgg);
  }

  // 3. Full-body ladle grab (bowl & handle), tap-pool quick scoop, release-to-pour, hover-to-pour, cancel, and headWater VFX
  scene.onToolChange("tertiary");
  const ladleInput = { tool: "tertiary", active: true, speed: 0 };
  const tick = (x, y, down, frames) => {
    for (let i = 0; i < frames; i++) {
      scene.update(0.025, { ...ladleInput, x, y, down }, 960, 600, false, mockEasterEgg);
    }
  };
  const drag = (x, y, frames = 6) => {
    scene.onPointerMove({ x, y }, { ...ladleInput, down: true });
    tick(x, y, true, frames);
  };
  const grab = (x, y) => scene.onPointerDown({ x, y }, { ...ladleInput, down: true }, 960, 600, mockEasterEgg);
  const parked = { x: scene.ladle.x, y: scene.ladle.y };
  const lm = scene._getLadleMetrics(960, 600);
  assert.equal(scene.canGrabLadle(parked.x + lm.bowlLocalX, parked.y + lm.bowlLocalY), true, "can grab ladle by bowl");
  assert.equal(scene.canGrabLadle(parked.x + lm.bowlLocalX * 0.5, parked.y + lm.bowlLocalY * 0.5), true, "can grab ladle along middle of handle");

  // Hovering alone must not scoop
  tick(parked.x, 535, false, 20);
  assert.equal(scene.ladle.waterLevel, 0, "hover alone must not scoop");

  // Direct click on pool water glides bowl in and scoops quickly
  grab(760, 535);
  assert.ok(scene.ladle.drag, "tapping pool grabs/glides ladle");
  tick(760, 535, true, 14);
  assert.ok(scene.ladle.waterLevel >= 0.85, "quick scoop fills ladle rapidly");
  assert.ok(calls.includes("scoop"));
  tick(760, 535, true, 6);
  assert.equal(scene.ladle.waterLevel, 1);

  // Release away from head keeps water
  drag(825, 265, 4);
  scene.onPointerUp(false, { x: 825, y: 265 });
  tick(825, 265, false, 10);
  assert.equal(scene.ladle.waterLevel, 1, "set down a full ladle away from the head");

  // Cancel over the head must not pour
  const aim = { x: m.foreheadX + 145, y: m.foreheadTopY - 58 };
  grab(825, 265);
  drag(aim.x, aim.y, 4);
  scene.onPointerUp(true, aim);
  tick(aim.x, aim.y, false, 10);
  assert.equal(scene.ladle.waterLevel, 1, "cancel over the head must not pour");

  // Quick drag & release over head triggers pour + headWater VFX
  grab(scene.ladle.x + lm.bowlLocalX, scene.ladle.y + lm.bowlLocalY);
  drag(aim.x, aim.y, 4);
  assert.equal(scene.didLadleFlag, false);
  scene.onPointerUp(false, aim);
  tick(aim.x, aim.y, false, 5);
  assert.equal(scene.didLadleFlag, false, "water must travel before it hits the head");
  assert.ok(!calls.includes("pour"));
  tick(aim.x, aim.y, false, 24);
  assert.equal(scene.didLadleFlag, true);
  assert.ok(scene.ladle.waterLevel < 1);
  assert.equal(calls.filter((call) => call === "pour").length, 1);
  assert.ok(scene.headWater.wetness > 0.2, "forehead should become wet when stream hits");
  assert.ok(scene.headWater.beads.length > 0 || scene.headWater.sheets.length > 0, "facial runoff beads and sheets should spawn");
  tick(aim.x, aim.y, false, 95);
  assert.equal(scene.ladle.waterLevel, 0);
  assert.ok(scene.headWater.wetness < 0.2, "headWater wetness fades naturally after pour ends");

  // Hover-to-pour: scoop again and hold over head >= 0.26s without releasing triggers pour automatically
  grab(760, 535);
  tick(760, 535, true, 20);
  assert.equal(scene.ladle.waterLevel, 1);
  drag(aim.x, aim.y, 4);
  tick(aim.x, aim.y, true, 16); // 16 * 0.025 = 0.40s > 0.26s hover threshold
  assert.ok(scene.ladle.pour, "holding still over head auto-triggers pour");
  tick(aim.x, aim.y, false, 95);
  assert.equal(scene.ladle.waterLevel, 0);

  // 4. Tangerine 5-tier stacking (tiers 1-4 MUST NOT unlock egg; only full 5th tier unlocks)
  scene.onToolChange("secondary");
  assert.equal(scene.tower.mode, "swinging");
  assert.equal(scene.didTangerineFlag, undefined);
  for (let tier = 0; tier < 5; tier++) {
    assert.equal(scene.tower.tierIdx, tier);
    scene.tower.activeX = m.foreheadX;
    scene.onPointerDown({ x: m.foreheadX, y: 200 }, { tool: "secondary", down: true }, 960, 600, mockEasterEgg);
    assert.equal(scene.tower.mode, "dropping");
    for (let step = 0; step < 30 && scene.tower.mode === "dropping"; step++) {
      scene.update(0.02, { tool: "secondary", down: false, x: m.cx, y: 200, speed: 0 }, 960, 600, false, mockEasterEgg);
    }
    if (tier < 4) {
      assert.equal(scene.didTowerEggFlag, false, `tier ${tier + 1} must NOT unlock tower egg early`);
      assert.equal(scene.tower.mode, "waitNext");
      for (let w = 0; w < 15 && scene.tower.mode === "waitNext"; w++) {
        scene.update(0.025, { tool: "secondary", down: false, x: m.cx, y: 200, speed: 0 }, 960, 600, false, mockEasterEgg);
      }
    }
  }
  assert.equal(scene.tower.mode, "victory");
  assert.equal(scene.didTowerEggFlag, true);
  assert.equal(scene.tower.stacked.length, 5);

  // Mobile portrait (366x250) tier-5 swing clearance: stays cleanly below top HUD & above landY
  const mobScene = new CapybaraScene(mockAudio);
  mobScene.init(366, 250);
  mobScene.onToolChange("secondary");
  mobScene.tower.tierIdx = 4;
  const mobM = mobScene._getDrawMetrics(366, 250);
  const swingY = mobScene._getSwingLaneY(mobM);
  const landY = mobScene._getTierLandY(mobM, 4);
  assert.ok(swingY - mobM.tangSize * 0.5 >= 42, `mobile tier-5 top (${swingY - mobM.tangSize * 0.5}) must stay >= 42px below top HUD`);
  assert.ok(swingY <= landY - mobM.tangSize * 0.65, `mobile tier-5 swing (${swingY}) must stay clearly above landY (${landY})`);

  // Off-center collapse test
  scene._startFreshTower();
  scene.tower.activeX = m.foreheadX + m.tangSize * 3.2;
  scene._dropActiveRow();
  for (let step = 0; step < 35 && scene.tower.mode === "dropping"; step++) {
    scene.update(0.02, { tool: "secondary", down: false, x: m.cx, y: 200, speed: 0 }, 960, 600, false, mockEasterEgg);
  }
  assert.equal(scene.tower.mode, "collapsed");
  assert.ok(calls.includes("collapse"));

  // Leaving tangerine mode clears all stacked/hovering/collapsed tangerines immediately
  scene.onToolChange("primary");
  assert.equal(scene.tower.mode, "idle");
  assert.equal(scene.tower.stacked.length, 0);
  assert.equal(scene.tower.collapseBodies.length, 0);

  // 5. Ultra-long Zen Defense Bar: stays hidden/0 when calm, decays after >4s idle, triggers at 100 & resets cleanly
  scene.onToolChange("primary");
  scene.zenMeter = 0;
  scene.timeSinceProvoke = 0;
  scene._bumpZen(10, m.cx, m.curY, mockEasterEgg);
  assert.equal(scene.zenMeter, 10);
  // Before 4s idle: no decay
  for (let i = 0; i < 40; i++) {
    scene.update(0.05, { tool: "primary", down: false, x: 10, y: 10, speed: 0 }, 960, 600, false, mockEasterEgg);
  }
  assert.equal(scene.zenMeter, 10);
  // Past 4s idle: decays slowly
  for (let i = 0; i < 60; i++) {
    scene.update(0.05, { tool: "primary", down: false, x: 10, y: 10, speed: 0 }, 960, 600, false, mockEasterEgg);
  }
  assert.ok(scene.zenMeter < 10);

  // Reaching 100 triggers easterEgg and finish restores calm idle
  scene._bumpZen(100, m.cx, m.curY, mockEasterEgg);
  assert.equal(eggTriggered, 1);
  assert.equal(scene.zenTriggeredLock, true);
  mockEasterEgg.active = false;
  eggDoneCb(m.cx, m.curY, false);
  assert.equal(scene.zenMeter, 0);
  assert.equal(scene.zenTriggeredLock, false);
  assert.ok(calls.includes("steam"));
});
