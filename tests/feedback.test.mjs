import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { isFirstVisit } from "../js/feedback.js";
import { onRequestPost, readFunnels } from "../functions/api/feedback-funnel.js";

test("first session includes reloads but not a new session", () => {
  const session = new Map();
  const storage = {getItem:k=>session.get(k),setItem:(k,v)=>session.set(k,v)};
  assert.equal(isFirstVisit(false, storage), true);
  assert.equal(isFirstVisit(true, storage), true);
  session.clear();
  assert.equal(isFirstVisit(true, storage), false);
});

test("archived funnel rejects late writes, separates organic starts and counts real receipts only", async () => {
  const db = new DatabaseSync(":memory:");
  db.exec("CREATE TABLE kv_json (key TEXT PRIMARY KEY, value TEXT NOT NULL, updated_at INTEGER)");
  const env = {STATS_DB:{prepare(sql){const s=db.prepare(sql);return {bind:(...p)=>({
    run:()=>s.run(...p),all:()=>({results:s.all(...p)})
  })}}}};
  const url = "https://nai-world.pages.dev/api/feedback-funnel";
  const send = (deviceId, stages, survey="interview") => onRequestPost({env,request:new Request(url,{
    method:"POST",body:JSON.stringify({deviceId, survey, stages})
  })});
  const id = "d_tester01";
  assert.equal((await send(id,["submitted"])).status,400);
  assert.equal((await send(id,["shown"],"invalid")).status,400);
  assert.equal((await send("bad",["shown"])).status,400);
  const read = () => readFunnels(env.STATS_DB, new Request(url));
  for(const kind of ["interview","rework","trial","invite","comparison"]) {
    assert.equal((await send(id,["shown"],kind)).status,410);
  }
  assert.equal(db.prepare("SELECT count(*) n FROM kv_json").get().n,0);
  const add = db.prepare("INSERT INTO kv_json VALUES (?,?,1)");
  add.run("funnel_v1:prod:interview:"+id,'{"eligible":1,"shown":1,"clicked":1,"started":1,"completed":1}');
  add.run("funnel_v1:prod:interview:d_tester02",'{"started":1,"completed":1}');
  add.run("funnel_v1:prod:interview:d_tester03",'{"eligible":1,"shown":1}');
  add.run("funnel_v1:prod:rework:"+id,'{"eligible":1,"shown":1,"clicked":1,"started":1,"completed":1}');
  assert.equal((await read()).interview.saved,0);
  for(const who of [id,"d_tester02","d_history1"]) db.prepare("INSERT INTO kv_json VALUES (?, '{}', ?)").run("player_interview_v1:prod:"+who,Date.now());
  const {interview,rework}=await read();
  assert.deepEqual({...interview},{eligible:2,shown:2,clicked:1,started:1,completed:1,saved:1,direct:1,directSaved:1});
  assert.equal(rework.saved,0);
  assert.equal((await readFunnels(env.STATS_DB,new Request("https://preview.nai-world.pages.dev"))).rework.shown,0);
  db.close();
});

test("permanent and V5 entry exposure stays scoped and deduplicated", async () => {
  const db = new DatabaseSync(":memory:");
  db.exec("CREATE TABLE kv_json (key TEXT PRIMARY KEY, value TEXT NOT NULL, updated_at INTEGER)");
  const env = {STATS_DB:{prepare(sql){const s=db.prepare(sql);return {bind:(...p)=>({
    run:()=>s.run(...p),all:()=>({results:s.all(...p)})
  })}}}};
  const url = "https://preview.nai-world.pages.dev/api/feedback-funnel";
  for (const survey of ["source","device","lag_v5","laugh_v5"]) {
    for (const stages of [["shown","clicked"],["shown"]]) {
      const request = new Request(url,{method:"POST",body:JSON.stringify({deviceId:"d_tester01",survey,stages})});
      assert.equal((await onRequestPost({env,request})).status,200);
    }
  }
  const counts = await readFunnels(env.STATS_DB,new Request(url));
  for(const kind of ["source","device","lag_v5","laugh_v5"]) {
    assert.equal(counts[kind].shown,1);
    assert.equal(counts[kind].clicked,1);
    assert.equal(counts[kind].completed,0);
  }
  assert.equal((await readFunnels(env.STATS_DB,new Request("https://nai-world.pages.dev"))).invite.shown,0);
  db.close();
});

test("V5 polls accept one choice each, isolate environments and keep the first answer", async t => {
  const { onRequestPost: answer, readV5Surveys } = await import("../functions/api/v5-survey.js");
  const db = new DatabaseSync(":memory:");
  t.after(() => db.close());
  db.exec("CREATE TABLE kv_json (key TEXT PRIMARY KEY, value TEXT NOT NULL, updated_at INTEGER)");
  const env = { STATS_DB: { prepare(sql) {
    const stmt = db.prepare(sql);
    return { bind: (...args) => ({
      run: () => ({ meta: stmt.run(...args) }), first: () => stmt.get(...args),
      all: () => ({ results: stmt.all(...args) }),
    }) };
  } } };
  const prod = "https://nai-world.pages.dev/api/v5-survey";
  const preview = "https://preview-v5.nai-world.pages.dev/api/v5-survey";
  const send = (data, url = prod) => answer({ env, request: new Request(url, {
    method: "POST", body: JSON.stringify({ deviceId: "d_tester01", survey: "lag_v5", choice: "severe", ...data }),
  }) });
  for (const bad of [{ deviceId: "bad" }, { survey: "interview" }, { choice: "all" },
    { detail: "voice" }, { choice: "smooth", detail: "switch" },
    { survey: "laugh_v5", choice: "less", detail: "voice" }, { choice: "__proto__" }, { choice: ["severe"] }]) {
    assert.equal((await send(bad)).status, 400);
  }
  const [a,b] = await Promise.all([send({ detail: "switch", note: "<>" + "猫".repeat(155) }), send({ choice: "smooth" })]);
  for (const res of [a,b]) assert.deepEqual(await res.json(), { choice: "severe" });
  assert.equal((await send({ survey: "laugh_v5", choice: "all" })).status, 200);
  await send({ choice: "smooth" }, preview);
  const { lag_v5: lag, laugh_v5: laugh } = await readV5Surveys(env.STATS_DB, new Request(prod));
  assert.equal(lag.total, 1);
  assert.deepEqual(lag.counts, { severe: 1 });
  assert.deepEqual(lag.details, { switch: 1 });
  assert.equal(lag.notes[0].note, "猫".repeat(150));
  assert.deepEqual(laugh, { total: 1, counts: { all: 1 }, details: {}, notes: [] });
  const isolated = await readV5Surveys(env.STATS_DB, new Request(preview));
  assert.deepEqual(isolated.lag_v5.counts, { smooth: 1 });
  assert.equal(isolated.laugh_v5.total, 0);
});
