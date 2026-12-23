const {test}=require('node:test'),assert=require('node:assert/strict');
const P=require('../physics.js');
test('extension adds exactly ten floor numbers and 1690 units of playable height',()=>{const floors=new Set(P.createPlatforms().filter(p=>p.floor>0).map(p=>p.floor));assert.equal(floors.size,20);for(let i=1;i<=20;i++)assert.ok(floors.has(i));assert.equal(P.WORLD.height,2158+P.EXTENSION.height);assert.equal(P.EXTENSION.count,10);assert.equal(P.EXTENSION.height,1690);});
test('three optional ledges removed in bays with a ladder or scaffold',()=>{const ls=P.createLadders().filter(l=>l.custom&&!l.finalAccess);assert.equal(ls.length,4);const ps=P.createPlatforms().filter(p=>p.custom);
 const count=Array.from({length:10},(_,i)=>{
   const y=P.EXTENSION.cut+i*P.EXTENSION.tileHeight;
   const ledges=ps.filter(p=>p.kind==='ledge'&&p.y>y&&p.y<y+P.EXTENSION.tileHeight);
   if(ledges.length===1)assert.ok(ls.some(l=>l.top===y)||ps.some(p=>p.kind==='scaffold'&&p.supportBottom===y+P.EXTENSION.tileHeight));
   return ledges.length;
 });
 assert.deepEqual(count,[2,2,1,2,2,2,1,2,2,1]);
 const layouts=new Set(Array.from({length:10},(_,i)=>ps.filter(p=>p.y===P.EXTENSION.cut+i*P.EXTENSION.tileHeight).map(p=>p.x+':'+p.w).join(',')));assert.equal(layouts.size,5);for(const l of ls){assert.ok(P.createPlatforms().some(p=>p.y===l.top&&l.x>p.x&&l.x<p.x+p.w));assert.ok(P.createPlatforms().some(p=>p.y===l.bottom&&l.x>p.x&&l.x<p.x+p.w));}});
