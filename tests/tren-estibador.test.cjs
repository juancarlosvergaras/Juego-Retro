'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const T=require('../tren'),DT=1/120;
function arena(kind,wave,gap=90){
 const s=T.create({version:2,checkpoint:wave-wave%2});s.wave=wave;s.locked=true;s.arenaLeft=T.waves[wave].x-375;s.cam=s.arenaLeft-96;s.pending=[];s.supplies=[];s.barrels=[];s.nextBike=99;
 const p=s.player,hp=T.foes[kind].hp;p.x=s.arenaLeft+300;p.y=366;p.face=1;
 const n={kind,id:1,x:p.x+gap,y:366,z:0,face:-1,hp,maxHp:hp,act:'idle',age:0,cool:9,wind:0,strike:0,stun:0,turn:0,dash:0,recoil:0,hoverAge:0,stride:0,gaitWeight:0};s.enemies=[n];return{s,n,p};
}
const run=(s,frames,input={})=>{const log=[];for(let i=0;i<frames;i++)log.push(...T.update(s,input,DT));return log;};
test('el Estibador 6 espera en el patio de vías y la locomotora lo deja vendido',()=>{
 const where=T.waves.flatMap((w,i)=>w.cast.filter(c=>c.kind==='porter').map(()=>i));assert.deepEqual(where,[16]);assert.equal(T.waves[16].hazard,'loco');
 const {s,n}=arena('porter',16,200);s.player.y=310;n.y=402;const hp=n.hp;
 s.bikes=[{kind:'loco',rider:true,solid:true,hp:1,x:n.x-300,y:402,dir:1,vx:760,warn:0,t:0,struck:new Set()}];
 const log=[];for(let i=0;i<90;i++){n.y=n.hp>0&&!n.down?402:n.y;log.push(...T.update(s,{},DT));}
 assert.ok(log.includes('dazed'));assert.ok(hp-n.hp>=90);assert.ok(n.dazed>0);
});
test('pelea con las reglas del Lote 10: avisa, embiste y se estrella',()=>{
 const {s,n}=arena('porter',16,200);n.cool=0;n.next='rush';let warned=0;const log=[];
 for(let i=0;i<340;i++){if(n.raid&&!n.raid.done)warned+=DT;log.push(...T.update(s,{down:true},DT));}
 assert.ok(warned>.6);assert.ok(log.includes('dazed'));
});
test('el freno de emergencia clava el tren, tumba a los demás y a Cap no lo mueve',()=>{
 const {s,n,p}=arena('batter',8,140);const f=s.fixtures.find(f=>f.kind==='brake'&&f.wave===8);assert.ok(f);
 s.ride.phase='cruise';s.ride.v=600;p.x=f.x-46;p.y=312;n.x=p.x+190;n.y=380;const hp=p.hp;
 T.update(s,{attack:'kick'},DT);const log=run(s,34);const x=p.x;log.push(...run(s,70));
 assert.ok(log.includes('lever')&&log.includes('jolt'));assert.ok(n.stun>0||n.hp<n.maxHp);assert.ok(Math.abs(p.x-x)<1);assert.equal(p.hp,hp);
 run(s,200);assert.equal(s.jolt.pulled,false,'vuelve la calma');
});
test('con el tren parado la palanca no hace nada',()=>{
 const {s,p}=arena('batter',8,300);const f=s.fixtures.find(f=>f.kind==='brake'&&f.wave===8);s.ride.phase='closing';s.ride.v=0;p.x=f.x-46;p.y=312;
 T.update(s,{attack:'kick'},DT);const log=run(s,20);assert.ok(!log.includes('lever'));
});
test('el carro de equipajes sale rodando de una patada y arrolla',()=>{
 const {s,n,p}=arena('batter',3,240);const f=s.fixtures.find(f=>f.kind==='trolley'&&f.wave===3);p.x=f.x-60;p.y=312;n.x=f.x+170;n.y=f.y;n.y=306;f.y=f.lane=306;const hp=n.hp;
 T.update(s,{attack:'kick'},DT);const log=run(s,110);assert.ok(log.includes('roll'));assert.ok(n.hp<hp);assert.equal(s.known.trolley,true);
});
test('Hollín enseña sus cinco ataques en orden y después los baraja',()=>{
 const {s,n,p}=arena('engineer',23,200);n.cool=0;s.god=true;const seen=[];let last=null;
 for(let i=0;i<120*150&&seen.length<15;i++){n.hp=n.maxHp;n.phase=undefined;s.props=[];s.slicks=[];p.x=n.x-150<s.arenaLeft+40?n.x+150:n.x-150;p.y=n.y;p.stun=0;T.update(s,{},DT);if(n.tech&&n.tech!==last){last=n.tech;seen.push(n.tech.kind);}}
 assert.deepEqual(seen.slice(0,5),T.patterns[0]);assert.equal(seen.length,15);assert.notDeepEqual(seen.slice(5,10),T.patterns[0]);
 assert.deepEqual([...new Set(seen.slice(5,10))].sort(),[...T.patterns[0]].sort());for(let i=1;i<15;i++)assert.notEqual(seen[i],seen[i-1]);
});
test('las piezas nuevas existen y las juntas del suelo llevan umbral',()=>{
 for(const f of ['tren-estibador.png','tren-pasos-estibador.webp','tren-estibador-caida.webp','tren-freno-3.webp','tren-umbral.webp','build-tren-estibador.py'])assert.ok(fs.existsSync('assets/sprites/'+f),f);
 const paint=fs.readFileSync('tren-renderer.js','utf8');assert.match(paint,/art\.sill/);assert.match(paint,/brake:'GOLPÉALO/);
});
test('el papel de Cap se puede preguntar al dibujar: no es un enemigo',()=>{
 assert.equal(T.role(T.create().player),'fighter');assert.equal(T.role({kind:'porter'}),'lote');assert.equal(T.role({kind:'inspector'}),'blackWolf');
});
