// Misión 08: uniones tapadas, mobiliario que se rompe, drones, blindado y jefes menos previsibles.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const M=require('../new-york-world'),W=require('../new-york-war'),P=require('../physics'),C=require('../mission-combat'),V=require('../powers'),N=require('../enemies');
const DT=1/120,view={left:-9999,right:99999,top:-999,bottom:999};
function setup(floor=0,saved={}){const s=M.create({floor,started:true,...saved}),p=P.createPlayer(),e=C.create({owned:[1,3],selected:3,ammo:{3:200}});p.form='soldier';M.configure(s,p,e);s.trafficWait=9999;return{s,p,e,power:V.create(),profile:{owned:[],levels:{}}};}
const alone=g=>{for(const n of g.s.enemies){n.hp=0;n.death=0;g.s.awarded.add(n.id);}for(const f of [0,1])W.DRONES[f].forEach((_,i)=>g.s.awarded.add('dron-'+f+'-'+i));};
const place=(g,x)=>Object.assign(g.p,{x,y:M.FLOOR,vx:0,vy:0,grounded:true,ground:g.s.geometry.platforms[0]});
function run(g,seconds,each,walk){const out=[];for(let i=0;i<seconds/DT;i++){if(walk)P.step(g.p,walk,DT,g.s.geometry.platforms,{anchors:[],ladders:[]});out.push(...M.update(g.s,g.p,g.e,{},DT));each?.();}return out;}
const shoot=(g,x,y,vx)=>{g.e.bullets.push({x,y,vx,vy:0,life:1,slot:3,damage:1});for(let i=0;i<30&&g.e.bullets.length;i++)C.update(g.e,g.p,{},DT,g.s.geometry.platforms,g.power,g.profile,view);};

