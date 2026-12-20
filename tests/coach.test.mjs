import test from "node:test";
import assert from "node:assert/strict";
import {createCoach} from "../js/coach.js";
import {SnakeArcadeGame} from "../js/scenes/snakeArcade.js";

test("coaching groups days, roles and difficulties separately, practice leaves streak intact",()=>{
  const c=createCoach();
  const buttons=new Set();
  const container={ownerDocument:{createElement(){ return {style:{},remove(){buttons.delete(this)}} }},append(b){buttons.add(b)}};
  for(const k of ["race:1","race:2","yard:mouse:true","yard:cat:true","yard:mouse:false"]){
    for(let i=1;i<=3;i++){
      const count=c.result(k,false,false);
      assert.equal(count,i);
      c.offer(container,count,"cat",[],()=>{});
      assert.equal(buttons.size,i-1);
    }
    assert.equal(c.result(k,true,true),3);
    assert.equal(c.result(k,false,true),3);
    assert.equal(c.result(k,true,false),0);
    c.clear();assert.equal(buttons.size,0);
  }
});

test("snake practice blocks best, unlock, endless and ranking, then restores official play",()=>{
  let wins=0,ends=0;
  const g=new SnakeArcadeGame(null,{onWin:()=>wins++,onRunEnd:()=>ends++});
  for(let i=0;i<3;i++){g.retry();g._triggerBonk(g.segments[0]);}
  assert.equal(g.failures,3);
  g.start(true);
  assert.equal(g.stepInterval,1/3);
  for(let i=0;i<2;i++){g.meat={x:g.segments[0].x+1,y:5};g._step();}
  assert.equal(g.obstacles.length,0);
  function win(){g.score=11;g.meat={x:g.segments[0].x+1,y:5};g._step();assert.equal(g.phase,"won");}
  win();
  assert.equal(g.continueEndless(),false);
  assert.deepEqual([wins,ends,g.bestScore,g.failures],[0,3,0,3]);
  g.start(true);g._triggerBonk(g.segments[0]);
  assert.deepEqual([ends,g.failures],[3,3]);
  g.retry();win();
  assert.deepEqual([wins,ends,g.bestScore,g.failures],[1,4,12,0]);
});
