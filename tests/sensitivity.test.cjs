const {test}=require('node:test'),assert=require('node:assert/strict'),C=require('../controls'),M=require('../mouse-aim');
// Lienzo de prueba: guarda los oyentes y permite tomar el mouse como hace el navegador.
function rig(settings,{lock=true}={}){
 const on={},docOn={},doc={pointerLockElement:null,exitPointerLock(){doc.pointerLockElement=null;docOn.pointerlockchange?.();},addEventListener:(t,f)=>docOn[t]=f,getElementById:id=>id==='pause-two'?{click(){rigged.pauses++;}}:null};
 const canvas={width:960,height:540,ownerDocument:doc,classList:{toggle(){}},focus(){},addEventListener:(t,f)=>on[t]=f,getBoundingClientRect:()=>({left:0,top:0,width:960,height:540}),setPointerCapture(){if(doc.pointerLockElement)throw Error('InvalidStateError');}};
 if(lock)canvas.requestPointerLock=()=>{doc.pointerLockElement=canvas;docOn.pointerlockchange?.();return Promise.resolve();};
 const rigged={pauses:0,playing:true,shots:0,on,doc,docOn,canvas};
 rigged.aim=M.bind(canvas,{enabled:()=>rigged.playing,settings:()=>settings,onPrimary(e){canvas.setPointerCapture(e.pointerId);rigged.shots++;}});
 rigged.move=(x,y,dx=0,dy=0,buttons=0)=>on.pointermove({type:'pointermove',clientX:x,clientY:y,movementX:dx,movementY:dy,buttons,pointerId:1});
 rigged.click=(x,y)=>on.pointerdown({type:'pointerdown',clientX:x,clientY:y,button:0,pointerId:1,preventDefault(){}});
 return rigged;
}
test('los ajustes guardan la sensibilidad de cada eje dentro de sus límites',()=>{
 assert.deepEqual([C.fresh().sensX,C.fresh().sensY,C.fresh().stick],[1,1,1]);
 const s=C.clean({sensX:9,sensY:.01,stick:'rápido'});assert.deepEqual([s.sensX,s.sensY,s.stick],[3,.25,1]);
 assert.deepEqual(C.clean(JSON.parse(JSON.stringify({...C.fresh(),sensX:1.35,sensY:.8}))),{...C.fresh(),sensX:1.35,sensY:.8});
});
test('al 100 % la mira es el puntero y no se toma el mouse',()=>{
 const r=rig({aim:'free',x:1,y:1});r.move(200,100);r.click(300,150);assert.deepEqual(r.aim.cursor,{x:300,y:150});assert.equal(r.doc.pointerLockElement,null);assert.equal(r.shots,1);
});
test('con otra sensibilidad cada eje avanza a su ritmo y llega a los bordes',()=>{
 const r=rig({aim:'free',x:2,y:.5});r.move(400,200);r.move(410,220,10,20);assert.deepEqual(r.aim.cursor,{x:420,y:210});
 r.click(410,220);assert.equal(r.doc.pointerLockElement,r.canvas,'el primer clic toma el mouse');assert.equal(r.shots,1);assert.deepEqual(r.aim.cursor,{x:420,y:210},'el clic no mueve la mira');
 r.move(410,220,30,-40);assert.deepEqual(r.aim.cursor,{x:480,y:190});r.move(410,220,900,900);assert.deepEqual(r.aim.cursor,{x:960,y:540});
 r.click(410,220);assert.equal(r.shots,2,'con el mouse tomado se sigue disparando');
});
test('soltar el mouse con Esc pausa; soltarlo el propio juego, no',async()=>{
 const wait=()=>new Promise(r=>setTimeout(r,160)),r=rig({aim:'free',x:1.5,y:1});r.move(400,200);r.click(400,200);r.doc.exitPointerLock();await wait();assert.equal(r.pauses,1);
 const q=rig({aim:'free',x:1.5,y:1});q.move(400,200);q.click(400,200);q.aim.release();assert.equal(q.doc.pointerLockElement,null);await wait();assert.equal(q.pauses,0);
});
test('sin pointer lock la sensibilidad sigue funcionando dentro del lienzo',()=>{
 const r=rig({aim:'free',x:.5,y:3},{lock:false});r.move(100,100);r.click(100,100);r.move(120,110,20,10);assert.deepEqual(r.aim.cursor,{x:110,y:130});
});
test('los catorce mundos leen la sensibilidad y ninguno coloca la mira del mouse por su cuenta',()=>{
 const fs=require('node:fs');
 for(const f of ['game.js',...['two','three','four','five','six','seven','eight','nine','ten'].map(n=>'level-'+n+'-game.js'),'quimera-game.js','fuga-game.js','puerto-game.js']){
  const code=fs.readFileSync(f,'utf8'),at=code.indexOf('ArcadeMouseAim?.bind(');assert.ok(at>0,f);assert.match(code.slice(at,at+260),/ArcadeControls\?\.pointer\?\.\(\)/,f);
  if(f!=='puerto-game.js')assert.ok(!code.includes('clientX'),f);
 }
});
test('cada acción aparece una sola vez en la tabla de teclas y botones',()=>{
 const shown=C.groups.flatMap(([,ids])=>ids);assert.equal(new Set(shown).size,shown.length);assert.deepEqual([...shown].sort(),C.actions.filter(a=>!a.hidden).map(a=>a.id).sort());
});
