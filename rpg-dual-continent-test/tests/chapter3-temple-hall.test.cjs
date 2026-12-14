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
test('P11 restores authored R9 pillar order, full bays and locked statue anchors',()=>{
  const ctx=recording();hall.architecture(ctx,art,0,8085,null,0,1565,1370);
  const fixed=ctx.draws.filter(d=>d.key==='guardianNiche'||d.key.startsWith('humanNiche'));
  assert.deepEqual(fixed.map(d=>d.x+d.w/2),[248,7465,692,1105,1500,1940,2820,5192,5318]);
  assert.ok(fixed.every(d=>d.y+d.h===460));
  const bays=ctx.draws.filter(d=>['pillar','corridor','relief'].includes(d.key));
  const centers=key=>bays.filter(d=>d.key===key).map(d=>d.x+d.w/2);
  assert.deepEqual(centers('pillar'),[456,602,775,1035,1178,1390,1581,1812,2100,2370,2680,2965,5100,5408,5963,7690,7888,6105,6390,6705,7060,7230]);
  assert.deepEqual(centers('corridor'),[514,2250,2625,5865,7975,6540]);
  assert.deepEqual(centers('relief'),[897,1268,1680,2438,5020,7780,6240,6925]);
  for(const relief of bays.filter(d=>d.key==='relief'))for(const arch of bays.filter(d=>d.key==='corridor'))
    assert.ok(relief.x+relief.w<=arch.x||arch.x+arch.w<=relief.x,'complete relief and arch use separate bays');
  assert.ok(!bays.some(d=>d.x+d.w/2>3200&&d.x+d.w/2<4450));
  // R9 opaque frames intentionally overlap at their jambs. Verify the
  // complete rear modules precede niches, statues and overlaid columns.
  assert.ok(ctx.draws.findIndex(d=>d.key==='corridor')<ctx.draws.findIndex(d=>d.key==='guardianNiche'));
  assert.ok(ctx.draws.findIndex(d=>d.key==='humanNiche1')<ctx.draws.findIndex(d=>d.key==='pillar'));
  assert.ok(ctx.draws.findIndex(d=>d.key==='pillar')<ctx.draws.findIndex(d=>d.key==='beam'));
  for(const d of bays) {
    assert.equal(d.y+d.h,460);
    assert.ok(Math.abs(d.w/d.h-art[d.key].naturalWidth/art[d.key].naturalHeight)<1e-9);
  }
  const guardian=ctx.draws.filter(d=>['pompom','eric'].includes(d.key));
  assert.deepEqual(guardian.map(d=>d.x+d.w/2),[248,7465]);
  assert.ok(guardian.every(d=>d.y+d.h===448));
  const humans=ctx.draws.filter(d=>d.key.startsWith('legacyStatue')||d.key.startsWith('companion_'));
  assert.equal(humans.length,7);
  assert.deepEqual(humans.map(d=>d.h),Array(7).fill(184));
});
test('P11 R9 far wall uses one proportional full-height row; no vertical flip or strip seam',()=>{
  const ctx=recording();hall.backdrop(ctx,art,100,960);
  assert.equal(ctx.translations[0][0],-72);
  assert.ok(ctx.scales.every(([x,y])=>y===1));
  assert.ok(ctx.draws.every(d=>Math.abs(d.w-768*540/940)<1e-9&&d.y===0&&d.h===540));
});
test('endpoint columns preserve aspect and near paving anchor',()=>{
  const ctx=recording();hall.foreground(ctx,art,8085,0,960);
  assert.equal(ctx.draws.length,1);
  const [d]=ctx.draws;
  assert.equal(d.y+d.h,495);
  assert.ok(Math.abs(d.w/d.h-114/713)<1e-9);
});

test('P11 nine real source sprites align to locked sills and remain clear of front columns',()=>{
  const fs=require('node:fs'),path=require('node:path');
  const assetRoot=path.join(__dirname,'../chapter3-temple-assets');
  const actual={};
  for(const [key,file] of Object.entries({...hall.files,companion_bubble:'companion-bubble.webp',companion_curl:'companion-curl.webp'})){
    const b=fs.readFileSync(path.join(assetRoot,file));
    assert.equal(b.toString('ascii',8,12),'WEBP');
    const chunk=b.toString('ascii',12,16);
    const [naturalWidth,naturalHeight]=chunk==='VP8X'?[1+b.readUIntLE(24,3),1+b.readUIntLE(27,3)]:chunk==='VP8L'?
      [1+(b.readUInt32LE(21)&16383),1+((b.readUInt32LE(21)>>14)&16383)]:[b.readUInt16LE(26)&16383,b.readUInt16LE(28)&16383];
    actual[key]={key,naturalWidth,naturalHeight};
  }
  const c=recording();hall.architecture(c,actual,0,8085,null,0,1565,1370);
  const humanKeys=['legacyStatue1','legacyStatue2','legacyStatue3','legacyStatue4','legacyStatue5','companion_bubble','companion_curl'];
  const anchors=[[692,123,577,121,365],[1105,122,577,82,354],[1500,120,575,143,373],[1940,121,577,70,357],[2820,120,576,104,366],[5192,124,579,204,750],[5318,122,577,127,750]];
  for(let i=0;i<humanKeys.length;i++){
    const key=humanKeys[i],d=c.draws.find(d=>d.key===key),[x,axis,sill,pedestalX,pedestalY]=anchors[i],scale=184/actual[key].naturalHeight;
    assert.ok(Math.abs(d.x+pedestalX*scale-(x+(axis-122)*.5))<1e-9);
    assert.ok(Math.abs(d.y+pedestalY*scale-(460-(616-sill)*.5))<1e-9);
  }
  const guardian=c.draws.filter(d=>['pompom','eric'].includes(d.key));
  assert.deepEqual(guardian.map(d=>[d.x+d.w/2,d.y+d.h]),[[248,448],[7465,448]]);
  const statues=c.draws.filter(d=>humanKeys.includes(d.key)||['pompom','eric'].includes(d.key));
  assert.equal(statues.length,9);
  for(const statue of statues)for(const pillar of c.draws.filter(d=>d.key==='pillar'))
    assert.ok(statue.x+statue.w<=pillar.x||pillar.x+pillar.w<=statue.x,statue.key+' obscured by column at '+pillar.x);
});

const fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync(require.resolve('../chapter3-temple.js'),'utf8');
const shaftSource=source.slice(source.indexOf('const WELL_DEPTH=980;'),source.indexOf('const shrineSites='));
const platformSource=source.slice(source.indexOf('const exitPlatforms='),source.indexOf('const FIRE_START='));
const setup=()=>{const env={floor:470,WELL_HAY_TOP:445,W:960,HALL_END:8085,surface:{goal:7935},
  scene:'under',p:{x:5032,y:470}};vm.createContext(env);
  vm.runInContext(shaftSource+platformSource+'\nglobalThis.shaft=EXIT_SHAFT;globalThis.decks=exitPlatforms;globalThis.cy=shaftCameraY;globalThis.cx=templeCameraX;globalThis.well=WELL_DEPTH;globalThis.rewards=shaftRewards;globalThis.sites=shaftFireSites;globalThis.phase=shaftFireState;globalThis.bounds=shaftFireBounds;globalThis.contact=shaftFireContact;',env);return env;};
test('shaft follows approved 1360px layout while the well stays 980px',()=>{
  const e=setup(),d=e.decks;
  assert.equal(e.well,980);assert.equal(470-e.shaft.ledgeY,1360);assert.equal(d.length,17);assert.equal(e.shaft.ledgeY,-890);assert.equal(e.shaft.returnX,7725);
  assert.equal(d.at(-1).y,e.shaft.ledgeY);
  // Use the existing jump speed, gravity and horizontal speed to verify
  // that each successive deck can be reached without any balloon.
  let prev={x:5000,w:410,y:470};
  for(const next of d){
    const gap=Math.max(0,next.x-(prev.x+prev.w),prev.x-(next.x+next.w));
    let y=0,vy=-11.4,t=0;
    for(;t<60;t++){vy+=.55;y+=vy;if(vy>=0&&y>=next.y-prev.y)break;}
    assert.ok(t<60&&(t+1)*3.8>=gap+18);
    assert.ok(prev.y-next.y>=76&&prev.y-next.y<=84);
    if(prev.y!==470)assert.equal(gap,84);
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
  assert.ok(source.includes('beginShaftExit();return;'));
  assert.ok(source.includes('if(shaftExitTravel>=46)returnFromFinalShaft();'));
  assert.ok(source.includes('if(p.ground&&p.x>=surface.goal)win();'));
});

test('shaft fire sites alternate warning, burning and cooldown with an opposite safe lane',()=>{
  const e=setup();
  for(const site of e.sites){
    const origin=(312-site.offset)%312;
    assert.equal(e.phase(site,origin).state,'warning');
    assert.equal(e.phase(site,origin+89).state,'warning');
    assert.equal(e.phase(site,origin+90).state,'burning');
    assert.equal(e.phase(site,origin+179).state,'burning');
    assert.equal(e.phase(site,origin+180).state,'cooldown');
    assert.equal(e.phase(site,origin+311).state,'cooldown');
    assert.equal(e.phase(site,origin+312).state,'warning');
    const b=e.bounds(site);assert.ok(Math.abs(b.right-b.left-89)<1e-6);assert.ok(Math.abs(b.bottom-b.top-263*89/643)<1e-6);
    const safe=site.side===1?5277:5130;
    assert.equal(e.contact(b,safe-45,safe+45,b.top,b.bottom),null);
    assert.ok(e.contact(b,b.left+1,b.right-1,b.top+1,b.bottom-1));
    assert.ok(site.side===1?5347-b.right>=110:b.left-5063>=110);
  }
  for(let clock=0;clock<312;clock++)assert.ok(e.sites.filter(site=>e.phase(site,clock).state==='burning').length<=1);
});
test('shaft stage reward identities are distinct and use existing coin/dice collection',()=>{
  const e=setup(),r=e.rewards;
  assert.equal(r.length,6);assert.equal(new Set(r.map(a=>a.saveX)).size,6);
  assert.deepEqual(Array.from(r.filter(a=>!a.coinBag),a=>a.saveX),['shaft-1','shaft-4','shaft-7','shaft-12']);
  assert.deepEqual(Array.from(r.filter(a=>a.coinBag),a=>[a.saveX,a.value,a.diceId]),[
    ['shaft-9',10,'3-5:shaft-bag-9'],['shaft-15',10,'3-5:shaft-bag-15']]);
  for(const a of r){
    const deck=e.decks[Number(a.saveX.split('-')[1])-1];
    assert.equal(a.y,deck.y-48);assert.ok(a.x>deck.x&&a.x<deck.x+deck.w);
  }
  assert.ok(source.includes("id:a.diceId||'3-5:west-coin-bag'"));
  assert.ok(source.includes('item.saveX??item.x'));
});
test('shaft adjacent decks can be landed on by local jumps and unchanged helium float',()=>{
  const e=setup(),flight=require('../chapter3-temple-flight.js');
  // Test each pair independently using the current runtime movement and one-way
  // landing inequalities, not an automated whole-stage playthrough.
  for(let i=1;i<e.decks.length;i++){
    const from=e.decks[i-1],to=e.decks[i],dir=Math.sign(to.x-from.x);
    const start=dir>0?from.x+from.w-16:from.x+16;
    const target=dir>0?to.x+20:to.x+to.w-20;
    let x=start,y=from.y,vy=-11.4,land=false;
    for(let frame=0;frame<60;frame++){
      const oldY=y;vy=Math.min(12,vy+.55);y+=vy;
      x+=dir*Math.min(3.8,Math.abs(target-x));
      if(x>to.x-9&&x<to.x+to.w+9&&oldY<=to.y+.5&&y>=to.y&&vy>=0){land=true;break;}
    }
    assert.ok(land,'jump between decks '+i+' and '+(i+1));
    const points=flight.lift('He',[1,1,1,1],4);
    const limit=from.y-flight.normalHeight(points);
    assert.ok(limit<to.y-25);
    x=start;y=from.y;vy=0;land=false;
    let holding=true;
    for(let frame=0;frame<200;frame++){
      const oldY=y;
      if(holding&&y<=to.y-28&&Math.abs(x-target)<.1)holding=false;
      if(holding){const next=flight.ascentStep(y,vy,from.y,points,-Infinity);y=next.y;vy=next.vy;}
      else{vy=Math.min(12,Math.max(0,vy)+.55);y+=vy;}
      x+=dir*Math.min(3.8,Math.abs(target-x));
      if(x>to.x-9&&x<to.x+to.w+9&&oldY<=to.y+.5&&y>=to.y&&vy>=0){land=true;break;}
    }
    assert.ok(land,'float between decks '+i+' and '+(i+1));
  }
});
test('shaft fire contacts use per-burst body and balloon gates and existing gas rules',()=>{
  const e=setup(),events=[];
  const code=source.slice(source.indexOf('function checkShaftFire('),source.indexOf('function heatCheck('));
  Object.assign(e,{player:{w:40,h:64},attached:false,flightCount:4,flightGas:'He',
    flight:require('../chapter3-temple-flight.js'),encounterHurt:()=>{events.push('body');return false;},
    notify:()=>{},popFlightBalloon:()=>events.push('pop'),releaseFlight:()=>{},injury:gas=>events.push(gas)});
  // Simulate the alpha mask independently from the actual art manifest checks.
  const rgba=new Uint8ClampedArray(685*310*4);for(let i=3;i<rgba.length;i+=4)rgba[i]=255;
  e.img=new Proxy({}, {get:()=>({naturalWidth:685,naturalHeight:310})});
  e.assetReady=()=>true;
  e.document={createElement:()=>({getContext:()=>({drawImage:()=>{},getImageData:()=>({data:rgba})})})};
  vm.runInContext(code+'\nglobalThis.check=checkShaftFire;globalThis.setClock=t=>{shaftFireClock=t;};',e);
  e.p.x=5160;e.p.y=230;
  e.setClock(0);e.check(230,5160);assert.equal(events.length,0);
  e.setClock(110);e.check(230,5160);e.check(230,5160);assert.deepEqual(events,['body']);
  e.p.x=5277;e.check(230,5277);assert.deepEqual(events,['body']);
  e.p.x=5160;e.p.y=320;e.attached=true;
  e.check(320,5160);e.check(320,5160);assert.deepEqual(events,['body','pop']);
  e.setClock(180);e.check(320,5160);assert.deepEqual(events,['body','pop']);
  e.setClock(422);e.flightGas='H';e.check(320,5160);assert.deepEqual(events,['body','pop','H']);
});
test('shaft patch removes the four tiny 66px platforms and no eastern main ledges',()=>{
  const terrain=source.slice(source.indexOf('const underground=['),source.indexOf('const items='));
  assert.doesNotMatch(terrain,/w:66|\[3910,454\]|\[4140,397\]|\[4390,341\]|\[4620,410\]/);
  for(const x of [3970,4220,4460,4690])assert.ok(terrain.includes('x:'+x+','));
});
