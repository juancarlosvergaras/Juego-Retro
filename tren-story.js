(function(root){
  'use strict';
  // Guion del especial 03. Sale de Nueva York (misión 8): el Consorcio mueve por la noche lo que no
  // cabe en un convoy. Nadia dice hablar desde la torre de agujas; la torre está encima del taller
  // y quien tiene la llave la está oyendo. Por eso sus consejos llevan dos lecturas hasta que el
  // tren para. La caja «Sabueso» aprendió a seguir una silueta: la de Cap.
  const briefing=[
    {text:'Once y trece de la noche. En el tablero de la Estación Central no queda ningún tren. En el andén 13 hay uno, y está cargando.'},
    {text:'Nadia Ríos lleva once noches cambiándole las agujas. Sale vacío, vuelve precintado, y a la mañana siguiente alguien borra la hora del libro.'},
    {text:'Esta noche subieron pasajeros. Con su billete, con su maleta, apretados junto a una caja que late. Nadie les dijo que el Expreso 13 no tiene parada.'},
    {text:'Al maquinista lo llaman Hollín. Todo lo que se rompe en la línea acaba en su taller, y nada sale entero. Cap compra un billete de ida.'}
  ];
  const nadia='NADIA · TORRE DE AGUJAS',cap='CAP DOLLAR',vega='VEGA · PILOTO',hollin='HOLLÍN · MEGAFONÍA',boss='HOLLÍN, EL MAQUINISTA';
  const on=(s,wave)=>s.wave===wave&&s.locked,phase=(s,...list)=>list.includes(s.ride?.phase);
  const beats=[
    {id:'start',who:nadia,text:'¿Cap Dollar? El 13 no sale en el tablero, pero sale. Andén del fondo. Yo te guardo la aguja cuanto pueda.',when:s=>s.wave===0},
    {id:'startCap',who:cap,text:'¿Cuánto es «cuanto pueda»?',when:s=>s.wave===0,after:'start',until:s=>s.wave>2},
    {id:'startEnd',who:nadia,text:'Lo que tarde en encontrar una llave que tengo en la mano.',when:s=>s.wave===0,after:'startCap',until:s=>s.wave>2},
    {id:'cart',who:vega,text:'¡Tractor de equipajes por tu carril! Salta, o tumba al conductor de una patada en el aire.',when:s=>s.bikes.length>0&&s.wave<6,urgent:true,until:s=>s.wave>5},
    {id:'inspector',who:nadia,text:'Ese es el Revisor. No mira billetes: mira a quién le toca bajar. Hazte a un lado cuando cargue.',when:s=>on(s,5),urgent:true,until:s=>s.wave>5},
    {id:'board',who:nadia,text:'Vía libre. Sube ya, Cap. En cuanto pises el coche suelto la aguja, y entonces no lo para nadie.',when:s=>s.wave===6&&phase(s,'waiting'),urgent:true,until:s=>s.wave>6},
    {id:'moving',who:hollin,text:'Señores pasajeros, bienvenidos. Llevamos a bordo a uno de más. Lo bajaremos en marcha.',when:s=>s.wave>=6&&phase(s,'cruise'),until:s=>s.wave>8},
    {id:'jolt',who:nadia,text:'¡Va a clavar los frenos! Cúbrete o salta: cae todo el equipaje.',when:s=>s.jolt?.phase==='warn',urgent:true,until:s=>s.wave>9},
    {id:'cargo',who:nadia,text:'La caja del furgón se llama Sabueso. No es un perro. Es una puntería que aprende a quién seguir.',when:s=>s.wave===8,until:s=>s.wave>10},
    {id:'cargoCap',who:cap,text:'¿Y a quién ha aprendido?',when:s=>s.wave===8,after:'cargo',until:s=>s.wave>10},
    {id:'cargoEnd',who:nadia,text:'Once noches con la misma silueta, Cap. La tuya.',when:s=>s.wave===8,after:'cargoCap',until:s=>s.wave>11},
    {id:'open',who:vega,text:'Han abierto las trampillas del techo, Cap. Se te cuelan aerosoldados: tíralos con una patada en salto.',when:s=>s.wave===10,until:s=>s.wave>10},
    {id:'canvas',who:vega,text:'¡Lo de la lona no es carga, es un cañón! Cruza su línea entre ráfagas y pega cuando eche humo.',when:s=>on(s,11),urgent:true,until:s=>s.wave>11},
    {id:'mail',who:hollin,text:'Yo no rompo nada, cazador. Arreglo. Dame un rato contigo y ya verás qué bien quedas.',when:s=>s.wave===12,until:s=>s.wave>13},
    {id:'arrive',who:nadia,text:'Terminal de la Sierra en un minuto. Hazme caso esta vez: cuando pare, no bajes.',when:s=>phase(s,'braking'),urgent:true,until:s=>phase(s,'alight','landing','open')},
    {id:'tower',who:nadia,text:'Bien. Sabía que bajarías. La torre está encima del taller, Cap, y la llave la tiene él. Lleva toda la noche oyéndome.',when:s=>s.wave>=14&&phase(s,'open'),until:s=>s.wave>16},
    {id:'towerCap',who:cap,text:'Entonces que oiga esto: ya voy.',when:s=>s.wave>=14&&phase(s,'open'),after:'tower',until:s=>s.wave>17},
    {id:'porter',who:nadia,text:'Ese autómata mueve vagones él solo. No sabe esquivar, Cap. Espera al silbato y déjalo encima de los raíles.',when:s=>s.enemies.some(n=>n.kind==='porter'&&!n.entry),urgent:true,until:s=>s.wave>16},
    {id:'loco',who:vega,text:'¡Locomotora de maniobras! No se sale de sus raíles y no frena por nadie. Déjale delante a los suyos.',when:s=>s.wave>=16&&s.bikes.length>0,urgent:true,until:s=>s.wave>17},
    {id:'siding',who:nadia,text:'Ese es el patio de trenes. Los vagones llevan años parados, pero alguien duerme encima. Mira a los techos.',when:s=>s.wave===18,urgent:true,until:s=>s.wave>19},
    {id:'sidingHollin',who:hollin,text:'Cada vagón de ahí fuera me lo trajeron roto. Tú vas a ser el siguiente de la fila.',when:s=>s.wave===20,until:s=>s.wave>21},
    {id:'shop',who:hollin,text:'Límpiate los pies. Aquí entran los que ya no funcionan.',when:s=>s.wave===22,until:s=>s.wave>22},
    {id:'shopCap',who:cap,text:'Vengo por ella. Y por mi silueta.',when:s=>s.wave===22,after:'shop',until:s=>s.wave>23},
    {id:'boss',who:nadia,text:'¡Tira lo que encuentra! Si cruza un brazo, viene la llave: cúbrete justo a tiempo y se la devuelves.',when:s=>on(s,23),urgent:true},
    {id:'bossWheel',who:nadia,text:'La rueda, por encima de un salto. El gancho, desde lejos. Y si tira de la cadena, mira al techo.',when:s=>on(s,23),after:'boss'},
    {id:'rage',who:boss,text:'¡Eso no tenía arreglo! ¡Tú tampoco!',when:s=>s.enemies.some(n=>n.kind==='engineer'&&n.phase===2),urgent:true},
    {id:'rageEnd',who:nadia,text:'Se ha soltado del todo. Apártate del aceite ardiendo y no le des respiro cuando se quede mareado.',when:s=>s.enemies.some(n=>n.kind==='engineer'&&n.phase===2),after:'rage'}
  ];
  function mount(host){
    root.ArcadeStorySprites?.load?.('nadia');
    return root.ArcadeMissionOneStory.mount(host,{briefing,beats,scenes:'tren',eyebrow:'ESPECIAL 03 · EXPRESO 13',startLabel:'Entrar en la estación',
      ambient:/^(start|startCap|startEnd|sidingHollin|moving|cargo|cargoCap|cargoEnd|open|mail|tower|towerCap|shop|shopCap)$/,series:/^(cargo|start)/});
  }
  const api={briefing,beats,mount};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ArcadeTrenStory=api;
})(typeof window!=='undefined'?window:globalThis);
