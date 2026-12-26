// Lo pedido en la evaluación de la misión 06 (P-0032 a P-0040).
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const M=require('../mall-world'),W=require('../mall-watch'),Stage=require('../mall-stage'),P=require('../physics'),C=require('../mission-combat'),V=require('../powers'),N=require('../enemies');
const DT=1/120,view={left:-9999,right:9999,top:-999,bottom:999};
function setup(floor=0,saved={}){const s=M.create({floor,started:true,...saved}),p=P.createPlayer(),e=C.create({owned:[1,3],selected:3,ammo:{3:200}});p.form='soldier';M.configure(s,p,e);return{s,p,e,power:V.create(),profile:{owned:[],levels:{}}};}
const alone=g=>{for(const n of g.s.enemies)n.hp=0;for(const n of g.s.enemies){n.death=0;g.s.awarded.add(n.id);}};
function run(g,seconds,input={}){const out=[];for(let i=0;i<seconds/DT;i++){M.stepPlayer(g.s,g.p,input,DT);out.push(...M.update(g.s,g.p,g.e,input,DT));}return out;}
const shoot=(g,x,y,vx,damage=1)=>{g.e.bullets.push({x,y,vx,vy:0,life:1,slot:3,damage});for(let i=0;i<30&&g.e.bullets.length;i++)C.update(g.e,g.p,{},DT,g.s.geometry.platforms,g.power,g.profile,view);};
const place=(g,x)=>{Object.assign(g.p,{x,y:M.FLOOR,vx:0,grounded:true,ground:g.s.geometry.platforms[0]});};

