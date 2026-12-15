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
const g11=L=>L.g11,g12=L=>L.g12||{},g13=L=>L.g13||{},g14=L=>L.g14||{};
// alto propio de una pieza que se estira libre: solo se guarda si deja de ser el proporcional
const altoLibre=(prev,w,h,a)=>prev||Math.abs(h-w*a)>1.5?r0(h):0;
const SOLIDO=[[0,'no (se atraviesa)'],[1,'sí: bloque entero'],[2,'sí: solo se pisa arriba']];
const QUIETA=[[0,'no (se anima)'],[1,'sí: queda quieta (primer cuadro)']];
const KINDS=[
 {id:'plats',name:'Plataforma',color:'#ffd24a',list:L=>L.plats,get:rectGet,set:rectSet},
 {id:'ladders',name:'Escalera',color:'#7fe0ff',list:L=>L.ladders,get:rectGet,set:rectSet},
 {id:'gates',name:'Puerta',color:'#ff8a5a',list:L=>L.gates,get:rectGet,set:rectSet},
 {id:'fragile',name:'Frágil',color:'#ff6a8a',list:L=>L.fragile,get:rectGet,set:rectSet},
 {id:'movers',name:'Plataforma móvil',color:'#b98cff',list:L=>L.movers,get:rectGet,set:rectSet,extra:{quieto:false}},
 {id:'boxes',name:'Caja empujable',color:'#ffb347',list:L=>L.boxes,
  get:o=>{const w=o.w||56,h=o.h||48;return{x:o.x-w/2,y:o.y-h,w,h};},set:(o,r)=>{o.w=r.w;o.h=r.h;o.x=r0(r.x+r.w/2);o.y=r0(r.y+r.h);},extra:{quieto:false}},
 {id:'cps',name:'Nido',color:'#9cff8a',list:L=>L.cps,get:o=>{const w=o.w||80;return{x:o.x-w/2,y:o.y-30,w,h:30};},set:(o,r)=>{o.w=r.w;o.x=r0(r.x+r.w/2);o.y=r0(r.y+30);},fixH:true},
 {id:'goal',name:'Meta',color:'#9cff8a',one:true,list:L=>L.goal?[L.goal]:[],...pt(100,130,130)},
 {id:'corn',name:'Maíz',color:'#ffe08a',list:L=>L.corn,...pt(30,30)},
 {id:'fauna',name:'Animal',color:'#ff9ad0',list:L=>L.fauna,
  get:o=>{const F=A.FAUNA[o.kind]||{w:50,h:50};return o.top?{x:o.x-39,y:o.y-40,w:78,h:40}:F.hang?{x:o.x-F.w/2,y:o.y,w:F.w,h:F.h}:{x:o.x-F.w/2,y:o.y-F.h,w:F.w,h:F.h};},
  set(o,r){const b=this.get(o);o.x=r0(o.x+r.x-b.x);o.y=r0(o.y+r.y-b.y);},fixed:true,extra:{quieto:false}},
 {id:'signs',name:'Cartel',color:'#e6c79a',list:L=>L.signs,
  get:o=>{const w=Math.max(...o.t.map(l=>l.length))*8.6+34,h=o.t.length*22+18;return{x:o.x-w/2,y:o.y-h/2,w,h};},
  set(o,r){const b=this.get(o);o.x=r0(r.x+b.w/2);o.y=r0(r.y+b.h/2);},fixed:true},
 {id:'route',name:'Punto de ruta',color:'#5ad1ff',list:L=>L.route||[],...pt(18,18),onlyRoute:true},
 {id:'wet',name:'Zona mojada',color:'#5aa8ff',list:L=>L.wet||[],get:o=>({x:o.x,y:-16,w:o.x1-o.x,h:16}),set:(o,r)=>{o.x=r0(r.x);o.x1=r0(r.x+r.w);},fixH:true},
 {id:'bales',name:'Paca colgante',color:'#e2c46a',list:L=>L.bales,get:o=>({x:o.px-100,y:o.py+o.len-33,w:200,h:66}),set:(o,r)=>{o.px=r0(r.x+100);o.py=r0(r.y+33-o.len);},fixed:true},
 // piezas propias del 1.1 (L.g11)
 {id:'cage',put:(L,o)=>{L.g11.cage=o;},name:'Jaula',color:'#ffd24a',g11:1,one:true,list:L=>g11(L).cage?[g11(L).cage]:[],get:rectGet,set:rectSet},
 // la linterna se mueve junto con su ventana
 {id:'wins',name:'Ventana (linterna)',color:'#7fe0ff',g11:1,list:L=>g11(L).wins||[],get:rectGet,
  set(o,r){const dx=r0(r.x)-o.x,dy=r0(r.y)-o.y;rectSet(o,r);if(o.lamp){o.lamp.x+=dx;o.lamp.y+=dy;}}},
 {id:'pits',name:'Hueco con heno',color:'#ff6a5a',g11:1,list:L=>g11(L).pits||[],get:o=>({x:o.x,y:0,w:o.w,h:40}),set:(o,r)=>{o.x=r0(r.x);o.w=r0(r.w);},fixH:true},
 {id:'loose',name:'Tablón flojo',color:'#ff9a3a',g11:1,list:L=>g11(L).loose,get:rectGet,set:rectSet},
 {id:'covers',name:'Escondite (linterna)',color:'#8aff9a',g11:1,list:L=>g11(L).covers,get:rectGet,set:rectSet},
 {id:'pulls',name:'Plataforma a tirones',color:'#b98cff',g11:1,list:L=>g11(L).pulls||[],get:o=>({x:o.x,y:o.y0,w:o.w,h:18}),
  set(o,r){const dx=r0(r.x)-o.x,dy=r0(r.y)-o.y0;o.x+=dx;o.y0+=dy;o.y1+=dy;o.top+=dy;o.w=r0(r.w);if(o.bar){o.bar[0]+=dx;o.bar[1]+=dx;o.bar[2]+=dy;}},fixH:true},
 {id:'cwA',name:'Contrapeso A',color:'#b98cff',g11:1,one:true,list:L=>g11(L).cw?[g11(L).cw.A]:[],get:o=>({x:o.x,y:o.y0,w:o.w,h:18}),
  set(o,r){const dy=r0(r.y)-o.y0;o.x=r0(r.x);o.w=r0(r.w);o.y0+=dy;o.y1+=dy;},fixH:true},
 {id:'cwB',name:'Contrapeso B',color:'#b98cff',g11:1,one:true,list:L=>g11(L).cw?[g11(L).cw.B]:[],get:o=>({x:o.x,y:o.y0,w:o.w,h:18}),
  set(o,r){const dy=r0(r.y)-o.y0;o.x=r0(r.x);o.w=r0(r.w);o.y0+=dy;o.y1+=dy;},fixH:true},
 {id:'hooks',name:'Gancho de heno',color:'#e2c46a',g11:1,list:L=>g11(L).hooks||[],get:o=>({x:o.x,y:o.y0,w:o.w,h:o.h}),
  set(o,r){const dy=r0(r.y)-o.y0;o.x=r0(r.x);o.w=r0(r.w);o.h=r0(r.h);o.y0+=dy;o.y1+=dy;}},
 {id:'seesaws',name:'Balancín',color:'#ffb347',g11:1,list:L=>g11(L).seesaws||[],get:o=>({x:o.x,y:o.y,w:o.w,h:12}),set:(o,r)=>{o.x=r0(r.x);o.y=r0(r.y);o.w=r0(r.w);},fixH:true},
 {id:'hens',name:'Clueca (huevos rodando)',color:'#fff3c4',g11:1,list:L=>g11(L).hens||[],get:o=>({x:o.x-40,y:o.y-46,w:80,h:46}),
  set(o,r){const dx=r0(r.x+40)-o.x;o.x+=dx;o.x1+=dx;o.y=r0(r.y+46);},fixed:true},
 {id:'cat',put:(L,o)=>{L.g11.cat=o;},name:'Recorrido de Shyru',color:'#ff9ad0',g11:1,one:true,list:L=>g11(L).cat?[g11(L).cat]:[],get:o=>({x:o.x0,y:o.y-34,w:o.x1-o.x0,h:34}),
  set(o,r){const dy=r0(r.y+34)-o.y;o.x0=r0(r.x);o.x1=r0(r.x+r.w);o.y+=dy;o.cy+=dy;},fixH:true},
 {id:'rake',put:(L,o)=>{L.g11.rake=o;},name:'Rastrillo',color:'#e6c79a',g11:1,one:true,list:L=>g11(L).rake?[g11(L).rake]:[],get:o=>({x:o.x,y:-50,w:o.w,h:50}),set:(o,r)=>{o.x=r0(r.x);o.w=r0(r.w);},fixH:true},
 {id:'lever',put:(L,o)=>{L.g11.lever=o;},name:'Palanca (contraventanas)',color:'#ffb347',g11:1,one:true,list:L=>g11(L).lever?[g11(L).lever]:[],...pt(40,40,30)},
 {id:'exitLever',put:(L,o)=>{L.g11.exitLever=o;},name:'Palanca de salida',color:'#ffd24a',g11:1,one:true,list:L=>g11(L).exitLever?[g11(L).exitLever]:[],...pt(40,40,30)},
 {id:'sacks',name:'Saco péndulo',color:'#e6c79a',g11:1,list:L=>g11(L).sacks||[],get:o=>({x:o.px-32,y:o.py+o.len-64,w:64,h:64}),
  set:(o,r)=>{o.px=r0(r.x+32);o.py=r0(r.y+64-o.len);},fixed:true},
 {id:'lamp',name:'Linterna de Don Ramiro',color:'#ffe08a',g11:1,list:L=>(g11(L).wins||[]).map(w=>w.lamp).filter(Boolean),...pt(30,30)},
 // piezas propias del 1.2 (L.g12): montañas de heno, tobogán, horquillas, cuerdas, cepos, cubeta, gotera, rollos, contrapeso, lámpara y Don Ramiro
 {id:'montes',arr:'montes',name:'Montaña de heno',color:'#e2c46a',g12:1,list:L=>g12(L).montes||[],get:o=>({x:o.x,y:(o.y||0)-o.h,w:o.w,h:o.h}),set:(o,r)=>{o.x=r0(r.x);o.w=r0(r.w);o.h=r0((o.y||0)-r.y);}},
 {id:'slides',arr:'slides',name:'Tramo de tobogán',color:'#ffb347',g12:1,list:L=>g12(L).slides||[],get:o=>({x:Math.min(o.x0,o.x1),y:Math.min(o.y0,o.y1),w:Math.abs(o.x1-o.x0),h:Math.abs(o.y1-o.y0)}),
  set(o,r){const dx=r0(r.x)-Math.min(o.x0,o.x1),dy=r0(r.y)-Math.min(o.y0,o.y1);o.x0+=dx;o.x1+=dx;o.y0+=dy;o.y1+=dy;},fixed:true},
 {id:'forks',arr:'forks',name:'Horquilla escondida',color:'#cfd6dc',g12:1,list:L=>g12(L).forks||[],get:o=>({x:o.x-20,y:-60,w:40,h:40}),set:(o,r)=>{o.x=r0(r.x+20);},fixH:true},
 {id:'cuerdas',arr:'cuerdas',name:'Cuerda colgante',color:'#a07a40',g12:1,list:L=>g12(L).cuerdas||[],get:o=>({x:o.x-14,y:o.y,w:28,h:o.len}),set:(o,r)=>{o.x=r0(r.x+14);o.y=r0(r.y);o.len=r0(r.h);}},
 {id:'cepos',arr:'cepos',name:'Cepo',color:'#ff6a5a',g12:1,list:L=>g12(L).cepos||[],get:o=>({x:o.x-25,y:(o.y||0)-30,w:50,h:30}),set:(o,r)=>{o.x=r0(r.x+25);const y=r0(r.y+30);if(y||o.y)o.y=y;},fixH:true},
 {id:'cubeta',put:(L,o)=>{L.g12.cubeta=o;},name:'Cubeta en polea',color:'#b98cff',g12:1,one:true,list:L=>g12(L).cubeta?[g12(L).cubeta]:[],get:o=>({x:o.x,y:o.y1,w:o.w,h:o.y0-o.y1}),
  set(o,r){o.x=r0(r.x);o.w=r0(r.w);const d=r0(r.y)-o.y1;o.y1+=d;o.y0=r0(r.y+r.h);o.top+=d;}},
 {id:'foso',put:(L,o)=>{L.g12.foso=o;},name:'Foso de la paca',color:'#5aa8ff',g12:1,one:true,list:L=>g12(L).foso?[g12(L).foso]:[],get:o=>({x:o.x,y:0,w:o.w,h:o.y}),set:(o,r)=>{o.x=r0(r.x);o.w=r0(r.w);},fixH:true},
 {id:'gotera',put:(L,o)=>{L.g12.gotera=o;},name:'Gotera y charco',color:'#9fd8ff',g12:1,one:true,list:L=>g12(L).gotera?[g12(L).gotera]:[],get:o=>({x:o.x0,y:o.y,w:o.x1-o.x0,h:-o.y}),
  set(o,r){const dx=r0(r.x)-o.x0;o.x0+=dx;o.x1=r0(r.x+r.w);o.x+=dx;o.y=r0(r.y);},fixH:true},
 {id:'marcas',arr:'marcas',name:'Marca de destino',color:'#8cc8ff',g12:1,list:L=>g12(L).marcas||[],get:rectGet,set:rectSet},
 {id:'cwt12',name:'Contrapeso con traba (plataforma)',color:'#b98cff',g12:1,one:true,list:L=>g12(L).cwt?[g12(L).cwt.A]:[],get:o=>({x:o.x,y:o.y0,w:o.w,h:18}),
  set(o,r){const dy=r0(r.y)-o.y0;o.x=r0(r.x);o.w=r0(r.w);o.y0+=dy;o.y1+=dy;},fixH:true},
 {id:'cwt12b',name:'Contrapeso con traba (paca)',color:'#b98cff',g12:1,one:true,list:L=>g12(L).cwt?[g12(L).cwt.B]:[],get:o=>({x:o.x,y:o.y0,w:o.w,h:60}),
  set(o,r){const dy=r0(r.y)-o.y0;o.x=r0(r.x);o.w=r0(r.w);o.y0+=dy;o.y1+=dy;},fixH:true},
 {id:'lampara12',put:(L,o)=>{L.g12.lampara=o;},name:'Lámpara colgante',color:'#ffe08a',g12:1,one:true,list:L=>g12(L).lampara?[g12(L).lampara]:[],...pt(30,30)},
 {id:'ramiro',put:(L,o)=>{L.g12.ramiro=o;},name:'Recorrido de Don Ramiro',color:'#ff9a7a',g12:1,one:true,list:L=>g12(L).ramiro?[g12(L).ramiro]:[],get:o=>({x:o.x0,y:-180,w:o.x1-o.x0,h:180}),
  set:(o,r)=>{o.x0=r0(r.x);o.x1=r0(r.x+r.w);},fixH:true},
 {id:'sacos12',arr:'sacos',name:'Saco colgante (plataforma)',color:'#e6c79a',g12:1,list:L=>g12(L).sacos||[],get:o=>({x:o.px-32,y:o.py+o.len-40,w:64,h:40}),
  set:(o,r)=>{o.px=r0(r.x+32);o.py=r0(r.y+40-o.len);},fixed:true},
 {id:'rollos12',name:'Rollos del pajar (rampa)',color:'#e2c46a',g12:1,one:true,put:(L,o)=>{L.g12.rollos=o;},list:L=>g12(L).rollos?[g12(L).rollos]:[],
  get:o=>{const[a,b,c,d]=o.ramp;return{x:Math.min(a,c),y:Math.min(b,d),w:Math.abs(c-a)||10,h:Math.abs(d-b)||10};},
  set(o,r){const[a,b,c,d]=o.ramp,dx=r0(r.x)-Math.min(a,c),dy=r0(r.y)-Math.min(b,d);o.ramp=[a+dx,b+dy,c+dx,d+dy];},fixed:true},
 {id:'hoja12',name:'Hoja del portón',color:'#c08a4a',g12:1,one:true,list:L=>g12(L).hoja?[g12(L).hoja]:[],get:o=>({x:o.x-o.h*.42,y:o.y,w:o.h*.42,h:o.h}),
  set(o,r){o.x=r0(r.x+r.w);o.y=r0(r.y);o.h=r0(r.h);},keepAr:true,extra:{cerca:520,ancho:0}},
 // piezas propias del 1.3 (L.g13): tolvas, cintas, barriles, tronco, sierras, frascos, Clemencia, entrada y salida
 // la tolva y su chorro son dos piezas: la tolva (la caja de madera) se mueve con su chorro; el chorro se mueve aparte
 // (corrimiento cx,cy respecto de la boca), se ensancha (cw) y su borde de abajo dice dónde cae el grano (fin)
 {id:'tolvas13',arr:'tolvas',name:'Tolva de grano',color:'#e2c46a',g13:1,list:L=>g13(L).tolvas||[],
  get:o=>{const w=o.w||(o.chica?90:150),h=w*ar('tolva_compuerta');return{x:o.x-w/2,y:o.y-h+4,w,h};},
  set(o,r){const b=this.get(o);if(Math.abs(r.w-b.w)>.5)o.w=r0(r.w);const w=o.w||(o.chica?90:150),h=w*ar('tolva_compuerta');const dy=r0(r.y+h-4)-o.y;o.x=r0(r.x+r.w/2);o.y+=dy;if(o.fin!=null&&dy)o.fin+=dy;},
  keepAr:true,extra:{abierta:3,cerrada:2,chica:0,fase:0,empuja:0,w:0,fin:null,cx:0,cy:0,cw:0}},
 {id:'chorros13',name:'Chorro de grano (de una tolva)',color:'#ffd84a',g13:1,parte:'la tolva',list:L=>g13(L).tolvas||[],
  get:o=>{const q=A.chorro?A.chorro(o):{x:o.x,y:o.y,w:120},fin=A.chorroFin?A.chorroFin(o):q.y+200;return{x:q.x-q.w/2,y:q.y,w:q.w,h:Math.max(20,fin-q.y)};},
  set(o,r){const b=this.get(o);o.cx=r0(r.x+r.w/2-o.x);o.cy=r0(r.y-o.y);if(Math.abs(r.w-b.w)>.5)o.cw=r0(r.w);
   if(Math.abs(r.h-b.h)>.5||o.fin!=null)o.fin=r0(r.y+r.h);if(!o.cx)delete o.cx;if(!o.cy)delete o.cy;},
  campos:['cx','cy','cw','fin'],extra:{cx:0,cy:0,cw:0,fin:null}},
 {id:'cintas13',arr:'cintas',name:'Cinta transportadora',color:'#b98cff',g13:1,list:L=>g13(L).cintas||[],get:o=>({x:o.x,y:o.y,w:o.w,h:16}),set:(o,r)=>{o.x=r0(r.x);o.y=r0(r.y);o.w=r0(r.w);},fixH:true,extra:{v:-80,quieto:false}},
 {id:'barriles13',arr:'barriles',name:'Lanzador de barriles',color:'#c08a4a',g13:1,list:L=>g13(L).barriles||[],...pt(60,50,50),extra:{period:4,dir:1,r:22,lento:0,quieto:false}},
 {id:'troncos13',arr:'troncos',name:'Tronco colgante',color:'#a07a40',g13:1,list:L=>g13(L).troncos||[],get:o=>{const w=o.w||46;return{x:o.px-w/2,y:o.py,w,h:o.len+(o.largo||160)};},
  set(o,r){const w=o.w||46;o.px=r0(r.x+w/2);o.py=r0(r.y);o.len=Math.max(60,r0(r.h-(o.largo||160)));},fixW:true,extra:{amp:.6,period:2.5,largo:160,quieto:false}},
 {id:'sierras13',arr:'sierras',name:'Sierra',color:'#ff6a5a',g13:1,list:L=>g13(L).sierras||[],
  get:o=>{const r=o.r||24;if(o.k==='vertical'||o.k==='techo')return{x:o.x-r,y:o.y0-r,w:2*r,h:o.y1-o.y0+2*r};if(o.k==='riel'||o.k==='ranura')return{x:o.x0-r,y:o.y-r,w:o.x1-o.x0+2*r,h:2*r};const w=o.w||100;return{x:o.x-w/2,y:(o.y||0)-50,w,h:50};},
  set(o,r){const R=o.r||24;if(o.k==='vertical'||o.k==='techo'){o.x=r0(r.x+R);o.y0=r0(r.y+R);o.y1=Math.max(o.y0+20,r0(r.y+r.h-R));}
   else if(o.k==='riel'||o.k==='ranura'){o.x0=r0(r.x+R);o.x1=Math.max(o.x0+20,r0(r.x+r.w-R));o.y=r0(r.y+R);}else{o.w=r0(r.w);o.x=r0(r.x+r.w/2);o.y=r0(r.y+50);}},extra:{period:2,quieto:false}},
 {id:'frascos13',arr:'frascos',name:'Frasco',color:'#9fd8ff',g13:1,list:L=>g13(L).frascos||[],
  get:o=>{const w=o.w||28,h=o.h||w*ar(o.art||'frasco13');return{x:o.x-w/2,y:o.y-h,w,h};},
  set:(o,r)=>{const hh=altoLibre(o.h,r.w,r.h,ar(o.art||'frasco13'));o.w=r0(r.w);if(hh)o.h=hh;else delete o.h;o.x=r0(r.x+r.w/2);o.y=r0(r.y+r.h);},freeAr:true,extra:{solido:0,quieto:false},fopts:{solido:SOLIDO}},
 {id:'clemencia',put:(L,o)=>{L.g13.clemencia=o;},name:'Recorrido de Clemencia',color:'#ff9a7a',g13:1,one:true,list:L=>g13(L).clemencia?[g13(L).clemencia]:[],
  get:o=>({x:o.x0,y:-120,w:o.x1-o.x0,h:120}),set:(o,r)=>{o.x0=r0(r.x);o.x1=r0(r.x+r.w);},fixH:true,extra:{cada:3,alto:-330}},
 {id:'entrada13',put:(L,o)=>{L.g13.entrada=o;},name:'Entrada de las aves',color:'#9cff8a',g13:1,one:true,list:L=>g13(L).entrada?[g13(L).entrada]:[],
  get:o=>({x:o.x-30,y:-100,w:60,h:100}),set:(o,r)=>{o.x=r0(r.x+30);},fixed:true},
 {id:'salida13',put:(L,o)=>{L.g13.salida=o;},name:'Escotilla de salida',color:'#9cff8a',g13:1,one:true,list:L=>g13(L).salida?[g13(L).salida]:[],
  get:o=>({x:o.x-40,y:o.y,w:80,h:40}),set:(o,r)=>{o.x=r0(r.x+40);o.y=r0(r.y);},fixed:true},
 // piezas propias del 1.4 (L.g14): tablón flexible, clavos, pirámide de barriles, peldaños rotos, granjeros de abajo y luz de salida
 {id:'tablones14',arr:'tablones',name:'Tablón flexible',color:'#e2a35a',g14:1,list:L=>g14(L).tablones||[],get:o=>({x:o.x,y:o.y,w:o.w,h:16}),set:(o,r)=>{o.x=r0(r.x);o.y=r0(r.y);o.w=r0(r.w);},fixH:true},
 {id:'clavos14',arr:'clavos',name:'Clavos oxidados',color:'#ff8a5a',g14:1,list:L=>g14(L).clavos||[],get:o=>({x:o.x,y:o.y-26,w:o.w,h:26}),set:(o,r)=>{o.x=r0(r.x);o.y=r0(r.y+26);o.w=r0(r.w);},fixH:true},
 {id:'piramides14',arr:'piramides',name:'Pirámide de barriles (2+1)',color:'#c08a4a',g14:1,list:L=>g14(L).piramides||[],get:o=>({x:o.x-56,y:o.y-112,w:112,h:112}),set:(o,r)=>{o.x=r0(r.x+56);o.y=r0(r.y+112);},fixed:true,extra:{dir:1,vuelve:6}},
 {id:'peldanos14',arr:'peldanos',name:'Peldaño roto',color:'#a07a40',g14:1,list:L=>g14(L).peldanos||[],get:o=>{const w=o.w||54;return{x:o.x-w/2,y:o.y-w*.37,w,h:w*.74};},set:(o,r)=>{o.w=r0(r.w);o.x=r0(r.x+r.w/2);o.y=r0(r.y+r.h/2);},keepAr:true},
 {id:'granjeros14',put:(L,o)=>{L.g14.granjeros=o;},name:'Granjeros de abajo (linterna)',color:'#ffcf3f',g14:1,one:true,list:L=>g14(L).granjeros?[g14(L).granjeros]:[],
  get:o=>({x:o.x0,y:-120,w:o.x1-o.x0,h:120}),set:(o,r)=>{o.x0=r0(r.x);o.x1=r0(r.x+r.w);},fixH:true,extra:{cada:4}},
 {id:'luz14',put:(L,o)=>{L.g14.luz=o;},name:'Luz de la salida',color:'#9fd8ff',g14:1,one:true,list:L=>g14(L).luz?[g14(L).luz]:[],
  get:o=>{const r=o.r||320;return{x:o.x-r/4,y:o.y-r/4,w:r/2,h:r/2};},set:(o,r)=>{o.r=r0(r.w*2);o.x=r0(r.x+r.w/2);o.y=r0(r.y+r.h/2);},keepAr:true},
 {id:'vacio14',put:(L,o)=>{L.g14.vacio=o.y;},name:'Línea del vacío',color:'#ff5a5a',g14:1,one:true,list:L=>g14(L).vacio!=null?[{y:g14(L).vacio}]:[],
  get:o=>({x:(L().x0||0),y:o.y,w:(L().x1||4000)-(L().x0||0),h:6}),set:(o,r)=>{o.y=r0(r.y);L().g14.vacio=o.y;},fixH:true,fixW:true},
 // personajes u objetos con movimiento: cualquier animación (o imagen) del proyecto, con su recorrido, su efecto al tocar y colisión
 {id:'actores',arr:'actores',top:1,name:'Personaje con movimiento',color:'#ff7ad9',list:L=>L.actores||[],
  get:o=>{const w=o.w||60,h=o.h||w*ar(o.k);return{x:o.x-w/2,y:o.y-h,w,h};},
  set:(o,r)=>{const hh=altoLibre(o.h,r.w,r.h,ar(o.k));o.w=r0(r.w);o.h=hh;o.x=r0(r.x+r.w/2);o.y=r0(r.y+r.h);},freeAr:true,
  extra:{kq:'',mov:'patrulla',dist:240,vel:70,pausa:.6,salto:60,paso:90,fase:0,toca:'nada',solido:0,espejo:false,a:1,brillo:0,fps:8},
  fopts:{k:'sprite',kq:'sprite',mov:[['quieto','quieto (solo se anima)'],['patrulla','patrulla: va y viene a lo ancho'],['saltos','a saltos: va y viene saltando'],['vaiven','vaivén suave'],['vertical','sube y baja'],['circulo','en círculo']],
   toca:[['nada','nada (de ambiente)'],['empuja','empuja a las aves'],['dana','las daña y las marea']],solido:SOLIDO}},
 {id:'nest5',name:'Pila del nido 5',color:'#9cff8a',g11:1,one:true,list:L=>g11(L).nest5?[g11(L).nest5]:[],get:o=>({x:o.x,y:o.y-20,w:o.w,h:20}),set:(o,r)=>{o.x=r0(r.x);o.w=r0(r.w);o.y=r0(r.y+20);},fixH:true},
 {id:'perches',name:'Cuerdas de percha',color:'#7fe0ff',g11:1,list:L=>g11(L).perches||[],get:o=>({x:o.x,y:o.y,w:o.w,h:12}),
  set(o,r){const dy=r0(r.y)-o.y;o.x=r0(r.x);o.w=r0(r.w);o.y+=dy;if(o.top>-890)o.top+=dy;},fixH:true},
 {id:'items',name:'Objeto dorado',color:'#ffd24a',g11:1,list:L=>g11(L).items,...pt(32,36)},
 {id:'lamps',name:'Lámpara',color:'#ffe08a',g11:1,list:L=>g11(L).lamps,
  get:o=>{const t=o[2]==='t',w=o[4]||(t?64:40);return{x:o[0]-w/2,y:o[1],w,h:w*ar(t?'lampara_techo':'lampara_pared')};},
  set:(o,r)=>{const t=o[2]==='t';if(Math.abs(r.w-(o[4]||(t?64:40)))>.5)o[4]=r0(r.w);o[0]=r0(r.x+r.w/2);o[1]=r0(r.y);},keepAr:true,
  tuple:['x (centro)','y','tipo','radio de luz (0 = sin luz)','ancho'],tdef:[0,0,'p',null,null],topts:{2:[['t','farol de techo'],['p','lámpara de pared']]}},
 {id:'amb',name:'Animal de ambiente',color:'#ff9ad0',g11:1,list:L=>g11(L).amb||(g11(L).amb=[]),
  get:o=>{const w=o[3],h=o[5]||w*ar(o[0]);return{x:o[1]-w/2,y:o[2]-h,w,h};},
  set:(o,r)=>{const hh=altoLibre(o[5],r.w,r.h,ar(o[0]));o[3]=r0(r.w);o[1]=r0(r.x+r.w/2);o[2]=r0(r.y+r.h);if(hh||o[5]){while(o.length<5)o.push('');o[5]=hh;}},freeAr:true,
  tuple:['clave','x (centro)','y (base)','ancho','capa','alto (0 = proporcional)','choca (colisión)','quieta (sin animación)','espejo (1 = sí)','opacidad (0–1)','brillo (1 = suma luz)'],tdef:['',0,0,40,'',0,0,0,0,1,0],topts:{4:'capa',6:SOLIDO,7:QUIETA},capaIdx:4},
 {id:'deco',name:'Decoración',color:'#c9e6a0',list:L=>L.g11?(g11(L).deco||(g11(L).deco=[])):(L.deco||(L.deco=[])),
  get:o=>({x:o[1],y:o[2],w:o[3],h:o[8]||o[3]*ar(o[0])}),
  set:(o,r)=>{const hh=altoLibre(o[8],r.w,r.h,ar(o[0]));o[1]=r0(r.x);o[2]=r0(r.y);o[3]=r0(r.w);if(hh||o[8]){while(o.length<8)o.push(KIND.deco.tdef[o.length]);o[8]=hh;}},freeAr:true,
  tuple:['clave','x','y','ancho','espejo (1 = sí)','capa','opacidad (0–1)','brillo (1 = suma luz)','alto (0 = proporcional)','choca (colisión)','quieta (sin animación)'],tdef:['',0,0,40,0,'',1,0,0,0,0],
  topts:{5:'capa',9:SOLIDO,10:QUIETA},capaIdx:5},
 // escenografía que antes estaba fija en el código
 {id:'webs',name:'Telaraña',color:'#d8d8ff',g11:1,list:L=>g11(L).webs||(g11(L).webs=[]),
  get:o=>({x:o[0],y:o[1],w:o[2],h:o[2]*ar('telarana_a')}),set:(o,r)=>{o[0]=r0(r.x);o[1]=r0(r.y);o[2]=r0(r.w);},keepAr:true,tuple:['x','y','ancho','espejo (1 = sí)'],tdef:[0,0,80,0]},
 {id:'bars',name:'Travesaño de polea',color:'#c08a4a',g11:1,one:true,list:L=>(g11(L).pulls||[]).map(p=>p.bar).concat([g11(L).cw&&g11(L).cw.bar]).filter(Boolean),
  get:b=>({x:b[0],y:b[2]-13,w:b[1]-b[0],h:26}),set:(b,r)=>{b[0]=r0(r.x);b[1]=r0(r.x+r.w);b[2]=r0(r.y+13);},fixH:true,tuple:['x inicio','x fin','y (centro)']},
 // capas de fondo repetidas con paralaje (pared, estructura de vigas con soportes…): se eligen en el panel Capas
 {id:'fondo',name:'Capa de fondo',color:'#9ad0ff',g11:1,bg:true,list:L=>g11(L).fondo||(g11(L).fondo=[]),
  get:o=>({x:A.L.x0+(o.x||0),y:o.y,w:A.L.x1-A.L.x0,h:o.h}),set:(o,r)=>{o.x=r0(r.x-A.L.x0);o.y=r0(r.y);o.h=r0(r.h);},fixW:true,extra:{x:0,alfa:1,oculto:false}},
];
// cualquier pieza puede ir en otra capa (fondo · normal · sobre · frente · tope). No llevan capa propia las que se
// dibujan junto con otra (lado B de los contrapesos, linterna de la ventana, travesaños), la ruta ni las capas de fondo
const SIN_CAPA=new Set(['chorros13','route','cwB','cwt12b','lamp','bars','nest5','covers','fondo']);
for(const K of KINDS){if(SIN_CAPA.has(K.id)||K.capaIdx!==undefined)continue;
 if(K.tuple){if(K.id==='webs'){K.tuple=[...K.tuple,'capa'];K.tdef=[...K.tdef,''];K.topts={...(K.topts||{}),4:'capa'};K.capaIdx=4;}
  else if(K.id==='lamps'){K.tuple=[...K.tuple,'capa'];K.tdef=[...K.tdef,''];K.topts={...(K.topts||{}),5:'capa'};K.capaIdx=5;}continue;}
 K.extra={...(K.extra||{}),capa:''};}
