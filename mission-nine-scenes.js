(function(root){
  'use strict';
  // Planos de la misión 09 (conjunto 'nine'): la orden, el convoy, la compuerta y la caja 13, y
  // al final los nombres, la etiqueta y el hangar. Personas, barcos y naves salen de las hojas del juego.
  const Scenes=root.ArcadeStoryScenes;if(!Scenes)return;
  const {TOP,FLOOR,TAU,clamp,lerp,ease,ramp,hash,fill,shade,plate,cut,vessel,heli,glow,beam,rain,shadow,vignette,seal,crate,boards,calm,radio,flash}=Scenes.tools,images=Scenes.images;
  const river=(c,v,u,zoom,ground)=>plate(c,images.n9river,v,{ground,u,zoom});
  // El agua: la pintura del delta con su horizonte (fila 440) a la altura H.
  const HORIZON=440;
  function water(c,v,H,u,zoom=1.12){const bg=river(c,v,u,zoom,[HORIZON,H]);return{bg,H:bg?bg.py(HORIZON):H};}
  const boat=(c,sea,i,x,y,t,flip)=>vessel(c,images.n9boats,sea.H,i,x,y,t,flip);
  // Olas en primer plano: franjas que se mueven con el tiempo.
  function waves(c,v,t,y,color='#8fd0c4',count=26){for(let i=0;i<count;i++){const w=18+hash(i)*46,x=((hash(i+9)*v.w*1.2-t*(14+hash(i+4)*26))%(v.w+90)+v.w+90)%(v.w+90)-60;c.globalAlpha=.25+.35*Math.abs(Math.sin(t*1.3+i));c.fillStyle=color;c.fillRect(Math.round(x),Math.round(y+hash(i+30)*(v.h-y)),Math.round(w),2);}c.globalAlpha=1;}
  // La compuerta: hoja y marco de la hoja de la misión. open va de 0 a 1.
  function gate(c,x,y,size,open){const k=size/150,img=images.n9gate;if(!img)return;c.save();c.imageSmoothingEnabled=false;c.beginPath();c.rect(x-size*.3,y-size*.79,size*.6,size*.79);c.clip();c.drawImage(img,300,0,300,300,x-size/2,y-size-open*size*.7,size,size);c.restore();c.drawImage(img,0,0,300,300,x-size/2,y-size,size,size);
    for(const side of [-1,1]){if(open>.95){c.fillStyle='#5cd684';c.fillRect(x+side*56.5*k-2.5*k,y-size+3*k,5*k,3.4*k);}glow(c,x+side*56.5*k,y-size+4.5*k,26*k,open>.95?'92,214,132':'255,70,60',.5);}}
  // El Contramaestre: fila y cuadro de su hoja, con la escala de la torre. Mira a la izquierda salvo flip.
  function foreman(c,row,col,x,y,size,flip=false,alpha=1){const img=images.n9foreman;if(!img)return;const w=img.width/8,h=img.height/5;c.save();c.globalAlpha*=alpha;c.translate(Math.round(x),Math.round(y));if(flip)c.scale(-1,1);c.drawImage(img,col*w,row*h,w,h,-w*size/h/2,-size,w*size/h,size);c.restore();}
  function carrier(c,x,y,w,t,alpha=1){cut(c,images.n9fleet,[512,407,512,240],x,y,w,{alpha});const k=w/512;for(const [dx,dy] of [[-12,42],[-177,64],[-124,78],[102,78],[163,60]])glow(c,x+dx*k,y+dy*k,w*.07,'181,120,255',alpha*(.45+.25*Math.sin(t*5+dx)));}
  Scenes.register('nine',{n9river:'assets/worlds/delta-de-hierro.webp',n9rig:'assets/worlds/delta-torre-petrolera.webp',n9boats:'assets/sprites/barcos-convoy-8.webp',n9gate:'assets/sprites/compuerta-delta-3.webp',
    n9foreman:'assets/sprites/delta-contramaestre.webp',n9flag:'assets/sprites/patrullera-insignia-2.webp',n9faces:'assets/sprites/retratos-radio-v2.webp'},{intro:[
    // 1 · La última hoja: la firma del Comandante y una lista que se va tachando sola.
    {id:'orden',dur:5,draw(c,t,v){
      fill(c,v,'#0c1220','#241a22');water(c,v,300,.2,1.3);shade(c,v,'rgba(8,10,20,.72)');
      const x=Math.round(v.cx-150),y=Math.round(66+10*(1-ease(ramp(t,0,.9)))),w=300,h=350;
      glow(c,v.cx,150,330,'255,196,120',.24+.02*Math.sin(t*13));
      c.fillStyle='#05070c';c.fillRect(x+8,y+8,w,h);c.fillStyle='#e6d9b8';c.fillRect(x,y,w,h);c.fillStyle='#cdbd95';c.fillRect(x,y+h-6,w,6);c.fillRect(x+w-5,y,5,h);
      seal(c,x+46,y+44,20,'#8c2f2a');c.fillStyle='#33261c';c.font='bold 21px Consolas,monospace';c.textAlign='left';c.fillText('ORDEN DE CIERRE',x+78,y+42);c.font='11px Consolas,monospace';c.fillStyle='#75614a';c.fillText('Todo el que vio al Consorcio',x+79,y+60);
      ['Los obreros de la torre','La gente de La Fosa','La tripulación del tren','Los del centro comercial','La policía de la plaza','Vega · piloto','Lote 09'].forEach((name,i)=>{
        const py=y+100+i*29,done=ramp(t,1+i*.42,1.3+i*.42);c.fillStyle='#33261c';c.font='bold 14px Consolas,monospace';c.fillText(name,x+34,py);c.fillStyle='#75614a';c.fillRect(x+20,py-8,7,7);
        if(done>0){c.fillStyle='#b3322b';c.fillRect(x+30,py-6,Math.round((name.length*7.8+8)*done),3);}});
      const sign=ramp(t,3.9,4.7);c.strokeStyle='#23407a';c.lineWidth=3;c.beginPath();for(let i=0;i<=40*sign;i++){const u=i/40,px=x+150+u*112,py=y+318+Math.sin(u*21)*9*(1-u*.5)-u*6;c[i?'lineTo':'moveTo'](px,py);}c.stroke();
      vignette(c,v,.7);
    }},
    // 2 · Los tres barcos bajan por el delta con el helicóptero de Vega encima.
    {id:'convoy',dur:5.4,draw(c,t,v){
      fill(c,v,'#2c3b5e','#e07a4a');const sea=water(c,v,222+6*Math.sin(t*.5),.1+.03*t,1.12);waves(c,v,t,300);
      const go=t*26;boat(c,sea,1,v.cx+250+go*.45,296,t);boat(c,sea,2,v.cx-250+go*.7,334,t);
      const hx=v.cx+lerp(-380,120,ease(ramp(t,0,5.2))),hy=140+Math.sin(t*1.8)*6;beam(c,hx+60,hy+30,Math.PI-.18+Math.sin(t*.9)*.1,250,54,'226,240,255',.24);
      boat(c,sea,0,v.cx+20+go,398,t);waves(c,v,t*1.2,412,'#c9efe2',12);
      heli(c,hx,hy,270,t,{tilt:.05});vignette(c,v,.5);
    }},
    // 3 · La compuerta cae delante del convoy y el nivel del agua empieza a bajar.
    {id:'presa',dur:5.4,draw(c,t,v){
      fill(c,v,'#2d3a52','#b0644a');const shut=ramp(t,.6,1.5)**2,slam=ramp(t,1.5,1.62)*(1-ramp(t,1.62,2.2)),drop=ease(ramp(t,2.2,5.2))*26;
      c.save();c.translate(0,slam*Math.sin(t*70)*5);
      // La compuerta va en el vano que el cuadro ya tiene pintado en la presa, a su mismo tamaño.
      const near=1.7,sea=water(c,v,270,1,near/Math.max(v.w/1152,v.h/768));shade(c,v,'rgba(16,18,34,.3)');
      const gx=sea.bg?sea.bg.px(1003):v.cx+230,base=sea.bg?sea.bg.py(476):331,size=176*near,k=size/150;
      // Al bajar el agua queda al aire la piedra mojada del pie.
      // Con la hoja arriba se ve el río que sigue al otro lado.
      if(shut<1&&images.n9river)c.drawImage(images.n9river,236,334,150,138,gx-size*.3,base-size*.79,size*.6,size*.79);
      gate(c,gx,base-drop,size,1-shut);
      if(drop>1&&images.n9gate){const y=Math.round(base-drop)-1,wet=[[2,31],[119,31]];for(const [x,w] of [...wet,[33,86]]){c.fillStyle=w>40?'#2c211c':'#233a38';c.fillRect(gx-size/2+x*k,y,w*k,drop+2);c.fillStyle='rgba(120,170,140,.35)';for(let i=0;i<w/5;i++)c.fillRect(gx-size/2+(x+i*5+hash(i+x)*3)*k,y+hash(i+x+9)*drop*.7,2*k,drop*.3);}}
      c.fillStyle='#d8f4ea';for(let i=0;i<34;i++){c.globalAlpha=.35+.5*Math.abs(Math.sin(t*3+i));c.fillRect(Math.round(gx-size*.56+hash(i)*size*1.12+Math.sin(t*3+i)*4),Math.round(base+hash(i+4)*8-2),8+hash(i+7)*22,2);}c.globalAlpha=1;
      boat(c,sea,2,gx-430+14*ease(ramp(t,0,1.6)),322,t);boat(c,sea,1,gx-262+22*ease(ramp(t,0,1.6)),356,t);boat(c,sea,0,Math.max(150,gx-560)+34*ease(ramp(t,0,1.8)),424,t);
      // La hoja golpea el agua y levanta una pared de espuma.
      for(let i=0;i<60;i++){const born=1.46+hash(i)*.16,u=ramp(t,born,born+.7+hash(i+4)*.5);if(u>0&&u<1){const s=4+Math.round(hash(i+2)*7*(1-u));c.globalAlpha=1-u;c.fillStyle=i%3?'#d8f4ea':'#8fd0c4';c.fillRect(Math.round(gx+(hash(i+7)-.5)*size*.62*(1+u*.7)),Math.round(base-Math.sin(u*Math.PI)*(50+hash(i)*130)),s,s);}}c.globalAlpha=1;
      waves(c,v,t*(1-.5*ramp(t,1.5,4)),404,'#8fd0c4',18);for(const side of [-1,1])beam(c,gx+side*56*k,base-size+8,Math.sin(t*1.1+side*2)*.7+Math.PI,420,60,'255,90,70',.13);c.restore();vignette(c,v,.6);
    }},
    // 4 · El hombre que clava las cajas. La 13 lleva agujeros para respirar.
    {id:'trece',dur:5.6,draw(c,t,v){
      const push=1+.1*ease(ramp(t,.4,5.6));c.save();c.translate(v.cx+40,FLOOR);c.scale(push,push);c.translate(-v.cx-40,-FLOOR);
      fill(c,v,'#171c2c','#4b3230');plate(c,images.n9rig,v,{band:[300,150,640,430],u:.5,vy:.7,zoom:1.05});shade(c,v,'rgba(12,12,24,.56)');boards(c,v,FLOOR,v.h-FLOOR,'#5a4132');
      const lamp=v.cx+30+Math.sin(t*1.1)*16;beam(c,lamp,TOP-40,Math.PI,460,190,'255,214,150',.2);
      for(const [cell,x,w,up] of [[1,-352,118,0],[2,-238,112,0],[0,-296,108,83]]){shadow(c,v.cx+x,FLOOR-up,w,.5);crate(c,v.cx+x,FLOOR-up,w,cell,.62);}
      const x=v.cx+16,w=270,h=w*199/278;shadow(c,x,FLOOR,w*1.1,.6);crate(c,x,FLOOR,w,3);glow(c,x-20,FLOOR-h*.55,210,'255,190,110',.2);
      // Algo de aliento sale por los agujeros: la caja ya está pensada para alguien.
      for(let i=0;i<6;i++){const u=(t*.5+i*.23)%1;c.globalAlpha=(1-u)*.3;c.fillStyle='#dfe9ea';c.beginPath();c.arc(x-w/2+(48+i*24)*w/278,FLOOR-h+50*w/278-u*34,3+u*8,0,TAU);c.fill();}c.globalAlpha=1;
      // Un martillazo por segundo con la llave: levanta, golpea, chispa.
      const beat=(t*1.15)%1,col=beat<.5?3:beat<.62?4:beat<.8?5:6,hit=beat>.62&&beat<.76,px=x+w/2-6,py=FLOOR-112;
      shadow(c,v.cx+262,FLOOR,110,.6);foreman(c,1,col,v.cx+258,FLOOR+6,250);
      if(hit)for(let i=0;i<14;i++){const u=(beat-.62)/.14;c.fillStyle=i%2?'#ffe08a':'#ff9a4a';c.fillRect(Math.round(px-Math.cos(i*1.3)*u*(30+hash(i)*40)),Math.round(py-Math.sin(i*1.7)*u*40),4,4);}
      glow(c,px,py,70,'255,210,120',hit?.8:0);c.restore();rain(c,v,t,.16);vignette(c,v,.75);
    }}
  ]});
  Scenes.register('nine:finale',{n9sky:'assets/worlds/cielo-cenit.webp',n9fleet:'assets/sprites/vehiculos-horizonte.webp'},{});
  Scenes.register('nine',{},{finale:[
    // 1 · Mar abierto: los tres barcos juntos y, de cada uno, un nombre por la radio.
    {id:'nombres',dur:6,draw(c,t,v){
      fill(c,v,'#3a3f6e','#f08a52');const sea=water(c,v,226+5*Math.sin(t*.5),.05,1.1);waves(c,v,t,300);
      const go=t*13,list=[[2,-236+go*.5,302,'«Tomás Arrieta»',1.9],[1,236+go*.6,336,'«Elena Ruiz»',3.2],[0,-60+go,400,'«Rosa Medina»',.6]];
      for(const [i,dx,y,name,at] of list){const x=v.cx+dx,w=(y-sea.H)*1.95;boat(c,sea,i,x,y,t);
        const top=y-w*.62,on=ease(ramp(t,at,at+.35)),off=1-ramp(t,5.3,5.9);
        for(let k=0;k<3;k++){const u=((t-at)*.6+k/3)%1;if(t<at)break;c.globalAlpha=(1-u)*.8*off;c.strokeStyle='#ffe3a0';c.lineWidth=2;c.beginPath();c.arc(x-w*.15,top,w*(.03+.13*u),-Math.PI*.85,-Math.PI*.15);c.stroke();}
        if(on>0){const size=Math.round(17+w*.03);c.globalAlpha=on*off;c.font='bold '+size+'px Consolas,monospace';c.textAlign='center';const shown=name.slice(0,Math.ceil(name.length*ramp(t,at,at+.8)));c.fillStyle='rgba(12,12,30,.75)';c.fillText(shown,x+2,top-w*.12+2);c.fillStyle='#ffe9b8';c.fillText(shown,x,top-w*.12);}
        c.globalAlpha=1;}
      waves(c,v,t*1.2,412,'#c9efe2',12);vignette(c,v,.45);
    }},
    // 2 · La etiqueta de la caja 13, rota en dos, con Vega al otro lado de la radio.
    {id:'etiqueta',dur:6,draw(c,t,v,data){
      fill(c,v,'#2a2f52','#c4643f');water(c,v,250,.34,1.2);shade(c,v,'rgba(20,16,34,.36)');boards(c,v,FLOOR,v.h-FLOOR,'#6b4a33');
      const x=v.cx-230;shadow(c,x,FLOOR+6,100,.55);calm(c,x,FLOOR+6,200,t,data,{look:t<3.4});
      const tx=v.cx+50,split=ease(ramp(t,2.6,3.8)),fall=ramp(t,3,6),come=ease(ramp(t,0,.7));
      for(const side of [-1,1]){c.save();c.globalAlpha=come;c.translate(tx+side*(split*50),226+(1-come)*40+fall**2*190*split);c.rotate(side*split*.34+Math.sin(t*1.4)*.012);c.beginPath();
        if(side<0){c.moveTo(-126,-62);for(let i=0;i<=6;i++)c.lineTo((i%2?7:-6),-62+i*20.6);c.lineTo(-126,62);}else{c.moveTo(126,-62);for(let i=0;i<=6;i++)c.lineTo((i%2?7:-6),-62+i*20.6);c.lineTo(126,62);}
        c.closePath();c.fillStyle='#e6d2a0';c.fill();c.strokeStyle='#4a3520';c.lineWidth=4;c.stroke();c.clip();
        for(let i=0;i<70;i++){c.globalAlpha=come*.18;c.fillStyle=i%2?'#a5875a':'#fff3cf';c.fillRect((hash(i)-.5)*252,(hash(i+80)-.5)*124,3+hash(i+5)*16,2);}c.globalAlpha=come;
        c.fillStyle='#4a3520';c.beginPath();c.arc(-106,-42,8,0,TAU);c.fill();
        c.textAlign='center';c.font='bold 30px Consolas,monospace';c.fillText('VEGA',4,-14);c.font='bold 19px Consolas,monospace';c.fillText('PILOTO · VIVA',4,16);seal(c,86,40,12,'#8c2f2a');c.font='bold 15px Consolas,monospace';c.fillStyle='#8c2f2a';c.fillText('LOTE 13',-60,46);c.restore();}
      // Trocitos de cartón al rasgarla.
      for(let i=0;i<18;i++){const u=ramp(t,2.62+hash(i)*.3,3.9+hash(i));if(u>0&&u<1){c.globalAlpha=1-u;c.fillStyle='#e6d2a0';c.fillRect(Math.round(tx+(hash(i+3)-.5)*160*u),Math.round(170+hash(i+6)*110+u*u*170),4,4);}}c.globalAlpha=1;
      radio(c,0,v.cx+300,166,112,t,t>.9&&t<2.5,'VEGA',ramp(t,.4,.7));
      flash(c,v,.3*ramp(t,2.55,2.62)*(1-ramp(t,2.62,2.9)),'255,236,190');vignette(c,v,.6);
    }},
    // 3 · El Cénit gira sin que nadie se lo pida, y dos aviones salen a su encuentro.
    {id:'hangar',dur:5.6,draw(c,t,v){
      fill(c,v,'#241f45','#c25a62');plate(c,images.n9sky,v,{u:.3+.02*t,vy:.35,zoom:1.16});shade(c,v,'rgba(18,12,38,.3)');
      const near=ease(ramp(t,0,5.6));carrier(c,v.cx+70-30*near,150+8*Math.sin(t*.8),330+70*near,t,ease(ramp(t,.1,1.1)));
      for(let i=0;i<4;i++)beam(c,v.cx+70-90+i*60,190,Math.PI+Math.sin(t*.7+i)*.4,420,46,'181,120,255',.13*ramp(t,1,2));
      const go=ease(ramp(t,1.5,5.6));for(const [k,dx,dy,w] of [[1,-150,60,170],[0,0,0,260]]){const x=v.cx-420+dx+go*470,y=470+dy*.4-go*150-k*46;cut(c,images.n9fleet,[0,352,512,352],x,y,w,{rotate:-.1});glow(c,x-w*.36,y+w*.17,w*.2,'255,170,90',.5+.3*Math.sin(t*30+k));}
      vignette(c,v,.6);
    }}
  ]});
})(typeof window!=='undefined'?window:globalThis);
