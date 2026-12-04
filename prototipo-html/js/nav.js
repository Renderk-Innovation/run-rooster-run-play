/* Run! Rooster Run! — navegación de menús con mando (cruceta/stick, aceptar/volver según el mando, LB/RB, X/Y y Start)
   y flechas del teclado.
   - El elemento seleccionado se marca con la clase .nf (no depende de :focus-visible, que el navegador apaga después
     de un clic de mouse) mientras se navega con teclado o mando.
   - Si el menú se vuelve a dibujar y el foco se pierde, se recupera solo en el mismo elemento (o el más cercano). */
'use strict';
(function(){
let opt={root:()=>null,back:()=>{},tab:()=>{},btn:()=>false,active:()=>false};
const SEL='button:not([disabled]),select:not([disabled]),input:not([disabled]),a[href],[data-nav]';
const html=document.documentElement;
const visible=e=>e.offsetParent!==null&&!e.closest('.hide');
function focusables(root){return[...root.querySelectorAll(SEL)].filter(visible);}

/* ---- modo de navegación y marca de selección ---- */
let cur=null,last={panel:null,sel:'',idx:0};
const navOn=()=>html.classList.contains('navmode');
function selFor(el){if(el.id)return'#'+CSS.escape(el.id);let s=el.tagName.toLowerCase();
 for(const a of el.getAttributeNames())if(a.startsWith('data-')&&a!=='data-nav')s+='['+a+'="'+CSS.escape(el.getAttribute(a))+'"]';return s;}
function remember(el){const r=opt.root();if(!r||!r.contains(el))return;last={panel:r.id,sel:selFor(el),idx:focusables(r).indexOf(el)};}
function mark(el){if(cur&&cur!==el)cur.classList.remove('nf');cur=el||null;if(el){el.classList.add('nf');remember(el);}}
function setNav(on){if(on===navOn())return;html.classList.toggle('navmode',on);
 if(on){const a=document.activeElement;if(a&&a!==document.body&&a.closest('#ov'))mark(a);else restore();}
 else if(cur){cur.classList.remove('nf');}}
function restore(){const r=opt.root();if(!r||!opt.active())return;const a=document.activeElement;
 if(a&&a!==document.body&&r.contains(a)&&visible(a)){if(navOn()&&cur!==a)mark(a);return;}
 const els=focusables(r);if(!els.length)return;let t=null;
 if(last.panel===r.id&&last.sel){const m=[...r.querySelectorAll(last.sel)].filter(visible);
  if(m.length===1)t=m[0];else if(m.length>1)t=m.includes(els[last.idx])?els[last.idx]:m[0];else if(last.idx>=0)t=els[Math.min(last.idx,els.length-1)];}
 if(!t){const pref=r.querySelector('[autofocus]');t=pref&&visible(pref)?pref:els[0];}
 t.focus({preventScroll:true});t.scrollIntoView({block:'nearest'});if(navOn())mark(t);}
function first(){const r=opt.root();if(!r)return;const els=focusables(r);const pref=r.querySelector('[autofocus]');const t=pref&&visible(pref)?pref:els[0];
 if(t){t.focus({preventScroll:true});t.scrollIntoView({block:'nearest'});if(navOn())mark(t);else remember(t);}}
addEventListener('focusin',e=>{if(e.target.closest&&e.target.closest('#ov')&&navOn())mark(e.target);},true);
addEventListener('focusout',e=>{if(e.target===cur){e.target.classList.remove('nf');cur=null;}},true);
// el mouse y el tacto apagan el modo (el hover del mouse ya marca lo que se toca)
for(const ev of['pointerdown','touchstart'])addEventListener(ev,()=>setNav(false),true);
let mx=0,my=0;addEventListener('mousemove',e=>{if(Math.abs(e.clientX-mx)+Math.abs(e.clientY-my)>6)setNav(false);mx=e.clientX;my=e.clientY;},true);
// si el menú se redibuja y el foco cae al <body>, se recupera en el mismo sitio
let pend=0;const ovEl=document.getElementById('ov');
if(ovEl)new MutationObserver(()=>{if(pend)return;pend=requestAnimationFrame(()=>{pend=0;restore();});}).observe(ovEl,{childList:true,subtree:true});
setInterval(()=>{if(opt.active())restore();},700); // red de seguridad

function move(dir){const root=opt.root();if(!root)return;const els=focusables(root);if(!els.length)return;const a=document.activeElement;
 if(!els.includes(a)){restore();return;}
 const r=a.getBoundingClientRect(),cx=r.left+r.width/2,cy=r.top+r.height/2,vert=dir==='up'||dir==='down';let best=null,bd=1e9;
 for(const e of els){if(e===a)continue;const q=e.getBoundingClientRect(),dx=q.left+q.width/2-cx,dy=q.top+q.height/2-cy;
  if(!(dir==='up'?dy<-6:dir==='down'?dy>6:dir==='left'?dx<-6:dx>6))continue;
  const s=(vert?Math.abs(dy):Math.abs(dx))+(vert?Math.abs(dx):Math.abs(dy))*2.4;if(s<bd){bd=s;best=e;}}
 if(!best&&vert){ // sin nada arriba/abajo: se recorre la fila (ej. los botones de la pausa)
  const row=els.filter(e=>Math.abs(e.getBoundingClientRect().top+e.getBoundingClientRect().height/2-cy)<10).sort((m,n)=>m.getBoundingClientRect().left-n.getBoundingClientRect().left),i=row.indexOf(a);
  if(row.length>1)best=dir==='down'?row[(i+1)%row.length]:row[(i-1+row.length)%row.length];}
 if(best){best.focus({preventScroll:true});best.scrollIntoView({block:'nearest'});mark(best);if(window.RRAudio)RRAudio.blip();}}
function adjust(el,d){if(el.type==='range'){const st=+el.step||1;el.value=Math.min(+el.max,Math.max(+el.min,+el.value+d*st));el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}));return true;}
 if(el.tagName==='SELECT'){const n=el.selectedIndex+d;if(n>=0&&n<el.options.length){el.selectedIndex=n;el.dispatchEvent(new Event('change',{bubbles:true}));}return true;}return false;}
