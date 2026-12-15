/* Run! Rooster Run! — lógica principal del prototipo: menús, selección, partida, cuerda, IA y HUD (antes dentro de index.html).
   Se carga al final del <body>, después de los módulos de js/, así que el DOM ya existe. Partes nuevas: en un archivo propio de js/. */
{
'use strict';
const cv=document.getElementById('game');let ctx=cv.getContext('2d');
let W=0,H=0,DPR=1;
const ASPECTS={libre:0,'16:9':16/9,'16:10':1.6,'21:9':21/9,'4:3':4/3},RES_H={auto:0,'720':720,'900':900,'1080':1080,'1440':1440,'2160':2160};
function resize(){if(window.RR_FIT)RR_FIT();const Z=window.RR_Z||1,v=RRConfig.settings.video,ar=ASPECTS[v.aspect]||0;const vv=window.visualViewport;let bw=Math.round((vv?vv.width:innerWidth)/Z),bh=Math.round((vv?vv.height:innerHeight)/Z);if(ar){if(bw/bh>ar)bw=Math.round(bh*ar);else bh=Math.round(bw/ar);}
 W=bw;H=bh;cv.style.width=bw+'px';cv.style.height=bh+'px';cv.style.left=Math.round((innerWidth/Z-bw)/2)+'px';cv.style.top=Math.round((innerHeight/Z-bh)/2)+'px';
 const rh=RES_H[v.res]||0;DPR=rh?Math.max(.4,Math.min(3,rh/bh)):Math.min(window.RR_MOBILE?1.5:2,(window.devicePixelRatio||1)*(window.RR_MOBILE?Math.min(1,Math.max(screen.width,screen.height)/Math.max(innerWidth,innerHeight)):1)*Z);cv.width=Math.round(W*DPR);cv.height=Math.round(H*DPR);}
resize();addEventListener('resize',resize);if(window.visualViewport)visualViewport.addEventListener('resize',resize);

/* ---------- constantes ---------- */
const G=1800,R=18,JUMP=680,SPEED=270,LETHAL=1150,REST=70,MAXL=150,MINL=46,STAMINA=0.8,GLIDE_VY=140,K_SPRING=22,C_DAMP=3,MAX_HANG=3,DT=1/240,CHASE_SPD=.9; // CHASE_SPD: escala global de la velocidad de los perseguidores
const OUT='#1b1b1b';
const clamp=(v,a,b)=>v<a?a:v>b?b:v;
const PCOLORS=['#2f7bff','#ff3b3b','#22b35b','#a04dff','#ff8a00','#00b8c8'];
const ROPE_COLS=['#e8322b','#2f6fd6','#3fae49','#ffcf3f'];
const ok=im=>!!im&&(im instanceof HTMLCanvasElement||(im.complete&&im.naturalWidth>0));
const BLOOD_MAX=200;
const loadImg=src=>{const im=new Image();im.src=src;return im;};

/* ---------- personajes ---------- */
/* aves con animación completa (tools/sprites/preparar_aves.py): sprites/<ave>/<ave>_<accion>_<n>.png + manifiesto.
   Las acciones que aún no tienen dibujo se toman de otra parecida (ANIM_ALT), así un ave puede estrenar sprites por partes. */
const ANIM_ALT={hang:['glider','fall','idle'],reel:['grab','hold','idle'],climb:['climb_down','hang','jump','idle'],climb_down:['climb'],
 scared:['fall','idle'],pushed:['fall','scared','idle'],hit:['push','grab','ability'],push:['grab','hold','run'],grab:['push','hold','idle'],
 hold:['grab','idle'],glider:['flap','jump','fall'],flap:['glider'],jump:['glider','fall','idle'],fall:['jump','idle'],sleep:['gesto','lengua','lazo','idle'],ability2:['ability','hit','idle'],
 ability:['hit','push','idle'],explodes:['fall','scared'],bend:['hold']};
function seqAnims(ave,M){const A={};for(const k in M){const m=M[k];A[k]=Array.from({length:m.n},(_,i)=>({src:`sprites/${ave}/${ave}_${k}_${i+1}.png`,w:m.w,h:m.h,cx:m.cx,clean:true}));}
 const fill=(k,seen=new Set())=>{if(A[k])return A[k];seen.add(k);for(const b of ANIM_ALT[k]||[])if(!seen.has(b)){const r=fill(b,seen);if(r)return r;}return null;};
 for(const k of Object.keys(ANIM_ALT))if(!A[k])A[k]=fill(k)||A.idle;
 A.hang=A.hang.map(f=>({...f,rx:f.rx===undefined?.5:f.rx}));
 if(M.fall&&M.fall.n<=6)A.fallAir=A.fall.slice(0,4); // los últimos cuadros de 'fall' son el golpe contra el suelo
 return{idle:A.idle[0],anims:A};}
const DEFS=[
 {name:'Nugget',role:'Pollito bebé',wing:'#ffe56e',col:'#ffd83d',fullAnim:true,frames:seqAnims('nugget',{"idle":{"n":6,"w":36.4,"h":48.0,"cx":0.466},"gesto":{"n":6,"w":39.5,"h":48.0,"cx":0.48},"sleep":{"n":6,"w":40.7,"h":48.0,"cx":0.444},"run":{"n":8,"w":40.9,"h":48.0,"cx":0.555},"jump":{"n":6,"w":40.2,"h":59.0,"cx":0.452},"glider":{"n":6,"w":61.0,"h":38.5,"cx":0.524},"flap":{"n":6,"w":59.0,"h":37.7,"cx":0.483},"fall":{"n":6,"w":48.0,"h":44.7,"cx":0.499},"land":{"n":6,"w":47.4,"h":48.0,"cx":0.52},"climb":{"n":6,"w":36.8,"h":48.0,"cx":0.491},"climb_down":{"n":6,"w":36.4,"h":48.0,"cx":0.487},"hang":{"n":6,"w":40.3,"h":48.0,"cx":0.486},"reel":{"n":6,"w":48.0,"h":39.9,"cx":0.401},"hold":{"n":8,"w":41.5,"h":48.0,"cx":0.534},"grab":{"n":6,"w":46.0,"h":48.0,"cx":0.472},"push":{"n":6,"w":48.0,"h":47.2,"cx":0.482},"hit":{"n":6,"w":48.0,"h":42.3,"cx":0.474},"charge":{"n":6,"w":63.8,"h":38.7,"cx":0.533},"pushed":{"n":6,"w":48.0,"h":47.4,"cx":0.463},"scared":{"n":6,"w":48.0,"h":47.8,"cx":0.449},"explodes":{"n":6,"w":47.8,"h":48.0,"cx":0.537},"ability":{"n":8,"w":48.0,"h":46.6,"cx":0.477},"ability2":{"n":8,"w":43.9,"h":48.0,"cx":0.48}})},
 {name:'Rocko',role:'Gallo de pelea',wing:'#3d332d',col:'#2e2723',fullAnim:true,frames:seqAnims('rocko',{"idle":{"n":6,"w":40.6,"h":66.6,"cx":0.519},"gesto":{"n":6,"w":41.2,"h":64.7,"cx":0.516},"run":{"n":8,"w":48.1,"h":58.9,"cx":0.499},"jump":{"n":6,"w":51.1,"h":57.2,"cx":0.487},"glider":{"n":6,"w":54.9,"h":53.8,"cx":0.486},"fall":{"n":6,"w":56.7,"h":55.4,"cx":0.49},"climb":{"n":6,"w":33.5,"h":57.6,"cx":0.49},"hang":{"n":6,"w":41.5,"h":47.2,"cx":0.452},"reel":{"n":6,"w":46.3,"h":40.6,"cx":0.459},"hold":{"n":8,"w":45.8,"h":54.1,"cx":0.469},"grab":{"n":6,"w":53.4,"h":56.3,"cx":0.438},"push":{"n":6,"w":41.2,"h":50.1,"cx":0.482},"hit":{"n":6,"w":48.2,"h":54.3,"cx":0.461},"pushed":{"n":6,"w":51.3,"h":52.7,"cx":0.443},"scared":{"n":6,"w":45.9,"h":56.3,"cx":0.471},"explodes":{"n":6,"w":42.8,"h":57.1,"cx":0.498},"ability":{"n":8,"w":56.2,"h":53.5,"cx":0.519},"ability2":{"n":8,"w":51.2,"h":52.5,"cx":0.45}})},
 {name:'Cluck',role:'Pollo clásico',wing:'#f4ecdb',col:'#fffaf0',frames:{idle:{src:'sprites/cluck.png',w:66,h:66,cx:.486},
  run:[{src:'sprites/cluck_run1.png',w:51,h:57,cx:.516},{src:'sprites/cluck_run2.png',w:51,h:57,cx:.515}],
  air:{src:'sprites/cluck_air.png',w:55.8,h:54.3,cx:.478},anchor:{src:'sprites/cluck_anchor.png',w:49.8,h:51.8,cx:.475},
  push:(()=>{const f=[{src:'sprites/cluck_push1.png',w:67.2,h:49.6,cx:0.471},{src:'sprites/cluck_push2.png',w:56.5,h:51.1,cx:0.466},{src:'sprites/cluck_push3.png',w:51.6,h:59.0,cx:0.485},{src:'sprites/cluck_push4.png',w:50.9,h:62.3,cx:0.503}];return[f[0],f[1],f[2],f[3],f[2],f[1]];})(),pull:{src:'sprites/cluck_pull.png',w:68.4,h:62,cx:.36},gas:{src:'sprites/cluck_gas.png',w:67.5,h:65,cx:.6}}},
 {name:'Pico',role:'Pollo criollo',wing:'#93652a',col:'#a8742f',fullAnim:true,frames:seqAnims('pico',{"idle":{"n":6,"w":45.2,"h":56.3,"cx":0.492},"gesto":{"n":6,"w":45.0,"h":52.4,"cx":0.453},"run":{"n":8,"w":45.9,"h":55.6,"cx":0.537},"jump":{"n":6,"w":48.4,"h":71.9,"cx":0.509},"flap":{"n":6,"w":54.2,"h":54.9,"cx":0.51},"fall":{"n":6,"w":56.5,"h":57.2,"cx":0.477},"explodes":{"n":6,"w":53.9,"h":47.3,"cx":0.485},"climb":{"n":6,"w":52.2,"h":63.7,"cx":0.492},"hang":{"n":6,"w":47.1,"h":55.6,"cx":0.461},"reel":{"n":6,"w":53.5,"h":56.8,"cx":0.434},"hold":{"n":8,"w":57.5,"h":55.4,"cx":0.48},"grab":{"n":6,"w":49.0,"h":46.4,"cx":0.451},"push":{"n":6,"w":62.6,"h":62.1,"cx":0.475},"hit":{"n":6,"w":53.5,"h":52.8,"cx":0.48},"pushed":{"n":6,"w":55.8,"h":56.1,"cx":0.475},"scared":{"n":6,"w":47.5,"h":55.6,"cx":0.508},"ability2":{"n":8,"w":46.1,"h":55.4,"cx":0.521}})},
 {name:'Cumbre',role:'Pollo alpinista',wing:'#dfe3e8',col:'#eef0f2',fullAnim:true,frames:seqAnims('cumbre',{"idle":{"n":6,"w":53.2,"h":57.0,"cx":0.474},"lazo":{"n":6,"w":70.7,"h":58.1,"cx":0.452},"run":{"n":8,"w":52.0,"h":57.0,"cx":0.507},"jump":{"n":6,"w":55.2,"h":57.0,"cx":0.507},"glider":{"n":6,"w":55.4,"h":57.0,"cx":0.501},"fall":{"n":6,"w":55.6,"h":57.0,"cx":0.476},"hold":{"n":6,"w":57.0,"h":52.2,"cx":0.482},"grab":{"n":6,"w":57.0,"h":52.7,"cx":0.484},"push":{"n":6,"w":57.0,"h":48.9,"cx":0.411},"ability":{"n":8,"w":57.0,"h":51.6,"cx":0.447},"ability2":{"n":6,"w":57.9,"h":47.3,"cx":0.362},"explodes":{"n":6,"w":56.3,"h":57.0,"cx":0.478},"hang":{"n":6,"w":46.1,"h":57.0,"cx":0.416},"reel":{"n":6,"w":57.0,"h":52.2,"cx":0.426},"hit":{"n":6,"w":55.4,"h":57.0,"cx":0.435},"pushed":{"n":6,"w":73.0,"h":59.1,"cx":0.497},"climb":{"n":6,"w":39.8,"h":57.0,"cx":0.507},"climb_down":{"n":6,"w":39.4,"h":55.0,"cx":0.488},"scared":{"n":6,"w":54.1,"h":57.0,"cx":0.464}})},
 {name:'Sparky',role:'Pollo ciborg',wing:'#dde2e7',col:'#f1f3f5',fullAnim:true,frames:(()=>{const M={"idle":{"n":8,"w":49.0,"h":63.7,"cx":0.541},"sleep":{"n":8,"w":56.1,"h":61.9,"cx":0.532},"run":{"n":8,"w":53.2,"h":62.1,"cx":0.553},"jump":{"n":8,"w":62.1,"h":64.5,"cx":0.517},"glider":{"n":8,"w":62.4,"h":62.9,"cx":0.481},"fall":{"n":8,"w":62.4,"h":59.0,"cx":0.484},"explodes":{"n":8,"w":63.7,"h":61.1,"cx":0.496},"bend":{"n":8,"w":48.0,"h":59.5,"cx":0.533},"push":{"n":8,"w":63.4,"h":63.4,"cx":0.499},"hold":{"n":8,"w":61.1,"h":60.3,"cx":0.476},"ability":{"n":8,"w":60.0,"h":64.0,"cx":0.505},"grab":{"n":6,"w":71.5,"h":62.1,"cx":0.458},"scared":{"n":6,"w":54.5,"h":65.0,"cx":0.515},"climb":{"n":6,"w":51.9,"h":63.2,"cx":0.495},"climb_down":{"n":6,"w":49.3,"h":62.4,"cx":0.505},"pushed":{"n":6,"w":61.9,"h":58.7,"cx":0.514},"charge":{"n":6,"w":63.4,"h":60.0,"cx":0.528},"hit":{"n":6,"w":68.5,"h":63.7,"cx":0.467},"reel":{"n":6,"w":67.1,"h":64.7,"cx":0.466},"hang":{"n":6,"w":60.8,"h":66.3,"cx":0.511}},A={}; // acciones que llegaron después (tools/sprites/preparar_aves.py sparky)
  for(const k in M){const m=M[k];A[k]=Array.from({length:m.n},(_,i)=>({src:`sprites/sparky/sparky_${k}_${i+1}.png`,w:m.w,h:m.h,cx:m.cx,clean:true}));}A.hang=A.hang.map(f=>({...f,rx:.5}));Object.defineProperty(A,'_swing',{value:true}); // no enumerable: framesOf solo recorre cuadros // colgando de la cuerda: la cuerda sale de la cabeza
  return{idle:A.idle[0],anims:A};})()},
];
/* ---------- plantel v5: aves dibujadas por código (hasta que tengan sprites) ---------- */
DEFS.push(
 {name:'Clara',role:'Gallina clásica',wing:'#e9dfcc',col:'#fbf6ec',look:{sp:'hen',body:'#fbf6ec',wing:'#e9dfcc',comb:'#e0302a',tail:'#e9dfcc',acc:['bandana']}},
 {name:'Nube',role:'Gallina sedosa',wing:'#f4f4f4',col:'#fbfbfb',fullAnim:true,frames:(()=>{const S=.177,mk=(a,i,w,h)=>({src:`sprites/nube/nube_${a}_${i}.png`,w:+(w*S).toFixed(1),h:+(h*S).toFixed(1),cx:.5,clean:true}),seq=(a,w,h)=>[1,2,3,4,5,6,7,8].map(i=>mk(a,i,w,h));const idle=seq('idle',270,374),run=seq('run',299,327),air=seq('air',309,324);return{idle:idle[0],idleAnim:idle,run:run,air:air[3],airAnim:air};})()},
 {name:'Sombra',role:'Gallina táctica',wing:'#2f3550',col:'#22263a',fullAnim:true,frames:seqAnims('sombra',{"idle":{"n":6,"w":51.1,"h":59.8,"cx":0.495},"gesto":{"n":6,"w":46.8,"h":57.4,"cx":0.468},"run":{"n":8,"w":45.7,"h":49.5,"cx":0.486},"glider":{"n":6,"w":57.6,"h":52.8,"cx":0.522},"fall":{"n":6,"w":59.1,"h":58.8,"cx":0.465},"climb":{"n":6,"w":39.1,"h":59.8,"cx":0.517},"climb_down":{"n":6,"w":38.3,"h":61.2,"cx":0.486},"hang":{"n":6,"w":48.4,"h":52.8,"cx":0.41},"reel":{"n":6,"w":57.9,"h":46.9,"cx":0.461},"hold":{"n":8,"w":53.1,"h":51.6,"cx":0.49},"grab":{"n":6,"w":48.9,"h":43.6,"cx":0.44},"push":{"n":6,"w":53.6,"h":42.6,"cx":0.477},"hit":{"n":6,"w":57.1,"h":54.3,"cx":0.457},"pushed":{"n":6,"w":57.4,"h":55.2,"cx":0.489},"scared":{"n":6,"w":50.0,"h":51.6,"cx":0.502},"explodes":{"n":6,"w":61.0,"h":58.8,"cx":0.482},"ability":{"n":6,"w":44.1,"h":55.0,"cx":0.532},"ability2":{"n":6,"w":60.5,"h":51.1,"cx":0.499}})},
 {name:'Chispa',role:'Pollita acróbata',wing:'#ffe56e',col:'#ffd83d',fullAnim:true,frames:seqAnims('chispa',{"idle":{"n":6,"w":46.3,"h":50.0,"cx":0.498},"run":{"n":6,"w":44.5,"h":49.0,"cx":0.543},"jump":{"n":6,"w":47.2,"h":55.9,"cx":0.495},"glider":{"n":6,"w":49.2,"h":41.7,"cx":0.511},"fall":{"n":6,"w":45.5,"h":48.6,"cx":0.47},"explodes":{"n":6,"w":48.6,"h":49.4,"cx":0.492},"hold":{"n":6,"w":37.6,"h":42.5,"cx":0.446},"reel":{"n":6,"w":37.8,"h":44.5,"cx":0.464},"hang":{"n":6,"w":42.7,"h":45.5,"cx":0.473},"climb":{"n":6,"w":33.9,"h":48.0,"cx":0.507},"climb_down":{"n":6,"w":37.4,"h":47.0,"cx":0.497},"push":{"n":6,"w":47.8,"h":43.9,"cx":0.527},"grab":{"n":6,"w":47.8,"h":45.3,"cx":0.464},"hit":{"n":6,"w":50.2,"h":45.9,"cx":0.506},"pushed":{"n":6,"w":48.0,"h":45.1,"cx":0.502},"scared":{"n":6,"w":48.2,"h":47.4,"cx":0.498},"ability":{"n":6,"w":46.5,"h":45.3,"cx":0.518},"ability2":{"n":6,"w":51.2,"h":43.3,"cx":0.443}})},
 {name:'Bunker',role:'Gallo rudo',wing:'#6e2c14',col:'#8a3a1c',look:{sp:'rooster',body:'#8a3a1c',wing:'#6e2c14',comb:'#d42a1e',tail:'#4a1e0e',acc:['vest','brow'],sc:1.1}},
 {name:'Bandido',role:'Gallo malandrín',wing:'#c96a18',col:'#e8892a',look:{sp:'rooster',body:'#e8892a',wing:'#c96a18',comb:'#d42a1e',tail:'#a8481a',acc:['cap','chain']}},
 {name:'Kira',role:'Gallina punk',wing:'#3a3d46',col:'#4b4f5a',look:{sp:'hen',body:'#4b4f5a',wing:'#3a3d46',comb:'#e0338f',tail:'#30333b',acc:['mohawk','collar','brow']}},
 {name:'Tango',role:'Gallo tropical',wing:'#2a7de1',col:'#f08a24',look:{sp:'rooster',body:'#f08a24',wing:'#2a7de1',comb:'#e0302a',tail:'#1fa38a',acc:['tropic']}},
 {name:'Miel',role:'Gallina tierna',wing:'#f5b58a',col:'#ffc9a0',look:{sp:'hen',body:'#ffc9a0',wing:'#f5b58a',comb:'#ff8fa3',tail:'#f2a987',acc:['bow','scarf']}},
 {name:'Yema',role:'Pollita de cascarón',wing:'#ffe98a',col:'#ffe14a',look:{sp:'chick',body:'#ffe14a',wing:'#ffe98a',acc:['eggshell']}},
 {name:'Capitán Cuack',role:'Pato aviador',wing:'#e6e1d6',col:'#f4f1ea',fullAnim:true,frames:seqAnims('cuack',{"idle":{"n":6,"w":44.3,"h":57.0,"cx":0.477},"run":{"n":6,"w":44.3,"h":59.0,"cx":0.51},"jump":{"n":6,"w":47.6,"h":59.7,"cx":0.493},"glider":{"n":6,"w":71.0,"h":49.3,"cx":0.5},"fall":{"n":6,"w":55.8,"h":51.5,"cx":0.48},"explodes":{"n":6,"w":65.4,"h":45.9,"cx":0.495},"hold":{"n":6,"w":58.9,"h":52.1,"cx":0.444},"reel":{"n":6,"w":61.4,"h":47.0,"cx":0.455},"hang":{"n":6,"w":41.8,"h":58.9,"cx":0.505},"climb":{"n":6,"w":37.2,"h":58.9,"cx":0.489},"climb_down":{"n":6,"w":40.9,"h":66.7,"cx":0.491},"push":{"n":6,"w":54.4,"h":52.0,"cx":0.508},"grab":{"n":6,"w":46.7,"h":53.4,"cx":0.456},"hit":{"n":6,"w":57.7,"h":50.0,"cx":0.502},"pushed":{"n":6,"w":48.6,"h":53.4,"cx":0.477},"scared":{"n":6,"w":42.7,"h":56.7,"cx":0.478},"ability":{"n":6,"w":63.1,"h":50.1,"cx":0.479},"ability2":{"n":6,"w":57.0,"h":56.5,"cx":0.456}})},
 {name:'Maestro Pluma',role:'Faisán sabio',wing:'#7a4a1e',col:'#a2281e',look:{sp:'pheasant',body:'#a2281e',head:'#e8b62a',wing:'#7a4a1e',tail:'#b07a2a',acc:['cloak','glasses','beard','cane']}},
 {name:'Compa Rey',role:'Faisán vallenatero',wing:'#c7891e',col:'#b0241c',look:{sp:'pheasant',body:'#b0241c',head:'#e8a82a',wing:'#c7891e',tail:'#9a6a24',acc:['vueltiao']}},
 {name:'Diva Esmeralda',role:'Pavo real',wing:'#0f7f8c',col:'#12a39a',look:{sp:'peacock',body:'#12a39a',head:'#1580c4',wing:'#0f7f8c',acc:['lashes']}},
 {name:'Perla',role:'Sedosa kunoichi',wing:'#f4f4f4',col:'#fbfbfb',look:{sp:'silkie',body:'#fbfbfb',face:'#4c5466',acc:['robe','kunais']}},
 {name:'Minho',role:'Gallo idol',wing:'#ece6da',col:'#fbf8f2',fullAnim:true,frames:seqAnims('minho',{"idle":{"n":6,"w":52.8,"h":64.0,"cx":0.486},"run":{"n":6,"w":48.3,"h":58.7,"cx":0.534},"jump":{"n":5,"w":55.3,"h":65.7,"cx":0.507},"glider":{"n":6,"w":61.5,"h":53.1,"cx":0.492},"fall":{"n":6,"w":57.1,"h":55.6,"cx":0.485},"explodes":{"n":6,"w":61.7,"h":62.0,"cx":0.487},"hold":{"n":6,"w":50.0,"h":62.0,"cx":0.488},"reel":{"n":6,"w":47.5,"h":62.0,"cx":0.449},"hang":{"n":6,"w":46.7,"h":62.0,"cx":0.482},"climb":{"n":6,"w":34.8,"h":62.0,"cx":0.499},"climb_down":{"n":6,"w":55.9,"h":57.7,"cx":0.5},"push":{"n":6,"w":62.0,"h":47.2,"cx":0.505},"grab":{"n":6,"w":62.0,"h":49.8,"cx":0.478},"hit":{"n":6,"w":71.3,"h":50.2,"cx":0.483},"pushed":{"n":6,"w":74.4,"h":50.3,"cx":0.508},"scared":{"n":6,"w":56.4,"h":58.4,"cx":0.492},"ability":{"n":6,"w":62.2,"h":62.2,"cx":0.464},"ability2":{"n":6,"w":62.2,"h":62.2,"cx":0.453}})},
 {name:'Tifón',role:'Sedoso peleador',wing:'#3c3f48',col:'#4a4e58',look:{sp:'silkie',body:'#4a4e58',face:'#2a2d34',acc:['brow','bandana']}}, // v8: ave 23
);
/* habilidades activas (F / Shift der. / Y). cd = recarga en s; ch = cargas que se recargan en cada nido */
const AB={
 lanzar:{n:'Lanzamiento',d:'la cuerda lo lanza muy alto',cd:4},
 embestida:{n:'Embestida',d:'carga que rompe tablas podridas y tumba al perseguidor',cd:4},
 cacareo:{n:'Cacareo de ánimo',d:'recarga el aleteo de todos y +25 % de velocidad 4 s',cd:12},
 picotazo:{n:'Picotazo',d:'aturde al perseguidor de cerca y suelta al atrapado',cd:3},
 piolet:{n:'Piolet',d:'se ancla donde esté, incluso en el aire, 4 s (aguanta 6)',cd:6},
 hackeo:{n:'Hackeo',d:'abre pestillos a distancia; si no hay, micro-propulsión',cd:5},
 reagrupar:{n:'¡Reagrupen!',d:'recoge la cuerda y junta a la bandada',cd:9},
 planeo:{n:'Planeo sereno',d:'3,5 s planeando sin gastar aleteo',cd:8},
 tensor:{n:'Tensor',d:'tirón seco: atrae a sus vecinos y los arranca del perseguidor',cd:5},
 doble:{n:'Doble salto',d:'un salto extra en el aire',cd:1.2},
 muro:{n:'Guardaespaldas',d:'3,5 s inamovible: el perseguidor rebota aturdido',cd:10},
 ganzua:{n:'Ganzúa',d:'abre pestillos de cerca o le roba el sombrero al perseguidor',cd:5},
 pogo:{n:'Pisotón punk',d:'cae en picada: rompe tablas y aturde alrededor',cd:3},
 remolino:{n:'Remolino tropical',d:'impulso vertical enorme',cd:5},
 abrazo:{n:'Abrazo',d:'+20 % de sangre al grupo',ch:1},
 rodar:{n:'Rodar',d:'rueda rápido en su cascarón (pasa gateras)',cd:4},
 granada:{n:'Granada de utilería',d:'rompe tablas y pestillos, aturde 3 s',ch:2},
 vision:{n:'Visión del sabio',d:'revela rutas secretas y calma el péndulo',cd:12},
 acordeon:{n:'Parranda',d:'4 s de aleteo infinito para todos',cd:14},
 pose:{n:'Pose deslumbrante',d:'distrae al perseguidor 3 s aunque esté lejos',cd:10},
 kunai:{n:'Kunai',d:'clava un escalón en la pared, activa palancas o aturde',ch:3},
 coreo:{n:'Coreografía',d:'toda la bandada salta a la vez y más alto',cd:6},
};
/* Las dos habilidades de cada ave según el Documento Maestro v10 (Hab. 1 = movilidad/cuerda, Hab. 2 = utilidad/nivel).
   act = cuál de las dos es la habilidad activa (F) del prototipo; pas = cuál cubre su pasiva; la que no esté en
   ninguna de las dos se muestra como «próximamente» (aún no está programada). */
const DOC_AB={
 Nugget:{h:[['Salto Péndulo','peso pluma: sus aliados lo lanzan con la cuerda al doble de altura'],['Refugio en Cascarón','entra en ductos estrechos y se esconde del cono de luz']],act:1,pas:2},
 Rocko:{h:[['Tirón Explosivo','jala la cuerda con potencia para subir rápido a los compañeros colgados'],['Golpe de Espolón','rompe cajas frágiles y barricadas y aturde a los perseguidores cercanos']],act:2,pas:1},
 Cluck:{h:[['Cacareo Energizante','recarga al instante la estamina de aleteo de todos los aliados en la cuerda'],['Impulso de Líder','equilibra el balanceo del grupo y da un micro-impulso al saltar juntos']],act:1},
 Pico:{h:[['Agarre Campesino','tracción total: no resbala en barro, charcos de leche ni rampas'],['Sombrero Paracaídas','despliega su sombrero en el aire para planear y amortiguar la caída']],pas:1},
 Cumbre:{h:[['Mosquetón Fijo','se clava en madera o roca como ancla inamovible para balancear al grupo'],['Cuerda Elástica Extra','suelta carrete extra (+25 % de cuerda) para rescates y repisas lejanas']],act:1},
 Sparky:{h:[['Turbo Estático','propulsión eléctrica en el aire al agotar el aleteo'],['Pulso PEM','descarga que desactiva cercas eléctricas, pestillos y linternas']],act:2,pas:1},
 Clara:{h:[['Paso Ágil','más velocidad y recarga rápida'],['Salto de Relevo','impulsa hacia arriba al aliado que pise su espalda']],pas:1},
 Nube:{h:[['Planeo de Algodón','caída ultralenta, ideal con viento'],['Colchón de Plumas','amortigua las caídas altas del grupo sin daño']],act:1},
 Sombra:{h:[['Mochila Propulsora','impulso vertical extra al saltar'],['Huevos Podridos','lanza huevos que paralizan a los enemigos unos segundos']]},
 Chispa:{h:[['Doble Brincos','salto acrobático extra en el aire y acceso por huecos'],['Tirón Rápido','recoge maíz y objetos a distancia con la cuerda']],act:1},
 Bunker:{h:[['Ancla de Hierro','resiste tirones, viento y embestidas'],['Embestida Pesada','empuja solo barriles y pacas de 2 aves']],act:1,pas:2},
 Bandido:{h:[['Carrera Furtiva','sprint lateral veloz'],['Ganzúa Rápida','abre portones y jaulas sin activar palancas lejanas']],act:2,pas:1},
 Kira:{h:[['Salto de Pared','rebota entre muros verticales'],['Grito Rebelde','onda sonora que rompe tablas flojas y espanta a los animales']],pas:1},
 Tango:{h:[['Aleteo Ascendente','impulso extra en el primer aleteo'],['Danza de Plumas','corriente de aire que eleva a los aliados cercanos']],pas:1},
 Miel:{h:[['Lazo Amortiguador','suaviza los tirones bruscos de la cuerda'],['Cura Dulce','regenera la sangre de los aliados']],act:2,pas:1},
 Yema:{h:[['Escudo de Cáscara','absorbe 1 impacto sin daño'],['Rodar Veloz','se encoge en su huevo para cruzar tramos bajos']],act:2,pas:1},
 'Tifón':{h:[['Guardia Firme','inmune al retroceso por golpes y rastrillos'],['Gancho Ascendente','lanza a un compañero en diagonal']],pas:1},
 Perla:{h:[['Kunais de Anclaje','3 kunais para clavar la cuerda en los muros'],['Encanto Kunoichi','despista a los perseguidores unos segundos']],act:1,pas:2},
 'Capitán Cuack':{h:[['Planeo de Aviador','planeo horizontal largo'],['Granadas de Utilería','2 granadas que destruyen cajas y aturden enemigos']],act:2,pas:1},
 'Maestro Pluma':{h:[['Péndulo Zen','estabiliza las oscilaciones extremas'],['Visión de Sabio','revela rutas ocultas, nidos y el arco de salto']],act:2,pas:1},
 'Compa Rey':{h:[['Ritmo Vallenato','reduce el gasto de estamina del grupo'],['Parranda Distractora','hace bailar un momento a Pisco o a la Cabra']],pas:1},
 'Diva Esmeralda':{h:[['Abanico Planeador','descenso preciso en el aire'],['Pose Deslumbrante','paraliza de asombro al granjero unos segundos']],act:2,pas:1},
 Minho:{h:[['Coreografía Sincronizada','potencia los saltos simultáneos del grupo'],['Equilibrio Perfecto','estabiliza plataformas móviles y tablones']],act:1,pas:2},
};
/* Habilidad 2 (tecla G / botón propio): la habilidad del documento que la tecla F no cubre, ahora activa.
   doc = cuál de las dos del documento es (1 o 2). Cada una tiene su propia recarga. */
const AB2={
 Nugget:{k:'refugio',doc:2,n:'Refugio en Cascarón',d:'se mete en su cascarón 3 s: ni la linterna ni el perseguidor lo encuentran',cd:10},
 Rocko:{k:'tiron',doc:1,n:'Tirón Explosivo',d:'iza de golpe a sus compañeros de cuerda y los arranca del perseguidor',cd:6},
 Cluck:{k:'lider',doc:2,n:'Impulso de Líder',d:'calma el balanceo del grupo y le da a todos un micro-impulso hacia arriba',cd:8},
 Pico:{k:'paracaidas',doc:2,n:'Sombrero Paracaídas',d:'planea 3 s y aterriza sin daño',cd:8},
 Cumbre:{k:'cuerda',doc:2,n:'Cuerda Elástica Extra',d:'+25 % de cuerda para todos durante 10 s',cd:16},
 Sparky:{k:'turbo',doc:1,n:'Turbo Estático',d:'propulsión eléctrica hacia arriba y adelante',cd:4},
 Clara:{k:'relevo',doc:2,n:'Salto de Relevo',d:'impulsa muy alto a los compañeros que tenga encima o al lado',cd:5},
 Nube:{k:'colchon',doc:2,n:'Colchón de Plumas',d:'6 s: las caídas altas del grupo no hacen daño',cd:14},
 Sombra:{k:'huevos',doc:2,n:'Huevos Podridos',d:'lanza un huevo que paraliza al perseguidor y a los animales',cd:7},
 Chispa:{k:'lazo',doc:2,n:'Tirón Rápido',d:'recoge maíz y objetos cercanos y activa palancas a distancia',cd:6},
 Bunker:{k:'pesada',doc:2,n:'Embestida Pesada',d:'empuja de golpe las cajas que tenga delante',cd:5},
 Bandido:{k:'sprint',doc:1,n:'Carrera Furtiva',d:'2,5 s de carrera a +60 % de velocidad',cd:8},
 Kira:{k:'grito',doc:2,n:'Grito Rebelde',d:'onda que rompe tablas flojas y espanta a animales y perseguidor',cd:8},
 Tango:{k:'danza',doc:2,n:'Danza de Plumas',d:'corriente de aire que eleva a los compañeros cercanos',cd:7},
 Miel:{k:'amortigua',doc:1,n:'Lazo Amortiguador',d:'frena los tirones de la cuerda y recarga el aleteo de todos',cd:6},
 Yema:{k:'cascara',doc:1,n:'Escudo de Cáscara',d:'recupera el cascarón que ignora un agarre',cd:20},
 'Tifón':{k:'gancho',doc:2,n:'Gancho Ascendente',d:'lanza en diagonal al compañero más cercano',cd:5},
 Perla:{k:'encanto',doc:2,n:'Encanto Kunoichi',d:'bomba de humo: aturde al perseguidor cercano y la esconde 1,5 s',cd:12},
 'Capitán Cuack':{k:'aviador',doc:1,n:'Planeo de Aviador',d:'4 s de planeo horizontal largo',cd:8},
 'Maestro Pluma':{k:'zen',doc:1,n:'Péndulo Zen',d:'6 s: el balanceo de la cuerda se calma',cd:12},
 'Compa Rey':{k:'parranda2',doc:2,n:'Parranda Distractora',d:'pone a bailar a los animales y distrae al perseguidor cercano',cd:12},
 'Diva Esmeralda':{k:'abanico',doc:1,n:'Abanico Planeador',d:'frena en el aire y baja con precisión 3 s',cd:6},
 Minho:{k:'equilibrio',doc:2,n:'Equilibrio Perfecto',d:'6 s: los tablones flojos tardan 4 veces más en caer',cd:14},
};
const AB2_NONE={k:'',doc:0,n:'—',d:'sin segunda habilidad',cd:1};
const ab2Of=D=>AB2[D.name]||AB2_NONE;
// nombre de la habilidad activa: el del documento si la activa es una de sus dos habilidades
const abName=D=>{const o=DOC_AB[D.name];return o&&o.act?o.h[o.act-1][0]:AB[D.ab].n;};
// texto de las fichas: las dos habilidades del documento y lo que hace cada una en el prototipo
function abilityHtml(D){const A=AB[D.ab],o=DOC_AB[D.name],act=`${A.d}${A.ch?' ('+A.ch+' por nido)':''}`;
 if(!o)return`<p><i>Habilidad · ${esc(A.n)}:</i> ${act}.</p><p><i>Pasiva:</i> ${esc(D.pas)}.</p>`;
 const B=ab2Of(D);
 return o.h.map(([n,d],i)=>{const k=i+1,g=B.doc===k,tag=(o.act===k?'<b class="abk">F</b>':'')+(g?'<b class="abk">G</b>':'')+(o.pas===k?'<b class="abk pas">pasiva</b>':'')||'<b class="abk soon">próximamente</b>';
   return`<p><i>Hab. ${k} · ${esc(n)}</i> ${tag} ${esc(d)}.${o.act===k?` <small>En el juego: ${act}.</small>`:''}${g?` <small>En el juego (G): ${esc(B.d)} · recarga ${B.cd} s.</small>`:''}${o.pas===k?` <small>Pasiva: ${esc(D.pas)}.</small>`:''}</p>`;}).join('')+
  (o.act?'':`<p><i>Habilidad (F) · ${esc(A.n)}:</i> ${act}.</p>`)+(o.pas?'':`<p><i>Pasiva:</i> ${esc(D.pas)}.</p>`);}
/* pasivas y roles. push = fuerza al empujar/jalar; tags = retos de nivel que cubre */
const KIT={
 Nugget:{gen:'M',pas:'Ligero: cabe por gateras y pesa la mitad colgado',ab:'lanzar',small:1,tags:['abrir','alto']},
 Rocko:{gen:'M',pas:'Fuerza de tirón: empuja y jala por 2',ab:'embestida',push:2,tags:['romper','rescate']},
 Cluck:{gen:'M',pas:'Equilibrado en todo',ab:'cacareo',tags:['lider']},
 Pico:{gen:'F',pas:'Agarre firme: el lodo no la frena',ab:'picotazo',grip:1,tags:['rescate','distraer']},
 Cumbre:{gen:'M',pas:'Anclaje experto: aguanta 6 colgando',ab:'piolet',maxHang:6,tags:['ancla']},
 Sparky:{gen:'M',pas:'Impulso estático al agotar el aleteo',ab:'hackeo',spark:1,tags:['abrir']},
 Clara:{gen:'F',pas:'Líder ágil: +15 % recarga de aleteo para todos',ab:'reagrupar',teamFlap:1,tags:['lider','rescate']},
 Nube:{gen:'F',pas:'Planeadora suave: cae lento y aletea más tiempo',ab:'planeo',glide:60,stam:1.5,tags:['planeo']},
 Sombra:{gen:'F',pas:'Tensión de cuerda: sus tramos son más largos',ab:'tensor',rope:1,tags:['rescate']},
 Chispa:{gen:'F',pas:'Acróbata ligera: salta más y cabe por gateras',ab:'doble',jmp:1.12,small:1,tags:['alto','abrir']},
 Bunker:{gen:'M',pas:'Tirón de hierro: empuja por 2,5 y aguanta 5 colgando',ab:'muro',push:2.5,maxHang:5,tags:['romper','defensa']},
 Bandido:{gen:'M',pas:'Escurridizo: +20 % velocidad y esquiva la mitad de los agarres',ab:'ganzua',spd:1.2,dodge:.5,tags:['abrir','distraer']},
 Kira:{gen:'F',pas:'Rebote en muros: salta contra la pared',ab:'pogo',wallJump:1,tags:['romper','alto']},
 Tango:{gen:'M',pas:'Primer aleteo con impulso vertical',ab:'remolino',tango:1,tags:['alto']},
 Miel:{gen:'F',pas:'Amortigua: las caídas duelen menos al grupo',ab:'abrazo',cushion:1,tags:['sanar']},
 Yema:{gen:'F',pas:'Cascarón: ignora 1 agarre por nido; cabe por gateras',ab:'rodar',small:1,shield:1,tags:['abrir','defensa']},
 'Capitán Cuack':{gen:'M',pas:'Planeo largo',ab:'granada',glide:85,stam:1.4,tags:['romper','abrir','distraer','planeo']},
 'Maestro Pluma':{gen:'M',pas:'Estabiliza el péndulo y ve atajos cercanos',ab:'vision',stable:1,tags:['guia']},
 'Compa Rey':{gen:'M',pas:'Pulso rítmico: saltar a la vez recarga el aleteo de todos',ab:'acordeon',sync:1,tags:['energia']},
 'Diva Esmeralda':{gen:'F',pas:'Planeo elegante',ab:'pose',glide:90,tags:['distraer','planeo']},
 Perla:{gen:'F',pas:'Sigilosa: al perseguidor le cuesta agarrarla',ab:'kunai',stealth:1,tags:['abrir','ancla','distraer']},
 'Tifón':{gen:'M',pas:'Guardia firme: empuja por 1,5 y no lo marean los golpes',ab:'muro',push:1.5,steady:1,tags:['defensa','rescate']},
 Minho:{gen:'M',pas:'Sincronía: +15 % de salto en grupo; estable en pacas',ab:'coreo',syncJump:1,stable:1,tags:['alto']},
};
const BASE={spd:1,jmp:1,stam:1,glide:GLIDE_VY,push:1,small:0,maxHang:MAX_HANG,grip:0,wallJump:0,dodge:0,shield:0,tags:[]};
const ROLE={abrir:'Abrir pestillos',romper:'Romper tablas podridas',alto:'Llegar alto',planeo:'Planear huecos',rescate:'Rescatar atrapados',distraer:'Distraer al perseguidor',ancla:'Anclajes',defensa:'Proteger',sanar:'Curar',lider:'Liderazgo',guia:'Rutas secretas',energia:'Energía'};
for(const d of DEFS){Object.assign(d,KIT[d.name]);for(const k in BASE)if(d[k]===undefined)d[k]=BASE[k];
 if(d.look){const c=document.createElement('canvas');c.width=96;c.height=76;const sv=ctx;ctx=c.getContext('2d');ctx.translate(52,70);drawBird(d.look,{wing:0},0);ctx=sv;
  d.frames={idle:{img:c,src:c.toDataURL(),w:50,h:56,cx:.5}};}
 d.portrait='img/retratos/'+slug(d.name)+'.jpg';}
function slug(s){return s.normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');}
/* perseguidores (Documento Maestro v6) */
const CHASERS={
 granjero:{name:'Don Ramiro',title:'El Viejo Granjero',short:'Don Ramiro',img:'don-ramiro',w:54,h:140,spd:200,leap:520,hop:620,reach:46,up:110,lamp:1,hook:1,catchTxt:'¡Al costal!',shout:'¡VUELVAN AQUÍ, POLLOS!',
  desc:'Linterna: si los alumbra, acelera. Su cayado engancha a quien esté cerca.',counter:'Altura, nidos, distraerlo; anclados aguantan el cayado.'},
 esposa:{name:'Doña Clemencia',title:'La Granjera',short:'Doña Clemencia',img:'dona-clemencia',w:48,h:128,spd:220,leap:500,hop:620,reach:40,up:100,thr:'rodillo',thrCd:2.2,low:1,catchTxt:'¡Te tengo, sancocho!',shout:'¡MIS GALLINAS PARA EL SANCOCHO!',
  desc:'La más rápida a pie: lanza el rodillo a quien va por lo bajo.',counter:'Subir rápido a vigas y pacas.'},
 trabajador:{name:'Toby',title:'El Trabajador de la Granja',short:'Toby',img:'toby',w:56,h:140,spd:175,leap:480,hop:640,reach:120,up:150,net:1,catchTxt:'¡A la red!',shout:'¡JEFE, SE ESCAPAN!',
  desc:'Torpe pero persistente: su red alcanza lejos. Solo no te sueltas: hay que tirar en grupo.',counter:'Los vecinos jalan la cuerda para liberar al atrapado.'},
 gato:{name:'Zarpas',title:'El Gato del Granero',short:'Zarpas',img:'zarpas',w:50,h:34,spd:260,leap:700,hop:980,reach:14,up:16,cat:1,high:1,catchTxt:'¡Zarpazo!',shout:'¡MIIIAAAUUU!',
  desc:'Trepa vigas y muros, pasa por gateras y salta hacia el ave que va más arriba.',counter:'Sincronizar saltos, distraerlo o cambiar de altura.'},
 perro:{name:'Firulais',title:'El Perro Guardián',short:'Firulais',img:'firulais',w:66,h:52,spd:255,leap:420,hop:700,reach:20,up:26,dog:1,ears:1,catchTxt:'¡Mordisco a la cola!',shout:'¡GUAU GUAU GUAU!',
  desc:'Oye todo: caídas fuertes, cajas, tablas rotas y la cuerda tirante lo acercan. Muerde solo abajo.',counter:'Avanzar coordinados y sin ruido; quedarse en alto.'},
 felino:{name:'Shyru',title:'El Gato Cazador',short:'Shyru',img:'shyru',w:52,h:38,spd:250,leap:720,hop:1000,reach:14,up:16,cat:1,high:1,catchTxt:'¡Zarpazo!',shout:'¡FSSSH!',
  desc:'Acecha en silencio sobre pacas y vigas; salta con precisión a la que va más arriba y da un zarpazo rápido.',counter:'Cambiar de altura, huevos podridos o distraerlo.'},
 perra:{name:'París',title:'La Perrita Guardiana',short:'París',img:'paris',w:64,h:54,spd:265,leap:460,hop:720,reach:22,up:30,dog:1,ears:1,catchTxt:'¡Mordisco!',shout:'¡GUAU GUAU!',
  desc:'Rastrea por olfato aunque te escondas y lanza embestidas rápidas. Muerde solo abajo.',counter:'Usar rutas altas (perchas y cables) donde no trepa.'},
 rastreador:{name:'Ranger',title:'El Perro Rastreador',short:'Ranger',img:'ranger',w:66,h:54,spd:250,leap:560,hop:760,reach:22,up:30,dog:1,ears:1,catchTxt:'¡Te atrapó Ranger!',shout:'¡AUUUU!',
  desc:'Perseguidor incansable de gran resistencia y salto largo: sigue tu rastro y bloquea las rutas bajas. Muerde solo abajo.',counter:'Péndulos en altura, huevos podridos o la pose de Diva Esmeralda.'},
};
for(const k in CHASERS)CHASERS[k].portrait='img/retratos/'+CHASERS[k].img+'.jpg';
for(const k in CHASERS){const K=CHASERS[k];setTimeout(()=>cutPortrait(K.portrait,r=>{K.spr=r;K.flip=PORTRAIT_FLIP[K.img]||1;}),0);}
/* los sprites de las hojas traen un reborde claro de 1-2 px fuera del contorno negro: se quita al cargar */
function defringe(im,cb){try{const w=im.naturalWidth,h=im.naturalHeight,c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(im,0,0);
 const D=g.getImageData(0,0,w,h),px=D.data;
 for(let pass=0;pass<2;pass++){const kill=[];for(let p=0;p<w*h;p++){const a=px[p*4+3];if(a<8)continue;const x=p%w,y=(p/w)|0;
  const tr=q=>px[q*4+3]<40,nb=(x>0&&tr(p-1))||(x<w-1&&tr(p+1))||(y>0&&tr(p-w))||(y<h-1&&tr(p+w))||x===0||y===0||x===w-1||y===h-1;if(!nb)continue;
  const r=px[p*4],gg=px[p*4+1],b=px[p*4+2],mx=Math.max(r,gg,b),mn=Math.min(r,gg,b);if(mx>170&&mx-mn<70)kill.push(p);}
  for(const p of kill)px[p*4+3]=0;}
 g.putImageData(D,0,0);bakeCanvas(c,cb);}catch(e){}}
/* todos los cuadros de un ave: sueltos, en lista o agrupados por acción (anims) */
const framesOf=d=>{const o=[];for(const k in d.frames){const v=d.frames[k];if(Array.isArray(v))o.push(...v);else if(v&&v.src)o.push(v);else if(v&&typeof v==='object')for(const kk in v)o.push(...[].concat(v[kk]));}return o;};
/* carga bajo demanda (pensada para datos móviles): al abrir solo se baja el primer cuadro de cada ave (retrato del menú);
   todas las animaciones de un ave se piden cuando entra a la partida (pantalla de carga) o se elige en el lobby, y el
   resto se va bajando de a una ave en segundo plano solo si la conexión es buena. Antes se bajaban ~15 MB al abrir. */
const loadFrame=f=>{if(f.img||!f.src)return;f.img=loadImg(f.src);if(!f.clean)f.img.addEventListener('load',()=>defringe(f.img,c=>{f.img=c;}),{once:true});};
const defLoaded=new Set();
function ensureDef(d){if(!d||defLoaded.has(d))return;defLoaded.add(d);framesOf(d).forEach(loadFrame);}
const pendingOf=d=>framesOf(d).filter(f=>f.src&&!(f.img&&(f.img instanceof HTMLCanvasElement||f.img.complete))).length;
for(const d of DEFS){const f=d.frames&&d.frames.idle;if(f&&f.src)loadFrame(f);else{const fs=framesOf(d);if(fs[0])loadFrame(fs[0]);}}
const slowNet=()=>{const c=navigator.connection;return !!c&&(c.saveData||/(^|-)2g|3g/.test(c.effectiveType||''));};
addEventListener('load',()=>setTimeout(function trickle(){if(slowNet())return;const d=DEFS.find(q=>!defLoaded.has(q));if(!d)return;ensureDef(d);
 const wait=()=>pendingOf(d)?setTimeout(wait,400):setTimeout(trickle,250);wait();},4000));
/* ---------- retratos ilustrados → sprites ----------
   Los retratos de img/retratos son ilustraciones de cuerpo entero sobre fondo crema. Al cargar se quita el fondo
   (relleno por inundación desde los bordes: el contorno negro del dibujo lo frena) y se recorta al personaje.
   Si algo falla (p. ej. abriendo el HTML como archivo local) se sigue usando el dibujo por código. */
const PORTRAIT_FLIP={'don-ramiro':-1,toby:-1,zarpas:-1}; // -1 = el retrato mira a la izquierda (el juego asume que mira a la derecha)
const PORTRAIT_TOL={Nube:26,Perla:26}; // plumaje blanco casi del color del fondo: tolerancia más estricta
// zonas con malla (x0,y0,x1,y1 en fracción de la imagen original): entre los hilos se cuela el fondo en huecos diminutos
const PORTRAIT_MESH={'don-ramiro':[[.78,.48,.97,.78],[.10,.27,.26,.41]],toby:[[.12,.04,.39,.30],[.66,.47,.86,.67]]}; // red y asa de la linterna; red y rollo de cuerda
/* Los lienzos (canvas) recortados pueden perder su contenido en móviles (memoria de GPU llena, app en segundo plano):
   el personaje seguía ahí pero se dibujaba vacío. Por eso el recorte se reduce (no hace falta más resolución que la de
   pantalla) y se convierte en imagen (PNG en memoria), que el navegador siempre puede volver a decodificar. */
const SPR_MAXH=window.RR_MOBILE?300:440;
function bakeCanvas(cv,done){try{if(!cv.toBlob||!window.URL||!URL.createObjectURL)return done(cv);
 cv.toBlob(b=>{if(!b)return done(cv);const u=URL.createObjectURL(b),i=new Image();i.onload=()=>done(i);i.onerror=()=>done(cv);i.src=u;},'image/png');}catch(e){done(cv);}}
/* ¿se puede dibujar? (imagen cargada y con tamaño; lienzo con tamaño) */
const imgOk=i=>!!i&&(i instanceof HTMLImageElement?i.complete&&i.naturalWidth>0:i.width>0&&i.height>0),sprOk=s=>!!s&&imgOk(s.img);
function cutPortrait(src,cb,tol,tries){tries=tries||0;const mesh=PORTRAIT_MESH[(src.split('/').pop()||'').replace(/\.\w+$/,'')]||[];const im=new Image();
 // red lenta o un fallo puntual: se reintenta (hasta 4 veces) en vez de quedarse sin sprite
 im.onerror=()=>{if(tries<4)setTimeout(()=>cutPortrait(src,cb,tol,tries+1),800*(tries+1));};
 im.onload=()=>{try{
 const w=im.naturalWidth,h=im.naturalHeight,cv0=document.createElement('canvas');cv0.width=w;cv0.height=h;const g=cv0.getContext('2d',{willReadFrequently:true});g.drawImage(im,0,0);
 const D=g.getImageData(0,0,w,h),px=D.data,edge=[];for(let x=0;x<w;x++)edge.push(x,(h-1)*w+x);for(let y=0;y<h;y++)edge.push(y*w,y*w+w-1);
 // color de fondo: mediana de las esquinas (el personaje a veces toca los bordes, nunca las esquinas)
 const cs=[0,w-1,(h-1)*w,h*w-1,3*w+3,3*w+w-4,(h-4)*w+3,(h-4)*w+w-4],ch=[0,1,2].map(k=>{const v=cs.map(p=>px[p*4+k]).sort((x,y)=>x-y);return(v[3]+v[4])/2;});
 const dist=p=>Math.abs(px[p*4]-ch[0])+Math.abs(px[p*4+1]-ch[1])+Math.abs(px[p*4+2]-ch[2]),TOL=tol||48,bg=new Uint8Array(w*h),st=[];
 // sombra bajo los pies: el mismo crema del fondo pero más oscuro (canales proporcionales); solo en la franja inferior
 const sb=ch[0]+ch[1]+ch[2],shadowY=h*.7,shade=p=>{const r=px[p*4],g2=px[p*4+1],b2=px[p*4+2],k=(r+g2+b2)/sb;
  return k>.45&&k<.995&&Math.abs(r-k*ch[0])<20&&Math.abs(g2-k*ch[1])<20&&Math.abs(b2-k*ch[2])<20;};
 const isBg=p=>dist(p)<TOL||((p/w|0)>shadowY&&shade(p));
 for(const p of edge)if(dist(p)<TOL)st.push(p);
 while(st.length){const p=st.pop();if(bg[p])continue;bg[p]=1;const x=p%w,y=(p/w)|0;
  for(const q of[x>0?p-1:-1,x<w-1?p+1:-1,y>0?p-w:-1,y<h-1?p+w:-1])if(q>=0&&!bg[q]&&isBg(q))st.push(q);}
 // segunda pasada: huecos cerrados del mismo crema (entre las piernas, dentro de un lazo) que el relleno no alcanzó
 const POCK=Math.min(16,TOL),lab=new Uint8Array(w*h),mm=new Uint8Array(w*h);
 for(const[a,b,c,d]of mesh)for(let y=Math.floor(b*h);y<=Math.min(h-1,d*h);y++)for(let x=Math.floor(a*w);x<=Math.min(w-1,c*w);x++)mm[y*w+x]=1;
 const thr=p=>mm[p]?44:POCK; // dentro de una malla, el crema mezclado con el gris de los hilos también es fondo
 for(let p0=0;p0<w*h;p0++){if(bg[p0]||lab[p0]||dist(p0)>=thr(p0))continue;const reg=[],s2=[p0];lab[p0]=1;
  let edgeN=0,dark=0;
  while(s2.length){const p=s2.pop();reg.push(p);const x=p%w,y=(p/w)|0;
   for(const q of[x>0?p-1:-1,x<w-1?p+1:-1,y>0?p-w:-1,y<h-1?p+w:-1]){if(q<0||lab[q])continue;
    if(!bg[q]&&dist(q)<thr(q)){lab[q]=1;s2.push(q);}else{edgeN++;if(px[q*4]*.3+px[q*4+1]*.59+px[q*4+2]*.11<165)dark++;}}}
  // solo es fondo si está encerrado por contorno oscuro (las piernas); el plumaje claro está rodeado de sombreado, no de tinta
  const inMesh=!!mm[p0];
  if((reg.length>=12&&dark>edgeN*.65)||inMesh)for(const p of reg)bg[p]=1;}
 let x0=w,y0=h,x1=0,y1=0;
 for(let p=0;p<w*h;p++){let a=255;if(bg[p])a=0;else{const x=p%w,y=(p/w)|0;
   // borde suave: los píxeles del dibujo pegados al fondo y parecidos a él quedan semitransparentes
   if((x>0&&bg[p-1])||(x<w-1&&bg[p+1])||(y>0&&bg[p-w])||(y<h-1&&bg[p+w])){const d=dist(p);if(d<TOL*2)a=Math.round(255*(d-TOL)/TOL);}}
  px[p*4+3]=Math.max(0,a);if(a>40){const x=p%w,y=(p/w)|0;if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;}}
 // 1) quitar el reborde claro: píxeles del borde parecidos al fondo (2 pasadas)
 for(let pass=0;pass<2;pass++){const kill=[];for(let p=0;p<w*h;p++){if(px[p*4+3]===0)continue;const x=p%w,y=(p/w)|0;
   const nb=(x>0&&px[(p-1)*4+3]===0)||(x<w-1&&px[(p+1)*4+3]===0)||(y>0&&px[(p-w)*4+3]===0)||(y<h-1&&px[(p+w)*4+3]===0);
   if(nb&&dist(p)<75)kill.push(p);}for(const p of kill)px[p*4+3]=0;}
 // 2) a los semitransparentes que quedan se les quita la mezcla con el crema (recupera el color del contorno)
 for(let p=0;p<w*h;p++){const a=px[p*4+3];if(a===0||a===255)continue;const k=a/255;for(let c=0;c<3;c++)px[p*4+c]=clamp(Math.round((px[p*4+c]-(1-k)*ch[c])/k),0,255);}
 if(x1<=x0||y1<=y0)return;g.putImageData(D,0,0);const cw=x1-x0+1,chh=y1-y0+1,k=Math.min(1,SPR_MAXH/chh),out=document.createElement('canvas');
 out.width=Math.max(1,Math.round(cw*k));out.height=Math.max(1,Math.round(chh*k));const og=out.getContext('2d');og.imageSmoothingQuality='high';
 og.drawImage(cv0,x0,y0,cw,chh,0,0,out.width,out.height);cv0.width=cv0.height=1; // libera la memoria del lienzo grande
 // centro horizontal de las patas (franja inferior): ahí se parte el dibujo en pierna izquierda y derecha
 let sw=0,sx=0;for(let y=Math.round(y1-(y1-y0)*.3);y<=y1;y++)for(let x=x0;x<=x1;x++){const a=px[(y*w+x)*4+3];sw+=a;sx+=a*(x-x0);}
 const mxv=sw?clamp(sx/sw*k,out.width*.25,out.width*.75):out.width/2;
 bakeCanvas(out,img=>cb({img,w:out.width,h:out.height,ox:x0,oy:y0,mx:mxv}));
 }catch(e){console.warn('[retrato] sin recorte',src,e.message);}};im.src=tries?src+(src.includes('?')?'&':'?')+'r='+tries:src;}
// aves dibujadas por código → su retrato ilustrado (alto en juego ~60 px)
for(const d of DEFS)if(d.look)cutPortrait(d.portrait,r=>{const H=60*(d.look.sc||1);d.frames.idle={img:r.img,src:d.frames.idle.src,w:r.w*H/r.h,h:H,cx:.5};d.rig=r;d.flip=PORTRAIT_FLIP[d.name]||1;d.cut=true;},PORTRAIT_TOL[d.name]);
/* Animación por partes: el dibujo se parte en cuerpo y dos piernas (franja inferior lf, partida en o.mx) y las piernas
   giran desde la cadera. aL/aR = ángulo de cada pierna; lL/lR = cuánto se levanta. Sirve también para cuadrúpedos. */
function drawRig(o,H,cx,lf,aL,aR,lL,lR){const s=H/o.h,W=o.w*s,sy=o.h*(1-lf),ov=o.h*.05,up=o.h*.07,x0=-cx*W;
 // cada pierna empieza un poco por encima de la cadera (queda tapada por el cuerpo) para que al girar no se abra una raya
 const leg=(a0,a1,ang,lift)=>{if(a1-a0<1)return;const pw=(a1-a0)*s,top=sy-up,ph=(o.h-top)*s;ctx.save();ctx.translate(x0+a0*s+pw/2,-H+sy*s-lift);ctx.rotate(ang);
  ctx.drawImage(o.img,a0,top,a1-a0,o.h-top,-pw/2,-up*s,pw,ph);ctx.restore();};
 leg(0,o.mx,aL,lL);leg(o.mx,o.w,aR,lR);ctx.drawImage(o.img,0,0,o.w,sy+ov,x0,-H,W,(sy+ov)*s);}
// pose de piernas de un ave según lo que hace
// ala dibujada por código (color de plumas del ave, contorno negro): se usa para el aleteo de las aves con retrato
function wing(x,y,len,ang,col,dark){ctx.save();ctx.translate(x,y);ctx.rotate(ang);ctx.beginPath();ctx.moveTo(0,0);
 ctx.quadraticCurveTo(-len*.35,-len*.42,-len,-len*.18);ctx.quadraticCurveTo(-len*.86,-len*.02,-len*.94,len*.06);
 ctx.quadraticCurveTo(-len*.74,len*.04,-len*.76,len*.17);ctx.quadraticCurveTo(-len*.56,len*.12,-len*.55,len*.26);ctx.quadraticCurveTo(-len*.3,len*.2,0,len*.12);ctx.closePath();
 ctx.fillStyle=col;ctx.fill();if(dark){ctx.fillStyle='rgba(0,0,0,.28)';ctx.fill();}ctx.lineWidth=2.4;ctx.strokeStyle=OUT;ctx.stroke();
 ctx.beginPath();ctx.moveTo(-len*.22,len*.02);ctx.quadraticCurveTo(-len*.5,-len*.08,-len*.7,-len*.06);ctx.lineWidth=1.4;ctx.stroke();ctx.restore();}
function legPose(c,st,t){let a=0,b=0,la=0,lb=0;
 if(st==='run'){const s=Math.sin(t*15);a=s*.5;b=-a;la=Math.max(0,s)*3;lb=Math.max(0,-s)*3;}
 else if(st==='push'){const s=Math.sin(t*11);a=s*.35;b=-a;}
 else if(st==='air'){if(c.vy>380){const f=Math.sin(t*24)*.15;a=.5+f;b=-.5-f;}else{a=-.3;b=.3;la=lb=4;}} // cayendo: patas abiertas; subiendo o aleteando: recogidas
 else if(st==='hang'||st==='climb'){a=Math.sin(t*3)*.25;b=Math.sin(t*3+1.3)*.25;}
 else if(st==='anchor'){a=.32;b=-.32;}
 else if(st==='carried'||st==='caught'||st==='gassed'){const s=Math.sin(t*22);a=s*.55;b=-a;}
 else if(st==='pull'){a=-.25;b=.15;}
 return[a,b,la,lb];}
/* Animación por secuencias completas (Sparky): cada acción del juego tiene su secuencia de cuadros.
   idle quieto · run corriendo · jump subiendo · glider aleteando · fall cayendo · bend/hold anclado · push empujando
   grab agarrando · climb escalera · scared asustado/atrapado · pushed empujado · ability habilidad · explodes muerte · sleep dormido */
function animPick(d,st,t,c){const A=d.frames.anims,at=(a,i)=>A[a][((Math.floor(i)%A[a].length)+A[a].length)%A[a].length];
 const vy=(c&&c.vy)||0,T=(c&&c.stT)||0,n8=(a,i)=>at(a,i*A[a].length/8); // índices pensados para 8 cuadros: se reparten en los que haya
 if(c&&c.ab2Fx>0)return at('ability2',(1-c.ab2Fx/.62)*A.ability2.length); // habilidad 2 (v8)
 if(c&&c.abFx>0)return at('ability',(1-c.abFx/.62)*A.ability.length);
 if(c&&c.landT>0&&c.grounded&&(st==='idle'||st==='run')&&A.land)return at('land',(1-c.landT/.55)*A.land.length); // impacto propio (paquetes v8)
 if(c&&c.landT>0&&c.grounded&&(st==='idle'||st==='run'))return at('fall',A.fall.length-2+Math.min(1,Math.floor((.55-c.landT)/.28))); // golpe al caer de alto (sin morir)
 if(c&&c.hitFx>0){const H=A.hit||A.push;return at(A.hit?'hit':'push',(1-c.hitFx/.5)*H.length);} // golpear (hit); sin cuadros de hit usa los de empujar
 if(st==='caught')return at('scared',2+(t*11)%4);
 if(c&&(c.thrownT>0||c.dizzyT>0)&&st!=='gassed')return at('pushed',(1-Math.max(c.thrownT/.9,c.dizzyT/.6))*A.pushed.length);
 if(st==='carried')return A.flap?at('flap',t*12):at('pushed',(t*8)%4);
 if(st==='gassed')return at('fall',A.fall.length-2+Math.floor(t*6)%2);
 // anclarse = 'hold': al clavarse baja hasta la postura firme (cuadros 1 a 5) y se queda agarrado moviéndose (5 a 8)
 if(st==='anchor'){if(c&&c.pullHeld&&A.reel&&T>.3)return at('reel',t*10); // jala la cuerda para subir a un compañero
  return n8('hold',Math.min(5,T/.45*5));} // cuadros 1 a 6 al clavarse y se queda en el 6
 if(st==='idle'&&c&&c.relT<.4)return n8('hold',6+Math.floor(c.relT/.2)); // al soltarse: cuadros 7 y 8 y vuelve a quieto
 if(st==='pull')return at('grab',t*(c&&c.pulling?12:8));
 if(st==='push')return at('push',t*8);
 if(st==='climb')return at(vy>1&&A.climb_down?'climb_down':'climb',c&&Math.abs(vy)>1?t*10:0);
 if(st==='hang')return A._swing||!A.bend?at('hang',t*7):A.hang[3+Math.floor(t*8)%2];
 if(st==='run')return at('run',t*14);
 if(st==='air'){
  if(c&&c.flapping)return at('glider',t*12);
  if(vy<-60)return n8('jump',vy<-480?1:vy<-300?2:vy<-150?3:4);
  if(vy<=60)return n8('jump',5);
  if(vy<300)return n8('jump',6);
  if(vy<520)return n8('jump',7);
  return A.fallAir?at('fallAir',t*10):at('fall',t*10);}
 if(st==='idle'){if(c&&panicOf(c))return at('scared',2+(t*11)%4);if(T>9)return at('sleep',t*4);const V=A.gesto?'gesto':A.lengua?'lengua':A.lazo?'lazo':null; // gesto de espera (burla, guitarra, ninjutsu, lengua, lazo) de vez en cuando
  if(V&&T>3&&(T%7)<A[V].length/6)return at(V,(T%7)*6);return at('idle',t*6);}
 return A.idle[0];}
function pickFrame(d,st,t,c){const F=d.frames;let f=null;
 if(F.anims){const g=animPick(d,st,t,c);return g&&ok(g.img)?g:F.idle;}
 if(st==='push')f=Array.isArray(F.push)?F.push[Math.floor(t*8)%F.push.length]:F.push||(F.run&&F.run[Math.floor(t*4)%F.run.length]);
 else if(st==='pull')f=F.pull||F.idle;
 else if(st==='climb')f=F.air||F.hang||F.idle; // los cuadros "hang" traen la cuerda pintada encima de la cabeza
 else if(st==='gassed')f=F.gas||F.air;
 else if(st==='caught')f=F.hang||F.air;
 else if(st==='run'&&F.run)f=F.run[Math.floor(t*(F.run.length>3?14:9))%F.run.length];
 else if(st==='air'||st==='carried')f=(F.airAnim&&c)?F.airAnim[c.flapping||st==='carried'?3+Math.floor(t*14)%2:(c.vy<-400?1:c.vy<-120?2:5)]:F.air;else if(st==='anchor')f=F.anchor;else if(st==='hang')f=F.air||F.hang;
 else if(st==='idle'&&F.idleAnim)f=F.idleAnim[Math.floor(t*6)%F.idleAnim.length];
 return f&&ok(f.img)?f:F.idle;}
const TEX={};for(const k of['barn','wood','hay','crate','metal','floor'])TEX[k]=loadImg('tex/'+k+'.jpg');

/* ---------- niveles ---------- */
const EDITOR=location.hash==='#editor';let ED=null; // editor de escenarios (js/editor.js)
function makeLevel(name,build){const L={name,plats:[],mud:[],boxes:[],bales:[],ladders:[],gates:[],fragile:[],movers:[],milk:null,corn:[],need:[],x0:0,x1:1400,top:-3500,backdrop:'barn',pan:'y',safeFalls:false,chaser:'granjero',spawnC:{x:60,y:0},calf:null,fauna:[],rain:false,sub:'',music:'escenario1',scen:'Escenario 1: El Granero Rústico'};const P=(x,y,w,h,t)=>L.plats.push({x,y,w,h,t});build(L,P,(x,y,w,t)=>P(x,y,w,24,t||'wood'));return L;}
/* Subniveles en datos (niveles/*.js -> window.RR_NIVELES[sub], JSON puro): se cargan con <script src> para que funcionen
   también abriendo el archivo directo (file://). El editor de escenarios (#editor) los modifica y los vuelve a guardar. */
function levelFromData(sub,name){const d=(window.RR_NIVELES||{})[sub];
 if(!d){console.warn('Falta niveles/'+sub.replace('.','-')+'.js');return makeLevel(name,L=>{L.sub=sub;L.plats.push({x:-300,y:0,w:4000,h:500,t:'ground'});L.cps=[{x:118,y:0,w:90}];L.goal={x:1200,y:0};});}
 const L0=makeLevel(d.name||name,()=>{}),L=JSON.parse(JSON.stringify(d)); // mismo orden de claves que el archivo
 for(const k in L0)if(!(k in L))L[k]=L0[k];L.fromData=true;if(L.g11)g11Defaults(L.g11);return L;}
/* escenografía del 1.1 que antes estaba fija en el código: si el archivo no la trae, se rellena con los valores de siempre
   (así el editor la puede mover y el juego se ve igual mientras nadie la toque) */
function g11Defaults(G){
 if(!G.fondo)G.fondo=[{img:'pared',y:-1080,h:1120,par:0},{img:'estructura',y:-905,h:910,par:0}];
 // la pared y la estructura trasera van quietas con el mundo (antes tenían paralaje .6/.3 y se corrían respecto a las
 // piezas): los borradores guardados con esos valores viejos se pasan a 0
 for(const f of G.fondo)if((f.img==='estructura'&&f.par===.3)||(f.img==='pared'&&f.par===.6))f.par=0;
 if(G.oscuro===undefined)G.oscuro=.4;
 if(!G.webs)G.webs=[[0,-900,90,0],[1240,-760,70,1],[3480,-880,90,1]];
 // las mecánicas que se repiten van en listas (los archivos y borradores anteriores traían una sola de cada)
 const lista=(k,v)=>{if(!G[k])G[k]=v;};
 lista('pulls',G.pull?[G.pull]:[]);lista('sacks',G.sack?[G.sack]:[]);lista('hooks',G.hook?[G.hook]:[]);
 lista('wins',G.win?[{...G.win,lamp:G.lamp}]:[]);lista('pits',G.pit?[{...G.pit,y:40}]:[]);
 delete G.pull;delete G.sack;delete G.hook;delete G.win;delete G.lamp;delete G.pit;
 for(const k of['seesaws','hens','loose','covers','items','lamps','perches'])lista(k,[]);
 for(const h of G.hooks)if(h.top===undefined)h.top=-392;
 if(G.elevTop===undefined)G.elevTop=-634;}
const LEVELS=[
 levelFromData('1.1','El Gallinero'), // datos en niveles/1-1.js (se edita con index.html#editor)
 makeLevel('Pilas de Heno',(L,P,B)=>{
  L.sub='1.2';L.music='1.2';L.x0=0;L.x1=4300;L.top=-900;L.pan='x';L.chaser='esposa';L.spawnC={x:60,y:0};L.need=['planeo','alto','rescate'];
  P(-300,0,4900,500,'ground');P(-300,-1600,300,1600,'wall');P(4300,-1600,300,1600,'wall');
  // escalinata de pacas (la esposa alcanza las dos primeras)
  P(300,-80,160,80,'hay');P(460,-180,160,180,'hay');P(620,-280,220,280,'hay');
  // pacas colgantes y torres de heno: caer desde las torres altas fríe
  L.bales=[{px:1000,py:-680,len:380},{px:1560,py:-760,len:400}];
  P(1180,-370,200,370,'hay');
  P(1720,-440,160,440,'hay');P(1880,-300,150,300,'hay');P(2030,-170,130,170,'hay');
  // caja para subir a la última pila y salida por el portón del pajar
  L.boxes=[{kind:'crate',x:2440,y:0}];
  L.fragile=[{x:2340,y:-200,w:36,h:200,sync:2}]; // caja reforzada: 2 golpes a la vez
  P(2810,-540,180,24,'beam');L.fauna=[{kind:'fara',x:2900,y:-516}]; // Fara cuelga de la viga y jala la cuerda
  P(2520,-160,260,160,'hay');P(2780,-270,170,270,'hay');P(2950,-380,180,380,'hay');P(3130,-400,420,30,'beam');
  // zona nueva: elevador de pacas hasta una viga alta y bajada planeando a la última pila (escalera si alguien cae)
  L.movers=[{x:3560,y:-400,w:110,h:22,ax:0,ay:-320,period:5}];
  P(3700,-720,260,30,'beam');P(4060,-560,240,560,'hay');L.ladders=[{x:4016,y:-590,w:44,h:590}];
  L.cps=[{x:140,y:0,w:200},{x:1280,y:-370,w:180},{x:2240,y:0,w:160},{x:3830,y:-720,w:140}];
  L.corn=[{x:540,y:-230},{x:1000,y:-420},{x:1560,y:-470},{x:2380,y:-100},{x:2860,y:-320},{x:3830,y:-780}];
  L.goal={x:4220,y:-560,door:true};
  L.signs=[
   {x:560,y:-440,t:['¡Doña Clemencia, la granjera!','Lanza el rodillo a quien va abajo: ¡suban!']},
   {x:1290,y:-560,t:['Pacas colgantes: caer desde aquí','duele. Aleteen (mantengan saltar)']},
   {x:2230,y:-330,t:['Caja reforzada: ¡golpéenla 2 a la vez!','o lancen a un compañero contra ella']},
   {x:2600,y:-330,t:['Empujen la caja hasta las pacas','y salten juntos']},
   {x:3400,y:-560,t:['¡Elevador de pacas!','súbanse y salten a la viga']},
   {x:4180,y:-760,t:['¡El portón del pajar!']}];
 }),
 makeLevel('Almacén de Grano',(L,P,B)=>{
  L.sub='1.3';L.music='1.3';
  L.x0=0;L.x1=4100;L.top=-900;L.pan='x';L.chaser='trabajador';L.spawnC={x:60,y:0};L.need=['romper','abrir','alto'];
  P(-300,0,4700,500,'ground');P(-300,-1600,300,1600,'wall');P(4100,-1600,300,1600,'wall');
  // A: costales y estante (el rastrillo llega hasta el estante)
  P(300,-70,130,70,'sack');P(470,-150,120,150,'sack');P(640,-280,480,26,'wood');
  // B: columna de cajas podridas; ruta alta por encima para quien no pueda romperla
  P(1120,-400,110,24,'plank');P(940,-520,120,24,'plank');P(1130,-640,240,24,'beam');
  L.fragile=[{x:1300,y:-616,w:60,h:616},{x:3800,y:-560,w:50,h:560}];
  P(1460,-430,120,24,'plank');P(1620,-230,120,24,'plank');
  // C: caja empujable para subir a la tarima
  L.boxes=[{kind:'crate',x:1900,y:0}];L.fauna=[{kind:'pisco',x:1700,y:0,x0:1460,x1:1840}];
  P(2150,-160,260,160,'crate');
  // D: pared con pestillo y gatera; palanca alta desde el tablón
  P(2520,-170,110,20,'plank');
  P(2720,-1600,22,1180,'wall');P(2720,-40,22,40,'grate');
  L.gates=[{x:2720,y:-420,w:22,h:380,levers:[{x:2800,y:-22},{x:2652,y:-300,high:1}]}];
  // E (nueva): escalón de cajas, plataforma móvil al estante y columna podrida; ruta alta en zigzag por encima
  P(2860,-90,100,90,'crate');P(2960,-150,80,150,'crate');
  L.movers=[{x:3060,y:-230,w:110,h:22,ax:220,ay:0,period:4}];
  P(3420,-300,260,26,'wood');P(3690,-410,100,24,'plank');P(3560,-520,110,24,'plank');P(3700,-630,280,24,'beam');
  P(4000,-380,90,24,'plank');P(3960,-110,140,110,'haypile');
  L.cps=[{x:140,y:0,w:200},{x:1700,y:0,w:240},{x:2500,y:0,w:120},{x:3550,y:-300,w:160}];
  L.corn=[{x:540,y:-190},{x:1180,y:-440},{x:1250,y:-680},{x:2280,y:-200},{x:2600,y:-40},{x:3780,y:-690}];
  L.goal={x:4040,y:-110,door:true};
  L.signs=[
   {x:520,y:-420,t:['¡Toby y su red!','Si atrapa a uno, jalen todos la cuerda']},
   {x:1040,y:-800,t:['Cajas podridas: Rocko, Bunker, Kira o granada…','o empujen 3 pollos juntos. Si no: ruta alta']},
   {x:2150,y:-330,t:['Empujen la caja para subir a la tarima']},
   {x:2560,y:-600,t:['PESTILLO: gatera, hackeo, ganzúa, granada, kunai…','o pirámide hasta la palanca alta']},
   {x:3200,y:-470,t:['Plataforma móvil: súbanse','y salten al estante']},
   {x:3820,y:-830,t:['Otra columna podrida: rómpanla, empujen 3…','o suban en zigzag por los tablones']}];
 }),
 makeLevel('Las Vigas Altas',(L,P,B)=>{
  L.sub='1.4';L.music='1.4';L.x0=0;L.x1=4500;L.top=-1100;L.pan='x';L.chaser='granjero';L.spawnC={x:60,y:0};L.need=['planeo','ancla','alto'];
  P(-300,0,5100,500,'ground');P(-300,-1800,300,1800,'wall');P(4500,-1800,300,1800,'wall');
  P(1300,-80,140,80,'hay');
  // escalera hasta las vigas; desde aquí arriba una caída es mortal
  L.ladders=[{x:296,y:-560,w:44,h:560}];
  P(340,-520,300,30,'beam');P(760,-560,220,30,'beam');P(1060,-640,200,30,'beam');
  L.bales=[{px:1410,py:-1000,len:380}];
  P(1580,-660,200,30,'beam');P(1840,-770,180,30,'beam');
  P(1860,-940,150,20,'beam');L.fauna=[{kind:'cabra',x:870,y:-560,x0:800,x1:940},{kind:'fara',x:1935,y:-920}];
  // hueco largo: planear o que un anclado sostenga la cuerda
  P(2360,-740,220,30,'beam');
  L.movers=[{x:2040,y:-760,w:110,h:22,ax:190,ay:0,period:4.5},{x:3720,y:-380,w:110,h:22,ax:270,ay:0,period:4.4}]; // plataformas que van y vienen
  P(2620,-560,40,560,'wall'); // tabique: por el suelo no se llega al final
  P(2700,-620,200,30,'beam');P(2980,-500,200,30,'beam');P(3260,-380,440,30,'beam');
  L.fauna.push({kind:'sisea',x:2800,y:-620,x0:2715,x1:2885}); // Sisea enroscada en la viga: sisea y lanza una mordida rápida
  // zona nueva: segunda plataforma móvil hasta una viga más alta (escalera si alguien cae)
  P(4130,-480,370,30,'beam');L.ladders.push({x:4086,y:-510,w:44,h:510});
  L.cps=[{x:140,y:0,w:200},{x:1160,y:-640,w:160},{x:2470,y:-740,w:180},{x:3420,y:-380,w:160}];
  L.corn=[{x:490,y:-560},{x:870,y:-600},{x:1410,y:-700},{x:2190,y:-820},{x:2800,y:-660},{x:3900,y:-460}];
  L.goal={x:4420,y:-480,door:true};
  L.signs=[
   {x:170,y:-300,t:['¡Suban por la escalera (mantener saltar)!','Don Ramiro alumbra con su linterna']},
   {x:560,y:-720,t:['Las vigas altas: una caída','desde aquí fríe a cualquiera']},
   {x:1700,y:-900,t:['Anclen a uno (anclar) antes de saltar:','la cuerda sostiene al que cae']},
   {x:2190,y:-990,t:['¡Hueco largo! Planeen (mantengan saltar)','o súbanse a la plataforma que se mueve']},
   {x:3900,y:-600,t:['Otra plataforma móvil:','¡salten juntos!']},
   {x:4380,y:-660,t:['¡Salida al pajar!']}];
 }),
 makeLevel('Escape por el Tragaluz',(L,P,B)=>{
  L.sub='1.5';L.music='1.5';
  L.chaser='gato';L.spawnC={x:1300,y:0};L.need=['alto','planeo','rescate'];
  P(-300,0,2000,500,'ground');P(-300,-4300,300,4300,'wall');P(1400,-4300,300,4300,'wall');
  P(380,-70,160,70,'hay');P(560,-150,160,150,'hay');B(760,-240,200);B(1020,-330,180);B(1220,-420,180);B(880,-520,260);
  P(520,-600,300,30,'wood');
  P(300,-745,220,145,'crate');B(40,-830,180);B(260,-940,200);B(520,-1020,160);
  P(700,-1100,300,30,'wood');
  P(200,-1120,260,30,'metal');B(20,-1210,150);B(230,-1300,150);B(440,-1390,150);B(650,-1480,150);B(860,-1570,150);
  P(1060,-1660,340,30,'wood');P(1280,-1805,120,145,'crate');
  B(1080,-1890,160);B(860,-1980,150);B(640,-2070,150);B(420,-2160,150);B(200,-2250,150);
  P(400,-2340,320,30,'wood');
  P(960,-2360,240,30,'metal');B(1240,-2450,150);B(1020,-2540,150);B(800,-2630,150);B(560,-2780,160);B(340,-2870,150);
  // atajo secreto (lo revela el Maestro Pluma)
  P(250,-2470,120,20,'secret');P(90,-2590,120,20,'secret');P(250,-2710,120,20,'secret');P(90,-2840,120,20,'secret');
  P(40,-2960,280,30,'wood');
  B(380,-3050,150);B(590,-3140,150);B(800,-3230,150);P(1190,-3250,210,30,'metal');P(1290,-3395,110,145,'crate');
  P(1000,-3480,260,30,'gold');
  L.cps=[{x:180,y:0},{x:850,y:-1100},{x:560,y:-2340}];
  L.corn=[{x:960,y:-560},{x:110,y:-870},{x:930,y:-1610},{x:270,y:-2290},{x:620,y:-3180}];
  L.goal={x:1130,y:-3480};
  L.signs=[
   {x:250,y:-250,t:['A/D moverse · W saltar','Mantén W en el aire: aletear']},
   {x:1000,y:-160,t:['¡Zarpas trepa detrás de ustedes!','Salta hacia el que va más arriba']},
   {x:740,y:-790,t:['¡Muro alto!','Ancla un pollo (S) y súbete encima']},
   {x:600,y:-1240,t:['Hueco: salta, ancla al otro lado','y JALA la cuerda (W anclado)']},
   {x:700,y:-1760,t:['Un pollo anclado aguanta','máx. 3 pollos colgando']},
   {x:1000,y:-2770,t:['Pirámide de pollos:','apílense para subir']},
   {x:1130,y:-3640,t:['¡EL TRAGALUZ!','El Huevo de Oro marca la salida']}];
 }),
 makeLevel('Patio de Lluvia',(L,P,B)=>{
  L.sub='2.1';L.scen='Escenario 2: El Corral y el Lodazal';L.music='escenario1';
  L.x0=0;L.x1=3300;L.top=-700;L.backdrop='yard';L.rain=true;L.chaser='esposa';L.spawnC={x:60,y:0};L.need=['romper','distraer','planeo'];
  P(-300,0,3900,500,'yard');P(-300,-1600,300,1600,'barnwall');P(3300,-1600,300,1600,'fence');
  L.mud=[{x:430,w:190},{x:1030,w:170},{x:2150,w:200},{x:2450,w:250}];
  P(250,-110,170,110,'cow'); // Margarita: muro con lomo de trampolín
  P(700,-92,70,92,'drum');
  L.fragile=[{x:1380,y:-240,w:24,h:240,fence:1}]; // cerca podrida: Barrito sirve de ariete
  P(1500,-190,560,190,'crate');
  P(2100,-280,140,24,'wetwood');P(2260,-370,140,24,'wetwood');P(2060,-470,150,24,'wetwood');
  P(2230,-92,70,92,'drum');P(1760,-560,240,30,'wetwood');
  // zona nueva: lodazal largo con plataforma móvil por encima, barril y escalones hasta el Huevo de Oro
  L.movers=[{x:2430,y:-100,w:110,h:22,ax:300,ay:0,period:4.6}];
  P(2860,-92,70,92,'drum');P(2950,-200,130,24,'wetwood');P(3100,-310,180,24,'wetwood');P(2960,-420,130,30,'gold');
  L.boxes=[{kind:'pig',x:1060,y:0}];L.fauna=[{kind:'pisco',x:1900,y:-190,x0:1800,x1:2030}];
  L.calf={every:11};L.milk={every:6.5}; // Margarita suelta leche cada 6,5 s
  L.cps=[{x:140,y:0,w:200},{x:1250,y:0,w:150},{x:2170,y:-280,w:120}];
  L.corn=[{x:335,y:-190},{x:735,y:-130},{x:1300,y:-40},{x:1780,y:-230},{x:2330,y:-410},{x:2640,y:-160}];
  L.goal={x:3025,y:-420};
  L.signs=[
   {x:335,y:-330,t:['Margarita: ¡su lomo es un trampolín!','y a veces suelta un chorro de leche: ¡resbala!']},
   {x:820,y:-330,t:['¡MUUU! = Lulú en estampida:','salten o súbanse a algo']},
   {x:1180,y:-360,t:['Barrito sirve de ariete: empújenlo','contra la cerca podrida (o rómpanla)']},
   {x:1000,y:-500,t:['Si se infla: aléjense, anclen','o agárrense del collar (S)']},
   {x:2600,y:-330,t:['Lodazal: súbanse a la plataforma','que cruza por encima']},
   {x:3025,y:-580,t:['¡EL HUEVO DE ORO!']}];
 }),
 makeLevel('Zanja de Barro',(L,P)=>{
  L.sub='2.2';L.scen='Escenario 2: El Corral y el Lodazal';L.music='escenario1';
  L.x0=0;L.x1=4300;L.top=-800;L.backdrop='yard';L.rain=true;L.chaser='trabajador';L.fondo22=true;L.spawnC={x:40,y:-140};L.need=['planeo','alto','romper'];
  // piezas con arte propio (escenarios/2.2 Zanja de Barro/juego/): img22 = nombre del png; caja = se estira a la caja entera;
  // bote = rebota como el lomo de Margarita; deco = adornos que se dibujan sobre la plataforma (base en y)
  const Q=(x,y,w,h,t,o)=>{const q={x,y,w,h,t,...o};L.plats.push(q);return q;};
  // el fondo de la zanja va primero: las orillas se dibujan encima y tapan su corte
  Q(1000,0,2300,500,'yard',{img22:'suelo'});
  Q(-300,-140,1300,640,'yard',{img22:'suelo',deco:[{k:'letrero',x:-10,y:-136,w:96,txt:['Zanja','de Barro']},{k:'cerca',x:110,y:-140,w:150},{k:'charco',x:640,y:-136,w:120},{k:'borde_izq',x:850,y:40,w:375,yb:0}]});
  Q(3300,-300,1300,800,'yard',{img22:'suelo',deco:[{k:'borde_der',x:2860,y:40,w:690,yb:0},{k:'cerca',x:3420,y:-300,w:150},{k:'poste_cuerda',x:4180,y:-296,w:46}]});
  P(-300,-1600,300,1600,'fence');P(4300,-1600,300,1600,'fence');
  // A · orilla del patio: barro poco hondo (frena) y sacos
  L.mud=[{x:420,w:200},{x:1000,w:2300,v0:1098,v1:2988}];
  Q(700,-205,110,65,'crate',{img22:'sacos'});
  // B · tablones que van y vienen sobre el barro hondo; neumático que hace rebotar; barril y roca
  L.movers=[{x:1080,y:-190,w:150,h:22,ax:330,ay:0,period:4.8,img22:'tablon_colgante'}];
  Q(1650,-70,120,70,'crate',{img22:'neumatico',caja:1,bote:1});
  Q(1730,-250,150,24,'wetwood',{img22:'tablon'});
  Q(1900,-104,90,104,'crate',{img22:'barril',caja:1});
  Q(2010,-40,150,40,'crate',{img22:'roca',dy:6});
  // C · Barrito en el lodo y la cerca podrida
  L.boxes=[{kind:'pig',x:2230,y:0}];
  L.fragile=[{x:2440,y:-240,w:40,h:240,fence:1,img22:'cerca_podrida'}];
  // D · red para subir al puente colgante; del puente a la orilla alta se llega planeando (o por la otra red)
  L.ladders=[{x:2600,y:-430,w:44,h:430,img22:'red_cuerda'},{x:3256,y:-300,w:44,h:300,img22:'red_cuerda'}];
  Q(2650,-430,340,22,'wetwood',{img22:'puente_colgante'});
  // E · subida por barriles y sacos hasta el Huevo de Oro
  Q(3550,-380,90,80,'crate',{img22:'caja',caja:1});Q(3700,-404,90,104,'crate',{img22:'barril',caja:1});
  Q(3850,-500,150,24,'wetwood',{img22:'tablon'});
  Q(4000,-404,90,104,'crate',{img22:'barril',caja:1});Q(4000,-508,90,104,'crate',{img22:'barril',caja:1});
  L.cps=[{x:120,y:-140,w:200},{x:2085,y:-40,w:120},{x:3420,y:-300,w:150}];
  L.corn=[{x:520,y:-270},{x:755,y:-300},{x:1300,y:-290},{x:1805,y:-340},{x:2300,y:-160},{x:2820,y:-520},{x:3150,y:-440},{x:3925,y:-590}];
  L.goal={x:4045,y:-508};
  L.signs=[
   {x:300,y:-340,t:['¡La Zanja de Barro!','El barro frena: no se queden quietos']},
   {x:1250,y:-400,t:['Súbanse a los tablones','y reboten en el neumático']},
   {x:2300,y:-420,t:['Barrito es un escalón… y un ariete:','empújenlo contra la cerca podrida']},
   {x:2900,y:-620,t:['Del puente a la orilla:','¡planeen! (W en el aire)']},
   {x:4045,y:-680,t:['¡EL HUEVO DE ORO!']}];
 }),
];
for(const sub in window.RR_NIVELES||{}){const i=LEVELS.findIndex(l=>l.sub===sub);if(i>=0&&!LEVELS[i].fromData)LEVELS[i]=levelFromData(sub,LEVELS[i].name);}
/* Subniveles nuevos (creados con «＋ Nuevo subnivel» del editor, listados en niveles/lista.js): se suman a la lista en
   su lugar. «despues» = el subnivel tras el que va (si no está, van al final, ordenados por número). */
{const nuevos=Object.keys(window.RR_NIVELES||{}).filter(sub=>!LEVELS.some(l=>l.sub===sub)).sort((a,b)=>parseFloat(a)-parseFloat(b)||a.localeCompare(b));
 for(const sub of nuevos){const d=window.RR_NIVELES[sub];if(!d||!Array.isArray(d.plats))continue;const LV=levelFromData(sub,d.name||sub);
  const j=d.despues?LEVELS.findIndex(l=>l.sub===d.despues):-1;if(j>=0)LEVELS.splice(j+1,0,LV);else LEVELS.push(LV);}}
/* 2 nidos de control por subnivel (además del de salida): se queda con los que caen más cerca de 1/3 y 2/3 del recorrido.
   El recorrido completo (con todos los nidos originales) se conserva para la IA y la vista previa. */
for(const LV of LEVELS){if(LV.fromData)continue; // los de datos ya traen sus nidos y su recorrido
 if(!LV.route)LV.route=[...LV.cps.map(c=>({x:c.x,y:c.y})),{x:LV.goal.x,y:LV.goal.y}];
 if(LV.cps.length<=3)continue;const pts=LV.route;let acc=0;const S=pts.map((q,i)=>i?(acc+=Math.hypot(q.x-pts[i-1].x,q.y-pts[i-1].y)):0),len=acc;
 const sOf=c=>{let b=1e18,bs=0;pts.forEach((q,i)=>{const d=Math.hypot(q.x-c.x,q.y-c.y);if(d<b){b=d;bs=S[i];}});return bs;};
 const rest=LV.cps.slice(1).map(c=>({c,s:sOf(c)})),pick=[];
 for(const f of[1/3,2/3]){let best=null;for(const r of rest)if(!pick.includes(r)&&(!best||Math.abs(r.s-len*f)<Math.abs(best.s-len*f)))best=r;pick.push(best);}
 LV.cps=[LV.cps[0],...pick.sort((a,b)=>a.s-b.s).map(r=>r.c)];}
for(const l of LEVELS)l.esc=parseInt(l.sub)||1;
// 1.1 a 1.5 tienen pantalla de carga propia (el título va pintado en la imagen)
// pantallas de carga propias por subnivel (el título va pintado en la imagen); 2.2 queda lista para cuando exista el nivel
const LOAD_ART={'1.1':[1032,696,1334,726],'1.2':[1032,696,1334,726],'1.3':[1032,696,1334,726],'1.4':[1032,696,1334,726],'1.5':[1032,696,1334,726],'2.1':[1031,696,1333,726],'2.2':[998,695,1334,727]};
for(const l of LEVELS)if(LOAD_ART[l.sub]){l.loadImg='img/carga/nivel-'+l.sub.replace('.','-')+'.jpg';l.loadBar=LOAD_ART[l.sub];l.painted=true;}
let L=LEVELS[0],levelIdx=0;
/* ---------- tutorial interactivo (niveles/tutorial.js) ----------
   Un mapa propio, fuera de la lista de niveles (no se ve ningún subnivel), con un ave del jugador y una de la CPU.
   Cada paso espera a que el jugador haga la acción; arriba se ve la tarjeta del paso y el mapa del tutorial. */
let tutorial=null,TUT=null;const TUT_KEY='rr_tutorial_ok';
const tutorialHecho=()=>{try{return localStorage.getItem(TUT_KEY)==='1';}catch(e){return true;}};
function tutLevel(){if(!TUT&&window.RR_TUTORIAL){const d=RR_TUTORIAL.nivel,L0=makeLevel(d.name,()=>{}),T=JSON.parse(JSON.stringify(d));
  for(const k in L0)if(!(k in T))T[k]=L0[k];T.fromData=true;T.esc=1;if(T.g11)g11Defaults(T.g11);TUT=T;}return TUT;}
function startTutorial(){if(!tutLevel())return false;const s1=lobby.slots[1];
 tutorial={i:0,t:0,ok:0,seen:{},glide:0,anch:0,sel0:null,box0:null,flash:{},back:{count:lobby.count,cpu:s1.cpu,dev:s1.dev}};
 try{localStorage.setItem(TUT_KEY,'1');}catch(e){} // solo aparece solo la primera vez; después se repite con «Cómo jugar»
 lobby.count=2;s1.cpu=true;loadLevel(()=>realStart(),1.6);return true;}
// terminar o saltar el tutorial: directo al nivel 1.1 con la bandada que se eligió en el lobby
function tutToLevel(){endTutorial(true);chickens=[];P=null;advT=0;levelIdx=0;practice=$('optPractice').checked;loadLevel(()=>realStart());}
// saltar el paso actual (desde la pausa)
function tutSkipStep(){const T=tutorial;if(!T)return;T.ok=.01;resume();}
function endTutorial(done){if(!tutorial)return;const b=tutorial.back,s1=lobby.slots[1];lobby.count=b.count;s1.cpu=b.cpu;s1.dev=b.dev;tutorial=null;
 if(done)try{localStorage.setItem(TUT_KEY,'1');}catch(e){}}
// teclas o botones de cada acción, según cómo juegue (teclado, mando o pantalla táctil)
function tutKeys(){const pad=window.RRPad&&RRPad.device==='pad'&&RRPad.list().length;
 if(TOUCH_UI&&!pad)return{izq:'◀',der:'▶',saltar:'el botón de saltar',abajo:'el botón de anclar',golpe:'el botón de golpe',hab:'el botón de habilidad',hab2:'el botón Hab. 2',empujar:'el botón de empujar',cambiar:'el botón de cambiar de ave'};
 if(pad){const M=RRConfig.settings.pad.map,b=a=>'['+RRPad.label((M[a]||[])[0])+']';return{izq:'la palanca ◀',der:'la palanca ▶',saltar:b('jump'),abajo:b('down'),golpe:b('hit'),hab:b('ab'),hab2:b('ab2'),empujar:b('push'),cambiar:b('prev')+' / '+b('next')};}
 const K=RRConfig.settings.keys.kb1,k=a=>'['+RRConfig.keyLabel((K[a]||[])[0])+']';
 return{izq:k('l'),der:k('r'),saltar:k('jump'),abajo:k('down'),golpe:k('hit'),hab:k('ab'),hab2:k('ab2'),empujar:k('push'),cambiar:k('prev')+' / '+k('next')};}
// el jugador hizo la acción (se llama después de cada paso de física, antes de que se borren las pulsaciones)
function tutSeen(){const pm=players[0];if(!pm||!chickens[pm.sel])return;const k=chickens[pm.sel].ctrl,F=tutorial.flash;for(const n of['jp','ab','ab2','hit','pu'])if(k[n])tutorial.seen[n]=true;
 for(const n of['l','r','jh','ap','ab','ab2','hit','pu'])if(k[n])F[n]=playTime;}
function tutUpdate(dt){const T=tutorial;if(!T||state!=='play'||!window.RR_TUTORIAL)return;const p=RR_TUTORIAL.pasos[T.i];if(!p)return;T.t+=dt;
 const pm=players[0],c=pm?chickens[pm.sel]:chickens[0];if(!c)return;if(T.sel0==null)T.sel0=pm?pm.sel:0;
 if(c.flapping&&!c.grounded&&c.x>=(p.meta.desde??-1e9))T.glide+=dt;T.anch=c.anchored?T.anch+dt:0;
 if(T.ok>0){T.ok-=dt;if(T.ok<=0){T.i++;T.t=0;T.seen={};T.glide=0;T.anch=0;T.sel0=pm?pm.sel:0;T.box0=null;}return;}
 const m=p.meta;let hecho=false;
 switch(m.tipo){
  case 'x':hecho=c.x>=m.x;break;
  case 'todos':hecho=chickens.every(o=>o.dead||o.x>=m.x);break;
  case 'planear':hecho=T.glide>=m.s;break;
  case 'anclar':hecho=T.anch>=m.s;break;
  case 'nido':hecho=cpIndex>=m.n;break;
  case 'caja':{const b=boxes[0];if(!b){hecho=true;break;}if(T.box0==null)T.box0=b.x;hecho=Math.abs(b.x-T.box0)>=m.d||chickens.some(o=>!o.dead&&o.grounded&&o.y+R<-60&&o.x>2640&&o.x<2800);break;}
  case 'romper':hecho=fragile.every(f=>f.broken);break;
  case 'maiz':hecho=corn.some(o=>o.got);break;
  case 'pluma':hecho=!!g11&&g11.plumas>=1;break;
  case 'tecla':hecho=!!T.seen[m.k];break;
  case 'arriba':hecho=c.grounded&&c.y+R<=m.y&&Math.abs(c.x-m.x)<(m.r||90);break;
  case 'cambiar':hecho=!!pm&&pm.sel!==T.sel0;break;
  case 'ok':hecho=T.t>.8&&!!T.seen.jp;break;}
 if(hecho){T.ok=.9;RRAudio.blip('ok');pop(c.x,c.y-60,['¡Bien!','¡Eso es!','¡Perfecto!','¡Así se hace!'][T.i%4],'#9cff8a');
  for(let k=0;k<18;k++)parts.push({x:c.x,y:c.y-20,vx:(Math.random()-.5)*360,vy:-120-Math.random()*260,r:3,life:0,max:1+Math.random()*.4,col:['#ffcf3f','#9cff8a','#6cc6ff','#ff8fa3'][k%4],feather:k%3===0?1:0});}}
// tecla que pide el paso (para dibujarla grande y que se ilumine al pulsarla)
const TUT_ACC={x:['l','r'],todos:['l','r'],planear:['jh'],anclar:['ap'],caja:['pu'],romper:['hit'],tecla:null,ok:['jh'],salida:['l','r'],nido:['l','r'],maiz:['l','r'],pluma:['l','r'],arriba:['jh']};
const TUT_LAB={l:'izq',r:'der',jh:'saltar',ap:'abajo',pu:'empujar',hit:'golpe',ab:'hab',ab2:'hab2'};
// en el mundo: flecha que rebota sobre el objetivo del paso y un anillo donde hay que llegar
function drawTutWorld(t){const T=tutorial;if(!T||!window.RR_TUTORIAL)return;const p=RR_TUTORIAL.pasos[T.i];if(!p||p.marca==null||T.ok>0)return;
 const x=p.marca,gy=p.marcaY!=null?p.marcaY:groundBelow(x,-1600,2400),y=(gy<1e8?gy:0)-70,b=Math.abs(Math.sin(t*4))*14,late=T.t>10;
 ctx.save();ctx.globalAlpha=.9;ctx.translate(x,y-b);poly([[-16,-26],[16,-26],[16,-6],[26,-6],[0,18],[-26,-6],[-16,-6]],late?'#ff9a3f':'#ffcf3f',3);ctx.restore();
 ctx.save();ctx.globalAlpha=.35+.25*Math.sin(t*5);ctx.strokeStyle='#ffcf3f';ctx.lineWidth=4;ctx.beginPath();ctx.ellipse(x,y+70,46+6*Math.sin(t*5),12,0,0,Math.PI*2);ctx.stroke();ctx.restore();}
function tutText(s,K){return s.replace(/\{(\w+)\}/g,(a,k)=>K[k]||a);}
// tarjeta del paso + mapa del tutorial (pantalla, no mundo)
function drawTutorial(){const T=tutorial;if(!T||!window.RR_TUTORIAL||!inGame())return;const S=RR_TUTORIAL.pasos,p=S[Math.min(T.i,S.length-1)],K=tutKeys();
 const small=W<900,fs=small?13:15,x=small?256:Math.max(20,(W-Math.min(720,W-40))/2),w=small?W-268:Math.min(720,W-40),lines=p.texto.map(s=>tutText(s,K));
 const lh=fs+5,h=34+lines.length*lh+70,y=small?12:78;
 ctx.save();rr(x,y,w,h,12);ctx.fillStyle='rgba(28,18,10,.88)';ctx.fill();ctx.lineWidth=3;ctx.strokeStyle=T.ok>0?'#9cff8a':'#ffcf3f';ctx.stroke();
 hudText('Paso '+(T.i+1)+' de '+S.length+' · '+p.titulo,x+14,y+22,fs+2,T.ok>0?'#9cff8a':'#ffcf3f');
 lines.forEach((s,i)=>hudText(s,x+14,y+44+i*lh,fs,'#fff'));
 // mapa: una marca por paso a lo largo del recorrido, la bandada y la salida
 const my=y+h-16,mx0=x+20,mx1=x+w-20,Lt=L,sx=v=>mx0+(mx1-mx0)*clamp((v-Lt.x0)/(Lt.x1-Lt.x0),0,1);
 ctx.strokeStyle='rgba(255,230,170,.45)';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(mx0,my);ctx.lineTo(mx1,my);ctx.stroke();
 S.forEach((q,i)=>{const X=sx(q.marca||0),done=i<T.i||(i===T.i&&T.ok>0);ell(X,my,i===T.i?6:4,i===T.i?6:4,0,done?'#9cff8a':i===T.i?'#ffcf3f':'#7a6a55',0);});
 for(const cp of L.cps)poly([[sx(cp.x)-5,my-9],[sx(cp.x)+5,my-9],[sx(cp.x),my-3]],'#ffe08a',0);
 if(L.goal)hudText('🚪',sx(L.goal.x),my+5,13,'#fff','center');
 for(const c of chickens)if(!c.dead)ell(sx(c.x),my,3.5,3.5,0,c===chickens[(players[0]||{}).sel]?'#6cc6ff':'#ffffff',0);
 hudText(TOUCH_UI?'Pausa: saltar el tutorial':'[Esc] pausa · saltar el tutorial',x+w-12,y+22,12,'#d9c7a5','right');
 // la(s) tecla(s) del paso: se encienden en verde cuando las pulsa
 const acc=p.meta.tipo==='tecla'?[p.meta.k==='pu'?'pu':p.meta.k]:p.meta.tipo==='cambiar'?null:TUT_ACC[p.meta.tipo];
 if(acc&&T.ok<=0){let kx=x+w-14;const ky=y+h-62;for(const a of acc.slice().reverse()){const lab=(K[TUT_LAB[a]]||'').replace(/^\[|\]$/g,'')||'?',hot=playTime-(T.flash[a]??-9)<.25;
   ctx.font='900 '+(fs+2)+'px Nunito,system-ui,sans-serif';const tw=Math.max(34,ctx.measureText(lab).width+18);kx-=tw;
   rr(kx,ky+(hot?2:0),tw,30,7);ctx.fillStyle=hot?'#9cff8a':'#fff6e2';ctx.fill();ctx.lineWidth=3;ctx.strokeStyle=hot?'#2f8a3a':'#8a6a3a';ctx.stroke();
   ctx.fillStyle='#3b2010';ctx.textAlign='center';ctx.fillText(lab,kx+tw/2,ky+21+(hot?2:0));kx-=8;}}
 // progreso de los pasos que piden mantener algo
 const need=p.meta.tipo==='planear'?p.meta.s:p.meta.tipo==='anclar'?p.meta.s:0;
 if(need&&T.ok<=0){const f=clamp((p.meta.tipo==='planear'?T.glide:T.anch)/need,0,1);rr(x+14,y+h-34,w*.4,7,3);ctx.fillStyle='rgba(255,255,255,.2)';ctx.fill();rr(x+14,y+h-34,w*.4*f,7,3);ctx.fillStyle='#9cff8a';ctx.fill();}
 // pista: si tarda, una ayuda extra que parpadea
 if(p.pista&&T.t>10&&T.ok<=0){ctx.globalAlpha=.75+.25*Math.sin(playTime*6);hudText('💡 '+tutText(p.pista,K),x+14,y+h+18,fs,'#ffcf3f');ctx.globalAlpha=1;}
 ctx.restore();}
const PIG={w:100,h:82,dw:102,dh:108},CRATE={w:56,h:48};
// cerdo (Barrito): tiras por acción preparadas con tools/sprites/preparar_cerdo.py (window.RR_PIG)
const PIGS=window.RR_PIG||null,pigAnim={};if(PIGS){for(const k of Object.keys(PIGS.anim))pigAnim[k]=loadImg('sprites/pig/'+k+'.webp');pigAnim.gas=loadImg('sprites/pig/gas.webp');}
let boxes=[],bales=[];
function resetDynamics(){
 boxes=L.boxes.map(b=>b.kind==='pig'
  ?{kind:'pig',x:b.x,y:b.y-PIG.h,w:PIG.w,h:PIG.h,vx:0,vy:0,dx:0,dy:0,perPush:380,resist:400,face:-1,state:'idle',t:0,near:0,cd:1.5,push:0,breath:Math.random()*6,rear:1}
  :{kind:'crate',x:b.x,y:b.y-(b.h||CRATE.h),w:b.w||CRATE.w,h:b.h||CRATE.h,vx:0,vy:0,dx:0,dy:0,perPush:300,resist:b.heavy?420:120,push:0,art:b.art,capa:b.capa}); // heavy: 2 aves (o un ave fuerte)
 bales=L.bales.map(b=>({px:b.px,py:b.py,len:b.len,w:200,h:66,th:0,om:0,cx:b.px,cy:b.py+b.len,dx:0,dy:0,capa:b.capa}));
 gates=L.gates.map(g=>({...g,open:0,opening:false,levers:g.levers.map(v=>({...v}))}));
 fragile=L.fragile.map(mkFragile);
 movers=L.movers.map(m=>({...m,bx:m.x,by:m.y,t:m.fase||0,dx:0,dy:0})); // fase: s de desfase (poleas alternadas)
 milk=L.milk?{state:'wait',t:L.milk.every-3,sp:0,puddles:[]}:null;
 corn=L.corn.map(o=>({...o,got:false}));
 calf=L.calf?{state:'wait',t:L.calf.every-4,x:0,dir:-1}:null;
 pegs.length=0;projs.length=0;revealed=false;cowSq=0;
 fauna=L.fauna.map(f=>({...f,face:-1,state:FAUNA[f.kind].hang?'idle':'walk',t:0,cd:0,hit:[],tg:-1,dur:0}));
 g11=L.g11?g11Make():null;g12=L.g12?g12Make():null;g13=L.g13?g13Make():null;g14=L.g14?g14Make():null;g15=L.g15?g15Make():null;actMake();
}
let gates=[],fragile=[],movers=[],milk=null,corn=[],calf=null,revealed=false,cowSq=0,fauna=[];const pegs=[],projs=[];
/* tablas podridas: se parten en celdas para que una granada haga un hueco y no tumbe el muro entero.
   sync = caja reforzada (sin celdas): cae con N golpes de aves distintas casi a la vez */
const CELL=30;
function mkFragile(f){const o={...f,hp:1.2,broken:false,shake:0,force:0,hits:[],hitT:0,cells:null};
 if(!f.sync){const cols=Math.max(1,Math.round(f.w/CELL)),rows=Math.max(1,Math.round(f.h/CELL)),cw=f.w/cols,ch=f.h/rows;o.cells=[];
  for(let j=0;j<rows;j++)for(let i=0;i<cols;i++)o.cells.push({x:f.x+i*cw,y:f.y+j*ch,w:cw,h:ch,broken:false});}
 return o;}
/* sangre compartida y efectos de equipo */
let blood=BLOOD_MAX,hurtFx=0,healFx=0,drainAcc=0,buffSpd=0,flapT=0,reelT=0,revealT=0,ropeExtT=0,zenT=0,equilT=0,lastSyncPop=-9,banner=null,titleCard=null,advT=0,P=null;
const pin=c=>c.anchored||!!c.caught||!!c.swing12||!!c.held12;
const teamHas=k=>chickens.some(c=>!c.dead&&c.def[k]);
function hurt(a,x,y,txt){if(state!=='play'||a<=0)return;a*=DK().dmg;blood=Math.max(practice?1:0,blood-a);hurtFx=Math.min(1,hurtFx+(a<1?a*.12:.3+a/40));
 if(x!==undefined)pop(x,y,'−'+Math.round(a)+'%'+(txt?' '+txt:''),'#ff5a4a');if(blood<=0)gameOver();}
function heal(a,x,y,txt){if(blood>=BLOOD_MAX)return;blood=Math.min(BLOOD_MAX,blood+a);healFx=1;pop(x,y,'+'+a+'%'+(txt?' '+txt:''),'#9cff8a');}
function setBanner(title,sub,dur){banner={title,sub,t:0,dur:dur||3};}

/* ---------- estado ---------- */
let chickens=[],segs=[],players=[],N=0,cpIndex=0,deaths=0,playTime=0,best=0,dying=null,state='menu',practice=false;
const parts=[],pops=[],deathFx=[];let shake=0;
const cam={x:600,y:-200,z:1};
const DEVICES=[['kb1','Teclado (WASD)'],['kb2','Teclado (flechas)'],['gp0','Mando 1'],['gp1','Mando 2'],['gp2','Mando 3'],['gp3','Mando 4']];
/* equipo local: count = aves del equipo (2 a 6). Cada casilla la maneja una persona (dev) o la CPU (cpu:true).
   J1 siempre es una persona; un mando nuevo se suma con Start y el teclado con Enter, ocupando una casilla de CPU. */
/* dificultad de la partida (Opciones de cada partida, local u online): ajusta cada subnivel.
   chase: velocidad del perseguidor · gap: distancia inicial · dmg: sangre que se pierde · y en el 1.1: segundos que la
   linterna se apaga en cada barrido, tiempo de luz antes de que Don Ramiro los vea, temblor del tablón flojo, pausas de
   Shyru y de la paca del gancho, y fuerza del saco. */
const DIFF={
 facil:{name:'Fácil',chase:.8,gap:1.3,dmg:.6,lampOff:3,litKill:.9,loose:2.4,cat:1.5,hook:1.5,sack:.75,note:'Perseguidor más lento y lejos, se pierde menos sangre y la linterna se apaga 3 s.'},
 medio:{name:'Medio',chase:1,gap:1,dmg:1,lampOff:2,litKill:.5,loose:1.5,cat:1,hook:1,sack:1,note:'Como está diseñado el subnivel. La linterna se apaga 2 s en cada barrido.'},
 dificil:{name:'Difícil',chase:1.2,gap:.8,dmg:1.35,lampOff:1.2,litKill:.35,loose:1,cat:.7,hook:.7,sack:1.15,note:'Perseguidor más rápido y cerca, más daño, trampas más seguidas y la linterna casi no se apaga.'}};
let diffKey=(()=>{try{const v=localStorage.getItem('rrr-dif');return DIFF[v]?v:'medio';}catch(e){return 'medio';}})();
const DK=()=>DIFF[diffKey]||DIFF.medio;
function setDiff(k,save){if(!DIFF[k])return;diffKey=k;if(save)try{localStorage.setItem('rrr-dif',k);}catch(e){}}
const lobby={count:(()=>{try{return +localStorage.getItem('rrr-equipo')||2;}catch(e){return 2;}})(),chaser:'nivel',active:0,slots:[{char:2,dev:'kb1',cpu:false},{char:1,dev:'kb2',cpu:true},{char:0,dev:'gp0',cpu:true},{char:3,dev:'gp1',cpu:true},{char:4,dev:'gp2',cpu:true},{char:5,dev:'gp3',cpu:true}]};
/* aves del equipo local: 1 (solo, sin compañeros: los retos de equipo se adaptan) a 6 */
const teamN=()=>Math.max(1,Math.min(6,lobby.count|0||1));
const slotHuman=i=>i<teamN()&&(i===0||(!lobby.slots[i].cpu&&lobby.slots[i].dev!=='wait'));
const slotWait=i=>i>0&&i<teamN()&&!lobby.slots[i].cpu&&lobby.slots[i].dev==='wait';

function makeChicken(i,di){const d=DEFS[di],stMax=STAMINA*d.stam;return{i,def:d,x:0,y:0,vx:0,vy:0,face:1,grounded:false,onChicken:false,anchored:false,stamina:stMax,stMax,coyote:0,jumpBuf:0,ropeCd:0,strain:0,load:0,dead:false,flapping:false,hang:false,pullHeld:false,anim:Math.random()*10,st:'idle',
 abCd:0,ab2Cd:0,hideT:0,sprintT:0,charges:AB[d.ab].ch||0,shield:d.shield,caught:null,esc:0,dash:0,dashV:0,roll:false,pogo:false,pogoArm:false,anchorT:0,glideT:0,wallT:0,wallSide:0,lastJump:-9,tangoUsed:false,sparkUsed:false,calfCd:0,
 ctrl:{l:false,r:false,jh:false,jp:false,ap:false,ab:false,pu:false,hit:false}};}
function buildTeam(net){
 N=teamN();
 chickens=[];for(let i=0;i<N;i++){chickens.push(makeChicken(i,lobby.slots[i].char));ensureDef(chickens[i].def);}
 segs=[];for(let i=0;i<N-1;i++){const base=MAXL*(chickens[i].def.rope||chickens[i+1].def.rope?1.27:1);segs.push({a:i,b:i+1,max:base,base,rest:REST});}
 // online: todos los de la sala son personas; local: solo las casillas que no son CPU (las de CPU las lleva botDrive)
 players=[];for(let k=0;k<(net?lobby.count:N);k++)if(net||slotHuman(k))players.push({sel:k,dev:lobby.slots[k].dev,color:PCOLORS[k],label:'J'+(k+1)});
}
function respawn(first){const cp=L.cps[cpIndex],sp=Math.min(40,(cp.w||240)/N);
 chickens.forEach((c,i)=>{c.grab=null;c.climb=false;c.gassed=0;c.x=cp.x+(i-(N-1)/2)*sp;c.y=cp.y-R-1;c.vx=c.vy=0;c.dead=false;c.anchored=false;c.strain=0;c.stamina=c.stMax;c.face=1;c.hang=false;
  c.caught=null;c.esc=0;c.dash=0;c.roll=false;c.pogo=c.pogoArm=false;c.anchorT=0;c.glideT=0;c.guard=0;c.hideT=0;c.sprintT=0;c.carrying=null;c.carriedBy=null;c.safeT=0;c.thrownT=0;c.dizzyT=0;c.happyT=0;});
 segs.forEach(s=>{s.max=s.base;s.rest=REST});dying=null;deathFx.length=0;
 for(let i=projs.length-1;i>=0;i--)if(projs[i].enemy)projs.splice(i,1);
 if(P){P.carry=null;P.stun=0;P.vx=P.vy=0;P.phys=false;P.hideCd=0;const cpP=L.pan==='x'?cp.x*LDIR():-(cp.y-R);
  if(first){const gap=(L.gap||START_GAP)*DK().gap;P.sp=cpP-gap;P.dist=gap;P.trend=0;P.state='intro';P.t=0;P.boost=14;setBanner(P.K.shout,P.K.name+' los vio: está a '+Math.round(gap/PASO)+' pasos · ¡corran!',3.2);}
  else{P.sp=Math.min(P.sp,cpP-START_GAP*.55);P.dist=cpP-P.sp;P.state='wait';P.t=0;}}}
function pop(x,y,text,color){pops.push({x,y,text,color:color||'#fff',t:0});}
function puff(x,y,n,col){for(let k=0;k<n;k++)parts.push({x,y,vx:(Math.random()-.5)*160,vy:-Math.random()*80,r:4+Math.random()*5,life:0,max:.45+Math.random()*.3,col:col||'#c9a97a'});}

/* ---------- input ---------- */
const keys={},pressed={};let pads=[];const padPrev={};
let mouseAb=false,wheelDir=0,netMenu=false;
addEventListener('keydown',e=>{
 if(bindCap)return; // opciones: reasignando una tecla
 if(state==='play'&&!netMenu&&['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Tab','Enter'].includes(e.code))e.preventDefault();
 if(!keys[e.code])pressed[e.code]=true;keys[e.code]=true;
 const S=RRConfig.settings.keys.sys;
 // recorrido: solo Enter o Espacio lo saltan (las flechas y demás teclas no, para no cortarlo al moverse por reflejo)
 if(entry12&&state==='play'&&!S.pause.includes(e.code)){if(!e.repeat&&entry12.t>.6&&(e.code==='Enter'||e.code==='Space'||e.code==='NumpadEnter'))entry12.skip=true;return;}
 if(tour&&state==='play'&&!S.pause.includes(e.code)){if(!e.repeat&&tour.t>.6&&(e.code==='Enter'||e.code==='Space'||e.code==='NumpadEnter'))tour.skip=true;return;}
 if(state==='play'&&!e.repeat){if(S.pause.includes(e.code))openPause();
  else if(S.voice&&S.voice.includes(e.code)&&netRole()&&RRVoice.on){if(RRConfig.settings.voice.ptt)RRVoice.talk(true);else RRVoice.toggleMic();}}
});
addEventListener('keyup',e=>{keys[e.code]=false;if(RRConfig.settings.voice.ptt&&RRConfig.settings.keys.sys.voice.includes(e.code))RRVoice.talk(false);});
addEventListener('blur',()=>{for(const k in keys)keys[k]=false;});
const occupied=(i,ex)=>players.some(p=>p!==ex&&p.sel===i);
function cycle(p,dir){for(let k=1;k<=N;k++){const n=((p.sel+dir*k)%N+N)%N;if(!occupied(n,p)){p.sel=n;return;}}}
function selectFor(p,i){if(i>=N||occupied(i,p))return;p.sel=i;}
const anyOf=(arr,m)=>arr.some(c=>m[c]);
function kbInput(k){return{l:anyOf(k.l,keys),r:anyOf(k.r,keys),jh:anyOf(k.jump,keys),jp:anyOf(k.jump,pressed),ap:anyOf(k.down,pressed),pu:anyOf(k.push,pressed),hit:anyOf(k.hit,pressed),dh:anyOf(k.down,keys),ab:anyOf(k.ab,pressed),ab2:anyOf(k.ab2||[],pressed),next:anyOf(k.next,pressed),prev:anyOf(k.prev,pressed)};}
function padInput(k){const gp=pads[k];if(!gp)return{};const pv=padPrev[k]||[],PM=RRConfig.settings.pad,M=PM.map,dz=PM.dead;
 const b=i=>!!(gp.buttons[i]&&gp.buttons[i].pressed),e=i=>b(i)&&!pv[i],ax=gp.axes[0]||0,ay=gp.axes[1]||0;
 return{l:ax<-dz||b(14),r:ax>dz||b(15),jh:M.jump.some(b)||ay<-.6,jp:M.jump.some(e),ap:M.down.some(e),pu:(M.push||[]).some(e),hit:(M.hit||[]).some(e),dh:ay>.5||b(13)||M.down.some(b),ab:M.ab.some(e),ab2:(M.ab2||[]).some(e),next:M.next.some(e),prev:M.prev.some(e),pause:M.pause.some(e),nest:M.nest.some(e)};}
function mergeIn(list){const o={};for(const x of list)for(const k in x)o[k]=o[k]||x[k];return o;}
/* el J1 de teclado también responde a los mandos que no tiene asignados ningún otro jugador: conectar y jugar */
function freePads(){const used=new Set(players.map(p=>p.dev));return pads.map((g,i)=>i).filter(i=>!used.has('gp'+i));}
function devInput(dev,solo){
 const K=RRConfig.settings.keys,kb1=kbInput(K.kb1),kb2=kbInput(K.kb2);
 if(dev==='local')return mergeIn([kb1,kb2,...pads.map((g,i)=>padInput(i))]);
 if(dev.startsWith('kb')&&solo)return mergeIn([kb1,kb2,...pads.map((g,i)=>padInput(i))]);
 if(dev==='kb1')return mergeIn([kb1,...freePads().map(padInput)]);if(dev==='kb2')return kb2;
 if(dev.startsWith('net:'))return netInput(dev.slice(4));
 return padInput(+dev.slice(2));}
/* controles que llegan de los invitados online: contadores de pulsaciones para no perder ninguna */
const netIns={};
function netInput(id){const n=netIns[id];if(!n)return{};const o={l:n.l,r:n.r,jh:n.jh,dh:n.dh};for(const k of['jp','ap','ab','ab2','pu','hit','next','prev']){o[k]=n.c[k]>n.s[k]||0;n.s[k]=n.c[k]||0;}return o;}
function readInputs(){
 pads=(navigator.getGamepads?[...navigator.getGamepads()]:[]).filter(Boolean);
 for(const c of chickens){const k=c.ctrl;k.l=k.r=k.jh=k.jp=k.ap=k.dh=k.ab=k.ab2=k.pu=k.hit=false;}
 const locals=players.filter(p=>!p.dev.startsWith('net:')),solo=locals.length===1;
 players.forEach((p,pi)=>{
  const remote=p.dev.startsWith('net:');let inp=devInput(p.dev,solo);
  if(netMenu&&!remote)inp={};
  if(p===locals[0]){const MS=RRConfig.settings.mouse;if(mouseAb&&MS.rightAbility)inp.ab=true;if(wheelDir&&MS.wheelSwitch)cycle(p,wheelDir);}
  if(!remote){if(inp.pause&&state==='play')openPause();}
  if(inp.next)cycle(p,1);if(inp.prev)cycle(p,-1);
  if(!remote&&(p.dev==='kb1'||solo))for(let d=1;d<=N;d++)if(pressed['Digit'+d]||pressed['Numpad'+d])selectFor(p,d-1);
  const k=chickens[p.sel].ctrl;k.l=k.l||!!inp.l;k.r=k.r||!!inp.r;k.jh=k.jh||!!inp.jh;k.jp=k.jp||!!inp.jp;k.ap=k.ap||!!inp.ap;k.pu=k.pu||!!inp.pu;k.hit=k.hit||!!inp.hit;k.dh=k.dh||!!inp.dh;k.ab=k.ab||!!inp.ab;k.ab2=k.ab2||!!inp.ab2;
 });
 botInputs();
 mouseAb=false;wheelDir=0;
 pads.forEach((gp,k)=>{padPrev[k]=gp.buttons.map(x=>x.pressed);});
 for(const k in pressed)delete pressed[k];
}
/* ---------- recorrido del subnivel ----------
   Cada nivel puede declarar L.route: los puntos clave del camino en orden (suelo de cada tramo, subidas, saltos).
   Si no lo declara se arma con los nidos y la salida. Lo usan la IA (para saber hacia dónde se avanza) y la vista
   previa del recorrido que se muestra antes de empezar. */
function routeOf(){if(L._route)return L._route;
 const src=L.route||[...L.cps.map(c=>({x:c.x,y:c.y})),{x:L.goal.x,y:L.goal.y}],pts=src.map(p=>({x:p.x,y:p.y}));let s=0;
 pts.forEach((p,i)=>{if(i)s+=Math.hypot(p.x-pts[i-1].x,p.y-pts[i-1].y);p.s=s;});return L._route={pts,len:s};}
function routeAt(s){const {pts,len}=routeOf();s=clamp(s,0,len);
 for(let i=1;i<pts.length;i++)if(pts[i].s>=s){const a=pts[i-1],b=pts[i],k=(s-a.s)/Math.max(1,b.s-a.s);return{x:a.x+(b.x-a.x)*k,y:a.y+(b.y-a.y)*k};}
 const e=pts[pts.length-1];return{x:e.x,y:e.y};}
// avance (en unidades de recorrido) del punto x,y; con `hint` solo busca cerca del avance anterior (no salta a tramos lejanos que pasan por encima)
function routeProj(x,y,hint){const {pts}=routeOf();let best=1e18,bs=0;const lo=hint==null?-1e9:hint-500,hi=hint==null?1e9:hint+700;
 for(let i=1;i<pts.length;i++){const a=pts[i-1],b=pts[i];if(b.s<lo||a.s>hi)continue;const vx=b.x-a.x,vy=b.y-a.y,l2=vx*vx+vy*vy||1,k=clamp(((x-a.x)*vx+(y-a.y)*vy)/l2,0,1);
  const d=(x-a.x-vx*k)**2+((y-a.y-vy*k)*1.6)**2;if(d<best){best=d;bs=a.s+Math.sqrt(l2)*k;}}
 return best<1e18?bs:(hint||0);}
/* vista previa del recorrido: antes de empezar cada subnivel la cámara recorre el camino de la salida a la meta
   (rápido pero sin marear: arranque y frenada suaves, ~3-5 s) dibujando la ruta punteada y los nidos. Mientras dura
   el juego está en pausa (perseguidor, tiempo, sangre). Cualquier tecla, clic o botón la salta (en línea dura lo mismo
   para todos y el anfitrión manda: la simulación sigue en pausa hasta que termina la suya). */
let tour=null;
function startTour(){const {len}=routeOf();tour=len<240?null:{t:0,hold:.55,dur:clamp(len/1150,2.6,5.2),len,skip:false};}
function tourS(){const T=tour,k=clamp((T.t-T.hold)/T.dur,0,1);return T.len*k*k*(3-2*k);}
function endTour(){tour=null;for(const k in pressed)delete pressed[k];acc=0;}
function tourFrame(dt){const T=tour;T.t+=dt;
 // mando: A o Start recién pulsados (un botón que ya venía apretado no cuenta)
 const gp=navigator.getGamepads?[...navigator.getGamepads()].filter(Boolean):[],now=gp.some(g=>[0,9].some(i=>g.buttons[i]&&g.buttons[i].pressed));
 if(T.t>.6&&now&&!T.padDown)T.skip=true;T.padDown=now;
 if(T.skip||T.t>T.hold*2+T.dur+.25)endTour();
 if(netRole()==='client')clientFrame(dt);}
function tourCamera(dt){const p=routeAt(tourS()),MZ=window.RR_MOBILE?1.15:1,zt=clamp(Math.min(W/1050,H/760)*MZ,H/1900,H/520*MZ);
 cam.z+=(zt-cam.z)*Math.min(1,dt*3);const hw=W/2/cam.z,hh=H/2/cam.z;
 const tx=hw*2>(L.x1-L.x0+160)?(L.x0+L.x1)/2:clamp(p.x,L.x0-60+hw,L.x1+60-hw),ty=Math.min(p.y-110,160-hh);
 cam.x+=(tx-cam.x)*Math.min(1,dt*6);cam.y+=(ty-cam.y)*Math.min(1,dt*6);}
function drawTour(t){const {pts}=routeOf(),s=tourS(),z=cam.z,a=clamp(Math.min(tour.t/.3,(tour.hold*2+tour.dur+.25-tour.t)/.35),0,1);
 ctx.setTransform(DPR*z,0,0,DPR*z,DPR*(W/2-cam.x*z),DPR*(H/2-cam.y*z));ctx.save();ctx.globalAlpha=a;ctx.lineCap='round';ctx.lineJoin='round';
 const path=()=>{ctx.beginPath();pts.forEach((q,i)=>{const y=q.y-26;if(!i)ctx.moveTo(q.x,y);else if(q.s<=s)ctx.lineTo(q.x,y);
   else if(pts[i-1].s<s){const e=routeAt(s);ctx.lineTo(e.x,e.y-26);}});};
 path();ctx.setLineDash([]);ctx.lineWidth=14/Math.max(.6,z);ctx.strokeStyle='rgba(42,26,16,.55)';ctx.stroke();
 path();ctx.setLineDash([22,16]);ctx.lineDashOffset=-t*60;ctx.lineWidth=7/Math.max(.6,z);ctx.strokeStyle='#ffd24a';ctx.stroke();ctx.setLineDash([]);
 L.cps.forEach((cp,k)=>{if(routeProj(cp.x,cp.y)>s+5)return;ell(cp.x,cp.y-72,19,19,0,'#3f9a46',3);hudText(k?String(k):'★',cp.x,cp.y-72,20,'#ffffff','center');hudText(k?'Nido '+k:'Inicio',cp.x,cp.y-106,15,'#9cff8a','center');});
 const e=routeAt(s),n=routeAt(s+30),ang=Math.atan2(n.y-e.y,n.x-e.x)||0;ctx.translate(e.x,e.y-26);ctx.rotate(ang);
 poly([[16,0],[-10,-12],[-4,0],[-10,12]],'#ff9a2a',3);ctx.restore();
 if(s>=tour.len-1&&L.goal){ctx.globalAlpha=a;hudText(L.goal.door?'SALIDA':'META',L.goal.x,L.goal.y-120,26,'#ffd24a','center');ctx.globalAlpha=1;}
 ctx.setTransform(DPR,0,0,DPR,0,0);ctx.globalAlpha=a;hudText('Recorrido del subnivel',W/2,H-62,Math.min(26,W/26),'#ffe08a','center');
 hudText(window.RR_MOBILE?'Toca para saltar':'Enter o Espacio para saltar',W/2,H-32,Math.min(16,W/40),'#fff','center');ctx.globalAlpha=1;}
/* IA de los compañeros (aves que no maneja ningún jugador, p. ej. al jugar solo o la CPU del modo local).
   Lee el terreno: salta paredes y huecos (o se detiene en el borde si el jugador no cruzó), aletea para no caer de golpe,
   ayuda a empujar cuando el jugador empuja, golpea a la vez que él los obstáculos frágiles (la caja reforzada pide golpes
   simultáneos), se ancla para sostenerlo cuando cuelga y recoge cuerda, huye del perseguidor, tira para liberar a un
   compañero atrapado y, si se queda muy atrás fuera de cámara, reaparece junto al jugador. */
let botT=0,botS=null;
function botInputs(){const now=performance.now(),dt=Math.min(.05,botT?(now-botT)/1000:.016);botT=now;
 if(netRole()==='client'||!players.length)return;
 const sel=new Set(players.map(p=>p.sel)),hum=[...sel].map(i=>chickens[i]).filter(c=>c&&!c.dead);if(!hum.length)return;
 botS=null; // sólidos del cuadro (se arman al primer uso)
 chickens.forEach((c,i)=>{if(sel.has(i)||c.dead)return;
  // atrapado o cargado: forcejea (pulsa saltar seguido) para soltarse
  if(c.caught||c.carriedBy){const b=c.bot||(c.bot={stuck:0,hold:0,cool:0,abCd:3,anch:0,hitCd:0,far:0});b.mash=(b.mash||0)-dt;if(b.mash<=0){c.ctrl.jp=true;b.mash=.09+Math.random()*.05;}return;}
  let ld=hum[0],bd=1e9;
  for(const h of hum){const d=Math.abs(h.x-c.x)+Math.abs(h.y-c.y);if(d<bd){bd=d;ld=h;}}botDrive(c,ld,dt);});}
const botSolids=()=>botS||(botS=solids().filter(r=>r.t!=='ladder'));
const solidAt=(x,y)=>botSolids().some(r=>x>r.x&&x<r.x+r.w&&y>r.y&&y<r.y+r.h);
function groundBelow(x,y,depth){let best=1e9;const s12=g12Ground(x,y,depth);if(s12!==null)best=s12;for(const r of botSolids())if(x>r.x&&x<r.x+r.w&&r.y>=y-2&&r.y<y+depth&&r.y<best)best=r.y;return best<1e9?best:null;}
const dx0=(tx,c)=>tx-c.x;
function botDrive(c,ld,dt){const k=c.ctrl,b=c.bot||(c.bot={stuck:0,hold:0,cool:0,abCd:3,anch:0,hitCd:0,far:0});b.cool-=dt;b.abCd-=dt;b.hitCd-=dt;
 let ch=null;try{if(typeof P!=='undefined'&&P&&Pon())ch=P;}catch(e){}
 const danger=!!ch&&Math.abs(ch.x-c.x)<240&&Math.abs(ch.y-c.y)<180,cap=chickens.find(o=>o!==c&&o.caught&&!o.dead);
 const dist=Math.hypot(ld.x-c.x,ld.y-c.y);
 // sentido de avance: dónde está el jugador en el recorrido y hacia qué lado sigue el camino
 const lp=b.lp=routeProj(ld.x,ld.y,b.lp),fwd=Math.sign(routeAt(lp+90).x-ld.x)||Math.sign(routeAt(lp+260).x-ld.x)||1;
 b.back=ld.wantDir===-fwd?(b.back||0)+dt:Math.max(0,(b.back||0)-dt*2); // el jugador vuelve atrás a propósito
 // 1) se quedó muy atrás y nadie lo ve: reaparece junto al jugador (no durante una persecución cercana)
 const off=Math.abs(c.x-cam.x)>W/2/cam.z+60||Math.abs(c.y-cam.y)>H/2/cam.z+60;
 b.far=(off&&(dist>480||b.stuck>0))?b.far+dt:0;
 if(b.far>1.4&&ld.grounded&&!ld.anchored&&!danger&&!c.anchored){b.far=0;const fx=ld.x+fwd*55,okF=groundBelow(fx,ld.y+R-4,30)!==null&&!solidAt(fx,ld.y-4);c.x=okF?fx:ld.x-fwd*55;c.y=ld.y-6;c.vx=c.vy=0;c.climb=null;c.hang=false;
  puff(c.x,c.y,8,'#ffffff');pop(c.x,c.y-50,'¡Aquí estoy!','#9cff8a');return;}
 if(g12&&!danger&&!cap&&g12Bot(c,ld,k,b))return;
 if(g11&&!danger&&!cap&&g11Bot(c,ld,k,b))return;
 // 2) anclado sosteniendo al jugador
 // solo sostiene si el jugador cuelga sobre el vacío: si ya toca el suelo (o casi) se suelta para no frenarlo
 const lowHang=ld.hang&&groundBelow(ld.x,ld.y+R,70)!==null;
 if(c.anchored){b.anch+=dt;const free=danger||cap||lowHang||(ld.grounded&&(Math.abs(ld.y-c.y)<70||b.anch>1.2))||b.anch>7;
  if(free&&b.cool<=0){k.ap=true;b.cool=.4;b.anch=0;}else if(ld.hang)k.jh=true;return;}
 if(!danger&&!cap&&c.grounded&&!c.climb&&b.cool<=0&&dist>140&&((ld.hang&&!lowHang&&groundBelow(ld.x,ld.y+R,140)===null)||(!ld.grounded&&ld.y<c.y-150&&ld.vy>0))){k.ap=true;b.cool=.6;b.anch=0;return;}
 const above=ld.y<c.y-55,below=ld.y>c.y+55;
 // 3) objetivo horizontal
 // rescate: si el perseguidor se lleva a alguien, el compañero va a golpearlo (el golpe lo aturde y suelta al atrapado)
 const rescue=!!ch&&ch.phys&&!!ch.carry&&ch.carry!==c&&Math.abs(ch.x-c.x)<900;
 // el perseguidor va tras el jugador: huye con él, hacia el mismo lado
 const ldDanger=!!ch&&!rescue&&Math.abs(ch.x-ld.x)<320&&Math.abs(ch.y-ld.y)<220;
 let tx;
 if(rescue){const px=ch.x,sd=Math.sign(c.x-px)||1;tx=px+sd*34;
  if(Math.abs(px-c.x)<70&&Math.abs((ch.y-ch.h/2)-c.y)<ch.h/2+40){c.face=-sd;if(b.hitCd<=0){k.hit=true;b.hitCd=.35;}if(b.abCd<=0){k.ab=true;b.abCd=5;}}}
 else if(cap)tx=c.x+(Math.sign(c.x-cap.x)||1)*220;
 else if(ldDanger){const away=Math.sign(ld.x-ch.x)||ld.face||1;tx=ld.x+away*(110+25*(c.i%3));}
 else if(danger)tx=c.x+(Math.sign(c.x-ch.x)||1)*300;
 else if(ld.st==='push'&&Math.abs(ld.x-c.x)<260)tx=ld.x+(ld.face||1)*400; // empuja junto al jugador, hacia el mismo lado
 else if(b.back>.5)tx=ld.x+ld.wantDir*(80+25*(c.i%3)); // el jugador regresa: lo acompaña
 else{// va un poco por delante del jugador sobre el recorrido del subnivel (abre camino) y lo espera si se detiene;
  // si ya está adelante no retrocede hacia él: se queda mirando hacia donde sigue el camino
  const lead=(ld.wantDir===fwd?120:85)+30*(c.i%3);tx=clamp(routeAt(lp+lead).x,ld.x-240,ld.x+240);
  if(Math.abs(tx-ld.x)<50)tx=ld.x+fwd*(60+25*(c.i%3)); // tramo vertical (subida): se queda al lado, del lado del avance
  const ahead=(c.x-tx)*fwd;if(ahead>0&&ahead<170&&Math.abs(c.y-ld.y)<120)tx=c.x;}
 if(g11&&!rescue&&!cap&&!danger){const t11=g11BotTx(c,ld);if(t11!=null)tx=t11;}
 b.w11=false;if(g11&&!rescue)tx=g11Hide(c,tx,b,fwd);
 // escalera: si el jugador está más arriba y hay una escalera cerca que sube desde aquí, va hacia ella y trepa
 if(above&&!danger&&!cap&&!c.climb){let best=null,bd=520;for(const q of L.ladders||[]){const qx=q.x+q.w/2,d=Math.abs(qx-c.x);
   if(d<bd&&q.y<c.y-30&&q.y+q.h>=c.y-12&&(ld.climb||Math.abs(ld.x-qx)<340)){bd=d;best=q;}}
  if(best){const qx=best.x+best.w/2;if(Math.abs(qx-c.x)<14){k.jh=true;return;}tx=qx;}}
 if(c.climb){if(ld.y<c.y-8||ld.climb&&ld.y<c.y+20){k.jh=true;if(Math.abs(ld.x-c.x)>30&&ld.grounded&&ld.y>c.y-110){if(ld.x>c.x)k.r=true;else k.l=true;}return;}
  // el jugador ya no está arriba: baja y sale de la escalera hacia él (no hacia una pared)
  k.dh=true;const d=Math.sign(ld.x-c.x)||1;if(!solidAt(c.x+d*(R+14),c.y-4)&&Math.abs(ld.x-c.x)>20){if(d>0)k.r=true;else k.l=true;}return;}
 let dx=tx-c.x;const dir=Math.sign(dx)||c.face||1;let move=Math.abs(dx)>(danger||cap?10:28);
 // 4) golpear: obstáculo frágil delante o el jugador está golpeando cerca (golpes a la vez)
 if(b.hitCd<=0&&!c.anchored){const hx=c.x+c.face*(R+22);
  const fr=fragile.find(f=>!f.broken&&hx+R+40>f.x&&hx-R-40<f.x+f.w&&c.y+R+10>f.y&&c.y-R-10<f.y+f.h);
  // caja reforzada / pestillo: el ave fuerte golpea sola; si otro está golpeando, golpea a la vez; si nadie empieza, empieza él
  if(fr)b.syncW=(b.syncW||0)+dt;else b.syncW=0;
  const solo=fr&&fr.art!=='latch'; // el pestillo de la jaula lo activa el jugador; la CPU se suma a sus golpes
  // en el tutorial la CPU no rompe sola: espera a que el jugador golpee (así aprende a hacerlo)
  if(fr&&!(tutorial&&!chickens.some(o=>o!==c&&!o.dead&&o.hitFx>0&&Math.abs(o.x-c.x)<240))&&(!fr.sync||(solo&&c.def.push>=2)||chickens.some(o=>o!==c&&!o.dead&&o.hitFx>0&&Math.abs(o.x-c.x)<240)||(solo&&b.syncW>1.2))){if(fr.sync&&b.syncW>1.2)b.syncW=0;c.face=Math.sign(fr.x+fr.w/2-c.x)||c.face;k.hit=true;b.hitCd=fr.sync?.2:.6;}
  else if(ld.hitFx>.35&&Math.abs(ld.x-c.x)<160&&Math.abs(ld.y-c.y)<60&&fragile.some(f=>!f.broken&&Math.abs(f.x+f.w/2-c.x)<200)){k.hit=true;b.hitCd=.5;}}
 // 5) terreno: borde sin suelo delante
 if(c.grounded&&move&&!danger&&!cap){const ax=c.x+dir*(R+26),g=groundBelow(ax,c.y+R,260);
  if(g===null){const beyond=dir>0?ld.x>c.x+60:ld.x<c.x-60,ahead2=groundBelow(c.x+dir*(R+170),c.y+R-140,420);
   // abre camino: salta un hueco del recorrido si ve dónde caer, a su altura de salto, y el jugador viene detrás avanzando
   const scout=dir===fwd&&ahead2!==null&&ahead2>c.y+R-115&&ahead2<c.y+R+60&&Math.abs(ld.x-c.x)<220&&ld.wantDir===fwd;
   if((beyond&&(ahead2!==null||!ld.grounded||ld.y<c.y))||scout)b.leap=true; // el jugador cruzó (o lo guía): salta el hueco
   else if(!below){move=false;}}} // el jugador no cruzó: espera en el borde
 if(move){if(dx>0)k.r=true;else k.l=true;}
 else if(c.grounded&&!danger&&!cap&&!rescue&&!c.grab&&!c.pulling)c.face=b.back>.5?(ld.wantDir||c.face):fwd; // quieto: mira hacia donde sigue el camino
 // 6) atascado contra algo o pared delante
 if(c.grounded){if(move&&Math.abs(c.vx)<25)b.stuck+=dt;else b.stuck=Math.max(0,b.stuck-dt*2);}
 const wall=c.grounded&&move&&solidAt(c.x+dir*(R+12),c.y-2)&&ld.st!=='push';
 if(c.grounded&&b.cool<=0&&!b.w11&&(b.leap||wall||(above&&Math.abs(ld.x-c.x)<320)||b.stuck>.28||(danger&&Math.random()<dt*3))){
  k.jp=true;k.jh=true;b.hold=(above||wall||b.leap)?.7:.35;b.cool=.45;b.stuck=0;b.leap=false;}
 if(b.hold>0){b.hold-=dt;k.jh=true;}
 // 7) en el aire: aletea para seguir al jugador y para no estrellarse
 else if(!c.grounded&&c.vy>0&&c.stamina>c.stMax*.2&&(c.y>ld.y+20||danger||c.vy>650||groundBelow(c.x,c.y+R,300)===null))k.jh=true;
 if(!c.grounded&&!move&&Math.abs(dx)>20){if(dx>0)k.r=true;else k.l=true;}
 if(danger&&b.abCd<=0){k.ab=true;b.abCd=6;}}
function screenToWorld(e){const r=cv.getBoundingClientRect(),k=r.width?W/r.width:1;return[((e.clientX-r.left)*k-W/2)/cam.z+cam.x,((e.clientY-r.top)*k-H/2)/cam.z+cam.y];}
cv.addEventListener('contextmenu',e=>e.preventDefault());
cv.addEventListener('pointerdown',e=>{if(state!=='play'||!players.length)return;if(entry12){if(entry12.t>.6)entry12.skip=true;return;}if(tour){if(tour.t>.6)tour.skip=true;return;}
 if(e.button===2){mouseAb=true;return;}
 if(!RRConfig.settings.mouse.clickSelect)return;const[wx,wy]=screenToWorld(e),me=players[meIdx];if(!me||me.dev.startsWith('net:'))return;
 let bi=-1,bd=40*40;chickens.forEach((c,i)=>{const d=(c.x-wx)**2+(c.y-wy)**2;if(!c.dead&&d<bd){bd=d;bi=i;}});if(bi>=0){if(netRole()==='client')clientIn.sel=bi;else selectFor(me,bi);}});
cv.addEventListener('wheel',e=>{if(state==='play'){wheelDir=Math.sign(e.deltaY);e.preventDefault();}},{passive:false});
/* vibración del mando del jugador que controla esa ave */
function rumble(c,ms,str){if(!RRConfig.settings.pad.vibra)return;const p=players.find(q=>q.sel===c.i);if(!p)return;
 if(p.dev.startsWith('net:')){RRNet.send(p.dev.slice(4),{t:'rumble',ms,str});return;}
 const list=p.dev.startsWith('gp')?[pads[+p.dev.slice(2)]]:p.dev==='local'?pads:[];
 for(const gp of list){const a=gp&&gp.vibrationActuator;if(a&&a.playEffect)a.playEffect('dual-rumble',{duration:ms,strongMagnitude:str,weakMagnitude:str*.6}).catch(()=>{});}}

/* ---------- física ---------- */
function staticSolids(){const a=[];for(const p of L.plats)if(p.t!=='secret'||revealed)a.push(p);
 for(const g of gates)if(g.open<1)a.push({x:g.x,y:g.y,w:g.w,h:g.h*(1-g.open),t:'gate'});
 for(const f of fragile)if(!f.broken){if(f.cells){for(const k of f.cells)if(!k.broken)a.push({x:k.x,y:k.y,w:k.w,h:k.h,t:'fragile',f});}else a.push({x:f.x,y:f.y,w:f.w,h:f.h,t:'fragile',f});}
 for(const m of movers)a.push({x:m.x,y:m.y,w:m.w,h:m.h,t:'mover',ref:m});
 for(const p of pegs)a.push(p);g11Solids(a);g12Solids(a);g13Solids(a);g14Solids(a);actSolids(a);
 if(!L.g11)for(const d of L.deco||[])if(d[9]){const h=decoH(d);a.push({x:d[1],y:d[2],w:d[3],h:d[9]===2?Math.min(24,h):h,t:'deco'});}return a;}
function solids(){const a=staticSolids();for(const b of boxes)a.push({x:b.x-b.w/2,y:b.y,w:b.w,h:b.h,t:b.kind,ref:b});for(const b of bales)a.push({x:b.cx-b.w/2,y:b.cy-b.h/2,w:b.w,h:b.h,t:'bale',ref:b});return a;}
const inMud=c=>c.grounded&&c.plat&&c.plat.t==='yard'&&L.mud.some(m=>c.x>m.x&&c.x<m.x+m.w);
const onMilk=c=>(!!L.wet&&c.grounded&&Math.abs(c.y+R)<6&&L.wet.some(m=>c.x>m.x&&c.x<m.x1))||!!milk&&c.grounded&&c.plat&&(c.plat.t==='yard'||c.plat.t==='ground')&&milk.puddles.some(m=>c.x>m.x&&c.x<m.x+m.w);
function updateMovers(dt){for(const m of movers){if(m.quieto){m.dx=m.dy=0;continue;}m.t+=dt;const k=.5-.5*Math.cos(m.t/m.period*Math.PI*2),nx=m.bx+m.ax*k,ny=m.by+m.ay*k;m.dx=nx-m.x;m.dy=ny-m.y;m.x=nx;m.y=ny;}}
function gasBlast(g){
 g.gasT=0;const gy=g.y+g.h*.5;
 for(const c of chickens){if(c.dead||c.caught)continue;const dx=c.x-g.x,ad=Math.abs(dx);
  if(Math.sign(dx)!==g.rear||ad>330||Math.abs(c.y-gy)>140)continue;
  if(c.anchored){c.strain=Math.min(1.2,c.strain+.6);continue;}
  if(c.grab===g){pop(c.x,c.y-46,'¡Aguanta!','#ffe08a');continue;}
  c.grab=null;c.climb=false;c.dizzyT=1.4;c.vx=g.rear*(950-ad*1.6);c.vy=-280;c.gassed=.75;c.grounded=false;c.dash=0;pop(c.x,c.y-46,'¡Puaj!','#b6f05a');hurt(4);}
 for(let k=0;k<26;k++)parts.push({x:g.x+g.rear*g.w*.45,y:g.y+g.h*.45,vx:g.rear*(220+Math.random()*420),vy:(Math.random()-.6)*160,r:9+Math.random()*12,life:0,max:.9+Math.random()*.5,col:Math.random()<.5?'rgba(150,200,60,.75)':'rgba(210,200,70,.7)',gas:1});
 shake=9;
}
function updatePigs(dt){
 for(const g of boxes){if(g.kind!=='pig')continue;
  g.t+=dt;g.breath+=dt;g.cd-=dt;if(g.gasT!==undefined)g.gasT+=dt;if(g.state==='down')continue;
  if(g.state==='daze'){if(g.t>5){g.state='idle';g.t=0;g.cd=2;}continue;}let near=null,nd=1e9;
  for(const c of chickens){if(c.dead)continue;const d=Math.hypot(c.x-g.x,c.y-(g.y+g.h/2));if(d<nd){nd=d;near=c;}}
  g.near=nd<230?g.near+dt:Math.max(0,g.near-dt*2);
  if(g.state==='idle'){if(near)g.face=Math.sign(near.x-g.x)||g.face;
   if(g.near>1.3&&g.cd<=0&&near){g.state='charge';g.t=0;g.rear=Math.sign(near.x-g.x)||1;g.face=-g.rear;}}
  else if(g.state==='charge'){if(g.t>.95){g.state='blast';g.t=0;gasBlast(g);}}
  else if(g.state==='blast'){if(g.t>.6){g.state='idle';g.t=0;g.cd=3;g.near=0;}}
 }
}
// empujar en fila + jalar del collar (con los compañeros de cuerda que tiran igual)
function chainPush(g){let total=0;const fl=g.y+g.h;
 for(const d of[-1,1]){let edge=g.x-d*g.w/2,n=0;
  const side=chickens.filter(c=>!c.dead&&c.grounded&&!pin(c)&&!c.grab&&!c.onChicken&&c.wantDir===d&&Math.sign(c.x-g.x)===-d&&Math.abs(c.y+R-fl)<22).sort((a,b)=>Math.abs(a.x-edge)-Math.abs(b.x-edge));
  for(const c of side){if(Math.abs(c.x-edge)<R+10){n+=c.def.push;edge=c.x-d*R;c.pushing=true;}else break;}
  total+=n*d;}
 for(const c of chickens){if(c.grab!==g||c.dead||c.wantDir!==c.grabSide)continue;const s=c.grabSide;c.pulling=true;total+=s*c.def.push;
  const team=new Set([c]);let grow=true;
  while(grow){grow=false;for(const o of chickens){if(team.has(o)||o.dead||!o.grounded||pin(o)||o.grab||o.wantDir!==s)continue;
   for(const q of team)if(Math.abs(q.i-o.i)===1&&Math.hypot(q.x-o.x,q.y-o.y)<MAXL+8){team.add(o);o.pulling=true;total+=s*o.def.push;grow=true;break;}}}}
 return total;}
function updateBales(dt){
 const calm=teamHas('stable')||revealT>0;
 for(const b of bales){let tq=0;for(const c of chickens)if(!c.dead&&!c.def.stable&&c.grounded&&c.plat&&c.plat.ref===b)tq+=c.x-b.cx;
  b.om+=(-(700/b.len)*Math.sin(b.th)+tq*.0045-(calm?1.4:.35)*b.om)*dt;b.th=clamp(b.th+b.om*dt,-.9,.9);
  const nx=b.px+b.len*Math.sin(b.th),ny=b.py+b.len*Math.cos(b.th);b.dx=nx-b.cx;b.dy=ny-b.cy;b.cx=nx;b.cy=ny;}
}
function updateBoxes(dt){
 for(const b of boxes){if(b.quieto){b.vx=b.vy=0;b.dx=b.dy=0;b.grounded=true;continue;} // «quieto» (editor): no la mueve nadie
  const ox=b.x,oy=b.y,f=b._push||0,force=Math.max(0,Math.abs(f)*b.perPush-b.resist)*Math.sign(f);
  b.push=force;b.resisting=f!==0&&force===0;
  if(b.kind==='pig'&&(b.state==='charge'||b.state==='blast'))b.vx*=Math.exp(-12*dt);else b.vx+=force*dt;
  b.vx*=Math.exp(-(b.grounded?6:.5)*dt);b.vx=clamp(b.vx,-160,160);if(b.shoveT>0){b.shoveT-=dt;b.vx=b.shoveV;}b.vy=Math.min(1500,b.vy+G*dt);
  b.x+=b.vx*dt;b.y+=b.vy*dt;b.grounded=false;
  const others=staticSolids().concat(boxes.filter(o=>o!==b).map(o=>({x:o.x-o.w/2,y:o.y,w:o.w,h:o.h})),bales.map(o=>({x:o.cx-o.w/2,y:o.cy-o.h/2,w:o.w,h:o.h})));
  for(const p of others){const l=b.x-b.w/2,r=b.x+b.w/2,tp=b.y,bt=b.y+b.h;if(r<=p.x||l>=p.x+p.w||bt<=p.y||tp>=p.y+p.h)continue;
   const pl=r-p.x,pr=p.x+p.w-l,pt=bt-p.y,pb=p.y+p.h-tp,m=Math.min(pl,pr,pt,pb);
   if(m===pt){b.y-=pt;if(b.vy>0){if(b.kind==='pig'&&b.vy>500&&b.state!=='down'){b.state='down';b.t=0;pop(b.x,b.y-30,'¡Barrito noqueado!','#9cff8a');puff(b.x,b.y+b.h,14,'#e2c46a');shake=10;}b.vy=0;}b.grounded=true;}
   else if(m===pb){b.y+=pb;if(b.vy<0)b.vy=0;}
   else if(m===pl){b.x-=pl;b.vx=Math.min(0,b.vx);}else{b.x+=pr;b.vx=Math.max(0,b.vx);}}
  b.dx=b.x-ox;b.dy=b.y-oy;
 }
}
function kill(c,how){if(dying||c.dead)return;if(c.caught){c.caught.carry=null;c.caught=null;}if(c.carrying)dropMate(c,0,-200);if(c.carriedBy)dropMate(c.carriedBy,0,-200);
 const sq=how==='squash';c.dead=true;deaths++;shake=sq?18:14;deathFx.push({x:c.x,y:c.y+R,t:0,def:c.def,kind:sq?1:0});dying={t:1.7};
 if(sq){puff(c.x,c.y+R,14,'#c9a97a');for(let k=0;k<8;k++)parts.push({x:c.x,y:c.y,vx:(Math.random()-.5)*260,vy:-80-Math.random()*200,r:3,life:0,max:1.1,col:c.def.wing,feather:1});}
 pop(c.x,c.y-50,sq?'¡Espichado!':'¡Pollo frito!','#ff6b4a');hurt(teamHas('cushion')?20:30,c.x,c.y-80);}
/* empujón: el compañero pegado delante sale despedido (anclado no se mueve) */
function shove(c){if(c.anchored||c.carriedBy||c.climb)return;c.puCd=.45;
 const o=chickens.find(q=>q!==c&&!q.dead&&!q.caught&&!q.carriedBy&&Math.abs(q.y-c.y)<R*1.4&&(q.x-c.x)*c.face>0&&Math.abs(q.x-c.x)<2*R+24);
 if(!o){pop(c.x,c.y-44,'¡Hup!','#fff');return;}
 if(pin(o)){pop(o.x,o.y-46,'¡No se mueve!','#ffe08a');return;}
 const f=Math.min(1.35,.8+.25*c.def.push);o.vx=c.face*560*f;o.vy=-260;o.grounded=false;o.climb=false;o.grab=null;o.safeT=Math.max(o.safeT||0,.6);o.dizzyT=.6;
 c.vx-=c.face*80;puff(o.x-c.face*R,o.y,6,'#ffffff');pop(o.x,o.y-46,'¡Empujón!','#ffcf3f');}
/* cargar y lanzar compañeros */
function dropMate(h,vx,vy,txt){const m=h.carrying;if(!m)return;h.carrying=null;m.carriedBy=null;m.esc=0;m.x=h.x;m.y=h.y-2*R-2;m.vx=vx;m.vy=vy;m.grounded=false;if(txt)pop(m.x,m.y-40,txt,'#9cff8a');}
function throwMate(h,want){const m=h.carrying;if(!m)return;
 if(want){dropMate(h,want*640+h.vx*.4,-560);m.safeT=1.3;m.thrownT=.9;pop(h.x,h.y-50,'¡Allá va!','#ffe08a');puff(h.x,h.y-R,6,'#ffffff');}
 else{dropMate(h,h.face*160,-220);m.safeT=.6;}}
/* caja reforzada: cuenta golpes de aves distintas en una ventana corta; un golpe fuerte (lanzado, embestida, pisotón) vale doble */
function syncHit(f,c,pow){if(f.broken)return;f.hits=f.hits.filter(h=>playTime-h.t<.45&&h.i!==c.i);f.hits.push({i:c.i,t:playTime,p:pow});
 f.shake=.2;f.hitT=.45;puff(c.x,c.y,4,'#c9a97a');noise(60,'¡Toc!');
 if(f.hits.reduce((s,h)=>s+h.p,0)>=(N===1?1:f.sync)){breakF(f,'¡AL TIEMPO! CRACK');return;}
 if(playTime-(f.popT||-9)>.6){f.popT=playTime;pop(f.x+f.w/2,f.y-34,'¡Otro golpe, ya!','#ffe08a');}}
function doJump(c,v){c.vy=v;c.jumpBuf=0;c.coyote=0;c.grounded=false;puff(c.x,c.y+R,5);
 const sync=chickens.some(o=>o!==c&&!o.dead&&clock-o.lastJump<.3);c.lastJump=clock;
 if(sync){const sj=teamHas('syncJump'),sr=teamHas('sync');if(sj)c.vy*=1.15;if(sr)for(const o of chickens)o.stamina=o.stMax;
  if((sj||sr)&&clock-lastSyncPop>1.2){lastSyncPop=clock;pop(c.x,c.y-52,'¡Sincronía!','#d6b8ff');}}}
/* anclado: mira hacia donde jala. Con una dirección pulsada, hacia ahí; si no, hacia el tramo de cuerda que más tira
   (el compañero más lejano o el que cuelga). Así el que jala la cuerda hacia la izquierda mira a la izquierda. */
function faceAnchor(c,want){if(want)return want;let best=null,bd=0;
 for(const s of segs){if(s.a!==c.i&&s.b!==c.i)continue;const o=chickens[s.a===c.i?s.b:s.a];if(!o||o.dead)continue;
  const d=Math.hypot(o.x-c.x,o.y-c.y)+(o.grounded?0:60)+(o.y>c.y+20?40:0);if(Math.abs(o.x-c.x)>6&&d>bd){bd=d;best=o;}}
 return best?Math.sign(best.x-c.x):c.face;}
function step(dt){if(g11&&g11.exitSeq)return; // bajando por la trampilla: no hay física
 const teamFlap=teamHas('teamFlap')?1.15:1,cushion=teamHas('cushion');
 if(reelT>0)reelT-=dt;
 for(const c of chickens){
  if(c.dead)continue;const k=c.ctrl,D=c.def;
  if(c.caught){c.vx=c.vy=0;c.grounded=false;c.anchored=false;c.climb=false;c.grab=null;c.dash=0;c.wantDir=0;c.jumpBuf=0;if(k.jp){c.esc+=c.caught.K&&c.caught.K.net?.035:.12;puff(c.x,c.y,2,'#ffffff');}continue;}
  if(c.safeT>0)c.safeT-=dt;if(c.thrownT>0)c.thrownT-=dt;if(c.hideT>0)c.hideT-=dt;if(c.sprintT>0)c.sprintT-=dt;c.ab2Cd-=dt;
  // en brazos de un compañero: se mueve con él; machacar saltar para zafarse
  if(c.carriedBy){c.grounded=false;c.anchored=false;c.climb=false;c.grab=null;c.dash=0;c.wantDir=0;c.jumpBuf=0;
   if(k.jp){c.esc+=.26;puff(c.x,c.y,2,'#ffffff');if(c.esc>=1)dropMate(c.carriedBy,0,-300,'¡Se zafó!');}continue;}
  if(c.landT>0)c.landT-=dt;c.ropeCd-=dt;c.abCd-=dt;c.wallT-=dt;c.coyote=c.grounded?0.1:c.coyote-dt;c.jumpBuf-=dt;if(k.jp)c.jumpBuf=0.12;
  if(g12&&g12Pre(c,k,dt))continue;
  if(c.anchorT>0){c.anchorT-=dt;if(c.anchorT<=0&&c.anchored){c.anchored=false;pop(c.x,c.y-40,'suelta','#fff');}}
  if(k.ab)useAbility(c);if(k.ab2)useAbility2(c);
  c.puCd=(c.puCd||0)-dt;if(k.pu&&c.puCd<=0)shove(c);
  c.hitCd=(c.hitCd||0)-dt;if(k.hit&&c.hitCd<=0&&!c.anchored&&!c.carriedBy)strike(c);
  const lad=L.ladders.find(l=>c.x>l.x-6&&c.x<l.x+l.w+6&&c.y>l.y-R&&c.y<l.y+l.h+R);
  if(!lad||c.anchored||c.grab||c.carrying||c.gassed>0||c.dash>0)c.climb=false;else if(k.jh&&!c.climb&&!c.grounded||k.jh&&c.grounded&&!k.l&&!k.r)c.climb=true;
  if(c.grab){const g=c.grab;if(c.gassed>0||Math.abs(c.y+R-(g.y+g.h))>30||Math.abs(Math.abs(c.x-g.x)-(g.w/2+R))>16)c.grab=null;}
  let grabbed=false;const want=(k.r?1:0)-(k.l?1:0);
  if(k.ap&&c.carrying){throwMate(c,want);grabbed=true;}
  else if(k.ap&&!c.climb&&!c.anchored){if(c.grab){c.grab=null;grabbed=true;pop(c.x,c.y-40,'suelta','#fff');}
   else{const g=boxes.find(b=>c.grounded&&Math.abs(c.y+R-(b.y+b.h))<24&&Math.abs(Math.abs(c.x-b.x)-(b.w/2+R))<10);
    if(g){c.grab=g;c.grabSide=Math.sign(c.x-g.x)||1;grabbed=true;pop(c.x,c.y-40,g.kind==='pig'?'¡Del collar!':'¡Agarrada!','#ffe08a');}
    // caminar hacia un compañero + agarrar = cargarlo encima de la cabeza
    else if(want&&c.grounded&&!c.onChicken){const m=chickens.find(o=>o!==c&&!o.dead&&!pin(o)&&!o.carriedBy&&!o.carrying&&Math.sign(o.x-c.x)===want&&Math.abs(o.x-c.x)<2*R+14&&Math.abs(o.y-c.y)<R);
     if(m){c.carrying=m;m.carriedBy=c;m.esc=0;m.climb=false;m.grab=null;grabbed=true;pop(c.x,c.y-56,'¡Arriba, '+m.def.name+'!','#ffe08a');}}}}
  if(k.ap&&!grabbed&&!c.climb){if(c.anchored){c.anchored=false;c.anchorT=0;pop(c.x,c.y-40,'suelta','#fff');}else if(c.grounded&&!c.onChicken){c.anchored=true;c.vx=c.vy=0;c.strain=0;puff(c.x,c.y+R,4);pop(c.x,c.y-40,'¡ANCLADO!','#ffe08a');}else pop(c.x,c.y-40,'Solo en el suelo','#ffb3a3');}
  c.pullHeld=c.anchored&&k.jh;
  if(c.anchored){c.vx=c.vy=0;c.stamina=Math.min(c.stMax,c.stamina+dt*2);c.jumpBuf=0;c.face=faceAnchor(c,want);continue;}
  let dir=(k.r?1:0)-(k.l?1:0);if(c.gassed>0)dir=0;c.wantDir=dir;
  if(c.dash>0){c.dash-=dt;if(c.roll&&dir){c.face=dir;c.dashV=dir*Math.abs(c.dashV);}c.vx=c.dashV;c.vy+=G*(c.roll?1:.2)*dt;if(c.dash<=0){c.roll=false;c.vx*=.5;}c.jumpBuf=0;continue;}
  if(c.climb){c.vx=dir*110;c.vy=k.jh?-190:(k.dh?220:0);if(dir)c.face=dir;c.stamina=c.stMax;c.jumpBuf=0;c.flapping=false;continue;}
  if(c.grab){c.face=-c.grabSide;c.jumpBuf=0;c.vy+=G*dt;continue;}
  if(dir)c.face=dir;const mud=inMud(c)&&!D.grip,slick=!mud&&!D.grip&&onMilk(c),tgt=dir*SPEED*D.spd*(buffSpd>0?1.25:1)*(c.sprintT>0?1.6:1)*(mud?.5:1)*(c.carrying?.75:1);
  if(c.grounded&&onSlide12(c)&&!isPico12(c))g12Slide(c,k,dir,dt);
  else if(c.grounded){if(dir)c.vx+=(tgt-c.vx)*Math.min(1,(mud?4:slick?1.6:14)*dt);else c.vx*=Math.exp(-(mud?2:slick?.35:14)*dt);c.stamina=Math.min(c.stMax,c.stamina+dt*2.5*teamFlap);c.tangoUsed=c.sparkUsed=false;}
  else{if(dir)c.vx+=(tgt-c.vx)*Math.min(1,3.5*dt);c.vx*=Math.exp(-.2*dt);}
  if(c.pogoArm&&c.vy>=0){c.pogoArm=false;c.pogo=true;c.vy=1300;}
  if(c.jumpBuf>0){
   if(c.coyote>0)doJump(c,-JUMP*D.jmp*(mud?.85:1)*(c.carrying?.85:1));
   else if(D.wallJump&&c.wallT>0){c.vy=-JUMP*.95;c.vx=-c.wallSide*430;c.face=-c.wallSide;c.jumpBuf=0;c.wallT=0;puff(c.x+c.wallSide*R,c.y,5);pop(c.x,c.y-44,'¡Rebote!','#ff8ad8');}
   else if(c.hang&&c.ropeCd<=0){c.vy=-JUMP*.9;c.ropeCd=.6;c.jumpBuf=0;puff(c.x,c.y,4,'#ffffff');}
  }
  let g=G;c.flapping=false;const inf=flapT>0||c.glideT>0;
  if(!c.grounded&&k.jh&&c.vy>-120&&(c.stamina>0||inf)){c.flapping=true;g=G*.4;if(!inf)c.stamina-=dt;const gv=c.glideT>0?45:D.glide;if(c.vy>gv)c.vy+=(gv-c.vy)*Math.min(1,10*dt);
   if(D.tango&&!c.tangoUsed){c.tangoUsed=true;c.vy=Math.min(c.vy,-440);for(const col of['#1fa38a','#2a7de1','#f2c230'])puff(c.x,c.y+R,2,col);}
   if(Math.random()<dt*6)parts.push({x:c.x-c.face*10,y:c.y,vx:(Math.random()-.5)*60,vy:40,r:3,life:0,max:.8,col:c.def.wing,feather:1});}
  else if(D.spark&&!c.sparkUsed&&!c.grounded&&k.jh&&c.stamina<=0&&!inf){c.sparkUsed=true;c.vy=-560;puff(c.x,c.y+R,6,'#7fd8ff');pop(c.x,c.y-44,'¡Bzzt!','#7fd8ff');}
  c.vy+=g*dt;c.vx=clamp(c.vx,-1600,1600);c.vy=clamp(c.vy,-1600,1600);
 }
 for(const s of segs){
  const a=chickens[s.a],b=chickens[s.b];
  const pull=reelT>0||(a.anchored&&a.pullHeld)||(b.anchored&&b.pullHeld);
  s.max=pull?Math.max(MINL,s.max-170*dt):Math.min(s.base*(ropeExtT>0?1.25:1),s.max+120*dt);s.rest=Math.min(REST,s.max*.55);
  if(a.dead||b.dead)continue;const wa=pin(a)?0:1,wb=pin(b)?0:1;if(!(wa+wb))continue;
  const dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy)||1e-4;if(d<=s.rest)continue;
  const nx=dx/d,ny=dy/d,vr=(b.vx-a.vx)*nx+(b.vy-a.vy)*ny,acc=(K_SPRING*(d-s.rest)+C_DAMP*vr)*dt;
  a.vx+=nx*acc*wa;a.vy+=ny*acc*wa;b.vx-=nx*acc*wb;b.vy-=ny*acc*wb;
 }
 if(zenT>0)for(const c of chickens)if(!c.dead&&!pin(c)&&!c.grounded&&c.hang){const f=Math.exp(-2.5*dt);c.vx*=f;}
 updateMovers(dt);g11Move(dt);g12Move(dt);g13Move(dt);g14Move(dt);actMove(dt);updateBales(dt);updateBoxes(dt);
 for(const c of chickens){if(c.dead)continue;
  if(c.caught){const h=handPos(c.caught);c.x=h[0];c.y=h[1];continue;}if(c.anchored||c.swing12||c.held12)continue;
  if(c.grab){const g=c.grab;c.x=g.x+c.grabSide*(g.w/2+R);c.vx=g.vx;}
  else if(c.grounded&&c.plat&&c.plat.ref){c.x+=c.plat.ref.dx||0;c.y+=c.plat.ref.dy||0;}
  c.x+=c.vx*dt;c.y+=c.vy*dt;}
 for(let it=0;it<3;it++)for(const s of segs){
  const a=chickens[s.a],b=chickens[s.b];if(a.dead||b.dead)continue;const wa=pin(a)?0:1,wb=pin(b)?0:1,tw=wa+wb;if(!tw)continue;
  const dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy)||1e-4;if(d<=s.max)continue;
  const nx=dx/d,ny=dy/d,corr=d-s.max;a.x+=nx*corr*wa/tw;a.y+=ny*corr*wa/tw;b.x-=nx*corr*wb/tw;b.y-=ny*corr*wb/tw;
  const vr=(b.vx-a.vx)*nx+(b.vy-a.vy)*ny;if(vr>0){a.vx+=nx*vr*wa/tw;a.vy+=ny*vr*wa/tw;b.vx-=nx*vr*wb/tw;b.vy-=ny*vr*wb/tw;}
 }
 const seatMates=()=>{for(const c of chickens)if(c.carriedBy&&!c.dead){const h=c.carriedBy;c.x=h.x;c.y=h.y-2*R-4;c.vx=h.vx;c.vy=h.vy;}};seatMates();
 for(const c of chickens){c.wasG=c.grounded;c.grounded=c.anchored;c.onChicken=false;}
 for(let i=0;i<N;i++)for(let j=i+1;j<N;j++){
  const a=chickens[i],b=chickens[j];if(a.dead||b.dead||(pin(a)&&pin(b))||a.carriedBy||b.carriedBy)continue;
  const dx=b.x-a.x,dy=b.y-a.y,d2=dx*dx+dy*dy;if(d2>=4*R*R)continue;
  const d=Math.sqrt(d2)||1e-4,nx=dx/d,ny=dy/d,ov=2*R-d;
  let wa=pin(a)?0:1,wb=pin(b)?0:1,top=null,bot=null;
  if(ny<-.6){top=b;bot=a;}else if(ny>.6){top=a;bot=b;}
  if(top&&!pin(top)){if(top===b){wa=0;wb=1;}else{wa=1;wb=0;}}
  // lado a lado en el suelo: el que camina contra el otro choca como con una pared (para empujar hay que usar la tecla)
  if(!top&&a.wasG&&b.wasG&&wa&&wb){const ma=a.wantDir===Math.sign(dx),mb=b.wantDir===-Math.sign(dx);if(ma&&!mb){wa=1;wb=0;}else if(mb&&!ma){wa=0;wb=1;}}
  const tw=wa+wb;if(!tw)continue;
  a.x-=nx*ov*wa/tw;a.y-=ny*ov*wa/tw;b.x+=nx*ov*wb/tw;b.y+=ny*ov*wb/tw;
  const vr=(b.vx-a.vx)*nx+(b.vy-a.vy)*ny;if(vr<0){a.vx+=nx*vr*wa/tw;a.vy+=ny*vr*wa/tw;b.vx-=nx*vr*wb/tw;b.vy-=ny*vr*wb/tw;}
  if(top&&!top.caught&&(bot.wasG||pin(bot))){top.grounded=true;top.onChicken=true;top.vx+=(bot.vx-top.vx)*.08;} // sobre un ave en el aire no se puede saltar
 }
 const SOL=solids(),leth=(L.lethal||LETHAL)*(cushion?1.12:1); // L.lethal: el nivel puede tolerar caídas más altas
 for(const c of chickens){
  if(c.dead||pin(c)||c.carriedBy)continue;c.pushing=false;c.pulling=false;
  for(const p of SOL){
   if(p.t==='grate'&&c.def.small)continue;
   if(c.x+R<p.x||c.x-R>p.x+p.w||c.y+R<p.y||c.y-R>p.y+p.h)continue;
   const cx=clamp(c.x,p.x,p.x+p.w),cy=clamp(c.y,p.y,p.y+p.h),dx=c.x-cx,dy=c.y-cy,d2=dx*dx+dy*dy;
   if(d2>=R*R)continue;let nx,ny,pen;
   if(d2<1e-6){const L=c.x-p.x,Rr=p.x+p.w-c.x,T=c.y-p.y,Bt=p.y+p.h-c.y,m=Math.min(L,Rr,T,Bt);
    if(m===T){nx=0;ny=-1;pen=T+R;}else if(m===Bt){nx=0;ny=1;pen=Bt+R;}else if(m===L){nx=-1;ny=0;pen=L+R;}else{nx=1;ny=0;pen=Rr+R;}}
   else{const d=Math.sqrt(d2);nx=dx/d;ny=dy/d;pen=R-d;}
   c.x+=nx*pen;c.y+=ny*pen;const vn=c.vx*nx+c.vy*ny;
   if(vn<0&&p.f&&p.f.sync&&-vn>250)syncHit(p.f,c,(c.thrownT>0||c.dash>0||c.pogo)?2:1);
   if(vn<0&&ny<-.6&&-vn>320&&p.img22==='suelo'&&L.mud.some(m=>c.x>m.x&&c.x<m.x+m.w))splash22(c.x,p.y);
   if(vn<0){if(ny<-.6){if(c.vy>leth&&!p.soft&&!practice&&!L.safeFalls&&!(c.safeT>0)){kill(c,'squash');break;}if(c.vy>520)puff(c.x,c.y+R,4);if(c.vy>820){noise(110,'¡Qué golpe!');c.landT=.55;}if(p.t==='bale')p.ref.om+=c.vx*.0009+(c.x-p.ref.cx)*c.vy*.0000025;}c.vx-=vn*nx;c.vy-=vn*ny;}
   if((p.t==='cow'||p.bote)&&ny<-.6){if(p.bote)p.boteT=clock;const hard=c.vy>-50;c.vy=-900;c.grounded=false;c.pogo=false;cowSq=.35;if(hard){puff(c.x,c.y+R,4,'#ffffff');if(Math.random()<.4)pop(c.x,c.y-40,'¡Boing!','#ffe08a');}continue;}
   if(ny<-.6){c.grounded=true;c.plat=p;if(p.ref&&!p.anc)c.onChicken=true;}
   else if(Math.abs(nx)>.7&&!c.grounded){c.wallT=.14;c.wallSide=-Math.sign(nx);}
  }
  if(g12)g12Post(c,leth);
  if(c.x<L.x0+R){c.x=L.x0+R;if(c.vx<0)c.vx=0;}else if(c.x>L.x1-R){c.x=L.x1-R;if(c.vx>0)c.vx=0;}
  if(c.y>700&&!c.dead){if(practice){respawn();return;}kill(c);}
 }
 seatMates();
 boxes.forEach(g=>{g._push=chainPush(g);});
}
function computeLoad(i){let load=0;const base=chickens[i];
 for(const dir of[-1,1]){let j=i+dir,prev=i;
  while(j>=0&&j<N){const c=chickens[j],p=chickens[prev];if(c.dead||pin(c)||c.grounded)break;
   const s=segs[Math.min(j,prev)];if(Math.hypot(c.x-p.x,c.y-p.y)<s.rest+10)break;if(c.y<base.y-10)break;load+=c.def.small?.5:1;prev=j;j+=dir;}}
 return load;}
function post(dt){// red de seguridad: un ave con posición inválida (NaN) vuelve al nido en vez de romper la cámara y el dibujo
 for(const c of chickens)if(!isFinite(c.x)||!isFinite(c.y)||!isFinite(c.vx)||!isFinite(c.vy)){const cp=L.cps[cpIndex]||L.cps[0];c.x=cp.x;c.y=cp.y-R-1;c.vx=c.vy=0;c.plat=null;c.grounded=false;}
 if(P&&(!isFinite(P.x)||!isFinite(P.y))){P.x=L.spawnC.x;P.y=L.spawnC.y;P.vx=P.vy=0;}
 if(tutorial)tutUpdate(dt);
 if(g11&&g11.exitSeq)return exitSeq11(dt);
 playTime+=dt;
 for(const c of chickens){
  c.anim+=dt;if(c.abFx>0)c.abFx-=dt;if(c.ab2Fx>0)c.ab2Fx-=dt;if(c.hitFx>0)c.hitFx-=dt;if(c.dizzyT>0)c.dizzyT=c.def.steady?0:c.dizzyT-dt;if(c.happyT>0)c.happyT-=dt;
  if(c.dead){c.st='dead';continue;}
  c.hang=false;
  if(!c.grounded&&!c.anchored)for(const s of segs){if(s.a!==c.i&&s.b!==c.i)continue;const o=chickens[s.a===c.i?s.b:s.a];if(o.dead)continue;if(Math.hypot(o.x-c.x,o.y-c.y)>s.rest+15&&o.y<c.y-10)c.hang=true;}
  if(c.gassed>0)c.gassed-=dt;if(c.glideT>0)c.glideT-=dt;
  c.st=c.caught?'caught':c.carriedBy?'carried':c.gassed>0?'gassed':c.anchored?'anchor':c.grab||(c.pulling&&c.grounded)?'pull':c.climb?'climb':c.pushing&&c.grounded?'push':c.grounded?(Math.abs(c.vx)>40?'run':'idle'):(c.hang&&!c.flapping&&Math.abs(c.vy)<260?'hang':'air');
  if(c.pulling&&!c.grab)c.face=-(c.wantDir||c.face);
  if(c.anchored){c.load=computeLoad(c.i);if(c.load>c.def.maxHang){c.strain+=dt;if(c.strain>1.3){c.anchored=false;c.strain=0;pop(c.x,c.y-44,'¡Se soltó!','#ff6b4a');shake=6;}}else c.strain=Math.max(0,c.strain-dt*1.5);}else c.load=0;
  if(c.grounded&&!c.onChicken)for(let k=cpIndex+1;k<L.cps.length;k++){const cp=L.cps[k];if(Math.abs(c.x-cp.x)<135&&Math.abs(c.y+R-cp.y)<8){cpIndex=k;pop(cp.x,cp.y-90,'¡Nido '+k+' alcanzado!','#9cff8a');heal(25,cp.x,cp.y-120,'nido');
   for(const o of chickens){o.charges=AB[o.def.ab].ch||0;o.shield=o.def.shield;o.happyT=1.6;}}}
  if(c.grounded&&c.plat&&!dying&&state==='play'&&(c.plat.t==='gold'||(L.goal.door&&!(tutorial&&tutorial.i<RR_TUTORIAL.pasos.length-1)&&!g15&&(!g11||escena12()||escena13()||escena14()||L.tutorial||g11.trap>=.95)&&Math.abs(c.x-L.goal.x)<60&&Math.abs(c.y+R-L.goal.y)<10))){if(g11&&L.goal.door&&!L.tutorial)exitStart11();else win();}
  best=Math.max(best,-(c.y+R)/100);
 }
 updatePigs(dt);updateWorld(dt);g11Update(dt);g12Update(dt);g13Update(dt);g14Update(dt);g15Update(dt);actUpdate(dt);updateFauna(dt);updateChaser(dt);updateProjs(dt);updateCalf(dt);RRAudio.tick(dt,dangerLevel(),nearLevel());
 if(dying){dying.t-=dt;if(dying.t<=0)respawn();}
 for(let i=parts.length-1;i>=0;i--){const p=parts[i];p.life+=dt;p.x+=p.vx*dt;p.y+=p.vy*(p.gas?dt*.4:dt);p.vx*=p.gas?.94:.96;if(p.life>p.max)parts.splice(i,1);}
 for(let i=pops.length-1;i>=0;i--){pops[i].t+=dt;pops[i].y-=30*dt;if(pops[i].t>1.4)pops.splice(i,1);}
 for(const f of deathFx)f.t+=dt;
 shake*=Math.exp(-8*dt);
}

/* ---------- habilidades ---------- */
const pCenter=()=>[P.x,P.y-P.h/2];
const nearP=(c,r)=>Pon()&&Math.hypot(c.x-P.x,c.y-(P.y-P.h/2))<r+P.h/2;
function nearestGate(c,r){let best=null,bd=r;for(const g of gates){if(g.opening)continue;const d=Math.hypot(c.x-(g.x+g.w/2),c.y-(g.y+g.h/2));if(d<bd){bd=d;best=g;}}return best;}
function openGate(g,txt){if(g.opening)return;g.opening=true;noise(90,'¡Clanc!');pop(g.x+g.w/2,g.y-20,txt||'¡Pestillo abierto!','#9cff8a');puff(g.x+g.w/2,g.y+g.h,10,'#c9c9c9');shake=5;}
function breakF(f,txt){if(f.broken)return;f.broken=true;if(f.cells)for(const k of f.cells)k.broken=true;shake=10;noise(200,'¡CRACK!');pop(f.x+f.w/2,f.y-20,txt||'¡CRACK!','#ffe08a');
 for(let k=0;k<22;k++)parts.push({x:f.x+Math.random()*f.w,y:f.y+Math.random()*f.h,vx:(Math.random()-.5)*380,vy:-Math.random()*320,r:4+Math.random()*5,life:0,max:.7+Math.random()*.4,col:Math.random()<.5?'#7a5228':'#a8834e'});}
// rompe solo las celdas que cumplan la condición; si no queda ninguna, la tabla cuenta como rota
function breakCells(f,hit,txt){if(f.broken)return 0;if(!f.cells){breakF(f,txt);return 1;}let n=0;
 for(const k of f.cells){if(k.broken||!hit(k.x+k.w/2,k.y+k.h/2))continue;k.broken=true;n++;
  for(let q=0;q<6;q++)parts.push({x:k.x+Math.random()*k.w,y:k.y+Math.random()*k.h,vx:(Math.random()-.5)*340,vy:-Math.random()*300,r:3+Math.random()*4,life:0,max:.6+Math.random()*.4,col:Math.random()<.5?'#7a5228':'#a8834e'});}
 if(!n)return 0;shake=Math.max(shake,7);noise(140,'¡CRACK!');pop(f.x+f.w/2,f.y-20,txt||'¡CRACK!','#ffe08a');
 if(f.cells.every(k=>k.broken))f.broken=true;return n;}
// hueco ovalado: atraviesa el grosor de la tabla y deja pasar a un ave
/* golpear (tecla C / botón X): rompe lo que tiene delante. El golpe de un ave fuerte (Rocko, Bunker...) vale doble:
   la caja reforzada pide golpes al mismo tiempo de varias aves y las tablas podridas se abren en un hueco más grande */
function strike(c){c.hitCd=.55;c.hitFx=.5;c.vx+=c.face*70;const pw=c.def.push>=2?2:1,hx=c.x+c.face*(R+22),hy=c.y,rx=R+30;let any=false;
 for(const f of fragile){if(f.broken)continue;if(!(hx+rx>f.x&&hx-rx<f.x+f.w&&hy+R+10>f.y&&hy-R-10<f.y+f.h))continue;any=true;
  if(f.sync)syncHit(f,c,pw);else if(f.cells)breakAt(f,hx+c.face*14,hy,pw>1?56:38,pw>1?'¡Golpazo! CRACK':'¡Golpe!');else breakF(f,'¡Golpe! CRACK');}
 for(const b of boxes)if(b.kind==='pig'&&b.state!=='down'&&Math.abs(b.x-hx)<rx+b.w/2&&hy>b.y-R&&hy<b.y+b.h+R){b.state='daze';b.t=0;any=true;pop(b.x,b.y-30,'¡Barrito mareado!','#9cff8a');}
 if(stunFaunaNear(hx,hy,rx+30,.9,'¡Golpe!'))any=true;
 if(Pon()&&Math.hypot(hx-P.x,hy-(P.y-P.h/2))<rx+P.h/2){stunP(.7,'¡Golpe!','#ffe08a');any=true;}
 puff(hx,hy,any?7:3,any?'#ffe08a':'#ffffff');if(any){shake=Math.max(shake,5);noise(90,'¡Pam!');}else pop(c.x,c.y-44,'¡Hup!','#fff');}
const breakAt=(f,x,y,r,txt)=>breakCells(f,(cx,cy)=>((cx-x)/(r*1.6))**2+((cy-y)/r)**2<=1,txt);
const breakBand=(f,y0,y1,txt)=>breakCells(f,(cx,cy)=>cy>=y0&&cy<=y1,txt);
function useAbility(c){const D=c.def,A=AB[D.ab];if(!A||c.caught)return;
 if(A.ch){if(c.charges<=0){pop(c.x,c.y-50,'Sin cargas: busca un nido','#ffb3a3');return;}}else if(c.abCd>0)return;
 if(ABFN[D.ab](c)===false)return;
 if(A.ch)c.charges--;else c.abCd=A.cd;c.abFx=.62;}
function useAbility2(c){const B=ab2Of(c.def);if(!B.k||c.caught)return;if(c.ab2Cd>0){pop(c.x,c.y-50,'Hab. 2 en '+c.ab2Cd.toFixed(1)+' s','#ffb3a3');return;}
 if(AB2FN[B.k](c)===false)return;c.ab2Cd=B.cd;c.ab2Fx=.62;}
const ropeMates=c=>{const out=[];for(const s of segs){if(s.a!==c.i&&s.b!==c.i)continue;const o=chickens[s.a===c.i?s.b:s.a];if(!o.dead)out.push(o);}return out;};
const AB2FN={
 refugio(c){c.hideT=3;c.vx*=.2;puff(c.x,c.y,8,'#fff3c4');pop(c.x,c.y-50,'¡Al cascarón!','#fff3c4');},
 tiron(c){let n=0;for(const o of ropeMates(c)){if(o.caught){release(o,'¡Tirón explosivo!');n++;continue;}if(pin(o))continue;const dx=c.x-o.x,dy=c.y-o.y,d=Math.hypot(dx,dy)||1;
   o.vx=dx/d*520;o.vy=Math.min(dy/d*520,0)-520;o.grounded=false;o.climb=false;o.grab=null;o.safeT=Math.max(o.safeT||0,1);n++;}
  if(!n){pop(c.x,c.y-44,'Nadie en la cuerda','#ffb3a3');return false;}pop(c.x,c.y-50,'¡Tirón explosivo!','#ff8a5a');shake=4;},
 lider(c){for(const o of chickens){if(o.dead||pin(o))continue;o.vx*=.3;o.vy=Math.min(o.vy,-JUMP*.55);o.grounded=false;puff(o.x,o.y+R,3,'#ffe08a');}pop(c.x,c.y-50,'¡Conmigo!','#ffe08a');},
 paracaidas(c){c.glideT=3;c.safeT=Math.max(c.safeT||0,3.5);if(!c.grounded)c.vy=Math.min(c.vy,60);pop(c.x,c.y-50,'¡Sombrero paracaídas!','#ffe08a');},
 cuerda(c){ropeExtT=10;pop(c.x,c.y-50,'¡Más cuerda!','#bfe3ff');},
 turbo(c){if(c.anchored)return false;c.climb=false;c.grab=null;c.vy=-JUMP*.95;c.vx=c.face*Math.max(Math.abs(c.vx),420);c.grounded=false;puff(c.x,c.y+R,8,'#7fd8ff');pop(c.x,c.y-44,'¡Turbo!','#7fd8ff');},
 relevo(c){let n=0;for(const o of chickens){if(o===c||o.dead||pin(o))continue;if(Math.abs(o.x-c.x)<2*R+30&&o.y<c.y+R&&o.y>c.y-3*R){o.vy=-JUMP*1.35;o.grounded=false;o.climb=false;o.grab=null;puff(o.x,o.y+R,5,'#ffe08a');n++;}}
  if(!n){pop(c.x,c.y-44,'Súbete encima o ponte al lado','#ffb3a3');return false;}pop(c.x,c.y-50,'¡Relevo!','#ffe08a');},
 colchon(c){for(const o of chickens)if(!o.dead)o.safeT=Math.max(o.safeT||0,6);pop(c.x,c.y-50,'¡Colchón de plumas!','#e8f4ff');for(let k=0;k<10;k++)parts.push({x:c.x,y:c.y,vx:(Math.random()-.5)*200,vy:-60-Math.random()*120,r:3,life:0,max:1.1,col:'#ffffff',feather:1});},
 huevos(c){projs.push({kind:'rotten',x:c.x+c.face*14,y:c.y-12,vx:c.face*560+c.vx*.3,vy:-320,g:1300,t:0,rot:0});pop(c.x,c.y-44,'¡Huevo podrido!','#b6f05a');},
 lazo(c){let n=0;for(const o of corn)if(!o.got&&Math.hypot(c.x-o.x,c.y-o.y)<260){o.got=true;c.happyT=1.1;heal(8,o.x,o.y-30,'maíz');puff(o.x,o.y,6,'#ffd23f');n++;}
  for(const g of gates)if(!g.opening)for(const v of g.levers)if(Math.hypot(c.x-v.x,c.y-v.y)<260){openGate(g,'¡Lazo a la palanca!');v.on=1;n++;}
  if(!n){pop(c.x,c.y-44,'Nada al alcance','#ffb3a3');return false;}pop(c.x,c.y-50,'¡Tirón rápido!','#fff6a0');},
 pesada(c){let n=0;for(const b of boxes){if(b.kind==='pig'||b.quieto)continue;const dx=b.x-c.x;if(Math.sign(dx)!==c.face||Math.abs(dx)>b.w/2+R+40||c.y+R<b.y-4||c.y-R>b.y+b.h)continue;b.shoveT=.6;b.shoveV=c.face*200;n++;}
  if(!n){pop(c.x,c.y-44,'Nada que empujar','#ffb3a3');return false;}c.vx+=c.face*120;shake=5;noise(90,'¡Pum!');pop(c.x,c.y-50,'¡Embestida pesada!','#ffcf3f');},
 sprint(c){c.sprintT=2.5;puff(c.x,c.y+R,5,'#ffffff');pop(c.x,c.y-44,'¡Carrera furtiva!','#ffcf3f');},
 grito(c){let n=0;for(const f of fragile){if(f.broken)continue;const fx=clamp(c.x,f.x,f.x+f.w),fy=clamp(c.y,f.y,f.y+f.h);if(Math.hypot(c.x-fx,c.y-fy)>160||f.sync)continue;if(f.cells)breakAt(f,fx,fy,50,'¡Grito! CRACK');else breakF(f,'¡Grito! CRACK');n++;}
  n+=stunFaunaNear(c.x,c.y,220,2,'¡AAAH!');if(nearP(c,180)){stunP(1.5,'¡AAAH!','#ff8ad8');n++;}shake=6;pop(c.x,c.y-50,'¡Grito rebelde!','#ff8ad8');},
 danza(c){let n=0;for(const o of chickens){if(o.dead||pin(o)||Math.hypot(o.x-c.x,o.y-c.y)>220)continue;o.vy=-JUMP*1.1;o.grounded=false;o.climb=false;o.grab=null;n++;for(const col of['#1fa38a','#2a7de1','#f2c230'])puff(o.x,o.y+R,2,col);}
  pop(c.x,c.y-50,'¡Danza de plumas!','#7ff0c0');},
 amortigua(c){for(const o of chickens){if(o.dead)continue;o.stamina=o.stMax;o.strain=0;if(!pin(o)&&o.hang){o.vx*=.2;o.vy*=.2;}}pop(c.x,c.y-50,'¡Tranquilos!','#ff8fa3');},
 cascara(c){if(c.shield>0){pop(c.x,c.y-44,'Ya tiene cascarón','#fff');return false;}c.shield=1;puff(c.x,c.y,6,'#fff3a0');pop(c.x,c.y-50,'¡Cascarón nuevo!','#fff3a0');},
 gancho(c){let m=null,bd=2*R+60;for(const o of chickens){if(o===c||o.dead||pin(o))continue;const d=Math.hypot(o.x-c.x,o.y-c.y);if(d<bd){bd=d;m=o;}}
  if(!m){pop(c.x,c.y-44,'Nadie cerca','#ffb3a3');return false;}m.vx=c.face*520;m.vy=-JUMP*1.25;m.grounded=false;m.climb=false;m.grab=null;m.safeT=Math.max(m.safeT||0,1.2);puff(m.x,m.y+R,5,'#ffcf3f');pop(c.x,c.y-50,'¡Gancho ascendente!','#ffcf3f');},
 encanto(c){c.hideT=1.5;for(let k=0;k<14;k++)parts.push({x:c.x,y:c.y,vx:(Math.random()-.5)*220,vy:-Math.random()*120,r:6+Math.random()*8,life:0,max:.9,col:'rgba(200,200,210,.8)'});
  if(nearP(c,260))stunP(2.5,'¿Dónde está?','#d6b8ff');pop(c.x,c.y-50,'¡Humo!','#d6b8ff');},
 aviador(c){c.glideT=4;c.safeT=Math.max(c.safeT||0,1);c.vx=c.face*Math.max(Math.abs(c.vx),460);if(!c.grounded)c.vy=Math.min(c.vy,40);pop(c.x,c.y-44,'¡Planeo de aviador!','#ffe08a');},
 zen(c){zenT=6;pop(c.x,c.y-50,'Péndulo zen','#ffe08a');},
 parranda2(c){const n=stunFaunaNear(c.x,c.y,520,3,'¡A bailar!');let p2=false;if(nearP(c,320)){stunP(1.8,'¡Qué ritmo!','#ffcf3f');p2=true;}
  pop(c.x,c.y-50,n||p2?'¡Parranda!':'¡Parranda! (nadie baila)','#ffcf3f');},
 abanico(c){if(c.grounded){pop(c.x,c.y-44,'Solo en el aire','#ffb3a3');return false;}c.glideT=3;c.safeT=Math.max(c.safeT||0,3.2);c.vy=Math.min(c.vy,0);c.vx*=.5;pop(c.x,c.y-44,'¡Abanico!','#7ff0e0');},
 equilibrio(c){equilT=6;pop(c.x,c.y-50,'¡Equilibrio perfecto!','#d6b8ff');},
};
const ABFN={
 lanzar(c){if(c.anchored)return false;c.climb=false;c.grab=null;c.vy=-JUMP*1.5;c.vx+=c.face*120;c.grounded=false;puff(c.x,c.y+R,8,'#ffffff');pop(c.x,c.y-50,'¡Lánzame!','#ffe08a');},
 embestida(c){if(c.anchored)return false;c.climb=false;c.grab=null;c.dash=.3;c.dashV=c.face*780;pop(c.x,c.y-50,'¡Embestida!','#ff8a5a');},
 cacareo(c){for(const o of chickens)o.stamina=o.stMax;buffSpd=4;pop(c.x,c.y-50,'¡Kikirikí!','#ffe08a');},
 picotazo(c){let hit=false;for(const o of chickens)if(o.caught&&Math.hypot(o.x-c.x,o.y-c.y)<90){release(o,'¡Picotazo!');hit=true;}
  if(nearP(c,70)){stunP(1.6,'¡Picotazo!');hit=true;}if(stunFaunaNear(c.x,c.y,90,1.8,'¡Picotazo!'))hit=true;if(!hit)pop(c.x,c.y-44,'¡Pic!','#fff');},
 piolet(c){if(c.anchored)return false;c.anchored=true;c.anchorT=4;c.vx=c.vy=0;c.climb=false;c.grab=null;c.strain=0;pop(c.x,c.y-44,'¡Piolet!','#bfe3ff');puff(c.x,c.y,4,'#dfe3e8');},
 hackeo(c){const g=nearestGate(c,300);if(g){openGate(g,'¡Hackeado!');for(let k=0;k<8;k++)parts.push({x:c.x,y:c.y,vx:(g.x-c.x)*(.8+Math.random()*.4),vy:(g.y+g.h/2-c.y)*(.8+Math.random()*.4),r:3,life:0,max:1,col:'#7fd8ff'});}
  else{c.vy=-JUMP*.8;c.grounded=false;c.climb=false;puff(c.x,c.y+R,6,'#7fd8ff');pop(c.x,c.y-44,'¡Bzzt!','#7fd8ff');}},
 reagrupar(c){reelT=1.6;pop(c.x,c.y-50,'¡Reagrupen!','#ffe08a');},
 planeo(c){c.glideT=3.5;pop(c.x,c.y-44,'Planeo sereno','#e8f4ff');},
 tensor(c){let any=false;for(const s of segs){if(s.a!==c.i&&s.b!==c.i)continue;const o=chickens[s.a===c.i?s.b:s.a];if(o.dead)continue;any=true;
   if(o.caught){release(o,'¡Tirón!');continue;}if(pin(o))continue;const dx=c.x-o.x,dy=c.y-o.y,d=Math.hypot(dx,dy)||1;o.vx+=dx/d*650;o.vy+=dy/d*650-160;o.grounded=false;o.climb=false;}
  if(!any)return false;pop(c.x,c.y-44,'¡Tensor!','#ff9ad0');},
 doble(c){if(c.grounded||c.anchored||c.climb)return false;c.vy=-JUMP*.95;puff(c.x,c.y+R,5,'#fff6a0');},
 muro(c){if(!c.grounded||c.onChicken){pop(c.x,c.y-40,'Solo en el suelo','#ffb3a3');return false;}c.anchored=true;c.anchorT=3.5;c.vx=c.vy=0;c.guard=3.5;pop(c.x,c.y-50,'¡Nadie pasa!','#ffcf3f');shake=4;},
 ganzua(c){const g=nearestGate(c,140);if(g){openGate(g,'¡Clic! Ganzúa');return;}if(nearP(c,110)){stunP(2.5,'¡Le robó el sombrero!','#ffcf3f');return;}pop(c.x,c.y-44,'Nada que abrir','#ffb3a3');return false;},
 pogo(c){c.climb=false;c.grab=null;if(c.grounded){c.vy=-JUMP*.8;c.grounded=false;c.pogoArm=true;}else{c.vy=1300;c.pogo=true;}},
 remolino(c){c.climb=false;c.grab=null;c.vy=-JUMP*1.45;c.grounded=false;for(const col of['#1fa38a','#2a7de1','#f2c230','#e0302a'])puff(c.x,c.y+R,3,col);pop(c.x,c.y-50,'¡Remolino!','#7ff0c0');},
 abrazo(c){if(blood>=BLOOD_MAX){pop(c.x,c.y-44,'Sangre llena','#fff');return false;}heal(20,c.x,c.y-60,'abrazo');for(let k=0;k<6;k++)parts.push({x:c.x,y:c.y-10,vx:(Math.random()-.5)*120,vy:-60-Math.random()*60,r:4,life:0,max:1,col:'#ff8fa3'});},
 rodar(c){if(c.anchored)return false;c.climb=false;c.grab=null;c.dash=1.1;c.roll=true;c.dashV=c.face*480;pop(c.x,c.y-44,'¡A rodar!','#fff3a0');},
 granada(c){projs.push({kind:'grenade',x:c.x+c.face*14,y:c.y-14,vx:c.face*520+c.vx*.3,vy:-430,g:1400,t:0,rot:0});pop(c.x,c.y-44,'¡Granada!','#b6f05a');},
 vision(c){revealed=true;revealT=6;pop(c.x,c.y-50,'¡Rutas reveladas!','#ffe08a');},
 acordeon(c){flapT=4;for(const o of chickens)o.stamina=o.stMax;pop(c.x,c.y-50,'¡Parranda!','#ffcf3f');},
 pose(c){const n=stunFaunaNear(c.x,c.y,640,3,'¡Qué plumaje!');if(P&&P.state!=='intro'&&(P.phys?Math.hypot(c.x-P.x,c.y-P.y)<640:P.dist<2200)){stunP(3,'¡Qué plumaje!','#7ff0e0');}else if(!n)pop(c.x,c.y-44,'¡Pose! (nadie mira)','#7ff0e0');},
 kunai(c){projs.push({kind:'kunai',x:c.x+c.face*16,y:c.y-6,vx:c.face*950,vy:-40,g:250,t:0,rot:0});},
 coreo(c){let n=0;for(const o of chickens)if(!o.dead&&!pin(o)&&(o.grounded||o.hang||o.climb)){o.vy=-JUMP*1.2;o.grounded=false;o.climb=false;o.grab=null;n++;puff(o.x,o.y+R,4,'#d6b8ff');}
  if(!n)return false;pop(c.x,c.y-50,'¡Coreografía!','#d6b8ff');},
};
/* ---------- mundo: palancas, tablas podridas, maíz, rescates ---------- */
function updateWorld(dt){
 if(buffSpd>0)buffSpd-=dt;if(flapT>0)flapT-=dt;if(ropeExtT>0)ropeExtT-=dt;if(zenT>0)zenT-=dt;if(equilT>0)equilT-=dt;if(revealT>0)revealT-=dt;if(cowSq>0)cowSq-=dt;
 hurtFx=Math.max(0,hurtFx-dt*1.2);healFx=Math.max(0,healFx-dt*1.5);if(banner){banner.t+=dt;if(banner.t>banner.dur)banner=null;}
 for(const g of gates){if(g.opening)g.open=Math.min(1,g.open+dt/.6);
  else for(const v of g.levers)for(const c of chickens)if(!c.dead&&!c.caught&&Math.hypot(c.x-v.x,c.y-v.y)<30){openGate(g,'¡Palanca!');v.on=1;break;}}
 for(const o of corn)if(!o.got)for(const c of chickens)if(!c.dead&&!c.caught&&Math.hypot(c.x-o.x,c.y-o.y)<32){o.got=true;c.happyT=1.1;heal(8,o.x,o.y-30,'maíz');puff(o.x,o.y,6,'#ffd23f');break;}
 for(const f of fragile){if(f.broken)continue;let force=0;
  for(const c of chickens){if(c.dead||pin(c))continue;
   const touch=c.x+R>f.x-8&&c.x-R<f.x+f.w+8&&c.y+R>f.y&&c.y-R<f.y+f.h;
   if(touch&&c.dash>0&&!c.roll){if(f.cells)breakBand(f,c.y-R-14,c.y+R+14,'¡Embestida! CRACK');else breakF(f,'¡Embestida! CRACK');break;}
   if(c.grounded&&c.wantDir&&c.y+R>f.y&&c.y-R<f.y+f.h){const side=c.x<f.x?1:-1,gap=side>0?f.x-c.x:c.x-(f.x+f.w);if(c.wantDir===side&&gap<150){force+=c.def.push;c.pushing=true;}}}
  for(const b of boxes)if(b.kind==='pig'&&b._push){const side=b.x<f.x?1:-1,gap=side>0?f.x-(b.x+b.w/2):(b.x-b.w/2)-(f.x+f.w);if(Math.sign(b._push)===side&&gap<10)force+=3;}
  f.force=force;if(f.hitT>0)f.hitT-=dt;if(force>=3){f.hp-=dt;f.shake=.15;if(f.hp<=0)breakF(f,'¡La tumbaron!');}else if(f.shake>0)f.shake-=dt;}
 updateMilk(dt);
 for(const c of chickens){
  if(c.pogo&&c.grounded&&!c.dead){c.pogo=false;shake=8;puff(c.x,c.y+R,12,'#c9a97a');pop(c.x,c.y-40,'¡PUM!','#ff8ad8');
   for(const f of fragile)if(!f.broken&&c.x+130>f.x&&c.x-130<f.x+f.w&&c.y+R+40>f.y&&c.y-R-40<f.y+f.h){if(f.cells)breakAt(f,c.x,c.y+R,60,'¡PUM! CRACK');else breakF(f);}
   if(nearP(c,130))stunP(2,'¡Pisotón!');stunFaunaNear(c.x,c.y,140,2,'¡Pisotón!');}
  if(c.caught&&!c.dead){
   for(const s of segs){if(s.a!==c.i&&s.b!==c.i)continue;const o=chickens[s.a===c.i?s.b:s.a];if(o.dead||o.caught)continue;
    const nk=c.caught.K&&c.caught.K.net?1.5:1;if(o.anchored&&o.pullHeld)c.esc+=.9*nk*dt;else if(o.grounded&&o.wantDir&&o.wantDir===Math.sign(o.x-c.x)&&Math.hypot(o.x-c.x,o.y-c.y)>s.max-8)c.esc+=.45*o.def.push*nk*dt;}
   if(c.esc>=1)release(c,'¡Rescatado!');}
  if(c.guard>0){c.guard-=dt;if(Pon()&&P.state!=='stun'&&Math.abs(P.x-c.x)<P.w/2+70&&c.y>P.y-P.h-60&&c.y<P.y+20){stunP(1.4,'¡Bloqueado!','#ffcf3f');P.vx=0;P.x+=Math.sign(P.x-c.x||1)*60;}}
 }
}
/* ---------- 1.1 El Gallinero (mapa ampliado x2 y Guía de producción paso a paso) ----------
   Todo se activa con L.g11 (el resto de niveles no cambia). El arte sale del pack procesado con
   tools/escenarios/preparar_escenario.py -> escenarios/1.1 Gallinero/juego/escena.js (window.ESC_1_1).
   Zonas: A la jaula · B ponederos y repisa · C perchas y hueco grande · D comederos y dos ventanas · E la viga de Shyru.
   Las mecánicas que se repiten van en listas: pulls (plataforma a tirones), sacks, hooks (ganchos de heno), wins (ventanas
   con la linterna de Don Ramiro), pits (huecos con heno), seesaws (balancín) y hens (clueca que suelta huevos). */
const ESC11={img:{},anim:{},perfil:{},huecos:[]},IMG11_={},ANI11_={};
// el arte de los OTROS escenarios (para usar piezas de un subnivel en otro) se pide la primera vez que se dibuja
const IMG11=new Proxy(IMG11_,{get(o,k){if(typeof k==='string'&&!(k in o)&&ESC11.img[k])o[k]=img11(ESC11.img[k].src);return o[k];}});
const ANI11=new Proxy(ANI11_,{get(o,k){if(typeof k==='string'&&!(k in o)&&ESC11.anim[k])o[k]={...ESC11.anim[k],im:img11(ESC11.anim[k].src)};return o[k];}});
/* arte del subnivel: el del 1.1 y, en el 1.2, encima el de su pack (las claves del 1.2 mandan; algunas piezas del 1.2
   llevan «12» en el nombre para no pisar las del 1.1 y aquí ocupan su lugar). Se pide al cargar el subnivel (~3 MB) */
const ALIAS12={caja_fragil12:'caja_fragil',huevo_dorado12:'huevo_dorado',pluma12:'pluma_dorada',escalera12:'escalera',charco12:'charco',paca12:'paca'};
let g11Got=null;const IMGC11={};
const img11=src=>IMGC11[src]||(IMGC11[src]=loadImg(encodeURI(src)));
// el 1.2 como escena (cielo y tormenta por los huecos, puerta del almacén, entrada del tobogán, salida sin trampilla)
// solo cuando el subnivel es el 1.2; un subnivel que solo toma prestadas mecánicas del 1.2 lleva g12.soloMec
const escena12=Lv=>{Lv=Lv||L;return !!(Lv&&Lv.g12&&!Lv.g12.soloMec);};
/* niveles sin escenario del granero: solo los sprites del menú y los que el nivel trae (subidos con el editor) */
function extAssets(Lv){if(g11Got!=='ext'){g11Got='ext';for(const o of[ESC11.img,ESC11.anim,ESC11.perfil,IMG11_,ANI11_])for(const k in o)delete o[k];ESC11.huecos=[];menuAnims();}
 g11Extra(Lv);const txt=JSON.stringify(Lv||{});for(const k in ESC11.img)if(txt.includes('"'+k+'"'))IMG11[k];for(const k in ESC11.anim)if(txt.includes('"'+k+'"'))ANI11[k];}
// los sprites animados del menú principal (img/menu_fondos) también se pueden poner en los niveles: claves «menu_…»
function menuAnims(){const MF=window.RR_MENU_FONDOS;if(!MF)return;for(const k in MF.sprites){const s=MF.sprites[k],kk='menu_'+k;if(!(kk in ESC11.anim))ESC11.anim[kk]={src:s.src,n:s.n,fw:s.fw,fh:s.fh,fps:s.fps};}}
const levelAssets=Lv=>Lv.g11?g11Assets(Lv):extAssets(Lv);
function g11Assets(Lv){const want=escena15(Lv)?'1.5':escena14(Lv)?'1.4':escena13(Lv)?'1.3':escena12(Lv)?'1.2':'1.1';if(g11Got!==want){g11Got=want;g11Base(Lv,want);}g11Extra(Lv);}
// sprites que se cargaron desde el editor: van en los datos del nivel (assets.img / assets.anim) y sus archivos en la
// carpeta del escenario (escenarios/<subnivel>/juego/editor/)
function g11Extra(Lv){const own=(Lv&&Lv.assets)||{};for(const t of['img','anim'])for(const k in own[t]||{})if(!ESC11[t][k]||ESC11[t][k].src!==own[t][k].src){ESC11[t][k]=own[t][k];delete(t==='img'?IMG11_:ANI11_)[k];}
 for(const N of Object.values(window.RR_NIVELES||{})){if(!N||N===Lv||!N.assets)continue;for(const t of['img','anim'])for(const k in N.assets[t]||{})if(!ESC11[t][k])ESC11[t][k]=N.assets[t][k];}}
function g11Base(Lv,want){
 const A=window.ESC_1_1||{img:{},anim:{}},B=window.ESC_1_2||{img:{},anim:{}},C3=window.ESC_1_3||{img:{},anim:{}},C4=window.ESC_1_4||{img:{},anim:{}},C5=window.ESC_1_5||{img:{},anim:{}};
 for(const o of[ESC11.img,ESC11.anim,ESC11.perfil,IMG11_,ANI11_])for(const k in o)delete o[k];
 // el escenario propio primero (el 1.2 se monta sobre el 1.1 y sus nombres «12» ocupan el lugar de los del 1.1)
 Object.assign(ESC11.img,A.img);Object.assign(ESC11.anim,A.anim);
 if(want!=='1.1'){for(const k in B.img){if((want==='1.3'||want==='1.4'||want==='1.5')&&(k==='pared'||k==='estructura'))continue;ESC11.img[k]=B.img[k];if(ALIAS12[k])ESC11.img[ALIAS12[k]]=B.img[k];}
  Object.assign(ESC11.anim,B.anim);Object.assign(ESC11.perfil,B.perfil||{});ESC11.huecos=B.huecos||[];}else ESC11.huecos=[];
 // el 1.3 encima del 1.2 (sus claves mandan; la pared, la estructura y los huecos son los suyos)
 if(want==='1.3'||want==='1.4'||want==='1.5'){delete ESC11.anim.exterior;Object.assign(ESC11.img,C3.img);Object.assign(ESC11.anim,C3.anim);Object.assign(ESC11.perfil,C3.perfil||{});ESC11.huecos=C3.huecos||[];}
 // el 1.4 encima de todo (sin huecos de ventana: es la parte alta del granero)
 if(want==='1.4'||want==='1.5'){Object.assign(ESC11.img,C4.img);Object.assign(ESC11.anim,C4.anim);ESC11.huecos=[];}
 // el 1.5 encima del 1.4 (mismo granero, ya en el techo)
 if(want==='1.5'){Object.assign(ESC11.img,C5.img);Object.assign(ESC11.anim,C5.anim);}
 const own=[Object.keys(ESC11.img),Object.keys(ESC11.anim)];
 // el resto de escenarios: disponibles para el editor y para piezas prestadas, sin pisar las propias
 for(const X of want==='1.1'?[B,C3,C4,C5]:want==='1.2'?[C3,C4,C5]:want==='1.3'?[C4,C5]:want==='1.4'?[C5]:[]){for(const k in X.img)if(!(k in ESC11.img))ESC11.img[k]=X.img[k];for(const k in X.anim)if(!(k in ESC11.anim))ESC11.anim[k]=X.anim[k];}
 menuAnims();
 for(const k of own[0])IMG11[k];for(const k of own[1])ANI11[k];
 // lo prestado que el nivel ya usa se pide también ahora (así entra en la pantalla de carga)
 const txt=JSON.stringify(Lv||{});for(const k in ESC11.img)if(!own[0].includes(k)&&txt.includes('"'+k+'"'))IMG11[k];for(const k in ESC11.anim)if(!own[1].includes(k)&&txt.includes('"'+k+'"'))ANI11[k];}
const g11Pending=()=>g11Got?Object.values(IMG11).concat(Object.values(ANI11).map(a=>a.im)).filter(i=>!i.complete).length:0;
function art11(k,x,y,w,h,flip){const im=IMG11[k];if(!ok(im))return false;
 if(flip){ctx.save();ctx.translate(x+w,y);ctx.scale(-1,1);ctx.drawImage(im,0,0,w,h);ctx.restore();}else ctx.drawImage(im,x,y,w,h);return true;}
function anim11(k,i,x,y,w,h){const a=ANI11[k];if(!a||!ok(a.im))return false;const f=((Math.floor(i)%a.n)+a.n)%a.n;ctx.drawImage(a.im,f*a.fw,0,a.fw,a.fh,x,y,w,h);return true;}
const ar11=k=>{const m=ESC11.img[k]||ESC11.anim[k];return m?(m.h||m.fh)/(m.w||m.fw):1;}; // alto/ancho
// cuadro de una tira de una sola vez (trampilla, palanca, caja que se rompe…) según una fracción 0..1
const fr11=(k,u)=>{const a=ESC11.anim[k];return a?Math.round(clamp(u,0,1)*(a.n-1)):0;};
// repite una imagen a lo ancho (vigas, piso) a la altura dada
function tile11(k,x,y,w,h){const im=IMG11[k];if(!ok(im))return false;const tw=h/ar11(k);ctx.save();ctx.beginPath();ctx.rect(x,y,w,h);ctx.clip();
 for(let i=x;i<x+w;i+=tw)ctx.drawImage(im,i,y,tw,h);ctx.restore();return true;}
/* cuerda con la textura del pack («cuerda_tramo»): se repite a lo largo del tramo, girada según su ángulo */
function rope11(ax,ay,bx,by,wd,k){const im=IMG11[k||'cuerda'];const len=Math.hypot(bx-ax,by-ay);if(!ok(im)||len<1){ctx.beginPath();ctx.moveTo(ax,ay);ctx.lineTo(bx,by);ctx.stroke();return;}
 const w=wd||5,th=w*ar11(k||'cuerda');ctx.save();ctx.translate(ax,ay);ctx.rotate(Math.atan2(by-ay,bx-ax)-Math.PI/2);ctx.beginPath();ctx.rect(-w,0,w*2,len);ctx.clip();
 for(let y=0;y<len;y+=th-.5)ctx.drawImage(im,-w/2,y,w,th);ctx.restore();}
// repite una imagen hacia abajo (escaleras, cuerda con nudos) al ancho dado
function tileV11(k,x,y,w,h){const im=IMG11[k];if(!ok(im))return false;const th=w*ar11(k);ctx.save();ctx.beginPath();ctx.rect(x-2,y,w+4,h);ctx.clip();
 for(let i=y;i<y+h;i+=th-1)ctx.drawImage(im,x,i,w,th);ctx.restore();return true;}
// recorte de una imagen (fracciones de su ancho/alto): p. ej. el apoyo triangular del balancín del pack
function part11(k,fx,fy,fw,fh,x,y,w,h){const im=IMG11[k];if(!ok(im))return false;const W=im.naturalWidth||im.width,H=im.naturalHeight||im.height;
 ctx.drawImage(im,fx*W,fy*H,fw*W,fh*H,x,y,w,h);return true;}
/* mecanismos colgantes del pack v3 (montacargas, plataforma elevadora, gancho de heno): la franja de arriba (polea)
   y la de abajo (plataforma o gancho) van a escala y solo la cuerda del medio se estira, así la pieza llega justo
   del travesaño (yT) a la plataforma real (la fracción `p` del cuadro queda en yP). a/b = dónde empieza la cuerda y dónde acaba */
function slice11(k,f,x,yT,yP,w,a,b,p){const A=ANI11[k];if(!A||!ok(A.im))return false;const s=w/A.fw,fx=f*A.fw,H=A.fh;
 const capT=H*a*s,capB=H*(1-b)*s,yB=yP+H*(1-p)*s,mid=yB-capB-(yT+capT);if(mid<0)return false;
 ctx.drawImage(A.im,fx,0,A.fw,H*a,x,yT,w,capT);ctx.drawImage(A.im,fx,H*a,A.fw,H*(b-a),x,yT+capT,w,mid+.5);ctx.drawImage(A.im,fx,H*b,A.fw,H*(1-b),x,yB-capB,w,capB);return true;}
/* piezas que giran sobre un punto (saco péndulo, cono de la linterna): cada cuadro de la tira tiene su pivote (px,py en
   fracciones del cuadro), su ángulo (0 = cuelga recto; + = hacia la derecha) y su largo (fracción del alto) hasta el
   centro de la pieza. Se elige el cuadro de ángulo más parecido (o su espejo) y se gira solo la diferencia */
const PIV11={saco2:[[.719,0,-.258,.779],[.671,0,-.135,.774],[.531,0,.037,.775],[.409,0,.199,.784],[.346,0,.297,.786],[.32,0,.212,.782]],
 linterna_barrido:[[.031,.017,.399,.706],[.279,.013,.234,.673],[.437,.013,.076,.657],[.521,.004,.042,.662],[.588,.004,-.018,.66],[.574,.013,-.065,.657]]};
function pivot11(k,ang,x,y,len){const A=ANI11[k],P=PIV11[k];if(!A||!ok(A.im)||!P)return false;let bi=0,bm=1,bd=9;
 for(let i=0;i<P.length;i++)for(const m of[1,-1]){const d=Math.abs(P[i][2]*m-ang);if(d<bd){bd=d;bi=i;bm=m;}}
 const q=P[bi],H=len/q[3],W=H*A.fw/A.fh;ctx.save();ctx.translate(x,y);ctx.rotate(-(ang-q[2]*bm));ctx.scale(bm,1);
 ctx.drawImage(A.im,bi*A.fw,0,A.fw,A.fh,-q[0]*W,-q[1]*H,W,H);ctx.restore();return true;}

let g11=null;
const W11=c=>c.def.small||c.def.name==='Nugget'?1:c.def.name==='Rocko'?3:2; // peso (contrapeso y balancín): Nugget 1 · la mayoría 2 · Rocko 3
const on11=o=>chickens.filter(c=>!c.dead&&!c.caught&&c.x>o.x-6&&c.x<o.x+o.w+6&&Math.abs(c.y+R-o.y)<8&&(c.grounded||c.anchored));
function g11Make(){const G=L.g11;
 for(const f of fauna)if(f.sleep)f.state='sleep'; // Fara duerme en la viga alta hasta que suene el rastrillo
 const lamps=(G.wins||[]).map((w,i)=>({...w.lamp,idx:i,a:Math.PI/2,t:0}));
 return{loose:G.loose.map(o=>({...o,y0:o.y,st:'ok',t:0,vy:0,dx:0,dy:0})),
  pulls:G.pulls.map(p=>({...p,y:p.y0,dx:0,dy:0,spin:0})),
  cw:G.cw?{k:0,spin:0,A:{...G.cw.A,y:G.cw.A.y0,dx:0,dy:0},B:{...G.cw.B,y:G.cw.B.y0,dx:0,dy:0}}:null,
  sacks:G.sacks.map(s=>({...s,th:0,t:0,hit:{}})),
  lamps,lamp:lamps[0]||null,clock:0,win:0,shut:0,shutWarn:false,lever:G.lever?{...G.lever}:null,
  hooks:G.hooks.map((h,i)=>({...h,y:h.y0,st:'up',t:-i*.9,dx:0,dy:0,hitT:9})),
  seesaws:G.seesaws.map(s=>({...s,k:0,cool:0,land:{},vy:{},dx:0,dy:0})), // dx/dy: el motor lleva a quien está encima
  hens:G.hens.map(h=>({...h,t:-(h.delay||0),warn:false})),eggs:[],
  cat:G.cat?{...G.cat,x:G.cat.x0,y:G.cat.y,face:1,st:'walk',t:0,cd:5,sx:0,sy:0,tx:0,ty:0}:null,
  rake:G.rake?{...G.rake,t:9}:null,items:G.items.map(o=>({...o,got:false})),plumas:0,nPlumas:G.items.filter(o=>o.kind==='pluma').length,huevo:false,trap:0,n5:false,grace:2.5,
  egg:fragile.find(f=>f.art==='caja_fragil'),eggT:0,latch:fragile.find(f=>f.art==='latch'),door:gates[0]||null,cageT:0,leverT:9,cp:0,inside:true,exitT:0,exitWarn:false,exitSeq:null};}
function g11Solids(a){if(!g11)return;
 for(const o of g11.loose)if(o.st!=='gone')a.push({x:o.x,y:o.y,w:o.w,h:o.h,t:'g11',ref:o});
 for(const p of g11.pulls)a.push({x:p.x,y:p.y,w:p.w,h:16,t:'g11',ref:p});
 if(g11.cw)for(const o of[g11.cw.A,g11.cw.B])a.push({x:o.x,y:o.y,w:o.w,h:16,t:'g11',ref:o});
 for(const h of g11.hooks)a.push({x:h.x,y:h.y,w:h.w,h:h.h,t:'g11',ref:h});
 for(const s of g11.seesaws)a.push({x:s.x,y:s.y,w:s.w,h:12,t:'g11',ref:s});
 // decoración con colisión (se elige en el editor): bloque entero o solo la superficie
 for(const d of L.g11.deco||[])if(d[9]){const h=decoH(d);a.push({x:d[1],y:d[2],w:d[3],h:d[9]===2?Math.min(24,h):h,t:'g11'});}
 for(const d of L.g11.amb||[])if(d[6]){const w=d[3],h=d[5]||w*ar11(d[0]);a.push({x:d[1]-w/2,y:d[2]-h,w,h:d[6]===2?Math.min(24,h):h,t:'g11'});}}
// mueve una plataforma: las aves de pie las lleva el motor (ref.dy); las ancladas no se integran y se mueven aquí
function mv11(o,ny){const r=on11(o),dy=ny-o.y;o.dx=0;o.dy=dy;o.y=ny;for(const c of r)if(c.anchored)c.y+=dy;}
/* física a 240 Hz (dentro de step, igual que las plataformas móviles) */
function g11Move(dt){const S=g11;if(!S)return;
 // tablón flojo: tiembla (1 s o lo que diga su «delay»), cae y reaparece a los 4 s
 for(const o of S.loose){o.dx=0;o.dy=0;
  if(o.st==='ok'){if(on11(o).length){o.st='shake';o.t=0;}}
  else if(o.st==='shake'){o.t+=dt*(equilT>0?.25:1);if(o.t>(o.delay||DK().loose)){o.st='fall';o.t=0;o.vy=0;noise(60,'¡Crac!');puff(o.x+o.w/2,o.y,8,'#a8834e');}}
  else if(o.st==='fall'){o.t+=dt;o.vy=Math.min(1400,o.vy+G*dt);mv11(o,o.y+o.vy*dt);if(o.y>o.y0+700){o.st='gone';o.t=0;}}
  else if(o.st==='gone'){o.t+=dt;if(o.t>(o.vuelve||4)){o.st='ok';o.y=o.y0;puff(o.x+o.w/2,o.y,6,'#c9a97a');}}}
 // plataforma a tirones: sube solo mientras TODAS las aves de encima están ancladas jalando (S + mantener W); si no, baja
 for(const p of S.pulls){const r=on11(p),up=r.length>0&&r.every(c=>c.anchored&&c.pullHeld);
  const ny=clamp(p.y+(up?-90:40)*dt,p.y1,p.y0);p.spin+=(ny-p.y)*.05;mv11(p,ny);}
 // contrapeso: pesa más el lado B -> sube A (Nugget 1 · la mayoría 2 · Rocko 3)
 if(S.cw){const C=S.cw,wa=on11(C.A).reduce((s,c)=>s+W11(c),0),wb=on11(C.B).reduce((s,c)=>s+W11(c),0)+(N===1&&wa?wa+1:0); // solo: sube A con el ave encima
  const tg=wb>wa?1:wa>wb?0:(wa+wb?C.k:0),k0=C.k;C.k+=clamp(tg-C.k,-dt*.42,dt*.42);
  // B no baja sobre un ave que esté debajo (no aplasta): se detiene hasta que salga
  if(C.k>k0){const B=C.B,ny=B.y0+(B.y1-B.y0)*C.k;if(chickens.some(c=>!c.dead&&c.x>B.x-R&&c.x<B.x+B.w+R&&c.y-R>=B.y+10&&c.y-R<ny+18))C.k=k0;}C.spin+=(C.k-k0)*8;
  mv11(C.A,C.A.y0+(C.A.y1-C.A.y0)*C.k);mv11(C.B,C.B.y0+(C.B.y1-C.B.y0)*C.k);}
 // ganchos de heno (cada uno a su ritmo, «wait»): esperan arriba, avisan 0,5 s (tiemblan), caen rápido (0,4 s), esperan
 // y suben lento (2 s). Aplastan solo al bajar
 for(const h of S.hooks){const wt=h.wait||1;h.t+=dt;h.hitT+=dt;h.dx=0;h.dy=0;let ny=h.y;
  if(h.st==='up'){if(h.t>1.4*DK().hook*wt){h.st='warn';h.t=0;}}
  else if(h.st==='warn'){if(h.t>.5){h.st='drop';h.t=0;}}
  else if(h.st==='drop'){const k=Math.min(1,h.t/.4);ny=h.y0+(h.y1-h.y0)*k*k;
   for(const c of chickens)if(!c.dead&&!c.caught&&c.x>h.x-R*.6&&c.x<h.x+h.w+R*.6&&c.y>h.y+h.h-4&&c.y-R<ny+h.h)kill(c,'squash');
   if(k>=1){h.st='down';h.t=0;h.hitT=0;shake=Math.max(shake,8);puff(h.x+h.w/2,h.y1+h.h,12,'#e2c46a');noise(80,'¡PUMBA!');}}
  else if(h.st==='down'){if(h.t>.9*DK().hook){h.st='rise';h.t=0;}}
  else if(h.st==='rise'){ny=h.y1+(h.y0-h.y1)*Math.min(1,h.t/2);if(h.t>=2){h.st='up';h.t=0;}}
  mv11(h,ny);}
 // balancín: un ave que cae fuerte en un extremo lanza a las del otro (Nugget, la más liviana, llega más alto)
 for(const s of S.seesaws){const cx=s.x+s.w/2,now=on11(s);s.cool-=dt;
  for(const c of now)if(!s.land[c.i]){s.land[c.i]=1;const v=s.vy[c.i]||0,side=Math.sign(c.x-cx)||1;
   if(v>380&&s.cool<=0){s.k=side;s.cool=.5;let any=false;
    for(const o of now)if(o!==c&&Math.sign(o.x-cx)===-side&&!pin(o)){any=true;o.vy=-(1060+(3-W11(o))*90+Math.min(160,(v-380)*.25));o.vx=-side*30;o.grounded=false;o.climb=false;o.grab=null;
     pop(o.x,o.y-44,o.def.name==='Nugget'?'¡Nugget al cielo!':'¡Arriba!','#9cff8a');puff(o.x,o.y+R,6,'#c9a97a');}
    if(any)noise(70,'¡Toc!');}}
  for(const i in s.land)if(!now.some(c=>c.i===+i))delete s.land[i];
  for(const c of chickens)s.vy[c.i]=c.vy;
  // en reposo se inclina hacia el lado que pesa más
  const wl=now.filter(c=>c.x<cx).reduce((a,c)=>a+W11(c),0),wr=now.filter(c=>c.x>=cx).reduce((a,c)=>a+W11(c),0);
  if(s.cool<=0)s.k+=clamp((wr>wl?1:wl>wr?-1:0)-s.k,-dt*3,dt*3);}}
/* lógica por cuadro (dentro de updateWorld) */
function g11Update(dt){const S=g11;if(!S)return;if(dying)S.grace=2.5;else if(S.grace>0)S.grace-=dt;
 // pestillo eléctrico de la jaula: roto a golpes -> abre la puerta; abierta con habilidad -> el pestillo queda apagado
 const D=S.door,Lt=S.latch;if(D&&Lt){if(Lt.broken&&!D.opening){openGate(D,'¡Pestillo desactivado!');}
  if(D.opening&&!Lt.broken){Lt.broken=true;puff(Lt.x+Lt.w/2,Lt.y+30,6,'#9fd8ff');}
  if(!Lt.broken&&Math.random()<dt*2.2)parts.push({x:Lt.x+Lt.w/2+(Math.random()-.5)*20,y:Lt.y+22,vx:(Math.random()-.5)*160,vy:-60-Math.random()*90,r:2,life:0,max:.35,col:'#bfe8ff'});}
 if(D&&D.opening)S.cageT+=dt;
 // Doña Clemencia entra por la puerta del gallinero cuando se abre el pestillo (antes espera afuera)
 if(P&&!P.phys&&D){if(!D.opening){if(P.state!=='intro'){P.state='wait';P.t=0;}}
  else if(S.inside){S.inside=false;P.state='wait';P.t=0;setBanner('¡Doña Clemencia entra al gallinero!','Sigue el rastro de la bandada: ¡no se detengan!',2.4);}}
 // tomar un nido la frena 3 s
 if(cpIndex>S.cp){S.cp=cpIndex;if(P&&!P.phys){P.state='wait';P.t=-1.2;}}
 if(S.shut>0)S.leverT+=dt;else S.leverT=0;
 if(S.egg&&S.egg.broken)S.eggT+=dt;
 // objetos dorados: plumas (viga alta y estante) y el huevo (aparece al romper la caja frágil)
 for(const o of S.items){if(o.got||(o.kind==='huevo'&&!(S.egg&&S.egg.broken)))continue;
  for(const c of chickens)if(!c.dead&&!c.caught&&Math.hypot(c.x-o.x,c.y-o.y)<34){o.got=true;c.happyT=1.4;
   if(o.kind==='huevo'){S.huevo=true;pop(o.x,o.y-40,'¡Huevo dorado!','#ffd23f');}else{S.plumas++;pop(o.x,o.y-40,'¡Pluma dorada '+S.plumas+'/'+S.nPlumas+'!','#ffd23f');}
   for(let k=0;k<10;k++)parts.push({x:o.x,y:o.y,vx:(Math.random()-.5)*200,vy:-60-Math.random()*160,r:3,life:0,max:1,col:'#ffd23f',feather:o.kind!=='huevo'?1:0});break;}}
 // sacos colgantes: péndulos que empujan a quien tocan
 for(const s of S.sacks){s.t+=dt;s.th=s.amp*DK().sack*Math.sin(s.t*Math.PI*2/s.period);const sx=s.px+s.len*Math.sin(s.th),sy=s.py+s.len*Math.cos(s.th),om=Math.cos(s.t*Math.PI*2/s.period);
  for(const c of chickens){if(c.dead||c.caught)continue;if((s.hit[c.i]||0)>0){s.hit[c.i]-=dt;continue;}
   if(Math.hypot(c.x-sx,c.y-sy)<R+30){s.hit[c.i]=.8;if(c.anchored){pop(c.x,c.y-44,'¡Anclado!','#9cff8a');continue;}
    const d=Math.sign(om)||Math.sign(c.x-sx)||1;c.vx=d*520;c.vy=-280;c.grounded=false;c.climb=false;c.grab=null;c.dizzyT=.8;pop(c.x,c.y-44,'¡Sacazo!','#ffb3a3');rumble(c,140,.5);}}}
 // clueca: cacarea 0,5 s antes y suelta un huevo que rueda por la repisa; tumba 1 s al ave que toca (se esquiva saltando)
 for(const h of S.hens){h.t+=dt;const per=h.period||3;
  if(!h.warn&&h.t>per-.5){h.warn=true;pop(h.x,h.y-70,'¡Cocorocó!','#ffe08a');}
  if(h.t>per){h.t=0;h.warn=false;S.eggs.push({x:h.x-26,y:h.y-10,vx:-(h.speed||170),vy:0,st:'roll',x1:h.x1,rot:0});}}
 const crack=(x,y)=>{for(let k=0;k<9;k++)parts.push({x,y,vx:(Math.random()-.5)*220,vy:-80-Math.random()*160,r:2.5,life:0,max:.6,col:k<6?'#fff6dc':'#ffcf3f'});};
 for(const e of S.eggs){
  if(e.st==='roll'){e.x+=e.vx*dt;e.rot+=e.vx*dt/10;if(e.x<e.x1)e.st='fall';}
  else{e.vy+=G*dt;e.y+=e.vy*dt;e.x+=e.vx*.4*dt;e.rot+=e.vx*dt/10;const g=groundBelow(e.x,e.y,14);if(g!==null&&e.vy>0&&e.y+10>=g){e.st='gone';crack(e.x,g);}}
  if(e.st!=='gone')for(const c of chickens){if(c.dead||c.caught||Math.abs(c.x-e.x)>R+8||Math.abs(c.y-e.y)>R+6)continue;
   e.st='gone';crack(e.x,e.y);if(!(c.guard>0)&&!pin(c)){c.dizzyT=1;c.vx=Math.sign(e.vx)*160;c.vy=-200;c.grounded=false;pop(c.x,c.y-44,'¡Huevazo!','#fff3c4');rumble(c,120,.4);}break;}
  if(e.y>800)e.st='gone';}
 S.eggs=S.eggs.filter(e=>e.st!=='gone');
 // linterna de Don Ramiro: barre de lado a lado; con dos ventanas, la luz pasa de una a otra cada «swap» s.
 // Contraventanas cerradas (palanca) = todo apagado
 S.clock+=dt;for(const lp of S.lamps){lp.t=S.clock;lp.a=Math.PI/2+lp.sweep*Math.sin(lp.t*Math.PI*2/lp.period);}
 if(S.lamps.length>1){const k=Math.floor(S.clock/(L.g11.swap||3))%S.lamps.length;if(k!==S.win){S.win=k;if(S.shut<=0&&S.grace<=0)pop(S.lamps[k].x,S.lamps[k].y-150,'¡Don Ramiro se asoma!','#ffcf3f');}}
 if(S.shut>0){S.shut-=dt;if(S.shut<2&&!S.shutWarn){S.shutWarn=true;for(const lp of S.lamps)pop(lp.x,lp.y-40,'¡La contraventana se abre!','#ffcf3f');}}
 const lv=S.lever;if(lv&&S.shut<=0)for(const c of chickens)if(!c.dead&&!c.caught&&Math.hypot(c.x-lv.x,c.y-lv.y)<32){S.shut=8;S.shutWarn=false;noise(50,'¡Clac!');pop(lv.x,lv.y-40,'¡Contraventanas cerradas! (8 s)','#9cff8a');break;}
 for(const c of chickens){if(c.dead||c.caught){c.lit11=0;continue;}
  if(S.shut<=0&&S.grace<=0&&state==='play'&&lit11(c)){if(!c.lit11)pop(c.x,c.y-50,'¡!','#ffcf3f');c.lit11=(c.lit11||0)+dt;
   if(c.lit11>DK().litKill){c.lit11=0;
    // un compañero de la CPU no hace perder a todo el grupo: se lanza a la sombra más cercana
    if(!players.some(p=>p.sel===c.i)&&shade11(c)){pop(c.x,c.y-60,'¡Uf! A la sombra','#9cff8a');}
    else{pop(c.x,c.y-70,'¡Don Ramiro los vio!','#ff6b4a');kill(c);}}}else c.lit11=0;}
 // Shyru, el gato cazador de la viga: se presenta (intro) la primera vez que ve a la bandada, patrulla y a ratos se echa
 // (idle), avisa (windup «¡!») y se agazapa (crouch), salta (jump) a donde está el ave más alta, da el zarpazo (catch)
 // si acierta, queda mareado (stunned) si rebota en un ave anclada o con escudo, y vuelve: corre hasta debajo de la viga y
 // trepa (climb). Al final de la partida celebra o se lamenta (lo dibuja g11Draw)
 if(S.cat){const z=S.cat;z.t+=dt;
  if(!z.seen&&state==='play'&&chickens.some(c=>!c.dead&&Math.abs(c.x-z.x)<720)){z.seen=true;z.st='intro';z.t=0;z.face=Math.sign(chickens[0].x-z.x)||z.face;}
  if(z.st==='intro'){if(z.t>1.1){z.st='walk';z.t=0;z.cd=Math.max(z.cd,1.5);}}
  else if(z.st==='walk'){z.lie=(z.t%7)>4.2;if(!z.lie)z.x+=z.face*55*dt;if(z.x<z.x0){z.x=z.x0;z.face=1;}else if(z.x>z.x1){z.x=z.x1;z.face=-1;}z.cd-=dt;
   if(z.cd<=0){let tg=null;for(const c of chickens)if(!c.dead&&!c.caught&&c.x>z.x0-260&&c.x<z.x1+200&&c.y>z.y&&(!tg||c.y<tg.y))tg=c;
    if(tg){z.st='crouch';z.t=0;z.tx=tg.x;z.ty=tg.y+R;z.face=Math.sign(tg.x-z.x)||z.face;pop(z.x,z.y-50,'¡Fsss! (Shyru)','#ffcf3f');}else z.cd=1;}}
  else if(z.st==='crouch'){if(z.t>.8){z.st='pounce';z.t=0;z.sx=z.x;z.sy=z.y;z.hit=false;}}
  else if(z.st==='pounce'){const k=Math.min(1,z.t/.6);z.x=z.sx+(z.tx-z.sx)*k;z.y=z.sy+(z.ty-z.sy)*k-Math.sin(k*Math.PI)*120;
   for(const c of chickens){if(z.hit||c.dead||c.caught||Math.hypot(c.x-z.x,c.y-(z.y-16))>R+26)continue;
    if(pin(c)||c.guard>0){z.st='stun';z.t=0;z.vy=-160;pop(z.x,z.y-40,'¡Shyru rebotó!','#9cff8a');break;}
    z.hit=true;c.dizzyT=1.2;c.vx=z.face*460;c.vy=-380;c.grounded=false;c.climb=false;c.grab=null;hurt(6,c.x,c.y-50,'¡Zarpazo!');rumble(c,180,.6);}
   if(k>=1&&z.st==='pounce'){z.st='rest';z.t=0;puff(z.x,z.y,8,'#c9a97a');}}
  else if(z.st==='stun'){z.vy=(z.vy||0)+G*dt;const gy=groundBelow(z.x,z.y-4,40);z.y+=z.vy*dt;if(gy!==null&&z.y>=gy){z.y=gy;z.vy=0;}
   if(z.t>1.3){z.st='back';z.t=0;}}
  else if(z.st==='rest'){if(z.t>(z.hit?1.2:.8)){z.st='back';z.t=0;}}
  else if(z.st==='back'){const bx=clamp(z.x,z.x0,z.x1);
   if(Math.abs(bx-z.x)>3){z.face=Math.sign(bx-z.x);z.x+=z.face*Math.min(Math.abs(bx-z.x),210*dt);z.climbing=false;} // corre hasta debajo de la viga
   else{z.x=bx;z.climbing=z.y>z.cy+2;z.y=Math.max(z.cy,z.y-240*dt); // y trepa
    if(z.y<=z.cy){z.st='walk';z.t=0;z.y=z.cy;z.climbing=false;z.cd=(4+Math.random()*2)*DK().cat;}}}}
 // rastrillo: si alguien lo pisa, el ruido despierta a Shyru y a Fara (y Doña Clemencia lo oye)
 if(S.rake){const r=S.rake;r.t+=dt;if(r.t>1.5)for(const c of chickens)if(!c.dead&&c.grounded&&c.x>r.x&&c.x<r.x+r.w&&Math.abs(c.y+R)<6){r.t=0;noise(160,'¡CLONC! El rastrillo');shake=Math.max(shake,6);
   if(S.cat&&S.cat.st==='walk')S.cat.cd=0;for(const f of fauna)if(f.state==='sleep'){f.state='idle';f.t=0;pop(f.x,f.y-30,'¡Fara despertó!','#ffcf3f');}break;}}
 // nido 5: la granjera acelera. Sin palanca de salida, además se abre la trampilla (también al pasar más allá del
 // nido, saltando la paca o bajando de la viga, para que la salida no quede cerrada si nadie lo pisa)
 const N5=L.g11.nest5,XL=L.g11.exitLever;if(N5&&!S.n5&&(chickens.some(c=>!c.dead&&(c.x>N5.x+N5.w||c.grounded&&c.x>N5.x&&Math.abs(c.y+R-N5.y)<10))||L.cps.some((p,k)=>k<=cpIndex&&k>0&&Math.abs(p.x-(N5.x+N5.w/2))<40&&Math.abs(p.y-N5.y)<12))){S.n5=true;if(P)P.boost=Math.max(P.boost,12);
  if(XL)setBanner('¡Último tramo!','Doña Clemencia acelera: ¡a la palanca de la salida!',2.6);else{setBanner('¡La trampilla se abre!','Doña Clemencia acelera: ¡a la salida!',2.6);noise(100,'¡Ñiiic!');}}
 // palanca de salida: abre la trampilla 5 s; al acabarse el tiempo la palanca vuelve y la trampilla se cierra
 if(XL){if(S.exitT<=0){for(const c of chickens)if(!c.dead&&!c.caught&&Math.hypot(c.x-XL.x,c.y-XL.y)<34){S.exitT=EXIT_OPEN;S.exitWarn=false;noise(90,'¡Clac!');shake=Math.max(shake,4);
     setBanner('¡La trampilla se abre!','5 segundos: ¡todos a la salida!',1.8);break;}}
  else{S.exitT-=dt;if(S.exitT<1.5&&!S.exitWarn){S.exitWarn=true;noise(60,'¡Crrr! Se está cerrando');}
   if(S.exitT<=0){S.exitT=0;pop(L.goal.x,L.goal.y-90,'¡Se cerró! Jalen la palanca otra vez','#ff9a6a');}}
  S.trap=S.exitT>0?Math.min(1,S.trap+dt/.5):Math.max(0,S.trap-dt/.5);}
 else if(S.n5)S.trap=Math.min(1,S.trap+dt/.8);}
/* linternas: ¿alguna ilumina al ave? (cono y sin nada que la tape: comederos, cajas, sacos, barriles) */
// con una ventana, la linterna se apaga unos segundos al final de cada barrido (la ventana para cruzar);
// con dos, solo alumbra la ventana donde está Don Ramiro y avisa (parpadea) medio segundo antes de pasar a la otra
function lampOff11(lp,t){const n=g11.lamps.length;if(n>1)return Math.floor(t/(L.g11.swap||3))%n!==lp.idx;const c=lp.period,m=((t%c)+c)%c;return m>c-DK().lampOff;}
function lampWarn11(lp,t){const n=g11.lamps.length;if(n>1){const sw=L.g11.swap||3,m=((t%sw)+sw)%sw;return !lampOff11(lp,t)&&m>sw-.5;}
 const c=lp.period,m=((t%c)+c)%c,off=c-DK().lampOff;return (m>off-.45&&m<=off)||m<.3;}
const near11=x=>g11.lamps.reduce((b,l)=>!b||Math.abs(l.x-x)<Math.abs(b.x-x)?l:b,null);
function litBy11(lp,c){if(c.hideT>0)return false;if(!lp.noOff&&lampOff11(lp,lp.tq!=null?lp.tq:lp.t))return false;const dx=c.x-lp.x,dy=c.y-lp.y,d=Math.hypot(dx,dy);if(d>lp.len||dy<0)return false;
 let da=Math.atan2(dy,dx)-lp.a;da=Math.atan2(Math.sin(da),Math.cos(da));if(Math.abs(da)>lp.half)return false;
 const cov=L.g11.covers.concat(boxes.filter(b=>b.art==='barril').map(b=>({x:b.x-b.w/2,y:b.y,w:b.w,h:b.h})));
 for(let i=1;i<20;i++){const px=lp.x+dx*i/20,py=lp.y+dy*i/20;for(const r of cov)if(px>r.x&&px<r.x+r.w&&py>r.y-4&&py<r.y+r.h)return false;}
 return true;}
const lit11=c=>g11.lamps.some(lp=>litBy11(lp,c));
/* ayuda de la IA en el 1.1: en la plataforma a tirones se ancla y jala junto al jugador (sube solo si TODOS jalan);
   en el contrapeso, si el jugador espera en A, los compañeros se suben a B para levantarlo hasta la palanca */
const onPlat11=(o,q)=>o.x>q.x-4&&o.x<q.x+q.w+4&&Math.abs(o.y+R-q.y)<10;
function g11Bot(c,ld,k,b){for(const p of g11.pulls){
  if(onPlat11(c,p)&&onPlat11(ld,p)&&ld.anchored){if(!c.anchored){if(b.cool<=0){k.ap=true;b.cool=.4;}}else k.jh=true;return true;}
  if(c.anchored&&onPlat11(c,p)){if(b.cool<=0){k.ap=true;b.cool=.4;}return true;}}
 return false;}
function g11BotTx(c,ld){const C=g11.cw;
 for(const p of g11.pulls)if(onPlat11(ld,p))return clamp(ld.x+((c.i%3)-1)*26+(Math.abs(c.x-ld.x)<16?24:0),p.x+14,p.x+p.w-14);
 if(C&&onPlat11(ld,C.A)&&C.k<.95)return C.B.x+C.B.w/2;
 return null;}
function shade11(c){for(let r=30;r<=420;r+=30)for(const sd of[-1,1]){const x=c.x+sd*r,g=groundBelow(x,c.y-60,500);if(g===null)continue;const y=g-R;
  if(!solidAt(x,y-4)&&safe11(x,y)){puff(c.x,c.y,8,'#ffffff');c.x=x;c.y=y-1;c.vx=c.vy=0;c.grounded=false;c.climb=null;c.hang=false;if(c.anchored)c.anchored=false;puff(x,y,8,'#ffffff');return true;}}
 return false;}
/* linterna de Don Ramiro: el compañero no se detiene donde el barrido lo alcanzaría (busca la sombra de los comederos,
   las cajas o el barril) y, si la luz lo toca, sale del cono por el lado más corto según hacia dónde barre */
function safe11(x,y){for(const lp of g11.lamps){const a0=lp.a;let bad=false;lp.noOff=true;for(let k=-3;k<=3&&!bad;k++){lp.a=Math.PI/2+lp.sweep*k/3;if(litBy11(lp,{x,y}))bad=true;}lp.a=a0;lp.noOff=false;if(bad)return false;}return true;}
function g11Hide(c,tx,b,fwd){const S=g11;if(!S.lamps.length)return tx;const lp=near11(c.x);if(S.shut>0||S.grace>0||Math.abs(c.x-lp.x)>800||c.y<lp.y)return tx;
 const a0=lp.a,aim=k=>{lp.tq=lp.t+k;lp.a=Math.PI/2+lp.sweep*Math.sin((lp.t+k)*Math.PI*2/lp.period);},H=1.5;
 const gy=x=>{const g=groundBelow(x,c.y-40,400);return g===null?c.y:g-R;};
 const safeH=(x,y)=>{let r=true;for(let k=0;k<=H&&r;k+=.15){aim(k);if(lit11({x,y}))r=false;}lp.a=a0;lp.tq=null;return r;};
 // ya lo alumbran: sale del cono por el lado más corto (si el cono barre hacia donde huye, lo cruza a contramano)
 if(c.lit11>0||lit11(c)){const vs=-Math.sign(Math.cos(lp.t*Math.PI*2/lp.period))||1,foot=lp.x+Math.cos(lp.a)/Math.sin(lp.a)*(c.y-lp.y);
  let d=Math.sign(c.x-foot)||1;if(d===vs)d=-d;b.goT=playTime+.6;return c.x+d*220;}
 const dir=Math.sign(tx-c.x);
 if(playTime<(b.goT||0))return tx; // ya decidió cruzar: no se frena a mitad de camino
 if(dir&&Math.abs(tx-c.x)>24){
  // ¿el tramo que va a recorrer (por el recorrido del nivel, con sus subidas) quedará iluminado en el próximo segundo y medio?
  const sb=b.sb=routeProj(c.x,c.y,b.sb);let bad=false;
  for(let k=0;k<=H&&!bad;k+=.15){aim(k);const d=SPEED*.6*k,q=dir===fwd?routeAt(sb+d):{x:c.x+dir*d,y:c.y+R};
   if((dir>0?q.x<=tx+40:q.x>=tx-40)&&lit11({x:q.x,y:q.y-R}))bad=true;}
  lp.a=a0;lp.tq=null;
  if(!bad){b.goT=playTime+H;return tx;}
  if(safeH(c.x,c.y)){b.w11=true;return c.x;} // espera en la sombra a que el barrido pase
  for(let r=20;r<=300;r+=20)for(const sd of[-dir,dir]){const x=c.x+sd*r,y=gy(x);if(!solidAt(x,y-4)&&safe11(x,y))return x;}
  return tx;}
 if(!safe11(tx,gy(tx)))for(let r=20;r<=300;r+=20)for(const sd of[-1,1]){const x=tx+sd*r,y=gy(x);if(!solidAt(x,y-4)&&safe11(x,y))return x;}
 return tx;}
/* ---------- dibujo del 1.1 ---------- */
// capas: '' / 'medio' = donde siempre · 'fondo' = detrás de todo (justo sobre la pared) · 'frente' = delante de las aves
const capaDe=c=>c==='fondo'||c==='sobre'||c==='frente'||c==='tope'?c:'';
/* capa de dibujo de CUALQUIER pieza (o.capa): el juego dibuja primero la pasada normal (CAPA='') y luego, en su
   momento, las pasadas «fondo», «sobre», «frente» y «tope»; cada bucle de dibujo solo pinta las piezas de la pasada
   en curso (enCapa). Lo que no es una pieza (paredes de fondo, oscuridad, avisos) solo se pinta en la normal. */
let CAPA='',FONDO_PASS=null;
const enCapa=o=>capaDe(o&&o.capa)===CAPA;
// decoración: [clave, x, y, ancho, espejo, capa, opacidad, brillo, alto, sólido] (brillo 1 = se suma como luz; alto 0 = proporcional;
// sólido 1 = bloque que choca entero, 2 = solo la superficie de arriba se pisa)
const decoH=d=>d[8]||d[3]*ar11(d[0]);
// la decoración vive en L.g11.deco (escenarios del granero) o en L.deco (los demás niveles, p. ej. 2.1 y 2.2)
const decoDe=Lv=>(Lv.g11?Lv.g11.deco:Lv.deco)||[];
const fps11=k=>(ESC11.anim[k]&&ESC11.anim[k].fps)||8;
function g11Deco(capa,t){for(const d of decoDe(L)){if(capaDe(d[5])!==capa)continue;const a=d[6]??1;if(a<=0)continue;const h=decoH(d);
 ctx.save();ctx.globalAlpha=a;if(d[7])ctx.globalCompositeOperation='lighter';
 if(!art11(d[0],d[1],d[2],d[3],h,d[4])){if(d[4]){ctx.translate(2*d[1]+d[3],0);ctx.scale(-1,1);}anim11(d[0],d[10]?0:t*fps11(d[0])+d[1]*.1,d[1],d[2],d[3],h);}ctx.restore();}}
// animales de ambiente: [clave, x centro, y base, ancho, capa, alto, choca, quieta, espejo, opacidad, brillo]
function g11Amb(capa,t){for(const d of L.g11.amb||[]){const k=d[0],x=d[1],y=d[2],w=d[3],quieta=d[7];if(capaDe(d[4])!==capa)continue;const a=d[9]??1;if(a<=0)continue;const h=d[5]||w*ar11(k);
 ctx.save();ctx.globalAlpha=a;if(d[10])ctx.globalCompositeOperation='lighter';if(d[8]){ctx.translate(2*x,0);ctx.scale(-1,1);}
 anim11(k,quieta?0:t*(k==='gallina_pico'?6:fps11(k))+x*.1,x-w/2,y-h,w,h);ctx.restore();}}
function g11Layer(capa,t){g11Amb(capa,t);g11Deco(capa,t);actDraw(capa,t);}
// niveles sin escenario del granero: su decoración y sus personajes del editor, por capas
function extLayer(capa,t){if(L.g11)return;g11Deco(capa,t);actDraw(capa,t);}
// silueta de Don Ramiro asomado a una ventana (sombrero, cabeza y hombros), recortada al vidrio
function ramiro11(V,a){const x=V.x+V.w*.16,y=V.y+V.h*.14,w=V.w*.68,h=V.h*.72;ctx.save();ctx.beginPath();ctx.rect(x,y,w,h);ctx.clip();ctx.globalAlpha=a;ctx.fillStyle='#04060c';
 const cx=x+w/2,b=y+h+4;ctx.beginPath();ctx.ellipse(cx,b-h*.56,w*.13,h*.15,0,0,7);ctx.fill();
 ctx.fillRect(cx-w*.22,b-h*.72,w*.44,h*.06);ctx.fillRect(cx-w*.12,b-h*.86,w*.24,h*.16);
 ctx.beginPath();ctx.moveTo(cx-w*.32,b);ctx.quadraticCurveTo(cx-w*.3,b-h*.38,cx,b-h*.42);ctx.quadraticCurveTo(cx+w*.3,b-h*.38,cx+w*.32,b);ctx.closePath();ctx.fill();ctx.restore();}
function g11Back(x0,x1,y0,y1,t){
 // capas de fondo (L.g11.fondo, editables): imagen repetida en horizontal con paralaje par (0 = pegada al mundo)
 const G=L.g11,S=g11;if(!CAPA){ctx.save();
 for(const f of G.fondo||[]){const A=f.anim?ANI11[f.anim]:null,im=A?A.im:IMG11[f.img];if(!ok(im)||f.oculto)continue;const par=f.par||0,px=cam.x*par,h=f.h,w=f.w||(A?h*A.fw/A.fh:h/ar11(f.img)),ox=f.x0??f.x??0;
  const fi=A?Math.floor(t*(f.fps||5))%A.n:0,dr=x=>A?ctx.drawImage(A.im,fi*A.fw,0,A.fw,A.fh,x+px,f.y,w,h):ctx.drawImage(im,x+px,f.y,w,h);
  ctx.globalAlpha=f.alfa??1;if(f.una){if(ox+px<x1&&ox+px+w>x0)dr(ox);continue;}
  for(let x=ox+Math.floor((x0-px-ox)/w)*w;x<x1-px+w;x+=w)if(f.x0==null||x>=f.x0-1)dr(x);}
 ctx.globalAlpha=1;if(G.oscuro>0){ctx.fillStyle='rgba(16,9,4,'+G.oscuro+')';ctx.fillRect(x0-50,-1100,x1-x0+100,1100);}ctx.restore();
 g11Layer('fondo',t);if(FONDO_PASS){const f=FONDO_PASS;FONDO_PASS=null;f();}}
 // telarañas (animadas) en los rincones altos: [x, y, ancho, espejo]
 for(const [x,y,w,f,cw] of G.webs||[]){if(capaDe(cw)!==CAPA)continue;ctx.save();if(f){ctx.translate(x+w,0);ctx.scale(-1,1);ctx.translate(-x,0);}anim11('telarana_a',t*6+x,x,y,w,w*ar11('telarana_a'));ctx.restore();}
 // faroles de techo y lámparas de pared (tiras animadas): [x, y, 't'|'p', radio de luz, ancho]; bajo los faroles, polvo en la luz
 for(const o of G.lamps){const [x,y,k]=o;if(x<x0-160||x>x1+160||capaDe(o[5])!==CAPA)continue;
  if(k==='t'){ctx.strokeStyle='#2a1a10';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x,-1000);ctx.lineTo(x,y);ctx.stroke();const w=o[4]||64;anim11('lampara_techo',t*6+x,x-w/2,y,w,w*ar11('lampara_techo'))||anim11('farol',t*5+x,x-26,y,52,52*ar11('farol'));
   if(o[3]!==0){ctx.save();ctx.globalCompositeOperation='lighter';ctx.globalAlpha=.22;const pw=150;anim11('polvo',t*5+x*.3,x-pw/2,y+w*.6,pw,pw*ar11('polvo'));ctx.restore();}}
  else{const w=o[4]||40;anim11('lampara_pared',t*4+x,x-w/2,y,w,w*ar11('lampara_pared'));}}
 const Dr=S&&S.door;
 // jaula (zona A): malla detrás de las aves, marco y la puerta derecha que gira hacia afuera sobre su bisagra al
 // desactivar el pestillo (se ve de canto mientras gira y queda abierta)
 const J=G.cage||{x:-9e4,y:-9e4,w:40,h:40}; // el 1.2 no tiene jaula
 if(enCapa(J)){art11('jaula_malla',J.x+10,J.y+10,J.w-20,J.h-14);art11('jaula_marco',J.x,J.y,J.w,J.h);
 {const o=Dr?Dr.open:0,th=o*1.95,sxk=Math.cos(th),dh=J.h-6,dw=Math.min(118,dh*ar11('jaula_puerta')**-1),hx=J.x+J.w;
  ctx.save();ctx.translate(hx,J.y+3);ctx.scale(sxk,1);if(sxk<0)ctx.globalAlpha=.85;art11('jaula_puerta',-dw,0,dw,dh);ctx.restore();}}
 // pestillo eléctrico (tira «pestillo_electrico_desactivacion»): chispea mientras está activo (cuadros 0-1) y al
 // desactivarlo se apaga el foco y se corre el cerrojo (2-5)
 {const f=S&&S.latch||L.fragile.find(q=>q.art==='latch');if(f&&enCapa(f)){const on=!f.broken,w=64,h=w*ar11('pestillo_off'),jx=on&&f.shake>0?(Math.random()-.5)*4:0;
  const fr=on?Math.floor(t*6)%2:2+Math.min(3,Math.floor((S?S.cageT:9)*8));
  anim11('pestillo_off',fr,f.x+f.w/2-w/2+jx,f.y,w,h)||anim11('caja_electrica_a',on?t*6:0,f.x+f.w/2-24+jx,f.y,48,48*ar11('caja_electrica_a'))||art11('caja_electrica',f.x-4,f.y,48,40);
  if(on&&f.hitT>0){ctx.globalAlpha=f.hitT/.45*.5;ell(f.x+f.w/2,f.y+h/2,30,30,0,'#fff3a0',0);ctx.globalAlpha=1;}
  if(on&&inGame())hudText(f.hitT>0?'¡Otro golpe, ya!':N===1?'¡Golpéalo!':'¡2 a la vez!',f.x+f.w/2,f.y-14,13,f.hitT>0?'#ffe08a':'#ffcf3f','center');}}
 // gallinas y pollitos de ambiente (animados)
 if(!CAPA)g11Amb('',t);
 // ventanas de Don Ramiro con lluvia y nubes (bucle): su silueta en la que alumbra (y medio segundo antes en la siguiente)
 (G.wins||[]).forEach((V,i)=>{if(!enCapa(V))return;anim11('ventana_lluvia',t*8+i*3,V.x,V.y,V.w,V.h)||art11('ventana',V.x,V.y,V.w,V.h);
  const lp=S&&S.lamps[i];if(lp&&!(S.shut>0)){const on=!lampOff11(lp,lp.t),nx=S.lamps.length>1&&lampOff11(lp,lp.t)&&!lampOff11(lp,lp.t+.6);
   if(on||nx)ramiro11(V,on?.95:.45);}
  if(S&&S.shut>0){const ck=i%2&&ESC11.anim.contraventana2?'contraventana2':'contraventana';anim11(ck,Math.min(5,(8-S.shut)*10),V.x-8,V.y-6,V.w+16,V.h+12);}});
 // perchas colgantes: cuerdas hasta la viga/techo e indicador de anclaje (verde si hay un ave alpinista cerca)
 for(const q of G.perches||[]){if(!enCapa(q))continue;ctx.strokeStyle='#8a6a3a';ctx.lineWidth=3;rope11(q.x+8,q.top,q.x+8,q.y,5);rope11(q.x+q.w-8,q.top,q.x+q.w-8,q.y,5);
  const ax=q.x+q.w/2,near=chickens.some(c=>!c.dead&&(c.def.anchorPlus||c.def.name==='Cumbre'||/alpin/i.test(c.def.role||''))&&Math.hypot(c.x-ax,c.y-q.y)<220);
  const w=30;anim11('anclaje_luz',t*6,ax-w/2,q.y-w*ar11('anclaje_luz')-2,w,w*ar11('anclaje_luz'));
  if(near){ctx.save();ctx.globalCompositeOperation='lighter';ctx.globalAlpha=.35+.15*Math.sin(t*6);ell(ax,q.y-14,20,14,0,'#5cff7a',0);ctx.restore();}}
 // palanca de las contraventanas (tira animada: baja al jalarla y vuelve al abrirse)
 if(G.lever&&enCapa(G.lever)){const lv=G.lever,fr=S&&S.shut>0?fr11('palanca_a',S.leverT/.3):0,w=46;anim11('palanca_a',fr,lv.x-w/2,lv.y-w*ar11('palanca_a')*.75,w,w*ar11('palanca_a'))||art11('palanca',lv.x-14,lv.y-24,28,30);}
 // palanca de salida: baja al jalarla y vuelve sola cuando se acaban los 5 s
 if(G.exitLever&&enCapa(G.exitLever)){const lv=G.exitLever,on=S&&S.exitT>0,fr=on?fr11('palanca_a',(EXIT_OPEN-S.exitT)/.3):0,w=46;
  anim11('palanca_a',fr,lv.x-w/2,lv.y-w*ar11('palanca_a')*.75,w,w*ar11('palanca_a'))||art11('palanca',lv.x-14,lv.y-24,28,30);
  if(!on&&S&&!S.exitSeq){ctx.globalAlpha=.55+.35*Math.sin(t*5);hudText('Palanca',lv.x,lv.y-58,13,'#ffd24a','center');ctx.globalAlpha=1;}}
 // huecos con heno abajo (caer en el grande, lejos del montacargas, devuelve al último nido)
 for(const Q of G.pits||[]){if(!enCapa(Q))continue;ctx.fillStyle='#120a05';ctx.fillRect(Q.x,0,Q.w,700);const y=Q.y??40;tile11('monticulo',Q.x,y-30,Q.w,Q.w<300?90:130);}
 // charcos (zonas mojadas): la gota cae y salpica
 for(const m of L.wet||[]){if(!enCapa(m))continue;const w=m.x1-m.x+16,h=w*ar11('charco');art11('charco',m.x-8,-h*.45,w,h);
  const k=(t*.8+m.x*.01)%1;if(k<.35){ctx.save();ctx.globalAlpha=.6*(1-k/.35);ctx.strokeStyle='#bfe3ff';ctx.lineWidth=1.5;ctx.beginPath();ctx.ellipse(m.x+w*.45,-2,6+k*60,2+k*10,0,0,7);ctx.stroke();ctx.restore();}}
 // decoración
 if(!CAPA){g11Deco('',t);actDraw('',t);}
 // poleas: travesaños de madera de donde cuelgan, rueda con la tira «polea_giro» (gira según lo que corre la cuerda)
 // y cuerdas que bajan desde la rueda hasta cada plataforma: nada queda flotando
 if(S){const C=S.cw,W=44,Hh=W*ar11('polea');
  const bar=b=>{if(!tile11('viga',b[0],b[2]-13,b[1]-b[0],26)){ctx.fillStyle='#5a3a1e';ctx.fillRect(b[0],b[2]-13,b[1]-b[0],26);}};
  const wheel=(x,y,sp)=>{if(!anim11('polea',sp*2.2,x-W/2,y-Hh*.36,W,Hh)){ctx.save();ctx.translate(x,y);ctx.rotate(sp);art11('rueda',-18,-18,36,36);ctx.restore();}};
  const rope=(ax,ay,bx,by)=>rope11(bx,by,ax,ay,5); // de la polea hacia abajo
  const yEnd=y=>y-Hh*.36+Hh*.97;
  for(const p of G.pulls)if(p.bar&&enCapa(p))bar(p.bar);if(G.cw&&G.cw.bar&&enCapa(G.cw.A))bar(G.cw.bar);
  ctx.strokeStyle='#a07a40';ctx.lineWidth=3;
  // plataforma a tirones: tira «plataforma_elevadora» (travesaño con polea, cuerdas y tablón), estirada hasta donde está
  for(const p of S.pulls){if(!enCapa(p))continue;const cx=p.x+p.w/2;p.art11=slice11('plat_elevadora',0,p.x-8,p.top-10,p.y,p.w+16,.17,.77,.865);
   if(!p.art11){rope(p.x+10,p.y,cx-W*.4,yEnd(p.top));rope(p.x+p.w-10,p.y,cx+W*.4,yEnd(p.top));wheel(cx,p.top,p.spin);}}
  // contrapeso: A y B cuelgan de sus poleas; entre las dos, la tira «polea_contrapeso» sube o baja la pesa según el lado que gana
  if(C&&enCapa(G.cw.A)){for(const o of[C.A,C.B]){const cx=o.x+o.w/2;rope(cx-W*.4,o.y,cx-W*.4,yEnd(G.cw.top));rope(cx+W*.4,o.y,cx+W*.4,yEnd(G.cw.top));wheel(cx,G.cw.top,o===C.A?C.spin:-C.spin);}
   const mx=(C.A.x+C.A.w+C.B.x)/2,pw=62;anim11('polea_cw',Math.round(C.k*3),mx-pw/2,G.cw.top-14,pw,pw*ar11('polea_cw'));}
  // plataformas móviles: el montacargas cuelga de su polea; el carro corre por un riel bajo la viga
  for(const m of movers){if(!enCapa(m))continue;const cx=m.x+m.w/2,wy=m.top??G.elevTop??-634;
   // montacargas (sube y baja): tira «montacargas_automatico» con su polea, cuerdas y canasta
   if(!m.ax&&(m.art11=slice11('montacargas_a',0,m.x-8,wy-12,m.y,m.w+16,.23,.75,.9)))continue;
   if(m.ax){ctx.save();ctx.strokeStyle='#3a2a1c';ctx.lineWidth=8;rope(m.bx-16,wy,m.bx+m.ax+m.w+16,wy);ctx.strokeStyle='#8a8f96';ctx.lineWidth=3;rope(m.bx-16,wy-2,m.bx+m.ax+m.w+16,wy-2);ctx.restore();ctx.strokeStyle='#a07a40';ctx.lineWidth=3;}
   rope(m.x+10,m.y,cx-W*.4,yEnd(wy));rope(m.x+m.w-10,m.y,cx+W*.4,yEnd(wy));wheel(cx,wy,(m.ax?m.x:m.y)*.045);}
  // pacas de los ganchos: cuelgan de su polea
  // ganchos de heno: tira «gancho_heno_descenso» (travesaño, polea, cuerda y garra); la garra sujeta la paca
  for(const h of S.hooks){if(!enCapa(h))continue;const cx=h.x+h.w/2,ty=h.top??-392,gw=78,hit=h.st==='down'&&h.t<.35;
   h.art11=hit?slice11('gancho_baja',3,cx-gw/2,ty-14,h.y+10,gw,.18,.71,.96):slice11('gancho_baja',2,cx-gw/2,ty-14,h.y+10,gw,.18,.5,.77);
   if(!h.art11){rope(cx,h.y-36,cx,yEnd(ty)-4);wheel(cx,ty,h.y*.05);}}}
}
// plataformas con arte del pack (p.art); 'none' = colisión invisible (la dibuja otra pieza)
function g11Plat(p){const{x,y,w,h,art}=p;
 if(art==='none')return true;
 if(art==='piso'){ctx.fillStyle='#2a1a0e';ctx.fillRect(x,y,w,h);return tile11('piso',x,y-6,w,70);}
 if(art==='viga')return tile11('viga',x,y-6,w,Math.max(26,h+14));
 // viga del portón (1.2): la pieza entera con sus escuadras, con su proporción
 if(art==='viga_porton')return art11(art,x-8,y-10,w+16,(w+16)*ar11(art));
 // tablas de la repisa y del puente: plataformas pequeñas del pack, una junto a otra
 if(art==='tablas')return tile11('plataforma_pequena',x,y-6,w,Math.max(30,h+20));
 if(art.startsWith('ponederos')){const n=+art.slice(9),bw=w/n;let okk=false;for(let i=0;i<n;i++)okk=art11('ponedero',x+i*bw,y,bw,h)||okk;return okk;}
 if(art==='paca_col'){const n=Math.max(1,Math.round(h/56)),bh=h/n;let okk=false;for(let i=0;i<n;i++)okk=art11('paca',x-4,y+i*bh,w+8,bh+4)||okk;return okk;}
 if(art==='percha'){art11('anclaje',x-10,y-6,20,20);return art11('percha',x,y-4,w,h+10);}
 if(art==='pasarela13'){const k=w<220?'pasarela13_corta':'pasarela13';return art11(k,x-4,y-8,w+8,clamp((w+8)*ar11(k),24,64));}
 if(art==='estante13'){art11('estante13_mensula',x+4,y+8,22,22);art11('estante13_mensula',x+w-26,y+8,22,22,true);return art11('estante13_tabla',x-4,y-5,w+8,Math.max(18,h+8));}
 if(art==='saco13'||art==='saco13_parche'){return art11(art,x-6,y-16,w+12,h+18);}
 if(art==='barriles13'){const n=Math.max(1,Math.round(h/56)),bh=h/n;let okk=false;for(let i=0;i<n;i++)okk=art11('barril13_pie',x-2,y+i*bh-2,w+4,bh+4)||okk;return okk;}
 if(art==='cajas13'){const n=Math.max(1,Math.round(h/w)),bh=h/n,ks=['caja13_a','caja13_c','caja13_b','caja13_d'];let okk=false;for(let i=0;i<n;i++)okk=art11(ks[(i+Math.round(x/64))%4],x-2,y+i*bh-2,w+4,bh+4)||okk;return okk;}
 // vigas del 1.4: la viga modular (con sus ménsulas) repetida a lo largo; cornisa angosta; piso de tablas del altillo
 if(art==='viga14')return tile11('viga_modular14',x,y-6,w,Math.max(40,h+34));
 if(art==='cornisa14')return tile11('cornisa14',x,y-6,w,Math.max(34,h+26));
 // vigas del 1.5: la larga se repite a lo largo; la corta (travesaños) se estira entera
 if(art==='viga15')return tile11('viga_larga15',x,y-8,w,Math.max(36,h+22));
 if(art==='viga15c')return art11('viga_corta15',x-6,y-8,w+12,Math.max(34,h+20));
 if(art==='caja15'||art==='caja_chica15')return art11(art,x-3,y-4,w+6,h+6);
 if(art==='altillo14')return tile11('plataforma_larga14',x,y-6,w,Math.max(30,h+22));
 if(art==='estante')return art11('repisa',x-6,y-6,w+12,Math.min(70,(w+12)*ar11('repisa')));
 if(art==='sacos'){const sw=w*.5;art11('saco_grano',x,y+h*.38,sw,h*.62);art11('saco_grano',x+w-sw,y+h*.38,sw,h*.62);return art11('saco_grano',x+w*.25,y-4,sw,h*.5);}
 if(art11(art,x,y,w,h)||anim11(art,clock*8+x*.1,x,y,w,h))return true;
 // clave que ya no existe en el pack (p. ej. de un borrador viejo): se dibuja con piezas del pack, nunca con la caja genérica
 if(p.t==='crate')return art11('caja',x,y,w,h);if(p.t==='hay')return art11('paca',x,y,w,h);return tile11('plataforma',x,y-6,w,Math.max(28,h+16));}
function g11Front(t){if(!g11)return;const S=g11;
 // tablón flojo: se dobla mientras tiembla
 for(const o of S.loose){if(o.st==='gone'||!enCapa(o))continue;const j=o.st==='shake'?(Math.random()-.5)*4:0;
  // tira «tablon_flexion»: se dobla mientras tiembla y cae
  if(o.art){const tw=o.w+16,th=Math.min(70,tw*ar11(o.art));if(anim11(o.art,o.st==='shake'?Math.min(4,o.t/(o.delay||1)*4):o.st==='fall'?5:0,o.x-8+j,o.y-8,tw,th))continue;if(!ANI11[o.art]&&art11(o.art,o.x-8+j,o.y-6,tw,Math.min(30,th)))continue;}
  const tw=o.w+14,th=Math.min(60,tw*ar11('tablon'));anim11('tablon',o.st==='shake'?Math.min(5,o.t/(o.delay||1)*5):o.st==='fall'?5:0,o.x-7+j,o.y-10,tw,th)||art11('tablon',o.x-6+j,o.y-8,o.w+12,o.h+16);}
 // ayuda sobre la plataforma a tirones mientras alguien está encima abajo
 for(const p of S.pulls){if(!enCapa(p))continue;const r=on11(p);if(r.length&&p.y>p.y1+20&&!r.every(c=>c.anchored&&c.pullHeld))hudText(window.RR_MOBILE?'Todos: Anclar + mantener Saltar':'Todos: S (anclarse) + mantener W (jalar)',p.x+p.w/2,p.y-70,14,'#ffe08a','center');}
 // plataformas de polea
 for(const o of S.pulls)if(!o.art11&&enCapa(o))art11('plataforma_polea',o.x-4,o.y-4,o.w+8,26);
 if(S.cw&&enCapa(L.g11.cw.A)){for(const o of[S.cw.A,S.cw.B])art11('plataforma_polea',o.x-4,o.y-4,o.w+8,26);art11('contrapeso',S.cw.B.x+S.cw.B.w/2-14,S.cw.B.y+18,28,32);}
 // balancín: tablón inclinado sobre su apoyo triangular
 for(const s of S.seesaws){if(!enCapa(s))continue;const cx=s.x+s.w/2;if(!part11('balancin',.4,.5,.22,.5,cx-24,s.y+2,48,42))poly([[cx-22,s.y+40],[cx+22,s.y+40],[cx,s.y+6]],'#5a3a1e',0);ctx.save();ctx.translate(cx,s.y+6);ctx.rotate(s.k*.13);
  if(!art11('tablon',-s.w/2-6,-14,s.w+12,26)){ctx.fillStyle='#8a5a2e';ctx.fillRect(-s.w/2,-8,s.w,14);}ctx.restore();}
 // clueca en su nido y huevos rodando
 for(const h of S.hens){if(!enCapa(h))continue;art11('nido',h.x-40,h.y-34,80,46);const gw=54,j=h.warn?Math.sin(t*40)*2:0;art11('gallina',h.x-gw/2+j,h.y-30-gw*ar11('gallina')+12,gw,gw*ar11('gallina'),true);}
 if(!CAPA)for(const e of S.eggs){ctx.save();ctx.translate(e.x,e.y);ctx.rotate(e.rot);ell(0,0,9,11,0,'#fff3d6',1.5);ctx.restore();}
 // sacos colgantes
 // (uno sí y otro no con la variante «saco_oscilante_variante», que trae su propia cuerda)
 S.sacks.forEach((s,i)=>{if(!enCapa(s))return;if(!(i%2)&&ANI11.saco2&&ok(ANI11.saco2.im)){const d=Math.max(0,s.len-.78*150),ax=s.px+d*Math.sin(s.th),ay=s.py+d*Math.cos(s.th); // saco de ~150 de alto; el resto de la cuerda, a mano
   rope11(s.px,s.py,ax,ay,6);pivot11('saco2',s.th,ax,ay,s.len-d);return;}const sx=s.px+s.len*Math.sin(s.th),sy=s.py+s.len*Math.cos(s.th);rope11(s.px,s.py,sx-20*Math.sin(s.th),sy-20*Math.cos(s.th),6);
  const sw=64,sh=sw*ar11('saco');ctx.save();ctx.translate(sx,sy);ctx.rotate(-s.th);anim11('saco',2,-sw/2,32-sh,sw,sh);ctx.restore();});
 // pacas de los ganchos con su sombra creciente; tiemblan en el aviso y se aplastan al golpear el piso
 for(const h of S.hooks){if(!enCapa(h))continue;const k=clamp((h.y-h.y0)/(h.y1-h.y0),0,1),j=h.st==='warn'?(Math.random()-.5)*5:0;ctx.globalAlpha=.25+.55*k+(h.st==='warn'?.2:0);art11('sombra_paca',h.x-10-12*(1-k),-14,h.w+20+24*(1-k),16);ctx.globalAlpha=1;
  if(!h.art11)art11('gancho_heno',h.x+h.w/2-9+j,h.y-40,18,44);
  // al golpear el piso la paca se aplasta un instante
  const sq=h.hitT<.25?1-.18*Math.sin(h.hitT/.25*Math.PI):1;art11('paca_gancho',h.x-6+j,h.y-4+(h.h+8)*(1-sq),h.w+12,(h.h+8)*sq);}
 // rastrillo
 if(S.rake&&enCapa(L.g11.rake)){const r=S.rake;anim11('rastrillo',r.t<.6?r.t*10:0,r.x-6,-40,r.w+12,(r.w+12)*ar11('rastrillo')*.7);}
 // caja frágil rompiéndose (tira «caja_fragil_rotura»): se raja, estalla y deja el huevo dorado en su paja.
 // Mientras nadie lo toma queda el último cuadro (con el huevo); tomado, solo las astillas
 const hv=S.items.find(o=>o.kind==='huevo');
 if(S.egg&&S.egg.broken&&enCapa(S.egg)){const f=S.egg,w=f.w*1.5,h=w*ar11('caja_rompe'),x=f.x+f.w/2-w/2,y=f.y+f.h-h+4;S.eggAnim=!(hv&&hv.got)&&anim11('caja_rompe',fr11('caja_rompe',S.eggT/.6),x,y,w,h);
  if(hv&&hv.got)art11('astillas',f.x-6,f.y+f.h-24,f.w+12,26);}
 // trampilla de salida (la abre la palanca de salida 5 s; sin palanca, el nido 5)
 if(!escena12()&&!escena13()&&!escena14()&&enCapa(L.goal)){const g=L.goal,w=130,h=Math.min(90,w*ar11('trampilla'));anim11('trampilla',fr11('trampilla',S.trap),g.x-w/2,-h*.62,w,h);
  if(S.exitT>0&&!S.exitSeq&&L.g11.exitLever){const n=Math.ceil(S.exitT),bl=S.exitT<1.5&&Math.sin(t*20)<0;if(!bl)hudText(n+' s',g.x,-118,24,S.exitT<1.5?'#ff7a5a':'#ffd24a','center');}
  if(S.trap>=1){ctx.save();ctx.globalCompositeOperation='lighter';ctx.globalAlpha=.25+.1*Math.sin(t*4);ell(g.x,-6,48,14,0,'#ffd88a',0);ctx.restore();}}
 // objetos dorados con polvo brillante
 for(const o of S.items){if(!enCapa(o)||o.got||(o.kind==='huevo'&&!(S.egg&&S.egg.broken)))continue;const b=Math.sin(t*3+o.x)*3;
  ctx.globalAlpha=.7;anim11('polvo',t*8,o.x-30,o.y-34+b,60,60);ctx.globalAlpha=1;
  if(o.kind==='huevo'){if(!S.eggAnim)art11('huevo_dorado',o.x-14,o.y-18+b,28,36);}else art11('pluma_dorada',o.x-15,o.y-15+b,30,29);}
 // Shyru (gato de la viga): con sus animaciones si ya bajaron; si no, el gato negro del pack del escenario
 if(S.cat&&enCapa(S.cat)){const z=S.cat,sq=z.st==='crouch'?.75:1,w=72,h=42*sq;ctx.save();ctx.translate(z.x,z.y);
  const idle=(z.st==='walk'&&z.lie)||z.st==='rest',SA=CHASERS.felino&&chaserAnim(CHASERS.felino);let drawn=false;
  if(z.st==='pounce'&&!(SA&&animOk(SA.a,'jump')))ctx.rotate(z.face*.35);
  if(SA){const A=SA.a,ok=k=>animOk(A,k),fin=state==='caught'?'celebrate':state==='win'?'lose':null;let a=A.run,f=0;
   if(fin&&ok(fin)){if(z.finT==null)z.finT=t;a=A[fin];f=animF(a,t-z.finT,fin==='lose');}
   else if(z.st==='intro'&&ok('intro')){a=A.intro;f=animF(a,z.t,true);}
   else if(z.st==='crouch'&&ok('windup')&&z.t<.4){a=A.windup;f=Math.min(a.n-1,Math.floor(z.t/.4*a.n));} // se sienta y avisa «¡!»
   else if(z.st==='crouch'&&ok('crouch')){a=A.crouch;f=Math.min(a.n-1,Math.floor((z.t-.4)/.4*a.n));} // y se agazapa
   else if(z.st==='crouch'&&ok('windup')){a=A.windup;f=Math.min(a.n-1,Math.floor(z.t/.8*a.n));}
   else if(z.st==='pounce'&&ok('jump')){a=A.jump;f=Math.min(a.n-1,1+Math.floor(Math.min(1,z.t/.6)*(a.n-1)));} // impulso, vuelo y caída
   else if(z.st==='pounce')f=2;
   else if(z.st==='stun'&&ok('stunned')){a=A.stunned;f=animF(a,z.t);}
   else if(z.st==='rest'&&z.hit&&ok('catch')){a=A.catch;f=animF(a,z.t,true);} // el zarpazo
   else if(z.st==='rest'&&ok('crouch')&&z.t<.35){a=A.crouch;f=a.n-1;} // aterriza agazapado y luego se sienta
   else if(z.st==='back'&&z.climbing&&ok('climb')){a=A.climb;f=animF(a,z.t);}
   else if(z.st==='back')f=Math.floor(z.t*12)%a.n;
   else if(idle&&ok('idle')){a=A.idle;f=animF(a,t);}
   else if(z.st==='walk'&&ok('walk')){a=A.walk;f=Math.floor(t*8)%a.n;}
   if(!fin)z.finT=null;
   const u=40/SA.ref,W=a.fw*u,H=a.fh*u;ctx.save();ctx.scale((z.face||1)*(a.dir||1),1);ctx.drawImage(a.img,f*a.fw,0,a.fw,a.fh,-a.cx*W,-a.fy*H,W,H);ctx.restore();drawn=true;}
  if(!drawn&&idle){const iw=86,ih=iw*ar11('gato_idle');if(z.face<0)ctx.scale(-1,1);drawn=anim11('gato_idle',t*6,-iw/2,-ih+4,iw,ih);if(z.face<0)ctx.scale(-1,1);}
  if(!drawn&&!art11('gato',-w/2,-h,w,h,z.face<0))ell(0,-16,30,14,0,'#1a1a1a',2);ctx.restore();
  if(z.st==='crouch'&&!SA){hudText('!',z.x,z.y-56,22,'#ffcf3f','center');}}
 // Fara durmiendo
 if(!CAPA)for(const f of fauna)if(f.state==='sleep')hudText('z z',f.x+30,f.y-(f.top?52:10)+Math.sin(t*2)*4,15,'#cfe3ff','center');
 // linterna: aviso sobre el ave iluminada
 if(!CAPA)for(const c of chickens)if(c.lit11>0&&!c.dead)hudText('!',c.x,c.y-56,26,'#ff6b4a','center');
}
/* salida del 1.1: al llegar una a la trampilla abierta, toda la bandada viva baja por ella una tras otra
   (se acercan al hueco, se hunden y se desvanecen); el perseguidor y el tiempo se detienen. Al terminar, victoria.
   En el 1.2 la salida es la puerta del almacén: caminan hasta ella una tras otra y se pierden en la oscuridad de adentro. */
const EXIT_OPEN=5;
/* llegada al 1.2: antes del recorrido, la bandada baja del 1.1 por la trampilla del techo, una tras otra (cae, rebota al
   aterrizar en la repisa y camina a su lugar de salida). Enter, Espacio o un toque la saltan. No se usa online. */
let entry12=null;
function entry12Start(net){entry12=null;if(net||netRole()||(ED&&ED.testing)||!L.cps[0])return false;
 if(escena13()&&L.g13.entrada){const ex=L.g13.entrada.x,list=chickens.map((c,i)=>({c,tx:c.x,ty:c.y,sx:ex-i*46,d:.4+i*.3,walk:1}));
  for(const e of list){e.c.x=e.sx;e.c.entryY=-1e4;e.c.entryX=ex+20;e.c.st='idle';}
  entry12={t:0,open:0,top:-1e4,list,walk:1,end:list.length?list[list.length-1].d+1.6:1};return true;}
 if(!g12||!escena12()||!(L.g12.slides||[]).length)return false;
 const sp=L.cps[0],top=-930,list=chickens.map((c,i)=>({c,tx:c.x,ty:c.y,sx:sp.x+(i%2?10:-10),d:.7+i*.42}));
 for(const e of list){e.c.x=e.sx;e.c.y=top-60;e.c.entryY=top;e.c.st='air';}
 entry12={t:0,open:0,top,list,end:list.length?list[list.length-1].d+1.5:1};return true;}
function entry12Frame(dt){const Q=entry12;Q.t+=dt;Q.open=clamp(Q.t/.5,0,1)*(Q.t>Q.end-.4?clamp((Q.end-Q.t)/.4,0,1):1);let done=true;
 for(const e of Q.list){const c=e.c,u=Q.t-e.d;if(u<0){done=false;continue;}
  if(e.walk){const wk=Math.max(.6,Math.abs(e.tx-e.sx)/190),k=Math.min(1,u/wk);c.x=e.sx+(e.tx-e.sx)*k;c.y=e.ty;c.face=1;c.st=k<1?'run':'idle';if(k<1){c.anim+=dt;done=false;if(Math.random()<dt*6)puff(c.x-8,c.y+R,1,'#c9a97a');}continue;}
  const fall=.5,walk=Math.max(.35,Math.abs(e.tx-e.sx)/170);
  if(u<fall){const k=u/fall;c.x=e.sx;c.y=Q.top-60+(e.ty-(Q.top-60))*k*k;c.st='air';c.vy=900*k;done=false;}
  else if(u<fall+.18){if(!e.landed){e.landed=true;puff(c.x,e.ty+R,5,'#e2c46a');}c.x=e.sx;c.y=e.ty-Math.sin((u-fall)/.18*Math.PI)*8;c.st='idle';c.vy=0;done=false;}
  else if(u<fall+.18+walk){const k=(u-fall-.18)/walk;c.x=e.sx+(e.tx-e.sx)*k*k*(3-2*k);c.y=e.ty;c.face=e.tx>=e.sx?1:-1;c.st='run';c.anim+=dt;done=false;}
  else{c.x=e.tx;c.y=e.ty;c.st='idle';c.face=1;}
  if(c.y>Q.top+40)c.entryY=undefined;}
 for(const p of parts){p.life+=dt;p.x+=(p.vx||0)*dt;p.y+=(p.vy||0)*dt;}for(let i=parts.length-1;i>=0;i--)if(parts[i].life>parts[i].max)parts.splice(i,1);
 if(Q.skip||(done&&Q.t>=Q.end))entry12End();}
function entry12End(){const Q=entry12;if(!Q)return;for(const e of Q.list){const c=e.c;c.x=e.tx;c.y=e.ty;c.vx=c.vy=0;c.st='idle';c.face=1;c.entryY=undefined;c.entryX=undefined;}
 entry12=null;for(const k in pressed)delete pressed[k];acc=0;startTour();if(banner)banner.t=Math.min(banner.t,-2.2);}
function exitStart11(){const S=g11;if(S.exitSeq)return;const gx=L.goal.x,live=chickens.filter(c=>!c.dead);
 live.sort((a,b)=>Math.abs(a.x-gx)-Math.abs(b.x-gx));
 const door=(escena12()||escena14())&&!escena15(),sube=escena13()||escena15();S.exitSeq={t:0,door,sube,list:live.map((c,i)=>({c,x0:c.x,y0:c.y,d:i*(door?.32:.28),side:i%2?12:-12}))};S.exitT=Math.max(S.exitT,1);
 for(const c of live){c.anchored=false;c.grab=null;c.climb=false;c.vx=c.vy=0;c.exitA=1;}
 pop(gx,L.goal.y-110,escena15()?'¡Por el tragaluz!':escena14()?'¡Hacia el tragaluz!':door?'¡Al almacén!':sube?'¡Arriba, por la escotilla!':'¡Por la trampilla!','#9cff8a');}
function exitSeq11(dt){const Q=g11.exitSeq,gx=L.goal.x,gy=L.goal.y;Q.t+=dt;let done=true;
 for(const e of Q.list){const c=e.c,u=clamp((Q.t-e.d)/(Q.door?1.4:1.15),0,1);if(u<1)done=false;
  if(Q.sube){const a=clamp(u/.4,0,1),ea=a*a*(3-2*a),b=clamp((u-.35)/.65,0,1);c.x=e.x0+(gx+e.side*.4-e.x0)*ea;c.y=e.y0+(gy-R-e.y0)*ea-b*b*(g15?260:150);
   c.face=gx>=e.x0?1:-1;c.st=u<.35?'run':'climb';c.anim+=dt;c.exitA=1-clamp((b-.45)/.55,0,1);c.vx=c.vy=0;continue;}
  if(Q.door){const a=clamp(u/.62,0,1),ea=a*a*(3-2*a);c.x=e.x0+(gx+e.side*.5-e.x0)*ea;c.y=e.y0+(gy-R-e.y0)*ea;
   c.face=gx>=e.x0?1:-1;c.st='run';c.anim+=dt;c.exitA=1-clamp((u-.5)/.45,0,1);c.vx=c.vy=0;continue;}
  const a=clamp(u/.45,0,1),ea=a*a*(3-2*a),b=clamp((u-.4)/.6,0,1),eb=b*b;
  c.x=e.x0+(gx+e.side-e.x0)*ea;const yy=e.y0+(gy-R-e.y0)*ea;c.y=yy+eb*(R*2+46);
  c.face=gx>=e.x0?1:-1;c.st=u<.42?'run':'air';c.anim+=dt*(u<.42?1:0);c.exitA=1-clamp((b-.35)/.65,0,1);c.vx=c.vy=0;}
 for(const p of pops)p.t+=dt;for(let i=pops.length-1;i>=0;i--)if(pops[i].t>1.4)pops.splice(i,1);
 if(banner){banner.t+=dt;if(banner.t>banner.dur)banner=null;}
 if(done&&Q.t>.3){Q.done=true;win();}}
function g11Nest(cp,k,t){const on=k<=cpIndex,last=k===L.cps.length-1;
 // la tira «bandera activa» trae su propio nidito con huevos: se usa solo la parte de arriba (mástil y bandera,
 // 68 % del cuadro) y se clava detrás del nido grande, así no aparecen dos nidos juntos
 if(on){const a=ANI11.bandera;if(a&&ok(a.im)){const f=((Math.floor(t*8+k)%a.n)+a.n)%a.n,cut=.68,w=last?56:48,h=w*a.fh/a.fw*cut;
   ctx.drawImage(a.im,f*a.fw,0,a.fw,a.fh*cut,cp.x+30-w*.34,cp.y-14-h,w,h);}}
 else{art11('mastil',cp.x+30,cp.y-96,9,92);art11('bandera_off',cp.x+35,cp.y-96,30,23);}
 art11('nido',cp.x-38,cp.y-30,76,44);
 if(on&&k===cpIndex){ctx.save();ctx.globalAlpha=.5;anim11('plumas',t*6,cp.x-40,cp.y-110,80,80);ctx.restore();}}
// luz: cada linterna encendida abre un cono en la oscuridad; los faroles, un círculo cálido
const lampDark11=lp=>g11.shut>0||lampOff11(lp,lp.t)||(lampWarn11(lp,lp.t)&&Math.random()<.5);
function g11Light(g,hole,sx,sy,k,q){if(!g11)return;for(const [x,y,t,r] of L.g11.lamps)if(r!==0)hole(x,y+30,r||(t==='t'?230:150),.75);
 for(const lp of g11.lamps){if(lampDark11(lp))continue;const X=sx(lp.x),Y=sy(lp.y),len=lp.len*k,gr=g.createRadialGradient(X,Y,4,X,Y,len);
  gr.addColorStop(0,'rgba(0,0,0,.95)');gr.addColorStop(1,'rgba(0,0,0,.15)');g.fillStyle=gr;g.beginPath();g.moveTo(X,Y);g.arc(X,Y,len,lp.a-lp.half,lp.a+lp.half);g.closePath();g.fill();}}
function g11Glow(){if(!g11)return;ctx.save();ctx.globalCompositeOperation='lighter';
 // cono de la linterna (tira «linterna_barrido», girada al ángulo del barrido) y debajo un degradado suave
 for(const lp of g11.lamps){if(lampDark11(lp))continue;ctx.globalAlpha=.55;pivot11('linterna_barrido',Math.PI/2-lp.a,lp.x,lp.y,lp.len*.72);ctx.globalAlpha=1;
  const gr=ctx.createRadialGradient(lp.x,lp.y,4,lp.x,lp.y,lp.len);gr.addColorStop(0,'rgba(255,230,150,.32)');gr.addColorStop(1,'rgba(255,230,150,0)');ctx.fillStyle=gr;
  ctx.beginPath();ctx.moveTo(lp.x,lp.y);ctx.arc(lp.x,lp.y,lp.len,lp.a-lp.half,lp.a+lp.half);ctx.closePath();ctx.fill();}ctx.restore();}
const g11Score=()=>g11?' · '+g11.plumas+'/'+g11.nPlumas+' plumas doradas'+(g11.huevo?' · ¡huevo dorado!':''):'';
/* ---------- 1.2 Pilas de Heno (mapa ampliado x2 y Guía de producción paso a paso 1.2) ----------
   Se activa con L.g12; L.g11 sigue activo y aporta el arte, las capas de fondo, la decoración, la oscuridad, las poleas,
   los tablones flojos, la plataforma a tirones, los objetos dorados y la caja frágil. El arte nuevo sale de las hojas del
   pack (tools/escenarios/preparar_escenario.py 1.2 -> escenarios/1.2 Pilas de Heno/juego/escena.js, window.ESC_1_2) y se
   junta con el del 1.1 (las claves del 1.2 mandan).
   A tobogán (slides), tabla rota, cubeta y saco rodante · B montañas de heno (montes; la colisión sigue el perfil del
   dibujo), heno blando, horquillas (forks), cuerdas colgantes (péndulo) y escalera · C paca al foso, gotera (la paca se
   moja y pesa el doble), torre y rollos del pajar · D cepos, contrapeso con traba (cwt) y Fara, tablas que crujen,
   plataforma a tirones y carro en riel · E lámpara colgante, Don Ramiro patrullando abajo (linterna y cayado), sacos
   colgantes, estante y puerta al almacén. Zarpas (el perseguidor) se queda bufando al llegar a la viga del portón. */
let g12=null;
// Zarpas sobre las montañas y el tobogán: pisa la superficie (en el heno va al 70 %)
function g12PhysP(){P.on12=false;if(P.vy<0)return;for(const s of g12.surf){if(P.x<s.x0||P.x>s.x1)continue;const sy=s.y(P.x);
 if(P.y>=sy-2&&P.y<sy+(s.kind==='monte'?90:30)){P.y=sy;P.vy=0;P.grounded=true;P.blocked=false;P.on12=s.kind==='monte';}}}
// superficie de una montaña: el perfil del dibujo (13 alturas 0..1 a lo ancho), con las abolladuras de los aterrizajes
function monteY(m,x){const p=(ESC11.perfil||{})[m.art]||[0,.34,.59,.75,.88,.95,.98,.95,.89,.75,.59,.33,0],u=clamp((x-m.x)/m.w,0,1),f=u*(p.length-1),i=Math.min(p.length-2,Math.floor(f));
 let y=(m.y||0)-m.h*(p[i]+(p[i+1]-p[i])*(f-i));if(m.dents)for(const d of m.dents)y+=d.a*Math.max(0,1-Math.abs(x-d.x)/40);return y;}
const slideY=(s,x)=>s.y0+(s.y1-s.y0)*(x-s.x0)/(s.x1-s.x0);
function g12Make(){const G=L.g12,S={surf:[],t:0};
 S.montes=(G.montes||[]).map(m=>({...m,dents:[]}));
 for(const m of S.montes)S.surf.push({kind:'monte',m,x0:m.x,x1:m.x+m.w,y:x=>monteY(m,x),solid:true,soft:true,blando:m.blando});
 S.slides=(G.slides||[]).map((s,i)=>({...s,i}));
 for(const s of S.slides){const a=Math.min(s.x0,s.x1),b=Math.max(s.x0,s.x1);S.surf.push({kind:s.rampa?'rampa':'slide',s,x0:a,x1:b,y:x=>slideY(s,x)});}
 S.cub=G.cubeta?{...G.cubeta,y:G.cubeta.y0,dx:0,dy:0,t:0,tilt:0,spin:0}:null;
 S.saco=G.saco&&S.slides[0]?{...G.saco,t:2,st:'wait',x:0,y:0,vx:0,vy:0,rot:0}:null;
 S.forks=(G.forks||[]).map(f=>({...f,st:'idle',t:0,out:0}));
 S.cuerdas=(G.cuerdas||[]).map(r=>({...r,th:0,who:null}));
 S.fixed=[];S.foso=G.foso||null;S.gota={t:0,drops:[]};S.marcas=G.marcas||[];
 S.rollos=G.rollos?{...G.rollos,t:G.rollos.period-2,list:[],warn:false}:null;
 S.cepos=(G.cepos||[]).map(c=>({...c,st:'open',t:0,who:null,glint:Math.random()*3}));
 const W=G.cwt;S.cwt=W?{...W,A:{...W.A,y:W.A.y0,dx:0,dy:0},B:{...W.B,y:W.B.y0,dx:0,dy:0},k:0,st:'locked',rel:0,trabaT:0,spin:0,hit:false,
  fara:W.fara?{...W.fara,st:'sleep',t:0,fx:W.fara.x,fy:W.fara.y}:null}:null;
 S.lamp=G.lampara?{...G.lampara,th:0,t:0}:null;
 S.ram=G.ramiro?{...G.ramiro,x:G.ramiro.x1-40,face:-1,st:'walk',t:0,vx:0,hookCd:0,litT:0,surT:0}:null;
 S.sacos=(G.sacos||[]).map((s,i)=>({...s,th:0,t:i*1.1,x:0,y:0,w:64,dx:0,dy:0}));for(const s of S.sacos)sacoPos12(s);
 S.flash=0;S.nextFlash=6+Math.random()*6;S.hiss=0;
 return S;}
function sacoPos12(s){const ax=s.px+s.len*Math.sin(s.th),ay=s.py+s.len*Math.cos(s.th);s.x=ax-s.w/2;s.y=ay;}
// piezas sólidas del 1.2 (se suman a staticSolids): cubeta (fondo y dos lados), contrapeso, sacos colgantes y pacas ya en su foso
function g12Solids(a){const S=g12;if(!S)return;
 if(S.cub){const c=S.cub;a.push({x:c.x,y:c.y,w:c.w,h:14,t:'g11',ref:c},{x:c.x-2,y:c.y-30,w:9,h:30,t:'g11',ref:c},{x:c.x+c.w-7,y:c.y-30,w:9,h:30,t:'g11',ref:c});}
 if(S.cwt){const C=S.cwt;a.push({x:C.A.x,y:C.A.y,w:C.A.w,h:16,t:'g11',ref:C.A,anc:1},{x:C.B.x,y:C.B.y,w:C.B.w,h:60,t:'g11',ref:C.B});}
 for(const s of S.sacos)a.push({x:s.x,y:s.y,w:s.w,h:14,t:'g11',ref:s});
 for(const f of S.fixed)a.push(f);}
// rastro del perseguidor: las cimas de las montañas sirven de destino de salto (sin ser sólidas)
const g12Pads=()=>g12?g12.montes.map(m=>{let bx=m.x,by=0;for(let x=m.x;x<=m.x+m.w;x+=8){const y=monteY(m,x);if(y<by){by=y;bx=x;}}return{x:bx-40,y:by,w:80,h:10,t:'pad'};}):[];
// suelo de las superficies del 1.2 bajo un punto (para la IA, sombras y rollos)
function g12Ground(x,y,depth){let best=null;if(!g12)return best;for(const s of g12.surf)if(x>s.x0&&x<s.x1){const sy=s.y(x);if(sy>=y-2&&sy<y+depth&&(best===null||sy<best))best=sy;}return best;}
const g12Inside=(x,y)=>!!g12&&g12.surf.some(s=>s.solid&&x>s.x0&&x<s.x1&&y>s.y(x)+4&&y<(s.m.y||0));
const tirando12=c=>chickens.some(o=>o!==c&&!o.dead&&!o.caught&&((o.anchored&&o.pullHeld)||o.def.push>=2&&o.anchored))||reelT>0;
const isPico12=c=>c.def.name==='Pico';
const onSlide12=c=>g12&&c.grounded&&c.plat&&c.plat.surf&&c.plat.surf.kind==='slide';
/* antes de mover a cada ave (dentro de step): cuerda colgante (péndulo) y aves sujetas (heno, cepo, cayado) */
function g12Pre(c,k,dt){const S=g12;if(!S)return false;
 if(c.swing12){const r=c.swing12,R0=r.r;r.cd=0;
  const dir=(k.r?1:0)-(k.l?1:0);r.om+=(-(G/r.len)*Math.sin(r.th)+dir*2.6-.25*r.om)*dt;r.th=clamp(r.th+r.om*dt,-1.35,1.35);
  c.x=R0.x+r.len*Math.sin(r.th);c.y=R0.y+r.len*Math.cos(r.th);c.vx=r.len*r.om*Math.cos(r.th);c.vy=-r.len*r.om*Math.sin(r.th);c.grounded=false;c.face=dir||(Math.abs(c.vx)>40?Math.sign(c.vx):c.face);c.stamina=c.stMax;
  if(k.jp||c.jumpBuf>0){c.swing12=null;R0.who=null;R0.cd=.45;c.vy=Math.min(c.vy,0)-420;c.vx*=1.1;c.jumpBuf=0;puff(c.x,c.y,4,'#e2c46a');pop(c.x,c.y-44,'¡Suelta!','#9cff8a');}
  return true;}
 if(c.held12){const h=c.held12;h.t+=dt;c.vx=c.vy=0;c.jumpBuf=0;c.flapping=false;
  if(tirando12(c)){h.pull+=dt;if(Math.random()<dt*8)puff(c.x,c.y+R,1,'#e2c46a');}
  if(N===1&&k.jp){h.pull+=.16;puff(c.x,c.y+R,2,'#e2c46a');} // solo: nadie jala, se zafa machacando saltar
  const need=h.k==='cepo'?.5:h.k==='cayado'?.5:h.k==='pozo'||h.k==='grano'?.6:1;
  if(h.k==='heno'||h.k==='pozo'){const sk=Math.min(1,h.t/(h.k==='pozo'?2:1));c.y=h.y-R+sk*30;if(Math.random()<dt*10)parts.push({x:c.x+(Math.random()-.5)*30,y:h.y-4,vx:(Math.random()-.5)*60,vy:-60-Math.random()*60,r:2,life:0,max:.6,col:'#e2c46a'});
   if(h.k==='pozo'&&h.t>=2&&h.pull<need){c.held12=null;pop(c.x,c.y-50,'¡Se hundió en el heno!','#ff6b4a');kill(c);return true;}}
  if(h.k==='grano'){const sk=Math.min(1,h.t/3);c.y=h.y-R+sk*26;if(Math.random()<dt*10)parts.push({x:c.x+(Math.random()-.5)*30,y:h.y-4,vx:(Math.random()-.5)*60,vy:-60-Math.random()*60,r:2,life:0,max:.6,col:'#f2c230'});
   if(h.t>=3&&h.pull<.6){c.held12=null;pop(c.x,c.y-50,'¡Se hundió en el grano!','#ff6b4a');kill(c);return true;}}
  if(h.k==='cayado'&&g12.ram){const Rm=g12.ram;c.x+=(Rm.x+Rm.face*60-c.x)*Math.min(1,dt*4);}
  const fin=h.k==='cepo'?h.t>=2:h.k==='cayado'?h.t>=1.5:false;
  if(h.pull>=need||fin){c.held12=null;c.vy=-420;c.vx=(h.k==='cayado'&&g12.ram?Math.sign(c.x-g12.ram.x)||1:c.face)*160;c.grounded=false;c.st12=0;
   pop(c.x,c.y-50,h.pull>=need?'¡Lo sacaron!':h.k==='cepo'?'¡Se soltó!':'¡Se zafó!','#9cff8a');puff(c.x,c.y+R,8,'#e2c46a');
   if(h.ref)h.ref.st='hold';}
  return true;}
 return false;}
/* tobogán: sin fricción; la pendiente empuja hacia abajo y mantener SALTAR frena a la mitad. Pico no resbala */
function g12Slide(c,k,dir,dt){const s=c.plat.surf.s,dx=s.x1-s.x0,dy=s.y1-s.y0,L0=Math.hypot(dx,dy),cs=Math.abs(dx)/L0,sn=Math.abs(dy)/L0,down=Math.sign(dx)*Math.sign(dy)||1;
 let v=c.vx/cs;v+=down*G*sn*.8*dt*(k.jh?.5:1)+dir*120*dt;const cap=k.jh?270:560;v=clamp(v,-cap,cap);if(k.jh&&Math.random()<dt*14)parts.push({x:c.x-down*12,y:c.y+R,vx:-down*80,vy:-40,r:2,life:0,max:.4,col:'#e2c46a'});
 c.vx=v*cs;c.stamina=Math.min(c.stMax,c.stamina+dt*2.5);
 // tabla rota: crujido y un temblor 0,3 s antes del hueco
 if(s.i===0&&(c.warn12||0)<playTime&&Math.abs(c.x-s.x1)<Math.abs(c.vx)*.3+8&&Math.sign(s.x1-c.x)===Math.sign(c.vx)){c.warn12=playTime+2;pop(c.x,c.y-46,'¡Crac! ¡Salta!','#ffcf3f');shake=Math.max(shake,3);}}
/* después de chocar con las plataformas: suelos del 1.2 (montañas y tobogán) */
function g12Post(c,leth){const S=g12;if(!S||c.dead||pin(c)||c.carriedBy)return;const foot=c.y+R,was=c.g12on;c.g12on=null;
 for(const s of S.surf){if(c.x<s.x0||c.x>s.x1)continue;const sy=s.y(c.x),pen=foot-sy;
  if(pen<-1){if(was===s&&pen>-14&&c.vy>-60&&!c.flapping){c.y=sy-R;}else continue;} // pegado a la pendiente al bajar
  else{const fromAbove=c.pf12!==undefined&&c.pf12<=sy+6;
   if(pen>26&&!fromAbove){if(!s.solid)continue;
    // entra por un costado de la montaña: la ladera es una pared
    const side=Math.sign(c.x-(s.x0+s.x1)/2)||1;let x=c.x;for(let i=0;i<200&&s.y(x)<foot-8&&x>s.x0&&x<s.x1;i++)x+=side*3;c.x=x+side*R*.4;if(Math.sign(c.vx)===-side)c.vx=0;c.wallT=.14;c.wallSide=-side;continue;}
   // cuesta demasiado empinada (> 67°) hacia arriba: también es pared
   if(s.solid&&c.wasG&&!fromAbove){const g2=(s.y(c.x+4)-s.y(c.x-4))/8;if(Math.abs(g2)>2.4&&Math.sign(g2)===-Math.sign(c.vx)&&pen>3){const sd=Math.sign(c.vx)||1;c.x-=sd*Math.min(Math.abs(c.vx)/240,3);c.vx=0;c.wallT=.14;c.wallSide=sd;continue;}}
   if(c.vy>0){if(!s.soft&&c.vy>leth&&!practice&&!(c.safeT>0)){kill(c,'squash');return;}
    if(c.vy>360&&s.kind==='monte'){puff(c.x,sy,6,'#e2c46a');s.m.dents.push({x:c.x,a:Math.min(4,c.vy/200),t:0});}
    if(c.vy>820&&!s.soft)noise(110,'¡Qué golpe!');}
   c.y=sy-R;if(c.vy>0)c.vy=0;}
  c.grounded=true;c.g12on=s;c.plat={t:s.soft?'hay':'slide',x:s.x0,y:sy,w:s.x1-s.x0,h:4,soft:s.soft,surf:s};}
 c.pf12=c.y+R;}
/* física de piezas (a 240 Hz, junto con g11Move) */
function g12Move(dt){const S=g12;if(!S)return;S.t+=dt;
 // cubeta: sube 1,6 s, frena 0,4 s arriba (para saltar al tobogán), baja 1,6 s y espera 0,4 s abajo; se mece al arrancar y frenar
 if(S.cub){const c=S.cub,P0=c.period||4,u=(c.t=(c.t+dt)%P0)/P0*4,e=x=>x<0?0:x>1?1:x*x*(3-2*x);let k;
  if(u<1.6)k=e(u/1.6);else if(u<2)k=1;else if(u<3.6)k=1-e((u-2)/1.6);else k=0;
  const ny=c.y0+(c.y1-c.y0)*k;c.spin+=(ny-c.y)*.05;const was=c.moving;c.moving=Math.abs(ny-c.y)>.02;if(was!==c.moving)c.tilt=1;c.tilt=Math.max(0,c.tilt-dt*1.6);mv11(c,ny);}
 // contrapeso con traba
 if(S.cwt){const C=S.cwt,k0=C.k;C.A.dx=C.A.dy=C.B.dx=C.B.dy=0;
  if(C.st==='run'){const F=C.fara;let v=1/2.4;if(F&&F.st==='pull')v=-.3;C.k=clamp(C.k+v*dt,0,1);
   if(C.k>=1&&!C.hit){C.hit=true;shake=Math.max(shake,8);noise(90,'¡PUM!');puff(C.A.x+C.A.w/2,C.A.y,10,'#e2c46a');}}
  C.spin+=(C.k-k0)*9;mv11(C.A,C.A.y0+(C.A.y1-C.A.y0)*C.k);mv11(C.B,C.B.y0+(C.B.y1-C.B.y0)*C.k);}
 // sacos colgantes: péndulos de ±12° con ritmos distintos (plataformas)
 for(const s of S.sacos){s.t+=dt;s.th=s.amp*Math.sin(s.t*Math.PI*2/s.period);const ox=s.x,oy=s.y;sacoPos12(s);s.dx=s.x-ox;s.dy=s.y-oy;}}
function g12Update(dt){const S=g12;if(!S)return;
 // hoja del portón: cuando la primera ave se acerca a «cerca» px de la bisagra, se cierra con su animación y queda cerrada
 const HJ=L.g12.hoja;if(HJ){if(!S.hojaOn&&chickens.some(c=>!c.dead&&c.x>HJ.x-(HJ.cerca??520)&&c.x<HJ.x+400)){S.hojaOn=true;S.hojaK=0;shake=Math.max(shake,5);pop(HJ.x-120,HJ.y+HJ.h*.3,'¡PUM! El viento cierra el portón','#ffd24a');}
  if(S.hojaOn)S.hojaK=Math.min(1,S.hojaK+dt/1.1);}
 for(const m of S.montes)if(m.dents.length){for(const d of m.dents){d.t+=dt;d.a*=Math.exp(-dt*6);}m.dents=m.dents.filter(d=>d.a>.1);}
 // heno blando: quieta 1 s empieza a hundirse (pajas en las patas); a los 2 s queda hundida y solo se ve la cabeza
 for(const c of chickens){if(c.dead||c.caught||c.held12||c.swing12)continue;const s=c.g12on;
  if(s&&s.blando==='grano'&&c.grounded){c.st12=(c.st12||0)+dt;c.vx*=Math.exp(-dt*2.2);
   if(Math.random()<dt*(4+c.st12*4))parts.push({x:c.x+(Math.random()-.5)*26,y:c.y+R,vx:(Math.random()-.5)*50,vy:-40,r:2,life:0,max:.5,col:'#f2c230'});
   if(c.st12>=4){c.held12={k:'grano',t:0,pull:0,y:c.y+R};c.st12=0;pop(c.x,c.y-50,'¡Atrapada en el grano! ¡Jalen!','#ffcf3f');}continue;}
  if(s&&s.blando&&c.grounded){const pozo=s.blando==='pozo';if(pozo||Math.abs(c.vx)<25)c.st12=(c.st12||0)+dt;else c.st12=Math.max(0,(c.st12||0)-dt*2);
   if(pozo)c.vx*=Math.exp(-dt*6);
   if(c.st12>1&&Math.random()<dt*8)parts.push({x:c.x+(Math.random()-.5)*26,y:c.y+R,vx:(Math.random()-.5)*50,vy:-40,r:2,life:0,max:.5,col:'#e2c46a'});
   if(pozo&&c.st12>.15||c.st12>=2){c.held12={k:pozo?'pozo':'heno',t:0,pull:0,y:c.y+R};c.st12=0;pop(c.x,c.y-50,pozo?'¡Al pozo de heno! ¡Jalen!':'¡Se hunde! Jalen la cuerda','#ffcf3f');}}
  else c.st12=0;}
 // cuerdas colgantes: se mecen solas (±20 px en 3 s) hasta que un ave salta a ellas
 for(const r of S.cuerdas){r.cd=(r.cd||0)-dt;if(r.riel){if(r.x0==null)r.x0=r.x;const nx=r.x0+r.riel*(.5-.5*Math.cos(S.t*Math.PI*2/(r.period||3)+(r.faseR||0)));r.dx=nx-r.x;r.x=nx;} // gancho en riel (1.4): se desliza de lado
  if(!r.who)r.th=Math.asin(Math.min(1,(r.amp??20)/r.len))*Math.sin(S.t*Math.PI*2/(r.vaiven||3)+(r.fase||0));
  else if(r.who.dead||!r.who.swing12){r.who=null;continue;}
  // gancho que se zafa (1.5): colgada «suelta» s, chispas y cae; vuelve a los 4 s
  if(r.gone>0){r.gone-=dt;r.sT=0;if(r.gone>0)continue;puff(r.x,r.y+r.len,5,'#cfd6dd');}
  if(r.suelta){if(r.who){r.sT=(r.sT||0)+dt;if(Math.random()<dt*14)parts.push({x:r.x+(Math.random()-.5)*10,y:r.y+4,vx:(Math.random()-.5)*140,vy:-30-Math.random()*80,r:2,life:0,max:.35,col:'#ffd24a'});
    if(r.sT>=r.suelta){const c=r.who;c.swing12=null;r.who=null;r.gone=4;r.cd=4;r.sT=0;c.vy=Math.max(c.vy,60);pop(c.x,c.y-44,'¡Se zafó el gancho!','#ff9a7a');noise(40,'el gancho');continue;}}else r.sT=0;}
  if(r.who||r.cd>0)continue;
  for(const c of chickens){if(c.dead||c.caught||c.grounded||c.held12||c.swing12||c.carriedBy||c.anchored)continue;
   // distancia del ave al tramo de abajo de la cuerda
   const bx=r.x+r.len*Math.sin(r.th),by=r.y+r.len*Math.cos(r.th),ux=(bx-r.x)/r.len,uy=(by-r.y)/r.len,pr=clamp((c.x-r.x)*ux+(c.y-r.y)*uy,r.len*.45,r.len);
   if(Math.hypot(r.x+ux*pr-c.x,r.y+uy*pr-c.y)<26){const th=Math.atan2(c.x-r.x,c.y-r.y);c.swing12={r,len:pr,th,om:(c.vx*Math.cos(th)-c.vy*Math.sin(th))/pr};r.who=c;
    c.climb=false;c.grab=null;c.dash=0;pop(c.x,c.y-44,'¡A la cuerda!','#9cff8a');puff(c.x,c.y,4,'#e2c46a');break;}}}
 // saco que rueda por el tobogán: asoma 0,6 s por la trampilla y baja por el primer tramo
 if(S.saco){const s=S.saco,T=S.slides[0];s.t+=dt;
  if(s.st==='wait'){if(s.t>s.period-.6){s.st='peek';s.t=0;}}
  else if(s.st==='peek'){if(s.t>.6){s.st='roll';s.t=0;s.x=T.x0+10;s.y=slideY(T,s.x)-22;s.vx=60*Math.sign(T.x1-T.x0);}}
  else if(s.st==='roll'){const dx=T.x1-T.x0,dy=T.y1-T.y0,Ln=Math.hypot(dx,dy);s.vx+=Math.sign(dx)*G*.55*Math.abs(dy)/Ln*Math.abs(dx)/Ln*dt;s.x+=s.vx*dt;s.rot+=s.vx*dt/22;
   if((s.x-T.x1)*Math.sign(dx)>0){s.st='fall';s.vy=s.vx*dy/dx;}else s.y=slideY(T,s.x)-22;}
  else if(s.st==='fall'){s.vy+=G*dt;s.x+=s.vx*dt;s.y+=s.vy*dt;s.rot+=s.vx*dt/22;const g=groundBelow(s.x,s.y,30)??(s.y>-22?0:null);if(g!==null&&s.y+22>=g){puff(s.x,g,8,'#c9a97a');s.st='wait';s.t=0;}}
  if(s.st==='roll'||s.st==='fall')for(const c of chickens){if(c.dead||c.caught||pin(c)||(c.hitS12||0)>playTime)continue;if(Math.hypot(c.x-s.x,c.y-s.y)<R+20){c.hitS12=playTime+.8;
   c.vx=Math.sign(s.vx||1)*460;c.vy=-300;c.grounded=false;c.dizzyT=.9;pop(c.x,c.y-44,'¡Sacazo!','#ffb3a3');rumble(c,140,.5);}}}
 // horquillas escondidas: el heno tiembla (aviso), salen las puntas 40 px en 0,1 s, se quedan 0,6 s y se esconden en 0,5 s.
 // La de práctica avisa 0,8 s, sale menos y solo empuja
 for(const f of S.forks){f.t+=dt;const base=f.base??(f.base=g12Ground(f.x,-900,1200)??0),pr=f.practice,hgt=pr?28:40;
  const near=chickens.some(c=>!c.dead&&!c.caught&&Math.abs(c.x-f.x)<95&&c.y+R>base-170&&c.y+R<base+30);
  if(f.st==='idle'){f.out=0;if(near){f.st='warn';f.t=0;}}
  else if(f.st==='warn'){if(f.t>(pr?.8:.4)){f.st='up';f.t=0;noise(40,'¡Shhk!');}}
  else if(f.st==='up'){f.out=Math.min(1,f.t/.1);if(f.t>.1+.6){f.st='down';f.t=0;}}
  else if(f.st==='down'){f.out=Math.max(0,1-f.t/.5);if(f.t>.5){f.st='cool';f.t=0;}}
  else if(f.st==='cool'){f.out=0;if(f.t>(pr?1.2:.9))f.st='idle';}
  if(f.out>.3)for(const c of chickens){if(c.dead||c.caught||pin(c)||(c.hitF12||0)>playTime)continue;
   if(Math.abs(c.x-f.x)<22&&c.y+R>base-hgt*f.out-4&&c.y-R<base){c.hitF12=playTime+.9;
    if(pr){c.vx=(Math.sign(c.x-f.x)||1)*420;c.vy=-360;c.grounded=false;c.dizzyT=.7;pop(c.x,c.y-44,'¡Pinchazo! (práctica)','#ffcf3f');rumble(c,120,.4);}
    else{pop(c.x,c.y-50,'¡La horquilla!','#ff6b4a');kill(c);}}}}
 // paca al foso: entra, se asienta y queda de puente al ras del piso
 if(S.foso){const F=S.foso;for(let i=boxes.length-1;i>=0;i--){const b=boxes[i];if(b.kind!=='crate'||!/paca/.test(b.art||''))continue;
  if(b.grounded&&b.x-b.w/2>=F.x-6&&b.x+b.w/2<=F.x+F.w+6&&b.y+b.h>=F.y-2){boxes.splice(i,1);S.fixed.push({x:F.x,y:F.y-b.h,w:F.w,h:b.h,t:'hay',art:b.wet?'paca_mojada':'paca_seca',puente:1});
   puff(F.x+F.w/2,0,12,'#e2c46a');pop(F.x+F.w/2,-80,'¡Puente de paca!','#9cff8a');shake=Math.max(shake,5);}}}
 // gotera: una gota cada 0,6 s; la paca que se queda 2 s seguidos en el charco se moja (más oscura poco a poco) y pesa el doble
 const Gt=L.g12.gotera;if(Gt){const D=S.gota;D.t+=dt;if(D.splash>0)D.splash-=dt;if(D.t>.6){D.t=0;D.drops.push({x:Gt.x+(Math.random()-.5)*4,y:Gt.y+14,vy:0});}
  for(const d of D.drops){d.vy+=G*.8*dt;d.y+=d.vy*dt;const b=boxes.find(o=>d.x>o.x-o.w/2&&d.x<o.x+o.w/2&&d.y>o.y&&d.y<o.y+o.h);
   const c=chickens.find(o=>!o.dead&&Math.abs(o.x-d.x)<R&&Math.abs(o.y-d.y)<R);
   if(b||c||d.y>-2){d.gone=true;if(!b&&!c)D.splash=.45;for(let q=0;q<4;q++)parts.push({x:d.x,y:b?b.y:c?c.y-R:-2,vx:(Math.random()-.5)*90,vy:-60-Math.random()*80,r:1.6,life:0,max:.35,col:'#bfe3ff'});}}
  D.drops=D.drops.filter(d=>!d.gone);
  for(const b of boxes){if(!/paca/.test(b.art||'')||b.wet)continue;const inn=b.x>Gt.x0&&b.x<Gt.x1&&b.grounded&&chickens.some(c=>!c.dead&&Math.abs(c.x-b.x)<420); // solo cuenta con la bandada cercab.wetT=inn?(b.wetT||0)+dt:0;
   if(b.wetT>=2){b.wet=true;b.wetK=0;b.resist=1020;b.art='paca_mojada';pop(b.x,b.y-30,'¡La paca se mojó! Ahora pesa el doble (4 aves)','#9fd8ff');}}}
 for(const b of boxes)if(b.wet){b.wetK=Math.min(1,(b.wetK||0)+dt/.5);if(Math.abs(b.vx)>20&&Math.random()<dt*10)parts.push({x:b.x+(Math.random()-.5)*b.w,y:b.y+b.h,vx:0,vy:20,r:1.5,life:0,max:.4,col:'#9fd8ff'});}
 // rollos del pajar: cada 5 s baja uno por la rampa hasta la torre (aviso 1 s antes: tiembla y cae paja de la repisa)
 if(S.rollos){const Rl=S.rollos,[x0,y0,x1,y1]=Rl.ramp,r=Rl.r||26;Rl.t+=dt;
  if(!Rl.warn&&Rl.t>Rl.period-1){Rl.warn=true;pop(x0+40,y0-60,'¡Rollo!','#ffcf3f');}
  if(Rl.warn&&Math.random()<dt*14)parts.push({x:x0+Math.random()*60,y:y0+4,vx:(Math.random()-.5)*30,vy:20,r:2,life:0,max:.8,col:'#e2c46a'});
  if(Rl.t>Rl.period){Rl.t=0;Rl.warn=false;Rl.list.push({x:x0,y:y0-r,vx:-40,vy:0,st:'ramp',rot:0,bounce:0,t:0});}
  for(const o of Rl.list){o.t+=dt;
   if(o.st==='ramp'){const dx=x1-x0,dy=y1-y0,Ln=Math.hypot(dx,dy);o.vx+=Math.sign(dx)*G*.6*Math.abs(dy)/Ln*Math.abs(dx)/Ln*dt;o.x+=o.vx*dt;o.y=y0+dy*(o.x-x0)/dx-r;if((o.x-x1)*Math.sign(dx)>=0){o.st='free';o.vy=o.vx*dy/dx;}}
   else if(o.st==='free'){o.vy+=G*dt;o.x+=o.vx*dt;o.y+=o.vy*dt;const g=groundBelow(o.x,o.y+r-30,40);
    if(g!==null&&o.vy>0&&o.y+r>=g){o.y=g-r;if(g>-4){if(o.bounce<1&&o.vy>250){o.vy=-o.vy*.35;o.bounce++;puff(o.x,g,10,'#e2c46a');}else{o.vy=0;o.st='floor';o.t=0;}}else o.vy=0;}}
   else if(o.st==='floor'){o.vx*=Math.exp(-dt*1.5);o.x+=o.vx*dt;if(o.t>3){o.st='gone';puff(o.x,o.y+r,14,'#e2c46a');}}
   o.rot+=o.vx*dt/r;
   if(o.st!=='gone'&&Math.abs(o.vx)>40)for(const c of chickens){if(c.dead||c.caught||pin(c)||(c.hitR12||0)>playTime)continue;if(Math.hypot(c.x-o.x,c.y-o.y)<R+r){c.hitR12=playTime+.9;
    c.vx=Math.sign(o.vx)*620;c.vy=-380;c.grounded=false;c.dizzyT=1;pop(c.x,c.y-44,'¡Rollazo!','#ffb3a3');rumble(c,160,.6);puff(c.x,c.y,6,'#e2c46a');}}}
  Rl.list=Rl.list.filter(o=>o.st!=='gone'&&o.y<900);}
 // cepos: atrapan 2 s (jalar la cuerda los suelta antes); se reabren a los 3 s con un chirrido; brillo metálico de aviso
 for(const p of S.cepos){p.t+=dt;p.glint-=dt;if(p.glint<0)p.glint=2.5+Math.random()*2;
  if(p.st==='open'){for(const c of chickens)if(!c.dead&&!c.caught&&!pin(c)&&c.grounded&&Math.abs(c.x-p.x)<22&&Math.abs(c.y+R-(p.y||0))<8){p.st='shut';p.t=0;p.who=c;
    c.held12={k:'cepo',t:0,pull:0,y:0,ref:p};c.x=p.x;c.vx=0;noise(80,'¡CLAC!');shake=Math.max(shake,4);pop(c.x,c.y-50,'¡Cepo! Jalen la cuerda','#ff6b4a');hurt(3);rumble(c,220,.7);break;}}
  else if(p.st==='shut'){if(!p.who||p.who.dead||!p.who.held12){p.st='hold';p.t=0;}}
  else if(p.st==='hold'){if(p.t>3){p.st='open';p.t=0;pop(p.x,(p.y||0)-60,'¡Ñiiic!','#cfd6dc');}}}
 // contrapeso con traba: la suelta un ave anclada junto a su cuerda durante 3 s (Rocko, de un tirón: 0,6 s); no hace falta
 // jalar (jalar recoge la cuerda de la bandada y bajaría a los que esperan en la plataforma)
 if(S.cwt){const C=S.cwt,Cu=C.cuerda;
  if(C.st==='locked'){let best=0;for(const c of chickens)if(!c.dead&&c.anchored&&Math.abs(c.x-Cu.x)<60&&c.y>Cu.y-90)best=Math.max(best,c.def.name==='Rocko'?5:1);
   if(best){C.rel+=dt*best;if(Math.random()<dt*6)puff(Cu.x,Cu.y,1,'#cfd6dc');}else C.rel=Math.max(0,C.rel-dt);
   if(C.rel>=3){C.st='run';C.trabaT=0;noise(70,'¡Clanc!');pop(Cu.x,Cu.y-70,'¡Traba suelta! La paca baja','#9cff8a');}}
  if(C.st==='run')C.trabaT+=dt;
  // Fara: a mitad de camino despierta (aviso 0,5 s: abre los ojos y enrosca la cola), se cuelga y jala hacia abajo.
  // Contra-tirón: todas las aves de la plataforma ancladas y jalando a la vez -> se cae al heno y queda aturdida
  const F=C.fara;if(F){F.t+=dt;
   if(F.st==='sleep'&&C.st==='run'&&C.k>=.5){F.st='warn';F.t=0;pop(F.x,F.y-40,'¡Fara despertó!','#ffcf3f');}
   else if(F.st==='warn'&&F.t>.5){F.st='pull';F.t=0;pop(F.x,F.y-40,'¡Fara jala la cuerda!','#ff6b4a');}
   else if(F.st==='pull'){const on=on11(C.A);if(on.length&&on.every(c=>c.anchored&&c.pullHeld)){F.ok=(F.ok||0)+dt;if(F.ok>.35){F.st='fall';F.t=0;F.sx=C.B.x+C.B.w/2;F.sy=C.B.y-10;pop(F.sx,F.sy-40,'¡Contra-tirón! Fara se cae','#9cff8a');}}else F.ok=0;}
   else if(F.st==='fall'){const k=Math.min(1,F.t/.8);F.fx=F.sx+60*k;F.fy=F.sy+(-10-F.sy)*k*k;if(k>=1){F.st='stun';F.t=0;puff(F.fx,-10,14,'#e2c46a');shake=Math.max(shake,5);}}}}
 // lámpara colgante: se balancea con un empujón cada vez que pasa por el centro
 if(S.lamp){const lp=S.lamp;lp.t+=dt;lp.th=lp.amp*Math.sin(lp.t*Math.PI*2/lp.period);}
 // Don Ramiro dentro del granero: patrulla el piso (se detiene 1,5 s y gira); linterna hacia donde camina; la lámpara
 // colgante también delata (si él mira hacia ese lado); cayado a quien baje a menos de 150 px
 if(S.ram){const Rm=S.ram;Rm.t+=dt;Rm.hookCd-=dt;Rm.surT-=dt;
  if(Rm.st==='walk'){Rm.vx=Rm.face*80;Rm.x+=Rm.vx*dt;if(Rm.x<Rm.x0||Rm.x>Rm.x1){Rm.x=clamp(Rm.x,Rm.x0,Rm.x1);Rm.st='turn';Rm.t=0;Rm.vx=0;}}
  else if(Rm.st==='turn'){Rm.vx=0;if(Rm.t>1.5){Rm.face=-Rm.face;Rm.st='walk';Rm.t=0;}}
  else if(Rm.st==='hook'||Rm.st==='sorpresa'){Rm.vx=0;if(Rm.t>(Rm.st==='hook'?.6:1.1)){Rm.st='walk';Rm.t=0;}}
  const G1=g11;for(const c of chickens){if(c.dead||c.caught){c.lit12=0;continue;}
   const lit=state==='play'&&!(G1&&G1.grace>0)&&(litRam12(c)||litLamp12(c));
   if(lit){if(!c.lit12)pop(c.x,c.y-50,'¡!','#ffcf3f');c.lit12=(c.lit12||0)+dt;if(c.lit12>DK().litKill){c.lit12=0;Rm.st='sorpresa';Rm.t=0;pop(Rm.x,-170,'¡Ajá!','#ff6b4a');pop(c.x,c.y-70,'¡Don Ramiro los vio!','#ff6b4a');kill(c);break;}}else c.lit12=0;
   if(Rm.hookCd<=0&&Rm.st==='walk'&&!c.held12&&!pin(c)&&c.y+R>-50&&Math.abs(c.x-Rm.x)<150){Rm.st='hook';Rm.t=0;Rm.hookCd=3;Rm.face=Math.sign(c.x-Rm.x)||Rm.face;
    c.held12={k:'cayado',t:0,pull:0,y:0};pop(c.x,c.y-50,'¡Cayado! Jalen para soltarla','#ffb38a');rumble(c,200,.6);}}}
 // relámpagos: cada 8 a 15 s; durante el destello se ve la silueta de Don Ramiro en el portón (aviso de la zona E)
 if(escena12())S.nextFlash-=dt;if(S.nextFlash<=0){S.nextFlash=8+Math.random()*7;S.flash=.5;}if(S.flash>0)S.flash-=dt;}
// linterna de Don Ramiro: cono hacia donde camina, un poco hacia abajo; las pacas y cajas la tapan; arriba de la viga no llega
function ramCone12(){const Rm=g12.ram,a=Rm.face>0?.22:Math.PI-.22;return{ox:Rm.x+Rm.face*22,oy:-78,a,half:.32,len:440};}
function blocked12(ox,oy,x,y){const cov=(L.g11.covers||[]).concat(boxes.map(b=>({x:b.x-b.w/2,y:b.y,w:b.w,h:b.h})));
 for(let i=1;i<16;i++){const px=ox+(x-ox)*i/16,py=oy+(y-oy)*i/16;for(const r of cov)if(px>r.x&&px<r.x+r.w&&py>r.y-4&&py<r.y+r.h)return true;}return false;}
function litRam12(c){if(!g12||!g12.ram||c.y<-300)return false;const k=ramCone12(),dx=c.x-k.ox,dy=c.y-k.oy,d=Math.hypot(dx,dy);if(d>k.len)return false;
 let da=Math.atan2(dy,dx)-k.a;da=Math.atan2(Math.sin(da),Math.cos(da));return Math.abs(da)<k.half&&!blocked12(k.ox,k.oy,c.x,c.y);}
function lampPos12(){const lp=g12.lamp;return[lp.x+lp.len*Math.sin(lp.th),lp.y+lp.len*Math.cos(lp.th)];}
function litLamp12(c){const S=g12;if(!S.lamp||!S.ram)return false;const[lx,ly]=lampPos12(),dx=c.x-lx,dy=c.y-ly;if(dy<10||Math.hypot(dx,dy)>520)return false;
 const a=Math.atan2(dx,dy);if(Math.abs(a-S.lamp.th)>.2)return false;return Math.sign(c.x-S.ram.x)===S.ram.face&&Math.abs(c.x-S.ram.x)<700&&!blocked12(lx,ly,c.x,c.y);}
/* Zarpas: al llegar a la viga del portón no sigue (le teme a la lluvia): se queda bufando y Don Ramiro toma el relevo */
function g12Zarpas(dt){const S=g12,X=L.g12.zarpasStop;if(!S||!P||X==null)return false;const sl=lagProg();
 if(!P.phys){if(sl!==null&&sl>X){P.sp=Math.min(P.sp,X-200);}return false;}
 if(P.x<X-4||sl===null||sl<X+20){S.hiss=0;P.hiss12=false;return false;}
 P.hiss12=true;if(P.carry)release(P.carry,'¡Zarpas la suelta!');P.state='chase';P.x=Math.min(P.x,X);physP(dt,0);P.face=1;S.hiss-=dt;
 if(S.hiss<=0){S.hiss=2.2;pop(P.x,P.y-P.h-34,'¡Fsss! (le teme a la lluvia)','#ffcf3f');}return true;}
/* IA del 1.2: los compañeros jalan para sacar al que está hundido, en el cepo o en el cayado; en el contrapeso jalan
   contra Fara; en el heno blando no se quedan quietos */
function g12Bot(c,ld,k,b){const S=g12;if(!S)return false;
 const stuck=chickens.find(o=>!o.dead&&o.held12&&o!==c&&Math.hypot(o.x-c.x,o.y-c.y)<320);
 const F=S.cwt&&S.cwt.fara,onA=S.cwt&&on11(S.cwt.A).includes(c);
 if((stuck||(F&&F.st==='pull'&&onA))&&c.grounded){if(!c.anchored){if(b.cool<=0){k.ap=true;b.cool=.4;c.anc12=true;}}else k.jh=true;return true;}
 if(c.anc12&&c.anchored&&!(stuck||(F&&F.st==='pull'))&&b.cool<=0){k.ap=true;b.cool=.4;c.anc12=false;return true;}
 if(!c.anchored)c.anc12=false;
 if(c.g12on&&c.g12on.blando&&(c.st12||0)>.5&&c.grounded){k.jp=true;return false;}
 return false;}
/* ---------- dibujo del 1.2 ---------- */
// exterior lluvioso detrás de los huecos de la pared (ventanas y portón), con paralaje, lluvia inclinada y relámpagos
function g12Sky(x0,x1,t){const S=g12,hs=ESC11.huecos||[];const A=ANI11.exterior;
 for(const h of hs){if(h[0]>x1||h[0]+h[2]<x0)continue;ctx.save();ctx.beginPath();ctx.rect(h[0]-4,h[1]-4,h[2]+8,h[3]+8);ctx.clip();
  ctx.fillStyle='#0b1630';ctx.fillRect(h[0]-4,h[1]-4,h[2]+8,h[3]+8);
  if(A&&ok(A.im)){const fh=Math.max(h[3]*1.25,260),fw=fh*A.fw/A.fh,f=Math.floor(t*6)%A.n,ox=h[0]+h[2]/2-fw/2+(cam.x-(h[0]+h[2]/2))*.8*.25;
   for(let x=ox-fw*Math.ceil((ox-h[0]+4)/fw);x<h[0]+h[2]+4;x+=fw)ctx.drawImage(A.im,f*A.fw,0,A.fw,A.fh,x,h[1]+h[3]-fh+8,fw,fh);}
  // lluvia fina inclinada 15°
  ctx.strokeStyle='rgba(190,215,255,.45)';ctx.lineWidth=1.2;ctx.beginPath();const n=Math.round(h[2]*h[3]/2600);
  for(let i=0;i<n;i++){const u=(Math.sin(i*91.7)*43758.5)%1,v=(Math.sin(i*12.9)*24634.6)%1,px=h[0]+Math.abs(u)*h[2],py=h[1]+((Math.abs(v)*h[3]+t*900)%h[3]);ctx.moveTo(px,py);ctx.lineTo(px-6,py+22);}ctx.stroke();
  if(h[3]>200){ctx.fillStyle='rgba(190,215,255,.5)';for(let i=0;i<10;i++){const k=((t*2.3+i*.37)%1),px=h[0]+((i*97)%h[2]);ctx.globalAlpha=.6*(1-k);ctx.beginPath();ctx.ellipse(px,-3,2+k*10,1+k*3,0,0,7);ctx.fill();}ctx.globalAlpha=1;}
  if(S&&S.flash>0){const a=S.flash>.4?(.5-S.flash)/.1:S.flash/.4;ctx.fillStyle='rgba(215,230,255,'+(.75*a)+')';ctx.fillRect(h[0],h[1],h[2],h[3]);
   // silueta de Don Ramiro en el portón mientras la bandada aún no llega a la zona E
   if(h[3]>200&&S.ram&&chickens.every(c=>c.dead||c.x<S.ram.x0-80))ramSil12(h[0]+h[2]*.62,0,a);}
  ctx.restore();}}
function ramSil12(x,y,a){ctx.save();ctx.globalAlpha=a*.9;ctx.fillStyle='#03050a';ctx.beginPath();ctx.ellipse(x,y-150,13,16,0,0,7);ctx.fill();ctx.fillRect(x-30,y-170,60,8);ctx.fillRect(x-16,y-196,32,28);
 ctx.beginPath();ctx.moveTo(x-30,y);ctx.lineTo(x-34,y-120);ctx.quadraticCurveTo(x,y-142,x+34,y-120);ctx.lineTo(x+30,y);ctx.closePath();ctx.fill();ctx.fillRect(x+40,y-180,6,180);ctx.restore();}
// tramo de tobogán: la baranda y el tablero del pack, repetidos a lo largo del tramo e inclinados
function rampa12(x0,y0,x1,y1){const im=IMG11.tobogan_tramo;if(!ok(im)){strokeLine([[x0,y0],[x1,y1]],'#8a5a2e',8);return;}
 // solo baranda y tablero (las patas de la tabla no sirven inclinadas); el borde de arriba del tablero va sobre la línea
 const len=Math.hypot(x1-x0,y1-y0),W=im.naturalWidth,H=im.naturalHeight,s0=.26,s1=.54,th=24,tw=th*W/(H*(s1-s0));ctx.save();ctx.translate(x0,y0);ctx.rotate(Math.atan2(y1-y0,x1-x0));
 ctx.beginPath();ctx.rect(-2,-4,len+4,th+8);ctx.clip();for(let x=-2;x<len+2;x+=tw-1)ctx.drawImage(im,0,H*s0,W,H*(s1-s0),x,-2,tw,th);
 strokeLine([[0,-14],[len,-14]],'#6b4423',4);for(let x=10;x<len;x+=46)strokeLine([[x,-14],[x,0]],'#6b4423',3);ctx.restore();}
function g12Back(x0,x1,t){const S=g12,G=L.g12;if(!S)return;
 // hoja del portón entreabierta: se mueve con el viento ±2° en 4 s
 // y al acercarse la bandada se cierra (tira porton_cierre: 0 de canto … 5 cerrada; abierta = cuadro 1, como antes)
 if(G.hoja&&enCapa(G.hoja)){const h=G.hoja,A=ANI11.porton_cierre,k=S.hojaK||0;
  if(A&&ok(A.im)){const sc=h.h/262,fw=A.fw*sc,fh=A.fh*sc,e=1-(1-k)*(1-k),f=k>=1?5:Math.min(5,1+Math.floor(e*4.999)),sw=k>0?(k<1?Math.sin(k*Math.PI)*.03:0):.035*Math.sin(t*Math.PI*2/4);
   // portón de dos hojas: «ancho» = ancho del vano (0 = el hueco de la pared que termina en la bisagra); cada hoja cubre la mitad
   const hu=(ESC11.huecos||[]).find(q=>Math.abs(q[0]+q[2]-h.x)<40),Wo=h.ancho||(hu?hu[2]:0),sx=Wo?Math.min(1.2,Wo/2/fw):1;
   const leaf=(x,m,ph)=>{ctx.save();ctx.translate(x,h.y);ctx.rotate(m*(k>0?sw:.035*Math.sin(t*Math.PI*2/4+ph)));ctx.scale(m*sx,1);ctx.drawImage(A.im,f*A.fw,0,A.fw,A.fh,-fw,-2*sc,fw,fh);ctx.restore();};
   leaf(h.x,1,0);if(Wo)leaf(h.x-Wo,-1,1.7);
   if(k>0&&k<1&&Math.random()<.5){puff(h.x-fw*sx*e*.9,h.y+h.h,1,'#9a7a4a');if(Wo)puff(h.x-Wo+fw*sx*e*.9,h.y+h.h,1,'#9a7a4a');}}
  else{const w=h.h*ar11('porton_hoja')**-1*.42;ctx.save();ctx.translate(h.x,h.y);ctx.rotate(.035*Math.sin(t*Math.PI*2/4));art11('porton_hoja',-w,0,w,h.h);ctx.restore();}}
 // puerta al almacén de grano (salida al 1.3)
 if(escena12()&&enCapa(L.goal)){const g=L.goal,w=128,h=w*ar11('puerta_almacen');art11('puerta_almacen',g.x-w/2,g.y-h+4,w,h);}
 // horquillas: detrás de las montañas (solo asoman las puntas)
 for(const f of S.forks){if(!enCapa(f))continue;const base=f.base??0,sh=f.st==='warn'?(Math.random()-.5)*4:0,hgt=f.practice?28:40,top=base-hgt*f.out;
  const fr=f.st==='warn'?Math.floor(t*12)%2:f.st==='up'?(f.out<.6?2:3):f.st==='down'?(f.out>.4?4:5):0,hw=f.practice?70:88,hh=hw*ar11('horca');
  if(!anim11('horca',fr,f.x-hw/2+sh,base-hh*.72,hw,hh)){
  ctx.save();ctx.beginPath();ctx.rect(f.x-30,base-60,60,60);ctx.clip();ctx.strokeStyle='#aeb6bd';ctx.lineWidth=3;ctx.lineCap='round';ctx.beginPath();
  for(const d of[-12,-4,4,12]){ctx.moveTo(f.x+d,base+6);ctx.lineTo(f.x+d*1.05,top);}ctx.moveTo(f.x-13,base+6);ctx.lineTo(f.x+13,base+6);ctx.stroke();
  ctx.strokeStyle='#e8eef2';ctx.lineWidth=1;ctx.beginPath();for(const d of[-12,-4,4,12]){ctx.moveTo(f.x+d-1,top+8);ctx.lineTo(f.x+d*1.05-1,top+1);}ctx.stroke();ctx.restore();}
  if(f.st==='warn'){for(let i=0;i<2;i++)parts.push({x:f.x+(Math.random()-.5)*40+sh,y:base-4,vx:(Math.random()-.5)*60,vy:-80-Math.random()*60,r:2,life:0,max:.5,col:'#e2c46a'});}}
 // montañas de heno: el dibujo en tiras verticales para que se abolle donde aterriza un ave
 for(const m of S.montes){if(m.x>x1||m.x+m.w<x0||!enCapa(m))continue;const im=IMG11[m.art];if(!ok(im))continue;const W0=im.naturalWidth,H0=im.naturalHeight,by=m.y||0;
  if(!m.dents.length){ctx.drawImage(im,m.x,by-m.h,m.w,m.h+6);}
  else{const n=24;for(let i=0;i<n;i++){const xa=m.x+m.w*i/n,xc=xa+m.w/n/2;let dy=0;for(const d of m.dents)dy+=d.a*Math.max(0,1-Math.abs(xc-d.x)/40);
   ctx.drawImage(im,W0*i/n,0,W0/n+.5,H0,xa,by-m.h+dy,m.w/n+.6,m.h+6-dy);}}}
 // tobogán: tramos, tabla rota que cuelga del primer tramo y salida sobre la montaña
 for(const s of S.slides)if(enCapa(s)&&!s.rampa){if(s.art)tabla15(s,t);else rampa12(s.x0,s.y0,s.x1,s.y1);}
 const s0=S.slides[0]&&!S.slides[0].rampa&&!S.slides[0].art?S.slides[0]:null;if(s0&&enCapa(s0)){const sw=Math.sin(t*2)*.05+(chickens.some(c=>!c.dead&&c.g12on&&c.g12on.s===s0&&Math.abs(c.x-s0.x1)<60)?Math.sin(t*14)*.08:0);
  {const tw=58,th2=tw*ar11('tabla_rota'),ft=sw<-.06?2:sw<-.02?1:sw>.05?4:sw>.02?3:0;
   if(!anim11('tabla_rota',ft,s0.x1-tw/2+6,s0.y1-th2*.12,tw,th2)){ctx.save();ctx.translate(s0.x1-4,s0.y1+4);ctx.rotate(sw);art11('tabla_colgante',-20,-4,64,64*ar11('tabla_colgante'));ctx.restore();}}art11('astillas12',s0.x1-18,s0.y1-20,36,34);}
 const s1=S.slides[1];if(s1&&!s1.rampa&&enCapa(s1))art11('astillas12',s1.x0-14,s1.y0-24,32,30,true);
 // entrada bajo la trampilla y la trampilla (el saco asoma 0,6 s antes de caer)
 if(escena12()&&s0&&enCapa(s0)){const sp=L.cps[0];tile11('tobogan_tramo',sp.x-sp.w/2-20,sp.y-46,sp.w+40,56);
  const sk=S.saco&&S.saco.st==='peek',op=entry12?entry12.open:0;
  if(!(op>0&&anim11('trampilla',fr11('trampilla',op),sp.x-60,-985,120,70)))art11(sk?'trampilla_saco':'trampilla12',sp.x-60,-985,120,sk?84:70)||anim11('trampilla',5,sp.x-60,-985,120,70);
  if(P&&P.state==='intro'&&P.t>1.2&&P.key==='gato'){const k=Math.min(1,(P.t-1.2)/.6);ctx.save();ctx.fillStyle='#111';ctx.beginPath();ctx.ellipse(sp.x,-922+20*k,17,14,0,0,7);ctx.fill();
   ctx.beginPath();ctx.moveTo(sp.x-15,-930+20*k);ctx.lineTo(sp.x-10,-948+20*k);ctx.lineTo(sp.x-3,-933+20*k);ctx.moveTo(sp.x+15,-930+20*k);ctx.lineTo(sp.x+10,-948+20*k);ctx.lineTo(sp.x+3,-933+20*k);ctx.fill();
   ctx.fillStyle='#ffd23f';ell(sp.x-6,-922+20*k,2.6,3.2,0,'#ffd23f',0);ell(sp.x+6,-922+20*k,2.6,3.2,0,'#ffd23f',0);ctx.restore();}}
 // cubeta en polea: travesaño, rueda que gira según la altura, cuerda y cubeta que se mece al arrancar y frenar
 if(S.cub&&enCapa(S.cub)){const c=S.cub,cx=c.x+c.w/2,rw=40;if(!tile11('viga',cx-70,c.top-13,140,26)){ctx.fillStyle='#5a3a1e';ctx.fillRect(cx-70,c.top-13,140,26);}
  const bw=c.w+26,bh=bw*ar11('balde12'),hasB=!!(IMG11.balde12&&ok(IMG11.balde12));
  ctx.strokeStyle='#a07a40';ctx.lineWidth=3;rope11(cx,c.top+10,cx,hasB?c.y+16-bh+4:c.y-36,5);
  ctx.save();ctx.translate(cx,c.top+4);ctx.rotate(c.spin);art11('rueda12',-rw/2,-rw/2,rw,rw*ar11('rueda12'))||art11('rueda',-rw/2,-rw/2,rw,rw);ctx.restore();
  ctx.save();ctx.translate(cx,c.y-40);ctx.rotate(.052*c.tilt*Math.sin(t*12));if(hasB)art11('balde12',-bw/2,56-bh,bw,bh);else art11('carro_riel',-c.w/2-12,-16,c.w+24,(c.w+24)*ar11('carro_riel')*.86)||(ctx.fillStyle='#6b4423',ctx.fillRect(-c.w/2,10,c.w,40));ctx.restore();}
 // foso y pacas que ya son puente; marca punteada del destino de la paca 2 (mientras no esté ahí)
 if(S.foso&&enCapa(S.foso)){const F=S.foso;ctx.fillStyle='#120a05';ctx.fillRect(F.x,0,F.w,F.y);ctx.save();ctx.setLineDash([7,6]);ctx.strokeStyle='rgba(140,200,255,.7)';ctx.lineWidth=2;
  if(!S.fixed.some(f=>f.puente))ctx.strokeRect(F.x+6,-2,F.w-12,F.y-2);ctx.restore();}
 if(!S.foso||enCapa(S.foso))for(const f of S.fixed)anim11('paca_moja',f.art==='paca_mojada'?5:0,f.x-4,f.y-6,f.w+8,f.h+10)||art11(f.art||'paca_seca',f.x-2,f.y-4,f.w+4,f.h+6);
 for(const m of S.marcas){if(!enCapa(m))continue;if(boxes.some(b=>Math.abs(b.x-(m.x+m.w/2))<20&&Math.abs(b.y+b.h-(m.y+m.h))<6))continue;ctx.save();ctx.setLineDash([7,6]);ctx.strokeStyle='rgba(140,200,255,.75)';ctx.lineWidth=2;ctx.strokeRect(m.x,m.y,m.w,m.h);ctx.restore();}
 // gotera: grieta del techo, gotas y charco
 const Gt=G.gotera;if(Gt&&enCapa(Gt)){const w=Gt.x1-Gt.x0+40,sp=S.gota.splash||0,fc=sp>.25?3:sp>0?4:0,vw=130;
  if(!anim11('goteo_charco',fc,Gt.x0-20,-w*ar11('goteo_charco')*.62,w,w*ar11('goteo_charco')))art11('charco',Gt.x0-20,-14,w,Math.min(40,w*ar11('goteo_charco')));
  if(!anim11('goteo_viga',S.gota.t<.25?1:0,Gt.x-vw*.43,Gt.y-vw*ar11('goteo_viga')*.62,vw,vw*ar11('goteo_viga'))){ctx.fillStyle='#120a05';ctx.fillRect(Gt.x-10,Gt.y-6,20,8);}
  for(const d of S.gota.drops)art11('gota',d.x-4,d.y-10,8,16)||ell(d.x,d.y,2,4,0,'#bfe3ff',0);}
 // pajar: repisa con rollos y rampa hacia la torre
 if(S.rollos&&enCapa(S.rollos)){const[x0,y0,x1,y1]=S.rollos.ramp;ctx.save();ctx.translate(x1,y1);ctx.rotate(Math.atan2(y0-y1,x0-x1));if(!tile11('tabla_sana',0,-8,Math.hypot(x0-x1,y0-y1),16)){ctx.fillStyle='#6b4423';ctx.fillRect(0,-6,Math.hypot(x0-x1,y0-y1),12);}ctx.restore();
  if(S.rollos.warn)ctx.translate((Math.random()-.5)*3,0);}
 if(S.rollos&&S.rollos.warn)ctx.setTransform(ctx.getTransform());
 // cepos: abiertos, cerrando y cerrados; brillo metálico cada pocos segundos
 for(const p of S.cepos){if(!enCapa(p))continue;const w2=66,h2=w2*ar11('cepo2'),f2=p.st==='open'?(p.glint<.3?1:0):p.st==='shut'?(p.t<.08?2:3):(p.t>2.6?5:4);
  const py=p.y||0;if(anim11('cepo2',f2,p.x-w2/2,py-h2+5,w2,h2))continue;
  const w=50,f=p.st==='open'?0:p.st==='shut'?Math.min(2,Math.floor(p.t/.1)):2,h=w*.62;anim11('cepo',f,p.x-w/2,py-h+4,w,h)||art11(['cepo_abierto','cepo_cerrando','cepo_cerrado'][f],p.x-w/2,py-h+4,w,h);
  if(p.st==='open'&&p.glint<.35){ctx.save();ctx.globalCompositeOperation='lighter';ctx.globalAlpha=Math.sin(p.glint/.35*Math.PI);art11('destello',p.x-4,py-36,24,24);ctx.restore();}}
 // contrapeso: travesaño, dos ruedas, cuerdas tensas, traba (gira y cae al soltarla) con su cuerda, paca y Fara
 if(S.cwt&&enCapa(S.cwt.A)){const C=S.cwt,[b0,b1,by]=C.bar,A=C.A,B=C.B,ax=A.x+A.w/2,bx=B.x+B.w/2;if(!tile11('viga',b0,by-13,b1-b0,26)){ctx.fillStyle='#5a3a1e';ctx.fillRect(b0,by-13,b1-b0,26);}
  ctx.strokeStyle='#a07a40';ctx.lineWidth=3;rope11(ax-30,by+14,A.x+8,A.y,5);rope11(ax+30,by+14,A.x+A.w-8,A.y,5);rope11(bx,by+14,bx,B.y+4,6);rope11(ax+22,by-8,bx-22,by-8,4);
  for(const[wx,sp]of[[ax,C.spin],[bx,-C.spin]]){ctx.save();ctx.translate(wx,by);ctx.rotate(sp);art11('rueda12',-22,-22,44,44*ar11('rueda12'))||art11('rueda',-20,-20,40,40);ctx.restore();}
  art11('plataforma_polea',A.x-6,A.y-4,A.w+12,26)||art11('plat_colgante12',A.x-6,A.y-30,A.w+12,48);
  const ph=B.w*ar11('paca_contrapeso');art11('paca_contrapeso',B.x-6,B.y+64-ph,B.w+12,ph);
  if(C.st==='run'&&Math.abs(B.dy)>.01&&Math.random()<.3)parts.push({x:bx+(Math.random()-.5)*50,y:B.y+60,vx:(Math.random()-.5)*40,vy:30,r:2,life:0,max:.7,col:'#e2c46a'});
  const Cu=C.cuerda,tx=B.x+B.w+6,ty=C.st==='locked'?B.y+10:B.y+10+Math.min(1,C.trabaT/.3)*40;ctx.strokeStyle='#a07a40';if(C.st==='locked')rope11(tx+10,ty+20,Cu.x,Cu.y,4);
  const fT=C.st==='locked'?(C.rel>0?1+Math.floor(t*8)%2:0):2+Math.min(3,Math.floor(C.trabaT/.12)),tw=52;
  if(!anim11('traba12',fT,B.x+B.w-4,B.y-8,tw,tw*ar11('traba12'))){
  ctx.save();ctx.translate(tx+16,ty+14);ctx.rotate(C.st==='locked'?0:Math.min(1,C.trabaT/.3)*1.6);ctx.globalAlpha=C.st==='locked'?1:Math.max(0,1-C.trabaT/1.2);art11('traba',-18,-14,36,36*ar11('traba'));ctx.restore();}
  if(C.st==='locked'){ell(Cu.x,Cu.y,6,8,0,'#7a5a3a',1.5);if(inGame())hudText(C.rel>0?'¡Aguanten la cuerda!':'Traba: anclarse junto a la cuerda',Cu.x,Cu.y-24,13,'#ffe08a','center');if(C.rel>0){rr(Cu.x-24,Cu.y+14,48,6,3);ctx.fillStyle='#3a1410';ctx.fill();rr(Cu.x-24,Cu.y+14,48*Math.min(1,C.rel/3),6,3);ctx.fillStyle='#9cff8a';ctx.fill();}}
  const F=C.fara;if(F){const w=86;
   if(F.st==='sleep'){art11('fara_dormida',F.x-w/2,F.y-w*ar11('fara_dormida')+6,w,w*ar11('fara_dormida'));hudText('z z',F.x+28,F.y-40+Math.sin(t*2)*4,15,'#cfe3ff','center');}
   else if(F.st==='warn')art11('fara_despierta',F.x-w/2,F.y-w*ar11('fara_despierta')+6,w,w*ar11('fara_despierta'));
   else if(F.st==='pull'){const fw=70,fh=fw*ar11('fara_colgada');art11('fara_colgada',bx-fw/2+30,by-14,fw,fh);if(inGame())hudText('¡Todos: anclarse + jalar!',ax,A.y-70,14,'#ff9a7a','center');}
   else{const fw=w,fh=fw*ar11('fara_despierta');ctx.save();ctx.translate(F.fx,F.fy);if(F.st==='fall')ctx.rotate(F.t*9);art11('fara_despierta',-fw/2,-fh+6,fw,fh);ctx.restore();
    if(F.st==='stun')for(let i=0;i<3;i++){const a=t*4+i*2.1;poly(STAR.map(([x,y])=>[x+F.fx+Math.cos(a)*26,y+F.fy-46+Math.sin(a)*7]),'#fff3a0',1.5);}}}}
 // sacos colgantes (plataformas): cuerda desde el techo y el saco sobre su tablón
 for(const s of S.sacos){if(!enCapa(s))continue;const w=100,h=w*ar11('saco_colgante'),ax=s.x+s.w/2,ay=s.y;ctx.strokeStyle='#a07a40';ctx.lineWidth=3;
  const A=ANI11.saco_balanceo;if(A&&ok(A.im)){const fs=s.th<-.1?2:s.th<-.03?1:s.th>.1?5:s.th>.03?4:0,k0=.15,sc=135/A.fw,dw=A.fw*sc,dh=A.fh*(1-k0)*sc,yt=ay-dh*.8;
   rope11(s.px,s.py,ax,yt+2,6);ctx.drawImage(A.im,fs*A.fw,A.fh*k0,A.fw,A.fh*(1-k0),ax-dw/2,yt,dw,dh);continue;}
  rope11(s.px,s.py,ax-Math.sin(s.th)*h*.55,ay-Math.cos(s.th)*h*.55,6);ctx.save();ctx.translate(ax,ay);ctx.rotate(-s.th);art11('saco_colgante',-w/2,-h*.6,w,h);ctx.restore();}
 // cuerdas colgantes de la viga (se balancean solas; la del ave que se colgó va hasta ella)
 for(const r of S.cuerdas){if(!enCapa(r))continue;
  if(r.gone>0){art11('anclaje14',r.x-14,r.y-14,28,28);const u=4-r.gone;if(u<1.2){const yy=r.y+r.len+u*u*500;ctx.save();ctx.globalAlpha=1-u/1.2;ctx.translate(r.x,yy);ctx.rotate(u*6);art11('gancho_suelta15',-9,-22,18,44);ctx.restore();}continue;}
  if(r.riel&&r.x0!=null){const rw=r.riel+120;art11('riel_largo14',r.x0-60,r.y-22,rw,Math.min(30,rw*ar11('riel_largo14')))||(ctx.fillStyle='#5b6670',ctx.fillRect(r.x0-60,r.y-14,rw,8));}
  if(r.art){art11('anclaje14',r.x-14,r.y-14,28,28)||ell(r.x,r.y,8,8,0,'#6d7680',2);} // anclaje con su brillo verde (Pollo Alpinista)
  else art11('ancla_viga',r.x-40,r.y-30,80,80*ar11('ancla_viga'));let ex,ey;
  if(r.who&&r.who.swing12){ex=r.who.x;ey=r.who.y-6;const len=Math.hypot(ex-r.x,ey-r.y),fu=r.len;ctx.save();ctx.setLineDash([3,7]);ctx.strokeStyle='rgba(120,220,120,.55)';ctx.lineWidth=2;ctx.beginPath();ctx.arc(r.x,r.y,fu,Math.PI/2-1.1,Math.PI/2+1.1);ctx.stroke();ctx.restore();void len;}
  else{ex=r.x+r.len*Math.sin(r.th);ey=r.y+r.len*Math.cos(r.th);
   if(chickens.some(c=>!c.dead&&Math.hypot(c.x-ex,c.y-ey)<260)){ctx.save();ctx.setLineDash([3,7]);ctx.strokeStyle='rgba(120,220,120,.45)';ctx.lineWidth=2;ctx.beginPath();ctx.arc(r.x,r.y,r.len,Math.PI/2-.9,Math.PI/2+.9);ctx.stroke();ctx.restore();}}
  if(r.art){const n=Math.max(3,Math.floor(Math.hypot(ex-r.x,ey-r.y)/11));for(let i=0;i<n;i++){const u=(i+.5)/n;ell(r.x+(ex-r.x)*u,r.y+8+(ey-r.y-8)*u,i%2?2.6:4.2,i%2?5:3.4,Math.atan2(ex-r.x,ey-r.y),'#7d858d',1.2);}
   if(!r.who){ctx.save();ctx.translate(ex,ey);ctx.rotate(-Math.atan2(ex-r.x,ey-r.y));ctx.strokeStyle='#5b636b';ctx.lineWidth=5;ctx.beginPath();ctx.arc(0,9,9,-Math.PI*.1,Math.PI*1.15);ctx.stroke();ctx.strokeStyle='#aab2ba';ctx.lineWidth=2;ctx.stroke();ctx.restore();}continue;}
  ctx.strokeStyle='#a07a40';ctx.lineWidth=3;rope11(r.x,r.y+8,ex,ey,6);if(!r.who){ell(ex,ey,5,7,0,'#a07a40',1.5);}}
 // lámpara colgante: cuerda corta desde la viga; la bombilla parpadea más fuerte en los extremos del balanceo
 if(S.lamp&&enCapa(S.lamp)){const lp=S.lamp,[lx,ly]=lampPos12(),w=40,h=w*ar11('lampara_balanceo');ctx.save();ctx.translate(lp.x,lp.y);ctx.rotate(-lp.th);art11('lampara_balanceo',-w/2,-4,w,h)||art11('lampara_colgante',-w/2,-4,w,w*ar11('lampara_colgante'));ctx.restore();void lx;void ly;}}
function g12Front(t){const S=g12;if(!S)return;
 for(const m of movers)if(m.ax&&enCapa(m)){{const w2=m.w+40,h2=w2*ar11('carro12'),fc=Math.floor((m.t*1.5)%6);if(anim11('carro12',fc,m.x+m.w/2-w2/2,m.y-h2*.6,w2,h2))continue;}
  const w=m.w+60,h=w*ar11('carro_riel');ctx.save();ctx.translate(m.x+m.w/2,m.y+4);ctx.rotate(.07*Math.sin(m.t*Math.PI*2/m.period*2));art11('carro_riel',-w/2,-h*.55,w,h);ctx.restore();}
 // saco rodando y su asomada por la trampilla
 if(!CAPA&&S.saco&&(S.saco.st==='roll'||S.saco.st==='fall')){const s=S.saco;ctx.save();ctx.translate(s.x,s.y);ctx.rotate(s.rot);art11('saco_rodante',-24,-24,48,48)||ell(0,0,22,22,0,'#c9a97a',2);ctx.restore();}
 // rollos de heno
 if(S.rollos&&enCapa(S.rollos)){const r=S.rollos.r||26;for(const o of S.rollos.list){const d=r*2.25,fr=Math.floor(Math.abs(o.rot)/(Math.PI*2)*6);if(anim11('rollo2',fr,o.x-d/2,o.y+r-d*ar11('rollo2'),d,d*ar11('rollo2')))continue;
   ctx.save();ctx.translate(o.x,o.y);ctx.rotate(o.rot);art11('rollo',-r,-r,r*2,r*2)||ell(0,0,r,r,0,'#e2c46a',2);ctx.restore();}
  if(S.rollos.warn){const[x0,y0]=S.rollos.ramp,r2=r;ctx.save();ctx.translate(x0+20+(Math.random()-.5)*4,y0-r2);art11('rollo',-r2,-r2,r2*2,r2*2);ctx.restore();}}
 // aves hundidas en el heno: un montón de paja delante (solo se ven la cabeza y la cresta)
 if(!CAPA)for(const c of chickens){if(c.dead||!c.held12)continue;const h=c.held12;
  if(h.k==='heno'||h.k==='pozo'){const w=78;art11('paja_monton',c.x-w/2,h.y-w*ar11('paja_monton')*.62,w,w*ar11('paja_monton'));
   if(inGame())hudText(h.k==='pozo'?(N===1?'¡Machaca saltar! ':'¡Jalen! ')+Math.max(0,2-h.t).toFixed(1)+' s':(N===1?'¡Machaca saltar!':'¡Jalen la cuerda!'),c.x,c.y-56,13,'#ffcf3f','center');}
  else if(h.k==='cepo'||h.k==='cayado'){if(inGame())hudText((N===1?'¡Machaca saltar!':'¡Jalen la cuerda!'),c.x,c.y-56,13,'#ffcf3f','center');}}
 if(!CAPA)for(const c of chickens)if(!c.dead&&!c.held12&&(c.st12||0)>1)hudText(c.g12on&&c.g12on.blando==='grano'?'¡Se hunde! Salgan del grano':'¡Muévete!',c.x,c.y-56,13,'#ffcf3f','center');
 // Don Ramiro: cono de su linterna, el cayado y su figura (con las animaciones de perseguidor si ya están)
 if(S.ram&&enCapa(S.ram)){const Rm=S.ram,K=CHASERS.granjero,k=ramCone12();
  ctx.save();ctx.globalCompositeOperation='lighter';const g=ctx.createRadialGradient(k.ox,k.oy,4,k.ox,k.oy,k.len);g.addColorStop(0,'rgba(255,236,160,.42)');g.addColorStop(1,'rgba(255,236,160,0)');
  ctx.fillStyle=g;ctx.beginPath();ctx.moveTo(k.ox,k.oy);ctx.arc(k.ox,k.oy,k.len,k.a-k.half,k.a+k.half);ctx.closePath();ctx.fill();ctx.restore();
  const hk=chickens.find(c=>!c.dead&&c.held12&&c.held12.k==='cayado');if(hk)strokeLine([[Rm.x+Rm.face*24,-100],[hk.x,hk.y-4]],'#8a5a2e',4);
  const p={key:'granjero',x:Rm.x,y:0,vx:Rm.vx,vy:0,face:Rm.face,grounded:true,K,w:K.w,h:K.h,state:Rm.st==='hook'?'windup':Rm.st==='sorpresa'?'stun':'chase',t:Rm.t,walk:Rm.x*.06,lT:.6};
  const an=chaserAnim(K);ctx.save();ctx.translate(Rm.x,0);ell(0,-1,K.w*.6,6,0,'rgba(20,12,6,.35)',0);if(an)drawChaserAnim(p,t,an);else drawHuman(p,t);ctx.restore();
  hudText(K.name,Rm.x,-K.h-30,13,'#ffd0c4','center');if(Rm.st==='sorpresa')hudText('¡Ajá!',Rm.x,-K.h-52,20,'#ff6b4a','center');
  for(const c of chickens)if(c.lit12>0&&!c.dead)hudText('!',c.x,c.y-56,26,'#ff6b4a','center');}
 // luz de la lámpara colgante (una franja que se mueve con el balanceo)
 if(S.lamp&&enCapa(S.lamp)){const lp=S.lamp,[lx,ly]=lampPos12(),ext=Math.abs(lp.th)>lp.amp*.85,fl=ext?.55+.45*Math.random():1;ctx.save();ctx.globalCompositeOperation='lighter';
  const a=Math.PI/2-lp.th,g=ctx.createRadialGradient(lx,ly,4,lx,ly,520);g.addColorStop(0,'rgba(255,225,150,'+(.34*fl)+')');g.addColorStop(1,'rgba(255,225,150,0)');ctx.fillStyle=g;
  ctx.beginPath();ctx.moveTo(lx,ly);ctx.arc(lx,ly,520,a-.2,a+.2);ctx.closePath();ctx.fill();ell(lx,ly+4,8*fl,8*fl,0,'rgba(255,240,190,.9)',0);ctx.restore();}
 // polvo de heno: motas doradas que suben despacio sobre cada montaña
 if(!CAPA){ctx.save();ctx.globalCompositeOperation='lighter';for(const m of S.montes){const n=Math.round(m.w/22);for(let i=0;i<n;i++){const u=Math.abs(Math.sin(i*12.9898+m.x)*43758.5453)%1,sp=8+u*10,
  x=m.x+u*m.w+Math.sin(t*.7+i)*10,top=(m.y||0)-m.h-140,y=(m.y||0)-((t*sp+i*53)%(m.h+150));if(y<top)continue;ctx.globalAlpha=.28+.25*Math.sin(t*2+i);ell(x,y,1.3,1.3,0,'#ffd98a',0);}}
 ctx.restore();ctx.globalAlpha=1;}}
// luz del 1.2: linterna de Don Ramiro, lámpara colgante, exterior por el portón y el destello de los relámpagos
function g12Light(g,hole,sx,sy,k){const S=g12;if(!S)return;
 if(S.ram){const c=ramCone12(),X=sx(c.ox),Y=sy(c.oy),len=c.len*k,gr=g.createRadialGradient(X,Y,4,X,Y,len);gr.addColorStop(0,'rgba(0,0,0,.95)');gr.addColorStop(1,'rgba(0,0,0,.1)');g.fillStyle=gr;g.beginPath();g.moveTo(X,Y);g.arc(X,Y,len,c.a-c.half,c.a+c.half);g.closePath();g.fill();hole(c.ox,c.oy,70,.8);}
 if(S.lamp){const[lx,ly]=lampPos12(),a=Math.PI/2-S.lamp.th,X=sx(lx),Y=sy(ly),len=520*k,gr=g.createRadialGradient(X,Y,4,X,Y,len);gr.addColorStop(0,'rgba(0,0,0,.9)');gr.addColorStop(1,'rgba(0,0,0,.05)');g.fillStyle=gr;g.beginPath();g.moveTo(X,Y);g.arc(X,Y,len,a-.22,a+.22);g.closePath();g.fill();hole(lx,ly,90,.8);}
 for(const h of ESC11.huecos||[])hole(h[0]+h[2]/2,h[1]+h[3]/2,Math.max(h[2],h[3])*.7,.35+(S.flash>0?.6:0));
 if(S.flash>0){g.fillStyle='rgba(0,0,0,'+(.45*Math.min(1,S.flash/.4))+')';g.fillRect(0,0,g.canvas.width,g.canvas.height);}}
/* ---------- 1.3 Almacén de Grano (mapa ampliado y Guía de producción paso a paso 1.3) ----------
   Se activa con L.g13. Usa L.g11 (arte, capas de fondo, decoración, oscuridad, objetos dorados) y L.g12 con soloMec
   (montones de grano blandos = montes, rampas caminables = slides con rampa, cepos, saco colgante, gancho = cuerda).
   El arte sale de tools/escenarios/preparar_escenario.py 1.3 -> escenarios/1.3 Almacén de Grano/juego/escena.js
   (window.ESC_1_3) y se junta con el del 1.1 y el 1.2 (las claves del 1.3 mandan).
   A sacos y polea · B tolvas (chorro de grano), montones que hunden, cepo y cinta transportadora · C rampas con barriles,
   tronco péndulo y Pisco · D elevadores, estantes con frascos, gancho y Doña Clemencia (rodillos) · E sierras (de mesa,
   vertical y de riel), escalinata de cajas, puente con la caja del huevo dorado y la escalera de salida. */
let g13=null;
const escena13=Lv=>{Lv=Lv||L;return !!(Lv&&Lv.g13&&!Lv.g13.soloMec);};
function g13Make(){const G=L.g13,S={t:0};
 S.tolvas=(G.tolvas||[]).map(o=>({...o,t:o.fase||0,k:0,warn:false}));
 S.cintas=(G.cintas||[]).map(o=>({...o,dx:0,dy:0,off:0}));
 S.barriles=(G.barriles||[]).map(o=>({...o,t:(o.period||4)-(o.primero??1.5),list:[]}));
 S.troncos=(G.troncos||[]).map(o=>({...o,th:0,om:0,t:o.fase||0}));
 S.sierras=(G.sierras||[]).map(o=>({...o,t:o.fase||0,bx:o.x??o.x0,by:o.y??o.y0}));
 S.frascos=(G.frascos||[]).map(o=>({...o,st:'ok',t:0,fx:o.x,fy:o.y,vy:0,rot:0}));
 const C=G.clemencia;S.clem=C?{...C,x:C.x0+80,face:1,st:'walk',t:0,cd:C.cada||3,tx:null}:null;
 return S;}
// cinta transportadora: sólida; la que está encima avanza con la banda (ref.dx, como las plataformas móviles)
function g13Solids(a){const S=g13;if(!S)return;for(const c of S.cintas)a.push({x:c.x,y:c.y,w:c.w,h:16,t:'wood',ref:c,anc:1});
 for(const f of S.frascos)if(f.solido&&f.st==='ok'){const w=f.w||28,h=f.h||w*ar11(f.art||'frasco13');a.push({x:f.x-w/2,y:f.y-h,w,h:f.solido===2?Math.min(16,h):h,t:'g11'});}}
// alto del chorro de una tolva: desde la boca hasta lo primero que haya debajo (montón de grano, pasarela o piso)
// el chorro es una pieza aparte de la tolva: cx,cy = corrimiento de su punta respecto de la boca, cw = ancho del dibujo
const chorro13=o=>{const w=o.w||(o.chica?90:150);return{x:o.x+(o.cx||0),y:o.y+(o.cy||0),w:o.cw||Math.round(w*.95)};};
const FIN13=new WeakMap(); // el alto calculado no se guarda en los datos del nivel (en el editor se recalcula siempre)
const chorroFin13=o=>{if(o.fin!=null)return o.fin;if(state!=='edit'&&FIN13.has(o))return FIN13.get(o);const q=chorro13(o),v=groundBelow(q.x,q.y+8,1400)??0;FIN13.set(o,v);return v;};
function g13Move(dt){const S=g13;if(!S)return;S.t+=dt;
 for(const c of S.cintas){c.dx=c.quieto?0:(c.v||-80)*dt;c.dy=0;c.off+=c.dx;}
 for(const s of S.sierras){if(!s.quieto)s.t+=dt;const P0=s.period||2;
  if(s.k==='vertical'){const u=.5-.5*Math.cos(s.t*Math.PI*2/P0);s.bx=s.x;s.by=s.y0+(s.y1-s.y0)*u;}
  else if(s.k==='riel'||s.k==='ranura'){const v=(s.t/P0)%2,u=v<1?v:2-v,e=u*u*(3-2*u);s.bx=s.x0+(s.x1-s.x0)*e;s.by=s.y;}
  // sierra de techo (1.4): espera arriba, «clic» 0,4 s antes (aviso con sombra), baja rápido, se queda y sube
  else if(s.k==='techo'){const u=(s.t%P0)/P0,w0=.5,b0=w0+.12,h0=b0+.14;let e;if(u<w0)e=0;else if(u<b0){const k=(u-w0)/(b0-w0);e=k*k;}else if(u<h0)e=1;else{const k=(u-h0)/(1-h0);e=1-k*(2-k);}
   s.warn=u<w0&&u>w0-.4/P0;s.bx=s.x;s.by=s.y0+(s.y1-s.y0)*e;}
  else{s.bx=s.x;s.by=s.y??0;}}
 for(const o of S.troncos){if(!o.quieto)o.t+=dt;const P0=o.period||2.5,amp=o.amp??.61,th=amp*Math.sin(o.t*Math.PI*2/P0);o.om=(th-o.th)/dt;o.th=th;}}
// tronco colgante (vertical, como un saco de boxeo): cuerda de «len» hasta su punta de arriba y el tronco de «largo» debajo
const troncoPos13=o=>{const s=Math.sin(o.th),c=Math.cos(o.th),L2=o.largo||160;return[o.px+o.len*s,o.py+o.len*c,o.px+(o.len+L2)*s,o.py+(o.len+L2)*c];};
function g13Update(dt){const S=g13;if(!S)return;
 const vivo=c=>!c.dead&&!c.caught&&!c.carriedBy;
 // tolvas: abiertas «abierta» s y cerradas «cerrada» s; 0,6 s antes de abrir gotea grano (aviso). La grande arrastra
 // hacia abajo a quien cruce el chorro (al montón de grano); la chica, sobre la pasarela, empuja hacia atrás y aturde 0,5 s
 for(const o of S.tolvas){o.t+=dt;const A0=o.abierta??3,C0=o.cerrada??2,u=o.t%(A0+C0),open=u<A0;o.k=clamp(o.k+(open?dt:-dt)/.25,0,1);
  o.warn=!open&&u>A0+C0-.6;const q=chorro13(o),y1=chorroFin13(o),hw=q.w*.2*o.k;
  if(o.warn&&Math.random()<dt*20)parts.push({x:q.x+(Math.random()-.5)*10,y:q.y+4,vx:0,vy:120,r:1.6,life:0,max:.5,col:'#f2c230'});
  if(o.k>.4&&Math.random()<dt*30)parts.push({x:q.x+(Math.random()-.5)*hw*2,y:y1-2,vx:(Math.random()-.5)*160,vy:-60-Math.random()*90,r:1.8,life:0,max:.45,col:'#f2c230'});
  if(o.k<.5)continue;
  for(const c of chickens){if(!vivo(c)||pin(c)||Math.abs(c.x-q.x)>hw+R*.6||c.y<q.y||c.y>y1)continue;
   if(o.chica){if((c.hitT13||0)>playTime)continue;c.hitT13=playTime+.9;const b=o.empuja||-1;c.vx=b*340;c.vy=-200;c.grounded=false;c.dizzyT=.5;c.climb=false;c.grab=null;
    pop(c.x,c.y-44,'¡Chorro de grano!','#ffcf3f');rumble(c,120,.4);puff(c.x,c.y,5,'#f2c230');}
   else{c.vy=Math.max(c.vy,380)+1800*dt;c.vx*=Math.exp(-dt*5);c.flapping=false;c.climb=false;c.grab=null;
    if((c.hitT13||0)<playTime){c.hitT13=playTime+1.2;pop(c.x,c.y-44,'¡El chorro te arrastra!','#ffcf3f');rumble(c,160,.5);}}}}
 // barriles: salen cada «period» s (aviso 1 s antes: el lanzador se tambalea), ruedan por las rampas y el piso
 // y se rompen al chocar o al frenarse; a quien atropellan lo lanzan
 for(const B of S.barriles){if(!B.quieto)B.t+=dt;const P0=B.period||4,r=B.r||22;B.warn=B.t>P0-1;
  if(B.t>P0){B.t=0;B.list.push({x:B.x,y:B.y-r,vx:(B.dir||1)*60,vy:0,rot:0,t:0,st:'roll'});}
  for(const o of B.list){o.t+=dt;if(o.st==='rompe'){if(o.t>.7)o.st='gone';continue;}
   o.vy+=G*dt;o.x+=o.vx*dt;o.y+=o.vy*dt;const gy=groundBelow(o.x,o.y,r+26);
   if(gy!==null&&o.y+r>=gy&&o.vy>=0){o.y=gy-r;o.vy=0;const ga=groundBelow(o.x-6,gy-30,60)??gy,gb=groundBelow(o.x+6,gy-30,60)??gy,sl=(gb-ga)/12;
    o.vx+=G*.55*sl/Math.hypot(1,sl)*dt;o.vx*=Math.exp(-dt*(Math.abs(sl)<.05?.9:.15));const vm=B.vmax||(B.lento?150:280);o.vx=clamp(o.vx,-vm,vm);}
   o.rot+=o.vx*dt/r;
   const pared=staticSolids().some(s=>s.t!=='ground'&&o.x+Math.sign(o.vx)*(r+2)>s.x&&o.x+Math.sign(o.vx)*(r+2)<s.x+s.w&&o.y>s.y+4&&o.y<s.y+s.h);
   if(pared||(o.t>1.2&&Math.abs(o.vx)<22)||o.t>14||o.y>700||(B.fin!=null&&(o.x-B.fin)*(B.dir||1)>0)){o.st='rompe';o.t=0;puff(o.x,o.y+r,10,'#c9a97a');
    for(let q=0;q<10;q++)parts.push({x:o.x,y:o.y,vx:(Math.random()-.5)*260,vy:-120-Math.random()*160,r:2.2,life:0,max:.8,col:q%2?'#8a5a2e':'#f2c230'});
    noise(50,'¡Crac!');stunFaunaNear(o.x,o.y,300,4,'¡Grano! Se distrae');continue;}
   if(Math.abs(o.vx)>40)for(const c of chickens){if(!vivo(c)||pin(c)||(c.hitB13||0)>playTime)continue;if(Math.hypot(c.x-o.x,c.y-o.y)<R+r){c.hitB13=playTime+.9;
    c.vx=Math.sign(o.vx)*560;c.vy=-360;c.grounded=false;c.dizzyT=.9;c.climb=false;c.grab=null;pop(c.x,c.y-44,'¡Barrilazo!','#ffb3a3');rumble(c,160,.6);puff(c.x,c.y,6,'#c9a97a');}}}
  B.list=B.list.filter(o=>o.st!=='gone');}
 // tronco colgante: péndulo de ±35°; golpea y lanza en la dirección en que va
 for(const o of S.troncos){const[ax,ay,bx,by]=troncoPos13(o),w=(o.w||46)/2,vx=(o.len+(o.largo||160)/2)*o.om*Math.cos(o.th),dx=bx-ax,dy=by-ay,d2=dx*dx+dy*dy;
  for(const c of chickens){if(!vivo(c)||pin(c)||(c.hitL13||0)>playTime)continue;const u=clamp(((c.x-ax)*dx+(c.y-ay)*dy)/d2,0,1);if(Math.hypot(c.x-ax-dx*u,c.y-ay-dy*u)<w+R*.8){c.hitL13=playTime+1;
   c.vx=(Math.sign(vx)||1)*520;c.vy=-300;c.grounded=false;c.dizzyT=1;c.climb=false;c.grab=null;pop(c.x,c.y-44,'¡Troncazo!','#ffb3a3');rumble(c,180,.6);puff(c.x,c.y,6,'#8a5a2e');}}}
 // sierras: tocarlas es perder (vertical sube y baja, la de riel va y viene, la de mesa no se mueve)
 for(const s of S.sierras){const r=s.r||(s.k==='mesa'?30:26);
  for(const c of chickens){if(!vivo(c)||c.dead)continue;let hit;
   if(s.k==='mesa')hit=Math.abs(c.x-s.bx)<(s.w||90)*.32&&c.y+R>s.by-36&&c.y<s.by;
   else if(s.k==='ranura')hit=c.y<s.by+4&&Math.hypot(c.x-s.bx,c.y-s.by)<r+R*.6;
   else hit=Math.hypot(c.x-s.bx,c.y-s.by)<r+R*.7;
   if(hit){for(let q=0;q<12;q++)parts.push({x:c.x,y:c.y,vx:(Math.random()-.5)*300,vy:-100-Math.random()*200,r:2,life:0,max:.7,col:'#ffd27a'});pop(c.x,c.y-60,'¡La sierra!','#ff6b4a');kill(c);return;}}}
 // frascos de los estantes: si un ave los roza se caen y se rompen; el ruido atrae a Doña Clemencia
 for(const f of S.frascos){f.t+=dt;
  if(f.st==='ok'){if(!f.quieto)for(const c of chickens)if(vivo(c)&&Math.abs(c.x-f.x)<16+R*.6&&c.y+R>f.y-44&&c.y-R<f.y&&Math.abs(c.vx)+Math.abs(c.vy)>60){f.st='cae';f.t=0;f.vy=-60;f.dir=Math.sign(c.vx)||1;pop(f.x,f.y-50,'¡Cuidado, el frasco!','#ffcf3f');break;}}
  else if(f.st==='cae'){f.vy+=G*dt;f.fy+=f.vy*dt;f.fx+=f.dir*50*dt;f.rot+=f.dir*6*dt;const g=groundBelow(f.fx,f.fy-8,30);
   if(g!==null&&f.fy>=g&&f.vy>0){f.fy=g;f.st='roto';f.t=0;shake=Math.max(shake,3);noise(90,'¡CRASH!');pop(f.fx,g-40,'¡CRASH!','#ff9a7a');
    for(let q=0;q<10;q++)parts.push({x:f.fx,y:g-6,vx:(Math.random()-.5)*240,vy:-100-Math.random()*150,r:2,life:0,max:.6,col:'#8ccf7a'});
    const C=S.clem;if(C&&f.fx>C.x0-300&&f.fx<C.x1+300){C.st='corre';C.tx=clamp(f.fx,C.x0,C.x1);C.t=0;pop(C.x,-210,'¡¿Quién anda ahí?!','#ff9a7a');}}}}
 // Doña Clemencia: patrulla el piso entre x0 y x1; cada «cada» s lanza el rodillo a un ave de los estantes bajos o
 // medios (los de arriba están a salvo); corre al ruido de un frasco roto y se queda mirando
 const C=S.clem;if(C){C.t+=dt;C.cd-=dt;const sp=C.st==='corre'?210:72;
  if(C.st==='walk'){C.x+=C.face*sp*dt;if(C.x<C.x0||C.x>C.x1){C.x=clamp(C.x,C.x0,C.x1);C.st='gira';C.t=0;}}
  else if(C.st==='gira'){if(C.t>.9){C.face=-C.face;C.st='walk';C.t=0;}}
  else if(C.st==='corre'){const d=C.tx-C.x;C.face=Math.sign(d)||C.face;C.x+=Math.sign(d)*Math.min(Math.abs(d),sp*dt);if(Math.abs(d)<4){C.st='mira';C.t=0;}}
  else if(C.st==='mira'){if(C.t>2.2){C.st='walk';C.t=0;}}
  else if(C.st==='prepara'){if(C.t>.45){C.st='lanza';C.t=0;const tg=chickens[C.tg];
    if(tg&&!tg.dead){const sx=C.x+C.face*30,sy=-120,T=.65,g=1400;projs.push({kind:'rodillo',enemy:1,x:sx,y:sy,vx:(tg.x-sx)/T,vy:(tg.y-sy-.5*g*T*T)/T,g,t:0,rot:0});}}}
  else if(C.st==='lanza'){if(C.t>.55){C.st='walk';C.t=0;}}
  if(C.cd<=0&&(C.st==='walk'||C.st==='mira')&&state==='play'&&!(g11&&g11.grace>0)){
   let best=null,bd=1e9;for(const c of chickens){if(!vivo(c)||c.y<(C.alto??-330)||c.y>-10||c.x<C.x0-80||c.x>C.x1+80)continue;const d=Math.abs(c.x-C.x);if(d<560&&d<bd){bd=d;best=c;}}
   if(best){C.st='prepara';C.t=0;C.tg=best.i;C.face=Math.sign(best.x-C.x)||C.face;C.cd=C.cada||3;pop(C.x,-215,'¡Fuera de mi despensa!','#ff9a7a');}else C.cd=.4;}}}
/* IA del 1.3: los compañeros no se quedan quietos en el grano */
function g13Bot(c,ld,k,b){return false;}
/* ---------- dibujo del 1.3 ---------- */
// chorro de grano continuo: una franja que se repite sin costuras (sale del cuerpo del cuadro lleno, sin el montón de
// abajo) y se desliza hacia abajo; el montón (salpicadura) se dibuja una sola vez donde cae
let chorroTex13=null;
function chorroTex(){if(chorroTex13)return chorroTex13;const A=ANI11.grano_chorro;if(!A||!ok(A.im))return null;
 const fw=A.fw,fh=A.fh,y0=Math.round(fh*.08),hh=Math.round(fh*.34),sx=Math.min(2,A.n-1)*fw;
 const capa=(sy,a0,a1)=>{const c=document.createElement('canvas');c.width=fw;c.height=hh;const g=c.getContext('2d');g.drawImage(A.im,sx,sy,fw,hh,0,0,fw,hh);
  g.globalCompositeOperation='destination-in';const gr=g.createLinearGradient(0,0,0,hh);gr.addColorStop(0,'rgba(0,0,0,'+a0+')');gr.addColorStop(1,'rgba(0,0,0,'+a1+')');g.fillStyle=gr;g.fillRect(0,0,fw,hh);return c;};
 // arriba = segunda mitad, abajo = primera mitad, mezcladas en degradado: el borde de arriba y el de abajo son la misma fila
 const out=document.createElement('canvas');out.width=fw;out.height=hh;const g=out.getContext('2d');
 g.drawImage(capa(y0+hh,1,0),0,0);g.globalCompositeOperation='lighter';g.drawImage(capa(y0,0,1),0,0);
 return chorroTex13=out;}
function chorroDraw(o,y1,t){const q=chorro13(o),T=chorroTex(),cw=q.w*(.35+.65*o.k),top=q.y-2;if(y1<=top+4)return;
 if(T){const th=T.height*cw/T.width,off=(t*380)%th;ctx.save();ctx.globalAlpha=Math.min(1,o.k*1.4);ctx.beginPath();ctx.rect(q.x-cw/2,top,cw,y1-top);ctx.clip();
  for(let y=top-th+off;y<y1;y+=th)ctx.drawImage(T,q.x-cw/2,y,cw,th+.5);ctx.restore();}
 else{ctx.fillStyle='rgba(242,194,48,.85)';ctx.fillRect(q.x-cw*.2,top,cw*.4,y1-top);}
 const sp=ANI11.grano_salpica;if(sp&&ok(sp.im)){const sw=cw*1.5,sh=sw*sp.fh/sp.fw;anim11('grano_salpica',1+Math.floor(t*12)%4,q.x-sw/2,y1-sh+6,sw,sh);}}
function g13Back(x0,x1,t){const S=g13,G=L.g13;if(!S)return;
 // poleas y elevadores (plataformas móviles con art11): cuerda desde el techo y la plataforma del pack
 for(const m of movers){if(!m.art11||m.art14||!enCapa(m)||m.x>x1+100||m.x+m.w<x0-100)continue;const k=m.art||'plat_polea13',w=m.w+24,h=w*ar11(k),cx=m.x+m.w/2,yt=m.y-h*.7;
  ctx.strokeStyle='#a07a40';ctx.lineWidth=3;rope11(cx,m.top??-770,cx,yt+6,5);if(!art11(k,cx-w/2,yt,w,h)){ctx.fillStyle='#6b4423';ctx.fillRect(m.x,m.y,m.w,m.h);}}
 if(!CAPA)for(const h of ESC11.huecos||[]){if(h[3]>200||h[0]>x1||h[0]+h[2]<x0)continue;const b=9;ctx.fillStyle='#5a3a1e';
  ctx.fillRect(h[0]-b,h[1]-b,h[2]+2*b,b);ctx.fillRect(h[0]-b,h[1]+h[3],h[2]+2*b,b+3);ctx.fillRect(h[0]-b,h[1],b,h[3]);ctx.fillRect(h[0]+h[2],h[1],b,h[3]);
  ctx.strokeStyle='#2a1a0e';ctx.lineWidth=2;ctx.strokeRect(h[0]-b,h[1]-b,h[2]+2*b,h[3]+2*b+3);ctx.strokeRect(h[0],h[1],h[2],h[3]);
  ctx.fillStyle='#6b4423';ctx.fillRect(h[0]+h[2]/2-3,h[1],6,h[3]);ctx.fillRect(h[0],h[1]+h[3]/2-3,h[2],6);}
 // escotilla de salida en el techo, sobre la escalera
 if(G.salida&&enCapa(G.salida)){const o=G.salida,w=120,op=g11&&g11.exitSeq?Math.min(1,g11.exitSeq.t/.4):0;
  anim11('trampilla',op>0?fr11('trampilla',op):0,o.x-w/2,o.y-30,w,70)||art11('trampilla12',o.x-w/2,o.y-30,w,70);}
 // tolvas: la boca, la compuerta (se abre y cierra) y el chorro de grano hasta el montón
 for(const o of S.tolvas){if(!enCapa(o)||o.x<x0-200||o.x>x1+200)continue;const w=o.w||(o.chica?90:150),y1=chorroFin13(o),ok0=o.k;if(state==='edit')o.k=1; // en el editor el chorro se ve siempre, para ubicarlo
  if(o.k>.02)chorroDraw(o,y1,t);
  const fr=Math.round(o.k*5),hh=w*ar11('tolva13');
  if(!anim11('tolva_compuerta',o.chica?fr:fr,o.x-w/2,o.y-w*ar11('tolva_compuerta')+4,w,w*ar11('tolva_compuerta')))art11('tolva13',o.x-w/2,o.y-hh,w,hh);
  if(o.warn&&inGame())hudText('¡Tolva!',o.x,o.y-w*.7,13,'#ffcf3f','center');o.k=ok0;}
 // rampas: tablero inclinado (si la punta baja toca el piso, la rampa entera con su armazón)
 for(const s of(g12?g12.slides:[])){if(!s.rampa||!enCapa(s))continue;const lx=Math.min(s.x0,s.x1),rx=Math.max(s.x0,s.x1),ty=Math.min(s.y0,s.y1),by=Math.max(s.y0,s.y1),flip=(s.y1<s.y0)!==(s.x1>s.x0);
  if(by>-6&&art11('rampa13',lx-6,ty-14,rx-lx+12,by-ty+16,flip))continue;
  const im=IMG11.pasarela13;if(!ok(im))continue;const len=Math.hypot(s.x1-s.x0,s.y1-s.y0),th=Math.atan2(s.y1-s.y0,s.x1-s.x0);ctx.save();ctx.translate(s.x0,s.y0);ctx.rotate(th);
  ctx.beginPath();ctx.rect(-4,-6,len+8,30);ctx.clip();const tw=30/ar11('pasarela13');for(let x=-4;x<len+4;x+=tw-1)ctx.drawImage(im,x,-6,tw,30);ctx.restore();}
 // cintas: la banda con grano (animada al ritmo de la banda) sobre su armazón
 for(const c of S.cintas){if(!enCapa(c))continue;const A=ANI11.cinta_grano,h=34;if(A&&ok(A.im)){const fw=h*A.fw/A.fh,f=Math.floor(Math.abs(c.off)/14)%A.n,n=Math.max(1,Math.round(c.w/fw)),ww=c.w/n;
   for(let i=0;i<n;i++)ctx.drawImage(A.im,((c.v||-80)<0?A.n-1-f:f)*A.fw,0,A.fw,A.fh,c.x+i*ww-2,c.y-8,ww+4,h);}
  else art11('cinta13',c.x-4,c.y-8,c.w+8,h)||(ctx.fillStyle='#5a3a1e',ctx.fillRect(c.x,c.y,c.w,16));
  if(inGame()&&chickens.some(q=>!q.dead&&Math.abs(q.x-(c.x+c.w/2))<c.w))for(let i=0;i<3;i++){const ax=c.x+c.w*(.2+.3*i)+((c.off*.6)%40);hudText((c.v||-80)<0?'‹':'›',ax,c.y+30,16,'rgba(255,224,138,.6)','center');}}
 // lanzadores de barriles (se tambalean antes de soltar uno)
 for(const B of S.barriles){if(!enCapa(B)||B.oculto)continue;const w=96,h=w*ar11('barril_lanzador'),f=B.warn?1+Math.floor(t*10)%3:0;
  ctx.save();if(B.dir<0){ctx.translate(2*B.x,0);ctx.scale(-1,1);}anim11('barril_lanzador',f,B.x-w*.4,B.y-h+4,w,h)||art11('barril13_lado',B.x-30,B.y-44,60,44);ctx.restore();}
 // frascos: en su estante, cayendo o rotos en el piso
 for(const f of S.frascos){if(!enCapa(f))continue;const w=f.w||28,h=f.h||w*ar11(f.art||'frasco13');
  if(f.st==='ok'){const sh=chickens.some(c=>!c.dead&&Math.abs(c.x-f.x)<40&&Math.abs(c.y+R-f.y)<40)?Math.sin(t*30)*.05:0;ctx.save();ctx.translate(f.x,f.y);ctx.rotate(sh);art11(f.art||'frasco13',-w/2,-h,w,h);ctx.restore();}
  else if(f.st==='cae'){ctx.save();ctx.translate(f.fx,f.fy-h/2);ctx.rotate(f.rot);art11(f.art||'frasco13',-w/2,-h/2,w,h);ctx.restore();}
  else{const fw=w*2.2,fh=fw*ar11('frasco_rompe');anim11('frasco_rompe',Math.min(7,4+Math.floor(f.t*10)),f.fx-fw/2,f.fy-fh+4,fw,fh);}}}
function g13Front(t){const S=g13;if(!S)return;
 // barriles rodando y rompiéndose
 for(const B of S.barriles){if(!enCapa(B))continue;const r=B.r||22;for(const o of B.list){
  if(o.st==='rompe'){const w=r*3.4,h=w*ar11('barril_rompe');anim11('barril_rompe',Math.min(7,Math.floor(o.t/.7*8)),o.x-w/2,o.y+r-h,w,h);continue;}
  const A=ANI11.barril_rueda;if(A&&ok(A.im)){const d=r*2.3,f=Math.floor(Math.abs(o.rot)/(Math.PI*2)*8);ctx.save();ctx.translate(o.x,o.y);if(o.vx<0)ctx.scale(-1,1);anim11('barril_rueda',f,-d/2,r-d*A.fh/A.fw,d,d*A.fh/A.fw);ctx.restore();}
  else{ctx.save();ctx.translate(o.x,o.y);ctx.rotate(o.rot);art11('barril13_lado',-r,-r,r*2,r*2)||ell(0,0,r,r,0,'#8a5a2e',2);ctx.restore();}}}
 // tronco colgante: dos cadenas desde la argolla y el tronco que se mece
 for(const o of S.troncos){if(!enCapa(o))continue;const[ax,ay]=troncoPos13(o),L2=o.largo||160,w=o.w||46;art11('argolla13',o.px-20,o.py-18,40,30);
  ctx.strokeStyle='#a07a40';ctx.lineWidth=3;rope11(o.px,o.py+6,ax,ay+6,6);
  // la pieza del pack es un tronco horizontal con dos cadenas: se dibuja girado 90° (sin las cadenas) colgando de la cuerda
  ctx.save();ctx.translate(ax,ay);ctx.rotate(-o.th);const im=IMG11.tronco13;
  if(ok(im)){const W0=im.naturalWidth,H0=im.naturalHeight,cut=.42;ctx.rotate(Math.PI/2);ctx.drawImage(im,0,H0*cut,W0,H0*(1-cut),0,-w/2,L2,w);}
  else{ctx.fillStyle='#6b4423';ctx.fillRect(-w/2,0,w,L2);}
  ell(0,4,6,6,0,'#8a8a8a',1.5);ctx.restore();}
 // sierras
 for(const s of S.sierras){if(!enCapa(s))continue;const f=Math.floor(t*16);
  if(s.k==='mesa'){const w=s.w||90,h=w*ar11('sierra_mesa');anim11('sierra_mesa',f,s.bx-w/2,s.by-h+4,w,h)||art11('sierra_mesa13',s.bx-w/2,s.by-w*ar11('sierra_mesa13'),w,w*ar11('sierra_mesa13'));}
  else if(s.k==='ranura'){const r=s.r||30,sw=s.x1-s.x0+2*r+30,sh=Math.max(22,sw*ar11('ranura_sierra14')*.6);
   ctx.save();ctx.beginPath();ctx.rect(s.x0-r-40,s.y-r-30,sw+80,r+30);ctx.clip();ctx.translate(s.bx,s.by);ctx.rotate(t*16);art11('disco13',-r-4,-r-4,2*r+8,2*r+8)||ell(0,0,r,r,0,'#c8ccd0',2);ctx.restore();
   art11('ranura_sierra14',s.x0-r-15,s.y-6,sw,sh)||(ctx.fillStyle='#4a3020',ctx.fillRect(s.x0-r-15,s.y-4,sw,12));}
  else if(s.k==='techo'){const r=s.r||28;ctx.fillStyle='#4b525a';ctx.fillRect(s.x-6,s.y0-60,12,s.by-s.y0+60);ctx.strokeStyle='#22262a';ctx.lineWidth=2;ctx.strokeRect(s.x-6,s.y0-60,12,s.by-s.y0+60);
   ctx.fillStyle='#3a3f45';ctx.fillRect(s.x-22,s.y0-70,44,14);
   if(s.warn||s.by>s.y0+4){const k=s.warn?.5+.5*Math.sin(t*40):1;ell(s.x,s.y1+r+4,r*1.3,6,0,'rgba(0,0,0,'+(.35*k)+')',0);if(s.warn&&inGame())hudText('¡clic!',s.x,s.y0-80,13,'#ffcf3f','center');}
   ctx.save();ctx.translate(s.bx,s.by);ctx.rotate(t*16);art11('disco13',-r-4,-r-4,2*r+8,2*r+8)||ell(0,0,r,r,0,'#c8ccd0',2);ctx.restore();}
  else if(s.k==='vertical'){const gw=48,gh=s.y1-s.y0+90;art11('guia_sierra13',s.x-gw/2,s.y0-60,gw,gh);const r=s.r||26;ctx.save();ctx.translate(s.bx,s.by);ctx.rotate(t*14);art11('disco13',-r-4,-r-4,2*r+8,2*r+8);ctx.restore();}
  else{const r=s.r||26;ctx.strokeStyle='#5b6670';ctx.lineWidth=6;ctx.beginPath();ctx.moveTo(s.x0-30,s.y-r-18);ctx.lineTo(s.x1+30,s.y-r-18);ctx.stroke();
   art11('riel_gancho13',s.bx-40,s.y-r-34,80,80*ar11('riel_gancho13')*.5);ctx.save();ctx.translate(s.bx,s.by);ctx.rotate(t*14);art11('disco13',-r-4,-r-4,2*r+8,2*r+8);ctx.restore();}}
 // Doña Clemencia (con su hoja de animaciones)
 const C=S.clem;if(C&&enCapa(C)){const k=C.st==='corre'?'clem_corre':C.st==='prepara'?'clem_prepara':C.st==='lanza'?'clem_lanza':C.st==='mira'?'clem_mira':C.st==='gira'?'clem_mira':'clem_camina',A=ANI11[k];
  const h=150,fr=C.st==='prepara'?Math.min(3,Math.floor(C.t/.45*4)):C.st==='lanza'?Math.min(5,Math.floor(C.t/.55*6)):Math.floor(t*(C.st==='corre'?12:8));
  ell(C.x,-2,34,6,0,'rgba(20,12,6,.35)',0);
  if(A&&ok(A.im)){const w=h*A.fw/A.fh;ctx.save();ctx.translate(C.x,0);ctx.scale(C.face,1);anim11(k,fr,-w/2,-h+2,w,h);ctx.restore();}
  else{const K=CHASERS.esposa,p={key:'esposa',x:C.x,y:0,vx:C.face*72,vy:0,face:C.face,grounded:true,K,w:K.w,h:K.h,state:'chase',t:C.t,walk:C.x*.06,lT:.6};ctx.save();ctx.translate(C.x,0);drawHuman(p,t);ctx.restore();}
  hudText('Doña Clemencia',C.x,-h-14,13,'#ffd0c4','center');if(C.st==='mira')hudText('?',C.x+C.face*20,-h-34,22,'#ffcf3f','center');}
 // aves en el grano: hasta la cintura
 if(!CAPA)for(const c of chickens){if(c.dead||!c.held12||c.held12.k!=='grano')continue;const h=c.held12,w=80;art11('grano_chico',c.x-w/2,h.y-w*ar11('grano_chico')*.7,w,w*ar11('grano_chico'));
  if(inGame())hudText((N===1?'¡Machaca saltar! ':'¡Jalen! ')+Math.max(0,3-h.t).toFixed(1)+' s',c.x,c.y-56,13,'#ffcf3f','center');}}
/* ---------- personajes y objetos con movimiento puestos desde el editor (L.actores) ----------
   {k: animación o imagen, kq: animación cuando está quieto (opcional), x, y (base, centro abajo), w, h (0 = proporcional),
    mov: quieto | patrulla | saltos | vaiven | vertical | circulo, dist (px), vel (px/s), pausa (s en cada punta), salto (alto),
    toca: nada | empuja | dana, solido: 0 | 1 (bloque) | 2 (solo se pisa arriba), espejo, fps, capa} */
let actores=[];
const actH=o=>o.h||o.w*ar11(o.k);
function actMake(){actores=(L.actores||[]).map((o,i)=>({...o,cx:o.x,cy:o.y,dx:0,dy:0,t:-(o.fase||0),dir:1,moving:false,cd:{}}));actMove(0);}
// desplazamiento respecto al punto de partida en el tiempo t: [dx, dy, dirección, se mueve]
function actPos(o,t){const d=Math.max(1,o.dist??200),v=Math.max(5,o.vel||60),p=Math.max(0,o.pausa||0);
 if(o.mov==='patrulla'||o.mov==='saltos'){const T=d/v,per=2*(T+p),u=((t%per)+per)%per;let s,dir,mv;
  if(u<T){s=u/T;dir=1;mv=true;}else if(u<T+p){s=1;dir=1;mv=false;}else if(u<2*T+p){s=1-(u-T-p)/T;dir=-1;mv=true;}else{s=0;dir=-1;mv=false;}
  let y=0;if(o.mov==='saltos'&&mv){const n=Math.max(1,Math.round(d/Math.max(20,o.paso||90))),f=(s*n)%1;y=-4*Math.max(10,o.salto||60)*f*(1-f);}
  return[s*d,y,dir,mv];}
 const w=v/(d/2);
 if(o.mov==='vaiven')return[d/2*(1-Math.cos(t*w)),0,Math.sin(t*w)>=0?1:-1,true];
 if(o.mov==='vertical')return[0,-d/2*(1-Math.cos(t*w)),1,true];
 if(o.mov==='circulo'){const r=d/2,a=t*v/r;return[r*Math.cos(a)-r,r*Math.sin(a),-Math.sin(a)>=0?1:-1,true];}
 return[0,0,1,false];}
function actMove(dt){for(const o of actores){o.t+=dt;const[ox,oy,dir,mv]=actPos(o,Math.max(0,o.t)),nx=o.x+ox,ny=o.y+oy;
  o.dx=nx-o.cx;o.dy=ny-o.cy;o.cx=nx;o.cy=ny;o.dir=dir;o.moving=mv;}}
// sólidos: se pisan como una plataforma móvil (quien está encima viaja con ellos)
function actSolids(a){for(const o of actores){if(!o.solido)continue;const h=actH(o),w=o.w;a.push({x:o.cx-w/2,y:o.cy-h,w,h:o.solido===2?Math.min(24,h):h,t:'g11',ref:o,anc:1});}}
function actUpdate(dt){for(const o of actores){if(!o.toca||o.toca==='nada')continue;const h=actH(o),hw=o.w*.4;
  chickens.forEach((c,i)=>{if(c.dead||c.caught)return;if((o.cd[i]=(o.cd[i]||0)-dt)>0)return;
   if(Math.abs(c.x-o.cx)>hw+R*.6||c.y+R<o.cy-h+6||c.y-R>o.cy)return;o.cd[i]=1;
   const d=Math.sign(c.x-o.cx)||o.dir;c.vx=d*480;c.vy=-260;c.grounded=false;c.climb=false;c.grab=null;
   if(o.toca==='dana'){c.dizzyT=.9;hurt(3);pop(c.x,c.y-44,'¡Auch!','#ffb3a3');rumble(c,140,.5);}else{c.dizzyT=.35;pop(c.x,c.y-44,'¡Uy!','#ffe08a');}});}}
function actDraw(capa,t){for(const o of actores){if(capaDe(o.capa)!==capa)continue;const w=o.w,h=actH(o),x=o.cx-w/2,y=o.cy-h;
  const k=!o.moving&&o.kq?o.kq:o.k,face=(o.espejo?-1:1)*(o.mov==='vertical'||o.mov==='quieto'?1:o.dir);
  ctx.save();if(o.a!=null)ctx.globalAlpha=Math.max(0,Math.min(1,o.a));if(o.brillo)ctx.globalCompositeOperation='lighter';if(face<0){ctx.translate(2*o.cx,0);ctx.scale(-1,1);}
  if(!anim11(k,t*fps11(k)+o.x*.01,x,y,w,h))art11(k,x,y,w,h)||(ctx.fillStyle='rgba(255,154,208,.5)',ctx.fillRect(x,y,w,h));ctx.restore();}}
/* ---------- 1.4 Las Vigas Altas (mapa ampliado 7200 × 1200 y Guía de producción paso a paso) ----------
   Se avanza de derecha a izquierda (L.dir = -1) por las vigas, sin suelo: caer es que te atrapen los granjeros de abajo.
   Todo lo propio va en L.g14; lo que se repite de otros subniveles se reutiliza (plataformas móviles = poleas, cuerdas
   colgantes del 1.2 = ganchos y cadenas, tablones flojos del 1.1 = tablas podridas, tronco y sierras del 1.3, plataforma
   a tirones del 1.1, Fara, la Cabra y Pisco). Arte: tools/escenarios/preparar_escenario.py 1.4 -> window.ESC_1_4.
   L.g14: vacio (y desde la que una caída es captura) · entrada {x,y0} (suben por la escalera del 1.3) · peldanos [{x,y}]
   (peldaños rotos que se balancean) · tablones [{x,y,w}] (tablón que se dobla: quieto más de 1,5 s rebota y marea) ·
   clavos [{x,y,w}] («¡Ay!», aturde 1 s) · piramides [{x,y,dir}] (barriles 2+1: al empujar los de abajo el de arriba tiembla
   0,5 s y rueda hacia quien empuja) · granjeros {x0,x1,cada} (Don Ramiro y Doña Clemencia abajo con la linterna hacia
   arriba; barre cada «cada» s y no castiga) · luz {x,y} (luz azul pálida de la salida). */
const escena14=Lv=>{Lv=Lv||L;return !!(Lv&&Lv.g14);};
let g14=null;
const on14=o=>chickens.filter(c=>!c.dead&&!c.caught&&c.x>o.x-4&&c.x<o.x+o.w+4&&Math.abs(c.y+R-o.y)<8&&c.grounded);
const BARRIL14=56; // diámetro de los barriles de la pirámide
function g14Make(){const G=L.g14;if(!G)return null;
 return{t:0,
  tablones:(G.tablones||[]).map(o=>({...o,h:16,bend:0,bote:0,dx:0,dy:0})), // dx/dy: el motor mueve con ellas a quien está encima
  clavos:(G.clavos||[]).map(o=>({...o})),
  piramides:(G.piramides||[]).map(o=>({...o,st:'ok',t:0,push:0,rx:0,ry:0,vx:0,vy:0,rot:0,dirR:o.dir||-1})),
  peldanos:(G.peldanos||[]).map(o=>({...o})),
  granjeros:G.granjeros?{...G.granjeros,xa:G.granjeros.x0+60,xb:G.granjeros.x0+200,fa:1,fb:1,t:0}:null};}
function g14Solids(a){const S=g14;if(!S)return;
 for(const o of S.tablones)a.push({x:o.x,y:o.y,w:o.w,h:16,t:'g11',ref:o});
 for(const p of S.piramides){const d=BARRIL14;a.push({x:p.x-d,y:p.y-d,w:2*d,h:d,t:'g11'});if(p.st==='ok'||p.st==='tiembla')a.push({x:p.x-d/2,y:p.y-2*d,w:d,h:d,t:'g11'});}}
function g14Move(dt){const S=g14;if(!S)return;S.t+=dt;}
function g14Update(dt){const S=g14,D=L.g14;if(!S)return;
 const vivo=c=>!c.dead&&!c.caught&&!c.carriedBy;
 // caer al vacío: abajo están Don Ramiro y Doña Clemencia (la bandada vuelve al último nido)
 if(state==='play'&&D.vacio!=null)for(const c of chickens)if(vivo(c)&&c.y>D.vacio&&!c.anchored){pop(c.x,D.vacio-60,'¡Abajo te atrapan los granjeros!','#ff6b4a');kill(c);break;}
 // tablón que se dobla: con peso se curva; quien se queda quieto encima más de 1,5 s sale rebotado y mareado 0,5 s
 for(const o of S.tablones){const on=on14(o);o.bend+=((on.length?1:0)-o.bend)*Math.min(1,dt*6);o.bote=Math.max(0,o.bote-dt);
  for(const c of chickens){if(!on.includes(c)){c.still14=0;continue;}c.still14=Math.abs(c.vx)<40?(c.still14||0)+dt:0;
   if(c.still14>1.5){c.still14=0;c.vy=-620;c.grounded=false;c.dizzyT=.5;o.bote=.5;pop(c.x,c.y-44,'¡Boing! No se detengan','#ffcf3f');puff(c.x,c.y+R,6,'#c9a97a');noise(40,'el tablón');}}}
 // clavos oxidados: «¡Ay!», salto y aturdido 1 s
 for(const o of S.clavos)for(const c of chickens){if(!vivo(c)||(c.hit14||0)>playTime||c.x<o.x||c.x>o.x+o.w||c.y+R<o.y-16||c.y+R>o.y+6||c.vy<-50)continue;
  c.hit14=playTime+1.1;c.vy=-420;c.vx=-(Math.sign(c.vx)||c.face||1)*160;c.grounded=false;c.dizzyT=1;hurt(3,c.x,c.y-50,'¡Ay!');rumble(c,160,.5);}
 // pirámide de barriles: empujar los de abajo hace temblar el de arriba 0,5 s y luego rueda hacia quien empujó
 for(const p of S.piramides){p.t+=dt;const d=BARRIL14;
  if(p.st==='ok'){let pu=null;for(const c of chickens){if(!vivo(c)||!c.grounded||Math.abs(c.y+R-p.y)>10)continue;const side=Math.sign(c.x-p.x),gap=Math.abs(c.x-p.x)-d-R;if(gap<8&&c.wantDir===-side){pu=c;break;}}
   p.push=pu?p.push+dt:Math.max(0,p.push-dt);if(pu&&p.push>.25){p.st='tiembla';p.t=0;p.dirR=Math.sign(pu.x-p.x)||p.dirR;pop(p.x,p.y-2*d-20,'¡El barril se tambalea!','#ffcf3f');}}
  else if(p.st==='tiembla'){if(p.t>.5){p.st='rueda';p.t=0;p.rx=p.x;p.ry=p.y-1.5*d;p.vx=p.dirR*90;p.vy=-80;p.rot=0;noise(70,'¡Pum!');}}
  else if(p.st==='rueda'){p.vy+=G*dt;p.rx+=p.vx*dt;p.ry+=p.vy*dt;const r=d/2-4,gy=groundBelow(p.rx,p.ry,r+20);
   if(gy!==null&&p.ry+r>=gy&&p.vy>=0){p.ry=gy-r;p.vy=0;p.vx=p.dirR*Math.min(300,Math.abs(p.vx)+500*dt);}
   p.rot+=p.vx*dt/r;
   for(const c of chickens){if(!vivo(c)||(c.hitB14||0)>playTime)continue;if(Math.hypot(c.x-p.rx,c.y-p.ry)<R+r){c.hitB14=playTime+.9;c.vx=Math.sign(p.vx)*520;c.vy=-360;c.grounded=false;c.dizzyT=.8;pop(c.x,c.y-44,'¡Barrilazo!','#ffb3a3');rumble(c,160,.6);}}
   const pared=staticSolids().some(s=>s.t!=='ground'&&p.rx+p.dirR*(r+2)>s.x&&p.rx+p.dirR*(r+2)<s.x+s.w&&p.ry>s.y+4&&p.ry<s.y+s.h);
   if(pared||p.t>5||p.ry>(D.vacio??0)+200){p.st='roto';p.t=0;if(p.ry<(D.vacio??0)){puff(p.rx,p.ry+r,10,'#c9a97a');noise(50,'¡Crac!');}}}
  else if(p.st==='roto'){if(p.t>(p.vuelve||6)){p.st='ok';p.t=0;p.push=0;puff(p.x,p.y-1.5*d,6,'#c9a97a');}}}
 // granjeros de abajo: caminan despacio; la linterna barre hacia arriba (solo se ve, no castiga)
 const F=S.granjeros;if(F){F.t+=dt;for(const k of['a','b']){const x='x'+k,f='f'+k,sp=k==='a'?38:30;F[x]+=F[f]*sp*dt;if(F[x]<F.x0||F[x]>F.x1){F[x]=clamp(F[x],F.x0,F.x1);F[f]=-F[f];}}}}
/* dibujo del 1.4 */
function g14Back(x0,x1,t){const S=g14,G=L.g14;if(!S)return;
 // granjeros abajo (siluetas oscuras con su linterna) y el haz que barre hacia arriba
 const F=S.granjeros;if(F&&enCapa(G.granjeros)){const cada=F.cada||4;
  for(const k of F.solo==='esposa'?['b']:F.solo==='granjero'?['a']:['a','b']){const x=F['x'+k],face=F['f'+k],K=k==='a'?CHASERS.granjero:CHASERS.esposa;if(x<x0-600||x>x1+600)continue;
   const sw=Math.sin((F.t+(k==='b'?cada/2:0))*Math.PI*2/cada)*.45,lx=x+face*22,ly=-K.h*.55;
   ctx.save();ctx.globalCompositeOperation='lighter';ctx.globalAlpha=.55;ctx.translate(lx,ly);ctx.rotate(sw);
   const hw=520,hh=hw*ar11('haz_linterna14');if(!art11('haz_linterna14',-hw/2,-hh*.92,hw,hh)){const g=ctx.createLinearGradient(0,0,0,-700);g.addColorStop(0,'rgba(255,230,150,.5)');g.addColorStop(1,'rgba(255,230,150,0)');ctx.fillStyle=g;ctx.beginPath();ctx.moveTo(-10,0);ctx.lineTo(-180,-700);ctx.lineTo(180,-700);ctx.lineTo(10,0);ctx.fill();}
   ctx.restore();
   const an=chaserAnim(K),p={key:k==='a'?'granjero':'esposa',x,y:0,vx:face*40,vy:0,face,grounded:true,K,w:K.w,h:K.h,state:'chase',t:F.t,walk:x*.06,lT:.6};
   const fl=RRConfig.settings.video.light==='high';ctx.save();ctx.translate(x,0);const rl=g15&&g15.flash>0?g15.flash:0;if(fl)ctx.filter='brightness('+(.45+rl*.8)+')';else ctx.globalAlpha=.55+rl*.45;if(an)drawChaserAnim(p,t,an);else drawHuman(p,t);ctx.filter='none';ctx.restore();}}
 // peldaños rotos de la escalera (se balancean ±8°)
 for(const o of S.peldanos){if(!enCapa(o))continue;const w=o.w||54,h=w*ar11('peldano_roto14');anim11('peldano_roto14',t*6+o.y*.01,o.x-w/2,o.y-h/2,w,h);}
 // pirámide de barriles
 for(const p of S.piramides){if(!enCapa(p))continue;const d=BARRIL14,bw=d+6,bh=bw*ar11('barril14');
  art11('barril14',p.x-d-3,p.y-bh+2,bw,bh);art11('barril14',p.x-3,p.y-bh+2,bw,bh);
  if(p.st==='ok'||p.st==='tiembla'){const j=p.st==='tiembla'?Math.sin(t*60)*3:0;ctx.save();ctx.translate(p.x+j,p.y-d-bh/2+4);ctx.rotate(p.st==='tiembla'?Math.sin(t*40)*.06:0);art11('barril14',-bw/2,-bh/2,bw,bh);ctx.restore();}
  else if(p.st==='rueda'){const r=d/2;ctx.save();ctx.translate(p.rx,p.ry);ctx.rotate(p.rot);art11('barril_lado14',-r-4,-r,2*r+8,2*r)||ell(0,0,r,r,0,'#8a5a2e',2);ctx.restore();}}
 // tablones flexibles y clavos
 for(const o of S.tablones){if(!enCapa(o))continue;const f=o.bote>0?4:o.bend>.5?1+Math.floor(t*6)%3:0,h=Math.max(30,(o.w+16)*ar11('tablon_flexible14'));
  anim11('tablon_flexible14',f,o.x-8,o.y-8,o.w+16,h)||(ctx.fillStyle='#8a5a2e',ctx.fillRect(o.x,o.y,o.w,10));}
 for(const o of S.clavos){if(!enCapa(o))continue;const h=26,tw=h/ar11('clavos14');ctx.save();ctx.beginPath();ctx.rect(o.x,o.y-h,o.w,h+4);ctx.clip();for(let x=o.x;x<o.x+o.w;x+=tw)art11('clavos14',x,o.y-h+2,tw,h);ctx.restore();}
 // poleas del 1.4: cuerda desde la viga, rueda arriba y la plataforma del pack
 for(const m of movers){if(!m.art14||!enCapa(m)||m.x>x1+100||m.x+m.w<x0-100)continue;const k=m.art||'plataforma_corta14',w=m.w+16,h=w*ar11(k),cx=m.x+m.w/2,top=m.top??-940;
  ctx.strokeStyle='#a07a40';ctx.lineWidth=3;rope11(m.x+10,top+10,m.x+10,m.y+4,4);rope11(m.x+m.w-10,top+10,m.x+m.w-10,m.y+4,4);
  ell(cx,top+6,13,13,0,'#6d7680',2.5);ell(cx,top+6,4,4,0,'#2a2a2a',0);strokeLine([[m.x+10,top+10],[cx-10,top+4]],'#a07a40',2);strokeLine([[m.x+m.w-10,top+10],[cx+10,top+4]],'#a07a40',2);
  art11(k,m.x-8,m.y-4,w,h)||(ctx.fillStyle='#6b4423',ctx.fillRect(m.x,m.y,m.w,m.h));}}
function g14Front(t){const S=g14,G=L.g14;if(!S)return;
 // luz azul pálida al final (izquierda): por ahí sigue el 1.5
 if(G.luz&&enCapa(G.luz)){const o=G.luz,fl=.85+.15*Math.sin(t*2.3);ctx.save();ctx.globalCompositeOperation='lighter';
  const g=ctx.createRadialGradient(o.x,o.y,10,o.x,o.y,o.r||320);g.addColorStop(0,'rgba(150,200,255,'+(.42*fl)+')');g.addColorStop(1,'rgba(150,200,255,0)');ctx.fillStyle=g;ctx.fillRect(o.x-(o.r||320),o.y-(o.r||320),2*(o.r||320),2*(o.r||320));
  for(let i=0;i<6;i++){const a=t*.4+i*1.05,rr=60+40*Math.sin(t+i);ell(o.x+Math.cos(a)*rr,o.y+Math.sin(a*1.3)*rr*.5,2.2,2.2,0,'rgba(200,230,255,.8)',0);}ctx.restore();}
 // aviso sobre el tablón flexible
 if(inGame())for(const o of S.tablones)for(const c of on14(o))if((c.still14||0)>.9)hudText('¡Muévete!',c.x,c.y-56,13,'#ffcf3f','center');}
/* ---------- 1.5 «Escape por el Tragaluz» ----------
   Mismo granero, ya bajo el techo y con tormenta: goteras (chorros), ráfagas de viento, relámpagos, ganchos que se
   zafan, Don Ramiro que sube por una escalera con su cayado y, al final, el tragaluz: toda la bandada en la última
   viga, anclada y jalando la cuerda, hasta que la tapa se abre. */
const escena15=Lv=>{Lv=Lv||L;return !!(Lv&&Lv.g15);};
let g15=null;
const humano15=c=>{const s=lobby.slots[c.i];return !s||!s.cpu;};
function g15Make(){const G=L.g15;if(!G)return null;
 return{t:0,flash:0,rayo:G.relampago===false?1e9:7+Math.random()*4,rayoX:0,
  chorros:(G.chorros||[]).map(o=>({...o})),
  rafagas:(G.rafagas||[]).map(o=>({...o,t:o.fase||0,st:'calma'})),
  ramiro:G.ramiro?{...G.ramiro,y:G.ramiro.y0??0,st:'espera',t:0,cd:0}:null,
  trag:G.tragaluz?{...G.tragaluz,prog:0,abierto:false,abreT:0,msgT:0}:null};}
function g15Update(dt){const S=g15,D=L.g15;if(!S||state!=='play')return;S.t+=dt;
 const vivo=c=>!c.dead&&!c.caught&&!c.carriedBy;
 // relámpago cada 10–15 s: destello, se ve a Doña Clemencia abajo
 S.flash=Math.max(0,S.flash-dt*2.2);S.rayo-=dt;
 if(S.rayo<=0){S.rayo=10+Math.random()*5;S.flash=1;S.rayoX=cam.x+(Math.random()-.5)*500;shake=Math.max(shake,4);for(const c of chickens)if(vivo(c))rumble(c,120,.3);}
 // goteras: tocar el chorro deja el aliento a la mitad (una vez cada 1,5 s)
 for(const o of S.chorros)for(const c of chickens){if(!vivo(c)||(c.wet15||0)>playTime)continue;
  if(Math.abs(c.x-o.x)<(o.w||40)/2+R*.5&&c.y+R>o.y0&&c.y-R<o.y1){c.wet15=playTime+1.5;c.stamina*=.5;pop(c.x,c.y-46,'¡Gotera! −½ aliento','#8fd3ff');
   for(let i=0;i<6;i++)parts.push({x:c.x+(Math.random()-.5)*20,y:c.y-R,vx:(Math.random()-.5)*160,vy:-60-Math.random()*90,r:2.5,life:0,max:.5,col:'#9fd6ff'});}}
 // ráfagas: 0,6 s de aviso y luego «dur» s de viento; empuja a las colgadas y a las que van en el aire; ancladas resisten
 for(const o of S.rafagas){const cada=o.cada||3,dur=o.dur||1;o.t+=dt;const u=((o.t%cada)+cada)%cada;
  o.st=u>=cada-dur?'sopla':u>=cada-dur-.6?'aviso':'calma';if(o.st!=='sopla')continue;const d=o.dir||1,f=o.fuerza||1;
  for(const c of chickens){if(!vivo(c)||c.anchored||c.held12||c.x<o.x0||c.x>o.x1||c.y<o.y0||c.y>o.y1)continue;
   if(c.swing12)c.swing12.om+=d*2.4*f*dt;else if(!c.grounded)c.vx+=d*900*f*dt;else c.vx+=d*260*f*dt;}}
 // Don Ramiro: sube por su escalera cuando la bandada pasa por encima; arriba engancha con el cayado
 const Rm=S.ramiro;if(Rm){Rm.t+=dt;Rm.cd-=dt;const K=CHASERS.granjero;
  const cerca=chickens.some(c=>vivo(c)&&Math.abs(c.x-Rm.x)<(Rm.ve||520)&&c.y<Rm.y1);
  if(Rm.st==='espera'){if(cpIndex>=(Rm.nido??1)&&cerca&&Rm.t>0){Rm.st='sube';Rm.t=0;pop(Rm.x,Rm.y1-K.h-30,'¡Don Ramiro sube por la escalera!','#ff9a7a');noise(30,'la escalera');}}
  else if(Rm.st==='sube'){Rm.y=Math.max(Rm.y1,Rm.y-(Rm.vel||150)*dt);if(Rm.y<=Rm.y1){Rm.st='arriba';Rm.t=0;pop(Rm.x,Rm.y-K.h-20,K.shout||'¡Vuelvan aquí!','#ffb38a');}}
  else if(Rm.st==='arriba'){
   if(Rm.cd<=0)for(const c of chickens){if(!vivo(c)||c.held12||c.swing12||c.anchored||c.hideT>0)continue;
    if(Math.abs(c.x-Rm.x)<(Rm.alcance||150)&&c.y>Rm.y-K.h-90&&c.y<Rm.y+10){c.held12={k:'cayado',t:0,pull:0,y:c.y+R,r15:1};Rm.cd=3;
     pop(c.x,c.y-50,'¡El cayado de Don Ramiro! ¡Jalen!','#ffb38a');rumble(c,220,.7);break;}}
   if(Rm.t>(Rm.dura||4)){Rm.st='baja';Rm.t=0;}}
  else if(Rm.st==='baja'){Rm.y=Math.min(Rm.y0??0,Rm.y+190*dt);if(Rm.y>=(Rm.y0??0)){Rm.st='espera';Rm.t=-(Rm.cada||7);}}
  // el cayado arrastra hacia la escalera mientras sujeta
  for(const c of chickens)if(c.held12&&c.held12.r15){const tx=Rm.x+(Math.sign(c.x-Rm.x)||1)*46;c.x+=(tx-c.x)*Math.min(1,dt*2.5);}}
 // tragaluz: todas las aves vivas en la última viga; las de personas, ancladas (jalan la cuerda). La CPU ayuda sola
 const T=S.trag;if(T&&!T.abierto){const live=chickens.filter(c=>!c.dead);
  const en=c=>!c.caught&&c.x>T.x0&&c.x<T.x1&&Math.abs(c.y+R-T.y)<14;
  T.todas=live.length>0&&live.every(en);T.jalan=live.filter(c=>en(c)&&(c.anchored||!humano15(c))).length;T.vivas=live.length;
  if(T.todas&&T.jalan===live.length){T.prog=Math.min(1,T.prog+dt/(T.tiempo||2));if(Math.random()<dt*10)puff(T.cx,T.cy+20,1,'#c9a97a');shake=Math.max(shake,1.5);}
  else T.prog=Math.max(0,T.prog-dt*.6);
  if(T.prog>=1){T.abierto=true;T.abreT=0;shake=Math.max(shake,9);noise(60,'el tragaluz');pop(T.cx,T.y-120,'¡Se abrió el tragaluz!','#9cff8a');for(const c of chickens)if(!c.dead){c.anchored=false;rumble(c,300,.8);}}}
 else if(T){T.abreT+=dt;if(T.abreT>1&&!(g11&&g11.exitSeq))exitStart11();}}
/* tobogán de tabla mojada (resbala; el arte se estira a lo largo del tramo) */
function tabla15(s,t){const dx=s.x1-s.x0,dy=s.y1-s.y0,len=Math.hypot(dx,dy),k=s.art,h=Math.min(46,len*ar11(k)*.5);
 ctx.save();ctx.translate(s.x0,s.y0);ctx.rotate(Math.atan2(dy,dx));if(dx<0)ctx.scale(1,-1);
 if(!anim11(k,t*6,0,-h*.35,len,h)&&!art11(k,0,-h*.35,len,h))strokeLine([[0,0],[len,0]],'#6b5a44',8);ctx.restore();
 if(Math.random()<.05)parts.push({x:s.x0+dx*Math.random(),y:s.y0+dy*Math.random(),vx:0,vy:40,r:2,life:0,max:.5,col:'#9fd6ff'});}
function g15Back(x0,x1,t){const S=g15,G=L.g15;if(!S)return;
 // tapa del tragaluz (8 cuadros: cerrada → abierta) y la cuerda que baja hasta la última viga
 const T=S.trag;if(T&&enCapa(T)){const f=T.abierto?Math.min(7,Math.floor(T.abreT*9)):T.prog>0?Math.floor(T.prog*2.99)+(Math.sin(t*40)>0?0:0):0;
  if(!anim11('tapa_abre15',f,T.ax,T.ay,T.aw,T.ah))art11(T.abierto?'tapa_abierta15':'tapa15',T.ax,T.ay,T.aw,T.ah);
  if(!T.abierto){const sw=Math.sin(t*1.7)*6+(T.prog>0?Math.sin(t*30)*2:0);ctx.strokeStyle='#a07a40';ctx.lineWidth=3;rope11(T.cx,T.cy,T.cx+sw,T.y-34,6);
   const pw=40,ph=pw*ar11('pestillo_cuerda15');art11('pestillo_cuerda15',T.cx-pw/2,T.cy-ph*.35,pw,ph);}}
 // escalera de Don Ramiro y él (sube a enganchar con el cayado)
 const Rm=S.ramiro;if(Rm&&enCapa(Rm)&&Rm.x>x0-200&&Rm.x<x1+200){const top=(Rm.y1??-370)-120,bot=Rm.y0??0;
  tileV11('escalera15',Rm.x-26,top,52,bot-top)||(ctx.fillStyle='#6b4423',ctx.fillRect(Rm.x-24,top,6,bot-top),ctx.fillRect(Rm.x+18,top,6,bot-top));
  if(Rm.st!=='espera'||Rm.y<(Rm.y0??0)-5){const K=CHASERS.granjero,an=chaserAnim(K),face=1,pp={key:'granjero',x:Rm.x,y:0,vx:0,vy:Rm.st==='sube'?-60:0,face,grounded:true,K,w:K.w,h:K.h,state:'chase',t:Rm.t,walk:Rm.y*.05,lT:.6};
   ctx.save();ctx.translate(Rm.x,Rm.y);if(an)drawChaserAnim(pp,t,an);else drawHuman(pp,t);ctx.restore();
   const hk=chickens.find(c=>!c.dead&&c.held12&&c.held12.r15);if(hk)strokeLine([[Rm.x+18,Rm.y-K.h*.6],[hk.x,hk.y-4]],'#8a5a2e',4);
   if(Rm.st==='arriba'){ctx.save();ctx.globalCompositeOperation='lighter';ctx.globalAlpha=.35;const hw=300,hh=hw*ar11('haz_linterna14');art11('haz_linterna14',Rm.x-hw/2,Rm.y-K.h*.6-hh*.9,hw,hh);ctx.restore();}}}
 // goteras
 for(const o of S.chorros){if(!enCapa(o)||o.x<x0-100||o.x>x1+100)continue;const w=o.w||40,k='chorro15_'+(1+Math.floor(t*8+o.x)%3);
  ctx.save();ctx.globalAlpha=.75;art11(k,o.x-w/2,o.y0,w,o.y1-o.y0)||(ctx.fillStyle='rgba(150,200,255,.35)',ctx.fillRect(o.x-w/4,o.y0,w/2,o.y1-o.y0));
  const sw=w*1.6,sh=sw*ar11('salpica15');art11('salpica15',o.x-sw/2,o.y1-sh*.8,sw,sh);ctx.restore();}}
function g15Front(t){const S=g15,G=L.g15;if(!S)return;
 // ráfagas: aviso (polvo que se levanta) y el viento cruzando
 for(const o of S.rafagas){if(!enCapa(o))continue;const d=o.dir||1;
  if(o.st==='aviso'&&Math.random()<.5)parts.push({x:d>0?o.x0+Math.random()*80:o.x1-Math.random()*80,y:o.y0+Math.random()*(o.y1-o.y0),vx:d*120,vy:-10,r:2,life:0,max:.5,col:'#d8d2c0'});
  if(o.st==='sopla'){const cada=o.cada||3,dur=o.dur||1,u=((((o.t%cada)+cada)%cada)-(cada-dur))/dur,W=o.x1-o.x0;ctx.save();ctx.globalAlpha=.55*Math.sin(Math.PI*clamp(u,0,1));
   for(let i=0;i<3;i++){const k=i%2?'rafaga15b':'rafaga15',w=260,h=w*ar11(k),xx=d>0?o.x0+u*W-w/2+i*90:o.x1-u*W-w/2-i*90,yy=o.y0+(i+.5)*(o.y1-o.y0)/3-h/2;
    ctx.save();ctx.translate(xx+w/2,yy+h/2);if(d<0)ctx.scale(-1,1);art11(k,-w/2,-h/2,w,h);ctx.restore();}ctx.restore();}}
 // tragaluz: qué falta para abrirlo y la barra de progreso
 const T=S.trag;if(T&&!T.abierto&&inGame()&&chickens.some(c=>!c.dead&&Math.abs(c.x-T.cx)<700)){
  const txt=!T.todas?'Toda la bandada a la viga del tragaluz':T.jalan<T.vivas?'¡Anclarse (S) y jalar la cuerda!':'¡Jalen! ¡Ya casi!';
  hudText(txt,T.cx,T.y-150,15,T.todas?'#9cff8a':'#ffcf3f','center');
  const bw=150;ctx.fillStyle='rgba(0,0,0,.55)';ctx.fillRect(T.cx-bw/2,T.y-130,bw,10);ctx.fillStyle='#9cff8a';ctx.fillRect(T.cx-bw/2+1,T.y-129,(bw-2)*T.prog,8);}
 if(T&&T.abierto)for(let i=0;i<3;i++)parts.push({x:T.cx+(Math.random()-.5)*200,y:T.cy-20,vx:(Math.random()-.5)*30,vy:300+Math.random()*200,r:1.6,life:0,max:.7,col:'#bfe3ff'});
 // relámpago: destello sobre todo
 if(S.flash>0){ctx.save();ctx.globalCompositeOperation='lighter';ctx.globalAlpha=S.flash*.45;ctx.fillStyle='#dfe8ff';ctx.fillRect(cam.x-4000,-5000,12000,10000);ctx.restore();
  if(S.flash>.6&&T){const w=140,h=w*ar11('relampago15');ctx.save();ctx.globalAlpha=(S.flash-.6)*2.5;art11('relampago15',T.cx-w/2,T.ay+20,w,h);ctx.restore();}}}
/* ---------- perseguidor ---------- */
// sentido del recorrido: L.dir = -1 en los subniveles que se avanzan de derecha a izquierda (1.4)
const LDIR=()=>L.dir===-1?-1:1;
const prog=c=>L.pan==='x'?c.x*LDIR():-c.y;
/* Acciones del perseguidor ajustables por nivel desde el editor (L.perseguidor): velocidad, saltos, alcance, lanzar,
   linterna, cayado, red, oído y a quién persigue. Se hereda del perseguidor base (así su retrato y animaciones siguen
   cargándose) y solo se cambian los valores que el nivel trae. */
const CHASER_CFG={spd:'n',leap:'n',hop:'n',reach:'n',up:'n',thrCd:'n',thr:'s',lamp:'b',hook:'b',net:'b',ears:'b',high:'b'};
function chaserCfg(key){const B=CHASERS[key],o=L&&L.perseguidor;if(!o||typeof o!=='object')return B;const K=Object.create(B);
 for(const k in CHASER_CFG){if(!(k in o)||o[k]===''||o[k]==null)continue;const v=o[k],t=CHASER_CFG[k];
  if(t==='n'){const n=+v;if(isFinite(n)&&n>=0)K[k]=n;}else if(t==='b')K[k]=v?1:0;else K[k]=v==='no'?'':String(v);}
 if(K.thr&&!K.thrCd)K.thrCd=2.2;return K;}
// cada nivel tiene su perseguidor fijo ("ninguno" solo queda para pruebas con #debug)
function setupChaser(){let key=lobby.chaser==='ninguno'&&(location.hash==='#debug'||EDITOR)?'ninguno':L.chaser;
 if(key==='sorpresa'){const ks=Object.keys(CHASERS);key=ks[Math.floor(Math.random()*ks.length)];}
 if(key==='ninguno'||!CHASERS[key]){P=null;return;}const K=chaserCfg(key);
 P={key,K,phys:false,sp:0,dist:L.gap||START_GAP,trend:0,hideCd:0,x:L.spawnC.x,y:L.spawnC.y,vx:0,vy:0,w:K.w,h:K.h,face:1,grounded:false,blocked:false,state:'intro',t:0,stun:0,cd:0,throwCd:2.5,carry:null,stuck:0,walk:0,boost:0,lastX:L.spawnC.x,target:null,hookCd:2,hookFx:0,hookTo:null,lit:false,litT:0,noiseCd:0,barkCd:0,leapCd:1,underT:0,leapTo:null};}
/* Firulais oye el ruido: caídas fuertes, tablas rotas, explosiones, pestillos. Mientras no se ve, avanza su rastro. */
function noise(amt,txt){if(!P||!P.K.ears||P.state==='intro'||state!=='play'||P.noiseCd>0)return;P.noiseCd=.9;const tg=laggard();
 if(!P.phys){P.sp+=amt;if(tg)pop(tg.x,tg.y-78,'¡GUAU! '+P.K.short+' oyó '+(txt||'algo')+' −'+Math.max(1,Math.round(amt/PASO))+' pasos','#ffb38a');}else P.boost=Math.max(P.boost,1.5);}
function highest(){let tg=null;for(const c of chickens)if(!c.dead&&!c.caught&&Math.abs(c.x-P.x)<900&&(!tg||c.y<tg.y))tg=c;return tg||laggard();}
/* linterna de Don Ramiro: cono hacia su objetivo; las aves pequeñas ancladas se esconden en su cascarón */
function lampCone(){const ox=P.x+P.face*18,oy=P.y-P.h*.5,tg=P.target;let a=tg?clamp(Math.atan2(tg.y-oy,(tg.x-ox)*P.face),-1.1,1.1):0;if(P.face<0)a=Math.PI-a;return{ox,oy,a,len:470,half:.3};}
function litBy(cone,c){if(c.def.small&&c.anchored||c.hideT>0)return false;const dx=c.x-cone.ox,dy=c.y-cone.oy,d=Math.hypot(dx,dy);if(d>cone.len)return false;let da=Math.atan2(dy,dx)-cone.a;da=Math.atan2(Math.sin(da),Math.cos(da));return Math.abs(da)<cone.half;}
function handPos(p){if(!p||!p.K)return[P?P.x:0,P?P.y-60:0];return p.K.dog?[p.x+p.face*(p.w/2+18),p.y-38]:p.K.cat?[p.x+p.face*(p.w/2+6),p.y-24]:[p.x+p.face*(p.w/2+14),p.y-p.h*.7];}
function stunP(dur,txt,col){if(!P||P.state==='intro')return;
 if(!P.phys){P.sp-=dur*110;const tg=laggard();if(tg)pop(tg.x,tg.y-70,(txt||'¡Distraído!')+' +'+Math.round(dur*110/PASO)+' pasos',col||'#9cff8a');return;}
if(P.carry)release(P.carry,'¡Libre!');P.state='stun';P.stun=Math.max(P.stun,dur);P.vx=0;pop(P.x,P.y-P.h-34,txt||'¡Aturdido!',col||'#ffe08a');}
function release(c,txt){const p=c.caught;if(!p)return;c.caught=null;c.esc=0;const dir=p.face;c.vx=dir*480;c.vy=-520;c.x+=dir*14;c.grounded=false;
 p.carry=null;if(p.state==='carry'){p.state='stun';p.stun=Math.max(p.stun,1.3);}p.cd=1.5;pop(c.x,c.y-50,txt||'¡Libre!','#9cff8a');puff(c.x,c.y,8,'#ffffff');}
function capture(c){const K=P.K;
 if(c.shield>0){c.shield--;stunP(1.2,'¡Cascarón protector!','#fff3a0');puff(c.x,c.y,10,'#fbf4e4');return;}
 if(c.def.dodge&&Math.random()<c.def.dodge){pop(c.x,c.y-50,'¡Escurridizo!','#ffcf3f');P.state='chase';P.cd=1.1;c.vx=Math.sign(c.x-P.x||1)*520;c.vy=-380;c.grounded=false;return;}
 if(c.carrying)dropMate(c,0,-200);if(c.carriedBy)dropMate(c.carriedBy,0,-200);
 c.caught=P;c.esc=0;c.anchored=false;c.anchorT=0;c.guard=0;c.grab=null;c.climb=false;c.dash=0;c.roll=false;c.pogo=c.pogoArm=false;P.carry=c;P.state='carry';P.t=0;
 hurt(10,c.x,c.y-60,K.catchTxt);shake=8;rumble(c,350,.9);}
function victimInReach(){const K=P.K;let best=null,bd=1e9,SS=null;
 for(const c of chickens){if(c.dead||c.caught||c.guard>0||c.hideT>0)continue;
  const dx=Math.abs(c.x-P.x),top=P.y-P.h-K.up;
  if(dx<P.w/2+K.reach+R&&c.y+R>top&&c.y-R<P.y+6&&dx<bd){SS=SS||staticSolids();const fy=Math.min(P.y,c.y+R);if(wallBetween(P.x,c.x,fy,SS)||wallBetween(P.x,c.x,fy-50,SS))continue;bd=dx;best=c;}} // no atrapa a través de paredes
 return best;}
function boxHitsH(x,fy,SS,h){const l=x-P.w/2,r=x+P.w/2,t=fy-h,b=fy-1;return SS.some(p=>!(r<=p.x||l>=p.x+p.w||b<=p.y||t>=p.y+p.h));}
function boxHits(x,fy,SS){const l=x-P.w/2,r=x+P.w/2,t=fy-P.h,b=fy-1;return SS.some(p=>!(r<=p.x||l>=p.x+p.w||b<=p.y||t>=p.y+p.h));}
function wallBetween(x1,x2,fy,SS){const a=Math.min(x1,x2),b=Math.max(x1,x2),yy=fy-30;return SS.some(p=>p.t!=='grate'&&p.x<b&&p.x+p.w>a&&p.y<yy&&p.y+p.h>yy);}
function relocate(tg,dist,quiet){if(!P)return false;const SS=staticSolids().filter(p=>!(P.K.cat&&p.t==='grate')),fy=tg.y+R,D=dist||620,cat=P.K.cat;
 const tries=[];if(L.pan==='x'){for(const k of[1,.84,1.16,.68,.52,.36])tries.push({x:tg.x-D*k*LDIR(),minY:fy-(cat?260:200)});}
 else for(const k of[1,-1,.6,-.6,.35,-.35,.15,-.15])tries.push({x:tg.x+k*480,minY:fy+120});
 for(const tr of tries){const x=tr.x;if(x<L.x0+P.w||x>L.x1-P.w)continue;
  let top=null;for(const p of SS){if(p.t==='kunai'||p.t==='gate')continue;if(x>p.x+P.w/2&&x<p.x+p.w-P.w/2&&p.y>=tr.minY&&(L.pan==='x'||p.y<fy+620)&&(top===null||p.y<top.y))top=p;}
  if(!top||boxHits(x,top.y,SS))continue;if(L.pan==='x'&&!cat&&wallBetween(x,tg.x,top.y,SS))continue;
  if(Math.hypot(x-tg.x,top.y-fy)<260)continue;
  P.x=x;P.y=top.y;P.vx=P.vy=0;P.stuck=0;P.lastX=x;if(!quiet)pop(P.x,P.y-P.h-24,'¡Ahí viene '+P.K.short+'!','#ff8a5a');return true;}
 return false;}
function physP(dt,tvx){tvx*=DK().chase*(g12&&P.on12?.7:1);const SS=staticSolids();P.vx+=(tvx-P.vx)*Math.min(1,10*dt);P.vy=Math.min(1600,P.vy+G*dt);
 // las plataformas móviles también lo llevan (se mueven en subpasos: se usa todo lo que avanzaron desde la última vez)
 if(P.grounded&&P.onRef){P.x+=P.onRef.x-P.onX;P.y+=P.onRef.y-P.onY;}P.onRef=null;
 P.x+=P.vx*dt;P.y+=P.vy*dt;P.grounded=false;P.blocked=false;
 for(const p of SS){if(p.t==='grate'&&P.K.cat)continue;
  const l=P.x-P.w/2,r=P.x+P.w/2,t=P.y-P.h,b=P.y;if(r<=p.x||l>=p.x+p.w||b<=p.y||t>=p.y+p.h)continue;
  const pl=r-p.x,pr=p.x+p.w-l,pt=b-p.y,pb=p.y+p.h-t,m=Math.min(pl,pr,pt,pb);
  if(m===pt){P.y-=pt;if(P.vy>0)P.vy=0;P.grounded=true;if(p.ref){P.onRef=p.ref;P.onX=p.ref.x;P.onY=p.ref.y;}}else if(m===pb){P.y+=pb;if(P.vy<0)P.vy=0;}
  else if(m===pl){P.x-=pl;P.blocked=true;P.vx=Math.min(0,P.vx);}else{P.x+=pr;P.blocked=true;P.vx=Math.max(0,P.vx);}}
 if(g12)g12PhysP();
 if(Math.abs(P.vx)>25)P.face=Math.sign(P.vx);P.walk+=Math.abs(P.vx)*dt*.06;
 if(P.y>900){P.carry=null;P.phys=false;P.state='chase';const sl=lagProg();if(sl!==null)P.sp=sl-VANISH;P.hideCd=1.5;}}
function floorAhead(dir){const SS=staticSolids(),x=P.x+dir*(P.w/2+6);return SS.some(p=>x>p.x&&x<p.x+p.w&&p.y>=P.y-4&&p.y<P.y+30);}
function throwAt(tg){const K=P.K,sx=P.x+P.face*10,sy=P.y-P.h*.85,T=clamp(Math.abs(tg.x-sx)/520,.55,1.1),g=1300;
 P.face=Math.sign(tg.x-P.x)||P.face;projs.push({kind:K.thr,enemy:1,x:sx,y:sy,vx:(tg.x-sx)/T,vy:(tg.y-sy-.5*g*T*T)/T,g,t:0,rot:0});P.throwCd=K.thrCd;}
/* Salto de obstáculos: si se atasca o el objetivo está fuera de su alcance, se agacha y salta en arco a la plataforma
   que más lo acerque (sin pasar de K.leap de subida). Si no llega de una vez, sube por escalones. */
function findLeap(tg){const K=P.K,SS=staticSolids().filter(p=>p.t!=='kunai'&&p.t!=='gate'&&!(K.cat&&p.t==='grate')).concat(g12Pads()),fy=P.y,tfy=tg.y+R,
  LD=SS.filter(p=>p.t!=='mover'), // no salta a plataformas móviles: cuando llegue ya no estarían ahí
 
  now=Math.hypot(P.x-tg.x,(fy-tfy)*1.5),dirT=Math.sign(tg.x-P.x)||P.face,aim=tg.x-dirT*90;let best=null,bs=1e9;
 for(const p of LD){const top=p.y;if(top<fy-K.leap||top>fy+700)continue;const lo=p.x+P.w/2+4,hi=p.x+p.w-P.w/2-4;if(lo>hi)continue;
  // apunta a quedar ~90 px antes del ave (por su lado), dentro de la plataforma y de su alcance
  const lx=clamp(clamp(aim,P.x-640,P.x+640),lo,hi);if(Math.abs(lx-P.x)<30&&Math.abs(top-fy)<20)continue;
  // agachado cabe en huecos bajos (se comprueba con 100 px de alto como máximo)
  if(boxHitsH(lx,top,SS,Math.min(P.h,100)))continue;const d=Math.hypot(lx-tg.x,(top-tfy)*1.5);if(d>now-40)continue;const s=d+Math.abs(lx-P.x)*.1;
  if(s<bs){bs=s;best={x:lx,y:top};}}
 return best;}
function startLeap(){const to=P.leapTo;if(!to){P.state='chase';return;}const dx=to.x-P.x,dy=to.y-P.y,T=clamp(.45+Math.hypot(dx,dy)/1100,.5,1.1);
 P.lsx=P.x;P.lsy=P.y;P.lvx=dx/T;P.lvy=(dy-.5*G*T*T)/T;P.lT=T;P.state='leap';P.t=0;P.face=Math.sign(dx)||P.face;puff(P.x,P.y,8,'#c9a97a');}
function flyLeap(){const t=Math.min(P.t,P.lT);P.x=P.lsx+P.lvx*t;P.y=P.lsy+P.lvy*t+.5*G*t*t;P.vx=P.lvx;P.vy=P.lvy+G*t;P.grounded=false;
 if(P.t>=P.lT){P.x=P.leapTo.x;P.y=P.leapTo.y;P.vx=P.vy=0;P.grounded=true;P.blocked=false;P.state='chase';P.cd=.5;P.leapCd=1.1;P.stuck=0;P.underT=0;P.lastX=P.x;P.leapTo=null;puff(P.x,P.y,10,'#c9a97a');shake=Math.max(shake,4);}}
/* El perseguidor sigue un rastro invisible (P.sp, en px de avance). Solo aparece en pantalla cuando el rastro
   queda a menos de APPEAR del ave más rezagada, y desaparece si la bandada le saca más de VANISH. */
const TRAIL={granjero:150,esposa:165,trabajador:130,gato:185,perro:172,felino:188,perra:170,rastreador:176},START_GAP=2600,APPEAR=720,VANISH=1500,PASO=70;
function lagProg(){let m=null;for(const c of chickens)if(!c.dead&&!c.caught){const p=prog(c);if(m===null||p<m)m=p;}return m;}
function laggard(){let tg=null;for(const c of chickens)if(!c.dead&&!c.caught&&(!tg||prog(c)<prog(tg)))tg=c;return tg;}
const pProg=()=>L.pan==='x'?P.x*LDIR():-(P.y-R);
const Pon=()=>!!P&&P.phys&&P.state!=='intro';
function trackDist(sl,dt){const d=sl-P.sp,v=(d-P.dist)/Math.max(dt,1e-3);P.trend+=(clamp(v,-900,900)-P.trend)*Math.min(1,dt*1.5);P.dist=d;}
function materialize(tg){const d=clamp(P.dist,380,APPEAR);
 if(!relocate(tg,d,true)){const sp=L.pan==='x'?L.spawnC.x*LDIR():-(L.spawnC.y-R),sl=prog(tg);
  if(sp<=sl+10&&sl-sp<VANISH&&Math.hypot(L.spawnC.x-tg.x,L.spawnC.y-(tg.y+R))>20){P.x=L.spawnC.x;P.y=L.spawnC.y;}else if(!relocate(tg,300,true))return false;}
 P.phys=true;P.state='chase';P.t=0;P.cd=.6;P.stuck=0;P.vx=P.vy=0;P.lastX=P.x;P.hookCd=.7;
 setBanner('¡ALERTA!',P.K.name+' los alcanzó: ¡huyan!',1.8);pop(P.x,P.y-P.h-34,P.K.shout,'#ff6b4a');return true;}
function vanish(txt){if(!P||P.carry)return;const sl=lagProg();P.phys=false;P.state='chase';P.sp=sl===null?P.sp:Math.min(pProg(),sl-APPEAR-260);P.hideCd=2;
 const tg=laggard();if(txt&&tg)pop(tg.x,tg.y-60,txt,'#9cff8a');}
function updateChaser(dt){if(!P||state!=='play')return;const K=P.K;P.t+=dt;P.cd-=dt;P.throwCd-=dt;P.boost-=dt;P.hideCd-=dt;P.noiseCd-=dt;if(!P.phys){P.lit=false;P.hookFx=0;}
 const sl=lagProg();if(sl===null&&P.state!=='carry')return;
 if(L.g12&&g12Zarpas(dt))return;
 if(!P.phys){
  if(P.state==='intro'){if(P.t>(escena12()||escena13()||escena14()||escena15()?3:2.6)){P.state='chase';P.t=0;}}
  else if(P.state==='wait'){if(P.t>1.8){P.state='chase';P.t=0;}}
  else if(P.state==='stun'){P.stun-=dt;if(P.stun<=0)P.state='chase';}
  else P.sp+=TRAIL[P.key]*CHASE_SPD*DK().chase*(P.boost>0?1.25:1)*dt;
  P.sp=Math.min(P.sp,sl-60);trackDist(sl,dt);
  if(P.state==='chase'&&P.dist<APPEAR&&P.hideCd<=0&&!materialize(laggard()))P.sp=Math.min(P.sp,sl-APPEAR);
  return;}
 if(sl!==null){P.sp=pProg();trackDist(sl,dt);}
 if(P.state==='stun'){P.stun-=dt;physP(dt,0);if(P.stun<=0){P.state='chase';P.t=0;P.cd=.8;}return;}
 if(P.state==='carry'){const c=P.carry;if(!c||c.dead||c.caught!==P){P.carry=null;P.state='chase';physP(dt,0);return;}
  let cx=0,n=0;for(const o of chickens)if(!o.dead&&!o.caught){cx+=o.x;n++;}const away=n?(Math.sign(P.x-cx/n)||-1):-1;
  physP(dt,P.grounded&&floorAhead(away)?away*75:0);P.face=-away;
  hurt(6*dt);drainAcc+=6*dt;if(drainAcc>=6){drainAcc=0;pop(c.x,c.y-56,'−6%','#ff5a4a');rumble(c,180,.5);}return;}
 const tg=K.high?highest():laggard();if(!tg){physP(dt,0);return;}P.target=tg;P.hookCd-=dt;P.hookFx-=dt;P.barkCd-=dt;
 if(K.lamp){const cone=lampCone(),lit=chickens.some(c=>!c.dead&&!c.caught&&litBy(cone,c));if(lit&&!P.lit&&P.litT<=0){pop(P.x,P.y-P.h-40,'¡Los veo!','#fff3a0');P.litT=3;}P.lit=lit;P.litT-=dt;}
 if(K.hook&&P.hookCd<=0&&P.grounded&&P.state==='chase'){for(const c of chickens){if(c.dead||c.caught||c.guard>0)continue;const ddx=Math.abs(c.x-P.x);
   if(ddx>P.w/2+K.reach+R&&ddx<250&&c.y>P.y-P.h-90&&c.y<P.y+4){P.face=Math.sign(c.x-P.x)||P.face;P.hookFx=.4;P.hookTo={x:c.x,y:c.y};
    if(c.anchored){pop(c.x,c.y-50,'¡Aguantó el cayado!','#9cff8a');P.hookCd=3;}else{c.vx=Math.sign(P.x-c.x)*560;c.vy=-240;c.grounded=false;c.climb=false;c.grab=null;pop(c.x,c.y-50,'¡Cayado!','#ffb38a');c.dizzyT=1.3;P.hookCd=4.5;rumble(c,200,.6);}break;}}}
 if(K.dog&&P.barkCd<=0&&tg.y+R<P.y-P.h-K.up-30&&Math.abs(tg.x-P.x)<260){pop(P.x+P.face*30,P.y-P.h-30,'¡GUAU!','#ffe08a');P.barkCd=1.6;}
 if(P.state==='crouch'){physP(dt,0);if(P.t>(K.cat?.2:K.dog?.3:.45))startLeap();return;}
 if(P.state==='leap'){flyLeap();return;}
 if(P.state!=='windup'&&(P.dist>VANISH||P.stuck>4)){vanish(P.dist>VANISH?'¡Lo dejaron atrás!':null);return;}
 const dx=tg.x-P.x,dist=Math.hypot(dx,tg.y-(P.y-P.h/2));
 if(P.state==='windup'){physP(dt,0);if(P.t>(K.cat?.24:K.dog?.3:.4)+(tg.def.stealth?.25:0)){const v=victimInReach();if(v)capture(v);else{P.state='chase';P.cd=.7;}}return;}
 if(P.cd<=0&&P.grounded){const v=victimInReach();if(v){P.state='windup';P.t=0;P.face=Math.sign(v.x-P.x)||P.face;return;}}
 if(K.thr&&P.throwCd<=0&&P.grounded&&Math.abs(dx)<640&&(K.low?Math.abs(dx)>P.w/2+K.reach+R+40&&tg.y+R>P.y-P.h-K.up-60:tg.y+R<P.y-P.h-K.up+20)){throwAt(tg);}
 let dir=Math.abs(dx)>16?Math.sign(dx):0;const sp=K.spd*CHASE_SPD*(L.chase||1)*(P.boost>0?1.3:1)*(dist>600?1.25:1)*(P.lit?1.3:1);
 // objetivo debajo: elige un lado y camina hasta el borde para dejarse caer (sin cambiar de lado a medio camino)
 if(tg.y+R>P.y+60&&Math.abs(dx)<160&&P.grounded){if(!P.dropDir)P.dropDir=P.face||1;dir=P.dropDir;}else if(P.grounded)P.dropDir=0;
 let edge=false;if(dir&&P.grounded&&!K.cat&&tg.y+R<P.y+40&&!floorAhead(dir)){dir=0;edge=true;} // objetivo arriba o a su altura: no se tira al vacío, busca saltar
 if(P.grounded){
  if(K.cat){const up=P.y-(tg.y+R);if(P.underT>.9){}else if(up>50&&Math.abs(dx)<300)P.vy=-Math.min(K.hop,Math.sqrt(2*G*(up+50)));else if(P.blocked&&dir)P.vy=-K.hop*.8;} // con el salto largo listo, deja de brincar
  else if(P.blocked&&dir&&P.stuck<.5)P.vy=-K.hop;} // si sigue atascado, deja de brincar y prepara el salto largo
 physP(dt,dir*sp);
 if(edge||dir&&Math.abs(P.x-P.lastX)<dt*25)P.stuck+=dt;else P.stuck=Math.max(0,P.stuck-dt);P.lastX=P.x;
 P.leapCd-=dt;const above=tg.y+R<P.y-P.h-K.up+10&&Math.abs(dx)<320;P.underT=above?P.underT+dt:Math.max(0,P.underT-dt); // cuenta aunque esté brincando
 if(P.grounded&&P.leapCd<=0&&(P.stuck>.5||P.underT>.9)){const to=findLeap(tg);
  if(to){P.state='crouch';P.t=0;P.leapTo=to;P.vx=0;P.face=Math.sign(to.x-P.x)||P.face;pop(P.x,P.y-P.h-30,'¡HOP!','#ffb38a');}else P.leapCd=.8;}}
/* ---------- proyectiles: granadas, kunais, herraduras y cucharones ---------- */
function explode(x,y){shake=12;noise(260,'¡PUM!');stunFaunaNear(x,y,220,3,'¡Mareado!');for(let k=0;k<30;k++)parts.push({x,y,vx:(Math.random()-.5)*520,vy:(Math.random()-.7)*420,r:8+Math.random()*12,life:0,max:.8+Math.random()*.6,col:Math.random()<.5?'rgba(200,200,190,.8)':'rgba(255,200,90,.85)',gas:1});
 pop(x,y-40,'¡PUM!','#ffcf3f');
 for(const f of fragile)if(!f.broken&&x+150>f.x&&x-150<f.x+f.w&&y+150>f.y&&y-150<f.y+f.h){if(f.cells)breakAt(f,x,y,46,'¡PUM! Hueco');else breakF(f);}
 for(const g of gates)if(!g.opening&&Math.hypot(x-(g.x+g.w/2),y-clamp(y,g.y,g.y+g.h))<160)openGate(g,'¡Pestillo volado!');
 if(Pon()&&Math.hypot(x-P.x,y-(P.y-P.h/2))<220)stunP(3,'¡Humo! No ve nada','#e0e0e0');
 for(const b of boxes)if(b.kind==='pig'&&b.state!=='down'&&Math.hypot(x-b.x,y-(b.y+b.h/2))<190){b.state='daze';b.t=0;pop(b.x,b.y-30,'¡Barrito mareado!','#9cff8a');}
 for(const c of chickens)if(!c.dead&&!pin(c)){const d=Math.hypot(c.x-x,c.y-y);if(d<110){c.vx+=(c.x-x)/(d||1)*320;c.vy-=260;c.grounded=false;c.dizzyT=1;}}}
function updateProjs(dt){if(!projs.length)return;const SS=staticSolids();
 for(let i=projs.length-1;i>=0;i--){const p=projs[i];p.t+=dt;p.vy+=p.g*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.rot+=dt*(p.kind==='kunai'?0:12)*Math.sign(p.vx||1);let done=p.t>3||p.y>800;
  // leche: empuja sin hacer daño y deja charco donde cae
  if(p.kind==='milk'){if(!done)for(const c of chickens){if(c.dead||c.caught||c.carriedBy||Math.hypot(c.x-p.x,c.y-p.y)>R+8)continue;done=true;
    if(!pin(c)&&playTime-(c.milkT||-9)>.5){c.milkT=playTime;c.dizzyT=1;c.vx=Math.sign(p.vx)*380;c.vy=Math.min(c.vy,-200);c.grounded=false;c.climb=false;c.grab=null;pop(c.x,c.y-44,'¡Lechazo!','#ffffff');}break;}
   if(!done){const hit=SS.find(s=>p.x>s.x&&p.x<s.x+s.w&&p.y>s.y&&p.y<s.y+s.h);if(hit){done=true;if(hit.t==='yard'||hit.t==='ground')addPuddle(p.x);puff(p.x,p.y,2,'#ffffff');}}
   if(done)projs.splice(i,1);continue;}
  if(!done&&p.enemy){for(const c of chickens){if(c.dead||c.caught||Math.hypot(c.x-p.x,c.y-p.y)>R+10)continue;
    if(c.shield>0){c.shield--;pop(c.x,c.y-44,'¡Cascarón!','#fff3a0');}else{c.dizzyT=1.4;hurt(6,c.x,c.y-50,p.kind==='rodillo'?'¡Rodillazo!':p.kind==='spoon'?'¡Cucharonazo!':'¡Herradura!');c.vx+=Math.sign(p.vx)*300;c.vy=-260;c.grounded=false;c.anchored=false;c.anchorT=0;c.grab=null;c.climb=false;}
    done=true;puff(p.x,p.y,5,'#ffffff');break;}}
  if(!done&&!p.enemy)for(const f of fauna)if(f.state!=='stun'&&Math.abs(p.x-f.x)<FAUNA[f.kind].w/2+8&&p.y>faunaTop(f)&&p.y<faunaTop(f)+FAUNA[f.kind].h){if(p.kind==='grenade')explode(p.x,p.y);else if(p.kind==='rotten')stunFauna(f,3.5,'¡Puaj!');else stunFauna(f,2.4,'¡Kunai!');done=true;break;}
  if(!done&&!p.enemy&&Pon()&&Math.abs(p.x-P.x)<P.w/2+6&&p.y>P.y-P.h&&p.y<P.y){if(p.kind==='grenade')explode(p.x,p.y);else if(p.kind==='rotten')stunP(3,'¡Huevo podrido!','#b6f05a');else stunP(2.2,'¡Kunai!','#bfe3ff');done=true;}
  if(!done&&p.kind==='kunai')for(const g of gates)if(!g.opening)for(const v of g.levers)if(Math.hypot(p.x-v.x,p.y-v.y)<30){openGate(g,'¡Kunai a la palanca!');v.on=1;done=true;}
  if(!done&&p.kind==='grenade'&&p.t>1.4){explode(p.x,p.y);done=true;}
  if(!done){const hit=SS.find(s=>!(p.t<.05&&s.t==='kunai')&&p.x>s.x&&p.x<s.x+s.w&&p.y>s.y&&p.y<s.y+s.h);
   if(hit){done=true;
    if(p.kind==='grenade')explode(p.x-Math.sign(p.vx)*6,p.y-6);
    else if(p.kind==='kunai'&&hit.h>40&&hit.t!=='kunai'&&hit.t!=='cow'){const px=p.vx>0?hit.x-38:hit.x+hit.w;pegs.push({x:px,y:p.y-4,w:38,h:8,t:'kunai',dir:Math.sign(p.vx)});if(pegs.length>6)pegs.shift();pop(p.x,p.y-24,'¡Clavado!','#bfe3ff');puff(p.x,p.y,4,'#c9c9c9');}
    else puff(p.x,p.y,4,p.kind==='rotten'?'#b6f05a':'#c9a97a');}}
  if(done)projs.splice(i,1);}}
/* ---------- animales obstáculo (Documento Maestro v6) ---------- */
const FAUNA={
 pisco:{name:'Pisco',w:54,h:60,spd:62,see:170,warn:.55,charge:400,chargeT:.65,knock:470,warnTxt:'¡Glu-glu-glu!',hitTxt:'¡Embestida de Pisco!'},
 cabra:{name:'Cabra',w:64,h:58,spd:48,see:190,warn:.6,charge:440,chargeT:.6,knock:540,warnTxt:'¡Beeee!',hitTxt:'¡Cornada!'},
 fara:{name:'Fara',w:40,h:64,hang:1,reach:96,hold:2.4,cool:5},
 sisea:{name:'Sisea',w:56,h:48,spd:34,see:210,warn:.5,charge:640,chargeT:.3,knock:430,warnTxt:'¡Ssssss!',hitTxt:'¡Mordida de Sisea!'},
};
const faunaTop=f=>FAUNA[f.kind].hang?f.y:f.y-FAUNA[f.kind].h;
// retratos de los animales (Barrito ya tiene su sprite ilustrado)
const ANIMAL_SPR={};for(const n of['pisco','cabra','fara','margarita','lulu','sisea'])setTimeout(()=>cutPortrait('img/retratos/'+n+'.jpg',r=>{ANIMAL_SPR[n]=r;}),0);
function stunFauna(f,dur,txt){f.state='stun';f.t=0;f.dur=dur;f.tg=-1;pop(f.x,faunaTop(f)-24,(txt||'¡Distraído!')+' ('+FAUNA[f.kind].name+')','#9cff8a');}
function stunFaunaNear(x,y,r,dur,txt){let n=0;for(const f of fauna)if(f.state!=='stun'&&Math.hypot(f.x-x,faunaTop(f)+FAUNA[f.kind].h/2-y)<r){stunFauna(f,dur,txt);n++;}return n;}
function updateFauna(dt){for(const f of fauna){const F=FAUNA[f.kind];f.t+=dt;
 if(f.quieto){if(f.state!=='sleep')f.state='idle';continue;} // «quieto» (editor): se queda en su sitio, solo respira
 if(f.state==='stun'){if(f.t>f.dur){f.state=F.hang?'cool':'walk';f.t=0;f.cd=.8;}continue;}
 if(F.hang){
  if(f.state==='sleep')continue; // dormida (1.1): la despierta el ruido del rastrillo
  if(f.state==='cool'){if(f.t>F.cool){f.state='idle';f.t=0;}continue;}
  if(f.state==='idle'){for(const c of chickens){if(c.dead||c.caught||c.anchored)continue;if(Math.hypot(c.x-f.x,c.y-(f.y+70))<F.reach){f.state='grab';f.t=0;f.tg=c.i;hurt(2,c.x,c.y-50,'¡Fara jala la cuerda!');rumble(c,250,.6);break;}}continue;}
  const c=chickens[f.tg];
  if(!c||c.dead||c.caught){f.state='cool';f.t=0;f.tg=-1;continue;}
  if(c.anchored){pop(c.x,c.y-50,'¡Anclado: no lo mueve!','#9cff8a');f.state='cool';f.t=0;f.tg=-1;continue;}
  if(Math.hypot(c.x-f.x,c.y-(f.y+70))>F.reach+80){pop(c.x,c.y-50,'¡Contra-tirón!','#9cff8a');f.state='cool';f.t=0;f.tg=-1;continue;}
  if(f.t>F.hold){f.state='cool';f.t=0;f.tg=-1;continue;}
  c.vy+=1500*dt;c.vx+=(f.x-c.x)*3*dt;c.climb=false;c.grab=null;continue;}
 if(f.state==='walk'){f.x+=f.face*F.spd*dt;if(f.x<f.x0){f.x=f.x0;f.face=1;}else if(f.x>f.x1){f.x=f.x1;f.face=-1;}f.cd-=dt;
  if(f.cd<=0)for(const c of chickens){if(c.dead||c.caught)continue;const dx=c.x-f.x;if(Math.abs(dx)<F.see&&Math.abs(c.y+R-f.y)<70){
   if(f.grupo&&chickens.filter(o=>!o.dead&&!o.caught&&Math.hypot(o.x-c.x,o.y-c.y)<110).length>=3){f.cd=1.6;f.face=-Math.sign(dx)||f.face;pop(f.x,f.y-F.h-26,'¡Glu…! Son muchos','#9cff8a');break;}f.face=Math.sign(dx)||f.face;f.state='warn';f.t=0;pop(f.x,f.y-F.h-26,F.warnTxt,'#ffcf3f');break;}}}
 else if(f.state==='warn'){if(f.t>F.warn){f.state='charge';f.t=0;f.hit=[];}}
 else if(f.state==='charge'){f.x+=f.face*F.charge*dt;const end=f.t>F.chargeT||f.x<=f.x0||f.x>=f.x1;f.x=clamp(f.x,f.x0,f.x1);
  for(const c of chickens){if(c.dead||c.caught||f.hit.includes(c.i))continue;
   if(Math.abs(c.x-f.x)<F.w/2+R&&c.y+R>f.y-F.h+10&&c.y-R<f.y){f.hit.push(c.i);
    if(pin(c)||c.guard>0){stunFauna(f,1.6,'¡Rebotó!');break;}
    c.dizzyT=1.4;c.vx=f.face*F.knock;c.vy=-430;c.grounded=false;c.climb=false;c.grab=null;hurt(3,c.x,c.y-50,F.hitTxt);rumble(c,160,.5);}}
  if(end&&f.state==='charge'){f.state='rest';f.t=0;}}
 else if(f.state==='rest'){if(f.t>1.3){f.state='walk';f.t=0;f.cd=.6;}}}}
/* ---------- Margarita: chorros de leche que dejan charcos resbalosos ---------- */
function addPuddle(x){if(!milk)return;const a=x-45,b=x+45,m=milk.puddles.find(q=>a<q.x+q.w&&b>q.x);
 if(m){const l=Math.min(m.x,a),r=Math.min(Math.max(m.x+m.w,b),l+240);m.x=l;m.w=r-l;m.life=9;}else milk.puddles.push({x:a,w:90,life:9});}
function updateMilk(dt){if(!milk)return;const cow=L.plats.find(p=>p.t==='cow');if(!cow)return;milk.t+=dt;
 for(let i=milk.puddles.length-1;i>=0;i--){milk.puddles[i].life-=dt;if(milk.puddles[i].life<=0)milk.puddles.splice(i,1);}
 if(milk.state==='wait'){if(milk.t>=L.milk.every){milk.state='warn';milk.t=0;pop(cow.x+cow.w+20,cow.y-30,'¡Muuu… leche!','#ffffff');}}
 else if(milk.state==='warn'){if(milk.t>.8){milk.state='spray';milk.t=0;}}
 else{milk.sp-=dt;if(milk.sp<=0){milk.sp=.06;projs.push({kind:'milk',x:cow.x+cow.w+18,y:cow.y+34,vx:300+Math.random()*180,vy:-260-Math.random()*90,g:1400,t:0,rot:0,enemy:true});}
  if(milk.t>.9){milk.state='wait';milk.t=0;}}}
/* ---------- Lulú, la ternera en estampida ---------- */
function updateCalf(dt){if(!calf)return;calf.t+=dt;const ev=L.calf.every;
 if(calf.state==='wait'){if(calf.t>=ev){calf.state='warn';calf.t=0;calf.dir=-1;calf.x=L.x1+260;setBanner('¡MUUUU!','Lulú viene en estampida: ¡salten o súbanse a algo!',1.6);}}
 else if(calf.state==='warn'){if(calf.t>1.5){calf.state='run';calf.t=0;}}
 else{calf.x+=calf.dir*680*dt;
  for(const c of chickens){if(c.dead||c.caught)continue;c.calfCd-=dt;if(c.calfCd>0)continue;
   if(Math.abs(c.x-calf.x)<62&&c.y+R>-70){c.calfCd=1;c.dizzyT=1.4;c.anchored=false;c.anchorT=0;c.grab=null;c.vy=-720;c.vx=calf.dir*420;c.grounded=false;hurt(6,c.x,c.y-50,'¡Pisotón de Lulú!');}}
  if(Pon()&&P.state!=='stun'&&Math.abs(P.x-calf.x)<70&&P.y>-40)stunP(2.2,'¡Atropellado por Lulú!','#ffcf3f');
  if(calf.x<L.x0-300){calf.state='wait';calf.t=0;}}}
/* ---------- cámara ---------- */
function updateCamera(dt){if(state==='edit')return; // editor: la cámara la mueve js/editor.js
 if(tour&&state==='play')return tourCamera(dt);
 const alive=chickens.filter(c=>!c.dead);if(!alive.length)return;
 let mx=1e9,Mx=-1e9,my=1e9,My=-1e9,ax=0,ay=0;for(const c of alive){mx=Math.min(mx,c.x);Mx=Math.max(Mx,c.x);my=Math.min(my,c.y);My=Math.max(My,c.y);ax+=c.x;ay+=c.y;}
 ax/=alive.length;ay/=alive.length;const pm=players[meIdx]||players[0],s=pm?chickens[pm.sel]:alive[0];
 let tx=(ax+(s.dead?ax:s.x))/2,ty=(ay+(s.dead?ay:s.y))/2-40;
 if(!inGame())ty-=H*.3/cam.z;
 // en celular la cámara se acerca un poco más: la pantalla es pequeña y las aves se veían diminutas
 const MZ=window.RR_MOBILE?1.24:1,zMax=H/520*MZ,zMin=H/1900,zt=clamp(Math.min(W/(Mx-mx+440),H/(My-my+380))*MZ,zMin,zMax);
 cam.z+=(zt-cam.z)*Math.min(1,dt*2.5);
 const hw=W/2/cam.z,hh=H/2/cam.z;tx=hw*2>(L.x1-L.x0+160)?(L.x0+L.x1)/2:clamp(tx,L.x0-60+hw,L.x1+60-hw);ty=Math.min(ty,160-hh);
 cam.x+=(tx-cam.x)*Math.min(1,dt*4);cam.y+=(ty-cam.y)*Math.min(1,dt*4);
 if(!isFinite(cam.x)||!isFinite(cam.y)||!isFinite(cam.z)){cam.x=isFinite(tx)?tx:L.cps[0].x;cam.y=isFinite(ty)?ty:-200;cam.z=isFinite(zt)?zt:1;}
}

/* ---------- dibujo: utilidades ---------- */
function ell(x,y,rx,ry,rot,fill,lw){ctx.beginPath();ctx.ellipse(x,y,rx,ry,rot||0,0,Math.PI*2);if(fill){ctx.fillStyle=fill;ctx.fill();}if(lw){ctx.lineWidth=lw;ctx.strokeStyle=OUT;ctx.stroke();}}
function poly(pts,fill,lw){ctx.beginPath();ctx.moveTo(pts[0][0],pts[0][1]);for(let i=1;i<pts.length;i++)ctx.lineTo(pts[i][0],pts[i][1]);ctx.closePath();if(fill){ctx.fillStyle=fill;ctx.fill();}if(lw){ctx.lineWidth=lw;ctx.strokeStyle=OUT;ctx.stroke();}}
function rr(x,y,w,h,r){ctx.beginPath();if(ctx.roundRect)ctx.roundRect(x,y,w,h,r);else ctx.rect(x,y,w,h);}
function tile(im,x,y,w,h,tw,th){ctx.save();ctx.beginPath();ctx.rect(x,y,w,h);ctx.clip();for(let yy=y;yy<y+h;yy+=th)for(let xx=x;xx<x+w;xx+=tw)ctx.drawImage(im,xx,yy,tw+.5,th+.5);ctx.restore();}

/* ---------- sombras e iluminación ---------- */
// piso que hay debajo de un punto: la plataforma más alta que quede bajo los pies
function floorBelow(x,y){let best=null;for(const p of L.plats){if(p.t==='secret'&&!revealed)continue;if(x<p.x||x>p.x+p.w||p.y<y-2)continue;if(best===null||p.y<best)best=p.y;}return best;}
// sombra de contacto: más pequeña y tenue cuanto más alto está el ave; se corre un poco hacia donde cae la luz
function drawShadow(c){if(RRConfig.settings.video.light==='off')return;const gy=floorBelow(c.x,c.y+R-4);if(gy===null)return;
 const h=clamp((gy-(c.y+R))/260,0,1);if(h>=1)return;ctx.globalAlpha=.42*(1-h*.85);ell(c.x+8*(1-h),gy-1,R*(1.25-.5*h),R*.28*(1-.4*h),0,'#120a05',0);ctx.globalAlpha=1;}
let lightCv=null,lightCx=null;
const AMBIENT={barn:.36,yard:.5};
/* capa de luz: se pinta toda en tono oscuro cálido y se "perforan" círculos de luz (bandada, nidos, meta, linterna) */
function drawLighting(t){const q=RRConfig.settings.video.light;if(q==='off')return;
 const LD=q==='low'?3:2,lw=Math.ceil(W/LD),lh=Math.ceil(H/LD),z=cam.z; // en baja, a un tercio: casi igual a la vista y mucho más barato
 if(!lightCv){lightCv=document.createElement('canvas');lightCx=lightCv.getContext('2d');}
 if(lightCv.width!==lw||lightCv.height!==lh){lightCv.width=lw;lightCv.height=lh;}
 const g=lightCx,sx=x=>((x-cam.x)*z+W/2)/LD,sy=y=>((y-cam.y)*z+H/2)/LD,k=z/LD;
 g.globalCompositeOperation='source-over';g.clearRect(0,0,lw,lh);
 g.fillStyle='rgba(22,12,28,'+(L.rain?AMBIENT.yard:AMBIENT.barn)+')';g.fillRect(0,0,lw,lh);
 g.globalCompositeOperation='destination-out';
 const hole=(x,y,r,a)=>{const X=sx(x),Y=sy(y),R2=r*k;if(X<-R2||X>lw+R2||Y<-R2||Y>lh+R2)return;const gr=g.createRadialGradient(X,Y,R2*.08,X,Y,R2);gr.addColorStop(0,'rgba(0,0,0,'+a+')');gr.addColorStop(.55,'rgba(0,0,0,'+a*.55+')');gr.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=gr;g.beginPath();g.arc(X,Y,R2,0,6.2832);g.fill();};
 const alive=chickens.filter(c=>!c.dead);let fx=0,fy=0;for(const c of alive){fx+=c.x;fy+=c.y;}
 if(alive.length){fx/=alive.length;fy/=alive.length;hole(fx,fy-30,430+alive.length*40,1);for(const c of alive)hole(c.x,c.y-20,150,.55);}
 for(const cp of L.cps)hole(cp.x,cp.y-34,150+Math.sin(t*3+cp.x)*8,.7);
 if(L.goal)hole(L.goal.x,L.goal.y-40,260,.9);
 const lit=P&&P.phys&&P.K.lamp&&P.state!=='carry';
 if(lit&&q==='high'){const cone=lampCone(),X=sx(cone.ox),Y=sy(cone.oy),len=cone.len*k,gr=g.createRadialGradient(X,Y,4,X,Y,len);
  gr.addColorStop(0,'rgba(0,0,0,.95)');gr.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=gr;g.beginPath();g.moveTo(X,Y);g.arc(X,Y,len,cone.a-cone.half*1.15,cone.a+cone.half*1.15);g.closePath();g.fill();hole(cone.ox,cone.oy,70,.9);}
 if(L.g11)g11Light(g,hole,sx,sy,k,q);if(L.g12)g12Light(g,hole,sx,sy,k);
 // el perseguidor que se acerca oscurece un poco la escena (más con el corazón latiendo)
 g.globalCompositeOperation='source-over';
 const dg=dangerLevel();if(dg>0){g.fillStyle='rgba(60,0,0,'+(.12*dg).toFixed(3)+')';g.fillRect(0,0,lw,lh);}
 ctx.save();ctx.setTransform(1,0,0,1,0,0);ctx.imageSmoothingEnabled=true;ctx.drawImage(lightCv,0,0,cv.width,cv.height);
 // resplandor cálido alrededor de la bandada y de los nidos (suma luz sobre el dibujo)
 if(q==='high'){ctx.globalCompositeOperation='lighter';ctx.setTransform(DPR*z,0,0,DPR*z,DPR*(W/2-cam.x*z),DPR*(H/2-cam.y*z));
  const glow=(x,y,r,a)=>{const gr=ctx.createRadialGradient(x,y,2,x,y,r);gr.addColorStop(0,'rgba(255,190,90,'+a+')');gr.addColorStop(1,'rgba(255,190,90,0)');ctx.fillStyle=gr;ctx.beginPath();ctx.arc(x,y,r,0,6.2832);ctx.fill();};
  if(alive.length)glow(fx,fy-30,260,.07);for(const cp of L.cps)glow(cp.x,cp.y-34,90,.10+.03*Math.sin(t*3+cp.x));if(L.goal)glow(L.goal.x,L.goal.y-40,160,.16);}
 ctx.restore();}

/* ---------- dibujo: pollos ---------- */
function drawChicken(c){
 if(c.def.look&&!c.def.cut)return drawProcChicken(c);
 const d=c.def,st=c.st,t=c.anim;if(c._rst!==st){if(c._rst==='anchor')c._relAt=clock;c._rst=st;c._rt0=clock;}c.stT=clock-c._rt0;c.relT=c._relAt===undefined?1e9:clock-c._relAt;const fr=pickFrame(d,st,t,c);
 if(!ok(fr.img)){ell(c.x,c.y,R,R,0,d.col,3);return;}
 const own=fr!==d.frames.idle,Hs=fr.h,Ws=fr.w;
 ctx.save();ctx.translate(c.x+(panicOf(c)?(Math.random()-.5)*2.4:0),c.y+R);ctx.scale((c.face||1)*(d.flip||1),1);
 if(d.frames.anims){ // las secuencias ya traen la pose: solo rayas de velocidad, temblor al jalar y balanceo colgado
  if(st==='run'){ctx.strokeStyle='rgba(255,255,255,.45)';ctx.lineWidth=2.5;ctx.lineCap='round';ctx.beginPath();for(const yy of[-40,-28,-16]){ctx.moveTo(-26,yy);ctx.lineTo(-42-Math.random()*6,yy);}ctx.stroke();}
  else if(st==='anchor'&&c.strain>0)ctx.translate((Math.random()-.5)*c.strain*4,0);
  else if((st==='push'||st==='pull')&&c.pulling)ctx.translate(Math.random()-.5,0);
  else if(st==='hang'){const rx=(fr.rx-fr.cx)*Ws;ctx.translate(rx,-Hs);ctx.rotate(Math.sin(t*2.5)*.08);ctx.translate(-rx,Hs);}}
 else if(st==='idle'&&!d.fullAnim){const b=Math.sin(t*3.2);ctx.scale(1+.015*b,1-.02*b);}
 else if(st==='run'){const ph=t*16;ctx.strokeStyle='rgba(255,255,255,.45)';ctx.lineWidth=2.5;ctx.lineCap='round';ctx.beginPath();for(const yy of[-40,-28,-16]){ctx.moveTo(-26,yy);ctx.lineTo(-42-Math.random()*6,yy);}ctx.stroke();
  if(!d.fullAnim){ctx.translate(0,-Math.abs(Math.sin(ph))*4);if(!own)ctx.rotate(.12);ctx.scale(1+.04*Math.sin(ph*2),1-.04*Math.sin(ph*2));}}
 else if(st==='air'){ctx.translate(0,-Hs/2);if(c.flapping)ctx.scale(1,1+.06*Math.sin(t*34));ctx.rotate(c.vy<0?-.05:.06);if(!own&&c.vy<-150)ctx.scale(.93,1.08);ctx.translate(0,Hs/2);}
 else if(st==='anchor'){if(c.strain>0)ctx.translate((Math.random()-.5)*c.strain*4,0);if(!own){ctx.rotate(-.08);ctx.scale(1.12,.84);}else if(c.pullHeld)ctx.rotate(-.2+Math.sin(t*20)*.03);}
 else if(st==='push'){if(d.frames.push&&[].concat(d.frames.push).includes(fr))ctx.translate(Math.random()-.5,0);else{ctx.translate(-4,0);ctx.rotate(.32+Math.sin(t*14)*.03);ctx.translate(Math.random()-.5,0);}}
 else if(st==='pull'){if(fr===d.frames.pull){ctx.rotate(c.pulling?-.06+Math.sin(t*18)*.02:0);}else{ctx.rotate(c.pulling?-.3:-.12);}ctx.translate(c.pulling?Math.random()-.5:0,0);}
 else if(st==='climb'){ctx.translate(0,Math.sin(t*12)*(Math.abs(c.vy)>1?2:0));}
 else if(st==='caught'){ctx.translate(0,-Hs/2);ctx.rotate(-.5+Math.sin(t*28)*.15);ctx.translate(0,Hs/2);}
 else if(st==='carried'){ctx.translate(0,-Hs/2);ctx.rotate(-.35+Math.sin(t*16)*.3);ctx.translate(0,Hs/2);}
 else if(st==='gassed'){ctx.translate(0,-Hs/2);ctx.rotate((fr===d.frames.gas?-.15:-.45)+Math.sin(t*30)*.08);ctx.translate(0,Hs/2);}
 else if(st==='hang'){if(own){const rx=(fr.rx-fr.cx)*Ws;ctx.translate(rx,-Hs);ctx.rotate(Math.sin(t*2.5)*.08);ctx.translate(-rx,Hs);}else{ctx.translate(-10,-Hs*.45);ctx.rotate(.22+Math.sin(t*2.5)*.14);ctx.translate(10,Hs*.45);}}
 if(d.rig&&fr===d.frames.idle&&sprOk(d.rig)){const q=legPose(c,st,t),flap=c.flapping||st==='carried'||(st==='air'&&c.vy<-150),Wd=d.rig.w*Hs/d.rig.h;
  // aleteo: un ala detrás y otra delante del cuerpo, batiendo rápido (más lento si solo va subiendo)
  const wa=flap?-.35+.95*Math.sin(t*(c.flapping||st==='carried'?32:14)):0,wl=Hs*.5,wc=d.wing||d.col,sx=-Wd*.06,sy=-Hs*.56;
  if(flap)wing(sx+4,sy-3,wl*.92,wa+.12,wc,true);
  drawRig(d.rig,Hs,fr.cx,.22,q[0],q[1],q[2],q[3]);
  if(flap)wing(sx,sy,wl,wa,wc,false);}
 else if(imgOk(fr.img))ctx.drawImage(fr.img,-fr.cx*Ws,-Hs,Ws,Hs);
 else{ // cuadro sin cargar (red lenta o imagen perdida): nunca dejar al ave invisible
  const alt=framesOf(d).find(f=>imgOk(f.img));if(alt){const w2=alt.w*Hs/alt.h;ctx.drawImage(alt.img,-(alt.cx||.5)*w2,-Hs,w2,Hs);}
  else if(d.look){ctx.save();ctx.scale(Hs/60,Hs/60);drawBird(d.look,{wing:0},t);ctx.restore();}
  else{ell(0,-Hs*.45,Hs*.32,Hs*.42,0,d.col||'#f4d35e',3);}}
 if(st==='gassed'&&fr!==d.frames.gas){ctx.globalAlpha=.5;ell(8,-Hs*.6,16,12,0,'rgba(150,200,60,.8)',0);ell(-6,-Hs*.3,12,9,0,'rgba(210,200,70,.7)',0);ctx.globalAlpha=1;ctx.strokeStyle='#6d9a2a';ctx.lineWidth=2;ctx.beginPath();for(let i=0;i<3;i++){const yy=-Hs*.9+i*7;ctx.moveTo(10,yy);ctx.quadraticCurveTo(16,yy-4,22,yy);}ctx.stroke();}
 if(c.hitFx>0){const k=1-c.hitFx/.5;ctx.globalAlpha=Math.max(0,1-k);ctx.strokeStyle='#fff';ctx.lineWidth=5;ctx.lineCap='round';ctx.beginPath();ctx.arc(6,-Hs*.5,26+k*16,-1.15,.95);ctx.stroke();ctx.globalAlpha=1;}
 if((st==='anchor'&&(c.strain>0||c.pullHeld))||st==='push'||st==='hang'||st==='caught'){const sy=-Hs*.8+((t*30)%10);poly([[-6,sy-5],[-3.5,sy+1],[-8.5,sy+1]],'#6cc6ff',2);}
 ctx.restore();
}
/* reacciones cómicas sobre la cabeza: pánico, mareo, alegría, esfuerzo y llanto */
const panicOf=c=>!c.dead&&!c.caught&&!!P&&P.phys&&P.state!=='stun'&&Math.hypot(c.x-P.x,c.y-(P.y-P.h/2))<270;
function drop(x,y,s,col){ctx.beginPath();ctx.moveTo(x,y-6*s);ctx.quadraticCurveTo(x+4.5*s,y,x,y+3.5*s);ctx.quadraticCurveTo(x-4.5*s,y,x,y-6*s);ctx.fillStyle=col;ctx.fill();ctx.lineWidth=1.5;ctx.strokeStyle=OUT;ctx.stroke();}
function heart(x,y,s){ctx.beginPath();ctx.moveTo(x,y+4*s);ctx.bezierCurveTo(x-7*s,y-1*s,x-4*s,y-7*s,x,y-3*s);ctx.bezierCurveTo(x+4*s,y-7*s,x+7*s,y-1*s,x,y+4*s);ctx.fillStyle='#ff5f7e';ctx.fill();ctx.lineWidth=1.5;ctx.strokeStyle=OUT;ctx.stroke();}
function drawEmote(c,t){if(c.dead||c.exitA!==undefined||c.entryY!==undefined)return;const top=c.y+R-c.def.frames.idle.h-4,x=c.x;
 if(c.caught){for(let i=0;i<2;i++){const k=(t*1.8+i*.5)%1;drop(x+(i?14:-14)+(i?1:-1)*k*10,top+18+k*16,1.1,'#7fd0ff');}return;}
 if(c.dizzyT>0||c.st==='gassed'){ctx.globalAlpha=Math.min(1,(c.dizzyT||1)*2);for(let i=0;i<3;i++){const a=t*6+i*2.1;poly(STAR.map(([sx,sy])=>[sx+x+Math.cos(a)*20,sy+top+2+Math.sin(a)*5]),'#ffe14a',1.5);}ctx.globalAlpha=1;}
 else if(panicOf(c)){for(let i=0;i<2;i++){const k=(t*2.2+i*.5)%1,s=i?1:-1;ctx.globalAlpha=1-k;drop(x+s*(16+k*12),top+12-k*10+k*k*14,1.15,'#9fe0ff');}ctx.globalAlpha=1;}
 if(c.happyT>0){ctx.globalAlpha=Math.min(1,c.happyT*1.5);for(let i=0;i<2;i++){const k=((1.6-c.happyT)*.9+i*.35)%1;heart(x+(i?16:-14)+Math.sin(t*5+i)*3,top+6-k*26,1.35);}ctx.globalAlpha=1;}
 if((c.st==='push'||c.st==='pull'||c.carrying)&&Math.sin(t*7)>0){ctx.globalAlpha=.75;const k=(t*1.5)%1;ell(x-c.face*(12+k*8),top+6-k*12,4+k*4,3+k*3,0,'#ffffff',1);ctx.globalAlpha=1;}}
function drawDeath(f){
 const an=f.def.frames.anims;
 if(an&&an.explodes){const A=an.explodes,fr=A[Math.min(A.length-1,Math.floor(f.t*7))],a=f.t<1.45?1:Math.max(0,1-(f.t-1.45)/.35);
  if(ok(fr.img)){ctx.globalAlpha=a;ctx.save();ctx.translate(f.x,f.y);ctx.drawImage(fr.img,-fr.cx*fr.w,-fr.h,fr.w,fr.h);ctx.restore();ctx.globalAlpha=1;return;}}
 if(f.kind===1){const fr=f.def.frames.idle,a=f.t<1.2?1:Math.max(0,1-(f.t-1.2)/.5),k=Math.min(1,f.t/.07);
  ctx.globalAlpha=a;ell(f.x,f.y-1,34,5,0,'rgba(30,18,8,.4)',0);ctx.save();ctx.translate(f.x,f.y);ctx.scale(1+.75*k,1-.8*k);
  if(ok(fr.img))ctx.drawImage(fr.img,-fr.cx*fr.w,-fr.h,fr.w,fr.h);else ell(0,-R,R,R,0,f.def.col,3);ctx.restore();
  for(let i=0;i<3;i++){const an=f.t*5+i*2.1,sx=f.x+Math.cos(an)*28,sy=f.y-24+Math.sin(an)*7,p=[];
   for(let j=0;j<10;j++){const r=j%2?3:7,b=-Math.PI/2+j*Math.PI/5+f.t*3;p.push([sx+Math.cos(b)*r,sy+Math.sin(b)*r]);}poly(p,'#ffe14a',1.5);}
  ctx.globalAlpha=1;return;}
 const a=Math.max(0,1-f.t/1.1);
 for(let k=0;k<5;k++){ctx.globalAlpha=a*.8;ell(f.x+(k-2)*12*(1+f.t),f.y-4-f.t*10,8+f.t*18,5+f.t*8,0,'#b89a6e',0);}
 ctx.globalAlpha=1;ell(f.x,f.y-1,26,4,0,'rgba(30,18,8,.4)',0);
 const fx=f.x+Math.sin(f.t*3)*16,fy=f.y-60+f.t*18,rot=Math.sin(f.t*3)*.7;
 ctx.save();ctx.translate(fx,fy);ctx.rotate(rot);ctx.beginPath();ctx.moveTo(-12,0);ctx.quadraticCurveTo(0,-9,13,0);ctx.quadraticCurveTo(0,9,-12,0);ctx.fillStyle=f.def.wing;ctx.fill();ctx.lineWidth=2.5;ctx.strokeStyle=OUT;ctx.stroke();ctx.beginPath();ctx.moveTo(-15,0);ctx.lineTo(11,0);ctx.lineWidth=1.5;ctx.stroke();ctx.restore();
}
function ropePt(c){
 if(c.st==='hang'){const f=pickFrame(c.def,'hang',0);if(f.rx!==undefined&&f!==c.def.frames.idle)return[c.x+c.face*(f.rx-f.cx)*f.w,c.y+R-f.h+2];}
 return[c.x-c.face*12,c.y-4];}
function drawRope(s){
 const a=chickens[s.a],b=chickens[s.b];if(a.dead||b.dead)return;if(a.exitA!==undefined||b.exitA!==undefined||entry12)return; // bajando por la trampilla / llegando al 1.2
 const[ax,ay]=ropePt(a),[bx,by]=ropePt(b),d=Math.hypot(bx-ax,by-ay);
 const sag=Math.max(0,s.rest*1.4-d)*.7+4,mx=(ax+bx)/2,my=(ay+by)/2+sag,ten=clamp((d-s.rest)/(s.max-s.rest),0,1);
 ctx.lineCap='round';ctx.beginPath();ctx.moveTo(ax,ay);ctx.quadraticCurveTo(mx,my,bx,by);ctx.strokeStyle=OUT;ctx.lineWidth=8-ten*2;ctx.stroke();
 ctx.lineWidth=5-ten*1.5;ctx.strokeStyle=ten>.9?'#ff6a4a':'#d9b27a';ctx.stroke();
 ctx.setLineDash([5,7]);for(let k=0;k<3;k++){ctx.lineDashOffset=-k*4;ctx.strokeStyle=ROPE_COLS[(k+s.a)%4];ctx.lineWidth=2.4-ten;ctx.stroke();}ctx.setLineDash([]);
}

/* ---------- dibujo: cerdo ---------- */
// elige la animación según lo que le pasa: carga → suelta el gas → mareado / noqueado; agarrado del collar; empujado
function pigSprite(g,t){if(!PIGS||!ok(pigAnim.idle))return false;
 const grab=chickens.some(c=>!c.dead&&c.grab===g),st=g.state;let k='idle',f;
 if(st==='charge'){k='charge';f=Math.min(5,Math.floor(g.t/.95*6));}
 else if(st==='blast'){k='blast';f=Math.min(5,Math.floor(g.t/.6*6));}
 else if(st==='down'){k='down';f=Math.min(3,Math.floor(g.t*4));}
 else if(st==='daze'){k='daze';f=Math.floor(t*6);}
 else if(grab){k='grabbed';g.grabT=(g.grabT||0)+1/60;f=g.grabT<1?Math.min(3,Math.floor(g.grabT*4)):2+Math.floor(t*4)%2;}
 else if(g.push||g.resisting){k='pushed';f=1+Math.floor(t*7)%4;}
 else f=Math.floor(g.breath*6);
 if(!grab)g.grabT=0;const A=PIGS.anim[k],im=ok(pigAnim[k])?pigAnim[k]:pigAnim.idle,B=im===pigAnim[k]?A:PIGS.anim.idle;f=((f%B.n)+B.n)%B.n;
 const s=PIG.dw/PIGS.ancho_visible,[ax,ay]=PIGS.ancla;
 ctx.drawImage(im,f*B.fw,0,B.fw,B.fh,-ax*s,-ay*s,B.fw*s,B.fh*s);
 // nube de gas desde la parte trasera (la hoja mira a la derecha: la cola queda a la izquierda)
 const G=PIGS.gas;if(g.gasT!==undefined&&g.gasT<1&&ok(pigAnim.gas)){const gf=Math.min(G.n-1,Math.floor(g.gasT*G.fps)),gs=s*1.15;
  ctx.drawImage(pigAnim.gas,gf*G.fw,0,G.fw,G.fh,-PIG.dw*.42-G.ancla[0]*gs,-PIG.dh*.42-G.ancla[1]*gs,G.fw*gs,G.fh*gs);}
 return true;}
function drawPig(g,t){
 ctx.save();ctx.translate(g.x,g.y+g.h);ell(0,-2,g.w*.55,7,0,'rgba(20,12,6,.4)',0);
 let sx=1,sy=1,rot=0,jx=0;
 const hoja=PIGS&&ok(pigAnim.idle);
 if(!hoja){if(g.state==='idle'){const b=Math.sin(g.breath*2.2);sx=1+.02*b;sy=1-.025*b;}
  if(g.state==='charge'){const k=Math.min(1,g.t/.95);sx=1+.14*k;sy=1+.1*k;}
  if(g.state==='blast'){sx=.94;sy=1.04;rot=.12*g.face;}
  if(g.state==='down'){rot=.25*g.face;sy=.9;}}
 if(g.state==='charge')jx=(Math.random()-.5)*4*Math.min(1,g.t/.95);
 if(g.push){if(!hoja)rot=.08*Math.sign(g.push)*g.face;jx=(Math.random()-.5)*2;if(Math.random()<.3)puff(g.x-Math.sign(g.push)*g.w*.4,g.y+g.h-2,1,'#9a7a4a');}
 if(g.resisting&&!hoja)rot=.05*Math.sin(t*30);
 ctx.translate(jx,0);ctx.rotate(rot);ctx.scale(g.face*sx,sy);
 if(!pigSprite(g,t))ell(0,-g.h/2,g.w/2,g.h/2,0,'#e09a80',3);
 if(g.state==='charge'&&!hoja){ctx.globalAlpha=.25+.25*Math.sin(t*30);ell(0,-PIG.dh*.5,PIG.dw*.5,PIG.dh*.45,0,'#ff3b2b',0);ctx.globalAlpha=1;}
 ctx.restore();
 const top=g.y+g.h-PIG.dh;
 if(g.state==='charge')hudText('¡!',g.x,top-18-Math.sin(t*20)*3,24,'#ff5a3c','center');
 if(g.state==='down')for(let i=0;i<3;i++){const a=t*4+i*2.1;poly([[0,-6],[1.8,-1.8],[6,0],[1.8,1.8],[0,6],[-1.8,1.8],[-6,0],[-1.8,-1.8]].map(([x,y])=>[x+g.x+Math.cos(a)*30,y+top+4+Math.sin(a)*8]),'#fff3a0',1.5);}
 if(g.resisting)hudText('¡Faltan pollos!',g.x,top-14,15,'#ffe08a','center');
}
// paca del 1.2 que se moja bajo la gotera: 4 cuadros mientras se empapa (2 s) y los dos últimos, goteando, ya mojada
const pacaMoja12=(wet,wetT,t)=>wet?4+Math.floor(t*3)%2:Math.min(3,Math.floor((wetT||0)/2*4));
function drawBox(b,t){if(b.kind==='pig')return drawPig(b,t);
 if(L.g12&&/^paca_(seca|mojada)$/.test(b.art||'')&&anim11('paca_moja',pacaMoja12(b.wet,b.wetT,t),b.x-b.w/2-4,b.y-6,b.w+8,b.h+10))return;if(b.art&&art11(b.art,b.x-b.w/2-3,b.y-3,b.w+6,b.h+6))return;
 if(L.g11&&art11(b.art==='paca_movil'?'paca':'barril',b.x-b.w/2-3,b.y-3,b.w+6,b.h+6))return;
 ctx.fillStyle='rgba(0,0,0,.35)';ctx.fillRect(b.x-b.w/2+4,b.y+b.h,b.w-4,5);
 if(ok(TEX.crate))ctx.drawImage(TEX.crate,b.x-b.w/2,b.y,b.w,b.h);else{ctx.fillStyle='#8a6038';ctx.fillRect(b.x-b.w/2,b.y,b.w,b.h);}
 ctx.lineWidth=2;ctx.strokeStyle='rgba(15,8,3,.9)';ctx.strokeRect(b.x-b.w/2,b.y,b.w,b.h);
 if(b.resisting)hudText('…',b.x,b.y-10,16,'#ffe08a','center');}
function hemp(x1,y1,x2,y2){ctx.lineCap='round';ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.strokeStyle='#2a1a0c';ctx.lineWidth=6;ctx.stroke();ctx.strokeStyle='#b39a62';ctx.lineWidth=3.5;ctx.stroke();ctx.setLineDash([3,5]);ctx.strokeStyle='#7d6538';ctx.lineWidth=2;ctx.stroke();ctx.setLineDash([]);}
function drawBale(b){
 const top=b.cy-b.h/2;ctx.fillStyle='#3a2414';ctx.fillRect(b.px-110,b.py-14,220,22);ctx.strokeStyle='#120a05';ctx.lineWidth=2;ctx.strokeRect(b.px-110,b.py-14,220,22);
 hemp(b.px-70,b.py,b.cx-70,top+4);hemp(b.px+70,b.py,b.cx+70,top+4);
 ctx.fillStyle='rgba(0,0,0,.3)';ctx.fillRect(b.cx-b.w/2+6,top+b.h,b.w-6,8);
 if(ok(TEX.hay))ctx.drawImage(TEX.hay,b.cx-b.w/2,top,b.w,b.h);else{ctx.fillStyle='#c9a24a';ctx.fillRect(b.cx-b.w/2,top,b.w,b.h);}
 ctx.lineWidth=2;ctx.strokeStyle='rgba(15,8,3,.85)';ctx.strokeRect(b.cx-b.w/2,top,b.w,b.h);
}
function drawLadder(l){if(l.img22&&drawLadder22(l))return;
 // 1.1: la escalera de madera y la cuerda con nudos del pack, repetidas a lo alto
 if(L.g11){if(l.art==='cuerda'?tileV11('cuerda_nudos',l.x+l.w/2-9,l.y,18,l.h):tileV11('escalera',l.x-10,l.y,l.w+20,l.h))return;}
 // cuerda con nudos (la que baja de la viga alta al nido 3)
 if(l.art==='cuerda'){const cx=l.x+l.w/2;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(cx,l.y);ctx.lineTo(cx,l.y+l.h);ctx.strokeStyle='#3a2612';ctx.lineWidth=8;ctx.stroke();ctx.strokeStyle='#b8925a';ctx.lineWidth=4;ctx.stroke();
  for(let y=l.y+24;y<l.y+l.h-8;y+=34)ell(cx,y,5,4,0,'#a07a40',1);return;}
 const lean=10;ctx.lineCap='round';
 const rail=(x)=>{ctx.beginPath();ctx.moveTo(x,l.y+l.h);ctx.lineTo(x+lean,l.y);ctx.strokeStyle='#1e120a';ctx.lineWidth=9;ctx.stroke();ctx.strokeStyle='#8a6a42';ctx.lineWidth=5;ctx.stroke();};
 for(let y=l.y+l.h-20;y>l.y+6;y-=28){const k=(l.y+l.h-y)/l.h*lean;ctx.beginPath();ctx.moveTo(l.x+k,y);ctx.lineTo(l.x+l.w+k,y);ctx.strokeStyle='#1e120a';ctx.lineWidth=7;ctx.stroke();ctx.strokeStyle='#a07a4a';ctx.lineWidth=4;ctx.stroke();}
 rail(l.x);rail(l.x+l.w);
}
function drawDoor(t){if(L.g11)return;const x=L.goal.x,y=L.goal.y;
 ctx.fillStyle='#120a06';ctx.fillRect(x-70,y-190,140,190);
 const g=ctx.createLinearGradient(x,y-190,x,y);g.addColorStop(0,'rgba(255,236,170,.95)');g.addColorStop(1,'rgba(255,210,120,.7)');ctx.fillStyle=g;ctx.fillRect(x-58,y-178,116,178);
 ctx.globalAlpha=.18+.06*Math.sin(t*2);poly([[x-58,y-178],[x+58,y-178],[x+20,y+160],[x-260,y+160]],'#fff2c0',0);ctx.globalAlpha=1;
 ctx.strokeStyle='#5a2a1a';ctx.lineWidth=12;ctx.strokeRect(x-70,y-190,140,190);
 hudText('PORTÓN',x,y-206,18,'#ffe08a','center');}
/* ---------- dibujo: escenario ---------- */
function drawYard(){
 const p=clamp(-cam.y/700,0,1),ox=(cam.x-1200)*.04;
 const g=ctx.createLinearGradient(0,0,0,H);g.addColorStop(0,'#6f8fa8');g.addColorStop(.55,'#d9b98a');g.addColorStop(1,'#a8784a');ctx.fillStyle=g;ctx.fillRect(0,0,W,H);
 ctx.globalAlpha=.6;ell(W*.78-ox*2,H*.32,80,80,0,'#ffe7b0',0);ctx.globalAlpha=1;
 const hill=(base,amp,col,par,seed)=>{ctx.fillStyle=col;ctx.beginPath();ctx.moveTo(0,H);for(let x=0;x<=W+20;x+=20){const wx=x+cam.x*par;ctx.lineTo(x,base+p*H*.12+Math.sin(wx*.004+seed)*amp+Math.sin(wx*.011+seed*2)*amp*.4);}ctx.lineTo(W,H);ctx.closePath();ctx.fill();};
 hill(H*.55,26,'#7d8a6a',.05,1);hill(H*.62,20,'#5d6e4a',.1,3);
 ctx.fillStyle='#3e2c1c';const fy=H*.7+p*H*.1;for(let x=-((cam.x*.18)%60);x<W;x+=60){ctx.fillRect(x,fy-34,7,40);}ctx.fillRect(0,fy-26,W,5);ctx.fillRect(0,fy-12,W,5);
 const v=ctx.createRadialGradient(W/2,H*.45,Math.min(W,H)*.3,W/2,H/2,Math.max(W,H)*.8);v.addColorStop(0,'rgba(20,10,4,0)');v.addColorStop(1,'rgba(20,10,4,.5)');ctx.fillStyle=v;ctx.fillRect(0,0,W,H);
}
function drawBackdrop(){
 if(L.backdrop==='yard')return L.fondo22&&drawYard22()||drawYard();
 ctx.fillStyle='#1c120c';ctx.fillRect(0,0,W,H);const im=TEX.barn;
 if(ok(im)){if(L.pan==='x'){const s=Math.max(W/im.width,H/im.height)*1.35,dw=im.width*s,dh=im.height*s,px=clamp((cam.x-L.x0)/(L.x1-L.x0),0,1),py=clamp(-cam.y/(-L.top),0,1);
   ctx.drawImage(im,(W-dw)*px,(H-dh)*(1-py*.7),dw,dh);}
  else{const s=Math.max(W/im.width,H/im.height)*1.3,dw=im.width*s,dh=im.height*s,p=clamp(-cam.y/(-L.top-100),0,1);
  ctx.drawImage(im,(W-dw)/2-(cam.x-700)*.05,(H-dh)*(1-p),dw,dh);}}
 // la viñeta solo se rehace si cambia el tamaño o el tipo de nivel (antes se creaba en cada cuadro)
 const vk=W+'x'+H+L.pan;if(drawBackdrop.vk!==vk){const g=ctx.createRadialGradient(W/2,H*.45,Math.min(W,H)*.25,W/2,H/2,Math.max(W,H)*.75);g.addColorStop(0,'rgba(20,10,4,'+(L.pan==='x'?.42:.22)+')');g.addColorStop(1,'rgba(10,5,2,.78)');drawBackdrop.vg=g;drawBackdrop.vk=vk;}
 ctx.fillStyle=drawBackdrop.vg;ctx.fillRect(0,0,W,H);
 ctx.save();ctx.globalCompositeOperation='lighter';const sx=W*.32-(cam.x*.03)%W;
 const lg=ctx.createLinearGradient(sx,0,sx+W*.25,H);lg.addColorStop(0,'rgba(255,220,150,.16)');lg.addColorStop(1,'rgba(255,220,150,0)');ctx.fillStyle=lg;
 ctx.beginPath();ctx.moveTo(sx,0);ctx.lineTo(sx+W*.12,0);ctx.lineTo(sx+W*.42,H);ctx.lineTo(sx+W*.18,H);ctx.closePath();ctx.fill();
 for(const m of MOTES){const x=((m.x*W+Math.sin(clock*.4+m.ph)*24-cam.x*.06*m.s)%W+W)%W,y=((m.y*H-clock*8*m.s+cam.y*.04*m.s)%H+H)%H;
  ctx.globalAlpha=.25+.35*Math.max(0,Math.sin(clock*.8+m.ph));ell(x,y,1.2+m.s*1.6,1.2+m.s*1.6,0,'#ffe2a8',0);}
 ctx.restore();ctx.globalAlpha=1;
}
const MOTES=Array.from({length:55},()=>({x:Math.random(),y:Math.random(),s:Math.random()*.8+.2,ph:Math.random()*6}));
// 2.2: piezas con arte propio (escenarios/2.2 Zanja de Barro/juego/<img22>.png)
const ESC22='escenarios/2.2 Zanja de Barro/juego/',im22=k=>img11(ESC22+k+'.png');
// tiras de animación del 2.2: n cuadros iguales en una fila
function anim22(k,n,i,x,y,w,h){const im=im22(k);if(!ok(im))return false;const fw=im.width/n,f=((Math.floor(i)%n)+n)%n;ctx.drawImage(im,f*fw,0,fw,im.height,x,y,w,h);return true;}
const ar22=(k,n)=>{const im=im22(k);return ok(im)?im.height/(im.width/(n||1)):1;};
const fx22=[]; // salpicaduras de barro: {x,y,t}
function splash22(x,y){if(fx22.length>12)fx22.shift();fx22.push({x,y,t:clock});}
const CACHE22={};
const lienzo22=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c;};
// orilla de la zanja nítida: sin el contorno del lado que empalma con el pasto ni el de abajo;
// solo transiciones cortas bajo tierra (lado del pasto y abajo) para que no se vea la costura
const RECORTE22=6;
function orilla22(k,lado){const key='or'+k;if(CACHE22[key])return CACHE22[key];const im=im22(k);if(!ok(im))return null;
 const r=RECORTE22,c=lienzo22(im.width-r,im.height-16),g=c.getContext('2d');g.drawImage(im,lado==='izq'?-r:0,0);g.globalCompositeOperation='destination-in';
 const lg=g.createLinearGradient(0,0,c.width,0);if(lado==='izq'){lg.addColorStop(0,'rgba(0,0,0,0)');lg.addColorStop(.05,'#000');}else{lg.addColorStop(.95,'#000');lg.addColorStop(1,'rgba(0,0,0,0)');}
 g.fillStyle=lg;g.fillRect(0,0,c.width,c.height);
 // abajo pasa a la textura de tierra (que está detrás) en vez de terminar en una línea recta
 // (solo del lado alto de la pendiente: el pie, que llega al barro, queda entero)
 const m=lienzo22(c.width,c.height),mg=m.getContext('2d'),vg=mg.createLinearGradient(0,0,0,c.height);vg.addColorStop(.82,'rgba(0,0,0,0)');vg.addColorStop(1,'#000');
 mg.fillStyle=vg;mg.fillRect(0,0,c.width,c.height);mg.globalCompositeOperation='destination-in';const hg=mg.createLinearGradient(0,0,c.width,0);
 if(lado==='izq'){hg.addColorStop(.45,'#000');hg.addColorStop(.6,'rgba(0,0,0,0)');}else{hg.addColorStop(.4,'rgba(0,0,0,0)');hg.addColorStop(.52,'#000');}
 mg.fillStyle=hg;mg.fillRect(0,0,c.width,c.height);g.globalCompositeOperation='destination-out';g.drawImage(m,0,0);return CACHE22[key]=c;}
// barro algo más oscuro que la tierra (solo donde hay barro, nada de franjas encima)
function barroOsc22(){if(CACHE22.barro)return CACHE22.barro;const b=im22('barro');if(!ok(b))return null;const c=lienzo22(b.width,b.height),g=c.getContext('2d');
 g.drawImage(b,0,0);g.globalCompositeOperation='source-atop';g.fillStyle='rgba(30,14,6,.28)';g.fillRect(0,0,c.width,c.height);return CACHE22.barro=c;}
// franja de barro de la zanja entre a y z, con su superficie en y. ia/iz: el extremo apoya en una pendiente y
// termina en diagonal (más ancho arriba), con contorno, en vez de un corte vertical
function barro22(a,z,y,ia,iz){const b=barroOsc22();if(!b||z<=a)return;const bh=46,bw=bh*b.width/b.height,D=46,t=y-6,f=y+38;
 const x0=ia?a-6:a,x1=iz?z+6:z,b0=ia?a+D:a,b1=iz?z-D:z;
 ctx.save();ctx.beginPath();ctx.moveTo(x0,y-60);ctx.lineTo(x1,y-60);ctx.lineTo(x1,t);ctx.lineTo(b1,f);ctx.lineTo(b0,f);ctx.lineTo(x0,t);ctx.closePath();ctx.clip();
 for(let xx=x0-((x0%bw)+bw)%bw;xx<x1;xx+=bw)ctx.drawImage(b,xx,y-8,bw+.5,bh);
 ctx.globalAlpha=.18+.06*Math.sin(clock*1.3);ctx.fillStyle='#e8d6b8';
 for(let xx=a-((a%170)+170)%170+40;xx<z;xx+=170)if(xx>b0&&xx<b1-60)ctx.fillRect(xx+((xx*7)%40),y+1,46+((xx*3)%30),2);
 ctx.globalAlpha=1;ctx.restore();ctx.strokeStyle=OUTL22;ctx.lineWidth=3;ctx.lineCap='round';
 if(ia){ctx.beginPath();ctx.moveTo(x0+1,t+1);ctx.lineTo(b0,f);ctx.stroke();}if(iz){ctx.beginPath();ctx.moveTo(x1-1,t+1);ctx.lineTo(b1,f);ctx.stroke();}}
const OUTL22='#2a1206';
// fondo de la zanja: una poza de barro hondo con el fondo redondeado y contorno, metida en la tierra
function poza22(a,z,y){const D=46,f=y+37,b0=a+D,b1=z-D,hd=Math.min(70,(b1-b0)*.12);if(b1-b0<40)return;
 ctx.beginPath();ctx.moveTo(b0,f);ctx.bezierCurveTo(b0+25,f+hd*.9,b0+80,f+hd,b0+150,f+hd);
 for(let xx=b0+150,i=0;xx<b1-150;xx+=120,i++)ctx.quadraticCurveTo(xx+60,f+hd+(i%2?8:-6),Math.min(xx+120,b1-150),f+hd);
 ctx.bezierCurveTo(b1-80,f+hd,b1-25,f+hd*.9,b1,f);ctx.closePath();
 const g=ctx.createLinearGradient(0,f,0,f+hd);g.addColorStop(0,'rgb(58,25,8)');g.addColorStop(1,'rgb(36,15,5)');ctx.fillStyle=g;ctx.fill();
 ctx.strokeStyle=OUTL22;ctx.lineWidth=3;ctx.lineJoin='round';ctx.stroke();
 // vetas de barro más claro dentro de la poza
 ctx.save();ctx.clip();ctx.strokeStyle='rgba(120,58,20,.45)';ctx.lineWidth=3;ctx.lineCap='round';
 for(let xx=b0+70,i=0;xx<b1-70;xx+=150,i++){const yy=f+12+(i%3)*14;ctx.beginPath();ctx.moveTo(xx,yy);ctx.quadraticCurveTo(xx+30,yy-6,xx+60+(i%2)*20,yy);ctx.stroke();}
 ctx.restore();}
// tierra bajo la superficie: textura de tierra repetible (hecha de la franja de pasto, sin costuras en ningún sentido),
// anclada al mundo; encima se oscurece con la profundidad. Es la misma para las orillas y la zanja: no quedan uniones
function tierra22(x,y,w,h){const t=im22('tierra');
 if(!CACHE22.patron&&ok(t)){CACHE22.patron=ctx.createPattern(t,'repeat');CACHE22.patron.setTransform(new DOMMatrix().scale(.5));}
 ctx.fillStyle=CACHE22.patron||'rgb(100,57,33)';ctx.fillRect(x,y,w,h);
 if(!CACHE22.osc){const y0=20,y1=340,g=ctx.createLinearGradient(0,y0,0,y1);
  for(const[wy,a]of[[20,0],[60,.18],[130,.55],[210,.78],[340,.93]])g.addColorStop((wy-y0)/(y1-y0),'rgba(18,8,3,'+a+')');CACHE22.osc=g;}
 ctx.fillStyle=CACHE22.osc;ctx.fillRect(x,y,w,h);}
function deco22(d){
 // orilla de la zanja: nítida; el barro se vuelve a pintar encima de su pie para que la pendiente se hunda en él
 if(d.k==='borde_izq'||d.k==='borde_der'){const im=im22(d.k),c=orilla22(d.k,d.k==='borde_izq'?'izq':'der');if(!c)return;const sc=d.w/im.width;
  // tierra detrás de la parte de abajo que se difumina (si no, se vería el cielo a través)
  const iz=d.k==='borde_izq',bot=d.y-im.height*sc+c.height*sc,fh=c.height*sc*.2;tierra22(d.x+(iz?0:d.w*.38),bot-fh,d.w*.62,fh);
  ctx.drawImage(c,d.x+(iz?RECORTE22*sc:0),d.y-im.height*sc,c.width*sc,c.height*sc);
  if(d.yb!=null)for(const m of L.mud)if(m.w>=600){const v0=m.v0??m.x,v1=m.v1??m.x+m.w;barro22(Math.max(d.x,v0),Math.min(d.x+d.w,v1),d.yb,v0>=d.x,v1<=d.x+d.w);}return;}
 if(d.k==='cuerda'){strokeLine(d.pts,'#3a2414',5);strokeLine(d.pts,'#c8a060',2.5);return;}
 const im=im22(d.k);if(!ok(im))return;const w=d.w,h=w*im.height/im.width;ctx.drawImage(im,d.x,d.y-h,w,h);
 if(d.txt){ctx.save();ctx.translate(d.x+w*.52,d.y-h*.7);ctx.rotate(-.06);hudText(d.txt[0],0,-8,15,'#3a2010','center');if(d.txt[1])hudText(d.txt[1],0,10,15,'#3a2010','center');ctx.restore();}}
// fondo propio: cielo, granja lejana y cerca del patio, con paralaje (en pantalla, como drawYard)
function drawYard22(){if(!ok(im22('fondo_cielo')))return false;const p=clamp(-cam.y/700,0,1);
 const capa=(k,par,h,yb)=>{const im=im22(k);if(!ok(im))return;const w=h*im.width/im.height;for(let x=-(((cam.x*par)%w)+w)%w;x<W;x+=w)ctx.drawImage(im,x,yb-h,w+1,h);};
 capa('fondo_cielo',.02,H*1.08,H*1.02);capa('fondo_lejos',.08,H*.42,H*.8+p*H*.14);capa('fondo_medio',.22,H*.3,H*.96+p*H*.16);
 const v=ctx.createRadialGradient(W/2,H*.45,Math.min(W,H)*.3,W/2,H/2,Math.max(W,H)*.8);v.addColorStop(0,'rgba(20,10,4,0)');v.addColorStop(1,'rgba(20,10,4,.45)');ctx.fillStyle=v;ctx.fillRect(0,0,W,H);return true;}
// escalera de cuerda: el travesaño de arriba una vez y el tramo del medio repetido hacia abajo
function drawLadder22(l){const im=im22(l.img22);if(!ok(im))return false;const w=l.w+40,sc=w/im.width,tp=im.height*.17,mid=im.height*.6;
 ctx.save();ctx.beginPath();ctx.rect(l.x-30,l.y-20,l.w+60,l.h+20);ctx.clip();const x=l.x+l.w/2-w/2;ctx.drawImage(im,0,0,im.width,tp,x,l.y-12,w,tp*sc);
 for(let y=l.y-12+tp*sc;y<l.y+l.h;y+=mid*sc)ctx.drawImage(im,0,tp,im.width,mid,x,y,w,mid*sc+.5);ctx.restore();return true;}
function draw22(p){const k=p.img22||(p.ref&&p.ref.img22),{x,y,w,h}=p;
 if(k==='suelo'){const s=im22('suelo'),b=im22('barro'),c=im22('charco');if(!ok(s))return false;
  const zanja=L.mud.filter(m=>m.w>=600&&m.x<x+w&&m.x+m.w>x),charcos=L.mud.filter(m=>m.w<600&&m.x<x+w&&m.x+m.w>x);
  // tierra: el mismo color del pie de la franja, que se oscurece hacia abajo (sin línea de corte)
  tierra22(x,y+28,w,h-28);for(const m of zanja){const a=Math.max(x,m.x),z=Math.min(x+w,m.x+m.w);tierra22(a,y,z-a,28);} // bajo el pie de las orillas
  // zanja: poza de barro hondo (v0/v1: donde el barro toca el pie de cada pendiente)
  for(const m of zanja)poza22(Math.max(x,m.v0??m.x),Math.min(x+w,m.v1??m.x+m.w),y);
  // franja de pasto sin su contorno de abajo (filas 0-116 de 128); no se dibuja donde está la zanja
  const th=64,tw=th*s.width/s.height,sh=s.height*.91;ctx.save();ctx.beginPath();let px=x;
  for(const m of zanja.slice().sort((p,q)=>p.x-q.x)){if(m.x>px)ctx.rect(px,y-40,m.x-px,120);px=Math.max(px,m.x+m.w);}if(px<x+w)ctx.rect(px,y-40,x+w-px,120);ctx.clip();
  for(let xx=x;xx<x+w;xx+=tw)ctx.drawImage(s,0,0,s.width,sh,xx,y-24,tw+.5,th*.91);ctx.restore();
  if(ok(b))for(const m of zanja){const v0=m.v0??m.x,v1=m.v1??m.x+m.w,a=Math.max(x,v0),z=Math.min(x+w,v1);barro22(a,z,y,a===v0,z===v1);
   // burbujas: solo asoma lo que sale por encima de la superficie del barro
   ctx.save();ctx.beginPath();ctx.rect(a,y-120,z-a,121);ctx.clip();
   for(let bx=a+90;bx<z-60;bx+=260){const ph=(clock*5+bx*.37)%14;if(ph<6){const bw2=74,bh2=bw2*ar22('burbuja_barro',6);anim22('burbuja_barro',6,ph,bx-bw2/2,y-3-bh2*40/90,bw2,bh2);}}
   ctx.restore();}
  // charcos poco hondos: la pieza «charco», con sus bordes irregulares
  if(ok(c))for(const m of charcos){const cw=m.w+60,ch=cw*c.height/c.width;ctx.drawImage(c,m.x-30,y+6-ch*.62,cw,ch);}
  for(const d of p.deco||[])deco22(d);
  for(const f of fx22){const e=(clock-f.t)*14;if(e>=6||f.x<x||f.x>x+w)continue;const sw=96,sh2=sw*ar22('salpicadura_barro',6);
   ctx.save();ctx.beginPath();ctx.rect(f.x-60,y-200,120,201);ctx.clip();anim22('salpicadura_barro',6,e,f.x-sw/2,y-3-sh2*78/120,sw,sh2);ctx.restore();}
  return true;}
 if(k==='neumatico'&&p.bote){const e=p.boteT!=null?(clock-p.boteT)*12:9,f=e<4?Math.floor(e):0,tw=w+16,th=tw*ar22('neumatico_rebote',4);
  if(anim22('neumatico_rebote',4,f,x-8,y+h+4-th,tw,th))return true;}
 if(k==='puente_colgante'){const im=im22(k);if(!ok(im))return false;const dw=w+70,dh=dw*im.height/im.width;ctx.drawImage(im,x-35,y-dh*.6,dw,dh);return true;}
 if(k==='tablon_colgante'){const im=im22(k);if(!ok(im))return false;const dw=w+16,dh=dw*im.height/im.width;
  for(const cx of[x+dw*.14-8,x+dw*.86-8]){strokeLine([[cx,y-dh*.55],[cx,y-900]],'#3a2414',6);strokeLine([[cx,y-dh*.55],[cx,y-900]],'#c8a060',3);}
  ctx.drawImage(im,x-8,y-dh*.55,dw,dh);return true;}
 const im=im22(k);if(!ok(im))return false;
 if(p.caja)ctx.drawImage(im,x-4,y-6,w+8,h+8);
 else{const dw=w+12,dh=dw*im.height/im.width;ctx.drawImage(im,x-6,y-(p.dy??8),dw,dh);}
 for(const d of p.deco||[])deco22(d);return true;}
function drawPlat(p){
 const{x,y,w,h,t}=p;if(p.art==='none')return; // colisión invisible (la dibuja otra pieza), en cualquier nivel
 if((p.img22||(p.ref&&p.ref.img22))&&draw22(p))return;if(p.art&&L.g11&&g11Plat(p))return;
 if(t==='secret'){if(revealed){drawPlat({...p,t:'plank'});ctx.save();ctx.globalAlpha=.35+.2*Math.sin(clock*4);ctx.strokeStyle='#ffe08a';ctx.lineWidth=4;ctx.strokeRect(x-2,y-2,w+4,h+4);ctx.restore();return;}
  const pl=chickens.find(c=>!c.dead&&c.def.ab==='vision');if(pl&&Math.hypot(pl.x-(x+w/2),pl.y-y)<340){ctx.save();ctx.setLineDash([6,6]);ctx.strokeStyle='rgba(255,230,140,.7)';ctx.lineWidth=2;ctx.strokeRect(x,y,w,h);ctx.restore();hudText('?',x+w/2,y-12,16,'#ffe08a','center');}return;}
 if(t==='cow')return drawCow(p,clock);
 if(t==='mover'){const im=TEX.wood;strokeLine([[x+10,y-6],[x+w-10,y-6]],'rgba(255,225,160,.25)',2);
  if(ok(im))ctx.drawImage(im,0,0,Math.min(im.width,w*4),im.height,x,y,w,h);else{ctx.fillStyle='#6e4a2a';ctx.fillRect(x,y,w,h);}
  ctx.fillStyle='#5b6670';ctx.fillRect(x,y+h-6,w,6);for(const nx of[x+8,x+w-8])ell(nx,y+h/2,3,3,0,'#c0c6cc',1.5);ctx.lineWidth=2;ctx.strokeStyle=OUT;ctx.strokeRect(x,y,w,h);
  const m=p.ref;if(m){ctx.save();ctx.globalAlpha=.35;ctx.setLineDash([6,8]);ctx.strokeStyle='#ffe08a';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(m.bx+w/2,m.by+h/2);ctx.lineTo(m.bx+m.ax+w/2,m.by+m.ay+h/2);ctx.stroke();ctx.restore();}return;}
 if(t==='grate'){ctx.fillStyle='#3a2414';ctx.fillRect(x,y,w,h);ctx.strokeStyle='#8a6a42';ctx.lineWidth=2;ctx.beginPath();for(let yy=y+4;yy<y+h;yy+=8){ctx.moveTo(x,yy);ctx.lineTo(x+w,yy);}ctx.stroke();ctx.lineWidth=2;ctx.strokeStyle=OUT;ctx.strokeRect(x,y,w,h);hudText('gatera',x+w/2,y+h+12,11,'#ffe08a','center');return;}
 if(t==='sack'){rr(x,y+4,w,h-4,16);ctx.fillStyle='#b8925a';ctx.fill();ctx.lineWidth=3;ctx.strokeStyle=OUT;ctx.stroke();ctx.fillStyle='rgba(90,60,30,.25)';for(let yy=y+10;yy<y+h;yy+=7)ctx.fillRect(x+6,yy,w-12,2);poly([[x+w/2-12,y+6],[x+w/2,y-6],[x+w/2+12,y+6]],'#a07a46',2.5);ctx.font='400 '+Math.min(18,w/5)+'px "Lilita One",system-ui';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='rgba(80,40,20,.75)';ctx.fillText('GRANO',x+w/2,y+h*.55);return;}
 if(t==='ground'){ctx.fillStyle='#2a1a0e';ctx.fillRect(x,y,w,h);if(ok(TEX.floor))tile(TEX.floor,x,y-8,w,90,1408,76);else{ctx.fillStyle='#8a6a3a';ctx.fillRect(x,y,w,20);}
  const g=ctx.createLinearGradient(0,y+40,0,y+120);g.addColorStop(0,'rgba(20,12,6,0)');g.addColorStop(1,'rgba(20,12,6,.95)');ctx.fillStyle=g;ctx.fillRect(x,y+40,w,80);ctx.fillStyle='rgba(20,12,6,.95)';ctx.fillRect(x,y+120,w,h-120);return;}
 if(t==='yard'){const g=ctx.createLinearGradient(0,y,0,y+160);g.addColorStop(0,'#6b4a2a');g.addColorStop(1,'#2a1a0e');ctx.fillStyle=g;ctx.fillRect(x,y,w,h);
  ctx.fillStyle='#5f7a32';ctx.fillRect(x,y-3,w,8);ctx.strokeStyle='#7a9a3c';ctx.lineWidth=2;ctx.beginPath();for(let i=x;i<x+w;i+=11){const hh=6+((i*13)%9);ctx.moveTo(i,y+2);ctx.lineTo(i+3,y-hh);}ctx.stroke();
  for(const m of L.mud){const cx=m.x+m.w/2;ell(cx,y+3,m.w/2,10,0,'#3d2614',0);ell(cx,y+1,m.w/2-6,7,0,'#5a3a1e',0);ctx.globalAlpha=.35;ell(cx-m.w*.15,y-1,m.w*.18,2.5,0,'#e8d2b0',0);ctx.globalAlpha=1;}
  if(milk)for(const m of milk.puddles){const a=Math.min(1,m.life/1.5);ctx.globalAlpha=.92*a;ell(m.x+m.w/2,y+2,m.w/2,7,0,'#f7f3ea',0);ctx.globalAlpha=.7*a;ell(m.x+m.w*.35,y,m.w*.14,2,0,'#ffffff',0);ctx.globalAlpha=1;}return;}
 if(t==='barnwall'||t==='fence'){ctx.fillStyle=t==='fence'?'#4a3420':'#6e2a1c';ctx.fillRect(x,y,w,h);
  if(ok(TEX.wood)){ctx.save();ctx.beginPath();ctx.rect(x,y,w,h);ctx.clip();ctx.globalAlpha=.55;for(let xx=x;xx<x+w;xx+=48)ctx.drawImage(TEX.wood,(xx*5)%600,0,500,TEX.wood.height,xx,y,46,h);ctx.restore();ctx.globalAlpha=1;}
  ctx.fillStyle=t==='fence'?'rgba(30,18,8,.35)':'rgba(140,30,20,.45)';ctx.fillRect(x,y,w,h);
  if(t==='barnwall'){ctx.fillStyle='#120a06';ctx.fillRect(x+w-150,-190,150,190);ctx.strokeStyle='#d8c8a8';ctx.lineWidth=6;ctx.strokeRect(x+w-150,-190,150,190);ctx.beginPath();ctx.moveTo(x+w-150,-190);ctx.lineTo(x+w,0);ctx.moveTo(x+w,-190);ctx.lineTo(x+w-150,0);ctx.stroke();}
  return;}
 if(t==='wall'){ctx.fillStyle='#24160e';ctx.fillRect(x,y,w,h);if(ok(TEX.wood)){ctx.save();ctx.beginPath();ctx.rect(x,y,w,h);ctx.clip();for(let yy=Math.floor(y/46)*46;yy<y+h;yy+=46)ctx.drawImage(TEX.wood,(yy*3)%400,0,700,TEX.wood.height,x-((yy*7)%200),yy,w+300,46);ctx.restore();}
  ctx.fillStyle='rgba(12,6,3,.55)';ctx.fillRect(x,y,w,h);const ix=x<0?x+w:x;ctx.fillStyle='rgba(0,0,0,.5)';ctx.fillRect(x<0?ix-14:ix,y,14,h);return;}
 ctx.fillStyle='rgba(0,0,0,.38)';ctx.fillRect(x+8,y+h,w-8,10);
 if(t==='wood'||t==='gold'){const im=TEX.wood;if(ok(im)){const sc=im.height/h,sw=Math.min(im.width,w*sc),sx=Math.abs((p.x*7+p.y*3)%Math.max(1,im.width-sw));ctx.drawImage(im,sx,0,sw,im.height,x,y,w,h);}else{ctx.fillStyle='#6e4a2a';ctx.fillRect(x,y,w,h);}
  if(t==='gold'){const g=ctx.createLinearGradient(x,y,x+w,y+h);g.addColorStop(0,'rgba(255,215,70,.75)');g.addColorStop(.5,'rgba(255,240,150,.6)');g.addColorStop(1,'rgba(230,170,30,.75)');ctx.fillStyle=g;ctx.fillRect(x,y,w,h);}
  ctx.fillStyle='rgba(255,230,180,.18)';ctx.fillRect(x,y,w,3);}
 else if(t==='beam'||t==='plank'||t==='scaffold'){
  if(t==='scaffold'){ctx.strokeStyle='#3a2414';ctx.lineWidth=8;ctx.beginPath();for(const px of[x+12,x+w-12]){ctx.moveTo(px,y+h);ctx.lineTo(px,0);}ctx.moveTo(x+12,y+h+30);ctx.lineTo(x+w-12,y+h+130);ctx.stroke();}
  const im=TEX.wood;if(ok(im)){const sc=im.height/Math.max(h,40),sw=Math.min(im.width,w*sc);ctx.drawImage(im,Math.abs((p.x*7)%Math.max(1,im.width-sw)),0,sw,im.height,x,y,w,h);}else{ctx.fillStyle='#6e4a2a';ctx.fillRect(x,y,w,h);}
  if(t==='beam'){ctx.fillStyle='rgba(120,40,20,.25)';ctx.fillRect(x,y,w,h);}
  ctx.fillStyle='rgba(255,230,180,.18)';ctx.fillRect(x,y,w,3);ctx.fillStyle='#2a1a10';for(const nx of[x+8,x+w-8])ell(nx,y+h/2,2,2,0,'#2a1a10',0);}
 else if(t==='haypile'){ctx.save();ctx.beginPath();ctx.moveTo(x,y+h);ctx.quadraticCurveTo(x+10,y+10,x+w*.3,y+4);ctx.quadraticCurveTo(x+w*.5,y-10,x+w*.7,y+4);ctx.quadraticCurveTo(x+w-10,y+10,x+w,y+h);ctx.closePath();ctx.clip();
  if(ok(TEX.hay))tile(TEX.hay,x,y-12,w,h+12,110,50);else{ctx.fillStyle='#c9a24a';ctx.fillRect(x,y-12,w,h+12);}ctx.restore();ctx.lineWidth=0;return;}
 else if(t==='hay'){const im=TEX.hay,ratio=2.24;if(ok(im)){const rows=Math.max(1,Math.round(h/(w/ratio))),cols=Math.max(1,Math.round(w/((h/rows)*ratio)));tile(im,x,y,w,h,w/cols,h/rows);}else{ctx.fillStyle='#c9a24a';ctx.fillRect(x,y,w,h);}}
 else if(t==='crate'){const im=TEX.crate;if(ok(im)){const cols=Math.max(1,Math.round(w/100)),cw=w/cols,rows=Math.max(1,Math.round(h/(cw/2.05)));tile(im,x,y,w,h,cw,h/rows);}else{ctx.fillStyle='#8a6038';ctx.fillRect(x,y,w,h);}}
 else if(t==='wetwood'){const im=TEX.wood;if(ok(im)){const sc=im.height/h,sw=Math.min(im.width,w*sc);ctx.drawImage(im,Math.abs((p.x*5)%Math.max(1,im.width-sw)),0,sw,im.height,x,y,w,h);}else{ctx.fillStyle='#4a3420';ctx.fillRect(x,y,w,h);}
  ctx.fillStyle='rgba(20,30,40,.4)';ctx.fillRect(x,y,w,h);ctx.fillStyle='rgba(220,235,255,.35)';ctx.fillRect(x,y,w,2);ctx.globalAlpha=.5;ell(x+w*.3,y+h+4,3,5,0,'#9fc3dc',0);ctx.globalAlpha=1;}
 else if(t==='drum'){rr(x,y,w,h,10);ctx.save();ctx.clip();if(ok(TEX.metal))tile(TEX.metal,x,y,w,h,70,64);ctx.fillStyle='rgba(40,70,110,.45)';ctx.fillRect(x,y,w,h);const g=ctx.createLinearGradient(x,0,x+w,0);g.addColorStop(0,'rgba(0,0,0,.45)');g.addColorStop(.35,'rgba(255,255,255,.18)');g.addColorStop(1,'rgba(0,0,0,.5)');ctx.fillStyle=g;ctx.fillRect(x,y,w,h);
  ctx.fillStyle='rgba(20,20,25,.6)';ctx.fillRect(x,y+h*.3,w,4);ctx.fillRect(x,y+h*.68,w,4);ctx.fillStyle='rgba(150,70,30,.45)';ell(x+w*.6,y+h*.5,10,14,0,'rgba(150,70,30,.45)',0);ctx.restore();ell(x+w/2,y+2,w/2-1,5,0,'#55606a',2);return;}
 else if(t==='metal'){if(ok(TEX.metal))tile(TEX.metal,x,y,w,h,82,75);else{ctx.fillStyle='#8a9198';ctx.fillRect(x,y,w,h);}ctx.fillStyle='rgba(255,255,255,.22)';ctx.fillRect(x,y,w,3);}
 ctx.lineWidth=2;ctx.strokeStyle='rgba(15,8,3,.9)';ctx.strokeRect(x,y,w,h);
 if(L.pan==='x'){ctx.fillStyle='rgba(255,225,160,.35)';ctx.fillRect(x,y,w,2);}
}
/* en pantalla táctil los letreros nombran el botón en vez de la tecla: (S) → (Anclar), (W) → (Saltar) */
const TOUCH_TXT=[[/\(W anclado\)/g,'(Saltar anclado)'],[/\(W\)/g,'(Saltar)'],[/\(S\)/g,'(Anclar)']];
const signLines=s=>TOUCH_UI&&!RRPad.count?s.t.map(l=>TOUCH_TXT.reduce((o,[re,r])=>o.replace(re,r),l)):s.t;
/* cartel: cuando todo el grupo ya lo pasó, espera 3 s y se desvanece en 0,8 s (vuelve si regresan a leerlo) */
function signAlpha(s){if(!chickens.length||tour)return 1;const live=chickens.filter(c=>!c.dead);if(!live.length)return s._a??1;
 const past=live.every(c=>c.x>s.x+180);s._p=past?(s._p||0)+(clock-(s._c??clock)):0;s._c=clock;
 return s._a=clamp(1-(s._p-3)/.8,0,1);}
function drawSign(s0){const s={x:s0.x,y:s0.y,t:signLines(s0)};
 ctx.font='800 17px Nunito,system-ui,sans-serif';const w=Math.max(...s.t.map(l=>ctx.measureText(l).width))+34,h=s.t.length*22+18,x=s.x-w/2,y=s.y-h/2;
 ctx.strokeStyle='#4a3a2a';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x+w*.2,y-42);ctx.lineTo(x+w*.2,y);ctx.moveTo(x+w*.8,y-42);ctx.lineTo(x+w*.8,y);ctx.stroke();
 ctx.fillStyle='rgba(0,0,0,.35)';ctx.fillRect(x+6,y+6,w,h);
 if(ok(TEX.wood))ctx.drawImage(TEX.wood,200,0,w*1.4,TEX.wood.height,x,y,w,h);else{ctx.fillStyle='#6e4a2a';ctx.fillRect(x,y,w,h);}
 ctx.lineWidth=2;ctx.strokeStyle='#1b100a';ctx.strokeRect(x,y,w,h);
 ctx.textAlign='center';ctx.textBaseline='middle';s.t.forEach((l,i)=>{const ly=y+20+i*22;ctx.lineWidth=4;ctx.strokeStyle='rgba(20,10,4,.9)';ctx.strokeText(l,s.x,ly);ctx.fillStyle='#ffe9c2';ctx.fillText(l,s.x,ly);});
}
function drawNest(cp,k,t){if(L.g11&&ok(IMG11.nido))return g11Nest(cp,k,t);
 const on=k<=cpIndex;ell(cp.x,cp.y-8,34,12,0,'#7a5228',3);ctx.strokeStyle='#4e3214';ctx.lineWidth=2;ctx.beginPath();for(let i=-28;i<30;i+=8){ctx.moveTo(cp.x+i,cp.y-14);ctx.lineTo(cp.x+i+6,cp.y-2);}ctx.stroke();
 ell(cp.x-8,cp.y-17,7,9,0,'#fbf4e4',2.5);ell(cp.x+6,cp.y-16,7,9,.2,'#fbf4e4',2.5);
 if(k===0)return;ctx.strokeStyle=OUT;ctx.lineWidth=3.5;ctx.beginPath();ctx.moveTo(cp.x+30,cp.y-6);ctx.lineTo(cp.x+30,cp.y-62);ctx.stroke();
 poly([[cp.x+30,cp.y-62],[cp.x+58,cp.y-54+Math.sin(t*5)*3],[cp.x+30,cp.y-44]],on?'#3fae49':'#8a8a8a',3);
}
function drawGoal(t){const x=L.goal.x,y=L.goal.y,b=Math.sin(t*2.5)*4;
 ctx.save();ctx.globalAlpha=.3+.1*Math.sin(t*3);const g=ctx.createRadialGradient(x,y-50,5,x,y-50,110);g.addColorStop(0,'#fff3a0');g.addColorStop(1,'rgba(255,240,160,0)');ctx.fillStyle=g;ctx.fillRect(x-120,y-170,240,240);ctx.restore();
 for(let i=0;i<6;i++){const a=t*1.5+i*1.05;ctx.save();ctx.translate(x+Math.cos(a)*58,y-50+Math.sin(a)*44);ctx.rotate(a);poly([[0,-6],[1.8,-1.8],[6,0],[1.8,1.8],[0,6],[-1.8,1.8],[-6,0],[-1.8,-1.8]],'#fff6b0',1.5);ctx.restore();}
 ell(x,y-6,30,6,0,'#7a5228',3);ell(x,y-40+b,24,32,0,'#ffd23f',4);ell(x-8,y-54+b,6,10,-.4,'rgba(255,255,255,.8)',0);
}

/* ---------- dibujo: aves por código (origen en las patas, mirando a la derecha) ---------- */
const STAR=[[0,-6],[1.8,-1.8],[6,0],[1.8,1.8],[0,6],[-1.8,1.8],[-6,0],[-1.8,-1.8]];
function strokeLine(pts,col,w){ctx.beginPath();ctx.moveTo(pts[0][0],pts[0][1]);for(let i=1;i<pts.length;i++)ctx.lineTo(pts[i][0],pts[i][1]);ctx.strokeStyle=OUT;ctx.lineWidth=w+2.5;ctx.stroke();ctx.strokeStyle=col;ctx.lineWidth=w;ctx.stroke();}
function drawBird(lk,o,t){
 const sp=lk.sp,A=lk.acc||[],has=k=>A.includes(k),B=lk.body,Wc=lk.wing||B,lw=2.6,s=lk.sc||1;
 ctx.save();ctx.scale(s,s);ctx.lineJoin='round';ctx.lineCap='round';
 const legCol=sp==='silkie'?'#5a6070':'#f0a020';
 const leg=(bx,ph)=>{const fx=bx+(o.tuck?-3:ph*7),fy=o.tuck?-9:-Math.max(0,ph)*4;
  ctx.beginPath();ctx.moveTo(bx,-13);ctx.lineTo(fx,fy);ctx.moveTo(fx-4,fy);ctx.lineTo(fx+6,fy);
  ctx.strokeStyle=OUT;ctx.lineWidth=5;ctx.stroke();ctx.strokeStyle=legCol;ctx.lineWidth=2.6;ctx.stroke();};
 if(sp==='peacock')for(let i=0;i<7;i++){const a=-2.95+i*.3,ex=-6+Math.cos(a)*32,ey=-30+Math.sin(a)*32;ell(-6+Math.cos(a)*19,-30+Math.sin(a)*19,20,6.5,a,'#1f8f5a',2);ell(ex,ey,5.5,5.5,0,'#1c4fb8',1.8);ell(ex,ey,2.4,2.4,0,'#f2c230',0);}
 if(has('cloak'))poly([[-4,-40],[-24,-30],[-22,-8],[4,-12]],'#6b4a2e',lw);
 if(has('backpack')){rr(-27,-41,13,21,3);ctx.fillStyle='#9aa2ab';ctx.fill();ctx.lineWidth=lw;ctx.strokeStyle=OUT;ctx.stroke();}
 if(sp==='rooster'){const tc=lk.tail||B;ell(-22,-40,13,5,-1,tc,lw);ell(-25,-34,13,5,-.6,has('tropic')?'#2a7de1':tc,lw);ell(-24,-28,12,4.5,-.25,has('tropic')?'#f2c230':tc,lw);}
 else if(sp==='hen')poly([[-13,-34],[-27,-46],[-25,-24]],lk.tail||B,lw);
 else if(sp==='duck')poly([[-16,-30],[-28,-34],[-19,-20]],B,lw);
 else if(sp==='pheasant'){poly([[-12,-31],[-56,-24],[-57,-19],[-12,-21]],lk.tail||B,lw);ctx.strokeStyle='rgba(40,20,10,.7)';ctx.lineWidth=1.5;ctx.beginPath();for(const xx of[-24,-34,-44]){ctx.moveTo(xx,-29+(-(xx+12)/44)*7);ctx.lineTo(xx,-21);}ctx.stroke();}
 else if(sp==='silkie')ell(-16,-30,8,7,0,B,lw);
 leg(-5,o.legA||0);leg(5,o.legB||0);
 if(sp==='chick')ell(0,-19,16,15,0,B,lw);
 else if(sp==='silkie'){for(const[x,y,r]of[[-12,-28,8],[-8,-16,8],[4,-14,8],[12,-22,8],[8,-33,8],[-4,-36,8]])ell(x,y,r,r,0,B,lw);ell(0,-25,15,12,0,B,0);}
 else ell(-1,-25,17,14.5,0,B,lw);
 const clipBody=()=>{ctx.save();if(sp==='silkie')ell(0,-25,17,14,0,null,0);else ell(-1,-25,17,14.5,0,null,0);ctx.clip();};
 if(has('vest')){clipBody();ctx.fillStyle='#4a2c18';ctx.fillRect(-19,-41,17,32);for(const yy of[-34,-26,-18])ell(-5,yy,1.5,1.5,0,'#d8c8a0',0);ctx.restore();ell(-1,-25,17,14.5,0,null,lw);}
 if(has('shirt')){clipBody();ctx.fillStyle='#bcd8f2';ctx.fillRect(-20,-41,40,26);ctx.strokeStyle='#3f7fc0';ctx.lineWidth=2;ctx.beginPath();for(let xx=-16;xx<18;xx+=6){ctx.moveTo(xx,-41);ctx.lineTo(xx,-15);}ctx.stroke();ctx.restore();ell(-1,-25,17,14.5,0,null,lw);}
 if(has('robe')){clipBody();ctx.fillStyle='#b8282a';ctx.fillRect(-18,-31,36,24);ctx.restore();rr(-15,-28,30,5,2);ctx.fillStyle='#f2c230';ctx.fill();ctx.lineWidth=1.5;ctx.strokeStyle=OUT;ctx.stroke();}
 if(has('eggshell')){poly([[-17,-20],[-11,-27],[-6,-19],[0,-27],[6,-19],[11,-27],[17,-20],[15,-6],[8,-1],[-8,-1],[-15,-6]],'#f4ead2',lw);for(const[x,y]of[[-8,-10],[6,-8],[0,-16],[10,-14]])ell(x,y,2,1.5,0,'#b08a5a',0);}
 ctx.save();ctx.translate(-3,-27);ctx.rotate(o.wing||0);if(sp==='chick')ell(-3,3,7,5,.3,Wc,lw);else if(sp==='silkie')ell(-4,3,9,7,.3,Wc,lw);else ell(-6,2,11,6.5,.25,Wc,lw);ctx.restore();
 if(has('grenades')){for(const gx of[-3,6]){ell(gx,-13,3.8,4.6,0,'#5a7a2a',2);ell(gx,-18.5,1.6,1.6,0,'#c9c9c9',1);}}
 if(has('kunais'))for(const kx of[-6,0,6]){poly([[kx-1.6,-15],[kx+1.6,-15],[kx,-5]],'#c0c6cc',1.4);ell(kx,-17,1.5,1.5,0,null,1.2);}
 const hx=sp==='chick'?6:10,hy=sp==='chick'?-34:-41;
 if(!has('hair')&&!has('mohawk')&&lk.comb){const cb=sp==='rooster'?[[4,-50,4.5],[9.5,-53.5,4.8],[15,-50.5,4.2]]:sp==='hen'?[[7,-50,3.6],[12,-51,3.6]]:[];for(const[x,y,r]of cb)ell(x,y,r,r,0,lk.comb,2.2);}
 if(sp==='silkie'){for(const[x,y,r]of[[2,-46,7],[8,-51,7],[15,-47,7],[4,-38,6],[14,-38,6]])ell(x,y,r,r,0,B,2.2);ell(8,-44,10,9,0,B,0);ell(15,-40,5.5,6.5,0,lk.face,2);}
 else if(sp==='duck'){ell(hx,hy,10,10,0,lk.head,lw);ctx.strokeStyle='#ffffff';ctx.lineWidth=2.5;ctx.beginPath();ctx.arc(hx-1,hy+3,9.5,.7,2.2);ctx.stroke();}
 else if(sp==='peacock'){poly([[2,-30],[8,-44],[14,-42],[10,-28]],lk.head,lw);ell(11,-46,8,8,0,lk.head,lw);for(const k of[-1,0,1]){ctx.strokeStyle=OUT;ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(10+k*2,-53);ctx.lineTo(10+k*5,-61);ctx.stroke();ell(10+k*5,-62,2.2,2.2,0,'#1c4fb8',1.2);}}
 else if(sp==='pheasant'){ell(hx,hy,9.5,9.5,0,lk.head,lw);ell(hx+4,hy+1,4.5,5.5,0,'#d8261c',0);if(!has('vueltiao'))poly([[hx-8,hy-6],[hx-17,hy-10],[hx-6,hy-1]],lk.head,2);}
 else if(sp==='chick')ell(hx,hy,12,11.5,0,B,lw);
 else ell(hx,hy,10.5,10.5,0,B,lw);
 if(has('scarf'))ell(hx-3,hy+10,9,4,-.2,'#bfe0f2',2);
 if(has('bandana')){poly([[hx-10,hy+8],[hx+6,hy+8],[hx-3,hy+19]],'#d23a1f',2);ell(hx-3,hy+11,1.3,1.3,0,'#2f6fd6',0);ell(hx+1,hy+10,1.3,1.3,0,'#2f6fd6',0);}
 if(has('scarfBrown'))poly([[hx-11,hy+8],[hx+5,hy+9],[hx-7,hy+20]],'#a0522d',2);
 if(has('collar')){ctx.strokeStyle=OUT;ctx.lineWidth=5;ctx.beginPath();ctx.moveTo(hx-9,hy+6);ctx.lineTo(hx+5,hy+9);ctx.stroke();for(const k of[-6,-1,4])ell(hx+k,hy+7.5+k*.15,1.4,1.4,0,'#e6e6e6',0);}
 if(has('chain')){ctx.beginPath();ctx.moveTo(hx-9,hy+7);ctx.quadraticCurveTo(hx-2,hy+16,hx+6,hy+9);ctx.strokeStyle=OUT;ctx.lineWidth=3.5;ctx.stroke();ctx.strokeStyle='#f2c230';ctx.lineWidth=2;ctx.setLineDash([2.5,2]);ctx.stroke();ctx.setLineDash([]);}
 if(sp==='duck')ell(hx+11,hy+3,8,3.6,.1,'#f2a51e',2);
 else if(sp==='silkie')poly([[19,-41],[24,-39],[19,-37]],'#9aa2ab',1.6);
 else if(sp==='chick')poly([[hx+10,hy-1],[hx+17,hy+2],[hx+10,hy+5]],'#f5a019',2);
 else if(sp==='peacock')poly([[17,-47],[23,-45],[17,-43]],'#d9c9a0',1.6);
 else poly([[hx+8,hy-3],[hx+17,hy+.5],[hx+8,hy+4]],'#f5b021',2);
 if((sp==='rooster'||sp==='hen')&&lk.comb)ell(hx+8,hy+8.5,2.8,4.2,0,lk.comb,1.8);
 const ex=sp==='chick'?hx+5:sp==='silkie'?16:sp==='peacock'?14:hx+3.5,ey=sp==='chick'?hy-3:sp==='silkie'?-41:sp==='peacock'?-47:hy-2;
 if(((t||0)+(lk.body.length%5))%3.7<.12){ctx.strokeStyle=OUT;ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(ex-2.5,ey);ctx.lineTo(ex+2.5,ey);ctx.stroke();}
 else if(sp==='silkie'){ell(ex,ey,2.4,2.8,0,'#f2f2f2',0);ell(ex+.5,ey,1.3,1.6,0,OUT,0);}
 else{ell(ex,ey,sp==='chick'?3.2:2.5,sp==='chick'?3.6:2.8,0,OUT,0);ell(ex+.8,ey-.9,.9,.9,0,'#fff',0);}
 if(has('brow')){ctx.strokeStyle=OUT;ctx.lineWidth=2.6;ctx.beginPath();ctx.moveTo(ex-4,ey-6);ctx.lineTo(ex+3,ey-3.5);ctx.stroke();}
 if(has('lashes')){ctx.strokeStyle=OUT;ctx.lineWidth=1.4;ctx.beginPath();for(const k of[-1,0,1]){ctx.moveTo(ex+k*1.5,ey-2.5);ctx.lineTo(ex+k*2.5+1,ey-5.5);}ctx.stroke();}
 if(has('freckles'))for(const[fx,fy]of[[-3,5],[-1,7],[1,5]])ell(ex+fx,ey+fy,1,1,0,'#d98a3a',0);
 if(has('tuft')){ctx.beginPath();ctx.moveTo(hx-2,hy-11);ctx.quadraticCurveTo(hx-4,hy-18,hx+1,hy-19);ctx.moveTo(hx+2,hy-11);ctx.quadraticCurveTo(hx+4,hy-17,hx+8,hy-16);ctx.strokeStyle=OUT;ctx.lineWidth=2.5;ctx.stroke();}
 if(has('mohawk'))for(let i=0;i<5;i++)poly([[hx-8+i*4,hy-8],[hx-6+i*4,hy-19-(i%2)*4],[hx-4+i*4,hy-8]],lk.comb,1.8);
 if(has('bow')){poly([[hx-3,hy-11],[hx-10,hy-16],[hx-10,hy-6]],'#ff6fa3',1.8);poly([[hx-3,hy-11],[hx+4,hy-16],[hx+4,hy-6]],'#ff6fa3',1.8);ell(hx-3,hy-11,2.4,2.4,0,'#ff3f86',1.5);}
 if(has('cap')){ctx.beginPath();ctx.ellipse(hx-1,hy-4,10.5,7.5,0,Math.PI,0);ctx.closePath();ctx.fillStyle='#d42a1e';ctx.fill();ctx.lineWidth=2;ctx.strokeStyle=OUT;ctx.stroke();poly([[hx-10,hy-6],[hx-20,hy-4],[hx-10,hy-1]],'#a81e14',1.8);}
 if(has('goggles')){ctx.beginPath();ctx.ellipse(hx-1,hy-3,10.5,8,0,Math.PI,0);ctx.closePath();ctx.fillStyle='#7a5232';ctx.fill();ctx.lineWidth=2;ctx.strokeStyle=OUT;ctx.stroke();ell(hx-1,hy-9,4,3.5,0,'#9fd3e8',1.8);ell(hx+6,hy-8,4,3.5,0,'#9fd3e8',1.8);}
 if(has('glasses')){ell(ex,ey,4.6,4.6,0,null,1.8);ctx.beginPath();ctx.moveTo(ex-4.6,ey);ctx.lineTo(ex-11,ey-1);ctx.stroke();}
 if(has('beard'))poly([[hx+4,hy+6],[hx+12,hy+6],[hx+6,hy+17]],'#f2f2f2',1.6);
 if(has('vueltiao')){ell(hx,hy-8,19,4,0,'#efe3c2',2);poly([[hx-7,hy-9],[hx-5,hy-21],[hx+5,hy-21],[hx+7,hy-9]],'#efe3c2',2);ctx.strokeStyle=OUT;ctx.lineWidth=1.6;ctx.beginPath();for(const yy of[hy-12,hy-16]){ctx.moveTo(hx-6,yy);ctx.lineTo(hx+6,yy);}ctx.stroke();}
 if(has('hair'))poly([[hx-11,hy+2],[hx-12,hy-7],[hx-4,hy-14],[hx+6,hy-13],[hx+12,hy-6],[hx+9,hy-1],[hx+3,hy-7],[hx-3,hy-4]],'#1b1b22',2);
 if(has('cane')){strokeLine([[22,-26],[25,0]],'#8a5a2e',3);ctx.beginPath();ctx.arc(19,-26,3.5,-.2,Math.PI+.4,true);ctx.strokeStyle='#8a5a2e';ctx.lineWidth=3;ctx.stroke();}
 ctx.restore();
}
function drawProcChicken(c){
 const st=c.st,t=c.anim,o={wing:0,legA:0,legB:0,tuck:0};
 ctx.save();ctx.translate(c.x+(panicOf(c)?(Math.random()-.5)*2.4:0),c.y+R);ctx.scale(c.face,1);
 if(st==='idle'){const b=Math.sin(t*3.2);ctx.scale(1+.015*b,1-.02*b);}
 else if(st==='run'){const ph=t*16;ctx.translate(0,-Math.abs(Math.sin(ph))*3);ctx.rotate(.1);o.legA=Math.sin(ph);o.legB=-o.legA;o.wing=.25*Math.sin(ph);
  if(c.roll){ctx.translate(0,-18);ctx.rotate(t*18);ctx.translate(0,18);}}
 else if(st==='air'||st==='climb'||st==='hang'){o.tuck=1;o.wing=c.flapping||st==='climb'?-1.1+.7*Math.sin(t*30):-.55;if(st==='hang'){ctx.translate(0,-30);ctx.rotate(.25+Math.sin(t*2.5)*.12);ctx.translate(0,30);}}
 else if(st==='anchor'){ctx.scale(1.08,.86);o.legA=-.7;o.legB=.7;o.wing=.2;if(c.strain>0)ctx.translate((Math.random()-.5)*c.strain*4,0);}
 else if(st==='push'){ctx.rotate(.3);o.legA=Math.sin(t*10);o.legB=-o.legA;}
 else if(st==='pull'){ctx.rotate(-.25);o.legA=.6;o.legB=-.3;o.wing=-.4;}
 else if(st==='carried'){ctx.translate(0,-26);ctx.rotate(-.35+Math.sin(t*16)*.3);ctx.translate(0,26);o.wing=-1+.6*Math.sin(t*22);o.tuck=1;}
 else if(st==='gassed'||st==='caught'){ctx.translate(0,-26);ctx.rotate(-.4+Math.sin(t*(st==='caught'?28:30))*.12);ctx.translate(0,26);o.wing=-1+.5*Math.sin(t*25);o.tuck=1;}
 if(c.dash>0&&!c.roll){ctx.rotate(.35);o.legA=1;o.legB=-1;}
 drawBird(c.def.look,o,t);
 if(st==='gassed'){ctx.globalAlpha=.5;ell(8,-36,16,12,0,'rgba(150,200,60,.8)',0);ctx.globalAlpha=1;}
 if(st==='anchor'&&(c.strain>0||c.pullHeld)||st==='push'||st==='hang'||st==='caught'){const sy=-48+((t*30)%10);poly([[-6,sy-5],[-3.5,sy+1],[-8.5,sy+1]],'#6cc6ff',2);}
 ctx.restore();
}
/* ---------- dibujo: perseguidores ---------- */
const HUMAN_PAL={granjero:{pants:'#3b5f9a',shirt:'#c8402c',skin:'#f0c39a',nose:'#e8a07a',hat:'#d9b45a',boot:'#5a3a1e'},
 esposa:{pants:'#6a4a8a',shirt:'#6a8a3a',skin:'#f2c8a0',nose:'#e8a07a',boot:'#3a2a1e'},
 trabajador:{pants:'#2f4a6a',shirt:'#e8892a',skin:'#c99068',nose:'#a8704a',hat:'#f2c230',boot:'#4a2c16'}};
function drawHuman(p,t){const k=p.h/140,key=p.key,pal=HUMAN_PAL[key],K=p.K;ctx.scale(p.face*k,k);
 const moving=Math.abs(p.vx)>20,sw=moving?Math.sin(p.walk*1.6):0;
 const arm=(ang,len,tool)=>{ctx.save();ctx.translate(0,-106);ctx.rotate(ang);
  if(tool==='rake'){strokeLine([[0,len-30],[0,len+80]],'#a8834e',4);ctx.save();ctx.translate(0,len+80);strokeLine([[-14,0],[14,0]],'#7a7f86',3.5);for(let i=-12;i<=12;i+=6)strokeLine([[i,0],[i,9]],'#7a7f86',2);ctx.restore();}
  if(tool==='spoon'){strokeLine([[0,len],[0,len+30]],'#a8834e',4);ell(0,len+38,8,10,0,'#c99a5e',2.5);}
  if(tool==='sack'){ell(0,len+18,14,18,0,'#b8925a',3);strokeLine([[-5,len+2],[5,len+2]],'#7a5a2e',2.5);}
  if(tool==='lamp'){strokeLine([[0,len+2],[0,len+12]],'#3a3a3a',2);rr(-9,len+12,18,24,4);ctx.fillStyle='#ffe27a';ctx.fill();ctx.lineWidth=2.5;ctx.strokeStyle=OUT;ctx.stroke();ctx.fillStyle='#5a4a2a';ctx.fillRect(-10,len+10,20,4);ctx.fillRect(-10,len+34,20,4);}
  if(tool==='cane'){ctx.beginPath();ctx.moveTo(0,len-36);ctx.lineTo(0,len+52);ctx.arc(9,len+52,9,Math.PI,0,true);ctx.strokeStyle=OUT;ctx.lineWidth=7;ctx.stroke();ctx.strokeStyle='#8a5a2e';ctx.lineWidth=4;ctx.stroke();}
  if(tool==='rodillo'){rr(-6,len-4,12,46,5);ctx.fillStyle='#d9b07a';ctx.fill();ctx.lineWidth=2.5;ctx.strokeStyle=OUT;ctx.stroke();strokeLine([[0,len-12],[0,len-4]],'#8a5a2e',4);strokeLine([[0,len+42],[0,len+50]],'#8a5a2e',4);}
  if(tool==='net'){strokeLine([[0,len-20],[0,len+64]],'#a8834e',4);ctx.save();ctx.translate(0,len+82);ell(0,0,20,15,0,'rgba(255,255,255,.18)',3);ctx.strokeStyle='rgba(240,240,240,.7)';ctx.lineWidth=1.2;ctx.beginPath();for(let i=-14;i<=14;i+=7){ctx.moveTo(i,-12);ctx.lineTo(i,12);ctx.moveTo(-18,i*.8);ctx.lineTo(18,i*.8);}ctx.stroke();ctx.restore();}
  rr(-6,0,12,len,6);ctx.fillStyle=pal.shirt;ctx.fill();ctx.lineWidth=3;ctx.strokeStyle=OUT;ctx.stroke();ell(0,len,6.5,6.5,0,pal.skin,3);ctx.restore();};
 arm(-sw*.5+.2,40,key==='granjero'?'lamp':null);
 const leg=(ox,a)=>{ctx.save();ctx.translate(ox,-62);ctx.rotate(a);rr(-7.5,0,15,56,5);ctx.fillStyle=pal.pants;ctx.fill();ctx.lineWidth=3;ctx.strokeStyle=OUT;ctx.stroke();rr(-8,50,24,12,5);ctx.fillStyle=pal.boot;ctx.fill();ctx.stroke();ctx.restore();};
 leg(-6,sw*.5);leg(6,-sw*.5);
 if(key==='esposa'){poly([[-17,-112],[17,-112],[26,-50],[-26,-50]],pal.shirt,3);poly([[-4,-104],[18,-104],[22,-56],[0,-56]],'#f4efe4',2.5);}
 else{rr(-19,-116,38,58,12);ctx.fillStyle=pal.shirt;ctx.fill();ctx.lineWidth=3;ctx.strokeStyle=OUT;ctx.stroke();
  if(key==='granjero'){ctx.strokeStyle='rgba(60,10,10,.5)';ctx.lineWidth=2;ctx.beginPath();for(const yy of[-104,-90,-76]){ctx.moveTo(-18,yy);ctx.lineTo(18,yy);}ctx.stroke();rr(-14,-96,28,40,6);ctx.fillStyle=pal.pants;ctx.fill();ctx.lineWidth=3;ctx.strokeStyle=OUT;ctx.stroke();strokeLine([[-10,-96],[-12,-114]],pal.pants,3);strokeLine([[10,-96],[12,-114]],pal.pants,3);}
  else{rr(-19,-66,38,8,3);ctx.fillStyle='#3a2a1a';ctx.fill();}}
 ell(2,-128,15,15,0,pal.skin,3);ell(16,-126,4.5,4,0,pal.nose,2);
 const angry=p.state==='windup'||p.state==='carry';ell(9,-132,1.8,2.4,0,OUT,0);strokeLine([[4,angry?-139:-138],[13,angry?-136:-139]],OUT,1);
 if(key==='granjero'){poly([[-9,-123],[15,-121],[8,-108],[-4,-110]],'#9a9a9a',2.5);ell(2,-141,27,6,0,pal.hat,3);rr(-11,-161,26,21,7);ctx.fillStyle=pal.hat;ctx.fill();ctx.lineWidth=3;ctx.strokeStyle=OUT;ctx.stroke();ctx.fillStyle='#c8402c';ctx.fillRect(-10,-147,24,4);}
 if(key==='esposa'){ell(-12,-136,9,9,0,'#7a5a3a',3);poly([[-15,-139],[15,-143],[17,-134],[-15,-131]],'#d23a1f',2.5);ell(10,-121,4,2,0,'#c0504a',0);}
 if(key==='trabajador'){ctx.beginPath();ctx.ellipse(2,-136,15.5,10,0,Math.PI,0);ctx.closePath();ctx.fillStyle=pal.hat;ctx.fill();ctx.lineWidth=3;ctx.strokeStyle=OUT;ctx.stroke();poly([[12,-138],[30,-135],[12,-132]],pal.hat,2.5);}
 let fa=sw*.5-.15;if(p.state==='windup')fa=-2.5+Math.sin(t*30)*.05;else if(p.state==='carry')fa=-1.5;else if(p.state==='stun')fa=Math.sin(t*10)*.4-.3;else if(K.thrCd&&p.throwCd>K.thrCd-.35)fa=-2.3;
 if(key==='granjero'&&p.hookFx>0)fa=-1.75;
 arm(fa,40,key==='trabajador'?'net':key==='esposa'?'rodillo':key==='granjero'?'cane':null);
}
function drawCat(p,t){ctx.scale(p.face,1);const moving=Math.abs(p.vx)>20,sw=moving?Math.sin(p.walk*2.6):0;
 if(p.state==='windup')ctx.scale(1.05,.8);if(!p.grounded)ctx.rotate(p.vy<0?-.25:.2);
 ctx.beginPath();ctx.moveTo(-20,-20);ctx.quadraticCurveTo(-42,-24+sw*5,-34,-46);ctx.strokeStyle=OUT;ctx.lineWidth=9;ctx.lineCap='round';ctx.stroke();ctx.strokeStyle='#e8892a';ctx.lineWidth=5.5;ctx.stroke();
 for(const[x,ph]of[[-14,sw],[-6,-sw],[10,-sw],[18,sw]])strokeLine([[x,-12],[x+ph*6,0]],'#e8892a',4);
 ell(0,-19,24,11,0,'#e8892a',3);ctx.strokeStyle='#b85a14';ctx.lineWidth=2.5;ctx.beginPath();for(const x of[-12,-4,4]){ctx.moveTo(x,-29);ctx.lineTo(x+3,-21);}ctx.stroke();
 poly([[14,-34],[15,-46],[22,-37]],'#e8892a',2.5);poly([[24,-37],[31,-45],[31,-32]],'#e8892a',2.5);ell(23,-28,11,10,0,'#e8892a',3);
 ell(27,-30,2.2,3,0,'#9be03a',1.2);ctx.fillStyle=OUT;ctx.fillRect(26.6,-32.5,.9,5);ell(33,-25,1.8,1.4,0,'#ff8fa3',0);
 ctx.strokeStyle=OUT;ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(32,-24);ctx.lineTo(42,-26);ctx.moveTo(32,-23);ctx.lineTo(42,-21);ctx.stroke();}
function drawDog(p,t){ctx.scale(p.face,1);const moving=Math.abs(p.vx)>20,sw=moving?Math.sin(p.walk*2.8):0,F='#b9772e',D='#7a4a1c';
 if(p.state==='windup')ctx.scale(1.06,.85);if(!p.grounded)ctx.rotate(p.vy<0?-.2:.15);
 ctx.beginPath();ctx.moveTo(-28,-34);ctx.quadraticCurveTo(-44,-50+sw*6,-40,-60);ctx.strokeStyle=OUT;ctx.lineWidth=8;ctx.lineCap='round';ctx.stroke();ctx.strokeStyle=F;ctx.lineWidth=5;ctx.stroke();
 for(const[x,ph]of[[-20,sw],[-8,-sw],[12,-sw],[22,sw]]){strokeLine([[x,-20],[x+ph*7,-2]],F,6);ell(x+ph*7+2,-2,5,3,0,D,1.5);}
 ell(-2,-30,32,15,0,F,3);ell(-8,-36,12,8,0,'#d99a52',0);ctx.lineWidth=2.5;ctx.strokeStyle='#2a2a2a';ctx.beginPath();ctx.moveTo(18,-42);ctx.lineTo(22,-22);ctx.stroke();
 for(const x of[17,20,23])ell(x,-38+(x-17)*3,1.6,1.6,0,'#c0c6cc',0);ell(21,-24,4,4,0,'#f2c230',1.5);
 ell(30,-46,16,14,0,F,3);ell(44,-40,10,7,0,'#d99a52',2.5);ell(52,-42,3.5,3,0,OUT,0);poly([[22,-56],[16,-40],[28,-48]],D,2.5);
 ell(33,-50,2.2,2.8,0,OUT,0);strokeLine([[28,-56],[37,-53]],OUT,1.5);if(p.state==='windup'||p.barkCd>1.2){ctx.fillStyle='#8a1a1a';ctx.fillRect(40,-35,12,4);}}
function drawChaser(t){if(!P||!P.phys)return;const p=P,K=p.K;
 if(K.lamp&&p.state!=='carry'){const cone=lampCone();ctx.save();const g=ctx.createRadialGradient(cone.ox,cone.oy,6,cone.ox,cone.oy,cone.len);g.addColorStop(0,p.lit?'rgba(255,240,150,.5)':'rgba(255,240,170,.32)');g.addColorStop(1,'rgba(255,240,170,0)');
  ctx.fillStyle=g;ctx.beginPath();ctx.moveTo(cone.ox,cone.oy);ctx.arc(cone.ox,cone.oy,cone.len,cone.a-cone.half,cone.a+cone.half);ctx.closePath();ctx.fill();ctx.restore();}
 if(K.hook&&p.hookFx>0&&p.hookTo){const[hx,hy]=handPos(p);strokeLine([[hx,hy],[p.hookTo.x,p.hookTo.y]],'#8a5a2e',4);}
 ctx.save();ctx.translate(p.x,p.y);ell(0,-1,p.w*.6,6,0,'rgba(20,12,6,.35)',0);const anim=chaserAnim(K);
 if(!anim){if(p.state==='crouch')ctx.scale(1.12,.8);else if(p.state==='leap'){ctx.translate(0,-p.h/2);ctx.rotate(Math.sin(t*9)*.22*(p.face||1));ctx.translate(0,p.h/2);}}
 if(anim)drawChaserAnim(p,t,anim);else if(sprOk(K.spr))drawChaserSpr(p,t);else if(K.cat)drawCat(p,t);else if(K.dog)drawDog(p,t);else drawHuman(p,t);ctx.restore();
 const top=p.y-p.h-(K.cat||K.dog?10:22);
 if(p.state==='windup')hudText('¡!',p.x,top-16-Math.sin(t*24)*3,26,'#ff5a3c','center');
 if(p.state==='stun'&&!(anim&&anim.a.stunned))for(let i=0;i<3;i++){const a=t*4+i*2.1;poly(STAR.map(([x,y])=>[x+p.x+Math.cos(a)*26,y+top+8+Math.sin(a)*7]),'#fff3a0',1.5);}
 if(p.state!=='carry')hudText(K.name,p.x,top-(p.state==='windup'?40:14),13,'#ffd0c4','center');}
/* perseguidores con animación (tools/sprites/preparar_perseguidores.py → sprites/perseguidores/, manifiesto en
   window.RR_PERSEGUIDORES): tiras de n cuadros por acción. Unos traen run, jump, catch y stunned (Don Ramiro, Doña
   Clemencia, Toby); los paquetes completos (Shyru, Paris, Ranger) traen además idle, walk, windup, intro, crouch,
   carry, climb, celebrate y lose. Se usa lo que haya y lo que
   falte cae en la acción más parecida. Se bajan la primera vez que ese perseguidor sale en pantalla; mientras tanto
   (o si no tiene) se dibuja con su retrato como antes. */
// hacia dónde mira cada tira (el juego asume que miran a la derecha; -1 = la tira viene mirando a la izquierda)
const ANIM_FACE={'don-ramiro':{run:-1,jump:-1,stunned:-1},shyru:{carry:-1}};
function chaserAnim(K){const M=window.RR_PERSEGUIDORES&&RR_PERSEGUIDORES[K.img];if(!M)return null;
 if(!K.anim){K.anim={ref:M.ref,a:{}};const D=ANIM_FACE[K.img]||{};for(const k in M.anims){const m=M.anims[k];K.anim.a[k]=Object.assign({img:loadImg(m.src),k,dir:D[k]||1},m);}}
 const A=K.anim.a;return A.run&&A.run.img.complete&&A.run.img.naturalWidth?K.anim:null;}
const animOk=(A,k)=>A[k]&&A[k].img.complete&&A[k].img.naturalWidth?A[k]:null;
/* cuadro de una acción: en bucle según el tiempo, o de una sola pasada (se queda en el último) */
const animF=(a,t,once)=>{const f=Math.floor(t*(a.fps||8));return once?Math.min(a.n-1,f):f%a.n;};
function drawChaserAnim(p,t,anim){const A=anim.a,ok=k=>animOk(A,k),K=p.K,
  moving=Math.abs(p.vx)>20&&p.grounded,last=a=>a.n-1;let a=A.run,f=0,bob=0;
 const carga=K.cat?.24:K.dog?.3:.4; // lo que dura la carga del zarpazo / mordisco / agarre (ver updateChaser)
 // fin de partida: celebra si atrapó a la bandada, se lamenta si escaparon (una pasada y se queda en el último cuadro)
 const fin=state==='caught'?'celebrate':state==='win'?'lose':null;if(!fin)p.finT=null;else if(p.finT==null)p.finT=t;
 if(fin&&ok(fin)){a=A[fin];f=fin==='celebrate'?animF(a,t-p.finT):animF(a,t-p.finT,true);}
 else if(p.state==='stun'&&ok('stunned')){a=A.stunned;f=Math.floor(t*10)%a.n;}
 else if(p.state==='stun'&&ok('idle')){a=A.idle;f=animF(a,t);}
 else if(p.state==='intro'&&ok('intro')){a=A.intro;f=animF(a,p.t,true);}
 else if(p.state==='windup'&&ok('windup')&&ok('catch')&&p.t<carga*.45){a=A.windup;f=Math.min(last(a),Math.floor(p.t/(carga*.45)*a.n));} // aviso «¡!» y luego el zarpazo
 else if(p.state==='windup'&&ok('catch')){a=A.catch;f=Math.min(last(a),Math.floor(p.t/.4*a.n*.8));} // el golpe llega al final de la carga
 else if(p.state==='windup'&&ok('windup')){a=A.windup;f=Math.min(last(a),Math.floor(p.t/carga*a.n));}
 else if(p.state==='carry'&&ok('carry')){a=A.carry;f=moving?Math.floor(p.walk)%a.n:0;}
 else if(p.state==='carry'&&ok('catch')){a=A.catch;f=last(a);if(moving)bob=Math.abs(Math.sin(p.walk*1.1))*4;}
 else if(p.state==='crouch'&&ok('crouch')){a=A.crouch;f=Math.min(last(a),Math.floor(p.t/.45*a.n));}
 else if(p.state==='crouch'&&ok('jump')){a=A.jump;f=Math.min(1,Math.floor(p.t/.45*2));}
 else if(p.state==='crouch'&&ok('windup')){a=A.windup;f=last(a);} // agazapado antes de saltar
 else if(p.state==='leap'&&ok('jump')){a=A.jump;const k=clamp(p.t/(p.lT||.6),0,.999);f=Math.min(last(a)-1,2+Math.floor(k*(a.n-3)));}
 else if(!p.grounded&&p.blocked&&p.vy<0&&ok('climb')){a=A.climb;f=Math.floor(t*10)%a.n;} // trepa por una pared
 else if(!p.grounded&&ok('jump')){a=A.jump;f=a.n>>1;}
 else if(!p.grounded){a=A.run;f=2;} // sin tira de salto: el cuadro más estirado de la carrera
 else if(moving&&Math.abs(p.vx)<150&&ok('walk')){a=A.walk;f=Math.floor(p.walk)%a.n;}
 else if(moving)f=Math.floor(p.walk)%a.n;
 else if(ok('idle')){a=A.idle;f=animF(a,t);}
 const u=p.h*1.08/anim.ref,W=a.fw*u,H=a.fh*u;
 ctx.scale((p.face||1)*(a.dir||1),1);ctx.translate(0,-bob);ctx.drawImage(a.img,f*a.fw,0,a.fw,a.fh,-a.cx*W,-a.fy*H,W,H);}
// perseguidor con su retrato ilustrado: rebote al caminar, inclinación al agarrar, tambaleo aturdido
function drawChaserSpr(p,t){const K=p.K,s=K.spr,H=K.cat?58:K.dog?80:p.h*1.08,moving=Math.abs(p.vx)>20&&p.grounded;
 ctx.scale((p.face||1)*(K.flip||1),1);let rot=0,sx=1,sy=1,bob=0,a=0,b=0,la=0,lb=0;
 if(moving){const ph=p.walk*1.1,sn=Math.sin(ph);bob=Math.abs(sn)*(K.cat||K.dog?3:5);rot=sn*.04;a=sn*.45;b=-a;la=Math.max(0,sn)*4;lb=Math.max(0,-sn)*4;}
 if(p.state==='leap'){a=-.45;b=.45;la=lb=6;}else if(p.state==='crouch'){a=.25;b=-.25;}else if(p.state==='stun'){a=Math.sin(t*10)*.2;b=-a;}
 if(p.state==='windup'){rot=.16;sx=1.05;sy=.95;}else if(p.state==='carry')rot=-.08;else if(p.state==='stun')rot=Math.sin(t*18)*.12;
 else if(!p.grounded&&p.state!=='leap')rot=-.06;
 ctx.translate(0,-bob);ctx.rotate(rot);ctx.scale(sx,sy);drawRig(s,H,.5,K.cat||K.dog?.3:.34,a,b,la,lb);}
/* ---------- dibujo: fauna y objetos ---------- */
function drawCow(p,t){const sq=cowSq>0?Math.sin(cowSq/.35*Math.PI)*.1:0,x=p.x,y=p.y,w=p.w,h=p.h;
 ctx.save();ctx.translate(x+w/2,y+h);ctx.scale(1+sq,1-sq);ctx.translate(-(x+w/2),-(y+h));
 const MS=ANIMAL_SPR.margarita;if(sprOk(MS)){const H=h*1.45,W=MS.w*H/MS.h;ell(x+w/2,y+h-1,w*.55,7,0,'rgba(20,12,6,.35)',0);ctx.drawImage(MS.img,x+w/2-W/2,y+h-H,W,H);ctx.restore();hudText('Margarita',x+w/2,y+h-H-10,13,'#ffe08a','center');return;}
 ell(x+w/2,y+h-1,w*.55,7,0,'rgba(20,12,6,.35)',0);
 ctx.beginPath();ctx.moveTo(x+8,y+30);ctx.quadraticCurveTo(x-14,y+44,x-8,y+72);ctx.strokeStyle=OUT;ctx.lineWidth=5;ctx.stroke();ctx.strokeStyle='#f4f1ea';ctx.lineWidth=2.5;ctx.stroke();ell(x-8,y+74,4,6,0,'#3a2a1e',2);
 for(const lx of[x+24,x+50,x+w-52,x+w-26]){rr(lx-8,y+h*.5,16,h*.5,5);ctx.fillStyle='#f4f1ea';ctx.fill();ctx.lineWidth=3;ctx.strokeStyle=OUT;ctx.stroke();rr(lx-8,y+h-9,16,9,3);ctx.fillStyle='#3a2a1e';ctx.fill();ctx.stroke();}
 rr(x,y+4,w,h*.6,34);ctx.fillStyle='#f4f1ea';ctx.fill();ctx.save();ctx.clip();for(const[sx,sy,r]of[[.2,.25,18],[.55,.15,14],[.7,.5,16],[.35,.55,12]])ell(x+w*sx,y+h*sy,r*1.3,r,0,'#2a2420',0);ctx.restore();
 rr(x,y+4,w,h*.6,34);ctx.lineWidth=3.5;ctx.strokeStyle=OUT;ctx.stroke();
 ell(x+w*.55,y+h*.68,13,7,0,'#f5a3b3',2.5);
 const hx=x+w+6,hy=y+24;poly([[hx-6,hy-16],[hx-14,hy-30],[hx-2,hy-20]],'#efe3c2',2);poly([[hx+8,hy-18],[hx+12,hy-32],[hx+14,hy-16]],'#efe3c2',2);
 ell(hx-14,hy-10,9,5,-.4,'#f4f1ea',2.5);ell(hx,hy,22,19,0,'#f4f1ea',3);ell(hx-6,hy-6,7,6,0,'#2a2420',0);ell(hx+10,hy+10,15,10,0,'#f5b5c0',2.5);ell(hx+6,hy+10,1.8,2.4,0,OUT,0);ell(hx+15,hy+10,1.8,2.4,0,OUT,0);
 ell(hx+4,hy-6,2.2,2.8,0,OUT,0);ell(x+w-8,y+46,7,8,0,'#f2c230',2.5);
 ctx.restore();hudText('Margarita',x+w/2,y-14,13,'#ffe08a','center');}
function drawCalf(t){const x=calf.x,dir=calf.dir,ph=t*22;ctx.save();ctx.translate(x,0);ctx.scale(dir<0?-1:1,1);
 const LS=ANIMAL_SPR.lulu;if(sprOk(LS)){ell(0,-1,48,6,0,'rgba(20,12,6,.35)',0);const sn=Math.sin(ph);ctx.translate(0,-Math.abs(sn)*4);ctx.rotate(.06);drawRig(LS,86,.5,.3,sn*.6,-sn*.6,Math.max(0,sn)*5,Math.max(0,-sn)*5);
  ctx.restore();hudText('Lulú',x,-104,14,'#ffe08a','center');if(Math.random()<.4)puff(x-dir*30,-4,1,'#9a7a4a');return;}
 ell(0,-1,48,6,0,'rgba(20,12,6,.35)',0);
 for(const[lx,o]of[[-26,0],[-14,1.6],[18,.8],[30,2.4]])strokeLine([[lx,-34],[lx+Math.sin(ph+o)*10,-2]],'#f0e6d8',5);
 ell(0,-46,40,20,0,'#f0e6d8',3);ell(-14,-50,12,9,0,'#9a5a2e',0);ell(12,-40,9,7,0,'#9a5a2e',0);ell(0,-46,40,20,0,null,3);
 ell(44,-58,15,13,0,'#f0e6d8',3);ell(52,-52,9,7,0,'#f5b5c0',2);ell(46,-62,2,2.6,0,OUT,0);poly([[30,-50],[38,-44],[24,-38]],'#d23a1f',2);
 ctx.restore();hudText('Lulú',x,-96,14,'#ffe08a','center');
 if(Math.random()<.4)puff(x-dir*30,-4,1,'#9a7a4a');}
function drawFauna(f,t){const F=FAUNA[f.kind];
 // Pisco con sus hojas del 1.3 (quieto, camina, embiste, mareado)
 if(f.kind==='pisco'&&ANI11.pisco_camina&&ok(ANI11.pisco_camina.im)){const k=f.state==='charge'?'pisco_carga':f.state==='stun'?'pisco_mareo':f.state==='walk'?'pisco_camina':'pisco_quieto',A=ANI11[k];
  if(A&&ok(A.im)){const h=92,w=h*A.fw/A.fh,warn=f.state==='warn';ctx.save();ctx.translate(f.x+(warn?Math.sin(t*50)*1.5:0),f.y);ell(0,-1,F.w*.55,5,0,'rgba(20,12,6,.35)',0);ctx.scale(f.face,1);
   anim11(k,f.t*(f.state==='charge'?14:f.state==='walk'?9:6),-w/2,-h+3,w,h);ctx.restore();
   if(warn)hudText('¡!',f.x,f.y-h-14-Math.sin(t*24)*3,22,'#ff5a3c','center');else hudText(F.name,f.x,f.y-h-8,12,'#ffe08a','center');
   if(f.state==='stun')hudText('¡zZz!',f.x,f.y-h-26,14,'#bfe3ff','center');return;}}
 ctx.save();
 if(F.hang){const c=f.state==='grab'?chickens[f.tg]:null,sw=Math.sin(t*2.2)*.12+(c?clamp((c.x-f.x)/200,-.5,.5):0);
  ctx.translate(f.x,f.y);strokeLine([[-14,0],[14,0]],'#5a3a1e',5);ctx.rotate(sw);
  if(f.top){ctx.rotate(-sw);ctx.translate(0,-22);ctx.rotate(-Math.PI/2);} // 1.1: echada encima de la viga (dormida), no colgando debajo
  const FS=ANIMAL_SPR.fara;if(sprOk(FS)){const H=84,W=FS.w*H/FS.h,k=f.state==='grab'?Math.sin(t*18)*.06:0;ctx.save();ctx.scale(1,-1);ctx.rotate(k);ctx.drawImage(FS.img,-W/2,-H-4,W,H);ctx.restore();
   ctx.restore();if(c)strokeLine([[f.x,f.y+80],[c.x,c.y]],'rgba(240,184,192,.9)',3);hudText(F.name,f.x,f.y-14,12,'#ffe08a','center');if(f.state==='stun')hudText('¡zZz!',f.x,f.y+100,14,'#bfe3ff','center');return;}
  ctx.beginPath();ctx.moveTo(0,0);ctx.bezierCurveTo(-10,8,10,16,0,26);ctx.strokeStyle=OUT;ctx.lineWidth=6;ctx.stroke();ctx.strokeStyle='#f0b8c0';ctx.lineWidth=3.5;ctx.stroke();
  ell(0,44,16,20,0,'#9a9aa2',3);ell(0,50,10,12,0,'#d8d8dc',0);ell(0,70,12,11,0,'#e8e8ec',3);
  poly([[-9,74],[-15,84],[-4,78]],'#2a2a2a',2);poly([[9,74],[15,84],[4,78]],'#2a2a2a',2);ell(0,82,4,3.5,0,'#ff8fa3',1.5);ell(-4,70,2,2.6,0,OUT,0);ell(4,70,2,2.6,0,OUT,0);
  const reach=f.state==='grab'?1:0;strokeLine([[-12,58],[-16-reach*6,74+reach*10]],'#9a9aa2',4);strokeLine([[12,58],[16+reach*6,74+reach*10]],'#9a9aa2',4);
  ctx.restore();if(c)strokeLine([[f.x,f.y+80],[c.x,c.y]],'rgba(240,184,192,.9)',3);
  hudText(F.name,f.x,f.y-14,12,'#ffe08a','center');if(f.state==='stun')hudText('¡zZz!',f.x,f.y+100,14,'#bfe3ff','center');return;}
 const warn=f.state==='warn',ch=f.state==='charge',bob=f.state==='walk'?Math.abs(Math.sin(f.t*7))*2:0;ctx.translate(f.x,f.y);ctx.scale(f.face,1);
 const SPR=sprOk(ANIMAL_SPR[f.kind])&&ANIMAL_SPR[f.kind];
 if(SPR){if(warn)ctx.translate(Math.sin(t*50)*1.5,0);ell(0,-1,F.w*.55,5,0,'rgba(20,12,6,.35)',0);const sp=ch?22:f.state==='walk'?9:0,sn=Math.sin(f.t*sp);
  ctx.translate(0,-bob);if(ch)ctx.rotate(.1);drawRig(SPR,F.h*1.35,.5,f.kind==='cabra'?.3:.22,sn*(ch?.55:.35),-sn*(ch?.55:.35),Math.max(0,sn)*3,Math.max(0,-sn)*3);ctx.restore();
  if(warn)hudText('¡!',f.x,f.y-F.h*1.35-14-Math.sin(t*24)*3,22,'#ff5a3c','center');else hudText(F.name,f.x,f.y-F.h*1.35-8,12,'#ffe08a','center');
  if(f.state==='stun')hudText('¡zZz!',f.x,f.y-F.h*1.35-26,14,'#bfe3ff','center');return;}
 if(warn)ctx.translate(Math.sin(t*50)*1.5,0);ell(0,-1,F.w*.5,5,0,'rgba(20,12,6,.35)',0);
 if(f.kind==='pisco'){const fan=warn||ch?1:.75;for(let i=-3;i<=3;i++){ctx.save();ctx.translate(-12,-34);ctx.rotate(i*.26*fan-.35);ell(0,-26,7,22,0,i%2?'#6a4220':'#8a5a2a',2);ell(0,-42,4,6,0,'#e0d0b0',0);ctx.restore();}
  for(const x of[-6,8])strokeLine([[x,-16],[x+(ch?Math.sin(t*30)*5:0),0]],'#d9a03a',3.5);
  ell(0,-30-bob,20,17,0,'#4a2e18',3);ctx.strokeStyle='#2a1a0c';ctx.lineWidth=1.5;ctx.beginPath();for(const y of[-36,-28,-22]){ctx.moveTo(-12,y-bob);ctx.lineTo(12,y-bob);}ctx.stroke();
  strokeLine([[14,-38-bob],[20,-52-bob]],'#3a2414',6);ell(22,-56-bob,7,7,0,'#8ab4e0',2.5);poly([[28,-57-bob],[34,-55-bob],[28,-53-bob]],'#f2c230',1.5);ell(26,-48-bob,3.5,6,0,'#d23a1f',1.5);ell(23,-58-bob,1.5,2,0,OUT,0);}
 else{const C='#e4e0d8';for(const x of[-18,-8,10,20])strokeLine([[x,-22],[x+(ch?Math.sin(t*30+x)*5:0),0]],'#8a8478',4.5);
  ell(0,-30-bob,28,14,0,C,3);ell(-8,-34-bob,8,5,0,'#cfc8bc',0);ctx.beginPath();ctx.moveTo(-26,-34-bob);ctx.lineTo(-34,-42-bob);ctx.strokeStyle=OUT;ctx.lineWidth=4;ctx.stroke();
  const hd=warn||ch?.5:0;ctx.save();ctx.translate(26,-40-bob);ctx.rotate(hd);ell(4,0,12,10,0,C,3);ell(14,4,6,5,0,'#cfc8bc',2);
  ctx.beginPath();ctx.moveTo(-2,-8);ctx.quadraticCurveTo(-12,-24,-20,-12);ctx.strokeStyle=OUT;ctx.lineWidth=6;ctx.stroke();ctx.strokeStyle='#b8a888';ctx.lineWidth=3.5;ctx.stroke();
  poly([[8,8],[12,18],[4,10]],'#b8a888',1.5);ell(6,-3,1.8,2.4,0,OUT,0);ctx.restore();ell(16,-24-bob,4,4,0,'#f2c230',1.5);}
 ctx.restore();
 if(warn)hudText('¡!',f.x,f.y-F.h-18-Math.sin(t*24)*3,22,'#ff5a3c','center');
 else hudText(F.name,f.x,f.y-F.h-12,12,'#ffe08a','center');if(f.state==='stun')hudText('¡zZz!',f.x,f.y-F.h-30,14,'#bfe3ff','center');}
function drawGate(g,t){if(L.g11)return;const h=g.h*(1-g.open);
 ctx.fillStyle='#3a2414';ctx.fillRect(g.x-10,g.y-14,g.w+20,14);ctx.strokeStyle=OUT;ctx.lineWidth=2;ctx.strokeRect(g.x-10,g.y-14,g.w+20,14);
 if(h>2){ctx.fillStyle='#4a4f56';ctx.fillRect(g.x,g.y,g.w,h);ctx.strokeStyle='#8a929c';ctx.lineWidth=3;ctx.beginPath();for(let xx=g.x+5;xx<g.x+g.w;xx+=6){ctx.moveTo(xx,g.y);ctx.lineTo(xx,g.y+h);}ctx.stroke();ctx.strokeStyle=OUT;ctx.lineWidth=2;ctx.strokeRect(g.x,g.y,g.w,h);
  if(!g.opening){const cy=g.y+Math.min(h,g.h)*.5;rr(g.x-6,cy-8,g.w+12,18,4);ctx.fillStyle='#f2c230';ctx.fill();ctx.lineWidth=2.5;ctx.strokeStyle=OUT;ctx.stroke();ctx.beginPath();ctx.arc(g.x+g.w/2,cy-8,6,Math.PI,0);ctx.stroke();poly([[g.x+g.w/2+2,cy-5],[g.x+g.w/2-3,cy+2],[g.x+g.w/2+1,cy+2],[g.x+g.w/2-2,cy+8]],null,1.5);}}
 for(const v of g.levers){if(v.high){ctx.strokeStyle='#5a5a5a';ctx.lineWidth=2;ctx.setLineDash([4,3]);ctx.beginPath();ctx.moveTo(v.x,v.y-220);ctx.lineTo(v.x,v.y-12);ctx.stroke();ctx.setLineDash([]);}
  const on=g.opening;rr(v.x-11,v.y-4,22,12,3);ctx.fillStyle='#5a3a1e';ctx.fill();ctx.lineWidth=2;ctx.strokeStyle=OUT;ctx.stroke();
  const a=on?.7:-.7;strokeLine([[v.x,v.y],[v.x+Math.sin(a)*18,v.y-Math.cos(a)*18]],'#9a9a9a',3);ell(v.x+Math.sin(a)*19,v.y-Math.cos(a)*19,4.5,4.5,0,on?'#3fae49':'#e8322b',2);
  if(!on&&Math.sin(t*4)>0)hudText('palanca',v.x,v.y-34,11,'#ffe08a','center');}}
function drawFragile(f,t){if(f.art==='latch')return;const jx=f.shake>0?(Math.random()-.5)*4:0,x=f.x+jx;
 // cerca podrida con arte (2.2): tira «cerca_rompe» (0 entera, 1-2 agrietada, 3-5 se rompe y quedan los postes)
 if(f.img22){const n=f.cells.length,rot=f.cells.filter(k=>k.broken).length;let fr;
  if(f.broken){if(f.t22==null)f.t22=clock;fr=Math.min(5,3+Math.floor((clock-f.t22)*8));}else fr=rot?Math.min(2,1+Math.floor(rot/n*2)):f.shake>0||f.force>0?1:0;
  const th=f.h+12,tw=Math.min(f.w+170,th/ar22('cerca_rompe',6));
  if(anim22('cerca_rompe',6,fr,x+f.w/2-tw/2,f.y+f.h+6-th,tw,th)){if(!f.broken)hudText(f.force>0&&f.force<3?'¡Más fuerza! '+f.force.toFixed(1)+'/3':'PODRIDA',x+f.w/2,f.y-14,f.force>0?14:12,f.force>0?'#ffe08a':'#c9e08a','center');return;}}if(f.art&&art11(f.hits&&f.hits.length?'caja_agrietada':f.art,x-4,f.y-4,f.w+8,f.h+8))return;
 if(f.sync){if(ok(TEX.crate))tile(TEX.crate,x,f.y,f.w,f.h,f.w,f.w*.9);else{ctx.fillStyle='#8a6038';ctx.fillRect(x,f.y,f.w,f.h);}
  ctx.fillStyle='#5b6670';for(let yy=f.y+12;yy<f.y+f.h-8;yy+=58){ctx.fillRect(x-2,yy,f.w+4,8);ctx.lineWidth=1.5;ctx.strokeStyle=OUT;ctx.strokeRect(x-2,yy,f.w+4,8);for(const nx of[x+6,x+f.w-6])ell(nx,yy+4,2,2,0,'#c0c6cc',0);}
  if(f.hitT>0){ctx.globalAlpha=f.hitT/.45*.5;ctx.fillStyle='#fff3a0';ctx.fillRect(x,f.y,f.w,f.h);ctx.globalAlpha=1;}
  ctx.lineWidth=2.5;ctx.strokeStyle=OUT;ctx.strokeRect(x,f.y,f.w,f.h);
  hudText(f.hitT>0?'¡Otro golpe, ya!':N===1?'¡Golpéala!':'¡'+f.sync+' a la vez!',x+f.w/2,f.y-14,f.hitT>0?15:13,f.hitT>0?'#ffe08a':'#ffcf3f','center');return;}
 let top=null;
 for(const k of f.cells){if(k.broken)continue;const kx=k.x+jx;if(top===null||k.y<top)top=k.y;
  if(f.fence){rr(kx+1,k.y,k.w-2,k.h+1,2);ctx.fillStyle='#6a5232';ctx.fill();ctx.lineWidth=2;ctx.strokeStyle=OUT;ctx.stroke();}
  else{if(ok(TEX.crate))tile(TEX.crate,kx,k.y,k.w,k.h,f.w,f.w*.5);else{ctx.fillStyle='#8a6038';ctx.fillRect(kx,k.y,k.w,k.h);}ctx.fillStyle='rgba(50,60,20,.45)';ctx.fillRect(kx,k.y,k.w,k.h);ctx.lineWidth=1;ctx.strokeStyle='rgba(15,8,3,.7)';ctx.strokeRect(kx,k.y,k.w,k.h);}
  if(((k.x*7+k.y*3)|0)%5===0){ctx.strokeStyle='#1b1008';ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(kx+3,k.y+6);ctx.lineTo(kx+k.w*.55,k.y+k.h*.5);ctx.lineTo(kx+k.w*.3,k.y+k.h-4);ctx.stroke();}}
 if(top!==null)hudText(f.force>0&&f.force<3?'¡Más fuerza! '+f.force.toFixed(1)+'/3':'PODRIDA',x+f.w/2,top-12,f.force>0?14:12,f.force>0?'#ffe08a':'#c9e08a','center');}
function drawPeg(p){const d=p.dir||1,tipX=d>0?p.x+p.w:p.x,bx=d>0?p.x:p.x+p.w;
 poly([[tipX,p.y+4],[tipX-d*20,p.y],[tipX-d*20,p.y+8]],'#c0c6cc',1.8);rr(Math.min(bx,bx+d*18),p.y+1,18,6,2);ctx.fillStyle='#2a2a2a';ctx.fill();ell(bx-d*3,p.y+4,4,4,0,null,2);}
function drawCorn(o,t){const b=Math.sin(t*3+o.x)*3;ctx.save();ctx.translate(o.x,o.y+b);ctx.globalAlpha=.35;ell(0,0,20,20,0,'#ffe9a0',0);ctx.globalAlpha=1;
 poly([[-3,8],[-12,-2],[-4,-4]],'#5fa03a',1.8);ell(0,0,6.5,11,.3,'#ffd23f',2);ctx.fillStyle='#e0a81e';for(let i=-1;i<=1;i++)for(let j=-2;j<=2;j++)ctx.fillRect(i*3-1+j*.9,j*3.6-1,1.8,1.8);ctx.restore();}
function drawProj(p){ctx.save();ctx.translate(p.x,p.y);
 if(p.kind==='kunai'){ctx.rotate(Math.atan2(p.vy,p.vx));poly([[12,0],[0,-4],[0,4]],'#c0c6cc',1.8);rr(-12,-2.5,12,5,2);ctx.fillStyle='#2a2a2a';ctx.fill();ell(-14,0,3.5,3.5,0,null,1.8);}
 else if(p.kind==='milk'){ell(0,0,5,4,0,'#fbf8f0',1.2);}
 else{ctx.rotate(p.rot);
  if(p.kind==='rotten'){ell(0,0,6,7.5,0,'#dfe3b8',2);ctx.fillStyle='#7a9a2a';ctx.fillRect(-2,-3,3,3);ctx.fillRect(1,2,2,2);}
  else if(p.kind==='grenade'){ell(0,0,6.5,8,0,'#5a7a2a',2.2);rr(-3,-12,6,4,1);ctx.fillStyle='#9a9a9a';ctx.fill();}
  else if(p.kind==='spoon'){strokeLine([[-16,0],[4,0]],'#a8834e',3);ell(10,0,8,6,0,'#c99a5e',2);}
  else if(p.kind==='rodillo'){rr(-14,-5,28,10,4);ctx.fillStyle='#d9b07a';ctx.fill();ctx.lineWidth=2;ctx.strokeStyle=OUT;ctx.stroke();strokeLine([[-20,0],[-14,0]],'#8a5a2e',3.5);strokeLine([[14,0],[20,0]],'#8a5a2e',3.5);}
  else{ctx.beginPath();ctx.arc(0,0,9,.4,Math.PI*2-.4);ctx.strokeStyle=OUT;ctx.lineWidth=7;ctx.stroke();ctx.strokeStyle='#9aa2ab';ctx.lineWidth=4;ctx.stroke();}}
 ctx.restore();}
function drawRain(){ctx.save();ctx.strokeStyle='rgba(190,210,235,.35)';ctx.lineWidth=1.5;ctx.beginPath();
 for(let i=0;i<110;i++){const x=((i*97.3+clock*60-cam.x*.3)%(W+60)+W+60)%(W+60)-30,y=((i*61.7+clock*900)%(H+40)+H+40)%(H+40)-20;ctx.moveTo(x,y);ctx.lineTo(x-5,y+16);}
 ctx.stroke();ctx.fillStyle='rgba(30,45,70,.16)';ctx.fillRect(0,0,W,H);ctx.restore();}
/* ---------- HUD ---------- */
function hudText(s,x,y,size,col,align){ctx.font=`400 ${size}px "Lilita One",system-ui,sans-serif`;ctx.textAlign=align||'left';ctx.textBaseline='middle';ctx.lineWidth=5;ctx.strokeStyle=OUT;ctx.lineJoin='round';ctx.strokeText(s,x,y);ctx.fillStyle=col||'#fff';ctx.fillText(s,x,y);}
function fmtTime(s){const m=Math.floor(s/60),r=Math.floor(s%60);return m+':'+String(r).padStart(2,'0');}
/* tecla o botón (con el estilo del mando) que usa cada jugador para una acción */
const padIdxOf=dev=>dev&&dev.startsWith('gp')?+dev.slice(2):0;
const usesPad=dev=>!!dev&&(dev.startsWith('gp')?!!RRPad.list()[padIdxOf(dev)]:((dev==='local'||dev==='kb1'||players.filter(p=>!p.dev.startsWith('net:')).length===1)&&RRPad.device==='pad'&&RRPad.count>0));
const freePadIdx=()=>{const used=new Set(players.map(p=>p.dev));return RRPad.list().map((g,i)=>i).filter(i=>!used.has('gp'+i));};
function keyFor(dev,act){const K=RRConfig.settings.keys,k=dev==='kb2'?K.kb2:K.kb1;return RRConfig.keyLabel((k[act]||[])[0]);}
/* dibuja "[botón] texto · [botón] texto" alineado a la derecha en xr */
function drawHints(xr,y,items,size){ctx.font=`400 ${size}px "Lilita One",system-ui,sans-serif`;const gap=8,parts=items.map(([g,txt])=>({g,txt,w:ctx.measureText(txt).width}));
 let tot=0;for(const q of parts){ctx.font=`800 ${size*.8}px Nunito,system-ui,sans-serif`;tot+=(q.g.pad!==undefined?RRPad.width(ctx,q.g.pad,RRPad.style(),size*1.25)+4:ctx.measureText(q.g.key).width+16)+q.w+gap*2;}let x=xr-tot+gap;
 for(const q of parts){if(q.g.pad!==undefined)x+=RRPad.draw(ctx,x,y,q.g.pad,RRPad.style(),size*1.25)+4;else{ctx.font=`800 ${size*.8}px Nunito,system-ui,sans-serif`;const kw=ctx.measureText(q.g.key).width+10;rr(x,y-size*.62,kw,size*1.24,4);ctx.fillStyle='#fff';ctx.fill();ctx.lineWidth=2;ctx.strokeStyle=OUT;ctx.stroke();ctx.fillStyle=OUT;ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(q.g.key,x+kw/2,y+1);x+=kw+6;}
  hudText(q.txt,x,y,size,'#fff','left');x+=q.w+gap*2;}}
function chaserStatus(){if(!P)return'';const s=P.state;return s==='intro'?'¡entrando!':s==='wait'?'acechando':s==='stun'?'aturdido':s==='windup'?'¡va a agarrar!':s==='crouch'?'¡va a saltar!':s==='leap'?'¡saltando!':s==='carry'?'¡se lleva a '+(P.carry?P.carry.def.name:'uno')+'!':'los persigue';}
function drawBloodBar(){const small=W<900,w=small?236:Math.min(380,W*.4),x=small?12+12:(W-w)/2,y=small?124:12;
 rr(x-12,y,w+24,58,12);ctx.fillStyle='rgba(240,214,160,.95)';ctx.fill();ctx.lineWidth=4;ctx.strokeStyle=OUT;ctx.stroke();
 const low=blood<50;hudText('SANGRE DEL GALLINERO',x,y+16,14,'#fff');hudText(Math.ceil(blood)+'%',x+w,y+16,19,low&&Math.sin(clock*10)>0?'#ff3b2b':'#ff8a70','right');
 rr(x,y+30,w,18,8);ctx.fillStyle='#3a1410';ctx.fill();const f=clamp(blood/BLOOD_MAX,0,1);
 if(f>0){rr(x,y+30,Math.max(10,w*f),18,8);const g=ctx.createLinearGradient(0,y+30,0,y+48);g.addColorStop(0,healFx>0?'#ff9a8a':'#ff6a55');g.addColorStop(1,'#b3150f');ctx.fillStyle=g;ctx.fill();}
 ctx.fillStyle='rgba(255,255,255,.85)';ctx.fillRect(x+w/2-1.5,y+27,3,24);
 rr(x,y+30,w,18,8);ctx.lineWidth=3;ctx.strokeStyle=OUT;ctx.stroke();}
function dangerLevel(){if(!P||P.state==='intro')return 0;return P.phys?clamp(1-Math.max(0,P.dist)/VANISH,.25,1):0;}
function nearLevel(){if(!P||P.phys||P.state==='intro')return 0;return clamp(1-(P.dist-APPEAR)/1900,0,1);}
/* medidor de pasos: dónde va el perseguidor respecto al ave más rezagada */
function drawChaserHud(t){if(!P)return;
 const small=W<900,w=small?236:Math.min(380,W*.4),x=small?24:(W-w)/2,y=small?190:78,MAXD=3000;
 const d=Math.max(0,P.dist),pasos=Math.round(d/PASO),near=d<APPEAR||P.phys,tr=P.trend;
 rr(x-12,y,w+24,64,12);ctx.fillStyle=near?'rgba(70,10,8,.92)':'rgba(240,214,160,.95)';ctx.fill();ctx.lineWidth=4;ctx.strokeStyle=near?'#ff3b2b':OUT;ctx.stroke();
 hudText(P.K.name.toUpperCase(),x,y+15,13,near?'#ffb3a3':'#fff');
 hudText(P.state==='intro'?'¡los vio!':P.phys?(P.state==='carry'?'¡se lleva a '+(P.carry?P.carry.def.name:'uno')+'!':P.state==='stun'?'aturdido':'¡LOS ALCANZÓ!'):pasos+' pasos',x+w,y+15,15,near?'#ff6b4a':'#ffe08a','right');
 const by=y+28,bh=14;rr(x,by,w,bh,7);ctx.fillStyle='#2a1a10';ctx.fill();
 const zr=w*(APPEAR/MAXD),zo=w*(VANISH/MAXD);ctx.fillStyle='rgba(232,50,43,.85)';ctx.fillRect(x+w-zr,by,zr,bh);ctx.fillStyle='rgba(242,183,5,.55)';ctx.fillRect(x+w-zo,by,zo-zr,bh);
 rr(x,by,w,bh,7);ctx.lineWidth=2.5;ctx.strokeStyle=OUT;ctx.stroke();
 // huellas entre el perseguidor y la bandada
 const mx=x+w-w*clamp(d/MAXD,0,1);ctx.fillStyle='rgba(255,240,210,.55)';for(let k=mx+10;k<x+w-12;k+=14)ell(k,by+bh/2+((k/14|0)%2?-2.5:2.5),2.4,1.6,0,'rgba(255,240,210,.6)',0);
 ell(x+w-2,by+bh/2,9,9,0,'#fffaf0',2.5);ell(x+w+1,by+bh/2-2,2,2,0,'#e8322b',0);
 const pulse=near?1+.15*Math.sin(t*12):1;ell(mx,by+bh/2,8*pulse,8*pulse,0,near?'#ff3b2b':'#c8402c',2.5);
 const arrow=Math.abs(tr)<12?'= mantienen la distancia':tr>0?'▲ le ganan distancia':'▼ se acerca';
 ctx.font='800 12.5px Nunito,system-ui,sans-serif';ctx.textAlign='left';ctx.textBaseline='middle';ctx.fillStyle=Math.abs(tr)<12?(near?'#ffd0c4':'#5a3418'):tr>0?'#2f9a3a':'#e8322b';
 if(P.state!=='intro')ctx.fillText(arrow,x,y+54);
 ctx.textAlign='right';ctx.fillStyle=near?'#ffd0c4':'#5a3418';ctx.fillText((d/100).toFixed(1)+' m',x+w,y+54);
 if(P.phys){const z=cam.z,r=cv.getBoundingClientRect(),sx=(P.x-cam.x)*z+W/2,sy=(P.y-P.h/2-cam.y)*z+H/2;
  if(sx<-10||sx>W+10||sy<-10||sy>H+10){const ex=clamp(sx,46,W-46),ey=clamp(sy,160,H-120),a=Math.atan2(sy-ey,sx-ex);
   ctx.save();ctx.translate(ex,ey);ctx.rotate(a);poly([[22,0],[0,-13],[0,13]],'#ff5a3c',3);ctx.restore();hudText(P.K.short,ex-Math.cos(a)*30,ey-Math.sin(a)*30-6,14,'#ffd0c4','center');}}}
/* alerta roja: viñeta y marco que laten con el corazón */
function drawAlert(t){const dg=dangerLevel();if(dg<=0)return;const beat=Math.pow(Math.max(0,Math.sin(t*Math.PI*(95+85*dg)/60)),6);
 const a=.18+.32*dg+.18*beat;const v=ctx.createRadialGradient(W/2,H/2,Math.min(W,H)*(.42-.12*dg),W/2,H/2,Math.max(W,H)*.72);
 v.addColorStop(0,'rgba(255,0,0,0)');v.addColorStop(1,'rgba(220,0,0,'+a.toFixed(3)+')');ctx.fillStyle=v;ctx.fillRect(0,0,W,H);
 ctx.lineWidth=8+10*beat;ctx.strokeStyle='rgba(255,40,30,'+(.35+.45*beat)+')';ctx.strokeRect(0,0,W,H);
 if(Math.sin(t*8)>-.3)hudText('⚠ ALERTA ROJA ⚠',W/2,(W<900?262:156),20,'#ff3b2b','center');}
function drawBanner(){if(titleCard){const k=titleCard.t,a=clamp(Math.min(k/.3,(titleCard.dur-k)/.5),0,1);ctx.globalAlpha=a;
  hudText(titleCard.title,W/2,H*.3,Math.min(52,W/14),'#fff','center');hudText(titleCard.sub,W/2,H*.3+44,Math.min(20,W/40),'#ffe08a','center');ctx.globalAlpha=1;}
 if(banner){const k=banner.t,a=clamp(Math.min(k/.25,(banner.dur-k)/.4),0,1);ctx.globalAlpha=a;
  hudText(banner.title,W/2,H*.3,Math.min(46,W/16),'#ffcf3f','center');if(banner.sub)hudText(banner.sub,W/2,H*.3+42,Math.min(20,W/40),'#fff','center');ctx.globalAlpha=1;}
 if(calf&&calf.state==='warn'){const b=Math.sin(clock*16)>0;poly([[W-14,H/2],[W-40,H/2-18],[W-40,H/2+18]],b?'#ff5a3c':'#ffcf3f',3);hudText('¡MUUU!',W-48,H/2-30,20,'#ffcf3f','right');}}
function drawHUD(){
 const curH=Math.max(0,...chickens.filter(c=>!c.dead).map(c=>-(c.y+R)/100));
 rr(12,12,236,104,12);ctx.fillStyle='rgba(240,214,160,.95)';ctx.fill();ctx.lineWidth=4;ctx.strokeStyle=OUT;ctx.stroke();
 hudText('Altura '+curH.toFixed(1)+' m',26,34,20,'#ffcf3f');hudText('Récord '+best.toFixed(1)+' m · Nido '+cpIndex+'/'+(L.cps.length-1),26,60,15,'#fff');hudText(L.name,W-16,50,15,'#ffe08a','right');hudText('Caídas '+deaths+' · '+fmtTime(playTime),26,84,15,'#fff');
 if(practice)hudText('MODO PRÁCTICA',26,106,12,'#9cff8a');
 if(netRole()&&RRVoice.on){const vs=RRVoice.state();hudText(vs.live?(vs.mic?'🎙 Voz: micrófono abierto':'🔇 Voz: micrófono silenciado'):'🎧 Voz: solo escuchas',26,134,13,vs.live&&vs.mic?'#9cff8a':'#ffd0c4');if(talkNames.length)hudText('🗣 '+talkNames.slice(0,3).join(', '),26,152,13,'#fff');}
 {const M=RRConfig.settings.pad.map,S=RRConfig.settings.keys.sys,pad=RRPad.device==='pad'&&RRPad.list().length;
  if(!TOUCH_UI||pad)drawHints(W-16,26,[[pad?{pad:M.pause[0]??9}:{key:RRConfig.keyLabel(S.pause[0])},'pausa']],15);}
 drawBloodBar();drawChaserHud(clock);drawAlert(clock);if(tutorial)drawTutorial();
 const gap=8,cw=Math.min(162,(W-24-gap*(N-1))/N),ch=104,tot=N*cw+gap*(N-1),x0=(W-tot)/2,y0=H-ch-12;
 chickens.forEach((c,i)=>{const x=x0+i*(cw+gap),pl=players.find(p=>p.sel===i),ctrlP=pl||players[0];
  rr(x,y0,cw,ch,10);ctx.fillStyle=c.dead?'rgba(80,40,30,.9)':c.caught?'rgba(255,205,190,.95)':'rgba(255,246,226,.94)';ctx.fill();ctx.lineWidth=pl?5:3;ctx.strokeStyle=pl?pl.color:OUT;ctx.stroke();
  const im=c.def.frames.idle.img;if(ok(im)){const k=38/Math.max(im.width,im.height);ctx.drawImage(im,x+21-im.width*k/2,y0+42-im.height*k,im.width*k,im.height*k);}
  hudText((i+1)+' '+c.def.name,x+40,y0+16,cw<120||c.def.name.length>9?12:15,'#fff');
  const lab=c.dead?'frito':c.caught?'¡ATRAPADO!':c.st==='gassed'?'¡gaseado!':c.st==='push'?(c.pulling?'jalando':'empujando'):c.st==='pull'?(c.pulling?'jalando':'agarrando'):c.st==='climb'?'trepando':c.anchored?(c.pullHeld?'jalando':'anclado'):c.st==='hang'?'colgando':c.st==='air'?'en el aire':'listo';
  ctx.font='800 12px Nunito,system-ui,sans-serif';ctx.fillStyle=c.caught?'#b3150f':'#3b2010';ctx.textAlign='left';ctx.fillText(lab+(pl?' · '+pl.label:''),x+40,y0+36);
  const bw=cw-16;rr(x+8,y0+48,bw,7,3);ctx.fillStyle='#d9c9a6';ctx.fill();rr(x+8,y0+48,bw*clamp(c.stamina/c.stMax,0,1),7,3);ctx.fillStyle='#4fc1e8';ctx.fill();
  if(c.anchored){rr(x+8,y0+58,bw,6,3);ctx.fillStyle='#d9c9a6';ctx.fill();const f=c.strain>0?clamp(c.strain/1.3,0,1):c.load/(c.def.maxHang+1);rr(x+8,y0+58,bw*Math.max(.04,f),6,3);ctx.fillStyle=c.strain>0?'#e8322b':'#f2b705';ctx.fill();}
  const A=AB[c.def.ab],dv=ctrlP?ctrlP.dev:'kb1',pd=usesPad(dv),key=pd||TOUCH_UI||dv==='remote'||dv==='none'||dv.startsWith('net:')?'':keyFor(dv,'ab'),ready=A.ch?c.charges>0:c.abCd<=0;
  const info=A.ch?'×'+c.charges:ready?'listo':c.abCd.toFixed(1)+' s';
  let tx=x+8;if(pd)tx+=RRPad.draw(ctx,tx,y0+76,RRConfig.settings.pad.map.ab[0]??3,RRPad.style(padIdxOf(dv)),15)+4;
  ctx.font='800 11.5px Nunito,system-ui,sans-serif';ctx.fillStyle=ready?'#1f6a2a':'#8a6a4a';ctx.textAlign='left';ctx.fillText((key?key+' ':'')+abName(c.def)+' · '+info,tx,y0+76,cw-14-(tx-x-8));
  if(!A.ch&&!ready){rr(x+8,y0+81,bw,3,1.5);ctx.fillStyle='#d9c9a6';ctx.fill();rr(x+8,y0+81,bw*(1-clamp(c.abCd/A.cd,0,1)),3,1.5);ctx.fillStyle='#f2b705';ctx.fill();}
  {const B2=ab2Of(c.def),ok2=c.ab2Cd<=0,key2=pd||TOUCH_UI||dv==='remote'||dv==='none'||dv.startsWith('net:')?'':keyFor(dv,'ab2');let tx2=x+8;
   if(pd)tx2+=RRPad.draw(ctx,tx2,y0+94,(RRConfig.settings.pad.map.ab2||[7])[0]??7,RRPad.style(padIdxOf(dv)),15)+4;
   ctx.font='800 11.5px Nunito,system-ui,sans-serif';ctx.fillStyle=ok2?'#5a2a8a':'#8a6a4a';ctx.textAlign='left';ctx.fillText((key2?key2+' ':'')+B2.n+' · '+(ok2?'listo':c.ab2Cd.toFixed(1)+' s'),tx2,y0+94,cw-14-(tx2-x-8));
   if(!ok2){rr(x+8,y0+98,bw,3,1.5);ctx.fillStyle='#d9c9a6';ctx.fill();rr(x+8,y0+98,bw*(1-clamp(c.ab2Cd/B2.cd,0,1)),3,1.5);ctx.fillStyle='#b78cff';ctx.fill();}}
  if(c.shield>0)hudText('🥚',x+cw-14,y0+16,12,'#fff','center');
 });
 drawBanner();
}

/* ---------- render ---------- */
const inGame=()=>state==='play'||state==='pause'||state==='win'||state==='caught';
// piezas sueltas del nivel (móviles, frágiles, puertas, nidos, meta, escaleras, maíz, pacas, cajas, animales) de la pasada CAPA
function drawPiezas(t,y0,y1){
 for(const m of movers)if(!m.art11&&enCapa(m))drawPlat({x:m.x,y:m.y,w:m.w,h:m.h,t:'mover',ref:m,art:m.art});
 for(const f of fragile)if((!f.broken||f.img22)&&enCapa(f))drawFragile(f,t); // la del 2.2 sigue: se ve romperse y quedan los postes
 for(const g of gates)if(enCapa(g))drawGate(g,t);
 L.cps.forEach((cp,k)=>{if(cp.y>y0&&cp.y<y1+40&&enCapa(cp))drawNest(cp,k,t);});if(enCapa(L.goal)){if(L.goal.door)drawDoor(t);else drawGoal(t);}
 for(const l of L.ladders)if(enCapa(l))drawLadder(l);
 for(const o of corn)if(!o.got&&enCapa(o))drawCorn(o,t);
 for(const b of bales)if(enCapa(b))drawBale(b);
 for(const g of boxes)if(enCapa(g))drawBox(g,t);
 for(const f of fauna)if(enCapa(f))drawFauna(f,t);}
// pasada de una capa: las piezas sueltas y las de los subniveles con arte propio (1.1 / 1.2) que pidieron esa capa
function drawCapa(c,t,x0,x1,y0,y1){CAPA=c;try{
 if(state==='edit'||inGame())for(const s of L.signs)if(enCapa(s)&&s.y>y0-80&&s.y<y1+80){const a=state==='edit'?1:signAlpha(s);if(a>0){ctx.save();ctx.globalAlpha=a;drawSign(s);ctx.restore();}}
 drawPiezas(t,y0,y1);extLayer(c,t);
 if(L.g11){g11Back(x0,x1,y0,y1,t);g11Front(t);}if(L.g12){g12Back(x0,x1,t);g12Front(t);}if(L.g13){g13Back(x0,x1,t);g13Front(t);}if(L.g14){g14Back(x0,x1,t);g14Front(t);}if(L.g15){g15Back(x0,x1,t);g15Front(t);}}finally{CAPA='';}}
function draw(t){
 ctx.setTransform(DPR,0,0,DPR,0,0);drawBackdrop();
 const sk=RRConfig.settings.video.shake?shake:0,z=cam.z,sx=(Math.random()-.5)*sk,sy=(Math.random()-.5)*sk;
 ctx.setTransform(DPR*z,0,0,DPR*z,DPR*(W/2-cam.x*z+sx),DPR*(H/2-cam.y*z+sy));
 const x0=cam.x-W/2/z-50,x1=cam.x+W/2/z+50,y0=cam.y-H/2/z-50,y1=cam.y+H/2/z+50;
 const platVis=p=>p.x<x1+80&&p.x+p.w>x0-80&&p.y<y1&&p.y+p.h>y0;
 // pasada «fondo»: justo encima de la pared y las capas de fondo, debajo de todas las demás piezas (también las de atrás)
 const fondoPass=()=>{for(const p of L.plats)if(p.capa==='fondo'&&platVis(p))drawPlat(p);drawCapa('fondo',t,x0,x1,y0,y1);};
 FONDO_PASS=L.g11?fondoPass:null;
 try{if(escena12()||escena13())g12Sky(x0,x1,t);if(L.g11)g11Back(x0,x1,y0,y1,t);}finally{FONDO_PASS=null;}if(L.g12)g12Back(x0,x1,t);if(L.g13)g13Back(x0,x1,t);if(L.g14)g14Back(x0,x1,t);if(L.g15)g15Back(x0,x1,t);
 if(state==='edit')for(const s of L.signs)if(enCapa(s)&&s.y>y0-80&&s.y<y1+80)drawSign(s);
 if(inGame())for(const s of L.signs){if(!enCapa(s)||s.y<y0-80||s.y>y1+80)continue;const a=signAlpha(s);if(a<=0)continue;ctx.save();ctx.globalAlpha=a;drawSign(s);ctx.restore();}
 if(!L.g11)fondoPass(); // capas: fondo → normal → (frente, tras las aves)
 for(const p of L.plats)if(!p.capa&&platVis(p))drawPlat(p);
 drawPiezas(t,y0,y1);extLayer('',t);
 for(const p of pegs)drawPeg(p);
 if(L.g11){g11Front(t);if(L.g12)g12Front(t);if(L.g13)g13Front(t);if(L.g14)g14Front(t);if(L.g15)g15Front(t);g11Glow();for(const p of L.plats)if(p.capa==='sobre'&&platVis(p))drawPlat(p);g11Layer('sobre',t);}
 drawCapa('sobre',t,x0,x1,y0,y1);
 if(calf&&calf.state==='run')drawCalf(t);
 if(inGame())drawChaser(t);
 for(const s of segs)drawRope(s);
 if(inGame())for(const c of chickens)if(!c.dead&&c.exitA===undefined&&!(entry12&&c.entryY!==undefined))drawShadow(c);
 for(const c of chickens)if(!c.dead){if(c.entryY!==undefined){ctx.save();ctx.beginPath();if(c.entryX!==undefined)ctx.rect(c.entryX,-1e4,1e5,2e4);else ctx.rect(c.x-200,c.entryY,400,1e4);ctx.clip();drawChicken(c);ctx.restore();continue;}
  if(c.exitA===undefined){if(c.hideT>0){ctx.save();ctx.globalAlpha=.4;drawChicken(c);ctx.restore();}else drawChicken(c);continue;}if(c.exitA<=0)continue;
  ctx.save();ctx.globalAlpha=c.exitA;ctx.beginPath();if(g11&&g11.exitSeq&&g11.exitSeq.sube)ctx.rect(c.x-200,L.goal.y-175,400,1e4);else ctx.rect(c.x-200,-1e4,400,1e4+L.goal.y+2);ctx.clip();drawChicken(c);ctx.restore();}
 for(const p of L.plats)if(p.capa==='frente'&&platVis(p))drawPlat(p); // primer plano: tapa a las aves (postes, vigas delanteras…)
 if(L.g11)g11Layer('frente',t);
 drawCapa('frente',t,x0,x1,y0,y1);
 if(inGame())for(const c of chickens)drawEmote(c,t);
 for(const c of chickens)if(c.caught&&!c.dead){const bx=c.x-30,by=c.y-58;rr(bx,by,60,9,4);ctx.fillStyle='#3a1410';ctx.fill();rr(bx,by,60*clamp(c.esc,0,1),9,4);ctx.fillStyle='#9cff8a';ctx.fill();rr(bx,by,60,9,4);ctx.lineWidth=2;ctx.strokeStyle=OUT;ctx.stroke();hudText('¡Machaca SALTAR!',c.x,by-12,13,'#ffe08a','center');}
 for(const p of projs)drawProj(p);
 if(tutorial)drawTutWorld(t);
 for(const f of deathFx)drawDeath(f);
 for(const p of parts){ctx.globalAlpha=(1-p.life/p.max)*(p.gas?.8:1);if(p.feather){ctx.save();ctx.translate(p.x+Math.sin(p.life*6)*5,p.y);ctx.rotate(Math.sin(p.life*5));ell(0,0,6,2.5,0,p.col,1.5);ctx.restore();}else{const pr=Math.max(0,p.r*(1+p.life*2));ell(p.x,p.y,pr,pr*.8,0,p.col,0);}}ctx.globalAlpha=1;
 if(inGame()){
  chickens.forEach((c,i)=>{if(c.dead||c.exitA!==undefined||c.entryY!==undefined)return;const pl=players.find(p=>p.sel===i),yy=c.y+R-c.def.frames.idle.h-2;
   if(pl){const b=Math.sin(t*6)*3;poly([[c.x-9,yy-14+b],[c.x+9,yy-14+b],[c.x,yy-2+b]],pl.color,3);hudText(pl.label,c.x,yy-26+b,17,pl.color,'center');}
   else hudText(String(i+1),c.x,yy-6,14,'#fff','center');});}
 for(const p of pops){ctx.globalAlpha=clamp(1.4-p.t,0,1);hudText(p.text,p.x,p.y,20,p.color,'center');}ctx.globalAlpha=1;
 if(inGame())drawLighting(t);
 if(L.g11){ctx.setTransform(DPR*z,0,0,DPR*z,DPR*(W/2-cam.x*z+sx),DPR*(H/2-cam.y*z+sy));for(const p of L.plats)if(p.capa==='tope'&&platVis(p))drawPlat(p);g11Layer('tope',t);}
 if(inGame()||state==='edit'){ctx.setTransform(DPR*z,0,0,DPR*z,DPR*(W/2-cam.x*z+sx),DPR*(H/2-cam.y*z+sy));drawCapa('tope',t,x0,x1,y0,y1);}
 if(state==='edit'&&ED)ED.drawWorld(t,x0,x1,y0,y1); // contornos y asas del editor, en coordenadas del mundo
 ctx.setTransform(DPR,0,0,DPR,0,0);
if(tour&&state==='play')drawTour(t);
 if(inGame()&&!tour){if(L.rain)drawRain();if(hurtFx>0){const v=ctx.createRadialGradient(W/2,H/2,Math.min(W,H)*.3,W/2,H/2,Math.max(W,H)*.7);v.addColorStop(0,'rgba(200,0,0,0)');v.addColorStop(1,'rgba(200,0,0,'+(Math.min(.38,hurtFx*.45))+')');ctx.fillStyle=v;ctx.fillRect(0,0,W,H);}drawHUD();}
}

/* ---------- bucle ---------- */
let last=performance.now(),acc=0,clock=0,loadT=0,loadDur=2.6,loadCb=null,netSnapT=0,netInT=0,meIdx=0,bindCap=null,capPrev=[];
const netRole=()=>RRNet.role;
// cuadros por segundo: dibujar más de 60 (pantallas de 120-180 Hz) o 60 en un celular solo gasta batería y calienta.
// auto = 60 en computadora, 30 en celular; en menús y pausa, 30. La física sigue a 240 Hz fija, no cambia con esto.
const fpsCap=()=>{const f=(RRConfig.settings.video||{}).fps||'auto';const c=f==='max'?0:f==='auto'?(window.RR_MOBILE?30:60):+f||60;return state==='play'||state==='edit'?c:Math.min(c||30,30);};
let lastDraw=0;
function frame(now){requestAnimationFrame(frame);const cap=fpsCap();if(cap&&now-lastDraw<1000/cap-2)return;lastDraw=now;const dt=clamp((now-last)/1000,0,.05);last=now;clock+=dt; // nunca negativo: si no, el tiempo de las partículas retrocede
 if(netRole())netSweep(dt);
 if(titleCard&&state==='play'){titleCard.t+=dt;if(titleCard.t>titleCard.dur)titleCard=null;}
 if(state==='play'){
  if(entry12)entry12Frame(dt);
  else if(tour)tourFrame(dt);
  else if(netRole()==='client')clientFrame(dt);
  else{readInputs();acc+=dt;let n=0;while(acc>=DT&&n<14){step(DT);if(tutorial)tutSeen();for(const c of chickens){c.ctrl.jp=false;c.ctrl.ap=false;c.ctrl.ab=false;c.ctrl.ab2=false;c.ctrl.pu=false;c.ctrl.hit=false;}acc-=DT;n++;}if(n===14)acc=0;post(dt);
   if(netRole()==='host'&&state==='play'){netSnapT-=dt;if(netSnapT<=0){netSnapT=RRNet.congested()?1/12:1/30;RRNet.broadcast(snapshot());}}}}
 else if(state==='win'&&advT>0){if(banner){banner.t+=dt;if(banner.t>banner.dur)banner=null;}
  if(netRole()!=='client'){advT-=dt;if(advT<=0&&chickens.length)advanceLevel();}}
 else if(state==='loading'){loadT+=dt;const k=loadT>loadDur+25?1:Math.min(1,loadT/loadDur,loadReady());document.getElementById('loadBar').style.width=(k*100).toFixed(1)+'%';if(k>=1&&loadCb){const f=loadCb;loadCb=null;f();}}
 else if(state==='edit'){if(ED)ED.frame(dt);}
 else if(state==='menu'||state==='press')menuDemo(dt);
 if(bindCap&&bindCap.kind==='pad'&&now-bindCap.t>8000){bindCap=null;$('optNote').textContent='Tiempo agotado: no se cambió nada.';renderOptions();}
 if(!ov.classList.contains('hide')){menuPads();if(curPanel==='options'&&optTab==='pad')updatePadTester();}
 if(state!=='play')RRAudio.tick(dt,0,0);
 if(netRole()&&RRVoice.on)updateTalking(dt);
 updateCamera(dt);try{if(!(curPanel==='title'&&window.RRMenuFondo&&!ov.classList.contains('hide')))draw(clock);}catch(e){resetCtx();if(!frame.errN||frame.errN<5){frame.errN=(frame.errN||0)+1;console.error(e);}}}
// deja el lienzo limpio tras un error a mitad de dibujo (save sin restore, transparencia, mezcla o filtro pegados)
function resetCtx(){if(ctx.reset)ctx.reset();else{for(let i=0;i<64;i++)ctx.restore();ctx.setTransform(1,0,0,1,0,0);ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';ctx.filter='none';}}
function menuDemo(dt){
 const poses=['idle','run','air','anchor','hang','idle'],k=Math.floor(clock/1.6);
 if(chickens.length!==6||players.length){N=6;boxes=[];bales=[];P=null;calf=null;projs.length=0;pegs.length=0;gates=[];fragile=[];movers=[];milk=null;corn=[];chickens=[2,1,16,19,20,21].map((d,i)=>{ensureDef(DEFS[d]);return makeChicken(i,d);});segs=[];for(let i=0;i<5;i++)segs.push({a:i,b:i+1,max:MAXL,base:MAXL,rest:REST});players=[];meIdx=0;}
 chickens.forEach((c,i)=>{c.anim+=dt;c.st=poses[(i+k)%6];c.face=1;c.x=420+i*70;c.y=-R-(c.st==='air'?40:c.st==='hang'?60:0);});
}
/* mandos en los menús: cualquier botón en la pantalla de inicio, Start para sumarse en el juego local, reasignar botones */
let menuPadPrev={};
function menuPads(){const list=(navigator.getGamepads?[...navigator.getGamepads()]:[]).filter(Boolean);
 list.forEach((gp,k)=>{const pv=menuPadPrev[gp.index]||[],edge=i=>gp.buttons[i]&&gp.buttons[i].pressed&&!pv[i];
  if(curPanel==='intro'&&introWaiting&&[0,1,9].some(edge))introGesture();
  else if((curPanel==='studio'||curPanel==='intro')&&[0,1,9].some(edge))bootSkip();
  else if(curPanel==='press'&&gp.buttons.some((b,i)=>edge(i)))pressStart();
  else if(bindCap&&bindCap.kind==='pad'){if(bindCap.armed){const i=gp.buttons.findIndex((b,j)=>edge(j));if(i>=0)assignBind(i);}}
  else if(curPanel==='lobby'&&edge(9)&&performance.now()-shownAt>300){const dev='gp'+k;const j=lobbyJoin(dev);if(j>0){
    RRPad.toast(`<span class="ic" aria-hidden="true">🐔</span><b>Mando ${k+1} se une como J${j+1}</b><span>Con ${RRPad.html(6,RRPad.style(k))} ${RRPad.html(7,RRPad.style(k))} cambia su ave.</span>`,'',2600);}}
  menuPadPrev[gp.index]=gp.buttons.map(b=>b.pressed);});if(bindCap)bindCap.armed=true;}

/* ---------- pantallas ---------- */
const ov=document.getElementById('ov'),$=id=>document.getElementById(id);
/* pantalla táctil (teléfono o tableta): se muestran los controles en pantalla */
/* Muchas tabletas Android (Lenovo, Samsung…) abren Chrome en «modo escritorio» y no se anuncian como móvil: además de
   detectarlo al cargar, el primer toque real en la pantalla activa los controles táctiles (y se recuerda para la próxima
   vez). En Opciones → Controles táctiles se pueden forzar a «Siempre» o «Nunca». */
let TOUCH_UI=false,touchReady=false,touchSeen=(()=>{try{return localStorage.getItem('rr_touch')==='1';}catch(e){return false;}})();
function applyTouchMode(){const m=RRConfig.settings.hud.touch,was=TOUCH_UI;
 TOUCH_UI=m==='on'?true:m==='off'?false:!!(window.RR_MOBILE||touchSeen);document.documentElement.classList.toggle('touchui',TOUCH_UI);
 if(was!==TOUCH_UI&&touchReady)try{refreshPadUi();}catch(e){}}
applyTouchMode();
function onRealTouch(e){if(e.pointerType&&e.pointerType!=='touch')return;if(tour&&state==='play'&&tour.t>.6)tour.skip=true;
 if(RRPad.device==='pad')RRPad.setDevice('kb'); // tocar la pantalla vuelve a mostrar los botones táctiles
 if(touchSeen)return;touchSeen=true;try{localStorage.setItem('rr_touch','1');}catch(err){}applyTouchMode();}
addEventListener('pointerdown',onRealTouch,true);addEventListener('touchstart',onRealTouch,{capture:true,passive:true});
const PANELS={studio:'press',intro:'press',press:'press',shop:'menu',title:'menu',account:'menu',lobby:'menu',online:'menu',room:'menu',pickLevel:'menu',pickChaser:'menu',confirm:'menu',reconnect:'menu',joining:'menu',options:'menu',loading:'loading',pause:'pause',win:'win',caught:'caught'};
const panels={};for(const k in PANELS)panels[k]=$(k);
let curPanel='press',optReturn='title';
let shownAt=0;
function show(name,keepState){if(tutorial&&!keepState&&(name==='title'||name==='lobby'||name==='room'||name==='online'))endTutorial(false);document.documentElement.classList.remove('playing');if(fOpen&&name!=='title'&&name!=='room')closeFriends(true);curPanel=name;if(name==='press')RRAudio.titleDrop();shownAt=performance.now();RRNav.reset();if(!keepState)state=PANELS[name];for(const k in panels)panels[k].classList.toggle('hide',k!==name);ov.classList.remove('hide');ov.scrollTop=0;renderPrompts();if(name==='pause')renderVoice();
 // fondo animado del menú principal: una escena al azar cada vez que se entra (ver js/menu-fondo.js)
 if(window.RRMenuFondo){if(name==='title')RRMenuFondo.mostrar();else RRMenuFondo.ocultar();}
 if(name==='title'||name==='account'||name==='shop'||(name==='options'&&optReturn==='title'))RRAudio.play('menu');
 else if(name==='lobby'||name==='online'||name==='room')RRAudio.play('escenario1');
 if(PANELS[name]!=='press'&&name!=='loading')setTimeout(()=>{if(curPanel===name&&(!document.activeElement||!panels[name].contains(document.activeElement)))RRNav.first();},30);}
function hideOv(){if(window.RRMenuFondo)RRMenuFondo.ocultar();document.documentElement.classList.add('playing');ov.classList.add('hide');$('prompts').classList.remove('on');if(document.activeElement)document.activeElement.blur();last=performance.now();}
RRNav.init({root:()=>fOpen?$('friendsPop'):panels[curPanel],active:()=>!ov.classList.contains('hide')&&PANELS[curPanel]!=='press'&&curPanel!=='loading'&&!bindCap,back:k=>{if(fOpen){closeFriends();return;}goBack(k);},
 tab:(d,k)=>{if(curPanel==='options')switchTab(d);else if(curPanel==='lobby')switchHubTab(d);else if(curPanel==='room'||curPanel==='online')cycleHubTab(curPanel,d);},
 btn:(i,k)=>{if(i===9&&curPanel==='pause'){resume();return true;}
  if((curPanel==='lobby'||curPanel==='room')&&i===3){pressRun();return true;} // Y / △ / X (Switch): ¡a correr!
  if(curPanel==='room'&&(i===6||i===7)){roomCycle(i===6?-1:1);return true;} // LT / RT: cambia tu ave en la sala
  if(curPanel==='lobby'){if(i===2)padCycle(k,0);else if(i===6||i===7)padCycle(k,i===6?-1:1);return i===9||i===2||i===6||i===7;}return false;}});
/* empezar o marcar «listo»: botón Y/△ del mando o la tecla R */
function pressRun(){if(curPanel==='lobby'){if(!$('btnPlay').disabled)$('btnPlay').click();}else if(curPanel==='room'){const b=netRole()==='host'?$('roomStart'):$('roomReady');if(!b.disabled&&!b.classList.contains('hide'))b.click();}}
addEventListener('keydown',e=>{if(e.repeat||(curPanel!=='lobby'&&curPanel!=='room'))return;const a=document.activeElement;if(a&&(a.tagName==='INPUT'&&a.type==='text'||a.tagName==='SELECT'))return;
 if((RRConfig.settings.keys.sys.ready||[]).includes(e.code)){e.preventDefault();pressRun();}
 else if(curPanel==='lobby'&&['KeyQ','KeyE','PageUp','PageDown'].includes(e.code)){e.preventDefault();switchHubTab(e.code==='KeyQ'||e.code==='PageUp'?-1:1);}
 else if((curPanel==='room'||curPanel==='online')&&['KeyQ','KeyE','PageUp','PageDown'].includes(e.code)&&!(document.activeElement&&document.activeElement.tagName==='INPUT')){e.preventDefault();cycleHubTab(curPanel,e.code==='KeyQ'||e.code==='PageUp'?-1:1);}});
/* barra de botones abajo (solo cuando se usa el mando) y textos de ayuda con los botones del estilo elegido */
function renderPrompts(){const el=$('prompts'),on=!ov.classList.contains('hide')&&!!curPanel&&curPanel!=='loading'&&PANELS[curPanel]!=='press'&&RRPad.count>0;el.classList.toggle('on',on);if(!on)return;
 const g=i=>RRPad.html(i),items=[[g(12)+g(13)+g(14)+g(15),'Moverse']];
 if(curPanel==='lobby')items.push([g(4)+g(5),'Pestaña'],[g(6)+g(7),'Cambiar ave'],[g(2),'Al azar'],[g(3),'¡A correr!'],[g(9),'Sumar mando']);
 if(curPanel==='room')items.push([g(4)+g(5),'Cambiar ave'],[g(3),netRole()==='host'?'¡A correr!':'Listo']);
 if(curPanel==='options')items.push([g(4)+g(5),'Pestaña']);
 items.push([g(RRPad.confirmIdx()),'Aceptar']);
 if(curPanel==='pause')items.push([g(RRPad.backIdx())+g(9),'Continuar']);
 else if(!['title','win','caught'].includes(curPanel))items.push([g(RRPad.backIdx()),'Volver']);
 el.innerHTML=items.map(([h,l])=>`<span>${h} ${l}</span>`).join('');}
function renderHints(){const has=RRPad.count>0,g=i=>RRPad.html(i),A=RRPad.confirmIdx(),B=RRPad.backIdx();
 $('pressHint').innerHTML=TOUCH_UI&&!has?'Toca la pantalla para empezar':has?`Pulsa cualquier tecla, haz clic o pulsa ${g(A)} en el mando`:'Pulsa cualquier tecla o haz clic';
 $('titleHint').innerHTML=(has?`<span class="padonly">${g(12)}${g(13)} moverse · ${g(A)} aceptar · ${g(B)} volver</span>`:'')+`<span class="kbonly">Flechas para moverte · Enter aceptar · Esc volver</span>`;
 $('optHint').innerHTML=has?`Con mando: ${g(4)} ${g(5)} cambian de pestaña.`:'';}
function refreshPadUi(){renderHints();renderPrompts();renderPadChip();if(curPanel==='lobby')renderLobby();else if(curPanel==='room')renderRoom();else if(curPanel==='options')renderOptions();else if(curPanel==='pause'){if(!$('pauseGuide').classList.contains('hide'))renderGuide();}else if(curPanel==='studio'||curPanel==='intro')bootHints();}
RRPad.on('device',()=>{renderPrompts();if(curPanel==='lobby')$('btnPlay').innerHTML=runHtml('¡A correr!');else if(curPanel==='room')renderRoom();if(curPanel==='pause'){if(!$('pauseGuide').classList.contains('hide'))renderGuide();}});
RRPad.on('change',e=>{refreshPadUi();
 if(!e.connected&&state==='play'&&players.some(p=>p.dev.startsWith('gp')&&!RRPad.list()[padIdxOf(p.dev)])){openPause();$('pauseSub').textContent='Se desconectó un mando ('+e.info.name+'). Reconéctalo y pulsa Continuar.';}});
function goBack(){if(curPanel==='joining'){$('joinCancel').click();return;}if(curPanel==='account'){if(RRConfig.active())show('title');}else if(curPanel==='lobby'||curPanel==='online')show('title');else if(curPanel==='shop'){show(shopReturn);if(shopReturn==='lobby')renderLobby();}else if(curPanel==='room')askLeaveRoom();else if(curPanel==='pickLevel'||curPanel==='pickChaser')pickDone();else if(curPanel==='confirm')closeConfirm(false);else if(curPanel==='reconnect')cancelReconnect();
 else if(curPanel==='options'){if(optReturn==='pause')openPause(true);else show('title');}else if(curPanel==='pause')resume();}
function pressStart(){if(curPanel!=='press'||(bootDone&&performance.now()-shownAt<600))return;RRAudio.blip('ok');RRAudio.play('menu');if(RRConfig.active())show('title');else{show('account');renderAccount();}}
addEventListener('keydown',e=>{if(curPanel==='press'&&!['ShiftLeft','ShiftRight','ControlLeft','ControlRight','AltLeft','AltRight','MetaLeft','MetaRight'].includes(e.code)){e.preventDefault();pressStart();}});
panels.press.addEventListener('pointerdown',pressStart);

/* ---------- menú principal ---------- */
function renderTitle(){syncFriends();const p=RRConfig.active();$('profileChip').innerHTML=p?(p.country&&PAIS.has(p.country)?flagHtml(p.country):'👤 ')+esc(p.alias):'👤 Crear cuenta';renderPadChip();}
/* los navegadores solo dan acceso a los mandos en páginas seguras (https o localhost): abierto por http://IP-local
   (p. ej. probando en el celular contra el PC) el juego no puede verlos, así que se avisa en vez de esperar en silencio */
const PAD_BLOCKED=!window.isSecureContext||!('getGamepads' in navigator);
function renderPadChip(){const pads=RRPad.list(),c=$('padChip');c.classList.toggle('off',!pads.length);
 if(PAD_BLOCKED&&!pads.length){c.textContent='🎮 Mandos: abre el juego con https';c.title='Este navegador solo deja usar mandos si la página se abre con https (por ejemplo en GitHub Pages) o desde localhost.';return;}
 c.textContent=pads.length?'🎮 '+(pads.length>1?pads.length+' mandos':RRPad.detect(pads[0]).name):'🎮 Sin mando (pulsa un botón)';c.title=pads.map((g,k)=>'Mando '+(k+1)+': '+g.id).join(' · ')||'Conecta un mando y pulsa cualquier botón para que el navegador lo detecte.';}
$('profileChip').addEventListener('click',()=>{show('account');renderAccount();});
$('mLocal').addEventListener('click',()=>{const p=RRConfig.active();setHubTab('lobby');if(p&&!lobby.touched&&owns(p.fav)){const o=lobby.slots.findIndex(q=>q.char===p.fav);if(o>0)lobby.slots[o].char=lobby.slots[0].char;lobby.slots[0].char=p.fav;}renderLobby();show('lobby');});
$('mOnline').addEventListener('click',()=>{if(!RRConfig.active()){show('account');renderAccount('Para jugar online primero crea tu cuenta y tu alias.');return;}renderOnline();show('online');});
$('mOptions').addEventListener('click',()=>{optReturn='title';renderOptions();show('options');});

/* ---------- cuenta y alias ---------- */
let editId=null;
const thumb=d=>d.portrait;
/* país del jugador: banderas de img/banderas (flag-icons, MIT) con su nombre en español; se muestra en círculo en el perfil */
const PAISES=window.RR_PAISES||[],PAIS=new Map(PAISES);
const PAIS_TOP=new Set(['ar','bo','br','cl','co','cr','cu','do','ec','sv','gt','hn','mx','ni','pa','py','pe','pr','es','us','uy','ve','gq']);
const flagSrc=c=>`img/banderas/${c}.svg`;
const flagHtml=(c,cls)=>c&&PAIS.has(c)?`<i class="flagc${cls?' '+cls:''}" role="img" aria-label="${esc(PAIS.get(c))}" title="${esc(PAIS.get(c))}" style="background-image:url('${flagSrc(c)}')"></i>`:'';
const cleanCty=c=>typeof c==='string'&&PAIS.has(c)?c:null;
const normTxt=t=>t.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
function guessCountry(){for(const l of[...(navigator.languages||[]),navigator.language||'']){const m=/[-_]([A-Za-z]{2})$/.exec(l);if(m&&PAIS.has(m[1].toLowerCase()))return m[1].toLowerCase();}return '';}
function renderCtyCur(){const c=$('ctyIn').value;$('ctyCur').innerHTML=c&&PAIS.has(c)?flagHtml(c,'big')+`<b>${esc(PAIS.get(c))}</b>`:'<i class="flagc big none" aria-hidden="true">?</i><b>Elige tu país</b>';}
function renderCountries(){const q=normTxt($('ctySearch').value),cur=$('ctyIn').value,hit=PAISES.filter(([c,n])=>!q||normTxt(n).includes(q));
 const btn=([c,n])=>`<button type="button" class="ctychip${c===cur?' on':''}" data-c="${c}" aria-pressed="${c===cur}"><i class="flagc" aria-hidden="true" style="background-image:url('${flagSrc(c)}')"></i><span>${esc(n)}</span></button>`;
 const top=hit.filter(([c])=>PAIS_TOP.has(c));
 $('ctyGrid').innerHTML=!hit.length?'<p class="ctynone">Ningún país coincide con la búsqueda.</p>':q?hit.map(btn).join(''):
  `<h3>Latinoamérica, España y Estados Unidos</h3>${top.map(btn).join('')}<h3>Todos los países</h3>${hit.filter(([c])=>!PAIS_TOP.has(c)).map(btn).join('')}`;
 renderCtyCur();}
$('ctySearch').addEventListener('input',renderCountries);
$('ctyGrid').addEventListener('click',e=>{const b=e.target.closest('button[data-c]');if(!b)return;$('ctyIn').value=b.dataset.c;
 for(const c of $('ctyGrid').querySelectorAll('button[data-c]')){const on=c===b;c.classList.toggle('on',on);c.setAttribute('aria-pressed',String(on));}renderCtyCur();RRAudio.blip();});
function favOptions(){const cur=+$('favIn').value,sel=owns(cur)?cur:2;
 $('favIn').innerHTML=DEFS.map((d,i)=>`<option value="${i}"${owns(i)?'':' disabled'}>${d.name}</option>`).join('');$('favIn').value=String(sel);
 $('favGrid').innerHTML=DEFS.map((d,i)=>{const o=owns(i);return`<button type="button" class="favchip${i===sel?' on':''}${o?'':' locked'}" data-f="${i}" aria-pressed="${i===sel}" aria-label="${esc(d.name+', '+d.role+(o?'':', bloqueada: consíguela en la tienda'))}"${o?'':' disabled'}><img src="${d.portrait}" alt="" loading="lazy"><span>${esc(shortName(d))}</span>${o?'':'<b class="lk" aria-hidden="true">🔒</b>'}</button>`;}).join('');}
$('favGrid').addEventListener('click',e=>{const b=e.target.closest('button[data-f]');if(!b)return;$('favIn').value=b.dataset.f;for(const c of $('favGrid').children){const on=c===b;c.classList.toggle('on',on);c.setAttribute('aria-pressed',String(on));}RRAudio.blip();});
function renderAccount(msg){favOptions();if(!editId&&!$('ctyIn').value)$('ctyIn').value=guessCountry();renderCountries();const list=$('profList');list.textContent='';const act=RRConfig.active();
 for(const p of RRConfig.profiles()){const div=document.createElement('div');div.className='prof'+(act&&act.id===p.id?' on':'');
  const av=document.createElement('span');av.className='pav';av.innerHTML=`<img src="${thumb(DEFS[p.fav]||DEFS[2])}" alt="">${flagHtml(p.country,'badge')}`;const b=document.createElement('b');b.textContent=p.alias+(p.pin?' 🔒':'');if(p.auth){const t=document.createElement('span');t.className='ptag';t.textContent='Con '+RRAuth.name(p.auth.provider);b.append(t);}div.append(av,b);
  const mk=(txt,fn,alt)=>{const bt=document.createElement('button');bt.type='button';bt.textContent=txt;if(alt)bt.className='alt';bt.addEventListener('click',fn);div.append(bt);};
  if(!act||act.id!==p.id)mk('Usar',async()=>{if(p.auth&&RRAuth.configured()){socialLogin(p.auth.provider,p.id);return;}try{await RRConfig.selectProfile(p.id,$('pinIn').value);$('pinIn').value='';renderAccount('Ahora juegas como '+p.alias+'.');renderTitle();}catch(err){renderAccount(err.message+(p.pin?' Escribe el PIN de '+p.alias+' en el campo PIN y pulsa Usar.':''));}});
  else mk('Editar',()=>{editId=p.id;$('aliasIn').value=p.alias;$('favIn').value=p.fav;$('ctyIn').value=p.country||'';$('ctySearch').value='';renderAccount('Cambia tu alias, tu país o tu ave favorita y pulsa Guardar.');},true);
  mk('Borrar',()=>{if(confirm('¿Borrar la cuenta '+p.alias+' de este equipo?')){if(p.auth)RRAuth.signOut();RRConfig.removeProfile(p.id);if(editId===p.id)editId=null;renderAccount();renderTitle();}},true);
  list.append(div);}
 if(!RRConfig.profiles().length){const p=document.createElement('p');p.textContent='Todavía no hay cuentas en este equipo. Crea la tuya:';list.append(p);}
 $('accFormTitle').textContent=editId?'Editar mi cuenta':'Crear cuenta nueva';$('accSave').textContent=editId?'Guardar cambios':'Crear cuenta';
 $('pinIn').closest('label').classList.toggle('hide',!!editId);
 renderSocial();
 $('accBack').classList.toggle('hide',!RRConfig.active());$('accNote').textContent=msg||'';
 const hasPad=(navigator.getGamepads?[...navigator.getGamepads()]:[]).some(Boolean);if(hasPad||TOUCH_UI)$('osk').classList.add('on');$('accCount').innerHTML=`Cuentas: <b>${RRConfig.profiles().length}</b>`;}
$('accSave').addEventListener('click',async()=>{const alias=$('aliasIn').value,fav=+$('favIn').value,country=cleanCty($('ctyIn').value);
 if(!country){$('accNote').textContent='Elige tu país en la lista de banderas.';$('ctySearch').focus();return;}
 try{if(editId){RRConfig.updateProfile(editId,{alias,fav,country});editId=null;renderAccount('Cambios guardados.');}
  else{const p=await RRConfig.createProfile(alias,$('pinIn').value,fav,country);$('aliasIn').value='';$('pinIn').value='';$('ctyIn').value='';$('ctySearch').value='';renderAccount('¡Bienvenido, '+p.alias+'!');setTimeout(()=>{if(curPanel==='account')show('title');},700);}
  renderTitle();RRAudio.blip('ok');}catch(err){$('accNote').textContent=err.message;}});
/* entrar con Google o Facebook (js/auth.js): la cuenta del proveedor queda vinculada a un perfil del juego */
function renderSocial(){const list=RRAuth.providers(),box=$('socialBox');box.classList.toggle('hide',!!editId||!list.length);
 for(const b of box.querySelectorAll('[data-p]'))b.classList.toggle('hide',!list.includes(b.dataset.p));}
let socialBusy=false;
function finishSocial(info,wantId){if(!info)return;
 if(wantId){const want=RRConfig.profiles().find(q=>q.id===wantId);if(want&&want.auth&&want.auth.uid!==info.uid){renderAccount('Esa no es la cuenta de '+RRAuth.name(info.provider)+' de '+want.alias+'.');RRAudio.blip('bad');return;}}
 const r=RRConfig.socialProfile(info,guessCountry()),p=r.profile;
 if(r.isNew){editId=p.id;$('aliasIn').value=p.alias;$('favIn').value=p.fav;$('ctyIn').value=p.country||'';$('ctySearch').value='';
  renderAccount('¡Hola, '+p.alias+'! Revisa tu alias, tu país y tu ave favorita y pulsa Guardar cambios.');}
 else renderAccount('Ahora juegas como '+p.alias+'.');
 renderTitle();RRAudio.blip('ok');}
async function socialLogin(prov,wantId){if(socialBusy)return;socialBusy=true;const btns=$('socialBox').querySelectorAll('button');for(const b of btns)b.disabled=true;
 $('accNote').textContent='Conectando con '+RRAuth.name(prov)+'…';
 try{const info=await RRAuth.signIn(prov);if(info)finishSocial(info,wantId);}
 catch(err){$('accNote').textContent=err.message;RRAudio.blip('bad');}
 finally{socialBusy=false;for(const b of btns)b.disabled=false;}}
$('socialBox').addEventListener('click',e=>{const b=e.target.closest('button[data-p]');if(b)socialLogin(b.dataset.p);});
// al volver de la redirección (si el navegador no permitió la ventana emergente)
RRAuth.pending().then(info=>{if(info){finishSocial(info);if(curPanel!=='account')show('account');}}).catch(err=>{show('account');$('accNote').textContent=err.message;});
$('accBack').addEventListener('click',goBack);
$('accOsk').addEventListener('click',()=>$('osk').classList.toggle('on'));
/* teclado en pantalla para escribir con el mando */
function buildOsk(el,set){const chars=set==='code'?'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'.split(''):'ABCDEFGHIJKLMNÑOPQRSTUVWXYZ0123456789'.split('').concat(['_','-','.']);
 let lower=set!=='code';const tgt=()=>$(el.dataset.target);el.textContent='';
 const add=(label,fn,cls)=>{const b=document.createElement('button');b.type='button';b.textContent=label;if(cls)b.className=cls;b.addEventListener('click',()=>{fn();tgt().dispatchEvent(new Event('input',{bubbles:true}));});el.append(b);return b;};
 const keysB=chars.map(ch=>add(lower?ch.toLowerCase():ch,()=>{const t=tgt();if(t.value.length<+t.maxLength)t.value+=(lower&&/[A-ZÑ]/.test(ch)?ch.toLowerCase():ch);}));
 if(set!=='code'){add('Mayús',()=>{lower=!lower;keysB.forEach((b,i)=>b.textContent=lower?chars[i].toLowerCase():chars[i]);},'wide');add('Espacio',()=>{const t=tgt();if(t.value.length<+t.maxLength)t.value+=' ';},'wide');}
 add('⌫ Borrar',()=>{const t=tgt();t.value=t.value.slice(0,-1);},'wide');}
buildOsk($('osk'));buildOsk($('oskCode'),'code');$('oskCode').classList.add('on');

/* ---------- aves disponibles: 10 de serie y el resto se compran en la tienda (se guarda por cuenta en este navegador) ---------- */
const FREE_BIRDS=new Set([0,1,2,3,4,5,7,8,9,16]),BIRD_PRICE=5000; // Nugget, Rocko, Cluck, Pico, Cumbre, Sparky, Nube, Sombra, Chispa y Capitán Cuack
const SHOP_BIRDS=DEFS.map((d,k)=>k).filter(k=>!FREE_BIRDS.has(k));
const copFmt=n=>'$'+String(n).replace(/\B(?=(\d{3})+(?!\d))/g,'.')+' COP';
let ownCache=null;
const ownKey=()=>{const p=RRConfig.active();return p?p.id:'invitado';};
function ownedMap(){try{const v=JSON.parse(localStorage.getItem('rrr.owned')||'{}');return v&&typeof v==='object'&&!Array.isArray(v)?v:{};}catch(e){return{};}}
function ownedSet(){const k=ownKey();if(!ownCache||ownCache.k!==k){const v=ownedMap()[k];ownCache={k,s:new Set(Array.isArray(v)?v.filter(i=>Number.isInteger(i)&&DEFS[i]&&!FREE_BIRDS.has(i)):[])};}return ownCache.s;}
const owns=k=>FREE_BIRDS.has(k)||ownedSet().has(k);
function buyBird(k){if(!DEFS[k]||owns(k))return false;const m=ownedMap(),st=ownedSet();st.add(k);m[ownKey()]=[...st];try{localStorage.setItem('rrr.owned',JSON.stringify(m));}catch(e){}return true;}
function resetPurchases(){const m=ownedMap();delete m[ownKey()];try{localStorage.setItem('rrr.owned',JSON.stringify(m));}catch(e){}ownCache=null;}
function freeOwned(used){const L=DEFS.map((d,k)=>k).filter(owns);return L.find(k=>!used.has(k))??L[0];}
/* ---------- juego local: subnivel, perseguidor y aves ---------- */
const shortName=d=>({'Capitán Cuack':'Cuack','Maestro Pluma':'Pluma','Diva Esmeralda':'Diva','Compa Rey':'Compa'})[d.name]||d.name;
const lvLabel=(l,i)=>`${l.sub||i+1} · ${l.name}`;
const SCEN_IMG=n=>'img/carga/escenario-'+n+'.jpg';
const LV_IMG=l=>l.loadImg||SCEN_IMG(l.esc);
const refocus=sel=>{const b=document.querySelector(sel);if(b)b.focus({preventScroll:true});};
function needsHtml(LV,team,chKey){const K=CHASERS[chKey],animals=[...new Set(LV.fauna.map(f=>FAUNA[f.kind].name))];
 return(K?`<b>${K.name}</b> · ${K.title}<br>${K.desc}<small>Cómo contrarrestarlo: ${K.counter}</small>`:`Perseguidor: <b>${chKey==='sorpresa'?'uno al azar':'ninguno'}</b>`)+
  (animals.length?`<b>Animales en el nivel:</b> ${animals.join(', ')}<br>`:'')+`<b>Retos del nivel:</b> `+LV.need.map(r=>{const who=team.filter(d=>d.tags.includes(r));
  return`<span class="need ${who.length?'yes':'no'}">${who.length?'✓':'✗'} ${ROLE[r]}${who.length?' ('+who.map(shortName).join(', ')+')':''}</span>`;}).join('')+
  `<small>Cada reto tiene una ruta cooperativa sin habilidades (pirámide de pollos saltando a la vez, empujar entre varios, jalar la cuerda), pero es más lenta y el perseguidor no espera.</small>`;}
/* fichas de las aves con su retrato ilustrado; badges = jugadores que la tienen */
function rosterHtml(sel,attrs,taken,badges){return DEFS.map((d,k)=>{const lk=!owns(k);return`<button type="button" class="rt${k===sel?' on':''}${lk?' locked':''}" ${attrs(k)} ${taken&&taken.has(k)&&k!==sel?'disabled':''} aria-label="${esc(d.name+', '+d.role+(lk?', bloqueada: consíguela en la tienda':''))}" aria-pressed="${k===sel}"><img src="${d.portrait}" alt="" loading="lazy"><span>${esc(shortName(d))}</span>${lk?`<b class="lock" aria-hidden="true">🔒</b><em class="price">${copFmt(BIRD_PRICE).replace(' COP','')}</em>`:''}${badges?`<b class="bd">${badges(k)}</b>`:''}</button>`;}).join('');}
const STAT=[['Velocidad',d=>d.spd,.9,1.25],['Salto',d=>d.jmp,.95,1.12],['Aleteo',d=>d.stam,.9,1.5],['Planeo',d=>GLIDE_VY/d.glide,1,2.3],['Fuerza',d=>d.push,1,2.5],['Anclaje',d=>d.maxHang,3,6]];
const pips=(v,a,b)=>{const n=1+Math.round(clamp((v-a)/(b-a),0,1)*4);return'<span class="pips" aria-label="'+n+' de 5">'+[0,1,2,3,4].map(i=>`<i class="${i<n?'f':''}"></i>`).join('')+'</span>';};
function birdInfoHtml(D,where){const A=AB[D.ab],k=DEFS.indexOf(D),lk=!owns(k);return`<img src="${D.portrait}" alt=""><h3>${esc(D.name)}</h3><div class="who">${esc(D.role)} · ${D.gen==='F'?'hembra':'macho'}</div>
 <div class="stats">${STAT.map(([l,f,a,b])=>`<span>${l}</span>${pips(f(D),a,b)}`).join('')}</div>
 ${abilityHtml(D)}
 <div class="tagl">${D.tags.map(t=>`<span>${ROLE[t]}</span>`).join('')}</div>`+
 (lk?`<div class="locknote"><b>🔒 Bloqueada</b>Consigue a ${esc(D.name)} en la Tienda por ${copFmt(BIRD_PRICE)}.${where==='room'?'':`<button type="button" data-shop="${k}">🛒 Ver en la tienda</button>`}</div>`:'');}
const pcount=$('pcount'),slotsEl=$('slots'),noteEl=$('lobbyNote');
pcount.innerHTML=[1,2,3,4,5,6].map(n=>`<button type="button" data-n="${n}"${n===1?' title="Juegas solo, sin compañeros"':''}>${n}</button>`).join('');
pcount.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;lobby.count=+b.dataset.n;try{localStorage.setItem('rrr-equipo',lobby.count);}catch(e){}renderLobby();refocus(`#pcount [data-n="${lobby.count}"]`);});
/* sumar a una persona (mando con Start o teclado con Enter): ocupa la primera casilla que la espera, si no una de CPU,
   y si todas son personas agranda el equipo. Devuelve la casilla (o -1 si ya estaba jugando o no hay sitio). */
function lobbyJoin(dev){const n=teamN();if(lobby.slots.some((s,i)=>slotHuman(i)&&s.dev===dev))return -1;
 let j=-1;for(let i=1;i<n&&j<0;i++)if(slotWait(i))j=i;for(let i=1;i<n&&j<0;i++)if(lobby.slots[i].cpu)j=i;
 if(j<0&&n<6){lobby.count=n+1;j=n;}if(j<0)return -1;
 // el mismo mando o teclado no puede estar en dos casillas
 lobby.slots.forEach((s,i)=>{if(i!==j&&s.dev===dev&&!slotHuman(i))s.dev='gp'+(5-i);});
 lobby.slots[j].dev=dev;lobby.slots[j].cpu=false;lobby.active=j;lobby.touched=true;renderLobby();RRAudio.blip('ok');return j;}
/* primer control libre para una casilla que pasa de CPU a persona: un mando conectado sin jugador o el teclado libre */
function freeDev(){const used=new Set(lobby.slots.filter((s,i)=>slotHuman(i)).map(s=>s.dev)),pads=RRPad.list();
 for(let k=0;k<pads.length;k++)if(pads[k]&&!used.has('gp'+k))return'gp'+k;if(!used.has('kb2'))return'kb2';if(!used.has('kb1'))return'kb1';return'wait';}
function toggleCpu(i){if(i<=0)return;const s=lobby.slots[i];if(s.cpu){s.cpu=false;s.dev=freeDev();}else s.cpu=true;lobby.touched=true;renderLobby();RRAudio.blip(s.cpu?'back':'ok');}
/* teclado que "despierta": Enter en el lobby lo suma como jugador si J1 no estaba usando el teclado para moverse por el menú */
let lastMenuIn='mouse';
addEventListener('pointerdown',()=>{lastMenuIn='mouse';},true);
addEventListener('keydown',e=>{const was=lastMenuIn;lastMenuIn='kb';if(curPanel!=='lobby'||state!=='menu'||e.repeat||(e.code!=='Enter'&&e.code!=='NumpadEnter'))return;
 if(was==='kb'&&lobby.slots[0].dev.startsWith('kb'))return; // J1 navega con el teclado: Enter sigue sirviendo para pulsar botones
 const kbUsed=k=>lobby.slots.some((s,i)=>slotHuman(i)&&s.dev===k),dev=!kbUsed('kb1')?'kb1':!kbUsed('kb2')?'kb2':null;if(!dev)return;
 const j=lobbyJoin(dev);if(j>0){e.preventDefault();e.stopImmediatePropagation();RRPad.toast(`<span class="ic" aria-hidden="true">⌨️</span><b>Teclado se une como J${j+1}</b><span>${dev==='kb2'?'Juega con las flechas':'Juega con WASD'}.</span>`,'',2600);}},true);
function devLabel(dev){if(dev.startsWith('gp')){const g=RRPad.list()[padIdxOf(dev)];return g?'🎮 '+RRPad.detect(g).name:'🎮 sin conectar';}return dev==='kb2'?'⌨️ flechas':'⌨️ WASD';}
/* pestañas de la selección: Lobby (las aves de cada jugador), Personajes y Opciones (escenario y perseguidor) */
const HUB_TABS=['lobby','aves','opciones'],HUB_PANE={lobby:'tabLobby',aves:'tabAves',opciones:'tabOpc'};
lobby.tab='lobby';
function setHubTab(t,dir,focusIn){if(!HUB_PANE[t])return;const prev=lobby.tab;lobby.tab=t;
 for(const b of document.querySelectorAll('#lobby .hubtabs button'))b.setAttribute('aria-selected',String(b.dataset.tab===t));
 for(const k in HUB_PANE)$(HUB_PANE[k]).classList.toggle('hide',k!==t);
 const pane=$(HUB_PANE[t]),fw=dir?dir>0:HUB_TABS.indexOf(t)>=HUB_TABS.indexOf(prev);pane.style.setProperty('--dx',(fw?26:-26)+'px');
 pane.style.animation='none';void pane.offsetWidth;pane.style.animation='';
 if(t==='aves')renderRoster();else if(t==='opciones')renderOpc();
 if(focusIn)setTimeout(()=>refocus(t==='aves'?`#roster [data-c="${lobby.slots[lobby.active].char}"]`:t==='opciones'?`#lvlGrid [data-l="${levelIdx}"]`:`#slots [data-act="${lobby.active}"]`),30);}
function switchHubTab(d){setHubTab(HUB_TABS[(HUB_TABS.indexOf(lobby.tab)+d+HUB_TABS.length)%HUB_TABS.length],d,true);RRAudio.blip();}
document.querySelector('#lobby .hubtabs').addEventListener('click',e=>{const b=e.target.closest('button[data-tab]');if(b){setHubTab(b.dataset.tab);refocus('#'+b.id);}});
/* las aves bloqueadas no se pueden usar: si una casilla tiene una (por ejemplo al cambiar de cuenta) se cambia por una libre */
function fixSlots(){lobby.slots.forEach(s=>{if(!owns(s.char))s.char=freeOwned(new Set(lobby.slots.map(q=>q.char)));});}
const ORD=[0,1,-1,2,-2,3]; // J1 en el centro, J2 a su derecha, J3 a su izquierda…
const slotCol=i=>slotHuman(i)||slotWait(i)?PCOLORS[i]:'#8a6a4a',slotLab=i=>slotHuman(i)||slotWait(i)?'J'+(i+1):'CPU';
const SVG_KB='<svg class="devsvg" viewBox="0 0 24 16" aria-hidden="true"><rect x="1" y="1" width="22" height="14" rx="2.5" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M5 5h1.6M9.2 5h1.6M13.4 5h1.6M17.6 5h1.4M5 8.5h1.6M9.2 8.5h1.6M13.4 8.5h1.6M17.6 8.5h1.4M7 12h10" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>';
const SVG_PAD='<svg class="devsvg" viewBox="0 0 24 16" aria-hidden="true"><path d="M6 2h12a5 5 0 0 1 4.8 6.4l-1 3.4A2.6 2.6 0 0 1 17 13.8l-2.2-2.6h-5.6L7 13.8a2.6 2.6 0 0 1-4.8-2l-1-3.4A5 5 0 0 1 6 2z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M6.5 5.5v4M4.5 7.5h4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/><circle cx="16" cy="6.2" r="1.1" fill="currentColor"/><circle cx="18.6" cy="8.6" r="1.1" fill="currentColor"/></svg>';
/* icono del control de cada jugador: el dibujo del mando conectado o del teclado (sin desplegables) */
const devIcon=dev=>dev.startsWith('gp')?(RRPad.list()[padIdxOf(dev)]?SVG_PAD:SVG_PAD.replace('class="devsvg"','class="devsvg dim"')):SVG_KB;
function devShort(dev){if(dev.startsWith('gp')){const g=RRPad.list()[padIdxOf(dev)];return g?RRPad.detect(g).name:'Mando sin conectar';}return dev==='kb2'?'Flechas':'WASD';}
function devOptions(){const pads=RRPad.list();return[['kb1','Teclado WASD + mandos libres'],['kb2','Teclado der. (flechas)']].concat([0,1,2,3,4,5].map(k=>['gp'+k,'Mando '+(k+1)+(pads[k]?' · '+RRPad.detect(pads[k]).name:' (sin conectar)')]));}
/* tamaño de cada ave en el lobby: todas a una misma escala; los pollitos (Nugget, Yema, Chispa) salen más pequeños */
/* escala de cada ave en los menús: todas miden lo mismo que Sparky y los pollitos son más pequeños */
const IDLE_K={"Nugget":0.811,"Rocko":1.0,"Cluck":1.05,"Pico":1.128,"Cumbre":1.088,"Sparky":1.0,"Clara":1.031,"Nube":1.031,"Sombra":1.06,"Chispa":0.642,"Bunker":0.938,"Bandido":1.031,"Kira":1.031,"Tango":1.031,"Miel":1.031,"Yema":0.642,"Capitán Cuack":1.031,"Maestro Pluma":1.031,"Compa Rey":1.031,"Diva Esmeralda":1.031,"Perla":1.084,"Minho":1.031,"Tifón":1.031};
function renderLobby(){fixSlots();lobby.count=teamN();lobby.slots[0].cpu=false;
 for(const b of pcount.children)b.classList.toggle('on',+b.dataset.n===lobby.count);
 const n=teamN(),pads=RRPad.list(),LV=LEVELS[levelIdx];if(lobby.active>=n)lobby.active=0;
 $('btnPlay').innerHTML=runHtml('¡A correr!');
 const nh=lobby.slots.filter((s,i)=>slotHuman(i)).length;$('tabLobbyN').textContent=nh+'/'+n;
 const pad=RRPad.count>0;$('tabPrevGl').innerHTML=pad?RRPad.html(4):TOUCH_UI?'':'<span class="gl key">Q</span>';$('tabNextGl').innerHTML=pad?RRPad.html(5):TOUCH_UI?'':'<span class="gl key">E</span>';
 $('lobbySub').innerHTML=`Elige cuántas aves tiene el equipo (de 1 a 6) y quién maneja cada una: una persona o la CPU. ${TOUCH_UI&&!pad?'Para sumar a otra persona, conecta un mando y pulsa Start;':`Para sumarse, pulsa ${pad?RRPad.html(9)+' en un mando nuevo'+(TOUCH_UI?'':' o '):''}${TOUCH_UI?'':'<span class="gl key">Enter</span> en el teclado'};`} las casillas sin jugador las maneja la CPU.`;
 noteEl.textContent=(n===1?'Juegas solo, sin compañeros: la caja reforzada cede con un golpe, el contrapeso sube contigo y del heno sales machacando saltar. ':nh===1?'Juegas solo: la CPU maneja a tus compañeros y puedes cambiar a cualquiera de ellos. ':'')+(pads.length?'Mandos conectados: '+pads.map((g,k)=>(k+1)+' · '+RRPad.detect(g).name).join(', ')+'. Los mandos sin jugador manejan a J1; pulsa Start en uno para sumarlo.':'Ningún mando conectado (pulsa un botón del mando para que el navegador lo detecte).');
 $('stageBg').style.backgroundImage=`url(${LV_IMG(LV)})`;
 const devs=[['kb1','Teclado WASD + mandos libres'],['kb2','Teclado der. (flechas)']].concat([0,1,2,3,4,5].map(k=>['gp'+k,'Mando '+(k+1)+(pads[k]?' · '+RRPad.detect(pads[k]).name:' (sin conectar)')]));
 slotsEl.dataset.n=n;slotsEl.innerHTML=lobby.slots.slice(0,n).map((s,i)=>{const human=slotHuman(i),wait=slotWait(i),D=DEFS[s.char],o=ORD[i];
  const tog=i>0?`<button type="button" class="cputog" data-tog="${i}" aria-label="${human||wait?'Pasar J'+(i+1)+' a la CPU':'Dar esta ave a un jugador'}">${human||wait?'🤖 CPU':'🙋 Jugador'}</button>`:'<span class="cputog lock">⭐ Tú</span>';
  const tag=human?`<div class="pedtag"><b>J${i+1}</b>${devIcon(s.dev)}${esc(devShort(s.dev))}</div>`:wait?`<div class="pedtag wait"><b>J${i+1}</b>${pad?RRPad.html(9):''}${TOUCH_UI?(pad?' para unirse':'Conecta un mando'):'<span class="gl key">Enter</span> para unirse'}</div>`:`<div class="pedtag"><b>CPU</b>🤖 Compañero</div>`;
  return`<div class="ped${i===0?' me':''}${i===lobby.active?' act':''}${human?'':' bot'}${wait?' waiting':''}" style="--pc:${slotCol(i)};order:${o};animation-delay:${Math.abs(o)*70}ms">${tag}
   <button type="button" class="pedbird" data-act="${i}" aria-label="Cambiar el ave de ${human||wait?'J'+(i+1):'la CPU'} (ahora ${esc(D.name)})"><canvas data-bird="${s.char}" data-key="ped${i}" data-face="${o>0?-1:1}"></canvas></button><i class="pedbase" aria-hidden="true"></i>
   <div class="pedname">${esc(D.name)}<small>${esc(D.role)}</small></div>${tog}</div>`;}).join('');
 renderSum();if(lobby.tab==='aves')renderRoster();else if(lobby.tab==='opciones')renderOpc();}
function renderSum(){const LV=LEVELS[levelIdx],K=CHASERS[chEff(LV,lobby.chaser)],n=teamN();
 $('hubSum').innerHTML=`<span><img src="${LV_IMG(LV)}" alt="">${esc(LV.sub)} · ${esc(LV.name)}</span>`+(K?`<span><img src="${K.portrait}" alt="">${esc(K.name)}</span>`:'')+
  `<span>${lobby.slots.slice(0,n).map(s=>`<img src="${DEFS[s.char].portrait}" alt="${esc(DEFS[s.char].name)}">`).join('')}</span>`+`<span>${esc(DK().name)}</span>`;}
function renderRoster(){const n=teamN(),act=lobby.active,sel=lobby.slots[act].char,owners={};
 lobby.slots.slice(0,n).forEach((s,i)=>{(owners[s.char]||(owners[s.char]=[])).push(i);});
 $('whoPick').innerHTML=lobby.slots.slice(0,n).map((s,i)=>`<button type="button" data-who="${i}" class="${i===act?'on':''}" style="--pc:${slotCol(i)}" aria-pressed="${i===act}"><img src="${DEFS[s.char].portrait}" alt="">${slotLab(i)}</button>`).join('');
 $('rosterTitle').textContent='Elige el ave de '+(slotHuman(act)||slotWait(act)?'J'+(act+1):'la CPU');
 $('roster').style.setProperty('--pc',slotCol(act));
 $('roster').innerHTML=rosterHtml(sel,k=>`data-c="${k}"`,null,k=>(owners[k]||[]).map(i=>`<i style="--pc:${slotCol(i)}">${slotLab(i)}</i>`).join(''));
 showBird(sel);
 const dv=$('devSel'),hum=slotHuman(act);$('devWho').textContent='J'+(act+1);dv.disabled=!hum;
 if(hum){dv.innerHTML=devOptions().map(([v,l])=>`<option value="${v}"${v===lobby.slots[act].dev?' selected':''}>${esc(l)}</option>`).join('');}else dv.innerHTML='<option>CPU (compañero)</option>';}
/* vitrina de Personajes: el ave seleccionada (o la que se señala) en idle, con sus estadísticas */
function showBird(k){$('showCv').dataset.bird=k;$('birdInfo').innerHTML=birdInfoHtml(DEFS[k]);const lk=!owns(k);$('showLock').classList.toggle('hide',!lk);if(lk)$('showLock').textContent='🔒 Disponible en la tienda';}
function lvCardHtml(l,i,sel){const K=CHASERS[l.chaser];return`<button type="button" class="lvbig${i===sel?' on':''}" data-l="${i}" aria-pressed="${i===sel}"><span class="art" style="background-image:url(${LV_IMG(l)})"></span>${K?`<img class="ch" src="${K.portrait}" alt="" title="Lo persigue ${esc(K.name)}">`:''}<span class="txt"><small>${esc(l.sub)} · Escenario ${l.esc}</small>${esc(l.name)}</span></button>`;}
const lobbyTeam=()=>lobby.slots.slice(0,teamN()).map(s=>DEFS[s.char]);
function renderDiff(id,note,on,dis){for(const b of $(id).querySelectorAll('button')){b.classList.toggle('on',b.dataset.d===on);b.setAttribute('aria-pressed',b.dataset.d===on);b.disabled=!!dis;}$(note).textContent=(DIFF[on]||DIFF.medio).note;}
function renderOpc(){const LV=LEVELS[levelIdx];renderDiff('optDiff','optDiffNote',diffKey);$('lvlGrid').innerHTML=LEVELS.map((l,i)=>lvCardHtml(l,i,levelIdx)).join('');
 $('cfgChaser').innerHTML=cfgChaserBtn(LV,lobby.chaser);$('lvlInfo').innerHTML=levelInfoHtml(levelIdx,lobbyTeam());}
function setBird(i,c){if(!owns(c))return false;ensureDef(DEFS[c]);const n=teamN();lobby.touched=true;const other=lobby.slots.findIndex((s,j)=>j!==i&&j<n&&s.char===c);if(other>=0)lobby.slots[other].char=lobby.slots[i].char;lobby.slots[i].char=c;return true;}
function cycleBird(i,d){const L=DEFS.map((x,k)=>k).filter(owns);let c;
 if(d){const at=L.indexOf(lobby.slots[i].char);c=L[((at<0?0:at)+d+L.length)%L.length];}else c=L[Math.floor(Math.random()*L.length)];setBird(i,c);}
/* LT/RT (o X al azar) del mando k cambian el ave de su jugador, aunque el foco esté en otra parte */
function padCycle(k,d){const n=teamN();let j=lobby.slots.slice(0,n).findIndex((s,i)=>slotHuman(i)&&s.dev==='gp'+k);if(j<0)j=lobby.active;
 lobby.active=Math.min(j,n-1);cycleBird(lobby.active,d);const a=document.activeElement,keep=a&&a.closest('#lobby')&&a.id?'#'+a.id:null;renderLobby();RRAudio.blip();if(keep)refocus(keep);}
slotsEl.addEventListener('click',e=>{const t=e.target.closest('button[data-tog]');if(t){toggleCpu(+t.dataset.tog);refocus(`#slots [data-tog="${t.dataset.tog}"]`);return;}const b=e.target.closest('button[data-act]');if(!b)return;lobby.active=+b.dataset.act;setHubTab('aves',1,true);RRAudio.blip('ok');});
$('devSel').addEventListener('change',e=>{if(slotHuman(lobby.active)){lobby.slots[lobby.active].dev=e.target.value;renderLobby();refocus('#devSel');}});
$('whoPick').addEventListener('click',e=>{const b=e.target.closest('button[data-who]');if(!b)return;lobby.active=+b.dataset.who;renderRoster();refocus(`#whoPick [data-who="${lobby.active}"]`);});
$('roster').addEventListener('click',e=>{const b=e.target.closest('button[data-c]');if(!b)return;const c=+b.dataset.c;
 if(!owns(c)){showBird(c);RRAudio.blip('back');return;} // bloqueada: solo se ve su ficha y el botón de la tienda
 setBird(lobby.active,c);renderLobby();refocus(`#roster [data-c="${c}"]`);});
for(const ev of['focusin','mouseover'])$('roster').addEventListener(ev,e=>{const b=e.target.closest('button[data-c]');if(b&&+$('showCv').dataset.bird!==+b.dataset.c)showBird(+b.dataset.c);});
$('roster').addEventListener('mouseleave',()=>{if(curPanel==='lobby')showBird(lobby.slots[lobby.active].char);});
$('birdInfo').addEventListener('click',e=>{const b=e.target.closest('button[data-shop]');if(b)openShop(+b.dataset.shop,'lobby');});
$('lvlGrid').addEventListener('click',e=>{const b=e.target.closest('button[data-l]');if(!b)return;levelIdx=+b.dataset.l;RRAudio.blip('ok');renderLobby();refocus(`#lvlGrid [data-l="${levelIdx}"]`);});
for(const ev of['focusin','mouseover'])$('lvlGrid').addEventListener(ev,e=>{const b=e.target.closest('button[data-l]');if(b)$('lvlInfo').innerHTML=levelInfoHtml(+b.dataset.l,lobbyTeam());});
$('lvlGrid').addEventListener('mouseleave',()=>{if(curPanel==='lobby')$('lvlInfo').innerHTML=levelInfoHtml(levelIdx,lobbyTeam());});
$('btnPlay').addEventListener('click',()=>{if(!tutorialHecho()&&window.RR_TUTORIAL&&startTutorial())return;practice=$('optPractice').checked;loadLevel(()=>realStart());});
if($('btnTut'))$('btnTut').addEventListener('click',()=>{RRAudio.blip('ok');startTutorial();});
$('cfgChaser').addEventListener('click',()=>openPick('chaser','local'));
$('optDiff').addEventListener('click',e=>{const b=e.target.closest('button[data-d]');if(!b)return;setDiff(b.dataset.d,true);renderDiff('optDiff','optDiffNote',diffKey);renderSum();});

/* ---------- tienda: las aves que no vienen de serie se compran (por ahora es una compra simulada) ---------- */
let shopSel=SHOP_BIRDS[0],shopReturn='title';
function openShop(k,from){shopReturn=from||'title';if(SHOP_BIRDS.includes(k))shopSel=k;renderShop();show('shop');setTimeout(()=>refocus(`#shopGrid [data-k="${shopSel}"]`),40);}
function renderShop(){const own=SHOP_BIRDS.filter(owns).length;
 $('shopOwned').innerHTML=`Tienes <b>${own}/${SHOP_BIRDS.length}</b> aves de la tienda`;
 $('shopGrid').innerHTML=SHOP_BIRDS.map((k,j)=>{const D=DEFS[k],o=owns(k),A=AB[D.ab];
  return`<button type="button" class="scard${o?' own':''}${k===shopSel?' sel':''}" data-k="${k}" style="--i:${j};--c1:${D.wing};--c2:${D.col}" aria-label="${esc(D.name+', '+D.role+', '+(o?'ya es tuya':copFmt(BIRD_PRICE)))}">${o?'':'<b class="tagnew">Nueva</b>'}<span class="art"><img src="${D.portrait}" alt="" loading="lazy"></span><span class="txt"><small>${esc(D.role)}</small>${esc(D.name)}</span><span class="ab">✨ ${esc(abName(D))}</span><span class="price">${o?'✓ Tuya':copFmt(BIRD_PRICE)}</span></button>`;}).join('');
 renderShopFeat(shopSel);}
function renderShopFeat(k){const D=DEFS[k],A=AB[D.ab],o=owns(k);
 $('shopFeat').innerHTML=`<div class="showstage"><span class="ribbon">${o?'✓ En tu bandada':'¡Disponible!'}</span><canvas data-bird="${k}" data-key="shop" aria-hidden="true"></canvas></div>
  <h3>${esc(D.name)}</h3><div class="who">${esc(D.role)} · ${D.gen==='F'?'hembra':'macho'}</div>
  <div class="stats">${STAT.map(([l,f,a,b])=>`<span>${l}</span>${pips(f(D),a,b)}`).join('')}</div>
  ${abilityHtml(D)}
  <button type="button" class="buybtn" id="buyBtn" data-k="${k}"${o?' disabled':''}>${o?'✓ Ya es tuya':`🛒 Comprar <small>${copFmt(BIRD_PRICE)}</small>`}</button>`;}
function celebrate(txt){const box=document.createElement('div');box.className='confetti';const cols=['#ffcf3f','#d23a1f','#3fae49','#2f7bff','#ff8a00','#fff6e2'];
 for(let i=0;i<80;i++){const p=document.createElement('i');p.style.cssText=`--x:${Math.random()*100}vw;--c:${cols[i%cols.length]};--d:${1.4+Math.random()*1.4}s;--w:${Math.random()*.4}s;--dx:${(Math.random()-.5)*30}vw;--r:${(Math.random()-.5)*1440}deg`;box.append(p);}
 const t=document.createElement('div');t.className='unlockpop';t.textContent=txt;document.body.append(box,t);setTimeout(()=>{box.remove();t.remove();},3200);}
$('shopGrid').addEventListener('click',e=>{const b=e.target.closest('button[data-k]');if(!b)return;shopSel=+b.dataset.k;for(const c of $('shopGrid').children)c.classList.toggle('sel',c===b);renderShopFeat(shopSel);RRAudio.blip('ok');
 if(!owns(shopSel))setTimeout(()=>refocus('#buyBtn'),20);});
for(const ev of['focusin','mouseover'])$('shopGrid').addEventListener(ev,e=>{const b=e.target.closest('button[data-k]');if(b&&+$('buyBtn').dataset.k!==+b.dataset.k)renderShopFeat(+b.dataset.k);});
$('shopGrid').addEventListener('mouseleave',()=>{if(curPanel==='shop')renderShopFeat(shopSel);});
$('shopFeat').addEventListener('click',e=>{const b=e.target.closest('#buyBtn');if(!b||b.disabled)return;const k=+b.dataset.k,D=DEFS[k];
 askConfirm('¿Comprar a '+D.name+'?',D.name+' ('+D.role+') se une a tu bandada por '+copFmt(BIRD_PRICE)+'. Prototipo: la compra es simulada y no se cobra dinero real.','Comprar','Cancelar',()=>{
  buyBird(k);shopSel=k;show('shop');renderShop();idleBirds.delete('shop');celebrate('¡'+D.name+' se une a la bandada!');RRAudio.blip('ok');renderLobby();setTimeout(()=>refocus(`#shopGrid [data-k="${k}"]`),40);});});
$('shopBack').addEventListener('click',goBack);
$('shopReset').addEventListener('click',()=>askConfirm('¿Reiniciar las compras?','Las aves compradas en esta cuenta vuelven a quedar bloqueadas (solo para pruebas).','Reiniciar','Cancelar',()=>{resetPurchases();show('shop');renderShop();renderLobby();}));
$('mShop').addEventListener('click',()=>openShop(undefined,'title'));

/* ---------- aves animadas en los menús (lobby, personajes y tienda): el idle se dibuja con el mismo motor del juego ---------- */
const idleBirds=new Map(),IDLE_OFF=-100000;let idleErr=false;
// contorno del ave quieta (en unidades del juego, con los pies del cuerpo en y=0): se mide una vez dibujándola aparte
const IDLE_BOX={};
function idleBox(di,c){if(IDLE_BOX[di]!==undefined)return IDLE_BOX[di];const D=DEFS[di],F=D.frames.idle;if(F&&F.img&&!ok(F.img))return null;
 const S=3,cv=document.createElement('canvas');cv.width=cv.height=360;const g=cv.getContext('2d',{willReadFrequently:true}),sv=ctx,face=c.face;
 ctx=g;try{c.face=1;ctx.save();ctx.translate(180,270);ctx.scale(S,S);ctx.translate(-IDLE_OFF,0);drawChicken(c);ctx.restore();}catch(e){return null;}finally{ctx=sv;c.face=face;}
 const d=g.getImageData(0,0,360,360).data;let x0=360,x1=-1,y1=-1;
 for(let y=0;y<360;y++)for(let x=0;x<360;x++)if(d[(y*360+x)*4+3]>40){if(x<x0)x0=x;if(x>x1)x1=x;if(y>y1)y1=y;}
 if(x1<0)return null;return IDLE_BOX[di]={cx:((x0+x1)/2-180)/S,bot:(y1-270)/S};}
const easeBack=k=>{const c1=1.9,c3=c1+1;return 1+c3*Math.pow(k-1,3)+c1*Math.pow(k-1,2);};
function drawIdleCanvas(cv,now){const di=+cv.dataset.bird,D=DEFS[di];if(!D)return;
 const w=cv.clientWidth,h=cv.clientHeight;if(!w||!h)return;const dpr=Math.min(2,devicePixelRatio||1),W=Math.round(w*dpr),H=Math.round(h*dpr);
 if(cv.width!==W||cv.height!==H){cv.width=W;cv.height=H;}
 const key=cv.dataset.key||'';let o=idleBirds.get(key);if(!o||o.di!==di){o={di,c:makeChicken(0,di),t0:now};idleBirds.set(key,o);}
 const g=cv.getContext('2d');g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,W,H);
 const c=o.c,F=D.frames.idle||{},Hh=F.h||62,Wd=F.w||Hh,k=Math.min(1,(now-o.t0)/.55),pop=k<1?Math.max(.01,easeBack(k)):1,Hb=Math.min(H,W*1.45),sc=Hb*.8/66*(IDLE_K[D.name]||1)*pop,gy=H*.93;
 // cada hoja trae su propio margen bajo los pies y a los lados: se mide el contorno real del ave y se alinea por él
 const m=idleBox(di,c),face=cv.dataset.face==='-1'?-1:1,ox=m?-face*m.cx*sc:0,oy=m?-m.bot*sc:0;
 g.fillStyle='rgba(0,0,0,.4)';g.beginPath();g.ellipse(W/2,gy,Math.max(1,Wd*sc*.42),Math.max(1,Wd*sc*.09),0,0,Math.PI*2);g.fill();
 c.st='idle';c.anim=now;c._rst='idle';c._rt0=clock;c.face=cv.dataset.face==='-1'?-1:1;c.x=IDLE_OFF;c.y=-R;
 const sv=ctx;ctx=g;try{ctx.save();ctx.translate(W/2+ox,gy+oy);ctx.scale(sc,sc);ctx.translate(-IDLE_OFF,0);drawChicken(c);ctx.restore();}
 catch(err){if(!idleErr){idleErr=true;console.warn('[menú] no se pudo dibujar el ave',D.name,err);}}finally{ctx=sv;}}
function idleLoop(now){requestAnimationFrame(idleLoop);if(ov.classList.contains('hide')||!['lobby','shop','room','online'].includes(curPanel))return;
 const t=now/1000;for(const cv of panels[curPanel].querySelectorAll('canvas[data-bird]'))if(cv.offsetParent!==null)drawIdleCanvas(cv,t);}
requestAnimationFrame(idleLoop);


/* ---------- pantallas propias de escenario y perseguidor (se abren desde la selección de personajes) ---------- */
// perseguidores desbloqueados: se guardan en el navegador al ganar un nivel que trae a ese perseguidor
const chUnlocked=new Set((()=>{try{const v=JSON.parse(localStorage.getItem('rrr.chUnlocked')||'[]');return Array.isArray(v)?v.filter(k=>CHASERS[k]):[];}catch(e){return[];}})());
function unlockChaser(k){if(!CHASERS[k]||chUnlocked.has(k))return;chUnlocked.add(k);try{localStorage.setItem('rrr.chUnlocked',JSON.stringify([...chUnlocked]));}catch(e){}
 pop(cam.x,cam.y-140,'¡Perseguidor desbloqueado: '+CHASERS[k].name+'!','#ffcf3f');}
const CH_PICK=[['nivel','Del nivel','📜','El perseguidor que trae cada subnivel.'],['granjero'],['esposa'],['trabajador'],['gato'],['perro'],['felino'],['perra'],['rastreador'],['sorpresa','Sorpresa','❓','Uno al azar cada vez que empieza el nivel.'],['ninguno','Ninguno','🚫','Sin perseguidor: para practicar el recorrido.']];
const chEff=(LV,key)=>LV.chaser; // el perseguidor no se elige: siempre el del nivel
// botón de empezar: el glifo del mando (Y, △ o X según la marca) si hay mando conectado y en uso; si no, la tecla
function runGlyph(){return RRPad.count>0&&RRPad.device==='pad'?RRPad.html(3):TOUCH_UI?'':`<span class="gl key">${esc(RRConfig.keyLabel((RRConfig.settings.keys.sys.ready||['KeyR'])[0]))}</span>`;}
const runHtml=txt=>`<span>${txt}</span>${runGlyph()}`;
function cfgLevelBtn(i){const l=LEVELS[i];return`<span class="cfgart" style="background-image:url(${LV_IMG(l)})"></span><span class="cfgtxt"><small>Escenario</small><b>${esc(l.sub)} · ${esc(l.name)}</b></span><span class="cfgchev" aria-hidden="true">›</span>`;}
function cfgChaserBtn(LV,key){const e=chEff(LV,key),K=CHASERS[e],o=CH_PICK.find(q=>q[0]===key)||CH_PICK[0];
 return`<span class="cfgart cfgface">${K?`<img src="${K.portrait}" alt="">`:`<i>${o[2]}</i>`}</span><span class="cfgtxt"><small>Perseguidor del nivel</small><b>${K?esc(K.name):esc(o[1])}</b></span><span class="cfgchev" aria-hidden="true">›</span>`;}
let pickCtx='local';
const pickState=()=>pickCtx==='room'?{level:room.level,chaser:room.chaser,team:room.players.map(p=>DEFS[p.char])}:{level:levelIdx,chaser:lobby.chaser,team:lobby.slots.slice(0,teamN()).map(q=>DEFS[q.char])};
function levelInfoHtml(i,team){const l=LEVELS[i];return`<img class="hero" src="${LV_IMG(l)}" alt=""><h3>${esc(l.sub)} · ${esc(l.name)}</h3><div class="who">${esc(l.scen)}</div>${needsHtml(l,team,l.chaser)}`;}
function chaserInfoHtml(key,LV){const e=CHASERS[key]?key:LV.chaser,K=CHASERS[e];
 const where=LEVELS.filter(l=>l.chaser===e).map(l=>l.sub).join(', '),here=LV.chaser===e?`<p><b>Te persigue en este nivel (${esc(LV.sub)}).</b></p>`:'';
 if(!chUnlocked.has(e))return`<h3>???</h3><div class="who">Perseguidor bloqueado</div>${here}<p>${where?'Pasa el nivel '+esc(where)+' para desbloquearlo.':'Aparece en escenarios que todavía no están disponibles.'}</p>`;
 return`<img class="port" src="${K.portrait}" alt=""><h3>${esc(K.name)}</h3><div class="who">${esc(K.title)}${where?' · sale en '+where:''}</div>${here}<p>${esc(K.desc)}</p><p><i>Cómo contrarrestarlo:</i> ${esc(K.counter)}</p>`;}
function renderPick(which){const st=pickState(),LV=LEVELS[st.level];
 if(which==='level'){$('pickLvlGrid').innerHTML=LEVELS.map((l,i)=>{const K=CHASERS[l.chaser];return`<button type="button" class="lvbig${i===st.level?' on':''}" data-l="${i}" aria-pressed="${i===st.level}"><span class="art" style="background-image:url(${LV_IMG(l)})"></span><img class="ch" src="${K.portrait}" alt="" title="Lo persigue ${esc(K.name)}"><span class="txt"><small>${esc(l.sub)} · Escenario ${l.esc}</small>${esc(l.name)}</span></button>`;}).join('');
  $('pickLvlInfo').innerHTML=levelInfoHtml(st.level,st.team);}
 else{const cur=LV.chaser;$('pickChGrid').innerHTML=Object.keys(CHASERS).map(key=>{const K=CHASERS[key],open=chUnlocked.has(key);
   return`<button type="button" class="chbig${key===cur?' on':''}${open?'':' locked'}" data-v="${key}" aria-pressed="${key===cur}"><span class="face">${open?`<img src="${K.portrait}" alt="">`:'<i>?</i>'}</span><span class="txt">${open?`<small>${esc(K.title)}</small>${esc(K.name)}`:'<small>Bloqueado</small>???'}</span></button>`;}).join('');
  $('pickChInfo').innerHTML=chaserInfoHtml(cur,LV);}}
function openPick(which,ctx){if(ctx==='room'&&netRole()!=='host')return;pickCtx=ctx;renderPick(which);show(which==='level'?'pickLevel':'pickChaser');}
function pickDone(){const lv=curPanel==='pickLevel';show(pickCtx==='room'?'room':'lobby');if(pickCtx==='room')renderRoom();else renderLobby();
 setTimeout(()=>refocus(pickCtx==='room'?(lv?'#roomCfgLevel':'#roomCfgChaser'):(lv?'#cfgLevel':'#cfgChaser')),60);}
function pickSet(which,v){if(which!=='level')return; // la galería de perseguidores es solo para ver
 if(pickCtx==='room'){room.level=v;broadcastLobby();}else levelIdx=v;}
$('pickLvlGrid').addEventListener('click',e=>{const b=e.target.closest('button[data-l]');if(!b)return;pickSet('level',+b.dataset.l);RRAudio.blip('ok');pickDone();});
$('pickChGrid').addEventListener('click',e=>{const b=e.target.closest('button[data-v]');if(!b)return;RRAudio.blip('ok');$('pickChInfo').innerHTML=chaserInfoHtml(b.dataset.v,LEVELS[pickState().level]);}); // solo muestra la ficha
for(const ev of['focusin','mouseover']){
 $('pickLvlGrid').addEventListener(ev,e=>{const b=e.target.closest('button[data-l]');if(b)$('pickLvlInfo').innerHTML=levelInfoHtml(+b.dataset.l,pickState().team);});
 $('pickChGrid').addEventListener(ev,e=>{const b=e.target.closest('button[data-v]');if(b)$('pickChInfo').innerHTML=chaserInfoHtml(b.dataset.v,LEVELS[pickState().level]);});}
$('pickLevelBack').addEventListener('click',pickDone);$('pickChaserBack').addEventListener('click',pickDone);
$('lobbyBack').addEventListener('click',goBack);

/* ---------- carga y arranque de nivel ---------- */
const TIPS=['Camina hacia un compañero y pulsa agarrar para cargarlo; vuelve a pulsar agarrar (con dirección) para lanzarlo.','Empujar a un compañero: X (teclado izq.), Ctrl der. (teclado der.) o los gatillos del mando.','Caja reforzada: golpéenla dos a la vez. Un compañero lanzado cuenta doble.','Cluck y Clara vieron el cartel del «Gran Festival del Sancocho»: hay que salir de la granja antes del amanecer.','Don Ramiro acelera si su linterna los alumbra. Nugget y Yema anclados se esconden en su cascarón.','Firulais lo oye todo: caídas fuertes, tablas rotas y explosiones lo acercan.','Toby atrapa con su red: solo no te sueltas, ¡jalen todos la cuerda!','Zarpas salta hacia el ave que va más arriba.','Pisco y la Cabra avisan antes de embestir: salta por encima o ánclate.','Fara jala la cuerda desde las vigas: el contra-tirón del equipo la suelta.','Si uno cae, todos tiran: un ave anclada (abajo) aguanta a los que cuelgan.','Saltar todos a la vez llega más alto que saltar solo.','Cuando suenen los latidos, el perseguidor está encima: ¡huyan o distráiganlo!','El medidor de pasos dice si le ganan distancia o se les acerca.','Los nidos curan 25 % de sangre y recargan granadas, kunais y abrazos.','Si te atrapan, machaca saltar: tus vecinos pueden jalar la cuerda para soltarte.','El maíz cura 8 % de sangre compartida.'];
/* zona de la barra pintada en cada ilustración (px sobre 1376×768) */
const LOADART={1:[1024,688,1330,716],2:[986,694,1324,721],3:[1112,690,1322,718],4:[1040,702,1324,729]};
function loadLevel(after,dur){const LV=tutorial?tutLevel():LEVELS[levelIdx],n=LOADART[LV.esc]?LV.esc:1,src=LV_IMG(LV),r=LV.loadBar||LOADART[n],bx=$('loadBarBox');netMenu=false;
 $('loading').classList.toggle('painted',!!LV.painted);
 $('loadImg').src=src;$('loadBg').style.backgroundImage=`url(${src})`;
 Object.assign(bx.style,{left:r[0]/13.76+'%',top:r[1]/7.68+'%',width:(r[2]-r[0])/13.76+'%',height:(r[3]-r[1])/7.68+'%'});
 $('loadScen').textContent=LV.scen;$('loadName').textContent=(LV.sub?LV.sub+' · ':'')+LV.name;
 $('loadTip').textContent='Consejo: '+TIPS[Math.floor(Math.random()*TIPS.length)];$('loadBar').style.width='0';loadT=0;loadDur=dur||2.6;loadCb=after;show('loading');RRAudio.play('carga1');prefetchMatch(LV);}
// pide primero lo que la partida va a usar: las aves del equipo y el arte del subnivel
let loadNeed=null;
function prefetchMatch(LV){const ds=lobby.slots.slice(0,teamN()).map(q=>DEFS[q.char]).filter(Boolean);ds.forEach(ensureDef);if(LV)levelAssets(LV);
 const total=ds.reduce((a,d)=>a+framesOf(d).length,0)+(LV&&LV.g11?Object.keys(IMG11_).length+Object.keys(ANI11_).length:0);loadNeed={ds,total:Math.max(1,total)};}
const loadReady=()=>{if(!loadNeed)return 1;const left=loadNeed.ds.reduce((a,d)=>a+pendingOf(d),0)+g11Pending();return 1-left/loadNeed.total;};
function realStart(net){if(net)endTutorial(false);L=tutorial?tutLevel():LEVELS[levelIdx];levelAssets(L);resetDynamics();for(const sg of L.signs){sg._p=0;sg._c=undefined;sg._a=1;}cam.x=L.cps[0].x;cam.y=-200;buildTeam(!!net);meIdx=0;
 if(net){players.forEach((p,k)=>{const np=net.players[k];p.alias=np.alias;p.label=np.alias.slice(0,12);p.netId=np.id;
   if(netRole()==='host')p.dev=np.id==='host'?'local':'net:'+np.id;else p.dev=np.id===RRNet.myId?'local':'remote';
   if((netRole()==='host'&&np.id==='host')||(netRole()==='client'&&np.id===RRNet.myId))meIdx=k;});}
 else{const pr=RRConfig.active();if(pr&&players[0])players[0].label=pr.alias.slice(0,12);}
 cpIndex=0;deaths=0;playTime=0;best=0;blood=BLOOD_MAX;hurtFx=healFx=drainAcc=buffSpd=flapT=reelT=revealT=ropeExtT=zenT=equilT=0;banner=null;titleCard={title:(L.sub?L.sub+' · ':'')+L.name,sub:L.scen+' · Dificultad '+DK().name,t:0,dur:2.4};setupChaser();respawn(true);if(!tutorial&&!entry12Start(net))startTour();if(banner)banner.t=-2.2; // el grito del perseguidor entra después del nombre del nivel
 state='play';curPanel='';hideOv();RRAudio.play(L.music||'escenario1');}
function openPause(fromOptions){pauseView('main');syncOnlineButtons();$('btnTutSkip').classList.toggle('hide',!tutorial);$('btnTutStep').classList.toggle('hide',!tutorial);if(netRole()){netMenu=true;show('pause',true);$('pauseSub').textContent='La partida online sigue corriendo.';}
 else{show('pause');$('pauseSub').textContent='El gallinero espera.';}}
function resume(){if(netMenu){netMenu=false;curPanel='';hideOv();return;}state='play';curPanel='';hideOv();}
function toMenu(){if(netRole())return askLeaveRoom();chickens=[];P=null;renderTitle();show('title');}
function win(){if(netRole()==='client')return;
 if(tutorial){state='win';advT=3.2;setBanner('¡Ya saben jugar!','Ahora sí: ¡a escapar del gallinero! (nivel 1.1)',advT);RRAudio.blip('ok');return;}if(ED&&ED.testing)return ED.back('¡Llegaron a la meta!');state='win';unlockChaser(L.chaser);const title=L.goal.door?'¡Escaparon!':'¡Huevo de Oro!';
 // si quedan niveles no hay panel: cartel de victoria unos segundos y directo a la carga del siguiente
 if(levelIdx<LEVELS.length-1){const sub=fmtTime(playTime)+' · '+deaths+' caída'+(deaths===1?'':'s')+' · '+Math.ceil(blood)+' % de sangre'+g11Score();
  advT=2.6;setBanner(title,sub,advT);if(netRole()==='host')RRNet.broadcast({t:'end',kind:'next',title,text:sub});return;}
 const
 text=(L.sub?L.sub+' · ':'')+L.name+': '+(L.goal.door?'el gallinero escapó en ':'el gallinero llegó al Huevo de Oro en ')+fmtTime(playTime)+' con '+deaths+' caída'+(deaths===1?'':'s')+' y '+Math.ceil(blood)+' % de sangre'+g11Score()+(practice?' (modo práctica).':'.');
 endPanel('win',title,text,levelIdx<LEVELS.length-1);if(netRole()==='host')RRNet.broadcast({t:'end',kind:'win',title,text});}
function gameOver(){if(state!=='play'||netRole()==='client')return;if(ED&&ED.testing)return ED.back('Los atraparon');const who=P?P.K.name:'La granja';
 const text=who+' atrapó al gallinero en '+L.name+' ('+fmtTime(playTime)+', '+deaths+' caída'+(deaths===1?'':'s')+'). La sangre compartida llegó a 0 %.';
 endPanel('caught','¡Atrapados!',text,false);if(netRole()==='host')RRNet.broadcast({t:'end',kind:'caught',title:'¡Atrapados!',text});}
function endPanel(kind,title,text,canNext){netMenu=false;syncOnlineButtons();panels[kind].querySelector('h1').textContent=title;
 if(kind==='win'){$('winText').textContent=text;$('btnNext').classList.toggle('hide',!canNext||netRole()==='client');$('btnAgain').classList.toggle('hide',netRole()==='client');$('winWait').textContent=netRole()==='client'?'Esperando al anfitrión…':'';}
 else{$('caughtText').textContent=text;$('btnRetry').classList.toggle('hide',netRole()==='client');$('caughtWait').textContent=netRole()==='client'?'Esperando al anfitrión…':'';}
 show(kind);}
$('btnResume').addEventListener('click',resume);
$('btnTutSkip').addEventListener('click',()=>{if(tutorial)tutToLevel();});$('btnTutStep').addEventListener('click',tutSkipStep);
$('btnPauseOpt').addEventListener('click',()=>{optReturn='pause';renderOptions();show('options',!!netRole());});
/* pausa: vista principal o «Cómo se juega» (guía con los controles de cada dispositivo) */
function pauseView(v){const g=v==='guide';$('pauseMain').classList.toggle('hide',g);$('pauseGuide').classList.toggle('hide',!g);$('pauseTitle').textContent=g?'Cómo se juega':'Pausa';
 if(g)renderGuide();if(curPanel==='pause')setTimeout(()=>{if(curPanel==='pause')RRNav.first();},20);}
function renderGuide(){const M=RRConfig.settings.pad.map,K=RRConfig.settings.keys,S=K.sys,pads=RRPad.count>0,touch=TOUCH_UI&&!pads;
 const kb=(dev,a)=>((K[dev][a]||[]).map(c=>RRConfig.keyLabel(c)).join(' / ')||'—');
 const pd=a=>(M[a]&&M[a][0]!==undefined?RRPad.html(M[a][0]):'—');
 const now=pads?'mando':touch?'touch':'kb';
 const rows=[
  ['Moverse',kb('kb1','l')+' / '+kb('kb1','r'),kb('kb2','l')+' / '+kb('kb2','r'),RRPad.html(14)+RRPad.html(15),'◀ ▶'],
  ['Saltar (mantén para aletear)',kb('kb1','jump'),kb('kb2','jump'),pd('jump'),'Saltar'],
  ['Anclarse / bajar (en paredes y perchas)',kb('kb1','down'),kb('kb2','down'),pd('down'),'Anclar'],
  ['Empujar a un compañero',kb('kb1','push'),kb('kb2','push'),M.push&&M.push[0]!==undefined?RRPad.html(M.push[0]):'—','Empujar'],
  ['Golpear (rompe tablas y cajas)',kb('kb1','hit'),kb('kb2','hit'),pd('hit'),'Golpe'],
  ['Habilidad 1 del ave',kb('kb1','ab'),kb('kb2','ab'),pd('ab'),'Habilidad'],
  ['Habilidad 2 del ave',kb('kb1','ab2'),kb('kb2','ab2'),pd('ab2'),'Hab. 2'],
  ['Cambiar de ave',kb('kb1','prev')+' / '+kb('kb1','next'),kb('kb2','prev')+' / '+kb('kb2','next'),RRPad.html(M.prev[0])+RRPad.html(M.next[0]),'Ave ‹ ›'],
  ['Pausa',(S.pause||[]).map(c=>RRConfig.keyLabel(c)).join(' / '),'—',pd('pause'),'—']];
 const th=(k,t)=>`<th class="${now===k?'cur':''}">${t}</th>`,td=(k,v)=>`<td class="${now===k?'cur':''}">${v}</td>`;
 const tab=`<table class="gtab"><thead><tr><th>Acción</th>${th('kb','Teclado (WASD)')}${th('kb','Teclado (flechas)')}${th('mando','Mando')}${th('touch','Pantalla táctil')}</tr></thead><tbody>`+
  rows.map(r=>`<tr><th scope="row">${esc(r[0])}</th>${td('kb',esc(r[1]))}${td('kb',esc(r[2]))}${td('mando',r[3])}${td('touch',esc(r[4]))}</tr>`).join('')+'</tbody></table>';
 const dev=pads?'un mando conectado':touch?'pantalla táctil':'teclado';
 $('guideBody').innerHTML=`<h3>Objetivo</h3><p>Lleguen juntos a la meta (la puerta o el Huevo de Oro) antes de que el perseguidor los atrape.</p>
 <p>La sangre es compartida: cada golpe o caída la baja. Si llega a 0 %, la partida termina.</p>
 <p>Los nidos de control guardan tu avance: si caes, vuelves al último nido que pasaste.</p>
 <h3>Controles</h3><p class="fine">Estás usando <b>${dev}</b>. La columna resaltada es la que te sirve ahora.</p>${tab}`;}
$('btnGuide').addEventListener('click',()=>pauseView('guide'));
$('btnGuideBack').addEventListener('click',()=>pauseView('main'));
const again=()=>{if(netRole()==='host')hostStart();else loadLevel(()=>realStart(),1.4);};
$('btnAgain').addEventListener('click',again);$('btnRetry').addEventListener('click',again);
function advanceLevel(){advT=0;if(tutorial){tutToLevel();return;}levelIdx=Math.min(LEVELS.length-1,levelIdx+1);if(netRole()==='host'){room.level=levelIdx;hostStart();}else{renderLobby();loadLevel(()=>realStart());}}
$('btnNext').addEventListener('click',advanceLevel);
for(const id of['btnMenu1','btnMenu2','btnMenu3'])$(id).addEventListener('click',toMenu);

/* ---------- confirmar antes de salir, volver a la sala y reconectar ---------- */
let confirmCtx=null;
function askConfirm(title,text,yes,no,onYes){confirmCtx={prev:curPanel,onYes};if(netRole())netMenu=true;
 $('confirmTitle').textContent=title;$('confirmText').textContent=text;$('confirmYes').textContent=yes||'Salir';$('confirmNo').textContent=no||'Quedarme';show('confirm',true);}
function closeConfirm(yes){const c=confirmCtx;if(!c)return;confirmCtx=null;
 if(yes){if(c.onYes)c.onYes();return;}
 show(c.prev,true);if(c.prev==='room'||c.prev==='win'||c.prev==='caught')netMenu=false;}
$('confirmYes').addEventListener('click',()=>closeConfirm(true));$('confirmNo').addEventListener('click',()=>closeConfirm(false));
function askLeaveRoom(){const host=netRole()==='host';
 askConfirm('¿Abandonar la sala?',host?'Eres el anfitrión: si sales, la sala se cierra para todos los jugadores.':'Saldrás de la sala '+(RRNet.code||'')+' y de la partida. Para volver tendrás que entrar de nuevo con el código.','Sí, salir','Quedarme',()=>leaveRoom());}
/* todos vuelven a la pantalla de la sala (la sala sigue abierta) */
function toRoomLocal(msg){chickens=[];P=null;netMenu=false;advT=0;confirmCtx=null;room.started=false;for(const p of room.players)if(p.id!=='host')p.ready=false;
 RRAudio.play('escenario1');show('room');renderRoom();$('roomNote').textContent=msg||'';}
function hostToRoom(msg){if(netRole()!=='host')return;room.started=false;for(const p of room.players)if(p.id!=='host')p.ready=false;RRNet.broadcast({t:'toRoom',msg:msg||''});toRoomLocal(msg);broadcastLobby();}
function syncOnlineButtons(){const on=!!netRole(),host=netRole()==='host';for(const id of['btnMenu2','btnMenu3'])$(id).textContent=on?'Salir de la sala':'Menú principal';
 $('btnMenu1').innerHTML='<span class="pico" aria-hidden="true">'+(on?'🚪':'🏠')+'</span>'+(on?'Salir de la sala':'Menú principal');
 $('btnRoom2').classList.toggle('hide',!on);$('btnRoom3').classList.toggle('hide',!on);$('btnRoomP').classList.toggle('hide',!host);}
$('btnRoomP').addEventListener('click',()=>askConfirm('¿Volver a la sala?','La partida termina para todos los jugadores y vuelven a la sala.','Sí, volver','Seguir jugando',()=>hostToRoom()));
for(const id of['btnRoom2','btnRoom3'])$(id).addEventListener('click',()=>{if(netRole()==='host')hostToRoom();else toRoomLocal();});
/* si se pierde la conexión con el anfitrión se intenta volver a la sala varias veces antes de rendirse */
let reconn=null,rejoined=false;
function startReconnect(){const code=RRNet.code;if(!code){leaveRoom('Se perdió la conexión con la sala.');return;}
 RRVoice.disable();reconn={code,tries:0,cancel:false};netMenu=true;show('reconnect',true);
 const attempt=async()=>{const r=reconn;if(!r||r.cancel)return;r.tries++;$('reconText').textContent='Se perdió la conexión con la sala '+code+'. Intento '+r.tries+' de 5…';
  try{await RRNet.join(code);if(reconn!==r||r.cancel){RRNet.leave();return;}rejoined=true;reconn=null;room.players=[];
   RRNet.toHost({t:'hello',v:RRNet.VERSION,alias:myAlias(),cty:myCty(),char:onlineChar(),tok:netTok,fc:myFc()});$('reconText').textContent='Conectado. Volviendo a la sala…';}
  catch(err){if(!reconn||r.cancel)return;if(r.tries>=5){reconn=null;leaveRoom('No se pudo volver a la sala '+code+'. Puede que el anfitrión la haya cerrado.');}else setTimeout(attempt,2500);}};
 attempt();}
function cancelReconnect(){if(reconn)reconn.cancel=true;reconn=null;leaveRoom();}
$('reconCancel').addEventListener('click',cancelReconnect);

/* ---------- online: salas P2P ---------- */
const room={players:[],level:0,chaser:'nivel',practice:false,diff:'medio',started:false,hostAlias:''};
const myAlias=()=>{const p=RRConfig.active();return p?p.alias:'Invitado';};
const myCty=()=>{const p=RRConfig.active();return p&&cleanCty(p.country)||null;};
/* código de amigo de la cuenta propia: viaja en la sala para poder agregar al jugador como amigo desde la lobby */
const myFc=()=>{const p=RRConfig.active();return p?RRConfig.friendCode(p.id):null;};
const cleanFc=c=>typeof c==='string'&&/^[A-HJ-NP-Z2-9]{6}$/.test(c)?c:null;
const myFav=()=>{const p=RRConfig.active();return p&&owns(p.fav)?p.fav:2;};
// ficha por navegador: si el mismo navegador entra otra vez a la sala, reemplaza su entrada en vez de sumar otra
const netTok=(()=>{let t=null;try{t=localStorage.getItem('rrr.netTok');if(!t||!/^[a-z0-9]{8,24}$/.test(t)){t=(Math.random().toString(36).slice(2)+Date.now().toString(36)).slice(0,16);localStorage.setItem('rrr.netTok',t);}}catch(e){t=t||Math.random().toString(36).slice(2,14);}return t;})();
const seenAt={};let sweepT=0,pingT=0;
function netSweep(dt){if(netRole()==='host'){sweepT-=dt;if(sweepT>0)return;sweepT=1;const now=performance.now();
  for(const p of room.players.slice())if(p.id!=='host'&&now-(seenAt[p.id]||now)>8000){RRNet.kick(p.id);removePlayer(p.id);}} // sin señales 8 s: fuera
 else if(netRole()==='client'){pingT-=dt;if(pingT<=0){pingT=2;RRNet.toHost({t:'ping'});}}}
const intIn=(v,a,b)=>Number.isInteger(v)&&v>=a&&v<=b?v:null;
const cleanNetAlias=s=>{const a=RRConfig.cleanAlias(s).replace(/[^\p{L}\p{N} _.\-]/gu,'').slice(0,16);return a.length>=3?a:'Ave';};
/* ---------- jugar online: pestañas de pantalla completa (la misma estructura que el juego local) ---------- */
const HUB_ORDER=['lobby','aves','opciones'],hubTab={online:'lobby',room:'lobby'};
function setHubPane(root,t,dir,focus){const r=$(root);if(!r)return;hubTab[root]=t;
 for(const b of r.querySelectorAll('.hubtabs button[data-tab]'))b.setAttribute('aria-selected',String(b.dataset.tab===t));
 for(const pn of r.querySelectorAll(':scope > .hubpane'))pn.classList.toggle('hide',pn.dataset.pane!==t);
 const pane=r.querySelector(`:scope > .hubpane[data-pane="${t}"]`);if(pane){pane.style.setProperty('--dx',(dir<0?-26:26)+'px');pane.style.animation='none';void pane.offsetWidth;pane.style.animation='';}
 if(t==='aves'&&root==='online')renderOnRoster();
 if(focus)setTimeout(()=>refocus(`#${root} .hubtabs [data-tab="${t}"]`),30);}
function cycleHubTab(root,d){const t=HUB_ORDER[(HUB_ORDER.indexOf(hubTab[root])+d+3)%3];setHubPane(root,t,d,true);RRAudio.blip();}
for(const root of['online','room'])document.querySelector(`#${root} .hubtabs`).addEventListener('click',e=>{const b=e.target.closest('button[data-tab]');if(!b)return;setHubPane(root,b.dataset.tab);refocus(`#${root} .hubtabs [data-tab="${b.dataset.tab}"]`);});
let onlinePick=null; // ave que el jugador elige antes de crear o unirse a una sala
const onlineChar=()=>onlinePick!==null&&owns(onlinePick)?onlinePick:myFav();
function showOnBird(k){$('onShowCv').dataset.bird=k;$('onBirdInfo').innerHTML=birdInfoHtml(DEFS[k],'room');}
function renderOnRoster(){const k=onlineChar();$('onRoster').innerHTML=rosterHtml(k,x=>`data-c="${x}"`,null,null);showOnBird(k);}
$('onRoster').addEventListener('click',e=>{const b=e.target.closest('button[data-c]');if(!b)return;const c=+b.dataset.c;
 if(!owns(c)){showOnBird(c);RRAudio.blip('back');return;}onlinePick=c;renderOnRoster();RRAudio.blip('ok');refocus(`#onRoster [data-c="${c}"]`);});
for(const ev of['focusin','mouseover'])$('onRoster').addEventListener(ev,e=>{const b=e.target.closest('button[data-c]');if(b&&+$('onShowCv').dataset.bird!==+b.dataset.c)showOnBird(+b.dataset.c);});
$('onLvlGrid').addEventListener('click',e=>{const b=e.target.closest('button[data-l]');if(!b)return;levelIdx=+b.dataset.l;RRAudio.blip('ok');renderOnlineLevels();refocus(`#onLvlGrid [data-l="${levelIdx}"]`);});
function renderOnlineLevels(){$('onLvlGrid').innerHTML=LEVELS.map((l,i)=>lvCardHtml(l,i,levelIdx)).join('');const LV=LEVELS[levelIdx];$('onSum').innerHTML=`<span><img src="${LV_IMG(LV)}" alt="">${esc(LV.sub)} · ${esc(LV.name)}</span>`;}
function renderOnline(){$('onlineWho').textContent=myAlias();$('onlineNote').textContent='';renderOnlineLevels();setHubPane('online','lobby');renderOnRoster();}
$('onlineBack').addEventListener('click',goBack);
async function createRoom(){const code=await RRNet.host();Object.assign(room,{players:[{id:'host',alias:myAlias(),cty:myCty(),char:onlineChar(),ready:true,fc:myFc()}],level:levelIdx,chaser:'nivel',practice:false,diff:diffKey,started:false,hostAlias:myAlias()});
 show('room');setHubPane('room','lobby');renderRoom();$('roomNote').textContent='Sala '+code+' creada. Invita a tus amigos con ＋ o pásales el código.';return code;}
$('onCreate').addEventListener('click',async()=>{$('onlineNote').textContent='Creando sala…';
 try{await createRoom();}catch(err){$('onlineNote').textContent=err.message||String(err);}});
/* unirse a una sala (por código o por invitación de un amigo): pantalla de carga hasta que llega la lista de la sala */
let joinTry=null,joinAnimT=0;
function joinAnim(on){clearInterval(joinAnimT);if(!on)return;let i=0;const im=$('joinImg');joinAnimT=setInterval(()=>{i=(i+1)%6;im.src='sprites/nugget/nugget_gesto_'+(i+1)+'.png';},130);}
for(let i=1;i<=6;i++)loadImg('sprites/nugget/nugget_gesto_'+i+'.png'); // precarga: la animación no parpadea
function joinFail(t,msg){if(joinTry!==t)return;joinTry=null;joinAnim(false);RRNet.leave();
 if(t.from==='invite'){show('title');friendToast(msg);}else{renderOnline();show('online');$('onlineNote').textContent=msg;}RRAudio.blip('bad');}
async function joinRoom(code,from){code=RRNet.normCode(code);if(joinTry)return;
 if(netRole()){if(from==='invite')friendToast('Ya estás en una sala: sal de ella para unirte a otra.');return;}
 const t=joinTry={code,from};$('joining').classList.remove('bad');$('joinTitle').textContent=from==='invite'?'Uniéndose a la partida…':'Uniéndose a la sala…';
 $('joinCode').textContent=code?'SALA '+code:'';$('joinText').textContent='Conectando con el servidor…';show('joining');joinAnim(true);
 RRNet.on('status',m=>{if(joinTry===t)$('joinText').textContent=m;});
 try{await RRNet.join(code);if(joinTry!==t)return;room.players=[];room.started=false;rejoined=false;
  $('joinText').textContent='Conectado. Esperando al anfitrión…';
  RRNet.toHost({t:'hello',v:RRNet.VERSION,alias:myAlias(),cty:myCty(),char:onlineChar(),tok:netTok,fc:myFc()});
  t.to=setTimeout(()=>joinFail(t,'El anfitrión no respondió. Prueba de nuevo.'),20000);}
 catch(err){joinFail(t,err.message||String(err));}}
function joinDone(){if(!joinTry)return;clearTimeout(joinTry.to);joinTry=null;joinAnim(false);}
$('joinCancel').addEventListener('click',()=>{const t=joinTry;if(!t)return;clearTimeout(t.to);joinTry=null;joinAnim(false);RRNet.leave();if(t.from==='invite')show('title');else{renderOnline();show('online');}});
$('onJoin').addEventListener('click',()=>{const code=RRNet.normCode($('codeIn').value);if(code.length!==5){$('onlineNote').textContent='El código tiene 5 letras o números.';return;}joinRoom(code,'code');});
$('codeIn').addEventListener('input',e=>{e.target.value=RRNet.normCode(e.target.value);});
let leavingRoom=false;
function leaveRoom(msg){if(joinTry){joinFail(joinTry,msg||'No se pudo entrar a la sala.');return;}leavingRoom=true;if(reconn){reconn.cancel=true;reconn=null;}confirmCtx=null;rejoined=false;RRVoice.disable();vozSent='';RRNet.leave();leavingRoom=false;room.players=[];room.started=false;netMenu=false;for(const k in netIns)delete netIns[k];for(const k in clientIn.c)clientIn.c[k]=0;chickens=[];P=null;meIdx=0;renderOnline();show('online');if(msg)$('onlineNote').textContent=msg;}
$('roomLeave').addEventListener('click',()=>leaveRoom());
$('roomPlayers').addEventListener('click',e=>{const f=e.target.closest('[data-fadd]'),m=e.target.closest('[data-mute]');
 if(f){const r=RRAmigos.request((f.dataset.fname||'Jugador')+'#'+f.dataset.fadd);$('roomNote').textContent=r.msg;renderRoom();}
 else if(m){const id=m.dataset.mute;RRVoice.setMuted(id,!RRVoice.isMuted(id));renderRoom();}});
$('roomCopy').addEventListener('click',()=>{const c=RRNet.code||'';if(navigator.clipboard)navigator.clipboard.writeText(c).then(()=>{$('roomNote').textContent='Código '+c+' copiado.';}).catch(()=>{$('roomNote').textContent='Código: '+c;});});
function lobbyMsg(){return{t:'lobby',players:room.players.map(p=>({id:p.id,alias:p.alias,cty:p.cty||null,char:p.char,ready:p.ready,v:p.voz?1:0,m:p.mic===false?0:1,fc:p.fc||null})),level:room.level,chaser:room.chaser,practice:room.practice,diff:room.diff,started:room.started};}
function broadcastLobby(){if(netRole()!=='host')return;RRNet.broadcast(lobbyMsg());if(curPanel==='room')renderRoom();voiceRoster();}
function freeChar(want){const used=new Set(room.players.map(p=>p.char));if(!used.has(want))return want;for(const k of[...FREE_BIRDS,...DEFS.keys()])if(!used.has(k))return k;return want;}
function uniqueAlias(a){let n=a,k=2;while(room.players.some(p=>p.alias.toLowerCase()===n.toLowerCase()))n=a.slice(0,13)+' '+(k++);return n;}
function hostMsg(id,d){
 seenAt[id]=performance.now();if(d.t==='ping')return;
 if(d.t==='hello'){const tok=typeof d.tok==='string'&&/^[a-z0-9]{8,24}$/.test(d.tok)?d.tok:null;
  if(tok&&tok===netTok){RRNet.send(id,{t:'full',why:'Ya estás en esta sala como anfitrión (otra pestaña).'});return;}
  // el mismo navegador reconectando: se quita la entrada vieja antes de aceptar la nueva
  if(tok)for(const q of room.players.filter(q=>q.tok===tok&&q.id!==id)){RRNet.kick(q.id);removePlayer(q.id);}
  if(room.players.some(p=>p.id===id))return;if(room.players.length>=RRNet.MAX_PLAYERS){RRNet.send(id,{t:'full'});return;}
  const ch=freeChar(intIn(d.char,0,DEFS.length-1)??2);room.players.push({id,alias:uniqueAlias(cleanNetAlias(d.alias)),cty:cleanCty(d.cty),char:ch,ready:false,tok,fc:cleanFc(d.fc)});
  RRNet.send(id,{t:'welcome',id,hostAlias:room.hostAlias});broadcastLobby();return;}
 const p=room.players.find(q=>q.id===id);if(!p)return;
 if(d.t==='pick'){const ch=intIn(d.char,0,DEFS.length-1);if(ch!==null&&!room.players.some(q=>q!==p&&q.char===ch)){p.char=ch;p.ready=false;}broadcastLobby();}
 else if(d.t==='ready'){p.ready=!!d.v;broadcastLobby();}
 else if(d.t==='voz'){p.voz=!!d.on;p.mic=d.mic!==false;broadcastLobby();}
 else if(d.t==='in'){let n=netIns[id];
  // primer mensaje de este cliente: sus contadores pueden venir de una sala anterior, se toman como punto de partida
  if(!n){n=netIns[id]={c:{jp:0,ap:0,ab:0,ab2:0,pu:0,hit:0,next:0,prev:0},s:{jp:0,ap:0,ab:0,ab2:0,pu:0,hit:0,next:0,prev:0}};
   if(d.c&&typeof d.c==='object')for(const k in n.c){const v=d.c[k];if(Number.isInteger(v)&&v>=0)n.c[k]=n.s[k]=v;}}n.l=!!d.l;n.r=!!d.r;n.jh=!!d.jh;n.dh=!!d.dh;
  if(d.c&&typeof d.c==='object')for(const k in n.c){const v=d.c[k];if(Number.isInteger(v)&&v>=n.c[k]&&v-n.c[k]<60)n.c[k]=v;}
  const sel=intIn(d.sel,0,5);if(sel!==null&&state==='play'){const pl=players.find(q=>q.dev==='net:'+id);if(pl)selectFor(pl,sel);}}
 else if(d.t==='bye')removePlayer(id);}
function removePlayer(id){if(!room.players.some(p=>p.id===id))return;const p=room.players.find(q=>q.id===id);room.players=room.players.filter(q=>q.id!==id);delete netIns[id];
 const pl=players.find(q=>q.dev==='net:'+id);if(pl){pl.dev='none';pl.label=(pl.label||'')+' ✕';}
 if(state==='play'||state==='win'||state==='caught')pop(cam.x,cam.y-120,p.alias+' salió de la sala','#ffb3a3');broadcastLobby();
 // si ya no queda ningún invitado, el anfitrión vuelve a la sala en vez de seguir solo en la partida
 if(netRole()==='host'&&room.players.length===1&&(state==='play'||state==='win'||state==='caught'))
  setTimeout(()=>{if(netRole()==='host'&&room.players.length===1&&(state==='play'||state==='win'||state==='caught'))hostToRoom('Todos los jugadores salieron: volviste a la sala.');},1800);}
function resolveChaser(key,lv){const e=chEff(LEVELS[lv],key);if(e==='sorpresa'){const ks=Object.keys(CHASERS);return ks[Math.floor(Math.random()*ks.length)];}return e;}
function hostStart(){if(netRole()!=='host')return;room.started=true;levelIdx=room.level;
 const cfg={t:'start',level:room.level,chaser:resolveChaser(room.chaser,room.level),practice:room.practice,diff:room.diff,players:room.players.map(p=>({id:p.id,alias:p.alias,char:p.char}))};
 RRNet.broadcast(cfg);beginOnline(cfg);}
function beginOnline(cfg){const lv=intIn(cfg.level,0,LEVELS.length-1);if(lv===null||!Array.isArray(cfg.players)||!cfg.players.length)return;
 levelIdx=lv;room.started=true;practice=!!cfg.practice;setDiff(DIFF[cfg.diff]?cfg.diff:'medio',false);lobby.chaser=CHASERS[cfg.chaser]||cfg.chaser==='ninguno'?cfg.chaser:'nivel';
 const list=cfg.players.slice(0,6).map(p=>({id:String(p.id),alias:cleanNetAlias(p.alias),char:intIn(p.char,0,DEFS.length-1)??2}));
 lobby.count=list.length;list.forEach((p,k)=>{lobby.slots[k].char=p.char;});
 loadLevel(()=>realStart({players:list}));}
RRNet.on('msg',(from,d)=>{if(netRole()==='host')hostMsg(from,d);else clientMsg(d);});
RRNet.on('leave',id=>{if(netRole()==='host')removePlayer(id);});
RRNet.on('hostLost',()=>{if(joinTry){joinFail(joinTry,'Se cortó la conexión con la sala.');return;}if(netRole()==='client'&&!reconn&&!leavingRoom)startReconnect();});
RRNet.on('error',msg=>{if(curPanel==='room')$('roomNote').textContent=msg;});
function clientMsg(d){switch(d.t){
 case 'welcome':room.hostAlias=cleanNetAlias(d.hostAlias);break;
 case 'lobby':if(!Array.isArray(d.players))return;room.players=d.players.slice(0,6).map(p=>({id:String(p.id),alias:cleanNetAlias(p.alias),cty:cleanCty(p.cty),char:intIn(p.char,0,DEFS.length-1)??2,ready:!!p.ready,voz:!!p.v,mic:p.m!==0,fc:cleanFc(p.fc)}));
  room.level=intIn(d.level,0,LEVELS.length-1)??0;room.chaser=typeof d.chaser==='string'?d.chaser:'nivel';room.practice=!!d.practice;room.diff=DIFF[d.diff]?d.diff:'medio';
  if(rejoined){rejoined=false;toRoomLocal('Volviste a la sala'+(d.started?': hay una partida en curso, entrarás cuando termine.':'.'));voiceRoster();break;}
  joinDone();if(state==='menu'&&curPanel!=='room')show('room');if(curPanel==='room')renderRoom();voiceRoster();break;
 case 'start':beginOnline(d);break;
 case 'toRoom':toRoomLocal(String(d.msg||''));break;
 case 'snap':if(state==='play')applySnap(d);break;
 case 'end':if(state!=='play'&&state!=='win')break; // quien espera en la sala no ve el final de una partida ajena
  if(d.kind==='next'||d.kind==='win')unlockChaser(L.chaser);
  if(d.kind==='next'){state='win';advT=2.6;setBanner(String(d.title||''),String(d.text||''),advT);break;}
  if(d.kind==='win'||d.kind==='caught')endPanel(d.kind,String(d.title||''),String(d.text||''),false);break;
 case 'rumble':for(const gp of(navigator.getGamepads?[...navigator.getGamepads()]:[])){const a=gp&&gp.vibrationActuator;if(a&&a.playEffect&&RRConfig.settings.pad.vibra)a.playEffect('dual-rumble',{duration:+d.ms||200,strongMagnitude:Math.min(1,+d.str||.5),weakMagnitude:.3}).catch(()=>{});}break;
 case 'full':leaveRoom(d.why||'La sala está llena.');break;
 case 'badver':leaveRoom('Tu versión del juego no coincide con la del anfitrión.');break;
 case 'bye':leaveRoom('El anfitrión cerró la sala.');break;}}
function renderRoom(){$('roomPlayers').dataset.n=Math.max(1,room.players.length);const host=netRole()==='host';$('roomCode').textContent=RRNet.code||'';
 $('roomSub').textContent=host?'Eres el anfitrión: tu equipo simula la partida. Comparte el código con tus amigos.':'Sala de '+(room.hostAlias||'tu amigo')+'. Elige tu ave y marca que estás listo.';
 const ul=$('roomPlayers');ul.textContent='';const myId=host?'host':RRNet.myId;
 room.players.forEach((p,i)=>{const li=document.createElement('li');li.className='ped rstage';li.style.setProperty('--pc',PCOLORS[i]);li.dataset.pid=p.id;
  const me=p.id===myId,ready=p.ready||p.id==='host',isHost=p.id==='host';
  // acciones: agregar como amigo (si trae su código) y silenciar su voz solo para mí
  const pid=RRNet.peerIdOf(p.id),isF=!!p.fc&&RRAmigos.lists().friends.some(f=>f.code===p.fc);
  const acts=(!me&&p.fc?(isF?'<span class="pfr">✓ Ya es tu amigo</span>':`<button type="button" class="alt" data-fadd="${esc(p.fc)}" data-fname="${esc(p.alias)}">＋ Agregar amigo</button>`):'')+
    (!me&&pid&&p.voz?`<button type="button" class="alt" data-mute="${esc(pid)}">${RRVoice.isMuted(pid)?'🔊 Escuchar':'🔇 Silenciar'}</button>`:'');
  li.innerHTML=`<div class="pedtag"><b>${isHost?'Host':'J'+(i+1)}</b>${flagHtml(p.cty)}${esc(p.alias)}${me?' (tú)':''}</div><div class="pedbird"><canvas data-bird="${p.char}" data-key="rs${i}" data-face="${i%2?-1:1}"></canvas></div><i class="pedbase" aria-hidden="true"></i><div class="pedname">${esc(DEFS[p.char].name)}<small class="st${ready?' ok':''}">${isHost?'anfitrión':ready?'listo':'eligiendo'}</small></div>${p.voz?`<span class="vbadge" title="${p.mic===false?'Chat de voz con el micrófono silenciado':'Chat de voz activado'}">${p.mic===false?'🔇':'🎧'}</span>`:''}${acts?`<div class="pacts">${acts}</div>`:''}`;
  ul.append(li);});
 // casillas libres: invitar a un amigo directo al equipo (abre la lista de amigos con su botón Invitar)
 const libres=Math.min(RRNet.MAX_PLAYERS-room.players.length,Math.max(0,4-room.players.length)||1);
 if(room.players.length<RRNet.MAX_PLAYERS)for(let i=0;i<libres;i++){const li=document.createElement('li');li.className='ped rstage pedfree';
  li.innerHTML='<div class="pedtag pedghost" aria-hidden="true"></div><button type="button" class="pedbird pedinv" data-invslot="1" aria-label="Invitar amigo"><span class="huevo"><b aria-hidden="true">＋</b><span>Invitar<br>amigo</span></span></button><i class="pedbase" aria-hidden="true"></i><div class="pedname" aria-hidden="true">&nbsp;<small class="st">&nbsp;</small></div>';ul.append(li);}
 $('roomPlayers').dataset.n=Math.max(1,ul.children.length);
 const meRoom=room.players.find(p=>p.id===myId);$('roomShowCv').dataset.bird=meRoom?meRoom.char:2;
 $('roomSum').innerHTML=`<span>${esc(LEVELS[room.level].sub)} · ${esc(LEVELS[room.level].name)}</span><span>${room.players.length} jugador${room.players.length===1?'':'es'}</span>`;
 renderVoice();
 const LV=LEVELS[room.level];
 $('roomCfgLevel').innerHTML=cfgLevelBtn(room.level);$('roomCfgChaser').innerHTML=cfgChaserBtn(LV,room.chaser);
 for(const id of['roomCfgLevel','roomCfgChaser'])$(id).disabled=!host;$('roomPractice').checked=room.practice;$('roomPractice').disabled=!host;renderDiff('roomDiff','roomDiffNote',room.diff,!host);
 $('roomNeeds').innerHTML=needsHtml(LV,room.players.map(p=>DEFS[p.char]),chEff(LV,room.chaser));
 const me=room.players.find(p=>p.id===myId),taken=new Set(room.players.filter(p=>p!==me).map(p=>p.char));
 const owner={};room.players.forEach((p,i)=>{owner[p.char]=i;});
 $('roomChars').innerHTML=rosterHtml(me?me.char:-1,k=>`data-c="${k}"`,taken,k=>owner[k]!==undefined?`<i style="--pc:${PCOLORS[owner[k]]}">${esc(room.players[owner[k]].alias.slice(0,6))}</i>`:'');
 $('roomChars').style.setProperty('--pc',PCOLORS[Math.max(0,room.players.indexOf(me))]);$('roomCharInfo').innerHTML=me?birdInfoHtml(DEFS[me.char],'room'):'';$('roomShowCv').dataset.bird=me?me.char:2;
 const others=room.players.filter(p=>p.id!=='host');$('roomStart').classList.toggle('hide',!host);$('roomReady').classList.toggle('hide',host);
 const allReady=others.every(p=>p.ready);$('roomStart').disabled=!allReady;$('roomStart').innerHTML=runHtml(allReady?'¡A correr!':'Esperando a que estén listos');
 if(!host&&me)$('roomReady').innerHTML=runHtml(me.ready?'Ya no estoy listo':'¡Estoy listo!');
 const rn=$('roomNote');if(!host&&room.started)rn.textContent='Hay una partida en curso: cuando termine vuelves a jugar con todos.';else if(rn.textContent.startsWith('Hay una partida')||rn.textContent.startsWith('Volviste a la sala:'))rn.textContent='';}
$('roomCfgLevel').addEventListener('click',()=>openPick('level','room'));$('roomCfgChaser').addEventListener('click',()=>openPick('chaser','room'));
$('roomPractice').addEventListener('change',e=>{room.practice=e.target.checked;broadcastLobby();});
$('roomDiff').addEventListener('click',e=>{const b=e.target.closest('button[data-d]');if(!b||b.disabled||netRole()!=='host')return;room.diff=b.dataset.d;setDiff(room.diff,true);renderDiff('roomDiff','roomDiffNote',room.diff,false);broadcastLobby();});
$('roomChars').addEventListener('click',e=>{const b=e.target.closest('button[data-c]');if(!b)return;const c=+b.dataset.c;
 if(!owns(c)){$('roomCharInfo').innerHTML=birdInfoHtml(DEFS[c],'room');RRAudio.blip('back');return;}
 if(netRole()==='host'){if(!room.players.some(p=>p.id!=='host'&&p.char===c)){room.players[0].char=c;broadcastLobby();}}else RRNet.toHost({t:'pick',char:c});});
$('roomReady').addEventListener('click',()=>{const me=room.players.find(p=>p.id===RRNet.myId);RRNet.toHost({t:'ready',v:!(me&&me.ready)});});
$('roomStart').addEventListener('click',hostStart);
for(const ev of['focusin','mouseover'])$('roomChars').addEventListener(ev,e=>{const b=e.target.closest('button[data-c]');if(b)$('roomCharInfo').innerHTML=birdInfoHtml(DEFS[+b.dataset.c],'room');});
/* LB/RB en la sala: la siguiente ave libre */
function roomCycle(d){const myId=netRole()==='host'?'host':RRNet.myId,me=room.players.find(p=>p.id===myId);if(!me)return;const used=new Set(room.players.filter(p=>p!==me).map(p=>p.char));
 let c=me.char;for(let k=0;k<DEFS.length;k++){c=(c+d+DEFS.length)%DEFS.length;if(!used.has(c)&&owns(c))break;}
 if(netRole()==='host'){me.char=c;broadcastLobby();}else RRNet.toHost({t:'pick',char:c});RRAudio.blip();}
/* ---------- chat de voz ---------- */
// avisa al anfitrión (y por él a todos) de si tengo el chat activado y el micrófono abierto
let vozSent='';
function voiceAnnounce(){const st=RRVoice.state(),sig=(st.on?1:0)+':'+(st.mic?1:0);if(sig===vozSent||!netRole())return;vozSent=sig;
 if(netRole()==='host'){const me=room.players.find(p=>p.id==='host');if(me){me.voz=st.on;me.mic=st.mic;broadcastLobby();}}
 else RRNet.toHost({t:'voz',on:st.on,mic:st.mic});}
// con la lista de la sala, el módulo de voz sabe a quién llamar
function voiceRoster(){if(!netRole()){RRVoice.setPeers([]);return;}RRVoice.setPeers(room.players.filter(p=>p.voz).map(p=>RRNet.peerIdOf(p.id)));}
function voiceHtml(){if(!netRole())return'';const s=RRVoice.state(),vol=Math.round(s.vol*100);
 const note=s.err?s.err:!s.supported&&!s.on?(window.isSecureContext?'Tu navegador no permite usar el micrófono.':'El micrófono necesita una página segura (https o localhost).'):s.on?(s.heard?'Escuchando a '+s.heard+' jugador'+(s.heard===1?'':'es')+'.':'Esperando a que otros jugadores activen el chat de voz.'):'Solo oyes a quienes también lo activen. Usa auriculares para evitar el eco.';
 const vkey=RRConfig.keyLabel(RRConfig.settings.keys.sys.voice[0]);
 return`<h2>Chat de voz</h2><div class="btns tight"><button type="button" data-voz="toggle" class="${s.on?'':'alt'}">${s.on?'🎧 Chat de voz: activado':'🎧 Activar chat de voz'}</button>`+
  (s.on&&s.live?`<button type="button" data-voz="mic" class="${s.mic?'':'alt'}">${s.mic?'🎙 Micrófono: abierto':'🔇 Micrófono: silenciado'}</button>`:'')+`</div>`+
  `<label class="field">Volumen de las voces <input type="range" min="0" max="100" step="5" value="${vol}" data-voz="vol" aria-valuetext="${vol} %"></label>`+
  `<p class="fine">${esc(note)}${s.on&&s.live&&!TOUCH_UI?' · Tecla '+esc(vkey)+(s.ptt?' (mantener para hablar)':' (silenciar / abrir)')+'.':''}</p>`;}
function renderVoice(){const h=voiceHtml();for(const id of['roomVoice','pauseVoice'])if($(id))$(id).innerHTML=h;const q=$('roomVoiceQuick');if(q)q.innerHTML=voiceQuickHtml();}
// en el lobby de la sala: activar o quitar el chat de voz y abrir/silenciar el micrófono sin ir a Opciones
function voiceQuickHtml(){if(!netRole())return'';const s=RRVoice.state();
 return`<button type="button" data-voz="toggle" class="${s.on?'on':''}" aria-pressed="${s.on}" title="${s.on?'Desactivar el chat de voz':'Activar el chat de voz (solo oyes a quienes también lo activen)'}">${s.on?'🎧 Voz activada':'🎧 Activar voz'}</button>`+
  (s.on&&s.live?`<button type="button" data-voz="mic" class="${s.mic?'on':''}" aria-pressed="${s.mic}">${s.mic?'🎙 Micrófono abierto':'🔇 Micrófono silenciado'}</button>`:'')+
  (s.on&&!s.live?'<span>Solo escuchas</span>':'');}
function voiceAction(el){const a=el.dataset.voz;
 if(a==='toggle'){if(RRVoice.on)RRVoice.disable();else RRVoice.enable().catch(()=>{});}
 else if(a==='mic')RRVoice.toggleMic();
 renderVoice();voiceAnnounce();}
document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('button[data-voz]');if(b)voiceAction(b);});
document.addEventListener('input',e=>{const r=e.target;if(r&&r.dataset&&r.dataset.voz==='vol'){RRVoice.setVolume(r.value/100);RRConfig.settings.audio.voice=r.value/100;RRConfig.saveSettings();}});
RRVoice.onChange(()=>{renderVoice();voiceAnnounce();});
// quién está hablando: marca la lista de la sala (y el HUD lo lee de aquí)
let talkNames=[],talkT=0;
function updateTalking(dt){talkT-=dt;if(talkT>0)return;talkT=.15;const lv=RRVoice.levels(),myPid=RRNet.selfPeerId;talkNames=[];
 for(const p of room.players){const pid=RRNet.peerIdOf(p.id),own=pid===myPid,l=own?(RRVoice.state().mic?lv.self||0:0):lv[pid]||0;if(l>.12)talkNames.push(p.alias);
  if(curPanel==='room'){const li=document.querySelector(`#roomPlayers li[data-pid="${CSS.escape(p.id)}"]`);if(li)li.classList.toggle('talk',l>.12);}}}

/* instantáneas: el anfitrión manda el estado ~30 veces por segundo, el invitado solo dibuja */
const r1=v=>Math.round(v*10)/10;
function snapshot(){return{t:'snap',
 ch:chickens.map(c=>[r1(c.x),r1(c.y),c.face,c.st,r1(c.anim),c.dead?1:0,c.caught?1:0,r1(c.stamina),c.anchored?1:0,c.pullHeld?1:0,r1(c.strain),c.load,r1(c.abCd),c.charges,c.shield,c.flapping?1:0,r1(c.esc),c.roll?1:0,c.dash>0?1:0,c.pulling?1:0,r1(c.dizzyT||0),r1(c.happyT||0),c.carrying?1:0,r1(c.vy||0),r1(c.abFx||0),r1(c.thrownT||0),r1(c.hitFx||0),r1(c.ab2Cd||0),r1(c.ab2Fx||0),r1(c.hideT||0)]),
 sg:segs.map(s=>[r1(s.max),r1(s.rest)]),pl:players.map(p=>p.sel),
 P:P&&{k:P.key,x:r1(P.x),y:r1(P.y),f:P.face,s:P.state,vx:r1(P.vx),vy:r1(P.vy),w:r1(P.walk),tc:r1(P.throwCd),ph:P.phys?1:0,d:r1(P.dist),tr:r1(P.trend),g:P.grounded?1:0,c:P.carry?P.carry.i:-1,li:P.lit?1:0,hf:r1(P.hookFx),ht:P.hookTo&&[r1(P.hookTo.x),r1(P.hookTo.y)],tg:P.target?P.target.i:-1,bk:r1(P.barkCd)},
 fa:fauna.map(f=>[r1(f.x),f.face,f.state,r1(f.t),f.tg]),
 bx:boxes.map(b=>[r1(b.x),r1(b.y),b.state||'',r1(b.t||0),r1(b.push||0),b.resisting?1:0,b.face||1,r1(b.breath||0)]),bl:bales.map(b=>[r1(b.cx),r1(b.cy)]),
 gt:gates.map(g=>[r1(g.open),g.opening?1:0]),fr:fragile.map(f=>[f.broken?1:0,r1(f.force),r1(f.shake),f.cells?f.cells.map(k=>k.broken?1:0).join(''):'',r1(f.hitT)]),mv:movers.map(m=>[r1(m.x),r1(m.y)]),mk:milk&&[milk.state,milk.puddles.map(m=>[r1(m.x),r1(m.w),r1(m.life)])],co:corn.map(o=>o.got?1:0),
 pg:pegs.map(p=>[r1(p.x),r1(p.y),p.dir]),pj:projs.map(p=>[p.kind,r1(p.x),r1(p.y),r1(p.vx),r1(p.vy),r1(p.rot)]),cf:calf&&[calf.state,r1(calf.x),calf.dir],
 b:r1(blood),cp:cpIndex,de:deaths,pt:r1(playTime),be:r1(best),bn:banner&&[banner.title,banner.sub,r1(banner.t),banner.dur],
 pa:parts.slice(-60).map(p=>[r1(p.x),r1(p.y),r1(p.r),r1(p.life),r1(p.max),p.col,p.gas?1:0,p.feather?1:0]),po:pops.map(p=>[r1(p.x),r1(p.y),String(p.text),p.color,r1(p.t)]),
 cs:r1(cowSq),rv:revealed?1:0,hf:r1(hurtFx),df:deathFx.map(f=>[r1(f.x),r1(f.y),r1(f.t),DEFS.indexOf(f.def),f.kind||0])};}
function applySnap(d){try{
 d.ch.forEach((a,i)=>{const c=chickens[i];if(!c)return;if(c._tx===undefined||Math.hypot(a[0]-c.x,a[1]-c.y)>200){c.x=a[0];c.y=a[1];}c._tx=a[0];c._ty=a[1];
  [,,c.face,c.st,c.anim]=a;c.dead=!!a[5];c.caught=a[6]?(P||true):null;c.stamina=a[7];c.anchored=!!a[8];c.pullHeld=!!a[9];c.strain=a[10];c.load=a[11];c.abCd=a[12];c.charges=a[13];c.shield=a[14];c.flapping=!!a[15];c.esc=a[16];c.roll=!!a[17];c.dash=a[18]?1:0;c.pulling=!!a[19];c.dizzyT=+a[20]||0;c.happyT=+a[21]||0;c.carrying=a[22]?true:null;c.vy=+a[23]||0;c.abFx=+a[24]||0;c.thrownT=+a[25]||0;c.hitFx=+a[26]||0;c.ab2Cd=+a[27]||0;c.ab2Fx=+a[28]||0;c.hideT=+a[29]||0;});
 d.sg.forEach((a,i)=>{if(segs[i]){segs[i].max=a[0];segs[i].rest=a[1];}});d.pl.forEach((s,i)=>{if(players[i])players[i].sel=s;});
 if(P&&d.P){const q=d.P;if(!P.phys&&q.ph||Math.hypot(q.x-P.x,q.y-P.y)>250){P.x=q.x;P.y=q.y;}P._tx=q.x;P._ty=q.y;P.face=q.f;P.state=q.s;P.vx=q.vx;P.vy=q.vy;P.walk=q.w;P.throwCd=q.tc;P.phys=!!q.ph;P.dist=q.d;P.trend=q.tr;P.grounded=!!q.g;P.carry=q.c>=0?chickens[q.c]:null;P.lit=!!q.li;P.hookFx=q.hf;P.hookTo=q.ht?{x:q.ht[0],y:q.ht[1]}:null;P.target=chickens[q.tg]||null;P.barkCd=q.bk;}
 if(Array.isArray(d.fa))d.fa.forEach((a,i)=>{const f=fauna[i];if(!f)return;[f.x,f.face,f.state,f.t,f.tg]=a;});
 d.bx.forEach((a,i)=>{const b=boxes[i];if(!b)return;[b.x,b.y,b.state,b.t,b.push]=a;b.resisting=!!a[5];b.face=a[6];b.breath=a[7];});
 d.bl.forEach((a,i)=>{if(bales[i]){bales[i].cx=a[0];bales[i].cy=a[1];}});
 d.gt.forEach((a,i)=>{if(gates[i]){gates[i].open=a[0];gates[i].opening=!!a[1];}});d.fr.forEach((a,i)=>{const f=fragile[i];if(!f)return;f.broken=!!a[0];f.force=a[1];f.shake=a[2];f.hitT=+a[4]||0;
  if(f.cells&&typeof a[3]==='string')f.cells.forEach((k,j)=>{k.broken=a[3][j]==='1';});});
 if(Array.isArray(d.mv))d.mv.forEach((a,i)=>{const m=movers[i];if(m){m.x=a[0];m.y=a[1];}});
 if(milk&&Array.isArray(d.mk)){milk.state=String(d.mk[0]);milk.puddles=(d.mk[1]||[]).map(a=>({x:a[0],w:a[1],life:a[2]}));}
 d.co.forEach((g,i)=>{if(corn[i])corn[i].got=!!g;});
 pegs.length=0;for(const a of d.pg)pegs.push({x:a[0],y:a[1],w:38,h:8,t:'kunai',dir:a[2]});
 projs.length=0;for(const a of d.pj)projs.push({kind:a[0],x:a[1],y:a[2],vx:a[3],vy:a[4],rot:a[5]});
 if(calf&&d.cf){calf.state=d.cf[0];calf.x=d.cf[1];calf.dir=d.cf[2];}
 blood=d.b;cpIndex=d.cp;deaths=d.de;playTime=d.pt;best=d.be;banner=d.bn?{title:d.bn[0],sub:d.bn[1],t:d.bn[2],dur:d.bn[3]}:null;
 parts.length=0;for(const a of d.pa)parts.push({x:a[0],y:a[1],r:a[2],life:a[3],max:a[4],col:a[5],gas:a[6],feather:a[7],vx:0,vy:0});
 pops.length=0;for(const a of d.po)pops.push({x:a[0],y:a[1],text:a[2],color:a[3],t:a[4]});
 cowSq=d.cs;revealed=!!d.rv;hurtFx=d.hf;deathFx.length=0;for(const a of d.df)deathFx.push({x:a[0],y:a[1],t:a[2],def:DEFS[a[3]]||DEFS[0],kind:a[4]||0});
}catch(err){console.warn('[red] instantánea inválida',err);}}
const clientIn={l:false,r:false,jh:false,dh:false,c:{jp:0,ap:0,ab:0,ab2:0,pu:0,hit:0,next:0,prev:0},sel:-1,sent:''};
function clientFrame(dt){pads=(navigator.getGamepads?[...navigator.getGamepads()]:[]).filter(Boolean);
 let inp=netMenu?{}:devInput('local',true);if(mouseAb&&RRConfig.settings.mouse.rightAbility&&!netMenu)inp.ab=true;if(wheelDir&&!netMenu)(wheelDir>0?inp.next=true:inp.prev=true);mouseAb=false;wheelDir=0;
 if(inp.pause&&!netMenu)openPause();
 let ch=false;for(const k of['jp','ap','ab','ab2','pu','hit','next','prev'])if(inp[k]){clientIn.c[k]++;ch=true;}
 for(const k of['l','r','jh','dh']){const v=!!inp[k];if(v!==clientIn[k]){clientIn[k]=v;ch=true;}}
 netInT-=dt;if(ch||netInT<=0||clientIn.sel>=0){RRNet.toHost({t:'in',l:clientIn.l,r:clientIn.r,jh:clientIn.jh,dh:clientIn.dh,c:clientIn.c,sel:clientIn.sel>=0?clientIn.sel:undefined});clientIn.sel=-1;netInT=.1;}
 pads.forEach((gp,k)=>{padPrev[k]=gp.buttons.map(x=>x.pressed);});for(const k in pressed)delete pressed[k];
 const f=Math.min(1,dt*18);for(const c of chickens)if(c._tx!==undefined){c.x+=(c._tx-c.x)*f;c.y+=(c._ty-c.y)*f;}
 if(P&&P._tx!==undefined){P.x+=(P._tx-P.x)*f;P.y+=(P._ty-P.y)*f;}
 for(const p of pops){p.t+=dt;p.y-=30*dt;}
 RRAudio.tick(dt,dangerLevel(),nearLevel());}

/* ---------- opciones ---------- */
let optTab='video';
const TABS=['video','audio','keys','pad','hud'];
$('optTabs').addEventListener('click',e=>{const b=e.target.closest('button[data-tab]');if(!b)return;optTab=b.dataset.tab;renderOptions();});
function switchTab(d){optTab=TABS[(TABS.indexOf(optTab)+d+TABS.length)%TABS.length];renderOptions();const b=$('optTabs').querySelector(`[data-tab="${optTab}"]`);if(b)b.focus();}
$('optBack').addEventListener('click',goBack);
$('optReset').addEventListener('click',()=>{const S=RRConfig;if(optTab==='keys'){S.resetSection('keys');S.resetSection('mouse');}else S.resetSection(optTab);
 resize();RRAudio.applyVolume();applyHud();applyTouchMode();renderOptions();$('optNote').textContent='Valores por defecto restaurados.';});
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'})[c]);
function bindBtn(path,slot,label,html){const wait=bindCap&&bindCap.path===path&&bindCap.slot===slot;return`<button type="button" data-bind="${path}" data-slot="${slot}" class="${wait?'wait':''}" aria-label="${esc(label)}">${wait?(bindCap.kind==='pad'?'Pulsa un botón…':'Pulsa una tecla…'):html||esc(label)}</button>`;}
const getPath=path=>path.split('.').reduce((o,k)=>o[k],RRConfig.settings);
function renderOptions(){const S=RRConfig.settings,body=$('optBody');
 for(const b of $('optTabs').children)b.setAttribute('aria-selected',b.dataset.tab===optTab);
 if(optTab==='video'){const v=S.video;const opt=(list,cur)=>list.map(([val,l])=>`<option value="${val}"${val===cur?' selected':''}>${l}</option>`).join('');
  body.innerHTML=`<div class="optgrid">
   <label for="oRes">Resolución de render</label><select id="oRes">${opt([['auto','Automática (pantalla)'],['720','720p (1280×720)'],['900','900p (1600×900)'],['1080','1080p (1920×1080)'],['1440','1440p (2560×1440)'],['2160','4K (3840×2160)']],v.res)}</select>
   <label for="oAsp">Aspecto</label><select id="oAsp">${opt([['libre','Libre (llenar ventana)'],['16:9','16:9'],['16:10','16:10'],['21:9','21:9 ultrapanorámico'],['4:3','4:3']],v.aspect)}</select>
   <label for="oFull">Pantalla completa</label><input type="checkbox" id="oFull"${document.fullscreenElement?' checked':''}>
   <label for="oLight">Iluminación y sombras</label><select id="oLight">${opt([['high','Alta (luz cálida, linterna y brillos)'],['low','Baja (solo luz y sombras)'],['off','Apagada']],v.light)}</select>
   <label for="oShake">Sacudida de cámara</label><input type="checkbox" id="oShake"${v.shake?' checked':''}>
   <label for="oFps">Cuadros por segundo</label><select id="oFps">${opt([['auto','Automático ('+(window.RR_MOBILE?'30 · ahorro de batería':'60')+')'],['30','30 (ahorro de batería, no calienta)'],['60','60 (más fluido)'],['max','Sin límite (frecuencia de la pantalla)']],v.fps||'auto')}</select>
  </div><p class="hint">Resolución actual del lienzo: ${cv.width}×${cv.height} px, área de juego ${W}×${H}.</p>`;
  $('oRes').addEventListener('change',e=>{v.res=e.target.value;RRConfig.saveSettings();resize();renderOptions();});
  $('oAsp').addEventListener('change',e=>{v.aspect=e.target.value;RRConfig.saveSettings();resize();renderOptions();});
  $('oFull').addEventListener('change',e=>{const on=e.target.checked;fsUserOff=!on;(on?(document.fullscreenElement||fsBusy?Promise.resolve():document.documentElement.requestFullscreen()):document.fullscreenElement?document.exitFullscreen():Promise.resolve()).catch(()=>{$('optNote').textContent='El navegador no permitió cambiar a pantalla completa.';});});
  $('oLight').addEventListener('change',e=>{v.light=e.target.value;RRConfig.saveSettings();});
  $('oShake').addEventListener('change',e=>{v.shake=e.target.checked;RRConfig.saveSettings();});
  $('oFps').addEventListener('change',e=>{v.fps=e.target.value;RRConfig.saveSettings();});}
 else if(optTab==='audio'){const a=S.audio,row=(k,l)=>`<label for="oa_${k}">${l}</label><div><input type="range" id="oa_${k}" data-k="${k}" min="0" max="100" step="5" value="${Math.round(a[k]*100)}"> <span class="val" id="ov_${k}">${Math.round(a[k]*100)} %</span></div>`;
  const cur=RRAudio.current();
  body.innerHTML=`<div class="optgrid">${row('master','Volumen general')}${row('music','Música')}${row('sfx','Sonido y efectos')}${row('heart','Latidos de alerta')}${row('voice','Voz de los jugadores (chat online)')}
   <label for="oPtt">Chat de voz: pulsar para hablar (mantén la tecla)</label><input type="checkbox" id="oPtt"${S.voice.ptt?' checked':''}></div>
   <div class="btns"><button type="button" class="alt" id="oBeat">Probar latidos</button><button type="button" class="alt" id="oStep">Probar pasos</button></div>
   <p class="hint">Sonando: ${cur?esc(cur.key)+(cur.part?' · parte '+cur.part:''):'nada'}${RRAudio.blocked?' (el navegador espera un clic para reproducir)':''}.</p>`;
  body.querySelectorAll('input[type=range]').forEach(r=>r.addEventListener('input',e=>{const k=e.target.dataset.k;a[k]=e.target.value/100;$('ov_'+k).textContent=e.target.value+' %';RRConfig.saveSettings();RRAudio.applyVolume();RRVoice.setVolume(a.voice);}));
  $('oPtt').addEventListener('change',e=>{S.voice.ptt=e.target.checked;RRConfig.saveSettings();});
  $('oBeat').addEventListener('click',()=>{RRAudio.heartbeat(.8);setTimeout(()=>RRAudio.heartbeat(.8),450);});$('oStep').addEventListener('click',()=>{RRAudio.step(.4);setTimeout(()=>RRAudio.step(.4),330);});}
 else if(optTab==='keys'){const K=S.keys,lab=RRConfig.keyLabel,cell=(dev,act,i)=>bindBtn('keys.'+dev+'.'+act,i,lab(K[dev][act][i]));
  body.innerHTML=`<table class="binds"><thead><tr><th>Acción</th><th colspan="2">Jugador 1 (teclado izq.)</th><th colspan="2">Jugador 2 (teclado der.)</th></tr></thead><tbody>
   ${RRConfig.KEY_ACTIONS.map(([act,l])=>`<tr><td>${l}</td><td>${cell('kb1',act,0)}</td><td>${cell('kb1',act,1)}</td><td>${cell('kb2',act,0)}</td><td>${cell('kb2',act,1)}</td></tr>`).join('')}
   ${RRConfig.SYS_ACTIONS.map(([act,l])=>`<tr><td>${l} (todos)</td><td>${cell('sys',act,0)}</td><td>${cell('sys',act,1)}</td><td></td><td></td></tr>`).join('')}
  </tbody></table><p class="hint">Haz clic en una casilla y pulsa la tecla nueva. Esc cancela, Supr la deja vacía.</p>
  <h2>Mouse</h2><div class="optgrid">
   <label for="mClick">Clic izquierdo elige el ave más cercana</label><input type="checkbox" id="mClick"${S.mouse.clickSelect?' checked':''}>
   <label for="mWheel">La rueda cambia de ave</label><input type="checkbox" id="mWheel"${S.mouse.wheelSwitch?' checked':''}>
   <label for="mRight">Clic derecho usa la habilidad (jugador 1)</label><input type="checkbox" id="mRight"${S.mouse.rightAbility?' checked':''}></div>`;
  for(const[id,k]of[['mClick','clickSelect'],['mWheel','wheelSwitch'],['mRight','rightAbility']])$(id).addEventListener('change',e=>{S.mouse[k]=e.target.checked;RRConfig.saveSettings();});}
 else if(optTab==='hud'){const H=S.hud,pct=v=>Math.round(v*100);
  body.innerHTML=`<div class="optgrid">
   <label for="hTouch">Mostrar los controles en pantalla</label><select id="hTouch">${[['auto','Automático (celular, tableta o al tocar la pantalla)'],['on','Siempre'],['off','Nunca']].map(([v,l])=>`<option value="${v}"${v===H.touch?' selected':''}>${l}</option>`).join('')}</select>
   <label for="hOp">Opacidad de los botones (menos = más transparentes)</label><div><input type="range" id="hOp" min="15" max="100" step="5" value="${pct(H.opacity)}"> <span class="val" id="hOpV">${pct(H.opacity)} %</span></div>
   <label for="hSz">Tamaño de los botones</label><div><input type="range" id="hSz" min="60" max="150" step="5" value="${pct(H.size)}"> <span class="val" id="hSzV">${pct(H.size)} %</span></div></div>
   <div class="btns"><button type="button" id="hEdit">Mover los botones en la pantalla</button><button type="button" class="alt" id="hLay">Posiciones por defecto</button></div>
   <p class="hint">«Mover los botones» muestra los controles sobre la pantalla: arrástralos a donde te quede más cómodo y pulsa Listo. ${hudLayout()&&Object.keys(hudLayout()).length?'Tienes una distribución personalizada.':'Ahora se usa la distribución por defecto.'}</p>`;
  $('hTouch').addEventListener('change',e=>{H.touch=e.target.value;RRConfig.saveSettings();applyTouchMode();});
  $('hOp').addEventListener('input',e=>{H.opacity=e.target.value/100;$('hOpV').textContent=e.target.value+' %';RRConfig.saveSettings();applyHud();});
  $('hSz').addEventListener('input',e=>{H.size=e.target.value/100;$('hSzV').textContent=e.target.value+' %';RRConfig.saveSettings();applyHud();});
  $('hEdit').addEventListener('click',openHudEdit);
  $('hLay').addEventListener('click',()=>{H.layout='';RRConfig.saveSettings();applyHud();renderOptions();$('optNote').textContent='Botones en su sitio original.';});}
 else{const M=S.pad.map,pads2=RRPad.list(),g=i=>RRPad.html(i),cell=(act,k)=>bindBtn('pad.map.'+act,k,M[act][k]!==undefined?RRPad.label(M[act][k]):'—',M[act][k]!==undefined?RRPad.html(M[act][k]):'—');
  body.innerHTML=`<div class="optgrid">
   <label for="pStyle">Botones en pantalla</label><select id="pStyle">${RRPad.STYLES.map(([v,l])=>`<option value="${v}"${v===S.pad.style?' selected':''}>${l}</option>`).join('')}</select>
   <label for="pNin"><span>Switch: aceptar con ${RRPad.html(1,'switch')} y volver con ${RRPad.html(0,'switch')} (como en la consola)</span></label><input type="checkbox" id="pNin"${S.pad.nintendo?' checked':''}>
   <label for="pToast">Avisar cuando se conecta un mando</label><input type="checkbox" id="pToast"${S.pad.toasts?' checked':''}>
   <label for="pDead">Zona muerta del stick</label><div><input type="range" id="pDead" min="10" max="70" step="5" value="${Math.round(S.pad.dead*100)}"> <span class="val" id="pDeadV">${Math.round(S.pad.dead*100)} %</span></div>
   <label for="pVib">Vibración</label><input type="checkbox" id="pVib"${S.pad.vibra?' checked':''}></div>
   <h2>Mandos conectados</h2>
   <div class="padtest">${pads2.length?pads2.map((gp,k)=>testerHtml(gp,k)).join(''):'<p class="hint">Ningún mando conectado. Conéctalo y pulsa cualquier botón para que el navegador lo detecte.</p>'}</div>
   <h2>Botones de juego</h2>
   <table class="binds"><thead><tr><th>Acción</th><th>Botón</th><th>Alternativo</th></tr></thead><tbody>
   ${RRConfig.PAD_ACTIONS.map(([act,l])=>`<tr><td>${l}</td><td>${cell(act,0)}</td><td>${cell(act,1)}</td></tr>`).join('')}
   <tr><td>Moverse</td><td colspan="2">${g(14)}${g(15)} cruceta o stick izquierdo (fijo)</td></tr></tbody></table>
   <p class="hint">Haz clic (o ${g(RRPad.confirmIdx())}) en una casilla y pulsa el botón nuevo en cualquier mando. Esc cancela. Los menús siempre usan ${g(RRPad.confirmIdx())} aceptar y ${g(RRPad.backIdx())} volver.</p>`;
  $('pStyle').addEventListener('change',e=>{S.pad.style=e.target.value;RRConfig.saveSettings();refreshPadUi();refocus('#pStyle');});
  $('pNin').addEventListener('change',e=>{S.pad.nintendo=e.target.checked;RRConfig.saveSettings();refreshPadUi();refocus('#pNin');});
  $('pToast').addEventListener('change',e=>{S.pad.toasts=e.target.checked;RRConfig.saveSettings();});
  $('pDead').addEventListener('input',e=>{S.pad.dead=e.target.value/100;$('pDeadV').textContent=e.target.value+' %';RRConfig.saveSettings();});
  $('pVib').addEventListener('change',e=>{S.pad.vibra=e.target.checked;RRConfig.saveSettings();});
  body.querySelectorAll('[data-vib]').forEach(b=>b.addEventListener('click',()=>{const gp=RRPad.list()[+b.dataset.vib],a=gp&&gp.vibrationActuator;
   if(a&&a.playEffect){a.playEffect('dual-rumble',{duration:400,strongMagnitude:.9,weakMagnitude:.6}).catch(()=>{});$('optNote').textContent='Vibrando…';}else $('optNote').textContent='Este mando no admite vibración en este navegador.';}));}
 body.querySelectorAll('button[data-bind]').forEach(b=>b.addEventListener('click',()=>{bindCap={path:b.dataset.bind,slot:+b.dataset.slot,kind:b.dataset.bind.startsWith('pad')?'pad':'key',t:performance.now()};
  $('optNote').textContent=bindCap.kind==='pad'?'Pulsa un botón del mando (Esc cancela).':'Pulsa una tecla (Esc cancela, Supr borra).';renderOptions();
  const nb=$('optBody').querySelector(`button[data-bind="${bindCap.path}"][data-slot="${bindCap.slot}"]`);if(nb)nb.focus();}));}
/* tarjeta de cada mando conectado: botones que se iluminan al pulsarlos */
function testerHtml(gp,k){const d=RRPad.detect(gp),st=RRPad.style(k),b=i=>`<span data-b="${i}">${RRPad.html(i,st)}</span>`,dia=(t,l,r,bt)=>`<div class="diamond"><span></span>${b(t)}<span></span>${b(l)}<span></span>${b(r)}<span></span>${b(bt)}<span></span></div>`;
 return`<div class="ptcard" data-k="${k}"><h3>Mando ${k+1} · ${esc(d.name)}</h3><p class="fine" style="color:#ffd9a8;margin:0 0 8px">${d.type==='generic'?'Tipo no reconocido: se muestran botones de Xbox':RRPad.FAMILY[d.type]} · ${esc(RRPad.cleanId(gp.id))}</p>
  <div class="ptgrid"><div>${b(6)}${b(4)}</div><div>${b(8)}${b(16)}${b(9)}</div><div>${b(5)}${b(7)}</div>
  ${dia(12,14,15,13)}<div style="display:flex;gap:8px"><div class="stk" data-s="0"><i></i></div><div class="stk" data-s="1"><i></i></div></div>${dia(3,2,1,0)}</div>
  <div class="btns tight"><button type="button" class="alt" data-vib="${k}">Probar vibración</button></div></div>`;}
function updatePadTester(){const pads=RRPad.list();document.querySelectorAll('#optBody .ptcard').forEach(card=>{const gp=pads[+card.dataset.k];if(!gp)return;
 card.querySelectorAll('[data-b]').forEach(el=>{const bt=gp.buttons[+el.dataset.b];el.classList.toggle('on',!!(bt&&(bt.pressed||bt.value>.4)));});
 card.querySelectorAll('[data-s]').forEach(el=>{const a=+el.dataset.s*2;el.firstChild.style.transform=`translate(${(gp.axes[a]||0)*14}px,${(gp.axes[a+1]||0)*14}px)`;});});}
function assignBind(val){if(!bindCap)return;const{path,slot}=bindCap,list=getPath(path);
 if(val===null)list.splice(slot,1);else{
  // quitar ese mismo código de cualquier otra acción del mismo tipo para que no choque
  const groups=bindCap.kind==='pad'?[RRConfig.settings.pad.map]:[RRConfig.settings.keys.kb1,RRConfig.settings.keys.kb2,RRConfig.settings.keys.sys];
  for(const g of groups)for(const a in g){const arr=g[a];if(arr===list)continue;const i=arr.indexOf(val);if(i>=0)arr.splice(i,1);}
  const j=list.indexOf(val);if(j>=0)list.splice(j,1);if(slot<=list.length)list.splice(Math.min(slot,list.length),slot<list.length?1:0,val);}
 bindCap=null;RRConfig.saveSettings();$('optNote').textContent='Guardado.';renderOptions();}
addEventListener('keydown',e=>{if(!bindCap||bindCap.kind!=='key')return;e.preventDefault();e.stopImmediatePropagation();
 if(e.code==='Escape'){bindCap=null;$('optNote').textContent='Cancelado.';renderOptions();return;}
 assignBind(e.code==='Delete'?null:e.code);},true);
addEventListener('keydown',e=>{if(bindCap&&bindCap.kind==='pad'&&e.code==='Escape'){e.preventDefault();e.stopImmediatePropagation();bindCap=null;renderOptions();}},true);
document.addEventListener('fullscreenchange',()=>{RRConfig.settings.video.full=!!document.fullscreenElement;RRConfig.saveSettings();setTimeout(resize,50);if(curPanel==='options'&&optTab==='video')renderOptions();});

/* ---------- amigos: lista, solicitudes, presencia y mensajes (js/amigos.js) ---------- */
let fOpen=false,fTab='amigos',fChatWith=null,fSyncKey='',fToastT=0;
function meFriend(){const p=RRConfig.active();if(!p)return null;return{id:p.id,code:RRConfig.friendCode(p.id),name:p.alias,cty:p.country||null,fav:p.fav|0};}
function syncFriends(){const m=meFriend(),k=m?[m.id,m.code,m.name,m.cty,m.fav].join('|'):'';if(k===fSyncKey)return;fSyncKey=k;if(m)RRAmigos.start(m);else RRAmigos.stop();}
const fAvatar=o=>`<span class="fav"><img src="${(DEFS[o.fav]||DEFS[2]).portrait}" alt="">${flagHtml(o.cty,'badge')}<i class="fdot ${o.online?'on':'off'}" aria-hidden="true"></i></span>`;
const roomCodeNow=()=>{if(!netRole())return'';const c=RRNet.normCode($('roomCode').textContent);return/^[A-Z0-9]{5}$/.test(c)?c:'';};
const fTime=ts=>new Date(ts).toLocaleTimeString('es',{hour:'2-digit',minute:'2-digit'});
// invitar a un amigo directo al equipo: solo en una sala online (en el modo local no se invita)
const fInvited=new Map();
function canInvite(){return !!netRole();}
// amigos que ya están en mi sala (por su código de amigo): a esos no se les ofrece «Invitar»
const enMiSala=()=>new Set(netRole()?room.players.map(p=>p.fc).filter(Boolean):[]);
// estado del amigo: en línea, en una sala (n/cupo) o jugando una partida
function fEstado(f){if(!f.online)return'Desconectado';const p=f.pres;if(!p)return'En línea';return(p.juega?'Jugando':'En una sala')+' ('+p.n+'/'+p.max+')';}
/* botones del amigo según dónde esté:
   - ya en mi sala → «✓ En tu equipo» (sin Invitar)
   - me pide unirse a mi sala → Aceptar / Rechazar
   - está en una partida y yo no estoy en ninguna → «Pedir unirme» (él acepta y entro directo a su sala)
   - si no → Invitar (cuando se puede) */
function fBotones(f,dentro){if(dentro.has(f.code))return'<span class="pfr">✓ En tu equipo</span>';
 if(f.pide)return`<button type="button" class="fok" data-fa="pideok" data-c="${f.code}" aria-label="Dejar que ${esc(f.name)} se una a tu sala">✓ Que se una</button><button type="button" class="alt" data-fa="pideno" data-c="${f.code}" aria-label="No dejar que ${esc(f.name)} se una">✕</button>`;
 const p=f.pres;if(p&&!netRole()){if(f.pedida)return`<button type="button" class="alt finv" data-fa="pidecancel" data-c="${f.code}" aria-label="Cancelar la petición a ${esc(f.name)}">⏳ Esperando…</button>`;
  if(p.n>=p.max)return'<span class="pfr">Sala llena</span>';
  return`<button type="button" class="finv" data-fa="pide" data-c="${f.code}" aria-label="Pedir a ${esc(f.name)} unirte a su partida">🚪 Pedir unirme</button>`;}
 return invBtn(f);}
function invBtn(f){if(!canInvite())return'';const sent=Date.now()-(fInvited.get(f.code)||0)<30000;
 return`<button type="button" class="${sent?'alt ':''}finv" data-fa="inv" data-c="${f.code}"${sent?' disabled':''} aria-label="Invitar a ${esc(f.name)} a tu equipo">${sent?'✓ Invitado':'＋ Invitar'}</button>`;}
async function inviteFriend(code){const f=RRAmigos.lists().friends.find(x=>x.code===code);if(!f)return;
 try{if(!netRole()){$('fNote').textContent='Creando la sala de tu equipo…';$('fNote').classList.remove('bad');await createRoom();}
  const rc=roomCodeNow();if(!rc)throw new Error('No hay sala a la que invitar.');
  RRAmigos.message(code,'¡Únete a mi equipo!',rc);fInvited.set(code,Date.now());
  $('fNote').textContent=f.online?'Invitación enviada a '+f.name+': le aparece para unirse a tu sala '+rc+'.':f.name+' está desconectado: le llegará la invitación al conectarse.';$('fNote').classList.remove('bad');RRAudio.blip('ok');}
 catch(err){$('fNote').textContent=err.message||String(err);$('fNote').classList.add('bad');}
 renderFriends();setTimeout(renderFriends,30500);}
function renderFriends(){const b=RRAmigos.badge();for(const el of[$('fBadge')]){el.textContent=b>9?'9+':b;el.classList.toggle('hide',!b);}
 if(!fOpen)return;const me=RRAmigos.me(),S=RRAmigos.status();
 $('fMe').textContent=me?me.name+'#'+me.code:'—';$('fCopy').disabled=!me;
 $('fStat').textContent=!me?'Sin cuenta':S.status==='online'?'En línea':S.status==='connecting'?'Conectando…':S.status==='error'?'Sin conexión':'';
 $('fStat').className='fstat '+(S.status||'off');if(S.status==='error'&&S.err&&!$('fNote').textContent)$('fNote').textContent=S.err;
 $('fMain').classList.toggle('hide',!!fChatWith);$('fChat').classList.toggle('hide',!fChatWith);
 const L=me?RRAmigos.lists():{friends:[],inc:[],out:[]};
 $('fCntA').textContent=L.friends.length?`(${L.friends.filter(f=>f.online).length}/${L.friends.length})`:'';$('fCntS').textContent=L.inc.length?L.inc.length:'';$('fCntS').classList.toggle('hot',!!L.inc.length);
 for(const t of document.querySelectorAll('#friendsPop [data-ft]'))t.setAttribute('aria-selected',String(t.dataset.ft===fTab));
 if(fChatWith){renderFriendChat(L);return;}
 let h='';if(!me)h='<p class="fempty">Crea tu cuenta (Cuenta y alias) para tener amigos.</p>';
 else if(fTab==='amigos'){const dentro=enMiSala();h=L.friends.length?[...L.friends].sort((a,b)=>(b.online|0)-(a.online|0)).map(f=>`<div class="frow">${fAvatar(f)}<div class="fwho"><b>${esc(f.name)}</b><small class="${f.online?'on':''}${f.pres?' sala':''}">${f.pide?'Quiere unirse a tu sala':fEstado(f)}</small></div>
   ${fBotones(f,dentro)}<button type="button" class="fic" data-fa="chat" data-c="${f.code}" aria-label="Escribir a ${esc(f.name)}">💬${f.unread?`<b class="fbadge">${f.unread>9?'9+':f.unread}</b>`:''}</button><button type="button" class="alt fic" data-fa="del" data-c="${f.code}" aria-label="Eliminar a ${esc(f.name)}">✕</button></div>`).join(''):
   '<p class="fempty">Todavía no tienes amigos. Comparte tu nombre de usuario o escribe el de un amigo arriba y pulsa Agregar.</p>';}
 else h=(L.inc.length?'<h3>Recibidas</h3>'+L.inc.map(f=>`<div class="frow">${fAvatar(f)}<div class="fwho"><b>${esc(f.name||f.code)}</b><small>Quiere ser tu amigo</small></div><button type="button" class="fok" data-fa="acc" data-c="${f.code}">Aceptar</button><button type="button" class="alt" data-fa="dec" data-c="${f.code}">Rechazar</button></div>`).join(''):'')+
   (L.out.length?'<h3>Enviadas</h3>'+L.out.map(f=>`<div class="frow">${fAvatar(f)}<div class="fwho"><b>${esc(f.name)}</b><small>${f.online?'En línea · ':''}Esperando respuesta</small></div><button type="button" class="alt" data-fa="cancel" data-c="${f.code}">Cancelar</button></div>`).join(''):'')||
   '<p class="fempty">No tienes solicitudes pendientes.</p>';
 $('fList').innerHTML=h;}
function renderFriendChat(L){const f=L.friends.find(x=>x.code===fChatWith);if(!f){fChatWith=null;renderFriends();return;}RRAmigos.markRead(f.code);
 $('fChatWho').innerHTML=`${fAvatar(f)}<div class="fwho"><b>${esc(f.name)}</b><small class="${f.online?'on':''}">${f.online?'En línea':'Desconectado: le llegará al conectarse'}</small></div>`;
 const box=$('fMsgs'),atEnd=box.scrollTop+box.clientHeight>=box.scrollHeight-30,ms=RRAmigos.msgs(f.code);
 box.innerHTML=ms.length?ms.map(m=>`<div class="fmsg ${m.from==='me'?'me':'them'}">${m.text?`<p>${esc(m.text)}</p>`:''}${m.room?(m.from==='me'?`<p class="fr">Invitación a tu sala <b>${m.room}</b></p>`:`<button type="button" class="fok" data-join="${m.room}">Unirme a la sala ${m.room}</button>`):''}<small>${fTime(m.ts)}${m.from==='me'&&m.st==='pend'?' · en cola':''}</small></div>`).join(''):`<p class="fempty">Escríbele a ${esc(f.name)}: puedes mandarle el código de tu sala o lo que necesites decir.</p>`;
 if(atEnd)box.scrollTop=box.scrollHeight;const rc=roomCodeNow();$('fRoomSend').classList.toggle('hide',!rc);if(rc)$('fRoomSend').textContent='Enviar el código de mi sala ('+rc+')';}
function openFriends(){if(!RRConfig.active()){show('account');renderAccount('Crea tu cuenta para tener amigos.');return;}fOpen=true;$('friendsPop').classList.remove('hide');$('friendsBtn').setAttribute('aria-expanded','true');$('fNote').textContent='';renderFriends();RRNav.reset();setTimeout(()=>RRNav.first(),20);RRAudio.blip('ok');}
function closeFriends(quiet){if(!fOpen)return;fOpen=false;fChatWith=null;$('friendsPop').classList.add('hide');$('friendsBtn').setAttribute('aria-expanded','false');RRNav.reset();
 if(!quiet){const t=curPanel==='room'?$('roomFriends'):$('friendsBtn');if(t&&t.offsetParent)t.focus({preventScroll:true});RRAudio.blip('back');}}
function friendToast(txt){const t=$('fToast');t.textContent=txt;t.classList.add('on');clearTimeout(fToastT);fToastT=setTimeout(()=>t.classList.remove('on'),3800);}
function joinFromInvite(code){closeFriends(true);if(netRole()){friendToast('Ya estás en una sala: sal de ella para unirte a otra.');return;}
 if(state!=='menu'){friendToast('Termina o sal de la partida para unirte a la sala '+code+'.');return;}joinRoom(code,'invite');}
$('friendsBtn').addEventListener('click',()=>fOpen?closeFriends():openFriends());
$('roomFriends').addEventListener('click',()=>fOpen?closeFriends():openFriends());
$('roomPlayers').addEventListener('click',e=>{if(e.target.closest('[data-invslot]')){fTab='amigos';fChatWith=null;openFriends();}});
$('fClose').addEventListener('click',()=>closeFriends());
$('fSend').addEventListener('click',()=>{const r=RRAmigos.request($('fSearch').value);$('fNote').textContent=r.msg;$('fNote').classList.toggle('bad',!r.ok);if(r.ok){$('fSearch').value='';fTab='sol';renderFriends();RRAudio.blip('ok');}});
$('fSearch').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();$('fSend').click();}});
$('fCopy').addEventListener('click',()=>{const t=$('fMe').textContent;(navigator.clipboard?navigator.clipboard.writeText(t):Promise.reject()).then(()=>{$('fNote').textContent='Copiado: '+t+'. Compártelo con tus amigos.';},()=>{$('fNote').textContent='Tu nombre de usuario es '+t+'.';});$('fNote').classList.remove('bad');});
for(const t of document.querySelectorAll('#friendsPop [data-ft]'))t.addEventListener('click',()=>{fTab=t.dataset.ft;renderFriends();});
$('fList').addEventListener('click',e=>{const b=e.target.closest('button[data-fa]');if(!b)return;const c=b.dataset.c,a=b.dataset.fa,f=RRAmigos.lists().friends.find(x=>x.code===c);
 if(a==='chat'){fChatWith=c;renderFriends();setTimeout(()=>$('fMsgIn').focus(),20);}
 else if(a==='inv')inviteFriend(c);
 else if(a==='pide'){if(RRAmigos.askJoin(c)){$('fNote').textContent='Le pediste a '+(f?f.name:c)+' unirte a su partida. Entrarás en cuanto acepte.';$('fNote').classList.remove('bad');RRAudio.blip('ok');}else{$('fNote').textContent=(f?f.name:c)+' no está conectado.';$('fNote').classList.add('bad');}}
 else if(a==='pidecancel')RRAmigos.cancelAsk(c);
 else if(a==='pideok'){if(room.players.length>=RRNet.MAX_PLAYERS){RRAmigos.answerJoin(c,false,'llena');$('fNote').textContent='Tu sala está llena.';$('fNote').classList.add('bad');}else{RRAmigos.answerJoin(c,true);$('fNote').textContent=(f?f.name:c)+' está entrando a tu sala.';$('fNote').classList.remove('bad');RRAudio.blip('ok');}}
 else if(a==='pideno')RRAmigos.answerJoin(c,false);
 else if(a==='del'){if(confirm('¿Eliminar a '+(f?f.name:c)+' de tus amigos?'))RRAmigos.remove(c);}
 else if(a==='acc'){RRAmigos.accept(c);$('fNote').textContent='¡Ahora son amigos!';$('fNote').classList.remove('bad');RRAudio.blip('ok');}
 else if(a==='dec')RRAmigos.decline(c);else if(a==='cancel')RRAmigos.cancel(c);});
$('fBack').addEventListener('click',()=>{fChatWith=null;renderFriends();setTimeout(()=>RRNav.first(),20);});
const fSendMsg=()=>{const v=$('fMsgIn').value;if(fChatWith&&RRAmigos.message(fChatWith,v)){$('fMsgIn').value='';$('fMsgs').scrollTop=1e9;}};
$('fMsgSend').addEventListener('click',fSendMsg);$('fMsgIn').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();fSendMsg();}});
$('fRoomSend').addEventListener('click',()=>{const rc=roomCodeNow();if(fChatWith&&rc)RRAmigos.message(fChatWith,'¡Únete a mi sala!',rc);});
$('fMsgs').addEventListener('click',e=>{const b=e.target.closest('button[data-join]');if(b)joinFromInvite(b.dataset.join);});
RRAmigos.on('change',()=>{renderFriends();});
// presencia: cada 1,5 s se avisa a los amigos si estoy en una sala (y cuántos somos); solo se envía si cambió
let fDentroK='';
setInterval(()=>{if(!window.RRAmigos||!RRAmigos.setPresence)return;const rc=roomCodeNow();RRAmigos.setPresence(rc?{room:rc,n:Math.max(1,room.players.length),max:RRNet.MAX_PLAYERS,juega:state!=='menu'}:null);
 const k=[...enMiSala()].join(',');if(k!==fDentroK){fDentroK=k;renderFriends();}},1500);
RRAmigos.on('notify',n=>{if(n.kind==='msg'&&fOpen&&fChatWith===n.code)return;
 if(n.kind==='pideok'){friendToast(n.name+' aceptó: entrando a su sala '+n.room+'…');joinFromInvite(n.room);return;}
 if(n.kind==='pideno'){friendToast(n.why==='llena'?'La sala de '+n.name+' está llena':n.name+' no aceptó tu petición para unirte');return;}
 if(n.kind==='pide'){friendToast(n.name+' quiere unirse a tu partida: ábrelo en Amigos');RRAudio.blip('ok');return;}
 friendToast(n.kind==='spoof'?'⚠️ Alguien intentó conectarse como '+n.name+' con otra clave: se bloqueó':n.kind==='req'?n.name+' te envió una solicitud de amistad':n.kind==='acc'?n.name+' aceptó tu solicitud: ¡ya son amigos!':n.kind==='dec'?n.name+' rechazó tu solicitud':n.name+': '+n.text);
 if(!document.documentElement.classList.contains('playing'))RRAudio.blip('ok');});

/* ---------- controles táctiles: en teléfonos y tabletas, los botones en pantalla simulan el teclado (y pausa) ---------- */
touchReady=true;applyTouchMode();
const touchCode=act=>{const k=RRConfig.settings.keys.kb1[act];return k&&k[0]?k[0]:null;};
const isPlaying=()=>document.documentElement.classList.contains('playing');
function touchDown(el,act){if(!isPlaying())return;el.classList.add('on');
 if(act==='pause'){if(state==='play')openPause();return;}
 const code=touchCode(act);if(code){if(!keys[code])pressed[code]=true;keys[code]=true;}if(navigator.vibrate)try{navigator.vibrate(8);}catch(e){}}
function touchUp(el,act){el.classList.remove('on');const code=touchCode(act);if(code)keys[code]=false;}
for(const b of document.querySelectorAll('#touch .tb[data-act]')){
 b.addEventListener('pointerdown',e=>{e.preventDefault();try{b.setPointerCapture(e.pointerId);}catch(err){}touchDown(b,b.dataset.act);});
 for(const ev of['pointerup','pointercancel','lostpointercapture'])b.addEventListener(ev,()=>touchUp(b,b.dataset.act));
 b.addEventListener('contextmenu',e=>e.preventDefault());}
/* cruceta de izquierda/derecha: se desliza el dedo de un lado a otro sin levantarlo */
{const pill=$('tPill'),halves={l:pill.querySelector('[data-side=l]'),r:pill.querySelector('[data-side=r]')};let pid=null,side=null;
 const setSide=sd=>{if(sd===side)return;if(side){halves[side].classList.remove('on');const c=touchCode(side);if(c)keys[c]=false;}side=sd;
  if(sd&&isPlaying()){halves[sd].classList.add('on');const c=touchCode(sd);if(c){if(!keys[c])pressed[c]=true;keys[c]=true;}}};
 const sideAt=e=>{const r=pill.getBoundingClientRect();return e.clientX<r.left+r.width/2?'l':'r';};
 pill.addEventListener('pointerdown',e=>{e.preventDefault();pid=e.pointerId;try{pill.setPointerCapture(pid);}catch(err){}setSide(sideAt(e));});
 pill.addEventListener('pointermove',e=>{if(e.pointerId===pid)setSide(sideAt(e));});
 for(const ev of['pointerup','pointercancel','lostpointercapture'])pill.addEventListener(ev,e=>{if(e.pointerId===pid){pid=null;setSide(null);}});
 pill.addEventListener('contextmenu',e=>e.preventDefault());}
/* ---------- distribución de los controles táctiles (Opciones → Controles táctiles) ----------
   Cada control (cruceta, saltar, anclar, golpe, habilidad, empujar, cambio de ave y pausa) se puede arrastrar a cualquier
   parte de la pantalla; se guarda su centro en fracción del ancho/alto, así sirve en cualquier tamaño de pantalla. */
const touchRoot=$('touch');
function hudLayout(){try{return JSON.parse(RRConfig.settings.hud.layout||'{}')||{};}catch(e){return{};}}
function applyHud(){const H=RRConfig.settings.hud,L=hudLayout();touchRoot.style.setProperty('--to',H.opacity);touchRoot.style.setProperty('--ts',H.size);
 for(const el of touchRoot.querySelectorAll('[data-hud]')){const q=L[el.dataset.hud];
  if(q&&isFinite(q.x)&&isFinite(q.y)){el.classList.add('hudfree');el.style.left=clamp(q.x,0,1)*100+'%';el.style.top=clamp(q.y,0,1)*100+'%';}
  else{el.classList.remove('hudfree');el.style.left=el.style.top='';}}}
applyHud();
let hudDrag=null;
const hudEditing=()=>document.documentElement.classList.contains('touchedit');
function hudMove(e){if(!hudDrag||e.pointerId!==hudDrag.id)return;const{el,R}=hudDrag,r=el.getBoundingClientRect(),hw=Math.min(.5,r.width/2/R.width),hh=Math.min(.5,r.height/2/R.height);
 const x=clamp((e.clientX-hudDrag.dx-R.left)/R.width,hw,1-hw),y=clamp((e.clientY-hudDrag.dy-R.top)/R.height,hh,1-hh);
 el.classList.add('hudfree');el.style.left=x*100+'%';el.style.top=y*100+'%';hudDrag.x=x;hudDrag.y=y;}
touchRoot.addEventListener('pointerdown',e=>{if(!hudEditing())return;const el=e.target.closest('[data-hud]');if(!el||el.classList.contains('tdiamond'))return;
 e.preventDefault();e.stopPropagation();const R=touchRoot.getBoundingClientRect(),r=el.getBoundingClientRect();
 hudDrag={el,id:e.pointerId,R,dx:e.clientX-(r.left+r.width/2),dy:e.clientY-(r.top+r.height/2)};el.classList.add('drag');try{touchRoot.setPointerCapture(e.pointerId);}catch(err){}},true);
touchRoot.addEventListener('pointermove',e=>{if(hudDrag){e.preventDefault();hudMove(e);}},true);
for(const ev of['pointerup','pointercancel'])touchRoot.addEventListener(ev,e=>{if(!hudDrag||e.pointerId!==hudDrag.id)return;const{el,x,y}=hudDrag;el.classList.remove('drag');hudDrag=null;
 if(x!==undefined){const L=hudLayout();L[el.dataset.hud]={x:+x.toFixed(4),y:+y.toFixed(4)};RRConfig.settings.hud.layout=JSON.stringify(L);RRConfig.saveSettings();}},true);
function openHudEdit(){applyHud();document.documentElement.classList.add('touchedit');const b=$('hudDone');if(b)b.focus();}
function closeHudEdit(){document.documentElement.classList.remove('touchedit');if(curPanel==='options'){renderOptions();const b=$('hEdit');if(b)b.focus();}}
$('hudDone').addEventListener('click',closeHudEdit);
$('hudReset').addEventListener('click',()=>{RRConfig.settings.hud.layout='';RRConfig.saveSettings();applyHud();});
addEventListener('keydown',e=>{if(hudEditing()&&(e.code==='Escape'||e.code==='Enter')){e.preventDefault();e.stopImmediatePropagation();closeHudEdit();}},true);
/* en vertical se pausa la partida (el aviso pide girar el teléfono) */
{const pm=matchMedia('(orientation:portrait)');const onRot=()=>{if(!TOUCH_UI)return;if(pm.matches&&state==='play')openPause();setTimeout(resize,250);};
 if(pm.addEventListener)pm.addEventListener('change',onRot);else if(pm.addListener)pm.addListener(onRot);}

/* ---------- arranque: logo de Renderk Studio → video de introducción (siempre con sonido) → pantalla de inicio ---------- */
const INTRO_SRC='video/Intro%20Run%20Rooster%20Run.mp4',introVid=$('introVid');
let bootTimer=0,introBad=false,bootDone=false,introWaiting=false;
/* pantalla completa: el navegador solo la concede tras un gesto del usuario, así que se pide en el primer toque o tecla */
// En celular y tableta se vuelve a pedir en cada toque mientras no esté puesta (Android la quita con el botón atrás),
// salvo que el jugador la haya apagado en Opciones. Solo cuentan los gestos que el navegador acepta: soltar el dedo, clic o tecla.
let fsAsked=false,fsBusy=false,fsUserOff=false;
function autoFull(e){if(document.fullscreenElement||document.webkitFullscreenElement||fsBusy||fsUserOff)return;if(fsAsked&&!window.RR_MOBILE)return;
 if(e&&e.type==='keydown'&&(e.key==='Escape'||e.key==='F11'))return;
 const el=document.documentElement,rq=el.requestFullscreen||el.webkitRequestFullscreen;if(!rq)return;fsAsked=true;fsBusy=true;
 const lock=()=>{try{if(screen.orientation&&screen.orientation.lock)screen.orientation.lock('landscape').catch(()=>{});}catch(err){}if(window.RR_VP)window.RR_VP();};
 try{const p=rq.call(el,{navigationUI:'hide'});if(p&&p.then)p.then(()=>{fsBusy=false;lock();},()=>{fsBusy=false;});else{fsBusy=false;lock();}}catch(err){fsBusy=false;}}
function bootHints(){const pad=RRPad.count>0,A=RRPad.html(RRPad.confirmIdx());$('studioHint').innerHTML=TOUCH_UI&&!pad?'Toca para saltar':(pad?A:'<span class="gl key">Enter</span>')+' Saltar';$('introSkipGl').innerHTML=$('studioNextGl').innerHTML=pad?A:TOUCH_UI?'':'<span class="gl key">Enter</span>';}
function bootStudio(){show('studio');bootHints();const st=panels.studio;st.classList.remove('go','out');void st.offsetWidth;st.classList.add('go');
 // con datos ahorrados o red 2G/3G no se baja el video (12 MB): del logo se pasa directo al inicio
 if(typeof slowNet==='function'&&slowNet())introBad=true;else{introVid.preload='auto';introVid.src=INTRO_SRC;try{introVid.load();}catch(e){}}
 studioWait=false;$('studioNextBox').classList.add('hide');$('studioHint').classList.remove('hide');clearTimeout(bootTimer);bootTimer=setTimeout(studioDone,3700);}
/* el video solo puede sonar si la persona ya tocó la página: si tocó durante el logo, sigue solo; si no, el logo espera en «Siguiente» */
let studioWait=false;
const hasActivation=()=>!!(navigator.userActivation&&navigator.userActivation.hasBeenActive);
function studioDone(){if(curPanel!=='studio')return;if(hasActivation()){leaveStudio();return;}
 studioWait=true;$('studioHint').classList.add('hide');$('studioNextBox').classList.remove('hide');$('studioNext').focus({preventScroll:true});}
function leaveStudio(){if(curPanel!=='studio'||panels.studio.classList.contains('out'))return;studioWait=false;$('studioNextBox').classList.add('hide');clearTimeout(bootTimer);panels.studio.classList.add('out');bootTimer=setTimeout(playIntro,500);}
function playIntro(){if(curPanel!=='studio')return;panels.studio.classList.remove('out');if(introBad){toPress();return;}
 show('intro');bootHints();introWaiting=false;$('introProg').style.width='0';
 try{introVid.currentTime=0;}catch(e){}introVid.muted=false;introVid.volume=1; // siempre con sonido: no hay botón ni tecla para silenciarlo
 startIntroPlayback();}
function startIntroPlayback(){const pr=introVid.play();
 if(pr&&pr.catch)pr.catch(err=>{if(curPanel!=='intro')return;
  // el navegador no deja sonar un video antes de que el usuario toque algo: el video arranca igual, solo, y el sonido
  // entra con el primer toque, clic o tecla (sin avisos ni pantallas intermedias)
  if(err&&err.name==='NotAllowedError'){introWaiting=true;introVid.muted=true;const p2=introVid.play();if(p2&&p2.catch)p2.catch(()=>{if(curPanel==='intro')toPress();});}else toPress();});
 clearTimeout(bootTimer);bootTimer=setTimeout(()=>{if(curPanel==='intro'&&introVid.currentTime<.05)endIntro();},8000);}
function introGesture(){if(!introWaiting)return;introWaiting=false;autoFull();introVid.muted=false;introVid.volume=1;
 const p=introVid.play();if(p&&p.catch)p.catch(()=>{if(curPanel!=='intro')return;introWaiting=true;introVid.muted=true;introVid.play().catch(()=>{});});}
function endIntro(){if(curPanel!=='intro'||panels.intro.classList.contains('out'))return;clearTimeout(bootTimer);panels.intro.classList.add('out');setTimeout(toPress,550);}
function toPress(){clearTimeout(bootTimer);introWaiting=false;try{introVid.pause();introVid.removeAttribute('src');introVid.load();}catch(e){}panels.intro.classList.remove('out');bootDone=true;if(PANELS[curPanel]==='press')show('press');}
function bootSkip(){if(curPanel==='studio')leaveStudio();else if(curPanel==='intro')endIntro();}
introVid.addEventListener('ended',endIntro);
introVid.addEventListener('error',()=>{if(!introVid.getAttribute('src'))return;introBad=true;if(curPanel==='intro')toPress();});
introVid.addEventListener('timeupdate',()=>{if(introVid.duration)$('introProg').style.width=(introVid.currentTime/introVid.duration*100).toFixed(2)+'%';});
$('introSkip').addEventListener('click',e=>{e.stopPropagation();endIntro();});
$('studioNext').addEventListener('click',e=>{e.stopPropagation();leaveStudio();});
panels.intro.addEventListener('pointerdown',()=>{if(introWaiting)introGesture();});
panels.studio.addEventListener('pointerdown',leaveStudio);
for(const ev of['pointerup','touchend','click','keydown'])addEventListener(ev,autoFull,true);
addEventListener('keydown',e=>{if(curPanel!=='studio'&&curPanel!=='intro')return;
 if(curPanel==='studio'&&studioWait){e.preventDefault();e.stopImmediatePropagation();if(!e.repeat)leaveStudio();return;}
 if(curPanel==='intro'&&introWaiting){e.preventDefault();e.stopImmediatePropagation();if(!e.repeat)introGesture();return;}
 if(['Enter','NumpadEnter','Space','Escape'].includes(e.code)){e.preventDefault();e.stopImmediatePropagation();if(!e.repeat)bootSkip();}},true);

/* ---------- arranque ---------- */
renderTitle();renderHints();renderLobby();if(location.hash==='#debug')show('press');else if(!EDITOR)bootStudio(); // #editor: lo arranca js/editor.js
requestAnimationFrame(frame);
/* ---------- editor de escenarios (#editor): puente con js/editor.js ----------
   Solo existe con #editor en la URL. El editor modifica el nivel en vivo (L) y vuelve a armar las piezas dinámicas. */
if(EDITOR)window.RREditorAPI={
 get L(){return L;},LEVELS,get levelIdx(){return levelIdx;},cam,cv,get ctx(){return ctx;},get W(){return W;},get H(){return H;},
 get state(){return state;},get testing(){return !!(ED&&ED.testing);},ESC11,FAUNA,CHASERS,TEX,ok,hudText,screenToWorld,lobby,g11Defaults,
 register(e){ED=e;},
 // entra al modo edición con el subnivel idx (sin aves, sin perseguidor y sin simulación)
 // subnivel nuevo creado en el editor: se arma igual que los de niveles/*.js
 nuevoNivel(sub,d){(window.RR_NIVELES=window.RR_NIVELES||{})[sub]=d;const LV=levelFromData(sub,d.name||sub);LV.esc=parseInt(sub)||1;return LV;},
 enter(idx){if(idx!==undefined){levelIdx=idx;L=LEVELS[idx];}levelAssets(L);refreshLevel();
  chickens=[];segs=[];players=[];P=null;tour=null;titleCard=null;banner=null;dying=null;pops.length=0;parts.length=0;projs.length=0;deathFx.length=0;
  state='edit';curPanel='';hideOv();document.documentElement.classList.remove('playing');RRAudio.play(L.music||'escenario1');},
 refresh:refreshLevel,chorroFin:o=>{if(o.fin!=null)return o.fin;const q=chorro13(o);return groundBelow(q.x,q.y+8,1400)??0;},chorro:o=>chorro13(o),reloadAssets:()=>{g11Extra(L);},
 // prueba el nivel tal como está; con (x,y) el equipo aparece ahí en vez de en el primer nido
 test(x,y,noChaser){practice=true;lobby.chaser=noChaser?'ninguno':'nivel';prefetchMatch(L);realStart();if(tour&&x!==undefined)endTour();if(x!==undefined)titleCard=null; // «Probar» desde el inicio hace el recorrido del mapa, como en una partida
  if(x!==undefined){chickens.forEach((c,i)=>{c.x=x+(i-(N-1)/2)*34;c.y=y;c.vx=c.vy=0;});cam.x=x;cam.y=y;}},
 nests:()=>L.cps,show};
function refreshLevel(){delete L._route;resetDynamics();}
// gancho de pruebas automáticas: solo con #debug en la URL
if(location.hash==='#debug')window.RRR={
 start(lv,count,chars,chaser){levelIdx=lv;lobby.count=count;(chars||[]).forEach((c,i)=>lobby.slots[i].char=c);lobby.chaser=chaser||'nivel';practice=false;realStart();},
 run(sec,inp){for(let t=0;t<sec&&state==='play';t+=1/60){if(inp)inp(chickens,t);for(let k=0;k<4;k++){step(DT);for(const c of chickens){c.ctrl.pu=c.ctrl.hit=false;c.ctrl.jp=c.ctrl.ap=c.ctrl.ab=c.ctrl.ab2=false;}}post(1/60);}return this.info();},
 info(){return{state,blood:+blood.toFixed(1),cp:cpIndex,P:P&&{key:P.key,state:P.state,phys:P.phys,dist:Math.round(P.dist),x:Math.round(P.x),y:Math.round(P.y)},ch:chickens.map(c=>({n:c.def.name,x:Math.round(c.x),y:Math.round(c.y),st:c.st,caught:!!c.caught,dead:c.dead})),gates:gates.map(g=>g.open),fragile:fragile.map(f=>f.broken)};},
 get room(){return room;},get chickens(){return chickens;},get fauna(){return fauna;},pops:()=>pops,get boxes(){return boxes;},get pegs(){return pegs;},get P(){return P;},get g15(){return g15;},get cpIndex(){return cpIndex;},set cpIndex(v){cpIndex=v;},get gates(){return gates;},get fragile(){return fragile;},get L(){return L;},
 cut:(src,tol)=>new Promise(r=>cutPortrait(src,r,tol)),mesh:()=>PORTRAIT_MESH,
 rigPreview(cv,list){const sv=ctx;ctx=cv.getContext('2d');try{for(const it of list){ctx.save();ctx.translate(it.x,it.y);ctx.scale(it.s||1,it.s||1);
   if(it.chaser){const K=CHASERS[it.chaser],p={K,h:K.h,face:1,vx:it.moving?200:0,grounded:true,walk:it.walk||0,state:it.state||'chase'};drawChaserSpr(p,it.t||0);}
   else{const d=DEFS[it.def],q=legPose({vy:it.vy||0},it.st,it.t||0);drawRig(d.rig,d.frames.idle.h,.5,.22,q[0],q[1],q[2],q[3]);}ctx.restore();}}finally{ctx=sv;}},
 g11:()=>g11,g12:()=>g12,g13:()=>g13,g14:()=>g14,tut:()=>tutorial,startTut:()=>startTutorial(),actores:()=>actores,actH:o=>actH(o),cp:k=>{cpIndex=k;respawn();},tour:()=>tour,skipTour:()=>{if(entry12)entry12End();if(tour)endTour();},entry:()=>entry12,route:()=>routeOf(),
 defs:()=>DEFS.map(d=>[d.name,d.frames.idle&&d.frames.idle.w,d.frames.idle&&d.frames.idle.h,d.frames.idle&&d.frames.idle.cx,!!d.fullAnim,!!d.look]),
 renderRoom,renderOnline,cuts:()=>({aves:DEFS.filter(d=>d.cut).map(d=>({name:d.name,img:d.frames.idle.img})),perseguidores:Object.values(CHASERS).filter(K=>K.spr).map(K=>({name:K.name,img:K.spr.img}))}),
 use:c=>useAbility(c),use2:c=>useAbility2(c),AB2,kill:(c,how)=>kill(c,how),capture:c=>capture(c),pause(){state='pause';},show,snapshot,applySnap,LEVELS};
}
