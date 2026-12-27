(function(root){
 'use strict';const Dano=typeof module!=='undefined'&&module.exports?require('./dano.js'):root.ArcadeDamage;
  const Grenades=typeof module!=='undefined'&&module.exports?require('./grenades'):root.ArcadeGrenades;
 const Prize=typeof module!=='undefined'&&module.exports?require('./arsenal-prize'):root.ArcadeArsenalPrize;
 const Gold=typeof module!=='undefined'&&module.exports?require('./arsenal-key'):root.ArcadeGoldenKey;
 const common=typeof module!=='undefined'&&module.exports,A=common?require('./arsenal'):root.ArcadeArsenal,R=common?require('./road-war'):root.ArcadeRoadWar;
 const turn=(common?require('./physics'):root.ArcadePhysics).jumpTurn;
 const Abyss=common?require('./sea-abyss'):root.ArcadeSeaAbyss,WIDTH=Abyss.WIDTH,HEIGHT=3200,FLOOR=436,clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),finite=(v,f)=>Number.isFinite(v)?v:f;
 const reef=common?require('./sea-reef'):root.ArcadeSeaReef,seabed=reef.seabed;
 const swim=common?require('./sea-sprites'):root.ArcadeSeaSprites;
 const forms=common?require('./advanced-forms'):root.ArcadeAdvancedForms;
 const Stage=common?require('./sea-stage'):root.ArcadeSeaStage,Walk=common?require('./soldier-animation'):root.ArcadeSoldierAnimation,Zombie=common?require('./zombie-form'):root.ArcadeZombieForm;
 const {INTRO,SEAL,AIRLOCK,ENDING}=Stage,STARS=4,HOSTILES=87,INSIDE=5;
 // Aguante de la tropa y del Capitán en esta misión; la primera evaluación la encontró demasiado fácil.
 const TOUGH=1.25,CAPTAIN=215;
 // Panel de balance (balance.js): velocidad y cadencia de enemigos y jefe.
 const tune=(id,fallback=1)=>root.ArcadeBalance?.get?.(id)??fallback;
 function camera(x,y,inside){
  return {x:inside?0:Math.round(clamp(x-340,0,WIDTH-960)),y:inside?0:Math.round(clamp(y-280,0,HEIGHT-540))};
 }
 const stations=[{x:2500,y:1100},{x:5400,y:1710},{x:8600,y:2330},{x:13720,y:2790},{x:16300,y:2770},{x:180,y:FLOOR,inside:true}];
 function create(saved={},difficulty=1,bossDifficulty=difficulty){const complete=!!saved.complete,ending=complete?ENDING:saved.ending?0:-1,inside=!!saved.inside||ending>=0;
  const sharks=[1900,4100,7100,9900,11700,13300,17100].map((x,i)=>({id:'shark-'+i,kind:'sea',type:'shark',x,y:seabed(x)-190,homeX:x,homeY:seabed(x)-190,w:138,h:58,hp:(8+i)*difficulty*TOUGH,maxHp:(8+i)*difficulty*TOUGH,age:0,shot:2,hit:0,deadAge:0,frozen:0,sticky:0,phase:'swim',phaseAge:0})).filter(n=>!(saved.awarded||[]).includes(n.id));
  const x=clamp(finite(saved.x,180),60,WIDTH-70),requestedY=clamp(finite(saved.y,300),80,HEIGHT-70);
  const y=inside?requestedY:reef.freeY(x,Math.min(requestedY,seabed(x)-35),44,46);
  const squid=[[3100,-310],[5000,-285],[5910,-310],[6220,-515],[6980,-240],[8750,-370],[11300,-300],[12500,-420],[14300,-250],[15600,-380],[16700,-300]].map(([x,depth],i)=>{
   const y=seabed(x)+depth,hp=5*difficulty*TOUGH;
   return {id:'squid-'+i,kind:'sea',type:'squid',x,y,homeX:x,homeY:y,w:88,h:40,hp,maxHp:hp,age:i*.57,stroke:i,hit:0,deadAge:0,frozen:0,sticky:0,facing:-1};
  }).filter(n=>!(saved.awarded||[]).includes(n.id));
  const state={time:0,elapsed:Math.max(0,finite(saved.elapsed,0)),intro:saved.started||inside?INTRO:0,inside,airlock:-1,ending,complete,difficulty,bossDifficulty,checkpoint:clamp(saved.route!==2&&saved.checkpoint===3?INSIDE:Math.floor(finite(saved.checkpoint,-1)),-1,INSIDE),fall:-1,ink:[],waves:[],steam:[],alarm:0,salvo:0,x,y,camera:camera(x,y,inside),
   bullets:[],effects:[],hazards:[],grenades:[],events:[],pools:[],robotFlashUntil:[0,0],shotWait:0,meleeWait:0,fighterContact:null,flash:0,hitWait:2,supplyAge:0,awarded:new Set(saved.awarded||[]),taken:new Set(saved.taken||[]),stars:new Set(saved.stars||[]),
   enemies:Array.from({length:69},(_,i)=>{const x=i<42?650+i*247:11250+(i-42)*262,y=i<42?260+i*58+(i%3)*115:2520+(i%4)*122,type=i%4===3?'sub':'diver';return{grenadier:type==='diver'&&(i%6===0||i%6===2),id:'sea-'+i,kind:'sea',type,x,y,homeX:x,homeY:y,w:type==='sub'?120:64,h:type==='sub'?55:48,hp:(type==='sub'?10:4)*difficulty*TOUGH,maxHp:(type==='sub'?10:4)*difficulty*TOUGH,shot:1.8,hit:0,age:i*.4,deadAge:0,frozen:0,sticky:0};}).filter(n=>!(saved.awarded||[]).includes(n.id)).concat(sharks,squid),
   mines:Array.from({length:52},(_,i)=>({id:'mine-'+i,x:i<30?950+i*335:11150+(i-30)*318,y:i<30?370+i*74:2480+(i*7%5)*108,active:true,fuse:-1})),
   pickups:Array.from({length:40},(_,i)=>({id:'sea-item-'+i,x:i<24?850+i*430:11180+(i-24)*440,y:i<24?450+i*98:2700+(i%3)*110,type:i<24&&i%5===4?'star':i%3===0?'health':'ammo',slot:[3,5,6,4,9][i%5]})),
   boss:{id:'captain',kind:'sea',x:760,y:FLOOR,w:74,h:116,hp:ending>=0?0:CAPTAIN*bossDifficulty,maxHp:CAPTAIN*bossDifficulty,active:inside,phase:'arrival',age:0,volleys:0,count:0,shot:0,facing:-1,hit:0,frozen:0,sticky:0,targets:[]}};
  for(const n of state.enemies){
   const patrol=n.type==='diver'||n.type==='sub';
   const dx=patrol?65:0,dy=patrol?35:0;
   n.y=reef.freeY(n.x,n.y+dy,n.w*.5+dx,n.h+2*dy)-dy;n.homeY=n.y;
  }
  for(const m of state.mines)m.y=reef.freeY(m.x,m.y+24,24,48)-24;
  for(const item of state.pickups)item.y=reef.freeY(item.x,item.y+18,18,36)-18;
  return state;
 }
 function emit(s,type,data={}){s.events.push({type,...data});}
 function fx(s,x,y,color='blast',size=40){
  // Bajo el agua una explosión es una burbuja: tarda más y sube. Cada una se oye.
  const deep=color==='blast'&&!s.inside,life=deep?1.7:color==='cloud'?1.3:color==='blast'?.7:.5;
  s.effects.push({x,y,color:deep?'burst':color,size,life,max:life,seed:(s.fxSeed=(s.fxSeed||0)+1)});
  if(color==='blast')emit(s,'boom',{x,y,size});
 }
 function hurt(s,p,e,amount=Dano.foe.diver,sourceX=null){if(p.respawnProtection>0||s.hitWait>0||e.invincible>0||e.developerInvulnerable||e.dead||p.transform>0||s.ending>=0||s.airlock>=0||s.fall>=0)return false;if(p.shield>0)p.shield--;else e.hp=Math.max(0,e.hp-Math.max(1,Math.round(amount*(e.combatDamage||1)/(p.form==='zombie'||p.form==='tank'?2:1))));s.hitWait=e.hitProtection??1.2;p.hurt=.3;p.hitDirection=sourceX===null?0:p.x<sourceX?-1:1;emit(s,'hurt');if(e.hp<=0)e.dead=true;return true;}
 function damage(n,amount){if(n.hp<=0||!(amount>0))return;n.hp=Math.max(0,n.hp-amount);n.hit=.18;}
 function aim(p,input){return A.aimDirection({...input,up:false,down:false,aimUp:input.aimUp&&!input.up,aimDown:input.aimDown&&!input.down},p.facing||1);}
 function targets(s){return s.inside?(s.boss.active&&s.boss.phase!=='arrival'?[s.boss]:[]):s.enemies;}
 function blast(s,b){fx(s,b.x,b.y,b.plasma?'plasma':'blast',b.superCannon?100:70);if(!b.plasma)for(const m of s.inside?[]:s.mines)if(m.active&&m.fuse<0&&Math.hypot(m.x-b.x,m.y-b.y)<130)m.fuse=.1;for(const n of targets(s))if(n.hp>0&&Math.hypot(n.x-b.x,n.y-n.h*.5-b.y)<(b.radius||(b.superCannon?120:85))+n.w*.5){damage(n,b.stuck?.n===n?Prize.carried(b):b.damage||3);if(b.plasma)n.sticky=4;}if(b.plasma)s.pools.push({x:b.x,y:s.inside?FLOOR:Math.min(seabed(b.x),b.y+55),life:4.5});}
 function weaponOrigin(s,p){
  if(!s.inside)return swim.muzzle(p);
  if(p.form==='zombie')return Zombie.castOrigin(p);
  if(p.form==='tank')return turn.point(p,forms.tankMouth(p));
  return turn.point(p,{x:p.x+p.aim.x*35,y:p.y-32+p.aim.y*20});
 }
 // Lo que leen la retícula, su barra de recarga y las poses a pie (combat-hud.js, mission-kit.js).
 function reload(e,seconds){e.shotSerial=(e.shotSerial||0)+1;e.weaponAction={slot:e.inventory?.selected,age:0,duration:seconds,sea:true};}
 function cast(p,action){p.zombieAction=action;p.zombiePose=action==='plasma'?.45:.28;p.castAim={...p.aim};p.castFacing=p.facing;}
 function fighterAttack(s,p,e,input){
  if(s.fighterContact!==null&&s.time>=s.fighterContact){
   s.fighterContact=null;
   const move=forms.fighterMove(p);
   const socket=(x,y)=>s.inside?turn.point(p,{x:p.x+p.facing*x,y:p.y+y}):swim.point(p,x,y);
   if(forms.connectFighter(p,targets(s),damage,{point:socket,start:[5,s.inside?-31:0],
      tip:s.inside?move.deck:move.water,boss:n=>n===s.boss})){
    s.meleeWait+=p.fighterFreeze;emit(s,'attack',{sound:p.fighterKick?'kick':'punch'});
   }
  }
  if(!(input.fire||input.fireHeld||input.kick)||s.meleeWait>0)return;
  const rate=p.rateBonus||1,move=forms.startFighterStrike(p,input.kick,rate);
  s.meleeWait=move.duration/rate;reload(e,s.meleeWait);s.fighterContact=s.time+move.contact/rate;
  emit(s,'attack',{sound:'fistSwing'});
 }
 function attack(s,p,e,input){
  if(p.form!=='fighter'||p.transform>0||p.hurt>.15)s.fighterContact=null;
  if(p.transform>0||p.hurt>.15)return;const fire=input.fire||input.fireHeld||p.form==='tank'&&input.kick;const rawAim=aim(p,input);
  const followPitch=!s.inside&&!input.aimVector&&!input.aimLeft&&!input.aimRight&&rawAim.y===0;
  p.aim=followPitch?swim.forwardAim(p):rawAim;
  if(p.form==='fighter'){fighterAttack(s,p,e,input);return;}
  const origin=weaponOrigin(s,p);
  if(p.form==='wolf'){
   if((fire||input.kick)&&s.meleeWait<=0){s.meleeWait=.45;reload(e,.45);s.flash=.25;if(s.inside)p.wolfAttack={kind:input.kick?'kick':'claw',stage:p.wolfStage=(p.wolfStage||0)%3+1,age:0,duration:.4,facing:p.facing};fx(s,s.inside?p.x+p.facing*48:origin.x,s.inside?p.y-30:origin.y,'claw',65);for(const n of targets(s))if(n.hp>0&&(n.x-p.x)*p.facing>-n.w/2&&Math.abs(n.x-p.x)<120+n.w/2&&Math.abs(n.y-p.y)<85)damage(n,4*(p.damageBonus||1));emit(s,'attack',{sound:'claw'});}return;
  }
  if(p.form==='zombie'){
   if(input.kick&&s.meleeWait<=0){s.meleeWait=.85;cast(p,'plasma');s.bullets.push({...weaponOrigin(s,p),vx:p.aim.x*380,vy:p.aim.y*380,damage:1.5*(p.damageBonus||1),plasma:true,life:2.5,enemy:false});s.flash=.35;emit(s,'attack');}
   if(fire&&s.shotWait<=0){s.shotWait=.72;reload(e,.72);cast(p,'ray');const origin=weaponOrigin(s,p);let end={x:origin.x+p.aim.x*460,y:origin.y+p.aim.y*460},best=null,bestDistance=Infinity;for(const n of targets(s))if(n.hp>0&&R.swept(end,n,origin.x,origin.y)){const d=Math.hypot(n.x-origin.x,n.y-n.h/2-origin.y);if(d<bestDistance){best=n;bestDistance=d;}}if(best){damage(best,2*(p.damageBonus||1));end={x:best.x,y:best.y-best.h/2};}s.effects.push({...origin,tx:end.x,ty:end.y,swimFacing:s.inside?0:p.facing,turning:s.inside&&!!p.jumpTurn,fixedTarget:!!best,color:'ray',life:.2,max:.2});s.flash=.2;emit(s,'attack');}return;
  }
  if(!fire||s.shotWait>0)return;const shot=p.form==='robot'?A.fireRobot(e,p):A.fire(e.inventory,p);if(!shot)return;s.shotWait=shot.weapon.rate/(p.rateBonus||1);reload(e,s.shotWait);s.flash=.2;if(!s.inside&&!shot.weapon.range&&p.form!=='hero')fx(s,origin.x,origin.y,'cloud',p.form==='tank'?34:16);emit(s,'attack',{slot:p.form==='robot'||p.form==='soldier'?e.inventory.selected:null});
  if(shot.weapon.range){for(const n of targets(s))if(n.hp>0&&Math.abs(n.x-p.x)<shot.weapon.range+n.w/2&&Math.abs(n.y-p.y)<75&&(n.x-p.x)*p.facing>-n.w/2)damage(n,shot.weapon.damage*(p.meleeBonus||p.damageBonus||1));fx(s,p.x+p.facing*40,p.y-25,'claw',40);}
  for(const b of shot.bullets){
   if(!s.inside){
    if(p.form==='robot')s.robotFlashUntil[b.robotArm]=s.time+.065;
    // Horizontal grenade throws retain their upward impulse through level pitch.
    if(b.slot===9&&followPitch&&p.aim.y!==0)b.vy-=150;
    b.gravity=0;b.vx*=.82;b.vy*=.82;b.life=2.7;
   }
   // A bordo cada arma dispara desde su cañón, como en tierra (arsenal.js).
   if(!s.inside&&p.form!=='robot'&&p.form!=='hero'){const start=p.form==='tank'?swim.muzzle(p):origin;b.x=start.x;b.y=start.y;}
   s.bullets.push(b);
  }
 }
 function shotAt(s,n,p,speed=235,angle=0){speed*=tune('enemies.bullet');const x=n.x+(n.facing||-1)*35,y=n.y-n.h*.62,a=Math.atan2(p.y-28-y,p.x-x)+angle;s.bullets.push({x,y,vx:Math.cos(a)*speed,vy:Math.sin(a)*speed,enemy:true,damage:n.type==='sub'?Dano.foe.torpedo:Dano.foe.diver,life:n.type==='sub'?5:4,age:0,type:n.type==='sub'?'torpedo':'red',homing:n.type==='sub'?.75:0});if(n.type==='sub')fx(s,x,y,'cloud',26);}
 // Each strip has eight cels, registered at the captain's boots. Combat and drawing
 // use the same cel and sockets when a round or grenade leaves his hands.
 const captainTiming={grenadeWind:.80,grenadeFollow:.54,chargeWind:.56,charge:.49,missileWind:1.05};
 // Salto: carga, vuelo y peso al caer. Barrido: giro de la ametralladora. FALL: lo que tarda en caer.
 const LEAP={warn:.62,air:.64,high:176,land:.5},SWEEP=1.35,FALL=3.7;
 // La caída va por golpes, no a ritmo fijo: suelta el arma, aguanta de rodillas, gatea y se desploma.
 const FALL_CUES=[.35,.75,1.25,1.8,2.35,2.75,3.1];
 const fallFrame=a=>FALL_CUES.filter(t=>a>=t).length;
 const captainMuzzles=[[59,33],[58,55],[58,64],[66,60],[65,61],[64,68],[69,59],[65,59]];
 const stripFrame=(age,duration,count)=>clamp(Math.floor(age/duration*count),0,count-1);
 function captainPose(b,ending=-1){
  const t=captainTiming,a=b.age;
  if(ending>=0)return {row:5,frame:7};
  if(b.phase==='dying')return {row:5,frame:fallFrame(a)};
  switch(b.phase){
   case 'gunWarn':return {row:1,frame:stripFrame(a,.55,4)};
   case 'sweepWarn':return {row:1,frame:stripFrame(a,.8,4)};
   case 'gun':return {row:1,frame:4+stripFrame(.24-b.shot,.24,4)};
   case 'sweep':return {row:1,frame:4+stripFrame(.09-b.shot,.09,4)};
   case 'leapWarn':return {row:3,frame:stripFrame(a,LEAP.warn,4)};
   case 'leap':return {row:3,frame:a<LEAP.air*.3?4:a<LEAP.air*.8?5:6};
   case 'land':return {row:3,frame:a<.16?3:a<.32?2:1};
   case 'grenadeWarn':return {row:2,frame:stripFrame(a,t.grenadeWind,5)};
   case 'grenade':return {row:2,frame:5+stripFrame(a,t.grenadeFollow,3)};
   case 'dashWarn':return {row:3,frame:stripFrame(a,t.chargeWind,4)};
   case 'dash':return {row:3,frame:4+stripFrame(a,t.charge,4)};
   case 'missileWarn':return {row:4,frame:stripFrame(a,t.missileWind,5)};
   case 'missile':return {row:4,frame:5+stripFrame(a,.46,3)};
   case 'recover':if(b.stride>0)return {row:3,frame:4+Math.floor(b.stride*8)%4};
   default:return {row:0,frame:Math.floor(a*8)%8};
  }
 }
 function captainSocket(b,kind){
  // Local offsets in screen pixels, forward from the boots and up from the floor.
  const offsets=kind==='release'?[68,84]:kind==='launcher'?[48,115]:captainMuzzles[captainPose(b).frame];
  return {x:b.x+b.facing*offsets[0],y:b.y-offsets[1]};
 }
 // Qué viene y cómo se esquiva; sale en la línea de contexto.
 const WARNINGS={gunWarn:'¡AMETRALLADORA! Salta la ráfaga',missileWarn:'¡MISILES! Sal de las marcas rojas',grenadeWarn:'¡GRANADA ELÉCTRICA! Aléjate del círculo',dashWarn:'¡EMBESTIDA! Salta por encima del Capitán',leapWarn:'¡SALTO! Aléjate y salta las dos ondas',sweepWarn:'¡BARRIDO! Pégate al Capitán o salta'};
 function beginCaptainPhase(b,phase){b.phase=phase;b.age=0;b.shot=0;}
 function chooseCaptainAttack(b,p){
  b.facing=Math.sign(p.x-b.x)||b.facing;
  const gap=Math.abs(p.x-b.x),turnOf=b.count++;
  // Cada cuarto ataque salta sobre el cazador; furioso, también barre la sala con la ametralladora.
  if(turnOf%4===3){b.fromX=b.x;b.targetX=clamp(p.x,70,890);beginCaptainPhase(b,'leapWarn');return;}
  if(b.rage&&turnOf%4===1&&gap>150){beginCaptainPhase(b,'sweepWarn');return;}
  if(p.y<b.y-100&&gap<355){b.targets=[p.x];beginCaptainPhase(b,'missileWarn');return;}
  if(gap<=155){beginCaptainPhase(b,'dashWarn');return;}
  if(gap<=355){b.targetX=clamp(p.x,60,900);beginCaptainPhase(b,'grenadeWarn');return;}
  // Distant opponents draw gunfire first. Repeated sustained volleys call in a salvo.
  if(b.volleys>=2){b.volleys=0;b.targets=[clamp(p.x,60,900),clamp(p.x+(p.x<480?124:-124),60,900)];if(b.rage)b.targets.push(clamp(p.x+(p.x<480?248:-248),60,900));beginCaptainPhase(b,'missileWarn');}
  else beginCaptainPhase(b,'gunWarn');
 }
 function lobGrenade(s,b){
  const hand=captainSocket(b,'release'),dx=b.targetX-hand.x;
  s.hazards.push({stage:'flight',age:0,x:hand.x,y:hand.y,fromX:hand.x,fromY:hand.y,targetX:b.targetX,
   flight:.64+Math.abs(dx)/850,rise:44+Math.abs(dx)*.13,radius:76});
  emit(s,'captainSound',{sound:'grenade'});
 }
 function updateElectricGrenades(s,p,e,dt){
  for(const h of s.hazards){
   h.age+=dt;
   if(h.stage==='flight'){
    const u=Math.min(1,h.age/h.flight);
    h.x=h.fromX+(h.targetX-h.fromX)*u;
    h.y=h.fromY+(FLOOR-8-h.fromY)*u-4*h.rise*u*(1-u);
    if(u===1){h.age-=h.flight;h.stage='fuse';}
   }else if(h.stage==='fuse'){
    if(h.age>=.38){h.age-=.38;h.stage='electric';emit(s,'captainSound',{sound:'plasma'});}
   }
   if(h.stage==='electric'&&h.age<1.15&&Math.hypot((p.x-h.x)/h.radius,(FLOOR-p.y)/43)<=1)hurt(s,p,e,Dano.foe.captainElectric,h.x);
  }
  s.hazards=s.hazards.filter(h=>h.stage!=='electric'||h.age<1.15);
 }
 function updateBoss(s,p,e,dt){
  const b=s.boss,t=captainTiming;
  if(!b.active||b.hp<=0)return;
  b.hit=Math.max(0,b.hit-dt);b.frozen=Math.max(0,b.frozen-dt);
  if(b.sticky>0){b.sticky-=dt;damage(b,dt*.7);dt*=.6;}
  if(b.hp<=0||b.frozen>0)return;
  // A media vida el casco empieza a ceder y el Capitán descansa menos.
  if(!b.rage&&b.hp<=b.maxHp/2){b.rage=true;emit(s,'rage');e.hp=Math.min(e.maxHp,e.hp+Dano.heal.feast);emit(s,'pickup',{text:'Botiquín de la cámara · +'+Dano.heal.feast+' de vida'});}
  b.age+=dt;const before=b.phase;if(b.phase!=='recover')b.stride=0;
  switch(b.phase){
   case 'arrival':case 'recover':
    if(!(p.cloak>0)&&b.age>=(b.phase==='arrival'?1.45:(b.rage?.42:.70)*tune('bosses.reload')))chooseCaptainAttack(b,p);
    else if(b.phase==='recover'&&!(p.cloak>0)){
     // Entre ataques no espera quieto: camina hasta su distancia de tiro.
     const gap=p.x-b.x,side=Math.sign(gap)||1,want=clamp(p.x-side*385,70,890)-b.x;
     if(Math.abs(want)>24&&Math.abs(gap)>430){b.facing=side;b.x+=Math.sign(want)*Math.min(Math.abs(want),(b.rage?230:170)*tune('bosses.speed')*dt);b.stride=(b.stride||0)+dt*1.5;}else b.stride=0;
    }
    break;
   case 'sweepWarn':if(b.age>=.8)beginCaptainPhase(b,'sweep');break;
   case 'sweep':{
    // Arranca a ras de suelo y sube: de cerca pasa por encima, de lejos hay que saltar la primera parte.
    b.shot-=dt;if(b.shot<=0){b.shot=.09;const u=b.age/SWEEP,a=-.05+.62*u*u,m=captainSocket(b,'muzzle'),v=430*tune('enemies.bullet');s.bullets.push({...m,vx:b.facing*Math.cos(a)*v,vy:-Math.sin(a)*v+34*(1-u),enemy:true,damage:Dano.foe.captainSweep,life:3,type:'red'});if((b.shells=(b.shells||0)+1)%2)emit(s,'captainSound',{sound:'rifle'});}
    if(b.age>=SWEEP)beginCaptainPhase(b,'recover');break;
   }
   case 'leapWarn':if(b.age>=LEAP.warn){b.fromX=b.x;beginCaptainPhase(b,'leap');emit(s,'captainSound',{sound:'jump'});}break;
   case 'leap':{
    const u=Math.min(1,b.age/LEAP.air);b.x=b.fromX+(b.targetX-b.fromX)*u;b.y=FLOOR-LEAP.high*4*u*(1-u);
    if(u===1){b.y=FLOOR;beginCaptainPhase(b,'land');for(const dir of [-1,1])s.waves.push({x:b.x+dir*40,dir,age:0});emit(s,'captainLand',{x:b.x});if(Math.abs(p.x-b.x)<66&&p.y>FLOOR-60)hurt(s,p,e,Dano.foe.captainLand,b.x);}
    break;
   }
   case 'land':if(b.age>=LEAP.land)beginCaptainPhase(b,'recover');break;
   case 'gunWarn':
    if(p.cloak>0){beginCaptainPhase(b,'recover');break;}
    if(b.age>=.55){b.volleys++;beginCaptainPhase(b,'gun');}
    break;
   case 'gun':{
    const dx=(p.x-b.x)*b.facing;
    if(p.cloak>0||b.age>=1.50||dx<120){beginCaptainPhase(b,'recover');break;}
    b.shot-=dt;
    if(b.shot<=0){
     b.shot=.24;
     const muzzle=captainSocket(b,'muzzle'),slope=clamp((p.y-26-muzzle.y)/Math.max(1,(p.x-muzzle.x)*b.facing),-.42,.42);
     const speed=365*tune('enemies.bullet')/Math.hypot(1,slope);
     s.bullets.push({...muzzle,vx:b.facing*speed,vy:speed*slope,enemy:true,damage:Dano.foe.captainShot,life:3,type:'red'});
     emit(s,'captainSound',{sound:'rifle'});
    }break;
   }
   case 'grenadeWarn':
    if(b.age>=t.grenadeWind){beginCaptainPhase(b,'grenade');lobGrenade(s,b);}
    break;
   case 'grenade':
    if(b.age>=t.grenadeFollow)beginCaptainPhase(b,'recover');
    break;
   case 'dashWarn':
    if(b.age>=t.chargeWind){beginCaptainPhase(b,'dash');emit(s,'captainSound',{sound:'land'});}
    break;
   case 'dash':{
    const oldX=b.x;
    // Accelerate into contact and brake on the leading foot.
    const ease=x=>.5-.5*Math.cos(Math.PI*clamp(x,0,1));
    b.x=clamp(b.x+b.facing*184*tune('bosses.speed')*(ease(b.age/t.charge)-ease((b.age-dt)/t.charge)),52,908);
    if(p.x>=Math.min(oldX,b.x)-43&&p.x<=Math.max(oldX,b.x)+43&&Math.abs(p.y-b.y)<55)hurt(s,p,e,Dano.foe.captainRush,oldX);
    if(b.age>=t.charge)beginCaptainPhase(b,'recover');
    break;
   }
   case 'missileWarn':
    if(b.age>=t.missileWind){
     beginCaptainPhase(b,'missile');
     const tube=captainSocket(b,'launcher');
     // The exhaust leaves the room overhead before the marked salvo descends.
     s.bullets.push({...tube,vx:b.facing*300,vy:-465,life:.7,enemy:true,visualOnly:true,type:'missile'});
     emit(s,'captainSound',{sound:'rocket'});
    }break;
   case 'missile':
    if(b.age>=.46){
     for(const x of b.targets)s.bullets.push({x,y:62,vx:0,vy:410,life:1.1,enemy:true,damage:Dano.foe.captainMissile,type:'missile'});
     beginCaptainPhase(b,'recover');
    }break;
  }
  if(b.phase!==before&&WARNINGS[b.phase])emit(s,'warning',{text:WARNINGS[b.phase]});
 }
 // Ondas del salto: corren por la cubierta en los dos sentidos y se saltan.
 function updateWaves(s,p,e,dt){
  for(const w of s.waves){w.age+=dt;w.x+=w.dir*350*tune('bosses.speed')*dt;if(Math.abs(p.x-w.x)<24&&p.y>FLOOR-30)hurt(s,p,e,Dano.foe.captainWave,w.x-w.dir*20);}
  s.waves=s.waves.filter(w=>w.x>-40&&w.x<1000&&w.age<2.4);
 }
 // Con el casco cediendo revientan las tuberías del techo: gotean, avisan y sueltan vapor.
 const PIPES=[150,372,588,806],STEAM={warn:1.05,blow:1.1};
 function updateSteam(s,p,e,dt){
  if(s.boss.rage&&s.boss.hp>0){s.steamWait=(s.steamWait??2.2)-dt;if(s.steamWait<=0){s.steamWait=4.6*tune('bosses.reload');const near=PIPES.slice().sort((a,b)=>Math.abs(a-p.x)-Math.abs(b-p.x));s.steam.push({x:near[0],age:0},{x:near[2],age:0});emit(s,'captainSound',{sound:'steelTear'});}}
  for(const h of s.steam){const before=h.age;h.age+=dt;if(before<STEAM.warn&&h.age>=STEAM.warn)emit(s,'steam',{x:h.x});if(h.age>STEAM.warn+.08&&h.age<STEAM.warn+STEAM.blow-.15&&Math.abs(p.x-h.x)<30)hurt(s,p,e,Dano.foe.steam,h.x+(p.x<h.x?1:-1));}
  s.steam=s.steam.filter(h=>h.age<STEAM.warn+STEAM.blow);
 }
 // El Capitán cae a la vista de todos antes de que empiece la salida.
 const BLASTS=[[.2,-18,62,60],[.8,20,86,48],[1.35,-30,40,54],[2.05,22,78,120],[2.7,-8,30,50]];
 function updateFall(s,p,dt){
  const b=s.boss,before=s.fall;s.fall+=dt;b.age=s.fall;b.hit=Math.max(0,b.hit-dt);
  for(const [at,x,y,size]of BLASTS)if(before<at&&s.fall>=at){fx(s,b.x-b.facing*x,FLOOR-y,'blast',size);b.hit=.16;}
  if(before<2.05){const nx=b.x-b.facing*34*dt;if(nx>150&&nx<810)b.x=nx;}
  if(s.fall<FALL||!p.grounded)return;
  turn.reset(p);s.fall=-1;s.ending=0;s.exit={x:p.x,facing:p.facing||1,form:p.form};p.wolfAttack=null;s.effects=[];emit(s,'ending');
 }
 function enter(s,p){s.inside=true;s.airlock=-1;s.checkpoint=INSIDE;s.ink=[];s.waves=[];s.steam=[];s.bullets=[];s.hazards=[];s.grenades=[];s.pools=[];p.x=180;p.y=FLOOR;p.vy=0;p.vx=0;p.jumps=0;p.grounded=true;p.submersible=false;p.swimming=false;p.swimPitch=0;s.boss.active=true;s.boss.phase='arrival';s.boss.age=0;s.camera={x:0,y:0};s.hitWait=3;p.facing=1;p.landing=0;emit(s,'checkpoint',{text:'CHECK POINT · Cámara del capitán'});}
 function collect(s,p,e){for(const item of s.pickups){if(s.inside||s.taken.has(item.id)||Math.hypot(item.x-p.x,item.y-p.y)>65)continue;s.taken.add(item.id);if(item.type==='star'){s.stars.add(item.id);emit(s,'points',{amount:350,text:'Estrella submarina'});}else if(item.type==='health'){e.hp=Math.min(e.maxHp,e.hp+Dano.heal.big);emit(s,'pickup',{text:'Botiquín · +'+Dano.heal.big+' de vida'});}else{const got=A.grantAmmo(e.inventory,item.slot,A.weapons[item.slot].ammo||36);emit(s,'pickup',{text:'Suministros · '+A.weapons[got].name});}}}
 function update(s,p,e,input,dt){dt=clamp(dt,0,.05);s.events=[];if(e.dead)return s.events;s.time+=dt;p.anim=(p.anim||0)+dt;
  if(!s.inside){const moving=input.up||input.down||input.left||input.right;
   p.swimCycle=((p.swimCycle||0)+dt*(moving?(input.run?1.85:1.4):.9))%1;
  }
  for(const f of s.effects)f.life-=dt;s.ink=s.ink.filter(k=>(k.life-=dt)>0);s.effects=s.effects.filter(f=>f.life>0).slice(-90);
  if(s.ending>=0){s.boss.hit=Math.max(0,s.boss.hit-dt);s.ending+=dt;
   const out=s.exit??={x:p.x,facing:p.facing||1,form:p.form},step={...Stage.ending(s.ending,out).hero,grounded:true,walkCycle:out.walkCycle||0};Walk.advanceWalk(step,dt);out.walkCycle=step.walkCycle;
   if(s.ending>=ENDING&&!s.complete){s.complete=true;emit(s,'complete');}return s.events;}
  if(s.intro<INTRO){s.intro=Math.min(INTRO,s.intro+dt);return s.events;}
  s.elapsed+=dt;
  if(s.airlock>=0){
   // La esclusa sigue corriendo dentro: el cambio de escenario ocurre con el iris cerrado.
   const at=s.airlock+=dt;p.swimPitch=(p.swimPitch||0)*Math.exp(-dt*6);
   if(!s.inside&&at>=SEAL){enter(s,p);s.airlock=at;}
   if(at>=AIRLOCK){s.airlock=-1;s.hitWait=3;emit(s,'boss');}
   return s.events;
  }
  for(const k of ['shotWait','meleeWait','flash','hitWait'])s[k]=Math.max(0,s[k]-dt);e.invincible=Math.max(0,e.invincible-dt);p.hurt=Math.max(0,(p.hurt||0)-dt);A.tickRobot(e,dt);
  if(e.weaponAction?.sea)e.weaponAction.age+=dt;e.cooldown=Math.max(s.shotWait,p.form==='wolf'||p.form==='fighter'?s.meleeWait:0);
  const dx=(input.right?1:0)-(input.left?1:0),dy=(input.down?1:0)-(input.up?1:0),speed=(input.run?250:165)*(p.speedBonus||1)*(p.form==='tank'?1.1:1)*(!s.inside&&inInk(s,p)?.55:1);if(dx)p.facing=dx;
  // Con el mouse o el stick derecho el cuerpo mira a donde apunta, también al retroceder.
  if(input.aimVector&&Math.abs(input.aimVector.x)>.05)p.facing=Math.sign(input.aimVector.x);
  p.vx=dx*speed;p.submersible=!s.inside&&p.form==='tank';p.swimming=!s.inside;p.crouching=s.inside&&input.down&&p.grounded;
  if(s.inside){if(!p.jumps||p.grounded)turn.reset(p);p.x=clamp(p.x+dx*speed*dt,60,900);if(input.jumpPressed&&p.jumps<(p.maxJumps||2)){turn.press(p);p.vy=-390;p.jumps++;p.grounded=false;}p.vy=(p.vy||0)+850*dt;p.y=Math.min(FLOOR,p.y+p.vy*dt);if(p.y===FLOOR){if(!p.grounded&&p.vy>210)p.landing=.24;p.grounded=true;p.vy=0;p.jumps=0;}turn.advance(p,dt);
   p.landing=Math.max(0,(p.landing||0)-dt);p.sprinting=p.form==='wolf'&&!!input.run&&!!dx&&p.grounded;p.sprintCycle=p.sprinting?(p.sprintCycle||0)+Math.abs(p.vx)*dt/120:0;Walk.advanceWalk(p,dt);
   if(p.wolfAttack&&(p.wolfAttack.age+=dt)>=p.wolfAttack.duration)p.wolfAttack=null;}
  else{const norm=Math.hypot(dx,dy)||1,step=speed*dt/norm;
   const radius=p.form==='tank'?44:28,height=p.form==='tank'?46:38;
   const nx=clamp(p.x+dx*step,60,WIDTH-80),edge=reef.freeY(nx,p.y,radius,height);
   if(Math.abs(edge-p.y)<=Math.abs(nx-p.x)+.01){p.x=nx;p.y=edge;}
   const oldY=p.y,ny=clamp(p.y+dy*step-(input.jumpPressed?16:0),90,seabed(p.x)-35);
   p.y=reef.freeY(p.x,ny,radius,height);
   // Corriente de superficie: no deja saltarse la fosa nadando por arriba.
   const roof=Abyss.ceiling(p.x);if(p.y<roof){const pushed=reef.freeY(p.x,Math.min(roof,Math.max(p.y,oldY+Math.min(0,ny-oldY)*.2)+190*dt),radius,height);if(pushed>p.y)p.y=pushed;s.current=(s.current||0)+dt;}else s.current=0;
   s.shallow=Abyss.shallow(p.x,p.y)?(s.shallow||0)+dt:0;p.vy=dt?(p.y-oldY)/dt:0;
   swim.updatePitch(p,p.vy,dt,input.aimVector);
   p.grounded=false;s.x=p.x;s.y=p.y;s.camera=camera(p.x,p.y,false);
   for(let i=0;i<INSIDE;i++)if(i>s.checkpoint&&Math.hypot(p.x-stations[i].x,p.y-stations[i].y)<110){s.checkpoint=i;emit(s,'checkpoint',{text:'CHECK POINT · Sonar '+(i+1)});}
   if(p.x>Stage.HATCH.x-80&&p.y>2780){s.airlock=0;s.entry={x:p.x,y:p.y};s.bullets=[];s.grenades=[];s.fighterContact=null;p.vx=0;p.vy=0;p.hurt=0;emit(s,'airlock');emit(s,'warning',{text:'Esclusa abierta · Entrando al submarino'});return s.events;}
  }
  if(s.fall>=0){updateFall(s,p,dt);return s.events;}
  if(s.hazards.length)updateElectricGrenades(s,p,e,dt);
  if(!s.inside){Abyss.updateVents(s,p,e,dt,{emit,hurt,damage});Abyss.updateLamps(s,p,e,dt,{emit});}
  else{updateWaves(s,p,e,dt);updateSteam(s,p,e,dt);}
  attack(s,p,e,input);if(s.inside)updateBoss(s,p,e,dt);
  else for(const n of s.enemies){n.hit=Math.max(0,n.hit-dt);n.age+=dt;n.alert=false;if(n.hp<=0){n.deadAge+=dt;if(!s.awarded.has(n.id)){s.awarded.add(n.id);emit(s,'points',{amount:n.type==='sub'?250:100,text:n.type==='squid'?'Calamar neutralizado':n.type==='shark'?'Tiburón neutralizado':n.type==='sub'?'Submarino neutralizado':'Buzo neutralizado'});if(n.type==='sub')fx(s,n.x,n.y-20,'blast',96);else fx(s,n.x,n.y-20,'cloud',n.type==='shark'?74:50);}continue;}if(n.sticky>0){n.sticky-=dt;damage(n,dt*.7);}n.frozen=Math.max(0,n.frozen-dt);if(n.fighterStagger>0){const step=Math.min(dt,n.fighterStagger);n.fighterStagger-=step;n.x+=step*n.fighterPush;if(n.type==='diver')n.homeX+=step*n.fighterPush;continue;}if(n.frozen>0||p.cloak>0)continue;if(n.type==='squid'){updateSquid(s,n,p,e,dt);continue;}if(n.type==='shark'){updateShark(s,n,p,e,dt);continue;}const near=Math.abs(p.x-n.x)<650&&Math.abs(p.y-n.y)<350;n.alert=near;if(!near)continue;const f=(n.sticky>0?.35:1)*tune('enemies.speed');n.swimCycle=((n.swimCycle??(n.age%1))+dt*f*(n.type==='sub'?1.65:1.15))%1;n.x=n.homeX+Math.sin(n.age*.5)*65;n.y=reef.freeY(n.x,n.homeY+Math.sin(n.age*1.2)*35,n.w/2,n.h);n.facing=p.x<n.x?-1:1;n.shot-=dt*f;if(n.shot<=0&&Math.abs(n.x-p.x)<480&&Math.abs(n.y-p.y)<270){if(n.grenadier&&!n.justLobbed&&!s.grenades.some(g=>!g.friendlyDamage)){
       const handX=n.x+n.facing*22,handY=n.y-22,ground=reef.floorBelow(p.x,Math.min(handY,p.y));
       const flight=clamp((ground-handY)/260,.75,2.8);
       s.grenades.push(Grenades.lob(handX,ground,ground-handY,p.x,ground,90,{flight,rise:14}));
       n.justLobbed=true;n.shot=3*tune('enemies.reload');emit(s,'warning',{text:'¡Carga de profundidad!'});
     }else{shotAt(s,n,p,n.type==='sub'?215:275);n.justLobbed=false;n.shot=(n.type==='sub'?2.1:1.6)*tune('enemies.reload');}}if((p.form!=='fighter'||n.type!=='diver')&&Math.abs(n.x-p.x)<n.w/2+25&&Math.abs(n.y-p.y)<45)hurt(s,p,e,Dano.foe.diver,n.x);}
  for(const g of s.grenades)if(Grenades.advance(g,dt)){
    if(g.friendlyDamage)blast(s,{slot:9,x:g.tx,y:g.ty,damage:g.friendlyDamage,radius:g.radius});
    else{fx(s,g.tx,g.ty,'blast',g.radius);if(Grenades.inside(g,p.x,p.y))hurt(s,p,e,Dano.foe.grenade,g.tx);}
  }
  s.grenades=s.grenades.filter(g=>!Grenades.spent(g));
  const prey=targets(s).filter(n=>n.hp>0);
  for(const b of s.bullets){if(b.life<=0||Gold.flame(b,s.bullets,prey,dt))continue;if(b.guided)Prize.steer(b,prey,dt,s.inside?{}:{clear:(x0,y0,x1,y1)=>[.25,.5,.75].every(t=>{const x=x0+(x1-x0)*t,y=y0+(y1-y0)*t;return reef.freeY(x,y)===y;})});
   if(Prize.ride(b,dt)){if(b.life<=0)blast(s,b);continue;}if(b.limpet)b.age=(b.age||0)+dt;
   const ox=b.x,oy=b.y;b.life-=dt;if(b.homing&&!(p.cloak>0))steer(b,p,dt);if(b.type==='torpedo')b.age=(b.age||0)+dt;b.vy+=(b.gravity||0)*dt;b.x+=b.vx*dt;b.y+=b.vy*dt;if(Prize.cling(b,prey,ox,oy))continue;
   if(!s.inside&&!b.enemy&&b.slot===9&&!b.plasma&&b.vy>=0){
     const floor=reef.floorBelow(b.x,oy);
     if(oy<=floor&&b.y>=floor){s.grenades.push(Grenades.landed(b.x,floor,85,1,b.damage));b.life=0;continue;}
   }
   if(!s.inside&&(b.waterDistance||0)<260)b.waterDistance=(b.waterDistance||0)+Math.hypot(b.x-ox,b.y-oy);
   if(b.visualOnly)continue;if(!s.inside&&reef.freeY(b.x,b.y)!==b.y){b.life=0;if(!b.enemy&&(b.slot===6||b.slot===9||b.plasma))blast(s,b);else if(b.type==='torpedo')fx(s,b.x,b.y,'blast',58);else fx(s,b.x,b.y,'spark',16);continue;}if(!b.enemy&&!s.inside&&intercept(s,b))continue;if(b.enemy){if(R.swept(b,{x:p.x,y:p.y,w:p.form==='tank'?80:38,h:s.inside?57:40},ox,oy)){if(p.cloak>0||A.reflect(p,b))continue;const shielded=p.shield>0;const landed=hurt(s,p,e,b.damage||Dano.foe.diver,b.vx?p.x-b.vx:b.x);b.life=0;if(b.type==='torpedo')fx(s,b.x,b.y,'blast',64);else if(landed&&!shielded)fx(s,b.x,b.y,'spark',9);}}else{for(const n of targets(s))if(n.hp>0&&R.swept(b,n,ox,oy)){if(b.slot===6||b.slot===9||b.plasma)blast(s,b);else{damage(n,b.damage||1);fx(s,b.x,b.y,'spark',20);}b.life=0;break;}}
   const floor=s.inside?FLOOR:seabed(b.x);if(b.life>0&&b.y>=floor){b.life=0;if(!b.enemy&&b.slot===9&&!b.plasma)s.grenades.push(Grenades.landed(b.x,floor,85,1,b.damage));
     else if(!b.enemy&&(b.slot===6||b.plasma))blast(s,b);else fx(s,b.x,floor);}
  }s.bullets=s.bullets.filter(b=>b.life>0&&b.x>-100&&b.x<WIDTH+100&&b.y>-100&&b.y<HEIGHT+100).slice(-180);
  if(!s.inside)updateMines(s,p,e,dt);
  for(const pool of s.pools){pool.life-=dt;for(const n of targets(s))if(n.hp>0&&Math.hypot(n.x-pool.x,n.y-pool.y)<85){n.sticky=Math.max(n.sticky,.5);damage(n,dt*.5);}}s.pools=s.pools.filter(f=>f.life>0).slice(-12);
  collect(s,p,e);s.supplyAge+=dt;if(s.inside&&s.supplyAge>12){s.supplyAge=0;const slot=Math.random()<.5?3:5;const got=A.grantAmmo(e.inventory,slot,slot===3?18:30);emit(s,'pickup',{text:'Reserva de la armería · '+A.weapons[got].name});}
  if(s.inside&&s.boss.hp<=0&&s.fall<0){turn.reset(p);e.dead=false;e.hp=Math.max(1,e.hp);s.fall=0;const b=s.boss;b.phase='dying';b.age=0;b.y=FLOOR;b.stride=0;b.facing=Math.sign(p.x-b.x)||b.facing;s.bullets=[];s.hazards=[];s.grenades=[];s.pools=[];s.waves=[];s.steam=[];p.fighterUnlocked=true;emit(s,'unlock',{form:'fighter'});emit(s,'captainDown');if(!s.awarded.has('captain')){s.awarded.add('captain');emit(s,'points',{amount:7000,text:'Capitán derrotado · Luchador desbloqueado'});}}
  return s.events;
 }

 // Torpedo guiado: corrige despacio, así que se esquiva con un giro cerrado.
 function steer(b,p,dt){
  const v=Math.hypot(b.vx,b.vy)||1,now=Math.atan2(b.vy,b.vx),want=Math.atan2(p.y-22-b.y,p.x-b.x),d=Math.atan2(Math.sin(want-now),Math.cos(want-now)),a=now+clamp(d,-b.homing*dt,b.homing*dt);
  b.vx=Math.cos(a)*v;b.vy=Math.sin(a)*v;
 }
 // Un disparo propio puede reventar un torpedo en camino.
 function intercept(s,b){
  const hit=s.bullets.find(o=>o.enemy&&o.type==='torpedo'&&o.life>0&&Math.hypot(o.x-b.x,o.y-b.y)<20);if(!hit)return false;
  hit.life=0;b.life=0;if(b.slot===6||b.slot===9||b.plasma)blast(s,b);else fx(s,hit.x,hit.y,'blast',60);return true;
 }
 const inInk=(s,p)=>s.ink.some(k=>Math.hypot(p.x-k.x,p.y-20-k.y)<k.r*.8);
 // Minas: al acercarse se arman y parpadean; estallan con onda, hieren también a los enemigos y
 // hacen saltar a las vecinas, una tras otra.
 const MINE={contact:48,arm:112,fuse:.6,wave:165,chain:215};
 function updateMines(s,p,e,dt){
  for(const m of s.mines){
   if(!m.active)continue;const d=Math.hypot(p.x-m.x,p.y-20-m.y);
   if(m.fuse<0&&d<MINE.arm&&!(p.cloak>0)){m.fuse=MINE.fuse;emit(s,'mineArm',{x:m.x,y:m.y});}
   if(m.fuse>=0)m.fuse-=dt;let go=d<MINE.contact||m.fuse<0&&m.fuse>-1;
   for(const b of s.bullets)if(!b.enemy&&b.life>0&&Math.hypot(b.x-m.x,b.y-m.y)<30){b.life=0;go=true;}
   if(go)detonate(s,p,e,m);
  }
 }
 function detonate(s,p,e,m){
  m.active=false;s.effects.push({x:m.x,y:m.y,color:'mine',size:MINE.wave,life:2.2,max:2.2,seed:(s.fxSeed=(s.fxSeed||0)+1)});emit(s,'mine',{x:m.x,y:m.y});
  const d=Math.hypot(p.x-m.x,p.y-20-m.y);if(d<MINE.wave*.85)hurt(s,p,e,d<80?Dano.foe.mineClose:Dano.foe.mine,m.x);
  for(const n of s.enemies)if(n.hp>0){const far=Math.hypot(n.x-m.x,n.y-n.h*.5-m.y);if(far<MINE.wave+n.w*.4)damage(n,far<90?12:7);}
  for(const o of s.mines)if(o.active&&o!==m&&Math.hypot(o.x-m.x,o.y-m.y)<MINE.chain&&(o.fuse<0||o.fuse>.16))o.fuse=.16;
 }

 function updateSquid(s,n,p,e,dt){
  if(Math.abs(p.x-n.x)>860||Math.abs(p.y-n.y)>500)return;
  const pace=(n.sticky>0?.45:1)*tune('enemies.speed'),reach=Math.hypot(p.x-n.x,p.y-20-n.y);
  // Ronda, se encoge, embiste y suelta la tinta al huir.
  n.wait=(n.wait??2.2)-dt*(reach<330?1:.3);
  if(!n.attack&&n.wait<=0&&reach<330){n.attack='warn';n.attackAge=0;emit(s,'creature',{kind:'squid',act:'warn',x:n.x,y:n.y});}
  if(n.attack){
   n.attackAge+=dt*pace;n.alert=true;n.stroke+=dt*(n.attack==='warn'?15:20);
   if(n.attack==='warn'){n.facing=p.x<n.x?-1:1;n.x-=n.facing*26*dt;if(n.attackAge>.6){n.attack='dash';n.attackAge=0;const a=Math.atan2(p.y-20-(n.y-20),p.x-n.x);n.dx=Math.cos(a);n.dy=Math.sin(a);emit(s,'creature',{kind:'squid',act:'dash',x:n.x,y:n.y});}}
   else{n.x+=n.dx*520*pace*dt;n.y=reef.freeY(n.x,clamp(n.y+n.dy*520*pace*dt,80,seabed(n.x)-24),n.w/2,n.h);n.pitch=clamp(n.dy*.7,-.6,.6);
    if(Math.abs(p.x-n.x)<56&&Math.abs(p.y-n.y)<42)hurt(s,p,e,Dano.foe.slam,n.x-n.dx*30);
    if(n.attackAge>.62){n.attack=null;n.wait=3.2;n.pitch=0;n.homeX=n.x;n.homeY=n.y;s.ink.push({x:n.x,y:n.y-20,r:96,life:4.2,max:4.2,seed:n.age});emit(s,'creature',{kind:'squid',act:'ink',x:n.x,y:n.y});}}
   n.x=clamp(n.x,90,WIDTH-90);return;
  }
  n.stroke+=dt*6.4*pace;
  const jet=Math.pow(Math.max(0,Math.sin(n.stroke)),3);
  if(n.x<n.homeX-110)n.facing=1;
  if(n.x>n.homeX+110)n.facing=-1;
  n.x+=n.facing*(16+jet*112)*dt*pace;
  n.y=reef.freeY(n.x,n.homeY+Math.sin(n.stroke*.55)*21+Math.sin(n.stroke)*6,n.w/2,n.h);
  if(Math.abs(p.x-n.x)<49&&Math.abs(p.y-n.y)<32)hurt(s,p,e,Dano.foe.knife,n.x);
 }
 function updateShark(s,n,p,e,dt){
  const near=Math.hypot(p.x-n.x,p.y-n.y)<720,oldX=n.x,oldY=n.y,pace=tune('enemies.speed');n.phaseAge+=dt;n.alert=near;n.awareness=n.phase==='swim'||n.phase==='recover'?null:'sight';
  if(n.phase==='swim'){n.x+=(n.homeX+Math.sin(n.age*.65)*170-n.x)*Math.min(1,dt*2.5);n.y+=(n.homeY+Math.sin(n.age*1.1)*55-n.y)*Math.min(1,dt*2.5);if(near&&n.phaseAge>1.7){n.phase='warn';n.phaseAge=0;emit(s,'creature',{kind:'shark',act:'warn',x:n.x,y:n.y});}}
  else if(n.phase==='warn'){n.facing=p.x<n.x?-1:1;n.x-=n.facing*20*dt*(1-n.phaseAge/.85);if(n.phaseAge>.85){const a=Math.atan2(p.y-20-n.y,p.x-n.x);n.dx=Math.cos(a);n.dy=Math.sin(a);n.phase=n.age%7<3?'breach':'rush';n.phaseAge=0;n.bitten=false;emit(s,'creature',{kind:'shark',act:'rush',x:n.x,y:n.y});}}
  else if(n.phase==='rush'||n.phase==='breach'){n.x+=n.dx*(n.sticky>0?220:470)*pace*dt;n.y+=n.dy*350*pace*dt+(n.phase==='breach'?(n.phaseAge-.5)*420*dt:0);if(!n.bitten&&Math.abs(n.x-p.x)<87&&Math.abs(n.y-p.y)<50){n.bitten=true;if(hurt(s,p,e,Dano.foe.bite,oldX)){fx(s,p.x,p.y-22,'bite',60);emit(s,'creature',{kind:'shark',act:'bite',x:n.x,y:n.y});}}
   // Herido no se retira: da la vuelta y muerde otra vez.
   if(n.phaseAge>1.1){const again=n.hp<n.maxHp*.65&&near&&!n.again;n.again=again;n.phase=again?'warn':'recover';n.phaseAge=again?.35:0;}}
  else{n.x+=(n.homeX-n.x)*dt*.9;n.y+=(n.homeY-n.y)*dt*.9;if(n.phaseAge>1.8){n.phase='swim';n.phaseAge=0;}}
  n.x=clamp(n.x,90,WIDTH-90);n.y=reef.freeY(n.x,clamp(n.y,60,seabed(n.x)-30),n.w*.45,n.h);
  const vx=(n.x-oldX)/(dt||1),vy=(n.y-oldY)/(dt||1);
  if(n.phase!=='warn'&&Math.abs(vx)>6)n.facing=Math.sign(vx);
  const desiredPitch=n.phase==='warn'?-.10:clamp(Math.atan2(vy,Math.max(90,Math.abs(vx))),-.58,.58);
  n.pitch=(n.pitch||0)+(desiredPitch-(n.pitch||0))*Math.min(1,dt*8);
  n.stroke=(n.stroke||0)+dt*(n.phase==='warn'?8:n.phase==='rush'||n.phase==='breach'?13:6.8);
 }
 function snapshot(s,p){return{route:2,elapsed:s.elapsed,started:s.intro>=INTRO,inside:s.inside,x:p?.x??s.x,y:p?.y??s.y,checkpoint:s.checkpoint,awarded:[...s.awarded],taken:[...s.taken],stars:[...s.stars],complete:s.complete,ending:s.ending>=0||s.fall>=0};}
 function retry(s){const cp=stations[s.checkpoint]||{x:180,y:300};return create({...snapshot(s),x:cp.x,y:cp.y,inside:!!cp.inside,complete:false,ending:false,started:true},s.difficulty,s.bossDifficulty);}
 // Cambio de dificultad o de balance a media inmersión: cada uno conserva su fracción de vida.
 function rescale(s,health,bossHealth=health){
  const fit=(n,ratio)=>{n.hp*=ratio;n.maxHp*=ratio;};
  for(const n of s.enemies)fit(n,health/s.difficulty);
  fit(s.boss,bossHealth/s.bossDifficulty);s.difficulty=health;s.bossDifficulty=bossHealth;return s;
 }
 // Las tres escenas se pueden saltar; cada una deja la partida lista para seguir.
 function skipIntro(s){if(s.intro<INTRO)s.intro=INTRO;return s;}
 function skipAirlock(s){if(s.airlock>=0)s.airlock=AIRLOCK;return s;}
 // Cifras del parte final: cuentan por identidad, también tras reanudar.
 function tally(s){return{fallen:[...s.awarded].filter(id=>/^(sea|shark|squid)-\d+$/.test(id)).length,total:HOSTILES,stars:s.stars.size,starTotal:STARS,seconds:s.elapsed};}
 const api={INSIDE,MINE,LEAP,SWEEP,FALL,STEAM,PIPES,CAPTAIN,TOUGH,fallFrame,Abyss,INTRO,SEAL,AIRLOCK,ENDING,STARS,HOSTILES,rescale,skipIntro,skipAirlock,tally,create,update,snapshot,retry,damage,hurt,enter,weaponOrigin,captainPose,captainSocket,stations,seabed,reef,WIDTH,HEIGHT,FLOOR};if(common)module.exports=api;else root.ArcadeSeaWar=api;
})(typeof window!=='undefined'?window:globalThis);
