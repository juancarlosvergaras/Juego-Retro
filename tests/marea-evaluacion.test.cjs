'use strict';
// Misión 09 según la evaluación E-9: jefe exigente y legible, torre despejada, suministros comunes,
// gabarras junto al muro, golpes que se notan y un final en el que ningún barco cruza la piedra.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const W=require('../horizon-world'),T=require('../delta-traffic'),Rig=require('../oil-rig'),Works=require('../rig-works'),B=require('../contramaestre'),Stage=require('../delta-stage'),dt=1/120,ROOF=B.ROOF,{dodge}=require('./apoyo-contramaestre.cjs');
function arena({rage=false,x=300}={}){
 const s=W.retry({...W.create(9),checkpoint:5});s.harm=1;s.grace=0;const r=s.rig,gear=Rig.equip(s),p=r.p,b=r.boss;Object.assign(p,{x,y:ROOF,ground:Rig.platforms[4],grounded:true,vy:0,ladder:null});
 r.deck=4;b.active=true;if(rage){b.hp=b.max*.45;}W.update(s,{},dt);gear.e.maxHp=gear.e.hp=9999;gear.e.invincible=0;return{s,r,p,b,e:gear.e};
}
const step=(g,i={})=>{g.e.streetTargets=[];return W.update(g.s,i,dt);};
const force=(g,move)=>{const {r,s,b}=g;b.move=null;b.dizzy=0;b.y=ROOF;b.sent=0;b.landed=b.back=false;b.rest=99;r.hazards=[];B.start(r,s,move);};

test('la embestida cruza la cubierta entera, avisa y acaba con el jefe aturdido contra la baranda',()=>{
 const g=arena({x:300});g.b.x=600;g.p.x=300;force(g,'rush');const from=g.b.x;let warned=0,dizzy=false,far=from;
 for(let i=0;i<4/dt&&!dizzy;i++){if(B.tell(g.b)!==null)warned+=dt;g.p.x=300;g.p.y=ROOF-120;g.p.vy=0;for(const e of step(g))if(e.type==='foremanDizzy')dizzy=true;far=Math.min(far,g.b.x);}
 assert.ok(warned>.7);assert.ok(dizzy&&g.b.dizzy>.9);assert.equal(far,B.LEFT);assert.ok(from-far>500,'recorre '+(from-far));
 const m=arena({rage:true});m.b.x=600;force(m,'rush');let turns=0,face=m.b.face;for(let i=0;i<7/dt&&!(m.b.dizzy>0);i++){m.p.y=ROOF-120;m.p.vy=0;step(m);if(m.b.face!==face&&m.b.move){turns++;face=m.b.face;}}assert.equal(turns,1,'encendido vuelve una vez');
});
test('ataca más seguido que antes y con el doble de peligros, enseña los seis golpes y luego no repite el último',()=>{
 // El jefe anterior, medido igual: 25 ataques y 21 peligros por minuto en calma, 26 y 33 encendido.
 const count=rage=>{const g=arena({rage}),seen=[];let threats=0;const known=new Set();for(let i=0;i<60/dt;i++){g.b.hp=rage?g.b.max*.4:g.b.max;g.e.invincible=9;g.p.x=300+120*Math.sin(i*dt*.6);g.p.y=ROOF;for(const e of step(g))if(e.type==='foremanTell')seen.push(e.attack);for(const h of g.r.hazards)if(!known.has(h)){known.add(h);threats++;}}return{seen,threats};};
 const calm=count(false),mad=count(true);if(process.env.JEFE)console.log(calm.seen.length,calm.threats,mad.seen.length,mad.threats);
 assert.deepEqual(calm.seen.slice(0,6),B.TEACH);assert.equal(mad.seen[0],'steam');for(let i=1;i<calm.seen.length;i++)assert.notEqual(calm.seen[i],calm.seen[i-1]);
 assert.ok(calm.seen.length>=31&&calm.threats>=42,calm.seen.length+' '+calm.threats);assert.ok(mad.seen.length>=31&&mad.threats>=66,mad.seen.length+' '+mad.threats);
});
test('entre golpes camina: no se queda plantado',()=>{
 const g=arena();let moved=0,last=g.b.x,min=999,max=0;for(let i=0;i<40/dt;i++){g.e.invincible=9;g.p.x=360+290*Math.sin(i*dt*.35);step(g);moved+=Math.abs(g.b.x-last);last=g.b.x;min=Math.min(min,last);max=Math.max(max,last);}
 assert.ok(moved>2400,String(moved));assert.ok(min<120&&max>600);
});
test('la lluvia de bidones marca huecos iguales y en ellos no se recibe nada',()=>{
 for(const safe of [true,false]){const g=arena({x:360});force(g,'spill');const m=g.b.marks.slice();for(let i=1;i<m.length;i++)assert.ok(m[i]-m[i-1]-70>=30);const hp=g.e.hp;
  for(let i=0;i<3.2/dt;i++){g.p.x=safe?360+52:360;g.p.y=ROOF;step(g);g.b.rest=99;}assert.equal(g.e.hp<hp,!safe);}
});
test('se le puede ganar leyendo los avisos: un minuto con pocos golpes',()=>{
 for(const rage of [false,true]){const g=arena({rage}),log=[];for(let i=0;i<60/dt;i++){g.b.hp=rage?g.b.max*.4:g.b.max;const hp=g.e.hp,m=g.b.move;step(g,dodge(g));if(g.e.hp<hp)log.push([(i*dt).toFixed(1),m,g.b.age.toFixed(2),Math.round(g.p.x),Math.round(g.p.y),Math.round(g.b.x),g.r.hazards.map(h=>h.kind+Math.round(h.x)+(h.delay>0?'d':'')).join(' ')].join('|'));}
  if(process.env.JEFE)console.log(rage,log.length+'\n'+log.join('\n'));assert.ok(log.length<=(rage?11:7),(rage?'encendido ':'en calma ')+log.length+'\n'+log.join('\n'));}
});

