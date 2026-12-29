const test=require('node:test'),assert=require('node:assert/strict');
const L=require('../level-two'),P=require('../physics'),C=require('../cemetery-events'),Z=require('../cemetery-zombies'),A=require('../arsenal'),K=require('../mausoleum-king'),T=require('../city-tank'),S=require('../storm-zombie'),O=require('../mission-two-outro'),Loot=require('../mission-two-loot'),N=require('../checkpoints');
const wide=P.WORLD.width;test.before(()=>{Object.assign(P.WORLD,L.WORLD);});test.after(()=>{P.WORLD.width=wide;});
const surface=x=>P.surfaceY(L.geometry().platforms[0],x);
test('nadie atraviesa el suelo al salir del agua, salte, corra o reciba un golpe',()=>{
 const geo=L.geometry(),plats=geo.platforms.filter(p=>p.kind==='ground');let seed=7;const rnd=()=>(seed=(seed*48271)%2147483647)/2147483647;
 for(const water of L.CRATERS)for(const form of ['soldier','wolf','zombie','tank'])for(let round=0;round<60;round++){
  const p=Object.assign(P.createPlayer(),{form,x:water.x+20+rnd()*(water.w-40),grounded:true,fuelMax:676});p.y=surface(p.x);p.ground=plats[0];
  let dir=rnd()<.5?-1:1;
  for(let i=0;i<360;i++){
   if(rnd()<.02)dir=-dir;if(rnd()<.01){p.hurt=.3;p.hitDirection=-dir;}p.hurt=Math.max(0,(p.hurt||0)-1/120);
   P.step(p,{left:dir<0,right:dir>0,run:rnd()<.8,jumpPressed:rnd()<.05,jumpHeld:rnd()<.7,down:rnd()<.05},1/120,plats);
   assert.ok(p.y<=surface(p.x)+.6,form+' bajo el suelo en x='+Math.round(p.x)+' y='+Math.round(p.y));
  }
 }
});
test('el cementerio es más corto y todo cabe en él',()=>{
 assert.ok(L.ENTRANCE-L.CUT.from<1600);assert.equal(L.resume(17440),L.ENTRANCE);assert.equal(L.resume(14500),L.CUT.from);assert.equal(L.resume(9000),9000);assert.equal(L.resume(14500,2),14500);
 const geo=L.geometry(),state=C.create(),obstacles=[...geo.platforms.filter(p=>!p.airship),...state.platforms],loot=Loot.create(obstacles,42);
 for(const item of [...loot.weapons,...loot.stars,...loot.medkits,...loot.fuelTanks,...Z.create([],obstacles),...N.create(2).stations,...C.STONES.map(x=>({x}))])assert.ok(item.x>0&&item.x<L.ENTRANCE,'fuera del recorrido: '+item.x);
 for(const item of [...loot.weapons,...loot.medkits,...loot.fuelTanks])assert.ok(!state.platforms.some(s=>item.x>s.x&&item.x<s.x+s.w&&item.y>s.y+4),'dentro de una tumba: '+item.x);
});
test('lo que para una bala también para al cazador: tumbas, lápidas y pedestal son macizos',()=>{
 const state=C.create(),ground=L.geometry().platforms[0],plats=[ground,...state.platforms];
 for(const s of state.platforms){
  const p=Object.assign(P.createPlayer(),{x:s.x-40,y:620,ground,grounded:true});for(let i=0;i<240;i++)P.step(p,{right:true},1/120,[ground,s]);
  assert.ok(p.x<=s.x-p.w/2+.5,'se atraviesa '+s.id);
  const j=Object.assign(P.createPlayer(),{x:s.x-34,y:620,ground,grounded:true});for(let i=0;i<150;i++)P.step(j,{right:true,jumpPressed:i===0,jumpHeld:true},1/120,[ground,s]);
  assert.ok(j.x>s.x,'no se salta '+s.id);
 }
 assert.ok(L.pedestalPlatform().solid);
 const z=Object.assign(Z.create()[1],{x:C.TOMBS[0][0]+160,phase:'active',alert:true,shot:9,biteWait:9}),prey={x:C.TOMBS[0][0]-200,y:620,h:46};
 for(let i=0;i<120*30;i++)Z.update(z,prey,1/120,plats,[]);assert.ok(z.x<C.TOMBS[0][0],'los muertos sí pasan entre las tumbas');
});
test('una lápida cede a los disparos y al romperse deja de estorbar',()=>{
 const s=C.create(),marker=s.platforms.find(p=>p.stone===0),platforms=[L.geometry().platforms[0],...s.platforms],p=Object.assign(P.createPlayer(),{x:9800,y:620});
 const ctx={player:p,stats:{bullets:[],explosions:[]},enemies:[],platforms,dt:1/60,inside:false};
 marker.impact(1,1,{enemy:true,damage:3,slot:3});C.update(s,ctx);assert.equal(s.stones[0].hp,2);
 marker.impact(1,1,{damage:1,slot:3});C.update(s,ctx);assert.equal(s.stones[0].hp,1);marker.impact(2,1,{damage:1,slot:3});const ev=C.update(s,ctx);
 assert.ok(ev.some(e=>e.type==='stone'));assert.ok(!platforms.includes(marker)&&!s.platforms.includes(marker));
});
test('los tres jefes tienen el doble de vida',()=>{assert.equal(T.create().maxHp,96);assert.equal(S.create().maxHp,84);assert.equal(K.create().maxHp,180);assert.equal(K.create({stage:2}).maxHp,240);});
test('la AK rinde un 20 % más que la pistola',()=>{const dps=n=>A.weapons[n].damage/A.weapons[n].rate;assert.ok(Math.abs(dps(5)/dps(3)-1.2)<.001);});
test('el helicóptero baja, espera quieto y solo se va con el cazador a bordo',()=>{
 const door=L.ENTRANCE,landed=O.waiting(O.LANDED,door);assert.ok(landed.landed);
 for(let t=O.LANDED;t<60;t+=.5){const s=O.waiting(t,door);assert.ok(Math.abs(s.heli.x-landed.heli.x)<3&&Math.abs(s.heli.y-landed.heli.y)<6,'se mueve en '+t);assert.equal(s.player.hidden,false);}
 const from=door-O.PICKUP+40,start=O.script(O.boardFrom(from,door),door,from);assert.ok(Math.abs(start.player.x-from)<.01);assert.ok(Math.abs(start.heli.x-landed.heli.x)<3);assert.ok(O.script(O.BOARD,door,from).player.hidden);
});
