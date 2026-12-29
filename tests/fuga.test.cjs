const test=require('node:test'),assert=require('node:assert/strict');
const R=require('../fuga'),Power=require('../powers'),Progress=require('../progression'),Combat=require('../mission-combat'),Arsenal=require('../arsenal'),P=require('../physics'),N=require('../enemies');
test('la escolta se golpea y un empujón lateral puede sacar un coche de la carretera',()=>{
 const s=R.create();s.mode='race';s.boss.z=300;s.speed=64;R.update(s,{},1/120);
 const [a,b]=s.cars;a.z=b.z=50;a.x=b.x=0;R.update(s,{},1/120);
 assert.ok(a.bump&&b.bump&&a.vx*b.vx<0);
 a.bump=b.bump=0;a.z=s.z+1;a.x=4.7;b.z=70;s.x=4.1;s.vx=7;
 R.update(s,{right:true},1/120);assert.ok(s.hp<100&&a.vx>5);
 for(let i=0;i<100;i++)R.update(s,{},1/120);
 assert.ok(a.crash>0);
});
test('el objetivo es alcanzar al fugitivo antes del peaje',()=>{
 const s=R.create();for(let t=0;t<320;t++)R.update(s,{},1/120);
 assert.ok(s.boss.z-s.z>100);assert.equal(s.mode,'race');
 s.z=s.boss.z-3;s.speed=80;R.update(s,{gas:true},1/120);assert.equal(s.mode,'race');
 const chase=R.resume({version:1,stage:5});chase.z=R.finish-200;chase.boss.z=chase.z+3;
 R.update(chase,{gas:true},1/120);assert.equal(chase.mode,'caught');
 const lost=R.create();lost.mode='race';lost.boss.z=R.finish;R.update(lost,{},1/120);assert.equal(lost.mode,'escaped');
});
test('el derrape requiere velocidad, conserva inercia y se corrige al contravirar',()=>{
 const s=R.create();s.mode='race';s.boss.z=400;s.speed=2;
 R.update(s,{right:true,drift:true},1/120);assert.equal(s.driftSide,0);
 s.speed=76;let entries=0;
 for(let i=0;i<38;i++){R.update(s,{right:true,drift:true,gas:true,boost:true},1/120);entries+=s.events.includes('drift');}
 assert.equal(entries,1);assert.equal(s.driftSide,1);assert.ok(s.slip>.48&&s.vx>0&&s.skids.length>2);assert.equal(s.boost,false);
 const old=s.slip;R.update(s,{left:true,drift:true},1/120);
 assert.equal(s.driftSide,0);assert.ok(s.vx>0&&s.slip<old&&s.slip>0);
 for(let i=0;i<25;i++)R.update(s,{left:true,drift:true},1/120);
 assert.ok(s.vx<0&&s.slip<.15);assert.equal(s.driftSide,0);
 R.update(s,{},1/120);R.update(s,{left:true,brake:true},1/120);assert.equal(s.driftSide,-1);
 s.x=6.3;R.update(s,{left:true,drift:true},1/120);assert.equal(s.driftSide,0);
});
test('un toque breve sin dirección inicia el derrape al salir y no consume nitro',()=>{
 const s=R.create();R.update(s,{driftTap:true},1/120);
 let starts=0;
 for(let i=0;i<450;i++){R.update(s,{},1/120);if(s.events.includes('drift'))starts++;}
 assert.equal(starts,1);assert.equal(s.nitro,1);
 s.mode='race';s.speed=16;s.x=0;
 R.update(s,{driftTap:true},1/120);
 const side=s.driftSide;assert.ok(side);
 for(let i=0;i<30;i++)R.update(s,{},1/120);
 assert.equal(s.driftSide,side);assert.ok(Math.abs(s.slip)>.27);
 for(let i=0;i<110;i++)R.update(s,{},1/120);
 assert.equal(s.driftSide,0);assert.ok(Math.abs(s.slip)<.07);
});
test('la dirección también se puede elegir justo después de pulsar X',()=>{
 const s=R.create();s.mode='race';s.speed=28;s.boss.z=300;
 R.update(s,{driftTap:true},1/120);
 const opposite=-s.driftSide;
 R.update(s,{left:opposite<0,right:opposite>0},1/120);
 assert.equal(s.driftSide,opposite);
});
test('el policía ve el vehículo, corre hacia su arcén y deja paso antes de que llegue',()=>{
 for(const index of [0,1]){
  const s=R.create(),p=s.posts[index];s.mode='race';s.boss.z=p.z+350;s.z=p.z-140;s.speed=83;
  const start=p.officerX,seen=new Set();let previous=start;
  while(s.z<p.z&&s.mode==='race'){
   R.update(s,{gas:true},1/120);seen.add(p.phase);
   const distance=(p.officerX-previous)*p.side;
   assert.ok(distance>=-1e-7&&distance<=5.6/120+1e-7);previous=p.officerX;
   if(p.phase==='watch'||p.phase==='alert')assert.equal(p.officerX,start);
  }
  assert.ok(seen.has('watch')&&seen.has('alert')&&seen.has('run'));assert.ok(p.officerX*p.side>9);
 }
});
test('una valla deja espacio para pasar y un impacto sólo se aplica una vez',()=>{
 for(const hit of [false,true]){
  const s=R.create(),p=s.posts[0];s.mode='race';s.speed=80;s.z=p.z-.4;s.boss.z=p.z+300;s.x=hit?p.x:0;
  R.update(s,{gas:true},1/120);
  assert.equal(s.events.includes('barrier'),hit);assert.equal(p.hitAt!==null,hit);
  if(hit){assert.equal(s.hp,93);assert.ok(s.speed<65);R.update(s,{},1/120);assert.equal(s.events.includes('barrier'),false);}
 }
 const fresh=R.create();assert.ok(fresh.posts.every(post=>post.phase==='watch'&&post.hitAt===null));
 assert.equal(R.finish,28800);assert.ok(fresh.posts.every((p,i)=>p.z<R.finish&&(!i||p.z-fresh.posts[i-1].z>1000)));
});
test('el camuflaje de premio evita el impacto de una bala en vuelo y la detección durante seis segundos',()=>{
 const profile=Progress.fresh(),p=P.createPlayer(),e=Combat.create(Arsenal.createInventory()),powers=Power.create();
 assert.equal(Progress.buy(profile,'cloak').ok,false);profile.owned=['cloak'];profile.equipped='cloak';p.x=250;p.y=400;
 const n=N.createSoldier({x:320,y:400,facing:-1},0);e.enemies=[n];const hp=e.hp;
 e.bullets=[{x:227,y:378,vx:450,vy:0,life:2,enemy:true,fromSoldier:true,damage:2}];
 for(let i=0;i<110;i++)Combat.update(e,p,{power:i===0},1/120,[],powers,profile,{left:0,right:960,top:0,bottom:540});
 assert.equal(e.hp,hp);assert.equal(n.alert,false);assert.equal(e.bullets.length,1);assert.ok(e.bullets[0].x>p.x);
 for(let i=0;i<660;i++)Power.update(powers,e,p,profile,false,1/120);
 assert.equal(p.cloak,0);assert.ok(powers.cooldowns.cloak>0);
});

