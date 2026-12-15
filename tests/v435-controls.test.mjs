import { test } from "node:test";
import assert from "node:assert/strict";
import { SnakeArcadeGame } from "../js/scenes/snakeArcade.js";
import { LampScene } from "../js/scenes/lampScene.js";
import { viewport } from "../js/viewport.js?v=4.0.0-p0";

function snake(t, touch=true) {
  viewport.setTouch(touch);
  t.after(()=>viewport.setTouch(false));
  const game=new SnakeArcadeGame(null);
  game.start();
  game.meat={x:13,y:8};
  return game;
}

test("phone snake waits for a safe first move, including on retry", t=>{
  const g=snake(t);
  g.update(5);
  assert.equal(g.phase,"ready");
  assert.equal(g.queueDirection(-1,0),false);
  assert.equal(g.queueDirection(0,-1),true);
  assert.equal(g.phase,"playing");
  g.retry();
  assert.equal(g.phase,"ready");
});

test("quick flick recognized on release, tight L turn buffered, no third or reversed turn", t=>{
  const g=snake(t,false);
  g.onPointerDown({x:120,y:140});
  g.onPointerUp({x:120,y:128},390,844);
  assert.deepEqual(g.dirQueue,[{x:0,y:-1}]);
  g.onPointerDown({x:120,y:140});
  g.onPointerMove({x:120,y:127});
  g.onPointerMove({x:104,y:127});
  g.onPointerUp({x:104,y:108},390,844);
  assert.deepEqual(g.dirQueue,[{x:0,y:-1},{x:-1,y:0}]);
  g.update(g.stepInterval+.001);
  assert.deepEqual(g.segments[0],{x:5,y:4});
  g.update(g.stepInterval);
  assert.deepEqual(g.segments[0],{x:4,y:4});
  assert.equal(g.queueDirection(1,0),false);
});

test("tap relative to head works in portrait, landscape and desktop; cancellation never taps", t=>{
  const g=snake(t);
  for(const [w,h] of [[390,844],[844,390],[960,600]]){
    g.retry();
    const {bx,by,cell}=g._computeBoardRect(w,h);
    const tap={x:bx+5.5*cell,y:by+2.5*cell};
    g.onPointerDown(tap);
    g.onPointerUp();
    g.onPointerUp(tap,w,h);
    assert.equal(g.phase,"ready");
    g.onPointerDown(tap);
    g.onPointerUp(tap,w,h);
    assert.deepEqual(g.dir,{x:0,y:-1});
  }
});

test("snake does not resume on the old finger after losing a life", t=>{
  const g=snake(t,false);
  g.endless=true; g.lives=3;
  g.onPointerDown({x:80,y:80});
  g._handleCollision(g.segments[0]);
  g.onPointerMove({x:80,y:30});
  assert.equal(g.phase,"ready");
});

function lamp(w=390,h=844) {
  const scene=new LampScene(null);
  scene.onResize(0,0,w,h);
  const g=scene.adventure;
  g.start();g.update(1);
  g.enemies=[];g.props=[];
  const tap=(x,y)=>{scene.onPointerDown({x,y},{isTouch:true});scene.onPointerUp(false,{x,y});};
  return {scene,g,tap};
}

test("lamp walks to a tap without teleporting, stops at the point and can be redirected",()=>{
  for(const [w,h] of [[390,844],[844,390],[960,600]]){
    const {g,tap}=lamp(w,h);
    const start=g.player.x;
    tap(.6*w,.3*h);
    g.update(.05);
    assert.ok(g.player.x<start && g.player.x>.6);
    tap(.5*w,.4*h);
    for(let i=0;i<350;i++) g.update(.016);
    assert.ok(g.distance(g.player,{x:.5,y:.4})<1);
    assert.equal(g.target,null);
  }
});

