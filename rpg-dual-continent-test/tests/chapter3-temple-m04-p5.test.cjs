'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync(require.resolve('../chapter3-temple.js'),'utf8');
const flight=require('../chapter3-temple-flight.js');
const start=source.indexOf('const exitPlatforms='),end=source.indexOf('const FIRE_START=');
const near=(a,b,tol=1e-6)=>assert.ok(Math.abs(a-b)<tol,a+' != '+b);
function setup(){
  const events=[],music={volume:.26},defs=vm.runInNewContext('({'+source.slice(source.indexOf('  c35Torch:'),source.indexOf('  c35ScarabWalk:'))+'})');
  const SFX={loops:{},ctx:{currentTime:0},muted:false,volume:.85,status:{c35HayLanding:'loaded'},loopGainMul:{}};
  const env={floor:470,WELL_HAY_TOP:445,player:{w:60,h:80,hp:3},p:{x:5202,y:470,vy:0,vx:0,ground:false,face:1},
    dog:{x:0,y:0},keys:{},pressed:{},attached:false,inflating:false,bringBalloonDog:true,screenFreezeForTest:false,
    horizontalInput:()=>0,releaseFlight:()=>{env.attached=false;},releaseAction:()=>{},notify:msg=>events.push(['notify',msg]),
    sfxPlay:key=>events.push(['play',key]),sound:key=>events.push(['sound',key]),
    img:new Proxy({},{get:()=>({complete:true,naturalWidth:685})}),assetReady:a=>Boolean(a?.complete),
    templeMusic:new Map([['under',music]]),CHAPTER3_BGM_VOLUME:.26,SFX,sfxCanPlay:()=>true,
    sfxVol:key=>defs[key]?.vol??1,sfxLoop:(key,on,opts)=>{
      if(on&&!SFX.loops[key]){
        const value=defs[key].vol*(SFX.loopGainMul[key]??1);
        SFX.loops[key]={g:{gain:{value,setTargetAtTime(v){this.value=v;}}}};
        events.push(['start',key,opts?.offset,value]);
      }else if(!on&&SFX.loops[key]){delete SFX.loops[key];events.push(['stop',key]);}
    },
    inFinalShaft:()=>true
  };
  vm.createContext(env);
  const landing=source.slice(source.indexOf('  for(const platform of p.ground?[]:platforms)'),source.indexOf('  if(inFinalShaft())stepShaftPunches(oldX,oldY);'));
  const peak=source.match(/if\(inFinalShaft\(\)&&wear\)shaftFallOrigin=Math.min\(shaftFallOrigin\?\?p.y,p.y\);/)[0];
  vm.runInContext(source.slice(start,end)+
    source.slice(source.indexOf('function playHayLanding('),source.indexOf('function sound('))+
    source.slice(source.indexOf('function setShaftFireMusicDuck('),source.indexOf('function syncTorchAudio('))+
    'function land(platforms,oldY){const oldDeckY=new Map();p.ground=false;'+landing+'}'+
    '\nglobalThis.api={exitPlatforms,SHAFT_DROP_CENTER,SHAFT_LADDER,shaftFireSites,shaftFireState,shaftFireFrame,shaftFireBounds,shaftFireContact,shaftFireSoundCue,syncShaftFireAudio,stopShaftFireAudio,shaftFallHurt,stepShaftPunches,updateShaftClimb,land,clock:v=>shaftFireClock=v,origin:v=>shaftFallOrigin=v,trackPeak:()=>{const wear=true;'+peak+'},state:()=>({shaftFallOrigin,shaftHurtFrames,shaftKnockFrames,shaftKnockDir})};',
    env);
  return {env,api:env.api,events,music,defs};
}
const base={x:4690,y:470,w:720};
function landFrame(env,api,dx=0){
  const p=env.p,oldY=p.y;
  p.x+=dx;p.vy=Math.min(12,p.vy+.55);p.y+=p.vy;
  api.land([base,...api.exitPlatforms],oldY);
  return p.ground;
}
test('84px opening clears a 60px body; all 17 upward deck pairs are reachable at the locked jump speed',()=>{
  const {env,api}=setup(),decks=api.exitPlatforms;
  const mid=api.SHAFT_DROP_CENTER;
  assert.equal(decks.length,17);assert.equal(decks.at(-1).y,-890);
  for(const [i,d] of decks.entries()){
    assert.ok(i%2?d.x+d.w<=mid-env.player.w/2:d.x>=mid+env.player.w/2);
    assert.ok(mid>=d.x+d.w+9||mid<=d.x-9,'no landing collision within the central opening');
  }
  const gap=decks[0].x-(decks[1].x+decks[1].w);
  assert.equal(gap,84);assert.equal(gap-18,66);assert.ok(gap>=env.player.w+24);
  let prev=base;
  for(const [i,next] of decks.entries()){
    const dir=i===0?0:Math.sign(next.x-prev.x);
    const target=i===0?next.x+next.w/2:dir>0?next.x+20:next.x+next.w-20;
    const x=i===0?target:dir>0?prev.x+prev.w-16:prev.x+16;
    Object.assign(env.p,{x,y:prev.y,vy:-11.4,ground:false});api.origin(prev.y);
    let ticks=0;while(ticks++<60&&!env.p.ground)landFrame(env,api,dir*Math.min(3.8,Math.abs(target-env.p.x)));
    assert.equal(env.p.y,next.y,'local jump to deck '+(i+1));assert.ok(env.p.ground);
    prev=next;
  }
  assert.ok(api.SHAFT_LADDER.x>=decks[14].x+30&&api.SHAFT_LADDER.x<=decks[14].x+decks[14].w-30);
  assert.ok(api.SHAFT_LADDER.x+5<5290);
});
test('central drop from high actual deck reaches hay, one audio plus Hurt and no HP loss',()=>{
  const {env,api,events}=setup(),d=api.exitPlatforms[9];
  // Walk right off the left deck, then stop horizontal motion in the open column.
  Object.assign(env.p,{x:d.x+d.w-10,y:d.y,vy:0,ground:true});api.origin(d.y);
  for(let i=0;i<30&&env.p.x<api.SHAFT_DROP_CENTER;i++){
    if(env.p.ground)api.origin(env.p.y);
    landFrame(env,api,Math.min(3.8,api.SHAFT_DROP_CENTER-env.p.x));
  }
  assert.equal(env.p.x,api.SHAFT_DROP_CENTER);assert.equal(env.p.ground,false);
  let n=0;while(n++<150&&!env.p.ground)landFrame(env,api);
  assert.equal(env.p.y,470);assert.equal(env.player.hp,3);
  assert.equal(api.state().shaftHurtFrames,30);
  assert.equal(events.filter(e=>e[0]==='play'&&e[1]==='c35HayLanding').length,1);
  landFrame(env,api);assert.equal(events.filter(e=>e[0]==='play'&&e[1]==='c35HayLanding').length,1);
});
test('P5 drop entry has an actual safe time window, ordinary deck landings and low jumps never trigger special Hurt',()=>{
  const {env,api,events}=setup();let clock=190;
  Object.assign(env.p,{x:api.SHAFT_DROP_CENTER,y:-330,vy:0,ground:false});api.origin(-330);
  while(!env.p.ground){
    const oldY=env.p.y;landFrame(env,api);api.clock(++clock);
    for(const site of api.shaftFireSites){
      const phase=api.shaftFireState(site),frame=api.shaftFireFrame(phase.phase);
      const touching=api.shaftFireContact(api.shaftFireBounds(site),env.p.x-30,env.p.x+30,Math.min(env.p.y,oldY)-80,Math.max(env.p.y,oldY));
      assert.ok(!touching||phase.state!=='burning'||!frame?.visible,'QA does not disable fire, but begins in a safe window');
    }
    api.stepShaftPunches(env.p.x,oldY);
    assert.equal(api.state().shaftKnockFrames,0);
  }
  assert.equal(env.p.y,470);assert.equal(api.state().shaftHurtFrames,30);
  const normal=setup();Object.assign(normal.env.p,{x:5295,y:-89,vy:0,ground:false});normal.api.origin(-90);
  while(!normal.env.p.ground)landFrame(normal.env,normal.api);
  assert.equal(normal.env.p.y,70);assert.equal(normal.api.state().shaftHurtFrames,0);
  assert.ok(!normal.events.some(e=>e[1]==='c35HayLanding'));
  const jump=setup();Object.assign(jump.env.p,{x:5202,y:470,vy:-11.4,ground:false});jump.api.origin(470);
  while(!jump.env.p.ground)landFrame(jump.env,jump.api);
  assert.equal(jump.env.p.y,470);assert.equal(jump.api.state().shaftHurtFrames,0);
});
test('a high flight released down the center records its apex before a hay landing',()=>{
  const {env,api,events}=setup();api.origin(470);
  for(let i=0;i<210;i++){
    const next=flight.ascentStep(env.p.y,env.p.vy,470,120,-1055);
    env.p.y=next.y;env.p.vy=next.vy;api.trackPeak();
  }
  assert.ok(api.state().shaftFallOrigin<-150);
  env.p.vy=0;while(!env.p.ground)landFrame(env,api);
  assert.equal(env.p.y,470);assert.equal(api.state().shaftHurtFrames,30);assert.equal(env.player.hp,3);
  assert.ok(events.some(e=>e[1]==='c35HayLanding'));
});
test('shaft jet uses same decoded source but a distinct strong phase-locked mixer, audible across safe side',()=>{
  const {env,api,events,music,defs}=setup();
  assert.equal(defs.c35Torch.vol,.32);assert.equal(defs.c35ShaftFire.bufferOf,'c35Torch');assert.equal(defs.c35ShaftFire.vol,2.2);
  for(const [index,site] of api.shaftFireSites.entries()){
    const deck=api.exitPlatforms[[2,7,12][index]];
    Object.assign(env.p,{x:deck.x+deck.w/2,y:deck.y});
    const origin=(312-site.offset)%312;
    api.clock(origin+89);api.syncShaftFireAudio(true);
    assert.ok(!env.SFX.loops.c35ShaftFire);
    api.clock(origin+90);api.syncShaftFireAudio(true);
    const starts=events.filter(e=>e[0]==='start');
    assert.equal(starts.length,index+1);near(starts.at(-1)[2],9.15);assert.ok(starts.at(-1)[3]>=2);
    assert.ok(music.volume<.26);
    api.clock(origin+140);api.syncShaftFireAudio(true);
    assert.ok(env.SFX.loops.c35ShaftFire.g.gain.value>=2);
    assert.equal(events.filter(e=>e[0]==='start').length,index+1);
    api.clock(origin+174);api.syncShaftFireAudio(true);
    assert.ok(env.SFX.loops.c35ShaftFire.g.gain.value<1);
    api.clock(origin+176);api.syncShaftFireAudio(true);
    assert.ok(!env.SFX.loops.c35ShaftFire);near(music.volume,.26);
  }
  // Asset not drawn, far outside the shaft, freeze/pause: no lingering voice.
  api.clock(90);env.p.x=5295;env.p.y=230;api.syncShaftFireAudio(true);
  assert.ok(env.SFX.loops.c35ShaftFire);
  env.screenFreezeForTest=true;api.syncShaftFireAudio(true);assert.ok(!env.SFX.loops.c35ShaftFire);
  env.screenFreezeForTest=false;api.clock(120);api.syncShaftFireAudio(true);
  near(events.filter(e=>e[0]==='start').at(-1)[2],9.65);
  api.syncShaftFireAudio(false);assert.ok(!env.SFX.loops.c35ShaftFire);near(music.volume,.26);
  env.assetReady=()=>false;api.syncShaftFireAudio(true);assert.ok(!env.SFX.loops.c35ShaftFire);
});
test('both approved punches still hit once and physically knock off the narrower deck',()=>{
  for(const [deck,dir] of [[4,-1],[9,1]]){
    const {env,api,events}=setup(),d=api.exitPlatforms[deck];
    Object.assign(env.p,{x:d.x+d.w/2,y:d.y,vy:0,ground:true});
    api.origin(d.y);
    let clock=0;while(clock++<65&&api.state().shaftKnockFrames===0){api.clock(clock);api.stepShaftPunches(env.p.x,env.p.y);}
    assert.equal(api.state().shaftKnockFrames,24);assert.equal(api.state().shaftKnockDir,dir);assert.equal(env.player.hp,3);
    for(let left=24;left>0;left--){
      const dx=dir*(left>8?8.4:5.5);
      if(env.p.ground)api.origin(env.p.y);
      landFrame(env,api,dx);
      api.clock(++clock);api.stepShaftPunches(env.p.x-dx,env.p.y);
    }
    assert.ok(dir<0?env.p.x<api.SHAFT_DROP_CENTER:env.p.x>api.SHAFT_DROP_CENTER);
    assert.deepEqual(events.filter(e=>e[0]==='play'&&['hammerSwing','hammerHit'].includes(e[1])).map(e=>e[1]),['hammerSwing','hammerHit']);
    assert.equal(env.player.hp,3);
  }
});
test('P4 helium flight from upper deck can land on top exit and ladder dismount has support',()=>{
  const {env,api}=setup();const deck=api.exitPlatforms[14],top=api.exitPlatforms[16];
  Object.assign(env.p,{x:5295,y:deck.y,vy:0,ground:false});
  for(let i=0;i<100;i++){const next=flight.ascentStep(env.p.y,env.p.vy,deck.y,120,-1055);env.p.y=next.y;env.p.vy=next.vy;if(env.p.y<=top.y-35)break;}
  env.p.vy=0;while(!env.p.ground)landFrame(env,api);
  assert.equal(env.p.y,-890);assert.ok(env.p.x>=5290);assert.ok(env.p.x>top.x&&env.p.x<top.x+top.w);
  Object.assign(env.p,{x:api.SHAFT_LADDER.x,y:api.SHAFT_LADDER.bottom,ground:true});
  env.keys.ArrowUp=true;
  for(let i=0;i<70&&env.p.y!==api.SHAFT_LADDER.top;i++)api.updateShaftClimb();
  assert.equal(env.p.y,top.y);assert.ok(env.p.x>top.x&&env.p.x<top.x+top.w&&env.p.ground);
});
