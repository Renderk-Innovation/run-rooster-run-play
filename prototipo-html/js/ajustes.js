/* Run! Rooster Run! — ajustes, controles y perfiles locales.
   Todo se guarda en localStorage como JSON (nunca código ejecutable). */
'use strict';
(function(){
const LS='rrr.';
const load=(k,d)=>{try{const v=JSON.parse(localStorage.getItem(LS+k));return v==null?d:v;}catch(e){return d;}};
const save=(k,v)=>{try{localStorage.setItem(LS+k,JSON.stringify(v));}catch(e){}};

/* ---------- controles ---------- */
const KEY_ACTIONS=[['l','Izquierda'],['r','Derecha'],['jump','Saltar / aletear'],['down','Anclar / bajar'],['push','Empujar compañero'],['hit','Golpear'],['ab','Habilidad 1'],['ab2','Habilidad 2'],['prev','Ave anterior'],['next','Ave siguiente']];
const SYS_ACTIONS=[['pause','Pausa'],['voice','Chat de voz: silenciar o activar micrófono'],['ready','Empezar / estoy listo (en la selección)']];
const PAD_ACTIONS=[['jump','Saltar / aletear'],['down','Anclar / bajar'],['push','Empujar compañero'],['hit','Golpear'],['ab','Habilidad 1'],['ab2','Habilidad 2'],['prev','Ave anterior'],['next','Ave siguiente'],['pause','Pausa']];
const DEF={
 // fps: auto = 60 en computadora y 30 en celular (ahorro de batería: el teléfono no se calienta); light: en celular empieza en baja
 video:{res:'auto',aspect:'libre',full:false,shake:true,light:window.RR_MOBILE?'low':'high',fps:'auto'},
 audio:{master:.8,music:.7,sfx:.8,heart:.9,voice:.9},
 voice:{ptt:false},
 // controles táctiles: mostrar (auto = en celular/tableta o al tocar la pantalla), transparencia, tamaño y posición de cada botón (JSON)
 hud:{touch:'auto',opacity:.8,size:1,layout:''},
 keys:{kb1:{l:['KeyA'],r:['KeyD'],jump:['KeyW','Space'],down:['KeyS'],push:['KeyX'],hit:['KeyC'],ab:['KeyF','ShiftLeft'],ab2:['KeyG'],prev:['KeyQ'],next:['KeyE','Tab']},
  kb2:{l:['ArrowLeft'],r:['ArrowRight'],jump:['ArrowUp'],down:['ArrowDown'],push:['ControlRight','Numpad0'],hit:['Numpad1','Period'],ab:['ShiftRight','Enter'],ab2:['Comma','NumpadAdd'],prev:['KeyK'],next:['KeyL']},
  sys:{pause:['Escape','KeyH'],nest:['KeyR'],voice:['KeyV'],ready:['KeyR']}},
 mouse:{clickSelect:true,wheelSwitch:true,rightAbility:true},
 pad:{map:{jump:[0],down:[1],push:[6],hit:[2],ab:[3],ab2:[7],prev:[4],next:[5],nest:[8],pause:[9]},dead:.35,vibra:true,style:'auto',nintendo:true,toasts:true}};
function merge(d,v){if(Array.isArray(d))return Array.isArray(v)&&v.every(x=>typeof x===typeof d[0]||d.length===0)?v.slice(0,3):d.slice();
 if(d&&typeof d==='object'){const o={};for(const k in d)o[k]=merge(d[k],v&&typeof v==='object'?v[k]:undefined);return o;}
 return v===undefined||typeof v!==typeof d?d:v;}
const settings=merge(DEF,load('settings',{}));
{const M=settings.pad.map;if(M.hit&&M.down)M.down=M.down.filter(i=>!M.hit.includes(i));
 if(M.ab2&&M.push&&M.push.length>1)M.push=M.push.filter(i=>!M.ab2.includes(i));} // la habilidad 2 usa el gatillo derecho, que antes también empujaba // ajustes guardados antes: el botón de golpear no puede ser también el de anclar
function saveSettings(){save('settings',settings);}
function resetSection(sec){settings[sec]=merge(DEF[sec],undefined);saveSettings();}

const KEY_NAMES={Space:'Espacio',ShiftLeft:'Shift izq.',ShiftRight:'Shift der.',ControlLeft:'Ctrl izq.',ControlRight:'Ctrl der.',AltLeft:'Alt',AltRight:'AltGr',Enter:'Enter',NumpadEnter:'Enter (num.)',Escape:'Esc',Tab:'Tab',Backspace:'Retroceso',ArrowLeft:'←',ArrowRight:'→',ArrowUp:'↑',ArrowDown:'↓',Semicolon:'Ñ',Comma:',',Period:'.',Slash:'-',Minus:"'",Equal:'¡',BracketLeft:'`',BracketRight:'+',Backslash:'Ç',Quote:'´',CapsLock:'Bloq Mayús'};
function keyLabel(code){if(!code)return'—';if(KEY_NAMES[code])return KEY_NAMES[code];if(code.startsWith('Key'))return code.slice(3);if(code.startsWith('Digit'))return code.slice(5);if(code.startsWith('Numpad'))return'Num '+code.slice(6);return code;}
const padLabel=i=>window.RRPad?RRPad.label(i):('Botón '+i);
const hasKey=(list,code)=>!!list&&list.includes(code);

/* ---------- perfiles (cuentas locales del prototipo) ---------- */
let profiles=load('profiles',[]).filter(p=>p&&typeof p.alias==='string'&&typeof p.id==='string');
let activeId=load('active',null);
const ALIAS_RE=/^[\p{L}\p{N} _.\-]{3,16}$/u;
const cleanAlias=s=>String(s||'').replace(/\s+/g,' ').trim();
function aliasError(a){a=cleanAlias(a);if(a.length<3)return'El alias necesita al menos 3 caracteres.';if(a.length>16)return'Máximo 16 caracteres.';if(!ALIAS_RE.test(a))return'Solo letras, números, espacio, punto, guion y guion bajo.';
 if(profiles.some(p=>p.alias.toLowerCase()===a.toLowerCase()))return'Ya hay un perfil con ese alias en este equipo.';return'';}
async function hashPin(pin){const txt='rrr-pin:'+pin;
 try{if(crypto&&crypto.subtle){const b=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(txt));return[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('');}}catch(e){}
 let h=2166136261;for(let i=0;i<txt.length;i++){h^=txt.charCodeAt(i);h=Math.imul(h,16777619);}return'f'+(h>>>0).toString(16);}
function persist(){save('profiles',profiles);save('active',activeId);}
/* código de amigo: 6 caracteres fijos por cuenta (nombre de usuario = alias#CÓDIGO) */
const FCODE_CH='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
function newFriendCode(){const a=new Uint32Array(6);crypto.getRandomValues(a);let s='';for(const x of a)s+=FCODE_CH[x%FCODE_CH.length];return s;}
function friendCode(id){const p=profiles.find(q=>q.id===id);if(!p)return null;if(!/^[A-HJ-NP-Z2-9]{6}$/.test(p.code||'')){p.code=newFriendCode();persist();}return p.code;}
const cleanCountry=c=>typeof c==='string'&&/^[a-z]{2}$/.test(c)?c:null;
async function createProfile(alias,pin,fav,country){alias=cleanAlias(alias);const err=aliasError(alias);if(err)throw new Error(err);
 if(pin&&!/^\d{4}$/.test(pin))throw new Error('El PIN debe tener 4 números.');
 const p={id:'p'+Date.now().toString(36)+Math.random().toString(36).slice(2,6),alias,fav:fav|0,country:cleanCountry(country),code:newFriendCode(),pin:pin?await hashPin(pin):null,created:Date.now()};
 profiles.push(p);activeId=p.id;persist();return p;}
async function selectProfile(id,pin){const p=profiles.find(q=>q.id===id);if(!p)throw new Error('Perfil no encontrado.');
 if(p.pin&&(await hashPin(pin||''))!==p.pin)throw new Error('PIN incorrecto.');activeId=id;persist();return p;}
/* cuenta de Google o Facebook (RRAuth): la misma cuenta vuelve siempre al mismo perfil, sin PIN (ya la protege el proveedor).
   Solo se guarda el proveedor y su id de usuario; el alias se propone a partir del nombre y se puede cambiar. */
const cleanAuth=a=>a&&/^(google|facebook)$/.test(a.provider)&&typeof a.uid==='string'&&/^[\w-]{6,128}$/.test(a.uid)?{provider:a.provider,uid:a.uid}:null;
function aliasFrom(name){let base=cleanAlias(String(name||'').normalize('NFC').replace(/[^\p{L}\p{N} _.\-]/gu,'')).slice(0,16).trim();
 if(base.length<3)base='Gallina';
 let a=base,n=2;while(aliasError(a)){const suf=String(n++);a=base.slice(0,16-suf.length).trim()+suf;if(n>999)break;}return a;}
function socialProfile(info,country){const au=cleanAuth(info);if(!au)throw new Error('Cuenta no válida.');
 let p=profiles.find(q=>q.auth&&q.auth.provider===au.provider&&q.auth.uid===au.uid);const isNew=!p;
 if(!p){p={id:'p'+Date.now().toString(36)+Math.random().toString(36).slice(2,6),alias:aliasFrom(info.name),fav:2,country:cleanCountry(country),code:newFriendCode(),pin:null,auth:au,created:Date.now()};profiles.push(p);}
 activeId=p.id;persist();return{profile:p,isNew};}
function removeProfile(id){profiles=profiles.filter(p=>p.id!==id);if(activeId===id)activeId=null;persist();}
function updateProfile(id,ch){const p=profiles.find(q=>q.id===id);if(!p)return;if(ch.alias!==undefined){const a=cleanAlias(ch.alias);if(a.toLowerCase()!==p.alias.toLowerCase()){const e=aliasError(a);if(e)throw new Error(e);}p.alias=a;}if(ch.fav!==undefined)p.fav=ch.fav|0;if(ch.country!==undefined)p.country=cleanCountry(ch.country);persist();}
const active=()=>profiles.find(p=>p.id===activeId)||null;

window.RRConfig={settings,saveSettings,resetSection,KEY_ACTIONS,SYS_ACTIONS,PAD_ACTIONS,keyLabel,padLabel,hasKey,
 profiles:()=>profiles.slice(),active,createProfile,selectProfile,socialProfile,removeProfile,updateProfile,aliasError,cleanAlias,cleanCountry,friendCode};
})();
