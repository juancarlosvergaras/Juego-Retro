const test=require('node:test'),assert=require('node:assert/strict');
const Q=require('../quimera'),A=require('../arsenal'),P=require('../physics'),Z=require('../zombie-form'),Progress=require('../progression');
function advance(s,frames,input={}){
 for(let i=0;i<frames;i++)Q.update(s,input,1/120);
}
test('the fighter advances the walk cycle by ground distance even when moving in guard',()=>{
 const walk=Q.create(),guard=Q.create(),depth=Q.create();
 for(const [s,input] of [[walk,{right:true}],[guard,{right:true,guard:true}],[depth,{down:true}]])advance(s,20,input);
 const p=walk.player,g=guard.player;
 assert.ok(p.stepping&&g.stepping&&depth.player.stepping);
 const travelled=p.x-Q.create().player.x;
 assert.ok(Math.abs(p.stride*2*Q.stepSpan.fighter*Q.scaleAt(p)-travelled)<1e-7);
 // The same input towards the camera covers a larger projected stride.
 const nearDistance=depth.player.stride*2*Q.stepSpan.fighter;
 assert.ok(nearDistance*Q.scaleAt(p)<travelled&&nearDistance*Q.scaleAt(depth.player)>travelled);
 assert.ok(Math.abs(p.stride/g.stride-286/90)<1e-8);
 assert.equal(g.act,'guard');
 const stride=p.stride;advance(walk,20);assert.equal(p.stepping,false);assert.equal(p.stride,stride);
 p.x=28;advance(walk,12,{left:true});assert.equal(p.stride,stride);assert.equal(p.act,'idle');
});
test('releasing the arena at its right edge eases the camera and leaves the fighter planted',()=>{
 const s=Q.create({version:2,checkpoint:4});
 s.player.x=Q.waves[4].x-75;advance(s,1);
 s.enemies=[];s.pending=[];s.player.x=s.arenaLeft+760;
 const planted=s.player.x,dt=1/120;
 let previous=s.cam;
 for(let i=0;i<40;i++){
  Q.update(s,{},dt);
  assert.ok(Math.abs(s.cam-previous)<=340*dt+1e-8);
  assert.equal(s.player.x,planted);
  previous=s.cam;
 }
});
test('a jet settles into its hover continuously across arrival and action changes',()=>{
 const s=Q.create({version:2,checkpoint:4});s.player.x=Q.waves[4].x-75;
 let last=null,landed=false,retargeted=false,lastAct='';
 for(let i=0;i<850;i++){
  Q.update(s,{guard:true},1/120);
  const jet=s.enemies.find(n=>n.kind==='jet');if(!jet)continue;
  if(!jet.entry){
   landed=true;
   if(last!==null)assert.ok(Math.abs(jet.z-last)<.32);
   if(lastAct&&jet.act!==lastAct)retargeted=true;
   lastAct=jet.act;
  }
  last=jet.z;
 }
 assert.ok(landed&&retargeted);
});
test('una caja de madera recibe un golpe por gesto en su carril y suelta un solo botiquín',()=>{
 const s=Q.create(),p=s.player,box=s.supplies[0];s.fixtures=[];s.wave=box.id;s.goSince=99;p.x=box.x-48;p.y=box.y+60;p.hp=60;
 advance(s,52,{attack:'uppercut'});assert.equal(box.hp,18);
 p.y=box.y;p.face=-1;advance(s,52,{attack:'uppercut'});assert.equal(box.hp,18);
 p.face=1;Q.update(s,{attack:'jab'},1/120);advance(s,45);assert.equal(box.hp,9);
 Q.update(s,{attack:'kick'},1/120);advance(s,65);assert.equal(box.hp,0);assert.equal(p.hp,60);
 advance(s,30,{right:true});assert.equal(p.hp,88);assert.equal(box.taken,true);
 advance(s,120,{attack:'jab'});assert.equal(p.hp,88);
});
test('the medical drop stays available at full health and heals only once up to the maximum',()=>{
 const s=Q.create(),p=s.player,box=s.supplies[1];s.wave=box.id;s.goSince=99;p.x=box.x-23;p.y=box.y;
 advance(s,55,{attack:'uppercut'});advance(s,20);
 assert.equal(box.hp,0);assert.equal(box.taken,false);
 p.hp=93;advance(s,1);assert.equal(p.hp,100);assert.equal(box.gained,7);assert.equal(box.taken,true);
 p.hp=50;advance(s,1);assert.equal(p.hp,50);
});
test('checkpoint restores broken, collected and intact supplies',()=>{
 const s=Q.create(),box=s.supplies[0],kit=s.supplies[1];s.goSince=99;s.wave=box.id;s.fixtures=[];s.player.hp=50;s.player.x=box.x-12;s.player.y=box.y;
 advance(s,72,{attack:'kick'});assert.equal(box.taken,true);assert.equal(Q.create(Q.checkpoint(s)).supplies[0].taken,false);
 s.player.hp=100;s.wave=kit.id;s.player.x=kit.x-12;s.player.y=kit.y;
 advance(s,100,{attack:'uppercut'});assert.equal(kit.hp,0);assert.equal(kit.taken,false);
 s.wave=7;s.locked=true;s.enemies=[];s.pending=[];Q.update(s,{},1/120);
 const saved=Q.checkpoint(s);assert.equal(saved.checkpoint,8);
 const restored=Q.create(JSON.parse(JSON.stringify(saved)));
 assert.equal(restored.supplies[0].taken,true);
 assert.equal(restored.supplies[1].hp,0);assert.equal(restored.supplies[1].taken,false);
 assert.equal(restored.supplies[2].hp,Q.supplies.medical.hp);
});
test('district triples the playable walk to Varela and restores both versions of each checkpoint',()=>{
 const start=Q.create().player.x;
 assert.equal(Q.waves.at(-1).x-80-start,3*(2690-80-start));
 assert.equal(Q.zones.length,9);assert.equal(Q.waves.length,18);
 assert.deepEqual(Q.waves.map(w=>w.cast[0].kind).filter(k=>Q.foes[k].boss),['blackWolf','gunner','scientist']);
 for(const checkpoint of [0,2,4]){const restored=Q.create({checkpoint,score:857});assert.equal(restored.wave,checkpoint*3);assert.equal(restored.checkpointScore,857);}
 assert.equal(Q.create({version:2,checkpoint:15}).wave,0);
});
test('all entrances move continuously from their source and waves wait for staggered arrivals',()=>{
 const seen=new Set();
 for(const [index,wave] of Q.waves.entries()){
  const s=Q.create();s.wave=index;s.cam=Math.min(Q.maxCam,Math.max(0,wave.x-460));s.player.x=wave.x-79;
  Q.update(s,{},1/120);assert.ok(s.locked);assert.equal(s.enemies.length,0);assert.equal(s.pending.length,wave.cast.length);
  const arrivals=new Map();
  // Cada encuentro tiene su cupo de rivales vivos: al llenarse, el primero deja su hueco al siguiente.
  const crowd=Q.heat(index).crowd;
  for(let frame=0;frame<1500;frame++){
   Q.update(s,{},1/120);s.player.hp=100;assert.ok(s.enemies.filter(n=>n.hp>0).length<=crowd);
   if(s.pending.length&&s.enemies.length===crowd&&s.enemies.every(n=>!n.entry))s.enemies.shift();
   for(const n of s.enemies)if(n.entry&&!arrivals.has(n.id)){
    const e=n.entry;arrivals.set(n.id,frame);seen.add(e.route);assert.ok(e.t<.02);
    if(e.route==='right')assert.ok(e.fromX>s.cam+960);
    if(e.route==='left')assert.ok(e.fromX<s.cam);
    if(e.route==='air')assert.ok(n.z>500);
    if(e.route==='hatch'||e.route==='shutter')assert.deepEqual({x:e.fromX,y:e.fromY},Q.portal(wave,e.route));
   }
   if(arrivals.size===wave.cast.length&&s.enemies.every(n=>!n.entry))break;
  }
  assert.equal(arrivals.size,wave.cast.length);assert.equal(new Set(arrivals.values()).size,wave.cast.length);
  assert.ok(s.enemies.every(n=>!n.entry));assert.ok(s.locked);
 }
 assert.equal(seen.size,5);
});
test('both lieutenants telegraph different attacks and leave a punish window',()=>{
 for(const [wave,kind] of [[5,'blackWolf'],[11,'gunner']]){
  const s=Q.create();s.wave=wave;s.player.x=Q.waves[wave].x-75;s.player.y=355;
  const phases=new Set();
  for(let t=0;t<600;t++){
   Q.update(s,{guard:true},1/120);
   const n=s.enemies[0];if(!n)continue;
   assert.equal(n.kind,kind);
   if(n.wind>0)phases.add('wind');
   if(n.dash>0)phases.add('dash');if(n.stun>0)phases.add('recover');
   if(n.volley>0)phases.add('volley');if(n.overheat>0)phases.add('recover');
  }
  assert.deepEqual([...phases],['wind',kind==='blackWolf'?'dash':'volley','recover']);
 }
});
test('fighter can clear every wave using normal movement and attacks, including both boss phases',{timeout:60000},()=>{
 const {atento,normal,bruto,partida}=require('./apoyo-callejero.cjs'),r=partida(Q,atento),s=r.s;
 assert.equal(s.player.kind,'fighter');assert.ok(r.gano,JSON.stringify({wave:s.wave,donde:r.donde}));assert.equal(s.clears,18);assert.ok(r.caidas<=1,'quien juega con cuidado llega: '+r.donde);
 assert.ok(r.segundos>220,'dura '+r.segundos);
 for(const event of ['hurt','hit','morph','roar','checkpoint','clear'])assert.ok(r.sucesos.has(event),event);
 assert.deepEqual([...new Set(r.puestos.map(cp=>Q.create(cp).wave))],[2,4,6,8,10,12,14,16]);
 // Quien falla la mitad de los avisos también termina, pero lo nota; golpear sin mirar ya no basta.
 const n=partida(Q,normal);assert.ok(n.gano&&n.caidas<=5,'caídas '+n.donde);assert.ok(n.herida>250,'castigo '+n.herida);
 const b=partida(Q,bruto,{vidas:3});assert.ok(b.caidas>=3&&b.donde[0]<10,'solo golpes '+b.donde);
});
test('los botiquines son pocos: cinco cajas y uno tras cada jefe de zona',()=>{
 for(const [L,max] of [[Q,10],[require('../tren'),10]]){const s=L.create();assert.ok(s.supplies.every(b=>b.kind==='medical'));assert.ok(s.supplies.length<=5&&L.meals.length<=4);
  assert.ok(s.supplies.length+L.meals.length+s.fixtures.filter(f=>L.fixtures[f.kind].food).length<=max);
  for(const w of L.meals)assert.ok(w<L.waves.length-1);}
 // Los encuentros corrientes no regalan vida.
 const s=Q.create();s.locked=true;s.enemies=[];s.pending=[];Q.update(s,{},1/120);assert.equal(s.wave,1);assert.equal(s.food.length,0);
 const w=Q.create();w.wave=5;w.locked=true;w.player.x=Q.waves[5].x;w.cam=w.arenaLeft=Q.waves[5].x-375;w.enemies=[];w.pending=[];Q.update(w,{},1/120);assert.equal(w.food.length,1);
});
test('en el suelo quedan dos armas como mucho',()=>{
 const s=Q.create();s.drops=[1,2,3,4].map(n=>({kind:'bat',uses:n,x:200+n*40,y:360,readyAt:0}));advance(s,1);assert.deepEqual(s.drops.map(d=>d.uses),[3,4]);
});
test('street attacks have different windups, ranges and effects and cannot hit from another lane',()=>{
 const moves=['jab','cross','uppercut','kick','sweep','airkick'];
 for(const name of moves){const m=Q.moves[name];assert.ok(m.impact>0&&m.impact<m.duration);assert.ok(m.reach&&m.damage);}
 assert.equal(new Set(moves.map(name=>Q.moves[name].duration)).size,6);
 const s=Q.create();s.player.x=399;for(let i=0;i<120;i++)Q.update(s,{},1/120);const foe=s.enemies[0];foe.x=s.player.x+24;foe.y=423;foe.stun=4;
 for(let i=0;i<60;i++)Q.update(s,{attack:'kick'},1/120);assert.equal(foe.hp,foe.maxHp);
});
test('matones, fusileros y aerosoldados sueltan exactamente un arma al caer',()=>{
 for(const [kind,item] of [['batter','bat'],['foreman','alloy'],['rifle','carbine'],['jet','pistol']]){
  const s=Q.create(),wave=Q.waves.findIndex(w=>w.cast.some(c=>c.kind===kind));
  s.wave=wave;s.player.x=Q.waves[wave].x-79;s.cam=Math.max(0,s.player.x-375);
  let foe;
  for(let i=0;i<850&&!foe;i++){Q.update(s,{guard:true},1/120);foe=s.enemies.find(n=>n.kind===kind&&!n.entry);}
  assert.ok(foe);s.enemies=[foe];s.pending=[];foe.hp=1;foe.stun=2;
  s.player.x=foe.x-40;s.player.y=foe.y;s.player.face=1;
  Q.update(s,{attack:'uppercut'},1/120);advance(s,185);
  assert.equal(s.drops.length,1);const d=s.drops[0];s.player.x=d.x;s.player.y=d.y;advance(s,8);assert.equal(s.player.weapon,null);
  Q.update(s,{attack:'jab'},1/120);assert.equal(s.player.act,'pickup');advance(s,60);
  assert.deepEqual(s.player.weapon,{kind:item,uses:Q.weapons[item].uses});assert.equal(s.drops.length,0);
 }
});
test('cada arma se agota después de tres ataques, incluso si se falla',()=>{
 for(const kind of Object.keys(Q.weapons)){
  const s=Q.create(),p=s.player;s.drops.push({kind,uses:3,x:p.x,y:p.y,readyAt:0});advance(s,1);
  Q.update(s,{attack:'jab'},1/120);advance(s,60);
  for(let n=2;n>=0;n--){
   Q.update(s,{attack:'jab'},1/120);assert.equal(p.attack.weapon,kind);
   const events=[];for(let i=0;i<75;i++)events.push(...Q.update(s,{},1/120));
   assert.equal(events.filter(v=>v===(Q.weapons[kind].ranged?'playerShot':'batHit')).length,1);
   assert.equal(p.weapon?.uses??0,n);assert.equal(events.includes('spent'),n===0);
  }
  Q.update(s,{attack:'jab'},1/120);assert.equal(p.attack.name,'jab');
 }
});
test('los disparos respetan el carril y el intercambio conserva los usos al reanudar',()=>{
 const s=Q.create(),p=s.player;p.weapon={kind:'carbine',uses:2};
 s.drops.push({kind:'bat',uses:1,x:p.x,y:p.y,readyAt:0});Q.update(s,{attack:'jab'},1/120);advance(s,60);
 assert.deepEqual(p.weapon,{kind:'bat',uses:1});assert.equal(s.drops[0].uses,2);
 assert.equal(Q.nearestDrop(s),null);p.x=s.drops[0].x;Q.update(s,{pickup:true},1/120);advance(s,60);assert.deepEqual(p.weapon,{kind:'carbine',uses:2});
 s.supplies=[];s.locked=true;s.pending=[];
 const target=(x,y,id)=>({kind:'batter',x,y,id,hp:50,maxHp:50,face:-1,act:'idle',age:0,stride:0,gaitWeight:0,stun:5});
 const near=target(p.x+175,p.y,1),far=target(p.x+240,p.y,2),other=target(p.x+55,p.y+40,3);
 s.enemies=[far,other,near];Q.update(s,{attack:'jab'},1/120);advance(s,21);
 assert.equal(near.hp,50-Q.moves.rifleShot.damage);assert.equal(other.hp,50);assert.equal(far.hp,50);
 assert.equal(p.weapon.uses,1);assert.ok(s.tracers.length);
 s.wave=1;s.enemies=[];advance(s,10);
 const resumed=Q.create(JSON.parse(JSON.stringify(Q.checkpoint(s))));
 assert.deepEqual(resumed.player.weapon,{kind:'carbine',uses:1});assert.equal(resumed.drops[0].uses,1);
 assert.equal(Q.create({version:2,checkpoint:2}).player.weapon,null);
});
test('recoger exige una pulsación en el suelo y una mano libre durante el contacto',()=>{
 const s=Q.create(),p=s.player,dt=1/120;
 s.drops.push({kind:'pistol',uses:3,x:p.x,y:p.y,readyAt:0});
 Q.update(s,{jump:true},dt);Q.update(s,{attack:'jab'},dt);
 assert.equal(p.act,'airkick');assert.equal(s.drops.length,1);advance(s,150);
 p.x=s.drops[0].x;
 Q.update(s,{attack:'jab',primaryPressed:false},dt);assert.equal(p.act,'jab');advance(s,45);
 Q.update(s,{attack:'jab',primaryPressed:true},dt);advance(s,12);
 assert.equal(p.weapon,null);assert.equal(p.act,'pickup');
 const hit=()=>{s.shots.push({kind:'shoot',x:p.x-4,y:p.y,dir:1,age:0});Q.update(s,{},dt);};
 hit();assert.equal(p.pickup,null);assert.equal(s.drops.length,1);
 advance(s,100);Q.update(s,{attack:'jab'},dt);advance(s,32);
 assert.equal(p.pickup.gripped,true);assert.deepEqual(p.weapon,{kind:'pistol',uses:3});
 hit();advance(s,100);assert.deepEqual(p.weapon,{kind:'pistol',uses:3});assert.equal(s.drops.length,0);
});

