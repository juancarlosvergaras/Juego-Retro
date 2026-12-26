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
  for(const [z,side,kind]of T.BARGES)if(z>s.route-8&&z<s.route+430)sign({x:M.center(z)+side*(M.breadth(z)+1.5),z},.2+.18*Math.sin(t*1.1+z),.125,images.barge,kind*320,320,170,160,146,430,(at,k)=>{ctx.fillStyle='rgba(8,38,46,.4)';ctx.fillRect(at[0]-138*k,at[1],276*k,Math.max(1,9*k));ctx.fillStyle='#bfe8dc';for(let j=0;j<12;j++)ctx.fillRect(at[0]+(-134+j*23+Math.sin(t*2+j)*4)*k,at[1]+(1+j%2*3)*k,12*k,Math.max(1,2*k));});
  T.TOWERS.forEach((_,i)=>{const o=T.tower(i,M),n=s.vigias?.['vigia-'+i],dead=n?.hp<=0;if(o.z<s.route-8||o.z>s.route+440)return;
   sign(o,1.6+5*M.canal(o.z),.088,images.lookout,(dead?2:n?.muzzle>0?1:0)*130,130,210,65,200,440,(at,k,depth)=>{
    const gx=at[0],gy=at[1]-126*k;if(dead){for(let j=0;j<6;j++){const u=(t*.7+j/6)%1,r=(6+u*16)*k;ctx.globalAlpha=.55*(1-u);ctx.fillStyle=u<.2?'#ff9a4a':'#4a4350';ctx.fillRect(at[0]+(Math.sin(j*4)*10+u*14)*k-r,at[1]-(80+u*80)*k-r,r*2,r*2);}return;}
    glow(ctx,at[0]+18*k,at[1]-181*k,30*k,'255,86,66',.5+.4*Math.sin(t*4+i));if(n?.flash>0){ctx.globalCompositeOperation='screen';ctx.globalAlpha=.5;ctx.drawImage(images.lookout,0,0,130,210,Math.round(at[0]-65*k),Math.round(at[1]-200*k),Math.round(130*k),Math.round(210*k));ctx.globalCompositeOperation='source-over';ctx.globalAlpha=1;}
    if(n?.at>=0){const u=clamp(n.at/T.TOWER.wind);glow(ctx,gx,gy,(20+50*u)*k,'255,200,110',.4+.5*u);ctx.globalAlpha=.3+.5*u;ctx.strokeStyle='#ff6a4a';ctx.lineWidth=1;const p=project({x:s.player.x,y:1,z:s.player.z});if(p){ctx.setLineDash([5,5]);ctx.beginPath();ctx.moveTo(gx,gy);ctx.lineTo(...p);ctx.stroke();ctx.setLineDash([]);}}
    if(n&&n.hp<n.max){const w=Math.max(18,64*k);ctx.globalAlpha=1;ctx.fillStyle='#101822';ctx.fillRect(at[0]-w/2-1,at[1]-206*k,w+2,4);ctx.fillStyle='#fc7654';ctx.fillRect(at[0]-w/2,at[1]-206*k+1,w*n.hp/n.max,2);}});});
  const float=(id,o,cell,rgb)=>{if(s.awards.has(id)||o.z<s.route-6||o.z>s.route+400)return;const q=T.place(o,M);sign(q,M.swell(q.x,q.z,t)*.6,.092,images.floaters,cell*104,104,96,52,78,400,(at,k)=>{ctx.fillStyle='#c4eee2';ctx.globalAlpha=.8;for(let j=0;j<7;j++)ctx.fillRect(at[0]+(-42+j*13+Math.sin(t*3+j)*3)*k,at[1]+(1+j%2*2)*k,9*k,Math.max(1,2*k));glow(ctx,at[0],at[1]-(cell<2?44:52)*k,(cell<2?26:44)*k,rgb,.45+.35*Math.sin(t*5+o.z));});};
  T.FUEL.forEach((o,i)=>float('fuel-'+i,o,Math.floor(t*3)%2,'255,96,66'));T.CRATES.forEach((o,i)=>float('caja-'+i,o,o.kind==='hull'?2:3,'120,250,180'));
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
  W.LOCKERS.forEach(([d,x],i)=>{cell(w.opened.includes(i)?4:3,x,W.FLOORS[d]);if(!w.opened.includes(i))glow(c,x,W.FLOORS[d]-37,22,'120,250,180',.4+.25*Math.sin(t*4+i));});
  W.BARRELS.forEach(([d,x],i)=>{if(!w.gone.includes('barrel-'+i))cell(0,x,W.FLOORS[d]);});
  W.LEAKS.forEach(([d,x],i)=>{const y=W.FLOORS[d],q=W.leak(r,i),jx=x+W.JET.side;cell(q.shut?2:1,x,y);c.fillStyle='#4a3b34';c.fillRect(x-2,y-5,W.JET.side,4);c.fillStyle='#a08468';c.fillRect(x-2,y-5,W.JET.side,1);c.fillStyle='#2a2224';c.fillRect(jx-7,y-7,14,7);
   if(q.shut)return;glow(c,x-5,y-42,18,'255,84,60',.5+.3*Math.sin(t*6));
   if(q.warn>0){c.save();c.globalAlpha=.3+.4*Math.sin(t*18)**2;c.fillStyle='#ff8a4c';c.fillRect(jx-W.JET.half,y-3,W.JET.half*2,3);c.restore();const up=.06+.2*q.warn;c.drawImage(im.steam,Math.floor(t*14)%8*48,132*(1-up),48,132*up,jx-7,y-W.JET.tall*up,14,W.JET.tall*up);}
   if(q.blow){const rise=clamp(q.age/.14)*clamp((W.JET.blow-q.age)/.18),tall=W.JET.tall*rise;c.drawImage(im.steam,Math.floor(t*18)%8*48,132*(1-rise),48,132*rise,jx-19,y-tall,38,tall);}});
  for(const n of r.drones||[])drone(c,n,t,im);
 }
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
  for(const h of r.hazards)list.push({x:h.x,y:h.y-20,r:70,a:.7});list.push({x:640,y:260,r:90,a:.6});
  c.save();c.setTransform(k,0,0,k,0,0);Fx.lightmap(c,{x:cam.x,y:cam.y},W,H,Fx.collect({player:r.p,encounter:{...r.gear.e,enemies:r.guards},powers:r.gear.powers,time:t,arrival:null,lamps:list,checkpoint:null}),r.boss.active?.18:.24);c.restore();
 }
 const api={traffic,backdrop,works,guide,light,LAMPS};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ArcadeDeltaFx=api;
})(typeof window!=='undefined'?window:globalThis);
