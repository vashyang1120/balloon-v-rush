const assert = require('node:assert/strict');
const test = require('node:test');
const {
  create,stepSwarm,repelSwarm,protectedBy,swarmHalfWidth,
  attach,stepGuard,infect,stepParasite,cure,parasiteRules,visitShrine
} = require('../chapter3-temple-encounters.js');
const surface = require('../chapter3-temple-surface.js');

test('the first chase gains and loses distance and stops at Pompom’s boundary', () => {
  const [swarm] = create().swarms;
  const player = {x:swarm.x-153,y:470};
  let lastGap=swarm.x-player.x, gaining=false, fallingBack=false, reached;
  for(let frame=0;frame<240&&!reached;frame++){
    player.x=Math.max(248,player.x-3.8);
    reached=stepSwarm(swarm,player,true);
    const gap=swarm.x-player.x;
    if(!protectedBy(player.x)){
      assert.ok(gap>35);
      gaining ||= gap<lastGap;
      fallingBack ||= gap>lastGap;
    }
    lastGap=gap;
  }
  assert.ok(gaining&&fallingBack);
  assert.equal(reached,'pompom');
  assert.equal(protectedBy(swarm.x-swarmHalfWidth),'pompom');
  assert.equal(protectedBy(swarm.x-swarmHalfWidth+1),undefined);
});

test('Eric’s boundary stops the eastern swarm and a blocked swarm patrols to the far end', () => {
  const [,swarm] = create().swarms;
  const player={x:5707,y:470};
  swarm.x=5560;
  let reached;
  for(let frame=0;frame<80&&!reached;frame++)reached=stepSwarm(swarm,player);
  assert.equal(reached,'eric');
  assert.equal(protectedBy(swarm.x+swarmHalfWidth-1),undefined);
  repelSwarm(swarm,-1,swarm.x-10);
  assert.equal(swarm.boundaryHold,0);
  for(let frame=0;frame<300&&swarm.face===-1;frame++)stepSwarm(swarm,{x:5460,y:470});
  assert.equal(swarm.x,swarm.left);
  assert.equal(swarm.face,1);
  stepSwarm(swarm,player);
  assert.ok(swarm.x>swarm.left);
});

test('parasites inflict periodic damage, end lethally, and can be cleared before expiration', () => {
  const state=create();
  assert.equal(infect(state),true);
  assert.equal(infect(state),false);
  const events=Array.from({length:parasiteRules.duration},()=>stepParasite(state)).filter(Boolean);
  assert.deepEqual(events,['tick','tick','tick','tick','tick','death']);
  assert.equal(stepParasite(state),null);
  assert.equal(infect(state),true);
  assert.equal(cure(state),true);
  assert.equal(stepParasite(state),null);
});

for (const [i,type] of ['H','U'].entries()) {
  test(`guard ${i} must expose a weakness, recover, and reach fire before the balloon explodes`, () => {
    const guard = create().guards[i];
    const player = {x:guard.x+45,y:guard.y};
    assert.equal(attach(guard,player,type),false);
    const seen = new Set();
    for(let frame=0;frame<85;frame++){
      stepGuard(guard,player);
      seen.add(guard.phase);
    }
    assert.deepEqual([...seen],['warning','attack','stuck']);
    assert.equal(attach(guard,player,'He'),false);
    assert.equal(attach(guard,player,type),true);
    assert.equal(attach(guard,player,type),false);
    let blast=false;
    for(let frame=0;frame<400&&!blast;frame++){
      blast=stepGuard(guard,{x:0,y:0})==='blast';
      seen.add(guard.phase);
    }
    assert.ok(seen.has('recover'));
    assert.ok(blast);
    assert.ok(guard.x>=guard.fire[0]&&guard.x<=guard.fire[1]);
    assert.equal(stepGuard(guard,player),null);
  });
}

test('either shrine can clear repeat infections without a prior visit to the other shrine', () => {
  for(const id of ['pompom','eric']){
    const state=create();
    const progress={};
    assert.equal(visitShrine(progress,id),true);
    for(let repeat=0;repeat<2;repeat++){
      assert.equal(infect(state),true);
      assert.equal(visitShrine(progress,id),false);
      assert.equal(cure(state),true);
      assert.equal(stepParasite(state),null);
    }
    assert.deepEqual(Object.keys(progress.visits),[id]);
  }
});

test('the pressure control crushes a swarm only when the descending stone reaches it', () => {
  const state=surface.createScarabMechanisms();
  const [swarm]=create().swarms;
  swarm.x=850;
  const {x,y}=surface.scarabControls[0];
  const top=y-surface.scarabButtonHeight;
  assert.equal(surface.scarabButtonContact(state,{x,y:top+1,vy:-1},top-1),null);
  assert.deepEqual(surface.scarabButtonContact(state,{x,y:top+1,vy:2},top-1),{y:top,entered:true});
  assert.equal(surface.stepScarabMechanisms(state,swarm,swarmHalfWidth),false);
  assert.equal(swarm.defeated,undefined);
  for(let i=0;i<20;i++)surface.stepScarabMechanisms(state,swarm,swarmHalfWidth);
  assert.equal(swarm.defeated,true);
  const outside={x:500};
  for(let i=0;i<50;i++)surface.stepScarabMechanisms(state,outside,swarmHalfWidth);
  assert.equal(outside.defeated,undefined);
  assert.equal(state.press.bottom,surface.crusher.rest);
});

test('the two hammer-operated walls confine live scarabs while the raised route stays open', () => {
  const state=surface.createScarabMechanisms();
  const [,swarm]=create().swarms;
  const [,left,right]=surface.scarabControls;
  for(const {x,y} of [left,right])assert.equal(surface.scarabStrike(state,{x:x-12,y:y-28,w:24,h:22}),true);
  for(let i=0;i<30;i++)surface.stepScarabMechanisms(state,null,swarmHalfWidth);
  const bounds=surface.scarabWallBounds(state,swarm.x,swarm.left,swarm.right,swarmHalfWidth);
  assert.ok(bounds.left>swarm.left&&bounds.right<swarm.right);
  for(let i=0;i<360;i++){
    stepSwarm(swarm,{x:0,y:0},false,bounds);
    assert.ok(swarm.x>=bounds.left&&swarm.x<=bounds.right);
  }
  const wall=surface.scarabWalls[0].x;
  assert.ok(surface.crossScarabWalls(state,wall-45,wall+5,470,18)<wall);
  assert.equal(surface.crossScarabWalls(state,wall-45,wall+5,349,18),wall+5);
  assert.equal(surface.scarabStrike(state,{x:right.x-12,y:right.y-28,w:24,h:22}),true);
  for(let i=0;i<30;i++)surface.stepScarabMechanisms(state,null,swarmHalfWidth);
  assert.ok(surface.scarabWallBounds(state,swarm.x,swarm.left,swarm.right,swarmHalfWidth).right>bounds.right);
});
