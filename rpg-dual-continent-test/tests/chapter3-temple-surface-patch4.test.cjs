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
    const top = surface.buttonY(control, stepped);
    const contact = arrive(stepped, control);
    assert.equal(contact.entered, true);
    assert.ok(contact.y > top);
    const disk = surface.strikeFoot(control, hammered) - (1100 - 479) * .093;
    assert.equal(surface.strike(hammered, { x: control.x - 5, y: disk - 5, w: 10, h: 10 }), true);
    assert.equal(stepped.liftGoal, hammered.liftGoal);
    assert.deepEqual(stepped.gates, hammered.gates);
    assert.deepEqual(stepped.crusher, hammered.crusher);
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
  assert.equal(arrive(state, control, 1, 45), null); // entirely outside the approved 86px body
  const atEdge=surface.create();
  assert.ok(arrive(atEdge,control,1,42)?.entered);
  const tops = surface.controls.map(item => surface.buttonY(item, state));
  assert.equal(surface.buttonContact(state, { x: control.x, y: 470, vy: 1 }, 469, tops), null);
  assert.equal(state.liftGoal, surface.lift.low);
});

test('both gate controls reopen and close their own doorway without toggling the other', () => {
  const state = surface.create();
  const wait=hero=>{for(let frame=0;frame<65;frame++)surface.step(state,hero);};
  for(const gate of surface.gates){
    const {x,y}=gate;
    const [outside,inside]=surface.controls.filter(item=>item.target===gate.id);
    const other=surface.gates.find(door=>door!==gate);
    assert.ok(surface.crossGate(state,x-200,x,y,90,21)<x);
    assert.ok(surface.crossGate(state,x+200,x,y,90,21)>x);
    arrive(state,outside);
    wait();
    assert.equal(surface.crossGate(state,x-200,x,y,90,21),x);
    assert.equal(surface.crossGate(state,x+200,x,y,90,21),x);
    assert.equal(state.gates[other.id].travel,0);
    arrive(state,inside);
    wait({x,y,height:90,halfWidth:21});
    assert.equal(surface.crossGate(state,x,x+150,y,90,21),x+150);
    assert.ok(state.gates[gate.id].travel>0);
    wait();
    assert.equal(state.gates[gate.id].travel,0);
    assert.ok(surface.crossGate(state,x-200,x,y,90,21)<x);
  }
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
  room.gates[surface.gate.id].travel=729;
  surface.draw(ctx,art,room,4650,520);
  assert.deepEqual(sceneCalls,['gateRearV11','gateLintelV11']);
  sceneCalls.push('actors');
  surface.drawGateForeground(ctx,art,room,4650,520);
  assert.deepEqual(maskCalls,[
    ['gatePanelV11',0,-740,'source-over'],
    ['gateMaskV11',0,0,'destination-in']
  ]);
  assert.deepEqual(sceneCalls,['gateRearV11','gateLintelV11','actors','masked panel','gateFrontV11']);
  const rear=columnBounds.get('gateRearV11'), front=columnBounds.get('gateFrontV11');
  assert.deepEqual(rear,front);
  assert.ok(Math.abs(rear.y+1461*rear.h/1570-surface.gate.y)<1e-6);
  const frontRim=front.y+1527*front.h/1570;
  assert.ok(frontRim>=surface.gate.y+28&&frontRim<=surface.gate.y+29);
});

test('both full A45 masks render in the same frame at independent heights', () => {
  const names=['gateRearV11','gatePanelV11','gateMaskV11','gateLintelV11','gateFrontV11'];
  const art=Object.fromEntries(names.map(name=>[name,{name,naturalWidth:1000,naturalHeight:1570}]));
  const masks=[], draw=[];
  const ownerDocument={createElement(){
    return {name:'mask',ownerDocument,getContext:()=>({
      clearRect(){},drawImage(img,x,y){if(img.name==='gatePanelV11')masks.push(y);}
    })};
  }};
  const ctx={canvas:{ownerDocument},drawImage(img,x,y,w,h){draw.push({name:img.name,x,y,w,h});}};
  const state=surface.create();
  state.gates[surface.gates[1].id].travel=729;
  surface.draw(ctx,art,state,4690,1100);
  surface.drawGateForeground(ctx,art,state,4690,1100);
  assert.deepEqual(masks,[-0,-740]);
  const rear=draw.filter(x=>x.name==='gateRearV11');
  const front=draw.filter(x=>x.name==='gateFrontV11');
  assert.equal(rear.length,2);
  assert.deepEqual(rear.map(({x,y,w,h})=>[x,y,w,h]),front.map(({x,y,w,h})=>[x,y,w,h]));
});
