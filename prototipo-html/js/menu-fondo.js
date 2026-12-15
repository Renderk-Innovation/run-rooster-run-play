/* Run Rooster Run · fondos animados del menú principal
   Cuatro escenas (Granero, Corral y Lodazal, Silo y Molino, Cerca y Bosque). Cada una es una base pintada a 1920×1080
   y encima sus piezas animadas: personajes, vegetación, farolas, molino, rayos y lluvia. Cada vez que se entra al menú
   principal sale una escena al azar, distinta de la anterior, y solo se descargan los sprites de esa escena.
   - Arte: img/menu_fondos/ (lo genera tools/menu/preparar_menus.py desde arte/menus/Run_Rooster_Run_Menus_4K_Final).
   - Qué pieza va dónde y cómo se mueve: niveles/menu.js (window.RR_MENU_ESCENAS), que se edita con el editor
     (index.html#editor → «🖼 Fondos del menú», js/editor-menu.js).
   Uso desde juego.js: RRMenuFondo.mostrar() al abrir el menú principal y RRMenuFondo.ocultar() al salir.

   Escena = {nombre, capas:[…]}: capas en orden de dibujo (la primera al fondo). Tipos de capa:
   imagen {img, x, y, w, h, a, espejo, sumar, deriva, derivaP, fase} · lluvia {densidad, angulo, vel, largo, grosor, a, color}
   rayos {azul, violeta, x0, x1, y, h, cada, destello, a} · viñeta «vineta» {fuerza} · y las piezas (sprites), sin tipo.
   Todas pueden llevar nombre, oculta y bloq (bloqueada en el editor).
   Pieza (todo opcional salvo k): k = clave del sprite (o «luz»), x,y = pies (centro si gira),
   h = alto, espejo, a = opacidad, sumar = brilla (suma luz), vel = velocidad de la animación, fase = adelanto en s,
   parpadeo (0–1), bote/botef = saltitos (px y rapidez), balanceo (radianes), sombra (ancho), pisada «llegada»|«continua»
   (+ pisadaH), cuerda + cx,cy = cuerda hasta ese punto, r = radio (luz). El formato viejo (fondo/piezas con capa) se convierte solo.
   mov: «quieto» · «vaiven» (dx, dy, periodo, voltea) · «trayecto» (x2, y2, dur, ciclo, queda) · «gira» (vgiro). */
