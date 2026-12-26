(function(root){
'use strict';const paths={"orbit":"assets/worlds/mission-07/orbita.webp","rib":"assets/worlds/mission-07/costilla.webp","spires":"assets/worlds/mission-07/agujas.webp","walkway":"assets/sprites/pasarela-nave.webp","battery":"assets/sprites/bateria-nave.webp","cell":"assets/sprites/celda-plasma.webp","incubator":"assets/sprites/incubadora.webp","larva":"assets/sprites/cria-soberano.webp","expansion": "assets/sprites/enemigos-expansion-v1.png", "zombieCast": "assets/sprites/zombi-disparo-direcciones-v1.png", "jetMk2": "assets/sprites/jetpack-mk2-v1.png", "zombieRun": "assets/sprites/zombi-carrera-v2.png", "shock": "assets/sprites/electrocucion-v1.png", "checkpointPc": "assets/sprites/checkpoint-pc-v1.png", "wolfJump": "assets/sprites/lobo-salto-carrera-v1.png", "formTransition": "assets/sprites/transformaciones-jugador-v4.png", "zombieIdle": "assets/sprites/zombi-soldado-reposo-v1.png", "zombieSoldier": "assets/sprites/zombi-soldado-v1.png", "zombieSoldierExtra": "assets/sprites/zombi-soldado-extra-v1.png", "zombiePlayer": "assets/sprites/zombi-electrico-v1.png", "zombieExtra": "assets/sprites/zombi-electrico-extra-v1.png", "wolfActions": "assets/sprites/lobo-reposo-patadas-v2.png", "wolfCombos": "assets/sprites/lobo-combos-v1.png", "wolfRam": "assets/sprites/lobo-cabezazo-v1.png", "ramHit": "assets/sprites/enemigos-embestida-v1.png", "wolfWalk": "assets/sprites/lobo-caminata-v2.png", "crouch": "assets/sprites/soldado-agachado-pasos-v1.png", "turret": "assets/sprites/enemigo-torreta-v1.png", "knife": "assets/sprites/enemigo-cuchillo-v1.png", "impact": "assets/sprites/explosion-impacto-v1.png", "wolfSprint": "assets/sprites/lobo-carrera-cuatro-patas-v1.png", "enemy": "assets/sprites/soldado-enemigo-v1.png", "melee": "assets/sprites/soldado-cuchillo-hacha-v1.png", "kicks": "assets/sprites/lobo-patadas-v1.png", "powerSheet": "assets/sprites/poderes-v1.png", "orbitalSheet": "assets/sprites/orbital-superrayo-v1.png", "soldier": "assets/sprites/soldado-v2.png", "climb": "assets/sprites/soldado-escalada-v2.png", "walk": "assets/sprites/soldado-pasos-v3.png", "slide": "assets/sprites/soldado-deslizamiento-v1.png", "wolf": "assets/sprites/soldado-lobo-v1.png", "wolfClimb": "assets/sprites/lobo-escalada-v1.png", "transformation": "assets/sprites/soldado-transformacion-v2.png", "space": "assets/worlds/mission-07/nave-alienigena-v1.png", "aliens": "assets/sprites/aliens-tripulacion-v1.png", "crewWalk": "assets/sprites/tripulacion-marcha-v2.webp", "airlock": "assets/sprites/esclusa-nave-v1.webp", "sovereign": "assets/sprites/soberano-horror-v2.png", "sovereignAttack": "assets/sprites/soberano-ataques-v2.png", "sovereignFx": "assets/sprites/soberano-efectos-v2.png", "tanks": "assets/sprites/tanques-lote-09.webp", "bulkhead": "assets/sprites/mamparo-nave-4.webp", "hatch": "assets/sprites/escotilla-casco-4.webp", "heli": "assets/sprites/helicoptero-piezas-v1.webp"};function create(images){let ctx,player,stats,mode,state;const Stage=root.ArcadeSpaceStage,{INTRO,FLOOR,DECK,HATCH,TANKS}=Stage,Sovereign=root.ArcadeSovereignAnimation;
  const aliens=ArcadeAdvancedForms.atlas(images.aliens,4,4,{y:[0,310/1122,580/1122,825/1122,1],x:{1:[0,.25,.52,.75,1],2:[0,.25,.5,.765,1],3:[0,.25,.5,.778,1]}}),fxFrames=ArcadeAdvancedForms.atlas(images.sovereignFx,4,4,{y:[0,302/1024,518/1024,738/1024,1]});
  const bossFrames=Sovereign.prepare(images.sovereign,4,[0,318/1182,587/1182,882/1182,1]),attackFrames=Sovereign.prepare(images.sovereignAttack,6,[0,.264,.509,.737,1]);
  // Encendido a media vida y con el núcleo ya vacío: la misma hoja, con sus luces en otro color.
  const fury={base:Sovereign.recolour(bossFrames,'fury'),attack:Sovereign.recolour(attackFrames,'fury')},spent=Sovereign.recolour([bossFrames[15]],'spent')[0];
  const half=images.space.height/2,scaleOf=floor=>FLOOR/(floor===0?391:378),tileOf=floor=>Math.round(images.space.width*scaleOf(floor));
  const fx=root.ArcadeSpaceFx.create(images),DECK_TOP=root.ArcadeSpaceFx.DECK_TOP;
  const hunter=(c,powers)=>root.ArcadeMissionKit.drawShooter(c,player,mode,stats,images,powers||{},state.geometry.platforms);

  function art(c,image,f,x,y,k,flip=false){c.save();c.translate(Math.round(x),Math.round(y));c.scale(flip?-1:1,1);c.drawImage(image,...f,-Math.round(f[2]*k/2),-Math.round(f[3]*k),Math.round(f[2]*k),Math.round(f[3]*k));c.restore();}
  // Fondo de una sala con sus paneles en espejo. `from` permite repintar solo la cubierta,
  // para que algo pueda asomar por detrás de ella.
  function hull(c,floor,camera,y=0,from=0){
   const img=fx.backdrop(),scale=scaleOf(floor),tile=tileOf(floor),top=floor===0?0:half+2,h=half-3-from;
   for(let i=Math.floor(camera/tile);i*tile-camera<960;i++){
    const x=Math.round(i*tile-camera);c.save();c.translate(i%2?x+tile:x,y);if(i%2)c.scale(-1,1);
    c.drawImage(img,0,top+from,img.width,h,0,Math.round(from*scale),tile,Math.round((half-3)*scale)-Math.round(from*scale));c.restore();
   }
  }
  // Lo que se mueve en el cielo: satélites, curiosos y la escolta lejana.
  function sky(c,s,camera){
   const decor=root.ArcadeSceneryAnimation,tile=tileOf(0);
   if(decor){
    if(decor.next&&s.intro>=INTRO){const floater=decor.next(s,'espacio',s.time);decor.place(c,floater,camera*.18,272+12*Math.sin(s.time*.5),960,60,.85,420);}
    // Each pair of mirrored hull panels shares a single open view of the planet.
    const opening=Math.floor(camera/(2*tile))*2*tile,orbit=tile*(.94+.055*Math.sin(s.time*.15));
    for(const panel of [opening,opening+tile*2]){const x=panel+orbit-camera;if(x>-42&&x<1002)decor.draw(c,'satellite',s.time,x,308+Math.sin(s.time*.31)*8,68,.85);}
   }
  }
  // El casco completo: la lámina, el cielo que se mueve y los tramos abiertos con la Tierra detrás.
  function outside(c,s,camera){hull(c,0,camera);sky(c,s,camera);fx.open(c,camera,s.time,()=>hull(c,0,camera,0,DECK_TOP));}
  function enemy(c,n,still){
   if(n.kind==='larva'){fx.larva(c,n,state.time);if(n.hp>0&&!still)root.ArcadeMissionKit.enemyBar(c,n,34);return;}
   const pilot=n.kind==='alienPilot',elite=n.kind==='alienElite',down=n.hp<=0;
   const fallen=down&&(pilot||n.death<.5),moving=!pilot&&!down&&!n.flash&&!n.hit&&Math.abs(n.vx)>5;
   c.save();c.translate(Math.round(n.x),Math.round(n.y));c.scale(n.facing,1);
   if(down)c.globalAlpha=Math.min(1,n.death*3);
   if(n.hit>0)c.filter='brightness(1.35)';
   if(moving){
    const step=Math.floor(n.walkCycle||0)%8;
    c.drawImage(images.crewWalk,step*144,elite?144:0,144,144,-36,-68,72,72);
   }else{
    const index=pilot?(down?11:n.flash>0?10:8):elite?(fallen?15:n.flash>0?14:n.shot<.45?13:12):
     fallen?7:down?6:n.flash>0?5:n.hit>0?6:4;
    const f=aliens[index],k=pilot?112/285:elite?58/259:58/255;
    // Register feet/hips (or cockpit), not the changing width of the shot and its flash.
    const pivots=[0,0,0,0,156,505,878,1204,172,522,860,1219,155,497,840,1190];
    if(down&&!pilot&&!fallen)c.rotate(-(.8-n.death)*1.45);
    if(pilot&&!fallen&&n.flash<=0)c.rotate(Math.sin(n.age*2)*.07);
    c.drawImage(images.aliens,...f,Math.round((f[0]-pivots[index])*k),-Math.round(f[3]*k),Math.round(f[2]*k),Math.round(f[3]*k));
   }
   c.restore();
   if(!down&&!still){root.ArcadeMissionKit.enemyBar(c,n,n.h+9);
    if(n.shot<=.42&&!n.flash&&!(n.frozen>0)){const m=ArcadeSpaceWorld.crewMuzzle(n),size=2+Math.round((.42-n.shot)*6);c.fillStyle='#a5ffff';c.fillRect(Math.round(m.x)-size/2,Math.round(m.y)-size/2,size,size);}
   }
  }
  function boss(c,s,ending=-1,empty=false){
   const b=s.boss,pose=b.active||ending>=0?Sovereign.pose(b,ending):{sheet:'base',index:0},attack=pose.sheet==='attack',mad=b.rage&&ending<0;
   const plain=attack?attackFrames:bossFrames,f=empty&&pose.index===15?spent:(mad?fury[pose.sheet]:plain)[pose.index],cols=attack?6:4,img=attack?images.sovereignAttack:images.sovereign,k=270/(attack?attackFrames[0][3]:bossFrames[4][3]);
   c.save();c.translate(Math.round(b.x),Math.round(b.y));if(b.facing===1)c.scale(-1,1);
   // Con fuego sostenido el golpe se nota sin dejar al jefe teñido de rojo.
   root.ArcadeImpact.hitSprite(c,ending>=0?0:b.hit*.3,f.image,0,0,f[2],f[3],Math.round((f[0]-(pose.index%cols+.5)*img.width/cols)*k),-Math.round(f[3]*k),Math.round(f[2]*k),Math.round(f[3]*k));c.restore();
  }
  function alienFx(c,row,index,x,y,w,h,ground=false,flip=false){const f=fxFrames[row*4+index];c.save();c.imageSmoothingEnabled=false;c.translate(Math.round(x),Math.round(y-h*(ground?1:.5)));if(flip)c.scale(-1,1);c.drawImage(images.sovereignFx,...f,-Math.round(w/2),0,Math.round(w),Math.round(h));c.restore();}
  function airlock(c,x,y,openness,inside){
   c.save();c.translate(x,y);c.fillStyle='#0e101f';c.fillRect(-34,-99,68,99);
   c.save();c.globalAlpha=.34;c.drawImage(images.space,804,615,219,270,-34,-94,68,94);c.restore();
   if(inside){c.save();c.translate(-x,-y);inside();c.restore();}
   const leaf=Math.round(35*(1-Math.max(0,Math.min(1,openness))));
   if(leaf>0)for(const dir of [-1,1]){
    c.save();c.scale(dir,1);c.beginPath();c.rect(35-leaf,-96,leaf,96);c.clip();
    c.drawImage(images.space,950,625,91,247,35-leaf,-96,35,96);
    c.fillStyle='#71788d';c.fillRect(35-leaf,-96,2,96);c.restore();
   }
   c.drawImage(images.airlock,-49,-120,98,120);c.restore();
  }
  function platforms(c,floor,camera){
   for(const pl of ArcadeSpaceWorld.geometry(floor).platforms.slice(1)){if(pl.x+pl.w<camera-60||pl.x>camera+1020)continue;if(fx.walkway(c,pl))continue;
    for(const x of [pl.x+12,pl.x+pl.w-20]){c.strokeStyle='#23263d';c.lineWidth=6;c.beginPath();c.moveTo(x,pl.y+14);c.lineTo(x+9,pl.y+34);c.lineTo(x+24,pl.y+14);c.stroke();}
    c.fillStyle='#304858';c.fillRect(pl.x,pl.y,pl.w,16);c.fillStyle='#92f0e8';c.fillRect(pl.x,pl.y,pl.w,3);for(let i=0;i<pl.w-20;i+=26){c.fillStyle='#152335';c.fillRect(pl.x+i+5,pl.y+6,15,5);}}
  }
  // Los tanques del lote 09 (build-nave-soberano.py): esbozo, copia a medias, uno roto y la última.
  function tanks(c,s,camera){
   if(!images.tanks)return;
   for(const [i,t]of TANKS.slots.entries()){if(Math.abs(t.x-camera-480)>560)continue;
    c.fillStyle='#07070f77';c.fillRect(t.x-54,TANKS.base-1,108,5);
    c.drawImage(images.tanks,112*(Math.floor(s.time*10+i*3)%12),190*t.kind,112,190,t.x-56,TANKS.base-187,112,190);
    // La luz del líquido cae en la cubierta, delante de la base.
    if(t.kind!==3){const k=.1+.04*Math.sin(s.time*2+i);c.save();c.globalCompositeOperation='screen';c.fillStyle='#46dce6';for(let r=0;r<4;r++){c.globalAlpha=k*(1-r*.2);c.fillRect(t.x-46-r*9,TANKS.base+2+r*2,92+r*18,2);}c.restore();}}
  }
  // La pared entre dos salas: cada una enseña su mitad, y al cruzar se ve entera.
  function bulkhead(c,s,floor,camera){
   if(!images.bulkhead)return;const cell=3-Math.floor(s.time*7)%4;
   for(const x of [floor>0?0:null,floor<2?ArcadeSpaceWorld.widths[floor]:null])if(x!==null&&x-75<camera+960&&x+75>camera)c.drawImage(images.bulkhead,150*cell,0,150,540,x-75,0,150,540);
  }
  // Una sala completa vista desde `camera`; en las esclusas se pintan dos a la vez.
  function room(c,s,floor,camera,enemies,{entry,exit,inEntry,inExit,still}){
   c.save();c.translate(-Math.round(camera),0);bulkhead(c,s,floor,camera);
   if(floor===1){c.save();c.translate(Math.round(camera),0);fx.nursery(c,camera,s.time);c.restore();}
   platforms(c,floor,camera);if(floor===TANKS.floor)tanks(c,s,camera);fx.props(c,{...s,floor},camera);
   if(floor<2){
    const reached=floor===s.floor?s.checkpointX:floor<s.floor?Infinity:0;
    for(const x of [140,...[2500,4800,7300].filter(x=>x<ArcadeSpaceWorld.widths[floor]-500)]){if(x<camera-100||x>camera+1060||floor===0&&x===140&&s.intro<INTRO)continue;ArcadeCheckpoints.draw(c,{stations:[{id:x,x,y:FLOOR,inside:false}],active:x<=reached?x:null,visited:new Set(x<=reached?[x]:[]),flash:0},false,s.time,{left:camera,right:camera+960,top:0,bottom:540});}
    for(const item of ArcadeSpaceWorld.pickups({floor,supplySlots:s.supplySlots}))if(!s.taken.has(item.id)&&item.x>=camera-32&&item.x<=camera+992)root.ArcadePickupRenderer.draw(c,item,s.time,player);
    const end=ArcadeSpaceWorld.widths[floor];if(end-225<camera+960)airlock(c,end-155,FLOOR,exit,inExit);
   }
   if(floor>0&&camera<220)airlock(c,140,FLOOR,entry,inEntry);
   for(const n of enemies)if(n.x>camera-150&&n.x<camera+1110&&(n.hp>0||n.death>0))enemy(c,n,still);
   c.restore();
  }
  // ── Luz del haz: columna fija con pulsos que suben ──
  function shaft(c,x,top,bottom,k,time){
   if(k<=0)return;c.save();c.globalCompositeOperation='screen';
   for(const [w,a]of [[104,.12],[72,.15],[40,.2],[14,.4]]){c.globalAlpha=a*k;c.fillStyle='#6bf2fa';const wide=Math.round(w*(.35+.65*k)/2)*2;c.fillRect(Math.round(x-wide/2),top,wide,bottom-top);}
   c.globalAlpha=k;for(let i=0;i<22;i++){const h=bottom-top,y=bottom-((time*260+i*h/22+i*37)%h);c.fillStyle=i%3?'#8ff5f8':'#e2ffff';c.fillRect(Math.round(x+Math.sin(i*19)*40*k),Math.round(y),i%4?2:4,i%3?8:18);}
   c.restore();
  }
  function rescue(c,h,time,aboard,scale){
   if(!h.visible||!images.heli||!root.ArcadeRescueHelicopter)return;
   c.save();c.imageSmoothingEnabled=false;c.translate(Math.round(h.x),Math.round(h.y));c.rotate(h.tilt);
   root.ArcadeRescueHelicopter.draw(c,images.heli,0,0,504*scale,time,aboard?()=>{
    const own=player,k=Math.min(.82,37/(own.h||46))*scale/Stage.HELI;player={...own,x:0,y:0,facing:1,grounded:true,vx:0,respawnProtection:0};c.save();c.scale(k,k);hunter(c);c.restore();player=own;}:null);
   c.restore();
  }
  function blast(c,x,y,radius,age,duration=.9){if(age>0&&age<duration)root.ArcadeImpact.draw(c,{x,y,radius,life:duration-age,duration});}
  function veil(c,color,alpha,x,y,w,h){if(alpha<=.004)return;c.save();c.globalAlpha=alpha;c.fillStyle=color;c.fillRect(x,y,w,h);c.restore();}
  // ── Marcas del jefe: cada una cubre justo lo que va a golpear ──
  function warning(c,s){
   const b=s.boss,k=Math.min(1,b.age/.35),beat=.55+.45*Math.sin(b.age*16),ink=b.rage?'#ff7a4a':'#8ff0f4';
   for(const target of b.targets){
    if(b.phase==='laserWarn'){
     const a=ArcadeSpaceWorld.laserSegment(b,target,b.laserX),long=Math.hypot(a.tx-a.x,a.ty-a.y);c.save();c.translate(a.x,a.y);c.rotate(Math.atan2(a.ty-a.y,a.tx-a.x));
     c.globalAlpha=.22*k;c.fillStyle='#ac86ff';c.fillRect(0,-20,long,40);c.globalAlpha=(.4+.5*beat)*k;c.fillStyle=ink;for(let x=(b.age*220)%24;x<long;x+=24)c.fillRect(Math.round(x),-1,12,2);
     c.fillRect(0,-20,long,1);c.fillRect(0,19,long,1);c.restore();continue;
    }
    const half=b.phase==='lashWarn'?65:40,left=Math.round(target-half),wide=half*2;c.save();
    if(b.phase==='podsWarn'){c.globalAlpha=.13*k;c.fillStyle='#ac86ff';c.fillRect(left,0,wide,FLOOR);c.globalAlpha=.6*k;c.fillStyle=ink;for(let y=(b.age*300)%44;y<FLOOR;y+=44){c.fillRect(target-1,y,3,12);}}
    c.globalAlpha=(.3+.35*beat)*k;c.fillStyle='#ac86ff';c.fillRect(left,FLOOR-3,wide,9);
    c.globalAlpha=k;c.fillStyle=ink;for(const [x,d]of [[left,1],[left+wide,-1]]){c.fillRect(Math.min(x,x+d*14),FLOOR+6,14,3);c.fillRect(d>0?x:x-3,FLOOR-10,3,19);}
    // La cubierta tiembla antes de que salga el tentáculo.
    if(b.phase==='lashWarn')for(let i=0;i<9;i++){const u=(b.age*2.4+i/9)%1;c.globalAlpha=(1-u)*k;c.fillStyle=i%2?'#9b7bd0':'#3d3457';c.fillRect(Math.round(left+8+i*(wide-16)/8),Math.round(FLOOR-4-Math.sin(u*Math.PI)*(12+i%3*8)),4,4);}
    c.restore();
   }
  }
  function hazards(c,s){
   for(const h of s.hazards){
    if(h.type==='tentacle')alienFx(c,0,h.age<.18?0:h.age<.4?1:h.age<.56?2:3,h.x,FLOOR,130,120,true);
    else if(h.type==='laser'){const frame=fxFrames[4+Math.floor(h.age*18)%4],sx=frame[0]+frame[2]*.34,sw=frame[2]*.66;const mouth=ArcadeSpaceWorld.laserSegment(s.boss,h.y,h.aimX);c.save();c.translate(mouth.x,mouth.y);const dx=mouth.tx-mouth.x,dy=mouth.ty-mouth.y;c.rotate(Math.atan2(dy,dx));c.drawImage(images.sovereignFx,sx,frame[1],sw,frame[3],0,-16,Math.hypot(dx,dy),32);c.restore();}
    // La ola está pintada hacia la izquierda: se voltea cuando corre al otro lado.
    else if(h.type==='wave')alienFx(c,2,Math.floor(h.age*12)%4,h.x,h.y,80,60,true,h.vx>0);
    else alienFx(c,3,Math.floor(h.age*10)%2,h.x,h.y,56,65);
   }
   for(const f of s.debris)alienFx(c,3,2+Math.min(1,Math.floor(f.age*3)),f.x,f.y,95,80,true);
  }
  // En las escenas nadie arrastra un golpe, un salto o un gancho a medias.
  function calm(p,s){return{...p,cloak:0,hurt:0,transform:0,respawnProtection:0,jumpTurn:null,jetpack:false,heroFlight:false,slide:0,ram:null,wolfAttack:null,kick:0,claw:0,landing:0,fighterPose:0,fighterImpact:null,rope:null,ladder:null,crouching:false,aim:{x:p.facing||1,y:0},anim:s.time};}

  // ── Escena 1: el haz sube a Vega por detrás de la cubierta y el cazador salta al casco ──
  function arrival(c,s,powers){
   const cam=s.camera.x,cut=Stage.intro(s.intro,s.x,Math.max(0,s.x-320));
   outside(c,s,cam);c.save();c.translate(-Math.round(cam),0);
   shaft(c,s.x,0,540,cut.beam,s.time);rescue(c,cut.heli,s.time,cut.hero.aboard,Stage.HELI);c.restore();
   hull(c,0,cam,0,386);
   room(c,s,0,cam,s.enemies,{still:true});
   if(!cut.hero.aboard){c.save();c.translate(-Math.round(cam),0);hunter(c,powers);c.restore();}
  }
  // ── Escena 2: dos salas y el mamparo que las separa, en un mismo plano ──
  function passage(c,s,powers){
   const t=s.travel,cut=Stage.crossing(t),from=s.travelFrom,seam=Math.round(960*(1-cut.pan)),wide=ArcadeSpaceWorld.widths[from];
   const inside=()=>{c.save();c.globalAlpha=1-cut.dim;hunter(c,powers);c.restore();},rooms=s.crossing||{enemies:[],next:s.enemies};
   for(const [floor,camera,list,x,w]of [[from,wide-seam,rooms.enemies,0,seam],[from+1,-seam,rooms.next,seam,960-seam]]){
    if(w<=0)continue;c.save();c.beginPath();c.rect(x,0,w,540);c.clip();if(floor===0)outside(c,s,camera);else hull(c,floor,camera);
    if(floor===2){c.save();c.translate(-Math.round(camera),0);boss(c,s);c.restore();}
    room(c,s,floor,camera,list,{exit:cut.exit,entry:cut.entry,inExit:floor===s.floor&&inside,inEntry:floor===s.floor&&inside,still:true});c.restore();
   }
  }
  // ── Escena 3: del núcleo al helicóptero sin cortar. La cámara sube con el haz ──
  const ruins=[[4.3,640,150,70],[4.9,250,110,60],[5.6,820,210,80],[6.6,330,180,70],[7.6,250,-250,90],[8.4,880,-330,80],[9.3,160,-190,100],[10,520,-420,80],[10.7,300,-330,110],[11.4,470,-210,90],[11.9,120,-400,100],[12.4,420,-200,130],[12.9,290,-330,110],[13.4,180,-240,140],[13.8,500,-190,120],[14.2,360,-280,170]];
  function escape(c,s,powers){
   const t=s.ending,end=Stage.ending(t,s.exit||player,s.boss.x),cam=Math.round(end.camera.y),low=1-end.power,shake=end.alarm*(1-end.ruin*.6)*(t<Stage.CUES.away?1:.4);
   c.save();c.translate(Math.round(Math.sin(t*41)*1.6*shake),-cam+Math.round(Math.cos(t*37)*1.6*shake));
   if(cam<0){hull(c,0,Stage.HULL.x,DECK-FLOOR);veil(c,'#04050c',.5*low,0,DECK-FLOOR,960,FLOOR-DECK);}
   if(cam>-540){
    hull(c,2,0);bulkhead(c,s,2,0);platforms(c,2,0);airlock(c,140,FLOOR,0);veil(c,'#04050c',.58*low,0,0,960,640);
    veil(c,'#ff2a22',end.alarm*(.07+.07*Math.sin(t*6)),0,0,960,640);
    boss(c,s,t,t>=Stage.CUES.pulse+.05);
   }
   if(end.hatch>0&&images.hatch)c.drawImage(images.hatch,190*Math.min(3,Math.floor(end.hatch*3.99)),0,190,142,HATCH.x-95,DECK,190,142);
   shaft(c,HATCH.x,DECK-FLOOR,FLOOR,end.beam,s.time);
   // Polvo del techo mientras la nave se queda sin energía.
   if(end.alarm>0&&cam>-540)for(let i=0;i<26;i++){const u=(s.time*(.5+i%4*.12)+i*.173)%1;c.fillStyle=i%3?'#6b5f86':'#3b3350';c.globalAlpha=end.alarm*(1-u)*.8;c.fillRect((i*137)%960,Math.round(u*u*430),3+i%2*2,3+i%3);}
   c.globalAlpha=1;for(const [at,x,y,r]of ruins)blast(c,x,y,r,t-at);
   if(end.orb){
    const u=end.orb.go,x=s.boss.x+(player.x-s.boss.x)*u,y=s.boss.y-74+(player.y-30-(s.boss.y-74))*u-90*Math.sin(u*Math.PI),size=62+34*Math.sin(u*Math.PI);
    for(let i=1;i<7;i++){const v=Math.max(0,u-i*.035),k=v*Math.PI;c.globalAlpha=.5*(1-i/7)*end.orb.glow;c.fillStyle='#6bf2fa';c.fillRect(Math.round(s.boss.x+(player.x-s.boss.x)*v)-3,Math.round(s.boss.y-74+(player.y-30-(s.boss.y-74))*v-90*Math.sin(k))-3,6,6);}
    c.globalAlpha=1;ArcadePowerSprites.draw(c,'alien',Math.floor(s.time*9)%4,x,y,size,size,end.orb.glow);
   }
   rescue(c,end.heli,s.time,end.hero.aboard,end.heli.scale);
   if(!end.hero.aboard){hunter(c,powers);charge(c,player,end.charge,s.time);}
   c.restore();
  }
  // El pulso late con el cazador: dos anillos de píxeles que se abren desde el pecho.
  function charge(c,p,k,time){
   if(k<=0)return;c.save();c.globalAlpha=k;
   for(let r=0;r<2;r++){const u=(time*1.4+r/2)%1,reach=12+u*54;c.globalAlpha=k*(1-u);c.fillStyle=r?'#b9fbff':'#4fdbe6';for(let i=0;i<28;i++){const a=i/28*Math.PI*2;c.fillRect(Math.round((p.x+Math.cos(a)*reach)/2)*2,Math.round((p.y-28+Math.sin(a)*reach*.8)/2)*2,3,3);}}
   c.restore();
  }
  function draw(c,s,p,e,powers,profile){ctx=c;player=p;stats=e;mode=s.mode||{};state=s;c.save();c.imageSmoothingEnabled=false;
   const crossing=s.travel>=0,scene=s.intro<INTRO||s.ending>=0||crossing;
   if(scene){
    player=calm(p,s);mode={};
    if(s.ending>=0)escape(c,s,powers);else if(crossing)passage(c,s,powers);else arrival(c,s,powers);
    // La penumbra de la partida entra y sale con la escena, sin salto de brillo.
    const dusk=s.ending>=0?1-s.ending/1.2:crossing?1:(s.intro-INTRO+1.6)/1.6;veil(c,'#060a18',.17*Math.max(0,Math.min(1,dusk)),0,0,960,540);
    c.restore();return;
   }
   if(s.floor===0)outside(c,s,s.camera.x);else hull(c,s.floor,s.camera.x);
   if(s.floor===2){
    // El núcleo respira detrás del Soberano; a media vida se vuelve rojo.
    const pulse=.5+.5*Math.sin(s.time*(s.boss.rage?5:2.2));veil(c,s.boss.rage?'#ff3a2a':'#3ad9e2',(s.boss.rage?.05:.025)*(1+pulse),0,0,960,FLOOR);
   }
   room(c,s,s.floor,s.camera.x,s.enemies,{exit:.88,entry:Math.max(0,1-Math.abs(p.x-140)/110)});
   c.save();c.translate(-Math.round(s.camera.x),0);
   if(s.floor===2){boss(c,s);for(const n of s.enemies)enemy(c,n);if(s.boss.active&&s.ending<0)warning(c,s);}
   fx.marks(c,s);hunter(c,powers);
   ArcadeMissionCombat.draw(c,e,powers,p,{left:s.camera.x,right:s.camera.x+960,top:0,bottom:540});root.ArcadePowerFx?.draw(c,powers,p,e);
   hazards(c,s);
   c.restore();fx.light(c,s,p,e,powers,false);
   if(ArcadeSpaceWorld.atAirlock(s,p)){c.save();c.translate(-Math.round(s.camera.x),0);root.ArcadeKeyPrompt?.draw(c,p,s.time,'ENTRAR');c.restore();}
   c.restore();
  }
  // Lo que va por encima del encuadre: franjas de cine y fundido de la salida.
  function overlay(c,s,p){
   const cut=s.intro<INTRO?Stage.intro(s.intro,s.x):s.ending>=0?Stage.ending(s.ending,s.exit||p,s.boss.x):null;if(!cut)return;c.save();
   if(cut.dark>0){c.globalAlpha=cut.dark;c.fillStyle='#05080d';c.fillRect(0,0,960,540);c.globalAlpha=1;}
   const k=cut.bars,top=Math.round(46*k),bottom=Math.round(58*k);c.fillStyle='#05080d';c.fillRect(0,0,960,top);c.fillRect(0,540-bottom,960,bottom);
   if(cut.hint&&k>.9){c.fillStyle='#9fb4c4';c.font='10px monospace';c.textAlign='center';c.fillText('Espacio · Saltar la escena',480,540-Math.round(bottom/2)+3);}
   c.restore();
  }
  // La primera vez que se pinta una hoja grande cuesta un tirón: se hace durante la carga.
  function warm(c,s,p,e,forms,powers){
   c.save();c.globalAlpha=.004;
   for(const img of Object.values(images))if(img?.width)c.drawImage(img,0,0,img.width,img.height,0,0,96,96);
   for(const f of [...bossFrames,...attackFrames,...fury.base,...fury.attack,spent])c.drawImage(f.image,0,0,48,48);
   for(const form of forms)for(const vx of [0,120])draw(c,{...s,intro:INTRO,ending:-1,travel:-1},{...p,form,vx,x:300,y:FLOOR,grounded:true},e,powers,{});
   c.restore();
  }
  return{draw,overlay,warm};
 }
 root.ArcadeSpaceRenderer={create,paths};
})(window);
