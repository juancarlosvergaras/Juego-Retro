'use strict';
// Misión 10 vista desde arriba: la nave apunta hacia adelante esté donde esté en la pantalla.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const W=require('../horizon-world'),R=require('../horizon-renderer'),Art=require('../cenit-art');
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
// Hacia dónde queda el morro en la pantalla: 0 es arriba y crece hacia la derecha.
function heading(p){const turn=p.sheet==='turn'?p.col*Math.PI/12*(p.flip?-1:1)+p.rotate:p.rotate;return Math.abs(wrap(turn));}
test('en el tramo cenital el morro mira hacia adelante de borde a borde, también al inclinarse',()=>{
 for(let x=-91;x<=91;x+=7)for(const lead of [-30,0,34])for(const roll of [-.48,0,.48]){
  const s=W.create(10);s.opening=null;s.route=900;s.lead=lead;Object.assign(s.player,{x,z:900+lead,yaw:0,pitch:0,roll});
  const p=Art.pose(R.camera(s,960,540),s.player);assert.equal(p.sheet,'flight','x '+x+' avance '+lead);assert.ok(heading(p)<.12);
 }
});
test('los cazas que bajan de frente también conservan su rumbo en los bordes',()=>{
 for(let x=-80;x<=80;x+=10){const s=W.create(10);s.opening=null;s.route=900;s.player.z=900;const p=Art.pose(R.camera(s,960,540),{x,y:34,z:980,yaw:Math.PI,roll:0,pitch:0});assert.ok(Math.abs(Math.PI-heading(p))<.15,'x '+x+': '+heading(p).toFixed(2));}
});
test('al pasar a la vista trasera la nave no da saltos de rumbo',()=>{
 for(const x of [-88,-40,60,88]){const s=W.create(10);s.opening=null;s.player.x=x;let last=null;
  for(let route=W.turnAt-20;route<W.turnAt+W.orbitLength+60;route+=1){s.route=route;s.blend=W.ease((route-W.turnAt)/W.orbitLength);s.player.z=route;const p=Art.pose(R.camera(s,960,540),s.player);if(last!==null)assert.ok(Math.abs(wrap(p.rel-last))<.12,'x '+x+' en '+route);last=p.rel;}
  assert.ok(Math.abs(last)<.14);}
});
function sortie(free,{fire=false,steer=false,seconds=40}={}){
 const s=W.create(10),step=1/60,out={over:0,n:0};s.opening=null;s.god=true;s.grace=1e9;const at=free?W.turnAt+W.orbitLength+40:300;s.route=s.player.z=at;s.nextWave=Math.floor(at/555);if(free)s.blend=1;const sites=s.sites.length;
 for(let i=0;i<seconds/step;i++){W.update(s,{x:steer?Math.sin(i*step*.5):0,y:0,fire},step);const cam=R.camera(s,960,540),me=R.project(cam,s.player),mine=R.view(cam,s.player.x,s.player.y,s.player.z)[2];out.n++;
  for(const e of s.enemies){if(!(e.hp>0)||e.kind==='carrier')continue;const v=R.view(cam,e.x,e.y,e.z);if(v[2]<3)continue;const q=R.project(cam,e),half=(e.kind==='bomber'?28:5)*cam.lens/v[2],w=6*cam.lens/mine;if(Math.abs(q[0]-me[0])<half*.8+w*.8&&Math.abs(q[1]-me[1])<half*.35+w*.3){out.over++;break;}}}
 out.kills=s.kills;out.sites=sites-s.sites.filter(n=>n.hp>0).length;return out;
}
test('en la vista trasera ningún enemigo se pone encima de la nave',()=>{
 for(const steer of [false,true]){const f=sortie(true,{steer});assert.ok(f.over/f.n<.03,'tapada el '+(100*f.over/f.n).toFixed(1)+' %');}
});
test('con solo el teclado los cañones siguen al blanco que queda por delante, en las dos vistas',()=>{
 assert.ok(sortie(true,{fire:true,steer:true}).kills>=7);const top=sortie(false,{fire:true,steer:true});assert.ok(top.kills>=14&&top.sites>=3,JSON.stringify(top));
 // Con el puntero manda el puntero.
 const s=W.create(10);s.opening=null;s.route=900;s.player.z=900;s.enemies=[{id:'a',kind:'escort',x:40,y:34,z:950,yaw:Math.PI,hp:3,maxHp:3,age:9,fire:9,phase:0}];W.update(s,{fire:true,aim:{x:-60,y:34,z:980}},1/60);assert.ok(s.shots.filter(b=>!b.enemy).every(b=>b.vx<0));
});
test('un toque corto de giro corrige poco y mantenerlo llega al giro completo',()=>{
 const turn=t=>{const s=W.create(10);s.opening=null;s.god=true;s.blend=1;s.route=s.player.z=W.turnAt+W.orbitLength+40;s.nextWave=99;for(let i=0;i<120;i++)W.update(s,{x:i<t?1:0},1/120);return s.player.yaw;};assert.ok(turn(6)>.005&&turn(6)<.05,String(turn(6)));assert.ok(turn(120)>.85);
});
test('la nave no se sale del cuadro subiendo, bajando ni virando a tope',()=>{
 for(const y of [-1,0,1])for(const x of [-1,0,1]){const s=W.create(10);s.opening=null;s.god=true;s.blend=1;s.route=s.player.z=W.turnAt+W.orbitLength+40;s.player.y=60;s.nextWave=99;for(let i=0;i<150;i++){W.update(s,{x,y},1/60);s.player.y=60;const at=R.project(R.camera(s,960,540),s.player);assert.ok(at[1]>150&&at[1]<470,'mando '+x+','+y+': '+at[1].toFixed(0));}}
});
