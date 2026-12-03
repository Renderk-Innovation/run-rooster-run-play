/* Run! Rooster Run! — música (partes A y B en ciclo) y efectos sintetizados (latidos, pasos, interfaz). */
'use strict';
(function(){
const BASE='../sounds/music/';
const E1='escenario-1/';
const TRACKS={
 menu:['menu-tema-principal.mp3'],
 escenario1:[E1+'escenario-1-el-granero-rustico.mp3'],
 carga1:[E1+'carga-el-granero.mp3'],
 '1.1':[E1+'1.1-el-gallinero-a.mp3',E1+'1.1-el-gallinero-b.mp3'],
 '1.2':[E1+'1.2-pilas-de-heno-a.mp3',E1+'1.2-pilas-de-heno-b.mp3'],
 '1.3':[E1+'1.3-almacen-de-grano-a.mp3',E1+'1.3-almacen-de-grano-b.mp3'],
 '1.4':[E1+'1.4-las-vigas-altas-a.mp3',E1+'1.4-las-vigas-altas-b.mp3'],
 '1.5':[E1+'1.5-escape-por-el-tragaluz-a.mp3',E1+'1.5-escape-por-el-tragaluz-b.mp3'],
};
const cfg=()=>window.RRConfig.settings.audio;
const musicVol=()=>cfg().master*cfg().music;
let cur=null,blocked=false;

/* Reproduce una lista en ciclo: A → B → A → B… (una sola pista = bucle). */
function play(key){
 if(!TRACKS[key])key='escenario1';
 if(cur&&cur.key===key){if(blocked)resume();return;}
 stop();
 const els=TRACKS[key].map(f=>{const a=new Audio(encodeURI(BASE+f));a.preload='auto';a.volume=musicVol();return a;});
 const me={key,els,idx:0};cur=me;
 if(els.length===1)els[0].loop=true;
 else els.forEach((a,i)=>a.addEventListener('ended',()=>{if(cur!==me)return;me.idx=(i+1)%els.length;const n=els[me.idx];n.currentTime=0;n.volume=musicVol();n.play().catch(()=>{blocked=true;});}));
 els.forEach(a=>a.addEventListener('error',()=>{if(!a._off)console.warn('[audio] No se pudo cargar',a.src);}));
 els[0].play().then(()=>{blocked=false;}).catch(()=>{blocked=true;});
}
function stop(){if(!cur)return;const old=cur;cur=null;const a=old.els[old.idx];const v0=a.volume;let k=0;
 const t=setInterval(()=>{k++;a.volume=Math.max(0,v0*(1-k/8));if(k>=8){clearInterval(t);old.els.forEach(e=>{e._off=true;e.pause();e.removeAttribute('src');e.load();});}},60);}
function resume(){if(!cur)return;const a=cur.els[cur.idx];a.volume=musicVol();a.play().then(()=>{blocked=false;}).catch(()=>{});}
function applyVolume(){if(cur)cur.els.forEach(a=>a.volume=musicVol());}
const current=()=>cur?{key:cur.key,part:cur.els.length>1?'AB'[cur.idx]:'',paused:cur.els[cur.idx].paused}:null;

/* ---------- efectos con WebAudio ---------- */
let ac=null,noise=null;
function ctx(){if(!ac){const C=window.AudioContext||window.webkitAudioContext;if(!C)return null;ac=new C();
  noise=ac.createBuffer(1,ac.sampleRate*.3,ac.sampleRate);const d=noise.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;}
 if(ac.state==='suspended')ac.resume().catch(()=>{});return ac;}
function thump(t,freq,vol,dur){const a=ac,o=a.createOscillator(),g=a.createGain();o.type='sine';o.frequency.setValueAtTime(freq*1.6,t);o.frequency.exponentialRampToValueAtTime(freq,t+.05);
 g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+.012);g.gain.exponentialRampToValueAtTime(.0008,t+dur);o.connect(g).connect(a.destination);o.start(t);o.stop(t+dur+.02);}
function heartbeat(level){const a=ctx();if(!a)return;const v=cfg().master*cfg().heart*(.55+.45*level),t=a.currentTime+.01;thump(t,58,v,.16);thump(t+.17,48,v*.75,.2);}
function step(vol){const a=ctx();if(!a)return;const v=cfg().master*cfg().sfx*vol;if(v<=.002)return;const t=a.currentTime+.005,s=a.createBufferSource(),f=a.createBiquadFilter(),g=a.createGain();
 s.buffer=noise;f.type='lowpass';f.frequency.value=320+Math.random()*120;g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.0008,t+.12);s.connect(f).connect(g).connect(a.destination);s.start(t);s.stop(t+.14);
 thump(t,70+Math.random()*10,v*.6,.09);}
