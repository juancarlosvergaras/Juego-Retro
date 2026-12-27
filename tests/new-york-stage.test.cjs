const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const Stage=require('../new-york-stage'),M=require('../new-york-world'),P=require('../physics'),C=require('../mission-combat'),V=require('../powers'),Cars=require('../wrecked-cars');
const DT=1/60;
function setup(saved={},health=1,boss){const s=M.create(saved,health,boss),p=P.createPlayer(),e=C.create({owned:[1,3],selected:3,ammo:{3:50}});p.form='soldier';M.configure(s,p,e);return{s,p,e,powers:V.create()};}

test('la llegada es un solo plano, de los rascacielos a la calle, y el control empieza donde acaba',()=>{
 const {s,p,e}=setup();let last=null;
 while(s.intro<M.INTRO){
  M.update(s,p,e,{},DT);const now={x:s.camera.x,cy:s.camera.y,y:p.y,heli:Stage.intro(s.intro,s.x).heli};
  assert.ok(now.cy>=-240&&now.cy<=0,'la cámara no enseña el borde de la pintura');
  if(last){assert.ok(Math.hypot(now.x-last.x,now.cy-last.cy)<8,'cámara '+s.intro.toFixed(2));assert.ok(Math.abs(now.y-last.y)<12,'cazador '+s.intro.toFixed(2));
   if(now.heli.visible&&last.heli.visible)assert.ok(Math.hypot(now.heli.x-last.heli.x,now.heli.y-last.heli.y)<30,'helicóptero '+s.intro.toFixed(2));}
  last=now;
 }
 assert.equal(p.y,M.FLOOR);assert.ok(p.grounded);const gone=Stage.intro(M.INTRO-.02,140).heli;assert.ok(gone.y<-60||gone.x>1100,'el helicóptero ya salió del cuadro');
 const cam=s.camera.x,x=p.x;M.update(s,p,e,{},DT);assert.ok(Math.abs(s.camera.x-cam)<6&&Math.abs(p.x-x)<3&&s.camera.y===0,'sin corte');
});
test('saltar la llegada deja la partida igual que verla',()=>{
 const seen=setup(),skipped=setup();while(seen.s.intro<M.INTRO)M.update(seen.s,seen.p,seen.e,{},DT);
 M.skipIntro(skipped.s,skipped.p);M.update(skipped.s,skipped.p,skipped.e,{},DT);
 assert.ok(skipped.s.intro>=M.INTRO);assert.ok(Math.abs(skipped.p.x-seen.p.x)<3&&skipped.p.y===seen.p.y);assert.deepEqual(skipped.s.camera,seen.s.camera);
});
test('el cambio de distrito recorre los dos barrios sin fundido y el cazador no deja de caminar',()=>{
 for(const from of [700,780,920]){
  let last=Stage.crossing(0,from);assert.ok(Math.abs(last.x-from)<1);
  for(let t=DT;t<=Stage.TRAVEL;t+=DT){const now=Stage.crossing(t,from);assert.ok(now.pan>=last.pan&&(now.pan-last.pan)*960<12,'paneo '+t.toFixed(2));assert.ok(now.x>=last.x-1e-9&&now.x-last.x<6,'paso '+t.toFixed(2));const at=now.x-960*now.pan;assert.ok(at>40&&at<930,'sigue en cuadro '+at.toFixed(0));last=now;}
  assert.equal(last.pan,1);assert.ok(Math.abs(last.x-1100)<.5);
 }
 const {s,p,e}=setup({floor:0,started:true});p.x=8250;p.grounded=true;const old=s.enemies;assert.equal(M.interact(s,p),'street');
 const next=s.crossing.next;assert.equal(next.floor,1);assert.ok(next.enemies.length>0&&next.allies.length>0&&next.parked.length===3);
 while(s.floor===0)M.update(s,p,e,{},DT);
 assert.equal(s.enemies,next.enemies,'los soldados que ya se veían son los que esperan');assert.equal(s.allies,next.allies);assert.equal(s.crossing.old.enemies,old);assert.equal(p.x,140);
});
test('el final no corta: cae el Titán, se rinde el Comandante, lo esposan y la patrulla se lleva al cazador',()=>{
 for(const boss of [450,640,800])for(const from of [{x:60,y:472,facing:1},{x:540,y:472,facing:1},{x:920,y:472,facing:-1},{x:420,y:300,facing:1}]){
  let last=Stage.ending(0,from,boss),aboard=false;assert.ok(Math.abs(last.hero.x-from.x)<4&&Math.abs(last.hero.y-from.y)<6,'arranca donde estaba');
  for(let t=DT;t<Stage.ENDING;t+=DT){
   const now=Stage.ending(t,from,boss),label=[boss,from.x,t.toFixed(2)].join(' ');
   if(!now.hero.aboard)assert.ok(Math.hypot(now.hero.x-last.hero.x,now.hero.y-last.hero.y)<14,'cazador '+label);
   assert.ok(Math.abs(now.camera.y-last.camera.y)<2&&now.camera.y>=-86,'cámara '+label);
   assert.ok(now.zoom>=1&&now.zoom<=1.551&&Math.abs(now.zoom-last.zoom)<.02,'zoom continuo '+label);assert.ok(now.pan<=1e-9&&now.pan>=960-960*now.zoom-1e-9&&Math.abs(now.pan-last.pan)<12,'la cámara no sale de la calle '+label);
   assert.ok(Math.abs(now.chief.x-last.chief.x)<8||!last.chief.visible,'Comandante '+label);
   now.cars.forEach((car,i)=>{if(last.cars[i].visible)assert.ok(Math.abs(car.x-last.cars[i].x)<34,'patrulla '+label+' '+(car.x-last.cars[i].x).toFixed(1));});
   now.officers.forEach((man,i)=>{if(last.officers[i].visible)assert.ok(Math.abs(man.x-last.officers[i].x)<8,'agente '+label);});
   if(aboard)assert.ok(now.hero.aboard,'no se baja');else if(now.hero.aboard)assert.ok(Math.abs(now.hero.x-last.hero.x)<6,'sube donde está la puerta '+label);
   aboard=now.hero.aboard;last=now;
  }
  const C=Stage.CUES,cuffed=Stage.ending(C.cuffs+.1,from,boss);assert.equal(cuffed.chief.pose,'cuffed');assert.ok(Math.min(...cuffed.officers.map(o=>Math.abs(o.x-cuffed.chief.x)))<45,'hay un agente al lado');
  assert.ok(Math.abs(cuffed.hero.x-cuffed.chief.x)>=60,'el cazador no tapa al detenido');
  for(const car of Stage.ending(C.board,from,boss).cars)assert.ok(car.x>70&&car.x<890,'las patrullas caben en el cuadro');
  assert.ok(Stage.ending(Stage.ENDING-.8,from,boss).cars.find(c=>c.ride).x>1000,'la patrulla ya se fue');assert.ok(aboard);
 }
});
test('reanudar la detención retoma la escena donde estaba',()=>{
 const g=setup({floor:2,started:true,x:420,y:180,ending:true,endingTime:7,bossX:620});
 assert.equal(g.p.y,M.FLOOR);assert.equal(g.s.exit.x,420);assert.equal(g.s.boss.x,620);g.s.allies.push({flash:.05,hit:.05,death:0,vx:90});for(let i=0;i<4;i++)M.update(g.s,g.p,g.e,{},DT);assert.ok(g.s.ending>7&&g.s.ending<7.1);assert.deepEqual(g.s.allies.pop(),{flash:0,hit:0,death:0,vx:0},'el fogonazo del aliado no se queda congelado');
 g.p.x=888;const saved=M.snapshot(g.s,g.p);assert.equal(saved.x,420,'se guarda la salida, no el paso intermedio');assert.equal(saved.bossX,620);
});
test('los vehículos acusan cada impacto: la chapa baja siempre un poco y nunca salta',()=>{
 const tall=[100,88,70,34];
 for(const amount of [1,Cars.ENEMY]){
  const c={hp:10,hits:new Set(),marks:[]};let last=Cars.height(c,tall),n=0;
  while(c.hp>0){assert.ok(Cars.hit(c,++n,amount));const now=Cars.height(c,tall);assert.ok(now<=last+1e-9&&last-now<9,'impacto '+n+': '+last.toFixed(1)+' → '+now.toFixed(1));if(c.hp>0&&amount===1)assert.ok(now<last,'se nota el impacto '+n);assert.equal(c.marks.length,Math.min(28,n));last=now;}
  for(let i=0;i<60;i++){Cars.tick([c],DT);const now=Cars.height(c,tall);assert.ok(now<=last+1e-9&&last-now<5,'desplome sin salto');last=now;}
  assert.equal(last,34);assert.equal(Cars.hit(c,999),false,'la chatarra no recibe más');
 }
});
test('en Nueva York también disparan contra los carros: las balas enemigas dañan menos y no dejan sin riesgo al cazador',()=>{
 const g=setup({started:true}),box=g.e.streetTargets.find(b=>b.vehicle&&b.x<510&&b.x>400),fire=(x,extra)=>{g.e.bullets.push({x,y:445,vx:1200,vy:0,life:2,slot:3,damage:1,...extra});C.update(g.e,g.p,{},1/120,g.s.geometry.platforms,g.powers,{owned:[],levels:{}},{left:0,right:2450,top:0,bottom:540});M.update(g.s,g.p,g.e,{},1/120);};
 g.p.x=2000;fire(box.x-5,{enemy:true});assert.ok(Math.abs(g.s.parked[0].hp-(10-Cars.ENEMY))<1e-9);fire(box.x-5,{carShot:1});assert.ok(Math.abs(g.s.parked[0].hp-(9-Cars.ENEMY))<1e-9);
 const hp=g.s.parked[0].hp;g.p.x=505;g.p.y=M.FLOOR;g.e.invincible=0;fire(box.x-5,{enemy:true});assert.equal(g.s.parked[0].hp,hp,'delante del carro, la bala sigue hasta el cazador');
 const saved=JSON.parse(JSON.stringify(M.snapshot(g.s,g.p))),again=setup(saved);assert.ok(Math.abs(again.s.parked[0].hp-hp)<1e-9);assert.ok(again.s.parked[0].damage.marks.length>0,'las marcas vuelven al reanudar');
});
test('las balas del cazador no matan a los policías que aún no se han unido; las del Consorcio sí los hieren',()=>{
 const g=setup({started:true}),a=g.s.allies[1];assert.equal(a.joined,false);g.p.x=a.x-400;
 const fire=extra=>{g.e.bullets.push({x:a.x-a.w/2-6,y:a.y-30,vx:1200,vy:0,life:.05,slot:5,damage:1,...extra});C.update(g.e,g.p,{},1/120,g.s.geometry.platforms,g.powers,{owned:[],levels:{}},{left:0,right:6000,top:0,bottom:540});};
 for(let i=0;i<6;i++)fire({carShot:'x'+i});assert.equal(a.hp,4);fire({enemy:true});assert.equal(a.hp,3);
});
test('un conductor herido frena con cada impacto y el carro sigue a tiro',()=>{
 const g=setup({trafficTime:3}),speeds=[];
 for(let shot=1;shot<=9;shot++){const car=g.s.traffic[0],box=g.e.streetTargets.find(b=>b.vehicle&&Math.abs(b.x+b.w/2-car.x)<2);assert.ok(box,'sigue siendo blanco tras '+(shot-1));box.impact(shot,1,{x:box.x,y:box.y+10,vx:1});M.update(g.s,g.p,g.e,{},.05);const a=g.s.traffic[0].phase;M.update(g.s,g.p,g.e,{},.05);speeds.push(g.s.traffic[0].phase-a);}
 for(let i=1;i<speeds.length;i++)assert.ok(speeds[i]<speeds[i-1]+1e-9,'frena: '+speeds.map(v=>v.toFixed(4)));
});
test('el Titán pierde blindaje una vez, a media vida: descansa menos y marca un punto más',()=>{
 const {s,p,e}=setup({floor:2,started:true,x:350,y:472}),seen=[],rests=[],marks=[];let since=null;s.boss.active=true;Object.assign(s.boss,{stage:2,phase:'robotArrival',age:0,x:800,w:168,h:238,hp:280,maxHp:280});
 for(let i=0;i<60*50;i++){
  e.invincible=9;e.dead=false;e.hp=e.maxHp;if(i===60*22)s.boss.hp=120;
  for(const ev of M.update(s,p,e,{},DT))if(ev.type==='rage')seen.push(i);
  if(s.boss.phase==='missileWarn')marks.push([!!s.boss.rage,s.boss.targets.length]);
  if(s.boss.phase==='recover'){since??=i;}else if(since!==null){rests.push([s.boss.rage,(i-since)*DT]);since=null;}
 }
 assert.equal(seen.length,1);const calm=rests.filter(r=>!r[0]).map(r=>r[1]),mad=rests.filter(r=>r[0]).map(r=>r[1]);
 assert.ok(calm.length&&mad.length&&Math.max(...mad)<Math.min(...calm),JSON.stringify(rests));assert.ok(marks.some(([r,n])=>!r&&n===3)&&marks.some(([r,n])=>r&&n===4));
});
test('dificultad y balance se aplican a los soldados, a los del otro distrito y al jefe en sus dos fases',()=>{
 const {s,p}=setup({floor:0,started:true},1,1);p.x=8250;p.grounded=true;M.interact(s,p);
 const troop=s.enemies[0],waiting=s.crossing.next.enemies[0],before=[troop.maxHp,waiting.maxHp,s.boss.maxHp];troop.hp=troop.maxHp/2;M.rescale(s,2,3);
 assert.ok(Math.abs(troop.maxHp-before[0]*2)<1e-6&&Math.abs(troop.hp-before[0])<1e-6);assert.ok(Math.abs(waiting.maxHp-before[1]*2)<1e-6);assert.ok(Math.abs(s.boss.maxHp-before[2]*3)<1e-6);assert.equal(s.bossDifficulty,3);
 assert.match(fs.readFileSync('new-york-world.js','utf8'),/hp:Boss\.HP\[1\]\*s\.bossDifficulty/,'el Titán también');
});
test('el parte cuenta los cuarenta y cuatro soldados, el tiempo y a quien sigue en pie',()=>{
 const {s,p,e}=setup();M.skipIntro(s,p);s.enemies[0].hp=0;for(let i=0;i<120;i++)M.update(s,p,e,{},DT);
 const t=M.tally(s);assert.deepEqual([t.fallen,t.total,t.starTotal],[1,44,4]);assert.ok(t.seconds>1.5);const back=M.tally(M.create(JSON.parse(JSON.stringify(M.snapshot(s,p)))));assert.equal(back.fallen,1);assert.ok(Math.abs(back.seconds-t.seconds)<.1);
 assert.equal([0,1].flatMap(f=>s.districtLoot[f]).filter(i=>i.type==='star').length,M.STARS);
});
test('la página carga la escena antes del mundo y el dibujo usa las hojas nuevas',()=>{
 const html=fs.readFileSync('level-eight.html','utf8'),at=f=>html.indexOf('src="'+f+'"');
 assert.ok(at('new-york-stage.js')>0&&at('new-york-stage.js')<at('new-york-world.js')&&at('new-york-world.js')<at('new-york-renderer.js')&&at('mouse-aim.js')>at('controls.js')&&at('combat-hud.js')>0&&at('mission-kit.js')<at('level-eight-game.js'));
 const code=fs.readFileSync('new-york-renderer.js','utf8');
 for(const file of ['tropa-marcha-nueva-york','comandante-rendido-2','patrulla-marcha-4','viaducto-metro-4','pilono-plaza','letreros-calle-2']){assert.ok(code.includes(file),file);assert.ok(fs.existsSync('assets/sprites/'+file+'.webp'),file);}
});
