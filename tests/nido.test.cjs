const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const P=require('../physics'),Nest=require('../nido'),Combat=require('../mission-combat'),Powers=require('../powers'),Progression=require('../progression'),A=require('../arsenal'),D=require('../difficulty');
const dt=1/120;
// Monta el nido como lo hace game.js y lo juega un cazador de prueba.
function lab({stage='door',owned=[1,3,5],hp=400,seed=1,health=1}={}){
 const old={...P.WORLD};Object.assign(P.WORLD,Nest.WORLD);
 let r=seed;const random=()=>(r=(r*16807)%2147483647)/2147483647;
 const s=Nest.create({health,stage,random}),e=Combat.create({selected:5,owned,ammo:{3:999,5:9999}}),p=P.createPlayer(),powers=Powers.create(),profile=Progression.fresh();
 e.hp=e.maxHp=hp;Nest.start(s,e);p.x=stage==='lair'?2420:120;p.y=Nest.FLOOR;p.ground=s.plats[0];p.maxJumps=2;
 const events=[],log=new Set();let used=false;
 function step(input={}){
  const x=p.x;p.speedBonus=Nest.slow(s);A.playerAim(p,input,{turn:'always'});
  P.step(p,A.movementInput(p,input),dt,s.plats,{ladders:[],anchors:[]});Nest.confine(s,p,x);
  for(const v of Nest.update(s,e,p,dt))events.push(v);Combat.update(e,p,input,dt,s.plats,powers,profile,{left:0,right:3560,top:0,bottom:800});log.add(s.queen.stage+':'+s.queen.state);
 }
 return{s,e,p,step,events,log,end(){Object.assign(P.WORLD,old);}};
}
const count=(l,type)=>l.events.filter(v=>v.type===type).length;
test('la puerta pide las tres estrellas y solo se abre de pie delante de ella',()=>{
 const stars=n=>({stars:[0,1,2].map(i=>({taken:i<n}))});
 assert.ok(!Nest.open(stars(0))&&!Nest.open(stars(2))&&Nest.open(stars(3)));
 const p=P.createPlayer();p.x=Nest.DOOR.x;assert.ok(Nest.atDoor(p,P.WORLD.ground));p.x=145;assert.ok(!Nest.atDoor(p,P.WORLD.ground),'al llegar no se entra sin querer');
 const ladder=P.createLadders().find(l=>Math.abs(l.bottom-P.WORLD.ground)<9);assert.ok(ladder.x-24>=Nest.DOOR.x+Nest.DOOR.reach,'la escalera no compite con la puerta');
});
test('por cada rejilla del pasillo bajan arañas colgadas de su hilo y persiguen al cazador',()=>{
 const l=lab();try{
  let seen=0,threads=0;
  for(let i=0;i<120*90&&l.p.x<2450;i++){const foe=Nest.alive(l.e).some(n=>Math.abs(n.x-l.p.x)<330);l.step({right:!foe,fire:foe,left:false});threads=Math.max(threads,l.e.enemies.filter(n=>n.state==='thread').length);seen=Math.max(seen,l.s.serial);}
  assert.ok(l.p.x>=2440,'llega al fondo: '+l.p.x);assert.equal(seen,Nest.VENTS.reduce((n,[,crew])=>n+crew.length,0),'salieron todas');assert.ok(threads>0);assert.ok(l.e.damageTaken>0,'quedarse disparando cuesta golpes');
 }finally{l.end();}
});
test('nadie sale del pasillo por arriba ni de la guarida cuando la tela la cierra',()=>{
 const l=lab({stage:'lair'});try{
  l.p.fuel=l.p.fuelMax=9e9;l.step({jetpackPressed:true});for(let i=0;i<240;i++)l.step({up:true});assert.ok(l.p.y-l.p.h>=Nest.CEIL-1,'techo del pasillo '+l.p.y);
  l.step({jetpackPressed:true});for(let i=0;i<120*3&&!l.s.sealed;i++)l.step({right:true,run:true});assert.ok(l.s.sealed);
  l.e.developerInvulnerable=true;for(let i=0;i<120*8;i++)l.step({left:true,run:true});assert.ok(l.p.x>=Nest.LEFT,'cerrada '+l.p.x);
 }finally{l.end();}
});
test('la Viuda despierta, usa tres ataques en cada fase, suelta crías y deja el lanzador al caer',()=>{
 const used={1:new Set(),2:new Set()};let broods=0;
 for(const seed of [3,11,29]){
  const l=lab({stage:'lair',seed});try{
   l.e.developerInvulnerable=true;let i=0,first=0;
   for(;i<120*190&&!l.s.prize?.taken;i++){
    const q=l.s.queen,sealed=l.s.sealed;let input={right:!sealed};
    if(sealed){const d=q.x-l.p.x;input=l.s.prize?{right:l.s.prize.x>l.p.x+6,left:l.s.prize.x<l.p.x-6}:{right:d>220,left:d<-220,fire:i%9<5&&q.active};}
    // Dispara despacio para que dé tiempo a ver todo su repertorio.
    if(q.active&&i<120*60&&q.stage===1)q.hp=Math.max(q.hp,q.maxHp*.52);else if(q.active&&q.stage===2&&i<120*110)q.hp=Math.max(q.hp,q.maxHp*.3);
    l.step(input);if(q.last)used[q.stage].add(q.last);if(q.stage===2&&l.e.enemies.some(n=>n.state==='thrown'))broods++;if(q.stage===2&&!first)first=i;
   }
   assert.ok(l.s.prize?.taken,'cae y deja el premio ('+l.s.queen.state+' '+l.s.queen.hp+' '+l.p.x+' '+JSON.stringify(l.s.prize)+' '+i/120+')');assert.equal(count(l,'intro'),1);assert.equal(count(l,'phase'),1);assert.equal(count(l,'defeat'),1);assert.equal(count(l,'prize'),1);assert.equal(count(l,'checkpoint'),1);
   assert.equal(Nest.alive(l.e).length,0,'sin ella no queda ninguna');for(let k=0;k<120*4;k++)l.step();assert.equal(count(l,'leave'),1,'y solo se sale una vez');
  }finally{l.end();}
 }
 for(const stage of [1,2])assert.deepEqual([...used[stage]].filter(a=>Nest.ATTACKS[stage].includes(a)).sort(),[...Nest.ATTACKS[stage]].sort(),'fase '+stage);assert.ok(broods>0);
});
test('cada golpe de la Viuda avisa con la postura y tiene salida',()=>{
 const tells={stab:'stabTell',web:'webTell',leap:'leapTell',venom:'venomTell',charge:'chargeTell'};
 const trial=(attack,play)=>{
  const l=lab({stage:'lair',seed:5});try{
   while(!l.s.sealed)l.step({right:true});l.e.developerInvulnerable=true;while(l.s.queen.state!=='walk')l.step();l.e.developerInvulnerable=false;
   const q=l.s.queen;q.stage=attack==='charge'||attack==='venom'||attack==='plunge'?2:1;q.brood=99;q.x=3150;l.p.x=2960;l.p.y=Nest.FLOOR;l.e.invincible=0;l.e.damageTaken=0;
   Object.assign(q,{state:tells[attack]||'climb',last:attack,age:0,fired:0,count:0,facing:-1});let warned=0;
   for(let i=0;i<120*7;i++){if(q.state===(tells[attack]||'above'))warned+=dt;l.step(play(l,i)||{});if(q.state==='walk'&&i>60)break;}
   return{hits:l.e.damageTaken,warned};
  }finally{l.end();}
 };
 for(const a of ['stab','leap','charge','plunge']){const r=trial(a,()=>({}));assert.ok(r.hits>0,a+': quieto recibe');assert.ok(r.warned>=.5,a+' avisa '+r.warned.toFixed(2));}
 assert.equal(trial('stab',()=>({left:true,run:true})).hits,0,'de la lanzada se huye');
 // Encima de un andamio la embestida pasa por debajo.
 const safe=trial('charge',l=>{l.p.x=2660;l.p.y=500;l.p.vy=0;l.p.grounded=true;l.p.ground=l.s.plats[3];return{};});assert.equal(safe.hits,0,'subido a un andamio no alcanza');
});
test('la dificultad cambia su vida y las provisiones sirven para lo que se lleva',()=>{
 const normal=Nest.create({health:1}),extreme=Nest.create({health:D.get('extrema').health});assert.ok(extreme.queen.maxHp>normal.queen.maxHp*1.6);
 assert.ok(Nest.restock(normal,{owned:[1,3]}).every(i=>A.weapons[i.slot].ammo>0));assert.ok(Nest.restock(Nest.create(),{owned:[1,3,4]}).some(i=>i.slot===4));
 for(const item of [...normal.supply,...normal.kits])assert.ok(normal.plats.some(q=>!q.roof&&Math.abs(q.y-item.y)<1&&item.x>q.x&&item.x<q.x+q.w),item.id+' apoya en algo');
});
test('del desplome se sale corriendo cuando la sombra deja de seguir',()=>{
 const l=lab({stage:'lair',seed:7});try{
  while(!l.s.sealed)l.step({right:true});l.e.developerInvulnerable=true;while(l.s.queen.state!=='walk')l.step();l.e.developerInvulnerable=false;
  const q=l.s.queen;Object.assign(q,{stage:2,brood:99,x:3150});l.p.x=2960;l.e.invincible=0;l.e.damageTaken=0;Object.assign(q,{state:'climb',last:'plunge',age:0,fired:0,count:0});let falls=0,last='';
  for(let i=0;i<120*9&&falls<3;i++){const locked=q.state==='above'&&q.age>(q.count?.72:1.05)||q.state==='fall',wave=l.s.waves.some(w=>Math.abs(w.x-l.p.x)<80);l.step({right:locked,run:locked,jumpPressed:wave&&l.p.grounded,jumpHeld:true});if(q.state==='crash'&&last!=='crash')falls++;last=q.state;}
  assert.equal(falls,3);assert.equal(l.e.damageTaken,0,'quien corre al fijarse la sombra no recibe nada');
 }finally{l.end();}
});
test('la munición de la guarida se repone y ninguna caja queda en el aire',()=>{
 const l=lab({stage:'lair'});try{
  while(!l.s.sealed)l.step({right:true});l.e.developerInvulnerable=true;const item=l.s.supply[2];item.taken=true;for(let i=0;i<120*18;i++)l.step();assert.ok(!item.taken);assert.equal(item.y,420);
 }finally{l.end();}
});
test('el lanzador de telaraña llega más lejos, recoge más deprisa y queda guardado en el perfil',()=>{
 const roof=[{id:9,x:0,y:200,w:400,kind:'deck',thickness:10}],at=web=>{const p=P.createPlayer();Object.assign(p,{x:200,y:560,grounded:false,web});return p;};
 assert.equal(P.findAnchor(at(false),[],roof),null);assert.ok(P.findAnchor(at(true),[],roof));
 const climb=web=>{const p=at(web);p.y=470;assert.ok(P.attachHook(p,P.findAnchor(p,[],roof)));let t=0;while(p.rope.length>3&&t<3){P.step(p,{hookHeld:true},dt,roof,{ladders:[],anchors:[]});t+=dt;}return t;};
 assert.ok(climb(true)<climb(false)*.7);
 const disk=new Map(),store={getItem:k=>disk.get(k)??null,setItem:(k,v)=>disk.set(k,v)},profile=Progression.fresh();assert.equal(profile.webLauncher,false);profile.webLauncher=true;Progression.save(profile,store);
 const back=Progression.load(store),p={},e={hp:6,maxHp:6};Progression.apply(back,p,e);assert.ok(back.webLauncher&&p.web);
 const M=require('../mission-map');assert.equal(M.secretsFound(back,'m1'),1);assert.equal(M.secretsFound(Progression.fresh(),'m1'),0);
});
test('la misión carga el nido, pregunta antes de volar y dibuja la telaraña en todas las misiones con gancho',()=>{
 const page=fs.readFileSync('index.html','utf8'),game=fs.readFileSync('game.js','utf8'),order=['mission-combat.js','nido.js','nido-renderer.js','game.js'].map(f=>page.indexOf('src="'+f+'"'));
 assert.ok(order.every((n,i)=>n>0&&(!i||n>order[i-1])),order.join());for(const f of ['city-tank.js','wrecked-cars.js','mausoleum-king.js','web-launcher.js'])assert.ok(page.includes('src="'+f+'"'),f);
 assert.match(game,/'Aún te falta un secreto','¿Deseas continuar igualmente\?'/);assert.match(game,/ArcadeExtraction\.ready\(encounter,powers\)&&rescueCleared\(\)/);
 for(const n of ['two','three','six','seven','eight','nine'])assert.match(fs.readFileSync('level-'+n+'.html','utf8'),/web-launcher\.js/);
 for(const f of ['mission-kit.js','new-york-renderer.js','game.js'])assert.match(fs.readFileSync(f,'utf8'),/ArcadeWebLauncher/);
 const R=require('../nido-renderer');for(const f of Object.values(R.FILES))assert.ok(fs.existsSync(f),f);
 const s=Nest.create();for(const stage of [1,2])for(const state of ['hang','arrive','roar','break','walk','spawn','stabTell','stab','stabRest','webTell','web','webRest','leapTell','leap','landed','climb','fall','crash','venomTell','venom','venomRest','chargeTell','charge','stun','dead'])for(const age of [0,.2,.6,2]){const f=R.queenFrame({...s.queen,stage,state,age});assert.ok(Number.isInteger(f)&&f>=0&&f<44,state+' '+f);assert.equal(f>=22,stage===2&&state!=='break'||state==='break'&&age>.5,state);}
});
