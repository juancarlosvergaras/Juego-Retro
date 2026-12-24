(function(root){
  'use strict';
  // Planos de la misión 09 (conjunto 'nine'): la orden, el convoy, la compuerta y la caja 13, y
  // al final los nombres, la etiqueta y el hangar. Personas, barcos y naves salen de las hojas del juego.
  const Scenes=root.ArcadeStoryScenes;if(!Scenes)return;
  const {FLOOR,TAU,clamp,lerp,ease,ramp,hash,fill,shade,plate,cut,frame,hunter,cityHunter,heli,glow,beam,rain,smoke,shadow,vignette,seal,crate,flash}=Scenes.tools,images=Scenes.images;
  const SEA=[461,FLOOR+4];
  const river=(c,v,u=.3,zoom=1.2,ground=SEA)=>plate(c,images.n9river,v,{ground,u,zoom});
  function boat(c,i,x,y,w,t,flip=false){c.save();c.translate(x,y+Math.sin(t*2+i*1.9)*w*.012);c.rotate(Math.sin(t*1.6+i)*.012);cut(c,images.n9boats,[(Math.floor(t*9)+i*3)%8*300,i%3*210,300,210],0,-w*.29,w*1.2,{flip});c.restore();}
  // Olas en primer plano: franjas que se mueven con el tiempo.
  function waves(c,v,t,y,color='#8fd0c4',count=26){for(let i=0;i<count;i++){const w=18+hash(i)*46,x=((hash(i+9)*v.w*1.2-t*(14+hash(i+4)*26))%(v.w+90)+v.w+90)%(v.w+90)-60;c.globalAlpha=.25+.35*Math.abs(Math.sin(t*1.3+i));c.fillStyle=color;c.fillRect(Math.round(x),Math.round(y+hash(i+30)*(v.h-y)),Math.round(w),2);}c.globalAlpha=1;}
  // La compuerta: hoja y marco de la hoja de la misión. open va de 0 a 1.
  function gate(c,x,y,size,open){const k=size/150,img=images.n9gate;if(!img)return;c.save();c.imageSmoothingEnabled=false;c.beginPath();c.rect(x-size*.3,y-size*.79,size*.6,size*.79);c.clip();c.drawImage(img,300,0,300,300,x-size/2,y-size-open*size*.7,size,size);c.restore();c.drawImage(img,0,0,300,300,x-size/2,y-size,size,size);
    for(const side of [-1,1]){if(open>.95){c.fillStyle='#5cd684';c.fillRect(x+side*56.5*k-2.5*k,y-size+3*k,5*k,3.4*k);}glow(c,x+side*56.5*k,y-size+4.5*k,26*k,open>.95?'92,214,132':'255,70,60',.5);}}
  // El Contramaestre: fila y cuadro de su hoja, con la escala de la torre. Mira a la izquierda salvo flip.
  function foreman(c,row,col,x,y,size,flip=false,alpha=1){const img=images.n9foreman;if(!img)return;const w=img.width/8,h=img.height/5;c.save();c.globalAlpha*=alpha;c.translate(Math.round(x),Math.round(y));if(flip)c.scale(-1,1);c.drawImage(img,col*w,row*h,w,h,-w*size/h/2,-size,w*size/h,size);c.restore();}
  const number=(c,text,x,y,size,color='#f7cf74')=>{c.save();c.font='bold '+size+'px Consolas,monospace';c.textAlign='center';c.fillStyle='#1b140d';c.fillText(text,x+2,y+2);c.fillStyle=color;c.fillText(text,x,y);c.restore();};
  function carrier(c,x,y,w,t,alpha=1){cut(c,images.n9fleet,[512,407,512,240],x,y,w,{alpha});const k=w/512;for(const [dx,dy] of [[-12,42],[-177,64],[-124,78],[102,78],[163,60]])glow(c,x+dx*k,y+dy*k,w*.07,'181,120,255',alpha*(.45+.25*Math.sin(t*5+dx)));}
  Scenes.register('nine',{n9river:'assets/worlds/delta-de-hierro.webp',n9rig:'assets/worlds/delta-torre-petrolera.webp',n9boats:'assets/sprites/barcos-convoy-8.webp',n9gate:'assets/sprites/compuerta-delta-3.webp',
    n9foreman:'assets/sprites/delta-contramaestre.webp',n9flag:'assets/sprites/patrullera-insignia-2.webp',n9faces:'assets/sprites/retratos-radio-v2.webp'},{intro:[
    // 1 · La última hoja: la firma del Comandante y una lista que se va tachando sola.
    {id:'orden',dur:5,draw(c,t,v){
      fill(c,v,'#0c1220','#241a22');river(c,v,.2,1.35);shade(c,v,'rgba(8,10,20,.78)');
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
    {id:'convoy',dur:5,draw(c,t,v){
      fill(c,v,'#2c3b5e','#e07a4a');river(c,v,.12+.05*t/5,1.18);waves(c,v,t,340);
      const go=t*30;boat(c,1,v.cx-190+go*.8,374,250,t);boat(c,2,v.cx+150+go*.7,362,215,t);boat(c,0,v.cx-20+go,424,330,t);
      waves(c,v,t*1.2,420,'#c9efe2',12);
      heli(c,v.cx+lerp(-330,150,ease(ramp(t,0,5))),170+Math.sin(t*1.8)*6,250,t,{tilt:.05});vignette(c,v,.5);
    }},
    // 3 · La compuerta cae delante del convoy y el nivel del agua empieza a bajar.
    {id:'presa',dur:5,draw(c,t,v){
      fill(c,v,'#2d3a52','#b0644a');const drop=ease(ramp(t,1.6,5))*20;river(c,v,.62,1.25);shade(c,v,'rgba(16,18,34,.34)');
      const shut=ramp(t,.5,1.45)**2,slam=ramp(t,1.45,1.6)*(1-ramp(t,1.6,2.1)),shake=slam*Math.sin(t*70)*4;
      c.save();c.translate(0,shake);
      gate(c,v.cx+190,416,340,1-shut);c.fillStyle='#4d6b5f';for(let i=0;i<9;i++)c.fillRect(v.cx+70+i*28,404-drop*.2,18,Math.round(drop*.5)+1);
      boat(c,0,v.cx-140+20*ease(ramp(t,0,1.4)),424+drop*.5,300,t);boat(c,2,v.cx-330,392+drop*.4,220,t);c.restore();
      for(let i=0;i<16;i++){const u=ramp(t,1.45+hash(i)*.2,2.3+hash(i+4)*.4);if(u>0&&u<1){c.globalAlpha=1-u;c.fillStyle='#d8f4ea';c.fillRect(v.cx+190+(hash(i+7)-.5)*260*(1+u*.5),412-Math.sin(u*Math.PI)*(40+hash(i)*80),5,5);c.globalAlpha=1;}}
      waves(c,v,t*(1-.5*ramp(t,1.5,4)),428,'#8fd0c4',18);for(const side of [0,1])beam(c,v.cx+64+side*252,80,Math.sin(t*1.1+side*2)*.7+Math.PI,420,60,'255,90,70',.12);vignette(c,v,.6);
    }},
    // 4 · El hombre que clava las cajas. La 13 lleva agujeros para respirar.
    {id:'trece',dur:5.4,draw(c,t,v){
      fill(c,v,'#171c2c','#4b3230');plate(c,images.n9rig,v,{band:[300,150,640,430],u:.5,vy:.7,zoom:1.05});shade(c,v,'rgba(12,12,24,.6)');
      c.fillStyle='#10161d';c.fillRect(0,FLOOR,v.w,v.h-FLOOR);c.fillStyle='#c49854';c.fillRect(0,FLOOR,v.w,3);
      for(const [n,x,s] of [['06',-330,74],['07',-250,82],['10',-292,70]]){const top=n==='10'?FLOOR-80:FLOOR;crate(c,v.cx+x,top,s,s,.62);number(c,n,v.cx+x,top-s*.2,18,'#b18a4a');}
      const x=v.cx+70;crate(c,x,FLOOR,190,170,1);number(c,'13',x+66,FLOOR-14,36);for(let i=0;i<5;i++){c.fillStyle='#0b0a08';c.fillRect(x-62+i*28,FLOOR-154,12,12);}
      glow(c,x,FLOOR-90,210,'255,190,110',.24);
      // Un martillazo por segundo con la llave: levanta, golpea, chispa.
      const beat=(t*1.15)%1,col=beat<.5?3:beat<.62?4:beat<.8?5:6,hit=beat>.62&&beat<.76;
      shadow(c,v.cx+252,FLOOR,110,.6);foreman(c,1,col,v.cx+248,FLOOR+6,250);
      if(hit)for(let i=0;i<9;i++){const u=(beat-.62)/.14;c.fillStyle=i%2?'#ffe08a':'#ff9a4a';c.fillRect(x+94-Math.cos(i*1.3)*u*46,FLOOR-112-Math.sin(i*1.7)*u*34,5,5);}
      glow(c,x+94,FLOOR-112,60,'255,210,120',hit?.8:0);rain(c,v,t,.14);vignette(c,v,.75);
    }}
  ]});
  Scenes.register('nine:finale',{n9sky:'assets/worlds/cielo-cenit.webp',n9fleet:'assets/sprites/vehiculos-horizonte.webp'},{});
  Scenes.register('nine',{},{finale:[
    // 1 · Mar abierto: los tres barcos juntos y las voces saliendo por las antenas.
    {id:'nombres',dur:5,draw(c,t,v){
      fill(c,v,'#3a3f6e','#f08a52');river(c,v,.08,1.16);waves(c,v,t,330);
      const list=[[2,150,352,210],[1,-230,374,250],[0,10+t*8,426,350]];
      for(const [i,x,y,w] of list){const bx=v.cx+x+t*10;boat(c,i,bx,y,w,t);
        for(let k=0;k<3;k++){const u=(t*.6+k/3+i*.2)%1,r=w*(.05+.24*u);c.globalAlpha=(1-u)*.8;c.strokeStyle='#ffe3a0';c.lineWidth=3;c.beginPath();c.arc(bx-w*.27,y-w*.5,r,-Math.PI*.85,-Math.PI*.15);c.stroke();}c.globalAlpha=1;}
      waves(c,v,t*1.2,424,'#c9efe2',12);vignette(c,v,.45);
    }},
    // 2 · La etiqueta de la caja 13, rota en dos.
    {id:'etiqueta',dur:5,draw(c,t,v,data){
      fill(c,v,'#2a2f52','#c4643f');river(c,v,.34,1.3);shade(c,v,'rgba(20,16,34,.42)');c.fillStyle='#1d1713';c.fillRect(0,FLOOR,v.w,v.h-FLOOR);for(let x=-(v.cx%46);x<v.w;x+=46){c.fillStyle='#5b4330';c.fillRect(Math.round(x),FLOOR,42,12);c.fillStyle='#8a6846';c.fillRect(Math.round(x),FLOOR,42,3);}
      shadow(c,v.cx-190,FLOOR,90,.5);cityHunter(c,v.cx-190,FLOOR,190,t,0,false,data||{});
      const split=ease(ramp(t,2.3,3.6)),fall=ramp(t,2.6,5);
      for(const side of [-1,1]){c.save();c.translate(v.cx+130+side*(split*56),230+fall**2*120*split);c.rotate(side*split*.34+Math.sin(t*1.4)*.012);c.beginPath();
        if(side<0){c.moveTo(-126,-62);for(let i=0;i<=6;i++)c.lineTo((i%2?7:-6),-62+i*20.6);c.lineTo(-126,62);}else{c.moveTo(126,-62);for(let i=0;i<=6;i++)c.lineTo((i%2?7:-6),-62+i*20.6);c.lineTo(126,62);}
        c.closePath();c.fillStyle='#e6d2a0';c.fill();c.strokeStyle='#4a3520';c.lineWidth=4;c.stroke();c.clip();c.fillStyle='#4a3520';c.beginPath();c.arc(-106,-42,8,0,TAU);c.fill();
        c.textAlign='center';c.font='bold 30px Consolas,monospace';c.fillText('VEGA',4,-14);c.font='bold 19px Consolas,monospace';c.fillText('PILOTO · VIVA',4,16);seal(c,86,40,12,'#8c2f2a');c.font='bold 15px Consolas,monospace';c.fillStyle='#8c2f2a';c.fillText('LOTE 13',-60,46);c.restore();}
      flash(c,v,.35*ramp(t,2.25,2.33)*(1-ramp(t,2.33,2.6)),'255,236,190');vignette(c,v,.6);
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
