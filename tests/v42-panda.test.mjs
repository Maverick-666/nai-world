import {test} from "node:test";
import assert from "node:assert/strict";
import {PandaScene} from "../js/scenes/pandaScene.js";
import {onRequestPost as observe} from "../functions/api/discovery.js";
import {onRequestPost as post, onRequestGet as get} from "../functions/api/leaderboard.js";

function fixture(w=366,h=274) {
  const input={tool:"primary",isTouch:true,down:false}, events=[];
  let found=false;
  const scene=new PandaScene({playThud(){},playSparkleChime(){}},{
    record:k=>events.push(k), hand:()=>input.tool="primary",
    found:()=>found, unlock(){ found=true; events.push("found"); },
  });
  scene.w=w;
  scene.h=h;
  scene.bg="day";
  scene.images={"01-touch":{naturalWidth:1000},day:{naturalWidth:1586}};
  scene.preloaded=true;
  function run(seconds,visible=true) {
    for(let i=0;i<Math.round(seconds*60);i++) scene.update(1/60,input,w,h,false,visible);
  }
  function tap(x,y,tool="primary",cancel=false) {
    input.tool=tool;
    const point={x:x*w,y:y*h};
    scene.onPointerDown(point,input);
    scene.onPointerUp(cancel,point);
  }
  return {scene,input,run,tap,events};
}

test("foreground idle pauses under overlays and in background, ignores hovering, emits once",()=>{
  const {scene,input,run,tap,events}=fixture();
  run(41);
  tap(.52,.45);
  run(1);
  run(60,false);
  run(33);
  scene.onPointerMove({x:166,y:80},input,366,274,100);
  run(10);
  assert.deepEqual(events,["pet"]);
  run(3);
  run(60);
  assert.deepEqual(events,["pet","found"]);
});

test("cancel, repeated strokes and ordered mixed meals",()=>{
  const {scene,input,run,tap,events}=fixture();
  tap(.31,.28,"tertiary",true);
  run(4);
  assert.equal(scene.state,"idle");
  input.tool="primary"; input.down=true;
  scene.onPointerDown({x:185,y:181},input);
  run(.3);
  scene.onPointerMove({x:135,y:181},input,366,274,100);
  scene.onPointerUp(false,{x:135,y:181});
  input.down=false;
  run(3);
  tap(.52,.65,"secondary");
  run(3);
  tap(.52,.65,"secondary");
  tap(.8,.66,"tertiary");
  tap(.3,.66,"tertiary");
  assert.equal(scene.state,"bamboo");
  assert.equal(scene.food.x,.52);
  assert.deepEqual(scene.meals.map(f=>f.kind),["bamboo","apple","apple"]);
  run(25);
  assert.deepEqual(events,["roll","bamboo","bamboo","apple","apple"]);
  assert.equal(scene.state,"idle");
});

test("panda touch and mouse use the same continuous sleeve for all four gestures",()=>{
  const {scene}=fixture();
  scene.images.keeper={naturalWidth:1000};
  function draw(zone,isTouch) {
    const ops=[];
    const ctx=new Proxy({}, {get:(_,name)=>(...args)=>ops.push([name,...args])});
    scene.press={zone};
    scene.drawCursor(ctx,{x:180,y:27,active:true,down:true,isTouch,tool:zone==="food"?"secondary":"primary"});
    return ops;
  }
  assert.ok(!draw("head",true).some(([op])=>op==="drawImage"));
  scene.images["09-rescue"]={naturalWidth:1500};
  for(const zone of ["head","ear","food","below"]) {
    const touch=draw(zone,true);
    assert.ok(touch.some(([op])=>op==="clip"));
    assert.deepEqual(touch,draw(zone,false));
  }
});

