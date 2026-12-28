(function(root){
  'use strict';
  // Base militar: el sitio desde el que se eligen las misiones. Aquí viven las reglas (dónde está cada cosa,
  // qué misiones cuelgan del tablero, quién habla y cómo se viaja); se dibuja en base-renderer.js y
  // base-viaje.js, y base-game.js las une a la página.
  const common=typeof module!=='undefined'&&module.exports;
  const Map=common?require('./mission-map.js'):root.ArcadeMissionMap,Shell=common?require('./menu-shell.js'):root.ArcadeMenuShell,Armory=common?require('./armory.js'):root.ArcadeArmory;
  const WIDTH=1810,FLOOR=268,HEIGHT=330;
  // Las construcciones se pintan a escala S (build-base.py) y la gente a BODY: así Cap manda en la escena.
  // `PLACE` dice dónde empieza cada una; `at` pasa una medida suya al mundo.
  const S=.8,BODY=1.42,PAD=1550,PLACE={barracks:-8,workshop:276,board:576,armory:925,tower:1236},at=(piece,x)=>PLACE[piece]+x*S,up=y=>FLOOR-y*S;
  const START=at('barracks',162);
  const PLATFORMS=[{id:0,x:0,y:FLOOR,w:WIDTH,kind:'ground',thickness:HEIGHT-FLOOR,noBurrow:true}];
  // Lo que se usa con ↑: x del centro y medio ancho.
  const STATIONS=[
    {id:'menu',x:at('barracks',162),half:44,label:'Menú y ajustes'},
    {id:'shop',x:at('workshop',270),half:78,label:'Tienda de mejoras'},
    {id:'board',x:at('board',196),half:128,label:'Tablero de misiones'},
    {id:'armory',x:at('armory',209),half:128,label:'Armería'},
    {id:'vega',x:PAD,half:170,label:'Hablar con Vega'}
  ];
  // Hueco del corcho en el mundo: siete columnas por dos filas.
  const CORK={x:at('board',58),y:up(176),cols:7,w:40*S,h:60*S};
  const RACK={x:at('armory',64),y:up(92),step:41*S,slots:[2,4,5,6,7,8,9,3]};
  const crew=(done,ids)=>ids.some(id=>done.includes(id));
  // La gente de la base sale del reparto del juego. `when` mira qué misiones están completadas.
  const PEOPLE=[
    {id:'tuerca',name:'TUERCA · TALLER',art:'worker',row:0,x:at('workshop',330),behind:up(46),facing:-1,reach:0,lines:()=>['Cuatro mejoras, ni una más. Lo demás es chatarra.']},
    {id:'mora',name:'SARGENTO MORA · ARMERÍA',art:'police',row:0,x:at('armory',262),behind:up(53),facing:-1,reach:0,lines:()=>['Cada dos misiones me llega un envío nuevo.']},
    {id:'guardia',name:'GUARDIA DE LA TORRE',art:'march',row:1,x:1262,facing:-1,reach:26,lines:done=>[
      'Desde arriba se ve la ciudad entera. Se ve arder, quiero decir.',
      done.length?'Volviste entero, cazador. Aposté una lata de café a que sí.':'¿Primera salida? El tablero está bajo la red. Hay un solo papel clavado.',
      'Si oyes una sirena, no es el turno de comer. Todavía no me creo la diferencia.']},
    {id:'patrulla',name:'CABO ROLDÁN · PATRULLA',art:'march',row:0,x:1640,walk:[1400,1720],reach:26,lines:()=>[
      'Doy vueltas a la pista. Alguien tiene que contar los pasos.',
      'Vega revisa el helicóptero tres veces antes de cada vuelo. Por algo sigue volando.',
      'Con W se usa todo por aquí: el tablero, la tienda, la armería.']},
    {id:'obreros',name:'OBREROS DE LA TORRE',art:'worker',row:0,x:200,pair:240,facing:1,reach:26,when:done=>done.includes('m1'),lines:()=>[
      'Aquí el café sabe igual de mal que en la obra, pero nadie nos muerde.',
      'Contamos los pisos para dormir. Nunca pasamos del veinte.',
      'La torre nueva la dibujamos nosotros. Sin sótano.']},
    {id:'patrullera',name:'AGENTE DÍAZ · NUEVA YORK',art:'police',row:0,x:912,facing:1,reach:24,when:done=>done.includes('m8'),lines:()=>[
      'Manhattan ya duerme. Más o menos.',
      'Pedí el traslado aquí. Dicen que se come mejor. Dicen mal.']}
  ];
  const VEGA=[
    done=>done.length?'El motor está caliente, Cap. Elige un papel del tablero y te llevo hasta donde haya aire.':'Hay un encargo en el tablero, Cap: una torre en obras. Cuando lo tengas claro, salimos.',
    ()=>'Si es agua, vas en lancha. Si es carretera, te las arreglas con la moto. Lo demás es cosa mía.',
    done=>done.includes('m10')?'El Cénit ya no vuela. Este cielo vuelve a ser aburrido, y me gusta.':'Pasa por el taller antes de salir. No quiero traerte en dos viajes.'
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

  function create(done=[],x=START){return{time:0,done,x,people:here(done).map(n=>({...n,x:n.x,dir:1,step:0,line:-1,face:n.facing||1})),vega:-1,seen:new Set()};}
  const stationAt=p=>STATIONS.find(s=>Math.abs(p.x-s.x)<=s.half)||null;
  const personAt=(s,p)=>s.people.filter(n=>n.reach&&Math.min(Math.abs(p.x-n.x),n.pair?Math.abs(p.x-n.pair):1e9)<=n.reach).sort((a,b)=>Math.abs(p.x-a.x)-Math.abs(p.x-b.x))[0]||null;
  /** Qué se puede usar ahora: primero quien está al lado y, si no hay nadie, el puesto. */
  function target(s,p){const n=personAt(s,p);if(n)return{kind:'person',person:n,label:'Hablar'};const q=stationAt(p);return q?{kind:'station',id:q.id,label:q.label}:null;}
  function talk(s,n){n.line=(n.line+1)%n.lines(s.done).length;return{name:n.name,text:n.lines(s.done)[n.line]};}
  function radio(s){s.vega=(s.vega+1)%VEGA.length;return{name:'VEGA · PILOTO',text:VEGA[s.vega](s.done)};}
  function update(s,p,dt,busy=null){
    s.time+=dt;
    for(const n of s.people){
      if(n===busy){n.face=p.x<n.x?-1:1;continue;}
      if(!n.walk){if(n.reach&&Math.abs(p.x-n.x)<120)n.face=p.x<n.x?-1:1;else n.face=n.facing||1;continue;}
      n.x+=n.dir*34*dt;n.step+=34*dt;n.face=n.dir;if(n.x>n.walk[1]){n.x=n.walk[1];n.dir=-1;}if(n.x<n.walk[0]){n.x=n.walk[0];n.dir=1;}
    }
  }
  function camera(c,p,w,dt){const x=Math.max(0,Math.min(WIDTH-w,p.x+p.facing*w*.08-w/2));c.x+=(x-c.x)*(1-Math.exp(-6*dt));return c;}
  // Armas que han llegado desde la última visita: la armería lo avisa una vez.
  const arrivals=(before,now)=>Object.keys(Armory.UNLOCK).map(Number).filter(slot=>Armory.UNLOCK[slot]>before&&Armory.UNLOCK[slot]<=now);
  const api={S,BODY,PAD,PLACE,at,up,WIDTH,HEIGHT,FLOOR,START,PLATFORMS,STATIONS,CORK,RACK,PEOPLE,ROUTES,TRAVEL,ARRIVE,board,halfway,link,travel,advance,create,target,talk,radio,update,camera,arrivals};
  if(common)module.exports=api;else root.ArcadeBase=api;
})(typeof window!=='undefined'?window:globalThis);
