(function(root){
  'use strict';
  // La batalla que se ve al fondo de la misión 03: un duelo de cazas, una barrera antiaérea
  // contra tres bombarderos y una patrulla que cruza dejando estelas. Todo sale de las hojas de
  // la misión. Nada de esto toca la partida: son funciones de la hora y del encuadre.
  const CYCLE=44,DUEL=[2,14.5],BARRAGE=[17,31],PATROL=[34,41];
  const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),ease=u=>{u=clamp(u);return u*u*(3-2*u);};
  const rnd=n=>{const s=Math.sin(n*127.1+311.7)*43758.5453;return s-Math.floor(s);};
  // Lejanía: lo de lejos apenas se mueve con la cámara, igual a lo ancho que a lo alto.
  const FAR=.1;
  function moment(time){
    const u=((time%CYCLE)+CYCLE)%CYCLE,pass=Math.floor(time/CYCLE),inside=([a,b])=>u>=a&&u<b?u-a:-1;
    return{pass,duel:inside(DUEL),barrage:inside(BARRAGE),patrol:inside(PATROL)};
  }
  // Duelo: el perseguido va delante; tocado a los 5,6 s, cae en espiral y estalla bajo las nubes.
  const HIT=5.6,CRASH=9.6;
  function duel(age,w,h){
    const line=(s,lag)=>({x:w+110-(s-lag)*128,y:h*.25+Math.sin((s-lag)*1.15)*h*.075-(s-lag)*3,turn:Math.cos((s-lag)*1.15)*.17});
    const hunter=line(age,1.35),prey=line(Math.min(age,HIT),0);
    if(age>HIT){const f=age-HIT;prey.x-=f*92;prey.y+=f*f*h*.031;prey.turn+=-f*.24;prey.roll=f;}
    // Quien persigue remonta y se aleja cuando ya no tiene blanco.
    if(age>HIT+1){const f=age-HIT-1;hunter.y-=f*f*5;hunter.turn+=Math.min(.3,f*.12);}
    return{hunter,prey,burning:age>HIT&&age<CRASH,down:age>=CRASH,firing:age>2.2&&age<HIT&&Math.floor(age*2)%3!==2};
  }
  // Barrera: tres bombarderos cruzan alto; al del medio lo alcanzan y se descuelga de la formación.
  const STRUCK=6.4,BURST=11.2;
  function bomber(i,age,w,h){
    const p={x:-90-i*74+age*(w+320)/14,y:h*.13+(i===1?0:15)+Math.sin(age*.9+i)*3,turn:0,burning:false,down:false};
    if(i===1&&age>STRUCK){const f=age-STRUCK;p.x-=f*f*4;p.y+=f*f*h*.017;p.turn=Math.min(.55,f*.11);p.burning=age<BURST;p.down=age>=BURST;}
    return p;
  }
  const puffs=(age,w,h)=>Array.from({length:3},(_,k)=>{const beat=age*1.9+k*.33,id=Math.floor(beat),life=beat-id;return{id:id*3+k,life,x:w*(.16+rnd(id*3.1+k)*.72),y:h*(.05+rnd(id*7.7+k)*.27)};});
  function glow(c,x,y,r,rgb,a){if(a<=.004)return;c.save();c.globalCompositeOperation='screen';const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,'rgba('+rgb+','+a.toFixed(3)+')');g.addColorStop(1,'rgba('+rgb+',0)');c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);c.restore();}
  function create(art){
    // El caza de la lámina mira a la izquierda; `dir` 1 lo voltea.
    function jet(c,p,width,dir=-1,alpha=1){c.save();c.globalAlpha*=alpha;c.translate(Math.round(p.x),Math.round(p.y));c.scale(-dir,1);c.rotate(p.turn||0);art(c,'jet',-width/2,-width*.2,width,width*.41);c.restore();}
    // Tobera: llama corta que late, detrás del aparato.
    function burner(c,x,y,dir,size,time){const f=1+.35*Math.sin(time*47)+.2*Math.sin(time*31);for(const [k,color]of [[1,'#ff8a3c'],[.62,'#ffd27a'],[.3,'#fff6da']]){const l=Math.round(size*2.2*f*k),t=Math.max(1,Math.round(size*.34*k));c.fillStyle=color;c.fillRect(Math.round(dir>0?x-l:x),Math.round(y-t/2),l,t);}}
    function trail(c,points,size,tone){for(const [i,q]of points.entries()){const k=i/points.length,r=Math.max(1,Math.round(size*(.4+k*1.1)));c.globalAlpha=(1-k)*.5;c.fillStyle=tone;c.fillRect(Math.round(q.x-r),Math.round(q.y-r*.7),r*2,Math.round(r*1.4));c.fillRect(Math.round(q.x-r*.7),Math.round(q.y-r),Math.round(r*1.4),r*2);}c.globalAlpha=1;}
    function boom(c,x,y,radius,age,life=1.05){if(age<0||age>life)return;root.ArcadeImpact?.draw(c,{x,y,radius,kind:'rocket',life:life-age,duration:life});glow(c,x,y,radius*3.4,'255,190,120',.5*Math.pow(1-age/life,1.6));}
    function sky(c,time,camera,w,h,rise){
      const m=moment(time),dx=-(camera.x*FAR)%60,dy=rise*FAR;
      c.save();c.translate(Math.round(dx),Math.round(dy));
      if(m.duel>=0){
        const age=m.duel,d=duel(age,w,h);
        if(age>HIT){trail(c,Array.from({length:16},(_,i)=>duel(Math.max(HIT,Math.min(age,CRASH)-i*.13),w,h).prey).slice(0,Math.ceil((Math.min(age,CRASH)-HIT)/.13)),6,'#3b3d46');}
        if(!d.down){jet(c,d.prey,58);burner(c,d.prey.x+27,d.prey.y+1,-1,d.burning?7:4,time);if(d.burning)glow(c,d.prey.x,d.prey.y,60,'255,150,70',.4);}
        jet(c,d.hunter,58);burner(c,d.hunter.x+27,d.hunter.y+1,-1,5,time);
        if(d.firing)for(let i=0;i<4;i++){const u=(age*3.2+i/4)%1,x=d.hunter.x-32+(d.prey.x-d.hunter.x+40)*u,y=d.hunter.y+(d.prey.y-d.hunter.y)*u;c.fillStyle=i%2?'#ffd27a':'#fff3cf';c.fillRect(Math.round(x),Math.round(y),7,1);}
        boom(c,duel(HIT,w,h).prey.x,duel(HIT,w,h).prey.y,26,age-HIT,.8);
        const end=duel(CRASH,w,h).prey;boom(c,end.x,end.y,62,age-CRASH,1.3);
      }
      if(m.barrage>=0){
        const age=m.barrage,decor=root.ArcadeSceneryAnimation,guns=[w*.52-camera.x*.025-dx+130,w*.52-camera.x*.025-dx+250];
        for(let i=0;i<3;i++){const p=bomber(i,age,w,h);if(p.down)continue;
          if(p.burning){trail(c,Array.from({length:14},(_,k)=>bomber(1,Math.max(STRUCK,age-k*.16),w,h)),7,'#34353d');glow(c,p.x,p.y,66,'255,150,70',.42);}
          c.save();c.translate(Math.round(p.x),Math.round(p.y));c.rotate(p.turn);decor?.draw(c,'plane',time,0,13,78,.95,i*3);if(p.burning){c.translate(-6,2);burner(c,0,0,1,9,time);}c.restore();}
        if(age<12.4)for(const q of puffs(age,w,h)){
          // Trazadora desde el portaaviones y, al llegar, la nube negra con su destello.
          const from=guns[q.id%2],base=205;
          if(q.life<.42){const u=q.life/.42;for(let k=0;k<3;k++){const v=clamp(u-k*.07);c.fillStyle=k?'#ffb35c':'#fff1c4';c.fillRect(Math.round(from+(q.x-from)*v),Math.round(base+(q.y-base)*v),2,k?3:4);}if(u<.18)glow(c,from,base,34,'255,206,130',.5);}
          else{const u=(q.life-.42)/.58,r=4+u*11;if(u<.25)glow(c,q.x,q.y,58,'255,214,150',.55*(1-u*4));c.globalAlpha=(1-u)*.72;for(const [ox,oy,k]of [[0,0,1],[-.8,.2,.7],[.8,-.1,.75],[.1,-.7,.6]]){c.fillStyle=k===1?'#4a4c56':'#34363f';const z=Math.round(r*k);c.fillRect(Math.round(q.x+ox*r-z),Math.round(q.y+oy*r-z*.7),z*2,Math.round(z*1.4));}if(u<.16){c.globalAlpha=1;c.fillStyle='#fff0c0';c.fillRect(Math.round(q.x-3),Math.round(q.y-3),6,6);}c.globalAlpha=1;}
        }
        const hit=bomber(1,STRUCK,w,h),end=bomber(1,BURST,w,h);boom(c,hit.x,hit.y,34,age-STRUCK,.9);boom(c,end.x,end.y,80,age-BURST,1.5);
      }
      if(m.patrol>=0){
        const age=m.patrol;for(const [i,[ox,oy]]of [[0,0],[-62,20],[-62,-20]].entries()){
          const x=-120+age*(w+420)/6+ox,y=h*.2-age*7+oy,p={x,y,turn:.05};
          // Estela blanca que se deshace.
          for(let k=0;k<22;k++){c.globalAlpha=.34*(1-k/22);c.fillStyle='#f3f7f4';c.fillRect(Math.round(x-34-k*13),Math.round(y+2+k*.7+Math.sin(k+time*2)*k*.08),13,k<8?2:3);}c.globalAlpha=1;
          jet(c,p,64,1);burner(c,x-30,y+1,1,7,time+i);glow(c,x-34,y+1,30,'255,190,120',.35);
        }
      }
      c.restore();
    }
    // Despegue rasante: el caza de siempre, ahora de frente a su rumbo y con la posquema
    // encendida, que ilumina la cubierta por la que pasa.
    function launch(c,time,camera,w){
      const x=(time*220)%9500-500,y=184-Math.sin(time*.4)*35;if(x<camera.x-420||x>camera.x+w+420)return;
      for(let k=0;k<12;k++){c.globalAlpha=.2*(1-k/12);c.fillStyle='#e8efe9';c.fillRect(Math.round(x-92-k*17),Math.round(y+4+k*.6),17,3);}c.globalAlpha=1;
      jet(c,{x,y},170,1);burner(c,x-80,y+4,1,17,time);glow(c,x-92,y+4,74,'255,178,104',.55);glow(c,x-70,614,170,'255,178,104',.16);
    }
    // Balizas de la pista: una luz recorre la cubierta hacia la proa.
    function runway(c,time,camera,w){
      for(let x=Math.ceil((camera.x-40)/90)*90;x<Math.min(7800,camera.x+w+40);x+=90){
        const k=Math.max(0,1-(((time*520-x)%1500+1500)%1500)/330);
        c.fillStyle='#12191d';c.fillRect(x-3,617,7,3);c.fillStyle=k>.05?'#c9fff6':'#3f7f86';c.fillRect(x-2,615,5,2);
        if(k>.05)glow(c,x,615,16+20*k,'120,240,232',.55*k);
      }
    }
    return{sky,launch,runway,glow};
  }
  const api={CYCLE,DUEL,BARRAGE,PATROL,FAR,moment,duel,bomber,puffs,create};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ArcadeAirTheatre=api;
})(typeof window!=='undefined'?window:globalThis);
