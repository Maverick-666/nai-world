import assert from 'node:assert/strict';
import { test } from 'node:test';
import { onRequestGet as admin } from '../functions/api/admin.js';
import { onRequestPost as visit } from '../functions/api/visit.js';

test('unique opens deduplicate browsers, preserve total opens and separate preview totals', async () => {
  const records = new Map();
  const env = {
    ADMIN_PASSWORD: 'dev-fixture',
    STATS_KV: {
      async get(key) { return records.get(key) ?? null; },
      async put(key, value) { records.set(key, value); },
      async list({ prefix, cursor }) {
        const names = [...records.keys()].filter(key => key.startsWith(prefix)).sort();
        const index = Number(cursor ?? 0);
        if (prefix.startsWith('players:') && index === 0 && names.length > 1) {
          return { keys: [], list_complete: false, cursor: '1' };
        }
        return { keys: names.map(name => ({ name })), list_complete: true };
      },
    },
  };
  const production = 'https://nai-world.pages.dev';
  const preview = 'https://preview.nai-world.pages.dev';
  const read = (origin, password = 'dev-fixture') => admin({
    env,
    request: new Request(origin + '/api/admin', { headers: { 'X-Admin-Password': password } }),
  });
  const stats = async origin => (await (await read(origin)).json()).traffic;
  await visit({ env });
  assert.deepEqual(await stats(production), { visits: 1, uniquePlayers: 0, referrals: null });
  const { onRequestPost: player } = await import('../functions/api/player.js');
  const play = (origin, deviceId) => player({
    env,
    request: new Request(origin + '/api/player', { method: 'POST', body: JSON.stringify({ deviceId }) }),
  });
  assert.equal((await play(production, 'invalid')).status, 400);
  await Promise.all([
    play(production, 'd_browsera'), play(production, 'd_browsera'),
    play(production, 'd_browserb'), play(preview, 'd_browserc'),
  ]).then(responses => responses.forEach(response => assert.equal(response.status, 200)));
  assert.deepEqual(await stats(production), { visits: 1, uniquePlayers: 2, referrals: null });
  assert.deepEqual(await stats(preview), { visits: 1, uniquePlayers: 1, referrals: null });
  assert.equal((await read(production, '')).status, 401);
});

test('statistics retain accumulated opens when hourly ranking cannot write', async () => {
  const { onRequestGet: stats } = await import('../functions/api/stats.js');
  const storedRank = {
    bucketHour: 0, snapshotLikes: {}, order: ['dog'],
    hourlyDeltas: { dog: 2 }, updatedAt: 123,
  };
  for (const rank of [storedRank, {...storedRank, bucketHour: Math.floor(Date.now()/3600000)}, null]) {
    const kv = {
      async get(key) {
        if (key === 'visits') return '1395';
        if (key === 'hourly_rank_state_v1') return rank && JSON.stringify(rank);
        return null;
      },
      async list() { return { keys: [], list_complete: true }; },
      async put() { throw new Error('KV put() limit exceeded for the day.'); },
    };
    const response = await stats({
      env: { STATS_KV: kv },
      request: new Request('https://nai-world.pages.dev/api/stats'),
    });
    assert.equal(response.status, 200);
    const data = await response.json();
    assert.equal(data.visits, 1395);
    assert.equal(data.hourlyOrder.length, 21);
    assert.ok(data.hourlyOrder.includes('octopus'));
    assert.equal(data.hourlyDeltas.octopus, 0);
    if (rank) {
      assert.equal(data.hourlyOrder[0], 'dog');
      assert.equal(data.hourlyDeltas.dog, 2);
      assert.equal(data.hourlyUpdatedAt, 123);
    }
  }
});
