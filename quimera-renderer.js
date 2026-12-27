(function(root){
  'use strict';
  // Dibujo del Distrito Quimera: decorado por capas con paralaje, suelo mojado con reflejos,
  // lluvia, luces dinámicas, partículas y todas las poses del combate. No toca las reglas:
  // lee el estado de quimera.js y consume su cola de efectos (`state.fx`).
  // `build(Q, tema)` lo adapta a otro nivel del mismo combate: decorado, luces, rótulos y figuras propias.
  function build(Q,theme={}){
  const W=960,H=540,TOP=90,CURB=305,OVERLAP=46,own=!theme.scene;
  const rows=['idle','walk','guard','jump','jab','cross','kick','uppercut','sweep','airkick','hurt','fall','win','throw','pounce','morph','fly','beam'];
  const labels={batter:'MATÓN DEL MUELLE',foreman:'CAPATAZ',rifle:'FUSILERO',knife:'CUCHILLERO',warden:'GUARDIÁN',jet:'AEROSOLDADO',infected:'INFECTADO',robot:'AUTÓMATA',lote:'LOTE 10',blackWolf:'LOBO NEGRO',gunner:'ARTILLERO DEL DIQUE',scientist:'DR. VARELA',lizard:'QUIMERA',...theme.labels};
  const stance={batter:73,foreman:76,fighter:74,knife:65,rifle:73,warden:74,jet:55,infected:73,lote:73,robot:73,gunner:69,blackWolf:74,scientist:73,lizard:74,...theme.stance};
  const fallenRows={lote:0,infected:1,lizard:2,batter:8,foreman:9,jet:10,robot:11};
  // Rutas completas: el empaquetador solo publica las que encuentra escritas enteras.
  const paths=()=>theme.paths?theme.paths():({...Q.characterSprites(),loteFall:'assets/sprites/quimera-lote-caida.webp',city:'assets/worlds/distrito-quimera.png',waterfront:'assets/worlds/quimera-vista-del-muelle.webp',facades:'assets/worlds/quimera-fachadas.webp',
    tug:'assets/sprites/quimera-remolcador.webp',access:'assets/sprites/quimera-accesos.webp',pillars:'assets/sprites/quimera-pilares.webp',hull:'assets/sprites/quimera-casco.webp',front:'assets/sprites/quimera-frente.webp',objects:'assets/sprites/quimera-objetos.webp',chamber:'assets/sprites/quimera-camara.webp',fixtures:'assets/sprites/quimera-mobiliario.webp',fauna:'assets/sprites/quimera-fauna.webp',
    supplies:'assets/sprites/quimera-suministros.png',actions:'assets/sprites/quimera-acciones.webp',armed:'assets/sprites/quimera-armados-claves.webp',loot:'assets/sprites/quimera-armas-suelo.webp',
    blast:'assets/sprites/explosion-cenit-8.webp',smoke:'assets/sprites/humo-cenit-8.webp',steam:'assets/sprites/vapor-torre-8.webp',bike:'assets/sprites/motos-carretera-v3.webp',heli:'assets/sprites/helicoptero-piezas-v1.webp',workers:'assets/sprites/trabajadores-carrera-v4.png',crew:'assets/sprites/trabajadores-descanso-huida-v3.png'});
  // Tramos del distrito, de izquierda a derecha, en unidades del mundo.
  const sections=[{id:'lonja',left:0,width:2520},{id:'varadero',left:2474,width:1640},{id:'dique',left:4068,width:2520},{id:'laboratorio',left:6542,width:1388}];
  const LAB_SCALE=.639,STRIP=2520/2172,INDOORS=7440;
  // Faroles pintados en las fachadas: posición en el mundo, altura en pantalla, radio y tono.
  const lamps=[...[[172,60],[387,128],[560,138],[772,153],[1702,145],[2082,67]].map(([x,y])=>[x*STRIP,CURB-(268-y)*STRIP,1]),
    ...[[138,73],[1035,122],[1419,126],[1786,126],[1995,43]].map(([x,y])=>[4068+x*STRIP,CURB-(268-y)*STRIP,1]),
    ...[[54,296],[305,296],[1038,172],[1349,172]].map(([x,y])=>[6542+x*LAB_SCALE,CURB-(543-y)*LAB_SCALE,1]),
    [2700,120,1],[3140,214,1],[3286,214,1],[3890,150,1]].map(([x,y,tone])=>({x,y,tone}));
  const tanks=[1843,1979,2130].flatMap(x=>[6542+x*LAB_SCALE,7930+(2172-x)*LAB_SCALE]);
  const tones=['','rgba(255,196,120,','rgba(120,255,160,','rgba(140,205,255,','rgba(255,150,70,','rgba(255,80,60,'];
  // Primer plano: pasa más deprisa que la calle y se aclara si tapa a alguien.
  const front=theme.front||[[900,0],[1560,1],[2700,1],[3720,0],[5230,1],[6400,5],[6750,0]];
  const frontRect=theme.frontRect||[[0,0,150,460],[152,0,150,300],[304,0,380,150],[686,0,420,170],[0,462,320,230],[322,462,420,170]];
  const objectRect={barrel:[0,0,76,84],dented:[78,0,76,84],burst:[156,0,76,84],vent:[234,0,150,46],crate:[0,86,260,250],drain:[262,86,176,62]};
  const pillars=[[2497,0],[4091,1],[6565,2],[3440,0]];
  const landmarks=Q.waves.flatMap((wave,index)=>[...new Set(wave.cast.map(e=>e.route))].filter(route=>route==='shutter'||route==='hatch').map(route=>({...Q.portal(wave,route),route,index})));
  const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),smooth=t=>{t=clamp(t);return t*t*(3-2*t);},hash=n=>{const v=Math.sin(n*127.1+11.7)*43758.5453;return v-Math.floor(v);};
  // Relámpagos: dos fogonazos seguidos cada pocos segundos, iguales para la luz y para el cielo.
  function storm(time){const k=Math.floor(time/9),t=time-k*9-2-hash(k)*5;if(t<0||t>.5)return 0;return t<.07?1:t<.13?.2:t<.2?.8:.8*(1-(t-.2)/.3);}
  const ranks=[[28,theme.legend||'LEYENDA DEL MUELLE','#ff7a5c'],[18,'IMPARABLE','#ffb24a'],[10,'BRUTAL','#ffd76a'],[5,'BIEN','#bfe9ff']];
  const rankOf=n=>ranks.find(r=>n>=r[0])||null;
  function gait(c,pic,phase,weight,hit=0){
    const frame=Math.round(phase*32)%32,row=Math.round(clamp(weight)*8);
    root.ArcadeImpact.hitSprite(c,hit,pic,frame*96,row*90,96,90,-47,-86,96,90);
  }

  function create(c,art){
    const doc=root.document,layer=(w,h)=>{const n=doc.createElement('canvas');n.width=w;n.height=h;const g=n.getContext('2d');g.imageSmoothingEnabled=false;return[n,g];};
    let s=null,cam=0,time=0,view={},particles=[],flashes=[],trail=[],trailAt=0,words=[],combo={n:0,at:-9},focus=null,seen=-1,weld=0;
    // ── Capas fijas, compuestas una sola vez ──
    const [sky,skyBrush]=layer(2304,206);
    for(const flip of own?[0,1]:[]){skyBrush.save();if(flip){skyBrush.translate(2304,0);skyBrush.scale(-1,1);}skyBrush.drawImage(art.waterfront,0,290,1536,275,0,0,1152,206);skyBrush.restore();}
    const [sea,seaBrush]=layer(4608,108);
    for(const flip of own?[0,1]:[]){seaBrush.save();if(flip){seaBrush.translate(4608,0);seaBrush.scale(-1,1);}seaBrush.drawImage(art.waterfront,0,562,1536,62,0,0,2304,108);seaBrush.restore();}
    const grounds=(own?sections:[]).map((part,index)=>{
      const [pic,g]=layer(part.width,H);
      if(index===1){
        const k=.75,from=628,edge=666;
        for(let x=0,i=0;x<part.width;x+=1536*k,i++){g.save();g.translate(i%2?x+1536*k:x,0);g.scale(i%2?-1:1,1);
          g.drawImage(art.waterfront,0,edge,1536,864-edge,0,CURB,1536*k,(864-edge)*k*1.6);g.drawImage(art.waterfront,0,from,1536,edge-from,0,CURB-(edge-from)*k,1536*k,(edge-from)*k);g.restore();}
        // Solo el borde del muelle y sus bolardos tapan el agua: el resto del tramo queda abierto.
      }else{
        const lab=index===3,scale=part.width/2172,foot=lab?543:268,height=lab?724:362,pic2=lab?art.city:art.facades,top=lab?0:index===2?362:0,above=CURB/scale;
        g.drawImage(pic2,0,top+foot-above,2172,above,0,0,part.width,CURB);
        g.drawImage(pic2,0,top+foot,2172,height-foot,0,CURB,part.width,(height-foot)*scale);
      }
      // El suelo de la calle continúa la misma pintura por debajo de los carriles.
      const lab=index===3,paving=lab?art.city:art.waterfront,sy=lab?559:677,start=335,k=(H-start)/(paving.height-sy),tile=paving.width*k;
      const [floor,road]=layer(part.width,H-start);
      for(let i=Math.floor(part.left/tile);i*tile<part.left+part.width;i++){
        const a=Math.round(i*tile-part.left),b=Math.round((i+1)*tile-part.left);
        road.save();road.translate(i%2?b:a,0);road.scale(i%2?-1:1,1);road.drawImage(paving,0,sy,paving.width,paving.height-sy,0,0,b-a,floor.height);road.restore();
      }
      const blend=road.createLinearGradient(0,0,0,58);blend.addColorStop(0,'black');blend.addColorStop(1,'transparent');road.globalCompositeOperation='destination-out';road.fillStyle=blend;road.fillRect(0,0,part.width,58);
      g.drawImage(floor,0,start);
      if(index){const fade=g.createLinearGradient(0,0,OVERLAP,0);fade.addColorStop(0,'black');fade.addColorStop(1,'transparent');g.globalCompositeOperation='destination-out';g.fillStyle=fade;g.fillRect(0,0,OVERLAP,H);}
      return pic;
    });
    // Halos: discos de luz ya difuminados, uno por tono.
    const halos=tones.map(tone=>{if(!tone)return null;const [pic,g]=layer(128,128),glow=g.createRadialGradient(64,64,0,64,64,64);glow.addColorStop(0,tone+'1)');glow.addColorStop(.35,tone+'.5)');glow.addColorStop(1,tone+'0)');g.fillStyle=glow;g.fillRect(0,0,128,128);return pic;});
    const [shade,dim]=layer(240,135);

    // Las piezas cercanas se oscurecen: están a contraluz de la calle.
    const nearPieces=frontRect.map(([x,y,w,h])=>{const [pic,g]=layer(w,h);g.drawImage(art.front,x,y,w,h,0,0,w,h);g.globalCompositeOperation='source-atop';g.fillStyle='rgba(12,8,26,.42)';g.fillRect(0,0,w,h);return pic;});

    const sx=theme.shift?x=>x-cam+theme.shift(s,x):x=>x-cam;
    function text(str,x,y,size,color,align='left',edge='#0b0f18'){c.font='900 '+size+'px Consolas, monospace';c.textAlign=align;c.lineJoin='round';c.lineWidth=Math.max(3,size*.22);c.strokeStyle=edge;c.strokeText(str,x,y);c.fillStyle=color;c.fillText(str,x,y);c.textAlign='left';}
    // ── Decorado ──
    function tiled(pic,offset,dy,width,sy=0,h=pic.height,dh=h){
      let x=-(((offset%width)+width)%width);for(;x<W;x+=width)c.drawImage(pic,0,sy,pic.width,h,Math.round(x),dy,width,dh);
    }
    function far(flash){
      tiled(sky,cam*.12,0,2304);
      if(flash>0){c.save();c.globalCompositeOperation='lighter';c.fillStyle='rgba(120,130,190,'+.55*flash+')';c.fillRect(0,0,W,200);
        // El rayo se ramifica desde las nubes hasta la otra orilla.
        const k=Math.floor(time/9);c.strokeStyle='rgba(226,232,255,'+flash+')';c.lineWidth=3;for(let b=0;b<3;b++){let x=W*(.2+.6*hash(k*3+1)),y=0;c.beginPath();c.moveTo(x,y);for(let i=0;i<9;i++){x+=(hash(k*7+i+b*31*(i>2+b))-.5)*(34+b*18);y+=21;c.lineTo(x,y);if(b&&i>5)break;}c.lineWidth=3-b;c.stroke();}
        c.restore();}
      // El agua se desplaza por franjas: las cercanas corren más que las lejanas.
      for(let i=0;i<18;i++)tiled(sea,cam*(.14+.72*(i/17)**1.5)+Math.sin(time*1.3+i*.8)*(1+i*.28),200+i*6,4608,i*6,6);
    }
    const inView=(x,half)=>x>cam-half&&x<cam+W+half;
    function scenery(){
      if(inView(1480,320)){const bob=Math.sin(time*.9)*2.2;c.save();c.translate(sx(1480),CURB-6*STRIP+bob);c.rotate(Math.sin(time*.7)*.006);c.drawImage(art.tug,-506/2,-256*STRIP-6,506,297);c.restore();}
      if(inView(3380,520)){
        c.drawImage(art.hull,Math.round(sx(2950)),CURB+12-298);
      }
      sections.forEach((part,i)=>{const x=Math.round(sx(part.left));if(x<W&&x+part.width>0)c.drawImage(grounds[i],x,0);});
      const beyond=7930;if(cam+W>beyond){c.save();c.translate(Math.round(sx(beyond))+1388,0);c.scale(-1,1);c.drawImage(grounds[3],0,0);c.restore();}
      if(inView(3380,520))c.drawImage(art.hull,0,196,820,114,Math.round(sx(2950)),CURB+12-298+196,820,114);
      for(const [x,kind]of pillars)if(inView(x,110))c.drawImage(art.pillars,kind*200,0,200,330,Math.round(sx(x)-100),CURB+10-316,200,330);
      // Los desagües del dique siguen soltando agua.
      for(const px of [1147,1222,1297]){const x=4068+px*STRIP;if(!inView(x,60))continue;c.save();c.fillStyle='#d6e6f5';for(let k=0;k<11;k++){const u=(time*1.9+hash(k+px)*3)%1;c.globalAlpha=.5*(1-u*.6);c.fillRect(Math.round(sx(x)+4+hash(k*3+px)*34+u*-12),Math.round(208+u*76),2,9+u*8);}
        c.globalAlpha=.32;for(let k=0;k<3;k++){const u=(time*.8+k/3)%1;c.beginPath();c.ellipse(sx(x)+10+k*8,290-u*12,10+u*9,5+u*4,0,0,7);c.fill();}c.restore();}
      if(root.ArcadeSceneryAnimation)for(const dockX of [1010,1960])if(inView(dockX,60))root.ArcadeSceneryAnimation.draw(c,'forklift',s.age,sx(dockX),228+TOP,86,.94);
    }
    // Almacenes con persiana: interior iluminado, persiana que sube y nadie sale a través de la chapa.
    const skinOf=theme.skinOf||(x=>x<4068?0:x<6542?1:2),DOOR=[54,94];
    function shutterGap(p){
      const arrival=s.enemies.find(n=>n.entry?.route==='shutter');
      if(s.wave===p.index&&arrival)return clamp(arrival.entry.t/(arrival.entry.duration*.38));
      if(s.wave>p.index||s.wave===p.index&&s.locked&&!s.pending.some(q=>Q.waves[p.index].cast[q.i].route==='shutter'))return 1;
      return 0;
    }
    function annex(p){
      const x=Math.round(sx(p.x)),base=p.y-3+TOP,col=skinOf(p.x)*320,open=shutterGap(p);
      c.drawImage(art.access,col,0,320,232,x-160,base-218,320,232);
      if(open<1){const lift=Math.round(DOOR[1]*open),shiver=open>0?Math.round(Math.sin(time*70)):0;
        c.save();c.beginPath();c.rect(x-DOOR[0]-2,base-DOOR[1]-1,DOOR[0]*2+4,DOOR[1]+3);c.clip();c.drawImage(art.access,col,232,320,232,x-160+shiver,base-218-lift,320,232);c.restore();}
    }
    function drain(p){const x=Math.round(sx(p.x)),k=Q.floorScale(p.y),[a,b,w,h]=objectRect.drain;c.drawImage(art.objects,a,b,w,h,Math.round(x-62*k),Math.round(p.y+TOP-36*k),w*k,h*k);
      const arrival=s.enemies.some(n=>n.entry?.route==='hatch'&&Math.abs(n.x-p.x)<5);if(arrival||s.wave===p.index&&s.locked){for(let i=0;i<2;i++)steam(p.x-8+i*18,p.y-6,.5,.34,i*3);}}
    function steam(x,y,k,alpha,phase=0){const f=Math.floor(time*12+phase)%8;c.save();c.globalAlpha=alpha;c.drawImage(art.steam,f*48,0,48,132,Math.round(sx(x)-24*k),Math.round(y+TOP-132*k),48*k,132*k);c.restore();}
    function vents(){
      for(const v of Q.ventSpots){
        if(!inView(v[0],90))continue;const now=Q.ventPhase(v,s.age),k=Q.floorScale(v[1]),[a,b,w,h]=objectRect.vent,x=Math.round(sx(v[0])),y=v[1]+TOP;
        c.drawImage(art.objects,a,b,w,h,Math.round(x-w*k/2),Math.round(y-h*k/2),w*k,h*k);
        if(now.state==='warn'){c.save();c.globalCompositeOperation='lighter';c.globalAlpha=.35+.35*Math.sin(now.t*24);c.drawImage(halos[4],x-78,y-26,156,52);c.restore();}
      }
    }
    // Sombra de contacto y reflejo en el suelo mojado, siempre por debajo de cualquier figura.
    function shadowOf(a){
      const e=a.entry,t=e?clamp(e.t/e.duration):1,k=Q.scaleAt(a),altitude=clamp((a.z||0)/155),contact=a.down?clamp((Q.downTime-a.fall)/Q.fallTime):a.prone>0?1:a.rise>0?a.rise/Q.riseTime:0;
      const fade=a.down&&!a.down.returns&&a.kind!=='lizard'?clamp(a.fall/.22):1,alpha=(1-altitude*.7)*(e&&e.route!=='shutter'?clamp(t*3):1)*fade;
      if(alpha<=0||e?.route==='hatch'&&t<.8)return;const x=Math.round(sx(a.x)),y=Math.round(a.y)+TOP;
      c.save();c.translate(x,y+(a.z||0)*.42);c.scale(a.face*k,-k*.62);c.globalAlpha=.17*fade*(e?.route==='shutter'?smooth((t-.4)*3):1);pose(a,0);c.restore();
      c.fillStyle='rgba(5,6,14,'+.6*alpha+')';c.beginPath();c.ellipse(x,y+1,(23+13*contact-7*altitude)*k,(5+1.5*contact)*k,0,0,7);c.fill();
    }
    // ── Figuras ──
    function actionSprite(row,progress,hit=0,sheet=art.actions){const cell=Math.round(12*clamp(progress));root.ArcadeImpact.hitSprite(c,hit,sheet,164*cell,112*row,164,112,-82,-102,164,112);}
    // El matón y el capataz solo tienen hoja de armados: sujetos, se dibujan encogidos con ella.
    const cell=(a,row,frame,hit)=>!art[a.kind]?armedPose({...a,act:'hurt',attack:null},a.kind,frame):root.ArcadeImpact.hitSprite(c,hit,art[a.kind],clamp(Math.floor(frame),0,11)*120,rows.indexOf(row)*98,120,98,-53,-91,120,98);
    // Gira el cuerpo alrededor de la cintura y no de los pies.
    function tumble(angle,height=38){c.translate(0,-height);c.rotate(angle);c.translate(0,height);}
    function armedPose(a,model,frame){
      const ranged=a.attack?.weapon&&Q.weapons[a.attack.weapon].ranged;let key=0,lean=0;
      if(a.attack?.weapon){const m=Q.moves[a.attack.name],t=a.attack.t;
        if(t<m.impact){key=t<m.impact*.24?0:1;lean=-.10*t/m.impact;}else{const recover=(t-m.impact)/(m.duration-m.impact);key=recover<(ranged?.42:.46)?2:recover<.86?3:0;lean=(ranged?-.05:.11)*(1-recover);}
      }else if(a.act==='guard'&&a.wind>0){key=1;lean=-.11*(1-a.wind/Q.foes[a.kind].wind);}
      else if(a.act==='batStrike'){key=frame<6?2:3;lean=.13*(1-frame/12);}
      else if(a.act==='fall'){const t=a.kind==='fighter'?clamp(a.age/.65):1-Math.max(0,a.fall)/.65;lean=-1.48*Math.min(1,t*1.5);c.globalAlpha*=clamp((1-t)*3);}
      else if(a.act==='hurt')lean=-.16*(1-frame/12);
      c.rotate(lean);c.drawImage(art.armed,key*120,Q.armedRows[model]*98,120,98,-53,-91,120,98);
    }
    function pickupPose(a){
      const action=a.pickup,phase=action.t<=.26?action.t/.26*2/3:2/3+(action.t-.26)/.22/3;actionSprite(0,phase);
      if(action.gripped){const t=clamp((action.t-.26)/.22);c.save();c.translate(19-3*t,-7-34*t);c.rotate(-.45*t);c.drawImage(art.loot,Q.weapons[action.item.kind].icon*72,0,72,32,-22,-12,51,23);c.restore();}
    }
    function techniquePose(n,hit){
      const a=n.tech,m=Q.techniques[a.kind],phase=Q.techPhase(n),t=phase==='windup'?a.t/m.wind:phase==='active'?(a.t-m.wind)/m.active:(a.t-m.wind-m.active)/m.recover;
      actionSprite(m.row,phase==='windup'?t/3:phase==='active'?1/3+Math.min(1,t*1.75)/3:2/3+t/3,hit);
    }
    // Movimientos compuestos con las filas pintadas: rodar, agarrar, rodillazo, lanzar y torbellino.
    function specialPose(a,hit){
      const at=a.attack,name=at?.name,u=at?at.t/Q.moves[name].duration:0;
      if(a.roll){const t=a.roll.t/.42,dir=a.roll.x?Math.sign(a.roll.x)*a.face:1;c.translate(0,Math.sin(t*Math.PI)*-5);c.scale(1,.9);tumble(dir*t*Math.PI*2,28);cell(a,'jump',5,hit);return true;}
      if(name==='lunge'){tumble(.16*Math.sin(u*Math.PI),20);cell(a,'cross',u*12,hit);return true;}
      if(name==='slam'){if(!at.hit){tumble(.62,34);cell(a,'airkick',6,hit);}else cell(a,'sweep',5+u*5,hit);return true;}
      if(name==='knee'){const lift=Math.sin(u*Math.PI);c.translate(5*lift,-5*lift);cell(a,'kick',2+lift*2.4,hit);return true;}
      if(name==='toss'){const v=at.t/Q.moves.toss.impact;if(v<1)cell(a,'win',v*5,hit);else{tumble(.12*Math.sin((u-.5)*2*Math.PI),10);cell(a,'cross',5+(u-.5)*13,hit);}return true;}
      if(name==='whirl'){const spin=Math.floor(at.t/.055);c.translate(0,-9*Math.sin(u*Math.PI));c.scale(spin%2?-1:1,1);cell(a,'kick',5+spin%3,hit);return true;}
      if(a.grab&&a.act==='grab'){cell(a,'cross',5,hit);return true;}
      return false;
    }
    // Lote 10: levanta los dos puños, se vence hacia delante al embestir y se tambalea al chocar.
    const brutes={lote:{fall:'loteFall',steps:'steps_lote',back:true,wind:['guard',3,1],hit:['jab',5,9]},...theme.brutes};
    function lotePose(a,hit){
      const look=brutes[a.kind];
      if(a.down){const u=clamp((Q.downTime-a.fall)/Q.fallTime);actionSprite(0,look.back?1-u:u,hit,art[look.fall]);return true;}
      if(a.dazed>0){tumble(.1*Math.sin(s.age*7),0);cell(a,'hurt',4+Math.sin(s.age*7)*2,hit);return true;}
      const r=a.raid;if(!r)return false;const u=clamp(r.t/r.wind),after=r.t-r.wind;
      if(r.kind==='smash'){if(after<0){tumble(-.16*u,0);c.translate(Math.sin(time*50)*u*1.4,0);cell(a,look.wind[0],look.wind[1]+(u>.6?look.wind[2]:0),hit);}else{tumble(.2*Math.max(0,1-after*3),0);cell(a,look.hit[0],Math.min(11,look.hit[1]+after*look.hit[2]),hit);}}
      else if(r.kind==='rush'){if(after<0){tumble(.1*u,0);c.translate(-6*u+Math.sin(time*46)*u*1.6,0);cell(a,'guard',1,hit);}else{tumble(.3,0);gait(c,art[look.steps],after*2.6%1,1,hit);}}
      else{c.translate(Math.sin(time*54)*(after<0?u*2:0),0);cell(a,'hurt',after<0?3+u*3:5,hit);}
      return true;
    }
    function pose(a,hit){
      let frame=a.act==='walk'&&a.kind!=='jet'?Math.floor(a.stride*12):Math.floor(a.age*13)%12;
      if(a.attack)frame=Math.min(11,Math.floor(12*a.attack.t/Q.moves[a.attack.name].duration));
      else if(a.morph)frame=Math.min(11,Math.floor(12*(1-a.morph/1.8)));
      else if(a.act==='fall')frame=Math.min(11,Math.floor(a.age/(a.down?Q.fallTime:.65)*12));
      else if(a.strike>0)frame=Math.min(11,Math.floor((.25-a.strike)/.25*12));
      else if(a.stun>0)frame=Math.min(11,Math.floor(a.age/.32*12));
      const carried=a.attack?.weapon||a.weapon?.kind,model=a.kind==='fighter'&&carried?Q.weapons[carried].sprite:a.kind,steps=art['steps_'+model],lying=a.kind in fallenRows;
      const onFoot=steps&&(a.act==='walk'||a.act==='idle'||a.kind==='fighter'&&a.act==='guard'),tossing=a.move==='throw'&&(a.wind>0||a.strike>0)&&a.hp>0&&!a.stun;
      const swap=theme.acts?.[a.kind],raw=tossing?'guard':({bash:'cross',slash:'jab',shoot:'throw',pulse:'throw',charge:'pounce'})[a.act]||a.act,act=swap?.[raw]||raw;
      if(a.kind==='fighter'&&carried&&!a.attack?.weapon&&(a.attack||a.roll)){c.save();c.translate(-10,-44);c.rotate(-1.02);c.drawImage(art.loot,Q.weapons[carried].icon*72,0,72,32,-21,-10,49,22);c.restore();}
      if(a.kind==='fighter'&&specialPose(a,hit))return;
      if(Q.role(a)==='lote'&&lotePose(a,hit))return;
      if(set?.pose?.(a,hit,frame))return;
      if(a.pickup)return pickupPose(a);
      if(a.act==='taunt'){if(a.kind in Q.armedRows){tumble(.07*Math.sin(a.age*16),0);c.translate(0,-Math.abs(Math.sin(a.age*11))*4);c.drawImage(art.armed,(Math.floor(a.age*7)%2)*120,Q.armedRows[a.kind]*98,120,98,-53,-91,120,98);}else{c.translate(0,-Math.abs(Math.sin(a.age*11))*4);cell(a,'win',Math.min(11,a.age*15),hit);}return;}
      // Cap remata la oleada con el puño en alto y, si se le deja quieto, tira golpes al aire.
      if(a===s.player&&a.act==='idle'&&!a.stepping&&!carried&&a.gaitWeight<.06){
        const since=s.age-s.goSince,shadow=a.age%6.5;if(!s.locked&&s.clears&&since>.12&&since<1.15)return cell(a,'win',Math.min(11,(since-.12)*13),hit);
        if(!s.locked&&s.mode==='play'&&a.age>4.5&&shadow>4.5&&shadow<5.9)return shadow<5?cell(a,'jab',(shadow-4.5)*24,hit):shadow<5.5?cell(a,'cross',(shadow-5)*24,hit):cell(a,'kick',(shadow-5.5)*30,hit);
      }
      if(a.held){if(a.lift)tumble(-1.5*a.lift,40);cell(a,a.kind in {batter:1,foreman:1}?'hurt':'hurt',5,hit);return;}
      if(a.air){tumble(a.air.thrown?-a.age*10:-.35-Math.min(1.1,a.age*3.2),36);if(lying)actionSprite(fallenRows[a.kind],a.kind==='infected'?.8:.3,hit);else cell(a,'fall',1,hit);return;}
      if(a.prone>0){if(lying)actionSprite(fallenRows[a.kind],a.kind==='infected'?0:.92,hit);else cell(a,'fall',11,hit);return;}
      if(a.tech)return techniquePose(a,hit);
      if(a.act==='rise'){const t=clamp(1-a.rise/Q.riseTime);if(a.kind==='infected')actionSprite(1,t);else if(lying)actionSprite(fallenRows[a.kind],.92*(1-t));else cell(a,'fall',11*(1-t),0);return;}
      if(a.down&&lying){const p=clamp((Q.downTime-a.fall)/Q.fallTime);return actionSprite(fallenRows[a.kind],a.kind==='infected'?1-p:p,hit);}
      if(a.howl>0){const shake=Math.sin(time*60)*1.3;c.translate(shake,0);if(a.kind==='gunner')cell(a,'guard',4,hit);else cell(a,'hurt',a.kind==='lizard'?3:5,hit);return;}
      if(onFoot)return gait(c,steps,a.gaitWeight>.06?a.stride:s.age*.7,a.gaitWeight,hit);
      if(model in Q.armedRows&&(a.kind!=='fighter'||a.attack?.weapon||['hurt','fall','jump'].includes(a.act)))return armedPose(a,model,frame);
      cell(a,rows.includes(act)?act:'idle',frame,hit);
    }
    function actor(a,alpha=1){
      const x=Math.round(sx(a.x)),floor=Math.round(a.y)+TOP,scale=Q.scaleAt(a),e=a.entry,t=e?clamp(e.t/e.duration):1;
      c.save();let rise=0;
      if(e?.route==='hatch'){c.beginPath();c.rect(x-80,floor-190,160,192);c.clip();rise=(1-t)*118;}
      else if(e?.route==='shutter'&&t<.38){const gap=DOOR[1]*t/.38;c.beginPath();c.rect(sx(e.fromX)-DOOR[0],e.fromY-3+TOP-gap,DOOR[0]*2,gap+6);c.clip();}
      const fade=a.down&&!a.down.returns&&a.kind!=='lizard'?clamp(a.fall/.22):1,hit=Math.max(0,(a.hitUntil||0)-s.age),shakeX=s.hitstop>0&&(a.stun>0||a.down||a.held)?Math.round(Math.sin(time*90)*2):0;
      c.translate(x+shakeX,Math.round(floor-(a.z||0)+rise));c.scale(a.face*scale,scale);
      if(a.immune>0&&Math.floor(a.immune*17)%2&&!a.roll)c.globalAlpha=.55;
      c.globalAlpha*=fade*alpha;if(a.respawnProtection>0)c.globalAlpha*=root.ArcadeProgression?.respawnAlpha(a)??1;
      pose(a,hit);c.restore();
      if(a.move==='throw'&&(a.wind>0||a.strike>0)&&a.hp>0&&!a.stun&&!a.held&&!a.air){
        const hand=Q.throwHand(a,a.wind>0?1-a.wind/Q.foes[a.kind].wind:1);c.save();c.lineCap='round';c.lineWidth=5*scale;c.strokeStyle='#33352a';c.beginPath();c.moveTo(x+3*a.face*scale,floor-hand.shoulder);c.lineTo(sx(hand.x),floor-hand.height);c.stroke();c.lineWidth=3*scale;c.strokeStyle='#5d5e46';c.stroke();
        c.fillStyle='#c99d73';c.beginPath();c.arc(sx(hand.x),floor-hand.height,2.6*scale,0,7);c.fill();if(a.wind>0)root.ArcadeGrenades.body(c,sx(hand.x),floor-hand.height-3,0,.8*scale);c.restore();
      }
      if(a.kind==='gunner'&&a.hp>0&&a.overheat>0&&!a.howl){
        const muzzle=x+52*a.face;c.save();c.globalCompositeOperation='lighter';c.globalAlpha=.75;c.drawImage(halos[4],muzzle-20,floor-76,40,40);c.restore();
        for(let i=0;i<3;i++){const u=(s.age*1.3+i/3)%1;smoke(muzzle+Math.sin(u*7+i)*5,floor-60-u*40,.24+u*.24,u,.8);}
      }
    }
    function smoke(x,y,k,u,alpha=1){const f=Math.min(7,Math.floor(u*8));c.save();c.globalAlpha=alpha*(1-u*.4);c.drawImage(art.smoke,f*96,0,96,96,Math.round(x-48*k),Math.round(y-48*k),96*k,96*k);c.restore();}
    // ── Objetos de la calle ──
    function supply(box){
      const spec=Q.supplies[box.kind],px=0,x=Math.round(sx(box.x)),y=box.y+TOP,k=Q.floorScale(box.y),w=spec.width*k,h=spec.height*k,age=s.age-box.brokenAt;
      if(box.taken){const t=s.age-box.takenAt;if(t<.85)text('+'+box.gained+' VIDA',x,y-28-t*23,15,'#a9f5b3','center');return;}
      c.fillStyle='#05060e90';c.beginPath();c.ellipse(x,y+1,box.hp?w*.49:14,box.hp?6:3,0,0,7);c.fill();
      if(box.hp>0){
        const dt=s.age-box.hitAt,shake=dt<.18?Math.round(Math.sin(dt*95)*3*(1-dt/.18)):0;
        c.save();c.globalAlpha=.16;c.translate(x,y);c.scale(1,-.6);c.drawImage(art.supplies,px,0,96,80,-w/2,-h,w,h);c.restore();
        c.drawImage(art.supplies,px,0,96,80,x-w/2+shake,y-h,w,h);
        if(box.hp<spec.hp){c.strokeStyle='#2c211c';c.lineWidth=2;c.beginPath();c.moveTo(x+shake+5,y-h*.76);c.lineTo(x+shake,y-h*.57);c.lineTo(x+shake+4,y-h*.51);c.lineTo(x+shake-5,y-h*.29);c.stroke();}
        return;
      }
      if(age<.42){c.save();c.globalAlpha=Math.min(1,(.42-age)*7);
        for(let i=0;i<6;i++){const col=i%3,row=Math.floor(i/3);c.save();c.translate(x+(col-1)*w/3+(col-1)*age*94,y-h+(row+.5)*h/2+age*(210*age-95+row*19));c.rotate((i%2?1:-1)*age*(3+col));c.drawImage(art.supplies,px+col*32,row*40,32,40,-w/6,-h/4,w/3,h/2);c.restore();}c.restore();}
      const hop=age<.35?Math.sin(Math.PI*age/.35)*22:2+Math.sin(s.age*4+box.id)*2;medkit(x,y-hop);
    }
    function barrel(b){
      const x=sx(b.x),y=b.y+TOP,k=Q.floorScale(b.y)*.92,hot=b.hp<=0&&!b.burst,dt=s.age-b.hitAt,heat=hot?1-clamp(b.fuse/Q.FUSE):0,shake=hot?Math.sin(time*(40+50*heat))*(.8+2.6*heat):dt<.2?Math.sin(dt*90)*3*(1-dt/.2):0,[a,r,w,h]=objectRect[b.burst?'burst':hot||b.hitAt>0?'dented':'barrel'];
      c.fillStyle='#05060e96';c.beginPath();c.ellipse(x,y,25*k,6*k,0,0,7);c.fill();
      if(!b.burst){c.save();c.globalAlpha=.16;c.translate(x,y-3);c.scale(1,-.6);c.drawImage(art.objects,a,r,w,h,-38*k,-80*k,w*k,h*k);c.restore();}
      c.drawImage(art.objects,a,r,w,h,Math.round(x-38*k+shake),Math.round(y-79*k),w*k,h*k);
      if(hot){c.save();c.globalCompositeOperation='lighter';c.globalAlpha=heat*(.55+.45*Math.sin(time*(14+40*heat)));c.drawImage(halos[4],x-52,y-92,104,104);c.restore();for(let i=0;i<3;i++){const u=(time*1.1+i/3)%1;smoke(x+Math.sin(u*6+i)*5,y-70*k-u*46,.16+u*(.18+.2*heat),u,.55+.4*heat);}}
      if(b.burst){for(let i=0;i<2;i++){const u=(s.age*.6+i/2+b.id*.3)%1;smoke(x+Math.sin(u*6+i)*4,y-44-u*52,.22+u*.32,u,.7);}}
    }
    // El mismo botiquín rojo de todas las misiones, a la escala de la calle.
    function medkit(x,y){const icon=root.ArcadePickupRenderer?.icon('health');if(!icon)return;c.save();c.imageSmoothingEnabled=false;c.drawImage(icon,x-38,y-63,76,76);c.restore();}
    function food(f){const x=Math.round(sx(f.x)),y=f.y+TOP,t=s.age-f.at,drop=t<.5?(1-t/.5)**2*70:Math.sin(s.age*4)*2;medkit(x,y-Math.max(0,drop));}
    function drop(d){
      const spec=Q.weapons[d.kind],p=s.player,action=p.pickup,grip=action?.item===d?clamp((action.t-.16)/.10):0;
      if(action?.item===d&&action.gripped)return;
      const k=Q.floorScale(d.y),x=Math.round(sx(d.x)+(p.x+p.face*19*Q.scaleAt(p)-d.x)*grip),lift=Math.max(0,d.readyAt-s.age)*80;
      c.save();c.translate(x,d.y+TOP+(p.y-d.y)*grip);c.scale(k,k);c.fillStyle='#05060e90';c.beginPath();c.ellipse(0,0,23,4,0,0,7);c.fill();
      c.save();c.globalCompositeOperation='lighter';c.globalAlpha=.22+.1*Math.sin(s.age*5);c.drawImage(halos[1],-36,-34,72,50);c.restore();
      c.drawImage(art.loot,spec.icon*72,0,72,32,-32,-23-lift+Math.sin(s.age*4)*1.4,64,28);c.restore();
    }
    function flying(w){const k=Q.floorScale(w.y);c.save();c.fillStyle='#05060e80';c.beginPath();c.ellipse(sx(w.x),w.y+TOP,17,3,0,0,7);c.fill();c.translate(sx(w.x),w.y+TOP-w.z);c.rotate(w.t*19*w.dir);c.scale(k,k);c.drawImage(art.loot,Q.weapons[w.kind].icon*72,0,72,32,-32,-14,64,28);c.restore();}
    // La moto de los matones cruza la calle: faro, estela y rueda sobre el agua.
    function bike(m){
      if(set?.vehicle)return set.vehicle(m);
      const k=.36*Q.floorScale(m.y)*1.1,y=m.y+TOP;
      if(m.warn>0)return;
      c.save();c.translate(sx(m.x),y);
      if(!m.wreck){c.save();c.globalCompositeOperation='lighter';c.globalAlpha=.3;const beam=c.createLinearGradient(m.dir*50,0,m.dir*330,0);beam.addColorStop(0,'#ffe9b0');beam.addColorStop(1,'transparent');c.fillStyle=beam;c.beginPath();c.moveTo(m.dir*46,-54);c.lineTo(m.dir*330,-86);c.lineTo(m.dir*330,14);c.closePath();c.fill();c.restore();}
      c.fillStyle='#05060ea0';c.beginPath();c.ellipse(0,0,64,6,0,0,7);c.fill();
      c.save();c.globalAlpha=.16;c.scale(m.dir*k,-k*.6);c.drawImage(art.bike,0,682,380,300,-190,-287,380,300);c.restore();
      if(m.wreck){const t=Math.min(1,m.t*2);c.globalAlpha=clamp((2.4-m.t)*2);c.translate(0,-26*k*2+t*12);c.rotate(m.dir*t*1.35);c.scale(m.dir*k,k);c.drawImage(art.bike,0,760,380,222,-190,-170,380,222);c.restore();return;}
      const bounce=Math.sin(m.t*38)*1.3;c.translate(0,bounce);c.rotate(-m.dir*.035);c.scale(m.dir*k,k);c.drawImage(art.bike,0,682,380,300,-190,-287,380,300);c.restore();
    }
    function container(k){
      if(set?.load)return set.load(k);
      const x=sx(k.x),y=k.y+TOP,[a,b,w,h]=objectRect.crate,swing=k.phase==='track'?Math.sin(time*2.1)*.035:k.phase==='warn'?Math.sin(time*26)*.012:0;
      c.save();c.translate(x,y-k.height-240);
      for(const o of [-5,5]){c.lineWidth=4;c.strokeStyle='#120f1a';c.beginPath();c.moveTo(o,-600);c.lineTo(o,8);c.stroke();c.lineWidth=2;c.strokeStyle='#6b6472';c.stroke();}
      c.rotate(swing);c.drawImage(art.objects,a,b,w,h,-130,-4,w,h);c.restore();
    }
    // ── Avisos en el suelo ──
    const near=(x,half)=>{const at=sx(x);return at>-half&&at<W+half;};
    function zone(x,y,rx,ry,color,alpha){c.save();c.translate(sx(x),y+TOP);c.globalAlpha=alpha*.2;c.fillStyle=color;c.beginPath();c.ellipse(0,0,rx,ry,0,0,7);c.fill();c.globalAlpha=alpha;c.lineWidth=2.5;c.strokeStyle=color;c.setLineDash([11,6]);c.lineDashOffset=-time*26;c.stroke();c.setLineDash([]);c.globalAlpha=alpha*.55;c.lineWidth=1.5;c.beginPath();c.ellipse(0,0,rx*.62,ry*.62,0,0,7);c.stroke();c.restore();}
    function dangers(){
      for(const n of s.enemies){
        if(Q.role(n)==='blackWolf'&&n.wind>0&&n.move==='charge')lane(n.x,n.y,n.face,250,'#ff9a5c');
        if(n.leap||n.wind>0&&n.move==='pounce'&&Q.role(n)==='blackWolf')zone(n.leap?.toX??n.leapX,n.leap?.toY??n.leapY,70,26,'#ff9a5c',.8);
        const raid=n.raid&&!n.raid.done&&n.raid.kind;
        if(raid==='smash')zone(n.x+Q.LOTE.smash.ahead*n.face,n.y,Q.LOTE.smash.rx,Q.LOTE.smash.ry,'#ff9a5c',.55+.4*clamp(n.raid.t/n.raid.wind));
        else if(raid==='rush')lane(n.x,n.y,n.face,430,'#ff6a48');else if(raid==='gas')zone(n.x,n.y,98,26,'#ffba5a',.8);
        if(!n.tech)continue;const a=n.tech,phase=Q.techPhase(n),m=Q.techniques[a.kind];if(phase==='recovery')continue;const pulse=.65+.23*Math.sin(a.t*15);
        if(set?.danger?.(n,a,phase,pulse))continue;
        if(a.kind==='leap'||a.kind==='flask')zone(a.toX,a.toY,a.kind==='leap'?73:46,a.kind==='leap'?26:21,a.kind==='leap'?'#ffc076':'#b1ef76',pulse);
        else if(a.kind==='acid'&&phase==='windup'){const from=n.x+n.face*36,slope=clamp((a.toY-n.y)/Math.max(75,Math.abs(a.toX-n.x)),-.32,.32);for(const fan of n.phase===2?[-.16,0,.16]:[0]){c.save();c.globalAlpha=pulse*.75;c.strokeStyle='#d1e68b';c.lineWidth=2;c.setLineDash([5,10]);c.lineDashOffset=-time*40;c.beginPath();c.moveTo(sx(from),n.y+TOP);c.lineTo(sx(from)+n.face*190,n.y+TOP+(slope+fan)*190);c.stroke();c.restore();}}
        else if(a.kind==='gas')zone(n.x+20*n.face,n.y,98,26,'#ffba5a',pulse);
        else if(a.kind==='tail')zone(n.x+64*n.face,n.y,85,26,'#ffd08a',pulse);
      }
      set?.warnings?.();
      for(const b of s.chemicals)if(b.kind==='flask')zone(b.toX,b.toY,46,21,'#b1ef76',.8);
      for(const m of s.bikes)if(m.warn>0){c.save();c.globalAlpha=.45+.35*Math.sin(m.warn*22);lane(cam+(m.dir>0?0:W),m.y,m.dir,W,'#ff5f48');c.restore();}
      const k=s.crane;if(k){const down=1-k.height/300,t=k.phase==='warn'?.85:.5;if(k.phase!=='lift')zone(k.x,k.y,108,31,k.phase==='track'?'#ffd36a':'#ff5f48',t+.15*Math.sin(time*14));c.fillStyle='rgba(4,4,10,'+(.24+.4*down)+')';c.beginPath();c.ellipse(sx(k.x),k.y+TOP,70+40*down,18+10*down,0,0,7);c.fill();}
      for(const b of s.barrels)if(b.hp<=0&&!b.burst)zone(b.x,b.y,112,44,'#ff7a48',.9);
    }
    function lane(x,y,dir,length,color){c.save();c.fillStyle=color;for(let i=0;i<length/38;i++){const u=(i*38+time*170)%length;c.globalAlpha=(c.globalAlpha||1)*1;c.save();c.globalAlpha*=.7*Math.sin(Math.PI*u/length);c.translate(sx(x)+dir*u,y+TOP);c.scale(dir,1);c.beginPath();c.moveTo(-9,-8);c.lineTo(2,-8);c.lineTo(12,0);c.lineTo(2,8);c.lineTo(-9,8);c.lineTo(1,0);c.fill();c.restore();}c.restore();}
    function chemicals(){
      for(const b of s.chemicals){
        const t=clamp(b.t/b.duration);c.save();c.translate(sx(b.x),b.y+TOP);const k=Q.floorScale(b.y);c.scale(k,k);
        if(b.kind==='gas'){const w=30+68*Math.min(1,t*2.8);for(let i=0;i<18;i++){const o=(i/17-.5)*2,u=(t*1.7+i*.381)%1;c.globalAlpha=(1-u)*Math.min(.6,(1-t)*3);c.fillStyle=['#8a4a30','#e2a548','#c4783c'][i%3];c.beginPath();c.arc(o*w,-8-u*(1-Math.abs(o)*.58)*48,8+u*13,0,7);c.fill();}}
        else{c.fillStyle='#20162265';c.beginPath();c.ellipse(0,1,9,3,0,0,7);c.fill();c.translate(0,-b.z/k);
          if(b.kind==='flask'){c.rotate(t*9);c.fillStyle='#15201c';c.beginPath();c.arc(0,3,8,0,7);c.fill();c.fillRect(-4,-12,8,11);c.fillStyle='#a9d6b2';c.fillRect(-2,-10,4,9);c.fillStyle='#7fd943';c.beginPath();c.arc(0,4,6,0,7);c.fill();c.fillStyle='#efffd1';c.beginPath();c.arc(-2,2,1.8,0,7);c.fill();c.fillStyle='#b98a56';c.fillRect(-3,-14,6,4);}
          else{c.scale(Math.sign(b.toX-b.startX)||1,1);for(let i=5;i>=0;i--){c.fillStyle=['#dcff8a','#b6ea4e','#94c63c','#769e34','#5b7d2c','#486425'][i];c.globalAlpha=1-i*.12;c.beginPath();c.ellipse(-i*7,Math.sin(i*1.3+t*22)*2.4,10-i*1.1,7-i*.9,0,0,7);c.fill();}c.fillStyle='#f6ffd8';c.beginPath();c.arc(3,-2,2.2,0,7);c.fill();}}
        c.restore();
      }
    }
    function bullets(){
      c.save();c.globalCompositeOperation='lighter';c.lineCap='round';
      for(const b of s.shots){if(b.age<0)continue;const x=sx(b.x),y=b.y+TOP-45,a=Math.atan2(b.vy||0,b.vx??b.dir);
        if(b.kind==='pulse'){c.globalAlpha=.8;c.drawImage(halos[3],x-26,y-26,52,52);c.globalAlpha=1;c.strokeStyle='#4f9dff';c.lineWidth=8;c.beginPath();c.moveTo(x-b.dir*14,y);c.lineTo(x+b.dir*6,y);c.stroke();c.strokeStyle='#e4fbff';c.lineWidth=3;c.stroke();continue;}
        c.globalAlpha=.7;c.drawImage(halos[4],x-17,y-17,34,34);c.globalAlpha=1;c.strokeStyle='#ff9a3c';c.lineWidth=4;c.beginPath();c.moveTo(x-Math.cos(a)*26,y-Math.sin(a)*26);c.lineTo(x,y);c.stroke();c.strokeStyle='#fff3cf';c.lineWidth=2;c.beginPath();c.moveTo(x-Math.cos(a)*12,y-Math.sin(a)*12);c.lineTo(x+Math.cos(a)*3,y+Math.sin(a)*3);c.stroke();}
      for(const r of s.tracers){const a=clamp((r.until-s.age)*9),x=sx(r.x),y=r.y+TOP-r.height,ex=sx(r.end),ey=(r.endY??r.y)+TOP-r.height;c.globalAlpha=a*.5;c.strokeStyle='#ff9f45';c.lineWidth=5;c.beginPath();c.moveTo(x,y);c.lineTo(ex,ey);c.stroke();c.globalAlpha=a;c.strokeStyle='#fff0c4';c.lineWidth=2;c.stroke();}
      c.restore();
    }
    // ── Partículas y golpes ──
    const add=p=>{if(particles.length>260)particles.shift();particles.push({age:0,vx:0,vy:0,vz:0,g:0,size:3,spin:0,...p});};
    const say=(word,x,y,z,color,size=20,life=.9)=>words.push({word,x,y,z,color,size,life,age:0});
    function burst(type,f){
      const r=Math.random,wet=theme.wet?theme.wet(f.x):f.x<INDOORS;
      if(set?.burst?.(type,f))return;
      if(type==='impact'){
        flashes.push({x:f.x,y:f.y,z:f.z,age:0,life:f.ko?.26:.17,size:20+Math.min(30,f.power)*1.1+(f.ko?18:0),rot:r()*6,dir:f.dir});
        for(let i=0;i<5+f.power/4;i++)add({type:'spark',x:f.x,y:f.y,z:f.z,vx:f.dir*(70+r()*260)*(r()<.2?-.5:1),vz:-60+r()*280,g:700,life:.22+r()*.22,color:f.kind==='robot'?'#a7e4ff':i%3?'#ffb552':'#fff1c4'});
        if(wet&&f.power>17)for(let i=0;i<7;i++)add({type:'drop',x:f.x,y:f.y,z:f.z+r()*20,vx:f.dir*(20+r()*150),vz:60+r()*160,g:760,life:.6,color:'#a9c4ee'});
      }else if(type==='chips'||type==='crate'){const metal=f.kind==='metal',n=type==='crate'?18:6;for(let i=0;i<n;i++)add({type:'chip',x:f.x+(r()-.5)*30,y:f.y,z:f.z*(.4+r()),vx:(r()-.5)*300,vz:60+r()*260,g:760,life:.7+r()*.5,size:3+r()*7,spin:(r()-.5)*20,color:metal?['#d5512f','#8d8b92','#3f3c49'][i%3]:f.kind==='medical'?['#5f6d43','#3f4a31','#c9c3a8'][i%3]:['#b8813f','#8a5a2c','#5f3c22'][i%3]});if(type==='crate')dust(f.x,f.y,5);}
      else if(type==='blast'){add({type:'blast',x:f.x,y:f.y,z:f.z+f.radius*.35,life:.62,size:f.radius*2.5/192});for(let i=0;i<20;i++)add({type:'spark',x:f.x,y:f.y,z:24,vx:(r()-.5)*640,vz:80+r()*420,g:800,life:.4+r()*.5,color:i%2?'#ffb04a':'#fff0c0'});for(let i=0;i<9;i++)add({type:'chip',x:f.x,y:f.y,z:20,vx:(r()-.5)*480,vz:140+r()*320,g:760,life:1.1,size:4+r()*8,spin:(r()-.5)*24,color:['#c44a2a','#54505e','#2f2b38'][i%3]});for(let i=0;i<6;i++)add({type:'smoke',x:f.x+(r()-.5)*70,y:f.y,z:20+r()*30,vx:(r()-.5)*50,vz:34+r()*40,life:1.1+r()*.7,delay:.16,size:.7+r()*.5});ring(f.x,f.y,f.radius,'#ffd9a0',.34);}
      else if(type==='dust')dust(f.x,f.y,4);
      else if(type==='steam')for(let i=0;i<7;i++)add({type:'smoke',x:f.x+(r()-.5)*40,y:f.y,z:4,vx:(r()-.5)*60,vz:50+r()*50,life:.8,size:.4+r()*.3});
      else if(type==='muzzle'){flashes.push({x:f.x,y:f.y,z:f.z,age:0,life:.07,size:26,rot:r()*6,dir:f.dir,gun:true});add({type:'shell',x:f.x-f.dir*26,y:f.y,z:f.z,vx:-f.dir*(50+r()*60),vz:130+r()*60,g:760,life:.9,size:3,spin:22,color:'#e0b357'});}
      else if(type==='parry'){flashes.push({x:f.x,y:f.y,z:f.z,age:0,life:.3,size:62,rot:0,dir:f.dir,blue:true});ring(f.x,f.y,86,'#9fe4ff',.3);say(f.word||'¡PARADA PERFECTA!',f.x,f.y,96,'#a8ecff',19);for(let i=0;i<16;i++)add({type:'spark',x:f.x,y:f.y,z:f.z,vx:(r()-.3)*f.dir*420,vz:-40+r()*340,g:700,life:.4,color:i%2?'#8fdcff':'#fff'});}
      else if(type==='hurt'){flashes.push({x:f.x,y:f.y,z:f.z,age:0,life:.2,size:34,rot:r()*6,dir:f.dir,red:true});for(let i=0;i<8;i++)add({type:'spark',x:f.x,y:f.y,z:f.z,vx:f.dir*(60+r()*220),vz:r()*220,g:700,life:.32,color:i%2?'#ff7a5a':'#ffd2b0'});}
      else if(type==='howl'){ring(f.x,f.y,190,'#ff8a5c',.6);ring(f.x,f.y,120,'#ffe0b0',.45);say(f.word||(f.kind==='gunner'?'¡CINTA NUEVA!':'¡FURIA!'),f.x,f.y,104,'#ff9a6a',24,1.2);}
      else if(type==='slam'){ring(f.x,f.y,f.radius,'#ffe2b8',.34);dust(f.x-f.radius*.5,f.y,4,-1);dust(f.x+f.radius*.5,f.y,4,1);if(wet)for(let i=0;i<20;i++)add({type:'drop',x:f.x+(r()-.5)*f.radius,y:f.y+(r()-.5)*16,z:2,vx:(r()-.5)*260,vz:90+r()*210,g:760,life:.6,color:'#b5cdf2'});}
      else if(type==='whirl'){say('TORBELLINO',f.x,f.y,104,'#ffd76a',22);ring(f.x,f.y,128,'#ffd98a',.5);}
      else if(type==='heal')for(let i=0;i<14;i++)add({type:'mote',x:f.x+(r()-.5)*46,y:f.y,z:r()*30,vz:50+r()*60,life:.9,color:'#9dffb4',size:2+r()*2});
    }
    const ring=(x,y,radius,color,life,thin=false)=>add({type:'ring',x,y,z:0,size:radius,color,life,thin});
    function dust(x,y,n,side=0){for(let i=0;i<n;i++)add({type:'smoke',x:x+(Math.random()-.5)*18,y,z:4,vx:(side||(Math.random()-.5)*2)*(20+Math.random()*60),vz:12+Math.random()*16,life:.42+Math.random()*.25,size:.2+Math.random()*.18,pale:true});if(theme.wet?theme.wet(x):x<INDOORS)for(let i=0;i<n;i++)add({type:'drop',x,y,z:1,vx:(Math.random()-.5)*150,vz:50+Math.random()*90,g:700,life:.4,color:'#a9c4ee'});}
    function particle(p){
      const x=sx(p.x),y=p.y+TOP-p.z,u=p.age/p.life;if(p.delay>p.age)return;
      if(p.type==='smoke'){smoke(x,y,p.size*(1+u*.8),u,p.pale?.5:.85);return;}
      if(p.type==='blast'){c.drawImage(art.blast,Math.min(7,Math.floor(u*8))*192,0,192,192,Math.round(x-96*p.size),Math.round(y-96*p.size),192*p.size,192*p.size);return;}
      c.save();
      if(p.type==='ring'){c.translate(x,y);c.globalCompositeOperation='lighter';c.globalAlpha=(1-u)*.8;c.strokeStyle=p.color;c.lineWidth=p.thin?1.2:7*(1-u)+1;const r=p.size*(.25+.75*Math.sqrt(u));c.beginPath();c.ellipse(0,0,r,r*.34,0,0,7);c.stroke();}
      else if(p.type==='spark'){c.globalCompositeOperation='lighter';c.globalAlpha=1-u;c.strokeStyle=p.color;c.lineWidth=2;c.beginPath();c.moveTo(x,y);c.lineTo(x-p.vx*.028,y+p.vz*.028);c.stroke();}
      else if(p.type==='drop'){c.globalAlpha=.7*(1-u);c.strokeStyle=p.color;c.lineWidth=1.5;c.beginPath();c.moveTo(x,y);c.lineTo(x-p.vx*.016,y+p.vz*.016);c.stroke();}
      else if(p.type==='mote'){c.globalCompositeOperation='lighter';c.globalAlpha=1-u;c.fillStyle=p.color;c.beginPath();c.arc(x+Math.sin(p.age*7+p.x)*5,y,p.size,0,7);c.fill();}
      else{c.translate(x,y);c.rotate(p.spin*p.age);c.globalAlpha=clamp((1-u)*3);c.fillStyle='#120e18';const k=p.size;c.beginPath();c.moveTo(-k-1,-k*.35-1);c.lineTo(k*.7,-k*.55-1);c.lineTo(k+1,k*.2);c.lineTo(-k*.4,k*.5+1);c.fill();c.fillStyle=p.color;c.beginPath();c.moveTo(-k,-k*.35);c.lineTo(k*.7,-k*.5);c.lineTo(k,k*.15);c.lineTo(-k*.4,k*.4);c.fill();}
      c.restore();
    }
    function star(f){
      const u=f.age/f.life,x=sx(f.x),y=f.y+TOP-f.z,r=f.size*(.55+.6*Math.sqrt(u));c.save();c.translate(x,y);c.globalAlpha=1-u*u;c.globalCompositeOperation='lighter';
      const tone=f.blue?['#3f9be0','#c8f4ff']:f.red?['#d93a26','#ffd9b8']:['#ff8a2c','#fff6cf'];
      for(const [k,color]of [[1,tone[0]],[.58,tone[1]]]){c.fillStyle=color;c.beginPath();for(let i=0;i<18;i++){const a=f.rot+i*Math.PI/9,long=i%2?.26:.62+.38*hash(i+f.rot);c.lineTo(Math.cos(a)*r*long*k*(f.gun&&Math.cos(a)*f.dir>0?1.5:1),Math.sin(a)*r*long*k*(f.gun?.6:1));}c.closePath();c.fill();}
      c.restore();
    }
    // Avance del dibujo: partículas, estelas y rótulos. Se llama en cada paso de la simulación.
    function update(state,dt){
      s=state;time+=dt;set?.update(s,dt);
      life.update(s,dt);for(const f of s.fx.splice(0)){if(life.burst(f.type,f))continue;if(f.type==='blast'||f.type==='slam')life.scare(f.x,460);burst(f.type,f);if(f.type==='blast')lights.push({x:f.x,y:f.y+TOP-40,r:f.radius*3.4,tone:4,life:.45,age:0});else if(f.type==='muzzle')lights.push({x:f.x,y:f.y+TOP-f.z,r:190,tone:1,life:.09,age:0});else if(f.type==='parry')lights.push({x:f.x,y:f.y+TOP-50,r:260,tone:3,life:.3,age:0});}
      for(const p of particles){p.age+=dt;if(p.delay>p.age)continue;p.x+=p.vx*dt;p.z+=p.vz*dt;p.vz-=p.g*dt;if(p.z<0&&p.g){p.z=0;p.vz=p.type==='chip'||p.type==='shell'?Math.abs(p.vz)*.34:0;p.vx*=.5;p.spin*=.5;if(p.type==='drop')p.age=p.life;}}
      particles=particles.filter(p=>p.age<p.life);for(const f of flashes)f.age+=dt;flashes=flashes.filter(f=>f.age<f.life);
      for(const l of lights)l.age+=dt;lights=lights.filter(l=>l.age<l.life);for(const w of words)w.age+=dt;words=words.filter(w=>w.age<w.life);
      const p=s.player,fast=p.roll||['lunge','whirl','slam'].includes(p.attack?.name);trailAt-=dt;
      if(fast&&trailAt<=0){trailAt=.035;trail.push({a:{...p,attack:p.attack&&{...p.attack},roll:p.roll&&{...p.roll},grab:null,immune:0,respawnProtection:0},age:0});}for(const g of trail)g.age+=dt;trail=trail.filter(g=>g.age<.2);
      if(s.combo!==combo.n){if(s.combo>combo.n){combo.at=time;const now=rankOf(s.combo),before=rankOf(combo.n);if(now&&now!==before)combo.rankAt=time;}combo.n=s.combo;}
      if(s.combo>1)combo.last=s.combo;
      // Un soldador trabaja en el casco del varadero.
      weld-=dt;if(own&&weld<0){weld=(Math.floor(time*.6)%3?.03:.5);if(inView(3230,200))for(let i=0;i<2;i++)add({type:'spark',x:3214,y:218,z:112,vx:(Math.random()-.5)*110,vz:Math.random()*90,g:520,life:.7,color:i?'#ffd28a':'#cfeaff'});}
    }
    let lights=[];
    const flare=(c2,tone,x,y,r,a=1)=>{c2.save();c2.globalCompositeOperation='lighter';c2.globalAlpha=a;c2.drawImage(halos[tone],x-r,y-r,r*2,r*2);c2.restore();};
    const set=theme.scene?.(c,art,{layer,sx,near,smoke:(...a)=>smoke(...a),steam:(...a)=>steam(...a),zone:(...a)=>zone(...a),lane:(...a)=>lane(...a),add:(...a)=>add(...a),say:(...a)=>say(...a),ring:(...a)=>ring(...a),dust:(...a)=>dust(...a),gait,tumble,halos,text,
      light:(x,y,r,tone,span)=>lights.push({x,y,r,tone,life:span,age:0}),quiet:()=>!!view.quiet,noChest:()=>!!view.noChest,get cam(){return cam;},get view(){return view;},get time(){return time;},get state(){return s;}})||null;
    const life=(theme.life||root.ArcadeQuimeraLife).create(c,art,{sx,add,say,ring,smoke,halo:flare,light:(x,y,r,tone,span)=>lights.push({x,y,r,tone,life:span,age:0})});
    // ── Luz ──
    function lighting(flash){
      const k=.25,inside=clamp((cam+W/2-INDOORS+120)/300),base=set?set.base(cam+W/2):[150+16*inside,146+34*inside,190-22*inside].map(v=>Math.min(255,v+150*flash));
      dim.globalCompositeOperation='source-over';dim.fillStyle='rgb('+base.map(Math.round).join(',')+')';dim.fillRect(0,0,240,135);dim.globalCompositeOperation='lighter';
      const glow=(x,y,r,tone,a)=>{if(x+r<0||x-r>W)return;dim.globalAlpha=a;dim.drawImage(halos[tone],(x-r)*k,(y-r*.8)*k,r*2*k,r*1.6*k);};
      if(own)for(const l of lamps){const flick=l.x%7<1.2&&Math.sin(time*23)>.86?.35:1;glow(sx(l.x),l.y+30,170,1,.62*flick);glow(sx(l.x),410,190,1,.36*flick);}
      if(own)for(const x of tanks)glow(sx(x),200,190,2,.4+.06*Math.sin(time*2+x));
      for(const p of landmarks)if(p.route==='shutter'){const open=shutterGap(p);if(open)glow(sx(p.x),p.y+TOP-30,150,skinOf(p.x)===2?2:1,.7*open);}
      if(own&&inView(3214,220)&&Math.floor(time*.6)%3)glow(sx(3214),195,150,3,.35+.5*hash(Math.floor(time*30)));
      for(const l of lights)glow(sx(l.x),l.y,l.r,l.tone,1-l.age/l.life);
      for(const b of s.shots)if(b.age>=0)glow(sx(b.x),b.y+45,70,b.kind==='pulse'?3:1,.6);
      for(const m of s.bikes)if(!m.wreck&&m.warn<=0)glow(sx(m.x)+m.dir*150,m.y+TOP-20,170,1,.6);
      for(const b of s.barrels)if(b.hp<=0&&!b.burst)glow(sx(b.x),b.y+TOP-40,150,4,.7+.3*Math.sin(time*50));
      if(s.player.attack?.name==='whirl')glow(sx(s.player.x),s.player.y+TOP-40,220,1,.6);
      life.lighting(glow);set?.lighting(glow);view.lights?.(glow,sx);dim.globalAlpha=1;
      c.save();c.imageSmoothingEnabled=true;c.globalCompositeOperation='multiply';c.drawImage(shade,0,0,240,135,0,0,W,H);
      c.globalCompositeOperation='lighter';set?.shine?.();if(own)for(const l of lamps){const x=sx(l.x);if(x>-60&&x<W+60){c.globalAlpha=.3;c.drawImage(halos[1],x-46,l.y-40,92,92);}}
      if(own&&inView(3214,120)&&Math.floor(time*.6)%3){c.globalAlpha=.4+.6*hash(Math.floor(time*30));c.drawImage(halos[3],sx(3214)-26,170,52,52);}c.restore();
    }
    function rain(){
      if(!own)return;const edge=sx(INDOORS);if(edge<0)return;c.save();if(edge<W){c.beginPath();c.rect(0,0,edge,H);c.clip();}
      for(const [n,speed,len,par,alpha,width]of [[70,760,13,.8,.22,1],[42,1060,24,1.25,.3,1.5]]){c.globalAlpha=alpha;c.strokeStyle='#b9c9f2';c.lineWidth=width;c.beginPath();
        for(let i=0;i<n;i++){const y=(hash(i*3.7+n)*620+time*speed*(.86+.28*hash(i)))%620-40,x=((hash(i*1.9+n)*1080-time*150*(1+par*.2)-cam*par)%1080+1080)%1080-60;c.moveTo(x,y);c.lineTo(x-len*.2,y+len);}c.stroke();}
      // Salpicaduras ancladas al suelo de la calle.
      c.strokeStyle='#c5d4f6';c.lineWidth=1;for(let i=0;i<26;i++){const beat=time*2.6+hash(i)*9,k=Math.floor(beat),u=beat-k,wx=cam+hash(k*13.1+i)*W,y=CURB+16+hash(k*5.3+i*2.1)*215;c.globalAlpha=.42*(1-u);c.beginPath();c.ellipse(sx(wx),y,2+u*8,.8+u*2.6,0,0,7);c.stroke();}
      c.restore();
    }
    function foreground(){
      const people=[s.player,...s.enemies];
      for(const [x,kind]of front){
        const pic=nearPieces[kind],px=Math.round(W/2+(sx(x)-W/2)*1.32),w=pic.width;if(px>W+20||px+w<-20)continue;
        const hung=theme.hung?theme.hung.includes(kind):kind===1,tall=theme.tall?theme.tall.includes(kind):kind===0,y=hung?-10:tall?H+34-pic.height:H+70-pic.height+(kind===4?56:kind===5?20:8);
        const covers=!hung&&people.some(a=>{const ax=sx(a.x);return ax>px-24&&ax<px+w+24&&(tall?Math.abs(ax-px-62)<56:a.y+TOP>y-6);});
        if(set?.dangle?.(kind,px,y,x))continue;
        c.save();c.globalAlpha=covers?.3:hung?.9:1;c.drawImage(pic,px,y);c.restore();
      }
    }
    // ── Marcadores sobre la escena ──
    const uses={barrel:'GOLPÉALO Y APÁRTATE · EXPLOTA',cask:'PATADA · ÉCHALA A RODAR',fish:'RÓMPELO · COMIDA',vending:'RÓMPELA · COMIDA',hydrant:'RÓMPELO · EL CHORRO LOS LEVANTA',generator:'RÓMPELO · DESCARGA ALREDEDOR',tank:'RÓMPELO · REVIENTA',van:'RÓMPELO · FURIA',...theme.uses};
    function meters(){
      const used=[];
      for(const n of [...s.enemies].sort((a,b)=>b.y-a.y||a.id-b.id)){
        const x=Math.round(sx(n.x)),k=Q.scaleAt(n);if(x<0||x>=W||n.entry?.route==='shutter'&&n.entry.t<n.entry.duration*.38||n.entry?.route==='hatch'&&n.entry.t/n.entry.duration<.4)continue;
        let height=stance[n.kind];if(n.down)height*=1-.69*clamp((Q.downTime-n.fall)/Q.fallTime);if(n.rise>0)height*=1-.69*clamp(n.rise/Q.riseTime);if(n.prone>0||n.air)height*=.45;
        const head=n.y+TOP-(n.z||0)-height*k;if(head<20)continue;const center=clamp(x,22,938),top=Math.round(head)-11;let y=top;while(used.some(o=>Math.abs(center-o.x)<49&&Math.abs(y-o.y)<12))y-=12;used.push({x:center,y});
        c.save();if(n.down&&!n.down.returns)c.globalAlpha=clamp(n.fall/.22);const life=n.hp/n.maxHp;
        c.fillStyle='#0b0f18';c.fillRect(center-18,y-1,36,7);c.fillStyle='#4a2f35';c.fillRect(center-16,y+1,32,3);c.fillStyle=life>.5?'#9bdb85':life>.24?'#f1bf6a':'#ff7868';c.fillRect(center-16,y+1,Math.round(32*life),3);
        if(n.wind>0||n.tech&&Q.techPhase(n)==='windup')text('!',center+25,y+8,17,'#ffcc63','center');
        if((n.stun>.4||n.dazed>0&&Q.role(n)==='lote')&&!n.held)for(let i=0;i<3;i++){const a=time*6+i*2.1;c.fillStyle='#ffe58a';c.beginPath();c.arc(center+Math.cos(a)*17,y+15+Math.sin(a)*4,2.4,0,7);c.fill();}
        c.restore();
      }
      const p=s.player,drop=!p.pickup&&!p.attack&&!p.grab&&Q.nearestDrop(s),prey=!p.grab&&!p.attack&&Q.grabbable(s),keys=view.keys||{pick:'CLIC',grab:'E'};
      if(drop)text(keys.pick+' · '+Q.weapons[drop.kind].label.toUpperCase(),clamp(sx(drop.x),103,856),drop.y+TOP+19,13,'#ffdf8c','center');
      else if(prey&&prey.stun>0)text(keys.grab+' · AGARRAR',clamp(sx(prey.x),80,880),prey.y+TOP+19,12,'#bfe9ff','center');
      else if(p.grab&&!p.attack)text(keys.hold||'CLIC RODILLAZO · CLIC DERECHO LANZAR',clamp(sx(p.x),190,770),p.y+TOP+19,12,'#bfe9ff','center');
      else if(!p.grab&&!p.attack&&!p.z&&s.locked){
        // Qué hace cada objeto de la calle, hasta que se usa por primera vez.
        let best=null,near=96;const look=(o,kind,lane,height)=>{const d=Math.abs(o.x-p.x)+Math.abs(lane-p.y);if(uses[kind]&&!s.known?.[kind]&&o.hp>0&&d<near&&Math.abs(lane-p.y)<44){near=d;best=[o,kind,height];}};
        for(const b of s.barrels)look(b,'barrel',b.y,80);for(const f of s.fixtures)if(!f.roll)look(f,Q.fixtures[f.kind].tip||Q.thing(f),f.lane,Q.fixtures[f.kind].height);
        if(best)text(uses[best[1]],clamp(sx(best[0].x),130,830),best[0].y+TOP-best[2]*Q.floorScale(best[0].y)-10,12,'#ffdf8c','center');
      }
      for(const w of words){const u=w.age/w.life,pop=1+.6*Math.max(0,1-w.age*9);text(w.word,clamp(sx(w.x),130,830),w.y+TOP-w.z-u*22,Math.round(w.size*pop),w.color,'center');}
    }
    function badge(){
      if(s.combo>1&&s.comboTime>0){
        const pop=1+.35*Math.max(0,1-(time-combo.at)*7),rank=rankOf(s.combo),x=30,y=208;c.save();c.translate(x,y);c.rotate(-.05);c.scale(pop,pop);
        text(String(s.combo),0,0,46,'#ffd76a');const w=c.measureText(String(s.combo)).width;text('GOLPES',w+10,-4,17,'#fff2d2');
        c.fillStyle='#0b0f18';c.fillRect(0,8,122,7);c.fillStyle='#ff9a4c';c.fillRect(2,10,118*clamp(s.comboTime/2.1),3);c.restore();
        if(rank){const p=1+.8*Math.max(0,1-(time-(combo.rankAt||-9))*5);c.save();c.translate(x,y+38);c.rotate(-.05);c.scale(p,p);text(rank[1],0,0,20,rank[2]);c.restore();}
      }
    }
    const letters=['01110 01110 1','11000 11011 1','11000 11011 1','11011 11011 1','11001 11011 1','11001 11011 0','01110 01110 1'];
    const [go,goBrush]=layer(150,64);
    {const shape=(ox,oy,color)=>{goBrush.fillStyle=color;letters.forEach((line,y)=>{for(let x=0;x<line.length;x++)if(line[x]==='1')goBrush.fillRect(8+x*6+ox+Math.floor((6-y)/2),8+y*6+oy,7,7);});goBrush.beginPath();[[96,22],[114,22],[114,12],[140,30],[114,48],[114,38],[96,38]].forEach(([x,y])=>goBrush.lineTo(x+ox,y+oy));goBrush.fill();};
      for(const [x,y]of [[-2,0],[2,0],[0,-2],[0,2],[4,4],[5,5]])shape(x,y,'#140d1c');shape(3,3,'#7c2f1c');shape(0,0,'#ffcf5e');goBrush.globalCompositeOperation='source-atop';const g=goBrush.createLinearGradient(0,6,0,54);g.addColorStop(0,'rgba(255,255,230,.75)');g.addColorStop(.45,'rgba(255,220,110,0)');g.addColorStop(1,'rgba(214,72,24,.7)');goBrush.fillStyle=g;goBrush.fillRect(0,0,150,64);goBrush.globalCompositeOperation='source-over';}
    function signal(){if(set?.waiting?.()||s.locked||s.mode!=='play'||!s.clears&&s.player.x>330)return;const t=s.clears?s.age-s.goSince:s.age,beat=(t*1.6)%1;if(t<0)return;const slide=(1-smooth(t*5))*60+Math.sin(t*7)*5;c.save();c.globalAlpha=beat>.86?.35:1;c.drawImage(go,W-196+slide,150);c.restore();}

    function draw(state,options={}){
      s=state;view=options;cam=options.cam??s.cam;const flash=!own?0:cam+W/2<INDOORS-200?storm(time):storm(time)*.25;
      c.save();c.imageSmoothingEnabled=false;c.setTransform(1,0,0,1,0,0);
      const zoom=options.zoom||1;if(zoom>1){const fx=clamp(options.fx??480,W/2/zoom,W-W/2/zoom),fy=clamp(options.fy??430,H/2/zoom,H-H/2/zoom);c.translate(Math.round(W/2-fx*zoom),Math.round(H/2-fy*zoom));c.scale(zoom,zoom);}
      const quake=(s.shake||0)+(options.quake||0);if(quake>0)c.translate(Math.round(Math.sin(time*110)*quake*.8),Math.round(Math.cos(time*97)*quake*.6));
      cam=Math.round(cam);
      if(set){set.far();options.behind?.(c,sx);set.scenery();}else{far(flash);options.behind?.(c,sx);scenery();}
      const near=landmarks.filter(p=>inView(p.x,200));near.filter(p=>p.route==='shutter').forEach(annex);
      options.wall?.(c,sx);
      near.filter(p=>p.route==='hatch').forEach(drain);vents();life.ground();set?.ground();
      if(!options.quiet)dangers();
      const cast=[...s.enemies,...(options.hidePlayer?[]:[s.player])];for(const a of cast)if(inView(a.x,120))shadowOf(a);
      for(const g of trail){c.save();actor(g.a,.34*(1-g.age/.2));c.restore();}
      const things=[...s.supplies.filter(b=>inView(b.x,60)&&(!b.taken||s.age-b.takenAt<.85)).map(o=>[o.y,supply,o]),...s.barrels.filter(b=>inView(b.x,60)).map(o=>[o.y,barrel,o]),...s.drops.map(o=>[o.y-2,drop,o]),...s.food.filter(f=>!f.used).map(o=>[o.y-2,food,o]),
        ...s.bikes.map(o=>[o.y,bike,o]),...s.thrown.map(o=>[o.y,flying,o]),...cast.map(a=>[a.y+(a===s.player?.2:0)+(a.held?-.3:0),actor,a]),...(s.crane?[[s.crane.y+2,container,s.crane]]:[]),
        ...Q.ventSpots.filter(v=>inView(v[0],90)).map(v=>[v[1]+3,ventJet,v]),...life.things(),...(set?set.things():[]),...(options.actors||[]).map(o=>[o.y,()=>o.draw(c,sx),o])];
      things.sort((a,b)=>a[0]-b[0]);for(const [,paint,o]of things)paint(o);
      for(const g of s.grenades){c.save();c.translate(0,TOP);root.ArcadeGrenades.draw(c,g,cam);c.restore();}
      chemicals();particles.forEach(p=>{if(p.type!=='spark'&&p.type!=='ring'&&p.type!=='mote'&&p.type!=='blast')particle(p);});
      lighting(flash);
      bullets();if(s.player.attack?.name==='whirl')whirlwind(s.player);
      particles.forEach(p=>{if(p.type==='spark'||p.type==='ring'||p.type==='mote'||p.type==='blast')particle(p);});flashes.forEach(star);
      for(const n of s.enemies)if(n.tech?.kind==='tail'&&Q.techPhase(n)==='active')tailArc(n);
      life.over();set?.over?.();options.above?.(c,sx);
      rain();if(!options.quiet)foreground();
      if(flash>.5){c.fillStyle='rgba(200,210,255,'+.10*flash+')';c.fillRect(-20,-20,W+40,H+40);}
      if(!options.quiet)meters();
      c.restore();
      if(!options.quiet){badge();signal();set?.notice?.();}
    }
    function ventJet(v){const now=Q.ventPhase(v,s.age);if(now.state==='calm')return;if(now.state==='warn'){steam(v[0],v[1],.45,.3+.3*now.t);return;}const k=1.35*Math.min(1,now.t*7)*(now.t>.9?1-(now.t-.9)/.2:1);for(const o of [-26,0,26])steam(v[0]+o,v[1]+4,Math.max(.1,k),.5,o);}
    function whirlwind(p){const t=p.attack.t,x=sx(p.x),y=p.y+TOP-34,fade=Math.min(1,t*9,(Q.moves.whirl.duration-t)*7);c.save();c.globalCompositeOperation='lighter';c.lineCap='round';for(let i=0;i<5;i++){const a=time*17+i*1.26,r=60+i*15;c.globalAlpha=fade*(.62-i*.08);c.strokeStyle=i%2?'#ffb552':'#fff0c4';c.lineWidth=6-i*.8;c.beginPath();c.ellipse(x,y-18+i*13,r,r*.3,0,a,a+1.9);c.stroke();}c.restore();}
    function tailArc(n){const m=Q.techniques.tail,u=clamp((n.tech.t-m.wind)/m.active);c.save();c.translate(sx(n.x),n.y+TOP-31);c.scale(n.face,1);c.globalCompositeOperation='lighter';c.globalAlpha=Math.sin(u*Math.PI)*.85;c.lineCap='round';for(const [w,color]of [[9,'#a8d34e'],[3,'#f7ffd4']]){c.strokeStyle=color;c.lineWidth=w;c.beginPath();c.ellipse(17,0,131,24,-.1,-1.05,Math.min(1.16,-1.04+3*u));c.stroke();}c.restore();}
    // Ficha del rival golpeado, con su retrato.
    function portrait(target,kind,size=36){const g=target.getContext('2d');g.imageSmoothingEnabled=false;g.clearRect(0,0,target.width,target.height);const box={lizard:[52,12,48,48],jet:[34,18,42,42],blackWolf:[40,14,46,46],scientist:[34,12,44,44],infected:[30,14,44,44],lote:[30,14,44,44],...theme.portraits}[kind]||[31,14,43,43];const sheet=art[kind]||art.armed;if(art[kind])g.drawImage(sheet,...box,0,0,target.width,target.height);else g.drawImage(art.armed,31,Q.armedRows[kind]*98+10,46,46,0,0,target.width,target.height);}
    return{update,draw,portrait,sprite:cell,pose,text,smoke,add,say,light:(x,y,r,tone,life)=>lights.push({x,y,r,tone,life,age:0}),halo:(c2,tone,x,y,r,a=1)=>{c2.save();c2.globalCompositeOperation='lighter';c2.globalAlpha=a;c2.drawImage(halos[tone],x-r,y-r,r*2,r*2);c2.restore();},reset(){particles=[];flashes=[];trail=[];words=[];lights=[];},get time(){return time;}};
  }
  return{paths,create,labels,ranks,rankOf,gait,storm,TOP,CURB,sections,landmarks,front};
  }
  const api=build(root.ArcadeQuimera||(typeof module!=='undefined'&&module.exports?require('./quimera'):null));api.build=build;
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ArcadeQuimeraRenderer=api;
})(typeof window!=='undefined'?window:globalThis);
