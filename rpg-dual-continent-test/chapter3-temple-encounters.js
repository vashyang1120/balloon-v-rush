// Temple surface encounters. Durations use the 60 Hz simulation.
(function(root){
  'use strict';
  const surface=typeof module!=='undefined'&&module.exports?require('./chapter3-temple-surface.js'):root.c35Surface;
  const parasiteRules=Object.freeze({tick:480,damage:.5});
  const guardGases=Object.freeze(['H','He','U']);
  const swarmTurnDistance=74;
  const shrines=Object.freeze([{id:'pompom',x:248},{id:'eric',x:5900+surface.eastExtension}]);
  const shrineRadius=195, swarmHalfWidth=57;
  const guardRules=Object.freeze({detect:130,warning:42,attack:18,stuck:156,recover:34});
  // Eight-pixel bands measured on the official V3.1 impact weapon layers,
  // at the same 1:4 scale used by the runtime pose sprites.
  const strikeBands={
    sword:{top:352,bands:[[380,402],[376,407],[375,407],[377,406],[381,405],[387,405],[388,405],[390,406],
      [392,408],[390,428],[376,434],[373,435],[372,434],[373,426],[389,426],[390,427],[392,431],[391,432],
      [392,433],[394,433],[395,434],[397,434],[399,435],[401,437],[401,437],[402,438],[405,441],[404,440],[406,437],[415,432]]},
    hammer:{top:416,bands:[[334,347],[324,355],[322,357],[322,365],[325,374],[332,390],[358,395],[368,404],
      [375,415],[390,486],[401,495],[414,504],[421,513],[426,514],[434,514],[428,511],
      [424,507],[424,507],[426,504],[431,499],[441,485],[453,481]]}
  };
  const guardians=[
    {id:'sword',x:6225,y:470,left:6115,right:6465,torch:{x:6325,y:282,phase:0}},
    {id:'hammer',x:6780,y:470,left:6680,right:7080,torch:{x:6970,y:282,phase:3}}
  ];
  const eastBounds=surface.eastSwarmPatrol(swarmHalfWidth,surface.eastScarabSafeEdge);
  const westEscapeStop=shrines[0].x+shrineRadius+swarmHalfWidth;
  const westPatrolEnd=3172;
  const swarmStarts=[
    {id:'west',x:westPatrolEnd,face:-1,left:westEscapeStop,right:westPatrolEnd,sanctuary:'pompom'},
    {id:'east',x:(surface.gates[0].x+surface.gates[1].x)/2,face:1,...eastBounds,sanctuary:'eric'}
  ];
  function escapeJump(hero,wellLip,holdingLeft){
    return holdingLeft&&hero.ground&&hero.x>=wellLip+9&&hero.x<=wellLip+17;
  }

  function create(saved,parasite){
    return {
      swarms:swarmStarts.map(home=>({...home,y:470,activated:home.id!=='west',
        patrolOnly:false,pursuitAge:0,boundaryHold:0,turnTravel:0,moving:false})),
      guards:guardians.map(home=>({...home,x:saved?.[home.id]?.defeated&&Number.isFinite(saved[home.id].x)?saved[home.id].x:home.x,
        phase:'idle',leftFrames:0,face:1,gas:saved?.[home.id]?.gas||null,
        defeated:saved?.[home.id]?.defeated===true,blastInjury:saved?.[home.id]?.blastInjury===true,
        struck:false,moving:false,distance:0})),
      parasite:parasite?{elapsed:Math.max(0,Math.floor(Number(parasite.elapsed)||0))%parasiteRules.tick}:null
    };
  }
  function near(p,x,y,distance){return Math.abs(p.x-x)<=distance&&Math.abs(p.y-y)<=60;}
  function approach(x,target,speed){return x+Math.sign(target-x)*Math.min(Math.abs(target-x),speed);}
  function setPhase(actor,phase,frames){
    actor.phase=phase;
    actor.leftFrames=frames;
    actor.struck=false;
  }
  function guardWeaponHits(kind,box){
    const {top,bands}=strikeBands[kind];
    return bands.some(([left,right],i)=>{
      const y=top+8*i;
      return box.x<right&&box.x+box.w>left&&box.y<y+8&&box.y+box.h>y;
    });
  }
  function protectedBy(x){
    return shrines.find(shrine=>Math.abs(shrine.x-x)<=shrineRadius)?.id;
  }
  function chaseWave(s){
    const age=++s.pursuitAge;
    return .76*Math.sin(age*.109)+.27*Math.sin(age*.241);
  }
  // Keep the natural patrol endpoints separate from pursuit and obstacles.
  const ericBoundary=shrines[1].x-shrineRadius-swarmHalfWidth;
  function wellBankBlocked(s,p){
    if(!s.wellOpened||s.id!=='west')return false;
    const left=surface.well.left-swarmHalfWidth,right=surface.well.right+swarmHalfWidth;
    return s.x<=left&&p.x>surface.well.right&&Math.abs(s.x-left)<.01||
      s.x>=right&&p.x<surface.well.left&&Math.abs(s.x-right)<.01;
  }
  function stepSwarm(s,p,lesson=false,cross=null){
    s.moving=false;
    if(s.boundaryHold>0){s.boundaryHold--;return null;}
    const delta=p.x-s.x, gap=Math.abs(delta), before=s.x;
    const protectedId=protectedBy(p.x);
    const onSameFloor=Math.abs(p.y-s.y)<43;
    const pursue=lesson||!s.patrolOnly&&onSameFloor&&gap<205&&!protectedId;
    // Eric was relocated past the guards. Only a live chase may extend to
    // his real protection edge; the ordinary east patrol remains unchanged.
    const following=pursue||s.following&&gap<=340&&protectedId===s.sanctuary;
    s.following=Boolean(following);
    const limit=s.id==='east'&&following?ericBoundary:s.right;
    const right=Math.max(limit,s.x);
    const contact=()=>{
      if(!following)return null;
      if(wellBankBlocked(s,p)&&((p.x<s.x&&before>=s.x)||(p.x>s.x&&before<=s.x)))return 'well';
      const edge=s.sanctuary==='pompom'?westEscapeStop:ericBoundary;
      if(protectedId===s.sanctuary&&Math.abs(s.x-edge)<.01&&
        (edge===s.left?before>=s.x:before<=s.x))return protectedId;
      return null;
    };
    if(lesson){
      if(Math.abs(delta)>12)s.face=Math.sign(delta);
      const wave=chaseWave(s);
      const speed=(p.vx&&Math.sign(p.vx)===Math.sign(delta))?3.8+wave+Math.max(-.95,Math.min(.95,(gap-117)*.022)):4.65+wave;
      const target=Math.max(s.left,Math.min(limit,p.x));
      const next=approach(s.x,target,speed);
      s.x=cross?cross(s.x,next):next;
      s.moving=s.x!==before;
      const blocked=contact();
      if(blocked){s.boundaryHold=32;s.face=p.x<s.x?1:-1;return blocked;}
      return null;
    }
    const normalPursue=pursue;
    if(normalPursue&&gap<=12)s.turnTravel=swarmTurnDistance;
    if(following&&gap>12&&!s.turnTravel)s.face=Math.sign(delta);
    if(s.x>limit&&!following)s.face=-1;
    if((s.x<=s.left&&s.face<0)||(s.x>=limit&&s.face>0)){
      s.face=-s.face;
      s.turnTravel=swarmTurnDistance;
      s.patrolOnly=false;
    }
    const speed=normalPursue?4.65+chaseWave(s):2.6;
    if(!normalPursue)s.pursuitAge=0;
    const next=Math.max(s.left,Math.min(right,s.x+s.face*speed));
    s.x=cross?cross(s.x,next):next;
    s.moving=s.x!==before;
    s.turnTravel=Math.max(0,s.turnTravel-Math.abs(s.x-before));
    const blocked=contact();
    if(s.x!==next||s.x===s.left||s.x===limit){
      s.face=-s.face;
      s.turnTravel=swarmTurnDistance;
      s.patrolOnly=false;
    }
    if(blocked)s.following=false;
    return blocked;
  }
  function setWestSwarmTerrain(s,wellOpened){
    s.wellOpened=wellOpened;
    const westEdge=surface.well.left-swarmHalfWidth, eastEdge=surface.well.right+swarmHalfWidth;
    const westBank=wellOpened&&s.x<(westEdge+eastEdge)/2;
    s.left=wellOpened&&!westBank?eastEdge:westEscapeStop;
    s.right=westBank?westEdge:westPatrolEnd;
    // If the hay collapses beneath the swarm, settle it on the nearest solid bank.
    const bank=Math.max(s.left,Math.min(s.right,s.x));
    if(bank===s.x)return;
    s.face=bank===s.left?1:-1;
    s.x=bank;
    s.turnTravel=swarmTurnDistance;
  }
  function repelSwarm(s,face,x){
    s.x=Math.max(s.left,Math.min(s.right,x));
    s.face=face;
    s.patrolOnly=true;
    s.boundaryHold=0;
  }
  function scarabKnowledge(saved){
    if(!Object.hasOwn(saved,'scarabEscapeComplete'))saved.scarabEscapeComplete=saved.scarabEscapeB3Seen===true;
    if(!Object.hasOwn(saved,'scarabEncounterSeen'))saved.scarabEncounterSeen=saved.scarabEscapeB3Seen===true||saved.scarabInfectionSeen===true;
    if(!Object.hasOwn(saved,'scarabShrineSeen'))saved.scarabShrineSeen=saved.scarabEscapeB3Seen===true;
    return saved;
  }
  function infect(state){
    if(state.parasite)return false;
    state.parasite={elapsed:0};
    return true;
  }
  function stepParasite(state){
    if(!state.parasite)return null;
    if(++state.parasite.elapsed<parasiteRules.tick)return null;
    state.parasite.elapsed=0;
    return 'tick';
  }
  function parasiteTimeLeft(parasite,hp){
    return Math.max(0,Math.ceil(hp/parasiteRules.damage)*parasiteRules.tick-parasite.elapsed);
  }
  function cure(state){
    if(!state.parasite)return false;
    state.parasite=null;
    return true;
  }
  function visitShrine(progress,id){
    progress.visits??={};
    if(progress.visits[id])return false;
    progress.visits[id]=true;
    return true;
  }
  function attach(guard,p,type){
    if(guard.defeated||guard.phase!=='stuck'||guard.gas||!near(p,guard.x,guard.y,77)||!guardGases.includes(type))return false;
    guard.gas=type;
    return true;
  }
  function igniteGuard(guard,balloon,flame){
    if(!guardGases.includes(guard.gas)||guard.defeated||!balloon)return false;
    const contact=balloon.contact(flame);
    if(!contact)return false;
    const gas=guard.gas;
    guard.gas=null;
    guard.defeated=gas!=='He';
    return {contact,gas};
  }
  const guardStride=13;
  function guardGait(distance){
    const stride=guardStride, cycle=2*stride;
    const legs=[0,stride].map(offset=>{
      const phase=(distance+offset)%cycle;
      // During stance, offset cancels travel. The loaded foot stays on
      // the same world tile until its weight transfers to the other foot.
      if(phase<stride)return {offset:stride/2-phase,lift:0};
      const swing=(phase-stride)/stride;
      const ease=swing*swing*(3-2*swing);
      return {offset:stride*(ease-.5),lift:7*Math.sin(Math.PI*swing)};
    });
    const sway=1.6*Math.sin(Math.PI*(distance%stride)/stride)**2;
    return {legs,sway};
  }
  // A stance begins at each boundary of the same distance-driven gait used by drawPatrolGuard.
  // A turn can cross a boundary after clamping, but is not a planted step.
  function guardFootContact(previousDistance,previousFace,guard){
    if(guard.defeated||guard.phase!=='idle'||!guard.moving||guard.face!==previousFace||
       guard.distance<=previousDistance)return null;
    const step=Math.floor(guard.distance/guardStride);
    if(step<=Math.floor(previousDistance/guardStride))return null;
    return {step,leg:step%2};
  }
  function stepGuard(guard,p){
    if(guard.defeated)return null;
    guard.moving=false;
    switch(guard.phase){
      case 'idle':
        if(near(p,guard.x,guard.y,guardRules.detect)){
          guard.face=p.x<guard.x?-1:1;
          setPhase(guard,'warning',guardRules.warning);
        }else{
          const previous=guard.x;
          guard.x+=guard.face*1.15;
          if(guard.x<=guard.left){guard.x=guard.left;guard.face=1;}
          if(guard.x>=guard.right){guard.x=guard.right;guard.face=-1;}
          guard.moving=guard.x!==previous;
          guard.distance+=Math.abs(guard.x-previous);
        }
        break;
      case 'warning':
        if(--guard.leftFrames<=0){
          setPhase(guard,'attack',guardRules.attack);
          return 'impact';
        }
        break;
      case 'attack':
        if(--guard.leftFrames<=0)setPhase(guard,'stuck',guardRules.stuck);
        break;
      case 'stuck':
        if(--guard.leftFrames<=0)setPhase(guard,'recover',guardRules.recover);
        break;
      case 'recover':
        if(--guard.leftFrames<=0){
          setPhase(guard,'idle',0);
          return 'released';
        }
        break;
    }
    return null;
  }
  const api={create,near,shrines,swarmHalfWidth,westEscapeStop,escapeJump,setWestSwarmTerrain,
    protectedBy,stepSwarm,repelSwarm,scarabKnowledge,infect,stepParasite,parasiteTimeLeft,cure,attach,igniteGuard,stepGuard,guardWeaponHits,
    guardGait,guardFootContact,guardRules,guardGases,parasiteRules,visitShrine};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  else root.c35Encounters=api;
})(globalThis);
