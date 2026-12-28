const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const Key=require('../arsenal-key'),Arsenal=require('../arsenal'),MC=require('../mission-combat'),P=require('../progression'),E=require('../encounter'),Enemies=require('../enemies'),Physics=require('../physics'),Road=require('../road-war'),Sea=require('../sea-war'),Armory=require('../armory');
const hunter=(extra={})=>({x:100,y:460,w:24,h:46,vx:0,vy:0,facing:1,form:'soldier',grounded:true,aim:{x:1,y:0},goldenKey:true,...extra});
const inv=(slot,ammo=9)=>({selected:slot,owned:[1,slot],ammo:{[slot]:ammo}});
const floor=[{x:-2000,y:460,w:6000,h:40,thickness:40,kind:'ground'}];
const guard=(x,y=460)=>Object.assign(Enemies.createSoldier({x,y},1),{hp:60,maxHp:60,grounded:true,scriptedAI:true,shot:99});

test('la llave mejora la pistola, el AK, el arco y la ballesta, y a nadie más',()=>{
 for(const slot of [3,5,7,8]){
  const plain=Arsenal.fire(inv(slot),hunter({goldenKey:false})),gold=Arsenal.fire(inv(slot),hunter()),a=plain.bullets[0],b=gold.bullets[0];
  assert.ok(b.damage>a.damage&&Math.hypot(b.vx,b.vy)>Math.hypot(a.vx,a.vy)&&gold.weapon.rate<plain.weapon.rate,'ranura '+slot);
  assert.ok(!a.laser&&!a.heavy&&!a.fire);assert.equal(b.laser||b.heavy||b.fire,true);
 }
 for(const slot of [4,6,9]){const b=Arsenal.fire(inv(slot),hunter()).bullets[0],a=Arsenal.fire(inv(slot),hunter({goldenKey:false})).bullets[0];assert.equal(b.damage,a.damage);assert.ok(!b.laser&&!b.heavy&&!b.fire);}
});
test('el láser no gasta carga y la cinta rinde tres balas por cartucho, también en las manos del robot',()=>{
 const laser=inv(3,5);for(let i=0;i<9;i++)assert.ok(Arsenal.fire(laser,hunter()));assert.equal(laser.ammo[3],5);
 const belt=inv(5,4);let shots=0;while(Arsenal.fire(belt,hunter()))shots++;assert.equal(shots,12);assert.equal(belt.ammo[5],0);
 const robot=inv(5,4);shots=0;for(let i=0;i<20;i++){const r=Arsenal.fire(robot,hunter({form:'robot'}));shots+=r?r.bullets.length:0;}assert.equal(shots,12,'las dos manos comparten la cinta');
});
test('abre la tienda entera: mejoras, poderes, formas, armas y precio cero, y sobrevive al guardado',()=>{
 const p=P.fresh();P.unlockAll(p);
 for(const c of P.catalog)if(c.kind==='upgrade')assert.equal(p.levels[c.id],c.max);else if(c.kind==='power')assert.ok(p.owned.includes(c.id),c.id);
 for(const flag of ['tank','hero','fighter','robot','zombie','arsenal'])assert.equal(p[flag+'Unlocked'],true,flag);
 const store={data:{},getItem(k){return this.data[k]??null;},setItem(k,v){this.data[k]=v;}};P.save(p,store);const q=P.load(store);assert.equal(q.goldenKey,true);
 P.beginWorld(q);assert.equal(q.shield,10);assert.ok(q.equipped);q.shield=0;q.wallet=0;assert.equal(P.buy(q,'shield').ok,true,'el escudo no cuesta');assert.equal(q.wallet,0);
 const e=E.createEncounter(),player=Physics.createPlayer();P.apply(q,player,e,true);assert.equal(player.goldenKey,true);assert.deepEqual(e.inventory.owned,[1,3],'en la misión se lleva lo elegido');const C=require('../campaign');globalThis.ArcadeProgression=P;try{const all=C.locker(store);assert.equal(all.owned.length,10,'en la base está todo');for(let i=3;i<=9;i++)assert.ok(all.ammo[i]>0,'munición '+i);}finally{delete globalThis.ArcadeProgression;}
 const poor=P.fresh();assert.equal(poor.goldenKey,false);assert.equal(P.buy(poor,'life').ok,false);const mine=E.createEncounter();P.apply(poor,Physics.createPlayer(),mine,true);assert.deepEqual(mine.inventory.owned,[1,3]);
});
for(const [name,run]of [
 ['misión 1',(e,p,i)=>E.updateEncounter(e,p,{fire:i===0},1/60,floor)],
 ['misiones a pie',(e,p,i)=>MC.update(e,p,{fire:i===0},1/60,floor,e.powersForTest??=require('../powers').create(),P.fresh(),{left:-500,right:900,top:0,bottom:540})]])
 test(name+': la flecha prende al enemigo, la llama viaja con él, lo sigue quemando y se apaga',()=>{
  const hurt=(golden)=>{const e=name==='misión 1'?E.createEncounter():MC.create(inv(7));e.inventory=inv(7);const n=guard(230);e.enemies=[n];const p=hunter({goldenKey:golden});let lit=0,first=0,follow=true;
   for(let i=0;i<240;i++){n.x=230+i*.2;n.vx=0;run(e,p,i);const f=e.bullets.find(b=>b.flame);if(f){lit++;first||=n.hp;follow&&=Math.abs(f.x-n.x)<4;}}
   return{hp:n.hp,lit,first,follow,left:e.bullets.length};};
  const plain=hurt(false),gold=hurt(true);
  assert.ok(plain.hp<60&&!plain.lit,'la flecha común llega: '+plain.hp);assert.ok(gold.lit>40,'arde '+gold.lit);assert.equal(gold.follow,true);assert.ok(gold.hp<gold.first-1,'quema: '+gold.first+' → '+gold.hp);assert.equal(gold.left,0,'se apaga');
 });
