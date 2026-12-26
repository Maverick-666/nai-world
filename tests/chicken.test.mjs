import assert from "node:assert/strict";
import test from "node:test";

import { ChickenScene } from "../js/scenes/chickenScene.js";
import { DROP_TYPES, EGG_CATCH_RADIUS, GUEST_CATCH_RADIUS, LEVELS } from "../js/scenes/chickenCatch.js";
globalThis.Image = class {};

function scene(w = 900, h = 620) {
  const chicken = new ChickenScene({ enabled: false });
  chicken.init(w, h);
  return chicken;
}

const down = { tool: "primary", down: true };

function tick(chicken, seconds, input = {}) {
  for (let elapsed = 0; elapsed < seconds; elapsed += 0.02) {
    chicken.update(Math.min(0.02, seconds - elapsed), input, chicken.w, chicken.h, chicken.night);
  }
}

function feed(chicken) {
  chicken.onPointerDown({ x: chicken.w * 0.65, y: chicken.h * 0.72 }, { tool: "secondary" });
  tick(chicken, 3);
}

const stone = { tool: "tertiary", down: true };

function feedUntilAsleep(chicken) {
  for (let i = 0; i < 3; i++) feed(chicken);
  assert.equal(chicken.sleeping, true);
}

function start(chicken) {
  feedUntilAsleep(chicken);
  chicken.onPointerDown(chicken.coopAnchor(), stone);
  assert.equal(chicken.catchActive, false);
  tick(chicken, 2);
  assert.equal(chicken.catchPhase, "prep");
}

test("walking tracks a ground tap and a poke runs away without playing Andy", () => {
  const chicken = scene();
  const clips = [];
  let pokes = 0;
  chicken.audio.playChickenPoke = () => { pokes += 1; };
  let footsteps = 0;
  chicken.audio.playMousePatter = () => { footsteps += 1; };
  chicken.voice.play = (clip) => clips.push(clip);
  chicken.onPointerDown({ x: 720, y: 525 }, down);
  tick(chicken, 2);
  const { x, y } = chicken.getEntityPosition();
  assert.ok(Math.abs(x - 720) < 1 && Math.abs(y - 525) < 1);
  chicken.onPointerDown({ x, y: y - 105 }, down);
  tick(chicken, 1);
  assert.ok(Math.abs(chicken.getEntityPosition().x - x) > 45);
  assert.deepEqual(clips, []);
  assert.equal(pokes, 1);
  assert.ok(footsteps >= 3);
});

test("a finger dragged across the chicken sounds only once per touch", () => {
  const chicken = scene();
  let contacts = 0;
  chicken.audio.playChickenPoke = () => { contacts += 1; };
  const { x, y } = chicken.getEntityPosition();
  chicken.onPointerDown({ x: x - 190, y }, down);
  chicken.onPointerMove({ x, y: y - 60 }, down);
  chicken.onPointerMove({ x, y: y - 60 }, down);
  assert.equal(contacts, 1);
});

test("three meals start a fade into the coop and only a stone to the door wakes a hen", () => {
  const chicken = scene(320, 550);
  let takeoffs = 0;
  chicken.audio.playCrabScream = () => { takeoffs += 1; };
  feed(chicken);
  assert.equal(chicken.fullness, 1);
  feed(chicken);
  assert.equal(chicken.sleeping, false);
  feed(chicken);
  assert.equal(chicken.sleeping, true);
  chicken.onPointerDown(chicken.coopAnchor(), down);
  tick(chicken, 2);
  assert.equal(chicken.sleeping, true);
  chicken.onPointerDown({ x: 280, y: 430 }, stone);
  tick(chicken, 0.6);
  assert.equal(chicken.sleeping, true);
  chicken.onPointerDown(chicken.coopAnchor(), stone);
  tick(chicken, 0.55);
  assert.equal(chicken.catchActive, false);
  assert.equal(chicken.pose, "flight");
  assert.equal(takeoffs, 1);
  tick(chicken, 1.1);
  assert.equal(chicken.catchActive, true);
  chicken.exitCatch();
  assert.equal(chicken.fullness, 0);
});

test("rooster makes the wake call and still crows at dawn", () => {
  const chicken = scene();
  const clips = [];
  chicken.voice.play = (clip) => clips.push(clip);
  chicken.setSex("rooster");
  chicken.setNightMode(true);
  chicken.setNightMode(false);
  assert.deepEqual(clips, ["crow"]);
  tick(chicken, 4);
  feedUntilAsleep(chicken);
  chicken.onPointerDown(chicken.coopAnchor(), stone);
  tick(chicken, 1.5);
  assert.equal(chicken.sleeping, false);
  assert.equal(chicken.catchActive, false);
  assert.equal(chicken.didWakeFlag, true);
  assert.deepEqual(clips, ["crow", "wake"]);
});

