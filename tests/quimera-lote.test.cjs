'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const Q=require('../quimera');
const dt=1/120;
function arena(kind,gap=80,wave=15){
 const s=Q.create();s.wave=wave;s.locked=true;s.arenaLeft=Q.waves[wave].x-375;s.pending=[];s.cam=s.arenaLeft-96;s.supplies=[];s.fixtures=[];s.barrels=[];
 const p=s.player,hp=Q.foes[kind].hp;p.x=s.arenaLeft+300;p.y=366;p.face=1;
 const n={kind,id:1,x:p.x+gap,y:366,z:0,face:-1,hp,maxHp:hp,act:'idle',age:0,cool:0,wind:0,strike:0,stun:0,turn:0,dash:0,recoil:0,hoverAge:0,stride:0,gaitWeight:0};
 s.enemies=[n];return{s,n,p};
}
const run=(s,frames,input={})=>{const log=[];for(let i=0;i<frames;i++)log.push(...Q.update(s,typeof input==='function'?input():input,dt));return log;};
test('el Lote 10 aparece una vez, en el pabellón, acompañado y sin abrir la oleada',()=>{
 const where=Q.waves.flatMap((w,i)=>w.cast.filter(c=>c.kind==='lote').map(()=>i));assert.deepEqual(where,[15]);
 assert.notEqual(Q.waves[15].cast[0].kind,'lote');assert.equal(Q.zones[Q.zoneOf(15)],'Pabellón de aislamiento');
});
test('el mazazo avisa, daña si te quedas y se esquiva cambiando de carril',()=>{
 for(const dodge of [false,true]){
  const {s,n,p}=arena('lote');n.next='smash';let warned=0;const before=p.hp;
  for(let i=0;i<200&&!n.raid?.done;i++){if(n.wind>0){warned+=dt;assert.equal(p.hp,before);}Q.update(s,dodge?{down:true}:{},dt);}
  assert.ok(warned>.7);run(s,4);assert.equal(p.hp<before,!dodge);
 }
});
test('la embestida acaba contra el borde o un bidón y lo deja vendido',()=>{
 const wall=arena('lote',200);wall.n.next='rush';wall.p.y=366;
 let log=run(wall.s,40);wall.p.y=420;log.push(...run(wall.s,260,{down:true}));
 assert.ok(log.includes('dazed'));
 const {s,n}=arena('lote',200);n.next='rush';s.barrels=[{id:1,x:s.player.x+60,y:366,hp:14,burst:false,fuse:0,hitAt:-10}];const hp=n.hp;
 run(s,40);s.player.y=426;log=run(s,130+Q.FUSE*120,{down:true});
 assert.ok(log.includes('dazed')&&log.includes('blast'));assert.ok(n.hp<hp-40,'el bidón también lo quema');
});
test('aturdido recibe más daño y no se le puede agarrar ni levantar',()=>{
 const hit=dazed=>{const {s,n}=arena('lote',40);n.cool=9;n.dazed=dazed?3:0;const hp=n.hp;Q.update(s,{attack:'kick'},dt);run(s,40);assert.ok(!n.air);assert.equal(Q.grabbable(s),null);return hp-n.hp;};
 assert.ok(hit(true)>hit(false));
});
test('los jefes enseñan sus ataques en orden y luego los barajan sin repetir',()=>{
 const seen=[];const {s,n,p}=arena('lote',90);let last=null;
 for(let i=0;i<120*90&&seen.length<14;i++){p.hp=100;n.hp=n.maxHp;n.phase=undefined;p.x=n.x-90<s.arenaLeft+30?n.x+90:n.x-90;p.y=n.y;Q.update(s,{},dt);if(n.raid&&n.raid!==last&&!n.raid.again){last=n.raid;seen.push(n.raid.kind);}}
 assert.deepEqual(seen.slice(0,3),['smash','rush','gas']);assert.equal(seen.length,14);
 for(let i=1;i<seen.length;i++)assert.notEqual(seen[i],seen[i-1]);
 assert.notDeepEqual(seen.slice(3,6).concat(seen.slice(6,9),seen.slice(9,12)),[...Array(3)].flatMap(()=>['smash','rush','gas']));
});
test('el Lobo Negro salta al círculo marcado y queda abierto al caer',()=>{
 for(const move of [false,true]){
  const {s,n,p}=arena('blackWolf',200,5);n.next='pounce';n.turn=5;const before=p.hp;let apex=0,open=false;
  for(let i=0;i<170;i++){Q.update(s,move?{left:true,up:true}:{},dt);apex=Math.max(apex,n.z);if(n.exposed>0&&n.stun>0)open=true;}
  assert.ok(apex>80);assert.ok(open);assert.equal(p.hp<before,!move);
 }
});
test('el artillero alterna ráfaga y granadas, y siempre recalienta después',()=>{
 const {s,n,p}=arena('gunner',300,11);n.next='rain';n.turn=1;let thrown=0,hot=false;
 for(let i=0;i<600&&!hot;i++){p.hp=100;thrown+=Q.update(s,{},dt).filter(e=>e==='grenade').length;hot=n.overheat>0;}
 assert.equal(thrown,4);assert.ok(hot);
});
test('Varela abre una celda y quien sale no vuelve a levantarse',()=>{
 const {s,n}=arena('scientist',200,17);n.next='call';n.turn=4;run(s,140);
 const guest=s.enemies.find(o=>o.kind==='infected');assert.ok(guest?.revived);assert.ok(guest.hp<guest.maxHp);
 const crowd=arena('scientist',200,17);crowd.n.next='call';crowd.n.turn=4;for(let i=2;i<5;i++)crowd.s.enemies.push({...crowd.n,kind:'infected',id:i,cool:9,hp:42,maxHp:42,next:null,x:crowd.n.x+i*40});
 run(crowd.s,20);assert.equal(crowd.n.tech.kind,'flask','no llama a más si ya hay compañía');
});
test('cada objeto se explica hasta el primer uso',()=>{
 const s=Q.create();assert.deepEqual(s.known,{});const f=s.fixtures.find(f=>f.kind==='hydrant');s.wave=f.wave;s.player.x=f.x-50;s.player.y=312;s.player.face=1;
 Q.update(s,{attack:'kick'},dt);run(s,40);assert.equal(s.known.hydrant,true);
 const paint=fs.readFileSync('quimera-renderer.js','utf8');for(const kind of ['barrel','cask','fish','vending','hydrant','generator','tank','van'])assert.match(paint,new RegExp('const uses=\\{[^}]*'+kind+':'));
});
test('la hoja del Lote 10 existe, se genera del reparto y tiene su ficha',()=>{
 for(const f of ['quimera-lote.png','quimera-pasos-lote.webp','quimera-lote-caida.webp','build-quimera-lote.py'])assert.ok(fs.existsSync('assets/sprites/'+f),f);
 assert.match(fs.readFileSync('quimera-game.js','utf8'),/lote:\['LOTE 10'/);
});
