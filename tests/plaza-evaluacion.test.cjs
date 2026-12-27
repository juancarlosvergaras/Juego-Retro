'use strict';
// Misión 08 según la evaluación E-8: cruces libres con tráfico en dos sentidos, plataformas que se ven,
// paso sin teclas, emboscadas, un blindado que se destroza y jefes que no paran quietos.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const M=require('../new-york-world'),War=require('../new-york-war'),B=require('../new-york-boss'),P=require('../physics'),C=require('../mission-combat'),V=require('../powers'),{dodge}=require('./apoyo-plaza.cjs');
const DT=1/120,view={left:-9999,right:99999,top:-999,bottom:999};
function setup(floor=0,saved={}){const s=M.create({floor,started:true,...saved}),p=P.createPlayer(),e=C.create({owned:[1,3],selected:3,ammo:{3:9999}});p.form='soldier';M.configure(s,p,e);return{s,p,e,pw:V.create()};}
const alone=g=>{for(const n of g.s.enemies){n.hp=0;n.death=0;g.s.awarded.add(n.id);}War.DRONES[g.s.floor]?.forEach((_,i)=>g.s.awarded.add('dron-'+g.s.floor+'-'+i));};

test('ningún objeto queda en un cruce y por todos pasan carros en los dos sentidos',()=>{
 for(const f of [0,1]){
  const things=[...M.patrolPositions[f],...M.posts,...M.checkpoints,...M.LOOT,...War.GAS[f],...War.HYDRANTS[f],...War.CARTS[f],...M.CANOPIES[f]];
  for(const x of things)for(const c of M.crossings)assert.ok(Math.abs(x-c)>=310,f+': '+x+' en el cruce '+c);
  for(let at=0;at<M.avenues(f);at++){let come=0,go=0;const seen=new Set();for(let t=0;t<60;t+=.05)for(let k=0;k<M.LANES;k++){const car=M.trafficAt(t,at*M.LANES+k,f);if(!car.active||seen.has(car.id))continue;seen.add(car.id);car.outbound?go++:come++;}
   assert.ok(come>=18&&go>=18,'cruce '+at+': '+come+' y '+go);}
 }
});
test('hay hueco para cruzar: entre dos carros del mismo carril siempre queda más de un segundo libre',()=>{
 for(const lane of [0,1]){let free=0,best=0;for(let t=0;t<30;t+=DT){const busy=[0,1,2].some(k=>M.trafficAt(t,k*2+lane,0).active);if(busy)free=0;else{free+=DT;best=Math.max(best,free);}}assert.ok(best>1.6,String(best));}
});
test('detrás de un carro destrozado los demás frenan y nadie lo atraviesa',()=>{
 const g=setup(0,{trafficTime:3});alone(g);g.p.x=600;const wreck=g.s.traffic[0];for(let i=0;i<10;i++){g.e.streetTargets.find(b=>b.key===wreck.key).impact('t'+i,1);M.update(g.s,g.p,g.e,{},DT);}
 for(let i=0;i<20/DT;i++){M.update(g.s,g.p,g.e,{},DT);const lane=g.s.traffic.filter(c=>c.at===0&&!c.outbound).sort((a,b)=>a.phase-b.phase);if(i>8/DT)for(let j=1;j<lane.length;j++)assert.ok(lane[j].phase-lane[j-1].phase>.9,lane.map(c=>c.phase.toFixed(2)).join(' '));}
 assert.ok(g.s.traffic.filter(c=>c.at===0&&!c.outbound&&c.phase<3).length>=2,'hacen cola');
});
test('lo que hay en la acera no se come los disparos del cazador',()=>{
 const g=setup(0);alone(g);const x=War.HYDRANTS[0][0];g.p.x=x-200;M.update(g.s,g.p,g.e,{},DT);g.e.bullets.push({x:x-60,y:444,vx:900,vy:0,life:1,slot:3,damage:1});for(let i=0;i<24;i++)C.update(g.e,g.p,{},DT,g.s.geometry.platforms,g.pw,{owned:[],levels:{}},view);
 assert.ok(g.e.bullets.some(b=>b.x>x+40),'la bala sigue');assert.ok(War.wear(g.s,'hydrant-0-0',2)<2,'y el hidrante la siente');
});
test('las marquesinas están a tiro de salto doble y con dos tiradores encima en cada avenida como mínimo',()=>{
 for(const f of [0,1]){const g=setup(f),roofs=g.s.geometry.platforms.filter(p=>String(p.id).startsWith('ny-awning'));assert.equal(roofs.length,M.CANOPIES[f].length);
  assert.ok(g.s.enemies.filter(n=>roofs.some(r=>r.y===n.y&&n.x>r.x&&n.x<r.x+r.w)).length>=2);
  for(const r of roofs)for(const x of M.seams(f))assert.ok(r.x>x+76||r.x+r.w<x-76,'marquesina y andamio');
  alone(g);const r=roofs[2],p=g.p;Object.assign(p,{x:r.x+78,y:M.FLOOR,vx:0,vy:0,grounded:true,ground:g.s.geometry.platforms[0]});let top=false;for(let i=0;i<2.4/DT;i++){P.step(p,{jumpPressed:i===0||i===38,jumpHeld:true},DT,g.s.geometry.platforms,{anchors:[],ladders:[]});if(p.grounded&&p.y===r.y)top=true;}assert.ok(top,'se sube saltando');}
});
test('la emboscada cierra la calle, manda dos oleadas por los dos lados y se abre sola',()=>{
 for(const f of [0,1]){const g=setup(f),plan=War.AMBUSH[f],acts=[];alone(g);g.p.x=plan.x;g.p.y=M.FLOOR;const sides=new Set();
  for(let i=0;i<40/DT&&!acts.includes('clear');i++){for(const v of M.update(g.s,g.p,g.e,{},DT))if(v.type==='ambush')acts.push(v.act);for(const n of g.s.enemies)if(n.hp>0&&String(n.id).startsWith('asalto')){sides.add(Math.sign(n.x-plan.x));if(i%200===199)n.hp=0;}if(g.s.ambush){g.p.x+=5;assert.ok(g.p.x<=plan.x+461);assert.equal(War.blocks(g.s),true);}g.e.invincible=9;}
  assert.deepEqual(acts,['start','wave','wave','clear']);assert.equal(sides.size,2);assert.equal(War.blocks(g.s),false);
  const back=setup(f,JSON.parse(JSON.stringify(M.snapshot(g.s,g.p))));back.p.x=plan.x;M.update(back.s,back.p,back.e,{},DT);assert.equal(back.s.ambush,null,'no se repite');}
});
test('se cambia de distrito caminando, sin tecla ni aviso de tecla',()=>{
 const game=fs.readFileSync('level-eight-game.js','utf8'),draw=fs.readFileSync('new-york-renderer.js','utf8');assert.match(game,/p\.vx>20&&City\.atExit\(s,p\)\)interact\(\)/);assert.doesNotMatch(draw,/ArcadeKeyPrompt/);assert.doesNotMatch(game,/↑/);assert.match(game,/ArcadeGoSign/);
});
test('el blindado pierde blindaje por tercios, suelta tropa y al morir deja piezas y ruedas en el asfalto',()=>{
 const g=setup(1);alone(g);g.p.x=War.TRUCK.gate+20;g.e.invincible=1e9;const run=t=>{for(let i=0;i<t/DT;i++){g.p.x=Math.min(g.p.x,War.TRUCK.gate+20);M.update(g.s,g.p,g.e,{},DT);}},find=()=>g.s.enemies.find(n=>n.kind==='armored');run(3.4);const n=find();
 assert.equal(n.maxHp,War.TRUCK.hp);assert.equal(n.parts.length,0);n.hp=n.maxHp*.6;run(.1);assert.equal(n.worn,1);assert.equal(n.parts.length,2);n.hp=n.maxHp*.3;run(.1);assert.equal(n.worn,2);assert.ok(g.s.enemies.some(q=>String(q.id).startsWith('ny-truck-tropa')));
 let swing=0;for(let i=0;i<8/DT;i++){run(DT);swing=Math.max(swing,Math.abs(n.pitch));}assert.ok(swing>.01&&swing<=.09,'cabecea '+swing);
 n.hp=0;run(6);const kinds=n.parts.map(q=>q.kind);assert.ok(kinds.includes('turret')&&kinds.filter(k=>k==='wheel').length===2);assert.ok(n.parts.every(q=>q.rest&&q.y<=M.FLOOR),'todo acaba quieto en el suelo');
});
function duel(stage,mad){
 const g=setup(2),{s,p,e}=g,b=s.boss,out={attacks:0,moved:0,hits:0,kinds:new Set()};p.x=350;b.active=true;b.phase='recover';if(stage===2)Object.assign(b,{stage:2,x:700,w:168,h:238,hp:420,maxHp:420});e.maxHp=e.hp=1e9;let last='',x=b.x,held=false;
 for(let i=0;i<60/DT;i++){b.hp=b.maxHp*(mad?.4:.9);for(const n of s.enemies)n.hp=0;const o=dodge(s,p,e),jump=o.jump&&!held&&p.grounded;held=o.jump||!p.grounded&&held;s.mode=P.step(p,{left:o.left,right:o.right,down:o.down&&!jump,run:true,jumpPressed:jump,jumpHeld:held},DT,s.geometry.platforms,{anchors:[],ladders:[]});if(p.grounded&&!o.jump)held=false;
  const hp=e.hp;C.update(e,p,{},DT,s.geometry.platforms,g.pw,{owned:[],levels:{}},view);M.update(s,p,e,{},DT);if(e.hp<hp)out.hits++;if(b.phase!==last){last=b.phase;if(last in B.ATTACKS){out.attacks++;out.kinds.add(last);}}out.moved+=Math.min(30,Math.abs(b.x-x));x=b.x;assert.ok(b.x>=(stage===1?B.PLAZA[0]:B.YARD[0])-1e-6&&b.x<=(stage===1?B.PLAZA[1]:B.YARD[1])+1e-6);}
 return out;
}
test('los jefes atacan más seguido y el Comandante no para: mismo jugador simulado que con los anteriores',()=>{
 // Antes: 24 y 24 ataques por minuto a pie con 1.671 px recorridos; 20 y 22 en el Titán.
 const calm=duel(1,false),mad=duel(1,true),big=duel(2,false),bare=duel(2,true);
 assert.ok(calm.attacks>=28&&mad.attacks>=33&&calm.moved>5000,JSON.stringify([calm.attacks,mad.attacks,calm.moved]));assert.deepEqual([...calm.kinds].sort(),['grenade','leap','rifle','slide']);
 assert.ok(big.attacks>=25&&bare.attacks>=27,JSON.stringify([big.attacks,bare.attacks]));assert.equal(big.kinds.size,5);
 assert.ok(calm.hits<=20&&mad.hits<=24&&big.hits<=16&&bare.hits<=24,JSON.stringify([calm.hits,mad.hits,big.hits,bare.hits]));
});
test('la barrida cruza la plaza y el salto del Titán fija su sombra antes de caer',()=>{
 const g=setup(2),b=g.s.boss;b.active=true;b.phase='slideWarn';b.age=0;b.x=850;g.p.x=300;g.e.invincible=1e9;let far=850;for(let i=0;i<3/DT&&(b.phase==='slideWarn'||b.phase==='slide');i++){M.update(g.s,g.p,g.e,{},DT);far=Math.min(far,b.x);}assert.ok(850-far>600);
 const q=setup(2),t=q.s.boss;Object.assign(t,{active:true,stage:2,x:700,w:168,h:238,hp:420,maxHp:420,phase:'vault',age:0,targets:[]});q.p.x=500;q.e.invincible=1e9;let aim=null,moved=false,down=null;for(let i=0;i<2.2/DT;i++){q.p.x+=60*DT;M.update(q.s,q.p,q.e,{},DT);if(t.age>B.VAULT.lock+.02){aim??=t.targets[0];if(t.phase==='vault'&&t.targets[0]!==aim)moved=true;}if(t.age>=B.VAULT.land)down??=t.x;}
 assert.equal(moved,false);assert.equal(down,aim);assert.ok(B.VAULT.land-B.VAULT.lock>1);
});
test('sin símbolos ajenos: los avisos son la postura, la línea de tiro y la franja del suelo',()=>{
 const draw=fs.readFileSync('new-york-renderer.js','utf8'),a=draw.indexOf('function warning('),body=draw.slice(a,draw.indexOf('function hazards(',a));assert.ok(a>0);assert.doesNotMatch(body,/for\(let q=0;q<[45];q\+\+\)/,'ni una flecha');
});
test('hidrantes, bombonas y carritos se apoyan en la acera, no en el asfalto',()=>{
 for(const f of [0,1]){const {s}=setup(f),curb=s.geometry.curb;assert.ok(War.CURB+4<=curb-8&&War.CURB+4>=curb-16,'base '+(War.CURB+4)+' y bordillo '+curb);for(const b of War.breakables(s))assert.equal(b.y+b.thickness,M.FLOOR,'se les acierta desde la calle');}
});
test('la valla policial cruza la calle en diagonal, bloquea donde se ve y se pasa saltando o a tiros',()=>{
 const F=M.FENCE;assert.ok(F[0].y-14<=451&&F[2].y+14>=525,'de la acera al primer plano');for(let k=1;k<3;k++)assert.deepEqual([F[k].dx-F[k-1].dx,F[k].y-F[k-1].y],[56,28],'tramos seguidos');
 // El choque cae donde el dibujo corta la línea de paso.
 const cross=F[0].dx+(M.FLOOR-F[0].y)*2;for(const f of [0,1]){const g=setup(f);for(const b of g.s.barriers)assert.ok(Math.abs(b.at+cross-(b.x+b.w/2))<1);}
 const go=(shoot,jump)=>{const g=setup(0);alone(g);const b=g.s.barriers[0],p=g.p;Object.assign(p,{x:b.at-120,y:M.FLOOR,grounded:true,ground:g.s.geometry.platforms[0]});if(shoot)for(let i=0;i<5;i++)b.impact('t'+i);for(let i=0;i<2.4/DT;i++){P.step(p,{right:true,jumpPressed:jump&&i===60,jumpHeld:jump},DT,g.s.geometry.platforms,{anchors:[],ladders:[]});M.update(g.s,p,g.e,{},DT);}return p.x-b.at;};
 assert.ok(go(false,false)<-25,'cierra el paso');assert.ok(go(false,true)>60,'se salta');assert.ok(go(true,false)>60,'rota deja pasar');
});
test('nadie queda encerrado en la emboscada: quieto en cualquier punto, todos los enemigos llegan a la vista y la calle se abre',()=>{
 for(const f of [0,1])for(const spot of [-455,0,455]){const g=setup(f),plan=War.AMBUSH[f],{s,p,e}=g;alone(g);Object.assign(p,{x:plan.x,y:M.FLOOR,grounded:true,ground:s.geometry.platforms[0]});e.maxHp=e.hp=1e9;let clear=false,far=0,t=0;const met=new Map();
  for(let i=0;i<60/DT&&!clear;i++){t+=DT;e.invincible=9;M.updateCamera(s,p);e.enemies=s.enemies;C.update(e,p,{},DT,s.geometry.platforms,g.pw,{owned:[],levels:{}},{left:s.camera.x,right:s.camera.x+960,top:0,bottom:540});for(const v of M.update(s,p,e,{},DT))if(v.type==='ambush'&&v.act==='clear')clear=true;if(s.ambush)p.x=plan.x+spot;
   // Quien juega solo derriba a quien ya tiene delante.
   for(const n of s.enemies){if(!(n.hp>0)||!String(n.id).startsWith('asalto'))continue;if(Math.abs(n.x-p.x)<340){met.set(n.id,(met.get(n.id)||0)+DT);if(met.get(n.id)>1.5)n.hp=0;}}}
  assert.ok(clear,'avenida '+f+' en '+spot+' sigue cerrada');assert.ok(t<36,'tarda '+t.toFixed(0));assert.equal(met.size,plan.waves.flat().length,'los ve a todos');}
});
