(function(root){
 'use strict';
 // Puesta en escena de la misión 09: guion puro de la salida del muelle, del abordaje de la
 // torre y de la apertura de las compuertas. Quien llama da la edad de la escena y recibe
 // dónde está cada cosa. El río se dibuja en horizon-renderer.js y la torre en oil-rig-renderer.js.
 const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),lerp=(a,b,u)=>a+(b-a)*u,ease=u=>{u=clamp(u);return u*u*(3-2*u);};
 const span=(t,a,b)=>clamp((t-a)/(b-a));
 // Paso firme: arranca y frena en un quinto del camino. Devuelve avance y velocidad (0 a 1).
 function stride(u,ramp=.2){
  const top=1/(1-ramp);if(u<=0||u>=1)return{go:clamp(u),pace:0};
  const go=u<ramp?top*u*u/(2*ramp):u>1-ramp?1-top*(1-u)**2/(2*ramp):top*(u-ramp/2);
  return{go,pace:top*Math.min(1,u/ramp,(1-u)/ramp)};
 }
 // ── Salida: la cámara baja sobre el muelle mientras Cap corre y salta a la cabina; los motores
 // prenden y el hidroplano sale con la misma cámara de persecución de la partida.
 // Las distancias van en unidades del río y son relativas al amarre (x = 0, z = 0).
 const INTRO=8,RUN=[.7,3],HOP=[3,3.55],IGNITE=3.95,GO=4.35,CRUISE=53,PIER={edge:-4.6,deck:1.25,from:-46,front:-3,back:3.4};
 const SEAT={x:0,y:1.55,z:.5};
 function intro(t){
  const walk=stride(span(t,...RUN),.12),u=span(t,...HOP),go=span(t,GO,INTRO),wide=INTRO-GO,near=ease(span(t,.2,6.1));
  const from=PIER.from+20,to=PIER.edge-.5,x=lerp(from,to,walk.go);
  return{
   // Recorrido: integral de una rampa suave de 0 a la velocidad de crucero.
   route:CRUISE*wide*(go**3-go**4/2),speed:CRUISE*ease(go),
   throttle:t<IGNITE?0:clamp(.12+.5*span(t,IGNITE,GO)+.35*go*(1-go)*4,0,1),
   hero:{visible:t<HOP[1],x:lerp(x,SEAT.x,u),y:lerp(PIER.deck,SEAT.y,u)+Math.sin(u*Math.PI)*1.9,z:lerp(0,SEAT.z,u),vx:u>0?190:walk.pace*200,vy:u>0?lerp(-260,230,u):0,grounded:u<=0,facing:1},
   // `near` = 1 es exactamente la cámara de la partida.
   near,far:{x:-9.5,y:11.5,back:23.5,pitch:-.26,yaw:.05},
   bars:t<INTRO-.6?ease(t/.45):ease((INTRO-t)/.6),hint:t<INTRO-1,done:t>=INTRO};
 }
 // ── Abordaje: el encuadre va del plano en perspectiva al de la cubierta. Las dos imágenes son
 // la misma pintura, así que basta con acercarse a un punto fijo.
 const BOARD=3.3,LEAP=[.45,2.6];
 function boarding(t,from,to,floor){
  const u=span(t,...LEAP),glide=ease(u),high=Math.min(from.y,to.y)-34;
  // Sube con el jetpack hasta pasar por encima de la baranda y se posa.
  const rise=ease(u/.72),y=u<.72?lerp(from.y,high,rise):lerp(high,to.y,((u-.72)/.28)**2);
  return{zoom:ease(span(t,.15,BOARD-.15)),deck:ease(span(t,.35,1.5)),
   hero:{x:lerp(from.x,to.x,glide),y,vx:u>0&&u<1?-150:0,vy:u<=0||u>=1?0:u<.72?-90:150,facing:u<1?-1:1,grounded:u>=1,jetpack:u>0&&u<1,landing:clamp(1-Math.abs(t-LEAP[1]-.08)*8)*.16},
   done:t>=BOARD};
 }
 // Interpola dos encuadres {x, y, k} (pantalla = mundo·k + desplazamiento) alrededor de su punto fijo.
 function framing(a,b,u){
  if(u<=0)return{...a};if(u>=1)return{...b};
  const k=a.k*Math.pow(b.k/a.k,u);
  if(Math.abs(a.k-b.k)<1e-6)return{k,x:lerp(a.x,b.x,u),y:lerp(a.y,b.y,u)};
  const wx=(b.x-a.x)/(a.k-b.k),wy=(b.y-a.y)/(a.k-b.k);
  return{k,x:a.x+wx*(a.k-k),y:a.y+wy*(a.k-k)};
 }
 // ── Final: cae el Contramaestre, Cap baja la palanca, las compuertas se abren, pasa el convoy
 // y Vega lo recoge. La cámara sube con ellos y encuentra al Cénit.
 const ROOF=296,DESK=604,ENDING=20.2;
 const CUES={walk:.5,lever:3.1,open:3.9,wide:4.1,far:6.2,boats:5.5,near:12.6,close:13.1,heli:12.2,hover:14.5,hop:14.8,seat:15.3,away:15.7,rise:15.8,cenit:16.6,dark:19};
 const WIDE={x:368,y:660,zoom:.36},HELI=.46;
 // La salida del convoy se ve desde el agua, sobre la pintura del delta (1152×768). El horizonte
 // manda: cuanto más abajo flota un barco, más cerca está, y su eslora crece en esa proporción.
 const RIVER={w:1152,h:768,horizon:440,length:2.15,gate:{x:1003,y:476,size:176},from:{x:1003,y:465},to:{x:-420,y:650},sail:7};
 // Travesía de un barco: avanza derecho hasta dejar atrás las torres y solo entonces vira hacia
 // la salida. `turn` va de 0 (de proa) a 1 (de costado): nunca cruza la piedra.
 function voyage(u){
  const R=RIVER,go=u**1.35,y=lerp(R.from.y,R.to.y,go),swing=clamp((go-.17)/.83);
  return{x:lerp(R.from.x,R.to.x,swing**1.55),y,turn:ease(span(go,.1,.52))};
 }
 const afloat=y=>Math.max(0,(y-RIVER.horizon)*RIVER.length);
 function ending(t,from={x:400,y:ROOF,facing:1}){
  const C=CUES,drop=ROOF-(from.y??ROOF),fall=drop>0?clamp(t/Math.sqrt(drop/720)):1;
  const hero={x:from.x,y:ROOF-drop*(1-fall*fall),vx:0,vy:fall<1?180:0,facing:from.facing||1,grounded:fall===1,aboard:t>=C.seat,working:t>=C.lever-.15&&t<C.open+.35};
  const stand=DESK-30,wide=Math.min(C.lever-.25-C.walk,Math.max(.5,Math.abs(stand-from.x)/200)),begin=Math.max(C.walk,1);
  const step=stride(span(t,begin,Math.min(C.lever-.2,begin+wide)));
  if(t>=begin){const time=Math.min(C.lever-.2,begin+wide)-begin;hero.x=lerp(from.x,stand,step.go);hero.vx=(stand-from.x)*step.pace/time;if(step.pace>0&&Math.abs(stand-from.x)>3)hero.facing=Math.sign(stand-from.x);}
  if(t>=C.lever-.25)hero.facing=1;
  // El helicóptero entra por la izquierda, se detiene sobre la cubierta y sale hacia arriba.
  const near=ease(span(t,C.heli,C.hover)),gone=span(t,C.away,C.away+3),hx=stand-86,hy=ROOF-74;
  const heli={visible:t>=C.heli&&gone<1,x:lerp(hx-760,hx,near)+560*gone**1.8,y:lerp(hy-250,hy,near)-430*gone**1.5+Math.sin(t*2.1)*1.6*near*(1-gone),
   tilt:.1*(1-near)*Math.min(1,near*8)+.12*ease(gone*2.2),loud:.05+.33*near*(1-gone)};
  if(t>=C.close-.2&&t<C.hop)hero.facing=-1;
  const hop=span(t,C.hop,C.seat);
  if(hop>0){hero.x=lerp(stand,heli.x,ease(hop));hero.y=lerp(ROOF,heli.y+2,ease(hop))-Math.sin(hop*Math.PI)*16;hero.grounded=false;hero.vy=hop<.55?-200:80;hero.facing=-1;}
  if(hero.aboard){hero.x=heli.x;hero.y=heli.y;}
  const out=ease(span(t,C.wide,C.far))*(1-ease(span(t,C.near-2,C.near))),rise=ease(span(t,C.rise,C.cenit+1.6));
  const cover=ease(span(t,C.cenit,ENDING));
  return{hero,heli,lever:clamp(Math.round(7*ease(span(t,C.lever,C.open))),0,7),gate:ease(span(t,C.wide+.45,C.boats+.75)),
   boats:[0,1,2].map(i=>{const at=C.boats+i*1.25,u=span(t,at,at+RIVER.sail),q=voyage(u);return{kind:i,visible:t>at&&u<1,...q,width:afloat(q.y),bob:Math.sin(t*2.2+i*1.7)*.012,front:q.y>RIVER.gate.y+3};}),
   // Encuadre del río: de la compuerta que sube al paso de los tres barcos.
   river:{alpha:ease(span(t,C.wide+.1,C.wide+.65))*(1-ease(span(t,C.near,C.close))),zoom:lerp(1.7,1.02,ease(span(t,C.boats+.4,C.boats+5))),x:lerp(930,520,ease(span(t,C.boats+.9,C.boats+6))),y:lerp(410,498,ease(span(t,C.boats+.3,C.boats+5)))},
   camera:{wide:out,rise},cenit:{visible:t>=C.cenit-.3,x:lerp(-90,250,cover),y:lerp(-6,26,cover),alpha:ease(span(t,C.cenit-.3,C.cenit+1.1))},
   bars:ease(t/.6),hint:t>1&&t<C.dark-.2,dark:ease(span(t,C.dark,ENDING-.15)),done:t>=ENDING};
 }
 const api={voyage,INTRO,RUN,HOP,IGNITE,GO,CRUISE,PIER,SEAT,BOARD,LEAP,ENDING,CUES,ROOF,DESK,WIDE,HELI,RIVER,afloat,stride,intro,boarding,framing,ending,span,ease,lerp,clamp};
 if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ArcadeDeltaStage=api;
})(typeof window!=='undefined'?window:globalThis);
