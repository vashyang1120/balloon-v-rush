const test=require('node:test');
const assert=require('node:assert/strict');
const hall=require('../chapter3-temple-hall.js');
const sizes={sandstone:[768,940],beam:[1234,210],corridor:[280,641],relief:[598,543],
  guardianNiche:[776,711],pillar:[114,713],clerestory:[126,38],light:[440,630],
  pompom:[1200,800],eric:[1200,800]};
for(let i=1;i<=6;i++)sizes['humanNiche'+i]=[244,616];
for(let i=1;i<=5;i++)sizes['legacyStatue'+i]=[240,380];
sizes.companion_bubble=[400,800];sizes.companion_curl=[400,800];
const art=Object.fromEntries(Object.entries(sizes).map(([key,[naturalWidth,naturalHeight]])=>
  [key,{key,naturalWidth,naturalHeight}]));
function recording(){
  const draws=[],translations=[],scales=[];
  return {draws,translations,scales,globalAlpha:1,save(){},restore(){},
    translate(x,y){translations.push([x,y]);},scale(x,y){scales.push([x,y]);},
    drawImage(img,x,y,w,h){draws.push({key:img.key,x,y,w,h});},
    createLinearGradient(){return {addColorStop(){}}},fillRect(){}};
}
test('accepted hall facades stay anchored; decorative bays do not overlap',()=>{
  const ctx=recording();hall.architecture(ctx,art,0,8085,null,0,1565,1370);
  const fixed=ctx.draws.filter(d=>d.key==='guardianNiche'||d.key.startsWith('humanNiche'));
  assert.deepEqual(fixed.map(d=>d.x+d.w/2),[248,7465,692,1105,1500,1940,2820,5192,5318]);
  assert.ok(fixed.every(d=>d.y+d.h===460));
  const bays=ctx.draws.filter(d=>['pillar','corridor','relief'].includes(d.key));
  assert.ok(bays.some(d=>d.key==='pillar'&&d.x>3200&&d.x<4450));
  for(const [i,d] of [...fixed,...bays].entries()){
    for(const other of [...fixed,...bays].slice(i+1)){
      assert.ok(d.x+d.w<=other.x+.5||other.x+other.w<=d.x+.5,
        d.key+' overlaps '+other.key+' at '+d.x);
    }
  }
  for(const d of bays) {
    assert.equal(d.y+d.h,460);
    assert.ok(Math.abs(d.w/d.h-art[d.key].naturalWidth/art[d.key].naturalHeight)<1e-9);
  }
  const guardian=ctx.draws.filter(d=>['pompom','eric'].includes(d.key));
  assert.deepEqual(guardian.map(d=>d.x+d.w/2),[248,7465]);
  assert.ok(guardian.every(d=>d.y+d.h===448));
});
test('far wall uses slower camera phase and never flips vertically',()=>{
  const ctx=recording();hall.backdrop(ctx,art,100,960);
  assert.equal(ctx.translations[0][0],-72);
  assert.ok(ctx.scales.every(([x,y])=>y===1));
  assert.ok(ctx.draws.every(d=>d.w===384&&d.h===470));
});
test('endpoint columns preserve aspect and near paving anchor',()=>{
  const ctx=recording();hall.foreground(ctx,art,8085,0,960);
  assert.equal(ctx.draws.length,1);
  const [d]=ctx.draws;
  assert.equal(d.y+d.h,495);
  assert.ok(Math.abs(d.w/d.h-114/713)<1e-9);
});

const fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync(require.resolve('../chapter3-temple.js'),'utf8');
const shaftSource=source.slice(source.indexOf('const WELL_DEPTH=980;'),source.indexOf('const shrineSites='));
const platformSource=source.slice(source.indexOf('const exitPlatforms='),source.indexOf('const FIRE_START='));
const setup=()=>{const env={floor:470,W:960,HALL_END:8085,surface:{goal:7935},
  scene:'under',p:{x:5032,y:470}};vm.createContext(env);
  vm.runInContext(shaftSource+platformSource+'\nglobalThis.shaft=EXIT_SHAFT;globalThis.decks=exitPlatforms;globalThis.cy=shaftCameraY;globalThis.cx=templeCameraX;',env);return env;};
test('shaft matches the actual well depth and is traversable by ordinary jumps',()=>{
  const e=setup(),d=e.decks;
  assert.equal(470-e.shaft.ledgeY,980);assert.equal(d.length,18);
  assert.equal(d.at(-1).y,e.shaft.ledgeY);
  // Use the existing jump speed, gravity and horizontal speed to verify
  // that each successive deck can be reached without any balloon.
  let prev={x:5000,w:410,y:470};
  for(const next of d){
    const gap=Math.max(0,next.x-(prev.x+prev.w),prev.x-(next.x+next.w));
    let y=0,vy=-11.4,t=0;
    for(;t<60;t++){vy+=.55;y+=vy;if(vy>=0&&y>=next.y-prev.y)break;}
    assert.ok(t<60&&(t+1)*3.8>=gap+18);
    assert.ok(prev.y-next.y>0&&prev.y-next.y<=56);
    prev=next;
  }
  assert.ok(e.shaft.goalX>=prev.x&&e.shaft.goalX<prev.x+prev.w);
});
test('shaft camera covers base and top; return point precedes the shared surface goal',()=>{
  const e=setup();assert.equal(e.cy(),0);assert.equal(e.cx(),4725);
  e.p.x=e.shaft.goalX;e.p.y=e.shaft.ledgeY;
  assert.ok(e.p.y-e.cy()>=200&&e.p.y-e.cy()<=330);
  assert.ok(e.shaft.returnX<e.surface.goal);
  e.scene='hall';e.p.x=e.shaft.returnX;e.p.y=470;
  assert.equal(e.cy(),0);
  assert.ok(source.includes('returnFromFinalShaft();return;'));
  assert.ok(source.includes('if(p.ground&&p.x>=surface.goal)win();'));
});
