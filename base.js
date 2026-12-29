(function(root){
  'use strict';
  // Base militar: el sitio desde el que se eligen las misiones. Aquí viven las reglas (dónde está cada cosa,
  // qué misiones cuelgan del tablero, quién habla y cómo se viaja); se dibuja en base-renderer.js y
  // base-viaje.js, y base-game.js las une a la página.
  const common=typeof module!=='undefined'&&module.exports;
  const Map=common?require('./mission-map.js'):root.ArcadeMissionMap,Shell=common?require('./menu-shell.js'):root.ArcadeMenuShell,Armory=common?require('./armory.js'):root.ArcadeArmory;
  const WIDTH=2440,HEIGHT=400,FLOOR=318;
  // Medidas de build-base.py: centro del cuartel, de la armería y de la pista, y ancho de la sala. BODY agranda a la gente.
  const BODY=1.42,HQ=960,ARM=1440,PAD=2060,QUAY=640,ROOM=900,BOARD=452,START=HQ+70;
  const ground=w=>[{id:0,x:0,y:FLOOR,w,kind:'ground',thickness:HEIGHT-FLOOR,noBurrow:true}];
  // Dos sitios: la base al aire libre y la sala del cuartel. Lo que se usa con ↑: x del centro y medio ancho.
  const PLACES={
    base:{width:WIDTH,min:40,platforms:ground(WIDTH),stations:[
      {id:'cuartel',x:HQ,half:42,label:'Entrar al cuartel'},
      {id:'armory',x:ARM+22,half:92,label:'Armería'},
      {id:'vega',x:PAD,half:176,label:'Hablar con Vega'}]},
    cuartel:{width:ROOM,min:44,platforms:ground(ROOM),stations:[
      {id:'salir',x:74,half:36,label:'Salir a la base'},
      {id:'board',x:BOARD,half:128,label:'Tablero de misiones'}]}
  };
  const PLATFORMS=PLACES.base.platforms,STATIONS=PLACES.base.stations;
  // Por dónde se aparece al cruzar la puerta.
  const DOORS={cuartel:112,base:HQ};
  // Hueco del corcho en la sala: siete columnas por dos filas. Panel de la armería: dónde cuelga cada arma.
  const CORK={x:BOARD-119,y:131,cols:7,w:34,h:56};
  // La armería se dibuja al 74 %: así el mostrador le llega al pecho a la gente. BAR es el canto de atrás del mostrador.
  const ARMORY=.74,BAR=271,RACK=[[2,-54,176],[4,-24,176],[10,4,176],[5,60,176],[6,104,176],[7,-54,216],[8,-24,217],[9,4,217],[3,46,212]].map(([slot,x,y])=>({slot,x:Math.round(ARM+x*ARMORY),y:Math.round(306-(306-y)*ARMORY)}));
  // La gente de la base sale del reparto del juego. `when` mira qué misiones están completadas.
  const PEOPLE=[
    {id:'mora',place:'base',name:'SARGENTO MORA · ARMERÍA',art:'mora',row:0,x:ARM+66,behind:BAR,foot:300,facing:-1,reach:0,lines:()=>['Lo que compras te lo llevas puesto. Lo que no, te espera en la pared.','La lámpara parpadea cuando mienten. Tú sigue mirando la escopeta.']},
    {id:'guardia',place:'base',name:'GUARDIA DEL CUARTEL',art:'march',row:1,x:HQ+128,facing:-1,reach:26,lines:done=>[
      'El tablero está dentro, en la sala. Ya se cansaron de que lloviera sobre los encargos.',
      done.length?'Volviste entero, cazador. Aposté una lata de café a que sí.':'¿Primera salida? Entra y mira el corcho. Hay un solo papel clavado.',
      'Si oyes una sirena, no es el turno de comer. Todavía no me creo la diferencia.',
      'Este escudo ha parado de todo menos el frío.',
      'Anoche alguien llamó a la puerta tres veces. Fuera solo había gaviotas. Eso me dije.',
      'La estufa de dentro la arreglé yo. Por eso echa humo por el sitio equivocado.']},
    {id:'patrulla',place:'base',name:'CABO ROLDÁN · PATRULLA',art:'march',row:0,x:1700,walk:[1660,1850],reach:26,lines:()=>[
      'Doy vueltas a la pista. Alguien tiene que contar los pasos.',
      'Vega revisa el helicóptero tres veces antes de cada vuelo. Por algo sigue volando.',
      'De noche se ve arder el centro desde la torre. De día, solo el humo.',
      'Me sé cada bache de esta pista. A tres les he puesto nombre.',
      'El foco de la torre se mueve solo. Nadie ha subido a mirar. Yo tampoco.',
      'Ayer conté mil doscientos pasos. Hoy, mil doscientos uno. Algo ha crecido.']},
    {id:'marinero',place:'base',name:'MARINERO SOSA · PATRULLERA',art:'march',row:0,x:150,walk:[96,286],reach:26,lines:()=>[
      'La P-17 no es rápida, pero nunca se ha hundido. Dos veces casi.',
      'Si te toca salir en lancha, no mires el agua mucho rato. Ella también mira.',
      'Los neumáticos son para el muelle. El muelle no lo sabe.',
      'La grúa cruje antes de que cambie el viento. Más fiable que la radio.',
      'Pescas un zapato y es mala suerte. Pescas el par y es una historia.',
      'Con niebla, la ciudad desaparece y parece que ganamos.']},
    {id:'patron',place:'base',name:'EL PATRÓN · REMOLCADOR',art:'worker',row:1,x:470,facing:-1,reach:28,lines:done=>[
      '«La Terca» remolcó un petrolero de noche y con una sola luz. Pregúntale a ella.',
      done.includes('m9')?'Vi volver tres barcos por el delta. Los tres con gente saludando.':'El delta está raro. Bajan barcos que no saludan.',
      'Aquí pescábamos. Ahora esperamos.',
      'El remolcador no corre. Empuja. Hay gente que debería aprender de él.',
      'Tengo café, cuerda y una bocina. Con eso se cruza cualquier agua.',
      'Cuando esto acabe, le quito el óxido. A la barca. A mí ya no hay quien.']},
    {id:'patrullera',place:'base',name:'AGENTE DÍAZ · NUEVA YORK',art:'police',row:0,x:590,facing:-1,reach:24,when:done=>done.includes('m8'),lines:()=>[
      'Manhattan ya duerme. Más o menos.',
      'Pedí el traslado aquí. Dicen que se come mejor. Dicen mal.',
      'En la avenida aún hay taxis con el contador en marcha. Esa carrera no la paga nadie.',
      'Si vuelves a pasar por la plaza, saluda al del carrito de perritos. Aguantó todo el asalto.']},
    {id:'obreros',place:'base',name:'OBREROS DE LA TORRE',art:'worker',row:0,x:1176,pair:1218,facing:1,reach:26,when:done=>done.includes('m1'),lines:()=>[
      'Aquí el café sabe igual de mal que en la obra, pero nadie nos muerde.',
      'Contamos los pisos para dormir. Nunca pasamos del veinte.',
      'La torre nueva la dibujamos nosotros. Sin sótano.',
      'Un casco amarillo no para una bala, pero para casi todo lo demás.',
      'Dicen que el Capataz era lobo. Con las horas que nos ponía, no nos extrañó.',
      '¿Azúcar? Aquí el azúcar es moneda.']},
    {id:'teniente',place:'cuartel',name:'TENIENTE ROJAS · MAPAS',art:'march',row:1,x:636,facing:-1,reach:28,lines:done=>[
      'Pulsa la foto que quieras del corcho. Lo escrito en rojo te saca por esa puerta.',
      done.length>4?'Cada chincheta que quito es una noche que duermo.':'Cada chincheta roja es un sitio donde alguien pidió ayuda.',
      'No muevas las fichas del mapa. La de la esquina es mi café.',
      'Dibujo los caminos a lápiz. Los de vuelta, sobre todo.',
      'El Consorcio numera todo lo que toca. Fíjate en las cajas.',
      'Duermo ahí arriba, en la litera que cruje. Así me entero si alguien toca el mapa.']},
    {id:'tuerca',place:'cuartel',name:'TUERCA · RADIO Y TALLER',art:'worker',row:0,x:778,facing:1,reach:28,lines:()=>[
      'Las mejoras las llevo yo. Con la tecla M me avisas desde donde estés.',
      'Fuerza, armas, habilidades y agilidad. Cuatro, ni una más. Lo demás es chatarra.',
      'A veces la radio repite una frase que nadie ha dicho todavía.',
      'Si algo no tiene arreglo, le doy un golpe. Si sigue sin arreglo, le doy las gracias.',
      'He sacado tres tornillos del helicóptero. No le digas a Vega que sobraban.',
      'El ventilador, la tostadora y el detector de minas comparten motor. No hagas tostadas.']}
  ];
  const VEGA=[
    done=>done.length?'El motor está caliente, Cap. Elige un papel del tablero y te llevo hasta donde haya aire.':'Hay un encargo en el tablero del cuartel, Cap: una torre en obras. Cuando lo tengas claro, salimos.',
    ()=>'Si es agua, vas en lancha. Si es carretera, te las arreglas con la moto. Lo demás es cosa mía.',
    done=>done.includes('m10')?'El Cénit ya no vuela. Este cielo vuelve a ser aburrido, y me gusta.':'Mejora algo antes de salir. No quiero traerte en dos viajes.',
    ()=>'Reviso el rotor tres veces. La primera por seguridad, la segunda por costumbre y la tercera por mi madre.',
    ()=>'Desde arriba todo parece ordenado. Luego bajo la puerta y ahí estás tú.',
    ()=>'Si la radio se corta, sigue andando. Siempre vuelvo a la última luz que veo.'
  ];
  const here=(done,p)=>PEOPLE.filter(n=>!n.when||n.when(done));

  /** Misiones del tablero: solo las que ya se pueden jugar. `next` es la que toca. */
  function board({level=1,completed=[],fighter=false,developer=false,all=false,specials=[],profile=null}={}){
    const {nodes}=Map.graph(),state=Map.states(level,nodes,specials.includes('quimera'),specials.includes('fuga'),completed,specials.includes('tren'),specials.includes('puerto')),locked=Map.locks(level,nodes,completed,fighter,developer,all);
    const list=nodes.map((node,i)=>{const card=node.special?Shell.specials.find(m=>m.id===node.id):Shell.missions[node.mission-1];
      return{id:node.id,mission:node.mission||0,special:!!node.special,card,done:state[i]==='done',open:!locked[i],need:locked[i]?Map.requirement(node.id):'',secrets:card.secrets??1};});
    const open=list.filter(m=>m.open),next=open.find(m=>!m.special&&!m.done)||open.find(m=>!m.done)||open.at(-1);
    return{list,open,next,done:list.filter(m=>m.done).map(m=>m.id),coming:list.find(m=>!m.open&&!m.special)||list.find(m=>!m.open)||null};
  }
  // Una partida a medias se puede retomar donde quedó.
  const KEYS=['one','two','three','four','five','six','seven','eight','nine','ten'];
  function halfway(store,m,level){
    if(m.special||m.done)return false;
    try{const saved=JSON.parse(store.getItem('cap-dollar.mission-'+KEYS[m.mission-1]+'.v1')||'null');if(!saved)return false;return m.mission===1?level===1||!!saved.checkpoint:level===m.mission;}catch{return false;}
  }
  const link=(m,resume=false)=>m.card.href+'?entry='+(m.special?'resume':resume?'resume':'select');

  function create(done=[],place='base'){return{time:0,done,place,pass:null,people:here(done).map(n=>({...n,x:n.x,dir:1,step:0,line:-1,face:n.facing||1})),vega:-1,seen:new Set()};}
  const stationAt=(s,p)=>PLACES[s.place].stations.find(q=>Math.abs(p.x-q.x)<=q.half)||null;
  const personAt=(s,p)=>s.people.filter(n=>n.place===s.place&&n.reach&&Math.min(Math.abs(p.x-n.x),n.pair?Math.abs(p.x-n.pair):1e9)<=n.reach).sort((a,b)=>Math.abs(p.x-a.x)-Math.abs(p.x-b.x))[0]||null;
  /** Qué se puede usar ahora: primero quien está al lado y, si no hay nadie, el puesto. */
  function target(s,p){const n=personAt(s,p);if(n)return{kind:'person',person:n,label:'Hablar'};const q=stationAt(s,p);return q?{kind:'station',id:q.id,label:q.label}:null;}
  // Cada persona baraja sus frases: salen en un orden distinto cada vez, sin repetir hasta que las dice todas, y
  // al volver a barajar nunca empieza por la última que se oyó.
  function shuffle(n,last,random=Math.random){const bag=Array.from({length:n},(_,i)=>i);for(let i=n-1;i>0;i--){const j=Math.floor(random()*(i+1));[bag[i],bag[j]]=[bag[j],bag[i]];}if(n>1&&bag[0]===last)bag.push(bag.shift());return bag;}
  function say(n,count,random){if(!n.bag?.length||n.count!==count){n.bag=shuffle(count,n.line,random);n.count=count;}return n.line=n.bag.shift();}
  function talk(s,n,random){const lines=n.lines(s.done);return{name:n.name,text:lines[say(n,lines.length,random)]};}
  function radio(s,random){const v=s.radio||(s.radio={line:-1});return{name:'VEGA · PILOTO',text:VEGA[say(v,VEGA.length,random)](s.done)};}
  /** Cruza la puerta con un fundido: a mitad de camino, a oscuras, se cambia de sitio. */
  function go(s,place,x=DOORS[place]){if(s.pass||s.place===place)return false;s.pass={age:0,place,x,done:false};return true;}
  const PASS=.26;
  const veil=s=>s.pass?Math.max(0,1-Math.abs(s.pass.age-PASS)/PASS):0;
  function update(s,p,dt,busy=null){
    s.time+=dt;
    if(s.pass){const g=s.pass;g.age+=dt;if(!g.done&&g.age>=PASS){g.done=true;s.place=g.place;p.x=g.x;p.vx=0;p.facing=g.place==='cuartel'?1:p.facing;}if(g.age>=PASS*2)s.pass=null;}
    for(const n of s.people){
      if(n===busy){n.face=p.x<n.x?-1:1;continue;}
      if(!n.walk){if(n.place===s.place&&n.reach&&Math.abs(p.x-n.x)<120)n.face=p.x<n.x?-1:1;else n.face=n.facing||1;continue;}
      n.x+=n.dir*34*dt;n.step+=34*dt;n.face=n.dir;if(n.x>n.walk[1]){n.x=n.walk[1];n.dir=-1;}if(n.x<n.walk[0]){n.x=n.walk[0];n.dir=1;}
    }
  }
  // La cámara sigue solo al cazador: girarse no la mueve. Una sala más estrecha que la pantalla queda centrada.
  function camera(s,c,p,w,dt){const width=PLACES[s.place].width,x=width<=w?(width-w)/2:Math.max(0,Math.min(width-w,p.x-w/2)),k=s.pass?.done||dt>1?1:1-Math.exp(-9*dt);c.x+=(x-c.x)*k;return c;}
  // Armas que han llegado desde la última visita: la armería lo avisa una vez.
  const arrivals=(before,now)=>Object.keys(Armory.UNLOCK).map(Number).filter(slot=>Armory.UNLOCK[slot]>before&&Armory.UNLOCK[slot]<=now);
  const api={ARMORY,BAR,BODY,HQ,ARM,PAD,QUAY,ROOM,BOARD,PLACES,DOORS,WIDTH,HEIGHT,FLOOR,START,PLATFORMS,STATIONS,CORK,RACK,PEOPLE,board,halfway,link,create,go,veil,target,talk,radio,update,camera,arrivals};
  if(common)module.exports=api;else root.ArcadeBase=api;
})(typeof window!=='undefined'?window:globalThis);