test("stone hits play the full Andy clip once and both sexes land", () => {
  for (const sex of ["hen", "rooster"]) {
    const chicken = scene();
    chicken.setSex(sex);
    const clips = [];
    chicken.voice.play = (clip) => clips.push(clip);
    const { x, y } = chicken.getEntityPosition();
    chicken.onPointerDown({ x, y: y - 80 }, stone);
    assert.deepEqual(clips, []);
    tick(chicken, 0.55);
    assert.equal(chicken.pose, "flight");
    assert.equal(chicken.didAndyFlag, true);
    assert.ok(chicken.getEntityPosition().y < y);
    assert.equal(chicken.stone, null);
    assert.ok(!chicken.looseStone, "石子命中后立即消失");
    tick(chicken, 1.5);
    assert.equal(chicken.pose, "idle");
    assert.deepEqual(clips, ["andy"]);
  }
});

test("a stone aimed at the ground disappears without drawing a rebound", () => {
  const chicken = scene();
  const drawn = [];
  chicken.drawStone = (_, x, y) => drawn.push({ x, y });
  chicken.onPointerDown({ x: 100, y: 550 }, stone);
  tick(chicken, 0.2);
  chicken.drawPebble({});
  assert.equal(drawn.length, 1);
  tick(chicken, 0.3);
  chicken.drawPebble({});
  chicken.drawTertiaryCursor({}, { x: 100, y: 550 });
  assert.equal(drawn.length, 1);
  assert.equal(chicken.didAndyFlag, false);
  chicken.onPointerMove({ x: 104, y: 549 }, stone);
  chicken.drawTertiaryCursor({}, { x: 104, y: 549 });
  assert.equal(drawn.length, 2);
});

test("horizontal pointer drag and keyboard move the basket within the playable margins", () => {
  const chicken = scene(320, 540);
  start(chicken);
  chicken.moveBasket(-1);
  assert.ok(chicken.catchGame.basket < 0.5);
  chicken.onPointerDown({ x: 140, y: 390 }, down);
  chicken.onPointerMove({ x: 315, y: 389 }, down);
  assert.ok(chicken.catchGame.basket > 0.8 && chicken.catchGame.basket < 1);
  chicken.onPointerUp();
  const before = chicken.catchGame.basket;
  chicken.onPointerMove({ x: 25, y: 390 }, down);
  assert.equal(chicken.catchGame.basket, before);
});

function advance(chicken, move) {
  for (let frame = 0; frame < 24000 && !["failed", "complete"].includes(chicken.catchPhase); frame++) {
    const item = chicken.catchGame.items[0];
    if (item) move(item, chicken.catchGame);
    tick(chicken, 0.02);
  }
}

test("missing all eggs fails, retry resets that level, and escape returns to the yard", () => {
  const chicken = scene();
  start(chicken);
  advance(chicken, (item) => {
    chicken.onPointerDown({ x: item.x < 0.5 ? 890 : 10, y: 500 }, down);
  });
  assert.equal(chicken.catchPhase, "failed");
  assert.equal(chicken.catchGame.score, 0);
  assert.equal(chicken.tryAgain(), true);
  assert.equal(chicken.catchPhase, "prep");
  assert.equal(chicken.catchGame.level, 1);
  chicken.exitCatch();
  assert.equal(chicken.catchActive, false);
});

test("catching an egg and a guest plays distinct effects and score cannot go below zero", () => {
  const chicken = scene();
  const effects = [];
  chicken.audio.playEggTap = () => effects.push("egg");
  chicken.audio.playChickenPenalty = () => effects.push("guest");
  start(chicken);
  const game = chicken.catchGame;
  for (let i = 0; i < 3000; i++) {
    if (game.items[0]?.kind === "guest") {
      const { x } = game.items[0];
      chicken.onPointerDown({ x: x * chicken.w, y: 500 }, down);
      tick(chicken, 0.02);
      if (game.feedback?.text === "−1") break;
    } else {
      if (game.items[0]?.serial === 0) {
        chicken.onPointerDown({ x: game.items[0].x * chicken.w, y: 500 }, down);
      }
      tick(chicken, 0.02);
    }
  }
  assert.equal(game.feedback?.text, "−1");
  assert.equal(game.score, 0);
  assert.equal(game.combo, 0);
  assert.deepEqual(effects, ["egg", "guest"]);
});

