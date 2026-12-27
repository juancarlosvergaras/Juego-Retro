(function(root){
  'use strict';
  // Guion de la misión 06. Informe y radio reutilizan el sistema de la misión 01.
  // Se llega desde el abismo y se puede completar la campaña sin pasar por la misión espacial:
  // nada de lo que se cuenta aquí da por jugadas las misiones 3 a 5.
  // Cada página es el subtítulo de un plano (mission-late-scenes.js, conjunto 'six').
  // El hilo de los lotes: este centro es el catálogo del Consorcio y el 09, reservado, es Cap.
  const briefing=[
    {text:'Luces encendidas, vitrinas llenas, gente comprando. Como si la guerra nunca hubiera pasado.'},
    {text:'Es la cara limpia del Consorcio. Compró la ciudad entera y, desde aquí, la mira cámara por cámara.'},
    {text:'Pero su verdadero catálogo no está a la venta. Son lotes con número: bestias, máquinas, soldados. Hay una vitrina vacía. Dice 09.'},
    {text:'Los pedidos salen por la antena de la azotea. Cap ha venido a cancelar el suyo.'}
  ];
  // Tras el rescate (mall-stage.js): quién hablaba por esa antena y qué pidió por última vez.
  const outro=[
    {text:'La antena no daba órdenes. Las repetía, palabra por palabra, tal como le llegaban desde arriba.'},
    {text:'Más allá de las nubes hay una nave. Lleva años haciendo pedidos, y nadie en tierra le ha visto la cara al cliente.'},
    {text:'El último mensaje traía firma: el Comandante. «Lote 09, vivo, 82 kilos. Entrega en Nueva York.» Cap piensa entregarse él mismo.'}
  ];
  const VEGA='VEGA · PILOTO',CAP='CAP DOLLAR',VOZ='MEGAFONÍA DEL CENTRO',JEFE='EL COMANDANTE';
  const up=n=>c=>c.floor>=n,over=c=>c.bossDown;
  const beats=[
    {id:'start',who:VEGA,text:'Estás dentro, Cap. Parece un centro comercial cualquiera… hasta que cuentas las cámaras.',when:c=>c.playing&&c.floor===0},
    {id:'welcome',who:VOZ,text:'Bienvenidos al Centro Consorcio. El artículo cero nueve acaba de entrar por la puerta principal.',when:c=>c.scanned,after:'start',until:up(1)},
    {id:'welcomeCap',who:CAP,text:'¿Artículo? Vega, dime que la antena está cerca.',when:c=>c.scanned,after:'welcome',until:up(1)},
    {id:'antenna',who:VEGA,text:'En la azotea. Tres plantas de escaleras mecánicas… y todas suben hacia ella.',when:c=>c.scanned,after:'welcomeCap',until:up(1)},
    {id:'guards',who:VEGA,text:'Guardias del Consorcio con uniforme de vigilante. Usa los balcones y no les des un blanco fijo.',when:c=>c.guards>0,until:up(3)},
    {id:'rear',who:VEGA,text:'¡Refuerzos a tu espalda! Te cierran el pasillo: no te quedes en medio.',when:c=>c.rear,until:up(3)},
    {id:'arcade',who:CAP,text:'Una tienda Arcade abierta. El Consorcio también cobra por jugar.',when:c=>c.arcade,until:up(1)},
    {id:'alarm',who:VEGA,text:'El detector ha dado la alarma. En la próxima planta, reviéntalo a tiros antes de cruzarlo.',when:c=>c.alarm,until:up(3)},
    {id:'camera',who:VEGA,text:'Te sigue una cámara. Sal de su luz o apágala de un tiro: si te fija, llama a un guardia.',when:c=>c.camera,until:up(3)},
    {id:'squire',who:VEGA,text:'Ese lleva escudo: de frente no le entran las balas. Deja que embista y dale cuando se canse.',when:c=>c.squire,until:up(3)},
    {id:'hurt',who:VEGA,text:'Te están dando duro. Hay un botiquín al inicio de cada planta.',when:c=>c.hp<=35&&c.hp>0},
    {id:'floor2',who:VOZ,text:'Atención, galerías: el cero nueve está mirando vitrinas. Que nadie le estropee el embalaje.',when:up(1),until:up(2)},
    {id:'showcase',who:CAP,text:'Una vitrina vacía. Mi silueta, mi número… Lote 09, reservado.',when:c=>c.showcase,urgent:true,until:up(2)},
    {id:'showcaseVoice',who:VOZ,text:'Por favor, no toque la vitrina. La estrenará usted esta misma noche.',when:c=>c.showcase,after:'showcase',until:up(2)},
    {id:'floor3',who:CAP,text:'Tercera planta. Restaurantes vacíos y la cocina encendida. Alguien come aquí arriba.',when:up(2),until:up(3)},
    {id:'kitchen',who:VEGA,text:'Mil raciones por comida, según sus facturas. Eso no es para los clientes, Cap.',when:up(2),after:'floor3',until:up(3)},
    {id:'roof',who:VEGA,text:'Azotea. Ahí está la antena… y una caja del doce, rota desde dentro.',when:up(3),urgent:true,until:over},
    {id:'boss',who:VEGA,text:'¡El Coloso! Sal de las marcas, salta las ondas y dispárale al torso.',when:c=>c.bossActive,urgent:true,until:over},
    {id:'demo',who:VOZ,text:'Estimados clientes: las vibraciones forman parte de la demostración del lote doce.',when:c=>c.bossActive,after:'boss',until:c=>c.bossHalf||over(c)},
    {id:'half',who:CAP,text:'Se le agrieta la piedra. Un poco más y cae.',when:c=>c.bossHalf,urgent:true,until:over},
    {id:'halfVoice',who:VOZ,text:'El centro no se hace responsable de… ¡que alguien sujete esa cosa!',when:c=>c.bossHalf,after:'half',until:over},
    // La antena sigue dictando hasta que Cap baja la palanca: la voz se apaga con ella.
    {id:'order',who:JEFE,text:'Repito la orden: lote 09, vivo. Entrega en Nueva York.',when:over,urgent:true},
    {id:'orbit',who:VEGA,text:'Esa orden llega desde arriba, Cap: hay una nave en órbita. ¡Sube, ya estoy aquí!',when:over,after:'order'}
  ];
  const config={briefing,outro,beats,eyebrow:'MISIÓN 06 · EL ÚLTIMO CENTRO',scenes:'six',startLabel:'Entrar al centro',ambient:/^(antenna|guards|rear|arcade|alarm|camera|squire|hurt|floor2|floor3|kitchen)$/,series:/^floor/,
    epilogue:'El Coloso ha caído y la antena está muda. Su última orden pedía el lote 09, vivo, en Nueva York. Vega ya vuela hacia allí: esta vez el paquete llega con escopeta.'};
  const api={briefing,beats,config,mount:host=>root.ArcadeMissionOneStory?.mount(host,config)};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ArcadeMissionSixStory=api;
})(typeof window!=='undefined'?window:globalThis);
