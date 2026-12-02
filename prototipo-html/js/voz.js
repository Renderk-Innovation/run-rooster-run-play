/* Run! Rooster Run! — chat de voz de las salas online (WebRTC con PeerJS, malla entre los jugadores de la sala).
   - Es opcional: cada jugador lo activa o desactiva y puede silenciar su micrófono (o usar pulsar-para-hablar).
   - Solo se llama a quien también tiene el chat activado (la lista la manda el anfitrión) y solo se contestan
     llamadas de esos jugadores: nadie ajeno a la sala puede entrar al chat.
   - Si el micrófono no está disponible o se niega el permiso, se puede seguir escuchando a los demás. */
'use strict';
(function(){
const cfg=()=>window.RRConfig.settings;
let stream=null,on=false,micWanted=true,talking=false,vol=.9,err='',ac=null,timer=0,gum=null;
const want=new Set(),out=new Map(),inn=new Map(),au=new Map(),an=new Map(),muted=new Set(),subs=[];
const emit=()=>{const s=state();for(const f of subs)try{f(s);}catch(e){console.warn('[voz]',e);}};
const supported=()=>!!(window.isSecureContext&&navigator.mediaDevices&&navigator.mediaDevices.getUserMedia);
function state(){return{on,mic:micWanted,live:!!stream,talking,ptt:!!cfg().voice.ptt,vol,err,supported:supported(),heard:au.size,want:want.size};}

function applyMic(){if(!stream)return;const open=micWanted&&(!cfg().voice.ptt||talking);for(const t of stream.getAudioTracks())t.enabled=open;}
function actx(){if(!ac){const C=window.AudioContext||window.webkitAudioContext;if(C)try{ac=new C();}catch(e){}}if(ac&&ac.state==='suspended')ac.resume().catch(()=>{});return ac;}
function analyse(id,ms){const c=actx();if(!c)return;try{const src=c.createMediaStreamSource(ms),a=c.createAnalyser();a.fftSize=512;src.connect(a);an.set(id,{a,src,buf:new Uint8Array(a.fftSize)});}catch(e){}}
function level(id){const o=an.get(id);if(!o)return 0;o.a.getByteTimeDomainData(o.buf);let s=0;for(let i=0;i<o.buf.length;i++){const v=(o.buf[i]-128)/128;s+=v*v;}return Math.min(1,Math.sqrt(s/o.buf.length)*4);}
function attach(id,ms){detach(id);const a=new Audio();a.srcObject=ms;a.autoplay=true;a.setAttribute('playsinline','');a.volume=muted.has(id)?0:vol;au.set(id,a);a.play().catch(()=>{});analyse(id,ms);emit();}
function detach(id){const a=au.get(id);if(a){try{a.pause();}catch(e){}a.srcObject=null;au.delete(id);}const o=an.get(id);if(o){try{o.src.disconnect();}catch(e){}an.delete(id);}}

function callTo(id){if(!on||!stream||out.has(id)||!window.RRNet||!RRNet.peer)return;
 try{const c=RRNet.peer.call(id,stream,{metadata:{rrr:1}});if(!c)return;out.set(id,c);const gone=()=>{if(out.get(id)===c)out.delete(id);};c.on('close',gone);c.on('error',gone);}catch(e){}}
function onCall(c){if(!on||!want.has(c.peer)){try{c.close();}catch(e){}return;}
 try{c.answer();}catch(e){return;}
 const old=inn.get(c.peer);if(old&&old!==c)try{old.close();}catch(e){}
 inn.set(c.peer,c);c.on('stream',ms=>attach(c.peer,ms));
 const gone=()=>{if(inn.get(c.peer)===c){inn.delete(c.peer);detach(c.peer);emit();}};c.on('close',gone);c.on('error',gone);}
function sync(){if(!on)return;
 for(const id of want)if(!out.has(id))callTo(id);
 for(const[id,c]of out)if(!want.has(id)){try{c.close();}catch(e){}out.delete(id);}
 for(const[id,c]of inn)if(!want.has(id)){try{c.close();}catch(e){}inn.delete(id);detach(id);}}

/* ids de PeerJS de los jugadores que tienen el chat activado (el propio se ignora) */
function setPeers(ids){const self=window.RRNet?RRNet.selfPeerId:null;want.clear();for(const id of ids)if(id&&id!==self)want.add(id);sync();emit();}
async function enable(){if(on)return;err='';
 if(!supported()&&!gum){err=window.isSecureContext?'Tu navegador no permite usar el micrófono.':'El micrófono necesita una página segura (https o localhost).';emit();throw new Error(err);}
 try{stream=await(gum?gum():navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true},video:false}));}
 catch(e){stream=null;err=e&&e.name==='NotAllowedError'?'Permiso de micrófono denegado: solo escucharás a los demás.':e&&e.name==='NotFoundError'?'No se encontró ningún micrófono: solo escucharás a los demás.':'No se pudo abrir el micrófono: solo escucharás a los demás.';}
 on=true;if(stream){applyMic();analyse('self',stream);}
 clearInterval(timer);timer=setInterval(sync,4000);sync();emit();}
function disable(){clearInterval(timer);timer=0;
 for(const c of out.values())try{c.close();}catch(e){}for(const c of inn.values())try{c.close();}catch(e){}
 out.clear();inn.clear();for(const id of[...au.keys()])detach(id);detach('self');
 if(stream)for(const t of stream.getTracks())try{t.stop();}catch(e){}stream=null;on=false;talking=false;err='';want.clear();emit();}
function setMic(v){micWanted=!!v;applyMic();emit();}
const toggleMic=()=>{if(!on||!stream)return false;setMic(!micWanted);return true;};
function talk(b){talking=!!b;applyMic();emit();}
function setVolume(v){vol=Math.max(0,Math.min(1,+v||0));for(const[id,a]of au)a.volume=muted.has(id)?0:vol;emit();}
function setMuted(id,b){if(b)muted.add(id);else muted.delete(id);const a=au.get(id);if(a)a.volume=b?0:vol;emit();}
/* niveles de voz 0..1 de cada jugador que se oye (y 'self'), para mostrar quién habla */
function levels(){const o={};for(const id of an.keys())o[id]=level(id);return o;}

if(window.RRNet)RRNet.on('call',onCall);
vol=Math.max(0,Math.min(1,+cfg().audio.voice||.9));
window.RRVoice={state,enable,disable,setPeers,setMic,toggleMic,talk,setVolume,setMuted,levels,supported,
 isMuted:id=>muted.has(id),onChange:f=>subs.push(f),get on(){return on;},_setGUM(f){gum=f;}};
})();
