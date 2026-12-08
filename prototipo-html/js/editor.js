/* Editor de escenarios de Run Rooster Run (estilo «Mario Maker»).
   Solo se activa abriendo el juego con index.html#editor. Edita el subnivel en vivo: mover, cambiar tamaño, agregar
   y borrar piezas, cambiar arte y propiedades, probar el nivel con las aves y volver al editor.
   Guarda en niveles/<sub>.js (JSON puro dentro de window.RR_NIVELES); mientras tanto deja un borrador en el navegador.

   Convenciones de coordenadas (iguales a las del motor):
   - plataformas, escaleras, puertas, frágiles, móviles y rectángulos del 1.1: x,y = esquina superior izquierda
   - cajas empujables (boxes): x = centro, y = base · nidos (cps): x = centro, y = suelo
   - amb = [clave, x centro, y base, ancho] · deco = [clave, x, y, ancho, espejo] · lamps = [x, y, 't'|'p'] */
(()=>{'use strict';
const A=window.RREditorAPI;if(!A)return;
const ESC=A.ESC11||{img:{},anim:{}};
const SKIP=new Set(['esc','loadImg','loadBar','painted','_route','fromData']); // datos que arma el juego al cargar
const $=id=>document.getElementById(id);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const ar=k=>{const m=ESC.img[k]||ESC.anim[k];return m?(m.h||m.fh)/(m.w||m.fw):1;};
const r0=n=>Math.round(n);

/* ---------- tipos de pieza ---------- */
// cada tipo sabe dónde vive en el nivel, cómo se ve su rectángulo y cómo se mueve
const rectGet=o=>({x:o.x,y:o.y,w:o.w,h:o.h}),rectSet=(o,r)=>{o.x=r.x;o.y=r.y;o.w=r.w;o.h=r.h;};
const pt=(w,h,oy)=>({get:o=>({x:o.x-w/2,y:o.y-(oy??h/2),w,h}),set:(o,r)=>{o.x=r0(r.x+w/2);o.y=r0(r.y+(oy??h/2));},fixed:true});
const g11=L=>L.g11;
const KINDS=[
 {id:'plats',name:'Plataforma',color:'#ffd24a',list:L=>L.plats,get:rectGet,set:rectSet},
 {id:'ladders',name:'Escalera',color:'#7fe0ff',list:L=>L.ladders,get:rectGet,set:rectSet},
 {id:'gates',name:'Puerta',color:'#ff8a5a',list:L=>L.gates,get:rectGet,set:rectSet},
 {id:'fragile',name:'Frágil',color:'#ff6a8a',list:L=>L.fragile,get:rectGet,set:rectSet},
 {id:'movers',name:'Plataforma móvil',color:'#b98cff',list:L=>L.movers,get:rectGet,set:rectSet},
 {id:'boxes',name:'Caja empujable',color:'#ffb347',list:L=>L.boxes,
  get:o=>{const w=o.w||56,h=o.h||48;return{x:o.x-w/2,y:o.y-h,w,h};},set:(o,r)=>{o.w=r.w;o.h=r.h;o.x=r0(r.x+r.w/2);o.y=r0(r.y+r.h);}},
 {id:'cps',name:'Nido',color:'#9cff8a',list:L=>L.cps,get:o=>{const w=o.w||80;return{x:o.x-w/2,y:o.y-30,w,h:30};},set:(o,r)=>{o.w=r.w;o.x=r0(r.x+r.w/2);o.y=r0(r.y+30);},fixH:true},
 {id:'goal',name:'Meta',color:'#9cff8a',one:true,list:L=>L.goal?[L.goal]:[],...pt(100,130,130)},
 {id:'corn',name:'Maíz',color:'#ffe08a',list:L=>L.corn,...pt(30,30)},
 {id:'fauna',name:'Animal',color:'#ff9ad0',list:L=>L.fauna,
  get:o=>{const F=A.FAUNA[o.kind]||{w:50,h:50};return o.top?{x:o.x-39,y:o.y-40,w:78,h:40}:F.hang?{x:o.x-F.w/2,y:o.y,w:F.w,h:F.h}:{x:o.x-F.w/2,y:o.y-F.h,w:F.w,h:F.h};},
  set(o,r){const b=this.get(o);o.x=r0(o.x+r.x-b.x);o.y=r0(o.y+r.y-b.y);},fixed:true},
 {id:'signs',name:'Cartel',color:'#e6c79a',list:L=>L.signs,
  get:o=>{const w=Math.max(...o.t.map(l=>l.length))*8.6+34,h=o.t.length*22+18;return{x:o.x-w/2,y:o.y-h/2,w,h};},
  set(o,r){const b=this.get(o);o.x=r0(r.x+b.w/2);o.y=r0(r.y+b.h/2);},fixed:true},
 {id:'route',name:'Punto de ruta',color:'#5ad1ff',list:L=>L.route||[],...pt(18,18),onlyRoute:true},
 {id:'wet',name:'Zona mojada',color:'#5aa8ff',list:L=>L.wet||[],get:o=>({x:o.x,y:-16,w:o.x1-o.x,h:16}),set:(o,r)=>{o.x=r0(r.x);o.x1=r0(r.x+r.w);},fixH:true},
 {id:'bales',name:'Paca colgante',color:'#e2c46a',list:L=>L.bales,get:o=>({x:o.px-100,y:o.py+o.len-33,w:200,h:66}),set:(o,r)=>{o.px=r0(r.x+100);o.py=r0(r.y+33-o.len);},fixed:true},
 // piezas propias del 1.1 (L.g11)
 {id:'cage',name:'Jaula',color:'#ffd24a',g11:1,one:true,list:L=>[g11(L).cage],get:rectGet,set:rectSet},
 {id:'win',name:'Ventana (linterna)',color:'#7fe0ff',g11:1,one:true,list:L=>[g11(L).win],get:rectGet,set:rectSet},
 {id:'pit',name:'Hueco del pajar',color:'#ff6a5a',g11:1,one:true,list:L=>[g11(L).pit],get:o=>({x:o.x,y:0,w:o.w,h:40}),set:(o,r)=>{o.x=r0(r.x);o.w=r0(r.w);},fixH:true},
 {id:'loose',name:'Tablón flojo',color:'#ff9a3a',g11:1,list:L=>g11(L).loose,get:rectGet,set:rectSet},
 {id:'covers',name:'Escondite (linterna)',color:'#8aff9a',g11:1,list:L=>g11(L).covers,get:rectGet,set:rectSet},
 {id:'pull',name:'Polea de tracción',color:'#b98cff',g11:1,one:true,list:L=>[g11(L).pull],get:o=>({x:o.x,y:o.y0,w:o.w,h:18}),
  set(o,r){const dx=r0(r.x)-o.x,dy=r0(r.y)-o.y0;o.x+=dx;o.y0+=dy;o.y1+=dy;o.top+=dy;o.w=r0(r.w);if(o.bar){o.bar[0]+=dx;o.bar[1]+=dx;o.bar[2]+=dy;}},fixH:true},
 {id:'cwA',name:'Contrapeso A',color:'#b98cff',g11:1,one:true,list:L=>[g11(L).cw.A],get:o=>({x:o.x,y:o.y0,w:o.w,h:18}),
  set(o,r){const dy=r0(r.y)-o.y0;o.x=r0(r.x);o.w=r0(r.w);o.y0+=dy;o.y1+=dy;},fixH:true},
 {id:'cwB',name:'Contrapeso B',color:'#b98cff',g11:1,one:true,list:L=>[g11(L).cw.B],get:o=>({x:o.x,y:o.y0,w:o.w,h:18}),
  set(o,r){const dy=r0(r.y)-o.y0;o.x=r0(r.x);o.w=r0(r.w);o.y0+=dy;o.y1+=dy;},fixH:true},
 {id:'hook',name:'Paca del gancho',color:'#e2c46a',g11:1,one:true,list:L=>[g11(L).hook],get:o=>({x:o.x,y:o.y0,w:o.w,h:o.h}),
  set(o,r){const dy=r0(r.y)-o.y0;o.x=r0(r.x);o.w=r0(r.w);o.h=r0(r.h);o.y0+=dy;o.y1+=dy;}},
 {id:'cat',name:'Recorrido de Zarpas',color:'#ff9ad0',g11:1,one:true,list:L=>[g11(L).cat],get:o=>({x:o.x0,y:o.y-34,w:o.x1-o.x0,h:34}),
  set(o,r){const dy=r0(r.y+34)-o.y;o.x0=r0(r.x);o.x1=r0(r.x+r.w);o.y+=dy;o.cy+=dy;},fixH:true},
 {id:'rake',name:'Rastrillo',color:'#e6c79a',g11:1,one:true,list:L=>[g11(L).rake],get:o=>({x:o.x,y:-50,w:o.w,h:50}),set:(o,r)=>{o.x=r0(r.x);o.w=r0(r.w);},fixH:true},
 {id:'lever',name:'Palanca',color:'#ffb347',g11:1,one:true,list:L=>[g11(L).lever],...pt(40,40,30)},
 {id:'sack',name:'Saco péndulo',color:'#e6c79a',g11:1,one:true,list:L=>[g11(L).sack],get:o=>({x:o.px-32,y:o.py+o.len-64,w:64,h:64}),
  set:(o,r)=>{o.px=r0(r.x+32);o.py=r0(r.y+64-o.len);},fixed:true},
 {id:'lamp',name:'Linterna de Don Ramiro',color:'#ffe08a',g11:1,one:true,list:L=>[g11(L).lamp],...pt(30,30)},
 {id:'nest5',name:'Pila del nido 5',color:'#9cff8a',g11:1,one:true,list:L=>[g11(L).nest5],get:o=>({x:o.x,y:o.y-20,w:o.w,h:20}),set:(o,r)=>{o.x=r0(r.x);o.w=r0(r.w);o.y=r0(r.y+20);},fixH:true},
 {id:'perches',name:'Cuerdas de percha',color:'#7fe0ff',g11:1,list:L=>g11(L).perches||[],get:o=>({x:o.x,y:o.y,w:o.w,h:12}),
  set(o,r){const dy=r0(r.y)-o.y;o.x=r0(r.x);o.w=r0(r.w);o.y+=dy;if(o.top>-890)o.top+=dy;},fixH:true},
 {id:'items',name:'Objeto dorado',color:'#ffd24a',g11:1,list:L=>g11(L).items,...pt(32,36)},
 {id:'lamps',name:'Lámpara',color:'#ffe08a',g11:1,list:L=>g11(L).lamps,get:o=>({x:o[0]-26,y:o[1],w:52,h:o[2]==='t'?70:60}),set:(o,r)=>{o[0]=r0(r.x+26);o[1]=r0(r.y);},fixed:true,tuple:['x','y','tipo (t=techo, p=pared)']},
 {id:'amb',name:'Animal de ambiente',color:'#ff9ad0',g11:1,list:L=>g11(L).amb||(g11(L).amb=[]),
  get:o=>{const w=o[3],h=w*ar(o[0]);return{x:o[1]-w/2,y:o[2]-h,w,h};},set:(o,r)=>{o[3]=r0(r.w);o[1]=r0(r.x+r.w/2);o[2]=r0(r.y+r.w*ar(o[0]));},keepAr:true,tuple:['clave','x (centro)','y (base)','ancho']},
 {id:'deco',name:'Decoración',color:'#c9e6a0',g11:1,list:L=>g11(L).deco||(g11(L).deco=[]),
  get:o=>({x:o[1],y:o[2],w:o[3],h:o[3]*ar(o[0])}),set:(o,r)=>{o[1]=r0(r.x);o[2]=r0(r.y);o[3]=r0(r.w);},keepAr:true,tuple:['clave','x','y','ancho','espejo (1 = sí)']},
];
const KIND=Object.fromEntries(KINDS.map(k=>[k.id,k]));
const kindsFor=L=>KINDS.filter(k=>!k.g11||L.g11);

/* ---------- estado ---------- */
const ED={testing:false};
let sel=null,hover=null,drag=null,placing=null,grid=10,magnet=true,showRoute=false,showLabels=true;
let undo=[],redo=[],cur='',base={},mouse={x:0,y:0,sx:0,sy:0,in:false},camSave=null,saveHandles={};
const held={};

/* ---------- datos del nivel ---------- */
const L=()=>A.L;
function data(Lv){const o={};for(const k of Object.keys(Lv))if(!SKIP.has(k)&&Lv[k]!==undefined)o[k]=Lv[k];return o;}
const snap=()=>JSON.stringify(data(L()));
function apply(s){const Lv=L();for(const k of Object.keys(Lv))if(!SKIP.has(k))delete Lv[k];Object.assign(Lv,JSON.parse(s));A.refresh();}
const draftKey=()=>'rrr-editor-'+(L().sub||A.levelIdx);
function commit(){const s=snap();if(s===cur)return;undo.push(cur);if(undo.length>200)undo.shift();redo.length=0;cur=s;A.refresh();saveDraft();renderProps();}
function saveDraft(){try{if(cur===base[L().sub])localStorage.removeItem(draftKey());else localStorage.setItem(draftKey(),cur);}catch(e){}markDirty();}
function markDirty(){const d=cur!==base[L().sub];$('edDirty').textContent=d?'● cambios sin guardar en archivo (borrador guardado en el navegador)':'✓ igual al archivo';$('edDirty').className=d?'dirty':'';}
function doUndo(){if(!undo.length)return toast('No hay nada que deshacer');redo.push(cur);cur=undo.pop();apply(cur);fixSel();saveDraft();renderProps();}
function doRedo(){if(!redo.length)return toast('No hay nada que rehacer');undo.push(cur);cur=redo.pop();apply(cur);fixSel();saveDraft();renderProps();}
function fixSel(){if(sel&&!KIND[sel.k].list(L())[sel.i])sel=null;}

/* formato del archivo: una pieza por línea, para que los cambios se lean bien en git */
function fmt(Lv){const J=JSON.stringify,ind='  ';
 const val=(v,d)=>{if(Array.isArray(v)&&d<2&&(v.some(x=>x&&typeof x==='object')||J(v).length>100))return'[\n'+v.map(x=>ind.repeat(d+1)+J(x)).join(',\n')+'\n'+ind.repeat(d)+']';
  if(v&&typeof v==='object'&&!Array.isArray(v)&&d<1)return'{\n'+Object.keys(v).map(k=>ind.repeat(d+1)+J(k)+':'+val(v[k],d+1)).join(',\n')+'\n'+ind.repeat(d)+'}';return J(v);};
 const o=data(Lv);return'{\n'+Object.keys(o).map(k=>ind+J(k)+':'+val(o[k],1)).join(',\n')+'\n}';}
const fileName=()=>(L().sub||('nivel'+A.levelIdx)).replace('.','-')+'.js';
const fileText=()=>'// Run Rooster Run · subnivel '+L().sub+' «'+L().name+'»\n// Datos del escenario (JSON puro). Lo genera y lo sobrescribe el editor de escenarios: index.html#editor\n'+
 '(window.RR_NIVELES=window.RR_NIVELES||{})['+JSON.stringify(L().sub)+']='+fmt(L())+';\n';

/* ---------- entrar a un subnivel ---------- */
function openLevel(i){if(ED.testing)back();A.enter(i);const sub=L().sub;
 if(!(sub in base))base[sub]=snap();
 cur=snap();undo=[];redo=[];sel=null;placing=null;
 let d=null;try{d=localStorage.getItem(draftKey());}catch(e){}
 if(d&&d!==cur){try{apply(d);cur=d;toast('Se recuperó tu borrador sin guardar de '+sub+'. «Descartar borrador» vuelve al archivo.',5000);}catch(e){}}
 const Lv=L(),c=Lv.cps[0]||{x:300,y:0};A.cam.x=c.x+400;A.cam.y=-300;A.cam.z=.7;
 $('edLevel').value=i;renderPalette();renderProps();markDirty();}

/* ---------- selección y prueba de choque ---------- */
function items(){const Lv=L(),out=[];for(const k of kindsFor(Lv)){if(k.onlyRoute&&!showRoute)continue;k.list(Lv).forEach((o,i)=>out.push({k:k.id,i,o,r:k.get(o)}));}return out;}
const selObj=()=>sel&&KIND[sel.k].list(L())[sel.i];
function hitAt(x,y){let best=null,ba=1e18;for(const it of items()){const r=it.r,pad=6/A.cam.z;
  if(x>=r.x-pad&&x<=r.x+r.w+pad&&y>=r.y-pad&&y<=r.y+r.h+pad){const a=Math.max(1,r.w*r.h)*(it.k==='plats'&&(it.o.t==='ground'||it.o.t==='wall')?50:1);if(a<ba){ba=a;best=it;}}}return best;}
function handlesOf(it){const K=KIND[it.k];if(K.fixed)return[];const r=it.r,hs=[];
 for(const[hx,hy]of[[0,0],[.5,0],[1,0],[0,.5],[1,.5],[0,1],[.5,1],[1,1]]){if(K.fixH&&hy!==.5)continue;if(K.keepAr&&!(hx!==.5&&hy!==.5))continue;hs.push({hx,hy,x:r.x+r.w*hx,y:r.y+r.h*hy});}return hs;}
function handleAt(x,y){if(!sel)return null;const o=selObj();if(!o)return null;const it={k:sel.k,i:sel.i,o,r:KIND[sel.k].get(o)},t=8/A.cam.z;
 return handlesOf(it).find(h=>Math.abs(h.x-x)<t&&Math.abs(h.y-y)<t)||null;}
const snapV=v=>grid>1&&!held.Alt?Math.round(v/grid)*grid:Math.round(v);

/* imán: pega los bordes a los de las piezas cercanas (para que encajen sin huecos) */
function magnetize(r,skipIt){if(!magnet||held.Alt)return r;const t=9/A.cam.z;let bx=null,by=null,dx=t,dy=t;
 for(const it of items()){if(skipIt&&it.k===skipIt.k&&it.i===skipIt.i)continue;const q=it.r;if(q.w>2500||q.h>1200)continue;
  if(q.x>r.x+r.w+60||q.x+q.w<r.x-60||q.y>r.y+r.h+60||q.y+q.h<r.y-60)continue;
  for(const[a,b]of[[r.x,q.x],[r.x,q.x+q.w],[r.x+r.w,q.x],[r.x+r.w,q.x+q.w],[r.x+r.w/2,q.x+q.w/2]]){const d=Math.abs(a-b);if(d<dx){dx=d;bx=b-a;}}
  for(const[a,b]of[[r.y,q.y],[r.y,q.y+q.h],[r.y+r.h,q.y],[r.y+r.h,q.y+q.h]]){const d=Math.abs(a-b);if(d<dy){dy=d;by=b-a;}}}
 {const d=Math.abs(r.y+r.h);if(d<dy){dy=d;by=-(r.y+r.h);}} // el suelo (y = 0)
 return{...r,x:r.x+(bx??0),y:r.y+(by??0),snapX:bx!==null,snapY:by!==null};}

/* ---------- ratón ---------- */
const cv=A.cv;
function world(e){const[x,y]=A.screenToWorld(e);mouse.x=x;mouse.y=y;const b=cv.getBoundingClientRect();mouse.sx=e.clientX-b.left;mouse.sy=e.clientY-b.top;return[x,y];}
cv.addEventListener('pointerdown',e=>{if(A.state!=='edit')return;e.preventDefault();try{cv.setPointerCapture(e.pointerId);}catch(err){}const[x,y]=world(e);
 if(e.button===1||e.button===2||held.Space){drag={mode:'pan',sx:e.clientX,sy:e.clientY,cx:A.cam.x,cy:A.cam.y};return;}
 if(placing){place(x,y,e.shiftKey);return;}
 const h=handleAt(x,y);if(h){const o=selObj();drag={mode:'size',h,r0:KIND[sel.k].get(o),x0:x,y0:y};return;}
 const it=hitAt(x,y);
 if(it){sel={k:it.k,i:it.i};if(e.ctrlKey&&!KIND[it.k].one)dup();} // ctrl+clic: duplica y arrastra la copia
 else sel=null;
 renderProps();
 if(sel){const o=selObj();drag={mode:'move',r0:KIND[sel.k].get(o),x0:x,y0:y,moved:false};}
 else drag={mode:'pan',sx:e.clientX,sy:e.clientY,cx:A.cam.x,cy:A.cam.y};});
cv.addEventListener('pointermove',e=>{if(A.state!=='edit')return;const[x,y]=world(e);mouse.in=true;
 if(!drag){hover=placing?null:hitAt(x,y);const h=handleAt(x,y);cv.style.cursor=placing?'copy':h?((h.hx===.5?'ns':h.hy===.5?'ew':(h.hx===h.hy?'nwse':'nesw'))+'-resize'):hover?'move':'grab';return;}
 if(drag.mode==='pan'){cv.style.cursor='grabbing';const k=W()/cv.getBoundingClientRect().width/A.cam.z;A.cam.x=drag.cx-(e.clientX-drag.sx)*k;A.cam.y=drag.cy-(e.clientY-drag.sy)*k;return;}
 const K=KIND[sel.k],o=selObj();if(!o)return;
 if(drag.mode==='move'){let r={...drag.r0,x:snapV(drag.r0.x+x-drag.x0),y:snapV(drag.r0.y+y-drag.y0)};r=magnetize(r,sel);drag.moved=true;drag.mag=r;K.set(o,r);}
 else{const R=drag.r0,h=drag.h;let x1=R.x,y1=R.y,x2=R.x+R.w,y2=R.y+R.h;
  if(h.hx===0)x1=Math.min(x2-6,snapV(x));if(h.hx===1)x2=Math.max(x1+6,snapV(x));
  if(h.hy===0)y1=Math.min(y2-6,snapV(y));if(h.hy===1)y2=Math.max(y1+6,snapV(y));
  let r={x:x1,y:y1,w:x2-x1,h:y2-y1};if(K.keepAr){const a=R.h/R.w;r.h=r.w*a;if(h.hy===0)r.y=y2-r.h;}
  K.set(o,r);}
 A.refresh();renderPropsLive();});
cv.addEventListener('pointerup',e=>{if(A.state!=='edit')return;if(drag&&drag.mode!=='pan')commit();drag=null;cv.style.cursor='';});
cv.addEventListener('pointerleave',()=>{mouse.in=false;});
cv.addEventListener('wheel',e=>{if(A.state!=='edit')return;e.preventDefault();const[wx,wy]=world(e);const z0=A.cam.z,z=clamp(z0*Math.pow(1.0015,-e.deltaY),.15,3);
 A.cam.z=z;A.cam.x=wx-(wx-A.cam.x)*z0/z;A.cam.y=wy-(wy-A.cam.y)*z0/z;},{passive:false});
const W=()=>A.W;

/* ---------- teclado ---------- */
const typing=()=>{const a=document.activeElement;return a&&(a.tagName==='INPUT'||a.tagName==='TEXTAREA'||a.tagName==='SELECT');};
addEventListener('keydown',e=>{
 if(ED.testing){if(e.code==='Escape'||e.code==='F2'){e.preventDefault();e.stopImmediatePropagation();back();}return;}
 if(A.state!=='edit')return;
 if(e.code==='AltLeft'||e.code==='AltRight'){held.Alt=true;e.preventDefault();}
 if(typing()){if(e.code==='Escape')document.activeElement.blur();return;}
 e.stopImmediatePropagation();const c=e.code,ctrl=e.ctrlKey||e.metaKey,big=e.shiftKey?10:1;
 if(c==='Space'){held.Space=true;e.preventDefault();return;}
 if(['KeyW','KeyA','KeyS','KeyD'].includes(c)&&!ctrl){held[c]=true;return;}
 if(ctrl&&c==='KeyZ'){e.preventDefault();e.shiftKey?doRedo():doUndo();return;}
 if(ctrl&&c==='KeyY'){e.preventDefault();doRedo();return;}
 if(ctrl&&c==='KeyS'){e.preventDefault();save();return;}
 if(ctrl&&c==='KeyD'){e.preventDefault();dup();return;}
 if(ctrl&&c==='KeyC'){e.preventDefault();copy();return;}
 if(ctrl&&c==='KeyX'){e.preventDefault();cut();return;}
 if(ctrl&&c==='KeyV'){e.preventDefault();paste();return;}
 if(c==='Escape'){if(placing){placing=null;renderPalette();}else{sel=null;renderProps();}return;}
 if(c==='Delete'||c==='Backspace'){e.preventDefault();del();return;}
 if(c.startsWith('Arrow')&&sel){e.preventDefault();const o=selObj(),K=KIND[sel.k],r=K.get(o),s=(grid>1?grid:1)*big;
  if(c==='ArrowLeft')r.x-=s;if(c==='ArrowRight')r.x+=s;if(c==='ArrowUp')r.y-=s;if(c==='ArrowDown')r.y+=s;K.set(o,r);commit();return;}
 if(c==='KeyG'){setGrid(grid===1?10:grid===10?35:1);return;}
 if(c==='KeyM'){magnet=!magnet;syncBar();toast(magnet?'Imán activado: los bordes se pegan':'Imán desactivado');return;}
 if(c==='KeyR'){showRoute=!showRoute;syncBar();return;}
 if(c==='KeyL'){showLabels=!showLabels;syncBar();return;}
 if(c==='KeyP'){test(e.shiftKey);return;}
 if(c==='KeyF'&&sel){const r=KIND[sel.k].get(selObj());A.cam.x=r.x+r.w/2;A.cam.y=r.y+r.h/2;return;}
 if(c==='Equal'||c==='NumpadAdd')A.cam.z=clamp(A.cam.z*1.2,.15,3);
 if(c==='Minus'||c==='NumpadSubtract')A.cam.z=clamp(A.cam.z/1.2,.15,3);
 if(c==='KeyH'||c==='F1'){e.preventDefault();$('edHelp').classList.toggle('on');}
},true);
addEventListener('keyup',e=>{if(e.code==='AltLeft'||e.code==='AltRight')held.Alt=false;delete held[e.code];if(e.code==='Space')held.Space=false;},true);
addEventListener('blur',()=>{for(const k in held)delete held[k];});

ED.frame=dt=>{const s=900*dt/A.cam.z;if(held.KeyA)A.cam.x-=s;if(held.KeyD)A.cam.x+=s;if(held.KeyW)A.cam.y-=s;if(held.KeyS)A.cam.y+=s;
 if(mouse.in&&!typing())$('edPos').textContent='x '+Math.round(mouse.x)+' · y '+Math.round(mouse.y)+' · zoom '+A.cam.z.toFixed(2);};

/* ---------- acciones ---------- */
function del(){if(!sel)return;const K=KIND[sel.k];if(K.one)return toast(K.name+' es una pieza única del nivel: muévela en vez de borrarla');
 K.list(L()).splice(sel.i,1);sel=null;commit();}
function dup(){if(!sel)return;const K=KIND[sel.k];if(K.one)return toast(K.name+' es una pieza única del nivel');
 const arr=K.list(L()),o=JSON.parse(JSON.stringify(arr[sel.i])),r=K.get(o);r.x+=grid>1?grid*3:30;K.set(o,r);arr.splice(sel.i+1,0,o);sel={k:sel.k,i:sel.i+1};commit();}
/* portapapeles de piezas: Ctrl+C / Ctrl+X / Ctrl+V (también entre subniveles, si la pieza existe en el destino) */
let clip=null;
function copy(){if(!sel)return toast('Selecciona una pieza para copiarla');const K=KIND[sel.k];if(K.one)return toast(K.name+' es una pieza única: no se copia');
 clip={k:sel.k,o:JSON.parse(JSON.stringify(selObj()))};toast('Copiado: '+K.name+' · Ctrl+V la pega donde está el ratón');}
function cut(){if(!sel)return toast('Selecciona una pieza para cortarla');const K=KIND[sel.k];if(K.one)return toast(K.name+' es una pieza única: no se corta');copy();del();toast('Cortado: '+K.name+' · Ctrl+V la pega');}
function paste(){if(!clip)return toast('No hay nada copiado');const K=KIND[clip.k],arr=K&&K.list(L());if(!arr)return toast('Esa pieza no existe en este subnivel');
 const o=JSON.parse(JSON.stringify(clip.o)),r=K.get(o);
 let q=mouse.in?{...r,x:snapV(mouse.x-r.w/2),y:snapV(mouse.y-r.h/2)}:{...r,x:r.x+(grid>1?grid*3:30),y:r.y+(grid>1?grid*3:30)};
 q=magnetize(q);K.set(o,q);arr.push(o);sel={k:clip.k,i:arr.length-1};commit();}
function order(d){if(!sel)return;const arr=KIND[sel.k].list(L()),j=sel.i+d;if(j<0||j>=arr.length)return;[arr[sel.i],arr[j]]=[arr[j],arr[sel.i]];sel.i=j;commit();
 toast(d>0?'Se dibuja más adelante (encima)':'Se dibuja más atrás (debajo)');}
function place(x,y,keep){const T=placing,Lv=L(),K=KIND[T.k];const o=JSON.parse(JSON.stringify(T.make()));const arr=K.list(Lv);
 if(T.k==='route'){// el punto nuevo se mete entre los dos puntos más cercanos del recorrido
  o.x=snapV(x);o.y=snapV(y);let bi=arr.length,bd=1e18;for(let i=0;i<arr.length-1;i++){const a=arr[i],b=arr[i+1],d=Math.hypot(a.x-x,a.y-y)+Math.hypot(b.x-x,b.y-y)-Math.hypot(a.x-b.x,a.y-b.y);if(d<bd){bd=d;bi=i+1;}}
  arr.splice(bi,0,o);sel={k:'route',i:bi};}
 else{const r=K.get(o);let q={...r,x:snapV(x-r.w/2),y:snapV(y-r.h/2)};q=magnetize(q);K.set(o,q);arr.push(o);sel={k:T.k,i:arr.length-1};}
 if(!keep){placing=null;renderPalette();}commit();}
function setGrid(g){grid=g;syncBar();toast(g===1?'Rejilla apagada (movimiento libre)':'Rejilla de '+g);}

/* ---------- prueba ---------- */
function test(here){if(ED.testing)return;camSave={...A.cam};ED.testing=true;document.body.classList.add('edTesting');
 const noCh=$('edNoChaser').checked;
 if(here){const[x,y]=mouse.in?[mouse.x,mouse.y]:[A.cam.x,A.cam.y];A.test(x,y-30,noCh);}else A.test(undefined,undefined,noCh);}
function back(msg){if(!ED.testing)return;ED.testing=false;document.body.classList.remove('edTesting');A.enter();apply(cur);if(camSave)Object.assign(A.cam,camSave);
 renderProps();if(msg)toast(msg+' · de vuelta en el editor');}
ED.back=back;

/* ---------- guardar / exportar / importar ---------- */
function download(name,text,type){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type}));a.download=name;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove();},500);}
async function save(){const sub=L().sub,name=fileName(),txt=fileText();
 if(window.showSaveFilePicker){try{let h=saveHandles[sub];
   if(!h){h=await showSaveFilePicker({suggestedName:name,id:'rr-niveles',types:[{description:'Nivel de Run Rooster Run',accept:{'text/javascript':['.js']}}]});saveHandles[sub]=h;}
   const w=await h.createWritable();await w.write(txt);await w.close();done(h.name);return;}
  catch(e){if(e&&e.name==='AbortError')return;console.warn(e);}}
 download(name,txt,'text/javascript');done(name,true);
 function done(n,dl){base[sub]=cur;markDirty();
  const need=!(window.RR_NIVELES_ORIG||{})[sub];
  toast((dl?'Descargado '+n+': cópialo a prototipo-html/niveles/':'Guardado en '+n)+(need?' · Agrega <script src="niveles/'+name+'"></script> en index.html (junto a niveles/1-1.js)':'')+' · Recarga el juego normal para jugarlo.',7000);}}
