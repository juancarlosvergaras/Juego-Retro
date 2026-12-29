const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const A=require('../arsenal'),P=require('../physics'),K=require('../mausoleum-king'),S=require('../sound-events'),F=require('../filtro');
const gear=(slot,ammo,extra={})=>({inventory:{selected:slot,owned:[1,3,4,5,6,7,8,9],ammo:{[slot]:ammo}},bullets:[],cooldown:0,...extra}),man=()=>Object.assign(P.createPlayer(),{grounded:true,aim:{x:1,y:0}});
test('al vaciar el cargador el arma se calla, se recarga sola y sigue',()=>{
 for(const [slot,size]of Object.entries(A.MAGS)){const n=Number(slot),e=gear(n,size*3),p=man();let fired=0;
  while(A.fire(e.inventory,p))fired++;assert.equal(fired,size,'cargador '+n);assert.equal(e.inventory.ammo[n],size*2);
  A.tickRobot(e,.01);assert.ok(e.reload,'empieza sola');A.tickRobot(e,A.RELOAD[n]*.9);assert.equal(A.fire(e.inventory,p),null,'no dispara a medias');
  A.tickRobot(e,A.RELOAD[n]*.2);assert.equal(e.reload,null);assert.deepEqual({...A.magazine(e.inventory,n)},{size,loaded:size,total:size*2,count:2});assert.ok(A.fire(e.inventory,p));}
});
test('la R recarga a medias sin perder balas y guardar el arma interrumpe el cambio',()=>{
 const e=gear(3,60),p=man();for(let i=0;i<4;i++)A.fire(e.inventory,p);assert.equal(A.magazine(e.inventory).loaded,6);
 A.askReload();A.tickRobot(e,.01);assert.ok(e.reload);assert.equal(e.inventory.ammo[3],56,'nada se tira');
 e.inventory.selected=5;e.inventory.ammo[5]=30;A.tickRobot(e,.01);assert.equal(e.reload,null);e.inventory.selected=3;A.tickRobot(e,.01);assert.ok(e.reload,'vuelve a empezar');A.tickRobot(e,2);assert.equal(A.magazine(e.inventory).loaded,10);
 assert.equal(A.reload(e),false,'lleno no se recarga');const last=gear(3,3);A.magazine(last.inventory);assert.equal(A.reload(last),false,'sin reserva tampoco');
});
test('las granadas y el cuerpo a cuerpo no llevan cargador, y el robot recarga sus dos manos',()=>{
 for(const slot of [1,9])assert.equal(A.magazine(gear(slot,5).inventory),null);
 const e=gear(3,40),p=Object.assign(man(),{form:'robot'});e.inventory.ammo[5]=60;e.inventory.secondary=5;let shots=0;for(let i=0;i<120*30;i++){A.tickRobot(e,1/120);if(A.fireRobot(e,p))shots++;}assert.equal(e.inventory.ammo[3],0);assert.equal(e.inventory.ammo[5],0,'gasta toda la munición de las dos');
});
test('cada pieza de la recarga suena una vez y con su sonido',()=>{
 const names=require('fs').readFileSync('sound-effects.js','utf8');for(const slot in A.CUES)for(const [,n]of A.CUES[slot])assert.ok(names.includes("'"+n+"'"),n);
 const heard=[],sound=S.create({play:n=>heard.push(n),loop(){}}),e=gear(5,90,{hp:1,enemies:[]}),p=man();A.magazine(e.inventory);e.inventory.mag[5]=0;A.tickRobot(e,.001);
 for(let i=0;i<200;i++){sound.update({player:p,encounter:e},.01);A.tickRobot(e,.01);}assert.deepEqual(heard.filter(n=>['magOut','magIn','bolt'].includes(n)),['magOut','magIn','bolt']);
});
const fight=(stage,phase,x=1600,opt={})=>{const k=Object.assign(K.create({stage,active:true,x:1800}),{phase,age:0,facing:-1,throwAt:{x,y:597},...opt}),p={x,y:620,h:46,w:24,grounded:true};const hits=[];return{k,p,hits,run(s,act){for(let i=0;i<s*120;i++){act?.(k,p,i/120);K.update(k,p,1/120,(at,d)=>hits.push(d));}}};};
test('el pisotón alcanza a quien pisa el suelo en toda la sala y no a quien salta',()=>{
 const f=fight(1,'stomp',500);f.run(1.3);assert.equal(f.hits.length,1);const j=fight(1,'stomp',500);j.run(1.5,(k,p,t)=>{const air=t>.9&&t<1.45;p.grounded=!air;p.y=air?560:620;});assert.equal(j.hits.length,0);
});
test('la espada lanzada se queda clavada y el rey arranca otra: nunca más de cuatro en el suelo',()=>{
 const f=fight(1,'toss',1200);f.run(2.6);assert.equal(f.k.blades.length,1);assert.ok(f.k.blades[0].stuck);assert.ok(f.hits.length<=1);f.k.cooldown=99;f.run(3);assert.equal(f.k.blades.length,1,'sigue ahí');
 for(let i=0;i<7;i++){Object.assign(f.k,{phase:'toss',age:0});f.run(2.9);f.k.cooldown=99;}assert.ok(f.k.blades.length<=4);
 const last=K.pose({...f.k,phase:'toss',age:2.7});assert.deepEqual([last.row,last.frame],[1,0],'vuelve a empuñar una espada');
});
test('la losa sube, corre hacia el cazador y se salta; se parte contra lo macizo',()=>{
 const f=fight(1,'wall',1300);f.run(1.4);assert.equal(f.k.walls.length,1);assert.equal(f.k.walls[0].rise,1);f.run(2.2);assert.equal(f.hits.length,1);assert.equal(f.k.walls.length,0);
 const j=fight(1,'wall',1300);j.run(4,(k,p)=>{const w=k.walls[0];p.y=w&&Math.abs(w.x-p.x)<120?500:620;});assert.equal(j.hits.length,0);
});
test('la corona va y vuelve, y mientras tanto el rey pelea con la cabeza descubierta',()=>{
 const f=fight(2,'crown',1500);f.run(.9);assert.ok(f.k.crown);let far=0;f.run(1.3,k=>{if(k.crown)far=Math.max(far,Math.abs(k.crown.x-k.x));});assert.ok(far>300);assert.equal(f.k.crown,null);
 assert.ok(K.pose({...f.k,phase:'crown',age:1.2}).row>=5);assert.ok(K.pose({...f.k,phase:'crown',age:2.3}).row<5);
});
test('huesos y plasma avisan antes de hacer daño y dejan sitio donde ponerse',()=>{
 const f=fight(2,'bones',1500);f.run(.7);assert.ok(f.k.spikes.length>=6);assert.equal(f.hits.length,0);const xs=f.k.spikes.map(s=>s.x).sort((a,b)=>a-b);assert.ok(xs.slice(1).every((x,i)=>x-xs[i]>=90),'cabe el cazador');
 const r=fight(2,'rain',1500);r.run(1.2);assert.ok(r.k.drops.length>=14);assert.equal(r.hits.length,0);r.k.cooldown=99;r.run(5);assert.equal(r.k.drops.length,0);
});
test('las dos fases usan todos sus ataques y la segunda va más deprisa',()=>{
 for(const [stage,all]of [[1,['sword','stomp','wall','toss','rock']],[2,['claw','bones','crown','leap','rain','vomit']]])for(const a of all)assert.ok([...K.PLAN[stage].near,...K.PLAN[stage].far].includes(a),a);
 assert.ok(K.PACE[2].walk>K.PACE[1].walk&&K.PACE[1].walk>=50&&K.PACE[2].wait<K.PACE[1].wait);
});
test('los filtros se redondean para no fabricar un recorte por cuadro',()=>{
 assert.equal(F.normal('none'),'');assert.equal(F.normal('brightness(1.4231) hue-rotate(21.3deg)'),'brightness(1.4) hue-rotate(22deg)');assert.equal(F.normal('brightness(1.41)'),F.normal('brightness(1.39)'));
 for(const f of fs.readdirSync('.').filter(f=>/^(index|base|level-|fuga|puerto|quimera|tren).*\.html$/.test(f)))assert.ok(fs.readFileSync(f,'utf8').includes('src="filtro.js"'),f);
});