test('cada repetición de la calle tiene su andamio y ningún toldo asoma partido debajo',()=>{
 for(const floor of [0,1]){
  const map=M.panorama(floor),seams=M.seams(floor),platforms=M.geometry(floor).platforms;assert.ok(seams.length>=4);
  for(const x of seams)assert.equal((x-map.origin)%M.blockWidth,0,'justo en la unión');
  for(let x=map.origin;x<M.widths[floor]-300;x+=M.blockWidth)assert.ok(seams.includes(x));
  for(const pl of platforms.filter(q=>String(q.id).startsWith('ny-awning')))for(const x of seams)assert.ok(pl.x>x+76||pl.x+pl.w<x-76,'toldo '+pl.id);
  assert.equal(platforms.filter(q=>String(q.id).startsWith('ny-andamio')).length,seams.length*2);
 }
 assert.deepEqual(M.seams(2),[]);
});
test('los objetos no pisan pasos de cebra, puestos, patrullas, balizas ni premios',()=>{
 for(const floor of [0,1]){
  const list=[...W.GAS[floor],...W.HYDRANTS[floor],...W.CARTS[floor]].sort((a,b)=>a-b),busy=[...M.posts.map(x=>[x,95]),...M.patrolPositions[floor].map(x=>[x,95]),...M.checkpoints.map(x=>[x,60]),...M.crossings.map(x=>[x,320]),...M.create({}).districtLoot[floor].map(i=>[i.x,60])];
  for(const x of list)for(const [at,room]of busy)assert.ok(Math.abs(x-at)>=room,floor+': '+x+' junto a '+at);
  list.forEach((x,i)=>assert.ok(!i||x-list[i-1]>=90,floor+': '+x));
 }
});
test('las bombonas y las patrullas que estallan hieren a quien esté cerca',()=>{
 const g=setup(0);alone(g);const x=W.GAS[0][0],n=g.s.enemies[0];Object.assign(n,{x:x+60,y:M.FLOOR,hp:3});g.s.awarded.delete(n.id);place(g,x-300);run(g,DT);shoot(g,x-60,450,900);
 assert.ok(g.s.broken.has('gas-0-0'));assert.equal(n.hp,0);const back=M.create(JSON.parse(JSON.stringify(M.snapshot(g.s,g.p))));assert.ok(back.broken.has('gas-0-0'));assert.equal(M.create({broken:7}).broken.size,0);
 const q=setup(0);alone(q);const m=q.s.enemies[0];Object.assign(m,{x:535,y:M.FLOOR,hp:3});q.s.awarded.delete(m.id);place(q,1200);q.e.invincible=999;
 for(let i=0;i<10;i++){q.e.streetTargets.find(b=>b.key==='0:patrol:0').impact('p'+i,1);run(q,DT);}run(q,DT*2);assert.equal(m.hp,0,'la patrulla estalla');assert.ok(q.e.explosions.length>0);
});
test('la boca de riego rota lanza hasta el andamio y la caída no duele',()=>{
 const g=setup(0);alone(g);g.e.invincible=0;const x=W.HYDRANTS[0][0];place(g,x-200);run(g,DT);for(let i=0;i<2;i++){shoot(g,x-40,452,900);run(g,DT);}
 assert.equal(g.s.jets.length,1);place(g,x);let top=M.FLOOR,hp=g.e.hp;run(g,2.2,()=>{top=Math.min(top,g.p.y);C.update(g.e,g.p,{},DT,g.s.geometry.platforms,g.power,g.profile,view);},{});
 assert.ok(top<M.FLOOR-110,'sube '+(M.FLOOR-top).toFixed(0));assert.equal(g.e.hp,hp);run(g,W.JET.life);assert.equal(g.s.jets.length,0,'el agua se acaba');
});
test('el carrito suelta comida o munición y se recoge',()=>{
 const g=setup(0);alone(g);const x=W.CARTS[0][0];place(g,x-200);run(g,DT);for(let i=0;i<3;i++){shoot(g,x-60,450,900);run(g,DT);}
 assert.equal(g.s.drops.length,1);run(g,1.5);place(g,g.s.drops[0].x);assert.ok(run(g,.1).some(v=>v.type==='pickup'));assert.equal(g.s.drops.length,0);
});
test('el dron avisa con el láser quieto antes de disparar, y derribado cae al suelo',()=>{
 const g=setup(0);alone(g);g.s.awarded.delete('dron-0-0');place(g,W.DRONES[0][0]-200);g.e.invincible=9999;let fixed=null,fired=null,t=0,aim=null;
 run(g,7,()=>{t+=DT;const n=g.s.enemies.find(q=>q.kind==='drone');if(!n)return;g.p.x+=20*DT;if(n.state==='lock'&&n.stateAge>W.FLY.lock-W.FLY.hold+DT&&fixed===null){fixed=t;aim={...n.aim};}if(fixed!==null&&fired===null&&n.shots>0){fired=t;assert.deepEqual(n.aim,aim,'el punto ya no se mueve');}});
 assert.ok(fired-fixed>.2,'margen '+(fired-fixed));const n=g.s.enemies.find(q=>q.kind==='drone');N.damage(n,99);const events=run(g,2);assert.ok(events.some(v=>v.type==='crash'));assert.equal(n.y,M.FLOOR);assert.equal(n.death,0);assert.equal(events.filter(v=>v.type==='points'&&v.amount===150).length,1);
});
test('el blindado cierra Midtown: avisa cada ataque, no se rodea y al caer abre la salida',()=>{
 const g=setup(1);alone(g);place(g,W.TRUCK.gate+10);g.e.hp=g.e.maxHp=999;const states=[],acts=[];let hurt=0;
 for(let i=0;i<30/DT;i++){g.e.invincible=Math.max(0,g.e.invincible-DT);const hp=g.e.hp;g.p.x=Math.min(6960,g.p.x+90*DT);for(const v of M.update(g.s,g.p,g.e,{},DT))if(v.type==='truck')acts.push(v.act);if(g.e.hp<hp)hurt++;const n=g.s.enemies.find(q=>q.kind==='armored');if(states.at(-1)!==n.state)states.push(n.state);if(n.state!=='enter')assert.ok(g.p.x<=n.x-111,'no lo atraviesa');}
 for(const k of ['gun','mortar','ram'])assert.equal(states[states.indexOf(k)-1],k+'Warn',k+' avisa');assert.ok(states.join().includes('rest,ramWarn'),'cambia el orden');assert.ok(hurt>2&&acts.includes('enter'));
 const n=g.s.enemies.find(q=>q.kind==='armored');Object.assign(g.p,{x:M.widths[1]-200,grounded:true});assert.equal(M.atExit(g.s,g.p),false,'la salida está cerrada');
 g.p.x=n.x-200;N.damage(n,9999);const events=run(g,3);assert.equal(events.filter(v=>v.type==='points'&&v.amount===1500).length,1);assert.equal(W.fighting(g.s),false);assert.equal(g.s.drops.length,2);
 Object.assign(g.p,{x:M.widths[1]-200,grounded:true});assert.equal(M.atExit(g.s,g.p),true);
 const back=setup(1,JSON.parse(JSON.stringify(M.snapshot(g.s,g.p))));place(back,W.TRUCK.gate+50);run(back,.2);assert.ok(!back.s.enemies.some(q=>q.kind==='armored'),'no vuelve al reanudar');
});
test('el Comandante y el Titán alternan tres órdenes; sin blindaje llegan dos drones como mucho',()=>{
 const g=setup(2);place(g,300);g.e.hp=g.e.maxHp=9999;const seen=[[],[]];let most=0;
 for(let i=0;i<95/DT;i++){g.e.invincible=9;g.e.dead=false;g.p.x=300;const b=g.s.boss;if(i===Math.round(22/DT))b.hp=0;if(b.stage===2&&i===Math.round(58/DT))b.hp=b.maxHp*.4;M.update(g.s,g.p,g.e,{},DT);const list=seen[b.stage-1];if(b.phase in require('../new-york-boss').ATTACKS&&list.at(-1)!==b.phase)list.push(b.phase);
  const live=g.s.enemies.filter(n=>n.kind==='drone'&&n.hp>0);most=Math.max(most,live.length);if(i%900===0)for(const n of live)N.damage(n,99);}
 assert.ok(seen[0].join().startsWith('rifle,grenade,slide,rifle')||seen[0].join().startsWith('rifle,grenade,slide'),seen[0].join());assert.ok(seen[0].join().includes('leap,rifle,slide,grenade'));
 assert.ok(seen[1].join().includes('gatling,missile,stomp,sweep,vault,gatling'),seen[1].join());assert.equal(most,2);
});
test('la página carga las piezas nuevas en orden y todas existen',()=>{
 const html=fs.readFileSync('level-eight.html','utf8'),at=f=>html.indexOf('src="'+f+'"'),code=fs.readFileSync('new-york-renderer.js','utf8');
 assert.ok(at('wrecked-cars.js')<at('new-york-war.js')&&at('new-york-war.js')<at('new-york-world.js')&&at('new-york-fx.js')<at('new-york-renderer.js')&&at('go-sign.js')>0&&at('key-prompt.js')>0);
 for(const file of ['worlds/mission-08/andamio','sprites/calle-objetos','sprites/dron-asalto','sprites/blindado-casco-2','sprites/blindado-rueda-12','sprites/blindado-piezas-6','sprites/marquesina-2','sprites/comandante-marcha-8','sprites/blindado-torre','sprites/escombros-calle']){assert.ok(code.includes('assets/'+file+'.webp'),file);assert.ok(fs.existsSync('assets/'+file+'.webp'),file);}
});
