(function(root){
  'use strict';
  // Guion de la misión 09. La detención del Comandante dejó dos cabos: una patrullera que huye
  // río abajo y una presa que se cierra. Aquí se sabe por qué: su última firma ordena borrar a
  // todo el que vio al Consorcio, y en la caja 13 iba el siguiente nombre de la lista.
  // Cada página es el subtítulo de un plano (mission-nine-scenes.js, conjunto 'nine').
  const briefing=[
    {text:'El Comandante firmó algo más antes de las esposas: la Orden de cierre. Borrar todo lo que alguna vez vio al Consorcio.'},
    {text:'Vega se adelantó. Tres barcos bajan por el delta con los testigos: cada persona que Cap encontró con vida.'},
    {text:'Alguien les cerró las compuertas en la cara. El mando está en lo alto de una torre petrolera, y el agua ya empieza a bajar.'},
    {text:'Lo guarda el Contramaestre, el hombre que clavó todas las cajas. La última, la 13, va hacia él en una patrullera.'}
  ];
  const VEGA='VEGA · PILOTO',CAP='CAP DOLLAR',JEFE='EL CONTRAMAESTRE';
  const river=c=>c.playing&&!c.rig,left=c=>c.rig,sunk=c=>c.flagshipDown,over=c=>c.bossDown;
  const deck=n=>c=>c.rig&&c.deck>=n;
  const beats=[
    {id:'start',who:VEGA,text:'Bienvenido al agua, Cap. El convoy está encerrado río abajo. Tú abres esas compuertas y yo saco a la gente.',when:river},
    {id:'startCap',who:CAP,text:'Nunca he manejado un bote.',when:river,after:'start',until:left},
    {id:'startVega',who:VEGA,text:'Eso no es un bote, es un avión que no despega. Y no saber nunca te ha frenado.',when:river,after:'startCap',until:left},
    {id:'mines',who:VEGA,text:'Minas en el canal. Dispárales de lejos o salta por encima con las rampas.',when:c=>river(c)&&c.mine,until:left},
    {id:'stern',who:VEGA,text:'¡Contacto por popa! El torpedo da la vuelta solo y los busca.',when:c=>river(c)&&c.stern,until:left},
    {id:'air',who:VEGA,text:'Vienen por aire. El torpedo no vuela: usa los cañones.',when:c=>river(c)&&c.air,until:left},
    {id:'supply',who:VEGA,text:'Aros salvavidas con suministros: el botiquín repara el casco y el bidón llena el turbo. Pásales por encima.',when:c=>river(c)&&c.supply,until:left},
    {id:'vigia',who:VEGA,text:'Torres de vigía en la orilla. Un par de ráfagas y se callan.',when:c=>river(c)&&c.vigia,until:left},
    {id:'fuel',who:VEGA,text:'Balsas de combustible. Revienta una cuando tenga una lancha al lado.',when:c=>river(c)&&c.fuel,until:left},
    {id:'hurt',who:VEGA,text:'El casco no aguanta mucho más. Suelta el acelerador y esquiva, Cap.',when:c=>river(c)&&c.hull<=35},
    {id:'closed',who:JEFE,text:'Atención, hidroplano. El río está cerrado por obras. Dé la vuelta usted o se la doy yo.',when:c=>river(c)&&c.route>3350,until:left},
    {id:'closedCap',who:CAP,text:'Tengo una cita con su palanca. No le quito mucho tiempo.',when:c=>river(c)&&c.route>3350,after:'closed',until:left},
    {id:'convoy',who:VEGA,text:'En el primer barco van los obreros de la torre, Cap. Los de la primera noche. Preguntan si eres tú el que viene.',when:c=>river(c)&&c.route>5000,until:c=>c.flagship||c.rig},
    {id:'flagship',who:VEGA,text:'¡Esa es la patrullera que huyó de Nueva York! Lleva una caja en la popa. Número trece.',when:c=>c.flagship,urgent:true,until:c=>sunk(c)||c.rig},
    {id:'flagshipVoz',who:JEFE,text:'¡Que nadie toque la trece! Esa caja sale hoy, con río o sin río.',when:c=>c.flagship,after:'flagship',until:c=>sunk(c)||c.rig},
    {id:'flagshipHalf',who:CAP,text:'Ya echa humo. Un empujón más.',when:c=>c.flagshipHalf,until:c=>sunk(c)||c.rig},
    {id:'crate',who:CAP,text:'La trece está vacía, Vega. Correas nuevas, agujeros para respirar… y una etiqueta.',when:sunk,urgent:true},
    {id:'crateAsk',who:VEGA,text:'¿Qué dice la etiqueta?',when:sunk,after:'crate'},
    {id:'crateName',who:CAP,text:'«Vega. Piloto. Viva».',when:sunk,after:'crateAsk'},
    {id:'crateVega',who:VEGA,text:'… Pues que vengan a buscarme en persona. La torre, Cap. Primero la gente.',when:sunk,after:'crateName'},
    {id:'aboard',who:VEGA,text:'Estás a bordo. El mando de las compuertas está en la cima: cuatro escaleras.',when:deck(0)},
    {id:'work',who:JEFE,text:'Cuarenta años de puerto. ¿Sabe cuántas cajas clavé para ellos? Nunca pregunté qué respiraba adentro.',when:deck(1),until:c=>c.bossActive||over(c)},
    {id:'leak',who:VEGA,text:'Hay fugas de vapor en la cubierta. Dispárale a la válvula roja y se cierran.',when:c=>c.rig&&c.leak,until:c=>c.bossActive||over(c)},
    {id:'nine',who:JEFE,text:'La nueve la clavé yo. Le hice los agujeros para que respirara. De nada.',when:deck(2),until:c=>c.bossActive||over(c)},
    {id:'nineCap',who:CAP,text:'Se agradece. Vengo a devolverle los clavos.',when:deck(2),after:'nine',until:c=>c.bossActive||over(c)},
    {id:'water',who:VEGA,text:'El nivel baja rápido. El segundo barco ya toca fondo. ¡Abre esas compuertas, Cap!',when:deck(3),until:c=>c.bossActive||over(c)},
    {id:'boss',who:JEFE,text:'Hasta aquí. A mí me pagan por que nada salga sin sello, y esa gente no lleva ninguno.',when:c=>c.bossActive,urgent:true,until:over},
    {id:'bossVega',who:VEGA,text:'Mira el letrero que lleva encima: dice qué va a hacer. Y si embiste, salta y deja que se estrelle.',when:c=>c.bossActive,after:'boss',until:c=>c.half||over(c)},
    {id:'half',who:JEFE,text:'¡Se acabó! ¡Que se abran las válvulas!',when:c=>c.half,urgent:true,until:over},
    {id:'halfVega',who:VEGA,text:'¡Vapor a presión! Mira dónde silba y ponte entre los chorros.',when:c=>c.half,after:'half',until:over},
    {id:'down',who:JEFE,text:'Yo no cierro nada. La orden la da el Cénit, sola. Anoche leí su lista: el último renglón era mi nombre.',when:over,urgent:true},
    {id:'open',who:CAP,text:'Compuertas arriba, Vega. Sácalos.',when:c=>c.opened,urgent:true},
    {id:'three',who:VEGA,text:'Pasa uno… pasan dos… ¡Los tres, Cap! ¡Pasan los tres!',when:c=>c.passing,after:'open',until:c=>c.cenit},
    {id:'cenit',who:VEGA,text:'Cap, mira arriba. Algo enorme acaba de girar… hacia el convoy.',when:c=>c.cenit,urgent:true}
  ];
  const finale={kicker:'MISIÓN 09 COMPLETADA',title:'Compuertas abiertas',
    paragraphs:['El convoy sale a mar abierto. Sobre las islas, el Cénit gira hacia él sin que nadie se lo haya ordenado.']};
  function finaleScript(){
    return [{text:'En los barcos, cada testigo dice su nombre por radio. Nadie vuelve a decir un número.'},
      {text:'«Vega. Piloto. Viva». Cap rompe la etiqueta en dos. «Esa entrega queda cancelada».'},
      {text:'Arriba, el Cénit da la orden que ya nadie firma. Vega abre el hangar. «Hay dos aviones, Cap. Esta vez no te dejo en la puerta».'}];
  }
  const config={briefing,beats,eyebrow:'MISIÓN 09 · MAREA DE HIERRO · DELTA INDUSTRIAL',scenes:'nine',startLabel:'Soltar amarras',
    ambient:/^(startCap|startVega|mines|stern|air|supply|vigia|fuel|leak|hurt|closed|closedCap|convoy|work|nine|nineCap|water)$/,series:/^(start|closed|work|nine)/,
    finale:{label:'Marea de hierro · Rumbo al Cénit',theme:'marea',script:finaleScript},
    epilogue:'El Contramaestre se queda sentado junto a la palanca, con el casco en las manos. La caja 13 baja vacía por el río, y su etiqueta ya no le sirve a nadie.'};
  const api={briefing,beats,config,finale,finaleScript,mount:host=>root.ArcadeMissionOneStory?.mount(host,config)};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ArcadeMissionNineStory=api;
})(typeof window!=='undefined'?window:globalThis);
