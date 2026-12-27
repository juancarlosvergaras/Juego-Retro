(function(root){
  'use strict';
  const rig=root.ArcadeOilRig,animation=root.ArcadeSoldierAnimation;
  const paths={rigProps:'assets/sprites/torre-objetos.webp',drone:'assets/sprites/dron-asalto.webp',rigBackdrop:'assets/worlds/delta-torre-petrolera.webp',crew:'assets/sprites/delta-cubierta.webp',
    foreman:'assets/sprites/delta-contramaestre.webp',fall:'assets/sprites/delta-contramaestre-caida-8.webp',patrol:'assets/sprites/delta-patrulleras.webp',
    danger:'assets/sprites/torre-peligros-8.webp',steam:'assets/sprites/vapor-torre-8.webp',desk:'assets/sprites/mando-compuertas-v2-8.webp',
    gate:'assets/sprites/compuerta-delta-3.webp',river:'assets/worlds/delta-de-hierro.webp',convoy:'assets/sprites/barcos-salida-8.webp',heli:'assets/sprites/helicoptero-piezas-v1.webp'};
  const Stage=root.ArcadeDeltaStage;
  const order=['barrel','wrench','rush','stomp','crane'];
  const clamp=(n,a,b)=>Math.max(a,Math.min(b,n)),lerp=(a,b,u)=>a+(b-a)*u;
  const tinted=new WeakMap();
  function impact(image,doc){
    if(tinted.has(image))return tinted.get(image);
    const sheet=doc.createElement('canvas');sheet.width=image.width;sheet.height=image.height;
    const c=sheet.getContext('2d');c.drawImage(image,0,0);c.globalCompositeOperation='source-atop';
    c.fillStyle='rgba(237,77,67,.43)';c.fillRect(0,0,sheet.width,sheet.height);tinted.set(image,sheet);return sheet;
  }
  function crew(c,image,row,col,x,y,dir){
    c.save();c.translate(Math.round(x),Math.round(y));c.scale(dir,1);
    c.drawImage(image,col*160,row*128,160,128,-40,-64,80,64);c.restore();
  }
  function player(c,r,im,s){
    const p=r.p,mode={crouching:r.crouch,sliding:p.slide>0},e=r.gear?.e;
    if(p.cloak>0&&Math.floor(p.cloak*9)%4!==0)return;
    c.save();if(s.grace>1.35)c.globalAlpha=.82;else if(p.hurt>0&&Math.floor(p.hurt*26)%2)c.globalAlpha=.55;
    root.ArcadePhysics.jumpTurn.apply(c,p);
    if(e&&im.soldier){
      root.ArcadeNewYorkRenderer.drawCharacter(c,im,p,e,mode,rig.platforms);
      if(['soldier','robot'].includes(p.form)&&!p.transform&&!p.ladder&&!p.rope)
        root.ArcadeWeaponRenderer.drawEquipped(c,p,e,mode);
      if(p.jetpack)root.ArcadeJetpackRenderer.draw(c,p,rig.platforms,'front',p.fuelMax);
    }else crew(c,im.crew,0,0,p.x,p.y,p.facing);
    c.restore();
  }
  function deck(c,f,i){
    const {x,y,w}=f;
    c.fillStyle='#503e30';c.fillRect(x,y-19,w,2);c.fillRect(x,y-10,w,1);
    c.fillStyle='#c49854';c.fillRect(x,y-20,w,1);
    for(let j=3;j<w;j+=30){c.fillStyle='#423a32';c.fillRect(x+j,y-20,2,20);c.fillStyle='#c09154';c.fillRect(x+j,y-19,1,18);}
    c.fillStyle='#1b272b';c.fillRect(x,y,w,10);
    c.fillStyle='#a29a80';c.fillRect(x,y,w,2);c.fillStyle='#54605a';c.fillRect(x,y+3,w,2);
    for(let j=3;j<w-4;j+=12){
      c.fillStyle=(j%24===3?'#38454a':'#746d59');c.fillRect(x+j,y+2,7,1);
      c.fillStyle='#958471';c.fillRect(x+j,y+6,2,2);
    }
    for(const edge of [x+3,x+w-36])for(let j=0;j<31;j+=7){c.fillStyle='#d7a452';c.fillRect(edge+j,y+2,4,3);}
    if(i){c.fillStyle='#394549';c.fillRect(x+18,y+9,4,7);c.fillRect(x+w-24,y+9,4,7);}
  }
  function ladder(c,l){
    for(const dx of [-8,7]){
      c.fillStyle='#3b3028';c.fillRect(l.x+dx-1,l.top-5,4,l.bottom-l.top+5);
      c.fillStyle='#dc9d3f';c.fillRect(l.x+dx,l.top-5,2,l.bottom-l.top+4);
    }
    for(let y=l.bottom-6;y>l.top-3;y-=9){c.fillStyle='#573d29';c.fillRect(l.x-7,y,15,4);c.fillStyle='#f1bc62';c.fillRect(l.x-7,y,15,2);}
  }
  function worker(c,b,im,time=0){
    if(b.hp<=0){
      const frame=rig.collapseFrame(b.groundedAge??b.defeat);
      c.save();c.translate(Math.round(b.x),Math.round(b.y));c.scale(-b.face,1);
      c.drawImage(im.fall,frame*208,0,208,168,-52,-83,104,84);c.restore();
      return;
    }
    const image=b.flash>0||b.hit>0?impact(im.foreman,c.canvas.ownerDocument):im.foreman,Chief=root.ArcadeContramaestre,t=time;
    const cfg=rig.steps[b.move],lead=cfg?Chief.wind(b):0,tell=Chief.tell(b),id=order.indexOf(b.move==='steam'?'stomp':b.move==='spill'?'crane':b.move);
    let row=Math.max(0,id),frame=7,sx=1,sy=1,dx=0,lean=0;
    if(cfg){const cut=b.move==='barrel'||b.move==='wrench'?6:3;
      frame=tell!==null?Math.min(cut-1,Math.floor(tell*cut)):b.move==='rush'?3+Math.floor((b.stride||0)/34)%3:Math.min(7,cut+Math.floor((b.age-lead)/cfg.act*(8-cut)));
      if(tell!==null){
        // Se encoge al cargar y tiembla cada vez más: la fuerza se ve venir.
        const u=clamp(tell,0,1);sy=1-.10*Math.sin(u*Math.PI)-(b.move==='stomp'?.10*u:0);sx=1+.07*Math.sin(u*Math.PI)+(b.move==='stomp'?.07*u:0);dx=Math.sin(t*58)*(.4+1.5*u);lean=b.move==='rush'?.16*u:b.move==='barrel'||b.move==='wrench'?-.08*u:0;
      }else if(b.move==='stomp'){const v=clamp((b.age-lead)/cfg.act,0,1);sy=1+.13*Math.sin(v*Math.PI);sx=1-.09*Math.sin(v*Math.PI);}
      else if(b.move==='rush')lean=.13;
    }else if(b.dizzy>0){row=3;frame=2;lean=.05*Math.sin(t*6);sy=.96+.02*Math.sin(t*6);}
    else if(b.active&&Math.abs(b.vx||0)>8){row=2;frame=1+Math.floor((b.stride||0)/19)%5;}
    else{sy=1+.018*Math.sin(t*4.2);sx=1-.012*Math.sin(t*4.2);}
    const fx=root.ArcadeDeltaFx,roof=rig.floors[4];fx?.shade(c,b.x,roof,34,roof-b.y);
    if(tell!==null)aura(c,b,tell,t);
    // Al embestir y al saltar deja su propia estela.
    const ghosts=(b.move==='rush'||b.move==='stomp')&&tell===null?[2,1,0]:[0];
    for(const g of ghosts){c.save();c.globalAlpha*=g?.24/g:1;const back=b.move==='rush'?-b.face*g*19:0,up=b.move==='stomp'?g*11:0;
      c.translate(b.x+dx+back,b.y+up);c.scale(-b.face*sx,sy);c.rotate(-lean);if(row===2)c.scale(.83,.83);
      c.drawImage(image,frame*256,row*204,256,204,-64,-100.5,128,102);c.restore();}
    if(b.dizzy>0)for(let i=0;i<4;i++){const q=t*5+i*Math.PI/2;c.fillStyle=i%2?'#ffe9a0':'#ffffff';const x=Math.round(b.x+b.face*6+Math.cos(q)*19),y=Math.round(b.y-78+Math.sin(q)*5);c.fillRect(x-2,y,5,1);c.fillRect(x,y-2,1,5);}
    if(b.rage&&b.hp>0)for(let i=0;i<5;i++){const u=(t*1.1+i/5)%1;c.globalAlpha=(1-u)*.6;c.fillStyle=u<.4?'#ff9a4a':'#8d8792';c.fillRect(Math.round(b.x-10+i*5+Math.sin(t*4+i)*3),Math.round(b.y-72-u*26),3,3);}c.globalAlpha=1;
    if(tell!==null)sign(c,b,tell,t);
  }
  const TONES={barrel:'255,120,74',wrench:'190,220,255',rush:'255,92,62',stomp:'255,196,96',crane:'255,226,120',spill:'255,150,60',steam:'214,244,255'};
  // Aura del color de cada golpe: chispas que suben hacia él y un resplandor que se cierra.
  function aura(c,b,u,t){
    const rgb=TONES[b.move],r=70-22*u;c.save();c.globalCompositeOperation='screen';const g=c.createRadialGradient(b.x,b.y-40,4,b.x,b.y-40,r);g.addColorStop(0,'rgba('+rgb+','+(.18+.5*u).toFixed(3)+')');g.addColorStop(.55,'rgba('+rgb+','+(.10+.2*u).toFixed(3)+')');g.addColorStop(1,'rgba('+rgb+',0)');c.fillStyle=g;c.fillRect(b.x-r,b.y-40-r,r*2,r*2);c.restore();
    for(let i=0;i<14;i++){const k=(t*1.7+i*.618)%1,a=i*2.4,far=(1-k)*(54-14*u);c.globalAlpha=k*(.4+.6*u);c.fillStyle='rgb('+rgb+')';c.fillRect(Math.round(b.x+Math.cos(a)*far),Math.round(b.y-40+Math.sin(a)*far*.8),2,2);}c.globalAlpha=1;
  }
  // Letrero con el dibujo del golpe que viene, para leerlo sin mirar el texto.
  const SIGNS={barrel:['.####.','######','#....#','######','#....#','######','.####.'],wrench:['##..##','#...##','.#.##.','..##..','.##.#.','##...#','##..##'],rush:['#..#..','##.##.','.##.##','..####','.##.##','##.##.','#..#..'],stomp:['..##..','..##..','######','.####.','..##..','......','######'],crane:['..##..','..##..','..##..','...##.','#...##','##..##','.####.'],spill:['##..##','##..##','......','..##..','..##..','......','######'],steam:['.#..#.','#..#..','.#..#.','..#..#','.#..#.','#..#..','######']};
  function sign(c,b,u,t){
    const map=SIGNS[b.move],x=Math.round(b.x)-13,y=Math.round(b.y-126-3*Math.sin(t*9)),hot=u>.6&&Math.floor(t*14)%2;c.save();c.fillStyle='#120d18';c.fillRect(x-1,y-1,28,28);c.fillRect(x+10,y+27,6,4);c.fillStyle='rgb('+TONES[b.move]+')';c.fillRect(x,y,26,26);c.fillStyle=hot?'#fff4d8':'#231826';c.fillRect(x+1,y+1,24,24);
    c.fillStyle=hot?'#c23a26':'rgb('+TONES[b.move]+')';map.forEach((line,j)=>{for(let i=0;i<6;i++)if(line[i]==='#')c.fillRect(x+4+i*3,y+3+j*3,3,3);});c.fillStyle='#120d18';c.fillRect(x,y-5,26,3);c.fillStyle='#ffe08a';c.fillRect(x,y-5,Math.round(26*(1-u)),3);c.restore();
  }
  function danger(c,r,s,im){
    const b=r.boss,roof=rig.floors[4],tell=root.ArcadeContramaestre.tell(b),beat=.5+.4*Math.sin(s.t*18)**2;
    const stripe=(x,half,k=1,top=0)=>{x=Math.round(x);c.save();c.globalAlpha=Math.min(1,beat+.25)*k;c.fillStyle='#d23a22';c.fillRect(x-half,roof-5,half*2,5);c.fillStyle='#ffd45c';for(let j=0;j<half*2;j+=10)c.fillRect(x-half+j,roof-5+(Math.floor(s.t*8+j/10)%2)*2,5,3);c.fillStyle='#fff0c0';for(const d of [-1,1]){c.fillRect(x+d*half-(d>0?7:0),roof-14,7,2);c.fillRect(x+d*half-(d>0?2:0),roof-14,2,14);}if(top){c.globalAlpha=k;const g=c.createLinearGradient(0,roof-top,0,roof);g.addColorStop(0,'rgba(255,110,60,0)');g.addColorStop(1,'rgba(255,110,60,.34)');c.fillStyle=g;c.fillRect(x-half,roof-top,half*2,top);c.globalAlpha=.85*k;c.fillStyle='#ffd08a';for(let y=(s.t*90)%16;y<top-8;y+=16){c.fillRect(x-1,roof-top+y,2,6);c.fillRect(x-3,roof-top+y+4,6,1);}}c.restore();};
    for(const h of r.hazards)if(h.delay>0&&h.kind!=='wave')stripe(h.x,h.kind==='can'?34:19,1,h.kind==='can'?150:140);
    for(const h of r.hazards)if(!(h.delay>0)&&h.kind==='can')stripe(h.x,34,1);
    if(tell===null)return;
    if(b.move==='steam'){
      // Cada válvula avisa con su franja y un hilo de vapor que crece.
      const frame=Math.floor(s.t*14)%8,up=.08+.22*tell;
      for(const x of b.vents){
        c.save();c.globalAlpha=.6+.4*Math.sin(s.t*16)**2;c.fillStyle='#ff8a4c';c.fillRect(x-21,roof-5,42,5);c.fillStyle='#ffe3a0';c.fillRect(x-21,roof-rig.STEAM,1,rig.STEAM);c.fillRect(x+20,roof-rig.STEAM,1,rig.STEAM);c.restore();
        c.drawImage(im.steam,frame*48,132*(1-up),48,132*up,x-8,roof-132*up*.9,16,132*up*.9);
      }
      return;
    }
    if(b.move==='crane')stripe(b.targetX,19,1,147);
    else if(b.move==='spill')for(const x of b.marks)stripe(x,34,1,150);
    else if(b.move==='stomp'){stripe(b.targetX,44);c.save();c.globalAlpha=beat*.8;c.strokeStyle='#ffd08a';c.setLineDash([4,5]);c.lineDashOffset=-s.t*40;c.beginPath();c.moveTo(b.x,roof-40);c.quadraticCurveTo((b.x+b.targetX)/2,roof-150,b.targetX,roof-8);c.stroke();c.restore();}
    else if(b.move==='rush'){
      // Flechas a lo largo de todo el recorrido, hasta la baranda.
      const end=b.face>0?root.ArcadeContramaestre.RIGHT+24:root.ArcadeContramaestre.LEFT-24,long=Math.abs(end-b.x);c.save();c.globalAlpha=.4+.4*tell;c.fillStyle='#e0402a';c.fillRect(Math.min(b.x,end),roof-5,long,5);c.fillStyle='#ffd45c';
      for(let j=0;j<long/34;j++){const q=(j*34+s.t*150)%long,x=b.x+b.face*q;c.globalAlpha=(.35+.6*tell)*Math.sin(Math.PI*q/long);c.beginPath();c.moveTo(x-b.face*8,roof-20);c.lineTo(x+b.face*8,roof-11);c.lineTo(x-b.face*8,roof-2);c.fill();}c.restore();
    }
  }
  // Fila de la hoja de peligros: barril, llave, onda del pisotón y gancho.
  const rows={barrel:0,wrench:1,wave:2,hook:3};
  function hazard(c,h,im){
    if(h.delay>0)return;
    if(h.kind==='can'){c.save();c.translate(Math.round(h.x),Math.round(h.y-8));c.rotate(h.angle*.35);c.drawImage(im.danger,((Math.round(h.angle)%8)+8)%8*40,0,40,40,-17,-17,34,34);c.restore();c.fillStyle='#ffb45a';for(let i=0;i<4;i++){c.globalAlpha=.7-.16*i;c.fillRect(Math.round(h.x-2+Math.sin(h.y*.2+i)*4),Math.round(h.y-26-i*8),4,6);}c.globalAlpha=1;return;}
    if(h.kind==='steam'){
      const rise=clamp(h.age/.16,0,1),fade=clamp(h.life/.24,0,1),tall=rig.STEAM*rise,frame=Math.floor(h.age*18)%8;
      c.save();c.globalAlpha=fade;c.drawImage(im.steam,frame*48,132*(1-rise),48,132*rise,h.x-24,h.y-tall,48,tall);c.restore();return;
    }
    const row=rows[h.kind],turn=Math.PI/4,spin=h.kind==='barrel'||h.kind==='wrench';
    const frame=spin?((Math.round(h.angle/turn)%8)+8)%8:Math.floor(h.age*(h.kind==='wave'?14:9))%8;
    c.save();c.translate(Math.round(h.x),Math.round(h.y));
    if(h.kind==='hook'){
      // La cadena: eslabones alternos hasta salir del cuadro.
      for(let y=-19;y>-320;y-=6){c.fillStyle='#1b222b';c.fillRect(-2,y-5,5,6);c.fillStyle=y%12?'#8a949c':'#c3cacb';c.fillRect(-1,y-4,3,4);}
      c.drawImage(im.danger,frame*40,120,40,40,-20,-26,40,40);
    }else if(h.kind==='wave'){c.scale(h.vx<0?-1:1,1);c.drawImage(im.danger,frame*40,80,40,40,-20,-35,40,40);}
    else{const size=h.kind==='barrel'?32:36;c.drawImage(im.danger,frame*40,row*40,40,40,-size/2,-size/2,size,size);}
    c.restore();
  }
  // El cazador en una escena guiada: `pose` cambia la posición y la postura, nada más.
  function actor(c,s,im,frame,pose){
    const r=s.rig,q={...r.p,...pose,aim:{x:pose.facing||1,y:0},hurt:0,cloak:0,slide:0,ladder:null,rope:null,crouching:false,jetpack:!!pose.jetpack};
    if(q.form!=='soldier'){q.jetpack=false;q.heroFlight=q.form==='hero'&&!q.grounded;}
    c.save();c.imageSmoothingEnabled=false;c.setTransform(frame.k,0,0,frame.k,frame.x,frame.y);player(c,{...r,crouch:false,gear:r.gear,p:q},im,{...s,grace:0});c.restore();
  }
  // Encuadre de la escena final: de la cubierta al plano general, vuelta a la cubierta y subida.
  function finalFrame(s,scene,w,h){
    const r=s.rig,V=rig.VIEW.w,k=w/V,cx=clamp((scene.hero.aboard?Stage.DESK-30:scene.hero.x)-V/2,0,729-V),cy=r.cam+(-57-r.cam)*scene.camera.rise;
    const far=k*Stage.WIDE.zoom;
    return Stage.framing({k,x:-cx*k,y:-cy*k},{k:far,x:w/2-Stage.WIDE.x*far,y:h/2-Stage.WIDE.y*far},scene.camera.wide);
  }
  // Las compuertas y el convoy, vistos desde el agua: los barcos salen por la abertura y crecen
  // al acercarse, siempre con el casco bajo el horizonte de la pintura.
  function passage(c,s,scene,im,w,h){
    const {river:view}=scene,R=Stage.RIVER,t=s.ending;if(!im.river||view.alpha<=0)return;
    const k=Math.max(w/R.w,h/R.h)*view.zoom,ox=clamp(view.x*k-w/2,0,R.w*k-w),oy=clamp(view.y*k-h/2,0,R.h*k-h),G=R.gate,z=G.size/150,left=G.x-G.size/2,top=G.y-G.size;
    c.save();c.globalAlpha=view.alpha;c.setTransform(k,0,0,k,-ox,-oy);c.imageSmoothingEnabled=true;c.drawImage(im.river,0,0,R.w,R.h);c.imageSmoothingEnabled=false;
    // Dieciséis giros del mismo modelo: de proa dentro de la compuerta, de costado al virar.
    const ship=b=>{const e=b.width/222,cell=Math.min(15,Math.round(b.turn*15)),sx=cell%8*300,sy=(b.kind*2+(cell>7?1:0))*210,half=lerp(36,112,b.turn)*e;
      c.save();c.translate(b.x,b.y);
      // Reflejo partido en franjas y sombra bajo el casco.
      c.save();c.scale(-e,-e*.6);for(let j=0;j<26;j++){c.globalAlpha=view.alpha*.3*(1-j/26);c.drawImage(im.convoy,sx,sy+186-j*5-5,300,5,-150+Math.sin(t*4+j*.9)*3.4,16-j*5-4,300,5);}c.restore();
      c.globalAlpha=view.alpha;c.fillStyle='rgba(5,28,36,.46)';c.beginPath();c.ellipse(0,13*e,half*1.08,11*e,0,0,Math.PI*2);c.fill();
      c.rotate(b.bob);c.scale(-e,e);c.drawImage(im.convoy,sx,sy,300,210,-150,-168,300,210);c.restore();
      // Bigote de proa y estela: rodean el casco según hacia dónde mira.
      c.fillStyle='#d9f6ee';for(let j=0;j<34;j++){const u=(t*.8+j*.618)%1,edge=j%2?1:-1,out=half*(.86+u*.5),along=j%4<2?1:0;c.globalAlpha=view.alpha*(1-u)*.8;c.fillRect(Math.round(b.x+(along?edge*out:lerp(edge*half*u,half*(1+u*1.1),b.turn))),Math.round(b.y+(14+u*13+(j%5-2)*2)*e),Math.max(1,(7+j%4*5)*e),Math.max(1,2.2*e));}c.globalAlpha=view.alpha;};
    // Al otro lado de la abertura sigue el río, con la última luz.
    const mouth=[left+30*z,top+30*z,90*z,120*z];c.save();c.beginPath();c.rect(...mouth);c.clip();c.drawImage(im.river,236,334,150,138,mouth[0],mouth[1]-8*z,mouth[2],mouth[3]+8*z);c.fillStyle='rgba(12,20,38,.34)';c.fillRect(...mouth);
    for(const b of scene.boats)if(b.visible&&!b.front)ship(b);
    c.drawImage(im.gate,300,0,300,300,left,top-scene.gate*104*z,150*z,150*z);
    // El agua que chorrea de la hoja mientras sube.
    if(scene.gate>0&&scene.gate<1){c.fillStyle='#d8f4ea';for(let j=0;j<26;j++){const u=(t*1.9+j*.618)%1,y0=G.y-scene.gate*104*z;c.globalAlpha=view.alpha*(1-u)*.9;c.fillRect(left+(33+j*3.3)*z,y0+u*(G.y-y0),1.4*z,(3+j%4*2)*z);}c.globalAlpha=view.alpha;}
    c.restore();
    c.drawImage(im.gate,0,0,300,300,left,top,150*z,150*z);
    if(scene.gate>=.98){c.fillStyle='#5cd684';for(const x of [18.5,131.5])c.fillRect(left+(x-2.5)*z,top+3*z,5*z,3.4*z);}
    // Remolino al pie de las torres.
    c.fillStyle='#c9efe2';for(let j=0;j<26;j++){c.globalAlpha=view.alpha*(.4+.5*Math.abs(Math.sin(t*3+j)));c.fillRect(left+(j*5.8+Math.sin(t*3+j)*3)*z,G.y+(-1.5+Math.sin(t*2+j*2)*1.4)*z,(5+j%3*3)*z,1.4*z);}c.globalAlpha=view.alpha;
    for(const b of scene.boats.filter(b=>b.visible&&b.front).sort((a,b)=>a.y-b.y))ship(b);
    c.setTransform(1,0,0,1,0,0);c.fillStyle='rgba(255,176,104,.1)';c.fillRect(0,0,w,h);c.restore();
  }
  function draw(c,s,im,{frame=null,hero}={}){
    const r=s.rig,p=r.p,{width:w,height:h}=c.canvas,{x:cx,y:cy}=rig.camera(r),k=w/rig.VIEW.w,fx=root.ArcadeDeltaFx;
    const ending=s.ending>=0&&Stage?Stage.ending(s.ending,s.exit):null;
    const f=frame||(ending?finalFrame(s,ending,w,h):{k,x:-cx*k,y:-cy*k}),view={left:-f.x/f.k,right:(w-f.x)/f.k,top:-f.y/f.k,bottom:(h-f.y)/f.k};
    c.save();c.imageSmoothingEnabled=false;c.setTransform(1,0,0,1,0,0);
    if(ending){c.fillStyle='#0b1c26';c.fillRect(0,0,w,h);}
    c.setTransform(f.k,0,0,f.k,f.x,f.y);
    // De lejos la pintura se reduce: sin suavizar, los reflejos del agua parpadean.
    c.imageSmoothingEnabled=f.k<1;c.drawImage(fx.backdrop(im.rigBackdrop,c.canvas.ownerDocument),-563,-57,1863,1242);c.imageSmoothingEnabled=false;
    if(ending?.cenit.visible&&im.portraits){
      const q=ending.cenit;c.save();c.globalAlpha=q.alpha;c.drawImage(im.portraits,512,407,512,240,q.x-150,q.y-70,300,141);
      c.globalAlpha=q.alpha*(.35+.3*Math.sin(s.ending*5)**2);c.fillStyle='#b58cff';for(const [x,y] of [[-7,22],[-104,33],[-73,41],[60,41],[96,34]])c.fillRect(q.x+x-4,q.y+y-14,8,8);c.restore();
    }
    for(let i=0;i<rig.platforms.length;i++)deck(c,rig.platforms[i],i);
    for(const l of rig.ladders)ladder(c,l);
    s.corner?.(c);
    if(im.desk)c.drawImage(im.desk,(ending?.lever||0)*84,0,84,60,Stage.DESK-34,Stage.ROOF-48,67,48);
    fx.works(c,s,im);if(!ending&&!frame){danger(c,r,s,im);fx.guide(c,s);}
    if(!frame&&!ending){for(const n of [...r.guards,p])if(!n.ladder&&!n.rope&&(n.hp===undefined||n.hp>0||n===p)){const f=rig.platforms.filter(f=>f.y>=n.y-3&&n.x>f.x&&n.x<f.x+f.w).sort((a,b)=>a.y-b.y)[0];if(f)fx.shade(c,n.x,f.y,15,f.y-n.y);}}
    for(const n of r.guards){
      if(!root.ArcadeEnemySpecialists.drawRam(c,n,im.ramHit)&&!root.ArcadeEnemySpecialists.draw(c,n,im))
        root.ArcadeMissionKit.drawEnemy(c,n,im.enemy);
      if(!frame)root.ArcadeMissionKit.enemyBar(c,n);
    }
    worker(c,r.boss,im,s.t);
    const copter=ending?.heli;
    if(copter?.visible&&im.heli)root.ArcadeHelicopter.draw(c,im.heli,copter.x,copter.y,Stage.HELI,s.ending,{anchor:root.ArcadeHelicopter.SILL,door:0,tilt:copter.tilt,
      passenger:ending.hero.aboard?q=>{q.save();q.translate(294,173);q.scale(1/Stage.HELI,1/Stage.HELI);player(q,{...r,crouch:false,p:{...p,x:0,y:0,facing:1,aim:{x:1,y:0},grounded:true,vx:0,vy:0,jetpack:false}},im,{...s,grace:0});q.restore();}:null});
    if(hero!==null&&!ending?.hero.aboard)player(c,r,im,s);
    if(r.gear&&hero!==null)root.ArcadeMissionCombat.draw(c,r.gear.e,r.gear.powers,p,view);
    for(const q of r.hazards)hazard(c,q,im);
    for(const q of r.shots){if(q.kind==='grenade'){
      c.fillStyle='#332d27';c.fillRect(q.x-3,q.y-3,7,7);c.fillStyle='#b8bd70';c.fillRect(q.x-2,q.y-2,4,3);
    }else{c.strokeStyle=q.enemy?'#fa965b':'#ffdb81';c.lineWidth=2;c.beginPath();c.moveTo(q.x,q.y);c.lineTo(q.x-q.vx*.018,q.y-q.vy*.018);c.stroke();}}
    for(const q of r.effects){c.fillStyle=q.color;c.fillRect(q.x,q.y,3,2);}
    if(!ending&&!frame)fx.light(c,s,k,rig.VIEW.w,rig.VIEW.h);
    if(ending)passage(c,s,ending,im,w,h);
    if(ending?.dark>0){c.setTransform(1,0,0,1,0,0);c.fillStyle='rgba(5,8,13,'+ending.dark.toFixed(3)+')';c.fillRect(0,0,w,h);}
    c.restore();
  }
  root.ArcadeOilArt={paths,draw,actor,player,finalFrame};
})(window);
