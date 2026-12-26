'use strict';
// El Buitre, subjefe de la misión 04, y lo demás que pidió su primera evaluación.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const R=require('../road-war'),B=require('../road-chopper'),S=require('../road-stage'),P=require('../physics'),C=require('../mission-combat'),Story=require('../mission-four-story');
const dt=1/60;
function ride(distance=B.AT-1,{slot=3,difficulty=1,awarded=[]}={}){
  const s=R.create({distance,awarded},difficulty),e=C.create({owned:[1,2,3,4,5,6],selected:slot,ammo:{3:900,4:900,5:900,6:90}}),p=Object.assign(P.createPlayer(),{x:200,y:414,lane:414,form:'soldier',grounded:true,jumps:0});
  s.wave=99;s.obstacles=[];const seen=[];
  return{s,e,p,seen,get hull(){return s.enemies.find(n=>n.type==='gunship');},get man(){return s.enemies.find(n=>n.type==='gunner');},
    run(seconds,input={},each){for(let i=0;i<seconds*60;i++){const now=typeof input==='function'?input(i):input;seen.push(...R.update(s,p,e,now,dt));if(each&&each(i)===false)return;}}};
}
const aim=g=>{const t=g.man&&!g.man.falling?{x:g.man.x,y:g.man.y-30}:g.hull&&{x:g.hull.cx,y:g.hull.cy};return t?{fire:true,fireHeld:true,pointer:t}:{};};

