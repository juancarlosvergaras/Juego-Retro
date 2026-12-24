const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const R=require('../puerto'),W=require('../puerto-mundo'),Stage=require('../puerto-stage'),Story=require('../puerto-story'),Campaign=require('../campaign'),Map=require('../mission-map');
const dt=1/60,gap=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
const run=(s,seconds,orders={},each)=>{for(let t=0;t<seconds;t+=dt){R.update(s,{aim:s.cursor,...orders},dt);each?.(s);}return s;};
const aim=(s,p)=>{for(let i=0;i<4;i++){const q=R.screen(s,...p);assert.ok(q,'a la vista');s.cursor={x:q.x,y:q.y};}return s.cursor;};
const quiet=(stop=0,o={})=>{const s=R.create({stop,...o});s.wave=99;s.queue=[];s.enemies=[];s.civils=[];s.items=[];s.rest=99;return s;};
const civil=(s,x,z)=>{const n={id:900+s.civils.length,kind:'oficinista',civil:true,x,y:0,z,state:'hold',mode:'hands',age:0,t:0,seed:1,path:[],sink:0};s.civils.push(n);return n;};

test('cinco escenas de tres posiciones, cada una con sus enemigos y sin saltos entre ellas',()=>{
 assert.equal(R.SCENES.length,5);assert.equal(R.WAVES.length,15);assert.equal(W.STOPS.length,15);
 const foes=scene=>new Set(R.WAVES.slice(scene*3,scene*3+3).flat(2).filter(q=>!q.civil).map(q=>q.k));
 assert.deepEqual([...foes(0)].sort(),['granadero','guardia','jet','soldado']);assert.deepEqual([...foes(1)].sort(),['alien','capitan']);
 assert.deepEqual([...foes(2)].sort(),['electrico','obrero','zombi']);assert.deepEqual([...foes(3)].sort(),['centinela','robot']);assert.equal(foes(4).size,0);
 for(let i=0;i<14;i++){const leg=W.legs[i];assert.ok(gap(leg.at(0).p,W.STOPS[i].p)<.05,'sale de '+i);assert.ok(gap(leg.at(1).p,W.STOPS[i+1].p)<.05,'llega a '+(i+1));
  let last=leg.at(0);for(let u=.004;u<=1;u+=.004){const q=leg.at(u);assert.ok(gap(q.p,last.p)<leg.length*.02+.05,'tramo '+i+' continuo en '+u.toFixed(2));last=q;}}
});
test('en las cuatro primeras escenas hay inocentes y todos los personajes existen',()=>{
 for(let scene=0;scene<4;scene++)assert.ok(R.WAVES.slice(scene*3,scene*3+3).flat(2).some(q=>q.civil),'escena '+scene);
 for(const q of R.WAVES.flat(2))assert.ok(q.civil||R.KINDS[q.k],q.k);
});
test('la cámara camina entre paradas sin tirones',()=>{
 for(let stop=0;stop<14;stop++){const s=quiet(stop);R.walk(s);let last=R.pose(s);for(let t=0;t<R.legTime(stop)-.1;t+=dt){R.update(s,{aim:s.cursor},dt);if(s.phase!=='walk')break;const p=R.pose(s);assert.ok(gap([p.x,p.y,p.z],[last.x,last.y,last.z])<.32,'paso '+stop);last=p;}}
});
test('el disparo va exactamente donde apunta la mira',()=>{
 const s=quiet(0);const n=civil(s,1,-7);aim(s,[n.x,n.y+1.1,n.z]);const r=R.rayAt(s,s.cursor.x,s.cursor.y);assert.equal(R.trace(s,r.o,r.d).ref,n);
});
test('cada inocente cuesta monedas y el quinto termina la partida',()=>{
 const s=quiet(0);for(let i=1;i<=5;i++){s.civils=[];const before=s.coins,n=civil(s,1,-7);aim(s,[n.x,n.y+1.1,n.z]);s.cool=0;s.swap=0;R.update(s,{aim:s.cursor,fire:true,tap:true},dt);
  assert.equal(s.innocent,i);assert.ok(s.coins<before,'multa '+i);assert.equal(s.mode,i<5?'play':'down');for(let k=0;k<30&&i<5;k++)R.update(s,{aim:s.cursor},dt);}
 assert.equal(s.cause,'inocentes');
});
test('cubrirse protege y recarga el arma',()=>{
 const s=quiet(0);s.clips[0]=2;run(s,2,{cover:true});assert.ok(s.cover>.9);assert.equal(s.clips[0],s.guns[0].clip);
 run(s,1);assert.ok(s.cover<.1);
});
test('la partida se gana de principio a fin arrancando las piezas del jefe en orden',()=>{
 assert.deepEqual(R.STAGES.flat().length,8);const s=R.create();s.god=true;let limit=900;const parts=[];
 while(s.mode==='play'&&(limit-=dt)>0){R.update(s,{aim:s.cursor},dt);
  if(s.phase!=='fight')continue;for(const n of s.enemies)if(n.hp>0)R.kill(s,n,{});
  if(R.giantOpen(s))R.strikeGiant(s,3,'head');if(s.boss&&s.boss.rise>=1&&!s.boss.dead){const id=R.STAGES[s.stop-12].find(id=>!s.boss.parts[id].dead);if(id){R.strikeBoss(s,id,3);if(s.boss.parts[id].dead)parts.push(id);}}}
 assert.equal(s.mode,'won');assert.deepEqual(parts,R.STAGES.flat());assert.equal(s.giant,null);assert.equal(R.progress(s),1);
 for(const v of [s.hp,s.score,s.time,s.coins])assert.ok(Number.isFinite(v));
});
test('una pieza del jefe que todavía no toca no recibe daño',()=>{
 const s=R.create({stop:12});s.boss.rise=1;const b=s.boss,before=b.parts.claw.hp;b.move={id:'idle',t:0};b.wait=99;assert.ok(!R.STAGES[0].includes('claw'));
 const q=R.bossPose(s).spots.claw;aim(s,q.slice(0,3));s.wave=99;for(let i=0;i<40;i++)R.update(s,{aim:s.cursor,fire:true,tap:true},dt);assert.equal(b.parts.claw.hp,before);
 R.strikeBoss(s,'cannon',1);assert.ok(b.parts.cannon.hp<b.parts.cannon.max);
});
test('la partida guardada retoma la parada sin perdonar inocentes',()=>{
 const s=R.create({stop:7});s.innocent=3;s.score=4200;const back=R.resume(JSON.parse(JSON.stringify(R.checkpoint(s))));
 assert.equal(back.stop,7);assert.equal(back.innocent,3);assert.equal(back.score,4200);assert.equal(back.hp,100);
 for(const bad of [{},{stop:99},{stop:'x'},{stop:3,innocent:77,reserve:'no'}]){const r=R.resume(bad);assert.ok(r.stop>=0&&r.stop<15&&r.innocent<5&&r.mode==='play');}
});
test('la llave de oro cambia la pistola por láser y el AK por superametralleta',()=>{
 const plain=R.create(),gold=R.create({golden:true});assert.deepEqual(plain.guns.map(g=>g.id),['pistola','ak','escopeta','sabueso']);assert.deepEqual(gold.guns.map(g=>g.id),['laser','super','escopeta','sabueso']);
 for(const i of [0,1])assert.ok(gold.guns[i].dmg/gold.guns[i].rate>plain.guns[i].dmg/plain.guns[i].rate*1.5);
});
test('la llegada es un solo plano y termina donde empieza la partida; el final entrega la llave',()=>{
 for(const [fn,end] of [[Stage.intro,Stage.INTRO],[Stage.ending,Stage.END]]){let last=fn(0).cam;for(let t=1/60;t<=end;t+=1/60){const c=fn(t).cam;assert.ok(gap([c.x,c.y,c.z],[last.x,last.y,last.z])<1.2,'cámara en '+t.toFixed(2));last=c;}assert.ok(fn(end).done);}
 const c=Stage.intro(Stage.INTRO).cam,p=R.pose(R.create());assert.ok(gap([c.x,c.y,c.z],[p.x,p.y,p.z])<.15);
 let seen=false;for(let t=Stage.POP+.1;t<Stage.SHOW[1];t+=.1){const k=Stage.ending(t).key;seen=seen||k.visible;for(const v of k.p)assert.ok(Number.isFinite(v));}assert.ok(seen);
});
test('la historia avisa en orden y no repite identificadores',()=>{
 assert.equal(new Set(Story.beats.map(b=>b.id)).size,Story.beats.length);for(const b of Story.beats){assert.ok(b.who&&b.text.length<150,b.id);if(b.after)assert.ok(Story.beats.some(x=>x.id===b.after));for(const s of [R.create(),R.create({stop:14})])assert.doesNotThrow(()=>b.when(s));}
});
test('el puerto solo se abre con las diez misiones y los otros tres especiales',()=>{
 const all=[1,2,3,4,5,6,7,8,9,10],done={heroUnlocked:true,arsenalUnlocked:true,owned:['cloak']};
 assert.ok(Campaign.everything(all,done));assert.ok(!Campaign.everything(all.slice(1),done));for(const k of ['heroUnlocked','arsenalUnlocked'])assert.ok(!Campaign.everything(all,{...done,[k]:false}));assert.ok(!Campaign.everything(all,{...done,owned:[]}));
 assert.ok(Map.graph().nodes.some(n=>n.id==='puerto'&&n.special));
});
test('la página guarda aparte, entrega la llave y dispara con el mouse o tocando',()=>{
 const game=fs.readFileSync('puerto-game.js','utf8'),html=fs.readFileSync('puerto.html','utf8');
 for(const piece of ['cap-dollar.puerto.v1','unlockAll','ArcadeMouseAim','ArcadeCombatHud','ArcadeMissionResults'])assert.ok(game.includes(piece),piece);
 assert.ok(html.indexOf('arsenal-prize.js')<html.indexOf('arsenal-key.js'));for(const key of ['Space','KeyJ','KeyG','KeyT'])assert.ok(html.includes('data-key="'+key+'"'),key);
});