function accept(){const a=document.activeElement;if(!a||a===document.body){restore();return;}
 if(a.tagName==='INPUT'&&(a.type==='text'||a.type==='password'||a.type==='number'))return; // se escribe con el teclado en pantalla
 a.click();if(window.RRAudio)RRAudio.blip('ok');}
// teclado
addEventListener('keydown',e=>{if(e.code)setNav(true);if(!opt.active())return;const a=document.activeElement,typing=a&&a.tagName==='INPUT'&&a.type!=='range'&&a.type!=='checkbox';
 if(e.code==='Escape'){e.preventDefault();e.stopImmediatePropagation();opt.back();if(window.RRAudio)RRAudio.blip('back');return;}
 if(typing)return;
 const map={ArrowUp:'up',ArrowDown:'down',ArrowLeft:'left',ArrowRight:'right'},d=map[e.code];if(!d)return;
 if((d==='left'||d==='right')&&a&&(a.type==='range'||a.tagName==='SELECT'))return; // el navegador ya los ajusta
 e.preventDefault();e.stopImmediatePropagation();move(d);},true);
// mando: k = posición del mando entre los conectados (la misma que usa "Mando k+1" en el juego)
const prev={};let rep={dir:null,t:0},scrollT=0,scrollEl=null,scrollPick=0;
/* joystick derecho: desplaza la lista o el panel que tenga barra de scroll (el más cercano a la selección, o el más grande) */
const canScroll=e=>{if(!e||e.nodeType!==1)return false;const s=getComputedStyle(e);return/(auto|scroll)/.test(s.overflowY+' '+s.overflowX)&&(e.scrollHeight>e.clientHeight+2||e.scrollWidth>e.clientWidth+2);};
function scrollTarget(now){if(scrollEl&&now<scrollPick&&scrollEl.isConnected)return scrollEl;const root=opt.root(),ov=document.getElementById('ov');let t=null;
 for(let e=document.activeElement;e&&e!==document.body;e=e.parentElement)if(canScroll(e)){t=e;break;}
 if(!t&&root){let ba=0;for(const e of root.querySelectorAll('*')){if(!visible(e)||!canScroll(e))continue;const r=e.getBoundingClientRect(),a=r.width*r.height;if(a>ba){ba=a;t=e;}}}
 if(!t&&root&&canScroll(root))t=root;if(!t&&canScroll(ov))t=ov;scrollEl=t;scrollPick=now+400;return t;}
