(function(root){
 'use strict';
 // Luz y guerra de la misión 08: ciudad al atardecer, humo entre los rascacielos, fuego en las fachadas,
 // andamios que tapan las uniones, escombros, drones, blindado y agua. Solo dibuja (new-york-war.js decide).
 const W=960,H=540,FLOOR=472,TAU=Math.PI*2,clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
 const rnd=n=>{const s=Math.sin(n*127.1+311.7)*43758.5453;return s-Math.floor(s);};
 function glow(c,x,y,r,rgb,a){if(a<=.006||r<2)return;c.save();c.globalCompositeOperation='screen';const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,'rgba('+rgb+','+Math.min(1,a).toFixed(3)+')');g.addColorStop(.4,'rgba('+rgb+','+Math.min(1,a*.36).toFixed(3)+')');g.addColorStop(1,'rgba('+rgb+',0)');c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);c.restore();}
 // Luces pintadas y fachadas que arden, en la referencia de 900 × 600 de cada lámina.
 const LAMPS=[[[60,470,92],[715,470,84],[855,470,84],[212,395,46]],[[50,470,96],[745,470,86],[860,470,80],[703,440,50],[195,440,46]]],FIRES=[[[227,378],[748,398]],[[795,386],[34,372]]],AVENUE=[[395,366],[505,372]];
 const RUBBLE=[[560,2100,3000,4540,5380,6930],[560,2000,2990,4100,5380]],CRATERS=[[930,3330,5740],[930,3330,5730]];
 const TONE=[[.34,.36,.1],[.34,.34,.08],[.16,.2,.06]],AMBIENT=[.17,.2,.13],WARM='255,190,112',FIRE='255,146,64';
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
   // Marquesinas: el piso claro y las bombillas dicen que ahí se puede subir.
   if(images.canopy)for(const [i,x]of World.CANOPIES[s.floor].entries())if(seen(x)){const y=s.geometry.curb-80;c.fillStyle='rgba(12,8,18,.42)';c.fillRect(x-78,y+22,156,34);c.drawImage(images.canopy,(i+s.floor)%2*180,0,180,70,x-90,y-20,180,70);glow(c,x,y+34,104,WARM,.3+.03*Math.sin(time*4+i));}
  }
  // Ceniza y pavesas que cruzan la calle.
  function ash(c,camera,time){for(let i=0;i<26;i++){const u=(time*(.05+i%4*.015)+rnd(i))%1,x=((rnd(i+40)*1100+time*(26+i%5*9)-camera*.9)%1060+1060)%1060-50,y=u*500-20;c.globalAlpha=.5*Math.sin(u*Math.PI);c.fillStyle=i%4===0?'#ffb45c':'#8a7f86';c.fillRect(Math.round(x),Math.round(y+Math.sin(time*2+i)*6),i%3?2:3,2);}c.globalAlpha=1;}
  const near=(x,camera,m=140)=>x>camera-m&&x<camera+W+m;
  function props(c,s,camera,time){
   if(s.floor>1||!images.street)return;const base=War.CURB,cell=(i,x)=>c.drawImage(images.street,i*100,0,100,120,x-50,base-108,100,120),shade=(x,w)=>shadow(c,x,base+1,w*1.25);
   for(const [i,x]of War.HYDRANTS[s.floor].entries())if(near(x,camera)){const dead=s.broken.has('hydrant-'+s.floor+'-'+i);shade(x,14);cell(dead?1:0,x);}
   for(const [i,x]of War.GAS[s.floor].entries())if(near(x,camera)&&!s.broken.has('gas-'+s.floor+'-'+i)){shade(x,32);cell(2,x);}
   for(const [i,x]of War.CARTS[s.floor].entries())if(near(x,camera)){const dead=s.broken.has('cart-'+s.floor+'-'+i);shade(x,36);cell(dead?4:3,x);}
  }
  // Sombra de contacto: se encoge y se aclara al despegarse del suelo.
  function shadow(c,x,floor,half,high=0){const k=clamp(1-high/220,.2,1);c.save();c.globalAlpha=.5*k;c.fillStyle='#07060d';c.beginPath();c.ellipse(Math.round(x),floor+1,half*k,Math.max(2,half*.13*k),0,0,TAU);c.fill();c.restore();}
  // Los faros barren el asfalto delante del carro que viene; el que se va deja su reflejo rojo.
  function beam(c,car){if(!car.visible||car.w<9||car.damage?.hp===0)return;const k=clamp(car.w/60),rgb=car.outbound?'255,70,50':'255,232,184';c.save();c.translate(car.x,car.y+car.h*(car.outbound?.05:.28));c.scale(1,.26);glow(c,0,0,car.w*(car.outbound?.85:1.5),rgb,(car.outbound?.4:.55)*k);c.restore();if(!car.outbound)for(const d of[-1,1])glow(c,car.x+d*car.w*.33,car.y-car.h*.42,car.w*.3,rgb,.7*k);}
  function water(c,s,time){const base=War.CURB+4;for(const j of s.jets||[]){const k=clamp((War.JET.life-j.age)/.6)*clamp(j.age/.15),tall=190*k;c.save();c.globalCompositeOperation='screen';for(const [w,a]of[[26,.16],[15,.3],[6,.6]]){c.globalAlpha=a*k;c.fillStyle='#9fe0ff';c.fillRect(Math.round(j.x-w/2),Math.round(base-14-tall),w,Math.round(tall));}c.restore();
   for(let i=0;i<46;i++){const u=(time*1.5+i/46)%1,side=(rnd(i)-.5)*2,x=j.x+side*(6+u*52),y=base-14-tall*Math.sin(Math.min(1,u*1.25+.1)*Math.PI*.8)*(.7+rnd(i+9)*.5);c.globalAlpha=k*(1-u*.7);c.fillStyle=i%3?'#bfeaff':'#ffffff';c.fillRect(Math.round(x),Math.round(y),i%4?2:4,i%3?3:5);}c.globalAlpha=.4*k;c.fillStyle='#8fc8e8';c.fillRect(Math.round(j.x-58),base+1,116,3);c.globalAlpha=1;}}
  function drops(c,s,p,time){for(const d of s.drops||[])root.ArcadePickupRenderer?.draw(c,d,time,p);}
  function drone(c,n,time){
   if(n.crashed)return;const m=War.muzzle(n);
   if(n.hp>0&&n.state==='lock'&&n.aim){const k=clamp(n.stateAge/War.FLY.lock),dx=n.aim.x-m.x,dy=n.aim.y-m.y,long=Math.hypot(dx,dy)||1,firm=n.stateAge>War.FLY.lock-War.FLY.hold;c.save();c.translate(m.x,m.y);c.rotate(Math.atan2(dy,dx));c.globalAlpha=(.35+.4*k)*(firm?1:Math.floor(time*16)%2?1:.5);c.fillStyle='#ff4a3c';c.fillRect(0,firm?-1:0,long+40,firm?2:1);c.restore();}
   shadow(c,n.x,FLOOR,26,Math.min(120,FLOOR-n.y));
   // Contraluz: lo despega de fachadas y árboles.
   if(n.hp>0){glow(c,n.x,n.y-10,74,'255,226,190',.42);glow(c,n.x,n.y-10,34,'255,240,220',.3);}
   c.save();c.translate(Math.round(n.x),Math.round(n.y-10));c.rotate(n.tilt);c.scale(n.facing,1);if(n.hit>0)c.filter='brightness(1.6)';c.drawImage(images.drone,Math.floor(time*26+n.seed)%8*92,0,92,56,-46,-32,92,56);c.restore();
   if(n.hp<=0){for(let i=0;i<5;i++){const u=(time*2+i/5)%1;puff(c,n.x-n.facing*u*14,n.y-14-u*40,4+u*10,.6*(1-u),i%2);}glow(c,n.x,n.y-10,34,FIRE,.7);return;}
   glow(c,n.x+n.facing*18,n.y-10,n.state==='lock'?26:14,'255,70,50',n.state==='lock'?.8:.45);if(n.flash>0)glow(c,m.x,m.y,30,'255,220,150',.9);
  }
  // Blindado: casco sobre muelles, ruedas que giran por su cuenta y piezas que se le van cayendo.
  const AXLES=[-80,-28,30,82];
  function truck(c,n,time){
   const dead=n.state==='dead'&&n.stateAge>1.9,base=n.y+10,shake=n.state==='ramWarn'?Math.sin(time*46)*1.6:0,gone=n.loose||new Set(),state=dead?3:n.worn||0;
   shadow(c,n.x,FLOOR+6,132);
   const spin=(((Math.floor(-n.roll/2.1)%12)+12)%12),wheel=(x,y,k,frame)=>{c.save();c.translate(Math.round(x),Math.round(y));if(k<1)c.filter='brightness(.45)';c.drawImage(images.truckWheel,frame*48,0,48,48,-24,-24,48,48);c.restore();};
   const near=i=>!(i===0&&gone.has(6)||i===2&&gone.has(7));
   for(const [i,x]of AXLES.entries())if(near(i))wheel(n.x+x+9,base-22,.4,(spin+i*3)%12);
   c.save();c.translate(Math.round(n.x+shake),Math.round(base+n.sink+(dead?6:0)));c.rotate(n.pitch+(dead?.035:0));
   if(n.hit>0&&!dead)c.filter='brightness(1.3)';c.drawImage(images.truckHull,state*290,0,290,170,-148,-158,290,170);
   if(!dead&&!gone.has(8)){c.save();c.translate(-21,-102);c.rotate(-n.aim-n.pitch);c.drawImage(images.truckGun,-96+(n.flash>0?4:0),-24,130,44);c.restore();}
   c.filter='none';c.restore();
   for(const [i,x]of AXLES.entries())if(near(i)){const bump=dead?0:Math.abs(n.vx||0)>20?Math.round(Math.sin(n.roll*.21+i*2.1)*1.4):0;wheel(n.x+x,base-19+bump+(dead?4:0),1,(spin+i*3)%12);}
   // Polvo que levantan las ruedas al correr y al frenar.
   if(Math.abs(n.vx||0)>60)for(let i=0;i<10;i++){const u=(time*2.6+i/10)%1,back=Math.sign(n.vx);puff(c,n.x+AXLES[i%4]-back*u*46,FLOOR+2-u*20,4+u*13,.5*(1-u),1);}
   if(dead||state>0){const fires=dead?[[-56,-54],[-8,-72],[46,-60],[84,-44]]:state>1?[[-30,-88],[62,-70]]:[[62,-84]];for(const [i,q]of fires.entries()){plume(c,n.x+q[0],base+q[1],time*2.2,i*.3,dead?190:110,.75);if(dead||state>1){Cars.flame(c,n.x+q[0],base+q[1]+10,2,Math.floor(time*9+i*1.7));glow(c,n.x+q[0],base+q[1],64,FIRE,.5+.08*Math.sin(time*11+i));}}}
   if(!dead){for(const d of[0,1])glow(c,n.x-114,base-47+d*4,58,'255,230,176',.42);for(let i=0;i<4;i++){const u=(time*1.8+i/4)%1;puff(c,n.x+102+u*20,base-106-u*36,3+u*9,.4*(1-u)*(n.state==='ramWarn'?1.8:1),0);}}
   if(n.flash>0&&!gone.has(8)){const m=War.gunAt(n);glow(c,m.x,m.y,52,'255,214,140',.9);c.fillStyle='#fff2c0';c.fillRect(Math.round(m.x-7),Math.round(m.y-3),12,6);}
   for(const q of n.parts||[]){shadow(c,q.x,FLOOR+3,q.kind==='wheel'?17:26,FLOOR-q.y);c.save();c.translate(Math.round(q.x),Math.round(q.y));c.rotate(q.a);if(q.kind==='wheel')c.drawImage(images.truckWheel,0,0,48,48,-24,-24,48,48);else if(q.kind==='turret')c.drawImage(images.truckGun,-65,-24,130,44);else c.drawImage(images.truckParts,q.kind*100,0,100,80,-50,-46,100,80);c.restore();if(q.age<1.6)for(let i=0;i<3;i++)puff(c,q.x-q.vx*.02*i,q.y-6-i*5,4+i*3,.45*(1-q.age/1.6),i%2);}
  }
  function mark(c,x,r,time,k){if(k<=0)return;const beat=.5+.5*Math.sin(time*16);c.save();c.fillStyle='#ff5a3a';for(let i=0;i<4;i++){c.globalAlpha=(.13+.07*beat)*k*(1-i/4);c.fillRect(Math.round(x-r),FLOOR-10-i*7,r*2,7);}c.globalAlpha=(.55+.4*beat)*k;c.fillRect(Math.round(x-r),FLOOR-3,r*2,7);c.globalAlpha=k;c.fillStyle='#ffe0a0';for(const d of[-1,1]){c.fillRect(Math.round(x+d*r)-(d>0?12:0),FLOOR+5,12,3);c.fillRect(Math.round(x+d*r)-1,FLOOR-9,3,17);}c.restore();}
  function warnings(c,s,p,time){
   for(const n of s.enemies){if(n.kind!=='armored'||n.hp<=0)continue;const k=clamp(n.stateAge/.3);
    if(n.state==='gunWarn'){const m=War.gunAt(n),beat=.5+.5*Math.sin(time*18);c.save();c.translate(m.x,m.y);c.rotate(Math.PI-n.aim);c.globalAlpha=(.35+.5*beat)*k;c.fillStyle='#ff5a3a';for(let x=(time*220)%18;x<560;x+=18)c.fillRect(Math.round(x),-1,9,2);c.restore();}
    if(n.state==='mortarWarn')for(const x of n.marks)mark(c,x,50,time,k*.8);
    if(n.state==='ramWarn'){const from=n.x-110,to=War.TRUCK.front-134;mark(c,(from+to)/2,(from-to)/2,time,k);}}
   for(const h of s.shells||[]){mark(c,h.to,50,time,1);const u=clamp(h.age/h.life),a=Math.atan2((FLOOR-6-h.y0)-190*Math.PI*Math.cos(u*Math.PI),h.to-h.x0);for(let i=0;i<4;i++)puff(c,h.x-Math.cos(a)*i*9,h.y-Math.sin(a)*i*9,4+i*2,.5*(1-i/4),0);c.save();c.translate(Math.round(h.x),Math.round(h.y));c.rotate(a);c.fillStyle='#17131a';c.fillRect(-9,-4,18,8);c.fillStyle='#8a5a44';c.fillRect(-7,-3,12,5);c.fillStyle='#ffcf7a';c.fillRect(-12,-2,4,4);c.restore();}
  }
  function light(c,s,p,e,powers,cut){
   const Fx=root.ArcadeMissionOneFx;if(!Fx)return;const list=[],time=s.time,cam=s.camera.x,World=root.ArcadeNewYorkWorld,add=(x,y,r,a,rgb,ga)=>{if(x>cam-r&&x<cam+W+r)list.push({x,y,r,a,glow:rgb,ga});};
   if(s.floor<2){
    const map=World.panorama(s.floor),k=map.width/900,ky=map.height/600;
    for(let i=Math.floor((cam-200-map.origin)/map.width);i<=Math.floor((cam+W+200-map.origin)/map.width);i++){const left=map.origin+i*map.width,odd=((i%2)+2)%2;for(const [x,y,r]of LAMPS[s.floor])add(left+x*k,map.top+y*ky,r*k,.7,WARM,.12);const [fx,fy]=FIRES[s.floor][odd];add(left+fx*k,map.top+fy*ky,130,.8,FIRE,.16+.05*Math.sin(time*13+i));add(left+450*k,430,330,.75);}
    for(const x of World.seams(s.floor))add(x,s.geometry.curb-70,120,.7);for(const x of World.CANOPIES[s.floor])add(x,s.geometry.curb-46,118,.75,WARM,.1);
    for(const n of s.enemies)for(const q of n.parts||[])if(q.age<1.2)add(q.x,q.y,60,.7,FIRE,.2);
    for(const car of s.traffic)if(car.visible&&car.w>14&&!(car.damage?.hp===0))add(car.x,car.y-car.h*.35,30+car.w*1.4,.8,car.outbound?'255,80,60':'255,236,190',.24);
    for(const [i,car]of s.parked.entries())if(!(car.stage>1)){const blue=Math.floor(time*4+i)%2===0;add(car.x+(blue?-10:8),car.y-44,96,.75,blue?'90,170,255':'255,80,70',.3);}
    for(const j of s.jets)add(j.x,FLOOR-90,110,.6,'150,216,255',.12);
    add(World.widths[s.floor]-200,FLOOR-80,190,.85,'255,220,140',.08);
   }else{add(480,330,520,.8);add(300,430,260,.7,WARM,.07);add(s.boss.stage===1?s.boss.robotX:s.boss.x,FLOOR-130,230,.8,s.boss.rage?FIRE:null,.12);add(s.boss.x,s.boss.y-40,120,.8);for(const h of s.hazards)add(h.x,h.y??FLOOR-30,110,.8,FIRE,.2);}
   for(const n of s.enemies)if(n.hp>0||n.kind==='armored'){add(n.x,n.y-(n.kind==='drone'?10:26),n.kind==='armored'?230:n.kind==='drone'?84:66,n.kind==='drone'?.95:.66);if(n.kind==='armored'&&n.state==='dead')add(n.x,FLOOR-60,220,.9,FIRE,.24);}
   for(const a of s.allies)if(a.hp>0)add(a.x,a.y-26,60,.55);
   for(const h of s.shells||[])add(h.x,h.y,90,.8,FIRE,.22);
   Fx.lightmap(c,{x:cam,y:s.camera.y},W,H,Fx.collect({player:p,encounter:{...e,enemies:s.enemies},powers,time,arrival:null,departing:cut,lamps:list,checkpoint:null}),AMBIENT[s.floor]);
  }
  return{shadow,beam,puff,glow,backdrop,war,ash,props,water,drops,drone,truck,warnings,light};
 }
 const api={create,LAMPS,FIRES,RUBBLE,CRATERS};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ArcadeNewYorkFx=api;
})(typeof window!=='undefined'?window:globalThis);
