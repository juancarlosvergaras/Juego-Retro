const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const P=require('../physics'),Nest=require('../nido'),Combat=require('../mission-combat'),Powers=require('../powers'),Progression=require('../progression'),A=require('../arsenal'),D=require('../difficulty');
const dt=1/120;
// Monta el nido como lo hace game.js y lo juega un cazador de prueba.
function lab({stage='door',owned=[1,3,5],hp=400,seed=1,health=1}={}){
 const old={...P.WORLD};Object.assign(P.WORLD,Nest.WORLD);
 let r=seed;const random=()=>(r=(r*16807)%2147483647)/2147483647;
 const s=Nest.create({health,stage,random}),e=Combat.create({selected:3,owned,ammo:{3:9999,5:9999}}),p=P.createPlayer(),powers=Powers.create(),profile=Progression.fresh();
 e.hp=e.maxHp=hp;Nest.start(s,e);Object.assign(p,Nest.spawn(s));p.maxJumps=2;
 const events=[],log=new Set();let used=false;
 function step(input={}){
  const x=p.x;p.speedBonus=Nest.slow(s);input=Nest.level(p,input);A.playerAim(p,input,{turn:'always'});
  P.step(p,A.movementInput(p,input),dt,s.plats,{ladders:[],anchors:[]});Nest.confine(s,p,x);
  for(const v of Nest.update(s,e,p,dt))events.push(v);Combat.update(e,p,input,dt,s.plats,powers,profile,{left:0,right:Nest.WORLD.width,top:0,bottom:Nest.WORLD.height});log.add(s.queen.stage+':'+s.queen.state);
 }
 return{s,e,p,step,events,log,end(){Object.assign(P.WORLD,old);}};
}
const count=(l,type)=>l.events.filter(v=>v.type===type).length;
test('la puerta pide las tres estrellas y solo se abre de pie delante de ella',()=>{
 const stars=n=>({stars:[0,1,2].map(i=>({taken:i<n}))});
 assert.ok(!Nest.open(stars(0))&&!Nest.open(stars(2))&&Nest.open(stars(3)));
 const p=P.createPlayer();p.x=Nest.DOOR.x;assert.ok(Nest.atDoor(p,P.WORLD.ground));p.x=145;assert.ok(!Nest.atDoor(p,P.WORLD.ground),'al llegar no se entra sin querer');
 const ladder=P.createLadders().find(l=>Math.abs(l.bottom-P.WORLD.ground)<9);assert.ok(ladder.x-24>=Nest.DOOR.x+Nest.DOOR.reach,'la escalera no compite con la puerta');
});
// Baja hasta la guarida como lo haría una persona: dispara a lo que tiene delante, salta lo que estorba y huye de la bola.
function descend(l,{until=()=>false,limit=150}={}){
 const seen={threads:0,overlap:0,globs:0,maxGlobs:0,states:new Set()};let i=0;
 for(;i<120*limit&&!until(l)&&!l.e.dead&&l.p.x<Nest.LEFT-20;i++){
  const p=l.p,b=l.s.ball,chased=['crack','drop','roll'].includes(b.state)&&p.x<Nest.WELL.x0-10,waiting=p.ground?.cover;
  const foe=Nest.alive(l.e).filter(n=>Math.abs(n.x-p.x)<300&&Math.abs(n.y-p.y)<210).sort((a,c)=>Math.hypot(a.x-p.x,a.y-p.y)-Math.hypot(c.x-p.x,c.y-p.y))[0];
  const input={};
  if(chased)Object.assign(input,{right:true,run:true});
  else if(waiting)input.right=p.x<2900;
  else if(foe){const dx=foe.x-p.x,dy=foe.y-foe.h/2-(p.y-28),d=Math.hypot(dx,dy)||1;Object.assign(input,{fire:true,aimVector:{x:dx/d,y:dy/d}});}
  else if(p.y>1200&&p.y<2040&&p.grounded&&p.ground?.kind==='ledge'){const left=p.ground.x>2800;input[left?'left':'right']=true;}
  else input.right=true;
  l.step(input);if(l.s.stage==='cave')l.atWell??=l.e.damageTaken||0;
  for(const n of l.e.enemies)seen.states.add(n.kind+':'+n.state);
  seen.threads=Math.max(seen.threads,l.e.enemies.filter(n=>n.state==='thread').length);seen.maxGlobs=Math.max(seen.maxGlobs,l.s.globs.length);
  const down=Nest.alive(l.e).filter(n=>n.grounded);
  for(const a of down)for(const c of down)if(a.id<c.id&&Math.abs(a.y-c.y)<20&&Math.abs(a.x-c.x)<22)seen.overlap+=dt;
 }
 return{...seen,seconds:i*dt};
}
test('el túnel solo baja: sótano, rampa, pozo, cueva y guarida, sin un hueco por el que caerse',()=>{
 for(let x=0,last=0;x<Nest.WORLD.width;x+=5){const y=Nest.floorAt(x);assert.ok(y>=last-.001,'sube en '+x);last=y;assert.ok(y-Nest.ceilAt(x)>=190,'sin altura en '+x+': '+(y-Nest.ceilAt(x)));}
 assert.ok(Nest.FLOOR-Nest.ENTRY>1500,'se baja mucho');
 const s=Nest.create();for(const q of s.plats)if(q.terrain)for(const [a,b] of q.terrain.slice(1).map((p,i)=>[q.terrain[i],p]))assert.ok(Math.abs(b[1]-a[1])/(b[0]-a[0])<.45||q.roof,'pendiente que se camina');
 // Todo lo que cuelga o espera cabe en su galería.
 for(const [x,top,len] of Nest.HANGERS){const roof=Nest.ceilAt(x);assert.ok(top>=roof-1,'cuelga de algo '+x);assert.ok(top+len<Nest.floorAt(x)-40,'no toca el suelo '+x);if(top>roof+2)assert.ok(Nest.RUNGS.some(([a,y,w])=>x>a&&x<a+w&&Math.abs(top-y-12)<8),'bajo una repisa '+x);}
});
test('un cazador baja hasta la guarida: salen todas, ninguna cae sobre otra y las colgadas disparan seda',()=>{
 for(const seed of [1,8,21]){const l=lab({seed,hp:9000});try{
  const r=descend(l);assert.ok(l.p.x>=Nest.LEFT-40,'llega: '+Math.round(l.p.x)+','+Math.round(l.p.y)+' en '+r.seconds.toFixed(0)+' s');
  assert.ok(l.s.vents.every(v=>!v.crew||v.state==='open'&&v.next===v.crew.length),'salieron todas: '+l.s.vents.filter(v=>v.next<v.crew.length).map(v=>v.x));
  assert.ok(r.threads>0);assert.ok(r.overlap<1.5,'amontonadas '+r.overlap.toFixed(2)+' s');assert.ok(r.states.has('colgada:aim')&&r.states.has('colgada:spit')&&r.maxGlobs>0,'las colgadas disparan');
  assert.ok(l.atWell<=60&&l.e.damageTaken<=180,'dureza justa: '+l.atWell+' hasta el pozo y '+l.e.damageTaken+' en total');
  assert.equal(l.s.ball.state,'done');assert.equal(count(l,'checkpoint'),1,'se guarda al tocar el fondo del pozo');
 }finally{l.end();}}
});
test('dos arañas nunca bajan por el mismo hilo ni aterrizan una encima de otra',()=>{
 const l=lab({hp:9000});try{
  l.p.x=560;l.e.developerInvulnerable=true;let worst=99;
  for(let i=0;i<120*14;i++){l.step();const air=l.e.enemies.filter(n=>n.state==='thread');for(const n of air)for(const o of Nest.alive(l.e))if(o!==n&&o.kind!=='colgada'&&n.y>o.y-60&&o.grounded)worst=Math.min(worst,Math.abs(o.x-n.x));}
  assert.ok(worst>34,'la más cercana quedó a '+worst.toFixed(0));
 }finally{l.end();}
});
test('la araña colgada avisa abriendo las patas, trepa al recibir un tiro y al morir se le corta el hilo',()=>{
 const l=lab();try{
  l.p.x=970;l.p.y=Nest.floorAt(970);l.e.developerInvulnerable=true;const n=l.e.enemies.find(v=>v.kind==='colgada'&&v.home===1130);let warned=0,shot=0;
  for(let i=0;i<120*6&&!shot;i++){l.step();if(n.state==='aim')warned+=dt;if(n.state==='spit')shot=1;}
  assert.ok(shot&&warned>=.6,'avisa '+warned.toFixed(2));assert.ok(n.y>n.top+60,'está descolgada');
  n.hp-=1;l.step();assert.equal(n.state,'climb');for(let i=0;i<40;i++)l.step();assert.ok(n.y<n.top+60,'trepó');
  n.hp=0;for(let i=0;i<150;i++)l.step();assert.ok(Math.abs(n.y-Nest.floorAt(n.x))<3,'cae al suelo');
 }finally{l.end();}
});
test('de la bola de seda se escapa corriendo, se la salta, aplasta arañas y revienta la red del pozo',()=>{
 const chase=play=>{const l=lab({hp:9000});try{
  l.p.x=1405;l.p.y=Nest.floorAt(1405);for(const n of l.e.enemies)if(n.kind==='colgada')n.hp=0;for(const v of l.s.vents)v.state='open',v.next=v.crew.length;l.s.globs=[];l.e.damageTaken=0;let time=0;
  while(l.s.ball.state!=='done'&&time<20){time+=dt;l.step(play(l,time));}
  return{hits:l.e.damageTaken,l:l.s,x:l.p.x,y:l.p.y};
 }finally{l.end();}};
 const run=chase(l=>({right:l.p.x<3000,run:true}));assert.equal(run.hits,0,'corriendo no alcanza');assert.ok(run.l.all.find(q=>q.cover).torn>0,'la red cede');
 const jump=chase(l=>{const gap=l.p.x-l.s.ball.x;return{stroll:true,jumpPressed:l.s.ball.state==='roll'&&(gap<205&&gap>0&&l.p.grounded||l.p.jumps===1&&l.p.vy>-60),jumpHeld:true,left:l.s.ball.state==='roll'&&gap<205&&gap>-90};});assert.equal(jump.hits,0,'se puede saltar');
 assert.ok(chase(()=>({})).hits>0,'quedarse quieto duele');
});
test('las redes del pozo ceden, se vuelven a tejer y nadie se hace daño al caer en la seda',()=>{
 const l=lab({stage:'cave'});try{
  l.e.developerInvulnerable=false;for(const n of l.e.enemies)if(n.kind==='colgada')n.hp=0;l.e.damageTaken=0;
  const net=l.s.all.find(q=>q.silk&&!q.cover);Object.assign(l.p,{x:net.x+60,y:net.y-4,vy:0,grounded:false,fallPeak:net.y-4});let on=0,off=false;
  for(let i=0;i<120*3;i++){l.step();if(l.p.ground===net)on+=dt;if(net.torn>0)off=true;}
  assert.ok(on>1&&on<2,'aguanta '+on.toFixed(2));assert.ok(off);for(let i=0;i<120*5;i++)l.step();assert.ok(!(net.torn>0)&&l.s.plats.includes(net),'se teje otra vez');
  Object.assign(l.p,{x:2900,y:1200,vy:0,grounded:false,ground:null,fallPeak:1200});l.p.x=2885;l.e.damageTaken=0;for(let i=0;i<120*4&&!l.p.grounded;i++)l.step();for(let i=0;i<5;i++)l.step();assert.equal(l.e.damageTaken,0,'el fondo es blando');
 }finally{l.end();}
});
test('a los obreros se los libera a tiros o a cuchillo, y las nidadas se abren si uno se acerca',()=>{
 const l=lab({stage:'cave',hp:9000});try{
  l.e.developerInvulnerable=true;const cocoon=l.e.streetTargets.find(t=>t.key==='capullo-0'),egg=l.e.streetTargets.find(t=>t.key==='nidada-0');
  l.p.x=cocoon.x-90;l.p.y=Nest.floorAt(l.p.x);for(let i=0;i<120*3&&cocoon.hp>0;i++)l.step({fire:true});
  l.step();assert.equal(cocoon.hp,0,'un tiro al frente lo alcanza');assert.equal(count(l,'rescue'),1);assert.deepEqual(l.s.saved,[0]);
  for(let i=0;i<120*8;i++)l.step();assert.equal(l.s.workers.length,0,'se va por su pie');
  const before=l.s.serial;l.p.x=egg.x-60;l.p.y=Nest.floorAt(l.p.x);for(let i=0;i<120*2;i++)l.step();assert.equal(l.s.eggs[0].state,'open');assert.ok(l.s.serial>=before+2);assert.equal(egg.hp,0);
  const other=l.e.streetTargets.find(t=>t.key==='nidada-1'),had=l.s.serial;other.impact(null,5);l.step();assert.equal(l.s.eggs[1].state,'open');assert.equal(l.s.serial,had,'rota a distancia no suelta nada');
  assert.deepEqual(Nest.create({stage:'cave',saved:[0]}).cocoons.map(c=>c.state),['open','shut','shut','shut'],'quien ya salió no vuelve');
 }finally{l.end();}
});
test('en la rampa el arma sigue la pendiente y se acierta a lo que viene por el suelo',()=>{
 const l=lab();try{
  l.p.x=1500;l.p.y=Nest.floorAt(1500);l.p.ground=l.s.plats[0];const down=Nest.level(l.p,{right:true}).aimVector,up=Nest.level(l.p,{left:true}).aimVector;assert.ok(down.y>.3&&up.y<-.3);
  assert.equal(Nest.level(l.p,{right:true,up:true}).aimVector,undefined);l.p.x=300;l.p.y=620;assert.equal(Nest.level(l.p,{right:true}).aimVector,undefined,'en llano no cambia nada');
 }finally{l.end();}
});
test('nadie sale de la cueva por arriba ni de la guarida cuando la tela la cierra',()=>{
 const l=lab({stage:'lair'});try{
  l.p.fuel=l.p.fuelMax=9e9;l.step({jetpackPressed:true});for(let i=0;i<240;i++)l.step({up:true});assert.ok(l.p.y-l.p.h>=Nest.ceilAt(l.p.x)-1,'techo del pasillo '+l.p.y);
  l.step({jetpackPressed:true});for(let i=0;i<120*3&&!l.s.sealed;i++)l.step({right:true,run:true});assert.ok(l.s.sealed);
  l.e.developerInvulnerable=true;for(let i=0;i<120*8;i++)l.step({left:true,run:true});assert.ok(l.p.x>=Nest.LEFT,'cerrada '+l.p.x);
 }finally{l.end();}
});
// Sube por la chimenea solo a saltos, sin gancho: la peor manera de hacerlo.
function flee(l,limit=60){
 let from=l.p.y;
 for(let i=0;i<120*limit&&!l.s.done&&!l.e.dead;i++){
  const p=l.p;if(!l.s.hatch){l.step({right:p.x<5060,left:p.x>5100});continue;}
  if(p.grounded)from=p.y;const steps=[Nest.LEDGES[2],...Nest.BEAMS],next=steps.find(([,y])=>y<from-20);if(!next){l.step({});continue;}const at=clamp(p.x,next[0]+22,next[0]+next[2]-22),dx=at-p.x;
  const near=Math.abs(dx)<74||next[1]===2080;l.step({right:dx>4,left:dx<-4,jumpPressed:p.grounded&&near&&Math.abs(dx)<(next[1]===2080?30:90)||!p.grounded&&p.jumps===1&&p.vy>-40&&p.y>next[1]-4,jumpHeld:true});
 }
 return l.s.done;
}
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
test('en la huida la camada sube despacio: a saltos da tiempo, quedarse abajo no',()=>{
 const l=lab({stage:'lair',hp:100});try{
  l.s.sealed=true;l.p.x=5000;Object.assign(l.s.queen,{hp:0,state:'dead',age:2,death:9,y:Nest.FLOOR});l.s.prize={x:5000,y:2170,age:1,taken:true};
  assert.ok(flee(l),'llega arriba con '+l.e.hp+' en y '+Math.round(l.p.y));assert.ok(l.e.hp>=40,'sin agobio '+l.e.hp);
 }finally{l.end();}
 const slow=lab({stage:'lair',hp:100});try{
  slow.s.sealed=true;slow.p.x=5000;Object.assign(slow.s.queen,{hp:0,state:'dead',age:2,death:9,y:Nest.FLOOR});slow.s.prize={x:5000,y:2170,age:1,taken:true};
  for(let i=0;i<120*40;i++)slow.step();assert.ok(slow.e.dead,'la camada lo alcanza');Nest.retry(slow.s);assert.equal(slow.s.swarm,null);
 }finally{slow.end();}
});
test('la Viuda despierta, usa tres ataques en cada fase, suelta crías y deja el lanzador al caer',()=>{
 const used={1:new Set(),2:new Set()};let broods=0;
 for(const seed of [3,11,29]){
  const l=lab({stage:'lair',seed});try{
   l.e.developerInvulnerable=true;let i=0,first=0;
   for(;i<120*190&&!l.s.prize?.taken;i++){
    const q=l.s.queen,sealed=l.s.sealed;let input={right:!sealed};
    if(sealed){const d=q.x-l.p.x;input=l.s.prize?{right:l.s.prize.x>l.p.x+6,left:l.s.prize.x<l.p.x-6}:{right:d>220,left:d<-220,fire:i%9<5&&q.active};}
    // Dispara despacio para que dé tiempo a ver todo su repertorio.
    if(q.active&&i<120*60&&q.stage===1)q.hp=Math.max(q.hp,q.maxHp*.52);else if(q.active&&q.stage===2&&i<120*110)q.hp=Math.max(q.hp,q.maxHp*.3);
    l.step(input);if(q.last)used[q.stage].add(q.last);if(q.stage===2&&l.e.enemies.some(n=>n.state==='thrown'))broods++;if(q.stage===2&&!first)first=i;
   }
   assert.ok(l.s.prize?.taken,'cae y deja el premio ('+l.s.queen.state+' '+l.s.queen.hp+' '+l.p.x+' '+JSON.stringify(l.s.prize)+' '+i/120+')');assert.equal(count(l,'intro'),1);assert.equal(count(l,'phase'),1);assert.equal(count(l,'defeat'),1);assert.equal(count(l,'prize'),1);assert.equal(count(l,'checkpoint'),1);
   assert.equal(Nest.alive(l.e).length,0,'sin ella no queda ninguna');assert.ok(flee(l),'sale por la chimenea ('+Math.round(l.p.x)+','+Math.round(l.p.y)+')');for(let k=0;k<60;k++)l.step();assert.equal(count(l,'leave'),1,'y solo se sale una vez');assert.equal(count(l,'escape'),1);
  }finally{l.end();}
 }
 for(const stage of [1,2])assert.deepEqual([...used[stage]].filter(a=>Nest.ATTACKS[stage].includes(a)).sort(),[...Nest.ATTACKS[stage]].sort(),'fase '+stage);assert.ok(broods>0);
});
test('cada golpe de la Viuda avisa con la postura y tiene salida',()=>{
 const tells={stab:'stabTell',web:'webTell',leap:'leapTell',venom:'venomTell',charge:'chargeTell'};
 const trial=(attack,play)=>{
  const l=lab({stage:'lair',seed:5});try{
   while(!l.s.sealed)l.step({right:true});l.e.developerInvulnerable=true;while(l.s.queen.state!=='walk')l.step();l.e.developerInvulnerable=false;
   const q=l.s.queen;q.stage=attack==='charge'||attack==='venom'||attack==='plunge'?2:1;q.brood=99;q.x=4964;l.p.x=4774;l.p.y=Nest.FLOOR;l.e.invincible=0;l.e.damageTaken=0;
   Object.assign(q,{state:tells[attack]||'climb',last:attack,age:0,fired:0,count:0,facing:-1});let warned=0;
   for(let i=0;i<120*7;i++){if(q.state===(tells[attack]||'above'))warned+=dt;l.step(play(l,i)||{});if(q.state==='walk'&&i>60)break;}
   return{hits:l.e.damageTaken,warned};
  }finally{l.end();}
 };
 for(const a of ['stab','leap','charge','plunge']){const r=trial(a,()=>({}));assert.ok(r.hits>0,a+': quieto recibe');assert.ok(r.warned>=.5,a+' avisa '+r.warned.toFixed(2));}
 assert.equal(trial('stab',()=>({left:true,run:true})).hits,0,'de la lanzada se huye');
 // Encima de un andamio la embestida pasa por debajo.
 const safe=trial('charge',l=>{l.p.x=4474;l.p.y=2080;l.p.vy=0;l.p.grounded=true;l.p.ground=l.s.plats.find(q=>q.id===3);return{};});assert.equal(safe.hits,0,'subido a un andamio no alcanza');
});
test('la dificultad cambia su vida y las provisiones sirven para lo que se lleva',()=>{
 const normal=Nest.create({health:1}),extreme=Nest.create({health:D.get('extrema').health});assert.ok(extreme.queen.maxHp>normal.queen.maxHp*1.6);
 assert.ok(Nest.restock(normal,{owned:[1,3]}).every(i=>A.weapons[i.slot].ammo>0));assert.ok(Nest.restock(Nest.create(),{owned:[1,3,4]}).some(i=>i.slot===4));
 for(const item of [...normal.supply,...normal.kits])assert.ok(normal.plats.some(q=>!q.roof&&Math.abs(P.surfaceY(q,item.x)-item.y)<1&&item.x>q.x&&item.x<q.x+q.w),item.id+' apoya en algo');
});
test('del desplome se sale corriendo cuando la sombra deja de seguir',()=>{
 const l=lab({stage:'lair',seed:7});try{
  while(!l.s.sealed)l.step({right:true});l.e.developerInvulnerable=true;while(l.s.queen.state!=='walk')l.step();l.e.developerInvulnerable=false;
  const q=l.s.queen;Object.assign(q,{stage:2,brood:99,x:4964});l.p.x=4774;l.e.invincible=0;l.e.damageTaken=0;Object.assign(q,{state:'climb',last:'plunge',age:0,fired:0,count:0});let falls=0,last='';
  for(let i=0;i<120*9&&falls<3;i++){const locked=q.state==='above'&&q.age>(q.count?.72:1.05)||q.state==='fall',wave=l.s.waves.some(w=>Math.abs(w.x-l.p.x)<80);l.step({right:locked,run:locked,jumpPressed:wave&&l.p.grounded,jumpHeld:true});if(q.state==='crash'&&last!=='crash')falls++;last=q.state;}
  assert.equal(falls,3);assert.equal(l.e.damageTaken,0,'quien corre al fijarse la sombra no recibe nada');
 }finally{l.end();}
});
test('la munición de la guarida se repone y ninguna caja queda en el aire',()=>{
 const l=lab({stage:'lair'});try{
  while(!l.s.sealed)l.step({right:true});l.e.developerInvulnerable=true;const item=l.s.supply[3];item.taken=true;for(let i=0;i<120*18;i++)l.step();assert.ok(!item.taken);assert.equal(item.y,2000);
 }finally{l.end();}
});
test('el lanzador de telaraña llega más lejos, recoge más deprisa y queda guardado en el perfil',()=>{
 const roof=[{id:9,x:0,y:200,w:400,kind:'deck',thickness:10}],at=web=>{const p=P.createPlayer();Object.assign(p,{x:200,y:560,grounded:false,web});return p;};
 assert.equal(P.findAnchor(at(false),[],roof),null);assert.ok(P.findAnchor(at(true),[],roof));
 const climb=web=>{const p=at(web);p.y=470;assert.ok(P.attachHook(p,P.findAnchor(p,[],roof)));let t=0;while(p.rope.length>3&&t<3){P.step(p,{hookHeld:true},dt,roof,{ladders:[],anchors:[]});t+=dt;}return t;};
 assert.ok(climb(true)<climb(false)*.7);
 const disk=new Map(),store={getItem:k=>disk.get(k)??null,setItem:(k,v)=>disk.set(k,v)},profile=Progression.fresh();assert.equal(profile.webLauncher,false);profile.webLauncher=true;Progression.save(profile,store);
 const back=Progression.load(store),p={},e={hp:6,maxHp:6};Progression.apply(back,p,e);assert.ok(back.webLauncher&&p.web);
 const M=require('../mission-map');assert.equal(M.secretsFound(back,'m1'),1);assert.equal(M.secretsFound(Progression.fresh(),'m1'),0);
});
test('la misión carga el nido, pregunta antes de volar y dibuja la telaraña en todas las misiones con gancho',()=>{
 const page=fs.readFileSync('index.html','utf8'),game=fs.readFileSync('game.js','utf8'),order=['mission-combat.js','nido.js','nido-renderer.js','game.js'].map(f=>page.indexOf('src="'+f+'"'));
 assert.ok(order.every((n,i)=>n>0&&(!i||n>order[i-1])),order.join());for(const f of ['city-tank.js','wrecked-cars.js','mausoleum-king.js','web-launcher.js'])assert.ok(page.includes('src="'+f+'"'),f);
 assert.match(game,/Aún te falta un secreto en esta obra/);assert.doesNotMatch(game,/placeInTower\('door'\);rememberLoadout/,'el aviso no teletransporta');assert.match(game,/encounter\.pickup&&boarding\(controls,dt\)/);
 for(const n of ['two','three','six','seven','eight','nine'])assert.match(fs.readFileSync('level-'+n+'.html','utf8'),/web-launcher\.js/);
 for(const f of ['mission-kit.js','new-york-renderer.js','game.js'])assert.match(fs.readFileSync(f,'utf8'),/ArcadeWebLauncher/);
 const R=require('../nido-renderer');for(const f of Object.values(R.FILES))assert.ok(fs.existsSync(f),f);
 const s=Nest.create();for(const stage of [1,2])for(const state of ['hang','arrive','roar','break','walk','spawn','stabTell','stab','stabRest','webTell','web','webRest','leapTell','leap','landed','climb','fall','crash','venomTell','venom','venomRest','chargeTell','charge','stun','dead'])for(const age of [0,.2,.6,2]){const f=R.queenFrame({...s.queen,stage,state,age});assert.ok(Number.isInteger(f)&&f>=0&&f<44,state+' '+f);assert.equal(f>=22,stage===2&&state!=='break'||state==='break'&&age>.5,state);}
});
test('la araña asoma boca abajo por el hueco antes de descolgarse, y la cámara no mira hacia el cursor',()=>{
 const l=lab({hp:9000});try{
  l.p.x=960;l.p.y=Nest.floorAt(960);l.e.developerInvulnerable=true;let first=null,time=0;for(let i=0;i<120*4;i++){l.step();const n=l.e.enemies.find(v=>v.state==='emerge');if(n){first??=n;time+=dt;assert.ok(n.y<n.top+30,'sigue cogida al borde');}}
  assert.ok(first&&time>=.5,'sale despacio '+time.toFixed(2));
  const view={width:900,height:460},a={x:900,y:300},b={x:900,y:300};l.p.x=1500;l.p.y=Nest.floorAt(1500);
  for(let i=0;i<400;i++){l.p.facing=1;Nest.camera(l.s,a,l.p,view,dt);l.p.facing=-1;Nest.camera(l.s,b,l.p,view,dt);}assert.deepEqual(a,b);assert.ok(Math.abs(a.x+450-1500)<2,'centrada en el cazador');
 }finally{l.end();}
});
test('con la Viuda vencida el lugar queda vacío y abierto, y se sale por arriba o por donde se entró',()=>{
 const old={...P.WORLD};Object.assign(P.WORLD,Nest.WORLD);try{
  const s=Nest.create({cleared:true}),e=Combat.create({selected:3,owned:[1,3],ammo:{3:99}}),p=P.createPlayer();Nest.start(s,e);Object.assign(p,Nest.spawn(s));
  const events=[];for(let i=0;i<120*50&&p.x<4800;i++){const shelf=p.grounded&&p.ground?.kind==='ledge'&&p.x>2900&&p.y>1250&&p.y<2040;P.step(p,shelf?{left:true}:{right:true,run:true},dt,s.plats,{ladders:[],anchors:[]});Nest.confine(s,p);events.push(...Nest.update(s,e,p,dt));}
  assert.ok(p.x>=4800,'se recorre entero '+p.x);assert.equal(Nest.alive(e).length,0);assert.equal(s.prize,null);assert.ok(!s.sealed&&!events.some(v=>['intro','prize','rescue'].includes(v.type)));
  Object.assign(p,{x:5100,y:Nest.SHAFT.exit,vy:0,grounded:true});assert.ok(Nest.update(s,e,p,dt).some(v=>v.type==='leave'));
 }finally{Object.assign(P.WORLD,old);}
});
test('las tres estrellas abren la persiana para siempre y la Viuda solo vuelve al reiniciar la misión',()=>{
 const disk=new Map(),store={getItem:k=>disk.get(k)??null,setItem:(k,v)=>disk.set(k,v)},profile=Progression.fresh();assert.equal(profile.nestOpen,false);profile.nestOpen=true;Progression.save(profile,store);assert.equal(Progression.load(store).nestOpen,true);
 const save=fs.readFileSync('mission-one-save.js','utf8'),game=fs.readFileSync('game.js','utf8');assert.match(save,/nestDone:!!e\.nestDone/);assert.match(save,/e\.nestDone=s\.nestDone===true/);assert.match(game,/cleared:!!tower\.nestDone/);
 const M=require('../music');for(const id of ['cimientos','viuda']){assert.deepEqual(M.validate(M.themeFor(id)),[],id);assert.match(game,new RegExp("setTheme\\?\\.\\('"+id));}assert.ok(M.themeFor('viuda').tempo>M.themeFor('cimientos').tempo*1.8,'la pelea va más movida');
 const Style=require('../music-style');for(const id of ['cimientos','viuda']){const t=M.themeFor(id);for(const mode of ['explore','combat','boss','victory']){const seq=Style.produce(M.compile(t,mode),M.scaleNotes(t.key,t.scale));assert.ok(seq&&seq.steps.some(Boolean),id+' '+mode);}}
});