test('cruzar el detector da la alarma y llama a alguien; roto a tiros, no suena',()=>{
 const g=setup(1);alone(g);place(g,150);g.e.invincible=99;let events=run(g,.1);assert.ok(!(g.s.alarm>0));
 place(g,Stage.ARCHES[1].gate+4);events=run(g,2);
 assert.ok(events.some(v=>v.type==='scan')&&events.some(v=>v.type==='alarm'));assert.ok(g.s.alarm>0,'las luces siguen girando');
 assert.ok(g.s.enemies.some(n=>n.id==='mall-alarm-1'&&n.kind==='squire'&&n.hp>0),'llega un escudero');
 const q=setup(1);alone(q);place(q,150);run(q,.05);
 for(let i=0;i<W.ARCH_HP;i++){shoot(q,200,440,900);run(q,DT*2);}
 assert.ok(q.s.broken.has('arch-1'),'el detector se rompe');place(q,Stage.ARCHES[1].gate+4);
 assert.ok(!run(q,2).some(v=>v.type==='alarm'));assert.ok(!q.s.enemies.some(n=>n.id==='mall-alarm-1'));
 const back=M.create(JSON.parse(JSON.stringify(M.snapshot(q.s,q.p))));assert.ok(back.scans[1]>=0&&back.broken.has('arch-1'),'sigue roto al reanudar');
});
test('la primera alarma suena también al saltar la entrada',()=>{
 const g=setup(0,{started:false});M.skipIntro(g.s,g.p);const events=run(g,.05);assert.ok(events.some(v=>v.type==='alarm')&&g.s.alarm>0);
});
test('una cámara que fija al cazador llama a un guardia una sola vez y se apaga de un tiro',()=>{
 const g=setup(0);alone(g);g.e.invincible=9999;const x=W.CAMERAS[0][1];place(g,x);const events=run(g,9);
 assert.equal(events.filter(v=>v.type==='camera'&&v.act==='call').length,1);assert.equal(g.s.enemies.filter(n=>n.id==='mall-cam-0-1').length,1);
 const q=setup(0);alone(q);place(q,x);run(q,DT*2);shoot(q,x-60,W.CAM.y+2,900);const after=run(q,3);
 assert.ok(q.s.broken.has('cam-0-1'));assert.ok(after.some(v=>v.type==='points'&&v.amount===100),'el aviso del tiro no se pierde');assert.ok(!after.some(v=>v.type==='camera'));
 const hidden=setup(0);alone(hidden);place(hidden,x);hidden.p.cloak=99;assert.ok(!run(hidden,4).some(v=>v.type==='camera'),'camuflado no lo ve');
});
test('las máquinas se rompen a tiros o a golpes y sueltan algo que se recoge',()=>{
 const g=setup(0);alone(g);const x=W.MACHINES[0][0];place(g,x-90);run(g,DT*2);
 for(let i=0;i<W.MACHINE.hp;i++){shoot(g,x-60,430,900);run(g,DT*2);}
 assert.ok(g.s.broken.has('vend-0-0'));assert.equal(g.s.drops.length,1);run(g,1.5);
 assert.ok(Math.abs(g.s.drops[0].y-M.FLOOR)<1,'cae al suelo');place(g,g.s.drops[0].x);assert.ok(run(g,.1).some(v=>v.type==='pickup'));assert.equal(g.s.drops.length,0);
 const q=setup(0);alone(q);place(q,x-34);run(q,DT*2);const box=q.e.streetTargets.find(b=>b.key==='vend-0-0');assert.ok(box.breakable&&!box.vehicle);
 box.impact(null,3);run(q,DT);assert.ok(q.s.broken.has('vend-0-0'),'a golpes también');
});
test('el escudo para las balas de frente, no por la espalda, ni cuando descansa',()=>{
 const g=setup(0),n=g.s.enemies.find(v=>v.kind==='squire');g.e.enemies=[n];n.facing=-1;const full=n.hp;
 shoot(g,n.x-60,n.y-25,900);assert.ok(Math.abs(full-n.hp-.2)<1e-9,'de frente pasa la quinta parte');assert.ok(n.block>0&&n.hit===0);
 const after=n.hp;shoot(g,n.x+60,n.y-25,-900);assert.ok(Math.abs(after-n.hp-1)<1e-9,'por la espalda entra entera');
 n.shielded=false;const tired=n.hp;shoot(g,n.x-60,n.y-25,900);assert.ok(Math.abs(tired-n.hp-1)<1e-9);
});
test('el escudero avisa, embiste sin saltos, se cansa y vuelve; nunca sale del pasillo',()=>{
 const g=setup(0),n=g.s.enemies.find(v=>v.kind==='squire');for(const v of g.s.enemies)if(v!==n)v.hp=0;place(g,n.x-230);g.e.hp=g.e.maxHp=99;
 const states=[];let last=n.x,hurt=0;
 for(let i=0;i<14/DT;i++){g.e.invincible=Math.max(0,g.e.invincible-DT);const hp=g.e.hp;M.update(g.s,g.p,g.e,{},DT);if(g.e.hp<hp)hurt++;if(states.at(-1)!==n.state)states.push(n.state);
  assert.ok(Math.abs(n.x-last)<=W.MOVE.speed*DT*1.5+1e-6,'sin saltos');last=n.x;assert.ok(n.x>=150&&n.x<=M.escalator(0).entry);}
 assert.ok(['brace','charge','tired','march'].every(k=>states.includes(k)),states.join());assert.ok(hurt>0,'la embestida duele');
 assert.equal(N.contact(n,{...g.p,x:n.x,y:n.y},[],()=>null),false,'rozarlo no hiere');
});
test('el parte cuenta a los escuderos y a quien llega por la alarma, también al reanudar',()=>{
 const g=setup(1);g.e.invincible=9999;place(g,300);run(g,2);const t=M.tally(g.s);assert.equal(t.total,40);
 const back=M.create(JSON.parse(JSON.stringify(M.snapshot(g.s,g.p))));assert.ok(back.enemies.some(n=>n.id==='mall-alarm-1'));assert.equal(M.tally(back).total,40);
 const odd=M.create({floor:1,started:true,calledGuards:[null,{id:'x',kind:'rifle',x:1,hp:1},{id:'mall-cam-1-0',kind:'mallGiant',x:1,hp:1}],broken:'no'});assert.equal(odd.enemies.filter(n=>n.called).length,0);
});
test('las piezas nuevas existen, se cargan en orden y la plancha tiene el tamaño que lee el dibujo',()=>{
 const html=fs.readFileSync('level-six.html','utf8'),at=f=>html.indexOf('src="'+f+'"');
 assert.ok(at('enemies.js')<at('mall-watch.js')&&at('mall-stage.js')<at('mall-watch.js')&&at('mall-watch.js')<at('mall-world.js'));assert.ok(at('mall-fx.js')>0&&at('mall-fx.js')<at('mall-renderer.js'));
 const code=fs.readFileSync('mall-renderer.js','utf8');for(const file of ['worlds/mission-06/portico','sprites/expendedora-3','sprites/camara-vigilancia-9','sprites/escudero-pasos','sprites/escudero-acciones']){assert.ok(code.includes('assets/'+file+'.webp'),file);assert.ok(fs.existsSync('assets/'+file+'.webp'),file);}
 assert.match(code,/archway\(c,neighbour,true\)/,'el poste delantero de la otra planta también se pinta');
});
test('el salón Arcade dice cómo jugar y se maneja con el teclado',()=>{
 const ui=fs.readFileSync('mall-arcade-ui.js','utf8'),game=fs.readFileSync('level-six-game.js','utf8');
 assert.match(ui,/▶ JUGAR/);assert.match(ui,/\(\?:Digit\|Numpad\)/);assert.match(ui,/¿LISTO\?/);assert.match(game,/▶ JUGAR · Salón Arcade/);
});
