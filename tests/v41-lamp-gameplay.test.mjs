import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { LampScene } from "../js/scenes/lampScene.js";
// Exercise the very same viewport object that the app updates on touch and rotation.
const mainURL = new URL("../js/main.js", import.meta.url);
const viewportPath = readFileSync(mainURL, "utf8").match(/import \{ viewport \} from "([^"]+)"/)[1];
const { viewport } = await import(new URL(viewportPath, mainURL));

function fixture(w=960,h=600) {
  const sounds = [];
  const audio = new Proxy({}, {get: (_,key) => () => sounds.push(key)});
  const scene = new LampScene(audio);
  scene.onResize(0,0,w,h);
  const input = {tool:"primary",isTouch:false};
  const {x,y,width,height} = scene.layout();
  const tap = () => {
    scene.onPointerDown({x:x-width*.07,y:y-height*.78},input);
    scene.onPointerUp();
  };
  return {scene,game:scene.adventure,input,sounds,tap};
}

test("single tool, switch, pet, release and day overload", () => {
  const {scene,sounds,tap,input} = fixture();
  assert.equal(scene.meta.secondaryToolTitle,undefined);
  assert.match(scene.meta.desc,/蒋介蛙/);
  assert.equal(scene.state,"on");
  tap();
  assert.equal(scene.state,"off");
  assert.ok(scene.didLightFlag);
  const belly = scene.getEntityPosition();
  scene.onPointerDown(belly,input);
  assert.equal(scene.state,"pet");
  assert.ok(scene.didPetFlag);
  scene.onPointerUp(true);
  assert.equal(scene.state,"off");
  scene.update(1.81);
  for (let i=0;i<4;i++) { tap(); scene.update(.2); }
  assert.equal(scene.blackout,0);
  tap();
  assert.equal(scene.blackout,0);
  assert.equal(scene.state,"run");
  const startX = scene.layout().x;
  scene.update(.30);
  const midwayX = scene.layout().x;
  assert.ok(midwayX > startX);
  assert.equal(scene.runDirection,1);
  assert.ok(scene.didTripRunFlag);
  scene.update(1.81);
  assert.equal(scene.state,"off");
  const endX = scene.layout().x;
  assert.ok(endX > midwayX && endX - startX < scene.w*.15);
  scene.update(1);
  assert.equal(scene.layout().x,endX);
  assert.equal(scene.adventureActive,false);
  assert.deepEqual(sounds,["playLampSwitch","playLampPurr",...Array(4).fill("playLampSwitch"),"playLampTrip","playCrabStep","playCrabStep"]);
});

test("day overload alternates running frames at a fixed table height", () => {
  const {scene,tap} = fixture();
  scene.sprites.run = {naturalWidth:584,src:"lamp-run.webp"};
  scene.sprites.run2 = {naturalWidth:584,src:"lamp-run2.webp"};
  const drawn = [];
  const ctx = {
    save(){}, restore(){}, translate(){}, scale(){}, fillRect(){},
    createRadialGradient(){ return {addColorStop(){}}; },
    drawImage(img){ drawn.push(img); }
  };
  for (let i=0;i<5;i++) tap();
  const ground = scene.layout().y;
  scene.drawEntity(ctx);
  scene.update(.16);
  assert.equal(scene.layout().y,ground);
  scene.drawEntity(ctx);
  scene.update(.14);
  scene.drawEntity(ctx);
  assert.deepEqual(drawn,[scene.sprites.run,scene.sprites.run2,scene.sprites.run]);
});