function exportJson(){download(fileName().replace('.js','.json'),JSON.stringify(data(L()),null,1),'application/json');toast('JSON exportado');}
function importFile(f){const rd=new FileReader();rd.onload=()=>{try{let t=String(rd.result);const a=t.indexOf('={'),i=a>=0?a+1:t.indexOf('{'),j=t.lastIndexOf('}');
  const d=JSON.parse(t.slice(i,j+1));if(!Array.isArray(d.plats))throw new Error('no tiene «plats»');
  if(d.sub&&L().sub&&d.sub!==L().sub&&!confirm('El archivo es del subnivel '+d.sub+' y estás editando '+L().sub+'. ¿Cargarlo aquí de todos modos?'))return;
  apply(JSON.stringify({...d,sub:L().sub}));sel=null;commit();toast('Importado '+f.name);}catch(e){alert('No se pudo leer el archivo: '+e.message);}};rd.readAsText(f);}
function discard(){const b=base[L().sub];if(!b||cur===b)return toast('No hay borrador: el nivel ya es igual al archivo');
 if(!confirm('¿Descartar todos los cambios sin guardar y volver al archivo?'))return;undo.push(cur);cur=b;apply(cur);sel=null;try{localStorage.removeItem(draftKey());}catch(e){}markDirty();renderProps();toast('Borrador descartado');}

