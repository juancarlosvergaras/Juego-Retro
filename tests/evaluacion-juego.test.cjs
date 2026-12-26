const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.join(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8');
const Evaluation=require('../evaluacion-juego'),P=require('../progression'),Campaign=require('../campaign');
const memory=()=>{const d={};return{getItem:k=>k in d?d[k]:null,setItem:(k,v)=>{d[k]=String(v);},removeItem:k=>{delete d[k];},data:d};};

test('sin el enlace de la evaluación el juego queda igual',()=>{
 assert.equal(Evaluation.active,false);const store=memory();assert.equal(Evaluation.storage(store),store);
 const context={document:{},location:{search:'?entry=select',href:'http://x/index.html'},sessionStorage:memory(),URLSearchParams};context.window=context;
 vm.runInNewContext(read('evaluacion-juego.js'),context);
 assert.equal(context.ArcadeEvaluation.active,false);assert.equal(context.ArcadeEvaluation.report,undefined);
});
test('todas las páginas cargan el enlace antes que los perfiles y conocen su misión',()=>{
 for(const page of fs.readdirSync(root).filter(f=>f.endsWith('.html'))){const html=read(page);
  assert.ok(Evaluation.pages[page],page);assert.ok(html.indexOf('"evaluacion-juego.js"')>0&&html.indexOf('"evaluacion-juego.js"')<html.indexOf('"player-profiles.js"'),page);}
});
test('la partida de evaluación no toca el progreso del jugador',()=>{
 const store=memory();store.setItem('a','mío');const other=Evaluation.isolated(store);
 other.setItem('a','prueba');assert.equal(store.getItem('a'),'mío');assert.equal(other.getItem('a'),'prueba');other.removeItem('a');assert.equal(other.getItem('a'),null);assert.equal(store.getItem('a'),'mío');
 assert.match(read('player-profiles.js'),/ArcadeEvaluation\?\.storage\(root\.localStorage\)\|\|root\.localStorage/);
});
test('cada misión se evalúa con el equipo que pide y nada más',()=>{
 for(const id of Object.keys(Campaign.previous)){
  const store=memory(),profile=Evaluation.equip(store,id,P),level=Number(id.slice(1));
  if(level){const kit=P.equipment(profile,level);assert.equal(kit.missing,0,id);assert.equal(kit.count,kit.required,id);}
  assert.equal(profile.goldenKey,false);assert.equal(profile.heroUnlocked,false);assert.equal(P.load(store).fighterUnlocked,profile.fighterUnlocked);
 }
 assert.equal(Evaluation.equip(memory(),'m2',P).zombieUnlocked,false);assert.equal(Evaluation.equip(memory(),'quimera',P).fighterUnlocked,true);
});
test('el resumen de la partida es corto, sin imágenes, funciones ni ciclos',()=>{
 const enemies=Array.from({length:40},(_,i)=>({x:i+.12345,hp:3,sheet:new Uint8Array(9),go(){}})),state={x:1.23456,name:'a'.repeat(200),enemies,seen:new Set(['a']),bad:NaN};state.self=state;
 const out=Evaluation.digest(state,2),text=JSON.stringify(out);
 assert.equal(out.x,1.23);assert.equal(out.name.length,80);assert.equal(out.enemies.total,40);assert.equal(out.enemies.primeros.length,6);assert.equal(out.enemies.primeros[0].x,.12);assert.equal(out.enemies.primeros[0].go,undefined);assert.deepEqual(out.seen,['a']);
 assert.ok(text.length<4000,text.length);
});
test('el tiempo de juego deja fuera las pausas y los saltos',()=>{
 const w=Evaluation.stopwatch();
 for(let t=0;t<=10000;t+=250)w.tick(t,true);assert.equal(w.seconds,10);
 for(let t=10250;t<=40000;t+=250)w.tick(t,false);assert.equal(w.seconds,10,'en pausa no suma');
 w.tick(40250,true);for(let t=40500;t<=45250;t+=250)w.tick(t,true);assert.equal(w.seconds,15);
 w.tick(900000,true);assert.equal(w.seconds,16,'el equipo suspendido no cuenta como juego');
});
