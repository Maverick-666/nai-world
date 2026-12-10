import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function makeStubAudio() {
  return {
    playBubble() {},
    playSplash() {},
    playSparkleChime() {},
    playGiggle() {},
    playCatchScore() {},
    playCatchMiss() {},
  };
}

function makeMockCtx() {
  const lineDashCalls = [];
  const noop = () => {};
  const grad = { addColorStop: noop };
  return {
    lineDashCalls,
    strokeStyle: "",
    fillStyle: "",
    lineWidth: 1,
    lineCap: "butt",
    save: noop,
    restore: noop,
    beginPath: noop,
    closePath: noop,
    moveTo: noop,
    lineTo: noop,
    arc: noop,
    ellipse: noop,
    rect: noop,
    roundRect: noop,
    stroke: noop,
    fill: noop,
    clip: noop,
    translate: noop,
    rotate: noop,
    drawImage: noop,
    createLinearGradient: () => grad,
    createRadialGradient: () => grad,
    setLineDash(arr) {
      lineDashCalls.push([...arr]);
    },
  };
}

test("V4.0 P2: CapybaraScene._drawTowerAlignmentGuide renders dashed drop guide during swinging/dropping and skips safely otherwise", async () => {
  globalThis.Image = class FakeImage {
    constructor() {
      this.naturalWidth = 0;
      this.naturalHeight = 0;
    }
  };
  const { CapybaraScene } = await import("../js/scenes/capybaraScene.js");
  const scene = new CapybaraScene(makeStubAudio());
  scene.init(390, 293);
  scene.onToolChange("secondary");

  const m = scene._getDrawMetrics(390, 293);
  const ctxSwinging = makeMockCtx();
  scene.tower.mode = "swinging";
  scene.tower.activeX = m.foreheadX;
  scene.tower.activeY = scene._getSwingLaneY(m);
  scene._drawTowerAlignmentGuide(ctxSwinging, m);
  assert.ok(ctxSwinging.lineDashCalls.some((arr) => arr.length === 2 && arr[0] > 0 && arr[1] > 0));
  assert.ok(ctxSwinging.lineDashCalls.some((arr) => arr.length === 0));

  const ctxDropping = makeMockCtx();
  scene.tower.mode = "dropping";
  scene._drawTowerAlignmentGuide(ctxDropping, m);
  assert.ok(ctxDropping.lineDashCalls.length >= 2);

  const ctxCollapsed = makeMockCtx();
  scene.tower.mode = "collapsed";
  scene._drawTowerAlignmentGuide(ctxCollapsed, m);
  assert.equal(ctxCollapsed.lineDashCalls.length, 0);
});

test("V4.0 P0-P2 markup, styles, and AIPM case study assets are present and wired", () => {
  const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
  const css = fs.readFileSync(path.join(ROOT, "css/style.css"), "utf8");
  const mainJs = fs.readFileSync(path.join(ROOT, "js/main.js"), "utf8");
  const caseStudy = fs.readFileSync(path.join(ROOT, "docs/AIPM_PRODUCT_CASE_STUDY.md"), "utf8");

  assert.match(html, /id="toolHintPill"/);
  assert.match(html, /css\/style\.css\?v=4\.1\.0"/);
  assert.match(css, /touch-action:\s*manipulation/);
  assert.match(css, /\.like-btn\.is-holding/);
  assert.match(css, /overscroll-behavior-x:\s*contain/);
  assert.doesNotMatch(css, /body\.is-chicken-catch\s+\.chicken-catch-action\s*\{[^}]*bottom:/);
  assert.match(css, /body:not\(\.is-forced-landscape\)\.is-snake-arcade\s+\.stage-shell/);
  assert.match(css, /body:not\(\.is-forced-landscape\)\.is-chicken-catch\s+\.stage-shell/);
  assert.match(css, /body\.is-forced-landscape\.is-snake-arcade\s+\.stage-shell\s*\{[^}]*width:\s*100dvh;\s*height:\s*100vw;/);
  assert.match(css, /body\.is-forced-landscape\.is-chicken-catch\s+\.stage-shell\s*\{[^}]*width:\s*100dvh;\s*height:\s*100vw;/);
  assert.match(css, /body\.is-forced-landscape\.is-chicken-catch\s+\.stage-frame/);
  assert.match(mainJs, /function performSpeciesLike/);
  assert.match(mainJs, /function showToolHint/);
  assert.match(mainJs, /function triggerHaptic/);
  assert.match(caseStudy, /AIPM/);
  assert.match(caseStudy, /V4\.0/);
});
