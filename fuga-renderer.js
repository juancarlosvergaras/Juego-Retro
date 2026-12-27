(function(root){
  'use strict';
  // Fuga del Sol en perspectiva. Cada objeto se dibuja según el metro de carretera en que está
  // (fuga-route.js): el paisaje se funde de un escenario al siguiente y los túneles tienen
  // paredes y techo propios, así que no hay un «cambio de tramo» en pantalla.
  const Tabano=root.FugaTabano,R=root.FugaRoad,T=root.FugaRoute,B=root.FugaCombat,A=root.FugaArt,W=960,H=540,{clamp,span}=T;
  const paths={
    cars:'assets/sprites/fuga-coches-dano.webp',tanker:'assets/sprites/fuga-cisterna.webp',things:'assets/sprites/fuga-objetos.webp',
    drift:'assets/sprites/fuga-derrape.webp',officer:'assets/sprites/fuga-agente.webp',barrier:'assets/sprites/fuga-valla.webp',
    verge:'assets/sprites/fuga-arcenes.png',edge:'assets/sprites/fuga-borde.webp',tunnel:'assets/sprites/fuga-tunel.webp',
    portals:'assets/sprites/fuga-portales.webp',ronda:'assets/sprites/fuga-portal-ronda.webp',sierra:'assets/sprites/fuga-sierra.webp',
    sky:'assets/worlds/fuga-costa.webp',industry:'assets/worlds/mission-04/carretera-atardecer-v1.png',city:'assets/worlds/ciudad-fondo-v2.png',
    props:'assets/worlds/fuga-ruta.png',materials:'assets/worlds/fuga-superficies.png',
    heli:'assets/sprites/tabano-24.webp',ramp:'assets/sprites/rampa-obra-tabla.webp',
    fire:'assets/sprites/fuga-llamas-8.webp',smoke:'assets/sprites/humo-cenit-8.webp',blast:'assets/sprites/explosion-cenit-8.webp'
  };
  const rows={boss:0,sedan:1,turret:2,truck:3,traffic:4};
  const frames=[
    [6,3,498,494],[521,10,491,482],[1031,5,503,486],
    [35,521,369,498],[499,517,506,494],[1026,551,510,468]
  ];
  // Cámara: nueve metros detrás del punto de vista y 3,17 m sobre el asfalto. Las escenas mueven
  // `s.view` (metro, lateral, altura) y el juego la deja pegada al coche.
  function lens(s){
    const v=s.view||{},z0=v.z??s.z,x0=v.x??s.x*.76,lift=2470*(v.lift??1),horizon=(v.horizon??200)+Math.sin(z0/340)*8;
    const base=R.center(z0),heading=R.slope(z0)+(v.yaw||0);
    return{z:z0,horizon,lift,heading,project(z,x=0,h=0){const d=z-z0,k=780/Math.max(4,d+9);
      return{x:480+(R.center(z)-base-heading*d+x-x0)*k,y:horizon+lift/Math.max(4,d+9)-h*k,k};}};
  }
  // Del puntero a la calzada: el coche que hay debajo o, si no, el punto del suelo (o del aire).
  function aim(s,px,py){
    const cam=lens(s);let best=null,near=1e9;
    for(const n of [...s.cars,...(s.duel&&B.visible(s)?[s.boss]:[]),...s.hazards]){
      const d=n.z-s.z,m=B.models[n.kind];if(d<4||d>B.RANGE||n.gone||n.kind==='fire'||n.kind==='traffic'&&!n.crash)continue;
      const p=cam.project(n.z,n.x,n.h||0),w=Math.max(20,(m?m.w:2.2)*p.k*1.12),h=Math.max(20,(m?m.h:1.7)*p.k*1.15);
      if(Math.abs(px-p.x)<w/2&&py<p.y+8&&py>p.y-h-6&&d<near&&!(n.crash&&best)){near=d;best=n;}
    }
    const below=py-cam.horizon,d=clamp(below>14?cam.lift/below-9:150,8,150),p=cam.project(s.z+d,0);
    const ground=cam.horizon+cam.lift/(d+9);
    return{id:best?.id,d,x:clamp((px-p.x)/p.k,-16,16),h:clamp((ground-py)/p.k,.2,12)};
  }
  function create(c,art){
    const light=root.FugaLight.create(c,art);
    c.imageSmoothingEnabled=false;
    const poly=(color,q)=>{c.fillStyle=color;c.beginPath();c.moveTo(q[0],q[1]);for(let i=2;i<q.length;i+=2)c.lineTo(q[i],q[i+1]);c.closePath();c.fill();};
    function backdrop(cam){
      const v=T.sky(cam.z),pano=art[v.pano],sw=pano.width*v.crop,sx=(pano.width-sw)*(.5+clamp(cam.heading*1.1,-.48,.48)),low=cam.horizon+14;
      c.drawImage(pano,sx,0,sw,pano.height*v.height,0,0,W,low);
      if(v.veil>0){c.fillStyle='rgba('+v.tint+','+v.veil.toFixed(3)+')';c.fillRect(0,0,W,low);}
      if(v.sierra>0){
        const tall=120*(.45+.75*v.sierra),wide=1536*1.2,top=low-tall*v.sierra,at=-(((cam.heading*620+cam.z*.012)%wide)+wide)%wide;
        c.save();c.beginPath();c.rect(0,0,W,low);c.clip();for(let x=at;x<W;x+=wide)c.drawImage(art.sierra,Math.round(x),Math.round(top),wide,tall);c.restore();
      }
    }
    function draw(s,{ui=true}={}){
      c.save();c.imageSmoothingEnabled=false;
      if(s.shake>0)c.translate(Math.sin(s.age*91)*s.shake*11,Math.cos(s.age*75)*s.shake*6);
      const cam=lens(s),{project,horizon}=cam,here=cam.z,objects=[];
      const put=(z,paint)=>objects.push({z,paint});
      const roof=T.tunnels.find(t=>here<t.to+4&&t.from<here+560),inside=!!roof&&here>roof.from-8,blind=roof&&!inside?roof.from:Infinity;
      const ghost=z=>clamp((here+470-z)/70);
      backdrop(cam);
      const yaw=s.slip+Math.atan2(s.vx,Math.max(25,s.speed))*.42;
      light.ground(s,cam,yaw,inside?null:roof);

      // ── Piezas fijas ──
      function structure(index,p,meters,side=1,alpha=1,sea=true){
        const f=frames[index],width=Math.round(meters*p.k),height=Math.round(width*f[3]/f[2]);
        if(width<2||alpha<=0||Math.abs(p.x-480)>480+width)return;
        c.save();c.translate(Math.round(p.x),Math.round(p.y));c.scale(side,1);c.globalAlpha=alpha;
        if(index!==0&&index!==5){c.fillStyle='#22152d66';c.beginPath();c.ellipse(0,0,width*.4,height*.034,0,0,Math.PI*2);c.fill();}
        if(sea&&(index===0||index===4)&&height>30){
          // Los apoyos se reflejan en el mar con sus propios píxeles.
          const [sx,sy,sw,sh]=f,limit=Math.min(height*.27,540-p.y);
          for(let y=0;y<limit;y+=3){
            const wobble=Math.round(Math.sin(y*.72-s.age*3)*4+Math.sin(s.age*5+y*.26)*3);
            c.globalAlpha=alpha*.47*(1-y/limit);c.drawImage(art.props,sx,sy+sh-(y+3)*sh/height,sw,3*sh/height,-width*.5+wobble,y,width,3);
          }
          c.globalAlpha=alpha;
        }
        c.drawImage(art.props,...f,-Math.round(width*(index===3?.78:.5)),-height,width,height);c.restore();
      }
      function verge(index,p,meters,alpha=1,flip=1){
        const w=p.k*meters,h=w*224/256;if(w<2||alpha<=0||Math.abs(p.x-480)>480+w)return;
        c.save();c.globalAlpha=alpha;c.translate(p.x,p.y);c.scale(flip,1);c.drawImage(art.verge,index%2*256,Math.floor(index/2)*224,256,224,-w/2,-h,w,h);c.restore();
      }
      // Cada objeto se comprueba contra la costa de su propio metro: si no hay tierra, no crece.
      const land=(z,side,x,half)=>T.shore(z,side)>x+half&&!T.tunnelAt(z,20);
      const stride=root.FugaLight.stride;
      for(let z=Math.ceil((here-3)/stride)*stride;z<here+360;z+=stride){
        if(z>blind||T.tunnelAt(z,9))continue;const side=z/stride%2?-1:1;
        put(z,()=>structure(3,project(z,side*8.2),5.8,side));
      }
      for(const z of T.towers)if(z>here-3&&z<here+470)put(z,()=>structure(0,project(z),37,1,ghost(z)));
      for(let z=Math.ceil((here-3)/21)*21;z<Math.min(here+470,blind-6);z+=21){
        const i=Math.round(z/21),side=i%2?-1:1,m=((i%7)+7)%7;
        put(z,()=>{
          const g=ghost(z);
          if(z<7000){
            if(i%13===4&&land(z,side,13.5,8))verge(2,project(z,side*13.5),10.5,g,side);
            else if(i%3&&land(z,side,9.2,2))verge(0,project(z,side*9.2),8.4*(.84+.07*m),g,i%2?1:-1);
            else if(land(z,side,9.6,3))verge(1,project(z,side*9.6),5.2,g);
            if(i%4===1&&land(z,-1,21,6))verge(0,project(z+7,-(18+m)),9.6,g,-1);
          }else if(z<14100){
            // Los primeros cerros asoman bajos sobre la costa y crecen hacia el cañón.
            const grow=T.smooth(span(z,9500,10900)),x=22+m;
            if(i%3===0){const w=(15+Math.abs(i*7%15))*(.42+.58*grow);if(land(z,side,x,w*.45))structure(1,project(z,side*(x+(1-grow)*8)),w,side,g);}
            else if(i%5===0&&z>10900)structure(1,project(z,side*(44+m*3)),30,-side,g);
            else if(land(z,side,10,3.4))verge(1,project(z,side*10),5.5,g);
          }else if(z<19140){
            if(i%3===0)structure(2,project(z,side*(20+m)),13+Math.abs(i%10),side,g);
            else if(i%5===0)verge(2,project(z,side*13.5),10.5,g,side);
            else if(i%4===1)verge(3,project(z,side*(12+m)),11,g);
          }else if(z<23940){
            // Ronda Vieja: gasolineras, torres de alta tensión y patios de grúas pegados a la ciudad.
            if(i%4===0)structure(4,project(z,side*(30+m*2)),30,side,g,false);
            else if(i%4===1)verge(2,project(z,side*13.5),10.5,g,side);
            else if(i%4===2)verge(3,project(z,side*(14+m)),12,g);
            else if(i%8===3)structure(2,project(z,side*(24+m)),15,side,g);
          }else if(i%5===0)structure(4,project(z,side*(29+i%6)),32,side,g);
        });
      }
      for(const z of [210,1840])if(z>here&&z<here+550&&z<blind)put(z,()=>{
        const p=project(z,-44),width=p.k*12;
        if(p.x+width/2>0&&p.x-width/2<W)root.ArcadeSceneryAnimation?.draw(c,'lighthouse',s.age,p.x,p.y,width);
      });
      // Paneles de curva en el lado de fuera, girando con la carretera.
      for(let z=Math.ceil((here+2)/38)*38;z<Math.min(here+300,blind-10);z+=38){
        const bend=R.curvature(z);if(Math.abs(bend)<.00092||T.tunnelAt(z,12)||R.gates.some(g=>Math.abs(g-z)<9))continue;
        const side=bend>0?-1:1;put(z,()=>{const p=project(z,side*8.15),w=p.k*2.1,h=w*104/120;if(w>2)c.drawImage(art.edge,side<0?0:124,48,120,104,p.x-w/2,p.y-h,w,h);});
      }

      // ── Paredes, techo y barandillas: columnas de textura entre dos cortes de la carretera ──
      function strip(z0,z1,x,tall,paint){
        const a=project(z1,x),b=project(z0,x);if(x<0?b.x>=a.x:b.x<=a.x)return;
        const left=Math.max(0,Math.floor(Math.min(a.x,b.x))),right=Math.min(W,Math.ceil(Math.max(a.x,b.x))),step=b.k>26?4:b.k>9?3:2;
        for(let px=left;px<right;px+=step){
          const k=a.k+(b.k-a.k)*clamp((px+step/2-a.x)/(b.x-a.x)),z=here+780/k-9;
          paint(px,step,z,horizon+cam.lift/780*k,k*tall);
        }
        return[a,b];
      }
      const haze=(color,alpha,q)=>{if(alpha>.01)poly('rgba('+color.map(Math.round).join(',')+','+alpha.toFixed(3)+')',q);};
      if(roof){
        // Desde fuera el interior se ve siempre dentro de la boca: nunca por delante de ella.
        const start=Math.max(roof.from,here-5.5),stop=Math.min(roof.to,Math.max(here+330,roof.from+150)),shown=inside?1:clamp((here+540-roof.from)/60),style=roof.style,half=roof.half,tall=roof.roof;
        const cuts=[start];for(let z=Math.floor(start/4)*4+4;z<stop;z+=z-here>120?8:4)if(z>start+.05)cuts.push(z);cuts.push(stop);
        const tone=T.tone(clamp((start+stop)/2,roof.from+20,roof.to-20)).haze;
        if(shown>=1||inside)put(stop+.01,()=>{
          const p=project(stop),w=half*p.k,far=stop<roof.to?1:clamp((stop-here-230)/90);
          haze(tone,far,[p.x-w-1,p.y+1,p.x+w+1,p.y+1,p.x+w+1,p.y-tall*p.k-1,p.x-w-1,p.y-tall*p.k-1]);
        });
        // Mientras el portal aún asoma entre la bruma, su boca es solo sombra, con el mismo velo.
        if(shown>0&&shown<1)put(roof.from+.01,()=>{const p=project(roof.from),w=half*p.k;haze(tone,shown,[p.x-w,p.y+1,p.x+w,p.y+1,p.x+w,p.y-tall*p.k,p.x-w,p.y-tall*p.k]);});
        if(shown>=1)for(let n=cuts.length-2;n>=0;n--){
          const z0=cuts[n],z1=cuts[n+1];
          put(z1,()=>{
            const fade=clamp((z1-here)/215)*.94;
            for(const side of [-1,1]){
              const ends=strip(z0,z1,side*half,tall,(px,step,z,y,h)=>{
                const cell=Math.floor(z/8),u=(z/8-cell)*256,niche=((cell+(side>0?3:0))%6+6)%6===0;
                c.drawImage(art.tunnel,(style*2+(niche?1:0))*256+Math.min(255,u),0,1,240,px,y-h,step,h+1);
              });
              if(ends){const [a,b]=ends;haze(tone,fade,[a.x,a.y+1,b.x,b.y+1,b.x,b.y-tall*b.k-1,a.x,a.y-tall*a.k-1]);}
            }
            const over=tall-cam.lift/780,far=project(z1),near=project(z0),top=Math.max(-2,Math.floor(horizon-over*near.k)),low=Math.ceil(horizon-over*far.k);
            for(let y=top;y<low;y+=2){
              const k=(horizon-y-1)/over;if(k<=0)continue;
              const z=clamp(here+780/k-9,z0,z1),p=project(z),v=((z%8)+8)%8*20;
              c.drawImage(art.tunnel,style*348,244+Math.min(159,v),344,1,p.x-half*p.k,y,half*2*p.k,2);
            }
            haze(tone,fade,[far.x-half*far.k,horizon-over*far.k,far.x+half*far.k,horizon-over*far.k,near.x+half*near.k,horizon-over*near.k,near.x-half*near.k,horizon-over*near.k]);
          });
        }
        if(roof.from>here-6)put(roof.from,()=>{
          const p=project(roof.from),w=105*p.k,h=41.25*p.k,near=shown;
          c.globalAlpha=near;c.drawImage(roof.portal===2?art.ronda:art.portals,0,roof.portal===2?0:style*660,1680,660,p.x-w/2,p.y-h,w,h);c.globalAlpha=1;
        });
      }
      for(let z=Math.floor((here-4)/8)*8;z<Math.min(here+200,blind-1);z+=8){
        const z0=Math.max(z,here-5),z1=z+8;
        for(const side of [-1,1])if(T.rail(z+4,side))put(z1,()=>{
          const ends=strip(z0,z1,side*7.05,1.05,(px,step,at,y,h)=>c.drawImage(art.edge,((at/8)%1+1)%1*255,0,1,44,px,y-h,step,h));
          if(ends){const [a,b]=ends,t=T.tone(z);haze(t.haze,clamp((z1-here)/190)*.9+(1-t.sun)*.12,[a.x,a.y,b.x,b.y,b.x,b.y-1.05*b.k,a.x,a.y-1.05*a.k]);}
        });
      }

      // Chispas del costado que roza la valla: saltan hacia la cámara y caen.
      if(s.scrape>0)put(s.z-.05,()=>{const side=Math.sign(s.x),p=project(s.z,s.x),x=p.x+side*p.k*1.27,y=p.y-p.k*.55;
        for(let j=0;j<16;j++){const u=(s.age*2.6+j*.37)%1,fly=Math.sin(j*7.3)*.5+.5,size=Math.max(3,p.k*.05*(1.15-u));
          c.fillStyle='rgba('+(u<.35?'255,246,204':u<.7?'255,190,84':'226,98,40')+','+(1-u*u).toFixed(2)+')';
          c.fillRect(Math.round(x+u*p.k*(fly*.75-.3)),Math.round(y+p.k*(u*u*1.1-u*(.35+fly*.55))),Math.round(size*(1+fly*.8)),Math.round(size));}
      });
      // ── Huellas y humo de los neumáticos ──
      const tire=(mark,side)=>{const turn=Math.sin(mark.yaw);return project(mark.z+.12+side*.08*turn,mark.x-.76*turn+side*(1.05-.06*Math.abs(turn)));};
      for(let i=1;i<s.skids.length;i++){
        const b=s.skids[i],a=s.skids[i-1];if(!b.join||b.z<here-4)continue;
        for(const side of [-1,1]){const p=tire(a,side),q=tire(b,side),l=p.k*.075,r=q.k*.075;poly('#31323cc4',[p.x-l,p.y,p.x+l,p.y,q.x+r,q.y,q.x-r,q.y]);}
      }
      const cell=(sheet,size,u,x,y,r,alpha=1)=>{if(u<0||u>=1||r<1)return;c.globalAlpha=alpha;c.drawImage(sheet,Math.floor(u*8)*size,0,size,size,x-r,y-r,r*2,r*2);c.globalAlpha=1;};
      const flame=(row,at,x,y,w,h,alpha=1)=>{if(w<2)return;c.globalAlpha=alpha;c.drawImage(art.fire,((Math.floor(at)%8)+8)%8*72,row*80,72,80,x-w/2,y-h,w,h);c.globalAlpha=1;};
      function tireSmoke(p,turn){
        const density=Math.min(1,Math.abs(s.slip)/.55);if(density<.16)return;
        for(const side of [-1,1]){
          const axle=tire({x:s.x,z:s.z,yaw:turn},side);
          for(let j=4;j>=0;j--){
            const age=(s.age*2.4+j/5+(side+1)*.12)%1,r=(.28+.75*age)*p.k*density;
            cell(art.smoke,96,.18+age*.8,axle.x+(side*.25-Math.sin(turn)*.9)*p.k*age,axle.y+age*(18-26*age)-r*.42,r,(1-age)*density*.75);
          }
        }
      }
      // Humo y llamas de un vehículo tocado: aparecen con el daño y crecen con él.
      function burn(n,p,w,h){
        const wear=n.crash?1:1-n.hp/n.maxHp;if(wear<.34)return;
        const seed=(n.seed||3)*.37,puffs=n.crash?6:wear>.66?5:3;
        for(let j=0;j<puffs;j++){
          const u=(s.age*(n.crash?.7:1.15)+seed+j/puffs)%1,r=w*(.10+.30*u)*(.55+wear*.6);
          cell(art.smoke,96,.12+u*.84,p.x+Math.sin(seed*9+j*4+u*3)*w*.16,p.y-h*(.72+u*(.9+wear*.5)),r,(1-u)*(.4+wear*.45));
        }
        if(wear<.66)return;
        const fires=n.crash?3:wear>.85?2:1;
        for(let j=0;j<fires;j++){const f=w*(n.crash?.40:.30+.16*wear)*(1-j*.16);flame(0,s.age*11+j*3+seed*8,p.x+(j-(fires-1)/2)*w*.27,p.y-h*(n.crash?.56:.6),f,f*1.15);}
      }
      const spark=(x,y,size,turn)=>{c.fillStyle='#ffb143';c.beginPath();for(let k=0;k<12;k++){const r=k%2?size*.32:size,a=k*Math.PI/6+turn;c.lineTo(x+Math.cos(a)*r,y+Math.sin(a)*r);}c.fill();c.fillStyle='#fff6c7';c.fillRect(x-size*.2,y-size*.2,size*.4,size*.4);};
      function hero(){
        const p=project(s.z,s.x),w=p.k*2.65,h=w*176/256;
        c.fillStyle='#16162091';c.beginPath();c.ellipse(p.x,p.y-w*.032,w*(.45-Math.min(.16,(s.h||0)*.05)),Math.max(1,w*.055),0,0,7);c.fill();p.y-=(s.h||Tabano.rise(s))*p.k;
        c.save();if(s.respawnProtection>0)c.globalAlpha*=Math.max(.7,root.ArcadeProgression.respawnAlpha(s));c.translate(p.x,p.y+(s.bob||0));if(s.h)c.rotate(clamp(s.vx,-9,9)*.012);
        if(s.boost)for(const d of [-1,1])poly('#66e8fd',[d*w*.33,-h*.11,d*w*.24,-h*.11,d*w*.30,8+8*Math.sin(s.age*62)]);
        const pose=Math.min(12,Math.round(Math.abs(yaw)*12/.66));
        c.scale(yaw<0?-1:1,1);light.car(s,pose,yaw<0?-1:1,w*392/256,h);A.damage(c,s,pose,yaw<0?-1:1,h);c.restore();if(!s.h)tireSmoke(p,yaw);
        // Al tocar suelo, polvo a los dos lados.
        const since=s.time-(s.landed??-9);if(since<.5)for(const d of [-1,1])for(let j=0;j<3;j++)cell(art.smoke,96,.15+since*1.6,p.x+d*w*(.4+since*(.5+j*.25)),p.y-w*.05*j,w*(.12+since*.35),1-since*2);
        // Fogonazos de los cañones del capó.
        if(s.gun>.075&&s.shotSerial)for(const d of [-1,1]){const m=project(s.z+2.2,s.x+d*.62,1.05+(s.h||0));spark(m.x,m.y,p.k*(.17+.08*((s.shotSerial+d)&1)),s.shotSerial);}
      }
      // El Tábano: cuatro posiciones de rotor, tres inclinaciones y un velo que une las palas.
      function heli(n){
        const p=project(n.z,n.x),q=project(n.z,n.x,n.h),w=q.k*12,h=w/2,bank=n.tilt<-.25?0:n.tilt>.25?2:1,hurt=n.crash||n.hp<n.maxHp*.5?3:0;if(w<6)return;
        c.fillStyle='rgba(22,22,32,.4)';c.beginPath();c.ellipse(p.x,p.y,w*.3,Math.max(1,w*.03),0,0,7);c.fill();
        c.save();c.translate(q.x,q.y-h*.42);if(n.crash)c.rotate(Math.sin(n.spin*.9)*.9);
        const paint=()=>c.drawImage(art.heli,(Math.floor(s.age*30)&3)*256,(hurt+bank)*128,256,128,-w/2,-h*.58,w,h);
        c.globalAlpha=clamp((here+300-n.z)/60);paint();if(n.hit>.06){c.save();c.globalCompositeOperation='lighter';c.globalAlpha=.3;paint();c.restore();}
        c.globalAlpha=.1+.05*Math.sin(s.age*70);c.fillStyle='#e8dcf0';c.beginPath();c.ellipse(0,-h*.36,w*.36,h*.05,n.tilt*.2,0,7);c.fill();c.restore();
        const shooting=s.strafes.some(b=>b.age>=b.warn);if(shooting&&!n.crash)spark(q.x,q.y+h*.06,Math.min(26,q.k*.5)*(.7+.3*Math.sin(s.age*90)),s.age*9);
        burn(n,{x:q.x,y:q.y},w*.42,h*.7);
      }
      function vehicle(n){
        if(n.gone)return;if(n.kind==='heli')return heli(n);
        const m=B.models[n.kind],p=project(n.z,n.x),w=p.k*m.w,tank=n.kind==='tanker',th=tank?296:176,tw=tank?300:256,h=w*th/tw,sheet=tank?art.tanker:art.cars,sy=tank?0:rows[n.kind]*176;
        if(w<1.5||Math.abs(p.x-480)>480+w)return;
        const cloak=n.cloak||0,alpha=1-.93*cloak,lift=(n.h||0)*p.k;
        c.fillStyle='rgba(22,22,32,'+(.57*(1-cloak*.6)).toFixed(3)+')';c.beginPath();c.ellipse(p.x,p.y-w*.032,w*.45,Math.max(1,w*.055),0,0,7);c.fill();
        c.save();c.translate(p.x,p.y-lift);
        if(n.crash){c.translate(0,-h*.35);c.rotate(Math.sin(clamp(n.spin,-9,9)*.55)*.38);c.translate(0,h*.35);}else if(n.bump)c.rotate(n.vx*.012);
        c.globalAlpha=alpha*(n.kind==='boss'?1:clamp((here+760-n.z)/60));
        const stage=B.stageOf(n),part=n.crash?0:clamp((1-n.hp/n.maxHp)*3-(stage-1));
        const picture=k=>c.drawImage(sheet,k*tw,sy,tw,th,-w/2,-h,w,h);
        picture(stage);
        // Entre dos estados el siguiente va apareciendo encima: el daño no salta de dibujo en dibujo.
        if(stage>0&&stage<3&&part>.15&&w>24){c.globalAlpha*=part*.75;picture(stage+1);}
        if(n.hit>.06){c.save();c.globalCompositeOperation='lighter';c.globalAlpha*=.3;picture(stage);c.restore();}
        if(cloak>.05){
          // Camuflaje: el coupé se deshace en franjas que tiemblan con el fondo.
          for(let y=0;y<th;y+=6){const o=Math.sin(y*.22+s.age*9)*w*.05*cloak;c.globalAlpha=cloak*(.10+.09*Math.sin(y*.5-s.age*14));c.drawImage(sheet,stage*tw,sy+y,tw,6,-w/2+o,-h+y*h/th,w,6*h/th+1);}
          c.globalAlpha=cloak*.34;c.strokeStyle='#8ff2ff';c.lineWidth=1.5;c.beginPath();for(let k=0;k<=18;k++){const a=k/18*Math.PI,r=1+.05*Math.sin(k*3+s.age*20);c.lineTo(-Math.cos(a)*w*.47*r,-Math.sin(a)*h*.98*r-h*.02);}c.stroke();
        }
        c.restore();
        // Frenazo: los pilotos se encienden de golpe y marcan el carril.
        if(n.ram){const u=clamp(n.ram.t/Tabano.RAM.warn),on=n.ram.t>Tabano.RAM.warn||Math.sin(s.age*34)>-.2;if(on)for(const d of [-1,1]){const r=w*(.12+.10*u);c.save();c.globalCompositeOperation='lighter';c.globalAlpha=.75;const g=c.createRadialGradient(p.x+d*w*.3,p.y-h*.42,0,p.x+d*w*.3,p.y-h*.42,r);g.addColorStop(0,'#ffd0b0');g.addColorStop(.35,'#ff3a2a');g.addColorStop(1,'rgba(255,30,20,0)');c.fillStyle=g;c.fillRect(p.x+d*w*.3-r,p.y-h*.42-r,r*2,r*2);c.restore();}}
        // Las ruedas siguen levantando polvo: delatan al coupé escondido.
        if(cloak>.2)for(const d of [-1,1])for(let j=0;j<4;j++){const u=(s.age*2.6+j/4+d*.1)%1;cell(art.smoke,96,.2+u*.75,p.x+d*w*.36+d*u*w*.18,p.y-u*h*.22,w*(.06+.16*u),(1-u)*cloak*.8);}
        if(cloak<.5)burn(n,{x:p.x,y:p.y-lift},w,h);
        if(n.warn&&!n.crash&&n.flash<=0){const u=clamp(1-n.shot/.42),gx=p.x+(n.kind==='turret'?.24:.42)*w,gy=p.y-h*(n.kind==='turret'?.86:.62),r=3+7*u;c.fillStyle='rgba(255,236,150,'+(.35+.6*u).toFixed(2)+')';c.fillRect(gx-r,gy-1,r*2,2);c.fillRect(gx-1,gy-r,2,r*2);}
        if(n.flash>0&&!n.crash){const gun=n.kind==='turret'?[.24,.86]:n.kind==='sedan'?[.42,.62]:[0,.5];spark(p.x+gun[0]*w,p.y-h*gun[1],Math.min(30,p.k*.42),s.age*5);}
      }
      // ── Rampas y carriles marcados ──
      // La plancha se tiende en perspectiva desde el asfalto hasta el borde de salto, con sus costados.
      for(const r of Tabano.ramps)if(r.z>here-1&&r.z-Tabano.LENGTH<Math.min(here+360,blind))put(r.z+.02,()=>{
        const L=Tabano.LENGTH,lip=Tabano.LIP,half=2.15,from=Math.max(r.z-L,here-4),at=(z,x)=>project(z,x,lip*(z-r.z+L)/L),near=project(from,r.x);if(near.k*half<3)return;
        c.globalAlpha=ghost(r.z);const n=near.k>60?40:near.k>20?26:12,back=project(r.z,r.x);
        poly('rgba(18,14,24,.5)',[near.x-near.k*half*1.06,near.y+1,near.x+near.k*half*1.06,near.y+1,back.x+back.k*half*1.12,back.y,back.x-back.k*half*1.12,back.y]);
        for(const side of [-1,1]){const a=project(from,r.x+side*half),b=project(r.z,r.x+side*half),t=at(r.z,r.x+side*half),u=at(from,r.x+side*half);poly('#2b2230',[a.x,a.y,b.x,b.y,t.x,t.y,u.x,u.y]);poly('#4a3a3c',[a.x,(a.y*3+u.y)/4,b.x,(b.y+t.y)/2,t.x,t.y,u.x,u.y]);}
        for(let i=n-1;i>=0;i--){
          const z0=from+(r.z-from)*i/n,z1=from+(r.z-from)*(i+1)/n,a=at(z0,r.x),b=at(z1,r.x),v0=1-(z1-r.z+L)/L,dv=(z1-z0)/L,k=(a.k+b.k)/2,w=k*half*2;
          c.drawImage(art.ramp,0,v0*160,224,Math.max(1,dv*160),(a.x+b.x)/2-w/2,b.y,w,Math.max(1,a.y-b.y+1));
        }
        c.globalAlpha=1;});
      const stripe=(x,half,near,length,color)=>{for(let d=near;d<length;d+=6)put(s.z+d+6,()=>{const a=project(s.z+d+6,x-half),b=project(s.z+d+6,x+half),e=project(s.z+d,x+half),f=project(s.z+d,x-half);poly(color(d),[a.x,a.y,b.x,b.y,e.x,e.y,f.x,f.y]);});};
      for(const b of s.strafes){
        const firing=b.age>=b.warn,u=clamp(b.age/b.warn);
        stripe(b.x,b.half,-3,84,d=>'rgba(255,'+(firing?120:58)+',50,'+((firing?.30:.12+.22*u)*(.72+.28*Math.sin(s.age*22-d*.12))).toFixed(3)+')');
        if(firing)for(let j=0;j<9;j++){const d=3+((j*9.7+(b.age-b.warn)*150)%74),z=s.z+d;put(z,()=>{const p=project(z,b.x+Math.sin(j*5+s.age*31)*b.half*.7);spark(p.x,p.y-p.k*.2,p.k*(.2+.1*(j&1)),j);cell(art.smoke,96,.2+(j%4)*.15,p.x,p.y-p.k*.5,p.k*.5,.6);});}
      }
      if(s.boss.ram)stripe(s.boss.ram.x,1.3,2,clamp(s.boss.z-s.z,8,60),()=>'rgba(255,58,44,'+(.16+.14*Math.sin(s.age*24)).toFixed(3)+')');
      // ── Objetos vivos ──
      for(const pack of [...R.repairs,...s.drops])if(pack.z>here&&pack.z<Math.min(here+320,blind+90)&&!pack.taken)put(pack.z,()=>A.repair(c,project(pack.z,pack.x),s.age));
      R.gates.forEach((z,i)=>{
        if(z<here-3||z>here+380||z>blind)return;
        put(z,()=>{
          const a=project(z),b=project(z+2);
          for(let j=-6;j<6;j++)for(let row=0;row<2;row++){const p=row?b:a;c.fillStyle=(j+row)%2?'#fff3c2':'#262638';c.fillRect(p.x+j*p.k,p.y-2,p.k+1,Math.max(2,(a.y-b.y)*.5));}
          structure(5,a,17,1,clamp((here+380-z)/50));
          if(a.k>3){c.save();c.font='bold '+Math.round(a.k*1.45)+'px Consolas,monospace';c.textAlign='center';c.fillStyle='#fff4bd';c.fillText('META 0'+(i+1),a.x,a.y-a.k*10.5);c.restore();}
        });
      });
      for(const post of s.posts){
        const z=post.z,elapsed=post.hitAt===null?0:s.time-post.hitAt,travel=post.hitAt!==null&&elapsed<.9?post.impactSpeed*elapsed*(1-.42*elapsed):0;
        if(z+travel<here-4||z>Math.min(here+470,blind))continue;
        put(z+travel,()=>{
          const p=project(z+travel,post.x),w=3.48*p.k,h=w*art.barrier.height/art.barrier.width;
          if(post.hitAt===null){
            c.fillStyle='#23242f67';c.beginPath();c.ellipse(p.x,p.y,w*.47,h*.11,0,0,Math.PI*2);c.fill();
            c.globalAlpha=ghost(z);c.drawImage(art.barrier,p.x-w/2,p.y-h,w,h);c.globalAlpha=1;
          }else if(elapsed<.9)for(let i=0;i<4;i++){
            const dx=(i-1.5)*(.25+elapsed*1.85)*w,jump=elapsed*(3.4-elapsed*5)*p.k;
            c.save();c.translate(p.x+dx,p.y-h*.5-jump);c.rotate((i-1.5)*elapsed*3);c.drawImage(art.barrier,i*art.barrier.width/4,0,art.barrier.width/4,art.barrier.height,-w/8,-h/2,w/4,h);c.restore();
          }
        });
        if(z+1.55<here-3)continue;
        put(z+1.55,()=>{
          const p=project(z+1.55,post.officerX),running=post.phase==='run',frame=running?1+Math.floor(post.steps/1.95*8)%8:0,face=running?post.side:-post.side,scale=p.k*1.76/88;
          c.fillStyle='#22202d7d';c.beginPath();c.ellipse(p.x,p.y,p.k*.28,p.k*.07,0,0,Math.PI*2);c.fill();
          c.save();c.globalAlpha=ghost(z);c.translate(p.x,p.y);c.scale(scale*face,scale);c.drawImage(art.officer,frame*96,0,96,100,-48,-96,96,100);c.restore();
        });
      }
      for(const n of [...s.cars,s.boss])if(n.z>here-4&&n.z<Math.min(here+820,blind+150))put(n.z,()=>vehicle(n));
      if(s.z>here-6)put(s.z,()=>{s.under?.(c,project);if(!s.hideHero)hero();s.over?.(c,project);});
      for(const extra of s.extras||[])if(extra.z>here-6)put(extra.z,()=>extra.draw(c,project(extra.z,extra.x),project));
      function ring(z,x,radius,hot){
        c.save();c.beginPath();for(let i=0;i<=32;i++){const a=Math.PI*i/16,p=project(z+Math.sin(a)*radius,x+Math.cos(a)*radius);if(i)c.lineTo(p.x,p.y);else c.moveTo(p.x,p.y);}
        c.closePath();c.fillStyle='#e32b3238';c.fill();c.strokeStyle=hot?'#ff917a':'#fb4644';c.lineWidth=2;c.stroke();c.restore();
      }
      for(const g of s.grenades){
        if(g.ty>here-3&&g.ty<here+220&&g.age<g.flight+g.fuse)put(g.ty+.03,()=>ring(g.ty,g.tx,g.radius,Math.sin(g.age*18)>0));
        if(g.y>=here-2&&g.age<g.flight+g.fuse)put(g.y,()=>{const p=project(g.y,g.x);root.ArcadeGrenades.body(c,p.x,p.y-(g.height+.12)*p.k,g.age<g.flight?g.age*9:0,p.k*.045);});
      }
      const thing=(index,p,size,turn=0,alpha=1)=>{const r=size*p.k;if(r<1)return;c.save();c.globalAlpha=alpha;c.translate(p.x,p.y-r*.5);if(turn)c.rotate(turn);c.drawImage(art.things,index%8*72,Math.floor(index/8)*72,72,72,-r/2,-r/2,r,r);c.restore();};
      for(const n of s.hazards){
        if(n.mark&&n.age<n.mark.at&&n.mark.z>here)put(n.mark.z+.05,()=>ring(n.mark.z,n.mark.x,1.9,Math.sin(n.age*22)>0));
        if(n.z<here-3||n.z>Math.min(here+260,blind+150))continue;
        put(n.z,()=>{
          const p=project(n.z,n.x),q=project(n.z,n.x,n.h);
          if(n.kind==='fire'){
            const fade=clamp(n.age*4)*clamp((7-n.age)/1.2);
            c.fillStyle='rgba(255,122,40,'+(.24*fade).toFixed(3)+')';c.beginPath();c.ellipse(p.x,p.y,p.k*2,p.k*.32,0,0,7);c.fill();
            for(let j=0;j<2;j++)flame(1,s.age*12+j*4+(n.seed||0),p.x+(j-.5)*p.k*1.1,p.y+p.k*.06*j,p.k*2.3,p.k*2.1*fade);
            return;
          }
          c.fillStyle='#1a162466';c.beginPath();c.ellipse(p.x,p.y,p.k*.95/(1+n.h*.12),p.k*.18,0,0,7);c.fill();
          if(n.kind==='barrel')thing(((Math.floor(n.spin*2)%8)+8)%8,q,2.3);
          else if(n.kind==='rock')thing(8+((Math.floor(n.spin*2.4+n.age*(n.h>0?9:0))%8)+8)%8,q,2.9);
          else thing(16+(Math.floor(s.age*9)&1),{...q,y:q.y+q.k*.26},1.9);
        });
      }
      for(const d of s.debris)if(d.z>here-2&&d.z<here+200)put(d.z,()=>thing(20+d.kind,project(d.z,d.x,d.h),1.25,d.spin,clamp((3-d.age)*2)));
      for(const m of s.rockets)put(m.z,()=>{
        const p=project(m.z,m.x,m.h);
        for(let j=1;j<=9;j++){const b=project(Math.max(here-4,m.z-j*3.4),m.x-m.side*Math.max(0,.35-m.age)*j*.3,m.h);cell(art.smoke,96,.1+j*.085,b.x+Math.sin(j*4+m.age*20)*b.k*.1,b.y,b.k*(.14+j*.05),.75-j*.07);}
        thing(18+(Math.floor(m.age*30)&1),{...p,y:p.y+p.k*.6},1.35,m.roll);
      });
      for(const b of s.bolts)if(b.z>here)put(b.z,()=>{
        const at=(z,back)=>project(z,b.X-b.vX*back-R.center(z),b.h-b.vh*back),tail=Math.min(.022,b.age),p=at(b.z,0),q=at(b.z-b.vz*tail,tail);
        c.lineCap='round';c.strokeStyle='#ff9d3cb0';c.lineWidth=Math.max(2,p.k*.17);c.beginPath();c.moveTo(q.x,q.y);c.lineTo(p.x,p.y);c.stroke();
        c.strokeStyle='#fff6c4';c.lineWidth=Math.max(1,p.k*.07);c.beginPath();c.moveTo((q.x+p.x)/2,(q.y+p.y)/2);c.lineTo(p.x,p.y);c.stroke();
      });
      for(const shot of s.shots)if(shot.z>=here)put(shot.z,()=>{
        const p=project(shot.z,shot.x,.72),q=project(shot.z+3.4,shot.x-shot.vx*.028,.8),w=Math.max(2.5,p.k*.11);
        c.lineCap='round';c.strokeStyle='#ff4a35c8';c.lineWidth=w*2;c.beginPath();c.moveTo(q.x,q.y);c.lineTo(p.x,p.y);c.stroke();c.strokeStyle='#ffe9a8';c.lineWidth=w;c.stroke();
      });
      for(const b of s.blasts)if(b.z>s.z-1)put(b.z-.6,()=>{
        const p=project(b.z,b.x,b.spark?b.h:0);
        if(b.spark){spark(p.x,p.y,Math.max(4,p.k*.3)*(1-b.age*3),b.id);return;}
        const r=Math.min(230,p.k*b.size*.62);cell(art.blast,192,b.age/.8,p.x,p.y-r*.62,r,b.z<s.z+4?.45:1);
      });
      objects.sort((a,b)=>b.z-a.z);for(const o of objects)o.paint();
      // A toda velocidad el aire se estira en los bordes.
      const rush=clamp((s.speed-86)/14)*(s.boost?1:.4);
      if(ui&&rush>.02){c.strokeStyle='rgba(214,242,255,'+(.34*rush).toFixed(3)+')';c.lineWidth=2;c.beginPath();
        for(let k=0;k<18;k++){const a=k*2.399,u=(s.age*2.7+k*.37)%1,r=330+u*260,l=26+70*u;c.moveTo(480+Math.cos(a)*r,horizon+60+Math.sin(a)*r*.62);c.lineTo(480+Math.cos(a)*(r+l),horizon+60+Math.sin(a)*(r+l)*.62);}c.stroke();}
      c.restore();
    }
    return{draw};
  }
  root.FugaRenderer={create,lens,aim,paths};
})(window);