test('la caída toca el suelo una sola vez y el infectado se levanta antes de dar GO',()=>{
 for(const kind of ['infected','jet']){
  const s=Q.create(),p=s.player,dt=1/120;
  s.wave=Q.waves.findIndex(w=>w.cast.some(c=>c.kind===kind));p.x=Q.waves[s.wave].x-79;
  let n;for(let i=0;i<700&&!n;i++){Q.update(s,{guard:true},dt);n=s.enemies.find(e=>e.kind===kind&&!e.entry);}
  assert.ok(n);s.enemies=[n];s.pending=[];n.hp=1;n.stun=4;p.x=n.x-35;p.y=n.y;p.face=1;
  const events=[];Q.update(s,{attack:'kick'},dt);
  for(let i=0;i<100;i++){events.push(...Q.update(s,{},dt));if(n.down?.landed)assert.equal(n.z,0);}
  assert.equal(events.filter(e=>e==='land').length,1);assert.ok(n.down.landed);assert.equal(s.locked,true);
  const slide=n.x;advance(s,25);assert.equal(n.x,slide);
  if(kind==='infected'){
   for(let i=0;i<70;i++)events.push(...Q.update(s,{},dt));
   assert.ok(n.rise>0);assert.equal(events.includes('clear'),false);assert.equal(events.includes('knockout'),false);
   assert.ok(n.hp>0);advance(s,90);assert.equal(n.rise,0);
   p.x=n.x-40;p.y=n.y;p.face=1;Q.update(s,{attack:'uppercut'},dt);
   for(let i=0;i<230;i++)events.push(...Q.update(s,{},dt));
   assert.equal(events.filter(e=>e==='rise').length,1);assert.equal(events.filter(e=>e==='knockout').length,1);
  }else advance(s,135);
  assert.equal(s.enemies.length,0);assert.equal(s.locked,false);
 }
});

