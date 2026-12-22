// Chapter 3-6 — Combat Balance Patch 4, second batch: the formal Boss entrance (Batch D / E / F / G).
// Loaded after chapter3-boss36-intro.js (it reuses that file's lock, RPG slot policy, retry and event bus).
//
//  entry (black fade-in, stage BGM off)
//  → heroRun      小V runs in from off-screen left (empty-handed), stops at the staging point
//  → heroStop     … leather-shoe footsteps are heard
//  → merchantWalk Stage-1 merchant walks in from the right (BOSS-D-WALK-V1.3-LOCK 1-2-3-4-5-4-3-2, 180 ms, footfall SFX)
//  → merchantStop stops on a footfall (footsteps stop with him), Stage-1 Idle
//  → stage1Talk   Stage-1 RPG, part 1 (Patch 5 B: producer-approved RPG V1.1 lines, formal portraits)
//  → steal        the trickster takes 小V's equipment (Patch 5 C) — the RPG closes for it
//  → stage1Talk2  Stage-1 RPG, part 2
//  → trans01..06  BOSS-D-TRANS-V1.0 key poses (facing 小V) with layered purple FX, camera shake, ceiling dust; 小V startled (3-5 A51)
//  → s3Hold       Stage-3 Idle, facing 小V, a short pause                                   (Patch 5 A02 / D)
//  → s3Turn       turns right (the same Idle, unmirrored)
//  → s3Exit       BOSS-D-WALK-STAGE3-V1.0 walk out of the right edge (1-2-3-4-5-4-3-2, footfall SFX) — fully off-screen
//  → bgGather     magic gathers in the background, rumble, shake, ceiling dust
//  → bgGrow       the background Boss rig itself grows out of the magic (behind the floor) — the foreground Stage 3
//                 is never enlarged and moved to the background
//  → stage3Talk   Stage-3 RPG (Patch 5 E: approved V1.1 lines) — BOSS-D-RPG-stage3-V1.0 portraits
//  → spirit (星靈 F01) → ready: umbrella out, then name + HP bar → idle: controls back + 2-4 橘子王 Boss BGM
// No RPG at stage 2. No BGM before the fight (event SFX only). Hit logic never waits on any of this.
(() => {
'use strict';
const B = window.B36;
if (!B || !B.intro || !B.combat || !B.core) return;
const IN = B.intro, LOCKED = IN.LOCKED, C = B.combat.C, P = window.B36_PARAMS;
const fr = ms => Math.max(1, Math.round(ms / 16.667));
const clamp = v => v < 0 ? 0 : v > 1 ? 1 : v;
const ease = t => { t = clamp(t); return t * t * (3 - 2 * t); };
const H = 120 * (401 - 13) / 410;            // 小V Idle visible body height ≈ 113.6 px (the 'H' of every BOSS-D manifest)

// ── Parameters ────────────────────────────────────────────────────────────────────────────────────
const E = P.entrance = {
  heroStartX: -80, heroStopX: 150, heroRunPx: 3.8,            // 小V's run speed (the normal run)
  heroStopMs: 450,
  merchStartX: 1070, merchStopX: 740,                        // starts off-screen right (≈ 2 footsteps heard first)
  walkMs: 180, walkSeq: [1, 2, 3, 4, 5, 4, 3, 2], contactIdx: [0, 4],   // frames 1 and 5 are the footfalls
  // BOSS-D-WALK-V1.3: shoes 32–108 / 141–205 at the footfall → step ≈ 103 src px per half cycle (4 exposures);
  // body moves 103 / 4 src px per 180 ms exposure at H/327 → ≈ 0.83 px per frame, no sliding
  stepSrcPx: 103,
  stepSounds: ['b36Step1', 'b36Step2', 'b36Step3', 'b36Step4'], stepVolOff: 0.6,
  merchStopMs: 500,
  ms: { steal: 2600, trans01: 1100, trans02: 900, trans03: 1100, trans04: 1000, trans05: 900, trans06: 1000,
        s3Hold: 1600, s3Turn: 350, bgGather: 1100, bgGrow: 1900 },
  // Patch 5 D: Stage-3 exit walk (BOSS-D-WALK-STAGE3-V1.0): 1.80H / 422, sole (220, 494), frames 1 and 5 are footfalls.
  // Planted shoe travels ≈ 40 src px per exposure (frame 2 → 4: 250 → 172 px centre) → 160 src px per half cycle.
  exit: { walkMs: 130, stepSrcPx: 160,          // Patch 5-R1 R04: 130 ms / frame (was 150); speed follows → no sliding
          contactIdx: [0, 4], leftSrc: 31, offMargin: 12 },
  bg: { scale0: 0.3, settleMs: 400 },              // background giant grows from 30 % (behind the floor) to its locked size
  stage1SceneId: 'rpg036_stage1', stage1bSceneId: 'rpg036_stage1b', stage3SceneId: 'rpg036_stage3',
};
// SFX: footsteps cut from the producer's soundreality-footsteps-walking-boots-parquet-1 (1st footstep never used)
if (typeof SFX_DEFS === 'object') {
  E.stepSounds.forEach((k, i) => { if (!SFX_DEFS[k]) SFX_DEFS[k] = { path: 'chapter3/boss36/sfx_merchant_step_0' + (i + 1) + '.mp3', vol: 0.85, minGapMs: 120, maxVoices: 2 }; });
}
// Event sounds. Patch 5 H: the producer's boss sound effects — each cut to the part that fits its beat (source file, cut
// range, fades and level: assets/audio/sfx/chapter3/boss36/README.md), so no beat is stretched to fit a long file.
//   steal  = magic absorption whoosh   (peak lands as the icons leave 小V)
//   reveal = dark magic transformation reveal (TRANS-02 first burst → peaks at TRANS-03 真身揭露; faded out at TRANS-05)
//   impact = magic energy burst impact (TRANS-05 全力爆發; its tail carries TRANS-06 爆氣完成)
//   growth = cinematic giant deep rumble (background gathering + growth; faded out when the Stage-3 RPG opens)
//   dust   = stone debris falling (ceiling dust at TRANS-05 and again when the giant rises)
// charge / burst stay the existing formal 2-4 charge loop and 3-5 hydrogen blast (lowered under the reveal).
if (typeof SFX_DEFS === 'object') Object.assign(SFX_DEFS, {
  b36Steal:  { path: 'chapter3/boss36/sfx_b36_steal_whoosh.mp3', vol: 0.8, minGapMs: 500, maxVoices: 1 },
  b36Reveal: { path: 'chapter3/boss36/sfx_b36_reveal.mp3', vol: 0.75, minGapMs: 500, maxVoices: 1 },
  b36BurstImpact: { path: 'chapter3/boss36/sfx_b36_burst_impact.mp3', vol: 0.85, minGapMs: 500, maxVoices: 1 },
  b36Rumble: { path: 'chapter3/boss36/sfx_b36_giant_rumble.mp3', vol: 0.8, minGapMs: 500, maxVoices: 1 },
  b36Debris: { path: 'chapter3/boss36/sfx_b36_debris.mp3', vol: 0.6, minGapMs: 400, maxVoices: 2 },
});
E.sfx = { steal: 'b36Steal', charge: 'chargeUp', burst: 'b36H2Explosion', impact: 'b36BurstImpact', reveal: 'b36Reveal', growth: 'b36Rumble', dust: 'b36Debris' };
E.sfxVol = { burst: 0.6 };

// ── Art ───────────────────────────────────────────────────────────────────────────────────────────
const FORMS = {
  s1: { file: 'D-S2-stage1-idle-V1/stage1_merchant_idle.webp', a: [221, 711], k: H / 628 },
  s2: { file: 'D-S3-S4-V1.0/stage2_trickster_idle.webp', a: [265, 856], k: 1.35 * H / 766 },
  t1: { file: 'D-TRANS-V1.0/TRANS-01_stage1_charge.webp', a: [234.5, 842], k: H / 628 * 0.666 },
  t2: { file: 'D-TRANS-V1.0/TRANS-02_stage1_burst.webp', a: [241.5, 878], k: H / 628 * 0.744 },
  t3: { file: 'D-TRANS-V1.0/TRANS-03_stage2_reveal.webp', a: [382, 875], k: 1.35 * H / 766 * 0.99 },
  t4: { file: 'D-TRANS-V1.0/TRANS-04_stage2_charge.webp', a: [244.5, 778], k: 1.35 * H / 766 * 0.923 },
  t5: { file: 'D-TRANS-V1.0/TRANS-05_stage3_burst.webp', a: [343.5, 867], k: 1.8 * H / 767 * 1.023, hat: [224, 12], brim: 390 },
  t6: { file: 'D-TRANS-V1.0/TRANS-06_stage3_complete.webp', a: [277, 867], k: 1.8 * H / 767 * 1.017, hat: [220.5, 12], brim: 377 },
};
// Native facing of every asset, checked on the art itself (ear / eyes / nose), Patch 5-R1 R02:
//   faces RIGHT: Stage-1 Idle, TRANS-01..06, Stage-2 Idle, Stage-3 Idle, Stage-3 Walk
//   faces LEFT : Walk V1.3 (Stage-1 walk-in)
// On stage the trickster stands right of 小V and faces him (left) from the walk-in until the end of s3Hold → every
// right-facing asset shown in that span is mirrored about its sole anchor (art unchanged). Only s3Turn / s3Exit face right.
const NATIVE = { s1: 'right', t1: 'right', t2: 'right', t3: 'right', t4: 'right', t5: 'right', t6: 'right', s2: 'right', s3: 'right', w: 'left', x: 'right' };
['s1', 't1', 't2', 't3', 't4', 't5', 't6'].forEach(k => { FORMS[k].mirror = NATIVE[k] === 'right'; });
for (let i = 1; i <= 5; i++) FORMS['w' + i] = { file: 'D-WALK-V1.3/walk-0' + i + '.webp', a: [128, 398], k: H / 327 };
// Patch 5 D: Stage-3 Idle (BOSS-D-S3-S4-V1.0, faces right natively) and the Stage-3 exit walk (faces right)
FORMS.s3 = { file: 'D-S3-S4-V1.0/stage3_giant_trickster_idle.webp', a: [265, 857], k: 1.8 * H / 767 };
for (let i = 1; i <= 5; i++) FORMS['x' + i] = { file: 'D-WALK-STAGE3-V1.0/stage3-walk-0' + i + '.webp', a: [220, 494], k: 1.8 * H / 422 };
for (const [k, f] of Object.entries(FORMS)) B.loadArt('ent_' + k, 'boss36/' + f.file);
const FX = ['foot_mist', 'gather', 'vortex', 'shockwave', 'ceiling_dust', 'sheet2_burst_small', 'sheet2_burst_mid', 'sheet2_burst_big',
  'sheet2_flame_small', 'sheet2_flame_tall', 'sheet2_swirl', 'sheet2_swirl_big', 'sheet2_arc_a', 'sheet2_arc_b', 'sheet2_ring', 'sheet2_ring_big', 'sheet2_dust_rocks'];
FX.forEach(n => B.loadArt('fx_' + n, 'boss36/transform-FX-V1/' + n + '.webp'));
B.loadArt('xv_startled', 'batch-b/ART-A51-V1-A-startled.png');           // 3-5 first scarab encounter (not redrawn)
B.loadArt('rpg_merchant', 'temple_merchant_rpg_normal_v2.webp', true);           // 3-5 merchant RPG portrait (friendly)
const S3 = { A: 'stage3_rpg_A_confident_smirk', B: 'stage3_rpg_B_arrogant_laugh', C: 'stage3_rpg_C_angry_resentful', D: 'stage3_rpg_D_weak_disbelief' };
for (const [k, f] of Object.entries(S3)) B.loadArt('rpg_s3' + k, 'boss36/D-RPG-stage3-V1.0/' + f + '.webp', true);
const img = k => B.ready(k) ? B.images[k] : null;
// Patch 5-R1 R03: the line 小V's shoe soles are actually drawn on. The hero art's foot anchor (88.3 % of the image) puts
// his soles (97.6 %) ≈ 11 px below GROUND_Y (the collision floor); every Boss form is drawn from its own sole anchor,
// so it stands on this same line. Collision / GROUND_Y unchanged; the 3-5 A51 startled pose uses the same formula.
const soleY = () => GROUND_Y + (400 / 410 - HERO_FOOT_ANCHOR_Y) * player.w * HERO_DRAW_SCALE + HERO_DRAW_OFFSET_Y;
// RPG portraits: the RPG waits until every face of a scene is loaded (or failed), so keep binding them as they arrive
// (slow CDN) and report a failed download as failed — the scene then opens with its fallback instead of waiting.
function bindOne(face, artKey) {
  if (rpgImgs[face]) return;
  if (img(artKey)) { rpgImgs[face] = img(artKey); rpgImgStatus[face] = 'ok'; }
  else if (B.assetLog && B.assetLog[artKey] && B.assetLog[artKey].status === 'failed') rpgImgStatus[face] = 'error';
}
function bindPortraits() {
  if (typeof rpgImgs !== 'object') return;
  bindOne('b36_merchant', 'rpg_merchant');
  for (const k of Object.keys(S3)) bindOne('b36_s3' + k, 'rpg_s3' + k);
}
// Patch 5-R1 R01: portrait framing (960×540 layout units, the RPG box scales with --rk).
// · Stage-1 merchant = the same image as 3-5 → the same box 3-5 gives it (chapter3-temple.css: 408 × 510, bottom 14,
//   matched there to 小V's 300 × 375 portrait); that 3-5 rule only applies inside 3-5, so 3-6 repeats it for its key.
// · Stage-3 trickster = a Boss portrait, framed like the 2-4 橘子王 (RPG_BOSS_PORTRAIT: square box, top-aligned, lower
//   body cut by the screen edge behind the dialogue box), sized from his figure / head, not from the canvas.
const PORTRAIT = { merchant: { w: 408, h: 510, bottom: 14 }, stage3: { size: 660, right: -30, bottom: -15 } };
{
  const st = document.createElement('style');
  st.textContent = '#rpg-overlay .rpg-side--right[data-key="b36_merchant"]{width:calc(' + PORTRAIT.merchant.w + 'px * var(--rk));height:calc('
    + PORTRAIT.merchant.h + 'px * var(--rk));bottom:calc(' + PORTRAIT.merchant.bottom + 'px * var(--rk));}';
  document.head.appendChild(st);
  if (typeof RPG_BOSS_PORTRAIT === 'object') for (const k of ['A', 'B', 'C', 'D']) RPG_BOSS_PORTRAIT['b36_s3' + k] = Object.assign({}, PORTRAIT.stage3);
}
if (typeof RPG_SPEAKERS === 'object') {
  RPG_SPEAKERS.b36merchant = { name: '神秘攤販', side: 'right' };                 // RPG V1.1 speaker name
  RPG_SPEAKERS.b36trickster = RPG_SPEAKERS.b36trickster || { name: '詐術師', side: 'right' };
}

// ── States ────────────────────────────────────────────────────────────────────────────────────────
const SEQ = ['heroRun', 'heroStop', 'merchantWalk', 'merchantStop', 'stage1Talk', 'steal', 'stage1Talk2', 'trans01', 'trans02', 'trans03', 'trans04',
  'trans05', 'trans06', 's3Hold', 's3Turn', 's3Exit', 'bgGather', 'bgGrow', 'stage3Talk'];
Object.assign(B.STATES, {
  heroRun: { label: '小V跑進場（鎖操作）' },
  heroStop: { label: '小V停下', frames: fr(E.heroStopMs), next: 'merchantWalk' },
  merchantWalk: { label: '攤販走進場（皮鞋腳步聲）' },
  merchantStop: { label: '攤販停下', frames: fr(E.merchStopMs), next: 'stage1Talk' },
  stage1Talk: { label: '第一型態 RPG 前段（遊戲暫停）' },
  steal: { label: '奪取裝備', frames: fr(E.ms.steal), next: 'stage1Talk2' },
  stage1Talk2: { label: '第一型態 RPG 後段（遊戲暫停）' },
  trans01: { label: 'TRANS-01 低頭蓄力', frames: fr(E.ms.trans01), next: 'trans02' },
  trans02: { label: 'TRANS-02 初次爆氣', frames: fr(E.ms.trans02), next: 'trans03' },
  trans03: { label: 'TRANS-03 真身揭露', frames: fr(E.ms.trans03), next: 'trans04' },
  trans04: { label: 'TRANS-04 二次蓄力', frames: fr(E.ms.trans04), next: 'trans05' },
  trans05: { label: 'TRANS-05 全力爆發', frames: fr(E.ms.trans05), next: 'trans06' },
  trans06: { label: 'TRANS-06 爆氣完成', frames: fr(E.ms.trans06), next: 's3Hold' },
  s3Hold: { label: '第三型態停留（面向小V）', frames: fr(E.ms.s3Hold), next: 's3Turn' },
  s3Turn: { label: '第三型態轉向右方', frames: fr(E.ms.s3Turn), next: 's3Exit' },
  s3Exit: { label: '第三型態步行離開畫面' },
  bgGather: { label: '背景魔力聚集', frames: fr(E.ms.bgGather), next: 'bgGrow' },
  bgGrow: { label: '背景巨大化（正式背景 Boss 登場）', frames: fr(E.ms.bgGrow), next: 'stage3Talk' },
  stage3Talk: { label: '第三型態 RPG（遊戲暫停）' },
});
B.STATES.entry.next = 'heroRun';
SEQ.forEach(s => LOCKED.add(s));
const PRE_GROWTH = new Set(['entry', 'dormant', ...SEQ.slice(0, SEQ.indexOf('bgGrow'))]);
const STARTLED = new Set(['steal', 'stage1Talk2', ...SEQ.slice(SEQ.indexOf('trans02'), SEQ.indexOf('bgGrow') + 1)]);
const PRE_STEAL = new Set(['entry', 'dormant', ...SEQ.slice(0, SEQ.indexOf('steal') + 1)]);

const R = { voices: {}, heroX: E.heroStartX, m: null, x3: null, stolen: false, loot: [], stepVoice: null, stepN: 0, chargeOn: false, dust: [], log: [], talks: {}, sessionShown: {}, missing: {} };
const ms = () => B.boss.t * 16.667;

// Background Boss placement during the entrance (chapter3-boss36.js bossPose → B36.poseOverride)
B.poseOverride = (state, t) => {
  if (!B.active()) return null;
  if (PRE_GROWTH.has(state)) return { visible: false, growth: 0 };
  if (state === 'bgGrow') {
    // the locked background rig grows out of the gathered magic, scaled about its own sole (below the floor line)
    const e = clamp(t * 16.667 / (E.ms.bgGrow - E.bg.settleMs)), g = ease(e);
    return { visible: true, growth: 1, alpha: clamp(e * 2.5), scale: E.bg.scale0 + (1 - E.bg.scale0) * g, veil: g };
  }
  return null;
};
// Name + HP bar appear at 'ready'
// Patch 5 A02: name + HP bar appear a moment into 'ready', after 小V has taken the umbrella out
B.hudHidden = () => B.active() && LOCKED.has(B.boss.state) && !(B.boss.state === 'ready' && B.boss.t >= fr(P.intro.readyHudMs));

// ── Sounds ────────────────────────────────────────────────────────────────────────────────────────
function sfx(name, opts) {
  const key = E.sfx[name];
  IN.anim.emit('sfx:' + name);
  if (!key) { R.missing[name] = (R.missing[name] || 0) + 1; return null; }
  if (!opts && E.sfxVol[name]) opts = { vol: E.sfxVol[name] };
  try { return sfxPlay(key, opts); } catch (e) { return null; }
}
// the long event sounds are faded out where their beat ends (and when the game pauses / an RPG opens / the tab hides)
function hold(name, v) { stopLong(name, 120); R.voices[name] = v; }
function stopLong(name, fade) { const v = R.voices[name]; if (v) { try { sfxStopVoice(v, fade); } catch (e) {} R.voices[name] = null; } }
const stopAllLong = fade => Object.keys(R.voices).forEach(n => stopLong(n, fade));
function charge(on) {
  if (R.chargeOn === on) return;
  R.chargeOn = on;
  try { sfxLoop(E.sfx.charge, on); } catch (e) {}
}
function stopStep() { if (R.stepVoice) { try { sfxStopVoice(R.stepVoice, 60); } catch (e) {} R.stepVoice = null; } }
function footfall(m = R.m, who = 'stage1') {
  const k = E.stepSounds[R.stepN++ % E.stepSounds.length], off = m.x > CANVAS_W + 30;
  R.stepVoice = (() => { try { return sfxPlay(k, { vol: off ? E.stepVolOff : 1 }); } catch (e) { return null; } })();
  m.footfalls = (m.footfalls || 0) + 1;
  R.log.push({ ev: 'footfall', who, frame: frameCount, x: Math.round(m.x), idx: m.idx, key: k }); if (R.log.length > 60) R.log.shift();
  IN.anim.emit('footfall', { x: m.x, who });
}
function preloadSounds() { try { [...E.stepSounds, ...Object.values(E.sfx)].forEach(k => k && sfxLoad(k)); } catch (e) {} }

// ── RPG V1.1 (producer-approved lines, used verbatim; no placeholder pages) ─────────────────────────────
// Faces: 小V uses the existing formal expressions; the Stage-1 merchant has one approved portrait (the 3-5 friendly
// merchant) — it stands in for 親切微笑 / 神秘微笑 / 邪笑 (closest approved art, nothing new drawn). Stage 3 uses
// BOSS-D-RPG-stage3-V1.0 (A = 自信邪笑, B = 狂妄大笑).
const M = text => ({ sp: 'b36merchant', face: 'b36_merchant', text });
const V = (face, text) => ({ sp: 'balloonv', face, text });
const T = (k, text) => ({ sp: 'b36trickster', face: 'b36_s3' + k, text });
const SCRIPT = Object.freeze({
  rpg036_stage1: [
    M('哎呀呀！我們又見面了。'),                                              // 親切微笑
    V('balloonv_surprised', '是你！你怎麼會在這裡？'),                        // 驚訝
    M('真了不起，竟然能一路闖過那些機關，來到神殿深處。'),                     // 親切微笑
    V('balloonv_confused', '你到底是誰？為什麼對這座神殿這麼熟悉？'),          // 疑惑
    M('呵呵……既然你都走到這裡了，也沒有繼續隱瞞的必要了。'),                  // 神秘微笑
    M('不過，在那之前……你的那些裝備，就先交給我保管吧！'),
  ],
  // (RPG closes → the equipment steal)
  rpg036_stage1b: [
    V('balloonv_panic', '咦？！我的裝備！你做了什麼？！'),                    // 驚慌
    M('哈哈哈！沒有了那些裝備，你還能做些什麼呢？'),                          // 邪笑
    M('至於那把可笑的氣球雨傘……就留給你吧！'),
    V('balloonv_angry', '可惡！快把我的裝備還給我！'),                        // 生氣
    M('想拿回去？那就憑你的本事吧！'),                                        // 邪笑
    M('現在，就讓你見識一下我真正的力量！'),
  ],
  // (RPG closes → the two transformations)
  rpg036_stage3: [
    T('B', '哈哈哈哈！看見了嗎？這才是我真正的力量！'),                       // RPG-B 狂妄大笑
    V('balloonv_surprised', '好……好大！'),                                    // 驚訝
    T('A', '怎麼樣？現在的你，只剩下一把氣球雨傘了！'),                       // RPG-A 自信邪笑
    T('A', '難不成，你還想用那把雨傘打敗我？'),
    T('B', '哈哈哈哈！真是不自量力！'),                                       // RPG-B 狂妄大笑
    V('balloonv_heroic', '別小看我的氣球雨傘！'),                             // 堅定
    V('balloonv_heroic', '就算沒有其他裝備，我也一定會找到打敗你的方法！'),
  ],
});
const TITLES = { rpg036_stage1: '3-6 神秘攤販', rpg036_stage1b: '3-6 神秘攤販', rpg036_stage3: '3-6 詐術師' };
{
  const build = window.rpgBuildScene;
  window.rpgBuildScene = function (id) {
    if (!B.active() || !SCRIPT[id]) return build.apply(this, arguments);
    bindPortraits();
    // the 2-4 Boss-entrance rule: 'first' display mode once per player, full mode once per page session, off = skipped
    return { id, title: TITLES[id], policy: 'bossIntro', saveHistory: true, left: null, right: null, pages: SCRIPT[id].slice(id==='rpg036_stage1'&&!c2Flow().temple?.vendorMet&&!c2Flow().metTempleVendor?2:0).map(x => Object.assign({}, x)) };
  };
}
function startTalk(id, state) {
  const t = R.talks[id] = { requested: false, shown: false, skipped: null };
  t.requested = !!(typeof rpgRequest === 'function' && rpgRequest(id, () => B.boss.state === state));
  if (!t.requested) {
    const off = typeof rpgGetMode === 'function' && rpgGetMode() === 'off';
    t.skipped = off ? 'mode-off' : R.sessionShown[id] ? 'already-shown-this-session' : 'already-seen';
  }
  return !t.skipped;
}
function talkStep(id, state, next, t) {
  const tk = R.talks[id];
  const shown = typeof rpgAttempt === 'object' && rpgAttempt.shown.has(id), queued = typeof rpgAttempt === 'object' && rpgAttempt.queued.has(id);
  if (shown && !rpgActive) { tk.shown = true; R.sessionShown[id] = true; IN.anim.emit('talkEnd', { id }); B.setState(next); }
  else if (!queued && !rpgActive && t > 2) { tk.skipped = tk.skipped || 'not-opened'; IN.anim.emit('talkSkipped', { id, reason: tk.skipped }); B.setState(next); }
}

// ── Flow ──────────────────────────────────────────────────────────────────────────────────────────
B.hooks.state.push(next => {
  if (!B.active()) return;
  if (next === 'entry') { B.core.S.balloons.length = 0; B.core.S.drops.length = 0; R.heroX = E.heroStartX; R.m = null; R.x3 = null; R.stolen = false; R.loot = []; lootList().forEach(k => { try { weaponHudImg(k); } catch (e) {} }); R.dust.length = 0; R.stepN = 0; stopStep(); charge(false); preloadSounds(); bindPortraits(); }
  if (next === 'entry') {
    // An actual retry, or a return via home after seeing the complete reveal.
    const replay = IN.R.mode === 'retry' || !!R.sessionShown[E.stage3SceneId] ||
      (typeof rpgIsSeen === 'function' && rpgIsSeen(E.stage3SceneId) && rpgGetMode() !== 'full');
    B.STATES.entry.next = replay ? 'bgGather' : 'heroRun';
    B.STATES.bgGrow.next = replay ? 'ready' : 'stage3Talk';
    if (replay) {
      R.stolen = true;
      R.heroX = player.x = E.heroStopX;
      player.vx = 0;
      player.facingRight = true;
    }
  }
  if (next !== 'merchantWalk' && next !== 's3Exit') stopStep();
  if (!['trans01', 'trans04'].includes(next)) charge(false);
  if (next === 'stage1Talk2') stopLong('steal', 250);
  if (next === 'stage3Talk' || next === 'idle' || next === 'entry' || next === 'dormant') stopAllLong(400);
  IN.anim.emit('enter:' + next);
  switch (next) {
    case 'heroRun': player.facingRight = true; break;
    case 'merchantWalk': R.m = { x: E.merchStartX, idx: 0, acc: 0, footfalls: 0 }; footfall(); break;
    case 'stage1Talk': if (!startTalk(E.stage1SceneId, 'stage1Talk')) { IN.anim.emit('talkSkipped', { id: E.stage1SceneId, reason: R.talks[E.stage1SceneId].skipped }); B.setState('steal'); } break;
    case 'stage1Talk2': if (!startTalk(E.stage1bSceneId, 'stage1Talk2')) { IN.anim.emit('talkSkipped', { id: E.stage1bSceneId, reason: R.talks[E.stage1bSceneId].skipped }); B.setState('trans01'); } break;
    case 'steal': R.loot = lootList().map((k, i) => ({ k, i })); hold('steal', sfx('steal')); shake(2, 700); IN.anim.emit('stealStart', { items: R.loot.map(l => l.k) }); break;
    case 'trans01': charge(true); shake(2, 900); break;
    case 'trans02': sfx('burst'); hold('reveal', sfx('reveal')); shake(5, 380); flash(0.45, 200); break;
    case 'trans03': flash(0.25, 160); break;
    case 'trans04': charge(true); shake(2, 900); break;
    case 'trans05': stopLong('reveal', 300); sfx('impact'); shake(9, 850); flash(0.65, 260); sfx('dust'); break;
    case 'trans06': shake(5, 320); break;
    case 's3Exit': R.x3 = { x: E.merchStopX, idx: 0, acc: 0, footfalls: 0 }; footfall(R.x3, 'stage3'); break;
    case 'bgGather': R.x3 && (R.x3.offAt = frameCount); hold('growth', sfx('growth')); shake(2, E.ms.bgGather); break;
    case 'bgGrow': sfx('dust'); shake(7, E.ms.bgGrow - E.bg.settleMs); flash(0.35, 240); break;
    case 'stage3Talk': if (!startTalk(E.stage3SceneId, 'stage3Talk')) { IN.anim.emit('talkSkipped', { id: E.stage3SceneId, reason: R.talks[E.stage3SceneId].skipped }); B.setState('spirit'); } break;
  }
});
function shake(power, msDur) { C.shakePower = Math.max(C.shakePower || 0, power); C.shakeMs = Math.max(C.shakeMs || 0, msDur); }
let flashFx = null;
function flash(a, msDur) { flashFx = { a, ms: msDur, t0: performance.now() }; }

const walkK = () => FORMS.w1.k, walkPxPerFrame = () => E.stepSrcPx / 4 * walkK() / (E.walkMs / 16.667);
const exitPxPerFrame = () => E.exit.stepSrcPx / 4 * FORMS.x1.k / (E.exit.walkMs / 16.667);
const exitLeftPx = () => (FORMS.x1.a[0] - E.exit.leftSrc) * FORMS.x1.k;     // cape / back edge of the widest frame
B.hooks.boss.push((state, t) => {
  if (!B.active()) return;
  if (state === 'merchantWalk' && R.m) {
    const m = R.m;
    m.x -= walkPxPerFrame();
    m.acc += 16.667;
    if (m.acc >= E.walkMs) {
      m.acc -= E.walkMs; m.idx = (m.idx + 1) % E.walkSeq.length;
      if (E.contactIdx.includes(m.idx)) {
        // stop on a footfall once the next step would pass the staging point
        if (m.x - walkPxPerFrame() * 4 * (E.walkMs / 16.667) < E.merchStopX) { footfall(); m.stopped = true; B.setState('merchantStop'); return; }
        footfall();
      }
    }
  }
  if (state === 's3Exit' && R.x3) {
    // walks right with the planted foot fixed on the floor; leaves only when the whole body and cape are off-screen
    const m = R.x3;
    m.x += exitPxPerFrame();
    m.acc += 16.667;
    if (m.acc >= E.exit.walkMs) {
      m.acc -= E.exit.walkMs; m.idx = (m.idx + 1) % E.walkSeq.length;
      if (E.exit.contactIdx.includes(m.idx) && m.x - exitLeftPx() - cameraX < CANVAS_W) footfall(m, 'stage3');
    }
    if (m.x - exitLeftPx() - cameraX > CANVAS_W + E.exit.offMargin) { m.done = true; B.setState('bgGather'); return; }
  }
  if (state === 'steal' && !R.stolen && t * 16.667 >= STEAL.hudSwapMs) { R.stolen = true; IN.anim.emit('equipmentTaken', { items: R.loot.map(l => l.k) }); }
  if (state === 'stage1Talk') talkStep(E.stage1SceneId, 'stage1Talk', 'steal', t);
  if (state === 'stage1Talk2') talkStep(E.stage1bSceneId, 'stage1Talk2', 'trans01', t);
  if (state === 'stage3Talk') talkStep(E.stage3SceneId, 'stage3Talk', 'spirit', t);
  if (state === 'bgGrow' && t * 16.667 < E.ms.bgGrow - E.bg.settleMs && C.shakeMs < 100) shake(5, 200);
  if (['trans05', 'trans06', 'bgGather', 'bgGrow'].includes(state) && t % (state === 'bgGrow' ? 5 : 9) === 0) R.dust.push({ x: 40 + Math.random() * (CANVAS_W - 80), y: -20, age: 0, s: 0.45 + Math.random() * 0.35, rock: Math.random() < 0.35 });
});
// 小V: scripted run-in (the normal run art), facing right the whole time; no extra turn
B.hooks.step.push(() => {
  if (!B.active()) return;
  bindPortraits();
  const s = B.boss.state;
  if (s === 'entry') { player.x = R.heroX; player.vx = 0; player.facingRight = true; }
  else if (s === 'heroRun') {
    R.heroX += E.heroRunPx; player.x = R.heroX; player.vx = E.heroRunPx; player.facingRight = true;
    if (R.heroX >= E.heroStopX) { player.x = E.heroStopX; B.setState('heroStop'); }
  } else if (LOCKED.has(s)) player.facingRight = true;
  R.dust.forEach(d => { d.age++; d.y += 1.6 + d.age * 0.05; }); R.dust = R.dust.filter(d => d.age < 90);
  if (['trans01', 'trans04'].includes(s)) charge(gameState === 'playing');
});
// pause / RPG / tab hidden / leaving: the footsteps and the charge loop stop
B.hooks.overlay.push(() => {
  if (gameState !== 'playing' || (typeof rpgActive !== 'undefined' && rpgActive) || document.hidden) { stopStep(); charge(false); stopAllLong(150); }
});
B.hooks.reset.push(() => { stopStep(); charge(false); stopAllLong(0); R.dust.length = 0; R.m = null; R.x3 = null; preloadSounds(); bindPortraits(); });

// ── Patch 5 C: the equipment steal ────────────────────────────────────────────────────────────────
// Presentation only. The Boss-fight equipment limits are the existing ones (chapter3-boss36-core.js: sword, hammer,
// shield, winged boots and the invincible star are stashed — never deleted — for 3-6 and given back on leaving); this
// makes the story show it: the icons of what 小V actually carries fly from 小V to the trickster, and the HUD weapon card
// shows his weapon until that moment, then the umbrella card (the umbrella is deliberately left to him).
const STEAL = { castMs: 700, gatherMs: [350, 950], flyStartMs: 950, flyMs: 850, staggerMs: 120, hudSwapMs: 950, iconPx: 46 };
function lootList() {
  const L = [];
  try {
    if (equippedSword && equippedSword.id) L.push('basicSword');
    if (equippedHammer && equippedHammer.id) L.push('basicHammer');
    const inv = typeof v395Inv === 'function' ? v395Inv() : null;
    if (inv && inv.equip.shield) L.push('vShield');
    if (inv && inv.equip.boots) L.push('wingedBoots');
    if (inv && (inv.items || {}).invincibleStar > 0) L.push('invincibleStar');
  } catch (e) {}
  if (!L.length) L.push('basicSword', 'basicHammer');   // nothing carried (e.g. a fresh QA save): the chapter's own weapons
  return L;
}
const stolenNow = () => !B.finale?.returned && (R.stolen || !PRE_STEAL.has(B.boss.state));
// HUD: until the steal, the card shows the weapon 小V brought (the existing card, its own art and durability)
{
  const orig = window.drawWeaponDogHud;
  if (typeof orig === 'function') window.drawWeaponDogHud = function (pad, equipment) {
    if (B.active() && !equipment && !stolenNow()) {
      const st = B.core.S.stash, hammerFirst = st && st.slot === 'hammer';
      const pick = [hammerFirst ? 'hammer' : 'sword', hammerFirst ? 'sword' : 'hammer'].find(k => (k === 'hammer' ? equippedHammer : equippedSword).id);
      if (pick) {
        const it = pick === 'hammer' ? equippedHammer : equippedSword;
        return orig.call(this, pad, { id: pick, name: pick === 'hammer' ? '氣球槌' : '氣球劍', image: weaponHudImg(pick === 'hammer' ? 'basicHammer' : 'basicSword') || undefined,
          quantity: it.currentDur + '/' + it.maxDur, currentDur: it.currentDur, maxDur: it.maxDur });
      }
    }
    return orig.apply(this, arguments);
  };
}
function stealIcons(cx) {
  if (B.boss.state !== 'steal' || !R.loot.length) return;
  const t = ms(), from = { x: player.x - cx + player.w / 2, y: player.y + player.h * 0.35 }, to = { x: E.merchStopX - cx - 26, y: soleY() - H * 0.62 };
  for (const l of R.loot) {
    const k = (t - STEAL.flyStartMs - l.i * STEAL.staggerMs) / STEAL.flyMs;
    if (k < 0 || k > 1) continue;
    const e = ease(k), mx = (from.x + to.x) / 2, my = Math.min(from.y, to.y) - 150 - l.i * 14;
    const P = u => ({ x: (1 - u) * (1 - u) * from.x + 2 * (1 - u) * u * mx + u * u * to.x, y: (1 - u) * (1 - u) * from.y + 2 * (1 - u) * u * my + u * u * to.y });
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (let j = 1; j <= 6; j++) {                                   // purple magic trail
      const q = P(Math.max(0, e - j * 0.035)), r = 14 - j * 1.6;
      const g = ctx.createRadialGradient(q.x, q.y, 0, q.x, q.y, r * 1.8);
      g.addColorStop(0, 'rgba(200,120,255,' + (0.5 * (1 - j / 7)).toFixed(3) + ')'); g.addColorStop(1, 'rgba(120,40,220,0)');
      ctx.fillStyle = g; ctx.fillRect(q.x - r * 2, q.y - r * 2, r * 4, r * 4);
    }
    ctx.restore();
    const q = P(e), im = (() => { try { return weaponHudImg(l.k); } catch (err) { return null; } })();
    const sz = STEAL.iconPx * Math.min(1, 0.4 + k * 6) * (1 - 0.5 * ease((k - 0.6) / 0.4));
    ctx.save(); ctx.globalAlpha *= 1 - clamp((k - 0.82) / 0.18);
    ctx.shadowColor = 'rgba(190,110,255,0.95)'; ctx.shadowBlur = 14;
    if (im) ctx.drawImage(im, q.x - sz / 2, q.y - sz / 2, sz, sz * (im.height || im.naturalHeight) / (im.width || im.naturalWidth));
    ctx.restore();
  }
}
function stealMagic(cx) {
  if (B.boss.state !== 'steal') return;
  const t = ms(), d = t / E.ms.steal, x = E.merchStopX - cx, cy = soleY() - H * 0.55;
  // the trickster casts: purple swirl / vortex at his hand, then it closes once the loot is in
  const on = clamp(t / 250) * (1 - clamp((t - 2100) / 500));
  fx('sheet2_swirl', x - 18, cy, H * 1.5, { alpha: 0.65 * on, add: true, rot: t / 260 });
  fx('vortex', x - 26, soleY() - H * 0.62, H * 0.9 * (0.6 + 0.4 * on), { alpha: 0.8 * on, add: true, rot: -t / 140 });
  fx('foot_mist', x, soleY() + 4, H * 2, { ay: 1, alpha: 0.5 * on });
  // the magic wraps around 小V before the equipment is pulled away
  const g0 = STEAL.gatherMs[0], g1 = STEAL.gatherMs[1];
  if (t > g0 && t < g1 + 250) {
    const k = clamp((t - g0) / (g1 - g0)), px = player.x - cx + player.w / 2, py = player.y + player.h * 0.45;
    fx('gather', px, py, H * (2.4 - 1.4 * ease(k)), { alpha: 0.8 * (1 - clamp((t - g1) / 250)), add: true, rot: t / 300 });
  }
}

// ── Drawing ───────────────────────────────────────────────────────────────────────────────────────
function drawForm(key, x, sole, k, alpha) {
  const f = FORMS[key], im = img('ent_' + key);
  if (!im) return false;
  ctx.save(); if (alpha != null) ctx.globalAlpha *= alpha;
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
  ctx.translate(x, sole); if (f.mirror) ctx.scale(-1, 1);
  ctx.drawImage(im, -f.a[0] * k, -f.a[1] * k, im.naturalWidth * k, im.naturalHeight * k);
  ctx.restore(); return true;
}
function fx(name, x, y, w, opts = {}) {
  const im = img('fx_' + name); if (!im) return;
  const h = w * im.naturalHeight / im.naturalWidth, ax = opts.ax ?? 0.5, ay = opts.ay ?? 0.5;
  ctx.save();
  ctx.globalAlpha *= opts.alpha ?? 1;
  if (opts.add) ctx.globalCompositeOperation = 'lighter';
  ctx.translate(x, y); if (opts.rot) ctx.rotate(opts.rot); if (opts.sy) ctx.scale(1, opts.sy);
  ctx.drawImage(im, -w * ax, -h * ay, w, h);
  ctx.restore();
}
const formOf = s => ({ merchantStop: 's1', stage1Talk: 's1', steal: 's1', stage1Talk2: 's1', trans01: 't1', trans02: 't2', trans03: 't3', trans04: 't4', trans05: 't5',
  trans06: 't6', s3Hold: 's3', s3Turn: 's3' })[s];
const worldH = s => ({ s1: 1, t1: 1, t2: 1, s2: 1.35, t3: 1.35, t4: 1.35, t5: 1.8, t6: 1.8, s3: 1.8 })[formOf(s)] * H;
// foreground plane (same plane as 小V): walk, stage-1, TRANS-01..05 with their FX
B.hooks.front.push(cx => {
  if (!B.active()) return;
  const s = B.boss.state, t = ms(), x = E.merchStopX - cx, y = soleY();
  if (s === 'merchantWalk' && R.m) { drawForm('w' + E.walkSeq[R.m.idx], R.m.x - cx, y, FORMS.w1.k); return; }
  if (s === 's3Exit' && R.x3) { drawForm('x' + E.walkSeq[R.x3.idx], R.x3.x - cx, y, FORMS.x1.k); return; }
  const form = formOf(s); if (!form) return;
  const hC = worldH(s), cy = y - hC * 0.55, d = B.STATES[s].frames ? t / (B.STATES[s].frames * 16.667) : 0;
  const trans = /^trans/.test(s), n = trans ? +s.slice(5) : 0, fo = n === 6 ? 1 - ease(d) : 1;   // TRANS-06: the aura dies down
  // behind the character: foot mist, purple flames, magic airflow, gathering energy
  if (trans) {
    fx('foot_mist', x, y + 4, hC * (n >= 5 ? 2.6 : 2.0), { ay: 1, alpha: (n === 1 ? ease(d * 2) : 1) * (0.7 + 0.25 * Math.sin(t / 140)) });
    if (n === 1) fx('sheet2_flame_small', x, y + 6, hC * (0.8 + 0.4 * ease(d)), { ay: 1, alpha: 0.55 * ease(d * 1.5), add: true });
    if (n >= 3) fx('sheet2_flame_tall', x, y + 8, hC * (n >= 5 ? 1.5 : 1.15), { ay: 1, alpha: (0.6 + 0.2 * Math.sin(t / 90)) * fo, add: true });
    if (n >= 3) fx(n >= 4 ? 'sheet2_swirl_big' : 'sheet2_swirl', x, cy, hC * (n >= 4 ? 1.8 : 1.5), { alpha: 0.55 * fo, add: true, rot: Math.sin(t / 400) * 0.15 });
    if (n === 1 || n === 4) fx('gather', x, cy, hC * (3.2 - 2.0 * ease(d)), { alpha: 0.85 * ease(d * 2), add: true, rot: t / 600 });
    if (n === 2 && t < 600) fx('sheet2_burst_mid', x, cy, hC * (0.9 + 1.1 * ease(t / 450)), { alpha: 1 - clamp((t - 250) / 350), add: true });
    if (n === 5 && t < 800) fx('sheet2_burst_big', x, cy, hC * (1.4 + 1.2 * ease(t / 500)), { alpha: 1 - clamp((t - 350) / 450), add: true });
  }
  if (s === 'steal') stealMagic(cx);
  if (s === 's3Hold') fx('foot_mist', x, y + 4, hC * 2.2, { ay: 1, alpha: 0.5 * (1 - ease(d)) });
  // the character (stage-1 Idle / key pose) — charge poses keep their own lowered height. Stage-3 Idle faces 小V
  // (mirrored) while it pauses, then turns right (native) before walking out.
  if (form === 's3') { FORMS.s3.mirror = s === 's3Hold'; }
  drawForm(form, x, y, FORMS[form].k);
  // in front: rings / shockwave, arcs, the vortex veil that covers each form swap
  if (trans) {
    if ((n === 2 || n === 5) && t < 650) fx('shockwave', x, cy, hC * (0.6 + (n === 5 ? 3.2 : 2.2) * ease(t / 650)), { alpha: 0.9 * (1 - clamp(t / 650)), add: true });
    if (n === 5 && t < 700) fx('sheet2_ring_big', x, y, hC * (1.2 + 1.6 * ease(t / 700)), { ay: 0.6, alpha: 1 - clamp(t / 700), add: true });
    if (n === 2 && t < 500) fx('sheet2_ring', x, y, hC * (0.9 + 1.2 * ease(t / 500)), { ay: 0.6, alpha: 1 - clamp(t / 500), add: true });
    if (n === 6 && t < 500) fx('sheet2_ring_big', x, y, hC * (1.0 + 1.2 * ease(t / 500)), { ay: 0.6, alpha: 0.8 * (1 - clamp(t / 500)), add: true });
    if (n >= 4 && n < 6 && Math.floor(t / 90) % 2 === 0) {
      const a = (Math.floor(t / 90) * 2.399) % (Math.PI * 2), r = hC * 0.42;
      fx(Math.floor(t / 90) % 4 < 2 ? 'sheet2_arc_a' : 'sheet2_arc_b', x + Math.cos(a) * r, cy + Math.sin(a) * r * 0.8, hC * 0.45, { alpha: 0.9, add: true, rot: a });
    }
    if ((n === 3 || n === 5) && t < 450) fx('vortex', x, cy, hC * 2.3, { alpha: 1 - clamp(t / 450), add: true, rot: t / 120 });
  }
});
// background: magic gathers where the giant will stand, then the locked background rig grows out of it
// (scale handled by chapter3-boss36.js drawBoss → pose.scale; this draws the FX behind / around it, behind the floor)
B.hooks.back.push(pose => {
  if (!B.active()) return;
  const s = B.boss.state, t = ms(), gx = B.ARENA.boss.giant.x, gy = 300;
  if (s === 'bgGather') {
    const e = ease(t / E.ms.bgGather);
    fx('gather', gx, gy, 760 - 380 * e, { alpha: 0.75 * clamp(t / 300), add: true, rot: t / 500 });
    fx('sheet2_swirl_big', gx, gy + 40, 260 + 200 * e, { alpha: 0.5 * e, add: true, rot: -t / 420 });
    const g = ctx.createRadialGradient(gx, gy, 0, gx, gy, 300);
    g.addColorStop(0, 'rgba(170,80,255,' + (0.32 * e).toFixed(3) + ')'); g.addColorStop(1, 'rgba(120,40,220,0)');
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = g; ctx.fillRect(gx - 300, gy - 300, 600, 600); ctx.restore();
  }
  if (s === 'bgGrow') {
    const grow = E.ms.bgGrow - E.bg.settleMs, e = ease(t / grow);
    if (t < 600) fx('sheet2_burst_big', gx, gy, 520 * (0.7 + 0.6 * ease(t / 450)), { alpha: 0.75 * (1 - clamp(t / 600)), add: true });
    fx('sheet2_swirl_big', gx, gy + 40, 460 + 260 * e, { alpha: 0.45 * (1 - e * 0.7), add: true, rot: t / 500 });
    fx('foot_mist', gx, GROUND_Y + 6, 900, { ay: 1, alpha: 0.55 * (1 - clamp((t - grow) / E.bg.settleMs)) });
  }
});
// 小V's surprise: the 3-5 first-scarab-encounter pose (ART-A51 A startled, same anchor / scale rule as 3-5)
{
  const dp = window.drawPlayer;
  window.drawPlayer = function (cx) {
    if (B.active() && STARTLED.has(B.boss.state) && img('xv_startled')) {
      try { for (const t of B.core.turrets()) B.core.drawBarrel(t, cx); } catch (e) {}   // idle guns behind 小V (as the scene layer does)
      const im = img('xv_startled'), k = player.w * HERO_DRAW_SCALE / 300;
      const sole = (400 / 410 - HERO_FOOT_ANCHOR_Y) * player.w * HERO_DRAW_SCALE + HERO_DRAW_OFFSET_Y;
      ctx.save(); ctx.translate(player.x - cx + player.w / 2, player.y + player.h + sole); if (!player.facingRight) ctx.scale(-1, 1);
      ctx.drawImage(im, -128 * k, -310 * k, im.naturalWidth * k, im.naturalHeight * k); ctx.restore();
      return;
    }
    return dp.apply(this, arguments);
  };
}
// ceiling dust and small stones (world, above the characters), screen flash (over the world, under the HUD)
B.hooks.frontTop.push(Object.assign(cx => {
  if (!B.active() || !R.dust.length) return;
  for (const d of R.dust) fx(d.rock ? 'sheet2_dust_rocks' : 'ceiling_dust', d.x - cx, d.y, (d.rock ? 70 : 90) * d.s, { ay: 0, alpha: (1 - d.age / 90) * 0.9 });
}, { z: 5 }));
B.hooks.frontTop.push(Object.assign(cx => { if (B.active()) stealIcons(cx); }, { z: 6 }));
B.hooks.frontTop.sort((a, b) => (a.z || 0) - (b.z || 0));
B.hooks.overlay.push(() => {
  if (!flashFx) return;
  const k = (performance.now() - flashFx.t0) / flashFx.ms;
  if (k >= 1 || gameState !== 'playing') { flashFx = null; return; }
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = 'rgba(200,140,255,' + (flashFx.a * (1 - k)).toFixed(3) + ')'; ctx.fillRect(0, 0, CANVAS_W, CANVAS_H); ctx.restore();
});

// ── Debug ─────────────────────────────────────────────────────────────────────────────────────────
B.hooks.debug.push(() => ({ entrance: {
  heroX: Math.round(R.heroX), merchant: R.m ? { x: Math.round(R.m.x), frame: E.walkSeq[R.m.idx], footfalls: R.m.footfalls, stopped: !!R.m.stopped } : null,
  stolen: stolenNow(), loot: R.loot.map(l => l.k),
  exit: R.x3 ? { x: Math.round(R.x3.x), frame: E.walkSeq[R.x3.idx], footfalls: R.x3.footfalls, done: !!R.x3.done, leftEdge: Math.round(R.x3.x - exitLeftPx() - cameraX) } : null,
  talks: JSON.parse(JSON.stringify(R.talks)), sessionShown: Object.assign({}, R.sessionShown), sfxMissing: Object.assign({}, R.missing),
  charge: R.chargeOn, longVoices: Object.keys(R.voices).filter(n => R.voices[n]), sfxKeys: Object.assign({}, E.sfx), stepVoice: !!(R.stepVoice && !R.stepVoice.ended), footfallLog: R.log.slice(-20),
  art: Object.keys(FORMS).filter(k => !img('ent_' + k)).concat(FX.filter(n => !img('fx_' + n)).map(n => 'fx_' + n)),
} }));
B.entrance = { sfx, E, R, FORMS, SEQ, STARTLED, NATIVE, walkPxPerFrame, exitPxPerFrame, exitLeftPx, drawForm, soleY, PORTRAIT };
})();
