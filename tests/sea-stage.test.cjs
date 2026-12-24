// Escenas de la misión 5 en un solo plano: ninguna da saltos y todas empalman con el juego.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const Stage=require('../sea-stage'),S=require('../sea-war'),P=require('../physics'),E=require('../mission-combat'),A=require('../arsenal');
const step=1/60;
function game(saved={},form='soldier'){const s=S.create(saved),p=Object.assign(P.createPlayer(),{form,x:s.x,y:s.inside?S.FLOOR:s.y,facing:1,maxJumps:2,tankUnlocked:true}),e=E.create(A.createInventory());e.invincible=999;return{s,p,e};}
function tick(g,t,input={}){const out=[];for(let i=0;i<Math.ceil(t*120);i++)out.push(...S.update(g.s,g.p,g.e,input,1/120));return out;}

test('la zambullida es continua y termina en el punto exacto donde empieza el control',()=>{
 const p={x:180,y:300};let last=Stage.intro(.4,p);
 for(let t=.4+step;t<=Stage.INTRO;t+=step){const now=Stage.intro(t,p);assert.ok(Math.hypot(now.x-last.x,now.y-last.y)<14,'salto en '+t.toFixed(2));assert.ok(Math.abs(now.pitch-last.pitch)<.09);assert.ok(now.morph>=last.morph-1e-9&&now.morph<=1);last=now;}
 const end=Stage.intro(Stage.INTRO,p);assert.ok(Math.hypot(end.x-180,end.y-300)<1);assert.ok(Math.abs(end.pitch)<.02);assert.equal(end.morph,1);assert.ok(end.bars<.02,'las franjas ya se han ido');
});
test('la esclusa cambia de escenario con el iris cerrado y devuelve el control en seco',()=>{
 const from={x:11220,y:2900};let last=Stage.airlock(0,from);
 for(let t=step;t<Stage.SEAL;t+=step){const now=Stage.airlock(t,from);assert.equal(now.inside,false);assert.ok(Math.hypot(now.x-last.x,now.y-last.y)<8);assert.ok(Math.abs(now.iris-last.iris)<.12);last=now;}
 assert.ok(Stage.airlock(Stage.SEAL-.01,from).iris<.03&&Stage.airlock(Stage.SEAL+.01,from).iris<.03,'el cambio no se ve');
 const end=Stage.airlock(Stage.AIRLOCK,from);assert.ok(end.inside&&end.iris===1&&end.water<.01&&end.bars<.02);
});
test('la salida enlaza caída, caja, suero y huida a nado sin un solo corte',()=>{
 for(const x of [90,480,870]){const from={x,facing:1,form:'soldier'};let last=Stage.ending(0,from);assert.ok(Math.abs(last.hero.x-x)<1);
  for(let t=step;t<Stage.ENDING;t+=step){const now=Stage.ending(t,from);if(now.hero.visible&&last.hero.visible)assert.ok(Math.hypot(now.hero.x-last.hero.x,now.hero.y-last.hero.y)<12,x+' salto en '+t.toFixed(2));assert.ok(now.water>=last.water-1e-6,'el agua solo sube');assert.ok(now.water-last.water<8);last=now;}
  assert.equal(Stage.ending(Stage.CUES.changed+.2,from).hero.form,'fighter');assert.ok(Stage.ending(Stage.ENDING-.02,from).dark>.95);
 }
});
test('las tres escenas se pueden saltar y dejan la partida en su sitio',()=>{
 const g=game();S.skipIntro(g.s);tick(g,.1);assert.ok(g.s.intro>=S.INTRO);
 g.s.checkpoint=2;g.p.x=S.WIDTH-300;g.p.y=S.HEIGHT-300;tick(g,.05);assert.ok(g.s.airlock>=0);S.skipAirlock(g.s);tick(g,.1);
 assert.equal(g.s.inside,true);assert.equal(g.s.airlock,-1);assert.equal(g.p.y,S.FLOOR);assert.equal(g.s.boss.active,true);
});
test('el balance del desarrollador y la dificultad llegan a los enemigos y al Capitán',()=>{
 const base=S.create(),hard=S.create({},2,3);assert.equal(hard.enemies[0].maxHp,base.enemies[0].maxHp*2);assert.equal(hard.boss.maxHp,base.boss.maxHp*3);
 base.boss.hp=base.boss.maxHp/2;S.rescale(base,2,3);assert.equal(base.boss.maxHp,hard.boss.maxHp);assert.equal(base.boss.hp,base.boss.maxHp/2,'conserva la proporción de vida');
 const war=fs.readFileSync(require.resolve('../sea-war.js'),'utf8');for(const id of ['enemies.bullet','enemies.speed','enemies.reload','bosses.speed','bosses.reload'])assert.ok(war.includes("tune('"+id+"')"),id);
});
test('el daño dice de dónde vino y el Capitán se enfurece una sola vez a media vida',()=>{
 const g=game({started:true,inside:true});tick(g,1.5);g.e.invincible=0;g.p.respawnProtection=0;g.s.hitWait=0;
 g.s.bullets.push({enemy:true,x:g.p.x+20,y:g.p.y-24,vx:-300,vy:0,life:2,damage:1,r:4,slot:3});tick(g,.2);assert.ok(g.p.hitDirection!==undefined&&g.p.hitDirection!==null);
 g.e.invincible=99;g.s.boss.hp=g.s.boss.maxHp*.5;const events=tick(g,1);assert.equal(events.filter(e=>e.type==='rage').length,1);assert.equal(tick(g,2).filter(e=>e.type==='rage').length,0);
});
test('cada ataque del Capitán avisa con texto de cómo esquivarlo',()=>{
 const g=game({started:true,inside:true});g.e.invincible=999;const seen=new Set();
 for(const x of [180,420,700,860,300]){g.p.x=x;for(const e of tick(g,4))if(e.type==='warning')seen.add(e.text);}
 assert.ok(seen.size>=2);for(const text of seen)assert.match(text,/^¡.+!/);
});
test('los indicadores nombran a los habitantes del abismo y el Capitán tiene retrato',()=>{
 const hud=fs.readFileSync(require.resolve('../combat-hud.js'),'utf8');for(const [k,v] of [['diver','Buzo'],['sub','Minisubmarino'],['shark','Tiburón'],['squid','Calamar']])assert.ok(hud.includes(k+":'"+v+"'"),k);
 const Kit=require('../pixel-kit');assert.equal(Kit.faceFor('CAPITÁN DEL ABISMO'),'capitan');
 for(const file of ['esclusa-abismo-8.webp','cajas-consorcio-v1.webp','retratos-radio-v2.webp'])assert.ok(fs.existsSync(__dirname+'/../assets/sprites/'+file),file);
});
