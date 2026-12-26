// Misión 07: casco abierto, baterías, celdas, incubadoras, crías y un Soberano menos previsible.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const S=require('../space-world'),H=require('../space-hull'),Stage=require('../space-stage'),P=require('../physics'),C=require('../mission-combat'),V=require('../powers'),N=require('../enemies'),Pose=require('../sovereign-animation');
const DT=1/120,view={left:-9999,right:99999,top:-999,bottom:999};
function setup(floor=0,saved={}){const s=S.create({floor,started:true,...saved}),p=P.createPlayer(),e=C.create({owned:[1,3],selected:3,ammo:{3:200}});p.form='soldier';S.configure(s,p,e);return{s,p,e,power:V.create(),profile:{owned:[],levels:{}}};}
const alone=g=>{for(const n of g.s.enemies){n.hp=0;n.death=0;g.s.awarded.add(n.id);}};
const place=(g,x)=>Object.assign(g.p,{x,y:S.FLOOR,vx:0,vy:0,grounded:true,ground:g.s.geometry.platforms[0]});
function run(g,seconds,each){const out=[];for(let i=0;i<seconds/DT;i++){out.push(...S.update(g.s,g.p,g.e,{},DT));each?.();}return out;}
const shoot=(g,x,y,vx)=>{g.e.bullets.push({x,y,vx,vy:0,life:1,slot:3,damage:1});for(let i=0;i<30&&g.e.bullets.length;i++)C.update(g.e,g.p,{},DT,g.s.geometry.platforms,g.power,g.profile,view);};

