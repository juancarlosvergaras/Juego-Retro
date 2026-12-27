(function(root){
  'use strict';
  // Aspecto del Expreso 13 sobre el dibujante del combate (quimera-renderer.js): estaciones, el tren
  // cerrado visto por fuera, sus cuatro coches por dentro con el paisaje corriendo por las ventanillas, objetos que caen o se lanzan y el
  // maquinista. No toca las reglas: lee `state.ride`, `state.jolt`, `state.props` y `state.slicks`.
  const Q=root.ArcadeTren,W=960,TOP=90,CURB=305,T=Q.TRAIN;
  const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),lerp=(a,b,t)=>a+(b-a)*t,ease=t=>{t=clamp(t);return t*t*(3-2*t);},hash=n=>{const v=Math.sin(n*127.1+11.7)*43758.5453;return v-Math.floor(v);};
  // Andén, tren y terminal se turnan: lo que está en los otros dos lugares no se dibuja.
  const shift=(s,x)=>{if(!s?.ride)return 0;const where=Q.place(s);return(where==='start'?x<T.from+400&&x<=T.to:where==='train'?x>=T.from&&x<=T.to:x>T.to)?0:1e6;};
  const paths=()=>({fighter:'assets/sprites/quimera-fighter.png',rifle:'assets/sprites/quimera-rifle.png',knife:'assets/sprites/quimera-knife.png',warden:'assets/sprites/quimera-warden.png',jet:'assets/sprites/quimera-jet.png',robot:'assets/sprites/quimera-robot.png',gunner:'assets/sprites/quimera-gunner.png',
    porter:'assets/sprites/tren-estibador.png',steps_porter:'assets/sprites/tren-pasos-estibador.webp',porterFall:'assets/sprites/tren-estibador-caida.webp',brake:'assets/sprites/tren-freno-3.webp',sill:'assets/sprites/tren-umbral.webp',
    inspector:'assets/sprites/tren-revisor.webp',engineer:'assets/sprites/tren-maquinista.webp',steps_inspector:'assets/sprites/tren-pasos-revisor.webp',steps_engineer:'assets/sprites/tren-pasos-maquinista.webp',
    steps_fighter:'assets/sprites/quimera-pasos-fighter.webp',steps_knife:'assets/sprites/quimera-pasos-knife.webp',steps_rifle:'assets/sprites/quimera-pasos-rifle.webp',steps_warden:'assets/sprites/quimera-pasos-warden.webp',steps_robot:'assets/sprites/quimera-pasos-robot.webp',steps_batter:'assets/sprites/quimera-pasos-batter.webp',steps_foreman:'assets/sprites/quimera-pasos-foreman.webp',
    steps_capBat:'assets/sprites/quimera-pasos-capBat.webp',steps_capAlloy:'assets/sprites/quimera-pasos-capAlloy.webp',steps_capRifle:'assets/sprites/quimera-pasos-capRifle.webp',steps_capPistol:'assets/sprites/quimera-pasos-capPistol.webp',
    hall:'assets/worlds/tren-vestibulo.webp',platform:'assets/worlds/tren-anden.webp',terminal:'assets/worlds/tren-terminal.webp',yard:'assets/worlds/tren-patio.webp',siding:'assets/worlds/tren-apartadero.webp',workshop:'assets/worlds/tren-taller.webp',land:'assets/worlds/tren-paisaje.webp',
    coach0:'assets/sprites/tren-pasajeros.webp',coach1:'assets/sprites/tren-restaurante.webp',coach2:'assets/sprites/tren-carga.webp',coach3:'assets/sprites/tren-correo.webp',parts:'assets/sprites/tren-piezas.webp',side:'assets/sprites/tren-fachada.webp',doors:'assets/sprites/tren-puertas.webp',ends:'assets/sprites/tren-extremo.webp',canvas:'assets/sprites/tren-lona.webp',track:'assets/sprites/tren-via.webp',
    access:'assets/sprites/tren-accesos.webp',front:'assets/sprites/tren-frente.webp',furniture:'assets/sprites/tren-mobiliario.webp',vehicles:'assets/sprites/tren-vehiculos.webp',things:'assets/sprites/tren-objetos.webp',flames:'assets/sprites/fuga-llamas-8.webp',prize:'assets/sprites/armas-premio.webp',
    objects:'assets/sprites/quimera-objetos.webp',fixtures:'assets/sprites/quimera-mobiliario.webp',fauna:'assets/sprites/tren-fauna.webp',supplies:'assets/sprites/quimera-suministros.png',actions:'assets/sprites/quimera-acciones.webp',armed:'assets/sprites/quimera-armados-claves.webp',loot:'assets/sprites/quimera-armas-suelo.webp',
    blast:'assets/sprites/explosion-cenit-8.webp',smoke:'assets/sprites/humo-cenit-8.webp',steam:'assets/sprites/vapor-torre-8.webp',civil:'assets/sprites/civiles-huyendo-v2.png'});
  // Recortes de tren-objetos.webp: x, y, ancho, alto.
  const items={wrench:[0,0,72,32],drum:[72,0,56,72],wheel:[128,0,80,80],gear:[208,0,56,56],anvil:[264,0,72,52],piston:[336,0,40,64],toolbox:[376,0,64,52],case:[0,80,56,44],hook:[56,80,40,52],axle:[96,80,190,206]};
  // Estaciones: principio en el mundo, ancho e imagen. Las juntas se tapan con un pilar de sillería.
  const START=[['hall',0,2050],['platform',2050,960],['more',3010,960]],END=[['terminal',T.to,1250],['yard',9060,1180],['siding',10240,2360],['workshop',12600,1180]];
  const piers=[[0,1.1],[2050,1.16],[9060,1.16],[10240,1.16],[12600,1.2]];
  // Luz de cada zona y farolas pintadas: mundo, altura, radio, tono y fuerza.
  const moods=[[1000,[206,196,214]],[1980,[206,196,214]],[2120,[186,198,206]],[2960,[186,198,206]],[3120,[206,190,176]],[4130,[206,190,176]],[4290,[214,190,172]],[5330,[214,190,172]],[5500,[196,176,176]],[6530,[202,180,174]],[6700,[196,172,162]],[7740,[196,176,166]],[7900,[212,198,186]],[8980,[212,198,186]],[9140,[190,166,188]],[10160,[196,170,186]],[10340,[206,178,178]],[12500,[206,178,178]],[12690,[192,172,178]],[13750,[192,172,178]]];
  const lamps=[...[1184,1339,1494].map(x=>[x,190,150,1,.4]),...[0,1,2,3,4].map(i=>[2146+i*192,120,150,3,.34]),...[244,560,726,1072].map(x=>[T.from+x,110,150,1,.42]),...[108,276,452,580,708,876,1044].map(x=>[T.from+1200+x,106,140,1,.36]),
    ...[237,808,1053].map(x=>[9060+x,72,190,4,.5]),...[112,330,660,984].map(x=>[12600+x,120,190,1,.46]),[12600+936,232,170,4,.5],...[26,1150,1868].map(x=>[10240+x,60,230,1,.4])];
  const frontRect=[[0,0,150,460],[152,0,150,300],[304,0,380,170],[686,0,420,170],[0,462,380,200],[382,172,130,490],[514,172,110,420],[626,172,380,190]];
  const front=[[620,2],[1130,0],[1560,1],[1900,2],[2300,1],[3180,3],[3960,3],[6760,7],[7480,7],[8060,2],[8900,0],[9360,5],[9960,4],[10980,5],[11700,4],[12330,7],[12830,6],[13600,6]];
  const CHEST={x:13275,y:318};
  const theme={shift,paths,front,frontRect,hung:[1,6],tall:[0,5],legend:'LEYENDA DEL RIEL',wet:()=>false,skinOf:x=>x<T.from?0:x<12600?1:2,
    labels:{batter:'MOZO DE CUERDA',foreman:'JEFE DE ANDÉN',rifle:'VIGILANTE',knife:'CARTERISTA',warden:'GUARDIÁN',jet:'AEROSOLDADO',robot:'AUTÓMATA',gunner:'ARTILLERO DEL CONVOY',inspector:'EL REVISOR',porter:'ESTIBADOR 6',engineer:'HOLLÍN, EL MAQUINISTA'},
    brutes:{porter:{fall:'porterFall',steps:'steps_porter',wind:['guard',6,1],hit:['throw',1,16]}},uses:{trolley:'PATADA · LÁNZALO RODANDO',brake:'GOLPÉALO · FRENA EL TREN',generator:'RÓMPELO · DESCARGA ALREDEDOR'},
    stance:{inspector:74,porter:73,engineer:76},acts:{inspector:{pounce:'cross',jab:'cross',win:'guard',kick:'cross'}},portraits:{inspector:[31,14,43,43],porter:[31,14,43,43],engineer:[33,112,46,46]},scene};
  // Viajeros del reparto civil (civiles-huyendo-v2.png mira a la izquierda).
  function civil(c,art,r,x,y){const m=.36*(r.y-80)/286,row=[0,2,3][Math.round(r.x+(r.id||0))%3|0]??0;c.fillStyle='rgba(5,6,14,.5)';c.beginPath();c.ellipse(x,y,46*m,11*m,0,0,7);c.fill();c.save();c.translate(Math.round(x),y);c.scale(-r.dir,1);c.drawImage(art.civil,(Math.floor(r.t*11)%6)*256+2,(r.look??(r.look=row))*256,252,254,-126*m,-246*m,252*m,254*m);c.restore();}
  const Life=root.ArcadeQuimeraLife.build(Q,{wet:()=>false,runner:civil,fleeing:[0,2,4,14,16],tankTone:4,
    birds:[230,262,560,980,1012,1040,1520,1780,1812,2300,2620,2650,8120,8150,8420,8700,8940,9240,9560,9592,9980,10420,10452,10900,11330,11360,11980,12240],rats:[2240,2520,2840,5560,6100,9180,9640,10060,10700,11560,12100,12780,13260],
    calm:{kiosk:true},spills:{boiler:['#5a3a34','#f0b078',86,22],table:['#6a2634','#e0a0a8',34,9]},
    cells:{brake:[0,0,72,112,36,102,'brake'],trolley:[0,0,150,122,75,110,'furniture'],bench:[450,0,150,84,75,72,'furniture'],kiosk:[0,122,260,196,130,178,'furniture'],panel:[0,318,112,146,56,134,'furniture'],table:[336,318,140,96,70,84,'furniture'],cage:[0,464,126,136,63,124,'furniture'],rack:[378,464,152,156,76,144,'furniture'],boiler:[0,620,140,168,70,156,'furniture']},
    debris:{brake:['#ba2e2c','#cea04e','#3a3844'],trolley:['#8e5834','#4c6070','#cbb58c'],bench:['#a4663c','#7a4a2c','#46605a'],kiosk:['#f0e4cc','#c83c34','#2c5c50'],panel:['#7c8884','#e0b03e','#4a4450'],table:['#ece2ce','#8c5234','#cfe0e8'],cage:['#ece2ca','#b29c74','#8c929e'],rack:['#926842','#5c7686','#c0c4d0'],boiler:['#7c5c54','#d6a452','#4a3c40']},
    splash:{table:'#a83a4a',boiler:'#ffd0a0'},
    glow(f,glow,x,y,on){if(f.kind==='boiler'&&on)glow(x,y-34,140,4,.5+.1*Math.sin(f.id+performance.now()*.008));if(f.kind==='kiosk'&&on)glow(x,y-60,190,1,.45);if(f.kind==='table'&&on)glow(x+10,y-46,90,1,.4);}});
  theme.life=Life;

  function scene(c,art,k){
    // Cada estación se compone una vez: pared, suelo y fundido del pavimento con la anterior.
    const parts={};
    for(const [id,,w]of [...START,...END]){const [pic,g]=k.layer(w,540);g.drawImage(art[id==='more'?'platform':id],0,0);
      if(id!=='hall'&&id!=='terminal'&&id!=='more'){const fade=g.createLinearGradient(0,0,60,0);fade.addColorStop(0,'black');fade.addColorStop(1,'transparent');g.globalCompositeOperation='destination-out';g.fillStyle=fade;g.fillRect(0,CURB,60,235);}parts[id]=pic;}
    // Paisaje: tramos anclados al terreno. `biome` 0 ciudad, 1 sierra de noche, 2 amanecer, -1 túnel.
    // 3 es la pared del andén 13 al salir y 4, la terminal al llegar.
    let last=null,where='',land=[],wanted=0,passing=0,hush=0;
    const biomeAt=wave=>wave<10?0:wave<12?1:2;
    function reset(s){
      last=s;where=Q.place(s);wanted=biomeAt(s.wave);
      land=s.ride.phase==='closing'?[{from:-1e9,biome:3,base:Q.IN-1060},{from:T.from+1700,biome:-1},{from:T.from+3300,biome:wanted}]:[{from:-1e9,biome:wanted}];
    }
    function update(s,dt){
      if(last!==s||where!==Q.place(s))reset(s);const r=s.ride,edge=k.cam+W+170+r.d,tail=land[land.length-1];
      const next=biomeAt(s.wave);
      if(r.phase==='braking'||r.phase==='docked'){if(!tail.end){const stop=r.d+r.rest;land.push({from:edge,biome:-1,end:true},{from:T.to-1700+stop,biome:4,base:Q.EXIT+stop-438,end:true});}}
      else if(r.phase==='cruise'&&next!==wanted&&tail.from<edge-1500){wanted=next;land.push({from:edge,biome:-1},{from:edge+1500,biome:next});}
      while(land.length>1&&land[1].from-r.d-k.cam<-400&&!land[1].end)land.shift();
      passing=clamp(r.v/500);
      // Chispas de los frenos y vapor de los bajos.
      const x=k.cam+Math.random()*W;
      if((s.jolt?.phase==='pull'||r.phase==='braking'&&r.v>60)&&Math.random()<dt*46)k.add({type:'spark',x:clamp(x,T.from+20,T.to-20),y:438,z:2,vx:-260-Math.random()*260,vz:60+Math.random()*190,g:620,life:.5,color:Math.random()<.5?'#ffd08a':'#fff2cc'});
      if(r.phase==='docked'&&Math.random()<dt*20)k.add({type:'smoke',x,y:436,z:2,vx:(Math.random()-.5)*50,vz:24+Math.random()*26,life:1.1,size:.5,pale:true});
      for(const b of s.props){if(b.kind==='wheel'&&Math.random()<dt*34)k.add({type:'smoke',x:b.x-Math.sign(b.vx)*22,y:b.y,z:3,vx:-Math.sign(b.vx)*40,vz:14,life:.4,size:.2,pale:true});if(b.kind==='drum'&&Math.random()<dt*40)k.add({type:'smoke',x:b.x,y:b.y,z:b.z+22,vx:0,vz:20,life:.45,size:.26});}
      sway(s,dt);hush=Math.max(0,hush-dt);
    }
    const biomeHere=(s,x)=>{const g=x+s.ride.d;let b=land[0].biome;for(const seg of land)if(seg.from<=g)b=seg.biome;return b;};
    function tile(pic,sx,sy,w,h,offset,x0,x1,dy){let x=x0-(((offset+x0)%w)+w)%w;for(;x<x1;x+=w)c.drawImage(pic,sx,sy,w,h,Math.round(x),dy,w,h);}
    function far(){
      const s=k.state,r=s.ride,cam=k.cam,d=r.d;if(!land.length)reset(s);
      // Sin tren a la vista no hay paisaje que pintar.
      c.fillStyle='#14121f';c.fillRect(0,0,W,540);if(Q.place(s)!=='train')return;
      land.forEach((seg,i)=>{
        const x0=Math.max(0,seg.from-d-cam),x1=Math.min(W,(land[i+1]?.from??1e9)-d-cam);if(x1<=0||x0>=W||x1<=x0)return;
        c.save();c.beginPath();c.rect(x0,0,x1-x0,540);c.clip();
        if(seg.biome<0)tile(art.track,0,250,691,277,cam+d,x0,x1,30);
        else if(seg.biome>2){
          // Estación al otro lado del cristal: pared, borde del andén y foso.
          const pic=parts[seg.biome===3?'platform':'terminal'];tile(pic,0,0,pic.width,340,cam+d-seg.base,x0,x1,-30);c.fillStyle='rgba(8,8,18,.22)';c.fillRect(x0,0,x1-x0,310);
        }else{
          tile(art.land,0,seg.biome*320,1440,320,(cam+d)*.055,x0,x1,0);
          if(seg.biome)tile(art.track,0,192,1200,56,(cam+d)*.42,x0,x1,196);
          else{c.fillStyle='#0b0b1c';c.fillRect(x0,236,x1-x0,80);}
          tile(art.track,0,r.v>260?96:0,1200,96,cam+d,x0,x1,232);
          // Postes de catenaria: pasan con el terreno y dan la medida de la velocidad.
          for(let n=Math.floor((cam+d-200)/520);n*520<cam+d+W+80;n++){const x=n*520-cam-d;if(x>x0-200&&x<x1+80){c.save();if(r.v>300){c.globalAlpha=.34;for(const o of [-14,-7,7,14])c.drawImage(art.track,994,250,200,280,Math.round(x-60+o),-6,200,280);c.globalAlpha=.6;}c.drawImage(art.track,994,250,200,280,Math.round(x-60),-6,200,280);c.restore();}}
        }
        c.restore();
      });
      // Bocas de túnel, por delante de los dos tramos que separan.
      for(const seg of land.slice(1)){const x=seg.from-d-cam;if(x>-170&&x<W+170)c.drawImage(art.track,692,250,300,280,Math.round(x-150),24,300,280);}
      // Balasto bajo los bajos del coche, donde no hay andén.
      for(let i=0;i<3;i++)tile(art.track,0,r.v>260?96:0,1200,96,cam+d+i*330,0,W,CURB+i*80);
    }
    // ── Puertas del costado: hojas que se meten en la pared ──
    const HOLE=[50,122];
    const doorOpen=s=>k.view?.door??s.ride.door;
    function leaves(x,kind,open,dy=0){
      const at=Math.round(x-k.cam),w=HOLE[0],h=HOLE[1],top=CURB-h+dy;if(at<-80||at>W+80||open>=1)return;const slip=Math.round((w-4)*ease(open));
      c.save();c.beginPath();c.rect(at-w,top,w*2,h+1);c.clip();c.drawImage(art.doors,kind*52,0,50,126,at-w-slip,top-3,50,126);c.translate(at,0);c.scale(-1,1);c.drawImage(art.doors,kind*52,0,50,126,-w-slip,top-3,50,126);c.restore();
    }
    // El tren en el andén 13: dos coches cerrados, con el interior encendido tras las puertas.
    const TRACK=2434,CARS=[Q.DOOR-1500,Q.DOOR-300,Q.DOOR+900],PORTS=[300,900];
    function parked(){
      const cam=k.cam,edge=Math.round(TRACK-cam),open=doorOpen(k.state);if(edge>W)return;
      c.save();c.beginPath();c.rect(edge,0,W,540);c.clip();
      const dusk=c.createLinearGradient(0,60,0,CURB+4);dusk.addColorStop(0,'rgba(6,6,14,.75)');dusk.addColorStop(1,'rgba(6,6,14,.45)');c.fillStyle=dusk;c.fillRect(edge,0,W,CURB+4);
      for(const x of CARS){
        const at=Math.round(x-cam);if(at>W||at+1200<edge)continue;
        for(const p of PORTS){const px=at+p;if(px<-60||px>W+60)continue;c.fillStyle='#181a2e';c.fillRect(px-HOLE[0],CURB-HOLE[1],HOLE[0]*2,HOLE[1]);c.drawImage(art.coach0,496,140,140,176,px-HOLE[0],CURB-HOLE[1]-2,HOLE[0]*2,HOLE[1]+2);}
        c.drawImage(art.side,at,0);
        for(const p of PORTS)if(x+p!==Q.DOOR)leaves(x+p,0,open);
      }
      for(const x of CARS){const at=Math.round(x-cam);if(at>-70&&at<W+70)c.drawImage(art.parts,30,88,60,217,at-30,88,60,217);}
      // Borde del andén: foso, sombra del coche y franja amarilla de botones.
      c.fillStyle='#090811';c.fillRect(edge,CURB-1,W,5);const fall=c.createLinearGradient(0,CURB+4,0,CURB+44);fall.addColorStop(0,'rgba(8,7,16,.62)');fall.addColorStop(1,'rgba(8,7,16,0)');c.fillStyle=fall;c.fillRect(edge,CURB+4,W,40);
      for(let x=-(((cam%960)+960)%960);x<W;x+=960)c.drawImage(art.platform,0,520,960,13,x,CURB+5,960,13);
      c.restore();
    }
    function scenery(){
      const s=k.state,cam=k.cam,r=s.ride,at=Q.place(s);
      if(at!=='train'){
      for(const [id,x,w]of at==='start'?START:END){const px=Math.round(x-cam);if(px<W&&px+w>0)c.drawImage(parts[id],px,0);}
      if(at==='start')parked();
      // La junta entre dos suelos queda bajo una plancha de paso, con sombra a los dos lados.
      for(const [x]of piers){if(!x||x<T.from!==(at==='start'))continue;const px=Math.round(x-cam);if(px<-60||px>W+60)continue;const g=c.createLinearGradient(px-52,0,px+52,0);g.addColorStop(0,'rgba(8,7,16,0)');g.addColorStop(.5,'rgba(8,7,16,.6)');g.addColorStop(1,'rgba(8,7,16,0)');c.fillStyle=g;c.fillRect(px-52,CURB,104,540-CURB);c.drawImage(art.sill,px-32,CURB-3);}
      for(const [x,z]of piers){if(x<T.from!==(at==='start'))continue;const px=x-cam;if(px>-190&&px<W+190)c.drawImage(art.track,692,250,300,280,Math.round(px-150*z),Math.round(CURB+10-262*z),Math.round(300*z),Math.round(280*z));}
      return;}
      // Los coches se mecen en marcha; el suelo queda quieto para que nadie patine.
      const rock=r.v>40?Math.round(Math.sin(k.time*7.3)*.9+Math.sin(k.time*3.1)*.7):0;
      for(let i=0;i<4;i++){const x=T.from+i*T.coach-cam;if(x>W||x+T.coach<0)continue;const pic=art['coach'+i];c.drawImage(pic,0,0,1200,CURB,Math.round(x),rock,1200,CURB);c.drawImage(pic,0,CURB,1200,235,Math.round(x),CURB,1200,235);if(rock>0)c.drawImage(pic,0,CURB-4,1200,4,Math.round(x),CURB-4,1200,4);}
      for(let i=1;i<4;i++){const x=T.from+i*T.coach-cam;if(x>-70&&x<W+70)c.drawImage(art.parts,0,0,120,330,Math.round(x-60),rock,120,330);}
      for(const x of SHUT)leaves(x,1,0,rock);
      hanging();
      // Las paredes de los extremos cierran el tren por delante y por detrás.
      for(const [x,col]of [[T.from,0],[T.to-210,214]]){const px=Math.round(x-cam);if(px>-210&&px<W)c.drawImage(art.ends,col,0,210,540,px,0,210,540);}
    }
    // ── Lámparas colgantes: un péndulo cada una, con la marcha, las curvas y los frenazos ──
    const HANG=96,RUN=Q.RIDE.top,cords=[...[155,336,554,762,948,1086].map(x=>x+2400),...[216,496,612,820,960].map(x=>x+3600)].map((x,i)=>({x:T.from+x,a:0,w:0,seed:i*1.7,lit:1}));
    const SCONCES=[...[18,192,360,792,960,1128].map(x=>[x,180,42]),...[100,268,868,1036].map(x=>[x,248,30])];
    function sway(s,dt){
      const r=s.ride,go=clamp(r.v/RUN),j=s.jolt;
      for(const l of cords){
        const bump=go*(Math.sin(k.time*5.3+l.seed)*2.2+Math.sin(k.time*11.7+l.seed*3)*1.5),push=(j?.phase==='pull'?j.dir*34:0)+(r.phase==='braking'?3.2:0);
        l.w+=(-30*Math.sin(l.a)-1.5*l.w+bump+push)*dt;l.a=clamp(l.a+l.w*dt,-1.1,1.1);
        const dip=j?.phase==='pull'||j?.phase==='warn'&&Math.sin(j.t*37+l.seed*5)>.35;l.lit+=((dip?.35:1)-l.lit)*Math.min(1,dt*18);
      }
    }
    const tip=(l,far)=>[k.sx(l.x)-Math.sin(l.a)*far,HANG+Math.cos(l.a)*far];
    function hanging(){for(const l of cords)if(k.near(l.x,60)){c.save();c.translate(k.sx(l.x),HANG);c.rotate(l.a);c.strokeStyle='#17131c';c.lineWidth=3;c.beginPath();c.moveTo(0,-40);c.lineTo(0,2);c.stroke();c.drawImage(art.parts,120,0,70,80,-35,-4,70,80);c.restore();}}
    // Lo que cuelga por delante de la cámara se balancea; la farola alumbra y la bombilla parpadea.
    function dangle(kind,px,y,seed){
      const [sx0,sy0,w,h]=frontRect[kind],lamp=kind===1,a=Math.sin(k.time*(lamp?1.15:.9)+seed)*(lamp?.045:.07)+Math.sin(k.time*2.7+seed*2)*.012;if(!lamp&&kind!==6)return false;
      c.save();c.translate(px+w/2,y-90);c.rotate(a);
      c.strokeStyle='#17131c';c.lineWidth=5;c.beginPath();c.moveTo(0,0);c.lineTo(0,100);c.stroke();c.globalAlpha=.96;c.drawImage(art.front,sx0,sy0,w,h,-w/2,90,w,h);
      if(lamp){
        const lit=(.88+.05*Math.sin(k.time*9+seed)+.03*Math.sin(k.time*23))*(Math.sin(k.time*.7+seed)>.985?.45:1);c.globalCompositeOperation='lighter';const g=c.createLinearGradient(0,330,0,640);g.addColorStop(0,'rgba(255,228,160,'+.3*lit+')');g.addColorStop(1,'rgba(255,206,130,0)');
        c.globalAlpha=1;c.fillStyle=g;c.beginPath();c.moveTo(-48,326);c.lineTo(48,326);c.lineTo(190,640);c.lineTo(-190,640);c.fill();c.globalAlpha=lit;c.drawImage(k.halos[1],-86,250,172,172);c.globalAlpha=lit*.8;c.drawImage(k.halos[1],-34,304,68,68);
      }
      c.restore();return true;
    }
    // Haces visibles y destello de cada bombilla, aplique y lámpara de mesa.
    function shine(){
      if(Q.place(k.state)!=='train')return;
      for(const l of cords)if(k.near(l.x,200)){
        const [x,y]=tip(l,52);c.save();c.translate(x,y);c.rotate(l.a*.8);const g=c.createLinearGradient(0,0,0,330);g.addColorStop(0,'rgba(255,226,156,'+.34*l.lit+')');g.addColorStop(.5,'rgba(255,208,130,'+.13*l.lit+')');g.addColorStop(1,'rgba(255,200,120,0)');
        c.globalAlpha=1;c.fillStyle=g;c.beginPath();c.moveTo(-15,-4);c.lineTo(15,-4);c.lineTo(112,330);c.lineTo(-112,330);c.fill();c.globalAlpha=.9*l.lit;c.drawImage(k.halos[1],-34,-34,68,68);c.restore();
      }
      const d=T.from+T.coach;if(k.cam+W>d&&k.cam<d+T.coach)for(const [x,y,r]of SCONCES){const at=k.sx(d+x);if(at<-60||at>W+60)continue;c.globalAlpha=.62+.1*Math.sin(k.time*7+x)+.06*Math.sin(k.time*19+x*2);c.drawImage(k.halos[1],at-r,y-r,r*2,r*2);}
    }
    const SHUT=[Q.IN,T.from+874];
    // Las hojas que cruza Cap van por delante de él en cuanto pasa el umbral.
    const gate=()=>Q.place(k.state)==='start'?[[Q.SILL+4,()=>leaves(Q.DOOR,0,doorOpen(k.state))]]:Q.place(k.state)==='train'?[[Q.SILL+4,()=>leaves(Q.EXIT,1,doorOpen(k.state))]]:[];
    // ── Paso a través de la pared: el último cuadro se acerca y se funde con el otro lado ──
    const [shot,shotBrush]=k.layer(W,540);let crossed=-9,ready=false,anchor=[480,300],side='';
    function lens(x,y){const v=k.view||{},z=v.zoom||1,fx=clamp(v.fx??480,W/2/z,W-W/2/z),fy=clamp(v.fy??430,270/z,540-270/z);return[(x-fx)*z+480,(y-fy)*z+270];}
    function cross(){
      const s=k.state,r=s.ride,now=Q.place(s);
      if(['board','alight'].includes(r.phase)&&!k.quiet()){const x=r.phase==='board'?Q.DOOR:Q.EXIT;anchor=lens(x-k.cam,CURB-58);shotBrush.setTransform(1,0,0,1,0,0);shotBrush.drawImage(c.canvas,0,0,W,540);ready=true;}
      else if(ready&&now!==side){crossed=k.time;ready=false;}
      side=now;const u=(k.time-crossed)/.8;if(u<0||u>=1)return;
      const z=1+1.5*ease(u),[ax,ay]=anchor;c.save();c.setTransform(1,0,0,1,0,0);c.imageSmoothingEnabled=false;c.globalAlpha=(1-ease(u))**1.2;c.drawImage(shot,ax-ax*z,ay-ay*z,W*z,540*z);c.restore();
    }
    // Flecha sobre la puerta abierta.
    function callout(){
      const s=k.state,r=s.ride,up=r.phase==='waiting'&&s.wave===Q.CLOSE,down=r.phase==='arrived';if(!up&&!down)return;
      const [x,y]=lens((up?Q.DOOR:Q.EXIT)-k.cam,CURB-138),hop=Math.abs(Math.sin(k.time*4))*8,on=x>40&&x<W-40;
      if(!on)return;k.text(up?'SUBE AL TREN':'BAJA AQUÍ',x,y-22-hop,20,'#ffe08a','center');c.fillStyle='#140d1c';c.beginPath();c.moveTo(x-15,y-14-hop);c.lineTo(x+15,y-14-hop);c.lineTo(x,y+5-hop);c.fill();c.fillStyle='#ffcf5e';c.beginPath();c.moveTo(x-10,y-11.5-hop);c.lineTo(x+10,y-11.5-hop);c.lineTo(x,y+1-hop);c.fill();
    }
    // ── Luz ──
    function base(x){let i=1;while(i<moods.length-1&&moods[i][0]<x)i++;const [a,from]=moods[i-1],[b,to]=moods[i],t=clamp((x-a)/(b-a)),s=k.state;let tone=from.map((v,n)=>lerp(v,to[n],t));
      if(s&&Q.place(s)==='train'){const b2=biomeHere(s,x),dim=b2<0?.86:b2===2?1.06:1;tone=tone.map(v=>Math.min(255,v*dim));if(s.jolt?.phase==='warn'){const red=.5+.5*Math.sin(s.jolt.t*22);tone=[tone[0],tone[1]*(1-.3*red),tone[2]*(1-.34*red)];}}
      return tone;}
    function lighting(glow){
      const s=k.state,r=s.ride,cam=k.cam;
      if(Q.place(s)==='train'){for(const l of cords)if(k.near(l.x,300)){const [x,y]=tip(l,60),[fx]=tip(l,290);glow(x,y+20,140,1,.5*l.lit);glow(fx,425,190,1,.42*l.lit);}}
      if(Q.place(s)==='start'&&cam+W>TRACK){
        for(const x of CARS)for(const w of [78,168,433,531,637,735,1033,1125])if(x+w>TRACK+30)glow(k.sx(x+w),CURB-95,72,1,.4);
        const open=ease(doorOpen(s));if(open>0)for(const x of CARS)for(const p of PORTS)if(x+p>TRACK+40){glow(k.sx(x+p),CURB-50,130,1,.7*open);glow(k.sx(x+p),CURB+60,150,1,.5*open);}
      }
      if(Q.place(s)==='train'&&s.ride.door>0){glow(k.sx(Q.EXIT),CURB-50,150,1,.8*s.ride.door);glow(k.sx(Q.EXIT),CURB+70,170,1,.55*s.ride.door);}
      for(const [x,y,rad,tone,a]of lamps){const flick=r.v>60&&Math.sin(k.time*19+x)>.985?.4:1;glow(k.sx(x),y+40,rad,tone,a*flick);glow(k.sx(x),420,rad,tone,a*.5*flick);}
      if(r.v>0&&Q.place(s)==='train'){
        // Luces que barren el coche: focos del túnel, farolas de la ciudad o el sol bajo de la sierra.
        const gap=[-1,3,4].includes(biomeHere(s,cam+W/2))?345:760;for(let x=-(((cam+r.d)%gap)+gap)%gap;x<W+gap;x+=gap){const g=x+cam,there=biomeHere(s,g),b=there>2?-1:there,power=(b<0?.44:b===0?.2:.34)*passing;if(g>T.from&&g<T.to){glow(x,230,150,b===2?4:b<0?1:3,power);glow(x-70,410,210,b===2?4:b<0?1:3,power*.8);}}
      }
      for(const f of s.slicks){const u=Math.min(1,f.t*4,(f.life-f.t)*1.5);glow(k.sx(f.x),f.y+TOP-14,150,4,.8*u*(.85+.15*Math.sin(k.time*23+f.x)));}
      for(const b of s.props)if(b.kind==='drum')glow(k.sx(b.x),b.y+TOP-b.z,110,4,.7);
      const n=s.enemies.find(Q.isEngineer);if(n?.phase===2&&n.hp>0)glow(k.sx(n.x),n.y+TOP-50,170,4,.3+.08*Math.sin(k.time*9));
    }
    // ── Suelo: aceite ardiendo ──
    function ground(){
      const s=k.state;
      for(const f of s.slicks){const x=k.sx(f.x),y=f.y+TOP,u=ease(f.t*5)*clamp((f.life-f.t)*1.4);if(!k.near(f.x,110))continue;c.save();c.translate(x,y);
        for(const [q,tone,a]of [[1.12,'#1c0f12',.6],[.96,'#7a2614',.55],[.72,'#ff8a2e',.4]]){c.globalAlpha=a*u;c.fillStyle=tone;c.beginPath();for(let i=0;i<=22;i++){const an=i*Math.PI/11,w=1+.09*Math.sin(i*2.1+f.x)+.05*Math.sin(k.time*9+i);c.lineTo(Math.cos(an)*f.rx*q*w,Math.sin(an)*f.ry*q*w);}c.fill();}c.restore();}
    }
    function warnings(){
      for(const b of k.state.props){
        if(b.fall){const soon=clamp(b.t/b.delay),big=b.kind!=='case';k.zone(b.x,b.y,(big?42:32)*(1.5-.5*soon),(big?21:17)*(1.5-.5*soon),big?'#ff7a48':'#ffd08a',.35+.5*soon);const x=k.sx(b.x);c.fillStyle='rgba(4,4,10,'+(.2+.4*soon)+')';c.beginPath();c.ellipse(x,b.y+TOP,10+16*soon,3+4*soon,0,0,7);c.fill();}
        else if(b.kind==='drum')k.zone(b.toX,b.toY,58,25,'#ff7a48',.85);
        else if(b.kind==='wheel'&&!b.mine)k.lane(b.x,b.y,Math.sign(b.vx),230,'#ff9a5c');
      }
      const s=k.state,cover=s.enemies.find(n=>n.entry?.route==='cover');if(cover)k.zone(cover.x,cover.y,88,24,'#ffd36a',.6);
    }
    // El aviso de cada técnica dice por dónde va a llegar.
    function danger(n,a,phase,pulse){
      if(!Q.isEngineer(n))return false;if(phase!=='windup'&&a.kind!=='hook')return true;
      if(a.kind==='wrench'){const aim=clamp((a.toY-n.y)/Math.max(90,Math.abs(a.toX-n.x)),-.4,.4);for(const fan of n.phase===2?[-.42,-.2,0,.2,.42]:[-.24,0,.24]){c.save();c.globalAlpha=pulse*.75;c.strokeStyle='#ffd08a';c.lineWidth=2.4;c.setLineDash([7,10]);c.lineDashOffset=-k.time*46;c.beginPath();c.moveTo(k.sx(n.x+n.face*36),n.y+TOP);c.lineTo(k.sx(n.x+n.face*300),n.y+TOP+(aim+fan)*264);c.stroke();c.restore();}}
      else if(a.kind==='wheel')k.lane(n.x+n.face*20,a.toY,n.face,420,'#ff7a48');
      else if(a.kind==='hook')k.zone(n.x,n.y,Q.HOOK[0],Q.HOOK[1],'#ff7a48',pulse);
      else if(a.kind==='drum')for(const o of n.phase===2?[-118,0,118]:[0])k.zone(a.toX+o,clamp(a.toY+(o?Math.sign(o)*22:0),312,424),58,25,'#ff7a48',pulse);
      return true;
    }
    // ── Objetos ──
    function item(kind,x,y,size,spin=0,alpha=1){const [a,b,w,h]=items[kind];c.save();c.globalAlpha*=alpha;c.translate(x,y);c.rotate(spin);c.scale(size,size);c.drawImage(art.things,a,b,w,h,-w/2,-h/2,w,h);c.restore();}
    function prop(b){
      const x=k.sx(b.x),y=b.y+TOP,z=Q.floorScale(b.y);if(!k.near(b.x,90))return;
      const shadow=(rx,a=.6)=>{c.fillStyle='rgba(5,6,14,'+a+')';c.beginPath();c.ellipse(x,y+1,rx*z,rx*.22*z,0,0,7);c.fill();};
      if(b.fall){if(b.t<b.delay-.12)return;item(b.kind,x,y-b.z-20*z,1.12*z,b.kind==='case'?b.t*3:b.t*5);return;}
      if(b.kind==='wrench'){shadow(18,.4);item('wrench',x,y-b.z,.86*z,b.t*21*Math.sign(b.vx));return;}
      if(b.kind==='wheel'){shadow(30);const hop=Math.abs(Math.sin(b.t*11))*3;c.save();c.globalAlpha=.16;c.translate(x,y+4);c.scale(1,-.5);item('wheel',0,38*z,z,b.spin);c.restore();item('wheel',x,y-38*z-hop,z,b.spin);return;}
      if(b.kind==='drum'){shadow(24,.45);item('drum',x,y-b.z-10,.9*z,b.t*9*Math.sign(b.toX-b.fromX||1));flame(x,y-b.z-18,.5*z,b.t*3);}
    }
    function flame(x,y,size,seed=0,alpha=1){const f=Math.floor(k.time*13+seed)%8,w=72,h=80;c.save();c.globalAlpha*=alpha;c.drawImage(art.flames,f*w,(Math.round(seed)&1)*80,w,h,Math.round(x-w*size/2),Math.round(y-h*size),w*size,h*size);c.restore();}
    function slick(f){if(!k.near(f.x,110))return;const u=ease(f.t*5)*clamp((f.life-f.t)*1.4);for(let i=0;i<5;i++){const a=(i-2)/2.4,x=k.sx(f.x)+a*f.rx*.86,y=f.y+TOP+f.ry*.3*Math.cos(i*2.4);flame(x,y+3,(.42+.2*hash(i+f.x))*u*1.2,i*3,.94*Math.min(1,u*1.5));}}
    function vehicle(m){
      if(m.warn>0)return;const x=k.sx(m.x),y=m.y+TOP,z=Q.floorScale(m.y),cart=m.kind!=='loco',bob=Math.sin(m.t*(cart?34:26))*1.2;
      const [a,b,w,h,ox,oy,size]=cart?[m.wreck?300:0,0,300,140,150,124,.82]:[0,140,460,210,230,190,1.12];
      c.save();c.translate(x,y);
      if(!m.wreck){c.save();c.globalCompositeOperation='lighter';c.globalAlpha=cart?.26:.4;const reach=cart?320:460,beam=c.createLinearGradient(m.dir*70,0,m.dir*reach,0);beam.addColorStop(0,'#ffe9b0');beam.addColorStop(1,'transparent');c.fillStyle=beam;c.beginPath();c.moveTo(m.dir*70,-60);c.lineTo(m.dir*reach,-100);c.lineTo(m.dir*reach,16);c.closePath();c.fill();c.restore();}
      c.fillStyle='rgba(5,6,14,.62)';c.beginPath();c.ellipse(0,0,w*.43*size*z,9*z,0,0,7);c.fill();
      if(m.wreck){const t=Math.min(1,m.t*2);c.globalAlpha=clamp((2.4-m.t)*2);c.translate(0,-10*t);c.rotate(m.dir*t*-.16);}else c.translate(0,bob);
      c.scale(m.dir*size*z,size*z);c.drawImage(art.vehicles,a,b,w,h,-ox,-oy,w,h);c.restore();
      if(!m.wreck&&!cart)for(let i=0;i<4;i++){const u=(m.t*1.6+i/4)%1;k.smoke(x+m.dir*(40-u*150),y-150*z-u*50,.4+u*.6,u,.8);}
    }
    // La carga de la grúa: un eje montado con sus dos ruedas.
    function load(q){
      const x=k.sx(q.x),y=q.y+TOP,swing=q.phase==='track'?Math.sin(k.time*2.1)*.035:q.phase==='warn'?Math.sin(k.time*26)*.012:0;
      c.save();c.translate(x,y-q.height-212);for(const [w,tone]of [[5,'#120f1a'],[2.4,'#8a8494']]){c.lineWidth=w;c.strokeStyle=tone;c.beginPath();c.moveTo(0,-600);c.lineTo(0,14);c.stroke();}
      c.rotate(swing);const [a,b,w,h]=items.axle;c.drawImage(art.things,a,b,w,h,-w*.6,-4,w*1.2,h*1.2);c.restore();
    }
    // ── Lona del vagón plataforma ──
    let lid=null;
    function cover(){
      const s=k.state;if(s.wave>11||s.clears>11)return[];const gate=Q.portal(Q.waves[11],'cover'),n=s.enemies.find(e=>e.entry?.route==='cover'),out=s.wave===11&&s.locked&&!s.pending.length&&!n;
      if(out&&!lid)lid={at:s.age};if(s.wave<11)lid=null;const gone=lid?s.age-lid.at:0;if(gone>1.4)return[];
      const u=n?clamp(n.entry.t/n.entry.duration):0,open=lid?1:clamp((u-.5)*2);
      // 16 cuadros temblando con lo que lleva debajo y otros 16 del tirón que la levanta.
      return[[gate.y+3,()=>{const x=k.sx(gate.x),y=gate.y+TOP;if(!k.near(gate.x,320))return;const pull=clamp(open*.62+gone*.95),f=pull>0?16+Math.min(15,Math.floor(pull*16)):Math.floor(k.time*(n?30:13))%16,fly=Math.max(0,gone-.2);
        c.save();c.globalAlpha=clamp((1.3-gone)*2);if(!pull){c.fillStyle='rgba(5,6,14,.5)';c.beginPath();c.ellipse(x,y+2,112,13,0,0,7);c.fill();}
        c.drawImage(art.canvas,f%8*300,Math.floor(f/8)*230,300,230,Math.round(x-150+fly*fly*620),Math.round(y-206-fly*190),300,230);c.restore();}]];
    }
    // ── Hollín ──
    const HANDS=[[-5,-42],[-13,-55],[31,-42],[12,-25]];
    function key(row,i){c.drawImage(art.engineer,i*120,row*98,120,98,-53,-91,120,98);}
    function tossed(kind,at,size,spin=0){const [a,b,w,h]=items[kind];c.save();c.translate(at[0],at[1]);c.rotate(spin);c.scale(size,size);c.drawImage(art.things,a,b,w,h,-w/2,-h/2,w,h);c.restore();}
    function engineerPose(a,hit){
      const falling=a.down?clamp((Q.downTime-a.fall)/Q.fallTime):a.act==='fall'?clamp(a.age/.65):0,strip=u=>{const f=Math.min(11,Math.floor(clamp(u)*12));root.ArcadeImpact.hitSprite(c,hit,art.engineer,164*f,196,164,112,-82,-102,164,112);};
      if(a.down||a.act==='fall')return strip(falling);
      if(a.prone>0)return strip(.95);if(a.act==='rise')return strip(.92*(1-clamp(1-a.rise/Q.riseTime)));if(a.air)return k.tumble(-.35-Math.min(1.1,a.age*3.2),36),strip(.3);
      if(a.dazed>0){k.tumble(.1*Math.sin(k.time*5),0);key(1,3);return;}
      if(a.howl>0){c.translate(Math.sin(k.time*60)*1.3,0);key(0,1);return;}
      if(a.act==='taunt'){c.translate(0,-Math.abs(Math.sin(a.age*11))*4);key(0,Math.floor(a.age*7)%2);return;}
      if(a.stun>0||a.act==='hurt'){c.rotate(-.16*(1-clamp(a.age/.32)));key(0,0);return;}
      const t=a.tech;if(!t)return k.gait(c,art.steps_engineer,a.gaitWeight>.06?a.stride:k.time*.7%1,a.gaitWeight||0,hit);
      const m=Q.techniques[t.kind],phase=Q.techPhase(a),u=phase==='windup'?t.t/m.wind:phase==='active'?(t.t-m.wind)/m.active:(t.t-m.wind-m.active)/m.recover;
      if(phase==='recovery'){key(u<.55?1:0,u<.55?3:0);return;}
      if(t.kind==='wrench'){
        if(phase==='windup'){c.rotate(-.12*u);for(const o of [-.5,0,.5])tossed('wrench',[HANDS[1][0]-4,HANDS[1][1]-10],.62,-1.2+o-u*.5);key(1,1);}else{c.rotate(.1*(1-u));key(1,2);}
      }else if(t.kind==='drum'){
        if(phase==='windup'){if(u<.42){key(1,3);tossed('drum',[HANDS[3][0]+14,HANDS[3][1]+2-14*u/.42],.8);}else{const v=clamp((u-.42)/.25);c.rotate(-.1*u);const at=[lerp(20,-8,v),lerp(-40,-92,v)];key(1,1);tossed('drum',at,.84,-.2*v);flame(at[0],at[1]-16,.24*1.2*1.6,3);}}else{c.rotate(.12*(1-u));key(1,2);}
      }else if(t.kind==='wheel'){
        if(phase==='windup'){const back=ease(u);c.translate(-6*back,0);key(1,3);tossed('wheel',[34-16*back,-30],.86,-back*2.2);}else{c.rotate(.14*(1-u));key(1,2);}
      }else if(t.kind==='scrap'){
        // Tira de la cadena del volquete que cuelga del puente grúa.
        const pull=phase==='windup'?ease(u*1.5):1,row=pull<.7?1:3,h=HANDS[row];c.strokeStyle='#191521';c.lineWidth=5;c.beginPath();c.moveTo(h[0]+6,-330);c.lineTo(h[0]+2,h[1]);c.stroke();c.strokeStyle='#a29cae';c.lineWidth=2.4;c.setLineDash([5,4]);c.lineDashOffset=-40*pull;c.stroke();c.setLineDash([]);key(1,row);
      }else{const spin=phase==='active'?Math.floor(t.t*15)%2:0;if(phase==='active'&&spin)c.scale(-1,1);key(1,phase==='windup'?1:2);}
    }
    function pose(a,hit){if(!Q.isEngineer(a))return false;engineerPose(a,hit);return true;}
    // La cadena gira alrededor del jefe: media vuelta por detrás y media por delante.
    function chain(n,front){
      const t=n.tech;if(t?.kind!=='hook'||n.hp<=0)return;const m=Q.techniques.hook,phase=Q.techPhase(n);if(phase==='recovery')return;
      const wind=phase==='windup',u=wind?t.t/m.wind:1,a=(wind?t.t*9:m.wind*9+(t.t-m.wind)*17)*n.face,rx=Q.HOOK[0]*(.3+.62*u),ry=Q.HOOK[1]*(.3+.62*u),x=k.sx(n.x),y=n.y+TOP-46,ahead=Math.sin(a)>0;if(ahead!==front)return;
      const hx=x+Math.cos(a)*rx,hy=y+16+Math.sin(a)*ry;c.save();c.lineCap='round';
      if(!wind){c.globalCompositeOperation='lighter';for(let i=0;i<7;i++){const b=a-n.face*(i*.16);c.globalAlpha=.3*(1-i/7);c.strokeStyle='#ffcf8a';c.lineWidth=9-i;c.beginPath();c.ellipse(x,y+16,rx,ry,0,Math.min(b,b-n.face*.16),Math.max(b,b-n.face*.16));c.stroke();}c.globalCompositeOperation='source-over';c.globalAlpha=1;}
      for(const [w,tone,dash]of [[6,'#17131e',[]],[3,'#b0aabc',[6,4]]]){c.strokeStyle=tone;c.lineWidth=w;c.setLineDash(dash);c.beginPath();c.moveTo(x+n.face*8,y);c.quadraticCurveTo((x+hx)/2,(y+hy)/2-10*u,hx,hy);c.stroke();}c.setLineDash([]);c.restore();
      item('hook',hx,hy+10,1.05,Math.cos(a)*.7);
    }
    function things(){
      const s=k.state,n=s.enemies.find(Q.isEngineer),box=!k.noChest()&&k.near(CHEST.x,120);
      return[...gate(),...(box?[[CHEST.y,()=>{const [a,b,w,h,ox,oy]=root.ArcadeArsenalPrize.rects.chest_shut,x=k.sx(CHEST.x),y=CHEST.y+TOP;c.fillStyle='rgba(5,6,14,.55)';c.beginPath();c.ellipse(x,y+1,74,12,0,0,7);c.fill();c.drawImage(art.prize,a,b,w,h,Math.round(x-ox*1.12),Math.round(y-oy*1.12),w*1.12,h*1.12);}]]:[]),...s.props.map(b=>[b.fall?b.y+4:b.y,prop,b]),...s.slicks.map(f=>[f.y+6,slick,f]),...cover(),...(n?[[n.y-20,()=>chain(n,false),n],[n.y+20,()=>chain(n,true),n]]:[])];
    }
    // ── Golpes de cada objeto contra el suelo ──
    const chips={gear:['#92746a','#c0b8c4','#5a4a4c'],anvil:['#5c5c70','#bcbed0','#3c3a4a'],piston:['#b0b4c4','#7c7484','#4a4450'],toolbox:['#be3a30','#d6a452','#8a8494'],case:['#8e5834','#cbb58c','#4c6070'],wheel:['#a63a2e','#9692a0','#d6a452']};
    function burst(type,f){
      if(type!=='land')return false;const r=Math.random,tones=chips[f.kind]||chips.gear,soft=f.kind==='case';
      k.ring(f.x,f.y,soft?46:78,soft?'#ffe2b8':'#ffb27a',.3);k.dust(f.x,f.y,soft?3:6);
      for(let i=0;i<(soft?9:12);i++)k.add({type:'chip',x:f.x+(r()-.5)*26,y:f.y,z:6+r()*20,vx:(r()-.5)*320,vz:90+r()*280,g:760,life:.7+r()*.5,size:3+r()*6,spin:(r()-.5)*22,color:tones[i%3]});
      if(!soft)for(let i=0;i<9;i++)k.add({type:'spark',x:f.x,y:f.y,z:6,vx:(r()-.5)*420,vz:60+r()*260,g:700,life:.35,color:i%2?'#ffc46a':'#fff1c4'});return true;
    }
    // Rótulo del frenazo, fijo en pantalla.
    function notice(){cross();callout();const j=k.state.jolt;if(j?.phase==='warn'&&Math.floor(j.t*7)%2===0)k.text('¡FRENAZO! CÚBRETE O SALTA',W/2,150,22,'#ffb27a','center');}
    return{update,far,shine,dangle,scenery,base,lighting,ground,things,warnings,waiting:()=>k.state.ride.phase!=='cruise'&&k.state.ride.phase!=='open'&&!(k.state.ride.phase==='waiting'&&k.state.wave<Q.CLOSE),danger,vehicle,load,pose,burst,notice,item,flame,doorOpen,get land(){return land;},reset:()=>{last=null;}};
  }
  const Art=root.ArcadeQuimeraRenderer.build(Q,theme);
  Object.assign(Art,{theme,items,shift,Life,START,END,moods});root.ArcadeTrenRenderer=Art;
})(window);
