'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const R=require('../puerto'),W=require('../puerto-mundo'),Atlas=require('../puerto-atlas'),dt=1/120;
const D=W.DECK,quiet=stop=>{const s=R.create({stop});s.wave=99;s.queue=[];s.rest=99;return s;};
const aim=(s,p)=>{for(let i=0;i<8;i++){const q=R.screen(s,...p);if(q){s.cursor.x=q.x;s.cursor.y=q.y;}}return s.cursor;};
const run=(s,time,o={})=>{const log=[];for(let i=0;i<time/dt&&s.mode==='play';i++){R.update(s,{aim:s.cursor,...o},dt);log.push(...s.events);}return log;};
function foe(s,kind,x,z,y=0,o={}){const k=R.KINDS[kind],hp=k.hp;const n={id:5000+s.enemies.length,kind,how:'walk',x,y,z,goal:[x,y,z],home:[x,z],hp,maxHp:hp,state:k.walker?'walk':'ready',t:0,anim:'aim',frame:0,sink:0,hurt:0,shot:0,flip:false,hold:.1,phase:1,big:(k.big||1)*R.HERO,west:false,...o};s.enemies.push(n);return n;}
test('cada subjefe cierra su escena una sola vez y se dibuja con el reparto que ya existe',()=>{
 const where=kind=>R.WAVES.flatMap((w,i)=>w.flatMap((o,j)=>o.filter(q=>q.k===kind).map(()=>[i,j])));
 assert.deepEqual(where('muro'),[[2,3]]);assert.deepEqual(where('mole'),[[8,2]]);assert.deepEqual(where('guardian'),[[10,2]]);
 for(const [kind,k]of Object.entries(R.KINDS)){assert.ok(Atlas[R.look({kind})],kind);if(k.chief)assert.ok(k.hp>=40&&k.big>1.3);}
});
test('el tirador avisa casi dos segundos, no falla y cubrirse lo salva',()=>{
 for(const cover of [false,true]){
  const s=quiet(2),n=foe(s,'mira',5.2,-55.6);let aimed=0;const hp=s.hp;
  for(let i=0;i<3.2/dt;i++){if(n.state==='aim'){aimed+=dt;assert.equal(s.hp,hp);}R.update(s,{aim:s.cursor,cover:cover&&n.state!=='ready'},dt);if(s.hp<hp)break;}
  assert.ok(aimed>1.7);assert.equal(s.hp<hp,!cover);
 }
});
test('el Muro para las balas al cuerpo, pero no a la cabeza ni al abrir fuego',()=>{
 const s=quiet(2),n=foe(s,'muro',5.2,-56.4,0,{hold:99}),loss=o=>{const hp=n.hp;R.wound(s,n,2,o);return hp-n.hp;};
 assert.ok(loss({})<.5);assert.equal(loss({head:true}),2);n.state='fire';assert.equal(loss({}),2);
});
test('la Mole avisa con el bidón en alto y reventárselo le hace daño',()=>{
 const s=quiet(8);s.god=true;const e=R.eyeOf(s),n=foe(s,'mole',93.2,-142.6,0,{toss:.05});assert.ok(Math.hypot(n.x-e[0],n.z-e[2])>7);
 run(s,.3);assert.equal(n.state,'heave');assert.ok(n.keg);const hp=n.hp;aim(s,R.kegAt(n));const log=run(s,.25,{fire:true,tap:true});
 assert.ok(log.some(v=>v.id==='keg'));assert.ok(hp-n.hp>=15);assert.equal(n.keg,0);assert.equal(n.state,'hit');
});
test('si nadie lo para, el bidón vuela, se puede derribar y se esquiva a cubierto',()=>{
 const s=quiet(8),n=foe(s,'mole',93.2,-142.6,0,{toss:.05});run(s,1.9);const b=s.shells.find(b=>b.keg);assert.ok(b&&b.hp>0);n.x=300;const hp=s.hp;run(s,2,{cover:true});assert.equal(s.hp,hp);
});
test('el Guardián alterna ráfaga y tres misiles que se pueden derribar',()=>{
 const s=quiet(10);s.god=true;const n=foe(s,'guardian',140.4,-171.2,D,{rounds:1});const seen=new Set();
 run(s,2.6);assert.equal(s.shells.filter(b=>b.kind==='missile').length,3);assert.ok(s.shells.every(b=>b.kind!=='missile'||b.hp>0));
 for(let i=0;i<12/dt;i++){R.update(s,{aim:s.cursor},dt);seen.add(n.state);}assert.ok(seen.has('fire')&&seen.has('salvo'));
});
test('un subjefe solo se tambalea de vez en cuando y al caer suelta suministros',()=>{
 const s=quiet(2),n=foe(s,'muro',5.2,-56.4,0,{hold:99});R.wound(s,n,1,{head:true});assert.equal(n.state,'hit');run(s,1);R.wound(s,n,1,{head:true});assert.notEqual(n.state,'hit');
 s.events=[];R.wound(s,n,999,{blast:true});assert.ok(s.events.some(v=>v.id==='chiefDown'));assert.equal(s.loot.length,3);
});
test('el gancho de la grúa se rompe de un tiro, y si no, se rompe solo',()=>{
 const s=R.create({stop:7});s.god=true;assert.equal(R.hookable(s),false,'todavía no hay nadie debajo');run(s,2);assert.ok(R.hookable(s));
 const q=R.screen(s,...R.HOOK.slice(0,3));assert.ok(q&&q.y>20&&q.y<520&&q.x>40&&q.x<920,'se ve entero');
 aim(s,R.HOOK.slice(0,3));const log=run(s,.3,{fire:true,tap:true});assert.ok(log.some(v=>v.id==='snap'));const crash=run(s,1.4);assert.ok(crash.some(v=>v.id==='crash'&&v.big));
 const t=R.create({stop:7});t.god=true;let fell=false;for(let i=0;i<60/dt&&!fell;i++){R.update(t,{aim:t.cursor},dt);for(const n of t.enemies)if(n.hp>0&&!n.pinned&&t.wave<2)R.kill(t,n,{});fell=t.events.some(v=>v.id==='snap');}assert.ok(fell);
});
test('Leviatán enseña sus ataques en orden y luego no repite el último',()=>{
 const s=R.create({stop:13});s.god=true;s.boss.rise=1;const seen=[];let last=null;for(let i=0;i<200/dt&&seen.length<14;i++){R.update(s,{aim:s.cursor},dt);const m=s.boss.move;s.shells=[];if(m!==last){last=m;if(!['idle','roar','rise'].includes(m.id))seen.push(m.id);}}
 assert.equal(seen.length,14);for(let i=1;i<seen.length;i++)assert.notEqual(seen[i],seen[i-1],seen.join());
});
test('barriles, cajas y armas dicen qué hacen hasta que se rompe el primero',()=>{
 const s=quiet(0),i=s.items.find(i=>i.kind==='barril');assert.ok(!s.known.barril);aim(s,[i.x,i.y+.45,i.z]);run(s,1,{fire:true,tap:true});assert.equal(s.known.barril,true);
 const paint=fs.readFileSync('puerto-accion.js','utf8');for(const text of ['EXPLOTA','DISPARA AL GANCHO','¡REVIENTA EL BIDÓN!'])assert.ok(paint.includes(text),text);
});
