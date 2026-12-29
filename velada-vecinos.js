(function(root){
  'use strict';
  // Los vecinos de Villa Velada. Cada uno se arma con su ficha: piel, cráneo, pelo, sombrero, ropa, calzado, rasgos y objeto.
  // El tronco y la cabeza se pintan una vez por vecino; ojos, boca, brazos y piernas se mueven en vivo. Miran a la derecha, pies en (0,0).
  const node=typeof module!=='undefined'&&module.exports,K=node?require('./velada-trazo.js'):root.VeladaTrazo;
  const {LINE,TAU,clamp,lerp,hash,curve,round,box,form,ink,joint,tube,part,figure,seam,knee,stride}=K,{sin,cos,abs,max,min,PI,atan2,hypot,floor}=Math;
  const six=h=>h.length===4?'#'+[...h.slice(1)].map(x=>x+x).join(''):h;
  const tone=(hex,k)=>{const n=parseInt(six(hex).slice(1),16),f=v=>Math.round(k<0?v*(1+k):v+(255-v)*k);return'rgb('+f(n>>16)+','+f(n>>8&255)+','+f(n&255)+')';};
  const cel=(hex,o={})=>({fill:hex,dark:tone(hex,-.33),lit:tone(hex,.32),...o});
  const SKINS={menta:'#8fd6a0',agua:'#83cfc4',lila:'#b9a2e0',hueso:'#ddcba4',cielo:'#96bfe0',oliva:'#b5c96c',malva:'#d3a0b8'};
  // ── Fichas con nombre ──
  const CAST={
    panadera:{skin:'agua',fat:1.38,tall:.98,head:'pera',hair:'mono',tint:'#6b3a24',hat:'gorro',outfit:'panadera',main:'#e86fa6',legs:'medias',shoe:'zueco',nose:'bola',mouth:'risa',cheeks:1,stitch:'frente',prop:'rodillo'},
    sombrerero:{skin:'hueso',fat:.9,tall:1.2,head:'largo',hair:'patillas',tint:'#8c8696',hat:'copas',outfit:'frac',main:'#3d57b8',legs:'raya',shoe:'charol',nose:'largo',mouth:'bigote',stitch:'pomulo',prop:'baston'},
    musica:{skin:'malva',fat:1.22,tall:1.04,head:'redondo',hair:'rizos',tint:'#e2562c',outfit:'rock',main:'#2f2a40',legs:'vaquero',shoe:'bota',nose:'chata',mouth:'dientes',stitch:'ceja',glasses:'redondas',prop:'pua'},
    nina:{skin:'hueso',fat:.94,tall:.84,head:'redondo',hair:'trenzas',tint:'#d9502e',outfit:'pichi',main:'#e2474a',legs:'rayas',shoe:'merceditas',nose:'boton',mouth:'mella',cheeks:1,freckles:1,stitch:'ceja',prop:'correa'},
    relojero:{skin:'menta',fat:1.18,tall:.94,head:'pera',hair:'calva',tint:'#d8d4e4',hat:'visera',outfit:'chaleco',main:'#b0662c',legs:'pantalon',shoe:'charol',nose:'bola',mouth:'bigotazo',stitch:'frente',glasses:'monoculo',prop:'reloj'},
    enterrador:{skin:'oliva',fat:.92,tall:1.26,head:'cuadrado',hair:'greñas',tint:'#3a3348',hat:'bombin',outfit:'tirantes',main:'#6d7489',legs:'remiendo',shoe:'bota',nose:'hueco',mouth:'caida',stitch:'pomulo',prop:'pala'},
    florista:{skin:'lila',fat:1.02,tall:1.06,head:'corazon',hair:'media',tint:'#3f8f6a',hat:'flores',outfit:'florista',main:'#2ea58c',legs:'medias',shoe:'zueco',nose:'boton',mouth:'risa',cheeks:1,stitch:'cuello',prop:'regadera'},
    cartero:{skin:'cielo',fat:1.06,tall:1,head:'largo',hair:'corto',tint:'#4a3a2c',hat:'cartero',outfit:'cartero',main:'#c43b46',legs:'uniforme',shoe:'charol',nose:'largo',mouth:'dientes',stitch:'ceja',prop:'carta'},
    cola:{skin:'lila',fat:.9,tall:1.12,head:'cuadrado',hair:'cresta',tint:'#4dff86',outfit:'punk',main:'#2a2338',legs:'roto',shoe:'bota',nose:'aro',mouth:'dientes',stitch:'ceja'}
  };
  const BY_SEED={9:'panadera',17:'sombrerero',22:'musica',12:'nina',7:'relojero',13:'enterrador',3:'florista',19:'cartero',10:'cola'};
  const pickOf=(list,n)=>list[floor(hash(n)*list.length)%list.length],memo=new Map();
  /** Ficha de cualquiera: los de la lista por su número y el resto del público inventado a partir de la semilla. */
  function sheet(n){
    if(memo.has(n))return memo.get(n);let q;const id=BY_SEED[n];
    if(id)q={...CAST[id],key:id};
    else q={key:'x'+n,skin:pickOf(Object.keys(SKINS),n+1),fat:.86+hash(n+4)*.46,tall:.92+hash(n+5)*.3,head:pickOf(['redondo','largo','cuadrado','pera','corazon'],n+11),hair:pickOf(['mono','rizos','trenzas','calva','greñas','media','corto','cresta','tupe','afro'],n+3),tint:pickOf(['#6b3a24','#e2562c','#3a3348','#ffcf4a','#ff5fae','#3cd5ff','#4dff86','#b06cff'],n+12),hat:hash(n+13)>.72?pickOf(['bombin','flores','gorra','cinta'],n+14):undefined,outfit:pickOf(['jersey','hawaiana','flecos','chaleco','peto','rock','punk','frac','bata'],n+2),main:pickOf(['#e2474a','#3d7fe0','#f0a52c','#9a55d8','#2ea58c','#ef6fae','#5b6b8c','#d8702e'],n+15),legs:pickOf(['pantalon','vaquero','raya','roto','medias'],n+16),shoe:pickOf(['charol','bota','zueco','deportiva'],n+17),nose:pickOf(['bola','largo','chata','boton','hueco','aro'],n+18),mouth:pickOf(['risa','dientes','caida','mella'],n+19),cheeks:hash(n+20)>.6,stitch:pickOf(['ceja','pomulo','frente','cuello'],n+21),glasses:hash(n+22)>.74?pickOf(['redondas','estrella'],n+23):undefined};
    if(q.legs==='medias'&&!SKIRT[q.outfit])q.legs='vaquero';memo.set(n,q);return q;
  }

  // ═════════════ ROPA ═════════════ origen en la base del cuello; W medio hombro, H hasta la cadera
  const JACKET=(W,H)=>[[-W*.5,-9,1],[-W*.9,1],[-W*1.04,20],[-W*.98,H*.55],[-W*1.02,H+10,1],[0,H+16],[W*1.02,H+10,1],[W*.98,H*.55],[W*1.04,20],[W*.9,1],[W*.5,-9,1]];
  const DRESS=(W,H,f=1.5)=>[[-W*.5,-9,1],[-W*.88,1],[-W*.96,20],[-W*.78,H*.62],[-W*1.12,H+8],[-W*f,H+36,1],[-W*.75,H+44],[0,H+40],[W*.75,H+44],[W*f,H+36,1],[W*1.12,H+8],[W*.78,H*.62],[W*.96,20],[W*.88,1],[W*.5,-9,1]];
  const dot=(q,x,y,r,col)=>{q.fillStyle=col;q.beginPath();q.arc(x,y,r,0,TAU);q.fill();},button=(q,x,y,col='#ffe9a8')=>form(q,round(x,y,3.2),{fill:col,w:2.2});
  const patch=(q,x,y,col,a=0)=>{q.save();q.translate(x,y);q.rotate(a);form(q,box(-9,-8,18,16,2),{...cel(col),d:3,w:2.6});for(const [m,n,e,f] of [[-9,-4,-13,-5],[-9,4,-13,3],[9,-3,13,-5],[9,5,13,5],[-3,-8,-4,-12],[4,8,5,12]])ink(q,[[m,n],[e,f]],2.2,LINE,false);q.restore();};
  const folds=(q,W,H,col)=>{for(const p of [[[-W*.9,H*.62],[-W*.55,H*.55],[-W*.3,H*.6]],[[W*.9,H*.7],[W*.6,H*.62],[W*.35,H*.68]],[[-W*.95,H*.95],[-W*.6,H*.86],[-W*.45,H*.98]]])ink(q,p,3,col);};
  const flower=(q,x,y,r,col,heart='#ffd23f')=>{for(let i=0;i<6;i++)form(q,round(x+cos(i*TAU/6)*r*.72,y+sin(i*TAU/6)*r*.72,r*.5,r*.42,i*TAU/6),{...cel(col),d:r*.2,h:r*.12,w:max(1.8,r*.18)});form(q,round(x,y,r*.38),{...cel(heart),d:r*.14,h:r*.1,w:max(1.8,r*.16)});};
  const OUTFITS={
    panadera(g,W,H,s){
      form(g,DRESS(W,H,1.48),{...cel(s.main),d:14,h:4,detail(q){for(let y=-6;y<H+50;y+=15)for(let x=-W*1.6;x<W*1.7;x+=17)dot(q,x+(y%2?8:0)+((y/15)%2)*8,y,2.8,tone(s.main,.55));}});
      form(g,[[-W*.62,H*.42,1],[-W*.7,H*.62],[-W*.98,H+20],[-W*.62,H+31],[0,H+33],[W*.62,H+31],[W*.98,H+20],[W*.7,H*.62],[W*.62,H*.42,1],[0,H*.47]],{fill:'#fffaf0',dark:'#d5cbd8',d:12,w:4.6,detail(q){ink(q,[[-W*.4,H*.62],[-W*.55,H+6]],2.8,'#bdb0c6');ink(q,[[W*.3,H*.6],[W*.42,H+10]],2.8,'#bdb0c6');}});
      form(g,[[-W*.52,H*.48,1],[-W*.42,14,1],[W*.42,14,1],[W*.52,H*.48,1]],{fill:'#fffaf0',dark:'#d5cbd8',d:7,w:4.2});for(const k of [-1,1])ink(g,[[k*W*.4,15],[k*W*.5,-6]],7,LINE,false),ink(g,[[k*W*.4,15],[k*W*.5,-6]],3.4,'#fffaf0',false);
      form(g,box(-15,H*.78,30,19,5),{fill:'#fffaf0',dark:'#d5cbd8',d:4,w:3.4});g.fillStyle='#e9b46a90';g.fill(round(14,24,7,5,.4));g.fill(round(-9,H*.62,5,4));
      // Pan recién hecho en el bolsillo.
      form(g,[[-9,H*.8],[-11,H*.6],[-3,H*.53],[4,H*.6],[3,H*.8]],{...cel('#e39a4a'),d:4,w:3.4});ink(g,[[-8,H*.66],[0,H*.62]],2.4,'#9c5a22');
      form(g,[[-W*.8,H*.42],[0,H*.5],[W*.8,H*.42],[W*.78,H*.54],[0,H*.62],[-W*.78,H*.54]],{fill:'#fffaf0',dark:'#d5cbd8',d:3,w:3.8});
      form(g,[[-17,-13,1],[0,-4],[17,-13,1],[21,2],[8,10],[0,4],[-8,10],[-21,2]],{fill:'#fffaf0',dark:'#d5cbd8',d:4,w:3.8});},
    frac(g,W,H,s){
      form(g,[[-W*.9,H*.6,1],[-W*1.25,H+46,1],[-W*.6,H+40],[-W*.1,H,1]],{...cel(s.main),dark:tone(s.main,-.45),d:9});form(g,[[W*.9,H*.6,1],[W*1.1,H+44,1],[W*.5,H+38],[W*.1,H,1]],{...cel(s.main),dark:tone(s.main,-.45),d:9});
      form(g,JACKET(W,H),{...cel(s.main),d:12,h:4,detail(q){folds(q,W,H,tone(s.main,-.5));}});
      form(g,[[-W*.44,-9,1],[-W*.5,H*.5],[-W*.4,H+8,1],[0,H+15,1],[W*.4,H+8,1],[W*.5,H*.5],[W*.44,-9,1]],{...cel('#e0a030'),d:7,w:4,detail(q){for(let i=0;i<7;i++)ink(q,[[-W*.4+i*8,0],[-W*.4+i*8,H+20]],2,'#b0741a',false);}});
      form(g,[[-W*.4,-10,1],[0,H*.36,1],[W*.4,-10,1]],{fill:'#fffaf0',dark:'#cfc6dc',d:5,w:3.8});for(const y of [H*.48,H*.68,H*.88])button(g,0,y);
      for(const k of [-1,1])form(g,[[k*W*.42,-11,1],[k*W*.86,8],[k*W*.7,H*.3,1],[k*W*.5,H*.62,1],[k*W*.34,H*.3]],{...cel(tone0(s.main,.18)),d:5,w:4});
      ink(g,[[2,H*.7],[W*.32,H*.82],[W*.6,H*.68]],5,LINE,false);ink(g,[[2,H*.7],[W*.32,H*.82],[W*.6,H*.68]],2.4,'#ffd23f',false);
      form(g,[[0,-1],[-20,-11],[-22,7],[0,3],[22,7],[20,-11]],{...cel('#d93a56'),d:4,w:3.8});form(g,round(0,1,5,5.5),{...cel('#d93a56'),d:2,w:3.2});form(g,[[W*.5,H*.36,1],[W*.62,H*.27],[W*.7,H*.33],[W*.8,H*.27],[W*.86,H*.38,1]],{fill:'#fff',dark:'#cfc6dc',d:2,w:2.8});},
    rock(g,W,H,s){
      form(g,JACKET(W,H),{...cel(s.key==='musica'?'#ffcf4a':'#e8e2f4'),d:12,h:4,detail(q){
        // Púa con un rayo estampada en la camiseta.
        form(q,[[-19,H*.3],[0,H*.24],[19,H*.3],[14,H*.6],[0,H*.76],[-14,H*.6]],{...cel('#e8384f'),d:5,w:3.4});q.fillStyle='#fff3c0';q.fill(curve([[4,H*.32,1],[-9,H*.52,1],[-1,H*.52,1],[-5,H*.68,1],[9,H*.46,1],[1,H*.46,1]]));}});
      for(const k of [-1,1])form(g,[[k*W*.46,-10,1],[k*W*.94,2],[k*W*1.1,22],[k*W*1.03,H*.55],[k*W*1.08,H+7,1],[k*W*.52,H+11,1],[k*W*.5,H*.55],[k*W*.3,18]],{...cel(s.main),dark:tone(s.main,-.5),d:8,h:3.4,detail(q){ink(q,[[k*W*.62,16],[k*W*.6,H]],2.6,tone(s.main,.4),false);for(let i=0;i<4;i++)dot(q,k*W*.8,H*.86-i*0,0,'#fff');}});
      for(const k of [-1,1])for(let i=0;i<4;i++)form(g,[[k*(W*.62+i*5)-3,1+i*3,1],[k*(W*.62+i*5)+3,2+i*3,1],[k*(W*.62+i*5)+k*2,-8+i*3,1]],{fill:'#e4e0f2',dark:'#9a93b4',d:2,w:2.4});
      form(g,box(-W*1.02,H-1,W*2.04,12,3),{...cel('#4a2c1c'),d:3,w:4});for(let i=0;i<7;i++)dot(g,-W*.86+i*W*.287,H+5,2.3,'#e4e0f2');form(g,box(-9,H-3,18,16,3),{...cel('#ffd23f'),d:3,w:3.6});},
    pichi(g,W,H,s){
      form(g,JACKET(W*.96,H*.6),{fill:'#fff3dc',dark:'#d3bfa8',d:8,detail(q){for(let i=0;i<7;i++){q.fillStyle='#8fd0e8';q.fillRect(-60,-8+i*11,120,4.6);}}});
      form(g,[[-W*.62,8,1],[W*.62,8,1],[W*.74,H*.52],[W*1.05,H+4],[W*1.5,H+34,1],[W*.8,H+42],[0,H+38],[-W*.8,H+42],[-W*1.5,H+34,1],[-W*1.05,H+4],[-W*.74,H*.52]],{...cel(s.main),d:13,h:4,detail(q){for(const x of [-W*.55,0,W*.55])ink(q,[[x*.7,H*.6],[x*1.5,H+44]],3,tone(s.main,-.5));}});
      for(const k of [-1,1]){form(g,[[k*W*.44,14,1],[k*W*.7,14,1],[k*W*.72,-6,1],[k*W*.46,-9,1]],{...cel(s.main),d:4,w:4});button(g,k*W*.57,14,'#ffd23f');}
      form(g,box(-15,H*.62,31,21,6),{...cel(tone0(s.main,.22)),d:4,w:3.4});patch(g,W*.62,H+16,'#7cc6ff',.2);form(g,[[-9,H*.66],[-12,H*.44],[-6,H*.38],[-2,H*.44],[-3,H*.66]],{...cel('#f3ffe0'),d:3,w:3});dot(g,-10,H*.38,4,'#f3ffe0');
      for(const k of [-1,1])form(g,[[0,-3],[k*8,-13],[k*24,-9],[k*25,5],[k*10,9]],{fill:'#fffaf0',dark:'#d5cbd8',d:4,w:3.8});form(g,[[0,2],[-11,-3],[-10,11],[0,7],[10,11],[11,-3]],{...cel('#ff6fae'),d:3,w:3.2});},
    chaleco(g,W,H,s){
      form(g,JACKET(W,H),{fill:'#f3ead6',dark:'#c5b699',lit:'#fffdf4',d:12,h:4,detail(q){for(let i=-6;i<7;i++)ink(q,[[i*9,-12],[i*9,H+20]],1.8,'#d8c8a6',false);}});
      form(g,[[-W*.62,-5,1],[-W*.98,14],[-W*.98,H*.6],[-W*.94,H+9,1],[-W*.2,H+20,1],[0,H+8,1],[W*.2,H+20,1],[W*.94,H+9,1],[W*.98,H*.6],[W*.98,14],[W*.62,-5,1],[0,H*.42,1]],{...cel(s.main),d:11,h:4,detail(q){for(let i=-4;i<5;i++)for(let j=0;j<7;j++){q.strokeStyle=tone(s.main,-.24);q.lineWidth=2;q.strokeRect(i*15-4+(j%2)*7,j*15+4,7,7);}}});
      ink(g,[[0,H*.44],[0,H+8]],3.4,LINE,false);for(const y of [H*.54,H*.74,H*.94])button(g,-6,y,'#ffd23f');for(const k of [-1,1])form(g,[[k*W*.28,H*.7,1],[k*W*.8,H*.66,1],[k*W*.79,H*.78,1],[k*W*.29,H*.82,1]],{...cel(tone0(s.main,.15)),d:2,w:3});
      ink(g,[[-6,H*.62],[-W*.36,H*.86],[-W*.6,H*.72]],5,LINE,false);ink(g,[[-6,H*.62],[-W*.36,H*.86],[-W*.6,H*.72]],2.4,'#ffd23f',false);
      form(g,[[0,0],[-19,-12],[-21,8],[0,4],[21,8],[19,-12]],{...cel('#6a4bd0'),d:4,w:3.8,detail(q){for(const [x,y] of [[-14,-2],[-9,3],[12,-3],[16,3]])dot(q,x,y,1.9,'#ffe14d');}});form(g,round(0,1,5,5.6),{...cel('#6a4bd0'),d:2,w:3.2});},
    tirantes(g,W,H,s){
      form(g,JACKET(W,H),{...cel('#d9d2e6'),d:12,h:4,detail(q){for(let i=0;i<9;i++){q.fillStyle=s.main;q.fill(curve([[-70,i*14-4,1],[0,i*14+1],[70,i*14-4,1],[70,i*14+3,1],[0,i*14+8],[-70,i*14+3,1]]));}q.fillStyle='#8a6a4260';q.fill(round(-W*.5,H*.7,15,10,.4));q.fill(round(W*.55,H*.35,9,7));}});
      patch(g,-W*.42,H*.48,'#c98a4a',-.15);for(const k of [-1,1]){const p=[[k*W*.52,-8],[k*W*.66,H*.4],[k*W*.56,H+6]];ink(g,p,13,LINE,false);ink(g,p,7.6,'#8a4b2c',false);ink(g,p.map(([x,y])=>[x-1.6,y]),1.8,'#c07c50',false);form(g,box(k*W*.56-6,H-8,12,10,2),{...cel('#ffd23f'),d:2.4,w:3});}
      form(g,[[-16,-14,1],[-25,-4],[-13,10],[0,2,1],[13,10],[25,-4],[16,-14,1]],{...cel('#d9d2e6'),d:4,w:3.8});ink(g,[[0,4],[1,H*.4]],3,'#5c5470');},
    florista(g,W,H,s){
      form(g,DRESS(W,H,1.42),{...cel('#fff0dc'),dark:'#d9b9a8',d:13,h:4,detail(q){for(let y=0;y<H+50;y+=17)for(let x=-W*1.6;x<W*1.7;x+=20){const m=x+((y/17)%2)*10;for(let i=0;i<5;i++)dot(q,m+cos(i*1.26)*3,y+sin(i*1.26)*3,2.1,'#ff8ab8');dot(q,m,y,1.6,'#ffd23f');}}});
      form(g,[[-W*.6,H*.44,1],[-W*.74,H*.66],[-W*1.04,H+22],[-W*.6,H+34],[0,H+36],[W*.6,H+34],[W*1.04,H+22],[W*.74,H*.66],[W*.6,H*.44,1]],{...cel(s.main),d:11,h:4,w:4.8});form(g,[[-W*.5,H*.5,1],[-W*.4,12,1],[W*.4,12,1],[W*.5,H*.5,1]],{...cel(s.main),d:7,w:4.4});for(const k of [-1,1]){ink(g,[[k*W*.38,14],[k*W*.48,-6]],8,LINE,false);ink(g,[[k*W*.38,14],[k*W*.48,-6]],4,s.main,false);}
      // Bolsillo con tijeras y margaritas.
      for(const [x,y,c1] of [[-13,H*.66,'#fff'],[2,H*.58,'#ffcf4a'],[15,H*.67,'#ff6fae']]){ink(g,[[x*.8,H*.95],[x,y]],3.6,'#2f7a4a',false);flower(g,x,y,10,c1);}form(g,[[-25,H*.82,1],[25,H*.82,1],[22,H+9],[0,H+13],[-22,H+9]],{...cel(tone0(s.main,.2)),d:5,w:3.8});ink(g,[[-22,H*.88],[0,H*.91],[22,H*.88]],2,tone(s.main,-.4));
      form(g,[[0,-3],[-9,-13],[-25,-8],[-22,6],[-8,9],[0,3],[8,9],[22,6],[25,-8],[9,-13]],{fill:'#fffaf0',dark:'#d5cbd8',d:4,w:3.8});},
    cartero(g,W,H,s){
      form(g,JACKET(W,H),{...cel(s.main),d:12,h:4,detail(q){folds(q,W,H,tone(s.main,-.5));ink(q,[[W*.12,-6],[W*.16,H+16]],3.2,tone(s.main,-.5),false);}});for(const k of [-1,1])for(let i=0;i<4;i++)button(g,W*.14+k*11,16+i*H*.21,'#ffd23f');
      for(const k of [-1,1]){form(g,[[k*W*.6,-4,1],[k*W*1.02,4],[k*W*1.08,13,1],[k*W*.64,7,1]],{...cel('#ffd23f'),d:3,w:3.4});}form(g,[[-15,-14,1],[-23,-3],[-9,9],[3,2,1],[14,9],[24,-3],[16,-14,1]],{...cel(tone0(s.main,-.18)),d:4,w:3.8});
      const p=[[W*.62,-6],[0,H*.5],[-W*.86,H*.9]];ink(g,p,13,LINE,false);ink(g,p,7.6,'#9a6237',false);ink(g,p.map(([x,y])=>[x-1,y-2]),2,'#d09762',false);
      form(g,box(-W*1.42,H*.72,40,34,7),{...cel('#a86c3e'),d:8,h:3,w:5});form(g,[[-W*1.42-2,H*.7,1],[-W*1.42+42,H*.7,1],[-W*1.42+39,H*.94],[-W*1.42+20,H*1.04],[-W*1.42+1,H*.94]],{...cel('#c08350'),d:5,h:3,w:4.4});form(g,box(-W*1.42+15,H*.94,10,11,2),{...cel('#ffd23f'),d:2.4,w:3});for(const [x,a] of [[8,-.2],[22,.12]]){g.save();g.translate(-W*1.42+x,H*.68);g.rotate(a);form(g,box(-9,-13,22,16,1),{fill:'#fff',dark:'#cfc6dc',d:3,w:3});ink(g,[[-9,-13],[2,-5],[13,-13]],2.2,'#8a80a0',false);g.restore();}},
    punk(g,W,H,s){
      form(g,JACKET(W*.94,H),{...cel('#e8e2f4'),d:10,h:4,detail(q){for(const [y,h,col] of [[H*.3,9,'#ff4fae'],[H*.48,9,'#2b2338'],[H*.66,9,'#ff4fae']]){q.fillStyle=col;q.fill(curve([[-60,y,1],[0,y+3],[60,y,1],[60,y+h,1],[0,y+h+3],[-60,y+h,1]]));}}});for(const k of [-1,1])form(g,[[k*W*.4,-11,1],[k*W*.96,1],[k*W*1.12,22],[k*W*1.06,H*.55],[k*W*1.1,H+4,1],[k*W*.46,H+8,1],[k*W*.52,H*.5],[k*W*.24,20]],{...cel(s.main),dark:tone(s.main,-.5),lit:tone(s.main,.5),d:9,h:4,detail(q){ink(q,[[k*W*.52,26],[k*W*.56,H]],3,'#e4e0f2',false);ink(q,[[k*W*.9,H*.5],[k*W*.72,H*.46]],3,tone(s.main,.4));}});
      for(const k of [-1,1]){form(g,[[k*W*.34,-13,1],[k*W*.86,0],[k*W*.62,22,1],[k*W*.24,12]],{...cel(s.main),lit:tone(s.main,.5),d:4,h:3,w:4});for(let i=0;i<5;i++)form(g,[[k*(W*.66+i*4.6)-3,-1+i*3.4,1],[k*(W*.66+i*4.6)+3,i*3.4,1],[k*(W*.66+i*4.6)+k*3,-12+i*3.4,1]],{fill:'#e4e0f2',dark:'#9a93b4',d:2,w:2.4});}patch(g,-W*.78,H*.42,'#ff4fae',.1);button(g,W*.76,H*.34,'#4dff86');button(g,W*.86,H*.5,'#ffe14d');},
    jersey(g,W,H,s){form(g,JACKET(W,H),{...cel(s.main),d:12,h:4,detail(q){for(let j=0;j<5;j++)for(let i=-3;i<4;i++){const x=i*22+(j%2)*11,y=8+j*19;q.fillStyle=j%2?tone(s.main,.5):tone(s.main,-.32);q.beginPath();q.moveTo(x,y-11);q.lineTo(x+10,y);q.lineTo(x,y+11);q.lineTo(x-10,y);q.fill();}q.strokeStyle='#fff8';q.lineWidth=1.6;for(let i=-6;i<7;i++){ink(q,[[i*22-60,-10],[i*22+60,110]],1.6,'#ffffff70',false);}}});form(g,box(-W*1.03,H+3,W*2.06,13,5),{...cel(tone0(s.main,-.2)),d:3,w:4,detail(q){for(let i=0;i<16;i++)ink(q,[[-W+i*W/8,H],[-W+i*W/8,H+18]],2,tone(s.main,-.5),false);}});form(g,[[-W*.52,-13],[0,-6],[W*.52,-13],[W*.56,-1],[0,8],[-W*.56,-1]],{...cel(tone0(s.main,-.2)),d:3,w:4});},
    hawaiana(g,W,H,s){form(g,JACKET(W,H),{...cel(s.main),d:12,h:4,detail(q){for(const [x,y,r,c1] of [[-W*.6,20,11,'#fff3c0'],[W*.5,H*.4,12,'#ff8ab8'],[-W*.3,H*.7,12,'#fff3c0'],[W*.7,H*.95,11,'#fff3c0'],[-W*.8,H*1.02,10,'#ff8ab8'],[W*.2,8,9,'#ff8ab8']]){for(const a of [.6,2.4,4.4])q.fillStyle='#1f7a55',q.fill(round(x+cos(a)*r,y+sin(a)*r,r*.7,r*.26,a));flower(q,x,y,r,c1);}}});ink(g,[[0,8],[1,H+14]],3.4,LINE,false);for(const y of [H*.3,H*.55,H*.8])button(g,5,y);for(const k of [-1,1])form(g,[[0,8,1],[k*9,-12,1],[k*27,-7],[k*24,12],[k*12,17]],{...cel(tone0(s.main,.25)),d:4,w:3.8});},
    flecos(g,W,H,s){form(g,DRESS(W,H,1.2),{...cel(s.main),d:12,h:4,detail(q){for(let j=0;j<5;j++)for(let i=0;i<22;i++){const x=-W*1.5+i*W*.142,y=H*.34+j*19;ink(q,[[x,y],[x+sin(i+j)*2,y+17]],3.2,j%2?tone(s.main,.4):tone(s.main,-.3),false);}}});for(let j=0;j<5;j++)ink(g,[[-W*(.8+j*.09),H*.34+j*19],[0,H*.37+j*19],[W*(.8+j*.09),H*.34+j*19]],3,'#ffe9a8',false);for(let i=0;i<9;i++){const a=PI*(.08+i*.105);form(g,round(cos(a)*W*.52,-4+sin(a)*20,4),{fill:'#fffaf0',dark:'#cfc6dc',d:2,w:2.6});}},
    peto(g,W,H,s){form(g,JACKET(W,H),{...cel('#ffcf4a'),d:12,h:4,detail(q){for(let i=0;i<8;i++){q.fillStyle='#e8703a';q.fillRect(-70,i*15-2,140,6);}}});form(g,[[-W*.58,18,1],[W*.58,18,1],[W*.66,H*.55],[W*1.02,H*.68],[W*1.04,H+11,1],[0,H+16],[-W*1.04,H+11,1],[-W*1.02,H*.68],[-W*.66,H*.55]],{...cel('#3d66b8'),d:11,h:4});form(g,box(-14,H*.38,28,21,5),{...cel('#5a86dc'),d:4,w:3.4});for(const k of [-1,1]){ink(g,[[k*W*.48,22],[k*W*.58,-7]],12,LINE,false);ink(g,[[k*W*.48,22],[k*W*.58,-7]],7,'#3d66b8',false);button(g,k*W*.48,23,'#ffd23f');}patch(g,W*.5,H*.94,'#e2474a',.12);},
    bata(g,W,H,s){form(g,DRESS(W,H,1.18),{fill:'#f4f8ff',dark:'#b9c4de',lit:'#ffffff',d:13,h:4,detail(q){folds(q,W,H,'#8a97b8');q.fillStyle='#7dc95a90';q.fill(round(-W*.5,H*.8,12,8,.3));q.fill(round(W*.4,H*.5,7,5));}});ink(g,[[0,H*.3],[1,H+42]],3.4,LINE,false);form(g,[[-W*.36,-11,1],[0,H*.34,1],[W*.36,-11,1]],{...cel(s.main),d:5,w:3.6});for(const k of [-1,1])form(g,[[k*W*.36,-12,1],[k*W*.8,4],[k*W*.6,H*.26,1],[k*2,H*.38,1]],{fill:'#fff',dark:'#c9d2e8',d:4,w:4});form(g,box(W*.24,H*.52,20,19,3),{fill:'#fff',dark:'#c9d2e8',d:3,w:3.2});for(const [x,c1] of [[5,'#e2474a'],[12,'#3d7fe0']]){ink(g,[[W*.24+x,H*.62],[W*.24+x,H*.44]],5,LINE,false);ink(g,[[W*.24+x,H*.62],[W*.24+x,H*.45]],2.4,c1,false);}for(const y of [H*.56,H*.8,H*1.04])button(g,-6,y,'#cfd8ee');}
  };
  function tone0(hex,k){const n=parseInt(six(hex).slice(1),16),f=v=>Math.round(k<0?v*(1+k):v+(255-v)*k).toString(16).padStart(2,'0');return'#'+f(n>>16)+f(n>>8&255)+f(n&255);}
  function letter(q,text,x,y,size,col){q.save();q.font='900 '+size+'px '+K.FONT;q.textAlign='center';q.fillStyle=col;q.fillText(text,x,y);q.restore();}
  const SHORT={panadera:1,rock:1,hawaiana:1,flecos:1,peto:1,florista:1},SLEEVE={panadera:s=>s.main,frac:s=>s.main,rock:s=>s.key==='musica'?'#ffcf4a':'#e8e2f4',pichi:()=>'#fff3dc',chaleco:()=>'#f3ead6',tirantes:()=>'#d9d2e6',florista:()=>'#fff0dc',cartero:s=>s.main,punk:s=>s.main,jersey:s=>s.main,hawaiana:s=>s.main,flecos:s=>s.main,peto:()=>'#ffcf4a',bata:()=>'#f4f8ff'},SKIRT={panadera:1,pichi:1,florista:1,flecos:1,bata:1};

  // ═════════════ CABEZA ═════════════ origen en el centro de la cara
  const HEADS={
    redondo:r=>[[-r*1.02,-4],[-r*.86,-r*.74],[0,-r*1.08],[r*.86,-r*.76],[r*1.04,-4],[r*.92,r*.5],[r*.36,r*.96],[-r*.42,r*.92],[-r*.94,r*.46]],
    largo:r=>[[-r*.84,-8],[-r*.76,-r*.9],[0,-r*1.2],[r*.76,-r*.92],[r*.88,-8],[r*.82,r*.6],[r*.4,r*1.2],[-r*.18,r*1.16],[-r*.76,r*.56]],
    cuadrado:r=>[[-r*.94,-10],[-r*.88,-r*.92],[-r*.3,-r*1.06],[r*.4,-r*1.06],[r*.92,-r*.88],[r*.98,-6],[r*1.0,r*.66],[r*.66,r*1.06],[-r*.42,r*1.04],[-r*.92,r*.66]],
    pera:r=>[[-r*.84,-12],[-r*.7,-r*.86],[0,-r*1.06],[r*.74,-r*.86],[r*.92,-10],[r*1.16,r*.4],[r*.8,r*.96],[0,r*1.08],[-r*.84,r*.94],[-r*1.14,r*.4]],
    corazon:r=>[[-r*1.0,-8],[-r*.92,-r*.8],[-r*.2,-r*1.1],[r*.6,-r*1.0],[r*1.04,-r*.4],[r*.94,r*.3],[r*.34,r*1.08],[-r*.1,r*1.06],[-r*.82,r*.42]]
  };
  const lock=(g,p,col,o={})=>form(g,p,{...cel(col),d:7,h:3.4,w:5,...o,detail(q){o.detail?.(q);}}),strands=(q,list,col)=>{for(const p of list)ink(q,p,2.6,col);};
  const HAIR={ // back: detrás del cráneo; front: por delante
    mono:{back(g,r,c){lock(g,round(-r*.5,-r*1.32,r*.52,r*.48),c,{detail(q){strands(q,[[[-r*.9,-r*1.3],[-r*.5,-r*1.12],[-r*.1,-r*1.36]],[[-r*.8,-r*1.5],[-r*.5,-r*1.4],[-r*.2,-r*1.56]]],tone(c,-.5));}});},front(g,r,c){lock(g,[[-r*1.06,0],[-r*1.04,-r*.7],[-r*.4,-r*1.2],[r*.4,-r*1.16],[r*.94,-r*.66],[r*.9,-r*.36],[r*.3,-r*.74],[-r*.3,-r*.56],[-r*.72,-r*.2]],c,{detail(q){strands(q,[[[-r*.9,-r*.3],[-r*.5,-r*.8],[r*.1,-r*1.08]],[[-r*.5,-r*.5],[0,-r*.86],[r*.5,-r*.96]]],tone(c,-.5));}});}},
    patillas:{back(g,r,c){lock(g,[[-r*.8,-r*.3],[-r*1.16,-r*.1],[-r*1.2,r*.36],[-r*.9,r*.66],[-r*.62,r*.3]],c);},front(g,r,c){lock(g,[[-r*.92,-r*.4],[-r*.56,-r*.46],[-r*.42,r*.06],[-r*.5,r*.62],[-r*.86,r*.5],[-r*1.02,r*.1]],c,{detail(q){strands(q,[[[-r*.8,-r*.2],[-r*.66,r*.1],[-r*.7,r*.4]]],tone(c,-.4));}});}},
    rizos:{back(g,r,c){for(let i=0;i<13;i++){const a=-3.75+i*.36,R=r*(1.2+.1*sin(i*2.3));lock(g,round(cos(a)*R,-r*.1+sin(a)*R,r*.36,r*.34),i%2?c:tone0(c,-.1),{d:6,h:3,w:4.8});}},front(g,r,c){for(const [x,y,q] of [[-.86,-.5,.32],[-.52,-.84,.34],[-.08,-.98,.35],[.38,-.92,.33],[.76,-.66,.29]]){lock(g,round(x*r,y*r,q*r),c,{d:6,h:3,w:4.4});ink(g,[[x*r-6,y*r+1],[x*r,y*r-5],[x*r+6,y*r+1],[x*r,y*r+4]],2.2,tone(c,-.45));}}},
    trenzas:{back(g,r,c){for(const k of [-1,1]){for(let i=0;i<4;i++)lock(g,round(k*(r*1.08+i*5),r*.1+i*r*.36,r*.24-i*1,r*.24),i%2?tone0(c,-.12):c,{d:4,h:2.4,w:4.2});const x=k*(r*1.08+20),y=r*.1+r*1.36;form(g,[[x,y],[x-11,y-8],[x-12,y+6],[x,y+2],[x+12,y+6],[x+11,y-8]],{...cel('#ff6fae'),d:3,w:3.2});lock(g,[[x-6,y+6],[x+6,y+6],[x+k*4,y+20,1]],c,{d:3,w:3.6});}},front(g,r,c){lock(g,[[-r*1.06,r*.02],[-r*1.04,-r*.72],[-r*.4,-r*1.2],[r*.3,-r*1.2],[r*.96,-r*.72],[r*.98,-r*.2],[r*.62,-r*.46],[r*.3,-r*.8],[r*.16,-r*.42],[-r*.2,-r*.74],[-r*.42,-r*.34],[-r*.74,-r*.56]],c,{detail(q){strands(q,[[[-r*.9,-r*.4],[-r*.6,-r*.86],[-r*.1,-r*1.1]],[[r*.2,-r*1.1],[r*.6,-r*.84],[r*.84,-r*.5]]],tone(c,-.5));}});}},
    calva:{back(g,r,c,s){for(const [x,y,q] of [[-.98,.06,.3],[-1.02,.34,.27],[-.9,-.2,.24]])lock(g,round(x*r,y*r,q*r),c,{d:5,w:4.6});},front(g,r,c,s){if(s?.hat)return;for(let i=0;i<3;i++)ink(g,[[-r*.2+i*7,-r*1.02],[-r*.3+i*9,-r*1.3-i*2],[-r*.02+i*11,-r*1.42]],3.4,tone(c,-.4));}},
    'greñas':{back(g,r,c){lock(g,[[-r*.8,-r*.8],[-r*1.2,-r*.1],[-r*1.26,r*.9,1],[-r*.98,r*.62],[-r*.86,r*1.02,1],[-r*.6,r*.5]],c);},front(g,r,c){lock(g,[[-r*.98,r*.3,1],[-r*1.02,-r*.66],[-r*.3,-r*1.16],[r*.5,-r*1.12],[r*.98,-r*.62],[r*.92,-r*.06,1],[r*.72,-r*.5],[r*.5,-r*.2,1],[r*.22,-r*.66],[-r*.1,-r*.22,1],[-r*.36,-r*.6],[-r*.62,-r*.02,1],[-r*.76,-r*.3]],c,{detail(q){strands(q,[[[-r*.8,-r*.3],[-r*.6,-r*.84],[-r*.1,-r*1.06]],[[r*.3,-r*1.04],[r*.62,-r*.8],[r*.8,-r*.4]]],tone(c,.3));}});}},
    media:{back(g,r,c){lock(g,[[-r*.6,-r*1.0],[-r*1.2,-r*.4],[-r*1.24,r*.5],[-r*1.36,r*1.2],[-r*.8,r*1.34],[r*.3,r*1.1],[r*1.0,r*1.24],[r*1.24,r*.9],[r*1.12,-r*.3],[r*.7,-r*1.0]],c,{d:12,detail(q){strands(q,[[[-r*1.0,-r*.2],[-r*1.04,r*.5],[-r*1.1,r*1.1]],[[r*.94,r*.2],[r*1.0,r*.7],[r*.94,r*1.1]]],tone(c,-.5));}});},front(g,r,c){lock(g,[[-r*1.06,r*.5,1],[-r*1.1,-r*.6],[-r*.4,-r*1.22],[r*.4,-r*1.2],[r*1.04,-r*.6],[r*1.0,-r*.1,1],[r*.4,-r*.44],[-r*.2,-r*.86],[-r*.54,-r*.36],[-r*.8,r*.1]],c,{detail(q){strands(q,[[[-r*.9,0],[-r*.8,-r*.6],[-r*.3,-r*1.06]],[[0,-r*.98],[r*.5,-r*.8],[r*.86,-r*.36]]],tone(c,-.5));}});}},
    corto:{back(){},front(g,r,c){lock(g,[[-r*.9,r*.1,1],[-r*.96,-r*.6],[-r*.4,-r*1.14],[r*.4,-r*1.14],[r*.86,-r*.7],[r*.8,-r*.42,1],[r*.1,-r*.62],[-r*.5,-r*.44],[-r*.62,-r*.02,1]],c);}},
    cresta:{back(g,r,c){for(let i=0;i<6;i++){const a=-2.5+i*.36,x=cos(a)*r*.86,y=sin(a)*r*.92,l=r*(.74+.2*sin(i*1.7));lock(g,[[x-r*.2,y+8],[x-r*.12+cos(a)*l*.5,y+sin(a)*l*.55],[x+cos(a)*l*1.05,y+sin(a)*l*1.05,1],[x+r*.16+cos(a)*l*.4,y+sin(a)*l*.4],[x+r*.22,y+8]],i%2?c:'#ff4fae',{d:6,w:4.8});}},front(g,r,c){g.fillStyle='#0003';for(let i=0;i<16;i++)dot(g,-r*.84+hash(i)*r*.5,-r*.7+hash(i+9)*r*.6,1.5,'#0005');}},
    tupe:{back(){},front(g,r,c){lock(g,[[-r*.96,r*.12,1],[-r*1.0,-r*.62],[-r*.6,-r*1.16],[0,-r*1.62],[r*.8,-r*1.6],[r*1.16,-r*1.16],[r*.96,-r*.78],[r*.4,-r*.82],[-r*.2,-r*.66],[-r*.6,-r*.46],[-r*.64,-r*.02,1]],c,{d:11,h:5,detail(q){strands(q,[[[-r*.5,-r*.7],[0,-r*1.14],[r*.7,-r*1.2]],[[-r*.3,-r*1.0],[r*.2,-r*1.4],[r*.8,-r*1.44]]],tone(c,-.5));}});}},
    afro:{back(g,r,c){const p=[];for(let i=0;i<20;i++){const a=i/20*TAU,R=r*(1.5+(i%2)*.12);p.push([cos(a)*R,-r*.36+sin(a)*R*.98]);}lock(g,p,c,{d:17,h:6,detail(q){for(let i=0;i<26;i++){const x=(hash(i)-.5)*r*2.7,y=-r*.4+(hash(i+40)-.5)*r*2.6;ink(q,[[x-5,y],[x,y-4],[x+5,y]],2.4,tone(c,-.42));}}});},front(g,r,c){lock(g,[[-r*.98,-r*.1],[-r*.9,-r*.8],[0,-r*1.14],[r*.9,-r*.8],[r*.86,-r*.5],[r*.4,-r*.74],[-r*.1,-r*.64],[-r*.6,-r*.62]],c,{w:4});}}
  };
  const HATS={
    gorro(g,r){form(g,[[-r*.86,-r*.86],[-r*1.3,-r*1.5],[-r*.8,-r*2.0],[-r*.2,-r*1.92],[r*.3,-r*2.12],[r*.9,-r*1.86],[r*1.02,-r*1.36],[r*.74,-r*.9]],{fill:'#fffdf6',dark:'#cfc6dc',d:12,w:5.4,detail(q){strands(q,[[[-r*.5,-r*1.8],[-r*.42,-r*1.4],[-r*.5,-r*1.0]],[[r*.2,-r*1.96],[r*.16,-r*1.5],[r*.24,-r*1.0]]],'#a79cba');}});form(g,[[-r*.92,-r*.98],[0,-r*1.16],[r*.84,-r*1.02],[r*.86,-r*.7],[0,-r*.84],[-r*.94,-r*.66]],{fill:'#fffdf6',dark:'#cfc6dc',d:5,w:5});},
    copas(g,r){for(const [y,w,h,col,band,a] of [[-r*.86,.74,.86,'#3a2c5c','#e8384f',0],[-r*1.62,.6,.66,'#2f7f6c','#ffd23f',.05],[-r*2.22,.44,.5,'#b8425c','#7cc6ff',-.08]]){g.save();g.translate(0,y);g.rotate(a);form(g,[[-r*w*.92,0,1],[-r*w*1.0,-r*h*.5],[-r*w*.9,-r*h,1],[0,-r*h*1.06],[r*w*.9,-r*h,1],[r*w*1.0,-r*h*.5],[r*w*.92,0,1]],{...cel(col),d:9,h:3.4,w:5});g.fillStyle=band;form(g,[[-r*w*.96,-r*.2,1],[0,-r*.15],[r*w*.96,-r*.2,1],[r*w*.93,0,1],[-r*w*.93,0,1]],{...cel(band),d:3,w:3.4});form(g,[[-r*w*1.5,-2],[-r*w*.9,-6],[0,-3],[r*w*.9,-6],[r*w*1.5,-2],[r*w*1.0,7],[0,9],[-r*w*1.0,7]],{...cel(col),d:4,h:2.6,w:5});g.restore();}},
    bombin(g,r){form(g,[[-r*.76,-r*.76,1],[-r*.8,-r*1.2],[-r*.4,-r*1.62],[r*.3,-r*1.64],[r*.74,-r*1.24],[r*.72,-r*.76,1]],{...cel('#3c344e'),d:11,h:4,w:5.4});form(g,[[-r*.79,-r*1.04,1],[0,-r*.96],[r*.75,-r*1.04,1],[r*.73,-r*.78,1],[-r*.77,-r*.78,1]],{...cel('#a8324a'),d:4,w:3.6});form(g,[[-r*1.3,-r*.84],[-r*1.0,-r*.74],[0,-r*.8],[r*1.0,-r*.74],[r*1.34,-r*.88],[r*1.1,-r*.6],[0,-r*.62],[-r*1.06,-r*.58]],{...cel('#3c344e'),d:4,h:3,w:5.4});},
    visera(g,r){form(g,[[-r*.86,-r*.66],[0,-r*.86],[r*.86,-r*.7],[r*.88,-r*.46],[0,-r*.62],[-r*.88,-r*.42]],{...cel('#2f7f5c'),d:4,w:4.6});form(g,[[r*.1,-r*.72],[r*.9,-r*.62],[r*1.56,-r*.3],[r*1.3,-r*.2],[r*.7,-r*.4],[r*.1,-r*.5]],{fill:'#4fe08cc0',dark:'#2f9a5cc0',lit:'#c8ffd8',d:5,h:3,w:4.6});},
    flores(g,r){for(const [x,y,q,c1] of [[-.72,-.86,.34,'#ff6fae'],[-.2,-1.1,.38,'#fff3dc'],[.36,-1.04,.34,'#ffcf4a'],[.78,-.76,.28,'#ff8a5c']]){for(const a of [-2.2,-.8,.9])form(g,round(x*r+cos(a)*q*r*1.05,y*r+sin(a)*q*r*.9,q*r*.5,q*r*.22,a),{...cel('#4fa86a'),d:2,w:3});flower(g,x*r,y*r,q*r,c1);}},
    cartero(g,r){form(g,[[-r*.86,-r*.74],[-r*1.02,-r*1.24],[-r*.4,-r*1.5],[r*.5,-r*1.5],[r*1.1,-r*1.2],[r*.86,-r*.76]],{...cel('#c43b46'),d:10,h:4,w:5.4});form(g,[[-r*.88,-r*.98],[0,-r*1.04],[r*.88,-r*.98],[r*.88,-r*.66],[0,-r*.7],[-r*.88,-r*.64]],{...cel('#7a1f2c'),d:4,w:4.6});form(g,[[r*.14,-r*.78],[r*.9,-r*.8],[r*1.46,-r*.54],[r*1.2,-r*.44],[r*.6,-r*.52],[r*.1,-r*.56]],{...cel('#2a2038'),lit:'#7a6a98',d:4,h:3,w:5});form(g,[[r*.1,-r*1.36,1],[r*.5,-r*1.36,1],[r*.5,-r*1.06],[r*.3,-r*.92,1],[r*.1,-r*1.06]],{...cel('#ffd23f'),d:3,w:3.4});},
    gorra(g,r){form(g,[[-r*.92,-r*.56],[-r*.86,-r*1.16],[-r*.1,-r*1.42],[r*.7,-r*1.16],[r*.92,-r*.6]],{...cel('#3d7fe0'),d:10,h:4,w:5.4,detail(q){ink(q,[[-r*.1,-r*1.42],[r*.06,-r*1.0],[0,-r*.56]],3,'#1f4a92');}});form(g,[[r*.2,-r*.7],[r*.96,-r*.74],[r*1.6,-r*.5],[r*1.3,-r*.38],[r*.3,-r*.48]],{...cel('#e2474a'),d:4,h:3,w:5});button(g,-r*.1,-r*1.42);},
    cinta(g,r){form(g,[[-r*1.0,-r*.62],[0,-r*.86],[r*.98,-r*.64],[r*1.0,-r*.38],[0,-r*.58],[-r*1.02,-r*.34]],{...cel('#ffe14d'),d:4,w:4.6});form(g,[[-r*1.0,-r*.5],[-r*1.5,-r*.36],[-r*1.6,r*.06,1],[-r*1.24,-r*.12]],{...cel('#ffe14d'),d:4,w:4.4});}
  };
  function headParts(g,s,r,skin,layer){
    const S=cel(skin);
    if(layer==='back'){HAIR[s.hair]?.back(g,r,s.tint);return;}
    if(layer==='front'){HAIR[s.hair]?.front(g,r,s.tint,s);if(s.hat)HATS[s.hat](g,r);return;}
    // Orejas, cráneo, ojeras, manchas, costuras y nariz.
    form(g,[[-r*.86,-r*.14],[-r*1.2,-r*.24],[-r*1.3,r*.06],[-r*1.14,r*.18,1],[-r*1.2,r*.32],[-r*.86,r*.34]],{...S,d:4,h:2.4,w:5});ink(g,[[-r*.94,-r*.02],[-r*1.12,-r*.06],[-r*1.06,r*.14]],2.8,tone(skin,-.5));
    form(g,HEADS[s.head](r),{...S,d:13,h:4,w:5.8,detail(q){
      q.globalAlpha=.42;q.fillStyle=tone(skin,-.36);q.fill(round(r*.06,-r*.02,r*.42,r*.4));q.fill(round(r*.72,-r*.02,r*.32,r*.36));q.globalAlpha=.5;q.fill(round(-r*.66,-r*.56,r*.16,r*.12,.4));q.fill(round(-r*.5,-r*.7,r*.08,r*.07));q.fill(round(r*.78,r*.56,r*.12,r*.1));q.globalAlpha=1;
      if(s.cheeks){q.fillStyle='#ff7a9a70';q.fill(round(-r*.34,r*.42,r*.2,r*.13));q.fill(round(r*.86,r*.36,r*.14,r*.12));}if(s.freckles)for(const [x,y] of [[-.4,.36],[-.3,.46],[-.22,.35]])dot(q,x*r,y*r,1.7,tone(skin,-.45));}});
    const sew=(pts,n)=>{ink(g,pts,4,LINE,false);for(let i=0;i<n;i++){const u=(i+.5)/n,a=pts[0],b=pts[pts.length-1],x=lerp(a[0],b[0],u),y=lerp(a[1],b[1],u),d=atan2(b[1]-a[1],b[0]-a[0])+PI/2;ink(g,[[x-cos(d)*6,y-sin(d)*6],[x+cos(d)*6,y+sin(d)*6]],3.2,LINE,false);}};
    if(s.stitch==='ceja')sew([[-r*.74,-r*.34],[-r*.62,-r*.06],[-r*.7,r*.22]],3);else if(s.stitch==='pomulo')sew([[-r*.78,r*.16],[-r*.5,r*.3],[-r*.3,r*.26]],3);else if(s.stitch==='frente'&&s.hat!=='gorro')sew([[r*.3,-r*.94],[r*.44,-r*.72],[r*.38,-r*.5]],3);else sew([[-r*.5,r*.62],[-r*.24,r*.74],[r*.02,r*.72]],3);
  }
  function nose(g,s,r,skin){
    const S={...cel(skin),line:tone(skin,-.62)},x=r*.46,y=r*.2;
    if(s.nose==='bola')form(g,round(x,y,r*.22,r*.19),{...S,d:5,h:3,w:3.8});else if(s.nose==='largo')form(g,[[x-5,y-r*.34],[x+r*.16,y-r*.1],[x+r*.34,y+r*.16],[x+r*.16,y+r*.26],[x-r*.12,y+r*.16]],{...S,d:5,h:3,w:3.8});else if(s.nose==='chata'||s.nose==='aro'){form(g,[[x-r*.2,y+3],[x-r*.06,y-r*.16],[x+r*.12,y-r*.16],[x+r*.24,y+3],[x+r*.12,y+r*.14],[x-r*.1,y+r*.14]],{...S,d:4,h:2.4,w:3.8});dot(g,x-3,y+3,2,LINE);dot(g,x+r*.12,y+3,2,LINE);if(s.nose==='aro'){g.strokeStyle=LINE;g.lineWidth=5;g.beginPath();g.arc(x+2,y+r*.18,6,-.3,PI+.3);g.stroke();g.strokeStyle='#ffd23f';g.lineWidth=2.4;g.stroke();}}
    else if(s.nose==='hueco'){g.fillStyle=LINE;g.fill(curve([[x-6,y+6,1],[x-3,y-6],[x,y+2,1]]));g.fill(curve([[x+3,y+2,1],[x+6,y-6],[x+9,y+6,1]]));}else{form(g,round(x,y,r*.13,r*.1),{...S,d:3,h:2,w:3.4});}
  }
  function eyes(c,s,r,t,n,o,skin){
    const blink=hash(floor(t*.7)+n)>.86&&(t*.7)%1<.1,look=o.look??.35,happy=o.act==='cheer';
    for(const [x,q,k] of [[r*.06,r*.31,-1],[r*.74,r*.25,1]]){const y=-r*.12;
      if(happy){ink(c,[[x-q,y+4],[x-q*.4,y-q*.7],[x+q*.4,y-q*.7],[x+q,y+4]],4.8,seam(skin,.7));continue;}
      if(blink){ink(c,[[x-q,y],[x,y+5],[x+q,y]],4.6,seam(skin,.7));continue;}
      const p=round(x,y,q,q*1.12);c.save();c.fillStyle='#fffbdc';c.fill(p);c.clip(p);c.fillStyle='#d8cf9c';c.fill(round(x-q*.5,y+q*1.3,q*1.5,q*.8));const ix=x+look*q*.6,iy=y+q*.05,m=k<0?1:.84;c.fillStyle=['#c2452e','#2f8f6a','#7a4ad0','#c98a1a'][n%4];c.fill(round(ix,iy,q*.46*m,q*.52*m));c.fillStyle=LINE;c.fill(round(ix,iy,q*.27*m,q*.33*m));c.fillStyle='#fff';c.fill(round(ix+q*.16,iy-q*.2,q*.13,q*.15));
      // Párpado caído, uno más que el otro.
      c.fillStyle=tone(skin,-.12);const lid=y-q*(k<0?.52:.3)+(o.act==='talk'?-2:0);c.fill(curve([[x-q*1.3,y-q*1.6,1],[x+q*1.3,y-q*1.6,1],[x+q*1.3,lid+k*2,1],[x,lid-1],[x-q*1.3,lid-k*2,1]]));c.restore();c.strokeStyle=seam(skin,.45);c.lineWidth=2.4;c.stroke(p);ink(c,[[x-q*.98,lid-k*2],[x,lid-1],[x+q*.98,lid+k*2]],4,seam(skin,.7),false);ink(c,[[x-q*.6,y+q*1.3],[x,y+q*1.46],[x+q*.6,y+q*1.3]],2.6,tone(skin,-.5));}
    if(s.glasses==='redondas')for(const [x,q] of [[r*.06,r*.42],[r*.76,r*.35]]){c.fillStyle='#fff0f838';c.fill(round(x,-r*.1,q));c.strokeStyle='#7a4c12';c.lineWidth=6;c.stroke(round(x,-r*.1,q));c.strokeStyle='#ffd23f';c.lineWidth=3.4;c.stroke(round(x,-r*.1,q));}
    else if(s.glasses==='monoculo'){const q=r*.38;c.fillStyle='#bff2ff38';c.fill(round(r*.74,-r*.12,q));c.strokeStyle='#7a4c12';c.lineWidth=6;c.stroke(round(r*.74,-r*.12,q));c.strokeStyle='#ffd23f';c.lineWidth=3.4;c.stroke(round(r*.74,-r*.12,q));ink(c,[[r*1.1,0],[r*1.2,r*.6],[r*.9,r*1.2]],2.6,'#ffd23f',false);}
    else if(s.glasses==='estrella')for(const [x,q] of [[r*.06,r*.52],[r*.78,r*.44]]){const p=[];for(let i=0;i<10;i++){const a=-PI/2+i*PI/5;p.push([x+cos(a)*q*(i%2?.56:1),-r*.1+sin(a)*q*(i%2?.56:1),1]);}form(c,p,{fill:'#ff4fb0d8',lit:'#ffb8e0',h:3,w:4.4});}
    // Cejas con genio propio.
    for(const [x,k] of [[r*.04,1],[r*.76,-1]]){const y=-r*(s.glasses?.66:.56)+sin(t*1.3+k)*1.2;if(['gorro','cartero','visera','copas','bombin'].includes(s.hat))break;ink(c,[[x-r*.28,y+(n%3-1)*4*k],[x,y-5],[x+r*.26,y-(n%3-1)*4*k]],7,s.hair==='calva'||s.hair==='patillas'?tone(s.tint,-.25):tone(s.tint,-.35));}
  }
  function mouth(c,s,r,open){
    const skin=SKINS[s.skin];
    const x=r*.42,y=r*.58,j=open*r*.34;
    if(s.mouth==='bigotazo'||s.mouth==='bigote'){if(open>.15)form(c,[[x-r*.24,y+4],[x+r*.26,y+3],[x+r*.2,y+8+j],[x-r*.16,y+8+j]],{fill:'#4a1230',w:4});else ink(c,[[x-r*.2,y+10],[x+4,y+13],[x+r*.28,y+9]],4.4);const col=s.tint,w=s.mouth==='bigotazo'?1:.72;form(c,[[x,y-6],[x-r*.36*w,y-9],[x-r*.8*w,y+4],[x-r*.86*w,y-9,1],[x-r*1.0*w,y+6],[x-r*.6*w,y+15*w],[x-r*.12,y+7],[x+r*.12,y+7],[x+r*.5*w,y+14*w],[x+r*.86*w,y+3],[x+r*.72*w,y-9,1],[x+r*.6*w,y+2],[x+r*.32*w,y-9]],{...cel(col),d:5,h:3,w:4.4});return;}
    const W=r*.46,p=s.mouth==='caida'?[[x-W,y+7],[x-W*.4,y],[x+W*.4,y-1],[x+W,y+6],[x+W*.7,y+10+j],[x,y+8+j],[x-W*.7,y+11+j]]:[[x-W,y-5,1],[x-W*.3,y-1],[x+W*.4,y-3],[x+W,y-9,1],[x+W*.78,y+7+j],[x+W*.1,y+13+j],[x-W*.66,y+8+j]];
    const q=curve(p);c.save();c.fillStyle='#4a1230';c.fill(q);c.clip(q);if(j>4){c.fillStyle='#f0608a';c.fill(round(x+2,y+15+j,W*.6,8));}
    const tooth=(tx,ty,w,h,a=0)=>{c.save();c.translate(tx,ty);c.rotate(a);form(c,[[-w/2,-6,1],[w/2,-6,1],[w*.42,h*.7],[0,h],[-w*.42,h*.7]],{fill:'#fffbe2',dark:'#d6d0a4',d:2.4,w:2.4,line:'#5a2a3a'});c.restore();};
    if(s.mouth==='dientes'){for(let i=0;i<5;i++)tooth(x-W*.76+i*W*.38,y-3+abs(i-2)*-1,W*.36,9+(i%2)*3);}else if(s.mouth==='mella'){tooth(x-W*.3,y-2,W*.42,11);tooth(x+W*.44,y-4,W*.42,11);}else if(s.mouth==='risa'){tooth(x-W*.5,y-3,W*.34,8,.1);tooth(x-W*.1,y-1,W*.36,10);tooth(x+W*.62,y-5,W*.3,8,-.1);}else{tooth(x-W*.2,y+13+j,W*.3,-12);tooth(x+W*.4,y+11+j,W*.3,-11);}
    c.restore();c.strokeStyle=seam(skin,.55);c.lineWidth=2.8;c.lineJoin='round';c.stroke(q);
  }

  // ═════════════ MANOS, ZAPATOS Y OBJETOS ═════════════
  function hands(g,kind,skin){
    const S=cel(skin),f=(x,y,l,w,a,b=0)=>{g.save();g.translate(x,y);g.rotate(a);form(g,[[-w/2,-3],[-w/2+b*.4,l*.6],[b,l+w*.16],[w/2+b*.4,l*.6],[w/2,-3]],{...S,d:2.4,h:1.4,w:3.6});ink(g,[[-w*.2+b*.8,l-2],[w*.2+b*.8,l-2]],1.8,tone(skin,-.5),false);g.restore();},palm=()=>{const p=curve([[-8,-12],[8,-12],[11.5,-3],[10,5],[0,7],[-10,5],[-11.5,-3]]);if(K.joined){p.sides=curve([[8,-8],[11.5,-3],[10,5],[0,7],[-10,5],[-11.5,-3],[-8,-8]],false);p.long=curve([[-8,-40],[8,-40],[11.5,-3],[10,5],[0,7],[-10,5],[-11.5,-3]]);}form(g,p,{...S,d:4,h:2,w:4});};
    if(kind==='loose'){palm();f(-6.4,3,14,7.6,.1);f(.4,4,16,8,0);f(7,3,14,7.6,-.12);f(10,-5,14,7.6,-.4,-2);}
    else if(kind==='open'){palm();f(-7,2,17,7.4,.5);f(-1.6,4,19,7.6,.12);f(5,3,18,7.6,-.26);f(10,-4,14,7.2,-1.1);}
    else{palm();for(let i=0;i<3;i++)form(g,box(-11+i*7.4,1,7.8,11,3.4),{...S,d:2.6,h:1.4,w:3.2});f(-9,0,17,7.2,-1.35);}
  }
  const SHOES={charol:['#2f2840','#6a5f88'],bota:['#5c3a2a','#8a5c3e'],zueco:['#b0703a','#d99a5a'],merceditas:['#c43b46','#ff8a92'],deportiva:['#f4f1ff','#ffffff']};
  function shoe(c,kind,x,y,rot=0){c.save();c.translate(x,y);if(rot)c.rotate(rot);part(c,'v:s:'+kind,[-24,-34,64,42],g=>{const [a,b]=SHOES[kind]||SHOES.charol,S={fill:a,dark:tone(a,-.4),lit:b};
    if(kind==='bota'){form(g,[[-13,-2,1],[-13,-28,1],[11,-28,1],[12,-16],[26,-11],[31,-2,1]],{...S,d:5,h:2.6,w:4.8});ink(g,[[-12,-22],[0,-20],[11,-22]],2.6,'#3a2216');}
    else form(g,[[-13,-2,1],[-14,-14],[-4,-19],[8,-15],[25,-11],[32,-2,1]],{...S,d:5,h:2.6,w:4.8,detail(q){if(kind==='deportiva'){q.fillStyle='#ff4fae';q.fill(curve([[-2,-18,1],[8,-15,1],[2,-2,1],[-8,-2,1]]));}}});
    if(kind==='merceditas'){ink(g,[[-10,-15],[2,-12],[13,-15]],4.4,LINE,false);ink(g,[[-10,-15],[2,-12],[13,-15]],1.8,'#ff8a92',false);}form(g,[[-16,-4,1],[33,-4,1],[34,2,1],[-16,2,1]],{fill:kind==='deportiva'?'#cfc6e8':'#4a3850',lit:'#7d688c',h:2,w:3.4});if(kind==='charol'){g.fillStyle='#ffffffb0';g.fill(round(19,-9,5,2,.3));}});c.restore();}
  const PROPS={ // origen en la mano
    rodillo(g){for(const k of [-1,1])form(g,box(-5,k>0?36:-50,10,14,4),{...cel('#8a5530'),d:3,w:4});form(g,box(-10,-37,20,74,8),{...cel('#e0b07a'),d:7,h:3,w:4.8,detail(q){ink(q,[[-3,-30],[-4,0],[-2,30]],2,'#b07c48');}});},
    baston(g){ink(g,[[2,-6],[4,40],[4,92]],10,LINE,false);ink(g,[[2,-6],[4,40],[4,92]],5,'#5b3420',false);form(g,round(2,-12,9),{...cel('#ffd23f'),d:4,h:2.6,w:4});form(g,box(0,86,9,9,2),{...cel('#ffd23f'),d:3,w:3.4});},
    pua(g){form(g,[[-15,-26],[0,-31],[15,-26],[11,-8],[0,4],[-11,-8]],{...cel('#ff4fae'),d:5,h:3,w:4.4});g.fillStyle='#ffffffb0';g.fill(round(5,-22,5,2.4,-.2));},
    correa(g){ink(g,[[0,2],[10,30],[2,56],[18,74],[38,76]],8,LINE,false);ink(g,[[0,2],[10,30],[2,56],[18,74],[38,76]],4,'#3d7fe0',false);form(g,round(48,76,10,8),{fill:'#0000',w:0});g.strokeStyle=LINE;g.lineWidth=9;g.beginPath();g.ellipse(48,77,11,7,.1,0,TAU);g.stroke();g.strokeStyle='#e8384f';g.lineWidth=5;g.stroke();form(g,round(48,86,4.4),{...cel('#ffd23f'),d:2,w:3});},
    reloj(g){ink(g,[[0,0],[6,14],[2,26]],3.6,'#ffd23f',false);form(g,round(2,42,19),{...cel('#ffd23f'),d:6,h:3,w:4.8});form(g,round(2,42,13.5),{fill:'#fffdf2',dark:'#d6d0a4',d:3,w:3});for(let i=0;i<12;i++){const a=i/12*TAU;dot(g,2+cos(a)*10.4,42+sin(a)*10.4,i%3?.9:1.7,LINE);}ink(g,[[2,42],[2,33]],2.8,LINE,false);ink(g,[[2,42],[9,46]],2.4,'#e8384f',false);form(g,box(-2,18,8,7,2),{...cel('#ffd23f'),d:2,w:3});},
    pala(g){ink(g,[[0,-62],[0,30],[0,58]],11,LINE,false);ink(g,[[0,-62],[0,30],[0,58]],6,'#a8703c',false);form(g,[[-13,-76],[13,-76],[10,-62],[-10,-62]],{...cel('#a8703c'),d:3,w:4.4});form(g,[[-17,52,1],[17,52,1],[19,78],[0,102],[-19,78]],{fill:'#b7b3cc',dark:'#7a7396',lit:'#ece8fa',d:7,h:3,w:5,detail(q){ink(q,[[0,54],[0,84]],3,'#7a7396');q.fillStyle='#7a5532';q.fill(curve([[-20,86],[-6,80],[8,90],[20,82],[10,110],[-10,110]]));}});},
    regadera(g){form(g,[[24,26,1],[52,2,1],[58,8,1],[30,42,1]],{...cel('#7cc6ff'),d:4,w:4.4});form(g,[[48,-6],[62,2],[66,12],[56,14],[46,4]],{...cel('#7cc6ff'),d:4,w:4.4});form(g,[[-22,14,1],[24,14,1],[28,52,1],[-26,52,1]],{...cel('#7cc6ff'),d:9,h:3.4,w:5,detail(q){flower(q,1,34,11,'#fff');}});ink(g,[[-20,16],[-10,-4],[12,-4],[22,16]],11,LINE,false);ink(g,[[-20,16],[-10,-4],[12,-4],[22,16]],5.4,'#4f97d0',false);},
    carta(g){g.save();g.rotate(-.18);form(g,box(-16,-30,46,31,3),{fill:'#fffdf6',dark:'#cfc6dc',d:6,w:4.4});ink(g,[[-15,-29],[7,-11],[29,-29]],3.2,'#8a80a0',false);form(g,round(7,-12,6.5),{...cel('#e8384f'),d:3,w:3.2});g.restore();}
  };
  const LEGS={medias:s=>[SKINS[s.skin],null],raya:()=>['#5a5470','#8a84a4'],vaquero:()=>['#3f62a8',null],rayas:()=>['#fff3dc','#e2474a'],pantalon:()=>['#5f4a3c',null],remiendo:()=>['#4a4258',null],uniforme:()=>['#8f2a38','#ffd23f'],roto:()=>['#3a3450',null]};
  /** Vecino, de una sola pieza. o: {x,y,s,seed,t,time,rate,beat,act:'idle|walk|dance|talk|cheer|carry',flip,look} */
  function zombie(c,o){
    const n=o.seed||0,s=sheet(n),skin=SKINS[s.skin],t=(o.t||0)+hash(n)*9,act=o.act||'idle',W=31*s.fat,H=74*s.tall,r=39,res=o.res||2,style=n%3;
    // El baile se repite cada dos golpes: un lado y el otro. El cuerpo baja en el golpe, la cadera va a un lado y la cabeza llega tarde.
    const dance=act==='dance'||act==='cheer',ph=dance?(o.time??t)*PI*(o.rate||2.1)+(n%2?PI:0):0,on=sin(ph),down=cos(ph)**2,step=act==='walk'?t*.8:0;
    const shift=dance?on*(act==='cheer'?4:9):act==='walk'?0:sin(t*.9)*2.6,dip=dance?down*11:act==='walk'?6-abs(sin((step+.02)*TAU))*8:0,hop=act==='cheer'?abs(on)**1.2*17:0,breath=dance||act==='walk'?0:sin(t*2.1)*.013;
    const lean=dance?sin(ph-.35)*9:act==='walk'?7+sin(step*TAU*2)*1.6:shift*.7+sin(t*.9-.5)*1.4,roll=dance?cos(ph-.2)*on*.12+sin(ph-.55)*.1:act==='walk'?.05+sin((step*2-.1)*TAU)*.025:sin(t*.9-.8)*.03;
    const hipX=shift,hipY=-78*s.tall+dip-hop,topY=hipY-H*(1+breath),at=(x,y)=>[hipX+lean*(1-y/H*.86)+x,topY+y*(1+breath)],skirt=SKIRT[s.outfit],sleeve=SLEEVE[s.outfit](s),[cloth,trim]=(LEGS[s.legs]||LEGS.pantalon)(s),thin=s.legs==='medias'||s.legs==='rayas';
    c.save();c.translate(o.x,o.y);c.scale((o.flip?-1:1)*(o.s||1),o.s||1);
    const up=act==='cheer'||act==='carry'||dance&&style===1,side=(dance&&style===0?W+66:up?92:act==='talk'?W+58:W+44)+abs(hipX+lean),crown=(s.hat==='copas'?122:s.hat==='gorro'?86:s.hat?72:s.hair==='tupe'||s.hair==='afro'?78:70)+44;
    figure(c,[-max(side,s.prop?W+62:0,92),min(topY-crown-r*.7,up?topY-104:0),max(side,s.prop?W+62:0,92)+max(side,92),24-min(topY-crown-r*.7,up?topY-104:0)],g=>{
      const leg=k=>{
        let f=[k*(W*.52+1),0],toe=0;if(act==='walk'){const q=stride(step+(k>0?0:.5),25,13);f=[q[0]+k*3,-q[1]-max(0,sin(q[2]))*24];toe=q[2]*.8;}else if(act==='cheer')f=[k*(W*.52+1)*(1-hop*.012),-hop*.96],toe=hop*.018;else if(dance){const up=max(0,k*on)**2;f=[k*(W*.56+2)+up*k*5,-up*(style===1?5:11)];toe=up*(style===2?-.3:.22);}
        const h=[hipX+k*W*.46,hipY-4],a=[f[0]-1+sin(toe)*13,f[1]-13*cos(toe)],m=knee(h,a,78*s.tall-15,1),p=tube(h,m,a,thin?17:26*s.fat**.4,thin?15:22,thin?14:23,0);
        shoe(g,s.shoe,f[0],f[1],toe);form(g,p,{...cel(cloth),fill:k>0?tone(cloth,-.14):cloth,d:6,h:2.6,w:4.8,detail(q){if(s.legs==='rayas')for(let i=0;i<8;i++){q.fillStyle=trim;q.fillRect(-120,-76+i*13,240,6.4);}else if(s.legs==='raya'||s.legs==='uniforme')ink(q,[[h[0]+5,h[1]],[m[0]+5,m[1]],[a[0]+5,a[1]]],s.legs==='uniforme'?4:2.4,trim,false);}});
        if(!thin){ink(g,[[m[0]-7,m[1]+3],[m[0],m[1]+6],[m[0]+7,m[1]+3]],2.4,seam(cloth));if(s.legs==='vaquero')form(g,box(a[0]-13,a[1]-4,26,8,3),{...cel(tone0(cloth,.35)),d:2,w:3.8});if((s.legs==='remiendo'||s.legs==='roto')&&k<0){if(s.legs==='remiendo')patch(g,m[0],m[1]-2,'#c98a4a',.1);else{const w=curve([[m[0]-8,m[1]-2,1],[m[0],m[1]-6],[m[0]+8,m[1]-1,1],[m[0],m[1]+5]]);form(g,w,{fill:skin,w:3});}}}};
      const arm=k=>{const sh=at(k*W*.8,17);let q,kind='loose',bend=k*-13;const mid=hipX+lean;
        if(act==='cheer'||dance&&style===1){q=[mid+k*(46+sin(ph*1+k*.6)*13),topY-58-cos(ph*2)*9-k*on*8];kind='open';bend=k*-22;}
        else if(dance&&style===2){const u=k*sin(ph-.2);q=[mid+k*(W+10)+u*6,topY+34-u*30];kind='fist';bend=k*(16+u*10);}
        else if(dance){q=[mid+k*(W+30)+on*10,topY+30+sin(ph-.4+k*.8)*22];kind='open';bend=k*(8+sin(ph+k)*16);}
        else if(act==='carry'){q=[mid+k*36,topY-56];kind='open';bend=k*-22;}
        else if(act==='talk'&&(k>0||!s.prop)){q=[mid+k*(W+22)+sin(t*2.7+k)*6,topY+24+sin(t*3.6+k*1.3)*11];kind='open';bend=k*-20;}
        else if(act==='walk'){const u=cos((step-.06)*TAU)*-k;q=[mid+k*W*.72+u*22,hipY-8-abs(u)*5];bend=k>0?12:12;}
        else q=[mid+k*(W+9)+sin(t*.9-.9)*2,hipY-2+sin(t*2.1-.6)*2];
        const hold=k<0&&s.prop&&!dance&&act!=='carry';if(hold){kind='fist';if(act!=='walk')q=[mid-W-13,hipY-12+sin(t*2.1-.6)*2];}
        const m=joint(sh,q,bend),a=atan2(q[1]-m[1],q[0]-m[0]),wr=[q[0]-cos(a)*7,q[1]-sin(a)*7],short=SHORT[s.outfit],e=short?[lerp(sh[0],m[0],.86),lerp(sh[1],m[1],.86)]:[lerp(m[0],q[0],.66),lerp(m[1],q[1],.66)];
        form(g,tube(sh,m,wr,19,17,16,1),{...cel(skin),d:4.6,h:2,w:4.8});form(g,short?tube(sh,[lerp(sh[0],e[0],.5),lerp(sh[1],e[1],.5)],e,27,27,27,1):tube(sh,m,e,27,23,22,1),{...cel(sleeve),fill:k>0?tone(sleeve,-.1):sleeve,d:6,h:2.6,w:4.8});
        const b=atan2(e[1]-(short?sh[1]:m[1]),e[0]-(short?sh[0]:m[0]));g.save();g.translate(e[0],e[1]);g.rotate(b-PI/2);form(g,[[-13,-3],[0,-1],[13,-3],[14,5],[0,8],[-14,5]],{...cel(tone0(sleeve,s.outfit==='pichi'||s.outfit==='bata'?-.1:.25)),d:3,h:1.6,w:4});g.restore();if(!short)ink(g,[[m[0]-6,m[1]-2],[m[0]+1,m[1]+2],[m[0]+6,m[1]-1]],2.4,seam(sleeve));
        if(hold){g.save();g.translate(q[0],q[1]);g.rotate(s.prop==='reloj'||s.prop==='correa'||s.prop==='regadera'?sin(t*1.7)*.05:act==='walk'?.08*sin(step*TAU):0);part(g,'v:p:'+s.prop,[-70,-84,150,200],PROPS[s.prop]);g.restore();}
        g.save();g.translate(q[0],q[1]);g.rotate(hold?0:a-PI/2);g.scale(k<0?-1:1,1);part(g,'v:h:'+kind+s.skin,[-26,-24,54,52],z=>hands(z,kind,skin));g.restore();};
      arm(1);leg(1);leg(-1);
      g.save();g.transform(1,0,-lean*.86/H,1+breath,hipX+lean,topY);form(g,[[-11,-20,1],[13,-20,1],[14,8,1],[-12,8,1]],{fill:tone(skin,-.2),dark:tone(skin,-.45),d:5,w:4.8});part(g,'v:t:'+s.key+res,[-W*1.9-6,-20,W*3.8+12,H+76],z=>OUTFITS[s.outfit](z,W,H,s),res);g.restore();
      arm(-1);
      const open=act==='talk'?(.5+.5*sin(t*13))*(.55+.45*sin(t*5.3)):dance?.25+down*.5:.08,area=[-82,-132,172,206];g.save();g.translate(hipX+lean*1.3+2,topY-34+(dance?sin(ph*2-.9)*2.4:sin(t*2.1-.9)*1));g.rotate(roll);
      part(g,'v:b:'+s.key+res,area,z=>headParts(z,s,r,skin,'back'),res);part(g,'v:f:'+s.key+res,area,z=>headParts(z,s,r,skin,'face'),res);mouth(g,s,r,open);part(g,'v:n:'+s.key+res,area,z=>nose(z,s,r,skin),res);
      const over=()=>part(g,'v:u:'+s.key+res,area,z=>headParts(z,s,r,skin,'front'),res);if(s.glasses||s.hair==='greñas'||s.hair==='media'){over();eyes(g,s,r,t,n,o,skin);}else{eyes(g,s,r,t,n,o,skin);over();}
      g.restore();
    },{line:4.2,depth:8,shade:.24,rim:'#ffe6c8',rimA:.26});
    c.restore();
  }
  /** Croqueta, el perro de Pepa: orejas de trapo, un ojo saltón, costillas al aire y un hueso por medalla. o: {x,y,s,dir,phase,t,moving,happy} */
  const FUR='#7fc0b0',EAR='#4d7f78';
  function dog(c,o){
    const t=o.t||0,run=o.moving?1:0,ph=o.phase||0,up=run*abs(sin(ph*TAU))*8,br=(1-run)*sin(t*2.4)*1.2,wag=sin(t*(run||o.happy?17:7))*(o.happy?.5:.25),S=cel(FUR);
    c.save();c.translate(o.x,o.y);c.scale((o.dir||1)*(o.s||1),o.s||1);
    figure(c,[-104,-142,212,154],g=>{
      const leg=(x,off,far,back)=>{const h=[x,-44-up+br],q=run?stride(ph+off,22,15):[0,0,0],f=[x+(back?-4:3)+q[0],-q[1]-6],m=knee(h,f,41,back?1:-1);form(g,[[f[0]-7,f[1]-3],[f[0]+4,f[1]-6],[f[0]+13,f[1]],[f[0]+13,f[1]+6],[f[0]-7,f[1]+6]],{...cel(far?EAR:FUR),d:3,w:4});form(g,tube(h,m,[f[0],f[1]+1],far?17:21,13,10,0),{...cel(far?EAR:FUR),d:5,h:2,w:4.4});ink(g,[[f[0]+5,f[1]+1],[f[0]+5,f[1]+5]],2,seam(FUR),false);ink(g,[[f[0]+9,f[1]+1],[f[0]+9,f[1]+5]],2,seam(FUR),false);};
      leg(-30,.5,true,true);leg(30,.05,true,false);
      form(g,tube([-46,-58-up],[-64+wag*8,-78-up],[-66+wag*34,-102-up],13,10,6,1),{...S,d:4,h:2,w:4.4});
      form(g,[[-54,-58-up],[-42,-72-up],[-6,-72-up+br],[26,-76-up+br],[44,-62-up],[42,-40-up],[24,-28-up],[-10,-34-up],[-38,-30-up],[-54,-42-up]],{...S,d:10,h:3.4,w:5,detail(q){q.fillStyle=tone(FUR,-.3);q.fill(round(-22,-66-up,17,9,.1));q.fill(round(20,-70-up,8,5));for(let i=0;i<3;i++){form(q,tube([-10+i*12,-60-up],[-14+i*12,-48-up],[-9+i*12,-38-up],6,6,4,1),{fill:'#f3ffe0',dark:'#b9d3b4',d:2,w:3});}ink(q,[[-44,-56-up],[-36,-46-up],[-40,-38-up]],3,seam(FUR));}});
      leg(-34,0,false,true);leg(28,.55,false,false);
      g.save();g.translate(42,-78-up*1.1+sin(t*2.4-.6)*1.2);g.rotate(run?sin(ph*TAU*2-.6)*.06:sin(t*1.1)*.05);
      form(g,[[-20,2],[-30,-8],[-34,16],[-22,28],[-10,14]],{...cel('#e8384f'),d:4,w:4});form(g,round(-14,31,7.5),{...cel('#ffd23f'),d:3,h:2,w:3.4});
      form(g,[[-26,-14],[-14,-34],[8,-36],[24,-24],[44,-16],[52,-4],[46,8],[22,14],[-6,16],[-24,6]],{...S,d:9,h:3.4,w:5,detail(q){q.fillStyle=tone(FUR,-.3);q.globalAlpha=.6;q.fill(round(10,-16,15,15));q.globalAlpha=1;ink(q,[[-6,-32],[-2,-22],[-8,-14]],3,seam(FUR));for(let i=0;i<2;i++)ink(q,[[-10,-27+i*8],[2,-26+i*8]],2.6,seam(FUR));}});
      const pant=run||o.happy;form(g,[[12,7],[28,9],[46,3],[42,pant?17:9],[26,pant?22:12],[14,pant?16:10]],{fill:'#4a1230',w:3,detail(q){if(pant)q.fill(new root.Path2D());for(let i=0;i<4;i++)form(q,[[18+i*7,3,1],[24+i*7,2,1],[21+i*7,12,1]],{fill:'#fffbe2',w:1.6});}});if(pant)form(g,[[22,12],[34,10],[36,24+sin(t*12)*2],[29,30+sin(t*12)*2],[22,22]],{...cel('#ff7da6'),d:3,w:3});
      const p=round(9,-15,11,12.5);g.fillStyle='#fffbdc';g.fill(p);g.fillStyle='#c98a1a';g.fill(round(12.5,-13,5.4,6.2));g.fillStyle=LINE;g.fill(round(13,-13,3.2,4));g.fillStyle='#fff';g.fill(round(14.6,-15.6,1.6,1.9));g.strokeStyle=seam(FUR,.5);g.lineWidth=2.2;g.stroke(p);ink(g,[[-2,-20],[8,-27],[20,-20]],3.4,seam(FUR,.7),false);
      form(g,round(50,-9,8,6.5),{...cel('#3a2a48'),lit:'#8a78a4',d:3,h:2,w:3});
      form(g,[[-18,-32],[-6,-34],[-10,-8+wag*5],[-20,10+wag*8+run*up*.4],[-34,4+wag*8],[-30,-16]],{...cel(EAR),d:6,h:2.4,w:4.6});g.restore();
    },{line:4,depth:7,shade:.24,rim:'#ffe6c8',rimA:.26});c.restore();
  }
  const api={CAST,SKINS,BY_SEED,OUTFITS,HATS,HAIR,PROPS,sheet,zombie,dog,flower,cel,tone,tone0,patch,button};
  if(node)module.exports=api;else root.VeladaVecinos=api;
})(typeof window!=='undefined'?window:globalThis);
