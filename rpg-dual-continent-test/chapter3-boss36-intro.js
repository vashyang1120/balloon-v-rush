// Chapter 3-6 — B04-A Boss entrance (presentation flow and state control).
// Loaded after chapter3-boss36.js / -combat.js / -core.js; does nothing outside the 3-6 QA entry.
// Spec: docs/development/chapter3-boss36/DESIGN.md §B04. Lines of dialogue are NOT written here: the PM supplies them
// (window.B36_INTRO_SCRIPT); until then a clearly labelled QA slot stands in for the conversation.
(() => {
'use strict';
const B = window.B36;
if (!B || !B.combat || !B.core) return;
const P = window.B36_PARAMS;
const fr = ms => Math.max(1, Math.round(ms / 16.667));

Object.assign(P, {
  intro: {
    entryMs: 600,              // arena fade-in, controls locked
    readyMs: 900,              // "詐術師 登場！" banner after growing; controls come back when it ends
    retry: 'full',             // retry after a defeat: 'full' = the 2-4 橘子王 formal rule (B05: the only player rule);
                               // 'short' exists for QA only (QA panel), never offered to players
    dialogueAfter: 'intro',    // where the conversation slot sits: after the normal-size entrance, before growing
    sceneId: 'rpg036_trickster_intro',
    spiritSceneId: 'rpg036_spirit_tip',
    // A01 (PM provisional lines for the producer's playtest — no hydrogen / helium answer)
    spiritLines: [
      '注意他武器的預警線！鎖定之後，就趕快離開攻擊範圍！',
      '試著利用氣球、風口和上方的火砲台，找出反擊的機會吧！',
    ],
    cues: {                    // SFX key per presentation cue; null = no 3-6 sound delivered yet (logged as missing)
      arenaEnter: null, introStart: null, growStart: null, growMid: null, battleReady: null, battleStart: null,
    },
  },
});
const I = P.intro;

// ── New states (the B01 machine keeps dormant → intro → grow → idle; B04 adds the beats around it) ──
Object.assign(B.STATES, {
  entry: { label: '進入競技場（鎖操作）', frames: fr(I.entryMs), next: 'dormant' },
  talk:  { label: '登場對話（遊戲暫停）' },
  spirit: { label: '星靈提示（遊戲暫停）' },
  ready: { label: '戰鬥準備（橫幅）', frames: fr(I.readyMs), next: 'idle' },
});
B.STATES.intro.next = 'talk';
B.STATES.grow.next = 'spirit';                                    // A01: 星靈 after the growth, before the fight
const LOCKED = new Set(['entry', 'intro', 'talk', 'grow', 'spirit', 'ready']);

// ── Run state ─────────────────────────────────────────────────────────────────────────────────────
const R = {
  attempt: 0,                 // 1 = first entry of this page session, 2+ = retry after a defeat / manual retry
  mode: 'first',              // 'first' | 'retry' | 'qa'
  talk: null,                 // { requested, shown, skippedReason }
  sessionTalkShown: false,
  events: [],                 // animation / presentation event log (newest last)
  cuesMissing: {},
  pendingFirst: false,
};

// ── Animation / presentation event bus (decoupled from hit logic: renderers listen, combat never waits) ──
const listeners = {};
const anim = {
  on(name, fn) { (listeners[name] = listeners[name] || []).push(fn); },
  emit(name, data) {
    const ev = { name, state: B.boss.state, frame: typeof frameCount === 'number' ? frameCount : 0, attempt: R.attempt, data: data || null };
    R.events.push(ev); if (R.events.length > 80) R.events.shift();
    for (const fn of listeners[name] || []) { try { fn(ev); } catch (e) { console.warn('[3-6] anim ' + name, e); } }
    for (const fn of listeners['*'] || []) { try { fn(ev); } catch (e) {} }
  },
};
function cue(name) {
  anim.emit('cue:' + name);
  const key = I.cues[name];
  if (!key) { R.cuesMissing[name] = (R.cuesMissing[name] || 0) + 1; return false; }
  try { return sfxPlay(key); } catch (e) { return false; }
}

// ── Input lock ────────────────────────────────────────────────────────────────────────────────────
const inputLocked = () => B.active() && LOCKED.has(B.boss.state);
B.inputLocked = inputLocked;
const origInp = window.inp;
if (typeof origInp === 'function') {
  window.inp = function (action) { if (inputLocked()) return false; return origInp.apply(this, arguments); };
}

// ── Dialogue slot ─────────────────────────────────────────────────────────────────────────────────
const script = () => (Array.isArray(window.B36_INTRO_SCRIPT) && window.B36_INTRO_SCRIPT.length ? window.B36_INTRO_SCRIPT : null);
if (typeof RPG_SPEAKERS === 'object' && !RPG_SPEAKERS.b36qa) RPG_SPEAKERS.b36qa = { name: '【QA 預留】3-6 登場對話', side: 'right' };
const origBuild = window.rpgBuildScene;
window.rpgBuildScene = function (id) {
  if (id === I.spiritSceneId && B.active()) {
    // existing formal 星靈 portrait / speaker / dialogue box / sounds; same display rule as the 2-4 Boss entrance
    return { id, title: '3-6 星靈提示', policy: 'bossIntro', saveHistory: false, left: null, right: 'star_spirit_normal',
      pages: I.spiritLines.map(text => ({ sp: 'spirit', face: 'star_spirit_normal', text })) };
  }
  if (id !== I.sceneId || !B.active()) return origBuild.apply(this, arguments);
  const lines = script();
  if (lines) {
    // PM-supplied lines: same policy as the 2-4 Boss entrance (bossIntro: 'first' mode once per player,
    // full mode once per page session, retries do not force a replay).
    return { id: I.sceneId, title: '3-6 詐術師登場', policy: 'bossIntro', saveHistory: true, left: null, right: null,
      pages: lines.map(l => Object.assign({}, l)) };
  }
  // No approved lines yet → a labelled placeholder page (never saved as seen, never added to the notes).
  return { id: I.sceneId, title: '3-6 登場對話（待補）', saveHistory: false, repeatable: true, left: null, right: null, pages: [
    { sp: 'b36qa', face: null, instant: true, text: '（這裡是詐術師登場對話的位置。台詞及 A33／A34 立繪待 PM 提供，程式不自行撰寫。）' } ] };
};
function talkWanted() {
  if (script()) return true;                                   // the RPG system applies bossIntro by itself
  if (typeof rpgGetMode === 'function' && rpgGetMode() === 'off') return false;
  return !R.sessionTalkShown;                                   // placeholder: once per page session, like bossIntro "full"
}
function startTalk() {
  R.talk = { requested: false, shown: false, skippedReason: null };
  if (!talkWanted()) { R.talk.skippedReason = R.sessionTalkShown ? 'already-shown-this-session' : 'mode-off'; return false; }
  const ok = typeof rpgRequest === 'function' && rpgRequest(I.sceneId, () => B.boss.state === 'talk');
  R.talk.requested = !!ok;
  if (!ok) R.talk.skippedReason = 'rpg-declined';
  return ok;
}

// ── Flow ──────────────────────────────────────────────────────────────────────────────────────────
B.hooks.state.push(next => {
  if (!B.active()) return;
  switch (next) {
    case 'entry':   anim.emit('arenaEnter', { mode: R.mode }); cue('arenaEnter'); break;
    case 'intro':
      player.vx = 0;
      anim.emit('introStart', { pose: 'A23' }); cue('introStart');
      break;
    case 'talk':
      anim.emit('talkStart');
      if (!startTalk()) { anim.emit('talkSkipped', { reason: R.talk.skippedReason }); B.setState('grow'); }
      break;
    case 'grow':    anim.emit('growStart'); cue('growStart'); R.growMid = false; break;
    case 'spirit':
      anim.emit('spiritStart');
      R.spirit = { requested: typeof rpgRequest === 'function' && rpgRequest(I.spiritSceneId, () => B.boss.state === 'spirit'), shown: false };
      if (!R.spirit.requested) { anim.emit('spiritSkipped'); B.setState('ready'); }
      break;
    case 'ready':
      anim.emit('battleReady'); cue('battleReady');
      try { showHint('🎩 詐術師 登場！', fr(I.readyMs)); } catch (e) {}
      break;
    case 'idle':
      if (R.unlockPending) { R.unlockPending = false; anim.emit('battleStart'); cue('battleStart'); }
      break;
  }
  if (next === 'intro' || next === 'entry') R.unlockPending = true;
  if (next === 'dormant' && R.pendingFirst) { R.pendingFirst = false; beginAttempt('first'); }
});
B.hooks.boss.push((state, t) => {
  if (state === 'talk') {
    // Back from the RPG pause: the scene was shown (rpgActive cleared) or the queue dropped it.
    const id = I.sceneId;
    const shown = typeof rpgAttempt === 'object' && rpgAttempt.shown.has(id);
    const queued = typeof rpgAttempt === 'object' && rpgAttempt.queued.has(id);
    if (shown && !rpgActive) {
      R.talk.shown = true; R.sessionTalkShown = true;
      anim.emit('talkEnd'); B.setState('grow');
    } else if (!queued && !rpgActive && t > 2) {
      R.talk.skippedReason = R.talk.skippedReason || 'not-opened'; anim.emit('talkSkipped', { reason: R.talk.skippedReason }); B.setState('grow');
    }
  }
  if (state === 'spirit') {
    const id = I.spiritSceneId;
    const shown = typeof rpgAttempt === 'object' && rpgAttempt.shown.has(id);
    const queued = typeof rpgAttempt === 'object' && rpgAttempt.queued.has(id);
    if (shown && !rpgActive) { R.spirit.shown = true; anim.emit('spiritEnd'); B.setState('ready'); }
    else if (!queued && !rpgActive && t > 2) { anim.emit('spiritSkipped'); B.setState('ready'); }
  }
  if (state === 'grow' && !R.growMid && B.bossPose().growth >= 0.5) { R.growMid = true; anim.emit('growMid', { swap: 'A23→A24' }); cue('growMid'); }
});
// Every presentation state is frame-driven inside update(), so the pause menu, the RPG pause and a hidden tab
// freeze it exactly where it is. While locked, 小V eases to a stop (no input reaches the player).
B.hooks.step.push(() => { if (inputLocked()) { player.vx *= 0.6; } });

// ── Entry / retry ─────────────────────────────────────────────────────────────────────────────────
function beginAttempt(kind) {
  R.attempt++;
  R.mode = kind;
  R.talk = null; R.growMid = false;
  if (kind === 'qa') { R.unlockPending = false; return; }
  B.boss.history.length = 0;                                       // the state history describes this attempt only
  B.setState('entry');
}
B.hooks.reset.push(qa => {
  if (qa === 'giant') { R.attempt++; R.mode = 'qa'; return; }       // QA shortcut straight to the giant idle (controls free)
  if (qa === 'retry') return;                                       // handled by the retry wrapper below
  R.attempt = 0; R.pendingFirst = true;                             // the arena start sets 'dormant' next → first entry
});
const origRetry = window.retryCurrentLevelFromStart;
if (typeof origRetry === 'function') {
  window.retryCurrentLevelFromStart = function () {
    const r = origRetry.apply(this, arguments);
    if (!B.active()) return r;
    player.x = B.ARENA.start.x; player.y = GROUND_Y - player.h; player.vx = player.vy = 0;
    cameraX = 0;
    B.boss.history.length = 0;
    B.run('reset', 'retry');
    B.setState('dormant');
    if (I.retry === 'short') {
      R.attempt++; R.mode = 'retry'; R.talk = null; R.unlockPending = true; B.boss.history.length = 0;
      anim.emit('arenaEnter', { mode: 'retry-short' });
      B.setState('ready');                                           // skip entrance + growth; banner, then fight
      // the Boss is drawn giant straight away in 'ready' (growth 1)
    } else beginAttempt('retry');
    return r;
  };
}

// ── Drawing: entry fade (over everything, under nothing) ──────────────────────────────────────────
B.hooks.overlay.push(() => {
  const s = B.boss.state;
  if (s === 'entry') {
    const a = 1 - Math.min(1, B.boss.t / B.STATES.entry.frames);
    ctx.save(); ctx.fillStyle = 'rgba(6,4,16,' + a.toFixed(3) + ')'; ctx.fillRect(0, 0, CANVAS_W, CANVAS_H); ctx.restore();
  }
  if (LOCKED.has(s) && s !== 'entry') {
    // cinematic bars while the controls are locked
    const h = 26;
    ctx.save(); ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.fillRect(0, 0, CANVAS_W, h); ctx.fillRect(0, CANVAS_H - h, CANVAS_W, h); ctx.restore();
  }
});
B.hooks.status.push(out => {
  const miss = Object.keys(I.cues).filter(k => !I.cues[k]).length;
  if (LOCKED.has(B.boss.state)) out.push('演出中（鎖操作）');
  if (miss) out.push('3-6 音效待補 ' + miss);
});

// ── Debug / QA ────────────────────────────────────────────────────────────────────────────────────
B.hooks.debug.push(() => ({ intro: {
  attempt: R.attempt, mode: R.mode, locked: inputLocked(), talk: R.talk && Object.assign({}, R.talk), spirit: R.spirit && Object.assign({}, R.spirit), sessionTalkShown: R.sessionTalkShown,
  script: !!script(), events: R.events.map(e => e.name), cuesMissing: Object.assign({}, R.cuesMissing), retryMode: I.retry,
} }));
Object.assign(B.actions, {
  b04first: () => { R.sessionTalkShown = false; player.x = B.ARENA.start.x; player.y = GROUND_Y - player.h; player.vx = 0; B.run('reset'); B.setState('dormant'); },
  b04retry: () => { if (typeof window.retryCurrentLevelFromStart === 'function') window.retryCurrentLevelFromStart(); },
  b04short: () => { I.retry = I.retry === 'full' ? 'short' : 'full'; },
});
B.hooks.panel.push(btn => '<br><b style="font-size:11px">B04</b> ' + btn('b04first', '首次登場') + btn('b04retry', '失敗重試')
  + btn('b04short', I.retry === 'full' ? 'QA 精簡重試 OFF' : 'QA 精簡重試 ON'));

// ── BOSS-D S2 stage-1 merchant (神秘攤販) — QA preview only ─────────────────────────────────────────
// Delivered 2026-12-13 as "formal_static_asset_pending_PM_review". It is the stage-1 character, NOT A23: the
// story binding awaits the PM's narrative, so the default intro keeps A23 and this is shown only when switched on
// (?b36stage1=1 or the QA button). Static (no breathing / blinking); drawn from the sole anchor, height = 小V.
const STAGE1 = { file: 'boss36/D-S2-stage1-idle-V1/stage1_merchant_idle.webp', w: 366, h: 724, sole: [221, 711], height: 628 };
B.loadArt('stage1_merchant', STAGE1.file);
let stage1View = B.query.get('b36stage1') === '1';
B.hooks.front.push(cx => {
  if (!stage1View || !B.ready('stage1_merchant')) return;
  const k = (120 * (401 - 13) / 410) / STAGE1.height, x = 170, y = GROUND_Y;   // 小V visible height ≈ 113.6 px
  ctx.drawImage(B.images.stage1_merchant, x - STAGE1.sole[0] * k, y - STAGE1.sole[1] * k, STAGE1.w * k, STAGE1.h * k);
  ctx.save(); ctx.fillStyle = 'rgba(0,0,0,.6)'; ctx.fillRect(x - 70, y - 146, 140, 18);
  ctx.fillStyle = '#ffd36b'; ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('QA 預覽：神秘攤販（劇情待 PM）', x, y - 133); ctx.restore();
});
B.actions.b36stage1 = () => { stage1View = !stage1View; };
B.hooks.panel.push(btn => '<br><b style="font-size:11px">D</b> ' + btn('b36stage1', stage1View ? '攤販預覽 ON' : '攤販預覽 OFF'));
B.intro = { R, anim, cue, inputLocked, beginAttempt, stage1: () => stage1View, STAGE1, LOCKED, startTalkFor: null };
})();