/* ---------- dibujo (coordenadas del mundo) ---------- */
ED.drawWorld=(t,x0,x1,y0,y1)=>{const c=A.ctx,z=A.cam.z,Lv=L(),px=1/z;c.save();
 // rejilla
 if(grid>1&&z>.35){const g=grid*(grid<20?5:2);c.strokeStyle='rgba(255,255,255,.06)';c.lineWidth=px;c.beginPath();
  for(let x=Math.floor(x0/g)*g;x<x1;x+=g){c.moveTo(x,y0);c.lineTo(x,y1);}for(let y=Math.floor(y0/g)*g;y<y1;y+=g){c.moveTo(x0,y);c.lineTo(x1,y);}c.stroke();}
 // límites del nivel
 c.setLineDash([10*px,8*px]);c.strokeStyle='rgba(255,90,90,.7)';c.lineWidth=2*px;c.strokeRect(Lv.x0,Lv.top,Lv.x1-Lv.x0,-Lv.top+40);c.setLineDash([]);
 // recorridos de piezas móviles
 c.strokeStyle='rgba(185,140,255,.8)';c.lineWidth=2*px;c.setLineDash([6*px,6*px]);
 for(const m of Lv.movers){c.strokeRect(m.x+(m.ax||0),m.y+(m.ay||0),m.w,m.h);c.beginPath();c.moveTo(m.x+m.w/2,m.y+m.h/2);c.lineTo(m.x+m.w/2+(m.ax||0),m.y+m.h/2+(m.ay||0));c.stroke();}
 if(Lv.g11){const G=Lv.g11;for(const o of[G.pull,G.cw.A,G.cw.B])c.strokeRect(o.x,o.y1,o.w,18);c.strokeRect(G.hook.x,G.hook.y1,G.hook.w,G.hook.h);
  const s=G.sack;c.beginPath();c.arc(s.px,s.py,s.len,Math.PI/2-s.amp,Math.PI/2+s.amp);c.stroke();}
 c.setLineDash([]);
 // recorrido de la IA
 if(showRoute&&Lv.route){c.strokeStyle='rgba(90,209,255,.85)';c.lineWidth=3*px;c.beginPath();Lv.route.forEach((q,i)=>i?c.lineTo(q.x,q.y):c.moveTo(q.x,q.y));c.stroke();}
 // contornos
 const hv=hover,sl=sel;c.font=(11*px)+'px Nunito,system-ui,sans-serif';c.textBaseline='bottom';
 for(const it of items()){const r=it.r;if(r.x>x1||r.x+r.w<x0||r.y>y1||r.y+r.h<y0)continue;const K=KIND[it.k],isS=sl&&sl.k===it.k&&sl.i===it.i,isH=hv&&hv.k===it.k&&hv.i===it.i;
  c.globalAlpha=isS?1:isH?.95:.45;c.strokeStyle=K.color;c.lineWidth=(isS?2.5:isH?2:1.2)*px;c.strokeRect(r.x,r.y,r.w,r.h);
  if(isS||isH){c.globalAlpha=.12;c.fillStyle=K.color;c.fillRect(r.x,r.y,r.w,r.h);}
  if(showLabels&&(isS||isH||z>.9)&&r.w*z>34){c.globalAlpha=isS||isH?1:.6;c.fillStyle=K.color;c.fillText(label(it),r.x+2*px,r.y-2*px);}}
 c.globalAlpha=1;
 // asas de la pieza seleccionada
 if(sl){const o=selObj();if(o){const it={k:sl.k,i:sl.i,o,r:KIND[sl.k].get(o)};
   for(const h of handlesOf(it)){const s=7*px;c.fillStyle='#fff';c.strokeStyle='#111';c.lineWidth=1.5*px;c.fillRect(h.x-s/2,h.y-s/2,s,s);c.strokeRect(h.x-s/2,h.y-s/2,s,s);}
   const r=it.r;c.fillStyle='#fff';c.textBaseline='top';c.fillText(Math.round(r.x)+', '+Math.round(r.y)+'  ·  '+Math.round(r.w)+' × '+Math.round(r.h),r.x,r.y+r.h+4*px);
   if(drag&&drag.mag){c.strokeStyle='#5cff7a';c.lineWidth=px;c.setLineDash([4*px,4*px]);if(drag.mag.snapX){c.beginPath();c.moveTo(r.x,y0);c.lineTo(r.x,y1);c.moveTo(r.x+r.w,y0);c.lineTo(r.x+r.w,y1);c.stroke();}
    if(drag.mag.snapY){c.beginPath();c.moveTo(x0,r.y+r.h);c.lineTo(x1,r.y+r.h);c.stroke();}c.setLineDash([]);}}}
 // pieza por colocar (sigue al ratón)
 if(placing&&mouse.in){const K=KIND[placing.k],o=JSON.parse(JSON.stringify(placing.make()));const r=K.get(o);let q={...r,x:snapV(mouse.x-r.w/2),y:snapV(mouse.y-r.h/2)};q=magnetize(q);
  c.globalAlpha=.5;c.fillStyle=K.color;c.fillRect(q.x,q.y,q.w,q.h);c.globalAlpha=1;c.strokeStyle=K.color;c.lineWidth=2*px;c.strokeRect(q.x,q.y,q.w,q.h);
  c.fillStyle='#fff';c.textBaseline='bottom';c.fillText(placing.name+' · clic para poner (Mayús: varias) · Esc cancela',q.x,q.y-3*px);}
 c.restore();};
