/* Run! Rooster Run! — mandos: detección (Xbox, PlayStation, Switch, GameSir, 8BitDo y genéricos), mandos con mapeo
   no estándar, estilo de botones en pantalla, avisos de conexión y último dispositivo usado (teclado o mando). */
'use strict';
(function(){
// nombres por posición del "mapeo estándar" del navegador (0 = botón de abajo, 1 = derecha, 2 = izquierda, 3 = arriba)
const NAMES={
 xbox:['A','B','X','Y','LB','RB','LT','RT','View','Menu','LS','RS','↑','↓','←','→','Xbox'],
 ps5:['✕','○','□','△','L1','R1','L2','R2','Create','Options','L3','R3','↑','↓','←','→','PS'],
 ps4:['✕','○','□','△','L1','R1','L2','R2','Share','Options','L3','R3','↑','↓','←','→','PS'],
 switch:['B','A','Y','X','L','R','ZL','ZR','−','+','LS','RS','↑','↓','←','→','Home']};
const FACE={xbox:['#5dc23c','#ec4a3f','#3f8ee6','#f5c518'],ps5:['#9db8ff','#ff6f6f','#ff92d8','#3fd9a8'],ps4:['#9db8ff','#ff6f6f','#ff92d8','#3fd9a8'],switch:['#f4f4f4','#f4f4f4','#f4f4f4','#f4f4f4']};
const STYLES=[['auto','Automático (según el mando)'],['xbox','Xbox Series / Xbox One'],['ps5','PlayStation 5 (DualSense)'],['ps4','PlayStation 4 (DualShock 4)'],['switch','Nintendo Switch (Pro / Joy-Con)']];
const FAMILY={xbox:'Xbox',ps5:'PlayStation 5',ps4:'PlayStation 4',switch:'Nintendo Switch',generic:'genérico'};
const cfg=()=>window.RRConfig.settings.pad;

/* ---------- lectura de mandos ----------
   Todo el juego llama a navigator.getGamepads(); aquí se envuelve para que los mandos con mapeo no estándar
   (DirectInput, algunos modos de GameSir, 8BitDo, mandos USB genéricos) lleguen con el mismo orden que un mando estándar. */
const rawGet=navigator.getGamepads?navigator.getGamepads.bind(navigator):()=>[];
let source=rawGet;
const hatAxis={};
const HAT=[[-1,1,0,0,0],[-.714,1,0,0,1],[-.429,0,0,0,1],[-.143,0,1,0,1],[.143,0,1,0,0],[.429,0,1,1,0],[.714,0,0,1,0],[1,1,0,1,0]]; // valor, arriba, abajo, izquierda, derecha
const btn=p=>({pressed:!!p,touched:!!p,value:p?1:0});
function normalize(gp){if(!gp||gp.mapping==='standard')return gp;
 const raw=i=>!!(gp.buttons[i]&&gp.buttons[i].pressed),ax=gp.axes||[];
 // la cruceta llega como "hat" (un eje que en reposo vale ~1.29) o como ejes 6/7 en Firefox
 if(hatAxis[gp.index]===undefined){const h=ax.findIndex(a=>a>1.05);if(h>=0)hatAxis[gp.index]=h;}
 let u=raw(12),d=raw(13),l=raw(14),r=raw(15);const h=hatAxis[gp.index];
 if(h!==undefined&&ax[h]!==undefined&&ax[h]<=1.01){const v=ax[h],m=HAT.find(e=>Math.abs(e[0]-v)<.12);if(m){u=u||!!m[1];d=d||!!m[2];l=l||!!m[3];r=r||!!m[4];}}
 else if(h===undefined&&ax.length>=8&&gp.buttons.length<13){u=u||ax[7]<-.5;d=d||ax[7]>.5;l=l||ax[6]<-.5;r=r||ax[6]>.5;}
 const buttons=[];for(let i=0;i<17;i++)buttons.push(i>=12&&i<=15?btn([u,d,l,r][i-12]):gp.buttons[i]||btn(false));
 const rs=ax.length>=6&&h!==2&&h!==5?[ax[2]||0,ax[5]||0]:[ax[2]||0,ax[3]||0];
 return{index:gp.index,id:gp.id,mapping:'standard',rawMapping:gp.mapping||'',connected:gp.connected,timestamp:gp.timestamp,buttons,axes:[ax[0]||0,ax[1]||0,rs[0],rs[1]],vibrationActuator:gp.vibrationActuator};}
const readPads=()=>[...(source()||[])].map(g=>g&&normalize(g));
try{navigator.getGamepads=readPads;}catch(err){console.warn('[mando] no se pudo envolver getGamepads',err);}
function list(){return readPads().filter(Boolean);}

const cleanId=id=>String(id||'').replace(/\s*\(.*$/,'').replace(/^[0-9a-f]{4}-[0-9a-f]{4}-/i,'').trim().slice(0,40)||'Mando';
function detect(gp){const raw=String(gp&&gp.id||''),id=raw.toLowerCase();
 const v=(id.match(/vendor:\s*([0-9a-f]{4})/)||id.match(/^([0-9a-f]{4})-[0-9a-f]{4}-/)||[])[1]||'',p=(id.match(/product:\s*([0-9a-f]{4})/)||id.match(/^[0-9a-f]{4}-([0-9a-f]{4})-/)||[])[1]||'';
 const named=cleanId(raw);
 // GameSir (G7, G7 Pro, G7 SE, T4...): distribución de Xbox
 if(v==='3537'||/gamesir/.test(id))return{type:'xbox',name:/gamesir/.test(id)?named:'GameSir'};
 if(v==='045e'||/xbox|xinput/.test(id))return{type:'xbox',name:/series|0b12|0b13/.test(id+p)?'Mando Xbox Series':'Mando Xbox (XInput)'};
 if(v==='054c'||/dualsense|dualshock|playstation/.test(id)){
  if(/dualsense/.test(id)||p==='0ce6'||p==='0df2')return{type:'ps5',name:p==='0df2'||/edge/.test(id)?'DualSense Edge':'DualSense'};
  return{type:'ps4',name:'DualShock 4'};}
 // Nintendo solo con su fabricante o su nombre: muchos mandos de otras marcas se llaman "Pro Controller"
 if(v==='057e'||/nintendo|joy-con/.test(id)||(!v&&/^pro controller/.test(id)))return{type:'switch',name:p==='2006'?'Joy-Con (L)':p==='2007'?'Joy-Con (R)':p==='200e'||/joy-con/.test(id)?'Joy-Con':'Pro Controller'};
 if(v==='2dc8'||/8bitdo/.test(id))return{type:'xbox',name:/8bitdo/.test(id)?named:'8BitDo'};
 return{type:'generic',name:named};}
/* estilo de los botones en pantalla: el elegido en Opciones o el del mando k (o el primero conectado) */
function style(k){const s=cfg().style;if(s&&s!=='auto'&&NAMES[s])return s;const pads=list(),gp=pads[k|0]||pads[0];const t=gp?detect(gp).type:'xbox';return NAMES[t]?t:'xbox';}
const label=(i,st)=>(NAMES[st||style()]||NAMES.xbox)[i]||('Botón '+i);
function kind(i){return i<=3?'face':i<=7?'sh':i===8||i===9||i===16?'pill':i<=11?'stick':'dpad';}
function html(i,st){if(i===undefined||i===null)return'<span class="gl none">—</span>';st=st||style();const t=label(i,st),k=kind(i),col=k==='face'?FACE[st][i]:'#fff';
 return`<span class="gl ${k} st-${st}" style="--gc:${col}" title="${FAMILY[st]}: ${t}">${t}</span>`;}
/* lo mismo en el canvas del juego; devuelve el ancho usado */
function width(ctx,i,st,size){st=st||style();const t=label(i,st),k=kind(i),s=size||16;if(k==='face')return s;ctx.save();ctx.font=`800 ${Math.round(s*(k==='pill'?.62:.78))}px Nunito,system-ui,sans-serif`;const w=Math.max(s,ctx.measureText(t).width+s*.55);ctx.restore();return w;}
function draw(ctx,x,y,i,st,size){st=st||style();const t=label(i,st),k=kind(i),s=size||16,w=width(ctx,i,st,s);ctx.save();ctx.font=`800 ${Math.round(s*(k==='pill'?.62:.78))}px Nunito,system-ui,sans-serif`;ctx.beginPath();
 if(ctx.roundRect)ctx.roundRect(x,y-s/2,w,s,k==='face'?s/2:k==='sh'?[s*.4,s*.4,s*.2,s*.2]:s*.3);else ctx.rect(x,y-s/2,w,s);
 ctx.fillStyle='#1f1f24';ctx.fill();ctx.lineWidth=2;ctx.strokeStyle='#000';ctx.stroke();
 ctx.fillStyle=k==='face'?FACE[st][i]:'#fff';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(t,x+w/2,y+s*.04);ctx.restore();return w;}
/* aceptar / volver: el botón de abajo acepta en todos los mandos; solo un mando Nintendo de verdad
   (con la opción activada) acepta con A, que está a la derecha */
function nintendo(k){if(!cfg().nintendo)return false;const pads=list(),gp=k===undefined?pads[0]:pads[k];return!!gp&&detect(gp).type==='switch';}
const confirmIdx=k=>nintendo(k)?1:0,backIdx=k=>nintendo(k)?0:1;

/* ---------- avisos ---------- */
let box=null;
function toast(inner,kind,ms){if(!box){box=document.createElement('div');box.id='toasts';box.setAttribute('role','status');box.setAttribute('aria-live','polite');document.body.append(box);}
 const t=document.createElement('div');t.className='toast'+(kind?' '+kind:'');t.innerHTML=inner;box.append(t);while(box.children.length>3)box.firstChild.remove();
 setTimeout(()=>{t.classList.add('out');setTimeout(()=>t.remove(),400);},ms||4200);}
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'})[c]);
const known={};
function describe(gp){const d=detect(gp);return{...d,family:FAMILY[d.type],standard:gp.rawMapping===undefined,vib:!!(gp.vibrationActuator&&gp.vibrationActuator.playEffect)};}
function connected(gp){if(!gp||known[gp.index])return;const pos=list().findIndex(g=>g.index===gp.index),d=describe(gp),n=pos<0?list().length:pos+1;known[gp.index]={...d,n};
 const st=cfg().style!=='auto'?cfg().style:(NAMES[d.type]?d.type:'xbox'),all=list().length;
 if(cfg().toasts)toast(`<span class="ic" aria-hidden="true">🎮</span><b>Mando ${n} conectado</b><span>${esc(d.name)}${d.type!=='generic'?' · '+d.family:''} · ${[0,1,2,3].map(i=>html(i,st)).join('')}</span>${all>1?`<span class="fine2">${all} mandos listos</span>`:'<span class="fine2">Ya puedes navegar y jugar con el mando.</span>'}`);
 if(cfg().vibra&&d.vib)try{gp.vibrationActuator.playEffect('dual-rumble',{duration:160,strongMagnitude:.5,weakMagnitude:.4}).catch(()=>{});}catch(err){}
 setDevice('pad');emit('change',{connected:true,gp,n,info:d});}
function disconnected(index,id){const k=known[index];if(!k)return;delete known[index];
 toast(`<span class="ic" aria-hidden="true">🔌</span><b>Mando ${k.n} desconectado</b><span>${esc(k.name||cleanId(id))}. Reconéctalo para seguir jugando.</span>`,'warn',5200);
 if(!list().length)setDevice('kb');emit('change',{connected:false,n:k.n,info:k});}
addEventListener('gamepadconnected',e=>connected(list().find(g=>g.index===e.gamepad.index)||e.gamepad));
addEventListener('gamepaddisconnected',e=>disconnected(e.gamepad.index,e.gamepad.id));

/* ---------- último dispositivo usado: decide si se muestran teclas o botones ---------- */
let device='kb';const subs={};
function on(ev,fn){(subs[ev]||(subs[ev]=[])).push(fn);}
function emit(ev,a){for(const f of subs[ev]||[])try{f(a);}catch(err){console.warn('[mando]',err);}}
function setDevice(d){if(d===device)return;device=d;document.documentElement.classList.toggle('pad',d==='pad');emit('device',d);}
addEventListener('keydown',()=>setDevice('kb'),true);addEventListener('mousedown',()=>setDevice('kb'),true);
/* sondeo: además de los eventos, se revisa cada cuadro qué mandos hay (algunos navegadores no avisan) */
const prevPress={};
(function poll(){requestAnimationFrame(poll);const pads=list(),seen=new Set();
 for(const gp of pads){seen.add(String(gp.index));if(!known[gp.index])connected(gp);
  const now=gp.buttons.some(b=>b.pressed)||Math.abs(gp.axes[0])>.6||Math.abs(gp.axes[1])>.6;if(now&&!prevPress[gp.index])setDevice('pad');prevPress[gp.index]=now;}
 for(const i of Object.keys(known))if(!seen.has(i))disconnected(+i,'');})();

window.RRPad={NAMES,STYLES,FAMILY,list,detect,describe,cleanId,style,label,html,draw,width,confirmIdx,backIdx,toast,on,get device(){return device;},setDevice,
 get count(){return list().length;},_setSource(fn){source=fn||rawGet;}};
})();
