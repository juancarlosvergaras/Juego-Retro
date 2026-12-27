const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const Q=require('../quimera'),read=file=>fs.readFileSync(file,'utf8'),dt=1/120;
function arena(kinds=['knife'],gap=40){
 const s=Q.create(),p=s.player;s.locked=true;s.arenaLeft=60;s.cam=80;s.age=5;p.x=420;p.y=370;s.pending=[{i:0,at:999}];s.fixtures=[];s.barrels=[];s.supplies=[];
 kinds.forEach((kind,i)=>{const hp=Q.foes[kind].hp;s.enemies.push({kind,id:i+1,x:p.x+gap+i*46,y:p.y,z:0,vz:0,face:-1,hp,maxHp:hp,act:'idle',age:0,cool:9,wind:0,strike:0,stun:0,turn:0,dash:0,stride:0,gaitWeight:0,recoil:0,fall:0,hitUntil:0,hoverAge:0,move:'jab'});});
 return s;
}
const run=(s,frames,input={})=>{const events=[];for(let i=0;i<frames;i++)events.push(...Q.update(s,input,dt));return events;};
const place=(s,kind,x,y=370)=>{const f={id:900+s.fixtures.length,kind,wave:0,x,y,lane:y,hp:Q.fixtures[kind].hp,hitAt:-10,brokenAt:null,dir:1,roll:null,struck:null};s.fixtures.push(f);return f;};

test('agarrar, rodillazo y lanzamiento: el cuerpo vuela y tumba a los demás',()=>{
 const s=arena(['knife','batter'],34),p=s.player,n=s.enemies[0],other=s.enemies[1];n.stun=.5;other.x=p.x+150;
 Q.update(s,{pickup:true},dt);assert.equal(p.grab.n,n);assert.equal(n.held,true);
 Q.update(s,{attack:'jab'},dt);const life=n.hp;run(s,60);assert.ok(n.hp<life);assert.ok(p.grab,'sigue sujeto tras un rodillazo');
 Q.update(s,{attack:'kick'},dt);const events=run(s,90);
 assert.ok(events.includes('throw'));assert.equal(p.grab,null);assert.ok(other.hp<other.maxHp,'el lanzado golpea al de detrás');
});
test('los jefes no se dejan agarrar y un autómata solo aturdido',()=>{
 for(const kind of ['blackWolf','gunner','scientist','lizard'])assert.equal(Q.grabbable(arena([kind],30)),null,kind);
 const s=arena(['robot'],30);assert.equal(Q.grabbable(s),null);s.enemies[0].stun=.5;assert.equal(Q.grabbable(s),s.enemies[0]);
});
test('el gancho levanta al rival y se le puede rematar en el aire',()=>{
 const s=arena(['warden'],34),n=s.enemies[0];Q.update(s,{attack:'uppercut'},dt);let top=0;
 for(let i=0;i<70;i++){Q.update(s,{},dt);top=Math.max(top,n.z);}
 assert.ok(top>25);
});
test('cubrirse justo a tiempo desarma al atacante, llena la furia y no cuesta vida',()=>{
 const s=arena(['knife'],36),p=s.player,n=s.enemies[0];n.wind=.1;n.move='jab';
 run(s,6);const events=run(s,16,{guard:true});assert.ok(events.includes('parry'));assert.equal(p.hp,100);assert.ok(p.fury>=18);assert.ok(n.stun>.5);
});
test('el torbellino gasta furia y golpea a los dos lados',()=>{
 const s=arena(['knife','batter'],40),p=s.player;s.enemies[1].x=p.x-40;
 Q.update(s,{special:true},dt);assert.equal(p.attack,null,'sin furia no sale');
 p.fury=60;run(s,1,{special:true});assert.equal(p.attack.name,'whirl');assert.equal(p.fury,60-Q.WHIRL);run(s,80);assert.ok(s.enemies.every(n=>n.hp<n.maxHp));
});
test('rodar esquiva los disparos',()=>{
 const s=arena([]),p=s.player;Q.update(s,{dodge:true,left:true},dt);assert.ok(p.roll);
 s.shots.push({kind:'shoot',x:p.x-4,y:p.y,dir:1,age:0,damage:9});run(s,4);assert.equal(p.hp,100);
});
test('nunca atacan más de dos a la vez en dificultad normal',()=>{
 const s=arena(['knife','batter','infected','knife'],60);s.enemies.forEach((n,i)=>{n.cool=0;n.x=420+(i%2?-1:1)*(50+i*12);});
 for(let i=0;i<600;i++){Q.update(s,{guard:true},dt);s.player.hp=100;assert.ok(s.enemies.filter(n=>n.wind>0||n.strike>0).length<=Q.heat(s.wave).attackers);}
 assert.deepEqual([0,5,12].map(w=>Q.heat(w).attackers),[2,3,3]);assert.ok(Q.heat(0).crowd<Q.heat(5).crowd&&Q.heat(5).crowd<Q.heat(12).crowd);
});
test('los jefes cambian de fase a media vida con un aviso',()=>{
 for(const kind of ['blackWolf','gunner','lizard']){
  const s=arena([kind],40),n=s.enemies[0];n.hp=Math.floor(n.maxHp*.5)+1;n.overheat=n.kind==='gunner'?1:0;
  const events=run(s,1,{attack:'uppercut'}).concat(run(s,50));assert.ok(events.includes('phase'),kind);assert.equal(n.phase,2);assert.ok(n.howl>0);
 }
});
test('dificultad y equipo reescalan a los rivales vivos sin curarlos',()=>{
 const s=arena(['warden']),n=s.enemies[0];n.hp=n.maxHp/2;const ratio=n.hp/n.maxHp;
 Q.rescale(s,{...s.level,damage:2,enemyHealth:2,health:2},s.kit);assert.ok(Math.abs(n.hp/n.maxHp-ratio)<.05);
});

