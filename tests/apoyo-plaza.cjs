'use strict';
// Quien juega la plaza: lee la postura (tarda un cuarto de segundo), camina a 200 px/s y salta.
const B=require('../new-york-boss'),FLOOR=472;
function dodge(s,p,e){
 const b=s.boss,o={left:false,right:false,down:false,jump:false};let x=0;const flee=(at,half)=>{if(Math.abs(p.x-at)<half+18)x=p.x>=at?(at+half+40<930?1:-1):(at-half-40>30?-1:1);};
 const read=b.age>.25,k=b.phase;
 for(const h of s.hazards){const d=h.x-p.x;if(h.type==='wave'&&h.dir*-d>0&&Math.abs(d)<92)o.jump=true;if(h.type==='missile')flee(h.x,80);if(h.type==='fist')flee(h.x,104);}
 if(read){
  if(k==='slide'&&(p.x-b.x)*b.slideDir>0&&Math.abs(p.x-b.x)<118)o.jump=true;
  if(k==='grenadeWarn'||k==='grenade')for(const t of b.targets)flee(t,60);
  if(k==='missileWarn')for(const t of b.targets)flee(t,78);
  if(k==='sweepWarn')flee(b.x+b.facing*115,104);
  if(k==='vault'&&b.age>B.VAULT.lock&&b.age<B.VAULT.land)flee(b.targets[0],B.VAULT.half);
 }
 // Una bala que llega a la altura del pecho se esquiva agachándose; si viene baja, saltando.
 for(const q of e?.bullets||[]){if(!q.enemy||q.slot===9)continue;const t=(p.x-q.x)/(q.vx||1e-6);if(t<=0||t>.3)continue;const y=q.y+q.vy*t;if(y<FLOOR-50||y>FLOOR+4)continue;if(y<FLOOR-34&&!o.jump)o.down=true;else o.jump=true;}
 if(!x&&b.stage===2&&Math.abs(p.x-b.x)<150)x=p.x<b.x?-1:1;
 o.right=x>0;o.left=x<0;return o;
}
module.exports={dodge,FLOOR};
