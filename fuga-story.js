(function(root){
  'use strict';
  // Guion del especial 02. Se abre tras la misión 4: la matrícula de la escolta lleva hasta quien
  // escribe las etiquetas de los lotes. En la hoja del convoy, del 08 se pasa al 10; la página que
  // falta viaja en este coupé. El Notario no es un soldado: tiene miedo, y no de Cap.
  // Los planos están en fuga-scenes.js; la llegada y el final, en fuga-stage.js.
  const briefing=[
    {text:'La matrícula de la escolta llevaba a un garaje de la Costa Sur. Dentro faltaba un coupé negro. Ningún retén lo ha visto pasar.'},
    {text:'En la hoja del convoy, del lote 08 se pasa al 10. Esa página no se perdió. Alguien la arrancó de un tirón.'},
    {text:'La lleva el Notario. No dispara ni da órdenes: escribe las etiquetas de las cajas. Y viaja con un módulo que borra lo que toca.'},
    {text:'A medianoche sale su barco de Puerto Medianoche. Quedan casi veintinueve kilómetros de carretera. Cap ya tiene las llaves puestas.'}
  ];
  const VEGA='VEGA · PILOTO',CAP='CAP DOLLAR',NOTARIO='EL NOTARIO';
  const race=s=>s.mode==='race'&&!s.scene,duel=s=>s.duel&&!s.boss.down;
  const talk=(s,at)=>s.scene==='ending'&&s.talk>at;
  const beats=[
    {id:'start',who:VEGA,text:'¡Ahí lo tienes! Coupé negro, franja dorada. Te lo marco arriba, en la ruta. No lo dejes llegar al puerto.',when:s=>race(s)&&s.z>20&&s.z<4000},
    {id:'startCap',who:CAP,text:'Va solo. Los que huyen con miedo conducen mejor.',when:s=>race(s)&&s.z>20&&s.z<4000,after:'start',until:s=>s.z>4400},
    {id:'civil',who:VEGA,text:'¡Ese era un vecino, Cap! Los coches claros solo vuelven a casa. Apunta a los del Consorcio.',when:s=>s.civil>0,urgent:true},
    {id:'nitro',who:VEGA,text:'Guarda nitro para las rectas y derrapa en las curvas. Cada coche del Consorcio que caiga te devuelve un poco.',when:s=>race(s)&&s.z>1900,until:s=>s.z>5200},
    {id:'bridge',who:NOTARIO,text:'¿Cazador? Le hablo por la radio de la escolta. Se lo pido por favor: dé la vuelta. Todavía no está en la lista de hoy.',when:s=>s.z>5000,until:s=>s.z>7600},
    {id:'bridgeCap',who:CAP,text:'Llevas una página que me falta.',when:s=>s.z>5000,after:'bridge',until:s=>s.z>8200},
    {id:'bridgeEnd',who:NOTARIO,text:'No le falta. La arranqué para que no la leyera nadie.',when:s=>s.z>5000,after:'bridgeCap',until:s=>s.z>9000},
    {id:'heli',who:VEGA,text:'¡Es el Tábano! Vuela de espaldas para verte la cara. Apunta arriba, y si el asfalto se pone rojo, cambia de carril.',when:s=>!!s.heli,urgent:true,until:s=>!s.heli},
    {id:'canyon',who:VEGA,text:'Entras en el cañón. Las paredes están sueltas: si ves una marca roja en el asfalto, ahí cae la siguiente roca.',when:s=>s.z>9750,urgent:true,until:s=>s.z>11200},
    {id:'tunnel',who:VEGA,text:'Un túnel. Ahí dentro te pierdo un momento. Sigue las luces.',when:s=>s.z>13650&&s.z<14100,until:s=>s.z>14300},
    {id:'tanker',who:VEGA,text:'¡Cisterna del Consorcio! Suelta bidones a la calzada. Dispárales de lejos o esquívalos, y quémale la cuba.',when:s=>!!s.tanker,urgent:true,until:s=>!s.tanker},
    {id:'tankerDown',who:NOTARIO,text:'Esa cisterna no era para usted. Era para mí. Yo tampoco debía llegar al barco.',when:s=>s.tankerDone&&!s.tanker,until:s=>s.z>18600},
    {id:'tankerCap',who:CAP,text:'Entonces frena.',when:s=>s.tankerDone&&!s.tanker,after:'tankerDown',until:s=>s.z>18800},
    {id:'ronda',who:VEGA,text:'La Ronda Vieja. Aquí la escolta va de dos en dos, y el Tábano ha repostado. Vigila el cielo.',when:s=>s.z>19350,urgent:true,until:s=>s.z>21500},
    {id:'duel',who:NOTARIO,text:'No puedo. ¡No sabe lo que hacen con quien escribe un nombre donde iba un número!',when:duel,urgent:true,until:s=>s.boss.down},
    {id:'duelTip',who:VEGA,text:'Va soltando minas. Siempre deja un carril libre: métete por él y dispara.',when:duel,after:'duel',until:s=>s.phase>1||s.boss.down},
    {id:'cloak',who:VEGA,text:'¡Ha desaparecido! Busca el polvo de las ruedas. Cuando dispare, se vuelve a ver.',when:s=>duel(s)&&s.phase===2,urgent:true,until:s=>s.phase!==2||s.boss.down},
    {id:'fire',who:VEGA,text:'El módulo se ha quemado y el coche también. No pises lo que arde. ¡Es tuyo!',when:s=>duel(s)&&s.phase===3,urgent:true,until:s=>s.boss.down},
    // Sobre el muelle, con los dos coches parados.
    {id:'out',who:NOTARIO,text:'No huyo de usted. Huyo de quien me mandó pesarlo.',when:s=>talk(s,.9),urgent:true},
    {id:'weigh',who:NOTARIO,text:'La noche de la azotea, dormido. Ochenta y dos kilos.',when:s=>talk(s,.9),after:'out'},
    {id:'name',who:CAP,text:'¿Y el nombre?',when:s=>talk(s,.9),after:'weigh'},
    {id:'blank',who:NOTARIO,text:'Lo dejé en blanco. Lo único valiente que he hecho.',when:s=>talk(s,.9),after:'name'}
  ];
  const config={briefing,beats,scenes:'fuga',eyebrow:'ESPECIAL 02 · FUGA DEL SOL',startLabel:'Arrancar',ambient:/^(startCap|nitro|bridge|bridgeCap|bridgeEnd|tunnel|tankerDown|tankerCap)$/,series:/^(bridge|tanker)/};
  const api={briefing,beats,config,mount:host=>root.ArcadeMissionOneStory.mount(host,config)};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ArcadeFugaStory=api;
})(typeof window!=='undefined'?window:globalThis);
