(() => {
 const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 const map=$('.map-view'),spread=$('.spread');let transitionBusy=false;
 function changeView(toMap){
  if(!map||transitionBusy)return;
  transitionBusy=true;
  const controls=$$('.back-map,.open-spread');controls.forEach(b=>b.disabled=true);
  const image=map.querySelector('img'),r=image.getBoundingClientRect();
  if(r.width&&r.height){const scale=Math.min(r.width/1440,r.height/540);document.body.style.setProperty('--sx',(r.left+(r.width-1440*scale)/2+315*scale)+'px');document.body.style.setProperty('--sy',(r.top+(r.height-540*scale)/2+330*scale)+'px');}
  const apply=()=>{map.hidden=!toMap;spread.hidden=toMap;window.scrollTo({top:0,behavior:'instant'});const h=(toMap?map:spread).querySelector('h1,h2');if(h){h.tabIndex=-1;h.focus({preventScroll:true});}history.replaceState(null,'',toMap?'#map':location.pathname);document.body.dataset.view=toMap?'map':'spread';};
  if(reduced){apply();transitionBusy=false;controls.forEach(b=>b.disabled=false);return;}
  document.body.classList.add('is-transitioning');
  setTimeout(apply,540);
  setTimeout(()=>{document.body.classList.remove('is-transitioning');transitionBusy=false;controls.forEach(b=>b.disabled=false);},1160);
 }
 $$('.back-map').forEach(b=>b.addEventListener('click',()=>changeView(true)));
 $('.open-spread')?.addEventListener('click',()=>changeView(false));
 if(map&&location.hash==='#map'){map.hidden=false;spread.hidden=true;}
 const menu=$('#study-menu'),toggle=$('.menu-toggle');
 function closeDialog(dialog,after){if(!dialog||dialog.classList.contains('is-closing'))return;dialog.classList.add('is-closing');setTimeout(()=>{dialog.close();dialog.classList.remove('is-closing');after?.();},reduced?0:560);}
 toggle?.addEventListener('click',()=>{menu.showModal();toggle.setAttribute('aria-expanded','true');});
 $('.close-menu')?.addEventListener('click',()=>closeDialog(menu));menu?.addEventListener('request-close',()=>closeDialog(menu));
 menu?.addEventListener('click',e=>{const r=menu.getBoundingClientRect();if(e.target===menu&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)||e.target.matches('.mega-grid,.mega-header,.mega-main,.mega-services,.mega-contact'))closeDialog(menu);});
 menu?.addEventListener('cancel',e=>{e.preventDefault();closeDialog(menu);});
 menu?.addEventListener('close',()=>{toggle.setAttribute('aria-expanded','false');toggle.focus();});
 $('.menu-directions')?.addEventListener('click',()=>closeDialog(menu,()=>changeView(false)));
 const viewer=$('.image-dialog');
 $$('.reference-image').forEach(b=>b.addEventListener('click',()=>{viewer.querySelector('img').src=b.dataset.image;viewer.showModal();}));
 $('.close-image')?.addEventListener('click',()=>closeDialog(viewer));
 viewer?.addEventListener('cancel',e=>{e.preventDefault();closeDialog(viewer);});
 viewer?.addEventListener('click',e=>{if(e.target===viewer)closeDialog(viewer);});
 // Particle text: a continuous gather and local displacement following the pointer.
 $$('.contact-word').forEach(word=>{
  const text=word.dataset.word||word.textContent.trim(),canvas=document.createElement('canvas');canvas.setAttribute('aria-hidden','true');word.append(canvas);const ctx=canvas.getContext('2d');
  let mask=null,points=[],W=0,H=0,raf=0,last=0,reveal=0,revealV=0,hovered=false,focused=false,pinned=false,leaveTimer=0;
  const mouse={x:-10000,y:-10000,px:-10000,py:-10000,vx:0,vy:0,energy:0,energyV:0,time:0};
  const smooth=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
  const spring=(x,v,target,dt,w)=>{const o=x-target,d=Math.exp(-w*dt),t=v+w*o;return[target+(o+t*dt)*d,(v-w*t*dt)*d];};
  const wake=()=>{if(!raf)raf=requestAnimationFrame(draw);};
  function draw(now=performance.now()){
   raf=0;const dt=last?Math.min((now-last)/1000,.04):1/60;last=now;
   const target=reduced||hovered||focused||pinned?1:0;[reveal,revealV]=reduced?[target,0]:spring(reveal,revealV,target,dt,target?6.5:5.5);
   const age=now-mouse.time,energyTarget=!reduced&&hovered&&age<120?Math.min(1,Math.hypot(mouse.vx,mouse.vy)/.9):0;
   [mouse.energy,mouse.energyV]=spring(mouse.energy,mouse.energyV,energyTarget,dt,energyTarget?12:7);
   const fill=smooth(.25,.97,reveal),scatter=11*(1-reveal),R=Math.max(68,Math.min(200,W*.15)),energy=mouse.energy*reveal;
   ctx.clearRect(0,0,W,H);ctx.globalAlpha=fill;if(mask&&fill>0)ctx.drawImage(mask,0,0);ctx.globalAlpha=1;
   if(energy>.002){const g=ctx.createRadialGradient(mouse.x,mouse.y,R*.1,mouse.x,mouse.y,R);g.addColorStop(0,`rgba(0,0,0,${energy*.97})`);g.addColorStop(.65,`rgba(0,0,0,${energy*.78})`);g.addColorStop(1,'rgba(0,0,0,0)');ctx.globalCompositeOperation='destination-out';ctx.fillStyle=g;ctx.fillRect(mouse.x-R,mouse.y-R,R*2,R*2);ctx.globalCompositeOperation='source-over';}
   const buckets=Array.from({length:6},()=>[]);let moving=false;
   for(const p of points){const dx=mouse.x-p.x,dy=mouse.y-p.y,d=Math.hypot(dx,dy),u=Math.max(0,1-d/R),force=u*u*energy;const tx=dx*.38*force+mouse.vx*22*force,ty=dy*.38*force+mouse.vy*22*force;
    [p.ox,p.vx]=spring(p.ox,p.vx,tx,dt,9+p.spring);[p.oy,p.vy]=spring(p.oy,p.vy,ty,dt,9+p.spring);if(Math.abs(p.ox)+Math.abs(p.oy)>.04)moving=true;
    const alpha=Math.min(1,(1-fill)*.88+fill*u*energy),bucket=Math.min(5,Math.floor(alpha*6));if(alpha>.015)buckets[bucket].push(p);
   }
   ctx.fillStyle='#fff';for(let b=0;b<6;b++){ctx.globalAlpha=(b+.65)/6;ctx.beginPath();for(const p of buckets[b]){const x=p.x+p.dx*scatter+p.ox,y=p.y+p.dy*scatter+p.oy;ctx.rect(x,y,p.r,p.r);}ctx.fill();}ctx.globalAlpha=1;
   canvas.dataset.state=energy>.02?'following':fill===1?'solid':reveal>.002?'transition':'scattered';
   if(Math.abs(target-reveal)>.0005||Math.abs(revealV)>.003||mouse.energy>.001||Math.abs(mouse.energyV)>.003||moving||energyTarget>0)wake();else last=0;
  }
  async function build(){await document.fonts.ready;const w=Math.round(word.clientWidth);if(!w)return;const probe=document.createElement('canvas').getContext('2d');probe.font='800 1000px Steelfish';const pm=probe.measureText(text),fit=w*.992/pm.width*1000,desiredH=Math.ceil(((pm.actualBoundingBoxAscent||750)+(pm.actualBoundingBoxDescent||0))*fit/1000)+6;word.style.setProperty('--word-height',desiredH+'px');const h=Math.round(word.clientHeight);if(!h||w===W&&h===H&&mask)return;W=w;H=h;canvas.width=W;canvas.height=H;mask=document.createElement('canvas');mask.width=W;mask.height=H;const mc=mask.getContext('2d',{willReadFrequently:true});mc.font='800 1000px Steelfish';const measure=mc.measureText(text),natural=(measure.actualBoundingBoxAscent||750)+(measure.actualBoundingBoxDescent||0),size=W*.992/measure.width*1000;mc.font=`800 ${size}px Steelfish`;const m=mc.measureText(text),asc=m.actualBoundingBoxAscent,desc=m.actualBoundingBoxDescent;mc.textAlign='center';mc.textBaseline='alphabetic';mc.fillStyle='#fff';mc.fillText(text,W/2,(H-asc-desc)/2+asc);const px=mc.getImageData(0,0,W,H).data;points=[];let seed=1701;const rnd=()=>{seed=seed*16807%2147483647;return(seed-1)/2147483646;},step=W<700?3:4;
   for(let y=0;y<H;y+=step)for(let x=0;x<W;x+=step)if(px[(y*W+x)*4+3]>128)points.push({x,y,dx:(rnd()-.5)*2.8,dy:(rnd()-.5)*2.8,r:step*(.31+rnd()*.15),ox:0,oy:0,vx:0,vy:0,spring:rnd()*4});word.classList.add('is-canvas');if(reduced)reveal=targetValue();wake();
  }
  const targetValue=()=>reduced||hovered||focused||pinned?1:0;
  word.addEventListener('pointerenter',e=>{clearTimeout(leaveTimer);hovered=true;const r=word.getBoundingClientRect();mouse.x=mouse.px=e.clientX-r.left;mouse.y=mouse.py=e.clientY-r.top;mouse.time=performance.now();mouse.vx=mouse.vy=0;wake();});
  word.addEventListener('pointermove',e=>{const r=word.getBoundingClientRect(),now=performance.now(),dt=Math.max(8,now-mouse.time),x=e.clientX-r.left,y=e.clientY-r.top;mouse.vx=Math.max(-4,Math.min(4,(x-mouse.x)/dt));mouse.vy=Math.max(-4,Math.min(4,(y-mouse.y)/dt));mouse.x=x;mouse.y=y;mouse.time=now;canvas.dataset.pointerX=String(Math.round(x));wake();});
  word.addEventListener('pointerleave',()=>{clearTimeout(leaveTimer);leaveTimer=setTimeout(()=>{hovered=false;wake();},140);});word.addEventListener('focus',()=>{focused=true;wake();});word.addEventListener('blur',()=>{focused=false;wake();});
  const toggle=()=>{pinned=!pinned;word.setAttribute('aria-pressed',String(pinned));wake();};word.addEventListener('click',toggle);word.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();toggle();}});new ResizeObserver(build).observe(word);build();
 });
 // Retain the source prototype's wordmark-to-pictogram choreography.
 $$('.animated-brand').forEach(brand=>{
  const paths=[...brand.querySelectorAll('.brand-word path')].map(g=>({g,b:g.getBBox()})).sort((a,b)=>a.b.x-b.b.x);
  let collapsed=false;
  function apply(){const c=scrollY>60&&!brand.matches(':hover,:focus-visible');brand.closest('header').classList.toggle('is-scrolled',scrollY>60);if(c===collapsed)return;collapsed=c;paths.forEach((it,i)=>{const delay=c?i*32:(paths.length-1-i)*24;it.g.style.transition=reduced?'none':`transform .95s cubic-bezier(.22,.68,.18,1) ${delay}ms, opacity .65s cubic-bezier(.22,.61,.36,1) ${c?delay+160:delay}ms`;it.g.style.transform=c?`translate(${15-it.b.x}px,0)`:'translate(0,0)';it.g.style.opacity=c?'0':'1';});brand.dataset.logoState=c?'mark':'wordmark';}
  window.addEventListener('scroll',apply,{passive:true});brand.addEventListener('pointerenter',apply);brand.addEventListener('pointerleave',apply);brand.addEventListener('focus',apply);brand.addEventListener('blur',apply);apply();
 });
 // The reading route is aligned with chapter labels and ends above contact information.
 if(false&&!document.body.classList.contains('board')){
 const NS='http://www.w3.org/2000/svg',thread=document.createElementNS(NS,'svg');thread.classList.add('site-thread');thread.setAttribute('aria-hidden','true');
 const defs=document.createElementNS(NS,'defs'),gradient=document.createElementNS(NS,'linearGradient');gradient.id='route-tone';gradient.setAttribute('gradientUnits','userSpaceOnUse');gradient.setAttribute('x1','0');gradient.setAttribute('y1','0');gradient.setAttribute('x2','0');gradient.setAttribute('y2','1');defs.append(gradient);const line=document.createElementNS(NS,'path');line.style.stroke='url(#route-tone)';const nodes=document.createElementNS(NS,'g');thread.append(defs,line,nodes);document.body.append(thread);
 function updateThread(){const W=document.documentElement.clientWidth,H=Math.ceil(document.body.getBoundingClientRect().height);thread.setAttribute('viewBox',`0 0 ${W} ${H}`);thread.style.height=H+'px';
  let anchors=$$('[data-route-anchor]').filter(e=>e.getBoundingClientRect().height>0);if(!anchors.length){thread.style.display='none';return;}thread.style.display='block';
  if(!document.querySelector('.composition-page')){const first=$('.spread-heading .eyebrow');if(first&&first.getBoundingClientRect().height)anchors.unshift(first);}
  const pad=parseFloat(getComputedStyle(anchors[0].closest('.composition-section,.contact-footer')||document.body).paddingLeft)||28,x=W<=700?9:Math.min(40,pad/2),ys=anchors.map(e=>{const r=e.getBoundingClientRect();return r.top+scrollY+r.height/2;});
  const start=ys[0],end=ys[ys.length-1];if(end<=start){line.setAttribute('d','');nodes.replaceChildren();return;}line.setAttribute('d',`M ${x} ${start-24} L ${x} ${end}`);gradient.setAttribute('y1',start-24);gradient.setAttribute('y2',end);gradient.replaceChildren();
  const stops=[{at:0,color:'#BD0000'}];$$('.industries,.case-section,.team-section,.contact-footer').filter(e=>e.getBoundingClientRect().height>0).forEach(e=>{const r=e.getBoundingClientRect(),top=(r.top+scrollY-start+24)/(end-start+24),bottom=(r.bottom+scrollY-start+24)/(end-start+24);if(top>0&&top<1)stops.push({at:top-.00001,color:'#BD0000'},{at:top,color:e.classList.contains('industries')||e.classList.contains('contact-footer')?'#ff737d':'#FA001E'});if(bottom>0&&bottom<1)stops.push({at:bottom-.00001,color:e.classList.contains('industries')?'#ff737d':'#FA001E'},{at:bottom,color:'#BD0000'});});stops.push({at:1,color:'#ff737d'});stops.sort((a,b)=>a.at-b.at).forEach(s=>{const stop=document.createElementNS(NS,'stop');stop.setAttribute('offset',Math.max(0,Math.min(1,s.at)));stop.setAttribute('stop-color',s.color);gradient.append(stop);});
  nodes.replaceChildren();ys.forEach((y,i)=>{const dot=document.createElementNS(NS,'circle');dot.setAttribute('cx',x);dot.setAttribute('cy',y);dot.setAttribute('r',i===ys.length-1?4:2.5);dot.setAttribute('fill',anchors[i].closest('.industries,.contact-footer')?'#ff737d':'#BD0000');nodes.append(dot);});
 }
 new ResizeObserver(updateThread).observe(document.body);window.addEventListener('resize',updateThread);document.fonts.ready.then(updateThread);window.addEventListener('load',updateThread);updateThread();
 }
 $$('.contact-form').forEach(form=>form.addEventListener('submit',e=>{e.preventDefault();const f=form.querySelector('input[type=file]').files[0];form.querySelector('.form-status').textContent=f&&f.size>20*1024*1024?'Файл больше 20 МБ. Выбери файл меньшего размера.':'Форма показана для проверки дизайна. Данные не отправлены.';}));
})();
