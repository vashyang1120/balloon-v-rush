const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const vm=require('node:vm');
const source=readFileSync(join(__dirname,'../chapter3-temple.js'),'utf8');
test('First well trap waits for downward crossing and persists before RPG',()=>{
  const begin=source.indexOf('    const atWell=');
  const end=source.indexOf('    if(p.y>565)',begin);
  const state={};
  const calls=[];
  const ctx={p:{x:1285,y:450,vy:1},oldY:449,HALL_TRAP:1227,HALL_EXIT:1343,HALL_RETURN:1445,floor:470,
    scarabLesson:null,dungeonEncounter:{swarms:[{}]},encounters:{setWestSwarmTerrain:(swarm,opened)=>{assert.equal(opened,true);calls.push('terrain');}},
    pressed:{},templeState:()=>state,persistTemple:()=>calls.push('saved'),sfxPlay:()=>calls.push('sound'),
    rpgLine:()=>null,dialog:()=>calls.push('dialog'),enterWell:()=>calls.push('reentry')};
  const open=source.slice(source.indexOf('function openWellFor('),source.indexOf('function pendingCoins('));
  const update=new vm.Script(open+'(function(){'+source.slice(begin,end)+'})()');
  update.runInNewContext(ctx);
  assert.deepEqual(calls,[]);
  ctx.oldY=470.55;ctx.p.y=471.65;
  update.runInNewContext(ctx);
  assert.equal(state.wellOpened,true);
  assert.equal(state.wellOpenedBy,'trap');
  assert.deepEqual(calls,['terrain','saved','sound','dialog']);
  ctx.p.y=483;
  update.runInNewContext(ctx);
  assert.deepEqual(calls,['terrain','saved','sound','dialog','reentry']);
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
  assert.equal(flight.equivalent,1000);
  const standard=(gas,n)=>flight.lift(gas,Array(n).fill(1),n);
  for(const gas of ['H','He','U']){
    const minimum=gas==='He'?4:3;
    assert.equal(flight.count(gas,flight.minimum),minimum);
    assert.equal(flight.enough(standard(gas,minimum-1),flight.minimum),false);
    assert.equal(flight.enough(standard(gas,minimum),flight.minimum),true);
    assert.ok(flight.flightFrames(standard(gas,minimum+1))>flight.flightFrames(standard(gas,minimum)));
  }
  assert.equal(flight.lift('H',[1.2,.8,1.1],2),24);
  assert.equal(flight.enough(flight.lift('He',[1.25,1.25,.9],3),flight.minimum),false);
  assert.equal(flight.enough(flight.lift('He',Array(4).fill(.84),4),flight.minimum),true);
  assert.equal(flight.enough(flight.lift('H',[1.4,1.4],2),flight.minimum),false);
  assert.equal(flight.enough(flight.lift('H',[1.42,1.42],2),flight.minimum),true);
  assert.deepEqual([135,170,219].map(height=>['H','He'].map(gas=>flight.wallCount(gas,height))),
    [[4,5],[6,7],[8,10]]);
  assert.equal(flight.count('H',flight.well),10);
  assert.equal(flight.count('He',flight.well),12);
  assert.equal(flight.heatLoss.H,'accident');
  assert.equal(flight.heatLoss.He,'one-balloon');
  assert.equal(flight.enough(standard('He',14-2),flight.well),true);
  assert.equal(flight.enough(standard('He',13-2),flight.well),false);
  assert.ok(flight.flightFrames(flight.well)*flight.wellSpeed(flight.well)>470-75);
});

test('Green inflation and legacy sizes share the posted standard lift',()=>{
  for(const [gas,points] of Object.entries(flight.pointsPerBalloon)){
    assert.equal(flight.lift(gas,[24/34,1,44/34],3),points*3);
    if(gas==='U')continue;
    assert.equal(flight.lift(gas,[23.999/34,53/34],2),0);
    assert.ok(flight.lift(gas,[44.01/34],1)>points);
    for(const height of [135,170,219]){
      const count=flight.wallCount(gas,height);
      assert.equal(flight.clearsWall(flight.lift(gas,Array(count).fill(24/34),count),height),true);
      assert.equal(flight.clearsWall(flight.lift(gas,Array(count-1).fill(44/34),count-1),height),false);
    }
  }
  assert.equal(flight.lift('He',Array(12).fill(24/34),12),flight.well);
});

