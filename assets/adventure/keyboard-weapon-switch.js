// Tab mirrors the mobile weapon switch during gameplay, without taking focus
// navigation away from dialogues and menus.
window.addEventListener('keydown',event=>{
  if(event.defaultPrevented||event.code!=='Tab'||event.shiftKey||event.altKey||event.ctrlKey||event.metaKey)return;
  if(typeof cycleWeapon!=='function'||gameState!=='playing')return;
  if((typeof isGameStartGateActive==='function'&&isGameStartGateActive())||
    (typeof rpgIsActive==='function'&&rpgIsActive())||
    (typeof isDiscoveryItemModalOpen==='function'&&isDiscoveryItemModalOpen()))return;
  if(typeof screenFreezeForTest!=='undefined'&&screenFreezeForTest)return;
  if(event.target?.closest?.('button,input,textarea,select,[contenteditable="true"]'))return;
  if(document.querySelector('#game-wrapper.c35-active'))return;
  event.preventDefault();
  if(!event.repeat)cycleWeapon();
});