test("lamp joystick takes over and release, cancellation, keys and resize stop auto-walking",()=>{
  const {scene,g,tap}=lamp();
  tap(130,420);
  scene.onPointerDown({x:140,y:300},{isTouch:true});
  scene.onPointerMove({x:141,y:340},{isTouch:true});
  const y=g.player.y;
  g.update(.1);
  assert.ok(g.player.y>y);
  scene.onPointerUp(false,{x:140,y:300});
  assert.equal(g.target,null);
  for (const stop of [()=>scene.onPointerUp(true),()=>scene.clearAdventureInput(),()=>g.setKey("KeyA",true),()=>scene.onResize(390,844,844,390)]) {
    tap(110,350);
    assert.ok(g.target);
    stop();
    assert.equal(g.target,null);
    g.clearInput();
  }
});

test("lamp target stops at props; a drag, long hold or lost gesture cannot become a tap",()=>{
  const {scene,g,tap}=lamp(800,400);
  g.props=[{sprite:"prop-book",x:.67,y:.18,w:.08,h:.18}];
  tap(200,72);
  for(let i=0;i<150;i++) g.update(.016);
  assert.ok(g.player.x>.71);
  assert.equal(g.target,null);
  scene.onPointerDown({x:80,y:250},{isTouch:true});
  g.update(.55);
  scene.onPointerUp(false,{x:80,y:250});
  assert.equal(g.target,null);
  scene.onPointerDown({x:80,y:250},{isTouch:true});
  scene.onPointerUp(false,{x:125,y:250});
  assert.equal(g.target,null);
});

test("one continuous flick turns twice and ignores jitter at the corner",t=>{
  const g=snake(t,false);
  g.onPointerDown({x:155,y:210});
  g.onPointerMove({x:155,y:198});
  g.onPointerMove({x:158,y:201});
  g.onPointerUp({x:139,y:199},390,844);
  assert.deepEqual(g.dirQueue,[{x:0,y:-1},{x:-1,y:0}]);
  assert.equal(g.swipeOrigin,null);
});

test("lamp stops on a hit, tapping its feet, leaving the desk and switching levels",()=>{
  const {scene,g,tap}=lamp();
  tap(80,300);
  tap(g.player.x*g.w,g.player.y*g.h);
  assert.equal(g.target,null);
  tap(80,300);
  g.enemies=[{...g.player,ax:.72,ay:.18,bx:.86,by:.18,chaseMaxY:1,sprite:"enemy-snake"}];
  g.update(.01);
  assert.equal(g.charge,2);
  assert.equal(g.target,null);
  tap(80,300);
  g.loadLevel(2);
  assert.equal(g.target,null);
  g.update(1);
  tap(80,300);
  assert.ok(g.target);
  scene.exitAdventure();
  assert.equal(g.target,null);
});

test("portrait pad fits below the board and hint, with a single row on short screens",t=>{
  const g=snake(t);
  for (const [w,h] of [[320,568],[390,844],[430,932],[360,454],[300,320],[768,1024]]) {
    const {by,bh,pad}=g._computeBoardRect(w,h);
    assert.ok(pad && pad.size>=44);
    assert.equal(pad.row,h<=454);
    assert.ok(by>=34 && by+bh+52<=pad.top);
    assert.ok(pad.top+(pad.row?pad.size:3*pad.size+12)<=h-56);
  }
  assert.equal(g._computeBoardRect(844,390).pad,null);
  viewport.setTouch(false);
  assert.equal(g._computeBoardRect(390,844).pad,null);
});

test("lamp touch reminder waits for actual movement and stays dismissed after stopping",t=>{
  viewport.setTouch(true);
  t.after(()=>viewport.setTouch(false));
  const {g,scene,tap}=lamp();
  g.update(4);
  assert.ok(g.showMoveHint);
  scene.onPointerDown({x:100,y:300},{isTouch:true});
  scene.onPointerUp(true);
  assert.ok(g.showMoveHint);
  tap(100,300);
  g.clearInput();
  assert.equal(g.showMoveHint,false);
  g.start();g.update(1);
  scene.onPointerDown({x:100,y:300},{isTouch:true});
  scene.onPointerMove({x:150,y:300},{isTouch:true});
  assert.equal(g.showMoveHint,false);
});
