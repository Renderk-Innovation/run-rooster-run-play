/* Run! Rooster Run! — navegación de menús con mando (cruceta/stick, aceptar/volver según el estilo del mando,
   LB/RB, X/Y y Start por mando) y flechas del teclado. */
'use strict';
(function(){
let opt={root:()=>null,back:()=>{},tab:()=>{},btn:()=>{},active:()=>false};
const SEL='button:not([disabled]),select:not([disabled]),input:not([disabled]),a[href],[data-nav]';
const visible=e=>e.offsetParent!==null&&!e.closest('.hide');
function focusables(root){return[...root.querySelectorAll(SEL)].filter(visible);}
function first(){const r=opt.root();if(!r)return;const els=focusables(r);const pref=r.querySelector('[autofocus]');const t=pref&&visible(pref)?pref:els[0];if(t){t.focus({preventScroll:true});t.scrollIntoView({block:'nearest'});}}
function move(dir){const root=opt.root();if(!root)return;const els=focusables(root);if(!els.length)return;const a=document.activeElement;
 if(!els.includes(a)){first();return;}
 const r=a.getBoundingClientRect(),cx=r.left+r.width/2,cy=r.top+r.height/2,vert=dir==='up'||dir==='down';let best=null,bd=1e9;
 for(const e of els){if(e===a)continue;const q=e.getBoundingClientRect(),dx=q.left+q.width/2-cx,dy=q.top+q.height/2-cy;
  if(!(dir==='up'?dy<-6:dir==='down'?dy>6:dir==='left'?dx<-6:dx>6))continue;
  const s=(vert?Math.abs(dy):Math.abs(dx))+(vert?Math.abs(dx):Math.abs(dy))*2.4;if(s<bd){bd=s;best=e;}}
 if(best){best.focus({preventScroll:true});best.scrollIntoView({block:'nearest'});if(window.RRAudio)RRAudio.blip();}}
function adjust(el,d){if(el.type==='range'){const st=+el.step||1;el.value=Math.min(+el.max,Math.max(+el.min,+el.value+d*st));el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}));return true;}
 if(el.tagName==='SELECT'){const n=el.selectedIndex+d;if(n>=0&&n<el.options.length){el.selectedIndex=n;el.dispatchEvent(new Event('change',{bubbles:true}));}return true;}return false;}
function accept(){const a=document.activeElement;if(!a||a===document.body){first();return;}
 if(a.tagName==='INPUT'&&(a.type==='text'||a.type==='password'||a.type==='number'))return; // se escribe con el teclado en pantalla
 if(a.type==='checkbox'){a.click();if(window.RRAudio)RRAudio.blip('ok');return;}
 a.click();if(window.RRAudio)RRAudio.blip('ok');}
// teclado
addEventListener('keydown',e=>{if(!opt.active())return;const a=document.activeElement,typing=a&&a.tagName==='INPUT'&&a.type!=='range'&&a.type!=='checkbox';
 if(e.code==='Escape'){e.preventDefault();e.stopImmediatePropagation();opt.back();if(window.RRAudio)RRAudio.blip('back');return;}
 if(typing)return;
 const map={ArrowUp:'up',ArrowDown:'down',ArrowLeft:'left',ArrowRight:'right'},d=map[e.code];if(!d)return;
 if((d==='left'||d==='right')&&a&&(a.type==='range'||a.tagName==='SELECT'))return; // el navegador ya los ajusta
 e.preventDefault();e.stopImmediatePropagation();move(d);},true);
// mando: k = posición del mando entre los conectados (la misma que usa "Mando k+1" en el juego)
const prev={};let rep={dir:null,t:0};
function poll(now){requestAnimationFrame(poll);const pads=(navigator.getGamepads?[...navigator.getGamepads()]:[]).filter(Boolean);
 if(!opt.active()){for(const gp of pads)prev[gp.index]=gp.buttons.map(x=>x.pressed);rep.dir=null;return;}
 let dir=null;
 pads.forEach((gp,k)=>{const ok=window.RRPad?RRPad.confirmIdx(k):0,back=window.RRPad?RRPad.backIdx(k):1,b=i=>!!(gp.buttons[i]&&gp.buttons[i].pressed),p=prev[gp.index]||[],edge=i=>b(i)&&!p[i];
  const ax=gp.axes[0]||0,ay=gp.axes[1]||0;
  if(b(12)||ay<-.6)dir='up';else if(b(13)||ay>.6)dir='down';else if(b(14)||ax<-.6)dir='left';else if(b(15)||ax>.6)dir='right';
  prev[gp.index]=gp.buttons.map(x=>x.pressed);
  if(edge(ok))accept();
  if(edge(back)){opt.back(k);if(window.RRAudio)RRAudio.blip('back');}
  if(edge(4))opt.tab(-1,k);if(edge(5))opt.tab(1,k);
  for(const i of[2,3,9])if(i!==ok&&i!==back&&edge(i)&&!opt.btn(i,k)&&i===9)accept(); // Start acepta si la pantalla no lo usa para otra cosa
 });
 if(dir){const first=rep.dir!==dir;if(first||now>rep.t){const a=document.activeElement;
   if((dir==='left'||dir==='right')&&a&&adjust(a,dir==='left'?-1:1)){}else move(dir);rep={dir,t:now+(first?380:120)};}}
 else rep.dir=null;}
requestAnimationFrame(poll);
window.RRNav={init(o){Object.assign(opt,o);},first,move,padsHeld:()=>Object.values(prev).some(a=>a.some(Boolean))};
})();