// ── Tercera ronda ──
test('la entrada del nivel secreto respira: saco de munición y ni una araña hasta haberse alejado',()=>{
 const l=lab();try{
  const bag=l.s.supply.find(i=>i.bag);assert.equal(bag.amount,125);assert.ok(bag.x<260);assert.equal(bag.slot,5,'para el AK, si se lleva');
  for(let x=74;x<700;x+=4){l.p.x=x;l.p.y=Nest.floorAt(x);l.step();assert.equal(l.e.enemies.filter(n=>n!==l.s.queen&&n.kind!=='colgada').length,0,'nadie baja en '+x);}
  assert.ok(Math.min(...Nest.HANGERS.map(h=>h[0]))>1000&&Math.min(...Nest.VENTS.filter(v=>v[1]).map(v=>v[0]))>=1000);
  const inv={selected:3,owned:[1,3],ammo:{3:10}},got=A.collect(inv,[{...bag,slot:3,taken:false}],{x:bag.x,y:bag.y});assert.match(got[0],/Saco de munición/);assert.equal(inv.ammo[3],135);
 }finally{l.end();}
});
test('al pie de la escalera la cámara no se va hacia arriba, y la escalera se sube hasta el tablón',()=>{
 const l=lab({stage:'cave'});try{
  const view={width:1100,height:560};for(const x of [2662,2680,2700,2760,2900]){const c={x:2600,y:1700};Object.assign(l.p,{x,y:Nest.floorAt(x),grounded:true});for(let i=0;i<600;i++)Nest.camera(l.s,c,l.p,view,dt);const feet=(l.p.y-c.y)/view.height;assert.ok(feet>.55&&feet<.95,'pies al '+feet.toFixed(2)+' en '+x);assert.ok(c.x>=Nest.WELL.x0-47,'no enseña la roca de la izquierda');}
  Object.assign(l.p,{x:Nest.LADDER.x,y:Nest.LADDER.bottom,vx:0,vy:0,grounded:true});for(let i=0;i<120*14&&(i<9||l.p.ladder);i++)P.step(l.p,{up:true},dt,l.s.plats,{ladders:[Nest.LADDER],anchors:[]});
  assert.ok(Math.abs(l.p.y-Nest.LADDER.top)<2,'llega arriba: '+l.p.y);for(let i=0;i<30;i++)P.step(l.p,{},dt,l.s.plats,{ladders:[Nest.LADDER],anchors:[]});assert.ok(l.p.grounded&&Math.abs(l.p.y-1190)<2,'y se queda de pie');
 }finally{l.end();}
});
test('los obreros envueltos se agitan, más si alguien se acerca, y antes de la Viuda hay una cura completa',()=>{
 const l=lab({stage:'cave'});try{
  l.e.developerInvulnerable=true;const o=l.s.cocoons[0],shake=x=>{let top=0;Object.assign(l.p,{x,y:Nest.floorAt(x)});for(let i=0;i<120*6;i++){Nest.update(l.s,l.e,l.p,dt);top=Math.max(top,o.kick);}return top;};
  const near=shake(o.x-60);assert.ok(near>.8);const kit=l.s.kits.find(k=>k.type==='full');assert.ok(kit&&kit.x>4100&&kit.x<Nest.LEFT&&!kit.taken);
  const M=require('../medkits'),e={hp:3,maxHp:140,medkits:[kit]};M.collect(e,{x:kit.x,y:kit.y,h:46});assert.equal(e.hp,140);
 }finally{l.end();}
});

