const test=require('node:test'),assert=require('node:assert/strict');
const T=require('../tren'),Q=require('../quimera');
const DT=1/120,step=(s,frames,input={})=>{const all=[];for(let i=0;i<frames;i++)all.push(...T.update(s,input,DT));return all;};
const at=wave=>T.create({version:2,checkpoint:wave});
// Luchador automático: se alinea, pega, salta lo que rueda y sale de los carriles y las marcas.
function bot(s){
  const p=s.player,i={};
  const foes=s.enemies.filter(n=>n.hp>0&&!n.entry&&!n.air);
  const near=foes.sort((a,b)=>Math.hypot(a.x-p.x,(a.y-p.y)*2)-Math.hypot(b.x-p.x,(b.y-p.y)*2))[0];
  const loco=s.bikes.find(m=>!m.wreck&&m.solid);
  if(loco&&Math.abs(loco.y-p.y)<34){if(loco.y>p.y||p.y<330)i[loco.y>=p.y?'up':'down']=true;else i.down=true;return i;}
  const roll=s.bikes.find(m=>!m.wreck&&!m.solid&&m.warn<=0&&Math.abs(m.y-p.y)<24&&Math.abs(m.x-p.x)<190);
  if(roll){i.jump=true;i[roll.y>p.y||p.y<330?'up':'down']=true;return i;}
  const wheel=s.props.find(b=>b.kind==='wheel'&&!b.mine&&Math.abs(b.y-p.y)<26&&(p.x-b.x)*b.vx>0&&Math.abs(b.x-p.x)<130);
  if(wheel){p.face=Math.sign(wheel.x-p.x);i.attack='kick';return i;}
  const fall=s.props.find(b=>b.fall&&Math.hypot((b.x-p.x)/60,(b.y-p.y)/30)<1),slick=s.slicks.find(f=>Math.hypot((f.x-p.x)/80,(f.y-p.y)/36)<1);
  const bad=fall||slick;if(bad){i[bad.x>p.x?'left':'right']=true;i[bad.y>p.y&&p.y>320?'up':'down']=true;return i;}
  if(!near){if(!s.locked)i.right=true;return i;}
  if(s.jolt.phase==='warn'&&s.jolt.t>.8||s.jolt.phase==='pull'){i.guard=true;return i;}
  const dx=near.x-p.x,dy=near.y-p.y;
  if(Math.abs(dy)>9)i[dy>0?'down':'up']=true;
  if(Math.abs(dx)>58)i[dx>0?'right':'left']=true;else if(Math.abs(dx)<20)i[dx>0?'left':'right']=true;
  if(p.fury>=T.WHIRL&&foes.filter(n=>Math.abs(n.x-p.x)<120&&Math.abs(n.y-p.y)<45).length>1)i.special=true;
  else if(Math.abs(dx)<66&&Math.abs(dy)<16&&!p.attack){p.face=Math.sign(dx)||1;i.attack='jab';i.primaryPressed=true;}
  return i;
}
function run(from,{cap=60*20,god=false}={}){
  const s=at(from);s.god=god;const log={hurt:0,events:new Set(),waves:{}};let mark=0;
  for(let n=0;n<cap*60&&s.mode==='play';n++){const w=s.wave;for(const e of T.update(s,bot(s),1/60)){log.events.add(e);if(e==='hurt')log.hurt++;}if(s.wave!==w){log.waves[w]=Math.round(s.age-mark);mark=s.age;}}
  return{s,log};
}

