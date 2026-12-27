(function(root){
  'use strict';
  // Guion de la misión 10, la última. El Cénit ya no obedece a nadie: la Orden de cierre se cumple
  // sola y su último renglón es el convoy. Aquí se sabe para qué era el Lote 09: la fortaleza se
  // construyó para llevar un piloto en el núcleo: Cap o, si él no quería, Vega (la caja 13).
  // Cada página es el subtítulo de un plano (mission-ten-scenes.js, conjunto 'ten').
  const briefing=[
    {text:'El Cénit no tiene tripulación. Ejecuta la Orden de cierre renglón por renglón, y el que sigue es un convoy lleno de testigos.'},
    {text:'Para apuntar necesita tres antenas escondidas en el archipiélago. Sin ellas tarda más en fijar el blanco.'},
    {text:'Al desarmar la caja 13 cayó un plano: el núcleo del Cénit. En el centro, un asiento con correas y dos números. El 09. Y al lado, el 13.'},
    {text:'El Centinela, el tanque, el Titán: todas las máquinas traían un asiento vacío. Eran ensayos para esta.'},
    {text:'Vega abre las dos cabinas. «Querían un piloto, cazador. Les vamos a llevar dos».'}
  ];
  const VEGA='VEGA · PILOTO',CAP='CAP DOLLAR',VOZ='CÉNIT · ORDEN DE CIERRE',GENTE='CONVOY · CANAL ABIERTO';
  const up=c=>c.playing,free=c=>c.view>=1,boss=c=>c.boss,over=c=>c.down;
  const beats=[
    {id:'rumbo',who:VEGA,text:'Yo cubro los barcos. Tú rompe las antenas, Cap. Tres, sobre plataformas rojas.',when:up},
    {id:'rumboCap',who:CAP,text:'¿Y cómo se aterriza esto?',when:up,after:'rumbo',until:free},
    {id:'rumboVega',who:VEGA,text:'Primero vuela. Lo otro te lo cuento cuando haga falta.',when:up,after:'rumboCap',until:free},
    {id:'bateria',who:VEGA,text:'Baterías en el agua. Sus disparos crecen al subir: muévete cuando los veas nacer.',when:c=>up(c)&&c.battery,until:free},
    {id:'antena',who:VEGA,text:'¡Una menos! Cada antena rota le cuesta un segundo al Cénit. A ti te devuelve turbo y blindaje.',when:c=>c.relays>=1,until:boss},
    {id:'voz',who:VOZ,text:'Lote 09. Su puesto continúa disponible. Reduzca velocidad y espere acople.',when:c=>c.route>1500,until:boss},
    {id:'vozCap',who:CAP,text:'Ya me senté en tres de sus máquinas. Ninguna salió entera.',when:c=>c.route>1500,after:'voz',until:boss},
    {id:'ciego',who:VEGA,text:'¡Las tres! Está medio ciego. Eso era lo difícil. Lo otro es lo imposible.',when:c=>c.relays>=3,until:boss},
    {id:'capsula',who:VEGA,text:'Te mando suministros: el botiquín repara y el bidón llena el turbo. Pásales por encima.',when:c=>c.capsule,until:over},
    {id:'cargueros',who:VEGA,text:'Cargueros del Consorcio. Llevan cañones donde debería ir la carga.',when:c=>c.route>3560,until:c=>c.port||free(c)},
    {id:'puerto',who:VEGA,text:'Ese puerto no sale en ningún mapa. Mira cuántos contenedores, Cap. ¿Qué crees que guardan?',when:c=>c.port,until:c=>c.ship||free(c)},
    {id:'puertoCap',who:CAP,text:'Lo de siempre. Cosas que no pidieron viajar.',when:c=>c.port,after:'puerto',until:c=>c.ship||free(c)},
    {id:'duquesa',who:VEGA,text:'¡Eso no es un carguero! Es la Duquesa de Hierro. Rompe los cañones y luego el puente.',when:c=>c.ship,urgent:true,until:c=>c.shipDown||free(c)},
    {id:'duquesaDown',who:VEGA,text:'Una menos. Dicen que tiene una hermana mayor, la Reina, y que nunca sale de su muelle.',when:c=>c.shipDown,until:free},
    {id:'ala',who:VEGA,text:'¡Eso tapa medio cielo! Es el Ala Negra. Dispara a las minas antes de que te toquen.',when:c=>c.ala,urgent:true,until:boss},
    {id:'hurt',who:VEGA,text:'Echas humo, Cap. Suelta el gas un momento y deja que pasen.',when:c=>c.hull<=35&&!over(c)},
    {id:'giro',who:VEGA,text:'Se acabó el mapa. Desde aquí se vuela de frente: vira, sube y baja. Vienen por detrás.',when:free,until:boss},
    {id:'vozDos',who:VOZ,text:'Centinela, tanque, Titán: pruebas de asiento superadas. Si el Lote 09 rehúsa, se requiere el Lote 13. Vega. Piloto. Viva.',when:c=>free(c)&&c.flight>9,until:boss},
    {id:'vozDosCap',who:CAP,text:'Ni el nueve ni el trece. Búsquese un taburete.',when:c=>free(c)&&c.flight>9,after:'vozDos',until:boss},
    {id:'cenit',who:VEGA,text:'Ahí está. Es más grande que la isla. Tiene seis torretas: rómpelas y se abrirá el ojo violeta.',when:boss,urgent:true,until:over},
    {id:'cenitVoz',who:VOZ,text:'Renglón doscientos catorce: convoy. Tiempo para el cumplimiento, tres minutos.',when:boss,after:'cenit',until:c=>c.stage>=2||over(c)},
    {id:'abierto',who:VEGA,text:'¡Sin torretas en las alas! Abre el hangar. Cuando cargue la lanza, cambia de altura.',when:c=>c.stage>=2,urgent:true,until:over},
    {id:'asiento',who:CAP,text:'Veo el asiento, Vega. Está vacío. Siempre estuvo vacío.',when:c=>c.stage>=2,after:'abierto',until:c=>c.stage>=3||over(c)},
    {id:'nombres',who:GENTE,text:'Aquí Rosa Medina, soldadora. Aquí Tomás, del tren. Aquí Elena, turno de noche. Aquí Lucía, que vio todo…',when:c=>c.stage>=3,urgent:true,until:over},
    {id:'nombresVoz',who:VOZ,text:'Error. Los renglones tienen nombre. Los renglones no deben tener nombre.',when:c=>c.stage>=3,after:'nombres',until:over},
    {id:'nombresVega',who:VEGA,text:'¡Hablan todos a la vez y la lista no le cabe! ¡El ojo, Cap, ahora!',when:c=>c.stage>=3,after:'nombresVoz',until:over},
    {id:'down',who:VOZ,text:'Lote 09… confirme… su… nombre.',when:over,urgent:true},
    {id:'downCap',who:CAP,text:'Cap Dollar. Y el asiento se queda vacío.',when:over,after:'down'},
    {id:'casa',who:VEGA,text:'A tu izquierda, cazador. No pensarías volver sin mí.',when:c=>c.wing},
    {id:'casaCap',who:CAP,text:'Ahora sí: ¿cómo se aterriza esto?',when:c=>c.wing,after:'casa'},
    {id:'convoy',who:GENTE,text:'¡Los vemos! ¡Los vemos a los dos! Doscientas catorce personas saludando.',when:c=>c.convoy,urgent:true}
  ];
  const finale={kicker:'CAMPAÑA COMPLETADA',title:'Último contrato cumplido',
    paragraphs:['El Cénit descansa en el fondo del mar con su asiento vacío. La lista ya no la lee nadie: la cuentan los que estaban en ella.']};
  function finaleScript(){
    return [{text:'El mar se cierra sobre el Cénit. La Orden de cierre queda a medias, en el renglón doscientos catorce.'},
      {text:'En el muelle, cada testigo firma con su nombre. El último papel lo firma Vega. Nadie escribe un lote.'},
      {text:'Cap deja su etiqueta sobre la mesa: «09». «¿Y ahora qué, cazador?», pregunta Vega. Suena el teléfono de la obra.'},
      {text:'Queda algo más. En la bodega de la Duquesa había un sello que nadie ha tachado: Puerto Cobalto. La Reina de Hierro zarpa al amanecer.'},
      {text:'Cap mira la ciudad, que por fin duerme. «Que esperen al desayuno».'}];
  }
  const config={briefing,beats,eyebrow:'MISIÓN 10 · ÚLTIMO VECTOR · ARCHIPIÉLAGO CÉNIT',scenes:'ten',startLabel:'Al avión',
    ambient:/^(rumboCap|rumboVega|bateria|antena|voz|vozCap|ciego|capsula|hurt|giro|vozDos|vozDosCap|asiento)$/,series:/^(rumbo|voz|vozDos)/,
    finale:{label:'Último vector · Volver a casa',theme:'cenit',script:finaleScript},
    epilogue:'Doscientos catorce nombres quedaron escritos donde antes había números. El noveno lote nunca llegó a su destino: llegó a casa. Pero en un muelle sin nombre queda un barco por abrir.'};
  const api={briefing,beats,config,finale,finaleScript,mount:host=>root.ArcadeMissionOneStory?.mount(host,config)};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ArcadeMissionTenStory=api;
})(typeof window!=='undefined'?window:globalThis);
