const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm'), crypto = require('node:crypto');
const root = path.resolve(__dirname, '..'), src = fs.readFileSync(path.join(root,'main.js'),'utf8');
const entry = fs.readFileSync(path.join(root,'chapter3-temple-entry.js'),'utf8');
const slice = (s,a,b) => { const i=s.indexOf(a), j=s.indexOf(b,i+a.length); assert(i>=0 && j>i); return s.slice(i,j); };
const map = slice(src,'const WORLD_MAP =','// ── 開發工具：節點定位');
const wrap = slice(src,"wrapFn('h2MapState',","  wrapFn('h2MapRender', o => function (opts)");
const depart = slice(entry,'  window.h2Go = function () {','  const homeGoNext');
const assets = path.resolve(root,'../assets/adventure/ui/map');
const nodes = JSON.parse(fs.readFileSync(path.join(assets,'continent2-nodes.json'),'utf8'));
function setup(id='3-1', flow={}, gameState='clear') {
  const ids=['1-1','1-2b','1-3','2-1','2-2','2-3','2-4','3-1','3-2','3-3','3-4','3-5'];
  const els={}, frames=[], timers=[], sfx=[], loads=[], calls=[];
  const element = id => els[id] ||= {style:{},innerHTML:'',textContent:'',classList:{add(){},remove(){},toggle(){}},getAttribute(){return ''},setAttribute(){}};
  const c=vm.createContext({ADV_WORKSPACE:true,H2_DEVTOOLS:false,H2:{img:{}},LEVELS:ids.map(stageId=>({stageId})),currentLevelIndex:ids.indexOf(id),playerInventory:{c2Flow:flow},gameState,homeEntryMode:'normal',advPlayMode:'official',advHomeCtx:null,advProgressGet:()=>new Set(['1-1','1-2b']),advLoad:()=>({}),h2$:element,h2Esc:s=>s,h2MapRenderDev(){},getChapterDisplayInfo:()=>({}),getNextLevelIndex:i=>i+1,performance:{now:()=>0},requestAnimationFrame:f=>frames.push(f),setTimeout:(f,ms)=>{timers.push([f,ms]);return timers.length},h2Load:p=>{loads.push(p);return Promise.resolve({status:'ok'})},h2MapFlySfx:on=>sfx.push(on),h2DepartCheck:()=>({kind:'go',c2ready32:true}),retryTemple:()=>!!flow.temple?.retryAtHome,c2Is34Clear:()=>id==='3-4'&&gameState==='clear',recovery:()=>flow.temple?.recovery,go:()=>calls.push('old'),departTemple:()=>calls.push('temple')});
  c.window=c;vm.runInContext(map,c);c.h2MapFlySfx=on=>sfx.push(on);c.h2MapRenderDev=()=>{};c.wrapFn=(name,make)=>c[name]=make(c[name]);vm.runInContext(wrap,c);vm.runInContext(depart,c);
  const st=()=>c.h2MapState(), ready=()=>{const m=st().c;c.H2.img[m.image]={status:'ok',url:m.image};c.H2.img[m.home]={status:'ok',url:m.home}};
  return {c,st,ready,els,frames,timers,sfx,loads,calls};
}
const json = o => JSON.parse(JSON.stringify(o));
test('ART-MAP-C2 V1 exact source bytes, six centers and existing flying house reference',()=>{
  const png=fs.readFileSync(path.join(assets,'map_continent_02.png'));
  assert.equal(crypto.createHash('sha256').update(png).digest('hex'),'12c0807067367ffc0376540197c483562c864b2a05e274c5e606e68da4d450d7');
  assert.deepEqual([png.readUInt32BE(16),png.readUInt32BE(20)],[1672,941]);
  const {st}=setup();const c=st().c;
  assert.equal(c.home,nodes.home);assert.equal(c.image,nodes.image);assert.deepEqual(json(c.routes),nodes.routes);
  assert.deepEqual(json(c.nodes.map(n=>[n.stageId,n.x,n.y])),nodes.nodes.map(n=>[n.stageId,n.x,n.y]));
});
test('first continent map and saved progress unchanged; C2 reads native clear records only',()=>{
  const a=setup('2-4'); assert.equal(a.st().c.id,'continent1');assert.deepEqual([...a.st().cleared],['1-1','1-2b']);
  const b=setup('3-2',{stage31:{claimed:true}},'clear'); assert.equal(b.st().cur,1);assert.deepEqual([...b.st().cleared],['3-1']);assert.equal(b.st().next,1);
  b.c.playerInventory.c2Flow.stage32Clears=1;assert.equal(b.st().next,2);assert.deepEqual([...b.st().cleared],['3-1','3-2']);
  b.c.H2.mapPracticeOpening=true;assert.equal(b.st().c.id,'continent1');
});
test('launch, retry, recovery and clear keep 3-6 locked even with bogus saved 3-6 result',()=>{
  for(const [flow,gs,idx] of [[{stage34Clears:1},'clear',3],[{temple:{retryAtHome:true}},'failed',4],[{temple:{recovery:{atHome:true}}},'clear',4],[{stage35:{claimed:true},stage36:{claimed:true}},'clear',4]]){
    const x=setup('3-4',flow,gs);assert.equal(x.st().cur,idx);assert.equal(x.st().cleared.has('3-6'),false);assert.notEqual(x.st().next,5);
    x.ready();x.c.h2MapRender();assert.match(x.els['h2-map-nodes'].innerHTML,/is-locked is-boss" data-stage="3-6"/);assert.equal(x.c.h2MapDepartFlight('3-6'),null);
  }
});
test('shared renderer layers and native 1500ms animation, no duplicate departure',async()=>{
  const x=setup('3-1',{stage31Clears:1});x.ready();
  x.c.h2MapRender();assert.match(x.els['h2-map-title'].textContent,/第二大陸/);assert.equal(x.els['h2-map-home'].style.left,nodes.nodes[0].x+'%');
  assert.equal((x.els['h2-map-nodes'].innerHTML.match(/data-stage=/g)||[]).length,6);assert.equal((x.els['h2-map-routes'].innerHTML.match(/<line/g)||[]).length,5);
  const flight=x.c.h2Go();x.c.h2Go();assert.equal(x.calls.length,0);assert.equal(x.frames.length,1);
  x.frames.shift()(750);assert.equal(x.frames.length,1);assert.equal(x.calls.length,0);
  x.frames.shift()(1500);assert.equal(x.els['h2-map-home'].style.left,nodes.nodes[1].x+'%');assert.deepEqual(x.sfx,[true,false]);assert.equal(x.timers[0][1],250);x.timers.shift()[0]();await flight;assert.deepEqual(x.calls,['old']);
});
test('same entry gates, no flight when blocked/retrying, 3-4 to 3-5 uses shared flight',async()=>{
  const b=setup('3-1',{stage31Clears:1});b.ready();b.c.h2DepartCheck=()=>({kind:'blocked'});b.c.h2Go();assert.deepEqual(b.calls,['old']);assert.equal(b.frames.length,0);
  const r=setup('3-4',{temple:{retryAtHome:true}},'failed');r.ready();r.c.h2Go();assert.deepEqual(r.calls,['temple']);assert.equal(r.frames.length,0);
  const t=setup('3-4',{stage34Clears:1});t.ready();const pending=t.c.h2Go();t.frames.shift()(1500);t.timers.shift()[0]();await pending;assert.deepEqual(t.calls,['temple']);
});
test('shared map preloads once per continent, not once for the whole session',()=>{
  const x=setup('2-4');x.c.h2MapPreload();x.c.h2MapPreload();assert.equal(x.timers.length,1);x.c.currentLevelIndex=7;x.c.h2MapPreload();assert.equal(x.timers.length,2);
  x.timers.forEach(([f])=>f());assert.deepEqual(x.loads,['assets/adventure/ui/map/map_continent_01.png',nodes.home,nodes.image,nodes.home]);
});
