'use strict';
// Lo que reportó la primera evaluación de la misión 03.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const L=require('../level-three'),T=require('../air-theatre'),read=f=>fs.readFileSync(f,'utf8');
const draw=read('level-three-renderer.js'),game=read('level-three-game.js'),html=read('level-three.html');
test('las pasarelas de popa y de la arena son más largas y todas apoyan en patas pintadas',()=>{
  const walks=L.geometry().platforms.filter(p=>p.kind==='deck'&&!p.solid);assert.equal(walks.length,6);
  for(const p of walks)assert.ok(p.w>=240,p.id+' '+p.w);
  assert.equal(L.geometry().platforms.filter(p=>p.solid).length,5);
  // La pata nace dentro del casco de la pasarela (que baja hasta y+26) y llega a la cubierta.
  assert.match(draw,/const LEG=\[/);assert.match(draw,/top=Math\.round\(p\.y\+13\),h=621-top/);assert.doesNotMatch(draw,/lattice/);
  // En la arena, las patas caben entre las cajas 08 y 09.
  const arena=walks.at(-1),half=arena.w*.84/2,mid=arena.x+arena.w/2;assert.ok(mid-half*.72>7085+40&&mid+half*.72<7405-40);
});
test('la gaviota tiene trayectoria propia: ni el salto ni la carrera la arrastran',()=>{
  assert.match(draw,/decor\.place\(c,gull,camera\.x,h\*\.23\+rise/);assert.match(draw,/const rise=620-h\*\.84-camera\.y/);
  assert.match(read('level-two-renderer.js'),/h\*\.145\)\+\(620-h\*\.84-cam\.y\)-i%2/,'los cuervos de la 02 tampoco');
});
test('el letrero GO reemplaza a la línea de extracción',()=>{
  assert.doesNotMatch(draw,/EXTRACCIÓN|7510,390/);assert.match(game,/word:'GO',dir:1/);assert.ok(html.indexOf('go-sign.js')<html.indexOf('level-three-game.js'));
});
test('la batalla del fondo se reparte en tres escenas que no se pisan, con caídas continuas',()=>{
  assert.ok(html.indexOf('air-theatre.js')<html.indexOf('level-three-renderer.js'));
  const seen=new Set();for(let t=0;t<T.CYCLE;t+=.1){const m=T.moment(t),on=['duel','barrage','patrol'].filter(k=>m[k]>=0);assert.ok(on.length<=1);on.forEach(k=>seen.add(k));}
  assert.equal(seen.size,3);
  let a=T.duel(0,831,396).prey,b=T.bomber(1,0,831,396);
  for(let t=1/60;t<11;t+=1/60){const p=T.duel(Math.min(t,9.6),831,396).prey,q=T.bomber(1,t,831,396);assert.ok(Math.hypot(p.x-a.x,p.y-a.y)<6&&Math.hypot(q.x-b.x,q.y-b.y)<6,'sin saltos en '+t);a=p;b=q;}
  assert.ok(T.duel(9.6,831,396).prey.y>T.duel(5.6,831,396).prey.y+100);
});