test("nightlight snores until a belly poke wakes the lamp", () => {
  const {scene,tap,input,sounds} = fixture();
  scene.setNightMode(true);
  tap();
  const belly = scene.getEntityPosition();
  scene.onPointerDown(belly,input);
  scene.update(.9);
  const firstGlow = scene.lightLevel;
  assert.ok(firstGlow > 0);
  scene.update(1.9);
  assert.ok(scene.lightLevel > firstGlow);
  scene.onPointerUp();
  assert.equal(scene.didNightlightFlag,false);
  scene.onPointerDown(belly,input);
  scene.update(3.1);
  assert.equal(scene.didNightlightFlag,false);
  scene.onPointerUp();
  assert.equal(scene.state,"sleep");
  assert.equal(scene.didNightlightFlag,true);
  assert.equal(scene.adventureActive,false);
  assert.equal(scene.lit,false);
  for (let i=0;i<4;i++) scene.update(2.55);
  assert.equal(scene.state,"sleep");
  assert.ok(scene.lightLevel > 0);
  const snores = sounds.filter(sound=>sound==="playLampSnore").length;
  assert.ok(snores > 1);
  tap();
  scene.onKeyAction();
  scene.onPointerDown({x:0,y:0},input);
  assert.equal(scene.state,"sleep");
  assert.equal(scene.lit,false);
  scene.exitAdventure();
  scene.setNightMode(false);
  scene.setNightMode(true);
  assert.equal(scene.state,"sleep");
  scene.onPointerDown(belly,input);
  assert.equal(sounds.at(-1),"stopLampSnore");
  scene.onPointerUp();
  assert.equal(scene.lightLevel,0);
  assert.equal(scene.state,"off");
  scene.update(4);
  assert.equal(sounds.filter(sound=>sound==="playLampSnore").length,snores);
});

test("steady holds only discover nightlight when off at night and released normally", () => {
  for (const [night,lit,cancel] of [[false,false,false],[true,true,false],[true,false,true]]) {
    const {scene,tap,input} = fixture();
    scene.setNightMode(night);
    if (!lit) tap();
    scene.onPointerDown(scene.getEntityPosition(),input);
    scene.update(4);
    scene.onPointerUp(cancel);
    assert.notEqual(scene.state,"sleep");
    assert.equal(scene.didNightlightFlag,false);
  }
});

test("upward drag raises and carries the lamp with temporary light and puts it down cleanly", () => {
  for (const isTouch of [false,true]) {
    const {scene,tap,input} = fixture(390,430);
    input.isTouch = isTouch;
    scene.setNightMode(true);
    tap();
    const start = scene.layout();
    const belly = scene.getEntityPosition();
    scene.onPointerDown(belly,input);
    scene.onPointerMove({x:belly.x+4,y:belly.y-3},input);
    assert.equal(scene.petting,true);
    scene.update(3.1);
    scene.onPointerMove({x:belly.x+28,y:belly.y-86},input);
    scene.update(.2);
    assert.ok(scene.layout().y < start.y-50);
    assert.ok(scene.layout().x > start.x+20);
    assert.ok(scene.lightLevel > 0);
    assert.equal(scene.lit,false);
    scene.onPointerUp();
    assert.equal(scene.didNightlightFlag,false);
    const released = scene.layout().y;
    scene.update(.05);
    const firstFall = scene.layout().y - released;
    scene.update(.05);
    const secondFall = scene.layout().y - released - firstFall;
    assert.ok(firstFall > 0 && secondFall > firstFall, "the lamp accelerates after release");
    assert.ok(scene.layout().y < start.y);
    scene.update(.5);
    assert.equal(scene.layout().y,start.y);
    assert.equal(scene.lightLevel,0);
    assert.equal(scene.state,"off");
  }
});

test("night overload, pickup light pulse and switch gate", () => {
  const {scene,game,tap,sounds} = fixture();
  scene.setNightMode(true);
  for (let i=0;i<5;i++) tap();
  scene.update(.54);
  assert.equal(scene.adventureActive,false);
  scene.update(.02);
  assert.equal(scene.adventurePhase,"intro");
  const start = {...game.player};
  scene.update(.86);
  assert.ok(game.player.x < start.x && game.player.y > start.y);
  assert.equal(scene.adventurePhase,"playing");
  assert.equal(scene.didTripRunFlag,false);
  Object.assign(game.player,game.switch);
  scene.update(0);
  assert.equal(game.phase,"playing");
  Object.assign(game.player,game.items[0]);
  const light = game.lightRadius;
  scene.update(0);
  assert.equal(game.items[0].taken,true);
  assert.ok(sounds.includes("playLampAdventureBeat"));
  assert.ok(sounds.includes("playLampPickup"));
  assert.ok(Math.abs(game.lightRadius/light-1.18)<1e-6);
  scene.update(.46);
  assert.equal(game.flash,0);
});

test("books and mugs block entry while allowing motion along the edge", () => {
  const {game} = fixture();
  game.start();
  for (const p of game.props) {
    const halfWidth = p.w ? p.w*game.w/2 : game.unit*.039;
    const actor = {x:p.x-(halfWidth+game.radius+.1)/game.w,y:p.y};
    game.move(actor,game.radius*2,game.radius);
    assert.ok(actor.y>p.y);
    assert.ok(!game.blocked(actor.x,actor.y,game.radius));
    game.move(actor,0,game.unit*.20);
    const x = actor.x;
    game.move(actor,game.radius*2,0);
    assert.ok(actor.x>x);
  }
});

