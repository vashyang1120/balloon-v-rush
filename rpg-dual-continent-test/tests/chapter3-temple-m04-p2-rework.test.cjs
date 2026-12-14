const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const surface=require('../chapter3-temple-surface.js');
const source=fs.readFileSync(require.resolve('../chapter3-temple.js'),'utf8');
const readManifest=a=>JSON.parse(fs.readFileSync(require.resolve('../chapter3-temple-assets/shaft/'+a+'/manifest.json'),'utf8'));
function shaftEnv(){
  const env={floor:470,t:0,img:{ball_H:{naturalWidth:134,naturalHeight:154},ball_He:{naturalWidth:134,naturalHeight:154}},assetReady:()=>true};
  vm.createContext(env);
  vm.runInContext(source.slice(source.indexOf('const exitPlatforms='),source.indexOf('const FIRE_START='))+
    source.slice(source.indexOf('function groundedFloatPickupGeometry('),source.indexOf('function collectHallHydrogen('))+
    '\nglobalThis.api={shaftClimbArtFrame,shaftFireBounds,shaftFireSites,shaftPunchContactBounds,shaftPunchSites,shaftPunchPose,templeRoundPickups,groundedFloatPickupGeometry};',env);
  return env;
}
test('A43 entire measured body width accepts stomp and hammer',()=>{
  const s=surface.create(),control=surface.controls.find(c=>c.id==='low');
  let y=surface.buttonY(control,s),prior=surface.controls.map(c=>surface.buttonY(c,s));
  assert.ok(surface.buttonContact(s,{x:control.x+42,y:y+1,vy:1},y-2,prior)?.entered);
  const s2=surface.create();y=surface.buttonY(control,s2);prior=surface.controls.map(c=>surface.buttonY(c,s2));
  assert.equal(surface.buttonContact(s2,{x:control.x+45,y:y+1,vy:1},y-2,prior),null);
  const s3=surface.create(),strikeY=surface.strikeFoot(control,s3)-(1100-479)*.093;
  assert.equal(surface.strike(s3,{x:control.x+40,w:2,y:strikeY-1,h:2}),true);
  const s4=surface.create();
  assert.equal(surface.strike(s4,{x:control.x+45,w:2,y:strikeY-1,h:2}),false);
});
test('A57 fixed dog uses all eight manifest anchors, exact 140ms frame timing and no independent motion',()=>{
  const e=shaftEnv(),m=readManifest('A57/v2.1');
  for(let f=0;f<8;f++){
    const result=e.api.shaftClimbArtFrame(Math.ceil(f*140*60/1000));
    assert.equal(result.frame,f);assert.equal(result.sole,m.frames[f].hero_bbox[3]);assert.deepEqual([result.dogX,result.dogY],m.frames[f].dog_top_left);
    assert.deepEqual([result.sx,result.sy],[(f%4)*320,Math.floor(f/4)*410]);
  }
  assert.ok(source.includes('if(shaftClimbDogFollowing&&assetReady(carried))'));
});
test('A58 official flame exact alpha footprint avoids entire balloon sway envelope',()=>{
  const e=shaftEnv(),m=readManifest('A58');
  assert.deepEqual(m.files['flame.png'].bbox_alpha_gt_40,[20,25,663,288]);
  const sites=e.api.shaftFireSites.map(s=>e.api.shaftFireBounds(s));
  for(const p of e.api.templeRoundPickups.filter(p=>p.gas)){
    // Analytic extrema include full sprite and tether to the anchored platform.
    const k=45/154,cx=p.x,cy=p.y+48;
    const envelope={left:cx-9-77*k,right:cx+9+(134-77)*k,top:cy-52-3-144*k,bottom:cy};
    for(const b of sites)assert.ok(envelope.right<=b.left||envelope.left>=b.right||envelope.bottom<=b.top||envelope.top>=b.bottom);
  }
  const a=e.api.groundedFloatPickupGeometry({x:3650,deckY:265},'H');e.t=20;
  const b=e.api.groundedFloatPickupGeometry({x:3650,deckY:265},'H');
  assert.notEqual(a.x,b.x);assert.equal(a.anchorX,b.anchorX);assert.equal(a.anchorY,b.anchorY);
});
test('A59 glove collision follows alpha bounds and mirror, maximum reach preserved',()=>{
  const e=shaftEnv(),sites=e.api.shaftPunchSites,m=readManifest('A59');
  assert.deepEqual(m.files['glove.png'].bbox_alpha_gt_40,[18,21,291,234]);
  for(const s of sites){
    const b=e.api.shaftPunchContactBounds(s,132,132);
    assert.ok(Math.abs((s.side===1?b.right-s.x:s.x-b.left)-132)<1e-6);
    const stored=e.api.shaftPunchPose(0),full=e.api.shaftPunchPose(132);
    assert.equal(stored.length,70);assert.equal(full.length,570);assert.equal(full.gloveX,855);
  }
});
test('X7725 actual surface opening splits collision, route survives, arrival dismounts right',()=>{
  const env={surface,floor:470};vm.createContext(env);
  vm.runInContext(source.slice(source.indexOf('const {left:HALL_TRAP'),source.indexOf('const START='))+'\nglobalThis.gap=HALL_SHAFT;globalThis.platforms=hallPlatforms;',env);
  assert.equal(env.gap.x,7725);assert.equal(env.gap.right-env.gap.left,116);
  assert.ok(!env.platforms.some(d=>d.y===470&&d.x<7725&&d.x+d.w>7725));
  assert.ok(env.platforms.some(d=>d.y===470&&d.x+d.w===env.gap.left));
  assert.ok(env.platforms.some(d=>d.y===470&&d.x===env.gap.right));
  assert.ok(source.includes('p.x=HALL_SHAFT.x;p.y=floor+65'));
  assert.ok(source.includes('moveToSafe(HALL_SHAFT.right+12,floor)'));
  assert.ok(source.includes('enterFinalShaftFromHall();return;'));
});
