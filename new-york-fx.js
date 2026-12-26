(function(root){
 'use strict';
 // Luz y guerra de la misión 08: ciudad al atardecer, humo entre los rascacielos, fuego en las fachadas,
 // andamios que tapan las uniones, escombros, drones, blindado y agua. Solo dibuja (new-york-war.js decide).
 const W=960,H=540,FLOOR=472,TAU=Math.PI*2,clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
 const rnd=n=>{const s=Math.sin(n*127.1+311.7)*43758.5453;return s-Math.floor(s);};
 function glow(c,x,y,r,rgb,a){if(a<=.006||r<2)return;c.save();c.globalCompositeOperation='screen';const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,'rgba('+rgb+','+Math.min(1,a).toFixed(3)+')');g.addColorStop(.4,'rgba('+rgb+','+Math.min(1,a*.36).toFixed(3)+')');g.addColorStop(1,'rgba('+rgb+',0)');c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);c.restore();}
 // Luces pintadas y fachadas que arden, en la referencia de 900 × 600 de cada lámina.
 const LAMPS=[[[60,470,92],[715,470,84],[855,470,84],[212,395,46]],[[50,470,96],[745,470,86],[860,470,80],[703,440,50],[195,440,46]]],FIRES=[[[227,378],[748,398]],[[795,386],[34,372]]],AVENUE=[[395,366],[505,372]];
 const RUBBLE=[[330,1430,2700,3470,4560,5350],[340,1430,2560,3460,4560]],CRATERS=[[560,1720,2900,4130,5000],[580,1720,2920,4180]];
 const TONE=[[.16,.26,.1],[.16,.24,.08],[.12,.14,.06]],AMBIENT=[.22,.27,.17],WARM='255,190,112',FIRE='255,146,64';
 function create(images){
  const War=root.ArcadeNewYorkWar,Cars=root.ArcadeWreckedCars,tones=[];
  // La misma pintura con menos color y más sombra: la pelea va por delante.
  function backdrop(floor){
   if(tones[floor])return tones[floor];const img=[images.city,images.midtown,images.plaza][floor],o=root.document.createElement('canvas'),[grey,high,low]=TONE[floor];o.width=img.width;o.height=img.height;const g=o.getContext('2d');g.drawImage(img,0,0);
   g.globalCompositeOperation='saturation';g.fillStyle='rgba(128,128,128,'+grey+')';g.fillRect(0,0,o.width,o.height);g.globalCompositeOperation='source-atop';
   const f=g.createLinearGradient(0,0,0,o.height);f.addColorStop(0,'rgba(24,14,40,'+high+')');f.addColorStop(.82,'rgba(24,14,40,'+(high*.92)+')');f.addColorStop(.9,'rgba(24,14,40,'+low+')');f.addColorStop(1,'rgba(24,14,40,'+low+')');g.fillStyle=f;g.fillRect(0,0,o.width,o.height);
   if(floor===0){g.globalCompositeOperation='soft-light';const w=g.createLinearGradient(0,0,0,o.height*.8);w.addColorStop(0,'rgba(255,120,60,.18)');w.addColorStop(1,'rgba(255,176,96,.34)');g.fillStyle=w;g.fillRect(0,0,o.width,o.height);}
   return tones[floor]=o;
  }
  // Humo de píxel: tres bocanadas pintadas una vez y repetidas con distinto tamaño.
  const puffs=[];
  function puff(c,x,y,r,k,kind=0){
   if(k<=.01)return;if(!puffs[kind]){const o=root.document.createElement('canvas');o.width=o.height=26;const g=o.getContext('2d'),ink=[['#241d28','#3a303a','#584850'],['#4a3a40','#6e5650','#a07a5c']][kind];for(let j=0;j<26;j++)for(let i=0;i<26;i++){const dx=i-12.5,dy=j-12.5,a=Math.atan2(dy,dx),e=10+1.8*Math.sin(a*3+kind)+1.2*Math.sin(a*5),d=Math.hypot(dx,dy);if(d>e)continue;const l=(-dx*.5-dy*.8)/e+(rnd(i*7+j*31)-.5)*.5;g.fillStyle=l>.36?ink[2]:l>-.25?ink[1]:ink[0];g.fillRect(i,j,1,1);}puffs[kind]=o;}
   c.globalAlpha=Math.min(1,k);c.drawImage(puffs[kind],Math.round(x-r),Math.round(y-r),Math.round(r*2),Math.round(r*2));c.globalAlpha=1;
  }
  function plume(c,x,y,time,seed,tall=250,wide=1){for(let i=0;i<15;i++){const u=(time*.055+i/15+seed)%1;puff(c,x+(u*u*70+Math.sin(u*7+seed*9+time*.3)*8)*wide,y-u*tall,(9+u*38)*wide,.5*Math.sin(Math.min(1,u*5)*Math.PI/2)*(1-u),i%5===0&&u<.3?1:0);}}
  // Lo que arde detrás de la acera y lo que queda tirado en ella. `c` ya está en coordenadas del mundo.
  function war(c,s,camera,time){
   if(s.floor>1)return;const World=root.ArcadeNewYorkWorld,map=World.panorama(s.floor),k=map.width/900,ky=map.height/600,seen=(x,m=160)=>x>camera-m&&x<camera+W+m;
   for(let i=Math.floor((camera-map.origin)/map.width);i<=Math.floor((camera+W-map.origin)/map.width);i++){
    const left=map.origin+i*map.width,odd=((i%2)+2)%2,[ax,ay]=AVENUE[odd],px=left+ax*k,py=map.top+ay*ky;if(seen(px,220)){plume(c,px,py,time,i*.31,260);glow(c,px,py+4,60,FIRE,.3+.08*Math.sin(time*9+i));}
    const [fx,fy]=FIRES[s.floor][odd],x=left+fx*k,y=map.top+fy*ky;if(!seen(x))continue;
    c.fillStyle='rgba(14,9,14,.85)';c.fillRect(Math.round(x-15),Math.round(y-26),30,40);glow(c,x,y-6,86,FIRE,.42+.12*Math.sin(time*13+i));for(let q=-1;q<2;q++)Cars.flame(c,x+q*9,y+13-Math.abs(q)*3,2,Math.floor(time*9+q*2+i));plume(c,x,y-20,time*1.5,i*.17+.4,150,.6);
   }
   if(images.rubble){for(const [i,x]of RUBBLE[s.floor].entries())if(seen(x))c.drawImage(images.rubble,i%2*170,0,170,46,x-85,s.geometry.curb-28,170,46);for(const x of CRATERS[s.floor])if(seen(x))c.drawImage(images.rubble,340,0,170,46,x-85,FLOOR-8,170,46);}
   if(images.scaffold)for(const [i,x]of World.seams(s.floor).entries())if(seen(x)){for(const d of[-1,1]){const g=c.createLinearGradient(x+d*72,0,x+d*118,0);g.addColorStop(0,'rgba(12,8,18,.5)');g.addColorStop(1,'rgba(12,8,18,0)');c.fillStyle=g;c.fillRect(d<0?x-118:x+72,-240,46,s.geometry.curb+240);}c.drawImage(images.scaffold,i%2*200,0,200,720,x-100,s.geometry.curb-708,200,720);glow(c,x,s.geometry.curb-84,96,WARM,.24+.03*Math.sin(time*5+i));}
  }
  // Ceniza y pavesas que cruzan la calle.
  function ash(c,camera,time){for(let i=0;i<26;i++){const u=(time*(.05+i%4*.015)+rnd(i))%1,x=((rnd(i+40)*1100+time*(26+i%5*9)-camera*.9)%1060+1060)%1060-50,y=u*500-20;c.globalAlpha=.5*Math.sin(u*Math.PI);c.fillStyle=i%4===0?'#ffb45c':'#8a7f86';c.fillRect(Math.round(x),Math.round(y+Math.sin(time*2+i)*6),i%3?2:3,2);}c.globalAlpha=1;}
  const near=(x,camera,m=140)=>x>camera-m&&x<camera+W+m;
  function props(c,s,camera,time){
   if(s.floor>1||!images.street)return;const cell=(i,x)=>c.drawImage(images.street,i*100,0,100,120,x-50,FLOOR-108,100,120),shade=(x,w)=>{c.fillStyle='rgba(12,9,18,.45)';c.fillRect(x-w,FLOOR-1,w*2,5);};
   for(const [i,x]of War.HYDRANTS[s.floor].entries())if(near(x,camera)){const dead=s.broken.has('hydrant-'+s.floor+'-'+i);shade(x,14);cell(dead?1:0,x);}
   for(const [i,x]of War.GAS[s.floor].entries())if(near(x,camera)&&!s.broken.has('gas-'+s.floor+'-'+i)){shade(x,32);cell(2,x);}
   for(const [i,x]of War.CARTS[s.floor].entries())if(near(x,camera)){const dead=s.broken.has('cart-'+s.floor+'-'+i);shade(x,36);cell(dead?4:3,x);}
  }
  function water(c,s,time){for(const j of s.jets||[]){const k=clamp((War.JET.life-j.age)/.6)*clamp(j.age/.15),tall=190*k;c.save();c.globalCompositeOperation='screen';for(const [w,a]of[[26,.16],[15,.3],[6,.6]]){c.globalAlpha=a*k;c.fillStyle='#9fe0ff';c.fillRect(Math.round(j.x-w/2),Math.round(FLOOR-14-tall),w,Math.round(tall));}c.restore();
   for(let i=0;i<46;i++){const u=(time*1.5+i/46)%1,side=(rnd(i)-.5)*2,x=j.x+side*(6+u*52),y=FLOOR-14-tall*Math.sin(Math.min(1,u*1.25+.1)*Math.PI*.8)*(.7+rnd(i+9)*.5);c.globalAlpha=k*(1-u*.7);c.fillStyle=i%3?'#bfeaff':'#ffffff';c.fillRect(Math.round(x),Math.round(y),i%4?2:4,i%3?3:5);}c.globalAlpha=.4*k;c.fillStyle='#8fc8e8';c.fillRect(Math.round(j.x-58),FLOOR+1,116,3);c.globalAlpha=1;}}
  function drops(c,s,p,time){for(const d of s.drops||[])root.ArcadePickupRenderer?.draw(c,d,time,p);}
  function drone(c,n,time){
   if(n.crashed)return;const m=War.muzzle(n);
   if(n.hp>0&&n.state==='lock'&&n.aim){const k=clamp(n.stateAge/War.FLY.lock),dx=n.aim.x-m.x,dy=n.aim.y-m.y,long=Math.hypot(dx,dy)||1,firm=n.stateAge>War.FLY.lock-War.FLY.hold;c.save();c.translate(m.x,m.y);c.rotate(Math.atan2(dy,dx));c.globalAlpha=(.35+.4*k)*(firm?1:Math.floor(time*16)%2?1:.5);c.fillStyle='#ff4a3c';c.fillRect(0,firm?-1:0,long+40,firm?2:1);c.restore();}
   c.fillStyle='rgba(12,9,18,.3)';c.fillRect(Math.round(n.x-22),FLOOR-1,44,4);
   c.save();c.translate(Math.round(n.x),Math.round(n.y-10));c.rotate(n.tilt);c.scale(n.facing,1);if(n.hit>0)c.filter='brightness(1.6)';c.drawImage(images.drone,Math.floor(time*26+n.seed)%8*92,0,92,56,-46,-32,92,56);c.restore();
   if(n.hp<=0){for(let i=0;i<5;i++){const u=(time*2+i/5)%1;puff(c,n.x-n.facing*u*14,n.y-14-u*40,4+u*10,.6*(1-u),i%2);}glow(c,n.x,n.y-10,34,FIRE,.7);return;}
   glow(c,n.x+n.facing*18,n.y-10,n.state==='lock'?26:14,'255,70,50',n.state==='lock'?.8:.45);if(n.flash>0)glow(c,m.x,m.y,30,'255,220,150',.9);
  }
  function truck(c,n,time){
   const dead=n.state==='dead'&&n.stateAge>1.9,x=Math.round(n.x+Math.sin(time*(n.state==='ramWarn'?46:22))*(n.state==='ramWarn'?2:dead?0:.6)),y=n.y+9;
   c.fillStyle='rgba(12,9,18,.5)';c.fillRect(x-122,FLOOR+3,246,7);
   const frame=dead?4:((Math.floor(n.roll/4)%4)+4)%4;const paint=()=>c.drawImage(images.truck,frame*270,0,270,150,x-138,y-138,270,150);if(n.hit>0&&!dead)c.filter='brightness(1.28)';paint();
   if(!dead){const o=War.pivot(n);c.save();c.translate(o.x,o.y);c.rotate(-n.aim);c.drawImage(images.truckGun,-96+(n.flash>0?3:0),-24,130,44);c.restore();}c.filter='none';
   const fierce=n.hp<=n.maxHp/2;
   if(dead||fierce){for(const [i,q]of [[-52,-70],[30,-84],[76,-62]].entries()){if(!dead&&i!==1)continue;plume(c,x+q[0],y+q[1],time*2.2,i*.3,dead?170:110,.7);if(dead||i===1)Cars.flame(c,x+q[0],y+q[1]+8,2,Math.floor(time*9+i));glow(c,x+q[0],y+q[1],56,FIRE,.5);}}
   if(!dead){for(const d of[0,1])glow(c,x-108,y-48+d*6,46,'255,226,170',.4);for(let i=0;i<4;i++){const u=(time*1.8+i/4)%1;puff(c,x+100+u*20,y-104-u*36,3+u*9,.4*(1-u)*(n.state==='ramWarn'?1.8:1),0);}}
   if(n.flash>0){const m=War.gunAt(n);glow(c,m.x,m.y,52,'255,214,140',.9);c.fillStyle='#fff2c0';c.fillRect(Math.round(m.x-7),Math.round(m.y-3),12,6);}
  }
  function mark(c,x,r,time,k){if(k<=0)return;const beat=.5+.5*Math.sin(time*16);c.save();c.fillStyle='#ff5a3a';for(let i=0;i<4;i++){c.globalAlpha=(.13+.07*beat)*k*(1-i/4);c.fillRect(Math.round(x-r),FLOOR-10-i*7,r*2,7);}c.globalAlpha=(.55+.4*beat)*k;c.fillRect(Math.round(x-r),FLOOR-3,r*2,7);c.globalAlpha=k;c.fillStyle='#ffe0a0';for(const d of[-1,1]){c.fillRect(Math.round(x+d*r)-(d>0?12:0),FLOOR+5,12,3);c.fillRect(Math.round(x+d*r)-1,FLOOR-9,3,17);}c.restore();}
  function warnings(c,s,p,time){
   for(const n of s.enemies){if(n.kind!=='armored'||n.hp<=0)continue;const k=clamp(n.stateAge/.3);
    if(n.state==='gunWarn'){const m=War.gunAt(n),beat=.5+.5*Math.sin(time*18);c.save();c.translate(m.x,m.y);c.rotate(Math.PI-n.aim);c.globalAlpha=(.35+.5*beat)*k;c.fillStyle='#ff5a3a';for(let x=(time*220)%18;x<560;x+=18)c.fillRect(Math.round(x),-1,9,2);c.restore();}
    if(n.state==='mortarWarn')for(const x of n.marks)mark(c,x,50,time,k);
    if(n.state==='ramWarn'){const from=n.x-110,to=War.TRUCK.front-134;mark(c,(from+to)/2,(from-to)/2,time,k);c.fillStyle='#ffe0a0';for(let i=0;i<6;i++){const u=(time*1.6+i/6)%1,x=Math.round(from+(to-from)*u);c.globalAlpha=k*Math.sin(u*Math.PI);for(let q=0;q<5;q++){c.fillRect(x+q*2,FLOOR-18-q*2,2,2);c.fillRect(x+q*2,FLOOR-18+q*2,2,2);}}c.globalAlpha=1;}}
   for(const h of s.shells||[]){mark(c,h.to,50,time,1);const u=clamp(h.age/h.life),a=Math.atan2((FLOOR-6-h.y0)-190*Math.PI*Math.cos(u*Math.PI),h.to-h.x0);for(let i=0;i<4;i++)puff(c,h.x-Math.cos(a)*i*9,h.y-Math.sin(a)*i*9,4+i*2,.5*(1-i/4),0);c.save();c.translate(Math.round(h.x),Math.round(h.y));c.rotate(a);c.fillStyle='#17131a';c.fillRect(-9,-4,18,8);c.fillStyle='#8a5a44';c.fillRect(-7,-3,12,5);c.fillStyle='#ffcf7a';c.fillRect(-12,-2,4,4);c.restore();}
  }
  function light(c,s,p,e,powers,cut){
   const Fx=root.ArcadeMissionOneFx;if(!Fx)return;const list=[],time=s.time,cam=s.camera.x,World=root.ArcadeNewYorkWorld,add=(x,y,r,a,rgb,ga)=>{if(x>cam-r&&x<cam+W+r)list.push({x,y,r,a,glow:rgb,ga});};
   if(s.floor<2){
    const map=World.panorama(s.floor),k=map.width/900,ky=map.height/600;
    for(let i=Math.floor((cam-200-map.origin)/map.width);i<=Math.floor((cam+W+200-map.origin)/map.width);i++){const left=map.origin+i*map.width,odd=((i%2)+2)%2;for(const [x,y,r]of LAMPS[s.floor])add(left+x*k,map.top+y*ky,r*k,.7,WARM,.12);const [fx,fy]=FIRES[s.floor][odd];add(left+fx*k,map.top+fy*ky,130,.8,FIRE,.16+.05*Math.sin(time*13+i));add(left+450*k,430,330,.75);}
    for(const x of World.seams(s.floor))add(x,s.geometry.curb-70,120,.7);
    for(const car of s.traffic)if(car.visible&&car.w>14&&!(car.damage?.hp===0))add(car.x,car.y-car.h*.35,30+car.w*1.4,.8,car.outbound?'255,80,60':'255,236,190',.24);
    for(const [i,car]of s.parked.entries())if(!(car.stage>1)){const blue=Math.floor(time*4+i)%2===0;add(car.x+(blue?-10:8),car.y-44,96,.75,blue?'90,170,255':'255,80,70',.3);}
    for(const j of s.jets)add(j.x,FLOOR-90,110,.6,'150,216,255',.12);
    add(World.widths[s.floor]-200,FLOOR-80,190,.85,'255,220,140',.08);
   }else{add(480,330,520,.8);add(300,430,260,.7,WARM,.07);add(s.boss.stage===1?s.boss.robotX:s.boss.x,FLOOR-130,230,.8,s.boss.rage?FIRE:null,.12);add(s.boss.x,s.boss.y-40,120,.8);for(const h of s.hazards)add(h.x,h.y??FLOOR-30,110,.8,FIRE,.2);}
   for(const n of s.enemies)if(n.hp>0||n.kind==='armored'){add(n.x,n.y-26,n.kind==='armored'?230:66,.66);if(n.kind==='armored'&&n.state==='dead')add(n.x,FLOOR-60,220,.9,FIRE,.24);}
   for(const a of s.allies)if(a.hp>0)add(a.x,a.y-26,60,.55);
   for(const h of s.shells||[])add(h.x,h.y,90,.8,FIRE,.22);
   Fx.lightmap(c,{x:cam,y:s.camera.y},W,H,Fx.collect({player:p,encounter:{...e,enemies:s.enemies},powers,time,arrival:null,departing:cut,lamps:list,checkpoint:null}),AMBIENT[s.floor]);
  }
  return{backdrop,war,ash,props,water,drops,drone,truck,warnings,light};
 }
 const api={create,LAMPS,FIRES,RUBBLE,CRATERS};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ArcadeNewYorkFx=api;
})(typeof window!=='undefined'?window:globalThis);
