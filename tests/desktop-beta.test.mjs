import { recommend } from "../js/admin-beta.js";
import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import { onRequestPost as player } from "../functions/api/beta.js";
import { onRequestGet as overview, onRequestPost as manage } from "../functions/api/admin.js";
import { onRequestGet as leaderboard, onRequestPost as join } from "../functions/api/leaderboard.js";
import { onRequestPost as visit } from "../functions/api/visit.js";

function fixture(t) {
  const db = new DatabaseSync(":memory:");
  t.after(() => db.close());
  db.exec(readFileSync(new URL("../migrations/0001_init.sql", import.meta.url), "utf8"));
  const env = { ADMIN_PASSWORD: "test-only", STATS_DB: { prepare(sql) {
    const stmt = db.prepare(sql);
    return { bind: (...args) => ({
      run: async () => stmt.run(...args), first: async () => stmt.get(...args),
      all: async () => ({results: stmt.all(...args)}),
    }) };
  } } };
  return async (handler, action, id = 1, data = {}, admin = true, preview = false) => {
    const request = new Request("https://" + (preview ? "preview." : "") + "nai-world.pages.dev/api/admin?beta", {
      method: action ? "POST" : "GET",
      headers: admin ? { "X-Admin-Password": env.ADMIN_PASSWORD } : {},
      body: action ? JSON.stringify({deviceId: "d_sample" + id, action, ...data}) : undefined,
    });
    const res = await handler({request,env});
    return { status: res.status, ...await res.json() };
  };
}

test("device opens start separately, preserving visit totals and admin access", async t => {
  const api = fixture(t);
  assert.equal((await api(overview,null,1,{},false)).status,401);
  for (let i=0;i<2;i++) assert.equal((await api(visit,"open")).visits,i+1);
  await api(visit,"open",1,{},false,true);
  const stats = await api(overview);
  assert.equal(stats.opens.d_sample1[0],2);
  assert.ok(stats.opens.d_sample1[1]>0);
});

test("trial and invitations stay open, only first ten approvals earn titles", async t => {
  const api=fixture(t);
  assert.equal((await api(manage,"beta_grant",1,{},false)).status,401);
  assert.equal((await api(player,"beta_award")).status,409);
  assert.equal((await api(player,"try",1,{device:"mobile"})).status,400);
  const data={layout:"both",switching:"same",space:"tighter",issue:"no",idea:"左右都可以"};
  for(let i=0;i<13;i++){
    if(i<11) assert.equal((await api(manage,"beta_invite",i)).status,"invited");
    assert.equal((await api(player,"try",i,{device:"tablet"})).tried,true);
    assert.equal((await api(player,"feedback",i,{...data,idea:"  "})).status,400);
    assert.equal((await api(player,"feedback",i,data)).submitted,true);
  }
  const passed=await Promise.all(Array.from({length:12},(_,i)=>api(manage,"beta_award",12-i)));
  assert.equal(passed.filter(r=>r.founder).length,10);
  assert.equal(passed.every(r=>r.approved),true);
  await api(manage,"beta_revoke",12);
  assert.equal((await api(player,"try",12,{device:"desktop"})).status,409);
  assert.equal((await api(manage,"beta_award",0)).founder,false);
  assert.equal((await api(manage,"beta_award",0)).status,409);
  assert.equal((await api(player,"status",12,{},false,true)).status,"none");
  assert.equal((await api(manage,"beta_invite",15)).status,"invited");
  await api(player,"try",15,{device:"desktop"});
  assert.equal((await api(player,"feedback",15,data)).submitted,true);
});

test("feedback needs a trial and manual approval, founder survives revocation and rename", async t=>{
  const api=fixture(t);
  const data={layout:"new",switching:"easier",space:"some",issue:"yes",problem:"挡住了工具",idea:"放左边"};
  await api(manage,"beta_grant");
  assert.equal((await api(player,"feedback",1,data)).status,409);
  await api(player,"try",1,{device:"desktop"});
  assert.equal((await api(player,"feedback",1,{...data,problem:"  "})).status,400);
  assert.equal((await api(manage,"beta_award")).status,409);
  const receipt=await api(player,"feedback",1,data);
  assert.equal(receipt.founder,false);
  assert.equal(receipt.submitted,true);
  assert.equal((await api(player,"feedback",1,data)).status,409);
  assert.deepEqual((await api(overview)).entries[0].feedback,data);
  assert.equal((await api(manage,"beta_award")).founder,true);
  assert.equal((await api(manage,"beta_award")).status,409);
  await api(manage,"beta_revoke");
  assert.equal((await api(player,"status")).founder,true);
  for(const name of ["奶蛙","奶猫"]){
    const r=await api(join,"submit",1,{name,unlockedStates:3});
    assert.equal(r.entries[0].founder,true);
    assert.ok(!JSON.stringify(r.entries).includes("d_sample"));
  }
  assert.equal((await api(leaderboard)).entries[0].founder,true);
});