test("level targets reset and progression waits for an explicit next-level action", () => {
  const chicken = scene(1100, 580);
  const wins = [];
  const rates = [];
  const tones = new Set();
  chicken.audio.playEggTap = (tone, { resetTone }) => {
    assert.equal(resetTone, false);
    tones.add(tone);
  };
  chicken.audio.playRaceVictory = () => wins.push(chicken.catchGame.level);
  chicken.music = { start: (rate) => rates.push(rate), stop() {}, sync() {} };
  start(chicken);
  const targets = [5, 10, 20, 36, 60];
  assert.deepEqual(LEVELS.map(level => level.moveRate), [1, 1.45, 1.75, 1.9, 2]);
  const timings = [];
  for (const [i, target] of targets.entries()) {
    const game = chicken.catchGame;
    assert.equal(game.target, target);
    assert.equal(game.score, 0);
    const starts = [];
    let last;
    for (let frame = 0; game.phase !== "cleared" && game.phase !== "complete" && frame < 3400; frame++) {
      assert.notEqual(game.phase, "failed");
      const launched = game.items.at(-1);
      if (launched && launched !== last) {
        last = launched;
        starts.push(frame * 0.02);
        assert.ok(Math.abs(launched.x - game.henX) < 0.001);
        const expected = { egg: 1, faint: 1.25, warm: 1.45, bright: 1.7, guest: 1 };
        assert.ok(Math.abs(launched.fall * expected[launched.kind] - 1.28) < 0.0001);
      }
      const item = game.items[0];
      if (item) {
        const goal = item.kind === "guest" ? (item.x < 0.5 ? 0.88 : 0.12) : item.x;
        if (Math.abs(game.basket - goal) > 0.02) chicken.moveBasket(Math.sign(goal - game.basket));
      }
      tick(chicken, 0.02);
    }
    timings.push(Math.max(...starts.slice(1).map((time, i) => time - starts[i])));
    if (i === 4) break;
    assert.equal(game.phase, "cleared");
    tick(chicken, 2);
    assert.equal(game.level, i + 1);
    assert.ok(game.score >= target);
    chicken.onKeyAction();
  }
  assert.ok(timings.every((time,i) => i === 0 || time < timings[i-1]));
  assert.ok(timings[4] <= 1.15, timings);
  assert.deepEqual(rates, [1, 1.2, 1.4, 1.55, 1.75]);
  assert.deepEqual(wins, [1, 2, 3, 4, 5]);
  assert.deepEqual([...tones].sort(), [1, 2, 3, 4]);
  const firstLevel = kind => LEVELS.findIndex(level => level.drops.includes(kind)) + 1;
  assert.equal(firstLevel("faint"), 3);
  assert.equal(firstLevel("warm"), 4);
  assert.equal(firstLevel("bright"), 5);
  assert.deepEqual(["egg", "faint", "warm", "bright"].map(kind => DROP_TYPES[kind].points), [1, 2, 3, 4]);
  assert.equal(chicken.catchPhase, "complete");
  assert.equal(chicken.didCatchFlag, true);
  assert.equal(chicken.didAvoidGuestFlag, true);
});

test("the guest uses gentle fixed speed, narrower hitbox, and deducts the correct amount", () => {
  assert.equal(EGG_CATCH_RADIUS, 0.10);
  assert.equal(GUEST_CATCH_RADIUS, 0.058);
  const chicken = scene();
  start(chicken);
  for (let level = 1; level <= 5; level++) {
    chicken.beginCatchLevel(level);
    const game = chicken.catchGame;
    let guest;
    for (let i = 0; i < 460 && !guest; i++) {
      tick(chicken, 0.02);
      guest = game.items.find(item => item.kind === "guest");
    }
    assert.ok(guest, `guest dropped in level ${level}`);
    const loss = [1, 1, 2, 3, 4][level - 1];
    assert.equal(guest.fall, 1.28);
    // 0.095 offset misses guest (narrower 0.058 radius), while catching an egg (wider 0.10 radius)
    game.score = 2;
    game.caughtGuest = false;
    game.items = [{ kind: "guest", x: 0.5, fall: 1.28, elapsed: 1.27, points: -loss }];
    game.basket = 0.595;
    tick(chicken, 0.02);
    assert.equal(game.score, 2);
    assert.equal(game.caughtGuest, false);
    game.items = [{ kind: "egg", x: 0.5, fall: 1.28, elapsed: 1.27, points: 1 }];
    tick(chicken, 0.02);
    assert.equal(game.score, 3);
    // Direct center hit catches guest and deducts points
    game.score = 4;
    game.items = [guest];
    game.basket = guest.x;
    guest.elapsed = guest.fall - 0.01;
    tick(chicken, 0.02);
    assert.equal(game.score, 4 - loss);
    assert.equal(game.feedback.text, `−${loss}`);
  }
});

