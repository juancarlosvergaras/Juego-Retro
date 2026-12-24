const test=require('node:test'),assert=require('node:assert/strict'),R=require('../road-war'),P=require('../physics'),E=require('../mission-combat'),A=require('../arsenal'),C=require('../campaign');
function game(distance=0,form='soldier'){const s=R.create({distance}),p=Object.assign(P.createPlayer(),{form,x:200,lane:414,y:414,maxJumps:2,grounded:true}),e=E.create(A.createInventory());e.invincible=999;return{s,p,e};}
function tick(g,seconds,input={}){const events=[];for(let i=0;i<Math.round(seconds*120);i++)events.push(...R.update(g.s,g.p,g.e,input,1/120));return events;}
test('each road form falls, lands once, and regains control on the same lane',()=>{
 for(const form of ['soldier','wolf','zombie','robot','fighter','hero','tank']){
  const g=game(100,form),{s,p}=g;s.obstacles=[{distance:104,lane:p.lane,type:'pothole'}];
  tick(g,.01);assert.ok(s.crash>0);const at=p.x,lane=p.lane;
  const events=tick(g,1.9,{fire:true,right:true,up:true,jumpPressed:true});
  assert.equal(events.filter(e=>e.type==='skid').length,1);
  assert.ok(!events.some(e=>e.type==='attack'||e.type==='jump'));assert.equal(p.x,at);assert.equal(p.lane,lane);
  tick(g,.35);assert.equal(s.crash,0);assert.equal(p.form,form);
  tick(g,.04,{right:true});assert.ok(p.x>at);
 }
});
test('a fatal pothole lands before retry and stops before the rider gets back up',()=>{
 const g=game(100),{s,p,e}=g;Object.assign(e,{hp:1,invincible:0});s.hitWait=0;
 s.obstacles=[{distance:104,lane:p.lane,type:'pothole'}];tick(g,.01);
 assert.ok(e.dead&&s.fatalCrash&&s.crash>0);assert.equal(e.hp,0);
 const events=tick(g,2.5,{fire:true});assert.equal(s.crash,0);assert.ok(s.crashAge>=.9&&s.crashAge<1);
 assert.equal(events.filter(e=>e.type==='skid').length,1);assert.equal(R.retry(s).fatalCrash,false);
});
test('road hits use the protection interval of each difficulty',()=>{
 for(const level of require('../difficulty').levels){
  const {s,p,e}=game(100);e.invincible=0;e.hitProtection=level.grace;e.combatDamage=level.damage;s.hitWait=0;
  assert.equal(R.hurt(s,p,e),true);assert.equal(s.hitWait,level.grace);
  R.update(s,p,e,{},.05);assert.equal(R.hurt(s,p,e),false);
 }
});
test('potholes and asphalt travel together normally, in turbo and during a crash',()=>{for(const mode of ['normal','turbo','crash']){const g=game(100);g.s.obstacles=[{distance:180,lane:462,type:'pothole'}];if(mode==='crash')g.s.crash=2;R.update(g.s,g.p,g.e,{},.01);const x=g.s.obstacles[0].x,scroll=g.s.scroll;tick(g,.4,{run:mode==='turbo'});assert.ok(Math.abs((x-g.s.obstacles[0].x)-(g.s.scroll-scroll))<1e-7,mode);}});
test('wide ramps launch at their new edge, but a different lane and an airborne rider bypass them',()=>{for(const mode of ['edge','other lane','air']){const g=game(100);g.s.obstacles=[{distance:114,lane:414,type:'ramp'}];g.p.x=200;if(mode==='other lane')g.p.lane=366;if(mode==='air'){g.s.jump=80;g.s.jumpV=100;}R.update(g.s,g.p,g.e,{},.01);assert.equal(!!g.s.obstacles[0].used,mode==='edge');if(mode==='edge'){assert.ok(g.s.jumpV>400);assert.equal(g.p.grounded,false);assert.equal(g.p.y,g.p.lane-g.s.jump);}}});
test('introduction blocks road progress and combat for five active seconds',()=>{const g=game();tick(g,4,{fire:true,run:true});assert.equal(g.s.distance,0);assert.equal(g.e.inventory.ammo[3],36);tick(g,2);assert.ok(g.s.distance>60);});
test('turbo increases progress, lanes clamp, and jumps land on their road lane',()=>{const a=game(100),b=game(100);tick(a,1);tick(b,1,{run:true,down:true});assert.ok(b.s.distance>a.s.distance);assert.equal(b.p.lane,462);R.update(b.s,b.p,b.e,{jumpPressed:true},1/120);assert.ok(b.s.jump>0);assert.equal(b.p.jumps,1);tick(b,1);assert.equal(b.s.jump,0);assert.equal(b.p.y,462);assert.equal(b.p.jumps,0);});
test('road contains all motorized enemy types and stops distance at boss without skipping it',()=>{const g=game(R.LENGTH-100);const events=tick(g,3,{run:true});assert.equal(g.s.distance,R.LENGTH);assert.ok(g.s.boss.active);assert.equal(g.s.ending,-1);assert.deepEqual(new Set(Array.from({length:10},(_,i)=>R.spawn(g.s,i).type)),new Set(['bike','sidecar','jeep','jetSoldier']));assert.ok(events.some(e=>e.type==='warning'));});
test('boss warns, shoots, drops mines, charges, loses two armor sections and ends only at zero HP',()=>{const g=game(R.LENGTH),phases=new Set();for(let i=0;i<2400;i++){tick(g,1/120);phases.add(g.s.boss.phase);}for(const p of ['entry','volley','mines','ramWarn','ram','recover'])assert.ok(phases.has(p),p);g.s.boss.hp=110;let events=tick(g,.1);assert.equal(g.s.boss.stage,1);assert.ok(events.some(e=>e.type==='armor'));g.s.boss.hp=50;tick(g,.1);assert.equal(g.s.boss.stage,2);g.s.boss.hp=0;events=tick(g,.1);assert.ok(events.some(e=>e.type==='ending'));assert.equal(g.s.bullets.length,0);assert.equal(g.s.complete,false);tick(g,R.ENDING);assert.equal(g.s.complete,true);assert.equal(tick(g,1).filter(e=>e.type==='points').length,0);});
test('wolf hits adjacent overlapping vehicles and zombie plasma slows and poisons a vehicle',()=>{const w=game(100,'wolf');w.s.enemies=[0,1].map(i=>({...R.spawn(w.s,i),x:320,y:414,targetX:320}));tick(w,.05,{fire:true});assert.ok(w.s.enemies.every(n=>n.hp<n.maxHp));const z=game(100,'zombie'),n={...R.spawn(z.s,4),x:370,y:414,targetX:370};z.s.enemies=[n];tick(z,.4,{kick:true});assert.ok(n.slow>0);const hp=n.hp;tick(z,1);assert.ok(n.hp<hp);});
test('robot fires two owned guns with independent rates and spends actual ammo',()=>{const g=game(100,'robot');g.e.inventory={owned:[3,5],selected:5,secondary:3,ammo:{3:100,5:100}};tick(g,1,{fire:true});assert.ok(100-g.e.inventory.ammo[5]>=9);assert.ok(100-g.e.inventory.ammo[3]>=4);assert.ok(g.e.inventory.ammo[5]<g.e.inventory.ammo[3]);});
test('red bullets and vehicle collisions damage once per grace window; zombie takes half damage',()=>{const g=game(100);g.e.invincible=0;g.s.hitWait=0;const hp=g.e.hp;assert.equal(R.hurt(g.s,g.p,g.e),true);assert.equal(g.e.hp,hp-1);assert.equal(R.hurt(g.s,g.p,g.e),false);g.p.form='zombie';g.s.hitWait=0;R.hurt(g.s,g.p,g.e);assert.equal(g.e.hp,hp-1.5);});
test('swept collision detects fast shots crossing the whole enemy between frames',()=>{assert.equal(R.swept({x:700,y:350},{x:400,y:400,w:100,h:100},100,350),true);assert.equal(R.swept({x:700,y:200},{x:400,y:400,w:100,h:100},100,200),false);});
test('checkpoints retry at the last post, retaining awarded identities and resetting unfinished boss',()=>{const g=game(7799);tick(g,.1);assert.equal(g.s.checkpoint,7800);g.s.awarded.add('road-5');g.s.boss.hp=1;const s=R.retry(g.s);assert.equal(s.distance,7800);assert.equal(s.boss.hp,180);assert.ok(s.awarded.has('road-5'));assert.equal(s.intro,5);});
test('mission 4 campaign transfer carries forms, ammo and cooldowns without modifying first loadout',()=>{const map=new Map([['cap-dollar.mission-one-loadout.v1','original']]),store={getItem:k=>map.get(k),setItem:(k,v)=>map.set(k,v)};const g=game(100,'robot');g.p.robotUnlocked=true;g.p.zombieUnlocked=true;C.transferFour(store,g.p,g.e,{total:9000},{cooldowns:{orbital:75}});const c=C.read(store);assert.equal(c.level,4);assert.ok(c.robotUnlocked);assert.equal(c.cooldowns.orbital,75);assert.equal(c.inventory.ammo[3],36);assert.equal(map.get('cap-dollar.mission-one-loadout.v1'),'original');});
test('interrupted road finale resumes, credits no second reward, and reaches completion',()=>{const g=game(R.LENGTH);g.s.boss.active=true;g.s.boss.hp=0;tick(g,.1);g.s=R.create(R.snapshot(g.s));assert.equal(g.s.ending,0);assert.equal(g.s.boss.hp,0);assert.equal(g.s.boss.active,true);const events=tick(g,R.ENDING+.2);assert.ok(g.s.complete);assert.equal(events.filter(e=>e.type==='points').length,0);assert.equal(events.filter(e=>e.type==='complete').length,1);});
test('a simultaneous final hit and enemy bullet finishes the boss without trapping the victory behind a death menu',()=>{const g=game(R.LENGTH);g.s.boss.active=true;g.s.boss.hp=0;g.e.invincible=0;g.e.hp=1;g.s.hitWait=0;g.s.bullets.push({x:g.p.x,y:g.p.y-30,vx:0,vy:0,life:2,enemy:true,damage:1});tick(g,.02);assert.equal(g.e.dead,false);assert.ok(g.e.hp>=1);assert.ok(g.s.ending>=0);});