test('en la torre nada queda amontonado: guardias, barriles, fugas y recogibles van separados',()=>{
 const all=[...Works.BARRELS.map(o=>[...o.slice(0,2),'barril']),...Works.LEAKS.map(o=>[...o,'fuga']),...Works.PICKS.map(o=>[...o.slice(0,2),'recogible']),...Rig.create(0,1).guards.map(n=>[n.deck,n.x,'guardia'])];
 for(let i=0;i<all.length;i++)for(let j=0;j<i;j++)if(all[i][0]===all[j][0])assert.ok(Math.abs(all[i][1]-all[j][1])>=70,all[i]+' y '+all[j]);
 // Ningún chorro sopla donde se sube o se llega por una escalera.
 for(const [d,x]of Works.LEAKS)for(const k of [d-1,d])assert.ok(Math.abs(x+Works.JET.side-Rig.ladders[k].x)>=45,'chorro '+d+' y escalera '+k);
 for(let d=0;d<4;d++)assert.ok(Works.BARRELS.filter(b=>b[0]===d).length<=1);
 for(const [d,x]of [...Works.PICKS,...Works.BARRELS]){const f=Rig.platforms[d];assert.ok(x>f.x+10&&x<f.x+f.w-10,'sobre la cubierta '+d);}
});
test('el arma de la torre sale al azar, se entrega con munición y se conserva al guardar',()=>{
 const seen=new Set();for(let i=0;i<60;i++){const w=Works.fresh();assert.equal(new Set(w.rolls).size,3);seen.add(w.rolls[0]);}assert.ok(seen.size>=3);
 const s=W.retry({...W.create(9),checkpoint:3}),r=s.rig,e=Rig.equip(s).e,item=Works.items(r).find(o=>o.type==='weapon');r.guards=[];r.deck=item.y===Rig.floors[1]?1:3;Object.assign(r.p,{x:item.x,y:item.y,ground:Rig.platforms[r.deck],grounded:true,vy:0,ladder:null});
 const got=W.update(s,{},dt).find(v=>v.type==='locker');assert.match(got.text,/Arma al azar/);assert.ok(e.inventory.owned.includes(item.slot));assert.ok(Works.items(r).find(o=>o.id===item.id).taken);
 assert.deepEqual(W.restore(9,JSON.parse(JSON.stringify(W.snapshot(s)))).rig.works,r.works);
});
test('las gabarras caben en el agua junto al muro, por el centro se pasa limpio y contra la popa se choca',()=>{
 T.BARGES.forEach((_,i)=>{const b=T.barge(i,W),w=W.breadth(b.z);assert.ok(Math.abs(b.lane)+T.BARGE.half<w);assert.ok(w-T.BARGE.half*2-3>6,'queda canal');});
 const b=T.barge(0,W),run=lane=>{const s=W.create(9);Object.assign(s,{phase:'play',route:b.z-9,speed:60,harm:1,grace:0});s.enemies=[];s.shots=[];s.crate=null;s.lane=lane;const seen=[];for(let i=0;i<60;i++)seen.push(...W.update(s,{x:lane?b.side:0},dt).map(e=>e.type),s.jolt?'jolt':'');return{s,seen};};
 const hit=run(b.lane),free=run(0);assert.ok(hit.seen.includes('ram')&&hit.seen.includes('jolt'));assert.ok(hit.s.hp<100);assert.equal(free.s.hp,100);assert.ok(!free.seen.includes('ram'));
 assert.equal(W.snapshot(hit.s).jolt,undefined);
});
test('los barcos salen por la abertura, no tocan las torres y terminan fuera del cuadro',()=>{
 const G=Stage.RIVER.gate,half=G.size*.17,saw=[0,0,0];
 for(let t=0;t<Stage.ENDING;t+=1/60)for(const b of Stage.ending(t,{x:300,y:296}).boats)if(b.visible){
  saw[b.kind]++;const beam=(b.turn<.02?36:36+76*b.turn)*b.width/222;
  // Mientras está entre las torres va de proa y cabe entero en el hueco.
  if(b.y<G.y+4)assert.ok(Math.abs(b.x-G.x)+beam<half+6&&b.turn<.1,[t.toFixed(2),b.kind,Math.round(b.x),Math.round(b.y),b.turn.toFixed(2),Math.round(beam)].join(' '));
 }
 assert.ok(saw.every(n=>n>240));const last=Stage.ending(Stage.CUES.boats+Stage.RIVER.sail-.02,{x:300,y:296}).boats[0];assert.ok(last.x+last.width/2<20,'sale por la izquierda: '+last.x);
});

test('el jefe avisa con el cuerpo: sin letreros, auras, estrellas ni copias dibujadas encima',()=>{
 const code=fs.readFileSync('oil-rig-renderer.js','utf8');assert.doesNotMatch(code,/SIGNS|TONES|function (sign|aura)\(|ghosts/);assert.doesNotMatch(fs.readFileSync('mission-nine-story.js','utf8'),/letrero que lleva/);
});
