'use strict';
// Quien pilota la misión 10 solo con teclado: mantiene el disparo, esquiva lo que viene en el próximo
// segundo y procura quedar frente al blanco. Decide diez veces por segundo, no en cada cuadro.
const W=require('../horizon-world');
function pilot(){
 let next=0,last={x:0,y:0};
 return s=>{
  const p=s.player;if(s.t<next)return{fire:true,special:true,...last};next=s.t+.1;
  const over=s.blend<.5,carrier=s.enemies.find(n=>n.kind==='carrier'&&n.defeat==null),f={x:Math.sin(p.yaw),z:Math.cos(p.yaw)};
  const goal=W.targets(s).filter(n=>over?n.z>p.z+8&&n.z<p.z+110:true).sort((a,b)=>Math.hypot(a.x-p.x,a.z-p.z)-Math.hypot(b.x-p.x,b.z-p.z))[0];
  const drift=over?{x:0,z:s.enemies.some(n=>n.kind==='duquesa')?0:s.speed}:carrier?{x:0,z:0}:{x:f.x*s.speed,z:f.z*s.speed};let best=-Infinity;
  for(const x of [0,-1,1])for(const y of [0,-1,1]){
   const v=over?{x:x*62,y:0,z:drift.z-y*45}:carrier?{x:x*70*Math.cos(carrier.yaw),y:-y*26,z:-x*70*Math.sin(carrier.yaw)}:{x:drift.x+x*30*f.z,y:-y*34,z:drift.z-x*30*f.x};let score=0;
   if(over){const lead=s.lead-y*20;if(Math.abs(p.x+x*18)>86||lead>32||lead<-28)score-=30;}
   for(const b of s.shots){if(!b.enemy)continue;for(let t=.05;t<1;t+=.08){const d=Math.hypot(b.x+b.vx*t-p.x-v.x*Math.min(t,.45),b.y+b.vy*t-p.y-v.y*Math.min(t,.45),b.z+b.vz*t-p.z-v.z*t+(over?-(v.z-drift.z)*0:0));if(d<9)score-=(10-d)*(1.3-t)*2;}}
   if(goal){const side=over?goal.x-p.x-x*14:((goal.x-p.x)*f.z-(goal.z-p.z)*f.x)-x*14;score-=Math.min(6,Math.abs(side)*.05);if(!over)score-=Math.min(4,Math.abs(goal.y-p.y+y*8)*.06);}
   if(over)score-=Math.abs(s.lead-y*8+8)*.03;if(x===last.x&&y===last.y)score+=.3;
   if(score>best){best=score;last={x,y};}
  }
  return{fire:true,special:true,...last};
 };
}
module.exports={pilot};
