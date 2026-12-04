// The well board keeps a flight plan and a calculator in this session only.
window.createTempleFlightGuide=function(wrapper,closeGuide){
  'use strict';
  const m=window.c35FlightModel;
  const base='chapter3-temple-assets/';
  const art={
    H:'balloon_hydrogen_red.webp',He:'balloon_helium_blue.webp',
    hero:'xiaov_balloon_float_v1.webp',well:'well-wall.webp',torch:'temple_wall_torch.png'
  };
  const icon=(key,alt='')=>'<img src="'+base+art[key]+'" alt="'+alt+'" draggable="false">';
  const gas=(type,data)=>'<div class="c35-guide-gas">'+icon(type)+'<strong>'+data+'</strong></div>';
  const pages=[
    ['一顆代表一百顆','<div class="c35-guide-figures">'+gas('H','遊戲 × 1')+'<b>＝</b>'+gas('H','現實等效 × '+m.equivalent)+'</div>'
      +'<div class="c35-guide-figures">'+gas('H','× '+m.count('H',m.minimum))+'<b>↑</b>'+gas('hero','基本浮空<br>等效 × '+(m.count('H',m.minimum)*m.equivalent).toLocaleString('zh-TW'))+'</div><p>這是遊戲等效模擬。</p>'],
    ['哪一種力量大？','<div class="c35-guide-figures">'+gas('H','氫（ㄑㄧㄥ）H₂<br>'+m.pointsPerBalloon.H+' 點')+gas('He','氦（ㄏㄞˋ）He<br>'+m.pointsPerBalloon.He+' 點')+'</div>'
      +'<strong class="c35-guide-value">小V基本浮空 '+m.minimum+' 點</strong><p>同樣大，氫稍強。氫可燃，氦本身不可燃。</p>'],
    ['飛出古井','<div class="c35-guide-well" style="background-image:url('+base+art.well+')">'
      +'<strong>出口 ↑ '+m.well+' 點</strong>'
      +'<div>'+icon('torch')+icon('He')+'<b>−1 顆</b></div><div>'+icon('torch')+icon('He')+'<b>−1 顆</b></div></div>'
      +'<p>火把會弄破氦氣球。氫氣遇火很危險。</p>'],
    ['我的飛行計畫','<label class="c35-guide-plan">我要準備幾顆氣球？<input inputmode="numeric" type="text" maxlength="4" pattern="[0-9]*" autocomplete="off" data-plan></label><button type="button" data-calc>計算機</button>']
  ];
  const overlay=document.createElement('dialog');
  overlay.id='c35-flight-guide';
  overlay.setAttribute('aria-labelledby','c35-guide-title');
  overlay.innerHTML='<header><h2 id="c35-guide-title"></h2><button type="button" aria-label="關閉" data-close>✕</button></header><section data-page></section><footer><button type="button" data-prev>上一頁</button><span data-counter></span><button type="button" data-next>下一頁</button></footer>';
  wrapper.append(overlay);
  const section=overlay.querySelector('[data-page]');
  const footer=overlay.querySelector('footer');
  const title=overlay.querySelector('h2');
  const previous=footer.querySelector('[data-prev]');
  const next=footer.querySelector('[data-next]');
  let page=0, calculator=false, plan='', expression='', answer='';
  function render(){
    title.textContent=calculator?'計算機':pages[page][0];
    footer.hidden=calculator;
    if(calculator){
      const keys=['7','8','9','÷','4','5','6','×','1','2','3','−','0','.','=','+','清除','⌫'];
      section.innerHTML='<div class="c35-guide-display"><output data-expression></output><output aria-live="polite" data-answer></output></div><div class="c35-guide-keys">'
        +keys.map(key=>'<button type="button" data-key="'+key+'">'+key+'</button>').join('')
        +'</div><button type="button" data-back>返回告示牌</button>';
      section.querySelector('[data-expression]').textContent=expression||'0';
      section.querySelector('[data-answer]').textContent=answer;
    }else{
      section.innerHTML=pages[page][1];
      const entry=section.querySelector('[data-plan]');
      if(entry)entry.value=plan;
      previous.disabled=page===0;
      next.textContent=page===pages.length-1?'完成':'下一頁';
      footer.querySelector('[data-counter]').textContent=(page+1)+' / '+pages.length;
    }
  }
  function press(key){
    if(key==='清除'){expression='';answer='';}
    else if(key==='⌫'){expression=expression.slice(0,-1);answer='';}
    else if(key==='='){
      const result=m.calculate(expression);
      answer=result===null?'請檢查算式':'＝ '+result;
    }else if(expression.length<30){expression+=key;answer='';}
    section.querySelector('[data-expression]').textContent=expression||'0';
    section.querySelector('[data-answer]').textContent=answer;
  }
  overlay.addEventListener('input',event=>{
    if(event.target.matches('[data-plan]')){
      plan=event.target.value.replace(/\D/g,'');
      event.target.value=plan;
    }
  });
  overlay.addEventListener('click',event=>{
    const button=event.target.closest('button');
    if(!button)return;
    if(button.matches('[data-close]')||button===next&&page===pages.length-1){overlay.close();return;}
    if(button.dataset.key!==undefined){press(button.dataset.key);return;}
    if(button===previous)page--;
    if(button===next)page++;
    if(button.matches('[data-calc]'))calculator=true;
    if(button.matches('[data-back]'))calculator=false;
    render();
    if(calculator)section.querySelector('[data-key]')?.focus();
    else if(button.matches('[data-back]'))section.querySelector('[data-calc]')?.focus();
  });
  overlay.addEventListener('close',closeGuide);
  return {open(){page=0;calculator=false;render();overlay.showModal();},close(){overlay.close();}};
};
