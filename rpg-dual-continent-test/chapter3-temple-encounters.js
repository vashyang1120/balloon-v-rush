// Revision 9 dungeon encounter rules. Durations use the temple's 60 Hz simulation.
(function(root){
  'use strict';
  const parasiteRules=Object.freeze({tick:240,duration:1440});
  const swarmRules=Object.freeze({detect:125,warning:42,attack:28,cooldown:145,reach:78});
  const guardRules=Object.freeze({detect:130,warning:42,attack:18,stuck:156,recover:34,reach:73});
  const guardians=[
    {id:'sword',x:437,y:470,left:313,right:540,fire:[546,600]},
    {id:'hammer',x:2150,y:470,left:1995,right:2250,fire:[2230,2270]}
  ];
  const swarmStarts=[{x:628,y:470},{x:1410,y:470}];

  function create(saved,parasite){
    return {
      swarms:swarmStarts.map(home=>({...home,home:home.x,phase:'idle',leftFrames:0,face:1,struck:false})),
      guards:guardians.map(home=>({...home,phase:'idle',leftFrames:0,face:1,gas:saved?.[home.id]?.gas||null,
        defeated:saved?.[home.id]?.defeated===true,struck:false})),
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
  function stepSwarm(s,p){
    switch(s.phase){
      case 'idle':
        if(near(p,s.x,s.y,swarmRules.detect)){s.face=p.x<s.x?-1:1;setPhase(s,'warning',swarmRules.warning);}
        break;
      case 'warning':
        if(--s.leftFrames<=0)setPhase(s,'attack',swarmRules.attack);
        break;
      case 'attack':
        s.x+=s.face*3.7;
        if(--s.leftFrames<=0)setPhase(s,'cooldown',swarmRules.cooldown);
        else if(!s.struck&&hitAhead(s,p,swarmRules.reach)){
          s.struck=true;
          return true;
        }
        break;
      case 'cooldown':
        s.x=approach(s.x,s.home,1.5);
        if(--s.leftFrames<=0)setPhase(s,'idle',0);
        break;
    }
    return false;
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
    for(const swarm of state.swarms){
      swarm.x=swarm.home;
      setPhase(swarm,'cooldown',swarmRules.cooldown);
    }
    return true;
  }
  function visitShrine(progress,id){
    progress.visits??={};
    if(progress.visits[id])return false;
    progress.visits[id]=true;
    return true;
  }
  function activateAltar(progress){
    if(progress.mark||!progress.visits?.pompom||!progress.visits?.eric)return false;
    progress.mark=true;
    return true;
  }
  function attach(guard,p,type){
    if(guard.defeated||guard.phase!=='stuck'||guard.gas||!near(p,guard.x,guard.y,77)||!['H','U'].includes(type))return false;
    guard.gas=type;
    return true;
  }
  function stepGuard(guard,p){
    if(guard.defeated)return null;
    switch(guard.phase){
      case 'idle':
        if(guard.gas){
          const [edge,far]=guard.fire;
          const target=(edge+far)/2;
          guard.face=Math.sign(target-guard.x)||1;
          guard.x=approach(guard.x,target,1.9);
          if(guard.x>=edge&&guard.x<=far){guard.defeated=true;return 'blast';}
          break;
        }
        if(near(p,guard.x,guard.y,guardRules.detect)){
          guard.face=p.x<guard.x?-1:1;
          setPhase(guard,'warning',guardRules.warning);
        }else{
          guard.x+=guard.face*1.15;
          if(guard.x<=guard.left){guard.x=guard.left;guard.face=1;}
          if(guard.x>=guard.right){guard.x=guard.right;guard.face=-1;}
        }
        break;
      case 'warning':
        if(--guard.leftFrames<=0)setPhase(guard,'attack',guardRules.attack);
        break;
      case 'attack':
        if(--guard.leftFrames<=0)setPhase(guard,'stuck',guardRules.stuck);
        else if(guard.leftFrames<=10&&!guard.struck&&hitAhead(guard,p,guardRules.reach)){
          guard.struck=true;
          return 'hit';
        }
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
  const api={create,near,stepSwarm,infect,stepParasite,cure,attach,stepGuard,parasiteRules,visitShrine,activateAltar};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  else root.c35Encounters=api;
})(globalThis);