function label(it){const o=it.o,K=KIND[it.k];if(it.k==='plats')return(o.art&&o.art!=='none'?o.art:o.t)+(o.art==='none'?' (invisible)':'');
 if(it.k==='amb'||it.k==='deco')return o[0];if(it.k==='items'||it.k==='fauna')return o.kind;if(it.k==='cps')return'nido '+(it.i+1);if(it.k==='route')return'ruta '+(it.i+1);
 if(it.k==='boxes'||it.k==='fragile'||it.k==='movers')return(o.art||K.name);return K.name;}

/* ---------- paleta ---------- */
const P=(k,name,make,thumb,group)=>({k,name,make,thumb,group});
function templates(){const Lv=L(),g=!!Lv.g11,T=[];
 const plat=(name,o,th)=>T.push(P('plats',name,()=>o,th,'Estructura'));
 plat('Tabla',{x:0,y:0,w:200,h:24,t:'wood',art:g?'plataforma':undefined},'plataforma');
 plat('Viga',{x:0,y:0,w:320,h:24,t:'beam',art:g?'viga':undefined},'viga');
 if(g){plat('Repisa',{x:0,y:0,w:259,h:16,t:'wood',art:'repisa'},'repisa');plat('Percha',{x:0,y:0,w:147,h:12,t:'wood',art:'percha'},'percha');
  plat('Ponederos ×2',{x:0,y:0,w:181,h:84,t:'wood',art:'ponederos2'},'ponedero');plat('Ponederos ×3',{x:0,y:0,w:272,h:84,t:'wood',art:'ponederos3'},'ponedero');
  plat('Ponederos ×4',{x:0,y:0,w:363,h:77,t:'wood',art:'ponederos4'},'ponedero');plat('Columna de pacas',{x:0,y:0,w:62,h:112,t:'hay',art:'paca_col'},'paca');}
 else plat('Paca de heno',{x:0,y:0,w:160,h:80,t:'hay'},null);
 plat('Piso',{x:0,y:0,w:600,h:500,t:'ground',art:g?'piso':undefined},'piso');
 plat('Pared',{x:0,y:0,w:60,h:400,t:'wall'},null);
 plat('Bloque invisible',{x:0,y:0,w:100,h:20,t:'crate',art:g?'none':undefined},null);
 T.push(P('ladders','Escalera',()=>({x:0,y:0,w:42,h:238}),'escalera','Estructura'));
 T.push(P('movers','Plataforma móvil',()=>({x:0,y:0,w:119,h:18,ax:0,ay:200,period:8,art:g?'plataforma_polea':undefined}),'plataforma_polea','Estructura'));
 if(g){for(const[n,a,w,h]of[['Caja','caja',70,70],['Caja reforzada','caja_reforzada',70,70],['Caja agrietada','caja_agrietada',70,70],['Comedero','comedero',168,49],['Bebedero','bebedero',77,105],['Saco de grano','saco_grano',56,51],['Barril (fijo)','barril',56,63]])
   plat(n,{x:0,y:0,w,h,t:'crate',art:a},a);}
 else plat('Caja',{x:0,y:0,w:70,h:70,t:'crate'},null);
 T.push(P('boxes','Barril empujable',()=>({kind:'crate',x:0,y:0,w:56,h:63,art:g?'barril':undefined}),'barril','Mecanismos'));
 if(g)T.push(P('boxes','Paca móvil (2 aves)',()=>({kind:'crate',x:0,y:0,w:70,h:56,art:'paca_movil',heavy:1}),'paca_movil','Mecanismos'));
 T.push(P('fragile','Caja frágil',()=>({x:0,y:0,w:57,h:60,sync:2,art:g?'caja_fragil':undefined}),'caja_fragil','Mecanismos'));
 T.push(P('fragile','Tablas podridas',()=>({x:0,y:0,w:24,h:150}),null,'Mecanismos'));
 if(g){T.push(P('loose','Tablón flojo',()=>({x:0,y:0,w:58,h:14}),'tablon','Mecanismos'));
  T.push(P('covers','Escondite de la linterna',()=>({x:0,y:0,w:70,h:70}),null,'Mecanismos'));
  T.push(P('perches','Cuerdas de percha',()=>({x:0,y:0,w:147,top:-671}),'anclaje','Mecanismos'));}
 T.push(P('cps','Nido de control',()=>({x:0,y:0,w:80}),'nido','Juego'));
 T.push(P('corn','Maíz',()=>({x:0,y:0}),null,'Juego'));
 if(g){T.push(P('items','Huevo dorado',()=>({kind:'huevo',x:0,y:0}),'huevo_dorado','Juego'));T.push(P('items','Pluma dorada',()=>({kind:'pluma',x:0,y:0}),'pluma_dorada','Juego'));}
 T.push(P('signs','Cartel',()=>({x:0,y:0,t:['Nuevo cartel']}),null,'Juego'));
 T.push(P('route','Punto de ruta (IA)',()=>({x:0,y:0}),null,'Juego'));
 for(const k of Object.keys(A.FAUNA))T.push(P('fauna',A.FAUNA[k].name,()=>(k==='fara'?{kind:k,x:0,y:0,sleep:true,top:true}:{kind:k,x:0,y:0}),null,'Animales'));
 if(g){for(const k of Object.keys(ESC.anim).filter(k=>/gallina|pollito|gato|telara/.test(k)))
   T.push(P('amb',k.replace(/_/g,' '),()=>[k,0,0,Math.round(clamp(ESC.anim[k].fw*.55,24,90))],'@'+k,'Animales'));
  T.push(P('lamps','Farol de techo',()=>[0,0,'t'],'@lampara_techo','Luces'));T.push(P('lamps','Lámpara de pared',()=>[0,0,'p'],'@lampara_pared','Luces'));
  const STRUCT=new Set(['pared','estructura','piso','luz_radial','luz_cono','jaula_marco','jaula_malla','jaula_puerta','ventana','contraventana']);
  for(const k of Object.keys(ESC.img).filter(k=>!STRUCT.has(k))){const m=ESC.img[k];T.push(P('deco',k.replace(/_/g,' '),()=>[k,0,0,Math.round(clamp(m.w*.55,20,240))],k,'Decoración'));}}
 return T;}
