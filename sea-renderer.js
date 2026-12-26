(function(root){
 'use strict';
 function create(images){const atlas=root.ArcadeAdvancedForms.atlas,divers=atlas(images.divers),naval=atlas(images.naval,4,3,{x:{1:[0,.25,825/1448,1120/1448,1]}}),zombie=atlas(images.zombie,6,6);
  // The exterior ship is wider than one grid cell; its own row uses unequal slots.
  const n=images.naval;naval[8]=[0,Math.round(n.height*2/3),Math.round(n.width*.39),Math.round(n.height/3)];naval[9]=[Math.round(n.width*.4),Math.round(n.height*2/3),Math.round(n.width*.19),Math.round(n.height/3)];naval[10]=[Math.round(n.width*.595),Math.round(n.height*2/3),Math.round(n.width*.205),Math.round(n.height/3)];naval[11]=[Math.round(n.width*.81),Math.round(n.height*2/3),Math.round(n.width*.19),Math.round(n.height/3)];
  function trim(image,frames,indices){const canvas=document.createElement('canvas');canvas.width=image.width;canvas.height=image.height;const g=canvas.getContext('2d');g.drawImage(image,0,0);const data=g.getImageData(0,0,canvas.width,canvas.height).data;for(const i of indices){const f=frames[i],x0=Math.ceil(f[0]),y0=Math.ceil(f[1]),x1=Math.min(image.width,Math.floor(f[0]+f[2])),y1=Math.min(image.height,Math.floor(f[1]+f[3]));let l=x1,r=x0,t=y1,b=y0;for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++)if(data[(y*image.width+x)*4+3]>200){l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y);}if(r>l)frames[i]=[l,t,r-l+1,b-t+1];}}
  trim(images.naval,naval,[8,9,10,11]);
  function sprite(c,img,f,x,y,scale,flip=false,angle=0){c.save();c.translate(Math.round(x),Math.round(y));c.scale(flip?-1:1,1);c.rotate(angle);c.drawImage(img,...f,-Math.round(f[2]*scale/2),-Math.round(f[3]*scale),Math.round(f[2]*scale),Math.round(f[3]*scale));c.restore();}
  const Stage=root.ArcadeSeaStage,K=()=>root.ArcadePixelKit,ease=u=>{u=Math.max(0,Math.min(1,u));return u*u*(3-2*u);};
  const sprites=root.ArcadeSeaSprites.create(images),FLOOR=root.ArcadeSeaWar.FLOOR;
  const fx=root.ArcadeSeaFx?.create(images);
  let scenery;
  function background(c,s){
   if(!s.inside){scenery??=root.ArcadeSeaScenery.create(images,sprites,fx);scenery.water(c,s);return;}
   const img=images.sea,half=Math.floor(img.height/2);
   c.drawImage(img,0,half,img.width,half,0,0,960,540);
   locker(c,s);alarm(c,s);
  }
  // La carga del Capitán: la caja 11, contra el mamparo durante todo el combate.
  function locker(c,s){
   if(!images.lots)return;const x=Stage.LOCKER.x,end=s.ending>=0?Stage.ending(s.ending,exit(s)):null,floor=FLOOR+2;
   c.fillStyle='#05080c70';c.fillRect(x-66,floor-3,134,6);
   c.drawImage(images.lots,(end?.opened?6:5)*278,0,278,199,x-62,floor-89,124,89);
   if(!end){c.fillStyle='rgba(8,16,24,.34)';c.fillRect(x-62,floor-88,124,86);}
   // Gastada la dosis, el soporte queda vacío.
   if(end&&s.ending>=Stage.CUES.changed-.5){c.fillStyle='#0a0f13';c.fillRect(x-20,floor-56,16,14);}
   if(end?.glow>0){c.save();c.globalCompositeOperation='lighter';for(const [r,a] of [[70,.10],[44,.16],[22,.28]]){c.globalAlpha=end.glow*a;c.fillStyle='#ff9a3c';c.beginPath();c.arc(x-11,floor-49,r,0,Math.PI*2);c.fill();}c.restore();}
  }
  // Con el casco cediendo, la luz de emergencia late sobre la cámara.
  function alarm(c,s){
   if(!s.boss.rage&&s.ending<0)return;
   const k=.5+.5*Math.sin(s.time*5.2);c.fillStyle='rgba(150,24,14,'+(.05+.09*k).toFixed(3)+')';c.fillRect(0,0,960,540);
  }
  const exit=s=>({x:s.exit?.x??200,facing:s.exit?.facing||1,form:s.exit?.form||'soldier'});
  // Chorros de los ojos de buey rotos: salen a presión y salpican donde tocan.
  function leaks(c,s,k,surface){
   if(k<=0)return;c.save();
   for(const [i,x] of Stage.LEAKS.entries()){
    const dir=i?-1:1,y=226,reach=70+26*i;
    c.fillStyle='#0a141c';for(const [a,b] of [[-9,-2],[5,3],[-3,7]])c.fillRect(x+a,y+b,7,2);
    for(let j=0;j<46;j++){
     const u=((s.time*1.9+j/46)%1),px=x+dir*reach*u*k,py=y+(Math.min(surface,FLOOR)-y)*u*u;
     if(py>surface)continue;
     c.fillStyle=j%3===0?'#e2fbff':j%3===1?'#8fd6ea':'#4f9fc4';c.globalAlpha=(.55+.4*(1-u))*k;const w=(j%4===0?7:4)+Math.round(u*3);c.fillRect(Math.round(px+Math.sin(j*7+s.time*20)*(2+u*4)),Math.round(py),w,j%3?11:7);
    }
    for(let j=0;j<9;j++){const u=(s.time*2.3+j/9)%1,a=(j/8-.5)*2.6;c.globalAlpha=(1-u)*.8*k;c.fillStyle='#c9f1fb';c.fillRect(Math.round(x+dir*reach*k+a*22*u),Math.round(Math.min(surface,FLOOR)-Math.sin(u*Math.PI)*15),2,2);}
   }
   c.restore();
  }
  // Agua dentro de la cámara: cubre personajes y piso con la misma transparencia.
  function flood(c,s,height){
   if(height<=.5)return FLOOR+4;
   const top=Math.round(FLOOR+4-height),t=s.time;c.save();
   if(top>-20){
    c.fillStyle='rgba(16,84,122,.46)';c.beginPath();c.moveTo(0,560);
    for(let x=0;x<=960;x+=8)c.lineTo(x,top+Math.round(Math.sin(x*.021+t*2.3)*2+Math.sin(x*.057-t*3.1)*1.4));
    c.lineTo(960,560);c.fill();
    for(let x=0;x<960;x+=8){const y=top+Math.round(Math.sin(x*.021+t*2.3)*2+Math.sin(x*.057-t*3.1)*1.4);c.fillStyle='#bdeef6';c.fillRect(x,y,8,2);if((x/8+Math.floor(t*6))%7===0){c.fillStyle='#f4ffff';c.fillRect(x,y-1,6,1);}}
   }else{c.fillStyle='rgba(16,84,122,.46)';c.fillRect(0,0,960,540);}
   const depth=540-Math.max(0,top);
   c.fillStyle='#c6f0f7';for(let i=0;i<34;i++){const x=(i*137+Math.sin(t*1.4+i)*9)%960,y=540-((t*(26+i%7*8)+i*61)%Math.max(8,depth));c.globalAlpha=.25+.35*((i*5)%3)/2;c.fillRect(Math.round(x),Math.round(y),i%4?2:3,i%4?2:3);}
   c.restore();return top;
  }
  function bubbles(c,x,y,t,k,count=16,spread=26){
   if(k<=0)return;c.save();
   for(let i=0;i<count;i++){const u=(t*(.7+(i%5)*.13)+i*.37)%1;c.globalAlpha=(1-u)*k*.85;c.fillStyle=i%3?'#a9e4f0':'#eafcff';const r=i%5===0?4:i%2?3:2;c.fillRect(Math.round(x+Math.sin(i*2.4+u*5)*spread*(.4+u)),Math.round(y+Math.cos(i*3.7)*spread*.5-u*62),r,r);}
   c.restore();
  }
  function hatch(c,door){
   const {x,y}=Stage.HATCH,k=85/264,frame=door<.34?Math.min(3,Math.floor(door/.34*4)):4+Math.min(3,Math.floor((door-.34)/.66*4));
   c.drawImage(images.hatch,frame*384,0,384,288,Math.round(x-144*k),Math.round(y-144*k),384*k,288*k);
  }
  function player(c,s,p,e){
   if(p.cloak>0&&Math.floor(p.cloak*9)%4!==0)return;
   // A bordo se dibuja igual que en las misiones a pie (mission-kit.js).
   if(s.inside&&!p.swimming){root.ArcadeMissionKit.drawShooter(c,p,{crouching:!!p.crouching},{inventory:s.inventory,weaponAction:e?.weaponAction||null,flash:s.flash},images,{},[]);return;}
   if(root.ArcadeFormTransition?.compose(c,{...p,swimming:true,onMotorcycle:false},q=>player(c,s,q,e),'swim'))return;
   c.save();if(p.hurt>0&&Math.floor(s.time*18)%2)c.globalAlpha*=.45;sprites.player(c,p,s);c.restore();
  }
  // El cazador sin restos del combate: lo que necesitan las tres escenas.
  const calm=(p,more)=>({...p,cloak:0,hurt:0,transform:0,respawnProtection:0,fighterPose:0,fighterImpact:null,cannonPose:0,zombiePose:0,wolfAttack:null,claw:0,kick:0,landing:0,jumpTurn:null,vx:0,vy:0,...more});
  function diving(c,s,p,e){
   const cut=Stage.intro(s.intro,p,s.camera.y-90);if(!cut.visible)return;
   for(let i=9;i>0;i--){const at=Stage.intro(Math.max(.36,s.intro-i*.09),p,s.camera.y-90);bubbles(c,at.x-12,at.y-18-i*5,s.time+i*.21,cut.wake*(1-i/11),5,13+i*2);}
   const launching=p.tankUnlocked&&p.form==='tank';
   if(launching&&cut.morph<1){c.save();c.translate(cut.x,cut.y-30);c.rotate(cut.pitch*.55);root.ArcadeAdvancedForms.morph(c,0,0,cut.morph,112);c.restore();return;}
   player(c,s,calm(p,{x:cut.x,y:cut.y,swimPitch:cut.pitch,swimming:true,facing:1,aim:null,anim:s.time,swimCycle:(s.intro*1.5)%1}),e);
  }
  function boarding(c,s,p,e){
   const cut=Stage.airlock(s.airlock,s.entry||p,p.form==='tank'?30:21);if(cut.inside)return cut;
   hatch(c,cut.door);if(!cut.visible)return cut;
   const mid=cut.y-(p.form==='tank'?30:21);
   c.save();c.globalAlpha*=Math.min(1,(cut.scale-.5)*6);c.translate(cut.x,mid);c.scale(cut.scale,cut.scale);c.translate(-cut.x,-mid);
   player(c,s,calm(p,{x:cut.x,y:cut.y,swimPitch:p.swimPitch,swimming:true,aim:null,facing:(s.entry?.x??0)>Stage.HATCH.x+20&&s.airlock<1.2?-1:1,anim:s.time,swimCycle:(s.airlock*1.7)%1}),e);
   c.restore();bubbles(c,cut.x-20,mid-8,s.time,.7,10,18);return cut;
  }
  function leaving(c,s,p,e,end){
   const h=end.hero;if(!h.visible)return;
   const a=calm(p,{form:h.form,x:h.x,y:FLOOR+h.y,vx:h.vx,facing:h.facing,crouching:h.crouching,grounded:!h.swimming,swimming:h.swimming,submersible:false,swimPitch:h.pitch,swimCycle:(s.ending*1.35)%1,anim:s.time,aim:{x:h.facing,y:0},walkCycle:s.exit?.walkCycle||0,
    sprinting:h.form==='wolf'&&Math.abs(h.vx)>170,sprintCycle:h.travel/120,transform:h.transform||0,transformFrom:h.transformFrom,idleTime:0,heroPose:null});
   if(h.pose)a.victoryAge=s.ending-Stage.CUES.changed;else delete a.victoryAge;
   if(h.swimming)bubbles(c,h.x+30,a.y-26,s.time,.9,12,18);
   player(c,s,a,{weaponAction:null});
  }
  function landingMark(c,x,r,pulse){
   c.save();c.translate(Math.round(x),root.ArcadeSeaWar.FLOOR);
   c.fillStyle='#e3343430';c.strokeStyle='#ff6256';c.globalAlpha=.65+pulse*.35;c.setLineDash([5,4]);c.lineWidth=2;
   c.beginPath();c.ellipse(0,-2,r,8,0,0,Math.PI*2);c.fill();c.stroke();c.restore();
  }
  function grenade(c,h){
   const fx=root.ArcadeBossAttackSprites,deck=root.ArcadeSeaWar.FLOOR;
   if(h.stage==='electric'){
    fx.draw(c,'electric',h.age,h.x,deck+2,h.radius*2,48,{ground:true});return;
   }
   const pulse=.5+.5*Math.cos(h.age*(h.stage==='fuse'?28:9));
   landingMark(c,h.targetX,h.radius,pulse);
   c.save();c.translate(Math.round(h.x),Math.round(h.y));c.rotate(h.stage==='flight'?Math.sign(h.targetX-h.fromX)*h.age*8:0);
   if(h.stage==='fuse')c.filter='brightness('+(1+pulse*.7)+')';
   c.drawImage(images.captainMotion,0,864,24,24,-11,-11,22,22);c.restore();
  }
  function boss(c,s){
   const b=s.boss,phase=b.phase,war=root.ArcadeSeaWar;
   const pose=war.captainPose(b,s.ending);
   const step=fx?.gait(b,s,s.ending>=0)||{x:0,y:0,sx:1,sy:1,turn:0};
   const paint=(ox,oy)=>{c.save();c.translate(Math.round(b.x+ox+step.x*b.facing),Math.round(b.y+oy+step.y));c.rotate(step.turn*b.facing);c.scale((b.facing>0?-1:1)*step.sx,step.sy);
    root.ArcadeImpact.hitSprite(c,b.hit,images.captainMotion,pose.frame*200,pose.row*144,200,144,-100,-139,200,144);c.restore();};
   if(fx){fx.deck(c,s);fx.captain(c,s,paint);}else paint(0,0);
   if(s.ending>=0||phase==='dying')return;
   if(phase==='gun'&&b.shot>.16||phase==='sweep'&&b.shot>.03){
    const muzzle=war.captainSocket(b,'muzzle');
    root.ArcadeBossAttackSprites.draw(c,'blast',.24-b.shot,muzzle.x+b.facing*12,muzzle.y,40,24);
   }
   if(phase==='dash'&&b.age<.30)root.ArcadeBossAttackSprites.draw(c,'shock',b.age,b.x-b.facing*34,b.y,49,14,{ground:true});
   if(phase==='grenadeWarn')landingMark(c,b.targetX,76,.5+.5*Math.sin(b.age*10));
   if(phase==='missileWarn'||phase==='missile')for(const x of b.targets){c.fillStyle='#ff63574d';c.fillRect(x-30,80,60,war.FLOOR-80);c.strokeStyle='#ff9686';c.strokeRect(x-29,war.FLOOR-27,58,26);c.font='bold 12px monospace';c.textAlign='center';c.fillStyle='#ffe0b5';c.fillText('↓',x,war.FLOOR-40);}
   // Aviso corto sobre la gorra; el texto de qué hacer va en la línea de contexto.
   if(/Warn$/.test(phase)&&Math.floor(b.age*8)%2===0)K()?.draw(c,'alert',b.x,b.y-138,{scale:2});
  }
  function effects(c,s,p){for(const f of s.effects){const age=f.max-f.life,sprites=root.ArcadeBossAttackSprites;if(fx?.effect(c,s,f))continue;if(f.color==='ray'){if(f.swimFacing&&(p.form!=='zombie'||p.facing!==f.swimFacing))continue;
    const follows=f.swimFacing||f.turning&&p.form==='zombie';
    const palm=f.swimFacing?root.ArcadeSeaSprites.muzzle(p):follows?root.ArcadeSeaWar.weaponOrigin(s,p):f;
    const dx=follows&&!f.fixedTarget?palm.x-f.x:0,dy=follows&&!f.fixedTarget?palm.y-f.y:0;
    sprites?.beam(c,'lightning',s.time,palm.x,palm.y,f.tx+dx,f.ty+dy,20);continue;}sprites?.draw(c,f.color==='plasma'?'plasma':f.color==='dust'?'shock':f.color==='claw'?'slash':'blast',age,f.x,f.y,Math.max(20,f.size*2),Math.max(20,f.size*1.5),{loop:false,duration:f.max,alpha:Math.min(1,f.life*5)});}}
  function draw(c,s,p,e,powers,profile){s.inventory=e.inventory;c.save();c.imageSmoothingEnabled=false;
   background(c,s);c.save();c.translate(-Math.round(s.camera.x),-Math.round(s.camera.y));const visible=(x,y,margin=160)=>x>s.camera.x-margin&&x<s.camera.x+960+margin&&y>s.camera.y-margin&&y<s.camera.y+540+margin;
   if(!s.inside){
    scenery.terrain(c,s);
    // Full hull is visible before the entry trigger: the boss is inside this ship.
    if(visible(Stage.HATCH.x-80,3060,700)){sprite(c,images.naval,naval[8],Stage.HATCH.x-100,3080,900/naval[8][2]);if(s.airlock<0)hatch(c,0);c.fillStyle='#b8eeeb';c.textAlign='center';c.font='bold 14px monospace';c.fillText('ESCLUSA ↓',Stage.HATCH.x,2802);}
    fx?.vents(c,s);
    for(let i=0;i<root.ArcadeSeaWar.INSIDE;i++){const cp=root.ArcadeSeaWar.stations[i];if(visible(cp.x,cp.y)){sprite(c,images.naval,naval[11],cp.x,cp.y,60/naval[11][3]);c.fillStyle=i<=s.checkpoint?'#a3f2ba':'#d5eaf0';c.textAlign='center';c.font='10px monospace';c.fillText(i<=s.checkpoint?'CHECK POINT ✓':'CHECK POINT',cp.x,cp.y-66);}}
    for(const item of s.pickups)if(!s.taken.has(item.id)&&visible(item.x,item.y))root.ArcadePickupRenderer.draw(c,{...item,amount:3,y:item.y+Math.sin(s.time*3)*4},s.time,p);
    for(const m of s.mines)if(m.active&&visible(m.x,m.y)){sprite(c,images.naval,naval[6],m.x,m.y+25+Math.sin(s.time*2+m.x)*3+(m.fuse>=0?Math.sin(m.fuse*70)*2:0),(m.fuse>=0?54:48)/naval[6][2]);
     // La cadena la sujeta al fondo, y el corazón parpadea cuando se arma.
     c.fillStyle='#22323c';for(let k=0;k<9;k++)c.fillRect(Math.round(m.x-1+Math.sin(k*.7+s.time+m.x)*1.5),Math.round(m.y+28+k*8),k%2?2:3,6);if(m.fuse>=0&&Math.sin(m.fuse*46)>0){c.fillStyle='#fff0c8';c.fillRect(Math.round(m.x-3),Math.round(m.y-3),6,6);c.strokeStyle='rgba(255,90,70,.55)';c.lineWidth=2;c.beginPath();c.arc(m.x,m.y,30+(.6-m.fuse)*60,0,Math.PI*2);c.stroke();}}
    for(const n of s.enemies)if(visible(n.x,n.y)&&n.deadAge<1.1){c.save();if(n.hit>0)c.filter='brightness(1.7)';if(n.hp<=0){c.globalAlpha=Math.max(0,1-n.deadAge/1.1);const k=n.deadAge/1.1;c.translate(n.x,n.y-n.h/2+k*k*46);c.rotate((n.facing||1)*k*(n.type==='sub'?.5:1.25));c.translate(-n.x,-(n.y-n.h/2));}if(n.type==='shark'||n.type==='squid')sprites.predator(c,n);else sprites.enemy(c,n);c.restore();}
   }else boss(c,s);
   for(const pool of s.pools){c.globalAlpha=Math.min(.7,pool.life);c.fillStyle='#67dd8b';for(let i=0;i<10;i++)c.fillRect(pool.x-50+i*10,pool.y-6+Math.sin(i+s.time*4)*2,12,6);c.globalAlpha=1;}
   for(const g of s.grenades||[])if(visible(g.tx,g.ty,700)){
    const reef=root.ArcadeSeaWar.reef,left=reef.floorBelow(g.tx-3,g.ty-12),right=reef.floorBelow(g.tx+3,g.ty-12);
    const slope=s.inside||Math.abs(right-left)>9?0:(right-left)/6;
    root.ArcadeGrenades.draw(c,g,0,true,slope);
   }
   for(const h of s.hazards)grenade(c,h);
   const end=s.ending>=0?Stage.ending(s.ending,exit(s)):null,cut=s.airlock>=0?boarding(c,s,p,e):null;
   if(s.intro<Stage.INTRO&&!s.inside)diving(c,s,p,e);
   else if(end)leaving(c,s,p,e,end);
   else if(!cut||cut.inside){c.save();if(p.respawnProtection>0&&!s.inside)c.globalAlpha*=root.ArcadeProgression.respawnAlpha(p);player(c,s,cut?calm(p,{facing:1,grounded:true,swimming:false,aim:{x:1,y:0},anim:s.time}):p,e);c.restore();}
   if(!s.inside){fx?.ink(c,s);fx?.lamps(c,s);fx?.current(c,s,p);}
   for(const b of s.bullets){if(fx?.shot(c,s,b)||root.ArcadeBossAttackSprites?.projectile(c,b,s.time)||root.ArcadeArsenalPrize?.projectile(c,b))continue;c.save();c.translate(Math.round(b.x),Math.round(b.y));c.rotate(Math.atan2(b.vy,b.vx));c.fillStyle=b.plasma?'#8bf396':b.enemy?'#ff705d':'#c4fcff';c.fillRect(-8,-2,b.slot===6||b.type==='missile'||b.type==='torpedo'?22:11,b.superCannon?7:4);c.fillStyle='#fff5d0';c.fillRect(5,-1,4,2);if(!s.inside){c.strokeStyle='#a4f4ff66';for(let j=1;j<5&&10+j*9<=(b.waterDistance??Infinity);j++)c.strokeRect(-10-j*9,-2+j%2,3,3);}c.restore();}
   if(p.fighterImpact&&s.ending<0)root.ArcadeAdvancedForms.drawFighterImpact(c,p);
   effects(c,s,p);if(powers&&s.ending<0&&s.intro>=5&&s.airlock<0){
    const underwaterShield=s.inside?null:sprites.shield;
    root.ArcadePowers.draw(c,powers,p,e,{top:s.camera.y,bottom:s.camera.y+540,drawShield:underwaterShield});
   }
   if(s.inside){const water=end?end.water:cut?cut.water*440:0,leak=end?end.leak:s.boss.rage?.55:0;leaks(c,s,leak,FLOOR+4-water);flood(c,s,water);}
   c.restore();
   // Luz: rayos de sol y faro primero, después la oscuridad con todo lo que alumbra.
   if(fx){fx.beams(c,s,p);fx.light(c,s,p);}
   c.restore();
  }
  // Lo que va por encima del encuadre cercano: franjas de cine, iris de la esclusa y destellos.
  function overlay(c,s,p){
   const intro=s.intro<Stage.INTRO&&!s.inside?Stage.intro(s.intro,p):null,lock=s.airlock>=0?Stage.airlock(s.airlock,s.entry||p):null,end=s.ending>=0?Stage.ending(s.ending,exit(s)):null,cut=intro||lock||end;
   if(!cut)return;c.save();
   if(end){if(end.flash>0){c.globalAlpha=end.flash*.55;c.fillStyle='#ffd9a0';c.fillRect(0,0,960,540);c.globalAlpha=1;}if(end.dark>0){c.globalAlpha=end.dark;c.fillStyle='#04101c';c.fillRect(0,0,960,540);c.globalAlpha=1;}}
   if(lock&&lock.iris<1){
    const x=lock.inside?p.x:Stage.HATCH.x-s.camera.x,y=lock.inside?FLOOR-40:Stage.HATCH.y-s.camera.y,r=Math.round(lock.iris*lock.iris*1000/4)*4;
    c.fillStyle='#04080e';c.beginPath();c.rect(0,0,960,540);if(r>2)c.arc(x,y,r,0,Math.PI*2,true);c.fill();
    if(r>2&&r<900){c.strokeStyle='#5d7180';c.lineWidth=6;c.beginPath();c.arc(x,y,r+3,0,Math.PI*2);c.stroke();c.strokeStyle='#10202c';c.lineWidth=2;c.beginPath();c.arc(x,y,r+7,0,Math.PI*2);c.stroke();}
   }
   const k=cut.bars,top=Math.round(46*k),bottom=Math.round(62*k);c.fillStyle='#05080d';c.fillRect(0,0,960,top);c.fillRect(0,540-bottom,960,bottom);
   if(cut.hint&&k>.9){c.fillStyle='#9fb4c4';c.font='10px monospace';c.textAlign='center';c.fillText('Espacio · Saltar la escena',480,540-Math.round(bottom/2)+3);}
   c.restore();
  }
  // La primera vez que se pinta una hoja grande cuesta un tirón: se hace durante la carga.
  function warm(c,p,s,e,forms){
   s.inventory=e.inventory;c.save();c.globalAlpha=.004;
   for(const img of Object.values(images))if(img?.width)c.drawImage(img,0,0,img.width,img.height,0,0,96,96);
   const deck={...s,inside:true,ending:-1,airlock:-1};
   for(const form of new Set([...forms,'fighter'])){
    const a=calm(p,{form,x:300,y:300,facing:1,aim:{x:1,y:0},swimPitch:0,swimCycle:0,grounded:true});
    player(c,{...s,inside:false},{...a,swimming:true},e);for(const vx of [0,120,240])player(c,deck,{...a,swimming:false,vx,walkCycle:.2},e);
   }
   flood(c,deck,120);leaks(c,deck,1,FLOOR);background(c,{...s,inside:false});c.restore();
  }
  return{draw,overlay,warm,player,divers,naval};
 }
 root.ArcadeSeaRenderer={create};
})(window);


