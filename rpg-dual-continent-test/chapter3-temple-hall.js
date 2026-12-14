// ART-A42 V1 module anchors use half of the 1920×1080 source reference.
// A41 V3 supplies the order and spacing of the architectural bays.
(function (root) {
  'use strict';
  const hallArt = (name, version=1) => 'hall/temple_'+name+'_v'+version+'.webp';
  const files = {
    sandstone: hallArt('bg_sandstone_wall'),
    beam: hallArt('bg_beam_teal'),
    corridor: hallArt('bg_deep_arch_corridor'),
    relief: hallArt('bg_balloon_relief'),
    guardianNiche: hallArt('bg_guardian_niche'),
    pillar: hallArt('bg_support_pillar'),
    clerestory: hallArt('bg_clerestory_window'),
    light: hallArt('bg_soft_light_ray'),
    pompom: hallArt('pengpeng_guardian_composite',2),
    eric: hallArt('eric_guardian_composite',3)
  };
  const people = [
    {x:692, niche:1, statue:'legacyStatue1', pedestal:[121,365]},
    {x:1105, niche:2, statue:'legacyStatue2', pedestal:[82,354]},
    {x:1500, niche:3, statue:'legacyStatue3', pedestal:[143,373]},
    {x:1940, niche:4, statue:'legacyStatue4', pedestal:[70,357]},
    {x:2820, niche:5, statue:'legacyStatue5', pedestal:[104,366]},
    {x:5192, niche:6, statue:'companion_bubble', pedestal:[204,750]},
    {x:5318, niche:2, statue:'companion_curl', pedestal:[127,750]}
  ];
  for(let i=1;i<=6;i++){
    files['humanNiche'+i]=hallArt('bg_human_niche_0'+i);
  }
  for(let i=1;i<=5;i++){
    files['legacyStatue'+i]='hall/temple_companion_statue_legacy_0'+i+'.webp';
  }
  // Pupil centers and ellipse radii on the original guardian composites.
  const guardians = [
    {x:248, statue:'pompom', eyes:[[595,101,10,5,-.25],[674,129,7,6,.45]]},
    {x:5900, statue:'eric', eyes:[[617,122,5,7,-.25],[676,114,7,5,-.25]]}
  ];
  const corridors = [514, 2250, 2625, 5670, 6280];
  const reliefs = [897, 1268, 1680, 2500, 5020, 6210];
  const pillars = [456, 602, 775, 1038, 1178, 1390, 1581, 1812, 2100, 2370, 2680, 2965, 5100, 5380, 5710, 6125, 6385];
  const windows = [418, 689, 944, 1185, 1437, 1655, 1890, 2150, 2411, 2660, 3050, 3545, 3945, 4400, 4770, 5160, 5500, 5950, 6290];
  const extent=6520;
  const artFloor=460, base=448;
  const paving=470;
  // Historical A41 V4 contract retained for existing QA compatibility.
  // P11 PM cancelled the new background: registration remains null.
  const v4Zones=Object.freeze([
    ['A',0,1343],['B',1343,3200],['C',3200,4450],
    ['D',4450,5900],['E',5900,7305],['F',7305,8085]
  ].map(([id,start,end])=>Object.freeze({id,start,end})));
  const v4Anchors=Object.freeze({width:8085,height:540,scale:2,seamBleed:64,
    floor:470,rearSill:460,guardianSole:448,beamBottom:105,
    humans:Object.freeze([692,1105,1500,1940,2820,5192,5318]),
    guardians:Object.freeze([248,7465]),ericNiche:Object.freeze([7271,7659]),
    well:Object.freeze([1227,1343]),shaftReturn:7725,goal:7935});
  // Registration adapter: map the approved delivery manifest's six PNGs
  // to these exact core intervals and explicit left/right bleed in world px.
  // This is an engine-side contract, not an assumption about the artist's
  // final manifest field names.
  function validateV4Manifest(manifest){
    if(!manifest||manifest.width!==8085||manifest.height!==540||manifest.scale!==2||
       !Array.isArray(manifest.regions)||manifest.regions.length!==6)throw new Error('A41 V4 world size or region count');
    const paths=new Set();
    const regions=manifest.regions.map((r,i)=>{
      const zone=v4Zones[i];
      if(r.id!==zone.id||r.start!==zone.start||r.end!==zone.end)throw new Error('A41 V4 core interval '+zone.id);
      if(![r.leftBleed,r.rightBleed].every(v=>Number.isInteger(v)&&v>=0&&v<=64))throw new Error('A41 V4 bleed '+zone.id);
      if(r.width!==2*(zone.end-zone.start+r.leftBleed+r.rightBleed)||r.height!==1080)throw new Error('A41 V4 PNG dimensions '+zone.id);
      if(typeof r.file!=='string'||!/^hall\/[A-Za-z0-9_./-]+\.png$/i.test(r.file)||r.file.split('/').includes('..')||paths.has(r.file))throw new Error('A41 V4 PNG path '+zone.id);
      paths.add(r.file);
      return Object.freeze({...r,key:'hallV4'+zone.id});
    });
    for(let i=1;i<regions.length;i++)if(regions[i-1].rightBleed+regions[i].leftBleed<64)throw new Error('A41 V4 unsafe seam '+regions[i].id);
    return Object.freeze({...manifest,regions:Object.freeze(regions)});
  }
  const approvedV4Manifest=null;
  const activeV4=approvedV4Manifest?validateV4Manifest(approvedV4Manifest):null;
  function v4Files(manifest){
    return Object.fromEntries((manifest?.regions??[]).map(r=>[r.key,r.file]));
  }
  Object.assign(files,v4Files(activeV4));
  function v4Ready(art,manifest=activeV4){
    return Boolean(manifest&&manifest.regions.every(r=>{
      const image=art[r.key];return image?.naturalWidth===r.width&&image.naturalHeight===r.height;
    }));
  }
  function drawV4Backdrop(ctx,art,cam,width,manifest=activeV4){
    if(!v4Ready(art,manifest))return false;
    // Only the approved core is shown. The shared bleed is for art seam
    // safety; it is not stretched, mirrored, blended or double drawn.
    for(const r of manifest.regions){
      if(r.end<=cam||r.start>=cam+width)continue;
      const w=r.end-r.start;
      ctx.drawImage(art[r.key],r.leftBleed*2,0,w*2,1080,r.start-cam,0,w,540);
    }
    return true;
  }
  // Source-pixel axes of the recessed opening, measured at the sill.
  const nicheSupports = {
    1:[123,577], 2:[122,577], 3:[120,575],
    4:[121,577], 5:[120,576], 6:[124,579]
  };

  function statuePlacement(person, nicheImage, statueImage){
    const [axis,sill]=nicheSupports[person.niche];
    const [pedestalX,pedestalY]=person.pedestal;
    const scale=184/statueImage.naturalHeight;
    const x=person.x+(axis-nicheImage.naturalWidth/2)*.5;
    const y=artFloor-(nicheImage.naturalHeight-sill)*.5;
    return {x,y,left:x-pedestalX*scale,top:y-pedestalY*scale,
      width:statueImage.naturalWidth*scale,height:statueImage.naturalHeight*scale};
  }

  function row(ctx,image,offset,y,width,height,scale=.5){
    if(!image?.naturalWidth)return;
    const tileWidth=image.naturalWidth*scale;
    const first=Math.floor(offset/tileWidth);
    for(let i=first;i*tileWidth-offset<width;i++){
      const x=i*tileWidth-offset;
      ctx.save();
      ctx.translate(x,0);
      if(i%2){ctx.translate(tileWidth,0);ctx.scale(-1,1);}
      ctx.drawImage(image,0,y,tileWidth,height);
      ctx.restore();
    }
  }

  function backdrop(ctx,art,cam,width){
    if(drawV4Backdrop(ctx,art,cam,width))return;
    const wall=art.sandstone;
    // R9 Patch 3: one complete proportional wall row down to the viewport
    // bottom. No second strip, vertical reflection or compressed wall seam.
    if(wall?.naturalHeight)row(ctx,wall,cam*.72,0,width,540,540/wall.naturalHeight);
  }

  function glowEyes(ctx,eyes,left,top,scale,age){
    const duration=32;
    if(!(age>=0&&age<duration))return;
    ctx.save();
    ctx.globalAlpha*=Math.min(1,(age+1)/5,(duration-age)/10);
    ctx.translate(left,top);
    ctx.scale(scale,scale);
    for(const [x,y,rx,ry,angle] of eyes){
      ctx.save();
      ctx.translate(x,y);
      ctx.rotate(angle);
      ctx.scale(rx,ry);
      const light=ctx.createRadialGradient(0,0,0,0,0,1);
      light.addColorStop(0,'#fff6be');
      light.addColorStop(.56,'#ffcb4a');
      light.addColorStop(1,'rgba(242,161,24,0)');
      ctx.fillStyle=light;
      ctx.beginPath();
      ctx.ellipse(0,0,1,1,0,0,Math.PI*2);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }

  function drawHumanStatue(ctx,art,person,cam,width){
    const niche=art['humanNiche'+person.niche],statue=art[person.statue];
    if(!niche?.naturalWidth||!statue?.naturalWidth)return;
    const {left,top,width:w,height}=statuePlacement(person,niche,statue);
    if(left+w>=cam&&left<=cam+width)ctx.drawImage(statue,left,top,w,height);
  }
  function drawGuardianStatues(ctx,art,cam,width,shrineId,shrineAge,position){
    for(const {x:anchor,statue,eyes} of guardians){
      const x=position(anchor);
      const image=art[statue];
      if(!image?.naturalWidth||x+137<cam||x-137>cam+width)continue;
      const scale=274/image.naturalWidth;
      const height=image.naturalHeight*scale;
      const left=x-137, top=base-height;
      ctx.drawImage(image,left,top,274,height);
      if(statue===shrineId)glowEyes(ctx,eyes,left,top,scale,shrineAge);
    }
  }
  function architecture(ctx,art,cam,width,shrineId,shrineAge,eastExtension=0,guardExtension=0){
    const position=x=>x>=5880?x+eastExtension:x>=5670?x+eastExtension-guardExtension:x;
    if(v4Ready(art)){
      // The formal background already carries the fixed architecture and
      // niches. Existing light, statues, their eyes, terrain and mechanisms
      // remain independent live layers.
      for(const person of people)drawHumanStatue(ctx,art,person,cam,width);
      drawLights();
      drawGuardianStatues(ctx,art,cam,width,shrineId,shrineAge,position);
      return;
    }
    function placeAt(key,x,feet,scale=.5){
      const image=art[key];
      if(!image?.naturalWidth)return;
      const w=image.naturalWidth*scale,h=image.naturalHeight*scale;
      if(x+w/2<cam||x-w/2>cam+width)return;
      ctx.drawImage(image,x-w/2,feet-h,w,h);
    }
    function drawLights(){
      for(const x of [420,943,1438,2140,2655,3280,3830,4460,4900,5360,5880,6315]){
        placeAt('light',position(x+30),431);
      }
      if(guardExtension)for(const x of [6200,6570,6930,7190])placeAt('light',x,431);
    }
    // Restore the authored R9 depth order. Partial overlap of architectural
    // frames is intentional: pillars cap the rear bay edges, not a competing
    // rectangle packing problem. Never dynamically shift or omit a module.
    for(const x of corridors)placeAt('corridor',x===6280&&eastExtension?7975:position(x),artFloor);
    // The old relief at 2500 visibly occluded the adjacent recessed arch.
    // Use the measured 235px bay between the two arches; the eastern relief
    // likewise sits in its complete bay between Eric and the exit arch.
    for(const x of reliefs)placeAt('relief',x===2500?2438:x===6210&&eastExtension?7780:position(x),artFloor,.38);
    // Explicit local extension in the new guard hall. These are full A42
    // modules at the historical scale; no extra pillars in the high walkway.
    if(guardExtension){
      placeAt('corridor',6540,artFloor);
      for(const x of [6240,6925])placeAt('relief',x,artFloor,.38);
    }
    for(const {x} of guardians)placeAt('guardianNiche',position(x),artFloor);
    for(const person of people){
      const nicheKey='humanNiche'+person.niche;
      placeAt(nicheKey,position(person.x),artFloor);
      drawHumanStatue(ctx,art,person,cam,width);
    }
    // The two adjacent late human niches now sit at the locked 5192/5318.
    // Move only their right decorative framing column clear of the outer jamb.
    for(const x of pillars){
      const fixed=x===1038?1035:eastExtension&&x===5380?5408:eastExtension&&x===5710?5963:eastExtension&&x===6385?7888:position(x);
      placeAt('pillar',fixed,artFloor);
    }
    if(guardExtension)for(const x of [6105,6390,6705,7060,7230])placeAt('pillar',x,artFloor);

    // The beam is a continuous world-anchored cornice. Native pillar height
    // 356.5 reaches its underside at y=103.5 (beam bottom y=105).
    ctx.save();
    ctx.translate(cam,0);
    row(ctx,art.beam,cam,0,width,105);
    ctx.restore();
    const windowSites=windows.map(position);
    if(guardExtension)windowSites.push(6190,6440,6720,7040);
    for(const x of windowSites)placeAt('clerestory',x,131);
    drawLights();
    drawGuardianStatues(ctx,art,cam,width,shrineId,shrineAge,position);
  }

  function foreground(ctx,art,end=extent,cam=0,viewport=960){
    if(v4Ready(art))return; // avoid old decorative endpoint columns over formal art
    const pillar=art.pillar;
    if(!pillar?.naturalWidth)return;
    // Foreground boundary columns sit on the near paving lip and have a
    // slightly faster parallax than the world-anchored middle architecture.
    const height=509,width=pillar.naturalWidth*height/pillar.naturalHeight;
    for(const [x,anchorCam] of [[-37,0],[end-51,Math.max(0,end-viewport)]]){
      const left=x-.10*(cam-anchorCam);
      if(left+width<cam||left>cam+viewport)continue;
      ctx.drawImage(pillar,left,495-height,width,height);
    }
  }

  const model={files,extent,backdrop,architecture,foreground,
    v4:{zones:v4Zones,anchors:v4Anchors,validate:validateV4Manifest,files:v4Files,ready:v4Ready,draw:drawV4Backdrop}};
  if(typeof module!=='undefined'&&module.exports)module.exports=model;
  else root.c35HallArt=model;
})(globalThis);
