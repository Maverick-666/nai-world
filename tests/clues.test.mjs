import assert from 'node:assert/strict';
import { test } from 'node:test';

test('v3.2 round starts with 1 clue, grants +1 after completing all surveys, and preserves scratched clues', async () => {
  const usedKey = 'nai_world_used_clues:3.2';
  const scratchedKey = 'nai_world_scratched_clues_v1';
  const storage = new Map();
  globalThis.window = { location: { hostname: 'localhost' } };
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: key => storage.get(key) ?? null,
      setItem: (key, value) => storage.set(key, String(value)),
    },
  });

  const { CommunityStore } = await import('../js/community.js?clue_test=3.2');
  const { SURVEY_RESPONSE_KEYS, RELEASE_ROUND } = await import('../js/release.js?clue_test=3.2');
  assert.equal(RELEASE_ROUND, '3.2');
  assert.equal(new CommunityStore().getRemainingClues(), 1);

  // Scratch 1 clue uses up base allowance (1 -> 0), then already-scratched stays viewable
  const store1 = new CommunityStore();
  assert.equal((await store1.recordClueReveal('capybara', 'egg_tower')).ok, true);
  assert.equal(store1.getRemainingClues(), 0);
  assert.deepEqual(await store1.recordClueReveal('capybara', 'egg_tower'), { ok: true, already: true });
  assert.deepEqual(await store1.recordClueReveal('cat', 'duo_laugh'), { ok: false, reason: 'limit' });

  // Completing all active surveys adds +1 bonus clue
  for (const key of Object.values(SURVEY_RESPONSE_KEYS)) storage.set(key, 'submitted');
  const returning = new CommunityStore();
  assert.equal(returning.getRemainingClues(), 1);
  assert.equal((await returning.recordClueReveal('turtle', 'duo_race')).ok, true);
  assert.equal(new CommunityStore().getRemainingClues(), 0);
  assert.equal(JSON.parse(storage.get(usedKey)).length, 2);
  assert.equal(JSON.parse(storage.get(scratchedKey)).includes('capybara:egg_tower'), true);
});