test('a la araña pequeña se le da disparando recto, sin apuntar abajo',()=>{
 for(const kind of ['arana','tejedora'])for(const slot of [3,4,5,7,8]){const l=lab({owned:[1,slot]});try{
  l.p.x=200;l.p.y=Nest.ENTRY;l.e.inventory.selected=slot;l.e.inventory.ammo={[slot]:50};l.e.developerInvulnerable=true;l.e.enemies=[l.s.queen];
  const E=require('../encounter'),n=require('../enemies').createSoldier({x:330,y:Nest.ENTRY,facing:-1,kind,scriptedAI:true,active:true,w:Nest.KINDS[kind].w,h:Nest.KINDS[kind].h},'blanco');n.hp=n.maxHp=90;n.grounded=true;n.scriptedAI=true;l.e.enemies.push(n);
  assert.ok(E.bodyBox(n).h<35&&E.shotBox(n).h>=44);
  for(let i=0;i<90;i++){n.x=330;n.y=Nest.ENTRY;Combat.update(l.e,l.p,{fire:i<4,right:false},dt,l.s.plats,Powers.create(),Progression.fresh(),{left:0,right:900,top:0,bottom:900});A.playerAim(l.p,{},{turn:'always'});}
  assert.ok(n.hp<90,kind+' con '+A.weapons[slot].name);
 }finally{l.end();}}
});
test('cada roca de la huida avisa más de un segundo, a la vista y sobre el sitio exacto donde se estrella',()=>{
 const l=lab({stage:'lair'});try{
  l.s.prize={x:4900,y:0,age:9,taken:true};l.s.queen.state='dead';l.s.queen.hp=0;l.s.queen.age=9;l.e.developerInvulnerable=true;Nest.update(l.s,l.e,l.p,dt);const beam=Nest.BEAMS[2];let seen=0;
  for(let i=0;i<120*20&&seen<4;i++){Object.assign(l.p,{x:beam[0]+70,y:beam[1],vx:0,vy:0,grounded:true});l.s.swarm=null;Nest.update(l.s,l.e,l.p,dt);
   for(const o of l.s.falls||[]){o.t0??=(seen++,{y:o.y,land:o.land,x:o.x});if(o.age<Nest.ROCK_WARN)assert.equal(o.y,o.t0.y,'quieta mientras avisa');assert.equal(o.x,o.t0.x);assert.ok(o.t0.y<l.p.y-60&&o.t0.y>l.p.y-300,'se ve antes de caer');assert.ok(o.y<o.land,'no atraviesa la viga');}}
  assert.ok(seen>=4&&Nest.ROCK_WARN>1);
 }finally{l.end();}
});
