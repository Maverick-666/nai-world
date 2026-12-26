import {test} from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {readFileSync} from "node:fs";
import {APP_VERSION} from "../js/release.js";
import {createLoadMetrics,createFrameSampler,observeAudio} from "../js/loadMetrics.js";
import {onRequestPost} from "../functions/api/performance.js";
import {onRequestGet} from "../functions/api/admin.js";

test("enter includes startup, feedback is once per ready scene, retry and interruptions stay separate",()=>{
  let now = 3000;
  const log = [];
  const m = createLoadMetrics((...args)=>log.push(args),()=>now);
  m.begin("cat","enter",0);
  now = 10000;
  m.ready(); m.ready();
  now += 30000;
  m.feedback(); m.feedback();
  m.begin("mouse","switch");
  m.begin("dog","switch");
  m.stop("error"); m.stop("error");
  m.begin("dog","retry");
  now += 30000; m.slow(); m.slow();
  now += 30000;
  m.ready();
  m.stop("interrupted");
  m.feedback();
  m.begin("fox","switch"); m.ready();
  m.begin("fox","enter"); m.ready();
  assert.deepEqual(log,[
    ["module","cat","lt10"],["scene","cat","lt10"],["enter","cat","lt30"],
    ["feedback","cat","lt60"],["switch","mouse","interrupted"],["switch","dog","error"],
    ["retry","dog","waiting"],["retry","dog","ge60"],["switch","fox","lt3"]
  ]);
});

test("admin only, bounded dimensions, Shanghai seven-day window and separate preview counters",async t=>{
  const db = new DatabaseSync(":memory:");
  t.after(()=>db.close());
  db.exec(readFileSync(new URL("../migrations/0001_init.sql",import.meta.url),"utf8"));
  const env={ADMIN_PASSWORD:"test-password",STATS_DB:{prepare(sql){
    const stmt=db.prepare(sql);
    return {bind:(...args)=>({first:()=>stmt.get(...args),all:()=>({results:stmt.all(...args)})})};
  }}};
  const host="https://nai-world.pages.dev/api/";
  const event={version:APP_VERSION,device:"mobile",species:"cat",phase:"switch",bucket:"lt3"};
  const send=(overrides={},url=host)=>onRequestPost({env,request:new Request(url+"performance",{
    method:"POST",body:JSON.stringify({...event,...overrides})
  })});
  const read=(password=env.ADMIN_PASSWORD)=>onRequestGet({env,request:new Request(host+"admin?performance",{
    headers:{"X-Admin-Password":password}
  })});
  const start=Date.parse("2026-12-31T23:59:59+08:00");
  t.mock.timers.enable({apis:["Date"],now:start});
  assert.equal((await read("wrong")).status,401);
  for(const bad of [{version:"bad"},{species:"foo"},{device:"iPhone"},{phase:"other"},{bucket:"-5"},{phase:"feedback",bucket:"error"}]){
    assert.equal((await send(bad)).status,400);
  }
  for (const [phase,bucket] of [["frame","lt3"],["audio","frequent"],["frame","timeout"],["switch","fast"]]) {
    assert.equal((await send({phase,bucket})).status,400);
  }
  for (const [phase,bucket,species] of [["frame","frequent","yard"],["audio","fast","cat"],["frame","smooth","race"]]) {
    assert.equal((await send({phase,bucket,species})).status,200);
  }
  assert.equal((await read().then(r=>r.json())).rows.length,3);
  assert.equal((await send({phase:"crabLoad",bucket:"beachSlow"})).status,400);
  for (const bucket of ["pageSlow","pageError","beachSlow","beachError","classic"]) {
    assert.equal((await send({species:"crab",phase:"crabLoad",bucket})).status,200);
  }
  db.exec("DELETE FROM counters");
  assert.equal((await send()).status,200);
  await send({},"https://preview-v511.nai-world.pages.dev/api/");
  t.mock.timers.setTime(start+1000);
  await send({deviceId:"not-stored"});
  assert.deepEqual((await (await read()).json()).rows,[{...event,n:2}]);
  assert.equal(db.prepare("SELECT count(*) n FROM counters WHERE key LIKE '%not-stored%'").get().n,0);
  t.mock.timers.setTime(start+1000+6*86400000);
  assert.deepEqual((await (await read()).json()).rows,[{...event,n:1}]);
});

test("frame sampling excludes interruptions and separates the yard from the room",()=>{
  const log=[], sample=createFrameSampler((...args)=>log.push(args));
  sample("cat",0);sample("cat",1200);sample(null);
  for(let i=0;i<=200;i++)sample("cat",9000+i*50);
  for(let i=0;i<=50;i++)sample("yard",20000+i*100);
  sample("cat",26000);sample("cat",32000);
  assert.deepEqual(log,[["frame","cat","smooth"],["frame","yard","frequent"]]);
});

test("audio reports once and ignores a background or closed context",t=>{
  t.mock.timers.enable({apis:["setTimeout"]});
  globalThis.document=new EventTarget();
  t.after(()=>delete globalThis.document);
  const log=[];
  for (const state of ["running","closed","hidden","suspended"]) {
    const ctx=new EventTarget();
    ctx.state="suspended";
    observeAudio(ctx,performance.now(),b=>log.push(b));
    if(state==="hidden"){
      document.hidden=true; document.dispatchEvent(new Event("visibilitychange"));document.hidden=false;
    }
    ctx.state=state;
    ctx.dispatchEvent(new Event("statechange"));
    t.mock.timers.tick(3001);
  }
  assert.deepEqual(log,["fast","timeout"]);
});
