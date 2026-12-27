const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const R=require('../fuga'),Route=require('../fuga-route'),Combat=require('../fuga-combat'),Stage=require('../fuga-stage'),Story=require('../fuga-story'),Kit=require('../pixel-kit');
const dt=1/120,race=(stage=1)=>{const s=R.resume({version:1,stage,time:0,score:0,gap:200});s.cars=[];return s;};
const near=(a,b,limit,what)=>assert.ok(Math.abs(a-b)<=limit,what+': '+a+' → '+b);

test('los escenarios se funden: ni el cielo ni el suelo ni la costa cambian de golpe en toda la ruta',()=>{
 let last=null;for(let z=0;z<=Route.finish;z+=2){const t=Route.tone(z),now=[t.sun,t.light,t.warm/100,...t.haze.map(v=>v/255)];
  if(last)now.forEach((v,i)=>near(last[i],v,.05,'tono '+i+' en '+z));last=now;}
 for(let i=1;i<Route.sectors.length;i++)assert.ok(Route.sectors[i].name!==Route.sectors[i-1].name);
});
test('la llegada es continua y entrega el volante en el punto y la velocidad de la partida',()=>{
 let last=Stage.intro(0);for(let t=1/60;t<=Stage.INTRO+.02;t+=1/60){const v=Stage.intro(t);
  near(last.car.z,v.car.z,1.2,'coche');near(last.car.x,v.car.x,.12,'carril');near(last.view.z,v.view.z,3.2,'cámara');near(last.view.x,v.view.x,.12,'cámara lateral');near(last.view.horizon,v.view.horizon,.6,'horizonte');near(last.boss.z,v.boss.z,1.3,'coupé');last=v;}
 const s=R.create();Stage.applyIntro(s,0);Stage.handOver(s);
 assert.equal(s.mode,'race');assert.equal(s.speed,Stage.CRUISE);assert.equal(s.view,null);near(s.z,0,1e-6,'salida');near(s.x,0,1e-6,'centro');assert.ok(s.boss.z-s.z>100);
});
test('Cap está fuera hasta que salta dentro, y el coche no se mueve sin él',()=>{
 for(let t=0;t<Stage.HOP[1]-.01;t+=.05){const v=Stage.intro(t);assert.ok(v.hero.visible);assert.equal(v.car.speed,0);}
 assert.equal(Stage.intro(Stage.HOP[1]).hero.visible,false);assert.ok(Stage.GO>Stage.HOP[1]);
});
test('el final frena los dos coches sin saltos desde cualquier velocidad y termina detrás del coupé',()=>{
 for(const [speed,gap] of [[45,8],[83,22],[99,34]]){
  const s=race(4);s.z=21000;s.speed=speed;s.boss.z=s.z+gap;s.boss.speed=speed;const q=Stage.beginEnding(s),end=Stage.cues(q).end;
  let last=Stage.ending(0,q);near(last.car.z,21000,1e-6,'arranque');near(last.car.speed,speed,1,'velocidad');
  for(let t=1/60;t<=end;t+=1/60){const v=Stage.ending(t,q);
   assert.ok(v.car.z>=last.car.z-1e-6&&v.boss.z>=last.boss.z-1e-6,'nadie retrocede');near(last.car.z,v.car.z,2.2,'coche');near(last.view.z,v.view.z,2.4,'cámara');near(last.view.x,v.view.x,.2,'cámara lateral');last=v;}
  assert.equal(last.car.speed,0);assert.ok(last.car.z<last.boss.z);assert.ok(Stage.ending(end,q).done);
 }
});
test('la conversación del muelle cabe entera antes del fundido',()=>{
 const s=race(4);const q=Stage.beginEnding(s),c=Stage.cues(q),talk=Story.beats.filter(b=>['out','weigh','name','blank'].includes(b.id));assert.equal(talk.length,4);
 const spent=talk.reduce((sum,b)=>sum+.6+Math.max(4,2.2+b.text.length*.055),0);assert.ok(.9+spent<c.end-c.halt,'faltan '+(spent-(c.end-c.halt)));
});
test('el coche roza la valla con chispas, no la monta ni atraviesa las farolas',()=>{
 const s=race(5);s.z=24200;s.boss.z=s.z+200;let sparks=0;for(let i=0;i<360;i++){R.update(s,{gas:true,right:true},dt);s.hp=100;sparks+=s.events.includes('scrape');assert.ok(s.x<=5.701);}
 assert.ok(Route.rail(24300,1));assert.ok(sparks>0);R.update(s,{gas:true},dt);for(let i=0;i<120;i++)R.update(s,{left:true},dt);assert.ok(s.x<5);
});
test('cada coche pasa por todos los estados de daño antes de romperse',()=>{
 const s=race(1);s.boss.z=s.z+350;const n=Combat.spawn?Combat.spawn(s,'sedan',{z:s.z+26,x:0}):null;
 const unit=n||{hp:10,maxHp:10};const seen=new Set();for(let hp=unit.maxHp;hp>0;hp-=unit.maxHp/20){seen.add(Combat.stageOf({...unit,hp}));}
 assert.deepEqual([...seen].sort(),[...Array(seen.size).keys()].map(i=>i+Math.min(...seen)));assert.ok(seen.size>=3);
});
test('el camuflaje, las minas y el fuego llegan por fases, y el coupé no se puede saltar ninguna',()=>{
 const s=race(5);s.z=24100;s.boss.z=s.z+90;s.speed=80;s.boss.speed=80;const phases=[];
 for(let i=0;i<120*90&&s.mode==='race';i++){s.hp=100;const threat=x=>s.hazards.some(h=>h.z>s.z&&h.z-s.z<60&&Math.abs(h.x-x)<2.2),want=[-3.4,0,3.4].find(x=>!threat(x))??0,dx=want-s.x-s.vx*.11;
  R.update(s,{gas:true,fire:true,special:true,left:dx<-.18,right:dx>.18},dt);if(s.duel&&phases.at(-1)!==s.phase)phases.push(s.phase);}
 assert.equal(s.mode,'caught');assert.deepEqual(phases,[1,2,3]);
});
test('Fuga carga sus módulos una sola vez y en orden, y su historia usa el reparto del juego',()=>{
 const html=fs.readFileSync('fuga.html','utf8'),at=f=>{const tag='<script src="'+f+'"></script>',i=html.indexOf(tag);assert.ok(i>0,f);assert.equal(html.indexOf(tag,i+1),-1,f);return i;};
 const chain=['delta-stage.js','oil-rig.js','fuga-route.js','fuga-combat.js','fuga.js','fuga-art.js','fuga-light.js','fuga-renderer.js','fuga-stage.js','fuga-game.js'];for(let i=1;i<chain.length;i++)assert.ok(at(chain[i-1])<at(chain[i]),chain[i]);
 for(const f of ['fuga-scenes.js','fuga-story.js','vehicle-hud.js','mouse-aim.js','combat-hud.js','mission-kit.js'])assert.ok(at(f)<at('fuga-game.js'),f);
 const ids=new Set(Story.beats.map(b=>b.id));assert.equal(ids.size,Story.beats.length);for(const b of Story.beats)if(b.after)assert.ok(ids.has(b.after),b.after);
 for(const b of Story.beats)if(!/CAP/.test(b.who))assert.ok(Kit.faceFor(b.who),b.who);assert.equal(Story.briefing.length,4);
 for(const f of Object.values(Stage.paths))assert.ok(fs.existsSync(f),f);
});

