import assert from "node:assert/strict";
import { test } from "node:test";
import { tugPose, tugTime } from "../js/scenes/teaBath.js";
import { TeabagScene } from "../js/scenes/teabagScene.js";

function table(w = 366, h = 274) {
  const game = new TeabagScene(null);
  game.onResize(0, 0, w, h);
  const L = game.getCupLayout();
  const input = { tool: "primary", isTouch: true, down: true };
  const tick = seconds => {
    for (let i = 0; i < Math.round(seconds * 60); i++) game.update(1/60, input);
  };
  const tap = (pt, cancelled = false) => {
    game.onPointerDown(pt, input);
    game.onPointerUp(cancelled);
  };
  const side = { x: L.sideX, y: L.cupBottom - L.cupH*.25 };
  const bag = { x: L.restX, y: L.restY };
  const handle = { x: L.handleBox.gripX, y: L.handleBox.gripY };
  return { game, L, input, tick, tap, side, bag, handle };
}

test("the waiting bag can jump without a tool and touch brewing does not count cancelled gestures", () => {
  for (const [w,h] of [[300,225],[366,274],[608,378],[960,600],[1158,724]]) {
    const {game:g, L, tick, tap, side, bag, handle} = table(w,h);
    assert.ok(L.sideX - L.teabagW/2 > L.handleBox.right);
    assert.ok(L.sideX + L.teabagW/2 < w);
    tap(side, true);
    assert.equal(g.peekTime, null);
    tap(side);
    assert.equal(g.bagState, "absent");
    tick(.9);
    tap(side);
    assert.equal(g.bagState,"dropping");
    tick(1.4);
    assert.equal(g.didDropFlag,false);
    tick(1);
    tap(side);
    tap(bag,true);
    assert.equal(g.steepProgress,0);
    for(let i=1;i<=4;i++) {
      tap(bag);
      assert.equal(g.steepProgress,i/4);
    }
    assert.equal(g.didSteepFlag,true);
    tap(handle);
    assert.ok(g.eggSeq);
    assert.equal(g.tug, null);
  }
});

test("dragging from the tin respects cancel and misses, and only a release over the cup brews", () => {
  const {game:g, L, input, side, bag, tick} = table();
  const drag = (pt, cancelled) => {
    g.onPointerDown(side, input);
    g.onPointerMove(pt, input, g.w, g.h, 80);
    g.onPointerUp(cancelled);
    tick(.15);
  };
  drag(bag, true);
  drag({ x: L.cupX + L.cupW, y: L.rimY });
  assert.equal(g.bagState, "absent");
  drag(bag);
  assert.equal(g.bagState, "in_cup");
  assert.equal(g.steepProgress, 0);
});

test("the third pull plays once, then the old escape, refill and comeback still work", () => {
  const {game:g, L, tick, tap, input, side, bag, handle} = table();
  const tag = { x: L.innerLeft - 22 * L.s, y: L.rimY + L.cupH * .27 + 10 * L.s };
  let laughs = 0, splashes = 0;
  tap(side); tap(side); tick(2.5);
  g.audio = { playNailongLaugh() { laughs++; }, playTeaSplash() { splashes++; } };
  for (let i = 0; i < 4; i++) tap(bag);
  tick(4.5);
  assert.ok(g.restTime >= 4);
  tap(tag, true);
  assert.equal(g.pulls, 0);
  tap(tag);
  assert.equal(g.restTime, 0);
  g.onPointerDown(tag, input);
  for (let i = 0; i < 15; i++) g.onPointerMove({ x: tag.x, y: tag.y - i }, input, g.w, g.h, 1);
  g.onPointerUp();
  assert.equal(g.pulls, 2);
  assert.equal(g.tug, null);
  tap(tag);
  tap(handle); tap(tag);
  assert.equal(g.eggSeq, null);
  assert.equal(g.pulls, 0);
  tick(2);
  assert.ok(g.tug);
  assert.equal(laughs, 0);
  assert.equal(splashes, 0);
  tick(.6);
  assert.equal(splashes, 1);
  assert.equal(laughs, 0);
  tick(.8);
  assert.equal(laughs, 1);
  assert.equal(splashes, 1);
  tick(2.3);
  assert.equal(g.tug, null);
  assert.equal(g.steepProgress, 1);
  tap(handle); tick(2.5);
  assert.equal(g.bagState, "sprawled");
  g._launchYeetOffScreen(g.sprawlPos.x, g.sprawlPos.y);
  tick(2);
  tap(bag); tick(3);
  assert.equal(g.cupPhase, "empty");
  g._startKettlePour(); tick(5);
  assert.equal(g.peekTime, null);
  tap(side); tap(side); tick(2);
  assert.ok(g.didComebackFlag);
});

