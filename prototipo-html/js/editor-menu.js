/* Editor de los fondos animados del menú principal (dentro del editor de escenarios: index.html#editor).
   Botón «🖼 Fondos del menú» en la barra del editor. Muestra la escena entera y deja:
   - elegir escena (Granero, Corral…) o crear otra;
   - TODAS sus capas, en orden de dibujo: imágenes de fondo (base, cielo, estructura), sprites animados, brillos de luz,
     lluvia, rayos y viñeta. Cada capa se ordena, oculta, bloquea, duplica, borra y tiene todas sus propiedades;
   - agregar sprites del menú (paleta de la izquierda) y capas de imagen, lluvia, rayos o viñeta;
   - mover arrastrando, cambiar el tamaño con la esquina, mover el final del trayecto (morado), el punto de la cuerda
     (naranja), el recorrido del vaivén (azul) y la franja donde caen los rayos (violeta).
   Guarda en niveles/menu.js (con la carpeta del proyecto elegida) o lo descarga; mientras, deja un borrador en el navegador.
   Lo dibuja js/menu-fondo.js (RRMenuFondo). */
(()=>{'use strict';
const F=window.RRMenuFondo,E=window.RREditor;if(!F||!E||location.hash!=='#editor')return;
const $=id=>document.getElementById(id);
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const r1=v=>Math.round(v*10)/10;
const DRAFT='rrr-editor-menu';
const limpio=arr=>JSON.parse(JSON.stringify(arr,(k,v)=>k[0]==='_'?undefined:v));
const J=o=>JSON.stringify(o);
function texto(arr){arr=limpio(arr);
 return'// Run Rooster Run · escenas animadas del menú principal (JSON puro).\n// Lo genera y lo sobrescribe el editor: index.html#editor → «🖼 Fondos del menú». Coordenadas sobre la base de 1920×1080.\n// Cada escena es una lista de capas en orden de dibujo (la primera queda al fondo).\nwindow.RR_MENU_ESCENAS=[\n'+
  arr.map(e=>{const{capas,...cab}=e;return'{'+J(cab).slice(1,-1)+',"capas":[\n'+(capas||[]).map(p=>' '+J(p)).join(',\n')+'\n]}';}).join(',\n')+'\n];\n';}

let abierto=false,k=0,sel=-1,drag=null,undo=[],redo=[],cur='',base='',pausaAntes=false;
const D=()=>F.datos,Esc=()=>D()[k],P=()=>(Esc()&&Esc().capas)||[],pz=()=>P()[sel];
const caja=c=>F.caja(c,c.tipo?null:F.estado(c)); // null: capa sin caja (lluvia, rayos, viñeta)
function commit(){const s=J(limpio(D()));if(s===cur)return;undo.push(cur);if(undo.length>150)undo.shift();redo.length=0;cur=s;guardaBorrador();pintar();}
function aplicar(s){F.poner(JSON.parse(s));if(sel>=P().length)sel=-1;F.ver(k);pintar();}
function guardaBorrador(){try{if(cur===base)localStorage.removeItem(DRAFT);else localStorage.setItem(DRAFT,cur);}catch(e){}marca();}
function marca(){const d=cur!==base;$('mfDirty').textContent=d?'● cambios sin guardar en archivo (borrador en el navegador)':'✓ igual al archivo';$('mfDirty').classList.toggle('dirty',d);}

/* ---------- interfaz ---------- */
function construir(){
 const css=document.createElement('style');css.textContent=`
#menuFondo.mfEdit{position:fixed!important;inset:0!important;width:100vw!important;height:100vh!important;z-index:28!important;display:block;cursor:default}
#mfUI{display:none;font:600 13px/1.3 Nunito,system-ui,sans-serif;color:#f4e6cf}body.mfOn #mfUI{display:block}body.mfOn #edUI{display:none!important}
#mfUI .edPanel{position:fixed;z-index:31;background:rgba(28,17,9,.93);border:1px solid #6b4a2a;border-radius:10px;box-shadow:0 8px 24px rgba(0,0,0,.45)}
#mfBar{left:8px;right:8px;top:8px;display:flex;flex-wrap:wrap;gap:5px;align-items:center;padding:5px 8px}#mfBar b{font:400 18px 'Lilita One',system-ui;color:#ffd24a;margin-right:4px}
#mfUI button{font:inherit;color:inherit;background:#4a2f18;border:1px solid #7a5530;border-radius:7px;padding:3px 8px;cursor:pointer;min-height:0;min-width:0;height:auto;width:auto;line-height:1.25;font-size:12.5px;box-shadow:none;text-transform:none;letter-spacing:0;margin:0;transform:none}
#mfUI button:hover{background:#5e3d20}#mfUI button.on{background:#7a5a10;border-color:#ffd24a}#mfUI button.go{background:#2f6a2a;border-color:#7fcf6a}#mfUI button.danger{background:#6a2420;border-color:#c0504a}
#mfUI select,#mfUI input{font:inherit;color:inherit;background:#1b0f07;border:1px solid #6b4a2a;border-radius:6px;padding:2px 5px;min-width:0}
#mfUI input[type=checkbox]{width:15px;height:15px;margin:0}
#mfDirty{font-size:12px;color:#9cff8a}#mfDirty.dirty{color:#ffcf3f}
#mfPal{left:8px;top:var(--mfTop,60px);bottom:8px;width:190px;display:flex;flex-direction:column;padding:6px}
#mfPal input{margin-bottom:6px}#mfPalList{overflow:auto;flex:1;display:grid;grid-template-columns:1fr 1fr;gap:4px;align-content:start}
#mfPalList button{display:flex;flex-direction:column;align-items:center;justify-content:flex-start;gap:2px;padding:3px!important;font-size:10.5px!important;height:auto!important;min-height:86px!important;max-height:none!important;overflow:hidden}#mfPalList button span{display:block;line-height:1.1;text-align:center;word-break:break-word}
#mfSide .row select,#mfSide .row input[type=text],#mfSide .row input[type=number]{width:100%!important;max-width:none!important;box-sizing:border-box}
#mfPalList button>b{display:flex;align-items:center;justify-content:center;width:100%;height:58px;border-radius:4px;background:rgba(255,255,255,.06)}#mfPalList i{display:block;background-repeat:no-repeat;background-position:0 0}
#mfSide{right:8px;top:var(--mfTop,60px);bottom:8px;width:290px;overflow:auto;padding:8px}
#mfSide h3{font:400 15px 'Lilita One',system-ui;color:#ffd24a;margin:8px 0 4px}#mfSide h3:first-child{margin-top:0}
#mfSide .row{display:grid;grid-template-columns:118px 1fr;gap:4px;align-items:center;margin:2px 0}#mfSide .row label{font-size:12px;opacity:.9}
#mfSide .btns{display:flex;flex-wrap:wrap;gap:4px;margin:4px 0}
#mfList{max-height:300px;overflow:auto;border:1px solid #6b4a2a;border-radius:6px}
#mfList div{display:flex;gap:4px;align-items:center;padding:2px 5px;cursor:pointer;font-size:12px;border-bottom:1px solid rgba(107,74,42,.4)}
#mfList div.on{background:#7a5a10}#mfList div.off{opacity:.45}#mfList small{opacity:.65;margin-left:auto;white-space:nowrap}#mfList span[data-ojo],#mfList span[data-bloq]{cursor:pointer;width:18px;text-align:center}
#mfSide input[type=color]{width:100%;height:24px;padding:0 2px;background:#1b0f07;border:1px solid #6b4a2a;border-radius:6px}
#mfHelp,#mfProps p{font-size:11.5px;opacity:.75;margin:8px 0 0}`;document.head.append(css);
 const ui=document.createElement('div');ui.id='mfUI';ui.innerHTML=`
<div id="mfBar" class="edPanel"><b>Fondos del menú</b>
 <span id="mfTabs"></span>
 <button type="button" id="mfPlay" title="Pausar / seguir la animación (Espacio)">⏸ Pausa</button>
 <button type="button" id="mfUndo" title="Deshacer (Ctrl+Z)">↶</button><button type="button" id="mfRedo" title="Rehacer (Ctrl+Y)">↷</button>
 <button type="button" class="go" id="mfSave" title="Guardar en niveles/menu.js (Ctrl+S)">💾 Guardar</button>
 <button type="button" id="mfDiscard" title="Volver a lo que hay en niveles/menu.js">Descartar borrador</button>
 <span id="mfDirty"></span>
 <button type="button" id="mfClose" style="margin-left:auto" title="Volver al editor de niveles (Esc)">✕ Volver a los niveles</button></div>
<div id="mfPal" class="edPanel"><input type="text" id="mfFind" placeholder="Buscar sprite…"><div id="mfPalList"></div></div>
<div id="mfSide" class="edPanel"><div id="mfEsc"></div><h3>Capas <small style="font:600 11px Nunito,sans-serif;opacity:.7">(de atrás hacia delante)</small></h3>
 <div class="btns"><button type="button" data-nueva="imagen" title="Imagen de fondo (base, cielo, estructura)">＋ Imagen</button><button type="button" data-nueva="lluvia">＋ Lluvia</button><button type="button" data-nueva="rayos">＋ Rayos</button><button type="button" data-nueva="vineta">＋ Viñeta</button></div>
 <div id="mfList"></div>
 <div class="btns"><button type="button" id="mfUp" title="Más atrás">↑</button><button type="button" id="mfDown" title="Más adelante">↓</button><button type="button" id="mfDup" title="Duplicar (Ctrl+D)">Duplicar</button><button type="button" class="danger" id="mfDel" title="Borrar (Supr)">Borrar</button></div>
 <div id="mfProps"></div>
 <p id="mfHelp">Arrastra una capa para moverla (🔒 = bloqueada, no se mueve con el ratón) · esquina amarilla para el tamaño · punto <b style="color:#c48cff">morado</b> = fin del trayecto · <b style="color:#ff9a3c">naranja</b> = de dónde cuelga la cuerda · <b style="color:#6cc6ff">azul</b> = recorrido del vaivén · <b style="color:#b9a8ff">violeta</b> = franja de los rayos · flechas mueven 1 px (Mayús: 10).</p></div>`;
 document.body.append(ui);
 // botón en la barra del editor de niveles
 const b=document.createElement('button');b.type='button';b.id='edMenuBtn';b.textContent='🖼 Fondos del menú';b.title='Editar los fondos animados del menú principal';
 const ref=$('edNewBtn');if(ref)ref.after(b);else($('edBar')||document.body).append(b);b.addEventListener('click',abrir);
 $('mfClose').onclick=cerrar;$('mfPlay').onclick=()=>{F.pausar(!F.pausado);syncPlay();};
 $('mfUndo').onclick=hacerUndo;$('mfRedo').onclick=hacerRedo;$('mfSave').onclick=guardar;$('mfDiscard').onclick=descartar;
 $('mfUp').onclick=()=>mover(-1);$('mfDown').onclick=()=>mover(1);$('mfDup').onclick=duplicar;$('mfDel').onclick=borrar;
 $('mfFind').oninput=paleta;
 $('mfTabs').onclick=e=>{const t=e.target.closest('[data-k]');if(!t)return;if(t.dataset.k==='+'){const c=JSON.parse(J(limpio([Esc()])))[0];c.nombre+=' (copia)';D().push(c);k=D().length-1;commit();}else k=+t.dataset.k;sel=-1;F.ver(k);pintar();};
 $('mfPalList').onclick=e=>{const t=e.target.closest('[data-s]');if(t)agregar(t.dataset.s);};
 $('mfList').onclick=e=>{const t=e.target.closest('[data-i]');if(!t)return;const p=P()[+t.dataset.i];
  if(e.target.closest('[data-ojo]')){if(p.oculta)delete p.oculta;else p.oculta=true;commit();return;}
  if(e.target.closest('[data-bloq]')){if(p.bloq)delete p.bloq;else p.bloq=true;commit();return;}sel=+t.dataset.i;pintar();};
 $('mfSide').addEventListener('click',e=>{const t=e.target.closest('[data-nueva]');if(t)nuevaCapa(t.dataset.nueva);});
 for(const id of['mfEsc','mfProps']){$(id).addEventListener('change',campo);$(id).addEventListener('click',e=>{const t=e.target.closest('[data-acc]');if(t)accion(t.dataset.acc);});}
 const cv=F.cv;cv.addEventListener('pointerdown',abajo);addEventListener('pointermove',muevo);addEventListener('pointerup',arriba);
 cv.addEventListener('pointermove',e=>{if(!abierto||drag)return;cv.style.cursor=queHay(...F.aEscena(e.clientX,e.clientY))?'move':'default';});
 addEventListener('keydown',tecla,true);
 const fit=()=>{const top=$('mfBar').getBoundingClientRect().bottom+6;document.body.style.setProperty('--mfTop',top+'px');if(abierto)F.marco(206,top,306,8);};addEventListener('resize',fit);abrir.fit=fit;}

function abrir(){if(abierto)return;abierto=true;if(E.back)try{E.back();}catch(e){}
 base=J(limpio(F.datos));cur=base;undo=[];redo=[];
 try{const d=localStorage.getItem(DRAFT);if(d&&d!==base){cur=d;F.poner(JSON.parse(d));E.toast('Se cargó tu borrador de los fondos del menú (aún no guardado en niveles/menu.js)',4200);}}catch(e){}
 document.body.classList.add('mfOn');F.marco(206,60,306,8);F.editar(true,k);F.alDibujar=encima;sel=-1;pintar();paleta();marca();syncPlay();setTimeout(abrir.fit,0);}
function cerrar(){if(!abierto)return;abierto=false;drag=null;document.body.classList.remove('mfOn');F.editar(false);}
function syncPlay(){$('mfPlay').textContent=F.pausado?'▶ Seguir':'⏸ Pausa';}

/* ---------- paneles ---------- */
const NOMBRE_SPR=s=>s==='luz'?'Brillo de luz':s.replace(/_/g,' ');
function thumb(s){if(s==='luz')return'<b><i style="width:50px;height:50px;background:radial-gradient(circle,rgba(255,200,110,.9),rgba(255,150,50,0) 70%)"></i></b>';const S=F.sprites[s];if(!S)return'<b></b>';
 const k=Math.min(78/S.fw,54/S.fh),w=Math.round(S.fw*k),h=Math.round(S.fh*k); // un solo cuadro, sin deformar
 return'<b><i style="width:'+w+'px;height:'+h+'px;background-image:url(\''+encodeURI(S.src)+'\');background-size:'+w*S.n+'px '+h+'px"></i></b>';}
function paleta(){const q=($('mfFind').value||'').toLowerCase();const ks=['luz',...Object.keys(F.sprites).filter(s=>!/^rayo_/.test(s))].filter(s=>!q||s.includes(q)||NOMBRE_SPR(s).includes(q));
 $('mfPalList').innerHTML=ks.map(s=>'<button type="button" data-s="'+s+'" title="Agregar '+esc(NOMBRE_SPR(s))+'">'+thumb(s)+'<span>'+esc(NOMBRE_SPR(s))+'</span></button>').join('');}
const fila=(lbl,html)=>'<div class="row"><label>'+esc(lbl)+'</label>'+html+'</div>';
const nIn=(p,v,step)=>'<input type="number" data-p="'+p+'" value="'+(v??'')+'" step="'+(step||1)+'">';
const bIn=(p,v)=>'<input type="checkbox" data-p="'+p+'"'+(v?' checked':'')+'>';
const sIn=(p,v,opts)=>'<select data-p="'+p+'">'+opts.map(([a,b])=>'<option value="'+esc(a)+'"'+(a===(v??'')?' selected':'')+'>'+esc(b)+'</option>').join('')+'</select>';
const TIPOS={imagen:'Imagen',lluvia:'Lluvia',rayos:'Rayos',vineta:'Viñeta'};
const nombreCapa=c=>c.nombre||(c.tipo?TIPOS[c.tipo]+(c.tipo==='imagen'?' · '+c.img:''):NOMBRE_SPR(c.k));
const infoCapa=c=>c.tipo==='imagen'?Math.round(c.w||0)+'×'+Math.round(c.h||0):c.tipo==='lluvia'?'densidad '+(c.densidad??1):c.tipo==='rayos'?[c.azul&&'azules',c.violeta&&'violetas'].filter(Boolean).join(' y ')||'apagados':c.tipo==='vineta'?'fuerza '+(c.fuerza??.42):(c.mov||'quieto');
function pintar(){if(!abierto)return;const A=D();if(!A.length)return;
 $('mfTabs').innerHTML=A.map((e,i)=>'<button type="button" data-k="'+i+'" class="'+(i===k?'on':'')+'">'+(i+1)+' · '+esc(e.nombre||'Escena')+'</button>').join(' ')+' <button type="button" data-k="+" title="Nueva escena (copia de la actual)">＋</button>';
 const S=Esc();
 $('mfEsc').innerHTML='<h3>Escena</h3>'+fila('nombre','<input type="text" data-p="E.nombre" value="'+esc(S.nombre||'')+'">')+
  '<div class="btns">'+(A.length>1?'<button type="button" class="danger" data-acc="delEsc">Borrar esta escena</button>':'')+'</div>';
 $('mfList').innerHTML=P().map((c,i)=>'<div data-i="'+i+'" class="'+(i===sel?'on ':'')+(c.oculta?'off':'')+'"><span data-ojo="1" title="Mostrar / ocultar">'+(c.oculta?'🙈':'👁')+'</span><span data-bloq="1" title="Bloquear (no se mueve con el ratón)">'+(c.bloq?'🔒':'·')+'</span>'+esc(nombreCapa(c))+'<small>'+esc(infoCapa(c))+'</small></div>').join('')||'<div>Sin capas: agrega una</div>';
 for(const id of['mfUp','mfDown','mfDup','mfDel'])$(id).disabled=sel<0;
 const on=$('mfList').querySelector('.on');if(on)on.scrollIntoView({block:'nearest'});
 props();}
function props(){const p=pz();if(!p){$('mfProps').innerHTML='<p style="opacity:.7">Elige una capa (clic en la escena o en la lista) o agrega una.</p>';return;}
 let h='<h3>'+esc(nombreCapa(p))+'</h3>'+fila('nombre de la capa','<input type="text" data-p="nombre" value="'+esc(p.nombre||'')+'" placeholder="'+esc(p.tipo?TIPOS[p.tipo]:NOMBRE_SPR(p.k))+'">');
 if(p.tipo==='imagen'){const I=F.imagenes;
  h+=fila('imagen',sIn('img',p.img,Object.keys(I).map(n=>[n,n+' ('+I[n].w+'×'+I[n].h+')'])))+fila('x',nIn('x',p.x))+fila('y',nIn('y',p.y))+fila('ancho',nIn('w',p.w))+fila('alto',nIn('h',p.h))+
   '<div class="btns"><button type="button" data-acc="llenar">Llenar la escena</button><button type="button" data-acc="original">Tamaño original</button></div>'+
   fila('opacidad (0–1)',nIn('a',p.a,.05))+fila('espejo',bIn('espejo',p.espejo))+fila('brilla (suma luz)',bIn('sumar',p.sumar))+
   fila('deriva lateral (px)',nIn('deriva',p.deriva))+fila('deriva cada (s)',nIn('derivaP',p.derivaP,.5))+fila('adelanto (s)',nIn('fase',p.fase,.1));}
 else if(p.tipo==='lluvia')h+=fila('densidad (0–3)',nIn('densidad',p.densidad,.05))+fila('viento (− = izquierda)',nIn('angulo',p.angulo,.02))+fila('velocidad',nIn('vel',p.vel,.05))+
   fila('largo de gota',nIn('largo',p.largo,.1))+fila('grosor',nIn('grosor',p.grosor,.1))+fila('opacidad (0–1)',nIn('a',p.a,.05))+fila('color','<input type="color" data-p="color" value="'+esc(p.color||'#cddcff')+'">');
 else if(p.tipo==='rayos')h+=fila('rayos azules',bIn('azul',p.azul))+fila('rayos violetas',bIn('violeta',p.violeta))+fila('caen desde x',nIn('x0',p.x0))+fila('caen hasta x',nIn('x1',p.x1))+
   fila('pie del rayo (y)',nIn('y',p.y))+fila('alto del rayo',nIn('h',p.h))+fila('uno cada (s)',nIn('cada',p.cada,.5))+fila('destello (0–1)',nIn('destello',p.destello,.02))+fila('opacidad (0–1)',nIn('a',p.a,.05))+
   '<div class="btns"><button type="button" data-acc="rayo">⚡ Lanzar uno ahora</button></div>';
 else if(p.tipo==='vineta')h+=fila('oscuridad bordes (0–1)',nIn('fuerza',p.fuerza,.02));
 else{const luz=p.k==='luz',mov=p.mov||'quieto';
  h+=fila('sprite',sIn('k',p.k,[['luz','Brillo de luz'],...Object.keys(F.sprites).map(s=>[s,NOMBRE_SPR(s)])]));
  h+=fila('movimiento',sIn('mov',mov,[['quieto','quieto (solo se anima)'],['vaiven','vaivén (va y viene)'],['trayecto','trayecto (de A a B y repite)'],['gira','gira (sobre su centro)']]));
  h+=fila('x',nIn('x',p.x))+fila('y'+(mov==='gira'?' (centro)':' (pies)'),nIn('y',p.y));
  h+=luz?fila('radio',nIn('r',p.r)):fila('alto',nIn('h',p.h));
  if(mov==='vaiven')h+=fila('vaivén x (px)',nIn('dx',p.dx))+fila('vaivén y (px)',nIn('dy',p.dy))+fila('periodo (s)',nIn('periodo',p.periodo,.1))+fila('se voltea al volver',bIn('voltea',p.voltea));
  if(mov==='trayecto'){const cam=!!(p.pts&&p.pts.length>=2);
   h+=fila('camino de varios puntos',bIn('camino',cam));
   if(cam)h+=fila('puntos',p.pts.length+' &nbsp;<button type="button" data-acc="ptmas">＋ punto</button> <button type="button" data-acc="ptmenos">－ punto</button>')+
     '<p style="opacity:.7;margin:2px 0 6px">Arrastra cada punto morado en la escena para trazar la curva.</p>';
   else h+=fila('final x',nIn('x2',p.x2))+fila('final y',nIn('y2',p.y2));
   h+=fila('duración (s)',nIn('dur',p.dur,.1))+fila('repite cada (s)',nIn('ciclo',p.ciclo,.1))+fila('se queda al llegar (s)',nIn('queda',p.queda,.1))+fila('mira hacia donde va',bIn('voltea',p.voltea));}
  if(mov==='gira')h+=fila('giro (rad/s, − = al revés)',nIn('vgiro',p.vgiro,.1));
  h+=fila('adelanto (s)',nIn('fase',p.fase,.1))+fila('opacidad (0–1)',nIn('a',p.a,.05));
  if(!luz)h+=fila('espejo',bIn('espejo',p.espejo))+fila('brilla (suma luz)',bIn('sumar',p.sumar))+fila('velocidad animación',nIn('vel',p.vel,.1));
  h+=fila('parpadeo (0–1)',nIn('parpadeo',p.parpadeo,.05));
  if(!luz){h+=fila('saltitos (px)',nIn('bote',p.bote))+fila('rapidez saltitos',nIn('botef',p.botef,.1))+fila('balanceo (rad)',nIn('balanceo',p.balanceo,.01))+fila('sombra (ancho)',nIn('sombra',p.sombra));
   h+=fila('salpicadura',sIn('pisada',p.pisada||'',[['','no'],['llegada','al llegar (trayecto)'],['continua','siempre (al correr)']]));
   if(p.pisada)h+=fila('alto salpicadura',nIn('pisadaH',p.pisadaH));
   h+=fila('cuerda',bIn('cuerda',p.cuerda));if(p.cuerda)h+=fila('cuerda desde x',nIn('cx',p.cx))+fila('cuerda desde y',nIn('cy',p.cy));}}
 h+=fila('bloqueada',bIn('bloq',p.bloq))+fila('oculta',bIn('oculta',p.oculta));
 $('mfProps').innerHTML=h;}
function campo(e){const el=e.target;if(!el.dataset||!el.dataset.p)return;const pth=el.dataset.p;let v=el.type==='checkbox'?el.checked:el.value;
 if(pth==='E.nombre'){Esc().nombre=String(v).slice(0,40);commit();return;}
 const p=pz();if(!p)return;const antes=p.mov||'quieto';
 if(pth==='camino'){ // convertir trayecto de 2 puntos ↔ camino de varios puntos (sin guardar la palabra «camino»)
  if(v){if(!(p.pts&&p.pts.length>=2))p.pts=[[Math.round(p.x),Math.round(p.y)],[Math.round(p.x2!=null?p.x2:p.x+300),Math.round(p.y2!=null?p.y2:p.y)]];delete p.x2;delete p.y2;}
  else{if(p.pts&&p.pts.length>=2){p.x=Math.round(p.pts[0][0]);p.y=Math.round(p.pts[0][1]);p.x2=Math.round(p.pts[p.pts.length-1][0]);p.y2=Math.round(p.pts[p.pts.length-1][1]);}delete p.pts;}
  commit();return;}
 if(el.type==='number'){if(v===''||isNaN(+v))delete p[pth];else p[pth]=+v;}
 else if(el.type==='checkbox'){if(v)p[pth]=true;else delete p[pth];}
 else{if(v==='')delete p[pth];else p[pth]=pth==='nombre'?String(v).slice(0,40):v;}
 if(!p.tipo&&pth==='mov'){const hh=(p.h||200)/2; // al girar, x,y es el centro; si no, los pies
  if(v==='gira'&&antes!=='gira'){p.vgiro=p.vgiro||1;p.y=Math.round(p.y-hh);}else if(v!=='gira'&&antes==='gira')p.y=Math.round(p.y+hh);
  if(v==='trayecto'&&p.x2==null){p.x2=Math.round(p.x+400);p.y2=p.y;p.dur=p.dur||3;p.ciclo=p.ciclo||5;}
  if(v==='vaiven'&&p.dx==null&&p.dy==null){p.dx=100;p.dy=0;p.periodo=p.periodo||8;}}
 if(pth==='cuerda'&&v&&p.cx==null){p.cx=Math.round(p.x);p.cy=Math.round(p.y-(p.h||200)-200);}
 if(pth==='k'&&v==='luz'&&!p.r)p.r=80;
 if(pth==='img'){const I=F.imagenes[v];if(I){p.w=I.w;p.h=I.h;}}
 F.precargar(Esc());commit();}
function accion(a){const p=pz();
 if(a==='delEsc'&&D().length>1&&confirm('¿Borrar la escena «'+(Esc().nombre||'')+'»?')){D().splice(k,1);k=Math.max(0,k-1);sel=-1;F.ver(k);commit();}
 else if(a==='llenar'&&p){p.x=0;p.y=0;p.w=F.RW;p.h=F.RH;commit();}
 else if(a==='original'&&p){const I=F.imagenes[p.img];if(I){p.w=I.w;p.h=I.h;commit();}}
 else if(a==='ptmas'&&p&&p.pts){const n=p.pts.length,b=p.pts[n-1],a2=p.pts[n-2]||[b[0]-200,b[1]-100];p.pts.push([Math.round(b[0]+(b[0]-a2[0])*.6),Math.round(b[1]+(b[1]-a2[1])*.6)]);commit();}
 else if(a==='ptmenos'&&p&&p.pts&&p.pts.length>2){p.pts.pop();commit();}
 else if(a==='rayo'&&p){F.rayoYa(p);}}
function nuevaCapa(t){const c=t==='imagen'?{tipo:'imagen',img:Object.keys(F.imagenes)[0],x:0,y:0,w:F.RW,h:F.RH}:
  t==='lluvia'?{tipo:'lluvia',densidad:.5,grosor:1.6,a:.6,color:'#cddcff'}:t==='rayos'?{tipo:'rayos',azul:true,x0:300,x1:1000}:{tipo:'vineta',fuerza:.42};
 const at=sel>=0?sel+1:P().length;P().splice(at,0,c);sel=at;F.precargar(Esc());commit();E.toast('Capa nueva: '+TIPOS[t]+(t==='imagen'?' (elige la imagen en el panel)':''));}

/* ---------- piezas ---------- */
function agregar(s){const S=F.sprites[s],p={k:s,x:960,y:s==='luz'?400:760};
 if(s==='luz')p.r=90;else p.h=Math.round(Math.min(S?S.fh:200,320));
 if(s==='rotor1'){p.mov='gira';p.vgiro=1.5;p.y=540;}
 // va encima de la capa elegida (o arriba de todo, por debajo de la lluvia de delante y la viñeta)
 const A=P();let at=sel>=0?sel+1:A.length;if(sel<0)while(at>0&&(A[at-1].tipo==='vineta'||A[at-1].tipo==='lluvia'))at--;A.splice(at,0,p);sel=at;F.precargar(Esc());commit();E.toast('Agregado: '+NOMBRE_SPR(s)+'. Arrástralo a su sitio.');}
function borrar(){if(sel<0)return;P().splice(sel,1);sel=Math.min(sel,P().length-1);commit();}
function duplicar(){const p=pz();if(!p)return;const c=JSON.parse(J(limpio([p])))[0];if(c.x!=null)c.x+=40;if(c.x2!=null)c.x2+=40;if(c.pts)c.pts=c.pts.map(pt=>[pt[0]+40,pt[1]+40]);P().splice(sel+1,0,c);sel++;commit();}
function mover(d){const j=sel+d;if(sel<0||j<0||j>=P().length)return;const a=P();[a[sel],a[j]]=[a[j],a[sel]];sel=j;commit();}
function hacerUndo(){if(!undo.length)return E.toast('No hay nada que deshacer');redo.push(cur);cur=undo.pop();aplicar(cur);guardaBorrador();}
function hacerRedo(){if(!redo.length)return E.toast('No hay nada que rehacer');undo.push(cur);cur=redo.pop();aplicar(cur);guardaBorrador();}
function descartar(){if(cur===base)return E.toast('No hay borrador: ya es igual a niveles/menu.js');if(!confirm('¿Descartar los cambios y volver a lo que hay en niveles/menu.js?'))return;
 undo.push(cur);cur=base;aplicar(cur);guardaBorrador();E.toast('Borrador descartado');}
async function guardar(){const txt=texto(D());
 try{const R=await E.getRepo();if(R){await E.writeIn(R,['prototipo-html','niveles'],'menu.js',new Blob([txt],{type:'text/javascript'}));base=cur=J(limpio(D()));guardaBorrador();E.toast('Guardado en prototipo-html/niveles/menu.js');return;}}
 catch(e){if(e&&e.name==='AbortError')return;E.toast('No se pudo escribir en la carpeta: '+(e.message||e)+'. Se descarga el archivo.',4200);}
 E.download('menu.js',txt,'text/javascript');base=cur=J(limpio(D()));guardaBorrador();E.toast('Se descargó menu.js: cópialo a prototipo-html/niveles/',4200);}

/* ---------- ratón: elegir, mover, alto y puntos ---------- */
const PX=()=>1/F.escala; // 1 px de pantalla en unidades de la escena
function puntos(p){const o=[];if(!p||p.bloq)return o;
 if(p.tipo==='rayos')return[{t:'rx0',x:p.x0??300,y:30*PX()},{t:'rx1',x:p.x1??1000,y:30*PX()}];
 const b=caja(p);if(!b)return o;
 if(p.tipo==='imagen'||p.k==='luz'||p.mov==='gira')o.push({t:'alto',x:b.x+b.w,y:b.y+b.h});else o.push({t:'alto',x:b.x+b.w,y:b.y});
 if(p.mov==='trayecto'){if(p.pts&&p.pts.length>=2)p.pts.forEach((pt,i)=>o.push({t:'pt',i,x:+pt[0],y:+pt[1]}));else o.push({t:'fin',x:p.x2??p.x,y:p.y2??p.y},{t:'ini',x:p.x,y:p.y});}
 if(p.mov==='vaiven')o.push({t:'vai',x:p.x+(p.dx||0),y:p.y+(p.dy||0)});
 if(p.cuerda)o.push({t:'cue',x:p.cx??p.x,y:p.cy??0});return o;}
function queHay(x,y){const tol=9*PX();for(const q of puntos(pz()))if(Math.hypot(q.x-x,q.y-y)<tol)return{q};
 const A=P();for(let i=A.length-1;i>=0;i--){const p=A[i];if(p.oculta||p.bloq)continue;const b=caja(p);if(b&&x>=b.x&&x<=b.x+b.w&&y>=b.y&&y<=b.y+b.h)return{i};}return null;}
function abajo(e){if(!abierto||e.button!==0)return;const[x,y]=F.aEscena(e.clientX,e.clientY),h=queHay(x,y);
 if(!h){sel=-1;pintar();return;}
 if(h.i!=null&&h.i!==sel){sel=h.i;pintar();}
 const p=pz();pausaAntes=F.pausado;F.pausar(true);syncPlay();
 drag={q:h.q||null,x0:x,y0:y,o:JSON.parse(J(limpio([p])))[0]};F.cv.setPointerCapture(e.pointerId);e.preventDefault();}
function muevo(e){if(!drag)return;const[x,y]=F.aEscena(e.clientX,e.clientY),p=pz();if(!p){drag=null;return;}
 const dx=Math.round(x-drag.x0),dy=Math.round(y-drag.y0),o=drag.o,q=drag.q;
 if(!q){if(p.tipo==='rayos')return;
  if(o.pts){p.pts=o.pts.map(pt=>[pt[0]+dx,pt[1]+dy]);props();return;}
  p.x=(o.x||0)+dx;p.y=(o.y||0)+dy;if(o.x2!=null&&!e.altKey){p.x2=o.x2+dx;p.y2=o.y2+dy;}if(o.cx!=null&&e.shiftKey){p.cx=o.cx+dx;p.cy=o.cy+dy;}}
 else if(q.t==='pt'&&o.pts)p.pts=o.pts.map((pt,i)=>i===q.i?[pt[0]+dx,pt[1]+dy]:[pt[0],pt[1]]);
 else if(q.t==='rx0')p.x0=(o.x0??300)+dx;else if(q.t==='rx1')p.x1=(o.x1??1000)+dx;
 else if(q.t==='alto'&&p.tipo==='imagen'){const r=(o.h||1)/(o.w||1);p.w=Math.max(10,Math.round((o.w||100)+dx));p.h=e.shiftKey?Math.max(10,Math.round((o.h||100)+dy)):Math.round(p.w*r);}
 else if(q.t==='alto'){if(p.k==='luz')p.r=Math.max(10,Math.round((o.r||80)+dx));else{const b=caja(o);p.h=Math.max(10,Math.round((o.h||200)*(Math.max(20,b.w+dx*2)/b.w)));}}
 else if(q.t==='fin'){p.x2=(o.x2??o.x)+dx;p.y2=(o.y2??o.y)+dy;}
 else if(q.t==='ini'){p.x=o.x+dx;p.y=o.y+dy;}
 else if(q.t==='vai'){p.dx=(o.dx||0)+dx;p.dy=(o.dy||0)+dy;}
 else if(q.t==='cue'){p.cx=(o.cx??o.x)+dx;p.cy=(o.cy??0)+dy;}
 props();}
function arriba(){if(!drag)return;drag=null;F.pausar(pausaAntes);syncPlay();commit();}
function tecla(e){if(!abierto)return;const t=document.activeElement,escr=t&&(t.tagName==='INPUT'||t.tagName==='SELECT'||t.tagName==='TEXTAREA');
 const c=e.ctrlKey||e.metaKey,K=e.key;let hecho=true;
 if(c&&(K==='z'||K==='Z')&&!escr){e.shiftKey?hacerRedo():hacerUndo();}
 else if(c&&(K==='y'||K==='Y')&&!escr)hacerRedo();
 else if(c&&(K==='s'||K==='S'))guardar();
 else if(c&&(K==='d'||K==='D'))duplicar();
 else if(escr)hecho=false;
 else if(K==='Escape'){if(sel>=0){sel=-1;pintar();}else cerrar();}
 else if(K==='Delete'||K==='Backspace')borrar();
 else if(K===' '){F.pausar(!F.pausado);syncPlay();}
 else if(K.startsWith('Arrow')&&pz()){const p=pz(),s=e.shiftKey?10:1,ddx=K==='ArrowLeft'?-s:K==='ArrowRight'?s:0,ddy=K==='ArrowUp'?-s:K==='ArrowDown'?s:0;
  if(p.tipo==='rayos'){p.x0=(p.x0??300)+ddx;p.x1=(p.x1??1000)+ddx;}else if(p.tipo==='lluvia'||p.tipo==='vineta')return;
  else if(p.pts){p.pts=p.pts.map(pt=>[pt[0]+ddx,pt[1]+ddy]);}else{p.x=(p.x||0)+ddx;p.y=(p.y||0)+ddy;if(p.x2!=null){p.x2+=ddx;p.y2+=ddy;}}commit();}
 else hecho=false;
 if(hecho){e.preventDefault();e.stopImmediatePropagation();}else if(!escr)e.stopImmediatePropagation();}

/* ---------- lo que se dibuja encima de la escena en el editor ---------- */
function encima(g){const px=PX();g.save();g.globalAlpha=1;g.globalCompositeOperation='source-over';g.setLineDash([]);
 g.strokeStyle='rgba(255,255,255,.9)';g.lineWidth=2*px;g.strokeRect(0,0,F.RW,F.RH);
 P().forEach((p,i)=>{if(p.oculta)return;const on=i===sel;
  if(p.tipo==='rayos'){if(on||!p.bloq){g.fillStyle=on?'rgba(185,168,255,.28)':'rgba(185,168,255,.1)';g.fillRect(p.x0??300,0,(p.x1??1000)-(p.x0??300),60*px);}return;}
  const b=caja(p);if(!b)return;
  g.strokeStyle=on?'#ffd24a':p.bloq?'rgba(255,255,255,.08)':'rgba(255,255,255,.28)';g.lineWidth=(on?2:1)*px;g.setLineDash(on?[]:[5*px,4*px]);g.strokeRect(b.x,b.y,b.w,b.h);});
 g.setLineDash([]);const p=pz();
 if(p){const dot=(x,y,c,r)=>{g.fillStyle=c;g.strokeStyle='#1b0f07';g.lineWidth=2*px;g.beginPath();g.arc(x,y,(r||6)*px,0,7);g.fill();g.stroke();};
  if(p.mov==='trayecto'){g.strokeStyle='#c48cff';g.lineWidth=2*px;g.setLineDash([8*px,6*px]);g.beginPath();
   if(p.pts&&p.pts.length>=2&&F.camino){const c=F.camino(p.pts).pts;g.moveTo(c[0][0],c[0][1]);for(let i=1;i<c.length;i++)g.lineTo(c[i][0],c[i][1]);}
   else{g.moveTo(p.x,p.y);g.lineTo(p.x2??p.x,p.y2??p.y);}
   g.stroke();g.setLineDash([]);}
  if(p.mov==='vaiven'){g.strokeStyle='#6cc6ff';g.lineWidth=2*px;g.beginPath();g.moveTo(p.x-(p.dx||0),p.y-(p.dy||0));g.lineTo(p.x+(p.dx||0),p.y+(p.dy||0));g.stroke();}
  if(p.cuerda){g.strokeStyle='#ff9a3c';g.lineWidth=1.5*px;g.setLineDash([4*px,4*px]);g.beginPath();g.moveTo(p.cx??p.x,p.cy??0);g.lineTo(p.x,p.y-(p.h||200));g.stroke();g.setLineDash([]);}
  for(const q of puntos(p))dot(q.x,q.y,q.t==='alto'?'#ffd24a':(q.t==='fin'||q.t==='pt')?'#c48cff':q.t==='ini'?'#e9d6ff':q.t==='vai'?'#6cc6ff':q.t[0]==='r'?'#b9a8ff':'#ff9a3c',q.t==='alto'?5:6);
  const b=caja(p);if(b){g.font=(13*px)+'px Nunito,sans-serif';g.fillStyle='#ffd24a';g.fillText(nombreCapa(p)+'  x '+r1(p.x||0)+' · y '+r1(p.y||0),b.x,Math.max(14*px,b.y-6*px));}}
 g.restore();}

construir();
window.RREditorMenu={abrir,cerrar,texto};
})();
