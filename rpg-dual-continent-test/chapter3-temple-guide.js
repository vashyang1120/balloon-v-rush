// The well board keeps the calculator's expression for the current session.
window.createTempleFlightGuide=function(wrapper,wellHeat,closeGuide){
  'use strict';
  const model=window.c35FlightModel;
  const base='chapter3-temple-assets/';
  const art={
    H:'balloon_hydrogen_red.webp',He:'balloon_helium_blue.webp',U:'item_mystery_floating_balloon.png',
    hero:'xiaov_balloon_float_v1.webp',well:'well-wall.webp',torch:'temple_wall_torch.png'
  };
  const icon=(key,alt='')=>'<img src="'+base+art[key]+'" alt="'+alt+'" draggable="false">';
  const gas=(type,label,number)=>'<div class="c35-guide-gas">'+icon(type)+'<div><strong>'+label+
    '</strong><span class="c35-guide-number">'+number+'</span></div></div>';
  const shaft='<div class="c35-guide-well" style="background-image:url('+base+art.well+')">';
  const heatRows=[...wellHeat].sort((a,b)=>a.level-b.level).map(({side})=>
    '<div class="c35-guide-heat" data-wall="'+(side<0?'left':'right')+'"><span class="c35-guide-torch">'+
    icon('torch',side<0?'左側火把':'右側火把')+'</span><span class="c35-guide-loss">'+
    icon('He','氦氣球')+'<b>−1 顆</b></span></div>'
  ).join('');
  const keys=['7','8','9','÷','4','5','6','×','1','2','3','−','0','.','=','+'];
  const calculator='<div class="c35-guide-calculator"><div class="c35-guide-readout"><div class="c35-guide-display">'+
    '<output data-expression aria-label="算式"></output><output aria-live="polite" data-answer aria-label="結果"></output></div>'+
    '<div class="c35-guide-tools"><button type="button" data-key="清除">清除</button>'+
    '<button type="button" data-key="⌫" aria-label="退格">⌫</button></div></div>'+
    '<div class="c35-guide-keys">'+keys.map(key=>'<button type="button" data-key="'+key+'"'+
      (/^[0-9.]$/.test(key)?'':' class="c35-guide-operation"')+'>'+key+'</button>').join('')+'</div></div>';
  const pages=[
    ['氣球怎麼讓小V浮起來？','<div class="c35-guide-figures">'+gas('He','遊戲氦氣球','× 1')+
      '<b>≈</b>'+gas('He','現實氦氣球','× '+model.equivalent.toLocaleString('zh-TW'))+'</div>'+
      '<div class="c35-guide-summary">'+icon('hero','小V抓住氣球浮空')+
      '<p>遊戲簡化設定：標準氫氣球 '+model.count('H',model.minimum)+' 顆、氦氣球 '+model.count('He',model.minimum)+' 顆、金色星形 '+model.count('U',model.minimum)+' 顆可起飛。</p></div>'],
    ['古井有多高？','<div class="c35-guide-route">'+shaft+'<strong>地面 ↑</strong><i aria-hidden="true"></i>'+
      '<strong>井底</strong></div><div class="c35-guide-baseline"><p>井道無障礙時，飛到地面需要：</p>'+
      '<div class="c35-guide-figures">'+gas('H','氫 ㄑㄧㄥ',model.count('H',model.well)+' 顆')+
      gas('He','氦 ㄏㄞˋ',model.count('He',model.well)+' 顆')+
      gas('U','金色星形',model.count('U',model.well)+' 顆')+'</div></div></div>'],
    ['你要準備幾顆氣球？',shaft+'<strong>地面 ↑</strong>'+heatRows+'</div>'+
      '<p>每處火把會弄破 1 顆氦氣球。</p><p class="c35-guide-safety">現實安全：氫氣易燃，氣球請遠離明火。</p>'],
    ['計算機',calculator]
  ];
  const overlay=document.createElement('dialog');
  overlay.id='c35-flight-guide';
  overlay.setAttribute('aria-labelledby','c35-guide-title');
  overlay.innerHTML='<header><h2 id="c35-guide-title"></h2><button type="button" data-close>返回遊戲</button></header>'+
    '<section data-page></section><footer><button type="button" data-prev>上一頁</button>'+
    '<span data-counter></span><button type="button" data-next>下一頁</button></footer>';
  wrapper.append(overlay);
  const section=overlay.querySelector('[data-page]');
  const title=overlay.querySelector('h2');
  const previous=overlay.querySelector('[data-prev]');
  const next=overlay.querySelector('[data-next]');
  let page=0, expression='', answer='';
  function showCalculation(){
    section.querySelector('[data-expression]').textContent=expression||'0';
    section.querySelector('[data-answer]').textContent=answer;
  }
  function render(){
    const [heading,content]=pages[page];
    const calculatorPage=page===pages.length-1;
    title.textContent=heading;
    overlay.classList.toggle('c35-guide-with-calculator',calculatorPage);
    section.innerHTML=content;
    previous.disabled=page===0;
    next.hidden=calculatorPage;
    overlay.querySelector('[data-counter]').textContent=(page+1)+' / '+pages.length;
    if(calculatorPage)showCalculation();
  }
  function press(key){
    if(key==='清除'){expression='';answer='';}
    else if(key==='⌫'){expression=expression.slice(0,-1);answer='';}
    else if(key==='='){
      const result=model.calculate(expression);
      answer=result===null?'請檢查算式':'＝ '+result;
    }else if(expression.length<30){expression+=key;answer='';}
    showCalculation();
  }
  overlay.addEventListener('click',event=>{
    const button=event.target.closest('button');
    if(!button)return;
    if(button.matches('[data-close]')){overlay.close();return;}
    if(button.dataset.key!==undefined){press(button.dataset.key);return;}
    if(button===previous)page--;
    if(button===next)page++;
    render();
    if(next.hidden) section.querySelector('[data-key="7"]').focus();
  });
  overlay.addEventListener('close',closeGuide);
  return {open(){page=0;render();overlay.showModal();},close(){overlay.close();}};
};
