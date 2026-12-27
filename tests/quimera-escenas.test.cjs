const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const S=require('../quimera-stage'),scenes=fs.readFileSync('quimera-scenes.js','utf8'),game=fs.readFileSync('quimera-game.js','utf8'),stage=fs.readFileSync('quimera-stage.js','utf8');
test('la entrada enseña quién golpea la tubería, sin anillos dibujados encima',()=>{
 assert.ok(!scenes.includes('ringPx'));assert.match(scenes,/qHammer:'assets\/sprites\/ines-llave-8\.webp'/);
 for(const f of ['ines-llave-8.webp','build-ines-llave.py'])assert.ok(fs.existsSync('assets/sprites/'+f),f);
 // El golpe de la llave cae en el mismo instante en que tiembla la tubería.
 const hits=scenes.match(/const hits=.([^\]]+)/)[1].split(',').map(Number);assert.ok(hits.length>=3&&hits.every((h,i)=>!i||h>hits[i-1]));
});
test('el decorado del final (compuerta y cámara del traje) se dibuja en la partida',()=>{
 assert.match(game,/const scenery=view\.wall;view\.wall=\(c,sx\)=>\{scenery\?\.\(c,sx\)/);
});
test('los obreros salen por la compuerta abierta, se quedan a salvo y nunca pasan por encima del héroe',()=>{
 const from={x:7560,y:370,cam:7010},q=S.cues(from);
 S.RUNNERS.forEach(([at],i)=>{
  assert.equal(S.walker(i,at-.01),null);const first=S.walker(i,at+.01);
  assert.ok(Math.abs(first.x-S.GATE.x)<30&&first.y<S.GATE.y+12,'nace en el vano');
  assert.ok(S.ending(q.people+at,from).leaves===1,'con las hojas ya abiertas');
  let last=first;for(let u=at+.02;u<q.rise-q.people+2;u+=1/30){const w=S.walker(i,u);assert.ok(Math.hypot(w.x-last.x,w.y-last.y)<16,'sin saltos');assert.ok(w.x>S.STAND.x+60,'no cruza por delante del héroe');last=w;}
  assert.equal(last.run,false,'termina quieto');assert.ok(at<q.rise-q.people);
 });
 const goals=S.RUNNERS.map((_,i)=>S.walker(i,9));goals.forEach((a,i)=>goals.slice(i+1).forEach(b=>assert.ok(Math.abs(a.x-b.x)>=60||Math.abs(a.y-b.y)>=20)));
});
test('Centella no se ve más pequeña que el turno de noche',()=>{
 // Alto de la figura en su celda (68 px) frente al obrero (380 px) y al que está de pie (92 px).
 const k=(S.STAND.y-80)/286,hero=68*S.HERO*k;assert.ok(hero>=380*S.CREW*k,'obrero corriendo');assert.ok(hero>=92*k,'obrero de pie');assert.match(stage,/k=HERO\*Math\.max/);
});
