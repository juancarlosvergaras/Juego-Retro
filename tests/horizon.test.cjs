const test=require('node:test'),assert=require('node:assert/strict');
const W=require('../horizon-world'),R=require('../horizon-renderer'),Campaign=require('../campaign');
const step=1/120;
function sail(s){
  const next=W.items.find(o=>o.kind!=='mine'&&o.z>s.route);
  const bend=W.center(s.route+30)-W.center(s.route);
  const target=next&&next.z-s.route<230?next.x-W.center(next.z):0;
  return {fire:true,special:true,x:W.clamp((target-s.lane+bend*.75-s.slide*.2)/13,-1,1),y:-1,boost:Math.abs(bend)<5};
}
const Rig=require('../oil-rig'),Cenit=require('../cenit-combat');
const {dodge}=require('./apoyo-contramaestre.cjs');
function climb(s){
  const r=s.rig,p=r.p;
  if(r.deck<4){
    const dx=Rig.ladders[r.deck].x-p.x;
    return Math.abs(dx)>12?{x:Math.sign(dx),run:true,fire:true}:{y:-1,fire:true};
  }
  const b=r.boss,dx=b.x-p.x;
  // Esquiva leyendo los avisos (apoyo-contramaestre.cjs) y dispara en cuanto queda libre.
  const o=dodge({p,b,r});if(!o.x&&!o.y&&!o.jump&&Math.sign(dx)!==p.facing)o.x=Math.sign(dx);
  return {...o,fire:true,special:r.grenade<=0};
}
test('las armas permiten atravesar el delta, abordar y ganar solo después de combatir en la cima',()=>{
  let s=W.create(9);const events=[];
  while(!s.rig&&s.phase==='play'&&s.t<150){
    const previous=s.player.y,notes=W.update(s,sail(s),step);
    if(notes.some(e=>e.type==='jump')){
      assert.ok(Math.abs(s.player.y-previous)<.4,'el casco mantiene la altura en el borde de la rampa');
      assert.ok(s.player.y-W.swell(s.player.x,s.player.z,s.t)>=2,'despega desde el extremo elevado');
    }
    events.push(...notes);
  }
  assert.equal(s.phase,'play');assert.equal(s.checkpoint,3);assert.equal(s.rig.deck,0);
  // Sube con la pistola: la AK que se entrega en la torre es de apoyo desde que hace la mitad de daño.
  const arm=q=>Object.assign(Rig.equip(q).e.inventory,{owned:[1,3,5],selected:3,ammo:{3:600,5:300}});arm(s);
  const count=type=>events.filter(e=>e.type===type).length;
  assert.ok(count('jump')>=8&&count('gate')===0);assert.equal(count('splash'),count('jump'));
  assert.ok(count('torpedo')>10&&count('stern')>2);assert.ok([...s.awards].some(id=>id.startsWith('patrol-')));
  assert.equal(count('won'),0);
  while(s.phase==='play'&&s.t<210)events.push(...W.update(s,climb(s),step));
  // El cazador de prueba juega bien, pero no perfecto: puede caer una vez ante el Contramaestre
  // y, como nunca cambia de arma, vuelve con el cargador que trajo a la torre.
  if(s.phase==='lost'){
    assert.equal(s.hp,0);assert.equal(s.checkpoint,5);
    s=W.retry(s);arm(s);
    while(s.phase==='play'&&s.t<90)events.push(...W.update(s,climb(s),step));
  }
  assert.equal(s.checkpoint,5);assert.equal(s.phase,'won');assert.equal(count('won'),1);
  assert.equal(count('board'),1);assert.equal(count('boss'),1);assert.equal(count('foremanDown'),1);
});
test('el abordaje conserva el progreso y la reaparición funciona en cada cubierta de control',()=>{
  const s=W.create(9);s.checkpoint=2;s.route=W.riverLength-.1;s.awards.add('gate25');s.score=180;
  W.update(s,{},step);assert.ok(s.rig);
  for(const cp of [3,4,5]){
    const next=W.retry({...s,checkpoint:cp});
    assert.equal(next.route,W.riverLength);assert.equal(next.grace,5);assert.equal(next.rig.deck,(cp-3)*2);
    assert.deepEqual([...next.awards],['gate25']);assert.equal(next.score,180);assert.equal(next.phase,'play');
    W.update(next,{fire:true},step);
    const copy=W.restore(9,JSON.parse(JSON.stringify(W.snapshot(next))));
    for(let i=0;i<65;i++){W.update(next,{x:1},step);W.update(copy,{x:1},step);}
    assert.deepEqual(W.snapshot(next),W.snapshot(copy));assert.notEqual(next.rig.p,copy.rig.p);
  }
  const old=W.snapshot(W.create(9));delete old.wave;old.route=1950;old.rivals=[{z:900,lane:5,speed:80}];
  assert.equal(W.restore(9,old).wave,4);assert.equal(W.restore(9,old).rivals.length,0);
});
test('las patrulleras de proa se aproximan y las de popa llegan desde atrás antes de abrir fuego',()=>{
  for(const wave of [0,1]){
    const s=W.create(9);s.wave=wave;s.route=51+wave*485;s.player.z=s.route;
    W.update(s,{},step);const n=s.rivals[0];
    assert.equal(Math.sign(n.z-s.route),wave?-1:1);assert.equal(n.heading,wave?1:-1);
    const before=n.z;W.update(s,{fire:true,special:true},step);assert.ok(wave?n.z>before:n.z<before);
    assert.equal(s.shots.filter(b=>b.kind==='seaRound').length,2);
    const q=s.shots.find(b=>b.kind==='torpedo');assert.equal(q.dir,wave?-1:1);
    if(wave){
      assert.equal(q.target,n.id);
      for(let k=0;k<170;k++)W.update(s,{},step);
      assert.ok(s.awards.has(n.id));assert.ok(!s.shots.some(b=>b.enemy));
    }
  }
});
test('el contramaestre anticipa cinco ataques diferentes y el barril golpea cubierta y rueda',()=>{
  const s=W.retry({...W.create(9),checkpoint:5}),r=s.rig,log=[],found=new Set();
  r.p.x=75;
  let rolling=false;
  for(let j=0;j<2400;j++){
    for(const e of W.update(s,{},step))if(e.type.startsWith('foreman'))log.push(e);
    for(const h of r.hazards){found.add(h.kind);if(h.kind==='barrel'&&Math.abs(h.y-(Rig.floors[4]-13))<1&&Math.abs(h.angle)>2)rolling=true;}
    if(new Set(log.filter(e=>e.type==='foremanStrike').map(e=>e.attack)).size===5&&found.has('wave'))break;
  }
  const strikes=log.filter(e=>e.type==='foremanStrike').map(e=>e.attack);
  assert.equal(new Set(strikes.slice(0,5)).size,5);assert.ok(rolling);
  for(const k of ['barrel','wrench','wave','hook'])assert.ok(found.has(k),k);
  for(const name of strikes)assert.ok(log.findIndex(e=>e.type==='foremanTell'&&e.attack===name)<log.findIndex(e=>e.type==='foremanStrike'&&e.attack===name));
});
test('en cenital las tres escoltas conservan su posición en pantalla y se pueden derribar',()=>{
  const s=W.create(10),events=[];
  for(let k=0;k<480;k++)events.push(...W.update(s,{},step));
  const guards=s.enemies.filter(n=>n.mission==='station');
  assert.equal(guards.length,3);assert.ok(guards.every(n=>n.settled));
  const positions=guards.map(n=>R.project(R.camera(s),n));
  for(let k=0;k<880;k++)W.update(s,{x:k<410?1:-1,y:k<450?-1:1,boost:k%180<90},step);
  for(const [i,n] of guards.entries()){
    assert.ok(s.enemies.includes(n));const at=R.project(R.camera(s),n);
    assert.ok(Math.abs(at[0]-positions[i][0])<.1&&Math.abs(at[1]-positions[i][1])<.1);
    assert.ok(at[0]>20&&at[0]<620&&at[1]>35&&at[1]<180);
  }
  assert.ok(s.enemies.length<=5);
  const n=guards[1];for(let k=0;k<700&&n.hp>0;k++)W.update(s,{x:W.clamp((n.x-s.player.x)/3,-1,1),fire:true},step);
  assert.ok(s.awards.has(n.id));
});
test('en ambas vistas el refuerzo anunciado cruza desde atrás y da tiempo para verlo antes de disparar',()=>{
  for(const three of [false,true]){
    const s=W.create(10);if(three){s.route=W.turnAt+W.orbitLength+44;s.player.z=s.route;s.player.yaw=1.3;s.nextWave=Math.floor(s.route/555);}
    const events=W.update(s,{},step);
    assert.ok(events.some(e=>e.type==='rearWing'));
    const n=s.enemies.find(e=>e.fromRear);assert.ok(n);
    const ahead=()=>(n.x-s.player.x)*Math.sin(s.player.yaw)+(n.z-s.player.z)*Math.cos(s.player.yaw);
    assert.ok(ahead()<-65);let seen=0;
    for(let k=0;k<570;k++){
      W.update(s,{x:three?.25:0,boost:three},step);
      const at=R.project(R.camera(s),n);
      if(at&&at[0]>0&&at[0]<640&&at[1]>0&&at[1]<360&&ahead()>0)seen+=step;
      if(n.settled||three&&n.mission==='intercept')break;
      assert.ok(s.enemies.includes(n));assert.ok(!n.settled&&(!three||n.mission==='overtake'));
    }
    assert.ok(seen>.4);assert.ok(ahead()>30);assert.ok(n.fire>.8);
  }
});
test('el Cénit conserva posición y orientación bajo fuego, al esquivar, guardar y reintentar',()=>{
  const s=W.retry({...W.create(10),checkpoint:2}),boss=s.enemies[0];
  const coords=n=>[n.x,n.y,n.z,n.yaw],anchor=coords(boss);let shots=0;
  for(const q of boss.turrets)q.hp=0;Cenit.tally(boss);
  for(let k=0;k<1320;k++){
    W.update(s,{x:k%350<175?1:-1,y:k%260<130?.65:-.65,boost:k%400<180},step);
    const at=R.project(R.camera(s),boss);
    assert.deepEqual(coords(boss),anchor);assert.ok(at&&at[0]>40&&at[0]<600&&at[1]>16&&at[1]<334);
    shots+=Number(s.shots.some(b=>b.enemy));
  }
  assert.ok(shots>0&&boss.coreOpen);
  const copy=W.restore(10,JSON.parse(JSON.stringify(W.snapshot(s))));
  for(let k=0;k<18;k++){W.update(s,{x:.5},step);W.update(copy,{x:.5},step);}
  assert.deepEqual(W.snapshot(s),W.snapshot(copy));
  const legacy=W.snapshot(s);delete legacy.enemies[0].anchored;const loaded=W.restore(10,legacy);
  assert.ok(loaded.enemies[0].anchored);assert.equal(loaded.enemies[0].hp,boss.hp);
  assert.ok(W.retry(s).enemies[0].anchored);
});
test('el casco cerrado del Cénit rebota las balas, las torretas caen y el núcleo abierto recibe daño doble',()=>{
  const s=W.retry({...W.create(10),checkpoint:2}),n=s.enemies[0];
  function hit(x,y){
    const hp=n.hp;
    s.shots.push({x:n.x+x,y:n.y+y,z:n.z-9,vx:0,vy:0,vz:330,kind:'tracer',life:1,damage:2});
    W.update(s,{},.05);return hp-n.hp;
  }
  const S=Cenit.SCALE,near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' y no '+b),T=n.turrets[1];
  near(hit(0,0),0);near(hit(T.x*S,(T.y+1)*S),2);near(hit(60*S,30*S),0);
  for(const q of n.turrets)q.hp=0;Cenit.tally(n);near(hit(0,0),4);near(hit(20*S,4*S),2);near(hit(41*S,18*S),0);near(hit(0,-13*S),0);
});
test('el avión recorre ambos modos y derriba al Cénit con cañón y misiles sin cambiar el modelo',()=>{
  const s=W.create(10),events=[],fly=require('./apoyo-vuelo.cjs').pilot();let previous=null,orbitFrames=0,midTime=0;s.harm=.7;
  while(s.phase==='play'&&s.t<330){
    // En el cambio de vista se pilota suave: ahí solo se mide que la cámara no dé saltos.
    events.push(...W.update(s,s.blend>0&&s.blend<1?{fire:true,x:.32*Math.sin(s.t*.32),y:.2*Math.cos(s.t*.66)}:fly(s),step));
    const xy=R.project(R.camera(s),s.player);
    assert.ok(xy&&xy[0]>0&&xy[0]<640&&xy[1]>0&&xy[1]<360,s.route.toFixed(0)+': '+xy);
    if(s.blend>0&&s.blend<1){orbitFrames++;if(s.blend>=.5&&!midTime)midTime=s.t;
      assert.ok(Math.hypot(xy[0]-previous[0],xy[1]-previous[1])<2);}
    previous=xy;
  }
  assert.equal(s.phase,'won');assert.ok(orbitFrames>480);assert.ok(midTime/s.t>.3&&midTime/s.t<.75,'mitad '+(midTime/s.t).toFixed(2));if(process.env.VUELO)console.log('giro',midTime.toFixed(0),'fin',s.t.toFixed(0),'blindaje',s.hp);
  assert.equal(events.filter(e=>e.type==='duquesa'&&e.act==='down').length,1);
  // En medio de la caldera pelea el Ala Negra; el reloj espera a que caiga.
  assert.equal(events.filter(e=>e.type==='ala'&&e.act==='enter').length,1);assert.ok(s.awards.has('ala-negra'));
  for(const type of ['boss','blast','missile','gun','won'])assert.ok(events.some(e=>e.type===type),type);
});
test('guardar durante el giro conserva posición, proyectiles y el encuadre en la siguiente actualización',()=>{
  const s=W.create(10);s.route=W.turnAt+W.orbitLength*.56;s.player.z=s.route;
  W.update(s,{x:.6,fire:true},step);const copy=W.restore(10,JSON.parse(JSON.stringify(W.snapshot(s))));
  for(let j=0;j<25;j++){W.update(s,{x:.3,y:-.4},step);W.update(copy,{x:.3,y:-.4},step);}
  assert.deepEqual(W.snapshot(s),W.snapshot(copy));assert.deepEqual(R.camera(s),R.camera(copy));
});
test('Nueva York abre el delta y solo ganar el delta abre Último vector',()=>{
  assert.equal(Campaign.available('m9',8,[6],false),false);assert.equal(Campaign.available('m9',8,[6,8],false),true);
  assert.equal(Campaign.available('m10',8,[6,8],false),false);assert.equal(Campaign.available('m10',9,[6,8,9],false),true);
});

