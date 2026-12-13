import test from "node:test";
import assert from "node:assert/strict";
import { FoxScene } from "../js/scenes/foxScene.js";

function setup(w=1158,h=724) {
  const recorded = [];
  const fox = new FoxScene({playBoxRustle() {}}, () => {}, null, null, key => recorded.push(key));
  fox.recorded = recorded;
  fox.onResize(0,0,w,h);
  fox.forest = {};
  return fox;
}
function press(fox,tool="secondary",x=520,y=630) {
  const pt = {x,y};
  fox.onPointerDown(pt,{isTouch:true,tool});
  return pt;
}
function tick(fox,seconds) {
  for (let i=0;i<seconds*60;i++) fox.update(1/60,null,0,0,false,true);
}

test("fox first view excludes both landmarks and clamps both map ends", () => {
  for (const [w,h] of [[1158,724],[366,274],[844,390],[1024,768]]) {
    const f=setup(w,h);
    assert.ok(f.camera-f.half>921 && f.camera+f.half<2093);
    f.pan(-Infinity);
    assert.equal(f.camera-f.half,0);
    f.pan(Infinity);
    assert.equal(f.camera+f.half,3005);
  }
});

test("drag, drag back, pointer cancellation and resize never drop food", () => {
  const f=setup();
  const start=press(f);
  f.onPointerMove({x:70,y:620});
  assert.equal(f.camera,1952.5);
  f.onPointerMove(start);
  f.onPointerUp(false,start);
  press(f);
  f.onPointerUp(true);
  press(f);
  f.onResize(1158,724,366,274);
  f.onPointerUp(false,start);
  assert.equal(f.state,"idle");
  assert.ok(!f.food);
  assert.equal(f.camera,1502.5);
});

test("food stays in world space and taking control overrides the first camera follow", () => {
  const f=setup();
  const pt=press(f,"secondary",310);
  f.onPointerUp(false,pt);
  const spot={...f.food};
  f.onResize(1158,724,366,274);
  press(f,"primary",80,70);
  const end={x:142,y:70};
  f.onPointerMove(end);
  f.onPointerUp(false,end);
  const camera=f.camera;
  assert.deepEqual(f.food,spot);
  tick(f,4);
  assert.equal(f.camera,camera);
  tick(f,7);
  assert.equal(f.state,"idle");
  assert.ok(Math.abs(f.x-camera)<f.half);
});

test("first chicken leaves the tail visible, following leads to oak, otherwise fox returns", () => {
  for (const follow of [true,false]) {
    const f=setup();
    f.onPointerUp(false,press(f));
    tick(f,3);
    assert.equal(f.state,"wait");
    const beyond=f.x-f.camera-f.half;
    assert.ok(beyond>0 && beyond<210);
    if (follow) {
      f.setKey("KeyD",true);
      tick(f,1);
      f.setKey("KeyD",false);
    }
    tick(f,5);
    assert.equal(f.state,"idle");
    assert.ok(Math.abs(f.x-f.camera)<f.half);
    if (follow) assert.equal(f.x,2738);
  }
});

test("creek hiding and reveal work in both aspect ratios without moving the fox", () => {
  for (const [w,h] of [[1158,724],[366,274]]) {
    const f=setup(w,h);
    f.pan(0);
    f.onPointerUp(false,press(f,"primary",425*f.unit,505*f.unit));
    tick(f,4);
    assert.equal(f.state,"reflection");
    assert.ok(f.rise<.01);
    assert.deepEqual(f.recorded,["peek"]);
    const x=f.x;
    const a=press(f,"primary",w*.68,h*.37);
    const end={x:a.x-w*.32,y:a.y};
    f.onPointerMove(end);
    f.onPointerUp(false,end);
    tick(f,1);
    assert.ok(f.rise>.95);
    assert.equal(f.x,x);
    f.onPointerUp(false,press(f,"secondary",w*.2,h*.88));
    tick(f,4);
    assert.ok(!f.food);
  }
});

test("covered scene pauses the chase and clears held keys and touch", () => {
  const f=setup();
  f.onPointerUp(false,press(f));
  tick(f,1);
  f.setKey("KeyA",true);
  press(f,"primary");
  const x=f.x;
  f.update(.05,null,0,0,false,false);
  assert.equal(f.x,x);
  assert.equal(f.keys.size,0);
  assert.ok(!f.press);
});

test("spot, reach and bite keep one chicken until the mouth arrives from either side", () => {
  for (const dir of [-1,1]) {
    const f=setup();
    f.setSizeParams(8,7);
    f.onPointerUp(false,press(f,"secondary",579+dir*270,580));
    const meal=f.food;
    assert.ok(f.surprise>0);
    tick(f,.45);
    assert.ok(f.surprise>0);
    assert.equal(f.x,1502.5);
    f.onPointerUp(false,press(f,"secondary",120,555));
    assert.equal(f.food,meal);
    assert.deepEqual(f.recorded,[]);
    tick(f,.1);
    assert.equal(f.surprise,0);
    assert.notEqual(f.x,1502.5);
    tick(f,.45);
    assert.equal(f.state,"taste");
    assert.equal(f.face,dir);
    assert.equal(f.food,meal);
    assert.deepEqual(f.recorded,[]);
    assert.ok(Math.abs(f.x+dir*132*f.size*f.breadth-meal.x)<.01);
    tick(f,.4);
    assert.equal(f.food,null);
    assert.deepEqual(f.recorded,["feed"]);
  }
});

