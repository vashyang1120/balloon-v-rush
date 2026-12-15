// Chapter 3-6 — umbrella stow toggle input (producer 2026-12-14).
// Loaded BEFORE assets/adventure/keyboard-weapon-switch.js so that, only while the 3-6 Boss arena is being played,
// Tab (desktop) and the phone switch button (#btn-switch-weapon) put the umbrella away / take it out instead of
// opening the shared equipment cards. Everywhere else the shared handlers run untouched.
(() => {
'use strict';
const I = window.B36_INPUT = { handler: null, log: [] };   // handler: { active(): bool, toggle(source) }
const on = () => { try { return !!(I.handler && I.handler.active()); } catch (e) { return false; } };
let tabHeld = false;
window.addEventListener('keydown', ev => {
  if (ev.code !== 'Tab' || !on()) return;
  ev.preventDefault(); ev.stopImmediatePropagation();
  if (ev.repeat || tabHeld) return;
  tabHeld = true; I.log.push({ src: 'tab', t: Date.now() }); I.handler.toggle('tab');
}, true);
window.addEventListener('keyup', ev => {
  if (ev.code !== 'Tab' || !tabHeld) return;
  tabHeld = false; ev.preventDefault(); ev.stopImmediatePropagation();
}, true);
window.addEventListener('blur', () => { tabHeld = false; });
const btn = document.getElementById('btn-switch-weapon');
if (btn) {
  let down = false;
  btn.addEventListener('pointerdown', ev => {
    if (!on()) return;
    ev.preventDefault(); ev.stopImmediatePropagation();
    if (down) return; down = true; I.log.push({ src: 'button', t: Date.now() }); I.handler.toggle('button');
  }, true);
  const up = ev => { if (!down) return; down = false; if (on()) { ev.preventDefault(); ev.stopImmediatePropagation(); } };
  btn.addEventListener('pointerup', up, true); btn.addEventListener('pointercancel', up, true);
  for (const type of ['touchstart', 'touchend', 'mousedown', 'mouseup', 'click', 'lostpointercapture']) {
    btn.addEventListener(type, ev => { if (on()) { ev.preventDefault(); ev.stopImmediatePropagation(); } }, { capture: true, passive: false });
  }
}
})();
