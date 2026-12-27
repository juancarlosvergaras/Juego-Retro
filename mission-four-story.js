(function(root){
  'use strict';
  // Guion de la misión 04. Historia y radio reutilizan el sistema de la misión 01.
  // Se llega desde la 02 o la 03: el texto no da por jugada ninguna otra de la bifurcación.
  // Cada página es el subtítulo de un plano (mission-four-scenes.js).
  // El hilo de los lotes viene del final de la 02: 06, un lobo; 07, un rey. Aquí viaja el 10.
  const briefing=[
    {text:'Dos envíos del Consorcio salieron antes del amanecer. Este va por la Autopista 04, con más soldados que equipaje.'},
    {text:'Una sola caja, con un 10 pintado. El lote 06 era un lobo. El 07, un rey. Nadie dice qué hay en esta.'},
    {text:'Vega no puede seguirla: la escolta también vuela. Así que Cap irá por tierra, solo y a toda velocidad.'},
    {text:''}
  ];
  // Tras el incendio del Devorador y la salida en el mini tanque (road-stage.js).
  const outro=[
    {text:'Lote 10: un tanque con el asiento a la medida de un solo hombre. Arrancó al sentir la mano de Cap.'},
    {text:'En la hoja del convoy, del 08 se pasa al 10. Falta un número. Debajo, la próxima entrega: un submarino, en el puerto.'}
  ];
  const VEGA='VEGA · PILOTO',CAP='CAP DOLLAR',BRASA='BRASA · JEFE DEL CONVOY';
  const done=c=>c.bossActive||c.bossDown;
  const beats=[
    {id:'start',who:VEGA,text:'Tienes la autopista para ti. Yo subo antes de que me vean los de las mochilas. ¡Písale, Cap!',when:c=>c.riding},
    {id:'escort',who:VEGA,text:'Escolta del convoy por delante. Disparan hacia atrás: cambia de carril y no les des un blanco fijo.',when:c=>c.vehicles>0},
    {id:'brasa',who:BRASA,text:'Aquí Brasa. Catorce años de carretera y ni una caja perdida. Da media vuelta, motorista.',when:c=>c.distance>1000,until:done},
    {id:'brasaCap',who:CAP,text:'Hoy pierdes la primera.',when:c=>c.distance>1000,after:'brasa',until:done},
    {id:'ramp',who:CAP,text:'Rampa. Con el turbo paso por encima de lo que haya debajo.',when:c=>c.rampNear,until:c=>!c.rampNear},
    {id:'crash',who:VEGA,text:'¡Eso era un bache! Salta los charcos o cambia de carril: cada caída te cuesta vida y tiempo.',when:c=>c.crashed},
    {id:'jets',who:VEGA,text:'Mochilas propulsoras sobre la calzada. Apunta alto, o deja que se cansen.',when:c=>c.jets>0},
    {id:'hurt',who:VEGA,text:'Te están acribillando. Los botiquines van en la calzada: pásales por encima.',when:c=>c.hp<=35&&c.hp>0},
    {id:'gap',who:BRASA,text:'He repasado mi hoja, motorista. Del 08 salta al 10. Falta uno. ¿No sabrás dónde anda?',when:c=>c.distance>3700,until:done},
    {id:'gapAsk',who:VEGA,text:'Cap… ¿por qué te lo pregunta a ti?',when:c=>c.distance>3700,after:'gap',until:done},
    {id:'buitre',who:VEGA,text:'¡Detrás de ti! Un aparato negro, sin matrícula. El de la puerta es el que dispara: túmbalo primero.',when:c=>c.buitre,urgent:true,until:c=>c.artillero||c.buitreDown||done(c)},
    {id:'buitreBrasa',who:BRASA,text:'Buitre, quítame a ese motorista de encima.',when:c=>c.buitre,after:'buitre',until:c=>c.artillero||c.buitreDown||done(c)},
    {id:'artillero',who:CAP,text:'Se ha bajado en marcha. Ahora el piloto me mira a mí.',when:c=>c.artillero,until:c=>c.buitreDown||done(c)},
    {id:'buitreDown',who:VEGA,text:'Uno menos en mi cielo. ¡Sigue, que el camión no espera!',when:c=>c.buitreDown&&!c.buitre,until:done},
    {id:'mid',who:CAP,text:'Media autopista. Cada vez hay más escolta… voy por buen camino.',when:c=>c.distance>5000},
    {id:'cargo',who:VEGA,text:'Tengo una lectura rara. Cada vez que te acercas al camión, algo se enciende dentro de la caja.',when:c=>c.distance>6600,until:done},
    {id:'near',who:VEGA,text:'Veo la cola del convoy. Lo que la cierra no es un camión cualquiera: prepara lo más pesado que tengas.',when:c=>c.distance>8700},
    {id:'boss',who:BRASA,text:'Nadie abre mi carga en mi carretera. ¡Devorador, a comer!',when:c=>c.bossActive,urgent:true,until:c=>c.bossDown},
    {id:'bossTip',who:VEGA,text:'¡Tres torretas! Cuando avise la embestida, cambia de carril o salta.',when:c=>c.bossActive,after:'boss',until:c=>c.bossStage>=1||c.bossDown},
    {id:'turret',who:CAP,text:'Una torreta menos. Se le ven las tripas al horno.',when:c=>c.bossStage>=1,until:c=>c.bossStage>=2||c.bossDown},
    {id:'last',who:BRASA,text:'¡Es un hombre en una moto! ¡Pásenle por encima!',when:c=>c.bossStage>=2,urgent:true,until:c=>c.bossDown},
    {id:'lastTip',who:VEGA,text:'¡Solo le queda una! Ahora embestirá más: no te quedes en su carril.',when:c=>c.bossStage>=2,after:'last',until:c=>c.bossDown},
    {id:'burn',who:BRASA,text:'Llévatela… Esa caja iba a tu nombre.',when:c=>c.bossDown,urgent:true},
    {id:'tank',who:CAP,text:'Se enciende solo. Y el asiento… tiene mis medidas.',when:c=>c.boarding,after:'burn'},
    {id:'sea',who:VEGA,text:'Sal de ahí, Cap. Rumbo al puerto.',when:c=>c.reward,after:'tank'}
  ];
  const config={briefing,outro,beats,eyebrow:'MISIÓN 04 · FURIA EN LA CARRETERA',scenes:'four',startLabel:'Arrancar',ambient:/^(escort|ramp|crash|jets|hurt|mid|near)$/,series:/^(mid|near)$/,
    epilogue:'El Devorador ha caído y el lote 10 obedece a Cap. Un submarino espera en el puerto la próxima entrega. La matrícula de la escolta también te abre una persecución por la costa.'};
  const api={briefing,beats,config,mount:host=>root.ArcadeMissionOneStory?.mount(host,config)};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ArcadeMissionFourStory=api;
})(typeof window!=='undefined'?window:globalThis);