test('las cinco técnicas de Varela tienen aviso, alcance real, esquiva y recuperación',()=>{
 for(const [kind,sequence] of [['scientist',['flask','gas']],['lizard',['tail','leap','acid']]]){
  for(const dodge of [false,true]){
   const s=Q.create(),p=s.player,dt=1/120;s.wave=17;s.locked=true;s.arenaLeft=7100;s.pending=[];
   const n={kind,x:7500,y:345,z:0,hp:Q.foes[kind].hp,maxHp:Q.foes[kind].hp,turn:0,cool:0,
     face:-1,id:1,age:0,act:'idle',stride:0,gaitWeight:0};
   s.enemies=[n];
   for(const move of sequence){
    p.x=n.x-51;p.y=n.y;p.face=1;p.immune=0;p.stun=0;const before=p.hp;
    for(let j=0;j<160&&!n.tech;j++)Q.update(s,{},dt);
    assert.equal(n.tech.kind,move);const phases=new Set();let apex=0;
    for(let j=0;j<450&&n.tech;j++){
     const phase=Q.techPhase(n);phases.add(phase);
     if(phase==='windup')assert.equal(p.hp,before,move);
     Q.update(s,dodge?{down:true}:{},dt);apex=Math.max(apex,n.z);
    }
    assert.deepEqual([...phases],['windup','active','recovery'],move);
    if(move==='leap')assert.ok(apex>95);
    assert.equal(p.hp,dodge?before:before-Q.techniques[move].damage,move);
   }
  }
 }
});

