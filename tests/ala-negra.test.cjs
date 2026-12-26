// Misión 10: el Ala Negra, sus minas de globo, las cápsulas de suministro y la vista cenital más cercana.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const W=require('../horizon-world'),A=require('../cenit-ala'),R=require('../horizon-renderer');
const DT=1/60;
function caldera(t=A.AT){const s=W.create(10);s.route=W.turnAt+W.orbitLength+200;s.player.z=s.route;s.blend=1;s.nextWave=99;s.flightTime=t;s.checkpoint=1;s.giftWait=99;return s;}
const run=(s,time,each,input={})=>{const out=[];for(let i=0;i<time/DT;i++){out.push(...W.update(s,typeof input==='function'?input():input,DT));each?.(s);}return out;};
const boss=s=>s.enemies.find(n=>n.kind==='bomber');

test('el Ala Negra adelanta sin saltos, se queda a tiro y detiene el reloj de la caldera',()=>{
 const s=caldera();s.god=true;let last=null;run(s,14,()=>{const n=boss(s);if(!n)return;if(last)assert.ok(Math.hypot(n.x-last.x,n.y-last.y,n.z-last.z)<7,'sin saltos');last={x:n.x,y:n.y,z:n.z};
  if(n.age>5){const at=R.project(R.camera(s),n);assert.ok(at&&at[0]>40&&at[0]<600&&at[1]>30&&at[1]<300,'en cuadro '+at);}});
 assert.ok(s.flightTime<A.AT+.2);assert.equal(s.carrier,false);assert.equal(s.enemies.filter(n=>n.kind==='bomber').length,1);
});
test('avisa sus tres ataques, cambia el orden y se enfurece una vez',()=>{
 const s=caldera();s.god=true;const seen=[],first={};let t=0;
 run(s,34,()=>{t+=DT;for(const e of s.events)if(e.type==='ala')seen.push([e.act,t]);if(Math.abs(t-20)<DT/2)boss(s).hp=A.HP*.4;});
 const moves=seen.map(v=>v[0]).filter(a=>['tail','mines','fan'].includes(a));assert.deepEqual(moves.slice(0,6),['tail','mines','fan','fan','tail','mines']);assert.equal(seen.filter(v=>v[0]==='fury').length,1);
 for(const [i,[act,at]]of seen.entries())if(['tail','fan'].includes(act)){const shot=seen.slice(i+1).find(v=>v[0]==='gun');assert.ok(shot[1]-at>.7,'aviso de '+act);}
});
test('se le acierta en el ala, no fuera, y al caer premia una vez, suelta una cápsula y sigue la misión',()=>{
 const n={x:0,y:50,z:0,yaw:0};assert.equal(A.hit({x:18,y:50,z:2,damage:3},n),3);assert.equal(A.hit({x:33,y:50,z:0,damage:3},n),0);assert.equal(A.hit({x:0,y:60,z:0,damage:3},n),0);
 const s=caldera();s.god=true;run(s,4);const b=boss(s);b.hp=1;s.shots.push({x:b.x,y:b.y,z:b.z-3,vx:0,vy:0,vz:200,kind:'tracer',life:1,damage:4});const events=run(s,.2);
 assert.equal(events.filter(e=>e.type==='ala'&&e.act==='down').length,1);assert.equal(events.filter(e=>e.type==='points'&&e.id==='ala-negra').length,1);assert.equal(s.gift.kind,'hull');assert.ok(!boss(s));
 const from=s.flightTime;run(s,1);assert.ok(s.flightTime>from+.9);assert.ok(!boss(s),'no vuelve');
});
test('si no lo derriban se retira y el Cénit aparece igual',()=>{const s=caldera();s.god=true;s.harm=0;let fled=false;for(let i=0;i<60/DT&&!fled;i++)fled=W.update(s,{},DT).some(e=>e.type==='ala'&&e.act==='flee');assert.ok(fled);run(s,22);assert.ok(s.carrier);});
test('las minas de globo se revientan a tiros y hieren al tocarlas',()=>{
 const s=caldera(0);s.balloons=[{id:'g',x:s.player.x,y:s.player.y,z:s.player.z+60,age:0}];s.shots.push({x:s.player.x,y:s.player.y,z:s.player.z+52,vx:0,vy:0,vz:200,kind:'tracer',life:1,damage:1});run(s,.1);assert.equal(s.balloons.length,0);assert.equal(s.hp,100);
 const q=caldera(0);q.balloons=[{id:'g',x:q.player.x,y:q.player.y,z:q.player.z+20,age:0}];run(q,.6);assert.ok(q.hp<100&&q.impact.source==='Mina aérea');
});
test('las cápsulas de la formación se recogen una vez y se recuerdan; en vuelo libre llegan por delante',()=>{
 const d=A.DROPS[0],s=W.create(10);s.route=d.z-6;s.player.z=s.route;s.player.x=d.x;s.nextWave=99;s.hp=40;let got=0;run(s,.5,()=>{got+=s.events.filter(e=>e.type==='capsule'&&e.act==='take').length;s.player.x=d.x;});
 assert.equal(got,1);assert.equal(s.hp,62);assert.ok(W.restore(10,JSON.parse(JSON.stringify(W.snapshot(s)))).awards.has('capsula-0'));
 const q=caldera(0);q.god=true;q.giftWait=.05;run(q,.1);const g=q.gift;assert.ok(g);const at=R.project(R.camera(q),g);assert.ok(at&&at[0]>30&&at[0]<610,'se ve venir');
 let taken=false;for(let i=0;i<9/DT&&!taken;i++){const f={x:Math.sin(q.player.yaw),z:Math.cos(q.player.yaw)},dx=q.gift?(q.gift.x-q.player.x)*f.z-(q.gift.z-q.player.z)*f.x:0;taken=W.update(q,{x:Math.max(-1,Math.min(1,dx/18))},DT).some(e=>e.type==='capsule'&&e.act==='take');}assert.ok(taken,'se alcanza virando');
});
test('la vista cenital está más cerca y la puntería usa la misma altura',()=>{
 const s=W.create(10);assert.ok(W.OVER<100);assert.ok(Math.abs(R.camera(s).y-(s.player.y+W.OVER))<1.5);
 for(const n of s.sites){s.route=n.z-30;s.player.z=s.route;s.player.x=0;const at=R.project(R.camera(s),{x:n.x,y:2,z:n.z}),aim=R.aim(s,at[0],at[1]);assert.equal(aim.id,n.id,'se apunta donde se ve');}
});
test('guardar en pleno combate conserva al bombardero, sus minas y la cápsula',()=>{const s=caldera();s.god=true;run(s,9);s.gift={x:1,y:40,z:9,kind:'hull',age:1};const c=W.restore(10,JSON.parse(JSON.stringify(W.snapshot(s))));assert.equal(boss(c).hp,boss(s).hp);assert.deepEqual(c.balloons,s.balloons);assert.deepEqual(c.gift,s.gift);W.rescale(c,1,2);assert.equal(boss(c).maxHp,A.HP*2);});
test('la página carga el módulo antes del mundo y las hojas existen',()=>{for(const page of ['level-ten.html','level-nine.html']){const h=fs.readFileSync(page,'utf8');assert.ok(h.indexOf('src="cenit-ala.js"')>0&&h.indexOf('src="cenit-ala.js"')<h.indexOf('src="horizon-world.js"'),page);}const code=fs.readFileSync('horizon-renderer.js','utf8');for(const f of ['ala-negra','mina-aerea-4','capsula-cenit']){assert.ok(code.includes(f));assert.ok(fs.existsSync('assets/sprites/'+f+'.webp'));}});
