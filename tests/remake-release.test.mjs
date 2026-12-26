import test from "node:test";
import assert from "node:assert/strict";
import { APP_VERSION, RELEASE_ROUND, acceptsTelemetry } from "../js/release.js";
import { CommunityStore, SPECIES_CATALOG, isSpeciesNew } from "../js/community.js";
import { CHANGELOG } from "../js/changelog.js";

test("三只重做同一北京时间窗上新，收藏优先，过期恢复小时排名", t => {
  const store = Object.create(CommunityStore.prototype);
  store.likes = {};
  store.hourlyOrder = ["cat", "bird", "dog", "egg", "crab", "fox"];
  store.favorites = new Set(["fox"]);
  const start = Date.parse("2026-12-26T08:16:00+08:00");
  const now = t.mock.method(Date, "now", () => start);
  for (const offset of [-1, 0, 86399999, 86400000]) {
    now.mock.mockImplementation(() => start + offset);
    const active = offset === 0 || offset === 86399999;
    assert.deepEqual(SPECIES_CATALOG.filter(isSpeciesNew).map(s=>s.id).sort(), active ? ["bird","crab","egg"] : []);
    assert.deepEqual(store.getDisplayOrder(), active ? ["fox","bird","egg","crab","cat","dog"] : ["fox","cat","bird","dog","egg","crab"]);
  }
});

test("5.3.1 沿用重做轮次与日期，统计兼容上一补丁", () => {
  assert.equal(APP_VERSION, "v5.3.1");
  assert.equal(RELEASE_ROUND, "5.3");
  assert.equal(CHANGELOG[0].version, APP_VERSION);
  assert.equal(CHANGELOG[0].date, "2026.12.26");
  assert.equal(CHANGELOG[1].version, "v5.3.0");
  assert.equal(CHANGELOG[1].date, "2026.12.26");
  assert.equal(CHANGELOG[2].version, "v5.2.0");
  assert(acceptsTelemetry("v5.3.0"));
  assert(acceptsTelemetry(APP_VERSION));
  assert(!acceptsTelemetry("v5.2.1"));
  assert(!acceptsTelemetry("v5.2.0"));
  assert(!acceptsTelemetry("v5.1.3"));
});

test("5.2.0 页面重新写入主档和旧备份后，三只的新发现仍可恢复", t => {
  const data = new Map();
  Object.defineProperty(globalThis, "localStorage", { configurable: true, value: {
    getItem: k => data.get(k) ?? null, setItem: (k,v) => data.set(k,v),
  }});
  t.after(() => delete globalThis.localStorage);
  const store = new CommunityStore();
  store.recordState("egg","sneeze");
  store.recordState("bird","nest");
  store.recordState("crab","pearl");
  for (const key of ["nai_world_state_dex_v2","nai_world_state_dex_backup_v1"]) {
    data.set(key, JSON.stringify({ bird:["pet"] }));
  }
  const loaded = new CommunityStore();
  assert.equal(loaded.getDexProgress().unlockedStates, 4);
  assert(loaded.stateDex.bird.has("pet"));
});
