(function(root){
  'use strict';
  // Guion de la misión 03. Historia y radio reutilizan el sistema de la misión 01.
  // Cada página es el subtítulo de un plano (mission-one-scenes.js, conjunto 'three').
  // Hilo: el rey le dijo a Cap que buscara su número (misión 02). Aquí lo encuentra: la
  // tripulación lo llama «el 09», y la caja 09 está vacía porque el Centinela, el lote 08,
  // espera a un piloto que resista la mordida. Las misiones siguientes no dependen de ello:
  // también se llega a ellas por carretera.
  const briefing=[
    {text:'El envío despegó antes del alba. Vega lo siguió por encima de las nubes, hasta donde ningún radar pone nombre.'},
    {text:'No iba a un aeropuerto. Iba a un portaaviones que no toca el agua. El Consorcio guarda arriba lo que no declara abajo.'},
    {text:'En cubierta ya abren las cajas. La 08 viene llena. La 09 tiene etiqueta, asiento y arnés. Pero viene vacía.'},
    {text:'Lo que salió de la 08 ya camina. Lo llaman Centinela. No lleva a nadie dentro: ninguno aguantó.'},
    {text:''}
  ];
  // Tras la salida (mission-endings.js): la caída, la etiqueta y el rumbo al puerto.
  const outro=[
    {text:'Sin el Centinela no quedaba nadie al mando. El Consorcio prefirió perder la nave antes que dejarla abierta.'},
    {text:'Cap se llevó la etiqueta de la caja 09. La foto es de una azotea. La fecha, la noche de la mordida.'},
    {text:'Al dorso, una carta náutica. El próximo envío no vuela: espera bajo el agua, en un submarino frente al puerto.'}
  ];
  const VEGA='VEGA · PILOTO',CAP='CAP DOLLAR',DECK='MEGAFONÍA DE CUBIERTA',SENTRY='CENTINELA AÉREO';
  // Con el jefe delante, lo que se decía por el camino ya no viene a cuento.
  const past=c=>c.mechaActive||c.mechaDead;
  const beats=[
    {id:'start',who:VEGA,text:'Estás en cubierta. Yo me aparto antes de que me derriben. La proa está al este, Cap. No mires abajo.',when:c=>c.landed},
    {id:'militia',who:VEGA,text:'Tripulación armada. Usa los contenedores como cobertura: aquí arriba no hay edificios donde esconderse.',when:c=>c.enemyAlert},
    {id:'nine',who:DECK,text:'Atención, cubierta. El 09 ha subido a bordo por su propio pie. Que no llegue a proa.',when:c=>c.x>900,until:past},
    {id:'nineAsk',who:CAP,text:'¿El 09? Vega, ¿de quién hablan?',when:c=>c.x>900,after:'nine',until:past},
    {id:'nineNo',who:VEGA,text:'No lo sé, Cap. Pero todos se han girado hacia ti.',when:c=>c.x>900,after:'nineAsk',until:past},
    {id:'jets',who:VEGA,text:'¡Soldados con mochila propulsora! Vienen por arriba: apunta en diagonal o sube a las pasarelas.',when:c=>c.jetSeen,urgent:true},
    {id:'hurt',who:VEGA,text:'Te han dado, Cap. Hay botiquines rojos repartidos por la cubierta.',when:c=>c.hp<=35&&c.hp>0},
    {id:'price',who:DECK,text:'Recordatorio: al 09 lo mordió el 06. Entero vale más que ustedes. Apunten a las piernas.',when:c=>c.x>2900,until:past},
    {id:'mid',who:CAP,text:'El 06 era el lobo blanco. Me han puesto número, Vega. Como a las cajas de la cripta.',when:c=>c.x>2900,after:'price',until:past},
    {id:'towers',who:VEGA,text:'Entonces no te persiguen, Cap. Te están esperando.',when:c=>c.x>4300,until:past},
    {id:'bow',who:VEGA,text:'Proa a la vista. Hay algo enorme de pie junto a dos cajas abiertas. No respira. Prepara lo más pesado que tengas.',when:c=>c.x>5900,until:past},
    {id:'mecha',who:SENTRY,text:'LOTE 09 LOCALIZADO. PROPIEDAD DEL CONSORCIO. VUELVA A SU CAJA.',when:c=>c.mechaActive,urgent:true,until:c=>c.mechaDead},
    {id:'mechaTip',who:VEGA,text:'¡Ráfagas, misiles marcados en el suelo y ondas al pisar! ¡Muévete siempre!',when:c=>c.mechaActive,after:'mecha',until:c=>c.mechaDead},
    {id:'half',who:SENTRY,text:'DAÑO ESTRUCTURAL. SOLICITO PILOTO. SOLICITO… PILOTO.',when:c=>c.mechaHalf,until:c=>c.mechaDead},
    {id:'halfCap',who:CAP,text:'Echa humo por las juntas. Un poco más y cae.',when:c=>c.mechaHalf,after:'half',until:c=>c.mechaDead},
    {id:'seat',who:SENTRY,text:'PILOTO COMPATIBLE: LOTE 09. ASIENTO… LIBRE.',when:c=>c.mechaDown},
    {id:'robot',who:CAP,text:'Por eso la caja estaba vacía. No querían un prisionero: querían un piloto. Pues ya lo tiene.',when:c=>c.mechaDown,after:'seat'},
    {id:'exit',who:VEGA,text:'¡La nave pierde altura! Te recojo en la punta de la proa, a tu derecha. Y arranca esa etiqueta: quiero leerla.',when:c=>c.mechaDown&&!c.leaving,after:'robot',until:c=>c.leaving},
    {id:'leave',who:VEGA,text:'¡Te veo, Cap! ¡Corre, que esto se cae!',when:c=>c.leaving,urgent:true}
  ];
  const config={briefing,outro,beats,eyebrow:'MISIÓN 03 · GUERRA EN EL AIRE',scenes:'three',startLabel:'Despegar',ambient:/^(militia|hurt|towers|bow)/,series:/^(towers|bow)/};
  const api={briefing,beats,config,mount:host=>root.ArcadeMissionOneStory?.mount(host,config)};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ArcadeMissionThreeStory=api;
})(typeof window!=='undefined'?window:globalThis);