test("the bag holds the finger from lift through immersion, then lets the hand sink alone", () => {
  for (const [w, h] of [[300, 225], [960, 600]]) {
    const { L } = table(w, h);
    const up = tugPose(L, 1.65);
    const down = tugPose(L, tugTime.release - .01);
    assert.ok(up.y + up.h / 2 < L.teaSurfaceY);
    assert.ok(down.gripY - .094 * L.cupW > L.teaSurfaceY);
    assert.ok(tugPose(L, 3.1).gripY > down.gripY);
    for (let t = 1.05; t < tugTime.release; t += 1 / 60) {
      const p = tugPose(L, t);
      assert.equal(p.pose, "tug");
      const x = p.x - .416 * p.w * Math.cos(p.tilt) + .195 * p.h * Math.sin(p.tilt);
      const y = p.y - .416 * p.w * Math.sin(p.tilt) - .195 * p.h * Math.cos(p.tilt);
      assert.ok(Math.hypot(x - p.gripX - .023 * L.cupW, y - p.gripY + .094 * L.cupW) < 1);
    }
  }
});

test("spoon waits for brewed tea, then spins and recovers without consuming a tag pull", () => {
  for (const [w, h] of [[300, 225], [960, 600]]) {
    const { game:g, L, tick, tap, side, bag, handle } = table(w, h);
    const spoon = { x: L.sideX, y: L.spoonY };
    tap(side); tap(side); tick(2.5);
    tap(spoon);
    assert.equal(g.swirl, null);
    for (let i = 0; i < 4; i++) tap(bag);
    const tag = { x: L.innerLeft - 22 * L.s, y: L.rimY + L.cupH * .27 + 10 * L.s };
    tap(tag); tap(spoon); tick(.45);
    assert.equal(g._eggPoseInfo(L).bagPose, "shock");
    tap(handle); tap(tag);
    assert.equal(g.eggSeq, null);
    assert.equal(g.pulls, 1);
    tick(1.1);
    assert.ok(g.swirl.strength > .6);
    tick(2);
    assert.equal(g._eggPoseInfo(L).bagPose, "dizzy");
    tick(2);
    assert.equal(g.swirl, null);
    assert.equal(g._eggPoseInfo(L).bagPose, "relax");
    tap(tag); tap(tag);
    assert.ok(g.tug);
  }
});

test("holding the spoon accelerates, changes direction, and exits on cancel or resize", () => {
  const { game:g, L, tick, input, tap, side, bag, handle } = table();
  tap(side); tap(side); tick(2.5);
  for (let i = 0; i < 4; i++) tap(bag);
  const spoon = { x: L.sideX, y: L.spoonY };
  g.onPointerDown(spoon, input);
  tick(1);
  const slow = g.swirl.speed;
  tick(2);
  assert.ok(g.swirl.speed > slow && g.swirl.speed > 12 && g.swirl.speed <= 12.5);
  g.onPointerMove(handle, input);
  tick(.5);
  assert.ok(g.swirl.speed < 0);
  g.onPointerMove(spoon, input);
  tick(.5);
  assert.ok(g.swirl.speed > 0);
  g.onPointerUp(true);
  assert.equal(g.swirl, null);
  g.onPointerDown(spoon, input);
  g.onResize(366, 274, 366, 274);
  assert.equal(g.swirl, null);
  tap(handle);
  tick(.55);
  assert.equal(g._eggPoseInfo(L).bagPose, "shock");
});

test("pressing the brewed bag squeezes tea, then it guards its belly until left alone", () => {
  const {game:g, tick, tap, input, side, bag, L} = table();
  const hold = () => {
    g.onPointerDown(g.getEntityPosition(), input);
    tick(.85);
  };
  tap(side); tap(side); tick(2.5);
  hold();
  assert.equal(g.tapStart.squeeze, undefined);
  g.onPointerUp();
  for (let i = 0; i < 4; i++) tap(bag);
  tick(1);
  hold();
  assert.equal(g._eggPoseInfo(L).bagPose, "puff");
  assert.ok(g.droplets.some(d => d.vx));
  assert.ok(g.bagSquishX < .9);
  g.onPointerUp();
  tick(.9);
  hold();
  assert.equal(g._eggPoseInfo(L).bagPose, "guard");
  assert.equal(g.droplets.length, 0);
  g.onPointerUp();
  tick(3.2);
  hold();
  assert.equal(g._eggPoseInfo(L).bagPose, "puff");
  g.onPointerUp(true);
  assert.equal(g.draggingBag, false);
  assert.equal(g.pulls, 0);
  assert.equal(g.steepProgress, 1);
  tick(1);
  assert.equal(g._eggPoseInfo(L).bagPose, "relax");
});