test("holding the hand waits for both halves of the sleeve to load",t=>{
  const {scene,input,run}=fixture();
  t.mock.method(Math,"random",()=>0);
  const point={x:190,y:126};
  const hold=()=>{
    scene.onPointerDown(point,input);
    run(.65);
    scene.onPointerUp(false,point);
  };
  scene.images["08-embrace"]={naturalWidth:1000};
  hold();
  assert.equal(scene.state,"pet");
  scene.images["09-rescue"]={naturalWidth:1500};
  hold();
  assert.equal(scene.state,"hug");
  run(1.6);
  assert.equal(scene.state,"idle");
});

test("placing food during a walk, chewing or a climb never replaces the current target",()=>{
  const {scene,run,tap,events}=fixture();
  tap(.8,.7,"tertiary");
  run(.65);
  tap(.55,.7,"secondary");
  assert.equal(scene.state,"walk");
  assert.equal(scene.food.x,.8);
  run(1);
  assert.equal(scene.state,"apple");
  tap(.32,.24,"tertiary");
  tap(.72,.7,"secondary");
  run(16);
  assert.equal(scene.state,"wait");
  assert.deepEqual(events,["apple","bamboo","climb"]);
  tap(.3,.75);
  run(12);
  assert.deepEqual(events,["apple","bamboo","climb","egg_keeper","bamboo"]);
  assert.equal(scene.state,"idle");
});

for (const [w,h] of [[296,221],[366,274],[590,367],[962,600]]) {
  test("separate tree endings and automatic hand at "+w+"x"+h,()=>{
    const {scene,input,run,tap,events}=fixture(w,h);
    for(const rescue of [true,false]) {
      tap(.32,.24,"tertiary");
      run(4);
      assert.equal(scene.state,"wait");
      assert.equal(input.tool,"primary");
      tap(.3,.75,"primary",true);
      assert.equal(scene.state,"wait");
      if(rescue) tap(.3,.75);
      else for(let i=0;i<3;i++){tap(.35,.32);run(.15);}
      run(5);
      assert.equal(scene.state,"idle");
    }
    assert.deepEqual(events,["climb","egg_keeper","climb","egg_oops"]);
  });
}

test("independent awards are timed, idempotent, scoped and not writable by score submissions", async t=>{
  const store=new Map();
  const env={STATS_KV:{get:async k=>store.get(k)??null, put:async(k,v)=>store.set(k,v)}};
  const send=(handler,payload,prod=false)=>handler({env,request:new Request("https://"+(prod?"":"preview.")+"nai-world.pages.dev/api/test",
    payload?{method:"POST",body:JSON.stringify(payload)}:{})});
  const deviceId="d_pandatest";
  const low={deviceId,name:"一",unlockedStates:1,finds:99};
  const high={deviceId:"d_top12345",name:"二",unlockedStates:109,unlockedSpecies:19};
  await send(post,high);
  const first=await (await send(post,low)).json();
  assert.equal(first.me.rank,2);
  assert.equal(first.me.finds,undefined);
  let now=Date.now();
  t.mock.method(Date,"now",()=>now);
  const {ticket}=await (await send(observe,{action:"begin",deviceId})).json();
  const finish={action:"finish",deviceId,ticket};
  assert.equal((await send(observe,finish)).status,425);
  now+=45000;
  assert.equal((await send(observe,finish,true)).status,409);
  assert.equal((await send(observe,{...finish,ticket:"fake"})).status,409);
  for(let i=0;i<2;i++) assert.ok((await (await send(observe,finish)).json()).earned);
  const second=await (await send(post,{...low,name:"新名字"})).json();
  assert.equal(second.me.rank,1);
  assert.equal(second.me.finds,1);
  assert.equal((await (await send(get,null,true)).json()).entries.length,0);
  const row=await (await send(post,{...low,name:"改名"})).json();
  assert.equal(row.me.finds,1);
  assert.equal(row.entries[1].rank,2);
  for (const player of [low,high]) {
    const begin={action:"begin",deviceId:player.deviceId,id:"02"};
    const {ticket}=await (await send(observe,begin)).json();
    const complete={...begin,ticket,action:"finish"};
    assert.equal((await send(observe,complete)).status,425);
    now+=10000;
    for(let i=0;i<2;i++) assert.ok((await (await send(observe,complete)).json()).earned);
    assert.equal((await (await send(post,player)).json()).me.finds,player===low?2:1);
  }
  assert.equal((await send(observe,{...finish,id:"04"})).status,400);
  assert.equal((await send(observe,{...finish,id:"03"})).status,409);
  const cat=await (await send(observe,{action:"begin",deviceId,id:"03"})).json();
  const quiet={action:"finish",deviceId,ticket:cat.ticket,id:"03"};
  assert.equal((await send(observe,quiet)).status,425);
  now+=10000;
  assert.equal((await send(observe,quiet,true)).status,409);
  for(let i=0;i<2;i++){
    assert.ok((await (await send(observe,quiet)).json()).earned);
    assert.equal((await (await send(post,low)).json()).me.finds,3);
  }
  const another=await (await send(observe,{action:"begin",deviceId:high.deviceId})).json();
  now+=45000;
  await send(observe,{action:"finish",deviceId:high.deviceId,ticket:another.ticket});
  assert.equal((await (await send(post,high)).json()).me.finds,2);
  store.delete("dex_leaderboard_preview_v42");
  const rejoined=await (await send(post,{...low,name:"回来啦"})).json();
  assert.equal(rejoined.entries.length,1);
  assert.equal(rejoined.me.finds,3);
});