test("fresh routes vary with randomness and never jump more than two keyboard lanes", (t) => {
  const random = t.mock.method(Math, "random", () => 0);
  function route() {
    const chicken = scene();
    start(chicken);
    const positions = new Map();
    for (let i = 0; i < 600 && chicken.catchPhase !== "failed"; i++) {
      const item = chicken.catchGame.items[0];
      if (item) {
        positions.set(item.serial, item.x);
        chicken.onPointerDown({ x: item.x < 0.5 ? 890 : 10, y: 500 }, down);
      }
      tick(chicken, 0.02);
    }
    return [...positions.values()];
  }
  const left = route();
  random.mock.mockImplementation(() => 0.999);
  const right = route();
  assert.notDeepEqual(left, right);
  for (const positions of [left, right]) {
    assert.ok(positions.length >= 5);
    let previous = 0.5;
    for (const x of positions) {
      assert.ok(x >= 0.12 && x <= 0.88);
      assert.ok(Math.abs(x - previous) > 0 && Math.abs(x - previous) <= 0.381);
      previous = x;
    }
  }
});

test("the stage owns quest exit and keyboard can retry", () => {
  const chicken = scene();
  start(chicken);
  chicken.onPointerDown({ x: chicken.w - 22, y: 28 }, down);
  assert.equal(chicken.catchActive, true);
  advance(chicken, (item) => {
    chicken.onPointerDown({ x: item.x < 0.5 ? 890 : 10, y: 500 }, down);
  });
  assert.equal(chicken.catchPhase, "failed");
  chicken.onKeyAction();
  assert.equal(chicken.catchPhase, "prep");
});

test("level timer starts at 60 and a timeout can be retried", () => {
  const chicken = scene();
  start(chicken);
  tick(chicken, 1.5);
  const game = chicken.catchGame;
  assert.ok(game.remaining > 59 && game.remaining <= 60);
  game.remaining = 0.08;
  chicken.update(0.02, {}, chicken.w, chicken.h, chicken.night, 0.1);
  assert.equal(chicken.catchPhase, "failed");
  assert.equal(game.timedOut, true);
  assert.equal(chicken.tryAgain(), true);
  assert.equal(chicken.catchGame.remaining, 60);
});

test("milk eggs and the guest always use their character art", () => {
  const chicken = scene();
  const art = [];
  chicken.sprite = (_, name) => art.push(name);
  const ctx = { createRadialGradient: () => ({ addColorStop() {} }), fillRect() {} };
  for (const kind of ["egg", "faint", "warm", "bright", "guest"]) chicken.drawDrop(ctx, kind, 20, 80, 35);
  assert.deepEqual(art, ["egg", "egg", "egg", "egg-glow", "guest"]);
});

test("the fifth round completes immediately upon reaching target without airborne trap", () => {
  const chicken = scene();
  chicken.startCatch();
  chicken.beginCatchLevel(5);
  const game = chicken.catchGame;
  game.phase = "playing";
  game.clock = 3;
  game.score = 59;
  game.items = [
    { kind: "egg", x: 0.5, fall: 1.28, elapsed: 1.27, points: 1 },
    { kind: "egg", x: 0.69, fall: 1.28, elapsed: 0.82, points: 1 },
  ];
  tick(chicken, 0.02);
  assert.equal(game.score, 60);
  assert.equal(chicken.catchPhase, "complete");
  assert.deepEqual(game.items, []);
  assert.equal(chicken.didCatchFlag, true);
  assert.equal(chicken.didPerfectCatchFlag, true);
});

test("an earlier missed glowing egg disqualifies the run and a retry clears it", () => {
  const chicken = scene();
  chicken.startCatch();
  chicken.beginCatchLevel(5);
  const game = chicken.catchGame;
  game.phase = "playing";
  game.clock = 3;
  game.items = [{ kind: "bright", x: 0.88, fall: 0.42, elapsed: 0.41, points: 4 }];
  tick(chicken, 0.02);
  assert.equal(game.missedEgg, true);
  game.score = 59;
  game.items = [{ kind: "egg", x: 0.5, fall: 1.28, elapsed: 1.27, points: 1 }];
  tick(chicken, 0.02);
  assert.equal(chicken.catchPhase, "complete");
  assert.equal(chicken.didPerfectCatchFlag, false);
  assert.equal(chicken.restartCurrentLevel(), true);
  assert.equal(game.missedEgg, false);
});

