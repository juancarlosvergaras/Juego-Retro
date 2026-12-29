(function(root){
  'use strict';
  // «La Velada» (nivel secreto de la misión 2): la otra dimensión no es de píxeles, es de dibujo animado.
  // Reúne el trazo y los personajes para los escenarios, las cinemáticas y el duelo.
  const node=typeof module!=='undefined'&&module.exports,K=node?require('./velada-trazo.js'):root.VeladaTrazo,C=node?require('./velada-cap.js'):root.VeladaCap,D=node?require('./velada-dj.js'):root.VeladaDJ,N=node?require('./velada-vecinos.js'):root.VeladaVecinos;
  const api={...K,...C,...D,...N,REST:C.REST};
  if(node)module.exports=api;else root.VeladaDibujo=api;
})(typeof window!=='undefined'?window:globalThis);
