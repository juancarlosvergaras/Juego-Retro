(function(root){
 'use strict';
 // Dibujo de la misión 10 sobre la cámara de horizon-renderer.js: aviones, base aérea, blancos de
 // superficie, humo, la fractura del Cénit y el convoy. Todas las piezas son láminas pintadas
 // (build-interceptor.py, build-cenit.py); aquí solo se colocan, se giran y se animan.
 const Stage=typeof module!=='undefined'&&module.exports?require('./cenit-stage'):root.ArcadeCenitStage;
 const {clamp,lerp,ease,span}=Stage,TAU=Math.PI*2;
 const paths={flight:'assets/sprites/interceptor-vuelo.webp',turn:'assets/sprites/interceptor-giro.webp',flame:'assets/sprites/llama-interceptor-8.webp',
  strip:'assets/sprites/pista-cenit.webp',base:'assets/sprites/base-cenit.webp',relay:'assets/sprites/antena-cenit-8.webp',battery:'assets/sprites/bateria-cenit-8.webp',gun:'assets/sprites/canon-cubierta-8.webp',
  smoke:'assets/sprites/humo-cenit-8.webp',blast:'assets/sprites/explosion-cenit-8.webp',splash:'assets/sprites/columna-mar-8.webp',boats:'assets/sprites/barcos-convoy-8.webp'};
 const ELEVATIONS=[90,78,66,55,45,36,28,21,15,10,5,0,-7],VIEWS=[12,38,90],CELL=[208,204],PER_UNIT=12;
 const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a)),hash=n=>{const v=Math.sin(n*127.1)*43758.5453;return v-Math.floor(v);};
 const nearest=(list,v)=>list.reduce((best,e,i)=>Math.abs(e-v)<Math.abs(list[best]-v)?i:best,0);
 // Cuadro de la hoja que corresponde a un avión visto desde la cámara: puro, para poder probarlo.
 function pose(cam,n){
  const dx=n.x-cam.x,dy=n.y-cam.y,dz=n.z-cam.z,flat=Math.hypot(dx,dz),steep=Math.atan2(-dy,flat);
  // Con la cámara mirando hacia abajo, el rumbo en pantalla es el de la cámara aunque el avión esté
  // en un borde. `over` pasa poco a poco de la vista trasera (0) a la cenital (1).
  const soft=u=>{u=Math.max(0,Math.min(1,u));return u*u*(3-2*u);},over=Math.max(soft((-(cam.pitch||0)-.45)/.5),soft((Math.abs(steep)-1)/.2));
  const bearing=Math.atan2(dx,dz),toward=cam.yaw+wrap(bearing-cam.yaw)*(1-over),rel=wrap((n.yaw||0)-toward);
  // Lo que se aparta hacia los lados no cambia la altura desde la que se ve.
  const ahead=Math.abs(dx*Math.sin(cam.yaw)+dz*Math.cos(cam.yaw)),height=Math.atan2(-dy,flat+(ahead-flat)*over);
  const elevation=(height+(n.pitch||0)*Math.cos(rel))*180/Math.PI,bank=-(n.roll||0);
  if(Math.abs(rel)<.14&&n.sheet!=='vega'){
   const col=Math.min(5,Math.round(Math.abs(bank)/.2)),row=nearest(ELEVATIONS,elevation),rest=Math.abs(bank)-col*.2;
   return{sheet:'flight',col,row,flip:bank<0,rotate:Math.sign(bank)*rest*Math.cos(elevation*Math.PI/180),elevation,rel};
  }
  const row=nearest(VIEWS,elevation),col=Math.min(12,Math.round(Math.abs(rel)/(Math.PI/12))),top=VIEWS[row]===90;
  return{sheet:'turn',col,row:row+(n.sheet==='vega'?3:0),flip:rel<0,rotate:top?Math.sign(rel)*(Math.abs(rel)-col*Math.PI/12):bank*Math.cos(rel)*Math.cos(elevation*Math.PI/180),elevation,rel};
 }
 function create({ctx,images,push,view,project,look}){
  const doc=ctx.canvas.ownerDocument;let puffs=[],last=-1,smokeAt=0,charred=null,shape=null;
  const cell=(img,w,h,col,row,x,y,dw,dh)=>ctx.drawImage(img,col*w,row*h,w,h,x,y,dw,dh);
  // Las láminas se reducen con filtro y se amplían con píxeles limpios.
  const crisp=k=>{ctx.imageSmoothingEnabled=k<.8;if(k<.8)ctx.imageSmoothingQuality='high';};
  function flyer(n,{alpha=1,flash=0,throttle=.5,t=0,wheels=0,bias=0}={}){
   const cam=look(),at=project(cam,n);if(!at)return;
   const depth=view(cam,n.x,n.y,n.z)[2];if(depth<6)return;
   const p=pose(cam,n),img=images[p.sheet],unit=cam.lens/depth,k=unit/PER_UNIT;if(!img)return;
   push({depth:depth+bias,paint(){
    ctx.save();ctx.globalAlpha*=alpha;ctx.translate(...at);
    if(wheels>0)gear(unit,wheels);
    ctx.rotate(p.rotate);if(p.flip)ctx.scale(-1,1);
    const w=CELL[0]*k,h=CELL[1]*k,e=p.elevation*Math.PI/180;
    // Chorro: largo visto desde arriba o de lado, disco encendido visto desde atrás.
    const tail=Math.abs(p.rel)<.14||VIEWS[p.row%3]===90?1:0,frame=Math.floor(t*22)%8;
    const jets=()=>{if(!images.flame||throttle<=0||!tail)return;const roll=(p.sheet==='flight'?p.col*.2:0),long=Math.sin(Math.max(0,e));
     for(const d of [-1,1]){const x=d*.95*Math.cos(roll)*unit,y=(8*long+d*.95*Math.sin(roll)*Math.cos(e)*0+.1)*unit+d*.95*Math.sin(roll)*unit;
      if(long>.22){const s=unit*(1.5+throttle*.5);cell(images.flame,48,96,(frame+(d>0?3:0))%8,0,x-s/2,y-.4*unit,s,unit*(2+5.4*throttle)*long);}
      if(long<.5&&Math.cos(p.rel)>0){const s=unit*(2.2+1.1*throttle+.12*Math.sin(t*37+d));cell(images.flame,48,96,(frame+(d>0?4:0))%8,1,x-s/2,y-s,s,s*2);}}};
    if(p.elevation>12)jets();
    crisp(k);
    const row=p.row,x=-w/2,y=-h/2;
    cell(img,CELL[0],CELL[1],p.col,row,x,y,w,h);
    if(flash>0){ctx.globalAlpha*=flash;ctx.globalCompositeOperation='lighter';cell(img,CELL[0],CELL[1],p.col,row,x,y,w,h);ctx.globalCompositeOperation='source-over';}
    if(p.elevation<=12)jets();
    ctx.restore();ctx.imageSmoothingEnabled=false;
   }});
  }
  // Tren de aterrizaje: patas con amortiguador y ruedas con llanta.
  function gear(unit,down){
   for(const [x,y,s] of [[-1.7,1.65,1],[1.7,1.65,1],[0,1.2,.8]]){
    const top=.3*unit,foot=lerp(top,y*unit,down),r=.36*unit*s;
    ctx.lineCap='round';ctx.strokeStyle='#17131f';ctx.lineWidth=.32*unit;ctx.beginPath();ctx.moveTo(x*.75*unit,top);ctx.lineTo(x*unit,foot);ctx.stroke();
    ctx.strokeStyle='#b9b2a6';ctx.lineWidth=.15*unit;ctx.stroke();
    for(const [k,c] of [[1.18,'#17131f'],[.95,'#3a3543'],[.5,'#a59b90'],[.2,'#4c4552']]){ctx.fillStyle=c;ctx.beginPath();ctx.ellipse(x*unit,foot,r*k*.62,r*k,0,0,TAU);ctx.fill();}
   }
  }
  // La sombra es la silueta del propio avión visto desde arriba.
  function silhouette(){
   if(shape||!doc||!images.flight)return shape;
   shape=doc.createElement('canvas');shape.width=CELL[0];shape.height=CELL[1];const g=shape.getContext('2d');g.drawImage(images.flight,0,0,CELL[0],CELL[1],0,0,CELL[0],CELL[1]);
   g.globalCompositeOperation='source-in';g.fillStyle='#0c1024';g.fillRect(0,0,CELL[0],CELL[1]);return shape;
  }
  function shadow(n,strength=.5){
   const cam=look(),at=project(cam,{x:n.x,y:.05,z:n.z});if(!at||n.y>40)return;
   const v=view(cam,n.x,.05,n.z)[2],unit=cam.lens/v,flat=clamp((cam.y)/Math.hypot(cam.y,Math.hypot(n.x-cam.x,n.z-cam.z)),.08,1),grow=1+n.y*.02;
   const shape=silhouette();if(!shape)return;
   push({depth:v+3,paint(){const k=unit/PER_UNIT*grow;ctx.save();ctx.globalAlpha=strength*clamp(1-n.y/42);ctx.translate(...at);ctx.scale(k,k*flat);ctx.rotate(wrap((n.yaw||0)-cam.yaw));
    ctx.drawImage(shape,-CELL[0]/2,-CELL[1]/2);ctx.restore();}});
  }
  // ── Lámina de pie sobre el terreno ──
  function stand(img,[sx,sy,sw,sh],foot,o,unitsPerPixel,bias=0){
   const cam=look();if(!img||cam.pitch<-1.15)return;
   const d=view(cam,o.x,o.y||0,o.z)[2],at=project(cam,{x:o.x,y:o.y||0,z:o.z});if(!at||d<4||d>640)return;
   const k=unitsPerPixel*cam.lens/d;
   push({depth:d+bias,paint(){ctx.save();ctx.globalAlpha*=clamp((cam.pitch+1.15)/.45);crisp(k);ctx.drawImage(img,sx,sy,sw,sh,at[0]-foot[0]*k,at[1]-foot[1]*k,sw*k,sh*k);ctx.restore();ctx.imageSmoothingEnabled=false;}});
  }
  function airfield(t){
   const z=Stage.STRIP.from,img=images.base;if(look().z>z+Stage.STRIP.length+60)return;
   stand(img,[0,0,400,264],[176,252],{x:-54,z:z+66},.135,4);
   stand(img,[400,0,400,264],[150,252],{x:-78,z:z+118},.17,4);
   for(const [x,q,k] of [[42,46,.1],[34,96,.085],[-34,128,.1],[46,150,.11],[-46,176,.1],[31,205,.09],[-29,222,.085],[62,20,.12],[-74,40,.13]])stand(img,[800,0,400,262],[200,250],{x,z:z+q},k);
   stand(img,[1424,48,176,216],[31,212],{x:21,z:z+38},.045);
   for(let q=4;q<232;q+=15)for(const x of [-14.2,14.2])stand(img,[1272,214,38,40],[18,37],{x,z:z+q},.03);
   if(Math.floor(t*2)%2===0)for(const [x,y,q] of [[-76.5,41.5,118],[-39.5,39.5,118]])halo({x,y,z:z+q},3.2,'255,92,66',.7);
  }
  function halo(o,size,color,alpha){const cam=look(),at=project(cam,o);if(!at||cam.pitch<-1.1)return;const d=view(cam,o.x,o.y,o.z)[2],r=size*cam.lens/d;
   push({depth:d-1,paint(){const g=ctx.createRadialGradient(...at,0,...at,r);g.addColorStop(0,'rgba('+color+','+alpha+')');g.addColorStop(1,'rgba('+color+',0)');ctx.fillStyle=g;ctx.fillRect(at[0]-r,at[1]-r,2*r,2*r);}});}
  function person(pilot,at,hero){
   const cam=look(),d=view(cam,at.x,at.y,at.z)[2],to=project(cam,at);if(!to||!pilot)return;
   push({depth:d-3,paint(){const k=2.6/46*cam.lens/d;ctx.save();ctx.translate(...to);ctx.scale(k,k);pilot(ctx,hero);ctx.restore();}});
  }
  // ── Antenas y baterías ──
  function site(n,s){
   // La lámina es cenital: se retira cuando la cámara baja detrás del avión.
   const cam=look(),at=project(cam,{x:n.x,y:0,z:n.z}),seen=clamp((-.62-cam.pitch)/.4);if(!at||!seen)return;
   const d=view(cam,n.x,0,n.z)[2],k=(n.kind==='relay'?.215:n.kind==='gun'?.36:.2)*cam.lens/d,img=images[n.kind],[w,h,fx,fy]=n.kind==='relay'?[128,136,64,88]:n.kind==='gun'?[64,64,32,34]:[104,104,52,66];
   if(!img||at[1]>ctx.canvas.height+90||at[1]<-90)return;
   const frame=n.hp<=0?Math.floor(s.t*8)%8:n.kind==='relay'?Math.floor(n.turn*5)%8:(Math.round(n.turn/(Math.PI/4))+8)%8,row=n.hp<=0?1:0;
   push({depth:n.kind==='gun'?d-6:d+40,paint(){ctx.save();ctx.translate(...at);
    // Espuma contra los pilares.
    if(n.kind!=='gun'){ctx.strokeStyle='#d9f4ea';ctx.lineWidth=2;ctx.globalAlpha=.5*seen;for(let i=0;i<9;i++){const a=i*TAU/9+Math.sin(s.t+i)*.1,r=(w*.46+4*Math.sin(s.t*2+i))*k;ctx.beginPath();ctx.ellipse(0,(h*.12)*k,r,r*.74,0,a,a+.34);ctx.stroke();}}ctx.globalAlpha=seen;
    ctx.imageSmoothingEnabled=k<.8;cell(img,w,h,frame,row,-fx*k,-fy*k,w*k,h*k);
    if(n.flash>0){ctx.globalCompositeOperation='lighter';ctx.globalAlpha=.7*seen;cell(img,w,h,frame,row,-fx*k,-fy*k,w*k,h*k);}
    ctx.restore();ctx.imageSmoothingEnabled=false;}});
  }
  // ── Humo y fuego que quedan en el aire ──
  function puff(o,size,drift={},life=1.1){if(puffs.length<150)puffs.push({x:o.x,y:o.y,z:o.z,size,t:last,life,vx:drift.x||0,vy:drift.y||0,vz:drift.z||0,seed:puffs.length%4});}
  function smoke(s){
   if(s.t<last-.01||s.t>last+1.5)puffs=[];
   const tick=s.t>=smokeAt||smokeAt>s.t+1;last=s.t;
   if(tick){smokeAt=s.t+.055;
    const p=s.player,tail=o=>({x:o.x-Math.sin(o.yaw)*5-Math.cos(o.yaw)*2.6,y:o.y+.5+2.6*Math.sin(o.roll||0),z:o.z-Math.cos(o.yaw)*5+Math.sin(o.yaw)*2.6}),drift={x:0,y:5,z:s.speed*.25*(1-(s.blend||0))};
    if(s.opening==null&&s.hp<=60&&hash(s.t*31)<(s.hp<=30?1:.55))puff(tail(p),(s.hp<=30?1.15:.8)+hash(s.t)*.5,drift,.55);
    for(const n of s.enemies)if(n.kind!=='carrier'&&n.kind!=='duquesa'&&n.maxHp&&n.hp<=n.maxHp*.5&&hash(s.t*17+n.phase)<.6)puff({x:n.x,y:n.y+1,z:n.z},2.6+hash(s.t*3)*1.5,drift);
    for(const n of s.sites||[])if(n.hp<=0&&Math.abs(n.z-s.route)<140&&hash(s.t*13+n.x)<.4)puff({x:n.x+hash(s.t)*6-3,y:5,z:n.z},5+hash(s.t*5)*4,{x:3,y:9,z:4},1.6);
    for(const f of s.fx)if(f.piece!=null&&f.piece<2)puff(f,2.2,{y:3},.7);
   }
   const cam=look(),glide=s.scroll||{x:0,z:0};puffs=puffs.filter(o=>s.t-o.t<o.life);for(const o of puffs)o.from??=glide;
   for(const o of puffs){const age=s.t-o.t,at={x:o.x+o.vx*age-glide.x+o.from.x,y:o.y+o.vy*age,z:o.z+o.vz*age-glide.z+o.from.z},to=project(cam,at);if(!to)continue;const d=view(cam,at.x,at.y,at.z)[2];if(d<5)continue;
    const u=age/o.life,r=o.size*(1+u*1.5)*cam.lens/d;if(r>420)continue;
    push({depth:d,paint(){if(!images.smoke)return;ctx.save();ctx.globalAlpha=.86*(1-u*u)*clamp((d-10)/12);ctx.translate(...to);if(o.seed&1)ctx.scale(-1,1);cell(images.smoke,96,96,Math.min(7,Math.floor(u*8)),0,-r,-r,2*r,2*r);ctx.restore();}});}
  }
  function blast(c,x,y,size,u){if(images.blast&&u>=0&&u<1)c.drawImage(images.blast,Math.min(7,Math.floor(u*8))*192,0,192,192,x-size/2,y-size/2,size,size);}
  function burst(f,s){
   const cam=look(),at=project(cam,f);if(!at)return;const d=view(cam,f.x,f.y,f.z)[2],unit=cam.lens/d,u=1-f.life/f.max;
   if(f.explosion){push({depth:d-1,paint(){blast(ctx,at[0],at[1],clamp((f.big?46:27)*unit,30,300),u);}});return;}
   // Trozo del avión derribado: un cuarto de su propia lámina, girando y ennegrecido.
   if(f.piece!=null&&images.fleet){const fleet=root.ArcadeCenit?.fleet||[],row=Math.max(0,fleet.findIndex(m=>m.id===f.model)),size=clamp((fleet[row]?.span||14)*.55*unit,8,120);
    push({depth:d,paint(){ctx.save();ctx.globalAlpha=clamp(f.life*3);ctx.translate(...at);ctx.rotate(f.spin+u*(7+f.piece)*(f.piece%2?1:-1));ctx.drawImage(images.fleet,(f.piece%2)*64,row*112+(f.piece>1?56:0),64,56,-size/2,-size*.44,size,size*.88);ctx.restore();
     blast(ctx,at[0],at[1],size*.7,(u*3+f.piece*.2)%1*.7);}});return;}
   const a=clamp(f.life/f.max,.15,1),r=Math.max(1,Math.round(a*.5*unit));
   push({depth:d,paint(){ctx.fillStyle=f.color;ctx.fillRect(Math.round(at[0]-r),Math.round(at[1]-r/2),r*2,r);ctx.fillRect(Math.round(at[0]-r/2),Math.round(at[1]-r),r,r*2);ctx.fillStyle='#fff6dc';ctx.fillRect(Math.round(at[0]),Math.round(at[1]),Math.max(1,r>>1),Math.max(1,r>>1));}});
  }
  // ── El Cénit ── (dentro de su lienzo local: 1 píxel de lámina = .205 unidades, núcleo en el origen)
  const hull=[[-150,18],[176,20],[-70,-30],[96,-44],[8,-96],[-196,2],[214,4],[40,34]];
  function wounds(n,s){
   const lost=1-n.hp/n.maxHp,many=Math.floor(lost*7);
   for(let i=0;i<many;i++){const [x,y]=hull[i],k=(s.t*.75+i*.37)%1;
    if(images.smoke){ctx.save();ctx.globalAlpha=.8*(1-k);cell(images.smoke,96,96,Math.floor(k*8),0,x-34-k*22,y-52-k*86,68+k*34,68+k*34);ctx.restore();}
    blast(ctx,x,y-6,34+8*Math.sin(s.t*9+i),.36+.24*((s.t*2.4+i*.3)%1));}
  }
  // Humo de una torreta rota, en el lienzo local del Cénit.
  function fume(x,y,t){if(!images.smoke)return;for(let i=0;i<2;i++){const k=(t*.8+i*.5)%1;ctx.save();ctx.globalAlpha=.75*(1-k);cell(images.smoke,96,96,Math.floor(k*8),0,x-20-k*14,y-30-k*62,40+k*30,40+k*30);ctx.restore();}blast(ctx,x,y+2,26+6*Math.sin(t*9),.38+.2*((t*2.1)%1));}
  const art=()=>images.portraits;
  function burnt(){
   if(charred||!doc||!art())return charred;
   charred=doc.createElement('canvas');charred.width=512;charred.height=240;const g=charred.getContext('2d');g.drawImage(art(),512,407,512,240,0,0,512,240);
   g.globalCompositeOperation='source-atop';g.fillStyle='rgba(22,14,22,.6)';g.fillRect(0,0,512,240);
   for(let i=0;i<46;i++){let x=hash(i)*512,y=40+hash(i+60)*150;g.strokeStyle=i%3?'rgba(255,132,52,.8)':'rgba(255,214,120,.9)';g.lineWidth=1+hash(i+9);g.beginPath();g.moveTo(x,y);for(let j=0;j<5;j++){x+=(hash(i*7+j)-.5)*22;y+=(hash(i*5+j)-.4)*16;g.lineTo(x,y);}g.stroke();}
   return charred;
  }
  function wreck(n,T){
   const unit=1/(root.ArcadeCenit?.UNIT||.205),parts=Stage.wreck(T,n.y),black=burnt(),sea=n.y*unit;
   ctx.save();ctx.beginPath();ctx.rect(-900,-900,1800,900+sea);ctx.clip();
   for(const q of parts){ctx.save();ctx.translate(q.x*unit+q.at[0]-244,-q.y*unit+q.at[1]-156);ctx.rotate(q.turn);ctx.translate(-q.at[0],-q.at[1]);
    ctx.save();ctx.beginPath();q.shape.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();ctx.clip();
    ctx.drawImage(art(),512,407,512,240,0,0,512,240);if(black){ctx.globalAlpha=ease(T/1.7);ctx.drawImage(black,0,0);}ctx.restore();
    // Fuego en los bordes rotos.
    if(q.free>0||T>1.1)for(let i=1;i<q.shape.length;i++){const [x,y]=q.shape[i];if(y<30||y>200||x<8||x>504)continue;blast(ctx,x,y,58+14*Math.sin(T*11+i),.36+.3*((T*1.7+i*.27)%1));}
    ctx.restore();}
   // Cadena de explosiones por todo el casco y la fractura del núcleo.
   for(let k=0;k<22;k++){const at=.08+k*.2,u=(T-at)/.8;if(u<0||u>=1)continue;const q=parts[k%5],x=q.x*unit+q.at[0]-244+(hash(k)-.5)*90,y=-q.y*unit+q.at[1]-156+(hash(k+40)-.5)*70;blast(ctx,x,y,90+hash(k+7)*110,u);}
   blast(ctx,0,0,430,(T-Stage.CUES.split+.05)/1.25);
   ctx.restore();
   // Columnas de agua donde entra cada trozo.
   parts.forEach((q,i)=>{const hit=entry(i,n.y),u=(T-hit)/1.9;if(u<0||u>=1||!images.splash)return;
    // La columna sube, se deshace y vuelve a caer al mar.
    const size=[190,300,430,290,200][i],x=Stage.wreck(hit,n.y)[i].x*unit+q.at[0]-244,fall=ease((u-.5)/.5),high=size*(1-.72*fall),wide=size*(1+.25*fall);ctx.globalAlpha=1-ease((u-.62)/.38);ctx.drawImage(images.splash,Math.min(4,Math.floor(u*8))*256,0,256,256,x-wide/2,sea-high*.93,wide,high);ctx.globalAlpha=1;});
   const glare=T-Stage.CUES.split;if(glare>0&&glare<.5){const g=ctx.createRadialGradient(0,0,10,0,0,420);g.addColorStop(0,'rgba(255,240,214,'+(.95*(1-glare/.5))+')');g.addColorStop(1,'rgba(214,140,255,0)');ctx.fillStyle=g;ctx.fillRect(-420,-420,840,840);}
  }
  // Edad a la que cada trozo toca el agua.
  const entries={};
  function entry(i,height){const key=i+':'+Math.round(height);if(entries[key])return entries[key];let T=Stage.CUES.split;while(T<14&&Stage.wreck(T,height)[i].y>-height+3)T+=.04;return entries[key]=T;}
  // ── El convoy a mar abierto, con bengalas por cada testigo ──
  function convoy(exit,t,flares){
   const cam=look(),img=images.boats;if(!img||!exit?.boats)return;
   for(const b of exit.boats){
    const y=.35*Math.sin(t*1.9+b.kind*2),d=view(cam,b.x,y,b.z)[2],at=project(cam,{x:b.x,y,z:b.z});if(!at||d<7||d>900)continue;
    const w=34*1.2*cam.lens/d,h=w*.7;
    push({depth:d,paint(){ctx.save();ctx.translate(...at);ctx.rotate(Math.sin(t*1.5+b.kind)*.014);crisp(w/300);ctx.drawImage(img,(Math.floor(t*9)+b.kind*3)%8*300,b.kind*210,300,210,-w/2,-h*.845,w,h);ctx.imageSmoothingEnabled=false;
     ctx.fillStyle='#e6fbf2';for(let i=0;i<14;i++){ctx.globalAlpha=.35+.5*hash(i+Math.floor(t*7));const x=(hash(i*3)-.5)*w*1.05;ctx.fillRect(Math.round(x),Math.round(h*(.02+hash(i+5)*.07)),Math.max(2,w*.05*hash(i+2)),Math.max(1,h*.012));}ctx.restore();}});
    if(flares)for(let k=0;k<3;k++){const u=((t*.36+k/3+b.kind*.21)%1),o={x:b.x+(k-1)*5+Math.sin(u*5+k)*2,y:6+44*ease(u*1.4),z:b.z},to=project(cam,o);if(!to)continue;const r=Math.max(2,1.1*cam.lens/view(cam,o.x,o.y,o.z)[2]),tone=['255,214,110','120,240,170','255,130,110'][(k+b.kind)%3];
     push({depth:d-1,paint(){const a=u>.72?1-(u-.72)/.28:1,g=ctx.createRadialGradient(...to,0,...to,r*7);g.addColorStop(0,'rgba('+tone+','+.7*a+')');g.addColorStop(1,'rgba('+tone+',0)');ctx.fillStyle=g;ctx.fillRect(to[0]-r*7,to[1]-r*7,r*14,r*14);
      ctx.globalAlpha=a;ctx.fillStyle='#fff8e2';const c=Math.max(1,Math.round(r*.32)),x=Math.round(to[0]),y=Math.round(to[1]),ray=Math.round(r*(1.5+.5*Math.sin(t*31+k*2)));ctx.fillRect(x-c,y-c,2*c,2*c);ctx.fillRect(x-(c>>1),y-ray,Math.max(1,c),ray*2);ctx.fillRect(x-ray,y-(c>>1),ray*2,Math.max(1,c));
      // Estela de humo encendido por donde ha subido.
      for(let q=1;q<9;q++){ctx.globalAlpha=a*(.6-q*.065);ctx.fillStyle='rgb('+tone+')';ctx.fillRect(Math.round(x+Math.sin(q*1.3+k)*r*.18*q*.5-c/2),Math.round(y+q*r*.95),Math.max(1,c-(q>>2)),Math.max(2,Math.round(r*.5)));}ctx.globalAlpha=1;}});}
   }
  }
  return{flyer,shadow,airfield,person,site,smoke,burst,wounds,fume,wreck,convoy,puff,blast};
 }
 const api={paths,pose,create,ELEVATIONS,VIEWS,PER_UNIT,span};
 if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ArcadeCenitArt=api;
})(typeof window!=='undefined'?window:globalThis);
