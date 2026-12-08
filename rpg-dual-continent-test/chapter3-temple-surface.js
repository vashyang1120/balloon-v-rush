// Temple surface geometry and the approved mechanism modules.
(function(root){
  'use strict';
  const floor=470;
  const lift={x:3200,w:300,low:floor,high:265};
  const gate={x:4910,y:floor,scale:.32};
  const gateFrame={width:1133,height:1388,anchorX:566,anchorY:1369,openingRight:873,openingTop:655};
  // ART-A45 V1.1 layers share the 1000 × 1570 reference canvas.
  // Match the existing slab width in world space, with the front column on the paving.
  const gateArt={width:1000,height:1570,axisX:499,frontFootY:1521,rearTopY:730,rearFootY:1461,
    scale:716*gate.scale/578,travel:740};
  const end=6520;
  const goal=6370;
  const gasNote={x:2520,y:420};
  const bossNote={x:5610,y:420};
  const ledges=[
    {x:3500,y:lift.high,w:510},{x:4030,y:329,w:185},
    {x:4240,y:392,w:190},{x:4450,y:floor,w:end-4450},
  ];
  const controls=[
    {id:'low',x:3100,y:floor,kind:'lift',target:lift.low,nearTarget:lift.high},
    {id:'ride',x:3360,kind:'lift'},
    {id:'high',x:3600,y:lift.high,kind:'lift',target:lift.high,nearTarget:lift.low},
    {id:'gate',x:4700,y:floor,kind:'gate'},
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
    gateFrame:file('gate_frame'),gatePanel:file('gate_panel'),gateGlow:file('gate_activation_glow'),
    gateRearV11:file('gate_rear_column','1_1'),gateLintelV11:file('gate_lintel','1_1'),
    gatePanelV11:file('gate_panel','1_1'),gateMaskV11:file('gate_aperture_mask','1_1'),
    gateFrontV11:file('gate_front_column','1_1'),gateGlowV11:file('gate_activation_glow','1_1'),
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
    platform:{x:lift.x,w:lift.w,y:lift.low},liftGoal:lift.low,gateTravel:0,
    gateOpening:false,impact:null,liftActivated:false,standingOn:null
  });
  function step(state){
    const platform=state.platform;
    const old=platform.y;
    platform.y+=Math.sign(state.liftGoal-old)*Math.min(2.15,Math.abs(state.liftGoal-old));
    if(state.gateOpening)state.gateTravel=Math.min(729,state.gateTravel+12);
    if(state.impact&&--state.impact.frames===0)state.impact=null;
    return platform.y-old;
  }
  function switchY(control,state){
    return control.id==='ride'?state.platform.y:control.y;
  }
  // ART-A43 V1.1 uses a common 1200 × 1200 canvas for all four top layers.
  const strikeArt={x:600,y:1100,scale:.093,standingY:63,pressTravel:46};
  function strikeFoot(control,state){
    // A43's anchor is the pedestal's front bottom edge. Seat it on
    // the middle of the static paving, or between A44's standing
    // line (145) and front lip (180) on the narrower moving platform.
    const depth=control.id==='ride'?18*lift.w/2172:54*ground.scale;
    return switchY(control,state)+depth;
  }
  function strike(state,hit){
    const control=controls.find(item=>{
      const y=strikeFoot(item,state)-(strikeArt.y-479)*strikeArt.scale;
      return hit.x<item.x+26&&hit.x+hit.w>item.x-26&&hit.y<y+23&&hit.y+hit.h>y-23;
    });
    return control ? activate(state,control) : false;
  }
  const buttonHalfWidth=19;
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
      if(Math.abs(hero.x-control.x)>=buttonHalfWidth||oldY>Math.max(top,previousButtonY[index])+.5||hero.y<top)continue;
      const entered=state.standingOn!==control.id;
      state.standingOn=control.id;
      return {y:entered&&activate(state,control)?buttonY(control,state):top,entered};
    }
    return null;
  }
  function activate(state,control){
    if(control.kind==='gate'){
      if(state.gateOpening)return false;
      state.gateOpening=true;
    }else{
      if(state.platform.y!==state.liftGoal)return false;
      const otherEnd=state.platform.y===lift.low?lift.high:lift.low;
      state.liftGoal=control.id==='ride'?otherEnd:
        state.platform.y===control.target?control.nearTarget:control.target;
      state.liftActivated=true;
    }
    state.impact={id:control.id,frames:20};
    return true;
  }
  function crossGate(state,oldX,x,feet,height,halfWidth){
    const bottom=gate.y-state.gateTravel*gate.scale;
    if(feet-height>=bottom)return x;
    // The raised slab only blocks its own passage and only while overlapping the hero.
    const edge=358*gate.scale+halfWidth;
    const left=gate.x-edge,right=gate.x+edge;
    if(oldX<=left)return Math.min(x,left);
    if(oldX>=right)return Math.max(x,right);
    return oldX;
  }
  let maskedPanel, lastMask, lastPanel, lastOffset;
  function gateLayersReady(art){
    return [art.gateRearV11,art.gateLintelV11,art.gatePanelV11,art.gateMaskV11,art.gateFrontV11]
      .every(img=>img?.naturalWidth>0);
  }
  function drawLayeredGate(ctx,art,state,cam,width){
    const {scale,axisX,frontFootY,rearTopY,rearFootY,travel}=gateArt;
    const x=gate.x-axisX*scale,y=gate.y-frontFootY*scale,w=gateArt.width*scale,h=gateArt.height*scale;
    if(x>cam+width||x+w<cam)return;
    const offset=Math.round(state.gateTravel*travel/729);
    if(!maskedPanel){
      maskedPanel=ctx.canvas.ownerDocument.createElement('canvas');
      maskedPanel.width=gateArt.width;
      maskedPanel.height=gateArt.height;
    }
    if(offset!==lastOffset||art.gateMaskV11!==lastMask||art.gatePanelV11!==lastPanel){
      const panel=maskedPanel.getContext('2d');
      panel.clearRect(0,0,gateArt.width,gateArt.height);
      panel.drawImage(art.gatePanelV11,0,-offset);
      panel.globalCompositeOperation='destination-in';
      panel.drawImage(art.gateMaskV11,0,0);
      panel.globalCompositeOperation='source-over';
      lastOffset=offset;lastMask=art.gateMaskV11;lastPanel=art.gatePanelV11;
    }
    // The temple uses a flat paving surface. Keep the rear column attached
    // under the lintel and extend its foot to the same paving as the front.
    const rearFit=(frontFootY-rearTopY)/(rearFootY-rearTopY);
    const rearY=y+rearTopY*scale*(1-rearFit);
    ctx.drawImage(art.gateRearV11,x,rearY,w,h*rearFit);
    ctx.drawImage(maskedPanel,x,y,w,h);
    ctx.drawImage(art.gateLintelV11,x,y,w,h);
  }
  function draw(ctx,art,state,cam,width){
    function image(key,x,y,scale){
      const i=art[key];
      if(!i?.naturalWidth||x>cam+width||x+i.naturalWidth*scale<cam)return;
      ctx.drawImage(i,x,y,i.naturalWidth*scale,i.naturalHeight*scale);
    }
    const platformScale=lift.w/2172;
    const railY=lift.high-56;
    // The V1.1 middle module tiles against itself with matching edge
    // pixels. Two copies cover the existing 205-unit travel.
    image('liftTop',lift.x,railY,platformScale);
    image('liftMid',lift.x,railY+530*platformScale,platformScale);
    image('liftMid',lift.x,railY+(530+590)*platformScale,platformScale);
    image('liftBottom',lift.x,railY+(530+2*590)*platformScale,platformScale);
    const deckY=state.platform.y-145*platformScale;
    image('liftCarriage',lift.x,deckY-115*platformScale,platformScale);
    image('liftPlatform',lift.x,deckY,platformScale);
    if(state.liftActivated)image('liftGlow',lift.x,deckY,platformScale);
    for(const control of controls){
      const {scale}=strikeArt;
      const top=strikeFoot(control,state)-strikeArt.y*scale;
      const lit=control.kind==='gate'?state.gateOpening:state.liftActivated;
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
    if(gateLayersReady(art)){
      drawLayeredGate(ctx,art,state,cam,width);
      return;
    }
    const s=gate.scale,gx=gate.x-gateFrame.anchorX*s,gy=gate.y-gateFrame.anchorY*s;
    ctx.save();
    ctx.beginPath();
    ctx.rect(gx,gy+50*s,1133*s,1319*s);
    ctx.clip();
    image('gatePanel',gx+208*s,gy+(629-state.gateTravel)*s,s);
    ctx.restore();
    ctx.save();
    ctx.beginPath();
    ctx.rect(gx,gy,gateFrame.width*s,gateFrame.openingTop*s);
    ctx.rect(gx,gy+gateFrame.openingTop*s,gateFrame.openingRight*s,(gateFrame.height-gateFrame.openingTop)*s);
    ctx.clip();
    image('gateFrame',gx,gy,s);
    ctx.restore();
    if(state.gateOpening)image('gateGlow',gx,gy,s);
  }
  function drawGateForeground(ctx,art,cam,width,state){
    if(gateLayersReady(art)){
      const {scale,axisX,frontFootY}=gateArt;
      const x=gate.x-axisX*scale,y=gate.y-frontFootY*scale;
      const w=gateArt.width*scale,h=gateArt.height*scale;
      if(x<=cam+width&&x+w>=cam){
        ctx.drawImage(art.gateFrontV11,x,y,w,h);
        if(state?.gateOpening&&art.gateGlowV11?.naturalWidth)ctx.drawImage(art.gateGlowV11,x,y,w,h);
      }
      return;
    }
    const frame=art.gateFrame, s=gate.scale;
    const gx=gate.x-gateFrame.anchorX*s,gy=gate.y-gateFrame.anchorY*s;
    const {openingRight:x,openingTop:y}=gateFrame;
    if(!frame?.naturalWidth||gx+x*s>cam+width||gx+gateFrame.width*s<cam)return;
    const w=gateFrame.width-x,h=gateFrame.height-y;
    ctx.drawImage(frame,x,y,w,h,gx+x*s,gy+y*s,w*s,h*s);
  }
  const api={files,readiness,lift,gate,end,goal,gasNote,bossNote,ledges,controls,locations,ground,drawFloor,create,step,strike,strikeFoot,buttonY,buttonContact,crossGate,draw,drawGateForeground};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  else root.c35Surface=api;
})(globalThis);
