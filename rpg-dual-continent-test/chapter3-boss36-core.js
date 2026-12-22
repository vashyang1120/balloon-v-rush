// Chapter 3-6 — B03 Core Gameplay (low gravity, floating balloons, cannon turrets, equipment, drops).
// Loaded after chapter3-boss36.js and chapter3-boss36-combat.js; does nothing outside the 3-6 QA entry.
// Spec: docs/development/chapter3-boss36/DESIGN.md §B03. Every number below is a provisional parameter.
(() => {
'use strict';
const B = window.B36;
if (!B || !B.combat) return;
const P = window.B36_PARAMS;

Object.assign(P, {
  lowGravity: 0.5,          // 3-6 only: gravity × 0.5
  jumpApexMul: 1.15,        // Patch 1: in low gravity 小V jumps a little higher (apex ×1.15), not fully compensated
  balloons: {
    count: 8, redShare: 0.5,                 // initial balance: 8, half red (hydrogen) half blue (helium)
    rise: 1.15, wobblePx: 5, spawnGapMs: 700, minSpacingX: 80, xMin: 40, xMax: 920,
    w: 46, h: 53, r: 21, grabPadX: 26, grabPadY: 30, seed: 3606,
  },
  // poseScale (producer 2026-12-14): the hanging pose is scaled so 小V's head (hair top → chin) matches the idle umbrella
  // art in game: idle 317 src px × 0.1225 = 38.8 px, float 144 src px × 0.2317 = 33.4 px → × 1.16 (anchored at the hand)
  hang: { string: 14, ceilingHandY: 56, regrabFrames: 24, poseScale: 1.16 },
  turret: { fireGapMs: 260, shellSpeed: 10.5, shellGravity: 0.16, shellR: 6, aimKeyPx: 6, aimTouchMul: 1.6, grabPadY: 96,
    // Boss direct hit: shells pass through the background Boss (no HP, "無效" shown at most this often)
    directPuffGapMs: 600,
    cannonScale: 0.18,      // P0-01 V1 display scale: base 596 px → 107 px wide, 83 px tall (beside a 114 px 小V)
    shellDrawPx: 22,        // projectile art drawn this size (physics radius shellR unchanged)
    reticlePx: 40,
    // HERO-TURRET Integration V1.0 (producer): no more 360°. The left gun fires to the right, the right gun to the left;
    // from the line toward the arena centre: up to 65° up and 65° down (a 130° fan). Aim stays continuous inside it;
    // outside it the aim is held on the nearest legal angle. Guns stay where they are.
    arcUpDeg: 65, arcDownDeg: 65,
  },
  // HERO-TURRET-V1.4.1: 小V's near-side operating poses, drawn in front of the barrel (base → barrel → 小V).
  // Pose by the real aim (positive = up, relative to the gun's facing): > 15° UP, −15°…15° HORIZONTAL, < −15° DOWN.
  // Art faces right; the right gun mirrors it. Scale = the manifest's common scale (0.145).
  // V1.1 (producer): the barrel ART no longer follows the aim. Each pose is a fixed assembly — barrel shown at a fixed
  // angle (from the approved V1.4.1 composition preview) and 小V placed so his grip anchor sits on that barrel's handle.
  // The angles are where the P0-01 handle meets each pose's grip height (hand gap < 0.4 px); they reproduce the preview's
  // relative placement (UP ≈ 27 px forward, DOWN ≈ 9 px back). The real aim, reticle and shell direction stay continuous.
  heroTurret: { scale: 0.145, upDeg: 15, downDeg: -15, displayDeg: { up: 35, horizontal: 0, down: -14 }, soleDy: 0 },
  drops: { kinds: ['balloon', 'coin', 'bandage'], lifeMs: 8000, blinkMs: 2500, coin: 3, landXMin: 200, landXMax: 760 },
});

const ART = {
  red: 'balloon_hydrogen_red.webp', blue: 'balloon_helium_blue.webp', floatPose: 'xiaov_balloon_float_v1.webp',
};
for (const [k, f] of Object.entries(ART)) B.loadArt('core_' + k, f);
// ── A02 formal art (2026-12-13) ─────────────────────────────────────────────────────────────────────
// BOSS-A03 V1.1 (approved_scale_formal_assets): large red / blue balloons, string included, canvas 272×420.
// Scale rule from its manifest: body height = 0.52 × 小V visible height, body ≈ 225 px in the art.
// 小V visible height: hero_idle.png alpha rows 13…401 of a 410 px canvas drawn 120 px tall (getHeroDrawRect, idle).
const XV_VISIBLE_H = 120 * (401 - 13) / 410;                    // ≈ 113.6 px
const A03 = { dir: 'boss36/A03-V1.1/', scale: XV_VISIBLE_H * 0.52 / 225, body: [136.5, 149], grip: [151, 397], w: 272, h: 420 };
B.loadArt('a03_red', A03.dir + 'balloon_red_large.png'); B.loadArt('a03_blue', A03.dir + 'balloon_blue_large.png');
// BOSS-C helium pop V1.1 (same canvas / anchors as A03): 6 frames, 275 ms, no loop
const POP = { dir: 'boss36/C-helium-pop-V1.1/', ms: [30, 35, 55, 65, 60, 30] };
POP.ms.forEach((_, i) => B.loadArt('pop_' + i, POP.dir + 'frame-0' + (i + 1) + '.png'));
const a03Ready = () => B.ready('a03_red') && B.ready('a03_blue');
const gripDy = () => a03Ready() ? (A03.grip[1] - A03.body[1]) * A03.scale : P.balloons.r + P.hang.string - 4;
const gripDx = () => a03Ready() ? (A03.grip[0] - A03.body[0]) * A03.scale : 0;
const ICONS = { balloon: 'assets/adventure/items/balloon_260_blue.png', coin: 'assets/adventure/ui/items/item_coin.png', bandage: 'assets/adventure/ui/items/item_bandage.png' };
const icons = {};
for (const [k, path] of Object.entries(ICONS)) { const im = new Image(); im.src = resolveAdventureAssetSrc(path); icons[k] = im; }

// ── P0-01 V1 formal cannon (PM art review PASS, 2026-12-13) ────────────────────────────────────────
// Anchors from boss36/P0-01-V1/manifest.json (local PNG pixels, x right, y down). The same art serves both guns;
// it is mirrored for a left-facing barrel. charge_ring.png is delivered but has no matching mechanic → not used.
const CANNON = {
  dir: 'boss36/P0-01-V1/',
  base: { file: 'base.png', w: 596, h: 461, mount: [298, 128], ground: [298, 445] },
  barrel: { file: 'barrel.png', w: 597, h: 425, pivot: [305, 180], muzzle: [548, 184], grip: [141, 371] },
  projectile: { file: 'projectile.png', w: 243, h: 253, center: [121, 126] },
  reticle: { file: 'reticle.png', w: 277, h: 277, center: [138, 138] },
};
for (const k of ['base', 'barrel', 'projectile', 'reticle']) B.loadArt('cannon_' + k, CANNON.dir + CANNON[k].file);
const cannonImg = k => B.ready('cannon_' + k) ? B.images['cannon_' + k] : null;

// ── State ────────────────────────────────────────────────────────────────────────────────────────
const S = {
  balloons: [], spawnAt: 0, rng: null, serial: 0, hold: null, turret: null, shells: [], drops: [], dropIdx: 0,
  zWas: false, regrab: 0, pops: [], stash: null, boss: 0, log: { pops: [], bossDirect: 0, autoRelease: 0, forced: [] },
  spawner: true, testBoots: false,
};
function mulberry(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const frames = m => Math.round(m * 60 / 1000);
const turrets = () => platforms.filter(p => p.b36Turret);

// ── Floating balloons ────────────────────────────────────────────────────────────────────────────
function spawnBalloon(force) {
  const c = P.balloons, alive = S.balloons;
  const red = alive.filter(b => b.kind === 'red').length, want = Math.round(c.count * c.redShare);
  // alternate colours while both are under their share (initial balance: half red / half blue)
  const redNeed = red < want, blueNeed = (alive.length - red) < c.count - want;
  const kind = force?.kind || (redNeed && blueNeed ? (S.serial % 2 ? 'blue' : 'red') : redNeed ? 'red' : 'blue');
  let x = force?.x;
  for (let i = 0; x == null && i < 20; i++) {
    const t = c.xMin + S.rng() * (c.xMax - c.xMin);
    if (alive.every(b => b.y < CANVAS_H - 150 || Math.abs(b.x - t) >= c.minSpacingX)) x = t;
  }
  if (x == null) return null;
  const b = { id: ++S.serial, kind, x, baseX: x, y: force?.y ?? CANVAS_H + c.h, phase: S.rng() * Math.PI * 2, held: false };
  alive.push(b);
  return b;
}
const frozen = () => !!(B.combat && B.combat.frozen && B.combat.frozen());   // Patch 4 C: awakening wait
function stepBalloons() {
  const c = P.balloons, fz = frozen();
  // no balloons during the formal entrance (they start with the fight)
  if (!fz && S.spawner && !(B.inputLocked && B.inputLocked()) && S.balloons.length < c.count && frameCount >= S.spawnAt) { if (spawnBalloon()) S.spawnAt = frameCount + frames(c.spawnGapMs); }
  for (const b of S.balloons) {
    if (fz && !b.held) continue;                       // floating balloons stop; a held one still lifts 小V
    b.y -= c.rise;
    if (!b.held) { b.phase += 0.03; b.x = b.baseX + Math.sin(b.phase) * c.wobblePx; }
  }
  // fly out of the top → recycle
  S.balloons = S.balloons.filter(b => b.held || b.y > -c.h * 1.5);
}
const balloonHit = (b, x, y, r) => (b.x - x) ** 2 + (b.y - y) ** 2 <= (P.balloons.r + r) ** 2;

// ── Grab / release (CB03-02: one action key — Z ／ 手機「砍」 — toggles the gun; no separate release key) ─
function zDown() { if (B.inputLocked && B.inputLocked()) return false; return !!(keys['KeyZ'] || mobileBtn.attack); }   // B04: no grabbing during the entrance
function drawGrabPrompt(g,x,y,touch){
 const label=touch?'點攻擊鍵抓氣球 ↑':'按 Z 抓氣球 ↑';
 g.save();g.font='bold 17px sans-serif';g.textAlign='center';g.textBaseline='middle';
 const w=g.measureText(label).width+30,a=Math.max(8,Math.min(952-w,x-w/2)),b=y<116?y+43:y-78;
 g.beginPath();g.roundRect(a,b,w,36,16);g.fillStyle='#251849';g.fill();g.lineWidth=2;g.strokeStyle='#ffd764';g.stroke();g.fillStyle='#ffed9a';g.fillText(label,a+w/2,b+19);
 g.beginPath();g.arc(x,y,31+2*Math.sin(frameCount/6),0,Math.PI*2);g.stroke();g.restore()
}
function nearestBalloon() {
  const c = P.balloons, px = player.x - c.grabPadX, pw = player.w + c.grabPadX * 2, py = player.y - c.grabPadY - c.h, ph = player.h + c.grabPadY;
  let best = null, bd = 1e9;
  for (const b of S.balloons) {
    if (b.held || !rectsOverlap(px, py, pw, ph, b.x - c.w / 2, b.y - c.h / 2, c.w, c.h)) continue;
    const d = Math.abs(b.x - (player.x + player.w / 2)) + Math.abs(b.y - player.y);
    if (d < bd) { bd = d; best = b; }
  }
  return best;
}
function turretInReach() {
  return turrets().find(t => player.x + player.w > t.x && player.x < t.x + t.w && player.y + player.h <= t.y + 6 && player.y + player.h >= t.y - P.turret.grabPadY) || null;
}
function grabBalloon(b) {
  b.held = true; S.hold = b; player.vx = 0; player.onGround = false;
  b.y = player.y - gripDy();                           // the balloon comes to the hand (its string grip = 小V's hand)
  try { sfxPlay('balloonPickup'); } catch (e) {}
}
function releaseBalloon(why) {
  if (!S.hold) return;
  S.hold.held = false; S.hold.baseX = S.hold.x; S.hold.phase = 0;
  S.hold = null; S.regrab = P.hang.regrabFrames;
  player.vy = 0;
  if (why === 'ceiling') S.log.autoRelease++;
}
function grabTurret(t) {
  releaseBalloon('turret');
  S.turret = { p: t, side: t.b36Turret, fireAt: frameCount + 10, aim: null, lastDir: null };
  const h = B.combat.hurtRect();
  S.turret.aim = { x: h.x + h.w / 2, y: h.y + h.h * 0.55 };
}
function releaseTurret(why) {
  if (!S.turret) return;
  S.turret = null;
  if (why) S.log.forced.push(why);
}
function releaseAll(why) { if (S.hold) { releaseBalloon(why); S.log.forced.push(why); } releaseTurret(why); }
B.hooks.playerHit.push(kind => releaseAll('boss-' + kind));   // Boss attacks (fire / water / hydrogen) force release

function turretPivot(t) {
  // the barrel pivot sits on the base mount; the base stands on the ledge (manifest ground anchor)
  const k = P.turret.cannonScale, B0 = CANNON.base;
  return { x: t.x + t.w / 2 + (B0.mount[0] - B0.ground[0]) * k, y: t.y - (B0.ground[1] - B0.mount[1]) * k };
}
// The fan: elevation e (degrees, + up) measured from the gun's facing (left gun → right, right gun → left).
const gunFacing = t => (t.b36Turret === 'right' ? -1 : 1);
function elevOf(t, dir) { const f = gunFacing(t); return Math.atan2(-Math.sin(dir), f * Math.cos(dir)) * 180 / Math.PI; }
function dirOf(t, e) { const r = e * Math.PI / 180, f = gunFacing(t); return Math.atan2(-Math.sin(r), f * Math.cos(r)); }
function clampElev(e) { return Math.max(-P.turret.arcDownDeg, Math.min(P.turret.arcUpDeg, e)); }
// The reticle stays on screen by moving it back along its own ray (never x / y separately, which would bend the angle;
// at an edge an arrow key then keeps turning the barrel toward the limit instead of sticking).
function keepAimOnScreen(T) {
  const p = turretPivot(T.p), vx = T.aim.x - p.x, vy = T.aim.y - p.y, d = Math.hypot(vx, vy); if (d < 1) return;
  const ux = vx / d, uy = vy / d, m = 2;
  const lim = Math.min(ux > 0 ? (CANVAS_W - m - p.x) / ux : ux < 0 ? (m - p.x) / ux : Infinity, uy > 0 ? (CANVAS_H - m - p.y) / uy : uy < 0 ? (m - p.y) / uy : Infinity);
  if (d > lim) { T.aim.x = p.x + ux * lim; T.aim.y = p.y + uy * lim; }
}
// Clamp the aim to the fan: the aim point is moved onto the nearest legal ray at the same distance, so the barrel,
// the warning / reticle, the muzzle and the shell direction all agree. Behind the gun → the nearer limit.
function aimDir(T) {
  const p = turretPivot(T.p), dx = T.aim.x - p.x, dy = T.aim.y - p.y, d = Math.hypot(dx, dy);
  if (d < 1) return T.lastDir ?? dirOf(T.p, 0);
  const e = elevOf(T.p, Math.atan2(dy, dx)), ec = clampElev(e);
  const dir = dirOf(T.p, ec);
  if (ec !== e) { T.aim.x = p.x + Math.cos(dir) * d; T.aim.y = p.y + Math.sin(dir) * d; T.clamped = (T.clamped || 0) + 1; }
  T.elev = ec;
  return (T.lastDir = dir);
}
// A barrel point (local art pixels) → world, for a barrel pointing along dir. The art points right; a left-facing
// barrel is the mirrored art rotated by (π − dir), so the hose always hangs below.
function barrelPoint(t, dir, pt) {
  const p = turretPivot(t), k = P.turret.cannonScale, Bl = CANNON.barrel;
  const lx = (pt[0] - Bl.pivot[0]) * k, ly = (pt[1] - Bl.pivot[1]) * k;
  const mirror = Math.cos(dir) < 0, th = mirror ? Math.PI - dir : dir;
  const rx = lx * Math.cos(th) - ly * Math.sin(th), ry = lx * Math.sin(th) + ly * Math.cos(th);
  return { x: p.x + (mirror ? -rx : rx), y: p.y + ry };
}
// CB03-01: the muzzle turns with the barrel (manifest muzzle anchor); a shell never starts inside a platform
function turretMuzzle(t, dir) {
  if (dir == null) return turretPivot(t);
  const r = P.turret.shellR; let { x, y } = barrelPoint(t, dir, CANNON.barrel.muzzle);
  const inside = () => platforms.some(q => x + r > q.x && x - r < q.x + q.w && y + r > q.y && y - r < q.y + (q.h || 22));
  for (let i = 0; i < 40 && inside(); i++) { x += Math.cos(dir) * 2; y += Math.sin(dir) * 2; }
  return { x, y };
}
const turretGrip = (t, dir) => barrelPoint(t, dir, CANNON.barrel.grip);
// the barrel direction shown for a gun in use (V1.1: one fixed angle per pose, chosen by the real aim)
function shownDir(T) { const e = T.elev != null ? T.elev : (aimDir(T), T.elev); return dirOf(T.p, P.heroTurret.displayDeg[heroPoseOf(e)]); }
function stepTurret() {
  const T = S.turret, t = T.p, cfg = P.turret;
  // HERO-TURRET: 小V faces the way his gun fires; his feet stand where the operating pose puts them (heroTurretPlace)
  aimDir(T);
  player.facingRight = gunFacing(t) > 0;                                             // (placement: fixed per pose)
  const pl = heroTurretPlace(t, T.elev || 0);
  player.x = pl.soleX - player.w / 2;
  player.y = t.y - player.h; player.vx = player.vy = 0; player.onGround = true;
  // keyboard aim (mouse / touch are event driven below)
  // keyboard arrows; on phones the 360° aim stick replaces ◀▶ while on the gun (chapter3-boss36-scene.js)
  if (keys['ArrowLeft']) T.aim.x -= cfg.aimKeyPx;
  if (keys['ArrowRight']) T.aim.x += cfg.aimKeyPx;
  if (keys['ArrowUp']) T.aim.y -= cfg.aimKeyPx;
  if (keys['ArrowDown']) T.aim.y += cfg.aimKeyPx;
  aimDir(T);                                                                         // held inside the 130° fan
  keepAimOnScreen(T);
  // automatic continuous fire, unlimited ammo (not while the fight is frozen for the awakening ring)
  if (frozen()) return;
  if (frameCount >= T.fireAt) {
    const dir = aimDir(T), m = turretMuzzle(t, shownDir(T));                         // visible muzzle, real aim direction
    S.shells.push({ x: m.x, y: m.y, vx: Math.cos(dir) * cfg.shellSpeed, vy: Math.sin(dir) * cfg.shellSpeed, r: cfg.shellR, age: 0, dir, side: T.side });
    T.fireAt = frameCount + frames(cfg.fireGapMs);
    T.shots = (T.shots || 0) + 1;
    try { sfxPlay('cannonFire'); } catch (e) {}
  }
}
// Producer 2026-12-14: the Boss's fire balls also pop free balloons — even the one 小V is holding (he drops).
// Red (hydrogen) → explosion that hurts 小V if he is in it, never the Boss; blue (helium) → pop only (no stagger,
// no damage). Same pop log / explosion art and sounds as 小V's shells. The water jet passes through balloons.
function popByBossFire(b) {
  if (S.hold === b) releaseBalloon('boss-fire-pop');
  const i = S.balloons.indexOf(b); if (i >= 0) S.balloons.splice(i, 1);
  S.log.pops.push({ kind: b.kind, x: Math.round(b.x), y: Math.round(b.y), frame: frameCount, by: 'boss-fire' });
  B.combat.explode(b.x, b.y, b.kind === 'red' ? 'h2' : 'he', 'boss');
}
function stepShells() {
  const h = B.combat.hurtRect();
  for (const s of S.shells) {
    s.age++; s.vy += P.turret.shellGravity; s.x += s.vx; s.y += s.vy;
    const hitB = S.balloons.find(b => !b.held && balloonHit(b, s.x, s.y, s.r));
    if (hitB) {
      // pop → one explosion at the balloon; explosions never pop other balloons (no chains)
      S.balloons.splice(S.balloons.indexOf(hitB), 1);
      S.log.pops.push({ kind: hitB.kind, x: Math.round(hitB.x), y: Math.round(hitB.y), frame: frameCount });
      B.combat.explode(hitB.x, hitB.y, hitB.kind === 'red' ? 'h2' : 'he', 'shell');
      s.dead = true; continue;
    }
    // Direct hit on the Boss: no HP (rule kept). CB03-01: the Boss is in the background layer, so shells pass through
    // instead of being absorbed — otherwise the Boss body (which covers the space between both guns) blocked most shots.
    if (!s.touchedBoss && B.combat.bossFighting() && rectsOverlap(s.x - s.r, s.y - s.r, s.r * 2, s.r * 2, h.x, h.y, h.w, h.h) && s.age > 6) {
      s.touchedBoss = true; S.log.bossDirect++;
      if (frameCount - (S.lastPuff ?? -1e9) >= frames(P.turret.directPuffGapMs)) { S.lastPuff = frameCount; S.puffs = S.puffs || []; S.puffs.push({ x: s.x, y: s.y, age: 0 }); }
    }
    if (s.y > GROUND_Y || s.x < -40 || s.x > CANVAS_W + 40 || s.y < -200) s.dead = true;
  }
  S.shells = S.shells.filter(s => !s.dead);
  if (S.puffs) { S.puffs.forEach(p => p.age++); S.puffs = S.puffs.filter(p => p.age < 24); }
}

// ── Player step (low gravity / hanging) ──────────────────────────────────────────────────────────
const up = window.updatePlayer;
window.updatePlayer = function () {
  if (!B.active()) return up.apply(this, arguments);
  const g = P.lowGravity;
  // producer 2026-12-14: jump (Space / phone 跳) while operating a gun lets go of it and jumps right away
  // (↑ stays the keyboard aim key on the gun, so it does not jump)
  if (S.turret && !(B.inputLocked && B.inputLocked()) && (keys['Space'] || (typeof mobileBtn !== 'undefined' && mobileBtn.jump))) {
    releaseTurret(); S.log.jumpRelease = (S.log.jumpRelease || 0) + 1; player.onGround = true;
  }
  if (!S.hold && !S.turret) player.vy -= GRAVITY * (1 - g);       // net gravity this step = GRAVITY × g
  const vyBefore = player.vy;
  const r = up.apply(this, arguments);
  // any jump impulse this step (ground jump, wind-hover jump, boots) → × √(g·apexMul): apex ×apexMul, longer hang time
  if (P.jumpApexMul && !S.hold && !S.turret && player.vy < vyBefore - JUMP_FORCE * 0.5) {
    player.vy = (player.vy - GRAVITY) * Math.sqrt(g * P.jumpApexMul) + GRAVITY * g;
  }
  if (S.hold) {
    const b = S.hold;
    b.x = player.x + player.w / 2 - gripDx();
    player.y = b.y + gripDy();                                       // hand at the string grip (A03 art) / under the knot
    player.vy = -P.balloons.rise; player.onGround = false;
    if (player.y <= P.hang.ceilingHandY) releaseBalloon('ceiling');  // reached the ceiling: 小V lets go, balloon keeps rising
  }
  if (S.turret) stepTurret();
  return r;
};

// ── Equipment limits (stash, never delete) ───────────────────────────────────────────────────────
// Kept: umbrella, healing items, coins, 260, round balloons, lollipop crafting. Stashed for 3-6: sword, hammer,
// winged boots, shield, invincible star (and the dice, which has nothing to roll here).
function stash() {
  if (S.stash) return;
  S.stash = { slot: activeSlot, dog: bringBalloonDog };
  bringBalloonDog = false;                              // 小狗不影響戰鬥（橘子王 2-4 原則：Boss 房沒有小狗）
}
function unstash() {
  if (!S.stash) return;
  activeSlot = S.stash.slot; bringBalloonDog = S.stash.dog; S.stash = null;
}
const wrapOnce = (name, make) => { const o = window[name]; if (typeof o === 'function') window[name] = make(o); };
wrapOnce('v395SpeedMul', o => function () { if (B.active() && !B.finale?.returned) return S.testBoots ? V395_BOOTS.mul : 1; return o.apply(this, arguments); });
wrapOnce('v395Shield', o => function () { return B.active() && !B.finale?.returned ? false : o.apply(this, arguments); });
wrapOnce('v395UseStar', o => function () { if (B.active() && !B.finale?.returned) { try { showHint('3-6 只能使用雨傘、補血道具；這個道具先暫存', 160); } catch (e) {} return false; } return o.apply(this, arguments); });
wrapOnce('loadLevel', o => function (index) { const leaving = B.active() && LEVELS[index] && !LEVELS[index].boss36; const r = o.apply(this, arguments); if (leaving) { unstash(); releaseAll(); } return r; });

// ── Drops on each effective Boss damage ──────────────────────────────────────────────────────────
B.hooks.bossDamaged.push(({ x, y }) => {
  const d = P.drops, kind = d.kinds[S.dropIdx++ % d.kinds.length];
  const tx = d.landXMin + S.rng() * (d.landXMax - d.landXMin), T = 46;
  S.drops.push({ kind, x, y, vx: (tx - x) / T, vy: -7, state: 'flying', life: frames(d.lifeMs) });
});
function stepDrops() {
  const d = P.drops, pb = { x: player.x + 6, y: player.y + 6, w: player.w - 12, h: player.h - 6 };
  for (const it of S.drops) {
    if (it.state === 'flying') {
      it.vy += 0.38 * P.lowGravity * 1.6; it.x += it.vx; it.y += it.vy;
      const rest = GROUND_Y - (it.kind === 'coin' ? 18 : 26);       // the larger 260 / bandage art rests on the floor
      if (it.vy > 0 && it.y >= rest) { it.y = rest; it.state = 'grounded'; }
    } else if (it.state === 'grounded') {
      it.life--;
      if (it.life <= 0) { it.state = 'gone'; continue; }
      if (rectsOverlap(pb.x, pb.y, pb.w, pb.h, it.x - 22, it.y - 22, 44, 44)) { give(it.kind); it.state = 'taken'; }
    }
  }
  S.drops = S.drops.filter(it => it.state === 'flying' || it.state === 'grounded');
}
function give(kind) {
  if (kind === 'coin') {
    const n = P.drops.coin;
    currentRunStats.coins += n; player.coinsCollected += n; playerInventory.coins += n;
    try { sfxPlay('coinPickup'); } catch (e) {}
  } else if (kind === 'balloon') {
    currentRunStats.balloon260++; player.balloonsCollected++; playerInventory.balloon260++;
    try { sfxPlay('balloonPickup'); } catch (e) {}
  } else {
    playerInventory.items.bandage = (playerInventory.items.bandage || 0) + 1;
    try { sfxPlay('balloonPickup'); } catch (e) {}
  }
  try { saveInventory(); } catch (e) {}
  S.given = S.given || []; S.given.push(kind);
}

// ── Step / reset / input ─────────────────────────────────────────────────────────────────────────
B.hooks.step.push(() => {
  if (B.combat.P && player.hp > 0 && typeof equippedUmbrella !== 'undefined' && equippedUmbrella.id) activeSlot = 'umbrella';
  const z = zDown();
  if (S.regrab > 0) S.regrab--;
  if (z && !S.zWas) {                                  // one press = one action (holding Z never repeats)
    const t = !S.turret && turretInReach();
    if (S.turret) { releaseTurret(); S.log.zRelease = (S.log.zRelease || 0) + 1; }   // CB03-02: Z again lets go
    else if (t) grabTurret(t);                       // also straight from a balloon hanging over the gun
    else if (S.hold) releaseBalloon('z');
    else if (S.regrab <= 0) { const b = nearestBalloon(); if (b) grabBalloon(b); }
  }
  S.zWas = z;
  stepBalloons(); if (!frozen()) stepShells(); stepDrops();
  S.pops.forEach(p => { p.ms += 16.667; }); S.pops = S.pops.filter(p => p.ms < POP.ms.reduce((a, b) => a + b, 0));
});
B.hooks.unfreeze.push(dur => { S.spawnAt += dur; if (S.turret) S.turret.fireAt += dur; });
B.hooks.reset.push(() => {
  S.rng = mulberry(Number(B.query.get('b36seed')) || P.balloons.seed);
  Object.assign(S, { balloons: [], spawnAt: 0, serial: 0, hold: null, turret: null, shells: [], drops: [], dropIdx: 0, zWas: false, regrab: 0, lastPuff: null, pops: [],
    log: { pops: [], bossDirect: 0, autoRelease: 0, forced: [] }, given: [], puffs: [] });
  stash();
});
B.hooks.state.push(next => { if (next === 'dormant') { releaseAll(); } });

// Mouse aim (desktop)
canvas.addEventListener('mousemove', ev => {
  if (!S.turret || !B.active()) return;
  const r = canvas.getBoundingClientRect();
  S.turret.aim = { x: (ev.clientX - r.left) * CANVAS_W / r.width + cameraX, y: (ev.clientY - r.top) * CANVAS_H / r.height };
});
// phone: 360° aim stick while operating a gun → chapter3-boss36-scene.js (2026-12-14, replaces the relative drag pad)
// CB03-02: no separate phone release button — the same action button (砍) grabs and lets go.

// ── HERO-TURRET V1.4.1: 小V's operating poses ─────────────────────────────────────────────────────────
const HERO_TURRET = {
  dir: 'boss36/HERO-TURRET-V1.4.1/',
  poses: {   // manifest anchors (512 × 768 canvas, art faces right)
    horizontal: { file: 'hero_turret_horizontal.webp', sole: [196, 740], grip: [384, 581], hand: [350, 590] },
    up:         { file: 'hero_turret_up.webp',         sole: [201, 740], grip: [379, 659], hand: [350, 661] },
    down:       { file: 'hero_turret_down.webp',       sole: [204, 740], grip: [407, 526], hand: [375, 530] },
  },
};
for (const [k, v] of Object.entries(HERO_TURRET.poses)) B.loadArt('heroTurret_' + k, HERO_TURRET.dir + v.file);
const heroPoseOf = e => (e > P.heroTurret.upDeg ? 'up' : e < P.heroTurret.downDeg ? 'down' : 'horizontal');
// V1.1 fixed assembly for a pose: the barrel's display angle and where 小V stands (grip anchor on that barrel's handle).
const displayElev = pose => P.heroTurret.displayDeg[pose];
function heroTurretPlace(t, e) {
  const H = P.heroTurret, f = gunFacing(t), pose = heroPoseOf(e), A = HERO_TURRET.poses[pose], k = H.scale;
  const shown = displayElev(pose), g = turretGrip(t, dirOf(t, shown));             // the visible barrel's handle
  const soleY = t.y + H.soleDy;                                                    // feet on the ledge
  const soleX = g.x - f * (A.grip[0] - A.sole[0]) * k;
  const hand = { x: soleX + f * (A.grip[0] - A.sole[0]) * k, y: soleY + (A.grip[1] - A.sole[1]) * k };
  return { pose, shown, soleX, soleY, hand, handle: g, gap: Math.hypot(hand.x - g.x, hand.y - g.y), f };
}
function drawHeroTurret(cx) {
  const T = S.turret, t = T.p, e = T.elev || 0, pl = heroTurretPlace(t, e), A = HERO_TURRET.poses[pl.pose];
  const im = B.ready('heroTurret_' + pl.pose) ? B.images['heroTurret_' + pl.pose] : null;
  drawBarrel(t, cx);                                                              // layer 2: the barrel (base = ledge art, layer 1)
  if (!im) return false;
  const k = P.heroTurret.scale;
  ctx.save();
  if (player.invincible > 0 && frameCount % 6 < 3) ctx.globalAlpha = 0.4;
  ctx.translate(pl.soleX - cx, pl.soleY); if (pl.f < 0) ctx.scale(-1, 1);       // layer 3: 小V (never rotated)
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(im, -A.sole[0] * k, -A.sole[1] * k, 512 * k, 768 * k);
  ctx.restore();
  S.heroTurretLast = { pose: pl.pose, elev: +e.toFixed(1), shown: pl.shown, gap: +pl.gap.toFixed(2), soleX: +pl.soleX.toFixed(1), soleY: pl.soleY };
  return true;
}

// ── Drawing ──────────────────────────────────────────────────────────────────────────────────────
const origDrawPlayer = window.drawPlayer;
window.drawPlayer = function (cx) {
  if (B.active() && S.turret && drawHeroTurret(cx)) return;                       // operating a gun: base → barrel → 小V
  if (!B.active() || !S.hold || !B.ready('core_floatPose')) return origDrawPlayer.apply(this, arguments);
  // existing 3-5 float pose (hand 285,60 / feet 457 on a 410×470 sheet)
  const im = B.images.core_floatPose, s = (player.h + 12) / (457 - 60) * (P.hang.poseScale || 1);
  const hx = player.x + player.w / 2 - cx, hy = player.y;
  ctx.save();
  if (player.invincible > 0 && frameCount % 6 < 3) ctx.globalAlpha = 0.4;
  ctx.translate(hx, hy);
  if (!player.facingRight) ctx.scale(-1, 1);
  ctx.drawImage(im, -285 * s, -60 * s, 410 * s, 470 * s);
  ctx.restore();
};
function drawBarrel(t, cx) {
  const held = S.turret && S.turret.p === t, p = turretPivot(t);
  // V1.1: a gun in use shows its pose's fixed barrel angle (UP / HORIZONTAL / DOWN); an idle gun faces the Boss side
  const dir = held ? shownDir(S.turret) : (t.b36Turret === 'left' ? 0 : Math.PI);
  const im = cannonImg('barrel');
  ctx.save();
  if (im) {
    const k = P.turret.cannonScale, Bl = CANNON.barrel, mirror = Math.cos(dir) < 0;
    ctx.translate(p.x - cx, p.y);
    if (mirror) { ctx.scale(-1, 1); ctx.rotate(Math.PI - dir); } else ctx.rotate(dir);
    ctx.drawImage(im, -Bl.pivot[0] * k, -Bl.pivot[1] * k, Bl.w * k, Bl.h * k);
  } else {                                                                            // load failure fallback only
    const tip = turretMuzzle(t, dir);
    ctx.lineCap = 'round'; ctx.strokeStyle = '#ffb35c'; ctx.lineWidth = 9;
    ctx.beginPath(); ctx.moveTo(p.x - cx, p.y); ctx.lineTo(tip.x - cx, tip.y); ctx.stroke();
  }
  ctx.restore();
}
B.hooks.front.push(cx => {
  for (const s of S.shells) {
    const im = cannonImg('projectile');
    if (im) { const P0 = CANNON.projectile, k = P.turret.shellDrawPx / P0.w; ctx.drawImage(im, s.x - cx - P0.center[0] * k, s.y - P0.center[1] * k, P0.w * k, P0.h * k); continue; }
    ctx.fillStyle = '#2b2b33'; ctx.beginPath(); ctx.arc(s.x - cx, s.y, s.r, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = '#ffd36b'; ctx.lineWidth = 2; ctx.stroke();
  }
  for (const p of S.puffs || []) { ctx.save(); ctx.globalAlpha = 1 - p.age / 24; ctx.fillStyle = '#ddd'; ctx.font = 'bold 14px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('無效', p.x - cx, p.y - p.age); ctx.restore(); }
  // P0-01 cannon barrel of the gun 小V is operating: in front of him (his hands on the grip). Guns not in use are
  // drawn before 小V (layering fix 2026-12-14: balloons > 小V > idle guns), see chapter3-boss36-scene.js.
  // (HERO-TURRET: the operated barrel is now drawn just before 小V's operating pose, in drawPlayer)
  const d = P.drops;
  for (const it of S.drops) {
    if (it.state === 'grounded' && it.life < frames(d.blinkMs) && frameCount % 10 < 5) continue;   // blink before vanishing
    // producer 2026-12-14: same in-game sizes as the other stages — coin = the world coin (main.js drawCoin, coin_gold
    // ≈ 24 px + glow); 260 balloon = the world 260 pickup (ADVENTURE_ITEM_ICON b260, ≈ 51 px); bandage = the 3-5
    // world heart patch (item_bandage.png, 42 px). Pickup boxes unchanged.
    const x = it.x - cx, A = ADVENTURE_ITEM_ICON;
    if (it.kind === 'coin' && typeof drawCoin === 'function') { drawCoin(x, it.y); continue; }
    if (it.kind === 'balloon' && drawAdventureItemIcon('b260', x, it.y, A.balloon260IconScale)) continue;
    const im = icons[it.kind];
    if (im.complete && im.naturalWidth) {
      const size = it.kind === 'bandage' ? 42 : 36, k = size / Math.max(im.naturalWidth, im.naturalHeight);
      ctx.drawImage(im, x - im.naturalWidth * k / 2, it.y - im.naturalHeight * k / 2, im.naturalWidth * k, im.naturalHeight * k);
    } else { ctx.fillStyle = '#fd6'; ctx.fillRect(x - 12, it.y - 12, 24, 24); }
  }
});
// P4-R08: free balloons (body + string) and the helium pop sit above every scene object and character — gun bases,
// barrels, ledges, the background Boss, 小V — but under the attack / explosion effects and the HUD (z order below).
const drawBalloonLayer = cx => {
  const c = P.balloons;
  const big = a03Ready();
  for (const b of S.balloons) {
    if (big) {
      const im = B.images['a03_' + b.kind], k = A03.scale;
      ctx.drawImage(im, b.x - cx - A03.body[0] * k, b.y - A03.body[1] * k, A03.w * k, A03.h * k);
      continue;
    }
    const im = B.images['core_' + b.kind], x = b.x - cx;
    ctx.save(); ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(x, b.y + c.h / 2 - 4);
    if (b.held) ctx.lineTo(x, player.y + 2); else ctx.quadraticCurveTo(x + 4, b.y + c.h / 2 + 10, x - 2, b.y + c.h / 2 + 18);
    ctx.stroke(); ctx.restore();
    if (im && B.ready('core_' + b.kind)) ctx.drawImage(im, x - c.w / 2, b.y - c.h / 2, c.w, c.h);
    else { ctx.fillStyle = b.kind === 'red' ? '#e33' : '#39f'; ctx.beginPath(); ctx.arc(x, b.y, c.r, 0, Math.PI * 2); ctx.fill(); }
  }
  if(!S.hold&&!S.turret&&!S.regrab&&!turretInReach()&&!B.inputLocked?.()&&gameState==='playing'&&!rpgActive&&!B.finale?.running){
 const target=nearestBalloon();
 if(target)drawGrabPrompt(ctx,target.x-cx,target.y,rpgIsTouchControlsShown());
}
// BOSS-C helium pop (frame timing from its manifest; drawn on the A03 canvas / anchors)
  for (const p of S.pops) {
    let t = p.ms, f = 0; while (f < POP.ms.length - 1 && t >= POP.ms[f]) { t -= POP.ms[f]; f++; }
    if (!B.ready('pop_' + f)) continue;
    const k = A03.scale;
    ctx.drawImage(B.images['pop_' + f], p.x - cx - A03.body[0] * k, p.y - A03.body[1] * k, A03.w * k, A03.h * k);
  }
};
// P4-R08: the aiming reticle stays readable above the balloons (aim UI, not a scene object)
const drawReticle = cx => {
  if (!S.turret) return;
  const a = S.turret.aim, rim = cannonImg('reticle');
  if (rim) { const R = CANNON.reticle, k = P.turret.reticlePx / R.w; ctx.drawImage(rim, a.x - cx - R.center[0] * k, a.y - R.center[1] * k, R.w * k, R.h * k); return; }
  ctx.save(); ctx.strokeStyle = '#ffb35c'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(a.x - cx, a.y, 14, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
};
drawReticle.z = 30;
B.hooks.frontTop.push(drawReticle);
drawBalloonLayer.z = 10;
B.hooks.frontTop.push(drawBalloonLayer);
B.hooks.status.push(list => list.push('氣球 ' + S.balloons.length + (S.hold ? '・抓握中' : '') + (S.turret ? '・火砲（Z 放開）' : '')));
B.hooks.debug.push(() => ({
  core: {
    balloons: S.balloons.map(b => ({ id: b.id, kind: b.kind, x: Math.round(b.x), y: Math.round(b.y), held: b.held })),
    hold: S.hold ? S.hold.id : null, turret: S.turret ? { side: S.turret.side, aim: S.turret.aim, shots: S.turret.shots || 0, dir: aimDir(S.turret) } : null,
    shells: S.shells.map(s => ({ x: Math.round(s.x), y: Math.round(s.y), vy: +s.vy.toFixed(2), side: s.side })),
    drops: S.drops.map(it => ({ kind: it.kind, state: it.state, life: it.life })), given: (S.given || []).slice(),
    log: JSON.parse(JSON.stringify(S.log)), stash: !!S.stash, activeSlot, dog: bringBalloonDog, lowGravity: P.lowGravity,
  },
}));
Object.assign(B.actions, {
  b03spawn: () => { S.spawner = !S.spawner; },
  b03drop: () => B.hooks.bossDamaged.forEach(fn => fn({ x: 480, y: 200 })),
});
B.hooks.panel.push(btn => '<br><b style="font-size:11px">B03</b> ' + btn('b03spawn', S.spawner ? '氣球生成 ON' : '氣球生成 OFF') + btn('b03drop', '掉落'));
B.drawTurretBase = (p, cx) => {
  // P0-01 base: ground anchor on the ledge top, centred; mirrored for the right-hand gun (faces left)
  const im = cannonImg('base'); if (!im) return false;
  const k = P.turret.cannonScale, B0 = CANNON.base, gx = p.x - cx + p.w / 2, gy = p.y;
  ctx.save(); ctx.translate(gx, gy); if (p.b36Turret === 'right') ctx.scale(-1, 1);
  ctx.drawImage(im, -B0.ground[0] * k, -B0.ground[1] * k, B0.w * k, B0.h * k);
  ctx.restore();
  return true;
};
B.core = { unstash, HERO_TURRET, heroTurretPlace, heroPoseOf, shownDir, elevOf, dirOf, gunFacing, clampElev, popByBossFire, balloonHit, S, CANNON, turretGrip, barrelPoint, A03, POP, a03Ready, gripDy, spawnBalloon, grabBalloon, releaseAll, drawBarrel, turretInReach, turrets, grabTurret, releaseTurret, turretMuzzle, turretPivot, aimDir };
B.renderPanel();
})();
