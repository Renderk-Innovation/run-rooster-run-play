/* Run! Rooster Run! — amigos: solicitudes, presencia (conectado/desconectado) y mensajes entre jugadores.
   Sin servidor propio: cada cuenta tiene un código fijo (nombre de usuario = alias#CÓDIGO) y se conecta al mismo servidor
   público de PeerJS que usan las salas; los datos van directo entre los dos equipos (WebRTC).
   - Se busca a alguien por su nombre de usuario completo (alias#CÓDIGO): sin servidor no hay índice de alias.
   - Si el otro está desconectado, la solicitud o el mensaje quedan en cola y se entregan cuando ambos estén en línea.
   - Limitación conocida (igual que en las salas): dos amigos conectados pueden ver la IP del otro. */
'use strict';
(function(){
const PEERJS_URL='https://unpkg.com/peerjs@1.5.4/dist/peerjs.min.js';
const PREFIX='rrr-amigo-v1-',CODE_RE=/^[A-HJ-NP-Z2-9]{6}$/,ROOM_RE=/^[A-Z0-9]{5}$/;
const MAX_TXT=300,MAX_MSGS=120,RETRY_MS=25000,RATE=30; // mensajes por 10 s por conexión
let libP=null;
function lib(){if(window.Peer)return Promise.resolve();
 if(!libP)libP=new Promise((res,rej)=>{const s=document.createElement('script');s.src=PEERJS_URL;s.crossOrigin='anonymous';s.onload=res;s.onerror=()=>{libP=null;s.remove();rej(new Error('net'));};document.head.appendChild(s);});
 return libP;}

const st={me:null,peer:null,status:'off',err:'',conns:new Map(),dialing:new Map(),data:null,timer:0,handlers:{}};
const emit=(t,...a)=>{const f=st.handlers[t];if(f)try{f(...a);}catch(e){console.error(e);}};
const cleanName=n=>String(n==null?'':n).replace(/[\u0000-\u001f\u007f<>]/g,'').trim().slice(0,16)||'Jugador';
const cleanCty=c=>typeof c==='string'&&/^[a-z]{2}$/.test(c)?c:null;
const cleanFav=f=>Number.isInteger(f)&&f>=0&&f<64?f:2;
const normCode=c=>String(c||'').toUpperCase().replace(/[^A-Z0-9]/g,'');
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);

/* ---- datos guardados por cuenta ---- */
const blank=()=>({friends:{},inc:{},out:{},msgs:{},unread:{},queue:[]});
function key(){return'rrr.amigos.'+(st.me&&st.me.id);}
function load(){let d=null;try{d=JSON.parse(localStorage.getItem(key())||'null');}catch(e){}d=Object.assign(blank(),d&&typeof d==='object'?d:{});
 for(const k of['friends','inc','out','msgs','unread'])if(!d[k]||typeof d[k]!=='object'||Array.isArray(d[k]))d[k]={};if(!Array.isArray(d.queue))d.queue=[];return d;}
function save(){if(!st.me||!st.data)return;try{localStorage.setItem(key(),JSON.stringify(st.data));}catch(e){}emit('change');}
const D=()=>st.data||(st.data=blank());

/* ---- conexiones ---- */
const isOnline=code=>{const c=st.conns.get(code);return!!(c&&c.open);};
function setStatus(s,err){st.status=s;st.err=err||'';emit('change');}
function hello(){return{t:'hi',v:1,name:st.me.name,cty:st.me.cty||null,fav:st.me.fav|0};}
function setup(conn,code){let bucket=RATE,last=Date.now();
 conn.on('open',()=>{const old=st.conns.get(code);if(old&&old!==conn&&old.open)try{old.close();}catch(e){}st.conns.set(code,conn);st.dialing.delete(code);try{conn.send(hello());}catch(e){}flush(code);emit('change');});
 conn.seen=Date.now();
 conn.on('data',m=>{const now=Date.now();conn.seen=now;bucket=Math.min(RATE,bucket+(now-last)/10000*RATE);last=now;if(bucket<1)return;bucket--;
  if(!m||typeof m!=='object'||typeof m.t!=='string')return;try{handle(code,m);}catch(e){console.warn('[amigos]',e);}});
 const gone=()=>{if(st.conns.get(code)===conn)st.conns.delete(code);st.dialing.delete(code);emit('change');};
 conn.on('close',gone);conn.on('error',gone);}
function dial(code){if(!st.peer||st.peer.destroyed||st.status!=='online'||!CODE_RE.test(code)||code===st.me.code)return;
 if(isOnline(code)||st.dialing.has(code))return;
 let conn;try{conn=st.peer.connect(PREFIX+code,{reliable:true});}catch(e){return;}if(!conn)return;
 st.dialing.set(code,conn);setup(conn,code);
 setTimeout(()=>{if(st.dialing.get(code)===conn&&!conn.open){st.dialing.delete(code);try{conn.close();}catch(e){}}},9000);}
function targets(){const d=D();return new Set([...Object.keys(d.friends),...Object.keys(d.out),...Object.keys(d.inc),...d.queue.map(q=>q.to)]);}
function sweep(){const now=Date.now();
 for(const[code,c]of st.conns){if(!c.open)continue;if(now-(c.seen||now)>60000){try{c.close();}catch(e){}st.conns.delete(code);emit('change');continue;}try{c.send({t:'ping'});}catch(e){}}
 for(const c of targets())dial(c);}
/* al cerrar el juego se avisa a los amigos para que te vean desconectado al momento */
addEventListener('pagehide',()=>{for(const c of st.conns.values())if(c.open)try{c.send({t:'bye'});}catch(e){}});
function send(code,m){const c=st.conns.get(code);if(c&&c.open){try{c.send(m);return true;}catch(e){}}D().queue.push({to:code,m});dial(code);return false;}
function flush(code){const d=D(),keep=[];let sent=false;for(const q of d.queue){if(q.to!==code){keep.push(q);continue;}
  const c=st.conns.get(code);if(c&&c.open){try{c.send(q.m);sent=true;if(q.m.t==='msg'){const list=d.msgs[code]||[];const it=list.find(x=>x.id===q.m.id);if(it)it.st='sent';}continue;}catch(e){}}keep.push(q);}
 d.queue=keep;if(sent)save();}
function info(code,m){return{name:cleanName(m.name),cty:cleanCty(m.cty),fav:cleanFav(m.fav)};}
function handle(code,m){const d=D();
 switch(m.t){
  case'ping':break;
  case'bye':{const c=st.conns.get(code);if(c)try{c.close();}catch(e){}st.conns.delete(code);emit('change');break;}
  case'hi':{const i=info(code,m);for(const k of['friends','inc','out'])if(d[k][code])Object.assign(d[k][code],i);save();break;}
  case'req':{if(d.friends[code]){send(code,{t:'acc'});break;}
   const i=d.inc[code]||{};if(d.out[code]){d.friends[code]=Object.assign({since:Date.now()},d.out[code]);delete d.out[code];send(code,{t:'acc'});save();emit('notify',{kind:'acc',name:d.friends[code].name});break;}
   d.inc[code]=Object.assign(i,{ts:Date.now()},m.name?info(code,m):{});save();emit('notify',{kind:'req',name:d.inc[code].name||code});break;}
  case'acc':if(d.out[code]){d.friends[code]=Object.assign({since:Date.now()},d.out[code]);delete d.out[code];save();emit('notify',{kind:'acc',name:d.friends[code].name});}break;
  case'dec':if(d.out[code]){const n=d.out[code].name;delete d.out[code];save();emit('notify',{kind:'dec',name:n});}break;
  case'cancel':if(d.inc[code]){delete d.inc[code];save();}break;
  case'del':if(d.friends[code]){delete d.friends[code];delete d.msgs[code];delete d.unread[code];save();}break;
  case'msg':{if(!d.friends[code])break;const text=String(m.text||'').replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g,'').slice(0,MAX_TXT).trim(),room=typeof m.room==='string'&&ROOM_RE.test(m.room)?m.room:null;
   if(!text&&!room)break;const list=d.msgs[code]||(d.msgs[code]=[]);list.push({id:String(m.id||uid()).slice(0,20),from:'them',text,room,ts:Date.now()});if(list.length>MAX_MSGS)list.splice(0,list.length-MAX_MSGS);
   d.unread[code]=(d.unread[code]|0)+1;save();emit('notify',{kind:'msg',name:d.friends[code].name,code,text:room?'Te invitó a su sala '+room:text});break;}
 }}

