'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const S=require('../space-world'),F=require('../sovereign-fight'),A=require('../sovereign-animation'),P=require('../physics'),C=require('../mission-combat'),dt=1/120,FLOOR=S.FLOOR;
function duel({rage=false,x=350}={}){
 const s=S.create({floor:2,checkpoint:2,started:true,x,y:FLOOR}),p=P.createPlayer(),e=C.create({owned:[1,3],selected:3,ammo:{3:50}});p.form='soldier';S.configure(s,p,e);
 Object.assign(s.boss,{active:true,phase:'glide',age:0,rage});e.hp=e.maxHp=9999;e.invincible=0;return{s,p,e,b:s.boss};
}
const step=(g,input={})=>{g.p.hurt=Math.max(0,(g.p.hurt||0)-dt);P.step(g.p,input,dt,g.s.geometry.platforms,{anchors:[],ladders:[]});g.e.invincible=Math.max(0,(g.e.invincible||0)-dt);S.update(g.s,g.p,g.e,input,dt);return g.s.events;};
const cast=(g,kind)=>{g.b.turn=20;g.b.bag=[kind];g.b.last=null;g.b.count=0;g.b.phase='glide';g.b.age=9;step(g);};
const until=(g,phase,input,limit=8)=>{for(let i=0;i<limit/dt;i++){if(g.b.phase===phase)return true;step(g,typeof input==='function'?input():input);}return false;};

