(function(root){
  'use strict';
  // Guion del especial 04. Todo lo que Cap ha derrotado llegó en un contenedor, y todos salieron de
  // Puerto Cobalto. Esta noche el Consorcio liquida: es una subasta y cada escena es un lote. La voz
  // de la megafonía recibe pujas de un comprador que nadie ve. Ese comprador está debajo del agua, y
  // el último lote de la lista es Cap. El sargento Mora sostiene la barricada con lo que le queda.
  const briefing=[
    {text:'Soldados, criaturas, muertos que andan, máquinas. Todo lo que Cap ha cazado llegó dentro de un contenedor. Todos llevaban el mismo sello: Puerto Cobalto.'},
    {text:'Esta noche el Consorcio liquida existencias. No es un embarque: es una subasta. Y los lotes están despiertos.'},
    {text:'En el muelle quedan oficinistas y estibadores que solo terminaban su turno. La policía del puerto aguanta con seis agentes y cuatro coches.'},
    {text:'La Reina de Hierro zarpa al amanecer con una llave de oro que abre todas las cerraduras del Consorcio. Algo la acompaña por debajo de la quilla.'}
  ];
  const vega='VEGA · PILOTO',cap='CAP DOLLAR',mora='SARGENTO MORA · POLICÍA DEL PUERTO',sale='LA SUBASTA · MEGAFONÍA',buyer='EL COMPRADOR';
  const at=(s,stop,wave=0)=>s.stop===stop&&s.phase==='fight'&&s.wave>=wave,past=n=>s=>s.stop>n,boss=s=>s.stop>=12&&s.boss;
  const beats=[
    {id:'start',who:vega,text:'Te dejo en la plaza, Cap. Dispara con calma: ahí dentro hay gente con corbata y las manos en alto.',when:s=>s.stop===0,until:past(0)},
    {id:'lot1',who:sale,text:'Buenas noches a los señores compradores. Lote uno: infantería. Entrenada, obediente, sin familia que reclame.',when:s=>at(s,0,2),until:past(1)},
    {id:'cover',who:vega,text:'El aro rojo es el que te va a dar. Agáchate y recarga: abajo no te alcanzan.',when:s=>s.stop===0&&s.hp<92,urgent:true,until:past(1)},
    {id:'civil',who:vega,text:'¡Ese era de los nuestros! Cada inocente te cuesta monedas. Al quinto, se acabó la noche.',when:s=>s.innocent>=1,urgent:true},
    {id:'civil4',who:cap,text:'Cuatro. Uno más y no me lo perdono.',when:s=>s.innocent>=4,urgent:true},
    {id:'lobby',who:sale,text:'Tenemos un visitante sin acreditación en recepción. Que lo atiendan. A la salida, súmenlo al inventario.',when:s=>at(s,1),until:past(1)},
    {id:'lobbyCap',who:cap,text:'Llevo años en su inventario. Vengo a que me borren.',when:s=>at(s,1),after:'lobby',until:past(2)},
    {id:'dock',who:mora,text:'Aquí el sargento Mora. Si es usted quien dispara a los malos, siga recto. Si no, también: necesito ayuda.',when:s=>at(s,2,1),until:past(2)},
    {id:'muro',who:mora,text:'Ese del escudo era de los míos hasta anoche. Al cuerpo no le haces nada: a la cabeza, o cuando se asome a disparar.',when:s=>s.enemies.some(n=>n.kind==='muro'),urgent:true,until:past(2)},
    {id:'lot2',who:sale,text:'Lote dos: fauna exterior. Respira casi cualquier cosa. El ejemplar grande se vende aparte.',when:s=>at(s,3),until:past(3)},
    {id:'giant',who:mora,text:'¡El ejemplar grande nos está tirando contenedores a los coches! ¡A mis agentes les quedan cuatro!',when:s=>at(s,4),until:past(4)},
    {id:'colossus',who:vega,text:'Apunta a la cabeza, Cap. Cuando te lance uno, reviéntalo en el aire o métete debajo de algo.',when:s=>at(s,5),urgent:true,until:past(5)},
    {id:'colossusBid',who:sale,text:'El comprador del número trece dobla la oferta. Por el que dispara. No por el grande.',when:s=>s.stop===5&&s.giant&&s.giant.hp<s.giant.maxHp*.5,until:past(5)},
    {id:'colossusEnd',who:mora,text:'Cayó. Cap, llévese el muelle. Yo saco a mi gente de aquí y luego le invito a lo que quiera.',when:s=>s.stop===5&&s.giant?.dead,urgent:true,until:past(6)},
    {id:'lot3',who:sale,text:'Lote tres: mano de obra. No cobra, no duerme, no se queja. Algunos ya trabajaban aquí.',when:s=>at(s,6),until:past(6)},
    {id:'lot3Cap',who:cap,text:'Esos llevan el casco del puerto.',when:s=>at(s,6),after:'lot3',until:past(7)},
    {id:'crane',who:vega,text:'La segunda grúa trabaja sin nadie en la cabina. ¡No te quedes mirando lo que cuelga!',when:s=>at(s,7,1),urgent:true,until:past(7)},
    {id:'gangway',who:vega,text:'Pasarela a la vista. En cuanto pises ese barco, sueltan amarras. No hay billete de vuelta.',when:s=>at(s,8,1),until:past(8)},
    {id:'mole',who:vega,text:'¡El grande levanta un bidón! Dispárale al bidón, Cap, no a él. Que le estalle en las manos.',when:s=>s.enemies.some(n=>n.kind==='mole'),urgent:true,until:past(8)},
    {id:'lot4',who:sale,text:'Lote cuatro: guardia mecánica. Garantía de por vida. De la vida del comprador, se entiende.',when:s=>at(s,9),until:past(9)},
    {id:'who',who:cap,text:'¿Quién puja? No he visto a nadie en todo el puerto.',when:s=>at(s,10,1),until:past(10)},
    {id:'whoSale',who:sale,text:'El número trece nunca sube a tierra. Nos paga por el cable submarino. No hemos preguntado dónde termina.',when:s=>at(s,10,1),after:'who',until:past(11)},
    {id:'guardian',who:vega,text:'Guardián de cubierta. Después de la ráfaga vienen tres misiles: derríbalos y luego dale a él.',when:s=>s.enemies.some(n=>n.kind==='guardian'),urgent:true,until:past(10)},
    {id:'bridge',who:vega,text:'Tengo un eco debajo del barco. No es una ballena, Cap: tiene luces.',when:s=>at(s,11,1),urgent:true,until:past(11)},
    {id:'lot5',who:buyer,text:'LOTE CINCO. UN CAZADOR. ME LO QUEDO.',when:s=>boss(s)&&s.boss.rise>.55,urgent:true,until:past(12)},
    {id:'parts',who:vega,text:'¡Leviatán! Rómpelo por piezas: lanzamisiles y cañón primero. Tira a los misiles antes de que lleguen.',when:s=>boss(s)&&s.boss.rise>=1&&s.stop===12,after:'lot5',until:past(12)},
    {id:'claw',who:vega,text:'Ahora la garra y el blindaje del pecho. Cuando la levante, dale a la garra o al suelo.',when:s=>boss(s)&&at(s,13),urgent:true,until:past(13)},
    {id:'core',who:buyer,text:'OFERTA FINAL. PUJE USTED, CAZADOR. ¿CUÁNTO VALE SALIR DE AQUÍ?',when:s=>boss(s)&&at(s,14),urgent:true},
    {id:'coreCap',who:cap,text:'Todo lo que llevo en el cargador.',when:s=>boss(s)&&at(s,14),after:'core'},
    {id:'key',who:vega,text:'Adjudicado. ¿Eso que brilla es la llave? Con ella se abre toda la armería, Cap. Toda.',when:s=>s.scene==='ending'&&s.sceneTime>5.6,urgent:true},
    {id:'home',who:mora,text:'Contados y a salvo, todos los que salieron andando. El puerto vuelve a ser un puerto. Gracias, cazador.',when:s=>s.scene==='ending'&&s.sceneTime>10.6,after:'key'}
  ];
  function mount(host){
    return root.ArcadeMissionOneStory.mount(host,{briefing,beats,scenes:'puerto',eyebrow:'ESPECIAL 04 · PUERTO COBALTO',startLabel:'Bajar por la cuerda',
      ambient:/^(start|lot1|lobby|lobbyCap|dock|lot2|lot3|lot3Cap|gangway|lot4|who|whoSale|colossusBid)$/,series:/^(lot|lobby|who)/});
  }
  const api={briefing,beats,mount};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ArcadePuertoStory=api;
})(typeof window!=='undefined'?window:globalThis);
