const assert = require('node:assert/strict');
const test = require('node:test');
const {create,stepSwarm,attach,stepGuard,infect,stepParasite,cure,parasiteRules} = require('../chapter3-temple-encounters.js');
const {visitShrine,activateAltar} = require('../chapter3-temple-encounters.js');

test('the swarm warns first and contacts the player only once per attack', () => {
  const swarm = create().swarms[0];
  const player = {x:swarm.x+41,y:swarm.y};
  assert.equal(stepSwarm(swarm,player),false);
  assert.equal(swarm.phase,'warning');
  let hits=0;
  for(let frame=0;frame<85;frame++){
    if(stepSwarm(swarm,player))hits++;
  }
  assert.equal(hits,1);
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

test('either visit order opens the altar and the saved mark cannot be awarded twice', () => {
  for(const [first,second] of [['pompom','eric'],['eric','pompom']]){
    const progress={};
    assert.equal(activateAltar(progress),false);
    assert.equal(visitShrine(progress,first),true);
    assert.equal(visitShrine(progress,first),false);
    assert.equal(activateAltar(progress),false);
    assert.equal(visitShrine(progress,second),true);
    assert.equal(activateAltar(progress),true);
    const restored=JSON.parse(JSON.stringify(progress));
    assert.equal(restored.mark,true);
    assert.equal(activateAltar(restored),false);
  }
});
