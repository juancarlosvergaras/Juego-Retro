(function(root){
  'use strict';
  // Dibujo de la base militar (base.js): cielo, construcciones, tablero, panoplia, vehículos y gente.
  const B=root.ArcadeBase,{FLOOR,CORK,RACK,S,BODY,PAD,at,up}=B;
  const FILES={base:'assets/worlds/base-militar.webp',sky:'assets/worlds/base-cielo.webp',soldier:'assets/sprites/soldado-v2.png',walk:'assets/sprites/soldado-pasos-v3.png',slide:'assets/sprites/soldado-deslizamiento-v1.png',climb:'assets/sprites/soldado-escalada-v2.png',
    crouch:'assets/sprites/soldado-agachado-pasos-v1.png',melee:'assets/sprites/soldado-cuchillo-hacha-v1.png',worker:'assets/sprites/trabajadores-descanso-huida-v3.png',police:'assets/sprites/nueva-york-policias-soldados-v1.png',march:'assets/sprites/tropa-marcha-nueva-york.webp',
    heli:'assets/sprites/helicoptero-piezas-v1.webp',jeep:'assets/sprites/jeep-llegada-v1.png',powers:'assets/sprites/poderes-v1.png'};
  const images={};
  const ok=img=>img&&(img.naturalWidth>0||img.width>0);
  // Cuadrícula de cada hoja y tamaño en pantalla: columnas, filas y alto de la figura.
  const CAST={worker:[4,4,74],police:[4,4,78],march:[8,4,78]};
  let trimmed=null;
  function load(){
    return Promise.all(Object.entries(FILES).map(([k,src])=>new Promise((done,fail)=>{const img=new root.Image();img.onload=()=>{images[k]=img;done();};img.onerror=()=>fail(Error(src));img.src=src;}))).then(()=>{
      // Las hojas antiguas traen cada figura a su aire: se mide una vez dónde está dentro de su celda.
      trimmed={};for(const k in CAST){const [cols,rows]=CAST[k],img=images[k],w=Math.floor(img.width/cols),h=Math.floor(img.height/rows),o=root.document.createElement('canvas');o.width=img.width;o.height=img.height;const c=o.getContext('2d',{willReadFrequently:true});c.drawImage(img,0,0);trimmed[k]=[];
        for(let r=0;r<rows;r++){const line=[];for(let f=0;f<cols;f++){const d=c.getImageData(f*w,r*h,w,h).data;let x0=w,x1=0,y0=h,y1=0;for(let y=0;y<h;y+=2)for(let x=0;x<w;x+=2)if(d[(y*w+x)*4+3]>90){if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;}line.push([f*w+x0,r*h+y0,x1-x0+2,y1-y0+2]);}trimmed[k].push(line);}}
      root.ArcadePowerSprites?.setSpriteSheet(images.powers);return true;});
  }
  function person(c,kind,row,frame,x,y,facing){
    const f=trimmed[kind][row][frame],k=CAST[kind][2]/Math.max(...trimmed[kind][row].map(q=>q[3]));
    c.save();c.translate(Math.round(x),Math.round(y));c.scale(facing<0?-1:1,1);c.drawImage(images[kind],...f,-f[2]*k/2,-f[3]*k,f[2]*k,f[3]*k);c.restore();
  }
  function shadow(c,x,y,w){c.fillStyle='rgba(12,9,20,.45)';c.beginPath();c.ellipse(x,y+1,w,3.4,0,0,7);c.fill();}
  function halo(c,x,y,r,color,a){const g=c.createRadialGradient(x,y,1,x,y,r);g.addColorStop(0,'rgba('+color+','+a+')');g.addColorStop(.35,'rgba('+color+','+a*.34+')');g.addColorStop(1,'rgba('+color+',0)');c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);}
  function sign(c,x,y,text,tone='#ffe3a0'){
    c.font='bold 13px monospace';c.textAlign='center';c.textBaseline='middle';const w=Math.round(c.measureText(text).width/2)+12;
    c.fillStyle='#15131c';c.fillRect(x-w-2,y-12,w*2+4,24);c.fillStyle='#3a4330';c.fillRect(x-w,y-10,w*2,20);c.fillStyle='#5b6748';c.fillRect(x-w,y-10,w*2,2);c.fillStyle='#262c20';c.fillRect(x-w,y+8,w*2,2);
    for(const s of [-1,1]){c.fillStyle='#c9b98a';c.fillRect(x+s*(w-4)-1,y-1,2,2);}
    c.fillStyle='#14160f';c.fillText(text,x+1,y+2);c.fillStyle=tone;c.fillText(text,x,y+1);c.textAlign='start';c.textBaseline='alphabetic';
  }
  // Las fichas de verdad, en pequeño: las completadas, tachadas.
  const thumbs={};
  function thumb(src){if(!thumbs[src]){const img=thumbs[src]=new root.Image();img.src=src;}return thumbs[src];}
  function cover(c,img,x,y,w,h){if(!ok(img))return false;const k=Math.max(w/img.width,h/img.height),sw=w/k,sh=h/k;c.drawImage(img,(img.width-sw)/2,(img.height-sh)*.62,sw,sh,x,y,w,h);return true;}
  // Bandera de la base: una tela con su dobladillo y su estrella que ondea por columnas, con luz en cada pliegue.
  let cloth=null;
  function weave(){
    const o=root.document.createElement('canvas');o.width=58;o.height=36;const q=o.getContext('2d');q.fillStyle='#5d6b3c';q.fillRect(0,0,58,36);q.fillStyle='#b98f3e';q.fillRect(0,25,58,6);q.fillStyle='#4d5932';
    for(let y=0;y<36;y+=2)for(let x=(y/2)%2*2;x<58;x+=4)q.fillRect(x,y,2,1);
    q.fillStyle='#e9dfc0';q.beginPath();for(let i=0;i<10;i++){const a=-Math.PI/2+i*Math.PI/5,k=i%2?3.7:9;q.lineTo(25+Math.cos(a)*k,13.5+Math.sin(a)*k);}q.fill();
    q.fillStyle='rgba(30,28,16,.5)';q.fillRect(0,0,3,36);q.fillRect(0,0,58,1);q.fillRect(0,35,58,1);
    // Borde deshilachado y un par de agujeros: lleva tiempo ahí arriba.
    for(let y=0;y<36;y++)q.clearRect(58-[1,3,2,5,2,1,4,2,6,3][(y*7)%10],y,8,1);q.clearRect(45,20,3,2);q.clearRect(46,22,1,2);return o;
  }
  function flag(c,x,y,time){
    cloth=cloth||weave();const drop=u=>Math.sin(time*4.2-u*.17)*u*.075+Math.sin(time*2.3-u*.09)*u*.05+u*.045;
    for(let u=0;u<58;u++){const d=drop(u),slope=drop(u+2)-drop(u-1),px=x+u*.86,h=36-u*.03;
      c.drawImage(cloth,u,0,1,36,px,y+d,1.4,h);c.fillStyle=slope>0?'rgba(12,10,24,'+Math.min(.5,slope*1.1).toFixed(2)+')':'rgba(255,226,170,'+Math.min(.36,-slope*1).toFixed(2)+')';if(u<52)c.fillRect(px,y+d,1.4,h);}
  }
  // Humo del barracón: una sola columna de volutas que se abre y se deshace al subir.
  function smoke(c,x,y,time){
    const g=c.createLinearGradient(0,y,0,y-54);g.addColorStop(0,'rgba(226,208,206,0)');g.addColorStop(.14,'rgba(226,208,206,.42)');g.addColorStop(1,'rgba(226,208,206,0)');c.fillStyle=g;c.beginPath();
    for(let i=0;i<11;i++){const k=(time*.13+i/11)%1,r=2.4+k*8,px=x+Math.sin(time*.8+k*5)*k*6+k*k*24,py=y-k*50;c.moveTo(px+r,py);c.arc(px,py,r,0,7);}c.fill('nonzero');
  }
  function posters(c,board,time){
    board.list.forEach((m,i)=>{
      const x=CORK.x+(i%CORK.cols)*CORK.w,y=CORK.y+Math.floor(i/CORK.cols)*CORK.h,tilt=((i*37)%7-3)*.012;
      if(!m.open){c.fillStyle='rgba(54,34,24,.55)';c.fillRect(Math.round(x+17*S),Math.round(y+6*S),2,2);return;}
      c.save();c.translate(x+18*S,y+28*S);c.scale(S,S);c.rotate(tilt);c.fillStyle='rgba(30,18,14,.45)';c.fillRect(-16,-23,35,50);c.fillStyle='#e6dabd';c.fillRect(-18,-25,35,50);c.fillStyle='#f6eed6';c.fillRect(-18,-25,35,1);
      c.fillStyle='#4a4036';c.fillRect(-15,-19,29,22);cover(c,thumb(m.card.art),-15,-19,29,22);
      c.fillStyle='#5b4b3c';c.fillRect(-14,7,27,2);c.fillRect(-14,11,22,2);c.fillRect(-14,15,25,2);c.fillRect(-14,19,13,2);
      if(m.done){for(const [w,tone] of [[5,'rgba(70,14,12,.55)'],[3,'#c8322a']]){c.strokeStyle=tone;c.lineWidth=w;c.beginPath();c.moveTo(-15,-21);c.lineTo(14,21);c.moveTo(14,-20);c.lineTo(-15,20);c.stroke();}}
      c.fillStyle=m.special?'#e3b545':m.done?'#8a8f98':'#d2453a';c.beginPath();c.arc(0,-23,3,0,7);c.fill();c.fillStyle='rgba(255,255,255,.7)';c.fillRect(-1,-25,1,1);
      c.restore();
    });
  }
  function rack(c,inventory,open){
    RACK.slots.forEach((slot,i)=>{const x=RACK.x+i*RACK.step,y=RACK.y;
      c.save();if(!inventory.owned.includes(slot)&&!open(slot)){c.globalAlpha=.3;c.filter='brightness(0)';}else if(!inventory.owned.includes(slot))c.globalAlpha=.62;
      c.translate(x,y);c.scale(S,S);root.ArcadeWeaponRenderer?.pickup(c,slot,0,0);c.restore();});
  }
  function crowd(c,s,behind){
    for(const n of s.people){
      if(!!n.behind!==behind)continue;
      const slow=Math.floor(s.time*1.4+n.x*.01)%4,frame=n.art==='march'?n.walk?Math.floor(n.step/7)%8:[3,3,3,4][slow]:n.art==='police'?0:slow;
      const bob=n.walk?0:Math.sin(s.time*1.9+n.x)*.6;
      if(n.behind){c.save();c.beginPath();c.rect(n.x-70,0,140,n.behind);c.clip();person(c,n.art,n.row,frame,n.x,FLOOR-4+bob,n.face);c.restore();continue;}
      shadow(c,n.x,FLOOR,21);person(c,n.art,n.row,frame,n.x,FLOOR+1,n.face);
      if(n.pair){shadow(c,n.pair,FLOOR,21);person(c,n.art,n.row,(frame+2)%4,n.pair,FLOOR+1,-1);}
    }
  }
  /** Una escena entera. `v`: {camera,w,h,player,mode,stats,powers,board,inventory,unlocked,target,busy} */
  function draw(c,s,v){
    const {camera,w,h}=v,x=Math.round(camera.x);c.imageSmoothingEnabled=false;c.fillStyle='#241f38';c.fillRect(0,0,w,h);
    const top=h-B.HEIGHT;
    // El cielo se mueve despacio y cubre el alto que haga falta.
    const low=top+FLOOR+18,tall=Math.max(1,low/400);c.drawImage(images.sky,-Math.round(x*.36),low-Math.round(400*tall),Math.round(1500*Math.max(1,tall*.8)),Math.round(400*tall));
    c.save();c.translate(-x,top);
    c.drawImage(images.base,x,0,w,B.HEIGHT,x,0,w,B.HEIGHT);
    smoke(c,at('barracks',74),up(200),s.time);flag(c,at('barracks',299),up(224),s.time);
    crowd(c,s,true);
    // Encima de quien atiende van el mostrador y lo que hay sobre él.
    for(const [piece,x0,x1,y] of [['workshop',218,366,54],['armory',30,390,56]]){const bx=Math.round(at(piece,x0)),bw=Math.round((x1-x0)*S),by=Math.round(up(y));c.drawImage(images.base,bx,by,bw,FLOOR-by,bx,by,bw,FLOOR-by);}
    posters(c,v.board,s.time);rack(c,v.inventory,v.unlocked);
    sign(c,at('barracks',162),up(112),'BARRACÓN');sign(c,at('workshop',200),up(166),'TIENDA DE MEJORAS');sign(c,at('board',196),up(214),'MISIONES');sign(c,at('armory',209),up(163),'ARMERÍA','#ffcf7a');
    // El helicóptero, siempre listo en la pista.
    shadow(c,PAD,FLOOR+5,186);root.ArcadeHelicopter.draw(c,images.heli,PAD,FLOOR+10,.95,s.time*.34,{anchor:[252,211],door:1});
    crowd(c,s,false);
    // Cap se pinta a la misma escala que la gente, creciendo desde los pies.
    c.save();c.translate(v.player.x,FLOOR);c.scale(BODY,BODY);c.translate(-v.player.x,-FLOOR);root.ArcadeMissionKit.drawShooter(c,v.player,v.mode,v.stats,images,v.powers,B.PLATFORMS);c.restore();
    // Luz de las lámparas, las ventanas y el foco de la torre.
    c.save();c.globalCompositeOperation='screen';const f=.9+.1*Math.sin(s.time*7.3)*Math.sin(s.time*2.1);
    for(const lx of [124,268])halo(c,at('board',lx),up(186),96,'255,206,130',.42*f);for(const lx of [82,256])halo(c,at('barracks',lx),up(54),56,'255,176,88',.3);
    halo(c,at('workshop',280),up(96),104,'255,190,120',.24);halo(c,at('armory',209),up(92),136,'255,196,120',.3*f);
    const lx=at('tower',121),ly=up(238),sweep=Math.sin(s.time*.35)*70;halo(c,lx,ly,72,'255,236,190',.5);const g=c.createLinearGradient(lx,ly,lx+120+sweep,FLOOR);g.addColorStop(0,'rgba(255,238,196,.3)');g.addColorStop(1,'rgba(255,238,196,0)');c.fillStyle=g;c.beginPath();c.moveTo(lx-2,ly-5);c.lineTo(lx+60+sweep,FLOOR);c.lineTo(lx+196+sweep,FLOOR);c.lineTo(lx+2,ly+5);c.fill();c.restore();
    if(v.target&&!v.busy){
      // Bajo los pies: así no tapa las fichas ni las armas.
      c.save();c.translate(v.player.x,FLOOR+34);c.scale(.8,.8);root.ArcadeKeyPrompt?.draw(c,{x:0,y:80,h:46},s.time,v.target.label);c.restore();}
    c.restore();
  }
  root.ArcadeBaseRenderer={FILES,images,load,draw,cover,thumb,halo,person};
})(typeof window!=='undefined'?window:globalThis);
