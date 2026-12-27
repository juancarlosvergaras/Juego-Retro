(function(root){
  'use strict';
  // Guion de la misión 07. Informe y radio reutilizan el sistema de la misión 01.
  // Se llega desde el abismo o desde el selector: la antena del centro comercial (misión 06)
  // puede no haberse visitado, y nada de lo que se cuenta aquí la da por apagada.
  // Cada página es el subtítulo de un plano (mission-late-scenes.js, conjunto 'seven').
  // El hilo de los lotes termina de explicarse: el 09 no era un arma, era un cuerpo a medida.
  const briefing=[
    {text:'La antena solo repite. Quien dicta los pedidos está más arriba: una nave quieta sobre la ciudad, justo donde nadie mira.'},
    {text:'Allí termina cada línea del libro del Capitán. El lobo, el rey, las máquinas: todo salió de ese vientre, y el Consorcio pagó con la ciudad.'},
    {text:'Solo falta una entrega: lote 09, vivo, 82 kilos. Cap. Vega engancha el helicóptero al haz y sube hasta donde se acaba el aire.'},
    {text:'Al cliente lo llaman el Soberano del Vacío. Cap viene a preguntarle para qué lo quiere vivo.'}
  ];
  // Tras la salida por el haz (space-stage.js): el apagón, la verdad del lote 09 y quién lo vendió.
  const outro=[
    {text:'Sin nadie que las mande, las luces de la nave se apagan una a una. En tierra, los teléfonos del Consorcio dejan de sonar.'},
    {text:'El lote 09 nunca fue un arma. Era un traje: el Soberano quería un cuerpo que lo aguantara todo para bajar a la Tierra.'},
    {text:'La venta lleva la firma del Comandante, y en Nueva York todavía esperan el paquete. Cap piensa llegar puntual.'}
  ];
  const VEGA='VEGA · PILOTO',CAP='CAP DOLLAR',VOZ='VOZ DEL VACÍO';
  const up=n=>c=>c.floor>=n,over=c=>c.bossDown;
  const beats=[
    {id:'start',who:VEGA,text:'Ya estás en el casco, Cap. El haz arrastra algo de aire: respira corto. La esclusa está al final.',when:c=>c.playing&&c.floor===0},
    {id:'welcome',who:VOZ,text:'Lote cero nueve. Has venido por tu propio pie. El Comandante cobra demasiado.',when:c=>c.playing&&c.floor===0&&c.x>420,after:'start',until:up(1)},
    {id:'welcomeCap',who:CAP,text:'Vega, la nave me está hablando. Y sabe mi número.',when:c=>c.playing&&c.floor===0&&c.x>420,after:'welcome',until:up(1)},
    {id:'crew',who:VEGA,text:'Tripulación armada. El cañón les brilla justo antes de abrir fuego: muévete ahí.',when:c=>c.aliens>0,until:up(2)},
    {id:'pilots',who:CAP,text:'Platillos de escolta por arriba. Apunto en diagonal.',when:c=>c.pilots>0,until:up(2)},
    {id:'battery',who:VEGA,text:'Batería del casco delante. Marca el suelo antes de disparar: sal de ahí y revienta el cañón.',when:c=>c.battery,until:up(1)},
    {id:'view',who:CAP,text:'Aquí el casco está abierto. Ahí abajo, todo lo que quieren comprar.',when:c=>c.openHull,until:up(1)},
    {id:'brood',who:VEGA,text:'¡Incubadoras! Si se agrietan, salen crías. Rómpelas antes, y cuidado: saltan al cuello.',when:c=>c.hatching,until:up(2)},
    {id:'hurt',who:VEGA,text:'Tus constantes caen. Tiene que haber botiquines por ahí: búscalos.',when:c=>c.hp<=35&&c.hp>0},
    {id:'mid',who:CAP,text:'Medio casco. Desde aquí la ciudad cabe en la palma de una mano.',when:c=>c.floor===0&&c.x>4800,until:up(1)},
    {id:'lock',who:VEGA,text:'Esclusa a la vista. Pulsa arriba delante de ella y entra antes de que te rodeen.',when:c=>c.airlockNear&&c.floor===0,until:up(1)},
    {id:'inside',who:CAP,text:'Tanques con cosas dentro. Aquí los criaban antes de ponerles precio.',when:up(1),until:up(2)},
    {id:'copies',who:CAP,text:'Estos llevan mi número. Y lo que flota dentro… tiene mi cara.',when:c=>c.showcase,urgent:true,until:up(2)},
    {id:'copiesVega',who:VEGA,text:'Son copias, Cap. Siete intentos y ninguno respira. Por eso te piden vivo.',when:c=>c.showcase,after:'copies',until:up(2)},
    {id:'copiesVoz',who:VOZ,text:'Las copias se rompen. El original aguanta todo lo que le ponemos dentro.',when:c=>c.showcase,after:'copiesVega',until:up(2)},
    {id:'gallery',who:VEGA,text:'Cada lote que cazaste era una prueba, Cap. Medían cuánto resistía tu cuerpo.',when:c=>c.floor===1&&c.x>3900,until:up(2)},
    {id:'core',who:CAP,text:'El núcleo. Vengo a cancelar un pedido.',when:up(2),urgent:true,until:over},
    {id:'boss',who:VEGA,text:'¡El Soberano! No se queda quieto: si se hunde o trepa, mira al suelo y sal de la columna antes de que llegue.',when:c=>c.bossActive,urgent:true,until:over},
    {id:'suit',who:VOZ,text:'Por fin. Con ese cuerpo podré bajar a la Tierra. Quédate quieto mientras me lo pruebo.',when:c=>c.bossActive,after:'boss',until:c=>c.bossHalf||over(c)},
    {id:'half',who:CAP,text:'Sangra. Si sangra, tiene precio.',when:c=>c.bossHalf,urgent:true,until:over},
    {id:'halfVoz',who:VOZ,text:'¡Cuidado con mi traje! Pienso estrenarlo hoy.',when:c=>c.bossHalf,after:'half',until:over},
    {id:'down',who:CAP,text:'Devolución aceptada: este cuerpo no se vende.',when:over,urgent:true},
    {id:'home',who:VEGA,text:'¡La nave se apaga, Cap! Sube por el haz: te espero en el casco.',when:over,after:'down'}
  ];
  const config={briefing,outro,beats,eyebrow:'MISIÓN 07 · EL SOBERANO DEL VACÍO',scenes:'seven',startLabel:'Subir por el haz',ambient:/^(welcome|welcomeCap|crew|pilots|battery|view|brood|hurt|mid|lock|inside|gallery)$/,series:/^(mid|gallery)/,
    epilogue:'El Soberano ha caído y el pedido del lote 09 queda cancelado. Lo que latía en su núcleo ahora late contigo: el Pulso del Vacío. Falta una firma por cobrar: la del Comandante, en Nueva York.'};
  const api={briefing,beats,config,mount:host=>root.ArcadeMissionOneStory?.mount(host,config)};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ArcadeMissionSevenStory=api;
})(typeof window!=='undefined'?window:globalThis);
