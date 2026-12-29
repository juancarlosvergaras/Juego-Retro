(function(root){
  'use strict';
  // Escenarios de «La Velada»: el pueblo de noche, con su plaza, y el club por fuera y por dentro.
  // Lo quieto se pinta una vez en lienzos por tramos; el agua, las luces, los faroles y las nubes se mueven encima.
  const V=typeof module!=='undefined'&&module.exports?require('./velada-dibujo.js'):root.VeladaDibujo;
  const {LINE,shape,inside,stroke,oval,limb,glow,letters,clamp,lerp,ease,hash,zombie}=V,TAU=Math.PI*2,{sin,cos,max,min,abs,floor,PI}=Math;
  const W=1280,H=720,GROUND=600,K=1.3,far=x=>x<1400?x:Math.round(1400+(x-1400)*K),WORLD=far(5600),PLAZA=1180,CLUB=far(4980),DOOR=CLUB-6,TILE=1120;
  // La gente del pueblo. `say` se baraja al hablar; `at` es el tramo por el que pasea.
  const FOLK=[
    {id:'panadera',name:'DOÑA MIGA · PANADERA',seed:9,x:far(2060),say:['¿Pan? Es de ayer. De ayer de hace noventa años.','Tienes las mejillas rojas. ¿Es una enfermedad o eres así?','Si hueles a tostado, no soy yo. Es el sombrerero otra vez.']},
    {id:'sombrerero',name:'DON COPETE · SOMBRERERO',seed:17,x:far(2520),flip:true,say:['Ese casco es de una tonelada de mal gusto. Me encanta.','Vendo sombreros para cabezas que van y vienen.','¿Te lo quitas un momento? El casco. No la cabeza.']},
    {id:'musica',name:'TÍA CLAVIJA · CUERDAS Y PÚAS',seed:22,x:far(3080),say:['Todas las guitarras del club son mías. Las devuelven sin cuerdas y sin vergüenza.','El DJ ganó la mesa jugando a las cartas. Jugaba con las mías.','En La Velada mandan las flechas: tocas cuando llegan arriba, ni antes ni después.']},
    {id:'nina',name:'PEPA Y SU CORREA',seed:12,x:far(1560),s:.72,say:['Mi perro se fue. Queda la correa. También ladra.','¿Tú también te caíste del cielo? Los martes caen zapatos.','Mi hermano está en el club. Baila tan mal que lo dejan pasar gratis.']},
    {id:'relojero',name:'MAESTRO TIC · RELOJERO',seed:7,x:far(3560),flip:true,say:['Aquí siempre son las doce y pico. El pico lo pongo yo.','El tiempo no pasa: hace cola.','Si buscas la salida, el único que la abre es el de las gafas de colores.']},
    {id:'enterrador',name:'JACINTO · ENTERRADOR EN PARO',seed:13,x:760,say:['Mal negocio el mío. Aquí nadie se queda quieto.','Te oí caer. Buen golpe. Nota: siete.','La luna estaba ahí cuando me morí y ahí sigue. Eso es constancia.']},
    {id:'florista',name:'ROSA SECA · FLORES',seed:3,x:far(4060),say:['Las riego con té frío. Crecen con ojeras.','Llévate una. Muerde poco.','Se oye el bajo desde aquí. A las margaritas les da por menear la cabeza.']},
    {id:'cartero',name:'UN CARTERO PERDIDO',seed:19,x:1000,y:636,walk:[640,1520],say:['Traigo una carta para «quien caiga». ¿Eres tú? Está en blanco.','La calle da la vuelta. Llevo dándosela desde otoño.']},
    {id:'cola',name:'LA COLA DEL CLUB',seed:10,x:far(4700),flip:true,act:'dance',say:['¡Date prisa! Va a pinchar la de las guitarras.','¿Vivo? Je. Al DJ le va a encantar.','No hace falta entrada. Hace falta ritmo.']}
  ];

  // ── Piezas pintadas ──
  const tile=(w,h)=>{const o=root.document.createElement('canvas');o.width=w;o.height=h;return o;};
  function windowPane(c,x,y,w,h,lit,seed,style=0){
    const frame=[[x-7,y-6,1],[x+w+7,y-4,1],[x+w+5,y+h+7,1],[x-5,y+h+6,1]];shape(c,frame,'#4a2f5c',5);
    const pane=[[x,y,1],[x+w,y+1,1],[x+w-1,y+h,1],[x+1,y+h,1]];shape(c,pane,lit?'#ffcf5a':'#2f2a57',4);
    inside(c,pane,()=>{if(lit){const g=c.createLinearGradient(0,y,0,y+h);g.addColorStop(0,'#fff0a8');g.addColorStop(1,'#ff9f45');c.fillStyle=g;c.fillRect(x,y,w,h);if(hash(seed)>.45){c.fillStyle='#8a3b3b';c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x+w*.42,y+h*.3,x,y+h*.8);c.fill();c.beginPath();c.moveTo(x+w,y);c.quadraticCurveTo(x+w*.58,y+h*.3,x+w,y+h*.8);c.fill();}else if(hash(seed+3)>.5){c.fillStyle='#5a2a4acc';c.beginPath();c.arc(x+w*.5,y+h*.72,w*.19,0,TAU);c.fill();c.fillRect(x+w*.26,y+h*.82,w*.48,h*.3);}}else{c.fillStyle='#4a4688';c.beginPath();c.moveTo(x+w*.15,y);c.lineTo(x+w*.45,y);c.lineTo(x+w*.1,y+h);c.lineTo(x-w*.2,y+h);c.fill();}});
    if(style<2){stroke(c,[[x+w/2,y],[x+w/2+1,y+h]],4);stroke(c,[[x,y+h*.48],[x+w,y+h*.5]],4);}
    if(style===1){shape(c,[[x-9,y+h+8,1],[x+w+9,y+h+8,1],[x+w+4,y+h+22,1],[x-4,y+h+22,1]],'#7a4a2f',4);for(let i=0;i<5;i++)oval(c,x+6+i*(w-12)/4,y+h+3-(i%2)*5,8,8,['#ff6fae','#ffd35c','#c08bff'][(i+floor(seed))%3],3.5);}
  }
  function door(c,x,y,w,h,color){const d=[[x-w/2,y,1],[x-w/2,y-h*.72],[x,y-h],[x+w/2,y-h*.72],[x+w/2,y,1]];shape(c,d.map(([a,b,k])=>[x+(a-x)*1.22,y+(b-y)*1.08,k]),'#4a2f5c',5);shape(c,d,color,5);inside(c,d,()=>{c.fillStyle='#0002';for(let i=0;i<4;i++)c.fillRect(x-w/2+i*w/4,y-h,3,h);c.fillStyle='#0003';c.fillRect(x,y-h,w,h);});oval(c,x+w*.3,y-h*.42,5,5,'#ffd35c',3.5);for(const q of [.24,.68])stroke(c,[[x-w/2+2,y-h*q],[x-w*.1,y-h*q]],5);}
  function roofs(c,pts,color,shade){shape(c,pts,color,6.5);inside(c,pts,()=>{const x0=min(...pts.map(p=>p[0])),x1=max(...pts.map(p=>p[0])),y0=min(...pts.map(p=>p[1])),y1=max(...pts.map(p=>p[1]));c.strokeStyle=shade;c.lineWidth=4;for(let y=y0+12,r=0;y<y1+14;y+=19,r++)for(let x=x0-20+(r%2)*13;x<x1+20;x+=26){c.beginPath();c.arc(x,y-9,13,.1,PI-.1);c.stroke();}c.fillStyle='#ffffff1c';c.beginPath();c.moveTo(x0,y0);c.lineTo((x0+x1)/2,y0);c.lineTo(x0+(x1-x0)*.24,y1);c.lineTo(x0,y1);c.fill();});}
  /** Una casa torcida. kind: 'home' o el nombre de la tienda. */
  function house(c,x,w,h,o){
    const n=o.seed,b=0,tilt=(hash(n)-.5)*30,wall=[[x-w/2,b,1],[x-w/2+tilt*.4-6,b-h,1],[x+w/2+tilt+6,b-h-10,1],[x+w/2,b,1]];
    shape(c,wall,o.wall,6.5);
    inside(c,wall,()=>{c.fillStyle='#0000001f';c.fillRect(x+w*.18,b-h-30,w,h+40);c.strokeStyle='#0000001c';c.lineWidth=3.5;for(let i=0;i<14;i++){const bx=x-w/2+hash(n+i)*w,by=b-hash(n+i+20)*h;c.beginPath();c.moveTo(bx,by);c.lineTo(bx+22,by);c.lineTo(bx+22,by+10);c.stroke();}c.fillStyle='#00000026';c.fillRect(x-w,b-26,w*2,40);
      if(o.beams){c.strokeStyle='#5a3826';c.lineWidth=11;for(const [p,q] of [[[x-w/2,b-h*.5],[x+w/2,b-h*.52]],[[x-w/2+6,b-h*.5],[x-w*.1,b-h]],[[x+w/2-4,b-h*.5],[x+w*.12,b-h]]]){c.beginPath();c.moveTo(...p);c.lineTo(...q);c.stroke();}}
      if(o.ivy)for(let i=0;i<42;i++){const u=hash(n+i*3),y=b-u*h*.9,q=x-w/2+hash(n+i*5)*w*.3*(1-u*.4);c.fillStyle=i%3?'#4f9a58':'#6fbf62';c.beginPath();c.ellipse(q,y,10,7,hash(i)*3,0,TAU);c.fill();}});
    // Chimenea y tejado con caballete vencido.
    const top=b-h,peakX=x+tilt*1.5+(hash(n+4)-.5)*w*.3,peak=top-w*(o.steep||.5);
    if(o.chimney!==false){const cx=x+w*.24;shape(c,[[cx-15,top-w*.42,1],[cx+17,top-w*.44,1],[cx+15,top+8,1],[cx-13,top+8,1]],'#8c4f5f',5);shape(c,[[cx-21,top-w*.44,1],[cx+23,top-w*.46,1],[cx+23,top-w*.39,1],[cx-21,top-w*.37,1]],'#6a3a4c',5);}
    roofs(c,[[x-w/2-28,top+13,1],[lerp(x-w/2,peakX,.5)-4,lerp(top,peak,.42)],[peakX-10,peak,1],[peakX+14,peak-4,1],[lerp(x+w/2,peakX,.5)+8,lerp(top,peak,.4)],[x+w/2+tilt+32,top+3,1]],o.roof,o.roofShade);
    if(o.attic!==false)windowPane(c,x+tilt-19,top-w*.2,38,34,hash(n+9)>.35,n+9,0);
    const shop=o.kind&&o.kind!=='home',rows=floor((h-(shop?150:120))/86);
    for(let r=0;r<=rows;r++)for(let k=0;k<(w>250?3:2);k++){const m=w>250?3:2,wx=x+(k-(m-1)/2)*(w/(m+.4))-22,wy=b-h+26+r*86;if(wy>b-(shop?278:192))continue;windowPane(c,wx,wy,44,52,hash(n+r*7+k*3)>.3,n+r*5+k,hash(n+k+r)>.55?1:0);}
    if(!shop){door(c,x+(hash(n+12)-.5)*w*.3,b,66,132,o.door||'#a9463f');return;}
    // Escaparate con género, toldo a rayas y su rótulo.
    const sx=x-w/2+22,sw=w-116,sy=b-112;shape(c,[[sx-8,sy-8,1],[sx+sw+8,sy-8,1],[sx+sw+8,b-16,1],[sx-8,b-16,1]],'#4a2f5c',5.5);const glass=[[sx,sy,1],[sx+sw,sy,1],[sx+sw,b-24,1],[sx,b-24,1]];shape(c,glass,'#ffc861',4);
    inside(c,glass,()=>{const g=c.createLinearGradient(0,sy,0,b);g.addColorStop(0,'#fff2b8');g.addColorStop(1,'#ff9c4a');c.fillStyle=g;c.fillRect(sx,sy,sw,120);goods(c,o.kind,sx,sw,b-26,n);c.fillStyle='#ffffff40';c.beginPath();c.moveTo(sx+sw*.6,sy);c.lineTo(sx+sw*.78,sy);c.lineTo(sx+sw*.52,b);c.lineTo(sx+sw*.34,b);c.fill();});
    door(c,x+w/2-44,b,60,130,o.door||'#3f7f8c');
    const ay=sy-26,aw=sw+34,stripes=[[sx-18,ay-22,1],[sx+aw-14,ay-22,1],[sx+aw+4,ay+26,1],[sx-32,ay+26,1]];shape(c,stripes,'#fff3dc',5.5);inside(c,stripes,()=>{c.fillStyle=o.awning;for(let i=0;i<9;i+=2)c.fillRect(sx-36+i*(aw+40)/9,ay-26,(aw+40)/9,60);c.fillStyle='#0002';c.fillRect(sx-40,ay+8,aw+80,30);});
    for(let i=0;i<9;i++){const q=sx-32+(aw+36)*(i+.5)/9;c.beginPath();c.arc(q,ay+26,(aw+36)/18,0,PI);c.fillStyle=i%2?'#fff3dc':o.awning;c.fill();c.strokeStyle=LINE;c.lineWidth=4.5;c.stroke();}
    const board=[[x-w*.42,ay-68,1],[x+w*.4,ay-74,1],[x+w*.42,ay-32,1],[x-w*.41,ay-27,1]];shape(c,board,'#5c3a78',6);let size=24;c.font='900 24px '+V.FONT;while(size>12&&c.measureText(o.sign).width*size/24>w*.72)size--;letters(c,o.sign,x,ay-42,size,{fill:'#ffe9a8',w:7,drop:null,rot:-.012});
  }
  function goods(c,kind,x,w,y,n){
    const spots=q=>Array.from({length:q},(_,i)=>x+w*(i+.5)/q);
    if(kind==='pan')for(const [i,q] of spots(4).entries()){oval(c,q,y-10,19,12,'#d98b45',4);for(const k of [-7,0,7])stroke(c,[[q+k-3,y-15],[q+k+3,y-7]],2.5,'#8a4a22');if(i%2)oval(c,q,y-34,14,9,'#e8a85c',4);}
    else if(kind==='sombreros')for(const [i,q] of spots(4).entries()){stroke(c,[[q,y],[q,y-24]],6,'#6a3a4c');const col=['#8a4fc0','#d94f4f','#2fa58a','#3f5fb0'][i];shape(c,[[q-22,y-24],[q+22,y-24],[q+22,y-18],[q-22,y-18]],col,4);shape(c,[[q-13,y-24,1],[q-12,y-46-(i%2)*14,1],[q+12,y-46-(i%2)*14,1],[q+13,y-24,1]],col,4);}
    else if(kind==='cuerdas')for(const [i,q] of spots(3).entries()){c.save();c.translate(q,y-40);c.rotate(-1.35+i*.12);V.guitar(c,.42,['#e8384f','#3cb5ff','#ffd35c'][i]);c.restore();}
    else if(kind==='relojes')for(const [i,q] of spots(4).entries()){const r=13+(i%2)*6;oval(c,q,y-30-(i%2)*8,r+5,r+5,'#a9673a',4);oval(c,q,y-30-(i%2)*8,r,r,'#fff8e0',3.5);const a=hash(n+i)*6;stroke(c,[[q,y-30-(i%2)*8],[q+cos(a)*r*.6,y-30-(i%2)*8+sin(a)*r*.6]],3);stroke(c,[[q,y-30-(i%2)*8],[q,y-30-(i%2)*8-r*.7]],3);}
    else for(const [i,q] of spots(5).entries()){shape(c,[[q-10,y-20,1],[q+10,y-20,1],[q+7,y,1],[q-7,y,1]],'#c96b4a',4);stroke(c,[[q,y-20],[q+(i%2?5:-5),y-44]],4,'#4f9a58');for(let k=0;k<5;k++)oval(c,q+(i%2?5:-5)+cos(k*1.26)*8,y-48+sin(k*1.26)*8,6,6,['#ff6fae','#fff','#c08bff','#ffd35c'][i%4],3);oval(c,q+(i%2?5:-5),y-48,5,5,'#ffcf5a',3);}
  }
  function tree(c,x,s,n,color='#3f7f6a',shade='#2a5a55',base=GROUND-30){
    const sway=(hash(n)-.5)*50*s,trunk=[[x-20*s,base,1],[x-8*s,base-70*s],[x-16*s+sway*.5,base-140*s],[x+sway,base-190*s],[x+16*s+sway*.6,base-138*s],[x+10*s,base-68*s],[x+24*s,base,1]];
    limb(c,[x+sway*.4,base-120*s],[x-34*s,base-150*s],[x-62*s+sway*.4,base-190*s],11*s,'#5d3a3a',null,5);limb(c,[x+sway*.5,base-110*s],[x+36*s,base-130*s],[x+60*s+sway*.4,base-178*s],10*s,'#5d3a3a',null,5);
    shape(c,trunk,'#6d4540',6);inside(c,trunk,()=>{c.fillStyle='#4a2c34';c.fillRect(x+2*s,base-220*s,50*s,240*s);});stroke(c,[[x-3*s,base-60*s],[x+5*s,base-72*s],[x-2*s,base-84*s]],4);
    const puffs=[[-62,-196,44],[60,-188,46],[-26,-246,54],[34,-248,52],[2,-196,58]];for(const [a,b,r] of puffs)oval(c,x+a*s+sway,base+b*s,r*s,r*.9*s,color,6);for(const [a,b,r] of puffs)oval(c,x+a*s+sway,base+b*s,r*s-3,r*.9*s-3,color,0);for(const [a,b,r] of puffs)oval(c,x+a*s+sway+r*.16*s,base+b*s+r*.34*s,r*.72*s,r*.5*s,shade,0);for(const [a,b,r] of puffs)oval(c,x+a*s+sway-r*.3*s,base+b*s-r*.42*s,r*.34*s,r*.2*s,'#7fd0a0',0,-.4);
  }
  function lampPost(c,x){stroke(c,[[x,GROUND-26],[x-2,GROUND-160],[x+6,GROUND-250]],15);stroke(c,[[x,GROUND-26],[x-2,GROUND-160],[x+6,GROUND-250]],7,'#4b4470');shape(c,[[x-16,GROUND-34,1],[x+16,GROUND-34,1],[x+20,GROUND-20,1],[x-20,GROUND-20,1]],'#4b4470',5);stroke(c,[[x+6,GROUND-250],[x+22,GROUND-280],[x+44,GROUND-268]],11);stroke(c,[[x+6,GROUND-250],[x+22,GROUND-280],[x+44,GROUND-268]],5,'#4b4470');shape(c,[[x+28,GROUND-266,1],[x+60,GROUND-266,1],[x+54,GROUND-226,1],[x+34,GROUND-226,1]],'#ffe08a',5);shape(c,[[x+24,GROUND-266,1],[x+44,GROUND-286],[x+64,GROUND-266,1]],'#4b4470',5);}
  function bench(c,x){for(const k of [-42,42])stroke(c,[[x+k,GROUND-6],[x+k*.9,GROUND-34],[x+k,GROUND-66]],9);for(const y of [-34,-50,-64]){const p=[[x-60,GROUND+y-6],[x+60,GROUND+y-8],[x+61,GROUND+y+3],[x-59,GROUND+y+4]];shape(c,p,'#a9673a',4.5);}}
  // Suelo de adoquín con brillo de luna.
  function cobbles(c,x0,w){
    const g=c.createLinearGradient(0,GROUND-40,0,H);g.addColorStop(0,'#5b5a92');g.addColorStop(.5,'#45447a');g.addColorStop(1,'#2a2850');c.fillStyle=g;c.fillRect(x0,GROUND-36,w,H);c.strokeStyle='#262349';c.lineWidth=3;
    for(let r=0;r<6;r++){const y=GROUND-30+r*r*4.4+r*9,h=11+r*4.6,cw=34+r*12;for(let x=floor((x0-60)/cw)*cw+(r%2)*cw/2;x<x0+w+60;x+=cw){const k=hash(x*3+r*17),q=[[x+3,y],[x+cw-3,y+k*2],[x+cw-4,y+h],[x+4,y+h-k*2]];V.path(c,q);c.fillStyle=k>.72?'#706fb0':k>.3?'#605f9c':'#53528a';c.fill();c.stroke();}}
    c.fillStyle='#6d5fa0';c.fillRect(x0,GROUND-42,w,9);c.strokeStyle=LINE;c.lineWidth=5;c.beginPath();c.moveTo(x0,GROUND-42);c.lineTo(x0+w,GROUND-42);c.stroke();c.lineWidth=3.5;c.beginPath();c.moveTo(x0,GROUND-32);c.lineTo(x0+w,GROUND-32);c.stroke();
  }
  const walls=['#c58ab0','#8fa8d8','#d8b08a','#94c2a8','#b79ad6','#d89a8c'],roofc=[['#5b4a9c','#3d3174'],['#a04a68','#732f4e'],['#3f7a8c','#285766'],['#7a4a9a','#553071']];
  const BLOCK=[
    {x:105,w:230,h:250,kind:'home'},{x:440,w:210,h:300,kind:'home',beams:true},
    {x:1960,w:300,h:262,kind:'pan',sign:'PAN DE AYER',awning:'#e0584f'},{x:2240,w:190,h:310,kind:'home',ivy:true},{x:2500,w:290,h:252,kind:'sombreros',sign:'SOMBREROS',awning:'#8a4fc0'},{x:2770,w:200,h:250,kind:'home',beams:true},
    {x:3060,w:310,h:246,kind:'cuerdas',sign:'CUERDAS Y PÚAS',awning:'#2f9ac0'},{x:3560,w:280,h:262,kind:'relojes',sign:'TIC · RELOJES',awning:'#d99a2f'},{x:3820,w:190,h:270,kind:'home',ivy:true},{x:4080,w:290,h:244,kind:'flores',sign:'FLORES CON OJERAS',awning:'#4fa86a'},{x:4350,w:210,h:300,kind:'home',beams:true},{x:5440,w:240,h:285,kind:'home'}].map(q=>({...q,x:far(q.x)}));
  const TREES=[[40,.9],[620,1.05],[840,.8],[1600,.95],[1760,1.1],[3320,.9],[4520,.85],[5300,.95]].map(([x,s])=>[far(x),s*1.18]),LAMPS=[280,900,1470,2110,2660,3300,3700,4220,4600].map(far),BENCHES=[960,1420,far(3400)];
  function facade(c){
    // El club: un teatro viejo con marquesina, columnas y un arco de bombillas.
    const x=CLUB,b=GROUND-34,front=[[x-250,b,1],[x-262,b-330,1],[x-150,b-372],[x,b-430,1],[x+150,b-372],[x+262,b-330,1],[x+250,b,1]];shape(c,front,'#4a2a6e',8);
    inside(c,front,()=>{c.fillStyle='#3a1f5a';for(let r=0;r<18;r++)for(let k=0;k<16;k++)if(hash(r*31+k)>.55)c.fillRect(x-270+k*36+(r%2)*18,b-420+r*24,32,20);c.fillStyle='#0003';c.fillRect(x+120,b-440,200,460);});
    for(const k of [-1,1])for(const q of [206,118]){const p=x+k*q;shape(c,[[p-17,b,1],[p-13,b-286,1],[p+13,b-286,1],[p+17,b,1]],'#8a4fc0',6);inside(c,[[p-17,b,1],[p-13,b-286,1],[p+13,b-286,1],[p+17,b,1]],()=>{c.fillStyle='#ffffff2a';c.fillRect(p-12,b-300,7,320);c.fillStyle='#0003';c.fillRect(p+4,b-300,20,320);});shape(c,[[p-25,b-300,1],[p+25,b-300,1],[p+20,b-282,1],[p-20,b-282,1]],'#ffd35c',5);shape(c,[[p-25,b-14,1],[p+25,b-14,1],[p+27,b,1],[p-27,b,1]],'#6a3a98',5);}
    const marquee=[[x-226,b-262,1],[x+226,b-262,1],[x+250,b-196,1],[x-250,b-196,1]];shape(c,marquee,'#e0408f',7);inside(c,marquee,()=>{c.fillStyle='#b02a70';c.fillRect(x-260,b-216,520,30);});
    const arch=[[x-66,b,1],[x-66,b-126],[x,b-178],[x+66,b-126],[x+66,b,1]];shape(c,arch,'#120a24',7);
    // Carteles de otras noches.
    for(const [px,tone,rot] of [[-162,'#ffd35c',-.04],[162,'#4dff86',.05]]){c.save();c.translate(x+px,b-104);c.rotate(rot);shape(c,[[-26,-42,1],[26,-42,1],[26,42,1],[-26,42,1]],'#fff3dc',4.5);c.save();c.translate(0,-6);c.scale(.16,.16);oval(c,0,0,100,110,tone,20);V.glasses(c,0,0);c.restore();c.fillStyle=LINE;for(let i=0;i<3;i++)c.fillRect(-16,18+i*7,32-i*6,4);c.restore();}
  }
  function fountain(c){
    const x=PLAZA,y=GROUND-16;oval(c,x,y,196,42,'#6f6bb0',7);oval(c,x,y-10,184,37,'#8f8ad0',5);oval(c,x,y-12,164,31,'#2f7fb8',5);
    shape(c,[[x-30,y-18,1],[x-20,y-96],[x-40,y-112],[x+40,y-112],[x+20,y-96],[x+30,y-18,1]],'#8f8ad0',6);oval(c,x,y-116,82,20,'#8f8ad0',6);oval(c,x,y-121,68,14,'#3f93cc',4.5);
    // El músico de piedra que toca hacia la luna.
    c.save();c.translate(x,y-124);const g='#a9a4e0',s='#7d78bb';shape(c,[[-22,0,1],[-26,-70],[0,-82],[26,-70],[22,0,1]],g,6);inside(c,[[-22,0,1],[-26,-70],[0,-82],[26,-70],[22,0,1]],()=>{c.fillStyle=s;c.fillRect(4,-90,40,100);});oval(c,6,-104,25,27,g,6);oval(c,14,-96,14,16,s,0);shape(c,[[-20,-118],[4,-146],[32,-122],[36,-114],[-24,-112]],g,5);limb(c,[14,-62],[44,-60],[52,-98],14,g,s,5);limb(c,[-12,-62],[20,-40],[40,-92],13,g,null,5);
    shape(c,[[28,-98,1],[86,-146,1],[78,-168],[124,-166],[106,-124],[92,-134,1],[34,-90,1]],'#c9c4f0',5.5);c.restore();
  }
  let layers=null;
  /** Prepara los lienzos quietos. Se llama una vez, durante la carga. */
  function build(){
    if(layers)return layers;const main=[],distant=tile(2500,H),mid=tile(3700,H),sky=tile(W,H);
    {const c=sky.getContext('2d'),g=c.createLinearGradient(0,0,0,H);g.addColorStop(0,'#150f3c');g.addColorStop(.45,'#3a2374');g.addColorStop(.8,'#8c3f96');g.addColorStop(1,'#d0668c');c.fillStyle=g;c.fillRect(0,0,W,H);glow(c,930,170,420,'255,240,190',.34);oval(c,930,170,96,96,'#fff2c0',6,0,'#e6c98a');c.save();c.beginPath();c.arc(930,170,93,0,TAU);c.clip();c.fillStyle='#f0d592';for(const [x,y,r] of [[-34,-22,20],[26,12,27],[-14,42,14],[46,-40,12]]){c.beginPath();c.arc(930+x,170+y,r,0,TAU);c.fill();}c.fillStyle='#ffffff50';c.beginPath();c.arc(892,132,60,0,TAU);c.fill();c.restore();}
    {const c=distant.getContext('2d');for(let i=0;i<40;i++){const x=i*66,h=110+hash(i+3)*150,w=60+hash(i)*34,b=560;c.fillStyle='#3f2d7a';c.beginPath();c.moveTo(x-w/2,b+80);c.lineTo(x-w/2-4,b-h);c.lineTo(x+(hash(i+7)-.5)*30,b-h-50-hash(i+1)*60);c.lineTo(x+w/2+4,b-h);c.lineTo(x+w/2,b+80);c.fill();c.fillStyle='#ffc861';for(let k=0;k<4;k++)if(hash(i*7+k)>.5)c.fillRect(x-14+(k%2)*20,b-h+24+floor(k/2)*40,9,14);}c.fillStyle='#33246a';c.beginPath();c.moveTo(0,H);for(let x=0;x<=2500;x+=50)c.lineTo(x,560+sin(x*.012)*26);c.lineTo(2500,H);c.fill();}
    {const c=mid.getContext('2d');for(let i=0;i<28;i++){const x=i*136+hash(i)*36,h=190+hash(i+9)*120,w=104+hash(i+2)*50,b=590,tone=['#5a3f94','#664a9e','#4f3a8a'][i%3];const p=[[x-w/2,b+60,1],[x-w/2,b-h,1],[x+w/2,b-h-6,1],[x+w/2,b+60,1]];shape(c,p,tone,5,'#2a1c56');shape(c,[[x-w/2-14,b-h+6,1],[x+(hash(i+5)-.5)*40,b-h-90-hash(i+6)*40,1],[x+w/2+14,b-h,1]],'#42307c',5,'#2a1c56');for(let r=0;r<3;r++)for(let k=0;k<2;k++){const on=hash(i*13+r*3+k)>.4;c.fillStyle=on?'#ffbe58':'#382868';c.fillRect(x-28+k*34,b-h+26+r*56,20,28);}}for(let i=0;i<18;i++){const x=i*210+90;for(const [a,r] of [[-34,40],[30,44],[0,56]])oval(c,x+a,520-(a?0:30),r,r*.9,'#3a5a7a',5,0,'#22355a');}}
    for(let k=0;k<Math.ceil(WORLD/TILE);k++){const o=tile(TILE,H),c=o.getContext('2d');c.translate(-k*TILE,0);const x0=k*TILE;cobbles(c,x0-4,TILE+8);
      for(const [i,q] of BLOCK.entries())if(q.x+q.w>x0-90&&q.x-q.w<x0+TILE+90){const [roof,roofShade]=roofc[i%4];c.save();c.translate(q.x,GROUND-34);c.scale(K,K);house(c,0,q.w,q.h,{seed:i*11+5,wall:walls[i%6],roof,roofShade,...q});c.restore();}
      if(CLUB+330>x0&&CLUB-330<x0+TILE)facade(c);
      for(const [i,[x,s]] of TREES.entries())if(abs(x-x0-TILE/2)<TILE/2+200)tree(c,x,s,i*7+2,i%3?'#3f7f6a':'#7a4a8c',i%3?'#2a5a55':'#553068');
      for(const x of LAMPS)if(abs(x-x0-TILE/2)<TILE/2+120)lampPost(c,x);for(const x of BENCHES)if(abs(x-x0-TILE/2)<TILE/2+120)bench(c,x);
      if(PLAZA+230>x0&&PLAZA-230<x0+TILE)fountain(c);main.push(o);}
    return layers={sky,distant,mid,main};
  }
  /** Cielo con nubes, estrellas y murciélagos, y las dos filas de casas del fondo. */
  function backdrop(c,cam,t){
    const L=build();c.drawImage(L.sky,0,0);
    for(let i=0;i<54;i++){const a=.3+.7*abs(sin(t*(.7+hash(i))+i*2)),r=1+hash(i+4)*2.2;c.fillStyle='rgba(255,246,214,'+a.toFixed(2)+')';const x=hash(i)*W,y=hash(i+60)*330;c.fillRect(x-r,y,r*2,1.6);c.fillRect(x-.8,y-r,1.6,r*2);}
    for(let i=0;i<5;i++){const x=((i*390+t*(9+i*3)-cam*.05)%1700+1700)%1700-220,y=80+i*52;c.globalAlpha=.8;for(const pass of [0,1])for(const [a,b,r] of [[-70,10,34],[-26,-8,46],[30,-2,40],[76,12,28]]){c.fillStyle=pass?'#6a4aa8':'#33205e';c.beginPath();c.ellipse(x+a,y+b,r+(pass?0:4),r*.62+(pass?0:4),0,0,TAU);c.fill();}c.globalAlpha=1;}
    c.drawImage(L.distant,-max(0,cam)*.16,0);c.drawImage(L.mid,-max(0,cam)*.36,0);
    for(let i=0;i<6;i++){const x=((i*260+t*(60+i*9))%1600)-150,y=150+i*30+sin(t*2+i)*26,f=sin(t*13+i*2);shape(c,[[x,y],[x-13,y-9-f*9],[x-28,y+f*8],[x-11,y+5],[x,y+9],[x+11,y+5],[x+28,y+f*8],[x+13,y-9-f*9]],'#1d1029',0);}
    const haze=c.createLinearGradient(0,380,0,600);haze.addColorStop(0,'rgba(176,92,170,0)');haze.addColorStop(1,'rgba(176,92,170,.4)');c.fillStyle=haze;c.fillRect(0,380,W,240);
  }
  /** El pueblo visto desde `cam`. */
  function town(c,cam,t,o={}){
    backdrop(c,cam,t);const L=build();for(let k=0;k<L.main.length;k++){const x=k*TILE-cam;if(x<W&&x>-TILE)c.drawImage(L.main[k],Math.round(x),0);}
    c.save();c.translate(-cam,0);water(c,t);
    // Humo de las chimeneas.
    for(const [i,q] of BLOCK.entries()){if(i%2||q.x<cam-120||q.x>cam+W+120)continue;const x=q.x+q.w*.24*K,y=GROUND-34-(q.h+q.w*.46)*K;for(let k=0;k<5;k++){const u=((t*.17+k/5+i*.13)%1),r=9+u*22;c.globalAlpha=.5*(1-u);oval(c,x+sin(u*5+i)*14+u*24,y-u*120,r,r*.86,'#cdb6ea',0);c.globalAlpha=1;}}
    club(c,t,o.beat||0,cam);
    c.save();c.globalCompositeOperation='lighter';for(const x of LAMPS)if(x>cam-200&&x<cam+W+200){const f=.86+.1*sin(t*7+x)+.04*sin(t*23+x);glow(c,x+44,GROUND-246,150,'255,206,120',.42*f);c.fillStyle='rgba(255,206,120,'+(.10*f).toFixed(3)+')';c.beginPath();c.moveTo(x+34,GROUND-228);c.lineTo(x+54,GROUND-228);c.lineTo(x+150,GROUND+20);c.lineTo(x-62,GROUND+20);c.fill();}c.restore();
    c.restore();
  }
  function water(c,t){
    const x=PLAZA,y=GROUND-16;c.save();c.lineCap='round';
    for(let i=0;i<10;i++){const a=i/10*TAU,dx=cos(a),far=sin(a)<0,u=(t*1.3+i*.17)%1;c.strokeStyle=far?'#7fd0f0aa':'#c8f2ff';c.lineWidth=far?4:6;c.beginPath();c.moveTo(x+dx*58,y-120);c.quadraticCurveTo(x+dx*112,y-134,x+dx*138,y-14+sin(a)*14);c.stroke();c.fillStyle='#fff';const q=u,px=x+dx*lerp(58,138,q),py=lerp(y-120,y-14+sin(a)*14,q*q);c.beginPath();c.arc(px,py,3.4,0,TAU);c.fill();c.strokeStyle='rgba(210,245,255,'+(1-u).toFixed(2)+')';c.lineWidth=3;c.beginPath();c.ellipse(x+dx*138,y-12+sin(a)*14,5+u*15,2+u*5,0,0,TAU);c.stroke();}
    for(let i=0;i<5;i++){const u=(t*.9+i/5)%1;c.fillStyle='rgba(230,250,255,'+(1-u).toFixed(2)+')';c.beginPath();c.arc(x+118+(i-2)*4+u*16,y-292-u*40+u*u*70,4,0,TAU);c.fill();}
    c.globalCompositeOperation='lighter';c.fillStyle='rgba(255,236,180,.22)';for(let i=0;i<7;i++)c.fillRect(x-120+i*36+sin(t*2+i)*8,y-16+(i%3)*6,22,3);c.restore();
  }
  // Lo que se mueve en la fachada: neón, bombillas y la puerta entornada que deja escapar el color.
  function club(c,t,beat,cam){
    if(CLUB<cam-420||CLUB>cam+W+420)return;const x=CLUB,b=GROUND-34,hue=['255,79,176','77,255,134','60,213,255','255,225,77'];
    c.save();const arch=[[x-62,b,1],[x-62,b-124],[x,b-174],[x+62,b-124],[x+62,b,1]];V.path(c,arch);c.clip();const g=c.createLinearGradient(x-60,b-170,x+60,b);for(let k=0;k<4;k++)g.addColorStop(k/3,'rgb('+hue[(floor(t*2.1)+k)%4]+')');c.fillStyle=g;c.fillRect(x-70,b-190,140,200);c.fillStyle='#1d1029cc';for(let i=0;i<4;i++){const px=x-44+i*30,hop=abs(sin(t*4.2*PI/2+i))*15;c.beginPath();c.arc(px,b-74-hop-(i%2)*9,14,0,TAU);c.fill();c.fillRect(px-13,b-62-hop-(i%2)*9,26,90);stroke(c,[[px-10,b-54-hop],[px-20,b-88-hop-sin(t*8+i)*9]],8,'#1d1029cc');stroke(c,[[px+10,b-54-hop],[px+20,b-88-hop+sin(t*8+i)*9]],8,'#1d1029cc');}c.restore();
    // Hojas de la puerta: una cerrada y otra entornada que late con el bombo.
    const open=.52+beat*.05;shape(c,[[x-62,b,1],[x-62,b-124],[x-4,b-172,1],[x-4,b,1]],'#7a2f6e',6);for(const y of [40,92,140])stroke(c,[[x-56,b-y+10],[x-10,b-y]],4,'#ffd35c');shape(c,[[x+62,b+5,1],[x+62,b-126],[x+62-56*(1-open),b-160,1],[x+62-56*(1-open),b+8,1]],'#93397f',6);
    c.globalCompositeOperation='lighter';for(let k=0;k<5;k++){const a=.18+k*.17+sin(t*1.7+k)*.07,l=420;c.fillStyle='rgba('+hue[(k+floor(t*2.1))%4]+','+(.15+beat*.1).toFixed(3)+')';c.beginPath();c.moveTo(x+4,b-90);c.lineTo(x+4+cos(PI/2+a*2.2-1)*l,b-60+sin(PI/2+a*2.2-1)*l*.55);c.lineTo(x+4+cos(PI/2+a*2.2-.86)*l,b-60+sin(PI/2+a*2.2-.86)*l*.55);c.fill();}glow(c,x,b-60,230,hue[floor(t*2.1)%4],.42+beat*.2);c.globalCompositeOperation='source-over';
    // Bombillas de la marquesina, que corren, y el neón.
    for(let i=0;i<26;i++){const on=(i+floor(t*8))%3===0;oval(c,x-238+i*19,b-196+2,6.5,6.5,on?'#fff6c0':'#b0702a',3.5);if(on)glow(c,x-238+i*19,b-194,22,'255,226,140',.5);}
    const flick=hash(floor(t*11))>.06?1:.45;c.save();c.globalAlpha=flick;letters(c,'LA VELADA',x,b-216,48,{fill:i=>['#fff','#ffe9f6'][i%2],line:'#ff4fb0',w:15,drop:null});c.restore();c.globalCompositeOperation='lighter';glow(c,x,b-232,270,'255,79,176',.36*flick+beat*.16);c.globalCompositeOperation='source-over';
    // Guitarra de neón en lo alto.
    c.save();c.translate(x-10,b-318);c.rotate(-.55+sin(t*2.2)*.05);c.lineJoin='round';for(const [w,s] of [[13,'#1d1029'],[8,'#4dff86'],[3,'#f4fff0']]){c.strokeStyle=s;c.lineWidth=w;V.path(c,[[34,-13],[12,-26],[-30,-50],[-52,-44],[-32,-12],[-36,12],[-58,44],[-34,50],[10,26],[32,13]]);c.stroke();c.beginPath();c.moveTo(34,-5);c.lineTo(120,-5);c.lineTo(140,-13);c.lineTo(136,12);c.lineTo(120,5);c.lineTo(34,5);c.stroke();}c.restore();glow(c,x-4,b-324,130,'77,255,134',.3);
    c.restore();
  }

  // ═════════════ DENTRO DEL CLUB ═════════════
  let hall=null;
  function buildHall(){
    if(hall)return hall;const o=hall=tile(W+160,H),c=o.getContext('2d');c.translate(80,0);const g=c.createLinearGradient(0,0,0,H);g.addColorStop(0,'#1a0d3a');g.addColorStop(.6,'#4a1f78');g.addColorStop(1,'#7a2f8c');c.fillStyle=g;c.fillRect(-80,0,W+160,H);
    // Pared de ladrillo, arcos y telón.
    for(let r=0;r<20;r++)for(let k=-2;k<24;k++)if(hash(r*37+k*3)>.5){c.fillStyle=hash(r+k*9)>.5?'#3a1c66':'#532a84';c.fillRect(k*62+(r%2)*31,r*26,57,21);}
    for(const x of [120,1160]){const a=[[x-110,480,1],[x-110,220],[x,110],[x+110,220],[x+110,480,1]];shape(c,a,'#2a1450',8);inside(c,a,()=>{const q=c.createLinearGradient(0,110,0,480);q.addColorStop(0,'#5a2a9a');q.addColorStop(1,'#2a1450');c.fillStyle=q;c.fillRect(x-120,100,240,400);});}
    for(const k of [-1,1]){const x=W/2+k*390,p=[[x-k*20,-10,1],[x+k*170,-10,1],[x+k*150,260],[x+k*120,470,1],[x+k*20,470,1],[x-k*30,250]];shape(c,p,'#b02a5c',7);inside(c,p,()=>{c.strokeStyle='#7a1a44';c.lineWidth=12;for(let i=0;i<5;i++){c.beginPath();c.moveTo(x+k*(i*38),-10);c.quadraticCurveTo(x+k*(i*30-10),240,x+k*(i*26+10),480);c.stroke();}});stroke(c,[[x-k*10,270],[x+k*70,300],[x+k*150,276]],16);stroke(c,[[x-k*10,270],[x+k*70,300],[x+k*150,276]],8,'#ffd35c');}
    const top=[[W/2-560,-10,1],[W/2+560,-10,1],[W/2+540,54],[W/2+400,96],[W/2+260,58],[W/2+130,100],[W/2,62],[W/2-130,100],[W/2-260,58],[W/2-400,96],[W/2-540,54]];shape(c,top,'#c8346c',7);
    // Escenario con faldón y focos en el borde.
    shape(c,[[-90,470,1],[W+90,470,1],[W+90,560,1],[-90,560,1]],'#3d1c62',8);shape(c,[[-90,452,1],[W+90,452,1],[W+90,486,1],[-90,486,1]],'#8a4fc0',8);for(let i=0;i<24;i++)stroke(c,[[-80+i*62,490],[-80+i*62,556]],4,'#2a1450');
    // Torres de altavoces.
    for(const x of [44,W-44])for(let i=0;i<3;i++){const y=452-i*112;shape(c,[[x-62,y-108,1],[x+62,y-108,1],[x+62,y,1],[x-62,y,1]],'#2b1d42',7);}
    return hall;
  }
  /** Pista, escenario y luces. `beat` va de 1 a 0 tras cada golpe; `heat` enciende más cosas. */
  function interior(c,t,beat,o={}){
    const heat=o.heat||0,hue=['255,79,176','77,255,134','60,213,255','255,225,77','176,108,255'],at=o.bar||0;c.drawImage(buildHall(),-80+(o.shift||0),0);c.save();c.translate(o.shift||0,0);
    for(const x of [44,W-44])for(let i=0;i<3;i++){const y=452-i*112-54,r=38+beat*5;oval(c,x,y,r,r,'#120a24',6);oval(c,x,y,r*.68+beat*4,r*.68+beat*4,'#4a3568',5);oval(c,x,y,r*.28,r*.28,['#ff4fb0','#4dff86','#3cd5ff'][i],4);}
    // Pantalla de fondo: ecualizador y soles que giran.
    c.save();c.beginPath();c.rect(300,110,680,342);c.clip();c.fillStyle='#160a30';c.fillRect(300,110,680,342);c.globalAlpha=.9;for(let i=0;i<16;i++){const a=i/16*TAU+t*(.25+heat*.5);c.fillStyle='rgba('+hue[(i+at)%5]+','+(i%2?.12:.32)+')';c.beginPath();c.moveTo(640,330);c.arc(640,330,600,a,a+TAU/16);c.fill();}
    for(let i=0;i<24;i++){const h=26+abs(sin(t*(3+hash(i)*5)+i))*70*(.6+beat)+heat*30,x=312+i*28;c.fillStyle='rgb('+hue[(i+floor(t*2))%5]+')';for(let y=0;y<h;y+=13)c.fillRect(x,446-y,21,9);}c.restore();shape(c,[[300,110,1],[980,110,1],[980,452,1],[300,452,1]],null,10);
    // Bola de espejos.
    stroke(c,[[640,-10],[640,40]],5);const mx=640,my=78;oval(c,mx,my,42,42,'#b8b4e8',6);c.save();c.beginPath();c.arc(mx,my,39,0,TAU);c.clip();for(let r=-3;r<4;r++)for(let k=-4;k<5;k++){const q=(k+((t*1.2)%1))*13;c.fillStyle=hash(k*7+r*3+floor(t*6))>.6?'#fff':['#8f88d8','#ff9fd0','#9fffc4'][(r+k+90)%3];c.fillRect(mx+q,my+r*13,11,11);}c.restore();
    // Focos que barren y motas de la bola.
    c.globalCompositeOperation='lighter';for(let i=0;i<8;i++){const x=110+i*152,a=sin(t*(.8+i*.07)+i*1.3)*.55,l=760,w=.075+beat*.02;c.fillStyle='rgba('+hue[(i+at)%5]+','+(.12+.10*beat+heat*.06).toFixed(3)+')';c.beginPath();c.moveTo(x,-10);c.lineTo(x+sin(a-w)*l,cos(a-w)*l);c.lineTo(x+sin(a+w)*l,cos(a+w)*l);c.fill();}
    for(let i=0;i<46;i++){const a=i*2.4+t*.5,r=140+hash(i)*620,x=640+cos(a)*r,y=90+abs(sin(a*.7+i))*480;c.fillStyle='rgba(255,255,255,'+(.10+.16*abs(sin(t*3+i))).toFixed(2)+')';c.beginPath();c.ellipse(x,y,7,4.5,0,0,TAU);c.fill();}c.globalCompositeOperation='source-over';
    c.restore();
  }
  /** Suelo de baldosas de luz, por delante del escenario. */
  function floorLights(c,t,beat,o={}){
    const hue=['#ff4fb0','#4dff86','#3cd5ff','#ffe14d','#b06cff'],y0=560,y1=H+10;c.save();c.translate(o.shift||0,0);c.fillStyle='#1a0d33';c.fillRect(-90,y0,W+180,H-y0+10);
    for(let r=0;r<4;r++){const u0=r/4,u1=(r+1)/4,a=lerp(y0,y1,u0**1.4),b=lerp(y0,y1,u1**1.4);for(let k=-9;k<9;k++){const s0=62+u0**1.4*70,s1=62+u1**1.4*70,on=hash(k*13+r*7+floor(t*2.13)*3)>.45;c.fillStyle=on?hue[(k+r+floor(t*2.13)+90)%5]:'#33205e';c.globalAlpha=on?.55+.45*beat:1;c.beginPath();c.moveTo(640+k*s0+3,a+3);c.lineTo(640+(k+1)*s0-3,a+3);c.lineTo(640+(k+1)*s1-3,b-3);c.lineTo(640+k*s1+3,b-3);c.fill();}}
    c.globalAlpha=1;c.strokeStyle=LINE;c.lineWidth=7;c.beginPath();c.moveTo(-90,y0);c.lineTo(W+90,y0);c.stroke();c.restore();
  }
  /** Público: una fila de vecinos bailando. row 0 al fondo, 1 delante (en penumbra).
   *  El baile se repite cada segundo de `time`: se pinta en doce cuadros la primera vez y luego solo se copian. */
  const LOOP=12,reel=new Map();
  function crowd(c,t,beat,o={}){
    const row=o.row||0,act=o.act||'dance',y=o.y||640,face=o.face??640,time=o.time??t,k=((floor(time*LOOP)%LOOP)+LOOP)%LOOP,key=[row,act,y,face,k].join(),q=row?.5:1,y0=330;let film=reel.get(key);
    if(!film){
      const n=row?9:12,u=k/LOOP;film=tile(Math.ceil((W+200)*q),Math.ceil((H-y0+60)*q));const g=film.getContext('2d');g.scale(q,q);g.translate(100,-y0);
      for(let i=0;i<n;i++){const x=(i+.5)/n*(W+(row?160:-40))-(row?80:-20)+(hash(i+row*30)-.5)*40;zombie(g,{x,y:row?H+116+hash(i+5)*20:y,s:row?1.32:.62,seed:i*3+row*41+2,t:u*2,time:u,rate:2,beat:Math.pow(1-(u*2)%1,2),act:hash(i+row)>.8&&act==='dance'?'cheer':act,flip:x>face,look:.5});}
      g.setTransform(1,0,0,1,0,0);g.globalCompositeOperation='source-atop';g.fillStyle=row?'rgba(20,8,48,.7)':'rgba(30,10,60,.16)';g.fillRect(0,0,film.width,film.height);
      if(reel.size>72)reel.delete(reel.keys().next().value);reel.set(key,film);
    }
    c.drawImage(film,-100+(o.shift||0),y0,W+200,H-y0+60);
  }
  const api={W,H,GROUND,WORLD,PLAZA,CLUB,DOOR,FOLK,BLOCK,LAMPS,build,buildHall,town,backdrop,interior,floorLights,crowd,tree,house};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.VeladaPueblo=api;
})(typeof window!=='undefined'?window:globalThis);
