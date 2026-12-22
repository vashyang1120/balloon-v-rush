// Chapter 3-6 — Combat Balance Patch 5 Batch F: the 星靈's first-counter guidance.
// Loaded after chapter3-boss36-entrance.js. Step by step, never the whole answer at once:
//   F01 before the fight (the existing 星靈 slot of the entrance)  → watch the warning line, leave the locked range
//   F02 the Boss's first recover window                            → go up to a gun (balloons or the central vent)
//   F03 the first time 小V stands at a gun                          → how to operate / let go (desktop Z / phone button)
//   F04 the first time 小V operates a gun                           → look at the balloons around the trickster
//   F05 several tries without effective damage (tunable, not LOCKed)→ remember the temple observation notes
// The first effective hydrogen blast then leads into the existing 金色油管環 + 蒼穹守護傘 awakening (unchanged).
// Rules: existing formal 星靈 portrait / dialogue box; each tip once (2-4 bossIntro rule: 'first' mode once per
// player, full mode once per page session, retries never replay); skipped when 小V has already done what it teaches;
// the RPG pauses the fight; never opened while 小V is in the middle of something (hanging from a balloon in the air,
// hurt, a Boss fire ball / jet incoming, a blast going off, the awakening). His own gun's auto-fire is not an interruption. The A55 note's answer is never spelled out.
(() => {
'use strict';
const B = window.B36;
if (!B || !B.intro || !B.combat || !B.core) return;
const P = window.B36_PARAMS, C = B.combat.C, S = B.core.S, IN = B.intro;

const TP = P.tutorial = {
  f04DelayMs: 700,                  // F04 a moment after the first grab, once no shot of 小V's is in flight
  f05: { shots: 6, ms: 45000 },     // F05: this many gun shots OR this long after F04, still no effective damage
};
const LINES = {
  f01: '小V！注意他武器的預警線，鎖定之後就趕快離開攻擊範圍！',
  f02: touch=>touch?'等氣球靠近，點右下角的攻擊鍵抓住它，飄到上方的火砲台！':'等氣球靠近，按 {b:Z} 抓住它，飄到上方的火砲台！',
  // F03 follows the real controls of the device: desktop attack key = Z; phone = the attack button (labelled 火砲 / 放手)
  f03: touch => touch ? '使用攻擊鍵（{b:火砲}按鈕）操作火砲台，再按一次就能放開。' : '使用攻擊鍵（{b:Z}）操作火砲台，再按一次就能放開。',
  f04: touch=>touch?'火砲會自動連射！拖曳瞄準搖桿，瞄準詐術師身邊的氣球！':'火砲會自動連射！用方向鍵或滑鼠調整砲口，瞄準詐術師身邊的氣球！',
  f05: '還記得在神殿裡找到的觀察筆記嗎？再仔細看看，說不定能找到他的弱點！',
};
Object.defineProperty(P.intro,'spiritLines',{configurable:true,get:()=>[LINES.f01,LINES.f02(isTouch()),isTouch()?'飄到砲台旁，再點「火砲」操作。拖曳搖桿瞄準氣球！':'飄到砲台旁，再按 Z 操作。用方向鍵或滑鼠瞄準氣球！']});                       // F01 = the entrance's 星靈 page (chapter3-boss36-intro.js)
const ID = { f02: 'rpg036_tip_f02', f03: 'rpg036_tip_f03', f04: 'rpg036_tip_f04', f05: 'rpg036_tip_f05' };
const isTouch = () => { try { return typeof rpgIsTouchControlsShown === 'function' && rpgIsTouchControlsShown(); } catch (e) { return false; } };
{
  const build = window.rpgBuildScene;
  window.rpgBuildScene = function (id) {
    const k = Object.keys(ID).find(x => ID[x] === id);
    if (!k || !B.active()) return build.apply(this, arguments);
    const text = typeof LINES[k] === 'function' ? LINES[k](isTouch()) : LINES[k];
    return { id, title: '3-6 星靈提示', policy: 'bossIntro', saveHistory: true, left: null, right: 'star_spirit_normal',
      pages: [{ sp: 'spirit', face: 'star_spirit_normal', text }] };
  };
}

// ── State ─────────────────────────────────────────────────────────────────────────────────────────
const FIGHT_OFF = new Set(['awakenWait', 'defeated', 'stagger']);
const T = { tips: {}, reached: false, operated: false, operatedAt: null, f05From: null, shots: 0, seenShells: new WeakSet(), recovers: 0, log: [] };
// QA modes (?b36=giant straight to the fight, ?b36combat=off) are for testing: no tips there unless ?b36tips=1
const qaOff = () => (IN.R.mode === 'qa' || B.query.get('b36combat') === 'off') && B.query.get('b36tips') !== '1';
const fightOn = () => B.active() && !qaOff() && gameState === 'playing' && !(B.inputLocked && B.inputLocked()) && !FIGHT_OFF.has(B.boss.state)
  && !(typeof rpgActive !== 'undefined' && rpgActive) && !(B.skyguard && B.skyguard.cutinActive()) && !C.treasure;
const effective = () => !!(C.firstDamage || C.awakened || C.treasure);
// 小V in the middle of something: never interrupt
function busy() {
  const hanging = !!(S.hold && !player.onGround);
  return (C.explosions || []).length > 0 || player.invincible > 0 || hanging || !!C.jet || C.shots.length > 0
    || B.boss.state === 'fireShoot' || B.boss.state === 'waterJet';
}
function tip(k, why) {
  const tp = T.tips[k] = T.tips[k] || { requested: false, skipped: null };
  if (tp.requested || tp.skipped) return;
  if (why) { tp.skipped = why; T.log.push({ k, skipped: why, frame: frameCount }); IN.anim.emit('tipSkipped', { k, why }); return; }
  tp.requested = !!(typeof rpgRequest === 'function' && rpgRequest(ID[k], () => fightOn()));
  if (!tp.requested) tp.skipped = (typeof rpgGetMode === 'function' && rpgGetMode() === 'off') ? 'mode-off' : 'already-seen';
  T.log.push({ k, requested: tp.requested, skipped: tp.skipped, state: B.boss.state, frame: frameCount });
  IN.anim.emit(tp.requested ? 'tipRequested' : 'tipSkipped', { k, why: tp.skipped });
}
const pending = k => !(T.tips[k] && (T.tips[k].requested || T.tips[k].skipped));

B.hooks.step.push(() => {
  if (!B.active()) return;
  // what 小V has done so far (counted whether or not a tip is showing)
  if (!T.reached && (S.turret || (B.core.turretInReach() && player.onGround))) T.reached = true;
  if (!T.operated && S.turret) { T.operated = true; T.operatedAt = frameCount; }
  for (const sh of S.shells) if (!T.seenShells.has(sh)) { T.seenShells.add(sh); if (T.f05From != null) T.shots++; }
  if (!fightOn()) return;
  const st = B.boss.state;
  // F02: first recover window (the counter gap) — not needed once 小V got to a gun or already hurt the Boss
  if (pending('f02')) {
    if (T.reached || effective()) tip('f02', T.reached ? 'already-at-gun' : 'already-damaged');
    else if(S.hold)tip('f02','already-floating');
  }
  // F03: the first time 小V stands at a gun (or skips it by grabbing one straight away)
  if (pending('f03')) {
    if (T.operated) tip('f03', 'already-operating');
    else if (B.core.turretInReach() && player.onGround && !busy()) tip('f03');
  }
  // F04: shortly after the first time 小V operates a gun, when no shot of his is in flight
  if (pending('f04') && T.operated) {
    if (effective()) tip('f04', 'already-damaged');
    else if (frameCount - T.operatedAt >= TP.f04DelayMs / 16.667 && !busy() && !['fireCharge', 'waterLock'].includes(st)) tip('f04');
    if (!pending('f04') && T.f05From == null) { T.f05From = frameCount; T.shots = 0; }
  }
  // F05: several tries without effective damage (tunable threshold, for the producer's playtest)
  if (pending('f05') && T.f05From != null && !effective()) {
    const long = (frameCount - T.f05From) * 16.667 >= TP.f05.ms;
    if ((T.shots >= TP.f05.shots || long) && (st === 'recover' || st === 'idle') && !busy()) tip('f05');
  }
});
B.hooks.state.push(next => {
  if (!B.active()) return;
  if (next === 'recover') T.recovers++;
  if (next === 'entry' || next === 'dormant') {            // a new attempt: progress counters restart, shown tips stay shown
    Object.assign(T, { reached: false, operated: false, operatedAt: null, f05From: null, shots: 0, seenShells: new WeakSet(), recovers: 0 });
    for (const k of Object.keys(T.tips)) if (!T.tips[k].requested) delete T.tips[k];
  }
});
B.hooks.debug.push(() => ({ tutorial: { tips: JSON.parse(JSON.stringify(T.tips)), reached: T.reached, operated: T.operated, shots: T.shots, recovers: T.recovers,
  f05From: T.f05From, qaOff: qaOff(), busy: B.active() ? busy() : null, params: JSON.parse(JSON.stringify(TP)), log: T.log.slice(-12) } }));
B.tutorial = { T, TP, LINES, ID, busy, fightOn };
})();