test('cada mueble pasa por entero, dañado y roto y da sus puntos una sola vez',()=>{
 assert.equal(Object.keys(Q.fixtures).length,7);
 for(const [kind,spec] of Object.entries(Q.fixtures)){
  const s=arena([]),p=s.player,f=place(s,kind,p.x+40),seen=new Set([Q.fixtureStage(f)]);
  // Golpes cortos: solo la patada y los choques echan a rodar la barrica.
  for(let i=0;i<60&&f.hp>0;i++){Q.update(s,{attack:'jab'},dt);run(s,70);seen.add(Q.fixtureStage(f));}
  assert.deepEqual([...seen],[0,1,2],kind);const total=s.score;assert.equal(s.wrecked,1);assert.ok(total>=spec.score);
  Q.update(s,{attack:'jab'},dt);run(s,60);assert.equal(s.wrecked,1);assert.equal(s.score,total);assert.equal(s.food.some(d=>d.amount),!!spec.food,kind);
 }
});
test('la patada echa a rodar la barrica y arrolla a los rivales',()=>{
 const s=arena(['knife','batter'],150),p=s.player,f=place(s,'cask',p.x+45);
 Q.update(s,{attack:'kick'},dt);const events=run(s,40);assert.ok(events.includes('roll'));const from=f.x;run(s,60);assert.ok(f.x>from);
 assert.ok(s.enemies.every(n=>n.hp<n.maxHp));run(s,140);assert.equal(f.hp,0);assert.equal(f.roll,null);
});
test('hidrante, generador y tanque castigan a los rivales y nunca a Cap',()=>{
 for(const kind of ['hydrant','generator','tank']){
  const s=arena(['warden'],70),p=s.player,f=place(s,kind,p.x+45),n=s.enemies[0];f.hp=1;Q.update(s,{attack:'jab'},dt);run(s,60);
  assert.equal(f.hp,0);assert.ok(n.hp<n.maxHp,kind);assert.equal(p.hp,100,kind);
 }
});
test('explosiones, contenedores y cuerpos lanzados también rompen los muebles',()=>{
 const s=arena([]),f=place(s,'vending',500);s.barrels=[{id:0,x:470,y:370,hp:1,burst:false,fuse:0,hitAt:-10}];s.player.x=430;s.player.immune=9;
 Q.update(s,{attack:'jab'},dt);run(s,Q.FUSE*120-20);assert.ok(f.hp>0,'aún no ha estallado');run(s,60);assert.equal(f.hp,0);
});
test('lo roto sigue roto al reanudar y todos los muebles caben en su encuentro',()=>{
 const s=Q.create();s.fixtures[3].hp=0;s.locked=true;s.wave=1;s.arenaLeft=440;run(s,1);
 const back=Q.create(Q.checkpoint(s));assert.equal(back.wave,2);assert.equal(back.fixtures[3].hp,0);assert.equal(back.fixtures[4].hp,Q.fixtures[back.fixtures[4].kind].hp);
 for(const f of s.fixtures){const gate=Q.waves[f.wave],left=Math.max(0,Math.min(Q.worldEnd-810,gate.x-375));assert.ok(f.x>left+20&&f.x<left+768,f.kind+f.wave);assert.ok(f.lane>=306&&f.lane<=429);
  if(f.kind!=='cask')assert.ok(f.y<300,'contra la fachada, fuera del camino');}
 // El centro de la calle queda libre para pelear.
 for(const o of [...s.fixtures,...s.barrels,...s.supplies])assert.ok(o.y<=323||o.y>=414,'camino despejado');
 // Ni montados entre sí ni sobre los bidones.
 const all=[...s.fixtures.map(f=>({x:f.x,y:f.lane,w:Q.fixtures[f.kind].width})),...s.barrels.map(b=>({x:b.x,y:b.y,w:44}))];
 all.forEach((a,i)=>all.slice(i+1).forEach(b=>assert.ok(Math.abs(a.x-b.x)>=(a.w+b.w)/2||Math.abs(a.y-b.y)>=34,JSON.stringify([a,b]))));
 // Pocos y ordenados: como mucho dos muebles, una caja y un bidón por encuentro, y nada amontonado.
 for(const [wave,gate] of Q.waves.entries()){const inside=o=>Math.abs(o.x-gate.x)<=Math.min(330,gate.x);assert.ok(s.fixtures.filter(f=>f.wave===wave).length<=2,'encuentro '+wave);assert.ok(s.supplies.filter(b=>b.id===wave).length<=1);assert.ok(s.barrels.filter(b=>b.x>gate.x-200&&b.x<gate.x+200).length<=1);assert.ok([...s.fixtures,...s.barrels,...s.supplies].filter(inside).length<=5,'despejado '+wave);}
});
test('los rivales se burlan cuando Cap recibe y la burla los deja vendidos',()=>{
 const s=arena(['knife','batter'],36),[a,b]=s.enemies;b.x=560;a.wind=.02;a.move='jab';
 run(s,4);assert.ok(s.player.hp<100);run(s,14);assert.equal(b.act,'taunt');s.enemies=[b];run(s,110);assert.notEqual(b.act,'taunt');
});

