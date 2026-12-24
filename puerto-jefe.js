(function(root){
  'use strict';
  // Los dos gigantes de Puerto Cobalto: el Coloso del patio y Leviatán, el robot que sale del agua.
  // Aquí están sus piezas y su postura en cada instante. El dibujante pinta lo que devuelve `draws`
  // y las reglas disparan contra lo que devuelve `spots`: así la pieza que se ve es la que se rompe.
  const E=root.PuertoMotor||(typeof require==='function'?require('./puerto-motor'):null),{L,M}=E;
  const {sin,cos,PI,hypot,max,min,abs,atan2}=Math;
  const clamp=(v,a=0,b=1)=>max(a,min(b,v)),lerp=(a,b,t)=>a+(b-a)*t,ease=t=>{t=clamp(t);return t*t*(3-2*t);},V=(a,b,t)=>a.map((v,i)=>lerp(v,b[i],t));
  const add=(a,b,k=1)=>a.map((v,i)=>v+b[i]*k),sub=(a,b)=>a.map((v,i)=>v-b[i]),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],unit=a=>{const l=hypot(...a)||1e-6;return a.map(v=>v/l);};
  // Lleva el eje y de una pieza de largo `size` desde a hasta b; `hint` dice hacia dónde queda su frente.
  function align(a,b,size=1,r=1,hint=[0,0,1]){const d=sub(b,a),l=hypot(...d)||1e-6,y=d.map(v=>v/l);let x=cross(y,hint);if(hypot(...x)<.05)x=cross(y,[1,0,.2]);x=unit(x);const z=cross(x,y),k=l/size;return[x[0]*r,x[1]*r,x[2]*r,0,y[0]*k,y[1]*k,y[2]*k,0,z[0]*r,z[1]*r,z[2]*r,0,a[0],a[1],a[2],1];}
  // Codo: punto intermedio de un brazo de dos tramos, doblado hacia `pole`.
  function elbow(a,b,l1,l2,pole){let d=sub(b,a),l=hypot(...d);const reach=(l1+l2)*.995;if(l>reach){b=add(a,d,reach/l);d=sub(b,a);l=reach;}const u=d.map(v=>v/l),x=(l1*l1-l2*l2+l*l)/(2*l),h=Math.sqrt(max(0,l1*l1-x*x)),dot=pole[0]*u[0]+pole[1]*u[1]+pole[2]*u[2],p=unit(add(pole,u,-dot));return{elbow:add(add(a,u,x),p,h),hand:b};}

  // ── Piezas ──
  const parts={};let b=null;const part=(id,draw)=>{b=parts[id]=E.builder();draw(b);};
  const box=(...a)=>b.box(...a),tube=(...a)=>b.tube(...a),ball=(...a)=>b.ball(...a);
  const STEEL=0x8fa6cf,DEEP=0x5f7194,ORANGE=0xf08434,DARK=0x4a5468,SKIN=0xc07ad2;
  const lying=(x,y,z,yaw,pitch,draw)=>{b.push(M.move(x,y,z),M.ry(yaw),M.rx(pitch));draw();b.pop();};
  // Coloso: carne con ventosas, coraza dorada y cráneo largo.
  part('tenta',()=>tube(0,0,0,1,1,{side:L.carne,sides:12,tint:SKIN,wrap:3,fit:true,top:null}));
  part('nudo',()=>ball(0,0,0,1,{side:L.carne,tint:SKIN,sides:12,rings:7,uv:2}));
  part('tronco',()=>{b.push(M.scale(1,1,.82));tube(0,0,0,3.1,3.4,{side:L.carne,sides:18,r2:2.3,tint:SKIN,uv:.3,top:null});tube(0,3.4,0,2.3,3.6,{side:L.carne,sides:18,r2:3.3,tint:SKIN,uv:.3,top:null});tube(0,7,0,3.3,1.7,{side:L.carne,sides:18,r2:1.5,tint:SKIN,uv:.3});b.pop();
    // Peto: tres placas solapadas con gema; hombreras con cuernos.
    for(let i=0;i<3;i++){const y=2.4+i*1.75,w=2.3+i*.62;b.push(M.move(0,y,1.35+i*.28),M.rx(-.16));for(const s of [-1,1]){b.push(M.ry(s*.42));box(s*w*.5,0,.7,w,1.9,.5,{side:L.dorado,taper:.12,uv:.4});b.pop();}ball(0,.95,1.34,.42+.12*i,{side:L.cristal,sides:10,rings:6,uv:1});b.pop();}
    for(const s of [-1,1]){b.push(M.move(s*3.2,7.2,0),M.rz(-s*.42));ball(0,0,0,1.75,{side:L.dorado,sides:14,rings:7,sy:.72,uv:2});for(let i=0;i<3;i++){b.push(M.move(s*(.2+i*.62),.7-i*.24,-.7+i*.4),M.rz(-s*(.25+i*.42)));tube(0,0,0,.42-.06*i,2.5-.5*i,{side:L.dorado,sides:7,r2:.03});b.pop();}ball(s*.5,.1,1.36,.4,{side:L.cristal,sides:9,rings:5,uv:1});b.pop();}
    for(let i=0;i<5;i++)lying(0,8.2-i*1.5,-2.4,0,-.9,()=>tube(0,0,0,.38,1.7-.2*i,{side:L.dorado,sides:6,r2:.03}));});
  part('craneo',()=>{
    // Bóveda larga hacia atrás, frente ancha y pómulos; mira a +z.
    b.push(M.rx(-.38));b.push(M.scale(.92,.86,1.75));ball(0,.4,-.6,1.72,{side:L.hueso,sides:18,rings:11,uv:2});b.pop();b.pop();b.push(M.scale(1,.92,1));ball(0,-.05,.9,1.42,{side:L.hueso,sides:16,rings:9,uv:2});b.pop();
    for(const s of [-1,1]){b.push(M.move(s*.92,-.62,1.5),M.rz(s*.3));ball(0,0,0,.5,{side:L.hueso,sides:10,rings:6});b.pop();b.push(M.move(s*.66,.12,1.98),M.rz(-s*.5));ball(0,0,0,.36,{side:L.cristal,sides:10,rings:6,sy:.55,uv:1});b.pop();b.push(M.move(s*.68,.44,1.86),M.rz(-s*.42));box(0,0,0,.95,.2,.5,{side:L.hueso,tint:0xc8b0b4});b.pop();for(let i=0;i<3;i++)lying(s*1.2,-.6-i*.24,-.4-i*.5,s*.4,-1.9,()=>tube(0,0,0,.18,1.5,{side:L.carne,tint:SKIN,sides:6,r2:.04}));}
    for(let i=0;i<9;i++){const a=(i-4)*.26;b.push(M.move(sin(a)*1.02,-.92,1.0+cos(a)*.98),M.rx(PI));tube(0,0,0,.11,.5+.16*(i%2),{side:L.hueso,sides:5,r2:.01});b.pop();}});
  part('mandibula',()=>{b.push(M.scale(1,.55,1.1));ball(0,-.2,.9,1.08,{side:L.hueso,tint:0xe8d4d4,sides:14,rings:7,from:PI*.42});b.pop();box(0,-.18,.95,1.5,.12,1.3,{side:L.carne,tint:0x8a3a58});for(let i=0;i<8;i++){const a=(i-3.5)*.28;tube(sin(a)*.94,-.12,.95+cos(a)*.98,.1,.42+.14*(i%2),{side:L.hueso,sides:5,r2:.01});}});

  // Leviatán: cada pieza con su origen en la articulación.
  const bolts=(x,y,z,n,step,r=.12)=>{for(let i=0;i<n;i++)lying(x+(i-(n-1)/2)*step,y,z,0,PI/2,()=>tube(0,0,0,r,.12,{side:L.pintura,tint:0xc8d0de,sides:6}));};
  part('jCadera',()=>{tube(0,-12,0,3.6,13,{side:L.paneles,tint:DEEP,sides:16,r2:3,uv:.2});for(const s of [-1,1]){tube(s*3.6,-12,.4,1.7,13.4,{side:L.acero,tint:STEEL,sides:12,r2:1.8,uv:.25});box(s*3.6,.2,1.7,2.6,1.7,.7,{side:L.acero,tint:ORANGE,taper:.2,uv:.3});}box(0,-.4,0,8.4,1.5,5,{side:L.acero,tint:STEEL,taper:.3,uv:.25});box(0,-.2,2.5,5.6,1,.4,{side:L.peligro,uv:.35});for(let i=0;i<7;i++){const a=i/7*2*PI;lying(cos(a)*1.5,1,sin(a)*1.2,0,0,()=>tube(0,0,0,.42,2.6,{side:L.mangueras,sides:8,tint:0xc0c8d8,wrap:1}));}});
  part('jTorso',()=>{
    // Cuba de ocho caras con costillas; el hueco central guarda el núcleo.
    tube(0,.6,0,3.3,2.4,{side:L.mangueras,sides:14,r2:3.9,tint:0x9aa4b8,uv:.3});box(0,2.6,-.4,12.4,3,6.2,{side:L.paneles,tint:DEEP,uv:.22,taper:-.2,under:true});box(0,5.4,-.4,13.2,4.6,6.6,{side:L.acero,tint:STEEL,uv:.22,taper:.9});
    for(const s of [-1,1]){box(s*4.5,2.2,2.9,3.4,1,.5,{side:L.peligro,uv:.4});box(s*6.2,9.6,-.6,2.8,.9,4.4,{side:L.acero,tint:ORANGE,taper:.24,uv:.3});lying(s*4,8.4,-3.6,0,-.5,()=>{tube(0,0,0,.8,4.4,{side:L.paneles,tint:DARK,sides:10});tube(0,4.2,0,.95,.5,{side:L.peligro,sides:10,wrap:2});});for(let i=0;i<4;i++)box(s*6.72,5.9+i*.9,.6,.3,.4,3.2,{side:L.pintura,tint:DARK});}
    tube(0,9.8,0,1.9,.9,{side:L.mangueras,sides:14,r2:1.5,tint:0x9aa4b8});b.push(M.move(0,6.6,2.5),M.rx(PI/2));tube(0,0,0,2.5,.9,{side:L.paneles,tint:DARK,sides:18,uv:.3});tube(0,.88,0,2.05,.05,{side:L.pintura,tint:0x23262f,sides:18});for(let i=0;i<8;i++){const a=i*PI/4;b.push(M.ry(a),M.move(2.2,.85,0));b.box(0,0,0,.5,.3,.8,{side:L.pintura,tint:0xb9bfca});b.pop();}b.pop();bolts(0,9.3,2.55,6,1.5);});
  part('jNucleo',()=>{ball(0,0,0,1.5,{side:L.nucleo,sides:16,rings:9,uv:2});for(let i=0;i<3;i++){b.push(M.rz(i*PI/3));box(0,-1.9,.9,.34,3.8,.3,{side:L.pintura,tint:DARK});b.pop();}});
  const plate=s=>()=>{b.push(M.ry(-s*.16));box(s*1.55,-2.6,0,3.1,5.2,.95,{side:L.acero,tint:ORANGE,taper:.26,uv:.3});box(s*1.6,-1.9,.8,2.1,1.2,.3,{side:L.peligro,uv:.5});box(s*1.5,.2,.8,1.5,1.7,.25,{side:L.paneles,tint:DEEP,taper:.1});for(const y of [-2.2,2])for(const x of [.5,2.6])lying(s*x,y,.75,0,PI/2,()=>tube(0,0,0,.17,.2,{side:L.pintura,tint:0xd8dee8,sides:6}));b.pop();};
  part('placaL',plate(-1));part('placaR',plate(1));
  part('jCabeza',()=>{tube(0,-1,0,1.1,1.6,{side:L.mangueras,sides:12,tint:0x9aa4b8});box(0,.3,0,4,2.7,3.8,{side:L.acero,tint:STEEL,taper:.5,uv:.3});box(0,.1,1.6,3,1.1,1.1,{side:L.paneles,tint:DEEP,taper:.16});for(let i=0;i<4;i++)box(-1+i*.66,.24,2.2,.3,.66,.12,{side:L.pintura,tint:0x23262f});box(0,2.8,-.2,1.1,1.1,3.2,{side:L.acero,tint:ORANGE,taper:.3,uv:.4});for(const s of [-1,1]){tube(s*2.2,1.2,-.5,.5,1.4,{side:L.paneles,tint:DARK,sides:9});b.push(M.move(s*2.2,2.5,-.5),M.rz(-s*.3));tube(0,0,0,.12,3,{side:L.pintura,tint:0xd8dee8,sides:6,r2:.03});b.pop();}});
  part('jVisor',()=>{box(0,-.46,0,3.1,.95,.5,{side:L.nucleo,uv:.4,tint:0xffb070});box(0,.46,.02,3.5,.26,.7,{side:L.acero,tint:ORANGE});box(0,-.68,.02,3.5,.24,.7,{side:L.acero,tint:ORANGE});});
  part('jPod',()=>{box(0,0,0,4.2,2.8,4.6,{side:L.acero,tint:STEEL,taper:.16,uv:.28});box(0,.16,2.28,3.8,2.4,.2,{side:L.pintura,tint:0x23262f});for(let i=0;i<3;i++)for(let j=0;j<2;j++)lying(-1.2+i*1.2,.78+j*1.16,2.2,0,PI/2,()=>{tube(0,0,0,.5,.34,{side:L.pintura,tint:ORANGE,sides:10,top:L.asfalto});tube(0,.02,0,.26,.4,{side:L.pintura,tint:0xd23a2c,sides:8,r2:.06});});box(0,-.6,-.2,2.4,.7,2.6,{side:L.paneles,tint:DARK});});
  part('jTapa',()=>{box(0,-2.5,.12,4,2.6,.22,{side:L.acero,tint:ORANGE,uv:.3});box(0,-1.6,.26,2.6,.7,.1,{side:L.peligro,uv:.5});});
  // Brazo (largo 6.2) y antebrazos (largo 6.6): el eje y va del hombro a la mano.
  part('jBrazo',()=>{ball(0,0,0,1.7,{side:L.acero,tint:ORANGE,sides:14,rings:8,uv:2});tube(0,1,0,.95,4.4,{side:L.mangueras,sides:12,tint:0xb0b8c8,uv:.4});for(const s of [-1,1])box(s*1.05,1.3,0,.6,3.6,1.5,{side:L.acero,tint:STEEL,uv:.3});tube(0,1.2,-1.05,.34,3.8,{side:L.pintura,tint:0xd8dee8,sides:8});b.push(M.move(-1.7,6.2,0),M.rz(-PI/2));tube(0,0,0,1.15,3.4,{side:L.paneles,tint:DARK,sides:14,bottom:true});b.pop();});
  part('jCanon',()=>{tube(0,.4,0,1.5,3.2,{side:L.acero,tint:STEEL,sides:14,r2:1.8,uv:.28});tube(0,3.4,0,1.95,.7,{side:L.peligro,sides:14,wrap:4});tube(0,4,0,1.35,3.4,{side:L.paneles,tint:DEEP,sides:14,r2:1.2,uv:.3,top:L.asfalto});for(let i=0;i<4;i++){b.push(M.ry(i*PI/2+PI/4),M.move(1.5,3.9,0));box(0,0,0,.5,3.8,.6,{side:L.acero,tint:ORANGE,taper:.1,uv:.4});b.pop();}tube(0,7.2,0,1.42,.4,{side:L.pintura,tint:0xb9bfca,sides:14,top:L.asfalto});box(0,.8,-1.7,1.6,2.6,1,{side:L.municion,uv:.4});});
  part('jAnte',()=>{tube(0,.4,0,1.2,5,{side:L.acero,tint:STEEL,sides:12,r2:1.6,uv:.3});box(0,1,1.4,2,3.6,.6,{side:L.acero,tint:ORANGE,taper:.2,uv:.35});tube(0,5.2,0,1.7,.8,{side:L.peligro,sides:12,wrap:3});box(0,5.9,0,3.2,1.6,1.6,{side:L.paneles,tint:DARK,uv:.4});b.push(M.move(0,6.7,.86),M.rx(PI/2));tube(0,0,0,.72,.24,{side:L.pintura,tint:0xb9bfca,sides:12,top:L.nucleo});b.pop();});
  part('jDedo',()=>{box(0,0,0,.95,2.1,1,{side:L.acero,tint:STEEL,uv:.4});b.push(M.move(0,2,0),M.rx(.55));ball(0,0,0,.62,{side:L.pintura,tint:DARK,sides:9,rings:5});box(0,.1,0,.82,1.9,.86,{side:L.acero,tint:ORANGE,taper:.12,uv:.4});tube(0,1.9,0,.42,1,{side:L.pintura,tint:0xd8dee8,sides:6,r2:.04});b.pop();});

  // ═════════ Coloso ═════════
  const COLOSSUS={at:[1,0,-128.6],piles:[[-10.6,0,-126.6],[12.4,0,-126.6]]};
  // Tentáculo: curva de cuatro puntos con ondulación; se devuelve como tramos solapados.
  function tentacle(draws,p,r0,r1,n,wave,o){let last=null;for(let i=0;i<=n;i++){const k=i/n,c=1-k,q=[0,1,2].map(a=>c*c*c*p[0][a]+3*c*c*k*p[1][a]+3*c*k*k*p[2][a]+k*k*k*p[3][a]);const w=wave(k);q[0]+=w[0];q[1]=q[1]+w[1];q[2]+=w[2];const r=lerp(r0,r1,k**.8);if(last){draws.push(['tenta',align(last.q,q,1,last.r,[0,-1,.35]),o]);}draws.push(['nudo',M.chain(M.move(...q),M.scale(r*1.015)),o]);last={q,r};}return last.q;}
  // g: {mode,t,side,hurt,rise,dead}. Devuelve piezas, puntos vulnerables y la garra que sujeta la caja.
  function giant(g,time){
    const draws=[],o=g.hurt>0?{glow:[1,.86,.9,-.5*min(1,g.hurt*5)]}:{},A=COLOSSUS.at,dead=g.mode==='dying'?clamp(g.t/3.4):0,sag=ease(dead*1.25),up=ease(g.rise??1),side=g.side||1,u=g.t;
    const sway=sin(time*1.1)*.5,breath=sin(time*1.9)*.16;let lean=0,twist=0,jaw=.18+.1*sin(time*2.3),nod=0;
    // Agarrar, levantar, balancear y soltar: 0–.9 baja a la pila, –1.7 levanta, –2.3 lanza, –3 vuelve.
    const pile=COLOSSUS.piles[side<0?0:1],rest=s=>[A[0]+s*(6.4+.5*sin(time*1.4+s)),6.2+1.1*sin(time*1.2+s*2),A[2]+3.6+.8*cos(time*1.5+s)];let hand={[-1]:rest(-1),[1]:rest(1)};
    if(g.mode==='throw'){const high=[A[0]+side*4.4,15.2,A[2]-2.4],front=[A[0]+side*1.4,9.2,A[2]+8.6],low=[pile[0],pile[1]+1.5,pile[2]+.4],h=u<.9?V(rest(side),low,ease(u/.9)):u<1.7?V(low,high,ease((u-.9)/.8)):u<2.12?V(high,front,ease((u-1.7)/.34)):V(front,rest(side),ease((u-2.12)/.9));hand[side]=h;twist=side*(u<.9?.4*ease(u/.9):u<1.7?lerp(.4,.62,ease((u-.9)/.8)):u<2.12?lerp(.62,-.42,ease((u-1.7)/.34)):lerp(-.42,0,ease((u-2.12)/.8)));lean=u<1.7?-.10*ease((u-.8)/.9):u<2.12?lerp(-.10,.32,ease((u-1.7)/.34)):lerp(.32,0,ease((u-2.12)/.9));jaw=u>1.5&&u<2.6?.7:.2;}
    if(g.mode==='roar'){const k=sin(clamp(u/1.8)*PI);jaw=.2+.75*k;lean=-.22*k;nod=-.42*k;for(const s of [-1,1])hand[s]=V(rest(s),[A[0]+s*8.4,14.6+.6*sin(time*18),A[2]+1],k);}
    if(g.mode==='hurt'){const k=sin(clamp(u/.7)*PI);lean=-.3*k;twist=.3*k*side;nod=-.5*k;jaw=.8*k;for(const s of [-1,1])hand[s]=V(rest(s),[A[0]+s*5,10,A[2]-2],k);}
    if(dead){lean=.75*sag;nod=.7*sag-.7*sin(clamp(dead*2.4)*PI);jaw=.8*(1-sag);for(const s of [-1,1])hand[s]=V(rest(s),[A[0]+s*8.6,.8,A[2]+5.6],sag);}
    const base=M.chain(M.move(A[0]+sway*.5,A[1]-15*(1-up)-3.4*sag*0,A[2]),M.ry(twist*.6)),body=M.chain(base,M.move(0,1.9-1.5*sag,0),M.rx(lean),M.rz(-sway*.05),M.scale(1+breath*.12,1-.46*sag,1+breath*.12));
    if(up<1)for(const s of [-1,1])hand[s][1]-=15*(1-up);
    draws.push(['tronco',body,o]);const neck0=M.point(body,0,8,.2),neck1=M.point(M.chain(body,M.ry(twist*.4)),sway*.4,11+breath,1.7);tentacle(draws,[neck0,add(neck0,[0,1.2,-.3]),add(neck1,[0,-.8,-.9]),neck1],1.35,1.02,5,()=>[0,0,0],o);
    const skull=M.chain(M.move(...neck1),M.ry(twist*.8+.16*sin(time*.8)),M.rx(lean*.5+nod+.08*sin(time*1.6)),M.rz(.08*sin(time*1.1)),M.move(0,.75,.25),M.scale(1.22));draws.push(['craneo',skull,o],['mandibula',M.chain(skull,M.move(0,-.62,.05),M.rx(jaw)),o]);
    const claws={};for(const s of [-1,1]){const S=M.point(body,s*3.3,7,.2),H=hand[s],mid=add(V(S,H,.45),[s*2.6,1.5-1.8*sag,-.6]);claws[s]=tentacle(draws,[S,add(S,[s*2.4,1.6*(1-sag),0]),mid,H],1.12,.42,11,k=>[.35*sin(time*2.2+k*6+s)*k*(1-k)*3,.3*sin(time*1.9+k*7)*k*(1-k)*3,0],o);
      // Punta enroscada alrededor de la presa.
      let a=claws[s];const f=add(a,[-s*.9,-.9,1]);tentacle(draws,[a,add(a,[s*.3,-1.1,.8]),add(f,[s*.6,-.8,.3]),f],.42,.14,5,()=>[0,0,0],o);}
    for(let i=0;i<7;i++){const a=-.35+i/6*(PI+.7),r=6.2+1.3*sin(i*2.4),c=cos(a),z=sin(a),root0=M.point(base,c*2,1.5-sag*.9,z*1.5),tip=M.point(base,c*r*1.12,.7+.9*max(0,sin(time*1.3+i*1.8))*(1-sag),z*r*.8);tentacle(draws,[root0,add(root0,[c*2.2,-.3,z*1.6]),add(tip,[-c*1.4,1.6*(1-sag),.6]),tip],1.25,.26,9,k=>[.5*sin(time*1.5+k*7+i)*k,.12*sin(time*2+k*5+i),.5*cos(time*1.4+k*6+i*2)*k],o);}
    const at=(m,x,y,z,r)=>[...M.point(m,x,y,z),r],eyes=[-1,1].map(s=>M.point(skull,s*.66,.12,2.2));
    return{draws,spots:{head:at(skull,0,.2,.7,2.4),chest:at(body,0,5.4,1.6,3)},eyes,gems:[2.4,4.15,5.9].map((y,i)=>M.point(body,0,y+1.1,2.9+i*.2)),hand:claws[side],hands:claws,mouth:M.point(skull,0,-.8,2),up,sag};
  }

  // ═════════ Leviatán ═════════
  const HOME=[187,2.6,-204];
  const PARTS=[
    {id:'podL',name:'Lanzamisiles izquierdo',hp:46},{id:'podR',name:'Lanzamisiles derecho',hp:46},{id:'cannon',name:'Brazo cañón',hp:78},
    {id:'claw',name:'Brazo garra',hp:78},{id:'plateL',name:'Placa izquierda',hp:58},{id:'plateR',name:'Placa derecha',hp:58},
    {id:'visor',name:'Visor',hp:74},{id:'core',name:'Núcleo',hp:150}];
  // b: {rise,parts:{id:{hp,max,dead,hurt}},move:{id,t},stun,down}. eye: dónde está quien mira.
  function leviathan(b,time,eye=[180,8.8,-177]){
    const draws=[],P=b.parts||{},gone=id=>!!P[id]?.dead,mv=b.move||{id:'idle',t:0},u=mv.t,down=ease((b.down||0)/4.6),stun=b.stun>0?min(1,b.stun*2):0;
    const look=id=>{const p=P[id],o={};if(p?.hurt>0)o.glow=[1,.92,.8,-.62*min(1,p.hurt*7)];const k=p?p.hp/p.max:1;o.tint=k<.34?[.62,.52,.5]:k<.67?[.84,.76,.74]:[1,1,1];return o;},plain={tint:b.phase>1?[.9,.86,.86]:[1,1,1]};
    let slide=0,lean=0,twist=0,hands={};const rest=s=>[s*10,4.4+.5*sin(time*1.1+s),4.4];hands[1]=rest(1);hands[-1]=rest(-1);let open=0,grip=.35,charge=0;
    const face=atan2(eye[0]-HOME[0],eye[2]-HOME[2]),dist=hypot(eye[0]-HOME[0],eye[2]-HOME[2]),ey=eye[1]-HOME[1];
    if(mv.id==='missiles')open=ease(u/.5)*(1-ease((u-2.6)/.5));
    if(mv.id==='cannon'){const k=ease(u/.6)*(1-ease((u-2.5)/.7)),kick=u>1.9&&u<2.5?.6*(1-(u-1.9)/.6):0,S=[7.6,12.2,0],d=unit([0-S[0],ey-S[1]-.6,dist]);hands[1]=V(rest(1),add(S,d,12.4-1.8*kick),k);twist=-.22*k;lean=.06*k-.1*kick;charge=clamp((u-.5)/1.4)*(u<2.5?1:0);}
    if(mv.id==='slam'){const a=ease(u/1.15),h=ease((u-1.35)/.2),r=ease((u-2.1)/.8),up=[-6.6,22.5,3],deck=[-.6,5.6,12.4];slide=(5.4*a+3.4*h)*(1-r);hands[-1]=V(V(V(rest(-1),up,a),deck,h),rest(-1),r);lean=(lerp(-.12*a,.34,h))*(1-r);twist=lerp(-.25*a,.24,h)*(1-r);grip=lerp(.35,1.05,a)*(1-h)+.1*h;}
    if(mv.id==='hurl'){const g=ease(u/.8),w=ease((u-.8)/.8),t=ease((u-1.75)/.26),r=ease((u-2.2)/.7),low=[-9.5,.6,6.5],hi=[-8.6,20.5,-3],fr=[-2,14.5,11.5];hands[-1]=V(V(V(V(rest(-1),low,g),hi,w),fr,t),rest(-1),r);twist=lerp(lerp(-.1*g,-.5*w-.1,w),.35,t)*(1-r);lean=lerp(lerp(.16*g,-.12,w),.28,t)*(1-r);grip=u<.7?.9:u<1.9?.12:.8;}
    if(mv.id==='sweep'){charge=clamp(u/1.3)*(u<3.3?1:0);lean=.1*ease(u/.8)*(1-ease((u-3.3)/.6));hands[-1]=V(rest(-1),[-9.4,13,2],ease(u/.8)*(1-ease((u-3.3)/.6)));hands[1]=V(rest(1),[9.4,13,2],ease(u/.8)*(1-ease((u-3.3)/.6)));}
    if(mv.id==='roar'){const k=sin(clamp(u/2.2)*PI);lean=-.16*k;hands[-1]=V(rest(-1),[-11.5,18.5,2],k);hands[1]=V(rest(1),[11.5,18.5,2],k);grip=1*k+.35*(1-k);}
    if(stun||down){const k=max(stun,down);lean=lerp(lean,.26+.5*down,k);twist=lerp(twist,.12*sin(time*9)*(1-down),k);hands[-1]=V(hands[-1],[-8,2.5-3*down,6],k);hands[1]=V(hands[1],[8.6,1.6-3*down,6],k);}
    const rise=ease(b.rise??1),shake=(1-rise)*.1+stun*.06+(b.down?.12:0),y=HOME[1]-31*(1-rise)-26*ease(((b.down||0)-1.6)/3.4)+.3*sin(time*.9);
    const base=M.chain(M.move(HOME[0]+shake*sin(time*41),y,HOME[2]+shake*sin(time*37)),M.ry(face),M.move(0,0,slide)),hips=M.chain(base,M.move(0,3.2,0),M.rz(.03*sin(time*.8))),torso=M.chain(hips,M.move(0,.7,0),M.ry(twist),M.rx(lean),M.rz(.03*sin(time*.8+1)-.2*down));
    draws.push(['jCadera',hips,plain],['jTorso',torso,plain]);const bare=gone('plateL')&&gone('plateR'),core=M.chain(torso,M.move(0,6.6,bare?2.9:1.3)),spots={},at=(m,x,y,z,r)=>[...M.point(m,x,y,z),r];
    draws.push(['jNucleo',M.chain(core,M.rz(time*(bare?1.6:.5)),M.scale(1+.05*sin(time*7))),{...look('core'),tint:gone('core')?[.3,.3,.34]:[1,1,1]}]);if(bare&&!gone('core'))spots.core=at(core,0,0,.4,2.1);
    for(const [id,s]of [['plateL',-1],['plateR',1]])if(!gone(id)){draws.push([s<0?'placaL':'placaR',M.chain(torso,M.move(s*.12,6.6,3.7)),look(id)]);spots[id]=at(torso,s*1.75,6.6,4.2,1.95);}
    const head=M.chain(torso,M.move(0,11.2,.3),M.ry(-twist*.8+.12*sin(time*.7)),M.rx(-lean*.8-.08+.3*down));draws.push(['jCabeza',head,plain]);if(!gone('visor')){draws.push(['jVisor',M.chain(head,M.move(0,2.05,2)),look('visor')]);spots.visor=at(head,0,2,2.2,1.75);}
    for(const [id,s]of [['podL',-1],['podR',1]]){const m=M.chain(torso,M.move(s*5.4,10.6,-.6),M.rx(-.10));if(!gone(id)){draws.push(['jPod',m,look(id)],['jTapa',M.chain(m,M.move(0,2.72,2.34),M.rx(-2.1*open)),look(id)]);spots[id]=at(m,0,1.4,1.4,2.4);}}
    const local=v=>M.point(M.chain(base,M.move(0,2.2,0)),v[0],v[1]-2.2,v[2]),joints={};let muzzle=null,palm=null,clawM=null;
    for(const [id,s]of [['cannon',1],['claw',-1]]){const S=M.point(torso,s*7.6,8.4,0),target=local(hands[s]),q=elbow(S,target,6.2,gone(id)?1:s>0?7.4:6.6,unit([s*1,-.9,-.5])),o=look(id);joints[id]=q;draws.push(['jBrazo',align(S,q.elbow,6.2),{tint:gone(id)?[.5,.45,.45]:[1,1,1]}]);
      if(gone(id))continue;if(s>0){draws.push(['jCanon',align(q.elbow,q.hand,7.4),o]);muzzle=add(q.hand,unit(sub(q.hand,q.elbow)),.3);spots.cannon=[...V(q.elbow,q.hand,.62),2.15];}
      else{const m=align(q.elbow,q.hand,6.6,1,unit(sub(eye,q.hand)));clawM=m;draws.push(['jAnte',m,o]);for(let i=0;i<4;i++){const a=(i-1.5)*.9;draws.push(['jDedo',M.chain(m,M.move(-1.35+i*.9,7.2,i===0||i===3?.25:-.35),M.rz(-(i-1.5)*.24*grip*1.8),M.rx(-.5+grip*.5)),o]);void a;}palm=M.point(m,0,6.9,.9);spots.claw=[...M.point(m,0,5.6,.4),2.5];}}
    return{draws,spots,muzzle,palm,claw:clawM&&M.point(clawM,0,9.6,.4),eye:M.point(head,0,2.05,2.7),core:M.point(core,0,0,1.2),pods:{podL:[0,1,2,3,4,5].map(i=>M.point(M.chain(torso,M.move(-5.4,10.6,-.6),M.rx(-.10)),-1.2+(i%3)*1.2,.78+Math.floor(i/3)*1.16,2.8)),podR:[0,1,2,3,4,5].map(i=>M.point(M.chain(torso,M.move(5.4,10.6,-.6),M.rx(-.10)),-1.2+(i%3)*1.2,.78+Math.floor(i/3)*1.16,2.8))},stumps:{cannon:joints.cannon.elbow,claw:joints.claw.elbow,podL:M.point(torso,-5.4,10.8,-.6),podR:M.point(torso,5.4,10.8,-.6),visor:M.point(head,0,2,2),plateL:M.point(torso,-1.8,6.6,3.6),plateR:M.point(torso,1.8,6.6,3.6),core:M.point(core,0,0,.8)},torso:M.point(torso,0,6,0),head:M.point(head,0,2,0),charge,open,water:[base[12],-1.7,base[14]],rise};
  }
  const api={parts,giant,leviathan,COLOSSUS,HOME,PARTS,align,elbow};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.PuertoJefe=api;
})(typeof window!=='undefined'?window:globalThis);
