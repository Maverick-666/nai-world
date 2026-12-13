import test from "node:test";
import assert from "node:assert/strict";
import { FoxScene } from "../js/scenes/foxScene.js";

function setup(w=1158,h=724,classic=false) {
  const events=[];
  const dock={
    available:()=>!classic, stolen:false, reset(){ this.stolen=false; },
    frame(t){ this.stolen=t>=.5; return true; }, hide(){},
  };
  const f=new FoxScene({},()=>{},dock,id=>events.push(id));
  f.onResize(0,0,w,h);
  f.forest={};
  f.guided=true;
  const tick=s=>{for(let i=0;i<s*60;i++) f.update(1/60,null,w,h,false,true)};
  const until=state=>{
    for(let i=0;i<900 && f.state!==state;i++) tick(.016);
    assert.equal(f.state,state);
  };
  const pt=(x,y)=>({x:(x-f.camera+f.half)*f.unit,y:(y+f.top)*f.unit});
  function tap(tool,x,y,hold=0) {
    const p=pt(x,y);
    f.onPointerDown(p,{tool,isTouch:true});
    tick(hold);
    f.onPointerUp(false,p);
  }
  function feed(n,x=f.camera) {
    f.tricks.meals=n-1;
    tap("secondary",x,580);
  }
  return {f,tick,until,pt,tap,feed,dock,events};
}

test("both stashes require an active look away, both stop in view and neither repeats the last site",()=>{
  const {f,tick,until,tap,feed,events}=setup();
  feed(3);until("watch");tick(4);
  assert.equal(f.state,"watch");
  f.pan(0,true);until("dig");f.pan(f.x,true);tick(.1);
  assert.equal(f.state,"freeze");
  f.pan(0,true);until("idle");
  const first=f.tricks.mound;
  f.pan(first.x,true);tap("primary",first.x,first.y);
  until("idle");
  feed(6);until("watch");tick(5);
  assert.equal(f.state,"watch");
  f.pan(0,true);until("dig");f.pan(f.x,true);tick(.2);
  assert.equal(f.state,"freeze");
  assert.ok(!f.tricks.decoy);
  f.pan(0,true);until("idle");
  const {mound,decoy}=f.tricks;
  assert.notEqual(first,mound);
  assert.ok(decoy && Math.abs(mound.x-decoy.x)>260);
  f.pan(decoy.x,true);tap("primary",decoy.x,decoy.y);
  until("idle");
  assert.ok(!f.tricks.outsmarted && f.tricks.mound===mound);
  f.pan(mound.x,true);tap("primary",mound.x,mound.y);
  assert.ok(!f.tricks.outsmarted);
  assert.deepEqual(events,["到底谁是狐狸？"]);
});

test("looking back between the two digs cannot expose a decoy or a trail to the real stash",()=>{
  for(const [w,h] of [[1158,724],[366,274]]) {
    const {f,feed,until,tick}=setup(w,h);
    const a=f.tricks;
    a.found.add("到底谁是狐狸？");
    feed(6);until("watch");
    for(let i=0;i<2;i++) {
      f.pan(0,true);until("dig");
      assert.ok(a.fake);
      until("sneak");tick(.25);
      f.pan(f.x,true);tick(1);
      assert.equal(f.state,"watch");
      assert.ok(!a.decoy && !a.mound);
      assert.deepEqual(a.trail,[]);
    }
    f.pan(0,true);until("idle");
    assert.ok(a.decoy && a.mound && a.decoy!==a.mound);
  }
});

test("eating after a failed bluff leaves no searchable footprints",()=>{
  const {f,feed,until,tap,tick}=setup();
  const a=f.tricks;
  a.found.add("到底谁是狐狸？");
  feed(6);until("watch");f.pan(0,true);
  until("dig");until("sneak");until("dig");
  f.pan(f.x,true);tick(1);
  tap("primary",f.x,f.y-70);
  assert.equal(f.state,"eat");
  until("idle");
  assert.ok(!a.mound && !a.decoy);
  assert.deepEqual(a.trail,[]);
});

