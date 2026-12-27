(function(root){
  'use strict';
  // Guion de la misión 05. Informe y radio reutilizan el sistema de la misión 01.
  // Tras completar la ruta aérea o la de carretera, ambas pistas convergen en el submarino.
  // Cada página es el subtítulo de un plano (mission-late-scenes.js, conjunto 'five').
  // El hilo de los lotes: 09 es el propio Cap y el 11 viaja en este submarino, medido para él.
  const briefing=[
    {text:'En el fondo de la fosa del puerto espera un submarino que no figura en ningún registro. Es del Consorcio.'},
    {text:'Todo lo que el Consorcio compra pasa antes por esa bodega. Esta noche lleva una sola caja, con un 11 pintado.'},
    {text:'Lo manda el Capitán del Abismo. Anota cada venta a mano, en un libro que nadie de la superficie ha visto.'},
    {text:''}
  ];
  // Tras la salida a nado de la cámara inundada (sea-stage.js): qué dice el libro y adónde lleva.
  const outro=[
    {text:'El libro del Capitán tiene una línea por lote: nombre, precio, comprador. En la del 09 no hay nada de eso. Solo un peso: 82 kilos.'},
    {text:'La dosis del lote 11 está medida para 82 kilos. Los que pesa Cap. Nadie perdió esas cajas: alguien se las fue dejando en el camino.'},
    {text:'Las órdenes de entrega salen por una antena, en la azotea de un centro comercial. Y la antena solo repite lo que le dicta una nave en órbita.'}
  ];
  const VEGA='VEGA · PILOTO',CAP='CAP DOLLAR',CAPITAN='CAPITÁN DEL ABISMO';
  const inside=c=>c.inside||c.airlock,over=c=>c.bossDown;
  const beats=[
    {id:'start',who:VEGA,text:'Cap… aquí Vega. Bajo el agua te voy a oír… a pedazos. Sigue la fosa hacia el este… y hacia abajo.',when:c=>c.diving},
    {id:'hull',who:VEGA,text:'Ese blindaje tuyo… ahí abajo es un submarino. Úsalo.',when:c=>c.diving&&c.submersible,until:inside},
    {id:'mines',who:VEGA,text:'Minas… por todas partes. No las toques, Cap: dispárales… de lejos.',when:c=>c.mines,until:inside},
    {id:'warn',who:CAPITAN,text:'Aquí el dueño de esta fosa. Quien baja sin permiso se queda. Da media vuelta, buzo.',when:c=>c.x>1700,until:inside},
    {id:'warnCap',who:CAP,text:'Vengo por un paquete. El once.',when:c=>c.x>1700,after:'warn',until:inside},
    {id:'shark',who:CAP,text:'Algo grande me está rondando. Y no lleva uniforme.',when:c=>c.shark,until:inside},
    {id:'squid',who:CAP,text:'Calamares. Avanzan a golpes: cuando se encogen, paso.',when:c=>c.squid,until:inside},
    {id:'hurt',who:VEGA,text:'Tus constantes… bajan. Busca un botiquín entre los restos.',when:c=>c.hp<=35&&c.hp>0},
    {id:'sonar',who:VEGA,text:'Sonar activado… ahí sí te tengo. Si caes, vuelves a ese punto.',when:c=>c.checkpoint>=0&&!c.inside,until:inside},
    {id:'reef',who:CAP,text:'El arrecife se cierra. Tres bocas, y las tres bajan.',when:c=>c.x>4900&&!c.inside,until:c=>c.x>6900||inside(c)},
    {id:'ledger',who:CAPITAN,text:'Llevo la cuenta de todo lo que el Consorcio compra. A ti también te tengo apuntado… nueve.',when:c=>c.x>7000,until:inside},
    {id:'ledgerAsk',who:VEGA,text:'Cap… ¿te acaba de llamar… por un número?',when:c=>c.x>7000,after:'ledger',until:inside},
    {id:'trench',who:VEGA,text:'Ya casi… no te oigo. La esclusa está al fondo… a tu derecha.',when:c=>c.x>8900&&!c.inside,until:inside},
    {id:'wreck',who:VEGA,text:'Un carguero… partido en dos. Llevaba la bandera del Consorcio. Ellos tampoco cuidan lo suyo.',when:c=>c.x>11200&&!c.inside,until:inside},
    {id:'vents',who:CAP,text:'El fondo hierve. Si una grieta burbujea, no paso por encima.',when:c=>c.x>13850&&!c.inside,until:c=>c.x>16200||inside(c)},
    {id:'station',who:VEGA,text:'Hay luces… es una estación entera. No te quedes en los focos, Cap.',when:c=>c.x>16250&&!c.inside,until:inside},
    {id:'stationCaptain',who:CAPITAN,text:'Hacía años que no encendía los focos por nadie. Qué honor, nueve.',when:c=>c.x>16250&&!c.inside,after:'station',until:inside},
    {id:'airlock',who:CAP,text:'Esclusa abierta. Entro.',when:c=>c.airlock&&!c.inside,urgent:true,until:c=>c.inside},
    {id:'chamber',who:CAPITAN,text:'Por fin, el nueve. Tu asiento sigue vacío, ¿sabes? Y no me gusta entregar tarde.',when:c=>c.chamber,urgent:true,until:c=>c.bossHalf||over(c)},
    {id:'boss',who:VEGA,text:'¡…el Capitán del Abismo! Salta la ametralladora… y sal de las marcas rojas.',when:c=>c.bossActive,after:'chamber',until:c=>c.bossHalf||over(c)},
    {id:'half',who:CAPITAN,text:'¡El casco! ¿Sabes cuánta agua tenemos encima, nueve?',when:c=>c.bossHalf,urgent:true,until:over},
    {id:'halfCap',who:CAP,text:'La misma los dos. Y yo vengo con botella.',when:c=>c.bossHalf,after:'half',until:c=>c.bossLow||over(c)},
    {id:'low',who:CAPITAN,text:'¡La once no se toca! ¡Esa dosis está medida al gramo!',when:c=>c.bossLow,urgent:true,until:over},
    {id:'down',who:CAPITAN,text:'Ochenta y dos kilos… ni uno más. Pésate, nueve.',when:c=>c.bossDown,urgent:true},
    {id:'next',who:VEGA,text:'¡Cap, el casco se parte! Llévate su libro… ¡y sal nadando!',when:c=>c.reward,after:'down'}
  ];
  const config={briefing,outro,beats,eyebrow:'MISIÓN 05 · BAJO EL ABISMO',scenes:'five',startLabel:'Sumergirse',ambient:/^(hull|mines|shark|squid|hurt|sonar|reef|trench|wreck|vents)$/,series:/^(reef|trench|wreck|vents)$/,
    epilogue:'El Capitán ha caído y el lote 11 corre por las venas de Cap: ahora también es Luchador. Su libro señala los dos extremos de la transmisión. Puedes tomar la antena del centro comercial o abordar la nave en órbita.'};
  const api={briefing,beats,config,mount:host=>root.ArcadeMissionOneStory?.mount(host,config)};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ArcadeMissionFiveStory=api;
})(typeof window!=='undefined'?window:globalThis);