function blip(kind){const a=ctx();if(!a)return;const v=cfg().master*cfg().sfx*.25,t=a.currentTime+.005,o=a.createOscillator(),g=a.createGain();
 o.type='triangle';const f=kind==='ok'?660:kind==='back'?330:520;o.frequency.setValueAtTime(f,t);if(kind==='ok')o.frequency.linearRampToValueAtTime(f*1.5,t+.07);
 g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.0008,t+.11);o.connect(g).connect(a.destination);o.start(t);o.stop(t+.12);}

/* Llamar cada cuadro: danger 0..1 (alerta: latidos), near 0..1 (pasos que se acercan, perseguidor oculto). */
let heartT=0,stepT=0;
function tick(dt,danger,near){
 if(danger>0){heartT-=dt;if(heartT<=0){heartbeat(danger);heartT=60/(95+85*danger);}}else heartT=0;
 if(near>0&&danger<=0){stepT-=dt;if(stepT<=0){step(.08+.35*near);stepT=.95-.55*near;}}else stepT=0;}

// desbloquear audio con el primer gesto del usuario (los navegadores lo exigen)
const unlock=()=>{ctx();if(blocked)resume();};
addEventListener('pointerdown',unlock);addEventListener('keydown',unlock);

/* título de inicio: caída con silbido y tres impactos (estruendo) sincronizados con los rebotes de titleBounce (2.4 s) */
function slam(t,vol,big){const a=ctx(),v=cfg().master*cfg().sfx*vol;if(!a||v<=.002)return;
 const s=a.createBufferSource(),f=a.createBiquadFilter(),g=a.createGain();
 s.buffer=noise;f.type='lowpass';f.frequency.value=big?900:520;g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.0008,t+(big?.45:.2));s.connect(f).connect(g).connect(a.destination);s.start(t);s.stop(t+.5);
 thump(t,big?46:64,v*(big?1.1:.7),big?.4:.22);}
function titleDrop(){const a=ctx();if(!a)return;const v=cfg().master*cfg().sfx;if(v<=.002)return;const t0=a.currentTime+.02;
 // silbido de caída: ruido con filtro que sube de tono hasta el primer golpe
 const s=a.createBufferSource(),f=a.createBiquadFilter(),g=a.createGain();s.buffer=noise;f.type='bandpass';f.Q.value=.8;
 f.frequency.setValueAtTime(300,t0);f.frequency.exponentialRampToValueAtTime(2400,t0+.72);
 g.gain.setValueAtTime(0,t0);g.gain.linearRampToValueAtTime(v*.35,t0+.1);g.gain.linearRampToValueAtTime(0,t0+.76);
 s.connect(f).connect(g).connect(a.destination);s.start(t0);s.stop(t0+.8);
 slam(t0+.77,.95,true);slam(t0+1.58,.5,false);slam(t0+2.06,.3,false);}
window.RRAudio={titleDrop,play,stop,resume,applyVolume,current,tick,blip,heartbeat,step,TRACKS,_endForTest(){if(cur)cur.els[cur.idx].dispatchEvent(new Event('ended'));},get blocked(){return blocked;}};
})();
