/* Run! Rooster Run! — amigos: solicitudes, presencia (conectado/desconectado) y mensajes entre jugadores.
   Sin servidor propio: cada cuenta tiene un código fijo (nombre de usuario = alias#CÓDIGO) y se conecta al mismo servidor
   público de PeerJS que usan las salas; los datos van directo entre los dos equipos (WebRTC).
   - Se busca a alguien por su nombre de usuario completo (alias#CÓDIGO): sin servidor no hay índice de alias.
   - Si el otro está desconectado, la solicitud o el mensaje quedan en cola y se entregan cuando ambos estén en línea.
   - Identidad: cada cuenta tiene un par de claves ECDSA P-256 (guardado en este navegador). Al conectar, cada lado
     firma un reto aleatorio del otro. La primera vez se guarda la clave pública del amigo y desde entonces solo se
     acepta esa clave: quien ocupe el código de otro en el servidor de PeerJS no puede hacerse pasar por él.
   - Limitación conocida (igual que en las salas): dos amigos conectados pueden ver la IP del otro. */
'use strict';
(function(){
const PREFIX='rrr-amigo-v1-',CODE_RE=/^[A-HJ-NP-Z2-9]{6}$/,ROOM_RE=/^[A-Z0-9]{5}$/;
const MAX_TXT=300,MAX_MSGS=120,RETRY_MS=25000,RATE=30; // mensajes por 10 s por conexión
let libP=null;
// la librería la carga red.js (copia local en js/vendor + CDN de respaldo)
function lib(){if(window.Peer)return Promise.resolve();
 if(!libP)libP=(window.RRNet?RRNet.warm():Promise.resolve()).then(()=>{if(!window.Peer){libP=null;throw new Error('net');}});
 return libP;}

const st={keys:null,me:null,peer:null,status:'off',err:'',conns:new Map(),dialing:new Map(),data:null,timer:0,handlers:{},
 // presencia (no se guarda): en qué sala está cada amigo conectado y la mía; peticiones para unirse a mi sala
 pres:new Map(),myPres:null,pides:new Map(),pedidas:new Map()};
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

/* ---- identidad: claves por cuenta y prueba de que el otro es quien dice ---- */
const ALG={name:'ECDSA',namedCurve:'P-256'},SIG={name:'ECDSA',hash:'SHA-256'};
const b64=buf=>btoa(String.fromCharCode(...new Uint8Array(buf)));
const unb64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
const cleanPub=k=>k&&typeof k==='object'&&k.kty==='EC'&&k.crv==='P-256'&&typeof k.x==='string'&&typeof k.y==='string'&&k.x.length<64&&k.y.length<64?{kty:'EC',crv:'P-256',x:k.x,y:k.y}:null;
const samePub=(a,b)=>!!a&&!!b&&a.x===b.x&&a.y===b.y;
async function myKeys(id){const k='rrr.amigos.clave.'+id;let j=null;try{j=JSON.parse(localStorage.getItem(k)||'null');}catch(e){}
 try{if(j&&j.priv&&j.pub)return{pub:cleanPub(j.pub),priv:await crypto.subtle.importKey('jwk',j.priv,ALG,false,['sign'])};}catch(e){}
 const pair=await crypto.subtle.generateKey(ALG,true,['sign','verify']);
 const pub=cleanPub(await crypto.subtle.exportKey('jwk',pair.publicKey)),priv=await crypto.subtle.exportKey('jwk',pair.privateKey);
 try{localStorage.setItem(k,JSON.stringify({pub,priv}));}catch(e){}return{pub,priv:pair.privateKey};}
const nonce=()=>{const a=new Uint8Array(16);crypto.getRandomValues(a);return b64(a);};
const challenge=(n,signer,verifier)=>new TextEncoder().encode('rrr-amigo-v2|'+n+'|'+signer+'|'+verifier);
// clave guardada de ese código (amigo, solicitud recibida o enviada)
function knownPub(code){const d=D();for(const k of['friends','inc','out'])if(d[k][code]&&d[k][code].pub)return d[k][code].pub;return null;}
function rememberPub(code,pub){const d=D();let ch=false;for(const k of['friends','inc','out'])if(d[k][code]&&!d[k][code].pub){d[k][code].pub=pub;ch=true;}if(ch)save();}
const spoofSeen=new Map();
function reject(conn,code,name){try{conn.close();}catch(e){}if(st.conns.get(code)===conn)st.conns.delete(code);st.dialing.delete(code);
 console.warn('[amigos] clave distinta para',code,'— conexión rechazada');const now=Date.now();if(now-(spoofSeen.get(code)||0)>120000){spoofSeen.set(code,now);emit('notify',{kind:'spoof',code,name:name||code});}emit('change');}
async function onHello(conn,code,m){const pub=cleanPub(m.pub);if(!pub||typeof m.nonce!=='string'||m.nonce.length>40)throw new Error('hola sin clave');
 const known=knownPub(code);if(known&&!samePub(known,pub)){const d=D(),e=d.friends[code]||d.inc[code]||d.out[code];reject(conn,code,e&&e.name);throw new Error('clave');}
 conn.peerPub=pub;conn.peerKey=await crypto.subtle.importKey('jwk',pub,ALG,false,['verify']);
 const sig=await crypto.subtle.sign(SIG,st.keys.priv,challenge(m.nonce,st.me.code,code));if(conn.open)try{conn.send({t:'proof',sig:b64(sig)});}catch(e){}}
async function onProof(conn,code,m){if(!conn.helloP||typeof m.sig!=='string'||m.sig.length>200)return;await conn.helloP;
 const ok=await crypto.subtle.verify(SIG,conn.peerKey,unb64(m.sig),challenge(conn.myNonce,code,st.me.code));
 if(!ok){reject(conn,code);return;}
 conn.verified=true;rememberPub(code,conn.peerPub);
 const old=st.conns.get(code);if(old&&old!==conn&&old.open)try{old.close();}catch(e){}
 st.conns.set(code,conn);st.dialing.delete(code);flush(code);if(D().friends[code])sendPres(code);emit('change');}

/* ---- conexiones ---- */
const isOnline=code=>{const c=st.conns.get(code);return!!(c&&c.open&&c.verified);};
function setStatus(s,err){st.status=s;st.err=err||'';emit('change');}
function hello(conn){conn.myNonce=nonce();return{t:'hi',v:2,name:st.me.name,cty:st.me.cty||null,fav:st.me.fav|0,pub:st.keys.pub,nonce:conn.myNonce};}
function setup(conn,code){let bucket=RATE,last=Date.now();
 conn.on('open',()=>{try{conn.send(hello(conn));}catch(e){}}); // la conexión cuenta como en línea al verificar la firma (onProof)
 conn.seen=Date.now();
 conn.on('data',m=>{const now=Date.now();conn.seen=now;bucket=Math.min(RATE,bucket+(now-last)/10000*RATE);last=now;if(bucket<1)return;bucket--;
  if(!m||typeof m!=='object'||typeof m.t!=='string')return;
  if(m.t==='hi'){if(conn.helloP)return;conn.lastHi=m;conn.helloP=onHello(conn,code,m);conn.helloP.catch(e=>{if(e.message!=='clave'){console.warn('[amigos]',e);try{conn.close();}catch(_){}}});return;}
  if(m.t==='proof'){if(conn.verified)return;onProof(conn,code,m).then(()=>{const hi=conn.lastHi;conn.lastHi=null;if(conn.verified&&hi)handle(code,hi,conn);}).catch(e=>console.warn('[amigos]',e));return;}
  if(!conn.verified)return; // nada se acepta antes de comprobar quién es
  try{handle(code,m,conn);}catch(e){console.warn('[amigos]',e);}});
 const gone=()=>{if(st.conns.get(code)===conn){st.conns.delete(code);st.pres.delete(code);}st.dialing.delete(code);emit('change');};
 conn.on('close',gone);conn.on('error',gone);}
function dial(code){if(!st.peer||st.peer.destroyed||st.status!=='online'||!CODE_RE.test(code)||code===st.me.code)return;
 if(isOnline(code)||st.dialing.has(code))return;
 let conn;try{conn=st.peer.connect(PREFIX+code,{reliable:true});}catch(e){return;}if(!conn)return;
 st.dialing.set(code,conn);setup(conn,code);
 setTimeout(()=>{if(st.dialing.get(code)===conn&&!conn.open){st.dialing.delete(code);try{conn.close();}catch(e){}}},9000);}
function targets(){const d=D();return new Set([...Object.keys(d.friends),...Object.keys(d.out),...Object.keys(d.inc),...d.queue.map(q=>q.to)]);}
function sweep(){const now=Date.now();
 for(const[code,c]of st.conns){if(!c.open||!c.verified)continue;if(now-(c.seen||now)>60000){try{c.close();}catch(e){}st.conns.delete(code);emit('change');continue;}try{c.send({t:'ping'});}catch(e){}}
 for(const c of targets())dial(c);}
/* al cerrar el juego se avisa a los amigos para que te vean desconectado al momento */
addEventListener('pagehide',()=>{for(const c of st.conns.values())if(c.open&&c.verified)try{c.send({t:'bye'});}catch(e){}});
function send(code,m){const c=st.conns.get(code);if(c&&c.open&&c.verified){try{c.send(m);return true;}catch(e){}}D().queue.push({to:code,m});dial(code);return false;}
function flush(code){const d=D(),keep=[];let sent=false;for(const q of d.queue){if(q.to!==code){keep.push(q);continue;}
  const c=st.conns.get(code);if(c&&c.open&&c.verified){try{c.send(q.m);sent=true;if(q.m.t==='msg'){const list=d.msgs[code]||[];const it=list.find(x=>x.id===q.m.id);if(it)it.st='sent';}continue;}catch(e){}}keep.push(q);}
 d.queue=keep;if(sent)save();}
function info(code,m){return{name:cleanName(m.name),cty:cleanCty(m.cty),fav:cleanFav(m.fav)};}
function handle(code,m,conn){const d=D();
 switch(m.t){
  case'ping':break;
  case'bye':{const c=st.conns.get(code);if(c)try{c.close();}catch(e){}st.conns.delete(code);st.pres.delete(code);emit('change');break;}
  // presencia: el amigo está (o dejó de estar) en una sala; n = jugadores, max = cupo, juega = partida en curso
  case'pres':{if(!d.friends[code])break;const room=typeof m.room==='string'&&ROOM_RE.test(m.room)?m.room:null;
   if(room)st.pres.set(code,{room,n:Math.max(1,Math.min(16,m.n|0)),max:Math.max(2,Math.min(16,m.max|0||6)),juega:!!m.juega,ts:Date.now()});else st.pres.delete(code);emit('change');break;}
  // un amigo pide unirse a mi sala
  case'pide':{if(!d.friends[code])break;if(!st.myPres||!st.myPres.room){send(code,{t:'pideno',why:'sin sala'});break;}
   st.pides.set(code,Date.now());emit('change');emit('notify',{kind:'pide',name:d.friends[code].name,code});break;}
  case'pidecancel':if(st.pides.delete(code))emit('change');break;
  // respuesta a mi petición: sí (con el código de la sala) o no
  case'pideok':{if(!d.friends[code]||!st.pedidas.has(code))break;st.pedidas.delete(code);const room=typeof m.room==='string'&&ROOM_RE.test(m.room)?m.room:null;if(!room)break;
   emit('change');emit('notify',{kind:'pideok',name:d.friends[code].name,code,room});break;}
  case'pideno':{if(!st.pedidas.has(code))break;st.pedidas.delete(code);emit('change');emit('notify',{kind:'pideno',name:(d.friends[code]||{}).name||code,code,why:String(m.why||'').slice(0,40)});break;}
  case'hi':{const i=info(code,m);for(const k of['friends','inc','out'])if(d[k][code])Object.assign(d[k][code],i);save();break;}
  case'req':{if(d.friends[code]){send(code,{t:'acc'});break;}
   const i=d.inc[code]||{};if(d.out[code]){d.friends[code]=Object.assign({since:Date.now()},d.out[code]);delete d.out[code];send(code,{t:'acc'});save();emit('notify',{kind:'acc',name:d.friends[code].name});break;}
   d.inc[code]=Object.assign(i,{ts:Date.now()},m.name?info(code,m):{});if(conn&&conn.peerPub&&!d.inc[code].pub)d.inc[code].pub=conn.peerPub;save();emit('notify',{kind:'req',name:d.inc[code].name||code});break;}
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
 try{const k=await myKeys(me.id);if(st.me!==me)return;st.keys=k;}catch(e){setStatus('error','Este navegador no permite la criptografía necesaria para los amigos (usa https).');return;}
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
 if(st.peer)try{st.peer.destroy();}catch(e){}st.peer=null;st.me=null;st.keys=null;st.data=null;st.pres.clear();st.pides.clear();st.pedidas.clear();st.myPres=null;setStatus('off');}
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
/* presencia: juego.js avisa en qué sala estoy (o null); se manda a los amigos conectados */
function presMsg(){const p=st.myPres;return p?{t:'pres',room:p.room,n:p.n|0,max:p.max|0,juega:!!p.juega}:{t:'pres',room:null};}
function sendPres(code){const c=st.conns.get(code);if(c&&c.open&&c.verified)try{c.send(presMsg());}catch(e){}}
function setPresence(p){p=p&&ROOM_RE.test(p.room||'')?{room:p.room,n:p.n|0,max:p.max|0||6,juega:!!p.juega}:null;
 const k=JSON.stringify(p),old=JSON.stringify(st.myPres);if(k===old)return;st.myPres=p;if(!p&&st.pides.size){st.pides.clear();emit('change');}
 for(const code of Object.keys(D().friends))sendPres(code);}
function askJoin(code){const d=D();if(!d.friends[code]||!isOnline(code))return false;st.pedidas.set(code,Date.now());send(code,{t:'pide'});emit('change');return true;}
function cancelAsk(code){if(st.pedidas.delete(code)){send(code,{t:'pidecancel'});emit('change');}}
function answerJoin(code,ok,why){if(!st.pides.has(code))return;st.pides.delete(code);
 if(ok&&st.myPres&&st.myPres.room)send(code,{t:'pideok',room:st.myPres.room});else send(code,{t:'pideno',why:why||''});emit('change');}
function markRead(code){const d=D();if(d.unread[code]){delete d.unread[code];save();}}
function lists(){const d=D(),row=(code,o)=>Object.assign({code,online:isOnline(code)},o);
 return{friends:Object.entries(d.friends).map(([c,o])=>Object.assign(row(c,o),{unread:d.unread[c]|0,pres:isOnline(c)?st.pres.get(c)||null:null,pide:st.pides.has(c),pedida:st.pedidas.has(c)})).sort((a,b)=>(b.online-a.online)||a.name.localeCompare(b.name,'es')),
  inc:Object.entries(d.inc).map(([c,o])=>row(c,o)).sort((a,b)=>b.ts-a.ts),out:Object.entries(d.out).map(([c,o])=>row(c,o)).sort((a,b)=>b.ts-a.ts)};}
function badge(){const d=D();return Object.keys(d.inc).length+st.pides.size+Object.values(d.unread).reduce((a,b)=>a+(b|0),0);}
window.RRAmigos={start,stop,request,accept,decline,cancel,remove,message,markRead,lists,badge,parseHandle,setPresence,askJoin,cancelAsk,answerJoin,
 msgs:code=>(D().msgs[code]||[]).slice(),isOnline,status:()=>({status:st.status,err:st.err}),me:()=>st.me,on(t,f){st.handlers[t]=f;}};
})();
