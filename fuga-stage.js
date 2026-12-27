(function(root){
  'use strict';
  // Puesta en escena de Fuga del Sol, dentro del propio motor de carretera. La llegada empieza en
  // el mirador y entrega el volante sin corte: en t = INTRO la cámara y los coches están donde
  // empieza la partida. El final frena los dos coches desde donde estén al caer el coupé.
  // Las funciones de tiempo son puras; el reparto (`cast`) solo dibuja lo que ellas dicen.
  const node=typeof module!=='undefined'&&module.exports;
  const Road=node?require('./fuga'):root.FugaRoad,Combat=node?require('./fuga-combat'):root.FugaCombat;
  const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),span=(t,a,b)=>clamp((t-a)/(b-a)),lerp=(a,b,u)=>a+(b-a)*u;
  const ease=u=>{u=clamp(u);return u*u*(3-2*u);};
  // ── Llegada ──
  const INTRO=11.4,PASS=2.4,RUN=[3.1,4.35],HOP=[4.35,4.9],IGNITE=5.1,GO=5.5,CRUISE=62,LAUNCH=INTRO-GO;
  const PARK={x:6.5,z:-CRUISE*LAUNCH/2},SPOT={x:PARK.x+3.1,z:PARK.z-.3},DOOR=PARK.x+1.45;
  const fled=t=>{const u=t-PASS,d=INTRO-PASS;return PARK.z+(u<0?70*u:70*u-14/(2*d)*u*u);};
  const pace=t=>t<PASS?70:70-14*(t-PASS)/(INTRO-PASS);
  function intro(t){
    const u=span(t,GO,INTRO),z=PARK.z+CRUISE*LAUNCH/2*u*u,merge=ease(span(u,.14,.74)),k=ease(span(t,GO+.2,INTRO-.9));
    const run=span(t,...RUN),hop=span(t,...HOP),near=ease(span(t,0,3.2)),shot={z:PARK.z+lerp(.4,2.3,near),x:lerp(8.1,7.3,near)};
    return{
      car:{z,x:PARK.x*(1-merge),speed:CRUISE*u,slip:-.44*Math.sin(Math.PI*span(u,.02,.36)),dip:t>HOP[1]?5*Math.exp(-(t-HOP[1])*7)*Math.cos((t-HOP[1])*22):0,rumble:t>IGNITE&&t<GO+.4},
      boss:{z:fled(t),speed:pace(t),x:lerp(-2.6,0,ease(span(t,PASS+3,INTRO)))},
      // Cap mira el mar, oye el motor, corre a la puerta y salta dentro.
      hero:{calm:t<PASS-.1,look:t>.9,time:t,visible:hop<1,x:lerp(lerp(SPOT.x,DOOR,ease(run)*.4+run*.6),PARK.x+.35,hop),z:SPOT.z,h:lerp(0,.55,hop)+Math.sin(Math.PI*hop)*.75,facing:t<PASS-.55?1:-1,vx:hop>0?-120:run>0&&run<1?-190:0,vy:hop>0?lerp(-240,200,hop):0,grounded:hop<=0},
      view:{z:lerp(shot.z,z,k),x:lerp(shot.x,PARK.x*(1-merge)*.76,k),lift:lerp(lerp(.62,.5,near),1,k),horizon:lerp(lerp(222,236,near),200,k)},
      bars:t<INTRO-.7?ease(t/.45):ease((INTRO-t)/.7),hint:t<INTRO-1,dark:1-span(t,0,.4),done:t>=INTRO};
  }
  // ── Final ──
  // Prepara la frenada: dónde acaba cada coche y cuánto tarda, sin tirones desde la velocidad real.
  function plan(s){
    const vb=Math.max(26,s.boss.speed),v=Math.max(30,s.speed);let far=Math.max(62,vb*1.75);
    const blocked=z=>s.posts.some(p=>p.z>z-24&&p.z<z+34&&p.hitAt===null);
    while(blocked(s.boss.z+far))far+=16;
    const stop=s.boss.z+far,go=Math.max(36,stop-15.5-s.z);
    return{z:s.z,x:s.x,v,slip:s.slip,go,rest:Math.min(6,2*go/v),boss:{z:s.boss.z,x:s.boss.x,v:vb,go:far,rest:Math.min(6,2*far/vb)},stop,lane:2.2,hero:-2.6};
  }
  // Hermite de velocidad inicial v a cero: recorre `go` metros en `rest` segundos.
  function brake(t,v,go,rest){const u=clamp(t/rest),m=Math.min(3*go,v*rest);return{d:go*(3*u*u-2*u*u*u)+m*(u**3-2*u*u+u),speed:Math.max(0,(go*(6*u-6*u*u)+m*(3*u*u-4*u+1))/rest)};}
  function cues(q){const halt=Math.max(q.rest,q.boss.rest);return{halt,out:halt+.7,walk:halt+1.5,arrive:halt+3.1,offer:halt+10.4,give:halt+11.9,lift:halt+12.9,cloak:halt+14.4,back:halt+17,vega:halt+5.6,dark:halt+21,end:halt+22.4};}
  function ending(t,q){
    const c=cues(q),me=brake(t,q.v,q.go,q.rest),it=brake(t,q.boss.v,q.boss.go,q.boss.rest),k=ease(span(t,q.rest-.7,q.rest+1.9)),x=lerp(q.x,q.hero,ease(span(t,.2,q.rest*.8)));
    const walk=span(t,c.walk,c.arrive),out=span(t,c.out,c.out+1.1),held=t>c.give+.25;
    const hero={x:lerp(-8.6,q.lane-3.9,walk*.7+ease(walk)*.3),z:q.stop-.7};
    const clerk={x:lerp(q.lane-.7,q.lane-2.2,ease(out)),z:q.stop-.7,visible:t>c.out,row:out<1?2:1,frame:out<1?Math.floor(t*11)%8:t<c.offer?t<c.arrive-.4?1:2+Math.floor(t*2.2)%2:t<c.lift+.8?4+Number(t>c.offer+.25):Math.max(0,3-Math.floor((t-c.lift-.8)*5)),facing:-1,shiver:t<c.offer?1:0};
    return{cues:c,car:{z:q.z+me.d,x,speed:me.speed,slip:lerp(q.slip,.56,ease(span(t,.15,.9)))*(1-.12*span(t,q.rest-.5,q.rest))},
      boss:{z:q.boss.z+it.d,speed:it.speed,x:lerp(q.boss.x,q.lane,ease(span(t,0,q.boss.rest*.8)))+Math.sin(t*7)*.5*(1-span(t,0,q.boss.rest))},
      hero:{calm:true,time:t,look:t<c.offer,walk:walk>0&&walk<1?(walk*.7+ease(walk)*.3)*(q.lane+4.7)*25.8:null,visible:t>c.walk,...hero,vx:walk>0&&walk<1?115:0,vy:0,grounded:true,facing:1},clerk,
      // El Notario sale del coche con el módulo en la mano y se lo entrega a Cap: nunca queda en el aire.
      module:{visible:t>c.out,by:held?'hero':'clerk',raise:ease(span(t,c.lift-.2,c.cloak)),open:span(t,c.lift-.2,c.lift+.9)*(1-span(t,c.back,c.back+.8)),glow:.35+.65*span(t,c.lift,c.lift+1)*(1-.6*span(t,c.back,c.back+.8))},
      vega:{visible:t>c.vega,x:lerp(-27,-5.5,ease(span(t,c.vega,c.vega+4)))+Math.sin(t*.9)*.35,z:q.stop+15,h:lerp(12.5,7.6,ease(span(t,c.vega,c.vega+4)))+Math.sin(t*1.7)*.22,beam:span(t,c.vega+3,c.vega+4.4)},
      view:{z:lerp(q.z+me.d,q.stop-1.4,k),x:lerp(x*.76,q.lane-2.6,k),lift:lerp(1,.62,k),horizon:lerp(200,250,k)},
      talk:t-c.halt,bars:ease(t/.7),hint:t>1.2&&t<c.dark-.2,dark:ease(span(t,c.dark,c.end-.15)),done:t>=c.end};
  }
  // ── Del guion al estado de la carretera ──
  function skid(s){
    if(Math.abs(s.slip)>.11&&s.speed>3){const last=s.skids.at(-1);if(!s.marking||!last||s.z-last.z>=.54){s.skids.push({x:s.x,z:s.z,yaw:s.slip,join:s.marking});s.marking=true;}}else s.marking=false;
    while(s.skids.length&&s.skids[0].z<s.z-40)s.skids.shift();
  }
  function applyIntro(s,t,dt=0){
    const v=intro(t);s.age+=dt;
    if(!s.staged){s.staged=true;Road.populate(s);for(const n of s.cars)n.home=n.z;}
    for(const n of s.cars)n.z=n.home-n.speed*(INTRO-t);
    Object.assign(s,{z:v.car.z,x:v.car.x,speed:v.car.speed,slip:v.car.slip,vx:0,boost:false,bob:v.car.dip+(v.car.rumble?Math.sin(s.age*70)*1.2:0)});
    Object.assign(s.boss,{z:v.boss.z,x:v.boss.x,speed:v.boss.speed,vx:0});s.view=v.view;skid(s);
    return v;
  }
  function handOver(s){
    applyIntro(s,INTRO);Object.assign(s,{view:null,extras:null,bob:0,slip:0,mode:'race',time:0,banner:2.4,speed:CRUISE,x:0});
    for(const n of s.cars)delete n.home;s.events=[];return s;
  }
  function beginEnding(s){
    const q=plan(s);Object.assign(s,{shots:[],bolts:[],rockets:[],grenades:[],drops:[],hazards:[],boost:false,driftSide:0,shake:0,locked:null});
    s.boss.hp=0;s.boss.down=true;s.boss.cloak=0;s.cars=s.cars.filter(n=>n.crash||n.z>s.boss.z+24);
    for(const n of s.cars)if(!n.crash)n.speed=Math.max(n.speed,58);
    return q;
  }
  function applyEnding(s,t,q,dt=0){
    const v=ending(t,q);s.age+=dt;Combat.settle(s,dt);
    Object.assign(s,{z:v.car.z,x:v.car.x,speed:v.car.speed,slip:v.car.slip,vx:0,braking:t<q.rest,shake:Math.max(0,s.shake-dt)});
    Object.assign(s.boss,{z:v.boss.z,x:v.boss.x,speed:v.boss.speed,vx:0});s.view=v.view;skid(s);
    return v;
  }
  // ── Reparto: personas, módulo y helicóptero, en metros y con los pies en la calzada ──
  function cast(art,pilot){
    const shadow=(c,p,r)=>{c.fillStyle='#14121e80';c.beginPath();c.ellipse(p.x,p.y,p.k*r,p.k*r*.2,0,0,7);c.fill();};
    // Mano adelantada del Notario en cada cuadro de su hoja (fila, cuadro), en píxeles de la celda de 80.
    const HANDS=[[[51,50],[62,39],[63,33],[64,29],[62,32],[57,43],[52,49],[52,52]],[[50,43],[49,46],[53,45],[54,46],[63,35],[73,33],[64,42],[58,44]]];
    // El módulo, sujeto: se dibuja antes que la persona para que los dedos queden por encima.
    function gadget(c,x,y,k,v,age){
      const size=.62*k,frame=v.open<=0?0:Math.min(3,Math.floor(v.open*4)),glow=v.glow*(.85+.15*Math.sin(age*5));
      c.save();c.globalCompositeOperation='lighter';const g=c.createRadialGradient(x,y,2,x,y,k*.95);g.addColorStop(0,'rgba(90,240,225,'+(.5*glow).toFixed(3)+')');g.addColorStop(1,'rgba(90,240,225,0)');c.fillStyle=g;c.fillRect(x-k,y-k,k*2,k*2);c.restore();
      c.drawImage(art.module,frame*156,0,156,164,x-size/2,y-size/2,size,size*164/156);
    }
    function cap(hero,module,age=0){return{x:hero.x,z:hero.z,draw(c,p){
      shadow(c,p,.42*(1-.4*clamp(hero.h||0)));const k=1.78/46*p.k;
      c.save();c.translate(p.x,p.y-(hero.h||0)*p.k);
      if(module)gadget(c,.44*p.k,-(.80+.16*module.raise)*p.k,p.k,module,age);
      c.scale(k,k);pilot(c,hero);c.restore();}};}
    function clerk(v,age,module){return{x:v.x,z:v.z,draw(c,p){
      const size=2.35*p.k;shadow(c,p,.42);c.save();c.translate(p.x+(v.shiver?Math.sin(age*31)*.012*p.k:0),p.y);c.scale(v.facing,1);
      if(module){const [hx,hy]=(HANDS[v.row]||[])[v.frame]||[58,44];gadget(c,(hx/80-.46)*size+.12*p.k,(hy/80-.925)*size-.04*p.k,p.k,module,age);}
      c.drawImage(art.clerk,v.frame*80,v.row*80,80,80,-size*.46,-size*.925,size,size);c.restore();}};}
    function copter(v,age,target){return{x:v.x,z:v.z,draw(c,p,project){
      const q=project(v.z,v.x,v.h),scale=11.5*p.k/504;
      if(v.beam>0&&target){const to=project(target.z,target.x),w=to.k*2.6;c.save();c.globalCompositeOperation='lighter';const g=c.createLinearGradient(q.x,q.y,to.x,to.y);g.addColorStop(0,'rgba(236,240,255,'+(.42*v.beam).toFixed(3)+')');g.addColorStop(1,'rgba(200,220,255,'+(.10*v.beam).toFixed(3)+')');c.fillStyle=g;c.beginPath();c.moveTo(q.x-3,q.y+4);c.lineTo(q.x+5,q.y+4);c.lineTo(to.x+w,to.y);c.lineTo(to.x-w,to.y);c.fill();
        c.fillStyle='rgba(226,234,255,'+(.15*v.beam).toFixed(3)+')';c.beginPath();c.ellipse(to.x,to.y,w*1.1,w*.2,0,0,7);c.fill();c.restore();}
      root.ArcadeHelicopter?.draw(c,art.vega,q.x,q.y,scale,age,{anchor:[225,61],door:0,flip:true,tilt:-.04});}};}
    return{cap,clerk,copter,
      intro:(s,v)=>{s.extras=v.hero.visible?[cap(v.hero)]:[];s.hideHero=false;},
      ending(s,v){const list=[];const m=v.module.visible?v.module:null;if(v.hero.visible)list.push(cap(v.hero,m?.by==='hero'?m:null,s.age));if(v.clerk.visible)list.push(clerk(v.clerk,s.age,m?.by==='clerk'?m:null));if(v.vega.visible)list.push(copter(v.vega,s.age,{x:s.boss.x-3,z:s.boss.z-.6}));s.extras=list;}};
  }
  const paths={clerk:'assets/sprites/fuga-notario-8.webp',module:'assets/sprites/cine-modulo-8.webp',vega:'assets/sprites/helicoptero-piezas-v1.webp'};
  const api={INTRO,PASS,HOP,IGNITE,GO,PARK,CRUISE,intro,plan,brake,cues,ending,applyIntro,handOver,beginEnding,applyEnding,cast,paths,span,ease,lerp};
  if(node)module.exports=api;else root.FugaStage=api;
})(typeof window==='undefined'?globalThis:window);