test('Cap no deja su puesto: solo se corre a los lados, y avanza solo al caer el último enemigo',()=>{
 const s=quiet(0),home=R.pose(s);run(s,1.5,{side:1});assert.ok(s.side>.8);const right=R.pose(s);run(s,3,{side:-1});const left=R.pose(s);
 assert.ok(s.side<-.8);assert.ok(gap([right.x,right.z],[left.x,left.z])<3.2,'nunca pasea por el escenario');assert.equal(s.stop,0);assert.equal(s.phase,'fight');
 run(s,.1,{side:0});s.side=0;s.slide=0;assert.ok(gap([R.pose(s).x,R.pose(s).z],[home.x,home.z])<.4);
 s.rest=0;s.wave=99;run(s,R.legTime(0)+4);assert.equal(s.stop,1,'sigue sin tocar nada');
});
test('las flechas llegan a la misión como mira y el reparto camina de frente',()=>{
 const game=fs.readFileSync('puerto-game.js','utf8');assert.match(game,/reserveKeys\?\.\(\['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'\]\)/);
 const seen=new Set();R.WAVES.forEach((waves,stop)=>waves.forEach((wave,i)=>{if(!wave.some(q=>q.k==='centinela'))return;const s=quiet(stop);s.wave=i;s.rest=0;run(s,12,{cover:true},x=>{for(const n of x.enemies)if(n.kind==='centinela')seen.add(n.anim);});}));assert.ok(seen.size);assert.ok(!seen.has('run')&&!seen.has('side'),[...seen].join());
});