test('el casco acusa el fuego de una patrullera y el abordaje lateral separa ambos cascos',()=>{
  const s=W.create(9);s.wave=200;s.player.z=s.route=800;s.lane=0;
  const patrol=(dz,lane)=>({id:'control',z:s.route+dz,x:W.center(s.route+dz)+lane,y:0,lane,baseLane:lane,origin:'bow',heading:-1,age:1,hp:8,reload:0,phase:0,flash:0});
  s.rivals=[patrol(84,7)];const events=[];
  for(let i=0;i<180;i++)events.push(...W.update(s,{},step));
  assert.ok(events.some(e=>e.type==='patrolGun'));assert.ok(s.hp<100);
  s.grace=0;s.rivals=[patrol(3,s.lane)];const last=s.hp;
  assert.ok(W.update(s,{},step).some(e=>e.type==='ram'));
  assert.ok(s.hp<last);assert.ok(Math.abs(s.player.x-s.rivals[0].x)>4);
  assert.ok(W.items.every(o=>o.kind!=='gate'));
});
test('un fusilero hiere al soldado en cubierta y el daño continúa tras guardar y reanudar',()=>{
  let s=W.retry({...W.create(9),checkpoint:3});s.grace=0;
  for(let i=0;i<700&&s.hp===100;i++)W.update(s,{},step);
  assert.ok(s.hp>0&&s.hp<100);
  const health=s.hp;s=W.restore(9,JSON.parse(JSON.stringify(W.snapshot(s))));
  for(let i=0;i<700&&s.hp===health;i++)W.update(s,{},step);
  assert.ok(s.hp<health);
});

