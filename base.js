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
      {id:'armory',x:ARM+30,half:112,label:'Armería'},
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
  const RACK=[[2,-50,172],[4,-8,172],[5,66,170],[6,108,170],[7,-50,212],[8,-14,214],[9,20,214],[3,52,216]].map(([slot,x,y])=>({slot,x:ARM+x,y}));
  // La gente de la base sale del reparto del juego. `when` mira qué misiones están completadas.
  const PEOPLE=[
    {id:'mora',place:'base',name:'SARGENTO MORA · ARMERÍA',art:'police',row:0,x:ARM+100,behind:246,foot:276,facing:-1,reach:0,lines:()=>['Cada dos misiones me llega un envío nuevo.']},
    {id:'guardia',place:'base',name:'GUARDIA DEL CUARTEL',art:'march',row:1,x:HQ+128,facing:-1,reach:26,lines:done=>[
      'El tablero está dentro, en la sala. Ya se cansaron de que lloviera sobre los encargos.',
      done.length?'Volviste entero, cazador. Aposté una lata de café a que sí.':'¿Primera salida? Entra y mira el corcho. Hay un solo papel clavado.',
      'Si oyes una sirena, no es el turno de comer. Todavía no me creo la diferencia.']},
    {id:'patrulla',place:'base',name:'CABO ROLDÁN · PATRULLA',art:'march',row:0,x:1700,walk:[1660,1850],reach:26,lines:()=>[
      'Doy vueltas a la pista. Alguien tiene que contar los pasos.',
      'Vega revisa el helicóptero tres veces antes de cada vuelo. Por algo sigue volando.',
      'De noche se ve arder el centro desde la torre. De día, solo el humo.']},
    {id:'marinero',place:'base',name:'MARINERO SOSA · PATRULLERA',art:'march',row:0,x:150,walk:[96,286],reach:26,lines:()=>[
      'La P-17 no es rápida, pero nunca se ha hundido. Dos veces casi.',
      'Si te toca salir en lancha, no mires el agua mucho rato. Ella también mira.',
      'Los neumáticos son para el muelle. El muelle no lo sabe.']},
    {id:'patron',place:'base',name:'EL PATRÓN · REMOLCADOR',art:'worker',row:1,x:470,facing:-1,reach:28,lines:done=>[
      '«La Terca» remolcó un petrolero de noche y con una sola luz. Pregúntale a ella.',
      done.includes('m9')?'Vi volver tres barcos por el delta. Los tres con gente saludando.':'El delta está raro. Bajan barcos que no saludan.',
      'Aquí pescábamos. Ahora esperamos.']},
    {id:'patrullera',place:'base',name:'AGENTE DÍAZ · NUEVA YORK',art:'police',row:0,x:590,facing:-1,reach:24,when:done=>done.includes('m8'),lines:()=>[
      'Manhattan ya duerme. Más o menos.',
      'Pedí el traslado aquí. Dicen que se come mejor. Dicen mal.']},
    {id:'obreros',place:'base',name:'OBREROS DE LA TORRE',art:'worker',row:0,x:1176,pair:1218,facing:1,reach:26,when:done=>done.includes('m1'),lines:()=>[
      'Aquí el café sabe igual de mal que en la obra, pero nadie nos muerde.',
      'Contamos los pisos para dormir. Nunca pasamos del veinte.',
      'La torre nueva la dibujamos nosotros. Sin sótano.']},
    {id:'teniente',place:'cuartel',name:'TENIENTE ROJAS · MAPAS',art:'march',row:1,x:636,facing:-1,reach:28,lines:done=>[
      'Pulsa la foto que quieras del corcho. Lo escrito en rojo te saca por esa puerta.',
      done.length>4?'Cada chincheta que quito es una noche que duermo.':'Cada chincheta roja es un sitio donde alguien pidió ayuda.',
      'No muevas las fichas del mapa. La de la esquina es mi café.']},
    {id:'tuerca',place:'cuartel',name:'TUERCA · RADIO Y TALLER',art:'worker',row:0,x:778,facing:1,reach:28,lines:()=>[
      'Las mejoras las llevo yo. Con la tecla M me avisas desde donde estés.',
      'Fuerza, armas, habilidades y agilidad. Cuatro, ni una más. Lo demás es chatarra.',
      'A veces la radio repite una frase que nadie ha dicho todavía.']}
  ];
  const VEGA=[
    done=>done.length?'El motor está caliente, Cap. Elige un papel del tablero y te llevo hasta donde haya aire.':'Hay un encargo en el tablero del cuartel, Cap: una torre en obras. Cuando lo tengas claro, salimos.',
    ()=>'Si es agua, vas en lancha. Si es carretera, te las arreglas con la moto. Lo demás es cosa mía.',
    done=>done.includes('m10')?'El Cénit ya no vuela. Este cielo vuelve a ser aburrido, y me gusta.':'Mejora algo antes de salir. No quiero traerte en dos viajes.'
  ];
  const here=(done,p)=>PEOPLE.filter(n=>!n.when||n.when(done));

  /** Misiones del tablero: solo las que ya se pueden jugar. `next` es la que toca. */
  function board({level=1,completed=[],fighter=false,developer=false,all=false,profile=null}={}){
    const {nodes}=Map.graph(),state=Map.states(level,nodes,!!profile?.heroUnlocked,!!profile?.owned?.includes('cloak'),completed,!!profile?.arsenalUnlocked,!!profile?.goldenKey),locked=Map.locks(level,nodes,completed,fighter,developer,all);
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

  // Cómo se va a cada sitio. El fondo de llegada es la imagen de la propia misión.
  const ROUTES={
    m1:['jeep','Vega se queda arriba, contando pisos con la luz apagada.'],m2:['heli','Desde aquí la ciudad parece dormida. No lo está.'],
    m3:['heli','Hay una sombra sobre las nubes que no proyecta ninguna nube.'],m4:['moto','La Autopista 04 empieza donde se acaban las farolas.'],
    m5:['boat','El agua se vuelve negra dos millas antes de la fosa.'],m6:['jeep','Las luces del centro se ven desde la carretera. Todas encendidas.'],
    m7:['jet','Más arriba del azul no hay radio. Vega silba para que oigas algo.'],m8:['heli','Manhattan huele a humo antes de verse.'],
    m9:['boat','El delta está bajando. Los tres barcos ya soltaron amarras.'],m10:['jet','Dos cabinas, un cielo y una lista de nombres.'],
    quimera:['boat','Entras al muelle con el motor en silencio. Se oyen tres golpes.'],fuga:['car','Ese coupé lleva doce minutos de ventaja y una página arrancada.'],
    tren:['jeep','Once y siete de la noche. El andén 13 no sale en el mapa.'],puerto:['boat','Los contenedores tienen luz por dentro.']
  };
  const TRAVEL=7.4,ARRIVE=3.1;
  function travel(m){const [by,text]=ROUTES[m.id];return{id:m.id,by,text,age:0,title:m.card.title,kicker:(m.special?'ESPECIAL ':'MISIÓN ')+String(m.card.n).padStart(2,'0'),art:m.card.art,done:false};}
  function advance(t,dt){t.age+=dt;if(t.age>=TRAVEL)t.done=true;return t;}

  function create(done=[],place='base'){return{time:0,done,place,pass:null,people:here(done).map(n=>({...n,x:n.x,dir:1,step:0,line:-1,face:n.facing||1})),vega:-1,seen:new Set()};}
  const stationAt=(s,p)=>PLACES[s.place].stations.find(q=>Math.abs(p.x-q.x)<=q.half)||null;
  const personAt=(s,p)=>s.people.filter(n=>n.place===s.place&&n.reach&&Math.min(Math.abs(p.x-n.x),n.pair?Math.abs(p.x-n.pair):1e9)<=n.reach).sort((a,b)=>Math.abs(p.x-a.x)-Math.abs(p.x-b.x))[0]||null;
  /** Qué se puede usar ahora: primero quien está al lado y, si no hay nadie, el puesto. */
  function target(s,p){const n=personAt(s,p);if(n)return{kind:'person',person:n,label:'Hablar'};const q=stationAt(s,p);return q?{kind:'station',id:q.id,label:q.label}:null;}
  function talk(s,n){n.line=(n.line+1)%n.lines(s.done).length;return{name:n.name,text:n.lines(s.done)[n.line]};}
  function radio(s){s.vega=(s.vega+1)%VEGA.length;return{name:'VEGA · PILOTO',text:VEGA[s.vega](s.done)};}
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
  const api={BODY,HQ,ARM,PAD,QUAY,ROOM,BOARD,PLACES,DOORS,WIDTH,HEIGHT,FLOOR,START,PLATFORMS,STATIONS,CORK,RACK,PEOPLE,ROUTES,TRAVEL,ARRIVE,board,halfway,link,travel,advance,create,go,veil,target,talk,radio,update,camera,arrivals};
  if(common)module.exports=api;else root.ArcadeBase=api;
})(typeof window!=='undefined'?window:globalThis);
