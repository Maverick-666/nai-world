import assert from 'node:assert/strict';
import { test } from 'node:test';

async function call(host, endpoint, { body, password } = {}, records = new Map()) {
  const mod = await import('../functions/api/' + endpoint + '.js');
  const request = new Request('https://' + host + '/api/' + endpoint, {
    method: body ? 'POST' : 'GET',
    body: body ? JSON.stringify(body) : undefined,
    headers: password ? { 'X-Admin-Password': password } : {},
  });
  const fn = body ? mod.onRequestPost : mod.onRequestGet;
  const response = await fn({ request, env: { ADMIN_PASSWORD: 'dev-fixture', STATS_KV: {
    get: async (key) => records.get(key)?.value ?? null,
    put: async (key, value, { metadata } = {}) => records.set(key, { value, metadata }),
    list: async ({ prefix }) => ({ list_complete: true, keys: [...records].filter(([key]) => key.startsWith(prefix)).map(([name,row]) => ({name, metadata:row.metadata})) }),
    delete: async (key) => records.delete(key),
  } } });
  return { status: response.status, body: await response.json() };
}

test('anonymous messages are visible and deletable only in the authorized inbox for their deployment', async () => {
  const records = new Map();
  const origin = 'nai-world.pages.dev';
  const preview = 'preview.nai-world.pages.dev';
  const password = 'dev-fixture';
  const message = '只有作者可以查看的测试留言';
  assert.equal((await call(origin, 'comments', { body: { author: '原有玩家', text: '原有公开留言' } }, records)).status, 200);
  const { status, body } = await call(origin, 'private-comment',
    { body: { author: '忽略昵称', deviceId: 'hidden-device', species: 'chicken', text: message } }, records);
  assert.equal(status, 200);
  assert.deepEqual(body, { ok: true });
  assert.equal(JSON.stringify([...records.values()]).includes('hidden-device'), false);
  const publicWall = await call(origin, 'comments', {}, records);
  assert.deepEqual(publicWall.body.comments.map(c => c.text), ['原有公开留言']);
  assert.equal((await call(origin, 'admin', {}, records)).status, 401);
  await call(preview, 'private-comment', { body: { text: '灰度专用留言' } }, records);
  const inbox = await call(origin, 'admin', {password}, records);
  const note = inbox.body.comments.find(row => row.private);
  assert.equal(note.text, message);
  assert.equal(note.author, '匿名观察员');
  assert.equal(note.species, 'chicken');
  assert.equal((await call(preview, 'admin', {password}, records)).body.comments.find(row => row.private).text, '灰度专用留言');
  assert.equal((await call(origin, 'comments', {body:{action:'like',id:note.id}}, records)).status, 404);
  await call(origin, 'admin', { password, body: { action: 'delete_private_comment', id: note.id } }, records);
  assert.equal((await call(origin, 'admin', { password }, records)).body.comments.length, 1);
});

test('an invalid or empty private comment does not write a record', async () => {
  const records = new Map();
  for (const text of ['', '<x>', 'https://example.com']) {
    const result = await call('nai-world.pages.dev', 'private-comment', { body: { text } }, records);
    assert.equal(result.status, 400);
  }
  assert.equal(records.size, 0);
});
