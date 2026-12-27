(function(root){
  'use strict';
  // Entrada y salida del especial 01, en el mismo decorado y con la misma cámara que la partida.
  // Las líneas de tiempo son funciones puras (edad de la escena → dónde está cada cosa); el dibujo
  // usa los ganchos del dibujante (`actors`, `wall`, `above`, `lights`), así que no hay cortes.
  const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),lerp=(a,b,t)=>a+(b-a)*t,ease=t=>{t=clamp(t);return t*t*(3-2*t);},span=(t,a,b)=>clamp((t-a)/(b-a));
  const TOP=90,HELI=.5;
  // ── Llegada: Vega cruza el muelle, Cap salta y dos matones salen corriendo a dar la alarma ──
  const INTRO=9.4,SPOT={x:145,y:366},DROP=5.5,LAND=6.12,CAM=1240;
  // Cámara de juego: más cerca que el plano de llegada y con la calle siempre entera.
  const PLAY=1.32,playFy=y=>540-270/PLAY-16*(1-clamp((y-306)/123));
  const edge=x=>clamp(x,480/PLAY,960-480/PLAY);
  function intro(t){
    const cam=lerp(CAM,0,ease(span(t,.2,5))),hover=ease(span(t,.2,5)),leave=span(t,6.5,INTRO+.4);
    const heli={x:lerp(CAM+760,SPOT.x+22,hover)-760*ease(leave)**1.4,y:116+16*Math.sin(t*1.3)*(1-hover*.5)+30*Math.sin(Math.PI*span(t,1,5))-190*ease(leave)**1.5,
      tilt:-.13*Math.sin(Math.PI*span(t,.2,5.2))-.16*Math.sin(Math.PI*span(t,6.5,9)),door:1-ease(span(t,4.3,5))+ease(span(t,6.4,7.1))};
    const fall=span(t,DROP,LAND),start=heli.y-TOP+88;
    const hero={visible:t>=DROP,x:lerp(SPOT.x+16,SPOT.x,fall),y:SPOT.y,z:t<LAND?Math.max(0,(SPOT.y+TOP-(116+8))*(1-fall**1.9)):0,act:t<LAND?'jump':t<LAND+.42?'sweep':t<LAND+1.3?'guard':'idle',age:t<LAND?.38:t-LAND};
    const scare=t-LAND-.25,run=i=>Math.max(0,scare-i*.22);
    const thugs=[0,1].map(i=>({x:590+i*92+run(i)*(250+i*24),y:346+i*44,run:run(i)>0,face:run(i)>0?1:-1,alarm:scare>-.2&&run(i)<.5}));
    return{cam,heli,hero,thugs,bars:span(t,0,.5)*(1-span(t,INTRO-.8,INTRO)),dark:1-span(t,0,.7),quake:t>=LAND&&t<LAND+.25?6*(1-(t-LAND)/.25):0,zoom:1+.10*Math.sin(Math.PI*span(t,LAND-.1,LAND+1.5))+(PLAY-1)*ease(span(t,LAND+1.5,INTRO)),fy:t<LAND+1.5?410:playFy(SPOT.y),done:t>=INTRO};
  }
  // ── Salida: Cap cruza el laboratorio, entra en la cámara, sale como Centella y corta la compuerta ──
  const CAPSULE={x:7975,y:236},GATE={x:8330,y:221},STAND={x:8118,y:340},PACE=300;
  function cues(from){
    const walk=.9+Math.abs(CAPSULE.x-from.x)/PACE,open=walk+.55,inside=open+.7,flash=inside+.85,out=flash+.55,beam=out+1.35,cut=beam+2.1,swing=cut+.35,people=swing+1,rise=people+3.4,fly=rise+1.05,end=fly+3.1;
    return{walk,open,inside,flash,out,beam,cut,swing,people,rise,fly,end};
  }
  function ending(t,from){
    const q=cues(from),w=span(t,.9,q.walk),front={x:CAPSULE.x,y:318};
    const cam=lerp(from.cam,CAPSULE.x-470,ease(span(t,.9,q.walk+.4)))+(GATE.x-520-(CAPSULE.x-470))*ease(span(t,q.out,q.beam));
    let hero={x:lerp(from.x,front.x,w),y:lerp(from.y,front.y,ease(w)),z:0,form:'fighter',act:t<.9?'win':w<1?'walk':t<q.open?'cross':t<q.flash?'walk':'idle',face:front.x>=from.x||w>=1?1:-1,alpha:1,travel:w*Math.abs(front.x-from.x),age:t};
    if(t>=q.open)hero.y=lerp(front.y,CAPSULE.y+8,ease(span(t,q.open+.2,q.inside)));
    const change=span(t,q.flash-.25,q.flash+.2);
    if(t>=q.flash){
      const go=ease(span(t,q.flash+.3,q.out+1)),up=ease(span(t,q.rise,q.fly)),away=span(t,q.fly,q.end);
      hero={x:lerp(CAPSULE.x,STAND.x,go)+(GATE.x-STAND.x)*ease(span(t,q.rise+.2,q.fly+.9)),y:lerp(CAPSULE.y+8,STAND.y,go)-(STAND.y-GATE.y-6)*ease(span(t,q.rise+.2,q.fly+.9)),z:12+4*Math.sin(t*2.6)+70*up+26*away,form:'hero',
        act:t>=q.beam&&t<q.cut?'beam':t>=q.rise+.35?'fly':'hover',face:1,alpha:1,size:1-.8*ease(away),age:t};
    }
    const push=ease(span(t,q.fly,q.end)),near=Math.min(1.6,q.walk);
    return{q,cam,hero,change,glass:span(t,q.walk+.3,q.open),suit:t<q.flash,cutLine:span(t,q.beam+.2,q.cut),leaves:ease(span(t,q.swing,q.swing+.9)),knock:t<q.beam&&t>q.walk,
      water:span(t,q.swing,q.swing+1.3)*(1-.6*span(t,q.people+1.5,q.rise+1)),people:t-q.people,dawn:ease(span(t,q.swing,q.people+1)),heli:{visible:t>=q.people+.6,u:ease(span(t,q.people+.6,q.rise+.4)),away:ease(span(t,q.fly+.2,q.end))},
      bars:span(t,.2,.9),dark:span(t,q.end-.9,q.end-.05),white:clamp(1-Math.abs(t-q.flash)/.32),zoom:1+.12*ease(span(t,q.walk,q.open))*(1-ease(span(t,q.out,q.beam)))+.14*ease(span(t,q.beam-.4,q.beam+.6))*(1-ease(span(t,q.fly+.4,q.end)))+1.15*push+(PLAY-1)*(1-ease(span(t,.15,near))),near,done:t>=q.end};
  }
  // El turno sale por el vano de uno en uno y se queda a la derecha de Cap: [salida, lugar respecto a la compuerta, carril].
  const RUNNERS=[[0,290,366],[.45,215,392],[.9,-120,398],[1.35,140,368],[1.8,-45,380],[2.25,45,400]],HERO=1.62,CREW=.232,PACE_OUT=250;
  function walker(i,u){
    const [at,offset,lane]=RUNNERS[i],age=u-at;if(age<0)return null;
    const door=[GATE.x+(i%2?12:-12),GATE.y+4],goal=[GATE.x+offset,lane],down=clamp(age/.55),near=[door[0]+(goal[0]-door[0])*.12,GATE.y+46];
    const rest=Math.hypot(goal[0]-near[0],goal[1]-near[1])/PACE_OUT,go=clamp((age-.55)/rest);
    const x=age<.55?lerp(door[0],near[0],down):lerp(near[0],goal[0],go),y=age<.55?lerp(door[1],near[1],down):lerp(near[1],goal[1],go);
    return{x,y,run:go<1,dir:go<1?Math.sign(goal[0]-door[0])||1:goal[0]<STAND.x?1:-1,age,scale:floorK(y)};
  }
  const floorK=y=>(Math.max(306,y)-80)/286;

  function create(renderer,art){
    const heliAt=(c,x,y,k,time,o)=>root.ArcadeHelicopter.draw(c,art.heli,x,y,k,time,o);
    // Haz de luz de bordes difusos: varias capas encajadas en vez de un triángulo recortado.
    function cone(c,x0,y0,w0,x1,y1,w1,rgb,alpha){if(!(alpha>0))return;c.save();c.globalCompositeOperation='lighter';const g=c.createLinearGradient(0,y0,0,y1);g.addColorStop(0,'rgba('+rgb+','+alpha/7+')');g.addColorStop(1,'rgba('+rgb+',0)');c.fillStyle=g;for(let i=0;i<9;i++){const k=1.12-i*.105;c.beginPath();c.moveTo(x0-w0*k,y0);c.lineTo(x0+w0*k,y0);c.lineTo(x1+w1*k,y1);c.lineTo(x1-w1*k,y1);c.fill();}c.restore();}
    function heroCell(c,row,frame,x,y,k,face=1,alpha=1){c.save();c.translate(Math.round(x),Math.round(y));c.scale(face*k,k);c.globalAlpha*=alpha;c.drawImage(art.hero,Math.floor(frame)%12*120,row*98,120,98,-53,-91,120,98);c.restore();}
    // Lleva el estado de la partida a la posición que marca el guion.
    function applyIntro(s,t){const v=intro(t),p=s.player,h=v.hero;Object.assign(p,{x:h.x,y:h.y,z:h.z,face:1,act:h.act==='sweep'?'sweep':h.act,age:h.act==='guard'?.3:h.age,gaitWeight:0,attack:null});if(h.act==='sweep')p.attack={name:'sweep',t:.17+h.age*.5,hit:true};s.cam=v.cam;return v;}
    function introView(s,t){
      const v=intro(t),time=renderer.time;
      const actors=[{y:470,draw(c){const x=v.heli.x-v.cam;heliAt(c,x,v.heli.y+root.ArcadeHelicopter.sway(time),HELI,time,{anchor:root.ArcadeHelicopter.SILL,flip:true,tilt:v.heli.tilt,door:v.heli.door,
        passenger:t<DROP?g=>{g.save();g.translate(296,175);g.scale(-1.02,1.02);g.drawImage(art.fighter,0,0,120,98,-53,-91,120,98);g.restore();}:null});}}];
      for(const [i,g]of v.thugs.entries())actors.push({y:g.y,draw(c){const x=g.x-v.cam,k=1.27*(g.y-80)/286,phase=g.run?((g.x-590)/(68*k))%1:time*.5+i*.4;c.fillStyle='rgba(5,6,14,.6)';c.beginPath();c.ellipse(x,g.y+TOP+1,24*k,5*k,0,0,7);c.fill();c.save();c.translate(Math.round(x),g.y+TOP);c.scale(g.face*k,k);root.ArcadeQuimeraRenderer.gait(c,art['steps_'+(i?'foreman':'batter')],phase,g.run?1:0);c.restore();if(g.alarm)renderer.text('!',x,g.y+TOP-86*k,26,'#ffd15c','center');}});
      return{cam:v.cam,quiet:true,hidePlayer:!v.hero.visible,actors,quake:v.quake,zoom:v.zoom,fx:SPOT.x-v.cam+60,fy:v.fy,lights(glow,sx){glow(sx(v.heli.x)-70,v.heli.y+120,230,1,.5);glow(sx(v.heli.x)-60,440,170,1,.4*(1-span(t,6.5,8)));},
        above(c,sx){const lamp=.3*(1-span(t,6.6,8)),x=sx(v.heli.x)-58,y=v.heli.y+14;cone(c,x,y,7,x+7,470,112,'255,240,196',lamp);},script:v};
    }
    function endingView(s,t,from){
      const v=ending(t,from),q=v.q,time=renderer.time,sxOf=x=>x-v.cam,gx=()=>sxOf(GATE.x),base=GATE.y+TOP,actors=[];
      // Compuerta, amanecer y helicóptero al otro lado del vano: todo se dibuja en la pared del fondo.
      const wall=c=>{
        const x=Math.round(gx());
        if(x>-260&&x<1230){
          c.drawImage(art.chamber,0,0,420,330,x-210,base-312,420,330);
          c.save();c.beginPath();c.rect(x-96,base-190,192,191);c.clip();
          if(v.heli.visible){const u=v.heli.u,a=v.heli.away;heliAt(c,x+lerp(230,26,u)+90*a,base-lerp(170,128,u)-46*a,.24*(1-.62*a),time,{anchor:[225,61],flip:true,tilt:-.06*(1-u),door:0});}
          if(v.leaves<1){const slide=Math.round(100*v.leaves),jolt=v.knock&&(t*1.9)%1<.12?Math.round(Math.sin(t*120)*2):0;c.drawImage(art.chamber,422,0,420,330,x-210-slide+jolt,base-312,420,330);c.drawImage(art.chamber,844,0,420,330,x-210+slide+jolt,base-312,420,330);}
          c.restore();
          if(v.cutLine>0&&v.leaves<1){const y=base-186+182*v.cutLine;c.save();c.globalCompositeOperation='lighter';c.lineCap='round';for(const [w2,color]of [[9,'rgba(255,110,40,.55)'],[4,'#ffb45c'],[1.6,'#fff6da']]){c.lineWidth=w2;c.strokeStyle=color;c.beginPath();c.moveTo(x,base-186);c.lineTo(x,y);c.stroke();}c.restore();}
        }
        const px=Math.round(sxOf(CAPSULE.x)),k=.62,cb=CAPSULE.y+TOP-6;
        if(px>-120&&px<1080){
          c.drawImage(art.chamber,0,332,190,250,px-95*k,cb-234*k,190*k,250*k);
          if(v.suit&&t<q.inside)heroCell(c,18,time*7,px,cb-24*k-6+Math.sin(time*2)*2,.92,1,.92);
          if(v.glass<1){c.save();c.globalAlpha=1-v.glass*.2;c.drawImage(art.chamber,192,332,190,250,px-95*k,cb-234*k-v.glass*96,190*k,250*k);c.restore();}
        }
      };
      // El agua de la esclusa se derrama por el suelo del laboratorio.
      if(v.water>0)actors.push({y:0,draw(c){const x=gx(),r=v.water,rim=k=>{c.beginPath();for(let i=0;i<=40;i++){const a=Math.PI*i/40,w=1+.05*Math.sin(i*1.9+time*2)+.04*Math.sin(i*4.3-time*3);c.lineTo(x+Math.cos(a)*(110+430*r)*k*w,base+Math.sin(a)*(10+150*r)*k*w);}c.closePath();};
        c.save();const deep=c.createLinearGradient(0,base,0,base+10+150*r);deep.addColorStop(0,'rgba(255,196,140,.55)');deep.addColorStop(.25,'rgba(104,170,186,.42)');deep.addColorStop(1,'rgba(70,130,160,.10)');c.globalAlpha=Math.min(1,r*2);c.fillStyle=deep;for(const k of [1,.93,.84]){rim(k);c.fill();}
        c.lineWidth=1.5;for(let i=0;i<26;i++){const u=(time*(.35+(i%5)*.06)+i*.137)%1,a=Math.PI*(.06+.88*((i*.618)%1)),px=x+Math.cos(a)*(110+430*r)*u,py=base+Math.sin(a)*(10+150*r)*u;c.globalAlpha=.75*Math.sin(Math.PI*u)*Math.min(1,r*2);c.strokeStyle=i%4?'#cfeee6':'#ffe2b4';c.beginPath();c.moveTo(px-9-12*u,py);c.quadraticCurveTo(px,py-3*u-1,px+9+12*u,py);c.stroke();}c.restore();}});
      const body=s.remains;if(body)actors.push({y:body.y-1,draw(c){const x=sxOf(body.x);if(x<-120||x>1080)return;const k=1.32*(body.y-80)/286;c.fillStyle='rgba(5,6,14,.55)';c.beginPath();c.ellipse(x,body.y+TOP+1,46*k,7*k,0,0,7);c.fill();c.save();c.translate(Math.round(x),body.y+TOP);c.scale(body.face*k,k);c.drawImage(art.actions,12*164,2*112,164,112,-82,-102,164,112);c.restore();}});
      // Inés cuenta al turno mientras sale; nadie queda dentro.
      if(v.people>0)RUNNERS.forEach((_,i)=>{const w=walker(i,v.people);if(!w)return;
        actors.push({y:w.y,draw(c){const x=sxOf(w.x),y=w.y+TOP,k=w.scale;c.fillStyle='rgba(5,6,14,.5)';c.beginPath();c.ellipse(x,y+1,22*k,4*k,0,0,7);c.fill();
          if(i===4){root.ArcadeStorySprites?.draw(c,'ines',w.run?w.age:1/11+.01,x,y+Math.round(w.run?0:Math.sin(w.age*2.6)),88*k,w.dir<0);return;}
          if(w.run){const [fx,fy,fw,fh,pivot,face]=root.WORKER_RUN_FRAMES[Math.floor(w.age*12+i*3)%8],m=CREW*k;c.save();c.translate(x,y);c.scale(face*w.dir,1);c.drawImage(art.workers,fx,fy,fw,fh,-pivot*m,-fh*m,fw*m,fh*m);c.restore();return;}
          // Ya a salvo, hablan entre ellos; cuando Centella sube, lo señalan.
          const cell=t>q.rise+.4+i*.12?3:[0,1,2,1][Math.floor(w.age*2.2+i)%4],sw=art.crew.width/4,sh=art.crew.height/4,m=92*k/sh,face=t>q.rise+.4+i*.12?(GATE.x>w.x?1:-1):w.dir;
          c.save();c.translate(Math.round(x),y);c.scale(face,1);c.drawImage(art.crew,cell*sw+1,sh+1,sw-2,sh-2,-sw*m/2,-sh*m*.96,sw*m,sh*m);c.restore();}});});
      const h=v.hero;
      if(h.form==='hero'){
        actors.push({y:h.y+(h.act==='fly'?-20:0),draw(c){const x=sxOf(h.x),y=h.y+TOP,k=HERO*Math.max(.79,(h.y-80)/286)*h.size;if(h.z<90){c.fillStyle='rgba(5,6,14,'+.5*h.size+')';c.beginPath();c.ellipse(x,y+1,22*k,4.5*k,0,0,7);c.fill();}
          heroCell(c,h.act==='beam'?17:h.act==='fly'?16:18,time*(h.act==='fly'?14:8),x,y-h.z,k,1,1-.9*span(t,q.end-1.2,q.end-.5));}});
      }
      return{cam:v.cam,quiet:true,hidePlayer:h.form==='hero',actors,wall,zoom:v.zoom,fx:t<v.near?from.fx??480:lerp(sxOf(CAPSULE.x)+10,lerp(gx()-34,gx(),ease(span(t,q.fly,q.fly+1))),ease(span(t,q.out,q.beam))),fy:t<v.near?from.fy??playFy(from.y):t<q.out?300:lerp(300,base-118,ease(span(t,q.fly,q.end-1))),script:v,
        lights(glow,sx){const inside=t<q.inside?.6:.9*(1-span(t,q.out,q.beam));glow(sx(CAPSULE.x),CAPSULE.y+10,200,3,inside);if(v.white>0)glow(sx(CAPSULE.x),270,620,3,v.white);if(h.form==='hero')glow(sx(h.x),h.y+TOP-h.z-40,150*h.size+40,3,.6);
          if(h.act==='beam')glow(gx(),base-186+182*v.cutLine,220,1,.9);if(v.dawn>0){glow(gx(),base-60,420,4,.62*v.dawn);glow(gx(),430,330,1,.6*v.dawn);}},
        above(c){
          if(h.act==='beam'){const x=sxOf(h.x),y=h.y+TOP-h.z,k=HERO*(h.y-80)/286,tx=gx(),ty=base-186+182*v.cutLine;c.save();c.globalCompositeOperation='lighter';c.lineCap='round';for(const o of [-2,3]){for(const [w,color]of [[11,'rgba(40,120,255,.4)'],[5,'#6fc4ff'],[2,'#f0fdff']]){c.lineWidth=w*(.85+.3*Math.abs(Math.sin(time*40+o)));c.strokeStyle=color;c.beginPath();c.moveTo(x+(15+o)*k,y-(67+o*.3)*k);c.lineTo(tx,ty);c.stroke();}}c.restore();renderer.halo(c,4,tx,ty,46+8*Math.sin(time*50),.95);}
          if(v.dawn>0)cone(c,gx(),base-3,94*v.leaves,gx(),500,300,'255,176,102',.34*v.dawn);
          if(v.white>0){c.save();c.globalCompositeOperation='lighter';c.fillStyle='rgba(190,232,255,'+.85*v.white**2+')';c.fillRect(-400,-300,1800,1200);c.restore();}
        }};
    }
    // Pose de Cap mientras aún es luchador, sobre el estado real.
    function applyEnding(s,t,from){const v=ending(t,from),h=v.hero,p=s.player;s.cam=v.cam;if(h.form==='fighter'){const k=1.28*Math.max(.79,(h.y-80)/286);Object.assign(p,{x:h.x,y:h.y,z:0,face:h.face,act:h.act,age:h.act==='win'?t:h.age,weapon:null,attack:h.act==='cross'?{name:'cross',t:Math.min(.2,(t-v.q.walk)*.6),hit:true}:null,stride:(h.travel/(72*k)+(t>v.q.open?(t-v.q.open)*1.4:0))%1,gaitWeight:h.act==='walk'?1:0,roll:null,grab:null,pickup:null});}return v;}
    return{applyIntro,introView,applyEnding,endingView};
  }
  const api={RUNNERS,walker,HERO,CREW,PLAY,playFy,edge,INTRO,DROP,LAND,SPOT,CAPSULE,GATE,STAND,intro,ending,cues,create};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ArcadeQuimeraStage=api;
})(typeof window!=='undefined'?window:globalThis);
