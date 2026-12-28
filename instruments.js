(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const hero = document.querySelector('.hero');
  const openPanel = dialog => {
    if (document.querySelector('dialog[open]')) return;
    dialog.showModal();
    dialog.scrollTop = 0;
  };
  document.querySelectorAll('.instrument-panel').forEach(dialog => {
    dialog.querySelector('.dismiss').onclick = () => dialog.close();
    dialog.addEventListener('click', e => {
      if (e.target !== dialog) return;
      const r = dialog.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) dialog.close();
    });
    // The vehicle cursor also needs to follow top-layer changes.
    modalChanges.observe(dialog, {attributes:true, attributeFilter:['open']});
  });

  function shoot(){
    const star=$('meteor');
    if(!motion.matches && !document.hidden && hero.getBoundingClientRect().bottom>150){
      star.style.top=(14+Math.random()*11)+'%';
      star.style.left=(27+Math.random()*34)+'%';
      star.animate([
        {transform:'rotate(-26deg)',opacity:0},
        {opacity:.9,offset:.32},
        {transform:'rotate(-26deg) translateX(-26vw)',opacity:0}
      ],{duration:1050,easing:'ease-in'});
    }
    setTimeout(shoot,15000+Math.random()*15000);
  }
  setTimeout(shoot,5000);
  let engineering=false, still, prev;
  function altitude(){
    if (!engineering) return;
    const ratio=Math.min(1,Math.max(0,scrollY/Math.max(1,document.documentElement.scrollHeight-innerHeight)));
    $('alt').textContent=Math.round(ratio*40000).toLocaleString('en-US');
    document.querySelector('.alt-scale div').style.height=ratio*100+'%';
  }
  function toggleMode(){
    engineering=!engineering;
    document.documentElement.classList.toggle('engineering',engineering);
    $('mode').setAttribute('aria-pressed', String(engineering));
    $('instruments').hidden=!engineering;
    trigger.classList.toggle('hud-active',engineering);
    altitude();
  }
  $('mode').onclick=()=>{
    toggleMode();
    setPicker(false);
    trigger.focus({preventScroll:true});
  };
  addEventListener('scroll',altitude,{passive:true});
  addEventListener('resize',altitude);
  document.querySelector('.filters').addEventListener('click',altitude);
  new ResizeObserver(altitude).observe(document.body);
  let clicks=0, expiry;
  document.querySelector('.logo').addEventListener('click',()=>{
    clearTimeout(expiry);
    if (++clicks===5){clicks=0;toggleMode();}
    expiry=setTimeout(()=>clicks=0,850);
  });
  document.addEventListener('pointermove', e=>{
    const {clientX:x,clientY:y,timeStamp:time}=e;
    const nx=x/innerWidth-.5,ny=y/innerHeight-.5;
    if(!motion.matches && e.pointerType==='mouse' && scrollY<innerHeight){
      hero.style.setProperty('--dx',nx*12+'px');
      hero.style.setProperty('--dy',ny*8+'px');
    }
    if(!engineering || document.querySelector('dialog[open]')) return;
    $('coords').textContent=Math.round(x)+' / '+Math.round(y);
    $('attitude').firstElementChild.style.transform='rotate('+(-nx*94)+'deg) translateY('+ny*22+'%)';
    if(prev && time>prev.time){
      const dx=x-prev.x,dy=y-prev.y;
      if(dx || dy){
        const deg=(Math.round(Math.atan2(dx,-dy)*180/Math.PI)+360)%360;
        $('bearing').textContent=String(deg).padStart(3,'0')+'°';
        $('compass').firstElementChild.style.transform='rotate('+deg+'deg)';
        // Visual scale only: traversing a viewport width in one second = Mach 1.
        $('speed').textContent=Math.min(9.99,Math.hypot(dx,dy)*1000/(innerWidth*(time-prev.time))).toFixed(2);
        clearTimeout(still);
        still=setTimeout(()=>$('speed').textContent='0.00',200);
      }
    }
    prev={x,y,time};
  },{passive:true});
  const play=()=>openPanel($('flight-game'));
  $('play').onclick=play;
  let code='',lastKey=0;
  document.addEventListener('keydown',e=>{
    if(e.altKey || e.metaKey || e.ctrlKey || e.repeat || e.target.isContentEditable ||
      e.target.closest('input,select,textarea') || document.querySelector('dialog[open]'))return;
    if(e.timeStamp-lastKey>1600) code='';
    lastKey=e.timeStamp;
    code=(code+e.key.toLowerCase()).slice(-3);
    if(code==='fly'){code='';play();}
  });
})();
