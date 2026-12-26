import assert from 'node:assert/strict';
import { test } from 'node:test';

test('v5.3 round starts with 4 clues, keeps the previous survey bonus, and preserves scratched clues', async () => {
  const usedKey = 'nai_world_used_clues:5.3';
  const scratchedKey = 'nai_world_scratched_clues_v1';
  const storage = new Map([["nai_world_used_clues:5.2", JSON.stringify(["crab:prop"])]]);
  storage.set("nai_world_user_votes:5.2", JSON.stringify(["horse", "duck"]));
  storage.set(scratchedKey, JSON.stringify(["elephant:egg_rainbow"]));
  globalThis.window = { location: { hostname: 'localhost' } };
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: key => storage.get(key) ?? null,
      setItem: (key, value) => storage.set(key, String(value)),
    },
  });

  const { CommunityStore } = await import('../js/community.js?clue_test=5.3');
  const { INTERVIEW_RESPONSE_KEY, SURVEY_RESPONSE_KEYS, RELEASE_ROUND } = await import('../js/release.js?clue_test=5.3');
  assert.equal(RELEASE_ROUND, '5.3');
  assert.equal(new CommunityStore().getRemainingClues(), 4);
  assert.equal(new CommunityStore().getRemainingVotes(), 2);
  assert.deepEqual(JSON.parse(storage.get("nai_world_user_votes:5.2")), ["horse", "duck"]);

  // Scratch 4 distinct clues uses up base allowance (4 -> 0), already-scratched stays viewable, 5th hits limit
  const store1 = new CommunityStore();
  assert.equal((await store1.recordClueReveal('capybara', 'egg_tower')).ok, true);
  assert.equal(store1.getRemainingClues(), 3);
  assert.deepEqual(await store1.recordClueReveal('capybara', 'egg_tower'), { ok: true, already: true });
  assert.equal((await store1.recordClueReveal('crab', 'prop')).ok, true);
  assert.equal((await store1.recordClueReveal('bird', 'prop')).ok, true);
  assert.equal((await store1.recordClueReveal('snake', 'egg_snake')).ok, true);
  assert.equal(store1.getRemainingClues(), 0);
  assert.deepEqual(await store1.recordClueReveal('cat', 'duo_laugh'), { ok: false, reason: 'limit' });

  storage.set(INTERVIEW_RESPONSE_KEY, '1');
  storage.set(SURVEY_RESPONSE_KEYS.source, 'friend');
  storage.set(SURVEY_RESPONSE_KEYS.device, 'mobile');
  assert.equal(new CommunityStore().getRemainingClues(), 0);

  // Players who earned the bonus under the old campaign keep it.
  storage.set(SURVEY_RESPONSE_KEYS.content_dir, 'submitted');
  storage.set(SURVEY_RESPONSE_KEYS.difficulty_v3, 'submitted');
  const returning = new CommunityStore();
  assert.equal(returning.getRemainingClues(), 1);
  assert.deepEqual(returning.getSurveyProgress(), { completed: 2, total: 4 });
  storage.set(SURVEY_RESPONSE_KEYS.lag_v5, 'brief');
  storage.set(SURVEY_RESPONSE_KEYS.laugh_v5, 'all');
  assert.deepEqual(returning.getSurveyProgress(), { completed: 3, total: 4 });
  storage.set(SURVEY_RESPONSE_KEYS.performance_v51, 'smooth');
  assert.deepEqual(returning.getSurveyProgress(), { completed: 4, total: 4 });
  assert.deepEqual(returning.getSurveyProgress(true), { completed: 4, total: 5 });
  assert.equal(returning.getRemainingClues(), 1);
  assert.equal((await returning.recordClueReveal('turtle', 'duo_race')).ok, true);
  assert.equal(new CommunityStore().getRemainingClues(), 0);
  assert.equal(JSON.parse(storage.get(usedKey)).length, 5);
  assert.deepEqual(JSON.parse(storage.get("nai_world_used_clues:5.2")), ["crab:prop"]);
  assert.ok(JSON.parse(storage.get(scratchedKey)).includes("elephant:egg_rainbow"));
  assert.equal(JSON.parse(storage.get(scratchedKey)).includes('capybara:egg_tower'), true);
});
