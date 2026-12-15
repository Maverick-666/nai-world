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

test('interview validates five answers and keeps the original private submission per browser and environment', async () => {
  const { onRequestPost, readPlayerInterview } = await import('../functions/api/player-interview.js');
  const { db, env } = setup();
  const send = (origin, data) => submit(onRequestPost, env, origin, data);
  const read = origin => readPlayerInterview(env.STATS_DB, new Request(origin));

  const { play, ...incomplete } = valid.answers;
  assert.equal((await send(prod, { ...valid, answers: incomplete })).status, 400);
  assert.equal((await send(prod, { ...valid, proposal: 42 })).status, 400);
  const result = await send(prod, { ...valid, proposal: '拍立得边框', frictionNote: '接蛋时手会挡住落点' });
  assert.deepEqual(await result.json(), { ok: true });
  const first = await read(prod);
  assert.equal((await send(prod, { ...valid, proposal: '另一件礼物' })).status, 200);
  assert.equal((await send(prod, { ...valid, deviceId: 'd_interview2', proposal: '拍立得边框' })).status, 200);
  assert.equal((await send(prod, { ...valid, deviceId: 'd_interview3' })).status, 200);
  assert.equal((await send(preview, { ...valid, proposal: '灰度用' })).status, 200);
  const stats = await read(prod);
  assert.equal(stats.total, 3);
  assert.equal(stats.counts.play.minigames, 3);
  assert.equal(stats.counts.return.first_time, 3);
  assert.deepEqual(stats.proposals.map(p => p.deviceId), ['d_interview1', 'd_interview2']);
  assert.equal(stats.proposals[0].proposal, '拍立得边框');
  assert.equal(stats.proposals[0].createdAt, first.proposals[0].createdAt);
  assert.equal(stats.notes[0].frictionNote, '接蛋时手会挡住落点');
  assert.equal((await read(preview)).proposals[0].proposal, '灰度用');
  assert.equal(db.prepare('SELECT COUNT(*) AS total FROM kv_json').get().total, 4);
  assert.equal((await getAdmin({ request: new Request(`${prod}/api/admin`), env })).status, 401);
  const admin = await getAdmin({ env, request: new Request(`${prod}/api/admin`, {
    headers: { "X-Admin-Password": password },
  }) });
  assert.deepEqual((await admin.json()).playerInterview, stats);
});

test('archived content and chicken surveys reject new submissions', async () => {
  for (const handler of [submitOldDifficulty, submitOldContent]) {
    assert.equal((await submit(handler, {}, prod, valid)).status, 410);
  }
});

