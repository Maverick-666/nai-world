import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import { onRequestPost, readActivity } from "../functions/api/activity.js";

function setup(t) {
  const db = new DatabaseSync(":memory:");
  t.after(() => db.close());
  db.exec(readFileSync(new URL("../migrations/0001_init.sql",import.meta.url),"utf8"));
  const env = {STATS_DB:{prepare(sql){const stmt=db.prepare(sql);return {bind:(...args)=>({
    run:()=>stmt.run(...args),all:()=>({results:stmt.all(...args)})
  })}}}};
  const req=(body,preview)=>new Request("https://"+(preview?"preview.":"")+"nai-world.pages.dev/api/activity",{
    method:"POST",body:JSON.stringify(body)
  });
  const start = Date.parse("2026-12-31T00:00:00+08:00");
  t.mock.timers.enable({apis:["Date"],now:start});
  const day=n=>t.mock.timers.setTime(start+n*86400000);
  const send=async (id,kind,preview=false)=>onRequestPost({env,request:req({deviceId:"d_tester"+id,kind},preview)});
  const read=preview=>readActivity(env.STATS_DB,req({},preview));
  const register=(id,n)=>db.prepare("INSERT INTO players VALUES ('prod',?,?)").run("d_tester"+id,start+n*86400000);
  return {day,send,read,register};
}

test("Shanghai midnight, late opens, multiple tabs and scope isolation", async t=>{
  const {day,send,read,register}=setup(t);
  assert.equal((await send(1,"idle")).status,400);
  assert.equal((await send("!","open")).status,400);
  register(1,0);
  day(0.999);
  for(const kind of ["scene","open","game","scene"]) assert.equal((await send(1,kind)).status,200);
  await send(2,"game",true);
  day(1);
  await send(1,"open");
  const rows=await read();
  assert.equal(rows[0].date,"2027-01-01");
  assert.equal(rows[0].played,0);
  assert.equal(rows[1].opened,1);
  assert.equal(rows[1].scene,1);
  assert.equal(rows[1].game,0);
  assert.equal(rows[1].fresh,1);
  assert.equal(rows[1].d1,null);
  assert.equal((await read(true))[0].game,1);
  assert.ok(!JSON.stringify(rows).includes("d_tester"));
});

test("fixed active cohort, exact D1/3/7, distinct 72h, open-only and unfinished windows",async t=>{
  const {day,send,read,register}=setup(t);
  for(let i=1;i<=4;i++) {
    register(i,i===1?0:-4);
    await send(i,i===4?"open":"game");
  }
  day(1);
  await send(1,"quest"); await send(2,"open"); await send(4,"scene");
  day(2); await send(3,"scene");
  day(3); await send(1,"scene");
  assert.equal((await read()).at(-1).within3,null);
  day(7); await send(2,"game");
  assert.equal((await read()).at(-1).d7,null);
  day(8);
  const rows=await read();
  const base=rows.find(r=>r.date==="2026-12-31");
  assert.equal(base.played,3);
  assert.equal(base.returning,3);
  assert.equal(base.d1,1);
  assert.equal(base.d3,1);
  assert.equal(base.d7,1);
  assert.equal(base.within3,2);
  assert.equal(base.openOnly3,1);
  assert.equal(base.newGroup.within3,1);
  assert.equal(base.oldGroup.within3,1);
  assert.equal(rows.find(r=>r.date==="2027-01-01").d1,0);
  day(40);
  assert.deepEqual(await read(),[]);
});

test("client excludes idle, empty and cancelled gestures, recognizes repeated play and resets after midnight", async t=>{
  const {setupActivity} = await import("../js/activity.js");
  const sent = [];
  t.mock.timers.enable({apis:["Date"],now:Date.parse("2026-12-14T23:59:59+08:00")});
  const doc = new EventTarget();
  const win = new EventTarget();
  Object.assign(globalThis,{location:{hostname:"preview.nai-world.pages.dev"},document:doc,window:win});
  t.after(()=>{delete globalThis.location;delete globalThis.document;delete globalThis.window;});
  t.mock.method(globalThis,"fetch",async (_,opts)=>{sent.push(JSON.parse(opts.body).kind);return {ok:true};});
  const activity=setupActivity("d_tester1");
  activity.state("lamp","light");
  activity.nextFrame();
  activity.input();
  activity.state("lamp","light");
  activity.input();
  activity.reset();
  activity.state("lamp","pet");
  assert.deepEqual(sent,["open"]);
  activity.nextFrame();
  activity.nextFrame();
  activity.input();
  activity.state("lamp","light");
  activity.report("game");
  assert.deepEqual(sent,["open","scene"]);
  doc.hidden=true;
  t.mock.timers.tick(1000);
  win.dispatchEvent(new Event("focus"));
  activity.report("game");
  assert.equal(sent.length,2);
  doc.hidden=false;
  doc.dispatchEvent(new Event("visibilitychange"));
  activity.report("game");
  assert.deepEqual(sent,["open","scene","open","game"]);
});

test("activity overview requires the same admin session as the workbench", async t=>{
  const {onRequestGet}=await import("../functions/api/admin.js");
  const request=new Request("https://nai-world.pages.dev/api/admin?activity");
  assert.equal((await onRequestGet({env:{ADMIN_PASSWORD:"test-only"},request})).status,401);
});
