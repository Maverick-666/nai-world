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
