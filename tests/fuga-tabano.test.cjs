'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const R=require('../fuga'),Combat=require('../fuga-combat'),T=require('../fuga-tabano'),Route=require('../fuga-route'),dt=1/120;
const race=(z,stage)=>{const s=R.create();Object.assign(s,{mode:'race',z,stage,speed:74,x:0,time:1});s.boss.z=z+280;s.next=1e6;return s;};
const drive=(s,time,input={gas:true},each)=>{const log=[];for(let i=0;i<time/dt&&s.mode==='race';i++){each?.(s,i*dt);R.update(s,typeof input==='function'?input(s):input,dt);log.push(...s.events);}return log;};
test('las rampas no comparten sitio con vallas, túneles, reparaciones, metas ni rocas',()=>{
 const s=R.create();
 for(const r of T.ramps){
  assert.ok(!Route.tunnelAt(r.z,150),'túnel '+r.z);
  for(const o of [...s.posts,...R.repairs])assert.ok(Math.abs(o.z-r.z)>90||Math.abs(o.x-r.x)>3,'objeto '+r.z);
  for(const z of R.gates)assert.ok(Math.abs(z-r.z)>120);for(const [z,x] of Combat.slides)assert.ok(Math.abs(z-r.z)>20||x!==r.x);
 }
});
test('la rampa hace volar el coche, en el aire nada lo alcanza y al caer aplasta',()=>{
 const s=race(1400,0);s.speed=83;const log=drive(s,1.6,{gas:true},s=>{s.x=0;s.vx=0;});
 assert.ok(log.includes('ramp'));assert.ok(s.h>T.CLEAR,'sigue en el aire');
 const hp=s.hp;s.hazards.push({id:'m',kind:'mine',x:0,z:s.z+2,vx:0,vz:0,h:0,vh:0,age:0,spin:0,hp:2});s.shots.push({z:s.z+2,x:s.x,vx:0,speed:0,from:'x'});R.update(s,{gas:true},dt);R.update(s,{gas:true},dt);
 assert.equal(s.hp,hp);
 const under=Combat.car(s,{id:77,kind:'sedan',z:0,lane:0,speed:47,shot:9});s.cars=[under];
 const after=drive(s,2,{gas:true},s=>{s.x=0;s.vx=0;if(s.h)under.z=s.z+2;});
 assert.ok(after.includes('landing'));assert.ok(after.includes('crush'));assert.ok(under.crash);assert.equal(s.h,0);
});
test('por el suelo la rampa del carril vecino no hace nada',()=>{
 const s=race(1400,0);const log=drive(s,2.4,{gas:true},s=>{s.x=3.4;s.vx=0;});assert.ok(!log.includes('ramp'));assert.equal(s.h,0);
});
test('el Tábano llega en el viaducto, vuela delante y se marcha antes del cañón',()=>{
 const s=race(5600,1);const log=[];let low=1e9,seen=0;
 for(let i=0;i<120*70&&s.z<9500;i++){s.hp=100;R.update(s,{gas:true},dt);log.push(...s.events);if(s.heli&&s.z<8800){seen++;if(seen>600)low=Math.min(low,s.heli.z-s.z);}}
 assert.ok(log.includes('heli')&&log.includes('heliGone'));assert.equal(s.heli,null);assert.ok(low>14,'no choca con el coche');
 assert.ok(log.includes('strafe')&&log.includes('grenade'));
 assert.equal(R.resume({version:1,stage:2,gap:300}).heliDone,true,'desde la meta 2 ya no vuelve');
 assert.equal(R.resume({version:1,stage:1,gap:300}).heliDone,false);
});
test('la franja avisa, daña a quien se queda y perdona a quien cambia de carril',()=>{
 for(const move of [false,true]){
  const s=race(6200,1);s.heliDone=true;s.heli=Combat.car(s,{id:'heli',kind:'heli',z:s.z+33,lane:0,speed:74,shot:99});Object.assign(s.heli,{air:true,h:5.4,cool:.02,tilt:0});s.cars=[s.heli];
  let early=false;const log=drive(s,2,{gas:true},s=>{s.x=move&&s.strafes.length?3.4:0;s.vx=0;if(s.hp<100&&s.strafes.some(b=>b.age<b.warn))early=true;});
  assert.ok(log.includes('strafe')&&log.includes('minigun'));assert.ok(!early);assert.equal(s.hp<100,!move);
 }
});
test('el barrido siempre deja un carril libre y nunca es el que ya ocupa Cap',()=>{
 for(let k=0;k<12;k++){
  const s=race(6200+k*31,1);s.time=k*1.37+2;s.x=[-3.4,0,3.4][k%3];s.heliDone=true;s.heli=Combat.car(s,{id:'heli',kind:'heli',z:s.z+33,lane:0,speed:74,shot:99});Object.assign(s.heli,{air:true,h:5.4,cool:0,tilt:0,turn:2});s.cars=[s.heli];
  T.step(s,s.heli,dt,Combat);assert.equal(s.strafes.length,2);assert.ok(s.strafes.some(b=>b.x===s.x));assert.ok(s.strafes[0].warn>=1.2);
 }
});
test('al Tábano se le derriba con los cañones y con el misil, y deja una reparación',()=>{
 const s=race(5750,1);const log=drive(s,45,{gas:true,fire:true,special:true},s=>{s.hp=100;});
 assert.ok(log.includes('rocket'));assert.ok(log.includes('heliDown'),'cae antes de marcharse');assert.ok(s.kills>=1);assert.equal(s.heli,null);
});
test('el frenazo del coupé avisa con las luces y se esquiva cambiando de carril',()=>{
 for(const dodge of [false,true]){
  const s=race(25000,5);s.duel=true;s.phase=1;s.boss.z=s.z+27;s.boss.speed=74;s.boss.attack=9;T.startRam(s);const lane=s.boss.ram.x;let first=null;
  drive(s,2.6,{gas:true},(s,t)=>{s.x=dodge?lane+(lane>0?-3.4:3.4):lane;s.vx=0;s.boss.attack=9;if(s.hp<100&&first===null)first=t;});
  assert.equal(s.hp<100,!dodge);if(!dodge)assert.ok(first>T.RAM.warn);assert.equal(s.boss.ram,null);
 }
});
test('Fuga carga y publica las piezas nuevas',()=>{
 const html=fs.readFileSync('fuga.html','utf8');assert.ok(html.indexOf('fuga-tabano.js')>0&&html.indexOf('fuga-tabano.js')<html.indexOf('fuga-combat.js'));
 for(const f of ['tabano-24.webp','rampa-obra-tabla.webp','fuga-portal-ronda.webp','build-fuga-ronda.py','build-tabano.py'])assert.ok(fs.existsSync('assets/sprites/'+f),f);
});