test('la cámara frena al caer y el soldado se incorpora sobre el mismo punto del asfalto',()=>{
 const Crash=require('../road-crash');
 for(const hz of [30,60,120])for(const run of [false,true]){
  const {s,p,e}=game(100);s.obstacles=[{distance:104,lane:p.lane,type:'pothole'}];
  R.update(s,p,e,{run},1/hz);assert.ok(s.crash>0);
  const ground=[],bike=[];
  while(s.crash>0){
   R.update(s,p,e,{right:true},1/hz);
   const age=s.crashAge,m=Crash.motion(age);
   if(age>=.74&&age<1.43)ground.push(s.scroll+p.x+m.riderX);
   if(age>=.82&&age<2)bike.push(s.scroll+p.x+m.bikeX);
  }
  assert.ok(ground.length>16&&Math.max(...ground)-Math.min(...ground)<.01);
  assert.ok(bike.length>25&&Math.max(...bike)-Math.min(...bike)<.01);
  assert.equal(Crash.motion(R.CRASH_TIME).riderX,0);assert.equal(Crash.motion(R.CRASH_TIME).bikeX,0);
 }
});
test('los motoristas que se rezagan salen de la pantalla antes de retirar el vehículo',()=>{
 const {s,p,e}=game(100);s.obstacles=[];
 const rider=Object.assign(R.spawn(s,0),{age:21.95,x:700,targetX:700});s.enemies=[rider];
 for(let i=0;i<900&&s.enemies.includes(rider);i++){
  R.update(s,p,e,{},1/120);
  if(!s.enemies.includes(rider))assert.ok(rider.x+rider.w/2<0);
 }
 assert.ok(!s.enemies.includes(rider));
});
test('la escolta entra por fuera del encuadre y la colisión alcanza el casco en cada montura',()=>{
 const s=R.create({});
 for(const i of [0,1,2,3,4,7]){
  const n=R.spawn(s,i);assert.ok(n.rear?n.x+n.w/2<0:n.x-n.w/2>960);
  if(n.type==='jetSoldier')continue;
  const [w,h]={bike:[432,320],sidecar:[459,313],jeep:[519,385]}[n.type];
  assert.ok(Math.abs(n.w*h/w-n.h)<2,n.type);
  const shot={slot:3,x:n.x+4,y:n.y-n.h+2};
  assert.ok(R.swept(shot,n,n.x-4,shot.y));
  assert.equal(R.swept({...shot,y:shot.y-12},n,n.x-4,shot.y-12),false);
 }
 assert.equal(R.guard(s,0).w,R.spawn(s,0).w);
});
test('the boss drops fresh ammunition crates on every attempt, while collected stars stay collected',()=>{
 const s=R.create({distance:9600,checkpoint:7800,taken:['boss-ammo-28','boss-ammo-39','road-supply-3'],collected:['road-supply-3']});
 assert.equal(s.taken.has('boss-ammo-28'),false);assert.equal(s.taken.has('boss-ammo-39'),false);
 assert.equal(s.taken.has('road-supply-3'),true);assert.equal(s.collected.has('road-supply-3'),true);
 const again=R.retry(s);assert.equal(again.taken.has('road-supply-3'),true);
});
test('harder difficulty still hurts the half-damage forms more than normal',()=>{
 for(const form of ['zombie','tank']){
  const hits=damage=>{const g=game(100,form);g.e.invincible=0;g.e.combatDamage=damage;const start=g.e.hp;g.s.hitWait=0;R.hurt(g.s,g.p,g.e);return start-g.e.hp;};
  assert.equal(hits(1),.5);assert.equal(hits(1.5),.75);assert.equal(hits(2),1);
 }
});