/* ---- API ---- */
async function start(me){stop();if(!me||!CODE_RE.test(me.code||''))return;st.me=me;st.data=load();emit('change');setStatus('connecting');
 try{await lib();}catch(e){setStatus('error','Sin internet: no se pudo cargar la red de amigos.');return;}
 if(st.me!==me)return;
 const p=new window.Peer(PREFIX+me.code,{debug:0});st.peer=p;
 p.on('open',()=>{if(st.peer!==p)return;setStatus('online');sweep();clearInterval(st.timer);st.timer=setInterval(sweep,RETRY_MS);});
 p.on('connection',conn=>{const code=normCode(String(conn.peer||'').slice(PREFIX.length));if(!String(conn.peer||'').startsWith(PREFIX)||!CODE_RE.test(code)||code===me.code){try{conn.close();}catch(e){}return;}setup(conn,code);});
 p.on('disconnected',()=>{if(st.peer===p&&!p.destroyed){setStatus('connecting');try{p.reconnect();}catch(e){}}});
 p.on('error',e=>{if(st.peer!==p)return;const t=e&&e.type;
  if(t==='peer-unavailable'){const m=/([A-HJ-NP-Z2-9]{6})\s*$/.exec(String(e.message||''));if(m)st.dialing.delete(m[1]);emit('change');return;}
  if(t==='unavailable-id'){setStatus('error','Esta cuenta ya está conectada en otra pestaña o equipo.');return;}
  if(t==='network'||t==='server-error'||t==='socket-error'||t==='socket-closed')setStatus('error','Problema de red con el servidor de amigos. Reintentando…');});
 addEventListener('online',sweep);}
