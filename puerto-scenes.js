(function(root){
  'use strict';
  // Planos del especial 04 (conjunto 'puerto'). No son láminas: los rueda el mismo motor 3D del nivel,
  // con su puerto, su reparto y sus gigantes en movimiento. Mientras el nivel carga se ve el cielo.
  const Scenes=root.ArcadeStoryScenes;if(!Scenes)return;
  const {clamp,ease,glow,vignette,flash}=Scenes.tools,{sin,cos,PI}=Math;let film=null;
  const lerp=(a,b,u)=>a+(b-a)*u,mix=(a,b,u)=>a.map((v,i)=>lerp(v,b[i],u));
  // Los planos se ruedan con el estado de una parada del nivel, sin nadie más en escena.
  function prepare(accion){film={A:accion,sets:new Map()};}
  function stageAt(stop,t,o={}){let s=film.sets.get(stop);if(!s){s=root.PuertoReglas.create({stop});s.enemies=[];film.sets.set(stop,s);}Object.assign(s,{age:t+20,phase:'fight',mode:'play'},o);return s;}
  function shoot(c,v,s,p,look,o={}){
    const a=root.PuertoMundo.aim(p,look),A=film.A;A.time=s.age;A.draw(s,{x:p[0],y:p[1],z:p[2],yaw:a.yaw,pitch:a.pitch,roll:o.roll||0,fov:o.fov||.8},{weapon:false,extra:o.extra});
    const k=Math.max(v.w/960,v.h/540),w=960*k,h=540*k;c.save();c.imageSmoothingEnabled=k!==1;c.drawImage(A.engine.canvas,(v.w-w)/2,(v.h-h)/2,w,h);c.restore();}
  function sky(c,v,t){const img=Scenes.images.puCielo;c.fillStyle='#24183c';c.fillRect(0,0,v.w,v.h);if(img){const k=v.h/404*1.1,w=2048*k;c.drawImage(img,-((t*14)%w),0,w,v.h*1.1);c.drawImage(img,w-((t*14)%w),0,w,v.h*1.1);}}
  const shot=(id,dur,draw)=>({id,dur,draw(c,t,v){if(film)draw(c,t,v);else sky(c,v,t);vignette(c,v,.85);}});
  const D=()=>root.PuertoMundo.DECK;
  Scenes.register('puerto',{puCielo:'assets/worlds/puerto-cielo.webp'},[
    // 1 · Las grúas trabajan sobre el barco mientras cae el sol; la cámara cruza por encima de los contenedores.
    shot('gruas',7.4,(c,t,v)=>{const u=ease(clamp(t/7.4)),s=stageAt(3,t);
      shoot(c,v,s,mix([10,18,-120],[45,10.4,-119.5],u),mix([60,8,-150],[62,7,-149],u),{fov:.82});flash(c,v,clamp(1-t*1.6)*.5,'24,16,40');}),
    // 2 · Los lotes esperan en fila (x > 0: más a la izquierda un contenedor tapa la cámara); un foco los enciende uno a uno.
    shot('lotes',7.4,(c,t,v)=>{const s=stageAt(2,t),lots=[['soldado',.2],['alien',2.4],['zombi',4.6],['robot',6.8]],walk=clamp((t-.6)/6.2),x=lerp(.3,6.4,ease(walk)*.5+walk*.5);
      shoot(c,v,s,[x+.4,1.55,-52.4],[x-.1,1.55,-58],{fov:.74,extra(A){lots.forEach(([kind,at],i)=>{const on=ease(clamp((t-.5-i*1.35)/.25)),z=-57.2;A.engine.spark(7,at,.03,z,1.5,[.02,.02,.05],.7,{flat:true,add:false});A.person(kind,kind==='zombi'?'advance':'aim',s.age*(kind==='zombi'?.35:.7)+i,at,0,z,{tint:mix([.16,.17,.30],[1.12,1.06,1],on)});
        if(on>0){A.stage.lamp(at,3.6,z+1.4,5.5,[1,.86,.62],1.3*on,0);A.engine.beam([at,6.4,z+.2],[at,.1,z+.2],1.5,[1,.88,.62],.10*on);A.engine.spark(7,at,.05,z,2.2,[1,.86,.6],.5*on,{flat:true});}});}});
      for(let i=0;i<4;i++){const b=clamp(1-(t-.5-i*1.35)/.18);if(t>.5+i*1.35)flash(c,v,b*.16,'255,232,190');}}),
    // 3 · La barricada: la policía dispara y el ejemplar grande se levanta detrás de las pilas.
    shot('barricada',7.4,(c,t,v)=>{const s=stageAt(5,t,{time:t}),u=ease(clamp(t/7.4)),g=s.giant;Object.assign(g,{mode:t>3.4?'roar':'idle',t:Math.max(0,t-3.4),rise:ease(clamp((t-.7)/2.4)),stamp:-1});
      for(const [i,p]of s.police.entries()){const f=(t*1.1+i*.37)%1;p.state=f<.24?'fire':'aim';p.t=f<.24?f:t;p.age=t;if(f<.03)film.A.add({kind:6,x:p.x+.2,y:1.75,z:p.z-1,life:.09,size:.5,c:[1,.86,.5],a:1});}
      const shake=t>3.4&&t<5?sin(t*61)*.05*(5-t):0;film.A.tick(s,1/60);
      shoot(c,v,s,mix([-9,1.9,-103.4],[-3.4,1.5,-104.8],u).map((q,i)=>q+(i===1?shake:0)),mix([1,2.2,-122],[1,8.4,-128],ease(clamp((t-1)/3))),{fov:.9});if(t>3.4)flash(c,v,clamp(1-(t-3.4)*2)*.2,'196,120,255');}),
    // 4 · La Reina de Hierro de noche; la cámara baja a la quilla y dos luces se encienden bajo el agua.
    shot('reina',8,(c,t,v)=>{const s=stageAt(12,t,{time:t}),u=ease(clamp(t/8)),sea=root.PuertoMundo.SEA;Object.assign(s.boss,{rise:0,gone:true});const wake=ease(clamp((t-3.6)/1.6));
      shoot(c,v,s,mix([236,15,-232],[214,3.4,-222],u),mix([170,D()+6,-172],[186,2.4,-203],ease(clamp((t-1.6)/4))),{fov:.8,extra(A){
        for(const k of [-1,1]){const x=187.5+k*2.6,z=-205;A.engine.spark(0,x,sea+.4,z,4.4*wake,[1,.42,.16],.9*wake*(.8+.2*sin(t*6)));A.engine.spark(7,x,sea+.12,z,3.2*wake,[1,.4,.16],.8*wake,{flat:true});}
        A.stage.lamp(187.5,sea+1.6,-204,26,[1,.4,.16],1.6*wake,0);for(let i=0;i<4;i++){const q=(t*.3+i/4)%1;A.engine.spark(7,187.5,sea+.1,-205,3+q*17,[.6,.8,1],.5*(1-q)*wake,{flat:true});}
        for(let i=0;i<10;i++){const q=(t*.7+i/10)%1,a=i*2.4;A.engine.spark(3,187.5+cos(a)*(2+q*4),sea+.3+sin(q*PI)*1.6,-205+sin(a)*3,.7+q,[.7,.82,.95],.5*(1-q)*wake,{seed:i*7,add:false});}}});
      glow(c,v.w*.5,v.h*.9,300,'255,120,60',.10*wake);})
  ]);
  root.ArcadePuertoScenes={prepare,ready:()=>!!film};
})(typeof window!=='undefined'?window:globalThis);
