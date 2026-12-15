// Chapter 3-6 — P0-02 formal Boss rig (producer-approved sheet「反派角色武器表情精靈圖集1-01」, 2026-12-13).
// Pure geometry + drawing; no game state. Used by chapter3-boss36.js (giant background Boss) and by the QA rig preview.
// Rig space = the cut PNG pixels (one consistent scale for every part). Every anchor below was measured on the actual
// cut parts (assets boss36/P0-02-V1/, anchors mirrored in rig.json); no PNG centre is used as a joint.
// Hierarchy: body → shoulder → upper arm → elbow → forearm → wrist → weapon hand → muzzle; head on the neck anchor.
(function (root) {
'use strict';
const DEG = Math.PI / 180;

const RIG = {
  version: 'P0-02-V1',
  dir: 'boss36/P0-02-V1/',
  parts: {
    body:          { file: 'body_headless.png',       w: 373, h: 349, neck: [183, 22], shoulderR: [66, 80], shoulderL: [300, 80] },
    upperArmR:     { file: 'upper_arm_right.png',     w: 144, h: 224, shoulder: [78, 62], elbow: [64, 200] },   // Boss right = screen left (fire)
    upperArmL:     { file: 'upper_arm_left.png',      w: 148, h: 221, shoulder: [72, 62], elbow: [80, 200] },   // Boss left = screen right (water)
    forearmR:      { file: 'forearm_right.png',       w: 139, h: 182, elbow: [58, 30], wrist: [90, 160] },
    forearmL:      { file: 'forearm_left.png',        w: 135, h: 186, elbow: [82, 30], wrist: [52, 166] },
    elbowCapR:     { file: 'elbow_cap_right.png',     w: 120, h: 113, elbow: [60, 34], wrist: [58, 100] },
    elbowCapL:     { file: 'elbow_cap_left.png',      w: 123, h: 114, elbow: [62, 34], wrist: [62, 100] },
    elbowJointR:   { file: 'elbow_joint_right.png',   w: 153, h: 107, elbow: [24, 62], wrist: [138, 40] },
    elbowJointL:   { file: 'elbow_joint_left.png',    w: 142, h: 104, elbow: [118, 62], wrist: [12, 40] },
    // weapon hands: wrist = sleeve opening of the cuff (forearm joins here); barrel axis rear → muzzle
    fireIn:        { file: 'weapon_fire_inward.png',  w: 234, h: 211, wrist: [30, 166], rear: [40, 75], muzzle: [205, 68] },
    fireOut:       { file: 'weapon_fire_outward.png', w: 241, h: 210, wrist: [220, 152], rear: [190, 64], muzzle: [62, 88] },
    waterIn:       { file: 'weapon_water_inward.png', w: 219, h: 228, wrist: [203, 192], rear: [200, 72], muzzle: [52, 95] },
    waterOut:      { file: 'weapon_water_outward.png',w: 245, h: 189, wrist: [14, 125], rear: [55, 80], muzzle: [211, 52] },   // Patch 4 A02: producer's 資產 1
    headIdle:      { file: 'head_idle.png',           w: 233, h: 217, neck: [128, 203] },
    headAttack:    { file: 'head_attack.png',         w: 231, h: 218, neck: [125, 204] },
    headHurt:      { file: 'head_hurt.png',           w: 230, h: 214, neck: [124, 201] },
    headStagger:   { file: 'head_stagger.png',        w: 225, h: 233, neck: [122, 220] },
  },
  // Arms. side −1 = screen left (fire), +1 = screen right (water). Angles in degrees, screen convention (+y down).
  arms: {
    fire:  { side: -1, upper: 'upperArmR', forearm: 'forearmR', cap: 'elbowCapR', shoulder: 'shoulderR', in: 'fireIn', out: 'fireOut',
             rest: { pose: 'in', aim: -4 }, restPoint: [-394, 120] },   // restPoint: aimed at when the rest pose leaves the frame
    water: { side: 1,  upper: 'upperArmL', forearm: 'forearmL', cap: 'elbowCapL', shoulder: 'shoulderL', in: 'waterIn', out: 'waterOut',
             rest: { pose: 'out', aim: 4 }, restPoint: [760, 120] },
  },
  limits: {
    upperLean: 38,          // upper arm may lean at most this far from hanging straight down
    upperFollow: 0.42,      // share of the reach direction taken by the upper arm
    forearmCone: { out: [-55, 80], in: [-30, 85] },   // forearm angle relative to "outward"/"inward" horizontal
    // 'in': the forearm mostly hangs toward the viewer (hand in front of the belly, as in the producer's assembly);
    // it follows the aim only a little, the wrist turns the weapon the rest of the way
    inHang: 58, inFollow: 0.3, inRange: [30, 85],
    switchIn: 70,           // grip switch with hysteresis: 'in' → 'out' only when the aim is back within 70° of outward…
    switchOut: 110,         // …'out' → 'in' only past 110° (a 40° dead band: no flicker at the threshold)
  },
  // layer orders per pose ('out' arm extended, 'in' arm across the body). Head always above the shoulders.
  layers: {
    out: ['cap', 'forearm', 'upper', 'weapon'],     // cap = elbow filler under both sleeves (no open cuff showing)
    in:  ['cap', 'upper', 'forearm', 'weapon'],
  },
  heads: { idle: 'headIdle', attack: 'headAttack', hurt: 'headHurt', stagger: 'headStagger' },
  // delivered joint patches not needed by the current holds (the elbow caps cover every bend); kept with the pack
  unused: ['elbowJointR', 'elbowJointL'],
};

const wrapA = a => Math.atan2(Math.sin(a), Math.cos(a));
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const sub = (p, q) => [p[0] - q[0], p[1] - q[1]];
const rot = (v, a) => [v[0] * Math.cos(a) - v[1] * Math.sin(a), v[0] * Math.sin(a) + v[1] * Math.cos(a)];
const add = (p, v) => [p[0] + v[0], p[1] + v[1]];
const ang = v => Math.atan2(v[1], v[0]);
const len = v => Math.hypot(v[0], v[1]);

// Native directions of the rigid parts (from their own anchors)
function nativeDir(P, a, b) { return ang(sub(P[b], P[a])); }

// Choose 'in' / 'out' for an aim angle (radians), with hysteresis around the vertical.
function choosePose(arm, aim, prev) {
  const L = RIG.limits, outward = arm.side > 0 ? 0 : Math.PI;
  const fromOut = Math.abs(wrapA(aim - outward)) / DEG;
  if (prev === 'in') return fromOut < L.switchIn ? 'out' : 'in';     // back to 'out' only well past the vertical
  if (prev === 'out') return fromOut > L.switchOut ? 'in' : 'out';
  return fromOut > 90 ? 'in' : 'out';
}

// Joint directions (radians) for an arm whose barrel points along `aim` in grip pose `pose`.
function armAngles(key, aim, pose) {
  const arm = RIG.arms[key], L = RIG.limits;
  // forearm direction: the aim direction kept inside a natural cone for this pose
  const base = (pose === 'out') === (arm.side > 0) ? 0 : Math.PI;           // horizontal the forearm reaches along
  const cone = L.forearmCone[pose];
  const m = base === 0 ? 1 : -1;                                             // +rel = "downward" on either side
  let down = clamp(m * wrapA(aim - base) / DEG, cone[0], cone[1]);
  if (pose === 'in') down = clamp(L.inHang + down * L.inFollow, L.inRange[0], L.inRange[1]);
  const f = base + m * down * DEG;
  // upper arm: hangs down, leaning part of the way toward the forearm direction (limited)
  const hang = Math.PI / 2;
  const u = hang + clamp(wrapA(f - hang) * L.upperFollow, -L.upperLean * DEG, L.upperLean * DEG);
  return { u, f };
}
// Build the arm from joint directions (rigid parts: lengths never change).
function buildArm(key, pose, u, f, aim) {
  const arm = RIG.arms[key], P = RIG.parts;
  const U = P[arm.upper], F = P[arm.forearm], W = P[arm[pose]], Cp = P[arm.cap];
  const shoulder = P.body[arm.shoulder];
  const uRot = u - nativeDir(U, 'shoulder', 'elbow');
  const elbow = add(shoulder, rot(sub(U.elbow, U.shoulder), uRot));
  const fRot = f - nativeDir(F, 'elbow', 'wrist');
  const wrist = add(elbow, rot(sub(F.wrist, F.elbow), fRot));
  const cRot = f - nativeDir(Cp, 'elbow', 'wrist');
  // weapon: barrel axis exactly along the aim; its wrist anchor on the forearm wrist
  const wRot = aim - nativeDir(W, 'rear', 'muzzle');
  const muzzle = add(wrist, rot(sub(W.muzzle, W.wrist), wRot));
  return {
    key, pose, aim, u, f, shoulder, elbow, wrist, muzzle,
    upper:   { part: arm.upper, at: shoulder, anchor: U.shoulder, rot: uRot },
    forearm: { part: arm.forearm, at: elbow, anchor: F.elbow, rot: fRot },
    cap:     { part: arm.cap, at: elbow, anchor: Cp.elbow, rot: cRot },
    weapon:  { part: arm[pose], at: wrist, anchor: W.wrist, rot: wRot },
    lengths: { upper: len(sub(elbow, shoulder)), forearm: len(sub(wrist, elbow)) },
  };
}
function solveArm(key, aim, pose) { const j = armAngles(key, aim, pose); return buildArm(key, pose, j.u, j.f, aim); }

// Full solve. state = { fire: { aim, pose }, water: { aim, pose }, head }; aims in radians (null = rest).
function solve(state) {
  const out = { arms: {}, head: null };
  for (const key of ['fire', 'water']) {
    const arm = RIG.arms[key], s = state[key] || {};
    const aim = s.aim == null ? arm.rest.aim * DEG : s.aim;
    const pose = s.pose || (s.aim == null ? arm.rest.pose : choosePose(arm, aim, null));
    out.arms[key] = solveArm(key, aim, pose);
  }
  const hk = RIG.heads[state.head] || 'headIdle', H = RIG.parts[hk];
  out.head = { part: hk, at: RIG.parts.body.neck, anchor: H.neck, rot: 0 };
  return out;
}

// Point the barrel at a target (rig space). The arm reaches along the shoulder → target direction (joint limits as
// above); the weapon then turns about the wrist so that its barrel axis passes exactly through the target. With the
// wrist fixed this is closed-form: in the weapon's own frame the wrist sits `perp` px off the barrel axis, so the axis
// meets the target when θ = angle(target − wrist) − atan2(−perp, √(D² − perp²)). Only a target closer to the wrist than
// |perp| (inside the hand) has no exact solution; the barrel then points as close as it can.
// The grip pose ('in' / 'out') is chosen from the shoulder → target direction with hysteresis (no flicker).
function weaponFrame(part) {
  const W = RIG.parts[part], u0 = sub(W.muzzle, W.rear), L0 = len(u0), u = [u0[0] / L0, u0[1] / L0];
  const r = sub(W.wrist, W.rear), m = sub(W.muzzle, W.rear);
  return { u, along: r[0] * u[0] + r[1] * u[1], perp: u[0] * r[1] - u[1] * r[0], muzzleAlong: m[0] * u[0] + m[1] * u[1] };
}
function gripPoint(sol) {
  const W = RIG.parts[sol.weapon.part], F = weaponFrame(sol.weapon.part);
  const local = [W.rear[0] + F.u[0] * F.along, W.rear[1] + F.u[1] * F.along];
  return add(sol.wrist, rot(sub(local, W.wrist), sol.weapon.rot));
}
function barrelAngle(part, wrist, target) {
  const F = weaponFrame(part), v = sub(target, wrist), D = len(v);
  const fwd = D > Math.abs(F.perp) ? Math.sqrt(D * D - F.perp * F.perp) : 0;
  return { th: wrapA(ang(v) - Math.atan2(-F.perp, fwd)), exact: D > Math.abs(F.perp), behind: F.along + fwd < F.muzzleAlong };
}
// Arm holds tried for a target, in order of preference. A hold is usable when the target lies in front of the muzzle
// (the attack really starts at the drawn muzzle and travels toward the target): reaching toward a target close to
// the arm would put the gun past it, so the arm then holds the weapon low at the side or in front of the belly.
const HOLDS = {
  reachOut: (key, reach) => armAngles(key, reach, 'out'),
  reachIn:  (key, reach) => armAngles(key, reach, 'in'),
  hipSide:  key => { const sd = RIG.arms[key].side; return { u: Math.PI / 2 - sd * 12 * DEG, f: Math.PI / 2 - sd * 30 * DEG }; },
  hipFront: key => armAngles(key, RIG.arms[key].rest.aim * DEG, 'in'),
  extended: key => { const sd = RIG.arms[key].side, out = sd > 0 ? 0 : Math.PI; return { u: Math.PI / 2 - sd * 38 * DEG, f: out + sd * 8 * DEG }; },     // arm out level (producer's water arm)
  extendedHigh: key => { const sd = RIG.arms[key].side, out = sd > 0 ? 0 : Math.PI; return { u: Math.PI / 2 - sd * 38 * DEG, f: out - sd * 35 * DEG }; },   // arm out, hand raised
  wideLow:  key => { const sd = RIG.arms[key].side, out = sd > 0 ? 0 : Math.PI; return { u: Math.PI / 2 - sd * 40 * DEG, f: out + sd * 30 * DEG }; },   // gun out at the side, aiming inward
  raisedIn: key => { const sd = RIG.arms[key].side; return { u: Math.PI / 2 - sd * 20 * DEG, f: -Math.PI / 2 - sd * 30 * DEG }; },
  // Patch 4: a coarse grid of further holds (upper-arm lean × forearm direction) so that, with the bigger Boss whose
  // lower arms are behind the floor, there are always holds that keep the weapon in the frame
  ...Object.fromEntries([-38, -19, 0, 19, 38].flatMap(lu => [-150, -120, -90, -60, -30, 0, 30, 60].map(fa => ['grid_' + lu + '_' + fa,
    key => { const sd = RIG.arms[key].side, out = sd > 0 ? 0 : Math.PI; return { u: Math.PI / 2 - sd * lu * DEG, f: out + sd * fa * DEG }; }]))),
  raised:   key => { const sd = RIG.arms[key].side; return { u: Math.PI / 2 - sd * 38 * DEG, f: -Math.PI / 2 + sd * 25 * DEG }; },   // gun held up, firing down
};
const HEAD_ZONE = { c: [183, -78], r: 122 };
// Patch 4 A01: the hands and weapons must stay in the frame (above the floor, inside the screen). The game sets the
// visible box in rig px every frame (null = no limit, e.g. the stand-alone preview).
let BOUNDS = null;
function setBounds(b) { BOUNDS = b; }
const inBounds = p => !BOUNDS || (p[0] >= BOUNDS.x0 && p[0] <= BOUNDS.x1 && p[1] >= BOUNDS.y0 && p[1] <= BOUNDS.y1);
function segDist(p, a, b) {
  const ab = sub(b, a), t = clamp(((p[0] - a[0]) * ab[0] + (p[1] - a[1]) * ab[1]) / Math.max(1e-9, ab[0] * ab[0] + ab[1] * ab[1]), 0, 1);
  return len(sub(p, [a[0] + ab[0] * t, a[1] + ab[1] * t]));
}   // head (hat + face) around the neck anchor, rig px
let HOLD_CHOICE = 'near', HOLD_IDEAL = 380;
const HOLD_MIN_FRAMES = 45;   // 0.75 s
const MARGIN = 110;   // target at least this far (rig px ≈ 87 screen px) beyond the muzzle: shots never start inside 小V
function evalHold(key, hold, j, target, prevPose) {
  const arm = RIG.arms[key], wrist = buildArm(key, 'out', j.u, j.f, 0).wrist;
  const pose = choosePose(arm, ang(sub(target, wrist)), prevPose);
  const b = barrelAngle(arm[pose], wrist, target), F = weaponFrame(arm[pose]);
  const D = len(sub(target, wrist)), fwd = D > Math.abs(F.perp) ? Math.sqrt(D * D - F.perp * F.perp) : 0;
  const sol = buildArm(key, pose, j.u, j.f, b.th), muzzle = sol.muzzle, grip = gripPoint(sol);
  // the weapon must not cover the face (no gun passing through the head)
  const H = HEAD_ZONE, overFace = [sol.wrist, muzzle, grip, [(grip[0] + muzzle[0]) / 2, (grip[1] + muzzle[1]) / 2]]
    .some(p => len(sub(p, H.c)) < H.r)
    || segDist(H.c, muzzle, target) < H.r;                                        // nor shoot across his own face
  const W = RIG.parts[arm[pose]], rear = add(sol.wrist, rot(sub(W.rear, W.wrist), sol.weapon.rot));
  const visible = [sol.wrist, muzzle, grip, rear].every(inBounds);
  return { hold, j, pose, th: b.th, exact: b.exact && !overFace && visible, axis: b.exact, overFace, visible, margin: F.along + fwd - F.muzzleAlong, dist: len(sub(muzzle, target)) };
}
// Choice: among holds that keep the target at least MARGIN beyond the muzzle, the one whose muzzle is nearest the
// target (short, compact attack lines: the 3-shot fan leaves the same walkable gaps as Patch 3 — checked by the
// CB03 sweep test); the previous hold is kept unless another is clearly nearer (hysteresis, no flicker).
// None usable (target inside the gun) → the largest margin.
function chooseHold(key, target, prev) {
  const reach = ang(sub(target, RIG.parts.body[RIG.arms[key].shoulder]));
  const all = Object.keys(HOLDS).map(h => evalHold(key, h, HOLDS[h](key, reach), target, prev && prev.pose));
  const valid = all.filter(c => c.exact && c.margin >= MARGIN);
  const cur = prev && prev.hold && all.find(c => c.hold === prev.hold);
  let pick;
  if (!valid.length) {
    const rank = c => (c.visible ? 4 : 0) + (c.axis ? 2 : 0) + (c.overFace ? 0 : 1);
    const most = all.reduce((x, y) => rank(y) > rank(x) || (rank(y) === rank(x) && y.margin > x.margin) ? y : x);
    pick = cur && rank(cur) === rank(most) && cur.margin >= most.margin - 40 ? cur : most;        // hysteresis here too
  } else {
    const score = c => HOLD_CHOICE === 'steep' ? -Math.abs(Math.sin(c.th)) * 1000 + c.dist * 0.2 : HOLD_CHOICE === 'near' ? c.dist : Math.abs(c.dist - HOLD_IDEAL);
  const best = valid.reduce((x, y) => score(y) < score(x) ? y : x);
    pick = cur && cur.exact && cur.margin >= MARGIN * 0.6 && score(cur) <= score(best) + 60 ? cur : best;
  }
  // the current hold only becomes unusable for a moment (e.g. its line grazes the face): hold on for a few frames
  // before swapping, unless the target is already inside its gun
  // after a swap the new hold stays at least HOLD_MIN_FRAMES (no back-and-forth), unless the target gets inside its gun
  if (prev && cur && pick !== cur) {
    if (cur.axis && cur.margin > 0 && ((prev.bad || 0) < 8 || (prev.since || 0) < HOLD_MIN_FRAMES)) { prev.bad = (prev.bad || 0) + 1; prev.since = (prev.since || 0) + 1; return cur; }
    prev.since = 0;
  } else if (prev) prev.since = (prev.since || 0) + 1;
  if (prev) prev.bad = 0;
  return pick;
}
function aimAt(key, target, prev) {
  const c = chooseHold(key, target, prev);
  const sol = buildArm(key, c.pose, c.j.u, c.j.f, c.th);
  sol.hold = c.hold; sol.grip = gripPoint(sol); sol.exact = c.exact; sol.axis = c.axis; sol.overFace = c.overFace; sol.margin = c.margin; sol.targetBehindMuzzle = c.margin < 0;
  return sol;
}

// Per-frame arm motion for the game: joints and barrel move toward the goal at a limited angular speed, so the arm
// never jumps (a grip-pose swap keeps the wrist where the smoothed forearm puts it). st is kept by the caller.
// goal: { point: [x, y] } (track a target) | { aim: θ } (locked: joints hold, barrel on the locked line) | null (rest).
const RATE = { aim: 10 * DEG, joint: 5 * DEG };
const approach = (a, b, r) => { const d = wrapA(b - a); return Math.abs(d) <= r ? b : a + Math.sign(d) * r; };
function stepArm(st, key, goal) {
  const arm = RIG.arms[key];
  let pose, j, target = null, aim;
  if (goal && goal.point) {
    target = goal.point;
    const c = chooseHold(key, target, st.pose ? st : null);
    pose = c.pose; j = c.j; st.hold = c.hold;
  } else if (goal && goal.aim != null && st.pose) {
    pose = st.pose; j = { u: st.u, f: st.f }; aim = goal.aim;
  } else {
    pose = arm.rest.pose; aim = arm.rest.aim * DEG; j = armAngles(key, aim, pose); st.hold = null;
    const r0 = buildArm(key, pose, j.u, j.f, aim), W = RIG.parts[arm[pose]];
    const restOk = [r0.wrist, r0.muzzle, add(r0.wrist, rot(sub(W.rear, W.wrist), r0.weapon.rot))].every(inBounds);
    if (!restOk) {                                   // the producer's rest pose would leave the frame: hold the weapon up
      target = arm.restPoint;
      const c = chooseHold(key, target, st.pose ? st : null);
      pose = c.pose; j = c.j; st.hold = c.hold; aim = null;
    }
  }
  if (!st.pose || (goal && goal.snap)) Object.assign(st, { pose, u: j.u, f: j.f, aim: null });
  else {
    // a weapon outside the frame (e.g. mid-swing below the floor) catches up three times faster
    const cur = buildArm(key, st.pose, st.u, st.f, st.aim ?? 0), out = ![cur.wrist, cur.muzzle].every(inBounds);
    const r = out ? RATE.joint * 3 : RATE.joint;
    st.u = approach(st.u, j.u, r); st.f = approach(st.f, j.f, r);
  }
  // barrel: exact angle onto the target from the arm's actual (smoothed) wrist, then rate-limited; the grip art
  // follows the barrel direction (with hysteresis, no flicker at the threshold)
  if (target) {
    const w = buildArm(key, 'out', st.u, st.f, 0).wrist;
    pose = choosePose(arm, ang(sub(target, w)), st.pose || null);
    if (st.pose && pose !== st.pose && (st.poseSince || 0) < 30) pose = st.pose;       // grip art held ≥ 0.5 s
    aim = barrelAngle(arm[pose], w, target).th;
  }
  if (st.pose && st.pose !== pose) { st.switches = (st.switches || 0) + 1; st.poseSince = 0; } else st.poseSince = (st.poseSince || 0) + 1;
  st.pose = pose;
  st.aim = st.aim == null ? aim : approach(st.aim, aim, RATE.aim);
  return buildArm(key, st.pose, st.u, st.f, st.aim);
}

// Draw order: body, then per-arm layers (arm on the 'in' side goes over the body), head, then 'in' weapons in front.
function drawList(sol) {
  const list = [{ part: 'body', at: [0, 0], anchor: [0, 0], rot: 0 }];
  const arms = ['fire', 'water'].map(k => sol.arms[k]);
  for (const a of arms) if (a.pose === 'out') for (const l of RIG.layers.out) list.push(a[l]);
  for (const a of arms) if (a.pose === 'in') for (const l of RIG.layers.in.slice(0, -1)) list.push(a[l]);
  list.push(sol.head);
  for (const a of arms) if (a.pose === 'in') list.push(a.weapon);
  return list;
}

// ctx draw. images[partKey] = HTMLImageElement. tf = { x, y, k } maps rig point p → (x + p.x·k, y + p.y·k).
function draw(ctx, images, sol, tf, opts = {}) {
  for (const d of drawList(sol)) {
    const im = images[d.part]; if (!im) continue;
    const P = RIG.parts[d.part];
    ctx.save();
    ctx.translate(tf.x + d.at[0] * tf.k, tf.y + d.at[1] * tf.k);
    if (d.rot) ctx.rotate(d.rot);
    if (opts.glow && opts.glow.part === d.part) { ctx.shadowColor = opts.glow.color; ctx.shadowBlur = opts.glow.blur; }
    ctx.drawImage(im, -d.anchor[0] * tf.k, -d.anchor[1] * tf.k, P.w * tf.k, P.h * tf.k);
    ctx.restore();
  }
}

// QA: shoulder / elbow / wrist / neck / muzzle markers
function drawAnchors(ctx, sol, tf) {
  const pt = p => [tf.x + p[0] * tf.k, tf.y + p[1] * tf.k];
  ctx.save(); ctx.font = 'bold 11px sans-serif'; ctx.lineWidth = 2;
  const mark = (p, color, label) => {
    const [x, y] = pt(p);
    ctx.strokeStyle = '#000'; ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(x, y, 5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.strokeText(label, x + 7, y - 6); ctx.fillText(label, x + 7, y - 6);
  };
  for (const k of ['fire', 'water']) {
    const a = sol.arms[k], n = k === 'fire' ? '火' : '水';
    ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.beginPath();
    ctx.moveTo(...pt(a.shoulder)); ctx.lineTo(...pt(a.elbow)); ctx.lineTo(...pt(a.wrist)); ctx.lineTo(...pt(a.muzzle)); ctx.stroke();
    mark(a.shoulder, '#ffd23c', n + '肩'); mark(a.elbow, '#5cf28a', n + '肘'); mark(a.wrist, '#4cc3ff', n + '腕');
    mark(a.muzzle, '#ff4d4d', n + '砲口（' + (a.pose === 'in' ? '朝內' : '朝外') + '）');
  }
  mark(sol.head.at, '#d68cff', '頸');
  ctx.restore();
}

function inFrame(sol) { return [sol.wrist, sol.muzzle].every(inBounds); }
const api = { RIG, DEG, RATE, HOLDS, MARGIN, setBounds, inBounds, inFrame, setHoldChoice: (c, ideal) => { HOLD_CHOICE = c; if (ideal) HOLD_IDEAL = ideal; }, solve, solveArm, armAngles, buildArm, stepArm, aimAt, chooseHold, evalHold, gripPoint, barrelAngle, weaponFrame, choosePose, drawList, draw, drawAnchors };
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.B36Rig = api;
})(typeof window !== 'undefined' ? window : globalThis);
