(function(root){
 'use strict';
 // Misión 10: el Ala Negra, bombardero subjefe de la caldera, con sus minas de globo, y las cápsulas
 // de suministro que Vega manda soltar. Reglas y dibujo; horizon-world.js lo llama y pasa `tools`.
 const tune=(id,fallback=1)=>root.ArcadeBalance?.get?.(id)??fallback,clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
 const AT=13,LIMIT=48,HP=58,ORDER=[['tail','mines','fan'],['fan','tail','mines']];
 const MOVES={tail:{wind:.85,act:1.1,shots:9},mines:{wind:.55,act:1.3,shots:4},fan:{wind:1,act:.8,shots:2}},SIZE={w:64,h:18};
 // Cápsulas de la formación, por recorrido y carril. Después llegan una a una.
 const DROPS=[[430,-32],[1130,36],[1990,-28],[2610,32],[3330,-22]].map(([z,x],i)=>({z,x,kind:i%2?'turbo':'hull'}));
 const armor=scale=>Math.round(HP*scale);
 const side=(b,x)=>({x:b.x+Math.cos(b.yaw)*x,z:b.z-Math.sin(b.yaw)*x});
 function spawn(s){
  const p=s.player,f={x:Math.sin(p.yaw),z:Math.cos(p.yaw)},hp=armor(s.bossScale??s.difficulty);s.ala='flying';
  s.enemies.push({id:'ala-negra',kind:'bomber',x:p.x-f.x*110+f.z*46,y:clamp(p.y+30,30,115),z:p.z-f.z*110-f.x*46,yaw:p.yaw,roll:0,age:0,phase:0,hp,maxHp:hp,flash:0,fire:0,ahead:-110,sway:46,move:null,at:0,shots:0,rest:1.2,cycle:0,step:0});
  s.events.push({type:'ala',act:'enter'});
 }
 const alive=s=>s.enemies.find(n=>n.kind==='bomber'&&n.hp>0);
 function bolt(s,from,aim,speed,fire){
  const dx=aim.x-from.x,dy=aim.y-from.y,dz=aim.z-from.z,d=Math.hypot(dx,dy,dz)||1;fire(s,from,{x:dx/d,y:dy/d,z:dz/d},speed,'bolt',true);s.shots[s.shots.length-1].source='Ala Negra';
 }
 // Vuela siempre por delante, meciéndose, para que se le pueda apuntar; nunca se pone encima.
 function update(s,n,dt,fire){
  const p=s.player,fury=n.hp<=n.maxHp/2,f={x:Math.sin(p.yaw),z:Math.cos(p.yaw)},before=n.sway;
  n.ahead+=(98-n.ahead)*Math.min(1,dt*(n.age<3?1.5:1.1));n.sway+=((n.ahead<20?46:30*Math.sin(n.age*(fury?.95:.68)*tune('bosses.speed')))-n.sway)*Math.min(1,dt*1.8);
  n.x=p.x+f.x*n.ahead+f.z*n.sway;n.z=p.z+f.z*n.ahead-f.x*n.sway;n.y+=(clamp(p.y+13+6*Math.sin(n.age*.9),26,124)-n.y)*Math.min(1,dt*1.6);n.yaw=p.yaw;
  n.roll+=(clamp(-(n.sway-before)/Math.max(dt,1e-4)*.02,-.45,.45)-n.roll)*Math.min(1,dt*4);
  if(fury&&!n.fury){n.fury=true;s.events.push({type:'ala',act:'fury'});}
  if(n.age>LIMIT&&!n.move){n.fled=true;s.ala='gone';s.events.push({type:'ala',act:'flee'});return;}
  if(n.age<3)return;
  if(!n.move){if((n.rest-=dt)<=0){n.move=ORDER[n.cycle%2][n.step++];if(n.step>2){n.step=0;n.cycle++;}n.at=0;n.shots=0;n.aim={x:p.x,y:p.y,z:p.z};s.events.push({type:'ala',act:n.move});}return;}
  const cfg=MOVES[n.move];n.at+=dt;const u=n.at-cfg.wind,ahead=k=>({x:p.x+f.x*s.speed*k,y:p.y,z:p.z+f.z*s.speed*k});
  while(u>=0&&n.shots<cfg.shots+(fury&&n.move!=='fan'?2:0)&&u>=n.shots*cfg.act/cfg.shots){
   const k=n.shots++;
   if(n.move==='tail'){const t=ahead(.55),off=(k%3-1)*3.4;bolt(s,{x:n.x,y:n.y-1,z:n.z},{x:t.x+f.z*off,y:t.y+(k%2?1.5:-1.5),z:t.z-f.x*off},88*tune('enemies.bullet'),fire);if(k%2===0)s.events.push({type:'ala',act:'gun'});}
   else if(n.move==='fan'){const t=ahead(.55);for(let j=-3;j<=3;j++){const off=(j+(k?.5:0))*15;bolt(s,{...side(n,k?19:-19),y:n.y},{x:t.x+f.z*off,y:t.y,z:t.z-f.x*off},84*tune('enemies.bullet'),fire);}s.events.push({type:'ala',act:'gun'});}
   else{const at=side(n,(k%4-1.5)*13);(s.balloons||=[]).push({id:'globo-'+n.cycle+'-'+n.step+'-'+k,x:at.x,y:clamp(p.y+(k%3-1)*7,16,118),z:at.z,age:0});s.events.push({type:'ala',act:'drop'});}
  }
  if(u>=cfg.act){n.move=null;n.rest=(fury?.7:1.25)*tune('bosses.reload');}
 }
 // Ala muy ancha y fina: la caja sigue su rumbo.
 function hit(b,n){const dx=b.x-n.x,dz=b.z-n.z,along=dx*Math.sin(n.yaw)+dz*Math.cos(n.yaw),across=dx*Math.cos(n.yaw)-dz*Math.sin(n.yaw);return Math.abs(along)<7&&Math.abs(across)<30&&Math.abs(b.y-n.y)<(Math.abs(across)<12?8:5.4)?b.damage:0;}
 function down(s,n){
  n.hp=0;s.ala='down';s.kills++;for(let i=0;i<5;i++)s.fx.push({...side(n,(i-2)*9),y:n.y+(i%2?2:-2),vx:Math.sin(n.yaw)*40,vy:-6*i,vz:Math.cos(n.yaw)*40,max:.8+i*.12,life:.8+i*.12,explosion:true,big:i===2});
  s.balloons=[];s.events.push({type:'blast'},{type:'ala',act:'down'});gift(s,'hull');
 }
 function gift(s,kind){const p=s.player,f={x:Math.sin(p.yaw),z:Math.cos(p.yaw)},off=((s.gifts=(s.gifts||0)+1)%2?-1:1)*22;s.gift={x:p.x+f.x*200+f.z*off,y:clamp(p.y+4,20,110),z:p.z+f.z*200-f.x*off,kind,age:0};s.events.push({type:'capsule',act:'drop'});}
 function take(s,kind){if(kind==='hull')s.hp=Math.min(100,s.hp+22);else{s.boost=1;s.usingBoost=false;s.missile=0;}s.events.push({type:'capsule',act:'take',kind,text:kind==='hull'?'Blindaje reparado · +22':'Turbo lleno y misil listo'});}
 function supplies(s,old,dt){
  const p=s.player;
  if(s.blend<.3)DROPS.forEach((d,i)=>{const id='capsula-'+i;if(s.awards.has(id)||Math.abs(p.z-d.z)>9||Math.abs(p.x-d.x)>10)return;s.awards.add(id);take(s,d.kind);});
  // En vuelo libre cae una cada tanto; frente al Cénit, el viento la trae.
  if(s.blend>=1){s.giftWait=(s.giftWait??7)-dt;if(!s.gift&&s.giftWait<=0){s.giftWait=s.carrier?24:17;gift(s,s.hp<70?'hull':'turbo');}}
  const g=s.gift;if(!g)return;g.age+=dt;g.y-=.6*dt;
  if(s.carrier){const f={x:Math.sin(p.yaw),z:Math.cos(p.yaw)};g.x-=f.x*46*dt;g.z-=f.z*46*dt;}
  if(Math.hypot(g.x-p.x,g.z-p.z)<11&&Math.abs(g.y-p.y)<13){take(s,g.kind);delete s.gift;}else if(g.age>9)delete s.gift;
 }
 function balloons(s,dt,tools){
  const p=s.player;if(!s.balloons?.length)return;
  for(const m of s.balloons){m.age+=dt;m.y+=Math.sin(m.age*2)*dt;
   const near=o=>Math.hypot(o.x-m.x,o.y-m.y,o.z-m.z);const b=s.shots.find(q=>!q.enemy&&q.life>0&&near(q)<7);
   if(b||near(p)<7.5){m.gone=true;s.fx.push({x:m.x,y:m.y,z:m.z,vx:0,vy:0,vz:0,max:.8,life:.8,explosion:true});s.events.push({type:'blast'});if(b){b.life=0;s.score+=60;s.events.push({type:'points',points:60,id:m.id});}else tools.hurt(s,14,'Mina aérea',(m.x-p.x)*Math.cos(p.yaw)-(m.z-p.z)*Math.sin(p.yaw));}}
  s.balloons=s.balloons.filter(m=>!m.gone&&m.age<9);
 }
 function step(s,old,dt,tools){
  if(s.blend>=1&&!s.carrier&&!s.ala&&s.flightTime>=AT)spawn(s);
  supplies(s,old,dt);balloons(s,dt,tools);
 }
 // ── Dibujo ── `v`: ctx, images, project, view, push, lens y el tiempo de la partida.
 function draw(v){
  const {s,ctx,images,project,view,push,t}=v,glow=(x,y,r,rgb,a)=>{if(r<2||a<=.01)return;ctx.save();ctx.globalCompositeOperation='screen';const g=ctx.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,'rgba('+rgb+','+Math.min(1,a)+')');g.addColorStop(1,'rgba('+rgb+',0)');ctx.fillStyle=g;ctx.fillRect(x-r,y-r,r*2,r*2);ctx.restore();};
  const place=(o,paint)=>{const depth=view(o.x,o.y,o.z)[2],at=project(o);if(at&&depth>6&&depth<560)push({depth,paint(){ctx.save();paint(at,v.lens()/depth,depth);ctx.restore();}});};
  // Botiquín y bidón, los mismos que en el resto del juego. Desde arriba se ven solos; de frente cuelgan de un paracaídas.
  const capsule=(o,kind,top)=>place(o,(at,u)=>{
   const icon=root.ArcadePickupRenderer?.icon?.(kind==='turbo'?'fuel':'health',ctx.canvas.ownerDocument),k=u*(top?.30:.16),sway=Math.sin(t*1.8+o.x)*(top?2:4)*k,x=at[0]+sway,y=at[1]+(top?Math.sin(t*2.6+o.z)*2*k:0),rgb=kind==='turbo'?'120,226,240':'255,110,110';
   if(!top)ctx.drawImage(images.capsule,(kind==='turbo'?1:0)*72,0,72,48,x-36*k,at[1]-62*k,72*k,48*k);
   if(!top){ctx.strokeStyle='#2a2430';ctx.lineWidth=Math.max(1,1.4*k);for(const d of[-18,-6,6,18]){ctx.beginPath();ctx.moveTo(x+d*k,at[1]-16*k);ctx.lineTo(x+d*.45*k,at[1]+2*k);ctx.stroke();}}
   glow(x,y+(top?0:14*k),(top?30:34)*k,rgb,.5+.22*Math.sin(t*5));
   if(icon){const size=(top?48:58)*k;ctx.imageSmoothingEnabled=false;ctx.drawImage(icon,x-size/2,y+(top?-size*.6:-size*.18),size,size);}
  });
  if(images.capsule){if(s.blend<.5)DROPS.forEach((d,i)=>{if(!s.awards.has('capsula-'+i)&&Math.abs(d.z-s.route)<150)capsule({x:d.x,y:34,z:d.z},d.kind,true);});if(s.gift)capsule(s.gift,s.gift.kind,false);}
  if(images.balloon)for(const m of s.balloons||[])place(m,(at,u)=>{const k=u*.13,f=Math.floor(t*4+m.x)%4;ctx.drawImage(images.balloon,((f%4)+4)%4*64,0,64,96,at[0]-32*k,at[1]-66*k,64*k,96*k);glow(at[0],at[1]+8*k,24*k,'255,96,70',.4+.4*Math.sin(t*9+m.z));});
  for(const n of s.enemies)if(n.kind==='bomber'&&images.bomber)place(n,(at,u)=>{
   const k=u*SIZE.w/312,hurt=n.hp<=n.maxHp/2,cell=(hurt?2:0)+Math.floor(t*9)%2;ctx.translate(...at);ctx.rotate(n.roll);ctx.drawImage(images.bomber,cell*340,0,340,150,-170*k,-84*k,340*k,150*k);
   if(n.flash>0){ctx.globalCompositeOperation='lighter';ctx.globalAlpha=.55;ctx.drawImage(images.bomber,cell*340,0,340,150,-170*k,-84*k,340*k,150*k);ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';}
   for(const x of[-62,-26,26,62])if(!(hurt&&x===62))glow(x*k,3*k,(20+4*Math.sin(t*31+x))*k,'196,130,255',.7);
   if(hurt)for(let i=0;i<8;i++){const q=(t*1.1+i/8)%1,r=(5+q*17)*k;ctx.globalAlpha=.55*(1-q);ctx.fillStyle=q<.2?'#ffa24e':'#453c50';ctx.fillRect((62+q*40)*k-r,(-q*46)*k-r,r*2,r*2);}ctx.globalAlpha=1;
   const cfg=n.move&&MOVES[n.move];if(cfg&&n.at<cfg.wind){const w=n.at/cfg.wind;for(const x of n.move==='fan'?[-94,94]:[0])glow(x*k,(n.move==='mines'?18:0)*k,(10+30*w)*k,n.move==='mines'?'255,206,96':'255,110,80',.5+.5*w);}});
 }
 const api={AT,LIMIT,HP,ORDER,MOVES,SIZE,DROPS,armor,spawn,alive,update,hit,down,step,draw};
 if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ArcadeCenitAla=api;
})(typeof window!=='undefined'?window:globalThis);
