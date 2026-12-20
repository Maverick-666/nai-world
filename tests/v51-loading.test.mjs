import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { SPECIES_CATALOG } from "../js/community.js";
import { PanoramaScene } from "../js/scenes/panoramaScene.js";
import { firstImagesReady, loadImageWithRetry, setImageScene, trackSceneImages } from "../js/imgLoader.js";

test("每只物种都有加载图，手机地图的首批贴图齐全", () => {
  const images = new URL("../assets/images/", import.meta.url);
  for (const { id } of SPECIES_CATALOG) {
    assert.ok(existsSync(new URL(`loading-v51/${id}.webp`, images)), id);
  }
  for (const id of ["cat", "dog", "mouse", "scorpion", "turtle"]) {
    const html = readFileSync(new URL(`../js/${id}-panorama.html`, import.meta.url), "utf8");
    const list = html.match(/^const (?:art|files|images)=\[.*$/m)[0].match(/[0-9a-f]{16}\.webp/g);
    for (const file of id === "cat" ? list.slice(0, 16) : list) {
      assert.ok(existsSync(new URL("panorama/mobile-v51/" + file, images)), file);
    }
  }
});

test("手机图失败回退原图，已离场的解码不会推进新进度", async () => {
  const updates = [];
  const scene = new PanoramaScene("cat", { volume: () => 0, progress: (...args) => updates.push(args) });
  scene.frame = { isConnected: true };
  const img = {
    src: "/panorama/mobile-v51/pose.webp",
    async decode() { if (this.src.includes("mobile-v51")) throw Error("offline"); }
  };
  assert.equal(await scene.decode([img]), true);
  assert.equal(img.src, "/panorama/pose.webp");
  scene.frame.isConnected = false;
  assert.equal(await scene.decode([img]), false);
  assert.deepEqual(updates, [[1, 1]]);
});

test("普通场景只计入初始化图片，每个资源只推进一次", () => {
  const updates = [];
  const scene = trackSceneImages(() => [1, 2].map(n => loadImageWithRetry(new EventTarget(), String(n))),
    (owner, done, total) => updates.push([owner === scene, done, total]));
  for (const img of [...scene, ...scene, loadImageWithRetry(new EventTarget(), "later")]) {
    img.dispatchEvent(new Event("load"));
  }
  assert.deepEqual(updates, [[true, 1, 2], [true, 2, 2]]);
});

test("手机全景先加载轻量背景，动作贴图独立且桌面路径不变", t => {
  const scene = new PanoramaScene("dog", {volume: () => 0});
  const src = "../assets/images/panorama/d1c710107e276e7a.webp";
  const original = globalThis.matchMedia;
  t.after(() => { if (original) globalThis.matchMedia = original; else delete globalThis.matchMedia; });
  globalThis.matchMedia = () => ({matches: true});
  assert.match(scene.asset(src, "preview"), /preview-v51/);
  assert.match(scene.asset(src), /mobile-v51/);
  assert.match(scene.asset(src, "motion"), /motion-v51/);
  globalThis.matchMedia = () => ({matches: false});
  assert.equal(scene.asset(src, "preview"), src);
});

test("手机弱网先等主角和背景，切走暂停补图，返回继续", async t => {
  const original = globalThis.matchMedia;
  globalThis.matchMedia = () => ({matches: true});
  Object.defineProperty(navigator, "connection", {configurable: true, value: {downlink: 1, saveData: true}});
  t.after(() => {
    setImageScene(null);
    delete navigator.connection;
    if (original) globalThis.matchMedia = original;
    else delete globalThis.matchMedia;
  });
  const scene = trackSceneImages(() => ["beach-day", "crab-idle", "crab-walk"].map((key, i) =>
    loadImageWithRetry(new EventTarget(), "assets/images/" + key + ".webp", {priority: i < 2 ? "high" : "auto"})
  ), () => {});
  const [bg, idle, walk] = scene;
  walk.decode = async () => {};
  assert.match(bg.src, /light-v51/);
  bg.onerror();
  assert.equal(bg.src, "assets/images/beach-day.webp");
  bg.dispatchEvent(new Event("load"));
  assert.equal(firstImagesReady(scene), false);
  idle.dispatchEvent(new Event("load"));
  assert.equal(firstImagesReady(scene), true);
  setImageScene(scene);
  setImageScene(null);
  await new Promise(resolve => setTimeout(resolve, 650));
  assert.equal(walk.src, undefined);
  setImageScene(scene);
  await new Promise(resolve => setTimeout(resolve, 650));
  assert.equal(walk.src, "assets/images/crab-walk.webp");
});
