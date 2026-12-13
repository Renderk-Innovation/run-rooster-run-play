// Run Rooster Run · tutorial interactivo «Cómo se juega»
// Un mapa propio (no es ningún subnivel del juego) con el arte del gallinero. Se juega antes de la primera partida
// y cuando se quiera desde «Cómo jugar» en el lobby. Cada paso espera a que el jugador haga la acción.
// Palabras entre llaves ({saltar}, {abajo}…) se cambian por la tecla o el botón de cada jugador.
// meta.tipo: x (llegar a x) · todos (toda la bandada pasa x) · planear (segundos aleteando en el aire; desde: solo cuenta a partir de esa x) · anclar (s anclado) ·
//   nido (n.º de nido) · caja (mover la caja d px) · romper (romper las tablas) · maiz · pluma · tecla (k: ab | ab2 | hit | pu) · arriba (estar parado en x,y con radio r)
//   pista: ayuda que aparece si el paso tarda más de 10 s · marcaY: altura de la flecha (si no, la del suelo en «marca») ·
//   cambiar (cambiar de ave) · ok (pulsar {saltar} para seguir) · salida (llegar a la puerta)
window.RR_TUTORIAL={
  "pasos":[
    {"titulo":"¡Bienvenido a Run Rooster Run!","texto":["Tu bandada escapa de la granja. Lleguen juntos a la salida.","Camina con {izq} y {der}: sigue la flecha hacia la derecha."],"meta":{"tipo":"x","x":430},"marca":430,"pista":"Mantén {der} para caminar hacia la flecha."},
    {"titulo":"Saltar","texto":["Pulsa {saltar} para saltar.","Sube a la caja y sigue."],"meta":{"tipo":"x","x":720},"marca":595,"pista":"Acércate a la caja y pulsa {saltar} mientras caminas."},
    {"titulo":"Aletear y planear","texto":["Sube saltando por la escalera de cajas hasta la viga.","En el aire, MANTÉN {saltar}: aleteas y caes despacio.","Planea hasta la otra viga (la barra verde se llena)."],"meta":{"tipo":"planear","s":0.7,"desde":1330},"marca":1800,"pista":"Salta desde el borde de la viga y NO sueltes {saltar}."},
    {"titulo":"La bandada va atada","texto":["Las aves están unidas por una cuerda: si una se aleja, jala a la otra.","Espera a tu compañero: pasen los dos la flecha."],"meta":{"tipo":"todos","x":2060},"marca":2060,"pista":"Si tu compañero se queda atrás, espéralo: la cuerda te frena."},
    {"titulo":"Anclarse","texto":["Pulsa {abajo} para anclarte al suelo: nada te mueve ni te jala.","Quédate anclado hasta llenar la barra ({abajo} otra vez te suelta)."],"meta":{"tipo":"anclar","s":1},"marca":2120,"pista":"Ponte en el suelo y pulsa {abajo} una sola vez."},
    {"titulo":"Nidos de control","texto":["Los nidos guardan tu avance: si alguien cae o lo atrapan,","la bandada vuelve al último nido. Llega al nido."],"meta":{"tipo":"nido","n":1},"marca":2250,"pista":"El nido está justo debajo de la flecha."},
    {"titulo":"Empujar y trepar","texto":["Camina contra una caja suelta para empujarla: sirve de escalón.","Empuja la caja y sube a lo alto de la pila."],"meta":{"tipo":"caja","d":40},"marca":2500,"pista":"Camina contra la caja sin soltar {der}."},
    {"titulo":"Golpear","texto":["Las cajas agrietadas se rompen a golpes (algunas, más adelante, necesitan dos aves a la vez).","Ponte junto a la caja y pulsa {golpe} hasta romperla."],"meta":{"tipo":"romper"},"marca":2960,"pista":"Mira hacia la caja agrietada y pulsa {golpe} varias veces."},
    {"titulo":"Maíz: la sangre del gallinero","texto":["La barra de arriba es la sangre del gallinero, compartida por todos.","El maíz la recupera. Recoge una mazorca."],"meta":{"tipo":"maiz"},"marca":3130,"pista":"Pasa por encima de la mazorca brillante."},
    {"titulo":"Plumas y huevos dorados","texto":["Las plumas y los huevos dorados son tesoros de cada nivel.","Recoge la pluma dorada."],"meta":{"tipo":"pluma"},"marca":3350,"pista":"La pluma flota: salta para alcanzarla."},
    {"titulo":"Habilidad 1","texto":["Cada ave tiene dos habilidades propias (míralas en su tarjeta, abajo).","Pulsa {hab} para usar la primera."],"meta":{"tipo":"tecla","k":"ab"},"marca":3450,"pista":"Pulsa {hab}: el nombre y la recarga salen en la tarjeta de tu ave."},
    {"titulo":"Habilidad 2","texto":["La segunda habilidad tiene su propia tecla y su propia recarga.","Pulsa {hab2} para usarla. Pruébalas: cada ave es distinta."],"meta":{"tipo":"tecla","k":"ab2"},"marca":3480,"pista":"Pulsa {hab2}. Algunas piden algo cerca (un compañero, una caja o estar en el aire)."},
    {"titulo":"Cambiar de ave","texto":["Puedes manejar a cualquier ave de la bandada.","Pulsa {cambiar} para pasar a otra."],"meta":{"tipo":"cambiar"},"marca":3520,"pista":"Pulsa {cambiar}: el ave que manejas lleva tu color."},
    {"titulo":"¡Cuidado con el perseguidor!","texto":["En cada nivel alguien los persigue: Don Ramiro, Doña Clemencia, Zarpas…","Si los alcanza, la sangre baja. Si llega a 0 %, ¡los atrapan!","Corran, ayúdense y no se separen. Pulsa {saltar} para seguir."],"meta":{"tipo":"ok"},"marca":3650},
    {"titulo":"La salida","texto":["Lleguen a la puerta para escapar.","Después empieza el nivel 1.1: ¡El Gallinero!"],"meta":{"tipo":"salida"},"marca":3900,"pista":"Camina hasta la puerta con tu compañero."}
  ],
  "nivel":{
    "name":"Cómo se juega",
    "plats":[
      {"x":-300,"y":0,"w":4700,"h":500,"t":"ground","art":"piso"},
      {"x":-300,"y":-1400,"w":300,"h":1400,"t":"wall"},
      {"x":4100,"y":-1400,"w":300,"h":1400,"t":"wall"},
      {"x":560,"y":-70,"w":70,"h":70,"t":"crate","art":"caja"},
      {"x":780,"y":-70,"w":70,"h":70,"t":"crate","art":"caja"},
      {"x":850,"y":-70,"w":70,"h":70,"t":"crate","art":"caja_reforzada"},
      {"x":920,"y":-70,"w":70,"h":70,"t":"crate","art":"caja_reforzada"},
      {"x":920,"y":-140,"w":70,"h":70,"t":"crate","art":"caja"},
      {"x":990,"y":-70,"w":70,"h":70,"t":"crate","art":"caja"},
      {"x":990,"y":-140,"w":70,"h":70,"t":"crate","art":"caja_reforzada"},
      {"x":1060,"y":-70,"w":70,"h":70,"t":"crate","art":"caja_reforzada"},
      {"x":1060,"y":-140,"w":70,"h":70,"t":"crate","art":"caja"},
      {"x":1060,"y":-210,"w":70,"h":70,"t":"crate","art":"caja_reforzada"},
      {"x":1130,"y":-70,"w":70,"h":70,"t":"crate","art":"caja"},
      {"x":1130,"y":-140,"w":70,"h":70,"t":"crate","art":"caja_reforzada"},
      {"x":1130,"y":-210,"w":70,"h":70,"t":"crate","art":"caja"},
      {"x":1200,"y":-210,"w":160,"h":24,"t":"wood","art":"viga"},
      {"x":1700,"y":-150,"w":300,"h":24,"t":"wood","art":"viga"},
      {"x":2650,"y":-70,"w":70,"h":70,"t":"crate","art":"caja_reforzada"},
      {"x":2720,"y":-70,"w":70,"h":70,"t":"crate","art":"caja"},
    ],
    "mud":[],
    "boxes":[{"kind":"crate","x":2500,"y":0,"w":56,"h":48,"art":"caja"}],
    "bales":[],
    "ladders":[],
    "gates":[],
    "fragile":[{"x":2930,"y":-64,"w":64,"h":64,"art":"caja_agrietada"}],
    "movers":[],
    "milk":null,
    "corn":[{"x":3130,"y":-30},{"x":3190,"y":-30},{"x":1850,"y":-190}],
    "need":["alto","planeo","ancla"],
    "x0":0,"x1":4100,"top":-700,"lethal":1450,"backdrop":"barn","pan":"x","safeFalls":true,
    "chaser":"ninguno","gap":700,"spawnC":{"x":40,"y":0},"calf":null,"fauna":[],"rain":false,
    "sub":"","tutorial":true,"music":"escenario1","scen":"Tutorial",
    "cps":[{"x":140,"y":0,"w":120},{"x":2250,"y":0,"w":100},{"x":3600,"y":0,"w":100}],
    "goal":{"x":3900,"y":0,"door":true},
    "route":[{"x":140,"y":0},{"x":520,"y":0},{"x":595,"y":-70},{"x":740,"y":0},{"x":820,"y":-70},{"x":960,"y":-140},{"x":1100,"y":-210},{"x":1350,"y":-210},{"x":1720,"y":-150},{"x":1990,"y":-150},{"x":2060,"y":0},{"x":2250,"y":0},{"x":2560,"y":0},{"x":2720,"y":-70},{"x":2900,"y":0},{"x":3150,"y":0},{"x":3600,"y":0},{"x":3900,"y":0}],
    "signs":[
      {"x":3900,"y":-260,"t":["SALIDA"]}
    ],
    "g11":{
      "oscuro":0.25,
      "webs":[[0,-640,80,0]],
      "lamps":[[600,-640,"t",260],[1500,-640,"t",260],[2400,-640,"t",260],[3300,-640,"t",260]],
      "loose":[],"pulls":[],"seesaws":[],"hens":[],"sacks":[],"hooks":[],"wins":[],"covers":[],"perches":[],"pits":[],
      "items":[{"kind":"pluma","x":3350,"y":-40}],
      "deco":[],"amb":[]
    }
  }
};
