const assert = require('node:assert/strict');
const test = require('node:test');
const surface = require('../chapter3-temple-surface.js');

function arrive(state, control, direction = 1, dx = 0) {
  const tops = surface.controls.map(item => surface.buttonY(item, state));
  const top = surface.buttonY(control, state);
  return surface.buttonContact(state, { x: control.x + dx, y: top + 2, vy: direction }, top - 2, tops);
}

for (const control of surface.controls) {
  test(`${control.id}: a downward landing and hammer contact activate the same mechanism`, () => {
    const stepped = surface.create();
    const hammered = surface.create();
    if (control.id === 'high') {
      for (const state of [stepped, hammered]) state.platform.y = state.liftGoal = surface.lift.high;
    }
    const top = surface.buttonY(control, stepped);
    const contact = arrive(stepped, control);
    assert.equal(contact.entered, true);
    assert.ok(contact.y > top);
    const disk = surface.strikeFoot(control, hammered) - (1100 - 479) * .093;
    assert.equal(surface.strike(hammered, { x: control.x - 5, y: disk - 5, w: 10, h: 10 }), true);
    assert.equal(stepped.liftGoal, hammered.liftGoal);
    assert.equal(stepped.gateOpening, hammered.gateOpening);
    for (let frame = 0; frame < 110; frame++) surface.step(stepped);
    assert.equal(arrive(stepped, control).entered, false);
    assert.equal(stepped.liftGoal, hammered.liftGoal);
    assert.equal(stepped.impact, null);
  });
}

test('walking into the button from the side or rising through it does not trigger it', () => {
  const state = surface.create();
  const control = surface.controls[0];
  assert.equal(arrive(state, control, -1), null);
  assert.equal(arrive(state, control, 1, 23), null);
  const tops = surface.controls.map(item => surface.buttonY(item, state));
  assert.equal(surface.buttonContact(state, { x: control.x, y: 470, vy: 1 }, 469, tops), null);
  assert.equal(state.liftGoal, surface.lift.low);
});

test('the lowered and raised gate block and release both travel directions', () => {
  const state = surface.create();
  const { x, y } = surface.gate;
  assert.ok(surface.crossGate(state, x - 200, x, y, 90, 21) < x);
  assert.ok(surface.crossGate(state, x + 200, x, y, 90, 21) > x);
  const control = surface.controls.find(item => item.kind === 'gate');
  arrive(state, control);
  for (let frame = 0; frame < 65; frame++) surface.step(state);
  assert.equal(surface.crossGate(state, x - 200, x, y, 90, 21), x);
  assert.equal(surface.crossGate(state, x + 200, x, y, 90, 21), x);
});

test('formal A43 draws the moving button below the rim and moves the standing surface by 46 source pixels', () => {
  const room=surface.create();
  const control=surface.controls[0];
  const idleY=surface.buttonY(control,room);
  const names=['strikeBase','strikeSocket','strikeButton','strikeButtonActive','strikeSocketFront'];
  const drawings=[];
  const art=Object.fromEntries(names.map(name=>[name,{name,naturalWidth:1200,naturalHeight:1200}]));
  const ctx={
    save(){}, restore(){}, beginPath(){}, rect(){}, clip(){},
    drawImage(image,x,y){drawings.push({name:image.name,x,y});}
  };
  surface.draw(ctx,art,room,2980,250);
  const idle=drawings.find(({name})=>name==='strikeButton');
  assert.ok(idle);
  drawings.length=0;
  const contact=arrive(room,control);
  surface.draw(ctx,art,room,2980,250);
  const pressed=drawings.find(({name})=>name==='strikeButtonActive');
  const front=drawings.findIndex(({name})=>name==='strikeSocketFront');
  assert.ok(drawings.indexOf(pressed)<front);
  assert.ok(Math.abs(contact.y-idleY-46*.093)<1e-6);
  assert.ok(Math.abs(pressed.y-idle.y-46*.093)<1e-6);
});

test('formal A45 masks the lifted panel and draws the front column in a separate pass', () => {
  const names=['gateRearV11','gatePanelV11','gateMaskV11','gateLintelV11','gateFrontV11'];
  const art=Object.fromEntries(names.map(name=>[name,{name,naturalWidth:1000,naturalHeight:1570}]));
  const maskCalls=[], sceneCalls=[], columnBounds=new Map();
  const panel={
    clearRect(){},
    globalCompositeOperation:'source-over',
    drawImage(image,x,y){maskCalls.push([image.name,x,y,this.globalCompositeOperation]);}
  };
  const layer={name:'masked panel',getContext:()=>panel};
  const ctx={
    canvas:{ownerDocument:{createElement:()=>layer}},
    drawImage(image,x,y,w,h){
      sceneCalls.push(image.name);
      columnBounds.set(image.name,{y,h});
    }
  };
  const room=surface.create();
  room.gateTravel=729;
  surface.draw(ctx,art,room,4650,520);
  assert.deepEqual(maskCalls,[
    ['gatePanelV11',0,-740,'source-over'],
    ['gateMaskV11',0,0,'destination-in']
  ]);
  assert.deepEqual(sceneCalls,['gateRearV11','masked panel','gateLintelV11']);
  surface.drawGateForeground(ctx,art,4650,520);
  assert.equal(sceneCalls.at(-1),'gateFrontV11');
  const rear=columnBounds.get('gateRearV11'), front=columnBounds.get('gateFrontV11');
  assert.ok(Math.abs(rear.y+730*rear.h/1570-(front.y+730*front.h/1570))<1e-6);
  assert.ok(Math.abs(rear.y+1461*rear.h/1570-surface.gate.y)<1e-6);
  assert.ok(Math.abs(front.y+1521*front.h/1570-surface.gate.y)<1e-6);
});
