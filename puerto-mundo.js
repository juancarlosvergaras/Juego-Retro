(function(root){
  'use strict';
  // Puerto Cobalto en tres dimensiones: oficinas, patio de contenedores, muelle, barco y proa.
  // Es geometría pura (metros; x a la derecha, y arriba, −z hacia el mar): la usan el dibujante, las
  // reglas (qué tapa a quién) y las pruebas. Las paradas y el camino de la cámara también viven aquí.
  const E=root.PuertoMotor||(typeof require==='function'?require('./puerto-motor'):null),{L,M}=E;
  const {sin,cos,PI,hypot,max,min,abs,atan2}=Math;
  const hash=n=>{const v=sin(n*127.1+311.7)*43758.5453;return v-Math.floor(v);};
  const EYE=1.65,DECK=7.2,SEA=-1.7,PAINT={rojo:0xc4523a,naranja:0xd97a35,teja:0xa8453c,verde:0x4f8f5a,mar:0x2e8f91,azul:0x3a62a4,noche:0x3c4470,mostaza:0xdba23c,gris:0xa2a8b4,crema:0xdccfae,ciruela:0x83456c,blanco:0xe6e2da};
  const TONES=[PAINT.rojo,PAINT.mar,PAINT.azul,PAINT.mostaza,PAINT.verde,PAINT.gris,PAINT.ciruela,PAINT.naranja,PAINT.teja,PAINT.crema];

  // Patrullas de la línea policial: el Coloso las aplasta, así que se dibujan aparte.
  const POLICE=[[-6.4,-112.6,1.2],[1.4,-113.6,1.75],[9.2,-112.4,1.95],[15.4,-117,.6]];

  // ── Obra: las piezas se apuntan por zonas; `solid` además tapa disparos ──
  const zones={},solids=[];let zone=null;
  const use=id=>zone=zones[id]||(zones[id]=E.builder());
  const block=(x,y,z,w,h,d,tag=zoneName)=>solids.push({a:[x-w/2,y,z-d/2],b:[x+w/2,y+h,z+d/2],tag});
  let zoneName='';const area=(id,draw)=>{zoneName=id;draw(use(id));};
  const box=(x,y,z,w,h,d,o)=>zone.box(x,y,z,w,h,d,o);
  const solid=(x,y,z,w,h,d,o)=>{box(x,y,z,w,h,d,o);block(x,y,z,w,h,d);};
  // Lámina orientada: s mira a +z, n a −z, e a +x, w a −x. (x, y, z) es el centro de su base.
  function pane(face,x,y,z,w,h,layer,o={}){
    const u=o.u??1,v=o.v??1,t=E.color(o.tint),a=w/2,band=o.band,v0=band===undefined?0:band/4+.004,v1=band===undefined?v:(band+1)/4-.004;
    const p={s:[[x-a,y,z],[x+a,y,z],[x+a,y+h,z],[x-a,y+h,z]],n:[[x+a,y,z],[x-a,y,z],[x-a,y+h,z],[x+a,y+h,z]],e:[[x,y,z+a],[x,y,z-a],[x,y+h,z-a],[x,y+h,z+a]],w:[[x,y,z-a],[x,y,z+a],[x,y+h,z+a],[x,y+h,z-a]]}[face];
    zone.quad(p,[[0,v1],[u,v1],[u,v0],[0,v0]],layer,t);
  }
  const floor=(x0,z0,x1,z1,y,layer,o)=>zone.ground(x0,z0,x1,z1,y,layer,o);
  const rail=(x0,z0,x1,z1,y,h=1.05)=>zone.sheet([x0,y,z0],[x1,y,z1],h,L.baranda,{u:1/1.6,fit:false,uv:1/1.05});
  const tube=(x,y,z,r,h,o)=>zone.tube(x,y,z,r,h,o);
  // Tubo tumbado entre dos puntos.
  function pipe(a,b,r,o){const d=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],l=hypot(...d),yaw=atan2(d[0],d[2]),lean=Math.acos(d[1]/l);zone.push(M.move(...a),M.ry(yaw),M.rx(lean));zone.tube(0,0,0,r,l,o);zone.pop();}

  // ── Contenedores ── eje largo en z si turn=0, en x si turn=1.
  function container(x,y,z,o={}){
    const len=o.short?6.06:12.19,W=2.44,H=2.6,turn=o.turn?1:0,t=o.tint??TONES[Math.floor(hash(x*1.7+z*3.1+y)*TONES.length)],n=Math.round(hash(x+z*2.3+y*5)*3.99-.5)&3;
    zone.push(M.move(x,y,z),M.ry(turn*PI/2+(o.yaw||0)));
    zone.box(0,0,0,W,H,len,{tint:t,side:L.chapa,south:o.open?null:L.puertas,north:L.puertas,top:L.techo,ao:.62,under:!!o.free});
    // Las puertas van a su medida; los costados repiten la chapa.
    if(!o.open)zone.quad([[-W/2,0,len/2+.01],[W/2,0,len/2+.01],[W/2,H,len/2+.01],[-W/2,H,len/2+.01]],[[0,1],[1,1],[1,0],[0,0]],L.puertas,E.color(t));
    zone.quad([[W/2,0,-len/2-.01],[-W/2,0,-len/2-.01],[-W/2,H,-len/2-.01],[W/2,H,-len/2-.01]],[[0,1],[1,1],[1,0],[0,0]],L.puertas,E.color(t));
    if(!o.plain)for(const side of [-1,1]){const X=side*(W/2+.02),half=min(3.1,len*.3),p=side>0?[[X,.75,half],[X,.75,-half],[X,2.1,-half],[X,2.1,half]]:[[X,.75,-half],[X,.75,half],[X,2.1,half],[X,2.1,-half]];zone.quad(p,[[0,(n+1)/4-.01],[1,(n+1)/4-.01],[1,n/4+.01],[0,n/4+.01]],L.marcas,[1,1,.96]);}
    // Cantoneras y largueros: rompen el perfil de caja.
    for(const cx of [-1,1])for(const cz of [-1,1]){zone.box(cx*(W/2-.05),0,cz*(len/2-.05),.16,H+.03,.16,{side:L.pintura,tint:t});}
    for(const cx of [-1,1])zone.box(cx*(W/2-.03),H-.1,0,.12,.13,len,{side:L.pintura,tint:t});
    if(o.open){zone.box(0,.02,0,W-.16,.04,len-.1,{side:L.madera,uv:.5});
      // Por dentro también hay chapa: costados, techo y fondo.
      const a=W/2-.07,b=len/2-.05,h=H-.08,dim=[.5,.5,.54],long=[[0,1],[len*.4,1],[len*.4,0],[0,0]];zone.quad([[-a,.05,b],[-a,.05,-b],[-a,h,-b],[-a,h,b]],long,L.chapa,dim);zone.quad([[a,.05,-b],[a,.05,b],[a,h,b],[a,h,-b]],long,L.chapa,dim);zone.quad([[-a,h,-b],[a,h,-b],[a,h,b],[-a,h,b]],[[0,0],[1,0],[1,len*.4],[0,len*.4]],L.techo,[.36,.36,.4]);
      for(const s of [-1,1]){zone.push(M.move(s*W/2,0,len/2),M.ry(s*-(1.9)));zone.box(-s*W/4,0,0,W/2,H,.08,{side:L.puertas,tint:t,fit:true});zone.pop();}zone.quad([[W/2-.08,.05,-len/2+.1],[-W/2+.08,.05,-len/2+.1],[-W/2+.08,H-.05,-len/2+.1],[W/2-.08,H-.05,-len/2+.1]].reverse(),[[0,0],[1,0],[1,1],[0,1]],L.chapa,[.25,.25,.3]);}
    zone.pop();
    if(!o.free){const w=turn?len:W,d=turn?W:len;block(x,y,z,w,H,d);}
  }
  const stack=(x,z,n,o={})=>{for(let i=0;i<n;i++)container(x+(hash(x+i*7+z)-.5)*.12,(o.y||0)+i*2.62,z+(hash(z+i*3)-.5)*.14,{...o,tint:o.tones?o.tones[i%o.tones.length]:undefined});};

  // ── Mobiliario ──
  function palm(x,y,z,h=6,seed=x){
    const lean=(hash(seed)-.5)*.16;let p=[x,y,z];for(let i=0;i<6;i++){const k=i/6,q=[x+lean*h*(k+1/6)**1.6,y+h*(i+1)/6,z+lean*.4*h*(k+1/6)];pipe(p,q,.2-.02*i,{side:L.madera,tint:0xb59b7c,sides:8,r2:.2-.02*i-.03,uv:1});p=q;}
    zone.ball(p[0],p[1],p[2],.3,{side:L.madera,tint:0x7f6b46,sides:7,rings:4});
    for(let i=0;i<11;i++){const a=i/11*2*PI+hash(seed+i)*.4,l=2.5+hash(seed*3+i)*.8,up=i%2?.55:.15,c=cos(a),s=sin(a);let q=p.slice();const wide=[.42,.62,.5,.14];
      for(let j=0;j<3;j++){const slope=up-j*.62,step=l/3,n=[q[0]+c*step*cos(slope),q[1]+step*sin(slope),q[2]+s*step*cos(slope)],w0=wide[j],w1=wide[j+1],k0=j/3,k1=(j+1)/3,A=[q[0]-s*w0,q[1]-.12*j,q[2]+c*w0],B=[q[0]+s*w0,q[1]-.12*j,q[2]-c*w0],C=[n[0]+s*w1,n[1]-.12*(j+1),n[2]-c*w1],D=[n[0]-s*w1,n[1]-.12*(j+1),n[2]+c*w1],uv=[[k0,1],[k0,0],[k1,0],[k1,1]],sh=[.8,.8,1.1,1.1];
        zone.quad([A,B,C,D],uv,L.palma,[1,1,1],sh,[0,1,0]);zone.quad([B,A,D,C],[uv[1],uv[0],uv[3],uv[2]],L.palma,[.72,.78,.72],sh,[0,1,0]);q=n;}}
  }
  function planter(x,z,w,d,o={}){solid(x,0,z,w,o.h||.95,d,{side:L.muro,tint:0xd8c8b8,uv:.7,taper:.05});box(x,(o.h||.95)-.03,z,w-.2,.06,d-.2,{side:L.asfalto,tint:0x8a6a52});
    if(!o.bare)for(let i=0;i<w*2.4;i++){const px=x-w/2+.3+hash(x+i*3.3)*(w-.6),pz=z+(hash(z+i*1.9)-.5)*(d-.4),a=hash(i+x)*3,s=.5+hash(i*7+z)*.4;for(const t of [a,a+1.57]){const c=cos(t)*s,q=sin(t)*s;zone.sheet([px-c,(o.h||.95),pz-q],[px+c,(o.h||.95),pz+q],s*1.25,L.palma,{fit:true,tint:i%3?0xd8f0c0:0xf2d6a0});}}}
  function lamp(x,z,h=6,y=0,yaw=0){tube(x,y,z,.11,h,{side:L.pintura,tint:0x6d7484,sides:8,r2:.07});tube(x,y,z,.24,.35,{side:L.muro,sides:8,r2:.16});zone.push(M.move(x,y+h,z),M.ry(yaw));zone.box(0,-.05,.6,.16,.1,1.3,{side:L.pintura,tint:0x6d7484});zone.box(0,-.14,1.2,.44,.12,.7,{side:L.pintura,tint:0x55596a,under:true});zone.pop();}
  // Bidones y cajas de adorno (los rompibles los pone la partida).
  function pallet(x,y,z,n=1,seed=0){for(let i=0;i<3;i++)box(x-.42+i*.42,y,z,.12,.1,1,{side:L.madera,uv:.8});box(x,y+.1,z,1.15,.05,1.05,{side:L.madera,uv:.8});for(let i=0;i<n;i++)box(x+(hash(seed+i)-.5)*.1,y+.15+i*.72,z+(hash(seed+i*2)-.5)*.1,.98,.7,.92,{side:L.madera,fit:true,tint:[0xffffff,0xe2cba6,0xf2dcc0][i%3]});block(x,y,z,1.1,.15+n*.72,1);}
  function wheel(x,y,z,r,w,o={}){zone.push(M.move(x-w/2,y,z),M.rz(-PI/2));zone.tube(0,0,0,r,w,{side:L.goma,top:L.goma,bottom:L.goma,sides:14,wrap:4,tint:0xc8c8d0});zone.tube(0,-.02,0,r*.52,w+.04,{side:L.pintura,bottom:true,sides:10,tint:o.hub??0xb9bfca});zone.tube(0,-.04,0,r*.18,w+.08,{side:L.pintura,bottom:true,sides:8,tint:0x5c6270});zone.pop();}
  // Coche con morro, luna inclinada y pasos de rueda. Mira a +z.
  function car(x,z,yaw,o={}){
    const t=o.tint??0x31406c,g=o.y||0;zone.push(M.move(x,g,z),M.ry(yaw));
    zone.box(0,.32,0,1.82,.42,4.5,{side:L.pintura,tint:t,taper:.05,uv:.4});zone.box(0,.72,1.45,1.7,.18,1.45,{side:L.pintura,tint:t,taper:.09,uv:.4});zone.box(0,.72,-1.75,1.7,.2,.92,{side:L.pintura,tint:t,taper:.09,uv:.4});
    zone.box(0,.74,-.25,1.62,.68,2.3,{side:L.ventana,top:L.pintura,topTint:o.roof??t,taper:.24,fit:true});
    if(o.police){for(const s of [-1,1]){const X=s*.925,p=s>0?[[X,.42,1.1],[X,.42,-1.1],[X,.7,-1.1],[X,.7,1.1]]:[[X,.42,-1.1],[X,.42,1.1],[X,.7,1.1],[X,.7,-1.1]];zone.quad(p,[[0,.49],[3,.49],[3,.27],[0,.27]],L.pintura,[1.5,1.5,1.55]);}zone.box(0,1.42,-.2,1.1,.05,.34,{side:L.pintura,tint:0x3b3f4c});}
    zone.box(0,.4,2.24,1.5,.18,.06,{side:L.pintura,tint:0x23262f});for(const s of [-1,1]){zone.box(s*.68,.58,2.2,.32,.16,.1,{side:L.nucleo,fit:true});zone.box(s*.7,.6,-2.26,.3,.14,.06,{side:L.pintura,tint:0xc23a34});zone.box(s*.98,.98,.72,.16,.13,.1,{side:L.pintura,tint:t});for(const k of [-1.38,1.42])wheel(s*.82,.34,k,.34,.24);}
    zone.pop();const c=abs(cos(yaw)),s=abs(sin(yaw));block(x,g,z,1.8*c+4.4*s,.95,4.4*c+1.8*s);block(x,g+.9,z,1.4*c+2*s,.5,2*c+1.4*s);
  }
  function truck(x,z,yaw,o={}){
    zone.push(M.move(x,0,z),M.ry(yaw));const t=o.tint??PAINT.mostaza;
    zone.box(0,.62,3.4,2.3,1.1,2,{side:L.pintura,tint:t,taper:.06,uv:.4});zone.box(0,1.7,3.25,2.24,1.25,1.65,{side:L.ventana,top:L.pintura,topTint:t,taper:.16,fit:true});zone.box(0,.5,4.42,2.3,.4,.2,{side:L.peligro,uv:.6});
    for(const s of [-1,1]){zone.box(s*.85,1.05,4.4,.36,.26,.08,{side:L.nucleo,fit:true});zone.tube(s*1.0,1.2,2.3,.09,2.3,{side:L.pintura,tint:0xb9bfca,sides:8});}
    zone.box(0,.86,-2,.9,.3,10,{side:L.pintura,tint:0x4a4f5c});for(const s of [-1,1])for(const k of [3.4,-4.4,-5.5,1.5])wheel(s*1.02,.5,k,.5,.34);
    zone.pop();if(o.load){const c=cos(yaw),s=sin(yaw);zone.push(M.move(x-s*1.9,0,z-c*1.9),M.ry(yaw));container(0,1.16,0,{free:true,tint:o.load});zone.pop();}
    const c=abs(cos(yaw)),s=abs(sin(yaw));block(x+sin(yaw)*(-1),.8,z+cos(yaw)*(-1),2.4*c+12.4*s,o.load?3:1,12.4*c+2.4*s);
  }

  // ═════════ Escena 1 · Oficinas ═════════
  const OFFICE={front:-16,back:-44,half:16,top:5.4};
  area('plaza',()=>{
    floor(-46,-16,46,30,0,L.losa);floor(-46,16,46,60,-.02,L.asfalto);
    // Fachada principal: planta baja de hormigón, corredor alto y remate.
    const F=OFFICE.front,wall=(x,w,y,h)=>solid(x,y,F-.25,w,h,.5,{side:L.fachada,uv:.3});
    for(const s of [-1,1]){wall(s*3.9,1.8,0,3.6);wall(s*8.0,1.2,0,3.6);wall(s*12.1,1.6,0,3.6);wall(s*16.4,1.8,0,3.6);for(const x of [6.1,10,14.4]){const w=x===6.1?2.6:x===10?2.8:3;solid(s*x,0,F-.25,w,1,.4,{side:L.muro,uv:.5});if(!(s<0&&x===10||s>0&&x===6.1))pane('s',s*x,1,F-.12,w,2.6,s*x>12?L.ventanaLuz:L.ventana);wall(s*x,w,3.2,.4);}}
    solid(0,3.1,F-.25,6,.5,.5,{side:L.fachada,uv:.3});
    // Corredor del segundo piso, con baranda y puertas.
    solid(0,3.6,F+.9,30,.24,2.9,{side:L.muro,uv:.4,under:true});rail(-15,F+2.3,15,F+2.3,3.84);for(const x of [-15,15])rail(x,F+2.3,x,F,3.84);
    for(const x of [-14,-7,7,14])tube(x,0,F+2.05,.2,3.6,{side:L.muro,sides:12,uv:.6});
    solid(0,3.84,F-.45,34.6,4.2,.5,{side:L.fachada,uv:.3});
    for(let i=0;i<9;i++){const x=-14.4+i*3.6,door=i===2||i===6;pane('s',x,door?3.86:4.7,F-.18,door?1.5:2.2,door?2.4:1.9,door?L.muroCristal:i%3?L.ventana:L.ventanaLuz,{v:door?.6:1,u:door?.5:1});box(x,door?6.3:6.62,F-.05,door?1.8:2.5,.14,.4,{side:L.muro});if(!door)box(x,4.58,F-.05,2.5,.12,.4,{side:L.muro});}
    box(0,8,F-.6,35.4,.5,1.3,{side:L.muro,uv:.4});box(0,8.5,F-1.4,8.4,1.4,.3,{side:L.pintura,tint:0x4c5a86});pane('s',0,8.55,F-1.22,8,1.9/1.4,L.rotulosA,{band:0});
    pane('s',0,2.72,F+.02,4.4,.9,L.rotulosB,{band:0});box(0,3.55,F+3.3,7,.16,2.2,{side:L.pintura,tint:0x3f5a8a,under:true});for(const s of [-1,1])tube(s*3.2,0,F+4.2,.12,3.55,{side:L.pintura,tint:0xd8dbe2,sides:10});
    // Aparatos de la azotea, antenas y depósito.
    for(const [x,w]of [[-10,3],[-4,2],[7,3.4],[12,2]]){box(x,8.5,F-3,w,1.3,2,{side:L.persiana,top:L.techo,uv:.7});tube(x,9.8,F-3,.5,.3,{side:L.pintura,sides:10,tint:0x8a90a0});}
    tube(13.5,8.5,F-4,1.4,2.6,{side:L.paneles,sides:14,tint:0x9fb0b8,top:L.techo});for(let i=0;i<3;i++)tube(-13+i*.7,8.5,F-2.4,.04,3.2+i*.6,{side:L.pintura,sides:5,tint:0x50566a});
    // Alas laterales con soportal.
    for(const s of [-1,1]){const X=s*21;solid(X,0,-6,8,6.8,22,{side:L.fachada,uv:.3,top:L.techo});box(X,6.8,-6,8.6,.4,22.6,{side:L.muro,uv:.4});
      for(let i=0;i<5;i++){const z=-14.4+i*4.2;pane(s>0?'w':'e',X-s*4.02,1,z,2.6,1.9,(i+(s>0))%2?L.ventanaLuz:L.ventana);pane(s>0?'w':'e',X-s*4.02,4.1,z,2.6,1.9,i%3?L.ventana:L.ventanaLuz);box(X-s*4.1,.86,z,.3,.12,2.9,{side:L.muro});box(X-s*4.1,3.96,z,.3,.12,2.9,{side:L.muro});box(X-s*4.45,3.02,z,.9,.08,3,{side:L.lona,tint:s>0?0xc45a48:0x4a8a92,under:true});}}
    // Jardineras, palmeras, garita, barrera y bancos.
    planter(-4.6,-3.2,3.2,1.2);planter(4.8,-4.4,3.2,1.2);planter(-9.4,-8.6,2.6,1.4);planter(9.8,-9.4,2.6,1.4);planter(0,6.4,4.6,.8,{h:.96,bare:true});
    for(const [x,z,h]of [[-9.4,-8.6,6.4],[9.8,-9.4,6.9],[-14.6,0,7.4],[14.8,2,7],[-15.4,-12.4,6.2],[15.2,-12,6.6]]){palm(x,.4,z,h);if(abs(x)>12)planter(x,z,1.7,1.7);}
    solid(10.6,0,-1.2,2.6,1.1,2.6,{side:L.muro,uv:.5});for(const [x,z]of [[9.4,-2.4],[11.8,-2.4],[9.4,0],[11.8,0]])box(x,1.1,z,.14,1.3,.14,{side:L.pintura,tint:0xd9dce4});box(10.6,2.4,-1.2,3.2,.22,3.2,{side:L.techo,tint:PAINT.mostaza,under:true});pane('s',10.6,2.42,.42,2.6,.62,L.rotulosB,{band:2});
    box(7.6,0,-.2,.3,1.05,.3,{side:L.peligro,uv:.8});box(5.2,.92,-.2,4.8,.14,.12,{side:L.peligro,uv:.9});
    car(-10.6,.6,.5,{tint:0x9b3b3a});car(-6.2,-9.8,1.45,{tint:0xd0c6b2});car(6.6,-11,-1.75,{tint:0x3f6a5e});
    for(const [x,z]of [[-16,8],[16,9],[-16.6,-6],[16.6,-6]])lamp(x,z,6.4,0,x>0?-PI/2:PI/2);
    for(const s of [-1,1])for(let i=0;i<5;i++)tube(s*(2.6+i*2.1),0,3.6,.14,.8,{side:L.peligro,sides:9,wrap:1,uv:.8});
    box(-2.6,.5,-11,2,.1,.5,{side:L.madera,uv:.8});box(-2.6,0,-11,1.7,.5,.12,{side:L.pintura,tint:0x424957});
    // Mástiles; las banderas ondean aparte.
    for(const x of [-2.2,0,2.2])tube(x+0,0,-13.1+abs(x)*.1,.05,0.02,{sides:4});for(const x of [-5.6,5.6])tube(x,0,-7.6,.07,9.4,{side:L.pintura,tint:0xe4e6ec,sides:8});
  });
  area('hall',()=>{
    const O=OFFICE,z0=O.front-.5,z1=O.back,H=O.top;floor(-O.half,z1,O.half,z0,.01,L.losa,{tint:0xd9c7b6,uv:.5});
    // Alfombra y falso techo con luminarias.
    floor(-1.9,z1,1.9,z0,.025,L.lona,{tint:0x9b4a4e,uv:.5});zone.quad([[-O.half,H,z1],[O.half,H,z1],[O.half,H,z0],[-O.half,H,z0]],[[0,0],[10,0],[10,9],[0,9]],L.fachada,[1.05,1.02,1.1]);
    for(const s of [-1,1]){solid(s*(O.half+.15),0,(z0+z1)/2,.3,H,z0-z1,{side:L.fachada,uv:.3});for(let i=0;i<5;i++){const z=z0-3-i*5.2;pane(s>0?'w':'e',s*(O.half-.03),1,z,3.4,2.1,i%2?L.ventana:L.ventanaLuz);box(s*(O.half-.1),.86,z,.26,.12,3.7,{side:L.madera});box(s*(O.half-.1),3.12,z,.3,.14,3.8,{side:L.madera});}}
    // Fondo: despachos acristalados y la puerta metálica que da al muelle de carga.
    for(const [x,w]of [[-10.5,11],[10.5,11]]){solid(x,0,z1,w,H,.3,{side:L.fachada,uv:.3});pane('s',x,.9,z1+.17,w-1.2,2.5,L.muroCristal,{u:3,v:.75});}
    solid(-4,0,z1,2,H,.3,{side:L.ladrillo,uv:.5});solid(4,0,z1,2,H,.3,{side:L.ladrillo,uv:.5});solid(0,3.4,z1,6,H-3.4,.3,{side:L.ladrillo,uv:.5});pane('s',0,3.6,z1+.17,3.6,.9,L.rotulosB,{band:3});for(const s of [-1,1])box(s*3.05,0,z1+.1,.2,3.4,.4,{side:L.peligro,uv:.7});
    // Entreplanta con escalera, a los dos lados.
    for(const s of [-1,1]){const X=s*12.6;solid(X,2.7,-34,6.8,.22,19,{side:L.muro,top:L.madera,uv:.5,under:true});rail(X-s*3.4,-24.5,X-s*3.4,-43.4,2.92);rail(X-s*3.4,-24.5,X+s*3.2,-24.5,2.92);for(const z of [-25,-31,-37,-43])tube(X-s*3.2,0,z,.16,2.7,{side:L.pintura,tint:0x5b6378,sides:10});
      for(let i=0;i<9;i++)box(X+s*1.6,0,-19.6-i*.55,2.1,.3*(i+1),.55,{side:L.pintura,top:L.peldanos,tint:0x6a7288});block(X+s*1.6,0,-22,2.1,1.6,5);
      for(let i=0;i<4;i++){box(X+s*1.8,2.92,-27-i*4.6,1.6,1.9,.5,{side:L.puertas,fit:true,tint:0x8d98ac});block(X+s*1.8,2.92,-27-i*4.6,1.6,1.9,.5);}}
    for(const s of [-1,1])for(const z of [-21,-29,-37]){solid(s*6.6,0,z,.8,H,.8,{side:L.muro,uv:.5});box(s*6.6,0,z,1,.5,1,{side:L.madera,uv:.7});box(s*6.6,H-.4,z,1.1,.4,1.1,{side:L.muro});}
    // Mesas de trabajo: tablero, cajoneras, mampara, monitor, teclado, papeles y silla.
    const desk=(x,z,turn)=>{zone.push(M.move(x,0,z),M.ry(turn));const d=zone;d.box(0,.72,0,2,.06,.95,{side:L.madera,uv:.6});for(const s of [-1,1])d.box(s*.78,0,0,.42,.72,.85,{side:L.puertas,fit:true,tint:0x9aa2b2});d.box(0,.2,.42,1.2,.5,.05,{side:L.madera,uv:.7});d.box(0,.78,.44,2,.5,.05,{side:L.lona,tint:hash(x+z)>.5?0x6d8fa8:0xb07a62});
      d.box(-.35,.78,-.05,.22,.06,.2,{side:L.pintura,tint:0x3a3e4a});d.box(-.35,.84,-.05,.05,.12,.05,{side:L.pintura,tint:0x3a3e4a});d.box(-.35,.95,-.05,.62,.42,.07,{side:L.pintura,tint:0x32363f});d.quad([[-.07,.98,-.09],[-.63,.98,-.09],[-.63,1.34,-.09],[-.07,1.34,-.09]],[[0,1],[1,1],[1,0],[0,0]],L.pantalla,[1,1,1]);d.box(-.35,.78,-.36,.5,.03,.16,{side:L.pintura,tint:0xc8ccd6});d.box(.5,.78,-.1,.3,.05+hash(x)*.16,.4,{side:L.fachada,tint:0xffffff});tube(.78,.78,.2,.05,.13,{side:L.pintura,tint:0xc85a48,sides:7});
      d.tube(-.2,0,-.95,.05,.46,{side:L.pintura,tint:0x50566a,sides:6});d.box(-.2,.05,-.95,.5,.05,.5,{side:L.pintura,tint:0x3c414e});d.box(-.2,.46,-.95,.52,.1,.5,{side:L.lona,tint:0x4c6a86});d.box(-.2,.56,-1.18,.5,.6,.09,{side:L.lona,tint:0x4c6a86});d.pop();const c=abs(cos(turn)),s=abs(sin(turn));block(x,0,z,2*c+.95*s,1.26,.95*c+2*s);};
    for(const [x,z,t]of [[-4.1,-24.6,0],[4.3,-25.4,0],[-4.4,-30.2,.12],[4.2,-31.4,-.1],[-4.2,-36.4,0],[4.5,-37,0],[-9.4,-22.4,PI/2]])desk(x,z,t);
    // Mostrador de recepción: es la cobertura de la segunda parada.
    solid(0,0,-20.4,4.4,1.05,.7,{side:L.madera,uv:.6});box(0,1.05,-20.4,4.7,.08,.9,{side:L.muro,uv:.6});box(1.5,1.13,-20.45,.34,.24,.05,{side:L.rotulosA});
    // Láminas en los muros y pizarra de turnos.
    for(const s of [-1,1])for(const [i,z]of [-22.1,-27.3,-32.5].entries())pane(s>0?'w':'e',s*(O.half-.05),1.3,z,1.6,1.6,L.laminas);
    for(const s of [-1,1])pane('s',s*4,1.2,z1+.2,1.5,1.5,L.laminas);
    for(const [x,z]of [[-14.8,-18.6],[14.6,-18.4],[-2.9,-42.8],[2.9,-42.8]]){tube(x,0,z,.34,.55,{side:L.muro,tint:0xc07a5c,sides:10,r2:.42});for(let i=0;i<7;i++){const a=i*.9;zone.sheet([x,.5,z],[x+cos(a)*.8,.7,z+sin(a)*.8],1.1,L.palma,{fit:true});}}
    for(const [x,z]of [[8.8,-41],[-8.8,-40.6],[-15,-28],[15.1,-26.5]]){solid(x,0,z,1.4,2,.6,{side:L.puertas,fit:true,tint:0x8893a8});}
    solid(9.2,0,-19,1,1.9,.9,{side:L.nucleo,fit:true,west:L.pintura,east:L.pintura,north:L.pintura,top:L.pintura,tint:0xd05a4c});
  });
  area('dock',()=>{
    // Muelle de carga trasero: rampas, camiones y la torre de oficinas del fondo.
    const z0=OFFICE.back-.15;floor(-40,-64,40,z0,.005,L.patio);solid(0,0,z0-.12,33,8.2,.3,{side:L.ladrillo,uv:.42,south:null});box(0,8.2,z0,33.6,.4,.9,{side:L.muro});
    solids.pop();for(const [x,w]of [[-9.8,13.6],[9.8,13.6]])block(x,0,z0,w,8,.4);
    solid(-15,0,-54,7,7.6,18,{side:L.ladrillo,uv:.42,top:L.techo});for(let i=0;i<3;i++){const z=-49-i*5;pane('e',-11.48,.9,z,3.4,3.2,L.persiana,{u:1,v:1,tint:0xc7d2e0});box(-11.3,0,z,.6,.9,3.8,{side:L.peligro,uv:.6});block(-11.3,0,z,.6,.9,3.8);box(-10.9,4.3,z,1.6,.1,3.9,{side:L.lona,tint:0x4d8894,under:true});}
    // Edificio de oficinas del fondo, con escalera de incendios y paso hacia el patio.
    solid(-5.5,0,-65,12,12,5,{side:L.fachada,uv:.3,top:L.techo});solid(20,0,-65,15,9.6,5,{side:L.fachada,uv:.3,top:L.techo});solid(6.8,5,-65,12.6,2.4,5,{side:L.ladrillo,uv:.42,under:true});pane('s',6.8,5.4,-62.45,7,1.75,L.rotulosA,{band:1});
    for(let f=0;f<3;f++)for(let i=0;i<4;i++){const x=-10+i*3;pane('s',x,1+f*3.7,-62.46,2,2,(i+f)%3?L.ventana:L.ventanaLuz);box(x,.88+f*3.7,-62.4,2.3,.12,.35,{side:L.muro});}
    for(let f=0;f<2;f++)for(let i=0;i<4;i++){const x=14.6+i*3.5;pane('s',x,1.2+f*4,-62.46,2.4,2.2,(i*2+f)%3?L.ventanaLuz:L.ventana);box(x,1.06+f*4,-62.4,2.7,.12,.35,{side:L.muro});}
    for(const f of [1,2]){solid(-5.5,f*3.7-.1,-61.6,11,.12,1.8,{side:L.peldanos,under:true,tint:0x8a90a0});rail(-11,-60.7,0,-60.7,f*3.7+.02);rail(0,-60.7,0,-62.4,f*3.7+.02);}
    for(let i=0;i<12;i++){box(-10.6+i*.32,3.7+i*.31,-61.9,.32,.06,.8,{side:L.peldanos});}
    for(const x of [1,12.4])solid(x,0,-63,.9,5,1.2,{side:L.peligro,uv:.5});
    truck(-6.4,-54.4,PI/2+.02,{tint:PAINT.mar,load:PAINT.naranja});pallet(-3.4,0,-49.2,2,3);pallet(5.6,0,-50.4,1,5);pallet(6.9,0,-50.2,2,9);pallet(3,0,-57.8,2,6);pallet(10.6,0,-55,1,4);
    solid(14.4,0,-52.4,6.1,2.6,2.44,{side:L.chapa,tint:PAINT.verde,top:L.techo});container(15.6,2.62,-52.4,{turn:1,short:true,tint:PAINT.crema});car(16,-57.8,1.2,{tint:0x8a8f9c});
    box(0,0,-48.4,4.2,1.02,.7,{side:L.muro,uv:.6});box(0,.1,-48.03,4,.4,.05,{side:L.peligro});block(0,0,-48.4,4.2,1.02,.7);
    for(const [x,z]of [[-3,-45.4],[10,-61.4],[18.5,-47]])lamp(x,z,5.6,0,PI);tube(9.6,0,-46.2,.5,2.6,{side:L.bidon,sides:14,wrap:2,tint:0xb8c4d8});
  });

  // ═════════ Escena 2 · Patio de contenedores ═════════
  area('yard',()=>{
    floor(-90,-136,100,-62,0,L.asfalto);floor(-90,-133,100,-131,.01,L.peligro,{uv:.5});
    for(let i=0;i<9;i++){floor(4.4,-72-i*6,4.7,-69-i*6,.012,L.pintura,{tint:0xf0e2b0});floor(13.6,-72-i*6,13.9,-69-i*6,.012,L.pintura,{tint:0xf0e2b0});}
    // Calle de entrada: pilas a los dos lados, con huecos por donde asoman.
    for(const [x,z,n]of [[17.6,-72,3],[20.4,-72,4],[17.6,-86.4,4],[20.4,-86.4,2],[23.2,-79,4],[17.8,-101,2],[20.8,-101,3],[24,-101,4]])stack(x,z,n);
    for(const [x,z,n]of [[1.2,-73,2],[-1.6,-73,3],[-4.4,-73,4],[-14.2,-73,3],[-17,-73,4],[-19.8,-73,2]])stack(x,z,n);
    for(const [x,z,n]of [[-13.6,-90,4],[-16.4,-90,3],[-19.2,-90,4],[-17,-105,3],[-20,-105,4],[-23,-105,2]])stack(x,z,n);
    container(8.6,0,-91.6,{turn:1,tint:PAINT.mostaza});container(9.2,2.62,-91.6,{turn:1,tint:PAINT.mar,short:true});container(5.1,0,-79.4,{short:true,tint:PAINT.rojo,yaw:.28});
    // Fondo en capas: nunca se ve el borde del mundo.
    for(let i=0;i<14;i++){const x=-88+i*4.8;stack(x,-94-(i%3)*2,2+Math.floor(hash(i*3)*4));}
    for(let i=0;i<13;i++)stack(30+i*4.9,-82-(i%4)*7,2+Math.floor(hash(i*5+2)*4));for(let i=0;i<9;i++)stack(28+i*5.4,-112-(i%2)*3,1+Math.floor(hash(i*7+3)*4));for(let i=0;i<8;i++)stack(-34-i*5.4,-114+(i%2)*3,1+Math.floor(hash(i*9+1)*4));
    // Línea de la policía: patrullas cruzadas, vallas y sacos.
    for(const [x,z,yaw]of POLICE){const c=abs(cos(yaw)),s=abs(sin(yaw));block(x,0,z,1.8*c+4.4*s,.95,4.4*c+1.8*s);}
    for(const [x,z]of [[-2.6,-110.6],[5.4,-110.8],[-10.8,-110]]){solid(x,0,z,2.4,.9,.5,{side:L.muro,uv:.6,taper:.12});box(x,.5,z+.28,2.1,.24,.04,{side:L.peligro});}
    for(const [x,z]of [[.2,-107.6],[3.8,-107.4]])solid(x,0,z,1.9,1.05,.6,{side:L.lona,tint:0xcdb58c,uv:1.2,taper:.1});
    // Portacontenedores averiado.
    zone.push(M.move(13.6,0,-98.6),M.ry(-.5));zone.box(0,.9,0,2.8,1.2,6.4,{side:L.pintura,tint:PAINT.mostaza,taper:.1,uv:.35});zone.box(.1,2.1,-1.2,1.9,1.7,2,{side:L.ventana,top:L.pintura,topTint:PAINT.mostaza,taper:.12,fit:true});zone.box(0,.7,3.2,2.9,.5,.3,{side:L.peligro});for(const s of [-1,1])for(const k of [-2.2,2.3])wheel(s*1.4,.85,k,.85,.6,{hub:PAINT.mostaza});zone.push(M.move(-1,2.4,-2.2),M.rx(1.02));zone.box(0,0,0,.6,8.6,.6,{side:L.pintura,tint:PAINT.mostaza,uv:.4});zone.pop();zone.pop();block(13.6,0,-98.6,4,2.4,5.6);
    for(const [x,z,y]of [[4.2,-66.6,PI],[14.6,-84,PI/2],[-10.2,-81,0],[-11.4,-98,PI/2],[14.4,-108,PI/2]])lamp(x,z,8.4,0,y);
    for(const [x,z,n,s]of [[6.4,-70.2,1,3],[12.8,-81.8,2,4],[-8.2,-84.6,1,2],[-2.6,-97,2,8],[8.6,-101.6,1,7],[-7.6,-101.8,2,9]])pallet(x,0,z,n,s);
    solid(9,0,-67.4,2.6,1.05,.7,{side:L.muro,uv:.6,taper:.08});solid(-4.4,0,-89.8,2.6,1.05,.7,{side:L.lona,tint:0xcdb58c,uv:1.2,taper:.1});
    // Oficina elevada del patio y valla.
    for(const [x,z]of [[-12,-66.4],[-9,-66.4],[-12,-68.6],[-9,-68.6]])tube(x,0,z,.12,3,{side:L.pintura,sides:7,tint:0x5c6478});solid(-10.5,3,-67.5,4,2.7,3,{side:L.fachada,uv:.3,top:L.techo});pane('s',-10.5,3.8,-65.96,3,1.4,L.ventanaLuz);
    zone.sheet([-24,0,-64.4],[-11.8,0,-64.4],2.6,L.malla,{uv:.5});zone.sheet([27.6,0,-64.4],[60,0,-64.4],2.6,L.malla,{uv:.5});
  });

  // ═════════ Escena 3 · Muelle y grúas ═════════
  const SHIP={x0:22,x1:206,z0:-158,z1:-186,y:DECK};
  area('quay',()=>{
    floor(-90,-152,240,-131,0,L.losa,{uv:.3});floor(-90,-151.9,240,-150.4,.012,L.peligro,{uv:.5});
    zone.quad([[-90,SEA-3,-152],[240,SEA-3,-152],[240,0,-152],[-90,0,-152]].reverse(),[[0,0],[90,0],[90,2],[0,2]],L.muro,[.8,.78,.85]);
    for(const z of [-138.4,-149.6])for(const d of [-.12,.12])box(75,.0,z+d,330,.07,.08,{side:L.pintura,tint:0x9298a6});
    for(let i=0;i<20;i++){const x=-50+i*13;tube(x,0,-151.2,.3,.55,{side:L.pintura,sides:12,r2:.24,tint:0x4a4f5e});tube(x,.55,-151.2,.38,.14,{side:L.pintura,sides:12,tint:0x4a4f5e});zone.push(M.move(x+5,-1.3,-152.25));zone.tube(0,0,0,.5,1.2,{side:L.goma,sides:10,wrap:3});zone.pop();}
    // Pilas del borde de tierra: tapan el patio y dan sitio a los zombis.
    for(const [x,z,n]of [[3.6,-133.4,2],[21,-132.8,3],[34,-133,1],[48,-133,3],[62,-132.8,2],[76,-133,4],[90,-133,2],[104,-133,3],[118,-133,2]])stack(x,z,n,{turn:1});
    for(let i=1;i<9;i++)stack(8+i*15,-126.4-(i%2)*2,2+Math.floor(hash(i*11+4)*3),{turn:1});
    container(29.6,0,-145.8,{short:true,tint:PAINT.verde,yaw:.5,open:true,free:true});block(29.6,0,-145.8,4.6,2.6,5.6);
    for(const [x,z,n,s]of [[22.6,-137.4,1,1],[24,-141.8,2,2],[38.4,-136.6,1,6],[57.4,-141.4,2,8],[60,-145.8,1,5],[70,-144.4,2,3],[86.6,-137.4,1,9],[88,-141,2,1]])pallet(x,0,z,n,s);
    for(const [x,z]of [[17.4,-138.6],[47.4,-140.6],[79.4,-139.6]])solid(x,0,z,.7,1.05,2.6,{side:L.muro,uv:.6,taper:.08});
    for(const x of [10,36,62,88,114,140])lamp(x,-135.4,9,0,PI);
    // Caseta del práctico y noray con cabos.
    solid(98.6,0,-137,5,3,4,{side:L.fachada,uv:.3,top:L.techo});pane('w',96.08,1,-137,3,1.5,L.ventanaLuz);pane('n',98.6,1,-139.02,3.4,1.5,L.ventanaLuz);pane('n',98.6,2.5,-139.04,3.4,.85,L.rotulosA,{band:3});
    for(const [x,z]of [[42,-150],[43.1,-149.6],[66,-149.2]])tube(x,0,z,.32,.95,{side:L.bidon,sides:12,wrap:1,fit:true,top:L.pintura});
    // Pasarela al barco.
    zone.push(M.move(92,0,-154.6),M.rz(Math.atan2(DECK,12)));const len=hypot(12,DECK);zone.box(len/2,-.12,0,len,.14,1.8,{side:L.pintura,top:L.peldanos,tint:0x8a90a0,under:true});for(const s of [-1,1])zone.sheet([0,0,s*.9],[len,0,s*.9],1.05,L.baranda,{u:.6});zone.pop();
    solid(91,0,-152.8,2.6,.02,4,{side:L.peldanos});solid(105.4,DECK-.14,-155.8,3.4,.14,4.8,{side:L.peldanos,under:true});
  });

  // ═════════ Escena 4 · La Reina de Hierro ═════════
  area('ship',()=>{
    const {x0,x1,z0,z1,y}=SHIP,mid=(z0+z1)/2,half=(z0-z1)/2;
    // Casco: costados con pantoque y proa afilada y lanzada.
    const wide=x=>{const u=max(0,min(1,(x-176)/(x1-176)));return half*Math.sqrt(1-u*u*.97);},flare=x=>.86-.24*max(0,min(1,(x-170)/36)),cuts=[x0];for(let i=1;i<=18;i++)cuts.push(x0+(x1-x0)*i/18);for(const x of [182,188,193,198,202,204.6])cuts.push(x);cuts.sort((a,b)=>a-b);
    for(let i=0;i<cuts.length-1;i++){const a=cuts[i],b=cuts[i+1],wa=wide(a),wb=wide(b),fa=wa*flare(a),fb=wb*flare(b),la=max(0,a-184)*.16,lb=max(0,b-184)*.16,u0=a*.13,u1=b*.13;
      zone.quad([[a-la,SEA-2,mid+fa],[b-lb,SEA-2,mid+fb],[b,y,mid+wb],[a,y,mid+wa]],[[u0,1],[u1,1],[u1,0],[u0,0]],L.casco);zone.quad([[b-lb,SEA-2,mid-fb],[a-la,SEA-2,mid-fa],[a,y,mid-wa],[b,y,mid-wb]],[[u1,1],[u0,1],[u0,0],[u1,0]],L.casco);
      zone.quad([[a,y,mid+wa],[b,y,mid+wb],[b,y,mid-wb],[a,y,mid-wa]],[[a*.3,wa*.3],[b*.3,wb*.3],[b*.3,-wb*.3],[a*.3,-wa*.3]],L.cubierta);
      // Amurada y pasamanos.
      if(!(a>92&&a<106)){zone.sheet([a,y,mid+wa-.05],[b,y,mid+wb-.05],b>184?1.25:1.05,b>184?L.casco:L.baranda,{u:.5,v:.4});}zone.sheet([a,y,mid-wa+.05],[b,y,mid-wb+.05],b>192?1.25:1.05,b>192?L.casco:L.baranda,{u:.5,v:.4});}
    solids.push({a:[x0,SEA-2,z1],b:[x1-8,y-.02,z0],tag:'casco'});zone.quad([[x0,SEA-2,z1],[x0,SEA-2,z0],[x0,y,z0],[x0,y,z1]],[[0,1],[4,1],[4,0],[0,0]],L.casco);
    pane('s',70,3,z0+.04,30,5.2,L.rotulosB,{band:1});
    // Popa cargada: se ve desde el muelle.
    for(let i=0;i<5;i++)for(let j=0;j<9;j++)stack(30+i*13,-160.6-j*2.62,3+Math.floor(hash(i*5+j)*3),{y,turn:1});
    // Calle de la cubierta: dos muros de contenedores con cruces.
    for(const [x,n]of [[112,3],[125.4,4],[138.4,2]]){const deep=x<120?2:3;for(let j=0;j<deep;j++)stack(x,-161-j*2.62,n+(j===2?1:0),{y,turn:1});for(let j=0;j<3;j++)stack(x+(x>120?1:-1),-177.6-j*2.62,n+(j===1?1:0),{y,turn:1});}
    stack(99,-179,3,{y,turn:1});stack(99,-181.7,4,{y,turn:1});stack(99,-184.3,2,{y,turn:1});stack(99,-176.4,2,{y,turn:1});
    // Escotillas, ventiladores, cabrestantes, tuberías y cajas de trinca.
    for(const [x,z,w,d]of [[118.6,-169.6,2.2,3.4],[133.2,-172.8,2.2,2.6]]){solid(x,y,z,w,.95,d,{side:L.pintura,top:L.peldanos,tint:0x9aa4a0,taper:.08});}
    for(const [x,z]of [[106,-173.6],[119.2,-165.8],[132.4,-165.4],[145.6,-175]]){tube(x,y,z,.42,1.5,{side:L.pintura,tint:PAINT.crema,sides:12});zone.ball(x,y+1.6,z,.62,{side:L.pintura,tint:PAINT.crema,sides:12,rings:6});zone.push(M.move(x,y+1.6,z),M.rx(PI/2));zone.tube(0,.1,0,.5,.6,{side:L.pintura,tint:PAINT.rojo,sides:12,top:L.asfalto});zone.pop();block(x,y,z,.9,2.1,.9);}
    for(const z of [-164.4,-175.6])pipe([98,y+.35,z],[148,y+.35,z],.13,{side:L.pintura,tint:PAINT.rojo,sides:8});
    solid(110.8,y,-168,.7,1.05,2.6,{side:L.municion,uv:.6});solid(129,y,-171.8,.7,1.05,2.6,{side:L.lona,tint:0xcdb58c,uv:1.2,taper:.1});solid(145,y,-168.4,.7,1.05,2.6,{side:L.municion,uv:.6});
    // Castillo: cinco cubiertas con balcones, puente acristalado, chimenea y palo.
    const X=158,D=13;for(let f=0;f<5;f++){const Y=y+f*3,w=11-f*.5,d=f<1?D*2:D*2-f*1.4;if(f===0){for(const s of [-1,1])solid(X,Y,mid+s*(d/4+.9),w,3,d/2-1.8,{side:L.pintura,tint:PAINT.blanco,uv:.3});solid(X,Y+2.5,mid,w,.5,3.6,{side:L.pintura,tint:PAINT.blanco,under:true});}else solid(X,Y,mid,w,3,d,{side:f===4?L.ventanaLuz:L.pintura,tint:PAINT.blanco,uv:f===4?.34:.3,top:L.techo});
      if(f){solid(X-w/2-.9,Y-.14,mid,1.9,.14,d,{side:L.peldanos,under:true,tint:0xb4bac6});rail(X-w/2-1.8,mid+d/2,X-w/2-1.8,mid-d/2,Y);}
      if(f<4)for(let i=0;i<7;i++){const z=mid-d/2+2+i*(d-4)/6;if(f===0&&abs(z-mid)<3)continue;const door=(i+f)%3===1;pane('w',X-w/2-.02,Y+(door?.05:1),z,door?1.1:1.4,door?2.2:1.2,door?L.puertas:(i+f)%2?L.ventanaLuz:L.ventana,{tint:door?PAINT.mar:undefined});}}
    for(let i=0;i<13;i++)box(X-6.8,y+i*.23,mid+9.6-i*.4,1.1,.06,.42,{side:L.peldanos});
    zone.push(M.move(X+2,y+15,mid+3));zone.box(0,0,0,4,5,3.4,{side:L.pintura,tint:PAINT.azul,taper:.4});zone.box(0,3.4,0,3.6,.9,3,{side:L.pintura,tint:PAINT.mostaza,taper:.1});zone.tube(0,5,0,.7,1,{side:L.asfalto,sides:12});zone.pop();
    tube(X-2,y+15,mid,.16,8,{side:L.pintura,tint:PAINT.blanco,sides:8});box(X-2,y+19,mid,.2,.16,5,{side:L.pintura,tint:PAINT.blanco});pane('w',X-5.4,y+13.2,mid,8,2,L.rotulosB,{band:1});
    // Proa: molinetes, cadenas, escotilla, respiraderos y la barandilla que protege.
    for(const s of [-1,1]){const wx=s<0?196:181;zone.push(M.move(wx,y,mid+s*4.6),M.rx(PI/2));zone.tube(0,-1.1,-.9,.75,2.2,{side:L.mangueras,sides:14,wrap:4,bottom:L.pintura,top:L.pintura});zone.pop();solid(wx,y,mid+s*6.1,1.8,1.5,.5,{side:L.pintura,tint:PAINT.verde,taper:.12});solid(wx,y,mid+s*3.2,1.8,1.5,.5,{side:L.pintura,tint:PAINT.verde,taper:.12});for(let i=0;i<(s<0?3:9);i++)zone.box(wx+1.4+i*.9,y,mid+s*(4.6-i*.12),.7,.16,.34,{side:L.pintura,tint:0x5a5f6c});}
    solid(170,y,-177.6,3,1,1.1,{side:L.municion,uv:.6});solid(179.6,y,-179.6,3,1,1.1,{side:L.lona,tint:0xcdb58c,uv:1.2,taper:.1});solid(189.4,y,-176.6,3,1,1.1,{side:L.municion,uv:.6});
    for(const [x,z]of [[168,-163],[174.6,-161.6],[187,-164.6]]){tube(x,y,z,.36,1.2,{side:L.pintura,tint:PAINT.crema,sides:12});zone.ball(x,y+1.3,z,.5,{side:L.pintura,tint:PAINT.crema,sides:12,rings:6});}
    tube(196,y,mid,.18,7,{side:L.pintura,tint:PAINT.blanco,sides:8});for(const z of [-163,-181])lamp(151.4,z,6.4,y,PI/2);for(const [x,z]of [[105,-164.8],[131.6,-176],[122,-164.6]])lamp(x,z,6.2,y,x>125?0:PI);lamp(166.6,-160.8,6,y,PI);
  });
  // Ciudad y refinería al otro lado de la bahía, colinas y faro: van en la bruma.
  area('far',()=>{
    for(let i=0;i<46;i++){const x=-330+i*16,h=8+hash(i)*hash(i*3)*62,z=-330-hash(i*7)*30;box(x,-4,z,9+hash(i*2)*7,h+6,8,{side:L.muroCristal,top:L.muro,uv:.09,tint:0x8f86b8});}
    for(let i=0;i<30;i++){const z=-290+i*13,h=8+hash(i+90)*36;box(330,-4,z,8,h+6,9,{side:L.muroCristal,top:L.muro,uv:.09,tint:0x8f86b8});box(-160-hash(i)*20,-2,z+40,9,h*.7,9,{side:L.muroCristal,top:L.muro,uv:.1,tint:0xa090b4});}
    for(const [x,z]of [[250,-240],[262,-246],[238,-250]]){tube(x,-2,z,7,12,{side:L.paneles,sides:16,uv:.2,tint:0xb9b0c0});}tube(232,-3,-262,3.4,26,{side:L.pintura,sides:12,r2:2.2,tint:0xe2d6d2,uv:.1});tube(232,6,-262,3.0,4,{side:L.pintura,sides:12,r2:2.8,tint:PAINT.rojo,uv:.1});tube(232,14,-262,2.7,4,{side:L.pintura,sides:12,r2:2.45,tint:PAINT.rojo,uv:.1});tube(232,23,-262,2.2,3,{side:L.nucleo,sides:10,uv:.3});box(232,-4,-262,16,2.4,12,{side:L.muro});
    for(let i=0;i<8;i++){const x=-60+i*44;box(x,-1,-300,26,5,7,{side:L.casco,top:L.cubierta,uv:.14});for(let j=0;j<4;j++)box(x-9+j*5.6,4,-300,5,3+hash(i*4+j)*7,6,{side:L.chapa,uv:.2,tint:TONES[(i+j*3)%10]});box(x+11,4,-300,3.6,12,6,{side:L.pintura,tint:PAINT.blanco,uv:.2});}
  });
  // Lo que rodea al puerto y solo se ve desde el aire: suelo, naves, avenidas y barrio.
  area('land',()=>{
    for(let i=0;i<7;i++)for(let j=0;j<4;j++)floor(-420+i*120,-152+j*120,-300+i*120,-32+j*120,-.07,L.asfalto,{tint:0xb8a8a0,uv:.12});
    floor(-420,62,420,74,-.03,L.patio,{tint:0x8f8894,uv:.3});floor(-104,-150,-93,62,-.03,L.patio,{tint:0x8f8894,uv:.3});floor(60,-60,71,62,-.03,L.patio,{tint:0x8f8894,uv:.3});
    for(let i=0;i<34;i++)floor(-400+i*24,67.6,-390+i*24,68.2,-.02,L.pintura,{tint:0xf0e2b0});
    const shed=(x,z,w,d,h,i)=>{box(x,-.1,z,w,h,d,{side:i%3?L.chapa:L.ladrillo,uv:.16,top:L.techo,topTint:[0x9a8f96,0xa8766a,0x7c8c98][i%3],tint:[0xc9b7a4,0xd8a48c,0xa9b6bd,0xc4b094][i%4]});box(x,h-.1,z,w*.3,1.6,d*.86,{side:L.persiana,top:L.techo,uv:.2});for(let k=0;k<3;k++)box(x+(k-1)*w*.28,h-.1,z+d*.3,1.6,1.2,1.6,{side:L.persiana,top:L.techo,uv:.3});};
    let n=0;for(let i=0;i<7;i++)for(let j=0;j<3;j++){const x=-390+i*46,z=-128+j*62;if(x<-112)shed(x,z,34,40+hash(n)*12,8+hash(n*3)*6,n++);}
    for(let i=0;i<7;i++)for(let j=0;j<2;j++)shed(92+i*46,-34+j*56,34,40+hash(n)*8,8+hash(n*3)*6,n++);for(const [x,z]of [[-72,-34],[-72,14]])shed(x,z,28,36,9,n++);
    for(let i=0;i<30;i++)for(let j=0;j<4;j++){const x=-400+i*27+hash(i+j*9)*6,z=92+j*34,h=7+hash(i*5+j*3)*(12+j*13);box(x,-.1,z,16+hash(i+j)*6,h,17,{side:L.muroCristal,top:L.techo,uv:.12,tint:[0xc8a59a,0xb59cb6,0xd0b08c,0x9d97b8][(i+j*3)%4]});}
    for(let i=0;i<26;i++){palm(-300+i*24,0,60,6+hash(i)*2);if(i%2)palm(-300+i*24,0,76,6+hash(i+4)*2);}
  });
  area('sea',()=>floor(-420,-420,420,-152,SEA,L.agua,{step:120,uv:.1}));

  // Ventanas que estallan: cara, centro de la base y medidas; tapan la pintada en el muro.
  const GLASS=[];for(let i=0;i<9;i++)if(i!==2&&i!==6)GLASS.push({stop:0,face:'s',x:-14.4+i*3.6,y:4.7,z:-16.14,w:2.2,h:1.9});for(const s of [-1,1])for(const x of [6.1,10,14.4])if(!(s<0&&x===10||s>0&&x===6.1))GLASS.push({stop:0,face:'s',x:s*x,y:1,z:-16.08,w:2.6,h:2.6});
  for(const x of [-13.6,-10.5,-7.4,7.4,10.5,13.6])GLASS.push({stop:1,face:'s',x,y:1,z:-43.79,w:2.7,h:2.3});
  for(let f=0;f<3;f++)for(let i=0;i<4;i++)GLASS.push({stop:2,face:'s',x:-10+i*3,y:1+f*3.7,z:-62.42,w:2,h:2});
  for(let i=0;i<7;i++)if((i+1)%3!==1)GLASS.push({stop:11,face:'w',x:152.71,y:DECK+4,z:-172-10.8+i*3.6,w:1.4,h:1.2});
  // ── Piezas que se mueven: cada una en su origen ──
  const parts={};const part=(id,draw)=>{zone=E.builder();const keep=solids.length;draw(zone);solids.length=keep;parts[id]=zone;};
  part('grua',()=>{
    // Pórtico de 34 m: patas, vigas, celosías, pluma sobre el barco, sala de máquinas y cabina.
    const t=0xd2553c,leg=(x,z)=>{box(x,1.3,z,1.1,22,1.3,{side:L.paneles,tint:t,uv:.35});for(const s of [-1,1])for(const k of [-.7,.7])wheel(x+k,.45,z+s*.05,.42,.5);box(x,.7,z,3.4,.8,1.1,{side:L.peligro,uv:.5});};
    for(const x of [-7,7])for(const z of [5.6,-5.6])leg(x,z);
    for(const x of [-7,7]){box(x,12,0,.8,1.1,11.2,{side:L.paneles,tint:t,uv:.35});box(x,22.6,0,1.1,1.4,13.4,{side:L.paneles,tint:t,uv:.35});for(const [y,h]of [[13.1,9.4]])zone.sheet([x,y,5.4],[x,y,-5.4],h,L.celosia,{uv:1/h,fit:false,u:1/5.4,tint:t});}
    for(const z of [5.6,-5.6]){box(0,12,z,14,1,.8,{side:L.paneles,tint:t,uv:.35});box(0,22.6,z,14,1.4,1,{side:L.paneles,tint:t,uv:.35});zone.sheet([-7,13,z],[7,13,z],9.4,L.celosia,{uv:1/9.4,u:1/7,tint:t});}
    for(const x of [-2,2]){box(x,24,-8,.7,1.3,56,{side:L.paneles,tint:t,uv:.35});zone.sheet([x,25.3,20],[x,25.3,-36],1.7,L.celosia,{uv:1/1.7,u:1/2,tint:t});}
    for(let i=0;i<11;i++)box(0,24.3,18-i*5.2,4,.5,.4,{side:L.pintura,tint:t});
    zone.push(M.move(0,24,4));for(const x of [-2.4,2.4])zone.box(x,0,0,.7,15,.8,{side:L.paneles,tint:t,uv:.35});zone.box(0,14.4,0,5.6,.9,1,{side:L.paneles,tint:t,uv:.35});zone.pop();for(const x of [-2,2]){pipe([x,38.4,4],[x,26,-33],.12,{side:L.pintura,tint:0x8a90a0,sides:6});pipe([x,38.4,4],[x,26,-16],.12,{side:L.pintura,tint:0x8a90a0,sides:6});pipe([x,38.4,4],[x,26,19],.12,{side:L.pintura,tint:0x8a90a0,sides:6});}
    box(0,25.4,13,5.4,3.6,7,{side:L.paneles,top:L.techo,tint:PAINT.crema,uv:.35});pane('e',2.72,26,13,5,2.2,L.rotulosA,{band:2});pane('w',-2.72,26,13,5,2.2,L.rotulosA,{band:2});
    for(let i=0;i<14;i++)box(7.9,1.4+i*1.5,(i%2?i%4:4-i%4)*.6-4.8,1.1,.08,2.4,{side:L.peldanos});rail(8.4,5.6,8.4,-5.6,12);rail(-8.4,5.6,-8.4,-5.6,12);
  });
  part('carro',()=>{box(0,-.7,0,4.8,.8,3.4,{side:L.paneles,tint:PAINT.mostaza,uv:.4,under:true});box(3.1,-3,0,1.9,2.2,2,{side:L.ventanaLuz,top:L.pintura,fit:true,taper:.1,under:true});for(const s of [-1,1])for(const k of [-1,1])wheel(s*2,.1,k*1.2,.24,.2);});
  part('spreader',()=>{box(0,0,0,2.5,.34,12.2,{side:L.peligro,uv:.5,under:true});box(0,.34,0,1.5,.5,4,{side:L.paneles,tint:PAINT.mostaza});for(const s of [-1,1])for(const k of [-1,1])box(s*1.15,-.3,k*5.9,.24,.36,.24,{side:L.pintura,tint:0x5a5f6c});});
  TONES.slice(0,6).forEach((tint,i)=>part('caja'+i,()=>container(0,0,0,{tint,free:true})));
  // Lo que queda de un contenedor reventado: planchas dobladas por las dos caras y el armazón aplastado.
  TONES.slice(0,6).forEach((tint,i)=>part('plancha'+i,()=>{const t=E.color(tint),cut=[[-1.2,-.9,0],[-.2,-1.02,.16],[.9,-.86,.05],[1.25,-.7,-.12]],far=[[-1.1,.8,.1],[-.1,1.02,.24],[.8,.96,.12],[1.15,.72,-.04]];
    for(let k=0;k<3;k++){const q=[cut[k],cut[k+1],far[k+1],far[k]].map(([x,z,y])=>[x,y,z]),uv=[[k*.33,1],[k*.33+.33,1],[k*.33+.33,0],[k*.33,0]];zone.quad([q[0],q[1],q[2],q[3]],uv,L.chapa,t);zone.quad([q[1],q[0],q[3],q[2]].map(([x,y,z])=>[x,y-.02,z]),[uv[1],uv[0],uv[3],uv[2]],L.chapa,t.map(v=>v*.5));}}));
  TONES.slice(0,6).forEach((tint,i)=>part('aplastado'+i,()=>{box(0,0,0,2.7,.42,6.2,{side:L.chapa,top:L.techo,tint,taper:.22,uv:.42});zone.push(M.move(-.5,.36,.9),M.rz(.16),M.rx(-.07));zone.box(0,0,0,1.7,.24,3.6,{side:L.chapa,top:L.techo,tint,taper:.3,uv:.42});zone.pop();zone.push(M.move(.9,.3,-1.9),M.ry(.5),M.rz(-.3));zone.box(0,0,0,1.3,.16,1.9,{side:L.puertas,tint,under:true,fit:true});zone.pop();for(const s of [-1,1])pipe([s*1.3,.05,3],[s*1.05,.62,2.2],.07,{side:L.pintura,tint,sides:5});}));
  part('cajaCorta',()=>container(0,0,0,{tint:PAINT.rojo,free:true,short:true}));
  part('cajaRota',()=>container(0,0,0,{tint:PAINT.mostaza,free:true,open:true}));
  part('montacargas',()=>{const t=PAINT.mostaza;box(0,.35,-.3,1.15,.62,2,{side:L.pintura,tint:t,taper:.06,uv:.4});box(0,.95,-1,1.1,.5,.66,{side:L.pintura,tint:0x4a4f5c,taper:.1});box(0,.97,-.2,.6,.12,.55,{side:L.lona,tint:0x3c4048});box(0,1.05,-.5,.58,.6,.1,{side:L.lona,tint:0x3c4048});for(const s of [-1,1]){for(const z of [-.95,.55])box(s*.52,.9,z,.07,1.3,.07,{side:L.pintura,tint:0x3a3e4a});wheel(s*.52,.3,.45,.3,.24);wheel(s*.5,.26,-1,.26,.2);box(s*.34,.1,.86,.09,2.2,.12,{side:L.pintura,tint:0x5a5f6c});box(s*.3,.12,1.5,.13,.06,1.2,{side:L.pintura,tint:0xaab0be});}box(0,2.2,-.2,1.2,.08,1.7,{side:L.pintura,tint:t,under:true});box(0,.18,1.6,1,.9,.9,{side:L.madera,fit:true});});
  part('vidrioRoto',()=>{const n=11,q=[];for(let i=0;i<n;i++){const a=i/n*2*PI,r=.30+.16*hash(i*3.7);q.push([cos(a)*r,.5+sin(a)*r]);}zone.quad([[-.5,0,0],[.5,0,0],[.5,1,0],[-.5,1,0]],[[.1,.9],[.9,.9],[.9,.1],[.1,.1]],L.ventana,[.62,.62,.72]);for(let i=0;i<n;i++){const a=q[i],b=q[(i+1)%n];zone.quad([[0,.5,.01],[a[0],a[1],.01],[(a[0]+b[0])/2,(a[1]+b[1])/2,.01],[b[0],b[1],.01]],[[.5,.5],[.4,.5],[.45,.45],[.5,.4]],L.goma,[.16,.14,.24]);}});
  part('patrulla',()=>car(0,0,0,{police:true,tint:0x2f3d6e,roof:0xe8e8ee}));
  part('patrullaRota',()=>{box(0,.18,0,1.9,.34,4.4,{side:L.goma,tint:0x5a5560});box(0,.5,1.3,1.8,.22,1.5,{side:L.pintura,tint:0x3a3440,taper:.2});box(.1,.5,-1.6,1.7,.2,1,{side:L.pintura,tint:0x4a3a3c,taper:.16});box(-.1,.5,-.3,1.5,.36,1.9,{side:L.pintura,tint:0x2c2832,taper:.3});for(const s of [-1,1])for(const k of [-1.38,1.42])wheel(s*.84,.26,k,.28,.24,{hub:0x4a4448});});
  part('ventilador',()=>{tube(0,-.5,0,.04,.5,{side:L.pintura,sides:6,tint:0x50566a});tube(0,-.62,0,.16,.16,{side:L.pintura,sides:10,tint:0xc8ccd6,bottom:true});for(let i=0;i<4;i++){zone.push(M.ry(i*PI/2),M.move(.78,-.56,0),M.rx(.2));zone.box(0,0,0,1.2,.03,.26,{side:L.madera,under:true,uv:.8});zone.pop();}});
  part('colgante',()=>{tube(0,-1.3,0,.02,1.3,{side:L.pintura,sides:4,tint:0x30333e});tube(0,-1.62,0,.42,.34,{side:L.pintura,sides:16,r2:.1,tint:0x4a8a7c});zone.push(M.move(0,-1.62,0));zone.tube(0,-.06,0,.4,.06,{side:L.nucleo,sides:16,fit:true,bottom:L.nucleo});zone.pop();});
  part('barril',()=>{for(const [y,h]of [[0,.28],[.31,.28],[.62,.28]])tube(0,y,0,.31,h,{side:L.bidon,sides:16,wrap:1,fit:true,top:L.pintura});for(const y of [.27,.59,.88])tube(0,y,0,.33,.05,{side:L.pintura,sides:16,tint:0xb84434,top:L.pintura});});
  part('cajon',()=>{box(0,0,0,.9,.9,.9,{side:L.madera,fit:true});for(const s of [-1,1])for(const k of [-1,1])box(s*.44,0,k*.44,.1,.93,.1,{side:L.madera,uv:1});});
  part('armas',()=>{box(0,0,0,1.1,.5,.62,{side:L.municion,fit:true,taper:.04});box(0,.5,0,1.14,.08,.66,{side:L.pintura,tint:0x5c6a44});for(const s of [-1,1])box(s*.58,.24,0,.06,.1,.3,{side:L.pintura,tint:0x3c4430});});
  part('persiana',()=>{box(0,0,0,5.9,3.4,.12,{side:L.persiana,uv:.36,tint:0xc4ccda});box(0,0,.02,5.9,.24,.2,{side:L.peligro,uv:.7});});
  part('compuerta',()=>{box(0,0,0,.16,2.5,1.8,{side:L.puertas,fit:true,tint:PAINT.mar});});
  part('radar',()=>{box(0,0,0,.24,.5,3.4,{side:L.pintura,tint:PAINT.blanco,taper:.06});});
  part('lancha',()=>{box(0,0,0,2.6,1.1,8,{side:L.pintura,tint:0x2f3d6e,taper:-.24,uv:.4});box(0,1.1,-.8,1.9,1.4,3,{side:L.ventana,top:L.pintura,topTint:0xe8e8ee,taper:.2,fit:true});box(0,2.5,-.8,1.2,.1,.4,{side:L.pintura});zone.push(M.move(0,.2,4),M.rx(-.5));zone.box(0,0,0,2,1.2,1.2,{side:L.pintura,tint:0x2f3d6e,taper:.4});zone.pop();});
  part('heli',()=>{zone.push(M.rz(PI/2));zone.pop();zone.ball(0,0,.4,1.15,{side:L.pintura,tint:0x2f3d6e,sides:14,rings:8,sy:.95});zone.ball(0,.12,1.05,.86,{side:L.ventana,sides:12,rings:6});pipe([0,.2,-.6],[0,.5,-5],.36,{side:L.pintura,tint:0x2f3d6e,sides:10,r2:.13});box(0,.5,-5,.08,1.3,.6,{side:L.pintura,tint:0xe8e8ee});box(0,.95,0,.5,.4,1.1,{side:L.pintura,tint:0x2f3d6e,taper:.1});for(const s of [-1,1]){pipe([s*.8,-1.3,-1.4],[s*.8,-1.3,1.7],.06,{side:L.pintura,tint:0x50566a,sides:6});for(const z of [-.8,.9])pipe([s*.8,-1.3,z],[s*.45,-.7,z],.05,{side:L.pintura,tint:0x50566a,sides:5});}zone.ball(0,-.95,1.2,.24,{side:L.nucleo,sides:8,rings:4});});
  part('rotor',()=>{for(let i=0;i<3;i++){zone.push(M.ry(i*2*PI/3));zone.box(2.3,0,0,4.6,.04,.26,{side:L.pintura,tint:0x3a3e4a,under:true});zone.pop();}tube(0,-.4,0,.1,.5,{side:L.pintura,sides:6,tint:0x50566a});});

  // ── Paradas ── p: dónde se queda Cap; look: a dónde mira; cover: cuánto baja al cubrirse.
  const at=(x,z,y=0)=>[x,y+EYE,z],STOPS=[
    {id:'plaza',scene:0,p:at(0,8),look:[0,3.1,-16]},{id:'recepcion',scene:0,roof:OFFICE.top,p:at(0,-19),look:[0,2.2,-40]},{id:'carga',scene:0,p:at(0,-47),look:[1.4,3.4,-62]},
    {id:'calle',scene:1,p:at(9,-66),look:[8.4,3.4,-92]},{id:'cruce',scene:1,p:at(-4.4,-88.2),look:[3,3.2,-108]},{id:'barricada',scene:1,p:at(2,-106.2),look:[1,7.9,-130]},
    {id:'gruas',scene:2,p:at(16,-138.6),look:[44,4.6,-146]},{id:'caida',scene:2,p:at(46,-140.6),look:[72,4.2,-146]},{id:'pasarela',scene:2,p:at(78,-139.6),look:[100,4.4,-152]},
    {id:'cubierta',scene:3,p:at(109.4,-168,DECK),look:[136,DECK+3.2,-169.4]},{id:'bodega',scene:3,p:at(127.6,-171.8,DECK),look:[152,DECK+4,-167.6]},{id:'castillo',scene:3,p:at(143.6,-168.4,DECK),look:[153,DECK+6.4,-172]},
    {id:'proa',scene:4,p:at(170,-176.2,DECK),look:[187,16.4,-206]},{id:'babor',scene:4,p:at(179.6,-178.2,DECK),look:[188.5,16.4,-206]},{id:'roda',scene:4,p:at(189.4,-175.2,DECK),look:[187.5,16.4,-206]}];
  // Camino entre paradas: puntos de paso y mirada; se recorre con una curva suave.
  const via=(p,look)=>({p,look}),PATH=[
    [via(at(3.6,7.4),[1,2.6,-16]),via(at(3.4,1.6),[0,2.2,-16]),via(at(.8,-5),[-.4,3.4,-16]),via(at(0,-12.6),[0,2,-24])].concat(via(at(1.7,-16.4),[1,2,-36])),
    [via(at(3.3,-20.2),[1,1.9,-38]),via(at(1.5,-24.6),[-8,3.3,-34]),via(at(0,-31),[7,3.2,-40]),via(at(0,-38),[0,1.9,-50]),via(at(0,-43),[2,2.6,-60])],
    [via(at(3.2,-48.4),[6,2.4,-62]),via(at(6.4,-54),[-4,5.4,-62]),via(at(7,-60),[7,2.4,-74])],
    [via(at(10.9,-68.6),[8,3,-88]),via(at(10.6,-74.6),[3,5.2,-90]),via(at(8.2,-83),[-6,2.4,-90]),via(at(1.4,-86.2),[-10,3.2,-92])],
    [via(at(-6.7,-90.4),[0,4,-110]),via(at(-6.6,-96),[8,3.4,-100]),via(at(-3.4,-102),[2,7,-128])],
    [via(at(5.4,-107.6),[4,5,-128]),via(at(8.8,-117.8),[2,3,-134]),via(at(9.6,-127),[30,9,-146]),via(at(12.4,-134.8),[40,14,-148])],
    [via(at(17.4,-136.6),[36,12,-150]),via(at(25,-140.6),[52,17,-150]),via(at(36,-140.8),[60,6,-146])],
    // El contenedor caído corta el muelle: se rodea por tierra, cruzando el riel entre pata y pata de las grúas.
    [via(at(47.4,-142.9),[64,3,-146]),via(at(51.4,-141.2),[72,4.2,-142]),via(at(54.4,-138),[76,4.4,-139]),via(at(59,-135.9),[82,4.6,-138]),via(at(65.6,-135.9),[88,4.4,-141]),via(at(70.2,-138.6),[94,5,-147]),via(at(73.6,-140.9),[97,5,-151])],
    [via(at(79.6,-141.8),[92,3,-153]),via(at(88.6,-150),[96,3.4,-155]),via([92.4,EYE,-154.6],[106,DECK+2,-156]),via([98.4,3.7+EYE,-154.6],[110,DECK+3,-160]),via([103.8,DECK+EYE,-155.8],[106,DECK+2,-170]),via(at(103.4,-162.4,DECK),[124,DECK+2.4,-172]),via(at(104,-168.9,DECK),[130,DECK+2.6,-170])],
    [via(at(111.4,-170.6,DECK),[130,DECK+3,-168]),via(at(116.4,-173,DECK),[122,DECK+5,-162]),via(at(123,-171.4,DECK),[142,DECK+3,-172])],
    [via(at(129.8,-169.4,DECK),[146,DECK+3,-166]),via(at(136.6,-169,DECK),[153,DECK+9,-172])],
    [via(at(145.8,-170.8,DECK),[158,DECK+2,-172]),via(at(152,-172,DECK),[166,DECK+1.8,-172]),via(at(161,-172,DECK),[178,DECK+1.6,-176]),via(at(166,-174,DECK),[184,DECK+2,-196])],
    [via(at(172.6,-175.4,DECK),[186,13,-206]),via(at(176.4,-176.6,DECK),[188,13,-206])],
    [via(at(182.4,-176.6,DECK),[187.5,13,-206]),via(at(186,-174.6,DECK),[187.5,13,-206])]];
  // Catmull-Rom centrípeta muestreada por longitud, para andar a paso constante.
  const spline=(points,key)=>{const P=points.map(q=>q[key]);return u=>{const n=P.length-1,f=min(n-1e-6,max(0,u)*n),i=Math.floor(f),t=f-i,a=P[max(0,i-1)],b=P[i],c=P[i+1],d=P[min(n,i+2)];return b.map((v,k)=>.5*((2*v)+(-a[k]+c[k])*t+(2*a[k]-5*v+4*c[k]-d[k])*t*t+(-a[k]+3*v-3*c[k]+d[k])*t*t*t));};};
  const legs=PATH.map((middle,i)=>{const points=[STOPS[i],...middle,STOPS[i+1]],where=spline(points,'p'),look=spline(points,'look'),table=[0];let last=where(0),n=160;for(let k=1;k<=n;k++){const p=where(k/n);table.push(table[k-1]+hypot(p[0]-last[0],p[1]-last[1],p[2]-last[2]));last=p;}
    return{length:table[n],at(s){const goal=max(0,min(1,s))*table[n];let k=1;while(k<n&&table[k]<goal)k++;const u=(k-1+(goal-table[k-1])/max(1e-6,table[k]-table[k-1]))/n;return{p:where(u),look:look(u)};}};});
  const aim=(p,look)=>{const d=[look[0]-p[0],look[1]-p[1],look[2]-p[2]];return{yaw:atan2(d[0],-d[2]),pitch:atan2(d[1],hypot(d[0],d[2]))};};

  // ── Tapar y alcanzar ── Rayo contra las cajas sólidas: distancia o Infinity.
  function hit(o,d,far=1e9,list=solids){let best=far;for(const s of list){let t0=0,t1=best;for(let k=0;k<3;k++){const v=d[k],a=(s.a[k]-o[k])/v,b=(s.b[k]-o[k])/v;if(v===0){if(o[k]<s.a[k]||o[k]>s.b[k]){t0=1;t1=0;break;}continue;}t0=max(t0,min(a,b));t1=min(t1,max(a,b));if(t0>t1)break;}if(t0<=t1&&t0>.001&&t0<best)best=t0;}return best<far?best:Infinity;}
  const clear=(a,b)=>{const d=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],l=hypot(...d);return hit(a,d.map(v=>v/l),l)===Infinity;};
  const NEAR=STOPS.map(stop=>solids.filter(s=>{const x=max(s.a[0]-stop.p[0],0,stop.p[0]-s.b[0]),z=max(s.a[2]-stop.p[2],0,stop.p[2]-s.b[2]);return hypot(x,z)<70;}));
  const LAMPS=[
    // x y z radio r g b — farolas, lámparas y focos por escena
    [-3,4.2,-22,11,1.1,.78,.46],[3,4.2,-28,11,1.1,.78,.46],[-3,4.2,-34,11,1.1,.78,.46],[3,4.2,-40,11,1.1,.78,.46],[11,2.2,-30,8,.5,.7,1],[-11,2.2,-32,8,.5,.7,1],[0,3.2,-14,8,1.2,.86,.5],
    [-3,5.2,-47,12,1.3,.9,.5],[10,5.2,-60,12,1.3,.9,.5],[4.2,8,-68,17,1.4,.95,.5],[13,8,-84,17,1.4,.95,.5],[-10.2,8,-79.6,17,1.4,.95,.5],[-10,8,-98,17,1.4,.95,.5],[13.4,8,-108,17,1.4,.95,.5],
    ...[10,36,62,88,114,140].map(x=>[x,8.6,-137,20,1.7,1.15,.6]),[29,1.4,-143,6,.35,1.3,.6],[98,2.6,-140,8,1.2,.9,.5],
    [105,DECK+5.8,-166.4,17,1.5,1.05,.6],[122,DECK+5.8,-166,17,1.5,1.05,.6],[131.6,DECK+5.8,-174.6,17,1.5,1.05,.6],[150,DECK+6,-163,16,1.6,1.1,.6],[150,DECK+6,-181,16,1.6,1.1,.6],[152,DECK+2.4,-172,8,1.3,.4,.3],[166.6,DECK+5.6,-162.6,18,1.5,1.05,.6],[172,DECK+7,-186,16,.6,.8,1.2]];
  const api={GLASS,POLICE,EYE,DECK,SEA,PAINT,TONES,OFFICE,SHIP,STOPS,PATH,legs,aim,solids,hit,clear,near:i=>NEAR[i],LAMPS,zones:Object.fromEntries(Object.entries(zones).map(([k,b])=>[k,b])),parts,hash};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.PuertoMundo=api;
})(typeof window!=='undefined'?window:globalThis);
