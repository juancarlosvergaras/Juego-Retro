'use strict';
// Lo que reportó la primera evaluación de la misión 02.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const C=require('../mission-combat'),P=require('../physics'),A=require('../arsenal'),V=require('../powers'),U=require('../progression'),N=require('../enemies'),E=require('../encounter'),W=require('../wrecked-cars'),L=require('../level-two'),Go=require('../go-sign');
const floor=[{id:0,x:0,y:620,w:18000,kind:'ground',thickness:36}],view={left:0,right:18000,top:0,bottom:900},dt=1/120;
function scene(slot,player={},pl=floor){
  Object.assign(P.WORLD,L.WORLD);const e=C.create(A.createInventory()),p=P.createPlayer(),powers=V.create(),profile=U.fresh(),heard=[];
  Object.assign(p,{x:1000,y:620,facing:1,form:'soldier',grounded:true,ground:pl[0],aim:{x:1,y:0}},player);
  e.inventory.owned=[1,2,3,4,5];e.inventory.selected=slot;Object.assign(e.inventory.ammo,{3:99,4:99,5:99});e.developerInvulnerable=true;e.enemies=[];
  return{e,p,heard,run(input,n,each){for(let i=0;i<n;i++){const now=typeof input==='function'?input(i):input;P.step(p,now,dt,pl);C.update(e,p,now,dt,pl,powers,profile,view,(at,name)=>heard.push(name));each?.(i);}}};
}
const troop=(e,x,kind,more={})=>{const n=N.createSoldier({x,y:620,kind,facing:-1,...more},e.enemies.length);e.enemies.push(n);return n;};

