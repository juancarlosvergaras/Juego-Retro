(function(root){
  'use strict';
  // DJ Mortaja: un gigante zombi con cresta de fuego frío, gafas de una lente rosa y otra verde, abrigo de pelo
  // atigrado, camiseta de costillas y un vinilo colgado. (0,0) es el centro de su mesa a ras del escenario; asoma unos 520.
  const node=typeof module!=='undefined'&&module.exports,K=node?require('./velada-trazo.js'):root.VeladaTrazo;
  const {LINE,TAU,clamp,lerp,hash,curve,round,box,form,ink,joint,tube,part,glow,letters,figure,layer,seam}=K,{sin,cos,abs,max,min,PI,atan2,hypot,floor}=Math;
  const D={skin:'#86d29a',skinDark:'#4f9a76',skinLit:'#c4f2bc',skinLine:'#2c6650',fur:'#ff4fae',furDark:'#c4237f',furLit:'#ff9bd4',furLine:'#7d1255',stripe:'#ffe04a',stripeDark:'#dca01e',shirt:'#2b2440',shirtLit:'#4d4270',bone:'#f3ffe0',hair:'#8d45ff',hairDark:'#5a1fc0',hairTip:'#49f6d6',gold:'#ffd23f',goldDark:'#c98a1a',nail:'#ff5fc0'};
  const REST={lean:0,drop:0,tilt:0,headX:0,headY:0,stretch:1,a:[-196,-150],ba:52,b:[196,-150],bb:-52,mouth:'grin',brow:0,look:[.4,0],handA:'flat',handB:'flat',hop:0,sweat:0};
  const P=o=>({...REST,...o});
  const DJS={
    idle:P({}),
    left:P({lean:-.17,tilt:-.14,headX:-16,a:[-318,-306],ba:44,b:[150,-160],handA:'point',mouth:'A',look:[-.8,0],brow:.3}),
    down:P({drop:42,tilt:.14,headY:14,a:[-150,-128],b:[150,-128],ba:76,bb:-76,mouth:'O',look:[.1,.8],brow:.5}),
    up:P({stretch:1.06,headY:-14,tilt:-.08,a:[-218,-548],ba:-66,b:[222,-560],bb:66,handA:'horns',handB:'horns',mouth:'A',look:[.1,-.8]}),
    right:P({lean:.16,tilt:.14,headX:18,b:[334,-322],bb:-44,a:[-150,-160],handB:'point',mouth:'E',look:[.95,0],brow:.35}),
    stare:P({lean:.1,headX:14,headY:18,tilt:.05,a:[-130,-150],b:[178,-150],mouth:'flat',look:[.7,.7],brow:-.3}),
    talk:P({lean:.05,b:[262,-300],bb:-54,handB:'open',mouth:'A',look:[.7,.4]}),
    laugh:P({stretch:1.04,tilt:-.16,headY:-8,a:[-104,-250],ba:86,b:[226,-190],handA:'open',mouth:'laugh',look:[0,-.4]}),
    angry:P({drop:16,a:[-240,-196],b:[240,-196],ba:86,bb:-86,handA:'fist',handB:'fist',mouth:'teeth',brow:.9,look:[.7,.2]}),
    beaten:P({drop:58,lean:-.12,tilt:-.24,headY:20,a:[-214,-134],b:[140,-128],mouth:'wobble',brow:-.8,look:[0,.6],sweat:1}),
    bow:P({drop:46,headY:40,tilt:.2,a:[-70,-240],ba:76,b:[308,-240],handB:'open',mouth:'grin',look:[.4,.9]})
  };
  const SKIN={fill:D.skin,dark:D.skinDark,lit:D.skinLit};
  // ── Manos: grandes, huesudas, con uñas pintadas y anillo ──
  function finger(g,x,y,l,w,a,bend=0){g.save();g.translate(x,y);g.rotate(a);form(g,[[-w*.46,-6],[-w*.5+bend*.25,l*.36],[-w*.42+bend*.5,l*.55],[-w*.44+bend,l*.84],[bend*1.1,l+w*.2],[w*.42+bend,l*.84],[w*.44+bend*.5,l*.55],[w*.5+bend*.25,l*.36],[w*.46,-6]],{...SKIN,d:5,h:2.6,w:5.4});ink(g,[[-w*.26+bend*.4,l*.47],[w*.2+bend*.4,l*.47]],2.6,D.skinLine);form(g,[[-w*.24+bend,l*.76],[w*.24+bend,l*.76],[w*.2+bend*1.1,l+1],[bend*1.1,l+w*.1],[-w*.2+bend*1.1,l+1]],{fill:D.nail,dark:'#b82a86',lit:'#ffb8e6',d:2.4,h:2,w:2.8});g.restore();}
  function palm(g,rot=0){g.save();g.rotate(rot);const p=curve([[-22,-32],[22,-32],[36,-10],[35,14],[20,30],[-20,30],[-35,14],[-36,-10]]);if(K.joined){p.sides=new root.Path2D();p.sides.addPath(curve([[24,-26],[36,-10],[35,14],[20,30],[-20,30],[-35,14],[-36,-10],[-24,-26]],false));p.long=curve([[-24,-70],[24,-70],[36,-10],[35,14],[20,30],[-20,30],[-35,14],[-36,-10]]);}form(g,p,{...SKIN,d:11,h:4,w:6.4,detail(q){ink(q,[[-20,10],[-15,20]],3.4,D.skinLine);ink(q,[[0,12],[2,23]],3.4,D.skinLine);ink(q,[[19,9],[16,20]],3.4,D.skinLine);q.fillStyle=D.skinDark;q.fill(round(-17,-10,5,4));q.fill(round(-9,-16,2.6,2.2));}});g.restore();}
  const ring=(g,x,y)=>{form(g,[[x-12,y-5],[x+12,y-5],[x+13,y+5],[x-13,y+5]],{fill:D.gold,dark:D.goldDark,lit:'#fff2ae',d:3,h:2,w:3.8});form(g,round(x,y-1,7.4,8.4),{fill:'#49f6d6',dark:'#159a8c',lit:'#d8fff6',d:4,h:2.4,w:3.6});};
  const HANDS={
    flat(g){for(const [x,y,l,a] of [[-25,14,42,.34],[-9,20,50,.12],[9,20,50,-.1],[25,14,42,-.32]])finger(g,x,y,l,19,a);palm(g);finger(g,34,-12,34,19,-.95,-4);ring(g,9,33);},
    open(g){for(const [x,y,l,a] of [[-27,10,48,.62],[-10,20,56,.2],[10,20,55,-.18],[27,11,46,-.58]])finger(g,x,y,l,19,a);palm(g);finger(g,34,-14,42,20,-1.25,0);ring(g,-14,40);},
    point(g){finger(g,-10,12,74,21,.04);palm(g);for(let i=0;i<3;i++)form(g,box(2+i*13-(i?1:0),12-i*3,14.5,27,7),{...SKIN,d:5,h:2.4,w:5});finger(g,30,-14,32,19,.35,-14);form(g,box(-1,8,17,10,4),{fill:D.gold,dark:D.goldDark,lit:'#fff2ae',d:3,h:2,w:3.8});},
    horns(g){finger(g,-24,12,62,20,.2);finger(g,25,10,56,19,-.26);palm(g);for(let i=0;i<2;i++)form(g,box(-15+i*15.5,8,16,30,7),{...SKIN,d:5,h:2.4,w:5});finger(g,35,-6,38,20,.95,0);ring(g,-8,16);},
    fist(g){palm(g);for(let i=0;i<4;i++)form(g,box(-34+i*17,8-(i===3?4:0)+(i===0?-2:0),18,32,8),{...SKIN,d:6,h:2.6,w:5.4});finger(g,-30,4,46,20,-1.35,0);form(g,box(-17,10,18,10,4),{fill:D.gold,dark:D.goldDark,lit:'#fff2ae',d:3,h:2,w:3.8});}
  };
  // ── Pelo de peluche: contorno a mechones ──
  function tufts(edge,step=17,out=11,seed=0){
    let area=0;for(let i=0;i<edge.length;i++){const a=edge[i],b=edge[(i+1)%edge.length];area+=a[0]*b[1]-b[0]*a[1];}const turn=area>0?1:-1,k0=abs(out),p=new root.Path2D();p.moveTo(edge[0][0],edge[0][1]);
    // Cada mechón sale redondo, acaba en punta caída y el siguiente nace debajo.
    for(let i=0;i<edge.length;i++){const a=edge[i],b=edge[(i+1)%edge.length],l=hypot(b[0]-a[0],b[1]-a[1])||1,n=max(1,Math.round(l/step)),dx=(b[0]-a[0])/l,dy=(b[1]-a[1])/l,nx=dy*turn,ny=-dx*turn;
      for(let j=0;j<n;j++){const w=l/n,s=j*w,k=k0*(.8+.45*hash(seed+i*7+j)),at=(u,v)=>[a[0]+dx*(s+w*u)+nx*v,a[1]+dy*(s+w*u)+ny*v];p.quadraticCurveTo(...at(.3,k*1.15),...at(1.12,k));p.quadraticCurveTo(...at(.92,k*.45),...at(1,0));}}
    p.closePath();return p;
  }
  const tiger=(q,x,y,l,w,a)=>{q.save();q.translate(x,y);q.rotate(a);const s=curve([[0,-w*.3,1],[l*.4,-w*.62],[l,0,1],[l*.42,w*.5],[0,w*.42,1]]);q.fillStyle=D.stripe;q.fill(s);q.save();q.clip(s);q.fillStyle=D.stripeDark;q.translate(-1,w*.42);q.fill(s);q.restore();q.strokeStyle=D.furLine;q.lineWidth=2.6;q.stroke(s);q.restore();};
  const wisps=(q,list)=>{for(const [x,y,a,l] of list){q.save();q.translate(x,y);q.rotate(a);ink(q,[[0,0],[l*.5,3],[l,-2]],3.2,D.furDark);q.restore();}};
  /** Cuerpo: camiseta de costillas y las dos hojas del abrigo. Origen en el cuello. */
  function body(c){part(c,'dj:body',[-210,-34,420,330],g=>{
    form(g,[[-70,-6],[0,-14],[70,-6],[96,60],[104,190],[104,290,1],[-104,290,1],[-104,190],[-96,60]],{fill:D.shirt,dark:'#191428',lit:D.shirtLit,d:16,h:5,w:7,detail(q){
      // Costillar estampado, con sus huesos de dibujo.
      form(q,[[-6,64],[6,64],[7,250],[-7,250]],{fill:D.bone,dark:'#a9c7a4',d:5,w:3.4});
      for(let i=0;i<5;i++)for(const k of [-1,1]){const y=80+i*30,l=62-i*5;form(q,tube([k*6,y],[k*l*.8,y-13],[k*l,y+17],12,11,8,1),{fill:D.bone,dark:'#a9c7a4',d:4,w:3.4});}}});
    form(g,[[-52,-14],[0,-6],[52,-14],[42,26],[0,44],[-42,26]],{fill:D.skin,dark:D.skinDark,d:14,w:6});ink(g,[[-22,16],[-6,24],[2,22]],3.6,D.skinLine);ink(g,[[26,12],[14,20],[8,18]],3.6,D.skinLine);
    for(const k of [-1,1]){
      form(g,tufts(k<0?[[-52,-12],[-26,70],[-34,170],[-52,292],[-176,292],[-190,200],[-168,96],[-140,30],[-96,-4]]:[[52,-12],[96,-4],[140,30],[168,96],[190,200],[176,292],[52,292],[34,170],[26,70]],26,13,k+3),{fill:D.fur,dark:D.furDark,lit:D.furLit,d:20,h:6,w:7,line:LINE,detail(q){
        for(const [x,y,l,w,a] of [[-168,86,66,15,.25],[-178,134,74,17,.12],[-184,184,70,17,-.04],[-182,236,76,17,-.12]])tiger(q,k*x,y,l*1,w,k<0?a:PI-a);
        for(const [x,y,l,w,a] of [[-34,108,34,12,PI-.3],[-36,156,38,13,PI-.1],[-44,206,42,13,PI+.1],[-50,254,40,13,PI+.15]])tiger(q,k*x,y,l,w,k<0?a:PI-a);
        wisps(q,[[k*-120,70,1.2,20],[k*-96,120,1.4,18],[k*-110,176,1.5,20],[k*-88,226,1.3,18],[k*-128,250,1.6,18]]);}});
    }
  },1.8);}
  /** Las solapas van por encima de los hombros: la manga nace de debajo del abrigo. */
  function lapels(c){part(c,'dj:lapels',[-150,-60,300,220],g=>{for(const k of [-1,1]){
      // Solapa enorme, de otro largo de pelo.
      form(g,tufts(k<0?[[-30,-22],[-14,40],[-30,120],[-86,96],[-122,44],[-96,-14]]:[[30,-22],[96,-14],[122,44],[86,96],[30,120],[14,40]],21,14,k+9),{fill:D.furLit,dark:D.fur,lit:'#ffd0ec',d:15,h:5,w:6.6,detail(q){wisps(q,[[k*-70,20,1.2,18],[k*-92,46,1.0,16],[k*-54,60,1.3,18],[k*-44,14,1.4,15]]);}});
    }},1.8);}
  function necklace(c,t){
    const s=sin(t*2.6)*5;for(const [w,col] of [[15,LINE],[9,D.gold]])ink(c,[[-58,10],[-34+s*.4,66],[s,92],[34+s*.4,66],[58,10]],w,col,false);c.fillStyle=D.goldDark;for(let i=0;i<11;i++){const u=i/10,x=lerp(-56,56,u)+s*sin(u*PI),y=12+sin(u*PI)*80;c.beginPath();c.arc(x,y,1.9,0,TAU);c.fill();}
    c.save();c.translate(s,118);c.rotate(t*1.9);part(c,'dj:disc',[-46,-46,92,92],g=>vinyl(g,40,'#ff4fae'));c.restore();form(c,round(s,80,7,7),{fill:D.gold,dark:D.goldDark,d:3,w:4});
  }
  function vinyl(g,r,tint){form(g,round(0,0,r),{fill:'#241a34',w:max(4,r*.11),detail(q){for(let i=0;i<6;i++){q.strokeStyle=i%2?'#4a3b66':'#372a50';q.lineWidth=r*.03;q.beginPath();q.arc(0,0,r*(.5+i*.08),0,TAU);q.stroke();}q.fillStyle='#ffffff30';for(const a of [.3,3.44]){q.beginPath();q.moveTo(0,0);q.arc(0,0,r,a,a+.42);q.fill();}q.fillStyle='#ffffff22';for(const a of [.9,4.04]){q.beginPath();q.moveTo(0,0);q.arc(0,0,r,a,a+.16);q.fill();}}});form(g,round(0,0,r*.4),{fill:tint,dark:'#0003',d:r*.08,w:max(2.6,r*.06)});letters(g,'M',0,-r*.1,r*.27,{fill:'#fff6dc',w:r*.05,line:'#5a1040',drop:null});for(let i=0;i<9;i++){const a=.25+i*.33;g.fillStyle='#fff6dc';g.beginPath();g.arc(cos(a)*r*.29,sin(a)*r*.29,r*.018,0,TAU);g.fill();}g.fillStyle=LINE;g.beginPath();g.arc(0,0,r*.06,0,TAU);g.fill();}
  // ── Brazo con manga de peluche ──
  function arm(c,sh,q,bend,kind,side,t){
    const m=joint(sh,q,bend),a=atan2(q[1]-m[1],q[0]-m[0]),wrist=[q[0]-cos(a)*22,q[1]-sin(a)*22],e=[lerp(m[0],q[0],.44),lerp(m[1],q[1],.44)],b=atan2(e[1]-m[1],e[0]-m[0]);
    form(c,tube(e,[lerp(e[0],wrist[0],.5),lerp(e[1],wrist[1],.5)],wrist,50,45,42,1),{...SKIN,d:11,h:4,w:6.6});
    form(c,tube(sh,m,e,84,80,64,1),{fill:D.fur,dark:D.furDark,lit:D.furLit,d:19,h:6,w:7.4,detail(g){
      for(let i=1;i<5;i++){const u=i/5,x=(1-u)**2*sh[0]+2*u*(1-u)*m[0]+u*u*e[0],y=(1-u)**2*sh[1]+2*u*(1-u)*m[1]+u*u*e[1],d=atan2(lerp(m[1],e[1],u)-lerp(sh[1],m[1],u),lerp(m[0],e[0],u)-lerp(sh[0],m[0],u));for(const k of [-1,1])tiger(g,x+cos(d+PI/2*k)*44,y+sin(d+PI/2*k)*44,40,14,d+PI/2*k+PI+.12*k);}}});
    // Puño de pelo y brazalete de pinchos.
    c.save();c.translate(e[0],e[1]);c.rotate(b-PI/2);part(c,'dj:cuff',[-66,-40,132,96],g=>{
      form(g,[[-30,16],[0,20],[30,16],[31,34],[0,39],[-31,34]],{fill:'#2b2138',lit:'#5a4a72',h:3,w:5});for(let i=0;i<4;i++)form(g,[[-27+i*15,22,1],[-15+i*15,22,1],[-21+i*15,38,1]],{fill:'#e8e4f4',dark:'#9a93b4',d:3,w:3.4});
      form(g,tufts([[-46,-16],[46,-16],[50,8],[42,20],[-42,20],[-50,8]],19,14,4),{fill:D.furLit,dark:D.fur,lit:'#ffd0ec',d:12,h:4,w:6.4,detail(q){wisps(q,[[-26,-4,1.4,16],[-4,-2,1.5,17],[20,-5,1.6,16]]);}});});c.restore();
    c.save();c.translate(q[0],q[1]);c.rotate(a-PI/2);c.scale(side,1);part(c,'dj:h:'+kind,[-92,-52,184,152],HANDS[kind]);c.restore();
  }
  // ── Cresta: siete mechones que ondean ──
  function crest(c,t,beat){
    const list=[[-1.15,86],[-.78,116],[-.4,140],[0,152],[.4,142],[.78,118],[1.12,90]];
    for(const i of [0,6,1,5,2,4,3]){const [a,l0]=list[i],l=l0*(1+beat*.1)+sin(t*6+i*1.4)*7,x=sin(a)*70,y=-84-cos(a)*22,dx=sin(a*.95),dy=-cos(a*.95),w=sin(t*3.4+i*.9)*10,at=(u,off)=>[x+dx*l*u-dy*off+w*u*u,y+dy*l*u+dx*off];
      const p=curve([at(-.16,-27),at(.2,-30),at(.55,-19),[...at(1,6),1],at(.62,13),at(.24,29),at(-.16,27)]);
      form(c,p,{fill:D.hair,dark:D.hairDark,lit:'#c39bff',d:10,h:4,w:6.4,detail(g){const tip=curve([at(.5,-40),at(.62,-8),at(.5,4),at(.68,16),at(.56,40),at(1.2,40),at(1.2,-40)]);g.fillStyle=D.hairTip;g.fill(tip);g.save();g.clip(tip);g.fillStyle='#1fb8a6';g.fill(curve([at(.4,10),at(.8,8),at(1.1,2),at(1.2,60),at(.4,60)]));g.restore();ink(g,[at(.0,-6),at(.25,-9),at(.46,-6)],3.4,D.hairDark);ink(g,[at(.05,9),at(.3,6),at(.5,7)],3.4,D.hairDark);}});}
  }
  function phones(c,beat){
    part(c,'dj:band',[-140,-176,280,170],g=>{const p=[[-116,-20],[-108,-92],[-62,-146],[0,-160],[62,-146],[108,-92],[116,-20]];ink(g,p,30,LINE,false);ink(g,p,19,D.gold,false);ink(g,p.map(([x,y])=>[x*.965,y*.965+2]),6,D.goldDark,false);ink(g,p.map(([x,y])=>[x*1.035,y*1.03]),3.4,'#fff4b4',false);for(const [x,y] of [[-88,-122],[88,-122]]){g.fillStyle=LINE;g.beginPath();g.arc(x,y,4,0,TAU);g.fill();}});
    for(const k of [-1,1]){c.save();c.translate(k*114,-12);c.scale(k,1);part(c,'dj:cup',[-34,-54,76,108],g=>{form(g,[[-18,-34],[4,-46],[18,-40],[24,0],[18,40],[4,46],[-18,34],[-24,0]],{fill:'#33264a',dark:'#1e1530',lit:'#5d4a80',d:9,h:4,w:6.6});form(g,round(11,0,17,33),{fill:'#ff4fae',dark:'#b8207a',lit:'#ffb0dc',d:7,h:3,w:5});});const r=1+beat*.16;form(c,round(14,0,9*r,19*r),{fill:D.gold,dark:D.goldDark,lit:'#fff4b4',d:4,h:2.4,w:4});c.restore();}
  }
  function glasses(c,t,flash=0){
    part(c,'dj:frames',[-128,-66,256,124],g=>{ink(g,[[-116,-16],[-60,-22],[0,-22],[60,-22],[118,-14]],18,LINE,false);ink(g,[[-116,-16],[-60,-22],[0,-22],[60,-22],[118,-14]],9,'#fff4d0',false);
      for(const [x,a,b,l] of [[-54,'#ff4fb0','#8a1476','#ffb3de'],[58,'#3dff80','#0a7f4c','#c8ffd8']]){const p=curve([[x-46,-34],[x-22,-51],[x+22,-51],[x+46,-34],[x+51,0],[x+38,36],[x,48],[x-38,36],[x-51,0]]);g.lineJoin='round';g.strokeStyle=LINE;g.lineWidth=19;g.stroke(p);g.strokeStyle='#fff4d0';g.lineWidth=9;g.stroke(p);const q=g.createLinearGradient(x-20,-50,x+20,50);q.addColorStop(0,l);q.addColorStop(.28,a);q.addColorStop(1,b);g.fillStyle=q;g.fill(p);g.save();g.clip(p);
        g.fillStyle='#ffffff20';for(let i=0;i<5;i++)g.fillRect(x-60,8+i*9,120,3.4);g.fillStyle='#ffffffd8';g.fill(curve([[x-34,-24],[x-20,-39],[x-2,-42],[x-10,-34],[x-25,-22],[x-31,-8]]));g.fill(round(x-30,4,4,6,.3));g.strokeStyle='#0005';g.lineWidth=7;g.stroke(p);g.restore();g.strokeStyle=LINE;g.lineWidth=3;g.stroke(p);}
      form(g,[[-10,-30],[14,-30],[17,-14],[2,-8],[-13,-14]],{fill:D.gold,dark:D.goldDark,lit:'#fff4b4',d:4,h:2.6,w:4.6});},2);
    // Reflejo que cruza las dos lentes.
    c.save();const both=round(-54,-2,46,46);both.addPath(round(58,-2,46,46));c.clip(both);const s=((t*.13)%1)*620-310;c.fillStyle='#ffffff4a';c.beginPath();c.moveTo(s,-60);c.lineTo(s+26,-60);c.lineTo(s-14,60);c.lineTo(s-40,60);c.fill();c.beginPath();c.moveTo(s+38,-60);c.lineTo(s+47,-60);c.lineTo(s+7,60);c.lineTo(s-2,60);c.fill();c.restore();
    if(flash>0)for(const [x,q] of [[-54,'255,110,200'],[58,'110,255,160']])glow(c,x,0,118,q,.9*flash);
  }
  function face(c,p,jaw){
    // Cráneo de mandíbula cuadrada, pómulos hundidos, costuras y una muesca en la oreja.
    const s=curve([[-98,-60],[-66,-106],[0,-120],[66,-106],[100,-58],[104,-6],[99,38],[92,74+jaw],[58,104+jaw],[0,112+jaw],[-58,104+jaw],[-92,74+jaw],[-99,38],[-104,-6]]);
    form(c,s,{...SKIN,d:22,h:6,w:7.6,detail(g){
      g.fillStyle=D.skinDark;g.globalAlpha=.55;g.fill(curve([[-92,22],[-70,30],[-58,56],[-70,80],[-96,70]]));g.fill(curve([[94,20],[74,30],[64,54],[74,76],[100,66]]));g.fill(curve([[-100,-44],[-54,-60],[0,-54],[56,-60],[104,-42],[104,-24],[-104,-24]]));g.globalAlpha=1;
      g.fillStyle=D.skinLit;g.fill(curve([[-40,-104],[-6,-112],[14,-108],[-10,-100],[-34,-92]]));g.fillStyle='#5fae86';for(const [x,y,r] of [[-74,-72,7],[-62,-82,4],[76,58,6],[84,48,3.4],[-44,88,5]])g.fill(round(x,y,r,r*.85));
      // Mella del mentón.
      ink(g,[[-10,98+jaw],[2,102+jaw],[13,97+jaw]],3.6,D.skinLine);}});
    ink(c,[[42,-112],[51,-90],[40,-70]],5.4);for(let i=0;i<3;i++)ink(c,[[33+i*2,-104+i*14],[46,-103+i*14],[59-i*2,-99+i*14]],4.6);ink(c,[[-88,46],[-72,52],[-60,48]],4.6);for(let i=0;i<2;i++)ink(c,[[-80+i*13,42],[-78+i*13,56]],4);
    // Nariz: chata, con dos agujeros.
    form(c,[[-14,14],[-6,2],[10,2],[20,14],[15,25],[3,22],[-9,26]],{...SKIN,d:6,h:3,w:4.4,line:D.skinLine});c.fillStyle=LINE;c.fill(round(-4,19,3.4,4,.4));c.fill(round(11,19,3.4,4,-.4));
  }
  function mouth(c,p,jaw){
    const m=p.mouth,x=4,y=58+jaw*.45;
    if(m==='flat'){ink(c,[[-36,60],[-8,56],[20,58],[44,63]],6.4,'#23493c');ink(c,[[-6,72],[4,74],[14,72]],4,D.skinLine);return;}
    if(m==='wobble'){ink(c,[[-40,66],[-24,54],[-8,66],[8,54],[24,66],[42,56]],6.2,'#23493c',false);return;}
    const h={grin:21,teeth:23,A:32,E:23,O:29,laugh:40}[m]||20,w={O:27,A:46,laugh:58}[m]||56,p2=m==='O'?curve([[x-w,y],[x-w*.7,y-h*.8],[x,y-h],[x+w*.7,y-h*.8],[x+w,y],[x+w*.7,y+h*.8],[x,y+h],[x-w*.7,y+h*.8]]):curve([[x-w,y-h*.62,1],[x-w*.4,y-h*.5],[x+w*.4,y-h*.5],[x+w,y-h*.7,1],[x+w*.88,y+h*.2],[x+w*.45,y+h*.86],[x,y+h],[x-w*.45,y+h*.86],[x-w*.86,y+h*.2]]);
    c.save();c.fillStyle='#4a0f38';c.fill(p2);c.clip(p2);c.fillStyle='#2c0722';c.fillRect(x-90,y-h*1.3,180,h*.9);
    if(m!=='grin'&&m!=='teeth'){c.fillStyle='#ff6fae';c.fill(round(x+4,y+h*1.02,w*.62,h*.66));c.fillStyle='#ffa8cf';c.fill(round(x+12,y+h*.74,w*.22,h*.16));ink(c,[[x+3,y+h*.55],[x+4,y+h]],3,'#c93a7e',false);}
    const full=m==='grin'||m==='teeth',n=6,tw=w*2/n,tooth=(tx,ty,tw2,th,gold)=>form(c,[[tx+1,ty-10,1],[tx+tw2-1,ty-10,1],[tx+tw2-1.5,ty+th*.62],[tx+tw2*.72,ty+th],[tx+tw2*.28,ty+th],[tx+1.5,ty+th*.62]],{fill:gold?D.gold:'#fffbe2',dark:gold?D.goldDark:'#d6d0a4',d:3.4,w:2.8,line:'#5a2a4a'});
    for(let i=0;i<n;i++){if(i===2&&m!=='teeth')continue;tooth(x-w+i*tw,y-h*.58,tw,h*(full?.72:.5)+(i%2)*3,i===4);}
    if(full||m==='E'||m==='laugh')for(let i=0;i<n;i++){const tx=x-w+i*tw+tw*.16,ty=y+h*(full?.92:1.02);c.save();c.translate(0,2*ty);c.scale(1,-1);tooth(tx,ty+2,tw*.94,h*(full?.62:.34)+(i%3)*2,false);c.restore();}
    c.restore();c.strokeStyle='#23493c';c.lineWidth=4;c.lineJoin='round';c.stroke(p2);ink(c,[[x-w-6,y-h*.86],[x-w-9,y-h*.5],[x-w-4,y-h*.3]],4.4,D.skinLine);ink(c,[[x+w+6,y-h*.94],[x+w+10,y-h*.55],[x+w+4,y-h*.34]],4.4,D.skinLine);
  }
  /** El DJ, de una pieza, y su mesa por delante. o: {x,y,s,pose,t,beat,flash,scratch,booth} */
  function dj(c,o){
    const t=o.t||0,s=o.s||1,beat=o.beat||0,l=sin(t*1.9);let p=o.pose||DJS.idle;
    // Sigue el compás con los hombros; la cabeza llega un poco después.
    p={...p,tilt:p.tilt+sin(t*1.3)*.014,headY:p.headY+sin(t*1.9-.8)*2.4+beat*7,a:[p.a[0],p.a[1]+(p.a[1]>-190?0:sin(t*1.9-.5)*3)],b:[p.b[0],p.b[1]+(p.b[1]>-190?0:sin(t*1.9-.5)*3)]};
    const d=p.drop+beat*12-l*2;c.save();c.translate(o.x,o.y);c.scale(s*(1+(1-p.stretch)*.6+beat*.01),s*(p.stretch-beat*.01));c.translate(0,-p.hop);
    const neck=[p.lean*170,-300+d],head=[neck[0]+p.headX,neck[1]-74+p.headY],shA=[neck[0]-118,neck[1]+66],shB=[neck[0]+118,neck[1]+66],table=o.booth!==false,rest=q=>table&&q[1]>-190,tilt=p.tilt+p.lean*.4,armA=g=>arm(g,shA,p.a,p.ba,p.handA,-1,t),armB=g=>arm(g,shB,p.b,p.bb,p.handB,1,t);
    const x0=min(head[0]-190,p.a[0]-104,-236),x1=max(head[0]+190,p.b[0]+104,236),y0=min(head[1]-284,p.a[1]-104,p.b[1]-104),y1=max(-120,p.a[1]+104,p.b[1]+104);
    figure(c,[x0,y0,x1-x0,y1-y0],g=>{
      g.save();g.translate(head[0],head[1]);g.rotate(tilt);crest(g,t,beat);g.restore();
      if(p.a[1]<-420)armA(g);if(p.b[1]<-420)armB(g);
      g.save();g.transform(1,0,-neck[0]/250,1,neck[0],neck[1]);if(table){g.beginPath();g.rect(-500,-400,1000,234-neck[1]);g.clip();}body(g);g.restore();if(p.a[1]>=-420)armA(g);if(p.b[1]>=-420)armB(g);
      g.save();g.transform(1,0,-neck[0]/250,1,neck[0],neck[1]);lapels(g);g.restore();g.save();g.translate(neck[0],neck[1]);necklace(g,t);g.restore();
      g.save();g.translate(head[0],head[1]);g.rotate(tilt);const jaw=p.mouth==='laugh'?18:/^[AEO]$/.test(p.mouth)?9:0;
      form(g,tube([0,62],[-4,92],[-p.headX*.5,128-p.headY],74,68,80,0),{fill:D.skinDark,dark:'#38775a',d:12,w:6.4});phones(g,beat);face(g,p,jaw);mouth(g,p,jaw);
      g.save();g.translate(1,-28);glasses(g,t,0);g.restore();
      for(const [x,k] of [[-56,1],[60,-1]]){const i=p.brow*13*k,q=curve([[x-42,-84-i*-1],[x-20,-103+i*.3],[x+26,-104-i*.5],[x+44,-88-i],[x+20,-91-i*.4],[x-18,-88+i*.4]]);form(g,q,{fill:D.hair,dark:D.hairDark,lit:'#c39bff',d:5,h:3,w:4.8});}
      if(p.sweat>.5)for(const [x,y,q] of [[-92,-70,0],[96,-34,.5]]){const u=(t*.9+q)%1;g.globalAlpha=1-u;form(g,[[x,y-12+u*46,1],[x+8,y+4+u*46],[x,y+11+u*46],[x-8,y+4+u*46]],{fill:'#a8ecff',lit:'#fff',h:3,w:3.8});g.globalAlpha=1;}
      g.restore();
    },{line:6.4,depth:14,shade:.26,rim:'#ffc8f0',rimA:.34,rimW:4});
    // Los destellos van por encima y fuera de la silueta.
    if(o.flash>0){c.save();c.translate(head[0],head[1]);c.rotate(tilt);c.globalCompositeOperation='lighter';for(const [x,q] of [[-53,'255,110,200'],[59,'110,255,160']])glow(c,x,-28,118,q,.8*o.flash);c.restore();}
    if(table)booth(c,t,beat,o.scratch||0,[rest(p.a)?p.a[0]:1e4,rest(p.b)?p.b[0]:1e4],rest(p.a)||rest(p.b)?g=>{if(rest(p.a))armA(g);if(rest(p.b))armB(g);}:null);
    c.restore();
  }
  /** La mesa: tablones de ataúd, herrajes de latón, dos altavoces que empujan, platos con brazo y mezcladora. */
  function booth(q,t,beat,scratch,busy=[],hole){
    const lights=[];layer(q,[-270,-226,540,240],c=>{
    part(c,'dj:table',[-270,-226,540,240],z=>figure(z,[-270,-226,540,240],y=>part(y,'dj:booth',[-262,-214,524,232],g=>{
      form(g,[[-222,-132,1],[222,-132,1],[190,2,1],[-190,2,1]],{fill:'#6a3aa0',dark:'#43206e',lit:'#8d58c8',d:16,h:5,w:7.6,detail(q){
        for(let i=0;i<8;i++){const a=-222+i*63.4,b=-190+i*54.3;ink(q,[[a,-134],[b,4]],4,'#3a1a62',false);for(let k=0;k<3;k++)ink(q,[[lerp(a,b,.2+k*.25)+14+(k*7+i*5)%16,-108+k*32],[lerp(a,b,.3+k*.25)+18+(k*7+i*5)%16,-94+k*32]],2.4,'#4d2880');}
        q.fillStyle='#2a1148';q.fillRect(-260,-16,520,30);}});
      for(const k of [-1,1])for(const y of [-112,-22]){const x=k*(206-(y+132)*.24);form(g,[[x-15,y-13],[x+15,y-13],[x+15,y+13],[x-15,y+13]],{fill:D.gold,dark:D.goldDark,lit:'#fff2ae',d:5,h:2.6,w:4.4});g.fillStyle='#7a4c12';g.beginPath();g.arc(x,y,3.4,0,TAU);g.fill();}
      for(const k of [-1,1]){const x=k*116;form(g,[[x-56,-116],[x+56,-116],[x+60,-62],[x+52,-6],[x-52,-6],[x-60,-62]],{fill:'#2c2140',dark:'#1a122a',lit:'#4b3a68',d:7,h:3.4,w:6});for(const [a,b] of [[-46,-104],[46,-104],[-44,-18],[44,-18]]){form(g,round(x+a,b,5),{fill:'#b9b2d0',dark:'#7a7294',d:2.4,w:2.8});}form(g,round(x,-61,46),{fill:'#3f3158',dark:'#1a122a',lit:'#6a5590',d:8,h:3,w:5});}
      // Emblema: una M grabada en una placa con forma de ataúd.
      form(g,[[-30,-120,1],[30,-120,1],[46,-84,1],[26,-4,1],[-26,-4,1],[-46,-84,1]],{fill:'#2c2140',dark:'#1a122a',lit:'#4b3a68',d:7,h:3.4,w:6});form(g,[[-23,-111,1],[23,-111,1],[36,-83,1],[20,-13,1],[-20,-13,1],[-36,-83,1]],{fill:'#0f7a4c',dark:'#0a5636',d:6,w:3.6,line:'#4dff86'});letters(g,'M',0,-44,50,{fill:'#7dffa8',w:12,drop:null,gloss:true});
      // Tablero.
      form(g,[[-244,-168,1],[244,-168,1],[232,-126,1],[-232,-126,1]],{fill:'#9a5fd6',dark:'#6a3aa0',lit:'#c79bf2',d:9,h:4,w:7.6});form(g,[[-250,-178,1],[250,-178,1],[245,-164,1],[-245,-164,1]],{fill:'#c79bf2',dark:'#9a5fd6',d:5,w:6});
      // Mezcladora central con mandos.
      form(g,[[-50,-190,1],[50,-190,1],[56,-160,1],[-56,-160,1]],{fill:'#33264a',dark:'#1e1530',lit:'#5d4a80',d:6,h:3,w:5.4});for(let i=0;i<4;i++){g.fillStyle='#120b1e';g.fill(box(-39+i*23,-186,5,22,2));}
      for(const k of [-1,1]){const x=k*146;form(g,round(x,-178,78,19),{fill:'#2c2140',dark:'#160f24',lit:'#5d4a80',d:5,h:3,w:5.4});}
    },1.8),{line:6.4,depth:8,shade:.2,rim:'#e0c0ff',rimA:.3}),1.8);
    for(const k of [-1,1]){const x=k*116,q=1+beat*.1;form(c,round(x,-61,33*q),{fill:'#5a4680',dark:'#2c2140',lit:'#8a72b8',d:7,h:3,w:4.4});form(c,round(x,-61,14*q),{fill:'#ff4fae',dark:'#b8207a',lit:'#ffb0dc',d:5,h:2.6,w:4});}
    for(let i=0;i<13;i++){const on=(floor(t*7)+i)%3===0||beat>.6,x=-210+i*35,col=['#ffe14d','#4dff86','#ff4fb0','#3cd5ff'][i%4];if(on&&!busy.some(v=>abs(v-x)<62))lights.push([x,['255,225,77','77,255,134','255,79,176','60,213,255'][i%4]]);form(c,round(x,-146,6.4),{fill:on?col:'#4a2a70',lit:on?'#fff':'#6a4696',h:2.4,w:3});}
    for(const k of [-1,1]){c.save();c.translate(k*146,-181);c.scale(1,.235);c.rotate(k>0?t*3.2+scratch*sin(t*38)*1.4:t*3.2);part(c,'dj:plate'+k,[-76,-76,152,152],g=>vinyl(g,68,k<0?'#ff4fae':'#3ddc84'));c.restore();const x=k*146+54;ink(c,[[x+12,-196],[x+2,-188],[x-26,-182]],7,LINE,false);ink(c,[[x+12,-196],[x+2,-188],[x-26,-182]],3,'#e4e0f2',false);form(c,round(x+12,-197,6),{fill:'#e4e0f2',dark:'#9a93b4',d:3,w:3});}
    for(let i=0;i<4;i++){const x=-36.5+i*23,y=-176+7*sin(t*4+i*2);form(c,box(x-8,y-4,16,8.5,2.4),{fill:['#ffe14d','#3cd5ff'][i%2],dark:'#0004',lit:'#fff8',d:3,h:2,w:3});}
    },hole,6.4);
    q.save();q.globalCompositeOperation='lighter';for(const [x,col] of lights)glow(q,x,-146,20,col,.5);q.restore();
  }
  const api={DJ:D,DREST:REST,DJS,dj,booth,glasses,vinyl,tufts,djHands:HANDS};
  if(node)module.exports=api;else root.VeladaDJ=api;
})(typeof window!=='undefined'?window:globalThis);
