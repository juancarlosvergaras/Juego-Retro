(function(root){
  'use strict';
  // Escenarios de «La Velada»: el pueblo de noche, con su plaza, y el club por fuera y por dentro.
  // Lo quieto se pinta una vez en lienzos por tramos; el agua, las luces, los faroles y las nubes se mueven encima.
  const V=typeof module!=='undefined'&&module.exports?require('./velada-dibujo.js'):root.VeladaDibujo;
  const N=typeof module!=='undefined'&&module.exports?require('./velada-casas.js'):root.VeladaCasas,C=typeof module!=='undefined'&&module.exports?require('./velada-club.js'):root.VeladaClub;
  const {LINE,form,ink,figure,curve,round,box,part,cel,tone,tone0,glow,lerp,hash,zombie}=V,TAU=Math.PI*2,{sin,cos,max,min,abs,floor,PI}=Math;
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

  const tile=V.keep;
  const walls=['#c58ab0','#8fa8d8','#d8b08a','#94c2a8','#b79ad6','#d89a8c'],roofc=['#5b4a9c','#a04a68','#3f7a8c','#7a4a9a'];
  const BLOCK=[
    {x:105,w:230,h:250,kind:'home'},{x:440,w:210,h:300,kind:'home',beams:true},
    {x:1960,w:300,h:262,kind:'pan',sign:'PAN DE AYER',awning:'#e0584f'},{x:2240,w:190,h:310,kind:'home',ivy:true},{x:2500,w:290,h:252,kind:'sombreros',sign:'SOMBREROS',awning:'#8a4fc0'},{x:2770,w:200,h:250,kind:'home',beams:true},
    {x:3060,w:310,h:246,kind:'cuerdas',sign:'CUERDAS Y PÚAS',awning:'#2f9ac0'},{x:3560,w:280,h:262,kind:'relojes',sign:'TIC · RELOJES',awning:'#d99a2f'},{x:3820,w:190,h:270,kind:'home',ivy:true},{x:4080,w:290,h:244,kind:'flores',sign:'FLORES CON OJERAS',awning:'#4fa86a'},{x:4350,w:210,h:300,kind:'home',beams:true},{x:5440,w:240,h:285,kind:'home'}].map(q=>({...q,x:far(q.x)}));
  const TREES=[[40,.9],[620,1.05],[840,.8],[1600,.95],[1760,1.1],[3320,.9],[4520,.85],[5300,.95]].map(([x,s])=>[far(x),s*1.18]),LAMPS=[280,900,1470,2110,2660,3300,3700,4220,4600].map(far),BENCHES=[960,1420,far(3400)];
  // Cosas de la calle, siempre arrimadas a su pared: [qué, dónde, pie, tamaño].
  const STUFF=[['senal',690,GROUND-24],['cajas',far(2108),GROUND-22],['barril',far(1812),GROUND-22],['sombrerero',far(2378),GROUND-20,1.05],['buzon',far(2885),GROUND-22],['cubos',far(2712),GROUND-24],['barril',far(3205),GROUND-22],['cubos',far(3420),GROUND-24],['cajas',far(3712),GROUND-22],['flores',far(4246),GROUND-18],['senal',far(4640),GROUND-24]];
  // Guirnaldas de bombillas de farol a farol: [desde, hasta, alto, comba].
  const STRINGS=[[322,942,GROUND-262,50],[942,1512,GROUND-262,64],...LAMPS.slice(3,-1).map((x,i)=>[x+42,LAMPS[i+4]+42,GROUND-262,58])];
  const strung=([a,b,y,d],u)=>[lerp(a,b,u),y+Math.sin(u*PI)*d];
  /** La fuente: pila de sillares, dos platos y el músico de piedra que toca hacia la luna. */
  function fountain(c){
    const x=PLAZA,y=GROUND-16,S='#a59fce';c.save();c.translate(x,y);
    figure(c,[-216,-330,432,392],g=>{
      form(g,round(0,14,204,42),{...cel('#7f78ad'),d:6,h:2,w:4});for(let i=0;i<19;i++){const a=PI*(.03+i*.0522),b=a+PI*.049,p=curve([[-cos(a)*198,10+sin(a)*36,1],[-cos(b)*198,10+sin(b)*36,1],[-cos(b)*190,-12+sin(b)*34,1],[-cos(a)*190,-12+sin(a)*34,1]]);form(g,p,{fill:tone(S,(hash(i)-.5)*.2),dark:tone(S,-.3),lit:tone(S,.24),d:4,h:1.6,w:2.8});}
      form(g,round(0,-13,196,37),{...cel('#c2bce6'),d:4,h:2,w:3.6});form(g,round(0,-14,176,30),{fill:'#2f86c4',dark:'#1d5a94',d:7,w:3.4,detail(q){for(let i=0;i<9;i++)ink(q,[[-150+i*34,-18+(i%3)*9],[-134+i*34,-21+(i%3)*9],[-118+i*34,-18+(i%3)*9]],2.4,'#7fd0f0');}});
      form(g,curve([[-34,-8,1],[-26,-20],[-17,-54],[-19,-84],[-32,-98,1],[32,-98,1],[19,-84],[17,-54],[26,-20],[34,-8,1]]),{...cel(S),d:9,h:3,w:4,detail(q){for(const k of [-8,0,8])ink(q,[[k,-94],[k*.8,-54],[k*1.2,-10]],2.2,'#6f69a0',false);}});form(g,box(-22,-60,44,9,4),{...cel(S),d:3,h:1.6,w:3});
      form(g,curve([[-88,-108],[-74,-94],[-34,-86],[34,-86],[74,-94],[88,-108]]),{...cel(S),d:7,h:2.4,w:4});form(g,round(0,-109,88,17),{...cel('#c2bce6'),d:3,h:2,w:3.6});form(g,round(0,-110,74,12),{fill:'#2f86c4',dark:'#1d5a94',d:4,w:3});
      // Estatua.
      const M='#b3add8';form(g,box(-24,-128,48,18,3),{...cel(M),d:4,h:2,w:3.4});for(const k of [-1,1])form(g,V.tube([k*9,-172],[k*13,-150],[k*13,-128],22,18,15,0),{...cel(k>0?tone0(M,-.1):M),d:6,h:2,w:3.4});for(const k of [-1,1])form(g,curve([[k*13-9,-128,1],[k*13-7,-137],[k*13+4,-138],[k*13+16,-128,1]]),{...cel(M),d:3,w:3});
      form(g,curve([[-22,-168],[-26,-200],[-22,-222],[0,-230],[22,-222],[27,-200],[24,-168],[0,-162]]),{...cel(M),d:9,h:2.6,w:3.8,detail(q){ink(q,[[-20,-184],[0,-178],[22,-184]],4,'#7f78ad');ink(q,[[2,-226],[3,-182]],2.4,'#7f78ad',false);}});
      g.save();g.translate(6,-188);g.rotate(-.72);form(g,curve([[30,-9],[8,-22],[-20,-38],[-38,-32],[-24,-4],[-34,28],[-16,34],[8,20],[30,9]]),{...cel('#cdc8ee'),d:7,h:2.6,w:3.6});form(g,N.poly([[26,-5],[104,-5],[118,-12],[114,10],[104,5],[26,5]]),{...cel('#cdc8ee'),d:3,h:1.6,w:3.4});for(let i=0;i<7;i++)ink(g,[[38+i*9,-5],[38+i*9,5]],1.8,'#8f88ba',false);g.restore();
      form(g,V.tube([-20,-212],[-34,-190],[-6,-184],17,15,12,1),{...cel(M),d:5,h:2,w:3.6});form(g,V.tube([20,-212],[44,-208],[52,-226],17,14,12,1),{...cel(M),d:5,h:2,w:3.6});
      form(g,curve([[-18,-252],[-16,-238],[-4,-228],[10,-230],[19,-242],[20,-256]]),{...cel(M),d:5,h:2,w:3.6});ink(g,[[4,-248],[10,-246],[15,-249]],2.4,'#7f78ad');ink(g,[[6,-237],[12,-236]],2.4,'#7f78ad');form(g,curve([[-28,-252,1],[-24,-272],[-6,-284],[14,-280],[25,-264],[30,-252,1],[2,-256]]),{...cel(M),d:6,h:2.6,w:3.8});
      for(const [px,py,r] of [[-120,18,13],[84,24,16],[-20,-96,10],[150,6,11]])form(g,N.puff(px,py,r,r*.5,7,px),{...cel('#5f9a62'),d:2,w:1.8});
    },{line:4,depth:9,shade:.16,rim:'#e8e4ff',rimA:.34,rimW:2.2});c.restore();
  }
  let layers=null;const clouds=[];
  /** Prepara los lienzos quietos. Se llama una vez, durante la carga. */
  function build(){
    if(layers)return layers;const main=[],distant=tile(2500,H),mid=tile(3700,H),sky=tile(W,H);
    {const c=sky.getContext('2d'),g=c.createLinearGradient(0,0,0,H);g.addColorStop(0,'#130d38');g.addColorStop(.42,'#38226f');g.addColorStop(.74,'#84408f');g.addColorStop(1,'#d0688c');c.fillStyle=g;c.fillRect(0,0,W,H);for(let i=0;i<150;i++){c.fillStyle='rgba(255,246,220,'+(.12+hash(i)*.3).toFixed(2)+')';c.beginPath();c.arc(hash(i+300)*W,hash(i+700)*380,.6+hash(i+90)*.9,0,TAU);c.fill();}
      glow(c,930,170,460,'255,236,190',.34);for(const r of [150,190])c.strokeStyle='rgba(255,240,200,.035)',c.lineWidth=16,c.beginPath(),c.arc(930,170,r,0,TAU),c.stroke();form(c,round(930,170,98),{fill:'#fff1c2',dark:'#e6c993',lit:'#fffdf0',d:20,h:6,w:5,line:'#b98f6a',detail(q){for(const [x,y,r] of [[-36,-26,21],[24,8,27],[-14,44,15],[46,-42,13],[-60,18,10],[4,-62,9],[58,44,11]])form(q,round(930+x,170+y,r,r*.92),{fill:'#efd7a2',dark:'#fbeab8',d:-r*.16,w:0}),q.strokeStyle='#d6b47c',q.lineWidth=2.4,q.beginPath(),q.ellipse(930+x,170+y,r,r*.92,0,2.2,4.9),q.stroke();}});}
    N.skyline(distant.getContext('2d'),2500,566,{gap:62,w:56,h:170,seed:3,cols:['#47318a','#402b80','#4d3692'],ink:'#3a2878',line:2});
    {const c=mid.getContext('2d');N.skyline(c,3700,590,{gap:138,w:112,h:236,seed:40,cols:['#6646a6','#5c3f9c','#7050b0'],ink:'#2f1f60',line:4,detail:1});
      // La torre del reloj, siempre a las doce y pico.
      for(const x of [760,2480]){form(c,N.poly([[x-44,680],[x-40,250],[x+40,250],[x+44,680]]),{...cel('#6a4aac'),d:14,w:4,line:'#2f1f60'});form(c,N.poly([[x-56,254],[x,128],[x+56,250]]),{...cel('#4a3390'),d:12,h:2,w:4,line:'#2f1f60'});form(c,box(x-50,250,100,12,3),{...cel('#8a6ac8'),d:3,w:3.4,line:'#2f1f60'});form(c,round(x,308,30),{fill:'#ffe9a8',dark:'#e8b45c',d:5,w:4,line:'#2f1f60'});for(let i=0;i<12;i++)N.dot(c,x+cos(i*TAU/12)*23,308+sin(i*TAU/12)*23,i%3?1.6:2.8,'#5a3a4a');ink(c,[[x,308],[x+2,290]],4,'#3a2050',false);ink(c,[[x,308],[x+6,288]],2.6,'#3a2050',false);glow(c,x,308,70,'255,220,130',.24);for(const k of [0,1])form(c,curve([[x-9,400+k*80,1],[x-9,376+k*80],[x,366+k*80],[x+9,376+k*80],[x+9,400+k*80,1]]),{fill:k?'#3a2874':'#ffc765',w:3,line:'#2f1f60'});}
      for(let i=0;i<19;i++){const x=i*205+80;for(const [a,b,r] of [[-40,6,40],[42,2,42],[0,-22,56]])form(c,N.puff(x+a,524+b,r,r*.82,10,i+a),{fill:'#3f5f86',dark:'#2d4670',lit:'#5a7ea6',d:9,h:2,w:3.4,line:'#22355a'});}}
    for(let i=0;i<3;i++){const o=tile(300,120),c=o.getContext('2d');clouds.push(o);const p=new root.Path2D();for(const [x,y,r] of [[[70,76,30],[116,58,40],[168,62,36],[216,78,27]],[[64,80,24],[104,64,34],[156,52,42],[210,72,32],[244,84,18]],[[84,74,32],[140,60,38],[196,76,28]]][i])p.addPath(N.puff(x,y,r*1.16,r*.8,9,i*7+x,.12));const q=tile(300,120),z=q.getContext('2d');z.fillStyle='#6d4eae';z.fill(p);z.globalCompositeOperation='source-atop';z.fillStyle='#8d6ccc';z.translate(3,-15);z.fill(p);z.translate(3,-9);z.fillStyle='#a98ae0';z.globalAlpha=.6;z.fill(p);for(let k=0;k<10;k++){const a=k/10*TAU;c.drawImage(q,cos(a)*3,sin(a)*3);}c.globalCompositeOperation='source-in';c.fillStyle='#3a2468';c.fillRect(0,0,300,120);c.globalCompositeOperation='source-over';c.drawImage(q,0,0);}
    for(let k=0;k<Math.ceil(WORLD/TILE);k++){const o=tile(TILE,H),c=o.getContext('2d'),x0=k*TILE,near=(x,m)=>x>x0-m&&x<x0+TILE+m;c.translate(-x0,0);N.street(c,x0-4,TILE+8,GROUND,H);
      for(const [i,q] of BLOCK.entries())if(near(q.x,q.w+120)){c.save();c.translate(q.x,GROUND-34);c.scale(K,K);N.house(c,q.w,q.h,{seed:i*11+5,wall:walls[i%6],roof:roofc[i%4],vane:i%5===4,...q});c.restore();}
      if(near(CLUB,360))C.facade(c,CLUB,GROUND-34);
      for(const [i,[x,s]] of TREES.entries())if(near(x,190))N.tree(c,x,GROUND-30,s,i*7+2,['#3f8068','#7f4f96','#4a8a5a'][i%3]);
      for(const x of BENCHES)if(near(x,120))N.bench(c,x,GROUND-10);for(const [kind,x,y,s] of STUFF)if(near(x,120))N.prop(c,kind,x,y,s);for(const x of LAMPS)if(near(x,100))N.lamp(c,x,GROUND-24);if(near(PLAZA,240))fountain(c);
      for(const g of STRINGS)if(near((g[0]+g[1])/2,(g[1]-g[0])/2+20)){const l=[];for(let i=0;i<=10;i++)l.push(strung(g,i/10));ink(c,l,2.6,'#241640',false);const n=Math.round((g[1]-g[0])/46);for(let i=1;i<n;i++){const [x,y]=strung(g,i/n);ink(c,[[x,y],[x,y+5]],3,'#241640',false);form(c,curve([[x-3,y+4],[x-5,y+11],[x,y+17],[x+5,y+11],[x+3,y+4]]),{fill:['#ffe9a0','#ffb0d8','#b8ffd0','#b8ecff'][i%4],lit:'#ffffff',h:2,w:2.2});}}
      main.push(o);}
    return layers={sky,distant,mid,main};
  }
  /** Cielo con nubes, estrellas y murciélagos, y las dos filas de casas del fondo. */
  function backdrop(c,cam,t){
    const L=build();c.drawImage(L.sky,0,0);
    for(let i=0;i<34;i++){const a=.25+.75*abs(sin(t*(.7+hash(i))+i*2)),r=1.4+hash(i+4)*2.6,x=hash(i)*W,y=hash(i+60)*330;c.fillStyle='rgba(255,246,214,'+a.toFixed(2)+')';c.beginPath();c.moveTo(x,y-r*2);c.lineTo(x+r*.4,y-r*.4);c.lineTo(x+r*2,y);c.lineTo(x+r*.4,y+r*.4);c.lineTo(x,y+r*2);c.lineTo(x-r*.4,y+r*.4);c.lineTo(x-r*2,y);c.lineTo(x-r*.4,y-r*.4);c.fill();}
    for(let i=0;i<5;i++){const x=((i*390+t*(9+i*3)-cam*.05)%1720+1720)%1720-300,s=.7+hash(i+3)*.5;c.globalAlpha=.94;c.drawImage(clouds[i%3],x,24+i*50,300*s,120*s);c.globalAlpha=1;}
    c.drawImage(L.distant,-max(0,cam)*.16,0);c.drawImage(L.mid,-max(0,cam)*.36,0);
    for(let i=0;i<6;i++){const x=((i*260+t*(60+i*9))%1600)-150,y=150+i*30+sin(t*2+i)*26,f=sin(t*13+i*2),s=.8+hash(i)*.5;c.fillStyle='#1d1029';c.beginPath();c.moveTo(x-3*s,y-7*s);c.lineTo(x-5*s,y-12*s);c.lineTo(x,y-8*s);c.lineTo(x+5*s,y-12*s);c.lineTo(x+3*s,y-7*s);c.quadraticCurveTo(x+14*s,y-(12+f*10)*s,x+30*s,y+f*9*s);c.quadraticCurveTo(x+21*s,y+(f*4-1)*s,x+17*s,y+5*s);c.quadraticCurveTo(x+10*s,y+1*s,x,y+9*s);c.quadraticCurveTo(x-10*s,y+1*s,x-17*s,y+5*s);c.quadraticCurveTo(x-21*s,y+(f*4-1)*s,x-30*s,y+f*9*s);c.quadraticCurveTo(x-14*s,y-(12+f*10)*s,x-3*s,y-7*s);c.fill();}
    const haze=c.createLinearGradient(0,380,0,600);haze.addColorStop(0,'rgba(176,92,170,0)');haze.addColorStop(1,'rgba(176,92,170,.42)');c.fillStyle=haze;c.fillRect(0,380,W,240);
  }
  /** El pueblo visto desde `cam`. */
  function town(c,cam,t,o={}){
    backdrop(c,cam,t);const L=build();for(let k=0;k<L.main.length;k++){const x=k*TILE-cam;if(x<W&&x>-TILE)c.drawImage(L.main[k],Math.round(x),0);}
    c.save();c.translate(-cam,0);if(PLAZA>cam-240&&PLAZA<cam+W+240)water(c,t);
    // Humo de las chimeneas, a bocanadas.
    for(const [i,q] of BLOCK.entries()){if(i%2||q.x<cam-160||q.x>cam+W+160)continue;const x=q.x+(q.w*.2+6)*K,y=GROUND-34-(q.h+q.w*.5*.84+26)*K;for(let k=0;k<5;k++){const u=((t*.17+k/5+i*.13)%1),r=8+u*20;c.globalAlpha=.55*(1-u);for(const [a,b,s] of [[0,0,1],[r*.7,r*.2,.7],[-r*.6,r*.24,.66]]){c.fillStyle='#cbb8ea';c.beginPath();c.arc(x+sin(u*5+i)*12+u*24+a,y-u*110+b,r*s,0,TAU);c.fill();}c.globalAlpha=1;}}
    if(CLUB>cam-420&&CLUB<cam+W+420)C.street(c,CLUB,GROUND-34,t,o.beat||0);
    c.save();c.globalCompositeOperation='lighter';for(const x of LAMPS)if(x>cam-200&&x<cam+W+200){const f=.86+.1*sin(t*7+x)+.04*sin(t*23+x);glow(c,x+44,GROUND-264,150,'255,206,120',.44*f);const g=c.createLinearGradient(0,GROUND-248,0,GROUND+24);g.addColorStop(0,'rgba(255,210,130,'+(.2*f).toFixed(3)+')');g.addColorStop(1,'rgba(255,210,130,0)');c.fillStyle=g;c.beginPath();c.moveTo(x+36,GROUND-248);c.lineTo(x+54,GROUND-248);c.lineTo(x+156,GROUND+24);c.lineTo(x-66,GROUND+24);c.fill();}
    for(const [i,g] of STRINGS.entries())if(g[1]>cam&&g[0]<cam+W){const n=Math.round((g[1]-g[0])/46);for(let k=1;k<n;k++){const [x,y]=strung(g,k/n);if(x>cam-30&&x<cam+W+30)glow(c,x,y+11,22,['255,226,140','255,150,210','140,255,180','140,220,255'][k%4],.34+.26*sin(t*2.4+k*1.9+i));}}c.restore();c.restore();
  }
  function water(c,t){
    const x=PLAZA,y=GROUND-30;c.save();c.lineCap='round';
    for(let i=0;i<10;i++){const a=i/10*TAU,dx=cos(a),far=sin(a)<0,u=(t*1.3+i*.17)%1,X=x+dx*140,Y=y-2+sin(a)*16,go=()=>{c.beginPath();c.moveTo(x+dx*66,y-95);c.quadraticCurveTo(x+dx*116,y-112,X,Y);c.stroke();};c.strokeStyle=far?'#4f9fd0':'#5fb4e4';c.lineWidth=far?6:8.4;go();c.strokeStyle=far?'#9fdcf2':'#d8f6ff';c.lineWidth=far?2.6:4;go();
      for(let k=0;k<2;k++){const q=(u+k*.5)%1,px=x+dx*lerp(66,140,q),py=lerp(y-96,Y,q*q)-8*sin(q*PI);c.fillStyle='#ffffff';c.beginPath();c.arc(px,py,2.8,0,TAU);c.fill();}c.strokeStyle='rgba(220,246,255,'+(1-u).toFixed(2)+')';c.lineWidth=2.6;c.beginPath();c.ellipse(X,Y+2,5+u*17,2+u*5,0,0,TAU);c.stroke();for(let k=0;k<2;k++){const q=(u+k*.4)%1;c.fillStyle='rgba(235,250,255,'+(1-q).toFixed(2)+')';c.beginPath();c.arc(X+(k?9:-9)*q,Y-14*q+20*q*q,2.4,0,TAU);c.fill();}}
    c.globalCompositeOperation='lighter';c.fillStyle='rgba(255,236,180,.2)';for(let i=0;i<7;i++)c.fillRect(x-124+i*36+sin(t*2+i)*8,y-4+(i%3)*6,22,2.6);c.restore();
  }
  /** Público: una fila de vecinos bailando. row 0 al fondo, 1 delante (en penumbra).
   *  El baile se repite cada segundo de `time`: se pinta en doce cuadros la primera vez y luego solo se copian. */
  const LOOP=12,reel=new Map();
  function crowd(c,t,beat,o={}){
    const row=o.row||0,act=o.act||'dance',y=o.y||640,face=o.face??640,time=o.time??t,k=((floor(time*LOOP)%LOOP)+LOOP)%LOOP,key=[row,act,y,face,k].join(),q=row?.5:.8,y0=330;let film=reel.get(key);
    if(!film){
      const n=row?9:12,u=k/LOOP;film=tile(Math.ceil((W+200)*q),Math.ceil((H-y0+60)*q));const g=film.getContext('2d');g.scale(q,q);g.translate(100,-y0);
      for(let i=0;i<n;i++){const x=(i+.5)/n*(W+(row?160:-40))-(row?80:-20)+(hash(i+row*30)-.5)*40;zombie(g,{x,y:row?H+116+hash(i+5)*20:y,s:row?1.32:.62,seed:i*3+row*41+2,t:u*2,time:u,rate:2,beat:Math.pow(1-(u*2)%1,2),act:hash(i+row)>.8&&act==='dance'?'cheer':act,flip:x>face,look:.5,res:1.1});}
      g.setTransform(1,0,0,1,0,0);g.globalCompositeOperation='source-atop';g.fillStyle=row?'rgba(20,8,48,.7)':'rgba(30,10,60,.16)';g.fillRect(0,0,film.width,film.height);
      if(reel.size>90){const old=reel.keys().next().value;reel.get(old).width=0;reel.delete(old);}reel.set(key,film);
    }
    c.drawImage(film,-100+(o.shift||0),y0,W+200,H-y0+60);
  }
  /** Pinta por adelantado los bailes que van a salir, a trozos para no parar la página. Así ningún aplauso da un tirón en pleno duelo. */
  async function rehearse(list){const c=tile(8,8).getContext('2d');for(const [row,act,y] of list)for(let k=0;k<LOOP;k++){const n=reel.size;crowd(c,0,0,{row,act,y,time:(k+.5)/LOOP});if(reel.size!==n)await new Promise(r=>setTimeout(r));}V.forget(id=>/^·v:.*1\.1$/.test(id));}
  const {buildHall,interior,floorLights}=C,api={W,H,GROUND,WORLD,PLAZA,CLUB,DOOR,FOLK,BLOCK,LAMPS,build,buildHall,town,backdrop,interior,floorLights,crowd,rehearse};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.VeladaPueblo=api;
})(typeof window!=='undefined'?window:globalThis);
