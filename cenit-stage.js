(function(root){
 'use strict';
 // Puesta en escena de la misión 10: guion puro del despegue y de la vuelta a casa, y el mapa de
 // blancos de superficie. Quien llama da la edad de la escena y recibe dónde está cada cosa.
 // El dibujo vive en horizon-renderer.js y cenit-art.js.
 const Delta=typeof module!=='undefined'&&module.exports?require('./delta-stage'):root.ArcadeDeltaStage;
 const Puerto=typeof module!=='undefined'&&module.exports?require('./cenit-puerto'):root.ArcadeCenitPuerto;
 const {stride,span,ease,lerp,clamp}=Delta;
 // La textura del archipiélago se desplaza para que su aeródromo quede bajo la pista detallada.
 const GROUND={u:499.2,v:436};
 // ── Despegue: Cap sale del hangar y salta a la cabina, los dos aviones ruedan y suben, y la cámara
 // de persecución gira hasta la vista cenital. En t = INTRO todo coincide con el inicio de la partida.
 const INTRO=12.6,RUN=[.6,2.7],HOP=[2.7,3.3],IGNITE=3.5,GO=4.3,RAMP=5,CRUISE=72,LIFT=8.3,ALTITUDE=34,GROUNDED=1.75;
 const START=-(CRUISE*RAMP/2+CRUISE*(INTRO-GO-RAMP));
 const STRIP={from:START-26,length:1024/4.4,width:512/4.4},SEAT={x:0,y:1.05,z:3.2};
 // Tramo recorrido y velocidad con una rampa suave hasta el crucero.
 function roll(t,go){const u=clamp((t-go)/RAMP);return{z:t-go>RAMP?CRUISE*RAMP/2+CRUISE*(t-go-RAMP):CRUISE*RAMP*(u**3-u**4/2),speed:CRUISE*ease(u)};}
 function climb(t,lift,high){const u=span(t,lift,lift+3.9);return{y:lerp(GROUNDED,high,ease(u)),pitch:.34*Math.sin(Math.PI*u)};}
 function intro(t){
  const run=roll(t,GO),up=climb(t,LIFT,ALTITUDE),walk=stride(span(t,...RUN),.12),u=span(t,...HOP),x=lerp(-5,0,ease(span(t,6,11)));
  const lead=t-.12,ahead=roll(lead,GO),free=climb(lead,LIFT,ALTITUDE+4),away=span(t,9.3,INTRO+.4);
  // De la calle de rodaje al costado del avión, por delante de la cámara, y de ahí un salto a la cabina.
  const door={x:-24,z:-8},side={x:-10,z:-1.5};
  return{
   z:START+run.z,speed:run.speed,x,y:up.y,pitch:up.pitch,roll:.05*Math.sin(t*1.3)*span(t,LIFT,LIFT+2)*(1-span(t,11,INTRO)),
   throttle:t<IGNITE?0:clamp(.2+.4*span(t,IGNITE,GO)+.6*span(t,GO,GO+1.4)-.35*span(t,11,INTRO)),
   hero:{visible:t<HOP[1],x:lerp(lerp(door.x,side.x,walk.go),SEAT.x-5,u),y:lerp(0,GROUNDED+SEAT.y,u)+Math.sin(u*Math.PI)*2.1,z:lerp(lerp(door.z,side.z,walk.go),SEAT.z,u),
    vx:u>0?150:walk.pace*200,vy:u>0?lerp(-260,230,u):0,grounded:u<=0,facing:1},
   vega:{visible:away<1,x:lerp(6.2,11,ease(span(t,6,10)))+150*ease(away)**1.35,y:free.y+5*ease(away),z:START+27+ahead.z,
    yaw:.95*ease(span(t,9.2,11.2)),pitch:free.pitch,roll:-.95*Math.sin(Math.PI*span(t,9,12.4)),throttle:lead<IGNITE-.4?0:clamp(.3+span(lead,GO,GO+1))},
   // `near` = 1 es la cámara de persecución; `view` baja de 1 (persecución) a 0 (cenital).
   near:ease(span(t,.3,5.6)),far:{x:11,y:-1.7,back:-6,yaw:-.42,pitch:.02},view:1-ease(span(t,8.7,INTRO-.1)),
   wheels:1-ease(span(t,LIFT+.35,LIFT+1.5)),
   bars:t<INTRO-.7?ease(t/.45):ease((INTRO-t)/.7),hint:t<INTRO-1,done:t>=INTRO};
 }
 // ── Blancos de superficie, sobre agua abierta de la textura: tres antenas y seis baterías.
 const SITES=[['relay',1000,57],['relay',1870,-44],['relay',2750,42],['battery',670,-57],['battery',1260,-46],['battery',1655,38],['battery',2140,44],['battery',2475,4],['battery',3075,-46]]
  .map(([kind,z,x],i)=>({id:kind+i,kind,x,z,hp:kind==='relay'?14:8})).concat(Puerto.guns());
 // ── Final: el Cénit se parte y cae al mar, Cap vira, Vega se pone a su lado y pasan sobre el convoy.
 const ENDING=19.5,CUES={split:1.53,sea:6.6,turn:4.9,straight:8.7,vega:8.2,convoy:13.6,dark:17.6};
 const SPEED=62,LOW=17;
 // Avión en automático: devuelve la pose tras avanzar dt desde la edad t. Sirve para volar y para planear.
 function fly(p,exit,t,dt){
  const C=CUES,turning=span(t,C.turn,C.straight),speed=SPEED*ease(span(t,C.turn-.6,C.turn+1.4)),pass=span(t,C.straight-.4,C.convoy-1.6),leave=span(t,C.convoy+.7,ENDING);
  p.yaw=exit.yaw+exit.turn*ease(turning);
  p.roll=-Math.sign(exit.turn)*.86*Math.sin(Math.PI*turning)**.8+.05*Math.sin(t*1.7)*span(t,C.straight,C.straight+1);
  const y=lerp(lerp(exit.y,LOW,ease(pass)),62,ease(leave)),rise=(y-p.y)/Math.max(dt,1e-4);
  p.y=y;p.pitch+=(clamp(rise/SPEED*.9,-.3,.42)-p.pitch)*(1-Math.exp(-4*dt));
  p.x+=Math.sin(p.yaw)*speed*dt;p.z+=Math.cos(p.yaw)*speed*dt;
  return speed;
 }
 // Elige el viraje que deja el convoy en mar abierto. wet(x,z) dice si hay agua en ese punto.
 const BOATS=[{kind:0,side:17,ahead:0},{kind:1,side:-19,ahead:16},{kind:2,side:20,ahead:42}];
 function plan(player,wet=()=>true){
  const from={x:player.x,z:player.z,y:player.y,yaw:player.yaw,turn:1.9};let best=null;
  for(let k=0;k<24;k++){
   const exit={...from,turn:(k%2?-1:1)*(1.5+Math.floor(k/2)*.13)},p={x:from.x,y:from.y,z:from.z,yaw:from.yaw,pitch:0,roll:0};
   for(let t=0;t<CUES.convoy;t+=1/30)fly(p,exit,t,1/30);
   const f={x:Math.sin(p.yaw),z:Math.cos(p.yaw)},boats=BOATS.map(b=>({kind:b.kind,x:p.x+f.x*b.ahead+f.z*b.side,z:p.z+f.z*b.ahead-f.x*b.side}));
   const score=boats.reduce((n,b)=>n+[[0,0],[13,0],[-13,0],[0,13],[0,-13],[9,9],[-9,-9]].filter(([x,z])=>wet(b.x+x,b.z+z)).length,0);
   if(!best||score>best.score)best={...exit,boats,score};
   if(score===21)break;
  }
  return best;
 }
 function ending(t){
  const C=CUES,near=ease(span(t,C.vega,C.vega+3)),away=ease(span(t,C.convoy+2.2,ENDING));
  return{
   // Inclinación extra de la cámara: sigue la caída de la fortaleza y vuelve al horizonte.
   tilt:-.2*ease(span(t,.5,3.4))*(1-ease(span(t,C.turn-.2,C.turn+1.6))),back:lerp(0,9,ease(span(t,C.turn,C.straight)))+5*away,
   vega:{visible:t>=C.vega,side:lerp(-64,-17,near),ahead:lerp(-46,13,near)+3*Math.sin(t*.9),high:lerp(16,2.4,near)+Math.sin(t*1.3)*.8,roll:-.5*Math.sin(Math.PI*span(t,C.vega,C.vega+3))+(t>C.convoy+.6?.42*Math.sin((t-C.convoy-.6)*5)*(1-span(t,C.convoy+.6,C.convoy+3)):0),throttle:.55},
   flares:t>C.convoy-3.2,bars:ease(t/.7),hint:t>1.2&&t<C.dark-.2,dark:ease(span(t,C.dark,ENDING-.1)),done:t>=ENDING};
 }
 // ── Fractura: trozos de la lámina del Cénit (512×240, núcleo en 244,156) y cómo se separan.
 const SHARDS=[
  {shape:[[0,40],[118,40],[104,96],[128,130],[112,170],[130,240],[0,240]],at:[74,140],v:[-7,-1],spin:-.17,late:0},
  {shape:[[118,40],[186,0],[196,70],[180,112],[202,150],[186,240],[130,240],[112,170],[128,130],[104,96]],at:[160,140],v:[-3,2],spin:.1,late:.35},
  {shape:[[186,0],[318,0],[300,66],[322,108],[298,150],[312,240],[186,240],[202,150],[180,112],[196,70]],at:[248,110],v:[0,0],spin:-.05,late:.7},
  {shape:[[318,0],[392,40],[404,92],[382,132],[398,240],[312,240],[298,150],[322,108],[300,66]],at:[352,140],v:[3,1],spin:-.12,late:.2},
  {shape:[[392,40],[512,40],[512,240],[398,240],[382,132],[404,92]],at:[440,140],v:[7,-2],spin:.2,late:.08}];
 // Pose de cada trozo a la edad T (desde que cae la vida a cero), en unidades del mundo respecto al núcleo.
 function wreck(T,height=60){
  const sink=3.2*ease(T/CUES.split)*Math.min(1,T);
  return SHARDS.map(s=>{const free=Math.max(0,T-CUES.split-s.late),g=2*(height+20)/(CUES.sea-CUES.split-.3)**2;
   return{shape:s.shape,at:s.at,x:s.v[0]*free+1.6*ease(T/3),y:-sink-.5*g*free*free+s.v[1]*free*.5,turn:.09*ease(T/CUES.split)+s.spin*free*(1+.18*free),free};});
 }
 const api={GROUND,INTRO,RUN,HOP,IGNITE,GO,LIFT,CRUISE,ALTITUDE,GROUNDED,START,STRIP,SEAT,SITES,ENDING,CUES,SHARDS,intro,fly,plan,ending,wreck,span,ease,lerp,clamp};
 if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ArcadeCenitStage=api;
})(typeof window!=='undefined'?window:globalThis);
