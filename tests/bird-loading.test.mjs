import assert from "node:assert/strict";
import { test } from "node:test";
import { BirdScene } from "../js/scenes/birdScene.js";

test("奶鸟正常加载不生成备用森林，背景重试耗尽才生成一次", t => {
  const original = globalThis.Image;
  globalThis.Image = class {};
  t.after(() => { if (original) globalThis.Image = original; else delete globalThis.Image; });
  const { habitat } = new BirdScene();
  let builds = 0;
  habitat._buildMacroForestBackdrop = (width, height) => {
    builds++;
    return { width, height };
  };
  habitat._computeCoverRect(640, 400);
  assert.equal(habitat.drawRect.w, 640);
  assert.equal(habitat.offscreen, null);
  const img = habitat.photoBg;
  t.mock.method(globalThis, "setTimeout", cb => cb());
  for (let i = 0; i < 3; i++) img.onerror();
  assert.equal(builds, 0);
  img.onerror();
  assert.equal(builds, 1);
  assert.ok(habitat.offscreen);
  img.onload();
  assert.equal(habitat.offscreen, null);
  assert.equal(habitat.photoLoaded, true);
});
