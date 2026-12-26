(function(root){
 'use strict';
 // Luz y piezas vivas de la misión 07: casco abierto a la Tierra, costillas, pasarelas con patas,
 // baterías, celdas, incubadoras y crías. Solo dibuja: nada decide aquí (space-hull.js).
 const W=960,H=540,FLOOR=472,TAU=Math.PI*2,clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
 const rnd=n=>{const s=Math.sin(n*127.1+311.7)*43758.5453;return s-Math.floor(s);};
 function glow(c,x,y,r,rgb,a){if(a<=.006||r<2)return;c.save();c.globalCompositeOperation='screen';const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,'rgba('+rgb+','+Math.min(1,a).toFixed(3)+')');g.addColorStop(.4,'rgba('+rgb+','+Math.min(1,a*.36).toFixed(3)+')');g.addColorStop(1,'rgba('+rgb+',0)');c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);c.restore();}
 // Luces pintadas en nave-alienigena-v1.png: [x, y desde lo alto de su mitad, radio, color].
 const CYAN='96,232,246',VIOLET='214,120,255';
 const PAINTED=[[[313,114,120,CYAN],[128,220,130,CYAN],[561,200,110,CYAN],[850,280,100,CYAN]],[[166,190,170,CYAN],[626,150,120,VIOLET],[626,285,100,VIOLET],[1371,200,170,CYAN],[1120,262,90,CYAN],[27,244,100,CYAN]]];
 const DECK_TOP=379;
 function create(images){
  const Hull=root.ArcadeSpaceHull;let toned=null;
  // La lámina en penumbra: arriba más oscura y la cubierta casi igual, para que destaque quien pelea.
  function backdrop(){
   if(toned)return toned;const img=images.space,half=img.height/2;toned=root.document.createElement('canvas');toned.width=img.width;toned.height=img.height;const g=toned.getContext('2d');g.drawImage(img,0,0);
   g.globalCompositeOperation='source-atop';for(const [top,a]of[[0,[.34,.2,.02]],[half,[.34,.18,.02]]]){const f=g.createLinearGradient(0,top,0,top+half);f.addColorStop(0,'rgba(9,6,26,'+a[0]+')');f.addColorStop(.62,'rgba(9,6,26,'+a[1]+')');f.addColorStop(.76,'rgba(9,6,26,'+a[2]+')');f.addColorStop(1,'rgba(9,6,26,.12)');g.fillStyle=f;g.fillRect(0,top,img.width,half);}
   return toned;
  }
  // Tramo abierto: cielo con la Tierra, antenas a media distancia y dos costillas que tapan las uniones.
  function open(c,camera,time,deck){
   if(!images.orbit)return;
   for(const [i,[from,to]]of Hull.OPEN.entries()){
    const a=from-camera,b=to-camera;if(b<-120||a>W+120)continue;const x0=Math.max(0,Math.round(a)),x1=Math.min(W,Math.round(b));
    if(x1>x0){
     c.save();c.beginPath();c.rect(x0,-60,x1-x0,H+60);c.clip();
     const drift=clamp((camera+W-from)/(to-from+W));c.drawImage(images.orbit,Math.round(-drift*(1240-W)),0);
     // Estrellas fugaces y una patrulla lejana que cruza por delante del planeta.
     for(let k=0;k<3;k++){const t=time*.21+k*.37,u=t%1,seed=Math.floor(t)*7+k;if(u<.12){const v=u/.12,x=rnd(seed)*W+v*180,y=20+rnd(seed+3)*130+v*54;c.globalAlpha=1-v;c.fillStyle='#dff6ff';for(let q=0;q<9;q++)c.fillRect(Math.round(x-q*7),Math.round(y-q*2.1),q?3:4,q<3?2:1);}}c.globalAlpha=1;
     for(let k=0;k<5;k++){const x=((time*16+k*46+i*300)%(W+260))-130,y=150+k%2*13+Math.sin(time+k)*4;c.fillStyle='#1c1936';c.fillRect(Math.round(x),Math.round(y),15,3);c.fillRect(Math.round(x+4),Math.round(y-2),7,2);c.fillStyle=Math.floor(time*3+k)%3?'#5fe0ee':'#ffffff';c.fillRect(Math.round(x+1),Math.round(y+3),2,1);c.fillRect(Math.round(x+12),Math.round(y+3),2,1);}
     // Antenas del propio casco, más lentas que la cubierta.
     for(let k=0;k<7;k++){const x=from+120+k*235-camera-(camera-from)*-.38+(i%2)*60;if(x<-70||x>W+70)continue;const kind=(k*2+i)%3;c.drawImage(images.spires,kind*110,0,110,300,Math.round(x-55),FLOOR-292+kind*6,110,300);glow(c,x+[-14,10,-4][kind],FLOOR-292+kind*6+[26,86,136][kind],16,'255,80,70',.35+.35*Math.sin(time*3+k*2));}
     deck();c.restore();
    }
    for(const [side,x]of[[0,a],[1,b]])if(x>-120&&x<W+120)rib(c,Math.round(x),side,time);
   }
  }
  function rib(c,x,side,time,rgb=CYAN){
   if(!images.rib)return;for(const s of[-1,1]){const g=c.createLinearGradient(x+s*44,0,x+s*120,0);g.addColorStop(0,'rgba(5,4,14,.55)');g.addColorStop(1,'rgba(5,4,14,0)');c.fillStyle=g;c.fillRect(s<0?x-120:x+44,0,76,FLOOR);}
   c.drawImage(images.rib,side*220,0,220,480,x-110,0,220,480);
   for(let i=0;i<7;i+=1){const y=FLOOR-(i*76+16),k=.5+.5*Math.sin(time*2.6-i*.9);glow(c,x+(side?-1:1)*(26*Math.sin((i*76+16)/480*2.4)-8),y,44,rgb,.16+.26*k);}
  }
  function nursery(c,camera,time){for(const [side,x]of[[0,Hull.NURSERY[0]-camera],[1,Hull.NURSERY[1]-camera]])if(x>-130&&x<W+130)rib(c,Math.round(x),side,time,VIOLET);}
  function walkway(c,pl){
   if(!images.walkway)return false;const cell=pl.w<200?2:FLOOR-pl.y>120?1:0;
   c.fillStyle='rgba(5,4,14,.4)';for(const x of[34,pl.w-34])c.fillRect(pl.x+x-24,FLOOR-1,48,5);
   c.drawImage(images.walkway,cell*290,0,290,200,pl.x-30,pl.y-30,290,200);return true;
  }
  const seen=(x,camera,pad=120)=>x>camera-pad&&x<camera+W+pad;
  function gun(c,s,key,x){
   const g=s.guns?.[key],dead=s.broken.has(key),age=g?.age??-1,k=clamp(age/Hull.GUN.charge),after=age-Hull.GUN.charge;
   const cell=dead?9:age<0?Math.floor(s.time*2)%2:after>=0?(after<.12?7:after<.3?8:1):1+Math.min(5,Math.round(k*5));
   c.fillStyle='rgba(5,4,14,.5)';c.fillRect(x-52,FLOOR-2,104,6);c.drawImage(images.battery,cell*170,0,170,150,x-92,FLOOR-142+4,170,150);
   if(dead){for(let i=0;i<7;i++){const u=(s.time*.7+i/7)%1;c.globalAlpha=.4*(1-u);c.fillStyle='#4a4258';const r=4+u*11;c.fillRect(Math.round(x-6+Math.sin(i*3)*12+u*8-r),Math.round(FLOOR-52-u*60-r),r*2,r*2);}c.globalAlpha=1;if(rnd(Math.floor(s.time*8))>.6)glow(c,x-4,FLOOR-52,26,'140,230,255',.7);return;}
   if(age>=0&&after<.3){glow(c,x-34,FLOOR-86,24+64*k,k>.5?'255,130,230':CYAN,.35+.5*k);
    if(after<0)for(let i=0;i<12;i++){const u=(s.time*1.7+i/12)%1,a=i*2.4;c.fillStyle=i%2?'#ffb0f0':'#a8fbff';c.globalAlpha=k*u;c.fillRect(Math.round(x-34+Math.cos(a)*(1-u)*64),Math.round(FLOOR-86+Math.sin(a)*(1-u)*52),3,3);}c.globalAlpha=1;}
   if(g&&s.time-(g.hit??-9)<.12){c.save();c.globalCompositeOperation='screen';c.globalAlpha=.55;c.drawImage(images.battery,cell*170,0,170,150,x-92,FLOOR-138,170,150);c.restore();}
   const left=Hull.wear(s,key,Hull.GUN.hp*s.difficulty)/(Hull.GUN.hp*s.difficulty);if(left<1){c.fillStyle='#0d1220';c.fillRect(x-25,FLOOR-132,50,5);c.fillStyle='#ff9b70';c.fillRect(x-24,FLOOR-131,Math.round(48*left),3);}
  }
  function marks(c,s){
   for(const g of Object.values(s.guns||{}))if(g.age>=0&&g.marks.length)for(const x of g.marks)mark(c,x,Hull.GUN.radius,s.time,clamp((g.age-Hull.GUN.lock)*5));
   for(const o of s.orbs||[]){mark(c,o.to,Hull.GUN.radius,s.time,1);for(let i=6;i>0;i--){const u=clamp(o.age/o.life-i*.03),x=o.x0+(o.to-o.x0)*u,y=o.y0+(FLOOR-6-o.y0)*u-150*Math.sin(u*Math.PI);c.globalAlpha=.5*(1-i/7);c.fillStyle='#ff9bea';c.fillRect(Math.round(x-3),Math.round(y-3),6,6);}c.globalAlpha=1;const r=7+Math.round(Math.sin(s.time*30));c.fillStyle='#ff6fe0';c.fillRect(Math.round(o.x-r),Math.round(o.y-r+2),r*2,r*2-4);c.fillRect(Math.round(o.x-r+2),Math.round(o.y-r),r*2-4,r*2);c.fillStyle='#fff0ff';c.fillRect(Math.round(o.x-3),Math.round(o.y-3),6,6);glow(c,o.x,o.y,38,'255,120,230',.8);}
  }
  function mark(c,x,r,time,k){if(k<=0)return;const beat=.5+.5*Math.sin(time*16);c.save();c.fillStyle='#ff7ae0';for(let i=0;i<4;i++){c.globalAlpha=(.13+.07*beat)*k*(1-i/4);c.fillRect(Math.round(x-r),FLOOR-10-i*7,r*2,7);}c.globalAlpha=(.55+.4*beat)*k;c.fillRect(Math.round(x-r),FLOOR-3,r*2,7);c.globalAlpha=k;c.fillStyle='#ffd0f6';for(const d of[-1,1]){c.fillRect(Math.round(x+d*r)-(d>0?12:0),FLOOR+5,12,3);c.fillRect(Math.round(x+d*r)-1,FLOOR-9,3,17);}c.restore();}
  function props(c,s,camera){
   if(s.floor===1)for(const [i,x]of Hull.EGGS[1].entries()){
    if(!seen(x,camera))continue;const key='egg-1-'+i,broken=s.broken.has(key),age=s.eggs?.[key]??-1,shakes=age>=0&&!broken?Math.round(Math.sin(s.time*52)*2):0;
    c.fillStyle='rgba(5,4,14,.5)';c.fillRect(x-42,FLOOR-2,86,6);c.drawImage(images.incubator,(broken?5:age>=0||Hull.wear(s,key,Hull.EGG.hp)<Hull.EGG.hp?4:Math.floor(s.time*5+i)%4)*110,0,110,150,x-52+shakes,FLOOR-140,110,150);
    if(!broken)glow(c,x,FLOOR-70,70,age>=0?'255,110,230':CYAN,age>=0?.5+.3*Math.sin(s.time*20):.24+.05*Math.sin(s.time*2+i));
    if(age>=0&&!broken){c.save();c.textAlign='center';c.font='bold 17px monospace';c.fillStyle=Math.floor(s.time*10)%2?'#ffef9a':'#ff7ae0';c.fillText('!',x,FLOOR-150);c.restore();}
   }
   for(const [i,x]of (Hull.CELLS[s.floor]||[]).entries())if(seen(x,camera)&&!s.broken.has('cell-'+s.floor+'-'+i)){c.fillStyle='rgba(5,4,14,.5)';c.fillRect(x-17,FLOOR-2,34,5);c.drawImage(images.cell,(Math.floor(s.time*6+i)%4)*44,0,44,60,x-22,FLOOR-53,44,60);glow(c,x,FLOOR-24,40,CYAN,.34+.12*Math.sin(s.time*5+i));}
   for(const [i,x]of (Hull.GUNS[s.floor]||[]).entries())if(seen(x,camera))gun(c,s,'gun-'+s.floor+'-'+i,x);
  }
  function larva(c,n,time){
   if(n.kind!=='larva')return false;if(n.hp<=0&&!(n.death>0))return true;let row=0,col=((Math.floor(n.cycle*12)%12)+12)%12;
   if(n.hp<=0){row=2;col=Math.min(11,Math.floor((1-n.death/.8)*12));}else if(!n.grounded){row=1;col=clamp(Math.floor((n.vy+290)/580*12),0,11);}else if(n.state!=='run'||!n.vx)col=Math.floor(time*3)%2;
   const squat=n.state==='crouch'&&n.hp>0?.78:1;c.save();c.translate(Math.round(n.x),Math.round(n.y));c.scale(n.facing||1,squat);if(n.hp<=0)c.globalAlpha=Math.min(1,n.death*3);if(n.hit>0)c.filter='brightness(1.6)';c.drawImage(images.larva,col*76,row*58,76,58,-38,-53,76,58);c.restore();
   if(n.hp>0){glow(c,n.x-n.facing*20,n.y-40,18,VIOLET,.5);if(n.state==='crouch')glow(c,n.x+n.facing*20,n.y-18,22,'255,120,120',.8);}
   return true;
  }
  // Marcha de avance y tecla de la esclusa: qué hacer sin tener que leer nada.
  function light(c,s,p,e,powers,cut){
   const Fx=root.ArcadeMissionOneFx;if(!Fx)return;const list=[],t=s.time,cam=s.camera.x,img=images.space,scale=FLOOR/(s.floor===0?391:378),tile=Math.round(img.width*scale);
   for(let i=Math.floor((cam-200)/tile);i<=Math.floor((cam+W+200)/tile);i++)for(const [x,y,r,rgb]of PAINTED[s.floor?1:0]){
    const at=i*tile+(i%2?img.width-x:x)*scale;if(s.floor===0&&Hull.OPEN.some(([a,b])=>at>a&&at<b))continue;list.push({x:at,y:y*scale,r:r*scale,a:.66+.05*Math.sin(t*2+x),glow:rgb,ga:.09});}
   if(s.floor===0)for(const [a,b]of Hull.OPEN)for(let x=a+120;x<b;x+=230)if(seen(x,cam,260))list.push({x,y:FLOOR-150,r:230,a:.7});
   for(let x=Math.floor(cam/210)*210;x<cam+W+210;x+=210)list.push({x,y:FLOOR+4,r:120,a:.5,glow:CYAN,ga:.05});
   for(const [i,x]of (Hull.GUNS[s.floor]||[]).entries())if(seen(x,cam)&&!s.broken.has('gun-'+s.floor+'-'+i))list.push({x:x-20,y:FLOOR-70,r:110,a:.75});
   for(const [i,x]of (Hull.EGGS[s.floor]||[]).entries())if(seen(x,cam)&&!s.broken.has('egg-'+s.floor+'-'+i))list.push({x,y:FLOOR-70,r:108,a:.8});
   for(const [i,x]of (Hull.CELLS[s.floor]||[]).entries())if(seen(x,cam)&&!s.broken.has('cell-'+s.floor+'-'+i))list.push({x,y:FLOOR-24,r:62,a:.8});
   const Stage=root.ArcadeSpaceStage;if(s.floor===Stage.TANKS.floor)for(const q of Stage.TANKS.slots)if(seen(q.x,cam))list.push({x:q.x,y:FLOOR-100,r:120,a:.85,glow:CYAN,ga:.1});
   for(const v of Object.values(s.guns||{}))for(const x of v.marks||[])list.push({x,y:FLOOR-12,r:80,a:.85,glow:'255,110,220',ga:.12});
   for(const o of s.orbs||[])list.push({x:o.x,y:o.y,r:90,a:.8,glow:'255,120,230',ga:.2});
   if(s.floor<2){const x=root.ArcadeSpaceWorld.widths[s.floor]-155;if(seen(x,cam))list.push({x,y:FLOOR-60,r:150,a:.95,glow:'120,255,190',ga:.16+.08*Math.sin(t*4)});}else{list.push({x:s.boss.x,y:s.boss.hidden?FLOOR-20:s.boss.y-140,r:s.boss.hidden?150:300,a:.85,glow:s.boss.rage?'255,90,60':CYAN,ga:.1+.05*Math.sin(t*(s.boss.rage?5:2.2))},{x:300,y:260,r:330,a:.7});for(const h of s.hazards||[])list.push({x:h.x??p.x,y:h.y??FLOOR-40,r:110,a:.8,glow:'120,220,255',ga:.18});}
   for(const n of s.enemies||[])if(n.hp>0&&seen(n.x,cam))list.push({x:n.x,y:n.y-28,r:66,a:.62});
   const lights=Fx.collect({player:p,encounter:{...e,enemies:s.enemies},powers,time:t,arrival:null,departing:cut,lamps:list,checkpoint:null});
   // Los disparos de la tripulación son de plasma azul, no de pólvora.
   for(const l of lights)if(l.glow==='255,120,90'&&l.r===26){l.glow=CYAN;l.ga=.3;}
   Fx.lightmap(c,{x:cam,y:s.camera.y},W,H,lights,s.floor===2?.24:.28);
  }
  return{backdrop,open,rib,nursery,walkway,props,marks,larva,light};
 }
 const api={create,PAINTED,DECK_TOP};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ArcadeSpaceFx=api;
})(typeof window!=='undefined'?window:globalThis);