test('la rampa sube desde el asfalto: el coche trepa por ella y los demás la rodean',()=>{
 const r=T.ramps[0];assert.equal(T.rise({z:r.z-T.LENGTH-.1,x:r.x}),0);let last=0;for(let z=r.z-T.LENGTH+.1;z<r.z;z+=.5){const h=T.rise({z,x:r.x});assert.ok(h>last);last=h;}assert.ok(last>.8&&last<=T.LIP);
 assert.equal(T.rise({z:r.z-1,x:r.x+3.4}),0);
 const s=race(1380,0);const car=Combat.car(s,{id:5,kind:'traffic',z:1400,lane:0,speed:41,shot:9});s.cars=[car];s.x=3.4;let near=9;
 for(let i=0;i<120*4;i++){s.speed=car.speed;R.update(s,{gas:false},dt);s.x=3.4;s.hp=100;if(Math.abs(car.z-r.z)<4)near=Math.min(near,Math.abs(car.x-r.x));}
 assert.ok(near>1.9&&near<9,'pasa a '+near);
});
test('el Tábano vuelve en la Ronda Vieja, más fuerte, y no se repite al reanudar después',()=>{
 const s=race(20200,4);T.skip(s);assert.equal(s.heliDone,true);assert.equal(s.heliBack,false);
 const log=[];for(let i=0;i<120*6;i++){s.hp=100;R.update(s,{gas:true},dt);log.push(...s.events);}
 assert.ok(log.includes('heli'));assert.equal(s.heli.raid,1);assert.ok(s.heli.maxHp>Combat.models.heli.hp);
 assert.equal(R.resume({version:1,stage:5,gap:300}).heliBack,true);
});
