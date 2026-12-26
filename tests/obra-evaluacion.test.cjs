'use strict';
// Lo que reportó la primera evaluación de la misión 01.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const E=require('../encounter.js'),P=require('../physics.js'),N=require('../enemies.js'),Fx=require('../mission-one-fx.js'),Story=require('../mission-one-story.js');
const platforms=P.createPlatforms(),deck=platforms.find(s=>s.x===447&&s.y===379),plank=platforms.find(s=>s.kind==='ledge'&&s.x===490&&s.y===337);
function fight(boss,player){
  const e=E.createEncounter(),p=P.createPlayer();e.enemies=[];
  Object.assign(p,{grounded:true},player);Object.assign(e.boss,boss);return{e,p,b:e.boss};
}
test('bajo el tablón, el tiro recto alcanza al Capataz en los dos sentidos',()=>{
  assert.ok(deck&&plank);
  for(const slot of [3,4])for(const x of [470,600]){
    const {e,p,b}=fight({x,y:379,frozen:9},{x:535,y:379,facing:x<535?-1:1,ground:deck});p.aim={x:p.facing,y:0};
    e.inventory.owned=[1,3,4];e.inventory.selected=slot;e.inventory.ammo[slot]=30;
    for(let i=0;i<40;i++)E.updateEncounter(e,p,{fire:i<3},1/60,platforms);
    assert.ok(b.hp<b.maxHp,'arma '+slot+' hacia '+x);
  }
});
test('el tablón solo cede ante el cazador: losas, carga de la grúa y fuego enemigo siguen igual',()=>{
  const crane=platforms.find(s=>s.crane);
  assert.equal(N.blocksShot({},plank),false);assert.equal(N.blocksShot({enemy:true},plank),true);
  assert.equal(N.blocksShot({},deck),true);assert.equal(N.blocksShot({},crane),true);
  assert.equal(N.blocksShot({},{kind:'scaffold',solid:true}),true,'el andamio macizo de la misión 02 sigue cubriendo');
});
test('el Capataz salta y baja a un lado del cazador, sin tocarlo en el aire',()=>{
  const cases=[[400,523,566,379],[566,523,566,379],[300,235,566,379],[566,235,566,379],[600,379,600,523],[480,523,470,379],[560,235,560,379]];
  for(const [bx,by,x,y] of cases){
    const {e,p,b}=fight({x:bx,y:by,active:true,shot:99},{x,y});e.developerInvulnerable=true;let flown=false,landed=false;
    for(let i=0;i<900&&!landed;i++){
      E.updateEncounter(e,p,{},1/120,platforms);const air=!!b.traverse&&!b.traverse.ladder||!!b.descending;
      if(air){flown=true;assert.ok(Math.abs(b.x-x)>=36||Math.abs(b.y-y)>=55,'lo toca en el aire desde '+[bx,by]);}
      else if(flown&&Math.abs(b.y-y)<60){landed=true;assert.ok(Math.abs(b.x-x)>=40,'cae encima desde '+[bx,by]);}
    }
    assert.ok(landed,'llega hasta él desde '+[bx,by]);
  }
});
test('las palomas viven sobre piso firme y siempre en el mismo sitio',()=>{
  const spots=Fx.pigeons(platforms);assert.equal(spots.length,3);assert.deepEqual(spots,Fx.pigeons(P.createPlatforms()));
  for(const s of spots){const on=platforms.find(q=>q.id===s.on);assert.ok(on.kind==='deck'&&!on.crane&&on.y===s.y&&s.x>on.x&&s.x<on.x+on.w);}
  const root={};vm.runInNewContext(fs.readFileSync('scenery-animation.js','utf8'),{globalThis:root,Map,Set,WeakMap,Math,Number,Date});
  const seen=new Set();for(let t=0;t<8;t+=.05){const f=root.ArcadeSceneryAnimation.perch(t,0);assert.ok(Number.isInteger(f)&&f>=0&&f<8);seen.add(f);}
  assert.equal(seen.size,8,'usa toda la tira');
});
test('la radio y el tutorial de la misión 01 caben en una o dos líneas',()=>{
  for(const b of Story.beats)assert.ok(b.text.length<=76,b.id+' '+b.text.length);
  for(const l of require('../tutorial.js').lessons)assert.ok(l.text.length<=76,l.id);
});
test('el lobo de la portada anda y descansa a la misma escala',()=>{
  const s=fs.readFileSync('mission-one-scenes.js','utf8');assert.match(s,/wolfRest:'assets\/sprites\/lobo-reposo-patadas-v2\.png'/);
  assert.match(s,/rest\?anim\.wolfActionScale\*\.57\/\.48/);
});
test('todo parte de misión permite regresar al menú',()=>{
  const make=()=>{const n={hidden:false,textContent:'',className:'',style:{},focus(){},append(){},remove(){},replaceChildren(){},setAttribute(){},addEventListener(){},querySelectorAll:()=>[]};n.parentElement=n;const kids={};n.querySelector=q=>kids[q]??=make();return n;};
  const nodes={},went=[];let layer;const document={createElement(){const n=make();layer??=n;return n;},body:make(),getElementById:id=>nodes[id]||null};
  const window={document,location:{assign:u=>went.push(u)}};vm.runInNewContext(fs.readFileSync('mission-results.js','utf8'),{window});
  const show=o=>{window.ArcadeMissionResults.show({next:{label:'Continuar',run(){}},retry:{label:'Repetir',run(){}},...o});return layer.querySelector('.results-menu');};
  let b=show({});assert.equal(b.hidden,false);assert.equal(b.textContent,'Regresar al menú');b.onclick();assert.deepEqual(went,['index.html']);
  nodes['victory-menu']={click(){went.push('guardado');}};show({}).onclick();assert.equal(went.at(-1),'guardado');
  show({menu(){went.push('propio');}}).onclick();assert.equal(went.at(-1),'propio');
  assert.equal(show({next:{label:'Volver al mapa',run(){}}}).hidden,true);
});
test('solo caen dos rayos en toda la partida, y ni morir ni recargar los repite',()=>{
  const s={count:0,bolt:null},camera={x:0,y:0};let seen=0,last=null;
  const run=(seconds,cues)=>{for(let i=0;i<seconds*60;i++){Fx.weather(s,1/60,camera,729,cues);if(s.bolt&&s.bolt!==last)seen++;last=s.bolt;}};
  run(300,{floor:9,finalActive:false});assert.equal(seen,0);
  run(300,{floor:12,finalActive:false});assert.equal(seen,1);assert.equal(s.bolt,null);
  run(60,{floor:20,finalActive:true});run(5,{floor:20,finalActive:false});run(300,{floor:20,finalActive:true});assert.equal(seen,2);
  const Save=require('../mission-one-save.js'),src=fs.readFileSync('game.js','utf8');assert.equal(typeof Save.restore,'function');
  assert.match(src,/rays:weather\?\.count/);assert.match(src,/weather\.count=resumed\.rays/);assert.match(src,/Object\.assign\(weather,\{count:0,bolt:null\}\)/);
});
const F=require('../final-boss.js');
test('el Capataz dispara ráfagas de tres y acierta a quien está quieto por encima',()=>{
  // Alturas pequeñas y grandes, a ambos lados: antes el arma tenía un tope y pasaba de largo.
  for(const up of [45,60,80,144,200])for(const dx of [-180,-60,-20,0,20,60,180]){
    const p={x:300+dx,y:600-up,w:24,h:46,form:'soldier'},g=F.whiteGun({x:300,y:600},p);
    assert.notEqual(E.segmentHit(g.x,g.y,g.facing*Math.cos(g.angle)*900,Math.sin(g.angle)*900,E.bodyBox(p)),null,[up,dx].join());
  }
  const floor=[{x:0,y:600,w:729,kind:'ground',thickness:12}],{e,p,b}=fight({x:150,y:600,active:true,shot:0},{x:420,y:560,grounded:false});
  const times=[];const add=e.bullets.push;e.bullets.push=function(s){times.push(clock);return add.call(this,s);};let clock=0;
  for(let i=0;i<60;i++){clock=i/120;const list=e.bullets;E.updateEncounter(e,p,{},1/120,floor);e.bullets.push=list.push;}
  assert.equal(times.length,3);assert.ok(times[2]-times[0]>.15&&times[2]-times[0]<.35);
});
test('entre una ráfaga y la siguiente deja unos dos segundos y medio para responder',()=>{
  const floor=[{x:0,y:600,w:729,kind:'ground',thickness:12}],{e,p,b}=fight({x:150,y:600,active:true,shot:0},{x:420,y:560,grounded:false}),seen=new Set(),times=[];e.developerInvulnerable=true;
  for(let i=0;i<120*6;i++){b.x=150;E.updateEncounter(e,p,{},1/120,floor);for(const s of e.bullets)if(!seen.has(s)){seen.add(s);times.push(i/120);}}
  assert.ok(times.length>=6);assert.ok(times[3]-times[2]>2.35&&times[3]-times[2]<2.65,String(times[3]-times[2]));
});
test('sin línea de tiro no gasta balas contra la losa: busca un hueco',()=>{
  const floor=[{x:0,y:600,w:729,kind:'ground',thickness:12},{x:100,y:540,w:300,kind:'deck',thickness:19}];
  const {e,p,b}=fight({x:250,y:600,active:true,shot:0},{x:140,y:540,grounded:true});e.developerInvulnerable=true;let chips=0;
  for(let i=0;i<30;i++){E.updateEncounter(e,p,{},1/120,floor);chips+=(e.debris||[]).length;}
  assert.equal(chips,0);
});
test('la embestida del lobo daña y sacude al jefe final en sus dos fases, una vez por embestida',()=>{
  const roof=[platforms.find(s=>s.arena)];
  for(const stage of [1,2])for(const dir of [1,-1]){
    const e=E.createEncounter(),p=P.createPlayer(),b=e.finalBoss;e.won=true;e.boss.hp=0;e.enemies=[];
    Object.assign(b,{x:360,stage,active:true,engaged:true,phase:'chase',hp:32,maxHp:64,missileWait:9});
    Object.assign(p,{form:'wolf',h:64,x:360-dir*110,y:b.y,facing:dir,grounded:true,ground:roof[0],sprinting:true,vx:dir*300});
    const from=b.x;let jolted=false;
    for(let i=0;i<60;i++){P.step(p,{run:true,left:dir<0,right:dir>0},1/120,roof);p.sprinting=true;E.updateEncounter(e,p,{fire:i===0},1/120,roof);jolted||=!!F.jolt(b);if(b.ramHit)p.sprinting=false;if(jolted&&!p.ram)break;}
    assert.equal(b.hp,29,'fase '+stage+' hacia '+dir);assert.ok(jolted);
    for(let i=0;i<20;i++)F.update(e,p,1/120,()=>{},roof);assert.ok((b.x-from)*dir>10,'lo empuja');
    for(let i=0;i<60;i++)F.update(e,p,1/120,()=>{},roof);assert.equal(b.ramHit,null);
  }
  const b=F.create();Object.assign(b,{active:true,stage:2,phase:'leap'});assert.equal(F.ram(b,3,1),false,'en el aire no lo alcanza');
});
test('tampoco ignoran la embestida el mecha, el tanque ni el Contramaestre',()=>{
  const C=require('../mission-combat.js'),A=require('../arsenal.js'),V=require('../powers.js'),U=require('../progression.js'),floor=[{x:0,y:620,w:9000,kind:'ground',thickness:12}];
  const units={mecha:()=>require('../air-mecha.js').create(),tank:()=>require('../city-tank.js').create(),foreman:()=>({x:3000,y:620,w:59,h:81,hp:50,maxHp:50,active:true,scriptedAI:true,id:'contramaestre'})};
  for(const [name,make] of Object.entries(units)){
    const e=C.create(A.createInventory()),p=P.createPlayer(),n=make();e.enemies=[];if(name==='tank')e.tank=n;else{n.active=true;e.enemies=[n];}
    Object.assign(p,{form:'wolf',h:64,x:n.x-n.w/2-60,y:620,facing:1,grounded:true,sprinting:true,vx:300});const hp=n.hp;e.developerInvulnerable=true;
    for(let i=0;i<30;i++){C.update(e,p,{fire:i===0},1/120,floor,V.create(),U.fresh(),{left:0,right:9000,top:0,bottom:900});if(p.ram)p.x+=520/120;}
    assert.ok(n.hp<=hp-3,name+' '+n.hp+'/'+hp);
  }
});
