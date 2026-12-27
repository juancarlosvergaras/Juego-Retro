(function(root){
  'use strict';
  // Menú único del juego. Las diez misiones comparten esta definición: el mismo
  // menú sirve de portada y de pausa (Jugar/Continuar, Misiones, Tienda,
  // Ajustes, Ayuda, Reiniciar, Modo desarrollador temporal y Salir).
  // Debe cargarse antes que player-profiles.js, developer-mode.js y controls.js,
  // que añaden sus paneles a las páginas "home" y "settings".
  const missions=[
    {n:1,href:'index.html',art:'assets/thumbs/mision-01.webp',alt:'La obra: un edificio industrial en ruinas con andamios y grúas',title:'La obra',kind:'ASCENSO',text:'Los obreros entraron a la torre un lunes y nadie fichó la salida. Solo bajó uno, con dos palabras en la boca: lobo blanco. Vega te deja al pie de la obra.',prize:'Forma de lobo',secrets:2,help:'Asciende por la obra, derrota a los lobos y alcanza el helicóptero de rescate.'},
    {n:2,href:'level-two.html',art:'assets/thumbs/mision-02.webp',alt:'Ciudad devastada de día con mechas abandonados',title:'El umbral del rey',kind:'CIUDAD EN RUINAS',text:'Al otro lado de la ciudad, la guerra no se ha enterado de que terminó. Una voz llama desde el cementerio de los caídos, y Cap no es el único que la oye.',prize:'Forma de zombi',help:'Cruza la ciudad en ruinas, destruye el tanque de asedio y entra al mausoleo del rey.'},
    {n:3,href:'level-three.html',art:'assets/thumbs/mision-03.webp',alt:'Portaaviones volador impulsado por cuatro motores',title:'Guerra en el Aire',kind:'ASALTO AÉREO',text:'Un portaaviones que nunca toca el agua flota sobre las nubes, donde ningún radar pone nombre. El Consorcio abre allí sus cajas, y lo que salió de una ya camina.',prize:'Robot de dos armas',help:'Cruza la cubierta del portaaviones hasta la proa y derriba al Centinela.'},
    {n:4,href:'level-four.html',art:'assets/thumbs/mision-04.webp',alt:'Carretera al atardecer entre ruinas industriales',title:'Furia en la Carretera',kind:'PERSECUCIÓN EN MOTO',text:'Antes del amanecer, un convoy cruza la Autopista 04 con más soldados que equipaje y una sola caja, marcada con un 10. Vega no puede seguirlo por el aire. Cap irá en moto.',prize:'Mini tanque y acceso a Fuga del Sol',help:'Apunta con el ratón y dispara con clic izquierdo o usa J. Destruye las tres torretas del Devorador de Asfalto.'},
    {n:5,href:'level-five.html',art:'assets/thumbs/mision-05.webp',alt:'Mar profundo y cámara del submarino',title:'Bajo el abismo',kind:'FONDO DEL MAR',text:'En la fosa del puerto espera un submarino que no figura en ningún registro. Su capitán anota cada venta a mano, en un libro que nadie de la superficie ha visto.',prize:'Luchador y acceso a Distrito Quimera',help:'Desciende al abismo, atraviesa los campos de minas y asalta la cámara del capitán.'},
    {n:6,href:'level-six.html',art:'assets/thumbs/mision-06.webp',alt:'Atrio de un centro comercial y su azotea',title:'El último centro',kind:'INFILTRACIÓN',text:'Luces encendidas, vitrinas llenas, gente comprando, como si la guerra no hubiera pasado. Es la cara limpia del Consorcio. Una vitrina sigue vacía y lleva el número 09.',prize:'Puntos extra en el salón Arcade',help:'Sube las tres plantas del centro comercial y derrota al Coloso en la azotea.'},
    {n:7,href:'level-seven.html',art:'assets/thumbs/mision-07.webp',alt:'La nave alienígena en el espacio',title:'El Soberano del Vacío',kind:'ESPACIO',text:'Una nave quieta sobre la ciudad, justo donde nadie mira. De su vientre salieron el lobo, el rey y las máquinas. Cap sube a preguntar para qué lo quieren vivo.',prize:'Pulso del Vacío, un poder alienígena',help:'Cruza el casco y el interior de la nave nodriza y derrota al Soberano en su núcleo.'},
    {n:8,href:'level-eight.html',art:'assets/thumbs/mision-08.webp',alt:'Avenidas y cruces de Nueva York',title:'Nueva York · La última batalla',kind:'GUERRA URBANA',text:'El Comandante firmó cada entrega y todavía espera la última: Cap, vivo. En Manhattan, la policía resiste calle a calle y necesita que alguien se ponga al frente.',prize:'Acceso a Expreso 13',help:'Cruza Manhattan, reúne a los policías y derrota al Comandante en la última plaza.'},
    {n:9,href:'level-nine.html',art:'assets/thumbs/mision-09.webp',alt:'Hidroplano sobre el delta industrial',title:'Marea de hierro',kind:'RÍO Y PETRÓLEO',text:'Tres barcos bajan por el delta con los testigos del Consorcio, y alguien les cerró las compuertas. El mando está en lo alto de una torre petrolera y el agua ya empieza a bajar.',prize:'Acceso a Último vector',help:'J dispara. En el bote también puedes apuntar con el ratón y disparar con clic o X. K lanza torpedos en el agua y granadas a pie. Sube con ↑.'},
    {n:10,href:'level-ten.html',art:'assets/thumbs/mision-10.webp',alt:'Interceptor sobre el archipiélago Cénit',title:'Último vector',kind:'BATALLA AÉREA',text:'El Cénit vuela sin tripulación y borra, uno a uno, a quienes vieron al Consorcio. El siguiente renglón es un convoy lleno de testigos. Vega abre las dos cabinas: esta vez vuelan juntos.',prize:'Un paso más hacia Puerto Cobalto',help:'Apunta con el ratón y dispara con clic izquierdo o usa J. Clic derecho o K lanza el misil cuando hay blanco fijado. Espacio da turbo. Cada antena derribada retrasa la lanza del Cénit.'}
  ];
  // Los cuatro mundos especiales usan la misma ficha; el mapa los coloca en su sitio.
  const specials=[
    {id:'quimera',n:1,href:'quimera.html',art:'assets/thumbs/especial-quimera.webp',alt:'Muelle del distrito Quimera de noche',title:'Distrito Quimera',kind:'COMBATE CALLEJERO',text:'Las dos de la madrugada en el muelle. Alguien golpea una tubería: tres golpes, silencio, tres golpes. El turno de noche sigue encerrado en el laboratorio y el agua sube.',prize:'Centella Azul: vuelo, rayos oculares y rebote de balas',help:'Cruza el muelle a golpes, vence al Lobo Negro y al artillero, y saca al turno de noche del laboratorio de Varela.'},
    {id:'fuga',n:2,href:'fuga.html',art:'assets/thumbs/especial-fuga.webp',alt:'Carretera costera al atardecer',title:'Fuga del Sol',kind:'PERSECUCIÓN',text:'Un coupé negro huye por la costa con la página que alguien arrancó de los registros. A medianoche zarpa su barco, y quedan veinticuatro kilómetros de carretera hasta el puerto.',prize:'Poder de invisibilidad',help:'Conduce y dispara por la costa, destruye la cisterna y detén al Notario en Puerto Medianoche.'},
    {id:'tren',n:3,href:'tren.html',art:'assets/thumbs/especial-tren.webp',alt:'Expreso nocturno en marcha',title:'Expreso 13',kind:'COMBATE CALLEJERO',text:'Once y trece de la noche. En el andén 13 carga un tren que no sale en el tablero. Esta noche subió gente con su billete, y nadie les dijo que el Expreso no tiene parada.',prize:'Lanzamisiles guiado y granadas adhesivas en todo el juego',help:'Cruza la estación, sube al tren antes de que cierre, pelea coche por coche y vence a Hollín en su taller.'},
    {id:'puerto',n:4,href:'puerto.html',art:'assets/thumbs/especial-puerto.webp',alt:'Puerto de contenedores al anochecer con un robot gigante',title:'Puerto Cobalto',kind:'GALERÍA DE TIRO',text:'El Consorcio liquida existencias en una subasta, y los lotes están despiertos. En el muelle quedan oficinistas y estibadores que solo terminaban su turno.',prize:'Llave de oro: toda la tienda y armas nuevas en todo el juego',help:'Apunta y dispara desde quince posiciones del puerto, no hieras a los inocentes, derriba al Coloso y desmonta a Leviatán pieza a pieza.'}
  ];
  const two=n=>String(n).padStart(2,'0');
  // Ficha única: dónde y por qué (historia, sin contar jefes), qué se gana y cuántas ventajas
  // secretas esconde el mundo. Una ventaja secreta es una mejora permanente que la misión no obliga
  // a encontrar; aquí se dice cuántas hay, nunca cuál es ni dónde está.
  // `entry` hace que la página empiece a jugar al cargar, sin pasar por su portada; en los
  // especiales, `resume` respeta el punto de control.
  function secretText(total,found=0){return !total?'ninguna':found+' de '+total+(total===1?' encontrada':' encontradas');}
  function card(m){
    const total=m.secrets??1,body='<img loading="lazy" decoding="async" src="'+m.art+'" alt="'+m.alt+'"><div><small>'+(m.id?'ESPECIAL ':'MISIÓN ')+two(m.n)+' · '+m.kind+'</small><strong>'+m.title+'</strong><span>'+m.text+'</span>'
      +'<em class="mission-prize"><b>Ganas</b> '+m.prize+'</em><em class="mission-secret" data-total="'+total+'"><b>Ventajas secretas</b> <i>'+secretText(total)+'</i></em></div>';
    return m.n===1&&!m.id?'<button class="secondary mission-card" data-start-level="1">'+body+'</button>':'<a class="secondary mission-card" href="'+m.href+'?entry='+(m.id?'resume':'select')+'">'+body+'</a>';
  }
  function markup(mission){
    const here=specials.find(m=>m.id===mission)||missions.find(m=>m.n===mission)||missions[0];
    return '<div class="menu-art" aria-hidden="true"></div>'
      +'<div class="menu-content">'
      +'<div class="menu-brand"><span class="eyebrow">UNA CACERÍA. DIEZ MISIONES.</span><h1>CAP <span>DOLLAR</span></h1><p>THE HUNTER</p></div>'
      +'<section data-menu-page="home"><p id="menu-loading" class="menu-tagline" role="status">Preparando la misión…</p>'
      +'<nav class="menu-actions" aria-label="Menú">'
      +'<button id="menu-play" class="primary" disabled>Jugar</button>'
      +'<button class="secondary" data-open-menu="levels">Misiones</button>'
      +'<button id="menu-shop" class="secondary" data-open-menu="shop" hidden>Tienda del cazador</button>'
      +'<button class="secondary" data-open-menu="settings">Ajustes</button>'
      +'<button class="secondary" data-open-menu="help">Ayuda y controles</button>'
      +'<button id="menu-restart" class="secondary" type="button" hidden>Reiniciar misión</button>'
      +'<button id="menu-developer" class="secondary" type="button">Modo desarrollador temporal</button>'
      +'<button id="menu-exit" class="secondary">Salir</button>'
      +'</nav></section>'
      +'<section data-menu-page="levels" hidden><h2>Misiones</h2><div class="level-choices">'+missions.map(card).join('')+'</div></section>'
      +'<section data-menu-page="shop" hidden><h2>Tienda del cazador</h2><div id="menu-shop-host" class="menu-shop-host"></div></section>'
      +'<section data-menu-page="settings" hidden><h2>Ajustes</h2>'
      +'<fieldset class="difficulty-settings"><legend>Dificultad</legend><div id="difficulty-choices"></div><p id="difficulty-description" class="menu-tip"></p><p class="menu-tip">Se aplica al continuar y se conserva para las próximas partidas.</p></fieldset>'
      +'<fieldset class="controls-settings"><legend>Controles</legend><p class="menu-tip">Sensibilidad horizontal y vertical del mouse, teclas a tu gusto y botones del mando.</p><div data-controls-host></div></fieldset>'
      +'<fieldset class="tutorial-settings"><legend>Tutorial</legend><label><input id="tutorial-enabled" type="checkbox" checked> Ayudas durante la misión</label><p class="menu-tip">Aprende los controles a medida que avanzas. Las acciones especiales se explican cuando las necesitas.</p><button id="tutorial-reset" class="secondary" type="button">Repetir ayudas del tutorial</button></fieldset>'
      +'<div id="menu-sound"></div><small class="menu-tip">Disparos grabados por <a href="https://opengameart.org/content/gunshot-sounds" target="_blank" rel="noopener">Vincent Sevedge</a> · fragmentos editados bajo <a href="https://creativecommons.org/licenses/by/3.0/" target="_blank" rel="noopener">CC BY 3.0</a>.</small><button id="menu-fullscreen" class="secondary">Alternar pantalla completa</button><p id="settings-message" class="menu-tip" role="status"></p></section>'
      +'<section data-menu-page="help" hidden><h2>Ayuda y controles</h2><p class="menu-tagline">'+(typeof mission==='string'?'Especial ':'Misión ')+two(here.n)+' · '+here.title+'. '+here.help+'</p><div id="menu-help" class="menu-help"></div></section>'
      +'<section data-menu-page="exit" hidden><h2>Hasta la próxima, cazador.</h2><p class="menu-tagline">El juego está detenido y tu partida queda guardada en este navegador. Puedes cerrar la pestaña o volver al menú.</p><button id="menu-return" class="primary">Volver al menú</button></section>'
      +'<button id="menu-back" class="menu-back" hidden>← Volver</button><p class="menu-signature">CAP DOLLAR, THE HUNTER</p>'
      +'</div>';
  }
  const api={missions,specials,markup,card,secretText};
  if(typeof module!=='undefined'&&module.exports){module.exports=api;return;}
  const layer=root.document.getElementById('main-menu');
  if(layer&&!layer.querySelector('[data-menu-page]')){
    layer.innerHTML=markup(specials.some(m=>m.id===layer.dataset.mission)?layer.dataset.mission:Number(layer.dataset.mission)||1);
    layer.setAttribute('aria-label','Menú');
  }
  // Quien llega desde el mapa ve la carga desde el primer momento, nunca la portada del menú.
  if(/[?&]entry=/.test(root.location?.search||'')){const wait=root.document.getElementById('level-loading');if(wait)wait.hidden=false;}
  root.ArcadeMenuShell=api;
})(typeof window!=='undefined'?window:globalThis);
