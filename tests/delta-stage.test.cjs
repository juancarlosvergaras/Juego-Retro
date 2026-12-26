const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const Stage=require('../delta-stage'),W=require('../horizon-world'),Rig=require('../oil-rig'),R=require('../horizon-renderer'),Story=require('../mission-nine-story'),One=require('../mission-one-story'),HUD=require('../vehicle-hud'),Balance=require('../balance');
const DT=1/60,near=(a,b,d,label)=>assert.ok(Math.abs(a-b)<=d,label+': '+a+' frente a '+b);
const opening=()=>{const s=W.create(9);s.opening=0;return s;};

test('la salida es un solo plano: Cap corre, salta a la cabina y la cámara acaba en la de la partida',()=>{
 let last=Stage.intro(0);assert.equal(last.route,0);
 for(let t=DT;t<=Stage.INTRO;t+=DT){
  const now=Stage.intro(t),label=t.toFixed(2);
  if(now.hero.visible)assert.ok(Math.hypot(now.hero.x-last.hero.x,now.hero.y-last.hero.y)<.75,'paso '+label);
  assert.ok(now.near>=last.near&&now.near-last.near<.01,'cámara '+label);assert.ok(now.route>=last.route&&now.route-last.route<=Stage.CRUISE*DT+1e-6,'el casco no salta '+label);
  assert.ok(now.speed>=last.speed-1e-9,'solo acelera '+label);last=now;
 }
 const end=Stage.intro(Stage.INTRO);assert.equal(end.near,1);near(end.speed,Stage.CRUISE,1e-9,'crucero');assert.equal(end.bars,0);assert.equal(end.hero.visible,false);
 const s=opening();let cam=R.camera(s,960,540);
 for(let i=0;i<Stage.INTRO/DT+30;i++){W.update(s,{},DT);const now=R.camera(s,960,540);assert.ok(Math.hypot(now.x-cam.x,now.y-cam.y)<.6&&Math.abs(now.pitch-cam.pitch)<.02&&Math.abs(now.yaw-cam.yaw)<.03,'sin corte en '+(i*DT).toFixed(2));cam=now;}
 assert.equal(s.opening,undefined);assert.ok(s.route>0);
});
test('saltar la salida deja el hidroplano donde lo dejaría la escena, y nada ataca antes',()=>{
 const seen=opening(),skip=opening();while(seen.opening!=null){W.update(seen,{fire:true,x:1},DT);assert.equal(seen.rivals.length,0);assert.equal(seen.shots.length,0);}
 W.skipDeparture(skip);assert.equal(skip.opening,undefined);near(skip.route,seen.route,1.2,'recorrido');near(skip.speed,seen.speed,.5,'velocidad');near(skip.player.x,seen.player.x,.5,'carril');
 const mid=opening();for(let i=0;i<120;i++)W.update(mid,{},DT);assert.equal(W.restore(9,JSON.parse(JSON.stringify(W.snapshot(mid)))).opening,mid.opening,'se reanuda a mitad de la escena');
});
test('el abordaje se acerca a un punto fijo y Cap cae en la primera cubierta',()=>{
 const a={k:.3,x:120,y:60},b={k:1.5,x:-480,y:-700},fixed={x:(b.x-a.x)/(a.k-b.k),y:(b.y-a.y)/(a.k-b.k)},on=f=>[fixed.x*f.k+f.x,fixed.y*f.k+f.y];
 assert.deepEqual(Stage.framing(a,b,0),a);assert.deepEqual(Stage.framing(a,b,1),b);
 for(let u=0;u<=1;u+=.05){const p=on(Stage.framing(a,b,u));near(p[0],on(a)[0],1e-6,'x');near(p[1],on(a)[1],1e-6,'y');}
 const from={x:300,y:1010},to={x:82,y:862};let last=Stage.boarding(0,from,to).hero;near(last.x,from.x,.01,'sale de la cabina');near(last.y,from.y,.01,'sale de la cabina');
 for(let t=DT;t<=Stage.BOARD;t+=DT){const now=Stage.boarding(t,from,to).hero;assert.ok(Math.hypot(now.x-last.x,now.y-last.y)<9,'salto '+t.toFixed(2));last=now;}
 near(last.x,to.x,.01,'llega');near(last.y,to.y,.01,'llega');assert.ok(last.grounded&&!last.jetpack);
});
test('el final no corta: palanca, compuertas, convoy y Vega, desde cualquier sitio de la cubierta',()=>{
 const C=Stage.CUES;
 for(const from of [{x:40,y:296,facing:1},{x:400,y:296,facing:-1},{x:690,y:296,facing:1},{x:300,y:180,facing:1}]){
  let last=Stage.ending(0,from);near(last.hero.x,from.x,.01,'arranca donde estaba');near(last.hero.y,from.y,3,'arranca donde estaba');
  for(let t=DT;t<Stage.ENDING;t+=DT){
   const now=Stage.ending(t,from),label=from.x+' '+t.toFixed(2);
   assert.ok(Math.hypot(now.hero.x-last.hero.x,now.hero.y-last.hero.y)<17,'cazador '+label);
   if(last.heli.visible&&now.heli.visible)assert.ok(Math.hypot(now.heli.x-last.heli.x,now.heli.y-last.heli.y)<18,'helicóptero '+label);
   now.boats.forEach((b,i)=>{if(b.visible){assert.ok(b.y>Stage.RIVER.horizon,'bajo el horizonte '+label);near(b.width,Stage.afloat(b.y),1e-6,'el tamaño sale de su distancia '+label);if(last.boats[i].visible){assert.ok(Math.abs(b.x-last.boats[i].x)<9,'barco '+label);assert.ok(b.width>=last.boats[i].width-1e-6,'crece al acercarse '+label);}}});
   assert.ok(now.gate>=last.gate&&now.lever>=last.lever,'nada retrocede '+label);assert.ok(Math.abs(now.camera.wide-last.camera.wide)<.02&&Math.abs(now.camera.rise-last.camera.rise)<.02,'cámara '+label);last=now;
  }
  const pull=Stage.ending(C.lever,from).hero;near(pull.x,Stage.DESK-30,.01,'junto a la palanca');assert.equal(pull.facing,1);
  assert.equal(Stage.ending(C.lever,from).gate,0,'la compuerta espera a la palanca');assert.ok(Stage.ending(C.boats+.6,from).gate>.5);
  const mid=Stage.ending(9,from);assert.ok(mid.boats.every(b=>b.visible),'los tres barcos se ven a la vez');near(mid.river.alpha,1,.01,'a pantalla completa sobre el río');
  assert.ok(Stage.ending(C.away,from).hero.aboard);assert.ok(Stage.ending(Stage.ENDING,from).done);
 }
});
test('las minas se revientan a tiros y ese derribo no se cobra dos veces',()=>{
 const s=W.create(9),mine=W.items.find(o=>o.kind==='mine');s.route=mine.z-60;s.player.z=s.route;s.player.x=W.center(s.route);s.speed=60;s.harm=0;
 let hit=null;for(let i=0;i<120&&!hit;i++)hit=W.update(s,{fire:true,aim:{x:mine.x,y:1.2,z:mine.z}},DT).find(e=>e.type==='mineBlast');
 assert.ok(hit,'la mina recibe el disparo');assert.ok(s.awards.has(mine.id));assert.equal(s.hp,100);
});
function duel(scale=1){const s=W.create(9,1);s.harm=0;s.bossScale=scale;s.wave=99;s.route=7010;s.player.z=7010;s.player.x=W.center(7010);s.speed=90;return s;}
test('la patrullera insignia huye por delante, avisa sus tres andanadas y se enfurece una sola vez',()=>{
 const s=duel(),seen=[];s.awards=new Set(W.items.map(o=>o.id));let boss;
 for(let i=0;i<60*18&&s.route<W.riverLength-600;i++){const ev=W.update(s,{},DT);boss=s.rivals.find(n=>n.boss)||boss;seen.push(...ev);if(i===60*8)boss.hp=boss.maxHp*.4;if(i>240&&boss.hp>0)assert.ok(boss.z-s.route>30&&boss.z-s.route<110,'siempre a tiro: '+(boss.z-s.route).toFixed(0));}
 assert.equal(seen.filter(e=>e.type==='flagship').length,1);assert.equal(seen.filter(e=>e.type==='flagshipFury').length,1);
 assert.deepEqual([...new Set(seen.filter(e=>e.type==='flagshipTell').map(e=>e.attack))].sort(),['burst','fan','mines']);
 const copy=W.restore(9,JSON.parse(JSON.stringify(W.snapshot(s))));assert.equal(copy.rivals.some(n=>n.boss),s.rivals.some(n=>n.boss),'sigue ahí al reanudar');
});
test('al hundirla suelta la caja 13, da su premio una vez y el río sigue hasta la torre',()=>{
 const s=duel();s.awards=new Set(W.items.map(o=>o.id));let down=0,crate=false;
 for(let i=0;i<60*60&&!s.rig;i++){for(const e of W.update(s,{},DT))if(e.type==='flagshipDown')down++;const b=s.rivals.find(n=>n.boss);if(b&&i>200&&b.hp>0){const p=s.player;s.shots.push({x:b.x,y:b.y+2,z:b.z-3,vx:0,vy:0,vz:300,damage:40,kind:'bolt',life:.5});}crate||=!!s.crate;}
 assert.equal(down,1);assert.ok(crate);assert.ok(s.awards.has('flagship'));assert.ok(s.rig,'llega a la torre');
});
test('la dificultad del jefe se aplica a la insignia y al Contramaestre sin tocar la vida relativa',()=>{
 const s=duel(2);W.update(s,{},DT);const f=s.rivals.find(n=>n.boss);assert.equal(f.maxHp,260);f.hp=130;W.rescale(s,1,1);assert.equal(f.maxHp,130);near(f.hp,65,1,'media vida');
 const r=Rig.create(5,1,1),max=r.boss.maxHp;r.boss.hp=max/2;Rig.rescaleBoss(r,2);near(r.boss.maxHp,max*2,1,'jefe');near(r.boss.hp,max,1,'jefe a medias');
});
test('a media vida el Contramaestre abre las válvulas: avisa dónde y entre los chorros se está a salvo',()=>{
 const s=W.retry({...W.create(9),checkpoint:5});s.harm=0;s.god=true;const b=s.rig.boss;b.active=true;b.hp=b.maxHp?b.maxHp*.45:b.max*.45;let vents=null,steam=null,told=0;
 for(let i=0;i<60*12&&!steam;i++){for(const e of W.update(s,{},DT)){if(e.type==='rage')told++;if(e.type==='foremanTell'&&e.attack==='steam')vents=[...b.vents];}const h=s.rig.hazards.filter(h=>h.kind==='steam');if(h.length)steam=h.map(h=>h.x);}
 assert.equal(told,1);assert.equal(vents.length,3);assert.deepEqual(steam,vents,'sale por donde silbó');for(let i=1;i<3;i++)assert.equal(vents[i]-vents[i-1],Rig.VENT);assert.ok(vents[0]>30&&vents[2]<700);
});
test('el marcador del vehículo traduce lanchas del río a la pantalla y no retiene las que se van',()=>{
 const scope=HUD.createScope(),boat={id:'a',x:0,y:0,z:50,hp:4,maxHp:4,type:'patrol',size:{w:8,h:5},side:1};
 const [v]=scope.read([boat],n=>({x:300,y:200,scale:9,depth:n.z}),960,540);assert.equal(v.x,300);assert.equal(v.w,72);assert.equal(v.source,boat);
 assert.equal(scope.read([{...boat}],()=>null,960,540)[0].y,600,'fuera de cámara queda bajo el borde, para la flecha');assert.equal(scope.read([boat],n=>({x:1,y:1,scale:1,depth:9}),960,540)[0],scope.read([boat],n=>({x:2,y:2,scale:1,depth:9}),960,540)[0],'el mismo objeto conserva su barra');
 assert.equal(scope.read([],()=>null,960,540).length,0);
 for(const id of ['speed','steer','armor','damage','rate','torpedo','turbo'])assert.equal(Balance.create({storage:null}).get('vehicles.'+id),1,'vehicles.'+id);
});
test('la historia de la misión 9 dispara cada aviso, cierra en orden y da paso al Cénit',()=>{
 const {beats,briefing,config,finale}=Story,ids=beats.map(b=>b.id),base={hp:8,hull:100,playing:false,route:0,deck:-1};
 const river={playing:true,route:200},rig=deck=>({playing:true,rig:true,deck}),boss={...rig(4),bossActive:true};
 const fire={start:river,startCap:river,startVega:river,mines:{...river,mine:true},stern:{...river,stern:true},air:{...river,air:true},supply:{...river,supply:true},vigia:{...river,vigia:true},fuel:{...river,fuel:true},leak:{...rig(1),leak:true},hurt:{...river,hull:20},closed:{...river,route:3500},closedCap:{...river,route:3500},convoy:{...river,route:5200},flagship:{...river,flagship:true},flagshipVoz:{...river,flagship:true},flagshipHalf:{...river,flagshipHalf:true},
  crate:{flagshipDown:true},crateAsk:{flagshipDown:true},crateName:{flagshipDown:true},crateVega:{flagshipDown:true},aboard:rig(0),work:rig(1),nine:rig(2),nineCap:rig(2),water:rig(3),boss,bossVega:boss,half:{...boss,half:true},halfVega:{...boss,half:true},down:{bossDown:true},open:{opened:true},three:{passing:true},cenit:{cenit:true}};
 assert.deepEqual(Object.keys(fire).sort(),[...ids].sort());assert.equal(new Set(ids).size,ids.length);assert.equal(ids[0],'start');
 for(const b of beats){assert.equal(!!b.when({}),false,'callado sin contexto: '+b.id);assert.equal(!!b.when(base),false,'callado en reposo: '+b.id);assert.equal(!!b.when({...base,...fire[b.id]}),true,'suena: '+b.id);assert.ok(b.text.length>10&&b.text.length<125,b.id);assert.ok(['VEGA · PILOTO','CAP DOLLAR','EL CONTRAMAESTRE'].includes(b.who));if(b.after)assert.ok(ids.indexOf(b.after)<ids.indexOf(b.id));}
 for(const page of briefing)assert.ok(page.text.length<=150&&!page.objectives);assert.ok(briefing.length>=3&&briefing.length<=5);
 assert.equal(config.scenes,'nine');assert.match(config.eyebrow,/^MISIÓN 09 · /);for(const id of ['start','flagship','crateName','boss','half','down','open','three','cenit'])assert.ok(!config.ambient.test(id),'nunca caduca: '+id);
 const radio=One.createRadio(beats,config.ambient,config.series);radio.reset();const heard=[],C=Stage.CUES;
 for(let t=0;t<Stage.ENDING;t+=DT){const now=radio.update({...base,rig:true,bossDown:true,flagshipDown:false,opened:t>=C.open,passing:t>=9,cenit:t>=C.cenit},DT);if(now&&heard.at(-1)!==now.id)heard.push(now.id);}
 assert.deepEqual(heard.filter(id=>['down','open','three','cenit'].includes(id)),['down','open','three','cenit'],'el cierre cabe en la escena');
 const html=fs.readFileSync('level-nine.html','utf8'),panel=html.slice(html.indexOf('id="victory-screen"'));assert.ok(panel.includes(finale.title));assert.match(panel,/Misión 10 · Último vector/);assert.match(html,/id="boss-title">JEFE · EL CONTRAMAESTRE/);
});
test('la página carga los módulos antes que el juego y las hojas nuevas existen',()=>{
 const html=fs.readFileSync('level-nine.html','utf8'),at=f=>{const tag='<script src="'+f+'"></script>',i=html.indexOf(tag);assert.ok(i>0,f);assert.equal(html.indexOf(tag,i+1),-1,f+' una sola vez');return i;};
 const chain=['delta-stage.js','oil-rig.js','horizon-world.js','horizon-renderer.js','level-nine-game.js'];for(let i=1;i<chain.length;i++)assert.ok(at(chain[i-1])<at(chain[i]),chain[i]);
 for(const f of ['delta-patrol.js','oil-rig-renderer.js','vehicle-hud.js','mouse-aim.js','combat-hud.js','mission-kit.js','mission-nine-scenes.js','mission-nine-story.js'])assert.ok(at(f)<at('level-nine-game.js'),f);
 const code=fs.readFileSync('horizon-renderer.js','utf8')+fs.readFileSync('oil-rig-renderer.js','utf8');
 for(const f of ['mina-delta-8','patrullera-insignia-2','texturas-delta','boyas-delta-2','torre-peligros-8','vapor-torre-8','mando-compuertas-v2-8','barcos-convoy-8','compuerta-delta-3']){assert.ok(code.includes(f),f);assert.ok(fs.existsSync('assets/sprites/'+f+'.webp'),f);}
 assert.doesNotMatch(fs.readFileSync('level-ten-game.js','utf8'),/s\.rig\b/,'la misión 10 no lleva nada de la torre');
});
