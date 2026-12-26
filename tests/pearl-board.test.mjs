import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import { gameRanks, pearlScore } from "../js/gameRanks.js";
import { getPlayerRank, onRequestPost, onRequestGet } from "../functions/api/leaderboard.js";

function fixture(t) {
  const db = new DatabaseSync(":memory:");
  t.after(() => db.close());
  db.exec(readFileSync(new URL("../migrations/0001_init.sql", import.meta.url), "utf8"));
  const env = { STATS_DB: { prepare(sql) {
    const stmt = db.prepare(sql);
    return {bind: (...args) => ({
      run: async () => ({meta: {changes:stmt.run(...args).changes}}),
      first: async () => stmt.get(...args),
      all: async () => ({results:stmt.all(...args)}),
    })};
  }}};
  const url = "https://nai-world.pages.dev/api/leaderboard";
  const submit = async body => {
    const request = new Request(url,{method:"POST",body:JSON.stringify({name:"奶蛋",...body})});
    const res = await onRequestPost({request,env});
    assert.equal(res.status,200);
    return res.json();
  };
  return {db,env,submit,url};
}

test("接珠只保留个人最佳，独立并列，旧客户端更新不覆盖新字段和总榜达成时间",async t=>{
  const {submit,env,url} = fixture(t);
  const deviceId = "d_player1";
  const first = await submit({deviceId,unlockedStates:20,snakeBestScore:3});
  assert.equal(first.me.pearlBestScore,0);
  const results = await Promise.all([submit({deviceId,pearlBestScore:25}),submit({deviceId,pearlBestScore:10}),
    submit({deviceId:"d_player2",pearlBestScore:25,snakeBestScore:48}),submit({deviceId:"d_player3",pearlBestScore:17})]);
  assert(results.every(r=>r.ok));
  const old = await submit({deviceId,name:"改名奶蛋"});
  assert.equal(old.me.pearlBestScore,25);
  assert.equal(old.me.achievedAt,first.me.achievedAt);
  assert.equal((await submit({deviceId,name:"改名奶蛋",pearlBestScore:12})).unchanged,true);
  const board = await (await onRequestGet({request:new Request(url+"?deviceId="+deviceId),env})).json();
  assert.equal(board.me.rank,1);
  assert(!JSON.stringify(board).includes(deviceId));
  assert.deepEqual(gameRanks(board.entries,"pearlBestScore").map(r=>[r.rank,r.tied,r.pearlBestScore]),
                   [[1,true,25],[1,true,25],[3,false,17]]);
  assert.deepEqual(gameRanks(board.entries,"snakeBestScore").map(r=>r.snakeBestScore),[48,3]);
  for (const score of [0,-1,NaN,Infinity,1.5,10000,"7",true]) assert.equal(pearlScore(score),0);
});

test("总榜已满时保留小游戏榜首，不授予总榜权益",async t=>{
  const {db,env,submit} = fixture(t);
  const full = Array.from({length:200},(_,i)=>({deviceId:"d_full"+i,name:"奶鸡",unlockedStates:12}));
  db.prepare("INSERT INTO kv_json(key,value,updated_at) VALUES(?,?,1)").run("dex_leaderboard_v1",JSON.stringify(full));
  const deviceId = "d_newbie";
  await submit({deviceId,pearlBestScore:40});
  const result = await submit({deviceId:"d_newbie2",snakeBestScore:7});
  assert.equal(result.entries.length,200);
  assert.equal(result.me,null);
  assert.equal(result.gameEntries.length,2);
  assert.equal(gameRanks(result.gameEntries,"pearlBestScore")[0].pearlBestScore,40);
  assert.equal(await getPlayerRank(env,deviceId),null);
});

test("旧个人最佳自愿登记，断网或上一笔提交未结束时新纪录仍能补发",async t=>{
  const {submit} = fixture(t);
  const data = new Map([["nai:octopus:best:v1","32"],["nai_world_device_id_v1","d_sample1"]]);
  globalThis.window = {location:{hostname:"nai-world.pages.dev",protocol:"https:"}};
  Object.defineProperty(globalThis,"localStorage",{configurable:true,value:{
    getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,String(v)),
  }});
  const {CommunityStore} = await import("../js/community.js");
  const store = new CommunityStore();
  t.after(()=>clearTimeout(store._lbSyncTimer));
  assert.equal(store.recordPearlScore(2),32);
  assert.equal(store.hasPendingLeaderboardSync(),false);
  globalThis.fetch = async()=>{throw Error("offline")};
  assert.equal((await store.submitLeaderboard("奶蛋")).ok,false);
  assert(store.hasPendingLeaderboardSync());
  globalThis.fetch = async(_,init)=>Response.json(await submit(JSON.parse(init.body)));
  const pending=store.flushLeaderboardSync();
  store.recordPearlScore(37);
  await pending;
  assert(store.hasPendingLeaderboardSync());
  await store.syncAndFetchLeaderboard();
  assert.equal(store.boardRows("pearl")[0].pearlBestScore,37);
  assert.equal(store.hasPendingLeaderboardSync(),false);
  assert.equal(new CommunityStore().getPearlBestScore(),37);
});
