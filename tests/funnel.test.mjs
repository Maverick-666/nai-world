import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import { onRequestPost, readFunnel } from "../functions/api/funnel.js";
import { APP_VERSION } from "../js/release.js";

function setup(t) {
  const db = new DatabaseSync(":memory:");
  t.after(() => db.close());
  db.exec(readFileSync(new URL("../migrations/0001_init.sql", import.meta.url), "utf8"));
  const env = { STATS_DB: { prepare(sql) {
    const stmt = db.prepare(sql);
    return { bind: (...args) => ({
      run: () => stmt.run(...args),
      first: () => stmt.get(...args),
      all: () => ({ results: stmt.all(...args) }),
    }) };
  } } };
  const req = (body, preview = false) => new Request(
    `https://${preview ? "preview-" : ""}nai-world.pages.dev/api/funnel`,
    { method: "POST", body: JSON.stringify(body) },
  );
  const start = Date.parse("2026-12-31T23:59:59+08:00");
  t.mock.timers.enable({ apis: ["Date"], now: start });
  const day = n => t.mock.timers.setTime(start + n * 86400000);
  const send = (deviceId, stage, preview = false) =>
    onRequestPost({ env, request: req({ deviceId, stage, version: APP_VERSION }, preview) });
  return { db, day, send, post: body => onRequestPost({env, request:req(body)}), read: preview => readFunnel(env.STATS_DB, req({}, preview)) };
}

test("counts each funnel step once per browser and detects next-day effective play", async t => {
  const { db, day, send, read } = setup(t);
  assert.equal((await send("d_player1", "unknown")).status, 400);
  for (const stage of ["open", "enter", "scene", "input", "feedback", "feedback"]) {
    assert.equal((await send("d_player1", stage)).status, 200);
  }
  day(1);
  await send("d_player1", "feedback");
  await send("d_player2", "feedback");
  const days = await read();
  assert.deepEqual(days[0], { date: "2027-01-01", today: true, feedback: 2, d1: 1 });
  assert.deepEqual(days[1], {
    date: "2026-12-31", today: false, open: 1, enter: 1, scene: 1, input: 1, feedback: 1,
  });
  assert.equal(db.prepare("SELECT count(*) n FROM kv_json WHERE key LIKE 'funnel_v1:prod:%'").get().n, 8);
  assert.equal((await read(true)).length, 0);
});

test("scope and storage validation stay isolated", async t => {
  const { send } = setup(t);
  assert.equal((await send("d_player1", "feedback", true)).status, 200);
  assert.equal((await send("d_player1", "feedback")).status, 200);
  assert.equal((await onRequestPost({
    env: {}, request: new Request("https://nai-world.pages.dev/api/funnel", {
      method: "POST", body: JSON.stringify({ deviceId: "d_player1", stage: "feedback", version: APP_VERSION }),
    }),
  })).status, 503);
});

test("打开记录只保存设备类别和合法入口，首场景单列，旧补丁不串入当前版", async t => {
  const {db, post, read} = setup(t);
  const event = {deviceId:"d_player1", version:APP_VERSION, stage:"open", device:"mobile", species:"dog"};
  await post(event);
  await post({...event, species:"turtle"});
  await post({...event, stage:"scene", species:"cat"});
  await post({...event, deviceId:"d_player2", species:"arbitrary-url", device:"custom"});
  const value = (stage,id=1) => db.prepare("SELECT value FROM kv_json WHERE key LIKE ?")
    .get(`%:${APP_VERSION}:%:${stage}:d_player${id}`).value;
  assert.deepEqual(JSON.parse(value("open")), {device:"mobile",entry:"dog"});
  assert.deepEqual(JSON.parse(value("scene")), {species:"cat"});
  assert.deepEqual(JSON.parse(value("open",2)), {device:"unknown",entry:"unknown"});
  const prior = APP_VERSION.replace(/\d+$/, n => String(Number(n)-1));
  assert.equal((await post({...event, version:"v5.99.111"})).status,400);
  if (!prior.includes("-")) {
    assert.equal((await post({...event, version:prior, stage:"feedback"})).status,200);
    assert.equal((await read())[0].feedback,undefined);
    assert.equal(db.prepare("SELECT count(*) n FROM counters WHERE key LIKE ?").get(`%:${prior}:%:feedback`).n,1);
  }
});

test("入口分析只汇总同环境同版本同日已打开的浏览器，兼容旧标记，不导出设备号", async t => {
  const {db, post, day} = setup(t);
  const cat = {deviceId:"d_player1", version:APP_VERSION, device:"mobile", species:"cat"};
  for (const stage of ["open","enter","scene","input","feedback","feedback"]) await post({...cat,stage});
  await post({...cat,deviceId:"d_player2",stage:"open"});
  await post({...cat,deviceId:"d_player3",stage:"feedback"});
  db.exec("UPDATE kv_json SET value='1' WHERE key LIKE '%:open:d_player2'");
  day(1);
  await post({...cat,deviceId:"d_player2",stage:"enter"});
  const sql = readFileSync(new URL("../docs/funnel-by-entry.sql", import.meta.url), "utf8");
  const rows = db.prepare(sql).all(`funnel_v1:prod:${APP_VERSION}:2026-12-31:`).map(r=>({...r}));
  assert.deepEqual(rows, [
    {device:"mobile", entry:"cat", scene:"cat", opened:1, entered:1, ready:1, acted:1, feedback:1},
    {device:"unknown", entry:"unknown", scene:"none", opened:1, entered:0, ready:0, acted:0, feedback:0},
  ]);
});
