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
