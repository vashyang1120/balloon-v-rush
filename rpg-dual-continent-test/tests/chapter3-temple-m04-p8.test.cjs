'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const source=fs.readFileSync(require.resolve('../chapter3-temple.js'),'utf8');
const dir=path.join(__dirname,'../chapter3-temple-assets/shaft/A57/v2.1');
const m=JSON.parse(fs.readFileSync(path.join(dir,'manifest.json'),'utf8'));
const slice=(a,b)=>source.slice(source.indexOf(a),source.indexOf(b));
function setup(){
 const calls=[],env={floor:470,p:{x:5275,y:-810},player:{w:40,h:64},HERO_DRAW_SCALE:3,standingHeroArt:{size:410,top:13,sole:400},
 img:{a57Climb:{naturalWidth:1280,naturalHeight:820},a57Dog:{naturalWidth:97,naturalHeight:125}},assetReady:img=>!!img,standingSoleOffset:()=>0,g:{drawImage:(...a)=>calls.push(a)},
 surface:{gasNote:{x:2520,y:420},bossNote:{x:6200,y:420}},EXIT_SHAFT:{ledgeY:-890}};
 vm.createContext(env);
 vm.runInContext(slice('const exitPlatforms=','const FIRE_START=')+slice('const templeNotePlaces=','const gasNotePlaces=')+
 slice('function shaftClimbScale(','function drawTempleLadder(')+slice('function shaftClimbVisualFoot(','function drawShaftWarning(')+
 ';globalThis.api={A57,shaftClimbArtFrame,shaftClimbScale,officialLadderLayout,shaftClimbVisualFoot,drawShaftClimber,exitPlatforms,shaftFireSites,shaftFireBounds,shaftPunchSites,shaftPunchBounds,SHAFT_PUNCH,templeNotePlaces,set:(climb,dog,frame)=>{shaftClimb=climb;shaftClimbDogFollowing=dog;shaftClimbFrame=frame;}};',env);
 return {env,api:env.api,calls};
}
test('V2.1 exact original image dimensions, frame count, 140ms cadence, anchors and foot rows',()=>{
 assert.deepEqual(m.canvas,[320,410]); assert.equal(m.frame_count,8);assert.equal(m.duration_ms,140);
 for(const [name,w,h] of [['climb-sheet.png',1280,820],['dog-fixed.png',97,125]]){
  const b=fs.readFileSync(path.join(dir,name));assert.deepEqual([b.readUInt32BE(16),b.readUInt32BE(20)],[w,h]);
 }
 const {api}=setup();assert.equal(api.A57.headHeight,m.head_height_reference);
 for(let i=0;i<8;i++){
  const f=api.shaftClimbArtFrame((i*140+1)*60/1000);
  assert.equal(f.frame,i);assert.equal(f.sole,m.frames[i].hero_bbox[3]);assert.deepEqual([f.dogX,f.dogY],m.frames[i].dog_top_left);
  assert.deepEqual([f.sx,f.sy],[(i%4)*320,Math.floor(i/4)*410]);
 }
 assert.equal(api.shaftClimbArtFrame(1121*60/1000).frame,0);
});
test('same Idle head-height scale, sole-to-rung draw correction and stationary exit pose; dog never moves independently',()=>{
 const {env,api,calls}=setup(),k=api.shaftClimbScale();
 assert.ok(Math.abs(k*150-(400-13)/2.48*120/410)<1e-9);
 const poses=api.officialLadderLayout(5275,-902,-730);
 const r0=poses[0].y+537*poses[0].k-1;
 for(let i=0;i<8;i++){
  env.p.y=r0+3;api.set(true,true,(i*140+1)*60/1000);calls.length=0;api.drawShaftClimber();
  const f=api.shaftClimbArtFrame((i*140+1)*60/1000);
  assert.equal(calls.length,2);const hero=calls[0],dog=calls[1];
  assert.ok(Math.abs(hero[6]+f.sole*k-r0)<1e-9);
  assert.ok(Math.abs(dog[1]-hero[5]-f.dogX*k)<1e-9);
  assert.ok(Math.abs(dog[2]-hero[6]-f.dogY*k)<1e-9);
  assert.equal(env.p.y,r0+3);
  api.set(true,false,(i*140+1)*60/1000);calls.length=0;api.drawShaftClimber();assert.equal(calls.length,1);
 }
 api.set(false,true,0);assert.equal(api.shaftClimbVisualFoot(-890),-890);assert.equal(api.shaftClimbVisualFoot(-730),-730);
 assert.match(source,/a57Climb:'shaft\/A57\/v2\.1\/climb-sheet\.png'/);
 assert.match(source,/a57Dog:'shaft\/A57\/v2\.1\/dog-fixed\.png'/);
});
test('P8 underground Boss note trigger is contained horizontally on existing #13, safe from all jets, punches and drop channel',()=>{
 const {api}=setup(),note=api.templeNotePlaces.bossWeakness,deck=api.exitPlatforms[12];
 assert.equal(note.id,'c35-boss-weakness-note');assert.equal(note.hall.x,6200);assert.equal(note.under.x,deck.x+deck.w/2);
 assert.equal(note.under.y,deck.y-38);
 const b={left:note.under.x-50,right:note.under.x+50,top:note.under.y-50,bottom:note.under.y+50};
 assert.ok(b.left>=deck.x&&b.right<=deck.x+deck.w);assert.ok(b.left>5244);
 const overlaps=c=>b.left<c.right&&b.right>c.left&&b.top<c.bottom&&b.bottom>c.top;
 for(const site of api.shaftFireSites)assert.equal(overlaps(api.shaftFireBounds(site)),false);
 for(const site of api.shaftPunchSites)assert.equal(overlaps(api.shaftPunchBounds(site,api.SHAFT_PUNCH.reach)),false);
 assert.ok(b.top>-890+200);assert.match(source,/'m04-p8-boss-note':\{deck:12\}/);
});
