'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const hall=require('../chapter3-temple-hall.js'),surface=require('../chapter3-temple-surface.js');
const source=fs.readFileSync(require.resolve('../chapter3-temple-hall.js'),'utf8');
const runtime=fs.readFileSync(require.resolve('../chapter3-temple.js'),'utf8');
function manifest(){
  return {width:8085,height:540,scale:2,regions:hall.v4.zones.map(({id,start,end},i)=>{
    const leftBleed=i?64:0,rightBleed=i<5?64:0;
    return {id,start,end,leftBleed,rightBleed,width:2*(end-start+leftBleed+rightBleed),height:1080,file:'hall/A41-V4-'+id+'.png'};
  })};
}
function images(m){return Object.fromEntries(m.regions.map(r=>[r.key,{key:r.key,naturalWidth:r.width,naturalHeight:r.height}]))}
function recorder(){const draws=[];return {draws,globalAlpha:1,drawImage(img,...args){draws.push([img.key,...args]);},save(){},restore(){},translate(){},scale(){},createLinearGradient(){return {addColorStop(){}}},fillRect(){}}}
test('A41 V4 locked six core zones and world anchors match P5 terrain',()=>{
  const {zones,anchors}=hall.v4;
  assert.deepEqual(zones.map(r=>[r.id,r.start,r.end]),[['A',0,1343],['B',1343,3200],['C',3200,4450],['D',4450,5900],['E',5900,7305],['F',7305,8085]]);
  assert.equal(surface.end,anchors.width);assert.equal(surface.goal,anchors.goal);assert.equal(surface.goal-210,anchors.shaftReturn);
  assert.deepEqual([surface.well.left,surface.well.right],anchors.well);
  assert.deepEqual(anchors.humans,[692,1105,1500,1940,2820,5192,5318]);
  assert.deepEqual(anchors.guardians,[248,7465]);assert.deepEqual([anchors.floor,anchors.rearSill,anchors.guardianSole,anchors.beamBottom],[470,460,448,105]);
  assert.ok(anchors.ericNiche[0]<zones[4].end&&anchors.ericNiche[1]>zones[4].end);
  assert.match(runtime,/hallArt\.backdrop\(g,img,cam,W\)/);
  assert.match(runtime,/\.\.\.hallArt\.files/); // same approved preloader, no separate loader
});
test('unapproved V4 registers zero requests; dimensions, unique paths and seam coverage are validated',()=>{
  assert.equal(Object.keys(hall.files).filter(k=>k.startsWith('hallV4')).length,0);
  assert.equal(hall.v4.ready({}),false);
  const m=hall.v4.validate(manifest()),files=hall.v4.files(m);
  assert.equal(Object.keys(files).length,6);
  for(const mutate of [
    raw=>raw.regions[1].start++,
    raw=>raw.regions[2].height=1079,
    raw=>raw.regions[4].width--,
    raw=>raw.regions[1].file=raw.regions[0].file,
    raw=>raw.regions[0].file='hall/../x.png',
    raw=>{raw.regions[0].width-=128;raw.regions[0].rightBleed=0;raw.regions[1].width-=128;raw.regions[1].leftBleed=0;}
  ]){
    const raw=manifest();mutate(raw);assert.throws(()=>hall.v4.validate(raw),/A41 V4/);
  }
  const art=images(m),ctx=recorder();
  delete art.hallV4C;assert.equal(hall.v4.draw(ctx,art,3000,960,m),false);assert.equal(ctx.draws.length,0);
  art.hallV4C=images(m).hallV4C;art.hallV4C.naturalHeight=540;
  assert.equal(hall.v4.draw(ctx,art,3000,960,m),false);assert.equal(ctx.draws.length,0);
});
test('2x cores draw once with exact world-space seams, no stretch, mirror or bleed overlap',()=>{
  const m=hall.v4.validate(manifest()),art=images(m);
  const ctx=recorder();assert.equal(hall.v4.draw(ctx,art,0,8085,m),true);
  assert.equal(ctx.draws.length,6);
  for(let i=0;i<6;i++){
    const r=m.regions[i],w=r.end-r.start;
    assert.deepEqual(ctx.draws[i],[r.key,r.leftBleed*2,0,w*2,1080,r.start,0,w,540]);
  }
  for(const r of m.regions.slice(1)){
    const c=recorder(),cam=Math.min(8085-960,r.start-250);
    assert.ok(hall.v4.draw(c,art,cam,960,m));
    const clipped=c.draws.map(row=>[Math.max(0,row[5]),Math.min(960,row[5]+row[7])]);
    assert.equal(clipped[0][0],0);assert.equal(clipped.at(-1)[1],960);
    for(let i=1;i<clipped.length;i++)assert.equal(clipped[i-1][1],clipped[i][0]);
  }
});
test('future approved V4 switch is atomic; old decorative layers are suppressed and nine statues keep P5 positions',()=>{
  // Inject fixture metadata only; never register or load unapproved art in gameplay.
  const env={module:{exports:{}}};
  vm.runInNewContext(source.replace('const approvedV4Manifest=null;','const approvedV4Manifest='+JSON.stringify(manifest())+';'),env);
  const ready=env.module.exports,m=hall.v4.validate(manifest()),art=images(m);
  const sizes={guardianNiche:[776,711],pillar:[114,713],sandstone:[768,940],beam:[1234,210],corridor:[280,641],relief:[598,543],
    clerestory:[126,38],light:[440,630],pompom:[1200,800],eric:[1200,800],companion_bubble:[400,800],companion_curl:[400,800]};
  for(let i=1;i<=6;i++)sizes['humanNiche'+i]=[244,616];
  for(let i=1;i<=5;i++)sizes['legacyStatue'+i]=[240,380];
  for(const [key,[naturalWidth,naturalHeight]] of Object.entries(sizes))art[key]={key,naturalWidth,naturalHeight};
  assert.equal(Object.keys(ready.files).filter(k=>k.startsWith('hallV4')).length,6);
  const old=recorder(),next=recorder(),bg=recorder(),fg=recorder();
  hall.architecture(old,art,0,8085,null,0,1565,1370);
  ready.architecture(next,art,0,8085,null,0,1565,1370);
  ready.backdrop(bg,art,0,8085);ready.foreground(fg,art,8085,0,960);
  const statues=old.draws.filter(row=>/^(legacyStatue|companion_|pompom|eric)/.test(row[0]));
  const liveLayers=old.draws.filter(row=>/^(light|legacyStatue|companion_|pompom|eric)/.test(row[0]));
  assert.equal(statues.length,9);assert.deepEqual(next.draws,liveLayers);assert.equal(bg.draws.length,6);assert.equal(fg.draws.length,0);
  delete art.hallV4F;const fallback=recorder();
  ready.architecture(fallback,art,0,8085,null,0,1565,1370);
  assert.deepEqual(fallback.draws,old.draws);
});

