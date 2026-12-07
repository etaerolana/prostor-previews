(() => {
 const reduced=matchMedia('(prefers-reduced-motion:reduce)').matches;
 // Every main action has the same wipe, letter roll, focus and arrow behavior.
 document.querySelectorAll('.ui-button,.discuss,.menu-toggle,.back-map,.open-spread,.close-menu,.close-image,.contact-form button').forEach(button=>{
  button.classList.add('ui-button');
  let label=button.querySelector('.btn-label');
  if(!label){label=document.createElement('span');label.className='btn-label';const nodes=[...button.childNodes].filter(n=>n.nodeType===Node.TEXT_NODE&&n.textContent.trim());if(!nodes.length)return;nodes.forEach(n=>{label.append(n.cloneNode());n.remove();});button.prepend(label);}
  if(label.dataset.enhanced)return;label.dataset.enhanced='true';const text=label.textContent.trim();button.setAttribute('aria-label',button.getAttribute('aria-label')||text);label.setAttribute('aria-hidden','true');label.textContent='';
  Array.from(text).forEach((char,i)=>{const clip=document.createElement('span'),inner=document.createElement('span');clip.className='ui-char';inner.className='ui-char-inner';inner.textContent=char===' '?'\u00a0':char;inner.dataset.char=inner.textContent;inner.style.setProperty('--char-i',String(Math.min(i,12)));clip.append(inner);label.append(clip);});
 });
 // Fit the full headline and keep the client header compact.
 function fitHeadline(){const header=document.querySelector('.client-header'),nav=document.querySelector('.lab-nav');document.documentElement.style.setProperty('--hero-chrome',((header?.offsetHeight||66)+(nav?.offsetHeight||48))+'px');const h=document.querySelector('.hero-heading h1');if(h&&innerWidth>700&&h.parentElement.clientWidth){const c=document.createElement('canvas').getContext('2d');c.font='700 100px Steelfish';h.style.fontSize=(h.parentElement.clientWidth*.995/c.measureText(h.textContent.toUpperCase()).width*100)+'px';}else if(h)h.style.fontSize='';}
 document.fonts.ready.then(fitHeadline);addEventListener('resize',fitHeadline);fitHeadline();
 // The actual five-step content remains available, with keyboard navigation.
 const tabs=[...document.querySelectorAll('.process-tabs [role=tab]')];
 function select(tab,focus=false){tabs.forEach(t=>{const active=t===tab;t.setAttribute('aria-selected',String(active));t.tabIndex=active?0:-1;document.getElementById(t.getAttribute('aria-controls')).hidden=!active;});if(focus)tab.focus();}
 tabs.forEach((tab,i)=>{tab.addEventListener('click',()=>select(tab));tab.addEventListener('pointerenter',()=>{if(matchMedia('(hover:hover)').matches)select(tab);});tab.addEventListener('focus',()=>select(tab));tab.addEventListener('keydown',e=>{let n=e.key==='ArrowDown'||e.key==='ArrowRight'?(i+1)%tabs.length:e.key==='ArrowUp'||e.key==='ArrowLeft'?(i+tabs.length-1)%tabs.length:e.key==='Home'?0:e.key==='End'?tabs.length-1:-1;if(n>=0){e.preventDefault();select(tabs[n],true);}});});
 const menu=document.getElementById('study-menu');document.querySelectorAll('.composition-menu a').forEach(a=>a.addEventListener('click',()=>{menu.close();}));
})();