test('el modo de prueba solo protege el casco y al soldado al activar invulnerabilidad',()=>{
  const s=W.create(9);s.route=s.player.z=800;s.player.x=W.center(800);s.wave=200;s.grace=0;
  const collide=()=>{s.rivals=[{id:'control',z:s.route+3,x:s.player.x,y:0,lane:s.lane,baseLane:s.lane,origin:'bow',heading:-1,age:1,hp:8,reload:5,phase:0,flash:0}];W.update(s,{},step);};
  s.god=true;collide();assert.equal(s.hp,100);
  s.god=false;collide();assert.ok(s.hp<100);
  const rig=W.retry({...W.create(9),checkpoint:3});rig.grace=0;rig.god=true;
  for(let i=0;i<850;i++)W.update(rig,{},step);
  assert.equal(rig.hp,100);rig.god=false;
  for(let i=0;i<850&&rig.hp===100;i++)W.update(rig,{},step);
  assert.ok(rig.hp<100);
});
test('el checkpoint de la torre conserva forma, arma y munición tras perder una vida',()=>{
  const s=W.retry({...W.create(9),checkpoint:3}),rig=require('../oil-rig');
  const gear=rig.equip(s,undefined,{form:'wolf'});
  gear.e.inventory.ammo[5]=112;
  const next=W.retry(s),again=rig.equip(next);
  assert.equal(next.rig.p.form,'wolf');assert.equal(again.e.inventory.selected,gear.e.inventory.selected);
  assert.equal(again.e.inventory.ammo[5],112);
});

