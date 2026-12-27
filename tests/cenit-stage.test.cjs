const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const Stage=require('../cenit-stage'),W=require('../horizon-world'),R=require('../horizon-renderer'),Art=require('../cenit-art'),Cenit=require('../cenit-combat'),Story=require('../mission-ten-story'),Kit=require('../pixel-kit');
const dt=1/120,fresh=()=>Object.assign(W.create(10),{god:true});
// Entre dos cuadros seguidos nada puede saltar: ni el avión, ni la cámara.
const jump=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);

test('el despegue es continuo y entrega el mando con la altura, la velocidad y la cámara de la partida',()=>{
 const s=fresh();s.opening=0;W.update(s,{},dt);let cam=R.camera(s),p={...s.player},most=0,turn=0;
 while(s.opening!=null){W.update(s,{x:1,fire:true},dt);const next=R.camera(s);most=Math.max(most,jump(next,cam));turn=Math.max(turn,Math.abs(next.pitch-cam.pitch),Math.abs(next.yaw-cam.yaw));assert.ok(jump(s.player,p)<1.2);cam=next;p={...s.player};}
 assert.ok(most<2.4,'la cámara no salta: '+most);assert.ok(turn<.02,'la cámara gira despacio: '+turn);
 assert.ok(s.events.some(e=>e.type==='departed'));assert.equal(s.player.y,34);assert.equal(s.player.z,0);assert.equal(s.shots.length,0);
 const ready=R.camera(W.create(10));assert.ok(jump(ready,R.camera(s))<.05);
});
test('el cazador llega andando, salta a la cabina y el avión no rueda hasta que está dentro',()=>{
 for(let t=0;t<Stage.HOP[1];t+=.05){const v=Stage.intro(t);assert.ok(v.hero.visible);assert.equal(v.speed,0);assert.ok(v.hero.y>=0);}
 assert.equal(Stage.intro(Stage.HOP[1]+.01).hero.visible,false);assert.ok(Stage.intro(Stage.LIFT).y<=Stage.GROUNDED+.01);assert.equal(Stage.intro(Stage.INTRO).wheels,0);
});
test('la escena se salta con una tecla y deja el mismo principio',()=>{
 const s=fresh();s.opening=0;W.skipDeparture(s);assert.equal(s.opening,undefined);assert.equal(s.player.y,34);assert.equal(s.speed,70);
});
test('hay tres antenas y seis baterías, y cada antena rota cura, llena el turbo y ciega al Cénit',()=>{
 const s=fresh();s.god=false;assert.equal(s.sites.filter(n=>n.kind==='relay').length,3);assert.equal(s.sites.filter(n=>n.kind==='battery').length,6);
 const n=s.sites.find(v=>v.kind==='relay');Object.assign(s,{route:n.z-40,hp:50,boost:.1,grace:99,nextWave:99});s.player.z=s.route;
 for(let i=0;i<600&&n.hp>0;i++)W.update(s,{fire:true,aim:{id:n.id,x:n.x,y:n.y,z:n.z}},dt);
 assert.equal(n.hp,0);assert.equal(s.blind,1);assert.equal(s.hp,62);assert.ok(s.boost>.9);assert.ok(s.awards.has(n.id));
 const copy=W.restore(10,JSON.parse(JSON.stringify(W.snapshot(s))));assert.equal(copy.sites.find(v=>v.id===n.id).hp,0);assert.equal(copy.blind,1);
 const again=W.retry(Object.assign(s,{checkpoint:1}));assert.equal(again.blind,1);assert.equal(again.sites.find(v=>v.id===n.id).hp,0);
});
test('las antenas derribadas retrasan la fijación de la lanza',()=>{
 const wait=blind=>{const s=W.retry(Object.assign(W.create(10),{checkpoint:2}));Object.assign(s,{god:true,blind});const b=s.enemies[0];for(const q of b.turrets)if(q.group===1)q.hp=0;Cenit.tally(b);let t=0;while(!(b.lockPulse>0)&&t<9){W.update(s,{},dt);t+=dt;}return t;};
 assert.ok(wait(3)>wait(0)+.6);
});
test('el turbo gasta su reserva, se agota y obliga a soltar el botón',()=>{
 const s=fresh();s.nextWave=99;let empty=0;for(let i=0;i<720;i++){W.update(s,{boost:true},dt);if(s.boost===0)empty++;}assert.ok(empty>0);assert.equal(s.boosting,false);
 for(let i=0;i<120;i++)W.update(s,{boost:true},dt);assert.equal(s.boosting,false);W.update(s,{},dt);W.update(s,{boost:true},dt);assert.ok(s.boosting);
});
test('durante el jefe el mar avanza aunque el combate siga en el mismo sitio',()=>{
 const s=W.retry(Object.assign(W.create(10),{checkpoint:2}));s.god=true;const b=s.enemies[0],at={x:b.x,z:b.z};for(let i=0;i<240;i++)W.update(s,{},dt);
 assert.equal(b.x,at.x);assert.equal(b.z,at.z);assert.ok(Math.hypot(s.scroll.x,s.scroll.z)>60);
});
test('la vuelta a casa es continua, pasa sobre el convoy en mar abierto y termina',()=>{
 const s=W.retry(Object.assign(W.create(10),{checkpoint:2}));s.god=true;const b=s.enemies[0];for(let i=0;i<200;i++)W.update(s,{},dt);b.hp=0;b.defeat=0;let cam=R.camera(s),won=false;
 for(let i=0;i<600&&!won;i++){W.update(s,{},dt);won=s.events.some(e=>e.type==='won');}assert.ok(won);s.ending=0;cam=R.camera(s);
 let most=0,near=1e9;while(s.ending<Stage.ENDING){W.homeward(s,dt,()=>true);const next=R.camera(s);most=Math.max(most,jump(next,cam));cam=next;near=Math.min(near,...s.exit.boats.map(v=>Math.hypot(v.x-s.player.x,v.z-s.player.z)));assert.ok(s.player.y>8&&s.player.y<130);}
 assert.ok(most<2.2,'sin saltos de cámara: '+most);assert.ok(near<30,'pasa junto a los barcos: '+near);assert.equal(Stage.ending(Stage.ENDING).done,true);
});
test('el Cénit se parte en trozos que encajan y acaban todos en el mar',()=>{
 for(const q of Stage.wreck(0))assert.ok(Math.abs(q.y)<1e-9&&Math.abs(q.turn)<1e-9);
 for(const q of Stage.wreck(Stage.CUES.sea+1.5,60))assert.ok(q.y<-60);
});
test('el avión elige el cuadro de la hoja según la altura de la cámara, el rumbo y la inclinación',()=>{
 const cam={x:0,y:140,z:0,yaw:0,pitch:-1.5},top=Art.pose(cam,{x:0,y:34,z:1,yaw:0,roll:0,pitch:0});assert.equal(top.sheet,'flight');assert.equal(top.row,0);assert.equal(top.col,0);
 const banked=Art.pose({x:0,y:40,z:-24,yaw:0,pitch:-.1},{x:0,y:34,z:0,yaw:0,roll:.8,pitch:0});assert.equal(banked.col,4);assert.ok(banked.flip);
 for(const f of Object.values(Art.paths))assert.ok(fs.existsSync(f),f);
});
test('la misión 10 carga sus módulos en orden y cuenta su historia con el reparto del juego',()=>{
 const html=fs.readFileSync('level-ten.html','utf8'),at=f=>{const tag='<script src="'+f+'"></script>',i=html.indexOf(tag);assert.ok(i>0,f);assert.equal(html.indexOf(tag,i+1),-1,f);return i;};
 const chain=['delta-stage.js','oil-rig.js','cenit-combat.js','cenit-stage.js','horizon-world.js','cenit-art.js','horizon-renderer.js','level-ten-game.js'];for(let i=1;i<chain.length;i++)assert.ok(at(chain[i-1])<at(chain[i]),chain[i]);
 for(const f of ['vehicle-hud.js','mouse-aim.js','combat-hud.js','mission-kit.js','mission-ten-scenes.js','mission-ten-story.js'])assert.ok(at(f)<at('level-ten-game.js'),f);
 const ids=new Set(Story.beats.map(b=>b.id));assert.equal(ids.size,Story.beats.length);
 for(const b of Story.beats){assert.ok(Kit.faceFor(b.who),b.who);assert.ok(b.text.length<=130,b.id);if(b.after)assert.ok(ids.has(b.after),b.after);}
 assert.equal(Story.finaleScript().length,5);assert.equal(Story.briefing.length,5);
 const scenes=fs.readFileSync('mission-ten-scenes.js','utf8');for(const id of ['lista','antenas','plano','ensayos','hangar','fondo','firmas','etiqueta','cobalto','ciudad'])assert.ok(scenes.includes("{id:'"+id+"'"),id);
});
test('los golpes de la flota y del Cénit dicen de quién vienen y de qué lado',()=>{
 const s=W.create(10);s.nextWave=99;s.shots.push({x:3,y:34,z:.5,vx:0,vy:0,vz:0,kind:'bolt',enemy:true,life:1,damage:1,ox:40,oz:0});W.update(s,{},dt);
 assert.equal(s.impact.source,'Escolta');assert.equal(s.impact.side,1);assert.ok(Cenit.fleet.length>=7);
});