test('se completa la persecución con el coche básico recogiendo reparaciones y pasando por cinco metas',()=>{
 let s=R.create(),falls=0;const visited=[];let repairs=0;
 for(let i=0;i<600*120&&['launch','race'].includes(s.mode);i++){
   const pack=R.repairs.find(p=>p.z>s.z&&p.z-s.z<90);
   // Un piloto normal: busca la reparación, cambia de carril ante lo que hay en la calzada y dispara.
   let want=pack?.x||0;const threat=x=>s.hazards.some(h=>h.z>s.z&&h.z-s.z<60&&Math.abs(h.x-x)<2.2);
   if(threat(want))want=[-3.4,0,3.4].sort((a,b)=>Math.abs(a-s.x)-Math.abs(b-s.x)).find(x=>!threat(x))??want;
   const dx=want-s.x-s.vx*.11;
   R.update(s,{gas:true,left:dx<-.18,right:dx>.18,fire:true,special:true},1/120);
   if(s.events.includes('repair'))repairs++;
   if(s.events.includes('checkpoint')){
     if(!visited.includes(s.stage))visited.push(s.stage);assert.equal(s.hp,100);assert.equal(s.nitro,1);
     assert.deepEqual(s.impacts,[]);
     const saved=JSON.parse(JSON.stringify(R.checkpoint(s))),retry=R.resume(saved);
     assert.equal(retry.z,R.gates[s.stage-1]);assert.equal(retry.time,s.time);
     assert.equal(retry.stage,s.stage);assert.equal(retry.mode,'race');
     assert.ok(retry.boss.z>retry.z);assert.equal(retry.hp,100);assert.equal(retry.shots.length,0);
     R.update(retry,{gas:true},1/120);assert.ok(!retry.events.includes('checkpoint'));
     assert.ok(retry.cars.every(n=>n.z>retry.z));
   }
   // Quien no mira la calzada puede volver a la última meta, pero no muchas veces.
   if(s.mode==='wrecked'&&falls++<3)s=R.resume(R.checkpoint(s));
 }
 assert.equal(s.mode,'caught');assert.ok(s.z>25000&&s.z<R.finish);assert.ok(repairs>=8);
 assert.deepEqual(visited,[1,2,3,4,5]);
});
test('el blindaje reduce los daños y un disparo deja marca en el lado del impacto',()=>{
 const s=R.create();s.mode='race';s.boss.z=300;
 s.kit=Progress.vehicle({...Progress.fresh(),levels:{life:3}});
 s.shots.push({x:-.4,z:1,vx:0,speed:0});
 R.update(s,{},1/120);assert.ok(s.hp>95&&s.hp<100);
 assert.equal(s.impacts[0].side,-1);assert.equal(s.impacts[0].kind,'Disparo');
 assert.equal(R.resume(1).mode,'launch');
 assert.equal(R.resume({version:1,stage:6}).z,0);
});
test('los dos caminos de la campaña exigen la misma inversión y respetan compras anteriores',()=>{
 const p=Progress.fresh();p.wallet=25000;const steps=Progress.catalog.find(c=>c.id==='speed').costs;
 assert.deepEqual(Array.from({length:10},(_,i)=>Progress.equipment(p,i+1).required),[0,1,1,1,2,3,3,4,5,6]);
 p.owned=['cloak','alien'];assert.equal(Progress.buy(p,'shield').ok,false);assert.equal(Progress.equipment(p,2).count,0);
 for(const id of ['damage','speed','speed','vida'])assert.ok(Progress.buy(p,id).ok);
 assert.equal(Progress.equipment(p,8).missing,0);assert.equal(Progress.equipment(p,9).missing,1);
 p.wallet=200;assert.equal(Progress.equipment(p,10).shortfall,steps[0]+Progress.catalog.find(c=>c.id==='vida').costs[1]-200);
 p.levels.speed=5;assert.equal(Progress.equipment(p,10).missing,0);
});
test('el freno y el daño cambian la luz reflejada a cada lado y la reparación la restaura',()=>{
 const window={FugaRoad:R,FugaRoute:require('../fuga-route')};
 for(const file of ['fuga-art','fuga-light']){
   const code=require('node:fs').readFileSync(require.resolve('../'+file),'utf8');
   require('node:vm').runInNewContext(code,{window});
 }
 // Superficies uniformes para aislar la iluminación del dibujo de las texturas.
 let pixels;
 const tile={
   clearRect(){},drawImage(){},
   getImageData(x,y,w,h){return {data:new Uint8ClampedArray(w*h*4).fill(72)};},
   createImageData(w,h){return {data:new Uint8ClampedArray(w*h*4)};},
   putImageData(image){pixels=image.data;}
 };
 const ownerDocument={createElement:()=>({getContext:()=>tile})};
 const light=window.FugaLight.create({canvas:{ownerDocument},drawImage(){}},{});
 const s=R.create();s.stage=5;s.z=25800;s.cars=[];
 function road(){
   light.ground(s,{z:s.z,horizon:200,lift:2470,project:()=>({x:480,k:100})},0);
   return [pixels[4*(160*480+203)],pixels[4*(160*480+276)]];
 }
 const normal=road();s.braking=true;const brake=road();
 assert.ok(brake.every((v,i)=>v>normal[i]));
 s.hp=79;s.impacts.push({side:-1});const damaged=road();
 assert.ok(damaged[0]<brake[0]);assert.equal(damaged[1],brake[1]);
 s.hp=100;s.impacts=[];assert.deepEqual(road(),brake);
 function glass(z){
   s.z=z;light.car(s,0,1,392,176);
   return pixels[4*(28*196+126)+2];
 }
 assert.ok(glass(0)>glass(window.FugaLight.stride/2));
});
