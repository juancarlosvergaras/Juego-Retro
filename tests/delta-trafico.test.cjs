// Misión 09: puentes, torres, balsas y cajas en el río; barriles, fugas, armarios y drones en la torre.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const W=require('../horizon-world'),T=require('../delta-traffic'),Rig=require('../oil-rig'),Works=require('../rig-works');
const DT=1/60;
function river(z){const s=W.create(9);s.wave=99;s.route=z;s.player.z=z;s.player.x=W.center(z);s.speed=80;return s;}
function deckAt(deck){const s=W.retry({...W.create(9),checkpoint:deck>=2?4:3}),r=s.rig;r.guards=[];const gear=Rig.equip(s);Object.assign(r.p,{y:Rig.floors[deck],ground:Rig.platforms[deck],grounded:true,ladder:null});r.deck=deck;r.works.called=[0,1];s.grace=0;gear.e.invincible=0;return{s,r,p:r.p,e:gear.e};}
const place=(o,M=W)=>T.place(o,M);

test('balsas y cajas caen dentro del canal, lejos de minas y rampas, y no se amontonan',()=>{
 const all=[...T.FUEL,...T.CRATES];
 for(const o of all){assert.ok(Math.abs(o.lane)<W.breadth(o.z)-8,'dentro '+o.z);for(const i of W.items)assert.ok(Math.abs(i.z-o.z)>24||Math.abs(i.x-place(o).x)>14,'libre '+o.z+' '+i.id);}
 for(const z of T.BRIDGES)for(const i of [...W.items,...all])assert.ok(Math.abs(i.z-z)>16,'el puente no tapa nada '+z+' '+i.z);
 const zs=all.map(o=>o.z).sort((a,b)=>a-b);for(let i=1;i<zs.length;i++)assert.ok(zs[i]-zs[i-1]>25);for(const z of T.BRIDGES)assert.ok(T.gap(z,W)>22,'cabe el hidroplano');
});
test('una caja repara el casco o llena el turbo una sola vez, también al reanudar',()=>{
 const i=T.CRATES.findIndex(o=>o.kind==='hull'),o=T.CRATES[i],s=river(o.z-20);s.lane=o.lane;s.hp=50;let got=0;
 for(let k=0;k<60;k++)for(const ev of W.update(s,{},DT)){s.lane=o.lane;if(ev.type==='supply')got++;}
 assert.equal(got,1);assert.equal(s.hp,70);assert.ok(W.restore(9,JSON.parse(JSON.stringify(W.snapshot(s)))).awards.has('caja-'+i));
});
test('la balsa estalla a tiros y se lleva la lancha de al lado, con su premio una vez',()=>{
 const o=T.FUEL[2],s=river(o.z-70),spot=place(o);s.harm=0;s.rivals.push({id:'patrol-x',type:'patrol',lane:o.lane+9,z:o.z+6,x:spot.x+9,y:0,origin:'bow',heading:-1,age:0,hp:4,maxHp:4,reload:9,flash:0,baseLane:o.lane+9,phase:0});
 s.shots.push({kind:'seaRound',x:spot.x,y:2,z:o.z-6,vx:0,vy:0,vz:300,life:.3,damage:1});const events=[];for(let k=0;k<20;k++)events.push(...W.update(s,{},DT));
 assert.ok(events.some(e=>e.type==='fuel'));assert.ok(s.awards.has('patrol-x')&&s.awards.has('fuel-2'));assert.ok(events.filter(e=>e.id==='patrol-x').length===1);
 const q=river(o.z-12);q.lane=o.lane;for(let k=0;k<20;k++){q.lane=o.lane;W.update(q,{},DT);}assert.ok(q.hp<100,'chocar con ella duele');
});
test('la torre de vigía avisa antes de disparar, se destruye y no vuelve al reanudar',()=>{
 const t=T.tower(0,W),s=river(t.z-150);s.harm=0;let warned=null,fired=null,time=0;
 for(let k=0;k<150&&fired===null;k++){time+=DT;const ev=W.update(s,{},DT),v=s.vigias['vigia-0'];if(warned===null&&v?.at>=0)warned=time;if(ev.some(e=>e.type==='patrolGun'))fired=time;}
 assert.ok(fired-warned>.7,'avisa '+(fired-warned));
 const q=river(t.z-60);q.harm=0;for(let k=0;k<4;k++){q.shots.push({kind:'seaRound',x:t.x,y:10,z:t.z-4,vx:0,vy:0,vz:200,life:.3,damage:1});W.update(q,{},DT);W.update(q,{},DT);}
 assert.equal(q.vigias['vigia-0'].hp,0);assert.ok(q.awards.has('vigia-0'));assert.equal(W.restore(9,JSON.parse(JSON.stringify(W.snapshot(q)))).vigias['vigia-0'].hp,0);
});
test('las pilas del puente frenan y devuelven al canal a quien se pega a ellas',()=>{
 const z=T.BRIDGES[0],s=river(z-6);s.lane=W.breadth(z)-4;let lost=false;for(let k=0;k<12;k++){W.update(s,{x:1},DT);if(s.hp<100)lost=true;}assert.ok(lost&&Math.abs(s.lane)<T.gap(z,W)+4);
 const ok=river(z-6);for(let k=0;k<12;k++)W.update(ok,{},DT);assert.equal(ok.hp,100,'por el centro se pasa limpio');
});
test('los barriles de la torre estallan y hieren a guardias y cazador',()=>{
 const {s,r,p,e}=deckAt(3);p.x=600;const box=Works.targets(s,r,e,p,{award(){}}).filter(b=>b.thickness===28);assert.equal(box.length,Works.BARRELS.length);
 const n=Rig.create(3,1).guards[0];const [,x]=Works.BARRELS[3];Object.assign(n,{x:x+28,y:Rig.floors[3],hp:3});r.guards.push(n);box.find(b=>Math.abs(b.x+10-x)<1).impact();assert.equal(n.hp,0);assert.ok(r.works.gone.includes('barrel-3'));
 const b=deckAt(2);b.p.x=Works.BARRELS[2][1]+20;const hp=b.e.hp;Works.targets(b.s,b.r,b.e,b.p,{award(){}}).find(o=>o.thickness===28&&Math.abs(o.x+10-Works.BARRELS[2][1])<1).impact();assert.ok(b.e.hp<hp);
});
test('la fuga silba antes de soplar, quema dentro del chorro y la válvula la cierra',()=>{
 const {s,r,p,e}=deckAt(1),[,x]=Works.LEAKS[0];p.x=x+Works.JET.side;let warned=false,hurt=null;const full=e.hp;
 for(let k=0;k<60*4&&hurt===null;k++){const q=Works.leak(r,0);if(q.warn>.5)warned=true;W.update(s,{},DT);p.x=x+Works.JET.side;p.vx=0;if(e.hp<full)hurt=warned;}
 assert.equal(hurt,true,'primero avisa');Works.targets(s,r,e,p,{award(){}}).find(b=>b.thickness===26).impact();e.invincible=0;const hp=e.hp;for(let k=0;k<60*4;k++){W.update(s,{},DT);p.x=x+Works.JET.side;}assert.equal(e.hp,hp,'cerrada no quema');
});
test('el botiquín común cura una vez y el dron vuela sobre su cubierta y cae en ella',()=>{
 const {s,r,p,e}=deckAt(2);e.hp=2;p.x=Works.PICKS[2][1];const got=W.update(s,{},DT).filter(v=>v.type==='locker');assert.equal(got.length,1);assert.equal(e.hp,32);assert.equal(W.update(s,{},DT).filter(v=>v.type==='locker').length,0);
 r.works.called=[1];p.x=300;W.update(s,{},DT);const n=r.drones[0];assert.ok(n);for(let k=0;k<200;k++){W.update(s,{},DT);p.x=300;e.invincible=9;}assert.ok(n.y<Rig.floors[2]-50&&n.y>Rig.floors[3],'entre dos cubiertas: '+n.y);
 n.hp=0;for(let k=0;k<120;k++)W.update(s,{},DT);assert.equal(n.y,Rig.floors[2]);assert.equal(r.drones.length,0);assert.ok(s.awards.has(n.id));
 const copy=W.restore(9,JSON.parse(JSON.stringify(W.snapshot(s))));assert.deepEqual(copy.rig.works,r.works);
});
test('la página carga lo nuevo en orden y las hojas existen',()=>{
 for(const [page,files]of [['level-nine.html',['delta-traffic.js','rig-works.js','new-york-war.js','delta-fx.js','key-prompt.js']],['level-ten.html',['delta-traffic.js']]]){const html=fs.readFileSync(page,'utf8');for(const f of files)assert.ok(html.includes('src="'+f+'"'),page+' '+f);assert.ok(html.indexOf('delta-traffic.js')<html.indexOf('horizon-world.js'));}
 const code=fs.readFileSync('horizon-renderer.js','utf8')+fs.readFileSync('oil-rig-renderer.js','utf8');for(const f of ['puente-delta','vigia-delta','flotantes-delta','gabarra-popa','balsa-suministro-2','torre-objetos','dron-asalto']){assert.ok(code.includes(f),f);assert.ok(fs.existsSync('assets/sprites/'+f+'.webp'),f);}
});
