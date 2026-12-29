(function(root){
 'use strict';const Dano=typeof module!=='undefined'&&module.exports?require('./dano.js'):root.ArcadeDamage;
 const common=typeof module!=='undefined'&&module.exports;
 const Z=common?require('./cemetery-zombies'):root.ArcadeCemeteryZombies,B=common?require('./cemetery-bat'):root.ArcadeCemeteryBat;
 const FLOOR=620,PLINTH=96,HOME=2180,LEFT=180,RIGHT=2350,ZOMBIE_HEIGHT=250*321/370;
 const durations={descend:3.6,sword:1.45,stomp:1.9,rock:2.3,toss:2.75,wall:2.35,crack:4.8,roar:2.6,vomit:2.7,leap:2.05,claw:1.35,crown:2.5,bones:1.75,rain:2.6,death:3.8};
 // Ritmo de cada fase: paso, espera entre ataques y espera cuando ya le queda menos de la mitad de la vida.
 const PACE={1:{walk:58,wait:.6,rage:.32},2:{walk:92,wait:.32,rage:.12}};
 // De lejos y de cerca encadena ataques distintos, siempre en el mismo orden: se pueden aprender.
 const PLAN={1:{near:['sword','stomp','wall','sword','toss'],far:['rock','wall','toss','rock','stomp']},2:{near:['claw','bones','crown','leap','rain','vomit'],far:['crown','rain','leap','bones','vomit','crown']}};
 const SWORD_REACH=300,BOULDER=46,SLAB={w:62,h:88},CATCH=2.02;
 const LIFE=[0,180,240];
 const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
 function enter(k,phase){k.phase=phase;k.age=0;k.fired=false;k.active=phase!=='dormant'&&phase!=='defeated';}
 function create(saved={},healthScale=1){
  const stage=saved.stage===2?2:1,maxHp=Math.round(LIFE[stage]*healthScale),defeated=!!saved.defeated;
  const phase=defeated?'defeated':['crack','roar','descend','death'].includes(saved.phase)?saved.phase:saved.active?'walk':'dormant';
  const k={kind:'king',id:'mausoleum',stage,healthScale,maxHp,hp:Number.isFinite(saved.hp)?clamp(saved.hp,0,maxHp):maxHp,x:Number.isFinite(saved.x)?clamp(saved.x,LEFT,RIGHT):HOME,y:FLOOR,w:105,h:stage===2?ZOMBIE_HEIGHT:250,facing:-1,phase,age:0,anim:0,cycle:0,cooldown:1.6,active:phase!=='dormant'&&!defeated,defeated,hit:0,frozen:0,rocks:[],waves:[],fluid:[],pools:[],chips:[],shards:[],blades:[],walls:[],crown:null,spikes:[],drops:[],quake:null,splashes:[],shake:0,events:[],sequence:0};
  if(phase==='dormant'||phase==='descend'){k.x=HOME;k.y=FLOOR-PLINTH;}
  if(defeated)k.hp=0;
  if(k.hp<=0&&!defeated&&phase!=='crack'&&phase!=='death')enter(k,stage===1?'crack':'death');
  return k;
 }
 function snapshot(k){return{stage:k.stage,hp:k.hp,x:k.x,phase:k.phase,active:k.active,defeated:k.defeated};}
 function rescale(k,scale){const ratio=k.maxHp?k.hp/k.maxHp:0;k.healthScale=scale;k.maxHp=Math.round(LIFE[k.stage]*scale);k.hp=k.maxHp*ratio;}
 function targetable(k){return !!k&&k.active&&k.hp>0&&!['descend','crack','roar','death','defeated'].includes(k.phase);}
 function box(k){return{x:k.x-k.w/2,y:k.y-k.h,w:k.w,h:k.h,thickness:k.h};}
 function clearHazards(k){k.rocks=[];k.waves=[];k.fluid=[];k.pools=[];k.shards=[];k.walls=[];k.crown=null;k.spikes=[];k.drops=[];k.quake=null;}
 function damage(k,amount){if(!targetable(k)||!(amount>0))return false;k.hp=Math.max(0,k.hp-amount);k.hit=.18;if(k.hp<=0){enter(k,k.stage===1?'crack':'death');k.frozen=0;clearHazards(k);k.events.push('wolfHurt');}return true;}
 function supportY(k,x,platforms){let y=FLOOR;for(const s of platforms)if(s.solid&&x+k.w/2>s.x&&x-k.w/2<s.x+s.w)y=Math.min(y,s.y);return y;}
 function interiorEnemies(defeated=[]){
  const zombies=Z.create().slice(0,6).map((n,i)=>Object.assign(n,{id:300+i,x:[320,680,1200,1620,1810,1930][i],homeX:[320,680,1200,1620,1810,1930][i],y:FLOOR,homeY:FLOOR,spawnType:'sleep',variant:i%3,hp:defeated.includes(300+i)?0:3,phase:'dormant'}));
  const L=common?require('./level-two'):root.ArcadeLevelTwo;const bats=L.scaffolds().flatMap(s=>s.roosts.map((roost,side)=>{const n=B.create([],0),id=320+s.id*2+side,x=roost.x,y=roost.y+10;return Object.assign(n,{id,x,y,home:{x,y},treeIndex:null,wallRoost:true,roostSide:roost.side,scaffold:s.id,wakeRadius:300,wakeWidth:230,hp:defeated.includes(id)?0:1});}));
  return [...zombies,...bats];
 }
 function chips(k,count=8){for(let i=0;i<count;i++)k.chips.push({x:k.x+(i%5-2)*24,y:k.y-35-(i%4)*50,vx:(i%2?1:-1)*(35+i*9),vy:-85-i*7,angle:i*.9,spin:(i%2?1:-1)*2,life:3,size:7+i%4*3});}
 function wave(k,r=210){k.waves.push({x:k.x,age:0,r,max:r,hit:false});k.shake=1;k.events.push('explosion');chips(k,6);}
 function horizontalHit(k,p,range,height,hurt,damage=Dano.foe.kingClaw){if((p.x-k.x)*k.facing>=-30&&Math.abs(p.x-k.x)<range&&p.y>k.y-height&&p.y-(p.h||46)<k.y+10)hurt(k.x,damage);}
 function beginAttack(k,phase,p){enter(k,phase);k.facing=Math.sign(p.x-k.x)||k.facing;k.targetX=clamp(p.x,LEFT,RIGHT);k.startX=k.x;k.streamClock=0;k.spitAim=phase==='vomit'&&(p.y<FLOOR-130||Math.abs(p.x-k.x)>370)?{x:p.x,y:p.y-(p.h||46)/2}:null;k.throwAt={x:p.x,y:p.y-(p.h||46)*.5};if(phase==='rock')k.rocks.push({target:p.x,targetY:p.y<FLOOR-110?p.y-(p.h||46)/2:FLOOR,age:0,warning:true,hit:false});}
 function addPool(k,x){x=clamp(x,LEFT-100,RIGHT+100);const pool=k.pools.find(a=>Math.abs(a.x-x)<65);if(pool){pool.life=5;pool.r=Math.min(68,pool.r+2);}else k.pools.push({x,r:32,life:5,age:0});if(k.pools.length>12)k.pools.shift();}
 /** Dónde lleva la corona: de ahí sale y ahí vuelve. */
 function crownHead(k){return{x:k.x+k.facing*30,y:k.y-206};}
 function mouth(k){const scale=ZOMBIE_HEIGHT/250;return{x:k.x+k.facing*(k.age<1.25?55:60)*scale,y:k.y-(k.age<1.25?158:153)*scale};}
 function updateHazards(k,p,dt,hurt,platforms=[]){
  for(const r of k.rocks){r.age+=dt;if(r.warning||r.landed)continue;const t=(r.age-r.launchAge)/r.flight,ty=r.targetY??FLOOR;r.x=r.sx+(r.target-r.sx)*t;r.y=r.sy+(ty-r.sy)*t-600*t*(1-t);
   if(!r.hit&&Math.abs(p.x-r.x)<BOULDER+6&&p.y>r.y-BOULDER+6&&p.y-(p.h||46)<r.y+BOULDER-6){r.hit=true;hurt(r.x,Dano.foe.kingRock);}
   if((r.hit||r.y>=FLOOR)&&!r.landed){r.landed=true;r.impactAge=r.age;k.events.push('explosion');k.shake=.65;if(!r.hit&&Math.abs(p.x-r.x)<84&&p.y>FLOOR-35){r.hit=true;hurt(r.target,Dano.foe.kingRock);}for(const side of [-1,1])k.shards.push({x:r.x+side*20,y:r.y-16,vx:side*(150+60*(k.sequence%2)),vy:-230,age:0,bounces:0,hit:false});for(let i=0;i<7;i++)k.chips.push({x:r.x,y:r.y-12,vx:(i-3)*35,vy:-100-i%3*35,angle:i,spin:3,life:1.5,size:8+i%3*3});}
  }k.rocks=k.rocks.filter(r=>!r.landed||r.age-r.impactAge<.35);
  // Los trozos de la piedra botan dos veces por el suelo antes de deshacerse.
  for(const s of k.shards){s.age+=dt;s.vy+=720*dt;s.x+=s.vx*dt;s.y+=s.vy*dt;if(s.y>FLOOR-10&&s.vy>0){s.y=FLOOR-10;s.vy*=-.55;s.bounces++;k.events.push('debris');}
   if(!s.hit&&Math.abs(p.x-s.x)<22&&p.y>s.y-14&&p.y-(p.h||46)<s.y+14){s.hit=true;hurt(s.x,Dano.foe.kingShard);}}
  k.shards=k.shards.filter(s=>s.bounces<3&&s.x>LEFT-160&&s.x<RIGHT+60);
  // Temblor: todo el que pise el suelo lo nota. Se evita en el aire.
  if(k.quake){const q=k.quake;q.age+=dt;if(!q.hit&&q.age<.34&&p.grounded&&p.y>FLOOR-6){q.hit=true;hurt(k.x,Dano.foe.kingQuake);}if(q.age>.95)k.quake=null;}
  // La espada vuela girando, se clava y se queda donde cayó.
  for(const b of k.blades){b.age+=dt;if(b.stuck){b.settle=(b.settle||0)+dt;continue;}
   b.x+=b.vx*dt;b.y+=b.vy*dt;b.vy+=b.fall*dt;b.angle+=b.spin*dt;
   if(!b.hit&&Math.abs(p.x-b.x)<44&&p.y>b.y-40&&p.y-(p.h||46)<b.y+40){b.hit=true;hurt(b.x,Dano.foe.kingBlade);}
   if(b.y>=FLOOR-44||b.x<LEFT-130||b.x>RIGHT+90){b.x=clamp(b.x,LEFT-130,RIGHT+90);b.stuck=true;b.y=FLOOR;b.lean=(Math.sign(b.vx)||1)*(.16+.1*(k.blades.length%3));b.settle=0;k.shake=.5;k.events.push('bladeStuck');for(let i=0;i<6;i++)k.chips.push({x:b.x,y:FLOOR-8,vx:(i-2.5)*42,vy:-90-i%3*30,angle:i,spin:3,life:1.3,size:6+i%3*2});}}
  while(k.blades.filter(b=>b.stuck).length>4)k.blades.splice(k.blades.findIndex(b=>b.stuck),1);
  // Losa: sale del suelo y después corre hacia el cazador hasta partirse.
  for(const w of k.walls){w.age+=dt;w.rise=Math.min(1,w.age/.55);if(w.launch!==null&&w.age>=w.launch){if(!w.sent){w.sent=true;k.events.push('wallThrow');}w.speed=Math.min(430,(w.speed||60)+760*dt);w.x+=w.dir*w.speed*dt;w.dust=(w.dust||0)+dt;}
   const top=FLOOR-SLAB.h*w.rise;if(!w.hit&&Math.abs(p.x-w.x)<SLAB.w*.42+(p.w||24)/2&&p.y>top+8&&p.y-(p.h||46)<FLOOR){w.hit=true;hurt(w.x-w.dir*30,Dano.foe.kingWall);}
   const stop=w.sent&&platforms.some(q=>q.solid&&q.kind!=='ground'&&q.y<FLOOR-20&&w.x+w.dir*24>q.x&&w.x+w.dir*24<q.x+q.w);
   if(w.hit||stop||w.x<LEFT-140||w.x>RIGHT+90){w.gone=true;k.shake=.7;k.events.push('explosion');for(let i=0;i<16;i++)k.chips.push({x:w.x+(i%4-1.5)*14,y:FLOOR-10-Math.floor(i/4)*22,vx:w.dir*(60+i*9)*(i%3?1:-.4),vy:-110-(i*37)%120,angle:i,spin:i%2?4:-4,life:1.9,size:9+i%4*4});}}
  k.walls=k.walls.filter(w=>!w.gone);
  // Corona: va, gira un instante al fondo y vuelve a su dueño.
  if(k.crown){const c=k.crown;c.age+=dt;const u=c.age/(CATCH-.82),head=crownHead(k);c.px=c.x;c.py=c.y;
   if(u>=1){k.crown=null;}else{const out=Math.sin(u*Math.PI),lift=Math.sin(u*Math.PI*2);c.x=c.fromX+(c.toX-c.fromX)*out+(head.x-c.fromX)*u*u*(1-out);c.y=c.fromY+(c.toY-c.fromY)*out+(head.y-c.fromY)*u*u*(1-out)+lift*c.sway;
    if(c.wait>0)c.wait-=dt;else if(Math.abs(p.x-c.x)<36&&p.y>c.y-20&&p.y-(p.h||46)<c.y+20){c.wait=.7;hurt(c.x,Dano.foe.kingCrown);}}}
  // Huesos: el suelo se agrieta, brotan y se hunden. Avanzan en fila desde el rey.
  for(const s of k.spikes){s.age+=dt;if(s.age<0)continue;if(!s.up&&s.age>=.42){s.up=true;k.events.push('boneSpike');k.shake=Math.max(k.shake,.3);}
   s.rise=s.age<.42?0:s.age<.52?(s.age-.42)/.1:s.age<.95?1:Math.max(0,1-(s.age-.95)/.3);
   if(!s.hit&&s.rise>.5&&Math.abs(p.x-s.x)<34&&p.y>FLOOR-74*s.rise){s.hit=true;hurt(s.x,Dano.foe.kingBone);}}
  k.spikes=k.spikes.filter(s=>s.age<1.26);
  // Lluvia de plasma: cada gota deja ver antes su sombra en el suelo.
  for(const d of k.drops){d.age+=dt;if(d.age<d.at)continue;d.y+=d.speed*dt;d.speed+=260*dt;if(!d.hit&&Math.abs(p.x-d.x)<21&&p.y>d.y-14&&p.y-(p.h||46)<d.y+14){d.hit=true;hurt(d.x,Dano.foe.kingRain);}if(d.hit||d.y>=FLOOR-6){d.done=true;if(!d.hit&&d.pool)addPool(k,d.x);k.splashes.push({x:d.x,y:Math.min(FLOOR,d.y),age:0});}}
  k.drops=k.drops.filter(d=>!d.done);for(const s of k.splashes)s.age+=dt;k.splashes=k.splashes.filter(s=>s.age<.4);
  for(const w of k.waves){w.age+=dt;const radius=w.max*Math.min(1,w.age/.7);if(!w.hit&&Math.abs(Math.abs(p.x-w.x)-radius)<27&&p.y>FLOOR-20&&p.y-(p.h||46)<FLOOR+5){w.hit=true;hurt(w.x,Dano.foe.kingWave);}}k.waves=k.waves.filter(w=>w.age<.9);
  for(const d of k.fluid){const oldX=d.x,oldY=d.y;d.life-=dt;d.vy+=650*dt;d.x+=d.vx*dt;d.y+=d.vy*dt;d.px=oldX;d.py=oldY;if(d.y>=FLOOR-2){addPool(k,d.x);d.life=0;}else if(Math.abs(d.x-p.x)<16&&d.y>p.y-(p.h||46)&&d.y<p.y){hurt(d.x,Dano.foe.kingFluid);d.life=0;}}
  k.fluid=k.fluid.filter(d=>d.life>0);
  for(const a of k.pools){a.life-=dt;a.age+=dt;if(a.life>.35&&Math.abs(p.x-a.x)<a.r+10&&p.y>FLOOR-8&&p.y-(p.h||46)<FLOOR+6)hurt(a.x,Dano.foe.kingPool);}k.pools=k.pools.filter(a=>a.life>0);
  for(const d of k.chips){d.life-=dt;d.vy+=650*dt;d.x+=d.vx*dt;d.y+=d.vy*dt;d.angle+=d.spin*dt;if(d.y>FLOOR-d.size/2){d.y=FLOOR-d.size/2;d.vy=0;d.vx*=.9;d.spin=0;}}k.chips=k.chips.filter(d=>d.life>0);
 }
 function update(k,p,dt,hurt=()=>{},enemies=[],platforms=[]){
  if(!k)return;k.events.length=0;k.hit=Math.max(0,k.hit-dt);if(p.cloak>0&&k.hp>0)return;
  k.anim+=dt;k.shake=Math.max(0,k.shake-dt*2);
  if(k.defeated)return;
  // Recover interrupted/old zero-health states before freeze or attack logic can stall them.
  if(k.hp<=0&&!['crack','death','defeated'].includes(k.phase)){enter(k,k.stage===1?'crack':'death');k.frozen=0;clearHazards(k);}
  // Vivo se apoya con todo el cuerpo; al morir solo lo sostiene lo que tiene debajo:
  // si cae junto a un andamio llega al suelo en vez de quedar tendido en el aire.
  k.floorY=supportY(k.phase==='death'?{w:2}:k,k.x,platforms);
  if(!['dormant','descend','leap'].includes(k.phase)){
   if(k.y<k.floorY){
    k.fallSpeed=(k.fallSpeed||0)+820*dt;
    k.y=Math.min(k.floorY,k.y+k.fallSpeed*dt);
   }else k.y=k.floorY;
   if(k.y===k.floorY)k.fallSpeed=0;
  }
  updateHazards(k,p,dt,hurt,platforms);
  if(k.phase==='dormant'){
   // Nearby sleepers also count: they can wake on the same step as the player arrives.
   const zombiesNearby=enemies.some(n=>n.kind==='zombie'&&n.hp>0&&Math.abs(n.y-FLOOR)<400&&(Math.abs(n.x-p.x)<650||Math.abs(n.x-HOME)<650));
   if(Math.abs(p.x-HOME)<=300&&Math.abs(p.y-FLOOR)<180&&!zombiesNearby){enter(k,'descend');k.events.push('debris');}return;
  }
  if(k.frozen>0&&targetable(k)){k.frozen=Math.max(0,k.frozen-dt);return;}
  const before=k.age;k.age+=dt;
  if(k.phase==='descend'){const t=clamp((k.age-.9)/1.7,0,1),smooth=t*t*(3-2*t);k.x=HOME-180*smooth;k.y=FLOOR-PLINTH+PLINTH*smooth-Math.sin(Math.PI*t)*22;if(before<2.6&&k.age>=2.6){chips(k,12);k.shake=1;k.events.push('explosion');}if(k.age>=durations.descend){k.y=FLOOR;enter(k,'walk');k.cooldown=1.5;}return;}
  if(k.phase==='crack'){if(Math.floor(k.age*5)>Math.floor(before*5)&&k.age>.8){chips(k,3);k.events.push('debris');}k.shake=.15+Math.sin(k.age*13)**2*.2;if(k.age>=durations.crack){k.stage=2;k.h=ZOMBIE_HEIGHT;k.maxHp=Math.round(LIFE[2]*k.healthScale);k.hp=k.maxHp;enter(k,'roar');k.events.push('zombieRoar');}return;}
  if(k.phase==='roar'){if(k.age>=durations.roar){enter(k,'walk');k.cycle=5/6;k.cooldown=1.2;}return;}
  if(k.phase==='death'){if(before<.2&&k.age>=.2)k.events.push('wolfDeath');if(k.age>=durations.death){enter(k,'defeated');k.defeated=true;k.active=false;clearHazards(k);}return;}
  if(k.phase==='walk'){
   k.cooldown=Math.max(0,k.cooldown-dt);const dx=p.x-k.x;k.facing=Math.sign(dx)||k.facing;const pace=PACE[k.stage],rage=k.hp<k.maxHp*.5,speed=pace.walk*(rage?1.25:1);
   if(Math.abs(dx)>135){
    const nextX=clamp(k.x+k.facing*speed*dt,LEFT,RIGHT),nextY=supportY(k,nextX,platforms);
    if(nextY<k.y-2){beginAttack(k,'leap',p);k.targetX=clamp(nextX+k.facing*360,LEFT,RIGHT);k.startY=k.y;k.targetY=supportY(k,k.targetX,platforms);return;}
    if(k.y===nextY)k.cycle+=Math.abs(nextX-k.x)/110;
    k.x=nextX;k.floorY=nextY;
   }
   if(k.y<k.floorY)return;
   if(k.cooldown<=0){const high=p.y<FLOOR-(k.stage===1?140:130),list=PLAN[k.stage][high||Math.abs(dx)>(k.stage===1?330:370)?'far':'near'];let phase=list[k.sequence%list.length];
    // A quien se sube a un andamio no le llega nada que corra por el suelo.
    if(high&&['wall','stomp','bones'].includes(phase))phase=k.stage===1?(k.sequence%2?'toss':'rock'):(k.sequence%2?'crown':'rain');
    k.sequence++;beginAttack(k,phase,p);if(phase==='leap'){k.startY=k.y;k.targetY=supportY(k,k.targetX,platforms);}}return;
  }
  if(k.phase==='sword'&&before<.7&&k.age>=.7){horizontalHit(k,p,SWORD_REACH,175,hurt,Dano.foe.kingSword);k.events.push('axe');k.events.push('bladeStuck');k.shake=Math.max(k.shake,.45);for(let i=0;i<8;i++)k.chips.push({x:k.x+k.facing*(110+i*24),y:FLOOR-6,vx:k.facing*(30+i*8),vy:-80-(i%3)*45,angle:i,spin:3,life:1.2,size:5+i%3*2});}
  if(k.phase==='claw'&&before<.62&&k.age>=.62){horizontalHit(k,p,185,165,hurt,Dano.foe.kingClaw);k.events.push('claw');}
  if(k.phase==='stomp'&&before<.98&&k.age>=.98){k.quake={x:k.x,age:0,hit:false};k.shake=1.5;k.events.push('stoneQuake');chips(k,10);for(let i=0;i<9;i++)k.chips.push({x:LEFT-80+i*290+(i*53)%90,y:60+(i*37)%80,vx:0,vy:20+(i*29)%60,angle:i,spin:2,life:2.6,size:7+i%3*3});}
  if(k.phase==='toss'){
   if(before<.95&&k.age>=.95){const fromX=k.x+k.facing*70,fromY=k.y-150,dx=k.throwAt.x-fromX,flight=clamp(Math.abs(dx)/620,.28,1.5),dy=k.throwAt.y-fromY;k.blades.push({x:fromX,y:fromY,vx:dx/flight,vy:dy/flight-60*flight,fall:120,angle:0,spin:k.facing*15,age:0,hit:false,stuck:false});k.events.push('bladeThrow');}
   if(before<2.02&&k.age>=2.02){k.events.push('bladeDraw');k.shake=Math.max(k.shake,.4);for(let i=0;i<7;i++)k.chips.push({x:k.x+k.facing*28,y:FLOOR-6,vx:(i-3)*30,vy:-120-i%3*30,angle:i,spin:3,life:1.2,size:6+i%3*2});}
  }
  if(k.phase==='wall'){
   if(before<.62&&k.age>=.62){const x=clamp(k.x+k.facing*130,LEFT-60,RIGHT+60);k.walls.push({x,dir:k.facing,age:0,launch:null,rise:0,hit:false});k.events.push('wallRise');k.shake=.6;}
   if(before<1.45&&k.age>=1.45){const w=k.walls[k.walls.length-1];if(w&&w.launch===null){w.launch=w.age;w.dir=Math.sign(p.x-w.x)||w.dir;}k.shake=.6;}
  }
  if(k.phase==='crown'&&before<.82&&k.age>=.82){const head=crownHead(k),reach=clamp(Math.abs(k.throwAt.x-k.x)+150,320,760),low=k.sequence%2;k.crown={fromX:k.x+k.facing*70,fromY:head.y+40,x:head.x,y:head.y,toX:k.x+k.facing*reach,toY:clamp(k.throwAt.y,FLOOR-330,FLOOR-24),sway:low?-34:34,age:0,wait:0};k.events.push('crownSpin');}
  if(k.phase==='bones'&&before<.55&&k.age>=.55){
   // Tres filas que se cruzan: entre mata y mata siempre cabe el cazador.
   const count=9,gap=112,offset=(k.sequence%3)*30;for(let i=0;i<count;i++){const x=k.x+k.facing*(120+offset+i*gap);if(x>LEFT-130&&x<RIGHT+80)k.spikes.push({x,age:-i*.09,kind:i%3,hit:false,rise:0});}
   if(k.hp<k.maxHp*.5)for(let i=0;i<3;i++){const x=k.throwAt.x+(i-1)*150;if(x>LEFT-130&&x<RIGHT+80&&k.spikes.every(s=>Math.abs(s.x-x)>60))k.spikes.push({x,age:-1.05-i*.06,kind:(i+1)%3,hit:false,rise:0});}
   k.events.push('wallRise');k.shake=.5;
  }
  if(k.phase==='rain'&&before<.9&&k.age>=.9){
   const n=k.hp<k.maxHp*.5?19:14;for(let i=0;i<n;i++){const spread=((i*137)%n)/n-.5,x=clamp(k.throwAt.x+spread*860,LEFT-120,RIGHT+80);k.drops.push({x,y:FLOOR-640-(i%3)*40,at:.45+i*.12,age:0,speed:470,hit:false,pool:i%3===0,kind:i%3});}
   k.events.push('plasmaGeyser');
  }
  if(k.phase==='rock'&&before<1.05&&k.age>=1.05){for(const r of k.rocks)if(r.warning){r.warning=false;r.launchAge=r.age;r.flight=1.1;r.sx=k.x+k.facing*65;r.sy=k.y-195;r.x=r.sx;r.y=r.sy;}k.events.push('debris');}
  if(k.phase==='vomit'&&k.age>=.75&&k.age<2.05){k.streamClock+=dt;while(k.streamClock>=.025){k.streamClock-=.025;const spread=Math.sin(k.anim*19),{x,y}=mouth(k);const aim=k.spitAim,flight=aim?clamp(Math.hypot(aim.x-x,aim.y-y)/510,.5,2.6):0;
    k.fluid.push({x,y,px:x,py:y,vx:aim?(aim.x-x)/flight+spread*9:k.facing*(210+spread*65),vy:aim?(aim.y-y)/flight-325*flight+spread*8:65+spread*35,life:flight+1.5,r:4+(Math.floor(k.anim*40)%3)});}if(before<.75)k.events.push('plasma');}
  if(k.phase==='leap'){const t=clamp((k.age-.5)/.95,0,1);k.x=k.startX+(k.targetX-k.startX)*t;k.y=(k.startY??FLOOR)+((k.targetY??FLOOR)-(k.startY??FLOOR))*t-Math.sin(t*Math.PI)*190;if(before<1.45&&k.age>=1.45){k.y=k.targetY??FLOOR;wave(k,230);}}
  if(k.age>=durations[k.phase]){k.y=supportY(k,k.x,platforms);enter(k,'walk');const pace=PACE[k.stage];k.cooldown=k.hp<k.maxHp*.5?pace.rage:pace.wait;}
 }
 const FILMS={
  // Alza la espada, la arroja con todo el brazo, se agacha y arranca otra del suelo.
  toss:[[.16,2,0],[.42,2,1],[.95,2,2],[1.3,4,4],[1.5,3,3],[1.95,3,4],[2.12,0,3],[2.35,0,2],[2.75,1,0]],
  // Hunde las manos, levanta la losa y la empuja.
  wall:[[.2,3,3],[.8,3,4],[1.05,0,4],[1.42,3,5],[1.8,4,4],[2.1,4,5],[2.35,1,0]],
  // Se arranca la corona con la zarpa, la lanza a cabeza descubierta y la recoge al vuelo.
  crown:[[.22,3,0],[.82,6,1],[1.06,6,2],[1.35,6,4],[1.75,5,5],[CATCH,6,1],[2.2,3,4],[2.5,3,5]],
  bones:[[.2,1,0],[.38,2,1],[.55,2,0],[.8,1,2],[1.35,1,4],[1.75,1,5]],
  rain:[[.3,1,0],[.6,1,5],[.9,1,1],[1.9,1,1],[2.2,1,2],[2.6,1,5]]
 };
 function pose(k){
  const t=clamp(k.age/(durations[k.phase]||1),0,.999),six=Math.floor(t*6);
  if(k.phase==='dormant')return{sheet:'kingStone',row:0,frame:0};
  if(k.phase==='descend')return{sheet:'kingStone',row:0,frame:k.age<.55?0:k.age<.9?1:k.age<1.35?2:k.age<1.75?3:k.age<2.6?4:5};
  if(k.phase==='crack')return{sheet:'kingTransform',row:0,frame:six};
  if(k.phase==='roar')return{sheet:'kingTransform',row:1,frame:k.age<.4?0:k.age<.75?1:k.age<1.1?2:k.age<1.45?3:k.age<2.15?4:5};
  if(k.phase==='defeated'||k.phase==='death')return{sheet:'kingZombie',row:4,frame:k.defeated?5:six};
  if(k.stage===1&&k.phase==='leap')return{sheet:'kingStone',row:3,frame:six};
  // Cuadros de cada ataque: [hasta qué segundo, fila, cuadro]. Las dos fases reparten sus tiras a su ritmo.
  const film=FILMS[k.phase];if(film){const q=film.find(f=>k.age<f[0])||film[film.length-1];return{sheet:k.stage===1?'kingStone':'kingZombie',row:q[1],frame:q[2]};}
  const sheet=k.stage===1?'kingStone':'kingZombie';
  if(k.phase==='walk')return{sheet,row:k.stage===1?1:0,frame:Math.floor(k.cycle*6)%6};
  const row={sword:2,stomp:3,rock:4,vomit:1,leap:2,claw:3}[k.phase];
  let frame=six;
  if(k.phase==='vomit')frame=k.age<.25?0:k.age<.5?1:k.age<.75?2:k.age<1.1?3:k.age<2.05?4:5;
  if(k.phase==='rock')frame=k.age<.2?0:k.age<.4?1:k.age<.7?2:k.age<1.05?3:k.age<1.35?4:5;
  if(k.phase==='leap')frame=k.age<.25?0:k.age<.5?1:k.age<1?2:k.age<1.45?3:k.age<1.75?4:5;
  return{sheet,row,frame};
 }
 // Transparent atlas cells are trimmed once, then share a row floor and body scale.
 function prepareAtlas(image,rows=5,key='kingStone'){const legacy=key==='kingZombieLegacy';if(legacy)key='kingZombie';const c=document.createElement('canvas');c.width=image.width;c.height=image.height;const ctx=c.getContext('2d');ctx.drawImage(image,0,0);const data=ctx.getImageData(0,0,c.width,c.height).data,cw=c.width/6,frames=[];
  const bands=key==='kingZombie'?(legacy?[0,280,530,780,1020,1254]:[0,300,540,785,1024,1254]):key==='kingTransform'?[0,464,887]:[0,300,540,786,1018,1254],sourceHeight=bands.at(-1);
  for(let row=0;row<rows;row++){const line=[];let baseline=0;for(let col=0;col<6;col++){const cuts=key==='kingStone'&&row===2?[0,218,426,625,854,1082,1254]:key==='kingZombie'&&row===2?[0,224,446,635,836,1050,1254]:key==='kingZombie'&&row===3?(legacy?[0,220,425,636,866,1055,1254]:[0,213,418,641,852,1062,1254]):key==='kingZombie'&&!legacy&&row===1?[0,209,418,627,836,1054,1254]:null,x0=cuts?Math.round(cuts[col]*c.width/1254):Math.round(col*cw),x1=cuts?Math.round(cuts[col+1]*c.width/1254):Math.round((col+1)*cw),y0=Math.round(bands[row]*c.height/sourceHeight),y1=Math.round(bands[row+1]*c.height/sourceHeight);let left=x1,right=x0,top=y1,bottom=y0;for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++)if(data[(y*c.width+x)*4+3]>=200){left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);}line.push({x:left,y:top,w:right-left+1,h:bottom-top+1,pivot:col*cw+cw*.52});baseline=Math.max(baseline,bottom+1);}for(const f of line)f.base=key==='kingTransform'||key==='kingZombie'&&row===4?f.y+f.h:baseline;frames.push(line);}return{image,frames,scale:250/frames[0][0].h};}
 // Extract connected silhouettes once during loading. Wide claws can extend across
 // nominal cells; rectangular grid cuts would amputate them or include a neighbour.
 function prepareZombieStrips(images){
  const bodyHeights=[450,461,450,433,471,450,433],pivots=[
   [250,606,958,1310,1662,2035],[228,580,954,1314,1670,2026],
   [238,598,946,1298,1662,2040],[224,558,913,1280,1680,2050],
   [208,548,875,1220,1510,1870],
   // Las mismas poses sin corona, para cuando la lleva volando.
   [250,606,958,1310,1662,2035],[224,558,913,1280,1680,2050]
  ];
  const frames=images.map((image,row)=>{
   // The leap's altitude already comes from physics. Its painted arc in the
   // source strip must not lift the sprite a second time.
   const anchorAtSole=row===2||row===4;
   const packed=root.ArcadeKingStrips?.[(image.src||'').split('/').pop()];
   if(packed){
     const baseline=Math.max(...packed.frames.map(([, ,top, ,height])=>top+height));
     const ratio=packed.width/2172;
     // draw() measures from an anchor in source-image coordinates. Each packed
     // silhouette starts at x in the shared texture, not at its original left.
     return packed.frames.map(([x,left,top,w,h],i)=>({image,x,y:0,left,top,w,h,
       pivot:x+pivots[row][i]*ratio-left,base:anchorAtSole?h:baseline-top,bodyHeight:bodyHeights[row]*ratio}));
   }
   const source=document.createElement('canvas');source.width=image.width;source.height=image.height;
   const sc=source.getContext('2d');sc.drawImage(image,0,0);
   const w=source.width,h=source.height,data=sc.getImageData(0,0,w,h).data;
   const seen=new Uint8Array(w*h),queue=new Int32Array(w*h),parts=[];
   for(let start=0;start<w*h;start++){
    if(seen[start]||data[start*4+3]<200)continue;
    let head=0,tail=1,l=start%w,r=l,t=Math.floor(start/w),b=t;queue[0]=start;seen[start]=1;
    while(head<tail){const p=queue[head++],x=p%w,y=Math.floor(p/w);l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y);
     for(const q of [x?p-1:-1,x<w-1?p+1:-1,p-w,p+w])if(q>=0&&q<w*h&&!seen[q]&&data[q*4+3]>=200){seen[q]=1;queue[tail++]=q;}
    }
    if(tail<2000)continue;
    const canvas=document.createElement('canvas');canvas.width=r-l+1;canvas.height=b-t+1;
    const cc=canvas.getContext('2d'),pixels=cc.createImageData(canvas.width,canvas.height);
    for(let i=0;i<tail;i++){const p=queue[i],to=((Math.floor(p/w)-t)*canvas.width+p%w-l)*4;pixels.data.set(data.subarray(p*4,p*4+4),to);}
    cc.putImageData(pixels,0,0);parts.push({image:canvas,left:l,top:t,x:0,y:0,w:canvas.width,h:canvas.height});
   }
   parts.sort((a,b)=>a.left-b.left);if(parts.length!==6)throw Error('Rey zombi: se esperaban seis poses en la tira '+row);
   const baseline=Math.max(...parts.map(f=>f.top+f.h)),ratio=w/2172;
   return parts.map((f,i)=>({...f,pivot:pivots[row][i]*ratio-f.left,base:anchorAtSole?f.h:baseline-f.top,bodyHeight:bodyHeights[row]*ratio}));
  });
  return{frames,scale:ZOMBIE_HEIGHT/frames[0][0].bodyHeight,detailStrips:true};
 }
 function renderScale(atlas,key,atlases,frame){
  if(key!=='kingZombie')return atlas.scale;
  const transition=atlases.kingTransform,last=transition?.frames?.[1]?.[5],height=last?last.h*transition.scale:ZOMBIE_HEIGHT;
  return height/(frame?.bodyHeight||atlas.frames[0][0].h);
 }
 function draw(c,k,atlases){
  if(!k)return;drawBehind(c,k);const q=pose(k),atlas=atlases[q.sheet];if(!atlas)return;const f=atlas.frames[q.row][q.frame],scale=renderScale(atlas,q.sheet,atlases,f);
  c.save();c.imageSmoothingEnabled=false;c.translate(Math.round(k.x),Math.round(k.y));c.scale(k.facing,1);const impact=common?require('./impact-effects'):root.ArcadeImpact;
  const tremble=k.phase==='crack'?Math.sin(k.age*32)*2:0;
  const settled=k.phase==='roar'&&k.age>=2.15&&atlases.kingZombie?.detailStrips;
  const blend=settled?Math.min(1,(k.age-2.15)/.3):0;
  c.globalAlpha=1-blend;impact.hitSprite(c,k.hit,f.image||atlas.image,f.x,f.y,f.w,f.h,Math.round((f.x-f.pivot)*scale+tremble),Math.round((f.y-f.base)*scale),Math.round(f.w*scale),Math.round(f.h*scale));
  if(blend){const a=atlases.kingZombie,g=a.frames[0][5],s=renderScale(a,'kingZombie',atlases,g);c.globalAlpha=blend;impact.hitSprite(c,k.hit,g.image,g.x,g.y,g.w,g.h,Math.round((g.x-g.pivot)*s),Math.round((g.y-g.base)*s),Math.round(g.w*s),Math.round(g.h*s));}c.restore();
 }
 let rockAtlas=null;
 function setRockSheet(image){const c=document.createElement('canvas');c.width=image.width;c.height=image.height;const ctx=c.getContext('2d');ctx.drawImage(image,0,0);const pixels=ctx.getImageData(0,0,c.width,c.height).data,frames=[];
  for(let i=0;i<6;i++){const x0=Math.round(i%3*c.width/3),x1=Math.round((i%3+1)*c.width/3),y0=Math.floor(i/3)*c.height/2,y1=y0+c.height/2;let l=x1,r=x0,t=y1,b=y0;for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++)if(pixels[(y*c.width+x)*4+3]>=200){l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y);}frames.push({x:l,y:t,w:r-l+1,h:b-t+1});}rockAtlas={image,frames};return rockAtlas;
 }
 // Espada, corona, losa y huesos: assets/sprites/build-rey.py los saca de las poses del propio rey.
 const PIECES={sword:[0,0,50,130,25,66],slab:[52,0,92,126,44,118],bones0:[148,0,92,108,46,98],bones1:[242,0,92,108,46,98],bones2:[336,0,92,108,46,98]};
 for(let i=0;i<12;i++)PIECES['crown'+i]=[i*85,134,84,60,42,30];
 let pieces=null;function setPieces(image){pieces=image;}
 function piece(c,name,x,y,scale=1,{angle=0,alpha=1,flip=1,cut=0}={}){
  if(!pieces)return;const [sx,sy,w,h,ox,oy]=PIECES[name];c.save();c.imageSmoothingEnabled=false;c.globalAlpha*=alpha;c.translate(Math.round(x),Math.round(y));if(angle)c.rotate(angle);c.scale(flip*scale,scale);
  c.drawImage(pieces,sx,sy,w,h-cut,-ox,-oy,w,h-cut);c.restore();
 }
 // Lo que asoma del suelo se dibuja hundido y recortado a su altura: sube, no aparece.
 function rising(c,name,x,scale,rise,opt={}){
  const [,,w,h,ox,oy]=PIECES[name];if(rise<=0||!pieces)return;c.save();c.beginPath();c.rect(x-ox*scale-30,FLOOR-h*scale-60,w*scale+60,h*scale+64);c.clip();piece(c,name,x,FLOOR+oy*scale*(1-rise),scale,opt);c.restore();
 }
 function shadow(c,x,w,alpha){c.fillStyle='rgba(8,10,14,'+alpha.toFixed(3)+')';for(let i=0;i<3;i++)c.fillRect(Math.round(x-w*(1-i*.22)),FLOOR-2+i,Math.round(w*2*(1-i*.22)),1);}
 function dust(c,x,age,seed,n=9,wide=60,high=46){for(let i=0;i<n;i++){const u=(age*1.5+((seed*7+i*13)%17)/17)%1,side=((i*29+seed*11)%100)/50-1;c.globalAlpha=.55*(1-u)*Math.min(1,age*6);c.fillStyle=i%3?'#8d8672':'#b8ad90';const z=u>.5?3:5;c.fillRect(Math.round(x+side*wide*(.4+u)),Math.round(FLOOR-3-u*high*(.5+((i*17)%10)/14)),z,z);}c.globalAlpha=1;}
 function drawRock(c,x,y,age,size=BOULDER*2){if(!rockAtlas)return;const f=rockAtlas.frames[Math.floor(age*9)%6],scale=size/Math.max(f.w,f.h),w=Math.round(f.w*scale),h=Math.round(f.h*scale);c.save();c.imageSmoothingEnabled=false;c.drawImage(rockAtlas.image,f.x,f.y,f.w,f.h,Math.round(x-w/2),Math.round(y-h/2),w,h);c.restore();}
 function drawBlade(c,b){
  if(!b.stuck){for(let i=3;i>0;i--)piece(c,'sword',b.x-b.vx*.014*i,b.y-b.vy*.014*i,1.12,{angle:b.angle-Math.sign(b.spin)*.24*i,alpha:.17*(4-i)*.6});piece(c,'sword',b.x,b.y,1.12,{angle:b.angle});return;}
  // Clavada: vibra al caer y la punta queda bajo las losas.
  const sway=Math.sin(b.settle*38)*.11*Math.exp(-b.settle*5);c.save();c.beginPath();c.rect(b.x-120,FLOOR-190,240,191);c.clip();piece(c,'sword',b.x+Math.sin(b.lean)*40,FLOOR-50,1.12,{angle:b.lean+sway});c.restore();
  c.fillStyle='#3f3d36';c.fillRect(Math.round(b.x)-13,FLOOR-4,26,4);c.fillStyle='#8a8370';c.fillRect(Math.round(b.x)-15,FLOOR-3,7,3);c.fillRect(Math.round(b.x)+6,FLOOR-5,9,3);c.fillRect(Math.round(b.x)-6,FLOOR-2,8,2);
 }
 /** Detrás del rey: las espadas clavadas y lo que brota al fondo. */
 function drawBehind(c,k){if(!k?.blades)return;for(const b of k.blades)if(b.stuck)drawBlade(c,b);}
 function drawEffects(c,k){if(!k)return;c.save();
  if(k.phase==='sword'&&k.age>.6&&k.age<1.02){
   // El tajo levanta las losas en línea hasta donde llega.
   root.ArcadeBossAttackSprites?.draw(c,'slash',k.age-.6,k.x+k.facing*125,k.y-88,330,178,{flip:k.facing<0,duration:.42,loop:false});
   const u=(k.age-.7)/.3;if(u>0)for(let i=0;i<5;i++){const v=u*5-i;if(v>0&&v<2.4)root.ArcadeBossAttackSprites?.draw(c,'shock',Math.min(.3,v*.14),k.x+k.facing*(90+i*50),FLOOR,74,38,{ground:true,alpha:1-v/2.4});}
  }
  if(k.phase==='claw'&&k.age>.5&&k.age<.92)root.ArcadeBossAttackSprites?.draw(c,'slash',k.age-.5,k.x+k.facing*65,k.y-95,210,160,{flip:k.facing<0,duration:.42,loop:false});
  // Donde va a caer algo se ve su sombra crecer: la pose y la sombra son todo el aviso.
  for(const r of k.rocks){if(!((r.targetY??FLOOR)<FLOOR)&&!r.landed)shadow(c,r.target,20+44*Math.min(1,r.age/2),.25+.35*Math.min(1,r.age/2));if(!r.warning&&!r.landed)drawRock(c,r.x,r.y,r.age);}
  for(const s of k.shards){shadow(c,s.x,12,.3);drawRock(c,s.x,s.y,s.age*2,30);}
  for(const w of k.waves){const r=w.max*Math.min(1,w.age/.7);root.ArcadeBossAttackSprites?.draw(c,'shock',w.age,w.x,FLOOR,Math.max(20,r*2),42,{ground:true,alpha:Math.max(0,1-w.age/.9)});}
  if(k.quake){const q=k.quake,far=q.age*1900;for(const side of [-1,1])for(let i=0;i<4;i++){const x=q.x+side*(far-i*96);if((x-q.x)*side>0)root.ArcadeBossAttackSprites?.draw(c,'shock',Math.min(.32,.06+i*.08),x,FLOOR,150-i*18,56-i*9,{ground:true,alpha:Math.max(0,1-q.age/.95)*(1-i*.2)});}for(let i=0;i<9;i++)dust(c,q.x-900+i*225,q.age,i,5,100,30);}
  if(k.phase==='stomp'&&k.age>.55&&k.age<.98)dust(c,k.x+k.facing*40,k.age-.5,3,8,70,18);
  if(k.phase==='leap'&&k.age<1.45)shadow(c,k.targetX,60+50*Math.min(1,k.age/1.2),.2+.3*Math.min(1,k.age/1.2));
  for(const w of k.walls){if(w.launch===null||w.age<w.launch+.1)dust(c,w.x,w.age,5,14,58,60*w.rise+14);rising(c,'slab',w.x+(w.launch===null?Math.sin(w.age*60)*1.2:0),.8,w.rise,{flip:w.dir});if(w.sent)dust(c,w.x-w.dir*46,w.dust+.2,2,10,46,34);}
  for(const s of k.spikes){if(s.age<0)continue;
   if(s.age<.42){const u=s.age/.42,q=Math.round(s.x);c.fillStyle='#16130f';for(let i=0;i<6;i++){const g=(i-2.5)*13*u;c.fillRect(q+Math.round(g)-4,FLOOR-1+i%2,8,2);}c.fillStyle='rgba(206,186,132,'+(.35*u).toFixed(3)+')';c.fillRect(q-Math.round(26*u),FLOOR-2,Math.round(52*u),1);dust(c,s.x,s.age,s.kind+1,6,30,14);}
   else{dust(c,s.x,s.age-.42,s.kind+4,s.age<.8?10:4,40,56);rising(c,'bones'+s.kind,s.x,.82,s.rise);}}
  for(const a of k.pools)root.ArcadeBossAttackSprites?.draw(c,'pool',a.age,a.x,FLOOR,a.r*2,21,{ground:true,alpha:Math.min(1,a.life/1.2)});
  if(k.phase==='vomit'&&k.age>=.75&&k.age<2.05&&k.fluid.length){const origin=mouth(k),d=k.fluid[k.fluid.length-1];root.ArcadeBossAttackSprites?.beam(c,'plasma',k.anim,origin.x,origin.y,d.x,d.y,15);}
  for(const d of k.fluid)root.ArcadeBossAttackSprites?.draw(c,'plasma',k.anim,d.x,d.y,Math.max(18,Math.hypot(d.x-d.px,d.y-d.py)+10),d.r*2+4,{angle:Math.atan2(d.y-d.py,d.x-d.px)+Math.PI});
  // Fuente de plasma: sale de la boca hacia lo alto y vuelve en gotas, cada una con su sombra.
  if(k.phase==='rain'&&k.age>.72&&k.age<1.95){const x=k.x+k.facing*6,y=k.y-226,grow=Math.min(1,(k.age-.72)/.25),fall=k.age>1.7?(k.age-1.7)/.25:0;root.ArcadeBossAttackSprites?.beam(c,'plasma',k.anim,x,y-fall*300,x+k.facing*36,y-430*grow,24+5*Math.sin(k.anim*30));for(let i=0;i<7;i++){const u=(k.anim*1.7+i/7)%1;root.ArcadeBossAttackSprites?.draw(c,'plasma',k.anim+i,x+Math.sin(i*2.4)*30*u,y-u*160,16,9,{angle:-Math.PI/2+Math.sin(i)*.5,alpha:1-u});}}
  for(const d of k.drops){const u=Math.min(1,(d.age+.25)/(d.at+1.1));shadow(c,d.x,6+13*u,.18+.42*u);if(d.age>=d.at){const long=50+d.kind*9;root.ArcadeBossAttackSprites?.draw(c,'plasma',k.anim+d.kind,d.x,d.y,long,27+d.kind*3,{angle:-Math.PI/2});}}
  for(const s of k.splashes)for(let i=0;i<9;i++){const u=s.age/.4,a=-Math.PI*(.12+.76*i/8);c.globalAlpha=1-u;c.fillStyle=i%2?'#c9f58a':'#7fc34a';const z=u<.5?4:2;c.fillRect(Math.round(s.x+Math.cos(a)*u*44),Math.round(s.y+Math.sin(a)*u*34+u*u*26),z,z);}c.globalAlpha=1;
  for(const b of k.blades)if(!b.stuck)drawBlade(c,b);
  if(k.phase==='crown'&&k.age>.24&&k.age<.82){const u=Math.min(1,(k.age-.24)/.26),head=crownHead(k);piece(c,'crown'+(Math.floor(k.age*22)%12),head.x+(-k.facing*76)*u,head.y-34*u+(1-u)*6,.5+.12*u);}
  if(k.crown){const q=k.crown,grow=Math.min(1,q.age*4)*Math.min(1,Math.max(.25,((CATCH-.82)-q.age)*5)),scale=.52+.46*grow;for(let i=3;i>0;i--)piece(c,'crown'+(Math.floor(q.age*26-i)%12+12)%12,q.x-(q.x-(q.px??q.x))*i*2.4,q.y-(q.y-(q.py??q.y))*i*2.4,scale,{alpha:.14*(4-i)});shadow(c,q.x,22,.3);piece(c,'crown'+Math.floor(q.age*26)%12,q.x,q.y,scale,{angle:Math.sin(q.age*9)*.22});}
  for(const d of k.chips){c.save();c.translate(d.x,d.y);c.rotate(d.angle);c.globalAlpha=Math.min(1,d.life);c.fillStyle='#626750';c.fillRect(-d.size/2,-d.size/2,d.size,d.size);c.fillStyle='#9a9c7c';c.fillRect(-d.size/2,-d.size/2,d.size,2);c.fillStyle='#3c3f33';c.fillRect(-d.size/2,d.size/2-2,d.size,2);c.restore();}c.restore();
 }
 const api={PACE,PLAN,FILMS,PIECES,setPieces,drawBehind,crownHead,create,snapshot,rescale,targetable,box,damage,interiorEnemies,update,pose,prepareAtlas,prepareZombieStrips,renderScale,setRockSheet,draw,drawEffects,durations,HOME,PLINTH,ZOMBIE_HEIGHT};if(common)module.exports=api;else root.ArcadeMausoleumKing=api;
})(typeof window!=='undefined'?window:globalThis);