function poll(now){requestAnimationFrame(poll);const pads=(navigator.getGamepads?[...navigator.getGamepads()]:[]).filter(Boolean);
 if(!opt.active()){for(const gp of pads){if(gp.buttons.some(x=>x.pressed)||Math.abs(gp.axes[0]||0)>.6||Math.abs(gp.axes[1]||0)>.6)setNav(true);prev[gp.index]=gp.buttons.map(x=>x.pressed);}rep.dir=null;return;}
 let sx=0,sy=0;for(const gp of pads){const rx=gp.axes[2]||0,ry=gp.axes[3]||0;if(Math.abs(rx)>.22)sx+=rx;if(Math.abs(ry)>.22)sy+=ry;}
 const sdt=Math.min(.05,scrollT?(now-scrollT)/1000:.016);scrollT=now;
 if(sx||sy){const t=scrollTarget(now);if(t)t.scrollBy({left:sx*Math.abs(sx)*1400*sdt,top:sy*Math.abs(sy)*1400*sdt,behavior:'instant'});}
 let dir=null,any=false;
 pads.forEach((gp,k)=>{const ok=window.RRPad?RRPad.confirmIdx(k):0,back=window.RRPad?RRPad.backIdx(k):1,b=i=>!!(gp.buttons[i]&&gp.buttons[i].pressed),p=prev[gp.index]||[],edge=i=>b(i)&&!p[i];
  const ax=gp.axes[0]||0,ay=gp.axes[1]||0;
  if(b(12)||ay<-.6)dir='up';else if(b(13)||ay>.6)dir='down';else if(b(14)||ax<-.6)dir='left';else if(b(15)||ax>.6)dir='right';
  if(dir||gp.buttons.some((x,i)=>edge(i)))any=true;
  const wasOff=!navOn();if(any&&wasOff)setNav(true);
  prev[gp.index]=gp.buttons.map(x=>x.pressed);
  if(wasOff&&any){rep={dir,t:now+450};dir=null;return;} // la primera pulsación solo muestra dónde está la selección
  if(edge(ok))accept();
  if(edge(back)){opt.back(k);if(window.RRAudio)RRAudio.blip('back');}
  if(edge(4))opt.tab(-1,k);if(edge(5))opt.tab(1,k);
  for(const i of[2,3,6,7,9])if(i!==ok&&i!==back&&edge(i)&&!opt.btn(i,k)&&i===9)accept(); // Start acepta si la pantalla no lo usa para otra cosa
 });
 if(dir){const first=rep.dir!==dir;if(first||now>rep.t){const a=document.activeElement;
   if((dir==='left'||dir==='right')&&a&&adjust(a,dir==='left'?-1:1)){}else move(dir);rep={dir,t:now+(first?380:120)};}}
 else rep.dir=null;}
requestAnimationFrame(poll);
window.RRNav={init(o){Object.assign(opt,o);},reset(){last={panel:null,sel:'',idx:0};},first,move,restore,mark,setNav,padsHeld:()=>Object.values(prev).some(a=>a.some(Boolean))};
})();
