import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import { onRequestGet as getAdmin } from '../functions/api/admin.js';
import { onRequestPost as submitOldDifficulty } from '../functions/api/difficulty-v3-survey.js';
import { onRequestPost as submitOldContent } from '../functions/api/content-dir-survey.js';

const prod = 'https://nai-world.pages.dev';
const preview = 'https://preview.nai-world.pages.dev';
const password = 'interview-test-admin';
const valid = {
  deviceId: 'd_interview1',
  answers: { play: 'minigames', return: 'first_time', friction: 'none', discovery: 'self', share: 'considered' },
};

function setup() {
  const db = new DatabaseSync(':memory:');
  db.exec('CREATE TABLE kv_json (key TEXT PRIMARY KEY, value TEXT NOT NULL, updated_at INTEGER NOT NULL)');
  const env = {
    ADMIN_PASSWORD: password,
    STATS_DB: { prepare(sql) {
      const stmt = db.prepare(sql);
      return { bind(...params) {
        return {
          run: async () => stmt.run(...params),
          all: async () => ({ results: stmt.all(...params) }),
          first: async () => stmt.get(...params) || null,
        };
      } };
    } },
  };
  return { db, env };
}

function submit(handler, env, origin, data, endpoint = 'player-interview') {
  return handler({ env, request: new Request(`${origin}/api/${endpoint}`, {
    method: 'POST', body: JSON.stringify(data),
  }) });
}

test('archived surveys reject new answers, legacy votes and delayed supplements', async () => {
  for (const name of ['player-interview', 'rework-v2-survey', 'rework-survey']) {
    const { onRequestPost } = await import('../functions/api/' + name + '.js');
    for (const origin of [prod,preview]) {
      const response = await submit(onRequestPost, {}, origin, { ...valid, choice:'cat', choices:['cat'] }, name);
      assert.equal(response.status,410);
      assert.equal((await response.json()).error,'survey_archived');
    }
    assert.equal((await submit(onRequestPost, {}, prod, { ...valid, supplementId:'s_test', proposal:'new' }, name)).status,410);
  }
});

test('archive preserves original proposals, supplement order, vote totals and scope', async t => {
  const { db, env } = setup();
  t.after(() => db.close());
  const { readPlayerInterview } = await import('../functions/api/player-interview.js');
  const { readReworkV2Survey } = await import('../functions/api/rework-v2-survey.js');
  const add = db.prepare('INSERT INTO kv_json VALUES (?,?,?)');
  add.run('player_interview_v1:prod:d_first01',JSON.stringify({...valid,proposal:'A',extraAt:4}),1);
  add.run('player_interview_v1:prod:d_second2',JSON.stringify({...valid,proposal:'B',frictionNote:'test'}),2);
  add.run('player_interview_v1:preview:d_tester3',JSON.stringify(valid),3);
  add.run('rework_survey_v2:prod:d_first01','["teabag","dog"]',2);
  add.run('rework_survey_v2:preview:d_tester3','["lamp"]',3);
  const stats = await readPlayerInterview(env.STATS_DB,new Request(prod));
  assert.equal(stats.total,2);
  assert.equal(stats.counts.play.minigames,2);
  assert.deepEqual(stats.proposals.map(x=>x.proposal),['B','A']);
  assert.equal(stats.notes[0].frictionNote,'test');
  const vote = await readReworkV2Survey(env.STATS_DB,new Request(prod));
  assert.equal(vote.total,1);
  assert.deepEqual([vote.counts.teabag,vote.counts.dog,vote.counts.lamp],[1,1,0]);
});

test('archived content and chicken surveys reject new submissions', async () => {
  for (const handler of [submitOldDifficulty, submitOldContent]) {
    assert.equal((await submit(handler, {}, prod, valid)).status, 410);
  }
});

test('dashboard counts source votes separately from notes and excludes other scopes and reviewed feedback', async t => {
  const { db, env } = setup();
  t.after(() => db.close());
  env.STATS_KV = { list: async () => ({ keys: [], list_complete: true }), get: async key => key === 'survey_channel_v1'
    ? JSON.stringify({ counts: { friend: 4, naiwa: 7 }, notes: [{ note: 'test' }] }) : null };
  const add = db.prepare('INSERT INTO kv_json VALUES (?,?,1)');
  for (const [key, state] of [
    ['prod:d_test100', { feedback: {} }],
    ['prod:d_test101', { feedback: {}, awardedAt: 1 }],
    ['prod:d_test102', { feedback: {}, approvedAt: 1, awardRevokedAt: 2 }],
    ['prod:d_test103', { tried: 1 }],
    ['preview:d_test104', { feedback: {} }],
  ]) add.run('desk_beta_1:' + key, JSON.stringify(state));
  const response = await getAdmin({ env, request: new Request(prod + '/api/admin', {
    headers: { 'X-Admin-Password': password },
  }) });
  const stats = await response.json();
  assert.equal(stats.betaPending, 1);
  assert.deepEqual(stats.sourceCounts, { friend: 4, naiwa: 7 });
  assert.equal(stats.surveyNotes.length, 1);
});
