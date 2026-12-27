(function(root){
 'use strict';const Dano=typeof module!=='undefined'&&module.exports?require('./dano.js'):root.ArcadeDamage;
 // Segunda mitad de la misión 05: el fondo de la fosa. Tres tramos seguidos, sin cortes entre ellos:
 // un carguero partido, un campo de chimeneas que escupen agua hirviendo y la estación del Consorcio,
 // con focos que buscan intrusos. Aquí viven las medidas y las reglas; el dibujo está en sea-scenery.js.
 const common=typeof module!=='undefined'&&module.exports;
 const Reef=common?require('./sea-reef'):root.ArcadeSeaReef;
 const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),ease=u=>{u=clamp(u);return u*u*(3-2*u);};
 const WIDTH=19200,BED=3060;
 const ZONES={naufragio:[10900,13750],chimeneas:[13750,16250],estacion:[16250,WIDTH]};
 // Peso de cada tramo: entra y sale en 700 píxeles para que los colores se fundan.
 function weight(id,x){const [a,b]=ZONES[id];return ease((x-a+350)/700)*(b>=WIDTH?1:1-ease((x-b+350)/700));}
 function region(x){for(const [id,[a,b]]of Object.entries(ZONES))if(x>=a&&x<b)return id;return null;}
 // Techo de agua: por encima sopla una corriente que empuja hacia el fondo.
 const CEILING=1050,DIVE=600;
 const ceiling=x=>Math.max(90,Reef.seabed(x)-CEILING);
 const shallow=(x,y)=>Reef.seabed(x)-y>DIVE;

 // ── Decorado: recortes de las láminas, con el punto que se apoya en el fondo ──
 const WRECKS=[
  {part:[880,180,610,410],foot:[300,372],x:1980,k:.92,flip:false},{part:[90,160,660,405],foot:[330,316],x:3760,k:.9,flip:true},
  {part:[90,160,660,405],foot:[330,316],x:11760,k:1.24,flip:false},{part:[880,180,610,410],foot:[300,372],x:12890,k:1.3,flip:false}
 ];
 const CHIMNEYS=Array.from({length:8},(_,i)=>({x:13960+i*318,cell:[0,2,1,3][i%4],k:i%3===1?1.16:.98,flip:i%2===1}));
 // Bocas de cada celda, en píxeles de la lámina (260×440).
 const MOUTHS=[[[131,56]],[[349-260,128],[425-260,214]],[[651-520,24],[587-520,258]],[[915-780,97],[859-780,200],[969-780,278]]];
 const STATION={x:16480,k:1.1,foot:500};
 const spot=(x,y)=>({x:STATION.x+x*STATION.k,y:BED+12+(y-STATION.foot)*STATION.k});

 // ── Fisuras: burbujean un segundo y luego sueltan una columna hirviendo ──
 const VENTS=Array.from({length:7},(_,i)=>({x:14120+i*318,shift:i*1.7})),CYCLE=5.4,WARN=3.1,BURST=4.2,TALL=440;
 function vent(v,time){const u=(time+v.shift)%CYCLE;return u<WARN?{phase:'calm',u:u/WARN}:u<BURST?{phase:'warn',u:(u-WARN)/(BURST-WARN)}:{phase:'burst',u:(u-BURST)/(CYCLE-BURST)};}
 const scald=(v,time)=>{const q=vent(v,time);return q.phase==='burst'?TALL*ease(q.u*5)*(1-ease((q.u-.82)/.18)*.4):0;};
 function updateVents(s,p,e,dt,tools){
  if(p.x<ZONES.chimeneas[0]-700||p.x>ZONES.chimeneas[1]+700)return;
  for(const v of VENTS){
   const q=vent(v,s.time),high=scald(v,s.time);
   if(q.phase!==v.last){if(v.last!==undefined&&Math.abs(v.x-p.x)<620&&q.phase!=='calm')tools.emit(s,q.phase==='warn'?'ventWarn':'vent',{x:v.x,y:BED-60});v.last=q.phase;}
   if(!high)continue;
   if(Math.abs(p.x-v.x)<36&&p.y>BED-high){p.y=Math.max(BED-high-10,p.y-230*dt);tools.hurt(s,p,e,Dano.foe.slam,v.x+(p.x<v.x?1:-1));}
   for(const n of s.enemies)if(n.hp>0&&Math.abs(n.x-v.x)<36+n.w/2&&n.y>BED-high){if(!(n.scald>s.time)){n.scald=s.time+.5;tools.damage(n,2);}}
  }
 }

 // ── Focos de la estación: quien se queda en la luz recibe torpedos ──
 const LAMPS=[{...spot(443,222),base:-2.25,swing:.62,pace:.62},{...spot(609,228),base:-.9,swing:.6,pace:.5},{...spot(1208,297),base:-2.1,swing:.75,pace:.7}],REACH=640,HALF=.13;
 const lampAngle=(l,time,i)=>l.base+Math.sin(time*l.pace+i*2.1)*l.swing;
 function lit(p,time){
  return LAMPS.findIndex((l,i)=>{const dx=p.x-l.x,dy=p.y-20-l.y,d=Math.hypot(dx,dy);if(d>REACH||d<30)return false;let a=Math.atan2(dy,dx)-lampAngle(l,time,i);a=Math.atan2(Math.sin(a),Math.cos(a));return Math.abs(a)<HALF;});
 }
 function updateLamps(s,p,e,dt,tools){
  s.alarm=Math.max(0,(s.alarm||0)-dt*.35);s.salvo=Math.max(0,(s.salvo||0)-dt);
  if(p.x<ZONES.estacion[0]||p.cloak>0)return;
  const found=lit(p,s.time);if(found<0)return;
  s.alarm=Math.min(1,s.alarm+dt*1.9);
  if(s.alarm<1||s.salvo>0)return;
  s.salvo=3.6;s.alarm=.35;tools.emit(s,'warning',{text:'¡FOCO! La estación lanza torpedos'});tools.emit(s,'siren');
  const from=spot(1300,392);for(const k of [-1,1])s.bullets.push({x:from.x,y:from.y+k*16,vx:-150,vy:k*46,enemy:true,damage:Dano.foe.torpedo,life:5.2,type:'torpedo',homing:1.5,age:0});
 }
 const api={WIDTH,BED,ZONES,CEILING,DIVE,WRECKS,CHIMNEYS,MOUTHS,STATION,VENTS,TALL,LAMPS,REACH,HALF,weight,region,ceiling,shallow,spot,vent,scald,lampAngle,lit,updateVents,updateLamps};
 if(common)module.exports=api;else root.ArcadeSeaAbyss=api;
})(typeof window!=='undefined'?window:globalThis);
