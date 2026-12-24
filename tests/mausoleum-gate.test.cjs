const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const G=require('../mausoleum-gate');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');

test('la reja sigue cerrada con el Heraldo vivo o con la puerta fuera de pantalla',()=>{
 const gate=G.create();
 for(let i=0;i<600;i++){assert.deepEqual(G.advance(gate,1/120,{sealed:true,visible:true}),[]);assert.deepEqual(G.advance(gate,1/120,{sealed:false,visible:false}),[]);}
 assert.equal(gate.age,0);assert.equal(G.isOpen(gate.age),false);
 const pulse=new Set();for(let t=0;t<2;t+=.05)pulse.add(G.frame(0,t));assert.deepEqual([...pulse].sort(),[0,1,2],'cerrada solo late el candado');
});
test('la apertura recorre todos los cuadros en orden, suena una vez y termina abierta',()=>{
 const gate=G.create(),frames=[],sounds=[];let steps=0;
 while(!G.isOpen(gate.age)&&steps++<1000){
  // Una vez empezada no se detiene aunque la cámara se aparte.
  sounds.push(...G.advance(gate,1/120,{sealed:false,visible:steps<10}));const n=G.frame(gate.age);if(frames.at(-1)!==n)frames.push(n);
 }
 assert.deepEqual(frames,Array.from({length:13},(_,i)=>i+3));assert.deepEqual(sounds,['steelTear','debris','door']);
 assert.ok(steps/120>1&&steps/120<3,'dura '+steps/120);assert.equal(G.frame(gate.age),G.FRAMES-1);
 assert.deepEqual(G.advance(gate,1,{sealed:false,visible:true}),[]);
});
test('una partida guardada tras vencer al Heraldo encuentra la reja abierta',()=>{
 assert.ok(G.isOpen(G.create(true).age));assert.equal(G.frame(G.create(true).age),G.FRAMES-1);
});
test('la misión usa la reja en la partida y en la cinemática, sin el recuadro de rayos',()=>{
 const html=read('level-two.html');assert.ok(html.indexOf('mausoleum-gate.js')>0&&html.indexOf('mausoleum-gate.js')<html.indexOf('level-two-game.js'));
 assert.ok(!read('level-two-renderer.js').includes('heraldSeal'));assert.ok(read('mission-one-scenes.js').includes('ArcadeMausoleumGate'));
 assert.ok(fs.existsSync(path.join(__dirname,'../assets/sprites/reja-mausoleo-16.webp')));
});