test('el Buitre corta el paso a mitad de camino, una sola vez, y la autopista sigue corriendo',()=>{
  const g=ride();g.e.developerInvulnerable=true;g.run(6);assert.ok(g.hull&&g.man);assert.equal(g.s.distance,B.AT);
  const scroll=g.s.scroll;g.run(1);assert.ok(g.s.scroll-scroll>300);assert.equal(g.s.distance,B.AT);
  assert.ok(R.CHECKPOINTS[0]<B.AT&&R.CHECKPOINTS[1]>B.AT);
  const past=ride(B.AT-1,{awarded:[B.ID]});past.run(3);assert.equal(past.hull,undefined);assert.ok(past.s.distance>B.AT+100);
  const old=ride(5200);old.run(2);assert.equal(old.hull,undefined,'quien ya había pasado no vuelve atrás');
  const resumed=ride(B.AT);resumed.run(.1);assert.ok(resumed.hull,'recargar en mitad del combate lo repite');
});
test('los baches que ya se ven siguen llegando mientras dura el combate',()=>{
  const g=ride();g.e.developerInvulnerable=true;g.s.obstacles=[{id:0,distance:B.AT+90,lane:366,type:'pothole',used:false},{id:1,distance:B.AT+900,lane:366,type:'ramp',used:false}];
  g.run(1);const x=g.s.obstacles[0].x;g.run(.5);assert.ok(g.s.obstacles[0].x<x-150);assert.ok(g.s.obstacles[1].x>1140,'lo que no se veía espera');
});
test('abatido el artillero, cae girando, toca el asfalto, rebota y se queda atrás',()=>{
  const g=ride();g.e.developerInvulnerable=true;g.run(4);const man=g.man,from=man.y;R.damage(man,999);let turned=0,ground=0,last=man.x;
  g.run(4,{},()=>{if(!man.falling)return;turned=Math.max(turned,Math.abs(man.falling.spin));if(man.y>=man.falling.ground-.5)ground++;assert.ok(man.x<=last+1);last=man.x;assert.ok(man.y<=man.falling.ground+.01);});
  assert.ok(from<230&&turned>4&&ground>20);assert.ok(man.gone&&!g.man,'sale de escena con la calzada');
  for(const type of ['gunnerDown','bodyFall'])assert.equal(g.seen.filter(v=>v.type===type).length,1,type);
  assert.equal(g.seen.filter(v=>v.type==='points'&&v.id===B.GUNNER).length,1);assert.ok(g.hull.hp>0);
});
test('sin artillero el aparato da la vuelta de forma continua y ataca con cohetes y pasadas bajas',()=>{
  const g=ride();g.e.developerInvulnerable=true;g.run(4);R.damage(g.man,999);let yaw=g.hull.yaw,cx=g.hull.cx,cy=g.hull.cy;const phases=new Set(),shots={rocket:0,gun:0},known=new Set();let low=0;
  g.run(16,{},()=>{const n=g.hull;assert.ok(Math.abs(n.yaw-yaw)<6&&Math.abs(n.cx-cx)<14&&Math.abs(n.cy-cy)<14,'sin saltos');yaw=n.yaw;cx=n.cx;cy=n.cy;phases.add(n.phase);low=Math.max(low,n.y);
    for(const b of g.s.bullets)if(b.enemy&&!known.has(b)){known.add(b);shots[b.tankMissile?'rocket':'gun']++;}});
  assert.equal(Math.round(g.hull.yaw),-180);for(const f of ['turn','rockets','strafe'])assert.ok(phases.has(f),f);
  assert.ok(shots.rocket>=4&&shots.gun>=10);assert.ok(low>320,'baja al alcance de garras y puños');
});
test('las bombas dejan siempre un carril libre',()=>{
  const g=ride();g.e.developerInvulnerable=true;const lanes=[];
  g.run(24,{},()=>{for(const b of g.s.grenades)if(b.bomb&&!b.seen){b.seen=true;lanes.push([g.hull.cycle,b.ty]);}});
  for(const c of new Set(lanes.map(l=>l[0]))){const own=lanes.filter(l=>l[0]===c);assert.ok(own.length>=4);assert.equal(new Set(own.map(l=>l[1])).size,2,'ciclo '+c);}
  assert.ok(lanes.length>=8);
});
test('derribado, gira, se estrella, deja suministros y la persecución continúa',()=>{
  const g=ride();g.e.developerInvulnerable=true;g.run(4);R.damage(g.man,999);g.run(2);const start=g.hull.yaw;R.damage(g.hull,9999);let spin=0;const hull=g.hull;
  g.run(6,{},()=>{spin=Math.max(spin,Math.abs(hull.yaw-start));});
  assert.ok(spin>900);assert.ok(!g.hull);assert.ok(g.s.distance>B.AT);assert.ok(g.s.awarded.has(B.ID));
  assert.equal(g.seen.filter(v=>v.type==='chopperCrash').length,1);assert.equal(g.seen.filter(v=>v.type==='points'&&v.id===B.ID).length,1);
  assert.equal(R.tally(g.s).fallen,0,'el parte sigue contando los vehículos de la escolta');
  const saved=JSON.parse(JSON.stringify(R.snapshot(g.s)));assert.ok(saved.awarded.includes(B.ID));
});
test('todas las armas de fuego lo derriban en un tiempo razonable y ninguna lo borra al instante',()=>{
  for(const [slot,least,most] of [[3,18,75],[4,12,70],[5,8,60]]){
    const g=ride(B.AT-1,{slot});g.e.developerInvulnerable=true;if(slot===4)g.p.x=560;let t=0;g.run(120,()=>aim(g),i=>{t=i/60;return !(g.s.awarded.has(B.ID));});
    assert.ok(t>least&&t<most,'arma '+slot+': '+t.toFixed(1)+' s');if(process.env.MEDIR)console.log('arma',slot,t.toFixed(1),'s');
  }
});
test('lobo y luchador también lo alcanzan en la pasada baja',()=>{
  for(const form of ['wolf','fighter']){const g=ride();g.e.developerInvulnerable=true;g.p.form=form;g.run(4);R.damage(g.man,999);const hp=g.hull.maxHp;
    g.run(26,i=>({fire:i%20<3,right:g.hull&&g.p.x<g.hull.cx-(form==='wolf'?120:60),up:true,jumpPressed:g.hull?.phase==='strafe'&&i%40===0}));assert.ok(!g.hull||g.hull.hp<hp,form);}
});
test('hacia atrás la moto va más deprisa que hacia delante',()=>{
  const go=input=>{const g=ride(500);g.p.x=450;g.run(1,input);return Math.abs(g.p.x-450);};
  assert.ok(go({left:true})>go({right:true})*1.3);assert.equal(R.AHEAD,210);
});
test('en la salida no queda ningún arma suelta en la calzada',()=>{
  const g=ride(R.LENGTH);g.e.developerInvulnerable=true;g.run(4);g.s.pickups.push({id:'x',type:'ammo',slot:5,x:600,y:414,taken:false});R.damage(g.s.boss,99999);g.run(.2);
  assert.ok(g.s.ending>=0);assert.equal(g.s.pickups.length,0);g.run(8);assert.equal(g.s.pickups.length,0);
});
test('la hoja, las luces y la radio del Buitre están conectadas',()=>{
  const game=fs.readFileSync('level-four-game.js','utf8'),html=fs.readFileSync('level-four.html','utf8');
  assert.ok(html.indexOf('road-chopper.js')>0&&html.indexOf('road-chopper.js')<html.indexOf('road-war.js')&&html.indexOf('road-war.js')<html.indexOf('road-stage.js'));
  for(const file of ['helicoptero-negro.webp','enemigo-torreta-v1.png','enemigos-embestida-v1.png']){assert.ok(game.includes(file));assert.ok(fs.existsSync('assets/sprites/'+file));}
  for(const yaw of [0,-15,-90,-180,-1330])assert.ok(B.frameOf(yaw)>=0&&B.frameOf(yaw)<24);assert.equal(B.frameOf(-180),12);
  const g=ride();g.run(4);assert.ok(S.lights(g.s,g.p).length>B.lights(g.s).length&&B.lights(g.s).length>0);
  for(const id of ['buitre','artillero','buitreDown'])assert.ok(Story.beats.some(b=>b.id===id));
});