test('Inflation boundary keeps every usable green and orange balloon and pops at red',()=>{
  const evaluate=(charge)=>{
    const saved={};
    const scope={
      charge,inflating:true,chargePractice:false,GOOD_MIN:24,GOOD_MAX:44,BURST_CHARGE:53,
      FULL_CHARGE:34,inflateGas:'H',inflateOutlet:()=>({x:0,y:0}),
      sfxLoop(){},inflationSound:null,persistTemple(){},inflatePop(){saved.popped=true;},
      notify(){},templeState:()=>saved
    };
    vm.runInNewContext(source.slice(source.indexOf('function finishInflate('),
      source.indexOf('function collectInflatedBalloon('))+'\nfinishInflate();',scope);
    return saved;
  };
  assert.equal(evaluate(23.999).pendingBalloon,undefined);
  for(const amount of [24,44,44.001,52.999]){
    const saved=evaluate(amount);
    assert.equal(saved.pendingBalloon.size,amount/34);
    assert.equal(saved.popped,undefined);
  }
  assert.equal(evaluate(53).popped,true);
  assert.equal(evaluate(53).pendingBalloon,undefined);
});

test('Flight calculator handles four operations without executing text',()=>{
  for(const [expression,result] of [['11+6',17],['15−2',13],['17×10',170],['150÷10',15],
    ['2+3×4',14],['6--2',8],['2+.5',2.5],['2/0',null],['4×',null],['Math.PI',null]]){
    assert.equal(flight.calculate(expression),result,expression);
  }
});

