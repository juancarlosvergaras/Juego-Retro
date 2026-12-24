const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const Stage=require('../mall-stage'),M=require('../mall-world'),P=require('../physics'),C=require('../mission-combat'),Balance=require('../balance');
const DT=1/60;
function setup(saved={},health=1,boss){const s=M.create(saved,health,boss),p=P.createPlayer(),e=C.create({owned:[1,3],selected:3,ammo:{3:50}});p.form='soldier';M.configure(s,p,e);return{s,p,e};}

test('la entrada es un solo plano: ni la cámara ni el cazador dan saltos y acaba donde empieza el juego',()=>{
 const {s,p,e}=setup();let last=null,walked=0;
 while(s.intro<M.INTRO){
  M.update(s,p,e,{},DT);const now={cam:s.camera.x,x:p.x};
  if(last){assert.ok(Math.abs(now.cam-last.cam)<34,'cámara '+s.intro.toFixed(2));assert.ok(Math.abs(now.x-last.x)<8,'cazador '+s.intro.toFixed(2));walked+=Math.abs(now.x-last.x);}
  last=now;
 }
 assert.ok(walked>60,'el cazador entra andando');assert.ok(s.scans[0]>=0,'el arco lo escanea al pasar');
 const cam=s.camera.x,x=p.x;M.update(s,p,e,{},DT);
 assert.ok(Math.abs(s.camera.x-cam)<6&&Math.abs(p.x-x)<3,'el control llega sin corte');assert.ok(p.grounded);
});
test('saltar la entrada deja la partida igual que verla',()=>{
 const seen=setup(),skipped=setup();while(seen.s.intro<M.INTRO)M.update(seen.s,seen.p,seen.e,{},DT);
 M.skipIntro(skipped.s,skipped.p);M.update(skipped.s,skipped.p,skipped.e,{},DT);
 assert.ok(skipped.s.intro>=M.INTRO);assert.ok(Math.abs(skipped.p.x-seen.p.x)<3);assert.ok(Math.abs(skipped.s.camera.x-seen.s.camera.x)<6);
});
test('la salida no corta: el cazador va del combate a la palanca, corre, salta y sube',()=>{
 for(const from of [{x:140,y:472,facing:1},{x:540,y:472,facing:1},{x:880,y:472,facing:-1},{x:420,y:300,facing:1}]){
  let last=Stage.ending(0,from),aboard=false;assert.ok(Math.abs(last.hero.x-from.x)<4&&Math.abs(last.hero.y-from.y)<6,'arranca donde estaba');
  for(let t=DT;t<Stage.ENDING;t+=DT){
   const now=Stage.ending(t,from);
   if(!now.hero.aboard){assert.ok(Math.abs(now.hero.x-last.hero.x)<12&&Math.abs(now.hero.y-last.hero.y)<14,from.x+' '+t.toFixed(2)+' '+JSON.stringify([last.hero.x,now.hero.x]));}
   if(now.heli.visible&&last.heli.visible)assert.ok(Math.hypot(now.heli.x-last.heli.x,now.heli.y-last.heli.y)<16,'helicóptero '+t.toFixed(2));
   if(aboard)assert.ok(now.hero.aboard,'no se baja');aboard=now.hero.aboard;last=now;
  }
  assert.ok(aboard);
  const pull=Stage.ending(Stage.CUES.pull,from).hero;assert.ok(Math.abs(pull.x-Stage.ANTENNA.lever)<40,'baja la palanca junto al pupitre');
  assert.equal(Stage.ending(Stage.CUES.dead+.6,from).signal,0,'la señal muere');assert.equal(Stage.ending(Stage.ENDING,from).done,true);
 }
 assert.ok(Stage.antenna(-1,1)<4&&Stage.antenna(Stage.CUES.dead+1,1)>=6,'la antena emite y después calla');
});
test('las hojas de la misión se leen dentro de sus celdas',()=>{
 for(let t=-1;t<Stage.ENDING;t+=.05){const f=Stage.antenna(t,t+1);assert.ok(Number.isInteger(f)&&f>=0&&f<8,'antena '+t);}
 for(let t=-1;t<4;t+=.05){const f=Stage.arch(t<0?-1:t,t+1);assert.ok(Number.isInteger(f)&&f>=0&&f<8,'arco '+t);}
});
test('el Coloso se agrieta una sola vez, a media vida, y entonces descansa menos',()=>{
 const {s,p,e}=setup({floor:3,checkpoint:3,started:true,x:350,y:472});e.maxHp=e.hp=9999;const seen=[];let rests=[],since=null;
 for(let i=0;i<60*40;i++){
  e.invincible=9;if(i===60*14)s.boss.hp=s.boss.maxHp*.45;
  for(const ev of M.update(s,p,e,{},DT))if(ev.type==='boss'||ev.type==='rage')seen.push(ev.type);
  if(s.boss.phase==='recover'){since??=i;}else if(since!==null){rests.push([s.boss.rage,(i-since)*DT]);since=null;}
 }
 assert.deepEqual(seen,['boss','rage']);
 const calm=rests.filter(r=>!r[0]).map(r=>r[1]),mad=rests.filter(r=>r[0]).map(r=>r[1]).slice(1);
 assert.ok(calm.length&&mad.length&&Math.max(...mad)<Math.min(...calm),JSON.stringify(rests));
});
test('dificultad y balance se aplican a los guardias y al Coloso sin curarlos',()=>{
 const {s}=setup({},1,1);s.enemies[0].hp=s.enemies[0].maxHp/2;const guard=s.enemies[0].maxHp,boss=s.boss.maxHp;
 M.rescale(s,2,3);
 assert.ok(Math.abs(s.enemies[0].maxHp-guard*2)<1e-6&&Math.abs(s.enemies[0].hp-guard)<1e-6,'conserva el daño recibido');
 assert.ok(Math.abs(s.boss.maxHp-boss*3)<1e-6);M.rescale(s,1,1);assert.ok(Math.abs(s.enemies[0].maxHp-guard)<1e-6&&Math.abs(s.boss.maxHp-boss)<1e-6);
});
test('el parte cuenta las tres plantas y sobrevive al guardado',()=>{
 const {s,p,e}=setup();M.skipIntro(s,p);for(let i=0;i<120;i++)M.update(s,p,e,{},DT);
 const t=M.tally(s);assert.ok(t.total>=12&&t.fallen===0&&t.starTotal===3&&t.seconds>1.5,JSON.stringify(t));
 const back=M.tally(M.create(JSON.parse(JSON.stringify(M.snapshot(s,p)))));assert.equal(back.total,t.total);assert.ok(Math.abs(back.seconds-t.seconds)<.1);
});
test('la página carga la escena antes del mundo y el dibujo usa las hojas nuevas',()=>{
 const html=fs.readFileSync('level-six.html','utf8'),at=f=>html.indexOf('src="'+f+'"');
 assert.ok(at('mall-stage.js')>0&&at('mall-stage.js')<at('mall-world.js')&&at('mall-world.js')<at('mall-renderer.js'));
 for(const other of ['level-seven.html','level-eight.html'])assert.ok(!/src="(mall|sea|road)-/.test(fs.readFileSync(other,'utf8')),other+' no carga motores que no usa');
 const code=fs.readFileSync('mall-renderer.js','utf8');
 for(const file of ['antena-consorcio-8','arco-seguridad-8','vitrina-lote-09','coloso-agrietado','helicoptero-piezas-v1']){assert.ok(code.includes(file),file);assert.ok(fs.existsSync('assets/sprites/'+file+'.webp'),file);}
});
test('reanudar la salida retoma la escena con los pies en el suelo y la piedra agrietada',()=>{
 const {s,p,e}=setup({floor:3,checkpoint:3,started:true,x:420,y:180,ending:true});
 assert.equal(p.y,Stage.FLOOR);assert.equal(s.boss.rage,true);assert.deepEqual(s.exit,{x:420,y:Stage.FLOOR,facing:1});
 M.update(s,p,e,{},DT);assert.ok(s.ending>0&&s.ending<.1);
});
