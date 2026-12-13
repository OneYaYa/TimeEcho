import {icon} from "./pixel/title.js";

export function bindPanel(game) {
  const $=id=>document.getElementById(id),ui=game.ui,renderer=game.renderer;
  const key='time-echo-preferences';
  let options={sound:true,hints:true,scale:1,effects:!matchMedia('(prefers-reduced-motion: reduce)').matches};
  try { Object.assign(options,JSON.parse(localStorage.getItem(key)||'{}')); } catch {}
  function refresh(){
    const enabled=v=>v?'开启':'关闭';
    game.audio.setEnabled(options.sound);
    renderer.hints=options.hints;
    renderer.effects=ui.effects=options.effects;
    renderer.scale=options.scale;
    $('title-audio').innerHTML=icon(options.sound?'sound':'silent');
    $('title-audio').title=options.sound?'关闭声音':'开启声音';
    $('audio-mode').textContent=enabled(options.sound);
    $('fx-mode').textContent=enabled(options.effects);
    $('hint-mode').textContent=enabled(options.hints);
    $('zoom-mode').textContent=options.scale===1?'标准':options.scale>1?'近景':'远景';
    try {localStorage.setItem(key,JSON.stringify(options));} catch {}
  }
  game.toggleSound=()=>{
    options.sound=!options.sound;refresh();
    if(options.sound)game.audio.play("choice");
  };
  $('fx-mode').onclick=()=>{options.effects=!options.effects;refresh();};
  $('hint-mode').onclick=()=>{options.hints=!options.hints;refresh();};
  $('zoom-mode').onclick=()=>{options.scale=options.scale===1?1.28:options.scale>1?.83:1;refresh();};
  function settings(){
    $('exit-button').classList.toggle('hidden',!game.started);
    $('settings-message').textContent='';
    ui.openModal('settings-modal');
  }
  $('settings-button').onclick=$('in-game-settings').onclick=settings;
  $('exit-button').onclick=()=>{
    if(!game.save()){ $('settings-message').textContent='本机无法写入存档，仍停留在当前游戏。';return; }
    ui.closeModal('settings-modal'); game.keys.clear();game.started=false;
    ui.showTitle(true);
  };
  $('confirm-start').onclick=()=>{ui.closeModal('replace-modal');game.newGame();};
  document.querySelectorAll('.expand').forEach(b=>b.onclick=async()=>{
    try {
      if(document.fullscreenElement)await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    }catch{
      settings();
      $('settings-message').textContent='当前窗口不支持全屏，请使用浏览器的全屏模式。';
    }
  });
  document.addEventListener('fullscreenchange',()=>{
    const b=document.querySelector('.title-tools .expand');
    b.innerHTML=icon(document.fullscreenElement?'exit':'full');
    b.title=document.fullscreenElement?'退出全屏':'全屏';
  });
  document.addEventListener('keydown',e=>{
    if(e.defaultPrevented||e.repeat||e.isComposing)return;
    const modal=[...document.querySelectorAll('.modal-layer:not(.hidden)')].at(-1);
    if(e.key==='Escape'){
      if(modal){
        if(modal.id!=='prologue-modal')ui.closeModal(modal.id);
      }else if(game.started&&!ui.hasBlockingModal()&&!game.transit)settings();
    }else if(modal){
      if(e.target.tagName==='INPUT')return;
      if(modal.id==='journal-modal'&&['j','m'].includes(e.key.toLowerCase())){
        e.preventDefault();
        if(e.key.toLowerCase()==='m'&&!$('tab-map').classList.contains('active'))document.querySelector('[data-tab="map"]').click();
        else ui.closeModal(modal.id);
      }
      if(['inspect-modal','help-modal'].includes(modal.id)&&['Enter','e','E'].includes(e.key)){e.preventDefault();ui.closeModal(modal.id);}
      if(modal.id==='prologue-modal'){
        const buttons=[...modal.querySelectorAll('button')];
        if(['ArrowUp','ArrowDown','w','s'].includes(e.key)){
          const n=buttons.indexOf(document.activeElement);
          buttons[(n+(e.key==='ArrowUp'||e.key==='w'?-1:1)+buttons.length)%buttons.length].focus();
        }
        if(e.key==='Enter'&&!buttons.includes(document.activeElement)){e.preventDefault();buttons[0].click();}
      }
    }else if(e.key==='Tab'&&game.started&&game.candidates().length>1){
      e.preventDefault();game.cycle();
    }
  });
  $('cycle-target').onclick=e=>{e.stopPropagation();game.cycle();};
  const act=()=>{if(!ui.hasBlockingModal()&&game.started)game.interact();};
  $('interaction-hint').onclick=$('tap-action').onclick=act;
  const pad=$('move-pad'),stick=pad.firstElementChild;
  let pointer;
  const clear=()=>{game.keys.clear();stick.style.transform='';pointer=null;};
  const drag=e=>{
    if(pointer!==e.pointerId)return;
    const d=pad.getBoundingClientRect(),x=(e.clientX-d.x)/d.width-.5,y=(e.clientY-d.y)/d.height-.5;
    const r=Math.hypot(x,y),m=26/Math.max(r,.4);
    stick.style.transform='translate('+x*m+'px,'+y*m+'px)';
    game.keys.clear();
    if(Math.abs(x)>.1&&Math.abs(x)>r*.36)game.keys.add(x<0?'left':'right');
    if(Math.abs(y)>.1&&Math.abs(y)>r*.36)game.keys.add(y<0?'up':'down');
    if(r>.38)game.keys.add('run');
  };
  pad.onpointerdown=e=>{pointer=e.pointerId;pad.setPointerCapture(pointer);drag(e);};
  pad.onpointermove=drag;
  pad.onlostpointercapture=pad.onpointercancel=clear;
  window.addEventListener('blur',clear);
  refresh();
}
