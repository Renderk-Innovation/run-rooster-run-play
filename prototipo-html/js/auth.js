/* Run! Rooster Run! — iniciar sesión con Google o Facebook (Firebase Authentication).
   La librería de Firebase solo se descarga cuando alguien pulsa uno de los botones (no pesa al abrir el juego).
   Se intenta con ventana emergente; si el navegador la bloquea o no la permite (apps instaladas, algunos móviles),
   se usa redirección y el resultado se recoge al volver con RRAuth.pending(). */
'use strict';
(function(){
const VER='10.14.1',BASE='https://www.gstatic.com/firebasejs/'+VER+'/';
const cfg=window.RR_FIREBASE||{};
const configured=!!(cfg.apiKey&&cfg.authDomain&&cfg.projectId);
const NAMES={google:'Google',facebook:'Facebook'};
const providers=(window.RR_AUTH_PROVIDERS||[]).filter(p=>NAMES[p]);
const REDIRECT_FLAG='rrr.authRedirect';
let libP=null,auth=null;

function script(src){return new Promise((ok,fail)=>{const s=document.createElement('script');s.src=src;s.async=true;s.crossOrigin='anonymous';
 s.onload=ok;s.onerror=()=>{s.remove();fail(new Error('net'));};document.head.appendChild(s);});}
function lib(){if(auth)return Promise.resolve(auth);
 if(!libP)libP=script(BASE+'firebase-app-compat.js').then(()=>script(BASE+'firebase-auth-compat.js')).then(()=>{
  const fb=window.firebase;const app=fb.apps.length?fb.app():fb.initializeApp(cfg);auth=app.auth();auth.languageCode='es';return auth;})
  .catch(e=>{libP=null;throw e;});
 return libP;}

function provider(id){const fb=window.firebase;
 if(id==='google'){const p=new fb.auth.GoogleAuthProvider();p.setCustomParameters({prompt:'select_account'});return p;}
 if(id==='facebook'){const p=new fb.auth.FacebookAuthProvider();p.addScope('public_profile');return p;}
 throw new Error('Proveedor desconocido.');}
// solo lo necesario para la cuenta del juego: nada de correo ni foto se guarda
function info(user,id){if(!user)return null;const pd=(user.providerData||[]).find(d=>d&&d.providerId&&d.providerId.indexOf(id)===0)||{};
 return{provider:id,uid:user.uid,name:user.displayName||pd.displayName||''};}
function message(e){const c=e&&e.code||'';
 if(e&&e.message==='net')return'Sin internet: no se pudo cargar el inicio de sesión.';
 if(c==='auth/popup-closed-by-user'||c==='auth/cancelled-popup-request'||c==='auth/user-cancelled')return'Se canceló el inicio de sesión.';
 if(c==='auth/account-exists-with-different-credential')return'Ese correo ya entró con otro proveedor. Usa el mismo botón que la primera vez.';
 if(c==='auth/unauthorized-domain')return'Este sitio no está autorizado en Firebase (Authentication → Settings → Authorized domains).';
 if(c==='auth/operation-not-allowed')return'Ese proveedor no está activado en Firebase.';
 if(c==='auth/network-request-failed')return'Problema de red. Inténtalo otra vez.';
 return'No se pudo iniciar sesión'+(c?' ('+c.replace('auth/','')+')':'')+'.';}

async function signIn(id){if(!configured||!providers.includes(id))throw new Error('El inicio de sesión con '+(NAMES[id]||id)+' no está configurado.');
 let a;try{a=await lib();}catch(e){throw new Error(message(e));}
 const p=provider(id);
 try{const r=await a.signInWithPopup(p);return info(r.user,id);}
 catch(e){const c=e&&e.code||'';
  if(c==='auth/popup-blocked'||c==='auth/operation-not-supported-in-this-environment'){
   try{sessionStorage.setItem(REDIRECT_FLAG,id);}catch(_){}await a.signInWithRedirect(p);return null;} // la página se va y vuelve
  throw new Error(message(e));}}
/* al volver de una redirección: devuelve la cuenta o null */
async function pending(){let id=null;try{id=sessionStorage.getItem(REDIRECT_FLAG);sessionStorage.removeItem(REDIRECT_FLAG);}catch(e){}
 if(!id||!configured)return null;
 try{const a=await lib();const r=await a.getRedirectResult();return r&&r.user?info(r.user,id):null;}catch(e){throw new Error(message(e));}}
async function signOut(){if(!configured||!libP)return;try{const a=await lib();await a.signOut();}catch(e){}}

window.RRAuth={configured:()=>configured&&providers.length>0,providers:()=>configured?providers.slice():[],name:id=>NAMES[id]||id,signIn,pending,signOut};
})();