const thumbHtml=th=>{if(!th)return'<i class="sw"></i>';if(th[0]==='@'){const m=ESC.anim[th.slice(1)];if(!m)return'<i class="sw"></i>';
  return'<i class="th" style="background-image:url(\''+encodeURI(m.src)+'\');background-size:'+m.n*100+'% 100%"></i>';}
 const m=ESC.img[th];return m?'<i class="th" style="background-image:url(\''+encodeURI(m.src)+'\')"></i>':'<i class="sw"></i>';};
let TPL=[];
function renderPalette(){TPL=templates();const q=($('edFind').value||'').toLowerCase();const groups={};
 TPL.forEach((T,i)=>{if(q&&!T.name.toLowerCase().includes(q)&&!T.group.toLowerCase().includes(q))return;(groups[T.group]=groups[T.group]||[]).push([T,i]);});
 $('edPalList').innerHTML=Object.entries(groups).map(([g,a])=>'<h4>'+g+'</h4><div class="grid">'+a.map(([T,i])=>
  '<button type="button" data-t="'+i+'" class="'+(placing&&placing.k===T.k&&placing.name===T.name?'on':'')+'" title="'+esc(T.name)+'">'+thumbHtml(T.thumb)+'<span>'+esc(T.name)+'</span></button>').join('')+'</div>').join('');}
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));

