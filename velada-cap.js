(function(root){
  'use strict';
  // Cap en dibujo animado, contenido: proporciones de historieta, no de caricatura. Un solo cuerpo con huesos de largo fijo;
  // la ropa sigue de una parte a otra y la cara está dibujada en la propia piel. Pies en (0,0), unos 320 de alto, mira a la derecha.
  const K=typeof module!=='undefined'&&module.exports?require('./velada-trazo.js'):root.VeladaTrazo;
  const {LINE,TAU,clamp,lerp,ease,curve,round,box,form,ink,part,figure,stride,blend}=K,{sin,cos,abs,max,min,PI,atan2,hypot,sqrt}=Math;
  const C={skin:'#eaa679',skinDark:'#b9734f',skinLit:'#f8c79d',skinLine:'#7c4230',cloth:'#74854a',clothDark:'#4c5a30',clothLit:'#8f9f60',clothLine:'#36421f',trouser:'#7b7748',trouserDark:'#524f2e',trouserLit:'#95905c',trouserLine:'#3b3920',helmet:'#66793f',helmetDark:'#414f27',helmetLit:'#869a56',helmetLine:'#2c371a',boot:'#76472b',bootDark:'#4a2a1a',bootLit:'#97623d',bootLine:'#321b10',glove:'#4b4350',gloveDark:'#302935',gloveLit:'#665d6d',strap:'#b99257',strapDark:'#86653a',leather:'#5e3e29',leatherDark:'#3c2618',brass:'#d9b45a',brassDark:'#9a7730',hair:'#4a2d1d',shirt:'#d8ccb0',pack:'#7d7145',packDark:'#544b2c',packLit:'#978a5a'};
  const SPINE=78,HEAD=1.3,ARM=[45,43],LEG=[49.5,49],ANKLE=15;
  const REST={lean:0,drop:0,tilt:0,headX:0,headY:0,stretch:1,armA:[-30,-111],bendA:1,armB:[33,-112],bendB:1,footA:[-17,0],footB:[19,0],toes:[0,0],hop:0,eyes:'normal',brow:0,mouth:'smile',look:[.4,0],guitar:0,gx:6,gy:-120,ga:-.36,fret:96,back:0,hA:'loose',hB:'loose',slump:0};
  const P=(o,base=REST)=>({...base,...o});
  const PLAY=P({guitar:1,footA:[-26,0],footB:[28,0],drop:7,brow:.15,hA:'pick',hB:'fret'});
  const CAPS={
    idle:P({}),
    wary:P({brow:-.3,mouth:'flat',drop:5,lean:.04,armA:[-12,-132],armB:[38,-136],footA:[-22,0],footB:[24,0],hA:'fist',hB:'fist'}),
    walk:P({mouth:'flat'}),
    sit:P({drop:96,lean:-.14,footA:[54,0],footB:[74,0],armA:[-46,-8],armB:[34,-60],bendA:-.6,eyes:'half',mouth:'open',brow:-.4,tilt:.14,hA:'open'}),
    lie:P({drop:111,slump:62,lean:1.08,tilt:.92,footA:[-122,-14],footB:[-108,-8],toes:[-1.25,-1.25],armA:[14,-8],bendA:.3,armB:[70,-6],bendB:-.5,eyes:'closed',mouth:'flat'}),
    hands:P({armA:[12,-156],armB:[46,-158],look:[.3,.9],brow:-.4,mouth:'open',tilt:.13,headY:2,hA:'open',hB:'open'}),
    scared:P({drop:9,lean:-.1,armA:[-52,-192],bendA:-1,armB:[60,-196],brow:-.9,mouth:'scream',eyes:'wide',look:[.5,0],footA:[-24,0],footB:[22,0],hA:'open',hB:'open'}),
    point:P({armB:[100,-184],brow:.2,mouth:'smile',lean:.06,hB:'point'}),
    catch:P({back:1,armA:[-40,-262],bendA:-.8,armB:[52,-266],look:[.2,-.9],mouth:'open',tilt:-.12,hA:'open',hB:'open'}),
    play:PLAY,
    left:P({lean:-.16,tilt:-.1,drop:15,ga:-.1,gx:-6,gy:-117,footA:[-46,0],footB:[22,0],look:[-.5,.1],brow:.4,mouth:'yeah'},PLAY),
    down:P({drop:31,lean:.08,tilt:.13,ga:.14,gx:4,gy:-101,footA:[-44,0],footB:[46,0],look:[.3,.8],brow:.5,mouth:'teeth'},PLAY),
    up:P({lean:-.1,tilt:-.17,drop:0,ga:-.86,gx:12,gy:-126,fret:104,footA:[-17,0],footB:[27,-7],toes:[0,-.16],look:[.4,-.9],brow:.1,mouth:'scream',hop:7},PLAY),
    right:P({lean:.19,tilt:.09,drop:17,ga:-.3,gx:18,gy:-117,footA:[-20,0],footB:[54,0],look:[.95,0],brow:.4,mouth:'yeah'},PLAY),
    hey:P({back:1,armB:[58,-268],bendB:-.7,mouth:'scream',eyes:'happy',tilt:-.09,hop:8,hB:'fist'},PLAY),
    miss:P({drop:13,lean:-.08,tilt:.15,ga:.05,gy:-114,eyes:'wince',brow:-.7,mouth:'ouch'},PLAY),
    lose:P({drop:64,lean:.3,tilt:.42,footA:[-46,0],footB:[34,0],toes:[.7,0],armA:[6,-46],armB:[58,-44],eyes:'closed',mouth:'flat',brow:-.7}),
    cheer:P({back:1,armA:[-46,-264],bendA:-.8,armB:[54,-266],bendB:-.7,hop:9,eyes:'happy',mouth:'grin',hA:'fist',hB:'fist'})
  };

  // ── Huesos ──
  /** Codo o rodilla por largo de hueso. Si la mano no alcanza, se queda donde llega: nada se estira. */
  function reach(a,b,[l1,l2],bend){
    let dx=b[0]-a[0],dy=b[1]-a[1],d=hypot(dx,dy)||1,m=(l1+l2)*.995;const end=d>m?[a[0]+dx/d*m,a[1]+dy/d*m]:b;dx=end[0]-a[0];dy=end[1]-a[1];d=hypot(dx,dy)||1;const u=clamp((l1*l1-l2*l2+d*d)/(2*d),-l1,l1),h=sqrt(max(0,l1*l1-u*u))*bend;
    return[[a[0]+dx/d*u-dy/d*h,a[1]+dy/d*u+dx/d*h],end];
  }
  /** Miembro anatómico: contorno por anchos a lo largo de dos huesos, con la articulación redondeada. */
  function bone(a,j,b,widths,o={}){
    const near=.24,q1=[lerp(j[0],a[0],near),lerp(j[1],a[1],near)],q2=[lerp(j[0],b[0],near),lerp(j[1],b[1],near)],line=[];for(let i=0;i<4;i++)line.push([lerp(a[0],q1[0],i/4),lerp(a[1],q1[1],i/4)]);for(let i=0;i<=5;i++){const t=i/5;line.push([(1-t)**2*q1[0]+2*t*(1-t)*j[0]+t*t*q2[0],(1-t)**2*q1[1]+2*t*(1-t)*j[1]+t*t*q2[1]]);}for(let i=1;i<=4;i++)line.push([lerp(q2[0],b[0],i/4),lerp(q2[1],b[1],i/4)]);
    const n=line.length-1,L=[],R=[],W=widths.length-1;line.forEach((p,i)=>{const u=i/n*W,k=min(W-1,Math.floor(u)),w=lerp(widths[k],widths[k+1],ease(u-k))/2,s=line[max(0,i-1)],e=line[min(n,i+1)],l=hypot(e[0]-s[0],e[1]-s[1])||1,nx=-(e[1]-s[1])/l*w,ny=(e[0]-s[0])/l*w;L.push([p[0]+nx,p[1]+ny]);R.push([p[0]-nx,p[1]-ny]);});
    const past=(p,q,k)=>[p[0]+(p[0]-q[0])*k,p[1]+(p[1]-q[1])*k],p=curve([...L,...[...R].reverse(),past(line[0],line[1],.7)]),from=o.open??4,to=o.end??n+1;p.sides=new root.Path2D();p.sides.addPath(curve(L.slice(from,to),false));p.sides.addPath(curve(R.slice(from,to),false));p.long=curve([past(L[0],L[1],5),...L,past(L[n],L[n-1],5),past(R[n],R[n-1],5),...[...R].reverse(),past(R[0],R[1],5)]);p.mid=line;return p;
  }
  /** La sombra de la manga nace del hombro poco a poco: así no se ve dónde empieza el brazo. */
  const fade=(g,a,b,from,to)=>{const q=g.createLinearGradient(a[0],a[1],b[0],b[1]);q.addColorStop(.1,from);q.addColorStop(.8,to);return q;};
  // ── Piezas ──
  function pack(g){part(g,'cap2:pack',[-46,-52,72,104],q=>{
    form(q,[[-26,-22],[-6,-28],[14,-24],[17,22],[8,36],[-22,38],[-33,26],[-34,-4]],{fill:C.pack,dark:C.packDark,lit:C.packLit,d:7,h:2.4,w:4});
    form(q,[[-31,6,1],[2,6,1],[1,26],[-6,30],[-24,30],[-31,24]],{fill:C.pack,dark:C.packDark,lit:C.packLit,d:4,h:1.6,w:3.4});form(q,[[-32,3,1],[3,3,1],[2,11],[-14,15],[-31,11]],{fill:C.packLit,dark:C.pack,d:3,w:3});
    q.fillStyle=C.brass;q.fill(box(-17,11,5,7,1.4));form(q,[[-34,-34],[-22,-43],[10,-43],[19,-35],[19,-26],[8,-19],[-24,-19],[-35,-26]],{fill:'#a08e60',dark:'#73633f',lit:'#b9a878',d:5,h:2,w:4});for(const x of [-15,3]){q.fillStyle=C.leather;q.fill(box(x,-43,4.6,24,1));}form(q,round(-28,-30,6.4,11.4),{fill:'#b9a878',dark:'#73633f',d:2.4,w:3});ink(q,[[-28,-36],[-24.6,-31],[-28,-25],[-31,-30],[-28,-33]],1.6,'#6b5b39',false);
  },3);}
  /** Guerrera. Origen en la base del cuello, y hacia abajo hasta el faldón. */
  function torso(g){part(g,'cap2:torso',[-42,-16,86,122],q=>{
    form(q,[[-11,-11],[3,-13],[14,-10],[10,8],[2,14],[-8,8]],{fill:C.shirt,dark:'#ab9f82',d:4,w:2.6});
    const p=curve([[-12,-9,1],[-24,-4],[-32,6],[-31,28],[-25,50],[-24,62],[-30,92,1],[-12,97],[12,97],[30,91,1],[25,62],[26,48],[31,26],[31,6],[23,-4],[13,-9,1],[4,12,1]]);p.sides=new root.Path2D();for(const l of [[[-31,28],[-25,50],[-24,62],[-30,92,1]],[[30,91,1],[25,62],[26,48],[31,26]],[[-12,-9],[4,12]],[[13,-9],[4,12]],[[-30,92],[-12,97],[12,97],[30,91]]])p.sides.addPath(curve(l,false));
    form(q,p,{fill:C.cloth,dark:C.clothDark,lit:C.clothLit,d:9,h:2,w:4.4,detail(z){
      z.fillStyle='#0000001c';z.fill(curve([[-34,40],[-8,46],[4,60],[-4,100],[-34,100]]));
      for(const l of [[[-24,44],[-14,40],[-6,42]],[[24,42],[17,38],[11,41]],[[-27,78],[-18,82],[-12,92]],[[26,78],[19,83],[15,92]],[[-27,14],[-22,22],[-23,32]],[[26,14],[23,22],[24,30]]])ink(z,l,1.9,C.clothLine);ink(z,[[4,12],[5,50],[3,97]],2,C.clothLine,false);
      for(const x of [-22,9]){form(z,box(x,17,14,14,2),{fill:C.cloth,dark:C.clothDark,d:2,w:2.4,line:C.clothLine});form(z,[[x-1,15,1],[x+15,15,1],[x+14,20],[x+7,23],[x,20]],{fill:C.clothLit,dark:C.cloth,d:1.6,w:2.2,line:C.clothLine});}
      z.fillStyle=C.clothLine;for(const y of [16,34,82]){z.beginPath();z.arc(-.6,y,1.5,0,TAU);z.fill();}}});
    form(q,[[-9,-15,1],[-20,-8],[-18,6],[-6,13,1],[4,12,1],[-4,0]],{fill:C.clothLit,dark:C.cloth,d:3,w:3});form(q,[[10,-15,1],[20,-8],[18,6],[9,12,1],[4,12,1],[8,0]],{fill:C.clothLit,dark:C.cloth,d:3,w:3});
    for(const l of [[[-17,-4],[-21,24],[-15,52]],[[18,-4],[22,24],[17,52]]]){ink(q,l,6.4,C.strapDark,false);ink(q,l.map(([x,y])=>[x+.6,y]),4,C.strap,false);}
    form(q,[[-25,50],[0,53],[26,49],[26,59],[0,63],[-25,60]],{fill:C.leather,dark:C.leatherDark,lit:'#785239',d:3,h:1.4,w:3.2});for(const x of [-25,10]){form(q,box(x,51,13,16,3),{fill:'#785239',dark:C.leather,lit:'#8f6648',d:3,h:1.2,w:3});form(q,[[x-.6,50,1],[x+13.6,50,1],[x+13,57],[x+6.5,60],[x,57]],{fill:'#87604a',dark:C.leather,d:1.6,w:2.6});}form(q,box(-5,50,12,12,2),{fill:C.brass,dark:C.brassDark,d:2,w:2.8});q.fillStyle=C.leatherDark;q.fillRect(-1.6,53,5,6);
  },3);}
  function boot(g,x,y,r){g.save();g.translate(x,y);if(r)g.rotate(r);part(g,'cap2:boot',[-20,-38,58,44],q=>{
    const p=curve([[-12,-5,1],[-11,-19],[-10,-32,1],[10,-32,1],[10,-19],[15,-13],[28,-10],[33,-5,1]]);p.sides=curve([[-10,-32],[-11,-19],[-12,-5,1],[33,-5,1],[28,-10],[15,-13],[10,-19],[10,-32]],false);form(q,p,{fill:C.boot,dark:C.bootDark,lit:C.bootLit,d:5,h:1.8,w:3.8,detail(z){ink(z,[[19,-13],[17,-9],[18,-4]],1.8,C.bootLine);ink(z,[[-6,-30],[-6,-16],[-7,-5]],1.7,C.bootLine);}});
    for(let i=0;i<4;i++)ink(q,[[2+i*2,-27+i*4.4],[7+i*2.2,-26.4+i*4.2],[11+i*2.4,-28+i*4.2]],1.7,'#cdb68c',false);form(q,[[-14,-5.6,1],[34,-5.6,1],[35.4,-1],[33,1,1],[-13,1,1],[-15,-2]],{fill:'#2b1e22',lit:'#4c3a42',h:1.4,w:2.6});
  },3);g.restore();}
  const finger=(q,x,y,l,w,a,b=0)=>{q.save();q.translate(x,y);q.rotate(a);const p=curve([[-w/2,-2],[-w*.5+b*.4,l*.55],[-w*.34+b,l*.95],[b,l+w*.12],[w*.34+b,l*.95],[w*.5+b*.4,l*.55],[w/2,-2]]);p.sides=curve([[-w/2,0],[-w*.5+b*.4,l*.55],[-w*.34+b,l*.95],[b,l+w*.12],[w*.34+b,l*.95],[w*.5+b*.4,l*.55],[w/2,0]],false);form(q,p,{fill:C.skin,dark:C.skinDark,lit:C.skinLit,d:1.6,h:.8,w:2.6});q.restore();};
  function palm(q){const p=curve([[-7,-12],[7,-12],[10,-3],[9,4],[4,7],[-4,7],[-9,4],[-10,-3]]);p.sides=curve([[7,-10],[10,-3],[9,4],[4,7],[-4,7],[-9,4],[-10,-3],[-7,-10]],false);form(q,p,{fill:C.glove,dark:C.gloveDark,lit:C.gloveLit,d:3,h:1.2,w:3});for(let i=0;i<3;i++)ink(q,[[-4.6+i*4.6,1.6],[-4.4+i*4.6,4.6]],1.4,C.gloveDark,false);}
  const knuckles=(q,n,x,y)=>{for(let i=0;i<n;i++)form(q,box(x+i*4.5,y+(i===3?-.8:0),5,7.6,2.3),{fill:C.skin,dark:C.skinDark,lit:C.skinLit,d:1.6,h:.8,w:2.4});};
  const HANDS={
    loose(q){finger(q,-5.4,4,9,5.2,.1,.6);finger(q,-1,5,10.4,5.4,.02,.6);finger(q,4,4.4,9.4,5.2,-.08,.2);palm(q);finger(q,8,-4,10,5.4,-.26,-1.8);},
    fist(q){palm(q);knuckles(q,4,-9.4,1.6);finger(q,-7,1,11.4,5,-1.34);},
    open(q){finger(q,-7,3,11,5,.42);finger(q,-2.4,5,13.4,5,.14);finger(q,2.4,5,13.2,5,-.12);finger(q,7,3,11,4.8,-.4);palm(q);finger(q,8.6,-4,10.4,5.2,-1);},
    point(q){finger(q,5,4,16,5.2,-.04);palm(q);knuckles(q,3,-9.2,2);finger(q,8,-4,9,5.2,-.5,-2);},
    pick(q){palm(q);knuckles(q,3,-9.2,2.4);form(q,[[2,7],[10,7.6],[6.4,15]],{fill:'#e2c24a',dark:'#a8872a',d:1.6,w:2.2});finger(q,5,2,10.4,5.2,-.1,-.6);finger(q,8.6,-2,9.6,5.2,.06,-2);},
    fret(q){form(q,[[-10,3],[-7,9],[1,12],[9,9],[11,3],[6,-1],[-6,-1]],{fill:C.glove,dark:C.gloveDark,lit:C.gloveLit,d:3,h:1.2,w:3});for(let i=0;i<4;i++)form(q,box(-10+i*5,-7+abs(i-1.5)*.8,5.2,11,2.4),{fill:C.skin,dark:C.skinDark,lit:C.skinLit,d:1.6,h:.8,w:2.4});finger(q,-10,5,8,5,1.9);}
  };
  function hand(g,x,y,kind='loose',rot=0,side=1){g.save();g.translate(x,y);g.rotate(rot);g.scale(side*1.12,1.12);part(g,'cap2:h:'+kind,[-26,-20,52,44],HANDS[kind]||HANDS.loose,3.4);g.restore();}
  /** Manga entera, del hombro al guante, sin puño ni remate que la corte. */
  function arm(g,sh,to,bend,kind,near,ga){
    const [el,h]=reach(sh,to,ARM,bend),a=atan2(h[1]-el[1],h[0]-el[0]),w=[h[0]-cos(a)*9,h[1]-sin(a)*9],p=bone(sh,el,w,[31,27,23,22,17],{open:near?5:3}),b=atan2(el[1]-sh[1],el[0]-sh[0]);
    hand(g,h[0],h[1],kind,kind==='fret'?ga:a-PI/2,near?-1:1);form(g,p,{fill:near?C.cloth:'#6a7a43',dark:fade(g,sh,el,near?C.cloth:'#6a7a43',C.clothDark),ton:C.clothDark,d:7,w:4.4});
    g.save();g.translate(el[0],el[1]);g.rotate((a+b)/2-PI/2+(abs(a-b)>PI?PI:0));const s=bend<0?-1:1;for(const l of [[[8*s,-5],[0,-2],[-6*s,-4]],[[8*s,1],[1,2],[-4*s,1]],[[7*s,7],[1,6]]])ink(g,l,1.9,C.clothLine);g.restore();
    g.save();g.translate(w[0],w[1]);g.rotate(a-PI/2);ink(g,[[-8,-4],[0,-2.4],[8,-4]],1.9,C.clothLine);g.restore();
    if(near){g.save();g.translate(lerp(sh[0],el[0],.44),lerp(sh[1],el[1],.44));g.rotate(b-PI/2);ink(g,[[-9,2],[-3,5],[2,3]],1.9,C.clothLine);g.restore();}
    return h;
  }
  /** Guitarra eléctrica en rayo; (0,0) es el centro de la caja y el mástil sale hacia la derecha. */
  function guitar(c,s=1,tint='#e8384f'){
    c.save();c.scale(s,s);part(c,'guitar:'+tint,[-84,-76,276,150],g=>{
      const dark=shade(tint,-.38),lit=shade(tint,.34);
      form(g,[[30,-8,1],[146,-7,1],[146,7,1],[30,8,1]],{fill:'#8a5530',dark:'#5e361d',lit:'#ad7343',d:3,h:2,w:4.6});g.fillStyle='#f4dfb0';for(let k=0;k<9;k++)g.fillRect(42+k*11.5,-6,1.9,12);for(const k of [2,4,6]){g.beginPath();g.arc(47.5+k*11.5,0,1.9,0,TAU);g.fill();}
      form(g,[[140,-10,1],[150,-17],[182,-24,1],[174,-4],[184,14,1],[152,13],[140,10,1]],{fill:'#2f2238',dark:'#1c1326',lit:'#56456a',d:5,h:2.4,w:5});for(let k=0;k<3;k++){for(const y of [-21-k*1.6,16.5]){form(g,round(152+k*10,y,4.3,4.3),{fill:C.brass,dark:C.brassDark,d:2,w:2.6});}}
      const body=[[44,-14],[20,-28],[-10,-46],[-46,-66,1],[-64,-60],[-46,-22],[-40,-2],[-48,22],[-72,60,1],[-50,68],[-6,44],[24,30],[42,16]];
      form(g,body,{fill:tint,dark,lit,d:11,h:5,w:6.4,detail(q){
        form(q,[[34,-4],[14,-22],[-16,-36],[-26,-28],[-22,0],[-26,30],[-14,36],[14,24],[34,6]],{fill:'#fff6e2',dark:'#d9c6a2',d:5,w:3,line:'#8c2338'});q.fillStyle='#ffffffb0';q.fill(curve([[-54,-56],[-40,-52],[-20,-40],[-24,-37],[-44,-46]]));}});
      for(const x of [-12,9]){form(g,box(x-5.5,-12,11,24,3),{fill:'#2f2238',lit:'#56456a',h:2,w:3});g.fillStyle='#d9d4e8';for(let i=0;i<5;i++){g.beginPath();g.arc(x,-8+i*4,1.3,0,TAU);g.fill();}}
      form(g,box(-34,-9,8,18,2),{fill:'#d9d4e8',dark:'#8f88a6',d:2.4,w:3});for(const [x,y] of [[-32,22],[-18,24]])form(g,round(x,y,4.6),{fill:C.brass,dark:C.brassDark,lit:'#fff0b8',d:2.4,h:1.4,w:2.8});
      g.strokeStyle='#ffffffd8';g.lineWidth=1.15;for(const y of [-4.2,-2.5,-.8,.9,2.6,4.3]){g.beginPath();g.moveTo(-28,y);g.lineTo(168,y*.85);g.stroke();}
    });c.restore();
  }
  function shade(hex,k){const n=parseInt(hex.slice(1),16),f=v=>Math.round(k<0?v*(1+k):v+(255-v)*k);return'rgb('+f(n>>16)+','+f(n>>8&255)+','+f(n&255)+')';}


  // ── Cabeza ── origen en la base del cuello; se dibuja a 1,3 veces
  function skull(g){part(g,'cap2:skull',[-32,-64,66,76],q=>{
    const n=curve([[-9,-16],[7,-14],[8,8],[-10,8]]);n.sides=curve([[-9.4,-6],[-10,4]],false);form(q,n,{fill:'#c67f58',dark:C.skinDark,d:4,w:2.2});q.fillStyle='#8a5236';q.fill(curve([[-12,-20],[10,-18],[9,-3],[1,-1],[-9,-6]]));
    form(q,[[-20,-34],[-25,-35],[-26.5,-28],[-23,-22],[-19,-22]],{fill:C.skin,dark:C.skinDark,lit:C.skinLit,d:2,h:1,w:2.6});ink(q,[[-21,-31.6],[-24,-30],[-22,-26]],1.4,C.skinLine);
    form(q,[[-20,-56],[-20.6,-36],[-18.4,-22],[-10,-9.6],[1,-4.4],[10,-4.8],[17,-10],[21,-20],[22.4,-30],[22,-42],[22,-56]],{fill:C.skin,dark:C.skinDark,lit:C.skinLit,d:6.4,h:1.8,w:3.4,detail(z){
      z.fillStyle=C.skinDark;z.globalAlpha=.75;z.fill(curve([[-30,-60],[30,-60],[30,-43],[16,-42.6],[0,-43.4],[-14,-41],[-30,-36]]));z.globalAlpha=.4;z.fill(round(-1,-32.6,7.6,5.2));z.fill(round(15.4,-32.8,5.6,5));z.fill(curve([[-18,-22],[-8,-19],[-2,-9],[-10,-6],[-20,-14]]));z.globalAlpha=.24;z.fillStyle='#d2543e';z.fill(round(-5,-22,5,3,.2));z.fill(round(18,-22,3.6,3));z.globalAlpha=1;}});
    form(q,[[-21,-56],[-22,-42],[-19.6,-33],[-16.4,-38],[-14,-34],[-12.4,-44],[-11,-56]],{fill:C.hair,dark:'#2e1a10',d:2,w:2.4});
  },3.6);}
  function helmet(g){part(g,'cap2:helmet',[-44,-102,94,62],q=>{
    form(q,[[-37,-46,1],[-34,-54],[-31,-72],[-21,-87],[-3,-95],[17,-93.6],[32,-83],[39,-67],[41,-55],[47,-49,1],[42,-46],[23,-49],[3,-50.4],[-16,-48],[-31,-43.6]],{fill:C.helmet,dark:C.helmetDark,lit:C.helmetLit,d:10,h:2.4,w:4.2,detail(z){
      z.globalAlpha=.34;for(let i=0;i<9;i++){ink(z,[[-42+i*11,-98],[-36+i*11.4,-76],[-35+i*11,-48]],1,C.helmetLine,false);ink(z,[[-44,-92+i*5.6],[0,-98+i*5.6],[48,-89+i*5.6]],1,C.helmetLine,false);}z.globalAlpha=1;ink(z,[[-13,-91],[-7,-74],[-6,-56]],1.8,C.helmetLine);ink(z,[[19,-93],[27,-76],[28.6,-56]],1.8,C.helmetLine);z.fillStyle='#ffffff2e';z.fill(curve([[16,-89],[27,-82],[33,-72],[29,-72],[22,-81],[14,-86]]));}});
    form(q,[[-33.4,-57],[-14,-61],[6,-62.4],[26,-61],[40,-58],[41,-53],[24,-55.6],[4,-57],[-15,-55.4],[-34,-51.6]],{fill:C.leather,dark:C.leatherDark,lit:'#785239',d:1.8,h:1,w:2.4});q.fillStyle=C.brass;q.fill(box(-10,-62,6.4,6.6,1));
    form(q,[[-38,-45.6,1],[-32,-51.6],[-14,-54.6],[5,-56],[24,-54.6],[40,-52],[47.6,-48.6,1],[42,-45.4],[23,-48.6],[3,-50],[-16,-47.6],[-31,-43]],{fill:C.helmetLit,dark:C.helmet,d:2.6,w:3});
  },3.6);}
  /** Ojos, cejas, nariz y boca: líneas del color de la piel, sin aros negros. */
  function face(g,p){
    const kind=p.eyes,[lx,ly]=p.look,Y=-32;
    for(const [x,w,k] of [[-1,7,1],[15.4,5.4,-1]]){
      if(kind==='happy'){ink(g,[[x-w,Y+1.6],[x-w*.4,Y-2.6],[x+w*.4,Y-2.6],[x+w,Y+1.6]],2.4,'#4d2418');continue;}
      if(kind==='closed'){ink(g,[[x-w,Y-.6],[x,Y+2.2],[x+w,Y-.6]],2.4,'#4d2418');continue;}
      if(kind==='wince'){ink(g,[[x-w*.8*k,Y-2.6],[x+w*.7*k,Y+.4],[x-w*.8*k,Y+2.8]],2.2,'#4d2418',false);continue;}
      const h=kind==='wide'?6.2:kind==='half'?3:4.7,e=curve([[x-w,Y+.8,1],[x-w*.45,Y-h*.86],[x+w*.35,Y-h],[x+w,Y-.4,1],[x+w*.4,Y+h*.74],[x-w*.4,Y+h*.72]]);
      g.save();g.fillStyle='#f4ece0';g.fill(e);g.clip(e);const ix=x+lx*w*.36,iy=Y-.2+ly*2.2,r=kind==='wide'?2.9:3.5;g.fillStyle='#6b3f20';g.fill(round(ix,iy,r,r*1.12));g.fillStyle='#a0672f';g.fill(round(ix+.3,iy+1.4,r*.66,r*.5));g.fillStyle='#1c0f12';g.fill(round(ix,iy,r*.52,r*.62));g.fillStyle='#fff';g.fill(round(ix+1.2,iy-1.5,1,1.1));g.fillStyle='#8a5a4a50';g.fillRect(x-9,Y-9,18,5.6);g.restore();
      ink(g,[[x-w-.4,Y+1],[x-w*.45,Y-h*.9],[x+w*.35,Y-h*1.04],[x+w+.6,Y-.6]],2.3,'#3d1c14');ink(g,[[x-w*.5,Y+h*.86],[x+w*.1,Y+h*.96],[x+w*.6,Y+h*.7]],1,C.skinLine);if(kind!=='wide')ink(g,[[x-w*.7,Y-h-1.4],[x,Y-h-2.8],[x+w*.8,Y-h-1.2]],1,C.skinLine);
    }
    const b=p.brow,lift=kind==='wide'?-2.4:0;for(const [x,l,k] of [[-1.4,8,1],[15.8,6,-1]]){const i=b*3*k,y=-41+lift,q=curve([[x-l,y+1.4-i],[x-l*.2,y-1.6-i*.2],[x+l,y+.2+i],[x+l*.9,y+1.8+i],[x,y+1.2],[x-l,y+3-i]]);g.fillStyle=C.hair;g.fill(q);}
    ink(g,[[10.4,-34],[13.6,-26.6],[14,-23.4],[10,-22.2]],1.7,C.skinLine);g.fillStyle=C.skinLit;g.fill(round(11.4,-26,1.4,2.6,-.2));
    const m=p.mouth,x=10.4,y=-14.6,L='#6b2f28';
    if(m==='smile'){ink(g,[[x-7,y-1],[x-2,y+1.6],[x+3,y+1.4],[x+7.4,y-1.8]],2.1,L);ink(g,[[x-3,y+5],[x+.6,y+5.6],[x+4,y+5]],1.1,C.skinLine);}
    else if(m==='flat'){ink(g,[[x-5.4,y+.6],[x,y-.2],[x+5.6,y+.4]],2.1,L);ink(g,[[x-2.6,y+4.6],[x+.6,y+5],[x+3.6,y+4.6]],1.1,C.skinLine);}
    else if(m==='ouch'){ink(g,[[x-6.4,y+1.8],[x-2.4,y-1.4],[x+2,y+.6],[x+6.4,y-1.2]],2.1,L);ink(g,[[x-2,y+4.6],[x+3,y+4.2]],1.1,C.skinLine);}
    else{const S={open:[[x-4,y-1.4],[x,y-3],[x+4.2,y-1.6],[x+4,y+2],[x,y+4],[x-3.8,y+2.2]],scream:[[x-7,y-2.4],[x-1,y-5],[x+7,y-3.4],[x+6.6,y+3],[x+1,y+7],[x-5.6,y+4]],yeah:[[x-7.6,y-2.2,1],[x,y-2.6],[x+8,y-4,1],[x+6,y+2.6],[x+.6,y+5],[x-5,y+2.6]],grin:[[x-7.8,y-2,1],[x,y-1.6],[x+8,y-3.4,1],[x+5.4,y+2.2],[x+.4,y+4],[x-5,y+2.2]],teeth:[[x-7.2,y-2.6,1],[x,y-2.6],[x+7.6,y-3.6,1],[x+6.6,y+2.6],[x,y+3.6],[x-6.2,y+2.6]]}[m],q=curve(S);
      g.save();g.fillStyle='#5a1a22';g.fill(q);g.clip(q);if(m!=='teeth'){g.fillStyle='#c8565c';g.fill(round(x+.8,y+(m==='scream'?6.4:4.8),4.6,2.8));}if(m!=='open'){g.fillStyle='#f6efe2';g.fill(curve([[x-10,y-8,1],[x+10,y-8,1],[x+9,y-1.2],[x,y-(m==='scream'?1.8:.2)],[x-9,y-.6]]));if(m==='teeth'){g.fill(curve([[x-9,y+1.2],[x,y+1.6],[x+9,y+.6],[x+9,y+8,1],[x-9,y+8,1]]));ink(g,[[x-7,y+.4],[x,y+.9],[x+7.4,y-.4]],1,'#8d7468',false);}}g.restore();g.strokeStyle=L;g.lineWidth=1.5;g.lineJoin='round';g.stroke(q);}
  }
  function head(g,p){
    skull(g);face(g,p);const s=[[-20,-46],[-18.4,-26],[-9,-9.6],[4,-3.6]];ink(g,s,3.4,'#4b3018',false);ink(g,s,1.8,C.strapDark,false);g.save();g.translate(2.4,-47);g.scale(.8,.8);g.translate(-3.4,47);helmet(g);g.restore();
  }
  /** Dibuja a Cap de una pieza. o: {x,y,s,flip,rot,pose,t,beat(0-1),strum(0-1),lift} */
  function cap(c,o){
    const s=o.s||1,t=o.t||0,bob=(o.beat||0)*4;let p=o.pose||CAPS.idle,air=0,late=0;if(!p.still){air=sin(t*2.1);late=sin(t*2.1-.7);}
    const L=p.lean,drop=p.drop+bob;c.save();c.translate(o.x,o.y);if(o.rot)c.rotate(o.rot);c.scale((o.flip?-1:1)*s,s*p.stretch);c.translate(0,-p.hop-(o.lift||0));
    const hip=[L*-22,-118+drop*.9],chest=[L*46,-196+drop+p.slump-air*.9],turn=atan2(chest[0]-hip[0],hip[1]-chest[1]),tall=hypot(hip[0]-chest[0],hip[1]-chest[1])/SPINE,on=(x,y)=>[chest[0]+cos(turn)*x-sin(turn)*y*tall,chest[1]+sin(turn)*x+cos(turn)*y*tall],shA=on(-25,10),shB=on(23,10),neck=on(1+p.headX*.5,2),nod=p.tilt+L*.45+sin(t*1.05)*(p.still?0:.012);neck[1]+=p.headY+late*.7;
    const GS=.76,gx=p.gx,gy=p.gy+drop*.35+late*.4,at=(u,v)=>[gx+(cos(p.ga)*u-sin(p.ga)*v)*GS,gy+(sin(p.ga)*u+cos(p.ga)*v)*GS],play=p.guitar>.5,strum=play&&o.strum?o.strum:0;
    const A=play?at(4+sin(t*44)*3*strum,8+cos(t*44)*13*strum):[p.armA[0]+late*.8,p.armA[1]+late*1.1],Bh=play&&!(p.back>.5)?at(p.fret,2):[p.armB[0]-late*.8,p.armB[1]+late*1.1];
    // El lienzo se ciñe a la postura.
    const tip=play?at(196,0):[0,0],hx=neck[0]+sin(nod)*70,hy=neck[1]-cos(nod)*70,xs=[A[0]-30,Bh[0]+30,hx-72,hx+78,p.footA[0]-34,p.footB[0]-34,p.footA[0]+50,p.footB[0]+50,chest[0]-72,chest[0]+50,hip[0]-46,hip[0]+46,tip[0]-24,tip[0]+24],x0=min(...xs),x1=max(...xs),y0=min(hy-70,A[1]-30,Bh[1]-30,play?tip[1]-26:0),y1=max(16,p.footA[1]+14+max(0,p.toes?.[0]||0)*44,p.footB[1]+14+max(0,p.toes?.[1]||0)*44,A[1]+26,Bh[1]+26,hy+70,play?at(-70,60)[1]+8:0);
    figure(c,[x0,y0,x1-x0,y1-y0],g=>{
      g.save();g.translate(...on(-26,26));g.rotate(turn);pack(g);g.restore();
      const far=()=>arm(g,shB,Bh,p.bendB,p.hB,false,p.ga),near=()=>arm(g,shA,A,p.bendA,p.hA,true,p.ga),behind=p.back>.5;
      if(!play&&!behind||behind)far();if(behind&&!play)near();
      for(const k of [1,-1]){const f=k<0?p.footA:p.footB,r=(p.toes?.[k<0?0:1]||0),h=[hip[0]+k*9.5,hip[1]-2],an=[f[0]+sin(r)*ANKLE*1.6,f[1]-ANKLE*1.6*cos(r)],[kn,e]=reach(h,an,LEG,-1),d=atan2(e[1]-kn[1],e[0]-kn[0]);
        boot(g,f[0],f[1],r);form(g,bone(h,kn,[e[0]-cos(d)*2,e[1]-sin(d)*2],[36,33,27,27,22],{open:3}),{fill:k>0?'#6d6940':C.trouser,dark:fade(g,h,kn,k>0?'#6d6940':C.trouser,C.trouserDark),ton:C.trouserDark,d:8,w:4.4});
        g.save();g.translate(kn[0],kn[1]);g.rotate((atan2(kn[1]-h[1],kn[0]-h[0])+d)/2-PI/2);for(const l of [[[-10,-5],[-2,-1],[5,-3]],[[-10,2],[-3,4],[3,3]],[[9,7],[3,10],[-2,9]]])ink(g,l,1.9,C.trouserLine);g.restore();
        g.save();g.translate(e[0],e[1]);g.rotate(d-PI/2);form(g,[[-11,-7],[0,-5],[11,-7],[12,1],[0,4],[-12,1]],{fill:k>0?'#6d6940':C.trouser,dark:C.trouserDark,d:3,w:2.6});g.restore();}
      g.save();g.translate(chest[0],chest[1]);g.rotate(turn);g.scale(1.15,tall);torso(g);g.restore();
      const top=()=>{g.save();g.translate(neck[0],neck[1]);g.rotate(nod);g.scale(HEAD,HEAD);head(g,p);g.restore();};
      if(play){const l=[on(-14,-4),on(8,26),at(26,-10)];ink(g,l,6.4,'#3d2030',false);ink(g,l,4.4,'#7a3148',false);g.save();g.translate(gx,gy);g.rotate(p.ga);guitar(g,GS);g.restore();if(!behind)far();}
      top();if(!(behind&&!play))near();
    },{line:3.7,depth:9,shade:.24,rim:'#ffe2b8',rimA:.24,rimW:2.2});c.restore();
  }
  const REACH=[42,60];
  /** Lo que avanza Cap en una vuelta completa de piernas: con esto los pies no patinan. */
  const pace=run=>4*lerp(REACH[0],REACH[1],run);
  /** Marcha: apoyo, empuje y vuelo de cada pie, cadera que sube al pasar y brazos que van al revés. */
  function capWalk(phase,run=0){
    const r=lerp(REACH[0],REACH[1],run),A=stride(phase+.5,r,lerp(17,36,run)),B=stride(phase,r,lerp(17,36,run)),up=abs(sin((phase+.02)*TAU)),w=cos((phase-.04)*TAU),push=q=>-q[1]-max(0,sin(q[2]))*30,sw=lerp(26,38,run),yy=lerp(-114,-142,run);
    return P({footA:[A[0],push(A)],footB:[B[0],push(B)],toes:[A[2],B[2]],drop:lerp(12,27,run)-up*lerp(9,13,run),armA:[-6+w*sw,yy-abs(w)*lerp(5,12,run)],armB:[8-w*sw,yy-abs(w)*lerp(5,12,run)],lean:.045+run*.13,hop:run*max(0,sin((phase*2+.15)*TAU))*7,headY:sin((phase*2-.12)*TAU)*.8,tilt:-.01+sin((phase*2-.1)*TAU)*.01,mouth:run>.6?'open':'flat',brow:run*.2,hA:run>.4?'fist':'loose',hB:run>.4?'fist':'loose',still:1});
  }
  const api={CAP:C,REST,CAPS,cap,capWalk,pace,guitar,hand,capHands:HANDS,bone,head,shade};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.VeladaCap=api;
})(typeof window!=='undefined'?window:globalThis);
