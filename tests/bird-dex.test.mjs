import test from "node:test";
import assert from "node:assert/strict";
import { CommunityStore, SPECIES_CATALOG } from "../js/community.js";
import { readSave, combine, dexCount } from "../scripts/route-trial/saves.js";
import { buildRankedEntries } from "../functions/api/leaderboard.js";

const primary = "nai_world_state_dex_v2", backup = "nai_world_state_dex_backup_v1";
const legacy = "pet peck flap prop laugh tilt sleep chase hide glow fly soar hop palm palmPet snatch bath dry twig nest nap peek dreamPet dreamPoke decorate seek reunion butterfly feather hat nut blind gold set rainBath rainGold blink itch orbit lamp blueHat blueKiss steps follow dizzy company mushroom canopy shake gift".split(" ");
function load(t, bird = [], extra = []) {
  const data = new Map([[primary, JSON.stringify({ bird, egg: ["sneeze"] })], [backup, JSON.stringify({ bird: extra })]]);
  const prev = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  Object.defineProperty(globalThis, "localStorage", { configurable: true, value: {
    getItem: k => data.get(k) ?? null, setItem: (k,v) => data.set(k, String(v)),
  } });
  t.after(() => prev ? Object.defineProperty(globalThis, "localStorage", prev) : delete globalThis.localStorage);
  return new CommunityStore();
}

test("奶鸟旧版 50 个动作和备份全部继承，合并后恰好点亮 20 条", t => {
  const game = load(t, legacy.slice(0, 25), [...legacy.slice(25), "expired"]);
  const progress = game.getSpeciesStateProgress("bird");
  assert.equal(progress.total, 20);
  assert.equal(progress.unlocked, 20);
  assert(progress.mastered);
  assert.deepEqual(game.stateDex.bird, new Set(legacy));
  assert.equal(game.getDexProgress().unlockedStates, 21);
  assert.equal(game.getDexProgress().totalStates, 162);
  assert.deepEqual(progress.unlockedSet, new Set(SPECIES_CATALOG.find(s => s.id === "bird").states.map(s => s.key)));
});

test("奶鸟的日常动作保留旧记录，迁移和继续游玩都不占图鉴名额", t => {
  const quiet = "tilt sleep fly soar hop nap peek dreamPet dreamPoke decorate set follow steps dizzy company mushroom shake".split(" ");
  const game = load(t, ["decorate"], ["follow"]);
  assert.equal(game.getSpeciesStateProgress("bird").unlocked, 0);
  for (const key of quiet) assert.equal(game.recordState("bird", key), null);
  assert.equal(game.recordState("bird", "gift").unlockedCount, 1);
  const save = readSave(localStorage);
  assert.deepEqual(new Set(save.dex.bird), new Set(["decorate", "follow", "gift"]));
  assert.equal(dexCount(save.dex), 2); // 奶鸟礼物和奶蛋喷嚏
  assert.throws(() => combine(save, JSON.stringify({...save, dex:{bird:["expired"]}})));
});

test("同组只奖励一次，图鉴合并不会提前搭完窝、拿到果子或金叶", t => {
  const game = load(t, ["twig", "hat"], ["blind", "dry", "dreamPoke"]);
  assert.equal(game.getSpeciesStateProgress("bird").unlocked, 4);
  for (const key of ["nest", "nut", "gold", "bath", "peek"]) {
    assert(!game.stateDex.bird.has(key));
    assert.equal(game.recordState("bird", key), null);
  }
  assert.equal(game.recordState("bird", "rainBath"), null);
  assert.equal(game.recordState("bird", "dreamPet"), null);
  assert.equal(game.recordState("bird", "seek").unlockedCount, 5);
  assert.equal(game.recordState("bird", "reunion").unlockedCount, 6);
  const restored = new CommunityStore();
  for (const key of ["nest","nut","gold","hat","blind","twig"]) assert(restored.stateDex.bird.has(key));
  assert.equal(restored.getSpeciesStateProgress("bird").unlocked, 6);
  const save = readSave(localStorage);
  assert.equal(dexCount(save.dex), 7);
  assert.deepEqual(combine(save, JSON.stringify(save)).dex.bird, save.dex.bird);
});

test("逐条触发旧版所有动作只有 20 次奖励，最后一组只庆祝一次", t => {
  const game = load(t);
  const notes = legacy.map(key => game.recordState("bird", key)).filter(Boolean);
  assert.equal(notes.length, 20);
  assert.equal(notes.filter(n => n.justMastered).length, 1);
  assert.equal(notes.at(-1).unlockedCount, 20);
  assert(notes.at(-1).justMastered);
  assert.equal(game.recordState("bird", "expired"), null);
});

test("旧榜超出新图鉴上限时同分并列，保留原始记录", () => {
  const old = {deviceId:"old-user", unlockedStates:192, unlockedSpecies:21};
  const {ranked} = buildRankedEntries([old, {...old, deviceId:"new-user", unlockedStates:162}]);
  assert.deepEqual(ranked.map(r => [r.unlockedStates,r.rank]), [[162,1],[162,1]]);
  assert.equal(old.unlockedStates,192);
});
