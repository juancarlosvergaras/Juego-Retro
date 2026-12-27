(function(root){
 'use strict';const Dano=typeof module!=='undefined'&&module.exports?require('./dano.js'):root.ArcadeDamage;
 // Vigilancia de la misión 06: detectores que dan la alarma, cámaras que siguen a quien pasa, máquinas
 // expendedoras que se rompen y el escudero, el guardia que solo se vence por la espalda o cansado.
 // Reglas y estado; el dibujo está en mall-fx.js.
 const common=typeof module!=='undefined'&&module.exports;
 const P=common?require('./physics'):root.ArcadePhysics,N=common?require('./enemies'):root.ArcadeEnemies,E=common?require('./encounter'):root.ArcadeEncounter,Arsenal=common?require('./arsenal'):root.ArcadeArsenal,Stage=common?require('./mall-stage'):root.ArcadeMallStage;
 const tune=(id,fallback=1)=>root.ArcadeBalance?.get?.(id)??fallback;
 const FLOOR=472,clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
 const CAM={y:FLOOR-186,reach:262,half:.3,notice:.75};
 const CAMERAS=[[1180,1700,2480,3420,4420],[900,1560,2640,3440],[820,1560,2580,3360]];
 const MACHINES=[[1010+260,2210,3650],[1000,2130,3600],[1000,2240,3520]],MACHINE={w:36,h:70,hp:3};
 const SQUIRES=[[2350,4080],[1400,3240],[1240,2980]];
 const ARCH_HP=3;
 // ── Escudero ──
 const MOVE={brace:.6,charge:.85,tired:1.35,speed:350,range:330};
 function squire(id,x,difficulty,defeated){
  const n=N.createSoldier({x,y:FLOOR,facing:-1,kind:'squire',scriptedAI:true,active:true},id);
  Object.assign(n,{w:34,h:52,state:'march',stateAge:0,wait:.9,shielded:true,block:0,shot:9});n.maxHp=9*difficulty;n.hp=defeated?.has(id)?0:n.maxHp;return n;
 }
 const squires=(floor,defeated,difficulty)=>(SQUIRES[floor]||[]).map((x,i)=>squire('mall-'+floor+'-'+(11+i),x,difficulty,defeated));
 function turn(n,state){n.state=state;n.stateAge=0;n.shielded=state!=='tired';}
 function updateSquire(s,n,p,e,dt,emit,limit){
  if(n.block>=.16)emit(s,'squire',{act:'block',x:n.x,y:n.y});n.hit=Math.max(0,(n.hit||0)-dt);n.block=Math.max(0,n.block-dt);n.anim=(n.anim||0)+dt;
  if(n.hp<=0){n.shielded=false;n.death=Math.max(0,(n.death||0)-dt);n.vx=0;return;}
  if(n.frozen>0){n.frozen=Math.max(0,n.frozen-dt);return;}
  dt*=n.sticky>0?.45:1;n.stateAge+=dt;n.wait-=dt;const dx=p.x-n.x,near=Math.abs(dx)<620&&Math.abs(p.y-n.y)<230&&!(p.cloak>0);n.alert=near;n.awareness=near?'sight':null;
  const ground=s.geometry.platforms.find(q=>q.kind==='ground'&&n.x>=q.x&&n.x<=q.x+q.w)||s.geometry.platforms[0];
  const go=v=>{const x=clamp(n.x+v*dt,150,limit);n.vx=(x-n.x)/Math.max(dt,1e-6);n.x=x;n.y=P.surfaceY(ground,n.x);n.runCycle=(n.runCycle||0)+Math.abs(n.vx)*dt/64;};
  if(n.state==='march'){
   if(!near){n.vx=0;return;}n.facing=Math.sign(dx)||n.facing;
   if(Math.abs(dx)>190)go(n.facing*88*tune('enemies.speed'));else n.vx=0;
   if(n.wait<=0&&Math.abs(dx)<MOVE.range&&Math.abs(p.y-n.y)<90){turn(n,'brace');emit(s,'squire',{act:'brace',x:n.x,y:n.y});}
  }else if(n.state==='brace'){n.vx=0;if(n.stateAge>=MOVE.brace){n.struck=false;turn(n,'charge');emit(s,'squire',{act:'charge',x:n.x,y:n.y});}}
  else if(n.state==='charge'){
   const from=n.x;go(n.facing*MOVE.speed*tune('enemies.speed'));
   if(!n.struck&&Math.abs(p.x-n.x)<38&&Math.abs(p.y-n.y)<48){n.struck=true;if(E.hurtPlayer(e,p,n.x,false,Dano.foe.slam)){p.vx=n.facing*330;emit(s,'squire',{act:'bash',x:n.x,y:n.y});}n.stateAge=Math.max(n.stateAge,MOVE.charge-.12);}
   if(n.stateAge>=MOVE.charge||Math.abs(n.x-from)<.01){turn(n,'tired');n.vx=0;emit(s,'squire',{act:'tired',x:n.x,y:n.y});}
  }else{n.vx=0;if(n.stateAge>=MOVE.tired){turn(n,'march');n.wait=1.5*tune('enemies.reload');}}
 }
 // ── Cámaras ──
 // Barren el pasillo; al ver a alguien lo siguen, y si no se aparta, llaman a un guardia.
 const camAngle=(s,i)=>{const c=s.cams?.[s.floor+'-'+i];return c?.angle??Math.PI/2+Math.sin(s.time*.8+i*1.9)*.95;};
 function sees(p,x,angle){const dx=p.x-x,dy=p.y-28-CAM.y,d=Math.hypot(dx,dy);if(d>CAM.reach)return false;const a=Math.atan2(dy,dx)-angle;return Math.abs(Math.atan2(Math.sin(a),Math.cos(a)))<CAM.half;}
 function updateCameras(s,p,dt,emit,call){
  s.cams??={};
  for(const [i,x]of(CAMERAS[s.floor]||[]).entries()){
   const id=s.floor+'-'+i;if(s.broken.has('cam-'+id))continue;const c=s.cams[id]??={angle:Math.PI/2,seen:0,called:s.awarded.has('mall-cam-'+id)};
   const visible=!(p.cloak>0)&&!p.burrow&&sees(p,x,c.angle),want=visible||c.seen>.1&&Math.abs(p.x-x)<CAM.reach?Math.atan2(p.y-28-CAM.y,p.x-x):Math.PI/2+Math.sin(s.time*.8+i*1.9)*.95;
   c.angle+=clamp(want-c.angle,-1.5*dt,1.5*dt);const before=c.seen;c.seen=clamp(c.seen+(visible?dt/CAM.notice:-dt*.6));
   if(visible&&before<=0)emit(s,'camera',{act:'see',x,y:CAM.y});
   if(c.seen>=1&&!c.called){c.called=true;emit(s,'camera',{act:'call',x,y:CAM.y});call('mall-cam-'+id,i%2?'rifle':'knife');}
  }
 }
 // ── Lo que se rompe a tiros o a golpes ──
 function breakables(s){
  const list=[];if(s.floor>2)return list;
  for(const [i,x]of CAMERAS[s.floor].entries())list.push({key:'cam-'+s.floor+'-'+i,type:'camera',cx:x,x:x-15,y:CAM.y-10,w:30,thickness:24,hp:1});
  for(const [i,x]of MACHINES[s.floor].entries())list.push({key:'vend-'+s.floor+'-'+i,type:'machine',cx:x,x:x-MACHINE.w/2,y:FLOOR-MACHINE.h,w:MACHINE.w,thickness:MACHINE.h,hp:MACHINE.hp,index:i});
  const arch=Stage.ARCHES[s.floor];if(s.scans[s.floor]<0)list.push({key:'arch-'+s.floor,type:'arch',cx:arch.gate,x:arch.gate-6,y:FLOOR-104,w:14,thickness:104,hp:ARCH_HP});
  return list.filter(b=>!s.broken.has(b.key));
 }
 const wear=(s,key,full)=>s.broken.has(key)?0:s.wear.get(key)??full;
 function targets(s,emit){
  return breakables(s).map(b=>({...b,breakable:true,impact(shot,amount=1){
   if(s.broken.has(b.key)||shot!=null&&b.last===shot)return;b.last=shot;
   const left=wear(s,b.key,b.hp)-Math.max(1,amount);s.wear.set(b.key,left);emit(s,'crack',{kind:b.type,x:b.cx,y:b.y+b.thickness*.4});
   if(left>0)return;s.broken.add(b.key);emit(s,'shatter',{kind:b.type,x:b.cx,y:b.y+b.thickness*.4});
   if(b.type==='camera')emit(s,'points',{amount:100,text:'Cámara fuera de servicio'});
   else if(b.type==='arch'){s.scans[s.floor]=99;emit(s,'points',{amount:300,text:'Detector inutilizado · Sin alarma'});}
   else{emit(s,'points',{amount:75,text:'Máquina rota'});const kind=(b.index+s.floor)%3;s.drops.push({id:b.key,type:kind===0?'health':'ammo',slot:kind===1?5:4,amount:kind===0?2:3,x:b.cx,y:FLOOR-50,vx:46*(b.index%2?1:-1),vy:-150,age:0});}
  }}));
 }
 function updateDrops(s,p,e,dt,emit){
  for(const d of s.drops){
   d.age+=dt;if(d.y<FLOOR||d.vy<0){d.vy+=620*dt;d.x+=d.vx*dt;d.y+=d.vy*dt;if(d.y>=FLOOR&&d.vy>0){d.y=FLOOR;d.vy=d.vy>90?-d.vy*.32:0;d.vx*=.5;}}
   if(d.age<.35||Math.abs(p.x-d.x)>34||Math.abs(p.y-d.y)>60)continue;d.taken=true;
   if(d.type==='health'){e.hp=Math.min(e.maxHp,e.hp+Dano.heal.food);emit(s,'pickup',{text:'Refresco frío · +'+Dano.heal.food+' de vida'});}else{const got=Arsenal.grantAmmo(e.inventory,d.slot,d.slot===5?40:12);emit(s,'pickup',{text:'Munición · '+Arsenal.weapons[got].name});}
  }
  s.drops=s.drops.filter(d=>!d.taken);
 }
 // Alarma: luces rojas, sirena y un escudero que llega por delante.
 const ALARM=9;
 function alarm(s,emit){s.alarm=ALARM;s.responder=s.awarded.has('mall-alarm-'+s.floor)?0:1.4;emit(s,'alarm');}
 // Los guardias llamados por una cámara o por la alarma también se guardan.
 function restore(s,saved,limit){
  for(const r of Array.isArray(saved)?saved:[]){
   if(!/^mall-(cam|alarm)-\d(-\d)?$/.test(r?.id)||!['rifle','knife','squire'].includes(r.kind)||!(r.hp>0)||!Number.isFinite(r.x)||s.awarded.has(r.id)||s.enemies.some(n=>n.id===r.id))continue;
   const n=guard(s,r.id,r.kind,clamp(r.x,20,limit));n.hp=Math.min(n.maxHp,r.hp);
  }
 }
 function guard(s,id,kind,x){
  let n;if(kind==='squire')n=squire(id,x,s.difficulty);else{n=N.createSoldier({x,y:FLOOR,facing:-1,kind},id);n.maxHp*=s.difficulty;n.hp=n.maxHp;n.shot=1.5;}
  n.called=true;s.enemies.push(n);return n;
 }
 function update(s,p,e,dt,emit,limit,later=emit){
  if(s.floor>2){e.streetTargets=[];s.alarm=0;return;}
  const call=(id,kind)=>{
   if(s.awarded.has(id)||s.enemies.some(n=>n.id===id))return;const n=guard(s,id,kind,clamp(p.x+600,200,limit));n.memory=6;n.lastKnown={x:p.x,y:p.y};
  };
  s.alarm=Math.max(0,s.alarm-dt);if(s.responder>0&&(s.responder-=dt)<=0)call('mall-alarm-'+s.floor,s.floor?'squire':'rifle');
  updateCameras(s,p,dt,emit,call);for(const n of s.enemies)if(n.kind==='squire')updateSquire(s,n,p,e,dt,emit,limit);
  updateDrops(s,p,e,dt,emit);e.streetTargets=targets(s,later);
 }
 const api={CAM,CAMERAS,MACHINES,MACHINE,SQUIRES,MOVE,ALARM,ARCH_HP,squire,squires,updateSquire,camAngle,sees,breakables,wear,targets,alarm,restore,update};
 if(common)module.exports=api;else root.ArcadeMallWatch=api;
})(typeof window!=='undefined'?window:globalThis);