/* ---------- propiedades ---------- */
const TYPES=['wood','beam','plank','crate','hay','ground','wall','gold','secret','scaffold','grate','sack','yard','barnwall','fence'];
function artOptions(){return['','none','piso','viga','ponederos2','ponederos3','ponederos4','paca_col','percha',...Object.keys(ESC.img)];}
function fieldHtml(path,key,v,lbl){const id='f_'+path.join('_');const L0='<label for="'+id+'">'+esc(lbl||key)+'</label>';
 if(key==='t'&&typeof v==='string'&&sel&&sel.k==='plats')return L0+'<select id="'+id+'" data-p="'+path.join('.')+'">'+TYPES.map(o=>'<option'+(o===v?' selected':'')+'>'+o+'</option>').join('')+'</select>';
 if((key==='art'||(sel&&(sel.k==='deco'||sel.k==='amb')&&key==='0'))&&L().g11){const opts=sel&&sel.k==='amb'?Object.keys(ESC.anim):artOptions();
  return L0+'<select id="'+id+'" data-p="'+path.join('.')+'">'+(opts.includes(v)?'':'<option selected>'+esc(v)+'</option>')+opts.map(o=>'<option'+(o===v?' selected':'')+'>'+o+'</option>').join('')+'</select>';}
 if(key==='kind'&&sel&&sel.k==='fauna')return L0+'<select id="'+id+'" data-p="'+path.join('.')+'">'+Object.keys(A.FAUNA).map(o=>'<option'+(o===v?' selected':'')+'>'+o+'</option>').join('')+'</select>';
 if(typeof v==='boolean')return L0+'<input type="checkbox" id="'+id+'" data-p="'+path.join('.')+'"'+(v?' checked':'')+'>';
 if(typeof v==='number')return L0+'<input type="number" step="any" id="'+id+'" data-p="'+path.join('.')+'" value="'+v+'">';
 if(typeof v==='string')return L0+'<input type="text" id="'+id+'" data-p="'+path.join('.')+'" value="'+esc(v)+'">';
 if(Array.isArray(v)&&v.every(x=>typeof x==='string'))return L0+'<textarea id="'+id+'" data-p="'+path.join('.')+'" data-lines="1" rows="'+Math.max(2,v.length)+'">'+esc(v.join('\n'))+'</textarea>';
 return L0+'<input type="text" class="json" id="'+id+'" data-p="'+path.join('.')+'" data-json="1" value="'+esc(JSON.stringify(v))+'">';}
