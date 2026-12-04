'use strict';
const assert = require('node:assert/strict');
const { mkdir, readFile } = require('node:fs/promises');
const { join } = require('node:path');
const { test } = require('node:test');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const { serveCheckout } = require('./chapter3-static-fixture.cjs');

const origin = 'http://127.0.0.1:8537';
const url = origin + '/rpg-dual-continent-test/?guest=1&sandbox=1&devtools=1&ch3test=3-5';
const probe = `
window.templeArtReview = {
  shot(left,x) {
    scene='under';landed=true;mode='review';
    moveToSafe(x);cam=left;
    window.draw();
  },
  approach(afterAccident) {
    if(rpgActive)rpgClose('reset');
    if(afterAccident){
      templeState().accidents={H:1};
      templeState().vendorMet=true;
      persistTemple();
    }
    begin(true);
    scene='under';landed=true;
    moveToSafe(SHOP-112);cam=SHOP-430;
  },
  nearVendor(){return Math.abs(p.x-SHOP)<100;},
  renderedMerchant() {
    const variants=['merchant','merchantPortrait','disguisedPortrait'];
    const drawImage=g.drawImage;
    const rendered=[];
    g.drawImage=function(image,...args){
      const key=variants.find(name=>img[name]===image);
      if(key)rendered.push({key,filter:g.filter});
      return drawImage.call(this,image,...args);
    };
    try { window.draw(); } finally { g.drawImage=drawImage; }
    return rendered;
  }
};
`;

async function snap(page, name) {
  const evidence = process.env.TEMPLE_EVIDENCE;
  if (!evidence) return;
  await mkdir(evidence,{recursive:true});
  await page.screenshot({ path:join(evidence,name+'.png'),animations:'disabled' });
}

test('The temple uses the same official merchant in world and RPG, with terrain review shots', { timeout:85000 }, async () => {
  const browser=await chromium.launch({args:['--no-sandbox']});
  try {
    const page=await browser.newPage({viewport:{width:1280,height:720}});
    const errors=[];
    const attempts=new Map();
    page.on('pageerror',error=>errors.push(error.message));
    await page.route('**/*',async route=>{
      const path=new URL(route.request().url()).pathname;
      if(path.endsWith('/chapter3-temple.js')){
        const body=await readFile(require.resolve('../chapter3-temple.js'),'utf8');
        const entry='window.startTempleIntegration=begin;';
        assert.ok(body.includes(entry));
        return route.fulfill({contentType:'application/javascript',body:body.replace(entry,probe+entry)});
      }
      if(/\/temple_merchant_rpg_(?:normal_v2|disguised_v1)\.webp$/.test(path)){
        const count=(attempts.get(path)||0)+1;
        attempts.set(path,count);
        if(count===1&&path.endsWith('_disguised_v1.webp'))return route.fulfill({status:503});
      }
      return serveCheckout(route,origin);
    });
    await page.goto(url);
    await page.locator('#btn-start-gate-go').click({timeout:45000});
    await page.waitForFunction(()=>document.querySelector('.c35-active'));
    assert.deepEqual([...attempts.values()].sort(),[1,2]);
    const shots=[
      ['01-underground-west',0,290],
      ['02-underground-central',770,1270],
      ['03-practice-walls',1950,2150],
      ['04-fire-pits-and-ceiling',2730,2820],
      ['05-east-platforms-and-ceiling',3800,3850],
      ['06-east-support-and-ground',4440,4760]
    ];
    for(const [name,left,x] of shots){
      await page.evaluate(([left,x])=>templeArtReview.shot(left,x),[left,x]);
      await snap(page,name);
    }
    for(const [afterAccident,kind,key,face,w,h] of [
      [false,'vendor-first','merchantPortrait','c35Merchant',816,1020],
      [true,'vendor-return','disguisedPortrait','c35MerchantDisguised',816,1020]
    ]){
      await page.evaluate(afterAccident=>templeArtReview.approach(afterAccident),afterAccident);
      if(afterAccident)await snap(page,'08-disguised-stall');
      else await snap(page,'07-normal-stall');
      assert.deepEqual(await page.evaluate(()=>templeArtReview.renderedMerchant()),[{key,filter:'none'}]);
      await page.keyboard.down('ArrowRight');
      if(afterAccident){
        await page.waitForFunction(()=>templeArtReview.nearVendor());
        await page.keyboard.up('ArrowRight');
        await page.keyboard.press('KeyE');
      }
      await page.waitForFunction(kind=>rpgActive?.id==='c35:'+kind,kind);
      await page.keyboard.up('ArrowRight');
      assert.deepEqual(await page.evaluate(()=>{
        const key=rpgActive.pages[0].face;
        return [key,rpgImgs[key].naturalWidth,rpgImgs[key].naturalHeight];
      }),[face,w,h]);
      await page.waitForFunction(()=>rpgTypeDone);
      const portrait=page.locator('#rpg-overlay .rpg-side--right .rpg-pimg--on');
      await portrait.waitFor({state:'visible'});
      await page.waitForFunction(()=>document.querySelector('#rpg-overlay .rpg-side--right .rpg-pimg--on')?.naturalWidth>0);
      await snap(page,afterAccident?'10-disguised-portrait':'09-normal-portrait');
    }
    assert.deepEqual(errors,[]);
  }finally{
    await browser.close();
  }
});
