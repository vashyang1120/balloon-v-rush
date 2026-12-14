// Chapter 3-6 — B02 Combat (詐術師 Boss).
// Loaded after chapter3-boss36.js; does nothing unless that arena registered window.B36 (3-6 QA entry only).
// Spec (docs/development/chapter3-boss36/DESIGN.md §B02):
//   ・火砲 fire cannon: aim like the 橘子王 lob (telegraph line), limited lead (prediction) + sweep; shots fly straight,
//     never steer after leaving the muzzle
//   ・水砲 water gun: no HP; breaks the balloon / turret grip; wetness exactly as 3-3/3-4 (C34.water constants + art)
//   ・雨傘 umbrella: 3-4 active block (hold Z with the umbrella, on the ground), loose box, blocks by source side;
//     success = short slide back, no wetness. The umbrella does not block fire.
//   ・氫氣 explosion hurts 小V and the Boss; 氦氣 burst staggers the Boss, no HP. No chain explosions.
//   ・Boss HP / damage follow the 橘子王 references and are parameters (window.B36_PARAMS) until the producer's playtest.
(() => {
'use strict';
const B = window.B36;
if (!B) return;

// ── Parameters (all provisional; producer playtest decides) ─────────────────────────────────────
const P = window.B36_PARAMS = window.B36_PARAMS || {};
Object.assign(P, {
  maxHp: 8,                 // ORANGE_KING.MAX_HP
  h2BossDamage: 1,          // one hydrogen explosion = 1 (橘子王 cooldown cap was 2 per window)
  bossInvulnMs: 2000,       // Patch 4 B02: 2000 ms after an effective hydrogen hit (was ORANGE_KING.HURT_INVULN_MS 300)
  idleBeforeAttackMs: 1100, // ORANGE_KING_TIMING.IDLE_BEFORE_PATTERN
  betweenAttacksMs: 400,    // CB02: short idle after each recover window (the recover window is the counter gap)
  // CB02-06 gradual introduction: single shot → water → 3-shot sweep, then repeat. The 5-shot (enhanced) sweep is
  // for the later formal phase (conditions TBD) and is only triggered from QA for now.
  pattern: ['fire', 'water', 'fireSweep', 'water'],
  enhancedSweep: false,
  fire: {
    trackMs: 800,           // CB02-02: aim follows 小V (limited speed, no prediction) …
    chargeMs: 2000,         // Patch 3: lock warning 2000 ms (was 1200) — telegraph fixed, muzzle charge glow
    leadFrames: 0, maxLeadPx: 0,
    aimTrackPx: 5,          // the aim point follows at most this many px per frame (it can be outrun)
    speed: 7.5, radius: 15, gravity: 0,
    sweepShots: 3, sweepShotsEnhanced: 5,
    sweepSpreadDeg: 50,     // Patch 3: 3-shot sweep fans over 50° (25° between balls, was 14°) → walkable gaps
    sweepSpreadDegEnhanced: 56, sweepGapMs: 170,
    recoverMs: 6000,        // Patch 3: counter window 6000 ms (was 2500); no other attack fills it
  },
  water: {
    trackMs: 800,           // aim follows 小V …
    lockMs: 2000,           // Patch 3: lock warning 2000 ms (was 1000)
    leadFrames: 0, maxLeadPx: 0, aimTrackPx: 5,
    jetMs: 500,             // CB02-03: fixed direction for 500 ms
    width: 30, length: 1200,
    recoverMs: 6000,        // Patch 3: counter window 6000 ms (was 2000)
  },
  gunWarn: {               // (P.turret belongs to B03's player gun)
    warnExtraMs: 1500,      // Patch 3 (was 800): while 小V is on a gun ledge / holding a gun the lock lasts this much longer
    arrivalGraceMs: 4000,   // Patch 3 (was 1500): no attack may START within this long after 小V arrives at a gun
  },
  revealCounterHint: false, // CB02-06: do not reveal the counter (A55 note keeps its value); the old B02 hint is off
  block: { slidePx: 44, slideFrames: 10 },
  explosion: { h2Radius: 92, heRadius: 84, ms: 520 },
  staggerMs: 1500,          // A04 (2026-12-13): 1500 ms (was 3000)
  staggerResistMs: 3000,    // A04: after a stagger ends, helium neither staggers nor interrupts for this long
  // Muzzles / hurt area on the A24 shared canvas (measured from the approved V2 parts; replace with the A24 V3
  // anchor sheet when it arrives).
  canvas: { fireMuzzle: [170, 557], waterMuzzle: [1625, 550], hurt: [700, 120, 1090, 900] },
});

const C = {
  hp: P.maxHp, invulnMs: 0, awakened: false, firstDamage: false, treasure: null, patternIdx: 0, freezeFrom: null, frozenLog: [],
  aim: null, aimLocked: null, sweep: null, shots: [], jet: null, explosions: [], wet: 0, slide: null, floats: [], shakeMs: 0, shakePower: 0,
  hits: { fire: 0, waterWet: 0, waterBlocked: 0, h2Player: 0 }, bossDamageLog: [], aura: 0, ringHint: 0, pendingHint: null,
  paused: false, hitLog: [], resistUntil: -1, heIgnored: [], blasts: [], attackLog: [], interrupts: [], gunSince: null, lockFrames: 0,
};
const off = B.query.get('b36combat') === 'off';   // layering / B01 tests can switch combat off
const ms = f => f * 1000 / 60;
const frames = m => Math.round(m * 60 / 1000);

// States driven by this module (no automatic frames → transitions happen in the 'boss' hook below)
Object.assign(B.STATES, {
  fireAim:    { label: '火砲追蹤' },
  fireCharge: { label: '火砲鎖定蓄力' },
  fireShoot:  { label: '火砲發射' },
  waterAim:   { label: '水柱追蹤' },
  waterLock:  { label: '水柱鎖定' },
  waterJet:   { label: '高壓水柱' },
  recover:    { label: '收招（反擊空檔）' },
  awakenWait: { label: '戰鬥暫停：等待拾取覺醒寶物' },
});
B.STATES.stagger = { label: '氦氣僵直（不扣血）', get frames() { return frames(P.staggerMs); }, next: 'idle' };   // stays adjustable
B.STATES.defeated = { label: '擊敗（結局未製作）' };

// ── Geometry ─────────────────────────────────────────────────────────────────────────────────────
// P0-02: the formal rig's real muzzle (moves with the arm); the old fixed A24 points remain only as the fallback
const rigOn = () => !!(B.rig && B.rig.ready() && B.bossPose().growth >= 0.5);
function muzzle(kind) {
  if (rigOn()) { const m = B.rig.muzzle(kind); return { x: m.x, y: m.y }; }
  const [x, y] = P.canvas[kind === 'fire' ? 'fireMuzzle' : 'waterMuzzle']; return B.canvasToScreen(x, y);
}
// barrel direction: the rig's barrel (it turns until its axis passes through the aim point) or muzzle → aim
function barrel(kind) {
  if (rigOn()) return B.rig.aim(kind);
  const m = muzzle(kind); return Math.atan2(C.aim.y - m.y, C.aim.x - m.x);
}
// What each arm does in the current state (rig goals). Timing / damage are untouched: the arm only follows.
if (B.rig) B.rig.setGoal(kind => {
  const s = B.boss.state;
  if (kind === 'fire') {
    if (s === 'fireAim' && C.aim) return { point: [C.aim.x, C.aim.y] };
    if ((s === 'fireCharge' || s === 'fireShoot') && C.aimLocked != null) return { aim: C.aimLocked };   // sweep: barrel stays on the centre line
  } else {
    if (s === 'waterAim' && C.aim) return { point: [C.aim.x, C.aim.y] };
    if (s === 'waterLock' && C.aimLocked != null) return { aim: C.aimLocked };
    if (s === 'waterJet' && C.jet) return { aim: C.jet.dir };
  }
  return null;                                                                      // rest pose (producer's assembly)
});
// Patch 4 B01: the Boss's effective hit area follows the formal rig — head, torso and both arms (shoulder → elbow →
// wrist). The weapons are not part of it. Shapes in rig px, turned into screen shapes every call.
P.hurtShape = P.hurtShape || {
  head: { c: [183, -70], r: 100 },            // hat + face
  torso: { x0: 48, x1: 318, y0: 0 },          // coat, from the collar down to the floor line
  upperArmR: 44, forearmR: 40,                // capsule radii (sleeve half-width)
};
function hurtShapes() {
  if (!rigOn()) { const h = hurtRectOld(); return [{ type: 'rect', x: h.x, y: h.y, w: h.w, h: h.h, part: 'body' }]; }
  const tf = B.rig.tf(), sol = B.rig.solution(), S = P.hurtShape, sc = p => B.rig.screen(p, tf), k = tf.k;
  const hc = sc(S.head.c), t0 = sc([S.torso.x0, S.torso.y0]), t1 = sc([S.torso.x1, 0]);
  const out = [{ type: 'circle', x: hc.x, y: hc.y, r: S.head.r * k, part: 'head' },
    { type: 'rect', x: t0.x, y: t0.y, w: t1.x - t0.x, h: Math.max(0, GROUND_Y - t0.y), part: 'torso' }];
  for (const kind of ['fire', 'water']) {
    const a = sol.arms[kind], sh = sc(a.shoulder), el = sc(a.elbow), wr = sc(a.wrist);
    out.push({ type: 'capsule', a: sh, b: el, r: S.upperArmR * k, part: kind + 'Upper' }, { type: 'capsule', a: el, b: wr, r: S.forearmR * k, part: kind + 'Forearm' });
  }
  return out;
}
function shapeGap(sh, x, y) {   // distance from (x, y) to the shape (0 inside)
  if (sh.type === 'circle') return Math.max(0, Math.hypot(x - sh.x, y - sh.y) - sh.r);
  if (sh.type === 'rect') { const nx = Math.max(sh.x, Math.min(x, sh.x + sh.w)), ny = Math.max(sh.y, Math.min(y, sh.y + sh.h)); return Math.hypot(x - nx, y - ny); }
  const ab = [sh.b.x - sh.a.x, sh.b.y - sh.a.y], L2 = ab[0] ** 2 + ab[1] ** 2 || 1;
  const t = Math.max(0, Math.min(1, ((x - sh.a.x) * ab[0] + (y - sh.a.y) * ab[1]) / L2));
  return Math.max(0, Math.hypot(x - (sh.a.x + ab[0] * t), y - (sh.a.y + ab[1] * t)) - sh.r);
}
const hurtGap = (x, y) => Math.min(...hurtShapes().map(sh => shapeGap(sh, x, y)));
function hurtRectOld() {
  const [x1, y1, x2, y2] = P.canvas.hurt, a = B.canvasToScreen(x1, y1), b = B.canvasToScreen(x2, y2);
  return { x: a.x, y: a.y, w: b.x - a.x, h: b.y - a.y };
}
// bounding torso rect (float texts, default turret aim, ring drop) — the judging itself uses hurtShapes()
function hurtRect() {
  const sh = hurtShapes().find(s => s.type === 'rect'), hd = hurtShapes().find(s => s.part === 'head');
  if (!hd) return { x: sh.x, y: sh.y, w: sh.w, h: sh.h };
  const top = hd.y - hd.r; return { x: sh.x, y: top, w: sh.w, h: sh.y + sh.h - top };
}
const center = () => ({ x: player.x + player.w / 2, y: player.y + player.h / 2 });
const circleRect = (cx, cy, r, q) => {
  const nx = Math.max(q.x, Math.min(cx, q.x + q.w)), ny = Math.max(q.y, Math.min(cy, q.y + q.h));
  return (cx - nx) ** 2 + (cy - ny) ** 2 <= r * r;
};
const playerBox = () => ({ x: player.x + 6, y: player.y + 6, w: player.w - 12, h: player.h - 6 });   // playerHazardRect
function segRect(x1, y1, x2, y2, half, q) {
  // capsule (segment + half width) vs rect, sampled along the segment
  const len = Math.hypot(x2 - x1, y2 - y1), n = Math.max(2, Math.ceil(len / 10));
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    if (circleRect(x1 + (x2 - x1) * t, y1 + (y2 - y1) * t, half, q)) return true;
  }
  return false;
}
const bossFighting = () => B.bossPose().growth >= 1 && !['dormant', 'intro', 'grow', 'defeated', 'awakenWait'].includes(B.boss.state);

// ── Aim (limited prediction, limited tracking speed) ────────────────────────────────────────────
function aimTarget(cfg) {
  const c = center();
  let lx = player.vx * cfg.leadFrames, ly = Math.min(0, player.vy) * cfg.leadFrames * 0.5;
  const d = Math.hypot(lx, ly);
  if (d > cfg.maxLeadPx) { lx *= cfg.maxLeadPx / d; ly *= cfg.maxLeadPx / d; }
  return { x: c.x + lx, y: c.y + ly };
}
function trackAim(cfg) {
  const t = aimTarget(cfg);
  if (!C.aim) { C.aim = t; return; }
  const dx = t.x - C.aim.x, dy = t.y - C.aim.y, d = Math.hypot(dx, dy);
  const step = Math.min(d, cfg.aimTrackPx);
  if (d > 0) { C.aim.x += dx / d * step; C.aim.y += dy / d * step; }
}

// ── Attacks ──────────────────────────────────────────────────────────────────────────────────────
// CB02 timeline (one weapon at a time; every attack ends in a recover window = the counter gap):
//   fire : fireAim (track trackMs) → fireCharge (locked, chargeMs [+turret extra]) → fireShoot (1 / 3 / 5 balls) → recover
//   water: waterAim (track trackMs) → waterLock (locked, lockMs [+turret extra]) → waterJet (jetMs, fixed) → recover
const onGun = () => !!(B.core && (B.core.S.turret || platforms.some(p => p.b36Turret && player.onGround
  && Math.abs(player.y + player.h - p.y) < 3 && player.x + player.w > p.x && player.x < p.x + p.w)));
function sweepCount() { return C.current === 'fireSweep' ? (C.enhanced || P.enhancedSweep ? P.fire.sweepShotsEnhanced : P.fire.sweepShots) : 1; }
function sweepAngles(center) {
  const n = sweepCount(), spread = (n > 3 ? P.fire.sweepSpreadDegEnhanced : P.fire.sweepSpreadDeg) * Math.PI / 180;
  return Array.from({ length: n }, (_, i) => center + (n === 1 ? 0 : -spread / 2 + spread * i / (n - 1)));
}
function startAttack(kind, opts) {
  C.current = kind; C.enhanced = !!(opts && opts.enhanced);
  C.aim = null; C.aimLocked = null; C.sweep = null; C.lockFrames = 0; C.turretExtended = false;
  B.boss.glow = kind === 'water' ? 'water' : 'fire';
  C.attackLog.push({ kind, enhanced: C.enhanced, frame: frameCount, onGun: onGun() });
  if (C.attackLog.length > 30) C.attackLog.shift();
  B.setState(kind === 'water' ? 'waterAim' : 'fireAim');
}
function startPattern() {
  const kind = P.pattern[C.patternIdx % P.pattern.length];
  C.patternIdx++;
  startAttack(kind);
}
function lockFramesFor(baseMs) {
  const extra = onGun();
  C.turretExtended = extra;
  return frames(baseMs + (extra ? P.gunWarn.warnExtraMs : 0));
}
function stepLock(baseMs, t) {
  // 小V reaching a gun during the lock also extends it (once)
  if (!C.turretExtended && onGun()) { C.turretExtended = true; C.lockFrames += frames(P.gunWarn.warnExtraMs); }
  return t >= C.lockFrames;
}
function fireShot(dir) {
  const m = muzzle('fire'), f = P.fire;
  C.shots.push({ x: m.x, y: m.y, vx: Math.cos(dir) * f.speed, vy: Math.sin(dir) * f.speed, r: f.radius, g: f.gravity, age: 0, dir });
  try { sfxPlay('cannonFire'); } catch (e) {}
}
function bossStep(state, t) {
  if (off) return;
  if (C.hp <= 0 && state !== 'defeated') { B.setState('defeated'); return; }
  const f = P.fire, w = P.water;
  switch (state) {
    case 'idle': {
      B.boss.glow = null;
      const wait = frames(C.patternIdx === 0 ? P.idleBeforeAttackMs : P.betweenAttacksMs);
      const grace = C.gunSince != null && frameCount - C.gunSince < frames(P.gunWarn.arrivalGraceMs);
      if (B.bossPose().growth >= 1 && t >= wait && !grace) startPattern();
      break;
    }
    case 'fireAim':
      trackAim(f);
      if (t >= frames(f.trackMs)) {
        if (rigOn() && C.aim) B.rig.settle('fire', [C.aim.x, C.aim.y]);   // Patch 4: never lock with the gun off-frame
        C.aimLocked = barrel('fire');
        C.lockFrames = lockFramesFor(f.chargeMs);
        B.setState('fireCharge');
      }
      break;
    case 'fireCharge':
      if (stepLock(f.chargeMs, t)) {
        C.sweep = { left: sweepCount(), next: 0, angles: sweepAngles(C.aimLocked) };
        B.setState('fireShoot');
      }
      break;
    case 'fireShoot':
      if (C.sweep.left > 0 && t >= C.sweep.next) {
        fireShot(C.sweep.angles[C.sweep.angles.length - C.sweep.left]);
        C.sweep.left--; C.sweep.next = t + frames(f.sweepGapMs);
      }
      if (C.sweep.left <= 0) { C.sweep = null; C.recoverFrames = frames(f.recoverMs); B.setState('recover'); }
      break;
    case 'waterAim':
      trackAim(w);
      if (t >= frames(w.trackMs)) {
        if (rigOn() && C.aim) B.rig.settle('water', [C.aim.x, C.aim.y]);
        C.aimLocked = barrel('water');
        C.lockFrames = lockFramesFor(w.lockMs);
        B.setState('waterLock');
      }
      break;
    case 'waterLock':
      if (stepLock(w.lockMs, t)) { C.jet = { dir: C.aimLocked, age: 0, released: false }; B.setState('waterJet'); }
      break;
    case 'waterJet':
      if (t >= frames(w.jetMs)) { C.jet = null; C.recoverFrames = frames(w.recoverMs); B.setState('recover'); }
      break;
    case 'recover':
      B.boss.glow = null;
      if (t >= C.recoverFrames) B.setState('idle');
      break;
    case 'awakenWait':
      stepTreasure();
      if (C.treasure && C.treasure.state === 'collected' && C.aura <= 0 && !(B.skyguard && B.skyguard.cutinActive())) resumeAfterAwakening();
      break;
  }
}
// A01 (2026-12-13): the per-attack 星靈 QA slots are gone; the formal 星靈 tutorial plays once after the growth
// (chapter3-boss36-intro.js, existing 星靈 portrait / dialogue box / sounds).

// ── Patch 5 G: the formal Boss fire ball (美術2 華麗火焰彗星拖曳流光, art faces right) ─────────────────────
// Rotated to the shot's real velocity so the tail always trails behind; the yellow-white core sits on the collision
// centre and is scaled so its radius = the collision radius (P.fire.radius). Tail, flames and sparks are visual only —
// the hit test (circleRect with s.r) is unchanged. Single shots and sweeps both use it; 小V's gun shells do not.
const FIREBALL = { file: 'boss36/G-fireball-V1/boss_fireball_comet.webp', core: [500.6, 164], coreR: 33.8 };
B.loadArt('fireBall', FIREBALL.file);
function drawFireBall(sh, cx) {
  const im = B.ready('fireBall') ? B.images.fireBall : null;
  ctx.save();
  if (im) {
    const k = sh.r / FIREBALL.coreR * (1 + 0.035 * Math.sin(sh.age * 0.9));      // a light flicker, the core keeps its size
    ctx.translate(sh.x - cx, sh.y); ctx.rotate(Math.atan2(sh.vy, sh.vx));
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(im, -FIREBALL.core[0] * k, -FIREBALL.core[1] * k, im.naturalWidth * k, im.naturalHeight * k);
  } else {                                                    // art still loading: the previous plain ball
    const g = ctx.createRadialGradient(sh.x - cx, sh.y, 2, sh.x - cx, sh.y, sh.r);
    g.addColorStop(0, '#fff3b0'); g.addColorStop(0.5, '#ff8a2a'); g.addColorStop(1, 'rgba(200,40,10,.9)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(sh.x - cx, sh.y, sh.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

// ── Player hits ──────────────────────────────────────────────────────────────────────────────────
function hitPlayer(kind) {
  if (player.invincible > 0 || gameState !== 'playing') return false;
  B.run('playerHit', kind);          // B03: forced release of balloon / turret
  damagePlayer();
  return true;
}
function wetPlayer() {
  const first = C.wet <= 0;
  C.wet = C34.water.steps;           // 3-3 / 3-4 wetness: same duration and the same slowdown below
  if (first) { C.hits.waterWet++; try { showHint('💧 被水柱噴溼了！身體變重，暫時跑不快也跳不高', 160); } catch (e) {} }
}
// Patch 1: pressing block (Z with the umbrella) before the jet reaches 小V is enough. The block turns toward
// the source by itself (left / right), whatever 小V was facing and whatever the jet's angle; on the ground or in the air.
function blockHeld() {
  if (!(typeof umbEquipped === 'function' && umbEquipped())) return false;
  if (B.core && (B.core.S.hold || B.core.S.turret)) return false;      // hands busy (balloon / gun)
  return !!(keys['KeyZ'] || mobileBtn.attack || player.c2Block);
}
function stepJet() {
  if (!C.jet) return;
  C.jet.age++;
  const m = muzzle('water'), w = P.water;
  const ex = m.x + Math.cos(C.jet.dir) * w.length, ey = m.y + Math.sin(C.jet.dir) * w.length;
  C.jet.end = { x: ex, y: ey };
  if (segRect(m.x, m.y, ex, ey, w.width / 2, playerBox()) && blockHeld()) {
    player.facingRight = m.x > player.x + player.w / 2;               // automatic left / right block toward the source
    if (!C.jet.slid) {                                                 // one short slide per jet
      C.jet.slid = true;
      C.hits.waterBlocked++;
      const away = m.x < player.x ? 1 : -1;
      C.slide = { dir: away, left: P.block.slideFrames, per: P.block.slidePx / P.block.slideFrames };
      try { sfxPlay('c2UmbrellaBlock'); } catch (e) {}
    }
    C.jet.blockedAt = C.jet.age;
    C.blockPose = 8;
    return;
  }
  if (segRect(m.x, m.y, ex, ey, w.width / 2, playerBox())) {
    if (!C.jet.released) { C.jet.released = true; B.run('playerHit', 'water'); }
    wetPlayer();
  }
}
function stepShots() {
  const pb = playerBox();
  for (const s of C.shots) {
    s.age++; s.vy += s.g; s.x += s.vx; s.y += s.vy;
    if (!s.dead && circleRect(s.x, s.y, s.r, pb)) { s.dead = true; if (hitPlayer('fire')) C.hits.fire++; }
    if (!s.dead && B.core) {                                // producer 2026-12-14: fire balls pop the balloons they touch
      const b = B.core.S.balloons.find(q => B.core.balloonHit(q, s.x, s.y, s.r));
      if (b) { s.dead = true; C.hits.firePops = (C.hits.firePops || 0) + 1; B.core.popByBossFire(b); }
    }
    if (s.x < -60 || s.x > CANVAS_W + 60 || s.y > GROUND_Y + 10 || s.y < -80) s.dead = true;
  }
  C.shots = C.shots.filter(s => !s.dead);
}
function stepSlide() {
  if (!C.slide) return;
  player.x = Math.max(cameraX + 30, Math.min(LEVEL_LENGTH - 20 - player.w, player.x + C.slide.dir * C.slide.per));
  if (--C.slide.left <= 0) C.slide = null;
}
// Producer 2026-12-14: wetness shown and dried exactly like 3-1～3-4 (chapter3-water-runtime.js c34UpdateWetness):
// drying ×windDryRate in a vent or while gliding with the umbrella; the shared 3-4 drawing (water-drop gauge over the
// head, dripping water, the wind-dry animation) reads the c34 fields, which 3-6 mirrors while it is played.
function stepWet() {
  if (C.wet <= 0) { C.dryStart = null; return; }
  const inWind = windVents.some(v => windLiftAt(v, player) > 0);
  const gliding = umbEquipped() && !player.onGround && player.vy > 0;
  const accelerated = inWind || gliding;
  C.wet = Math.max(0, C.wet - (accelerated ? C34.water.windDryRate : 1));
  if (!accelerated || C.wet === 0) C.dryStart = null; else if (C.dryStart == null) C.dryStart = C.waterTick || 0;
  if (inWind && C.wet > 0 && !C.dryHint) { C.dryHint = true; try { showHint('💨 風口的風讓身體乾得更快！', 160); } catch (e) {} }   // 3-4 c34_first_dry_wind
}
C.waterTick = 0;
function mirrorC34() {                                       // the 3-4 drawing reads these
  try { c34.wet = C.wet; c34.waterTick = C.waterTick; c34.dryingWindStart = C.dryStart ?? null; } catch (e) {}
}

// ── Explosions (B03 balloons call these; QA buttons too) ────────────────────────────────────────
function explode(x, y, kind, source) {
  const e = explodeCore(x, y, kind, source);
  // A03: judging log for the QA view (what the explosion actually did to the Boss)
  C.hitLog.push({ kind, x: Math.round(x), y: Math.round(y), r: e.r, result: e.result || 'miss', gap: Math.round(hurtGap(x, y) - e.r), frame: frameCount, source: e.source });
  if (C.hitLog.length > 40) C.hitLog.shift();
  return e;
}
function explodeCore(x, y, kind, source) {
  const r = kind === 'h2' ? P.explosion.h2Radius : P.explosion.heRadius;
  const e = { x, y, r, kind, age: 0, source: source || 'qa', chain: false };
  C.explosions.push(e);
  // CB03-05: approved sounds of the same events — 3-5 hydrogen explosion; balloon pop for the helium burst
  // (the 2-4 wall-impact and the balloon-pickup sounds are no longer used here)
  try { sfxPlay(kind === 'h2' ? 'b36H2Explosion' : 'balloonPop'); } catch (er) {}
  if (kind === 'h2') C.blasts.push({ x, y, ms: 0, size: r / 0.42 });   // A48 V1 visual (approved 3-5 hydrogen explosion)
  if (kind === 'he' && B.core) B.core.S.pops.push({ x, y, ms: 0 });      // BOSS-C helium pop V1.1 (drawn by B03)
  // No chain explosions: an explosion never pops balloons and never triggers another explosion.
  const pb = playerBox();
  if (kind === 'h2' && circleRect(x, y, r, pb)) { if (hitPlayer('h2')) C.hits.h2Player++; }
  if (e.source === 'boss') { e.result = 'boss-fire'; return e; }   // balloons the Boss popped: never hurt / stagger it
  if (!bossFighting()) { e.result = 'not-fighting'; return e; }
  if (hurtGap(x, y) <= r) {                            // B01: explosion circle touches head / torso / an arm
    if (kind === 'he') {
      // A04: no infinite control — a burst during the stagger neither extends nor restarts it; during the resistance
      // window after it, helium does nothing to the Boss (no stagger, no interrupt). Hydrogen is never affected.
      if (B.boss.state === 'stagger') { e.result = 'stagger-active'; C.heIgnored.push({ why: 'stagger', frame: frameCount }); return e; }
      if (frameCount < C.resistUntil) { e.result = 'resist'; C.heIgnored.push({ why: 'resist', frame: frameCount }); C.floats.push({ text: '抗性', x: e.x, y: e.y - 20, ms: 0, color: '#9fd8ff' }); return e; }
      interrupt('helium'); B.setState('stagger'); C.lastStagger = frameCount; e.result = 'stagger'; return e;
    }
    e.result = damageBoss(P.h2BossDamage, x, y) ? 'hit' : 'invulnerable';
  } else e.result = 'miss';
  return e;
}
// CB02-04: helium cancels whatever the Boss is doing: tracking, locking / charging, the jet, unfired sweep shots.
// Fire balls already in the air keep their own physics.
function interrupt(reason) {
  const was = B.boss.state;
  const active = ['fireAim', 'fireCharge', 'fireShoot', 'waterAim', 'waterLock', 'waterJet'].includes(was);
  C.interrupts.push({ reason, state: was, unfired: C.sweep ? C.sweep.left : 0, jet: !!C.jet, frame: frameCount, active });
  C.jet = null; C.sweep = null; C.aim = null; C.aimLocked = null; B.boss.glow = null;
}
function damageBoss(amount, x, y) {
  if (C.invulnMs > 0 || C.hp <= 0) return false;
  C.hp = Math.max(0, C.hp - amount);
  C.invulnMs = P.bossInvulnMs;
  C.bossDamageLog.push({ amount, hp: C.hp, frame: frameCount });
  // B05: hit feedback per the 2-4 橘子王 rule (60 ms blink, red "-n" float text, 160 ms / 3 px shake); Patch 4 B02: the
  // blink lasts the whole 2000 ms invulnerability.
  // The 橘子王 hurt sound is NOT borrowed (3-6 Boss sound not delivered; see ASSET-INVENTORY.md).
  // B02: 橘子王 blink rule (60 ms on / off, 'lighter' 0.55) for the whole invulnerability; rounded up to a whole
  // 120 ms cycle so the blink starts with a flash, like the 橘子王 260 ms
  B.boss.hurtMs = Math.ceil(P.bossInvulnMs / 120) * 120;
  const h = hurtRect();
  C.floats.push({ text: '-' + amount, x: h.x + h.w / 2, y: h.y + h.h * 0.3, ms: 0, color: '#ff5c5c' });
  C.shakeMs = Math.max(C.shakeMs, 160); C.shakePower = Math.max(C.shakePower, 3);
  if (B.rig) B.rig.hurt(frames(P.bossInvulnMs));      // hurt face for the whole invulnerability (B02)
  B.run('bossDamaged', { x, y, hp: C.hp });          // B03: drops (balloon / coin / bandage)
  if (!C.firstDamage) { C.firstDamage = true; startAwakening(); }
  else if (C.hp <= 0) { C.shots.length = 0; C.jet = null; B.setState('defeated'); }
  return true;
}

// ── Awakening (aligned with the 橘子王 golden-ring flow) ────────────────────────────────────────
// Patch 4 C: while the ring waits to be picked up the whole fight is frozen — the Boss, fire balls, the water jet,
// floating balloons, spawning, stagger / resistance / invulnerability / attack timers, and 小V's gun's auto-fire.
// Frozen hazards do no damage, so 小V can walk to the ring without dodging. 小V moves normally (vents and a held
// balloon still lift her). The fight resumes, from where it stopped, only after the pickup and its awakening show.
const frozen = () => B.boss.state === 'awakenWait';
function startAwakening() {
  B.boss.glow = null; C.freezeFrom = frameCount;
  const h = hurtRect(), sx = h.x + h.w / 2, sy = h.y + h.h * 0.35, T = 48;   // dropOrangeKingRing
  C.treasure = { state: 'flying', x: sx, y: sy, vx: (P.treasureLandX - sx) / T, vy: -9 };
  C.ringHint = 0;
  B.setState('awakenWait');
}
P.treasureLandX = P.treasureLandX ?? 300;
function stepTreasure() {
  const r = C.treasure;
  if (!r) return;
  if (r.state === 'flying') {
    r.vy += 0.38; r.x += r.vx; r.y += r.vy;                     // updateOrangeKingRing
    const landY = GROUND_Y - 34;
    if (r.vy > 0 && r.y >= landY) {
      r.y = landY; r.x = P.treasureLandX; r.state = 'grounded';
      try { showHint('✨ 金色油管環掉下來了！快去撿起來！', 220); } catch (e) {}
    }
  } else if (r.state === 'grounded') {
    C.ringHint += 1;
    if (C.ringHint >= frames(5000)) { C.ringHint = 0; try { showHint('✨ 撿起地上發光的金色油管環！', 200); } catch (e) {} }
    const pb = playerBox();
    if (rectsOverlap(pb.x, pb.y, pb.w, pb.h, r.x - 36, r.y - 70, 72, 100)) collectTreasure();
  }
}
function collectTreasure() {
  try { sfxPlay('ringGet'); } catch (e) {}
  C.treasure.state = 'collected';
  C.awakened = true;
  C.aura = frames(1400);                                  // 2-4 golden aura (ringAuraMs 1400); the fight stays frozen
  try { showHint('小V的氣球雨傘變成「蒼穹守護傘」了！（不會損壞，但擋不住火）', 230); } catch (e) {}
  // SKYGUARD Batch B: then the 2-4 王權劍 awakening cut-in with the 蒼穹守護傘 art (chapter3-boss36-skyguard.js)
  try { if (B.skyguard) B.skyguard.startCutin(); } catch (e) {}
}
function resumeAfterAwakening() {
  // every combat deadline counted in frames moves by the frozen time, so nothing expired while frozen
  const dur = frameCount - (C.freezeFrom ?? frameCount);
  if (C.resistUntil > 0) C.resistUntil += dur;
  if (C.gunSince != null) C.gunSince += dur;
  if (C.pendingHint) C.pendingHint.at += dur;
  B.run('unfreeze', dur);
  C.frozenLog.push({ from: C.freezeFrom, frames: dur });
  C.freezeFrom = null;
  if (P.revealCounterHint) C.pendingHint = { msg: '💡 用火砲打爆 Boss 前面的紅色氫氣球！', at: frameCount + frames(3500) };
  B.setState('idle');
}

// ── Hooks ────────────────────────────────────────────────────────────────────────────────────────
B.hooks.boss.push(bossStep);
B.hooks.step.push(() => {
  if (C.aura > 0) C.aura--;
  if (frozen()) { stepSlide(); stepWet(); C.explosions.forEach(e => e.age++); C.explosions = C.explosions.filter(e => e.age < frames(P.explosion.ms)); return; }
  if (C.invulnMs > 0) C.invulnMs -= 1000 / 60;
  if (C.pendingHint && frameCount >= C.pendingHint.at) { try { showHint(C.pendingHint.msg, 220); } catch (e) {} C.pendingHint = null; }
  stepShots(); stepJet(); stepSlide(); stepWet();
  if (C.blockPose > 0) { C.blockPose--; player.c2Block = true; }
  C.explosions.forEach(e => e.age++);
  C.explosions = C.explosions.filter(e => e.age < frames(P.explosion.ms));
});
B.hooks.reset.push(() => {
  try { c34.wet = 0; c34.dryingWindStart = null; } catch (e) {}
  C.dryHint = false;
  Object.assign(C, { hp: P.maxHp, invulnMs: 0, awakened: false, firstDamage: false, treasure: null, patternIdx: 0, aim: null,
    aimLocked: null, sweep: null, shots: [], jet: null, explosions: [], wet: 0, slide: null, bossDamageLog: [], aura: 0, pendingHint: null,
    floats: [], shakeMs: 0, shakePower: 0, hitLog: [], resistUntil: -1, freezeFrom: null, frozenLog: [], heIgnored: [], blasts: [], attackLog: [], interrupts: [], gunSince: null, lockFrames: 0, sweep: null });
  B.boss.hurtMs = 0;
  for (const k of Object.keys(C.hits)) C.hits[k] = 0;
});
let prevState = null;
B.hooks.state.push(next => {
  if (prevState === 'stagger' && next !== 'stagger') C.resistUntil = frameCount + frames(P.staggerResistMs);   // A04
  prevState = next;
  if (next === 'dormant') { C.hp = P.maxHp; C.firstDamage = false; C.awakened = false; C.treasure = null; C.shots.length = 0; C.jet = null; }
  if (next === 'stagger' || next === 'defeated') { C.jet = null; B.boss.glow = null; }
});

// Wetness: same slowdown as 3-3 / 3-4 (C34.water.wetSpeed / wetHeight) while the 3-6 stage is active.
const motion = window.c34Motion;
window.c34Motion = function () {
  if (B.active() && C.wet > 0) return { move: C34.water.wetSpeed, height: C34.water.wetHeight, swim: false };
  return motion.apply(this, arguments);
};
const wetDraw = window.c34DrawWetStatus;
window.c34DrawWetStatus = function (cx) {
  if (!B.active()) return wetDraw.apply(this, arguments);
  if (C.wet <= 0) return;
  mirrorC34();
  try { c34Art.drop(player.x + player.w / 2 - cx, c34Art.landPose().top - 5, C.wet / C34.water.steps); } catch (e) {}
};
// dripping water / wind-dry animation on 小V (3-4 c34HeroWater.drips, drawn at his feet like the 3-4 hero layers)
{
  const dp = window.drawPlayer;
  window.drawPlayer = function (cx) {
    const r = dp.apply(this, arguments);
    if (B.active() && C.wet > 0) { mirrorC34(); try { c34HeroWater.drips(player.x + player.w / 2 - cx, player.y + player.h + 11); } catch (e) {} }
    return r;
  };
}
// the 3-4 art the wet display needs (drop gauge, drips, wind-dry frames) — loaded by 3-6 itself on the direct entry
let wetArt = null;
function prepareWetArt() {
  if (wetArt) return wetArt;
  const loader = window.AdventureAssetLoader;
  const want = new Set([...chapter3HeroWaterData.drips, ...chapter3HeroWaterData.windDry].flatMap(f => f.files));
  const list = [...c34Art.entries(false).filter(e => /wetness_drop/.test(e.path)), ...c34HeroWater.entries().filter(e => [...want].some(f => e.path.endsWith('/' + f)))];
  wetArt = Promise.all(list.map(async entry => {
    try {
      const pinned = p => new URL('../' + p, location.href).href;
      const { value } = await loader.load(loader.candidates(entry.path, [], pinned, GAME_VERSION), { priority: loader.Priority.SCENE }, b => loader.imageFromBlob(b));
      entry.apply(value);
    } catch (e) { try { entry.fail && entry.fail(); } catch (er) {} }
  }));
  return wetArt;
}
B.hooks.reset.push(() => { try { prepareWetArt(); } catch (e) {} });
B.hooks.step.push(() => { C.waterTick++; });
// Umbrella durability: 3-6 never consumes it (spec: no damage before awakening; 蒼穹守護傘 is unbreakable).
const consume = window.c2UmbConsume;
window.c2UmbConsume = function () { if (B.active()) return; return consume.apply(this, arguments); };

// Telegraph model (also exposed in debug so tests can compare it with the real attack direction)
function telegraph() {
  const s = B.boss.state;
  const fire = s === 'fireAim' || s === 'fireCharge', water = s === 'waterAim' || s === 'waterLock';
  if (!fire && !water) return null;
  const m = muzzle(fire ? 'fire' : 'water');
  const locked = s === 'fireCharge' || s === 'waterLock';
  let center;
  if (locked) center = C.aimLocked;
  else if (C.aim) center = barrel(fire ? 'fire' : 'water');
  else return null;
  return { kind: fire ? 'fire' : 'water', locked, muzzle: m, angles: fire ? sweepAngles(center) : [center],
    charge: locked ? Math.min(1, B.boss.t / Math.max(1, C.lockFrames)) : 0 };
}
B.hooks.step.push(() => {
  const g = onGun();
  if (g && !C.wasOnGun) C.gunSince = frameCount;                      // CB02-01 arrival grace starts here
  C.wasOnGun = g;
});

// ── CB03-05: approved effects and sounds reused for the same events ─────────────────────────────────
if (typeof SFX_DEFS === 'object' && !SFX_DEFS.b36H2Explosion) {
  // same file / volume / gap as the 3-5 hydrogen explosion (chapter3-temple.js c35Explosion)
  SFX_DEFS.b36H2Explosion = { path: 'chapter3/temple/sfx_hydrogen_explosion.mp3', vol: 0.72, minGapMs: 350, maxVoices: 1 };
  try { sfxLoad('b36H2Explosion'); } catch (e) {}
}
// P4-R01: approved 3-4 waterfall main-column frames for the Boss's water jet (4 of the 24, ~3 MB)
const JET_FRAMES = [];
['01', '07', '13', '19'].forEach((n, i) => { const im = new Image(); im.onload = () => { JET_FRAMES[i] = im; };
  im.src = resolveAdventureAssetSrc('rpg-dual-continent-test/chapter3-art/01_waterfall_main/waterfall_main_' + n + '.png'); });
// Patch 4 C: the formal 金色油管環 (same file the 2-4 橘子王 uses)
{ const im = new Image(); im.onload = () => { B.images.goldenRing = im; }; im.src = resolveAdventureAssetSrc('assets/bosses/orange-king/orange_king_golden_oil_ring.png'); }
const A48 = { sheet: 'ART-A48-V1-spritesheet.webp', flash: 'ART-A48-V1-fx-flash.webp', wave: 'ART-A48-V1-fx-shockwave.webp', sparks: 'ART-A48-V1-fx-sparks.webp' };
for (const [k, f] of Object.entries(A48)) B.loadArt('a48_' + k, f);
const A48_FRAME_MS = [55, 65, 75, 105, 130, 170, 200, 240];   // from the approved manifest (chapter3-temple-accident.js)
const A48_TOTAL = A48_FRAME_MS.reduce((a, b) => a + b, 0);
function a48Frame(ms) { for (const [i, d] of A48_FRAME_MS.entries()) { if (ms < d) return i; ms -= d; } return A48_FRAME_MS.length - 1; }
function drawBlast(b, cx) {
  // same drawing rule as the 3-5 drawBlast (frame sheet 4×2 of 512, anchor 256,256 + flash / wave / sparks)
  const im = B.images, at = { x: b.x - cx, y: b.y }, size = b.size;
  if (!B.ready('a48_sheet')) return false;
  const f = a48Frame(b.ms);
  ctx.save();
  ctx.drawImage(im.a48_sheet, f % 4 * 512, Math.floor(f / 4) * 512, 512, 512, at.x - size / 2, at.y - size / 2, size, size);
  for (const [k, start, end, mag] of [['a48_flash', 0, 110, .72], ['a48_wave', 120, 530, 1.30], ['a48_sparks', 65, 390, 1]]) {
    if (b.ms < start || b.ms >= end || !B.ready(k)) continue;
    const p = (b.ms - start) / (end - start), d = size * mag * (.66 + p * .52);
    ctx.globalAlpha = (1 - p) * .76; ctx.drawImage(im[k], at.x - d / 2, at.y - d / 2, d, d);
  }
  ctx.restore();
  return true;
}
B.hooks.step.push(() => { C.blasts.forEach(b => { b.ms += 16.667; }); C.blasts = C.blasts.filter(b => b.ms < A48_TOTAL); });
// Stagger read-out (programmatic, removable): dizzy stars over the hat + remaining-time ring while staggered
B.hooks.front.push(cx => {
  if (B.boss.state !== 'stagger') return;
  const t = B.boss.t, left = 1 - t / B.STATES.stagger.frames;
  // P0-02: the formal stagger head already has its dizzy stars → only the remaining-time ring, around that head
  const formal = rigOn();
  const top = formal ? (p => ({ x: p.x, y: p.y - 36 }))(B.rig.screen([183, -78])) : B.canvasToScreen(926, 40);
  ctx.save();
  if (!formal) for (let i = 0; i < 5; i++) {
    const a = t / 9 + i * Math.PI * 2 / 5, x = top.x - cx + Math.cos(a) * 70, y = top.y + 36 + Math.sin(a) * 16;
    ctx.fillStyle = '#ffe36b'; ctx.font = 'bold 22px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('★', x, y);
  }
  ctx.strokeStyle = 'rgba(120,200,255,.9)'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.arc(top.x - cx, top.y + 36, 92, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * left); ctx.stroke();
  ctx.restore();
});

// ── A03: QA judging view (?b36hits=1 or the QA button) ─────────────────────────────────────────────
let hitView = B.query.get('b36hits') === '1';
const RESULT = { hit: ['命中', '#4dff9a'], miss: ['未命中', '#ff5b6e'], invulnerable: ['無敵中（不扣血）', '#ffd36b'], stagger: ['命中：僵直', '#7fe6ff'],
  'stagger-active': ['僵直中（不延長）', '#ffd36b'], resist: ['抗性（無效）', '#ffd36b'], 'not-fighting': ['Boss 非戰鬥狀態', '#aaa'] };
B.hooks.front.push(cx => {
  if (!hitView) return;
  ctx.save();
  ctx.strokeStyle = '#ff4d6d'; ctx.lineWidth = 2; ctx.setLineDash([8, 5]); ctx.fillStyle = 'rgba(255,77,109,.10)';
  for (const sh of hurtShapes()) {
    ctx.beginPath();
    if (sh.type === 'circle') ctx.arc(sh.x - cx, sh.y, sh.r, 0, Math.PI * 2);
    else if (sh.type === 'rect') ctx.rect(sh.x - cx, sh.y, sh.w, sh.h);
    else { const a = Math.atan2(sh.b.y - sh.a.y, sh.b.x - sh.a.x);
      ctx.arc(sh.a.x - cx, sh.a.y, sh.r, a + Math.PI / 2, a - Math.PI / 2); ctx.arc(sh.b.x - cx, sh.b.y, sh.r, a - Math.PI / 2, a + Math.PI / 2); ctx.closePath(); }
    ctx.fill(); ctx.stroke();
  }
  ctx.setLineDash([]);
  { const h = hurtRect(); ctx.fillStyle = '#ff4d6d'; ctx.font = 'bold 12px sans-serif'; ctx.textAlign = 'left';
    ctx.fillText('Boss 受擊區（實際判定：頭、身體、雙臂）', h.x - cx + 4, h.y + 14); }
  // balloon hit circles (physics radius) — compare with the drawn balloon
  if (B.core) for (const b of B.core.S.balloons) { ctx.strokeStyle = 'rgba(255,255,255,.6)'; ctx.beginPath(); ctx.arc(b.x - cx, b.y, B36_PARAMS.balloons.r, 0, Math.PI * 2); ctx.stroke(); }
  for (const e of C.hitLog) {
    const age = frameCount - e.frame; if (age > 90) continue;
    const [label, col] = RESULT[e.result] || [e.result, '#fff'];
    ctx.globalAlpha = Math.max(0.25, 1 - age / 90);
    ctx.strokeStyle = col; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(e.x - cx, e.y, e.r, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = col; ctx.beginPath(); ctx.arc(e.x - cx, e.y, 3, 0, Math.PI * 2); ctx.fill();
    ctx.font = 'bold 13px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText((e.kind === 'h2' ? '氫爆 r=' : '氦爆 r=') + e.r + ' ' + label, e.x - cx, e.y - e.r - 6);
    if (e.result === 'miss') ctx.fillText('差 ' + e.gap + ' px', e.x - cx, e.y + e.r + 14);
  }
  ctx.restore();
});
B.actions.b05hits = () => { hitView = !hitView; };
B.hooks.panel.push(btn => '<br><b style="font-size:11px">判定</b> ' + btn('b05hits', hitView ? '判定顯示 ON' : '判定顯示 OFF'));

// ── Drawing (foreground layer; projectiles / FX have no formal art yet → plain QA shapes) ───────
function dashed(fn) { ctx.save(); ctx.setLineDash([6, 5]); fn(); ctx.restore(); }
B.hooks.front.push(cx => {
  const s = B.boss.state;
  // Patch 4 A03: same visual language as the 2-4 橘子王 warnings (spray-lane warning / lob prediction): soft glow,
  // round-capped dashed line 3 px [14, 10], a very faint band for the real hit width, ⚠ at the start, 120 ms blink.
  // Fire = orange-red, water = cyan. Tracking = steady and dimmer (dashes drift along the line); locked = brighter
  // and blinking. Exactly the angles / width the attack will use, starting at the drawn muzzle.
  const tele = telegraph();
  if (tele) {
    const m = tele.muzzle, fire = tele.kind === 'fire';
    const blink = Math.floor(B.boss.t * 16.667 / 120) % 2 === 0;
    const a0 = tele.locked ? (blink ? 1 : 0.6) : 0.65;
    const col = fire ? '255,128,64' : '130,228,255', glow = fire ? 'rgba(255,90,40,0.75)' : 'rgba(70,200,255,0.75)';
    ctx.save();
    ctx.lineCap = 'round'; ctx.lineWidth = 3; ctx.setLineDash([14, 10]);
    ctx.lineDashOffset = tele.locked ? 0 : -(frameCount * 1.2) % 24;
    ctx.shadowColor = glow; ctx.shadowBlur = 8;
    if (fire) {
      for (const a of tele.angles) {                      // three sweep lines (one per shot)
        const ex = m.x + Math.cos(a) * 1400, ey = m.y + Math.sin(a) * 1400;
        ctx.strokeStyle = 'rgba(' + col + ',' + a0 + ')';
        ctx.beginPath(); ctx.moveTo(m.x - cx, m.y); ctx.lineTo(ex - cx, ey); ctx.stroke();
      }
    } else {
      const a = tele.angles[0], hw = P.water.width / 2, L = P.water.length;
      ctx.translate(m.x - cx, m.y); ctx.rotate(a);
      ctx.shadowBlur = 0; ctx.fillStyle = 'rgba(' + col + ',' + (tele.locked ? 0.14 : 0.07) + ')';
      ctx.fillRect(0, -hw, L, hw * 2);                    // the jet's real width
      ctx.shadowBlur = 8; ctx.strokeStyle = 'rgba(' + col + ',' + a0 + ')';
      for (const y of [-hw, hw]) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(L, y); ctx.stroke(); }
    }
    ctx.restore();
    // ⚠ at the start of the warning, just past the muzzle (橘子王 style: outlined glyph, blinking when locked)
    { const a = tele.angles[Math.floor(tele.angles.length / 2)], wx = m.x + Math.cos(a) * 46 - cx, wy = m.y + Math.sin(a) * 46;
      ctx.save(); ctx.font = 'bold 24px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(60,30,10,0.6)'; ctx.strokeText('⚠', wx, wy);
      ctx.fillStyle = 'rgba(' + col + ',' + Math.min(1, a0 + 0.1) + ')'; ctx.fillText('⚠', wx, wy); ctx.restore(); }
    ctx.save();
    // muzzle charge glow while locked (grows until the shot)
    if (tele.locked) {
      const k = tele.charge, r = 14 + 30 * k;
      const g = ctx.createRadialGradient(m.x - cx, m.y, 2, m.x - cx, m.y, r);
      const col = tele.kind === 'fire' ? '255,120,40' : '90,220,255';
      g.addColorStop(0, 'rgba(255,255,240,' + (0.5 + 0.5 * k).toFixed(2) + ')'); g.addColorStop(0.45, 'rgba(' + col + ',' + (0.35 + 0.5 * k).toFixed(2) + ')'); g.addColorStop(1, 'rgba(' + col + ',0)');
      ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = g; ctx.beginPath(); ctx.arc(m.x - cx, m.y, r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }
  if (C.jet && C.jet.end) {
    // P4-R01: the jet uses the approved 3-4 waterfall main-column texture (the Boss's own water-jet art is not
    // delivered yet), turned to the attack direction and scrolled along it so the water flows out of the gun.
    // Clipped to exactly the hit width (P.water.width) and length; it starts at the drawn muzzle.
    const m = muzzle('water'), a = C.jet.dir, hw = P.water.width / 2, L = P.water.length;
    const fr = JET_FRAMES.filter(Boolean);
    ctx.save(); ctx.translate(m.x - cx, m.y); ctx.rotate(a);
    if (fr.length) {
      const t = frameCount * 16.667, im = fr[Math.floor(t / 90) % fr.length];
      // opaque core ≈ 270 of 724 px → core ≈ 60 % of the hit width, the texture's translucent spray fills the rest
      const w = P.water.width * 724 / 270 * 0.75, h = w * 2160 / 724, scroll = (t * 0.9) % h;
      ctx.beginPath(); ctx.rect(0, -hw, L, hw * 2); ctx.clip();
      ctx.rotate(-Math.PI / 2);                              // texture flows "down" → along the jet
      for (let y = scroll - h; y < L; y += h) ctx.drawImage(im, -w / 2, y, w, h + 0.5);
      ctx.globalAlpha = 0.55;                                 // second, faster layer offset sideways: depth / turbulence
      for (let y = scroll * 1.7 % h - h; y < L; y += h) ctx.drawImage(fr[(Math.floor(t / 90) + 2) % fr.length], -w / 2 * 1.25, y, w * 1.25, h + 0.5);
      ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.16;
      for (let y = scroll * 2.3 % h - h; y < L; y += h) ctx.drawImage(im, -w / 2 * 0.45, y, w * 0.45, h + 0.5);
    } else {                                                   // texture not loaded yet: plain fallback
      ctx.fillStyle = 'rgba(120,215,255,.8)'; ctx.fillRect(0, -hw, L, hw * 2);
    }
    ctx.restore();
  }
  for (const sh of C.shots) drawFireBall(sh, cx);
  const r = C.treasure;
  if (r && r.state !== 'collected') {
    // Patch 4 C: the existing formal 金色油管環 art (2-4), drawn with the 2-4 rule: breathing gold glow behind it,
    // slow flip while flying, gentle bob on the ground; plus a guide beam so 小V finds it
    const t = frameCount * 16.667, bob = r.state === 'grounded' ? Math.sin(t / 220) * 4 : 0;
    const x = r.x - cx, y = r.y + bob, im = B.images.goldenRing;
    if (r.state === 'grounded') {
      const pulse = 0.35 + 0.25 * Math.sin(t / 160);
      const g = ctx.createLinearGradient(x, 0, x, y);
      g.addColorStop(0, 'rgba(255,236,150,0)'); g.addColorStop(1, 'rgba(255,236,150,' + pulse.toFixed(2) + ')');
      ctx.save(); ctx.fillStyle = g; ctx.fillRect(x - 22, 0, 44, y); ctx.restore();
    }
    if (im && typeof ORANGE_KING_GOLDEN_RING_SRC === 'object') {
      const S = ORANGE_KING_GOLDEN_RING_SRC, sc = 0.15, rr = Math.max(S.opaque[2] - S.opaque[0], S.opaque[3] - S.opaque[1]) * sc * 0.75;
      const pulse = 0.45 + 0.3 * Math.sin(t / 160);
      ctx.save();
      const gr = ctx.createRadialGradient(x, y, 4, x, y, rr);
      gr.addColorStop(0, 'rgba(255,240,150,' + pulse.toFixed(2) + ')'); gr.addColorStop(1, 'rgba(255,220,80,0)');
      ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(x, y, rr, 0, Math.PI * 2); ctx.fill();
      ctx.translate(x, y); if (r.state === 'flying') ctx.rotate(Math.sin(t / 90) * 0.5);
      ctx.drawImage(im, -S.cx * sc, -S.cy * sc, S.w * sc, S.h * sc);
      ctx.restore();
    }
  }
  if (C.aura > 0 || C.awakened) {
    ctx.save();
    ctx.globalAlpha = C.aura > 0 ? 0.55 : 0.18;
    ctx.strokeStyle = '#9fe0ff'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(player.x + player.w / 2 - cx, player.y + player.h / 2, player.w * 0.9, player.h * 0.7, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }
  if (B.query.get('bossdebug') === '1') {
    const h = hurtRect();
    ctx.save(); ctx.strokeStyle = '#ff4d6d'; ctx.lineWidth = 2; ctx.strokeRect(h.x - cx, h.y, h.w, h.h);
    ctx.fillStyle = '#ff4d6d'; ctx.font = 'bold 12px monospace'; ctx.fillText('Boss 受傷判定（氫氣爆炸）', h.x - cx + 4, h.y + 14); ctx.restore();
  }
});
// P4-R08: explosions are event effects — drawn above the free balloons (frontTop z 20), under the HUD
const drawBlastLayer = cx => {
  for (const b of C.blasts) drawBlast(b, cx);
  for (const e of C.explosions) {
    if (e.kind === 'h2' && B.ready('a48_sheet')) continue;   // formal A48 visual drawn above
    if (e.kind === 'he' && B.ready('pop_0')) continue;       // formal BOSS-C helium pop drawn by B03 (radius: QA judging view)
    const p = e.age / frames(P.explosion.ms);
    ctx.save();
    ctx.globalAlpha = 1 - p;
    ctx.fillStyle = e.kind === 'h2' ? 'rgba(255,120,40,.55)' : 'rgba(110,180,255,.5)';
    ctx.beginPath(); ctx.arc(e.x - cx, e.y, e.r * (0.5 + 0.5 * p), 0, Math.PI * 2); ctx.fill();
    dashed(() => { ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(e.x - cx, e.y, e.r, 0, Math.PI * 2); ctx.stroke(); });
    ctx.restore();
  }
};
drawBlastLayer.z = 20;
B.hooks.frontTop.push(drawBlastLayer);
// ── B05: hit feedback timers, float texts, world shake (2-4 橘子王 rule) ───────────────────────────
B.hooks.step.push(() => {
  const dt = 16.667;
  if (frozen()) return;                                // Patch 4 C: flash / shake timers stop too
  if (B.boss.hurtMs > 0) B.boss.hurtMs = Math.max(0, B.boss.hurtMs - dt);
  if (C.shakeMs > 0) { C.shakeMs -= dt; if (C.shakeMs <= 0) { C.shakeMs = 0; C.shakePower = 0; } }
  C.floats.forEach(f => { f.ms += dt; f.y -= 0.6; });
  C.floats = C.floats.filter(f => f.ms < 900);
});
const drawFloats = () => {
  for (const f of C.floats) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - f.ms / 900);
    ctx.font = 'bold 22px sans-serif'; ctx.textAlign = 'center'; ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(0,0,0,0.7)'; ctx.strokeText(f.text, f.x, f.y);
    ctx.fillStyle = f.color; ctx.fillText(f.text, f.x, f.y);
    ctx.restore();
  }
};
drawFloats.z = 25;
B.hooks.frontTop.push(drawFloats);
{
  const orig = window.getOrangeKingShakeOffset;
  if (typeof orig === 'function') window.getOrangeKingShakeOffset = function () {
    if (!B.active()) return orig.apply(this, arguments);
    if (C.shakeMs <= 0 || gameState !== 'playing') return null;
    const p = C.shakePower;
    return { x: (Math.random() * 2 - 1) * p, y: (Math.random() * 2 - 1) * p * 0.6 };   // same formula as 2-4
  };
}
let hpFade = 1;
B.hooks.overlay.push(() => {
  if (B.bossPose().growth < 1 || (B.hudHidden && B.hudHidden())) return;   // entrance: name + HP bar appear at 'ready'
  // HP bar (same placement idea as the 橘子王 bar: top centre)
  const w = 300, x = (CANVAS_W - w) / 2, y = 66;
  // P4-R08: when 小V (with the umbrella above his head) is up behind the bar — vent hover / glide — the bar fades to
  // 35 % so he stays visible; it stays the top layer.
  const px = player.x - cameraX, under = px + player.w > x - 4 && px < x + w + 4 && player.y - 34 < y + 30 && player.y + player.h > y - 4;
  hpFade += ((under ? 0.35 : 1) - hpFade) * 0.2;
  ctx.save();
  ctx.globalAlpha = hpFade;
  ctx.fillStyle = 'rgba(20,10,30,.75)'; ctx.fillRect(x - 4, y - 4, w + 8, 18);
  ctx.fillStyle = C.invulnMs > 0 ? '#fff' : '#b45cff'; ctx.fillRect(x, y, w * C.hp / P.maxHp, 10);
  ctx.strokeStyle = '#e0c27a'; ctx.strokeRect(x - 4, y - 4, w + 8, 18);
  ctx.fillStyle = '#fff'; ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('詐術師 ' + C.hp + ' / ' + P.maxHp + (C.awakened ? '　☂ 蒼穹守護傘' : ''), CANVAS_W / 2, y + 26);
  ctx.restore();
});
B.hooks.status.push(list => { if (off) list.push('戰鬥關閉'); if (frameCount < C.resistUntil) list.push('氦氣抗性 ' + ((C.resistUntil - frameCount) / 60).toFixed(1) + 's'); });
B.hooks.debug.push(() => ({
  combat: {
    hp: C.hp, maxHp: P.maxHp, awakened: C.awakened, treasure: C.treasure && C.treasure.state, wet: C.wet,
    shots: C.shots.map(s => ({ x: Math.round(s.x), y: Math.round(s.y), vx: +s.vx.toFixed(2), vy: +s.vy.toFixed(2) })),
    jet: C.jet ? { dir: C.jet.dir, blockedAt: C.jet.blockedAt || null } : null, aim: C.aim, aimLocked: C.aimLocked,
    explosions: C.explosions.length, hits: Object.assign({}, C.hits), slide: !!C.slide, damageLog: C.bossDamageLog.slice(),
    muzzles: { fire: muzzle('fire'), water: muzzle('water') }, hurt: hurtRect(), off,
    feedback: { hurtMs: B.boss.hurtMs, floats: C.floats.map(f => f.text), shakeMs: C.shakeMs },
    hitLog: C.hitLog.slice(), hitView, resist: Math.max(0, C.resistUntil - frameCount), heIgnored: C.heIgnored.slice(), current: C.current, enhanced: !!C.enhanced, lockFrames: C.lockFrames, turretExtended: !!C.turretExtended, onGun: onGun(),
    telegraph: (t => t && { kind: t.kind, locked: t.locked, angles: t.angles.map(a => +a.toFixed(4)), charge: +t.charge.toFixed(2) })(telegraph()),
    attackLog: C.attackLog.slice(), interrupts: C.interrupts.slice(), sweepLeft: C.sweep ? C.sweep.left : 0,
  },
}));
// QA panel buttons (each attack can be tested on its own)
Object.assign(B.actions, {
  b02fire: () => { startAttack('fire'); },
  b02sweep: () => { startAttack('fireSweep'); },
  b02sweep5: () => { startAttack('fireSweep', { enhanced: true }); },
  b02water: () => { startAttack('water'); },
  b02h2: () => { const h = hurtRect(); explode(h.x + h.w / 2, h.y + h.h * 0.6, 'h2', 'qa'); },
  b02he: () => { const h = hurtRect(); explode(h.x + h.w / 2, h.y + h.h * 0.6, 'he', 'qa'); },
  b02hp: () => { C.hp = P.maxHp; C.firstDamage = false; C.awakened = false; C.treasure = null; },
});
B.hooks.panel.push(btn => '<br><b style="font-size:11px">B02</b> ' + btn('b02fire', '單發') + btn('b02sweep', '掃射3') + btn('b02sweep5', '掃射5')
  + btn('b02water', '水柱') + btn('b02h2', '氫爆') + btn('b02he', '氦爆') + btn('b02hp', 'HP重置'));
B.combat = { prepareWetArt, P, C, frozen, JET_FRAMES, explode, damageBoss, hurtRect, hurtShapes, hurtGap, muzzle, wetPlayer, bossFighting, telegraph, startAttack, onGun, interrupt };
B.renderPanel();
})();