test('los golpes durante el aviso no cancelan a Varela y contraatacar durante su recuperación hace más daño',()=>{
 for(const kind of ['scientist','lizard']){
  const s=Q.create(),p=s.player,dt=1/120;s.wave=17;s.locked=true;s.arenaLeft=7100;s.pending=[];
  const n={kind,x:7500,y:355,z:0,hp:Q.foes[kind].hp,maxHp:Q.foes[kind].hp,turn:0,cool:0,face:-1,id:1,age:0,act:'idle',stride:0,gaitWeight:0};
  s.enemies=[n];p.x=n.x-44;p.y=n.y;p.face=1;
  Q.update(s,{},dt);const attack=n.tech;
  Q.update(s,{attack:'jab'},dt);advance(s,19);assert.equal(n.tech,attack);assert.equal(Q.techPhase(n),'windup');
  const windupDamage=n.maxHp-n.hp;assert.ok(windupDamage>0);
  const events=[];for(let i=0;i<240&&n.tech===attack&&Q.techPhase(n)!=='recovery';i++)events.push(...Q.update(s,{guard:true},dt));
  assert.ok(events.includes(attack.kind));assert.equal(n.tech,attack);assert.equal(Q.techPhase(n),'recovery');
  const before=n.hp;Q.update(s,{attack:'jab'},dt);advance(s,20);
  assert.ok(before-n.hp>windupDamage);
 }
});