test('ningún objeto nuevo tapa una baliza, un premio, una pasarela baja ni la esclusa',()=>{
 for(const floor of [0,1]){
  const taken=[140,...[2500,4800,7300].filter(x=>x<S.widths[floor]-500),...S.pickups({floor,supplySlots:S.create({}).supplySlots}).map(i=>i.x),S.widths[floor]-155];
  if(floor===Stage.TANKS.floor)taken.push(...Stage.TANKS.slots.map(t=>t.x));
  const list=[...H.GUNS[floor],...H.CELLS[floor],...H.EGGS[floor]];
  for(const x of list)for(const t of taken)assert.ok(Math.abs(x-t)>=60,floor+': '+x+' junto a '+t);
  list.sort((a,b)=>a-b).forEach((x,i)=>assert.ok(!i||x-list[i-1]>=80,floor+': separados '+x));
  for(const x of [...H.GUNS[floor],...H.EGGS[floor]])for(const pl of S.geometry(floor).platforms.slice(1))assert.ok(x<pl.x-50||x>pl.x+pl.w+50,floor+': '+x+' bajo una pasarela');
 }
});
test('la batería marca el suelo, dispara a las marcas y deja tiempo para salir',()=>{
 const g=setup(0);alone(g);place(g,H.GUNS[0][0]-260);g.e.hp=g.e.maxHp=99;g.e.invincible=0;let marked=null,landed=null,t=0;
 const events=run(g,4.4,()=>{t+=DT;const gun=g.s.guns['gun-0-0'];if(marked===null&&gun?.marks.length)marked=t;if(landed===null&&g.e.explosions.length)landed=t;});
 assert.ok(events.some(v=>v.type==='gun'&&v.act==='charge')&&events.some(v=>v.type==='gun'&&v.act==='fire'));
 assert.ok(landed-marked>1.2,'aviso de '+(landed-marked).toFixed(2)+' s');assert.ok(g.e.hp<99,'quedarse quieto duele');
 const q=setup(0);alone(q);place(q,H.GUNS[0][0]-260);q.e.hp=q.e.maxHp=99;q.e.invincible=0;run(q,3.2,()=>{if(q.s.guns['gun-0-0']?.marks.length)q.p.x=H.GUNS[0][0]-20;});assert.equal(q.e.hp,99,'salir de las marcas libra');
 const far=setup(0);alone(far);place(far,H.GUNS[0][0]-700);assert.ok(!run(far,3).some(v=>v.type==='gun'),'no dispara a quien no la ve');
});
test('la batería se destruye a tiros una sola vez y sigue rota al reanudar',()=>{
 const g=setup(0);alone(g);const x=H.GUNS[0][0];place(g,x-200);g.e.invincible=999;const events=[];
 for(let i=0;i<H.GUN.hp+2;i++){events.push(...S.update(g.s,g.p,g.e,{},DT));shoot(g,x-70,430,900);}
 events.push(...run(g,DT*2));assert.equal(events.filter(v=>v.type==='points'&&v.amount===400).length,1,'el aviso del último tiro no se pierde');assert.ok(g.s.broken.has('gun-0-0'));
 const back=S.create(JSON.parse(JSON.stringify(S.snapshot(g.s,g.p))));assert.ok(back.broken.has('gun-0-0'));assert.ok(!H.breakables(back).some(b=>b.key==='gun-0-0'));assert.equal(S.create({broken:'no'}).broken.size,0);
});
test('una celda hiere a la tripulación de cerca y arrastra lo que tiene al lado',()=>{
 const g=setup(0);alone(g);const x=H.CELLS[0][0],n=g.s.enemies[0];Object.assign(n,{x:x+50,y:S.FLOOR,hp:n.maxHp});g.s.awarded.delete(n.id);place(g,x-300);run(g,DT);
 shoot(g,x-40,450,900);assert.ok(g.s.broken.has('cell-0-0'));assert.equal(n.hp,0,'el tripulante cae');assert.ok(g.e.explosions.length>0);
 const q=setup(0);alone(q);q.e.invincible=0;q.e.hp=q.e.maxHp=9;place(q,H.CELLS[0][0]-30);H.damage(q.s,H.breakables(q.s).find(b=>b.type==='cell'),1,q.p,q.e,()=>{});assert.ok(q.e.hp<9,'de cerca también hiere al cazador');
});
test('la incubadora avisa un segundo antes de abrirse; rota a tiempo, no sale nada',()=>{
 const g=setup(1);alone(g);place(g,H.EGGS[1][0]-150);g.e.invincible=999;let events=run(g,.8);assert.ok(events.some(v=>v.type==='egg'&&v.act==='crack'));assert.equal(g.s.enemies.filter(n=>n.kind==='larva').length,0);
 events=run(g,.4);assert.ok(events.some(v=>v.type==='egg'&&v.act==='hatch'));assert.equal(g.s.enemies.filter(n=>n.kind==='larva').length,1);
 const q=setup(1);alone(q);const x=H.EGGS[1][0];place(q,x-320);run(q,DT);for(let i=0;i<H.EGG.hp;i++){shoot(q,x-60,420,900);run(q,DT);}
 assert.ok(q.s.broken.has('egg-1-0'));place(q,x-100);run(q,2);assert.equal(q.s.enemies.filter(n=>n.kind==='larva').length,0);
});
test('la cría corre, se agacha antes de saltar, no atraviesa el suelo y cae con dos tiros',()=>{
 const n=H.larva('cria-x',900,S.FLOOR,1),p={x:500,y:S.FLOOR},states=[];let last=n.x;
 for(let i=0;i<6/DT;i++){H.updateLarva(n,p,DT,9000);if(states.at(-1)!==n.state)states.push(n.state);assert.ok(n.y<=S.FLOOR);assert.ok(Math.abs(n.x-last)<=H.BITE.leap*DT*1.5+1e-6);last=n.x;}
 for(const k of ['run','crouch','leap','rest'])assert.ok(states.includes(k),states.join());assert.equal(states[states.indexOf('leap')-1],'crouch','siempre avisa');
 N.damage(n,1);assert.ok(n.hp>0);N.damage(n,1);assert.equal(n.hp,0);for(let i=0;i<120;i++)H.updateLarva(n,p,DT,9000);assert.equal(n.death,0);
});
test('el Soberano enseña sus siete ataques en orden y, encendido, llama a dos crías como mucho',()=>{
 const g=setup(2);place(g,350);g.e.hp=g.e.maxHp=9999;const phases=[];let most=0,litters=0;
 for(let i=0;i<60/DT;i++){g.e.invincible=9;g.p.x=350;if(i===Math.round(24/DT))g.s.boss.hp=g.s.boss.maxHp*.45;for(const ev of S.update(g.s,g.p,g.e,{},DT))if(ev.type==='brood')litters++;
  if(phases.at(-1)!==g.s.boss.phase)phases.push(g.s.boss.phase);const live=g.s.enemies.filter(n=>n.kind==='larva'&&n.hp>0);most=Math.max(most,live.length);if(g.s.boss.active&&g.s.boss.phase!=='arrival')assert.equal(g.e.enemies.includes(g.s.boss),!g.s.boss.hidden,'solo se le hiere a la vista');if(i%600===0)for(const n of live)N.damage(n,9);}
 const attacks=phases.filter(f=>['lash','wave','laser','pods','bite','under','ceiling'].includes(f)).join();assert.ok(attacks.startsWith('lash,wave,laser,under,pods,bite,ceiling'),attacks);
 assert.ok(litters>=1&&most===2,litters+' '+most);
 for(const phase of ['broodWarn','brood'])for(let age=0;age<1.2;age+=.1){const f=Pose.pose({phase,age,anim:age});assert.equal(f.sheet,'attack');assert.ok(f.index>=18&&f.index<24);}
});
test('nadie dispara desde donde la cámara cercana no llega',()=>{
 const s=S.create({started:true}),n={...s.enemies.find(v=>v.kind==='alien'),x:1000,shot:0},bullets=[];
 S.enemyUpdate(n,{x:1000-S.RANGE-60,y:S.FLOOR},DT,bullets);assert.equal(bullets.length,0);n.shot=0;S.enemyUpdate(n,{x:1000-S.RANGE+60,y:S.FLOOR},DT,bullets);assert.equal(bullets.length,1);
});
test('la página carga las piezas nuevas en orden y todas existen',()=>{
 const html=fs.readFileSync('level-seven.html','utf8'),at=f=>html.indexOf('src="'+f+'"'),code=fs.readFileSync('space-renderer.js','utf8');
 assert.ok(at('space-hull.js')>0&&at('space-hull.js')<at('space-world.js')&&at('space-fx.js')<at('space-renderer.js')&&at('key-prompt.js')>0&&at('go-sign.js')>0);
 for(const file of ['worlds/mission-07/orbita','worlds/mission-07/costilla','worlds/mission-07/agujas','sprites/pasarela-nave','sprites/bateria-nave','sprites/celda-plasma','sprites/incubadora','sprites/cria-soberano']){assert.ok(code.includes('assets/'+file+'.webp'),file);assert.ok(fs.existsSync('assets/'+file+'.webp'),file);}
 const six=fs.readFileSync('level-six.html','utf8');assert.ok(six.indexOf('src="key-prompt.js"')>0,'la misión 06 comparte la tecla');
});
