const {test}=require('node:test'),assert=require('node:assert/strict');
const P=require('../physics.js');
test('extension adds exactly ten floor numbers and 1690 units of playable height',()=>{const floors=new Set(P.createPlatforms().filter(p=>p.floor>0).map(p=>p.floor));assert.equal(floors.size,20);for(let i=1;i<=20;i++)assert.ok(floors.has(i));assert.equal(P.WORLD.height,2158+P.EXTENSION.height);assert.equal(P.EXTENSION.count,10);assert.equal(P.EXTENSION.height,1690);});
test('un solo tablón colgado por piso en el tramo central, y las escaleras apoyan en sus losas',()=>{const ls=P.createLadders().filter(l=>l.custom&&!l.finalAccess);assert.equal(ls.length,4);const ps=P.createPlatforms().filter(p=>p.custom);
 const count=Array.from({length:10},(_,i)=>{
   const y=P.EXTENSION.cut+i*P.EXTENSION.tileHeight;
   const ledges=ps.filter(p=>p.kind==='ledge'&&p.y>y&&p.y<y+P.EXTENSION.tileHeight);
   return ledges.length;
 });
 assert.deepEqual(count,Array(10).fill(1));
 const layouts=new Set(Array.from({length:10},(_,i)=>ps.filter(p=>p.y===P.EXTENSION.cut+i*P.EXTENSION.tileHeight).map(p=>p.x+':'+p.w).join(',')));assert.equal(layouts.size,5);for(const l of ls){assert.ok(P.createPlatforms().some(p=>p.y===l.top&&l.x>p.x&&l.x<p.x+p.w));assert.ok(P.createPlatforms().some(p=>p.y===l.bottom&&l.x>p.x&&l.x<p.x+p.w));}});
test('desde cualquier losa de un piso se alcanza su tablón o la escalera, y de ahí el piso de arriba',()=>{
 const ps=P.createPlatforms().filter(p=>!p.arena&&!p.crane),gap=(a,b)=>Math.max(0,Math.max(a.x,b.x)-Math.min(a.x+a.w,b.x+b.w));
 for(let i=0;i<P.EXTENSION.count;i++){
  const y=P.EXTENSION.cut+i*P.EXTENSION.tileHeight,low=y+P.EXTENSION.tileHeight,bay=ps.filter(p=>p.y>=y&&p.y<=low&&p.kind!=='ground');
  for(const from of bay.filter(p=>p.y===low)){
   const seen=new Set([from]),queue=[from];while(queue.length){const a=queue.shift();for(const b of bay)if(!seen.has(b)&&a.y-b.y<=138&&gap(a,b)<=118){seen.add(b);queue.push(b);}}
   assert.ok([...seen].some(p=>p.y===y),'tramo '+i+' desde la losa '+from.x);
  }
 }
});
