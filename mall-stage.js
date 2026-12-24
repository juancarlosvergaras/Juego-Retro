(function(root){
 'use strict';
 // Puesta en escena de la misión 06: guion puro de la entrada por el atrio y de la salida
 // por la azotea. Cada tramo es un solo plano: quien llama le da la edad de la escena y
 // recibe dónde está cada cosa. El dibujo vive en mall-renderer.js.
 const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),lerp=(a,b,u)=>a+(b-a)*u,ease=u=>{u=clamp(u);return u*u*(3-2*u);};
 const INTRO=5.6,ENDING=14.4,FLOOR=472;
 // Arcos de seguridad: uno al llegar a cada planta. `x` es el borde izquierdo de su celda y
 // `gate`, el punto en que reconoce a quien pasa entre sus postes.
 const ARCHES=[{x:10,gate:72},{x:196,gate:258},{x:196,gate:258}],SCAN=.55;
 // Azotea: la antena con su pupitre, la caja del lote 12 y el punto donde recoge Vega.
 const ANTENNA={x:250,base:463,mast:338,top:80,lever:316},CRATE={x:440,base:461,width:104},PICK=556,HELI=.62,SILL=FLOOR-24;
 const SHOWCASE={floor:1,x:2360,base:465};

 // Paso firme: arranca y frena en un quinto del camino. Devuelve avance y velocidad (0 a 1).
 function stride(u,ramp=.2){
  const top=1/(1-ramp);if(u<=0||u>=1)return{go:clamp(u),pace:0};
  const go=u<ramp?top*u*u/(2*ramp):u>1-ramp?1-top*(1-u)**2/(2*ramp):top*(u-ramp/2);
  return{go,pace:top*Math.min(1,u/ramp,(1-u)/ramp)};
 }
 // Entrada: la cámara recorre el atrio lleno de gente, vuelve hasta la puerta y encuentra al
 // cazador justo cuando cruza el arco, que lo reconoce y se enciende en rojo.
 const PAN=1180,WALK=[2.7,5];
 function intro(t,x=140,home=0){
  const from=-44,span=WALK[1]-WALK[0],{go,pace}=stride((t-WALK[0])/span,.12);
  return{camera:lerp(PAN,home,ease((t-.35)/3.75)),hero:{x:lerp(from,x,go),vx:(x-from)*pace/span,facing:1,visible:t>WALK[0]},
   bars:t<INTRO-.55?ease(t/.45):ease((INTRO-t)/.55),hint:t<INTRO-1,done:t>=INTRO};
 }
 // Edad de la lectura → cuadro del arco. Sin lectura parpadea en verde.
 function arch(age,time=0){
  if(!(age>=0))return Math.floor(time*1.6)%2;
  if(age<SCAN)return 2+Math.min(3,Math.floor(age/SCAN*4));
  return Math.floor(time*(age<5?5:1.2))%2?7:6;
 }
 // Salida: el Coloso se hunde tras la cornisa, el cazador baja la palanca, la antena muere
 // y Vega lo recoge sin que la cámara deje la azotea.
 const CUES={crack:.35,sink:1.8,walk:2.4,reach:4.7,pull:5.15,dead:5.75,heli:6.1,hover:8.7,run:8.85,hop:10.15,board:10.6,away:10.9,dark:13.7};
 function antenna(t,time=0){
  if(!(t>=CUES.pull))return Math.floor(time*5)%4;
  if(t<CUES.dead)return 4+Math.floor(t*14)%2;
  return t<CUES.dead+2.6&&Math.floor(t*3)%2?7:6;
 }
 function heli(t){
  const C=CUES,down=ease((t-C.heli)/(C.hover-C.heli)),u=clamp((t-C.away)/3.1),rise=ease(u*1.35);
  // Entra por la derecha con el morro al frente y se marcha por encima de la antena.
  return{visible:t>C.heli&&u<1,x:PICK+640*(1-down)-820*Math.pow(u,2.5),y:SILL-300*(1-down)-560*rise+Math.sin(t*2.1)*1.8,
   tilt:(1-down)*Math.min(1,down*6)*.11-(.15*ease(u*2.4)),light:down*(1-ease(u*3)),loud:.08+.32*down*(1-u*.7)};
 }
 function ending(t,from={x:400,y:FLOOR,facing:1}){
  const C=CUES,ship=heli(t),drop=FLOOR-(from.y??FLOOR),fall=drop>0?clamp(t/Math.sqrt(drop/720)):1;
  const hero={x:from.x,y:FLOOR-drop*(1-fall*fall),vx:0,vy:fall<1?180:0,facing:from.facing||1,grounded:fall===1,hop:0,aboard:t>=C.board,visible:true};
  const go=(a,b,t0,t1)=>{const span=t1-t0,{go,pace}=stride((t-t0)/span);hero.x=lerp(a,b,go);hero.vx=(b-a)*pace/span;if(pace>0&&Math.abs(b-a)>3)hero.facing=Math.sign(b-a);};
  if(t>=C.walk&&t<C.run)go(from.x,ANTENNA.lever,C.walk,C.reach);
  if(t>=C.reach&&t<C.dead+.5)hero.facing=-1;else if(t>=C.dead+.5&&t<C.run)hero.facing=1;
  if(t>=C.run)go(ANTENNA.lever,PICK,C.run,C.hop);
  if(t>=C.hop){const u=hero.hop=clamp((t-C.hop)/(C.board-C.hop));hero.x=PICK;hero.y=lerp(FLOOR,ship.y,ease(u))-Math.sin(u*Math.PI)*12;hero.grounded=u===0;hero.facing=1;hero.vx=0;}
  if(hero.aboard){hero.x=ship.x;hero.y=ship.y;}
  return{hero,heli:ship,pull:t>=C.reach&&t<C.dead+.15,signal:1-ease((t-C.pull)/(C.dead-C.pull)),
   // Polvo y cascotes en la cornisa mientras el gigante se hunde.
   dust:ease((t-C.sink)/.5)*(1-ease((t-C.sink-2.6)/1.4)),bars:ease(t/.6),hint:t>1&&t<C.dark-.2,
   dark:ease((t-C.dark)/(ENDING-C.dark-.1)),done:t>=ENDING};
 }
 const api={INTRO,ENDING,FLOOR,ARCHES,SCAN,ANTENNA,CRATE,PICK,HELI,SILL,SHOWCASE,CUES,WALK,stride,intro,arch,antenna,heli,ending};
 if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ArcadeMallStage=api;
})(typeof window!=='undefined'?window:globalThis);
