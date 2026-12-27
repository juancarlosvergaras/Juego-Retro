'use strict';
// Dos jugadores simulados para los combates callejeros (Distrito Quimera y Expreso 13):
// `atento` cubre los avisos, esquiva y castiga; `bruto` solo camina hacia el más cercano y pega.
const near=(s,p)=>s.enemies.filter(n=>n.hp>0&&!n.entry&&!n.morph).sort((a,b)=>Math.abs(a.x-p.x)+2*Math.abs(a.y-p.y)-Math.abs(b.x-p.x)-2*Math.abs(b.y-p.y))[0];
function chase(p,n){const dx=n?n.x-p.x:999,dy=n?n.y-p.y:0,i={right:dx>23,left:dx< -23,up:dy< -5,down:dy>5,attack:n&&Math.abs(dx)<88&&Math.abs(dy)<22?(Math.abs(dx)<56?'uppercut':'kick'):null};if(n&&Math.abs(dx)<23&&Math.sign(dx)!==p.face){i.right=dx>0;i.left=dx<0;}return i;}
function seek(s,p,i,below){if(s.locked||p.hp>=p.maxHp*below)return i;const spot=[...s.food.filter(f=>!f.used),...s.supplies.filter(b=>!b.taken&&b.x>p.x-420&&b.x<p.x+520)].sort((a,b)=>Math.abs(a.x-p.x)-Math.abs(b.x-p.x))[0];
 if(!spot)return i;const dx=spot.x-p.x,dy=spot.y-p.y;i.right=dx>6;i.left=dx< -6;i.down=dy>5;i.up=dy< -5;if(spot.hp>0&&Math.abs(dx)<52&&Math.abs(dy)<16){i.attack='kick';i.right=i.left=false;if(Math.sign(dx)!==p.face){i.right=dx>0;i.left=dx<0;}}return i;}
function bruto(s,Q){const p=s.player,i=chase(p,near(s,p));if(i.attack)i.attack='jab';return seek(s,p,i,.6);}
function atento(s,Q){
 const p=s.player,n=near(s,p),i=chase(p,n);
 const menace=s.enemies.some(o=>o.hp>0&&(o.wind>0&&o.wind<.3||o.dash>0||o.volley>0)&&Math.abs(o.x-p.x)<260&&Math.abs(o.y-p.y)<30)||s.shots.some(b=>Math.abs(b.x-p.x)<150&&Math.abs(b.y-p.y)<24);
 if(n?.tech&&Q.techPhase(n)!=='recovery'){const down=n.tech.toY<367;i.down=down;i.up=!down;i.attack=null;}
 const bike=s.bikes.find(m=>!m.wreck&&Math.abs(m.y-p.y)<26);if(bike){i.up=bike.y>=366;i.down=!i.up;i.attack=null;}
 const drop=s.crane&&s.crane.phase!=='rest'&&s.crane.phase!=='lift'&&Math.abs(s.crane.x-p.x)<118;
 if(drop&&s.crane.phase!=='track'){i.right=s.crane.x<=p.x;i.left=!i.right;i.attack=null;}
 else if(menace&&!p.attack&&!n?.tech){i.guard=true;i.attack=null;i.left=i.right=false;}
 if(s.enemies.filter(o=>o.hp>0&&Math.abs(o.x-p.x)<110&&Math.abs(o.y-p.y)<40).length>1)i.special=true;
 return seek(s,p,i,.75);
}
// Como `atento`, pero se le escapa la mitad de los avisos: se parece a quien juega por primera vez.
function normal(s,Q){const i=atento(s,Q),n=near(s,s.player);if(!i.guard||Math.floor(s.age/.7)%2)return i;const c=chase(s.player,n);return{...c,special:i.special};}
// Juega una partida entera; al caer vuelve al puesto de control, como en el juego.
function partida(Q,quien,{minutos=14,vidas=9,saved}={}){
 let s=Q.create(saved),t=0,caidas=0,herida=0,hp=s.player.hp;const donde=[],sucesos=new Set(),puestos=[],zonas={};
 while(t<minutos*60*120&&s.mode!=='won'){
  const wave=s.wave;for(const ev of Q.update(s,quien(s,Q),1/120)){sucesos.add(ev);if(ev==='checkpoint')puestos.push(Q.checkpoint(s));}
  t++;zonas[wave]=(zonas[wave]||0)+1/120;if(s.player.hp<hp)herida+=hp-s.player.hp;hp=s.player.hp;
  if(s.mode==='down'){caidas++;donde.push(s.wave);if(caidas>vidas)break;s=Q.create(Q.checkpoint(s));hp=s.player.hp;}
 }
 return{s,gano:s.mode==='won',segundos:Math.round(t/120),caidas,donde,herida:Math.round(herida),sucesos,puestos,zonas};
}
module.exports={atento,normal,bruto,partida};
