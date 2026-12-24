(function(root){
  'use strict';
  // Entrada y salida del Expreso 13, en el mismo decorado y con la misma cámara que la partida.
  // Como en Quimera, las líneas de tiempo son funciones puras y el dibujo entra por los ganchos
  // del dibujante. El final enseña en acción las dos armas que cambian en todo el juego.
  const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),lerp=(a,b,t)=>a+(b-a)*t,ease=t=>{t=clamp(t);return t*t*(3-2*t);},span=(t,a,b)=>clamp((t-a)/(b-a));
  const TOP=90,PLAY=1.32,playFy=y=>540-270/PLAY-16*(1-clamp((y-306)/123)),edge=x=>clamp(x,480/PLAY,960-480/PLAY);
  // ── Llegada: la caja sube al tren, el vestíbulo se vacía y Cap entra contra la corriente ──
  const INTRO=10.8,SPOT={x:145,y:366},CAM=2330,ENTER=6.1,ARRIVED=7.7,DOOR=2770;
  function intro(t){
    const cam=lerp(CAM,0,ease(span(t,1.9,6.9))),walk=span(t,ENTER,ARRIVED),scare=t-ARRIVED-.35,run=i=>Math.max(0,scare-i*.24);
    const load=span(t,-.5,2.9),along=span(load,0,.66),up=span(load,.66,1),chest={x:lerp(2440,DOOR,along),y:lerp(352,216,up)};
    return{cam,chest,porters:[{x:chest.x-92*(1-.55*up),y:chest.y+4+16*up,face:1},{x:chest.x+92*(1-.55*up),y:chest.y-2+8*up,face:up>0?-1:1}],step:load*470/46,door:1-ease(span(t,3.1,3.7)),
      hero:{visible:t>=ENTER,x:lerp(-70,SPOT.x,walk),y:SPOT.y,act:walk<1?'walk':t<ARRIVED+1.1?'guard':'idle',travel:walk*(SPOT.x+70),age:t-ARRIVED},
      thugs:[0,1].map(i=>({x:560+i*96+run(i)*(250+i*26),y:344+i*46,run:run(i)>0,face:run(i)>0?1:-1,alarm:scare>-.3&&run(i)<.5})),
      crowd:t-3.7,bars:span(t,0,.5)*(1-span(t,INTRO-.8,INTRO)),dark:1-span(t,0,.7),
      zoom:1+.08*(1-ease(span(t,0,2.2)))+(PLAY-1)*ease(span(t,ARRIVED+.7,INTRO)),fy:t<ARRIVED+.7?410:playFy(SPOT.y),done:t>=INTRO};
  }
  // ── Salida: la caja, las dos armas, la locomotora sin nadie a los mandos y el amanecer ──
  const CHEST={x:10915,y:318},STAND={x:11024,y:384},SHOT=10430,PACE=300,LOCO=402;
  function cues(from){
    const walk=.9+Math.abs(STAND.x-from.x)/PACE,open=walk+.55,rise=open+.35,take=rise+2.1,horn=take+.35,toss=horn+1.25,stick=toss+.55,fire=stick+.55,hit=fire+.8,boom=hit+.5,rest=boom+1,people=rest+.35,win=people+2.3,end=win+3;
    return{walk,open,rise,take,horn,toss,stick,fire,hit,boom,rest,people,win,end};
  }
  function train(t,q){
    if(t<q.stick)return 10336-340*(q.stick-t);
    return t<q.boom?lerp(10336,10440,span(t,q.stick,q.boom)):10440+34*ease(span(t,q.boom,q.rest));
  }
  function ending(t,from){
    const q=cues(from),w=span(t,.9,q.walk),cam=lerp(from.cam,SHOT,ease(span(t,.7,q.walk+.4))),loco=train(t,q);
    const act=t<.9?'win':w<1?'walk':t<q.open?'cross':t<q.toss?'guard':t<q.stick?'throw':t<q.win?'guard':'win';
    const hero={x:lerp(from.x,STAND.x,w),y:lerp(from.y,STAND.y,ease(w)),act,face:w<1?STAND.x>=from.x?1:-1:t<q.win?-1:1,travel:w*Math.abs(STAND.x-from.x),age:t<.9?t:t>=q.win?t-q.win:t};
    const near=Math.min(1.6,q.walk),close=ease(span(t,q.walk,q.open+.3))*(1-ease(span(t,q.take-.2,q.horn+.5)));
    return{q,cam,hero,loco,open:t>=q.open,lift:ease(span(t,q.rise,q.rise+1.1)),held:t>=q.take,stuck:t>=q.stick&&t<q.boom,wreck:t>=q.boom,people:t-q.people,dawn:ease(span(t,q.boom,q.people+1.6)),
      bars:span(t,.2,.9),dark:span(t,q.end-.9,q.end-.05),white:clamp(1-Math.abs(t-q.boom)/.3),quake:t>q.horn&&t<q.stick?2.2:t>=q.boom&&t<q.boom+.5?12*(1-(t-q.boom)/.5):0,
      zoom:1+(PLAY-1)*(1-ease(span(t,.15,near)))+.34*close+.42*ease(span(t,q.win-.2,q.end)),near,done:t>=q.end};
  }
  const RUNNERS=[[0,18],[.3,-26],[.62,30],[.95,-8],[1.3,12],[1.7,-30]];
  const MISSILES=[[0,-150,-46],[.17,-20,-70],[.34,96,-24]];

  function create(renderer,art){
    const Art=root.ArcadeTrenRenderer,items=root.ArcadeArsenalPrize.rects;let last=0;
    const prize=(c,name,x,y,k=1,o={})=>{const [a,b,w,h,ox,oy]=items[name];c.save();c.translate(x,y);if(o.spin)c.rotate(o.spin);c.scale((o.face||1)*k,k);if(o.alpha!=null)c.globalAlpha*=o.alpha;c.drawImage(art.prize,a,b,w,h,-ox,-oy,w,h);c.restore();};
    const shadow=(c,x,y,rx,a=.55)=>{c.fillStyle='rgba(5,6,14,'+a+')';c.beginPath();c.ellipse(x,y+1,rx,rx*.17,0,0,7);c.fill();};
    function walker(c,kind,x,y,face,phase,moving){const k=1.27*(y-80)/286;shadow(c,x,y+TOP,24*k);c.save();c.translate(Math.round(x),y+TOP);c.scale(face*k,k);Art.gait(c,art['steps_'+kind],phase,moving?1:0);c.restore();return k;}
    // Pasajeros: la carrera del reparto civil del juego.
    function civil(c,t,i,x,y,dir,k=.43){const m=k*(y-80)/286,row=[0,2,3][i%3];shadow(c,x,y+TOP,50*m);c.save();c.translate(Math.round(x),y+TOP);c.scale(-dir,1);c.drawImage(art.civil,(Math.floor(t*11+i*2)%6)*256+2,row*256,252,254,-126*m,-246*m,252*m,254*m);c.restore();}
    function applyIntro(s,t){const v=intro(t),h=v.hero,k=1.28;Object.assign(s.player,{x:h.x,y:h.y,z:0,face:1,act:h.act,age:h.act==='guard'?.3:Math.max(0,h.age),attack:null,stride:(h.travel/(72*k))%1,gaitWeight:h.act==='walk'?1:0});s.cam=v.cam;return v;}
    function introView(s,t){
      const v=intro(t),time=renderer.time,actors=[],sx=x=>x-v.cam;
      if(v.door>0){
        actors.push({y:v.chest.y,draw(c){const bob=Math.abs(Math.sin(v.step*Math.PI))*3,k=(v.chest.y-80)/272;shadow(c,sx(v.chest.x),v.chest.y+TOP,62*k);prize(c,'chest_shut',sx(v.chest.x),v.chest.y+TOP-(18+bob)*k,1.05*k);renderer.halo(c,2,sx(v.chest.x),v.chest.y+TOP-(60+bob)*k,(46+6*Math.sin(time*5))*k,.5);}});
        v.porters.forEach((p,i)=>actors.push({y:p.y+(i?-8:8),draw(c){walker(c,i?'batter':'foreman',sx(p.x),p.y,p.face,(v.step*.5+i*.4)%1,true);}}));
      }
      for(const [i,g]of v.thugs.entries())actors.push({y:g.y,draw(c){const x=sx(g.x),k=walker(c,i?'foreman':'batter',x,g.y,g.face,g.run?((g.x-560)/86)%1:time*.5+i*.4,g.run);if(g.alarm)renderer.text('!',x,g.y+TOP-86*k,26,'#ffd15c','center');}});
      // La última gente de la estación corre hacia la calle.
      for(let i=0;i<7;i++){const u=v.crowd-i*.34;if(u<0)continue;const x=1500+(i%3)*150-u*330,y=322+(i*37%92);if(x<v.cam-90||x>v.cam+1050)continue;actors.push({y,draw(c){civil(c,u,i,sx(x),y,-1);}});}
      return{cam:v.cam,quiet:true,door:v.door,hidePlayer:!v.hero.visible,actors,zoom:v.zoom,fx:lerp(620,SPOT.x+60,ease(span(t,1.4,4))),fy:v.fy,script:v,
        lights(glow){if(v.door>0)glow(sx(v.chest.x),v.chest.y+30,150,2,.5);glow(sx(DOOR),250,200,1,.5*v.door);}};
    }
    // Capa chamuscada de la locomotora, compuesta una vez.
    let burnt=null;function charred(){if(burnt)return burnt;burnt=root.document.createElement('canvas');burnt.width=460;burnt.height=210;const g=burnt.getContext('2d');g.drawImage(art.vehicles,0,140,460,210,0,0,460,210);g.globalCompositeOperation='source-atop';const shade=g.createLinearGradient(0,0,0,210);shade.addColorStop(0,'rgba(18,10,14,.86)');shade.addColorStop(1,'rgba(40,20,18,.62)');g.fillStyle=shade;g.fillRect(0,0,460,210);
      g.fillStyle='rgba(8,5,9,.92)';for(const [x,y,r]of [[330,92,34],[214,70,28],[120,104,30],[390,120,20]]){g.beginPath();for(let i=0;i<=16;i++){const a=i*Math.PI/8,q=r*(.74+.34*Math.abs(Math.sin(i*2.7+x)));g.lineTo(x+Math.cos(a)*q,y+Math.sin(a)*q*.8);}g.fill();}return burnt;}
    function flames(c,x,y,size,seed,alpha=1){const w=72,h=80,f=Math.floor(renderer.time*13+seed)%8;c.save();c.globalAlpha*=alpha;c.drawImage(art.flames,f*w,(Math.round(seed)&1)*80,w,h,x-w*size/2,y-h*size,w*size,h*size);c.restore();}
    const muzzle=v=>[v.hero.x-62,v.hero.y-66],target=(v,i)=>[v.loco+[150,60,190][i],LOCO-[104,128,66][i]];
    function rocket(v,t,i){const [delay,a,b]=MISSILES[i],u=span(t,v.q.fire+delay,v.q.hit+delay);if(u<=0||u>=1)return null;const [x0,y0]=muzzle(v),[x1,y1]=target(v,i),mx=lerp(x0,x1,.42),my=Math.min(y0,y1)+a,nx=lerp(x0,x1,.8),ny=y1+b,q=1-u,at=n=>{const r=1-n;return[r*r*r*x0+3*r*r*n*mx+3*r*n*n*nx+n*n*n*x1,r*r*r*y0+3*r*r*n*my+3*r*n*n*ny+n*n*n*y1];};const p=at(u),z=at(Math.max(0,u-.03));return{u,x:p[0],y:p[1],a:Math.atan2(p[1]-z[1],p[0]-z[0]),at,q};}
    function endingView(s,t,from){
      const v=ending(t,from),q=v.q,time=renderer.time,sx=x=>x-v.cam,actors=[],h=v.hero;
      // Vagoneta de armas y las dos piezas flotando sobre su luz.
      actors.push({y:CHEST.y,draw(c){const x=sx(CHEST.x),y=CHEST.y+TOP;shadow(c,x,y,74);prize(c,v.open?'chest_open':'chest_shut',x,y,1.12);
        if(v.open&&!v.held){renderer.halo(c,2,x,y-56,120*(.6+.4*v.lift),.8);const bob=Math.sin(time*3)*3;
          if(v.lift>0){prize(c,'launcher_scene',x-10,y-52-94*v.lift+bob,.35+.65*v.lift,{alpha:clamp(v.lift*2)});prize(c,Math.floor(time*5)%2?'limpet_scene':'idle_scene',x+104*v.lift,y-48-46*v.lift-bob,.3+.45*v.lift,{alpha:clamp(v.lift*2)});}
          for(let i=0;i<12;i++){const u=(time*.5+i*.618)%1,a=i*2.4;renderer.halo(c,2,x+Math.cos(a)*(20+60*u),y-40-120*u,5*(1-u)+2,.8*(1-u));}}}});
      // Locomotora: entera, con la lapa pegada, y después hecha un hierro.
      if(t>q.horn-1.4)actors.push({y:LOCO,draw(c){const x=sx(v.loco),y=LOCO+TOP,k=1.26,fall=ease(span(t,q.boom,q.boom+.5));
        if(x<-520)return;if(!v.wreck){c.save();c.globalCompositeOperation='lighter';c.globalAlpha=.42;const beam=c.createLinearGradient(x+200,0,x+620,0);beam.addColorStop(0,'#ffe9b0');beam.addColorStop(1,'transparent');c.fillStyle=beam;c.beginPath();c.moveTo(x+220,y-84);c.lineTo(x+620,y-150);c.lineTo(x+620,y+20);c.closePath();c.fill();c.restore();}
        shadow(c,x,y,230,.62);c.save();c.translate(x,y+(v.wreck?6*fall:Math.sin(time*31)*1.3));c.rotate(-.055*fall);c.scale(k,k);c.drawImage(art.vehicles,0,140,460,210,-230,-190,460,210);if(v.wreck){c.globalAlpha=fall;c.drawImage(charred(),-230,-190);}c.restore();
        if(v.wreck){const fire=span(t,q.boom,q.boom+.3)*(1-.55*span(t,q.people,q.end));for(const [dx,dy,z]of [[150,-86,1.1],[60,-120,1.3],[-30,-96,.95],[-120,-104,1.15],[190,-30,.8]])flames(c,x+dx,y+dy+30,z*fire,dx);for(let i=0;i<6;i++){const u=(time*.36+i/6)%1;renderer.smoke(x-60+i*34,y-130-u*150,.7+u*1.5,u,.8*span(t,q.boom,q.rest));}}
        else if(v.stuck){const lit=Math.floor((t-q.stick)*(7+9*span(t,q.stick,q.boom)))%2;prize(c,lit?'limpet_scene':'idle_scene',x+206,y-108,.62,{spin:1.2});if(lit)renderer.halo(c,1,x+216,y-108,42,.95);}}});
      // La lapa vuela en arco y se queda donde cae.
      if(t>=q.toss&&t<q.stick)actors.push({y:h.y+2,draw(c){const u=span(t,q.toss,q.stick),x=lerp(sx(h.x)-26,sx(v.loco)+216,u),y=lerp(h.y+TOP-70,LOCO+TOP-108,u)-120*Math.sin(Math.PI*u);prize(c,'limpet_scene',x,y,.5+.1*u,{spin:-u*11});}});
      // El lanzador al hombro; tras el disparo retrocede.
      if(v.held)actors.push({y:h.y+1,draw(c){const kick=MISSILES.reduce((m,[d])=>Math.max(m,t>q.fire+d?Math.max(0,1-(t-q.fire-d)/.16):0),0),up=ease(span(t,q.win,q.win+.35)),x=sx(h.x)+h.face*(4-kick*9),y=h.y+TOP-68-44*up-(t<q.take+.25?18*(1-span(t,q.take,q.take+.25)):0);prize(c,'launcher_scene',x,y,.72,{face:h.face,spin:h.face*(-.06-.5*up)});if(kick>0){renderer.halo(c,4,sx(h.x)-62,h.y+TOP-66,70*kick,.95);renderer.smoke(sx(h.x)+58,h.y+TOP-62,.8,1-kick,.9);}}});
      for(let i=0;i<3;i++){const m=rocket(v,t,i);if(m)actors.push({y:h.y+10,draw(c){for(let n=1;n<12;n++){const u=m.u-n*.028;if(u<0)break;const p=m.at(u);renderer.halo(c,n<4?4:1,sx(p[0]),p[1]+TOP,(n<4?17:11)-n*.6,.75*(1-n/12));renderer.smoke(sx(p[0]),p[1]+TOP,.24+n*.03,n/14,.55);}prize(c,'missile_scene',sx(m.x),m.y+TOP,.5,{spin:m.a});
        // Retícula del buscador sobre su blanco.
        const [tx,ty]=target(v,i),r=20+16*(1-m.u);c.save();c.translate(sx(tx),ty+TOP);c.rotate(time*2.2+i);c.strokeStyle='#74ecff';c.lineWidth=2;for(let n=0;n<4;n++){c.rotate(Math.PI/2);c.beginPath();c.arc(0,0,r,-.4,.4);c.stroke();}c.restore();}});}
      if(v.people>0){
        RUNNERS.forEach(([at,lane],i)=>{const u=v.people-at;if(u<0)return;const goal=h.x+120+i*34,x=Math.max(goal,v.cam+1010-u*330),y=376+lane;if(x>goal)actors.push({y,draw(c){civil(c,u,i,sx(x),y,-1);}});
          else actors.push({y,draw(c){const hop=Math.abs(Math.sin(u*6+i))*9;c.save();c.translate(0,-hop);civil(c,.09+i*.05,i,sx(x),y,-1);c.restore();}});});
        const u=v.people-.15,x=Math.max(h.x+66,v.cam+980-u*340);if(u>0)actors.push({y:372,draw(c){const k=(372-80)/286,stop=x<=h.x+66;shadow(c,sx(x),372+TOP,20*k);root.ArcadeStorySprites?.draw(c,'nadia',stop?1/11+.01:u,sx(x),372+TOP,86*k,true);}});
      }
      return{cam:v.cam,quiet:true,noChest:true,actors,zoom:v.zoom,quake:v.quake,fx:t<v.near?from.fx??480:t<q.take?sx(CHEST.x)+40:t<q.rest?430:sx(h.x)+30*ease(span(t,q.rest,q.win)),fy:t<v.near?from.fy??playFy(from.y):lerp(410,364,ease(span(t,q.win-.2,q.end))),script:v,
        lights(glow){if(v.open&&!v.held)glow(sx(CHEST.x),CHEST.y+20,300,2,.9);if(v.wreck)glow(sx(v.loco)+40,LOCO+20,440,4,.8);if(!v.wreck&&t>q.horn-1)glow(sx(v.loco)+300,LOCO+30,280,1,.7);for(let i=0;i<3;i++){const m=rocket(v,t,i);if(m)glow(sx(m.x),m.y+TOP,130,1,.8);}
          if(v.stuck)glow(sx(v.loco)+216,LOCO-20,110,1,.7);if(v.dawn>0){glow(980,240,620,4,.8*v.dawn);glow(760,430,460,1,.6*v.dawn);}if(v.white>0)glow(300,330,760,1,v.white);},
        above(c){
          if(v.dawn>0){c.save();c.globalCompositeOperation='lighter';for(let i=0;i<4;i++){const g=c.createLinearGradient(1000,60,300,520);g.addColorStop(0,'rgba(255,184,108,'+.17*v.dawn+')');g.addColorStop(1,'rgba(255,170,96,0)');c.fillStyle=g;c.beginPath();c.moveTo(1000,40+i*66);c.lineTo(1000,72+i*66);c.lineTo(260,560+i*40);c.lineTo(80,520+i*40);c.closePath();c.fill();}c.restore();}
          if(v.white>0){c.save();c.globalCompositeOperation='lighter';c.fillStyle='rgba(255,232,196,'+.9*v.white**2+')';c.fillRect(-400,-300,1800,1200);c.restore();}
        }};
    }
    // Golpes de la escena que dejan rastro en el suelo: astillas, humo y explosiones de verdad.
    function applyEnding(s,t,from){
      const v=ending(t,from),h=v.hero,q=v.q,p=s.player,k=1.28*Math.max(.79,(h.y-80)/286);s.cam=v.cam;
      Object.assign(p,{x:h.x,y:h.y,z:0,face:h.face,act:h.act==='throw'?'throw':h.act,age:h.age,weapon:null,roll:null,grab:null,pickup:null,stride:(h.travel/(72*k))%1,gaitWeight:h.act==='walk'?1:0,
        attack:h.act==='cross'?{name:'cross',t:Math.min(.2,(t-q.walk)*.5),hit:true}:h.act==='throw'?{name:'cross',t:Math.min(.28,(t-q.toss)*.7),hit:true}:null});
      if(last>t)last=0;const on=at=>last<at&&t>=at,fx=(type,x,y,z,more={})=>s.fx.push({type,x,y,z,...more});
      if(on(q.open))fx('chips',CHEST.x,CHEST.y+4,30,{kind:'trolley'});
      MISSILES.forEach(([d],i)=>{if(on(q.hit+d)){const [x,y]=target(v,i);fx('blast',x,LOCO,Math.max(10,LOCO-y),{radius:92});}});
      if(on(q.boom)){for(const dx of [-140,-20,90,180])fx('blast',v.loco+dx,LOCO,50+Math.abs(dx)*.3,{radius:130});fx('slam',v.loco,LOCO,0,{radius:190});}
      last=t;return v;
    }
    return{applyIntro,introView,applyEnding,endingView};
  }
  const api={PLAY,playFy,edge,INTRO,ARRIVED,ENTER,SPOT,CHEST,STAND,LOCO,intro,ending,cues,train,create};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ArcadeTrenStage=api;
})(typeof window!=='undefined'?window:globalThis);