test('approved ladder manifest layout: same scale, edge joins, bottom alignment, no change to P5 climb hitbox',()=>{
  const env={};vm.createContext(env);
  vm.runInContext(runtime.slice(runtime.indexOf('const A57_LADDER_LAYOUT='),runtime.indexOf('function drawTempleLadder('))+'\nglobalThis.layout=officialLadderLayout;',env);
  const sets=[[5275,-902,-730],[5290,-1016,-890],[7725,455,595]];
  const shapes=sets.map(([x,top,bottom])=>env.layout(x,top,bottom));
  assert.match(runtime,/a57LadderTop:'shaft\/A57\/ladder-seam-fix\/top\.png'/);
  assert.match(runtime,/a57LadderMiddle:'shaft\/A57\/ladder-seam-fix\/middle\.png'/);
  assert.match(runtime,/a57LadderBottom:'shaft\/A57\/ladder-seam-fix\/bottom\.png'/);
  assert.doesNotMatch(runtime,/drawEngineeringLadder/);
  assert.match(runtime,/SHAFT_LADDER=\{x:5275,bottom:-730,top:-890,halfWidth:30,speed:2\.8\}/);
  assert.deepEqual(Array.from(shapes[0],r=>r.key),['a57LadderTop','a57LadderMiddle','a57LadderBottom']);
  const k=shapes[0][0].k;
  for(let i=0;i<shapes.length;i++){
    const [x,top,bottom]=sets[i],rows=shapes[i];
    for(let j=0;j<rows.length;j++){
      const r=rows[j];assert.equal(r.k,k);assert.ok(Math.abs(r.x+r.w/2-x)<1e-8);
      if(j)assert.ok(Math.abs(rows[j-1].y+rows[j-1].h-r.y)<1e-8);
    }
    assert.ok(Math.abs(rows.at(-1).y+824*k-bottom)<1e-8);
    assert.ok(Math.abs(rows[0].y+190*k-top)<=16);
  }
  assert.ok(Math.abs(221*k-16.15)<.03);
});