(function(){
 const M=window.RR_MENU_FONDOS;if(!M)return;
 const RW=1920,RH=1080; // medida de referencia: la escena se escala para cubrir la pantalla (se recorta lo que sobre)
 const cv=document.createElement('canvas');cv.id='menuFondo';cv.setAttribute('aria-hidden','true');
 const ctx=cv.getContext('2d');
 const img={};const cargar=src=>{if(!img[src]){const im=new Image();im.decoding='async';im.src=src;img[src]=im;}return img[src];};
 const listo=im=>im&&im.complete&&im.naturalWidth>0;
 const reducido=()=>matchMedia('(prefers-reduced-motion: reduce)').matches||(window.RRConfig&&RRConfig.settings&&RRConfig.settings.video&&RRConfig.settings.video.flash===false);
 let ESCENAS=window.RR_MENU_ESCENAS||[];
 let escena=-1,ultima=-1,vis=false,raf=0,t0=0,t=0,pausa=false,editando=false,alDibujar=null;
 const sp=k=>M.sprites[k];
 const cic=(u,c)=>((u%c)+c)%c;
 const suave=u=>u<=0?0:u>=1?1:u*u*(3-2*u);
 const num=(v,d)=>typeof v==='number'&&isFinite(v)?v:d;

 /* Dibuja el cuadro f del sprite k con los pies en (x,y) y alto h. o: {espejo, a, giro, sumar, centro} */
 function cuadro(k,f,x,y,h,o){const S=sp(k);if(!S)return;const im=cargar(S.src);if(!listo(im))return;
  const n=S.n,i=cic(Math.floor(f),n),w=h*S.fw/S.fh;o=o||{};
  ctx.save();if(o.a!=null)ctx.globalAlpha=Math.max(0,Math.min(1,o.a));if(o.sumar)ctx.globalCompositeOperation='lighter';
  ctx.translate(x,y);if(o.giro)ctx.rotate(o.giro);if(o.espejo)ctx.scale(-1,1);
  ctx.drawImage(im,i*S.fw,0,S.fw,S.fh,-w/2,o.centro?-h/2:-h,w,h);ctx.restore();}
 // brillo cálido que parpadea (farolas)
 function luz(x,y,r,fase,a0){const a=(.42+.12*Math.sin(t*7+fase)+.08*Math.sin(t*17.3+fase*2)+(!pausa&&Math.random()<.02?-.2:0))*a0;
  ctx.save();ctx.globalCompositeOperation='lighter';const g=ctx.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,'rgba(255,205,120,'+a+')');g.addColorStop(.35,'rgba(255,170,70,'+a*.45+')');g.addColorStop(1,'rgba(255,150,50,0)');
  ctx.fillStyle=g;ctx.fillRect(x-r,y-r,r*2,r*2);ctx.restore();}
 // cuerda trenzada de colores (la misma que traen los sprites), de (x1,y1) a (x2,y2) con algo de comba
 function cuerda(x1,y1,x2,y2,a){const mx=(x1+x2)/2+(x2-x1)*.08,my=(y1+y2)/2;ctx.save();ctx.globalAlpha=Math.max(0,Math.min(1,a));ctx.lineCap='round';
  ctx.strokeStyle='rgba(40,25,15,.85)';ctx.lineWidth=7;ctx.beginPath();ctx.moveTo(x1,y1);ctx.quadraticCurveTo(mx,my,x2,y2);ctx.stroke();
  const cols=['#e2483a','#f2c230','#3fae5a','#3b8fd8'];ctx.lineWidth=4;ctx.setLineDash([7,21]);
  for(let s=0;s<4;s++){ctx.strokeStyle=cols[s];ctx.lineDashOffset=-s*7;ctx.beginPath();ctx.moveTo(x1,y1);ctx.quadraticCurveTo(mx,my,x2,y2);ctx.stroke();}
  ctx.restore();}

 /* ---------- caminos de varios puntos (curvas suaves Catmull-Rom) ---------- */
 const caminos=new Map();
 function muestrea(pts){ // pts crudos -> polilínea fina + longitudes acumuladas (se guarda en caché)
  const key=pts.length+':'+pts.join(';');let c=caminos.get(key);if(c)return c;
  const P=pts.map(p=>[+p[0],+p[1]]);if(P.length<2){c={pts:P.length?P:[[0,0]],cum:[0],tot:0};caminos.set(key,c);return c;}
  const pb=[P[0],...P,P[P.length-1]],out=[];
  for(let i=0;i<P.length-1;i++){const p0=pb[i],p1=pb[i+1],p2=pb[i+2],p3=pb[i+3];
   for(let s=0;s<14;s++){const u=s/14,u2=u*u,u3=u2*u;
    out.push([.5*(2*p1[0]+(-p0[0]+p2[0])*u+(2*p0[0]-5*p1[0]+4*p2[0]-p3[0])*u2+(-p0[0]+3*p1[0]-3*p2[0]+p3[0])*u3),
              .5*(2*p1[1]+(-p0[1]+p2[1])*u+(2*p0[1]-5*p1[1]+4*p2[1]-p3[1])*u2+(-p0[1]+3*p1[1]-3*p2[1]+p3[1])*u3)]);}}
  out.push(P[P.length-1]);const cum=[0];for(let i=1;i<out.length;i++)cum.push(cum[i-1]+Math.hypot(out[i][0]-out[i-1][0],out[i][1]-out[i-1][1]));
  if(caminos.size>240)caminos.clear();c={pts:out,cum,tot:cum[cum.length-1]};caminos.set(key,c);return c;}
 function enCamino(pts,q){const c=muestrea(pts);if(c.tot<=0){const p=c.pts[0];return{x:p[0],y:p[1],dx:1,dy:0};}
  let d=Math.max(0,Math.min(1,q))*c.tot,lo=0,hi=c.cum.length-1;while(lo<hi){const m=(lo+hi)>>1;if(c.cum[m]<d)lo=m+1;else hi=m;}
  const i=Math.max(1,lo),a=c.pts[i-1],b=c.pts[i],seg=c.cum[i]-c.cum[i-1],r=seg?(d-c.cum[i-1])/seg:0;
  return{x:a[0]+(b[0]-a[0])*r,y:a[1]+(b[1]-a[1])*r,dx:b[0]-a[0],dy:b[1]-a[1]};}

 /* Estado de una pieza en el instante actual: dónde está, cuadro, opacidad… (lo usa también el editor) */
 function estado(p){const S=sp(p.k),tt=t+num(p.fase,0),fps=S?S.fps:8,vel=num(p.vel,1);
  const cam=(p.mov==='trayecto'&&p.pts&&p.pts.length>=2)?p.pts:null;
  let x=cam?+p.pts[0][0]:num(p.x,960),y=cam?+p.pts[0][1]:num(p.y,540),a=num(p.a,1),f=tt*fps*vel,esp=!!p.espejo,prog=-1,giro=0;
  const mov=p.mov||'quieto';
  if(mov==='vaiven'){const per=Math.max(.2,num(p.periodo,8)),w=tt*Math.PI*2/per;x+=Math.sin(w)*num(p.dx,0);y+=Math.sin(w)*num(p.dy,0);if(p.voltea&&Math.cos(w)<0)esp=!esp;}
  else if(mov==='trayecto'){p._llega=-1;const dur=Math.max(.1,num(p.dur,3)),ciclo=Math.max(dur,num(p.ciclo,dur)),queda=num(p.queda,0),u=cic(tt,ciclo);
   if(u>dur+queda+.6)a=0;else{const q=suave(Math.min(1,u/dur));prog=Math.min(1,u/dur);
    if(cam){const P=enCamino(p.pts,q);x=P.x;y=P.y;if(p.voltea&&P.dx<0)esp=!esp;}
    else{x+=(num(p.x2,x)-x)*q;y+=(num(p.y2,y)-y)*q;}
    a*=Math.min(1,u*3)*(u>dur+queda?Math.max(0,(dur+queda+.6-u)/.6):1);if(S&&S.loop===false)f=prog<1?prog*(S.n-.01):S.n-1;
    if(p.balanceo)giro=Math.sin(tt*1.9)*p.balanceo*(1-q);
    p._llega=u>dur&&u<dur+.75?(u-dur)/.75:-1;}}
  else if(mov==='gira')giro=tt*num(p.vgiro,1);
  if(mov!=='trayecto'&&p.balanceo)giro=Math.sin(tt*1.9)*p.balanceo;
  if(p.bote)y-=Math.abs(Math.sin(tt*num(p.botef,5)))*p.bote;
  if(p.parpadeo)a*=1-p.parpadeo*(.5+.5*Math.sin(tt*6));
  return{x,y,a,f,esp,giro,prog};}
 // caja de la pieza (en coordenadas de la escena) para elegirla y moverla en el editor
 function caja(p,e){if(p.tipo==='imagen')return posImagen(p);if(p.tipo)return null;e=e||estado(p);if(p.k==='luz'){const r=num(p.r,80);return{x:e.x-r/2,y:e.y-r/2,w:r,h:r};}
  const S=sp(p.k),h=num(p.h,200),w=S?h*S.fw/S.fh:h;return p.mov==='gira'?{x:e.x-w/2,y:e.y-h/2,w,h}:{x:e.x-w/2,y:e.y-h,w,h};}

 function pieza(p){if(p.oculta)return;const e=estado(p);if(e.a<=0)return;
  if(p.k==='luz'){luz(e.x,e.y,num(p.r,80),num(p.fase,0),e.a);return;}
  const S=sp(p.k);if(!S)return;const h=num(p.h,200),w=h*S.fw/S.fh;
  if(p.sombra){ctx.save();ctx.globalAlpha=.3*e.a;ctx.fillStyle='#000';ctx.beginPath();ctx.ellipse(e.x,num(p.y,e.y)+9,p.sombra,18,0,0,7);ctx.fill();ctx.restore();}
  if(p.cuerda&&S){const ax=(e.esp?(.5-num(S.ancla,.5)):(num(S.ancla,.5)-.5))*w;cuerda(num(p.cx,e.x),num(p.cy,0),e.x+ax,e.y-h+4,e.a);}
  cuadro(p.k,e.f,e.x,e.y,h,{a:e.a,espejo:e.esp,giro:e.giro,sumar:p.sumar,centro:p.mov==='gira'});
  const ph=num(p.pisadaH,100);
  if(p.pisada==='llegada'&&p._llega>=0)cuadro('pisada',p._llega*6,e.x,e.y+16,ph,{a:1-p._llega});
  else if(p.pisada==='continua')for(let i=0;i<3;i++){const v=cic(t*1.6+i*.33,1);cuadro('pisada',v*6,e.x-w*.38+i*w*.38,e.y+12,ph,{a:(1-v)*e.a});}}

 /* ---------- capas que no son sprites: imagen, lluvia, rayos y viñeta ---------- */
 const IMGS=M.imagenes||{};
 const est=new WeakMap(); // estado de cada capa mientras corre (gotas de lluvia, rayo en curso…)
 const st=(c,f)=>{let o=est.get(c);if(!o){o=f();est.set(c,o);}return o;};
 function imagen(c){const I=IMGS[c.img];if(!I)return;const im=cargar(I.src);if(!listo(im))return;const e=posImagen(c);
  ctx.save();ctx.globalAlpha=Math.max(0,Math.min(1,num(c.a,1)));if(c.sumar)ctx.globalCompositeOperation='lighter';
  if(c.espejo){ctx.translate(e.x+e.w,e.y);ctx.scale(-1,1);ctx.drawImage(im,0,0,e.w,e.h);}else ctx.drawImage(im,e.x,e.y,e.w,e.h);ctx.restore();}
 function posImagen(c){const I=IMGS[c.img]||{w:RW,h:RH},w=num(c.w,I.w),h=num(c.h,I.h);
  const d=c.deriva?Math.sin((t+num(c.fase,0))*Math.PI*2/Math.max(1,num(c.derivaP,30)))*c.deriva:0;return{x:num(c.x,0)+d,y:num(c.y,0),w,h};}
 function lluviaCapa(c,dt){const n=Math.round((reducido()?.35:1)*150*Math.max(0,num(c.densidad,1)));
  const L=st(c,()=>({g:[]}));while(L.g.length<n)L.g.push({x:Math.random()*(RW+400)-200,y:Math.random()*RH,v:1100+Math.random()*700,l:18+Math.random()*26,a:.12+Math.random()*.22});L.g.length=n;
  const vx=num(c.angulo,-.22),vel=num(c.vel,1),lar=num(c.largo,1);ctx.save();ctx.strokeStyle=c.color||'#cddcff';ctx.lineCap='round';ctx.lineWidth=num(c.grosor,1.8);
  for(const r of L.g){r.y+=r.v*dt*vel;r.x+=r.v*vx*dt*vel;if(r.y>RH+40){r.y=-40-Math.random()*200;r.x=Math.random()*(RW+400)-200-vx*300;}
   ctx.globalAlpha=Math.min(1,r.a*num(c.a,1));ctx.beginPath();ctx.moveTo(r.x,r.y);ctx.lineTo(r.x+r.l*lar*vx,r.y+r.l*lar);ctx.stroke();}ctx.restore();}
 function rayosCapa(c,dt){const R=[];if(c.azul)R.push('rayo_azul');if(c.violeta)R.push('rayo_violeta');if(!R.length)return;
  const o=st(c,()=>({t:2+Math.random()*3,u:-1,f:0}));
  if(!pausa){o.t-=dt;if(o.t<=0){const cada=Math.max(1,num(c.cada,9));o.t=(reducido()?cada*2:cada*.65)+Math.random()*cada*.7;o.u=0;o.k=R[Math.floor(Math.random()*R.length)];
   const x0=num(c.x0,300),x1=num(c.x1,1000);o.x=x0+Math.random()*Math.max(0,x1-x0);o.esp=Math.random()<.5;o.f=1;}
   o.f=Math.max(0,o.f-dt*(reducido()?2:4.5));}
  const S=sp(o.k);if(o.u>=0&&S){if(!pausa)o.u+=dt;const h=num(c.h,o.k==='rayo_azul'?380:470);if(o.u>S.n/14)o.u=-1;else cuadro(o.k,o.u*14,o.x,num(c.y,h),h,{sumar:true,espejo:o.esp,a:(reducido()?.5:1)*num(c.a,1)});}
  if(o.f>0){ctx.save();ctx.globalCompositeOperation='lighter';ctx.globalAlpha=o.f*num(c.destello,.22)*(reducido()?.35:1);ctx.fillStyle=o.k==='rayo_violeta'?'#c6a8ff':'#b9c8ff';ctx.fillRect(-50,-50,RW+100,RH+100);ctx.restore();}}
 function vinetaCapa(c){const g=ctx.createRadialGradient(RW/2,RH*.45,RH*.3,RW/2,RH*.45,RW*.75);
  g.addColorStop(0,'rgba(0,0,0,0)');g.addColorStop(1,'rgba(0,0,0,'+Math.max(0,Math.min(1,num(c.fuerza,.42)))+')');ctx.fillStyle=g;ctx.fillRect(-200,-200,RW+400,RH+400);}
 function capa(c,dt){if(c.oculta)return;const T=c.tipo;
  if(T==='imagen')imagen(c);else if(T==='lluvia')lluviaCapa(c,dt);else if(T==='rayos')rayosCapa(c,dt);else if(T==='vineta')vinetaCapa(c);else pieza(c);}

 /* formato viejo (fondo + piezas atrás/frente + lluvia y rayos de la escena) → lista de capas en orden */
 function normalizar(E){if(!E||Array.isArray(E.capas))return E;const P=E.piezas||[],R=E.rayos||[],ll=num(E.lluvia,1),sin=p=>{const q={...p};delete q.capa;return q;};
  E.capas=[{tipo:'imagen',nombre:'Fondo',img:'base'+(num(E.fondo,0)+1),x:0,y:0,w:RW,h:RH,bloq:true},
   {tipo:'rayos',nombre:'Rayos',azul:R.includes('rayo_azul'),violeta:R.includes('rayo_violeta'),x0:num(E.rayoX0,300),x1:num(E.rayoX1,1000)},
   ...P.filter(p=>p.capa!=='frente').map(sin),
   {tipo:'lluvia',nombre:'Lluvia de atrás',densidad:+(ll*.6).toFixed(2),vel:.75,grosor:1.2,a:.35,color:'#aac3ff'},
   ...P.filter(p=>p.capa==='frente').map(sin),
   {tipo:'lluvia',nombre:'Lluvia de delante',densidad:+(ll*.4).toFixed(2),grosor:1.8,a:.7,color:'#cddcff'},
   {tipo:'vineta',nombre:'Viñeta',fuerza:.42}];
  for(const k of['fondo','lluvia','rayos','rayoX0','rayoX1','piezas'])delete E[k];return E;}
 ESCENAS.forEach(normalizar);

 function usados(E){const s=new Set(['pisada']);for(const c of E.capas||[]){if(c.tipo==='rayos'){if(c.azul)s.add('rayo_azul');if(c.violeta)s.add('rayo_violeta');}else if(!c.tipo&&c.k!=='luz')s.add(c.k);}return s;}
 function precargar(E){for(const c of E.capas||[])if(c.tipo==='imagen'&&IMGS[c.img])cargar(IMGS[c.img].src);for(const k of usados(E))if(sp(k))cargar(sp(k).src);}
 function elegir(fija){const n=ESCENAS.length;if(!n)return;let k=Math.floor(Math.random()*n);if(n>1&&k===ultima)k=(k+1+Math.floor(Math.random()*(n-1)))%n;if(fija!=null)k=((fija%n)+n)%n;ultima=escena=k;
  precargar(ESCENAS[k]);if(!editando)t=Math.random()*20;}

 /* ---------- tamaño: lienzo a la medida de la pantalla (hasta 1,5× para no gastar de más en pantallas densas) ---------- */
 let esc=1,ox=0,oy=0,dpr=1,marco=[0,0,0,0];
 function medir(){dpr=Math.min(1.5,window.devicePixelRatio||1);const w=innerWidth,h=innerHeight;cv.width=Math.round(w*dpr);cv.height=Math.round(h*dpr);
  // en el editor la escena entera cabe en pantalla; en el menú la cubre
  if(editando){const[l,tp,r,b]=marco,aw=Math.max(100,w-l-r),ah=Math.max(100,h-tp-b),s=Math.min(aw/RW,ah/RH);esc=s*dpr;ox=(l+(aw-RW*s)/2)*dpr;oy=(tp+(ah-RH*s)/2)*dpr;return;}
  esc=Math.max(w/RW,h/RH)*dpr;ox=(cv.width-RW*esc)/2;oy=(cv.height-RH*esc)/2;}
 addEventListener('resize',()=>{if(vis)medir();});

 /* ---------- dibujo: las capas de la escena, en orden (la primera queda al fondo) ---------- */
 function dibujar(dt){const E=ESCENAS[escena];if(!E)return;
  ctx.setTransform(1,0,0,1,0,0);ctx.fillStyle='#0b0f1e';ctx.fillRect(0,0,cv.width,cv.height);
  ctx.setTransform(esc,0,0,esc,ox,oy);
  if(editando){ctx.save();ctx.beginPath();ctx.rect(0,0,RW,RH);ctx.clip();} // en el editor, nada fuera del marco de la escena
  const d=pausa?0:dt;for(const c of E.capas||[])capa(c,d);
  if(editando)ctx.restore();
  if(alDibujar){try{alDibujar(ctx);}catch(e){console.error(e);}}}

 function cuadroBucle(now){if(!vis){raf=0;return;}const dt=Math.min(.05,(now-(t0||now))/1000);t0=now;if(!pausa)t+=dt;
  try{dibujar(dt);}catch(e){console.error(e);}
  raf=requestAnimationFrame(cuadroBucle);}
 function conectar(){if(!cv.isConnected){const ov=document.getElementById('ov');if(ov)ov.parentNode.insertBefore(cv,ov);else document.body.prepend(cv);}}

 window.RRMenuFondo={
  /* entra al menú principal: escena nueva al azar (nunca la misma dos veces seguidas) */
  mostrar(){if(editando)return;conectar();const nueva=!vis;vis=true;cv.style.display='block';if(nueva){elegir();medir();}if(!raf){t0=0;raf=requestAnimationFrame(cuadroBucle);}},
  ocultar(){if(editando)return;vis=false;cv.style.display='none';},
  get escena(){return escena;},escenas:()=>ESCENAS.length,
  // para probar una escena concreta (0–3) desde la consola
  ver(k){if(!editando)this.mostrar();elegir(k);},
  /* ---------- para el editor de fondos (js/editor-menu.js) ---------- */
  RW,RH,sprites:M.sprites,imagenes:IMGS,cv,normalizar,
  get datos(){return ESCENAS;},
  poner(arr){arr.forEach(normalizar);ESCENAS=arr;window.RR_MENU_ESCENAS=arr;if(escena>=arr.length)escena=0;if(vis&&arr[escena])precargar(arr[escena]);},
  editar(on,k){editando=!!on;cv.classList.toggle('mfEdit',editando);
   if(on){conectar();vis=true;cv.style.display='block';elegir(k||0);medir();if(!raf){t0=0;raf=requestAnimationFrame(cuadroBucle);}}
   else{vis=false;cv.style.display='none';alDibujar=null;pausa=false;medir();}},
  pausar(v){pausa=!!v;},
  // espacio libre entre los paneles del editor (px CSS: izquierda, arriba, derecha, abajo)
  marco(l,tp,r,b){marco=[l,tp,r,b];if(editando)medir();},get pausado(){return pausa;},
  get t(){return t;},set t(v){t=v;},
  set alDibujar(fn){alDibujar=fn;},
  // de la pantalla (px CSS) a la escena y al revés
  aEscena(cx,cy){const b=cv.getBoundingClientRect();return[((cx-b.left)*dpr-ox)/esc,((cy-b.top)*dpr-oy)/esc];},
  get escala(){return esc/dpr;},
  estado,caja,precargar,posImagen,camino:muestrea,
  rayoYa(c){const o=est.get(c);if(o)o.t=0;}
 };
 document.addEventListener('visibilitychange',()=>{if(document.hidden){if(raf)cancelAnimationFrame(raf);raf=0;}else if(vis&&!raf){t0=0;raf=requestAnimationFrame(cuadroBucle);}});
})();
