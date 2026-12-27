(function(root){
  'use strict';
  // Planos de la misión 10 (conjunto 'ten'): la lista, las antenas, el plano del núcleo y el hangar,
  // y al final el mar, las firmas, la etiqueta y la ciudad dormida. Todo sale de las hojas del juego.
  const Scenes=root.ArcadeStoryScenes;if(!Scenes)return;
  const {TOP,atlas,put,vessel,FLOOR,TAU,clamp,lerp,ease,ramp,hash,fill,shade,plate,cut,calm,boards,radio,puff,glow,beam,shadow,vignette,seal,flash,stars,prop,desk,ringPx,bubble,silhouette}=Scenes.tools,images=Scenes.images;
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
  function writing(c,x,y,w,go,seed,color='#23407a'){c.fillStyle=color;for(let i=0;i<=70*go;i++){const u=i/70;c.fillRect(Math.round((x+u*w)/2)*2,Math.round((y+Math.sin(u*(17+seed*3)+seed)*5*(1-u*.4)-Math.sin(u*6+seed)*2)/2)*2,i%9<5?4:2,2);}}
  const load={t10sky:'assets/worlds/cielo-cenit.webp',t10isles:'assets/worlds/archipielago-cenit.webp',t10fleet:'assets/sprites/vehiculos-horizonte.webp',t10boats:'assets/sprites/barcos-convoy-8.webp',t10jet:'assets/sprites/interceptor-giro.webp',
    t10base:'assets/sprites/base-cenit.webp',t10relay:'assets/sprites/antena-cenit-8.webp',t10city:'assets/worlds/ciudad-fondo-v2.png',t10river:'assets/worlds/delta-de-hierro.webp',t10dock:'assets/worlds/quimera-vista-del-muelle.webp',t10yard:'assets/sprites/carguero-cenital-3.webp',t10smoke:'assets/sprites/humo-cenit-8.webp',t10mecha:'assets/sprites/centinela-marcha-16.webp',t10tank:'assets/sprites/mini-tanque-salto-v1.png',t10titan:'assets/sprites/titan-nueva-york-v1.png',t10shop:'assets/worlds/mission-05/abismo-submarino-v1.png',t10deep:'assets/worlds/mission-05/fosa-panoramica.webp'};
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
      const shift=ease(ramp(t,.6,5))*96;c.save();c.beginPath();c.rect(px,py+34,262,158);c.clip();for(let i=0;i<13;i++){const ly=py+54+i*24-shift,last=i===9;if(ly<py+28||ly>py+200)continue;text(c,last?'214 · CONVOY':(205+i)+' · cumplido',px+14,ly,14,last?'#ffd37a':i>9?'#6f5a92':'#a08cc4');if(i<9){c.fillStyle='#ff5a52';c.fillRect(px+10,ly-5,148,2);}if(last&&Math.sin(t*9)>-.2&&t>3){c.fillStyle='#ffd37a';c.fillRect(px+4,ly-10,6,10);}}c.restore();
      vignette(c,v,.6);
    }},
    // 2 · El archipiélago desde arriba: tres antenas y el haz que las une.
    {id:'antenas',dur:5,draw(c,t,v){
      fill(c,v,'#0d2050','#0d2050');plate(c,images.t10isles,v,{u:.12+.05*t/5,vy:.35+.03*t/5,zoom:1.5});shade(c,v,'rgba(8,12,44,.22)');
      const spots=[[v.cx-232,316],[v.cx+30,176],[v.cx+252,330]],link=ramp(t,1.8,3.4);
      c.lineWidth=3;for(let i=0;i<3;i++){const a=spots[i],b=spots[(i+1)%3],u=clamp(link*3-i);if(u<=0)continue;c.strokeStyle='rgba(190,130,255,'+(.5+.3*Math.sin(t*8+i))+')';c.setLineDash([12,8]);c.lineDashOffset=-t*40;c.beginPath();c.moveTo(a[0],a[1]-30);c.lineTo(lerp(a[0],b[0],u),lerp(a[1],b[1],u)-30);c.stroke();}c.setLineDash([]);
      spots.forEach(([x,y],i)=>{const u=ramp(t,.2+i*.45,.7+i*.45);if(!u)return;cut(c,images.t10relay,[(Math.floor(t*5+i*3)%8)*128,0,128,136],x,y-8*(1-ease(u)),150,{alpha:u});
        const r=86+18*(1-ease(u))+4*Math.sin(t*3+i);for(let k=0;k<4;k++){const a=k*TAU/4+t*.5;ringPx(c,x,y,r,r,'#ffb45c',1,{from:a,to:a+.7});}c.fillStyle='rgba(8,10,30,.72)';c.fillRect(Math.round(x-44),Math.round(y+r+4),88,22);text(c,'ANTENA '+(i+1),x,y+r+20,15,'#ffe0a4','center');});
      vignette(c,v,.65);
    }},
    // 3 · El plano del núcleo: un asiento con dos números.
    {id:'plano',dur:5.6,draw(c,t,v){
      fill(c,v,'#17131c','#2a1f22');desk(c,v);glow(c,v.cx-170,60,430,'255,196,120',.2+.02*Math.sin(t*13));
      // La luz de la linterna recorre el plano y lo va descubriendo.
      const x=v.cx-236,y=54,w=472,h=360,go=ease(ramp(t,.3,2.2)),cx=228,cy=196;c.save();c.translate(v.cx,y+h/2);c.rotate(-.018);c.translate(-w/2,-h/2);prop(c,'plano',w/2,h/2);
      const dark=c.createLinearGradient(-40+go*(w+120),0,60+go*(w+120),0);dark.addColorStop(0,'rgba(8,10,22,0)');dark.addColorStop(1,'rgba(8,10,22,.78)');if(go<1){c.fillStyle=dark;c.fillRect(-4,-4,w+8,h+8);}
      const a=ramp(t,2.3,2.7),b=ramp(t,3.4,3.8);text(c,'NÚCLEO · 1 PLAZA',34,38,14,'#d8efff');
      if(a>0){c.globalAlpha=a;c.fillStyle='#ffb45c';for(let i=0;i<=20;i++)c.fillRect(Math.round((cx+30+i*4.6)/2)*2,Math.round((cy-24-i*3.8)/2)*2,4,4);c.fillRect(350,94,88,4);text(c,'LOTE 09',352,88,20,'#ffd37a');}
      if(b>0){c.globalAlpha=b;c.fillStyle='#ffb45c';for(let i=0;i<=20;i++)c.fillRect(Math.round((cx+30+i*4.6)/2)*2,Math.round((cy+16+i*1.8)/2)*2,4,4);c.fillRect(350,250,88,4);text(c,'LOTE 13',352,243,20,'#ff9a8a');text(c,'(reserva)',352,272,13,'#ffc8bc');}
      c.globalAlpha=1;c.restore();flash(c,v,.25*ramp(t,2.25,2.3)*(1-ramp(t,2.3,2.5)),'255,226,170');vignette(c,v,.7);
    }},
    // 4 · Los ensayos: tres máquinas a oscuras, cada una con su asiento vacío.
    {id:'ensayos',dur:6,draw(c,t,v){
      fill(c,v,'#0d0f1a','#1c1a26');plate(c,images.t10shop,v,{band:[0,516,1536,508],ground:[905,FLOOR],u:.3+.05*t/6,zoom:1.12});shade(c,v,'rgba(8,8,26,.7)');
      const push=1+.05*ease(ramp(t,0,6)),list=[[v.cx-270,'08 · CENTINELA',.3],[v.cx-28,'10 · TANQUE',1.5],[v.cx+274,'TITÁN DE ACERO',2.7]];c.save();c.translate(v.cx,FLOOR);c.scale(push,push);c.translate(-v.cx,-FLOOR);
      list.forEach(([x,name,at],i)=>{
        const on=t<at?0:t<at+.12?1:t<at+.22?.2:1,look=.34+.66*on;if(on)beam(c,x,TOP-30,Math.PI,430,108,'255,232,190',.3*on);shadow(c,x,FLOOR,150,.7);
        // Sin foco, la máquina es solo un perfil: se tiñe su propia figura, no un rectángulo.
        const [key,cols,rows,size,flip]=[['t10mecha',4,4,220,true],['t10tank',4,3,112,false],['t10titan',4,4,250,false]][i],sheet=atlas(key,cols,rows),f=sheet?.frames[0];
        if(f){const pivot=sheet.cw/2-f[0];put(c,sheet,0,x,FLOOR,size,{flip});if(look<1)silhouette(c,sheet.image,[...f,0,pivot],x,FLOOR,size/sheet.ref,'#090a15',(1-look)*1.3,flip);}
        const seat=[[x+34,FLOOR-168],[x+2,FLOOR-92],[x-6,FLOOR-196]][i],mark=ramp(t,at+.35,at+.75);if(mark>0){const r=lerp(46,28,ease(mark));c.globalAlpha=mark;for(let k=0;k<4;k++){const a=k*TAU/4+t*.6;ringPx(c,seat[0],seat[1],r,r,'#ffb45c',1,{from:a,to:a+1});}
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
      fill(c,v,'#2f7f9c','#06122c');plate(c,images.t10deep,v,{u:.36+.02*t/6,vy:.08+.5*ease(ramp(t,-1,6)),zoom:1.06});shade(c,v,'rgba(16,60,96,.3)');for(let i=0;i<7;i++)beam(c,v.cx-300+i*110+Math.sin(t*.4+i)*20,-30,Math.PI+(i-3)*.09,520,60,'190,240,236',.1);
      const sink=ease(ramp(t,-1,6)),x=v.cx+Math.sin(t*.5)*10,y=120+sink*190;c.save();c.translate(x,y);c.scale(1.02-sink*.14,1.02-sink*.14);
      // Los cinco trozos en que se partió, cada uno a su ritmo.
      (root.ArcadeCenitStage?.SHARDS||[]).forEach((q,i)=>{const [ax,ay]=q.at,apart=1.16+t*.035;c.save();c.translate((ax-244)*apart,(ay-156)*1.1+[46,8,-6,20,58][i]+t*[5,2,0,3,6][i]+Math.sin(t*.8+i*2)*4);c.rotate(.08+[-.34,.12,.05,-.16,.38][i]+t*[-.02,.012,.006,-.01,.022][i]);c.translate(-ax,-ay);c.beginPath();q.shape.forEach(([px,py],k)=>k?c.lineTo(px,py):c.moveTo(px,py));c.closePath();c.clip();if(images.t10fleet)c.drawImage(images.t10fleet,512,407,512,240,0,0,512,240);c.restore();
        // Hilo de burbujas de cada fractura.
        for(let b=0;b<5;b++){const u=(t*.5+b*.2+i*.13)%1;bubble(c,(ax-244)*apart+Math.sin(t*4+b+i)*6,(ay-156)-u*150,4+u*6,.7*(1-u));}});c.restore();
      c.fillStyle='rgba(8,30,62,'+(.35+.3*sink)+')';c.fillRect(0,0,v.w,v.h);const eye=Math.max(0,1-ramp(t,2.4,4.6))*(.6+.4*Math.sin(t*11));glow(c,x-14,y+22,84,'190,120,255',eye*.7);
      for(let i=0;i<46;i++){const u=(t*(.16+hash(i)*.2)+hash(i+50))%1,bx=x+(hash(i+9)-.5)*430+Math.sin(t*3+i)*7,by=y+40-u*(y+80),r=2+hash(i+4)*6;bubble(c,bx,by,r*2,(1-u)*.8);}vignette(c,v,.75);
    }},
    // 2 · Las firmas: cada lote se tacha y encima queda un nombre.
    {id:'firmas',dur:6,draw(c,t,v){
      fill(c,v,'#2a2f52','#e89a5a');plate(c,images.t10river,v,{ground:[461,150],u:.3,zoom:1.1});shade(c,v,'rgba(40,22,30,.3)');boards(c,v,128,v.h-128,'#7d5638');glow(c,v.cx+200,110,420,'255,214,150',.3);
      c.save();c.translate(v.cx,244);c.rotate(.012);c.translate(-210,-186);prop(c,'acta',214,184);text(c,'TESTIGOS DEL CONSORCIO',24,62,17,'#33261c');c.fillStyle='#75614a';c.fillRect(24,70,372,2);
      NAMES.forEach((name,i)=>{const y=98+i*37,cross=ramp(t,.25+i*.55,.45+i*.55),go=ramp(t,.45+i*.55,.95+i*.55);text(c,'Lote '+String([1,2,3,4,5,12,13][i]).padStart(2,'0'),28,y,14,'#8b7658');if(cross>0){c.fillStyle='#b3322b';c.fillRect(24,y-6,66*cross,3);}
        if(go>0){c.save();c.beginPath();c.rect(108,y-24,170*go,34);c.clip();c.font='italic bold 21px Georgia,serif';c.textAlign='left';c.fillStyle='#1f3f7c';c.fillText(name,110,y);c.restore();writing(c,292,y-3,92,go,i+1);}c.fillStyle='#cbb88c';c.fillRect(24,y+10,372,1);});
      c.restore();flash(c,v,.2*ramp(t,4.4,4.5)*(1-ramp(t,4.5,4.8)),'255,236,190');vignette(c,v,.5);
    }},
    // 3 · Cap deja su etiqueta sobre la mesa. Suena el teléfono.
    {id:'etiqueta',dur:5.4,draw(c,t,v,data){
      fill(c,v,'#23315a','#c0806a');plate(c,images.t10city,v,{u:.6,vy:.9,zoom:1.2});shade(c,v,'rgba(20,18,44,.25)');boards(c,v,FLOOR,v.h-FLOOR,'#5e4636');
      shadow(c,v.cx-130,FLOOR+6,80,.6);calm(c,v.cx-130,FLOOR+6,200,t,data,{look:t<2.7});radio(c,0,v.cx+300,124,100,t,t>1.2&&t<3.4,'VEGA',ramp(t,.9,1.2));
      // Mesa de caballetes, con la etiqueta que cae y el teléfono de obra.
      const x=v.cx+40,y=FLOOR-96;shadow(c,x+130,FLOOR+10,330,.6);prop(c,'mesa',x+126,FLOOR+18,{floor:true});
      const drop=ramp(t,.5,1.1),hop=ramp(t,1.1,1.35),ty=lerp(y-150,y-10,drop*drop)-Math.sin(hop*Math.PI)*8,spin=(1-drop)*1.4;c.save();c.translate(x+92,ty);c.rotate(spin-.05);c.scale(1,lerp(1,.62,drop));prop(c,'chapa09',0,0,{k:.8});c.restore();
      const ring=t>2.6&&(t-2.6)%1.5<.9,px=x+206,py=y+4;prop(c,'telefono',px+(ring?Math.round(Math.sin(t*70))*2:0),py+8,{floor:true,i:ring?Math.floor(t*22)%6:0,k:.9});
      if(ring)for(let k=1;k<4;k++)for(const d of [0,Math.PI])ringPx(c,px,py-54,50+k*13,50+k*13,'#ffe3a0',1-k*.24,{from:d-.5,to:d+.5});
      vignette(c,v,.6);
    }},
    // 4 · Lo que queda: un muelle de noche y un papel con un sello sin tachar.
    {id:'cobalto',dur:7,draw(c,t,v,data){
      const push=ease(ramp(t,0,7));fill(c,v,'#2a1050','#1a1238');plate(c,images.t10dock,v,{ground:[760,724],u:.5+.02*push,zoom:1.16+.1*push});shade(c,v,'rgba(10,8,34,'+(.3+.12*push)+')');
      // La luz del faro barre el agua y el puerto parpadea al fondo.
      const sweep=Math.sin(t*.7);beam(c,v.cx+320,FLOOR-190,Math.PI/2+1.1*sweep,560,70,'255,226,170',.16);
      boards(c,v,FLOOR,v.h-FLOOR,'#4a3a48');shadow(c,v.cx-250,FLOOR+8,90,.6);calm(c,v.cx-250,FLOOR+8,186,t,data,{look:true});radio(c,0,v.cx+280,120,100,t,t>.5&&t<4.2,'VEGA',ramp(t,.3,.6));
      const land=ease(ramp(t,1.3,2.2)),px=v.cx+36,py=lerp(-320,96,land);c.save();c.translate(px,py);c.rotate((1-land)*.6-.04);prop(c,'carta',4,148);text(c,'MANIFIESTO DE CARGA',0,52,15,'#33261c','center');c.fillStyle='#75614a';for(let i=0;i<5;i++){for(let q=0;q<110+((i*37)%50);q+=2)if((q*5+i*7)%26<20)c.fillRect(-84+q,72+i*20,2,5);}
      const stamp=ramp(t,2.7,2.86);if(stamp>0){const k=1+1.6*(1-stamp);c.save();c.translate(0,214);c.rotate(-.13);c.scale(k,k);c.globalAlpha=stamp;c.strokeStyle='#1f55b0';c.lineWidth=4;c.strokeRect(-88,-25,176,46);text(c,'PUERTO COBALTO',0,5,18,'#1f55b0','center');c.restore();}
      const name=ramp(t,3.7,4.7);if(name>0){c.save();c.beginPath();c.rect(-90,238,180*name,30);c.clip();text(c,'Reina de Hierro · 06:00',0,258,14,'#8c2f2a','center');c.restore();}c.restore();
      flash(c,v,.22*clamp(1-Math.abs(t-2.86)*8),'190,214,255');vignette(c,v,.7);
    }},
    // 5 · La ciudad duerme: las ventanas se apagan y dos estelas cruzan el cielo.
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
