(function(root){
 'use strict';
 // Dibujo de lo nuevo en la misión 09: puentes, torres, balsas y gabarras del río; barriles, fugas,
 // armarios, drones y luz de la torre petrolera.
 const TAU=Math.PI*2,clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
 function glow(c,x,y,r,rgb,a){if(a<=.006||r<2)return;c.save();c.globalCompositeOperation='screen';const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,'rgba('+rgb+','+Math.min(1,a).toFixed(3)+')');g.addColorStop(.4,'rgba('+rgb+','+Math.min(1,a*.36).toFixed(3)+')');g.addColorStop(1,'rgba('+rgb+',0)');c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);c.restore();}
 // ── Río ── `v` trae la cámara, la cola por profundidad y las hojas de horizon-renderer.js.
 function traffic(v){
  const {s,ctx,images,view,project,push,M,t}=v,T=root.ArcadeDeltaTraffic;if(!T||!images.floaters)return;
  // Una lámina de cara a la cámara: `unit` son unidades del río por píxel y (ax, ay), su punto de apoyo.
  function sign(o,y,unit,sheet,sx,w,h,ax,ay,far,after){
   const p={x:o.x,y,z:o.z},depth=view(p.x,p.y,p.z)[2];if(depth<3||depth>far)return;const at=project(p);if(!at)return;const k=unit*v.lens()/depth;
   push({depth,paint(){ctx.save();ctx.globalAlpha=clamp((far-depth)/(far*.16));const x=Math.round(at[0]-ax*k),top=Math.round(at[1]-ay*k);ctx.drawImage(sheet,sx,0,w,h,x,top,Math.round(w*k),Math.round(h*k));after?.(at,k,depth);ctx.restore();}});
  }
  for(const z of T.BRIDGES){if(z<s.route-6||z>s.route+760)continue;const unit=(M.breadth(z)-4)/262;sign({x:M.center(z),z},0,unit,images.bridge,0,760,330,380,300,760,(at,k)=>{const beat=.5+.4*Math.sin(t*3);for(const d of[-1,1]){glow(ctx,at[0]+d*262*k,at[1]-292*k,30*k,'255,90,70',beat);glow(ctx,at[0]+d*34*k,at[1]-191*k,26*k,'120,240,170',.6);}
   ctx.fillStyle='#c9efe2';for(const d of[-1,1])for(let j=0;j<9;j++){ctx.globalAlpha=.6*Math.abs(Math.sin(t*3+j));ctx.fillRect(at[0]+(d*262-52+j*12)*k,at[1]+(26+Math.sin(t*2+j)*3)*k,9*k,Math.max(1,3*k));}});}
  // Gabarras a lo largo del muro, vistas por la popa: la proa se aleja hacia el centro del canal.
  T.BARGES.forEach((_,i)=>{const o=T.barge(i,M);if(o.z<s.route-9||o.z>s.route+430)return;const y=.15+.16*Math.sin(t*1.1+o.z),depth=view(o.x,y,o.z)[2];if(depth<4)return;const at=project({x:o.x,y,z:o.z});if(!at)return;const k=.094*v.lens()/depth;
   push({depth:depth+1,paint(){ctx.save();ctx.globalAlpha=clamp((430-depth)/70);const x=Math.round(at[0]),y=Math.round(at[1]);stand(ctx,x,y,134*k,1,t+i);
    // Cabo tenso hasta el muro.
    ctx.strokeStyle='#d8c294';ctx.lineWidth=Math.max(1,1.6*k);ctx.beginPath();ctx.moveTo(x+o.side*46*k,y-38*k);ctx.quadraticCurveTo(x+o.side*74*k,y-34*k,x+o.side*104*k,y-52*k);ctx.stroke();
    ctx.translate(x,y);ctx.rotate(.012*Math.sin(t*1.3+i));if(o.side>0)ctx.scale(-1,1);ctx.drawImage(images.barge,o.kind%3*200,0,200,190,Math.round(-100*k),Math.round(-164*k),Math.round(200*k),Math.round(190*k));ctx.restore();
    ctx.fillStyle='#d6f6ec';for(let j=0;j<11;j++){ctx.globalAlpha=.75*Math.abs(Math.sin(t*2.6+j*1.7));ctx.fillRect(x+(-56+j*11+Math.sin(t*2+j)*3)*k,y+(1+j%3*2)*k,9*k,Math.max(1,2*k));}ctx.globalAlpha=1;}});});
  T.TOWERS.forEach((_,i)=>{const o=T.tower(i,M),n=s.vigias?.['vigia-'+i],dead=n?.hp<=0;if(o.z<s.route-8||o.z>s.route+440)return;
   sign(o,1.6+5*M.canal(o.z),.088,images.lookout,(dead?2:n?.muzzle>0?1:0)*130,130,210,65,200,440,(at,k,depth)=>{
    const gx=at[0],gy=at[1]-126*k;if(dead){for(let j=0;j<6;j++){const u=(t*.7+j/6)%1,r=(6+u*16)*k;ctx.globalAlpha=.55*(1-u);ctx.fillStyle=u<.2?'#ff9a4a':'#4a4350';ctx.fillRect(at[0]+(Math.sin(j*4)*10+u*14)*k-r,at[1]-(80+u*80)*k-r,r*2,r*2);}return;}
    glow(ctx,at[0]+18*k,at[1]-181*k,30*k,'255,86,66',.5+.4*Math.sin(t*4+i));if(n?.flash>0){ctx.globalCompositeOperation='screen';ctx.globalAlpha=.5;ctx.drawImage(images.lookout,0,0,130,210,Math.round(at[0]-65*k),Math.round(at[1]-200*k),Math.round(130*k),Math.round(210*k));ctx.globalCompositeOperation='source-over';ctx.globalAlpha=1;}
    if(n?.at>=0){const u=clamp(n.at/T.TOWER.wind);glow(ctx,gx,gy,(20+50*u)*k,'255,200,110',.4+.5*u);ctx.globalAlpha=.3+.5*u;ctx.strokeStyle='#ff6a4a';ctx.lineWidth=1;const p=project({x:s.player.x,y:1,z:s.player.z});if(p){ctx.setLineDash([5,5]);ctx.beginPath();ctx.moveTo(gx,gy);ctx.lineTo(...p);ctx.stroke();ctx.setLineDash([]);}}
    if(n&&n.hp<n.max){const w=Math.max(18,64*k);ctx.globalAlpha=1;ctx.fillStyle='#101822';ctx.fillRect(at[0]-w/2-1,at[1]-206*k,w+2,4);ctx.fillStyle='#fc7654';ctx.fillRect(at[0]-w/2,at[1]-206*k+1,w*n.hp/n.max,2);}});});
  const float=(id,o,cell,rgb)=>{if(s.awards.has(id)||o.z<s.route-6||o.z>s.route+400)return;const q=T.place(o,M);sign(q,M.swell(q.x,q.z,t)*.6,.092,images.floaters,cell*104,104,96,52,78,400,(at,k)=>{ctx.fillStyle='#c4eee2';ctx.globalAlpha=.8;for(let j=0;j<7;j++)ctx.fillRect(at[0]+(-42+j*13+Math.sin(t*3+j)*3)*k,at[1]+(1+j%2*2)*k,9*k,Math.max(1,2*k));glow(ctx,at[0],at[1]-(cell<2?44:52)*k,(cell<2?26:44)*k,rgb,.45+.35*Math.sin(t*5+o.z));});};
  T.FUEL.forEach((o,i)=>float('fuel-'+i,o,Math.floor(t*3)%2,'255,96,66'));// Los suministros son los mismos que se recogen a pie en todo el juego, sobre un aro salvavidas.
  T.CRATES.forEach((o,i)=>{if(s.awards.has('caja-'+i)||o.z<s.route-6||o.z>s.route+400||!images.raft)return;const q=T.place(o,M),y=M.swell(q.x,q.z,t)*.6,depth=view(q.x,y,q.z)[2],at=project({x:q.x,y,z:q.z});if(!at||depth<3)return;const k=.098*v.lens()/depth;
   push({depth,paint(){const x=Math.round(at[0]),b=Math.round(at[1]),hop=(3+3*Math.sin(t*3+i))*k,icon=supply(o.kind,ctx.canvas.ownerDocument);ctx.save();ctx.globalAlpha=clamp((400-depth)/60);stand(ctx,x,b,86*k,.7,t+i);ctx.drawImage(images.raft,Math.floor(t*4+i)%2*104,0,104,64,x-52*k,b-40*k,104*k,64*k);
    glow(ctx,x,b-38*k,46*k,o.kind==='hull'?'255,96,96':'110,226,240',.42+.2*Math.sin(t*4+i));if(icon)ctx.drawImage(icon,x-48*k,b-(80*k+hop),96*k,96*k);ctx.restore();}});});
 }
 // Los dibujos comunes del botiquín y del bidón (pickup-renderer.js), pintados una vez y ampliados sin suavizar.
 const icons={};
 function supply(kind,doc){
  if(icons[kind]||!root.ArcadePickupRenderer||!doc)return icons[kind];const o=doc.createElement('canvas');o.width=o.height=48;const g=o.getContext('2d');root.ArcadePickupRenderer.draw(g,{id:1,type:kind==='hull'?'health':'fuel',x:24,y:40,taken:false},0,{x:-999,y:-999});return icons[kind]=o;
 }
 // Sombra de contacto y resplandor de agua: separa del río a todo lo que flota.
 function stand(c,x,y,size,lit,t){
  if(size<5)return;c.save();c.globalAlpha=.5;c.fillStyle='#04202c';c.beginPath();c.ellipse(x,y+size*.035,size*.52,size*.10,0,0,TAU);c.fill();c.restore();
  if(lit>0)glow(c,x,y-size*.12,size*.72,'255,214,160',.17*lit+.03*Math.sin(t*3));
 }
 // El cielo y los acantilados bajan un punto; el agua conserva toda su luz.
 function dusk(c,w,horizon){if(horizon<=0)return;c.save();const g=c.createLinearGradient(0,0,0,horizon+8);g.addColorStop(0,'rgba(24,12,44,.46)');g.addColorStop(.7,'rgba(26,14,46,.34)');g.addColorStop(1,'rgba(30,18,48,.22)');c.fillStyle=g;c.fillRect(0,0,w,horizon+8);c.restore();}
 // Casco tocado: abolladuras, hollín y brasas que se suman en tres grados sobre la misma lámina.
 const worn=[];let wornFrom=null;
 function wounded(hull,doc,grade){
  if(!grade||!doc)return null;if(wornFrom!==hull){worn.length=0;wornFrom=hull;}if(worn[grade])return worn[grade];
  const w=hull.width,h=hull.height,o=doc.createElement('canvas');o.width=w;o.height=h;const g=o.getContext('2d'),r=n=>{const q=Math.sin(n*127.1+31.7)*43758.5453;return q-Math.floor(q);};g.drawImage(hull,0,0);g.globalCompositeOperation='source-atop';
  for(let i=0;i<grade*7;i++){const x=w*(.12+.76*r(i)),y=h*(.24+.56*r(i+40)),q=w*(.018+.026*r(i+80));g.fillStyle='rgba(16,12,20,.62)';for(let j=0;j<7;j++)g.fillRect(x+(r(i*9+j)-.5)*q*3,y+(r(i*9+j+5)-.5)*q*2,q*(.7+r(j+i)),q*.6);g.fillStyle='#0c0a12';g.fillRect(x-q*.4,y-q*.3,q*.9,q*.6);if(grade>1&&i%3===0){g.fillStyle='#ff8a3c';g.fillRect(x-q*.2,y-q*.15,q*.45,q*.3);}g.fillStyle='rgba(255,244,214,.5)';g.fillRect(x+q*.5,y+q*.3,q*.5,q*.18);}
  g.globalAlpha=.10*grade;g.fillStyle='#120a18';g.fillRect(0,0,w,h);return worn[grade]=o;
 }
 // Golpe: anillo de espuma que se abre del lado del choque. Suministro: aro de luz que sube por el casco.
 function halo(c,s,x,y,size){
  glow(c,x,y-size*.06,size*.78,'190,250,240',.15);
  if(s.jolt&&s.jolt.t<.7){const j=s.jolt,u=j.t/.7;c.save();c.globalAlpha=(1-u)*.9;c.strokeStyle='#eafff8';c.lineWidth=Math.max(1,size*.03*(1-u)+1);c.beginPath();c.ellipse(x+j.side*size*.2,y,size*(.3+.7*u),size*(.08+.14*u),0,0,TAU);c.stroke();c.restore();glow(c,x+j.side*size*.36,y-size*.18,size*.5*(1-u*.5),'255,170,96',.8*(1-u));}
  if(s.glow&&s.glow.t<1){const u=s.glow.t,rgb=s.glow.kind==='hull'?'255,120,120':'120,232,246';glow(c,x,y-size*.2,size*(.6+.5*u),rgb,.75*(1-u));c.save();c.globalCompositeOperation='screen';c.globalAlpha=1-u;c.strokeStyle='rgb('+rgb+')';c.lineWidth=2;for(let i=0;i<3;i++){const q=(u*1.6+i*.2)%1;c.beginPath();c.ellipse(x,y-size*.45*q,size*.52*(1-q*.35),size*.12,0,0,TAU);c.stroke();}c.restore();}
 }
 // Con menos de la mitad del casco sale humo de los motores; por debajo de un cuarto, también llamas.
 function wounds(v){
  const {s,ctx:c}=v,p=s.player,bad=clamp((62-s.hp)/50);if(bad<=0)return;
  for(let i=0;i<5+Math.round(bad*7);i++){const u=(s.t*.9+i*.618)%1,side=i%2?1:-1,at=v.project({x:p.x+side*1.3+Math.sin(i*3)*.4+u*1.2,y:p.y+1.4+u*4.4,z:p.z-1.6-u*4.5});if(!at)continue;
   v.push({depth:v.depth-.3-u*.2,paint(){const r=Math.max(2,Math.round(v.unit*(.26+.62*u)));c.globalAlpha=(1-u)*(.35+.4*bad);c.fillStyle=s.hp<25&&u<.24?(i%3?'#ff8a34':'#ffd45c'):u<.45?'#3c3743':'#6b6670';c.fillRect(Math.round(at[0]-r),Math.round(at[1]-r*.7),r*2,Math.round(r*1.4));c.fillRect(Math.round(at[0]-r*.6),Math.round(at[1]-r),Math.round(r*1.2),r*2);c.globalAlpha=1;}});}
 }
 // ── Torre petrolera ──
 let toned=null,tonedFrom=null;
 // La misma pintura con menos color y más sombra, para que la gente destaque en las cubiertas.
 function backdrop(image,doc){
  if(tonedFrom===image)return toned;const o=doc.createElement('canvas');o.width=image.width;o.height=image.height;const g=o.getContext('2d');g.drawImage(image,0,0);g.globalCompositeOperation='saturation';g.fillStyle='rgba(128,128,128,.16)';g.fillRect(0,0,o.width,o.height);
  g.globalCompositeOperation='source-atop';const f=g.createLinearGradient(0,0,0,o.height);f.addColorStop(0,'rgba(26,14,40,.2)');f.addColorStop(.4,'rgba(26,14,40,.26)');f.addColorStop(.8,'rgba(20,12,34,.27)');f.addColorStop(1,'rgba(20,12,34,.24)');g.fillStyle=f;g.fillRect(0,0,o.width,o.height);tonedFrom=image;return toned=o;
 }
 const LAMPS=[[310,300],[215,367],[412,373],[598,302],[663,358],[277,436],[305,436],[613,434],[615,240],[718,273],[518,90],[415,90],[497,205],[380,200],[535,203]].map(([x,y])=>[x*2.07-563,y*2.07-57]);
 function works(c,s,im){
  const r=s.rig,W=root.ArcadeRigWorks,w=r.works,t=s.t;if(!W||!w||!im.rigProps)return;const cell=(i,x,y)=>c.drawImage(im.rigProps,i*64,0,64,72,Math.round(x-25),Math.round(y-52),50,57);
  for(const o of [...W.items(r),...w.drops])if(!o.taken){glow(c,o.x,o.y-14,26,o.type==='health'?'255,110,110':'255,214,120',.34+.14*Math.sin(t*4+o.id));if(o.vy&&o.y<W.FLOORS[4]){c.fillStyle='#2a2f38';c.fillRect(Math.round(o.x)-1,o.y-330,2,302);c.fillStyle='#98a2ab';c.fillRect(Math.round(o.x),o.y-330,1,302);}root.ArcadePickupRenderer?.draw(c,o,t,r.p);}
  W.BARRELS.forEach(([d,x],i)=>{if(!w.gone.includes('barrel-'+i)){shade(c,x,W.FLOORS[d],15);cell(0,x,W.FLOORS[d]);}});
  W.LEAKS.forEach(([d,x],i)=>{const y=W.FLOORS[d],q=W.leak(r,i),jx=x+W.JET.side;cell(q.shut?2:1,x,y);c.fillStyle='#4a3b34';c.fillRect(x-2,y-5,W.JET.side,4);c.fillStyle='#a08468';c.fillRect(x-2,y-5,W.JET.side,1);c.fillStyle='#2a2224';c.fillRect(jx-7,y-7,14,7);
   if(q.shut)return;glow(c,x-5,y-42,18,'255,84,60',.5+.3*Math.sin(t*6));
   if(q.warn>0){c.save();c.globalAlpha=.3+.4*Math.sin(t*18)**2;c.fillStyle='#ff8a4c';c.fillRect(jx-W.JET.half,y-3,W.JET.half*2,3);c.restore();const up=.06+.2*q.warn;c.drawImage(im.steam,Math.floor(t*14)%8*48,132*(1-up),48,132*up,jx-7,y-W.JET.tall*up,14,W.JET.tall*up);}
   if(q.blow){const rise=clamp(q.age/.14)*clamp((W.JET.blow-q.age)/.18),tall=W.JET.tall*rise;c.drawImage(im.steam,Math.floor(t*18)%8*48,132*(1-rise),48,132*rise,jx-19,y-tall,38,tall);}});
  for(const n of r.drones||[])drone(c,n,t,im);
 }
 // Sombra de contacto sobre la cubierta: se encoge y se aclara al despegarse.
 function shade(c,x,floor,half,high=0){const k=clamp(1-high/150,.25,1);c.save();c.globalAlpha=.55*k;c.fillStyle='#05040a';c.beginPath();c.ellipse(Math.round(x),floor+1.5,half*k,2.6,0,0,TAU);c.fill();c.restore();}
 function drone(c,n,t,im){
  if(!im.drone||n.crashed)return;const m=root.ArcadeNewYorkWar.muzzle(n),F=root.ArcadeNewYorkWar.FLY;
  if(n.hp>0&&n.state==='lock'&&n.aim){const dx=n.aim.x-m.x,dy=n.aim.y-m.y,firm=n.stateAge>F.lock-F.hold;c.save();c.translate(m.x,m.y);c.rotate(Math.atan2(dy,dx));c.globalAlpha=firm?.85:.4;c.fillStyle='#ff4a3c';c.fillRect(0,0,Math.hypot(dx,dy)+30,firm?2:1);c.restore();}
  c.save();c.translate(Math.round(n.x),Math.round(n.y-10));c.rotate(n.tilt);c.scale(n.facing,1);if(n.hit>0)c.filter='brightness(1.6)';c.drawImage(im.drone,Math.floor(t*26+n.seed)%8*92,0,92,56,-46,-32,92,56);c.restore();
  if(n.hp>0){glow(c,n.x+n.facing*18,n.y-10,n.state==='lock'?26:14,'255,70,50',n.state==='lock'?.8:.45);root.ArcadeMissionKit?.enemyBar(c,n,46);}
 }
 // Tres galones que suben por la escalera que toca y, al pie, la tecla que la usa.
 function guide(c,s){
  const r=s.rig,rig=root.ArcadeOilRig,p=r.p,deck=rig.platforms.findIndex(f=>Math.abs(f.y-p.y)<8),l=rig.ladders[Math.max(0,p.ground?.id??deck)];if(r.boss.active||!l||(p.ground?.id??deck)>3)return;
  for(let i=0;i<3;i++){const u=(s.t*1.1+i/3)%1,y=Math.round(l.bottom-14-u*(l.bottom-l.top-24));c.globalAlpha=Math.sin(u*Math.PI);c.fillStyle='#1a1020';c.beginPath();c.moveTo(l.x-11,y+7);c.lineTo(l.x,y-5);c.lineTo(l.x+11,y+7);c.lineTo(l.x+11,y+12);c.lineTo(l.x,y);c.lineTo(l.x-11,y+12);c.fill();c.fillStyle='#ffd35c';c.beginPath();c.moveTo(l.x-9,y+7);c.lineTo(l.x,y-3);c.lineTo(l.x+9,y+7);c.lineTo(l.x+9,y+10);c.lineTo(l.x,y);c.lineTo(l.x-9,y+10);c.fill();}c.globalAlpha=1;
  if(p.grounded&&!p.ladder&&Math.abs(p.x-l.x)<26)root.ArcadeKeyPrompt?.draw(c,p,s.t,'SUBIR');
 }
 // Mapa de luz de la cubierta: lámparas pintadas, cazador, disparos, vapor y alarma del jefe.
 function light(c,s,k,W,H){
  const Fx=root.ArcadeMissionOneFx;if(!Fx||!s.rig.gear)return;const r=s.rig,rig=root.ArcadeOilRig,cam=rig.camera(r),t=s.t,list=LAMPS.map(([x,y],i)=>({x,y,r:112,a:.75+.05*Math.sin(t*5+i),glow:'255,190,104',ga:.14}));
  const works=root.ArcadeRigWorks;for(const [i,[d,x]]of works.LEAKS.entries()){const q=works.leak(r,i);if(q.blow)list.push({x:x+works.JET.side,y:works.FLOORS[d]-40,r:80,a:.7,glow:'214,240,246',ga:.1});}
  for(const n of [...r.guards,...r.drones||[]])if(n.hp>0)list.push({x:n.x,y:n.y-24,r:60,a:.62});
  if(r.boss.active&&r.boss.hp>0)list.push({x:r.boss.x,y:r.boss.y-40,r:130,a:.8,glow:r.boss.rage?'255,96,60':null,ga:.12});
  for(const h of r.hazards)if(!(h.delay>0))list.push({x:h.x,y:h.y-20,r:70,a:.7});
  for(const o of [...works.items(r),...r.works.drops])if(!o.taken)list.push({x:o.x,y:o.y-14,r:52,a:.7});const b=r.boss,Chief=root.ArcadeContramaestre;if(b.active&&b.hp>0&&Chief?.tell(b)!==null)for(const x of b.move==='spill'?b.marks:b.move==='steam'?b.vents:b.move==='stomp'||b.move==='crane'?[b.targetX]:[])list.push({x,y:286,r:62,a:.9,glow:'255,120,70',ga:.16});list.push({x:640,y:260,r:90,a:.6});
  c.save();c.setTransform(k,0,0,k,0,0);Fx.lightmap(c,{x:cam.x,y:cam.y},W,H,Fx.collect({player:r.p,encounter:{...r.gear.e,enemies:r.guards},powers:r.gear.powers,time:t,arrival:null,lamps:list,checkpoint:null}),r.boss.active?.08:.15);c.restore();
 }
 const api={shade,supply,stand,dusk,wounded,halo,wounds,traffic,backdrop,works,guide,light,LAMPS};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ArcadeDeltaFx=api;
})(typeof window!=='undefined'?window:globalThis);
