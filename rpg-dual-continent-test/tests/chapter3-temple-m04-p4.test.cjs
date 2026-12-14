'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const flight=require('../chapter3-temple-flight.js');
const source=fs.readFileSync(require.resolve('../chapter3-temple.js'),'utf8');
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' != '+b);
const surface=require('../chapter3-temple-surface.js');
function runtime(region,gas,n,y){
  const events=[],x=region==='well'?1050:region==='shaft'?5202:region==='under'?1370:260;
  const env={floor:470,WELL_HAY_TOP:445,WELL_DEPTH:980,WELL_EXIT_Y:-535,START:1050,FIRE_START:2840,FIRE_END:3550,
    EXIT_SHAFT:{left:5000,top:-1130,ledgeY:-890},WALLS:[{x:2250,height:135},{x:2445,height:170},{x:2640,height:219}],WALL_WIDTH:92,
    scene:region==='hall'?'hall':'under',p:{x,y:y??(region==='well'?445:470),vy:0,ground:true},
    gas,attached:false,wear:false,wellFlying:false,wellTravel:null,flightOrigin:null,flightElapsed:0,flightGas:'',
    flightCount:0,airLeft:0,stock:{[gas]:n},sizes:{[gas]:Array(n).fill(1)},keys:{float:true},horizontalInput:()=>0,
    flight,ceiling:x=>x>=2840&&x<3550?130:x>=3910&&x<4690?125:155,
    currentGear:()=>['ball'+gas],countFor:k=>env.stock[k],capacity:(k,n)=>flight.lift(k,env.sizes[k],n),
    GAS_NAMES:{H:'H',He:'He',U:'U'},notify:msg=>events.push(msg),sound:()=>{},persistTemple:()=>{},
    stopGuardFootsteps:()=>{},releaseAction:()=>{env.keys.float=false;},openWellFor:()=>{},
    finishWellTravel:direction=>{env.wellTravel=null;env.returned=direction===-1;},
    WELL_HEAT:[{level:358,side:-1},{level:237,side:1}],WELL_TORCH_INSET:35,
    torchFlameBounds:()=>({left:0,right:0,top:0,bottom:0}),wellTorchContact:()=>({x:1050,y:240}),
    shaftFireContact:()=>null,injury:gas=>events.push('accident:'+gas),inFinalShaft:()=>region==='shaft',
    FIRE_TORCH:{},flames:[],FIRE_PITS:[],balloonTorchContact:()=>null,checkShaftFire:()=>{}
  };
  for(const name of ['burstType','burstX','burstY','burst','wellHeatSeen','fireSeen'])env[name]=null;
  vm.createContext(env);
  vm.runInContext(source.slice(source.indexOf('function releaseFlight('),source.indexOf('function moveToSafe('))+
    source.slice(source.indexOf('function beginWellAscentView('),source.indexOf('function finishWellTravel('))+
    source.slice(source.indexOf('function heatCheck('),source.indexOf('function rpgLine(')),env);
  return {env,events};
}
function ascent(region,gas,n,{height,heat=false,stopAt=null}={}){
  const {env,events}=runtime(region,gas,n,height);
  const origin=env.p.y;env.startFlight();
  const maxFrames=flight.flightFrames(flight.pointsPerBalloon[gas]*n);
  let peak=0,topSpeed=0,frames=0;const counts=[n];
  while(env.attached&&env.airLeft>0&&frames<maxFrames+1){
    const oldY=env.p.y,oldCount=env.flightCount;
    if(env.wellTravel)env.stepWellAscent();
    else{
      env.advanceFloatMotion(env.terrainFlightCeiling());
      if(region==='well'&&env.attached){
        if(heat)env.heatCheck(oldY,env.p.x);
        else if(env.wellFlying&&env.p.y<=75)env.beginWellAscentView();
      }
    }
    frames++;if(env.flightCount!==oldCount)counts.push(env.flightCount);
    peak=Math.max(peak,origin-env.p.y);topSpeed=Math.max(topSpeed,oldY-env.p.y);
    if(env.returned||(stopAt!==null&&env.p.y<=stopAt))break;
  }
  return {peak:Number(peak.toFixed(4)),speed:topSpeed,frames,counts,env,events};
}
test('same lift and speed across actual hall, dungeon, well and shaft limits',()=>{
  for(const [gas,n] of [['H',4],['He',4],['U',4],['H',6],['He',6],['U',6],['H',8],['He',8],['U',8],['H',10],['He',10],['U',10],['H',12],['He',12],['U',12]]){
    const pts=flight.pointsPerBalloon[gas]*n,rows={};
    for(const region of ['hall','under','well','shaft']){
      const result=ascent(region,gas,n);
      const origin=region==='well'?445:470,roof={hall:69,under:300,well:pts>=120?-535:75,shaft:-1055}[region];
      close(result.peak,Math.min(origin-roof,flight.normalHeight(pts)));
      close(result.speed,flight.ascentSpeed(pts));
      rows[region]=result.peak;
    }
    console.log(JSON.stringify({gas,n,pts,speed:flight.ascentSpeed(pts),...rows}));
  }
  assert.equal(flight.minimum,34);assert.equal(flight.normalHeight(120),Infinity);
  assert.ok(flight.normalHeight(119)>250);
  assert.ok(flight.ascentSpeed(1000)<5&&flight.ascentSpeed(1000)>4.8);
  for(const n of [3,4,6,8,10,12,14,18,24,99,999])assert.ok(flight.ascentSpeed(12*n)>flight.ascentSpeed(10*n));
});
test('practice walls accept existing thresholds and block one less even from a previous ledge',()=>{
  const {env}=runtime('under','H',10);
  for(const [gas,counts] of [['H',[4,6,8]],['He',[5,7,10]]]){
    for(let i=0;i<env.WALLS.length;i++){
      const {x,height}=env.WALLS[i],n=counts[i];
      assert.equal(flight.wallCount(gas,height),n);
      for(const delta of [-1,0,1]){
        env.sizes[gas]=Array(n+delta).fill(1);env.flightGas=gas;env.attached=true;env.flightCount=n+delta;
        assert.equal(flight.clearsWall(flight.pointsPerBalloon[gas]*(n+delta),height),delta>=0);
        assert.equal(env.crossingWall(x-11,x-7,470-height-10),delta>=0?x-7:x-9);
      }
    }
  }
});
test('well 980 and shaft 1360 have identical 120-point no-loss threshold',()=>{
  for(const [gas,n] of [['H',10],['He',12],['U',10]]){
    const well=ascent('well',gas,n);
    assert.equal(well.peak,980);assert.equal(well.env.returned,true);
    const shaft=ascent('shaft',gas,n,{stopAt:-890});
    assert.ok(shaft.peak>=1360);assert.ok(shaft.frames<flight.flightFrames(120));
    console.log(JSON.stringify({gas,n,wellFrames:well.frames,shaftExitFrames:shaft.frames}));
    for(const region of ['well','shaft'])assert.ok(ascent(region,gas,n-1).peak<270);
  }
  const he=ascent('well','He',14,{heat:true});
  assert.deepEqual(he.counts,[14,13,12]);assert.equal(he.env.returned,true);assert.equal(he.peak,980);
  console.log(JSON.stringify({gas:'He',n:14,wellFrames:he.frames,lossSequence:he.counts}));
  const low=ascent('well','He',13,{heat:true});
  assert.deepEqual(low.counts,[13,12,11]);assert.notEqual(low.env.returned,true);
});
test('high deck is a new origin only after real ground support, not while airborne',()=>{
  const {env}=runtime('hall','H',4,surface.lift.high);
  env.startFlight();const budget=env.airLeft;
  for(let i=0;i<100;i++)env.advanceFloatMotion(env.terrainFlightCeiling());
  close(env.p.y,surface.lift.high-flight.normalHeight(48));
  assert.equal(env.flightOrigin,surface.lift.high);
  const before=env.airLeft;assert.equal(before,budget-100);
  env.startFlight();assert.equal(env.airLeft,before);
  env.keys.float=false;env.advanceFloatMotion(env.terrainFlightCeiling());assert.equal(env.attached,false);
  env.keys.float=true;env.startFlight();assert.equal(env.attached,false);assert.equal(env.airLeft,0);
  // A real landing is allowed to start a fresh flight.
  env.p.y=surface.lift.high;env.p.vy=0;env.p.ground=true;
  env.startFlight();assert.equal(env.airLeft,budget);assert.equal(env.flightOrigin,surface.lift.high);
});
test('pop re-evaluates speed, total height and remaining airtime without teleporting',()=>{
  const {env}=runtime('shaft','He',12);
  env.startFlight();
  for(let i=0;i<200;i++)env.advanceFloatMotion(env.terrainFlightCeiling());
  const oldY=env.p.y,oldRemaining=env.airLeft;
  env.popFlightBalloon();assert.equal(env.p.y,oldY);assert.equal(env.flightCount,11);
  assert.equal(env.airLeft,flight.flightFrames(110)-200);assert.ok(env.airLeft<oldRemaining);
  env.advanceFloatMotion(env.terrainFlightCeiling());assert.ok(env.p.y>oldY&&env.p.y-oldY<=5);
  for(let i=0;i<150&&env.attached;i++){
    const prior=env.p.y;env.advanceFloatMotion(env.terrainFlightCeiling());assert.ok(Math.abs(env.p.y-prior)<=5);
  }
  close(env.p.y,470-flight.normalHeight(110));
  const few=runtime('shaft','He',4).env;few.startFlight();few.advanceFloatMotion(few.terrainFlightCeiling());
  const at=few.p.y;few.popFlightBalloon();assert.equal(few.attached,false);assert.equal(few.p.y,at);
});
test('well transit preserves flight budget, release and fall do not reset the launch',()=>{
  const {env}=runtime('well','He',14);
  env.startFlight();
  while(env.p.y>75)env.advanceFloatMotion(env.terrainFlightCeiling());
  const before=env.airLeft,origin=env.flightOrigin;
  env.beginWellAscentView();env.stepWellAscent();
  assert.equal(env.airLeft,before-1);assert.equal(env.flightOrigin,origin);
  env.keys.float=false;env.stepWellAscent();assert.equal(env.attached,false);
  env.keys.float=true;env.startFlight();assert.equal(env.attached,false);
  for(let i=0;i<100&&env.wellTravel;i++)env.stepWellAscent();
  assert.equal(env.wellTravel,null);assert.equal(env.returned,undefined);assert.ok(env.p.y>=75);
});
