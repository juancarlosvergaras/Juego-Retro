(function(root){
  'use strict';
  // Dibujo del nivel secreto de «La obra» (nido.js): puerta, pasillo, guarida, arañas y la Viuda.
  const Nest=typeof module!=='undefined'&&module.exports?require('./nido.js'):root.ArcadeNest;
  const FILES={rock:'assets/sprites/guarida-roca-8.webp',sack:'assets/sprites/saco-municion-8.webp',door:'assets/sprites/guarida-puerta-8.webp',tunnel:'assets/worlds/guarida-tunel.webp',cave:'assets/worlds/guarida-cueva.webp',den:'assets/worlds/guarida-reina.webp',
    arana:'assets/sprites/arana-obra-16.webp',tejedora:'assets/sprites/arana-tejedora-16.webp',colgada:'assets/sprites/arana-colgada-20.webp',reina:'assets/sprites/arana-reina-44.webp',
    grate:'assets/sprites/guarida-rejilla-7.webp',veil:'assets/sprites/guarida-velo-6.webp',silk:'assets/sprites/viuda-seda-8.webp',venom:'assets/sprites/viuda-veneno-8.webp',pools:'assets/sprites/viuda-charco-8.webp',crest:'assets/sprites/viuda-onda-8.webp',burst:'assets/sprites/viuda-golpe-6.webp',prize:'assets/sprites/lanzador-telarana-8.webp',leg:'assets/sprites/guarida-pata.webp',cocoon:'assets/sprites/guarida-capullo-3.webp',
    eggs:'assets/sprites/guarida-nidada-6.webp',ball:'assets/sprites/guarida-bola.webp',shelf:'assets/sprites/guarida-repisa-2.webp',worker:'assets/sprites/trabajadores-descanso-huida-v3.png'};
  // Láminas del escenario (build-guarida.py): esquina de cada una en el mundo.
  const TILES=[['tunnel',0,250],['cave',2640,800],['den',4300,850]];
  // Obreros: fila de brazos en alto, de dar las gracias y de carrera, con el pie de cada figura.
  const PEOPLE={fall:[[370,636,231,309]],thanks:[[393,329,196,293],[688,330,199,293]],run:[[37,946,246,281],[340,945,244,282],[656,946,215,281],[965,946,247,281]]};
  const art={},LAMPS=[[200,44],[470,44],[780,46],[1160,48],[1450,46],[1850,48],[2180,46],[2520,48],[3260,60],[3580,60],[3950,52],[4250,40],[4500,60],[4780,60]],SMALL={arana:[52,36,27],tejedora:[76,52,43],colgada:[78,86,58]},BIG=[420,280,264];
  const ok=img=>img?.complete&&img.naturalWidth>0;
  function fetchArt(names){return Promise.all(names.map(n=>new Promise(done=>{if(ok(art[n]))return done(true);const img=art[n]||new root.Image();art[n]=img;const end=()=>done(ok(img));img.addEventListener('load',end,{once:true});img.addEventListener('error',end,{once:true});if(!img.src)img.src=FILES[n];})));}
  const loadDoor=()=>fetchArt(['door']);
  let pending=null;
  function load(){if(!pending)pending=fetchArt(Object.keys(FILES)).then(list=>{if(!list.every(Boolean)){pending=null;for(const n in art)if(!ok(art[n]))delete art[n];}return list.every(Boolean);});return pending;}
  const ready=()=>Object.keys(FILES).every(n=>ok(art[n]));

  // ── Puerta de la planta baja ──
  function star(c,x,y,r,on){
    c.beginPath();for(let i=0;i<10;i++){const a=-Math.PI/2+i*Math.PI/5,q=i%2?r*.44:r;c.lineTo(x+Math.cos(a)*q,y+Math.sin(a)*q);}c.closePath();
    c.fillStyle=on?'#ffe77b':'#2b2a35';c.strokeStyle=on?'#895126':'#6c6875';c.lineWidth=1.4;c.fill();c.stroke();
  }
  /** `lift` va de 0 (persiana echada) a 1 (abierta); encima, cuántas estrellas se llevan. */
  function door(c,ground,stars,lift){
    const x=Nest.DOOR.x;if(!ok(art.door))return;
    const f=Math.max(0,Math.min(7,Math.round(lift*7)));c.drawImage(art.door,f*168,0,168,122,x-60,Math.round(ground)-116,168,122);
    const y=Math.round(ground)-97;c.fillStyle='#17151d';c.fillRect(x-37,y-10,74,19);c.fillStyle='#4b4653';c.fillRect(x-37,y-10,74,1);c.fillRect(x-37,y+8,74,1);
    c.fillStyle=stars>=Nest.STARS?'#ffe77b':'#e8e2d6';c.font='bold 11px monospace';c.textAlign='left';c.textBaseline='middle';c.fillText(stars+'/'+Nest.STARS,x-33,y);
    for(let i=0;i<Nest.STARS;i++)star(c,x+2+i*13,y-.5,6,i<stars);c.textAlign='start';c.textBaseline='alphabetic';
  }

  // ── Interior ──
  function back(c,s,cam,w,h){
    const x=Math.round(cam.x),y=Math.round(cam.y),seen=(a,b=60)=>a>x-b&&a<x+w+b;c.fillStyle='#08070c';c.fillRect(x,y,w,h);
    for(const [name,tx,ty] of TILES){const img=art[name],a=Math.max(x,tx),b=Math.min(x+w,tx+img.width),t=Math.max(y,ty),d=Math.min(y+h,ty+img.height);if(b>a&&d>t)c.drawImage(img,a-tx,t-ty,b-a,d-t,a,t,b-a,d-t);}
    // La escalera del pozo llega hasta el suelo: se sube desde abajo.
    if(seen(2680)&&y<2060&&y+h>1950)c.drawImage(art.cave,24,1056,34,94,2664,1956,34,94);
    // La chimenea queda tapada por la losa hasta que se viene abajo.
    const shut=s.hatch?1-Math.min(1,s.hatch.age/.5):1,S=Nest.SHAFT;
    // Mientras está cerrada se ve la misma roca y la misma viga que a su lado.
    if(shut>0&&x+w>S.x0-20){c.save();c.globalAlpha*=shut;c.beginPath();c.rect(S.x0-16,850,S.x1-S.x0+32,Nest.HIGH+17-850);c.clip();c.drawImage(art.den,330,0,362,Nest.HIGH+17-850,S.x0-16,850+(1-shut)*60,362,Nest.HIGH+17-850);c.restore();}
    if(seen(2900,400)&&y<2060)beam(c,s,2900,964,2050,70,150);if(s.hatch&&seen(5125,400))beam(c,s,5125,1000,Nest.FLOOR,60,130);
    for(const [lx,cord] of LAMPS)if(seen(lx)){const top=Nest.ceilAt(lx)+8,a=Math.sin(s.time*.9+lx)*.035;c.save();c.translate(lx,top);c.rotate(a);c.fillStyle='#15131c';c.fillRect(-1,0,2,cord-16);c.fillStyle='#14121a';c.fillRect(-11,cord-13,22,8);c.fillStyle='#4c5a4c';c.fillRect(-10,cord-12,20,5);c.fillStyle='#7f9178';c.fillRect(-10,cord-12,20,1);c.fillStyle='#39443a';c.fillRect(-6,cord-16,12,5);c.fillStyle=flicker(s,lx)>.5?'#fff0bd':'#8c6a48';c.fillRect(-6,cord-6,12,3);c.restore();}
    for(const v of s.vents)if(seen(v.x)){
      if(v.grate){const f=v.state==='shut'?0:v.state==='rattle'?[1,2,1,3,2,3][Math.min(5,Math.floor(v.age*8))]:v.age<.16?4:5,j=v.state==='rattle'?Math.round(Math.sin(v.age*70)*1.4):0;c.drawImage(art.grate,f*104,0,104,64,v.x-52+j,v.y-20,104,64);}
      if(v.state==='rattle')for(let i=0;i<9;i++){const t=(v.age*1.7+i*.31)%1;c.fillStyle=i%2?'#b6a08a':'#7d6a5e';c.fillRect(Math.round(v.x-32+(i*29)%64),Math.round(v.y+6+t*t*90),2,2+i%2);}
    }
    // La salida: el mismo vano por el que se entró, con la luz de la calle.
    if(x<60){const F=Nest.ENTRY,top=Nest.ceilAt(0);c.fillStyle='#0c0b12';c.fillRect(0,top,44,200);const g=c.createLinearGradient(0,0,44,0);g.addColorStop(0,'#8fa6c2');g.addColorStop(1,'#3a4458');c.fillStyle=g;c.fillRect(0,F-92,34,92);c.fillStyle='#5c5764';c.fillRect(34,F-98,8,98);c.fillRect(0,F-98,42,7);}
    for(const [lx,ly,lw,silk] of Nest.RUNGS)if(!silk&&seen(lx+80,160))c.drawImage(art.shelf,0,0,200,44,lx-6*lw/188,ly-12,200*lw/188,44);
    {const [bx,by,bw]=Nest.BRINK;if(seen(bx+40,120)&&y<by+60&&y+h>by-60)c.drawImage(art.shelf,232,0,bw+6,44,bx-4,by-12,bw+6,44);}
    if(s.hatch)for(const [i,[bx,by,bw]] of Nest.BEAMS.entries()){const u=Math.min(1,Math.max(0,s.hatch.age*2.2-i*.12));if(u<=0)continue;c.save();c.globalAlpha*=u;for(let k=0;k<bw;k+=136){const part=Math.min(136,bw-k);c.drawImage(art.shelf,232,0,part,44,bx+k,by-12-(1-u)*26,part,44);}c.restore();}
    if(seen(2900,340)){for(const q of s.all)if(q.silk&&!(q.torn>0))net(c,s,q);mattress(c,s);}
    for(const o of s.cocoons)if(seen(o.x,120))cocoon(c,s,o);
    for(const o of s.eggs)if(seen(o.x)){const f=o.state==='open'?5:o.state==='shake'?1+Math.floor(o.age*9)%4:Math.floor((Math.sin(s.time*2.2+o.x)+1)*1.4),j=o.state==='shake'?Math.sin(o.age*58)*1.7:0;c.save();c.translate(Math.round(o.x+j),o.y+5);c.rotate(tilt(o.x));c.drawImage(art.eggs,f*76,0,76,56,-38,-48,76,56);if(o.hurt>0){c.globalCompositeOperation='lighter';c.globalAlpha=o.hurt*3;c.drawImage(art.eggs,f*76,0,76,56,-38,-48,76,56);}c.restore();}
    drips(c,s,x,w);for(const o of s.pools)pool(c,o);
  }
  // Saco grande de munición (build-saco.py): respira apenas y un destello le cruza la canana cada pocos segundos.
  function bag(c,item,p){
    if(!ok(art.sack))return;const t=(p?.anim||0)%2.6,f=t<.72?Math.floor(t/.09):0;c.save();c.fillStyle='rgba(8,6,12,.5)';c.beginPath();c.ellipse(item.x,item.y+1,42,4,0,0,7);c.fill();c.drawImage(art.sack,f*92,0,92,72,Math.round(item.x)-46,Math.round(item.y)-65,92,72);c.restore();
  }
  const tilt=x=>x>Nest.LEFT?0:Math.atan((Nest.floorAt(x+7)-Nest.floorAt(x-7))/14);
  // Claridad que cae de la calle por una reja, con el polvo en suspensión.
  function beam(c,s,x,top,bottom,a,b){
    const g=c.createLinearGradient(0,top,0,bottom);g.addColorStop(0,'rgba(178,206,246,.16)');g.addColorStop(.6,'rgba(150,182,236,.07)');g.addColorStop(1,'rgba(150,182,236,.03)');c.fillStyle=g;
    for(const k of [1,.84,.66,.46]){c.beginPath();c.moveTo(x-a*k,top);c.lineTo(x+a*k,top);c.lineTo(x+b*k,bottom);c.lineTo(x-b*k,bottom);c.fill();}
    for(let i=0;i<34;i++){const t=(s.time*(.012+i%5*.004)+i*.137)%1,y=top+t*(bottom-top),px=x+Math.sin(i*7.3+s.time*.35)*(a+(b-a)*t)*.9;c.fillStyle='rgba(226,238,255,'+(.2+.3*Math.abs(Math.sin(s.time+i))).toFixed(2)+')';c.fillRect(Math.round(px),Math.round(y),i%4?1:2,1);}
  }
  // Red de seda: hebras de pared a pared que se comban con el peso y tiemblan antes de ceder.
  function net(c,s,q){
    const hold=q.hold||0,shake=!q.cover&&hold>.9?Math.sin(s.time*60)*1.2:0,sag=(q.cover?13:5)+hold*(q.cover?5:7),x0=q.x-(q.cover?0:6),x1=q.x+q.w+(q.cover?0:10),at=u=>q.y+shake+sag*4*u*(1-u),X=u=>x0+(x1-x0)*u;
    for(const [tone,wide] of [['rgba(16,14,26,.75)',3],['#e4e8f3',1]]){
      c.strokeStyle=tone;c.lineWidth=wide;c.beginPath();
      for(let r=0;r<(q.cover?6:4);r++){c.moveTo(X(0),q.y+r*(q.cover?5:4)-(r===0?0:3));c.quadraticCurveTo(X(.5),q.y+shake+sag*2+r*(q.cover?7:4),X(1),q.y+r*(q.cover?5:4)-(r===0?0:3));}
      const n=Math.round(q.w/15);for(let i=1;i<n;i++){const u=i/n;c.moveTo(X(u),at(u)-1);c.lineTo(X(u+(i%2?.018:-.018)),at(u)+(q.cover?26:13)+(i*37%5));}
      if(!q.cover){c.moveTo(X(0),q.y);c.lineTo(x0,q.y-34);c.moveTo(X(.12),at(.12));c.lineTo(x0,q.y-20);}
      c.stroke();
    }
  }
  function mattress(c){
    const {x0,x1,bottom}=Nest.WELL;
    for(const [tone,wide] of [['rgba(16,14,26,.6)',3],['rgba(226,231,243,.85)',1]]){c.strokeStyle=tone;c.lineWidth=wide;c.beginPath();
      for(let r=0;r<5;r++)for(let x=x0+6;x<x1-10;x+=74){const o=(r*31)%74,a=Math.min(x1-8,x+o);c.moveTo(a-30<x0?x0+4:a-30,bottom+1);c.quadraticCurveTo(a+8,bottom-16+r*3-(x*7%5),Math.min(x1-4,a+46),bottom+1);}c.stroke();}
  }
  function cocoon(c,s,o){
    const kick=o.state==='shut'?o.kick||0:0,a=Math.sin(s.time*1.1+o.x)*.03+Math.sin(o.age*26)*o.sway*.13+Math.sin(s.time*17+o.id)*kick*.085,open=o.state==='open',puff=1+Math.sin(s.time*23+o.id*2)*kick*.09;
    c.save();c.translate(o.x,o.top);c.rotate(a);const y=o.y-o.top;thread(c,0,0,y-(open?24:57));thread(c,-4,0,y-(open?20:50));
    // El bulto se hincha de un lado y de otro con cada empujón, y suelta hebras.
    c.save();c.translate(Math.sin(s.time*19+o.id)*kick*2.4,y-33);c.scale(puff,2-puff);c.drawImage(art.cocoon,open?92:(o.id%2)*46,0,46,74,-23,-37,46,74);c.restore();
    if(kick>.35)for(let i=0;i<5;i++){const t=(s.time*2.1+i*.23+o.id*.4)%1;c.globalAlpha=(1-t)*kick;c.fillStyle='#e9edf6';c.fillRect(Math.round((i%2?1:-1)*(14+t*13)),Math.round(y-52+i*9+t*t*26),1,3);}c.globalAlpha=1;
    if(o.sway>.6){c.globalCompositeOperation='lighter';c.globalAlpha=(o.sway-.6)*1.6;c.drawImage(art.cocoon,(o.id%2)*46,0,46,74,-23,Math.round(y-70),46,74);}c.restore();
  }
  // Gotas de las estalactitas: caen, salpican y vuelta a empezar.
  function drips(c,s,x,w){for(let i=0;i<30;i++){const px=2700+i*54+(i*37)%23;if(px<x-10||px>x+w+10||px>4280)continue;const top=px<3160?1000:Nest.ceilAt(px)+24,floor=Nest.floorAt(px),t=(s.time*.42+i*.379)%1.6,y=top+(floor-top)*t*t;if(t<1){c.fillStyle='#a9c8e8';c.fillRect(px,Math.round(y),1,3);}else if(t<1.16){c.fillStyle='rgba(188,214,240,'+((1.16-t)*5).toFixed(2)+')';const r=(t-1)*46;c.fillRect(Math.round(px-r),floor-2-Math.round(r*.5),2,1);c.fillRect(Math.round(px+r),floor-2-Math.round(r*.5),2,1);}}}
  // Figuras grandes: se reducen una vez, con suavizado, para que no se vean dentadas.
  const small={};
  function person(name,i){
    const key=name+i;if(small[key])return small[key];const [sx,sy,sw,sh]=PEOPLE[name][i],k=51/(name==='run'?282:293);let w=sw,h=sh,o=root.document.createElement('canvas');o.width=sw;o.height=sh;o.getContext('2d').drawImage(art.worker,sx,sy,sw,sh,0,0,sw,sh);
    while(w>1){const nw=Math.max(sw*k,w/2),nh=Math.max(sh*k,h/2),n=root.document.createElement('canvas');n.width=Math.round(nw);n.height=Math.round(nh);const q=n.getContext('2d');q.imageSmoothingEnabled=true;q.drawImage(o,0,0,n.width,n.height);o=n;w=nw;h=nh;if(nw<=sw*k+.01)break;}
    return small[key]=o;
  }
  function workers(c,s){for(const o of s.workers){const name=o.state,i=name==='run'?Math.floor(o.stride/17)%4:name==='thanks'?Math.floor(o.age*5)%2:0,img=person(name,i);c.save();c.globalAlpha*=Math.max(0,Math.min(1,o.alpha));c.translate(Math.round(o.x),Math.round(o.y));c.scale(o.facing<0?-1:1,1);c.drawImage(img,-Math.round(img.width/2),-img.height);c.restore();}}
  function silkBall(c,s){
    const b=s.ball;if(b.state==='done')return;const hung=b.state==='hung'||b.state==='crack',j=b.state==='crack'?Math.sin(b.age*70)*2.2:0;
    if(hung)for(const [dx,top] of [[-30,-26],[-9,0],[12,6],[33,-18]])if(b.state==='hung'||(dx*7+b.age*900)%5<3)thread(c,b.x+dx+j,Nest.ceilAt(b.x),b.y-b.r+8+Math.abs(dx)*.3);
    if(!hung&&b.state==='roll')strip(c,b.x,b.y+b.r-2,40,.7);
    c.save();c.translate(Math.round(b.x+j),Math.round(b.y));c.rotate(b.turn);c.drawImage(art.ball,-52,-52);c.restore();
  }
  // La camada: decenas trepando por el fondo y por las dos paredes, cada una a su paso.
  function swarm(c,s,top,h){
    const y=s.swarm?.y;if(y===undefined||y>top+h+60)return;const S=Nest.SHAFT,wide=y>Nest.HIGH-20;
    const g=c.createLinearGradient(0,y-10,0,y+150);g.addColorStop(0,'rgba(8,4,10,0)');g.addColorStop(1,'rgba(8,4,10,.82)');c.fillStyle=g;c.fillRect(wide?Nest.LEFT:S.x0,y-10,wide?1026:S.x1-S.x0,Nest.FLOOR-y+10);
    for(let i=0;i<(wide?130:74);i++){
      const lag=(i*47%97)/97,rise=((s.swarm.age*(.35+i%5*.07)+i*.31)%1),py=y+lag*lag*230-rise*16;if(py>Nest.FLOOR-4||py>top+h+40||py<top-40)continue;
      const inShaft=py<Nest.HIGH,a=inShaft?S.x0+14:Nest.LEFT+20,b=inShaft?S.x1-14:Nest.RIGHT-20,edge=i%6,x=edge===0?a:edge===1?b:a+((i*137.5)%(b-a)),turn=edge===0?-Math.PI/2:edge===1?-Math.PI/2:-Math.PI/2+Math.sin(i+s.time*2)*.35,f=Math.floor(s.time*13+i*3)%8;
      c.save();c.translate(Math.round(x),Math.round(py));c.rotate(turn);const k=edge<2?1.3:1+.09*(i%4);c.scale(k,edge===0?k:-k);if(edge>1)c.globalAlpha*=.92;c.drawImage(art.arana,f*52,0,52,36,-26,-21,52,36);c.restore();
    }
  }
  function rocks(c,s){for(const o of s.falls||[]){
    const W=Nest.ROCK_WARN,u=Math.min(1,o.age/W),wait=o.age<W;
    // Sombra en la viga: se oscurece y se cierra según se acerca el golpe. Es el sitio exacto.
    const near=wait?u*.7:.7+.3*Math.min(1,Math.max(0,1-(o.land-o.y)/190));c.fillStyle='rgba(6,4,10,'+(.25+.5*near).toFixed(2)+')';c.beginPath();c.ellipse(Math.round(o.x),o.land-1,30-10*near,5-1.5*near,0,0,7);c.fill();
    // Polvo y chinas que caen por la vertical, rebotan en la viga y se abren.
    for(let i=0;i<(wait?22:10);i++){const t=(s.time*1.5+i*.137)%1,y=o.y+8+t*t*(o.land-o.y-8),x=o.x-11+(i*13)%22+Math.sin(i*4+t*5)*2;if(i/22>u*1.3)continue;c.fillStyle=i%3?'rgba(206,184,154,'+(.85-.4*t).toFixed(2)+')':'#8a7462';c.fillRect(Math.round(x),Math.round(y),3+i%2,3+i%3);}
    // Velo de tierra que baja por toda la caída.
    if(wait&&u>.15){const g=c.createLinearGradient(0,o.y,0,o.land);g.addColorStop(0,'rgba(214,190,158,'+(.42*u).toFixed(2)+')');g.addColorStop(1,'rgba(214,190,158,'+(.14*u).toFixed(2)+')');c.fillStyle=g;c.beginPath();c.moveTo(o.x-9,o.y+10);c.lineTo(o.x+9,o.y+10);c.lineTo(o.x+17,o.land);c.lineTo(o.x-17,o.land);c.fill();}
    for(let i=0;i<7&&wait;i++){const t=(s.time*1.9+i*.21)%1;c.fillStyle='rgba(206,186,160,'+(.5*(1-t)*u).toFixed(2)+')';c.fillRect(Math.round(o.x+(i%2?1:-1)*(6+t*22)),Math.round(o.land-3-t*9),4,2);}
    // La roca: primero asoma del muro y se mueve en su hueco; luego gira al caer.
    const shake=wait?Math.sin(o.age*52)*(1+2.2*u):0,f=wait?Math.floor(o.turn)%8:Math.floor(o.turn/(Math.PI/4))%8;
    if(wait){c.fillStyle='rgba(6,4,10,.62)';c.beginPath();c.ellipse(Math.round(o.x),Math.round(o.y)+2,23,19,0,0,7);c.fill();}
    if(ok(art.rock))c.drawImage(art.rock,f*48,0,48,48,Math.round(o.x+shake)-24,Math.round(o.y+(wait?u*4:0))-24,48,48);
  }}
  const flicker=(s,x)=>{const t=s.time*1.7+x*.013,n=Math.sin(t*3.1)+Math.sin(t*7.7)*.6;return n>1.25?.25:.85+.1*Math.sin(t*11);};
  function pool(c,o){
    const a=Math.min(1,o.age*6,(o.life-o.age)*2),x=0,y=0;c.save();c.globalAlpha*=Math.max(0,a);c.translate(Math.round(o.x),o.y);if(Math.abs(o.y-Nest.floorAt(o.x))<4)c.rotate(tilt(o.x));
    // El charco se despliega al caer y luego tiembla o burbujea sin parar.
    const web=o.kind==='web',f=web?Math.min(7,Math.floor(o.age*14))<5?Math.min(4,Math.floor(o.age*14)):5+Math.floor(o.age*5)%3:Math.floor(o.age*9)%8,k=o.w/70;
    c.scale(k,k);c.drawImage(art.pools,f*84,web?0:34,84,34,-42,web?-28:-23,84,34);
    c.restore();
  }
  function thread(c,x,top,bottom){if(bottom<=top)return;c.fillStyle='rgba(18,18,30,.75)';c.fillRect(Math.round(x)-1,top,3,bottom-top);c.fillStyle='#dfe4f0';c.fillRect(Math.round(x),top,1,bottom-top);}
  function cell(c,img,f,cols,[w,h,foot],x,y,facing,{hit=0,alpha=1,lean=0,squash=1}={}){
    c.save();c.translate(Math.round(x),Math.round(y));if(lean)c.rotate(lean);c.scale(facing<0?-1:1,squash);c.globalAlpha*=alpha;
    const draw=()=>c.drawImage(img,f%cols*w,Math.floor(f/cols)*h,w,h,-w/2,-foot,w,h);draw();
    if(hit>0){c.globalCompositeOperation='lighter';c.globalAlpha*=Math.min(.75,hit*4.5);draw();}
    c.restore();
  }
  function smallFrame(n){
    if(n.kind==='colgada'){
      if(n.hp<=0)return 17+Math.min(2,Math.floor((n.deadAge||0)/.14));
      switch(n.state){case 'hang':return Math.floor(n.age*6)%8;case 'aim':return 8+Math.min(3,Math.floor(n.age/.7*4));case 'spit':return 12+Math.min(2,Math.floor(n.age/.1));case 'lurk':return 15;default:return 15+Math.floor(n.age*12)%2;}
    }
    if(n.hp<=0)return 13+Math.min(2,Math.floor((n.deadAge||0)/.12));
    if(n.state==='emerge')return n.age<.42?Math.floor(n.age*26)%8:11;if(n.state==='thread')return 11;if(n.state==='jump'||n.state==='thrown')return n.vy<-60?10:n.vy<140?11:12;
    if(n.state==='crouch'||n.state==='aim')return n.age<.16?8:9;return Math.floor(n.stride/(n.kind==='arana'?5:7))%8;
  }
  const FAST={arrive:15,webTell:12,web:13,venomTell:12,venom:13,webRest:11,venomRest:11,leapTell:14,climb:15,fall:16,hang:14,stabRest:11};
  function queenFrame(q){
    const base=q.stage===2&&q.state!=='break'||q.state==='break'&&q.age>.5?22:0,a=q.age;let f=FAST[q.state];
    if(f===undefined)switch(q.state){
      case 'stabTell':f=a<.16?8:9;break;case 'stab':f=a<.05?9:a<.2?10:11;break;
      case 'leap':f=a<.5?15:16;break;case 'landed':case 'crash':f=a<.3?17:14;break;
      case 'roar':case 'break':case 'chargeTell':f=18+Math.floor(a*9)%2;break;case 'spawn':f=a<.5?12:13;break;
      case 'stun':f=20;break;case 'dead':f=a<.55?20:21;break;
      default:f=Math.floor(q.stride/(q.state==='charge'?34:24))%8;
    }
    return base+f;
  }
  function strip(c,x,y,w,a){c.fillStyle='rgba(8,5,12,'+(.62*a).toFixed(2)+')';c.beginPath();c.ellipse(x,y+3,w,7,0,0,7);c.fill();}
  function actors(c,s,e){
    const q=s.queen;
    // Sombra de quien va a caer: discreta, en el suelo, y crece según se acerca.
    if(q.state==='above'||q.state==='fall'){const u=q.state==='fall'?1:Math.min(1,q.age/1.2);strip(c,q.targetX,Nest.FLOOR,46+58*u,.45+.5*u);for(let i=0;i<7;i++){const t=(s.time*1.5+i*.37)%1;c.fillStyle=i%2?'#a89c90':'#6d645f';c.fillRect(Math.round(q.targetX+((i*53)%150)-75),Math.round(Nest.HIGH+t*t*(Nest.FLOOR-Nest.HIGH)),2,2+i%2);}}
    if(q.state==='leap')strip(c,q.targetX,Nest.FLOOR,40+60*Math.min(1,q.age/.8),.75);
    workers(c,s);silkBall(c,s);
    for(const n of e.enemies)if(Nest.KINDS[n.kind]&&(n.hp>0||n.death>0)){
      // Al salir del techo solo se ve lo que ya asoma por debajo.
      const up=n.kind==='colgada'&&n.hp>0,out=up||n.state==='thread'||n.state==='emerge';if(out){c.save();c.beginPath();c.rect(n.x-120,n.top-(up?2:0),240,700);c.clip();}
      if(n.hp>0&&out&&n.state!=='emerge')thread(c,up?n.x+(n.home-n.x)*.2:n.x,n.top,n.y-(up?48:n.h*.6));
      const size=n.kind==='colgada'&&n.hp<=0?[78,86,77]:SMALL[n.kind],walks=n.grounded&&n.x<Nest.LEFT;
      cell(c,art[n.kind],smallFrame(n),n.kind==='colgada'?10:8,size,n.x,n.y,n.facing,{hit:n.hit,alpha:n.hp>0?1:Math.min(1,(1.5-n.deadAge)*2),lean:n.state==='emerge'?Math.PI*(1-Math.max(0,n.age-.42)/.18)*(n.facing||1):n.state==='jump'?Math.max(-.4,Math.min(.4,n.vy/900))*n.facing:walks&&Math.abs(n.y-Nest.floorAt(n.x))<8?tilt(n.x):0});if(out)c.restore();
    }
    if(q.gone){}
    else if(q.state==='above'){thread(c,q.x,Nest.HIGH,Nest.HIGH+20+10*Math.sin(s.time*5));}
    else{
      c.save();c.beginPath();c.rect(Nest.LEFT-60,Nest.HIGH,1200,700);c.clip();
      if(['hang','arrive','climb'].includes(q.state))thread(c,q.x-q.facing*30,Nest.HIGH,q.y-130);
      const breathe=1+Math.sin(s.time*3)*.012,shake=['chargeTell','roar','break'].includes(q.state)?Math.sin(q.age*62)*1.6:0,fall=q.state==='landed'||q.state==='crash'?Math.max(0,1-q.age*7):0;
      cell(c,art.reina,queenFrame(q),11,BIG,q.x+shake,q.y,q.facing,{hit:q.hit,lean:q.state==='hang'?Math.sin(s.time*.9)*.03:q.state==='stun'?Math.sin(q.age*9)*.025:q.state==='charge'?q.facing*.05:0,squash:breathe*(1-.16*fall)});
      c.restore();
    }
    for(const o of s.parts)piece(c,o);rocks(c,s);
    for(const w of s.waves)ridge(c,w);
    for(const g of s.globs)glob(c,g);
    if(s.prize&&(!s.prize.taken||s.prize.age<.5)){const f=Math.floor(s.prize.age*9)%8,y=s.prize.y+Math.sin(s.prize.age*2.6)*3,u=s.prize.taken?s.prize.age/.5:0;c.save();c.globalAlpha=1-u;c.drawImage(art.prize,f*48,0,48,48,Math.round(s.prize.x-24),Math.round(y-24-u*26),48,48);c.restore();}
  }
  function piece(c,o){
    // Aguijonazo: esquirlas y polvo donde se clavan las patas.
    if(o.kind==='burst'){const f=Math.floor((.5-o.life)/.5*6);if(f>=0&&f<6)c.drawImage(art.burst,f*120,0,120,84,Math.round(o.x-60),Math.round(o.y-72),120,84);return;}
    if(o.kind==='dust'){const r=3+(1.4-Math.min(1.4,o.life))*9;c.fillStyle='rgba(178,154,132,'+Math.min(.4,o.life*.4).toFixed(2)+')';c.beginPath();c.arc(o.x,o.y-r*.5,r,0,7);c.fill();return;}
    if(o.kind==='silk'){c.save();c.globalAlpha*=Math.min(1,o.life*2);c.translate(Math.round(o.x),Math.round(o.y));c.rotate(o.rest?0:o.turn);for(const [tone,wide] of [['rgba(16,14,26,.7)',3],['#e8ecf6',1]]){c.strokeStyle=tone;c.lineWidth=wide;c.beginPath();c.moveTo(-8,0);c.quadraticCurveTo(-2,-5,1,0);c.quadraticCurveTo(4,4,9,-1);c.stroke();}c.restore();return;}
    c.save();c.globalAlpha*=Math.min(1,o.life);c.translate(Math.round(o.x),Math.round(o.y)-3);c.rotate(o.rest?o.kind==='leg'?0:Math.round(o.turn/Math.PI)*Math.PI:o.turn);
    if(o.kind==='grate'){c.drawImage(art.grate,6*104,0,104,64,-52,-20,104,64);}
    else if(o.kind==='leg'){if(o.vx<0)c.scale(-1,1);c.drawImage(art.leg,-59,-38);}
    else{c.fillStyle='#15131c';c.fillRect(-10,-6,20,11);c.fillStyle='#6d6168';c.fillRect(-9,-5,18,9);c.fillStyle='#8d7f82';c.fillRect(-9,-5,18,2);}
    c.restore();
  }
  function ridge(c,w){
    // El suelo revienta a su paso: cada losa sube, se quiebra y cae, y detrás quedan las que ya bajan.
    const a=Math.min(1,w.left/90);c.save();c.globalAlpha*=a;
    for(let i=2;i>=0;i--){const f=Math.min(7,Math.max(0,3+Math.sin(w.age*20)*.5-0+i*2)),x=Math.round(w.x-w.dir*i*30);c.save();c.translate(x,Nest.FLOOR+5);c.scale(w.dir*(1-i*.12),1-i*.12);c.drawImage(art.crest,Math.floor(f)*84,0,84,64,-42,-59,84,64);c.restore();}
    c.restore();
  }
  // Madeja o veneno: gira y se deforma, y deja una estela que se deshace.
  function glob(c,g){
    const web=g.kind==='web',img=web?art.silk:art.venom,d=Math.hypot(g.vx,g.vy)||1,f=Math.floor(g.age*(web?18:14))%8,k=g.r/8.5;
    for(let i=3;i>0;i--){c.save();c.globalAlpha*=.34/i;c.translate(Math.round(g.x-g.vx/d*i*9),Math.round(g.y-g.vy/d*i*9));c.scale(k*(1-i*.17),k*(1-i*.17));c.drawImage(img,((f-i+8)%8)*40,0,40,40,-20,-20,40,40);c.restore();}
    if(!web)for(let i=0;i<4;i++){const t=(g.age*3+i*.25)%1;c.fillStyle='rgba(150,226,74,'+(1-t).toFixed(2)+')';c.fillRect(Math.round(g.x-g.vx/d*t*22+i%2*3),Math.round(g.y-g.vy/d*t*22+t*t*12),2,2);}
    c.save();c.translate(Math.round(g.x),Math.round(g.y));c.scale(k,k);c.drawImage(img,f*40,0,40,40,-20,-20,40,40);c.restore();
  }
  // Por delante del cazador: la tela que cierra la sala y la seda en las piernas.
  function front(c,s,p,top=0,h=9999){
    swarm(c,s,top,h);
    if(s.veil>0){const f=Math.max(0,Math.min(5,Math.floor(s.veil*6)));c.save();if(!s.sealed)c.globalAlpha=Math.min(1,s.veil*1.6);c.drawImage(art.veil,f*90,0,90,212,Nest.LEFT-68,Nest.CEIL-6,90,212);c.restore();}
    if(s.stuck>0){c.save();for(const [tone,width] of [['rgba(18,18,30,.7)',3],['#eef1fa',1]]){c.strokeStyle=tone;c.lineWidth=width;c.beginPath();for(let i=0;i<4;i++){const y=p.y-3-i*6;c.moveTo(p.x-11+i,y);c.quadraticCurveTo(p.x,y-5+(i%2)*8,p.x+11-i,y-2);}c.stroke();}c.restore();}
  }
  // Oscuridad con huecos de luz: lámparas, el propio cazador, los fogonazos y los ojos de la Viuda.
  let mask=null;
  function light(c,s,e,p,cam,w,h){
    if(!mask)mask=root.document.createElement('canvas');if(mask.width!==w||mask.height!==h){mask.width=w;mask.height=h;}
    const m=mask.getContext('2d'),q=s.queen,den=s.sealed?1:0,x0=Math.round(cam.x),y0=Math.round(cam.y);
    m.globalCompositeOperation='source-over';m.clearRect(0,0,w,h);m.fillStyle='rgba(7,5,14,'+(.4-.04*den).toFixed(3)+')';m.fillRect(0,0,w,h);m.globalCompositeOperation='destination-out';
    const hole=(x,y,r,a)=>{x-=x0;y-=y0;if(x<-r||x>w+r||y<-r||y>h+r)return;const g=m.createRadialGradient(x,y,2,x,y,r);g.addColorStop(0,'rgba(0,0,0,'+a+')');g.addColorStop(.45,'rgba(0,0,0,'+(a*.62).toFixed(3)+')');g.addColorStop(1,'rgba(0,0,0,0)');m.fillStyle=g;m.fillRect(x-r,y-r,r*2,r*2);};
    for(const [x,cord] of LAMPS)hole(x,Nest.ceilAt(x)+cord+50,210,.95*flicker(s,x));
    for(let y=1000;y<2060;y+=120)hole(2900,y,190,.6);if(s.hatch)for(let y=1040;y<2200;y+=130)hole(5125,y,230,.8);
    for(const o of s.eggs)if(o.state!=='open')hole(o.x,o.y-20,90,.8);for(const o of s.cocoons)if(o.state==='shut')hole(o.x,o.y-34,80,.7);
    if(s.ball.state!=='done')hole(s.ball.x,s.ball.y,110,.8);
    hole(p.x+(p.facing||1)*34,p.y-28,175,.92);hole(p.x+(p.facing||1)*130,p.y-30,130,.5);hole(20,Nest.ENTRY-50,150,.9);
    if(e.flash>0)hole(p.x+p.facing*40,p.y-28,260,.8);
    for(const b of e.explosions)hole(b.x,b.y,(b.r||80)*2.2,.9);
    for(const g of s.globs)hole(g.x,g.y,46,.7);for(const o of s.pools)if(o.kind==='venom')hole(o.x,o.y-4,60,.6);
    for(const n of e.enemies)if(Nest.KINDS[n.kind]&&n.hp>0)hole(n.x,n.y-n.h*.5,n.w*.75,.5);
    if(q.state==='hang')hole(q.x+q.facing*62,q.y-66,42,.85);else if(!q.gone&&q.state!=='above'&&(q.hp>0||q.state==='dead'))hole(q.x,q.y-86,215,.88);
    if(s.prize&&!s.prize.taken)hole(s.prize.x,s.prize.y,110,.9);
    c.drawImage(mask,0,0);
    // Halo de cada lámpara, que tiembla con ella.
    c.save();c.globalCompositeOperation='lighter';for(const [lx,cord] of LAMPS){const px=lx-x0,py=Nest.ceilAt(lx)+cord+4-y0,r=74;if(px<-r||px>w+r||py<-r||py>h+r)continue;const g=c.createRadialGradient(px,py,1,px,py,r);g.addColorStop(0,'rgba(255,214,140,'+(.42*flicker(s,lx)).toFixed(3)+')');g.addColorStop(1,'rgba(255,180,90,0)');c.fillStyle=g;c.fillRect(px-r,py-r,r*2,r*2);}c.restore();
  }
  const api={bag,FILES,loadDoor,load,ready,door,back,actors,front,light,queenFrame,smallFrame};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ArcadeNestRenderer=api;
})(typeof window!=='undefined'?window:globalThis);