function renderProps(){const box=$('edProps');
 if(!sel){const Lv=L();const keys=['name','x0','x1','top','pan','chaser','gap','chase','music','scen','safeFalls','rain','need','notas'];
  box.innerHTML='<h3>Subnivel '+esc(Lv.sub)+'</h3><p class="hint">Nada seleccionado: estas son las propiedades del nivel. Haz clic en una pieza para editarla.</p><div class="fields">'+
   keys.map(k=>fieldHtml(['L',k],k,Lv[k]!==undefined?Lv[k]:({gap:2600,chase:1,rain:false,safeFalls:false,need:[]})[k]??'')).join('')+'</div>'+'<p class="hint">gap: distancia inicial del perseguidor (por defecto 2600; la dificultad la multiplica). chase: velocidad del perseguidor (1 = normal).</p>'+
   '<p class="hint">Piezas: '+kindsFor(Lv).map(K=>{const n=K.list(Lv).length;return n&&!K.one?K.name+' '+n:'';}).filter(Boolean).join(' · ')+'</p>';return;}
 const K=KIND[sel.k],o=selObj();if(!o){box.innerHTML='';return;}
 let h='<h3>'+esc(K.name)+(K.one?'':' <small>#'+(sel.i+1)+' de '+K.list(L()).length+'</small>')+'</h3><div class="fields">';
 if(Array.isArray(o))o.forEach((v,i)=>{h+=fieldHtml(['S',String(i)],String(i),v,(K.tuple||[])[i]||String(i));});
 else{for(const k of Object.keys(o))h+=fieldHtml(['S',k],k,o[k]);
  if(['plats','boxes','fragile','movers'].includes(K.id)&&L().g11&&!('art' in o))h+=fieldHtml(['S','art'],'art','');}
 h+='</div><div class="acts">'+(K.one?'':'<button type="button" data-a="dup">Duplicar <kbd>Ctrl D</kbd></button><button type="button" data-a="del" class="danger">Borrar <kbd>Supr</kbd></button>')+
  '<button type="button" data-a="back">Atrás</button><button type="button" data-a="front">Adelante</button><button type="button" data-a="focus">Centrar <kbd>F</kbd></button></div>';
 if(K.id==='plats'&&o.art==='none')h+='<p class="hint">Bloque invisible: choca pero no se dibuja (para encajar colisiones con el arte).</p>';
 if(K.id==='movers')h+='<p class="hint">ax / ay: cuánto se desplaza desde su posición (la línea punteada). period: segundos de ida y vuelta.</p>';
 if(K.id==='fragile')h+='<p class="hint">sync: cuántas aves deben golpear a la vez. Sin sync son tablas que se rompen por celdas.</p>';
 box.innerHTML=h;}
function renderPropsLive(){if(!sel)return;const o=selObj();if(!o)return;for(const el of $('edProps').querySelectorAll('input[type=number]')){const p=el.dataset.p.split('.');if(p[0]!=='S'||document.activeElement===el)continue;const v=o[p[1]];if(typeof v==='number')el.value=v;}}
function onField(el){const p=el.dataset.p.split('.'),tgt=p[0]==='L'?L():selObj(),k=p[1];if(!tgt)return;let v;
 if(el.type==='checkbox')v=el.checked;else if(el.type==='number'){v=parseFloat(el.value);if(!isFinite(v))return;}
 else if(el.dataset.lines)v=el.value.split('\n').filter(s=>s.trim()!=='');
 else if(el.dataset.json){try{v=JSON.parse(el.value);}catch(e){el.classList.add('bad');return;}el.classList.remove('bad');}
 else v=el.value;
 if(k==='art'&&v===''){delete tgt[k];}else tgt[k]=v;commit();}