const KIND=Object.fromEntries(KINDS.map(k=>[k.id,k]));
const fija=K=>K.one||K.parte; // piezas que no se borran ni duplican solas (únicas, o parte de otra)
const kindsFor0=L=>KINDS.filter(k=>(!k.g11||L.g11)&&(!k.g12||L.g12||L.g11)&&(!k.g13||L.g13||L.g11));
/* ---------- piezas detectadas solas ----------
   Todo lo que un nivel trae con posición (x/y, x0/x1, px/py) y que no tiene un tipo propio arriba se vuelve editable:
   mecánicas del 1.5 (g15), las del 2.1/2.2, la salida del perseguidor y las de cualquier nivel futuro. Se pueden
   mover, estirar (si tienen ancho o alto), duplicar, borrar y cambiar todos sus valores en el panel. */
const isN=v=>typeof v==='number'&&isFinite(v);
const conPos=o=>o&&typeof o==='object'&&!Array.isArray(o)&&(isN(o.x)||isN(o.px)||(isN(o.x0)&&isN(o.x1)));
const AUTO_NOMBRES={spawnC:'Salida del perseguidor',chorros:'Chorro de agua',rafagas:'Ráfaga de viento',tragaluz:'Tragaluz (salida)',ramiro:'Don Ramiro',
 deco:'Adorno',calf:'Ternero',milk:'Leche',fondo22:'Fondo',charcos:'Charco',granjeros:'Granjeros',piramides:'Pirámide de barriles'};
const AUTO_SKIP=new Set([...SKIP,'assets','perseguidor','route']);
function autoRect(o){const b={};
 if(isN(o.x0)&&isN(o.x1)){b.x=Math.min(o.x0,o.x1);b.w=Math.abs(o.x1-o.x0)||20;}
 else if(isN(o.px)){b.w=o.w||40;b.x=o.px-b.w/2;}else{b.w=o.w||(isN(o.r)?o.r*2:40);b.x=o.w||isN(o.r)?o.x-(isN(o.r)&&!o.w?o.r:0):o.x-20;}
 if(isN(o.y0)&&isN(o.y1)){b.y=Math.min(o.y0,o.y1);b.h=Math.abs(o.y1-o.y0)||20;}
 else if(isN(o.py)){b.y=o.py;b.h=o.len||o.h||60;}
 else if(isN(o.y)){b.h=o.h||(isN(o.r)?o.r*2:o.w?24:40);b.y=o.h||o.w?o.y:o.y-b.h;}else{b.y=-40;b.h=40;}
 return b;}
function autoSet(o,r){const b=autoRect(o),dx=r0(r.x-b.x),dy=r0(r.y-b.y);
 for(const k of['x','x0','x1','px'])if(isN(o[k]))o[k]+=dx;for(const k of['y','y0','y1','py'])if(isN(o[k]))o[k]+=dy;
 if(Math.abs(r.w-b.w)>.5){if(isN(o.w))o.w=r0(r.w);else if(isN(o.x0)&&isN(o.x1)){if(o.x1>=o.x0)o.x1=o.x0+r0(r.w);else o.x0=o.x1+r0(r.w);}}
 if(Math.abs(r.h-b.h)>.5){if(isN(o.h))o.h=r0(r.h);else if(isN(o.len)&&isN(o.py))o.len=r0(r.h);else if(isN(o.y0)&&isN(o.y1)){if(o.y1>=o.y0)o.y1=o.y0+r0(r.h);else o.y0=o.y1+r0(r.h);}}}
const autoFija=o=>!(isN(o.w)||isN(o.h)||(isN(o.x0)&&isN(o.x1))||(isN(o.y0)&&isN(o.y1))||isN(o.len));
let autoCache={L:null,n:'',ks:[]};
function autoKinds(Lv){const tapadas=new Set();
 for(const K of kindsFor0(Lv))for(const o of K.list(Lv))if(o&&typeof o==='object')tapadas.add(o);
 const out=[],fuentes=[['',Lv]];for(const k of Object.keys(Lv))if(/^g\d+$/.test(k)&&Lv[k]&&typeof Lv[k]==='object')fuentes.push([k+'.',Lv[k]]);
 const nom=(k,path)=>(AUTO_NOMBRES[k]||k.replace(/_/g,' '))+(path?' ('+path.replace(/\.$/,'')+')':'');
 const hacer=(id,name,get1,put)=>{const K={id,name,color:'#7fd8c8',auto:1,list:get1,get:autoRect,set:autoSet};
  if(put){K.one=true;K.put=put;}out.push(K);return K;};
 for(const[pre,G]of fuentes)for(const k of Object.keys(G)){if(AUTO_SKIP.has(k))continue;const v=G[k];
  if(Array.isArray(v)){
   if(v.length&&v.every(conPos)&&!v.some(o=>tapadas.has(o)))hacer('auto:'+pre+k,nom(k,pre),()=>G[k]||[]);
   // listas dentro de cada pieza (p. ej. los adornos de una plataforma del 2.2)
   v.forEach((o,i)=>{if(!o||typeof o!=='object'||Array.isArray(o))return;for(const q of Object.keys(o)){const w=o[q];
    if(Array.isArray(w)&&w.length&&w.every(conPos)&&!w.some(x=>tapadas.has(x)))hacer('auto:'+pre+k+'.'+i+'.'+q,nom(q)+' de '+(pre+k)+' '+(i+1),()=>(G[k][i]||{})[q]||[]);}});}
  else if(conPos(v)&&!tapadas.has(v))hacer('auto:'+pre+k,nom(k,pre),()=>G[k]?[G[k]]:[],(L0,o)=>{G[k]=o;});}
 for(const K of out){K.fixed=false;const l=K.list(Lv);if(l.length&&l.every(autoFija))K.fixed=true;KIND[K.id]=K;}
 return out;}
