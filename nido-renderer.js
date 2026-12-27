(function(root){
  'use strict';
  // Dibujo del nivel secreto de «La obra» (nido.js): puerta, pasillo, guarida, arañas y la Viuda.
  const Nest=typeof module!=='undefined'&&module.exports?require('./nido.js'):root.ArcadeNest;
  const FILES={door:'assets/sprites/guarida-puerta-8.webp',world:'assets/worlds/guarida-arana.webp',arana:'assets/sprites/arana-obra-16.webp',tejedora:'assets/sprites/arana-tejedora-16.webp',
    reina:'assets/sprites/arana-reina-44.webp',grate:'assets/sprites/guarida-rejilla-3.webp',veil:'assets/sprites/guarida-velo-6.webp',prize:'assets/sprites/lanzador-telarana-8.webp',leg:'assets/sprites/guarida-pata.webp'};
  const art={},LAMPS=[200,780,1320,2060],SMALL={arana:[128,80,71],tejedora:[176,112,102]},BIG=[420,280,264];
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
    const x=Math.round(cam.x),y=Math.round(cam.y);c.fillStyle='#08070c';c.fillRect(x,y,w,h);
    const top=Math.max(y,120),bottom=Math.min(y+h,760),left=Math.max(0,x),right=Math.min(3560,x+w);if(bottom>top&&right>left)c.drawImage(art.world,left,top-120,right-left,bottom-top,left,top,right-left,bottom-top);
    for(const lx of LAMPS){if(lx<x-20||lx>x+w+20)continue;c.fillStyle='#15131c';c.fillRect(lx-1,446,2,14);c.fillStyle='#2c3338';c.fillRect(lx-9,459,18,5);c.fillRect(lx-6,456,12,4);c.fillStyle=flicker(s,lx)>.5?'#ffe2a0':'#8c6a48';c.fillRect(lx-6,464,12,3);}
    for(const v of s.vents)if(v.x>x-60&&v.x<x+w+60){const f=v.state==='shut'?0:v.state==='rattle'?1:2,j=v.state==='rattle'?Math.round(Math.sin(v.age*70)*2):0;c.drawImage(art.grate,f*88,0,88,40,v.x-44+j,Nest.CEIL-14,88,40);if(f===2){c.fillStyle='#07060b';c.fillRect(v.x-33,Nest.CEIL-10,66,9);c.fillStyle='#3b3644';c.fillRect(v.x-33,Nest.CEIL-10,66,1);}}
    // La salida: el mismo vano por el que se entró, con la luz de la calle.
    if(x<60){c.fillStyle='#0c0b12';c.fillRect(0,Nest.CEIL,44,200);const g=c.createLinearGradient(0,0,44,0);g.addColorStop(0,'#6f8299');g.addColorStop(1,'#2a3140');c.fillStyle=g;c.fillRect(0,Nest.FLOOR-92,34,92);c.fillStyle='#4a4652';c.fillRect(34,Nest.FLOOR-98,8,98);c.fillRect(0,Nest.FLOOR-98,42,7);}
    for(const o of s.pools)pool(c,o);
  }
  const flicker=(s,x)=>{const t=s.time*1.7+x*.013,n=Math.sin(t*3.1)+Math.sin(t*7.7)*.6;return n>1.25?.25:.85+.1*Math.sin(t*11);};
  function pool(c,o){
    const a=Math.min(1,o.age*6,(o.life-o.age)*2),x=Math.round(o.x),y=o.y;c.save();c.globalAlpha*=Math.max(0,a);
    if(o.kind==='web'){
      for(const [tone,width] of [['rgba(18,18,30,.7)',3],['#e6eaf4',1]]){c.strokeStyle=tone;c.lineWidth=width;c.beginPath();for(let i=0;i<=8;i++){const k=i/8*2-1;c.moveTo(x,y+1);c.lineTo(x+k*o.w/2,y+3-(1-Math.abs(k))*8*(i%2?1:.4));}for(const q of [.45,.8]){for(let i=0;i<=8;i++){const k=i/8*2-1,px=x+k*o.w/2*q,py=y+2-(1-Math.abs(k))*5*q;i?c.lineTo(px,py):c.moveTo(px,py);}}c.stroke();}
    }else{
      c.fillStyle='#17230f';c.beginPath();c.ellipse(x,y+2,o.w/2+2,6,0,0,7);c.fill();c.fillStyle='#5d9c33';c.beginPath();c.ellipse(x,y+1,o.w/2,4.5,0,0,7);c.fill();c.fillStyle='#b9ec62';c.beginPath();c.ellipse(x-4,y,o.w/3.4,2,0,0,7);c.fill();
      for(let i=0;i<4;i++){const t=(o.age*1.6+i*.27)%1,r=1+2.4*t;c.fillStyle='rgba(206,248,130,'+(1-t).toFixed(2)+')';c.beginPath();c.arc(x+((i*37)%o.w-o.w/2)*.8,y-1-t*9,r,0,7);c.fill();}
    }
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
    if(n.hp<=0)return 13+Math.min(2,Math.floor((n.deadAge||0)/.12));
    if(n.state==='thread')return 11;if(n.state==='jump'||n.state==='thrown')return n.vy<-60?10:n.vy<140?11:12;
    if(n.state==='crouch'||n.state==='aim')return n.age<.16?8:9;return Math.floor(n.stride/(n.kind==='arana'?8:11))%8;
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
    for(const n of e.enemies)if(Nest.KINDS[n.kind]&&(n.hp>0||n.death>0)){
      // Al salir de la rejilla solo se ve lo que ya asoma por debajo del techo.
      const out=n.state==='thread'&&n.y-SMALL[n.kind][2]<Nest.CEIL&&n.x<Nest.LEFT;if(out){c.save();c.beginPath();c.rect(n.x-120,Nest.CEIL-2,240,260);c.clip();}
      if(n.state==='thread'&&n.hp>0)thread(c,n.x,n.top,n.y-n.h*.7);
      cell(c,art[n.kind],smallFrame(n),8,SMALL[n.kind],n.x,n.y,n.facing,{hit:n.hit,alpha:n.hp>0?1:Math.min(1,(1.5-n.deadAge)*2),lean:n.state==='jump'?Math.max(-.4,Math.min(.4,n.vy/900))*n.facing:0});if(out)c.restore();
    }
    if(q.state==='above'){thread(c,q.x,Nest.HIGH,Nest.HIGH+20+10*Math.sin(s.time*5));}
    else{
      c.save();c.beginPath();c.rect(Nest.LEFT-60,Nest.HIGH,1200,700);c.clip();
      if(['hang','arrive','climb'].includes(q.state))thread(c,q.x-q.facing*30,Nest.HIGH,q.y-130);
      const breathe=1+Math.sin(s.time*3)*.012,shake=['chargeTell','roar','break'].includes(q.state)?Math.sin(q.age*62)*1.6:0,fall=q.state==='landed'||q.state==='crash'?Math.max(0,1-q.age*7):0;
      cell(c,art.reina,queenFrame(q),11,BIG,q.x+shake,q.y,q.facing,{hit:q.hit,lean:q.state==='hang'?Math.sin(s.time*.9)*.03:q.state==='stun'?Math.sin(q.age*9)*.025:q.state==='charge'?q.facing*.05:0,squash:breathe*(1-.16*fall)});
      c.restore();
    }
    for(const o of s.parts)piece(c,o);
    for(const w of s.waves)ridge(c,w);
    for(const g of s.globs)glob(c,g);
    if(s.prize&&(!s.prize.taken||s.prize.age<.5)){const f=Math.floor(s.prize.age*9)%8,y=s.prize.y+Math.sin(s.prize.age*2.6)*3,u=s.prize.taken?s.prize.age/.5:0;c.save();c.globalAlpha=1-u;c.drawImage(art.prize,f*48,0,48,48,Math.round(s.prize.x-24),Math.round(y-24-u*26),48,48);c.restore();}
  }
  function piece(c,o){
    c.save();c.globalAlpha*=Math.min(1,o.life);c.translate(Math.round(o.x),Math.round(o.y)-3);c.rotate(o.rest?o.kind==='leg'?0:Math.round(o.turn/Math.PI)*Math.PI:o.turn);
    if(o.kind==='grate'){c.fillStyle='#15131c';c.fillRect(-34,-5,68,10);c.fillStyle='#8a8494';c.fillRect(-33,-4,66,2);c.fillStyle='#4f4a58';c.fillRect(-33,-2,66,6);c.fillStyle='#15131c';for(let x=-28;x<30;x+=9)c.fillRect(x,-2,4,5);}
    else if(o.kind==='leg'){if(o.vx<0)c.scale(-1,1);c.drawImage(art.leg,-59,-38);}
    else{c.fillStyle='#15131c';c.fillRect(-10,-6,20,11);c.fillStyle='#6d6168';c.fillRect(-9,-5,18,9);c.fillStyle='#8d7f82';c.fillRect(-9,-5,18,2);}
    c.restore();
  }
  function ridge(c,w){
    const x=Math.round(w.x),y=Nest.FLOOR,a=Math.min(1,w.left/120);c.save();c.globalAlpha*=a;
    for(let i=0;i<7;i++){const k=i/6,h=(1-k)*25*(.75+.25*Math.sin(w.age*38+i*2)),px=x-w.dir*i*7;c.fillStyle='#1a1519';c.fillRect(px-5,y-h-1,10,h+2);c.fillStyle=i%2?'#7b6d6a':'#96867d';c.fillRect(px-4,y-h,8,h);c.fillStyle='#c0ae9f';c.fillRect(px-4,y-h,8,2);}
    for(let i=0;i<5;i++){const t=(w.age*2.6+i*.21)%1;c.fillStyle='rgba(176,160,146,'+(1-t).toFixed(2)+')';c.fillRect(Math.round(x-w.dir*(8+i*9)),Math.round(y-14-t*26),3,3);}
    c.restore();
  }
  function glob(c,g){
    const x=Math.round(g.x),y=Math.round(g.y),web=g.kind==='web',d=Math.hypot(g.vx,g.vy)||1;
    for(let i=1;i<6;i++){const k=1-i/6;c.fillStyle=web?'rgba(222,228,242,'+(.5*k).toFixed(2)+')':'rgba(150,220,80,'+(.55*k).toFixed(2)+')';const r=g.r*k*.9;c.beginPath();c.arc(x-g.vx/d*i*7,y-g.vy/d*i*7,r,0,7);c.fill();}
    c.fillStyle='#14121c';c.beginPath();c.arc(x,y,g.r+1.5,0,7);c.fill();c.fillStyle=web?'#ccd3e3':'#6fb53c';c.beginPath();c.arc(x,y,g.r,0,7);c.fill();c.fillStyle=web?'#ffffff':'#d8f98c';c.beginPath();c.arc(x-2,y-2,g.r*.45,0,7);c.fill();
    if(web){c.strokeStyle='#8f98b2';c.lineWidth=1;for(let i=0;i<3;i++){c.beginPath();c.arc(x,y,g.r*.8,g.age*9+i*2.1,g.age*9+i*2.1+1.2);c.stroke();}}
  }
  // Por delante del cazador: la tela que cierra la sala y la seda en las piernas.
  function front(c,s,p){
    if(s.veil>0){const f=Math.max(0,Math.min(5,Math.floor(s.veil*6)));c.save();if(!s.sealed)c.globalAlpha=Math.min(1,s.veil*1.6);c.drawImage(art.veil,f*90,0,90,212,Nest.LEFT-68,Nest.CEIL-6,90,212);c.restore();}
    if(s.stuck>0){c.save();for(const [tone,width] of [['rgba(18,18,30,.7)',3],['#eef1fa',1]]){c.strokeStyle=tone;c.lineWidth=width;c.beginPath();for(let i=0;i<4;i++){const y=p.y-3-i*6;c.moveTo(p.x-11+i,y);c.quadraticCurveTo(p.x,y-5+(i%2)*8,p.x+11-i,y-2);}c.stroke();}c.restore();}
  }
  // Oscuridad con huecos de luz: lámparas, el propio cazador, los fogonazos y los ojos de la Viuda.
  let mask=null;
  function light(c,s,e,p,cam,w,h){
    if(!mask)mask=root.document.createElement('canvas');if(mask.width!==w||mask.height!==h){mask.width=w;mask.height=h;}
    const m=mask.getContext('2d'),q=s.queen,den=Math.max(0,Math.min(1,(p.x-Nest.LEFT+160)/260)),x0=Math.round(cam.x),y0=Math.round(cam.y);
    m.globalCompositeOperation='source-over';m.clearRect(0,0,w,h);m.fillStyle='rgba(7,5,14,'+(.86-.36*den).toFixed(3)+')';m.fillRect(0,0,w,h);m.globalCompositeOperation='destination-out';
    const hole=(x,y,r,a)=>{x-=x0;y-=y0;if(x<-r||x>w+r||y<-r||y>h+r)return;const g=m.createRadialGradient(x,y,2,x,y,r);g.addColorStop(0,'rgba(0,0,0,'+a+')');g.addColorStop(.45,'rgba(0,0,0,'+(a*.62).toFixed(3)+')');g.addColorStop(1,'rgba(0,0,0,0)');m.fillStyle=g;m.fillRect(x-r,y-r,r*2,r*2);};
    for(const x of LAMPS)hole(x,510,165,.9*flicker(s,x));
    hole(p.x+(p.facing||1)*34,p.y-28,175,.92);hole(p.x+(p.facing||1)*130,p.y-30,130,.5);hole(20,Nest.FLOOR-50,130,.8);
    if(e.flash>0)hole(p.x+p.facing*40,p.y-28,260,.8);
    for(const b of e.explosions)hole(b.x,b.y,(b.r||80)*2.2,.9);
    for(const g of s.globs)hole(g.x,g.y,46,.7);for(const o of s.pools)if(o.kind==='venom')hole(o.x,o.y-4,60,.6);
    for(const n of e.enemies)if(Nest.KINDS[n.kind]&&n.hp>0)hole(n.x,n.y-n.h*.5,n.w*.75,.5);
    if(q.state==='hang')hole(q.x+q.facing*62,q.y-66,42,.85);else if(q.state!=='above'&&(q.hp>0||q.state==='dead'))hole(q.x,q.y-86,215,.88);
    if(s.prize&&!s.prize.taken)hole(s.prize.x,s.prize.y,110,.9);
    c.drawImage(mask,0,0);
  }
  const api={FILES,loadDoor,load,ready,door,back,actors,front,light,queenFrame,smallFrame};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ArcadeNestRenderer=api;
})(typeof window!=='undefined'?window:globalThis);
