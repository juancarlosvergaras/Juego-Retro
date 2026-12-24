const {test}=require('node:test'),assert=require('node:assert/strict');
const A=require('../advanced-forms'),P=require('../physics'),S=require('../pixel-stride');
const ladder={x:200,top:3000,bottom:3400},floor=[{x:0,y:3400,w:700,kind:'ground'}];
const hero=o=>Object.assign(P.createPlayer(),{form:'hero',x:200,y:3400,ground:floor[0]},o);
const settle=(p,n=60)=>{for(let i=0;i<n;i++){p.anim+=1/60;A.tick(p,1/60);}return p;};
test('Centella flota: nunca apoya los pies y se inclina según lo que hace',()=>{
 const still=settle(hero());
 for(let i=0;i<120;i++){still.anim=i/20;const q=A.heroPose(still);assert.ok(still.y-(q.y+26)>=3.9&&still.y-(q.y+26)<=8.1,'suspendido sobre el suelo');}
 const deg=p=>{const q=A.heroPose(p);return Math.round(q.angle*180/Math.PI)+(q.art.row===16?90:0);};
 assert.equal(deg(still),0);
 const walk=deg(settle(hero({vx:145}))),run=deg(settle(hero({vx:220,sprinting:true}))),duck=deg(settle(hero({crouching:true})));
 assert.ok(walk>=15&&walk<40);assert.ok(run>=75);assert.ok(duck>=85);
 const up=settle(hero({grounded:false,ladder,vy:-95,y:3200}));assert.equal(A.heroPose(up).art.row,16,'sube con el puño por delante');assert.ok(Math.abs(deg(up))<=10);
 const hang=settle(hero({grounded:false,ladder,vy:0,y:3200}));assert.equal(A.heroPose(hang).art.row,18);
 for(const [vx,vy,low,high] of [[320,0,85,95],[226,-226,40,50],[0,-320,5,10],[226,226,130,140]]){const d=deg(settle(hero({grounded:false,heroFlight:true,vx,vy})));assert.ok(d>=low&&d<=high,[vx,vy,d].join());}
});
test('el rayo sale siempre de los ojos dibujados, en cualquier postura y mirando a ambos lados',()=>{
 for(const facing of [1,-1])for(const o of [{},{vx:220*facing,sprinting:true},{grounded:false,heroFlight:true,vx:200*facing,vy:-200},{grounded:false,ladder,vy:-95}]){
  const p=settle(hero({facing,aim:{x:facing,y:0},...o})),eyes=A.heroEyes(p),[b]=A.shot(p).bullets;
  assert.ok(Math.hypot(b.x-eyes.x,b.y-eyes.y)<=2.1);assert.ok(Math.abs(eyes.x-p.x)<30&&eyes.y<p.y&&eyes.y>p.y-70);
 }
});
test('Centella cae flotando, sin daño, y puede bajar deprisa si se lo piden',()=>{
 const fall=input=>{const p=hero({y:2400,grounded:false,ground:null,jumps:1});let top=0,time=0;while(!p.grounded&&time<20){P.step(p,input,1/60,floor);top=Math.max(top,p.vy);time+=1/60;}return{p,top,time};};
 const slow=fall({}),fast=fall({down:true});assert.ok(slow.top<=190);assert.equal(slow.p.fallDamage,0);assert.equal(fast.p.fallDamage,0);assert.ok(fast.time<slow.time*.6);
 const soldier=Object.assign(P.createPlayer(),{y:2400,grounded:false,ground:null,jumps:1});while(!soldier.grounded)P.step(soldier,{},1/60,floor);assert.ok(soldier.fallDamage>0,'los demás siguen cayendo igual');
});
test('zombi, robot y luchador trepan de espaldas con pies y manos en los peldaños',()=>{
 for(const form of ['zombie','robot','fighter']){const seen=new Set();
  for(let y=3390;y>3010;y-=7){const calls=[],c={save(){},restore(){},scale(){},fillRect(...a){calls.push(a);},drawImage(...a){calls.back=a;}};S.climb(c,{},{y,ladder},form);
   assert.ok(calls.length>40);assert.equal(calls.back[4],72,'su propia espalda');assert.ok(calls.back[1]%56===0&&calls.back[1]+56<=168);seen.add(JSON.stringify(calls));}
  assert.ok(seen.size>10,'las extremidades avanzan al subir');}
});
test('el mini tanque se endereza en los dos extremos de la escalera',()=>{
 const at=y=>A.tankClimb({form:'tank',x:200,y,ladder,facing:1});
 assert.ok(Math.abs(at(ladder.bottom).angle)<1e-9&&Math.abs(at(ladder.top).angle)<1e-9);assert.ok(Math.abs(at(3200).angle+Math.PI/2)<1e-9);
 for(let y=ladder.top;y<ladder.bottom;y++)assert.ok(Math.abs(at(y).angle-at(y+1).angle)<.06,'sin saltos');
 assert.equal(A.tankClimb({form:'hero',ladder,y:3200}),null);
});
