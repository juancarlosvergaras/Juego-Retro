const {test}=require('node:test'),assert=require('node:assert/strict');
const P=require('../physics.js'),E=require('../encounter.js');
test('held E survives repeated input and landing on a platform',()=>{const p=P.createPlayer();p.x=100;p.y=500;p.rope={x:100,y:350,length:200};p.vy=40;p.hookHeld=true;P.step(p,{hookPressed:true,hookHeld:true},1/120,[{x:0,y:500,w:200}]);assert.ok(p.rope);assert.ok(p.grounded);P.step(p,{hookHeld:false},1/120,[]);P.step(p,{hookPressed:true,hookHeld:true},1/120,[]);assert.equal(p.rope,null);});
test('soldier and wolf react to damage without repeated health loss during invulnerability',()=>{for(const form of ['soldier','wolf']){const p=P.createPlayer(),e=E.createEncounter();p.form=form;assert.equal(E.hurtPlayer(e,p,p.x+10),true);assert.equal(e.hp,90);assert.ok(p.hurt>0);assert.ok(p.vx<0);assert.equal(E.hurtPlayer(e,p,p.x+10),false);E.updateEncounter(e,p,{},.4);assert.equal(p.hurt,0);}});
test('missile swept collision hits thin platforms, undersides and boss',()=>{for(const [m,platforms,boss] of [[{x:100,y:470,vx:0,vy:600},[{x:50,y:500,w:100,thickness:9}],{hp:0}],[{x:100,y:550,vx:0,vy:-600},[{x:50,y:500,w:100,thickness:9}],{hp:0}],[{x:0,y:460,vx:1000,vy:0},[],{x:100,y:500,hp:18}]]){m.life=2;assert.ok(E.stepMissile(m,.2,platforms,boss));assert.equal(m.life,0);}});
// Un misil que alcanza de lleno al Capataz le hace el daño de impacto (15), una sola vez.
test('missile blast applies damage once and creates impact animation',()=>{const e=E.createEncounter(),p=P.createPlayer();e.boss.x=200;e.boss.y=500;e.boss.reached=true;e.boss.frozen=10;e.bullets=[{x:140,y:460,vx:300,vy:0,life:2,damage:5,slot:6}];E.updateEncounter(e,p,{},.2);assert.equal(e.boss.hp,11);assert.equal(e.explosions.length,1);assert.equal(e.bullets.length,0);E.updateEncounter(e,p,{},.1);assert.equal(e.boss.hp,11);});
test('a missile that explodes beside the boss only deals its splash damage',()=>{const e=E.createEncounter(),p=P.createPlayer();e.enemies=[];p.x=600;e.boss.x=200;e.boss.y=500;e.boss.reached=true;e.boss.frozen=10;e.bullets=[{x:260,y:470,vx:0,vy:300,life:2,damage:5,slot:6}];E.updateEncounter(e,p,{},.2,[{x:0,y:500,w:729}]);assert.equal(e.explosions.length,1);assert.equal(e.boss.hp,21);});
test('stepMissile reports which target took the missile head-on',()=>{
  const boss={x:100,y:500,hp:18},soldier={x:60,y:500,hp:3};
  // Se lanza desde x=20: en x=0 el misil ya estaría tocando la pared izquierda del edificio.
  const atBoss={x:20,y:460,vx:1000,vy:0,life:2};assert.ok(E.stepMissile(atBoss,.2,[],boss));assert.equal(atBoss.struck,boss);
  const atSoldier={x:20,y:480,vx:1000,vy:0,life:2};assert.ok(E.stepMissile(atSoldier,.2,[],boss,[soldier]));assert.equal(atSoldier.struck,soldier,'el primero en la trayectoria');
  const atFloor={x:100,y:470,vx:0,vy:600,life:2};assert.ok(E.stepMissile(atFloor,.2,[{x:50,y:500,w:100,thickness:9}],{hp:0}));assert.equal(atFloor.struck,null);
});
