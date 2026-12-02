/* Run! Rooster Run! — salas online P2P (WebRTC con PeerJS).
   Anfitrión autoritativo: simula la partida; los invitados solo envían controles.
   El servidor público de PeerJS solo presenta a los equipos; los datos van directo entre ellos.
   Limitación conocida: los miembros de una sala pueden ver la IP de los demás (en Godot se usará la retransmisión de Steam). */
'use strict';
(function(){
const PEERJS_URL='https://unpkg.com/peerjs@1.5.4/dist/peerjs.min.js';
const PREFIX='rrr-proto-v1-';
const VERSION=1,MAX_PLAYERS=6,MAX_MSG=90; // mensajes por segundo por invitado
const CODE_CH='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const FROM_CLIENT=new Set(['hello','pick','ready','in','bye','ping','voz']);
const FROM_HOST=new Set(['welcome','lobby','start','snap','end','full','bye','badver','rumble','toRoom']);
let libP=null;
function lib(){if(window.Peer)return Promise.resolve();
 if(!libP)libP=new Promise((res,rej)=>{const s=document.createElement('script');s.src=PEERJS_URL;s.crossOrigin='anonymous';s.onload=res;s.onerror=()=>{libP=null;s.remove();rej(new Error('No se pudo cargar la librería de red. ¿Hay conexión a internet?'));};document.head.appendChild(s);});
 return libP;}
const net={role:null,code:null,myId:null,peer:null,host:null,conns:new Map(),handlers:{}};
const emit=(t,...a)=>{const f=net.handlers[t];if(f)try{f(...a);}catch(e){console.error(e);}};
function on(t,f){net.handlers[t]=f;}
function newCode(){let s='';for(let i=0;i<5;i++)s+=CODE_CH[Math.floor(Math.random()*CODE_CH.length)];return s;}
function normCode(c){return String(c||'').toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,5);}
function openPeer(id){return new Promise((res,rej)=>{const p=id?new window.Peer(id,{debug:0}):new window.Peer({debug:0});let done=false;
 p.on('call',c=>{const f=net.handlers.call;if(f)try{f(c);}catch(e){console.error(e);}else try{c.close();}catch(e){}});
 const to=setTimeout(()=>{if(!done){done=true;p.destroy();rej(new Error('El servidor de conexión no responde.'));}},12000);
 p.on('open',id2=>{if(done)return;done=true;clearTimeout(to);res(p);});
 p.on('error',e=>{if(!done){done=true;clearTimeout(to);p.destroy();rej(e);}else emit('error',friendly(e));});
 p.on('disconnected',()=>{if(net.peer===p&&!p.destroyed)p.reconnect();});});}
function friendly(e){const t=e&&e.type;return t==='peer-unavailable'?'No existe una sala con ese código.':t==='network'||t==='server-error'||t==='socket-error'?'Problema de red con el servidor de conexión.':t==='browser-incompatible'?'Este navegador no soporta WebRTC.':(e&&e.message)||'Error de red.';}
function okMsg(d,set){return d&&typeof d==='object'&&!Array.isArray(d)&&typeof d.t==='string'&&set.has(d.t);}

async function host(){await lib();leave();let p=null,err=null;
 for(let i=0;i<5&&!p;i++){const code=newCode();try{p=await openPeer(PREFIX+code);net.code=code;}catch(e){err=e;if(!(e&&e.type==='unavailable-id'))break;}}
 if(!p)throw new Error(friendly(err));
 net.peer=p;net.role='host';net.myId='host';
 p.on('connection',c=>{
  c.on('open',()=>{if(net.conns.size>=MAX_PLAYERS-1){c.send({t:'full'});setTimeout(()=>c.close(),300);return;}
   const info={c,n:0,win:performance.now()};net.conns.set(c.peer,info);});
  c.on('data',d=>{const info=net.conns.get(c.peer);if(!info)return;const now=performance.now();if(now-info.win>1000){info.win=now;info.n=0;}if(++info.n>MAX_MSG)return;
   if(!okMsg(d,FROM_CLIENT))return;if(d.t==='hello'&&d.v!==VERSION){c.send({t:'badver'});setTimeout(()=>c.close(),300);return;}emit('msg',c.peer,d);});
  c.on('close',()=>{if(net.conns.delete(c.peer))emit('leave',c.peer);});
  c.on('error',()=>{});});
 return net.code;}
async function join(code){code=normCode(code);if(code.length!==5)throw new Error('El código tiene 5 letras o números.');
 await lib();leave();const p=await openPeer();net.peer=p;
 await new Promise((res,rej)=>{const c=p.connect(PREFIX+code,{reliable:true,serialization:'json'});let done=false;
  const to=setTimeout(()=>{if(!done){done=true;rej(new Error('No se encontró la sala '+code+'.'));}},10000);
  p.on('error',e=>{if(!done){done=true;clearTimeout(to);rej(new Error(friendly(e)));}});
  c.on('open',()=>{if(done)return;done=true;clearTimeout(to);net.host=c;net.role='client';net.code=code;net.myId=p.id;res();});
  c.on('data',d=>{if(okMsg(d,FROM_HOST))emit('msg','host',d);});
  c.on('close',()=>{if(net.host===c){net.host=null;emit('hostLost');}});});
 return code;}
function send(id,msg){const i=net.conns.get(id);if(i&&i.c.open)i.c.send(msg);}
function broadcast(msg){for(const i of net.conns.values())if(i.c.open)i.c.send(msg);}
function toHost(msg){if(net.host&&net.host.open)net.host.send(msg);}
function kick(id){const i=net.conns.get(id);if(i){i.c.send({t:'bye'});setTimeout(()=>i.c.close(),200);}}
function leave(){try{if(net.role==='client')toHost({t:'bye'});else if(net.role==='host')broadcast({t:'bye'});}catch(e){}
 for(const i of net.conns.values())try{i.c.close();}catch(e){}net.conns.clear();
 const h=net.host;net.host=null;if(h)try{h.close();}catch(e){} // se anula antes de cerrar: salir a propósito no cuenta como conexión perdida
 if(net.peer)try{net.peer.destroy();}catch(e){}net.peer=null;net.role=null;net.code=null;net.myId=null;}
addEventListener('beforeunload',leave);
window.RRNet={host,join,leave,send,broadcast,toHost,kick,on,normCode,VERSION,MAX_PLAYERS,
 get role(){return net.role;},get code(){return net.code;},get myId(){return net.myId;},peers:()=>[...net.conns.keys()],
 get peer(){return net.peer;},get selfPeerId(){return net.peer&&net.peer.id||null;},
 peerIdOf:id=>id==='host'?(net.code?PREFIX+net.code:null):id};
})();
