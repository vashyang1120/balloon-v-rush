// Temple surface encounters. Durations use the 60 Hz simulation.
(function(root){
  'use strict';
  const surface=typeof module!=='undefined'&&module.exports?require('./chapter3-temple-surface.js'):root.c35Surface;
  const parasiteRules=Object.freeze({tick:240,duration:1440});
  const shrines=Object.freeze([{id:'pompom',x:248},{id:'eric',x:5900+surface.eastExtension}]);
  const shrineRadius=195, swarmHalfWidth=57;
  const guardRules=Object.freeze({detect:130,warning:42,attack:18,stuck:156,recover:34,reach:73});
  const guardians=[
    {id:'sword',x:6225,y:470,left:6115,right:6465,torch:{x:6325,y:362,phase:0}},
    {id:'hammer',x:6780,y:470,left:6680,right:7080,torch:{x:6970,y:362,phase:3}}
  ];
  const eastBounds=surface.eastSwarmPatrol(swarmHalfWidth,surface.eastScarabSafeEdge);
  const swarmStarts=[
    {id:'west',x:3172,face:-1,left:1585,right:3172,sanctuary:'pompom'},
    {id:'east',x:(surface.gates[0].x+surface.gates[1].x)/2,face:1,...eastBounds,sanctuary:'eric'}
  ];
  const westEscapeStop=shrines[0].x+shrineRadius+swarmHalfWidth;
  function escapeJump(hero,wellLip,holdingLeft){
    return holdingLeft&&hero.ground&&hero.x>=wellLip+9&&hero.x<=wellLip+17;
  }

  function create(saved,parasite){
    return {
      swarms:swarmStarts.map(home=>({...home,y:470,patrolOnly:false,pursuitAge:0,boundaryHold:0,moving:false})),
      guards:guardians.map(home=>({...home,phase:'idle',leftFrames:0,face:1,gas:saved?.[home.id]?.gas||null,
        defeated:saved?.[home.id]?.defeated===true,struck:false,moving:false,distance:0})),
      parasite:parasite?{elapsed:Math.max(0,Math.min(parasiteRules.duration-1,Number(parasite.elapsed)||0))}:null
    };
  }
  function near(p,x,y,distance){return Math.abs(p.x-x)<=distance&&Math.abs(p.y-y)<=60;}
  function approach(x,target,speed){return x+Math.sign(target-x)*Math.min(Math.abs(target-x),speed);}
  function setPhase(actor,phase,frames){
    actor.phase=phase;
    actor.leftFrames=frames;
    actor.struck=false;
  }
  function hitAhead(actor,p,distance){
    const dx=(p.x-actor.x)*actor.face;
    return dx>=-21&&dx<=distance&&Math.abs(actor.y-p.y)<=49;
  }
  function protectedBy(x){
    return shrines.find(shrine=>Math.abs(shrine.x-x)<=shrineRadius)?.id;
  }
  function stepSwarm(s,p,lesson=false,cross=null,allowPursuit=true){
    const left=lesson?westEscapeStop:s.left, right=s.right;
    s.moving=false;
    if(s.boundaryHold>0){s.boundaryHold--;return null;}
    const protectedId=protectedBy(p.x);
    const pursue=allowPursuit&&!s.patrolOnly&&(lesson||(Math.abs(p.y-s.y)<90&&Math.abs(p.x-s.x)<205));
    if(pursue){
      const delta=p.x-s.x;
      if(Math.abs(delta)>12)s.face=Math.sign(delta);
      const age=++s.pursuitAge;
      const wave=.76*Math.sin(age*.109)+.27*Math.sin(age*.241);
      const gap=Math.abs(delta);
      const speed=lesson&&p.vx<0?3.8+wave+Math.max(-.95,Math.min(.95,(gap-117)*.022)):4.65+wave;
      const target=protectedId===s.sanctuary?(s.id==='west'?left:s.right):p.x;
      const before=s.x;
      const next=Math.max(left,Math.min(right,approach(s.x,target,speed)));
      s.x=cross?cross(s.x,next):next;
      s.moving=s.x!==before;
      if(s.x!==next){s.face=-s.face;s.patrolOnly=true;return null;}
      if(protectedId===s.sanctuary&&s.x===target){
        s.boundaryHold=32;
        s.patrolOnly=true;
        s.face=s.id==='west'?1:-1;
        return protectedId;
      }
      return null;
    }
    s.pursuitAge=0;
    s.moving=true;
    const next=Math.max(left,Math.min(right,s.x+s.face*2.6)), before=s.x;
    s.x=cross?cross(s.x,next):next;
    s.moving=s.x!==before;
    if(s.x!==next){s.face=-s.face;s.patrolOnly=false;return null;}
    if(s.x===left||s.x===right){
      s.face=s.x===left?1:-1;
      s.patrolOnly=false;
    }
    return null;
  }
  function returnWestSwarm(s){
    s.moving=s.x<s.left;
    if(!s.moving)return false;
    s.x=approach(s.x,s.left,3.1);
    s.face=1;
    s.boundaryHold=0;
    s.patrolOnly=true;
    return true;
  }
  function repelSwarm(s,face,x){
    s.x=Math.max(s.left,Math.min(s.right,x));
    s.face=face;
    s.patrolOnly=true;
    s.boundaryHold=0;
  }
  function infect(state){
    if(state.parasite)return false;
    state.parasite={elapsed:0};
    return true;
  }
  function stepParasite(state){
    if(!state.parasite)return null;
    const elapsed=++state.parasite.elapsed;
    if(elapsed>=parasiteRules.duration){state.parasite=null;return 'death';}
    return elapsed%parasiteRules.tick===0?'tick':null;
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
    if(guard.defeated||guard.phase!=='stuck'||guard.gas||!near(p,guard.x,guard.y,77)||!['H','U'].includes(type))return false;
    guard.gas=type;
    return true;
  }
  function igniteGuard(guard,balloon,flame){
    if(!['H','U'].includes(guard.gas)||guard.defeated||!balloon)return false;
    const contact=balloon.contact(flame);
    if(!contact)return false;
    guard.defeated=true;
    return contact;
  }
  function guardGait(distance){
    const stride=13, cycle=2*stride;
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
        if(--guard.leftFrames<=0)setPhase(guard,'attack',guardRules.attack);
        break;
      case 'attack':
        if(--guard.leftFrames<=0)setPhase(guard,'stuck',guardRules.stuck);
        else if(guard.leftFrames<=10&&!guard.struck&&hitAhead(guard,p,guardRules.reach)){
          guard.struck=true;
          return guard.leftFrames===5?'impact-hit':'hit';
        }
        if(guard.phase==='attack'&&guard.leftFrames===5)return 'impact';
        break;
      case 'stuck':
        if(--guard.leftFrames<=0)setPhase(guard,'recover',guardRules.recover);
        break;
      case 'recover':
        if(--guard.leftFrames<=0)setPhase(guard,'idle',0);
        break;
    }
    return null;
  }
  const api={create,near,shrines,swarmHalfWidth,westEscapeStop,escapeJump,returnWestSwarm,
    protectedBy,stepSwarm,repelSwarm,infect,stepParasite,cure,attach,igniteGuard,stepGuard,guardGait,guardRules,parasiteRules,visitShrine};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  else root.c35Encounters=api;
})(globalThis);
