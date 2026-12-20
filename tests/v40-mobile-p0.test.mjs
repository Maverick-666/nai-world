import assert from "node:assert/strict";
import { test } from "node:test";
import { viewport } from "../js/viewport.js";

test("V4.0 P0 registers touch anti-occlusion offsets for capybara, chicken, and teabag tools", () => {
  viewport.update(390, 293, 2, { isForcedLandscape: false, isLandscapeImmersive: false });

  for (const [species, tool] of [
    ["capybara", "secondary"],
    ["capybara", "tertiary"],
    ["chicken", "secondary"],
    ["chicken", "tertiary"],
    ["teabag", "secondary"],
  ]) {
    assert.ok(
      viewport.getTouchOffsetY(species, tool, true) > 0,
      `Expected touch offset > 0 for ${species}:${tool}`
    );
    assert.equal(viewport.getTouchOffsetY(species, tool, false), 0);
  }
});

test("两只企鹅的手套热区重叠时，抓住更靠近触点的那只", async () => {
  const { PenguinScene } = await import("../js/scenes/penguinScene.js");
  const penguin = x => ({
    x, y: 150, jumpZ: 0, state: "idle", hitTest: () => true,
    getMetrics: () => ({baseH: 100}),
  });
  const left = penguin(120), right = penguin(165);
  const scene = Object.assign(Object.create(PenguinScene.prototype), {
    penguins: [left,right], auroraShow: {active:false}, habitat: {spawnParticles(){}}
  });
  scene.onPointerDown({x:160,y:105}, {tool:"primary"}, 366, 304, {active:false});
  assert.equal(scene.spinGrab.penguin, right);
  assert.equal(left.state, "idle");
});