test('el Soberano recorre toda la sala, por el suelo, por debajo y por el techo',()=>{
 const g=duel();let min=999,max=0,low=0,high=FLOOR,gone=0,travel=0,last=g.b.x;
 for(let i=0;i<60/dt;i++){g.e.invincible=9;g.p.x=480+330*Math.sin(i*dt*.45);g.p.y=FLOOR;S.update(g.s,g.p,g.e,{},dt);const b=g.b;min=Math.min(min,b.x);max=Math.max(max,b.x);if(b.hidden)gone++;if(b.flip)high=Math.min(high,b.y);travel+=Math.abs(b.x-last);assert.ok(Math.abs(b.x-last)<12.5,'sin saltos de sitio '+b.phase);last=b.x;}
 assert.ok(min<260&&max>700,min+'–'+max);assert.ok(travel>4000,'se mueve de verdad: '+Math.round(travel));assert.ok(high<=F.HANG&&gone>0);
});
test('ataca mucho más seguido que antes y todavía más encendido',()=>{
 // El jefe anterior daba 17 ataques y unos 25 peligros por minuto.
 const count=rage=>{const g=duel({rage}),seen=new Set();let n=0,last=null;for(let i=0;i<60/dt;i++){g.e.invincible=9;g.p.x=350;S.update(g.s,g.p,g.e,{},dt);for(const h of g.s.hazards)if(h.type!=='burst')seen.add(h);if(g.b.phase!==last){last=g.b.phase;if(['lash','wave','laser','pods','bite','rise','drop'].includes(last))n++;}}return[n,seen.size];};
 const calm=count(false),mad=count(true);if(process.env.SOB)console.log(calm,mad);assert.ok(calm[0]>=21&&calm[1]>=45,'en calma '+calm);assert.ok(mad[0]>calm[0]*1.2&&mad[1]>calm[1]*1.3,'encendido '+mad+' frente a '+calm);
});
test('todo golpe se avisa al menos seis décimas, también encendido',()=>{
 for(const table of [F.TIMES,F.MAD])for(const [phase,time]of Object.entries(table))if(/^(lash|wave|laser|pods|bite|rise|drop)Warn$/.test(phase))assert.ok(time>=.6,phase+' '+time);
});
test('el chapuzón: no se le ve ni se le hiere, brota donde marca y salir de la columna lo evita',()=>{
 for(const run of [0,1]){
  const g=duel();cast(g,'dive');assert.ok(until(g,'under'));assert.ok(!g.e.enemies.includes(g.b));assert.ok(until(g,'riseWarn'));const mark=g.b.targets[0],hp=g.e.hp;assert.ok(Math.abs(mark-g.p.x)<60,'sale bajo Cap');
  const dir=g.p.x>=mark&&mark<700?1:mark>260?-1:1;until(g,'rise',run?(dir>0?{right:true}:{left:true}):{});for(let i=0;i<.5/dt;i++)step(g,run?(dir>0?{right:true}:{left:true}):{});
  assert.equal(g.b.x,mark);assert.equal(g.e.hp<hp,!run,'corre '+run);assert.ok(g.e.enemies.includes(g.b));
 }
});
test('del techo suelta cápsulas, cae donde marcó y levanta una onda a cada lado',()=>{
 for(const run of [0,1]){
  const g=duel();cast(g,'climb');assert.ok(until(g,'ceiling'));let pods=0;const seen=new Set();for(let i=0;i<6/dt&&g.b.phase!=='dropWarn';i++){step(g);g.e.invincible=9;for(const h of g.s.hazards)if(h.type==='pod'&&!seen.has(h)){seen.add(h);pods++;}}
  assert.ok(pods>=2);assert.equal(g.b.phase,'dropWarn');assert.ok(g.b.flip);g.s.hazards=[];g.e.invincible=0;const mark=g.b.targets[0],hp=g.e.hp,dir=mark<480?1:-1;if(!run)g.p.x=mark;
  for(let i=0;i<3/dt&&g.b.phase!=='land';i++)step(g,run?(dir>0?{right:true}:{left:true}):{});
  assert.equal(g.b.y,FLOOR);assert.equal(g.b.flip,false);assert.equal(g.e.hp<hp,!run);assert.deepEqual(g.s.hazards.filter(h=>h.type==='wave'&&!(h.age>0)).map(h=>Math.sign(h.vx)).sort(),[-1,1]);
 }
});
test('el mordisco se salta y los tentáculos dejan hueco entre marca y marca',()=>{
 const g=duel({x:480});g.b.x=740;cast(g,'bite');assert.ok(Math.abs(g.p.x-g.b.targets[0])<g.b.reach);let hp=g.e.hp;until(g,'bite');for(let i=0;i<.7/dt;i++)step(g);assert.ok(g.e.hp<hp,'alcanza a quien se queda');
 const j=duel({x:480});j.b.x=740;cast(j,'bite');hp=j.e.hp;for(let i=0;i<4/dt&&j.b.phase!=='glide';i++)step(j,(v=>({jumpPressed:v&&j.p.grounded,jumpHeld:v||!j.p.grounded}))(j.b.phase==='biteWarn'&&j.b.age>F.limit(j.b,'biteWarn')-.2));assert.equal(j.e.hp,hp,'un salto a tiempo lo evita');
 const t=duel();cast(t,'lash');const marks=t.b.targets.slice();assert.ok(marks.length>=4);for(let i=1;i<marks.length;i++)assert.ok(marks[i]-marks[i-1]-2*F.REACH.lash>=40);
 hp=t.e.hp;t.p.x=marks[1]+F.REACH.step/2;until(t,'lash');for(let i=0;i<1.4/dt;i++){t.s.hazards=t.s.hazards.filter(h=>h.type==='tentacle');step(t);if(t.b.phase!=='lash')break;}assert.equal(t.e.hp,hp);
});
test('a media vida ruge, se enciende una vez y devuelve parte de la vida',()=>{
 const g=duel();g.e.maxHp=100;g.e.hp=40;g.b.hp=g.b.maxHp*.49;let rage=0,roar=false;for(let i=0;i<6/dt;i++){g.e.invincible=9;rage+=step(g).filter(v=>v.type==='rage').length;roar||=g.b.phase==='roar';}
 assert.equal(rage,1);assert.ok(roar);assert.equal(g.e.hp,60);
});
test('muera donde muera, acaba en el suelo y a la vista para la escena final',()=>{
 for(const kind of ['climb','dive','bite']){const g=duel();cast(g,kind);until(g,{climb:'ceiling',dive:'riseWarn',bite:'bite'}[kind]);step(g);g.b.hp=0;for(let i=0;i<1/dt;i++)S.update(g.s,g.p,g.e,{},dt);assert.ok(g.s.ending>0);assert.equal(g.b.y,FLOOR);assert.equal(g.b.hidden,false);assert.equal(g.b.flip,false);assert.equal(g.b.sink,0);}
});
// Un jugador corriente: camina, tarda dos décimas en leer cada marca y salta. No dispara ni usa poderes.
function dodge(g){
 const {p,b,s}=g;if(/Warn$/.test(b.phase)&&b.age<.2)return p.grounded?{}:{jumpHeld:true};const i={stroll:true},go=d=>{i[d>0?'right':'left']=true;},T=b.targets,left=F.limit(b,b.phase)-b.age;
 const flee=(x,r)=>{if(Math.abs(p.x-x)<r+18)go(p.x>=x?(x+r+30<925?1:-1):(x-r-30>35?-1:1));};
 const wave=s.hazards.find(h=>h.type==='wave'&&!(h.delay>.12)&&Math.sign(p.x-h.x)===Math.sign(h.vx)&&Math.abs(p.x-h.x)<105);if(wave)i.jumpPressed=i.jumpHeld=true;
 if(b.phase==='riseWarn'||b.phase==='rise'&&b.age<.3)flee(T[0]??b.x,F.REACH.rise);else if(b.phase==='dropWarn'||b.phase==='drop')flee(T[0],F.REACH.drop);
 else if(b.phase==='biteWarn'){if(left<.2)i.jumpPressed=i.jumpHeld=true;}
 else if(b.phase==='laserWarn'||b.phase==='laser'){if(b.phase==='laser'||left<.6)flee(b.laserX,s.hazards.find(h=>h.type==='laser')?.turn?120:80);}
 const falling=[...s.hazards.filter(h=>h.type==='pod').map(h=>[h.x,44]),...s.hazards.filter(h=>h.type==='tentacle'&&h.age<.56).map(h=>[h.x,h.radius]),...(b.phase==='lashWarn'?T.map(x=>[x,F.REACH.lash]):b.phase==='podsWarn'?T.map(x=>[x,44]):[])];
 if(!i.left&&!i.right&&falling.some(([x,r])=>Math.abs(p.x-x)<r+6)){let best=null;for(let x=35;x<930;x+=8)if(falling.every(([q,r])=>Math.abs(q-x)>r+6)&&(best===null||Math.abs(x-p.x)<Math.abs(best-p.x)))best=x;if(best!==null&&Math.abs(best-p.x)>3)go(best-p.x);}
 if(!p.grounded){i.jumpHeld=true;i.jumpPressed=false;}return i;
}
test('se puede superar leyendo las marcas: en un minuto se encajan pocos golpes',()=>{
 for(const rage of [false,true]){
  const g=duel({rage}),log={};let hits=0;for(let i=0;i<60/dt;i++){const hp=g.e.hp,phase=g.b.phase;step(g,dodge(g));g.s.enemies=[];if(g.e.hp<hp){hits++;log[phase]=(log[phase]||0)+1;if(process.env.SOB||hits>0)(log.d??=[]).push([+(i*dt).toFixed(1),phase,+g.b.age.toFixed(2),Math.round(g.p.x),Math.round(g.p.y),Math.round(g.b.x),g.s.hazards.map(h=>h.type[0]+Math.round(h.x||h.y)+(h.delay>0?'d':'')).join(' ')].join('|'));g.e.invincible=1.2;}}
  if(process.env.SOB)console.log(rage,hits,JSON.stringify(log));assert.ok(hits<=(rage?8:4),(rage?'encendido ':'en calma ')+hits+' '+JSON.stringify(log));
 }
});
test('cada maniobra tiene su animación y todas las poses existen',()=>{
 for(const phase of Object.keys(F.TIMES))for(const rage of [false,true]){const seen=new Set();for(let u=0;u<1;u+=.02){const b={phase,rage,anim:u*3,age:u*F.limit({rage},phase),drip:1},f=A.pose(b);assert.ok(f.index>=0&&f.index<(f.sheet==='attack'?24:12),phase);seen.add(f.sheet+f.index);}if(!['climb','drop','under','riseWarn'].includes(phase))assert.ok(seen.size>=2,phase+' cambia de pose');}
 const html=fs.readFileSync('level-seven.html','utf8'),at=f=>{const i=html.indexOf('src="'+f+'"');assert.ok(i>0,f);return i;};
 assert.ok(at('sovereign-fight.js')<at('space-world.js')&&at('sovereign-fight.js')<at('sovereign-animation.js')&&at('sovereign-fx.js')<at('space-renderer.js'));
 assert.ok(fs.existsSync('assets/sprites/soberano-brazos.webp'));const game=fs.readFileSync('level-seven-game.js','utf8');for(const phase of Object.keys(F.TIMES))assert.ok(game.includes(phase+":'"),'pista de '+phase);
});
