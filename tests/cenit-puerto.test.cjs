'use strict';
// Misión 10: cargueros, puerto y Duquesa de Hierro en el tramo 2D; Cénit con torretas y fases;
// suministros con los dibujos comunes y un final que apunta a Puerto Cobalto.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const W=require('../horizon-world'),R=require('../horizon-renderer'),P=require('../cenit-puerto'),C=require('../cenit-combat'),Story=require('../mission-ten-story'),{pilot}=require('./apoyo-vuelo.cjs'),DT=1/60;
const at=(route,extra={})=>{const s=W.create(10);s.opening=null;s.route=s.player.z=route;s.nextWave=99;s.god=true;return Object.assign(s,extra);};
const run=(s,t,input={},each)=>{const out=[];for(let i=0;i<t/DT;i++){out.push(...W.update(s,typeof input==='function'?input(s):input,DT));each?.(s);}return out;};

test('el tramo 2D recorre islas, mar con cargueros y puerto, y es bastante más largo que antes',()=>{
 assert.ok(W.turnAt>=6500);assert.ok(P.SEA[0]>3075&&P.SHIPS.every(o=>o.z>P.SEA[0]+190&&o.z<P.PORT[0]));assert.ok(P.PORT[1]<P.SEA[1]&&P.SEA[1]<W.turnAt);
 assert.equal(P.open(2000),0);assert.equal(P.open(4500),1);assert.equal(P.open(W.turnAt),0);assert.equal(P.open(4500,1),0);
 const s=W.create(10),guns=s.sites.filter(n=>n.kind==='gun');assert.equal(guns.length,P.GUNS.length);assert.equal(s.sites.filter(n=>n.kind==='relay').length,3);
 for(const g of guns.filter(g=>g.z<P.PORT[0]))assert.ok(P.SHIPS.some(o=>o.x===g.x&&Math.abs(o.z-g.z)<50),'el cañón va sobre un barco');
});
test('la Duquesa detiene la partida, no la pantalla; sin cañones se abre el puente y al hundirse se sigue',()=>{
 const s=at(P.BOSS-20);const seen=new Set();run(s,2);const n=P.boss(s);assert.ok(n);const held=s.route,flow=s.scroll.z;run(s,3);assert.ok(Math.abs(s.route-held)<1);assert.ok(s.scroll.z-flow>150,'el puerto sigue pasando');
 run(s,26,{},()=>{for(const e of s.events)if(e.type==='duquesa')seen.add(e.act);});for(const a of ['salva','morteros','abanico','muro'])assert.ok(seen.has(a),a);
 assert.ok(!W.targets(s).some(t=>t.kind==='bridge'));const hp=n.hp;s.shots.push({x:n.x,y:34,z:n.z-37,vx:0,vy:0,vz:0,kind:'tracer',life:.05,damage:5});W.update(s,{},DT);assert.equal(n.hp,hp,'el puente está cerrado');
 for(const q of n.parts)if(q.kind==='gun')P.damage(s,n,q,999,{award(){}});assert.ok(P.exposed(n)&&W.targets(s).some(t=>t.kind==='bridge'));
 const back=W.restore(10,JSON.parse(JSON.stringify(W.snapshot(s))));assert.ok(P.exposed(P.boss(back)));
 P.damage(s,n,n.parts[6],9999,{award(){}});assert.equal(n.hp,0);run(s,4);assert.equal(s.puerto,'libre');assert.equal(s.checkpoint,.7);assert.ok(s.route>held+40);run(s,9);assert.ok(!P.boss(s),'queda atrás');
});
test('el muro de fuego siempre deja un hueco alcanzable y los avisos duran más de medio segundo',()=>{
 for(const m of Object.values(P.MOVES))assert.ok(m.wind>=.7);
 for(const x of [-80,0,75]){const s=at(P.BOSS-5);run(s,4);const n=P.boss(s);for(const q of n.parts)if(q.kind==='gun')q.hp=0;P.tally(n);s.player.x=x;s.shots=[];Object.assign(n,{move:null,rest:0,step:0});let wall=null;run(s,2,{},()=>{s.player.x=x;const row=s.shots.filter(b=>b.enemy&&Math.abs(b.vx)<1);if(row.length>12)wall??=row.map(b=>b.x).sort((a,b)=>a-b);});
  assert.ok(wall,'hay muro');let gap=0,where=0;for(let i=1;i<wall.length;i++)if(wall[i]-wall[i-1]>gap){gap=wall[i]-wall[i-1];where=(wall[i]+wall[i-1])/2;}assert.ok(gap>28);assert.ok(Math.abs(where-x)<62*(98/56)-6,'se llega al hueco desde '+x);}
});
test('el Cénit es más grande, pierde las torretas por fases y solo entonces abre el núcleo',()=>{
 const s=W.retry({...W.create(10),checkpoint:2});s.god=true;const b=s.enemies[0],events=[];assert.ok(C.SCALE>=1.6);assert.equal(b.turrets.length,6);assert.ok(Math.abs(b.hp-b.maxHp)<1e-6);
 const width=()=>{const cam=R.camera(s,960,540),half=48*C.SCALE;return R.project(cam,{x:b.x+Math.cos(b.yaw)*half,y:b.y,z:b.z-Math.sin(b.yaw)*half})[0]-R.project(cam,{x:b.x-Math.cos(b.yaw)*half,y:b.y,z:b.z+Math.sin(b.yaw)*half})[0];};run(s,5);assert.ok(width()>330,'ocupa '+width().toFixed(0)+' px');
 const drop=()=>{const t=W.targets(s)[0];C.strike(s,b,t.part.x,t.part.y+1,999);events.push(...s.events);};assert.equal(C.phase(b),1);assert.equal(C.strike(s,b,0,0,50),0,'núcleo cerrado');for(let i=0;i<4;i++)drop();assert.equal(C.phase(b),2);
 const wave=run(s,6);assert.ok(wave.some(e=>e.type==='cenitStage'&&e.stage===2)&&wave.some(e=>e.type==='cenitHangar'));assert.ok(s.enemies.filter(n=>n.mission==='guard').length>=1);drop();drop();assert.equal(C.phase(b),3);run(s,.2);assert.ok(b.coreOpen);assert.equal(C.strike(s,b,0,0,5),10);
 assert.equal(events.filter(e=>e.type==='cenitTurret').length>=6,true);W.rescale(s,2,2);assert.ok(Math.abs(b.maxHp-C.armor(2))<1e-6&&b.hp<b.maxHp);
});
test('una partida guardada antes del puerto se recoloca en el mismo punto del recorrido nuevo',()=>{
 const s=W.create(10);s.opening=null;const old=JSON.parse(JSON.stringify(W.snapshot(s)));delete old.tramo;delete old.puerto;old.sites=old.sites.filter(n=>n.kind!=='gun');
 const early=W.restore(10,{...old,route:1200,player:{...old.player,z:1200}});assert.equal(early.route,1200);assert.equal(early.sites.filter(n=>n.kind==='gun'&&n.hp>0).length,P.GUNS.length);
 const late=W.restore(10,{...old,route:4100,checkpoint:1,blend:1,player:{...old.player,z:4100,yaw:1}});assert.equal(late.route,4100+W.turnAt-3650);assert.equal(late.puerto,'libre');W.update(late,{},DT);assert.ok(late.blend>=1);
 const boss=W.restore(10,{...old,route:6600,carrier:true,checkpoint:2,blend:1,player:{...old.player,z:6600},enemies:[{id:'cenit',kind:'carrier',anchored:true,x:0,y:60,z:6800,yaw:0,age:3,fire:1,phase:0,combatRevision:2,hp:280,maxHp:560,salvo:0,attack:'fan',flash:0}]});assert.equal(boss.enemies[0].turrets.length,6);assert.ok(Math.abs(boss.enemies[0].hp/boss.enemies[0].maxHp-.5)<.01);
});
test('un piloto con solo teclado termina la misión y los jefes le duran',()=>{
 const s=W.create(10,1),fly=pilot(),time={};s.opening=null;let lives=1;
 for(let i=0;i<420/DT&&s.phase!=='won';i++){W.update(s,fly(s),DT);const b=s.enemies.find(n=>n.kind==='carrier'),z=P.alive(s)?'duquesa':b&&b.defeat==null?'cenit':s.blend>0?'3d':'2d';time[z]=(time[z]||0)+DT;if(s.phase==='lost'){s.phase='play';s.hp=100;lives++;}}
 if(process.env.VUELO)console.log(time,lives,s.t);assert.equal(s.phase,'won');assert.ok(lives<=4,lives+' vidas');assert.ok(time['2d']+time.duquesa>105);assert.ok(time.duquesa>18&&time.cenit>45,JSON.stringify(time));
});
test('los suministros usan los dibujos comunes y el final anuncia Puerto Cobalto',()=>{
 const ala=fs.readFileSync('cenit-ala.js','utf8');assert.match(ala,/ArcadePickupRenderer\?\.icon/);assert.match(fs.readFileSync('pickup-renderer.js','utf8'),/function icon\(/);
 const pages=Story.finaleScript();assert.match(pages[3].text,/Queda algo más.*Puerto Cobalto/);assert.match(pages[4].text,/desayuno/);
 for(const page of ['level-ten.html','level-nine.html']){const h=fs.readFileSync(page,'utf8');assert.ok(h.indexOf('src="cenit-puerto.js"')>0&&h.indexOf('src="cenit-puerto.js"')<h.indexOf('src="cenit-stage.js"'),page);}
 const code=fs.readFileSync('horizon-renderer.js','utf8');for(const f of ['sprites/carguero-cenital-3','sprites/puerto-modulo-2','sprites/grua-cenital','sprites/duquesa-casco-2','sprites/canon-cubierta-8','sprites/torreta-cenit-6','worlds/mar-abierto']){assert.ok(code.includes('assets/'+f+'.webp'),f);assert.ok(fs.existsSync('assets/'+f+'.webp'),f);}
});
