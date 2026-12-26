(function(root){
  'use strict';
  // Planos de las historias de las misiones 05 a 08 (intro y epílogo a pantalla
  // completa). Cada plano encuadra un fondo que la misión ya usa y le añade luz,
  // movimiento y los sprites del juego. Reglas del escenario en mission-one-scenes.js.
  const Scenes=root.ArcadeStoryScenes;if(!Scenes)return;
  const {TOP,FLOOR,TAU,clamp,lerp,ease,ramp,drift,hash,atlas,fill,shade,plate,cut,put,glow,beam,smoke,stars,shadow,boom,flash,vignette,hunter,heli,seal,calm,silhouette,prop,desk,ringPx}=Scenes.tools,images=Scenes.images;

  function bubbles(c,v,t,count=40){
    c.fillStyle='#bfefff';
    for(let i=0;i<count;i++){const u=(t*(.07+hash(i)*.08)+hash(i+40))%1,x=hash(i+11)*v.w+Math.sin(t*1.3+i)*8,s=2+Math.floor(hash(i+7)*3);c.globalAlpha=.55*(1-u);c.fillRect(Math.round(x),Math.round(v.h-u*(v.h+30)),s,s);}
    c.globalAlpha=1;
  }
  function sunRays(c,v,t,strength=1){
    if(strength<=0)return;c.save();c.globalCompositeOperation='screen';
    for(let i=0;i<6;i++){const x=v.w*(.08+i*.17)+Math.sin(t*.3+i)*24,g=c.createLinearGradient(0,0,0,v.h*.9);g.addColorStop(0,'rgba(150,240,255,'+(.2*strength).toFixed(3)+')');g.addColorStop(1,'rgba(150,240,255,0)');c.fillStyle=g;c.beginPath();c.moveTo(x-12,0);c.lineTo(x+12,0);c.lineTo(x+120,v.h*.9);c.lineTo(x+30,v.h*.9);c.fill();}
    c.restore();
  }
  function ping(c,x,y,t,color,reach=120){for(let i=0;i<3;i++){const u=(t*.45+i/3)%1;ringPx(c,x,y,8+u*reach,8+u*reach,color,.75*(1-u),{size:u>.6?2:4,gap:1.05+u*1.6});}}
  // Marco de cámara de seguridad: el centro comercial vigila a quien entra.
  function camera(c,v,t,label){
    shade(c,v,'rgba(8,14,22,.28)');c.fillStyle='rgba(180,220,255,.06)';for(let y=Math.floor(t*30)%5;y<v.h;y+=5)c.fillRect(0,y,v.w,2);
    const m=v.cx-Math.min(v.w/2,640)+26,r=v.cx+Math.min(v.w/2,640)-26,top=TOP+16,bottom=FLOOR-6,l=34;c.strokeStyle='#d7e6ee';c.lineWidth=3;
    for(const [x,y,dx,dy] of [[m,top,1,1],[r,top,-1,1],[m,bottom,1,-1],[r,bottom,-1,-1]]){c.beginPath();c.moveTo(x+dx*l,y);c.lineTo(x,y);c.lineTo(x,y+dy*l);c.stroke();}
    if(Math.floor(t*2)%2){c.fillStyle='#ff5148';c.fillRect(m+14,top+12,10,10);}
    c.fillStyle='#e8f1f4';c.font='bold 15px Consolas, monospace';c.fillText('REC',m+32,top+22);c.textAlign='right';c.fillText(label,r-12,bottom-12);c.fillText('CONSORCIO · SEGURIDAD',r-12,top+22);c.textAlign='left';
  }
  // La nave nodriza de frente, centrada en (x, y) con ancho w. Su ojo queda en el centro y la
  // tobera del haz, a w·0,08 por debajo.
  function mothership(c,x,y,w,t){
    const sheet=images.ship;if(!sheet)return;const h=w*132/376,i=Math.floor(t*10)%16;c.save();c.imageSmoothingEnabled=false;
    c.drawImage(sheet,376*(i%8),132*Math.floor(i/8),376,132,Math.round(x-w/2),Math.round(y-h/2),Math.round(w),Math.round(h));c.restore();
  }
  // La antena del Consorcio con su propia hoja: `x` es el eje del mástil; sin hoja, la torre dibujada.
  function tower(c,x,base,k,t,cell=Math.floor(t*5)%4){
    const sheet=images.m6mast;if(!sheet){mast(c,x,base,base-370*k,t);return;}
    c.save();c.imageSmoothingEnabled=false;c.drawImage(sheet,cell*150,0,150,400,Math.round(x-88*k),Math.round(base-400*k),150*k,400*k);c.restore();
  }
  // Torre de celosía con baliza: la antena repetidora de la azotea.
  function mast(c,x,base,top,t){
    c.strokeStyle='#0a0e16';c.lineWidth=3;c.beginPath();c.moveTo(x-24,base);c.lineTo(x-5,top);c.moveTo(x+24,base);c.lineTo(x+5,top);
    for(let i=0;i<8;i++){const a=i/8,b=(i+1)/8,ya=base+(top-base)*a,yb=base+(top-base)*b,ha=24-19*a,hb=24-19*b;c.moveTo(x-ha,ya);c.lineTo(x+hb,yb);c.moveTo(x+ha,ya);c.lineTo(x-hb,yb);}
    c.stroke();c.fillStyle='#0a0e16';c.fillRect(x-2,top-34,5,34);c.fillRect(x-20,top-12,41,4);
    if(Math.floor(t*1.6)%2){c.fillStyle='#ff4a3a';c.fillRect(x-2,top-40,5,5);glow(c,x,top-38,26,'255,90,70',.8);}
  }
  // Columna de luz con pulsos que suben (el haz de la antena).
  function shaft(c,x,top,bottom,width,t,rgb,alpha=.5){
    c.save();c.globalCompositeOperation='screen';const g=c.createLinearGradient(x-width,0,x+width,0);g.addColorStop(0,'rgba('+rgb+',0)');g.addColorStop(.5,'rgba('+rgb+','+alpha+')');g.addColorStop(1,'rgba('+rgb+',0)');c.fillStyle=g;c.fillRect(x-width,top,width*2,bottom-top);
    c.fillStyle='rgba('+rgb+',.9)';for(let i=0;i<8;i++){const u=(t*.55+i/8)%1;c.fillRect(Math.round(x-2),Math.round(bottom-u*(bottom-top)),5,14);}c.restore();
  }
  // Curva del planeta vista desde la órbita: gira muy despacio alrededor de su propio centro.
  function planet(c,v,t,y,glowAlpha=.5){
    const img=images.planet,[w,h,r,top]=root.ArcadeStoryProps?.planet||[760,220,750,30];if(!img)return;
    c.save();c.imageSmoothingEnabled=false;c.translate(v.cx,y+r*2);c.rotate(-.028+.0055*Math.min(t,10));c.drawImage(img,-w,-(r+top)*2,w*2,h*2);c.restore();
    glow(c,v.cx,y,v.w*.34,'120,200,255',glowAlpha*.22);
  }
  // Libro de cuentas abierto: una línea por lote, la del 09 casi en blanco, y una antena en la última página.
  function ledger(c,v,t){
    const x=v.cx,y=258,w=660,h=330;
    c.save();c.translate(x,y);c.rotate(.02);prop(c,'libro',6,4);
    c.fillStyle='#4a3a2a';c.font='bold 17px Consolas, monospace';
    const rows=[['07','UN REY','2 M'],['08','CENTINELA','9 M'],['09','','82 KG'],['10','TANQUE','4 M'],['11','SUERO','1 U']];
    rows.forEach((row,i)=>{if(t>.3+i*.35){const at=-h/2+53+i*52;c.fillText(row[0],-w/2+44,at);c.fillText(row[1],-w/2+92,at);c.fillText(row[2],-w/2+236,at);}});
    // La antena, estampada en tinta en la página derecha; el lápiz rojo la rodea a mano.
    if(images.m6mast)silhouette(c,images.m6mast,[0,0,150,400,0,88],182,128,.62,'#4a3527',.86);
    c.fillStyle='#4a3527';c.font='bold 13px Consolas, monospace';c.textAlign='center';c.fillText('AZOTEA',182,146);c.textAlign='left';
    const nine=ease(ramp(t,1.7,2.5));if(nine>0){c.fillStyle='#b0201c';const x0=-w/2+34,y0=-h/2+134,W=262*nine;for(let i=0;i<W;i+=4){const j=Math.round(Math.sin(i*.07)*1.2)*2;c.fillRect(x0+i,y0+j,4,4);c.fillRect(x0+262-i,y0+34-j,4,4);}c.fillRect(x0,y0+34*(1-nine),4,34*nine);c.fillRect(x0+262,y0,4,34*nine);}
    const mark=ease(ramp(t,2.4,3.6));if(mark>0)ringPx(c,176,8,92,122,'#b0201c',.92,{from:-1.9,to:-1.9+(TAU+.35)*mark,size:4,gap:.8});
    c.restore();
    const lx=x+Math.sin(t*.5)*140,ly=y+Math.cos(t*.4)*40,dark=c.createRadialGradient(lx,ly,120,lx,ly,460);
    dark.addColorStop(0,'rgba(10,4,6,0)');dark.addColorStop(1,'rgba(10,4,6,.86)');c.fillStyle=dark;c.fillRect(0,0,v.w,v.h);
    glow(c,v.cx,v.h*.15,300,'255,60,50',.12+.08*Math.sin(t*3));
  }
  // Azotea del centro comercial al anochecer (mitad baja de centro-comercial-v1).
  const ROOF=[0,830,1254,424];
  function roof(c,v,t,id,o={}){
    fill(c,v,'#241a52','#e0603a');
    const bg=plate(c,images[id],v,{band:ROOF,ground:[1090,FLOOR],u:o.u??.5,zoom:o.zoom||1});
    return bg;
  }

  // ═════════════════════ MISIÓN 05 · BAJO EL ABISMO ═════════════════════
  Scenes.register('five',{m5trench:'assets/worlds/mission-05/fosa-panoramica.webp',m5sub:'assets/worlds/mission-05/abismo-submarino-v1.png',m5captain:'assets/sprites/capitan-abismo-combate.webp',m5boats:'assets/sprites/submarinos-abismo-8.webp',m5divers:'assets/sprites/personajes-buceo-v1.png',m5roof:'assets/worlds/mission-06/centro-comercial-v1.png',m5lots:'assets/sprites/cajas-consorcio-v1.webp',m6mast:'assets/sprites/antena-consorcio-8.webp',ship:'assets/sprites/nave-nodriza-16.webp',planet:'assets/sprites/planeta-orbita.webp'},{
    intro:[
      // 1 · El mercado: de la luz de la superficie al fondo de la fosa.
      {id:'fosa',dur:8,draw(c,t,v){
        const depth=drift(t,v.dur);fill(c,v,'#0b5a78','#04101e');
        plate(c,images.m5trench,v,{u:.5+.06*Math.sin(t*.1),vy:depth*.9,zoom:1.05});
        sunRays(c,v,t,1-depth);shade(c,v,'rgba(3,10,24,'+(.1+.4*depth).toFixed(3)+')');
        // Al llegar al fondo, el casco del submarino sale de la oscuridad y enciende sus focos.
        const near=ramp(t,3.4,7),lamp=ramp(t,5.2,5.6)*(t>5.3&&t<5.4?.2:1),sx=v.cx+lerp(420,110,ease(near)),sy=lerp(500,372,ease(near))+Math.sin(t*.8)*5;
        if(near>0){const boats=atlas('m5boats',8,3);c.save();c.globalAlpha=.25+.75*near;put(c,boats,16+Math.floor(t*6)%8,sx,sy,210);c.restore();shade(c,v,'rgba(3,12,28,'+(.34*(1-lamp)).toFixed(3)+')');
          if(lamp>0){beam(c,sx-160,sy-92,-Math.PI/2-.12,520,86,'255,236,170',.34*lamp);glow(c,sx-160,sy-92,70,'255,230,150',.7*lamp);}}
        bubbles(c,v,t,46);vignette(c,v,.75);
      }},
      // 2 · El submarino: la bodega del Consorcio cruza entre los restos de la flota.
      {id:'submarino',dur:8,draw(c,t,v){
        fill(c,v,'#0a4d7a','#05142a');plate(c,images.m5sub,v,{band:[0,0,1536,504],u:lerp(.2,.7,drift(t,v.dur)),vy:.5});
        sunRays(c,v,t,.5);shade(c,v,'rgba(3,10,24,.38)');
        const boats=atlas('m5boats',8,3),x=v.cx+lerp(380,-80,ease(t/v.dur)),y=300+Math.sin(t*.8)*6;
        beam(c,x-150,y-90,-Math.PI/2-.1,430,60,'255,236,170',.24);put(c,boats,16+Math.floor(t*6)%8,x,y,180);
        glow(c,x-150,y-90,70,'255,220,140',.5);ping(c,x,y-90,t,'#78ffd6',200);
        for(let i=0;i<3;i++)put(c,boats,Math.floor(t*8+i)%8,x+180+i*90,y-170+i*40,34);
        bubbles(c,v,t,30);vignette(c,v,.75);
      }},
      // 3 · El Capitán del Abismo, en su cámara, con la alarma encendida.
      {id:'capitan',dur:7.5,draw(c,t,v){
        fill(c,v,'#1a2026','#0a0d12');const bg=plate(c,images.m5sub,v,{band:[0,516,1536,508],ground:[905,FLOOR],u:.5,zoom:1.25});
        const alarm=.5+.5*Math.sin(t*4);shade(c,v,'rgba(120,10,10,'+(.1+.16*alarm).toFixed(3)+')');
        const x=v.cx+90,k=lerp(250,290,drift(t,v.dur));
        shadow(c,x,FLOOR,k*.9,.6);put(c,atlas('m5captain',8,6),Math.floor(t*8)%8,x,FLOOR+2,k,{flip:true});
        glow(c,v.cx-v.w*.36,TOP+20,150,'255,70,60',.25+.3*alarm);glow(c,v.cx+v.w*.36,TOP+20,150,'255,70,60',.25+.3*(1-alarm));
        vignette(c,v,.75);
      }},
      // 4 · La inmersión: el cazador baja hacia lo oscuro con la linterna encendida.
      {id:'inmersion',dur:7,draw(c,t,v){
        fill(c,v,'#06304a','#020812');plate(c,images.m5trench,v,{vy:.95,zoom:1.3,u:.4});shade(c,v,'rgba(2,8,20,.55)');
        const x=v.cx-60+Math.sin(t*.6)*30,y=lerp(200,300,drift(t,v.dur))+Math.sin(t*1.4)*6;
        // Debajo pasa una sombra enorme con las luces de los ojos de buey encendidas.
        const boats=atlas('m5boats',8,3),bx=v.cx+lerp(560,40,drift(t,v.dur+3)),by=418+Math.sin(t*.5)*4;c.save();c.globalAlpha=.62;put(c,boats,16+Math.floor(t*6)%8,bx,by,190);c.restore();shade(c,v,'rgba(2,10,24,.3)');for(let i=0;i<4;i++)glow(c,bx-70+i*34,by-76,14,'255,222,140',.5+.15*Math.sin(t*3+i));
        beam(c,x+85,y-56,Math.PI/2+.09+.22*Math.sin(t*.7),535,78,'180,235,250',.3);
        if(!root.ArcadeStorySprites?.draw(c,'buzo',t,x,y,112))put(c,atlas('m5divers',4,4),Math.floor(t*6)%4,x,y,96);
        for(let i=0;i<6;i++){const u=(t*.5+i/6)%1;c.fillStyle='rgba(200,240,255,'+(.6*(1-u)).toFixed(3)+')';c.fillRect(Math.round(x+30+Math.sin(u*9+i)*6),Math.round(y-90-u*170),3,3);}
        bubbles(c,v,t,22);vignette(c,v,.85);
      }}
    ],
    outro:[
      // 1 · Los libros de cuentas, a la luz de una linterna.
      {id:'libros',dur:8,draw(c,t,v){fill(c,v,'#12080a','#050304');desk(c,v);ledger(c,v,t);}},
      // 2 · La caja 11, abierta en la cámara inundada, con el hueco de la única dosis aún encendido.
      {id:'dosis',dur:8,draw(c,t,v){
        fill(c,v,'#0d2734','#04121c');const push=drift(t,v.dur);
        plate(c,images.m5sub,v,{band:[0,516,1536,508],ground:[905,FLOOR],u:lerp(.62,.55,push),zoom:1.3});shade(c,v,'rgba(6,40,62,.55)');
        const w=lerp(330,372,push),h=w*199/278,x=v.cx-w/2+20,floor=FLOOR+4,sway=Math.sin(t*.7)*2;
        shadow(c,v.cx+20,floor,w*.9,.6);
        if(images.m5lots){c.save();c.imageSmoothingEnabled=false;c.drawImage(images.m5lots,6*278,0,278,199,x,floor-h+sway*.3,w,h);c.restore();}
        glow(c,x+w*.415,floor-h*.55,150,'255,150,60',.45+.12*Math.sin(t*2.6));
        // La báscula del armario repite el peso que decía el libro.
        const read=ramp(t,1.6,3.8),kilos=Math.round(82*ease(read)),bx=v.cx+232,by=170;if(t>1){const on=ramp(t,1,1.3);c.globalAlpha=on;prop(c,'bascula',bx,by+20);c.textAlign='center';c.font='bold 42px Consolas,monospace';c.fillStyle='rgba(255,120,50,.18)';c.fillText('88',bx-18,by+20);c.fillStyle=read>=1&&Math.sin(t*9)>-.3?'#ffd08a':'#ff8f4a';c.fillText(String(kilos).padStart(2,'0'),bx-18,by+20);c.font='bold 18px Consolas,monospace';c.fillText('KG',bx+36,by+20);c.font='bold 13px Consolas,monospace';c.fillStyle='#4a3826';c.fillText(read>=1?'DOSIS · LOTE 09':'DOSIS',bx,by+52);c.globalAlpha=1;glow(c,bx,by,110,'255,140,60',.2*on);}
        // Cap, reflejado en la vitrina: la dosis siempre fue para él.
        const me=ramp(t,4.2,6);if(me>0){c.save();c.globalAlpha=.9*me;shadow(c,v.cx-300,FLOOR+4,80,.5);calm(c,v.cx-300,FLOOR+4,176,t,v.data,{look:t<6});c.restore();}
        sunRays(c,v,t,.25);bubbles(c,v,t,40);vignette(c,v,.85);
      }},
      // 3 · La antena: la azotea del último centro comercial, con su baliza.
      {id:'antena',dur:8,draw(c,t,v){
        // La cámara sube por el haz: arriba, sobre la curva del planeta, está quien dicta.
        const rise=ease(ramp(t,3.6,6.4)),lift=rise*660,x=v.cx+120;
        fill(c,v,'#02030a','#141034');
        if(rise>0){c.save();c.translate(0,lift-660);stars(c,v,t,80);c.restore();stars(c,v,t,70);}
        if(rise<1){c.save();c.translate(0,lift);roof(c,v,t,'m5roof',{u:lerp(.3,.6,drift(t,v.dur))});shade(c,v,'rgba(26,16,46,.3)');
          if(rise>0){const veil=c.createLinearGradient(0,0,0,190);veil.addColorStop(0,'#141034');veil.addColorStop(1,'rgba(20,16,52,0)');c.fillStyle=veil;c.fillRect(0,-2,v.w,192);}
          tower(c,x,FLOOR-20,.86,t);c.restore();}
        if(rise>.35)planet(c,v,t,FLOOR+110-90*ramp(rise,.35,1),.6);
        shaft(c,x,rise*170-20,TOP+30+lift,18,t,'120,230,255');
        if(rise>.25){const w=Math.min(v.w*.6,580),y=lerp(-170,190,ease(ramp(t,4.4,6.6)))+Math.sin(t*.8)*4;mothership(c,x,y,w,t);glow(c,x,y+w*.1,150,'120,230,255',.4+.15*Math.sin(t*3));}
        vignette(c,v,.7);
      }}
    ]
  });

  // ═════════════════════ MISIÓN 06 · EL ÚLTIMO CENTRO ═════════════════════
  function shoppers(c,v,t,count,size,panorama){
    const span=v.w+200,pan=panorama?.px(0)||0;
    // Back to front. People on the same path move in the same direction.
    for(let lane=0;lane<3;lane++)for(let i=lane;i<count;i+=3){
      const slot=Math.floor(i/3),look=(lane+slot)%2,dir=lane===1?-1:1;
      const browsing=i===0,scale=size*(.85+.085*lane)/64;
      const walk=t*(35+hash(i+4)*9); // Distance in native sprite pixels.
      const start=(slot+[.68,.15,.92][lane])*span/Math.ceil((count-lane)/3);
      const pos=start+pan+(browsing?0:dir*walk*scale);
      const x=((pos%span+span)%span)-100,y=FLOOR-14+lane*9;
      const image=browsing?images.m6shoppers:images.m6walk;
      if(!image||x< -65||x>v.w+65)continue;
      // Each half-stride carries the body 20 pixels over the supporting shoe.
      const cell=browsing?Math.floor(t*5)%8:Math.floor((walk/40+hash(i+18))*24)%24;
      const row=browsing?look*3:look;
      c.save();c.translate(Math.round(x),y);c.scale(dir*scale,scale);
      c.drawImage(image,cell*80,row*80,80,80,-40,-74,80,80);c.restore();
    }
  }
  Scenes.register('six',{m6atrium:'assets/worlds/mission-06/atrio.webp',m6gallery:'assets/worlds/mission-06/galeria.webp',m6city:'assets/worlds/mission-06/ciudad.webp',m6giant:'assets/sprites/coloso-exterior.webp',m6shoppers:'assets/sprites/compradores-centro.webp',m6walk:'assets/sprites/pasos-compradores-centro.webp',m6roof:'assets/worlds/mission-06/centro-comercial-v1.png',m6mast:'assets/sprites/antena-consorcio-8.webp',m6lots:'assets/sprites/cajas-consorcio-v1.webp',ship:'assets/sprites/nave-nodriza-16.webp',planet:'assets/sprites/planeta-orbita.webp'},{
    intro:[
      // 1 · El atrio: compradores bajo la cúpula, como si nada hubiera pasado.
      {id:'atrio',dur:8,draw(c,t,v){
        fill(c,v,'#2a3350','#141a26');const bg=plate(c,images.m6atrium,v,{ground:[700,FLOOR+20],u:lerp(.3,.7,drift(t,v.dur))});
        shoppers(c,v,t,9,92,bg);
        // A foreground support carries the camera; the next shot cuts to its security feed.
        const post=v.cx-v.w*.32;
        c.fillStyle='#41454e';c.fillRect(post-5,0,9,135);
        root.ArcadeStorySprites?.draw(c,'camara',t,post+35,141,65);vignette(c,v,.6);
      }},
      // 2 · Las cámaras: las galerías, vistas por la seguridad del Consorcio.
      {id:'camaras',dur:8,draw(c,t,v){
        fill(c,v,'#3a2f52','#15131f');const cam=Math.floor(t/2.7)%3;
        const bg=cam===1?plate(c,images.m6atrium,v,{ground:[700,FLOOR+20],u:.15,zoom:1.3}):plate(c,images.m6gallery,v,{ground:[708,FLOOR],u:cam?.85:.3,zoom:1.35});
        shoppers(c,v,t+cam*5,6,104,bg);
        camera(c,v,t,['CAM 07 · GALERÍAS','CAM 01 · ATRIO','CAM 12 · RESTAURANTES'][cam]);vignette(c,v,.6);
      }},
      // 3 · La vitrina vacía: el catálogo de verdad, con los lotes ya servidos al fondo.
      {id:'vitrina',dur:8,draw(c,t,v){
        fill(c,v,'#1c1626','#07060c');const push=drift(t,v.dur);
        plate(c,images.m6gallery,v,{ground:[708,FLOOR],u:lerp(.5,.42,push),zoom:1.5});shade(c,v,'rgba(8,6,20,.74)');
        const floor=FLOOR+2;c.save();c.imageSmoothingEnabled=false;
        if(images.m6lots)for(const [i,cell]of [[-1,0],[1,3]]){const w=lerp(212,226,push),h=w*199/278,x=v.cx+i*lerp(262,276,push)-w/2;shadow(c,x+w/2,floor,w*.8,.6);c.drawImage(images.m6lots,cell*278,0,278,199,x,floor-h,w,h);c.fillStyle='rgba(8,6,20,.45)';c.fillRect(x+4,floor-h+6,w-8,h-10);}
        const k=lerp(.86,.94,push),w=252*k,h=370*k;
        beam(c,v.cx,TOP-10,Math.PI,floor-TOP+14,150,'255,226,160',.2);shadow(c,v.cx,floor,w*.9,.7);
        prop(c,'vitrina',v.cx,floor+16*k,{i:Math.floor(t*7)%6,k,floor:true});
        c.restore();glow(c,v.cx,floor-h*.45,190,'255,206,130',.2+.05*Math.sin(t*2));vignette(c,v,.85);
      }},
      // 4 · La azotea: la antena al anochecer, y algo enorme que trepa por la fachada.
      {id:'azotea',dur:8,draw(c,t,v){
        fill(c,v,'#241a52','#e0603a');plate(c,images.m6city,v,{band:[0,40,1152,600],u:.5,vy:.3});
        const edge=FLOOR-10,rise=ease(ramp(t,1.5,5.5)),gx=v.cx+170;
        put(c,atlas('m6giant',8,5),Math.floor(t*6)%8,gx,edge+90+(1-rise)*260,300,{flip:true});
        shade(c,v,'rgba(26,16,46,.36)');
        c.fillStyle='#0c1018';c.fillRect(0,edge,v.w,v.h-edge);
        // Losas mojadas de la azotea, con el reflejo del atardecer.
        if(images.m6roof)c.drawImage(images.m6roof,0,1096,1254,150,0,edge,v.w,v.h-edge);shade(c,v,'rgba(10,8,24,.12)');c.fillStyle='#4a4458';c.fillRect(0,edge,v.w,4);c.fillStyle='#0c1018';c.fillRect(0,edge+4,v.w,5);
        for(let x=30;x<v.w;x+=120){c.fillStyle='#161a26';c.fillRect(x,edge-14,9,16);c.fillStyle='#4a4458';c.fillRect(x,edge-14,3,16);}
        const mx=v.cx-220;tower(c,mx,edge+8,1.05,t);shaft(c,mx,0,edge+8-370*1.05,16,t,'120,230,255');
        vignette(c,v,.7);
      }}
    ],
    outro:[
      // 1 · La señal: el haz de la antena sube y la cámara lo sigue hasta las estrellas.
      {id:'senal',dur:8,draw(c,t,v){
        const up=ease(ramp(t,1,7.2));
        fill(c,v,'#03040d','#141a3e');stars(c,v,t,70,v.h);
        c.save();c.translate(0,up*v.h*1.1);
        fill(c,v,'#241a52','#e0603a');const bg=plate(c,images.m6roof,v,{band:ROOF,ground:[1090,FLOOR],u:.45});
        shade(c,v,'rgba(26,16,46,.3)');const x=v.cx-40;tower(c,x,FLOOR-14,1,t);
        // El anochecer se funde con el espacio: sin costura entre el decorado y las estrellas.
        for(const [y,h,from,to]of [[-190,191,'rgba(20,26,62,0)','#141a3e'],[0,190,'#141a3e','rgba(20,26,62,0)']]){const g=c.createLinearGradient(0,y,0,y+h);g.addColorStop(0,from);g.addColorStop(1,to);c.fillStyle=g;c.fillRect(0,y,v.w,h);}
        c.restore();
        shaft(c,v.cx-40,0,FLOOR-80+up*v.h*1.1,22,t,'120,230,255',.55);
        vignette(c,v,.7);
      }},
      // 2 · La órbita: más allá de las nubes, la señal encuentra quien la escuche.
      {id:'orbita',dur:8,draw(c,t,v){
        fill(c,v,'#02030a','#07091a');stars(c,v,t,90);
        planet(c,v,t,FLOOR-30);
        const push=drift(t,v.dur),x=v.cx+160,y=lerp(180,200,push);
        shaft(c,v.cx-120,y,FLOOR-30,10,t,'120,230,255',.4);
        root.ArcadeStorySprites?.draw(c,'orbita',t,v.cx-120,y+8,67);
        // La nave nodriza (build-nave-nodriza.py): asoma en sombra y su núcleo late.
        c.save();c.globalAlpha=ease(ramp(t,1,3));
        const w=lerp(360,430,push);mothership(c,x,y,w,t);
        glow(c,x,y+4,w*.3,'110,226,236',.22+.1*Math.sin(t*4));c.restore();
        vignette(c,v,.7);
      }},
      // 3 · El último pedido, en la pantalla del pupitre: el 09 y la firma del Comandante.
      {id:'pedido',dur:8.5,draw(c,t,v){
        fill(c,v,'#1a0f1c','#050308');const push=drift(t,v.dur),k=lerp(1,1.05,push);
        plate(c,images.m6gallery,v,{ground:[708,FLOOR+40],u:.72-.04*push,zoom:1.5});shade(c,v,'rgba(16,4,14,.82)');
        c.save();c.translate(v.cx-120,252);c.scale(k,k);c.imageSmoothingEnabled=false;
        prop(c,'consola',4,42);
        const rows=[['PEDIDO','LOTE 09'],['ESTADO','VIVO'],['PESO','82 KG'],['ENTREGA','NUEVA YORK'],['FIRMA','EL COMANDANTE']];
        c.font='bold 23px Consolas, monospace';
        rows.forEach((row,i)=>{const at=t-.4-i*.55;if(at<=0)return;const y=-92+i*48;c.fillStyle='#c4685a';c.fillText(row[0],-204,y);c.fillStyle='#ffd0c0';c.fillText(row[1].slice(0,Math.ceil(at*22)),-68,y);});
        const mark=ease(ramp(t,3.6,4.3));if(mark>0){c.fillStyle='#ff4a3a';const W=Math.round(76*mark)*2;for(const y of [-120,-82])c.fillRect(-84,y,W,4);c.fillRect(-84,-120,4,40);if(mark===1)c.fillRect(66,-120,4,42);}
        c.fillStyle='rgba(255,150,120,.1)';c.fillRect(-226,-136+Math.floor(t*70)%272,456,6);
        c.restore();
        // Quien firma escucha desde la sombra, al otro lado de la línea.
        const x=v.cx+Math.min(290,v.w*.5-90);c.save();c.globalAlpha=ease(ramp(t,2.6,4.2));shadow(c,x,FLOOR,150,.7);
        root.ArcadeStorySprites?.draw(c,'commander',t,x,FLOOR+2,250,true);c.restore();
        glow(c,v.cx-120,252,330,'255,80,60',.16+.05*Math.sin(t*2.4));vignette(c,v,.85);
      }}
    ]
  });

  // ═════════════════════ MISIÓN 07 · EL SOBERANO DEL VACÍO ═════════════════════
  Scenes.register('seven',{ship:'assets/sprites/nave-nodriza-16.webp',planet:'assets/sprites/planeta-orbita.webp',m7tanks:'assets/sprites/tanques-lote-09.webp',m7city:'assets/worlds/mission-06/ciudad.webp',m7ship:'assets/worlds/mission-07/nave-alienigena-v1.png',m7boss:'assets/sprites/soberano-horror-v2.png',m7crew:'assets/sprites/aliens-tripulacion-v1.png',m7ny:'assets/worlds/mission-08/manhattan-v1.png'},{
    intro:[
      // 1 · La respuesta: la señal vuelve del cielo y la nave aparece sobre la ciudad.
      {id:'respuesta',dur:8,draw(c,t,v){
        const climb=drift(t,v.dur);fill(c,v,'#05071a','#3a2a6a');
        plate(c,images.m7city,v,{band:[0,0,1152,560],u:.5,vy:1-climb*.9});
        shade(c,v,'rgba(4,6,22,'+(.25+.45*climb).toFixed(3)+')');c.save();c.globalAlpha=climb;stars(c,v,t,60,v.h*.6);c.restore();
        // La nave baja al encuadre y dicta: cada pulso del haz es una palabra.
        const y=lerp(96,176,climb)+Math.sin(t*.8)*4,w=Math.min(v.w*.62,620);
        shaft(c,v.cx,y+w*.085,v.h,24,t,'120,230,255');mothership(c,v.cx,y,w,t);
        for(let i=0;i<3;i++){const u=(t*.6+i/3)%1,at=y+w*.09+u*(v.h-y-w*.09);ringPx(c,v.cx,at,30+u*46,7+u*9,'#a8f4ff',.85*(1-u*.7),{size:4,gap:1.2});}
        vignette(c,v,.7);
      }},
      // 2 · Lo que bajó de ahí arriba: tanques con cosas dentro, en el vientre de la nave.
      {id:'vientre',dur:9,draw(c,t,v){
        fill(c,v,'#140f26','#07060f');plate(c,images.m7ship,v,{band:[0,516,1536,508],ground:[860,FLOOR],u:lerp(.15,.75,drift(t,v.dur))});
        const pulse=.5+.5*Math.sin(t*2.2);shade(c,v,'rgba(10,6,24,.28)');
        for(const fx of [.18,.5,.82])glow(c,v.w*fx,260,130,'90,240,255',.18+.14*pulse);
        const crew=atlas('m7crew',4,4);for(let i=0;i<2;i++){const x=((t*50+i*v.w*.55)%(v.w+200))-100;put(c,crew,Math.floor(t*6+i)%3,x,FLOOR,128,{flip:false});}
        vignette(c,v,.75);
      }},
      // 3 · El haz: Vega engancha el helicóptero y sube hasta donde se acaba el aire.
      {id:'haz',dur:8,draw(c,t,v){
        fill(c,v,'#02030a','#0a1030');stars(c,v,t,80);planet(c,v,t,FLOOR+lerp(-10,120,drift(t,v.dur)),.7);
        shaft(c,v.cx,0,v.h,30,t,'120,230,255',.5);
        const y=lerp(380,200,drift(t,v.dur))+Math.sin(t*2)*4;heli(c,v.cx+40,y,300,t,{tilt:-.25});
        glow(c,v.cx,y-30,120,'150,240,255',.3);vignette(c,v,.7);
      }},
      // 4 · El Soberano del Vacío, en su núcleo.
      {id:'soberano',dur:7.5,draw(c,t,v){
        fill(c,v,'#140f26','#07060f');plate(c,images.m7ship,v,{band:[0,516,1536,508],ground:[860,FLOOR],u:.5,zoom:1.2});
        const pulse=.5+.5*Math.sin(t*2.4),x=v.cx+80;glow(c,x,FLOOR-180,260,'150,90,255',.22+.2*pulse);
        put(c,atlas('m7boss',4,4),4+Math.floor(t*4)%4,x,FLOOR+6,lerp(300,330,drift(t,v.dur)));
        glow(c,x-20,FLOOR-230,60,'90,240,255',.25+.3*pulse);shade(c,v,'rgba(10,6,24,.2)');vignette(c,v,.8);
      }}
    ],
    outro:[
      // 1 · El apagón: las luces del casco se apagan por sectores y la nave se parte.
      {id:'apagon',dur:8,draw(c,t,v){
        fill(c,v,'#090b1c','#17122c');plate(c,images.m7ship,v,{band:[0,0,1536,504],u:.5,vy:.4,zoom:1.1});
        const dark=ease(ramp(t,1,6));shade(c,v,'rgba(2,2,8,'+(.15+.6*dark).toFixed(3)+')');
        for(let k=0;k<5;k++){const at=1.4+k*1.1;if(t>at)boom(c,v.cx+(hash(k*7)-.5)*v.w*.8,170+hash(k*3)*180,180+hash(k)*80,(t-at)/1.2,.95);}
        flash(c,v,t>5.6&&t<6.2?(1-(t-5.6)/.6)*.6:0,'200,160,255');
        vignette(c,v,.75);
      }},
      // 2 · El traje: Cap, cara a cara con la última copia, hasta que su luz también se apaga.
      {id:'traje',dur:8.5,draw(c,t,v){
        fill(c,v,'#140f26','#07060f');plate(c,images.m7ship,v,{band:[0,516,1536,508],ground:[860,FLOOR],u:lerp(.5,.62,drift(t,v.dur)),zoom:1.15});
        const off=ease(ramp(t,5,6.2)),flick=off>0&&off<1&&Math.floor(t*14)%2?.5:0;shade(c,v,'rgba(4,3,12,'+(.5+.3*off).toFixed(3)+')');
        // Las cápsulas de la sala (112×190, doce cuadros por fila): esbozo, copia a medias, la 09-7 y la rota.
        const tank=(kind,x,h,dark)=>{if(!images.m7tanks)return;const w=h*112/190,i=Math.floor(t*10+kind*3)%12;c.save();c.imageSmoothingEnabled=false;c.drawImage(images.m7tanks,112*i,190*kind,112,190,Math.round(x-w/2),Math.round(FLOOR+6-h),Math.round(w),Math.round(h));
          if(dark>0){c.globalAlpha=dark;silhouette(c,images.m7tanks,[112*i,190*kind,112,190],x,FLOOR+6,h/190,'#06050e',1);}c.restore();};
        const main=v.cx+118;tank(0,main+236,266,.35+.45*off);tank(3,main-440,266,.35+.45*off);
        glow(c,main,FLOOR-190,230,'90,240,255',(.3+.08*Math.sin(t*2))*(1-off)+flick*.2);tank(2,main,342,.74*off-flick*.4);
        // Las luces dejan el perfil de Cap recortado contra el cristal.
        shadow(c,v.cx-96,FLOOR+4,70);hunter(c,v.cx-96,FLOOR+6,196,t);
        c.save();c.globalCompositeOperation='screen';c.fillStyle='rgba(90,240,255,'+(.1*(1-off)).toFixed(3)+')';c.fillRect(v.cx-60,FLOOR-190,120,196);c.restore();
        vignette(c,v,.8);
      }},
      // 3 · El rumbo: Nueva York de noche y una torre que no apaga sus luces.
      {id:'rumbo',dur:8,draw(c,t,v){
        fill(c,v,'#0a1028','#1a1a2a');plate(c,images.m7ny,v,{u:.5,vy:lerp(.1,.45,drift(t,v.dur)),zoom:1.15});
        shade(c,v,'rgba(6,10,34,.62)');
        for(let i=0;i<40;i++){if(hash(i+1)>.55)continue;c.fillStyle=Math.floor(t*.5+i)%7?'#ffd98a':'#6a5a3a';c.fillRect(Math.round(v.w*hash(i)),Math.round(140+hash(i+9)*200),4,5);}
        const tower=v.cx+40;prop(c,'neon',tower,238,{i:Math.floor(t*6)%6,k:.62,floor:true});glow(c,tower,186,100,'255,70,60',.3+.12*Math.sin(t*3));
        heli(c,v.cx-300+drift(t,v.dur)*220,320+Math.sin(t*1.6)*5,240,t,{tilt:-.05});
        vignette(c,v,.75);
      }}
    ]
  });

  // ═════════════════════ MISIÓN 08 · NUEVA YORK ═════════════════════
  // Las avenidas de Nueva York: el asfalto de la imagen (y≈920) se apoya en FLOOR.
  const STREET=[920,FLOOR+12];
  Scenes.register('eight',{m8city:'assets/worlds/mission-08/manhattan-v1.png',m8midtown:'assets/worlds/mission-08/midtown-v1.png',m8plaza:'assets/worlds/mission-08/plaza-final-v1.png',m8titan:'assets/sprites/titan-nueva-york-v1.png',m8boss:'assets/sprites/comandante-nueva-york-v1.png',m8troops:'assets/sprites/nueva-york-policias-soldados-v1.png',m8patrol:'assets/sprites/patrulla-marcha-4.webp'},{
    intro:[
      // 1 · La sede: Manhattan tomada, de las torres a la calle.
      {id:'sede',dur:8,draw(c,t,v){
        fill(c,v,'#3e6fb8','#1d2430');const bg=plate(c,images.m8city,v,{u:.5,vy:lerp(.15,.7,drift(t,v.dur)),zoom:1.15});
        if(bg)for(const [i,x] of [280,800,1300].entries())smoke(c,bg.px(x),bg.py(780),t,i*5+1,1.4);
        shade(c,v,'rgba(40,14,10,.24)');vignette(c,v,.6);
      }},
      // 2 · Los pedidos: tres entregas selladas y una ficha que sigue en blanco.
      {id:'comandante',dur:9,draw(c,t,v){
        fill(c,v,'#35507c','#141a24');plate(c,images.m8midtown,v,{ground:STREET,u:lerp(.4,.6,drift(t,v.dur)),zoom:1.1});
        shade(c,v,'rgba(8,12,30,.5)');
        const troops=atlas('m8troops',4,4),x=v.cx-190;
        for(const [dx,f] of [[-120,8],[-215,12]]){shadow(c,x+dx,FLOOR,70);put(c,troops,f,x+dx,FLOOR,112);}
        glow(c,x+20,FLOOR-80,150,'255,190,130',.5);shadow(c,x,FLOOR,110,.6);if(!root.ArcadeStorySprites?.draw(c,'commander',t,x,FLOOR,158,false))put(c,atlas('m8boss',4,4),Math.floor(t*1.2)%4===3?3:0,x,FLOOR,lerp(132,142,drift(t,v.dur)));
        for(const [n,face] of ['capataz','rey',null,'cap'].entries()){
          const at=.5+n*.75,u=ease(ramp(t,at,at+.35));if(!u)continue;
          const w=124,h=172,px=Math.round(v.cx-104+n*128),py=Math.round(lerp(-190,TOP+56+(n%2)*18,u)),sway=Math.sin(t*1.3+n)*.012+(1-u)*.2;
          c.save();c.translate(px+w/2,py+h/2);c.rotate(sway);c.translate(-px-w/2,-py-h/2);prop(c,'ficha',px+w/2+4,py+h/2+4);
          if(face)root.ArcadePixelKit?.portrait(c,face,px+24,py+28,64,0);
          // La ficha en blanco solo guarda una silueta: el asiento que nadie ocupa.
          else{const F=root.SOLDIER_V2_FRAMES?.[0]?.[0],sheet=atlas('soldier',6,8);if(F&&sheet){c.save();c.beginPath();c.rect(px+22,py+26,70,70);c.clip();silhouette(c,sheet.image,F,px+58,py+150,.98,'#8f7758',1);c.restore();}}
          const stamp=ramp(t,3.6+n*.6,3.75+n*.6);
          if(n<3&&stamp>0)seal(c,px+w-30,py+h-32,lerp(36,19,stamp),'#b3262a',stamp);
          if(n===3&&t>5.6&&Math.floor(t*2.5)%2){c.fillStyle='#b3262a';for(const y of [h-30,h-14])c.fillRect(px+18,py+y,w-32,4);for(const x of [18,w-18])c.fillRect(px+x,py+h-30,4,20);}c.restore();
        }
        vignette(c,v,.7);
      }},
      // 3 · La avenida: la línea policial aguanta mientras Vega entra por detrás.
      {id:'avenida',dur:8.5,draw(c,t,v){
        fill(c,v,'#35507c','#141a24');plate(c,images.m8midtown,v,{ground:STREET,u:.5,zoom:1.25});
        shade(c,v,'rgba(30,14,30,.26)');
        const go=drift(t,v.dur),x=v.cx+lerp(-120,210,go),y=lerp(150,205,go)+Math.sin(t*1.5)*5;
        heli(c,x,y,lerp(220,330,go),t,{tilt:-.04});
        const troops=atlas('m8troops',4,4),car=images.m8patrol,blue=Math.floor(t*5)%2===0;
        for(const [dx,f] of [[-300,4],[-40,0],[70,4]]){shadow(c,v.cx+dx,FLOOR,60);put(c,troops,f,v.cx+dx,FLOOR,120);}
        if(car){const cx=v.cx-170;shadow(c,cx,FLOOR+10,230,.6);cut(c,car,[0,0,350,162],cx,FLOOR-36,240);glow(c,cx-14,FLOOR-88,90,blue?'70,120,255':'255,60,60',.75);}
        glow(c,v.cx-v.w*.4,FLOOR,160,'255,60,60',blue?.1:.45);glow(c,v.cx+v.w*.4,FLOOR,160,'70,110,255',blue?.45:.1);
        vignette(c,v,.65);
      }},
      // 4 · El Titán de Acero, dormido en la plaza, y quien lleva años reservando su asiento.
      {id:'titan',dur:9,draw(c,t,v){
        fill(c,v,'#5a3a78','#e0703a');plate(c,images.m8plaza,v,{ground:STREET,u:.5,zoom:1.15});
        for(const [x,phase] of [[v.cx-v.w*.42,0],[v.cx+v.w*.44,2.1]])beam(c,x,v.h,Math.sin(t*.5+phase)*.45,v.h*1.4,60,'210,225,255',.28);
        const x=v.cx+90;shadow(c,x,FLOOR,360,.6);put(c,atlas('m8titan',4,4),0,x,FLOOR+4,lerp(330,360,drift(t,v.dur)));
        shade(c,v,'rgba(24,10,30,.14)');glow(c,x+60,FLOOR-250,24,'255,60,50',.25*(1+Math.sin(t*2)));
        const man=x-262;glow(c,man,FLOOR-70,130,'255,200,140',.55);shadow(c,man,FLOOR+4,90,.6);if(!root.ArcadeStorySprites?.draw(c,'commander',t,man,FLOOR+4,150,false))put(c,atlas('m8boss',4,4),0,man,FLOOR,112);
        vignette(c,v,.7);
      }}
    ]
  });
})(typeof window!=='undefined'?window:globalThis);