test('el interior del túnel nunca se pinta por delante de su boca',()=>{
 const code=fs.readFileSync('fuga-renderer.js','utf8'),stop=code.match(/stop=(Math\.min\(roof\.to,.*?\)\)),shown/)[1];
 const at=new Function('roof','here','inside','return '+stop);
 for(const roof of Route.tunnels)for(let here=roof.from-560;here<roof.to;here+=7){const inside=here>roof.from-8,v=at(roof,here,inside);assert.ok(v>roof.from,'a '+(roof.from-here)+' m');assert.ok(v<=roof.to);}
});
test('el módulo va siempre en la mano de alguien y nadie desaparece en el final',()=>{
 const s=race(5),q=Stage.beginEnding(s),c=Stage.cues(q);let holders=new Set(),last=null;
 for(let t=0;t<c.end;t+=1/60){const v=Stage.ending(t,q);
  if(t>c.walk)assert.ok(v.hero.visible,'Cap sigue ahí');if(t>c.out)assert.ok(v.clerk.visible);
  assert.ok(!(v.hero.cloak>0),'nadie se borra');
  if(v.module.visible){assert.ok(['clerk','hero'].includes(v.module.by));holders.add(v.module.by);if(last&&last!==v.module.by)assert.equal(v.module.by,'hero','solo pasa de uno a otro una vez');last=v.module.by;
   const who=v[v.module.by];assert.ok(Math.abs(v.clerk.x-v.hero.x)<2.6||v.module.by==='clerk','manos juntas al entregarlo');assert.ok(who);}
 }
 assert.deepEqual([...holders],['clerk','hero']);
});
test('el helicóptero de Vega y el Tábano no comparten nombre de dibujo',()=>{
 const code=fs.readFileSync('fuga-renderer.js','utf8');for(const id of Object.keys(Stage.paths))assert.ok(!new RegExp('[{,\\s]'+id+":'assets").test(code),id);
});
