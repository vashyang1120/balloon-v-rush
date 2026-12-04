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
  const art={naturalWidth:134,naturalHeight:154};
  const ctx={img:{ball_H:art,ball_He:art,ball_U:{naturalWidth:240,naturalHeight:233},floatPose:{naturalHeight:470}},
    assetReady:Boolean,flight,player:{w:60},HERO_DRAW_SCALE:2,HERO_FOOT_ANCHOR_Y:.883,HERO_DRAW_OFFSET_Y:0,
    g:{save(){},restore(){},beginPath(){},moveTo:(...args)=>calls.push(['tie',...args]),
      bezierCurveTo:(...args)=>calls.push(['curve',...args]),stroke(){},
      drawImage:(...args)=>calls.push(['art',...args])}};
  vm.runInNewContext(source.slice(begin,end),ctx);
  for(const gas of ['H','He','U'])for(const face of [-1,1])for(const count of [0,1,2,3,4,5,6,10,12,14,16,40]){
    calls.length=0;ctx.drawBalloonBundle(100,300,face,gas,count);
    const curves=calls.filter(row=>row[0]==='curve');
    const drawn=calls.filter(row=>row[0]==='art');
    assert.equal(curves.length,Math.min(count,6));
    assert.equal(drawn.length,Math.min(count,6));
    assert.ok(curves.every(row=>Math.abs(row[5]-100-face*80*120/470)<.001));
    assert.ok(curves.every(row=>row[6]===curves[0][6]));
    assert.ok(calls.findIndex(row=>row[0]==='art')>calls.findLastIndex(row=>row[0]==='curve')||!count);
  }
  assert.notDeepEqual(flight.visible(6,'He'),flight.visible(6,'U'));
  for(const gas of ['H','He','U']){
    const rows=flight.visible(6,gas);
    assert.equal(rows.filter(([,y])=>y<-60).length,1);
    assert.equal(rows.filter(([,y])=>y>=-60&&y<-32).length,2);
    assert.equal(rows.filter(([,y])=>y>=-32).length,3);
  }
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

test('Temple purchases consume pending coins first and settlement credits only the remainder once',()=>{
  const first={x:125},second={x:280};
  const saved={}, inventory={coins:20,roundBalloon:4};
  const scope={playerInventory:inventory,player:{hp:2,maxHp:3},done:false,p:{},
    collectedCoins:new Map([[first,3],[second,5]]),freeRounds:2,
    templeState:()=>saved,c2Flow:()=>saved,unlocked:{},tankGas:{},sizes:{},elapsedSec:12,
    currentRunStats:{},score:8,saveInventory:()=>true,
    play(){},notify(){},releaseEquip(){},releaseAction(){},releaseFlight(){},sfxOnLevelClear(){},
    window:{},populateResultPanel(){},showResultButtons(){},
    document:{getElementById:()=>({dataset:{}})}};
  const start=source.indexOf('function pendingCoins('), end=source.indexOf('function beginInflate(',start);
  const buy=source.indexOf('function purchase('),afterBuy=source.indexOf('const shop=',buy);
  const clear=source.indexOf('function win()'),afterClear=source.indexOf('\nfunction ',clear+1);
  vm.runInNewContext(source.slice(start,end)+source.slice(buy,afterBuy)+source.slice(clear,afterClear),scope);
  assert.equal(scope.availableCoins(),28);
  scope.purchase(4,()=>true);
  assert.equal(inventory.coins,20);
  assert.equal(scope.availableCoins(),24);
  assert.equal(saved.spentStageCoins[125],3);
  assert.equal(saved.spentStageCoins[280],1);
  assert.equal(saved.pendingStageCoins[280],4);
  scope.saveSpentRound();
  assert.equal(scope.availableRounds(),5);
  assert.equal(inventory.roundBalloon,4);
  assert.equal(saved.freeRounds,1);
  scope.win();
  scope.win();
  assert.equal(inventory.coins,24);
  assert.equal(saved.stage35Clears,1);
  assert.deepEqual(Object.keys(saved.pendingStageCoins),[]);
  assert.equal(saved.freeRounds,0);
});

test('A09 cover scale uses the A02 visible opening rather than the collision gap',()=>{
  const painted=[], terrain=[];
  const art={naturalWidth:600,naturalHeight:145},well={naturalWidth:1448,naturalHeight:1050};
  const scope={img:{well_hay_cover:art},assetReady:Boolean, HALL_END:1830,
    WELL_COLUMN_WIDTH:224,STONE_ART_SCALE:110/422,
    wellEntranceFrame:()=>({image:well,width:320,height:274,top:11,overlap:0,trim:54}),
    drawTerrainStrip:(...args)=>terrain.push(args),
    g:{save(){},beginPath(){},rect(){},clip(rule){assert.equal(rule,'evenodd');},restore(){},
      drawImage(...args){painted.push(args);}}};
  vm.runInNewContext(source.slice(source.indexOf('function drawHallGround('),source.indexOf('function stone(',source.indexOf('function drawHallGround('))),scope);
  scope.drawHallGround(1285,470,0,1830,true);
  const [image,x,y,w,h]=painted.at(-1);
  assert.equal(image,art);
  assert.ok(w>170&&w<220);
  assert.equal(x,1285-w/2);
  assert.equal(h,w*145/600);
  assert.equal(y+h,483);
  assert.ok(terrain[2][2]>116);
  painted.length=0;
  scope.drawHallGround(1285,470,0,1830,false);
  assert.ok(painted.every(draw=>draw[0]===well));
});