test("scorpion reacts to light and loses pursuit behind a book", () => {
  const {game} = fixture();
  game.start(); game.loadLevel(3); game.update(1);
  const e = game.enemies.find(enemy => enemy.sprite === "enemy-scorpion");
  game.player = {x:e.x-.07,y:e.y};
  const startX = e.x;
  game.update(.01);
  assert.ok(e.alert>2);
  assert.ok(Math.abs(e.x-startX)*game.w <= game.unit*.18*.01);
  const book = game.props[2];
  e.x = book.x-book.w/2-.025; e.y = book.y;
  game.player = {x:book.x+book.w/2+.025,y:book.y};
  assert.equal(game.seesPlayer(e),false);
  for (let i=0;i<130;i++) game.update(1/60);
  assert.equal(e.alert,0);
});

test("damage, invincibility, local retry and damaged-run final discovery", () => {
  const {game,scene} = fixture();
  game.start(); game.loadLevel(2); scene.update(1);
  for (let hp=2;hp>=0;hp--) {
    game.player = {...game.enemies[0]};
    scene.update(.001);
    assert.equal(game.charge,hp);
    if (hp) {
      assert.ok(game.distance(game.player,game.enemies[0])>0);
      game.player = {...game.enemies[0]};
      scene.update(.02);
      assert.equal(game.charge,hp);
      game.player = {x:.87,y:.20};
      scene.update(1.61);
    }
  }
  assert.equal(game.phase,"lost");
  const retry = game.buttons()[0];
  scene.onPointerDown({x:retry.x+2,y:retry.y+2},{});
  assert.equal(game.level,2);
  assert.equal(game.charge,3);
  assert.equal(game.flawlessRun,false);
  for (const level of [2,3,4]) {
    scene.update(1);
    for (const item of game.items) { game.player = {...item}; scene.update(0); }
    game.player = {...game.switch}; scene.update(0);
    if (level < 4) scene.nextAdventureLevel();
  }
  assert.equal(scene.didNightmareFlag,true);
  assert.equal(scene.didFlawlessFlag,false);
});

test("forced-landscape mapped joystick and keyboard cleanup", () => {
  const {game,scene,input} = fixture(844,390);
  viewport.update(844,390,1,{isForcedLandscape:true});
  try {
    viewport.setTouch(true);
    assert.equal(game.stickRadius,viewport.scaledHit(44,844));
    const canvas = {getBoundingClientRect:()=>({top:0,left:0,right:390,width:390,height:844})};
    const mapped = (x,y) => viewport.mapClientToCanvas(x,y,canvas);
    game.start(); scene.update(1);
    scene.onPointerDown(mapped(300,200),input);
    scene.onPointerMove(mapped(300,240),input);
    const start = {...game.player};
    scene.update(.1);
    assert.ok(game.player.x>start.x);
    assert.equal(game.player.y,start.y);
    scene.onPointerUp(true);
    assert.equal(game.stick,null);
    assert.ok(scene.setAdventureKey("ArrowDown",true));
    scene.setAdventureKey("KeyA",true);
    const next = {...game.player};
    scene.update(.1);
    assert.ok(game.player.y>next.y && game.player.x<next.x);
    scene.clearAdventureInput();
    assert.equal(game.keys.size,0);
  } finally { viewport.setTouch(false); viewport.update(960,600,1,{isForcedLandscape:false}); }
});

// Find a four-direction keyboard route. Each edge is six actual movement frames.
function route(game,target) {
  const step = game.unit*.34*.1;
  const origin = {...game.player};
  const queue = [{i:0,j:0,prev:null}];
  const seen = new Set(["0,0"]);
  for (let n=0;n<queue.length;n++) {
    const node = queue[n];
    const x = origin.x+node.i*step/game.w, y = origin.y+node.j*step/game.h;
    if (game.distance({x,y},target)<game.radius*1.9) {
      const path = [];
      for (let p=node;p.prev;p=p.prev) path.push(p.code);
      return path.reverse();
    }
    for (const [di,dj,code] of [[-1,0,"KeyA"],[0,-1,"KeyW"],[1,0,"KeyD"],[0,1,"KeyS"]]) {
      const i=node.i+di, j=node.j+dj, id=i+","+j;
      if (seen.has(id)) continue;
      const actor={x,y};
      game.move(actor,di*step,dj*step);
      if (Math.abs((actor.x-x)*game.w-di*step)>.001 || Math.abs((actor.y-y)*game.h-dj*step)>.001) continue;
      seen.add(id);
      queue.push({i,j,code,prev:node});
    }
  }
  assert.fail("No keyboard route to "+JSON.stringify(target));
}

