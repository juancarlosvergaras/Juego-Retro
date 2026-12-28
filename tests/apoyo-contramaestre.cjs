'use strict';
const B=require('../contramaestre');
// Alguien corriente en la cubierta: camina, tarda un cuarto de segundo en leer la postura y salta.
function dodge(g){
 const {p,b,r}=g,o={x:0,y:0};let jump=false,duck=false;const go=d=>{o.x=d;},flee=(x,half)=>{if(Math.abs(p.x-x)<half+16)go(p.x>=x?(x+half+30<700?1:-1):(x-half-30>30?-1:1));};
 const read=b.move&&b.age>.25;
 for(const h of r.hazards){const d=h.x-p.x,near=h.vx*-d>0;if(h.kind==='barrel'&&!(h.delay>0)&&near&&Math.abs(d)<62)jump=true;if(h.kind==='wave'&&!(h.delay>.1)&&near&&Math.abs(d)<66)jump=true;if(h.kind==='wrench'&&Math.abs(d)<95)duck=true;if((h.kind==='can'||h.kind==='hook')&&h.life>.2)flee(h.x,h.kind==='can'?36:24);if(h.kind==='steam')flee(h.x,24);}
 if(read){if(b.move==='rush'&&B.tell(b)===null&&(p.x-b.x)*b.face>0&&Math.abs(p.x-b.x)<112)jump=true;if(b.move==='stomp'&&b.age<B.wind(b)+.72)flee(b.targetX,46);if(b.move==='crane'&&B.tell(b)!==null)flee(b.targetX,24);if(b.move==='spill'&&b.marks){const free=b.marks.slice(1).map((x,i)=>(x+b.marks[i])/2),t=free.sort((a,q)=>Math.abs(a-p.x)-Math.abs(q-p.x))[0];if(Math.abs(t-p.x)>4)go(t-p.x);}if(b.move==='steam'&&B.tell(b)!==null){const free=[b.vents[0]+B.VENT/2,b.vents[1]+B.VENT/2],t=free.sort((a,q)=>Math.abs(a-p.x)-Math.abs(q-p.x))[0];if(Math.abs(t-p.x)>4)go(t-p.x);}}
 if(!o.x&&!jump&&!duck&&Math.abs(p.x-b.x)<70&&!b.move)go(p.x>b.x?(p.x<640?1:-1):(p.x>90?-1:1));
 g.held=jump&&p.grounded?true:!p.grounded;return{stroll:true,x:Math.sign(o.x),y:duck&&p.grounded&&!jump?1:0,jump:g.held&&(!p.grounded||jump)};
}
module.exports={dodge};
