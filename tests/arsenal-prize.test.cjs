const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const Prize=require('../arsenal-prize'),Arsenal=require('../arsenal'),MC=require('../mission-combat'),Progression=require('../progression'),Road=require('../road-war'),Sea=require('../sea-war'),Enemies=require('../enemies'),E=require('../encounter');
const hunter=(extra={})=>({x:0,y:460,h:46,facing:1,form:'soldier',grounded:true,aim:{x:1,y:0},arsenalUnlocked:true,...extra});
const inv=slot=>({selected:slot,owned:[1,slot],ammo:{[slot]:9}});
const shot=(slot,p=hunter())=>Arsenal.fire(inv(slot),p).bullets[0];

test('el premio solo cambia el lanzamisiles y las granadas del jugador que lo ganó',()=>{
 const before=shot(6,hunter({arsenalUnlocked:false})),after=shot(6);
 assert.equal(before.guided,undefined);assert.equal(after.guided,true);assert.ok(after.damage>before.damage);assert.equal(after.slot,6);assert.ok(after.x>before.x,'el cañón es más largo');
 assert.equal(shot(9,hunter({arsenalUnlocked:false})).limpet,undefined);assert.equal(shot(9).limpet,true);
 for(const slot of [3,4,5,7,8]){const b=shot(slot);assert.ok(!b.guided&&!b.limpet,'ranura '+slot);}
 const p=Progression.fresh();assert.equal(p.arsenalUnlocked,false);p.arsenalUnlocked=true;
 const store={data:{},getItem(k){return this.data[k]??null;},setItem(k,v){this.data[k]=v;}};Progression.save(p,store);assert.equal(Progression.load(store).arsenalUnlocked,true);
 const player={},stats={maxHp:8,hp:8};Progression.apply(p,player,stats,true);assert.equal(player.arsenalUnlocked,true);
});
test('el misil gira poco a poco, sin cambiar de rapidez, y alcanza a quien no estaba en su línea',()=>{
 const b={x:0,y:0,vx:300,vy:0,guided:true,slot:6,life:3},n={x:360,y:190,w:28,h:46,hp:5};let turn=0,near=Infinity,last=0;
 for(let i=0;i<360&&near>=14;i++){Prize.steer(b,[n],1/120);const a=Math.atan2(b.vy,b.vx);turn=Math.max(turn,Math.abs(a-last));last=a;b.x+=b.vx/120;b.y+=b.vy/120;near=Math.min(near,Math.hypot(b.x-n.x,b.y-170));}
 assert.ok(near<14,'pasa por el blanco: '+near);assert.ok(turn<=Prize.TURN/120+1e-9);assert.ok(Math.abs(Math.hypot(b.vx,b.vy)-300)<1e-6);
});
test('el misil prefiere lo que ve y olvida al blanco que ya cayó',()=>{
 const b={x:0,y:0,vx:300,vy:0,guided:true,slot:6,life:3,age:1},near={x:150,y:20,hp:3},far={x:400,y:20,hp:3};
 assert.equal(Prize.choose(b,[near,far],Prize.boxOf),near);assert.equal(Prize.choose(b,[near,far],Prize.boxOf,(a,c,x)=>x>200),far,'el tapado cede el turno');
 Prize.steer(b,[near,far],.01);assert.equal(b.quarry,near);near.hp=0;Prize.steer(b,[near,far],.01);assert.equal(b.quarry,far);
 assert.equal(Prize.choose(b,[{x:-300,y:0,hp:2}],Prize.boxOf),null,'no da media vuelta sobre sí mismo');
});
test('la granada se pega al cuerpo que toca, viaja con él y estalla con la espoleta',()=>{
 const n={x:100,y:200,w:28,h:46,hp:9},b={x:140,y:170,vx:400,vy:0,limpet:true,slot:9,life:3,damage:4};
 assert.equal(Prize.cling(b,[n],40,170),true,'también si lo cruza en un solo paso');assert.equal(b.stuck.n,n);assert.ok(Math.abs(b.x-n.x)<=15);
 const dx=b.x-n.x;n.x+=60;assert.equal(Prize.ride(b,1/60),true);assert.ok(Math.abs(b.x-n.x-dx)<1e-9);
 for(let t=0;t<Prize.FUSE;t+=1/60)Prize.ride(b,1/60);assert.equal(b.life,0);assert.equal(Arsenal.impactDamage(b),8);
 const miss={x:140,y:20,limpet:true,slot:9,life:3};assert.equal(Prize.cling(miss,[n],100,20),false);
 assert.equal(Prize.cling({x:140,y:170,limpet:true,enemy:true,life:3},[n],40,170),false,'las granadas enemigas siguen igual');
});
const floor=[{x:-2000,y:460,w:6000,h:40,thickness:40,kind:'ground'}];
function field(slot,targets,seconds=3,player=hunter()){
 const e=MC.create(inv(slot));e.enemies=targets;const powers=require('../powers').create(),p={...player,vx:0,vy:0,w:24};let stuck=false,ok=false;
 for(let i=0;i<seconds*60;i++){MC.update(e,p,{fire:i===0},1/60,floor,powers,Progression.fresh(),{left:-500,right:900,top:0,bottom:540});stuck=stuck||e.bullets.some(b=>b.stuck);ok=ok||e.explosions.length>0;}
 return{e,p,stuck,ok};
}
const guard=(x,y,extra={})=>Object.assign(Enemies.createSoldier({x,y,facing:1},900),{hp:60,maxHp:60,frozen:9},extra);
test('misiones a pie: el Sabueso sube a por un enemigo elevado y la Lapa queda pegada al soldado',()=>{
 const high=guard(420,330);const a=field(6,[high]);assert.ok(high.hp<60,'misil guiado: '+high.hp);assert.ok(a.ok);
 const plain=guard(420,330);field(6,[plain],3,hunter({arsenalUnlocked:false}));assert.equal(plain.hp,60,'sin premio, el misil sigue recto');
 const n=guard(175,460),r=field(9,[n]);assert.equal(r.stuck,true);assert.ok(n.hp<=50,'golpe directo: '+n.hp);
});
test('misión 1: el encuentro también guía el misil y pega la granada',()=>{
 for(const [slot,x,y]of [[6,480,330],[9,275,460]]){
  const e=E.createEncounter();e.inventory=inv(slot);const n=guard(x,y);e.enemies=[n];const p={...hunter({x:100}),vx:0,vy:0,w:24};let stuck=false;
  for(let i=0;i<180;i++){E.updateEncounter(e,p,{fire:i===0},1/60,floor);stuck=stuck||e.bullets.some(b=>b.stuck);}
  assert.ok(n.hp<60,'ranura '+slot+' '+n.hp);if(slot===9)assert.equal(stuck,true);
 }
});
test('carretera y mar usan el mismo buscador y la misma adhesión, y todas las páginas cargan el módulo antes del arsenal',()=>{
 for(const file of ['road-war.js','sea-war.js']){const code=fs.readFileSync(file,'utf8');assert.match(code,/Prize\.steer\(/,file);assert.match(code,/Prize\??\.ride\(/,file);assert.match(code,/Prize\.cling\(/,file);}
 for(const page of fs.readdirSync('.').filter(f=>f.endsWith('.html'))){const html=fs.readFileSync(page,'utf8');if(!html.includes('src="arsenal.js"'))continue;assert.ok(html.indexOf('src="arsenal-prize.js"')>0&&html.indexOf('src="arsenal-prize.js"')<html.indexOf('src="arsenal.js"'),page);}
});
const Physics=require('../physics');
function vehicle(slot,target,World,state){
 const e=MC.create(inv(slot)),p=Object.assign(Physics.createPlayer(),{form:'soldier',arsenalUnlocked:true,facing:1,aim:{x:1,y:0}});e.developerInvulnerable=true;
 const s=state(p);s.enemies=[target(s,p)];const n=s.enemies[0],hp=n.hp;let stuck=false,guided=false;
 for(let i=0;i<240;i++){n.frozen=9;n.x=n.holdX;n.y=n.holdY;World.update(s,p,e,{fire:i===0},1/60);stuck=stuck||s.bullets.some(b=>b.stuck);guided=guided||s.bullets.some(b=>b.quarry===n);}
 return{lost:hp-n.hp,stuck,guided};
}
test('misión 4: el misil busca al motorista y la granada se le pega',()=>{
 const state=()=>Object.assign(Road.create(),{intro:9}),rider=(dx,y)=>st=>({...Road.spawn(st,0),holdX:145+dx,holdY:y,hp:80,maxHp:80,shot:99});
 const m=vehicle(6,rider(420,462),Road,state);assert.ok(m.guided);assert.ok(m.lost>0,'misil');
 const l=vehicle(9,rider(230,414),Road,state);assert.equal(l.stuck,true);assert.ok(l.lost>=10,'granada pegada: '+l.lost);
});
test('misión 5: bajo el agua también buscan y se pegan',()=>{
 const state=p=>{const s=Sea.create();s.intro=99;Object.assign(p,{x:3000,y:600});Object.assign(s,{x:3000,y:600});return s;},diver=(dx,dy)=>()=>({id:'sea-t',kind:'sea',type:'diver',x:3000+dx,y:600+dy,holdX:3000+dx,holdY:600+dy,homeX:3000,homeY:600,w:64,h:48,hp:80,maxHp:80,shot:99,hit:0,age:0,deadAge:0,frozen:9,sticky:0});
 const m=vehicle(6,diver(320,150),Sea,state);assert.ok(m.guided);assert.ok(m.lost>0,'misil');
 const l=vehicle(9,diver(170,-50),Sea,state);assert.equal(l.stuck,true);assert.ok(l.lost>=10,'granada pegada: '+l.lost);
});
