(function(root){
  let sheet=null;
  const passengers={};
  function setPassengerSprites(soldier,soldierFrame,wolf,wolfFrame){
    passengers.soldier={image:soldier,frame:soldierFrame,height:46};
    passengers.wolf={image:wolf,frame:wolfFrame,height:60};
  }
  function setPassengerSprite(form,portrait,height){if(portrait)passengers[form]={image:portrait.image,frame:portrait.frame,height};}
  function setSpriteSheet(image){sheet=image;}
  const heli=()=>(typeof module!=='undefined'&&module.exports?require('./helicopter-atlas'):root).ArcadeHelicopter;
  function ready(e,powers){return !!e.finalWon&&!e.extraction&&!e.pickup&&e.finalBoss.death<=0&&!(powers.beams||[]).length;}
  function updateCamera(camera,s,p,view,dt){
    const x=Math.max(0,Math.min(Math.max(0,729-view.width),s.pickX-view.width*.5)),y=s.ground-Math.min(320,view.height-22);
    const blend=1-Math.exp(-3*Math.max(0,dt));
    camera.x+=(x-camera.x)*blend;camera.y+=(y-camera.y)*blend;
    return camera;
  }
  // El helicóptero baja hasta quedarse a un palmo de la azotea y espera ahí, con la puerta abierta, lo que haga falta.
  // CABIN: del suelo de la azotea al de la cabina. SILL: del centro del aparato al de la puerta.
  const ARRIVE=2.6,CABIN=42,SILL=-34,ROOF=-140,PICK=400,HOP=.46;
  function hover(ground=ROOF,pickX=PICK){return{t:0,x:-220,y:ground-CABIN-17-190,pickX,ground,doorX:pickX+SILL,tilt:0,door:0,ready:false};}
  function settleDown(s,dt){
    // Llega desde la izquierda perdiendo altura y velocidad a la vez, y se queda clavado en el punto.
    s.t+=dt;const left=Math.pow(1-Math.min(1,s.t/ARRIVE),3);
    s.x=s.pickX-(s.pickX+220)*left;s.y=s.ground-CABIN-17-190*left;s.tilt=-.09*Math.sin(Math.PI*Math.min(1,s.t/ARRIVE));s.ready=s.t>=ARRIVE;return s;
  }
  /** A qué distancia de la puerta está el cazador; Infinity si no pisa la azotea. */
  function reach(s,p){return s.ready&&p.grounded&&Math.abs(p.y-s.ground)<4&&!p.ladder&&!p.rope&&!p.burrow&&!(p.transform>0)?Math.abs(p.x-s.doorX):Infinity;}
  function create(p,from=null){
    const s={...(from||{...hover(),t:ARRIVE,x:PICK,y:ROOF-CABIN-17}),boarded:false,done:false,form:p.form||'soldier',phase:'walk',startX:p.x,startY:p.y,age:0};
    s.landTime=Math.max(0,(s.ground-p.y)/240);s.walkTime=Math.abs(s.doorX-p.x)/120;s.hopAt=s.landTime+s.walkTime;s.boardAt=s.hopAt+HOP;return s;
  }
  // El combate ya no se actualiza durante el rescate: nada de él debe quedar congelado en el personaje.
  function settle(p){p.wolfAttack=null;p.wolfQueued=null;p.wolfChain=null;p.ram=null;p.sprinting=false;p.zombiePose=0;p.burrow=null;p.emerging=0;p.cloak=0;}
  function update(s,p,dt){
    settle(p);p.heroFlight=false;
    s.age+=dt;p.anim+=dt;p.vx=0;p.vy=0;p.rope=null;p.ladder=null;p.jetpack=false;p.claw=0;p.kick=0;p.transform=0;p.hurt=0;p.landing=0;p.slide=0;p.idleGesture=false;p.rescueGrip=false;p.grounded=true;
    s.t+=dt;const floor=s.ground-CABIN;
    if(s.age<s.landTime){s.phase='land';p.y=s.startY+(s.ground-s.startY)*s.age/s.landTime;p.grounded=false;p.vy=240;}
    else if(s.age<s.hopAt){
      const u=(s.age-s.landTime)/(s.walkTime||1),dir=Math.sign(s.doorX-s.startX)||1;
      s.phase='walk';p.x=s.startX+(s.doorX-s.startX)*u;p.y=s.ground;p.vx=dir*120;p.facing=dir;p.walkCycle=(p.walkCycle||0)+120*dt/52;
    }else if(s.age<s.boardAt){
      const u=(s.age-s.hopAt)/HOP;s.phase='hop';p.grounded=false;p.facing=1;p.x=s.doorX;p.y=s.ground-CABIN*u-4*20*u*(1-u);p.vy=u<.6?-160:60;
    }else{
      s.boarded=true;const aboard=s.age-s.boardAt;s.door=Math.max(s.door||0,Math.min(1,aboard/1.1));s.phase=s.door<1?'close':aboard<1.4?'latch':'depart';
      const t=Math.max(0,aboard-1.4),rise=Math.min(1,t/1.3);s.x=s.pickX+Math.max(0,t-.5)**2*60;s.y=floor-17-rise*rise*(3-2*rise)*74-t*t*11;s.tilt=.11*Math.min(1,Math.max(0,t-.5)/1.1);p.x=s.x+SILL;p.y=s.y+17;
      if(t>3.6&&s.x>1040)s.done=true;
    }
  }
  function draw(ctx,s){
    if(s.done)return;
    // Polvo que levanta el rotor mientras está a ras de suelo.
    const low=Math.max(0,1-(s.ground-CABIN-17-s.y)/90);
    if(low>0)for(let i=0;i<18;i++){const u=(s.t*.9+i*.137)%1,d=i%2?1:-1,x=s.x+d*(40+u*230),r=2+u*5;ctx.fillStyle='rgba(176,170,160,'+(.26*low*(1-u)).toFixed(3)+')';ctx.beginPath();ctx.ellipse(Math.round(x),s.ground-2-u*7,r*1.7,r*.7,0,0,7);ctx.fill();}
    const x=Math.round(s.x),y=Math.round(s.y+heli().sway(s.t)*(low>0?.5:1));
    ctx.save();ctx.translate(x,y);
    if(sheet){
      const scale=.9,progress=Math.max(0,Math.min(1,s.door||0)),passenger=passengers[s.form||'soldier'];
      heli().draw(ctx,sheet,0,17,scale,s.t,{door:progress,tilt:s.tilt||0,passenger:s.boarded&&passenger?c=>{
        // Un personaje de verdad entra en la cabina: nunca un bloque claro que parezca otra puerta.
        const [dx,dy,dw,dh]=heli().DOOR,pf=passenger.frame,ps=passenger.height/pf[3]/scale;
        const enter=Math.min(1,Math.max(0,(s.age-s.boardAt)/.35||0)),px=dx+dw*.5+enter*3/scale,feet=dy+dh-2;
        c.drawImage(passenger.image,...pf,px-pf[2]*ps/2,feet-pf[3]*ps,pf[2]*ps,pf[3]*ps);
      }:null});
    }
    ctx.restore();
  }
  function drawFlyby(ctx,x,y,width,t){
    // (x, y) es el centro del aparato: el mismo casco siempre, con el morro algo bajo como en crucero.
    if(sheet)heli().draw(ctx,sheet,x,y,width/504,t,{anchor:[252,105],tilt:.03});
  }
  const api={ARRIVE,CABIN,hover,settleDown,reach,ready,create,update,updateCamera,draw,drawFlyby,setSpriteSheet,setPassengerSprites,setPassengerSprite};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ArcadeExtraction=api;
})(typeof window!=='undefined'?window:globalThis);
