const {test}=require('node:test'),assert=require('node:assert/strict');
const W=require('../horizon-world'),R=require('../horizon-renderer'),Rig=require('../oil-rig');
const Road=require('../road-war'),P=require('../physics'),A=require('../arsenal'),Combat=require('../mission-combat');
const dt=1/120,rig=()=>W.retry({...W.create(9),checkpoint:3});
function delta(z,wave=Math.ceil((z-50)/485)){
  const s=W.create(9);
  s.route=s.player.z=z;s.player.x=W.center(z);s.wave=wave;return s;
}
test('la mira de la moto dirige el proyectil desde la boca del arma incluso hacia atrás',()=>{
  for(const pointer of [{x:710,y:201},{x:48,y:428}]){
    const s=Road.create({distance:120}),e=Combat.create(A.createInventory());
    const p=Object.assign(P.createPlayer(),{x:220,lane:414,y:414,form:'soldier'});
    Road.skipIntro(s);Road.update(s,p,e,{pointer,fire:true},dt);
    const b=s.bullets.find(b=>!b.enemy),dx=pointer.x-b.x,dy=pointer.y-b.y;
    assert.ok(dx*b.vx+dy*b.vy>0);
    assert.ok(Math.abs(dx*b.vy-dy*b.vx)<1e-6);
  }
});
test('la mira conserva el punto de pantalla en el agua y en vuelo 3D',()=>{
  for(const level of [9,10]){
    const s=W.create(level);s.blend=1;s.player.yaw=.3;s.player.pitch=.12;
    for(const [x,y] of [[91,74],[525,240]]){
      const a=R.aim(s,x,y),[u,v]=R.project(R.camera(s),a);
      assert.ok(Math.hypot(x-u,y-v)<1e-6);
    }
  }
});
test('el avión alcanza un caza lateral y puede apuntar a las torretas del Cénit',()=>{
  for(const checkpoint of [0,2]){
    const s=W.retry({...W.create(10),checkpoint});s.god=true;
    if(!checkpoint){
      s.blend=1;s.route=s.player.z=W.turnAt+W.orbitLength+20;s.nextWave=14;
      s.enemies.push({id:'wing',kind:'escort',mission:'intercept',age:0,phase:0,flash:0,fire:3,
        hp:5,x:44,y:34,z:s.player.z+85,yaw:Math.PI});
    }
    const target=s.enemies.find(n=>checkpoint?n.kind==='carrier':n.id==='wing');
    const hp=target.hp;
    for(let i=0;i<170&&target.hp===hp;i++){
      // Del Cénit se apunta a la pieza que toca romper; del caza, al caza.
      const spot=checkpoint?W.targets(s)[0]:target,aim=R.aim(s,...R.project(R.camera(s),spot));
      assert.equal(aim.id,spot.id);
      W.update(s,{fire:true,aim},dt);
    }
    assert.ok(target.hp<hp);
  }
});
test('los cañones del yate alcanzan ambos robots aéreos y el torpedo solo busca embarcaciones',()=>{
  for(const wave of [2,5]){
    const s=delta(50+wave*485,wave);s.god=true;
    for(let i=0;i<400;i++)W.update(s,{},dt);
    const target=s.rivals.find(n=>n.airborne);
    for(let i=0;i<240&&target.hp>0;i++){
      const aim=R.aim(s,...R.project(R.camera(s),target));
      assert.equal(aim.id,target.id);
      W.update(s,{fire:true,special:true,aim},dt);
      if(!i){
        assert.ok(s.shots.some(b=>b.kind==='seaRound'&&b.vy>0));
        assert.notEqual(s.shots.find(b=>b.kind==='torpedo').target,target.id);
      }
    }
    assert.ok(target.hp<=0);
  }
});
test('el daño indica procedencia, lado y pérdida real durante la protección temporal',()=>{
  const s=delta(0),shot={enemy:true,x:s.player.x,z:1,y:1,vx:0,vz:0,life:1,source:'Dron',originX:s.player.x+25,damage:5};
  s.shots.push({...shot},{...shot});W.update(s,{},dt);
  assert.equal(s.hp,95);assert.equal(s.impact.source,'Dron');assert.equal(s.impact.loss,5);
  assert.equal(s.impact.side,1);assert.ok(s.impact.until>s.t);
  assert.equal(W.snapshot(s).impact,undefined);
});
test('el salto conserva su parábola al guardar en el aire y genera un único amerizaje',()=>{
  const ramp=W.items.find(o=>o.kind==='ramp');
  let s=delta(ramp.z-.1);s.lane=ramp.x-W.center(s.route);
  assert.ok(W.update(s,{},dt).some(e=>e.type==='jump'));
  const {flightY,vy}=s;
  s=W.restore(9,JSON.parse(JSON.stringify(W.snapshot(s))));
  for(let j=0;j<24;j++)W.update(s,{},dt);
  assert.ok(Math.abs(s.player.y-(flightY+vy*.2-12*.2**2))<1e-6);
  let splashes=0;
  for(let j=0;j<160;j++)splashes+=W.update(s,{},dt).filter(e=>e.type==='splash').length;
  assert.equal(splashes,1);assert.equal(s.air,0);
});
test('el atraque centra el casco y desacelera incluso manteniendo el turbo',()=>{
  const s=delta(W.riverLength-221);s.lane=17;s.speed=108;
  for(let i=0;i<1800&&!s.rig;i++){
    if(s.route>W.riverLength-4){assert.ok(s.speed<22);assert.ok(Math.abs(s.lane)<1);}
    W.update(s,{boost:true,x:1},dt);
  }
  assert.ok(s.rig);assert.equal(s.shots.length,0);assert.equal(s.speed,0);
});
test('los guardias mantienen su cubierta bajo fuego y al reanudar una partida anterior',()=>{
  const s=rig();s.god=true;
  for(let j=0;j<900;j++)W.update(s,{fire:true},dt);
  const guards=s.rig.guards.filter(n=>n.deck>0);
  assert.equal(guards.length,6);
  for(const n of guards)assert.equal(n.ground,Rig.platforms[n.deck]);
  const save=W.snapshot(s),guard=save.rig.guards.find(n=>n.deck===2);
  Object.assign(guard,{grounded:true,ground:Rig.platforms[0],y:Rig.platforms[0].y});
  const restored=W.restore(9,save).rig.guards.find(n=>n.id===guard.id);
  assert.equal(restored.ground,Rig.platforms[2]);assert.equal(restored.y,Rig.platforms[2].y);
});
test('la mira se desactiva en cubierta y en las escenas, y apunta en todas las vistas del vuelo',()=>{
  const s=rig(),jet=W.create(10);
  assert.equal(R.aim(s,430,75),null);
  W.update(s,{aim:{x:430,y:70},fire:true},dt);
  assert.ok(s.rig.gear.e.bullets.some(b=>b.vx>0&&b.vy===0));
  for(const blend of [0,.5,.999]){
    jet.blend=blend;assert.ok(R.aim(jet,100,180));
  }
  // Desde arriba, el puntero se traduce a un punto a la altura del avión.
  jet.blend=0;assert.ok(Math.abs(R.aim(jet,430,75).y-jet.player.y)<.01);
  jet.blend=1;assert.ok(R.aim(jet,100,180));
  assert.equal(R.aim({...jet,opening:3},100,180),null);assert.equal(R.aim({...jet,ending:2,phase:'won'},100,180),null);
  const boat=delta(W.riverLength-.1);
  assert.ok(W.vehicleAim(boat));W.update(boat,{},dt);
  assert.ok(!W.vehicleAim(boat));
});
test('el escudo de la torre distingue un impacto absorbido de una herida',()=>{
  const s=rig(),r=s.rig,{e}=Rig.equip(s);
  s.grace=0;e.invincible=0;r.p.shield=1;
  const shot={enemy:true,x:r.p.x+6,y:r.p.y-22,vx:0,vy:0,life:1};
  r.shots.push({...shot});W.update(s,{},dt);
  assert.equal(s.impact.absorbed,true);assert.equal(s.hp,100);
  r.shots.push({...shot});W.update(s,{},dt);
  assert.equal(s.impact.source,'Guardia');assert.equal(s.impact.side,1);assert.ok(s.hp<100);
});
test('la mira compartida escala el cursor, conserva clics rápidos y cancela al perder el foco',()=>{
  const events={},classes=new Set();
  const bind=(name,fn)=>events[name]=fn;
  const canvas={width:960,height:540,getBoundingClientRect:()=>({left:20,top:70,width:480,height:270}),
    addEventListener:bind,focus(){},setPointerCapture(){},classList:{add:c=>classes.add(c),remove:c=>classes.delete(c)}};
  const window={addEventListener:bind};
  require('node:vm').runInNewContext(require('node:fs').readFileSync(require.resolve('../vehicle-sight.js'),'utf8'),{window});
  let playing=true;
  const sight=window.ArcadeVehicleSight.bind(canvas,()=>playing);
  const ev={pointerId:1,button:0,isPrimary:true,pointerType:'mouse',clientX:245,clientY:125,preventDefault(){}};
  events.pointerdown(ev);events.pointerup(ev);events.lostpointercapture(ev);
  assert.equal(sight.cursor.x,450);assert.equal(sight.cursor.y,110);
  assert.ok(sight.firing);sight.consume();assert.ok(!sight.firing);
  events.pointerdown(ev);sight.consume();events.pointermove({...ev,clientX:285});
  assert.equal(sight.cursor.x,530);assert.ok(sight.firing);
  events.blur();assert.equal(sight.cursor,null);assert.ok(!sight.firing&&!classes.size);
  playing=false;events.pointerdown(ev);assert.ok(!sight.firing);
});