test("pond secret needs both reads, a real turn away, then a tap on moving water",()=>{
  for(const [w,h] of [[1158,724],[366,274]]) {
    const {f,tick,until,feed,tap,events,pt}=setup(w,h);
    const find=()=>{
      const {x,y}=f.tricks.mound;
      f.pan(x,true);tap("primary",x,y);until("idle");
    };
    for (const n of [3,6]) {
      feed(n);until("watch");f.pan(0,true);until("idle");
      find();
      assert.equal(!!f.tricks.outsmarted,n===6);
    }
    f.pan(0,true);feed(7,480);until("watch");tick(2);
    assert.equal(f.state,"watch");
    f.pan(2300,true);tick(.1);f.pan(0,true);tick(.4);
    assert.equal(f.state,"mirror");
    f.update(10,null,w,h,false,false);
    const q=pt(433,491);
    f.onPointerDown(q,{tool:"primary"});f.onPointerUp(true,q);
    tap("primary",435,319);
    assert.equal(f.state,"mirror");
    tap("primary",435,491);
    until("stare");tick(1.7);
    assert.equal(f.state,"stare");
    until("sulk");assert.ok(f.tricks.prize);
    until("idle");
    assert.deepEqual(events,["到底谁是狐狸？","螳螂捕蝉"]);
    assert.ok(!f.tricks.mound && !f.tricks.prize);
  }
});

test("missing the reflection leaves a recoverable stash instead of a secret",()=>{
  const {f,tick,until,feed,events,tap}=setup();
  f.tricks.outsmarted=true;
  f.pan(0,true);feed(2,480);until("watch");
  f.pan(2300,true);tick(.1);f.pan(0,true);
  until("idle");
  assert.equal(f.tricks.mound.kind,"stone");
  assert.deepEqual(events,[]);
  tap("primary",f.tricks.mound.x,f.tricks.mound.y);
  until("idle");
  assert.deepEqual(events,["到底谁是狐狸？"]);
});

test("two misses start three distinct hiding places, a hit resets the streak",()=>{
  const {f,tick,tap,until,events}=setup();
  tap("tertiary",f.x+150,520,.45);tick(3);
  tap("tertiary",f.x+150,520,1.4);tick(2);
  tap("tertiary",f.x-180,520,.5);tick(3);
  assert.equal(f.state,"idle");
  tap("tertiary",f.x-180,520,.5);
  const visited=new Set();
  for(let i=0;i<3;i++) {
    until("hidden");visited.add(f.x);f.pan(f.x);
    tap("primary",f.x-330,300);
    assert.equal(f.state,"hidden");
    tap("primary",f.x,f.y-(i===2?32:100));
    if (i===1) assert.equal(f.state,"blind");
    if (i===2) assert.equal(f.state,"lift");
  }
  until("idle");
  assert.equal(visited.size,3);
  assert.deepEqual([...f.tricks.found],["你看不见我","你偷看了吧！"]);
  assert.deepEqual(events,["你看不见我 · 你偷看了吧！"]);
});

test("both hiding sprints outrun a simultaneous swipe, and finish quickly without input",()=>{
  for (const [w,h] of [[1158,724],[366,274]]) for (const swipe of [false,true]) {
    const {f,tick,until,tap}=setup(w,h);
    f.tricks.misses=1;
    tap("tertiary",f.x+50,600,.45);
    for(let i=0;i<2;i++) {
      until("hideRun");
      const dir=Math.sign(f.target.x-f.x);
      const start=f.x, view=f.camera;
      if (swipe) {
        const p={x:w*(dir>0?.85:.15),y:h*.3};
        f.onPointerDown(p,{tool:"primary",isTouch:true});
        for (let j=1;j<=6;j++) {
          f.onPointerMove({x:p.x-dir*w*.7*j/6,y:p.y});
          tick(.016);
        }
        f.onPointerUp(true);
        assert.ok((f.x-start)*dir>Math.abs(f.camera-view));
      }
      tick(1.1);
      assert.equal(f.state,"hidden");
      f.pan(f.x);
      if (!i) tap("primary",f.x,f.y-90);
    }
  }
});

test("third round moves only under cover, separates panning from lifting and records a single find",()=>{
  const {f,tick,tap,until,events,pt}=setup(965,724);
  f.tricks.misses=1;
  tap("tertiary",f.x+50,600,.45);
  for (let i=0;i<2;i++) {
    until("hidden");
    f.pan(f.x);
    tap("primary",f.x,f.y-90);
  }
  const start=f.x, camera=f.camera;
  tick(1.38);
  assert.equal(f.x,start);
  tick(.3);
  assert.ok(Math.abs(f.x-start)>800);
  assert.equal(f.camera,camera);
  f.onPointerDown(pt(start,390),{tool:"primary",isTouch:true});
  until("hidden");
  assert.equal(f.press,null);
  assert.deepEqual(f.tricks.trail,[]);
  const drag=(dx,dy,cancel=false)=>{
    const p=pt(731,429), q={x:p.x+dx,y:p.y+dy};
    f.onPointerDown(p,{tool:"primary",isTouch:true});
    f.onPointerMove(q);
    f.onPointerUp(cancel,q);
  };
  f.pan(731);
  drag(-105,-20);
  assert.ok(f.camera>731);
  drag(0,-45,true);
  assert.equal(f.state,"hidden");
  drag(0,-45);
  assert.equal(f.state,"lift");
  until("hidden");
  assert.equal(f.tricks.checked.size,1);
  tap("primary",731,429);
  assert.equal(f.state,"hidden");
  assert.deepEqual(events,[]);
  f.pan(f.x);
  tap("primary",f.x,f.y-28);
  until("flop");
  assert.deepEqual(events,["你看不见我"]);
});