for (const [w,h] of [[1280,800],[390,844],[844,390]]) {
  test("four playable maps at "+w+"×"+h+", with live enemies and keyboard movement", ({mock}) => {
    let seed = 6;
    mock.method(Math,"random",() => {
      seed = (Math.imul(seed,1664525)+1013904223) >>> 0;
      return seed / 2**32;
    });
    const {scene,game} = fixture(w,h);
    game.start();
    for (let level=1;level<=4;level++) {
      scene.update(.9);
      assert.equal(game.level,level);
      assert.equal(game.items.length,Math.min(5,level+2));
      for (const target of [...game.items,game.switch]) {
        for (let attempt=0;attempt<4 && game.phase==="playing" && !target.taken;attempt++) {
          for (const code of route(game,target)) {
            scene.setAdventureKey(code,true);
            for (let f=0;f<6;f++) scene.update(1/60);
            scene.setAdventureKey(code,false);
            if (target.taken || game.phase!=="playing") break;
          }
        }
        if (target !== game.switch) assert.ok(target.taken);
      }
      assert.equal(game.phase,level===4?"won":"complete");
      if (level<4) scene.nextAdventureLevel();
    }
    assert.ok(scene.didNightmareFlag);
    assert.equal(scene.didFlawlessFlag,game.flawlessRun);
  });
}

test("unhurt four-level run awards both discoveries and plays four clear cues", () => {
  const {scene,game,sounds} = fixture();
  game.start();
  for (let i=1;i<=4;i++) {
    scene.update(1);
    for (const item of game.items) { Object.assign(game.player,item); scene.update(0); }
    Object.assign(game.player,game.switch); scene.update(0);
    if (i < 4) {
      assert.equal(scene.didNightmareFlag,false);
      assert.equal(scene.didFlawlessFlag,false);
      scene.nextAdventureLevel();
    }
  }
  assert.equal(sounds.filter(s => s === "playLampStageClear").length,4);
  assert.equal(sounds.filter(s => s === "playLampPickup").length,17);
  assert.equal(sounds.filter(s => s === "playLampSwitchReady").length,4);
  assert.equal(sounds.includes("playLampSwitch"),false);
  assert.equal(scene.didFlawlessFlag,true);
  assert.equal(scene.didNightmareFlag,true);
  scene.exitAdventure();
  assert.equal(scene.adventureActive,false);
});

test("adventure plays hit/fail audio and supports Space/Enter shortcuts on end cards", () => {
  const {scene,game,sounds} = fixture();
  game.start();
  scene.update(1);
  // First 2 hits emit playLampHit without playLampFail
  for (let i=0;i<2;i++) {
    game.invincible = 0;
    Object.assign(game.player,game.enemies[0]);
    scene.update(0);
  }
  assert.equal(sounds.filter(s => s === "playLampHit").length,2);
  assert.equal(sounds.includes("playLampFail"),false);
  // Third hit depletes charge -> lost + playLampFail
  game.invincible = 0;
  Object.assign(game.player,game.enemies[0]);
  scene.update(0);
  assert.equal(game.phase,"lost");
  assert.equal(sounds.filter(s => s === "playLampHit").length,3);
  assert.equal(sounds.filter(s => s === "playLampFail").length,1);
  // Enter retries level
  assert.equal(scene.setAdventureKey("Enter",true),true);
  assert.equal(game.phase,"intro");
  scene.update(1);
  for (const item of game.items) { Object.assign(game.player,item); scene.update(0); }
  Object.assign(game.player,game.switch); scene.update(0);
  assert.equal(game.phase,"complete");
  // Space advances to level 2
  assert.equal(scene.setAdventureKey("Space",true),true);
  assert.equal(game.level,2);
});