test('la patrulla de la torre usa la vista y el oído del fusilero y admite guardados anteriores',()=>{
  const s=W.retry({...W.create(9),checkpoint:3}),r=s.rig,n=r.guards[0];s.god=true;
  n.facing=1;W.update(s,{},step);assert.equal(n.alert,false);
  W.update(s,{fire:true},step);assert.ok(n.alert);assert.equal(n.awareness,'sound');
  const old=n.x;for(let i=0;i<105;i++)W.update(s,{},step);
  assert.ok(n.x<old-10&&n.facing===-1&&n.runCycle>0);
  const data=W.snapshot(s);data.rig.guards=[{deck:0,home:396,id:n.id,x:n.x,y:n.y,face:-1,hp:2,dead:0,scriptedAI:true}];
  const restored=W.restore(9,data);W.update(restored,{},step);
  const guard=restored.rig.guards[0];assert.equal(guard.kind,'rifle');assert.ok(guard.hp>0&&guard.hp<guard.maxHp&&guard.alert);
});
test('los poderes y mejoras comprados funcionan en cubierta y el rayo y el dron conservan sus blancos al reanudar',()=>{
  const Progress=require('../progression'),profile=Progress.fresh();profile.wallet=90000;
  for(const id of ['melee','damage','skill','speed','shield','flame','orbital','drone','turret','cryo','wave','heal'])
    assert.equal(Progress.buy(profile,id).ok,true,id);
  const s=W.retry({...W.create(9),checkpoint:3});s.grace=0;
  const r=s.rig,n=r.guards[0],gear=Rig.equip(s,profile);n.hp=n.maxHp=500;
  n.x=r.p.x+70;n.frozen=20;
  assert.deepEqual([r.p.maxJumps,r.p.fuelMax,r.p.speedBonus,r.p.damageBonus,r.p.rateBonus,r.p.regenLevel,r.p.shield,gear.e.maxHp],[3,1476,1.08,1.1,1.1,1,10,110]);
  for(const id of ['cryo','wave','turret','heal','flame','drone','orbital']){
    profile.equipped=id;if(id==='heal')gear.e.hp--;
    W.update(s,{power:true},step);assert.ok(gear.powers.cooldowns[id]>0,id);
  }
  assert.ok(n.hp<500&&n.frozen>0&&gear.powers.turrets.length===1&&gear.powers.flame>0&&gear.e.hp===gear.e.maxHp);
  const saved=W.snapshot(s),copy=W.restore(9,JSON.parse(JSON.stringify(saved))),restored=Rig.equip(copy,profile);
  assert.equal(restored.powers.drones[0].target,copy.rig.guards[0]);assert.ok(restored.powers.beams[0].hits instanceof Set);
  for(let j=0;j<62;j++)W.update(copy,{},step);
  assert.ok(restored.powers.beams[0].hits.has(copy.rig.guards[0]));
  const again=W.restore(9,JSON.parse(JSON.stringify(W.snapshot(copy)))),resumed=Rig.equip(again,profile);
  assert.ok(resumed.powers.beams[0].hits.has(again.rig.guards[0]));
});