test("toolbar theft has two recovery routes and does not run on classic desktop",()=>{
  for(const route of ["rest","leaf","classic"]) {
    const {f,tick,until,tap,feed,dock,events,pt}=setup(1158,724,route==="classic");
    feed(4);
    until("escape");assert.equal(dock.stolen,route!=="classic");
    tap("secondary",f.x,535);assert.ok(!f.food);
    until("rest");f.pan(f.x);
    if(route!=="leaf") tap("primary",f.x, f.y-80);
    else {
      f.onPointerDown(pt(f.x-120,500),{tool:"tertiary"});
      for(const d of [120,-120,120]){tick(.2);f.onPointerMove(pt(f.x+d,500))}
      f.onPointerUp(false,pt(f.x+120,500));
    }
    tick(2);
    assert.ok(!dock.stolen);
    assert.deepEqual(events,["胆大包天"]);
  }
});

test("layout switch and scene disposal always return stolen icons without awarding",()=>{
  for (const state of ["windup","snatch","escape","rest"]) {
    const {f,until,feed,dock,events}=setup();
    feed(4);until(state);
    if(state==="rest") f.dispose();
    else f.onResize(1158,724,366,274);
    assert.equal(f.state,"idle");
    assert.ok(!dock.stolen && !f.target);
    assert.deepEqual(events,[]);
  }
});

test("an uninterrupted first visit reaches the toolbar naturally, without clearing the buried leg",()=>{
  const {f,tap,until,tick,dock,events}=setup();
  f.guided=false;
  const serve=()=>tap("secondary",f.camera+137,584);
  serve();until("wait");until("idle");
  serve();until("eat");until("idle");
  serve();until("watch");f.pan(0,true);until("dig");until("idle");
  const dirt=f.tricks.mound;
  assert.ok(dirt);
  serve();until("snatch");tick(.68);
  assert.ok(dock.stolen);
  f.update(5,null,0,0,false,false);
  assert.equal(f.state,"snatch");
  until("rest");
  f.pan(f.x);
  tap("primary",f.x,f.y-80);
  until("idle");
  assert.equal(f.tricks.mound,dirt);
  f.pan(dirt.x);
  tap("primary",dirt.x,dirt.y);
  assert.deepEqual(events,["胆大包天","到底谁是狐狸？"]);
});

test("if the tool disappears mid-flight, no overlay, phantom trophy or missing slot remains",()=>{
  const {f,feed,tick,until,dock,events}=setup();
  feed(4);until("snatch");tick(.72);
  assert.equal(dock.stolen,true);
  dock.available=()=>false;
  tick(.05);
  assert.equal(dock.stolen,false);
  assert.equal(f.state,"idle");
  assert.deepEqual(events,[]);
});

test("food beside the creek never sends the fox into the pile in plain sight",()=>{
  for(const [w,h] of [[1158,724],[366,274]]) {
    const {f,tick,feed,until}=setup(w,h);
    f.pan(0);feed(2,480);
    until("watch");tick(7);
    assert.equal(f.state,"watch");
    assert.equal(f.tricks.atWater,false);
    assert.ok(f.y>520 && !f.tricks.mound);
    tick(5.2);assert.equal(f.state,"eat");
    until("glare");until("idle");
    assert.ok(!f.tricks.mound && !f.tricks.busy);
  }
});

test("a missed jump on open grass has no pile or leaf hat and still counts",()=>{
  const {f,tap,tick}=setup();
  tap("tertiary",f.x+50,612,.38);
  tick(.9);
  assert.equal(f.state,"sprawl");
  tick(1.6);
  assert.equal(f.tricks.misses,1);
  assert.equal(f.state,"idle");
});

test("aiming at a pile edge lands on that pile even on the far bank",()=>{
  const {f,tap,until}=setup();
  f.x=912;
  f.pan(731);
  tap("tertiary",837,432,.45);
  until("buried");
  assert.ok(Math.abs(f.x-731)<55 && Math.abs(f.y-463)<15);
});