const kindsFor=Lv=>{const a=kindsFor0(Lv);let n='';try{n=cur;}catch(e){}
 if(autoCache.L!==Lv||autoCache.n!==n){autoCache={L:Lv,n,ks:autoKinds(Lv)};}return a.concat(autoCache.ks);};

/* ---------- estado ---------- */
const ED={testing:false};
let sel=null,hover=null,drag=null,placing=null,grid=10,magnet=true,showRoute=false,showLabels=true;
let undo=[],redo=[],cur='',base={},mouse={x:0,y:0,sx:0,sy:0,in:false},camSave=null,saveHandles={};
const held={};
// panel de capas: tipos ocultos (sin contorno, no se pueden tocar) y bloqueados (se ven pero no se seleccionan en el lienzo)
const hid={},lock={},open={};
try{Object.assign(hid,JSON.parse(localStorage.getItem('rrr-editor-hid')||'{}'));Object.assign(lock,JSON.parse(localStorage.getItem('rrr-editor-lock')||'{}'));}catch(e){}
const saveVis=()=>{try{localStorage.setItem('rrr-editor-hid',JSON.stringify(hid));localStorage.setItem('rrr-editor-lock',JSON.stringify(lock));}catch(e){}};
// selección múltiple (Mayús+clic, Mayús+arrastrar en vacío, Ctrl+A); sel es la pieza principal (la del panel)
let multi=[];
const same=(a,b)=>a&&b&&a.k===b.k&&a.i===b.i;
const selList=()=>multi.length?multi:(sel?[sel]:[]);
const isSel=it=>selList().some(s=>same(s,it));

/* ---------- datos del nivel ---------- */
const L=()=>A.L;
function data(Lv){const o={};for(const k of Object.keys(Lv))if(!SKIP.has(k)&&Lv[k]!==undefined)o[k]=Lv[k];return o;}
const snap=()=>JSON.stringify(data(L()));
function apply(s){autoCache.L=null;const Lv=L();for(const k of Object.keys(Lv))if(!SKIP.has(k))delete Lv[k];Object.assign(Lv,JSON.parse(s));if(Lv.g11&&A.g11Defaults)A.g11Defaults(Lv.g11);A.refresh();}
const draftKey=()=>'rrr-editor-'+(L().sub||A.levelIdx);
function commit(){const s=snap();if(s===cur)return;undo.push(cur);if(undo.length>200)undo.shift();redo.length=0;cur=s;A.refresh();saveDraft();renderProps();renderLayers();}
// el borrador guarda también la huella del archivo del que salió: si el archivo cambia (otra versión del nivel), no se aplica sin preguntar
const huella=t=>{let h=0;for(let i=0;i<t.length;i++)h=(h*31+t.charCodeAt(i))|0;return String(h);};
function saveDraft(){try{if(cur===base[L().sub]){localStorage.removeItem(draftKey());localStorage.removeItem(draftKey()+'-base');}else{localStorage.setItem(draftKey(),cur);localStorage.setItem(draftKey()+'-base',huella(base[L().sub]));}}catch(e){}markDirty();}
function markDirty(){const d=cur!==base[L().sub];$('edDirty').textContent=d?'● cambios sin guardar en archivo (borrador guardado en el navegador)':'✓ igual al archivo';$('edDirty').className=d?'dirty':'';}
function doUndo(){if(!undo.length)return toast('No hay nada que deshacer');redo.push(cur);cur=undo.pop();apply(cur);fixSel();saveDraft();renderProps();renderLayers();}
function doRedo(){if(!redo.length)return toast('No hay nada que rehacer');undo.push(cur);cur=redo.pop();apply(cur);fixSel();saveDraft();renderProps();renderLayers();}
function fixSel(){if(sel&&!KIND[sel.k].list(L())[sel.i])sel=null;multi=multi.filter(s=>KIND[s.k].list(L())[s.i]);if(multi.length<2)multi=[];}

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
 cur=snap();undo=[];redo=[];sel=null;multi=[];placing=null;
 let d=null;try{d=localStorage.getItem(draftKey());}catch(e){}
 if(d&&d!==cur){let hb=null;try{hb=localStorage.getItem(draftKey()+'-base');}catch(e){}
  const viejo=hb!==huella(base[sub]);
  if(viejo&&!confirm('Hay un borrador sin guardar de '+sub+' hecho sobre una versión ANTERIOR del archivo (puede traer piezas que ya no existen).\n\nAceptar: recuperarlo igual · Cancelar: abrir el archivo actual (el borrador viejo se guarda aparte por si acaso)')){
   try{localStorage.setItem(draftKey()+'-viejo',d);localStorage.removeItem(draftKey());localStorage.removeItem(draftKey()+'-base');}catch(e){}toast('Se abrió el archivo actual de '+sub+'.',4000);}
  else{try{apply(d);cur=d;toast('Se recuperó tu borrador sin guardar de '+sub+'. «Descartar borrador» vuelve al archivo.',5000);}catch(e){}}}
 const Lv=L(),c=Lv.cps[0]||{x:300,y:0};A.cam.x=c.x+400;A.cam.y=-300;A.cam.z=.7;
 $('edLevel').value=i;renderPalette();renderProps();renderLayers();markDirty();}

/* ---------- selección y prueba de choque ---------- */
function items(all){const Lv=L(),out=[];for(const k of kindsFor(Lv)){if(!all&&(k.onlyRoute&&!showRoute||hid[k.id]))continue;
  k.list(Lv).forEach((o,i)=>{if(!all&&k.bg&&!isSel({k:k.id,i}))return;out.push({k:k.id,i,o,r:k.get(o)});});}return out;}
const selObj=()=>sel&&KIND[sel.k].list(L())[sel.i];
const pickable=it=>!lock[it.k]&&!KIND[it.k].bg;
function hitAt(x,y){let best=null,ba=1e18;for(const it of items()){if(!pickable(it))continue;const r=it.r,pad=6/A.cam.z;
  if(x>=r.x-pad&&x<=r.x+r.w+pad&&y>=r.y-pad&&y<=r.y+r.h+pad){const a=Math.max(1,r.w*r.h)*(it.k==='plats'&&(it.o.t==='ground'||it.o.t==='wall')?50:1);if(a<ba){ba=a;best=it;}}}return best;}
function handlesOf(it){const K=KIND[it.k];if(K.fixed)return[];const r=it.r,hs=[];
 for(const[hx,hy]of[[0,0],[.5,0],[1,0],[0,.5],[1,.5],[0,1],[.5,1],[1,1]]){if(K.fixH&&hy!==.5)continue;if(K.fixW&&hx!==.5)continue;if(K.keepAr&&!K.freeAr&&!(hx!==.5&&hy!==.5))continue;hs.push({hx,hy,x:r.x+r.w*hx,y:r.y+r.h*hy});}return hs;}
function handleAt(x,y){if(!sel)return null;const o=selObj();if(!o)return null;const it={k:sel.k,i:sel.i,o,r:KIND[sel.k].get(o)},t=8/A.cam.z;
 return handlesOf(it).find(h=>Math.abs(h.x-x)<t&&Math.abs(h.y-y)<t)||null;}
const snapV=v=>grid>1&&!held.Alt?Math.round(v/grid)*grid:Math.round(v);


/* asa del recorrido (círculo morado): arrastrarla cambia hasta dónde llega lo que se mueve
   (plataformas móviles: ax/ay · personajes con movimiento: dist) */
function rangos(){if(!sel||multi.length)return[];const o=selObj();if(!o)return[];
 if(sel.k==='movers')return[{t:'mov',x:o.x+o.w/2+(o.ax||0),y:o.y+o.h/2+(o.ay||0),ox:o.x+o.w/2,oy:o.y+o.h/2}];
 if(sel.k==='actores'){const d=o.dist??240,w=o.w||60,h=o.h||w*ar(o.k),cy=o.y-h/2,m=o.mov||'quieto';
  if(m==='patrulla'||m==='saltos'||m==='vaiven')return[{t:'h',x:o.x+d,y:cy,ox:o.x,oy:cy}];
  if(m==='vertical')return[{t:'v',x:o.x,y:cy-d,ox:o.x,oy:cy}];if(m==='circulo')return[{t:'c',x:o.x-d,y:cy,ox:o.x,oy:cy}];}
 return[];}
function rangoAt(x,y){const t=10/A.cam.z;return rangos().find(q=>Math.hypot(q.x-x,q.y-y)<t)||null;}
function moverRango(q,x,y){const o=selObj();if(!o)return;
 if(q.t==='mov'){o.ax=snapV(x-q.ox);o.ay=snapV(y-q.oy);}
 else if(q.t==='h')o.dist=snapV(x-q.ox)||10;else if(q.t==='v')o.dist=Math.max(10,snapV(q.oy-y));else if(q.t==='c')o.dist=Math.max(10,snapV(q.ox-x));}
/* «＋ Colisión»: un bloque invisible a la medida de la pieza (choca pero no se dibuja). Sirve para cualquier pieza,
   también las que no tienen colisión propia; queda como una plataforma más (se mueve, estira o borra aparte). */
function addCol(soloArriba){const o=selObj();if(!o||!sel)return;const K=KIND[sel.k],r=K.get(o),Lv=L();
 const p={x:r0(r.x),y:r0(r.y),w:Math.max(8,r0(r.w)),h:soloArriba?Math.min(24,Math.max(8,r0(r.h))):Math.max(8,r0(r.h)),t:'crate',art:'none',de:K.name};
 Lv.plats.push(p);sel={k:'plats',i:Lv.plats.length-1};multi=[];commit();renderLayers();
 toast('Colisión agregada a «'+K.name+'»: es el bloque invisible seleccionado. Estíralo para ajustarlo al dibujo.'+((K.extra&&'solido' in K.extra)||K.id==='deco'||K.id==='amb'?' (Si la pieza se mueve, usa mejor su opción «solido/choca» para que la colisión vaya con ella.)':''),6500);}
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
// doble clic en un espacio vacío: elige la capa de fondo que está bajo el cursor (la de más adelante: estructura antes que pared)
cv.addEventListener('dblclick',e=>{if(A.state!=='edit'||placing||lock.fondo)return;const[x,y]=world(e);if(hitAt(x,y))return;
 const F=KIND.fondo,arr=F.list(L());for(let i=arr.length-1;i>=0;i--){const r=F.get(arr[i]);if(!arr[i].oculto&&y>=r.y&&y<=r.y+r.h){sel={k:'fondo',i};multi=[];renderProps();renderLayers();toast('Capa de fondo: '+arr[i].img+' · arrástrala o estírala con las asas');return;}}});
cv.addEventListener('pointerdown',e=>{if(A.state!=='edit')return;e.preventDefault();try{cv.setPointerCapture(e.pointerId);}catch(err){}const[x,y]=world(e);
 if(e.button===1||e.button===2||held.Space){drag={mode:'pan',sx:e.clientX,sy:e.clientY,cx:A.cam.x,cy:A.cam.y};return;}
 if(placing){place(x,y,e.shiftKey);return;}
 const rh=!multi.length&&rangoAt(x,y);if(rh){drag={mode:'range',rh};return;}
 const h=!multi.length&&handleAt(x,y);if(h){const o=selObj();drag={mode:'size',h,r0:KIND[sel.k].get(o),x0:x,y0:y};return;}
 let it=hitAt(x,y);
 // una capa de fondo seleccionada (desde el panel Capas o con doble clic) se arrastra aunque no se pueda elegir con clic
 if(!it&&sel&&KIND[sel.k].bg){const r=KIND[sel.k].get(selObj());if(y>=r.y&&y<=r.y+r.h)it={k:sel.k,i:sel.i};}
 if(e.shiftKey){ // Mayús: suma/quita de la selección, o caja de selección si es en vacío
  if(it){if(!multi.length&&sel)multi=[sel];const j=multi.findIndex(s=>same(s,it));if(j>=0)multi.splice(j,1);else multi.push({k:it.k,i:it.i});
   sel=multi.length?multi[multi.length-1]:null;if(multi.length<2)multi=[];renderProps();renderLayers();return;}
  drag={mode:'box',x0:x,y0:y,x1:x,y1:y};return;}
 if(it&&multi.length>1&&isSel(it)){drag={mode:'many',x0:x,y0:y,r0:multi.map(s=>KIND[s.k].get(KIND[s.k].list(L())[s.i]))};return;}
 multi=[];
 if(it){sel={k:it.k,i:it.i};if(e.ctrlKey&&!fija(KIND[it.k]))dup();} // ctrl+clic: duplica y arrastra la copia
 else sel=null;
 renderProps();renderLayers();
 if(sel){const o=selObj();drag={mode:'move',r0:KIND[sel.k].get(o),x0:x,y0:y,moved:false};}
 else drag={mode:'pan',sx:e.clientX,sy:e.clientY,cx:A.cam.x,cy:A.cam.y};});
cv.addEventListener('pointermove',e=>{if(A.state!=='edit')return;const[x,y]=world(e);mouse.in=true;
 if(!drag){hover=placing?null:hitAt(x,y);const h=handleAt(x,y);cv.style.cursor=placing?'copy':rangoAt(x,y)?'crosshair':h?((h.hx===.5?'ns':h.hy===.5?'ew':(h.hx===h.hy?'nwse':'nesw'))+'-resize'):hover?'move':'grab';return;}
 if(drag.mode==='pan'){cv.style.cursor='grabbing';const k=W()/cv.getBoundingClientRect().width/A.cam.z;A.cam.x=drag.cx-(e.clientX-drag.sx)*k;A.cam.y=drag.cy-(e.clientY-drag.sy)*k;return;}
 if(drag.mode==='box'){drag.x1=x;drag.y1=y;return;}
 if(drag.mode==='range'){moverRango(drag.rh,x,y);A.refresh();renderPropsLive();return;}
 if(drag.mode==='many'){const dx=snapV(x-drag.x0),dy=snapV(y-drag.y0);
  multi.forEach((s,j)=>{const K=KIND[s.k],o=K.list(L())[s.i],r=drag.r0[j];if(o)K.set(o,{...r,x:r.x+dx,y:r.y+dy});});drag.moved=true;A.refresh();return;}
 const K=KIND[sel.k],o=selObj();if(!o)return;
 if(drag.mode==='move'){let r={...drag.r0,x:snapV(drag.r0.x+x-drag.x0),y:snapV(drag.r0.y+y-drag.y0)};r=magnetize(r,sel);drag.moved=true;drag.mag=r;K.set(o,r);}
 else{const R=drag.r0,h=drag.h;let x1=R.x,y1=R.y,x2=R.x+R.w,y2=R.y+R.h;
  if(h.hx===0)x1=Math.min(x2-6,snapV(x));if(h.hx===1)x2=Math.max(x1+6,snapV(x));
  if(h.hy===0)y1=Math.min(y2-6,snapV(y));if(h.hy===1)y2=Math.max(y1+6,snapV(y));
  let r={x:x1,y:y1,w:x2-x1,h:y2-y1};if(K.keepAr||(K.freeAr&&e.shiftKey&&h.hx!==.5&&h.hy!==.5)){const a=R.h/R.w;r.h=r.w*a;if(h.hy===0)r.y=y2-r.h;}
  K.set(o,r);}
 A.refresh();renderPropsLive();});
cv.addEventListener('pointerup',e=>{if(A.state!=='edit')return;
 if(drag&&drag.mode==='box'){const bx=Math.min(drag.x0,drag.x1),by=Math.min(drag.y0,drag.y1),bw=Math.abs(drag.x1-drag.x0),bh=Math.abs(drag.y1-drag.y0);
  const got=items().filter(it=>pickable(it)&&it.r.x<bx+bw&&it.r.x+it.r.w>bx&&it.r.y<by+bh&&it.r.y+it.r.h>by&&!(it.r.w>2500&&it.r.h>300)).map(it=>({k:it.k,i:it.i}));
  for(const g of got)if(!multi.some(s=>same(s,g)))multi.push(g);if(sel&&!multi.some(s=>same(s,sel))&&multi.length)multi.unshift(sel);
  sel=multi.length?multi[multi.length-1]:sel;if(multi.length<2)multi=[];renderProps();renderLayers();if(multi.length)toast(multi.length+' piezas seleccionadas · arrástralas juntas, alinéalas o cámbiales la capa en el panel');}
 else if(drag&&drag.mode!=='pan')commit();drag=null;cv.style.cursor='';});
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
 if(ctrl&&c==='KeyA'){e.preventDefault();multi=items().filter(pickable).map(it=>({k:it.k,i:it.i}));sel=multi[multi.length-1]||null;if(multi.length<2)multi=[];renderProps();renderLayers();toast(selList().length+' piezas seleccionadas');return;}
 if(c==='Escape'){if(placing){placing=null;renderPalette();}else{sel=null;multi=[];renderProps();renderLayers();}return;}
 if(c==='Delete'||c==='Backspace'){e.preventDefault();del();return;}
 if(c==='PageUp'||c==='PageDown'){e.preventDefault();order(c==='PageUp'?1:-1);return;}
 if((c==='Home'||c==='End')&&sel){e.preventDefault();order(c==='End'?1e9:-1e9);return;}
 if(c.startsWith('Arrow')&&sel){e.preventDefault();const s=(grid>1?grid:1)*big;
  for(const q of selList()){const K=KIND[q.k],o=K.list(L())[q.i];if(!o)continue;const r=K.get(o);
   if(c==='ArrowLeft')r.x-=s;if(c==='ArrowRight')r.x+=s;if(c==='ArrowUp')r.y-=s;if(c==='ArrowDown')r.y+=s;K.set(o,r);}commit();return;}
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
function del(){if(!sel)return;
 if(multi.length){const ok=multi.filter(s=>!fija(KIND[s.k])).sort((a,b)=>b.i-a.i);for(const s of ok)KIND[s.k].list(L()).splice(s.i,1);
  const n=ok.length,skip=multi.length-n;multi=[];sel=null;commit();renderLayers();return toast('Borradas '+n+' piezas'+(skip?' · '+skip+' únicas no se borran':''));}
 const K=KIND[sel.k];if(K.parte)return toast(K.name+' es parte de '+K.parte+': bórrala a ella');if(K.one)return toast(K.name+' es una pieza única del nivel: muévela en vez de borrarla');
 K.list(L()).splice(sel.i,1);sel=null;commit();renderLayers();}