test('rework ballot accepts one or two distinct species, preserves the first vote and isolates preview', async () => {
  const { onRequestPost } = await import('../functions/api/rework-v2-survey.js');
  const { SPECIES_IDS } = await import('../functions/api/_shared.js');
  const { db, env } = setup();
  const vote = (choices, deviceId = valid.deviceId, origin = prod) =>
    submit(onRequestPost, env, origin, { choices, deviceId }, 'rework-v2-survey');
  for (const choices of [null, [], 'cat', ['cat','cat'], ['cat','dog','bird'], ['other'], ['all_good'], [1]]) {
    assert.equal((await vote(choices)).status, 400);
  }
  assert.equal((await vote(['cat'], 'bad')).status, 400);
  assert.equal((await vote(['cat', 'panda'])).status, 200);
  assert.deepEqual(await (await vote(['dog'])).json(), { choices: ['cat', 'panda'] });
  assert.equal((await vote(['panda'], 'd_second123')).status, 200);
  assert.equal((await vote(['lamp'], valid.deviceId, preview)).status, 200);
  const results = async origin => (await getAdmin({ env, request: new Request(origin + '/api/admin',
    { headers: { 'X-Admin-Password': password } }) })).json();
  const data = await results(prod);
  const { total, counts } = data.reworkV2Survey;
  assert.deepEqual(Object.keys(counts), SPECIES_IDS);
  assert.equal(total, 2);
  assert.equal(counts.panda, 2);
  assert.equal(counts.cat, 1);
  assert.equal(Object.values(counts).reduce((a,b)=>a+b), 3);
  assert.equal(data.reworkSurvey.counts.cat, 0);
  assert.equal(data.playerInterview.total, 0);
  assert.equal((await results(preview)).reworkV2Survey.counts.lamp, 1);
  db.close();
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

test('five answers count immediately, then one optional supplement without changing the receipt or funnel', async () => {
  const { onRequestPost, readPlayerInterview } = await import('../functions/api/player-interview.js');
  const { readFunnels, onRequestPost: track } = await import('../functions/api/feedback-funnel.js');
  const { db, env } = setup();
  const id = "a".repeat(36);
  const send = (data, origin = prod) => submit(onRequestPost, env, origin, data);
  const read = () => readPlayerInterview(env.STATS_DB, new Request(prod));
  const base = { ...valid, supplementId: id };
  const extra = { deviceId: valid.deviceId, action: 'supplement', supplementId: id, proposal: '拍立得', shareNote: '太忙了' };
  assert.equal((await send(extra)).status, 409);
  await submit(track, env, prod, { deviceId: valid.deviceId, survey: 'interview', stages: ['clicked','started','completed'] }, 'feedback-funnel');
  const saved = async () => (await readFunnels(env.STATS_DB,new Request(prod))).interview.saved;
  assert.equal(await saved(), 0);
  assert.equal((await (await send(base)).json()).allowExtra, true);
  assert.equal(await saved(), 1);
  assert.equal((await read()).total, 1);
  assert.equal((await read()).proposals.length, 0);
  assert.equal((await send(extra, preview)).status, 409);
  assert.equal((await send({ ...extra, supplementId: "b".repeat(36) })).status, 409);
  assert.equal((await send({ ...extra, proposal: ' ', shareNote: '' })).status, 400);
  assert.equal((await send({ ...extra, frictionNote: 42 })).status, 400);
  assert.equal((await send({ ...extra, answers: valid.answers })).status, 400);
  const original = db.prepare("SELECT updated_at FROM kv_json WHERE key LIKE 'player_interview%'").get().updated_at;
  await send({ ...valid, deviceId: 'd_second1', proposal: '拍立得' });
  await new Promise(resolve => setTimeout(resolve, 5));
  assert.equal((await send(extra)).status, 200);
  assert.equal((await send(extra)).status, 200);
  assert.equal((await send({ ...extra, proposal: '覆盖' })).status, 409);
  assert.equal((await (await send(base)).json()).allowExtra, false);
  assert.equal((await send({ ...extra, deviceId: 'd_second1' })).status, 409);
  const stats = await read();
  assert.equal(stats.total, 2);
  assert.equal(await saved(), 1);
  assert.equal(stats.counts.share.considered, 2);
  assert.equal(stats.notes[0].shareNote, '太忙了');
  assert.deepEqual(stats.proposals.map(p=>p.deviceId), ['d_second1', valid.deviceId]);
  assert.ok(stats.proposals[1].createdAt > original);
  assert.equal(db.prepare('SELECT updated_at FROM kv_json WHERE key=?').get('player_interview_v1:prod:'+valid.deviceId).updated_at, original);
  db.close();
});

test('share follow-up depends on the saved answer, and supplements do not replace old notes', async () => {
  const { onRequestPost, readPlayerInterview } = await import('../functions/api/player-interview.js');
  const { env } = setup();
  const supplementId = "c".repeat(36);
  const send = data => submit(onRequestPost, env, prod, data);
  const base = { ...valid, supplementId, answers: { ...valid.answers, share: 'never' } };
  await send(base);
  const extra = { action: 'supplement', deviceId: valid.deviceId, supplementId };
  assert.equal((await send({ ...extra, shareNote: '无效' })).status, 400);
  assert.equal((await send({ ...extra, frictionNote: '奶灯' })).status, 200);
  const stats = await readPlayerInterview(env.STATS_DB, new Request(prod));
  assert.equal(stats.notes[0].frictionNote, '奶灯');
  assert.equal(stats.notes[0].shareNote, '');
});
