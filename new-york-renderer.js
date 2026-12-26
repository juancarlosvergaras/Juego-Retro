(function(root){'use strict';const paths={"scaffold":"assets/worlds/mission-08/andamio.webp","street":"assets/sprites/calle-objetos.webp","drone":"assets/sprites/dron-asalto.webp","truck":"assets/sprites/blindado.webp","truckGun":"assets/sprites/blindado-torre.webp","rubble":"assets/sprites/escombros-calle.webp","expansion": "assets/sprites/enemigos-expansion-v1.png", "zombieCast": "assets/sprites/zombi-disparo-direcciones-v1.png", "jetMk2": "assets/sprites/jetpack-mk2-v1.png", "zombieRun": "assets/sprites/zombi-carrera-v2.png", "shock": "assets/sprites/electrocucion-v1.png", "checkpointPc": "assets/sprites/checkpoint-pc-v1.png", "wolfJump": "assets/sprites/lobo-salto-carrera-v1.png", "formTransition": "assets/sprites/transformaciones-jugador-v4.png", "zombieIdle": "assets/sprites/zombi-soldado-reposo-v1.png", "zombieSoldier": "assets/sprites/zombi-soldado-v1.png", "zombieSoldierExtra": "assets/sprites/zombi-soldado-extra-v1.png", "zombiePlayer": "assets/sprites/zombi-electrico-v1.png", "zombieExtra": "assets/sprites/zombi-electrico-extra-v1.png", "wolfActions": "assets/sprites/lobo-reposo-patadas-v2.png", "wolfCombos": "assets/sprites/lobo-combos-v1.png", "wolfRam": "assets/sprites/lobo-cabezazo-v1.png", "ramHit": "assets/sprites/enemigos-embestida-v1.png", "wolfWalk": "assets/sprites/lobo-caminata-v2.png", "crouch": "assets/sprites/soldado-agachado-pasos-v1.png", "turret": "assets/sprites/enemigo-torreta-v1.png", "knife": "assets/sprites/enemigo-cuchillo-v1.png", "impact": "assets/sprites/explosion-impacto-v1.png", "wolfSprint": "assets/sprites/lobo-carrera-cuatro-patas-v1.png", "enemy": "assets/sprites/soldado-enemigo-v1.png", "melee": "assets/sprites/soldado-cuchillo-hacha-v1.png", "kicks": "assets/sprites/lobo-patadas-v1.png", "powerSheet": "assets/sprites/poderes-v1.png", "orbitalSheet": "assets/sprites/orbital-superrayo-v1.png", "soldier": "assets/sprites/soldado-v2.png", "climb": "assets/sprites/soldado-escalada-v2.png", "walk": "assets/sprites/soldado-pasos-v3.png", "slide": "assets/sprites/soldado-deslizamiento-v1.png", "wolf": "assets/sprites/soldado-lobo-v1.png", "wolfClimb": "assets/sprites/lobo-escalada-v1.png", "transformation": "assets/sprites/soldado-transformacion-v2.png", "city": "assets/worlds/mission-08/manhattan-v1.png", "midtown": "assets/worlds/mission-08/midtown-v1.png", "plaza": "assets/worlds/mission-08/plaza-final-v1.png", "nyProps": "assets/sprites/nueva-york-trafico-v1.png", "carDamage": "assets/sprites/ny-cruce-impactos.webp", "patrolDamage": "assets/sprites/ny-patrulla-impactos.webp", "streetCars": "assets/sprites/nueva-york-cruce-v2.webp", "nyTroops": "assets/sprites/nueva-york-policias-soldados-v1.png", "commander": "assets/sprites/comandante-nueva-york-v1.png", "robotBoss": "assets/sprites/titan-nueva-york-v1.png", "troopWalk": "assets/sprites/tropa-marcha-nueva-york.webp", "surrender": "assets/sprites/comandante-rendido-2.webp", "patrolRun": "assets/sprites/patrulla-marcha-4.webp", "viaduct": "assets/sprites/viaducto-metro-4.webp", "pylon": "assets/sprites/pilono-plaza.webp", "streetSigns": "assets/sprites/letreros-calle-2.webp", "heli": "assets/sprites/helicoptero-piezas-v1.webp"};function create(images){let ctx,player,stats,mode,state;
  const World=root.ArcadeNewYorkWorld,Stage=root.ArcadeNewYorkStage,Cars=root.ArcadeWreckedCars,Kit=root.ArcadeMissionKit,{INTRO,FLOOR}=Stage;
  const props={3:[1089,140,341,154],5:[395,536,330,119]},troops=ArcadeAdvancedForms.atlas(images.nyTroops,4,4),commander=ArcadeAdvancedForms.atlas(images.commander,4,4),robot=ArcadeAdvancedForms.atlas(images.robotBoss,4,4,{y:[0,.25,.5,756/1024,1],x:{1:[0,.25,.48,.75,1]}});
  const fx=root.ArcadeNewYorkFx.create(images);
  const hunter=(c,powers)=>Kit.drawShooter(c,player,mode,stats,images,powers||{},state.geometry.platforms);
  function art(c,img,frames,index,x,y,k,flip=false,anchor=false,hit=0){const f=frames[index];c.save();c.translate(Math.round(x),Math.round(y));c.scale(flip?-1:1,1);root.ArcadeImpact.hitSprite(c,hit,img,...f,Math.round(anchor?(f[0]-(index%4+.5)*img.width/4)*k:-f[2]*k/2),-Math.round(f[3]*k),Math.round(f[2]*k),Math.round(f[3]*k));c.restore();}
  const trafficFrames=[[209,125,416,397],[813,125,422,397],[199,635,434,361],[807,635,436,361]];
  // ── Vehículos: la chapa baja con cada impacto y las marcas, el humo y el fuego se suman ──
  // `natural` es lo que mide cada lámina; `shell`, la altura a la que la deja el daño.
  function shell(c,car,natural,limits,k,paint){
   const d=car.damage,x=car.x-car.w/2;if(!d){paint(0,0);return;}
   const at=Cars.stage(d),falling=at===3&&(d.fall??Cars.FALL)<Cars.FALL*.55,s=falling?2:at,now=Cars.height(d,limits)*car.h,sway=Cars.shudder(d);
   Cars.crush(c,x,car.y,car.w,natural[s]*car.h,now,()=>paint(s,sway));
   Cars.holes(c,d,x+sway,car.y,car.w,now,k);Cars.burn(c,d,x,car.y,car.w,state.time,k);
  }
  function vehicle(c,car,camera){
   if(!car.visible||car.x+car.w/2<camera||car.x-car.w/2>camera+960)return;
   const width=Math.max(1,Math.round(car.w)),height=Math.max(1,Math.round(car.h)),x=Math.round(car.x),y=Math.round(car.y),row=(car.sedan?2:0)+(car.outbound?1:0);
   c.fillStyle='rgba(24,21,24,.48)';c.beginPath();c.ellipse(x,y-1,width*.47,Math.max(1,width*.075),0,0,Math.PI*2);c.fill();
   shell(c,car,car.sedan?[1,.91,.9,.55]:[1,1,1,.56],World.LANE_SHELL,Math.min(1,car.w/70),(s,sway)=>{
    if(!s){c.drawImage(images.streetCars,...trafficFrames[row],x-Math.round(width/2)+sway,y-height,width,height);return;}
    const img=images.carDamage,sw=img.width/3,sh=img.height/4;c.drawImage(img,(s-1)*sw,row*sh,sw,sh,x-Math.round(width/2)+sway,y-height,width,height);
   });
  }
  function patrolBody(c,img,frame,car){
   const [sx,sy,sw,sh]=frame,{x,y,w,h}=car;
   // Lengthen the cabin between the axles. The wheels and bumpers retain the atlas scale.
   const src=[0,Math.round(sw*.32),Math.round(sw*.67),sw];
   const dst=[0,Math.round(src[1]*h/sh),w-Math.round((sw-src[2])*h/sh),w];
   for(let i=0;i<3;i++)c.drawImage(img,sx+src[i],sy,src[i+1]-src[i],sh,x-w/2+dst[i],y-h,dst[i+1]-dst[i],h);
  }
  function parkedPatrol(c,car,time){
   const {x,y,w,h}=car;c.fillStyle='#17182070';c.beginPath();c.ellipse(x,y,w*.45,3,0,0,Math.PI*2);c.fill();
   shell(c,car,[1,1,.96,.53],World.PATROL_SHELL,.9,(s,sway)=>{
    if(!s){patrolBody(c,images.nyProps,props[3],{x:x+sway,y,w,h});return;}
    const img=images.patrolDamage,sw=img.width/3;patrolBody(c,img,[(s-1)*sw,0,sw,img.height],{x:x+sway,y,w,h});
   });
   if(car.stage>1)return;
   const blue=Math.floor(time*4)%2===0;c.fillStyle=blue?'#96dfff':'#ffa7a3';
   c.fillRect(Math.round(x)+(blue?-11:3),Math.round(y-h*.94),5,2);
  }
  function crossing(c,car,floor){
   const map=ArcadeNewYorkWorld.panorama(floor),district=ArcadeNewYorkWorld.districts[floor];
   const [sx,sy]=district.signal;
   const x=Math.round(car.center-Math.round(map.width*district.vanishing)+sx*map.width/900);
   const y=Math.round(map.top+sy*map.height/600),stop=car.warn||car.active;
   // Re-light the glass inside the pedestrian head painted on this corner.
   c.fillStyle='#241e19';c.fillRect(x-4,y-6,8,12);
   c.fillStyle=stop?'#ff682f':'#83ec98';
   const glyph=stop?['01110','11111','11111','01110','00100']:['00100','00110','01100','00110','01001'];
   for(let row=0;row<glyph.length;row++)for(let col=0;col<5;col++)if(glyph[row][col]==='1')c.fillRect(x+col-2,y+row*2-5,1,2);
  }
  function barricade(c,b){
   const floor=b.y+b.thickness,split=b.w*.51,drop=b.hp?(5-b.hp)*.014:Math.min(1,b.fall/.48);
   const lean=b.hp?drop:.56*(drop*drop),settle=b.hp?1:1-.72*drop;
   c.save();c.translate(Math.round(b.x),floor);
   c.fillStyle='#25222c55';c.beginPath();c.ellipse(b.w/2,0,b.w*.52,2.5,0,0,Math.PI*2);c.fill();
   for(const side of [-1,1]){
    const foot=side===-1?6:b.w-6;
    c.save();c.translate(foot,0);c.scale(1,settle);c.rotate(-side*lean);c.translate(-foot,0);
    c.beginPath();c.moveTo(side<0?-2:b.w+2,-b.thickness);c.lineTo(split,-b.thickness);
    c.lineTo(split-3,-b.thickness*.8);c.lineTo(split+1,-b.thickness*.7);c.lineTo(split-2,-b.thickness*.5);
    c.lineTo(split,2);c.lineTo(side<0?-2:b.w+2,2);c.closePath();c.clip();
    c.drawImage(images.nyProps,...props[5],0,-b.thickness,b.w,b.thickness);c.restore();
   }
   c.restore();
  }
  function background(c,floor,camera){
   const img=fx.backdrop(floor);
   if(floor===2){const height=Math.round(img.height*960/img.width);c.drawImage(img,-Math.round(camera),FLOOR-Math.round(893*height/1024),960,height);return;}
   const {width,height,top,origin}=World.panorama(floor),left=Math.round(camera),first=Math.floor((left-origin)/width),last=Math.floor((left+960-origin)/width);
   for(let i=first;i<=last;i++)c.drawImage(img,origin+i*width-left,top,width,height);
  }
  // Lo que separa dos barrios: el metro elevado y el pilono de la plaza tapan la junta.
  function seams(c,floor,camera,time){
   const put=(kind,x)=>{
    if(kind){if(x+210>camera&&x-210<camera+960)c.drawImage(images.viaduct,420*(Math.floor(time*8)%4),0,420,644,x-210,-104,420,644);return;}
    if(x+75<camera||x-75>camera+960)return;
    c.drawImage(images.pylon,x-75,-104,150,644);
   };
   if(floor===0)put(true,World.widths[0]);if(floor===1){put(true,0);put(false,World.widths[1]);}if(floor===2)put(false,0);
  }
  // ── Tropa: marcha de ocho pasos para quien camina y su pose de siempre para lo demás ──
  const RANK={cityAssault:[2,8,48],cityGrenadier:[3,12,48]};
  function figure(c,n,row,base,index,tall,walking){
   const k=tall/troops[base][3];
   if(!walking){art(c,images.nyTroops,troops,index,n.x,n.y,k,n.facing<0,true);return;}
   c.save();c.translate(Math.round(n.x),Math.round(n.y));c.scale(n.facing<0?-1:1,1);
   c.drawImage(images.troopWalk,Math.floor(n.march||0)%8*192,row*128,192,128,-Math.round(192*k),-Math.round(252*k),Math.round(384*k),Math.round(256*k));c.restore();
  }
  function troop(c,n,ally=false,still=false){
   if(n.kind==='drone'||n.kind==='armored'){fx[n.kind==='drone'?'drone':'truck'](c,n,state.time);if(n.kind==='drone'&&n.hp>0&&!still)Kit.enemyBar(c,n,46);return;}
   const down=n.hp<=0;if(down&&n.death<=0)return;
   if(!ally&&!RANK[n.kind]){
    if(ArcadeEnemySpecialists.drawRam(c,n,images.ramHit))return;
    if(!ArcadeEnemySpecialists.draw(c,n,images))Kit.drawEnemy(c,n,images.enemy);
    if(!still)Kit.enemyBar(c,n);return;
   }
   if(!ally&&ArcadeEnemySpecialists.drawRam(c,n,images.ramHit))return;
   const walking=!down&&!(n.flash>0)&&Math.abs(n.vx)>10,[row,base,tall]=ally?[n.variant?1:0,n.variant?4:0,46]:RANK[n.kind];let index=base;
   if(ally)index=n.salute?7:n.flash>0?base+(n.variant?2:3):base;
   else if(n.kind==='cityAssault')index=n.flash>0?11:10;
   else index=n.throwAge!=null?(n.throwAge<.28?13:14):n.grenadeWait>5.12?15:12;
   c.save();
   if(down){
    // Cae de espaldas y se queda en el suelo; nunca aparece ya tumbado.
    const age=(ally?1.35:.8)-n.death,fall=Math.min(1,age/.36);c.globalAlpha=Math.min(1,n.death*3);
    c.translate(Math.round(n.x),Math.round(n.y));c.rotate(-(n.facing||1)*1.5*fall*fall);c.translate(-Math.round(n.x),-Math.round(n.y)-Math.round(4*fall));
   }
   if(n.hit>0)c.filter='brightness(1.35)';
   figure(c,n,row,base,index,tall,walking);c.restore();
   if(down||still)return;
   if(!ally){Kit.enemyBar(c,n.throwAge!=null?{...n,throwAge:null}:n,61);return;}
   badge(c,n);
  }
  // Placa sobre cada agente: azul y fija si ya acompaña, dorada y con botes si todavía espera.
  const SHIELD=['.aaaaa.','abbbbba','abbwbba','abwwwba','abbwbba','.abbba.','..aba..','...a...'];
  function badge(c,n){
   const wait=!n.joined,x=Math.round(n.x)-3,y=Math.round(n.y)-(n.hp<n.maxHp?64:60)-(wait?Math.round(Math.abs(Math.sin(state.time*4))*3):0),ink={a:wait?'#3a2a10':'#10283a',b:wait?'#ffcf5c':'#58c4f2',w:wait?'#7a4c10':'#eefcff'};
   for(let r=0;r<8;r++)for(let i=0;i<7;i++){const hue=ink[SHIELD[r][i]];if(hue){c.fillStyle=hue;c.fillRect(x+i,y+r,1,1);}}
   if(n.hp<n.maxHp){c.fillStyle='#10283a';c.fillRect(Math.round(n.x)-11,Math.round(n.y)-54,22,4);c.fillStyle='#58c4f2';c.fillRect(Math.round(n.x)-10,Math.round(n.y)-53,Math.round(20*n.hp/n.maxHp),2);}
  }
  const TITAN=238/robot[3][3],CHIEF=59/commander[0][3];
  function chiefFrame(b){return b.phase==='retreat'?8+Math.floor(b.anim*10)%2:b.phase==='climb'?b.age<.5?10:b.age<1.1?11:12:b.phase==='cockpit'?13:b.phase==='grenadeWarn'?4:b.phase==='grenade'&&b.age<.6?5:b.phase==='slide'?6:b.phase==='rifle'?3:0;}
  function boss(c,s){
   const b=s.boss,over=s.ending>=0;
   if(b.stage===1){
    art(c,images.robotBoss,robot,b.phase==='cockpit'?(b.age<.8?1:2):0,b.robotX,FLOOR,TITAN,false,true);
    if(b.phase!=='cockpit'||b.age<.65)art(c,images.commander,commander,chiefFrame(b),b.x,b.y,CHIEF,b.facing<0,true,b.hit*.3);
    return;
   }
   const t=s.ending,frame=over?t<1?12:t<2.5?13:t<4?14:15:b.phase==='gatling'?6+Math.floor(b.age*10)%2:b.phase==='missile'?8:b.phase==='stompWarn'?9:b.phase==='stomp'?10:b.phase==='sweep'||b.phase==='sweepWarn'?11:b.phase==='recover'?4+Math.floor(b.anim*4)%2:3;
   art(c,images.robotBoss,robot,frame,b.x,FLOOR,TITAN,b.facing>0,true,over?0:b.hit*.25);
   if(!over&&b.rage){
    // Sin blindaje: humo del motor y chispas por las juntas hasta el final.
    root.ArcadeImpact.smoke(c,b.x-b.facing*38,FLOOR-186,s.time,.9);Cars.flame(c,b.x-b.facing*34,FLOOR-176,2,Math.floor(s.time*9));
    for(let i=0;i<7;i++){const u=(s.time*1.6+i/7)%1,side=i%2?1:-1;c.globalAlpha=1-u;c.fillStyle=i%3?'#ffb347':'#fff1b8';c.fillRect(Math.round(b.x+side*(26+i*4+u*24)),Math.round(FLOOR-150+i*11+u*u*70),2,2);}
    c.globalAlpha=1;
   }
  }
  // ── Marcas del jefe: cada una cubre justo lo que va a golpear ──
  function strip(c,x,half,k,beat,ink='#ffb45c'){
   const left=Math.round(x-half),wide=half*2;c.globalAlpha=(.22+.3*beat)*k;c.fillStyle='#ff5a3a';c.fillRect(left,FLOOR-3,wide,9);
   c.globalAlpha=k;c.fillStyle=ink;for(const [at,d]of [[left,1],[left+wide,-1]]){c.fillRect(Math.min(at,at+d*14),FLOOR+6,14,3);c.fillRect(d>0?at:at-3,FLOOR-10,3,19);}
  }
  function warning(c,s,p){
   const b=s.boss,k=Math.min(1,b.age/.3),beat=.5+.5*Math.sin(b.age*16),ink='#ffe0a0';c.save();
   if(b.phase==='rifleWarn'||b.phase==='gatlingWarn'){
    const m=World.muzzle(b),tx=p.x-m.x,ty=p.y-28-m.y,long=Math.hypot(tx,ty)||1;c.translate(m.x,m.y);c.rotate(Math.atan2(ty,tx));
    c.globalAlpha=(.35+.5*beat)*k;c.fillStyle='#ff5a3a';for(let x=(b.age*200)%18;x<long;x+=18)c.fillRect(Math.round(x),-1,9,2);
    c.fillStyle=ink;c.fillRect(-3,-3,6,6);
   }else if(b.phase==='grenadeWarn')strip(c,Math.max(30,Math.min(930,b.x+b.facing*20+(p.x-b.x)*.81)),root.ArcadeGrenades?.radius||85,k,beat);
   else if(b.phase==='slideWarn'){
    const x=Math.max(160,Math.min(820,b.x+b.facing*207)),far=x+b.facing*38;strip(c,(b.x+far)/2,Math.abs(far-b.x)/2,k,beat);
    c.fillStyle=ink;for(let i=0;i<4;i++){const u=((b.age*1.6+i/4)%1),ax=Math.round(b.x+(far-b.x)*u);c.globalAlpha=k*Math.sin(u*Math.PI);for(let q=0;q<4;q++)c.fillRect(ax-b.facing*q*2,FLOOR-16-q*2,2,2),c.fillRect(ax-b.facing*q*2,FLOOR-16+q*2,2,2);}
   }else if(b.phase==='missileWarn')for(const x of b.targets){
    c.globalAlpha=.13*k;c.fillStyle='#ff5a3a';c.fillRect(x-20,0,40,FLOOR);c.globalAlpha=.6*k;c.fillStyle=ink;for(let y=(b.age*300)%44;y<FLOOR;y+=44)c.fillRect(Math.round(x)-1,Math.round(y),3,12);strip(c,x,75,k,beat);
   }else if(b.phase==='stompWarn'){
    // El suelo tiembla y las flechas dicen hacia dónde corren las dos ondas.
    for(const side of [-1,1])for(let i=0;i<7;i++){const u=(b.age*1.5+i/7)%1,x=Math.round(b.x+side*(70+u*330));c.globalAlpha=k*Math.sin(u*Math.PI);c.fillStyle=i%2?ink:'#ff8a4a';for(let q=0;q<5;q++){c.fillRect(x-side*q*2,FLOOR-10-q*2,2,2);c.fillRect(x-side*q*2,FLOOR-10+q*2,2,2);}}
    for(let i=0;i<14;i++){const u=(b.age*2.4+i/14)%1;c.globalAlpha=(1-u)*k;c.fillStyle=i%2?'#8d867c':'#4d4944';c.fillRect(Math.round(b.x-90+i*13),Math.round(FLOOR-3-Math.sin(u*Math.PI)*(9+i%3*6)),4,4);}
   }else if(b.phase==='sweepWarn'){const x=b.x+b.facing*115;c.globalAlpha=.16*k*(.5+beat);c.fillStyle='#ff5a3a';c.fillRect(x-100,FLOOR-85,200,85);strip(c,x,100,k,beat);}
   c.restore();
  }
  function hazards(c,s){
   for(const h of s.hazards){
    if(h.type==='wave')ArcadeBossAttackSprites.draw(c,'shock',h.age,h.x,FLOOR,68,42,{ground:true,flip:h.dir<0});
    else if(h.type==='missile')ArcadeBossAttackSprites.draw(c,'missile',h.age,h.x,h.y,40,20,{angle:Math.PI/2});
    else ArcadeBossAttackSprites.draw(c,'slash',h.age,h.x,447,190,75,{flip:h.dir<0});
   }
  }
  // Una zona completa vista desde `camera`; al cambiar de distrito se pintan dos a la vez.
  // `front` pinta lo que pasa entre la cámara y el cazador.
  function district(c,s,camera,still=false){
   const floor=s.floor,left=Math.round(camera),visible=(x,m=200)=>x>left-m&&x<left+960+m,time=state.time;
   background(c,floor,camera);c.save();c.translate(-left,0);
   if(floor<2){
    const decor=root.ArcadeSceneryAnimation;
    if(decor?.next&&!still){
     const rat=decor.next(s,'avenida',time);
     if(rat){
      const pan=World.panorama(floor);
      if(rat.floor!==floor){rat.floor=floor;rat.anchor=null;}
      if(rat.anchor===null){
       const near=player.x+80+rat.seed*90,block=(near-pan.origin)/pan.width,sidewalks=[.16,.72].map(side=>pan.origin+(Math.round(block-side)+side)*pan.width);
       rat.anchor=sidewalks.reduce((a,b)=>Math.abs(a-near)<Math.abs(b-near)?a:b);
      }
      const x=rat.anchor+rat.u*92;if(visible(x))decor.paint(c,rat.id,rat.frame,x,s.geometry.curb-6,39,rat.alpha*.93);
     }
    }
    for(let x=358;x<World.widths[floor]-300;x+=1680)if(visible(x))decor?.draw(c,'steam',time,x,445,48,.92,x%8);
   }
   fx.war(c,s,left,time);seams(c,floor,left,time);
   if(floor<2){
    const sign=World.widths[floor]-330;if(visible(sign)&&images.streetSigns)c.drawImage(images.streetSigns,112*floor,0,112,108,sign-56,s.geometry.curb-104,112,108);
    for(const car of s.traffic)if(visible(car.center))crossing(c,car,floor);
    for(const car of s.parked)if(visible(car.x))parkedPatrol(c,car,time);
    for(const barrier of s.barriers)if(visible(barrier.x))barricade(c,barrier);
    for(const car of s.traffic)if(!car.front)vehicle(c,car,left);
    fx.props(c,s,left,time);fx.water(c,s,time);fx.drops(c,s,player,time);
    if(s.activePickup&&!still)ArcadePickupRenderer.draw(c,s.activePickup,time,player);
    const stations=World.checkpoints.map(x=>({id:x,x,y:FLOOR,inside:false}));ArcadeCheckpoints.draw(c,{stations,active:s.checkpointX,visited:new Set(stations.filter(v=>v.x<=s.checkpointX).map(v=>v.id)),flash:0},false,time,{left,right:left+960,top:-240,bottom:540});
   }else boss(c,s);
   for(const n of s.enemies)if(visible(n.x))troop(c,n,false,still);
   for(const a of s.allies)if(visible(a.x))troop(c,a,true,still);
   c.restore();
  }
  function front(c,s,camera){c.save();c.translate(-Math.round(camera),0);for(const car of s.traffic)if(car.front)vehicle(c,car,Math.round(camera));c.restore();}
  function rescue(c,h,time,aboard,scale){
   if(!h.visible||!images.heli||!root.ArcadeRescueHelicopter)return;
   c.save();c.imageSmoothingEnabled=false;c.translate(Math.round(h.x),Math.round(h.y));c.rotate(h.tilt);
   root.ArcadeRescueHelicopter.draw(c,images.heli,0,0,504*scale,time,aboard?()=>{
    const own=player,k=Math.min(.82,37/(own.h||46));player={...own,x:0,y:0,facing:1,grounded:true,vx:0,respawnProtection:0};c.save();c.scale(k,k);hunter(c);c.restore();player=own;}:null);
   c.restore();
  }
  // En las escenas nadie arrastra un golpe, un salto o un gancho a medias.
  function calm(p,s){return{...p,cloak:0,hurt:0,transform:0,respawnProtection:0,jumpTurn:null,jetpack:false,heroFlight:false,slide:0,ram:null,wolfAttack:null,kick:0,claw:0,landing:0,fighterPose:0,fighterImpact:null,rope:null,ladder:null,crouching:false,aim:{x:p.facing||1,y:0},anim:s.time};}

  // ── Escena 1: de los rascacielos a la calle, y Vega se va por encima de la avenida ──
  function arrival(c,s,powers){
   const cut=Stage.intro(s.intro,s.x,Math.max(0,s.x-320)),x=s.camera.x;
   c.save();c.translate(0,-Math.round(s.camera.y));district(c,s,x,true);
   c.save();c.translate(-Math.round(x),0);if(!cut.hero.aboard)hunter(c,powers);rescue(c,cut.heli,s.time,cut.hero.aboard,Stage.HELI);c.restore();
   front(c,s,x);c.restore();
  }
  // ── Escena 2: los dos distritos y lo que los separa, en un mismo plano ──
  function passage(c,s,powers){
   const from=s.travelFrom,wide=World.widths[from],cut=Stage.crossing(s.travel,s.travelX-(wide-960)),seam=Math.round(960*(1-cut.pan));
   for(const [view,camera,x,w]of [[s.crossing.old,wide-seam,0,seam],[s.crossing.next,-seam,seam,960-seam]]){
    if(w<=0)continue;c.save();c.beginPath();c.rect(x,-10,w,560);c.clip();district(c,view,camera,true);c.restore();
   }
   player={...player,x:cut.x-960*cut.pan,y:FLOOR,vx:cut.vx,facing:1,grounded:true,aim:{x:1,y:0}};hunter(c,powers);
  }
  // ── Escena 3: cae el Titán, sale el Comandante, llegan las patrullas y el cazador se va ──
  const RUIN=[[.1,-40,150,90],[.5,50,95,70],[1,-10,190,120],[1.45,60,60,80],[1.8,-65,80,80],[2.5,10,150,140],[2.9,-50,60,80],[3.3,55,110,90],[4,0,90,190],[4.25,-70,40,110],[4.35,72,40,110],[5.1,35,30,60]];
  function patrolCar(c,car,time){
   if(!car.visible||!images.patrolRun)return;const k=car.w/350,x=Math.round(car.x-car.w/2),y=Math.round(car.y-155*k),blue=Math.floor(time*6)%2===0;
   c.fillStyle='#14161d88';c.beginPath();c.ellipse(car.x,car.y,car.w*.47,4,0,0,Math.PI*2);c.fill();
   c.drawImage(images.patrolRun,350*(car.rolling?Math.floor(time*22)%4:0),0,350,162,x,y,car.w,Math.round(162*k));
   // Luces de emergencia: destello sobre el techo y reflejo en el asfalto.
   const lamp=Math.round(car.x-car.w*(blue?.11:.02));c.save();c.globalCompositeOperation='screen';c.fillStyle=blue?'#3f9bff':'#ff4a3c';c.globalAlpha=.8;c.fillRect(lamp,y,11,5);c.globalAlpha=.2;c.fillRect(lamp-10,y-8,31,16);c.globalAlpha=.12;c.fillRect(x-14,Math.round(car.y)+2,car.w+28,10);c.restore();
  }
  function closing(c,s,powers){
   const t=s.ending,from=s.exit||player,cut=Stage.ending(t,from,s.boss.x),C=Stage.CUES,quake=t<C.fall+.8?1:0;
   c.save();c.translate(quake?Math.round(Math.sin(t*41)*1.6):0,-Math.round(cut.camera.y));
   if(cut.zoom>1){c.translate(cut.pan,518*(1-cut.zoom));c.scale(cut.zoom,cut.zoom);}
   district(c,s,0,true);
   for(const [at,x,y,r]of RUIN)if(t>at&&t<at+.95)root.ArcadeImpact.draw(c,{x:s.boss.x+x,y:FLOOR-y,radius:r,life:.95-(t-at),duration:.95});
   if(cut.settle>0){for(const [i,x]of [-62,8,70].entries()){root.ArcadeImpact.smoke(c,s.boss.x+x,FLOOR-34-i%2*16,s.time+i*.7,.8*cut.settle);Cars.flame(c,s.boss.x+x,FLOOR-22-i%2*10,2,Math.floor(s.time*9+i*1.7));}}
   if(cut.chief.visible)prisoner(c,cut.chief,t);
   for(const man of cut.officers)if(man.visible){c.save();c.beginPath();c.rect(-20,-120,1000,FLOOR+120+4);c.clip();troop(c,{...man,hp:4,maxHp:4,hit:0,flash:0,joined:true,march:Math.abs(man.vx)>10?t*Math.min(2.6,Math.abs(man.vx)/20)*8:0},true,true);c.restore();}
   const board=()=>{c.save();if(cut.hero.sink>0){c.beginPath();c.rect(-20,-120,1000,FLOOR+120+6);c.clip();}hunter(c,powers);c.restore();};
   if(!cut.hero.aboard)board();
   for(const car of [...cut.cars].sort((a,b)=>(a.ride?1:0)-(b.ride?1:0)))patrolCar(c,car,s.time+(car.ride?.3:0));
   c.restore();
  }
  function prisoner(c,man,t){
   c.save();c.globalAlpha=man.alpha;
   if(man.pose==='stagger'){const step=Math.floor(t*6)%4;art(c,images.commander,commander,[7,1,7,2][step],man.x,FLOOR,CHIEF,true,true);}
   else{const k=CHIEF*2,img=images.surrender,w=img.width/2;c.translate(Math.round(man.x),FLOOR);c.scale(-1,1);c.drawImage(img,man.pose==='cuffed'?w:0,0,w,img.height,-Math.round(w*k/2),-Math.round((img.height-KNEE)*k),Math.round(w*k),Math.round(img.height*k));}
   c.restore();
  }
  // Filas vacías por debajo de la rodilla en la hoja del Comandante rendido.
  const KNEE=20;
  function draw(c,s,p,e,powers,profile){ctx=c;player=p;stats=e;mode=s.mode||{};state=s;c.save();c.imageSmoothingEnabled=false;
   const crossing=s.travel>=0&&s.crossing,scene=s.intro<INTRO||s.ending>=0||crossing;
   if(scene){
    player=calm(p,s);mode={};
    if(s.ending>=0)closing(c,s,powers);else if(crossing)passage(c,s,powers);else arrival(c,s,powers);
    // La penumbra de la partida entra y sale con la escena, sin salto de brillo.
    const dusk=Math.max(0,Math.min(1,s.ending>=0?1-s.ending/1.2:crossing?1:(s.intro-INTRO+1.6)/1.6));if(dusk>0){c.globalAlpha=.13*dusk;c.fillStyle='#060a18';c.fillRect(0,0,960,540);c.globalAlpha=1;}
    c.restore();return;
   }
   const x=s.camera.x;district(c,s,x);c.save();c.translate(-Math.round(x),0);
   if(s.floor===2&&s.boss.active)warning(c,s,p);fx.warnings(c,s,p,s.time);
   hunter(c,powers);c.restore();front(c,s,x);c.save();c.translate(-Math.round(x),0);
   ArcadeMissionCombat.draw(c,e,powers,p,{left:x,right:x+960,top:0,bottom:540});root.ArcadePowerFx?.draw(c,powers,p,e);
   hazards(c,s);
   for(const d of s.debris)ArcadeBossAttackSprites.draw(c,'blast',d.age,d.x,d.y,140,110,{ground:true,duration:1,loop:false});
   c.restore();fx.ash(c,x,s.time);fx.light(c,s,p,e,powers,false);
   if(World.atExit(s,p)){c.save();c.translate(-Math.round(x),0);root.ArcadeKeyPrompt?.draw(c,p,s.time,s.floor?'A LA PLAZA':'SEGUIR');c.restore();}
   c.restore();
  }
  // Lo que va por encima del encuadre: franjas de cine y fundido de la salida.
  function overlay(c,s,p){
   const cut=s.intro<INTRO?Stage.intro(s.intro,s.x):s.ending>=0?Stage.ending(s.ending,s.exit||p,s.boss.x):null;if(!cut)return;c.save();
   if(cut.dark>0){c.globalAlpha=cut.dark;c.fillStyle='#05080d';c.fillRect(0,0,960,540);c.globalAlpha=1;}
   const k=cut.bars,top=Math.round(46*k),bottom=Math.round((s.ending>=0?22:58)*k);c.fillStyle='#05080d';c.fillRect(0,0,960,top);c.fillRect(0,540-bottom,960,bottom);
   if(cut.hint&&k>.9){c.fillStyle='#9fb4c4';c.font='10px monospace';c.textAlign='center';c.fillText('Espacio · Saltar la escena',480,540-Math.round(bottom/2)+3);}
   c.restore();
  }
  // La primera vez que se pinta una hoja grande cuesta un tirón: se hace durante la carga.
  function warm(c,s,p,e,forms,powers){
   c.save();c.globalAlpha=.004;
   for(const img of Object.values(images))if(img?.width)c.drawImage(img,0,0,img.width,img.height,0,0,96,96);
   for(const form of forms)for(const vx of [0,120])draw(c,{...s,intro:INTRO,ending:-1,travel:-1,crossing:null},{...p,form,vx,x:300,y:FLOOR,grounded:true},e,powers,{});
   c.restore();
  }
  return{draw,overlay,warm,props,troops,commander,robot};
 }function drawCharacter(ctx,images,player,stats,mode,platforms){
  function sprite(img,frames,row,frame,scale,lift=0){const f=frames[row][frame];ctx.save();ctx.translate(Math.round(player.x),Math.round(player.y-lift));ctx.scale(player.facing,1);ctx.drawImage(img,...f.slice(0,4),-(f[5]??f[2]/2)*scale,-f[3]*scale,f[2]*scale,f[3]*scale);ctx.restore();}

if(player.cloak>0&&Math.floor(player.cloak*9)%4!==0)return;
    if(ArcadeZombieForm.drawPlayer(ctx,player))return;if(window.ArcadeRobotForm?.draw(ctx,player,stats))return;
    // A contact shadow belongs to the supporting floor, never to airborne feet.
    if(player.grounded&&!player.jetpack&&!player.rope&&!player.ladder){ctx.fillStyle='#16202255';ctx.beginPath();ctx.ellipse(player.x,player.y+1,16,3,0,0,Math.PI*2);ctx.fill();}
    if(player.transform>0){const t=Math.min(7,Math.floor((1-player.transform/1.2)*8)),pose=ArcadeSoldierAnimation.transformation(player.form==='wolf'?t:7-t),frames={soldier:SOLDIER_V2_FRAMES,wolf:ACTION_FRAMES.wolf,transformation:ArcadeSoldierAnimation.transformationFrames};sprite(images[pose.sheet],frames[pose.sheet],pose.row,pose.frame,pose.scale);return;}
    if(ArcadeSoldierAnimation.basePose(ctx,player,mode,stats))return;
    if(player.form==='wolf'){
      const idlePose=ArcadeSoldierAnimation.wolfIdlePose(player,mode),comboPose=ArcadeSoldierAnimation.wolfComboPose(player),ramPose=ArcadeSoldierAnimation.wolfRamPose(player),airPose=ArcadeSoldierAnimation.wolfAirPose(player),sprintPose=ArcadeSoldierAnimation.wolfSprintPose(player),walkPose=ArcadeSoldierAnimation.wolfWalkPose(player,mode);
      if(player.ladder||player.rope?.mantle)sprite(images.wolfClimb,WOLF_CLIMB_FRAMES,0,((Math.floor(player.y/6.5)%4)+4)%4,WOLF_CLIMB_SCALE);
      else if(player.rope)sprite(images.wolf,ACTION_FRAMES.wolf,4,Math.floor(player.hangCycle||0)%4,.48);
      else if(ramPose)sprite(images.wolfRam,ArcadeSoldierAnimation.wolfRamFrames,ramPose.row,ramPose.frame,ArcadeSoldierAnimation.wolfRamScale);
      else if(comboPose)sprite(comboPose.sheet==='actions'?images.wolfActions:images.wolfCombos,comboPose.sheet==='actions'?ArcadeSoldierAnimation.wolfActionFrames:ArcadeSoldierAnimation.wolfComboFrames,comboPose.row,comboPose.frame,comboPose.scale);
      else if(player.claw>0)sprite(images.wolf,ACTION_FRAMES.wolf,1,Math.min(7,Math.floor((.3-player.claw)/.3*8)),.48);
      else if(airPose)sprite(airPose.sheet==='jump'?images.wolfJump:images.wolf,airPose.sheet==='jump'?ArcadeSoldierAnimation.wolfJumpFrames:ACTION_FRAMES.wolf,airPose.row,airPose.frame,airPose.sheet==='jump'?.24:.48);
      else if(sprintPose)sprite(images.wolfSprint,WOLF_SPRINT_FRAMES,sprintPose.row,sprintPose.frame,WOLF_SPRINT_SCALE);
      else if(mode.crouching)sprite(images.wolf,ACTION_FRAMES.wolf,2,1,.48);
      else if(walkPose)sprite(images.wolfWalk,WOLF_WALK_FRAMES,walkPose.row,walkPose.frame,WOLF_WALK_SCALE);
      else if(idlePose)sprite(images.wolfActions,ArcadeSoldierAnimation.wolfActionFrames,idlePose.row,idlePose.frame,idlePose.scale,idlePose.lift);
      else sprite(images.wolfActions,ArcadeSoldierAnimation.wolfActionFrames,0,0,ArcadeSoldierAnimation.wolfActionScale);
      return;
    }
    const pose=ArcadeSoldierAnimation.pose(player,mode,stats);if(player.jetpack)ArcadeJetpackRenderer.draw(ctx,player,platforms,'back',player.fuelMax);
    if(player.rope&&player.rope.length>4){ctx.strokeStyle='#a6c5c2';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(player.x,player.y-44);ctx.lineTo(player.rope.x,player.rope.y);ctx.stroke();}
    if(pose.sheet==='mobility')sprite(images.climb,CLIMB_FRAMES,pose.row,pose.frame,CLIMB_SCALE);
    else{
      const gait=ArcadeSoldierAnimation.gait(player,mode,stats);
      const img=pose.sheet==='crouch'?images.crouch:pose.sheet==='melee'?images.melee:pose.sheet==='slide'?images.slide:images.soldier;
      const frames=pose.sheet==='crouch'?CROUCH_FRAMES:pose.sheet==='melee'?MELEE_FRAMES:pose.sheet==='slide'?SLIDE_FRAMES:SOLDIER_V2_FRAMES;
      const scale=pose.sheet==='crouch'?CROUCH_SCALE:pose.sheet==='melee'?MELEE_SCALE:pose.sheet==='slide'?SLIDE_SCALE:SOLDIER_V2_SCALE;
      ArcadeSoldierAnimation.drawGait(ctx,player,gait,
        stepFrame=>gait?.flight?sprite(images.soldier,SOLDIER_V2_FRAMES,4,0,SOLDIER_V2_SCALE):sprite(images.walk,WALK_FRAMES,0,stepFrame,WALK_SCALE),
        bob=>{ctx.save();ctx.translate(0,bob);sprite(img,frames,pose.row,pose.frame,scale);ctx.restore();},pose.sheet==='melee'?pose:null);
    }
  }

root.ArcadeNewYorkRenderer={create,paths,drawCharacter};
})(window);
