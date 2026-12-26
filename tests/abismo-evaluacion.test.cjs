'use strict';
// Lo que reportó la primera evaluación de la misión 05.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const S=require('../sea-war'),Abyss=require('../sea-abyss'),Reef=require('../sea-reef'),P=require('../physics'),E=require('../mission-combat'),A=require('../arsenal'),Go=require('../go-sign'),Feel=require('../combat-feel'),Story=require('../mission-five-story');
const read=f=>fs.readFileSync(f,'utf8'),dt=1/120;
function game(saved={started:true},form='soldier'){const s=S.create(saved),p=Object.assign(P.createPlayer(),{form,x:s.x,y:s.inside?S.FLOOR:s.y,facing:1,maxJumps:2,tankUnlocked:true}),e=E.create(A.createInventory());e.hp=e.maxHp=40;return{s,p,e};}
function tick(g,t,input={},each){const out=[];for(let i=0;i<Math.ceil(t/dt);i++){out.push(...S.update(g.s,g.p,g.e,typeof input==='function'?input(i):input,dt));if(each?.(i)===false)break;}return out;}
const quiet=g=>{g.s.enemies=[];g.s.mines=[];g.e.developerInvulnerable=true;return g;};

test('la fosa es dos tercios más larga y sus tramos se suceden sin huecos hasta la esclusa',()=>{
  assert.ok(S.WIDTH>=11600*1.6);const z=Abyss.ZONES;assert.ok(z.naufragio[1]===z.chimeneas[0]&&z.chimeneas[1]===z.estacion[0]&&z.estacion[1]===S.WIDTH);
  for(let x=9000;x<S.WIDTH;x+=20)for(const id of Object.keys(z))assert.ok(Math.abs(Abyss.weight(id,x+20)-Abyss.weight(id,x))<.06,'el color cambia poco a poco');
  // Ningún tramo largo sin nada que hacer.
  const s=S.create({started:true}),xs=[...s.enemies.map(n=>n.x),...s.mines.map(m=>m.x)].sort((a,b)=>a-b);
  for(let i=1;i<xs.length;i++)assert.ok(xs[i]-xs[i-1]<420,'hueco en '+xs[i]);assert.ok(xs.at(-1)>17500);
  assert.equal(s.enemies.length,S.HOSTILES);for(const n of s.enemies)assert.equal(Reef.freeY(n.x,n.y,n.w*.4,n.h*.8),n.y,n.id);
  assert.equal(new Set(s.enemies.map(n=>n.id)).size,s.enemies.length);
});
test('de punta a punta se puede nadar hasta el submarino y hay cinco sonares por el camino',()=>{
  const g=quiet(game({started:true,x:10800,y:2700}));tick(g,60,()=>({right:g.p.x<18850,run:true,down:g.p.y<2880,up:g.p.y>2905}),()=>g.s.airlock<0);
  assert.ok(g.s.airlock>=0,'llega a la esclusa');assert.equal(S.INSIDE,5);
  for(const st of S.stations.slice(0,5))assert.equal(Reef.freeY(st.x,st.y,44,46),st.y);
  const old=S.create({started:true,inside:true,checkpoint:3});assert.equal(old.checkpoint,S.INSIDE,'una partida de antes conserva el punto de control del Capitán');
  assert.equal(S.create(S.snapshot(S.create({started:true,route:2,checkpoint:3}))).checkpoint,3);
});
test('quien se queda en la superficie recibe un GO hacia abajo y la corriente lo empuja al fondo',()=>{
  const g=quiet(game({started:true,x:3000,y:300}));tick(g,2,{right:true,run:true});assert.ok(g.s.shallow>1.6);
  tick(g,40,{right:true,up:true,run:true},()=>g.p.x<13000);assert.ok(g.p.y>Reef.seabed(g.p.x)-Abyss.CEILING-90,'no cruza por encima de todo');assert.equal(g.s.airlock,-1);
  const src=read('level-five-game.js');assert.match(src,/word:'GO',dir:0/);assert.ok(Go.pose(1,'GO',0,960).x>380&&Go.pose(1,'GO',0,960).x<480);
  const deep=quiet(game({started:true,x:3000,y:Reef.seabed(3000)-200}));tick(deep,3);assert.equal(deep.s.shallow,0);
});
test('la mina avisa, estalla en un radio amplio, hiere también a los enemigos y enciende a las vecinas',()=>{
  const g=game({started:true,x:900,y:420});g.s.hitWait=0;const near=Object.assign(g.s.enemies.find(n=>n.type==='sub'),{x:1240,y:440,homeX:1240,homeY:440}),away=g.s.enemies.find(n=>n.id==='sea-9');
  g.s.enemies=[near,away];g.s.mines=[{id:'a',x:1160,y:430,active:true,fuse:-1},{id:'b',x:1340,y:430,active:true,fuse:-1},{id:'c',x:2400,y:430,active:true,fuse:-1}];
  const hp=near.hp,rest=away.hp;g.p.x=1070;const seen=tick(g,.3);assert.ok(seen.some(v=>v.type==='mineArm'));assert.ok(g.s.mines[0].active,'da tiempo a salir');
  const boom=tick(g,1);assert.equal(boom.filter(v=>v.type==='mine').length,2,'la vecina salta después');assert.ok(!g.s.mines[1].active&&g.s.mines[2].active);
  assert.ok(near.hp<hp);assert.equal(away.hp,rest);assert.ok(g.e.hp<40);assert.ok(S.MINE.wave>=150);
  const f=g.s.effects.find(q=>q.color==='mine');assert.ok(f.max>=2&&f.size===S.MINE.wave);
});
test('los disparos son proyectiles con estela, los torpedos guían y se pueden interceptar',()=>{
  const g=quiet(game({started:true,x:900,y:420}));const t={x:1300,y:420,vx:-215,vy:0,enemy:true,damage:1,life:5,type:'torpedo',homing:.75,age:0};g.s.bullets=[t];g.p.y=560;
  tick(g,.6);assert.ok(t.vy>20,'corrige el rumbo');assert.ok(Math.abs(Math.hypot(t.vx,t.vy)-215)<1);
  const mine={x:t.x-60,y:t.y,vx:400,vy:0,life:2,damage:1,slot:3,enemy:false};g.s.bullets.push(mine);const ev=tick(g,.3);assert.ok(!g.s.bullets.includes(t));assert.ok(ev.some(v=>v.type==='boom'));
  assert.match(read('sea-renderer.js'),/fx\?\.shot\(c,s,b\)/);assert.match(read('sea-fx.js'),/const TORPEDO=\[371,545,98,32\]/);
});
test('las criaturas atacan de verdad: el calamar embiste y deja tinta, el tiburón herido muerde dos veces',()=>{
  const g=game({started:true}),n=g.s.enemies.find(q=>q.type==='squid');g.s.enemies=[n];g.s.mines=[];g.p.x=n.x-200;g.p.y=n.y;const acts=new Set();
  for(const v of tick(g,5))if(v.type==='creature')acts.add(v.act);assert.deepEqual([...acts],['warn','dash','ink']);assert.ok(g.s.ink.length);
  const h=game({started:true}),k=h.s.enemies.find(q=>q.type==='shark');h.s.enemies=[k];h.s.mines=[];h.e.developerInvulnerable=true;h.p.x=k.x-260;h.p.y=k.y;k.hp=k.maxHp*.5;
  assert.ok(tick(h,6).filter(v=>v.act==='rush').length>=2);
});
test('ningún animal del mar usa la voz del lobo y toda explosión se oye',()=>{
  for(const type of ['shark','squid'])assert.equal(Feel.matter({kind:'sea',type}),'sea');
  assert.ok(!Feel.VOICES.sea.some(v=>/wolf|Death/.test(v)));
  const g=quiet(game({started:true,x:900,y:420}));g.s.bullets=[{x:1000,y:Reef.seabed(1000)-4,vx:0,vy:300,life:2,damage:3,slot:6,enemy:false}];assert.ok(tick(g,.2).some(v=>v.type==='boom'));
  const src=read('level-five-game.js');for(const type of ['mine','boom','vent','creature','captainLand'])assert.ok(src.includes("ev.type==='"+type+"'"),type);
});
test('las fisuras avisan un segundo antes de quemar y los focos solo castigan a quien se queda',()=>{
  const v=Abyss.VENTS[2],g=quiet(game({started:true,x:v.x,y:Abyss.BED-120}));g.e.developerInvulnerable=false;g.s.hitWait=0;g.s.time=2.5;let warned=null,hit=null;
  tick(g,7,{},i=>{const q=Abyss.vent(v,g.s.time);if(q.phase==='warn'&&warned===null)warned=g.s.time;if(g.e.hp<40&&hit===null)hit=g.s.time;return hit===null;});
  assert.ok(warned!==null&&hit-warned>1,'aviso '+warned+' golpe '+hit);
  const h=quiet(game({started:true,x:17000,y:2700})),find=()=>{for(let i=0;i<Abyss.LAMPS.length;i++){const l=Abyss.LAMPS[i],a=Abyss.lampAngle(l,h.s.time,i);return{x:l.x+Math.cos(a)*200,y:l.y+Math.sin(a)*200+20};}};
  tick(h,.12,()=>{Object.assign(h.p,find());return{};});assert.equal(h.s.bullets.length,0,'cruzar el haz no basta');
  const ev=tick(h,1.2,()=>{Object.assign(h.p,find());return{};});assert.ok(ev.some(v=>v.type==='siren'));assert.equal(h.s.bullets.filter(b=>b.homing).length,2);
});
test('el Capitán añade salto con ondas, barrido y vapor, y cada uno se puede esquivar',()=>{
  const g=game({started:true,inside:true});g.e.developerInvulnerable=true;const seen=new Set();let top=S.FLOOR;g.p.x=300;
  tick(g,40,i=>({left:i%900<200,right:i%900>500&&i%900<700}),()=>{seen.add(g.s.boss.phase);top=Math.min(top,g.s.boss.y);if(g.s.time>14&&!g.s.boss.rage)g.s.boss.hp=g.s.boss.maxHp*.45;});
  for(const f of ['leapWarn','leap','land','sweepWarn','sweep','gun','recover'])assert.ok(seen.has(f),f);assert.ok(top<S.FLOOR-150);assert.equal(g.s.boss.y<=S.FLOOR,true);
  // Las ondas pasan por debajo de quien salta.
  const h=game({started:true,inside:true});h.s.hitWait=0;h.s.boss.frozen=9;h.p.x=400;h.s.waves=[{x:300,dir:1,age:0}];const hp=h.e.hp;tick(h,.7,i=>({jumpPressed:i===10}));assert.equal(h.e.hp,hp);
  const k=game({started:true,inside:true});k.s.hitWait=0;k.s.boss.frozen=9;k.p.x=400;k.s.waves=[{x:300,dir:1,age:0}];tick(k,.7);assert.ok(k.e.hp<hp);
  assert.ok(S.CAPTAIN>=200);
});
test('la caída del Capitán se ve entera antes de la escena final',()=>{
  const g=game({started:true,inside:true});tick(g,1);g.s.boss.hp=0;const first=tick(g,.05);assert.ok(first.some(v=>v.type==='captainDown'));assert.equal(g.s.ending,-1);
  const frames=[];let start=null;const ev=tick(g,6,{},i=>{if(g.s.ending>=0){start=i*dt;return false;}frames.push(S.captainPose(g.s.boss).frame);});
  assert.ok(start>3.3&&start<4.2,'dura '+start);assert.deepEqual([...new Set(frames)],[0,1,2,3,4,5,6,7]);assert.ok(ev.filter(v=>v.type==='boom').length>=4);assert.ok(ev.some(v=>v.type==='ending'));
  assert.equal(S.captainPose(g.s.boss,g.s.ending).frame,7);
  const mid=game({started:true,inside:true});tick(mid,1);mid.s.boss.hp=0;tick(mid,1);assert.ok(S.create(S.snapshot(mid.s,mid.p)).ending>=0,'recargar durante la caída no repite el combate');
});
test('sin el mini tanque se empieza como soldado, también al evaluar',()=>{
  assert.match(read('level-five-game.js'),/form:profile\.tankUnlocked\?'tank':'soldier'/);assert.match(read('evaluacion-juego.js'),/if\(level>5\)profile\.tankUnlocked=true/);
});
test('la azotea del epílogo no se desliza bajo la antena',()=>{
  const s=read('mission-late-scenes.js'),scene=s.slice(s.indexOf("{id:'antena'"),s.indexOf('MISIÓN 06 · EL ÚLTIMO CENTRO'));assert.match(scene,/roof\(c,v,t,'m5roof',\{u:\.45\}\)/);
});
test('la radio y las láminas de los tramos nuevos están conectadas',()=>{
  for(const id of ['wreck','vents','station'])assert.ok(Story.beats.some(b=>b.id===id));const src=read('level-five-game.js'),html=read('level-five.html');
  for(const f of ['naufragio','chimeneas','estacion']){assert.ok(src.includes('mission-05/'+f+'.webp'));assert.ok(fs.existsSync('assets/worlds/mission-05/'+f+'.webp'));}
  assert.ok(html.indexOf('sea-reef.js')<html.indexOf('sea-abyss.js')&&html.indexOf('sea-abyss.js')<html.indexOf('sea-war.js')&&html.indexOf('sea-fx.js')<html.indexOf('sea-renderer.js')&&html.indexOf('go-sign.js')>0);
});
