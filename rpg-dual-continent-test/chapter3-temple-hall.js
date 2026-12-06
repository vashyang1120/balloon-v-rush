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
    {x:692, niche:1, statue:'legacyStatue1'},
    {x:1105, niche:2, statue:'legacyStatue2'},
    {x:1500, niche:3, statue:'legacyStatue3'},
    {x:1940, niche:4, statue:'legacyStatue4'},
    {x:2820, niche:5, statue:'legacyStatue5'},
    {x:5210, niche:6, statue:'companion_bubble'},
    {x:5520, niche:2, statue:'companion_curl'}
  ];
  for(let i=1;i<=6;i++){
    files['humanNiche'+i]=hallArt('bg_human_niche_0'+i);
  }
  for(let i=1;i<=5;i++){
    files['legacyStatue'+i]='hall/temple_companion_statue_legacy_0'+i+'.webp';
  }
  const guardians = [{x:248, statue:'pompom'}, {x:5900, statue:'eric'}];
  const corridors = [514, 2250, 2625, 3755, 4580, 5670, 6280];
  const reliefs = [897, 1268, 1680, 2500, 3890, 5020, 6210];
  const pillars = [456, 602, 775, 1038, 1178, 1390, 1581, 1812, 2100, 2370, 2680, 2965, 3655, 3970, 4320, 4530, 5100, 5380, 5710, 6125, 6385];
  const windows = [418, 689, 944, 1185, 1437, 1655, 1890, 2150, 2411, 2660, 3050, 3545, 3945, 4400, 4770, 5160, 5500, 5950, 6290];
  const extent=6520;
  const artFloor=460, base=448;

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
    row(ctx,art.sandstone,cam*.72,0,width,470);
  }

  function architecture(ctx,art,cam,width){
    function place(key,x,feet,scale=.5){
      const image=art[key];
      if(!image?.naturalWidth)return;
      const w=image.naturalWidth*scale,h=image.naturalHeight*scale;
      if(x+w/2<cam||x-w/2>cam+width)return;
      ctx.drawImage(image,x-w/2,feet-h,w,h);
    }
    for(const x of corridors)place('corridor',x,artFloor);
    for(const x of reliefs)place('relief',x,artFloor,.38);
    for(const {x} of guardians)place('guardianNiche',x,artFloor);
    for(const {x,niche,statue} of people){
      place('humanNiche'+niche,x,artFloor);
      place(statue,x,base,184/art[statue]?.naturalHeight);
    }
    for(const x of pillars)place('pillar',x,artFloor);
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
