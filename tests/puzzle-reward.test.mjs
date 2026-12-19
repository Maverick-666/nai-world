import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("first puzzle completion sends the reward event to the host", async () => {
  const puzzle = await readFile(new URL("../js/puzzle.html", import.meta.url), "utf8");
  const main = await readFile(new URL("../js/main.js", import.meta.url), "utf8");
  assert.match(puzzle, /nai-puzzle-completed/);
  assert.match(main, /claimPuzzleFirstReward\(\)/);
  assert.match(main, /获得 1 次迷雾提示/);
});
