const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const vm=require('node:vm');
const source=readFileSync(join(__dirname,'../chapter3-temple.js'),'utf8');
test('First well trap waits for downward crossing and persists before RPG',()=>{
  const begin=source.indexOf('    const atWell=');
  const end=source.indexOf("\n  if(scene==='under')",begin);
  const state={};
  const calls=[];
  const ctx={p:{x:1210,y:450,vy:1},oldY:449,HALL_TRAP:1190,HALL_EXIT:1380,HALL_RETURN:1445,floor:470,
    pressed:{},templeState:()=>state,persistTemple:()=>calls.push('saved'),sfxPlay:()=>calls.push('sound'),
    rpgLine:()=>null,dialog:()=>calls.push('dialog'),enterWell:()=>calls.push('reentry')};
  const update=new vm.Script('(function(){'+source.slice(begin,end).trimEnd().slice(0,-1)+'})()');
  update.runInNewContext(ctx);
  assert.deepEqual(calls,[]);
  ctx.oldY=470.55;ctx.p.y=471.65;
  update.runInNewContext(ctx);
  assert.equal(state.wellOpened,true);
  assert.deepEqual(calls,['saved','sound','dialog']);
  ctx.p.y=483;
  update.runInNewContext(ctx);
  assert.deepEqual(calls,['saved','sound','dialog','reentry']);
});
const flight=require('../chapter3-temple-flight.js');
test('Balloon bundle has one grip and caps drawing without changing inventory',()=>{
  const begin=source.indexOf('function drawInflationBalloon(');
  const end=source.indexOf('function stall(',begin);
  const calls=[];
  const ctx={img:{ball_H:{},ball_He:{},ball_U:{},floatPose:{naturalHeight:470}},
    assetReady:Boolean,flight,player:{w:60},HERO_DRAW_SCALE:2,HERO_FOOT_ANCHOR_Y:.883,HERO_DRAW_OFFSET_Y:0,
    line:(...args)=>calls.push(['line',...args]),sprite:(...args)=>calls.push(['sprite',...args])};
  vm.runInNewContext(source.slice(begin,end),ctx);
  for(const gas of ['H','He','U'])for(const face of [-1,1])for(const count of [0,1,2,3,4,5,6,10,20,40]){
    calls.length=0;ctx.drawBalloonBundle(100,300,face,gas,count);
    const lines=calls.filter(row=>row[0]==='line');
    const sprites=calls.filter(row=>row[0]==='sprite');
    assert.equal(lines.length,Math.min(count,6));
    assert.equal(sprites.length,Math.min(count,6));
    assert.ok(lines.every(row=>Math.abs(row[3]-100-face*80*120/470)<.001));
    assert.ok(lines.every(row=>row[4]===lines[0][4]));
    assert.ok(sprites.every(row=>row[1]==='ball_'+gas&&row[4]===44));
  }
  assert.deepEqual(flight.visible(6).map(([,y])=>y<-80?'top':y<-48?'middle':'bottom'),
    ['top','middle','middle','bottom','bottom','bottom']);
});

test('One lift model sets basic float, all three signs and well preparation',()=>{
  assert.equal(flight.equivalent,100);
  const standard=(gas,n)=>flight.lift(gas,Array(n).fill(1),n);
  assert.equal(flight.enough(standard('H',9),flight.minimum),false);
  assert.equal(flight.enough(standard('H',10),flight.minimum),true);
  assert.equal(flight.enough(standard('H',11),flight.minimum),true);
  assert.equal(flight.enough(standard('He',10),flight.minimum),false);
  assert.equal(flight.lift('H',[1.2,.8,1.1],2),22);
  assert.equal(flight.enough(flight.lift('He',Array(11).fill(.95),11),flight.minimum),false);
  assert.deepEqual(flight.practice.map(points=>['H','He'].map(gas=>flight.count(gas,points))),
    [[11,12],[12,13],[13,14]]);
  assert.deepEqual(flight.practice.map(flight.normalHeight),[147,188,229]);
  assert.equal(flight.heatLoss.H,'accident');
  assert.equal(flight.heatLoss.He,'one-balloon');
  assert.equal(flight.enough(standard('He',17-2),flight.well),true);
  assert.equal(flight.enough(standard('He',16-2),flight.well),false);
  assert.ok(flight.flightFrames(150)*flight.wellSpeed(150)>470-75);
});

test('Flight calculator handles four operations without executing text',()=>{
  for(const [expression,result] of [['11+6',17],['15−2',13],['17×10',170],['150÷10',15],
    ['2+3×4',14],['6--2',8],['2+.5',2.5],['2/0',null],['4×',null],['Math.PI',null]]){
    assert.equal(flight.calculate(expression),result,expression);
  }
});

test('A previous ledge cannot bypass the next wall, and each torch applies the same model',()=>{
  const walls=[{x:2200,height:135},{x:2390,height:170},{x:2590,height:219}]
    .map((wall,i)=>({...wall,required:flight.practice[i]}));
  const scope={WALLS:walls,WALL_WIDTH:28,floor:470,attached:true,flightGas:'He',
    flightCount:14,flight,capacity:(_gas,n)=>n*10};
  vm.runInNewContext(source.slice(source.indexOf('function crossingWall('),source.indexOf('function moveToSafe(')),scope);
  for(const [index,{x,height}] of walls.entries()){
    scope.flightCount=11+index;
    assert.equal(scope.crossingWall(x-11,x-7,470-height-10),x-9);
    scope.flightCount++;
    assert.equal(scope.crossingWall(x-11,x-7,470-height-10),x-7);
  }
  const hits=[];
  Object.assign(scope,{wellFlying:true,wellHeatSeen:new Set(),WELL_HEAT:[{level:358},{level:237}],
    p:{y:355},flightGas:'H',injury:gas=>hits.push(gas),popFlightBalloon:()=>{scope.flightCount--;},
    releaseFlight:()=>hits.push('released'),notify:()=>{}});
  vm.runInNewContext(source.slice(source.indexOf('function heatCheck('),source.indexOf('function rpgLine(')),scope);
  scope.heatCheck(360,1050);
  assert.deepEqual(hits,['H']);
  scope.wellHeatSeen.clear();scope.flightGas='He';scope.flightCount=17;
  scope.heatCheck(360,1050);scope.heatCheck(360,1050);
  assert.equal(scope.flightCount,16);
  scope.p.y=235;scope.heatCheck(240,1050);
  assert.equal(scope.flightCount,15);
  assert.equal(scope.wellHeatSeen.size,2);
});
