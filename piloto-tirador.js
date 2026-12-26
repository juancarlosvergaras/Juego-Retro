(function(root){
 'use strict';
 // Lo escribe assets/sprites/build-piloto-tirador.py: no editar a mano.
 // Medidas en píxeles del dibujo de origen; `scale` las pasa a unidades del nivel.
 const parts={
  soldier:{"center":192,"floor":335,"scale":0.28889,"base":{"rect":[0,411,361,191],"at":[12,144]},"torso":{"rect":[2882,604,159,143],"at":[78,35],"axis":145},"arm":{"rect":[2644,796,120,38],"at":[162,105],"pivot":[168,124],"hand":[268,113]}},
  zombie:{"center":209,"floor":362,"scale":0.27154,"base":{"rect":[0,0,390,215],"at":[27,148]},"torso":{"rect":[0,796,167,142],"at":[97,38],"axis":147},"arm":{"rect":[2114,796,166,65],"at":[190,68],"pivot":[194,115],"hand":[343,100]}},
  robot:{"center":221.5,"floor":431,"scale":0.26804,"base":{"rect":[392,0,390,208],"at":[33,224]},"torso":{"rect":[169,796,107,130],"at":[124,116],"axis":178},"arm":{"rect":[2282,796,147,52],"at":[167,174],"pivot":[181,190],"hand":[303,206]},"far":{"rect":[2510,796,132,44],"at":[198,154],"pivot":[202,183],"hand":[318,170]}},
  hero:{"center":96,"floor":104,"scale":1,"base":{"rect":[1913,796,104,76],"at":[44,28]},"torso":{"rect":[2910,796,23,22],"at":[79,16],"axis":89,"pivot":[89,36],"eyes":[94,30]}},
  tank:{"center":128,"floor":168,"scale":0.5,"base":{"rect":[0,217,256,192],"at":[0,0],"frames":12},"torso":{"rect":[2019,796,93,73],"at":[69,28],"axis":116},"arm":{"rect":[2766,796,87,34],"at":[145,65],"pivot":[149,82],"hand":[233,82]},"blast":{"rect":[1816,796,95,123],"at":[0,1],"pivot":[4,87]}},
  leap:{"center":120.0,"floor":190,"scale":0.5,"base":{"rect":[0,604,240,190],"at":[0,0],"frames":12,"roots":[[141.6,114.5],[141.9,97.1],[142.9,80.9],[139.4,81.1],[146.3,71.9],[140.3,101.1],[141.6,101.8],[145.4,91.7],[154.3,106.6],[153.6,111.2],[149.2,107.7],[149.5,106.5]]}},
  sub:{"center":96,"floor":64,"scale":0.61458,"base":{"rect":[278,796,192,128],"at":[0,0],"frames":8},"torso":{"rect":[2431,796,77,48],"at":[58,6]},"arm":{"rect":[2855,796,53,24],"at":[121,31],"pivot":[124,43],"hand":[173,43]}}
 };
 if(typeof module!=='undefined'&&module.exports)module.exports=parts;else root.ArcadePilotParts=parts;
})(typeof window!=='undefined'?window:globalThis);