test("shortlist deduplicates, excludes private notes, phone-only and declined players, and refreshes each batch", () => {
  const state = {
    leaderboard: Array.from({length:7}, (_,i) => ({deviceId:"d_rank00"+i,rank:i+1,unlockedStates:99-i})),
    playerInterview: {notes:[{deviceId:"d_writer1",frictionNote:"工具按钮太小不好按"}]},
    comments: ["d_rank002","d_private","d_writer2","d_writer3"].map(deviceId => ({
      deviceId,private:deviceId==="d_private",text:"希望能改进工具栏遮挡的问题",
    })),
  };
  const data = {
    entries:[{deviceId:"d_rank001",status:"declined"}],
    devices:{d_rank000:"mobile"},firstSeen:{d_private:100,d_rank002:100},opens:{d_writer1:[3,100],d_writer2:[1,100]},
  };
  assert.deepEqual(recommend(state,data).map(r=>r.deviceId),
    ["d_rank002","d_rank003","d_rank004","d_rank005","d_writer1","d_writer2"]);
  data.entries.push({deviceId:"d_rank002",status:"invited",source:"invite",group:"rank"});
  assert.equal(recommend(state,data).length,6);
  for(let i=0;i<9;i++) data.entries.push({deviceId:"d_sample"+i,status:"active",source:"manual"});
  assert.equal(recommend(state,data).length,6);
});

test("only the author can withdraw a founder title, leaving trial and feedback intact and freeing a seat", async t => {
  const api = fixture(t);
  const data = { layout:"new", switching:"same", space:"roomier", issue:"no", problem:"", idea:"继续打磨" };
  for (let i=1; i<=11; i++) {
    await api(player,"try",i,{device:"desktop"});
    await api(player,"feedback",i,data);
    if (i<=10) await api(manage,"beta_award",i);
  }
  await api(join,"submit",1,{name:"测试号",unlockedStates:3});
  assert.equal((await api(manage,"beta_unaward",1,{},false)).status,401);
  assert.equal((await api(player,"beta_unaward")).status,409);
  assert.equal((await api(manage,"beta_unaward",1,{},true,true)).status,409);
  const result = await api(manage,"beta_unaward");
  assert.equal(result.founder,false);
  assert.equal(result.status,"active");
  assert.equal(result.approved,true);
  assert.equal((await api(leaderboard)).entries[0].founder,undefined);
  assert.deepEqual((await api(overview)).entries.find(r=>r.deviceId==="d_sample1").feedback,data);
  assert.equal((await api(manage,"beta_unaward")).status,409);
  assert.equal((await api(manage,"beta_award",11)).founder,true);
  assert.equal((await api(manage,"beta_restore",1)).status,409);
  await api(manage,"beta_unaward",11);
  assert.equal((await api(manage,"beta_restore",1)).founder,true);
});

test("postponing is distinct from declining and declined browsers can still try", async t => {
  const html = readFileSync(new URL("../index.html",import.meta.url),"utf8");
  assert.ok(html.includes('data-beta="later">稍后再说'));
  assert.ok(html.includes('data-beta="decline">暂不参加'));
  const api=fixture(t);
  await api(manage,"beta_invite");
  assert.equal((await api(player,"status")).status,"invited");
  assert.equal((await api(player,"decline")).status,"declined");
  assert.equal((await api(player,"try",1,{device:"desktop"})).tried,true);
});

test("catalog and leaderboard limits stay consistent",async()=>{
  const { SPECIES_CATALOG } = await import("../js/community.js");
  const { SPECIES_IDS, MAX_TOTAL_STATES } = await import("../functions/api/_shared.js");
  assert.deepEqual(SPECIES_CATALOG.map(s=>s.id),SPECIES_IDS);
  assert.equal(SPECIES_CATALOG.reduce((sum,s)=>sum+s.states.length,0),MAX_TOTAL_STATES);
});