test("retry randomizes safe pickup locations without repeating a slot", ({mock}) => {
  const {game} = fixture(390,844);
  const random = mock.method(Math,"random",() => 0);
  game.loadLevel(3);
  const first = game.items.map(({x,y})=>[x,y]);
  random.mock.mockImplementation(() => .99);
  game.phase = "lost";
  game.retry();
  const second = game.items.map(({x,y})=>[x,y]);
  assert.notDeepEqual(first, second);
  assert.equal(new Set(second.map(String)).size,5);
  for (const [x,y] of first.concat(second)) {
    assert.equal(game.blocked(x,y,game.radius),false);
  }
});

test("level two has three snakes with short sight and a bounded pursuit area", () => {
  const {game} = fixture();
  game.loadLevel(2);
  game.update(1);
  assert.equal(game.enemies.length,3);
  assert.ok(game.enemies.every(e=>e.sprite==="enemy-snake"));
  const snake = game.enemies[0];
  game.player = {x:snake.x,y:snake.y+.07};
  const y = snake.y;
  game.update(.1);
  assert.ok(snake.y > y);
  const chasedY = snake.y;
  game.player = {x:.15,y:.90};
  game.update(.1);
  assert.ok(snake.y < chasedY);
});


test("every randomized pickup slot has a path clear of furniture in all layouts", ({mock}) => {
  const random = mock.method(Math,"random",() => 0);
  for (const [w,h] of [[1280,800],[390,844],[844,390]]) {
    const {game} = fixture(w,h);
    for (let slot=0;slot<12;slot++) {
      random.mock.mockImplementation(() => (slot+.1)/12);
      game.loadLevel(4);
      game.update(1);
      assert.equal(game.items.length,5);
      for (const [index, item] of game.items.entries()) {
        assert.equal(item.sprite,"item-battery");
        assert.ok(Math.hypot(item.x-game.switch.x,item.y-game.switch.y) >= .22);
        for (const other of game.items.slice(index+1)) {
          assert.ok(Math.hypot(item.x-other.x,item.y-other.y) >= .16);
        }
        assert.equal(game.blocked(item.x,item.y,game.radius),false);
        assert.ok(route(game,item).length > 0);
      }
    }
  }
});


test("the final stage drops one snake and adds a second scorpion", () => {
  const {game} = fixture();
  for (const [i, counts] of [[1,0],[3,0],[3,1],[2,2]].entries()) {
    game.loadLevel(i+1);
    assert.deepEqual(["enemy-snake","enemy-scorpion"].map(
      sprite => game.enemies.filter(e => e.sprite === sprite).length
    ), counts);
  }
});

test("four-level migration resets only the two adventure discoveries and runs once", async () => {
  const key = "nai_world_state_dex_v2";
  const storage = new Map([[key, JSON.stringify({lamp:["light","egg_nightmare","egg_flawless"]})]]);
  const descriptor = Object.getOwnPropertyDescriptor(globalThis,"localStorage");
  Object.defineProperty(globalThis,"localStorage", {
    configurable:true,
    value:{getItem:key=>storage.get(key) ?? null,setItem:(key,value)=>storage.set(key,value)},
  });
  try {
    const {CommunityStore} = await import("../js/community.js");
    assert.deepEqual([...new CommunityStore().stateDex.lamp],["light"]);
    storage.set(key,JSON.stringify({lamp:["light","egg_flawless"]}));
    assert.deepEqual([...new CommunityStore().stateDex.lamp],["light","egg_flawless"]);
  } finally {
    if (descriptor) Object.defineProperty(globalThis,"localStorage",descriptor);
    else delete globalThis.localStorage;
  }
});


test("the upper snake pursues within its corridor and patrols past the mug", () => {
  for (const [w,h] of [[1280,800],[390,844],[844,390]]) {
    const {game} = fixture(w,h);
    game.loadLevel(2);
    game.update(1);
    const snake = game.enemies[1];
    game.player = {x:snake.x,y:.19};
    game.update(.1);
    assert.ok(snake.y > .16);

    // Wait across the mug from the snake. It must return to both patrol endpoints.
    game.player = {x:.30,y:.33};
    let turns = 0;
    for (let i=0;i<1800;i++) {
      const forward = snake.forward;
      game.update(1/60);
      assert.equal(game.blocked(snake.x,snake.y,game.radius),false);
      if (snake.forward !== forward) turns++;
    }
    assert.ok(turns >= 2);
  }
});
