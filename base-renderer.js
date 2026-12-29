(function(root){
  'use strict';
  // Dibujo de la base militar (base.js): cielo, construcciones, tablero, panoplia, vehículos y gente.
  const B=root.ArcadeBase,{FLOOR,CORK,RACK,BODY,PAD,HQ,ARM,QUAY,ROOM}=B;
  const FILES={base:'assets/worlds/base-militar.webp',room:'assets/worlds/base-cuartel.webp',sky:'assets/worlds/base-cielo.webp',far:'assets/worlds/base-lejos.webp',boats:'assets/sprites/base-barcos.webp',soldier:'assets/sprites/soldado-v2.png',walk:'assets/sprites/soldado-pasos-v3.png',slide:'assets/sprites/soldado-deslizamiento-v1.png',climb:'assets/sprites/soldado-escalada-v2.png',
    crouch:'assets/sprites/soldado-agachado-pasos-v1.png',melee:'assets/sprites/soldado-cuerpo-a-cuerpo-v2.webp',worker:'assets/sprites/trabajadores-descanso-huida-v3.png',mora:'assets/sprites/armero-base-5.webp',police:'assets/sprites/nueva-york-policias-soldados-v1.png',march:'assets/sprites/tropa-marcha-nueva-york.webp',
    heli:'assets/sprites/helicoptero-piezas-v1.webp',jeep:'assets/sprites/jeep-llegada-v1.png',powers:'assets/sprites/poderes-v1.png',salute:'assets/sprites/cine-cap-saludo-12.webp'};
  const images={};
  const ok=img=>img&&(img.naturalWidth>0||img.width>0);
  // Cuadrícula de cada hoja y tamaño en pantalla: columnas, filas y alto de la figura.
  const CAST={mora:[4,1,69],worker:[4,4,69],police:[4,4,70],march:[8,4,70]};
  // Eje de la cabeza del sargento en cada postura: al cambiar de gesto se mueven los brazos, no la cabeza.
  const AXIS={mora:[173,155,146,129]};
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
    c.save();c.translate(Math.round(x),Math.round(y));c.scale(facing<0?-1:1,1);const cell=images[kind].width/CAST[kind][0],left=AXIS[kind]?f[0]-frame*cell-AXIS[kind][frame]:-f[2]/2;c.drawImage(images[kind],...f,left*k,-f[3]*k,f[2]*k,f[3]*k);c.restore();
  }
  // Reposo de Cap en la base: respira, descansa el peso, se ajusta el casco, se mira las manos y echa un vistazo atrás.
  // [segundos, qué hace]; el ciclo no se repite igual porque cada vuelta empieza en un gesto distinto.
  const REST=[[3.4,'calm'],[2.2,'helmet'],[2.6,'calm'],[2.4,'hands'],[2.8,'calm'],[2.6,'back'],[2.2,'shift']],RESTS=REST.reduce((n,a)=>n+a[0],0);
  function resting(p){return p.grounded&&Math.abs(p.vx)<=15&&!p.jetpack&&!(p.landing>0)&&!p.transform&&(!p.form||p.form==='soldier')&&(p.idleTime||0)>.18;}
  function rest(c,p){
    const F=root.SOLDIER_V2_FRAMES;if(!F||!images.soldier)return false;let t=((p.idleTime||0)-.18)%RESTS,act='calm',left=0;for(const [long,id] of REST){if(t<long){act=id;left=long;break;}t-=long;}
    const u=t/left,k=46/145,breath=Math.sin((p.idleTime||0)*2.5),hold=(a,b)=>Math.max(0,Math.min(1,Math.min((u-a)/.16,(b-u)/.16)));
    const back=act==='back'?hold(.08,.94):0,face=(p.facing||1)*(back>.5?-1:1),lean=act==='shift'?Math.sin(u*Math.PI*2)*1.3:Math.sin((p.idleTime||0)*.7)*.45;
    c.save();c.translate(p.x,p.y);c.fillStyle='rgba(12,9,20,.4)';c.beginPath();c.ellipse(0,1,15,2.4,0,0,7);c.fill();c.scale(face,1);
    let img=images.soldier,f=F[0][0],anchor=f[2]/2;
    if(act==='helmet'&&images.salute){const n=Math.round(hold(.04,.96)*11);img=images.salute;f=[n*144,10,144,144];anchor=62;}
    else if(act==='hands')f=F[0][[0,1,5,5,1,0][Math.min(5,Math.floor(u*6))]],anchor=f[2]/2;
    else if(act==='calm')f=F[0][u>.42&&u<.62?4:0],anchor=f[2]/2;
    // Las botas no se mueven; del cinturón para arriba el pecho sube y baja, y la cabeza llega un poco después.
    const legs=Math.round(f[3]*.3),chest=Math.round(f[3]*.36),head=f[3]-legs-chest,lift=.55+.55*breath,nod=.3+.45*Math.sin((p.idleTime||0)*2.5-.7);
    c.drawImage(img,f[0],f[1]+head+chest,f[2],legs,-anchor*k,-legs*k,f[2]*k,legs*k);
    c.drawImage(img,f[0],f[1]+head,f[2],chest+2,-anchor*k+lean*.6,-(legs+chest)*k-lift,f[2]*k,(chest+2)*k+lift);
    c.drawImage(img,f[0],f[1],f[2],head+1,-anchor*k+lean,-f[3]*k-lift-nod,f[2]*k,(head+1)*k+nod*.5);
    c.restore();return true;
  }
  function shadow(c,x,y,w){c.fillStyle='rgba(12,9,20,.45)';c.beginPath();c.ellipse(x,y+1,w,3.4,0,0,7);c.fill();}
  function halo(c,x,y,r,color,a){const g=c.createRadialGradient(x,y,1,x,y,r);g.addColorStop(0,'rgba('+color+','+a+')');g.addColorStop(.35,'rgba('+color+','+a*.34+')');g.addColorStop(1,'rgba('+color+',0)');c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);}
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
  // Humo de la chimenea del cuartel: una sola columna de volutas que se abre y se deshace al subir.
  function smoke(c,x,y,time){
    const g=c.createLinearGradient(0,y,0,y-54);g.addColorStop(0,'rgba(226,208,206,0)');g.addColorStop(.14,'rgba(226,208,206,.42)');g.addColorStop(1,'rgba(226,208,206,0)');c.fillStyle=g;c.beginPath();
    for(let i=0;i<11;i++){const k=(time*.13+i/11)%1,r=2.4+k*8,px=x+Math.sin(time*.8+k*5)*k*6+k*k*24,py=y-k*50;c.moveTo(px+r,py);c.arc(px,py,r,0,7);}c.fill('nonzero');
  }
  function posters(c,board){
    // Con pocos encargos las fotos se cuelgan grandes; según llegan más, se aprietan.
    const wide=CORK.cols*CORK.w,high=CORK.h*2,n=board.open.length,[cols,k]=n<=3?[3,2]:n<=5?[5,1.5]:n<=10?[5,1.18]:[CORK.cols,1.12],rows=Math.ceil(n/cols);
    board.open.forEach((m,i)=>{
      const x=CORK.x+(i%cols+.5)*wide/cols,y=CORK.y+(Math.floor(i/cols)+.5)*high/rows-1,tilt=((i*37)%7-3)*.014;
      c.save();c.translate(Math.round(x),Math.round(y));c.rotate(tilt);c.scale(k,k);c.fillStyle='rgba(30,18,14,.5)';c.fillRect(-13,-20,29,45);c.fillStyle='#e2d6b8';c.fillRect(-15,-22,29,45);c.fillStyle='#f6eed6';c.fillRect(-15,-22,29,1);
      c.fillStyle='#4a4036';c.fillRect(-13,-20,25,28);cover(c,thumb(m.card.art),-13,-20,25,28);
      c.fillStyle='#6b3a30';c.fillRect(-11,12,20,2);c.fillStyle='#5b4b3c';c.fillRect(-11,16,14,2);
      if(m.done){for(const [w,tone] of [[4,'rgba(70,14,12,.55)'],[2,'#c8322a']]){c.strokeStyle=tone;c.lineWidth=w;c.beginPath();c.moveTo(-12,-18);c.lineTo(11,19);c.moveTo(11,-17);c.lineTo(-12,18);c.stroke();}}
      c.fillStyle='#1a1216';c.fillRect(-2,-24,5,5);c.fillStyle=m.special?'#e3b545':m.done?'#8a8f98':'#d2453a';c.fillRect(-1,-24,3,3);c.fillStyle='#fff2dc';c.fillRect(-1,-24,1,1);
      c.restore();
    });
  }
  function rack(c,inventory,open){
    RACK.forEach(({slot,x,y})=>{const mine=inventory.owned.includes(slot);
      c.save();for(const dx of [-5,5]){c.fillStyle='#1a1418';c.fillRect(x+dx,y+2,2,4);c.fillStyle='#b59a6a';c.fillRect(x+dx,y+2,1,3);}
      if(!mine&&!open(slot)){c.globalAlpha=.42;c.filter='brightness(0)';}else if(!mine)c.globalAlpha=.7;
      c.translate(x,y);c.scale(.62,.62);root.ArcadeWeaponRenderer?.pickup(c,slot,0,0);c.restore();});
  }
  // El armero atiende: espera, enseña el género, cuenta con las dos manos y señala la pared.
  const ACT=[[3.2,0],[1.1,1],[.7,2],[1,1],[2.6,0],[1.5,3],[.6,1]],ACTS=ACT.reduce((n,a)=>n+a[0],0);
  function gesture(time){let t=time%ACTS;for(const [long,frame] of ACT){if(t<long)return frame;t-=long;}return 0;}
  function crowd(c,s){
    for(const n of s.people){
      // Quien atiende la armería se pinta una sola vez, en outside(), entre la pared y el mostrador.
      if(n.behind||n.place!==s.place)continue;
      const slow=Math.floor(s.time*1.4+n.x*.01)%4,frame=n.art==='march'?n.walk?Math.floor(n.step/7)%8:[3,3,3,4][slow]:n.art==='police'?0:slow;
      const bob=n.walk?0:Math.sin(s.time*1.9+n.x)*.6;
      shadow(c,n.x,FLOOR,21);person(c,n.art,n.row,frame,n.x,FLOOR+1,n.face);
      if(n.pair){shadow(c,n.pair,FLOOR,21);person(c,n.art,n.row,(frame+2)%4,n.pair,FLOOR+1,-1);}
    }
  }
  // Mar del puerto: franjas que se desplazan, reflejos del atardecer y de los faroles, y espuma en los pilotes.
  const SEA=262,SHORE=748; // la orilla lejana queda detrás de los contenedores y del cuartel
  function sea(c,x,w,time,near){
    const EDGE=near?QUAY+8:SHORE,y0=near?334:SEA,y1=near?B.HEIGHT:334,g=c.createLinearGradient(0,y0,0,y1);
    if(near){g.addColorStop(0,'#3a3a52');g.addColorStop(1,'#1c1b2a');}else{g.addColorStop(0,'#b98672');g.addColorStop(.35,'#7c6270');g.addColorStop(1,'#46435c');}
    const a=Math.max(0,x),b=Math.min(EDGE,x+w);if(b<=a)return;c.fillStyle=g;c.fillRect(a,y0,b-a,y1-y0);
    // Al fondo, el agua se junta con la orilla de la ciudad en una franja de bruma y pilotes, sin un corte a cuchillo.
    if(!near){for(let i=0;i<7;i++){c.fillStyle='rgba(196,150,136,'+(.34-i*.045).toFixed(3)+')';c.fillRect(a,y0-7+i*2,b-a,2);}for(let q=Math.floor(a/23)*23;q<b;q+=23){const hh=3+(q*7%5+5)%5;c.fillStyle='rgba(60,46,66,.8)';c.fillRect(Math.max(a,q),y0-hh,Math.min(9+(q*13%11+11)%11,b-q),hh+1);}}
    for(let i=0;i<(near?70:110);i++){const v=(i*.618)%1,y=y0+Math.pow(v,near?1:1.6)*(y1-y0),size=near?26:4+v*20,px=((i*137.5+time*(near?14:5+v*7)*(i%2?1:-.6))%(EDGE+80)+EDGE+80)%(EDGE+80)-40,wob=.5+.5*Math.sin(time*1.7+i*2.1);if(px>b||px+size<a)continue;
      c.fillStyle=(i%3?'rgba(236,176,134,':'rgba(24,22,40,')+((near?.16:.3)*wob).toFixed(2)+')';const q=Math.max(a,px);c.fillRect(Math.round(q),Math.round(y),Math.min(Math.round(size),b-Math.round(q)),1+(v>.6||near?1:0));}
    if(near)for(let i=0;i<11;i++){const px=26+i*58,r=8+2*Math.sin(time*2+i);if(px<a-20||px>b+20)continue;c.fillStyle='rgba(222,206,196,.42)';c.fillRect(Math.round(px-r),352+Math.round(Math.sin(time*2.2+i)),Math.round(r*2),1);c.fillStyle='rgba(222,206,196,.2)';c.fillRect(Math.round(px-r*1.5),355+Math.round(Math.sin(time*1.8+i)),Math.round(r*3),1);}
    // Espuma que lame las peñas de la orilla.
    if(near)for(let i=0;i<16;i++){const t=(time*.5+i*.231)%1,py=338+i*4,edge=QUAY+2-(py-331)*.52,r=5+i%4*3;c.fillStyle='rgba(228,216,206,'+(.5*Math.sin(t*Math.PI)).toFixed(2)+')';c.fillRect(Math.round(edge-r-4+t*6),py,Math.round(r+3),1);}
  }
  // Recortes de base-barcos.webp y su línea de flotación.
  const BOATS={patrullera:[0,0,300,160],remolcador:[300,10,220,150],neumatica:[520,100,150,60]};
  function boat(c,name,x,y,time,flip=1){
    const [sx,sy,w,h]=BOATS[name],roll=Math.sin(time*.9+x)*.012,up=Math.sin(time*1.25+x*.3)*1.8;c.save();c.translate(Math.round(x),y+up);c.rotate(roll);c.scale(flip,1);c.drawImage(images.boats,sx,sy,w,h,-w/2,-h+12,w,h);c.restore();
    c.fillStyle='rgba(20,18,34,.42)';c.fillRect(Math.round(x-w*.42),y-3,Math.round(w*.84),3);for(let i=0;i<7;i++){const t=(time*.5+i*.3)%1;c.fillStyle='rgba(232,212,200,'+(.4*(1-t)).toFixed(2)+')';c.fillRect(Math.round(x-w*.42+i*w*.13-t*8),y-1+(i%2),Math.round(9+t*9),1);}
  }
  function gulls(c,x,w,time){for(let i=0;i<6;i++){const px=((i*211+time*(15+i*2))%1100)-120,y=66+i*17+Math.sin(time*.8+i)*12,f=Math.sin(time*(5+i%3)+i*2);if(px<x-10||px>x+w+10)continue;c.fillStyle='#2a2433';const q=Math.round(f*3);c.fillRect(Math.round(px)-1,Math.round(y),3,2);for(const d of [-1,1]){c.fillRect(Math.round(px+d*3)-1,Math.round(y)-Math.max(0,q),3,1);c.fillRect(Math.round(px+d*6)-1,Math.round(y)-q,3,1);}}}
  // Lumbre en un bidón: lenguas que suben por píxeles, brasas y humo.
  function fire(c,x,y,time){
    c.fillStyle='#17131a';c.fillRect(x-10,y-25,20,26);c.fillStyle='#54433b';c.fillRect(x-9,y-24,18,24);c.fillStyle='#7c5a46';c.fillRect(x-9,y-24,4,24);c.fillStyle='#2d2527';for(const q of [-17,-8])c.fillRect(x-9,y+q,18,1);for(let i=0;i<5;i++){c.fillStyle=i%2?'#ffb04a':'#e8622c';c.fillRect(x-6+i*3,y-6-(i%2)*7,2,3);}
    for(let i=0;i<26;i++){const t=(time*1.5+i*.379)%1,px=x-7+((i*53)%14)+Math.sin(time*6+i)*2*t,py=y-24-t*t*22*(.6+((i*31)%10)/16),r=t<.3?3:t<.65?2:1;c.fillStyle=t<.3?'#ffe08a':t<.6?'#f79a3c':'#c8452c';c.fillRect(Math.round(px*(1-t)+x*t),Math.round(py),r,r+1);}
    for(let i=0;i<6;i++){const t=(time*.45+i*.17)%1;c.fillStyle='rgba(255,170,90,'+(1-t).toFixed(2)+')';c.fillRect(Math.round(x+Math.sin(time*2+i*2)*8*t),Math.round(y-34-t*46),1,1);}
  }
  // Columna de humo lejana sobre la ciudad: volutas grandes que ruedan y se inclinan con el viento.
  function plume(c,x,y,time){for(let i=26;i>=0;i--){const t=((time*.012+i/27)%1),r=9+t*46,px=x+t*t*150+Math.sin(i*2.4+time*.1)*10*t,py=y-t*205;c.fillStyle='rgba('+[58+t*34,50+t*30,68+t*24].map(Math.round).join()+','+(.62*(1-t)*Math.min(1,t*9)).toFixed(3)+')';c.beginPath();c.arc(px,py,r,0,7);c.fill();c.fillStyle='rgba(176,122,110,'+(.13*(1-t)*Math.min(1,t*9)).toFixed(3)+')';c.beginPath();c.arc(px-r*.2,py+r*.25,r*.72,0,7);c.fill();}}
  function outside(c,s,v,x,w,top){
    c.drawImage(images.sky,-Math.round((x*.14)%700),-0,1400,400);if(w>700)c.drawImage(images.sky,1400-Math.round((x*.14)%700),0,1400,400);
    plume(c,900-x*.3,250,s.time);c.drawImage(images.far,-Math.round(x*.42)-40,0);
    c.save();c.translate(-x,0);
    if(x<SHORE){sea(c,x,w,s.time,false);boat(c,'patrullera',160,309,s.time);boat(c,'remolcador',432,310,s.time+3);sea(c,x,w,s.time,true);}
    c.drawImage(images.base,Math.max(0,x),0,w,B.HEIGHT,Math.max(0,x),0,w,B.HEIGHT);
    if(x<QUAY)boat(c,'neumatica',318,392,s.time+1);
    smoke(c,HQ-104,42,s.time);c.fillStyle='#15121a';c.fillRect(HQ+22,20,4,54);c.fillStyle='#9a948c';c.fillRect(HQ+23,20,1,54);c.fillStyle='#e0b85a';c.fillRect(HQ+22,17,4,4);flag(c,HQ+26,23,s.time);
    gulls(c,x,w,s.time);
    // Encima de quien atiende van el mostrador y lo que hay sobre él; las armas cuelgan detrás.
    rack(c,v.inventory,v.unlocked);{const m=s.people.find(n=>n.id==='mora');if(m){c.save();c.beginPath();c.rect(m.x-60,0,120,m.behind);c.clip();person(c,m.art,m.row,gesture(s.time),m.x,m.foot+Math.sin(s.time*1.9)*.6,m.face);c.restore();}}
    {const y=B.BAR,h=306-y;c.drawImage(images.base,ARM-60,y,166,h,ARM-60,y,166,h);}
    shadow(c,PAD,FLOOR+4,186);root.ArcadeHelicopter.draw(c,images.heli,PAD,FLOOR+8,.95,s.time*.34,{anchor:[252,211],door:1});
    fire(c,1134,312,s.time);crowd(c,s);
  }
  // La puerta de la sala: por las rendijas entra la luz de fuera y el farol rojo respira. Se nota que por ahí se sale.
  function leaving(c,time){
    const a=.62+.2*Math.sin(time*2.1),x=74,y=300,g=c.createLinearGradient(0,y-4,0,y+34);
    halo(c,x,y-52,92,'255,214,150',.34*a);halo(c,x,y-117,34,'255,120,70',.75*a);
    c.fillStyle='rgba(255,226,168,'+(.62*a).toFixed(2)+')';c.fillRect(x-30,y-98,2,98);c.fillRect(x+27,y-98,2,98);c.fillRect(x-30,y-100,59,2);
    c.fillStyle='rgba(255,206,136,'+(.16*a).toFixed(2)+')';c.fillRect(x-27,y-97,54,97);
    g.addColorStop(0,'rgba(255,220,156,'+(.5*a).toFixed(2)+')');g.addColorStop(1,'rgba(255,220,156,0)');c.fillStyle=g;c.beginPath();c.moveTo(x-28,y);c.lineTo(x+28,y);c.lineTo(x+66,y+34);c.lineTo(x-46,y+34);c.fill();
  }
  function inside(c,s,v,x){
    c.fillStyle='#100c12';c.fillRect(0,0,v.w,B.HEIGHT);c.save();c.translate(-x,0);c.drawImage(images.room,0,0);posters(c,v.board);crowd(c,s);
  }
  /** Una escena entera. `v`: {camera,w,h,player,mode,stats,powers,board,inventory,unlocked,target,busy} */
  function draw(c,s,v){
    const {camera,w,h}=v,x=Math.round(camera.x),top=h-B.HEIGHT,room=s.place==='cuartel';c.imageSmoothingEnabled=false;c.fillStyle=room?'#100c12':'#34324a';c.fillRect(0,0,w,h);
    c.save();c.translate(0,top);(room?inside:outside)(c,s,v,x,w,top);
    // Cap se pinta a la misma escala que la gente, creciendo desde los pies.
    c.save();c.translate(v.player.x,FLOOR);c.scale(BODY,BODY);c.translate(-v.player.x,-FLOOR);if(!(resting(v.player)&&rest(c,v.player)))root.ArcadeMissionKit.drawShooter(c,v.player,v.mode,v.stats,images,v.powers,B.PLACES[s.place].platforms);c.restore();
    c.save();c.globalCompositeOperation='screen';const f=.88+.12*Math.sin(s.time*7.3)*Math.sin(s.time*2.1);
    if(room){for(const lx of [B.BOARD-86,B.BOARD+86])halo(c,lx,108,110,'255,206,130',.34*f);leaving(c,s.time);halo(c,132,276,74,'255,132,58',.4+.16*Math.sin(s.time*11)*Math.sin(s.time*3.7));halo(c,617,226,56,'255,214,140',.34);
      for(let i=0;i<16;i++){const t=(s.time*.03+i*.173)%1;c.fillStyle='rgba(255,226,170,'+(.34*Math.sin(t*Math.PI)).toFixed(2)+')';c.fillRect(Math.round(B.BOARD-150+(i*61)%300+Math.sin(s.time*.5+i)*8),Math.round(120+t*170),1,1);}}
    else{for(const [lx,ly,r] of [[HQ-56,212,66],[HQ+56,212,66],[210,178,72],[456,178,72]])halo(c,lx,ly,r,'255,190,110',.42*f);halo(c,ARM+22,218,72,'255,190,110',.3*f);halo(c,1134,282,92,'255,140,60',.4+.14*Math.sin(s.time*9)*Math.sin(s.time*3.1));
      for(const lx of [-168,-108,110])halo(c,HQ+lx,226,44,'255,176,88',.18);
      const lx=1806,ly=66,sweep=Math.sin(s.time*.35)*90,g=c.createLinearGradient(lx,ly,lx-150+sweep,FLOOR);g.addColorStop(0,'rgba(255,238,196,.26)');g.addColorStop(1,'rgba(255,238,196,0)');halo(c,lx,ly,60,'255,236,190',.5);c.fillStyle=g;c.beginPath();c.moveTo(lx-3,ly-4);c.lineTo(lx-220+sweep,FLOOR);c.lineTo(lx-70+sweep,FLOOR);c.lineTo(lx+3,ly+4);c.fill();}
    c.restore();
    if(v.target&&!v.busy&&!s.pass){
      // Bajo los pies: así no tapa las fichas ni las armas.
      c.save();c.translate(v.player.x,FLOOR+38);c.scale(.86,.86);root.ArcadeKeyPrompt?.draw(c,{x:0,y:80,h:46},s.time,v.target.label);c.restore();}
    c.restore();c.restore();
    const dark=B.veil(s);if(dark>0){c.fillStyle='rgba(10,8,14,'+dark.toFixed(3)+')';c.fillRect(0,0,w,h);}
  }
  root.ArcadeBaseRenderer={FILES,images,load,draw,cover,thumb,halo,person};
})(typeof window!=='undefined'?window:globalThis);
