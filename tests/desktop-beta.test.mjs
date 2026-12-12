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

test("invites reserve six seats, applications four, declines and revocations release seats", async t => {
  const api=fixture(t);
  assert.equal((await api(manage,"beta_grant",1,{},false)).status,401);
  assert.equal((await api(player,"beta_grant")).status,409);
  for(let i=0;i<6;i++) assert.equal((await api(manage,"beta_invite",i)).status,"invited");
  assert.equal((await api(manage,"beta_invite",6)).status,409);
  assert.equal((await api(player,"decline",0)).status,"declined");
  assert.equal((await api(manage,"beta_invite",6)).status,"invited");
  assert.equal((await api(player,"accept",6)).status,"active");
  assert.equal((await api(player,"accept",6)).status,409);
  assert.equal((await api(player,"apply",7,{device:"tablet",willing:false})).status,409);
  for(let i=7;i<12;i++){
    assert.equal((await api(player,"apply",i,{device:"tablet",willing:true})).status,"applied");
    assert.equal((await api(manage,"beta_grant",i)).status,i===11?409:"active");
  }
  assert.equal((await api(manage,"beta_grant",12)).status,409);
  assert.equal((await api(manage,"beta_revoke",6)).status,"revoked");
  assert.equal((await api(manage,"beta_grant",12)).status,"active");
  assert.equal((await api(player,"try",6)).status,409);
  assert.equal((await api(player,"status",12,{},false,true)).status,"none");
});

test("feedback needs a trial and manual approval, founder survives revocation and rename", async t=>{
  const api=fixture(t);
  const data={layout:"new",switching:"easier",space:"some",issue:"yes",problem:"挡住了工具",idea:"放左边"};
  await api(manage,"beta_grant");
  assert.equal((await api(player,"feedback",1,data)).status,409);
  await api(player,"try");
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

test("shortlist deduplicates, excludes private notes, phone-only and declined players, and respects remaining seats", () => {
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
  assert.equal(recommend(state,data).length,5);
  for(let i=0;i<9;i++) data.entries.push({deviceId:"d_sample"+i,status:"active",source:"manual"});
  assert.deepEqual(recommend(state,data),[]);
});
