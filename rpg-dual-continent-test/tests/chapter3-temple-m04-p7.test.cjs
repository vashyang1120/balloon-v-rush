'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'../../assets/adventure/adventure-notes.js'),'utf8');
const runtime=fs.readFileSync(path.join(__dirname,'../chapter3-temple.js'),'utf8');
const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
const entry=fs.readFileSync(path.join(__dirname,'../chapter3-temple-entry.js'),'utf8');
function env({inventory={},storage=new Map(),continents='1,2'}={}){
  const nodes={},records=new Map(),manifest={},listeners={},H2={panel:null};
  const root={dataset:{},addEventListener(type,fn){listeners[type]=fn;}};
  nodes['h2-root']=root;
  const context={console:{log(){},warn(){}},Date,Map,localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v)},
    document:{currentScript:{dataset:{continents}},getElementById:k=>nodes[k]||null,querySelector:()=>null,createElement:()=>({}),head:{appendChild(n){nodes[n.id]=n;}}},
    playerInventory:inventory,getPlayerScopedStorageKey:p=>p+'__test',H2,H2_PANEL_TITLES:{},H2_ICON:{},RPG_ASSETS:{},rpgImgs:{},rpgImgStatus:{},
    AdventureAssetLoader:{Priority:{BACKGROUND:5,INTERFACE:2,SCENE:3},transport:{reprioritize(){}}},
    getAssetManifest:()=>manifest,getAssetRecord(e){assert.ok(e,'no nonexistent asset registration');if(!records.has(e.path))records.set(e.path,{status:'loaded'});return records.get(e.path);},
    loadImageRecord(){},resetFailedAsset(){},loadLevel(){},advCurrentStageId:()=>context.stage,stage:'3-5',
    rpgOpen(scene,o={}){context.scene=scene;context.ui=o.ui;context.active=true;return true;},rpgIsActive:()=>!!context.active,rpgClose(){context.active=false;},
    h2PanelBody(){return ''},h2RowHtml(o){return JSON.stringify(o);},h2Open(){},saveInventory(){return true;},h2OpenPanel(kind){H2.panel={kind};},
    h2RenderPanel(){context.rendered=context.h2PanelBody('notes');},h2OverlayFromPause(kind){context.origin='pause';context.h2OpenPanel(kind);},
    checkHiddenTreasure(){},drawScorpionDefeatEffects(){},gameState:'paused',player:{x:0,y:0,w:30,h:60},setTimeout(fn){fn();},
    C34_LAY:{p1:{x:10,h:20},y:()=>200},rectsOverlap(){return true},showHint(){},sfxPlay(){},
  };
  context.window=context;vm.createContext(context);vm.runInContext(source,context);
  return {context,api:context.AdvNotes,manifest,storage,listeners,H2};
}
const ids=['orangeKingWeaknessNote01','knowledgeNoteProjectileMotion','c35-gas-note','c35-boss-weakness-note'];
test('dual catalog installed before temple; first continent still only sees orange note',()=>{
 const {api,manifest}=env();assert.deepEqual(Array.from(api.list(),n=>n.id),ids);
 const image='assets/adventure/notes/ART-A55-V2-trickster-observation-note.png';
 assert.equal(api.byId(ids[3]).artPending,undefined);
 assert.equal(api.byId(ids[3]).category,'boss');
 assert.equal(manifest.adventureNotes.filter(e=>e.path===image).length,1);
 assert.equal(env({continents:'1'}).manifest.adventureNotes.some(e=>e.path===image),false);
 assert.equal(env({continents:'1'}).api.list().length,1);
 assert.match(html,/adventure-notes\.js\?v=m04-p7-a55-v2" data-continents="1,2"/);
 assert.doesNotMatch(entry,/noteScope|adventure-notes\.js/);
});
test('new save: both classifications, unknown rows, approved A55 image only readable after acquisition',()=>{
 const {api,context}=env();assert.equal(api.collected().length,0);
 let panel=context.h2PanelBody('notes');assert.match(panel,/Boss 弱點筆記/);assert.match(panel,/冒險知識筆記/);assert.match(panel,/？？？/);assert.doesNotMatch(panel,/詐術師觀察筆記|data-advn-read/);
 assert.equal(api.read(ids[3],{ui:true}),false);assert.equal(api.collect(ids[3],'dog-treasure'),true);
 assert.equal(api.read(ids[3],{ui:true}),true);
 assert.equal(context.scene.showcase,'trickster_observation_note_a55_v2');context.rpgClose('finished');
 panel=context.h2PanelBody('notes');assert.match(panel,/詐術師觀察筆記/);assert.match(panel,/data-advn-read/);assert.doesNotMatch(panel,/正式筆記圖片待補|undefined/);
});
test('old saves migrate only genuine keyItems and legacy gas; persistent records survive inventory rollback and reload',()=>{
 const data={keyItems:{[ids[0]]:{id:ids[0],acquiredAt:123}},c2Flow:{temple:{gasNoteRead:true}}};
 const {api,context,storage}=env({inventory:data});assert.equal(api.record(ids[0]).at,123);assert.equal(api.has(ids[2]),true);assert.equal(api.has(ids[1]),false);
 assert.equal(api.collect(ids[1],'pickup'),true);context.playerInventory={};context.saveInventory();
 const after=env({storage});assert.deepEqual(Array.from(after.api.collected()).sort(),ids.slice(0,3).sort());
 assert.equal(after.api.collect(ids[2],'dog-treasure'),false);
});
test('both temple route instances share permanent collection id; after retry neither route awards again',()=>{
 const {api,context}=env();
 const places=runtime.slice(runtime.indexOf('const templeNotePlaces='),runtime.indexOf('const gasNotePlaces='));
 const treas=runtime.slice(runtime.indexOf('function templeNoteTreasure('),runtime.indexOf('function checkTempleTreasure('));
 Object.assign(context,{surface:{gasNote:{x:100,y:420},bossNote:{x:200,y:420}},EXIT_SHAFT:{ledgeY:-730},hallCylinder:{},items:[],unlocked:{},collectTempleNote:n=>api.collect(n.id,'dog-treasure')});
 vm.runInContext(places+treas+';window.testRoutes={hallNotes,items,availableTempleTreasure};',context);
 const r=context.testRoutes;
 for(const i of [0,1]){
  const ground=r.hallNotes[i],under=r.items[i];assert.equal(ground.noteId,under.noteId);
  assert.equal(r.availableTempleTreasure(ground),true);assert.equal(r.availableTempleTreasure(under),true);
  (i===0?ground:under).onDiscover();
  for(const a of [ground,under]){a.found=false;assert.equal(r.availableTempleTreasure(a),false);}
 }
 assert.equal(api.has(ids[2]),true);assert.equal(api.has(ids[3]),true);
});
test('gas discovered underground first likewise excludes hall; storage failure does not award',()=>{
 const {api,context}=env();assert.equal(api.collect(ids[2],'dog-treasure'),true);assert.equal(api.collect(ids[2],'dog-treasure'),false);
 context.localStorage.setItem=()=>{throw Error('full')};assert.equal(api.collect(ids[3],'dog-treasure'),false);assert.equal(api.has(ids[3]),false);
});
test('pause and home share notes panel; read UI never resumes paused gameplay, preserves panel and category',()=>{
 const {api,context,listeners,H2}=env();api.collect(ids[2],'dog-treasure');api.openFromPause();assert.equal(context.origin,'pause');assert.equal(H2.panel.kind,'notes');
 const click=(selector,dataset)=>listeners.click({target:{closest:s=>s===selector?{dataset}:null}});
 click('[data-advn-tab]',{advnTab:'knowledge'});assert.match(context.rendered,/神殿的氣體知識筆記/);
 const panel=H2.panel;click('[data-advn-read]',{advnRead:ids[2]});assert.equal(context.scene.showcase,'gasNoteArt');assert.equal(context.ui,true);
 context.rpgClose('finished');assert.equal(H2.panel,panel);assert.equal(context.gameState,'paused');
 api.openPanel('knowledge');click('[data-advn-read]',{advnRead:ids[2]});assert.equal(context.ui,true);context.rpgClose('finished');assert.equal(H2.panel.kind,'notes');
});
test('3-4 keeps existing bulb pickup and does not depend on dog',()=>{
 const {context,api}=env();context.stage='3-4';context.gameState='playing';context.checkHiddenTreasure();
 assert.equal(api.has(ids[1]),true);assert.equal(context.scene.showcase,'knowledge_note_projectile_motion');assert.equal(context.ui,false);
});

test('A55 first discovery uses the real temple handler and shared showcase on either route; other route suppressed',()=>{
 for(const first of ['hall','under']){
  const {api,context}=env();
  const places=runtime.slice(runtime.indexOf('const templeNotePlaces='),runtime.indexOf('const gasNotePlaces='));
  const treas=runtime.slice(runtime.indexOf('function templeNoteTreasure('),runtime.indexOf('function checkTempleTreasure('));
  const handler=runtime.slice(runtime.indexOf('function collectTempleNote('),runtime.indexOf('function pressAction('));
  Object.assign(context,{surface:{gasNote:{x:100,y:420},bossNote:{x:200,y:420}},EXIT_SHAFT:{ledgeY:-730},hallCylinder:{},items:[],unlocked:{},
    gameState:'playing',releaseAction(){},keys:{},pressed:{},advClearHeldInput(){},notify(){},rpgBuildScene(){return {pages:[{text:''}]};}});
  vm.runInContext(places+handler+treas+';window.testRoutes={hallNotes,items,availableTempleTreasure};',context);
  const r=context.testRoutes,hall=r.hallNotes[1],under=r.items[1];
  assert.equal(r.availableTempleTreasure(hall),true);assert.equal(r.availableTempleTreasure(under),true);
  (first==='hall'?hall:under).onDiscover();
  assert.equal(api.has(ids[3]),true);
  const discover=context.scene;assert.equal(discover.id,'rpg020_find:'+ids[3]);
  context.rpgClose('finished');discover.onEnd('finished');
  assert.equal(context.scene.showcase,'trickster_observation_note_a55_v2');assert.equal(context.ui,false);
  for(const note of [hall,under]){note.found=false;assert.equal(r.availableTempleTreasure(note),false);}
 }
});
test('A55 P7 existing collection opens directly from pause and home without re-acquisition',()=>{
 const old=env();assert.equal(old.api.collect(ids[3],'dog-treasure',456),true);
 const {api,context,H2,listeners}=env({storage:old.storage});assert.equal(api.record(ids[3]).at,456);
 const click=(selector,dataset)=>listeners.click({target:{closest:s=>s===selector?{dataset}:null}});
 api.openFromPause();click('[data-advn-tab]',{advnTab:'boss'});
 assert.match(context.rendered,/詐術師觀察筆記/);assert.match(context.rendered,/1 \/ 2/);
 const original=H2.panel;click('[data-advn-read]',{advnRead:ids[3]});
 assert.equal(context.scene.showcase,'trickster_observation_note_a55_v2');assert.equal(context.ui,true);
 context.rpgClose('finished');assert.equal(H2.panel,original);assert.equal(context.gameState,'paused');
 api.openPanel('boss');click('[data-advn-read]',{advnRead:ids[3]});assert.equal(context.scene.showcase,'trickster_observation_note_a55_v2');
 context.rpgClose('finished');assert.equal(H2.panel.kind,'notes');assert.equal(api.collect(ids[3],'dog-treasure'),false);
});
test('category count uses centered flex alignment; approved image exact source bytes',()=>{
 assert.match(source,/\.advn-tabs \.h2-tab\{display:inline-flex;align-items:center/);
 assert.match(source,/\.advn-tabs small\{[^}]*align-self:center/);
 const png=fs.readFileSync(path.join(__dirname,'../../assets/adventure/notes/ART-A55-V2-trickster-observation-note.png'));
 assert.equal(png.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
 assert.deepEqual([png.readUInt32BE(16),png.readUInt32BE(20)],[1295,1214]);
 assert.equal(require('node:crypto').createHash('sha256').update(png).digest('hex'),'e56fe72f222c1a14c3648fa012b62347a2e9f5398c653f4450084efcf629acf7');
});