test('el contramaestre cae desde su altura, apoya el cuerpo y mantiene la pose antes del epílogo',()=>{
  for(const height of [0,62]){
    let s=W.retry({...W.create(9),checkpoint:5});
    const roof=Rig.floors[4],notes=[],frames=new Set();
    Object.assign(s.rig.boss,{move:'stomp',hp:0,y:roof-height});
    let lastY=s.rig.boss.y;
    for(let i=0;i<360&&s.phase==='play';i++){
      notes.push(...W.update(s,{},step));
      const boss=s.rig.boss;
      assert.ok(boss.y>=lastY&&boss.y<=roof);lastY=boss.y;
      if(i===0&&height)assert.ok(boss.y<roof-60);
      frames.add(Rig.collapseFrame(boss.groundedAge));
      if(i===72)s=W.restore(9,JSON.parse(JSON.stringify(W.snapshot(s))));
    }
    assert.deepEqual([...frames],[0,1,2,3,4,5,6,7]);
    assert.equal(s.phase,'won');assert.ok(s.rig.boss.groundedAge>=1.8);
    for(const type of ['foremanDown','foremanImpact','won'])assert.equal(notes.filter(n=>n.type===type).length,1);
  }
});

test('las oleadas presentan los siete modelos incluso con las tres escoltas originales en su puesto',()=>{
  const models=new Set(),s=W.create(10);s.god=true;
  for(let k=0;k<200/step&&s.route<require('../cenit-puerto').BOSS-40;k++){W.update(s,{},step);for(const n of s.enemies)models.add(n.model);}
  assert.deepEqual(models,new Set(require('../cenit-combat').fleet.map(m=>m.id)));
});
test('la derrota del Cénit conserva sus ocho poses al guardar y entrega una sola victoria',()=>{
  const s=W.retry({...W.create(10),checkpoint:2}),b=s.enemies[0];
  for(const q of b.turrets)q.hp=0;b.core=1;Cenit.tally(b);s.shots.push({x:b.x,y:b.y,z:b.z-3,vx:0,vy:0,vz:300,kind:'tracer',life:1,damage:3});
  const notes=[],seen=new Set();let current=s;
  for(let i=0;i<510&&current.phase==='play';i++){
    notes.push(...W.update(current,{},step));const boss=current.enemies[0];
    if(boss.defeat!=null)seen.add(Math.min(7,Math.floor(boss.defeat/2.60*8)));
    if(i===130)current=W.restore(10,JSON.parse(JSON.stringify(W.snapshot(current))));
  }
  assert.equal(current.phase,'won');assert.equal(seen.size,8);
  for(const event of ['cenitDown','hullBreak','won'])assert.equal(notes.filter(n=>n.type===event).length,1);
  assert.equal(current.shots.length,0);
});
test('los charcos de plasma del zombi siguen sobre su cubierta tras guardar y reanudar',()=>{
  const s=W.retry({...W.create(9),checkpoint:3}),gear=Rig.equip(s);
  const deck=Rig.platforms[1];gear.e.playerPools=[{x:deck.x+90,y:deck.y,surface:deck,age:.2,life:4,radius:34}];
  gear.e.plasmaDrips=[{x:deck.x+120,y:deck.y-30,vx:0,vy:40,surface:deck,age:0,life:1}];
  const copy=W.restore(9,JSON.parse(JSON.stringify(W.snapshot(s)))),restored=Rig.equip(copy);
  assert.equal(restored.e.playerPools.length,1);assert.equal(restored.e.playerPools[0].surface,deck);
  assert.equal(restored.e.plasmaDrips[0].surface,deck);
  require('../zombie-form').advancePlasma(restored.e,copy.rig.p,1/120,Rig.platforms);
  assert.equal(restored.e.playerPools.length>=1,true);
});
test('el refuerzo de fusil al abordar no se acumula al reiniciar la misión una y otra vez',()=>{
  const ammo=start=>{const s=W.retry({...W.create(9),checkpoint:3});delete s.rig.respawnKit;return Rig.equip(s,undefined,{inventory:{owned:[1,3,5],selected:5,ammo:{3:20,5:start}}}).e.inventory.ammo[5];};
  assert.equal(ammo(100),400);assert.equal(ammo(400),600);assert.equal(ammo(600),600);assert.equal(ammo(900),900);
});
test('reintentar en la misión 10 conserva los derribos del parte',()=>{
  const s=W.create(10);s.kills=24;s.checkpoint=2;const next=W.retry(s);
  assert.equal(next.kills,24);
  const src=require('fs').readFileSync(require('path').join(__dirname,'..','level-ten-game.js'),'utf8');
  assert.match(src,/\['Aeronaves derribadas',String\(count\('wing'\)\)\]/);
});
