(function(root){
  'use strict';
  // Las cinemáticas de La Velada. Cada una es una lista de planos cortos: {id, d, draw(c,u,t), start?, say?}.
  // u va de 0 a 1 dentro del plano y t son sus segundos. La primera empieza en pixel art y cae al dibujo animado.
  const node=typeof module!=='undefined'&&module.exports;
  const V=node?require('./velada-dibujo.js'):root.VeladaDibujo,P=node?require('./velada-pueblo.js'):root.VeladaPueblo;
  const {LINE,CAPS,DJS,shape,inside,stroke,oval,limb,glow,letters,clamp,lerp,ease,back,hash,cap,capWalk,dj,zombie}=V;
  const TAU=Math.PI*2,{sin,cos,abs,floor,min,max,round}=Math,W=1280,H=720,PW=640,PH=360;
  const span=(t,a,b)=>clamp((t-a)/(b-a),0,1),FILES={
    crypt:'assets/worlds/mission-02/mausoleum-interior-v1.png',dusk:'assets/worlds/mission-02/cemetery-dusk-v1.png',door:'assets/sprites/puerta-velada.webp',cliff:'assets/sprites/velada-acantilado.webp',shaft:'assets/sprites/velada-sima.webp',
    zombie:'assets/sprites/zombi-cementerio-v1.png',soldier:'assets/sprites/soldado-v2.png',walk:'assets/sprites/soldado-pasos-v3.png',slide:'assets/sprites/soldado-deslizamiento-v1.png',climb:'assets/sprites/soldado-escalada-v2.png',crouch:'assets/sprites/soldado-agachado-pasos-v1.png',melee:'assets/sprites/soldado-cuerpo-a-cuerpo-v2.webp'};

  // ═════════════ Ayudas del dibujo animado ═════════════
  /** Cámara: (x,y) queda en el centro del plano. */
  function cam(c,{x=640,y=360,z=1,rot=0,shake=0},t,fn){c.save();c.translate(W/2+(shake?sin(t*61)*shake:0),H/2+(shake?cos(t*53)*shake:0));c.rotate(rot);c.scale(z,z);c.translate(-x,-y);fn();c.restore();}
  function rays(c,x,y,t,a,b,n=18){c.save();c.fillStyle=a;c.fillRect(-400,-400,W+800,H+800);c.fillStyle=b;for(let i=0;i<n;i++){const q=i/n*TAU+t;c.beginPath();c.moveTo(x,y);c.arc(x,y,1700,q,q+TAU/n/2);c.fill();}c.restore();}
  function speed(c,t,dir,color='#ffffffb0',n=26){c.save();c.fillStyle=color;for(let i=0;i<n;i++){const y=hash(i)*H,l=160+hash(i+9)*420,v=2200+hash(i+4)*1800,x=((hash(i+2)*2400+t*v)%2400)-600;c.fillRect(dir>0?x:W-x-l,y,l,2+hash(i+7)*5);}c.restore();}
  function halftone(c,color,size=26,grow=1){c.save();c.fillStyle=color;for(let y=0,r=0;y<H+size;y+=size*.86,r++)for(let x=(r%2)*size/2;x<W+size;x+=size){const q=clamp((y/H-.25)*1.2,0,1)*size*.44*grow;if(q>.6){c.beginPath();c.arc(x,y,q,0,TAU);c.fill();}}c.restore();}
  /** Salpicón de tebeo para golpes y llegadas. */
  function burst(c,x,y,r,fill,line=LINE,t=0,n=13){const p=[];for(let i=0;i<n*2;i++){const a=i/n/2*TAU+t,q=i%2?r*.58:r*(.86+.2*hash(i));p.push([x+cos(a)*q,y+sin(a)*q*.86,1]);}shape(c,p,fill,8,line);}
  function flash(c,a,color='#fff'){if(a<=0)return;c.save();c.globalAlpha=clamp(a,0,1);c.fillStyle=color;c.fillRect(0,0,W,H);c.restore();}
  function bars(c,k){c.fillStyle='#0a0612';c.fillRect(0,0,W,58*k);c.fillRect(0,H-58*k,W,58*k);}
  /** El portal: siempre en dibujo, también cuando se abre en el mundo de píxeles. */
  function portal(c,x,y,rx,ry,t,k=1){
    if(k<=.01)return;c.save();c.translate(x,y);c.scale(rx*k/100,ry*k/100);c.save();c.globalCompositeOperation='lighter';glow(c,0,0,210,'190,90,255',.55);c.restore();
    const ring=(r,wob,fill,line,w)=>{const p=[];for(let i=0;i<22;i++){const a=i/22*TAU;p.push([cos(a)*(r+sin(a*5+t*6)*wob+sin(a*3-t*4)*wob),sin(a)*(r+sin(a*5+t*6)*wob+cos(a*4-t*5)*wob)]);}shape(c,p,fill,w,line);};
    ring(104,7,'#ff4fb0',LINE,8);ring(88,6,'#7a2fd0',null,0);ring(76,5,'#2a0f5a',LINE,5);c.lineCap='round';
    for(let i=0;i<7;i++){const a=i/7*TAU+t*2.6;c.strokeStyle=['#4dff86','#3cd5ff','#ffe14d','#ff7bd0'][i%4];c.lineWidth=8;c.beginPath();for(let k2=0;k2<14;k2++){const q=k2/13,r=72*(1-q*.92),b=a+q*3.4;c[k2?'lineTo':'moveTo'](cos(b)*r,sin(b)*r);}c.stroke();}
    oval(c,0,0,13,13,'#fff',0);for(let i=0;i<10;i++){const u=(t*.8+i/10)%1,a=i*2.4+t,r=150*(1-u);oval(c,cos(a)*r,sin(a)*r,6*(1-u)+1,6*(1-u)+1,i%2?'#ffe14d':'#4dff86',2.5);}c.restore();
  }
  // Manos en primera persona, de los puños a los dedos.
  function ownHands(c,t,k){
    for(const side of [-1,1]){c.save();c.translate(640+side*(235+sin(t*1.3)*6),lerp(1040,560,k)+sin(t*2.1+side)*8);c.scale(side*1.3,1.3);c.rotate(-.16+sin(t*1.1)*.05);
      limb(c,[70,260],[40,150],[10,60],128,'#6f8a3a','#50672b',9);shape(c,[[-68,66],[78,46],[84,92],[-60,116]],'#50672b',9);
      const curl=.5+.5*sin(t*2.4+side);for(let i=0;i<4;i++){const x=-50+i*36,a=(i-1.4)*.13,l=112-abs(i-1.3)*17-curl*34;c.save();c.translate(x,-54);c.rotate(a);limb(c,[0,18],[2,-l*.5],[sin(t*2.4+i)*3,-l],33,i<4?'#eeb082':'#59493a','#cf8455',8);shape(c,[[-21,26],[21,26],[20,-22],[-20,-22]],'#4c4a44',7);c.restore();}
      limb(c,[-62,6],[-104,-26],[-108,-74+curl*18],36,'#eeb082','#cf8455',8);shape(c,[[-74,-46],[70,-62],[84,20],[62,72],[-54,78],[-80,24]],'#5c5a52',9);inside(c,[[-74,-46],[70,-62],[84,20],[62,72],[-54,78],[-80,24]],()=>{c.fillStyle='#43413c';c.fillRect(-90,26,190,70);c.fillStyle='#ffffff24';c.fillRect(-60,-52,34,70);});stroke(c,[[-40,-8],[0,8],[48,-12]],6);stroke(c,[[-34,22],[4,34],[40,18]],5);c.restore();}
  }
  const REST=(p,o)=>({...p,...o});

  // ═════════════ Ayudas del pixel art ═════════════
  let px=null;
  function pixel(c,fn){if(!px){px=root.document.createElement('canvas');px.width=PW;px.height=PH;}const g=px.getContext('2d');g.imageSmoothingEnabled=false;g.setTransform(1,0,0,1,0,0);g.globalAlpha=1;g.globalCompositeOperation='source-over';g.fillStyle='#07060c';g.fillRect(0,0,PW,PH);fn(g);c.save();c.imageSmoothingEnabled=false;c.drawImage(px,0,0,W,H);c.restore();}
  function lens(g,{x=320,y=180,z=1,shake=0},t,fn){g.save();g.translate(round(PW/2+(shake?sin(t*61)*shake:0)),round(PH/2+(shake?cos(t*53)*shake:0)));g.scale(z,z);g.translate(-round(x*z)/z,-round(y*z)/z);fn();g.restore();}
  const doll=()=>({form:'soldier',x:0,y:0,vx:0,vy:0,h:46,facing:1,grounded:true,anim:0,walkCycle:0,aim:null});
  /** Cap en pixel art. act: idle, run, air, crouch, slide; con arma usa el dibujo de la partida. */
  function hero(g,x,y,o={}){
    const S=root.ArcadeSoldierAnimation,p=Object.assign(doll(),{facing:o.facing||1,anim:o.t||0,walkCycle:o.phase||0});g.save();g.translate(round(x),round(y));if(o.rot){g.translate(0,-24);g.rotate(o.rot);g.translate(0,24);}if(o.k)g.scale(o.k,o.k);
    if(o.armed&&root.ArcadeMissionKit){p.vx=o.act==='run'?190*p.facing:0;p.aim={x:p.facing,y:o.aimY||0};const e={inventory:{owned:[1,4],selected:4,ammo:{4:60}},invincible:0,flash:o.flash||0,cooldown:0,bullets:[],explosions:[],enemies:[],weaponAction:o.flash>0?{slot:4,age:.02,duration:.12}:null};root.ArcadeMissionKit.drawShooter(g,p,{},e,o.images,{flame:0,beams:[],effects:[]},[]);}
    else{if(o.shadow!==false&&!o.rot){g.fillStyle='#0a0a1466';g.beginPath();g.ellipse(0,1,16,3,0,0,TAU);g.fill();}const row={walk:0,run:1,crouch:2,slide:3,idle:4,air:5}[o.act||'idle'];S.baseSprite(g,p,row,o.phase||0,{once:row===5||row===3});}
    g.restore();
  }
  function ghoul(g,img,o){const n={x:o.x,y:o.y,homeX:o.x,homeY:o.y,facing:o.facing||1,hp:o.dead===undefined?3:0,death:o.dead===undefined?0:max(.36,1.3-o.dead),phase:o.wake===undefined||o.wake>=1.8?'active':'waking',wakeAge:min(1.8,o.wake||0),spawnType:o.kind||'sleep',vx:o.vx??(o.walk!==undefined?40:0),runCycle:(((o.walk||0)%1)+1)%1,anim:o.t||0,id:o.id||0,variant:(o.id||0)%3,attackAge:o.attack??null,lunge:o.lunge??null,recoil:o.recoil||0,hit:o.hit||0};if(o.wake!==undefined&&o.wake<0){n.phase='dormant';}root.ArcadeCemeteryZombies.draw(g,n,img);}
  let gun=null;
  function rifle(g,x,y,rot,k=1){g.save();g.translate(round(x),round(y));g.rotate(rot);g.scale(k,k);if(!gun){gun=root.document.createElement('canvas');gun.width=44;gun.height=34;root.ArcadeWeaponRenderer.icon(gun,4);}g.drawImage(gun,-22,-17);g.restore();}
  function light(g,color,a){g.save();g.globalCompositeOperation='multiply';g.globalAlpha=a;g.fillStyle=color;g.fillRect(-2000,-2000,5000,5000);g.restore();}
  function shot(g,x,y,dir,len,k){if(k<=0)return;g.save();g.globalCompositeOperation='lighter';g.fillStyle='rgba(255,236,150,'+k+')';g.fillRect(dir>0?x:x-len,y-1,len,2);g.fillStyle='rgba(255,170,60,'+k*.5+')';g.fillRect(dir>0?x:x-len,y-2,len*.6,4);const r=g.createRadialGradient(x,y,1,x,y,70);r.addColorStop(0,'rgba(255,210,110,'+.6*k+')');r.addColorStop(1,'rgba(255,150,50,0)');g.fillStyle=r;g.fillRect(x-70,y-70,140,140);g.restore();}
  const FLOOR=309;
  function crypt(g,A,x0=0){g.drawImage(A.crypt,x0,0,1086,362);}
  // La luz que entra por una puerta: un charco blando en el suelo, sin bordes.
  function spill(g,x,dir,rgb,a){if(a<=0)return;g.save();g.globalCompositeOperation='lighter';g.translate(x+dir*60,FLOOR+4);g.scale(1,.2);const r=g.createRadialGradient(-dir*40,0,6,0,0,190);r.addColorStop(0,'rgba('+rgb+','+a+')');r.addColorStop(.5,'rgba('+rgb+','+a*.4+')');r.addColorStop(1,'rgba('+rgb+',0)');g.fillStyle=r;g.fillRect(-190,-190,380,380);g.restore();}
  // Por el hueco abierto se ve el cementerio que hay detrás.
  function doorway(g,A,x,k){g.save();g.beginPath();g.rect(round(x-28),FLOOR-77,round(57*k),77);g.ellipse(x,FLOOR-77,28*k,26,0,Math.PI,TAU);g.clip();g.drawImage(A.dusk,1500,240,280,470,x-34,FLOOR-114,68,114);g.fillStyle='rgba(120,140,220,.18)';g.fillRect(x-60,0,120,400);g.restore();}
  // Puerta de roble al fondo, la misma que se abre con las estrellas.
  function oak(g,A,x,k){const f=clamp(round(k*7),0,7);g.drawImage(A.door,f*104,0,104,130,round(x-52),FLOOR-127,104,130);}
  // El cementerio se repite en espejo para que no se note dónde vuelve a empezar.
  function dusk(g,A,scroll,base=0){const w=1346,h=449;for(let i=floor(scroll/w);i*w<scroll+PW;i++){const x=round(i*w-scroll);g.save();g.translate(x,PH-h+base);if(i&1){g.translate(w,0);g.scale(-1,1);}g.drawImage(A.dusk,0,0,w,h);g.restore();}}
  // El borde partido: a un lado queda el risco, al otro el trozo que cede.
  const TEAR=[[378,240],[378,262],[371,272],[381,284],[370,297],[383,311],[372,326],[380,342],[374,365]];
  function slab(g,A,side,edge=1){g.save();g.beginPath();if(side<0){g.moveTo(-9,230);g.lineTo(378,230);}else{g.moveTo(700,230);g.lineTo(378,230);}for(const q of TEAR)g.lineTo(...q);g.lineTo(side<0?-9:700,365);g.closePath();g.clip();g.drawImage(A.cliff,0,0);if(edge){g.strokeStyle=side<0?'#1a1622':'#c9c2dc';g.lineWidth=side<0?5:2;g.beginPath();for(const [i,q] of TEAR.entries())if(q[1]>262)g[i>2?'lineTo':'moveTo'](...q);g.stroke();}g.restore();}
  function pebble(g,x,y,r,a,tone='#6d6880',rim=1.6){g.save();g.translate(round(x),round(y));g.rotate(a);g.fillStyle='#15121c';g.beginPath();for(let i=0;i<7;i++){const q=i/7*TAU,d=(r+rim)*(.8+.3*hash(i+r*3));g[i?'lineTo':'moveTo'](cos(q)*d,sin(q)*d);}g.fill();g.fillStyle=tone;g.beginPath();for(let i=0;i<7;i++){const q=i/7*TAU,d=r*(.8+.3*hash(i+r*3));g[i?'lineTo':'moveTo'](cos(q)*d,sin(q)*d);}g.fill();g.fillStyle='#a5a0b8';g.fillRect(-r*.5,-r*.6,r*.6,max(1,r*.28));g.restore();}

  // ═════════════ PRIMERA: de la cripta al pueblo ═════════════
  function first(A,S){
    const Z=A.zombie,images=A,shoot=[.55,1.25,1.9,2.6,3.15,3.6,4.2],crew=[{x:470,from:640,id:1,die:.6},{x:300,from:60,id:2,die:1.3},{x:520,from:720,id:3,die:1.95},{x:250,from:-40,id:4,die:2.65},{x:545,from:800,id:5,die:3.65},{x:330,from:-120,id:6,die:4.25}];
    const fx=(n,g=.4)=>S.effect(n,g);
    return[
      {id:'sala',d:4.2,start(){S.bed('caza',.8,.2,false);fx('door',.6);},beats:[[1.5,()=>fx('zombieRoar',.35)],[2.6,()=>fx('zombieRoar',.45)]],say:{who:'CAP',text:'Esta sala no salía en el plano.',at:.9},draw(c,u,t){pixel(c,g=>lens(g,{x:lerp(250,330,ease(u)),y:lerp(212,183,ease(u)),z:lerp(1.35,1.02,ease(u))},t,()=>{crypt(g,A);oak(g,A,120,1-span(t,2.2,3));for(const [i,n] of crew.entries())if(i<4)ghoul(g,Z,{x:n.x+(i%2?-40:60),y:FLOOR,id:n.id,facing:n.x>380?-1:1,wake:t-1.4-i*.25,t});light(g,'#5a5078',.62);spill(g,120,1,'255,190,110',.5*(1-span(t,2.2,3)));const x=lerp(110,372,ease(span(t,.2,2.5)));hero(g,x,FLOOR,t<2.5?{act:'run',phase:x/52,armed:true,images,t}:{armed:true,images,t,facing:t>3.4?-1:1});}));}},
      {id:'alerta',d:1.1,start(){fx('reload',.6);},draw(c,u,t){pixel(c,g=>{g.save();lens(g,{x:372,y:276,z:4+u*.5,shake:u*1.5},t,()=>{crypt(g,A);light(g,'#6a5a80',.5);hero(g,372,FLOOR,{armed:true,images,t,facing:u>.45?1:-1});});g.restore();});bars(c,1);}},
      {id:'pelea',d:4.9,beats:shoot.flatMap((at,i)=>[[at,()=>fx('rifle',.5)],[at+.07,()=>fx(i%2?'zombieHurt':'fleshHit',.45)]]),draw(c,u,t){pixel(c,g=>{const i=shoot.findLastIndex(q=>t>=q),since=i<0?9:t-shoot[i],dir=i%2?-1:1;lens(g,{x:384+sin(t*1.3)*22,y:206,z:1.24+.06*sin(t*2),shake:since<.14?3:0},t,()=>{crypt(g,A);light(g,'#6a5a80',.45);
          for(const n of crew){const x=lerp(n.from,n.x,min(1,(t+.35)/(n.die+.35)));if(t>=n.die)ghoul(g,Z,{x:x+(n.x>384?1:-1)*min(16,(t-n.die)*60),y:FLOOR,id:n.id,facing:n.x>384?-1:1,dead:t-n.die,t,hit:t-n.die<.1?.1:0});else ghoul(g,Z,{x,y:FLOOR,id:n.id,facing:n.x>384?-1:1,walk:x/40,t});}
          const at=384+(since<.2?-dir*3:0);hero(g,at,FLOOR,{armed:true,images,t,facing:i<0?1:dir,flash:since<.08?.06:0});shot(g,at+dir*30,FLOOR-35,dir,170,1-since/.12);
          for(let k=0;k<=i;k++){const q=t-shoot[k],d=k%2?-1:1;if(q<.9){g.fillStyle='#e2b45a';g.fillRect(round(384-d*q*60),round(FLOOR-30-q*90+q*q*220>FLOOR?FLOOR-1:FLOOR-30-q*90+q*q*220),3,2);}}});});}},
      {id:'calma',d:1.7,start(){fx('heartbeat',.5);},draw(c,u,t){pixel(c,g=>lens(g,{x:392,y:lerp(280,270,u),z:lerp(3,2.4,ease(u))},t,()=>{crypt(g,A);light(g,'#5a4a74',.6);const k=ease(span(t,.7,1.5));for(const [i,x] of [[7,344],[8,362]]){g.save();g.globalAlpha=k;ghoul(g,Z,{x:x-14+k*6,y:FLOOR,id:i,facing:1,t,attack:.1});g.restore();}ghoul(g,Z,{x:462,y:FLOOR,id:5,facing:-1,dead:9});hero(g,400,FLOOR,{armed:true,images,t:t*1.8});}));bars(c,1);}},
      {id:'emboscada',d:2.7,start(){fx('zombieRoar',.7);},beats:[[.5,()=>{fx('punch',.7);fx('scream',.4);}],[1.35,()=>fx('grip',.6)],[1.9,()=>fx('coverHit',.4)]],draw(c,u,t){
          // Dos le saltan por la espalda: a media velocidad en el choque.
          const s=t<.45?t*1.1:t<1.1?.5+(t-.45)*.35:.73+(t-1.1),hit=span(s,.5,.74),fly=span(s,.52,1.7);
          pixel(c,g=>lens(g,{x:lerp(388,420,u),y:246,z:1.9-u*.4,shake:t>.45&&t<.75?5:0},t,()=>{crypt(g,A);light(g,'#6a4a68',.5);ghoul(g,Z,{x:500,y:FLOOR,id:5,facing:-1,dead:9});
            for(const [i,x0] of [[7,336],[8,316]]){const j=span(s,.04+(i-7)*.09,.55+(i-7)*.09),x=lerp(x0,i===7?398:384,j)+span(s,.8,2)*10;ghoul(g,Z,{x,y:FLOOR-sin(j*Math.PI)*46-(j>=1&&s<1?6:0),id:i,facing:1,t,lunge:j<1?.5:null,attack:j>=1?(.4+s*.3)%1:null});}
            if(hit<=0)hero(g,400,FLOOR,{armed:true,images,t});else hero(g,400+hit*24+span(s,1,1.8)*26,FLOOR,s<1.15?{act:'slide',phase:.3+hit*.4}:{act:'crouch',phase:s*2});
            if(hit>0)rifle(g,lerp(414,566,fly),FLOOR-26-sin(fly*Math.PI)*92+fly*21,fly*TAU*2,1);
            if(hit>0&&hit<1){g.save();g.globalAlpha=1-hit;g.fillStyle='#fff6c8';for(let i=0;i<9;i++){const a=i/9*TAU;g.fillRect(round(402+cos(a)*(14+hit*34)),round(FLOOR-26+sin(a)*(12+hit*26)),4,2);}g.restore();}}));flash(c,.7-abs(t-.5)*5);}},
      {id:'arma',d:1.3,start(){fx('casing',.7);},beats:[[.62,()=>fx('stepEarth',.7)]],draw(c,u,t){pixel(c,g=>lens(g,{x:566,y:298,z:4},t,()=>{crypt(g,A);light(g,'#5a4a74',.5);const s=span(t,0,.35);rifle(g,lerp(548,566,ease(s)),FLOOR-2,0);const step=span(t,.45,.65);ghoul(g,Z,{x:lerp(606,576,step),y:FLOOR-sin(step*Math.PI)*8,id:9,facing:-1,walk:step*.5,t});}));bars(c,1);}},
      {id:'huida',d:2.5,start(){fx('scream',.3);},beats:[[1.55,()=>{fx('door',.9);fx('coverBreak',.5);}]],draw(c,u,t){pixel(c,g=>{const x=430+t*235;lens(g,{x:min(766,x+30),y:214,z:1.25,shake:t>1.55&&t<1.8?4:0},t,()=>{crypt(g,A);const open=span(t,1.5,1.72);oak(g,A,900,open);light(g,'#6a5a80',.45);if(open>0){doorway(g,A,900,open);spill(g,900,-1,'150,170,230',.5*open);}
          for(let i=0;i<5;i++)ghoul(g,Z,{x:x-74-i*42-sin(t*3+i)*8,y:FLOOR,id:10+i,facing:1,walk:t*2.2+i*.3,vx:90,t,...(i===1?{lunge:(t*1.2)%1}:{})});if(x<905)hero(g,x,FLOOR,{act:'run',phase:x/62});});});}},
      {id:'campo',d:3,beats:[[.2,()=>fx('zombieRoar',.5)],[1.5,()=>fx('zombieRoar',.6)]],draw(c,u,t){pixel(c,g=>{dusk(g,A,t*150,18);light(g,'#8f86b8',.35);const base=350;for(let i=0;i<16;i++){const x=((i*83-t*560)%1328+1328)%1328-300,h=14+hash(i)*22;g.fillStyle='#1a1a26';for(let k=0;k<5;k++)g.fillRect(round(x+k*4),round(base+14-h*(.5+hash(i+k)*.5)),2,round(h));}
          for(let i=0;i<7;i++)ghoul(g,Z,{x:215-i*40+sin(t*2+i)*12-(i%2)*16,y:base-(i%2)*5,id:20+i,facing:1,walk:t*2.4+i*.37,vx:90,t,...(i===0?{lunge:(t*.9)%1}:{})});
          hero(g,372+sin(t*1.7)*10,base,{act:'run',phase:t*3.6});for(let i=0;i<7;i++){const q=(t*3+i/7)%1;g.fillStyle='rgba(150,140,160,'+.5*(1-q)+')';g.fillRect(round(350-q*70-i*3),round(base-3-q*9),4,3);}});speed(c,t,-1,'#c9cdf030',16);}},
      {id:'borde',d:3,start(){fx('brake',.25);},beats:[[.55,()=>fx('debris',.5)],[1.6,()=>fx('zombieRoar',.6)]],draw(c,u,t){pixel(c,g=>{dusk(g,A,900+u*8,90);light(g,'#8f86b8',.35);lens(g,{x:320,y:lerp(188,180,u),z:lerp(1.12,1,ease(u))},t,()=>{g.drawImage(A.cliff,0,0);const x=lerp(180,392,ease(span(t,0,.75)));for(let i=0;i<9;i++)ghoul(g,Z,{x:lerp(-60-i*46,300-i*37,ease(span(t,.5,3))),y:266,id:30+i,facing:1,walk:t*1.2+i*.3,t});hero(g,x,265,t<.75?{act:'slide',phase:span(t,0,.75)*.8}:{act:t<2.2?'crouch':'idle',phase:t,facing:t>1.15?-1:1,t});for(let i=0;i<6;i++){const q=t-.5-i*.05;if(q>0)pebble(g,408+i*5+q*50,266+q*q*210,2+i%3,q*7);}});});}},
      {id:'miedo',d:2.5,beats:[[0,()=>S.fx('latido',.9)]],draw(c,u,t){pixel(c,g=>{dusk(g,A,960,150);light(g,'#5a4a86',.6);const f=t<.8?-1:t<1.5?1:-1;for(let i=0;i<4;i++){g.save();g.globalAlpha=.55;ghoulBig(g,Z,60+i*62-(i>1?0:20)+u*18,372,3,1,t,40+i);g.restore();}lens(g,{x:0,y:-33,z:7,shake:1.4+u*2},t,()=>hero(g,0,0,t<1.5?{act:'idle',facing:f,t:t*3,shadow:false}:{act:'air',facing:f,phase:.62+.3*sin(t*15),shadow:false}));});bars(c,1);}},
      {id:'piedra',d:1.7,beats:[[.35,()=>fx('coverHit',.4)],[.85,()=>fx('coverBreak',.6)]],draw(c,u,t){pixel(c,g=>{dusk(g,A,1500,80);lens(g,{x:398,y:262,z:5,shake:span(t,.3,1.7)*3},t,()=>{const drop=max(0,t-1.1);slab(g,A,-1,drop>0);g.save();g.translate(378,262);g.rotate(drop*.5);g.translate(-378,-262+drop*drop*60);slab(g,A,1,drop>0);hero(g,398,265,{act:'crouch',phase:t*2,shadow:false});g.restore();const k=span(t,.25,1.1);if(!drop){g.strokeStyle='#0c0a12';g.lineWidth=1.1;g.beginPath();for(const [i,p] of TEAR.entries())if(i&&(i-1)/6<=k)g[i>1?'lineTo':'moveTo'](...p);g.stroke();}for(let i=0;i<9;i++){const q=t-.4-i*.11;if(q>0)pebble(g,384+hash(i)*30,276+q*q*190,1+hash(i+2)*2.4,q*6+i,'#6d6880',.5);}});});bars(c,1);}},
      {id:'cede',d:1.7,start(){fx('debris',.8);S.fx('caida',.9);},beats:[[.1,()=>fx('scream',.5)]],draw(c,u,t){pixel(c,g=>{dusk(g,A,908,90);light(g,'#8f86b8',.35);lens(g,{x:320,y:180,z:1,shake:t<.5?4:0},t,()=>{slab(g,A,-1);for(let i=0;i<8;i++)ghoul(g,Z,{x:min(362-i*30,330-i*34+t*20),y:266,id:30+i,facing:1,t,attack:(t*.6+i*.13)%1});const f=t*t*150;g.save();g.translate(378+t*8,262+f);g.rotate(t*.5);g.translate(-378,-262);slab(g,A,1);g.restore();for(let i=0;i<14;i++)pebble(g,376+hash(i)*70+t*(hash(i+3)-.3)*60,270+hash(i+5)*30+t*t*(120+hash(i)*120),3+hash(i+8)*6,t*5+i);hero(g,404+t*22,262+f*.92,{act:'air',phase:.8,rot:t*1.5,shadow:false});});});}},
      {id:'sima',d:3.6,draw(c,u,t){pixel(c,g=>shaftView(g,A,t,{speed:620,x:320+sin(t*1.7)*38,y:150+sin(t*1.1)*18,rot:t*2.6,rocks:12}));speed(c,0,1,'#0000',0);wind(c,t,30);}},
      {id:'desdeArriba',d:2.1,draw(c,u,t){pixel(c,g=>{ring(g,A,t);const k=lerp(3.1,.9,ease(u));g.save();g.translate(320+sin(t*2)*16,180+cos(t*1.6)*12);g.rotate(t*2.2);g.scale(k,k);g.translate(0,24);hero(g,0,0,{act:'air',phase:.6,shadow:false});g.restore();for(let i=0;i<9;i++){const a=i*2.4+t*.4,r=(150-i*8)*lerp(1,.35,u);pebble(g,320+cos(a)*r,180+sin(a)*r*.7,lerp(9,3,u)*(.6+hash(i)*.7),t*4+i);}});}},
      {id:'portal',d:2.9,start(){S.fx('portal',1);},beats:[[2.35,()=>S.fx('brillo',.9)]],draw(c,u,t){const open=back(span(t,.35,1.1)),gone=span(t,1.85,2.45),shut=1-ease(span(t,2.45,2.8));pixel(c,g=>shaftView(g,A,t+3.6,{speed:620*(1-span(t,.8,2)*.5),x:320,y:lerp(60,285,ease(span(t,.2,2.3))),rot:t*3,rocks:gone>=1?0:7,k:1-gone*.95,hide:gone>=1}));portal(c,640,590,270,84,t,open*shut);flash(c,1-abs(t-2.45)*6,'#e6c8ff');flash(c,span(t,2.72,2.9),'#000');}},
      {id:'negro',d:3.4,start(){S.hush();},draw(c){c.fillStyle='#000';c.fillRect(0,0,W,H);}},
      // Aquí cambia el mundo: todo lo que sigue es dibujo.
      {id:'ojos',d:6.4,start(){S.bed('pueblo',.0,.1);},beats:[[.5,()=>S.bed('pueblo',.25,3)],[4.1,()=>S.bed('pueblo',.7,2)]],draw(c,u,t){
          const blink=t<.9?0:t<1.35?.32*sin((t-.9)/.45*Math.PI):t<1.9?0:t<2.8?.62*ease(span(t,1.9,2.2))*(1-ease(span(t,2.5,2.8))):t<3.1?0:t<3.9?ease(span(t,3.1,3.6)):t<4.05?1-ease(span(t,3.9,4.05)):t<4.25?ease(span(t,4.05,4.25)):1;
          const sway=sin(t*.9)*.05,blur=1-span(t,2,4.4);
          const world=()=>cam(c,{x:640,y:360,z:1.18,rot:.1+sway},t,()=>{upward(c,t);if(t<3.95){for(const [x,seed,flip,s] of [[330,12,0,2.1],[985,13,1,2.3]])zombie(c,{x,y:905+sin(t*1.4+x)*14,s,seed,t,time:t,flip,act:'talk',look:[.2,.8]});}});
          world();if(blur>.05){c.save();c.globalAlpha=.42*blur;c.translate(34*blur*sin(t*1.3),16*blur);world();c.restore();flash(c,.28*blur,'#cbb4ff');}lids(c,blink);}},
      {id:'levanta',d:4.4,say:{who:'CAP',text:'¿Dónde… estoy?',at:2.6},draw(c,u,t){const X=P.PLAZA-250,z=lerp(2.3,1.25,ease(span(t,1.2,4)));cam(c,{x:640,y:lerp(560,430,ease(span(t,1.2,4))),z},t,()=>{P.town(c,X-520,t+6);const pose=t<1?CAPS.lie:t<1.35?mix(CAPS.lie,CAPS.sit,ease(span(t,1,1.35))):t<2.3?CAPS.sit:t<2.65?mix(CAPS.sit,CAPS.wary,back(span(t,2.3,2.65))):CAPS.wary;cap(c,{x:520+20,y:656,s:.56,pose,t,flip:t>3.2&&t<3.8});});}},
      {id:'manos',d:4,say:{who:'CAP',text:'¿Por qué tengo… contorno?',at:1.2},beats:[[.4,()=>S.fx('brillo',.35)]],draw(c,u,t){cam(c,{x:640,y:380,z:1.5,rot:sin(t*.8)*.02},t,()=>P.town(c,P.PLAZA-900,t+9));flash(c,.35,'#2a1c56');ownHands(c,t,back(span(t,.05,.6))*(1-ease(span(t,3.6,4))));}},
      {id:'villa',d:6.2,draw(c,u,t){const x=lerp(P.PLAZA+300,3900,ease(u));cam(c,{x:640,y:360,z:1.02},t,()=>{P.town(c,x,t+12);folk(c,x,t);});const k=back(span(t,.7,1.3))*(1-ease(span(t,4.7,5.2)));if(k>.01){c.save();c.translate(640,300);c.scale(k,k);letters(c,'VILLA VELADA',0,0,118,{fill:i=>['#ffe14d','#ff7bd0','#7dffb0','#7fdcff'][i%4],w:30,wobble:5,t,rot:-.03});letters(c,'aquí siempre es de noche',0,62,34,{fill:'#fff3dc',w:12});c.restore();}}},
      {id:'paseo',d:4.4,say:{who:'DON COPETE',text:'Buenas noches, señor vivo.',at:1.6},draw(c,u,t){const X=2500,x=lerp(300,900,u);cam(c,{x:640,y:430,z:1.35},t,()=>{P.town(c,X,t+18);const near=x>470;zombie(c,{x:660,y:614,s:.76,seed:17,t,time:t,act:t>1.5&&t<3.3?'talk':'idle',flip:x<660,look:.6});cap(c,{x,y:640,s:.56,pose:REST(capWalk(x/150),{look:near?[.6,-.2]:[.1,0],brow:-.3}),t});});}},
      {id:'club',d:6,start(){S.bed('club',.42,1.2,true,420);},say:{who:'CAP',text:'Música. Guitarras. Y mucha gente despierta.',at:2.2},draw(c,u,t){const beat=pulse(t,128),z=lerp(1,1.75,ease(span(t,1.2,6)));cam(c,{x:640+(z-1)*8,y:lerp(360,440,ease(span(t,1.2,6))),z},t,()=>{P.town(c,P.CLUB-646,t+24,{beat});const x=lerp(120,470,ease(span(t,0,2.4)));cap(c,{x,y:642,s:.56,pose:t<2.4?capWalk(x/150):REST(CAPS.wary,{look:[.8,-.4]}),t});});flash(c,span(t,5.4,6),'#000');}}
    ];
  }
  const pulse=(t,bpm)=>Math.pow(1-((t*bpm/60)%1),2.2);
  const mix=(a,b,k)=>V.blend(a,b,k);
  function ghoulBig(g,Z,x,y,k,f,t,id){g.save();g.translate(x,y);g.scale(k,k);ghoul(g,Z,{x:0,y:0,id,facing:f,t,attack:(t*.35+id*.21)%1});g.restore();}
  function shaftView(g,A,t,o){
    const G=g.createLinearGradient(0,0,0,PH);G.addColorStop(0,'#4b4470');G.addColorStop(1,'#0b0914');g.fillStyle=G;g.fillRect(0,0,PW,PH);const y=round(t*o.speed)%720;for(const d of [0,720])g.drawImage(A.shaft,0,d-y);
    for(let i=0;i<o.rocks;i++){const q=((hash(i)*700-t*(60+hash(i+2)*150))%520+520)%520-80;pebble(g,190+hash(i+7)*270,q,3+hash(i+5)*8,t*(2+hash(i)*3)+i);}
    if(!o.hide)hero(g,o.x,o.y+24,{act:'air',phase:.55+.3*sin(t*5),rot:o.rot,shadow:false,k:(o.k??1)*1.7});
  }
  // El pozo visto desde el borde: anillos de roca que se alejan hacia lo negro.
  function ring(g,A,t){
    g.fillStyle='#07050f';g.fillRect(0,0,PW,PH);const list=Array.from({length:10},(_,i)=>({i,q:1-((i/10+t*.5)%1)})).sort((a,b)=>a.q-b.q);
    for(const {i,q} of list){const r=26+q**2.2*560,R=r*1.75+16,n=22,at=(k,d)=>{const a=(k+(i%2)*.5)/n*TAU,w=d*(1+.14*(hash(k%n+i*31)-.5));return[320+cos(a)*w,180+sin(a)*w*.78];};
      for(let k=0;k<n;k++){const tone=(16+q*96)*(.72+.5*hash(k*3+i*17))*(.75+.35*(1-sin((k+.5)/n*TAU))/2);g.fillStyle='rgb('+round(tone)+','+round(tone*.94)+','+round(tone*1.3)+')';g.beginPath();g.moveTo(...at(k,r));g.lineTo(...at(k+1,r));g.lineTo(...at(k+1,R));g.lineTo(...at(k,R));g.fill();g.strokeStyle='rgba(8,6,16,.8)';g.lineWidth=1+q*3;g.stroke();g.strokeStyle='rgba(190,184,225,'+(.1+q*.4).toFixed(2)+')';g.lineWidth=1+q*1.5;g.beginPath();g.moveTo(...at(k,r));g.lineTo(...at(k+1,r));g.stroke();}}
    const v=g.createRadialGradient(320,180,10,320,180,170);v.addColorStop(0,'rgba(5,3,12,1)');v.addColorStop(1,'rgba(5,3,12,0)');g.fillStyle=v;g.fillRect(0,0,PW,PH);
  }
  function wind(c,t,n){c.save();c.fillStyle='#dfe2ff38';for(let i=0;i<n;i++){const x=hash(i)*W,l=120+hash(i+3)*260,y=H-((hash(i+6)*1400+t*(1500+hash(i)*900))%1500);c.fillRect(x,y,2+hash(i+1)*3,l);}c.restore();}
  function lids(c,k){if(k>=.995)return;const h=lerp(0,430,k);c.save();c.fillStyle='#05030a';c.beginPath();c.rect(-10,-10,W+20,H+20);c.moveTo(W+240,360);c.bezierCurveTo(960,360+h*1.3,320,360+h*1.3,-240,360);c.bezierCurveTo(320,360-h*1.3,960,360-h*1.3,W+240,360);c.fill('evenodd');c.strokeStyle='#3a1f3a';c.lineWidth=16;c.beginPath();c.moveTo(W+240,360);c.bezierCurveTo(960,360+h*1.3,320,360+h*1.3,-240,360);c.bezierCurveTo(320,360-h*1.3,960,360-h*1.3,W+240,360);c.stroke();c.restore();}
  // Mirando hacia arriba desde el suelo de la plaza: cielo, luna y los tejados cerrando el círculo.
  function upward(c,t){const L=P.build();c.save();c.scale(1.4,1.4);c.drawImage(L.sky,-190,-60);c.restore();for(let i=0;i<60;i++){c.fillStyle='rgba(255,246,214,'+(.3+.6*abs(sin(t+i)))+')';const q=1+hash(i)*2;c.fillRect(hash(i+2)*1500-100,hash(i+8)*560-60,q*2,q);}
    for(let i=0;i<7;i++){const a=-.95+i*.32,x=640+sin(a)*830,y=850-cos(a)*270;c.save();c.translate(x,y);c.rotate(a*.62);const w=230,h=350+hash(i)*70,tone=['#7a5a9a','#5f6fa8','#8a5f7a'][i%3];shape(c,[[-w/2,420,1],[-w/2,-h*.2,1],[w/2,-h*.2,1],[w/2,420,1]],tone,9);shape(c,[[-w/2-26,-h*.2+12,1],[8,-h*.2-130,1],[w/2+26,-h*.2+6,1]],['#4a3a86','#8a3a5a','#2f6678'][i%3],9);for(const k of [-1,1])shape(c,[[k*50-22,-h*.2+50,1],[k*50+22,-h*.2+50,1],[k*50+22,-h*.2+106,1],[k*50-22,-h*.2+106,1]],hash(i*3+k+2)>.4?'#ffcf5a':'#2f2a57',7);c.restore();}}
  function folk(c,x,t,s=.72){for(const f of P.FOLK){const q=f.x-x;if(q>-120&&q<W+120)zombie(c,{x:q,y:f.y||612,s:s*(f.s||1),seed:f.seed,t,time:t,act:f.act||'idle',flip:f.flip});}}

  // ═════════════ SEGUNDA: el club y el reto ═════════════
  function club(c,t,beat,o={}){
    const B=beat;P.interior(c,t,B,{bar:floor(t*128/60),heat:o.heat||0});if(o.dj!==false)dj(c,{x:640,y:478,s:.72,pose:o.djPose||DJS.idle,t,beat:B,flash:o.flash||0,scratch:o.scratch||0});P.floorLights(c,t,B);if(o.under)o.under();
    if(o.crowd!==false)P.crowd(c,t,B,{row:0,y:640,act:o.act||'dance',face:o.face,time:o.time});
  }
  function second(A,S){
    const fx=(n,g=.4)=>S.effect(n,g);let still=0;
    return[
      {id:'puerta',d:2.4,start(){S.bed('club',.6,.4,true,900);fx('door',.7);},beats:[[1.1,()=>S.bed('club',1,.5,true,20000)]],draw(c,u,t){const k=ease(span(t,.5,1.9)),w=lerp(16,900,k);c.fillStyle='#0a0616';c.fillRect(0,0,W,H);c.save();c.beginPath();c.rect(640-w/2,0,w,H);c.clip();cam(c,{z:lerp(1.35,1.12,k)},t,()=>club(c,t,pulse(t,128)));c.restore();c.save();c.globalCompositeOperation='lighter';glow(c,640,430,w,'255,120,210',.3);c.restore();for(const s of [-1,1]){const x=640+s*w/2;const p=[[x,-20,1],[x+s*620,-20,1],[x+s*620,H+20,1],[x,H+20,1]];shape(c,p,'#7a2f6e',12);inside(c,p,()=>{c.fillStyle='#5a1f52';const g=c.createLinearGradient(x,0,x+s*620,0);g.addColorStop(0,'#a0418f');g.addColorStop(1,'#4a1844');c.fillStyle=g;c.fillRect(s<0?x-640:x,-20,640,H+40);c.strokeStyle='#4a1844';c.lineWidth=7;for(let i=-8;i<16;i++){c.beginPath();c.moveTo(x+s*40,i*110);c.lineTo(x+s*660,i*110+620);c.stroke();c.beginPath();c.moveTo(x+s*40,i*110+55);c.lineTo(x+s*660,i*110-565);c.stroke();}c.fillStyle='#7a2f6e';c.fillRect(x+(s<0?-64:0),-20,64,H+40);for(let r=0;r<14;r++)for(let k=0;k<6;k++)oval(c,x+s*(67.5+k*110+(r%2)*55),r*55-27.5+27.5*0,9,9,'#ffd35c',4);});oval(c,x+s*46,370,22,22,'#ffd35c',7);}cap(c,{x:640,y:760,s:1.15,pose:REST(CAPS.idle,{look:[0,-.4]}),t});}},
      {id:'pista',d:4,beats:[[.3,()=>S.fx('publico',.5)]],draw(c,u,t){cam(c,{x:lerp(520,760,ease(u)),y:lerp(400,350,u),z:lerp(1.45,1.08,ease(u)),rot:sin(t*1.4)*.015},t,()=>{club(c,t,pulse(t,128));P.crowd(c,t+.3,pulse(t,128),{row:1});});}},
      {id:'baila1',d:.94,draw(c,u,t){const b=pulse(t,128);rays(c,640,420,t*.6,'#ff4fb0','#ff86cc');halftone(c,'#b8207a60');cam(c,{z:1+b*.05,rot:-.05},t,()=>{for(const [x,s] of [[330,6],[950,15]])zombie(c,{x,y:830,s:2.35,seed:s,t,time:t,rate:2,beat:b,act:'dance',flip:x>640});});}},
      {id:'baila2',d:.94,draw(c,u,t){const b=pulse(t,128);rays(c,640,760,-t*.6,'#2fd080','#6af0a8');halftone(c,'#0f805060');cam(c,{z:1+b*.05,rot:.05},t,()=>{for(const [x,s] of [[250,20],[640,4],[1030,11]])zombie(c,{x,y:900-b*18,s:2.25,seed:s,t,time:t,rate:2,beat:b,act:'cheer'});});}},
      {id:'altavoz',d:.94,draw(c,u,t){const b=pulse(t,128);rays(c,640,360,t*.4,'#2f9ad8','#66c4f4',14);for(const [x,y,r] of [[640,360,250]]){shape(c,[[x-330,y-330,1],[x+330,y-330,1],[x+330,y+330,1],[x-330,y+330,1]],'#2b1d42',14);const q=1+b*.09;oval(c,x,y,r*q,r*q,'#120a24',12);oval(c,x,y,r*.8*q,r*.8*q,'#4a3568',9);oval(c,x,y,r*.34*q,r*.34*q,'#ffe14d',10);for(const [a,d] of [[-1,-1],[1,-1],[-1,1],[1,1]])oval(c,x+a*280,y+d*280,20,20,'#8a86a8',7);}for(let i=0;i<3;i++){c.save();c.globalAlpha=b;c.strokeStyle='#fff';c.lineWidth=9;c.beginPath();c.arc(640,360,330+i*80+(1-b)*70,0,TAU);c.stroke();c.restore();}}},
      {id:'disco',d:1.2,draw(c,u,t){rays(c,640,360,t*.5,'#e0a020','#ffd04a');record(c,640,390,330,t*5);c.save();c.translate(0,sin(t*26)*3);scratchHand(c);c.restore();}},
      {id:'subida',d:4.4,start(){S.fx('publico',.45);},beats:[[3.3,()=>S.fx('brillo',1)]],draw(c,u,t){const b=pulse(t,128),y=lerp(520,238,ease(span(t,.2,3)));cam(c,{x:640,y,z:lerp(2,1.55,ease(u))},t,()=>club(c,t,b,{crowd:false,heat:.6,flash:max(0,1-abs(t-3.4)*2.4)}));const k=back(span(t,3.3,3.8));if(k>.01){c.save();c.translate(640,596);c.scale(k,k);letters(c,'DJ MORTAJA',0,0,116,{fill:i=>i%2?'#ff7bd0':'#7dffb0',w:32,wobble:4,t,rot:-.03});letters(c,'dueño de la noche, de la mesa y de tus oídos',0,52,27,{fill:'#fff3dc',w:11});c.restore();}flash(c,.5-abs(t-3.4)*3);}},
      {id:'gafas',d:1.5,beats:[[.95,()=>{S.bed(null,1,.04);S.fx('rayado',1);}]],draw(c,u,t){rays(c,640,360,t*.2,'#3a1a6a','#4a2486');cam(c,{z:lerp(2.5,2.75,ease(u)),shake:t>.95&&t<1.2?9:0},t,()=>{c.save();c.translate(640,370);V.glasses(c,t,0);c.restore();for(const x of [582,702])cap(c,{x,y:412,s:.17,pose:CAPS.wary,t});});bars(c,1.2);}},
      {id:'silencio',d:3.2,start(){still=0;},beats:[[.5,()=>fx('grip',.5)],[1.6,()=>fx('casing',.35)]],draw(c,u,t){const T=20,turned=t>.45;cam(c,{x:lerp(640,740,ease(u)),y:lerp(360,420,ease(u)),z:lerp(1.02,1.3,ease(u))},t,()=>{club(c,T,0,{act:'idle',face:turned?0:640,djPose:DJS.stare,time:T,under(){}});flash(c,.5,'#0a0424');c.save();c.globalCompositeOperation='lighter';c.fillStyle='rgba(255,246,214,.34)';c.beginPath();c.moveTo(900,-40);c.lineTo(960,-40);c.lineTo(1090,690);c.lineTo(830,690);c.fill();c.restore();oval(c,960,672,132,22,'#fff2c060',0);cap(c,{x:960,y:676,s:.72,pose:turned?REST(CAPS.wary,{look:[t%1.4<.7?-.8:.3,-.1]}):CAPS.idle,t,flip:true});});}},
      {id:'mira',d:4.4,say:{who:'DJ MORTAJA',text:'Ja, un humano, hace rato que no veo uno por aquí.',at:.35},beats:[[3.2,()=>S.fx('publico',.35)]],draw(c,u,t){rays(c,640,430,t*.08,'#2a1258','#371a70');halftone(c,'#ff4fb028',30);cam(c,{x:lerp(620,660,u),y:290,z:1.15},t,()=>dj(c,{x:640,y:660,s:1.05,pose:t<.4?DJS.stare:t<3.1?mix(DJS.talk,DJS.stare,.25+.25*sin(t*7)):DJS.laugh,t,beat:t>3.1?.3*abs(sin(t*11)):0,flash:max(0,1-abs(t-.3)*3)}));}},
      {id:'contra',d:2.3,say:{who:'CAP',text:'Solo busco la salida.',at:.3},draw(c,u,t){rays(c,640,460,-t*.08,'#24506a','#2c6280');halftone(c,'#0a203060',30);cam(c,{y:330,z:1.1+u*.06},t,()=>cap(c,{x:640,y:850,s:2.1,pose:REST(CAPS.wary,{mouth:t>.3&&t<1.6&&sin(t*16)>0?'open':'flat',look:[-.5,-.4]}),t,flip:true}));}},
      {id:'reto',d:5.4,say:{who:'DJ MORTAJA',text:'¿La salida? La abro yo. Dos canciones, tú y yo. Si aguantas, vuelves a casa.',at:.2},beats:[[4.4,()=>S.fx('publico',.7)]],draw(c,u,t){const k=span(t,4.2,4.7);cam(c,{x:640,y:330,z:lerp(1.1,1.45,ease(span(t,0,4))),shake:k*3},t,()=>{club(c,20+t*.4,.15,{djPose:t<1.6?DJS.talk:t<3?mix(DJS.talk,DJS.right,ease(span(t,1.6,1.9))):t<4.2?DJS.right:DJS.up,crowd:t>4.2,act:'cheer',time:t,heat:k});});}},
      {id:'lanza',d:1.7,start(){fx('fistSwing',.8);},beats:[[.1,()=>fx('pickup',.5)]],draw(c,u,t){rays(c,640,360,t,'#ff4fb0','#ff7ac6',22);speed(c,t,1,'#ffffff90',26);c.save();c.translate(lerp(-260,1420,ease(u)*.9+u*.1),lerp(520,240,u)+sin(u*Math.PI)*-140);c.rotate(u*TAU*2.5);V.guitar(c,2.3);c.restore();}},
      {id:'atrapa',d:1.7,beats:[[.32,()=>{fx('hitMark',.6);S.fx('brillo',.8);S.chord?.();}]],draw(c,u,t){const got=t>.32;rays(c,640,430,t*.5,got?'#ffd23a':'#2c6280',got?'#ffe78a':'#24506a');if(got)burst(c,640,420,470-60*span(t,.32,.6),'#fff6c8',LINE,t*.2);cam(c,{z:1,shake:t>.32&&t<.55?10:0},t,()=>{if(!got){c.save();c.translate(lerp(-120,660,t/.32),lerp(80,250,t/.32));c.rotate(t*20);V.guitar(c,1.6);c.restore();}cap(c,{x:640,y:720,s:1.7,pose:!got?CAPS.catch:t<.62?mix(CAPS.catch,CAPS.play,ease(span(t,.4,.62))):t<.85?CAPS.play:REST(CAPS.hey,{hop:16*abs(sin(t*9))}),t,strum:got?1-span(t,.7,1.4):0});});flash(c,.9-abs(t-.32)*7);}},
      {id:'cartel',d:3.1,start(){fx('titanBlast',.6);S.fx('publico',.8);},draw(c,u,t){versus(c,t);}}
    ];
  }
  function record(c,x,y,r,a){oval(c,x,y,r,r*.94,'#1a1026',14);c.save();c.translate(x,y);c.scale(1,.94);c.rotate(a);c.strokeStyle='#4a3568';for(let i=0;i<6;i++){c.lineWidth=3;c.beginPath();c.arc(0,0,r*(.45+i*.09),0,TAU);c.stroke();}c.fillStyle='#ffffff2c';for(const q of [0,Math.PI]){c.beginPath();c.moveTo(0,0);c.arc(0,0,r*.95,q,q+.5);c.fill();}oval(c,0,0,r*.36,r*.36,'#ff4fb0',9);letters(c,'M',0,r*.13,r*.36,{fill:'#7dffb0',w:12,drop:null});oval(c,r*.0,-r*.25,8,8,'#fff',4);c.restore();}
  // La mano del DJ sobre el vinilo: puño de peluche, palma y cuatro dedos con uñas rosas.
  function scratchHand(c){
    limb(c,[1340,20],[1150,60],[950,250],92,'#7cc98f','#4a8f6c',10);const cuff=[];for(let i=0;i<18;i++){const a=i/18*TAU,r=i%2?92:112;cuff.push([1112+cos(a)*r,118+sin(a)*r*.9]);}shape(c,cuff,'#ff3fa4',10);inside(c,cuff,()=>{c.fillStyle='#b01f7e';c.beginPath();c.ellipse(1146,166,96,70,-.5,0,TAU);c.fill();c.fillStyle='#ffe14d';c.save();c.translate(1090,96);c.rotate(-.75);c.fillRect(-16,-120,30,240);c.restore();});
    for(const [i,[x,y,q]] of [[806,196,-.3],[764,258,-.1],[766,326,.1],[806,390,.3]].entries()){limb(c,[900,262+i*22],[(900+x)/2-6,(262+i*22+y)/2-34],[x,y],38,'#7cc98f','#4a8f6c',9);oval(c,x-8,y+3,15,12,'#ff7bd0',5,q);}
    limb(c,[934,330],[930,400],[884,438],38,'#7cc98f','#4a8f6c',9);oval(c,878,442,14,12,'#ff7bd0',5,.6);oval(c,926,288,70,62,'#7cc98f',10,-.5);oval(c,934,294,58,48,'#7cc98f',0,-.5);oval(c,940,280,34,20,'#b5ecb0',0,-.6);
  }
  function versus(c,t){
    const k=back(span(t,0,.45)),z=t>.45&&t<.7?12:0;c.save();if(z)c.translate(sin(t*70)*z,cos(t*60)*z);c.save();c.beginPath();c.moveTo(-60,-60);c.lineTo(800,-60);c.lineTo(480,H+60);c.lineTo(-60,H+60);c.clip();rays(c,330,420,t*.25,'#7a1fa0','#9a35c4');halftone(c,'#4a0f6a70');dj(c,{x:lerp(-500,300,k),y:760,s:1.02,pose:t<1.2?DJS.laugh:DJS.up,t,beat:pulse(t,140)*.5,flash:max(0,1-abs(t-1.3)*3)});c.restore();
    c.save();c.beginPath();c.moveTo(800,-60);c.lineTo(W+60,-60);c.lineTo(W+60,H+60);c.lineTo(480,H+60);c.clip();rays(c,960,420,-t*.25,'#1f8a5a','#35b878');halftone(c,'#0a4a3070');cap(c,{x:lerp(1800,970,k),y:735,s:1.75,flip:true,pose:t<1.2?CAPS.play:CAPS.hey,t,strum:t>1.2?1:0});c.restore();
    c.lineCap='butt';for(const [w,col] of [[34,LINE],[18,'#fff']]){c.strokeStyle=col;c.lineWidth=w;c.beginPath();c.moveTo(807,-20);c.lineTo(473,H+20);c.stroke();}const v=back(span(t,.45,.8));if(v>.01){c.save();c.translate(640,372);c.scale(v,v);burst(c,0,-28,168,'#ffe14d',LINE,t*.3);letters(c,'VS',0,22,130,{fill:'#ff3f5f',w:32,rot:-.08});c.restore();}
    const n=ease(span(t,.7,1));if(n>0){letters(c,'DJ MORTAJA',lerp(-300,290,n),110,58,{fill:'#ff9be0',w:18,rot:-.03});letters(c,'CAP DOLLAR',lerp(1600,1000,n),660,58,{fill:'#c8ffd8',w:18,rot:-.03});}c.restore();flash(c,.8-abs(t-.45)*5);
  }
  // Entre canción y canción: el DJ se enfada y el club se pone rojo.
  function interlude(A,S){return[
    {id:'aplauso',d:2,start(){S.fx('publico',.9);S.bed('club',.35,.5,true,700);},draw(c,u,t){rays(c,640,420,t*.6,'#2fd080','#6af0a8');cam(c,{z:1.05},t,()=>{cap(c,{x:640,y:760,s:1.6,pose:REST(CAPS.hey,{hop:20*abs(sin(t*8))}),t,strum:1-u});});}},
    {id:'enfado',d:4,say:{who:'DJ MORTAJA',text:'Bah. Eso era para calentar los altavoces.',at:.3},beats:[[2.9,()=>S.effect('titanBlast',.5)]],draw(c,u,t){const k=span(t,2.6,3);rays(c,640,430,t*.1,k?'#a0182a':'#2a1258',k?'#d02a3a':'#371a70');cam(c,{y:290,z:1.12+k*.2,shake:k*7},t,()=>dj(c,{x:640,y:660,s:1.05,pose:t<.4?DJS.beaten:t<2.6?mix(DJS.talk,DJS.angry,.3+.3*sin(t*6)):DJS.angry,t,flash:k*(1-span(t,3,3.8))}));}},
    {id:'segundo',d:2.6,start(){S.bed(null,1,.2);S.fx('publico',.6);S.effect('bossAlarm',.35);},draw(c,u,t){rays(c,640,360,t*.7,'#c0182a','#ff4a3a',20);halftone(c,'#6a001060');record(c,640,360,300*back(span(t,0,.4)),t*9);const k=back(span(t,.35,.8));c.save();c.translate(640,380);c.scale(k,k);letters(c,'SEGUNDO ASALTO',0,0,112,{fill:i=>i%2?'#ffe14d':'#fff',w:32,wobble:6,t,rot:-.04});letters(c,'más rápido, más fuerte y sin piedad',0,64,32,{fill:'#ffe9c8',w:12});c.restore();flash(c,.7-abs(t-.4)*4);}}
  ];}

  // ═════════════ TERCERA: de vuelta a casa ═════════════
  function third(A,S){
    const fx=(n,g=.4)=>S.effect(n,g);
    return[
      {id:'ultimo',d:2.4,start(){S.fx('publico',1);S.fx('brillo',.9);},draw(c,u,t){rays(c,640,430,t*.7,'#ffd23a','#fff0a0',20);burst(c,640,420,430+30*sin(t*9),'#ff7bd0',LINE,-t*.3);cam(c,{z:1+u*.12,rot:sin(t*5)*.03,shake:t<.3?12:0},t,()=>cap(c,{x:640,y:740,s:1.7,pose:REST(CAPS.hey,{hop:24*abs(sin(t*8))}),t,strum:1}));flash(c,1-t*2);}},
      {id:'calla',d:2.2,draw(c,u,t){cam(c,{x:640,y:lerp(250,300,u),z:1.6},t,()=>club(c,20+t*.1,0,{djPose:DJS.beaten,crowd:false}));flash(c,.35,'#0a0424');}},
      {id:'rie',d:4.4,start(){S.bed('final',.95,.2,false);},say:{who:'DJ MORTAJA',text:'¡JA! Noventa años pinchando y me tumba uno que todavía respira.',at:.2},draw(c,u,t){rays(c,640,430,t*.3,'#ff4fb0','#ff86cc');halftone(c,'#b8207a50');cam(c,{y:290,z:1.12},t,()=>dj(c,{x:640,y:660+abs(sin(t*9))*-10,s:1.05,pose:t<1?DJS.laugh:t<3.2?mix(DJS.talk,DJS.laugh,.4+.4*sin(t*6)):DJS.bow,t,beat:pulse(t,150)*.4,flash:max(0,1-abs(t-.5)*3)}));}},
      {id:'hombros',d:4.2,beats:[[.2,()=>S.fx('publico',.8)]],draw(c,u,t){const b=pulse(t,150),x=lerp(980,560,ease(u));cam(c,{x:lerp(760,600,ease(u)),y:390,z:1.22,rot:sin(t*2.5)*.02},t,()=>{P.interior(c,t,b,{bar:floor(t*2.5),heat:1});dj(c,{x:300,y:478,s:.62,pose:DJS.up,t,beat:b});P.floorLights(c,t,b);const lift=abs(sin(t*7.85))*22;cap(c,{x,y:500-lift,s:.66,pose:REST(CAPS.cheer,{hop:0}),t});for(let i=0;i<7;i++)zombie(c,{x:x-190+i*63,y:676+(i%2)*16,s:.72,seed:i*5+3,t,time:t,rate:2.5,beat:b,act:'carry',flip:i>3});confetti(c,t);});}},
      {id:'giro',d:2.8,start(){S.fx('rayado',.5);},beats:[[1,()=>S.fx('portal',.9)]],draw(c,u,t){rays(c,640,360,-t*(1+u*4),'#3a1a6a','#5a2f9a');const k=ease(span(t,.9,2));if(k<1){c.save();c.globalAlpha=1-k;record(c,640,370,300,-t*t*14);c.restore();}portal(c,640,370,320,300,t*(1+u*2),k);if(t<1.1){c.save();c.translate(t*500*(t>.7?1:0),0);scratchHand(c);c.restore();}flash(c,span(t,2.6,2.8),'#e6c8ff');}},
      {id:'adios',d:4.6,say:{who:'DJ MORTAJA',text:'La salida, como te prometí. Vuelve cuando quieras… pero sin morirte del todo.',at:.1},beats:[[3.5,()=>fx('jump',.6)],[4,()=>S.fx('brillo',.7)]],draw(c,u,t){const b=pulse(t,150),j=span(t,3.5,4.2);cam(c,{x:680,y:330,z:lerp(1.02,1.22,ease(u))},t,()=>{P.interior(c,t,b,{bar:floor(t*2.5),heat:.8});portal(c,960,250,128,150,t,back(span(t,0,.5))*(1-ease(span(t,4.25,4.55))));dj(c,{x:380,y:478,s:.72,pose:t<3?mix(DJS.talk,DJS.right,.5+.5*sin(t*3)):DJS.up,t,beat:b*.5});P.floorLights(c,t,b);if(j<1){const s=.8*(1-j*.85);cap(c,{x:lerp(760,960,ease(j)),y:lerp(478,280,ease(j))-sin(j*Math.PI)*110,s,rot:j*5,pose:t<2.2?REST(CAPS.wary,{mouth:'grin',brow:.2,flip:0}):t<3.4?REST(CAPS.hey,{guitar:0,hop:0}):CAPS.cheer,t});}P.crowd(c,t,b,{row:0,y:646,act:'cheer'});confetti(c,t);});flash(c,1-abs(t-4.3)*5);}},
      {id:'tunel',d:3.6,start(){S.fx('caida',.35);},draw(c,u,t){c.fillStyle='#160a30';c.fillRect(0,0,W,H);for(let i=0;i<16;i++){const q=1-((i/16+t*.8)%1),r=30+q*q*980,a=t*1.4+i*.4;c.save();c.translate(640+sin(t*2+q*3)*60*(1-q),360+cos(t*1.6+q*3)*40*(1-q));c.rotate(a);const p=[];for(let k=0;k<14;k++){const b=k/14*TAU,d=r*(1+.08*sin(k*3+t*6));p.push([cos(b)*d,sin(b)*d]);}shape(c,p,null,lerp(5,42,q),['#ff4fb0','#7a2fd0','#4dff86','#3cd5ff','#ffe14d'][i%5]);c.restore();}
          // A mitad del túnel Cap va perdiendo el trazo y recuperando los píxeles.
          const f=u<.35?0:u>.72?1:hash(floor(t*13))<(u-.35)/.37?1:0;c.save();c.translate(640+sin(t*2)*50,370+cos(t*1.7)*34);c.rotate(t*2);if(f){c.imageSmoothingEnabled=false;const g=c;g.save();g.scale(4.6,4.6);hero(g,0,24,{act:'air',phase:.5,shadow:false});g.restore();}else cap(c,{x:0,y:150,s:.95,pose:CAPS.scared,t});c.restore();flash(c,span(t,3.3,3.6));}},
      {id:'casa',d:4.8,start(){S.bed(null,1,1.2);fx('land',.8);S.fx('portal',.4);},beats:[[.42,()=>fx('punch',.4)],[3.1,()=>fx('casing',.4)]],say:{who:'CAP',text:'…Esto no lo pongo en el informe.',at:2.5},draw(c,u,t){const k=back(span(t,0,.3))*(1-ease(span(t,.55,.9))),y=lerp(120,FLOOR,min(1,(t/.42)**2));pixel(c,g=>lens(g,{x:300,y:220,z:lerp(1.25,1.55,ease(u)),shake:t>.42&&t<.65?4:0},t,()=>{crypt(g,A);oak(g,A,430,0);light(g,'#8a7a98',.3);hero(g,290,y,t<.42?{act:'air',phase:.8,shadow:false}:t<1.3?{act:'slide',phase:.95}:t<1.9?{act:'crouch',phase:0}:{act:'idle',t,facing:t>2.2&&t<3.4?1:-1});
          // Lo único que volvió con él: las gafas del DJ, todavía en dibujo.
          if(t>2.95){const q=min(1,(t-2.95)/.2);g.save();g.translate(338,FLOOR-5-(1-q)*70-sin(min(1,max(0,(t-3.15)/.25))*Math.PI)*9);g.scale(.1,.1);V.glasses(g,t,0);g.restore();}}));if(k>.01){c.save();const z=lerp(1.25,1.55,ease(u));portal(c,640+(290-300)*z*2,360+(110-220)*z*2,120,46,t,k);c.restore();}flash(c,1-t*3);flash(c,span(t,4.4,4.8),'#000');}}
    ];
  }
  function confetti(c,t){for(let i=0;i<70;i++){const y=((hash(i)*900+t*(150+hash(i+3)*170))%820)-60,x=hash(i+7)*1400-60+sin(t*2+i)*30;c.save();c.translate(x,y);c.rotate(t*3+i);c.fillStyle=['#ff4fb0','#4dff86','#ffe14d','#3cd5ff','#fff'][i%5];c.fillRect(-6,-4*abs(sin(t*5+i))-1,12,8*abs(sin(t*5+i))+2);c.restore();}}

  /** Reproductor. `sound` se queda fuera del dibujo para poder repasar planos sueltos. */
  function create(images,sound){
    let list=[],i=-1,t=0,done=null,name='';const make={first,second,interlude,third};
    const S=sound||{effect(){},fx(){},bed(){},hush(){}};
    function shot(){return list[i];}
    function enter(){const s=shot();t=0;if(!s){const f=done;done=null;name='';f?.();return;}s.fired=new Set();s.start?.();}
    return{
      play(id,end){list=make[id](images,S);name=id;i=0;done=end;enter();},
      get active(){return!!name;},get name(){return name;},get shot(){return shot()?.id;},get time(){return t;},
      get length(){return list.reduce((n,s)=>n+s.d,0);},
      get line(){const s=shot(),q=s?.say;return q&&t>=q.at?{who:q.who,text:q.text,age:t-q.at}:null;},
      update(dt){const s=shot();if(!s)return;t+=dt;for(const [k,b] of (s.beats||[]).entries())if(t>=b[0]&&!s.fired.has(k)){s.fired.add(k);b[1]();}if(t>=s.d){i++;enter();}},
      draw(c){const s=shot();if(!s)return;c.save();s.draw(c,clamp(t/s.d,0,1),t);c.restore();},
      skip(){i=list.length;enter();},
      seek(id,at=0){i=list.findIndex(s=>s.id===id);t=at;shot().fired=new Set();},
      shots:id=>make[id](images||{},S).map(s=>({id:s.id,d:s.d,say:s.say}))
    };
  }
  const api={FILES,create,portal,rays,burst,flash,halftone,confetti,record,pulse,club};
  if(node)module.exports=api;else root.VeladaCine=api;
})(typeof window!=='undefined'?window:globalThis);