function dup(){if(!sel)return;
 if(multi.length){const out=[];for(const s of multi){const K=KIND[s.k];if(fija(K))continue;const arr=K.list(L()),o=JSON.parse(JSON.stringify(arr[s.i])),r=K.get(o);
   r.x+=grid>1?grid*3:30;r.y+=grid>1?grid*3:30;K.set(o,r);arr.push(o);out.push({k:s.k,i:arr.length-1});}
  multi=out.length>1?out:[];sel=out[out.length-1]||null;commit();renderLayers();return toast('Duplicadas '+out.length+' piezas');}
 const K=KIND[sel.k];if(fija(K))return toast(K.name+(K.parte?' es parte de '+K.parte+': duplica a ella':' es una pieza única del nivel'));
 const arr=K.list(L()),o=JSON.parse(JSON.stringify(arr[sel.i])),r=K.get(o);r.x+=grid>1?grid*3:30;K.set(o,r);arr.splice(sel.i+1,0,o);sel={k:sel.k,i:sel.i+1};commit();}
/* portapapeles de piezas: Ctrl+C / Ctrl+X / Ctrl+V (también entre subniveles, si la pieza existe en el destino) */
let clip=null;
function copy(){if(!sel)return toast('Selecciona una pieza para copiarla');const K=KIND[sel.k];if(fija(K))return toast(K.name+' no se copia sola'+(K.parte?' (es parte de '+K.parte+')':''));
 clip={k:sel.k,o:JSON.parse(JSON.stringify(selObj()))};toast('Copiado: '+K.name+' · Ctrl+V la pega donde está el ratón');}
function cut(){if(!sel)return toast('Selecciona una pieza para cortarla');const K=KIND[sel.k];if(fija(K))return toast(K.name+' no se corta sola');copy();del();toast('Cortado: '+K.name+' · Ctrl+V la pega');}
function paste(){if(!clip)return toast('No hay nada copiado');const K=KIND[clip.k],arr=K&&K.list(L());if(!arr)return toast('Esa pieza no existe en este subnivel');
 const o=JSON.parse(JSON.stringify(clip.o)),r=K.get(o);
 let q=mouse.in?{...r,x:snapV(mouse.x-r.w/2),y:snapV(mouse.y-r.h/2)}:{...r,x:r.x+(grid>1?grid*3:30),y:r.y+(grid>1?grid*3:30)};
 q=magnetize(q);K.set(o,q);arr.push(o);sel={k:clip.k,i:arr.length-1};commit();}
// orden de dibujo: ±1 un puesto, ±1e9 hasta el frente/fondo de las de su tipo. Si ya está en la punta, salta a la capa
// siguiente (fondo → normal → sobre → frente → tope), así cualquier pieza puede quedar delante (o detrás) de todas las demás
function order(d){if(!sel&&!multi.length)return;const K=sel&&KIND[sel.k];
 if(multi.length||K.one)return stepCapa(d>0?1:-1);
 const arr=K.list(L()),j=clamp(sel.i+d,0,arr.length-1);
 if(j===sel.i){if(capaOf(K,arr[sel.i])!==null)return stepCapa(d>0?1:-1);return toast(d>0?'Ya está encima de las de su tipo':'Ya está debajo de las de su tipo');}
 const [o]=arr.splice(sel.i,1);arr.splice(j,0,o);sel={k:sel.k,i:j};commit();renderLayers();
 toast(Math.abs(d)>1?(d>0?'Al frente de las de su tipo (otra vez: sube de capa)':'Al fondo de las de su tipo (otra vez: baja de capa)'):(d>0?'Un puesto más adelante (encima)':'Un puesto más atrás (debajo)'));}
function stepCapa(s){let n=0,last='';for(const it of selList()){const K=KIND[it.k],o=K.list(L())[it.i];if(!o)continue;const c=capaOf(K,o);if(c===null)continue;
  const i=CAPAS.findIndex(q=>q[0]===c),ni=clamp(i+s,0,CAPAS.length-1);if(ni===i)continue;setCapa(K,o,CAPAS[ni][0]);last=CAPAS[ni][1];n++;}
 if(!n)return toast(s>0?'Ya está delante de todo (capa «tope»)':'Ya está detrás de todo (capa «fondo»)');
 commit();renderLayers();toast((n>1?n+' piezas':'Pieza')+' en capa «'+last+'»');}
// capa de dibujo: '' normal · 'fondo' detrás · 'frente' delante de las aves
// de atrás hacia adelante: fondo → normal → sobre (encima de plataformas y mecanismos) → frente (tapa a las aves) → tope (encima de todo, sin oscuridad)
const CAPAS=[['fondo','fondo (detrás de todo)'],['','normal (con las piezas)'],['sobre','sobre las plataformas (detrás de las aves)'],['frente','frente (tapa a las aves)'],['tope','encima de todo (sin oscuridad)']];
const capaOf=(K,o)=>K.capaIdx!==undefined?(o[K.capaIdx]||''):K.extra&&'capa' in K.extra?(o.capa||''):null;
function setCapa(K,o,v){if(K.capaIdx!==undefined){while(o.length<K.capaIdx)o.push(K.tdef[o.length]);o[K.capaIdx]=v;while(o.length&&(o[o.length-1]===''||o[o.length-1]===null)&&o.length>4)o.pop();}
 else if(v)o.capa=v;else delete o.capa;}
function capaAll(v){let n=0;for(const s of selList()){const K=KIND[s.k],o=K.list(L())[s.i];if(o&&capaOf(K,o)!==null){setCapa(K,o,v);n++;}}
 if(!n)return toast('Estas piezas no tienen capa propia (se dibujan junto con otra pieza)');commit();renderLayers();toast(n+' pieza(s) en capa «'+(v||'normal')+'»');}
// alinear y repartir varias piezas
function align(m){const L0=selList().map(s=>{const K=KIND[s.k],o=K.list(L())[s.i];return{K,o,r:K.get(o)};});if(L0.length<2)return;
 const mnx=Math.min(...L0.map(q=>q.r.x)),mxx=Math.max(...L0.map(q=>q.r.x+q.r.w)),mny=Math.min(...L0.map(q=>q.r.y)),mxy=Math.max(...L0.map(q=>q.r.y+q.r.h));
 if(m==='dx'||m==='dy'){const ax=m==='dx'?'x':'y',dim=m==='dx'?'w':'h',s=[...L0].sort((a,b)=>a.r[ax]-b.r[ax]),tot=s.reduce((a,q)=>a+q.r[dim],0),
   gap=((m==='dx'?mxx-mnx:mxy-mny)-tot)/(s.length-1);let p=m==='dx'?mnx:mny;for(const q of s){q.K.set(q.o,{...q.r,[ax]:r0(p)});p+=q.r[dim]+gap;}}
 else for(const q of L0){const r={...q.r};if(m==='l')r.x=mnx;if(m==='r')r.x=mxx-r.w;if(m==='cx')r.x=r0((mnx+mxx)/2-r.w/2);if(m==='t')r.y=mny;if(m==='b')r.y=mxy-r.h;if(m==='cy')r.y=r0((mny+mxy)/2-r.h/2);q.K.set(q.o,r);}
 commit();}
function place(x,y,keep){const T=placing,Lv=L(),K=KIND[T.k];const o=JSON.parse(JSON.stringify(T.make()));
 // una mecánica del 1.2 en otro subnivel: se le arma su contenedor (solo mecánicas, sin la escena del 1.2)
 if(K.g12&&!Lv.g12)Lv.g12={soloMec:true};if(K.g13&&!Lv.g13)Lv.g13={soloMec:true};if(K.g14&&!Lv.g14)Lv.g14={};if(K.g11&&!Lv.g11)return toast('Este subnivel todavía usa el sistema antiguo (sin arte propio): no admite esta pieza');
 if(K.arr){const G=K.top?Lv:K.g12?Lv.g12:K.g13?Lv.g13:K.g14?Lv.g14:Lv.g11;if(!G[K.arr])G[K.arr]=[];}
 if(K.one){if(K.list(Lv).length)return toast('Ya hay «'+K.name+'» en este subnivel: es única, muévela');if(!K.put)return toast(K.name+' no se puede agregar desde la paleta');
  const r=K.get(o);let q={...r,x:snapV(x-r.w/2),y:snapV(y-r.h/2)};q=magnetize(q);K.set(o,q);K.put(Lv,o);sel={k:T.k,i:0};placing=null;renderPalette();commit();return;}
 const arr=K.list(Lv);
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

/* ---------- subniveles nuevos ----------
   Se arman en datos (como niveles/1-1.js), se suman a la lista del juego en su lugar y se abren en el editor.
   Al guardar se escribe niveles/<sub>.js y se anota en niveles/lista.js para que el juego lo cargue. */
let nvTpl='granero';
const NV_TPLS=[['granero','Lienzo vacío · granero','piso, paredes y fondo del granero (arte del pack)'],['simple','Lienzo vacío · simple','solo formas, sin arte (para bocetar rápido)'],
 ['ejemplo','Ejemplo: carrera','plataformas, una móvil, caja, frágil, nidos y maíz'],['torre','Ejemplo: torre','subida vertical con vigas, escalera y plataforma móvil']];
function nvBase(tp,largo,chaser){const X=Math.max(1200,largo|0),gr=tp!=='simple',art=a=>gr?a:undefined;
 const d={name:'',notas:'',plats:[{x:-300,y:0,w:X+600,h:500,t:'ground',art:art('piso')},{x:-300,y:-1600,w:300,h:1600,t:'wall'},{x:X,y:-1600,w:300,h:1600,t:'wall'}],
  mud:[],boxes:[],bales:[],ladders:[],gates:[],fragile:[],movers:[],milk:null,corn:[],need:[],x0:0,x1:X,top:-1400,backdrop:'barn',pan:'x',safeFalls:false,
  chaser,gap:2600,spawnC:{x:60,y:0},calf:null,fauna:[],rain:false,music:'escenario1',cps:[{x:150,y:0,w:90}],goal:{x:X-200,y:0},signs:[]};
 if(gr)d.g11={deco:[],amb:[],items:[],lamps:[]};
 const B=(x,y,w,t,a)=>d.plats.push({x:Math.round(x),y:Math.round(y),w,h:24,t:t||'wood',art:art(a||'plataforma')});
 if(tp==='ejemplo'){B(500,-120,200);B(820,-240,200);B(1150,-360,320,'beam','viga');
  d.movers.push({x:1600,y:-300,w:119,h:18,ax:300,ay:0,period:5,art:art('plataforma_polea')});
  d.boxes.push({kind:'crate',x:2250,y:0,w:56,h:63,art:art('barril')});d.plats.push({x:2400,y:-110,w:160,h:110,t:'crate',art:art('sacos')});
  d.fragile.push({x:2800,y:-200,w:57,h:200,sync:2,art:art('caja_fragil')});d.cps.push({x:Math.round(X*.45),y:0,w:90},{x:Math.round(X*.75),y:0,w:90});
  for(let i=0;i<8;i++)d.corn.push({x:520+i*300,y:-160-(i%3)*90});d.signs.push({x:300,y:-200,t:['¡Corran!']});}
 if(tp==='torre'){d.pan='y';d.top=-2600;const cx=X/2;
  for(let i=0;i<8;i++)B(i%2?cx-60:cx-460,-230-i*260,300,i%3===2?'beam':'wood',i%3===2?'viga':'plataforma');
  d.ladders.push({x:Math.round(cx-500),y:-230,w:42,h:230});d.movers.push({x:Math.round(cx+300),y:-900,w:119,h:18,ax:0,ay:-500,period:6,art:art('plataforma_polea')});
  d.cps.push({x:Math.round(cx-310),y:-1270,w:90});d.goal={x:Math.round(cx-310),y:-230-7*260};}
 d.route=[...d.cps.map(c=>({x:c.x,y:c.y})),{x:d.goal.x,y:d.goal.y}];
 return JSON.parse(JSON.stringify(d));}
function nvPintar(){const tp=[...NV_TPLS,...A.LEVELS.map((l,i)=>['copia:'+i,'Copia de '+l.sub,l.name])];
 $('nvTpls').innerHTML=tp.map(([k,n,d])=>'<button type="button" data-tp="'+esc(k)+'" class="'+(k===nvTpl?'on':'')+'">'+esc(n)+'<small>'+esc(d)+'</small></button>').join('');
 const c=nvTpl.startsWith('copia:');$('nvLargo').disabled=c;$('nvInfo').textContent=c?'Copia todo el subnivel elegido (piezas, perseguidor, música); luego cambias lo que quieras.':'';}
function nvOpen(){if(ED.testing)back();const subs=A.LEVELS.map(l=>l.sub);
 const last=A.LEVELS[A.LEVELS.length-1],m=/^(\d+)\.(\d+)/.exec(last.sub||'1.1');let n=m?m[1]+'.'+(+m[2]+1):'';
 while(subs.includes(n)){const q=/^(\d+)\.(\d+)/.exec(n);n=q[1]+'.'+(+q[2]+1);}
 $('nvSub').value=n;$('nvName').value='';$('nvScen').value=last.scen||'';
 const opts=A.LEVELS.map(l=>'<option value="'+esc(l.sub)+'">'+esc(l.sub+' · '+l.name)+'</option>').join('');
 $('nvAfter').innerHTML='<option value="">(al final)</option>'+opts;$('nvSigue').innerHTML='<option value="">(ninguno)</option>'+opts;
 $('nvChaser').innerHTML=chaserOpts().map(([k,n])=>'<option value="'+esc(k)+'"'+(k===last.chaser?' selected':'')+'>'+esc(n)+'</option>').join('');
 nvPintar();$('edNew').classList.add('on');setTimeout(()=>$('nvName').focus(),50);}
function nvCrear(){const sub=$('nvSub').value.trim(),name=$('nvName').value.trim();
 if(!/^\d+\.\d+[a-z]?$/.test(sub))return toast('El número va como 2.3 (escenario.subnivel)');
 if(A.LEVELS.some(l=>l.sub===sub))return toast('Ya existe el subnivel '+sub+': elige otro número');if(!name)return toast('Ponle un nombre al subnivel');
 let d;if(nvTpl.startsWith('copia:')){const src=A.LEVELS[+nvTpl.slice(6)];d=JSON.parse(JSON.stringify(data(src)));delete d.notas;}
 else d=nvBase(nvTpl,+$('nvLargo').value,$('nvChaser').value);
 d.name=name;d.sub=sub;d.scen=$('nvScen').value.trim()||('Escenario '+(parseInt(sub)||1));d.chaser=$('nvChaser').value||d.chaser;
 const desp=$('nvAfter').value,sig=$('nvSigue').value;if(desp)d.despues=desp;else delete d.despues;if(sig)d.sigue=sig;else delete d.sigue;
 const LV=A.nuevoNivel(sub,d),j=desp?A.LEVELS.findIndex(l=>l.sub===desp):-1,idx=j>=0?j+1:A.LEVELS.length;A.LEVELS.splice(idx,0,LV);
 base[sub]='';try{localStorage.removeItem('rrr-editor-'+sub);}catch(e){}
 $('edLevel').innerHTML=A.LEVELS.map((l,i)=>'<option value="'+i+'">'+esc((l.sub?l.sub+' · ':'')+l.name)+'</option>').join('');
 $('edNew').classList.remove('on');openLevel(idx);saveDraft();
 toast('Subnivel '+sub+' «'+name+'» creado. Edítalo y pulsa 💾 Guardar: se escribe niveles/'+sub.replace('.','-')+'.js y se anota en niveles/lista.js.',7000);}
// anota el archivo en niveles/lista.js (los subniveles que index.html no carga directamente)
function listaTexto(extra){return'// Run Rooster Run · subniveles nuevos creados con el editor de escenarios (index.html#editor → «＋ Nuevo subnivel»).\n'+
 '// Cada nombre es un archivo de esta carpeta (sin .js). El editor la reescribe al guardar un subnivel nuevo.\n'+
 '// Los subniveles que ya vienen en el juego (1-1 … 1-5) se cargan aparte desde index.html.\n'+
 'window.RR_NIVELES_EXTRA='+JSON.stringify(extra)+';\n'+
 '// se cargan aquí mismo, mientras se lee la página (así funciona también abriendo el archivo directo, sin servidor)\n'+
 "for(const f of window.RR_NIVELES_EXTRA)if(/^[\\w-]+$/.test(f))document.write('<script src=\"niveles/'+f+'.js\"><\\/script>');\n";}
async function anotarEnLista(sub){const f=sub.replace('.','-'),ex=[...(window.RR_NIVELES_EXTRA||[])];if(ex.includes(f))return'';ex.push(f);const txt=listaTexto(ex);
 try{const R=await getRepo();if(R){await writeIn(R,['prototipo-html','niveles'],'lista.js',new Blob([txt],{type:'text/javascript'}));window.RR_NIVELES_EXTRA=ex;return' · anotado en niveles/lista.js';}}
 catch(e){if(e&&e.name==='AbortError')return' · falta anotarlo en niveles/lista.js (vuelve a guardar)';}
 download('lista.js',txt,'text/javascript');window.RR_NIVELES_EXTRA=ex;return' · se descargó lista.js: cópialo a prototipo-html/niveles/';}
/* ---------- guardar / exportar / importar ---------- */
function download(name,text,type){const a=document.createElement('a');a.href=URL.createObjectURL(text instanceof Blob?text:new Blob([text],{type}));a.download=name;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove();},500);}
async function save(){const sub=L().sub,name=fileName(),txt=fileText();
 if(window.showSaveFilePicker){try{let h=saveHandles[sub];
   if(!h){h=await showSaveFilePicker({suggestedName:name,id:'rr-niveles',types:[{description:'Nivel de Run Rooster Run',accept:{'text/javascript':['.js']}}]});saveHandles[sub]=h;}
   const w=await h.createWritable();await w.write(txt);await w.close();done(h.name);return;}
  catch(e){if(e&&e.name==='AbortError')return;console.warn(e);}}
 download(name,txt,'text/javascript');done(name,true);
 async function done(n,dl){base[sub]=cur;markDirty();
  const need=!(window.RR_NIVELES_ORIG||{})[sub],extra=need?await anotarEnLista(sub):'';if(need&&!/falta/.test(extra))window.RR_NIVELES_ORIG[sub]=true;
  toast((dl?'Descargado '+n+': cópialo a prototipo-html/niveles/':'Guardado en '+n)+extra+' · Recarga el juego normal para jugarlo.',8000);}}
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
 if(Lv.g11){const G=Lv.g11;for(const o of(G.pulls||[]).concat(G.cw?[G.cw.A,G.cw.B]:[]))c.strokeRect(o.x,o.y1,o.w,18);for(const h of G.hooks||[])c.strokeRect(h.x,h.y1,h.w,h.h);
  for(const s of G.sacks||[]){c.beginPath();c.arc(s.px,s.py,s.len,Math.PI/2-s.amp,Math.PI/2+s.amp);c.stroke();}
  // huevos de la clueca: rodan hasta x1
  for(const h of G.hens||[]){c.beginPath();c.moveTo(h.x,h.y-8);c.lineTo(h.x1,h.y-8);c.stroke();}}
 // personajes con movimiento: su recorrido y dónde quedan en la otra punta
 c.strokeStyle='rgba(255,122,217,.85)';
 for(const o of Lv.actores||[]){const d=o.dist??240,w=o.w||60,h=o.h||w*ar(o.k),cy=o.y-h/2;c.beginPath();
  if(o.mov==='patrulla'||o.mov==='saltos'||o.mov==='vaiven'){c.moveTo(o.x,cy);c.lineTo(o.x+d,cy);c.stroke();c.strokeRect(o.x+d-w/2,o.y-h,w,h);}
  else if(o.mov==='vertical'){c.moveTo(o.x,o.y-h/2);c.lineTo(o.x,o.y-h/2-d);c.stroke();c.strokeRect(o.x-w/2,o.y-d-h,w,h);}
  else if(o.mov==='circulo'){c.arc(o.x-d/2,cy,d/2,0,7);c.stroke();}}
 c.setLineDash([]);
 // recorrido de la IA
 if(showRoute&&Lv.route){c.strokeStyle='rgba(90,209,255,.85)';c.lineWidth=3*px;c.beginPath();Lv.route.forEach((q,i)=>i?c.lineTo(q.x,q.y):c.moveTo(q.x,q.y));c.stroke();}
 // contornos
 const hv=hover,sl=sel;c.font=(11*px)+'px Nunito,system-ui,sans-serif';c.textBaseline='bottom';
 for(const it of items()){let r=it.r;const K=KIND[it.k];if(K.bg)r={...r,x:Math.max(r.x,x0),w:Math.min(r.x+r.w,x1)-Math.max(r.x,x0)};
  if(r.x>x1||r.x+r.w<x0||r.y>y1||r.y+r.h<y0)continue;const isS=isSel(it),isH=hv&&hv.k===it.k&&hv.i===it.i,cp=capaOf(K,it.o);
  c.globalAlpha=isS?1:isH?.95:lock[it.k]?.2:.45;c.strokeStyle=K.color;c.lineWidth=(isS?2.5:isH?2:1.2)*px;
  if(cp)c.setLineDash(cp==='frente'||cp==='tope'?[2*px,3*px]:cp==='sobre'?[5*px,3*px]:[9*px,4*px]);c.strokeRect(r.x,r.y,r.w,r.h);c.setLineDash([]);
  if(isS&&multi.length){c.fillStyle='#fff';c.fillRect(r.x-3*px,r.y-3*px,6*px,6*px);}
  // radio de luz de las lámparas seleccionadas o bajo el ratón
  if(it.k==='lamps'&&(isS||isH)&&it.o[3]!==0){const rad=it.o[3]||(it.o[2]==='t'?230:150);c.save();c.globalAlpha=.5;c.strokeStyle='#ffe08a';c.setLineDash([5*px,5*px]);c.beginPath();c.arc(it.o[0],it.o[1]+30,rad,0,7);c.stroke();
   c.globalAlpha=.08;c.fillStyle='#ffe08a';c.fill();c.restore();}
  if(isS||isH){c.globalAlpha=.12;c.fillStyle=K.color;c.fillRect(r.x,r.y,r.w,r.h);}
  if(showLabels&&(isS||isH||z>.9)&&r.w*z>34){c.globalAlpha=isS||isH?1:.6;c.fillStyle=K.color;c.fillText(label(it),r.x+2*px,r.y-2*px);}}
 c.globalAlpha=1;
 // caja de selección (Mayús+arrastrar en vacío)
 if(drag&&drag.mode==='box'){const bx=Math.min(drag.x0,drag.x1),by=Math.min(drag.y0,drag.y1);c.fillStyle='rgba(90,209,255,.12)';c.strokeStyle='#5ad1ff';c.lineWidth=px;c.setLineDash([5*px,4*px]);
  c.fillRect(bx,by,Math.abs(drag.x1-drag.x0),Math.abs(drag.y1-drag.y0));c.strokeRect(bx,by,Math.abs(drag.x1-drag.x0),Math.abs(drag.y1-drag.y0));c.setLineDash([]);}
 // asas de la pieza seleccionada
 if(sl&&!multi.length){const o=selObj();if(o){const it={k:sl.k,i:sl.i,o,r:KIND[sl.k].get(o)};
   for(const h of handlesOf(it)){const s=7*px;c.fillStyle='#fff';c.strokeStyle='#111';c.lineWidth=1.5*px;c.fillRect(h.x-s/2,h.y-s/2,s,s);c.strokeRect(h.x-s/2,h.y-s/2,s,s);}
   const r=it.r;c.fillStyle='#fff';c.textBaseline='top';c.fillText(Math.round(r.x)+', '+Math.round(r.y)+'  ·  '+Math.round(r.w)+' × '+Math.round(r.h),r.x,r.y+r.h+4*px);
   if(drag&&drag.mag){c.strokeStyle='#5cff7a';c.lineWidth=px;c.setLineDash([4*px,4*px]);if(drag.mag.snapX){c.beginPath();c.moveTo(r.x,y0);c.lineTo(r.x,y1);c.moveTo(r.x+r.w,y0);c.lineTo(r.x+r.w,y1);c.stroke();}
    if(drag.mag.snapY){c.beginPath();c.moveTo(x0,r.y+r.h);c.lineTo(x1,r.y+r.h);c.stroke();}c.setLineDash([]);}}}
 for(const q of rangos()){c.strokeStyle='rgba(185,140,255,.9)';c.lineWidth=2*px;c.setLineDash([4*px,4*px]);c.beginPath();c.moveTo(q.ox,q.oy);c.lineTo(q.x,q.y);c.stroke();c.setLineDash([]);
  c.fillStyle='#b98cff';c.strokeStyle='#fff';c.beginPath();c.arc(q.x,q.y,7*px,0,7);c.fill();c.stroke();c.fillStyle='#fff';c.textBaseline='bottom';c.fillText('recorrido',q.x+9*px,q.y-6*px);}
 // pieza por colocar (sigue al ratón)
 if(placing&&mouse.in){const K=KIND[placing.k],o=JSON.parse(JSON.stringify(placing.make()));const r=K.get(o);let q={...r,x:snapV(mouse.x-r.w/2),y:snapV(mouse.y-r.h/2)};q=magnetize(q);
  c.globalAlpha=.5;c.fillStyle=K.color;c.fillRect(q.x,q.y,q.w,q.h);c.globalAlpha=1;c.strokeStyle=K.color;c.lineWidth=2*px;c.strokeRect(q.x,q.y,q.w,q.h);
  c.fillStyle='#fff';c.textBaseline='bottom';c.fillText(placing.name+' · clic para poner (Mayús: varias) · Esc cancela',q.x,q.y-3*px);}
 c.restore();};
