(function(root){
  'use strict';
  // Planos de la misión 04 (intro y epílogo a pantalla completa), compuestos con el
  // arte de la carretera: el convoy que huye, la moto del cazador y el Devorador.
  // Escenario: 540 de alto y v.w de ancho; ver las reglas en mission-one-scenes.js.
  const Scenes=root.ArcadeStoryScenes;if(!Scenes)return;
  const {FLOOR,TOP,clamp,lerp,ease,ramp,drift,hash,atlas,fill,shade,strip,put,fx,glow,beam,smoke,dust,shadow,boom,vignette,cityHunter,calm,heli,stars,cut}=Scenes.tools,images=Scenes.images;
  // Autopista al atardecer: la franja del cielo corre despacio y la calzada deprisa.
  // La línea del horizonte queda en HORIZON; los carriles, en LANE[0] (lejos) y LANE[1] (cerca).
  const HORIZON=250,LANE=[352,414],SKY=[0,0,2172,345],ROAD=[0,345,2172,379];
  function highway(c,v,t,speed,tint){
    fill(c,v,'#d98548','#2a2230');
    strip(c,images.road,v,SKY,0,HORIZON+2,t*speed*.03);
    strip(c,images.road,v,ROAD,HORIZON,v.h-HORIZON+40,t*speed);
    if(tint)shade(c,v,tint);
  }
  const riders=()=>atlas('riders',4,3),rig=()=>atlas('rig',2,3);
  // Líneas de velocidad sobre la calzada.
  function speedLines(c,v,t,alpha=.22){c.fillStyle='#ffe9c2';for(let i=0;i<14;i++){const u=(t*1.5+hash(i)*3)%1;c.globalAlpha=alpha*(1-u);c.fillRect(Math.round(v.w-u*(v.w+200)),HORIZON+30+((i*41)%200),120,2);}c.globalAlpha=1;}
  // Caja numerada del Consorcio: la misma hoja que en la misión 03 (3, lote 10 cerrado; 4, abierto).
  function lot(c,cell,x,floor,w){if(images.lots)cut(c,images.lots,[cell*278,0,278,199],x,floor-w*199/278/2,w);}
  // El mapa del convoy y, a su lado, la hoja de ruta con el renglón que falta.
  function papers(c,v,t){
    const x=v.cx-150,y=262;
    c.save();c.translate(x,y);c.rotate(-.03);
    root.ArcadeStorySprites?.draw(c,'ruta',t,0,171,325);
    [['AUTOPISTA 04',-72,-74],['PUERTO',92,104]].forEach(([label,mx,my],i)=>{const show=ease(ramp(t,.4+i*3.4,1.1+i*3.4));if(!show)return;
      c.save();c.globalAlpha=show;c.fillStyle='#291f1a';c.font='bold 14px monospace';
      const width=c.measureText(label).width+12;c.fillRect(mx-width/2,my,width,23);c.fillStyle='#ffe9bb';c.textAlign='center';c.fillText(label,mx,my+16);c.restore();});
    c.restore();
    const px=v.cx+58,py=104,w=236,h=316;
    c.save();c.translate(px,py);c.rotate(.025);
    c.fillStyle='#0d0a08';c.fillRect(5,6,w,h);c.fillStyle='#d6c8a4';c.fillRect(0,0,w,h);c.fillStyle='#b9a981';c.fillRect(0,h-5,w,5);c.fillRect(w-4,0,4,h);
    c.fillStyle='#3a2f22';c.fillRect(0,0,w,34);c.fillStyle='#e8d9b0';c.font='bold 14px Consolas,monospace';c.fillText('HOJA DE RUTA',14,22);
    [['06','LOBO BLANCO'],['07','REY'],['08','ENTREGADO'],['',''],['10','CARRETERA']].forEach(([n,label],i)=>{
      const ry=46+i*50,show=ease(ramp(t,.5+i*.45,.9+i*.45));c.save();c.globalAlpha=show;
      c.fillStyle='#a8976f';c.fillRect(14,ry+40,w-32,2);
      if(n){c.fillStyle='#2b2118';c.font='bold 26px Consolas,monospace';c.fillText(n,18,ry+30);c.font='bold 13px Consolas,monospace';c.fillText(label,68,ry+27);}
      else{const blink=.45+.35*Math.sin(t*4);c.fillStyle='rgba(172,40,26,'+blink+')';c.fillRect(16,ry+3,w-36,33);c.fillStyle='#d6c8a4';c.fillRect(19,ry+6,w-42,27);}
      c.restore();});
    c.restore();
    // Luz de una linterna sobre los papeles: primero el renglón vacío, después el puerto.
    const u=ease(ramp(t,3.2,4.8)),lx=lerp(px+w/2,x+92,u)+Math.sin(t*.9)*16,ly=lerp(py+212,y+96,u)+Math.cos(t*.7)*10,dark=c.createRadialGradient(lx,ly,110,lx,ly,440);
    dark.addColorStop(0,'rgba(6,5,8,0)');dark.addColorStop(1,'rgba(6,5,8,.86)');c.fillStyle=dark;c.fillRect(0,0,v.w,v.h);
  }

  Scenes.register('four',{convoyFoes:'assets/sprites/enemigos-motorizados-v3.webp',road:'assets/worlds/mission-04/carretera-atardecer-v1.png',riders:'assets/sprites/motos-carretera-v3.webp',rig:'assets/sprites/jefe-convoy-v3.png',tank:'assets/sprites/mini-tanque-salto-v1.png',lots:'assets/sprites/cajas-consorcio-v1.webp'},{
    intro:[
      // 1 · La huida: el convoy se aleja por la autopista, visto desde lejos.
      {id:'huida',dur:8,draw(c,t,v){
        highway(c,v,t,260);
        for(let i=0;i<3;i++)smoke(c,v.w*(.12+i*.36),HORIZON-6,t,i*4,.7,'#4b3f41');
        const drift4=Math.sin(t*.5)*12,rx=v.cx+120+drift4;
        shadow(c,rx,LANE[0],300);dust(c,rx-150,LANE[0],t,3,1.6);put(c,rig(),Math.floor(t*3)%7===0?1:0,rx,LANE[0]+Math.sin(t*15),190);
        shadow(c,v.cx-230-drift4*.6,LANE[1],110);dust(c,v.cx-280,LANE[1],t,9);put(c,atlas('convoyFoes',3,2),1,v.cx-230-drift4*.6,LANE[1]+Math.sin(t*19),124,{anchor:'box'});
        shadow(c,v.cx+300+drift4*.4,LANE[1]-8,80);put(c,atlas('convoyFoes',3,2),0,v.cx+300+drift4*.4,LANE[1]-8+Math.sin(t*21),112,{anchor:'box'});
        shade(c,v,'rgba(255,120,60,.08)');vignette(c,v,.6);
      }},
      // 2 · El convoy de cerca: la cámara corre junto al camión blindado.
      {id:'convoy',dur:8,draw(c,t,v){
        highway(c,v,t,520,'rgba(20,14,34,.12)');speedLines(c,v,t);
        const rx=v.cx+lerp(260,60,drift(t,v.dur))+Math.sin(t*.7)*8,y=LANE[1]+14;
        shadow(c,rx,y,640,.55);dust(c,rx-320,y,t,2,2.4);const jolt=Math.sin(t*14)*1.5;put(c,rig(),Math.floor(t*2.4)%5===0?1:0,rx,y+jolt,280);
        // El lote 10, encadenado a la plataforma trasera: por las rendijas late una luz.
        lot(c,3,rx-205,y-86+jolt,136);glow(c,rx-205,y-134,64,'120,255,190',.12+.3*Math.max(0,Math.sin(t*2.6))**4);
        glow(c,rx-30,y-210,120,'255,170,70',.45+.15*Math.sin(t*5));
        put(c,atlas('convoyFoes',3,2),0,rx-470+Math.sin(t*.9)*20,LANE[0]+Math.sin(t*20),102,{anchor:'box'});
        vignette(c,v,.6);
      }},
      // 3 · La persecución: Vega suelta al cazador en la autopista y la moto arranca.
      {id:'persecucion',dur:7.5,draw(c,t,v){
        highway(c,v,t,620,'rgba(20,14,34,.18)');speedLines(c,v,t,.3);
        const lift=ramp(t,1.6,5),hx=v.cx-120+t*60,hy=lerp(160,-40,ease(lift))+Math.sin(t*1.6)*4;
        heli(c,hx,hy,360,t,{tilt:-.06-lift*.1});
        const enter=ease(ramp(t,.2,2.6)),x=lerp(-140,v.cx-160,enter)+Math.sin(t*.9)*8,y=LANE[1]+6;
        beam(c,x+70,y-58,Math.PI/2-.06,420,70,'255,236,180',.32);
        shadow(c,x,y,190);dust(c,x-80,y,t,5,1.5);put(c,riders(),enter<1?1:Math.floor(t*.5)%4===3?2:0,x,y+Math.sin(t*23),150);
        for(let i=0;i<3;i++){c.fillStyle=Math.floor(t*6+i)%5?'#ff5a44':'#ffb08a';const tx=v.cx+330+i*30+Math.sin(t+i)*4;c.fillRect(Math.round(tx),LANE[0]-30-i*8,5,4);glow(c,tx,LANE[0]-30-i*8,18,'255,90,60',.4);}
        vignette(c,v,.6);
      }},
      // 4 · El Devorador de Asfalto: el camión que cierra el convoy, a la caída de la noche.
      {id:'devorador',dur:7.5,draw(c,t,v){
        highway(c,v,t,380,'rgba(12,8,24,.55)');stars(c,v,t,30,HORIZON-60);
        const rx=v.cx+60+Math.sin(t*.6)*10,y=LANE[1]+20,fire=Math.floor(t*2)%3===0,k=lerp(330,370,drift(t,v.dur));
        shadow(c,rx,y,k*2.3,.6);dust(c,rx-k*1.1,y,t,2,2.6);put(c,rig(),fire?1:0,rx,y+Math.sin(t*13)*1.5,k);
        glow(c,rx-30,y-k*.62,k*.5,'255,170,70',.6+.2*Math.sin(t*5));
        if(fire)for(const dx of [-.62,.12])glow(c,rx+k*dx,y-k*.82,70,'255,220,150',.8);
        for(let i=0;i<4;i++)fx(c,3,t*10+i,rx-k*.5+i*k*.3,y-k*.72-(i%2)*24,26,38,.6);
        vignette(c,v,.75);
      }}
    ],
    outro:[
      // 1 · El botín: la caja 10 abierta ante los restos, y el cazador junto a lo que traía.
      {id:'botin',dur:8,draw(c,t,v){
        highway(c,v,t,0,'rgba(30,14,30,.3)');
        const wx=v.cx+210,y=LANE[1]+10;root.ArcadeStorySprites?.load?.('ruta');
        put(c,rig(),5,wx,y,250);for(let i=0;i<4;i++){fx(c,3,t*9+i,wx-170+i*110,y-60-(i%2)*30,52,72,.9);smoke(c,wx-150+i*100,y-90,t,i*5+1,1.2);}
        shadow(c,v.cx-40,y+8,250);lot(c,4,v.cx-40,y+14,250);
        // Se acerca despacio al casco; los faros se encienden cuando llega.
        const near=ease(ramp(t,.6,3.6)),x=lerp(v.cx-470,v.cx-322,near),lit=ease(ramp(t,3.7,4.3)),tx=v.cx-200,floor=y+22;
        shadow(c,tx,floor,190);put(c,atlas('tank',4,3),0,tx,floor+Math.sin(t*19)*lit*.8,150);
        if(lit)beam(c,tx+66,floor-52,Math.PI/2-.05,330,60,'255,236,180',.34*lit);
        shadow(c,x,floor,64);calm(c,x,floor,104,t,v.data,near>0&&near<1?{walk:x-v.cx+470}:{look:t>4.4});
        vignette(c,v,.65);
      }},
      // 2 · Los papeles: la hoja de ruta con el renglón que falta y el puerto en el mapa.
      {id:'papeles',dur:8,draw(c,t,v){fill(c,v,'#1a120c','#0a0806');papers(c,v,t);}}
    ]
  });
})(typeof window!=='undefined'?window:globalThis);
