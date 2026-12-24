(function(root){
 'use strict';
 // Puesta en escena de la misión 07: guion puro de la llegada al casco, del paso por cada
 // esclusa y de la salida del núcleo. Cada tramo es un solo plano: quien llama le da la edad
 // de la escena y recibe dónde está cada cosa. El dibujo vive en space-renderer.js.
 const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),lerp=(a,b,u)=>a+(b-a)*u,ease=u=>{u=clamp(u);return u*u*(3-2*u);};
 const span=(t,a,b)=>clamp((t-a)/(b-a));
 const INTRO=6.2,TRAVEL=2.6,ENDING=15.6,FLOOR=472,HELI=.62;
 // El casco queda justo encima del núcleo: su cubierta cae 142 px por encima del techo.
 const DECK=-142,RISE=DECK-FLOOR,HULL={x:894};
 const TANKS={floor:1,x:2500,base:466,slots:[{x:2300,kind:0},{x:2410,kind:1},{x:2590,kind:3},{x:2700,kind:2}]};
 // Paso firme: arranca y frena en un quinto del camino. Devuelve avance y velocidad (0 a 1).
 function stride(u,ramp=.2){
  const top=1/(1-ramp);if(u<=0||u>=1)return{go:clamp(u),pace:0};
  const go=u<ramp?top*u*u/(2*ramp):u>1-ramp?1-top*(1-u)**2/(2*ramp):top*(u-ramp/2);
  return{go,pace:top*Math.min(1,u/ramp,(1-u)/ramp)};
 }
 // ── Entrada: la cámara vuelve por el casco, con la Tierra detrás, hasta el haz por el que
 // sube Vega. El cazador salta a la cubierta y el helicóptero se retira.
 const PAN=1240,LIFT=[1.5,3.9],HOP=[4.2,4.72],AWAY=[4.85,6.2],HOVER=FLOOR-66;
 function intro(t,x=140,home=0){
  const up=ease(span(t,...LIFT)),u=span(t,...HOP),gone=span(t,...AWAY),hop=ease(u);
  const heli={visible:t>LIFT[0]&&gone<1,x:x+4-760*Math.pow(gone,2),y:HOVER+300*(1-up)-150*ease(gone)+Math.sin(t*2.1)*1.6*up,
   tilt:-.13*ease(gone*2.4),loud:.1+.3*up*(1-gone)};
  const hero={x:x,y:u>0?lerp(HOVER,FLOOR,u*u)-Math.sin(u*Math.PI)*10:heli.y,vx:0,vy:u>0&&u<1?120:0,facing:1,grounded:u>=1,hop,aboard:u<=0,visible:t>LIFT[0]};
  return{camera:lerp(PAN+home,home,ease(span(t,.3,3.7))),hero,heli,beam:ease(t/.6)*(1-ease(span(t,4.5,5.5))),
   bars:t<INTRO-.55?ease(t/.45):ease((INTRO-t)/.55),hint:t<INTRO-1,done:t>=INTRO};
 }
 // ── Esclusa: las hojas se cierran delante de quien entra, la cámara cruza el mamparo y la
 // puerta de la sala siguiente se abre. `pan` va de una sala (0) a la otra (1).
 const SWITCH=1.3;
 function crossing(t){
  const shut=ease(span(t,.3,.72)),open=ease(span(t,1.85,2.35));
  return{step:ease(span(t,0,.3)),exit:1-shut,entry:open,pan:ease(span(t,.7,1.9)),dim:t<SWITCH?ease(span(t,.05,.6)):1-open,done:t>=TRAVEL};
 }
 // ── Salida: el Soberano se deshace, lo que latía dentro entra en el cazador, la nave se
 // queda sin energía y el último haz lo sube por la escotilla hasta donde espera Vega.
 const CUES={burst:.9,pulse:2.1,take:3.6,fail:4,run:4.7,beam:5.5,lift:6.3,deck:8.9,step:9,off:9.5,heli:7.4,hover:9.7,dash:9.7,hop:10.55,board:10.95,away:11.3,dark:14.6};
 const HATCH={x:480,cell:190},PICK=700,LAND=HATCH.x+78;
 function heli(t){
  const C=CUES,down=ease(span(t,C.heli,C.hover)),u=span(t,C.away,C.dark+.6),go=ease(u);
  // Entra por la izquierda con el morro hacia la Tierra y se aleja hacia ella.
  return{visible:t>C.heli,x:PICK-600*(1-down)+lerp(0,146,go)-70*Math.sin(u*Math.PI),y:DECK-26-260*(1-down)-lerp(0,232,go)+Math.sin(t*2.1)*1.8*(1-go),
   scale:lerp(HELI,.13,Math.pow(go,.8)),tilt:(1-down)*Math.min(1,down*6)*.1+.1*Math.sin(Math.min(1,u*2)*Math.PI),light:down*(1-ease(u*3)),loud:.06+.34*down*(1-u*.85)};
 }
 function ending(t,from={x:350,y:FLOOR,facing:1},boss=740){
  const C=CUES,ship=heli(t),drop=FLOOR-(from.y??FLOOR),fall=drop>0?clamp(t/Math.sqrt(drop/720)):1;
  const hero={x:from.x,y:FLOOR-drop*(1-fall*fall),vx:0,vy:fall<1?180:0,facing:boss>=from.x?1:-1,grounded:fall===1,floating:false,hop:0,aboard:t>=C.board};
  const go=(a,b,t0,t1)=>{const wide=t1-t0,{go,pace}=stride((t-t0)/wide);hero.x=lerp(a,b,go);hero.vx=(b-a)*pace/wide;if(pace>0&&Math.abs(b-a)>3)hero.facing=Math.sign(b-a);};
  const rise=ease(span(t,C.lift,C.deck));
  if(t>=C.run&&t<C.lift)go(from.x,HATCH.x,C.run,C.beam+.6);
  if(t>=C.lift){hero.x=HATCH.x;hero.facing=1;hero.y=lerp(FLOOR,DECK-16,rise);hero.floating=t<C.off;hero.grounded=false;}
  if(t>=C.step){const u=span(t,C.step,C.off);hero.x=lerp(HATCH.x,LAND,ease(u));hero.y=lerp(DECK-16,DECK,u*u)-Math.sin(u*Math.PI)*16;hero.grounded=u===1;}
  if(t>=C.dash){go(LAND,PICK,C.dash,C.hop);hero.y=DECK;hero.grounded=true;}
  if(t>=C.hop){const u=hero.hop=span(t,C.hop,C.board);hero.x=PICK;hero.y=lerp(DECK,ship.y,ease(u))-Math.sin(u*Math.PI)*12;hero.grounded=u===0;hero.vx=0;}
  if(hero.aboard){hero.x=ship.x;hero.y=ship.y;}
  const fly=span(t,C.pulse,C.take);
  return{hero,heli:ship,camera:{x:0,y:lerp(0,RISE,ease(span(t,C.lift+.15,C.deck+.1)))},
   // El pulso sale del núcleo abierto del Soberano y termina en el pecho del cazador.
   orb:t>=C.pulse&&t<C.take+.5?{go:ease(fly),glow:t<C.take?1:1-span(t,C.take,C.take+.5)}:null,charge:ease(span(t,C.take-.1,C.take+.2))*(1-ease(span(t,C.take+.6,C.run+1))),
   power:1-ease(span(t,C.fail,C.fail+1.3)),alarm:ease(span(t,C.fail+.4,C.fail+1.4)),hatch:ease(span(t,C.beam-.4,C.beam+.35)),
   beam:ease(span(t,C.beam,C.beam+.4))*(1-ease(span(t,C.off,C.off+.5))),ruin:ease(span(t,C.lift+1,ENDING-1)),
   bars:ease(t/.6),hint:t>1&&t<C.dark-.2,dark:ease(span(t,C.dark,ENDING-.1)),done:t>=ENDING};
 }
 const api={INTRO,TRAVEL,SWITCH,ENDING,FLOOR,DECK,RISE,HULL,HELI,TANKS,HATCH,PICK,LAND,CUES,PAN,HOP,LIFT,AWAY,stride,intro,crossing,heli,ending};
 if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ArcadeSpaceStage=api;
})(typeof window!=='undefined'?window:globalThis);