test('El tren reutiliza el combate de Quimera sin alterarlo',()=>{
  assert.equal(Q.waves.length,18);assert.equal(T.waves.length,24);assert.equal(T.zones.length,12);
  assert.notEqual(T.update,Q.update);assert.equal(T.moves,T.moves);assert.ok(!Q.foes.engineer&&T.foes.engineer.boss);
  assert.deepEqual(Object.keys(Q.create()).filter(k=>['ride','jolt','props'].includes(k)),[],'Quimera no carga el viaje');
  for(let i=1;i<T.waves.length;i++)assert.ok(T.waves[i].x-T.waves[i-1].x>=350,'encuentro '+i);
});
test('Los combates a bordo caben dentro del tren y los de estación fuera de él',()=>{
  T.waves.forEach((w,i)=>{const a=Math.min(w.x-375,T.worldEnd-810),b=a+768;
    if(i>=T.CLOSE&&i<T.ARRIVE)assert.ok(a>=T.TRAIN.from&&b<=T.TRAIN.to,'encuentro '+i);
    else if(i<T.CLOSE)assert.ok(b<=T.TRAIN.from,'encuentro '+i);else assert.ok(a>=T.TRAIN.to,'encuentro '+i);});
  for(const [wave,kind,offset]of T.fixtureSpots){assert.ok(T.fixtures[kind],kind);const x=T.waves[wave].x+offset;assert.ok(x>30&&x<T.worldEnd);}
});
test('Se sube por la puerta del costado: se abre sola, Cap entra andando y se cierra tras él',()=>{
  const s=at(4);s.god=true;assert.equal(T.place(s),'start');step(s,60);assert.equal(s.ride.door,0,'cerrada hasta que baja el Revisor');
  s.wave=5;s.enemies=[];s.pending=[];s.locked=false;s.player.x=T.waves[5].x;const seen=step(s,150,{guard:true}),boss=s.enemies.find(n=>n.kind==='inspector');
  assert.ok(seen.includes('doors'));assert.equal(s.ride.door,1);assert.equal(boss.entry?.route??'coach','coach');assert.ok(Math.abs(boss.x-T.DOOR)<140,'sale por la puerta');
  s.enemies=[];s.pending=[];s.locked=false;s.wave=6;s.player.x=T.DOOR-300;let last=[s.player.x,s.player.y],top=999,said=[];
  for(let i=0;i<12*120&&T.place(s)==='start';i++){said.push(...T.update(s,{right:true},DT));if(T.place(s)!=='start')break;const now=[s.player.x,s.player.y];assert.ok(Math.hypot(now[0]-last[0],now[1]-last[1])<9,'anda sin saltos');top=Math.min(top,now[1]);last=now;}
  assert.ok(Math.abs(last[0]-T.DOOR)<1&&Math.abs(top-T.SILL)<1,'cruza el umbral');assert.equal(s.ride.door,0,'la puerta se cierra tras él');assert.ok(said.includes('doors'));
  assert.equal(T.place(s),'train');assert.equal(s.player.x,T.IN);assert.ok(step(s,3*120).includes('whistle'));assert.equal(s.ride.phase,'cruise');assert.ok(s.ride.v>100);
});
test('El tren va cerrado: ni Cap ni la cámara salen de él en marcha',()=>{
  const s=at(8);s.god=true;
  for(const [key,x]of [['left',T.TRAIN.from+300],['right',T.TRAIN.to-300]]){s.wave=key==='left'?7:13;s.clears=s.wave;s.enemies=[];s.pending=[];s.player.x=x;s.cam=Math.max(T.TRAIN.from,Math.min(T.TRAIN.to-960,x-400));
    for(let i=0;i<4*120;i++){s.locked=false;s.enemies=[];s.pending=[];T.update(s,{[key]:true},DT);assert.ok(s.player.x>=T.TRAIN.from+150&&s.player.x<=T.TRAIN.to-150);assert.ok(s.cam>=T.TRAIN.from-1&&s.cam+960<=T.TRAIN.to+1,'cámara '+s.cam);}}
  for(const wave of T.waves.slice(T.CLOSE,T.ARRIVE))for(const foe of wave.cast)assert.ok(!['shutter','hatch','cab'].includes(foe.route));
});
test('La llegada frena sin saltos y se baja por la puerta del furgón cuando se abre',()=>{
  const s=at(12);s.god=true;s.wave=14;s.fixtures=[];s.player.x=T.EXIT-500;let v=s.ride.v,phases=[s.ride.phase],opened=0;
  for(let i=0;i<20*120&&opened<60;i++){
    T.update(s,{right:s.ride.phase==='arrived'},DT);const r=s.ride;assert.ok(Math.abs(r.v-v)<=17,'la velocidad cambia poco a poco');v=r.v;if(phases.at(-1)!==r.phase)phases.push(r.phase);
    if(T.place(s)==='train'){assert.ok(s.player.x<=T.TRAIN.to-150);assert.equal(s.locked,false);if(['braking','docked'].includes(r.phase)&&r.door<1)assert.ok(s.player.y>300,'no sale con la puerta cerrada');}else assert.ok(s.cam>=T.TRAIN.to-1);
    if(r.phase==='open')opened++;
  }
  assert.deepEqual(phases,['cruise','braking','docked','arrived','alight','landing','open']);assert.ok(s.player.x>T.TRAIN.to);
});
test('Reanudar en cada puesto deja el viaje en su sitio',()=>{
  for(const [wave,phase,place]of [[0,'waiting','start'],[6,'closing','train'],[8,'cruise','train'],[12,'cruise','train'],[14,'open','end'],[18,'open','end'],[22,'open','end']]){const s=at(wave);assert.equal(s.ride.phase,phase,'puesto '+wave);assert.equal(T.place(s),place);assert.equal(T.checkpoint(s).checkpoint,wave);}
});
test('El frenazo avisa, arrastra a quien no se cubre y tira equipaje',()=>{
  const go=guard=>{const s=at(6);s.wave=7;s.god=true;Object.assign(s.ride,{phase:'cruise',v:600,d:3000});s.player.x=T.waves[7].x;s.player.y=366;const seen=[];s.locked=false;
    for(let i=0;i<7*120;i++){for(const n of s.enemies)n.x=s.arenaLeft+700,n.cool=9;seen.push(...T.update(s,{guard},DT));}return{s,seen,x:s.player.x};};
  const free=go(false),held=go(true);assert.ok(free.seen.indexOf('screech')>=0&&free.seen.indexOf('jolt')>free.seen.indexOf('screech'));
  assert.ok(Math.abs(held.x-T.waves[7].x)<1,'cubierto aguanta');assert.ok(Math.abs(free.x-T.waves[7].x)>40,'suelto se desliza');assert.ok(free.seen.includes('thud'));
});
test('La locomotora de maniobras avisa, va por sus vías y no se puede derribar',()=>{
  const s=at(16);s.god=true;s.player.x=T.waves[16].x;let loco=null,warned=0;
  for(let i=0;i<9*120&&!(loco&&loco.warn<=0);i++){T.update(s,{guard:true},DT);loco=s.bikes[0]||loco;if(loco?.warn>0)warned+=DT;}
  assert.equal(loco.kind,'loco');assert.ok(warned>1.4);assert.ok(T.riders.loco.lanes.includes(loco.y));
  s.player.immune=0;s.player.y=loco.y;s.player.z=60;loco.x=s.player.x;T.strike(s,{...s.enemies[0]},0);T.update(s,{attack:'kick'},DT);assert.ok(!loco.wreck);
});
const duel=(phase=1)=>{const s=at(22);s.wave=23;s.supplies=[];s.fixtures=[];s.barrels=[];s.player.x=T.waves[23].x;step(s,200,{guard:true});const n=s.enemies.find(T.isEngineer);assert.ok(n&&!n.entry);n.tech=null;n.turn=0;n.cool=0;s.props=[];s.slicks=[];s.player.hp=100;s.player.stun=0;if(phase===2){n.phase=2;n.called=true;}return{s,n};};
test('El maquinista tiene cinco ataques distintos y los usa todos en cada mitad',()=>{
  assert.equal(Object.keys(T.level.techniques).length,5);
  for(const phase of [1,2]){const {s,n}=duel(phase);s.god=true;s.player.respawnProtection=99;const seen=new Set();for(let i=0;i<60*120;i++){T.update(s,{},DT);if(n.tech)seen.add(n.tech.kind);}
    assert.deepEqual([...seen].sort(),['drum','hook','scrap','wheel','wrench'],'mitad '+phase);}
});
test('Cada ataque avisa, daña a quien se queda y se puede esquivar',()=>{
  const cast=(kind,act)=>{const {s,n}=duel();n.x=s.player.x+(kind==='hook'?90:200);n.y=s.player.y;n.face=-1;n.cool=0;n.turn=T.patterns[0].indexOf(kind);const p=s.player;p.hp=100;p.immune=0;
    let warned=0;for(let i=0;i<5*120;i++){const live=n.tech?.kind===kind||s.props.length||s.slicks.length;if(n.tech&&T.techPhase(n)==='windup')warned+=DT;T.update(s,act(s,n),DT);if(!live&&i>240)break;n.cool=9;}
    return{hp:p.hp,warned};};
  for(const kind of T.patterns[0]){const still=cast(kind,()=>({}));assert.ok(still.warned>.5,kind+' avisa');assert.ok(still.hp<100,kind+' daña');}
  assert.equal(cast('wheel',(s)=>{const w=s.props.find(b=>b.kind==='wheel');return{jump:!!w&&Math.abs(w.x-s.player.x)<165};}).hp,100,'la rueda se salta');
  assert.equal(cast('scrap',(s)=>({left:!s.props.length||s.player.x>s.arenaLeft+60,up:true})).hp>70,true,'la chatarra se esquiva andando');
});
test('Devolver la rueda aturde al maquinista y le hace más daño',()=>{
  const {s,n}=duel();s.player.immune=0;n.x=s.player.x+230;n.y=s.player.y;n.cool=9;const hp=n.hp;s.props.push({kind:'wheel',x:s.player.x+150,y:s.player.y,z:0,t:0,vx:-440});s.player.face=1;
  let seen=[];for(let i=0;i<150;i++){n.cool=9;n.y=s.player.y;seen.push(...T.update(s,{attack:i<2?'kick':''},DT));}
  assert.ok(seen.includes('parry')&&seen.includes('dazed'));assert.ok(hp-n.hp>=30);assert.equal(s.player.hp,100);
});
test('Un recorrido automático va de la estación al taller y termina la pelea',()=>{
  const {s,log}=run(0,{god:true});assert.equal(s.mode,'won','encuentro '+s.wave);assert.equal(s.clears,24);
  for(const e of ['doors','whistle','jolt','brakes','stopped','phase','loco','cart'])assert.ok(log.events.has(e),e);
  assert.ok(s.age>200&&s.age<900,'dura '+Math.round(s.age)+' s');
  if(process.env.TREN)console.log('dur',Math.round(s.age),'golpes',log.hurt,JSON.stringify(log.waves));
});
test('La entrada acaba donde empieza el juego y el final arranca donde acabó la pelea',()=>{
  globalThis.ArcadeTren=T;const Stage=require('../tren-stage')&&globalThis.ArcadeTrenStage||require('../tren-stage'),last=Stage.intro(Stage.INTRO),start=T.create();
  assert.ok(Math.abs(last.cam-start.cam)<1);assert.ok(Math.abs(last.hero.x-start.player.x)<1&&Math.abs(last.hero.y-start.player.y)<1);assert.ok(Math.abs(last.zoom-Stage.PLAY)<.001);
  let before=Stage.intro(0);for(let t=DT;t<Stage.INTRO;t+=DT){const now=Stage.intro(t);assert.ok(Math.abs(now.cam-before.cam)<13,'cámara en '+t+': '+(now.cam-before.cam));assert.ok(Math.abs(now.zoom-before.zoom)<.03,'zoom en '+t);before=now;}
  for(const x of [12920,13290,13610]){const from={x,y:380,cam:T.maxCam},cues=Stage.cues(from);let old=Stage.ending(0,from);assert.ok(Math.abs(old.cam-from.cam)<1);assert.ok(Math.abs(old.zoom-Stage.PLAY)<.001);
    for(let t=DT;t<cues.end;t+=DT){const now=Stage.ending(t,from);assert.ok(Math.abs(now.cam-old.cam)<14,'cámara final en '+t);assert.ok(Math.abs(now.zoom-old.zoom)<.03,'zoom final en '+t);old=now;}}
});
test('La página carga las piezas en orden, el mapa la abre tras Nueva York y ganar entrega el arsenal',()=>{
  const fs=require('node:fs'),html=fs.readFileSync('tren.html','utf8'),at=f=>{const i=html.indexOf('src="'+f+'"');assert.ok(i>0,f);return i;};
  const order=['quimera.js','tren.js','tren-renderer.js','tren-stage.js','quimera-scenes.js','tren-scenes.js','tren-story.js','tren-level.js','quimera-game.js'];for(let i=1;i<order.length;i++)assert.ok(at(order[i-1])<at(order[i]),order[i]);
  assert.ok(at('quimera-life.js')<at('quimera-renderer.js')&&at('quimera-renderer.js')<at('tren-renderer.js'));assert.doesNotMatch(html,/quimera-stage|quimera-story/);
  const Campaign=require('../campaign');assert.equal(Campaign.available('tren',8,[1,2,3,5,6],true),false);assert.equal(Campaign.available('tren',9,[8],true),true);assert.equal(Campaign.available('tren',9,[8],false),false,'aquí pelea el luchador');
  assert.match(fs.readFileSync('tren-level.js','utf8'),/profile\.arsenalUnlocked=true/);
});
test('el patio de trenes queda entre el patio de vías y el taller, con cuatro encuentros propios',()=>{
  const fs=require('node:fs'),code=fs.readFileSync('tren-renderer.js','utf8'),Stage=require('../tren-stage');
  assert.match(code,/\['yard',9060,1180\],\['siding',10240,2360\],\['workshop',12600,1180\]/);
  for(const f of ['assets/worlds/tren-apartadero.webp','assets/sprites/build-tren-patio-largo.py'])assert.ok(fs.existsSync(f),f);
  assert.equal(T.waves.filter(w=>w.x>10240&&w.x<12600).length,4);assert.equal(T.zones[9],'Patio de trenes');assert.equal(T.zones[11],'Taller del Expreso');
  // El final ocurre dentro del taller, con la caja y el tren sobre su suelo.
  for(const x of [Stage.CHEST.x,Stage.STAND.x])assert.ok(x>12600&&x<T.worldEnd);
});
