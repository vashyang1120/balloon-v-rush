// ART-A48 V1 and ART-A50 V1 canvas coordinates are from the approved manifests.
(function(root){
  'use strict';
  const frameMs=[55,65,75,105,130,170,200,240];
  const blastMs=frameMs.reduce((sum,ms)=>sum+ms,0);
  const phases=[
    ['blast',blastMs],['hurt',440],['arrival',1250],['loading',1500],
    ['departure',1100],['transport',1750]
  ];
  const files=Object.freeze({
    accidentSheet:'ART-A48-V1-spritesheet.webp',
    accidentFlash:'ART-A48-V1-fx-flash.webp',
    accidentWave:'ART-A48-V1-fx-shockwave.webp',
    accidentSparks:'ART-A48-V1-fx-sparks.webp',
    ambulanceBody:'ART-A50-V1-A-body.webp',
    ambulanceOpen:'ART-A50-V1-A-body-rear-open.webp',
    ambulanceRearWheel:'ART-A50-V1-A-wheel-rear.webp',
    ambulanceFrontWheel:'ART-A50-V1-A-wheel-front.webp',
    ambulanceLight:'ART-A50-V1-A-lightbar.webp',
    ambulanceRed:'ART-A50-V1-A-glow-red.webp',
    ambulanceBlue:'ART-A50-V1-A-glow-blue.webp',
    ambulanceStretcher:'ART-A50-V1-A-stretcher.webp',
    transportArt:'ART-A50-V1-B-emergency-transport.webp',
    recoveryArt:'ART-A49-V1-medical-recovery.webp'
  });
  const scale=.23;
  const clamp=(x,min,max)=>Math.min(max,Math.max(min,x));
  const mix=(a,b,t)=>a+(b-a)*t;
  const ease=t=>t*t*(3-2*t);
  function stage(elapsed){
    for(const [name,duration] of phases){
      if(elapsed<duration)return {name,ms:elapsed,progress:elapsed/duration};
      elapsed-=duration;
    }
    return {name:'room',ms:elapsed,progress:1};
  }
  function frameAt(ms){
    for(const [index,duration] of frameMs.entries()){
      if(ms<duration)return index;
      ms-=duration;
    }
    return frameMs.length-1;
  }
  function parking(surfaces,x,cam,width){
    // Choose a floor broad enough for both wheels and keep the loading door in view.
    const safe=surfaces.filter(s=>s.w>=270);
    const candidates=safe.flatMap(s=>[1,-1].map(face=>{
      const center=clamp(x+face*133,s.x+94,s.x+s.w-94);
      const rear=center-face*133;
      const overflow=Math.max(0,cam+40-center,center-(cam+width-40));
      return {center,rear,face,y:s.y,cost:Math.abs(x-rear)+overflow*3};
    }));
    return candidates.reduce((best,item)=>item.cost<best.cost?item:best);
  }
  function blastSize(at, bounds){
    // Frame four: visible extents from the 256,256 anchor at alpha > 40.
    const margin=22;
    return 512*Math.max(
      (at.x-bounds.left+margin)/218,(at.y-bounds.top+margin)/203,
      (bounds.right-at.x+margin)/214,(bounds.bottom-at.y+margin)/193);
  }
  function retryKind(accidents, gas){
    if(accidents.H&&accidents.U)return null;
    if(accidents[gas])return null;
    return accidents.H||accidents.U?'mixed':gas;
  }
  function drawBlast(g,art,at,ms,size){
    const left=at.x-size/2, top=at.y-size/2;
    const frame=frameAt(ms);
    g.save();
    if(art.accidentSheet)g.drawImage(art.accidentSheet,
      frame%4*512,Math.floor(frame/4)*512,512,512,left,top,size,size);
    for(const [key,start,end,magnification] of [
      ['accidentFlash',0,110,.72],['accidentWave',120,530,1.30],['accidentSparks',65,390,1]
    ]){
      if(ms<start||ms>=end||!art[key])continue;
      const progress=(ms-start)/(end-start);
      const diameter=size*magnification*(.66+progress*.52);
      g.globalAlpha=(1-progress)*.76;
      g.drawImage(art[key],at.x-diameter/2,at.y-diameter/2,diameter,diameter);
    }
    g.restore();
  }
  function drawVehicle(g,art,parking,step,cam,width,time,passenger){
    const {center,rear,face,y}=parking;
    const entering=step.name==='arrival', leaving=step.name==='departure';
    const entry=face>0?cam-185:cam+width+185;
    const exit=face>0?cam+width+185:cam-185;
    const x=entering?mix(entry,center,ease(step.progress)):leaving?mix(center,exit,ease(step.progress)):center;
    const travel=entering?x-entry:leaving?center-entry+x-center:center-entry;
    const open=step.name==='loading'&&step.progress>.15&&step.progress<.89;
    g.save();
    g.translate(x,y);
    g.scale(scale*face,scale);
    g.translate(-768,-772);
    for(const [part,cx] of [['ambulanceRearWheel',434],['ambulanceFrontWheel',1152]]){
      if(!art[part])continue;
      g.save();
      g.translate(cx,665);
      g.rotate(travel*face/(107*scale));
      g.drawImage(art[part],-cx,-665);
      g.restore();
    }
    if(open&&art.ambulanceStretcher){
      g.save();
      g.translate(-225*(1-ease(clamp((step.progress-.3)/.54,0,1))),0);
      g.drawImage(art.ambulanceStretcher,0,0);
      g.restore();
    }
    g.restore();
    if(open)passenger(rear,step.progress);
    g.save();
    g.translate(x,y);
    g.scale(scale*face,scale);
    g.translate(-768,-772);
    const body=open?art.ambulanceOpen:art.ambulanceBody;
    if(body)g.drawImage(body,0,0);
    if(art.ambulanceLight)g.drawImage(art.ambulanceLight,0,0);
    const glow=Math.floor(time/150)%2?art.ambulanceBlue:art.ambulanceRed;
    if(glow)g.drawImage(glow,0,0);
    g.restore();
  }
  const model={files,blastMs,frameAt,stage,parking,blastSize,retryKind,drawBlast,drawVehicle};
  if(typeof module!=='undefined'&&module.exports)module.exports=model;
  else root.c35Accident=model;
})(globalThis);
