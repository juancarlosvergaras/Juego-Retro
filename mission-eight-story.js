(function(root){
  'use strict';
  // Guion de la misión 08. Se llega desde la misión 6 o la 7, con el transmisor o su receptor
  // fuera de servicio, así que nada de lo que se cuenta aquí dice quién apagó la señal.
  // Cada página es el subtítulo de un plano (mission-late-scenes.js, conjunto 'eight').
  // Aquí se cierra el hilo de los lotes: quien los firmaba todavía espera el último, vivo.
  const briefing=[
    {text:'La señal que alimentaba al Consorcio se apagó. Sin proveedor no hay máquinas nuevas: solo queda lo que ya estaba pagado.'},
    {text:'El Comandante firmó cada entrega: el lobo, el rey, la caja vacía. Aún le falta una. Lote 09, vivo, 82 kilos.'},
    {text:'La policía de Manhattan solo pide una cosa: que el Comandante llegue vivo. Qué casualidad, él pide lo mismo de Cap.'},
    {text:'En su plaza duerme el Titán de Acero, con un asiento hecho a la medida del lote 09. Si Cap no lo ocupa, lo ocupará él.'}
  ];
  const VEGA='VEGA · PILOTO',CAP='CAP DOLLAR',JEFE='EL COMANDANTE',LEY='POLICÍA DE NUEVA YORK';
  const up=n=>c=>c.floor>=n,over=c=>c.bossDown;
  const beats=[
    {id:'start',who:VEGA,text:'Hasta aquí llego, Cap: tienen cohetes en las azoteas. La plaza está al final de la avenida.',when:c=>c.playing&&c.floor===0},
    {id:'welcome',who:JEFE,text:'Atención, avenida: el lote 09 ha llegado. Vivo, como lo pedí. No me lo estropeen.',when:c=>c.playing&&c.floor===0&&c.x>420,after:'start',until:up(1)},
    {id:'welcomeCap',who:CAP,text:'Puntual y sin envolver, Comandante. Baje a firmar el recibo.',when:c=>c.playing&&c.floor===0&&c.x>420,after:'welcome',until:up(1)},
    {id:'traffic',who:VEGA,text:'¡Cuidado en los cruces! Ese tráfico no frena: espera la señal o salta los carros.',when:c=>c.traffic,until:up(2)},
    {id:'soldiers',who:VEGA,text:'Soldados en la avenida. Los granaderos tiran por encima de las barricadas.',when:c=>c.soldiers>0,until:up(2)},
    {id:'ambush',who:VEGA,text:'¡Emboscada! Cierran la calle por los dos lados. No avances, aguanta ahí.',when:c=>c.ambush,urgent:true,until:c=>!c.ambush},
    {id:'police',who:CAP,text:'Policías tras una barricada. Por una vez, no me apuntan a mí.',when:c=>c.policeNear,until:up(2)},
    {id:'drone',who:VEGA,text:'Drones de asalto. Te marcan con un láser rojo: cuando se quede quieto, muévete.',when:c=>c.drone,until:up(2)},
    {id:'truck',who:VEGA,text:'¡Un blindado cierra la avenida! Sal de las marcas y salta cuando embista.',when:c=>c.truck,urgent:true,until:c=>c.truckDown||c.floor>=2},
    {id:'truckDown',who:LEY,text:'Llevamos una semana delante de esa cosa. La plaza es toda tuya, cazador.',when:c=>c.truckDown,after:'truck',until:up(2)},
    {id:'joined',who:LEY,text:'¡Vamos contigo, cazador! A ese hombre le debemos unas esposas desde hace años.',when:c=>c.allies>0,until:up(2)},
    {id:'hurt',who:VEGA,text:'Estás sangrando. Hay botiquines en la acera: no pases de largo.',when:c=>c.hp<=35&&c.hp>0},
    {id:'offer',who:JEFE,text:'Cada lote que cazaste salió de mi bolsillo. Técnicamente, cazador, llevas años en mi nómina.',when:c=>c.floor===0&&c.x>3200,until:up(1)},
    {id:'offerCap',who:CAP,text:'Entonces vengo a cobrar lo atrasado.',when:c=>c.floor===0&&c.x>3200,after:'offer',until:up(1)},
    {id:'midtown',who:VEGA,text:'Midtown. La línea policial aguanta por ti. La plaza está al final de la avenida.',when:up(1),until:up(2)},
    {id:'seat',who:JEFE,text:'El Titán mata a sus pilotos en un minuto. Por eso pagué por uno que no se muere.',when:c=>c.floor===1&&c.x>2600,until:up(2)},
    {id:'seatCap',who:CAP,text:'Vega… no querían un prisionero. Querían un repuesto.',when:c=>c.floor===1&&c.x>2600,after:'seat',until:up(2)},
    {id:'plaza',who:CAP,text:'La última plaza. Y una máquina apagada del tamaño de un edificio.',when:up(2),urgent:true,until:over},
    {id:'boss',who:VEGA,text:'¡El Comandante! Salta sus ráfagas y no te quedes debajo cuando salte.',when:c=>c.bossActive,urgent:true,until:over},
    {id:'weigh',who:JEFE,text:'Ochenta y dos kilos, exactos. Me gusta que cumplan el pedido. Sube tú o te subo yo.',when:c=>c.bossActive,after:'boss',until:c=>c.retreat||c.titan||over(c)},
    {id:'retreat',who:CAP,text:'Corre hacia la máquina. No va a rendirse: va a subirse.',when:c=>c.retreat,urgent:true,until:c=>c.titanHalf||over(c)},
    {id:'titan',who:VEGA,text:'¡El Titán de Acero! Cambia de altura con la ametralladora, sal de las marcas y salta las ondas.',when:c=>c.titan,urgent:true,until:over},
    {id:'titanVoz',who:JEFE,text:'¡Este asiento lo encargué a tu medida! Me aprieta, pero servirá.',when:c=>c.titan,after:'titan',until:c=>c.titanHalf||over(c)},
    {id:'half',who:CAP,text:'Pierde placas. Es su último prototipo, y ya nadie le manda repuestos.',when:c=>c.titanHalf,urgent:true,until:over},
    {id:'halfVoz',who:JEFE,text:'¡Un minuto más! ¡Solo necesito que esta cosa me aguante un minuto más!',when:c=>c.titanHalf,after:'half',until:over},
    {id:'down',who:JEFE,text:'Lote 09… vivo. Justo como lo pedí.',when:over,urgent:true},
    {id:'sign',who:CAP,text:'Entrega hecha, Comandante. Firme aquí.',when:over,after:'down'}
  ];
  // El final se muestra en el panel de victoria de level-eight.html, que repite
  // estos mismos textos para funcionar aunque este módulo no llegue a cargarse.
  const finale={kicker:'MISIÓN 08 COMPLETADA',title:'Nueva York liberada',
    paragraphs:['El Comandante sale esposado, sin su lote 09. Una patrullera del Consorcio huye río abajo, rumbo al delta.']};
  function finaleScript(){
    return [{text:'Por primera vez, el Comandante firma un papel que no escribió él.'},
      {text:'Luego se ríe. «Esa no es la última que firmé. La última ya se cumple sola, y no la para nadie. Ni yo».'},
      {text:'Vega por radio. «Están cerrando la presa del delta. Cap, te espero en el muelle».'}];
  }
  const config={briefing,beats,eyebrow:'MISIÓN 08 · NUEVA YORK · LA PLAZA DEL COMANDANTE',scenes:'eight',startLabel:'Entrar en Nueva York',ambient:/^(welcome|welcomeCap|traffic|soldiers|police|drone|truckDown|joined|hurt|offer|offerCap|midtown|seat|seatCap)$/,series:/^(offer|seat)/,
    finale:{label:'Nueva York · Rumbo al delta',theme:'nueva-york',script:finaleScript},
    epilogue:'El Titán de Acero se apaga en mitad de la plaza. El Comandante sale de la cabina con las manos en alto y la policía le pone las esposas que le debía.'};
  const api={briefing,beats,config,finale,finaleScript,mount:host=>root.ArcadeMissionOneStory?.mount(host,config)};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ArcadeMissionEightStory=api;
})(typeof window!=='undefined'?window:globalThis);