test("holding the tag or moving the bag does not trigger a squeeze", () => {
  const {game:g, tick, tap, input, side, bag, L} = table();
  tap(side); tap(side); tick(2.5);
  for (let i = 0; i < 4; i++) tap(bag);
  tick(1);
  g.onPointerDown({x:L.innerLeft - 22 * L.s, y:L.rimY + L.cupH * .27 + 10 * L.s}, input);
  tick(1);
  assert.equal(g.tapStart.squeeze, undefined);
  g.onPointerUp();
  assert.equal(g.pulls, 1);
  tick(1);
  g.onPointerDown(g.getEntityPosition(), input);
  g.onPointerMove({x:L.restX + 9, y:L.teaSurfaceY}, input, g.w, g.h, 9);
  tick(.85);
  assert.equal(g.tapStart, null);
  g.onPointerUp();
  assert.equal(g.pulls, 1);
});

test("tea sounds follow entry, stirring, recovery and both squeezes", () => {
  const {game:g, L, input, tick, tap, side, bag} = table();
  const water = [], squeeze = [];
  let splashes = 0, dizzy = 0, drops = 0;
  g.audio = {
    playTeaSplash() { splashes++; },
    playTeaSwirl(age) { water.push(age); },
    playTeaDizzy() { dizzy++; },
    playTeaSqueeze(guard) { squeeze.push(guard); },
    playTeaBubble() { drops++; },
  };
  g.onPointerDown(side, input);
  g.onPointerMove(bag, input, g.w, g.h, 80);
  g.onPointerUp();
  tick(1);
  assert.equal(splashes, 1);
  for (let i = 0; i < 4; i++) tap(bag);
  tap({ x:L.sideX, y:L.spoonY });
  tick(6);
  assert.ok(water.length > 15);
  assert.ok(water.every((t,i) => !i || t - water[i-1] < .15));
  assert.equal(dizzy, 1);
  const count = water.length;
  for (let i = 0; i < 2; i++) {
    g.onPointerDown(g.getEntityPosition(), input);
    tick(1);
    g.onPointerUp();
    tick(.8);
    if (!i) assert.ok(drops > 0);
    else assert.equal(drops, 0);
    drops = 0;
  }
  assert.deepEqual(squeeze, [false, true]);
  assert.equal(water.length, count);
});

test("V4.4 preserves the original tea discoveries and awards mastery only after all five additions", async () => {
  const old = ["drop", "steep", "egg_drink", "abandoned", "comeback"];
  const saved = new Map([["nai_world_state_dex_v2", JSON.stringify({teabag: old})]]);
  globalThis.window = { location: { hostname: "localhost" } };
  Object.defineProperty(globalThis, "localStorage", { configurable: true, value: {
    getItem: key => saved.get(key) ?? null,
    setItem: (key, value) => saved.set(key, String(value)),
  } });
  const { CommunityStore, SPECIES_CATALOG, isSpeciesNew, NEW_BADGE_WINDOW_MS } = await import("../js/community.js");
  const store = new CommunityStore();
  const tea = SPECIES_CATALOG.find(s => s.id === "teabag");
  assert.deepEqual([...store.stateDex.teabag], old);
  assert.equal(store.isSpeciesMastered("teabag"), false);
  for (const key of ["doze", "puff", "guard", "dizzy"]) {
    assert.equal(store.recordState("teabag", key).justMastered, false);
  }
  assert.equal(store.recordState("teabag", "egg_tug").justMastered, true);
  assert.equal(new CommunityStore().isSpeciesMastered("teabag"), true);
  const now = Date.now;
  try {
    Date.now = () => Date.parse(tea.releasedAt) + NEW_BADGE_WINDOW_MS - 1;
    assert.equal(store.getDisplayOrder()[0], "teabag");
    Date.now = () => Date.parse(tea.releasedAt) + NEW_BADGE_WINDOW_MS;
    assert.equal(isSpeciesNew(tea), false);
  } finally {
    Date.now = now;
  }
});