test('Quimera se abre con el luchador y se juega solo con él',()=>{
 const campaign=read('campaign.js'),game=read('quimera-game.js'),page=read('quimera.html');
 assert.match(campaign,/quimera/);assert.match(campaign,/fighterUnlocked/);
 assert.equal(Q.create().player.kind,'fighter');assert.equal(Q.create({version:2,checkpoint:8}).player.kind,'fighter');
 assert.doesNotMatch(game,/ArcadeCharacterWheel/,'sin rueda de personajes');assert.match(page,/mission-quimera/);
});
test('la entrada termina donde empieza el juego y el final arranca donde acabó el combate',()=>{
 globalThis.ArcadeQuimera=Q;const Stage=globalThis.ArcadeQuimeraStage||(require('../quimera-stage'),globalThis.ArcadeQuimeraStage)||require('../quimera-stage');
 const last=Stage.intro(Stage.INTRO),start=Q.create();
 assert.ok(Math.abs(last.cam-start.cam)<1,'cámara '+last.cam);assert.ok(Math.abs(last.hero.x-start.player.x)<1&&Math.abs(last.hero.y-start.player.y)<1);assert.ok(Math.abs(last.zoom-Stage.PLAY)<.001,'el plano acaba a la distancia de juego');
 let before=Stage.intro(0);for(let t=dt;t<Stage.INTRO;t+=1/60){const now=Stage.intro(t);assert.ok(Math.abs(now.cam-before.cam)<12,'salto de cámara en '+t);before=now;}
 const from={x:7560,y:380,cam:Q.maxCam-60},cues=Stage.cues(from);let old=Stage.ending(0,from);assert.ok(Math.abs(old.cam-from.cam)<1);assert.ok(Math.abs(old.zoom-Stage.PLAY)<.001);
 for(let t=1/60;t<cues.end;t+=1/60){const now=Stage.ending(t,from);assert.ok(Math.abs(now.cam-old.cam)<14,'salto en '+t);assert.ok(Math.abs(now.zoom-old.zoom)<.03,'zoom en '+t);old=now;}
});
test('las piezas pintadas del distrito existen y se publican',()=>{
 for(const name of ['mobiliario','fauna','accesos','pilares','casco','frente','objetos','camara','remolcador'])assert.ok(fs.statSync('assets/sprites/quimera-'+name+'.webp').size>1000,name);
 const page=read('quimera.html');assert.ok(page.indexOf('quimera-life.js')<page.indexOf('quimera-renderer.js')&&page.indexOf('quimera.js')<page.indexOf('quimera-life.js'));
});
test('en Quimera los indicadores abren el balance de golpes, salud y rivales, no el de vehículos',()=>{
 const {targetFor}=require('../balance-panel'),node=(...own)=>({closest:list=>list.split(',').some(s=>own.includes(s.trim()))?{dataset:{}}:null});
 assert.equal(targetFor(node('.mission-quimera .health-hud','.in-vehicle .health-hud')).group,'player');
 assert.equal(targetFor(node('.mission-quimera [data-vehicle]','[data-vehicle]')).item,'weapons.damage');
 assert.equal(targetFor(node('.mission-quimera #rival-card')).item,'enemies.health');
 for(const id of ['weapons.damage','enemies.health'])assert.match(read('balance.js'),new RegExp("'"+id.replace('.','\\.')+"'"),id);
});

test('un bidón herido tarda en estallar y da tiempo a salir corriendo de la explosión',()=>{
 for(const flee of [true,false]){
  const s=arena([]),p=s.player;s.barrels=[{id:0,x:450,y:370,hp:14,burst:false,fuse:0,hitAt:-10}];p.x=410;p.y=370;p.face=1;
  let hits=0,at=null;for(let i=0;i<120*5;i++){const ev=Q.update(s,{attack:i<90?'uppercut':null,left:flee&&s.barrels[0].hp<=0},dt);if(s.barrels[0].hp<=0&&at===null)at=s.age;if(ev.includes('blast')){hits=s.age-at;break;}}
  assert.ok(hits>=1.6,'mecha '+hits);assert.equal(p.hp<100,!flee);
 }
});
