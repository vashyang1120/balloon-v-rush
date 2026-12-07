const assert = require('node:assert/strict');
const test = require('node:test');
const surface = require('../chapter3-temple-surface.js');

function arrive(state, control, direction = 1, dx = 0) {
  const tops = surface.controls.map(item => surface.buttonY(item, state));
  const top = surface.buttonY(control, state);
  return surface.buttonContact(state, { x: control.x + dx, y: top + 2, vy: direction }, top - 2, tops);
}

for (const control of surface.controls) {
  test(`${control.id}: a downward landing and hammer contact activate the same mechanism`, () => {
    const stepped = surface.create();
    const hammered = surface.create();
    if (control.id === 'high') {
      for (const state of [stepped, hammered]) state.platform.y = state.liftGoal = surface.lift.high;
    }
    const top = surface.buttonY(control, stepped);
    const contact = arrive(stepped, control);
    assert.equal(contact.entered, true);
    assert.ok(contact.y > top);
    const disk = surface.strikeFoot(control, hammered) - (1100 - 479) * .093;
    assert.equal(surface.strike(hammered, { x: control.x - 5, y: disk - 5, w: 10, h: 10 }), true);
    assert.equal(stepped.liftGoal, hammered.liftGoal);
    assert.equal(stepped.gateOpening, hammered.gateOpening);
    for (let frame = 0; frame < 110; frame++) surface.step(stepped);
    assert.equal(arrive(stepped, control).entered, false);
    assert.equal(stepped.liftGoal, hammered.liftGoal);
    assert.equal(stepped.impact, null);
  });
}

test('walking into the button from the side or rising through it does not trigger it', () => {
  const state = surface.create();
  const control = surface.controls[0];
  assert.equal(arrive(state, control, -1), null);
  assert.equal(arrive(state, control, 1, 23), null);
  const tops = surface.controls.map(item => surface.buttonY(item, state));
  assert.equal(surface.buttonContact(state, { x: control.x, y: 470, vy: 1 }, 469, tops), null);
  assert.equal(state.liftGoal, surface.lift.low);
});

test('the lowered and raised gate block and release both travel directions', () => {
  const state = surface.create();
  const { x, y } = surface.gate;
  assert.ok(surface.crossGate(state, x - 200, x, y, 90, 21) < x);
  assert.ok(surface.crossGate(state, x + 200, x, y, 90, 21) > x);
  const control = surface.controls.find(item => item.kind === 'gate');
  arrive(state, control);
  for (let frame = 0; frame < 65; frame++) surface.step(state);
  assert.equal(surface.crossGate(state, x - 200, x, y, 90, 21), x);
  assert.equal(surface.crossGate(state, x + 200, x, y, 90, 21), x);
});
