import assert from 'node:assert/strict';
import { test } from 'node:test';

test('recovery compensation adds two clues without resetting the current round', async () => {
  const usedKey = 'nai_world_used_clues:3.0';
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

  const { CommunityStore } = await import('../js/community.js');
  const { SURVEY_RESPONSE_KEYS } = await import('../js/release.js');
  assert.equal(new CommunityStore().getRemainingClues(), 3);

  for (const key of Object.values(SURVEY_RESPONSE_KEYS)) storage.set(key, 'submitted');
  storage.set(usedKey, JSON.stringify(['cat:duo_laugh', 'mouse:duo']));
  storage.set(scratchedKey, storage.get(usedKey));
  const returning = new CommunityStore();
  assert.equal(returning.getRemainingClues(), 2);
  assert.deepEqual(await returning.recordClueReveal('cat', 'duo_laugh'), { ok: true, already: true });
  assert.equal(await returning.recordClueReveal('chicken', 'egg_perfect_catch').then(result => result.ok), true);
  assert.equal(await returning.recordClueReveal('turtle', 'duo_race').then(result => result.ok), true);
  assert.equal(new CommunityStore().getRemainingClues(), 0);
});