function label(it){const o=it.o,K=KIND[it.k];if(it.k==='plats')return(o.art&&o.art!=='none'?o.art:o.t)+(o.art==='none'?' (invisible)':'');
 if(it.k==='fondo')return'fondo · '+o.img+' (paralaje '+(o.par||0)+')';if(it.k==='lamps')return o[2]==='t'?'farol de techo':'lámpara de pared';
 if(it.k==='bars')return'travesaño '+(it.i>=(L().g11.pulls||[]).length?'contrapesos':'polea');
 if(it.k==='amb'||it.k==='deco')return o[0]+(it.k==='deco'&&o[9]?' · choca':'');if(it.k==='actores')return o.k+' · '+(o.mov||'quieto')+(o.solido?' · choca':'');if(it.k==='items'||it.k==='fauna')return o.kind;if(it.k==='cps')return'nido '+(it.i+1);if(it.k==='route')return'ruta '+(it.i+1);
 if(it.k==='boxes'||it.k==='fragile'||it.k==='movers')return(o.art||K.name);return K.name;}

/* ---------- paleta ---------- */
const P=(k,name,make,thumb,group)=>({k,name,make,thumb,group});
function templates(){const Lv=L(),g=!!Lv.g11,T=[];
 const plat=(name,o,th)=>T.push(P('plats',name,()=>o,th,'Estructura'));
 plat('Tabla',{x:0,y:0,w:200,h:24,t:'wood',art:g?'plataforma':undefined},'plataforma');
 plat('Viga',{x:0,y:0,w:320,h:24,t:'beam',art:g?'viga':undefined},'viga');
 if(g){plat('Repisa',{x:0,y:0,w:259,h:16,t:'wood',art:'repisa'},'repisa');plat('Percha',{x:0,y:0,w:147,h:12,t:'wood',art:'percha'},'percha');
  plat('Ponederos ×2',{x:0,y:0,w:181,h:84,t:'wood',art:'ponederos2'},'ponedero');plat('Ponederos ×3',{x:0,y:0,w:272,h:84,t:'wood',art:'ponederos3'},'ponedero');
  plat('Ponederos ×4',{x:0,y:0,w:363,h:77,t:'wood',art:'ponederos4'},'ponedero');plat('Columna de pacas',{x:0,y:0,w:62,h:112,t:'hay',art:'paca_col'},'paca');
  plat('Tablas (repisa larga)',{x:0,y:0,w:300,h:14,t:'wood',art:'tablas'},'plataforma_pequena');plat('Estante',{x:0,y:0,w:220,h:12,t:'wood',art:'estante'},'repisa');
  plat('Heno blando (sin daño al caer)',{x:0,y:0,w:200,h:300,t:'hay',art:'none',soft:true},null);}
 else plat('Paca de heno',{x:0,y:0,w:160,h:80,t:'hay'},null);
 plat('Piso',{x:0,y:0,w:600,h:500,t:'ground',art:g?'piso':undefined},'piso');
 plat('Pared',{x:0,y:0,w:60,h:400,t:'wall'},null);
 plat('Bloque invisible',{x:0,y:0,w:100,h:20,t:'crate',art:g?'none':undefined},null);
 T.push(P('ladders','Escalera',()=>({x:0,y:0,w:42,h:238}),'escalera','Estructura'));
 T.push(P('movers','Plataforma móvil',()=>({x:0,y:0,w:119,h:18,ax:0,ay:200,period:8,art:g?'plataforma_polea':undefined}),'plataforma_polea','Estructura'));
 if(g){for(const[n,a,w,h]of[['Caja','caja',70,70],['Caja reforzada','caja_reforzada',70,70],['Caja agrietada','caja_agrietada',70,70],['Caja variante','caja_variante',70,70],['Comedero','comedero',168,49],['Comedero largo','comedero',160,55],['Paca variante','paca_variante',130,64],['Bebedero','bebedero',77,105],['Saco de grano','saco_grano',56,51],['Sacos apilados','sacos',120,80],['Barril (fijo)','barril',56,63]])
   plat(n,{x:0,y:0,w,h,t:'crate',art:a},a);}
 else plat('Caja',{x:0,y:0,w:70,h:70,t:'crate'},null);
 T.push(P('boxes','Barril empujable',()=>({kind:'crate',x:0,y:0,w:56,h:63,art:g?'barril':undefined}),'barril','Mecanismos'));
 if(g)T.push(P('boxes','Paca móvil (2 aves)',()=>({kind:'crate',x:0,y:0,w:70,h:56,art:'paca_movil',heavy:1}),'paca_movil','Mecanismos'));
 T.push(P('fragile','Caja frágil',()=>({x:0,y:0,w:57,h:60,sync:2,art:g?'caja_fragil':undefined}),'caja_fragil','Mecanismos'));
 T.push(P('fragile','Tablas podridas',()=>({x:0,y:0,w:24,h:150}),null,'Mecanismos'));
 if(g){T.push(P('loose','Tablón flojo',()=>({x:0,y:0,w:58,h:14}),'tablon','Mecanismos'));
  T.push(P('covers','Escondite de la linterna',()=>({x:0,y:0,w:70,h:70}),null,'Mecanismos'));
  T.push(P('perches','Cuerdas de percha',()=>({x:0,y:0,w:147,top:-671}),'anclaje','Mecanismos'));
  T.push(P('seesaws','Balancín',()=>({x:0,y:0,w:230}),'tablon','Mecanismos'));
  T.push(P('hens','Clueca (huevos rodando)',()=>({x:0,y:0,x1:-400,period:3,speed:170}),'gallina','Mecanismos'));
  T.push(P('hooks','Gancho de heno',()=>({x:0,y:0,w:80,h:50,y0:0,y1:280,top:-420,wait:1}),'paca_gancho','Mecanismos'));
  T.push(P('sacks','Saco péndulo',()=>({px:0,py:0,len:260,amp:.55,period:3.2}),'saco_grano','Mecanismos'));
  T.push(P('pulls','Plataforma a tirones',()=>({x:0,w:110,y0:0,y1:-200,top:-420}),'plataforma_polea','Mecanismos'));
  T.push(P('wins','Ventana con linterna',()=>({x:0,y:0,w:150,h:125,lamp:{x:75,y:120,len:640,half:.3,sweep:.18,period:6}}),'ventana','Mecanismos'));}
 if(g){const M1='Mecánicas · 1.1 Gallinero',M2='Mecánicas · 1.2 Pilas de Heno';
  T.push(P('lever','Palanca (contraventanas)',()=>({x:0,y:0}),'@palanca_a',M1));T.push(P('exitLever','Palanca de salida',()=>({x:0,y:0}),'@palanca_a',M1));
  T.push(P('rake','Rastrillo',()=>({x:0,w:70}),'@rastrillo',M1));T.push(P('cat','Recorrido de Shyru',()=>({x0:0,x1:600,y:0,cy:0}),'gato',M1));
  T.push(P('cage','Jaula',()=>({x:0,y:0,w:420,h:280}),'jaula_marco',M1));
  for(const[n,a]of[['Montaña de heno 1','monte_1'],['Montaña de heno 2','monte_2'],['Montaña de heno 3','monte_3']])T.push(P('montes',n,()=>({x:0,w:420,h:260,art:a}),a,M2));
  T.push(P('montes','Montaña de heno blando',()=>({x:0,w:300,h:200,art:'monte_2',blando:true}),'monte_2',M2));
  T.push(P('slides','Tramo de tobogán',()=>({x0:0,y0:0,x1:200,y1:180}),'tobogan_tramo',M2));
  T.push(P('forks','Horquilla escondida',()=>({x:0}),'horquilla_heno',M2));
  T.push(P('cuerdas','Cuerda colgante',()=>({x:0,y:0,len:360}),'cuerda12',M2));
  T.push(P('cepos','Cepo',()=>({x:0}),'cepo_abierto',M2));
  T.push(P('marcas','Marca de destino',()=>({x:0,y:0,w:70,h:60}),null,M2));
  T.push(P('sacos12','Saco colgante (plataforma)',()=>({px:0,py:0,len:420,amp:.21,period:3.4}),'saco_colgante',M2));
  T.push(P('cubeta','Cubeta en polea',()=>({x:0,w:90,y0:0,y1:-350,top:-780,period:4}),'carro_riel',M2));
  T.push(P('foso','Foso de la paca',()=>({x:0,w:90,y:60}),'foso_vacio',M2));
  T.push(P('gotera','Gotera y charco',()=>({x:0,y:-700,x0:-60,x1:60}),'gota',M2));
  T.push(P('lampara12','Lámpara colgante',()=>({x:0,y:0,len:70,amp:.5,period:3.2}),'lampara_balanceo',M2));
  T.push(P('ramiro','Recorrido de Don Ramiro',()=>({x0:0,x1:1000}),null,M2));
  T.push(P('rollos12','Rollos del pajar',()=>({ramp:[0,0,-100,130],period:5,r:26}),'rollo',M2));
  const M3='Mecánicas · 1.3 Almacén de Grano';
  T.push(P('tolvas13','Tolva de grano',()=>({x:0,y:0,abierta:3,cerrada:2}),'tolva13',M3));
  T.push(P('tolvas13','Tolva chica (empuja)',()=>({x:0,y:0,chica:1,abierta:2,cerrada:2,empuja:-1}),'tolva13_metal',M3));
  T.push(P('cintas13','Cinta transportadora',()=>({x:0,y:0,w:320,v:-80}),'cinta13',M3));
  T.push(P('barriles13','Lanzador de barriles',()=>({x:0,y:0,period:4,dir:1,r:22}),'@barril_lanzador',M3));
  T.push(P('troncos13','Tronco colgante',()=>({px:0,py:0,len:300,largo:160,amp:.6,period:2.5,w:46}),'tronco13',M3));
  T.push(P('sierras13','Sierra de mesa',()=>({k:'mesa',x:0,y:0,w:100}),'sierra_mesa13',M3));
  T.push(P('sierras13','Sierra vertical',()=>({k:'vertical',x:0,y0:0,y1:280,period:2,r:26}),'disco13',M3));
  T.push(P('sierras13','Sierra en riel',()=>({k:'riel',x0:0,x1:400,y:0,period:3,r:24}),'guia_sierra13',M3));
  for(const a of['frasco13','frasco13_alto','frasco13_grande','frasco13_chico','frasco13_verde'])T.push(P('frascos13',a.replace(/_/g,' '),()=>({x:0,y:0,art:a}),a,M3));
  T.push(P('clemencia','Recorrido de Clemencia',()=>({x0:0,x1:1000,cada:3}),'@clem_camina',M3));
  T.push(P('entrada13','Entrada de las aves',()=>({x:0}),null,M3));
  T.push(P('salida13','Escotilla de salida',()=>({x:0,y:0}),null,M3));
  T.push(P('montes','Montón de grano (hunde)',()=>({x:0,w:380,h:250,art:'grano_monte',blando:'grano'}),'grano_monte',M3));
  T.push(P('montes','Montón de grano chico (hunde)',()=>({x:0,w:290,h:160,art:'grano_chico',blando:'grano'}),'grano_chico',M3));
  T.push(P('slides','Rampa caminable',()=>({x0:0,y0:0,x1:220,y1:180,rampa:1}),'rampa13',M3));
  T.push(P('cepos','Cepo (en altura)',()=>({x:0,y:-200}),'cepo13',M3));
  plat('Pasarela',{x:0,y:0,w:340,h:40,t:'wood',art:'pasarela13'},'pasarela13');plat('Estante (con ménsulas)',{x:0,y:0,w:450,h:20,t:'wood',art:'estante13'},'estante13_tabla');
  plat('Sacos (bloque)',{x:0,y:0,w:60,h:40,t:'crate',art:'saco13'},'saco13');plat('Barriles apilados',{x:0,y:0,w:60,h:150,t:'crate',art:'barriles13'},'barril13_pie');
  plat('Cajas apiladas',{x:0,y:0,w:64,h:128,t:'crate',art:'cajas13'},'caja13_a');
  const M4='Mecánicas · 1.4 Las Vigas Altas';
  T.push(P('tablones14','Tablón flexible',()=>({x:0,y:0,w:200}),'@tablon_flexible14',M4));
  T.push(P('clavos14','Clavos oxidados',()=>({x:0,y:0,w:70}),'clavos14',M4));
  T.push(P('piramides14','Pirámide de barriles',()=>({x:0,y:0,dir:1}),'barril14',M4));
  T.push(P('peldanos14','Peldaño roto',()=>({x:0,y:0,w:54}),'@peldano_roto14',M4));
  T.push(P('granjeros14','Granjeros de abajo (linterna)',()=>({x0:0,x1:900,cada:4}),'haz_linterna14',M4));
  T.push(P('luz14','Luz azul de la salida',()=>({x:0,y:0,r:300}),null,M4));
  T.push(P('vacio14','Línea del vacío',()=>({y:-250}),null,M4));
  T.push(P('sierras13','Sierra en ranura (viga)',()=>({k:'ranura',x0:0,x1:200,y:0,period:3,r:30}),'ranura_sierra14',M4));
  T.push(P('sierras13','Sierra de techo',()=>({k:'techo',x:0,y0:0,y1:135,period:2,r:28}),'@sierra_techo14',M4));
  T.push(P('cuerdas','Gancho colgante',()=>({x:0,y:0,len:150,art:1}),'anclaje14',M4));
  T.push(P('cuerdas','Gancho en riel',()=>({x:0,y:0,len:150,art:1,riel:160,period:3}),'riel_largo14',M4));
  T.push(P('movers','Polea elevadora',()=>({x:0,y:0,w:100,h:18,ax:0,ay:-185,period:4,art14:1,art:'plataforma_corta14',top:-900}),'@polea_elevadora14',M4));
  T.push(P('loose','Tablas podridas',()=>({x:0,y:0,w:58,h:14,delay:.4,vuelve:5,art:'tablas_podridas14'}),'@tablas_podridas14',M4));
  plat('Viga modular',{x:0,y:0,w:400,h:24,t:'wood',art:'viga14'},'viga_modular14');plat('Cornisa',{x:0,y:0,w:300,h:20,t:'wood',art:'cornisa14'},'cornisa14');
  plat('Piso del altillo',{x:0,y:0,w:400,h:20,t:'wood',art:'altillo14'},'plataforma_larga14');
  if(ESC.img.plataforma_tierra13)plat('Plataforma de tierra',{x:0,y:0,w:600,h:60,t:'wood',art:'plataforma_tierra13'},'plataforma_tierra13');}
 T.push(P('cps','Nido de control',()=>({x:0,y:0,w:80}),'nido','Juego'));
 T.push(P('corn','Maíz',()=>({x:0,y:0}),null,'Juego'));
 if(g){T.push(P('items','Huevo dorado',()=>({kind:'huevo',x:0,y:0}),'huevo_dorado','Juego'));T.push(P('items','Pluma dorada',()=>({kind:'pluma',x:0,y:0}),'pluma_dorada','Juego'));}
 T.push(P('signs','Cartel',()=>({x:0,y:0,t:['Nuevo cartel']}),null,'Juego'));
 T.push(P('route','Punto de ruta (IA)',()=>({x:0,y:0}),null,'Juego'));
 for(const k of Object.keys(A.FAUNA))T.push(P('fauna',A.FAUNA[k].name,()=>(k==='fara'?{kind:k,x:0,y:0,sleep:true,top:true}:{kind:k,x:0,y:0}),null,'Animales'));
 if(g){for(const k of Object.keys(ESC.anim).filter(k=>/gallina|pollito|gato|telara/.test(k)))
   T.push(P('amb',k.replace(/_/g,' '),()=>[k,0,0,Math.round(clamp(ESC.anim[k].fw*.55,24,90))],'@'+k,'Animales'));
  T.push(P('lamps','Farol de techo',()=>[0,0,'t'],'@lampara_techo','Luces'));T.push(P('lamps','Lámpara de pared',()=>[0,0,'p'],'@lampara_pared','Luces'));
  T.push(P('deco','Brillo de luz',()=>['luz_radial',0,0,200,0,'',.6,1],'luz_radial','Luces'));T.push(P('deco','Cono de luz',()=>['luz_cono',0,0,220,0,'',.5,1],'luz_cono','Luces'));
  T.push(P('webs','Telaraña',()=>[0,0,80,0],'@telarana_a','Fondo'));
  T.push(P('deco','Viga con soportes',()=>['estructura',0,0,900,0,'fondo'],'estructura','Fondo'));
  T.push(P('fondo','Estructura de vigas (repetida, hasta el piso)',()=>({img:'estructura',y:-905,h:910,par:0}),'estructura','Fondo'));
  T.push(P('fondo','Pared de fondo (repetida)',()=>({img:'pared',y:-1080,h:1120,par:0}),'pared','Fondo'));
  }
 // personajes, sprites y animaciones: en todos los niveles (en los que no son del granero, los del menú y los subidos)
 {const STRUCT=new Set(['pared','estructura','piso','luz_radial','luz_cono','jaula_marco','jaula_malla','jaula_puerta','ventana','contraventana']);
  // sprites (estáticos) y animaciones de TODOS los escenarios, cada uno en su grupo y por nivel; primero los del subnivel abierto
  const escOf=m=>{if(/menu_fondos\//.test(m.src||''))return'Menú principal';const x=/escenarios\/([^/]+)\//.exec(m.src||'');return x?x[1]:'otros';};
  const sub=Lv.sub||'',mine=e=>e.startsWith(sub+' ')?0:1,nom=k=>k.replace(/_/g,' ');
  const escs=[...new Set([...Object.values(ESC.img),...Object.values(ESC.anim)].map(escOf))].sort((a,b)=>mine(a)-mine(b)||a.localeCompare(b));
  const subidos=new Set([...Object.keys((Lv.assets||{}).img||{}),...Object.keys((Lv.assets||{}).anim||{})]);
  // personajes con movimiento: las animaciones que parecen un ser vivo (y todas las que se cargaron desde el editor)
  const VIVO=/gallina|pollito|gato|pisco|clem|rata|raton|perro|pato|cerdo|vaca|camina|corre|walk|run|pajaro|mosca|abeja|mariposa|arana|ave/;
  for(const k of Object.keys(ESC.anim).filter(k=>VIVO.test(k)||subidos.has(k))){const m=ESC.anim[k],w=Math.round(clamp(m.fw*.6,30,160));
   T.push(P('actores',nom(k),()=>({k,x:0,y:0,w,mov:'patrulla',dist:240,vel:70,pausa:.6,toca:'nada',solido:0}),'@'+k,'Personajes con movimiento'));}
  for(const e of escs){
   for(const k of Object.keys(ESC.img).filter(k=>!STRUCT.has(k)&&escOf(ESC.img[k])===e)){const m=ESC.img[k];T.push(P('deco',nom(k),()=>[k,0,0,Math.round(clamp(m.w*.55,20,240))],k,'Sprites · '+e));}
   for(const k of Object.keys(ESC.anim).filter(k=>escOf(ESC.anim[k])===e)){const m=ESC.anim[k];T.push(P('deco',nom(k),()=>[k,0,0,Math.round(clamp(m.fw*.7,30,200))],'@'+k,'Animaciones · '+e));}}}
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
const selHtml=(id,path,v,opts)=>'<select id="'+id+'" data-p="'+path.join('.')+'"'+(typeof(opts[0]&&opts[0][0])==='number'?' data-num="1"':'')+'>'+(opts.some(o=>o[0]===v)?'':'<option value="'+esc(v)+'" selected>'+esc(v)+'</option>')+
 opts.map(([val,lab])=>'<option value="'+esc(val)+'"'+(val===v?' selected':'')+'>'+esc(lab)+'</option>').join('')+'</select>';
const chaserOpts=()=>Object.entries(A.CHASERS||{}).map(([k,K])=>[k,K.name+(K.title?' · '+K.title:'')+' ('+k+')']);
function fieldHtml(path,key,v,lbl,opts){const id='f_'+path.join('_');const L0='<label for="'+id+'">'+esc(lbl||key)+'</label>';
 if(opts==='capa')opts=CAPAS;if(opts==='sprite')opts=[['','—'],...Object.keys(ESC.anim).map(k=>[k,k+' (animado)']),...Object.keys(ESC.img).map(k=>[k,k])];
 if(opts)return L0+selHtml(id,path,v==null?'':v,opts);
 if(key==='chaser'&&path[0]==='L')return L0+selHtml(id,path,v,chaserOpts());
 if(key==='capa')return L0+selHtml(id,path,v||'',CAPAS);
 if(key==='img'&&sel&&sel.k==='fondo')return L0+selHtml(id,path,v,Object.keys(ESC.img).map(k=>[k,k]));
 if(v===null)return L0+'<input type="number" step="any" id="'+id+'" data-p="'+path.join('.')+'" value="" placeholder="auto">';
 if(key==='t'&&typeof v==='string'&&sel&&sel.k==='plats')return L0+'<select id="'+id+'" data-p="'+path.join('.')+'">'+TYPES.map(o=>'<option'+(o===v?' selected':'')+'>'+o+'</option>').join('')+'</select>';
 if((key==='art'||(sel&&(sel.k==='deco'||sel.k==='amb')&&key==='0'))&&L().g11){const opts=sel&&sel.k==='amb'?Object.keys(ESC.anim):artOptions();
  return L0+'<select id="'+id+'" data-p="'+path.join('.')+'">'+(opts.includes(v)?'':'<option selected>'+esc(v)+'</option>')+opts.map(o=>'<option'+(o===v?' selected':'')+'>'+o+'</option>').join('')+'</select>';}
 if(key==='kind'&&sel&&sel.k==='fauna')return L0+'<select id="'+id+'" data-p="'+path.join('.')+'">'+Object.keys(A.FAUNA).map(o=>'<option'+(o===v?' selected':'')+'>'+o+'</option>').join('')+'</select>';
 if(typeof v==='boolean')return L0+'<input type="checkbox" id="'+id+'" data-p="'+path.join('.')+'"'+(v?' checked':'')+'>';
 if(typeof v==='number')return L0+'<input type="number" step="any" id="'+id+'" data-p="'+path.join('.')+'" value="'+v+'">';
 if(typeof v==='string')return L0+'<input type="text" id="'+id+'" data-p="'+path.join('.')+'" value="'+esc(v)+'">';
 if(Array.isArray(v)&&v.every(x=>typeof x==='string'))return L0+'<textarea id="'+id+'" data-p="'+path.join('.')+'" data-lines="1" rows="'+Math.max(2,v.length)+'">'+esc(v.join('\n'))+'</textarea>';
 return L0+'<input type="text" class="json" id="'+id+'" data-p="'+path.join('.')+'" data-json="1" value="'+esc(JSON.stringify(v))+'">';}

/* acciones del perseguidor de este subnivel (L.perseguidor): vacío = como es siempre ese perseguidor */
const CH_CAMPOS=[['spd','velocidad (px/s)','n'],['leap','salto largo','n'],['hop','salto alto','n'],['reach','alcance para atrapar','n'],['up','alcance hacia arriba','n'],
 ['thr','lanza objetos','s'],['thrCd','segundos entre lanzamientos','n'],['lamp','linterna (acelera si los alumbra)','b'],['hook','cayado (engancha de cerca)','b'],
 ['net','red (cuesta soltarse)','b'],['ears','oído (lo atraen los ruidos)','b'],['high','persigue al que va más arriba','b']];
function chaserHtml(Lv){const B=(A.CHASERS||{})[Lv.chaser];if(!B)return'';const o=Lv.perseguidor||{};
 let h='<h4>Acciones del perseguidor: '+esc(B.name)+'</h4><div class="fields">';
 for(const[k,lab,t]of CH_CAMPOS){const id='f_C_'+k,v=o[k];h+='<label for="'+id+'">'+esc(lab)+'</label>';
  if(t==='n')h+='<input type="number" step="any" min="0" id="'+id+'" data-p="C.'+k+'" value="'+(v??'')+'" placeholder="'+(B[k]??'—')+'">';
  else if(t==='b')h+=selHtml(id,['C',k],v===undefined?'':String(v?1:0),[['','normal: '+(B[k]?'sí':'no')],['1','sí'],['0','no']]);
  else h+=selHtml(id,['C',k],v===undefined?'':v===''?'no':String(v),[['','normal: '+(B.thr||'no')],['rodillo','lanza el rodillo'],['no','no lanza']]);}
 return h+'</div><p class="hint">Vacío = como es siempre '+esc(B.short||B.name)+'. Cambia la velocidad, los saltos, el alcance y lo que hace en este subnivel; «▶ Probar» ya lo usa. <button type="button" data-a="chReset">Volver a lo normal</button></p>';}
const subOpts=vac=>[['',vac],...A.LEVELS.filter(l=>l!==L()).map(l=>[l.sub,l.sub+' · '+l.name])];
function renderProps(){const box=$('edProps');
 if(multi.length>1){const kinds={};for(const s of multi)kinds[KIND[s.k].name]=(kinds[KIND[s.k].name]||0)+1;
  box.innerHTML='<h3>'+multi.length+' piezas</h3><p class="hint">'+Object.entries(kinds).map(([n,c])=>esc(n)+' ×'+c).join(' · ')+'</p>'+
   '<h4>Alinear</h4><div class="acts">'+[['l','⇤ izquierda'],['cx','↔ centro'],['r','⇥ derecha'],['t','⤒ arriba'],['cy','↕ medio'],['b','⤓ abajo (base)']].map(([m,n])=>'<button type="button" data-al="'+m+'">'+n+'</button>').join('')+'</div>'+
   (multi.length>2?'<h4>Repartir</h4><div class="acts"><button type="button" data-al="dx">Espacio igual en horizontal</button><button type="button" data-al="dy">Espacio igual en vertical</button></div>':'')+
   '<h4>Capa</h4><div class="acts">'+CAPAS.map(([v,n])=>'<button type="button" data-capa="'+v+'">'+esc(n)+'</button>').join('')+'</div>'+
   '<div class="acts"><button type="button" data-a="dup">Duplicar <kbd>Ctrl D</kbd></button><button type="button" data-a="del" class="danger">Borrar <kbd>Supr</kbd></button><button type="button" data-a="none">Deseleccionar <kbd>Esc</kbd></button></div>'+
   '<p class="hint">Arrastra cualquiera de ellas para moverlas juntas · flechas: mover el grupo · Mayús+clic: quitar o agregar una.</p>';return;}
 if(!sel){const Lv=L();const keys=['name','x0','x1','top','pan','chaser','gap','chase','music','scen','safeFalls','rain','need','notas'];
  const G=Lv.g11,gk=G?[['oscuro','oscuridad del fondo (0–1)',G.oscuro??.4],['elevTop','altura de la polea del elevador',G.elevTop??-634],['swap','segundos entre ventanas (Don Ramiro)',G.swap??3]]:[];
  box.innerHTML='<h3>Subnivel '+esc(Lv.sub)+'</h3><p class="hint">Nada seleccionado: estas son las propiedades del nivel. Haz clic en una pieza para editarla.</p><div class="fields">'+
   keys.map(k=>fieldHtml(['L',k],k,Lv[k]!==undefined?Lv[k]:({gap:2600,chase:1,rain:false,safeFalls:false,need:[]})[k]??'',k==='chaser'?'perseguidor':undefined)).join('')+
   gk.map(([k,l,v])=>fieldHtml(['G',k],k,v,l)).join('')+
   fieldHtml(['L','despues'],'despues',Lv.despues||'','va después de',subOpts('(su lugar de siempre / al final)'))+
   fieldHtml(['L','sigue'],'sigue',Lv.sigue||'','continuación de',subOpts('(ninguno)'))+'</div>'+chaserHtml(Lv)+
   '<p class="hint"><b>perseguidor</b>: quién persigue en este subnivel (Shyru, Zarpas, París, Ranger…). Se guarda con el nivel; «▶ Probar» ya lo usa.</p>'+
   '<p class="hint"><b>va después de</b>: su lugar en la lista de subniveles (solo cambia el orden de los subniveles nuevos; los del juego tienen su lugar fijo). <b>continuación de</b>: de qué subnivel sigue la historia.</p>'+
   '<p class="hint">gap: distancia inicial del perseguidor (por defecto 2600; la dificultad la multiplica). chase: velocidad del perseguidor (1 = normal).</p>'+
   '<p class="hint">Piezas: '+kindsFor(Lv).map(K=>{const n=K.list(Lv).length;return n&&!K.one?K.name+' '+n:'';}).filter(Boolean).join(' · ')+'</p>';return;}
 const K=KIND[sel.k],o=selObj();if(!o){box.innerHTML='';return;}
 let h='<h3>'+esc(K.name)+(K.one?'':' <small>#'+(sel.i+1)+' de '+K.list(L()).length+'</small>')+'</h3><div class="fields">';
 if(Array.isArray(o)){const n=Math.max(o.length,(K.tuple||[]).length);for(let i=0;i<n;i++){const v=o[i]!==undefined?o[i]:K.tdef?K.tdef[i]:'';
   h+=fieldHtml(['S',String(i)],String(i),v,(K.tuple||[])[i]||String(i),(K.topts||{})[i]);}}
 else{const fo=K.fopts||{};for(const k of Object.keys(o))if(!K.campos||K.campos.includes(k))h+=fieldHtml(['S',k],k,o[k],undefined,fo[k]);
  for(const [k,d] of Object.entries(K.extra||{}))if(!(k in o))h+=fieldHtml(['S',k],k,d,undefined,fo[k]);
  if(['plats','boxes','fragile','movers'].includes(K.id)&&L().g11&&!('art' in o))h+=fieldHtml(['S','art'],'art','');}
 h+='</div><div class="acts">'+(fija(K)?'':'<button type="button" data-a="dup">Duplicar <kbd>Ctrl D</kbd></button><button type="button" data-a="del" class="danger">Borrar <kbd>Supr</kbd></button>')+
  (K.one&&capaOf(K,o)===null?'':'<button type="button" data-a="bottom" title="Al fondo de su capa (Inicio)">⤓ Al fondo</button><button type="button" data-a="back" title="Un puesto atrás (Re Pág)">Atrás</button><button type="button" data-a="front" title="Un puesto adelante (Av Pág)">Adelante</button><button type="button" data-a="top" title="Al frente de su capa (Fin)">⤒ Al frente</button>')+
  '<button type="button" data-a="focus">Centrar <kbd>F</kbd></button>'+
  (K.id==='plats'||K.id==='route'||K.bg?'':'<button type="button" data-a="col" title="Bloque invisible a la medida de la pieza: las aves chocan con ella">＋ Colisión</button><button type="button" data-a="colTop" title="Solo se puede pisar por arriba">＋ Colisión (pisar)</button>')+
  (K.id==='deco'?'<button type="button" class="go" data-a="mover" title="La convierte en un personaje u objeto que se mueve">🏃 Darle movimiento</button>':'')+
  (K.id==='actores'?'<button type="button" data-a="adeco" title="Vuelve a ser decoración quieta">Quitar movimiento</button>':'')+'</div>';
 if(capaOf(K,o)!==null)h+='<p class="hint"><b>capa</b>: «fondo» detrás de todo · «normal» con las piezas · «sobre» encima de plataformas y mecanismos · «frente» tapa a las aves (postes, vigas delanteras) · «tope» encima de todo, sin la oscuridad del nivel. Atrás/Adelante ordena entre las de su tipo; si ya está en la punta, la pasa a la capa siguiente (así queda delante o detrás de cualquier otra pieza).</p>';
 if(K.id==='fondo')h+='<p class="hint">Imagen repetida a lo ancho del nivel. par = paralaje (0 = quieta con el mundo, 0,3 = lejana). x desplaza el patrón. Arrástrala en vertical o usa las flechas.</p>';
 if(K.id==='lamps')h+='<p class="hint">El círculo punteado es su luz en la oscuridad. Radio vacío = el de siempre; 0 = sin luz.</p>';
 if(K.id==='deco')h+='<p class="hint">Estírala libre con las asas (Mayús en una esquina: mantiene la proporción). <b>choca</b>: que las aves no la atraviesen (bloque entero) o que solo se pueda pisar arriba. brillo 1 suma la imagen como luz. opacidad 0–1.</p>';
 if(K.id==='actores')h+='<p class="hint"><b>k</b>: su animación (o imagen) · <b>kq</b>: la que usa cuando se detiene. <b>mov</b>: cómo se mueve; <b>dist</b> cuánto (px) y <b>vel</b> qué tan rápido (px/s); <b>pausa</b>: segundos en cada punta. <b>toca</b>: qué les hace a las aves. <b>solido</b>: se puede pisar (las lleva encima). <b>espejo</b>: mira al revés (izquierda/derecha). <b>a</b>: opacidad 0–1. <b>brillo</b>: 1 suma la imagen como luz. Estíralo con las asas para cambiar su tamaño. La línea rosada es su recorrido.</p>';
 if(K.id==='tolvas13')h+='<p class="hint">La tolva y su chorro son piezas separadas: al mover la tolva, el chorro va con ella. Para alinear o estirar el chorro, haz clic sobre el grano (pieza «Chorro de grano»).</p>';
 if(K.id==='chorros13')h+='<p class="hint">El chorro es un solo hilo continuo. Arrástralo para alinearlo bajo la boca de la tolva (cx, cy), estíralo a lo ancho para engrosarlo (cw) y sube o baja el borde de abajo para decidir dónde cae el grano (fin vacío = hasta lo primero que haya debajo).</p>';
 if(K.extra&&'quieto' in K.extra)h+='<p class="hint"><b>quieto</b>: la pieza se queda donde está aunque su mecánica la mueva (no la empujan, no oscila, no se desliza). Sigue chocando y, si es peligrosa, sigue haciendo daño.</p>';
 if(K.extra&&'solido' in K.extra&&K.id!=='actores')h+='<p class="hint"><b>solido</b>: que las aves choquen con ella (bloque entero) o que solo se pueda pisar arriba.</p>';
 if(K.id==='amb')h+='<p class="hint"><b>choca</b>: que las aves no lo atraviesen. <b>quieta</b>: deja la animación detenida en el primer cuadro. <b>espejo</b>: míralo al revés (izquierda/derecha). <b>opacidad</b> 0–1 y <b>brillo</b> (1 = suma luz). Estíralo con las asas para cambiar su tamaño.</p>';
 if(K.id==='plats'&&o.art==='none')h+='<p class="hint">Bloque invisible: choca pero no se dibuja (para encajar colisiones con el arte).</p>';
 if(K.id==='movers')h+='<p class="hint">ax / ay: cuánto se desplaza desde su posición (la línea punteada). Arrastra el <b>círculo morado</b> para cambiar hasta dónde llega. period: segundos de ida y vuelta.</p>';
 if(K.id==='actores')h+='<p class="hint">Arrastra el <b>círculo morado</b> para cambiar hasta dónde llega su recorrido.</p>';
 if(K.auto)h+='<p class="hint">Pieza detectada sola (sin tipo propio en el editor): se mueve, se estira si tiene ancho o alto, y todos sus valores se cambian aquí. El contorno es aproximado.</p>';
 if(K.id==='fragile')h+='<p class="hint">sync: cuántas aves deben golpear a la vez. Sin sync son tablas que se rompen por celdas.</p>';
 box.innerHTML=h;}
function renderPropsLive(){if(!sel)return;const o=selObj();if(!o)return;for(const el of $('edProps').querySelectorAll('input[type=number]')){const p=el.dataset.p.split('.');if(p[0]!=='S'||document.activeElement===el)continue;const v=o[p[1]];if(typeof v==='number')el.value=v;}}
function onField(el){if(el.dataset.p.startsWith('C.'))return onChaser(el);const p=el.dataset.p.split('.'),tgt=p[0]==='L'?L():p[0]==='G'?L().g11:selObj(),k=p[1];if(!tgt)return;let v;
 if(Array.isArray(tgt)){const K=KIND[sel.k];while(tgt.length<+k)tgt.push(K.tdef?K.tdef[tgt.length]:null);}
 if(el.type==='checkbox')v=el.checked;else if(el.type==='number'){if(el.value===''&&el.placeholder==='auto'){v=null;}else{v=parseFloat(el.value);if(!isFinite(v))return;}}
 else if(el.tagName==='SELECT'&&el.dataset.num)v=+el.value;
 else if(el.tagName==='SELECT'&&k==='capa'){if(el.value)tgt.capa=el.value;else delete tgt.capa;commit();renderLayers();return;}
 else if(el.dataset.lines)v=el.value.split('\n').filter(s=>s.trim()!=='');
 else if(el.dataset.json){try{v=JSON.parse(el.value);}catch(e){el.classList.add('bad');return;}el.classList.remove('bad');}
 else v=el.value;
 if((k==='art'||(p[0]==='L'&&(k==='despues'||k==='sigue')))&&v===''){delete tgt[k];}else tgt[k]=v;commit();}

function onChaser(el){const Lv=L(),k=el.dataset.p.slice(2),o=Lv.perseguidor||{};let v=el.value;
 if(v===''){delete o[k];}else if(el.type==='number'){v=parseFloat(v);if(!isFinite(v)||v<0)return;o[k]=v;}else if(k==='thr')o[k]=v==='no'?'':v;else o[k]=+v;
 if(Object.keys(o).length)Lv.perseguidor=o;else delete Lv.perseguidor;commit();}
// decoración ⇄ personaje con movimiento
function toActor(){const o=selObj();if(!o||sel.k!=='deco')return;const Lv=L(),h=o[8]||o[3]*ar(o[0]);
 const a={k:o[0],x:r0(o[1]+o[3]/2),y:r0(o[2]+h),w:o[3],h:o[8]||0,mov:'patrulla',dist:240,vel:70,pausa:.6,toca:'nada',solido:o[9]||0,espejo:!!o[4]};if(o[5])a.capa=o[5];if((o[6]??1)!==1)a.a=o[6];if(o[7])a.brillo=1;
 KIND.deco.list(Lv).splice(sel.i,1);(Lv.actores=Lv.actores||[]).push(a);sel={k:'actores',i:Lv.actores.length-1};multi=[];commit();renderProps();renderLayers();
 toast('Ahora se mueve: elige el recorrido (mov), la distancia y la velocidad en el panel · la línea rosada es su recorrido',5000);}
function toDeco(){const o=selObj();if(!o||sel.k!=='actores')return;const Lv=L(),w=o.w||60,h=o.h||w*ar(o.k);
 const d=[o.k,r0(o.x-w/2),r0(o.y-h),w,o.espejo?1:0,o.capa||'',o.a??1,o.brillo?1:0,o.h||0,o.solido||0];
 Lv.actores.splice(sel.i,1);KIND.deco.list(Lv).push(d);sel={k:'deco',i:KIND.deco.list(Lv).length-1};multi=[];commit();renderProps();renderLayers();toast('Volvió a ser decoración quieta');}
/* ---------- panel de capas ---------- */
let tab='piezas';
function focusSel(){if(!sel)return;const o=selObj();if(!o)return;const r=KIND[sel.k].get(o);A.cam.x=KIND[sel.k].bg?A.cam.x:r.x+r.w/2;A.cam.y=r.y+r.h/2;}
// de atrás hacia adelante, como los dibuja el juego
const DRAW_ORDER=['fondo','webs','lamps','cage','amb','win','perches','lever','exitLever','pit','deco','bars','signs','plats','movers','fragile','gates','cps','goal','ladders','corn','bales','boxes','fauna','loose','pull','cwA','cwB','sack','hook','rake','items','cat','covers','lamp','nest5','wet','route'];
function renderLayers(){if(tab!=='capas')return;const box=$('edLayers'),Lv=L();
 const ks=kindsFor(Lv).sort((a,b)=>{const ia=DRAW_ORDER.indexOf(a.id),ib=DRAW_ORDER.indexOf(b.id);return(ia<0?99:ia)-(ib<0?99:ib);});
 const cnt={fondo:0,sobre:0,frente:0,tope:0};for(const K of ks)if(K.capaIdx!==undefined||(K.extra&&'capa' in K.extra))K.list(Lv).forEach(o=>{const c=capaOf(K,o);if(c)cnt[c]++;});
 let h='<p class="hint">De atrás hacia adelante: <b>capas de fondo</b> → piezas en capa «fondo» ('+cnt.fondo+') → escenario → capa «sobre» ('+cnt.sobre+') → aves → capa «frente» ('+cnt.frente+') → «tope» ('+cnt.tope+').<br><b>Doble clic</b> en un espacio vacío del lienzo elige la capa de fondo que está ahí (estructura o pared): se arrastra en vertical y en horizontal y se estira con las asas.<br>👁 oculta los contornos y evita tocarlas · 🔒 se ven pero no se seleccionan en el lienzo · clic en una pieza la selecciona (Mayús: varias).</p>';
 for(const K of ks){const arr=K.list(Lv);if(K.onlyRoute&&!arr.length)continue;
  h+='<div class="lrow'+(hid[K.id]?' off':'')+'"><button type="button" class="lname" data-lk="'+K.id+'" data-act="open"><i style="background:'+K.color+'"></i>'+(open[K.id]?'▾ ':'▸ ')+esc(K.name)+' <small>'+arr.length+'</small></button>'+
   '<button type="button" class="ic'+(hid[K.id]?' on':'')+'" data-lk="'+K.id+'" data-act="eye" title="Ocultar / mostrar">'+(hid[K.id]?'◌':'👁')+'</button>'+
   '<button type="button" class="ic'+(lock[K.id]?' on':'')+'" data-lk="'+K.id+'" data-act="lock" title="Bloquear / desbloquear">'+(lock[K.id]?'🔒':'🔓')+'</button>'+
   (K.one||arr.length<2?'':'<button type="button" class="ic" data-lk="'+K.id+'" data-act="all" title="Seleccionar todas">▣</button>')+'</div>';
  if(open[K.id])h+='<div class="litems">'+arr.map((o,i)=>{const it={k:K.id,i,o},c=capaOf(K,o);
   return'<button type="button" data-lk="'+K.id+'" data-act="item" data-i="'+i+'" class="'+(isSel(it)?'on':'')+'">'+(i+1)+'. '+esc(label(it))+(c?' <em>'+c+'</em>':'')+'</button>';}).join('')+'</div>';}
 box.innerHTML=h;}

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
#edPal{left:8px;top:var(--edTop,52px);bottom:8px;width:262px;display:flex;flex-direction:column;padding:8px}
#edPal input{width:100%;margin-bottom:6px}#edPalList,#edLayers{overflow:auto;flex:1}
#edPal .tabs{display:flex;gap:4px;margin-bottom:6px}#edPal .tabs button{flex:1}
#edPal[data-tab=capas] #edFind,#edPal[data-tab=capas] #edPalList,#edPal[data-tab=piezas] #edLayers{display:none}
#edLayers .hint{font-size:11.5px;color:#c9a97a;margin:0 0 6px}
#edLayers .lrow{display:flex;gap:3px;align-items:center;margin:2px 0}#edLayers .lrow.off{opacity:.5}
#edLayers .lname{flex:1;text-align:left;display:flex;align-items:center;gap:5px;overflow:hidden;white-space:nowrap}#edLayers .lname small{opacity:.7;margin-left:auto}
#edLayers .lname i{display:inline-block;width:9px;height:9px;border-radius:2px;flex:none}
#edUI #edLayers button.ic{padding:2px 5px;font-size:11px}
#edLayers .litems{display:flex;flex-direction:column;gap:2px;margin:2px 0 6px 14px}
#edUI #edLayers .litems button{text-align:left;font-size:11.5px;padding:2px 6px;background:#2e1c0e;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#edUI #edLayers .litems button.on{background:#7a5a10}#edLayers em{font-style:normal;color:#9ad0ff;font-size:10.5px}
#edProps h4{margin:10px 0 4px;font:400 14px 'Lilita One',system-ui;color:#ffd24a}
#edPal h4{margin:8px 0 4px;font:400 15px 'Lilita One',system-ui;color:#ffd24a}
#edPal .grid{display:grid;grid-template-columns:1fr 1fr 1fr;gap:4px}
#edPal .grid button{display:flex;flex-direction:column;align-items:center;gap:2px;padding:4px 2px;font-size:10.5px;line-height:1.1}
#edPal .grid button span{max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#edPal i.th{display:block;width:52px;height:40px;background:center/contain no-repeat}#edPal i.sw{display:block;width:52px;height:40px;background:repeating-linear-gradient(45deg,#6b4a2a 0 6px,#4a2f18 6px 12px);border-radius:4px}
#edProps{right:8px;top:var(--edTop,52px);width:280px;max-height:calc(100vh - var(--edTop,52px) - 8px);overflow:auto;padding:10px}
#edProps h3{margin:0 0 6px;font:400 19px 'Lilita One',system-ui;color:#ffd24a}#edProps h3 small{font:600 12px Nunito,system-ui;color:#c9a97a}
#edProps .fields>select,#edProps .fields>input[type=text],#edProps .fields>input[type=number],#edProps .fields>textarea{width:100%;box-sizing:border-box}
#edProps .fields{display:grid;grid-template-columns:minmax(60px,40%) minmax(0,1fr);gap:4px 8px;align-items:center}#edProps label{color:#e6c79a;font-size:12px;word-break:break-word}
#edProps textarea{resize:vertical}#edProps .acts{display:flex;flex-wrap:wrap;gap:5px;margin-top:10px}#edProps .hint{font-size:12px;color:#c9a97a;margin:6px 0}
#edUI kbd{font:700 10px monospace;background:#1b0f07;border:1px solid #6b4a2a;border-radius:3px;padding:0 3px;margin-left:3px;opacity:.85}
#edToast{position:fixed;left:50%;bottom:20px;translate:-50% 0;z-index:40;background:rgba(20,12,6,.95);border:1px solid #ffd24a;border-radius:10px;padding:8px 14px;max-width:min(760px,90vw);opacity:0;pointer-events:none;transition:opacity .2s}
#edToast.on{opacity:1}
#edBackBtn{position:fixed;right:78px;top:14px;z-index:40}
#edUpBtn{width:100%;margin-bottom:6px}
#edUp{display:none;position:fixed;inset:0;z-index:45;background:rgba(0,0,0,.55);align-items:center;justify-content:center}#edUp.on{display:flex}
#edUp>.edPanel{position:relative;width:min(420px,92vw);max-height:92vh;overflow:auto;padding:14px 16px}#edUp h3{margin:0 0 8px;font:400 20px 'Lilita One',system-ui;color:#ffd24a}
#edUp canvas{position:static;inset:auto;z-index:auto;display:block;width:100%;height:auto;max-height:220px;object-fit:contain;background:repeating-conic-gradient(#2e1c0e 0 25%,#3a2414 0 50%) 0 0/20px 20px;border:1px solid #6b4a2a;border-radius:8px;margin:6px 0}
#edUp .fields{display:grid;grid-template-columns:minmax(0,45%) minmax(0,1fr);gap:5px 8px;align-items:center}#edUp .fields input[type=number]{width:70px}
#edUp .hint{font-size:12px;color:#c9a97a;margin:4px 0}#edUp .acts{display:flex;gap:6px;margin-top:10px}
#edNew{display:none;position:fixed;inset:0;z-index:45;background:rgba(0,0,0,.55);align-items:center;justify-content:center}#edNew.on{display:flex}
#edNew>.edPanel{position:relative;width:min(560px,94vw);max-height:92vh;overflow:auto;padding:14px 16px}#edNew h3{margin:0 0 8px;font:400 20px 'Lilita One',system-ui;color:#ffd24a}
#edNew .fields{display:grid;grid-template-columns:minmax(0,38%) minmax(0,1fr);gap:6px 8px;align-items:center}#edNew .hint{font-size:12px;color:#c9a97a;margin:6px 0}#edNew .acts{display:flex;gap:6px;margin-top:12px}
#edNew .tpls{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:6px;margin:6px 0;max-height:240px;overflow:auto}#edNew .tpls button{text-align:left;padding:6px 8px}#edNew .tpls button small{display:block;opacity:.75;font-weight:600}
#edHelp{display:none;position:fixed;inset:0;z-index:50;background:rgba(0,0,0,.6);align-items:center;justify-content:center}#edHelp.on{display:flex}
#edHelp>div{background:#1f130a;border:1px solid #ffd24a;border-radius:12px;padding:16px 22px;max-width:640px;columns:2;column-gap:28px;font-size:13px}
#edHelp h3{column-span:all;margin:0 0 8px;font:400 22px 'Lilita One',system-ui;color:#ffd24a}#edHelp p{margin:3px 0;break-inside:avoid}`;
 document.head.appendChild(css);
 const ui=document.createElement('div');ui.id='edUI';ui.innerHTML=`
<div id="edBar" class="edPanel"><b>Editor de escenarios</b>
 <select id="edLevel" title="Subnivel"></select><button type="button" class="go" id="edNewBtn" title="Crear un subnivel nuevo desde cero o desde un ejemplo">＋ Nuevo subnivel</button>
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
<div id="edPal" class="edPanel" data-tab="piezas"><div class="tabs"><button type="button" data-tab="piezas" class="on">Piezas</button><button type="button" data-tab="capas">Capas</button></div>
 <button type="button" class="go" id="edUpBtn" title="Agrega una imagen o una animación tuya al proyecto (o arrástrala al escenario)">⬆ Cargar sprite o animación</button>
 <input type="text" id="edFind" placeholder="Buscar pieza…"><div id="edPalList"></div><div id="edLayers"></div></div>
<div id="edProps" class="edPanel"></div>
<div id="edUp"><div class="edPanel"><h3>Cargar sprite o animación</h3>
 <input type="file" id="upFile" accept="image/png,image/webp,image/jpeg" multiple>
 <p class="hint">Una imagen = sprite estático o una tira de cuadros en horizontal. Varias imágenes = los cuadros de una animación (en orden de nombre).</p>
 <canvas id="upPrev" width="360" height="200"></canvas><p id="upInfo" class="hint"></p>
 <div class="fields"><label for="upKey">nombre</label><input type="text" id="upKey">
 <label for="upTipo">tipo</label><select id="upTipo"><option value="img">sprite estático</option><option value="anim">animación</option></select>
 <label for="upN" id="upNRow">cuadros en la tira <input type="number" id="upN" min="1" value="1"></label><span></span>
 <label for="upFps" id="upFpsRow">cuadros por segundo <input type="number" id="upFps" min="1" max="30" value="8"></label><span></span>
 <label for="upMax">tamaño máximo (px)</label><input type="number" id="upMax" min="16" value="1024">
 <label for="upTrim">recortar bordes vacíos</label><input type="checkbox" id="upTrim" checked>
 <label for="upUso">al terminar</label><select id="upUso"><option value="deco">ponerlo como decoración</option><option value="actor">ponerlo como personaje con movimiento</option><option value="plat">ponerlo como plataforma (choca)</option><option value="nada">solo dejarlo en la paleta</option></select></div>
 <div class="acts"><button type="button" class="go" id="upSave">Guardar en el proyecto</button><button type="button" id="upCancel">Cancelar</button></div>
 <p class="hint">La primera vez el navegador pide la carpeta del proyecto (Run-Rooster-Run). Después del sprite, pulsa 💾 Guardar para que el nivel lo registre.</p></div></div>
<div id="edNew"><div class="edPanel"><h3>Nuevo subnivel</h3>
 <p class="hint">Empieza con un lienzo vacío, con un ejemplo o con una copia de un subnivel que ya existe. Después lo editas como cualquier otro y lo guardas con 💾.</p>
 <div class="tpls" id="nvTpls"></div>
 <div class="fields">
 <label for="nvSub">número</label><input type="text" id="nvSub" placeholder="p. ej. 2.3">
 <label for="nvName">nombre</label><input type="text" id="nvName" placeholder="p. ej. La Pocilga">
 <label for="nvScen">escenario</label><input type="text" id="nvScen" placeholder="Escenario 2: El Corral y el Lodazal">
 <label for="nvAfter">va después de</label><select id="nvAfter"></select>
 <label for="nvSigue">continuación de</label><select id="nvSigue"></select>
 <label for="nvChaser">perseguidor</label><select id="nvChaser"></select>
 <label for="nvLargo">largo (px)</label><input type="number" id="nvLargo" value="4000" min="1200" step="100"></div>
 <p class="hint" id="nvInfo"></p>
 <div class="acts"><button type="button" class="go" id="nvOk">Crear y abrir</button><button type="button" id="nvCancel">Cancelar</button></div></div></div>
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
<p><b>Mayús+clic</b> sumar/quitar de la selección · <b>Mayús+arrastrar</b> en vacío: caja de selección · <b>Ctrl+A</b> todo</p>
<p><b>Av Pág / Re Pág</b> un puesto adelante/atrás · <b>Fin / Inicio</b> al frente / al fondo de su capa</p>
<p>Pestaña <b>Capas</b>: ocultar 👁, bloquear 🔒, elegir piezas de la lista y las capas de fondo (pared, vigas con soportes).</p>
<p><b>P</b> probar desde el inicio · <b>Mayús+P</b> probar donde está el ratón · <b>Esc</b> vuelve al editor</p>
<p><b>Ctrl+S</b> guardar en <code>niveles/</code>. Mientras no guardes, el borrador queda en este navegador.</p>
<p>Paleta: clic en una pieza y luego clic en el escenario para ponerla (<b>Mayús</b> para poner varias).</p>
<p><b>⬆ Cargar sprite</b> (o arrastrar una imagen al escenario): agrega tu imagen o animación al proyecto.</p>
<p><b>Mayús</b> en la esquina al estirar: mantiene la proporción. Decoración: <b>🏃 Darle movimiento</b> y <b>choca</b> en el panel.</p></div></div>`;
 document.body.appendChild(ui);document.body.classList.add('edOn');
 $('edLevel').innerHTML=A.LEVELS.map((l,i)=>'<option value="'+i+'">'+esc((l.sub?l.sub+' · ':'')+l.name)+'</option>').join('');
 $('edLevel').addEventListener('change',e=>{openLevel(+e.target.value);e.target.blur();});
 $('edNewBtn').onclick=nvOpen;$('nvCancel').onclick=()=>$('edNew').classList.remove('on');$('nvOk').onclick=nvCrear;
 $('nvTpls').addEventListener('click',e=>{const b=e.target.closest('button[data-tp]');if(!b)return;nvTpl=b.dataset.tp;nvPintar();});
 $('nvSigue').addEventListener('change',()=>{const v=$('nvSigue').value;if(v){$('nvAfter').value=v;const l=A.LEVELS.find(q=>q.sub===v);if(l)$('nvScen').value=l.scen||$('nvScen').value;}});
 $('edTest').onclick=()=>test(false);$('edTestHere').onclick=()=>{mouse.in=false;test(true);};
 $('edUndo').onclick=doUndo;$('edRedo').onclick=doRedo;$('edGrid').onclick=()=>setGrid(grid===1?10:grid===10?35:1);
 $('edMag').onclick=()=>{magnet=!magnet;syncBar();};$('edRoute').onclick=()=>{showRoute=!showRoute;syncBar();};$('edLabels').onclick=()=>{showLabels=!showLabels;syncBar();};
 $('edSave').onclick=save;$('edExport').onclick=exportJson;$('edImport').onclick=()=>$('edFile').click();
 $('edFile').onchange=e=>{const f=e.target.files[0];if(f)importFile(f);e.target.value='';};
 $('edDiscard').onclick=discard;$('edHelpBtn').onclick=()=>$('edHelp').classList.toggle('on');$('edHelp').onclick=()=>$('edHelp').classList.remove('on');
 $('edExit').onclick=()=>{if(cur!==base[L().sub]&&!confirm('Hay cambios sin guardar en archivo (el borrador queda en el navegador). ¿Salir al juego?'))return;location.hash='';location.reload();};
 $('edBackBtn').onclick=()=>back();
 $('edFind').addEventListener('input',renderPalette);
 $('edUpBtn').onclick=()=>upOpen();$('upCancel').onclick=upClose;$('upSave').onclick=upSave;$('upFile').onchange=e=>{if(e.target.files.length)upFiles(e.target.files);e.target.value='';};
 for(const id of['upTipo','upN','upMax','upTrim'])$(id).addEventListener('change',()=>{upSync();upPreview();});$('upFps').addEventListener('input',upPreview);
 // arrastrar imágenes al escenario abre el mismo cuadro
 addEventListener('dragover',e=>{if(A.state==='edit'&&e.dataTransfer&&[...e.dataTransfer.types].includes('Files'))e.preventDefault();});
 addEventListener('drop',e=>{if(A.state!=='edit'||!e.dataTransfer||!e.dataTransfer.files.length)return;e.preventDefault();upOpen(e.dataTransfer.files);});
 $('edPalList').addEventListener('click',e=>{const b=e.target.closest('button[data-t]');if(!b)return;const T=TPL[+b.dataset.t];placing=placing&&placing.k===T.k&&placing.name===T.name?null:T;sel=placing?null:sel;renderPalette();renderProps();
  if(placing)toast('Haz clic en el escenario para poner «'+T.name+'» (Mayús+clic para poner varias · Esc cancela)');});
 $('edProps').addEventListener('change',e=>{if(e.target.dataset.p)onField(e.target);});
 $('edProps').addEventListener('click',e=>{const al=e.target.closest('button[data-al]');if(al)return align(al.dataset.al);
  const cp=e.target.closest('button[data-capa]');if(cp)return capaAll(cp.dataset.capa);
  const a=e.target.closest('button[data-a]');if(!a)return;const k=a.dataset.a;
  if(k==='dup')dup();else if(k==='del')del();else if(k==='back')order(-1);else if(k==='front')order(1);else if(k==='bottom')order(-1e9);else if(k==='top')order(1e9);
  else if(k==='none'){sel=null;multi=[];renderProps();renderLayers();}
  else if(k==='focus'&&sel)focusSel();else if(k==='mover')toActor();else if(k==='adeco')toDeco();else if(k==='chReset'){delete L().perseguidor;commit();renderProps();}else if(k==='col')addCol(false);else if(k==='colTop')addCol(true);});
 // pestañas del panel izquierdo: piezas (paleta) / capas
 $('edPal').addEventListener('click',e=>{const tb=e.target.closest('button[data-tab]');if(tb){tab=tb.dataset.tab;$('edPal').dataset.tab=tab;for(const b of $('edPal').querySelectorAll('button[data-tab]'))b.classList.toggle('on',b.dataset.tab===tab);renderLayers();return;}});
 $('edLayers').addEventListener('click',e=>{const b=e.target.closest('[data-lk]');if(!b)return;const id=b.dataset.lk,act=b.dataset.act;
  if(act==='eye'){hid[id]=!hid[id];if(!hid[id])delete hid[id];if(hid[id]&&sel&&sel.k===id){sel=null;multi=[];renderProps();}saveVis();}
  else if(act==='lock'){lock[id]=!lock[id];if(!lock[id])delete lock[id];saveVis();}
  else if(act==='open'){open[id]=!open[id];}
  else if(act==='item'){const i=+b.dataset.i;if(e.shiftKey&&sel){if(!multi.length)multi=[sel];const it={k:id,i},j=multi.findIndex(s=>same(s,it));if(j>=0)multi.splice(j,1);else multi.push(it);if(multi.length<2)multi=[];sel=multi[multi.length-1]||it;}
   else{multi=[];sel={k:id,i};focusSel();}renderProps();}
  else if(act==='all'){multi=KIND[id].list(L()).map((o,i)=>({k:id,i}));sel=multi[multi.length-1]||null;if(multi.length<2)multi=[];renderProps();}
  renderLayers();});
 syncBar();
 const fit=()=>document.body.style.setProperty('--edTop',($('edBar').getBoundingClientRect().bottom+6)+'px');addEventListener('resize',fit);fit();setTimeout(fit,300);}

/* ---------- cargar sprites y animaciones desde el editor ----------
   La copia para el juego (webp recortada y reducida) va a prototipo-html/escenarios/<escenario>/juego/editor/ y el
   original a arte/escenarios/<escenario>/editor/ (prototipo-html es público: los originales no van ahí). El sprite se
   registra en el nivel («assets») y aparece en la paleta: hay que Guardar el nivel para que quede. */
const UP={files:[],bms:[],out:null,raf:0};
const claveDe=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/\.[a-z0-9]+$/,'').replace(/[^a-z0-9]+/g,'_').replace(/^_+|_+$/g,'').slice(0,40)||'sprite';
function carpetaNivel(){const sub=L().sub||'';for(const m of[...Object.values(ESC.img),...Object.values(ESC.anim)]){const x=/escenarios\/([^/]+)\//.exec(m.src||'');if(x&&x[1].startsWith(sub+' '))return x[1];}
 return(sub+' '+(L().name||'nivel')).trim();}
const idb=()=>new Promise((res,rej)=>{const q=indexedDB.open('rrr-editor',1);q.onupgradeneeded=()=>q.result.createObjectStore('h');q.onsuccess=()=>res(q.result);q.onerror=()=>rej(q.error);});
const idbGet=async k=>{const db=await idb();return new Promise(r=>{const t=db.transaction('h').objectStore('h').get(k);t.onsuccess=()=>r(t.result);t.onerror=()=>r(null);});};
const idbSet=async(k,v)=>{const db=await idb();return new Promise(r=>{const t=db.transaction('h','readwrite');t.objectStore('h').put(v,k);t.oncomplete=()=>r();t.onerror=()=>r();});};
let repoDir=null;
// carpeta del proyecto (Run-Rooster-Run): se elige una vez y el navegador la recuerda
async function getRepo(){if(!window.showDirectoryPicker)return null;
 if(!repoDir){try{repoDir=await idbGet('repo');}catch(e){}}
 if(repoDir){try{if((await repoDir.queryPermission({mode:'readwrite'}))==='granted'||(await repoDir.requestPermission({mode:'readwrite'}))==='granted')return repoDir;}catch(e){}}
 const d=await showDirectoryPicker({id:'rr-repo',mode:'readwrite'});
 const has=async n=>{try{await d.getDirectoryHandle(n);return true;}catch(e){return false;}};
 if(!(await has('prototipo-html')))throw new Error('Elige la carpeta del proyecto (Run-Rooster-Run): la que tiene prototipo-html y arte.');
 repoDir=d;try{await idbSet('repo',d);}catch(e){}return d;}
async function writeIn(root,parts,name,blob){let d=root;for(const p of parts)d=await d.getDirectoryHandle(p,{create:true});
 const f=await d.getFileHandle(name,{create:true}),w=await f.createWritable();await w.write(blob);await w.close();}
function alphaBox(c){const W=c.width,H=c.height,d=c.getContext('2d').getImageData(0,0,W,H).data;let x0=W,y0=H,x1=-1,y1=-1;
 for(let y=0;y<H;y++)for(let x=0;x<W;x++)if(d[(y*W+x)*4+3]>8){if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;}return x1<0?null:[x0,y0,x1+1,y1+1];}
// arma la imagen final: un cuadro (estática) o una tira horizontal de cuadros iguales (animada), recortada y reducida
function upBuild(){const anim=$('upTipo').value==='anim',n=anim&&UP.bms.length===1?Math.max(1,+$('upN').value|0):1,trim=$('upTrim').checked,mx=Math.max(16,+$('upMax').value|0);
 const fr=[];for(const b of UP.bms){const fw=Math.floor(b.width/n);for(let i=0;i<n;i++){const c=document.createElement('canvas');c.width=fw;c.height=b.height;c.getContext('2d').drawImage(b,i*fw,0,fw,b.height,0,0,fw,b.height);fr.push(c);}}
 if(!fr.length)return null;let box=[0,0,fr[0].width,fr[0].height];
 if(trim){let u=null;for(const c of fr){const b=alphaBox(c);if(b)u=u?[Math.min(u[0],b[0]),Math.min(u[1],b[1]),Math.max(u[2],b[2]),Math.max(u[3],b[3])]:b;}if(u)box=u;}
 const bw=box[2]-box[0],bh=box[3]-box[1],k=Math.min(1,mx/Math.max(bw,bh)),fw=Math.max(1,Math.round(bw*k)),fh=Math.max(1,Math.round(bh*k));
 const out=document.createElement('canvas');out.width=fw*(anim?fr.length:1);out.height=fh;const g=out.getContext('2d');g.imageSmoothingQuality='high';
 (anim?fr:fr.slice(0,1)).forEach((c,i)=>g.drawImage(c,box[0],box[1],bw,bh,i*fw,0,fw,fh));
 return{cv:out,anim,n:anim?fr.length:1,fw,fh};}
function upPreview(){cancelAnimationFrame(UP.raf);const pv=$('upPrev'),g=pv.getContext('2d');UP.out=UP.bms.length?upBuild():null;const O=UP.out;
 $('upInfo').textContent=O?(O.anim?O.n+' cuadros de '+O.fw+' × '+O.fh+' px':O.fw+' × '+O.fh+' px')+' · irá a escenarios/'+carpetaNivel()+'/':'Elige una imagen (o varias: serán los cuadros de una animación).';
 const loop=t=>{g.clearRect(0,0,pv.width,pv.height);if(O){const f=O.anim?Math.floor(t/1000*(+$('upFps').value||8))%O.n:0,s=Math.min(pv.width/O.fw,pv.height/O.fh,2);
   g.drawImage(O.cv,f*O.fw,0,O.fw,O.fh,(pv.width-O.fw*s)/2,(pv.height-O.fh*s)/2,O.fw*s,O.fh*s);}if(O&&O.anim)UP.raf=requestAnimationFrame(loop);};UP.raf=requestAnimationFrame(loop);}
async function upFiles(files){UP.files=[...files].filter(f=>/^image\//.test(f.type));if(!UP.files.length)return toast('Eso no es una imagen (PNG, WebP o JPG)');
 UP.files.sort((a,b)=>a.name.localeCompare(b.name,undefined,{numeric:true}));
 try{UP.bms=await Promise.all(UP.files.map(f=>createImageBitmap(f)));}catch(e){return toast('No se pudo leer la imagen: '+e.message);}
 const b=UP.bms[0],guess=UP.bms.length>1?UP.bms.length:Math.max(1,Math.round(b.width/b.height));
 $('upKey').value=claveDe(UP.files[0].name.replace(/[_-]?\d+(\.[a-z]+)$/i,'$1'));
 $('upTipo').value=UP.bms.length>1||guess>=3?'anim':'img';$('upN').value=UP.bms.length>1?1:guess;$('upMax').value=$('upTipo').value==='anim'?320:1024;upSync();upPreview();}
function upSync(){const a=$('upTipo').value==='anim';$('upNRow').style.display=a&&UP.bms.length<=1?'':'none';$('upFpsRow').style.display=a?'':'none';}
function upOpen(files){$('edUp').classList.add('on');if(files)upFiles(files);else{UP.bms=[];UP.files=[];upPreview();}}
function upClose(){$('edUp').classList.remove('on');cancelAnimationFrame(UP.raf);}
async function upSave(){const O=UP.out;if(!O)return toast('Primero elige la imagen');let k=claveDe($('upKey').value||'sprite');
 while(ESC.img[k]||ESC.anim[k])k=k.replace(/_(\d+)$/,'')+'_'+((+(/_(\d+)$/.exec(k)||[0,1])[1])+1);
 const carp=carpetaNivel(),webName=(O.anim?'anim_':'')+k,blob=await new Promise(r=>O.cv.toBlob(r,'image/webp',.9)),ext=blob.type==='image/webp'?'.webp':'.png';
 const src='escenarios/'+carp+'/juego/editor/'+webName+ext;let where='';
 try{const R=await getRepo();
  if(R){await writeIn(R,['prototipo-html','escenarios',carp,'juego','editor'],webName+ext,blob);
   for(let i=0;i<UP.files.length;i++){const f=UP.files[i],e=(/\.[a-z0-9]+$/i.exec(f.name)||['.png'])[0].toLowerCase();await writeIn(R,['arte','escenarios',carp,'editor'],k+(UP.files.length>1?'_'+String(i).padStart(2,'0'):'')+e,f);}
   where='Guardado en prototipo-html/'+src+' (original en arte/escenarios/'+carp+'/editor/).';}
  else{download(webName+ext,blob,blob.type);where='Tu navegador no deja escribir en carpetas: se descargó '+webName+ext+'. Cópialo a prototipo-html/escenarios/'+carp+'/juego/editor/ y el original a arte/escenarios/'+carp+'/editor/.';}}
 catch(e){if(e&&e.name==='AbortError')return;return toast('No se pudo guardar: '+(e.message||e),6000);}
 const Lv=L(),As=Lv.assets=Lv.assets||{};
 if(O.anim)(As.anim=As.anim||{})[k]={src,n:O.n,fw:O.fw,fh:O.fh,fps:+$('upFps').value||8};else(As.img=As.img||{})[k]={src,w:O.fw,h:O.fh};
 A.reloadAssets();const uso=$('upUso').value,w=Math.round(clamp(O.fw*.6,30,400));commit();renderPalette();upClose();
 if(uso==='deco')placing=P('deco',k,()=>[k,0,0,w],null,'');
 else if(uso==='actor')placing=P('actores',k,()=>({k,x:0,y:0,w,mov:'patrulla',dist:240,vel:70,pausa:.6,toca:'nada',solido:0}),null,'');
 else if(uso==='plat')placing=P('plats',k,()=>({x:0,y:0,w,h:Math.round(w*O.fh/O.fw),t:'wood',art:k}),null,'');
 sel=null;renderProps();toast(where+(placing?' Haz clic en el escenario para ponerlo.':'')+' Pulsa 💾 Guardar para que el nivel lo registre.',8000);}
/* ---------- arranque ---------- */
window.RR_NIVELES_ORIG=Object.assign({},window.RR_NIVELES||{});
A.register(ED);build();openLevel(A.levelIdx||0);
toast('Editor de escenarios · H para ver los atajos · los cambios se guardan como borrador hasta que pulses Guardar',4200);
// pruebas automáticas
window.RREditor={get sel(){return sel;},select:(k,i)=>{sel=k?{k,i}:null;renderProps();},items,commit,undo:doUndo,redo:doRedo,snap,fileText,test,back,openLevel,KINDS,
 place:(ti,x,y)=>{placing=templates()[ti];place(x,y,false);},templates,
 // para js/editor-menu.js (fondos del menú principal)
 getRepo,writeIn,download,toast};
})();
