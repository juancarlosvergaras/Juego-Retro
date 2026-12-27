(function(root){
 'use strict';const Dano=typeof module!=='undefined'&&module.exports?require('./dano.js'):root.ArcadeDamage;
 // Lo que se mueve y se rompe en la nave de la misión 07: baterías del casco, celdas de plasma que
 // estallan, incubadoras y las crías que salen de ellas. Reglas y estado; el dibujo está en space-fx.js.
 const common=typeof module!=='undefined'&&module.exports;
 const N=common?require('./enemies'):root.ArcadeEnemies,E=common?require('./encounter'):root.ArcadeEncounter,Arsenal=common?require('./arsenal'):root.ArcadeArsenal,Impact=common?require('./impact-effects'):root.ArcadeImpact;
 const tune=(id,fallback=1)=>root.ArcadeBalance?.get?.(id)??fallback;
 const FLOOR=472,clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
 // Tramos del casco abiertos al espacio, con la Tierra detrás.
 const OPEN=[[2900,4560],[6570,7850]];
 // Zona de incubación de la galería, entre dos costillas.
 const NURSERY=[2860,5640];
 const GUNS=[[1560,5020,8040],[]],CELLS=[[1330,2380,3560,4480,5720,6900,8720,9220],[1620,3640,4720,5320]],EGGS=[[],[1340,1960,2960,3420,3900,4480,4980,5500]];
 const GUN={hp:10,ahead:335,behind:150,charge:1.5,lock:.85,rest:2.1,flight:.95,radius:44,w:62,h:78},CELL={w:26,h:46,radius:112,foe:6,self:Dano.foe.grenade},EGG={hp:3,near:215,crack:1,w:62,h:112};
 // ── Crías ──
 const BITE={run:205,near:128,crouch:.3,leap:330,lift:-285,gravity:900,rest:.75};
 function larva(id,x,y,difficulty,facing=-1){
  const n=N.createSoldier({x,y,facing,kind:'larva',scriptedAI:true,active:true},id);
  return Object.assign(n,{w:36,h:24,maxHp:2*difficulty,hp:2*difficulty,state:'run',stateAge:0,wait:.4,cycle:0,vy:0,shot:9,grounded:y>=FLOOR});
 }
 function updateLarva(n,p,dt,limit){
  n.hit=Math.max(0,(n.hit||0)-dt);
  const fall=()=>{if(n.y<FLOOR||n.vy<0){n.vy+=BITE.gravity*dt;n.y=Math.min(FLOOR,n.y+n.vy*dt);n.grounded=n.y>=FLOOR;if(n.grounded)n.vy=0;}};
  if(n.hp<=0){n.death=Math.max(0,(n.death||0)-dt);fall();return;}
  if(n.frozen>0){n.frozen=Math.max(0,n.frozen-dt);return;}
  dt*=n.sticky>0?.45:1;n.stateAge+=dt;n.wait-=dt;const dx=p.x-n.x,near=Math.abs(dx)<720&&!(p.cloak>0);n.alert=near;n.awareness=near?'sight':null;
  const go=v=>{const x=clamp(n.x+v*dt,30,limit);n.vx=(x-n.x)/Math.max(dt,1e-6);n.x=x;n.cycle+=Math.abs(v)*dt/46;};
  if(n.state==='run'){
   if(!n.grounded){fall();return;}n.vx=0;if(!near)return;if(Math.abs(dx)>8)n.facing=Math.sign(dx);
   if(Math.abs(dx)<BITE.near&&n.wait<=0){n.state='crouch';n.stateAge=0;}else if(Math.abs(dx)>30)go(n.facing*BITE.run*tune('enemies.speed'));
  }else if(n.state==='crouch'){n.vx=0;if(n.stateAge>=BITE.crouch){n.state='leap';n.stateAge=0;n.vy=BITE.lift;n.grounded=false;}}
  else if(n.state==='leap'){go(n.facing*BITE.leap*tune('enemies.speed'));n.vy+=BITE.gravity*dt;n.y+=n.vy*dt;if(n.y>=FLOOR&&n.vy>0){n.y=FLOOR;n.vy=0;n.grounded=true;n.state='rest';n.stateAge=0;}}
  else{n.vx=0;if(n.stateAge>=BITE.rest*tune('enemies.reload')){n.state='run';n.wait=.35;}}
 }
 function hatch(s,id,x,y,p){if(s.awarded.has(id)||s.enemies.some(n=>n.id===id))return null;const n=larva(id,x,y,s.difficulty,Math.sign(p.x-x)||-1);s.enemies.push(n);return n;}
 // ── Batería: apunta, marca dónde caerá cada orbe y dispara tres en arco ──
 function updateGuns(s,p,e,dt,emit){
  for(const [i,x]of (GUNS[s.floor]||[]).entries()){
   const key='gun-'+s.floor+'-'+i;if(s.broken.has(key))continue;const g=s.guns[key]??={age:-1,rest:.4,marks:[]};
   if(g.age<0){g.rest-=dt;const d=x-p.x;if(g.rest<=0&&d<GUN.ahead&&d>-GUN.behind&&!(p.cloak>0)){g.age=0;g.fired=false;g.marks=[];emit(s,'gun',{act:'charge',x});}continue;}
   g.age+=dt;
   if(!g.marks.length&&g.age>=GUN.lock)g.marks=[-92,0,92].map(o=>clamp(p.x+(p.vx||0)*.35+o,30,s.width-30));
   if(!g.fired&&g.age>=GUN.charge){
    g.fired=true;const from={x:x-34,y:FLOOR-104};
    for(const to of g.marks)s.orbs.push({x:from.x,y:from.y,x0:from.x,y0:from.y,to,age:0,life:GUN.flight});emit(s,'gun',{act:'fire',x});
   }
   if(g.age>=GUN.charge+.5){g.age=-1;g.rest=GUN.rest*tune('enemies.reload');g.marks=[];}
  }
  for(const o of s.orbs){
   o.age+=dt;const u=clamp(o.age/o.life);o.x=o.x0+(o.to-o.x0)*u;o.y=o.y0+(FLOOR-6-o.y0)*u-150*Math.sin(u*Math.PI);
   if(u<1)continue;o.done=true;e.explosions.push(Impact.create(o.to,FLOOR-10,GUN.radius,'plasma'));emit(s,'orb',{x:o.to});
   if(Math.abs(p.x-o.to)<GUN.radius&&p.y>FLOOR-62&&!(p.cloak>0))E.hurtPlayer(e,p,o.to,false,Dano.foe.shell);
  }
  s.orbs=s.orbs.filter(o=>!o.done);
 }
 // ── Incubadoras: se agrietan al acercarse alguien; rotas antes, no sale nada ──
 function updateEggs(s,p,dt,emit){
  for(const [i,x]of (EGGS[s.floor]||[]).entries()){
   const key='egg-'+s.floor+'-'+i;if(s.broken.has(key))continue;const age=s.eggs[key]??-1;
   if(age<0){if(Math.abs(p.x-x)<EGG.near&&!(p.cloak>0)){s.eggs[key]=0;emit(s,'egg',{act:'crack',x});}continue;}
   s.eggs[key]=age+dt;if(age+dt<EGG.crack)continue;
   s.broken.add(key);emit(s,'egg',{act:'hatch',x});hatch(s,'cria-'+s.floor+'-'+i,x,FLOOR-40,p);if(i%3===2)hatch(s,'cria-'+s.floor+'-'+i+'b',x+20,FLOOR-70,p);
  }
 }
 // ── Lo que recibe tiros y golpes ──
 function breakables(s){
  const list=[],add=(type,key,x,box,hp)=>{if(!s.broken.has(key))list.push({key,type,cx:x,x:x-box.w/2,y:FLOOR-box.h,w:box.w,thickness:box.h,hp});};
  for(const [i,x]of (GUNS[s.floor]||[]).entries())add('gun','gun-'+s.floor+'-'+i,x,GUN,GUN.hp*s.difficulty);
  for(const [i,x]of (CELLS[s.floor]||[]).entries())add('cell','cell-'+s.floor+'-'+i,x,CELL,1);
  for(const [i,x]of (EGGS[s.floor]||[]).entries())add('egg','egg-'+s.floor+'-'+i,x,EGG,EGG.hp);
  return list;
 }
 const wear=(s,key,full)=>s.broken.has(key)?0:s.wear.get(key)??full;
 // La celda hiere a quien esté cerca, también a la tripulación, y hace saltar a sus vecinas.
 function burst(s,b,p,e,emit){
  const y=FLOOR-24;e.explosions.push(Impact.create(b.cx,y,CELL.radius*.8,'rocket'));N.area(s.enemies,b.cx,y,CELL.radius,CELL.foe);
  if(Math.hypot(p.x-b.cx,p.y-25-y)<CELL.radius*.72)E.hurtPlayer(e,p,b.cx,false,CELL.self);
  for(const o of breakables(s))if(Math.abs(o.cx-b.cx)<CELL.radius+o.w/2)damage(s,o,o.type==='gun'?5:9,p,e,emit);
 }
 function damage(s,b,amount,p,e,emit){
  if(s.broken.has(b.key))return;const left=wear(s,b.key,b.hp)-amount,y=b.y+b.thickness*.45;s.wear.set(b.key,left);
  if(b.type==='gun'){const g=s.guns[b.key];if(g)g.hit=s.time;}
  if(left>0){emit(s,'crack',{kind:b.type,x:b.cx,y});return;}
  s.broken.add(b.key);emit(s,'shatter',{kind:b.type,x:b.cx,y});
  if(b.type==='cell'){emit(s,'points',{amount:50,text:'Celda de plasma'});burst(s,b,p,e,emit);}
  else if(b.type==='egg')emit(s,'points',{amount:120,text:'Incubadora destruida a tiempo'});
  else{e.explosions.push(Impact.create(b.cx,y,70,'rocket'));const got=Arsenal.grantAmmo(e.inventory,6,2);emit(s,'points',{amount:400,text:'Batería destruida · Munición de '+Arsenal.weapons[got].name.toLowerCase()});}
 }
 function targets(s,p,e,emit){
  return breakables(s).map(b=>({...b,breakable:true,impact(shot,amount=1,at){if(shot!=null&&b.last===shot)return;b.last=shot;damage(s,b,Math.max(1,amount,at?.damage||0),p,e,emit);}}));
 }
 // Las crías que el Soberano deja caer a media vida: como mucho dos vivas a la vez.
 function brood(s,p,emit){
  const alive=s.enemies.filter(n=>n.kind==='larva'&&n.hp>0).length;let left=Math.max(0,2-alive);s.litter=(s.litter||0)+1;
  for(const [i,x]of [90,560].entries())if(left-->0){const n=hatch(s,'cria-n-'+s.litter+'-'+i,x,20+i*26,p);if(n)n.vy=60;}
  emit(s,'brood');
 }
 function clear(s){s.orbs=[];s.guns={};s.eggs={};}
 function update(s,p,e,dt,emit,width,later=emit){
  s.width=width;updateGuns(s,p,e,dt,emit);updateEggs(s,p,dt,emit);
  for(const n of s.enemies)if(n.kind==='larva')updateLarva(n,p,dt,width-30);
  e.streetTargets=targets(s,p,e,later);
 }
 const api={FLOOR,OPEN,NURSERY,GUNS,CELLS,EGGS,GUN,CELL,EGG,BITE,larva,updateLarva,breakables,wear,damage,targets,brood,clear,update};
 if(common)module.exports=api;else root.ArcadeSpaceHull=api;
})(typeof window!=='undefined'?window:globalThis);
