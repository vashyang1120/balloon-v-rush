// Temple surface geometry and the approved mechanism modules.
(function(root){
  'use strict';
  const floor=470;
  const well={left:1227,right:1343};
  const lift={x:3200,w:300,low:floor,high:265};
  const gate={id:'westGate',x:4910,y:floor,scale:.32};
  const gates=[gate,{...gate,id:'eastGate',x:5575}];
  const gateTravel=729, gateCollisionHalf=358*gate.scale;
  // ART-A45 V1.1 layers share the 1000 × 1570 reference canvas.
  // Keep the rear cap aligned and set the nearer column down by the paving rim.
  const gateArtScale=716*gate.scale/578;
  const gateArt={width:1000,height:1570,axisX:499,rearFootY:1461,
    scale:gateArtScale,scaleY:gateArtScale*(1521-730)/(1461-730),travel:740};
  const guardExtension=1370, eastExtension=195+guardExtension;
  const eastScarabSafeEdge=5900;
  const end=6520+eastExtension;
  const goal=6370+eastExtension;
  const gasNote={x:2520,y:420};
  const hydrogenSupply={x:5964,y:420,balloons:[
    {x:3650,deckY:265},{x:3890,deckY:265},{x:4110,deckY:329},{x:4350,deckY:392}
  ]};
  const bossNote={x:5935+guardExtension,y:420};
  const crusher={left:1763,right:2222,rest:370,down:483};
  const platformScale=lift.w/2172;
  const platformArt={width:2172,height:440,standing:145,front:180,bottom:415};
  const ledges=[
    {x:3500,y:lift.high,w:510},{x:4030,y:329,w:185},
    {x:4240,y:392,w:190},{x:4450,y:floor,w:end-4450},
  ];
  const decks=[
    {x:1535,y:408,w:109},{x:1648,y:351,w:106},
    {x:4580,y:414,w:122},{x:5113,y:415,w:103},{x:5229,y:364,w:99},
    {x:5330,y:414,w:103},{x:5777,y:415,w:120}
  ];
  const controls=[
    {id:'low',x:3100,y:floor,kind:'lift'},
    {id:'ride',x:3360,kind:'lift',mounted:true},
    {id:'press',x:1693,y:351,kind:'crusher',deck:true},
    {id:'gate',x:4659,y:414,kind:'gate',target:gate.id,deck:true},
    {id:'gateInner',x:5164,y:415,kind:'gate',target:gate.id,deck:true},
    {id:'rightInner',x:5369,y:414,kind:'gate',target:gates[1].id,deck:true},
    {id:'rightOuter',x:5833,y:415,kind:'gate',target:gates[1].id,deck:true}
  ];
  const locations={
    'surface-route':{x:130,y:floor},'surface-strike':{x:3040,y:floor},
    'surface-lift':{x:3302,y:floor},'surface-gate':{x:4640,y:floor},
    'surface-note':{x:2290,y:floor},
  };
  const file=(part,version='1')=>'mechanisms/temple_'+part+'_v'+version+'.png';
  const files={
    strikeBase:file('strike_base'),strikeIdle:file('strike_disc_idle'),
    strikePressed:file('strike_disc_pressed'),strikeActive:file('strike_disc_active'),
    strikeGlow:file('strike_activation_glow'),strikeImpact:file('strike_impact_fx'),
    strikeSocket:file('strike_top_socket','1_1'),strikeButton:file('strike_top_button','1_1'),
    strikeButtonActive:file('strike_top_button_active','1_1'),
    strikeSocketFront:file('strike_top_socket_front','1_1'),
    liftPlatform:file('lift_platform'),liftGlow:file('lift_activation_glow'),
    liftTop:file('lift_rail_top','1_1'),liftMid:file('lift_rail_middle','1_1'),
    liftBottom:file('lift_rail_bottom','1_1'),liftCarriage:file('lift_rail_carriage','1_1'),
    gateRearV11:file('gate_rear_column','1_1'),gateLintelV11:file('gate_lintel','1_1'),
    gatePanelV11:file('gate_panel','1_1'),gateMaskV11:file('gate_aperture_mask','1_1'),
    gateFrontV11:file('gate_front_column','1_1'),
    groundLeft:'temple_ground_left_end_v2_2.png',groundRight:'temple_ground_right_end_v2_2.png'
  };
  const readiness={
    scarab:'batch-b/ART-A46-V2-A-single.png',
    guardianIdle:'batch-b/ART-A47-V2-C-01-sword-idle.png',
    guardianSword:'batch-b/ART-A47-V2-A-stone-sword.png',
    guardianHammer:'batch-b/ART-A47-V2-A-stone-hammer.png',
    guardianGlow:'batch-b/ART-A47-V2-B-energy-glow-original.png',
    guardianChip:'batch-b/ART-A47-V2-E-stone-chip-01.png',
    parasiteIcon:'batch-b/ART-A51-V1-E-hud-icon.png'
  };
  // A17 V2.2's colored surface begins at x75 on the left and ends at
  // the edge after column 594 on the right. Keep the relief beyond these
  // standing-line anchors, using the existing world-space collision edges.
  const ground={top:44,matte:4,height:422,drawHeight:110,scale:110/422};
  const capWidth=640,leftTop=75,rightTop=595;
  const groundSpans={
    // Cuts are in A17 source pixels. The center is tiled in from both joins,
    // with the phase change at a measured internal column, never at a cap.
    west:{left:true,cut:2318},
    liftBank:{right:true,cut:3241},
    3500:{left:true,right:true,cut:303},
    4030:{left:true,right:true,shortCut:320},
    4240:{left:true,right:true,shortCut:419},
    4450:{left:true,right:true,cut:2389}
  };
  function drawFloor(ctx,art,x,y,width,span){
    const layout=groundSpans[span];
    const {groundCenter:center,groundLeft:left,groundRight:right}=art;
    if(!layout||!center?.naturalWidth||(layout.left&&!left?.naturalWidth)||
      (layout.right&&!right?.naturalWidth))return false;
    const {top,matte,height,scale}=ground;
    const end=x+width;
    const draw=(image,sourceX,sourceW,at)=>{
      ctx.drawImage(image,sourceX,top+matte,sourceW,height-matte,at,y,sourceW*scale,(height-matte)*scale);
    };
    if(layout.shortCut){
      // Preserve each terminal face. Only the inner, flat runs are cropped.
      const rightFrom=layout.shortCut+rightTop-leftTop-width/scale;
      draw(left,0,layout.shortCut,x-leftTop*scale);
      draw(right,rightFrom,capWidth-rightFrom,x+(layout.shortCut-leftTop)*scale);
      return true;
    }
    const from=layout.left?x+(capWidth-leftTop)*scale:x;
    const to=layout.right?end-rightTop*scale:end;
    if(layout.left)draw(left,0,capWidth,x-leftTop*scale);
    const tileWidth=center.naturalWidth;
    function tile(start,length,alignRight=false){
      let sourceX=alignRight?(tileWidth-length%tileWidth)%tileWidth:0;
      for(let placed=0;length-placed>1e-6;sourceX=0){
        const amount=Math.min(length-placed,tileWidth-sourceX);
        draw(center,sourceX,amount,start+placed*scale);
        placed+=amount;
      }
    }
    tile(from,layout.cut);
    const cut=from+layout.cut*scale;
    tile(cut,(to-cut)/scale,true);
    if(layout.right)draw(right,0,capWidth,to);
    return true;
  }

  const create=()=>({
    platform:{x:lift.x,w:lift.w,y:lift.low},liftGoal:lift.low,liftActivated:false,
    gates:Object.fromEntries(gates.map(({id})=>[id,{travel:0,target:0}])),
    crusher:{bottom:crusher.rest,direction:0},impact:null,standingOn:null
  });
  function towards(current,target,speed){
    return current+Math.sign(target-current)*Math.min(speed,Math.abs(target-current));
  }
  function step(state,hero,swarm){
    const platform=state.platform, old=platform.y;
    platform.y=towards(old,state.liftGoal,2.15);
    for(const door of gates){
      const motion=state.gates[door.id];
      const travel=towards(motion.travel,motion.target,12);
      const occupied=actor=>actor&&Math.abs(actor.x-door.x)<gateCollisionHalf+actor.halfWidth&&
        actor.y-actor.height<door.y-travel*door.scale;
      // Finish closing once an occupant walks out of the panel's sweep.
      if(travel<motion.travel&&(occupied(hero)||occupied(swarm)))continue;
      motion.travel=travel;
    }
    const press=state.crusher;
    if(press.direction>0){
      press.bottom=towards(press.bottom,crusher.down,11);
      if(press.bottom===crusher.down)press.direction=-1;
    }else if(press.direction<0){
      press.bottom=towards(press.bottom,crusher.rest,4);
      if(press.bottom===crusher.rest)press.direction=0;
    }
    if(state.impact&&--state.impact.frames===0)state.impact=null;
    return platform.y-old;
  }
  function crushScarab(state,swarm,halfWidth){
    if(!swarm||swarm.defeated||state.crusher.bottom<floor-16)return false;
    if(swarm.x+halfWidth<crusher.left||swarm.x-halfWidth>crusher.right)return false;
    swarm.defeated=true;
    swarm.moving=false;
    return true;
  }
  function switchY(control,state){
    return control.mounted?state.platform.y:control.y;
  }
  // ART-A43 V1.1 uses a common 1200 × 1200 canvas for all four top layers.
  // A43 base alpha bounds x134..1064 inclusive on the 1200px source canvas.
  const strikeArt={x:600,y:1100,scale:.093,standingY:63,pressTravel:46,bodyLeft:134,bodyRight:1065};
  const strikeBody=control=>({left:control.x+(strikeArt.bodyLeft-strikeArt.x)*strikeArt.scale,
    right:control.x+(strikeArt.bodyRight-strikeArt.x)*strikeArt.scale});
  function strikeFoot(control,state){
    // A43's anchor is the pedestal's front bottom edge. Seat it on
    // the middle of the static paving, or between A44's standing
    // line (145) and front lip (180) on the narrower moving platform.
    const depth=control.mounted||control.deck?18*platformScale:54*ground.scale;
    return switchY(control,state)+depth;
  }
  function strike(state,hit){
    const control=controls.find(item=>{
      const y=strikeFoot(item,state)-(strikeArt.y-479)*strikeArt.scale;
      const bounds=strikeBody(item);
      return hit.x<bounds.right&&hit.x+hit.w>bounds.left&&hit.y<y+23&&hit.y+hit.h>y-23;
    });
    return control ? activate(state,control) : false;
  }
  function buttonOffset(control,state){
    return state.impact?.id===control.id&&state.impact.frames>12?strikeArt.pressTravel:0;
  }
  function buttonY(control,state){
    return strikeFoot(control,state)-(strikeArt.y-strikeArt.standingY-buttonOffset(control,state))*strikeArt.scale;
  }
  function buttonContact(state,hero,oldY,previousButtonY){
    if(hero.vy<0)return null;
    for(const [index,control] of controls.entries()){
      const top=buttonY(control,state);
      const bounds=strikeBody(control);
      if(hero.x<bounds.left||hero.x>=bounds.right||oldY>Math.max(top,previousButtonY[index])+.5||hero.y<top)continue;
      const entered=state.standingOn!==control.id;
      state.standingOn=control.id;
      return {y:entered&&activate(state,control)?buttonY(control,state):top,entered};
    }
    return null;
  }
  function activate(state,control){
    if(control.kind==='gate'){
      const motion=state.gates[control.target];
      motion.target=motion.target?0:gateTravel;
    }else if(control.kind==='crusher'){
      if(state.crusher.direction)return false;
      state.crusher.direction=1;
    }else{
      if(state.platform.y!==state.liftGoal)return false;
      state.liftGoal=state.platform.y===lift.low?lift.high:lift.low;
      state.liftActivated=true;
    }
    state.impact={id:control.id,frames:20};
    return true;
  }
  function gateBlocks(state,door,feet,height){
    return feet-height<door.y-state.gates[door.id].travel*door.scale;
  }
  function crossGate(state,oldX,x,feet,height,halfWidth){
    const edge=gateCollisionHalf+halfWidth;
    for(const door of gates){
      if(!gateBlocks(state,door,feet,height))continue;
      const left=door.x-edge,right=door.x+edge;
      if(oldX<=left)x=Math.min(x,left);
      else if(oldX>=right)x=Math.max(x,right);
      else if((oldX-door.x)*(x-oldX)<0)x=oldX;
    }
    return x;
  }
  function eastSwarmPatrol(halfWidth,safeEdge){
    return {
      left:ledges.at(-1).x+halfWidth,
      right:safeEdge-halfWidth
    };
  }
  const gateMasks=new WeakMap();
  function gateLayersReady(art){
    return [art.gateRearV11,art.gateLintelV11,art.gatePanelV11,art.gateMaskV11,art.gateFrontV11]
      .every(img=>img?.naturalWidth>0);
  }
  function gateRect(door){
    const {scale,scaleY,axisX,rearFootY,width,height}=gateArt;
    return [door.x-axisX*scale,door.y-rearFootY*scaleY,width*scale,height*scaleY];
  }
  function maskedGatePanel(ctx,art,door,motion){
    const offset=Math.round(motion.travel*gateArt.travel/gateTravel);
    let mask=gateMasks.get(door);
    if(!mask||mask.canvas.ownerDocument!==ctx.canvas.ownerDocument){
      const canvas=ctx.canvas.ownerDocument.createElement('canvas');
      canvas.width=gateArt.width;
      canvas.height=gateArt.height;
      mask={canvas};
      gateMasks.set(door,mask);
    }
    if(offset!==mask.offset||art.gateMaskV11!==mask.source||art.gatePanelV11!==mask.panel){
      const panel=mask.canvas.getContext('2d');
      panel.clearRect(0,0,gateArt.width,gateArt.height);
      panel.drawImage(art.gatePanelV11,0,-offset);
      panel.globalCompositeOperation='destination-in';
      panel.drawImage(art.gateMaskV11,0,0);
      panel.globalCompositeOperation='source-over';
      Object.assign(mask,{offset,source:art.gateMaskV11,panel:art.gatePanelV11});
    }
    return mask.canvas;
  }
  function drawPlatformDeck(ctx,art,x,top,width){
    const image=art.liftPlatform;
    if(!image?.naturalWidth)return;
    const {width:sourceWidth,height}=platformArt;
    if(width===lift.w){
      ctx.drawImage(image,x,top,width,height*platformScale);
      return;
    }
    // Extend only the official A44 deck's straight runs, preserving both caps.
    const cap=170, centerpiece=360, tileWidth=212;
    const center=x+(width-centerpiece*platformScale)/2;
    function slice(source,amount,left){
      ctx.drawImage(image,source,0,amount,height,left,top,amount*platformScale,height*platformScale);
    }
    function fill(from,to,source){
      for(let left=from;left<to-1e-5;left+=tileWidth*platformScale){
        slice(source,Math.min(tileWidth,(to-left)/platformScale),left);
      }
    }
    slice(0,cap,x);
    fill(x+cap*platformScale,center,442);
    slice((sourceWidth-centerpiece)/2,centerpiece,center);
    fill(center+centerpiece*platformScale,x+width-cap*platformScale,1430);
    slice(sourceWidth-cap,cap,x+width-cap*platformScale);
  }
  function crusherDeck(state){
    return {x:crusher.left,w:crusher.right-crusher.left,
      y:state.crusher.bottom-(platformArt.bottom-platformArt.standing)*platformScale};
  }
  function draw(ctx,art,state,cam,width){
    function image(key,x,y,scale){
      const i=art[key];
      if(!i?.naturalWidth||x>cam+width||x+i.naturalWidth*scale<cam)return;
      ctx.drawImage(i,x,y,i.naturalWidth*scale,i.naturalHeight*scale);
    }
    function liftRail(x,railY,deckY){
      image('liftTop',x,railY,platformScale);
      image('liftMid',x,railY+530*platformScale,platformScale);
      image('liftMid',x,railY+(530+590)*platformScale,platformScale);
      image('liftBottom',x,railY+(530+2*590)*platformScale,platformScale);
      image('liftCarriage',x,deckY-115*platformScale,platformScale);
    }
    function deck(x,top,w){
      if(x<=cam+width&&x+w>=cam)drawPlatformDeck(ctx,art,x,top,w);
    }
    const deckY=state.platform.y-platformArt.standing*platformScale;
    liftRail(lift.x,lift.high-56,deckY);
    deck(lift.x,deckY,lift.w);
    if(state.liftActivated)image('liftGlow',lift.x,deckY,platformScale);
    const crushDeckY=state.crusher.bottom-platformArt.bottom*platformScale;
    liftRail((crusher.left+crusher.right-lift.w)/2,crusher.rest-154,crushDeckY);
    deck(crusher.left,crushDeckY,crusher.right-crusher.left);
    for(const {x,y,w} of decks)deck(x,y-platformArt.standing*platformScale,w);
    for(const control of controls){
      const {scale}=strikeArt;
      const top=strikeFoot(control,state)-strikeArt.y*scale;
      const lit=control.kind==='gate'?state.gates[control.target].target>0:
        control.kind==='crusher'?state.crusher.direction!==0:state.liftActivated;
      const impact=state.impact?.id===control.id&&state.impact.frames;
      const shake=impact>14?Math.sin(impact*2)*(impact-14)/3:0;
      const x=control.x-strikeArt.x*scale+shake;
      image('strikeBase',x,top,scale);
      image(impact>14?'strikePressed':lit?'strikeActive':'strikeIdle',x,top,scale);
      if(lit)image('strikeGlow',x,top,scale);
      image('strikeSocket',x,top,scale);
      image(lit?'strikeButtonActive':'strikeButton',x,top+buttonOffset(control,state)*scale,scale);
      image('strikeSocketFront',x,top,scale);
      if(impact)image('strikeImpact',x,top,scale);
    }
    if(!gateLayersReady(art))return;
    for(const door of gates){
      const [x,y,w,h]=gateRect(door);
      if(x>cam+width||x+w<cam)continue;
      ctx.drawImage(art.gateRearV11,x,y,w,h);
      ctx.drawImage(art.gateLintelV11,x,y,w,h);
    }
  }
  function drawGateForeground(ctx,art,state,cam,width){
    if(!gateLayersReady(art))return;
    for(const door of gates){
      const [x,y,w,h]=gateRect(door);
      if(x>cam+width||x+w<cam)continue;
      ctx.drawImage(maskedGatePanel(ctx,art,door,state.gates[door.id]),x,y,w,h);
      ctx.drawImage(art.gateFrontV11,x,y,w,h);
    }
  }
  const api={files,readiness,well,lift,gate,gates,end,goal,eastExtension,guardExtension,eastScarabSafeEdge,gasNote,hydrogenSupply,bossNote,ledges,decks,controls,locations,ground,crusher,
    drawFloor,drawPlatformDeck,crusherDeck,create,step,strike,switchY,strikeFoot,buttonY,buttonContact,crossGate,
    eastSwarmPatrol,crushScarab,draw,drawGateForeground};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  else root.c35Surface=api;
})(globalThis);
