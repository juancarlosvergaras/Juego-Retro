const {test}=require('node:test'),assert=require('node:assert/strict'),X=require('../extraction.js');
test('el helicóptero baja, se queda a ras de azotea y espera lo que haga falta con la puerta abierta',()=>{
 const s=X.hover();let last=s.x;for(let i=0;i<X.ARRIVE*60+2;i++){X.settleDown(s,1/60);assert.ok(s.x>=last-1e-9);last=s.x;}
 assert.ok(s.ready);const y=s.y;assert.ok(s.ground-(s.y+17)<=44,'la cabina queda a un paso del suelo');for(let i=0;i<60*120;i++)X.settleDown(s,1/60);assert.equal(s.y,y);assert.equal(s.door,0);
 assert.equal(X.reach(s,{x:s.doorX,y:s.ground+400,grounded:true}),Infinity,'desde abajo no se sube');assert.equal(X.reach(s,{x:s.doorX,y:s.ground,grounded:false}),Infinity);assert.ok(X.reach(s,{x:s.doorX+20,y:s.ground,grounded:true})===20);
});
test('cualquier forma camina hasta la puerta, salta dentro y despega',()=>{
 for(const form of ['soldier','wolf','tank'])for(const x of [110,620]){
  const p={x,y:-140,anim:0,form},s=X.create(p);X.update(s,p,.3);assert.equal(s.phase,'walk');assert.equal(p.y,-140);assert.ok(Math.abs(p.x-s.doorX)<Math.abs(x-s.doorX));assert.ok(Math.abs(p.vx)>0);
  while(s.phase==='walk')X.update(s,p,1/60);assert.equal(s.phase,'hop');assert.ok(Math.abs(p.x-s.doorX)<.01);assert.ok(!p.rescueGrip,'ya no hay cuerda');
  while(!s.boarded)X.update(s,p,1/60);assert.ok(Math.abs(p.y-(s.ground-X.CABIN))<4,'cae en el suelo de la cabina');
  for(let i=0;i<600;i++)X.update(s,p,1/60);assert.ok(s.done&&s.x>729&&s.y<s.ground-140);
 }
});
test('airborne rescue lands on the roof before walking',()=>{const p={x:150,y:-240,anim:0,form:'soldier'},s=X.create(p);X.update(s,p,.2);assert.equal(s.phase,'land');assert.ok(p.y< -140);X.update(s,p,.3);assert.equal(s.phase,'walk');assert.equal(p.y,-140);});