test('GO da tiempo a leerlo al despejar una ronda incluso cerca de la siguiente entrada',()=>{
 const s=Q.create();s.player.x=Q.waves[0].x;advance(s,1);
 s.pending=[];s.enemies=[];s.player.x=s.arenaLeft+765;advance(s,1);
 assert.equal(s.wave,1);assert.equal(s.age,s.goSince);advance(s,60);assert.equal(s.locked,false);
 advance(s,32);assert.ok(s.locked);
});
test('Centella is a persistent profile unlock with fuel-free flight, eye rays and reflected hostile rounds',()=>{
 const data=new Map(),store={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)},profile=Progress.load(store);
 const p=P.createPlayer(),e=require('../mission-combat').create(A.createInventory());
 assert.ok(!Z.forms(p,true).includes('hero'));profile.heroUnlocked=true;Progress.save(profile,store);
 Progress.apply(Progress.load(store),p,e,true);assert.ok(Z.change(e,p,'hero'));
 p.fuel=0;const floor=[{x:0,y:p.y,w:2000,kind:'ground',thickness:30}],y=p.y;
 P.step(p,{jetpackPressed:true,up:true},1/60,floor);for(let i=0;i<30;i++)P.step(p,{up:true},1/60,floor);
 assert.equal(A.movementInput(p,{fire:true,up:true}).up,true);assert.ok(p.heroFlight&&p.y<y-50);assert.equal(p.fuel,0);P.step(p,{jetpackPressed:true},1/60,floor);assert.equal(p.heroFlight,false);
 const ammo=JSON.stringify(e.inventory.ammo),ray=A.fire(e.inventory,p).bullets[0];assert.ok(ray.eyeRay&&ray.y<p.y-35);assert.equal(JSON.stringify(e.inventory.ammo),ammo);
 const shot={enemy:true,vx:-230,vy:4,life:0};assert.ok(A.reflect(p,shot));assert.equal(shot.enemy,false);assert.equal(shot.vx,230);assert.ok(shot.life>0);
 assert.equal(A.reflect(p,shot),false);assert.equal(A.reflect(p,{enemy:true,tankMissile:true}),false);
});
