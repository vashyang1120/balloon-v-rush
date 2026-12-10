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

  function row(ctx,image,offset,y,width,height){
    if(!image?.naturalWidth)return;
    const tileWidth=image.naturalWidth*.5;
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
    const wall=art.sandstone;
    if(!wall?.naturalWidth)return;
    row(ctx,wall,cam*.72,0,width,paving);
    // Repeat the masonry at its original half-scale below the rear sill;
    // never reflect the architecture vertically at the elevated walkway.
    row(ctx,wall,cam*.72,paving,width,wall.naturalHeight*.5);

    // Recessed wall-to-paving joint under the stone bases.
    const joint=ctx.createLinearGradient(0,artFloor,0,paving);
    joint.addColorStop(0,'rgba(64,34,12,0)');
    joint.addColorStop(.7,'rgba(64,34,12,.34)');
    joint.addColorStop(1,'rgba(64,34,12,.58)');
    ctx.save();
    ctx.fillStyle=joint;
    ctx.fillRect(0,artFloor,width,paving-artFloor);
    ctx.restore();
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

  function architecture(ctx,art,cam,width,shrineId,shrineAge,eastExtension=0,guardExtension=0){
    const position=x=>x>=5880?x+eastExtension:x>=5670?x+eastExtension-guardExtension:x;
    function placeAt(key,x,feet,scale=.5){
      const image=art[key];
      if(!image?.naturalWidth)return;
      const w=image.naturalWidth*scale,h=image.naturalHeight*scale;
      if(x+w/2<cam||x-w/2>cam+width)return;
      ctx.drawImage(image,x-w/2,feet-h,w,h);
    }
    // A42 architectural bays are opaque, not transparent props. Reserve the
    // accepted statue facades before arranging any decorative masonry.
    const occupied=[];
    const reserve=(x,w)=>occupied.push([x-w/2,x+w/2]);
    const widthOf=(key,scale=.5,fallback=244)=>(art[key]?.naturalWidth||fallback)*scale;
    const fits=(x,w)=>occupied.every(([l,r])=>x+w/2<=l+.5||x-w/2>=r-.5);
    for(const {x} of guardians)reserve(position(x),widthOf('guardianNiche',.5,776));
    for(const person of people)reserve(position(person.x),widthOf('humanNiche'+person.niche));
    const bays=[];
    function bay(key,x,scale=.5,fallback=244,shift=0){
      const w=widthOf(key,scale,fallback);
      // Shift only decorative modules into an adjacent free bay, never a shrine
      // or a human statue. No arbitrary crop, distortion or overpainting.
      const candidates=[x];
      for(let d=4;d<=shift;d+=4)candidates.push(x-d,x+d);
      const at=candidates.find(cx=>cx-w/2>=0&&cx+w/2<=extent+eastExtension&&fits(cx,w));
      if(at===undefined)return;
      reserve(at,w);bays.push({key,x:at,scale,w});
    }
    for(const x of corridors)bay('corridor',position(x),.5,280,24);
    for(const x of reliefs)bay('relief',position(x),.38,598,32);
    if(guardExtension){
      for(const x of [6480,7100])bay('relief',x,.38,598,32);
    }
    // Fill the long elevated route with wall supports behind the playable
    // platforms. Their bases share the rear architectural sill, not deck Y.
    const supports=[...pillars.map(position),3105,3515,3990,4420,4740];
    if(guardExtension)supports.push(6280,6570,6930,7210);
    for(const x of supports)bay('pillar',x,.5,114,32);
    for(const {key,x,scale} of bays)placeAt(key,x,artFloor,scale);

    for(const x of [420,943,1438,2140,2655,3280,3830,4460,4900,5360,5880,6315]){
      // The supplied light has a small transparent visible core, so it
      // remains a subtle lighting layer instead of another opaque bay.
      ctx.save();ctx.globalAlpha*=.62;
      placeAt('light',position(x+30),431);
      ctx.restore();
    }

    // All approved niches, statue placement and shrine eye anchors stay fixed.
    for(const {x} of guardians)placeAt('guardianNiche',position(x),artFloor);
    for(const person of people){
      const nicheKey='humanNiche'+person.niche;
      const niche=art[nicheKey],statue=art[person.statue];
      placeAt(nicheKey,position(person.x),artFloor);
      if(!niche?.naturalWidth||!statue?.naturalWidth)continue;
      const {left,top,width:w,height}=statuePlacement(person,niche,statue);
      if(left+w>=cam&&left<=cam+width)ctx.drawImage(statue,left,top,w,height);
    }

    // The beam is a continuous world-anchored cornice. Native pillar height
    // 356.5 reaches its underside at y=103.5 (beam bottom y=105).
    ctx.save();
    ctx.translate(cam,0);
    row(ctx,art.beam,cam,0,width,105);
    ctx.restore();
    const windowSites=windows.map(position);
    if(guardExtension)windowSites.push(6190,6440,6720,7040);
    for(const x of windowSites){
      const w=widthOf('clerestory',.5,126);
      // Windows occupy the clerestory band; don't paste them over capitals.
      if(bays.some(b=>b.key==='pillar'&&Math.abs(b.x-x)<(b.w+w)/2))continue;
      placeAt('clerestory',x,131);
    }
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

  function foreground(ctx,art,end=extent,cam=0,viewport=960){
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

  const model={files,extent,backdrop,architecture,foreground};
  if(typeof module!=='undefined'&&module.exports)module.exports=model;
  else root.c35HallArt=model;
})(globalThis);