test('el del cuchillo pelea desde un lado, a su alcance y al de todas las armas',()=>{
  for(const side of [-1,1]){
    const s=scene(4,{facing:side}),n=troop(s.e,1000+side*300,'knife',{facing:-side});n.hp=n.maxHp=999;let near=0,strikes=0,before=null;
    s.run({},600,()=>{if(Math.abs(n.x-s.p.x)<30)near++;if(before===null&&n.attackAge!==null)strikes++;before=n.attackAge;});
    assert.equal(near,0);assert.ok(Math.abs(n.x-s.p.x)<48,'sigue al alcance del cuchillo');assert.ok(strikes>=2,'y sigue atacando');
  }
});
test('si queda encima, el del cuchillo se aparta enseguida, también contra una pared',()=>{
  for(const [x,off] of [[1000,0],[1000,6],[1000,-6],[34,0],[P.WORLD.width-34,0]]){
    const s=scene(4,{x}),n=troop(s.e,x+off,'knife');n.hp=n.maxHp=999;n.alert=true;n.memory=5;n.shot=.6;
    s.run({},60);assert.ok(Math.abs(n.x-s.p.x)>=30,[x,off,n.x-s.p.x].join());
  }
});
test('cuchillo, hacha, garras, puños y embestida abollan los carros hasta romperlos',()=>{
  const blow={cuchillo:[1,{}],hacha:[2,{}],lobo:[1,{form:'wolf',h:64}],luchador:[1,{form:'fighter'}]};
  for(const [name,[slot,player]] of Object.entries(blow))for(const side of [1,-1]){
    const cars=W.restore(L.wreckedCars()),c=cars[0],pl=[...floor,...cars.flatMap(k=>k.platforms)],s=scene(slot,{...player,x:side>0?c.x-14:c.x+c.w+14,facing:side,aim:{x:side,y:0}},pl);
    s.e.cars=cars;s.e.damageCar=(id,shot,amount,at)=>W.hit(cars[id],shot,amount,at);
    s.run(i=>({fire:i%40<4,right:side>0,left:side<0}),120);
    assert.ok(c.hp<10&&c.hp>0,name+' '+c.hp);assert.ok(c.marks.length>0);assert.ok(s.heard.includes('armorImpact'));
    s.run(i=>({fire:i%40<4,right:side>0,left:side<0}),2400);assert.equal(c.hp,0,name+' lo termina');
  }
  const cars=W.restore(L.wreckedCars()),c=cars[0],pl=[...floor,...cars.flatMap(k=>k.platforms)],s=scene(1,{form:'wolf',h:64,x:c.x-70,sprinting:true,vx:300},pl);
  s.e.cars=cars;let blows=0;s.e.damageCar=(id,shot,amount,at)=>{blows++;return W.hit(cars[id],shot,amount,at);};
  s.run(i=>({run:true,right:true,fire:i===0}),40,()=>{});assert.equal(blows,1,'una vez por embestida');
});
test('de lejos o por encima, el golpe no toca el carro; en Nueva York también se abollan',()=>{
  const hit=(x,y)=>{const s=scene(2,{x,y});let n=0;s.e.streetTargets=[{vehicle:true,key:'a',x:1050,y:580,w:80,thickness:40,impact(shot,amount){n+=amount;}}];s.run(i=>({fire:i<3}),50);return n;};
  assert.equal(hit(1000,620),2);assert.equal(hit(900,620),0);
  assert.match(fs.readFileSync('new-york-world.js','utf8'),/vehicle:true,key,/);
});
test('la granada enemiga hiere un poco a los suyos, pero no a sus jefes',()=>{
  const e=C.create(A.createInventory()),p={x:5000,y:620,h:46},grenade=x=>({x,y:616,floorY:620,armed:true,enemy:true,slot:9,blastRadius:85,damage:2});
  const near=troop(e,1040,'turret'),far=troop(e,1300,'rifle'),chief=Object.assign(troop(e,1020,'stormZombie'),{hp:42,maxHp:42});
  E.enemyBlast(e,p,grenade(1000));assert.deepEqual([near.hp,far.hp,chief.hp],[2,3,42]);
  const one=E.createEncounter();one.enemies=[];const n=troop(one,1010,'rifle');E.enemyBlast(one,p,grenade(1000));assert.equal(n.hp,2,'misión 01');
});
test('quien puede caminar huye de la granada; la torreta y quien no tiene salida la reciben',()=>{
  const lit=x=>({x,y:616,vx:0,vy:0,gravity:500,life:3,enemy:true,slot:9,blastRadius:85,damage:2});
  for(const kind of ['rifle','knife','cityAssault','alien'])for(const off of [10,-40,70]){
    const s=scene(3,{x:4000}),n=troop(s.e,1000+off,kind);s.e.bullets=[lit(1000)];let at=0;s.run({},150,()=>{if(!at&&s.e.explosions.length)at=Math.abs(n.x-1000);});
    assert.ok(at>85,kind+off+' '+at);assert.equal(n.hp,n.maxHp,kind+off);
  }
  const s=scene(3,{x:4000}),n=troop(s.e,1010,'turret');s.e.bullets=[lit(1000)];s.run({},150);assert.equal(n.hp,2);
  const deck=[floor[0],{id:1,x:980,y:400,w:90,kind:'deck',thickness:8}],t=scene(3,{x:4000},deck),m=troop(t.e,1040,'rifle',{y:400,ground:deck[1],grounded:true});
  t.e.bullets=[{...lit(1000),y:396}];let y=0;t.run({},150,()=>{if(!y&&t.e.explosions.length)y=m.y;});assert.equal(y,400,'no se tira al vacío');assert.equal(m.hp,2);
});
test('con el rey caído, un letrero RETURN con flecha señala la puerta',()=>{
  const game=fs.readFileSync('level-two-game.js','utf8'),html=fs.readFileSync('level-two.html','utf8');
  assert.match(game,/word:'RETURN',dir:-1/);assert.ok(html.indexOf('go-sign.js')<html.indexOf('level-two-game.js'));
  for(const word of ['GO','RETURN'])for(const l of word)assert.ok(Go.GLYPHS[l].length===7&&Go.GLYPHS[l].every(r=>/^[01]{5}$/.test(r)));
  for(const view of [430,831])for(let t=1;t<6;t+=.1){const p=Go.pose(t,'RETURN',-1,view);assert.ok(p.x>=0&&p.x+Go.width('RETURN')<view*.62);assert.ok(Go.pose(t,'GO',1,view).x>view*.5);}
});
test('el rayo del cementerio deja a contraluz lo que está delante, como en la misión 01',()=>{
  const s=fs.readFileSync('level-two-renderer.js','utf8'),storm=s.indexOf('Fx?.storm('),lift=s.indexOf('Fx?.lift('),ground=s.indexOf('Draw the walking plane first'),settle=s.indexOf('Fx.settle('),rain=s.indexOf('env.rain>0');
  assert.ok(storm>0&&storm<lift&&lift<ground&&ground<settle&&settle<rain);
});
