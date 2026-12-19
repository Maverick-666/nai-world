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
  return { db, day, send, read: preview => readFunnel(env.STATS_DB, req({}, preview)) };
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
