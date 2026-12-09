// Run Rooster Run · subnivel 1.1 «El Gallinero»
// Datos del escenario (JSON puro). Lo genera y lo sobrescribe el editor de escenarios: index.html#editor
(window.RR_NIVELES=window.RR_NIVELES||{})["1.1"]={
  "name":"El Gallinero",
  "notas":[
    "Fiel al plano «SUB-NIVEL 1.1 · EL GALLINERO · VERSIÓN AMPLIADA» (zonas A–E). 1 px del plano ≈ 1,4 unidades; suelo en y = 0.",
    "A · Jaula: la malla queda detrás; colisión solo en el techo y la pared izquierda. La puerta (gates[0]) se abre al romper el pestillo eléctrico (fragile art 'latch'): habilidad o 2 golpes a la vez.",
    "B · Ponederos, tablón flojo (g11.loose), polea de tracción (g11.pull), repisa y escalera a la viga alta (Fara duerme encima).",
    "C · Perchas colgantes, elevador sobre el hueco del pajar (movers), saco péndulo (g11.sack).",
    "D · Comedero, cajas, barril empujable, ventana con la linterna (g11.lamp), contrapeso con palanca (g11.cw, g11.lever), bebedero y charco.",
    "E · Viga de Zarpas (g11.cat), paca móvil (2 aves o Rocko), pila de heno con el nido 5 (g11.nest5), paca del gancho, rastrillo y trampilla.",
    "Coordenadas: plataformas y rectángulos x,y = esquina superior izquierda; cajas empujables (boxes) x = centro, y = base; nidos (cps) x = centro, y = suelo; amb = [clave, x centro, y base, ancho]; deco = [clave, x, y, ancho]."
  ],
  "plats":[
    {"x":-300,"y":0,"w":1850,"h":500,"t":"ground","art":"piso"},
    {"x":2000,"y":0,"w":1900,"h":500,"t":"ground","art":"piso"},
    {"x":-300,"y":-1400,"w":300,"h":1400,"t":"wall"},
    {"x":3600,"y":-1400,"w":300,"h":1400,"t":"wall"},
    {"x":48,"y":-293,"w":410,"h":14,"t":"crate","art":"none"},
    {"x":48,"y":-293,"w":15,"h":293,"t":"wall","art":"none"},
    {"x":300,"y":-70,"w":70,"h":70,"t":"crate","art":"caja"},
    {"x":503,"y":-70,"w":70,"h":70,"t":"crate","art":"caja"},
    {"x":573,"y":-70,"w":70,"h":70,"t":"crate","art":"caja"},
    {"x":573,"y":-140,"w":70,"h":70,"t":"crate","art":"caja_reforzada"},
    {"x":699,"y":-77,"w":363,"h":77,"t":"wood","art":"ponederos4"},
    {"x":790,"y":-161,"w":272,"h":84,"t":"wood","art":"ponederos3"},
    {"x":881,"y":-245,"w":181,"h":84,"t":"wood","art":"ponederos2"},
    {"x":1202,"y":-347,"w":259,"h":16,"t":"wood","art":"repisa"},
    {"x":1349,"y":-620,"w":841,"h":24,"t":"beam","art":"viga"},
    {"x":1461,"y":-476,"w":147,"h":12,"t":"wood","art":"percha"},
    {"x":2260,"y":-478,"w":119,"h":12,"t":"wood","art":"percha"},
    {"x":1999,"y":-230,"w":62,"h":230,"t":"hay","art":"paca_col"},
    {"x":2195,"y":-49,"w":168,"h":49,"t":"crate","art":"comedero"},
    {"x":2391,"y":-70,"w":70,"h":70,"t":"crate","art":"caja"},
    {"x":2391,"y":-140,"w":70,"h":70,"t":"crate","art":"caja"},
    {"x":2622.5,"y":-100,"w":77,"h":105,"t":"crate","art":"bebedero"},
    {"x":2992,"y":-426,"w":528,"h":22,"t":"beam","art":"viga"},
    {"x":3125,"y":-126,"w":133,"h":126,"t":"hay","art":"paca_col"},
    {"x":2061,"y":-112,"w":62,"h":112,"t":"hay","art":"paca_col"},
    {"x":1462,"y":-112,"w":62,"h":112,"t":"hay","art":"paca_col"}
  ],
  "mud":[],
  "boxes":[
    {"kind":"crate","x":2496,"y":0,"w":56,"h":63,"art":"barril"},
    {"kind":"crate","x":3076,"y":0,"w":70,"h":56,"art":"paca_movil","heavy":1}
  ],
  "bales":[],
  "ladders":[
    {"x":1299,"y":-620,"w":40,"h":273}
  ],
  "gates":[
    {"x":432,"y":-279,"w":18,"h":279,"levers":[]}
  ],
  "fragile":[
    {"x":416,"y":-180,"w":36,"h":140,"sync":2,"art":"latch"},
    {"x":643,"y":-60,"w":57,"h":60,"sync":2,"art":"caja_fragil"}
  ],
  "movers":[
    {"x":1643,"y":-482,"w":119,"h":18,"ax":0,"ay":388,"period":8.6,"art":"plataforma_polea"}
  ],
  "milk":null,
  "corn":[
    {"x":608,"y":-180},
    {"x":1195,"y":-395},
    {"x":2426,"y":-190},
    {"x":3155,"y":-475}
  ],
  "need":["abrir","alto","rescate"],
  "x0":0,
  "x1":3600,
  "top":-900,
  "backdrop":"barn",
  "pan":"x",
  "safeFalls":false,
  "chaser":"esposa",
  "spawnC":{"x":60,"y":0},
  "calf":null,
  "fauna":[
    {"kind":"fara","x":1560,"y":-691,"sleep":true,"top":true}
  ],
  "rain":false,
  "sub":"1.1",
  "music":"1.1",
  "scen":"Escenario 1: El Granero Rústico",
  "wet":[
    {"x":2540,"x1":2638}
  ],
  "cps":[
    {"x":118,"y":0,"w":90},
    {"x":2092,"y":-112,"w":80}
  ],
  "goal":{"x":3535,"y":0,"door":true},
  "route":[
    {"x":118,"y":0},
    {"x":335,"y":-70},
    {"x":395,"y":0},
    {"x":480,"y":0},
    {"x":538,"y":-70},
    {"x":608,"y":-140},
    {"x":671,"y":-60},
    {"x":750,"y":-77},
    {"x":840,"y":-161},
    {"x":930,"y":-245},
    {"x":1066,"y":-252},
    {"x":1145,"y":-238},
    {"x":1145,"y":-454},
    {"x":1300,"y":-457},
    {"x":1415,"y":-457},
    {"x":1535,"y":-566},
    {"x":1702,"y":-482},
    {"x":1702,"y":-300},
    {"x":1940,"y":-538},
    {"x":2030,"y":-230},
    {"x":2097,"y":0},
    {"x":2280,"y":-49},
    {"x":2426,"y":-140},
    {"x":2496,"y":-63},
    {"x":2615,"y":-14},
    {"x":2733,"y":-110},
    {"x":2813,"y":-105},
    {"x":2915,"y":0},
    {"x":3076,"y":-56},
    {"x":3200,"y":-126},
    {"x":3290,"y":0},
    {"x":3535,"y":0}
  ],
  "g11":{"cage":{"x":60,"y":-279,"w":377,"h":279},"win":{"x":2461,"y":-608,"w":112,"h":126},"pit":{"x":1550,"w":450},"loose":[{"x":1062,"y":-245,"w":58,"h":14}],"pull":{"x":1090,"w":104,"y0":-140,"y1":-356,"top":-574,"bar":[1054,1230,-602]},"cw":{"top":-640,"bar":[2700,2890,-527],"A":{"x":2710,"w":70,"y0":-18,"y1":-507},"B":{"x":2780,"w":84,"y0":-290,"y1":-201}},"lever":{"x":2730,"y":-540},"sack":{"px":1831,"py":-591,"len":300,"amp":0.55,"period":3.2},"lamp":{"x":2517,"y":-524,"len":640,"half":0.15,"sweep":0.436,"period":6},"covers":[{"x":2195,"y":-49,"w":168,"h":49},{"x":2391,"y":-140,"w":70,"h":140}],"hook":{"x":3300,"w":76,"h":60,"y0":-280,"y1":-74,"top":-392},"cat":{"x0":3030,"x1":3500,"y":-426,"cy":-426},"rake":{"x":1380,"w":50},"perches":[{"x":1461,"y":-486,"w":147,"top":-591},{"x":2260,"y":-480,"w":119,"top":-900}],"items":[{"kind":"huevo","x":671,"y":-40},{"kind":"pluma","x":1816,"y":-712},{"kind":"pluma","x":2062,"y":-712},{"kind":"pluma","x":2846,"y":-592}],"lamps":[[366,-900,"t"],[1102,-1010,"t"],[2422,-1010,"t"],[3282,-1010,"t"],[690,-420,"p"],[2140,-300,"p"],[2960,-300,"p"]],"amb":[["gallina_pico",170,0,46],["pollito_a",215,0,24],["pollito_a",262,0,22]],"deco":[["balde",3150,-146,30],["monticulo",1524,90,220],["monticulo",1744,90,306],["monticulo",1512,126,238],["monticulo",1630,74,256],["monticulo",1750,180,256],["monticulo",1750,234,256],["monticulo",1750,284,256],["monticulo",1520,178,238],["monticulo",1520,228,238],["monticulo",1530,288,238],["charco",2540,-21,98,1,"",1,1],["nido",902,-200,48]],"nest5":{"x":3125,"w":133,"y":-126},"fondo":[{"img":"pared","y":-1080,"h":1120,"par":0.6},{"img":"estructura","y":-1010,"h":500,"par":0.3}],"oscuro":0.4,"webs":[[0,-900,90,0],[1240,-760,70,1],[3510,-900,90,1]],"elevTop":-634},
  "signs":[
    {"x":250,"y":-400,"t":["¡Escapen de la jaula!","Sparky hackea el pestillo eléctrico (o ganzúa, granada…)","Sin habilidad: súbanse a la caja y golpeen la caja eléctrica a la vez"]},
    {"x":862,"y":-489,"t":["Ponederos: el tablón flojo tiembla y cae","Polea: los de encima se anclan (S) y jalan (W) para subir"]},
    {"x":1330,"y":-820,"t":["Viga alta: 3 plumas doradas","No despierten a Fara…"]},
    {"x":1445,"y":-179,"t":["¡Cuidado con el saco!","Si caen al pajar vuelven al nido"]},
    {"x":2290,"y":-330,"t":["La linterna de Don Ramiro se apaga un momento en cada barrido:","crucen entonces o escóndanse tras el comedero, las cajas o el barril"]},
    {"x":2660,"y":-760,"t":["Contrapeso: el grupo en B sube a Nugget en A","Palanca arriba = contraventana cerrada 8 s"]},
    {"x":3200,"y":-560,"t":["Zarpas salta sobre el ave más alta","La paca móvil pide 2 aves (o Rocko)"]},
    {"x":3379,"y":-177,"t":["Lleguen a la pila de heno: se abre la trampilla","¡y Doña Clemencia acelera!"]}
  ]
};