function stop(){clearInterval(st.timer);for(const c of st.conns.values())try{c.close();}catch(e){}st.conns.clear();st.dialing.clear();
 if(st.peer)try{st.peer.destroy();}catch(e){}st.peer=null;st.me=null;st.data=null;setStatus('off');}
function parseHandle(txt){const s=String(txt||'').trim(),m=/^(.*?)#?\s*([A-Za-z0-9]{6})$/.exec(s.replace(/\s+/g,' '));if(!m)return null;
 const code=normCode(m[2]);if(!CODE_RE.test(code))return null;return{name:cleanName(m[1].replace(/#\s*$/,'')||code),code};}
function request(txt){if(!st.me)return{ok:false,msg:'Crea o elige una cuenta para tener amigos.'};const h=parseHandle(txt);
 if(!h)return{ok:false,msg:'Escribe el nombre de usuario completo, con su código: por ejemplo Lupita#K7Q2MX.'};
 const d=D();if(h.code===st.me.code)return{ok:false,msg:'Ese es tu propio nombre de usuario.'};
 if(d.friends[h.code])return{ok:false,msg:(d.friends[h.code].name||h.name)+' ya es tu amigo.'};
 if(d.inc[h.code]){accept(h.code);return{ok:true,msg:'Tenías una solicitud de '+(d.friends[h.code]?d.friends[h.code].name:h.name)+': ya son amigos.'};}
 if(d.out[h.code])return{ok:false,msg:'Ya le enviaste una solicitud; espera a que la acepte.'};
 d.out[h.code]={name:h.name,cty:null,fav:2,ts:Date.now()};const now=send(h.code,{t:'req',name:st.me.name,cty:st.me.cty||null,fav:st.me.fav|0});save();
 return{ok:true,msg:now?'Solicitud enviada a '+h.name+'.':'Solicitud enviada a '+h.name+'. Le llegará cuando esté conectado.'};}
function accept(code){const d=D();if(!d.inc[code])return;d.friends[code]=Object.assign({since:Date.now()},d.inc[code]);delete d.inc[code];send(code,{t:'acc'});save();}
function decline(code){const d=D();if(!d.inc[code])return;delete d.inc[code];send(code,{t:'dec'});save();}
function cancel(code){const d=D();if(!d.out[code])return;delete d.out[code];d.queue=d.queue.filter(q=>!(q.to===code&&q.m.t==='req'));send(code,{t:'cancel'});save();}
function remove(code){const d=D();if(!d.friends[code])return;delete d.friends[code];delete d.msgs[code];delete d.unread[code];d.queue=d.queue.filter(q=>q.to!==code);send(code,{t:'del'});save();}
function message(code,text,room){const d=D();if(!d.friends[code])return false;text=String(text||'').slice(0,MAX_TXT).trim();room=room&&ROOM_RE.test(room)?room:null;if(!text&&!room)return false;
 const id=uid(),list=d.msgs[code]||(d.msgs[code]=[]);const it={id,from:'me',text,room,ts:Date.now(),st:'pend'};list.push(it);if(list.length>MAX_MSGS)list.splice(0,list.length-MAX_MSGS);
 if(send(code,{t:'msg',id,text,room}))it.st='sent';save();return true;}
function markRead(code){const d=D();if(d.unread[code]){delete d.unread[code];save();}}
function lists(){const d=D(),row=(code,o)=>Object.assign({code,online:isOnline(code)},o);
 return{friends:Object.entries(d.friends).map(([c,o])=>Object.assign(row(c,o),{unread:d.unread[c]|0})).sort((a,b)=>(b.online-a.online)||a.name.localeCompare(b.name,'es')),
  inc:Object.entries(d.inc).map(([c,o])=>row(c,o)).sort((a,b)=>b.ts-a.ts),out:Object.entries(d.out).map(([c,o])=>row(c,o)).sort((a,b)=>b.ts-a.ts)};}
function badge(){const d=D();return Object.keys(d.inc).length+Object.values(d.unread).reduce((a,b)=>a+(b|0),0);}
window.RRAmigos={start,stop,request,accept,decline,cancel,remove,message,markRead,lists,badge,parseHandle,
 msgs:code=>(D().msgs[code]||[]).slice(),isOnline,status:()=>({status:st.status,err:st.err}),me:()=>st.me,on(t,f){st.handlers[t]=f;}};
})();
