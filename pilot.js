(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const text = (tr,en) => document.documentElement.lang==='tr' ? tr : en;
  const panel=$('flight-game'), canvas=$('course'), c=canvas.getContext('2d',{alpha:false});
  const controls=Array.from(panel.querySelectorAll('[data-key]'));
  const held=new Set(), progress=panel.querySelector('.course-progress div');
  const clamp=(x,low,high)=>Math.max(low,Math.min(high,x));
  const {sin,cos,PI}=Math, tau=PI*2;
  const rings=[[0,140],[68,143],[102,197],[5,220],[-80,177],[-125,94],[-32,108],
    [62,184],[122,142],[22,84],[-91,155],[0,200]].map(([x,y],i)=>({x,y,z:330+425*i}));
  const radius=39;
  let state, plane, frame, last, hit, next, score, notice, best=0;
  try {best=Number(localStorage.getItem('at.flight.best'))||0;}catch{}
  // World units are meters. Camera follows the aircraft from 90 m aft and 18 m above.
  const f=450, center=360, horizon=151, aft=90;
  function project(x,y,z){
    const k=f/(z-plane.z+aft);
    return [center+(x-plane.x)*k,horizon+(plane.y+18-y)*k];
  }
  function poly(ctx,color,pts,edge){
    ctx.fillStyle=color;ctx.beginPath();ctx.moveTo(...pts[0]);
    for(let i=1;i<pts.length;i++)ctx.lineTo(...pts[i]);
    ctx.closePath();ctx.fill();
    if(edge){ctx.strokeStyle=edge;ctx.lineWidth=.7;ctx.stroke();}
  }
  function oval(ctx,x,y,w,h,fill){
    ctx.fillStyle=fill;ctx.beginPath();ctx.ellipse(x,y,w,h,0,0,tau);ctx.fill();
  }
  function gradient(ctx,a,b,colors){
    const g=ctx.createLinearGradient(0,a,0,b);
    colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));return g;
  }
  let seed=312;
  function rand(){seed=seed*16807%2147483647;return seed/2147483647;}
  const sky=document.createElement('canvas');
  const coast=[];
  function prepareScene(){
    sky.width=1440;sky.height=840;
    const bg=sky.getContext('2d');
    bg.scale(2,2);
    bg.fillStyle=gradient(bg,0,horizon,['#22529a','#65ade0','#ffdfad']);
    bg.fillRect(0,0,720,horizon);
    const glow=bg.createRadialGradient(535,116,5,535,116,155);
    glow.addColorStop(0,'#fffcea');glow.addColorStop(.24,'#ffcf83cc');glow.addColorStop(1,'#ff9e4600');
    bg.fillStyle=glow;bg.fillRect(0,0,720,horizon);
    oval(bg,535,116,16,16,'#fffce9');
    for(let i=0;i<30;i++){
      const x=rand()*750,y=rand()*103+24;
      for(let j=0;j<9;j++)oval(bg,x+rand()*75,y+rand()*5,4+rand()*36,rand()*3+.4,'#fff4df35');
    }
    for(let j=0;j<3;j++){
      const ridge=[[0,horizon]];
      for(let x=0;x<=720;x+=4){
        const r=1-Math.exp(-((x-365)**2)/18000);
        const y=150-r*(41-j*10+12*sin(x*.049+j*6)+6*sin(x*.14)+rand()*9);
        ridge.push([x,y]);
      }
      ridge.push([720,horizon]);poly(bg,['#b49fa4','#918ba1','#747e97'][j],ridge);
    }
    bg.fillStyle=gradient(bg,horizon,420,['#eebaa0','#639ec1','#1b729c','#09456d']);
    bg.fillRect(0,horizon,720,420-horizon);
    for(let i=0;i<2300;i++){
      const y=rand()**2*267,x=rand()*720;
      bg.fillStyle=Math.abs(x-535)<rand()*(28+y*.38)?'#fff0b896':'#c0efff33';
      bg.fillRect(x,y+horizon,rand()*(3+y*.057),.35+y*.003);
    }
    // Procedural coastal terrain. Draw the farthest strips first.
    for(let side of [-1,1]){
      const rows=[];
      for(let z=-120;z<=8400;z+=42){
        const shore=292+42*sin(z*.009+side)+20*sin(z*.024)+rand()*22;
        const row=[];
        for(let j=0;j<=8;j++){
          const x=side*(shore+[0,8,40,105,200,320,480,680,940][j]);
          const h=[0,4,38,87,158,237,310,358,440][j]*(.79+.24*sin(z*.007+side*3+j*.7)+rand()*.3);
          row.push([x,h,z]);
        }
        rows.push(row);
      }
      coast.push(rows);
    }
  }
  function landscape(){
    c.drawImage(sky,0,0,720,420);
    const palette=['#dabf96','#548b86','#356978','#2b5467','#294962','#283d58','#2f4862','#465979'];
    for(const rows of coast){
      let old=null;
      for(let i=rows.length-1;i>=0;i--){
        const z=rows[i][0][2]-plane.z+aft;
        if(z>2800)continue;
        if(z<56)break;
        const now=rows[i].map(v=>project(...v));
        if(old){
          c.globalAlpha=clamp(1-(z-500)/2250,.02,1);
          for(let j=7;j>=0;j--){
            const a=now[j],b=now[j+1],d=old[j],e=old[j+1];
            if(Math.min(a[0],d[0])>728 || Math.max(a[0],d[0])< -8)continue;
            const tone=palette[j];
            poly(c,tone,[a,b,e,d],tone);
            poly(c,(i+j)%3===0?'#ffe3ae2d':'#061c331f',[b,d,e]);
          }
        }
        old=now;
      }
    }
    c.globalAlpha=1;
    for(let i=0;i<135;i++){
      const z=(i*139-plane.z%1050+1050)%1050+25;
      const k=450/z;
      const x=360+(230*sin(i*152.91)-plane.x)*k,y=horizon+(plane.y+18)*k;
      if(y<420){c.fillStyle='#c7faff65';c.fillRect(x,y,7*k,k);}
    }
  }
  function gate(g,i){
    const dist=g.z-plane.z;
    if(dist>1640)return;
    const [x,y]=project(g.x,g.y,g.z), r=radius*f/(dist+aft);
    const current=i===next;
    c.save();c.translate(x,y);
    c.globalAlpha=current?1:clamp(1-dist/1700,.12,.55);
    const color=current?'#ff9132':'#9debff';
    function arc(start,end,line,w){
      c.beginPath();c.arc(0,0,r,start,end);c.lineWidth=w;c.strokeStyle=line;c.stroke();
    }
    const w=clamp(r*.065,2.6,11);
    arc(0,tau,'#3529227d',w+2);
    arc(0,tau,color,w);
    for(let j=0;j<12;j++)arc(j*tau/12,j*tau/12+.135,'#fff9da',w);
    if(current){
      const inline=Math.hypot(g.x-plane.x,g.y-plane.y)<radius;
      arc(0,tau,inline?'#c1fffc':'#fff2aa',1.2);
      for(let a=0;a<4;a++){
        poly(c,'#ffedb2',[[-5,-r-w-8],[5,-r-w-8],[0,-r-w-2]],'#cf642c');
        c.rotate(PI/2);
      }
      c.font='bold 13px monospace';c.textAlign='center';c.fillStyle='white';c.shadowColor='#09263f';c.shadowBlur=4;
      c.fillText(Math.ceil(dist)+' m',0,-r-w-15);
    }
    c.restore();
  }
  function jet(){
    const s=plane,bank=-s.bank,theta=s.pitch;
    // Project the airframe in local right/up/forward coordinates after roll and pitch.
    function model(x,y,z){
      const bx=x*cos(bank)-y*sin(bank), by=x*sin(bank)+y*cos(bank);
      const k=f/(aft+z*cos(theta)-by*sin(theta));
      return [center+bx*k,horizon+(18-by*cos(theta)-z*sin(theta))*k];
    }
    const surface=(color,pts,edge)=>poly(c,color,pts.map(p=>model(...p)),edge);
    for(const side of [-1,1]){
      const wing=pts=>pts.map(([x,y,z])=>[x*side,y,z]);
      const tip=model(16*side,1.2,-4);
      const vapor=c.createLinearGradient(tip[0],tip[1],tip[0]+side*75,tip[1]+118);
      vapor.addColorStop(0,'#fff9');vapor.addColorStop(1,'#efffff00');
      poly(c,vapor,[tip,[tip[0]+side*62,tip[1]+118],[tip[0]+side*80,tip[1]+118]]);
      surface('#b8cce0',wing([[1,.25,9],[16,1.2,-3],[16,1.2,-5],[1,-.5,-4]]),'#334b68');
      surface(side>0?'#fff2d0':'#eef7ff',wing([[1,.3,9],[16,1.25,-3],[13,1,-4],[1,.4,0]]));
      surface('#2460b3',wing([[9,1,2.6],[11,1,1],[14,1,-4.8],[12,1,-4.5]]));
      surface('#144993',wing([[15,1,-3],[16,3,-5],[16,1,-5]]));
      oval(c,...tip,2.3,2.3,side<0?'#ff403c':'#66ffbb');
    }
    for(let j=0;j<12;j++){
      const z=16-j*2.4, v=clamp(j/4,.1,1);
      const pt=model(0,0,z);
      oval(c,...pt,12*v,11*v,'#294164');
      oval(c,pt[0],pt[1]-1,11*v,10*v,j>9?'#7b9dba':'#f5fbff');
    }
    oval(c,...model(0,1.9,7),7.2,8,'#183859');
    oval(c,...model(.5,2.6,7),4.6,4,'#5cabc9');
    for(const side of [-1,1]){
      const wing=pts=>pts.map(([x,y,z])=>[x*side,y,z]);
      surface('#d8e8f2',wing([[1,0,-6],[6,.2,-13],[6,.2,-15],[0,0,-13]]),'#284769');
      surface('#2875cd',wing([[1,1,-5],[3.5,6,-11],[3.5,6.5,-14],[1,1,-13]]),'#162e57');
      surface('#f1ad3c',wing([[3,5.3,-10],[3.5,6,-11],[3.5,6.5,-14],[3,5.5,-14]]));
      const pt=model(1.05*side,-.2,-12);
      oval(c,...pt,6.5,6.5,'#23334b');oval(c,...pt,4,4,'#fd9058');oval(c,...pt,2.6,2.6,'#fff6c0');
    }
  }
  function draw(){
    const s=plane;
    c.setTransform(2,0,0,2,0,0);
    landscape();
    for(let i=rings.length-1;i>=next;i--)gate(rings[i],i);
    // Show the point where the aircraft would cross the next gate in level flight.
    if(state==='running' && next<rings.length){
      const ring=rings[next];
      const [x,y]=project(s.x,s.y,ring.z);
      const alignment=Math.hypot(ring.x-s.x,ring.y-s.y);
      c.save();c.translate(x,y);
      c.globalAlpha=clamp((ring.z-s.z-42)/55,0,1);
      c.beginPath();c.arc(0,0,4,0,tau);
      c.moveTo(-15,0);c.lineTo(-4,0);c.moveTo(4,0);c.lineTo(15,0);c.moveTo(0,-4);c.lineTo(0,-9);
      c.lineWidth=4;c.strokeStyle='#05243cad';c.stroke();
      c.lineWidth=1.8;c.strokeStyle=alignment<radius?'#70ffe4':'#fff';c.stroke();c.restore();
    }
    jet();
    if(state==='running' && next<rings.length){
      const g=rings[next], [tx,ty]=project(g.x,g.y,g.z);
      if(tx<18||tx>702||ty<64||ty>400){
        c.save();c.translate(clamp(tx,25,695),clamp(ty,74,393));c.rotate(Math.atan2(ty-210,tx-360));
        poly(c,'#ffbd51',[[10,0],[-7,-8],[-7,8]],'white');c.restore();
      }
      if(notice && s.z<notice.until){
        c.textAlign='center';c.font='bold 19px Inter, sans-serif';
        c.fillStyle='#0c2340cc';c.fillRect(285,72,150,32);
        c.fillStyle=notice.good?'#85ffdb':'#ffb89a';c.fillText(notice.label,360,95);
      }
    }
    $('hits').textContent=hit+' / '+rings.length;
    $('plane-alt').textContent=Math.round(s.y*3.28084)+' ft';
    $('kts').textContent=Math.round(s.speed*1.944)+' kt';
    $('points').textContent=score;
    progress.style.width=Math.min(100,100*s.z/rings.at(-1).z)+'%';
  }
  function step(dt){
    const s=plane;
    const horizontal=Number(held.has('ArrowRight'))-Number(held.has('ArrowLeft'));
    const vertical=Number(held.has('ArrowUp'))-Number(held.has('ArrowDown'));
    const response=1-Math.exp(-5.5*dt);
    s.bank+=(horizontal*.79-s.bank)*response;
    s.pitch+=(vertical*.34-s.pitch)*response;
    s.speed=128+next*2.9;
    s.x=clamp(s.x+sin(s.bank)*95*dt,-215,215);
    s.y=clamp(s.y+sin(s.pitch)*s.speed*dt,40,275);
    s.z+=dt*s.speed*cos(s.pitch);
    const target=rings[next];
    if(s.z<target.z)return;
    const distance=Math.hypot(target.x-s.x,target.y-s.y);
    const good=distance<radius,award=distance<13?150:100;
    if(good){hit++;score+=award;}
    notice={good,until:s.z+120,label:good?'+'+award:text('Kaçırdın','Missed')};
    if(++next===rings.length)finish();
  }
  function loop(now){
    if(state!=='running')return;
    let left=Math.min(.08,Math.max(0,(now-last)/1000));last=now;
    while(left>0 && state==='running'){
      const dt=Math.min(left,1/90);
      step(dt);left-=dt;
    }
    draw();
    if(state==='running')frame=requestAnimationFrame(loop);
  }
  function release(){
    held.clear();
    controls.forEach(el=>el.classList.remove('on'));
  }
  function overlay(label,summary,action){
    const box=$('result');
    box.classList.toggle('report',!!label);
    box.querySelector('strong').textContent=label;
    box.querySelector('span').textContent=summary;
    $('start').textContent=action;
    box.hidden=false;
    $('pause').hidden=true;
    $('start').focus({preventScroll:true});
  }
  function reset(){
    cancelAnimationFrame(frame);release();
    state='ready';notice=null;score=hit=next=0;
    plane={x:0,y:140,z:0,bank:0,pitch:0,speed:128};
    overlay('','',text('Uçuşa başla','Start flight'));
    draw();
  }
  function finish(){
    state='finished';release();
    best=Math.max(score,best);
    try{localStorage.setItem('at.flight.best',String(best));}catch{}
    overlay(hit+'/'+rings.length+' '+text('halka','rings'),text('Puan ','Score ')+score+text(' · Rekor ',' · Best ')+best,text('Tekrar uç','Fly again'));
  }
  function start(){
    if(state==='running')return;
    if(state==='finished')reset();
    state='running';$('result').hidden=true;$('pause').hidden=false;
    last=performance.now();frame=requestAnimationFrame(loop);
  }
  function pause(){
    if(state!=='running')return;
    cancelAnimationFrame(frame);release();state='paused';
    overlay(text('Uçuş duraklatıldı','Flight paused'),'',text('Devam et','Resume'));
  }
  $('pause').onclick=pause;
  $('start').onclick=start;
  new MutationObserver(()=>{
    if(panel.open){
      if(!coast.length)prepareScene();
      reset();
    }
    else{state='closed';cancelAnimationFrame(frame);release();}
  }).observe(panel,{attributes:true,attributeFilter:['open']});
  function control(key,down){
    if(state!=='running')return;
    if(down)held.add(key);else held.delete(key);
    controls.forEach(el=>el.classList.toggle('on',held.has(el.dataset.key)));
  }
  const bindings={KeyW:'ArrowUp',KeyS:'ArrowDown',KeyA:'ArrowLeft',KeyD:'ArrowRight'};
  for(const type of ['keydown','keyup'])document.addEventListener(type,e=>{
    if(!panel.open || e.altKey || e.ctrlKey || e.metaKey)return;
    if(e.code==='KeyP' && type==='keydown' && !e.repeat){
      if(state==='running')pause();else if(state==='paused')start();
    }
    const key=bindings[e.code]||e.key;
    if(key.startsWith('Arrow')){e.preventDefault();control(key,type==='keydown');}
  });
  for(const el of controls){
    el.onpointerdown=e=>{el.setPointerCapture(e.pointerId);control(el.dataset.key,true);};
    el.onlostpointercapture=()=>control(el.dataset.key,false);
    el.oncontextmenu=e=>e.preventDefault();
  }
  window.addEventListener('blur',pause);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();});
})();