test("equal finds use the existing score order and only exact ties share a rank",async()=>{
  const {buildRankedEntries}=await import("../functions/api/leaderboard.js");
  const base={finds:1,unlockedSpecies:4,unlockedStates:40,snakeBestScore:3};
  const {ranked}=buildRankedEntries([
    {...base,name:"A",snakeBestScore:9}, {...base,name:"B"}, {...base,name:"C"},
    {...base,name:"D",unlockedSpecies:3,snakeBestScore:20},
    {...base,name:"E",unlockedStates:39,unlockedSpecies:5},
    {...base,name:"F",unlockedStates:109,finds:0},
  ].reverse());
  assert.deepEqual(ranked.map(x=>[x.name,x.rank,x.tied]).sort(),[
    ["A",1,false],["B",2,true],["C",2,true],["D",4,false],["E",5,false],["F",6,false],
  ]);
});

test("offline discovery survives reload and sends once after reconnect",async t=>{
  const {CommunityStore}=await import("../js/community.js");
  const cache=new Map([["nai_world_device_id_v1","d_pandatest"]]);
  const prev=Object.getOwnPropertyDescriptor(globalThis,"localStorage");
  Object.defineProperty(globalThis,"localStorage",{configurable:true,value:{
    getItem:k=>cache.get(k)??null, setItem:(k,v)=>cache.set(k,v)
  }});
  t.after(()=>{if(prev)Object.defineProperty(globalThis,"localStorage",prev);else delete globalThis.localStorage;});
  let offline=true;
  const calls=[];
  t.mock.method(globalThis,"fetch",async (path,init)=>{
    if(offline)throw new Error("offline");
    const {action}=JSON.parse(init.body);
    calls.push(action);
    return Response.json(action==="begin"?{ticket:"ticket"}:{earned:true});
  });
  const a=new CommunityStore();
  await a.syncObservation(true);
  await a.syncObservation(true, "02");
  await a.syncObservation(true, "03");
  for(const find of Object.values(a.finds)) clearTimeout(find.timer);
  const b=new CommunityStore();
  assert.equal(b.hasFind,true);
  offline=false;
  assert.equal(b.hasFoxFind,true);
  assert.equal(b.hasCatFind,true);
  await Promise.all([b.syncObservation(),b.syncObservation(false,"02"),b.syncObservation(false,"03")]);
  const c=new CommunityStore();
  await c.syncObservation();
  await c.syncObservation(false,"02");
  await c.syncObservation(false,"03");
  assert.deepEqual(calls,["begin","begin","begin","finish","finish","finish"]);
});
