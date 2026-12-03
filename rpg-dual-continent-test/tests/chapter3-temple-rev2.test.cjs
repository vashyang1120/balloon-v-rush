const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const vm=require('node:vm');
const source=readFileSync(join(__dirname,'../chapter3-temple.js'),'utf8');
test('First well trap waits for downward crossing and persists before RPG',()=>{
  const begin=source.indexOf('    const atWell=');
  const end=source.indexOf("\n  if(scene==='under')",begin);
  const state={};
  const calls=[];
  const ctx={p:{x:1210,y:450,vy:1},oldY:449,HALL_TRAP:1190,HALL_EXIT:1380,HALL_RETURN:1445,floor:470,
    pressed:{},templeState:()=>state,persistTemple:()=>calls.push('saved'),sfxPlay:()=>calls.push('sound'),
    rpgLine:()=>null,dialog:()=>calls.push('dialog'),enterWell:()=>calls.push('reentry')};
  const update=new vm.Script('(function(){'+source.slice(begin,end).trimEnd().slice(0,-1)+'})()');
  update.runInNewContext(ctx);
  assert.deepEqual(calls,[]);
  ctx.oldY=470.55;ctx.p.y=471.65;
  update.runInNewContext(ctx);
  assert.equal(state.wellOpened,true);
  assert.deepEqual(calls,['saved','sound','dialog']);
  ctx.p.y=483;
  update.runInNewContext(ctx);
  assert.deepEqual(calls,['saved','sound','dialog','reentry']);
});
test('Balloon bundle has one grip and renders the selected number of sprites on either facing',()=>{
  const begin=source.indexOf('function drawInflationBalloon(');
  const end=source.indexOf('function stall(',begin);
  const calls=[];
  const ctx={img:{ball_H:{},ball_He:{},ball_U:{},floatPose:{}},assetReady:Boolean,
    line:(...args)=>calls.push(['line',...args]),sprite:(...args)=>calls.push(['sprite',...args])};
  vm.runInNewContext(source.slice(begin,end),ctx);
  for(const [gas,count,face] of [['H',1,1],['He',2,-1],['U',8,1],['He',15,-1]]){
    calls.length=0;ctx.drawBalloonBundle(100,300,face,gas,count);
    const lines=calls.filter(row=>row[0]==='line');
    const sprites=calls.filter(row=>row[0]==='sprite');
    assert.equal(lines.length,count);
    assert.equal(sprites.length,count);
    assert.ok(lines.every(row=>Math.abs(row[3]-100-face*80*109/444)<.001&&Math.abs(row[4]-(300-397*109/444))<.001));
    assert.ok(sprites.every(row=>row[1]==='ball_'+gas&&row[4]===(gas==='U'?62:46)));
  }
  calls.length=0;ctx.drawInflationBalloon(100,200,'He',.4);
  assert.deepEqual(calls,[['sprite','ball_He',100,200,20]]);
});
