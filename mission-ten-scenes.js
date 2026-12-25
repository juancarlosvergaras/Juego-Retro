(function(root){
  'use strict';
  // Planos de la misión 10 (conjunto 'ten'): la lista, las antenas, el plano del núcleo y el hangar,
  // y al final el mar, las firmas, la etiqueta y la ciudad dormida. Todo sale de las hojas del juego.
  const Scenes=root.ArcadeStoryScenes;if(!Scenes)return;
  const {TOP,atlas,put,vessel,FLOOR,TAU,clamp,lerp,ease,ramp,hash,fill,shade,plate,cut,calm,boards,radio,puff,glow,beam,shadow,vignette,seal,flash,stars}=Scenes.tools,images=Scenes.images;
  const NAMES=['Rosa Medina','Tomás Arrieta','Elena Ruiz','Lucía Pardo','Marcos Lara','Inés Duarte','Vega'];
  function carrier(c,x,y,w,t,alpha=1){cut(c,images.t10fleet,[512,407,512,240],x,y,w,{alpha});const k=w/512;for(const [dx,dy] of [[-12,42],[-177,64],[-124,78],[102,78],[163,60]])glow(c,x+dx*k,y+dy*k,w*.07,'181,120,255',alpha*(.45+.25*Math.sin(t*5+dx)));}
  // Mar abierto: el cielo del archipiélago hasta el horizonte y, debajo, el agua del delta teñida.
  function openSea(c,v,H,t){
    fill(c,v,'#241f45','#c25a62');plate(c,images.t10sky,v,{u:.28+.02*t,zoom:1.16,ground:[392,H]});
    const img=images.t10river;if(img){const k=Math.max(v.w/900,(v.h-H)/290);c.drawImage(img,40+t*2,446,v.w/k,(v.h-H)/k,0,H,v.w,v.h-H);}
    const g=c.createLinearGradient(0,H,0,v.h);g.addColorStop(0,'rgba(196,92,120,.5)');g.addColorStop(.3,'rgba(84,44,118,.42)');g.addColorStop(1,'rgba(30,18,64,.5)');c.fillStyle=g;c.fillRect(0,H,v.w,v.h-H);c.fillStyle='rgba(255,196,170,.5)';c.fillRect(0,H-1,v.w,2);
  }
  // Un avión de la hoja de giros: rumbo 0-12 (de espaldas a de frente) y altura 0-2.
  const jet=(c,who,heading,view,x,y,w,o={})=>cut(c,images.t10jet,[heading*208,(who*3+view)*204,208,204],x,y,w,o);
  // Tren de aterrizaje bajo un avión parado: montante, cromado y rueda.
  function gear(c,x,floor,k){for(const [dx,h] of [[-.17,.13],[.1,.13],[.3,.1]]){const gx=Math.round(x+dx*k),top=Math.round(floor-h*k),r=k*.024;c.fillStyle='#15121a';c.fillRect(gx-4,top,8,floor-top);c.fillStyle='#b9c2c6';c.fillRect(gx-2,top,3,floor-top-3);for(const [q,tone] of [[r+2,'#15121a'],[r,'#34303a'],[r*.45,'#c8ced0']]){c.fillStyle=tone;c.beginPath();c.arc(gx,floor-r,q,0,TAU);c.fill();}}}
  const text=(c,s,x,y,size,color,align='left',bold=true)=>{c.font=(bold?'bold ':'')+size+'px Consolas,monospace';c.textAlign=align;c.fillStyle=color;c.fillText(s,x,y);};
  function waves(c,v,t,y,color='#8fd0c4',count=26){for(let i=0;i<count;i++){const w=18+hash(i)*46,x=((hash(i+9)*v.w*1.2-t*(14+hash(i+4)*26))%(v.w+90)+v.w+90)%(v.w+90)-60;c.globalAlpha=.25+.35*Math.abs(Math.sin(t*1.3+i));c.fillStyle=color;c.fillRect(Math.round(x),Math.round(y+hash(i+30)*(v.h-y)),Math.round(w),2);}c.globalAlpha=1;}
  // Hoja de papel con grano, borde doblado y sombra.
  function paper(c,x,y,w,h,tilt=0){c.save();c.translate(x+w/2,y+h/2);c.rotate(tilt);c.translate(-w/2,-h/2);c.fillStyle='rgba(5,7,12,.6)';c.fillRect(9,10,w,h);c.fillStyle='#e6d9b8';c.fillRect(0,0,w,h);
    for(let i=0;i<150;i++){c.globalAlpha=.16;c.fillStyle=i%2?'#b79f72':'#fff6da';c.fillRect(hash(i)*w,hash(i+200)*h,2+hash(i+5)*9,2);}c.globalAlpha=1;
    c.fillStyle='#cdbd95';c.fillRect(0,h-5,w,5);c.fillRect(w-4,0,4,h);c.fillStyle='#bba87c';c.beginPath();c.moveTo(w-30,0);c.lineTo(w,30);c.lineTo(w,0);c.fill();c.fillStyle='#f4ead0';c.beginPath();c.moveTo(w-30,0);c.lineTo(w-30,30);c.lineTo(w,30);c.fill();}
  function writing(c,x,y,w,go,seed,color='#23407a'){c.strokeStyle=color;c.lineWidth=2;c.beginPath();for(let i=0;i<=34*go;i++){const u=i/34;c[i?'lineTo':'moveTo'](x+u*w,y+Math.sin(u*(17+seed*3)+seed)*5*(1-u*.4)-Math.sin(u*6+seed)*2);}c.stroke();}
  const load={t10sky:'assets/worlds/cielo-cenit.webp',t10isles:'assets/worlds/archipielago-cenit.webp',t10fleet:'assets/sprites/vehiculos-horizonte.webp',t10boats:'assets/sprites/barcos-convoy-8.webp',t10jet:'assets/sprites/interceptor-giro.webp',
    t10base:'assets/sprites/base-cenit.webp',t10relay:'assets/sprites/antena-cenit-8.webp',t10city:'assets/worlds/ciudad-fondo-v2.png',t10river:'assets/worlds/delta-de-hierro.webp',t10smoke:'assets/sprites/humo-cenit-8.webp',t10mecha:'assets/sprites/centinela-marcha-16.webp',t10tank:'assets/sprites/mini-tanque-salto-v1.png',t10titan:'assets/sprites/titan-nueva-york-v1.png'};
  Scenes.register('ten',load,{intro:[
    // 1 · El Cénit sobre el mar abierto y la lista que se tacha sola en su propia luz.
    {id:'lista',dur:5.4,draw(c,t,v){
      const H=292;openSea(c,v,H,t);shade(c,v,'rgba(16,10,34,.26)');
      const x=v.cx-150+t*8,y=158+7*Math.sin(t*.8);for(let i=0;i<4;i++)beam(c,x-90+i*60,y+40,Math.PI+Math.sin(t*.7+i)*.4,380,46,'181,120,255',.15);
      carrier(c,x,y,430,t);waves(c,v,t,330,'#f0a58a',22);
      // El haz del Cénit rastrea el agua hasta encontrar el convoy.
      const hunt=x+lerp(-190,250,ease(ramp(t,1,4.4)));beam(c,x-10,y+46,Math.PI-Math.atan2(hunt-x,250),330,60,'255,120,140',.24+.08*Math.sin(t*9));
      for(const [i,dx,by] of [[1,-250,338],[2,250,352],[0,-10,402]])vessel(c,images.t10boats,H,i,v.cx+dx+t*7,by,t);
      const px=v.cx+140,py=62;c.fillStyle='rgba(14,8,30,.72)';c.fillRect(px,py,262,196);c.fillStyle='#b578ff';c.fillRect(px,py,262,3);c.fillRect(px,py+193,262,3);text(c,'ORDEN DE CIERRE',px+14,py+26,15,'#dcbcff');
      const shift=ease(ramp(t,.6,5))*96;c.save();c.beginPath();c.rect(px,py+34,262,158);c.clip();for(let i=0;i<13;i++){const ly=py+54+i*24-shift,last=i===9;if(ly<py+28||ly>py+200)continue;text(c,last?'214 · CONVOY':(205+i)+' · cumplido',px+14,ly,14,last?'#ffd37a':i>9?'#6f5a92':'#a08cc4');if(i<9){c.fillStyle='#ff5a52';c.fillRect(px+10,ly-5,148,2);}if(last&&Math.sin(t*9)>-.2&&t>3){c.strokeStyle='#ffd37a';c.lineWidth=2;c.strokeRect(px+8,ly-15,150,21);}}c.restore();
      vignette(c,v,.6);
    }},
    // 2 · El archipiélago desde arriba: tres antenas y el haz que las une.
    {id:'antenas',dur:5,draw(c,t,v){
      fill(c,v,'#0d2050','#0d2050');plate(c,images.t10isles,v,{u:.12+.05*t/5,vy:.35+.03*t/5,zoom:1.5});shade(c,v,'rgba(8,12,44,.22)');
      const spots=[[v.cx-232,316],[v.cx+30,176],[v.cx+252,330]],link=ramp(t,1.8,3.4);
      c.lineWidth=3;for(let i=0;i<3;i++){const a=spots[i],b=spots[(i+1)%3],u=clamp(link*3-i);if(u<=0)continue;c.strokeStyle='rgba(190,130,255,'+(.5+.3*Math.sin(t*8+i))+')';c.setLineDash([12,8]);c.lineDashOffset=-t*40;c.beginPath();c.moveTo(a[0],a[1]-30);c.lineTo(lerp(a[0],b[0],u),lerp(a[1],b[1],u)-30);c.stroke();}c.setLineDash([]);
      spots.forEach(([x,y],i)=>{const u=ramp(t,.2+i*.45,.7+i*.45);if(!u)return;cut(c,images.t10relay,[(Math.floor(t*5+i*3)%8)*128,0,128,136],x,y-8*(1-ease(u)),150,{alpha:u});
        const r=86+18*(1-ease(u))+4*Math.sin(t*3+i);c.strokeStyle='#ffb45c';c.lineWidth=3;for(let k=0;k<4;k++){const a=k*TAU/4+t*.5;c.beginPath();c.arc(x,y,r,a,a+.7);c.stroke();}c.fillStyle='rgba(8,10,30,.72)';c.fillRect(Math.round(x-44),Math.round(y+r+4),88,22);text(c,'ANTENA '+(i+1),x,y+r+20,15,'#ffe0a4','center');});
      vignette(c,v,.65);
    }},
    // 3 · El plano del núcleo: un asiento con dos números.
    {id:'plano',dur:5.6,draw(c,t,v){
      fill(c,v,'#17131c','#2a1f22');boards(c,v,0,v.h,'#5e412e');glow(c,v.cx-170,60,430,'255,196,120',.26+.02*Math.sin(t*13));
      const x=v.cx-236,y=54,w=472,h=360;paper(c,x,y,w,h,-.018);
      c.fillStyle='#214a76';c.fillRect(14,14,w-32,h-30);c.strokeStyle='rgba(150,200,236,.25)';c.lineWidth=1;for(let i=1;i<18;i++){c.beginPath();c.moveTo(14+i*25,14);c.lineTo(14+i*25,h-16);c.stroke();}for(let i=1;i<13;i++){c.beginPath();c.moveTo(14,14+i*25);c.lineTo(w-18,14+i*25);c.stroke();}
      const go=ease(ramp(t,.3,2.2)),cx=228,cy=196;c.strokeStyle='#d8efff';c.lineWidth=2.5;c.save();c.beginPath();c.rect(14,14,(w-32)*go,h-30);c.clip();
      // Sección de la fortaleza y del núcleo.
      c.beginPath();c.moveTo(40,214);c.lineTo(120,182);c.lineTo(176,122);c.lineTo(202,70);c.lineTo(228,44);c.lineTo(254,70);c.lineTo(280,122);c.lineTo(336,182);c.lineTo(416,214);c.lineTo(330,238);c.lineTo(228,304);c.lineTo(126,238);c.closePath();c.stroke();
      for(const r of [92,84,60]){c.beginPath();c.arc(cx,cy,r,0,TAU);c.stroke();}for(let i=0;i<12;i++){const a=i*TAU/12+t*.12;c.beginPath();c.moveTo(cx+Math.cos(a)*60,cy+Math.sin(a)*60);c.lineTo(cx+Math.cos(a)*84,cy+Math.sin(a)*84);c.stroke();}
      // El asiento: respaldo, base, brazos y correas.
      c.lineWidth=3;c.beginPath();c.moveTo(cx-20,cy-44);c.lineTo(cx+14,cy-44);c.lineTo(cx+20,cy+8);c.lineTo(cx+20,cy+22);c.lineTo(cx-30,cy+22);c.lineTo(cx-30,cy+8);c.lineTo(cx-20,cy+8);c.closePath();c.stroke();c.strokeRect(cx-38,cy-8,12,20);c.strokeRect(cx+20,cy-8,12,20);c.beginPath();c.moveTo(cx-6,cy+22);c.lineTo(cx-6,cy+44);c.moveTo(cx-26,cy+44);c.lineTo(cx+16,cy+44);c.stroke();
      c.strokeStyle='#ffb45c';c.beginPath();c.moveTo(cx-17,cy-38);c.lineTo(cx+15,cy+6);c.moveTo(cx+11,cy-38);c.lineTo(cx-19,cy+6);c.stroke();c.restore();
      const a=ramp(t,2.3,2.7),b=ramp(t,3.4,3.8);text(c,'NÚCLEO · 1 PLAZA',34,38,14,'#d8efff');
      if(a>0){c.globalAlpha=a;c.strokeStyle='#ffb45c';c.lineWidth=2;c.beginPath();c.moveTo(cx+30,cy-24);c.lineTo(350,96);c.lineTo(436,96);c.stroke();text(c,'LOTE 09',352,88,20,'#ffd37a');}
      if(b>0){c.globalAlpha=b;c.beginPath();c.moveTo(cx+30,cy+16);c.lineTo(350,284);c.lineTo(436,284);c.stroke();text(c,'LOTE 13',352,276,20,'#ff9a8a');text(c,'(reserva)',352,304,13,'#ffc8bc');}
      c.globalAlpha=1;c.restore();flash(c,v,.25*ramp(t,2.25,2.3)*(1-ramp(t,2.3,2.5)),'255,226,170');vignette(c,v,.7);
    }},
    // 4 · Los ensayos: tres máquinas a oscuras, cada una con su asiento vacío.
    {id:'ensayos',dur:6,draw(c,t,v){
      fill(c,v,'#0d0f1a','#1c1a26');for(let i=0;i<v.w/64+1;i++){c.fillStyle=i%2?'#171927':'#131521';c.fillRect(i*64,TOP,62,FLOOR-TOP);c.fillStyle='rgba(120,130,170,.1)';c.fillRect(i*64,TOP,2,FLOOR-TOP);}
      for(let i=0;i<4;i++){c.fillStyle='#0a0b13';c.fillRect(0,TOP+20+i*92,v.w,7);c.fillStyle='rgba(120,130,170,.14)';c.fillRect(0,TOP+20+i*92,v.w,1);}
      const g=c.createLinearGradient(0,FLOOR-20,0,v.h);g.addColorStop(0,'#2a2833');g.addColorStop(1,'#0c0c13');c.fillStyle=g;c.fillRect(0,FLOOR-20,v.w,v.h-FLOOR+20);
      const push=1+.05*ease(ramp(t,0,6)),list=[[v.cx-270,'08 · CENTINELA',.3],[v.cx-28,'10 · TANQUE',1.5],[v.cx+274,'TITÁN DE ACERO',2.7]];c.save();c.translate(v.cx,FLOOR);c.scale(push,push);c.translate(-v.cx,-FLOOR);
      list.forEach(([x,name,at],i)=>{
        const on=t<at?0:t<at+.12?1:t<at+.22?.2:1,look=.34+.66*on;if(on)beam(c,x,TOP-30,Math.PI,430,108,'255,232,190',.3*on);c.fillStyle='rgba(255,226,176,'+(.16*on)+')';c.beginPath();c.ellipse(x,FLOOR,120,14,0,0,TAU);c.fill();shadow(c,x,FLOOR,150,.7);
        c.save();c.globalAlpha=1;if(i===0)put(c,atlas('t10mecha',4,4),0,x,FLOOR,220,{flip:true});else if(i===1)put(c,atlas('t10tank',4,3),0,x,FLOOR,112);else put(c,atlas('t10titan',4,4),0,x,FLOOR,250);c.restore();
        if(look<1){c.fillStyle='rgba(10,11,20,'+(1-look)*.92+')';c.fillRect(x-134,TOP,268,FLOOR-TOP+4);}
        const seat=[[x+34,FLOOR-168],[x+2,FLOOR-92],[x-6,FLOOR-196]][i],mark=ramp(t,at+.35,at+.75);if(mark>0){const r=lerp(46,28,ease(mark));c.globalAlpha=mark;c.strokeStyle='#ffb45c';c.lineWidth=3;for(let k=0;k<4;k++){const a=k*TAU/4+t*.6;c.beginPath();c.arc(seat[0],seat[1],r,a,a+1);c.stroke();}
          c.fillStyle='rgba(6,7,14,.82)';c.fillRect(x-92,TOP+12,184,40);text(c,name,x,TOP+29,14,'#ffe0a4','center');text(c,'SIN PILOTO',x,TOP+46,13,'#ff8f7a','center');c.globalAlpha=1;}
      });c.restore();vignette(c,v,.8);
    }},
    // 5 · El hangar abierto, dos aviones y Cap.
    {id:'hangar',dur:5.6,draw(c,t,v,data){
      fill(c,v,'#3a2a5c','#e07a5a');plate(c,images.t10sky,v,{u:.7,vy:.32,zoom:1.3});shade(c,v,'rgba(26,14,40,.2)');
      cut(c,images.t10base,[400,0,400,264],v.cx+262,FLOOR-116,350);cut(c,images.t10base,[800,0,400,262],v.cx-330,FLOOR-104,330);cut(c,images.t10base,[0,0,400,264],v.cx-60,FLOOR-168,560);
      c.fillStyle='#3d3440';c.fillRect(0,FLOOR,v.w,v.h-FLOOR);for(let i=0;i<150;i++){c.globalAlpha=.3;c.fillStyle=i%2?'#61525a':'#2b2430';c.fillRect(hash(i)*v.w,FLOOR+hash(i+90)*(v.h-FLOOR),8+hash(i+3)*40,2);}c.globalAlpha=1;c.fillStyle='#e0a25e';c.fillRect(0,FLOOR,v.w,2);
      const warm=.4+.1*Math.sin(t*17);glow(c,v.cx-94,FLOOR-70,250,'255,196,120',.3);
      const roll=ease(ramp(t,.6,5.4))*26;
      // Con el título, los dos aviones ruedan hacia la pista: primero Cap, detrás Vega.
      const vx=v.cx-240-roll*.4+ramp(t,7,11.4)**2*620,cx=v.cx+226-roll*.3+ramp(t,6.3,10.6)**2*760;for(const [x,y,w] of [[vx,FLOOR+20,300],[cx,FLOOR+44,350]]){c.fillStyle='rgba(6,6,14,.42)';c.beginPath();c.ellipse(x,y,w*.5,9,0,0,TAU);c.fill();}gear(c,vx,FLOOR+20,360);jet(c,1,9,0,vx,FLOOR-22,360);gear(c,cx,FLOOR+44,410);jet(c,0,9,0,cx,FLOOR-6,410);
      glow(c,cx-150,FLOOR-14,60,'255,150,70',warm*ramp(t,3.2,4));glow(c,vx-132,FLOOR-30,52,'255,150,70',warm*ramp(t,2.6,3.4));
      const walk=Math.min(1,Math.max(0,(t-.3)/3.4)),hx=v.cx-190+walk*250,board=ease(ramp(t,3.9,4.7));
      if(board<1){const up=Math.sin(board*Math.PI)*34+board*58,px=hx+board*70;shadow(c,px,FLOOR+62,60*(1-board),.5);calm(c,px,FLOOR+62-up,150*(1-board*.34),t,data,walk>0&&walk<1?{walk:walk*250}:{});}
      else{glow(c,cx+60,FLOOR-44,70,'140,240,255',.35+.1*Math.sin(t*9));}
      radio(c,0,v.cx-300,150,104,t,t>.8&&t<4,'VEGA',ramp(t,.5,.8));
      // Los motores empujan calor y polvo hacia atrás.
      for(let i=0;i<8;i++){const u=(t*.9+i/8)%1,on=ramp(t,3.4,4.4);puff(c,'#c8a48c',u,cx-190-u*150,FLOOR+40-u*10,46+u*70,(1-u)*.5*on);}
      vignette(c,v,.55);
    }}
  ],finale:[
    // 1 · El mar se cierra sobre la fortaleza.
    {id:'fondo',dur:5.4,draw(c,t,v){
      fill(c,v,'#2f7f9c','#06122c');for(let i=0;i<7;i++)beam(c,v.cx-300+i*110+Math.sin(t*.4+i)*20,-30,Math.PI+(i-3)*.09,520,60,'190,240,236',.1);
      const sink=ease(ramp(t,-1,6)),x=v.cx+Math.sin(t*.5)*10,y=120+sink*190;c.save();c.translate(x,y);c.scale(1.02-sink*.14,1.02-sink*.14);
      // Los cinco trozos en que se partió, cada uno a su ritmo.
      (root.ArcadeCenitStage?.SHARDS||[]).forEach((q,i)=>{const [ax,ay]=q.at,apart=1.16+t*.035;c.save();c.translate((ax-244)*apart,(ay-156)*1.1+[46,8,-6,20,58][i]+t*[5,2,0,3,6][i]+Math.sin(t*.8+i*2)*4);c.rotate(.08+[-.34,.12,.05,-.16,.38][i]+t*[-.02,.012,.006,-.01,.022][i]);c.translate(-ax,-ay);c.beginPath();q.shape.forEach(([px,py],k)=>k?c.lineTo(px,py):c.moveTo(px,py));c.closePath();c.clip();if(images.t10fleet)c.drawImage(images.t10fleet,512,407,512,240,0,0,512,240);c.restore();
        // Hilo de burbujas de cada fractura.
        for(let b=0;b<5;b++){const u=(t*.5+b*.2+i*.13)%1;c.globalAlpha=.7*(1-u);c.fillStyle='#d6fbf6';c.beginPath();c.arc((ax-244)*apart+Math.sin(t*4+b+i)*6,(ay-156)-u*150,1.5+u*3,0,TAU);c.fill();}c.globalAlpha=1;});c.restore();
      c.fillStyle='rgba(8,30,62,'+(.35+.3*sink)+')';c.fillRect(0,0,v.w,v.h);const eye=Math.max(0,1-ramp(t,2.4,4.6))*(.6+.4*Math.sin(t*11));glow(c,x-14,y+22,130,'190,120,255',eye);
      for(let i=0;i<46;i++){const u=(t*(.16+hash(i)*.2)+hash(i+50))%1,bx=x+(hash(i+9)-.5)*430+Math.sin(t*3+i)*7,by=y+40-u*(y+80),r=2+hash(i+4)*6;c.globalAlpha=(1-u)*.8;c.strokeStyle='#d6fbf6';c.lineWidth=2;c.beginPath();c.arc(bx,by,r,0,TAU);c.stroke();c.fillStyle='#f2fffc';c.fillRect(Math.round(bx-r*.5),Math.round(by-r*.5),2,2);}c.globalAlpha=1;vignette(c,v,.75);
    }},
    // 2 · Las firmas: cada lote se tacha y encima queda un nombre.
    {id:'firmas',dur:6,draw(c,t,v){
      fill(c,v,'#2a2f52','#e89a5a');plate(c,images.t10river,v,{ground:[461,150],u:.3,zoom:1.1});shade(c,v,'rgba(40,22,30,.3)');boards(c,v,128,v.h-128,'#7d5638');glow(c,v.cx+200,110,420,'255,214,150',.3);
      paper(c,v.cx-210,58,420,372,.012);text(c,'TESTIGOS DEL CONSORCIO',24,38,17,'#33261c');c.fillStyle='#75614a';c.fillRect(24,48,372,2);
      NAMES.forEach((name,i)=>{const y=82+i*39,cross=ramp(t,.25+i*.55,.45+i*.55),go=ramp(t,.45+i*.55,.95+i*.55);text(c,'Lote '+String([1,2,3,4,5,12,13][i]).padStart(2,'0'),28,y,14,'#8b7658');if(cross>0){c.fillStyle='#b3322b';c.fillRect(24,y-6,66*cross,3);}
        if(go>0){c.save();c.beginPath();c.rect(108,y-24,170*go,34);c.clip();c.font='italic bold 21px Georgia,serif';c.textAlign='left';c.fillStyle='#1f3f7c';c.fillText(name,110,y);c.restore();writing(c,292,y-3,92,go,i+1);}c.fillStyle='#cbb88c';c.fillRect(24,y+10,372,1);});
      c.restore();flash(c,v,.2*ramp(t,4.4,4.5)*(1-ramp(t,4.5,4.8)),'255,236,190');vignette(c,v,.5);
    }},
    // 3 · Cap deja su etiqueta sobre la mesa. Suena el teléfono.
    {id:'etiqueta',dur:5.4,draw(c,t,v,data){
      fill(c,v,'#23315a','#c0806a');plate(c,images.t10city,v,{u:.6,vy:.9,zoom:1.2});shade(c,v,'rgba(20,18,44,.25)');boards(c,v,FLOOR,v.h-FLOOR,'#5e4636');
      shadow(c,v.cx-130,FLOOR+6,80,.6);calm(c,v.cx-130,FLOOR+6,200,t,data,{look:t<2.7});radio(c,0,v.cx+300,124,100,t,t>1.2&&t<3.4,'VEGA',ramp(t,.9,1.2));
      // Mesa de caballetes, con la etiqueta que cae y el teléfono de obra.
      const x=v.cx+40,y=FLOOR-92;c.fillStyle='#2a1a14';for(const d of [12,226]){c.beginPath();c.moveTo(x+d,y+14);c.lineTo(x+d-14,FLOOR+8);c.lineTo(x+d-4,FLOOR+8);c.lineTo(x+d+10,y+14);c.lineTo(x+d+22,FLOOR+8);c.lineTo(x+d+32,FLOOR+8);c.lineTo(x+d+20,y+14);c.fill();}
      for(let i=0;i<3;i++){c.fillStyle=['#a4714a','#94633f','#7d5134'][i];c.fillRect(x-14,y-4+i*7,284,7);c.fillStyle='rgba(255,220,170,.35)';c.fillRect(x-14,y-4+i*7,284,1);for(let g=0;g<7;g++){c.fillStyle='rgba(50,24,14,.4)';c.fillRect(x-10+hash(g+i*9)*230,y-1+i*7,18+hash(g)*22,1);}}
      const drop=ramp(t,.5,1.1),ty=lerp(y-120,y-8,drop*drop),spin=(1-drop)*1.4;c.save();c.translate(x+62,ty);c.rotate(spin-.06);c.scale(1,lerp(1,.55,drop));c.fillStyle='#4a3520';c.beginPath();c.moveTo(-52,-24);c.lineTo(44,-24);c.lineTo(58,0);c.lineTo(44,24);c.lineTo(-52,24);c.fill();c.fillStyle='#e6d2a0';c.beginPath();c.moveTo(-49,-21);c.lineTo(42,-21);c.lineTo(54,0);c.lineTo(42,21);c.lineTo(-49,21);c.fill();c.fillStyle='#4a3520';c.beginPath();c.arc(42,0,4,0,TAU);c.fill();text(c,'09',-12,13,36,'#4a3520','center');c.restore();
      const ring=t>2.6&&(t-2.6)%1.5<.9,jolt=ring?Math.sin(t*70)*2:0,px=x+190+jolt,py=y-6;
      for(const [col,g] of [['#1a1016',0],['#9c2f2a',3]]){c.fillStyle=col;c.beginPath();c.moveTo(px-42+g,py+0-g*.6);c.lineTo(px-30+g,py-36+g);c.lineTo(px+30-g,py-36+g);c.lineTo(px+42-g,py-g*.6);c.fill();}
      c.fillStyle='#c9493d';c.fillRect(px-26,py-33,52,4);for(const [r,col] of [[14,'#1a1016'],[12,'#e8dcc0'],[5,'#1a1016']]){c.fillStyle=col;c.beginPath();c.arc(px,py-16,r,0,TAU);c.fill();}for(let k=0;k<8;k++){c.fillStyle='#4a3520';c.beginPath();c.arc(px+Math.cos(k*TAU/8)*8.6,py-16+Math.sin(k*TAU/8)*8.6,1.8,0,TAU);c.fill();}
      const lift=ring?-2-Math.abs(Math.sin(t*35))*3:0;for(const [col,g] of [['#1a1016',0],['#7a221f',3]]){c.fillStyle=col;c.beginPath();c.ellipse(px-34,py-42+lift,13-g,11-g,0,0,TAU);c.ellipse(px+34,py-42+lift,13-g,11-g,0,0,TAU);c.fill();c.fillRect(px-34,py-52+lift+g,68,12-g*2);}c.fillStyle='#c9493d';c.fillRect(px-32,py-49+lift,64,2);
      if(ring){c.strokeStyle='#ffe3a0';c.lineWidth=3;for(let k=1;k<4;k++){c.globalAlpha=1-k*.24;for(const d of [0,Math.PI]){c.beginPath();c.arc(px,py-38,48+k*11,d-.5,d+.5);c.stroke();}}c.globalAlpha=1;}
      vignette(c,v,.6);
    }},
    // 4 · La ciudad duerme: las ventanas se apagan y dos estelas cruzan el cielo.
    {id:'ciudad',dur:6.4,draw(c,t,v,data){
      fill(c,v,'#16203f','#3e4a72');plate(c,images.t10city,v,{u:.45+.03*t/6,vy:.75,zoom:1.12});shade(c,v,'rgba(8,12,34,'+(.12+.3*ease(ramp(t,0,5)))+')');stars?.(c,v,t);
      const fly=ramp(t,.4,5),x=lerp(-80,v.w+140,fly),y=120-50*Math.sin(fly*Math.PI*.7);for(const [k,dx,dy,w] of [[1,-70,24,64],[0,0,0,76]]){const g=c.createLinearGradient(x+dx-260,0,x+dx-20,0);g.addColorStop(0,'rgba(255,236,206,0)');g.addColorStop(1,'rgba(255,236,206,.7)');c.fillStyle=g;c.fillRect(x+dx-260,y+dy,240,3);jet(c,k,6,0,x+dx,y+dy-6,w);}
      c.fillStyle='#12101c';c.fillRect(0,FLOOR+10,v.w,v.h);for(let i=-1;i<v.w/52+1;i++){c.fillStyle=i%2?'#3b3340':'#443a46';c.fillRect(i*52,FLOOR+8,50,14);c.fillStyle='#7d6a66';c.fillRect(i*52,FLOOR+8,50,2);}
      shadow(c,v.cx-190,FLOOR+8,90,.6);calm(c,v.cx-190,FLOOR+8,180,t,data,{salute:ramp(t,2.2,3)*(1-ramp(t,4.4,5.2))});
      const end=ease(ramp(t,3.8,5));if(end>0){c.globalAlpha=end;text(c,'FIN DEL CONTRATO',v.cx+132,FLOOR-150,32,'#1a1230','center');text(c,'FIN DEL CONTRATO',v.cx+130,FLOOR-152,32,'#ffe3a0','center');text(c,'Cap Dollar, The Hunter',v.cx+130,FLOOR-124,16,'#d8c7e8','center');c.globalAlpha=1;}
      vignette(c,v,.65);
    }}
  ]});
})(typeof window!=='undefined'?window:globalThis);