test('A previous ledge cannot bypass the next wall, and each torch applies the same model',()=>{
  const walls=[{x:2200,height:135},{x:2390,height:170},{x:2590,height:219}];
  const scope={WALLS:walls,WALL_WIDTH:28,floor:470,attached:true,flightGas:'He',
    flightCount:14,flight,capacity:(_gas,n)=>n*10};
  vm.runInNewContext(source.slice(source.indexOf('function crossingWall('),source.indexOf('function moveToSafe(')),scope);
  for(const {x,height} of walls){
    scope.flightCount=flight.wallCount('He',height)-1;
    assert.equal(scope.crossingWall(x-11,x-7,470-height-10),x-9);
    scope.flightCount++;
    assert.equal(scope.crossingWall(x-11,x-7,470-height-10),x-7);
  }
  const hits=[];
  Object.assign(scope,{wellFlying:true,wellHeatSeen:new Set(),WELL_HEAT:[{level:358,side:-1},{level:237,side:1}],
    nearWell:()=>true,START:1050,WELL_TORCH_INSET:35,torchFlameBounds:({x,y})=>({left:x-15,right:x+15,top:y-55,bottom:y-13}),
    p:{x:1050,y:355},flightGas:'H',wellTorchContact:()=>({x:1000,y:246}),injury:gas=>hits.push(gas),popFlightBalloon:()=>{scope.flightCount--;},
    releaseFlight:()=>hits.push('released'),notify:()=>{}});
  vm.runInNewContext(source.slice(source.indexOf('function heatCheck('),source.indexOf('function rpgLine(')),scope);
  scope.heatCheck(360,1050);
  assert.deepEqual(hits,['H']);
  scope.wellHeatSeen.clear();scope.flightGas='He';scope.flightCount=14;
  scope.heatCheck(360,1050);scope.heatCheck(360,1050);
  assert.equal(scope.flightCount,13);
  scope.p.y=235;scope.heatCheck(240,1050);
  assert.equal(scope.flightCount,12);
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
    window:{},populateResultPanel(){},scene:'under',exitSummary:{},
    document:{getElementById:()=>({dataset:{},style:{},firstChild:{},querySelector:()=>({}),prepend(){}})}};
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

test('A09 alone covers the A17 opening and disappears from the open well',()=>{
  const painted=[], terrain=[];
  const art={naturalWidth:600,naturalHeight:145},well={naturalWidth:1448,naturalHeight:1050};
  const scope={img:{well_hay_cover:art},assetReady:Boolean, HALL_END:1830,
    WELL_COLUMN_WIDTH:224,ORIGINAL_WELL_OPENING:170,GROUND_ART_TOP:44,STONE_ART_SCALE:110/422,surface,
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
  assert.ok(y<470&&y+h>470);
  assert.equal(terrain.length,2);
  assert.ok(terrain.every(([x,,w])=>x+w<1285||x>1285));
  painted.length=0;
  scope.drawHallGround(1285,470,0,1830,false);
  assert.ok(painted.every(draw=>draw[0]===well));
});


test('Approved accident timing covers the eight frames and medical sequence',()=>{
  const model=require('../chapter3-temple-accident.js');
  assert.equal(model.blastMs,1040);
  assert.deepEqual([0,55,120,195,300,430,600,800].map(model.frameAt),[0,1,2,3,4,5,6,7]);
  assert.deepEqual([0,1040,1480,2730,4230,5330,7080].map(t=>model.stage(t).name),
    ['blast','hurt','arrival','loading','departure','transport','room']);
  for(const x of [905,1050,3240,4580]){
    const options=[{x:0,y:470,w:2840},{x:3370,y:470,w:540},{x:4690,y:470,w:720}];
    const car=model.parking(options,x,x-380,960);
    const floor=options.find(surface=>car.center>=surface.x&&car.center<=surface.x+surface.w);
    assert.ok(floor);
    for(const axle of [434,1152]){
      const wheel=car.center+(axle-768)*.23*car.face;
      assert.ok(wheel>=floor.x&&wheel<=floor.x+floor.w);
    }
    assert.equal(car.y,floor.y);
  }
});

test('Revision 7 accident histories keep merchant disguise and exterior dialogue independent',()=>{
  const model=require('../chapter3-temple-accident.js');
  const vendorSource=source.slice(source.indexOf('function vendorDisguised('),source.indexOf('function vendorDisguised(')+170);
  const getDisguise=vm.runInNewContext(vendorSource.split('\n')[0]+';vendorDisguised');
  for(const [history,disguised,H,U] of [
    [{},false,'H','U'],[{H:1},false,null,'mixed'],[{U:1},true,'mixed',null],
    [{H:1,U:1},true,null,null],[{H:3},false,null,'mixed'],[{U:1,H:2},true,null,null]
  ]){
    assert.equal(getDisguise(history),disguised);
    assert.equal(model.retryKind(history,'H'),H);
    assert.equal(model.retryKind(history,'U'),U);
  }
});

test('Revision 7 explosion peak covers the measured bounds without shifting its anchor',()=>{
  const {blastSize,drawBlast}=require('../chapter3-temple-accident.js');
  for(const [at,bounds] of [
    [{x:993,y:244},{left:1002,right:1150,top:162,bottom:358}],
    [{x:1103,y:249},{left:970,right:1086,top:146,bottom:381}]
  ]){
    const size=blastSize(at,bounds);
    assert.ok(at.x-218*size/512<bounds.left&&at.x+214*size/512>bounds.right);
    assert.ok(at.y-203*size/512<bounds.top&&at.y+193*size/512>bounds.bottom);
    const calls=[];
    drawBlast({save(){},restore(){},drawImage(...args){calls.push(args);}},
      {accidentSheet:1,accidentWave:2},at,205,size);
    assert.equal(calls[0][5]+size/2,at.x);
    assert.equal(calls[0][6]+size/2,at.y);
    assert.equal(calls.length,2);
  }
});

const surface=require('../chapter3-temple-surface.js');
test('Surface stone slab collision follows the visible rising panel',()=>{
  const state=surface.create(), x=surface.gate.x;
  assert.ok(surface.crossGate(state,x-170,x,470,80,30)<x-140);
  assert.ok(surface.crossGate(state,x+170,x,470,80,30)>x+140);
  const control=surface.controls.find(c=>c.id==='gate'&&c.target===surface.gate.id);
  const strike=()=>{const y=surface.strikeFoot(control,state)-(1100-479)*.093;
    return surface.strike(state,{x:control.x-3,y:y-3,w:6,h:6});};
  assert.equal(strike(),true);
  surface.step(state);
  assert.ok(surface.crossGate(state,x-170,x,470,80,30)<x);
  for(let i=0;i<63;i++)surface.step(state);
  assert.equal(state.gates[surface.gate.id].travel,729);
  assert.equal(surface.crossGate(state,x-170,x,470,80,30),x);
  assert.equal(state.gates[surface.gates[1].id].travel,0);
  assert.equal(strike(),true);
  for(let i=0;i<63;i++)surface.step(state);
  assert.equal(state.gates[surface.gate.id].travel,0);
  assert.ok(surface.crossGate(state,x-170,x,470,80,30)<x);
});

test('Surface lift uses its standing line in both directions and ignores moving requests',()=>{
  const state=surface.create(), hit=(y)=>({x:3300,y:y-68,w:70,h:55});
  assert.equal(surface.strike(state,hit(state.platform.y)),true);
  assert.ok(surface.step(state)<0);
  assert.equal(surface.strike(state,hit(state.platform.y)),false);
  for(let i=0;i<105;i++)surface.step(state);
  assert.equal(state.platform.y,surface.lift.high);
  assert.equal(surface.ledges[0].y,state.platform.y);
  assert.equal(surface.ledges[0].x,surface.lift.x+surface.lift.w);
  assert.equal(surface.strike(state,hit(state.platform.y)),true);
  assert.ok(surface.step(state)>0);
  for(let i=0;i<105;i++)surface.step(state);
  assert.equal(state.platform.y,surface.lift.low);
});

test('A17 surface caps preserve standing edges and native scale at every width',()=>{
  const center={naturalWidth:1448},left={naturalWidth:640},right={naturalWidth:640};
  const art={groundCenter:center,groundLeft:left,groundRight:right};
  const scale=surface.ground.scale;
  const near=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-6,
    String(actual)+' should equal '+String(expected));
  const half=(1448*scale-54)/2;
  const spans=[
    ['west',0,470,1285-half,left,center],
    ['liftBank',1285+half,470,3200-1285-half,center,right],
    ...surface.ledges.map(({x,y,w})=>[x,x,y,w,left,right])
  ];
  for(const [key,x,y,width,first,last] of spans){
    const calls=[];
    assert.equal(surface.drawFloor({drawImage(...args){calls.push(args);}},art,x,y,width,key),true);
    assert.equal(calls[0][0],first);
    assert.equal(calls.at(-1)[0],last);
    calls.forEach(([image,sx,sy,sw,sh,dx,dy,dw,dh],i)=>{
      assert.ok(sx>=0&&sw>0&&sx+sw<=image.naturalWidth+1e-6);
      assert.deepEqual([sy,sh,dy],[48,418,y]);
      near(dh,418*scale);
      near(dw,sw*scale);
      if(i>0)near(dx,calls[i-1][5]+calls[i-1][7]);
    });
    near(calls[0][5]+(first===left?75*scale:0),x);
    near(calls.at(-1)[5]+calls.at(-1)[7]-(last===right?45*scale:0),x+width);
    if(width<200){
      assert.equal(calls.length,2);
      assert.equal(calls[0][1],0);
      near(calls[1][1]+calls[1][3],640);
    }else{
      if(first===left)assert.equal(calls[1][1],0);
      if(last===right)near(calls.at(-2)[1]+calls.at(-2)[3],1448);
    }
  }
  assert.equal(surface.drawFloor({drawImage(){assert.fail('missing end must fall back');}},
    {groundCenter:center},3500,265,510,3500),false);
});