test("retrying current level rolls back guest penalty from this level only, while keeping prior level state", () => {
  const chicken = scene();
  chicken.startCatch();
  // Catching guest in Level 5 then calling restartCurrentLevel() rolls back clean status
  chicken.beginCatchLevel(5);
  let game = chicken.catchGame;
  game.phase = "playing";
  game.clock = 3;
  game.items = [{ kind: "guest", x: 0.50, fall: 1.28, elapsed: 1.27, points: -4 }];
  tick(chicken, 0.02);
  assert.equal(game.caughtGuest, true);
  assert.equal(chicken.restartCurrentLevel(), true);
  assert.equal(chicken.catchGame.caughtGuest, false);

  // Catching guest in Level 1 and advancing to Level 5 still keeps caughtGuest true across Level 5 retries
  chicken.exitCatch();
  chicken.startCatch();
  game = chicken.catchGame;
  game.phase = "playing";
  game.clock = 3;
  game.items = [{ kind: "guest", x: 0.50, fall: 1.28, elapsed: 1.27, points: -1 }];
  tick(chicken, 0.02);
  assert.equal(game.score, 0);
  assert.equal(game.caughtGuest, true);
  chicken.beginCatchLevel(5);
  assert.equal(game.caughtGuest, true);
  assert.equal(chicken.restartCurrentLevel(), true);
  assert.equal(game.caughtGuest, true);
  game.phase = "playing";
  game.clock = 3;
  game.score = 59;
  game.items = [{ kind: "egg", x: 0.5, fall: 1.28, elapsed: 1.27, points: 1 }];
  tick(chicken, 0.02);
  assert.equal(chicken.catchPhase, "complete");
  assert.equal(chicken.didPerfectCatchFlag, true);
  assert.equal(chicken.didAvoidGuestFlag, false);
  chicken.exitCatch();
  chicken.startCatch();
  assert.equal(chicken.catchGame.caughtGuest, false);
});

test("pecking faces the corn at the adjusted body width on either side", () => {
  for (const [w, h] of [[366,274], [1158,724]]) {
    for (const level of [0,5,10]) {
      for (const side of [-1,1]) {
        const f = scene(w,h);
        f.setSizeParams(level,level);
        const x = w * (0.5 + side * 0.15);
        f.onPointerDown({ x, y: h * 0.72 }, { tool: "secondary" });
        tick(f, 0.43);
        assert.equal(f.feed.pecking, true);
        const reach = f.figureHeight() * f.plump * 0.37;
        assert.ok(Math.abs(f.getEntityPosition().x + f.facing * reach - x) < 0.01);
      }
    }
  }
});

test("奶蛋保留旧六态，奶鸡结算写到一半也能从存档和备份补齐联动", async () => {
  const { CommunityStore } = await import("../js/community.js");
  const saved = new Map([
    ["nai_world_state_dex_v2", JSON.stringify({
      egg: ["squish", "oracle", "cry"], chicken: ["duo_catch"], octopus: []
    })],
    ["nai_world_state_dex_backup_v1", JSON.stringify({egg:["egg_comfort","egg_nightlight"]})],
  ]);
  const original = Object.getOwnPropertyDescriptor(globalThis,"localStorage");
  Object.defineProperty(globalThis,"localStorage",{configurable:true,value:{
    getItem:key=>saved.get(key)??null, setItem:(key,value)=>saved.set(key,String(value)),
  }});
  try {
    const store = new CommunityStore();
    assert.equal(store.getDexProgress().totalStates,162);
    assert.equal(store.getSpeciesStateProgress("egg").unlocked,6);
    assert.equal(store.getSpeciesStateProgress("chicken").unlocked,1);
    assert.equal(store.recordState("egg","duo_catch"),null);
    store.recordState("chicken","eat");
    const restored = new CommunityStore();
    assert.equal(restored.getSpeciesStateProgress("egg").unlocked,6);
    assert.equal(restored.isSpeciesMastered("egg"),false);
    assert.equal(restored.recordState("egg","sneeze").justMastered,true);
    assert.equal(restored.recordState("egg","sneeze"),null);
    assert.equal(new CommunityStore().getSpeciesStateProgress("egg").unlocked,7);
    saved.clear();
    assert.equal(new CommunityStore().getSpeciesStateProgress("egg").unlocked,0);
  } finally {
    if (original) Object.defineProperty(globalThis,"localStorage",original);
    else delete globalThis.localStorage;
  }
});
