'use strict';
const assert = require('node:assert/strict');
const { test } = require('node:test');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const { execFile, execFileSync } = require('node:child_process');
const { promisify } = require('node:util');
const { createServer } = require('node:http');
const { extname } = require('node:path');
const { mkdirSync, writeFileSync, readFileSync } = require('node:fs');
const git = promisify(execFile);
const head = process.env.GITHUB_EVENT_PATH ? JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH, 'utf8')).pull_request?.head?.sha : null;
const refs = ['ea040b5dc3908482ef5eaa6376d3de57561292ee', '4d86e6a73ffe2bb0c666ff45767e9463d2846103', head || 'HEAD'];
const mime = {'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.mp3':'audio/mpeg','.ogg':'audio/ogg','.wav':'audio/wav','.mp4':'video/mp4'};

async function snapshot(ref) {
  const cache = new Map();
  const server = createServer(async (req,res) => {
    try {
      let path = decodeURIComponent(new URL(req.url,'http://localhost').pathname).slice(1);
      if (path.endsWith('/')) path += 'index.html';
      if (path.split('/').some(p => p === '..' || p === '.')) throw Error('invalid path');
      if (!cache.has(path)) cache.set(path, git('git',['show',ref+':'+path],{encoding:'buffer',maxBuffer:128*1024*1024}).then(r=>r.stdout));
      const data = await cache.get(path);
      const range = req.headers.range?.match(/^bytes=(\d+)-(\d*)$/);
      let start=0,end=data.length-1;
      const headers={'Content-Type':mime[extname(path)]||'application/octet-stream','Accept-Ranges':'bytes','Cache-Control':'no-store'};
      if(range){start=Number(range[1]);if(range[2])end=Math.min(end,Number(range[2]));if(start>end){res.writeHead(416,{'Content-Range':'bytes */'+data.length}).end();return;}headers['Content-Range']='bytes '+start+'-'+end+'/'+data.length;}
      headers['Content-Length']=Math.max(0,end-start+1);
      res.writeHead(range?206:200,headers);
      res.end(req.method==='HEAD'?undefined:data.subarray(start,end+1));
    } catch { res.writeHead(404).end(); }
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  return server;
}

async function measure(browser, ref) {
  const server = await snapshot(ref);
  const origin='http://127.0.0.1:'+server.address().port;
  const context=await browser.newContext({viewport:{width:844,height:390},isMobile:true,hasTouch:true,serviceWorkers:'block'});
  const page=await context.newPage();
  const cdp=await context.newCDPSession(page);
  await cdp.send('Network.enable');
  await cdp.send('Network.setCacheDisabled',{cacheDisabled:true});
  await cdp.send('Network.emulateNetworkConditions',{offline:false,latency:90,downloadThroughput:500000,uploadThroughput:500000});
  await page.route('**/*',r=>r.request().url().startsWith(origin)?r.continue():r.abort());
  const requests=[], map=new Map(), tasks=[];
  let t0=Date.now();
  page.on('request',r=>{if(!r.url().startsWith(origin))return;const row={path:new URL(r.url()).pathname.slice(1),startedMs:Date.now()-t0};map.set(r,row);requests.push(row);});
  page.on('requestfinished',r=>{const row=map.get(r);if(!row)return;row.finishedMs=Date.now()-t0;tasks.push(r.sizes().then(s=>Object.assign(row,{bytes:s.responseBodySize,headerBytes:s.responseHeadersSize})).catch(()=>{}));});
  page.on('requestfailed',r=>{const row=map.get(r);if(row){row.failed=r.failure()?.errorText;row.finishedMs=Date.now()-t0;}});
  try {
    t0=Date.now();
    await page.goto(origin+'/rpg-continent1-universe/?guest=1&sandbox=1&devtools=1&nocomic=1',{waitUntil:'domcontentloaded',timeout:180000});
    await page.waitForFunction(()=>typeof assetBootReady!=='undefined'&&assetBootReady,null,{timeout:180000});
    const requiredReadyMs=Date.now()-t0;
    const manifest=await page.evaluate(()=>{
      const groups=assetGateProgress.groups;
      const m=getAssetManifest();
      const records=Object.values(ASSET_REGISTRY).map(r=>({path:r.path,label:r.label,status:r.status,groups:r.groups,critical:r.critical,tried:r.tried}));
      return {groups,records,entries:groups.flatMap(g=>(m[g]||[]).map(e=>({path:e.path,label:e.label,type:e.type,required:!!(e.critical||e.completeRequired),group:g})))};
    });
    await page.locator('#btn-start-gate-go').tap({timeout:15000});
    let moved=false;
    for(let i=0;i<180&&!moved;i++){
      const skip=page.locator('#adv-intro .adv-intro-skip');
      if(await skip.isVisible()&&await skip.isEnabled())await skip.tap().catch(()=>{});
      const dialog=page.locator('.rpg-topbtns [data-act=skip]');
      if(await dialog.isVisible()&&await dialog.isEnabled())await dialog.tap().catch(()=>{});
      const next=page.locator('.rpg-next');
      if(await next.isVisible()&&await next.isEnabled())await next.tap().catch(()=>{});
      const available=await page.evaluate(()=>gameState==='playing'&&!gameStartGateActive&&!advIntroActive&&!rpgActive);
      if(available){
        const before=await page.evaluate(()=>player.x);
        await page.keyboard.down('ArrowRight');
        await page.waitForTimeout(180);
        await page.keyboard.up('ArrowRight');
        moved=await page.evaluate(x=>player.x>x,before);
      }
      if(!moved)await page.waitForTimeout(450);
    }
    const firstControlMs=Date.now()-t0;
    assert.ok(moved,'Actual first move not observed');
    await Promise.all(tasks);
    const summarize=ms=>({started:requests.filter(r=>r.startedMs<=ms).length,completed:requests.filter(r=>r.finishedMs<=ms).length,bytes:requests.filter(r=>r.finishedMs<=ms).reduce((s,r)=>s+(r.bytes||0),0)});
    return {ref,requiredReadyMs,firstControlMs,atRequired:summarize(requiredReadyMs),atControl:summarize(firstControlMs),manifest,requests};
  } finally {
    await context.close();
    await new Promise(resolve=>server.close(resolve));
  }
}
test('P1 fixed-SHA cold benchmark (4 Mbps/90 ms/no cache)',{timeout:420000,skip:process.env.CI!=='true'&&process.env.ASSET_P1_BENCHMARK!=='1'},async()=>{
  for(const ref of refs){
    try{execFileSync('git',['cat-file','-e',ref+'^{commit}'],{stdio:'ignore'});}
    catch{execFileSync('git',['fetch','--no-tags','--depth=1','origin',ref],{stdio:'inherit',timeout:60000});}
  }
  const browser=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--disable-dev-shm-usage']}:{channel:'chrome'});
  const results=[];
  mkdirSync('entry-screenshots',{recursive:true});
  try{
    for(const ref of refs){
      const data=await measure(browser,ref);
      results.push(data);
      writeFileSync('entry-screenshots/p1-cold-load.json',JSON.stringify(results,null,2));
      console.log('P1_COLD_LOAD',JSON.stringify({ref,requiredReadyMs:data.requiredReadyMs,firstControlMs:data.firstControlMs,atRequired:data.atRequired,atControl:data.atControl}));
    }
  }finally{await browser.close();}
});
