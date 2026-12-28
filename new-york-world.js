(function(root){
 'use strict';const Dano=typeof module!=='undefined'&&module.exports?require('./dano.js'):root.ArcadeDamage;
 const common=typeof module!=='undefined'&&module.exports,P=common?require('./physics'):root.ArcadePhysics,N=common?require('./enemies'):root.ArcadeEnemies,E=common?require('./encounter'):root.ArcadeEncounter;
 const Arsenal=common?require('./arsenal'):root.ArcadeArsenal,Stage=common?require('./new-york-stage'):root.ArcadeNewYorkStage;
 const tune=(id,fallback=1)=>root.ArcadeBalance?.get?.(id)??fallback;
 const {INTRO,ENDING,TRAVEL,SWITCH}=Stage,STARS=4,TROOPS=22;
 const Cars=common?require('./wrecked-cars'):root.ArcadeWreckedCars,War=common?require('./new-york-war'):root.ArcadeNewYorkWar,Boss=common?require('./new-york-boss'):root.ArcadeNewYorkBoss;
 // Todo lo que hay en la calle va entre cruce y cruce: el paso de cebra queda libre para el tráfico.
 const patrolPositions=[[480,2040,4480,6860],[480,2040,4480]];
 // Alturas de la carrocería, intacta, golpeada, hundida y en chatarra, en fracción del vehículo.
 const LANE_SHELL=[1,.95,.87,.55],PATROL_SHELL=[1,.96,.88,.53];
 // Con cada impacto frena más: un conductor herido casi no avanza y no llega a escaparse.
 const limp=hp=>hp>=10?1:hp<=0?0:.05+.3*hp/10;
 const FLOOR=472,widths=[8400,7800,960],names=['Manhattan · Cruces bajo fuego','Midtown · Línea policial','La última plaza · El Comandante'];
 const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),num=(v,d)=>Number.isFinite(v)?v:d;
 const blockWidth=1200,crossings=[0,1,2,3,4,5].map(i=>1250+i*blockWidth),posts=[830,2900,5290],checkpoints=[1950,4350,6400];
 // Marquesinas de comercio que sirven de plataforma, y las que llevan un tirador encima.
 const CANOPIES=[[425,1625,2825,3275,4475,5225,5675,6425,6875,7625],[425,1625,2075,3275,4025,4475,5675,6425]],PERCHED=[[2,5,8],[2,4,7]];
 // Seis carros por cruce: tres que vienen y tres que se van, a tres segundos uno de otro.
 const LANES=6,PERIOD=9,avenues=floor=>floor===1?5:floor===0?6:0;
 // Landmarks measured on 900 × 600 reference views of the two painted panoramas.
 const districts=[
  {vanishing:.502,base:912,curb:517,signal:[253,423.5],awnings:[[822,434,48],[7,414,40],[705,428,51]]},
  {vanishing:.487,base:919,curb:523,signal:[627,424.5],awnings:[[849,419,40],[5,409,87],[735,426,64]]}
 ];
 function panorama(floor){
  const d=districts[floor],height=Math.round(blockWidth*1024/(floor===0?1535:1536));
  return {width:blockWidth,height,top:FLOOR-Math.round(d.base*height/1024),origin:crossings[0]-Math.round(blockWidth*d.vanishing)};
 }
 // Donde se repite la lámina hay un andamio de obra: tapa la unión y sus dos primeros pisos se pisan.
 function seams(floor){const map=floor<2?panorama(floor):null,list=[];if(map)for(let x=map.origin;x<widths[floor]-300;x+=blockWidth)if(x>200)list.push(x);return list;}
 // La valla policial cruza la calle en diagonal: tres tramos, de la acera al primer plano. El choque está
 // donde corta la línea por la que se camina; se salta, o se rompe a tiros sin que los detenga.
 const FENCE=[0,1,2].map(k=>({dx:-28+56*k,y:FLOOR-14+28*k}));
 function geometry(floor){
  const platforms=[{id:'ny-ground',x:0,y:FLOOR,w:widths[floor],kind:'ground',thickness:68}];
  let curb=FLOOR;
  if(floor<2){
   const map=panorama(floor);
   curb=Math.round(map.top+districts[floor].curb*map.height/600);
   for(const [i,x] of posts.entries())platforms.push({id:'police-cover-'+i,at:x,x:x-19,y:FLOOR-38,w:38,kind:'barricade',solid:true,cover:true,through:true,thickness:38});
   for(const [i,x]of CANOPIES[floor].entries())platforms.push({id:'ny-awning-'+i,x:x-78,y:curb-80,w:156,kind:'ledge',thickness:6});
   for(const [i,x]of seams(floor).entries())for(const level of [0,1])platforms.push({id:'ny-andamio-'+i+'-'+level,x:x-76,y:curb-100-level*104,w:152,kind:'ledge',thickness:6});
  }
  return {platforms,curb,anchors:[],ladders:[]};
 }
 function soldiers(floor,defeated,difficulty){if(floor===2)return[];return Array.from({length:TROOPS},(_,i)=>{const kind=i%5===3?'cityGrenadier':i%3===1?'cityAssault':i%5===4?'turret':'rifle',n=N.createSoldier({x:920+i*(floor?268:300),y:FLOOR,kind,facing:-1,grenadier:kind==='cityGrenadier'},'ny-'+floor+'-'+i);n.hp=n.maxHp=(kind==='cityAssault'?5:kind==='cityGrenadier'?6:3)*difficulty;if(defeated.has(n.id))n.hp=0;n.shot=1.4;n.age=0;return n;}).map((n,i)=>{const roof=CANOPIES[floor][PERCHED[floor][[6,11,17].indexOf(i)]];return roof?Object.assign(n,{x:roof,y:geometry(floor).curb-80}):n;});}
 function streetHp(health,id,max){return Number.isFinite(health[id])?clamp(Math.ceil(health[id]),0,max):max;}
 function makeAllies(floor,recruited,health){
  const ids=floor===2?[...recruited].filter(id=>streetHp(health,id,4)>0).slice(-2):posts.map((_,i)=>'police-'+floor+'-'+i);
  return ids.map((id,i)=>Object.assign(P.createPlayer(),{id,x:floor===2?75-i*35:posts[i]-85,y:FLOOR,
   joined:recruited.has(id),hp:streetHp(health,id,4),maxHp:4,hits:new Set(),hit:0,death:0,flash:0,shot:1,variant:Number(id.slice(-1))%2}));
 }
 function create(saved={},difficulty=1,bossDifficulty=difficulty){const complete=!!saved.complete,ending=complete?ENDING:saved.ending?clamp(num(saved.endingTime,0),0,ENDING):-1,wreckX=clamp(num(saved.bossX,800),450,800),floor=ending>=0?2:clamp(Math.floor(num(saved.floor,0)),0,2),awarded=new Set(saved.awarded||[]),recruited=new Set(saved.recruited||[]),taken=new Set(saved.taken||[]);
  const streetHealth={...saved.streetHealth};
  const districtLoot=[0,1].map(zone=>makeDistrictLoot(zone,taken,saved.pickupTypes?.[zone]));
  const activePickup=districtLoot[floor]?.find(item=>item.id===saved.activePickupId)||null;
  const s={floor,elapsed:Math.max(0,num(saved.elapsed,0)),x:clamp(num(saved.x,140),40,widths[floor]-40),y:ending>=0?FLOOR:clamp(num(saved.y,FLOOR),60,FLOOR),time:Math.max(0,num(saved.trafficTime,0)),intro:saved.started||ending>=0?INTRO:0,travel:-1,crossing:null,ending,complete,difficulty,bossDifficulty,checkpoint:floor,checkpointX:clamp(num(saved.checkpointX,140),40,widths[floor]-40),camera:{x:0,y:0},events:[],awarded,recruited,taken,districtLoot,activePickup,lag:new Map(),hold:0,holdX:0,ambush:null,stars:new Set(saved.stars||[]),hazards:[],debris:[],traffic:[],parked:[],vehicleDamage:restoreDamage(saved.vehicleDamage),trafficWait:2,geometry:geometry(floor),enemies:soldiers(floor,awarded,difficulty),barriers:[],streetHealth,streetSounds:[],broken:new Set((Array.isArray(saved.broken)?saved.broken:[]).filter(id=>typeof id==='string')),wear:new Map(),jets:[],drops:[],shells:[],allies:makeAllies(floor,recruited,streetHealth),supplyAge:0,boss:{id:'ny-commander',kind:'cityBoss',x:ending>=0?wreckX:720,y:FLOOR,w:ending>=0?168:32,h:ending>=0?238:59,hp:ending>=0?0:Boss.HP[0]*bossDifficulty,maxHp:Boss.HP[0]*bossDifficulty,active:false,invulnerable:false,stage:ending>=0?2:1,phase:'arrival',age:0,anim:0,hit:0,frozen:0,sticky:0,targets:[],facing:-1,shot:0,shots:0,rage:ending>=0,robotX:800,cycle:0}};
  // Al reanudar la detención se retoma con los pies en el suelo, donde estaba.
  if(ending>=0)s.exit={x:s.x,y:FLOOR,facing:s.x>s.boss.x?-1:1};
  return s;
 }
 function configure(s,p,e){Object.assign(P.WORLD,{top:0,width:widths[s.floor],height:540,ground:FLOOR});s.geometry=geometry(s.floor);Object.assign(p,{x:s.x,y:s.y,vx:0,vy:0,grounded:s.y===FLOOR,ground:s.y===FLOOR?s.geometry.platforms[0]:null,fallPeak:s.y,jumps:0,rope:null,ladder:null,jetpack:false,heroFlight:false,burrow:null,submersible:false,swimming:false,onMotorcycle:false,inSeaMission:false});e.enemies=s.enemies;e.bullets=[];e.explosions=[];e.debris=[];e.playerPools=[];e.playerPlasma=[];e.plasmaDrips=[];e.zombieEffects=[];
  prepareBarriers(s);updateVehicles(s,e);s.trafficWarning=s.playerCarHit=null;
  updateCamera(s,p);selectPickup(s,p);e.invincible=2;}
 function cameraLeft(floor,x){return clamp(x-320,0,widths[floor]-960);}
 function updateCamera(s,p){const k=s.hold||0;s.camera.x=cameraLeft(s.floor,p.x);if(k>0)s.camera.x+=(s.holdX-s.camera.x)*k*k*(3-2*k);s.camera.y=s.ending>=0?Stage.ending(s.ending,s.exit||p,s.boss.x).camera.y:0;}
 const emit=(s,type,data={})=>s.events.push({type,...data});
 // Un tiro acierta antes de que empiece el paso: su aviso sale con los sonidos de la calle.
 const later=(s,type,data={})=>s.streetSounds.push({type,...data});
 // Más lejos que esto la tropa avanza, pero no dispara: quien juega no la vería.
 const RANGE=380;
 function atExit(s,p){return s.floor<2&&!War.blocks(s)&&p.x>widths[s.floor]-260&&p.grounded&&!p.burrow;}
 // El distrito siguiente se prepara al empezar a cruzar: durante el paneo se ven los dos.
 function interact(s,p){
  if(s.travel>=0||s.ending>=0||!atExit(s,p))return null;
  const next=s.floor+1,view={...s,floor:next,camera:{x:0,y:0},geometry:geometry(next),streetSounds:[],debris:[],hazards:[],activePickup:null,enemies:soldiers(next,s.awarded,s.difficulty),allies:makeAllies(next,s.recruited,s.streetHealth)};
  prepareBarriers(view);updateVehicles(view,{});
  s.travel=0;s.travelFrom=s.floor;s.travelX=p.x;s.crossing={old:{...s,camera:{...s.camera}},next:view};return'street';
 }
 // La marcha avanza con lo que se recorre de verdad, sin pasar de un trote creíble.
 function pace(n,dt,step){n.march=(n.march||0)+Math.min(2.4,Math.abs(n.vx||0)/step)*8*dt;}
 function enemyUpdate(n,p,dt,bullets,platforms=[]){if(!['cityAssault','cityGrenadier'].includes(n.kind))return false;n.age=(n.age||0)+dt;n.anim+=dt;n.hit=Math.max(0,n.hit-dt);n.flash=Math.max(0,n.flash-dt);if(n.hp<=0){n.death=Math.max(0,n.death-dt);return true;}if(n.frozen>0){n.frozen=Math.max(0,n.frozen-dt);return true;}const dx=p.x-n.x,dy=p.y-n.y;if(Math.abs(dx)>570*tune('enemies.sight')||Math.abs(dy)>210){n.shot=Math.max(1,n.shot);n.vx=0;return true;}n.facing=dx<0?-1:1;n.vx=Math.abs(dx)>280?n.facing*(n.kind==='cityAssault'?85:35)*tune('enemies.speed'):0;const dir=Math.sign(n.vx),blocked=platforms.some(pl=>pl.solid&&Math.abs(pl.x+pl.w/2-n.x)<pl.w/2+35&&pl.y<n.y);n.speedBonus=(n.kind==='cityAssault'?85/145:35/145)*tune('enemies.speed');P.step(n,{left:dir<0,right:dir>0,jumpPressed:blocked&&n.grounded},dt,platforms);pace(n,dt,n.kind==='cityAssault'?30:20);n.shot-=dt;
  if(n.kind==='cityAssault'&&n.shot<=0&&Math.abs(dx)>RANGE)n.shot=.4;
  if(n.kind==='cityAssault'&&n.shot<=0){const x=n.x+n.facing*22,y=n.y-35;const a=Math.atan2(dy+7,dx);bullets.push({x,y,vx:Math.cos(a)*340*tune('enemies.bullet'),vy:Math.sin(a)*340*tune('enemies.bullet'),life:2,enemy:true,fromSoldier:true,damage:Dano.foe.burst});n.burst=(n.burst||0)+1;n.shot=n.burst%3?.16:2.1*tune('enemies.reload');n.flash=.22;}return true;
 }
 // `index` es el turno dentro del distrito: cruce × 6; los pares vienen hacia la cámara y los impares se van.
 function trafficAt(time,index,floor=0){
  const at=Math.floor(index/LANES),turn=index%LANES,outbound=turn%2===1,clock=time+at*2.3+(turn>>1)*PERIOD/3+(outbound?1.4:0),pass=Math.floor(clock/PERIOD),phase=clock-pass*PERIOD;
  const mix=(index*7+pass*3+floor)%5,sedan=mix>1;
  // Camera-space distance. At depth 1 the wheels pass the player's ground line.
  const depth=1+(outbound?1:-1)*(phase-3)*.88;
  // Continue through the foreground at the tangent speed, without a projection singularity.
  const near=.38,perspective=depth>=near?1/depth:1/near+(near-depth)/(near*near);
  const scale=perspective*clamp(outbound?(9-phase)/1.5:phase/1.1,0,1);
  const horizon=floor===1?415:417,center=crossings[at],y=horizon+(FLOOR-horizon)*scale;
  const w=(sedan?55:57)*scale,h=(sedan?36:39)*scale;
  const x=center+(outbound?25:-25)*scale;
  const visible=w>=1.5&&y-h<540;
  return {id:index+'/'+pass,index,at,hue:mix,center,phase,x,y,w,h,outbound,sedan,visible,
   active:visible&&Math.abs(depth-1)<=.23,warn:phase>=.7&&phase<2.74,front:depth<1};
 }
 function restoreDamage(saved){
  const damage=new Map();
  for(const [key,record] of Object.entries(saved||{})){
   if(!/^[01]:(patrol|lane):\d{1,2}$/.test(key)||!Number.isFinite(record?.hp))continue;
   if(key.includes(':lane:')&&!(Number.isFinite(record.clock)&&record.clock>=0&&Number.isFinite(record.stamp)&&record.stamp>=0))continue;
   damage.set(key,Cars.rebuild({hp:clamp(record.hp,0,10),clock:record.clock,stamp:record.stamp,hits:new Set()}));
  }
  return damage;
 }
 function prepareBarriers(s){
  s.barriers=s.geometry.platforms.filter(pl=>pl.kind==='barricade');
  for(const pl of s.barriers){
   const key=s.floor+':'+pl.id;
   Object.assign(pl,{hp:streetHp(s.streetHealth,key,5),hits:new Set(),fall:1});
   pl.impact=shot=>{
    if(!Cars.hit(pl,shot))return;pl.shake=.16;
    s.streetHealth[key]=pl.hp;
    s.streetSounds.push({type:'streetSound',name:pl.hp?'coverHit':'coverBreak',x:pl.x+pl.w/2});
    if(!pl.hp){pl.fall=0;s.geometry.platforms.splice(s.geometry.platforms.indexOf(pl),1);}
   };
  }
  s.geometry.platforms=s.geometry.platforms.filter(pl=>pl.hp!==0);
 }
 function policeTargets(s){
  return s.allies.filter(a=>a.hp>0).map(a=>({
   get x(){return a.x-a.w/2;},get y(){return a.y-a.h;},w:a.w,thickness:a.h,police:a,
   impact(shot){
    if(!Cars.hit(a,shot))return;
    s.streetHealth[a.id]=a.hp;a.hit=.15;
    s.streetSounds.push({type:'streetSound',name:'hurt',x:a.x});
    if(!a.hp){a.death=1.35;a.flash=0;a.vx=0;s.recruited.delete(a.id);}
   }
  }));
 }
 // Detrás de un carro frenado o destrozado se forma cola: los demás esperan su turno sin atravesarlo.
 function queueUp(s){
  const dt=Math.max(0,s.time-(s.flowAt??s.time)),held=new Set();s.flowAt=s.time;
  for(const slow of s.traffic){if(!slow.slow)continue;const lane=s.traffic.filter(c=>c!==slow&&c.at===slow.at&&c.outbound===slow.outbound&&!c.slow&&c.phase<slow.phase).sort((a,b)=>b.phase-a.phase);let ahead=slow.phase;
   for(const car of lane){if(ahead-car.phase<1.05||car.outbound&&car.phase<1.2){held.add(car.key);s.lag.set(car.key,(s.lag.get(car.key)||0)+dt);}ahead=car.phase;}}
  s.held=held;
 }
 function updateVehicles(s,e){
  s.carBlasts??=[];
  if(s.floor===2){s.traffic=[];s.parked=[];e.streetTargets=policeTargets(s);return;}
  const targets=[];
  function target(key,car,parked){
   const damage=s.vehicleDamage.get(key);
   if(damage&&damage.hp<10){car.hp=damage.hp;car.stage=Cars.stage(damage);car.damage=damage;}
   if(damage?.hp===0||!parked&&(!car.visible||car.y<440||car.y>512))return;
   // El blanco baja con el techo, impacto a impacto, igual que el dibujo.
   let height=car.h*(damage?Cars.height(damage,parked?PATROL_SHELL:LANE_SHELL):1);
   if(!parked&&car.sedan&&car.stage)height*=.91;
   targets.push({x:car.x-car.w*.46,y:car.y-height,w:car.w*.92,thickness:height,vehicle:true,key,
    impact(shot,amount=1,at=null){
     const d=s.vehicleDamage.get(key)||Cars.rebuild({hp:10,hits:new Set(),clock:parked?undefined:s.time,stamp:parked?undefined:s.time});
     if(!Cars.hit(d,shot,amount,Cars.spot(this,at,d.marks.length)))return;
     s.vehicleDamage.set(key,d);car.hp=d.hp;car.stage=Cars.stage(d);car.damage=d;
     if(!d.hp){s.streetSounds.push({type:'streetSound',name:'explosion',x:car.x});car.active=car.warn=false;s.debris.push({x:car.x,y:car.y,age:0});if(parked)s.carBlasts.push(car.x);}
    }});
  }
  s.traffic=Array.from({length:avenues(s.floor)*LANES},(_,i)=>{
   const key=s.floor+':lane:'+i,damage=s.vehicleDamage.get(key);
   // A damaged driver brakes through the crossing. Only a wreck closes the lane.
   if(damage){
     const before=trafficAt(damage.clock,i,s.floor).id;
     damage.clock+=Math.max(0,s.time-damage.stamp)*limp(damage.hp);
     damage.stamp=s.time;
     if(trafficAt(damage.clock,i,s.floor).id!==before){damage.hp=10;damage.hits.clear();Cars.rebuild(damage);}
   }
   const car=trafficAt(damage?damage.clock:s.time-(s.lag.get(key)||0),i,s.floor);
   // Sin velocidad ya no atropella a nadie, pero la chapa sigue parando balas.
   if(damage&&damage.hp<=4||s.held?.has(key))car.active=car.warn=false;
   car.key=key;car.slow=!!damage&&damage.hp<10;
   return car;
  });
  queueUp(s);
  for(const car of s.traffic)target(car.key,car,false);
  s.parked=patrolPositions[s.floor].map((x,i)=>{
   const car={x,y:s.geometry.curb+12,w:116,h:43};
   target(s.floor+':patrol:'+i,car,true);return car;
  });
  e.streetTargets=targets.concat(s.barriers.filter(pl=>pl.hp>0),policeTargets(s),s.hunter?War.targets(s,s.hunter,e,later):[]);
 }
 function meetsCar(car,actor){
  // The street runs into the screen. A distant car can overlap a silhouette
  // on screen while its wheels are still well behind the pedestrian crossing.
  return car.active&&Math.abs(actor.x-car.x)<car.w*.44+(actor.w||24)/2&&
   actor.y>car.y-car.h*.89&&actor.y-(actor.h||46)<car.y;
 }
 function traffic(s,p,e,dt){
  s.trafficWait=Math.max(0,s.trafficWait-dt);
  for(const car of s.traffic){
   // Pita quien va a pasar por donde está el cazador, no cada carro del cruce.
   if(car.warn&&car.phase>1.5&&Math.abs(p.x-car.center-(car.outbound?25:-25))<44&&p.y>FLOOR-60&&s.trafficWarning!==car.id){
    s.trafficWarning=car.id;emit(s,'trafficHorn',{x:car.center});
   }
   if(s.trafficWait>0||!car.active)continue;
   if(!p.burrow&&s.playerCarHit!==car.id&&meetsCar(car,p)&&E.hurtPlayer(e,p,car.x,false,Dano.foe.car))s.playerCarHit=car.id;
   for(const n of s.enemies)if(n.hp>0&&!n.scriptedAI&&n.carHit!==car.id&&meetsCar(car,n)){N.damage(n,2);n.carHit=car.id;}
  }
 }
 function allies(s,p,e,dt){for(const [i,a]of s.allies.entries()){
  a.hit=Math.max(0,a.hit-dt);
  if(!a.hp){a.death=Math.max(0,a.death-dt);if(a.death&&!a.grounded)P.step(a,{},dt,s.geometry.platforms);continue;}
  if(!a.joined)a.anim+=dt;a.flash=Math.max(0,a.flash-dt);if(!a.joined&&Math.abs(p.x-a.x)<190){a.joined=true;s.recruited.add(a.id);emit(s,'checkpoint',{text:'¡La policía se une a ti!',keepPowers:true});}if(!a.joined)continue;const target=e.enemies.filter(n=>n.hp>0&&!n.invulnerable&&Math.abs(n.x-a.x)<530).sort((u,v)=>Math.abs(u.x-a.x)-Math.abs(v.x-a.x))[0],goal=p.x-65-i*40,dx=goal-a.x;a.facing=target?(target.x<a.x?-1:1):dx<0?-1:1;const blocked=s.geometry.platforms.some(pl=>pl.solid&&Math.abs(pl.x+pl.w/2-a.x)<pl.w/2+45&&pl.y<a.y);P.step(a,{left:dx< -30,right:dx>30,jumpPressed:blocked&&a.grounded},dt,s.geometry.platforms);pace(a,dt,20);a.shot=Math.max(0,a.shot-dt);if(target&&a.shot<=0){const x=a.x+a.facing*20,y=a.y-30,d=Math.atan2(target.y-target.h*.55-y,target.x-x);e.bullets.push({x,y,vx:Math.cos(d)*430,vy:Math.sin(d)*430,life:1.3,damage:.7,enemy:false,fromPolice:true});a.flash=.18;a.shot=1.1;emit(s,'streetSound',{name:'pistol',x:a.x,gain:.55});}}}
 function bossUpdate(s,p,e,dt){const b=s.boss;b.hit=Math.max(0,b.hit-dt);if(p.cloak>0&&b.hp>0)return;if(s.floor!==2||s.ending>=0)return;if(!b.active){if(p.x<260)return;b.active=true;b.age=0;emit(s,'boss');emit(s,'checkpoint',{text:'CHECK POINT · La última plaza'});}b.anim+=dt;
  if(b.hp<=0&&!b.invulnerable){if(b.stage===1){b.invulnerable=true;b.phase='retreat';b.age=0;b.y=FLOOR;b.flash=0;b.retreatX=b.x;b.targets=[];s.hazards=[];e.bullets=[];e.playerPools=[];e.enemies=[];e.dead=false;e.hp=Math.max(1,e.hp);emit(s,'phase',{text:'¡El Comandante huye hacia el robot!'});}else{s.ending=0;s.exit={x:p.x,y:p.y,facing:p.facing||1};Object.assign(p,{jetpack:false,heroFlight:false,rope:null,burrow:null,vx:0,vy:0});e.dead=false;e.hp=Math.max(1,e.hp);e.bullets=[];e.explosions=[];e.debris=[];e.playerPools=[];b.targets=[];s.hazards=[];s.enemies=[];if(!s.awarded.has(b.id)){s.awarded.add(b.id);emit(s,'points',{amount:15000,text:'Nueva York liberada'});}emit(s,'ending');return;}}
  if(b.invulnerable){b.age+=dt;e.invincible=Math.max(e.invincible,.1);if(b.phase==='retreat'){b.facing=1;b.vx=200;b.stride=(b.stride||0)+200*dt;b.x=Math.min(b.robotX-28,b.x+200*dt);if(b.x>=b.robotX-28){b.phase='climb';b.age=0;}}else if(b.phase==='climb'){b.y=FLOOR-175*clamp(b.age/1.6,0,1);if(b.age>=1.6){b.phase='cockpit';b.age=0;}}else if(b.phase==='cockpit'&&b.age>=1.8){Object.assign(b,{stage:2,phase:'robotArrival',age:0,x:b.robotX,y:FLOOR,w:168,h:238,hp:Boss.HP[1]*s.bossDifficulty,maxHp:Boss.HP[1]*s.bossDifficulty,cycle:0,facing:-1,invulnerable:false});emit(s,'phase',{text:'FASE 2 · TITÁN DE ACERO',titan:true});}return;}
  b.frozen=Math.max(0,b.frozen-dt);if(b.frozen>0)return;b.age+=dt*(b.sticky>0?.7:1)*(b.phase in Boss.ATTACKS?1:tune('bosses.speed'));
  // A media vida el Titán pierde blindaje y pilota sin cuidado: descansa la mitad y marca un punto más.
  if(b.stage===2&&!b.rage&&b.phase!=='robotArrival'&&b.hp<=b.maxHp/2){b.rage=true;emit(s,'rage');}
  // A media vida el Comandante pide apoyo aéreo y deja de guardar distancia.
  if(b.stage===1&&!b.fury&&b.hp<=b.maxHp/2){b.fury=true;emit(s,'fury');War.swarm(s,p,emit);}
  Boss.attack(s,p,e,dt,{emit,swarm:()=>War.swarm(s,p,emit)});Boss.hazards(s,p,e,dt);
 }
 const LOOT=[390,690,1690,2120,3060,3230,4090,4400,5400,5630,6490,6760];
 function makeDistrictLoot(floor,taken,savedTypes){
  const original=['health','ammo','fuel','star','health','ammo','fuel','star','health','ammo','health','fuel'];
  const valid=Array.isArray(savedTypes)&&savedTypes.length===original.length&&
   ['health','ammo','fuel','star'].every(type=>
    savedTypes.filter(t=>t===type).length===original.filter(t=>t===type).length);
  const types=valid?savedTypes:original.slice();
  if(!valid){
   // Collected positions in older saves keep their original rewards.
   const free=types.map((_,i)=>i).filter(i=>!taken.has(floor+'-'+i));
   for(let i=free.length-1;i>0;i--){
    const a=free[i],b=free[Math.floor(Math.random()*(i+1))];
    [types[a],types[b]]=[types[b],types[a]];
   }
  }
  return types.map((type,i)=>({id:floor+'-'+i,x:LOOT[i],y:FLOOR,type,amount:3,slot:[3,5,6][i%3]}));
 }
 function selectPickup(s,p){
  const items=s.districtLoot[s.floor]||[],left=cameraLeft(s.floor,p.x);
  // A skipped item at the edge of the screen must not block the next block when backtracking.
  const available=item=>!s.taken.has(item.id)&&Math.abs(p.x-item.x)<=420&&item.x>=left-32&&item.x<=left+960+32;
  if(items.includes(s.activePickup)&&available(s.activePickup))return;
  s.activePickup=null;
  for(const item of items){
   if(available(item)&&(!s.activePickup||Math.abs(p.x-item.x)<Math.abs(p.x-s.activePickup.x)))s.activePickup=item;
  }
 }
 function collectPickup(s,p,e){
  selectPickup(s,p);
  const item=s.activePickup;
  if(!item||Math.abs(p.x-item.x)>38||p.y<FLOOR-60)return;
  s.taken.add(item.id);
  s.activePickup=null;
  if(item.type==='star'){
   s.stars.add(item.id);emit(s,'points',{amount:400,text:'Estrella de la ciudad'});
  }else if(item.type==='health')e.hp=Math.min(e.maxHp,e.hp+Dano.heal.big);
  else if(item.type==='fuel')p.fuel=p.fuelMax;
  else{
   if(!e.inventory.owned.includes(item.slot))e.inventory.owned.push(item.slot);
   e.inventory.ammo[item.slot]=(e.inventory.ammo[item.slot]||0)+((common?require('./secrets'):root.ArcadeSecrets)?.ammo(item.slot===6?5:40)??(item.slot===6?5:40));
  }
  const message={health:'Botiquín · +'+Dano.heal.big+' de vida',fuel:'Gasolina recuperada',ammo:'Munición recogida',star:'Estrella recogida'};
  emit(s,'pickup',{text:message[item.type]});
 }
 // Lo que suena mientras el Titán se desploma.
 const collapseSounds=[[.12,'steelTear',.85],[1,'explosion',.75],[1.8,'debris',.66],[2.5,'explosion',.85],[3.15,'steelTear',.8],[4,'titanBlast',1],[4.9,'debris',.72]];
 function update(s,p,e,input,dt){s.events=s.streetSounds.splice(0);dt=clamp(dt,0,.05);s.time+=dt;if(s.ending<0&&!e.dead&&s.intro>=INTRO)s.elapsed+=dt;Cars.tick([...s.vehicleDamage.values()],dt);for(const bar of s.barriers){bar.shake=Math.max(0,(bar.shake||0)-dt);if(!bar.hp)bar.fall=Math.min(1,bar.fall+dt);}s.hunter=p;updateVehicles(s,e);s.debris=s.debris.filter(f=>(f.age+=dt)<1);
  if(s.ending>=0){s.boss.hit=Math.max(0,s.boss.hit-dt);const previous=s.ending;s.ending+=dt;updateCamera(s,p);
   for(const a of s.allies){a.flash=Math.max(0,a.flash-dt);a.hit=Math.max(0,a.hit-dt);a.death=Math.max(0,a.death-dt);a.vx=0;}
   for(const [at,name,gain] of collapseSounds)if(previous<at&&s.ending>=at)emit(s,'collapseSound',{name,gain});
   if(s.ending>=ENDING&&!s.complete){s.complete=true;emit(s,'complete');}return s.events;}
  if(s.intro<INTRO){
   // La entrada mueve al propio cazador: termina en el punto donde empieza el control.
   s.intro=Math.min(INTRO,s.intro+dt);const cut=Stage.intro(s.intro,s.x,cameraLeft(s.floor,s.x));
   Object.assign(p,{x:cut.hero.x,y:cut.hero.y,vx:0,vy:cut.hero.vy,facing:1,grounded:cut.hero.grounded});Object.assign(s.camera,cut.camera);
   if(cut.done)land(s,p);
   return s.events;
  }
  if(s.travel>=0){const old=s.travel;s.travel+=dt;p.vx=p.vy=0;if(old<SWITCH&&s.travel>=SWITCH){s.floor++;s.checkpoint=s.floor;s.checkpointX=140;s.x=140;s.y=FLOOR;s.trafficWait=2;War.clear(s);s.enemies=s.crossing?.next.enemies||soldiers(s.floor,s.awarded,s.difficulty);s.allies=s.crossing?.next.allies||makeAllies(s.floor,s.recruited,s.streetHealth);configure(s,p,e);emit(s,'checkpoint',{text:'CHECK POINT · '+names[s.floor]});}if(s.travel>=TRAVEL){s.travel=-1;s.crossing=null;}return s.events;}
  for(const n of s.enemies)if(n.hp<=0&&!s.awarded.has(n.id)){s.awarded.add(n.id);emit(s,'points',{amount:n.kind==='armored'?1500:n.kind==='drone'?150:180,text:n.kind==='armored'?'Blindado destruido':n.kind==='drone'?'Dron derribado':'Soldado neutralizado'});}
  if(s.floor<2){for(const x of checkpoints)if(p.x>x&&s.checkpointX<x){s.checkpointX=x;emit(s,'checkpoint',{text:'CHECK POINT · Puesto policial',keepPowers:true});}collectPickup(s,p,e);}
  bossUpdate(s,p,e,dt);e.enemies=s.floor===2&&s.boss.active&&!s.boss.invulnerable&&s.boss.phase!=='arrival'&&s.boss.phase!=='robotArrival'?[s.boss,...s.enemies]:s.enemies;
  if(s.ending<0){War.update(s,p,e,dt,emit);for(const x of s.carBlasts.splice(0))War.burst(s,x,p,e,emit,{radius:110,foe:5,self:Dano.foe.strike});traffic(s,p,e,dt);allies(s,p,e,dt);}if(s.floor===2&&s.boss.active&&!s.boss.invulnerable){s.supplyAge+=dt;if(s.supplyAge>10){s.supplyAge=0;const slot=Math.random()<.5?3:5;Arsenal.grantAmmo(e.inventory,slot,35);emit(s,'pickup',{text:'La policía te entrega munición'});}}return s.events;
 }
 function snapshot(s,p){const departing=s.travel>=0&&s.travel<SWITCH,scene=s.intro<INTRO,at=s.ending>=0&&s.exit?s.exit:p;return{floor:s.floor,elapsed:s.elapsed,bossX:s.boss.x,streetHealth:{...s.streetHealth},trafficTime:s.time,vehicleDamage:Object.fromEntries([...s.vehicleDamage].map(([key,d])=>[key,{hp:d.hp,clock:d.clock,stamp:d.stamp}])),x:departing?widths[s.floor]-200:scene?s.x:at.x,y:departing||scene||s.ending>=0?FLOOR:p.y,checkpointX:s.checkpointX,started:s.intro>=INTRO,ending:s.ending>=0,endingTime:s.ending,complete:s.complete,broken:[...s.broken],awarded:[...s.awarded],taken:[...s.taken],pickupTypes:s.districtLoot.map(items=>items.map(item=>item.type)),activePickupId:s.activePickup?.id||null,stars:[...s.stars],recruited:[...s.recruited]};}
 function retry(s){return create({...snapshot(s,{x:s.checkpointX,y:FLOOR}),x:s.checkpointX,y:FLOOR,ending:false,complete:false,started:true},s.difficulty,s.bossDifficulty);}
 // Cambio de dificultad o de balance a media partida: cada uno conserva su fracción de vida.
 function rescale(s,health,bossHealth=health){
  const fit=(n,ratio)=>{n.hp*=ratio;n.maxHp*=ratio;};
  for(const n of new Set([...s.enemies,...(s.crossing?.old.enemies||[]),...(s.crossing?.next.enemies||[])]))fit(n,health/s.difficulty);
  fit(s.boss,bossHealth/s.bossDifficulty);s.difficulty=health;s.bossDifficulty=bossHealth;return s;
 }
 function land(s,p){Object.assign(p,{x:s.x,y:s.y,vx:0,vy:0,grounded:s.y===FLOOR,ground:s.y===FLOOR?s.geometry.platforms[0]:null,fallPeak:s.y});updateCamera(s,p);}
 function skipIntro(s,p){if(s.intro<INTRO){s.intro=INTRO;if(p)land(s,p);}return s;}
 function tally(s){return{fallen:[...s.awarded].filter(id=>/^ny-\d-\d+$/.test(id)).length,total:TROOPS*2,stars:s.stars.size,starTotal:STARS,allies:s.allies.filter(a=>a.joined&&a.hp>0).length,seconds:s.elapsed};}
 const api={FENCE,ORDERS:Boss.ORDERS,LANES,PERIOD,CANOPIES,PERCHED,LOOT,TROOPS,avenues,patrolPositions,RANGE,seams,INTRO,ENDING,TRAVEL,SWITCH,STARS,LANE_SHELL,PATROL_SHELL,atExit,muzzle:Boss.muzzle,rescale,skipIntro,tally,panorama,districts,create,configure,update,interact,snapshot,retry,geometry,updateCamera,blockWidth,widths,names,FLOOR,enemyUpdate,trafficAt,crossings,posts,checkpoints};if(common)module.exports=api;else root.ArcadeNewYorkWorld=api;
})(typeof window!=='undefined'?window:globalThis);
