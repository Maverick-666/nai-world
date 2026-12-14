import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { canInvite, isFirstVisit } from "../js/feedback.js";
import { onRequestPost, readFunnels } from "../functions/api/feedback-funnel.js";

test("first session includes reloads but not a new session", () => {
  const session = new Map();
  const storage = {getItem:k=>session.get(k),setItem:(k,v)=>session.set(k,v)};
  assert.equal(isFirstVisit(false, storage), true);
  assert.equal(isFirstVisit(true, storage), true);
  session.clear();
  assert.equal(isFirstVisit(true, storage), false);
});

test("play time, return and five interacted species independently qualify with a cooldown and cap", () => {
  const now = Date.now();
  const ready = x => canInvite({ first: true, played: 0, species: [], count: 0, ...x }, now);
  assert.equal(ready({ played: 299 }), false);
  assert.equal(ready({ played: 300 }), true);
  assert.equal(ready({ first: false }), true);
  assert.equal(ready({ species: ["a","b","c","d","e"] }), true);
  assert.equal(ready({ count: 1, first: false, last: now-72*3600000+1 }), false);
  assert.equal(ready({ count: 1, first: false, last: now-72*3600000 }), true);
  assert.equal(ready({ count: 2, played: 400 }), false);
  assert.equal(ready({ submitted: true, first: false }), false);
});

test("funnel deduplicates reordered stages, separates organic starts and counts real receipts only", async () => {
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
  await send(id,["eligible","shown","clicked","started","completed"]);
  await send(id,["shown"]);
  await send("d_tester02",["started","completed"]);
  await send("d_tester03",["eligible","shown"]);
  await send(id,["eligible","shown","clicked","started","completed"],"rework");
  assert.equal((await read()).interview.saved,0);
  for(const who of [id,"d_tester02","d_history1"]) db.prepare("INSERT INTO kv_json VALUES (?, '{}', ?)").run("player_interview_v1:prod:"+who,Date.now());
  const {interview,rework}=await read();
  assert.deepEqual({...interview},{eligible:2,shown:2,clicked:1,started:1,completed:1,saved:1,direct:1,directSaved:1});
  assert.equal(rework.saved,0);
  assert.equal((await readFunnels(env.STATS_DB,new Request("https://preview.nai-world.pages.dev"))).rework.shown,0);
  db.close();
});

test("entry exposure is scoped and deduplicated, with invitation and trial kept separate", async () => {
  const db = new DatabaseSync(":memory:");
  db.exec("CREATE TABLE kv_json (key TEXT PRIMARY KEY, value TEXT NOT NULL, updated_at INTEGER)");
  const env = {STATS_DB:{prepare(sql){const s=db.prepare(sql);return {bind:(...p)=>({
    run:()=>s.run(...p),all:()=>({results:s.all(...p)})
  })}}}};
  const url = "https://preview.nai-world.pages.dev/api/feedback-funnel";
  for (const survey of ["source","device","trial","invite","comparison"]) {
    for (const stages of [["shown","clicked"],["shown"]]) {
      const request = new Request(url,{method:"POST",body:JSON.stringify({deviceId:"d_tester01",survey,stages})});
      assert.equal((await onRequestPost({env,request})).status,200);
    }
  }
  const counts = await readFunnels(env.STATS_DB,new Request(url));
  for(const kind of ["source","device","trial","invite","comparison"]) {
    assert.equal(counts[kind].shown,1);
    assert.equal(counts[kind].clicked,1);
    assert.equal(counts[kind].completed,0);
  }
  assert.equal((await readFunnels(env.STATS_DB,new Request("https://nai-world.pages.dev"))).invite.shown,0);
  db.close();
});
