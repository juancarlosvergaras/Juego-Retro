(function(root){
 'use strict';const Dano=typeof module!=='undefined'&&module.exports?require('./dano.js'):root.ArcadeDamage;
 // El Comandante y su Titán de Acero (misión 08). A pie corre, se desliza de lado a lado, salta por
 // encima y pide drones; en la cabina camina, se lanza por el aire y dobla los golpes sin blindaje.
 // Todo golpe tiene su fase de aviso, que new-york-renderer.js enseña con la postura del jefe.
 const common=typeof module!=='undefined'&&module.exports;
 const E=common?require('./encounter'):root.ArcadeEncounter;
 const tune=(id,fallback=1)=>root.ArcadeBalance?.get?.(id)??fallback;
 const FLOOR=472,clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),ease=u=>{u=clamp(u);return u*u*(3-2*u);};
 const HP=[130,420],PLAZA=[70,890],YARD=[450,800];
 const ORDERS=[
  [['rifle','grenade','slide'],['leap','rifle','slide','grenade'],['slide','leap','grenade','rifle']],
  [['gatling','missile','stomp','sweep'],['vault','gatling','sweep','missile'],['stomp','vault','missile','gatling']]];
 // Segundos de aviso de cada golpe; sin blindaje o a media vida se acortan un poco.
 const WARN={rifle:.6,grenade:.75,slide:.65,leap:.5,gatling:.85,missile:1.15,stomp:.85,sweep:.85,vault:.7};
 const ATTACKS=Object.fromEntries(Object.keys(WARN).map(k=>[k,1]));
 const REST=[.85,.7],SLIDE=360,LEAP=.95;
 // Vuelo del Titán: sube, desaparece, fija el punto y cae con todo su peso.
 const VAULT={rise:.45,lock:.55,fall:1.4,land:1.62,end:2.05,half:100};
 function muzzle(b){return b.stage===1?{x:b.x+b.facing*25,y:b.y-37}:{x:b.x+b.facing*131,y:b.y-130};}
 const hot=b=>b.stage===1?!!b.fury:!!b.rage;
 const warnTime=(b,kind)=>WARN[kind]*(hot(b)?.82:1);
 // Cuánto va del aviso, de 0 a 1, y de qué golpe es.
 function tell(b){if(!b.phase.endsWith('Warn'))return null;const kind=b.phase.slice(0,-4);return{kind,u:clamp(b.age/warnTime(b,kind))};}
 function shoot(b,p,e,speed=330,damage=Dano.foe.commanderGun){const {x,y}=muzzle(b),a=Math.atan2(p.y-28-y,p.x-x);e.bullets.push({x,y,vx:Math.cos(a)*speed,vy:Math.sin(a)*speed,life:3,damage,enemy:true,fromSoldier:true});b.flash=.08;}
 function run(b,goal,speed,dt,[lo,hi]){const x=clamp(goal,lo,hi),d=x-b.x,step=Math.sign(d)*Math.min(Math.abs(d),speed*dt);b.x+=step;b.vx=dt>0?step/dt:0;b.stride=(b.stride||0)+Math.abs(step);return Math.abs(d)<2;}
 function attack(s,p,e,dt,{emit,swarm}){
  const b=s.boss,rest=tune('bosses.reload'),mad=hot(b);b.vx=0;b.flash=Math.max(0,(b.flash||0)-dt);
  const next=phase=>{b.phase=phase;b.age=0;b.shots=0;b.shot=0;b.targets=[];b.done=false;};
  const orders=ORDERS[b.stage-1],order=orders[b.cycle%orders.length],start=kind=>next(kind+'Warn');
  const follow=kind=>{b.y=FLOOR;const after=order[order.indexOf(kind)+1];if(after)return start(after);if(b.stage===2&&b.rage)swarm();next('recover');};
  const again=()=>{b.cycle++;start(orders[b.cycle%orders.length][0]);},told=tell(b);
  if(!(b.phase in ATTACKS)||b.phase==='rifle'||b.phase==='gatling')b.facing=p.x<b.x?-1:1;
  if(b.phase==='arrival'){if(b.age>2)start('rifle');return;}
  if(b.phase==='robotArrival'){if(b.age>2)start('gatling');return;}
  const sound=(name,gain)=>emit(s,'streetSound',{name,x:b.x,...(gain?{gain}:{})});
  if(b.stage===1){
   if(told&&told.kind==='grenade'&&told.u<.7){const n=mad?3:2,far=p.x-b.x;b.targets=Array.from({length:n},(_,i)=>clamp(b.x+b.facing*20+far*.81+(i-(n-1)/2)*96,30,930));}
   if(told&&told.u>=1){
    if(told.kind==='slide')b.slideDir=b.facing;
    if(told.kind==='grenade'){const hits=b.targets,from=b.x+b.facing*20;for(const x of hits)e.bullets.push({x:from,y:b.y-38,vx:(x-from)/1.246,vy:-250,gravity:450,life:3,enemy:true,slot:9,tankGrenade:true,damage:Dano.foe.grenade,age:0});}
    next(told.kind);
    if(told.kind==='leap'){const side=Math.sign(p.x-b.x)||1;b.fromX=b.x;b.toX=clamp(p.x+side*190,...PLAZA);if(Math.abs(b.toX-b.x)<150)b.toX=clamp(b.x-side*320,...PLAZA);b.facing=Math.sign(b.toX-b.x)||1;}
    return;
   }
   if(b.phase==='rifle'){
    // Dispara sin pararse: retrocede si lo acosan y avanza si se alejan.
    const side=Math.sign(b.x-p.x)||1;run(b,p.x+side*270,82,dt,PLAZA);
    b.shot-=dt;if(b.shot<=0&&b.shots<(mad?8:6)){shoot(b,p,e);sound('rifle');b.shot=.17;b.shots++;}
    if(b.age>1.35)follow('rifle');
   }else if(b.phase==='grenade'){if(b.age>(mad?.75:.95))follow('grenade');}
   else if(b.phase==='slide'){
    // Cruza la plaza de lado a lado.
    const end=run(b,b.slideDir>0?PLAZA[1]:PLAZA[0],SLIDE*(mad?1.12:1)*tune('bosses.speed'),dt,PLAZA);
    if(Math.abs(p.x-b.x)<38&&p.y>FLOOR-32)E.hurtPlayer(e,p,b.x,false,Dano.foe.commanderSlide);if(end||b.age>2.4)follow('slide');
   }else if(b.phase==='leap'){
    const u=clamp(b.age/LEAP),old=b.x;b.x=b.fromX+(b.toX-b.fromX)*u;b.vx=dt>0?(b.x-old)/dt:0;b.y=FLOOR-178*Math.sin(u*Math.PI);
    if(b.shots<3&&u>.3+b.shots*.17){const face=b.facing;b.facing=p.x<b.x?-1:1;shoot(b,p,e,300);sound('rifle');b.facing=face;b.shots++;}
    if(u>=1){b.y=FLOOR;if(!b.done){b.done=true;sound('land',.6);s.debris.push({x:b.x,y:FLOOR,age:.45});if(mad)for(const dir of [-1,1])s.hazards.push({type:'wave',x:b.x,dir,life:1.1,age:0});}if(b.age>LEAP+.22)follow('leap');}
   }else if(b.phase==='recover'){
    // Corre a buscar su distancia; nunca espera quieto delante del cazador.
    const side=Math.sign(b.x-p.x)||1,goal=p.x+side*300,room=goal>PLAZA[1]||goal<PLAZA[0]?p.x-side*300:goal;run(b,room,205*tune('bosses.speed'),dt,PLAZA);if(Math.abs(b.vx)>20)b.facing=Math.sign(b.vx);
    if(b.age>REST[0]*(mad?.6:1)*rest)again();
   }
   return;
  }
  if(told&&told.kind==='missile'&&!b.targets.length)b.targets=[p.x,clamp(p.x-140,18,942),clamp(p.x+140,18,942)].concat(b.rage?[clamp(p.x+(p.x<480?280:-280),18,942)]:[]);
  const quake=()=>{for(const dir of [-1,1])s.hazards.push({type:'wave',x:b.x,dir,life:3,age:0});sound('land');emit(s,'quake',{x:b.x});};
  if(told&&told.u>=1){
   const hits=b.targets;next(told.kind);
   if(told.kind==='missile'){for(const x of hits)s.hazards.push({type:'missile',x,y:-40,vy:130,life:4,age:0});sound('rocket');}
   if(told.kind==='stomp')quake();
   if(told.kind==='sweep')s.hazards.push({type:'fist',x:b.x+b.facing*115,dir:b.facing,life:.5,age:0});
   if(told.kind==='vault'){b.fromX=b.x;sound('rocket');}
   return;
  }
  if(b.phase==='gatling'){b.shot-=dt;if(b.shot<=0&&b.shots<(b.rage?14:10)){shoot(b,p,e,365);sound('rifle');b.shot=.12;b.shots++;}if(b.age>(b.rage?1.8:1.45))follow('gatling');}
  else if(b.phase==='missile'){if(b.age>(b.rage?.8:1))follow('missile');}
  else if(b.phase==='stomp'){
   // Sin blindaje pisa dos veces: hay que saltar dos pares de ondas.
   if(b.rage&&!b.done&&b.age>.75){b.done=true;quake();}if(b.age>(b.rage?1.4:.95))follow('stomp');
  }else if(b.phase==='sweep'){if(b.age>.7)follow('sweep');}
  else if(b.phase==='vault'){
   const t=b.age,V=VAULT;if(t<V.lock||!b.targets.length)b.targets=[clamp(p.x,...YARD)];
   if(t<V.rise){b.x=b.fromX;b.y=FLOOR-620*ease(t/V.rise)**2;}
   else if(t<V.fall){b.x=b.targets[0];b.y=FLOOR-900;}
   else if(t<V.land)b.y=FLOOR-900*(1-((t-V.fall)/(V.land-V.fall))**2);
   else{b.y=FLOOR;if(!b.done){b.done=true;b.facing=p.x<b.x?-1:1;quake();emit(s,'vaultLand',{x:b.x});s.debris.push({x:b.x,y:FLOOR,age:0});if(Math.abs(p.x-b.x)<V.half&&p.y>FLOOR-150)E.hurtPlayer(e,p,b.x,false,Dano.foe.commanderVault);}if(t>V.end)follow('vault');}
  }else if(b.phase==='recover'){
   const side=Math.sign(b.x-p.x)||1,was=Math.floor((b.stride||0)/46);run(b,p.x+side*235,(b.rage?104:72)*tune('bosses.speed'),dt,YARD);
   if(Math.floor((b.stride||0)/46)!==was)emit(s,'step',{x:b.x});if(b.age>(b.rage?.35:1)*REST[1]*rest)again();
  }
 }
 function hazards(s,p,e,dt){
  for(const h of s.hazards){h.age+=dt;h.life-=dt;
   if(h.type==='wave'){h.x+=h.dir*290*dt;if(Math.abs(p.x-h.x)<30&&p.y>FLOOR-38)E.hurtPlayer(e,p,h.x,false,Dano.foe.titanWave);}
   else if(h.type==='fist'){if(Math.abs(p.x-h.x)<100&&p.y>FLOOR-85)E.hurtPlayer(e,p,h.x,false,Dano.foe.titanFist);}
   else{const previousY=h.y;h.vy+=510*dt;h.y+=h.vy*dt;
    if(Math.abs(p.x-h.x)<(p.w||28)/2+8&&h.y>=p.y-(p.h||46)&&previousY<=p.y){E.hurtPlayer(e,p,h.x,true,Dano.foe.titanMissile);e.explosions.push({x:h.x,y:h.y,life:.4,max:.4,radius:40,kind:'rocket'});h.life=0;}
    else if(h.y>=FLOOR){h.life=0;e.explosions.push({x:h.x,y:FLOOR,life:.55,max:.55,radius:75,kind:'rocket'});s.debris.push({x:h.x,y:FLOOR,age:0});if(Math.abs(p.x-h.x)<75&&p.y>FLOOR-80)E.hurtPlayer(e,p,h.x,false,Dano.foe.titanBlast);}}}
  s.hazards=s.hazards.filter(h=>h.life>0);
 }
 const api={HP,PLAZA,YARD,ORDERS,WARN,ATTACKS,REST,LEAP,VAULT,muzzle,tell,warnTime,shoot,run,attack,hazards};
 if(common)module.exports=api;else root.ArcadeNewYorkBoss=api;
})(typeof window!=='undefined'?window:globalThis);