test('dos flechas no apilan dos hogueras: alargan la misma, y una llama sin dueño se extingue',()=>{
 const n={x:50,y:100,w:28,h:46,hp:50},list=[],arrow=()=>({x:30,y:80,vx:900,vy:0,fire:true,slot:7,life:1,damage:2,enemy:false});
 for(let k=0;k<2;k++){const b=arrow();list.push(b);Key.flame(b,list,[n],1/60);}assert.equal(list.filter(b=>b.flame).length,1);
 const f=list.find(b=>b.flame);n.hp=0;for(let i=0;i<30;i++)Key.flame(f,list,[n],1/60);assert.equal(f.life,0);
 const foe={...arrow(),enemy:true};assert.equal(Key.flame(foe,list,[n],1/60),false);assert.ok(!foe.lit);
});
test('carretera y mar encienden y mueven las llamas, y el orden de carga es el mismo en todas las páginas',()=>{
 for(const file of ['road-war.js','sea-war.js','encounter.js','mission-combat.js'])assert.match(fs.readFileSync(file,'utf8'),/Gold\.flame\(/,file);
 for(const page of fs.readdirSync('.').filter(f=>f.endsWith('.html'))){const html=fs.readFileSync(page,'utf8'),at=n=>html.indexOf('src="'+n+'"');if(at('arsenal.js')<0)continue;assert.ok(at('arsenal-key.js')>0&&at('arsenal-key.js')<at('arsenal.js'),page);}
 const art=fs.readFileSync('assets/sprites/armas-llave.webp');assert.ok(art.length>800);
 for(const slot of [3,5,7,8]){assert.ok(Key.NAMES[slot]&&Key.NOTES[slot]);}assert.equal(Key.sound('rifle',{goldenKey:true}),'minigun');assert.equal(Key.sound('rifle',{}),'rifle');
 assert.equal(Armory.offer(E.createEncounter().inventory,5).cost,Armory.prices[5],'sin llave se paga');
});
test('carretera y mar: una flecha de fuego sigue haciendo daño después del impacto',()=>{
 function burn(World,setup){
  const p=Object.assign(Physics.createPlayer(),{form:'soldier',goldenKey:true,facing:1,aim:{x:1,y:0}}),e=MC.create(inv(8));e.developerInvulnerable=true;const {s,n}=setup(p);let first=0,lit=0;s.enemies=[n];
  for(let i=0;i<240;i++){n.frozen=9;n.x=n.holdX;n.y=n.holdY;World.update(s,p,e,{fire:i===0},1/60);if(s.bullets.some(b=>b.flame)){lit++;first||=n.hp;}}
  return{lit,first,hp:n.hp};
 }
 const road=burn(Road,()=>{const s=Object.assign(Road.create(),{intro:9});return{s,n:{...Road.spawn(s,0),holdX:465,holdY:440,h:140,hp:80,maxHp:80,shot:99}};});
 const sea=burn(Sea,p=>{const s=Sea.create();s.intro=99;Object.assign(p,{x:3000,y:600});Object.assign(s,{x:3000,y:600});return{s,n:{id:'sea-t',kind:'sea',type:'diver',x:3170,y:620,holdX:3170,holdY:620,homeX:3000,homeY:600,w:64,h:80,hp:80,maxHp:80,shot:99,hit:0,age:0,deadAge:0,frozen:9,sticky:0}};});
 for(const [name,r]of Object.entries({road,sea}))assert.ok(r.lit>40&&r.hp<r.first-1,name+' '+JSON.stringify(r));
});
