import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { SPECIES_CATALOG, NEXT_CANDIDATES, EGG_RIDDLES, isEggStateKey } from "../js/community.js";
import { SPECIES_IDS, MAX_TOTAL_STATES, CANDIDATE_IDS, CANDIDATE_NAME_TO_ID } from "../functions/api/_shared.js";
import { submitRoundChoice } from "../functions/api/vote-round.js";

const read = path => readFileSync(new URL("../" + path, import.meta.url), "utf8");

test("图册、入口、场景工厂、后端白名单和榜单上限同步", () => {
  const html = read("index.html");
  const factories = read("js/main.js").split("const SCENE_FACTORIES = {")[1].split("\n};")[0];
  assert.deepEqual(SPECIES_CATALOG.map(s => s.id), SPECIES_IDS);
  assert.equal(new Set(SPECIES_IDS).size, SPECIES_IDS.length);
  assert.equal(SPECIES_CATALOG.reduce((sum, s) => sum + s.states.length, 0), MAX_TOTAL_STATES);
  assert.ok(html.includes(`0/${MAX_TOTAL_STATES} 姿态/彩蛋 · 0/${SPECIES_IDS.length} 物种`));
  for (const {id, states, avatar} of SPECIES_CATALOG) {
    assert.ok(states.length && new Set(states.map(s => s.key)).size === states.length, id);
    assert.ok(factories.includes(`\n  ${id}:`), id);
    assert.equal(html.split(`data-species="${id}"`).length, 2, id);
    if (avatar) assert.ok(existsSync(new URL("../" + avatar, import.meta.url)), avatar);
    for (const {key} of states.filter(s => isEggStateKey(s.key))) {
      assert.ok(EGG_RIDDLES[id + ":" + key]?.riddle, id + ":" + key);
    }
  }
});

test("下一只允许留空，毕业后保留历史映射，拒绝直投和同名提名", async () => {
  assert.deepEqual(NEXT_CANDIDATES.map(s => s.id).sort(),
    CANDIDATE_IDS.filter(id => !SPECIES_IDS.includes(id)).sort());
  for (const {name, id} of [...NEXT_CANDIDATES, ...SPECIES_CATALOG.filter(s => CANDIDATE_IDS.includes(s.id))]) {
    assert.equal(CANDIDATE_NAME_TO_ID[name], id);
    if (!SPECIES_IDS.includes(id)) continue;
    for (const [kind, value] of [["candidates", id], ["nominations", name]]) {
      const res = await submitRoundChoice({}, new Request("https://test.invalid"), "d_example21", kind, value);
      assert.equal(res.status, 409);
      assert.equal((await res.json()).error, "graduated");
    }
  }
});
