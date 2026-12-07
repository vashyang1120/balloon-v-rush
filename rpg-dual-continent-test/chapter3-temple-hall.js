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
    {x:5210, niche:6, statue:'companion_bubble', pedestal:[204,750]},
    {x:5520, niche:2, statue:'companion_curl', pedestal:[127,750]}
  ];
  for(let i=1;i<=6;i++){
    files['humanNiche'+i]=hallArt('bg_human_niche_0'+i);
  }
  for(let i=1;i<=5;i++){
    files['legacyStatue'+i]='hall/temple_companion_statue_legacy_0'+i+'.webp';
  }
  const guardians = [{x:248, statue:'pompom'}, {x:5900, statue:'eric'}];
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
    // Keep an uninterrupted rear wall behind the high bay down to the
    // bottom of the frame. Preserve the sandstone module's aspect ratio.
    const wall=art.sandstone;
    if(wall?.naturalHeight)row(ctx,wall,cam*.72,0,width,540,540/wall.naturalHeight);
  }

  function architecture(ctx,art,cam,width){
    function place(key,x,feet,scale=.5){
      const image=art[key];
      if(!image?.naturalWidth)return;
      const w=image.naturalWidth*scale,h=image.naturalHeight*scale;
      if(x+w/2<cam||x-w/2>cam+width)return;
      ctx.drawImage(image,x-w/2,feet-h,w,h);
    }
    for(const x of corridors)place('corridor',x,paving);
    for(const x of reliefs)place('relief',x,artFloor,.38);
    for(const {x} of guardians)place('guardianNiche',x,artFloor);
    for(const person of people){
      const nicheKey='humanNiche'+person.niche;
      const niche=art[nicheKey],statue=art[person.statue];
      place(nicheKey,person.x,artFloor);
      if(!niche?.naturalWidth||!statue?.naturalWidth)continue;
      const {left,top,width:w,height}=statuePlacement(person,niche,statue);
      if(left+w>=cam&&left<=cam+width)ctx.drawImage(statue,left,top,w,height);
    }
    for(const x of pillars)place('pillar',x,paving);
    ctx.save();
    ctx.translate(cam,0);
    row(ctx,art.beam,cam,0,width,105);
    ctx.restore();
    for(const x of windows)place('clerestory',x,131);
    for(const x of [420,943,1438,2140,2655,3280,3830,4460,4900,5360,5880,6315])place('light',x+30,431);
    for(const {x,statue} of guardians)place(statue,x,base,274/art[statue]?.naturalWidth);
  }

  function foreground(ctx,art){
    const pillar=art.pillar;
    if(!pillar?.naturalWidth)return;
    const width=83;
    for(const x of [-37,extent-51]){
      ctx.drawImage(pillar,x,-14,width,509);
    }
  }

  const model={files,extent,backdrop,architecture,foreground};
  if(typeof module!=='undefined'&&module.exports)module.exports=model;
  else root.c35HallArt=model;
})(globalThis);
