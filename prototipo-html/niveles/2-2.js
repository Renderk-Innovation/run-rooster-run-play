// Run Rooster Run · subnivel 2.2 «El Granero»
// Datos del escenario (JSON puro). Lo genera y lo sobrescribe el editor de escenarios: index.html#editor
(window.RR_NIVELES=window.RR_NIVELES||{})["2.2"]={
  "name":"El Granero",
  "notas":[
    "Borrador de prueba. Las aves empiezan ENCIMA del granero, sobre la viga de la polea (arriba a la derecha). Ilustración en arte/escenarios/2.2 Granero/assets/ (se dibuja a 1700 de ancho, de x 300 a 2000, apoyada en el suelo y = 0).",
    "Bajada: viga -> cuerda de la polea (péndulo, ← → para mecerse, SALTAR para soltarse) -> alféizar del pajar -> dintel del portón -> escalera hasta el suelo -> puerta de salida a la derecha."
  ],
  "plats":[
    {"x":-300,"y":0,"w":4400,"h":500,"t":"ground"},
    {"x":-300,"y":-1500,"w":300,"h":1500,"t":"wall"},
    {"x":3800,"y":-1500,"w":300,"h":1500,"t":"wall"},
    {"x":1362,"y":-1096,"w":205,"h":16,"t":"wood","art":"none"},
    {"x":1269,"y":-626,"w":204,"h":16,"t":"wood","art":"none"},
    {"x":1198,"y":-445,"w":333,"h":16,"t":"wood","art":"none"}
  ],
  "mud":[],
  "boxes":[],
  "bales":[],
  "ladders":[
    {"x":1500,"y":-445,"w":30,"h":445}
  ],
  "gates":[],
  "fragile":[],
  "movers":[],
  "milk":null,
  "corn":[
    {"x":1300,"y":-680},
    {"x":1400,"y":-500}
  ],
  "need":["planeo","alto"],
  "x0":0,
  "x1":3800,
  "top":-1400,
  "lethal":1450,
  "backdrop":"yard",
  "pan":"x",
  "safeFalls":false,
  "chaser":"granjero",
  "gap":900,
  "spawnC":{"x":1400,"y":-1096},
  "calf":null,
  "fauna":[],
  "rain":false,
  "sub":"2.2",
  "scen":"Escenario 2: El Granero",
  "cps":[
    {"x":1400,"y":-1096,"w":110},
    {"x":1330,"y":-626,"w":70},
    {"x":2150,"y":0,"w":90}
  ],
  "goal":{"x":3500,"y":0,"door":true},
  "route":[
    {"x":1400,"y":-1096},
    {"x":1480,"y":-1096},
    {"x":1500,"y":-700},
    {"x":1330,"y":-626},
    {"x":1300,"y":-445},
    {"x":1515,"y":-445},
    {"x":1515,"y":0},
    {"x":2150,"y":0},
    {"x":3500,"y":0}
  ],
  "signs":[
    {"x":1330,"y":-1200,"t":["¡Arriba del granero!","Salten a la cuerda de la polea y columpiense"]},
    {"x":1700,"y":-110,"t":["Bajaron. Ahora, a la puerta de la derecha"]}
  ],
  "g12":{"soloMec":1,"cuerdas":[{"x":1510,"y":-1050,"len":440}]},
  "g11":{"fondo":[],"oscuro":0,"deco":[["granero22",300,-1173,1700,0,"fondo"]]}
}
