// Chapter 3-6 — SKYGUARD Integration V1.0 (蒼穹守護傘 awakening and equipment)
//   Batch A  awakened umbrella frames: SKYGUARD-ANIMATION V1.0 (assets/adventure/hero/skyguard/), same 1254 refCanvasW,
//            ×1.28 umbrella scale, calibration offsets and scaleMul as the ordinary umbrella; manifest ax / gy / feet
//   Batch B  the awakening show is the 2-4 王權劍 one (main.js royalCutin*: lead 450 ms + cut-in 1550 ms, golden band,
//            flash, slide-in art, title with sheen, world frozen via advIsBlockingGame), with the 蒼穹守護傘 cut-in art,
//            title and item icon swapped in only for this show; 2-4 is untouched (values are restored when it ends)
//   Batch C  ring pickup → cut-in → resume: the fight stays frozen until the cut-in and the aura have both finished
//   Batch D  every umbrella pose (idle, run, jump, fall / vent / glide, block, hurt) switches to the SKYGUARD frames while
//            awakened; poses without the umbrella (balloon hang, gun, scarab surprise …) keep their own art. HUD and the
//            phone tool button show 蒼穹守護傘. Not saved: like the 王權劍 it lasts for this fight attempt only
// Only active in the 3-6 arena. Loaded after chapter3-boss36-scene.js.
(() => {
'use strict';
const B = window.B36;
if (!B || !B.combat) return;
const C = B.combat.C;

const DIR = 'assets/adventure/hero/skyguard/';
// manifest-A.json / manifest-B.json (sha256 checked at import); keys follow UMBRELLA_ART.frames
const SKY = {
  idle:  { file: 'hero_skyguard_idle.png',   ax: 502, gy: 1556, feet: 11 },
  run1:  { file: 'hero_skyguard_run_01.png', ax: 676, gy: 1731, feet: 11 },
  run2:  { file: 'hero_skyguard_run_02.png', ax: 676, gy: 1731, feet: 11 },
  run3:  { file: 'hero_skyguard_run_03.png', ax: 676, gy: 1731, feet: 11 },
  run4:  { file: 'hero_skyguard_run_04.png', ax: 676, gy: 1731, feet: 11 },
  run5:  { file: 'hero_skyguard_run_05.png', ax: 676, gy: 1731, feet: 11 },
  jump:  { file: 'hero_skyguard_jump.png',   ax: 554, gy: 1596, feet: 8 },
  fall:  { file: 'hero_skyguard_fall.png',   ax: 511, gy: 1321, feet: 4 },     // also vent float / glide (manifest clips)
  hurt:  { file: 'hero_skyguard_hurt.png',   ax: 490, gy: 1661, feet: 11 },
  block: { file: 'hero_skyguard_block.png',  ax: 486, gy: 1191, feet: 11 },
};
const CUTIN_PATH = DIR + 'skyguard_awaken_cutin.webp';            // 美術2 cut-in, transparent square canvas (1312²)
const ICON_PATH = 'assets/adventure/ui/items/item_skyguard_umbrella.png';
const NAME = '蒼穹守護傘', CUTIN_TEXT = '蒼穹守護傘覺醒！';
const img = {}, status = {};
let loading = null;
function load() {
  if (loading) return loading;
  const loader = window.AdventureAssetLoader;
  const one = (key, path) => (async () => {
    if (ready(key)) return;
    try {
      const pinned = p => new URL('../' + p, location.href).href;
      const { value } = await loader.load(loader.candidates(path, [], pinned, GAME_VERSION), { priority: loader.Priority.SCENE }, b => loader.imageFromBlob(b, key === 'icon'));
      img[key] = value; status[key] = 'ok';
    } catch (e) {
      const retry=new Image();
      retry.src=new URL('../'+path+'?retry=1',location.href).href;
      try{await retry.decode();img[key]=retry;status[key]='ok'}
      catch{status[key]='error';console.warn('[SKYGUARD] 載入失敗：'+path)}
    }
  })();
  loading = Promise.all([...Object.keys(SKY).map(k => one(k, DIR + SKY[k].file)), one('cutin', CUTIN_PATH), one('icon', ICON_PATH)]).finally(()=>{loading=null});
  return loading;
}
const ready = k => !!(img[k] && img[k].naturalWidth > 0);
const on = () => B.active() && !!C.awakened;
let stowImg = null;
function stowIcon() {          // the ordinary 氣球雨傘 item icon (same file the HUD uses), as an <img> for the card
  if (!stowImg) { stowImg = new Image(); try { stowImg.src = h2Url(H2_ICON.balloonUmbrella.path); } catch (e) {} }
  return stowImg.naturalWidth > 0 ? stowImg : undefined;
}

// ── Batch A / D: umbrella frames ─────────────────────────────────────────────────────────────────
// Same placement as main.js c2DrawUmbFrame (collision-box bottom centre + feet, pose scale / dx / dy, facing flip);
// only the image and its own ax / gy / feet change. The figure keeps its size: k uses the 1254 refCanvasW, never the
// new canvas size.
{
  const orig = window.c2DrawUmbFrame;
  if (typeof orig === 'function') window.c2DrawUmbFrame = function (key, cx, bob, fxX, alpha) {
    if (!on() || !SKY[key] || !ready(key)) return orig.apply(this, arguments);
    const f = SKY[key], im = img[key], P = c2UmbPoseOf(key), k = c2UmbFrameScale(P);
    ctx.save();
    if (alpha < 1) ctx.globalAlpha = alpha;
    ctx.translate(Math.round(player.x - cx + player.w / 2 + fxX), player.y + player.h + f.feet + (P.dy || 0) + bob);
    if (!player.facingRight) ctx.scale(-1, 1);
    ctx.translate(P.dx || 0, 0);
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(im, -f.ax * k, -f.gy * k, im.naturalWidth * k, im.naturalHeight * k);
    ctx.restore();
    S.lastKey = key;
  };
}
const S = { lastKey: null, cutins: 0, cutinActive: false, pending: null, saved: null, log: [] };

// ── Batch B / C: the 2-4 awakening cut-in, with the 蒼穹守護傘 art ────────────────────────────────────
// If the cut-in art is still downloading (cold CDN, early hit), the frozen fight waits for it (max 3 s), then plays.
function startCutin() {
  if (S.cutinActive || S.pending || typeof royalCutinStart !== 'function') return false;
  if (!ready('cutin') && status.cutin !== 'error') { S.pending = performance.now(); load(); return true; }
  return playCutin();
}
B.hooks.step.push(() => {
  if (S.pending && (ready('cutin') || status.cutin === 'error' || performance.now() - S.pending > 3000)) { S.pending = null; playCutin(); }
});
function playCutin() {
  S.saved = { img: royalCutinImg, text: ROYAL_CUTIN.text };
  if (ready('cutin')) royalCutinImg = img.cutin; else royalCutinImg = null;   // art not loaded → band + title only (2-4 rule)
  ROYAL_CUTIN.text = CUTIN_TEXT;
  S.cutinActive = true; S.cutins++; S.log.push({ start: frameCount }); if (S.log.length > 10) S.log.shift();
  royalCutinStart();
  return true;
}
function restoreCutin() {
  if (!S.saved) return;
  royalCutinImg = S.saved.img; ROYAL_CUTIN.text = S.saved.text; S.saved = null;
}
{
  const orig = window.royalCutinEnd;
  if (typeof orig === 'function') window.royalCutinEnd = function () {
    const r = orig.apply(this, arguments);
    if (S.cutinActive) { S.cutinActive = false; restoreCutin(); S.log.push({ end: frameCount, why: arguments[0] || 'done' }); }
    return r;
  };
  // 2-4 lets the golden aura keep playing during the frozen cut-in; same here for the 3-6 aura
  const tick = window.royalCutinTick;
  if (typeof tick === 'function') window.royalCutinTick = function () {
    const before = (typeof royalCutin !== 'undefined' && royalCutin) ? royalCutin.t : null;
    const r = tick.apply(this, arguments);
    if (S.cutinActive && before != null && C.aura > 0) {
      const after = (typeof royalCutin !== 'undefined' && royalCutin) ? royalCutin.t : before + 2000;
      C.aura = Math.max(0, C.aura - (after - before) * 60 / 1000);
    }
    return r;
  };
}
B.skyguard = { startCutin, cutinActive: () => S.cutinActive || !!S.pending, ready, load, SKY, S, NAME, img };

// ── Batch D: HUD — the 2-4 王權劍 equipment card (gold, ∞), with the 蒼穹守護傘 icon and name ─────────────
{
  const orig = window.drawWeaponDogHud;
  if (typeof orig === 'function') window.drawWeaponDogHud = function (pad, equipment) {
    // umbrella put away (Tab / switch button): the same card, 空手, umbrella icon of the current umbrella
    if (B.active() && !equipment && B.scene && B.scene.stowed() && equippedUmbrella.id) {
      const icon = on() ? (ready('icon') ? img.icon : undefined) : stowIcon();
      return orig.call(this, pad, { id: 'umbrellaStowed', name: '空手', image: icon, quantity: '收傘', currentDur: 0, maxDur: 1 });
    }
    if (!on() || equipment || activeSlot !== 'umbrella' || !equippedUmbrella.id) return orig.apply(this, arguments);
    const royal = window.isRoyalSwordActive;
    window.isRoyalSwordActive = () => true;                     // card style of the awakened weapon (gold frame, ∞)
    try {
      return orig.call(this, pad, { id: 'sword', name: NAME, image: ready('icon') ? img.icon : undefined, quantity: '∞', currentDur: 1, maxDur: 1 });
    } finally { window.isRoyalSwordActive = royal; }
  };
  const refresh = window.c2RefreshToolButton;
  if (typeof refresh === 'function') window.c2RefreshToolButton = function () {
    const r = refresh.apply(this, arguments);
    try {
      const b = document.getElementById('btn-switch-tool'), im = b && b.querySelector('img');
      if (im && b.dataset.next === 'balloonUmbrella' && on() && ready('icon')) { if (b.dataset.sky !== '1') { b.dataset.sky = '1'; im.src = img.icon.src; } }
      else if (im && b.dataset.sky === '1') { b.dataset.sky = ''; b.dataset.next = ''; refresh.apply(this, arguments); }
    } catch (e) {}
    return r;
  };
}

if (B.query.get('ch3test') === '3-6') load();                    // direct 3-6 entry: start downloading right away
B.hooks.reset.push(() => { load(); S.pending = null; if (S.cutinActive && typeof royalCutinEnd === 'function') royalCutinEnd('restart'); });
B.hooks.debug.push(() => ({ skyguard: { awakened: !!C.awakened, loaded: Object.keys(status).filter(k => status[k] === 'ok').length, total: Object.keys(SKY).length + 2,
  errors: Object.keys(status).filter(k => status[k] === 'error'), lastKey: S.lastKey, heroArt: typeof _heroLastArtKey !== 'undefined' ? _heroLastArtKey : null,
  cutins: S.cutins, cutinActive: S.cutinActive, pending: !!S.pending, log: S.log.slice() } }));

// QA (dev panel / ?b36awaken=1): drop the golden oil ring right away to test the whole awakening
Object.assign(B.actions, { sgAwaken: () => { B.actions.b02hp(); const h = B.combat.hurtRect(); B.combat.explode(h.x + h.w / 2, h.y + h.h * 0.6, 'h2', 'qa'); } });
B.hooks.panel.push(btn => '<br><b style="font-size:11px">SKYGUARD</b> ' + btn('sgAwaken', '覺醒流程'));
if (B.query.get('b36awaken') === '1') {
  let done = false;
  B.hooks.step.push(() => { if (!done && B.active() && B.boss.state === 'idle' && !C.awakened && !C.treasure && Object.keys(SKY).every(ready)) { done = true; B.actions.sgAwaken(); } });
  B.hooks.reset.push(() => { done = false; });
}
B.renderPanel();
})();
