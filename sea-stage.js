(function(root){
 'use strict';
 // Puesta en escena de la misión 05: guion puro de la zambullida, la esclusa y la salida.
 // Cada tramo es un solo plano, sin rótulos a pantalla completa ni saltos: quien llama le da
 // la edad de la escena y recibe dónde está cada cosa. El dibujo vive en sea-renderer.js.
 const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),lerp=(a,b,u)=>a+(b-a)*u,ease=u=>{u=clamp(u);return u*u*(3-2*u);};
 const INTRO=5,SEAL=2.6,AIRLOCK=5.6,ENDING=14;
 // Centro de la esclusa del casco, y la caja del lote 11 dentro de la cámara.
 const HATCH={x:18880,y:2907},LOCKER={x:842,stop:780},LEAKS=[253,707];

 // Zambullida: entra por arriba envuelto en burbujas, frena y queda flotando donde empieza a jugar.
 // El mini tanque llega con las orugas y se pliega en submarino mientras se hunde.
 function intro(t,p,top=-90){
  const u=clamp((t-.35)/3.7),fall=1-Math.pow(1-u,2.6),drift=1-Math.pow(1-u,1.7),settle=Math.sin(clamp((t-3.2)/1.8)*Math.PI)*5;
  return{x:lerp(p.x-170,p.x,drift),y:lerp(top,p.y,fall)+settle,pitch:.95*Math.pow(1-u,1.25),visible:t>.35,
   morph:clamp((t-1.15)/1.7),wake:clamp((1-u)*1.6),bars:t<INTRO-.6?ease(t/.5):ease((INTRO-t)/.6),hint:t<INTRO-1.1,done:t>=INTRO};
 }
 // Esclusa: nada hasta la puerta, la rueda gira, entra y se cierra detrás. El iris tapa el
 // cambio de escenario y, al abrirse, el agua ya está bajando dentro del submarino.
 function airlock(t,from=HATCH,lift=21){
  const reach=ease(t/1.45),into=ease((t-1.45)/.7),inside=t>=SEAL;
  return{inside,x:lerp(from.x,HATCH.x,reach),y:lerp(from.y,HATCH.y+lift,reach),scale:1-.5*into,visible:into<1,
   // 0 cerrada · 1 abierta; la rueda gira en el primer tercio.
   door:t<2?ease((t-.35)/1):1-ease((t-2.05)/.45),iris:inside?ease((t-SEAL)/.7):1-ease((t-2.15)/.4),
   water:inside?1-ease((t-SEAL-.35)/2.1):1,bars:t<AIRLOCK-.5?ease(t/.4):ease((AIRLOCK-t)/.5),hint:t<AIRLOCK-1,done:t>=AIRLOCK};
 }
 // Salida: el Capitán cae y el casco cede. El cazador cruza la cámara, abre la caja 11, la
 // dosis lo convierte en Luchador y, cuando el agua lo cubre, sale nadando por donde entró.
 const CUES={leak:1.4,walk:1.7,reach:3.95,open:4.3,serum:4.9,changed:6.1,turn:8,swim:8.5,out:12.4,dark:12.9};
 const FORMS=['tank','fighter','robot','soldier','zombie','wolf'];
 // Altura del agua sobre el piso de la cámara, en píxeles.
 function flood(t){return Math.max(0,24*ease((t-1.8)/4.6)+450*ease((t-7.4)/5.2));}
 function ending(t,from={x:200,form:'soldier',facing:1}){
  const C=CUES,own=from.form==='fighter',after=t>=C.changed,changing=!own&&t>=C.serum&&t<C.changed;
  const span=C.reach-C.walk,u=clamp((t-C.walk)/span),dist=LOCKER.stop-from.x;
  // Arranca y frena en un quinto del camino: en medio va a paso firme.
  const ramp=.2,vmax=1/(1-ramp),go=u<ramp?vmax*u*u/(2*ramp):u>1-ramp?1-vmax*(1-u)**2/(2*ramp):vmax*(u-ramp/2);
  const speed=u<=0||u>=1?0:vmax*Math.min(1,u/ramp,(1-u)/ramp)/span;
  const swim=clamp((t-C.swim)/(C.out-C.swim)),swimming=t>=C.swim,away=swim*swim*(1.6-.6*swim);
  const hero={form:after||own?'fighter':from.form,x:lerp(from.x,LOCKER.stop,go)-away*960,y:0,vx:dist*speed,travel:Math.abs(dist)*go,
   facing:t>=C.turn?-1:u>0&&u<1?Math.sign(dist)||1:t<C.walk?from.facing||1:1,crouching:t>=C.reach&&t<C.serum-.1,
   pose:t>=C.changed+.15&&t<C.turn-.2,swimming,visible:t<C.out,pitch:swimming?-.26*Math.sin(clamp((t-C.swim)/2.2)*Math.PI):0};
  if(swimming)hero.y=-150*ease((t-C.swim)/2.6);
  if(changing&&FORMS.includes(from.form)){hero.form='fighter';hero.transformFrom=from.form;hero.transform=1.2*(1-(t-C.serum)/(C.changed-C.serum));}
  // El héroe no tiene hoja de transición: cambia bajo el destello de la dosis.
  else if(changing&&t>(C.serum+C.changed)/2)hero.form='fighter';
  return{hero,captain:t,opened:t>=C.open,glow:clamp((t-C.open)/.35)*(1-ease((t-C.serum)/1.2)),
   flash:t<C.serum?0:Math.max(0,1-Math.abs(t-(C.serum+C.changed)/2)/.5),water:flood(t),leak:ease((t-C.leak)/.5),
   bars:ease(t/.6),hint:t>1&&t<C.dark,reward:t>=C.changed,dark:ease((t-C.dark)/(ENDING-C.dark-.1)),done:t>=ENDING};
 }
 const api={INTRO,SEAL,AIRLOCK,ENDING,HATCH,LOCKER,LEAKS,CUES,intro,airlock,ending,flood};
 if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ArcadeSeaStage=api;
})(typeof window!=='undefined'?window:globalThis);