test('original approved ladder PNGs retain exact bytes, RGBA and seam rows',()=>{
  const path=require('node:path'),crypto=require('node:crypto'),zlib=require('node:zlib');
  const dir=path.join(__dirname,'../chapter3-temple-assets/shaft/A57/ladder-seam-fix');
  const manifest=JSON.parse(fs.readFileSync(path.join(dir,'manifest.json'),'utf8'));
  const hashes={top:'4b1c7cba115faa49a3797efa9d48a500fc2c57363c7976018dffb562624ef81f',
    middle:'a3d60262dfc5db9f2bb8ecc9e13c4b33fd71cd59c545cda3c87deab7e219f861',
    bottom:'d4ffa400abbe66bb970fdd3959ce795c97fd232cab3079f231c936e02b0898a8'};
  function read(part){
    const meta=manifest.modules[part],b=fs.readFileSync(path.join(dir,meta.file)),w=b.readUInt32BE(16),h=b.readUInt32BE(20);
    assert.equal(crypto.createHash('sha256').update(b).digest('hex'),hashes[part]);
    assert.deepEqual([w,h],meta.size);assert.deepEqual([...b.subarray(24,29)],[8,6,0,0,0]);
    const chunks=[];for(let i=8;i<b.length;){const n=b.readUInt32BE(i);if(b.toString('ascii',i+4,i+8)==='IDAT')chunks.push(b.subarray(i+8,i+8+n));i+=12+n;}
    const raw=zlib.inflateSync(Buffer.concat(chunks)),stride=w*4;
    const data=Buffer.alloc(w*h*4);let minX=w,minY=h,maxX=0,maxY=0;
    const paeth=(a,b,c)=>{const p=a+b-c,pa=Math.abs(p-a),pb=Math.abs(p-b),pc=Math.abs(p-c);return pa<=pb&&pa<=pc?a:pb<=pc?b:c;};
    for(let y=0;y<h;y++){const f=raw[y*(stride+1)];for(let x=0;x<stride;x++){const i=y*stride+x,a=x>=4?data[i-4]:0,b=y?data[i-stride]:0,c=y&&x>=4?data[i-stride-4]:0;
      data[i]=(raw[y*(stride+1)+1+x]+(f===0?0:f===1?a:f===2?b:f===3?(a+b)>>1:paeth(a,b,c)))&255;
      if(x%4===3&&data[i]){const px=x>>2;minX=Math.min(minX,px);minY=Math.min(minY,y);maxX=Math.max(maxX,px+1);maxY=Math.max(maxY,y+1);}
    }}
    assert.deepEqual([minX,minY,maxX,maxY],meta.alpha_bbox);
    return {first:data.subarray(0,stride),last:data.subarray(-stride)};
  }
  const top=read('top'),middle=read('middle'),bottom=read('bottom');
  assert.deepEqual(top.last,middle.first);assert.deepEqual(middle.last,middle.first);assert.deepEqual(middle.last,bottom.first);
  assert.equal(manifest.rung_pitch_px,221);
});
test('formal ladder renderer stitches integer source pixels and scales one canvas; no procedural fallback',()=>{
  const sourceDraws=[],worldDraws=[],canvases=[];
  const img=Object.fromEntries([['Top',1090],['Middle',442],['Bottom',826]].map(([part,h])=>['a57Ladder'+part,{key:part,naturalWidth:887,naturalHeight:h,complete:true}]));
  const env={img,assetReady:a=>Boolean(a?.complete),g:{drawImage:(...a)=>worldDraws.push(a)},document:{createElement:()=>{
    const canvas={getContext:()=>({drawImage:(...a)=>sourceDraws.push(a)})};canvases.push(canvas);return canvas;
  }}};
  vm.createContext(env);vm.runInContext(runtime.slice(runtime.indexOf('const A57_LADDER_LAYOUT='),runtime.indexOf('function drawShaftLadder('))+'\nglobalThis.draw=drawTempleLadder;',env);
  env.draw(5275,-902,-730);assert.equal(canvases[0].width,887);assert.equal(canvases[0].height,2358);
  assert.deepEqual(sourceDraws.map(a=>[a[0].key,a[1],a[2]]),[['Top',0,0],['Middle',0,1090],['Bottom',0,1532]]);
  assert.equal(worldDraws.length,1);assert.equal(worldDraws[0][0],canvases[0]);assert.equal(worldDraws[0][3],887*126/1724);
  env.draw(5290,-1016,-890);assert.equal(canvases[1].height,1916);
  env.draw(7725,455,595);assert.equal(canvases.length,2);assert.equal(worldDraws.at(-1)[0],canvases[1]);
  delete img.a57LadderMiddle;env.draw(5275,-902,-730);assert.equal(worldDraws.length,3);
});
