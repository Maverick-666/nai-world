import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import { onRequestPost as player } from "../functions/api/beta.js";
import { onRequestGet as overview, onRequestPost as manage } from "../functions/api/admin.js";
import { onRequestGet as leaderboard, onRequestPost as join } from "../functions/api/leaderboard.js";
import { onRequestPost as visit } from "../functions/api/visit.js";

function fixture(t, records = []) {
  const db = new DatabaseSync(":memory:");
  t.after(() => db.close());
  db.exec(readFileSync(new URL("../migrations/0001_init.sql", import.meta.url), "utf8"));
  const insert = db.prepare("INSERT INTO kv_json(key,value,updated_at) VALUES(?,?,1)");
  records.forEach((row,i) => insert.run("desk_beta_1:prod:d_sample"+(i+1), JSON.stringify(row)));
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

test("closed trial blocks invitations, submissions and grants without changing history", async t => {
  const rows = [{status:"invited"}, {status:"active",tried:1,feedback:{idea:"test"}}];
  const api = fixture(t,rows);
  assert.equal((await api(manage,"beta_grant",1,{},false)).status,401);
  for (const action of ["apply","accept","try","feedback","beta_restore"]) {
    assert.equal((await api(player,action)).error,"beta_closed");
  }
  for (const action of ["beta_invite","beta_grant","beta_award","beta_revoke"]) {
    assert.equal((await api(manage,action,2)).status,410);
  }
  assert.equal((await api(player,"status")).status,"closed");
  const {entries} = await api(overview);
  assert.equal(entries.length,2);
  assert.equal(entries.find(x=>x.deviceId==="d_sample2").feedback.idea,"test");
});

test("four existing founders keep their titles on the board across renames, isolated from preview", async t => {
  const api = fixture(t,Array(4).fill({status:"active",tried:1,awardedAt:2}));
  for(let i=1;i<=4;i++) assert.equal((await api(player,"status",i)).founder,true);
  assert.equal((await api(player,"status",1,{},false,true)).founder,false);
  for(const name of ["奶蛙","奶猫"]){
    const r=await api(join,"submit",1,{name,unlockedStates:3});
    assert.equal(r.entries[0].founder,true);
    assert.ok(!JSON.stringify(r.entries).includes("d_sample"));
  }
  assert.equal((await api(leaderboard)).entries[0].founder,true);
});

test("author can withdraw and restore an existing title within four seats", async t => {
  const api = fixture(t,[...Array(4).fill({status:"active",awardedAt:2,feedback:{idea:"test"}}),
    {status:"active",approvedAt:1,awardRevokedAt:2},
    {status:"active",approvedAt:3,feedback:{idea:"compensation"}}]);
  assert.equal((await api(manage,"beta_compensate",6)).compensated,true);
  assert.equal((await api(manage,"beta_restore",5)).status,409);
  assert.equal((await api(manage,"beta_unaward",1,{},false)).status,401);
  assert.equal((await api(manage,"beta_unaward")).founder,false);
  assert.equal((await api(player,"status")).submitted,true);
  assert.equal((await api(manage,"beta_award",6)).status,410);
  assert.equal((await api(manage,"beta_restore")).founder,true);
  assert.equal((await api(manage,"beta_restore",5)).status,409);
});

test("catalog and leaderboard limits stay consistent",async()=>{
  const { SPECIES_CATALOG } = await import("../js/community.js");
  const { SPECIES_IDS, MAX_TOTAL_STATES } = await import("../functions/api/_shared.js");
  assert.deepEqual(SPECIES_CATALOG.map(s=>s.id),SPECIES_IDS);
  assert.equal(SPECIES_CATALOG.reduce((sum,s)=>sum+s.states.length,0),MAX_TOTAL_STATES);
});
