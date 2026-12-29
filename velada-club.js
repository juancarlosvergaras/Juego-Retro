(function(root){
  'use strict';
  // El club La Velada: un teatro viejo tomado por la fiesta. La fachada y la sala se pintan una vez; el neón, las luces,
  // los altavoces, la bola y la pantalla se mueven encima.
  const node=typeof module!=='undefined'&&module.exports,V=node?require('./velada-dibujo.js'):root.VeladaDibujo,B=node?require('./velada-casas.js'):root.VeladaCasas;
  const {LINE,TAU,clamp,lerp,hash,curve,round,box,form,ink,figure,letters,glow,cel,tone,tone0,zombie,dj,DJS}=V,{poly,dot,bricks,stones}=B,{sin,cos,abs,max,min,floor,PI}=Math;
  const HUES=['255,79,176','77,255,134','60,213,255','255,225,77','176,108,255'],HEX=['#ff4fb0','#4dff86','#3cd5ff','#ffe14d','#b06cff'],GOLD='#e8bd55',W=1280,H=720;
  const tile=V.keep;
  /** Cortina o telón: paños con caída, cada uno con su luz. */
  function drape(c,x,y,w,h,col,n,o={}){const pinch=o.pinch||0,side=o.side||1;for(let i=0;i<n;i++){const a=x+i*w/n,b=a+w/n,mid=y+h*(o.at||.6),k=u=>lerp(u,side<0?x+w*.08:x+w*.92,pinch),p=curve([[a,y,1],[b,y,1],[k(b)+2,mid],[lerp(b,k(b),.45)+3,y+h,1],[lerp(a,k(a),.45)-1,y+h+(i%2)*5,1],[k(a)-1,mid]]),s=c.createLinearGradient(a,0,b,0);s.addColorStop(0,tone(col,-.38));s.addColorStop(.45,tone(col,.16));s.addColorStop(.7,col);s.addColorStop(1,tone(col,-.46));c.fillStyle=s;c.fill(p);c.strokeStyle=tone(col,-.6);c.lineWidth=2.4;c.stroke(p);}}
  const bulb=(c,x,y,on,r=5.4)=>{form(c,round(x,y,r),{fill:on?'#fff6c0':'#b9803a',dark:on?'#ffd86a':'#7a4c1e',lit:'#ffffff',d:2,h:1,w:2,line:'#4a2412'});};

  // ═════════════ POR FUERA ═════════════
  function facade(c,X,b){
    c.save();c.translate(X,b);
    figure(c,[-330,-500,660,520],g=>{
      const wall=poly([[-262,2],[-262,-318],[-196,-318],[-196,-352],[-120,-352],[-120,-392],[-52,-420],[52,-420],[120,-392],[120,-352],[196,-352],[196,-318],[262,-318],[262,2]]);
      form(g,wall,{fill:'#5a3488',w:4,detail(q){bricks(q,-270,-430,540,440,'#62398f',7,26,12);let s=q.createLinearGradient(-262,0,262,0);s.addColorStop(0,'#14062ea0');s.addColorStop(.5,'#14062e10');s.addColorStop(1,'#14062e40');q.fillStyle=s;q.fillRect(-270,-430,540,440);stones(q,-270,-30,540,34,'#7f74a6',5);}});
      // Cornisas escalonadas con bolas de piedra.
      for(const [x0,x1,y] of [[-270,-190,-318],[190,270,-318],[-202,-114,-352],[114,202,-352]]){form(g,box(x0,y-11,x1-x0,13,3),{...cel('#a298c6'),d:4,h:2,w:3.4});for(let i=0;i<3;i++)form(g,box(x0+9+i*(x1-x0-24)/2.6,y+2,8,7,1),{...cel('#8a7fb2'),d:2,w:2.4});}
      form(g,curve([[-126,-392,1],[-54,-422],[0,-430],[54,-422],[126,-392,1],[126,-406,1],[56,-437],[0,-446],[-56,-437],[-126,-406,1]]),{...cel('#a298c6'),d:4,h:2,w:3.4});for(const x of [-256,256,-188,188])form(g,round(x,(abs(x)>200?-318:-352)-20,9),{...cel('#a298c6'),d:3,h:1.8,w:3});form(g,round(0,-457,11),{...cel(GOLD),d:4,h:2,w:3});
      // Rosetón de cristales de colores.
      form(g,round(0,-338,58),{...cel('#a298c6'),d:5,h:2.4,w:4});for(let i=0;i<12;i++){const a=i/12*TAU,p=curve([[cos(a)*12,-338+sin(a)*12,1],[cos(a)*48,-338+sin(a)*48,1],[cos(a+TAU/24)*51,-338+sin(a+TAU/24)*51],[cos(a+TAU/12)*48,-338+sin(a+TAU/12)*48,1],[cos(a+TAU/12)*12,-338+sin(a+TAU/12)*12,1]]);form(g,p,{...cel(['#ff4fae','#5a2fc0','#2fb8d8','#e8b93a'][i%4]),d:4,w:2.8,line:'#2b1a45'});}form(g,round(0,-338,13),{...cel(GOLD),d:3,w:3});
      // Ventanas altas con cortina roja.
      for(const x of [-212,212]){B.win(g,x-20,-300,40,58,{lit:true,seed:3+x,arch:1,frame:'#8a5fc0',stone:'#a298c6'});}
      // Columnas estriadas.
      for(const x of [-214,-122,122,214]){form(g,poly([[x-15,-22],[x-12,-250],[x+12,-250],[x+15,-22]]),{...cel('#b48ae0'),d:6,h:2.4,w:3.6,detail(q){for(const k of [-7,0,7])ink(q,[[x+k,-250],[x+k*1.2,-20]],2.4,'#7f55b0',false);}});form(g,curve([[x-22,-262,1],[x+22,-262,1],[x+15,-252],[x+14,-244,1],[x-14,-244,1],[x-15,-252]]),{...cel(GOLD),d:3,h:1.6,w:3});for(const k of [-1,1]){g.strokeStyle='#8a5a1e';g.lineWidth=2;g.beginPath();g.arc(x+k*13,-255,4,0,TAU);g.stroke();}form(g,box(x-20,-22,40,10,2),{...cel('#a298c6'),d:3,w:3});form(g,box(x-24,-13,48,15,2),{...cel('#8f86b8'),d:3,w:3});}
      // Vano, hoja cerrada y umbral.
      const arch=curve([[-74,2,1],[-74,-128],[-46,-172],[0,-190],[46,-172],[74,-128],[74,2,1]]);form(g,arch,{...cel(GOLD),d:5,h:2.4,w:3.8});for(let i=0;i<11;i++){const a=PI+(i+.5)*PI/11;dot(g,cos(a)*68,-124+sin(a)*58,2.4,'#8a5a1e');}
      g.fillStyle='#150a28';g.fill(curve([[-62,2,1],[-62,-124],[-38,-162],[0,-176],[38,-162],[62,-124],[62,2,1]]));
      // Carteleras.
      for(const [x,a] of [[-166,-.03],[166,.03]]){g.save();g.translate(x,-96);g.rotate(a);form(g,box(-34,-54,68,106,3),{...cel(GOLD),d:4,h:2,w:3.4});form(g,box(-28,-48,56,94,1),{fill:x<0?'#ff5fb0':'#2fbf8a',w:2.4});g.restore();}
      // Marquesina con canto y faldón.
      form(g,poly([[-232,-270],[232,-270],[256,-206],[-256,-206]]),{...cel('#e8408f'),d:8,h:3,w:4,detail(q){for(let i=-6;i<7;i++)ink(q,[[i*36,-272],[i*41,-204]],2,'#b82a70',false);}});form(g,box(-262,-210,524,22,4),{...cel('#8a1f5c'),d:4,h:1.8,w:3.6});form(g,box(-240,-279,480,12,4),{...cel(GOLD),d:3,h:2,w:3.4});
      for(const x of [-250,250])form(g,curve([[x-9,-318,1],[x-6,-286],[x,-274],[x+6,-286],[x+9,-318,1]]),{...cel(GOLD),d:2.4,w:2.8});
    },{line:4,depth:8,shade:.14,rim:'#d9c0ff',rimA:.34,rimW:2});
    // Carteles de la noche, con su estrella.
    for(const [x,a,k] of [[-166,-.03,0],[166,.03,1]]){c.save();c.translate(x,-96);c.rotate(a);c.beginPath();c.rect(-26,-46,52,90);c.clip();c.fillStyle=k?'#1f8a62':'#c82f80';for(let i=0;i<9;i++){c.beginPath();c.moveTo(0,6);c.arc(0,6,90,i*TAU/9,i*TAU/9+.35);c.fill();}dj(c,{x:0,y:34,s:.105,pose:k?DJS.up:DJS.left,t:1});letters(c,'HOY',0,-32,14,{fill:'#ffe14d',w:4,drop:null});c.restore();}
    // Alfombra, cordones y dos altavoces en la acera.
    const red=poly([[-52,2],[52,2],[104,78],[-104,78]]);form(c,red,{...cel('#c0284a'),d:4,w:3.4,detail(q){for(const k of [-1,1])ink(q,[[k*44,0],[k*92,80]],4,GOLD,false);}});
    for(const s of [-1,1]){for(const [x,y] of [[s*78,14],[s*112,54]]){form(c,round(x,y,10,4),{...cel(GOLD),d:2,w:2.6});form(c,box(x-3,y-46,6,46,2),{...cel(GOLD),d:2,w:2.6});form(c,round(x,y-48,5.6),{...cel(GOLD),d:2,w:2.6});}ink(c,[[s*78,-28],[s*92,4],[s*112,10]],7,LINE,false);ink(c,[[s*78,-28],[s*92,4],[s*112,10]],4,'#c0284a',false);}
    c.restore();
  }
  let shades=null;
  /** Siluetas de la fiesta que se ven por la puerta. */
  function dancers(k){if(!shades)shades=[];if(!shades[k]){const o=shades[k]=tile(140,180),c=o.getContext('2d');for(const [x,s] of [[34,31],[72,35],[108,38]])zombie(c,{x,y:186,s:.5,seed:s,t:k/6,time:k/12,rate:2,beat:.4,act:'dance'});c.globalCompositeOperation='source-in';c.fillStyle='#1d1029';c.fillRect(0,0,140,180);}return shades[k];}
  /** Neón, bombillas y la puerta entornada que deja escapar el color. */
  function street(c,x,b,t,beat){
    const now=floor(t*2.13);c.save();const hole=curve([[x-60,b,1],[x-60,b-122],[x-37,b-159],[x,b-173],[x+37,b-159],[x+60,b-122],[x+60,b,1]]);c.save();c.clip(hole);const g=c.createLinearGradient(x-60,b-170,x+60,b);for(let k=0;k<4;k++)g.addColorStop(k/3,'rgb('+HUES[(now+k)%4]+')');c.fillStyle=g;c.fillRect(x-70,b-190,140,200);c.drawImage(dancers(floor(t*12.8)%12),x-70,b-176);c.restore();
    const open=.5+beat*.05,leaf=(p,pad)=>{form(c,p,{...cel('#8f2f7c'),d:5,h:2,w:4});c.save();c.clip(p);c.strokeStyle='#5f1c54';c.lineWidth=2.2;for(let i=-6;i<16;i++){c.beginPath();c.moveTo(pad,b-i*24);c.lineTo(pad+70,b-i*24-52);c.moveTo(pad,b-i*24-52);c.lineTo(pad+70,b-i*24);c.stroke();}for(let r=0;r<9;r++)for(let k=0;k<3;k++)dot(c,pad+16+k*32+(r%2)*-16,b-12-r*12*1.48*1.35,2.4,'#ffd35c');c.restore();};
    leaf(curve([[x-61,b+1,1],[x-61,b-122],[x-38,b-159],[x-3,b-173,1],[x-3,b+1,1]]),x-61);const fx=x+61-58*(1-open);leaf(poly([[x+61,b+5],[x+61,b-124],[fx,b-160],[fx,b+8]]),fx);form(c,round(x-12,b-66,4.6),{...cel(GOLD),d:2,w:2.6});form(c,round(fx+8,b-64,4.6),{...cel(GOLD),d:2,w:2.6});
    c.globalCompositeOperation='lighter';for(let k=0;k<5;k++){const a=PI/2+(.18+k*.17+sin(t*1.7+k)*.07)*2.2-1,l=430,s=c.createLinearGradient(x+4,b-70,x+4+cos(a)*l,b-60+sin(a)*l*.55);s.addColorStop(0,'rgba('+HUES[(k+now)%4]+','+(.34+beat*.16).toFixed(3)+')');s.addColorStop(1,'rgba('+HUES[(k+now)%4]+',0)');c.fillStyle=s;c.beginPath();c.moveTo(x+4,b-90);c.lineTo(x+4+cos(a)*l,b-60+sin(a)*l*.55);c.lineTo(x+4+cos(a+.15)*l,b-60+sin(a+.15)*l*.55);c.fill();}glow(c,x,b-60,230,HUES[now%4],.4+beat*.2);c.globalCompositeOperation='source-over';
    for(let i=0;i<27;i++){const on=(i+floor(t*8))%3===0;bulb(c,x-247+i*19,b-199,on);}c.globalCompositeOperation='lighter';for(let i=0;i<27;i++)if((i+floor(t*8))%3===0)glow(c,x-247+i*19,b-199,20,'255,226,140',.5);c.globalCompositeOperation='source-over';
    const flick=hash(floor(t*11))>.06?1:.5;c.save();c.globalAlpha=flick;letters(c,'LA VELADA',x,b-221,50,{fill:'#fff4fb',line:'#c81f7c',w:15,drop:'#2a0a2a90'});c.restore();c.globalCompositeOperation='lighter';glow(c,x,b-238,280,'255,79,176',.3*flick+beat*.14);c.globalCompositeOperation='source-over';
    // Guitarra de neón: tubo, brillo y soportes.
    c.save();c.translate(x-14,b-336);c.rotate(-.5+sin(t*2.2)*.03);c.lineJoin=c.lineCap='round';const body=curve([[36,-13],[14,-26],[-30,-52],[-54,-46],[-34,-12],[-38,12],[-60,46],[-34,52],[12,26],[34,13]]),neck=poly([[36,-6],[126,-6],[146,-15],[141,13],[126,6],[36,6]]);for(const [w,s] of [[17,'#1d1029'],[10,'#1fae5c'],[6,'#6dffa0'],[2.4,'#f4fff0']]){c.strokeStyle=s;c.lineWidth=w;c.stroke(neck);c.stroke(body);}c.restore();c.globalCompositeOperation='lighter';glow(c,x,b-340,140,'77,255,134',.26+beat*.1);c.restore();
  }

  // ═════════════ POR DENTRO ═════════════
  let hall=null,ball=null;
  function buildHall(){
    if(hall)return hall;const o=hall=tile(W+160,H),c=o.getContext('2d');c.translate(80,0);
    bricks(c,-80,0,W+160,H,'#4b2a7c',3,44,20);let g=c.createLinearGradient(0,0,0,480);g.addColorStop(0,'#0d0424d0');g.addColorStop(.6,'#2a0f5a60');g.addColorStop(1,'#6a2a9a40');c.fillStyle=g;c.fillRect(-80,0,W+160,H);
    // Palcos laterales con vidriera.
    for(const x of [116,W-116]){form(c,curve([[x-92,470,1],[x-92,232],[x-54,150],[x,122],[x+54,150],[x+92,232],[x+92,470,1]]),{...cel('#8a63c0'),d:7,h:3,w:4.4});const p=curve([[x-76,470,1],[x-76,236],[x-44,166],[x,142],[x+44,166],[x+76,236],[x+76,470,1]]);form(c,p,{fill:'#2a1450',w:3.4,detail(q){const s=q.createLinearGradient(0,140,0,470);s.addColorStop(0,'#ff6fc0');s.addColorStop(.5,'#6a3ad0');s.addColorStop(1,'#1f0f40');q.globalAlpha=.5;q.fillStyle=s;q.fillRect(x-90,130,180,350);q.globalAlpha=1;for(let i=-3;i<4;i++)ink(q,[[x+i*26,470],[x+i*22,240],[x,130]],3.4,'#1d0f38',false);for(let i=0;i<5;i++)ink(q,[[x-80,200+i*62],[x,190+i*62],[x+80,200+i*62]],3.4,'#1d0f38',false);}});}
    // Boca del escenario dorada.
    form(c,poly([[268,60],[W-268,60],[W-268,474],[W-292,474],[W-292,96],[292,96],[292,474],[268,474]]),{...cel(GOLD),d:5,h:2.4,w:4});for(let i=0;i<34;i++)dot(c,290+i*21.3,78,3.4,'#9a6a20');for(let i=0;i<18;i++)for(const x of [280,W-280])dot(c,x,104+i*21,3.4,'#9a6a20');
    // Telones y bambalina con flecos.
    drape(c,196,20,150,452,'#c02a5c',6,{pinch:.62,side:-1,at:.6});drape(c,W-346,20,150,452,'#c02a5c',6,{pinch:.62,side:1,at:.6});for(const x of [212,W-212]){ink(c,[[x-34,284],[x,300],[x+34,284]],17,LINE,false);ink(c,[[x-34,284],[x,300],[x+34,284]],10,GOLD,false);for(let i=0;i<7;i++)ink(c,[[x-10+i*3.4,300],[x-11+i*3.7,330]],3,GOLD,false);}
    for(let i=0;i<7;i++){const x=182+i*131,p=curve([[x,-8,1],[x+131,-8,1],[x+131,30],[x+66,104],[x,30]]);form(c,p,{...cel('#d8386e'),d:12,h:3,w:3.8,detail(q){for(let k=0;k<5;k++)ink(q,[[x+8,4+k*13],[x+66,40+k*15],[x+123,4+k*13]],3,'#8e1f48');}});for(let k=0;k<13;k++){const u=k/12,X=x+u*131,Y=30+sin(u*PI)*56;ink(c,[[X,Y],[X,Y+13]],3.6,GOLD,false);}}
    // Tablado con vetas y frente de cajones con candilejas.
    form(c,box(-90,452,W+180,34,1),{fill:'#9a5fd6',dark:'#6a3aa0',lit:'#c79bf2',d:9,h:4,w:4.6,detail(q){for(let i=0;i<46;i++)ink(q,[[-90+i*32+(i%2)*6,452],[-96+i*32.6,486]],1.8,'#6a3aa0',false);}});form(c,box(-90,486,W+180,78,0),{fill:'#43206e',dark:'#2a1148',d:8,w:4.6});for(let i=0;i<12;i++){form(c,box(-70+i*120,496,108,54,5),{...cel('#5a2f8c'),d:5,h:2,w:3});dot(c,-16+i*120,523,6,GOLD);}for(let i=0;i<20;i++){const x=6+i*67;form(c,curve([[x-11,454,1],[x-9,442],[x,437],[x+9,442],[x+11,454,1]]),{...cel('#33264a'),lit:'#8a72b8',d:3,h:2,w:2.8});}
    // Torres de altavoces: cajas con rejilla, tornillos y ruedas.
    for(const x of [44,W-44])for(let i=0;i<3;i++){const y=452-i*112;form(c,box(x-62,y-110,124,108,8),{fill:'#33264a',dark:'#1c132c',lit:'#5d4a80',d:8,h:3,w:4.6});form(c,round(x,y-56,47),{fill:'#231a36',dark:'#140d22',lit:'#4b3a68',d:6,h:2.4,w:3.6});for(const [a,b2] of [[-50,-98],[50,-98],[-50,-14],[50,-14]])form(c,round(x+a,y+b2,4.4),{...cel('#a9a2c4'),d:1.6,w:2});letters(c,'M',x-46,y-8,13,{fill:HEX[i],w:3.4,drop:null});}
    // Truss con focos y guirnalda.
    ink(c,[[-90,22],[W+90,22]],6,'#8a84ac',false);ink(c,[[-90,44],[W+90,44]],6,'#6d6790',false);for(let i=0;i<46;i++)ink(c,[[-90+i*32,44],[-74+i*32,22],[-58+i*32,44]],3,'#8a84ac',false);for(let i=0;i<8;i++){const x=110+i*152;form(c,poly([[x-15,40],[x+15,40],[x+20,70],[x-20,70]]),{...cel('#33264a'),lit:'#8a72b8',d:4,h:2,w:3.4});form(c,round(x,70,19,5),{fill:HEX[i%5],lit:'#ffffff',h:2,w:2.8});}
    // Bola de espejos, faceta a faceta.
    ball=tile(96,96);const q=ball.getContext('2d');q.translate(48,48);form(q,round(0,0,42),{fill:'#c9c4ee',dark:'#6f68a8',lit:'#ffffff',d:12,h:4,w:4.4,detail(z){for(let r=-7;r<8;r++){const y=sin(r/8*PI/2)*42,h=6,w=sqrt0(42*42-y*y);for(let k=-6;k<7;k++){const a=sin(k/7*PI/2)*w,b2=sin((k+1)/7*PI/2)*w;z.fillStyle=['#ffffff','#e4defc','#a9a2d8','#ffc4e4','#c4ffe0','#8f88c8'][floor(hash(r*17+k*5)*6)];z.globalAlpha=.85;z.fillRect(a+.7,y-h/2,max(.5,b2-a-1.4),h-1.2);}}z.globalAlpha=1;}});
    return hall;
  }
  const sqrt0=v=>Math.sqrt(max(0,v));
  /** Pista, escenario y luces. `beat` va de 1 a 0 tras cada golpe; `heat` enciende más cosas. */
  function interior(c,t,beat,o={}){
    const heat=o.heat||0,at=o.bar||0;c.drawImage(buildHall(),-80+(o.shift||0),0);c.save();c.translate(o.shift||0,0);
    for(const x of [44,W-44])for(let i=0;i<3;i++){const y=396-i*112,r=1+beat*.1;form(c,round(x,y,35*r),{fill:'#4a3a6e',dark:'#241a38',lit:'#7a66a4',d:7,h:3,w:3.4});form(c,round(x,y,14*r),{fill:HEX[(i+1)%5],dark:tone(HEX[(i+1)%5],-.4),lit:'#ffffff',d:5,h:2.4,w:3});}
    // Pantalla: sol de colores y ecualizador con brillo.
    c.save();c.beginPath();c.rect(292,96,696,356);c.clip();c.fillStyle='#120726';c.fillRect(292,96,696,356);for(let i=0;i<18;i++){const a=i/18*TAU+t*(.22+heat*.4);c.fillStyle='rgba('+HUES[(i+at)%5]+','+(i%2?.10:.3)+')';c.beginPath();c.moveTo(640,322);c.arc(640,322,600,a,a+TAU/18);c.fill();}
    for(let k=0;k<3;k++){const r=60+k*62+((t*70)%62);c.strokeStyle='rgba('+HUES[(k+at)%5]+','+(.5*(1-r/260)).toFixed(3)+')';c.lineWidth=7;c.beginPath();c.arc(640,322,r,0,TAU);c.stroke();}
    for(let i=0;i<26;i++){const h=24+abs(sin(t*(3+hash(i)*5)+i))*72*(.6+beat)+heat*30,x=298+i*26.6,n=floor(h/12);for(let y=0;y<n;y++){c.fillStyle=y===n-1?'#ffffff':HEX[(i+floor(t*2))%5];c.globalAlpha=y===n-1?.9:.55+.45*y/n;c.fillRect(x,440-y*12,20,8);}}c.globalAlpha=1;const s=c.createLinearGradient(0,96,0,452);s.addColorStop(0,'rgba(18,7,38,.75)');s.addColorStop(.3,'rgba(18,7,38,0)');c.fillStyle=s;c.fillRect(292,96,696,356);c.restore();
    ink(c,[[640,-10],[640,46]],4,'#8a84ac',false);c.drawImage(ball,592,34);c.globalCompositeOperation='lighter';for(let i=0;i<4;i++){const a=t*1.4+i*1.7,x=640+cos(a)*26,y=82+sin(a*1.3)*24,k=.5+.5*sin(t*9+i*2);glow(c,x,y,15,'255,255,255',.8*k);}
    for(let i=0;i<8;i++){const x=110+i*152,a=sin(t*(.8+i*.07)+i*1.3)*.55,l=700,w=.085+beat*.02,g=c.createLinearGradient(x,70,x+sin(a)*l,70+cos(a)*l),k=.26+.16*beat+heat*.08;g.addColorStop(0,'rgba('+HUES[(i+at)%5]+','+k.toFixed(3)+')');g.addColorStop(1,'rgba('+HUES[(i+at)%5]+',0)');c.fillStyle=g;c.beginPath();c.moveTo(x-14,72);c.lineTo(x+14,72);c.lineTo(x+sin(a+w)*l,70+cos(a+w)*l);c.lineTo(x+sin(a-w)*l,70+cos(a-w)*l);c.fill();}
    for(let i=0;i<46;i++){const a=i*2.4+t*.5,r=140+hash(i)*620,x=640+cos(a)*r,y=90+abs(sin(a*.7+i))*480;c.fillStyle='rgba(255,255,255,'+(.08+.16*abs(sin(t*3+i))).toFixed(2)+')';c.beginPath();c.ellipse(x,y,7,4.5,.3,0,TAU);c.fill();}
    c.restore();
  }
  /** Suelo de baldosas de luz, con junta metálica y brillo. */
  function floorLights(c,t,beat,o={}){
    const y0=560,y1=H+10;c.save();c.translate(o.shift||0,0);c.fillStyle='#160a2c';c.fillRect(-90,y0,W+180,H-y0+10);
    for(let r=0;r<4;r++){const u0=(r/4)**1.4,u1=((r+1)/4)**1.4,a=lerp(y0,y1,u0),b=lerp(y0,y1,u1);for(let k=-9;k<9;k++){const s0=62+u0*70,s1=62+u1*70,on=hash(k*13+r*7+floor(t*2.13)*3)>.45,col=HEX[(k+r+floor(t*2.13)+90)%5],q=(e)=>{c.beginPath();c.moveTo(640+k*s0+e,a+e*.7);c.lineTo(640+(k+1)*s0-e,a+e*.7);c.lineTo(640+(k+1)*s1-e,b-e*.7);c.lineTo(640+k*s1+e,b-e*.7);c.fill();};c.globalAlpha=1;c.fillStyle=on?tone(col,-.45):'#2a1a50';q(2.5);c.globalAlpha=on?.5+.5*beat:1;c.fillStyle=on?col:'#3a2768';q(6);c.globalAlpha=on?.5:.16;c.fillStyle='#ffffff';c.beginPath();c.moveTo(640+k*s0+9,a+6);c.lineTo(640+k*s0+s0*.55,a+6);c.lineTo(640+k*s1+s1*.34,lerp(a,b,.5));c.lineTo(640+k*s1+11,lerp(a,b,.62));c.fill();}}
    c.globalAlpha=1;const g=c.createLinearGradient(0,y0,0,y0+46);g.addColorStop(0,'#0d0420c0');g.addColorStop(1,'#0d042000');c.fillStyle=g;c.fillRect(-90,y0,W+180,46);c.fillStyle=LINE;c.fillRect(-90,y0-3,W+180,6);c.restore();
  }
  const api={facade,street,buildHall,interior,floorLights,drape,bulb,HUES,HEX};
  if(node)module.exports=api;else root.VeladaClub=api;
})(typeof window!=='undefined'?window:globalThis);