test("head, tummy and white tail produce distinct anchored reactions without moving", () => {
  for (const [x,y,pose] of [[540,470,-1],[556,535,1],[653,592,0]]) {
    const f=setup();
    const pt=press(f,"primary",x,y);
    assert.equal(f.touchPose,pose);
    assert.deepEqual(f.recorded,[["pet","tail","belly"][pose+1]]);
    tick(f,1);
    assert.ok(f.pat>0);
    f.onPointerUp(false,pt);
    tick(f,1);
    assert.equal(f.pat,0);
    assert.equal(f.x,1502.5);
  }
});

test("chuckle plays once after the chicken chase, no repeat on a normal meal", () => {
  const f=setup();
  const heard=[];
  f.sound.play=id=>heard.push(id);
  f.onPointerUp(false,press(f));
  tick(f,8);
  f.onPointerUp(false,press(f));
  tick(f,3);
  assert.equal(heard.filter(id=>id==="chuckle").length,1);
  assert.equal(heard.filter(id=>id==="chew-1").length,2);
  assert.ok(heard.includes("step1") && heard.includes("step2"));
});

test("second drumstick is finished in place before taking another, then it asks for more", () => {
  const f=setup();
  f.guided=true;
  f.onPointerUp(false,press(f,"secondary",711,625));
  tick(f,1.3);
  assert.equal(f.state,"eat");
  f.onPointerUp(false,press(f,"secondary",280));
  assert.ok(!f.food);
  tick(f,1.3);
  assert.equal(f.state,"idle");
  assert.ok(f.ask>0);
  f.onPointerUp(false,press(f));
  assert.ok(f.food);
  assert.equal(f.ask,0);
});

test("holding a leaf catches it once without dragging the camera, even on a phone", () => {
  for (const [w,h] of [[1158,724],[366,274],[844,390]]) {
    const f=setup(w,h);
    press(f,"tertiary",w*.4,h*.6);
    const end={x:w*.69,y:h*.7};
    f.onPointerMove(end);
    tick(f,1.3);
    assert.equal(f.state,"caught");
    assert.deepEqual(f.recorded,["catch"]);
    assert.equal(f.camera,1502.5);
    tick(f,3);
    f.onPointerUp(false,end);
    assert.equal(f.state,"idle");
    assert.ok(!f.food && !f.target);
  }
});

test("releasing or pulling away after aim makes the fox dive, then surface with a leaf", () => {
  for (const release of [true,false]) {
    const f=setup();
    const pt=press(f,"tertiary",825,490);
    tick(f,.58);
    if (release) f.onPointerUp(false,pt);
    else f.onPointerMove({x:300,y:430});
    tick(f,.7);
    assert.equal(f.state,"buried");
    tick(f,.75);
    assert.equal(f.state,"leafHat");
    tick(f,1.4);
    assert.equal(f.state,"idle");
    assert.equal(f.camera,1502.5);
    assert.ok(f.x>1502.5);
  }
});

test("cancelling a leaf never counts as teasing or interrupts a drumstick", () => {
  for (const cancel of [f=>f.onPointerUp(true), f=>f.onToolChange(), f=>f.onResize(1158,724,366,274),
    f=>f.update(.02,null,0,0,false,false)]) {
    const f=setup();
    press(f,"tertiary",760,425);
    tick(f,.82);
    cancel(f);
    tick(f,.5);
    assert.equal(f.state,"idle");
    assert.ok(!f.press);
    f.onPointerUp(false,press(f));
    const food=f.food;
    f.onPointerUp(false,press(f,"tertiary"));
    assert.equal(f.food,food);
    assert.equal(f.state,"fetch");
  }
});

test("releasing a leaf while climbing out of the creek leaves no stale chase", () => {
  const f=setup();
  f.pan(0);
  f.onPointerUp(false,press(f,"primary",425,505));
  tick(f,4);
  assert.equal(f.state,"reflection");
  const pt=press(f,"tertiary",900,500);
  tick(f,.1);
  assert.equal(f.state,"out");
  f.onPointerUp(false,pt);
  tick(f,2);
  assert.equal(f.state,"idle");
  assert.ok(!f.press && !f.target);
});

test("a leaf far across the forest draws the fox over before it pounces", () => {
  const f=setup();
  f.pan(Infinity);
  const pt=press(f,"tertiary",990,510);
  tick(f,1);
  assert.equal(f.state,"stalk");
  assert.ok(f.x>1800);
  tick(f,3.6);
  assert.equal(f.state,"caught");
  assert.equal(f.camera,2426);
  f.onPointerUp(false,pt);
});

test("fox album has seven everyday actions, four clue entries and no secret spoilers", async () => {
  const { SPECIES_CATALOG, EGG_RIDDLES, NEXT_CANDIDATES } = await import("../js/community.js");
  const { states } = SPECIES_CATALOG.find(s => s.id === "fox");
  assert.equal(states.length,11);
  assert.equal(new Set(states.map(s=>s.key)).size,11);
  assert.equal(states.some(s=>s.label==="螳螂捕蝉"),false);
  const eggs=states.filter(s=>s.key.startsWith("egg_"));
  assert.equal(eggs.length,4);
  for (const s of eggs) assert.ok(EGG_RIDDLES["fox:"+s.key]?.riddle);
  assert.ok(!NEXT_CANDIDATES.some(c=>c.id==="fox"));
  assert.ok(NEXT_CANDIDATES.some(c=>c.id==="sigma" && c.name==="西格玛奶蛙"));
});
