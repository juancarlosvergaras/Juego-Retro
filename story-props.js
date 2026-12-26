(function(root){
  'use strict';
  // Utilería de las escenas de historia (assets/sprites/build-utileria-historia.py escribe este archivo).
  // Cada pieza es [x, y, ancho, alto, cuadros]; un píxel de la hoja son dos unidades del escenario.
  const files={props:'assets/sprites/utileria-historia.webp',desk:'assets/sprites/mesa-historia.webp',planet:'assets/sprites/planeta-orbita.webp'};
  const rects={
    acta:[516,0,226,200,1],
    bascula:[0,892,104,78,1],
    bastidor:[250,892,720,72,1],
    carta:[704,486,132,172,1],
    cartel:[836,486,286,170,1],
    chapa09:[384,970,72,46,1],
    consola:[30,0,300,226,1],
    cuaderno:[352,486,352,194,1],
    dintel:[456,970,720,34,1],
    etiqueta13:[816,788,146,82,2],
    ficha:[552,788,76,100,1],
    hoja:[330,0,186,202,1],
    libro:[0,486,352,194,1],
    luna:[970,892,60,60,1],
    mesa:[628,788,188,84,1],
    neon:[0,788,92,104,6],
    palanca:[0,680,96,108,12],
    plano:[900,290,250,194,1],
    tarjeta:[104,892,146,74,1],
    telefono:[0,970,64,56,6],
    ventana:[0,0,30,290,1],
    vitrina:[0,290,150,196,6]
  };
  const planet=[760,220,750,30];
  const api={files,rects,planet};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ArcadeStoryProps=api;
})(typeof window!=='undefined'?window:globalThis);
