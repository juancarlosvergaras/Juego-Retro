const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const Stage=require('../space-stage'),S=require('../space-world'),P=require('../physics'),C=require('../mission-combat');
const DT=1/60;
function setup(saved={},health=1,boss){const s=S.create(saved,health,boss),p=P.createPlayer(),e=C.create({owned:[1,3],selected:3,ammo:{3:50}});p.form='soldier';S.configure(s,p,e);return{s,p,e};}

test('la llegada es un solo plano y el control empieza donde acaba',()=>{
 const {s,p,e}=setup();let last=null;
 while(s.intro<S.INTRO){
  S.update(s,p,e,{},DT);const now={cam:s.camera.x,y:p.y,heli:Stage.intro(s.intro,s.x).heli};
  if(last){assert.ok(Math.abs(now.cam-last.cam)<14,'cámara '+s.intro.toFixed(2));assert.ok(Math.abs(now.y-last.y)<12,'cazador '+s.intro.toFixed(2));
   if(now.heli.visible&&last.heli.visible)assert.ok(Math.hypot(now.heli.x-last.heli.x,now.heli.y-last.heli.y)<24,'helicóptero '+s.intro.toFixed(2));}
  last=now;
 }
 assert.equal(p.y,Stage.FLOOR);assert.ok(p.grounded);assert.equal(Stage.intro(S.INTRO,140).heli.visible,false,'el helicóptero ya salió del cuadro');
 const cam=s.camera.x,x=p.x;S.update(s,p,e,{},DT);assert.ok(Math.abs(s.camera.x-cam)<6&&Math.abs(p.x-x)<3,'sin corte');
});
test('saltar la llegada deja la partida igual que verla',()=>{
 const seen=setup(),skipped=setup();while(seen.s.intro<S.INTRO)S.update(seen.s,seen.p,seen.e,{},DT);
 S.skipIntro(skipped.s,skipped.p);S.update(skipped.s,skipped.p,skipped.e,{},DT);
 assert.ok(skipped.s.intro>=S.INTRO);assert.ok(Math.abs(skipped.p.x-seen.p.x)<3&&skipped.p.y===seen.p.y);assert.ok(Math.abs(skipped.s.camera.x-seen.s.camera.x)<6);
});
test('la esclusa cruza sin fundido: cierra, recorre el mamparo y abre, y cambia de sala con las hojas cerradas',()=>{
 let last=Stage.crossing(0);
 for(let t=DT;t<=Stage.TRAVEL;t+=DT){const now=Stage.crossing(t);assert.ok(now.pan>=last.pan&&(now.pan-last.pan)*960<30,'paneo '+t.toFixed(2));last=now;}
 const mid=Stage.crossing(Stage.SWITCH);assert.ok(mid.exit<.01&&mid.entry<.01&&mid.pan>.3&&mid.pan<.7);assert.equal(last.pan,1);assert.equal(last.entry,1);
 const {s,p,e}=setup({floor:0,started:true});p.x=S.widths[0]-155;p.grounded=true;const old=s.enemies;assert.equal(S.interact(s,p),'airlock');
 const next=s.crossing.next;assert.ok(next.length>0);while(s.floor===0)S.update(s,p,e,{},DT);
 assert.equal(s.enemies,next,'la tripulación que ya se veía es la que espera');assert.equal(s.crossing.enemies,old);assert.equal(p.x,140);
});
test('la salida no corta: del combate al haz, por la escotilla, a la cubierta y al helicóptero',()=>{
 for(const from of [{x:140,y:472,facing:1},{x:540,y:472,facing:1},{x:900,y:472,facing:-1},{x:420,y:300,facing:1}]){
  let last=Stage.ending(0,from),aboard=false;assert.ok(Math.abs(last.hero.x-from.x)<4&&Math.abs(last.hero.y-from.y)<6,'arranca donde estaba');
  for(let t=DT;t<Stage.ENDING;t+=DT){
   const now=Stage.ending(t,from),step=Math.hypot(now.hero.x-last.hero.x,now.hero.y-last.hero.y);
   assert.ok(step<14,from.x+' '+t.toFixed(2)+' '+step.toFixed(1));assert.ok(Math.abs(now.camera.y-last.camera.y)<9,'cámara '+t.toFixed(2));
   if(now.heli.visible&&last.heli.visible)assert.ok(Math.hypot(now.heli.x-last.heli.x,now.heli.y-last.heli.y)<16,'helicóptero '+t.toFixed(2));
   // Mientras se le ve, el cazador no se sale del encuadre.
   if(t<Stage.CUES.away){const y=now.hero.y-now.camera.y;assert.ok(y>120&&y<=480,'encuadre '+t.toFixed(2)+' '+y.toFixed(0));}
   if(aboard)assert.ok(now.hero.aboard,'no se baja');aboard=now.hero.aboard;last=now;
  }
  assert.ok(aboard);const C=Stage.CUES;
  assert.ok(Math.abs(Stage.ending(C.lift,from).hero.x-Stage.HATCH.x)<3,'sube por la escotilla');assert.equal(Stage.ending(C.lift,from).hatch,1,'la escotilla ya está abierta');
  assert.equal(Stage.ending(C.fail+1.4,from).power,0);assert.equal(Stage.ending(C.off+.6,from).beam,0);assert.equal(Stage.ending(Stage.ENDING,from).done,true);
 }
});
test('el Soberano se enciende una sola vez, a media vida, y entonces descansa menos y marca un punto más',()=>{
 const {s,p,e}=setup({floor:2,checkpoint:2,started:true,x:350,y:472});e.maxHp=e.hp=9999;const seen=[],rests=[],pods=[];let since=null;
 for(let i=0;i<60*60;i++){
  e.invincible=9;if(i===60*22)s.boss.hp=s.boss.maxHp*.45;
  for(const ev of S.update(s,p,e,{},DT))if(ev.type==='boss'||ev.type==='rage')seen.push(ev.type);
  if(s.boss.phase==='podsWarn')pods.push([!!s.boss.rage,s.boss.targets.length]);
  if(s.boss.phase==='recover'){since??=i;}else if(since!==null){rests.push([s.boss.rage,(i-since)*DT]);since=null;}
 }
 assert.deepEqual(seen,['boss','rage']);
 const calm=rests.filter(r=>!r[0]).map(r=>r[1]),mad=rests.filter(r=>r[0]).map(r=>r[1]);
 assert.ok(calm.length&&mad.length&&Math.max(...mad)<Math.min(...calm),JSON.stringify(rests));
 assert.ok(pods.some(([rage,n])=>!rage&&n===3)&&pods.some(([rage,n])=>rage&&n===4));
});
test('dificultad y balance se aplican a la tripulación, a la que espera al otro lado y al Soberano',()=>{
 const {s,p}=setup({floor:0,started:true},1,1);p.x=S.widths[0]-155;p.grounded=true;S.interact(s,p);
 const crew=s.enemies[0],waiting=s.crossing.next[0],before=[crew.maxHp,waiting.maxHp,s.boss.maxHp];crew.hp=crew.maxHp/2;S.rescale(s,2,3);
 assert.ok(Math.abs(crew.maxHp-before[0]*2)<1e-6&&Math.abs(crew.hp-before[0])<1e-6,'conserva el daño recibido');
 assert.ok(Math.abs(waiting.maxHp-before[1]*2)<1e-6);assert.ok(Math.abs(s.boss.maxHp-before[2]*3)<1e-6);
});
test('el parte cuenta toda la tripulación y sobrevive al guardado',()=>{
 const {s,p,e}=setup();S.skipIntro(s,p);s.enemies[0].hp=0;for(let i=0;i<120;i++)S.update(s,p,e,{},DT);
 const t=S.tally(s);assert.deepEqual([t.fallen,t.total,t.starTotal],[1,42,3]);assert.ok(t.seconds>1.5);
 const back=S.tally(S.create(JSON.parse(JSON.stringify(S.snapshot(s,p)))));assert.equal(back.fallen,1);assert.ok(Math.abs(back.seconds-t.seconds)<.1);
 const stars=[0,1].flatMap(floor=>S.pickups({floor,supplySlots:s.supplySlots}).filter(i=>i.type==='star'));assert.equal(stars.length,S.STARS);
});
test('reanudar la salida retoma la escena con los pies en el suelo y el Soberano encendido',()=>{
 const {s,p,e}=setup({floor:2,checkpoint:2,started:true,x:420,y:180,ending:true});
 assert.equal(p.y,Stage.FLOOR);assert.equal(s.boss.rage,true);assert.equal(s.exit.x,420);S.update(s,p,e,{},DT);assert.ok(s.ending>0&&s.ending<.1);
});
test('ninguna página carga un motor sin la escena de la que depende',()=>{
 for(const page of fs.readdirSync('.').filter(f=>f.endsWith('.html'))){
  const html=fs.readFileSync(page,'utf8'),at=f=>html.indexOf('src="'+f+'"');
  for(const [engine,stage]of [['space-world.js','space-stage.js'],['mall-world.js','mall-stage.js'],['sea-war.js','sea-stage.js'],['new-york-world.js','new-york-stage.js']])if(at(engine)>=0)assert.ok(at(stage)>=0&&at(stage)<at(engine),page+': '+engine+' necesita '+stage);
 }
});
test('la página carga la escena antes del mundo y el dibujo usa las hojas nuevas',()=>{
 const html=fs.readFileSync('level-seven.html','utf8'),at=f=>html.indexOf('src="'+f+'"');
 assert.ok(at('space-stage.js')>0&&at('space-stage.js')<at('space-world.js')&&at('space-world.js')<at('space-renderer.js')&&at('sovereign-animation.js')<at('space-renderer.js'));
 const code=fs.readFileSync('space-renderer.js','utf8');
 for(const file of ['tanques-lote-09','mamparo-nave-4','escotilla-casco-4','helicoptero-piezas-v1']){assert.ok(code.includes(file),file);assert.ok(fs.existsSync('assets/sprites/'+file+'.webp'),file);}
});