/* ---------- interfaz ---------- */
function toast(msg,ms){const t=$('edToast');t.innerHTML=esc(msg);t.classList.add('on');clearTimeout(toast.h);toast.h=setTimeout(()=>t.classList.remove('on'),ms||2600);}
function syncBar(){$('edGrid').textContent='Rejilla: '+(grid===1?'no':grid);$('edMag').classList.toggle('on',magnet);$('edRoute').classList.toggle('on',showRoute);$('edLabels').classList.toggle('on',showLabels);}
function build(){
 const css=document.createElement('style');css.textContent=`
body.edOn #edUI{display:block}#edUI{display:none;font:600 13px/1.3 Nunito,system-ui,sans-serif;color:#f4e6cf}
body.edTesting #edUI>:not(#edBackBtn):not(#edToast){display:none}#edBackBtn{display:none}body.edTesting #edBackBtn{display:block}
#edUI button,#edUI select,#edUI input,#edUI textarea{font:inherit;color:inherit}
.edPanel{position:fixed;z-index:30;background:rgba(28,17,9,.93);border:1px solid #6b4a2a;border-radius:10px;box-shadow:0 8px 24px rgba(0,0,0,.45)}
#edBar{left:8px;right:8px;top:8px;display:flex;flex-wrap:wrap;gap:5px;align-items:center;padding:5px 8px}
#edBar b{font:400 18px 'Lilita One',system-ui;color:#ffd24a;margin-right:4px}
#edUI button{background:#4a2f18;border:1px solid #7a5530;border-radius:7px;padding:3px 8px;cursor:pointer;min-height:0;min-width:0;height:auto;width:auto;line-height:1.25;font-size:12.5px;box-shadow:none;text-transform:none;letter-spacing:0;margin:0;transform:none}
#edUI label{font-size:12.5px;display:inline-flex;align-items:center;gap:4px}#edUI input[type=checkbox]{width:15px;height:15px;margin:0}
#edUI button:hover{background:#5e3d20}#edUI button.on{background:#7a5a10;border-color:#ffd24a}#edUI button.go{background:#2f6a2a;border-color:#7fcf6a}
#edUI button.danger{background:#6a2420;border-color:#c0504a}
#edUI select,#edUI input[type=text],#edUI input[type=number],#edUI textarea{background:#1b0f07;border:1px solid #6b4a2a;border-radius:6px;padding:3px 6px;min-width:0}
#edUI input.bad{border-color:#ff5a4a}
#edDirty{font-size:12px;color:#9cff8a}#edDirty.dirty{color:#ffcf3f}#edPos{margin-left:auto;font-size:12px;opacity:.8}
#edPal{left:8px;top:var(--edTop,52px);bottom:8px;width:230px;display:flex;flex-direction:column;padding:8px}
#edPal input{width:100%;margin-bottom:6px}#edPalList{overflow:auto;flex:1}
#edPal h4{margin:8px 0 4px;font:400 15px 'Lilita One',system-ui;color:#ffd24a}
#edPal .grid{display:grid;grid-template-columns:1fr 1fr 1fr;gap:4px}
#edPal .grid button{display:flex;flex-direction:column;align-items:center;gap:2px;padding:4px 2px;font-size:10.5px;line-height:1.1}
#edPal .grid button span{max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#edPal i.th{display:block;width:52px;height:40px;background:center/contain no-repeat}#edPal i.sw{display:block;width:52px;height:40px;background:repeating-linear-gradient(45deg,#6b4a2a 0 6px,#4a2f18 6px 12px);border-radius:4px}
#edProps{right:8px;top:var(--edTop,52px);width:280px;max-height:calc(100vh - var(--edTop,52px) - 8px);overflow:auto;padding:10px}
#edProps h3{margin:0 0 6px;font:400 19px 'Lilita One',system-ui;color:#ffd24a}#edProps h3 small{font:600 12px Nunito,system-ui;color:#c9a97a}
#edProps .fields{display:grid;grid-template-columns:auto 1fr;gap:4px 8px;align-items:center}#edProps label{color:#e6c79a;font-size:12px;word-break:break-word}
#edProps textarea{resize:vertical}#edProps .acts{display:flex;flex-wrap:wrap;gap:5px;margin-top:10px}#edProps .hint{font-size:12px;color:#c9a97a;margin:6px 0}
#edUI kbd{font:700 10px monospace;background:#1b0f07;border:1px solid #6b4a2a;border-radius:3px;padding:0 3px;margin-left:3px;opacity:.85}
#edToast{position:fixed;left:50%;bottom:20px;translate:-50% 0;z-index:40;background:rgba(20,12,6,.95);border:1px solid #ffd24a;border-radius:10px;padding:8px 14px;max-width:min(760px,90vw);opacity:0;pointer-events:none;transition:opacity .2s}
#edToast.on{opacity:1}
#edBackBtn{position:fixed;right:78px;top:14px;z-index:40}
#edHelp{display:none;position:fixed;inset:0;z-index:50;background:rgba(0,0,0,.6);align-items:center;justify-content:center}#edHelp.on{display:flex}
#edHelp>div{background:#1f130a;border:1px solid #ffd24a;border-radius:12px;padding:16px 22px;max-width:640px;columns:2;column-gap:28px;font-size:13px}
#edHelp h3{column-span:all;margin:0 0 8px;font:400 22px 'Lilita One',system-ui;color:#ffd24a}#edHelp p{margin:3px 0;break-inside:avoid}`;
 document.head.appendChild(css);
 const ui=document.createElement('div');ui.id='edUI';ui.innerHTML=`
<div id="edBar" class="edPanel"><b>Editor de escenarios</b>
 <select id="edLevel" title="Subnivel"></select>
 <button type="button" class="go" id="edTest" title="Probar desde el primer nido (P)">▶ Probar <kbd>P</kbd></button>
 <button type="button" id="edTestHere" title="Probar con el equipo donde está el ratón (Mayús+P)">▶ Aquí <kbd>⇧P</kbd></button>
 <label title="Probar sin perseguidor"><input type="checkbox" id="edNoChaser"> sin perseguidor</label>
 <button type="button" id="edUndo" title="Deshacer (Ctrl+Z)">↶</button><button type="button" id="edRedo" title="Rehacer (Ctrl+Y)">↷</button>
 <button type="button" id="edGrid" title="Rejilla (G)"></button><button type="button" id="edMag" title="Imán: pega los bordes (M)">Imán</button>
 <button type="button" id="edRoute" title="Mostrar el recorrido de la IA (R)">Ruta IA</button><button type="button" id="edLabels" title="Nombres (L)">Nombres</button>
 <button type="button" class="go" id="edSave" title="Guardar en niveles/ (Ctrl+S)">💾 Guardar</button>
 <button type="button" id="edExport" title="Descargar el nivel como .json">JSON</button><button type="button" id="edImport" title="Cargar un nivel .js o .json">Importar</button><input type="file" id="edFile" accept=".js,.json" hidden>
 <button type="button" id="edDiscard" title="Olvidar los cambios sin guardar y volver al archivo">Descartar</button>
 <button type="button" id="edHelpBtn" title="Atajos (H)">?</button><button type="button" id="edExit" title="Volver al juego normal">Salir</button>
 <span id="edDirty"></span><span id="edPos"></span></div>
<div id="edPal" class="edPanel"><input type="text" id="edFind" placeholder="Buscar pieza…"><div id="edPalList"></div></div>
<div id="edProps" class="edPanel"></div>
<div id="edToast" role="status" aria-live="polite"></div>
<button type="button" id="edBackBtn">◀ Volver al editor <kbd>Esc</kbd></button>
<div id="edHelp"><div><h3>Atajos del editor</h3>
<p><b>Clic</b> selecciona · <b>arrastrar</b> mueve · <b>asas blancas</b> cambian el tamaño</p>
<p><b>Arrastrar en vacío</b>, clic derecho/central o <b>Espacio</b> + arrastrar: mover la vista</p>
<p><b>Rueda</b> o <b>+ / −</b>: zoom · <b>WASD</b>: mover la vista</p>
<p><b>Flechas</b>: mover la pieza un paso de rejilla (<b>Mayús</b> ×10)</p>
<p><b>Alt</b> mientras arrastras: sin rejilla ni imán</p>
<p><b>Ctrl+D</b> duplicar · <b>Ctrl+C / X / V</b> copiar, cortar y pegar · <b>Supr</b> borrar · <b>Ctrl+clic</b> duplica y arrastra</p>
<p><b>Ctrl+Z / Ctrl+Y</b> deshacer / rehacer</p>
<p><b>G</b> rejilla 1 / 10 / 35 · <b>M</b> imán · <b>R</b> ruta IA · <b>L</b> nombres</p>
<p><b>F</b> centrar la pieza · <b>Esc</b> deseleccionar</p>
<p><b>P</b> probar desde el inicio · <b>Mayús+P</b> probar donde está el ratón · <b>Esc</b> vuelve al editor</p>
<p><b>Ctrl+S</b> guardar en <code>niveles/</code>. Mientras no guardes, el borrador queda en este navegador.</p>
<p>Paleta: clic en una pieza y luego clic en el escenario para ponerla (<b>Mayús</b> para poner varias).</p></div></div>`;
 document.body.appendChild(ui);document.body.classList.add('edOn');
 $('edLevel').innerHTML=A.LEVELS.map((l,i)=>'<option value="'+i+'">'+esc((l.sub?l.sub+' · ':'')+l.name)+'</option>').join('');
 $('edLevel').addEventListener('change',e=>{openLevel(+e.target.value);e.target.blur();});
 $('edTest').onclick=()=>test(false);$('edTestHere').onclick=()=>{mouse.in=false;test(true);};
 $('edUndo').onclick=doUndo;$('edRedo').onclick=doRedo;$('edGrid').onclick=()=>setGrid(grid===1?10:grid===10?35:1);
 $('edMag').onclick=()=>{magnet=!magnet;syncBar();};$('edRoute').onclick=()=>{showRoute=!showRoute;syncBar();};$('edLabels').onclick=()=>{showLabels=!showLabels;syncBar();};
 $('edSave').onclick=save;$('edExport').onclick=exportJson;$('edImport').onclick=()=>$('edFile').click();
 $('edFile').onchange=e=>{const f=e.target.files[0];if(f)importFile(f);e.target.value='';};
 $('edDiscard').onclick=discard;$('edHelpBtn').onclick=()=>$('edHelp').classList.toggle('on');$('edHelp').onclick=()=>$('edHelp').classList.remove('on');
 $('edExit').onclick=()=>{if(cur!==base[L().sub]&&!confirm('Hay cambios sin guardar en archivo (el borrador queda en el navegador). ¿Salir al juego?'))return;location.hash='';location.reload();};
 $('edBackBtn').onclick=()=>back();
 $('edFind').addEventListener('input',renderPalette);
 $('edPalList').addEventListener('click',e=>{const b=e.target.closest('button[data-t]');if(!b)return;const T=TPL[+b.dataset.t];placing=placing&&placing.k===T.k&&placing.name===T.name?null:T;sel=placing?null:sel;renderPalette();renderProps();
  if(placing)toast('Haz clic en el escenario para poner «'+T.name+'» (Mayús+clic para poner varias · Esc cancela)');});
 $('edProps').addEventListener('change',e=>{if(e.target.dataset.p)onField(e.target);});
 $('edProps').addEventListener('click',e=>{const a=e.target.closest('button[data-a]');if(!a)return;const k=a.dataset.a;
  if(k==='dup')dup();else if(k==='del')del();else if(k==='back')order(-1);else if(k==='front')order(1);else if(k==='focus'&&sel){const r=KIND[sel.k].get(selObj());A.cam.x=r.x+r.w/2;A.cam.y=r.y+r.h/2;}});
 syncBar();
 const fit=()=>document.body.style.setProperty('--edTop',($('edBar').getBoundingClientRect().bottom+6)+'px');addEventListener('resize',fit);fit();setTimeout(fit,300);}

/* ---------- arranque ---------- */
window.RR_NIVELES_ORIG=Object.assign({},window.RR_NIVELES||{});
A.register(ED);build();openLevel(A.levelIdx||0);
toast('Editor de escenarios · H para ver los atajos · los cambios se guardan como borrador hasta que pulses Guardar',4200);
// pruebas automáticas
window.RREditor={get sel(){return sel;},select:(k,i)=>{sel=k?{k,i}:null;renderProps();},items,commit,undo:doUndo,redo:doRedo,snap,fileText,test,back,openLevel,KINDS,
 place:(ti,x,y)=>{placing=templates()[ti];place(x,y,false);},templates};
})();
