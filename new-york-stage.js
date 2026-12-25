(function(root){
 'use strict';
 // Puesta en escena de la misión 08: guion puro de la llegada a la avenida, del paso entre
 // distritos y de la detención del Comandante. Cada tramo es un solo plano: quien llama le da
 // la edad de la escena y recibe dónde está cada cosa. El dibujo vive en new-york-renderer.js.
 const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),lerp=(a,b,u)=>a+(b-a)*u,ease=u=>{u=clamp(u);return u*u*(3-2*u);};
 const span=(t,a,b)=>clamp((t-a)/(b-a));
 const INTRO=6.2,TRAVEL=3,SWITCH=1.5,ENDING=15,FLOOR=472,HELI=.62;
 // Paso firme: arranca y frena en un quinto del camino. Devuelve avance y velocidad (0 a 1).
 function stride(u,ramp=.2){
  const top=1/(1-ramp);if(u<=0||u>=1)return{go:clamp(u),pace:0};
  const go=u<ramp?top*u*u/(2*ramp):u>1-ramp?1-top*(1-u)**2/(2*ramp):top*(u-ramp/2);
  return{go,pace:top*Math.min(1,u/ramp,(1-u)/ramp)};
 }
 // ── Entrada: la cámara baja desde los rascacielos hasta la calle mientras llega Vega, que
 // deja al cazador entre las patrullas y se va hacia el norte por encima de la avenida.
 const SKY={x:540,y:-230},DOWN=[.5,3.8],FLY=[1.5,4],HOP=[4.2,4.72],AWAY=[4.85,6.2],HOVER=FLOOR-66;
 function intro(t,x=140,home=0){
  const pan=ease(span(t,...DOWN)),near=ease(span(t,...FLY)),u=span(t,...HOP),gone=span(t,...AWAY);
  const heli={visible:t>FLY[0]&&gone<1,x:x+4-640*(1-near)+1010*Math.pow(gone,2),y:HOVER-300*(1-near)-520*Math.pow(gone,1.7)+Math.sin(t*2.1)*1.6*near,
   tilt:.11*(1-near)*Math.min(1,near*8)+.12*ease(gone*2.4),loud:.06+.34*near*(1-gone)};
  const hero={x,y:u>0?lerp(HOVER,FLOOR,u*u)-Math.sin(u*Math.PI)*10:heli.y,vx:0,vy:u>0&&u<1?120:0,facing:1,grounded:u>=1,hop:ease(u),aboard:u<=0};
  return{camera:{x:lerp(home+SKY.x,home,pan),y:lerp(SKY.y,0,pan)},hero,heli,
   bars:t<INTRO-.55?ease(t/.45):ease((INTRO-t)/.55),hint:t<INTRO-1,done:t>=INTRO};
 }
 // ── Cambio de distrito: la cámara recorre 960 px y el cazador pasa caminando por debajo del
 // metro o junto al pilono. `x` es la posición en el plano doble: 960 es la junta.
 const ARRIVE=140;
 function crossing(t,from=780){
  const walk=stride(span(t,.05,2.95),.12),wide=960+ARRIVE-from;
  return{pan:ease(span(t,.15,2.85)),x:from+wide*walk.go,vx:wide*walk.pace/2.9,done:t>=TRAVEL};
 }
 // ── Final: el Titán se desploma, el Comandante sale tambaleándose de entre los restos y se
 // arrodilla. Llegan dos patrullas, lo esposan y una se lleva al cazador hacia el muelle.
 const CUES={fall:4.2,crawl:4.7,kneel:6.3,cars:5.4,park:7.3,officers:7.5,cuffs:8.7,walk:9.9,board:11.4,seat:11.8,go:12.2,rise:12,dark:14.1};
 const LANE=508,CAR=150,GAP=208;
 const kneelAt=boss=>clamp(boss-228,284,650);
 // Puerta del copiloto, por detrás de la patrulla: ahí sube el cazador y bajan los agentes.
 const DOOR=-18;
 function ending(t,from={x:350,y:FLOOR,facing:1},boss=800){
  const C=CUES,down=kneelAt(boss),side=from.x<=down?-1:1,stand=down+side*64,park=down+side*GAP,other=down-side*GAP;
  const drop=FLOOR-(from.y??FLOOR),fall=drop>0?clamp(t/Math.sqrt(drop/720)):1;
  const hero={x:from.x,y:FLOOR-drop*(1-fall*fall),vx:0,vy:fall<1?180:0,facing:boss>=from.x?1:-1,grounded:fall===1,aboard:t>=C.seat,sink:0};
  const go=(who,a,b,t0,t1)=>{const wide=t1-t0,{go,pace}=stride(span(t,t0,t1));who.x=lerp(a,b,go);who.vx=(b-a)*pace/wide;if(pace>0&&Math.abs(b-a)>3)who.facing=Math.sign(b-a);};
  // Se acerca cuando los restos dejan de caer; si está lejos, sale antes y corriendo.
  const wide=Math.max(.7,Math.abs(stand-from.x)/215),start=Math.max(1.2,C.park+.3-wide);
  go(hero,from.x,stand,start,C.park+.3);if(t>=C.park+.3)hero.facing=-side;
  if(t>=C.walk)go(hero,stand,park+DOOR,C.walk,C.board);
  if(t>=C.board){hero.sink=28*ease(span(t,C.board,C.seat));hero.y=FLOOR+hero.sink;hero.facing=1;}
  const chief={visible:t>=C.crawl,x:down,vx:0,facing:-1,alpha:ease(span(t,C.crawl,C.crawl+.35)),pose:t<C.kneel?'stagger':t<C.cuffs?'kneel':'cuffed'};
  if(t<C.kneel)go(chief,Math.max(down+60,boss-90),down,C.crawl,C.kneel-.05);chief.facing=-1;
  // Las dos entran desde la izquierda por el carril cercano; la más lejana llega primero.
  const left=Math.min(park,other),right=Math.max(park,other),leave=1180*Math.pow(span(t,C.go,C.go+2.2),1.8);
  const cars=[right,left].map((x,i)=>{const own=x===park,u=span(t,C.cars+i*.35,C.park+i*.35),in_=1-(1-u)**2.2,x0=x-1080;
   return{x:lerp(x0,x,in_)+(own?leave:0),y:LANE,w:CAR,ride:own,visible:u>0,rolling:u>0&&u<1||own&&t>C.go,own};});
  const officers=[other,park].map((x,i)=>{
   const at=C.officers+i*.2,out=ease(span(t,at,at+.35)),goal=i?x-side*46:down-side*36,man={visible:t>at,x:x+DOOR,y:FLOOR+26*(1-out),vx:0,facing:Math.sign(down-x),variant:i?1:0,salute:!!i&&t>C.cuffs+.4,cuffing:!i&&t>C.cuffs-.35&&t<C.cuffs+.5};
   if(t>at+.35)go(man,x+DOOR,goal,at+.35,C.cuffs-.35);if(t>=C.cuffs-.35)man.facing=i?-side:side;return man;});
  if(hero.aboard){const ride=cars.find(c=>c.ride);hero.x=ride.x+DOOR;}
  // La cámara se acerca al arresto, siempre dentro de la calle, y vuelve atrás para la salida.
  const zoom=1+.55*(ease(span(t,C.cars+.5,C.officers+.4))-ease(span(t,C.walk+.3,C.go)));
  return{hero,chief,cars,officers,down,side,zoom,pan:clamp(480-zoom*(down+side*20),960-960*zoom,0),camera:{x:0,y:lerp(0,-86,ease(span(t,C.rise,ENDING-.5)))},
   settle:ease(span(t,C.fall,C.fall+1.4)),bars:ease(t/.6),hint:t>1&&t<C.dark-.2,dark:ease(span(t,C.dark,ENDING-.1)),done:t>=ENDING};
 }
 const api={INTRO,TRAVEL,SWITCH,ENDING,FLOOR,HELI,SKY,HOP,FLY,AWAY,ARRIVE,CUES,LANE,CAR,DOOR,stride,intro,crossing,kneelAt,ending};
 if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ArcadeNewYorkStage=api;
})(typeof window!=='undefined'?window:globalThis);
