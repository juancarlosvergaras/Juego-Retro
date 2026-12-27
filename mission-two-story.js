(function(root){
  'use strict';
  // Guion de la misión 02. La historia y la radio usan el mismo sistema que la
  // misión 01 (mission-one-story.js); aquí solo vive el texto y sus disparadores.
  // Cada página es el subtítulo de un plano (mission-one-scenes.js, conjunto 'two').
  // Hilo de la misión: desde la mordida, Cap oye una voz que Vega no oye. Lo guía hasta
  // el mausoleo, y al final resulta que al rey lo despertaron igual que a él: numerado.
  const briefing=[
    {text:'El Capataz solo cuidaba una puerta. Quien le pagaba está al otro lado de la ciudad, donde nadie le contó a la guerra que había terminado.'},
    {text:'Vega no puede aterrizar bajo la artillería. Cap no discute. Desde la mordida duerme poco, y alguien lo llama desde abajo.'},
    {text:'La voz sale del cementerio de los caídos. Y Cap no es el único que la oye. Esta noche se han levantado todos.'},
    {text:'Bajo las tumbas hay un rey de piedra. Nadie recuerda su reino. Pero alguien se acordó de despertarlo.'},
    {text:''}
  ];
  // Tras la salida del mausoleo (mission-two-outro.js): lo que había en la cripta.
  const outro=[
    {text:'El rey se quedó quieto por segunda vez. Junto a él había unas cajas nuevas, demasiado nuevas para una tumba.'},
    {text:'Lote 07: un rey. Una línea más arriba, lote 06: un lobo blanco. El comprador es el Consorcio, dueño de la ciudad.'},
    {text:'Dos envíos salieron antes del amanecer: uno por aire, otro por carretera. La voz se ha callado. La mordida, no.'}
  ];
  const VEGA='VEGA · PILOTO',CAP='CAP DOLLAR',VOICE='VOZ BAJO LA TIERRA',HERALD='HERALDO ELÉCTRICO',KING='EL REY DE PIEDRA',ROTTEN='EL REY PUTREFACTO';
  const beats=[
    {id:'start',who:VEGA,text:'Buen aterrizaje, Cap. Más cerca no puedo: la artillería barre el cielo. Sigue la avenida al este. Yo no suelto el canal.',when:c=>c.landed},
    {id:'militia',who:VEGA,text:'Queda milicia entre las ruinas. Vigila las fachadas: disparan desde los pisos altos.',when:c=>c.enemyAlert&&c.x<8100},
    {id:'voice',who:VOICE,text:'Mordido… Te oigo el pulso desde aquí abajo. Camina. Los demás ya han llegado.',when:c=>c.x>1500&&!c.inside},
    {id:'voiceAsk',who:CAP,text:'Vega, ¿has dicho algo?',when:c=>c.x>1500&&!c.inside,after:'voice'},
    {id:'voiceNo',who:VEGA,text:'No he abierto el canal, Cap. ¿A quién estás oyendo?',when:c=>c.x>1500&&!c.inside,after:'voiceAsk'},
    {id:'hurt',who:VEGA,text:'Estás perdiendo sangre. Busca un botiquín rojo entre los escombros.',when:c=>c.hp<=35&&c.hp>0},
    {id:'tank',who:VEGA,text:'¡Tanque de asedio cortando la avenida! Los explosivos le hacen daño de verdad; no te quedes delante del cañón.',when:c=>c.tankNear,urgent:true,until:c=>c.tankDown},
    {id:'tankDown',who:CAP,text:'Tanque fuera. Llevaba munición para un mes. No esperaban a un hombre: esperaban a un ejército.',when:c=>c.tankDown},
    {id:'giants',who:CAP,text:'Máquinas de guerra del tamaño de un edificio, apagadas en mitad de la calle. Mejor que sigan dormidas.',when:c=>c.x>4600&&!c.inside},
    {id:'avenue',who:VEGA,text:'Empieza a llover y pierdo tu señal. Lo que haya a partir de aquí no sale en ningún mapa.',when:c=>c.x>8150&&!c.inside},
    {id:'airship',who:VEGA,text:'Hay un dirigible de la milicia anclado sobre la avenida. Si consigues subir, quizá lleve algo que merezca la pena.',when:c=>c.x>8700&&!c.inside&&!c.mk2},
    {id:'mk2',who:VEGA,text:'¿Un jetpack de doble empuje? Con eso vuelas al doble de velocidad. Buen botín, Cap.',when:c=>c.mk2Now},
    {id:'cemetery',who:VOICE,text:'Te guardé un sitio. Lee bien las lápidas, cazador: hay una que todavía no tiene nombre.',when:c=>c.x>9750&&!c.inside,urgent:true},
    {id:'zombies',who:VEGA,text:'¡Están saliendo del suelo! Unos escupen de lejos y otros se te echan encima: no dejes que te rodeen.',when:c=>c.zombieAwake,urgent:true},
    {id:'storm',who:VEGA,text:'¡Cuidado con los rayos! Avisan en el suelo antes de caer… y a los muertos también los fríen.',when:c=>c.strikes>0},
    {id:'pit',who:CAP,text:'Las rejas se han cerrado. Esto es una trampa: una fosa común que se vacía sola.',when:c=>c.pit==='fight',urgent:true,until:c=>c.pit!=='fight'},
    {id:'pitDone',who:VOICE,text:'Bien. Los que caen vuelven a formar. Tú también lo harás.',when:c=>c.pit==='done',after:'pit'},
    {id:'barricade',who:VEGA,text:'Última barricada de la milicia. Ellos tampoco pudieron pasar del cementerio.',when:c=>c.x>12700&&!c.inside},
    {id:'herald',who:HERALD,text:'El rey no recibe a los vivos. Inclina la cabeza, mordido, o te la inclino yo.',when:c=>c.heraldNear,until:c=>c.heraldDown},
    {id:'heraldTip',who:VEGA,text:'Lectura eléctrica disparada. Salta sus descargas y castígalo mientras recarga.',when:c=>c.heraldNear,after:'herald',until:c=>c.heraldDown},
    {id:'suit',who:CAP,text:'Su poder se me pega a la piel… otra forma más. La puerta del mausoleo se abre.',when:c=>c.heraldDown},
    {id:'inside',who:VEGA,text:'Los muertos custodian el pedestal. Despeja la sala y acércate al rey para despertarlo.',when:c=>c.inside,until:c=>c.kingActive||c.kingDown},
    {id:'king',who:KING,text:'Arrodíllate, cazador. Tu lobo ya lo está haciendo.',when:c=>c.kingActive,until:c=>c.kingStage===2||c.kingDown},
    {id:'kingTip',who:VEGA,text:'¡Cap, esa estatua se mueve! Dale hasta que la piedra se agriete. ¡Y no escuches lo que te diga!',when:c=>c.kingActive,after:'king',until:c=>c.kingStage===2||c.kingDown},
    {id:'rot',who:ROTTEN,text:'La piedra no era mi corona, mordido. Era mi jaula. Y acabas de abrirla.',when:c=>c.kingStage===2,until:c=>c.kingDown},
    {id:'rotTip',who:VEGA,text:'¡La coraza ha caído y lo de dentro sigue vivo! ¡No pares, Cap!',when:c=>c.kingStage===2,after:'rot',until:c=>c.kingDown},
    {id:'last',who:ROTTEN,text:'Me despertaron… me pusieron un número… Mira bien las cajas. Busca el tuyo.',when:c=>c.kingDown},
    {id:'done',who:VEGA,text:'Ha caído, Cap. Te recojo en la puerta. ¿Qué cajas? Trae los albaranes: veo dos rutas, una de aire y otra de carretera.',when:c=>c.kingDown,after:'last'}
  ];
  const config={briefing,outro,beats,eyebrow:'MISIÓN 02 · EL UMBRAL DEL REY',scenes:'two',startLabel:'Saltar sobre la ciudad',ambient:/^(militia|hurt|giants|avenue|airship|barricade|storm)/,series:/^(giants|avenue|barricade)/};
  const api={briefing,beats,config,mount:host=>root.ArcadeMissionOneStory?.mount(host,config)};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ArcadeMissionTwoStory=api;
})(typeof window!=='undefined'?window:globalThis);
