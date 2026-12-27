(function(root){
 'use strict';const Dano=typeof module!=='undefined'&&module.exports?require('./dano.js'):root.ArcadeDamage;
  const Grenades=typeof module!=='undefined'&&module.exports?require('./grenades'):root.ArcadeGrenades;
 const Prize=typeof module!=='undefined'&&module.exports?require('./arsenal-prize'):root.ArcadeArsenalPrize;
 const Gold=typeof module!=='undefined'&&module.exports?require('./arsenal-key'):root.ArcadeGoldenKey;
 const A=typeof module!=='undefined'&&module.exports?require('./arsenal'):root.ArcadeArsenal;
 const Gunner=typeof module!=='undefined'&&module.exports?require('./gunner'):root.ArcadeGunner;
 const Chopper=typeof module!=='undefined'&&module.exports?require('./road-chopper'):root.ArcadeRoadChopper;
 const turn=(typeof module!=='undefined'&&module.exports?require('./physics'):root.ArcadePhysics).jumpTurn;
 // Ajustes de balance (balance.js): sin esa tabla se usa el valor escrito aquí.
 const tune=(id,fallback)=>root.ArcadeBalance?.get?.(id)??fallback;
 const LENGTH=9600,LANES=[366,414,462],clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
 // Dos puestos de control por misión, como en el resto de la campaña.
 const CHECKPOINTS=[3200,7800],WAVES=35,INTRO=5,ENDING=13.6,CRUISE=360;
 // Hacia atrás la moto frena y recula más deprisa: así se alcanza lo que se ha quedado en la calzada.
 const AHEAD=210,BACK=300;
 // En la carretera las personas se dibujan más grandes que a pie: el soldado que
 // vuela crece con ellas para no parecer un muñeco al lado de los motoristas.
 const JET_SCALE=1.64;
 // Scaled from each occupied sprite, wheels to helmet. Shared by collisions,
 // gun mounts, health bars, escorts and the staged convoy.
 const vehicleSize={bike:{w:136,h:102},sidecar:{w:154,h:106},jeep:{w:204,h:151},jetSoldier:{w:52,h:64}};
 const RIDER_WIDTH=104,CRASH_TIME=2.2;
 function riderPose(s,x,y,offset,bob){
  const lunge=s.ram>0?Math.sin(s.ram/.42*Math.PI)*32:0;
  const angle=s.wheelie?-s.wheelie:s.jump?clamp(-s.jumpV*.0005,-.16,.13):s.ram>0?-.1:Math.sin(s.time*17)*.009;
  return {x:Math.round(x+lunge+offset),y:Math.round(y+Math.sin(s.time*23)*bob),angle};
 }
 // Boca del arma, palma u ojos del piloto, según la forma: gunner.js lleva la cuenta.
 function gunPose(s,p){return p.form==='tank'?{x:p.x,y:p.y,angle:0}:riderPose(s,p.x,p.y,0,p.form==='zombie'?1.2:.6);}
 const aiming=(s,p)=>p.form==='tank'?{...p,leap:Gunner.leapFrame(s,p)}:p;
 function gunMuzzle(s,p,arm=0,slot){return turn.point(p,Gunner.muzzle(aiming(s,p),gunPose(s,p),s.gun||{turned:false,angle:0},slot??s.gunSlot??3,arm));}
 const soldierMuzzle=(s,p)=>gunMuzzle(s,p),zombiePalm=soldierMuzzle,mountedEyes=soldierMuzzle;
 function mountPoint(pose,dx,dy){
  const c=Math.cos(pose.angle),sn=Math.sin(pose.angle);
  return {x:pose.x+dx*c-dy*sn,y:pose.y+dx*sn+dy*c};
 }
 // Dos motoristas acompañan al camión del jefe: salen con él y no se retiran.
 const GUARDS=2;
 function guard(s,k){const hp=3*s.difficulty;return{id:'road-guard-'+k,kind:'road',type:'bike',guard:true,x:1040+k*110,y:LANES[k?2:0],...vehicleSize.bike,hp,maxHp:hp,age:0,shot:2.4+k*.9,hit:0,frozen:0,slow:0,flash:0,death:0,targetX:470-k*90};}
 const supplyKind=i=>i%6===0?'health':i%7===0?'star':'ammo';
 const STARS=Array.from({length:WAVES},(_,i)=>i+1).filter(i=>supplyKind(i)==='star').length;
 const SOUNDS=['','knife','axe','pistol','shotgun','rifle','rocket','bow','crossbow','grenade'];
 const ease=u=>{u=clamp(u,0,1);return u*u*(3-2*u);};
 // Final: el convoy y la moto frenan juntos, el cazador se queda ante los restos y
 // arranca de nuevo con el mini tanque. Velocidad de la calzada en cada momento.
 // Parte del frenazo ya recorrida: con ella la moto y el camión se colocan sin deslizarse.
 function brakeShare(age){let sum=0;const end=clamp(age,0,4);for(let i=0;i<24;i++)sum+=1-ease((i+.5)*end/24/4);return sum*end/24/2;}
 function endingSpeed(age){return age<4?CRUISE*(1-ease(age/4)):age<10.5?0:CRUISE*.85*ease((age-10.5)/2);}
 const finite=(v,f)=>Number.isFinite(v)?v:f;
 function create(saved={},difficulty=1,bossDifficulty=difficulty){
  // Las cajas del jefe se numeran con el reloj del intento, que vuelve a cero: no se recuerdan entre intentos.
  const distance=clamp(finite(saved.distance,0),0,LENGTH),checkpoint=clamp(finite(saved.checkpoint,0),0,7800);
  return{time:0,elapsed:Math.max(0,finite(saved.elapsed,0)),distance,checkpoint,scroll:distance*5,intro:distance||saved.ending||saved.complete?INTRO:0,ending:saved.complete?ENDING:saved.ending?0:-1,complete:!!saved.complete,
   wave:Math.floor(distance/260),difficulty,bossDifficulty,grenades:[],bullets:[],effects:[],parts:[],mines:[],pools:[],pickups:[],events:[],enemies:[],
   awarded:new Set(saved.awarded||[]),collected:new Set(saved.collected||[]),taken:new Set((saved.taken||[]).filter(id=>!String(id).startsWith('boss-ammo-'))),supplyAge:0,shootWait:0,plasmaWait:0,
   boss:{id:'road-rig',kind:'road',type:'rig',x:saved.ending?740:1180,y:425,w:410,h:190,hp:saved.complete||saved.ending?0:180*bossDifficulty,maxHp:180*bossDifficulty,active:!!saved.ending||!!saved.complete,stage:0,phase:'entry',age:0,shot:.6,cycle:0,hit:0,frozen:0,slow:0,flash:0,death:0},
   obstacles:Array.from({length:16},(_,i)=>({id:i,distance:440+i*510,lane:LANES[i%3],type:i%3===1?'pothole':'ramp',used:false})),crash:0,crashAge:0,crashLift:0,fatalCrash:false,jump:0,jumpV:0,boost:0,ramWait:0,ram:0,hitWait:2,shotFlash:0};
 }
 function spawn(s,i){const type=i%6===3?'jetSoldier':i%5===4?'jeep':i%3===1?'sidecar':'bike',hp=(type==='jeep'?10:type==='sidecar'?6:3)*s.difficulty;const rear=i%5===2&&(type==='bike'||type==='sidecar');return{id:'road-'+i,kind:'road',type,rear,x:rear?-vehicleSize[type].w/2-12:972+vehicleSize[type].w/2+(i%2)*100,y:type==='jetSoldier'?235:LANES[i%3],...vehicleSize[type],hp,maxHp:hp,age:0,shot:1.8+(i%3)*.3,hit:0,frozen:0,slow:0,flash:0,death:0,targetX:520+((i*2+Math.floor(i/3))%3)*150};}
 function event(s,type,data={}){s.events.push({type,...data});}
 function damage(n,amount){if(n.hp<=0||!(amount>0))return;n.hp=Math.max(0,n.hp-amount);n.hit=.14;}
 function hurt(s,p,e,amount=Dano.foe.rifle,sourceX=null){if(p.respawnProtection>0||s.hitWait>0||e.developerInvulnerable||e.invincible>0||e.dead||s.ram>0||p.transform>0)return false;if(p.shield>0)p.shield--;else e.hp=Math.max(0,e.hp-Math.max(1,Math.round(amount*(e.combatDamage||1)/(p.form==='zombie'||p.form==='tank'?2:1))));s.hitWait=e.hitProtection??1.2;p.hurt=.3;
  // De qué lado vino, para el indicador de golpe; un bache viene de abajo.
  p.hitDirection=sourceX===null?0:p.x<sourceX?-1:1;event(s,'hurt');if(e.hp<=0)e.dead=true;return true;}
 function burst(s,x,y,size=50,color='fire'){s.effects.push({x,y,life:.65,max:.65,size,color});}
 function parts(s,n,count=6){for(let i=0;i<count;i++)s.parts.push({x:n.x+(i/count-.5)*n.w,y:n.y-n.h*.45,vx:-70-i*22,vy:-110-(i%3)*45,life:2.8,age:0,rotation:i*.7,part:i%4,rig:n.type==='rig'});}
 function swept(b,n,oldX,oldY){const pad=b.slot===6?6:3,x=n.x-n.w/2-pad,y=n.y-n.h-pad,w=n.w+pad*2,h=n.h+pad*2;let lo=0,hi=1;for(const [start,end,min,max]of [[oldX,b.x,x,x+w],[oldY,b.y,y,y+h]]){const d=end-start;if(Math.abs(d)<.000001){if(start<min||start>max)return false;continue;}let a=(min-start)/d,z=(max-start)/d;if(a>z)[a,z]=[z,a];lo=Math.max(lo,a);hi=Math.min(hi,z);if(lo>hi)return false;}return true;}
 function enemyMuzzle(n){
  if(n.type==='jetSoldier')return {x:n.x-n.w*.25,y:n.y-n.h*.7};
  const [dx,dy]=n.type==='jeep'?[-.41,-.62]:n.type==='sidecar'?[-.49,-.45]:[-.41,-.57];
  return {x:n.x+n.w*dx,y:n.y+n.w*dy};
 }
 function fireEnemy(s,n,p){const origin=enemyMuzzle(n),dx=p.x-origin.x,dy=p.y-45-origin.y,len=Math.hypot(dx,dy)||1;const speed=(n.type==='jeep'?290:240)*tune('enemies.bullet',1);s.bullets.push({...origin,vx:dx/len*speed,vy:dy/len*speed,enemy:true,life:4,damage:Dano.foe.rifle});n.flash=.12;}
 function blast(s,b){burst(s,b.x,b.y,b.slot===6?76:60,b.plasma?'plasma':'fire');if(b.plasma)s.pools.push({x:b.x,y:clamp(b.y+35,366,480),life:3.6});for(const n of [...s.enemies,...(s.boss.active?[s.boss]:[])])if(n.hp>0&&Math.abs(n.x-b.x)<n.w/2+60&&Math.abs(n.y-35-b.y)<n.h/2+65){damage(n,b.stuck?.n===n?Prize.carried(b):b.damage||3);if(b.plasma){n.slow=4;n.poison=4;}}}
 function fighterAttack(s,p,input){
  const forms=typeof module!=='undefined'&&module.exports?require('./advanced-forms'):root.ArcadeAdvancedForms;
  if(s.fighterContact!=null&&s.time>=s.fighterContact){
   s.fighterContact=null;
   const pose=fighterMount(s,p),seat=forms.seat,scale=seat.scale/.76;
   const point=(x,y)=>turn.point(p,mountPoint(pose,seat.x+x*scale,seat.y+y*scale));
   const targets=s.enemies.filter(n=>n.type==='jetSoldier'||n.chopper||Math.abs(n.y-p.lane)<28);
   if(s.boss.active&&Math.abs(s.boss.y-p.lane)<48)targets.push(s.boss);
   if(forms.connectFighter(p,targets,damage,{
    point,boss:n=>n===s.boss,boxOf:n=>n.type==='bike'||n.type==='sidecar'
      ?{x:n.x-n.w*.24,y:n.y-n.h,w:n.w*.49,h:n.h*.69}:null
   })){
    s.ramWait+=p.fighterFreeze;event(s,'attack',{sound:p.fighterKick?'kick':'punch'});
   }
  }
  if(!(input.fire||input.fireHeld||input.kick)||s.ramWait>0)return;
  const rate=p.rateBonus||1,move=forms.startFighterStrike(p,input.kick,rate);
  s.fighterContact=s.time+move.contact/rate;s.ramWait=move.duration/rate;
  event(s,'attack',{sound:'fistSwing'});
 }
 function fighterMount(s,p){
  return {x:p.x,y:p.y+Math.sin(s.time*23)*.6,angle:s.jump?clamp(-s.jumpV*.0005,-.16,.13):0};
 }
 // Lo que leen la retícula y su barra de recarga (combat-hud.js).
 function reload(e,seconds){e.shotSerial=(e.shotSerial||0)+1;e.weaponAction={slot:e.inventory?.selected,age:0,duration:seconds,road:true};}
 function attack(s,p,e,input){
  if(p.form!=='fighter'||p.transform>0||s.crash>0||p.hurt>0)s.fighterContact=null;
  if(p.transform>0||s.crash>0||p.form==='fighter'&&p.hurt>0)return;
  if(p.form==='fighter'){fighterAttack(s,p,input);return;}
  const down=input.fire||input.fireHeld||p.form==='tank'&&input.kick;
  const armed=Gunner.has(p.form),pose=armed&&gunPose(s,p),slot=s.gunSlot=e.inventory?.selected??3;s.tracking=!!(input.pointer||input.aimVector);
  let origin={x:p.x+12,y:p.y-60};
  const steer=from=>A.aimDirection({...input,up:false,down:false,aimVector:input.pointer?{x:input.pointer.x-from.x,y:input.pointer.y-from.y}:input.aimVector},1);
  let aim=steer(origin);
  if(armed){
   s.gun=input.pointer?Gunner.at(aiming(s,p),pose,input.pointer,slot,s.gun):Gunner.along(p,pose,aim,s.gun);
   origin=gunMuzzle(s,p);
   // En plena voltereta la moto gira entera: se apunta desde donde haya quedado el arma.
   aim=p.jumpTurn>0?steer(origin):Gunner.direction(pose,s.gun);
  }
  p.aim=aim;if(armed&&(down||input.kick&&p.form==='zombie'))s.armed=Gunner.HOLD;
  if(p.form==='wolf'){
   if((down||input.kick)&&s.ramWait<=0){s.ram=.42;s.ramWait=.85;reload(e,.85);burst(s,p.x+45,p.y-44,50,'claw');for(const n of [...s.enemies,...(s.boss.active?[s.boss]:[])])if(n.hp>0&&Math.abs(n.y-p.y)<75&&n.x+n.w/2>p.x-50&&n.x-n.w/2<p.x+220)damage(n,4*(p.damageBonus||1));event(s,'attack',{sound:'claw'});}return;
  }
  if(p.form==='zombie'){
   if(down&&s.shootWait<=0){
    const {x,y}=origin,duration=.22;
    const targets=[...s.enemies,...(s.boss.active?[s.boss]:[])].filter(n=>n.hp>0&&
      (input.pointer?swept({x:x+aim.x*470,y:y+aim.y*470},n,x,y):n.x>x&&n.x-n.w/2<x+470&&Math.abs(n.y-p.y)<65))
      .sort((a,b)=>Math.hypot(a.x-x,a.y-y)-Math.hypot(b.x-x,b.y-y));
    const target=targets[0];s.shootWait=.72;reload(e,.72);s.shotFlash=duration;
    s.effects.push({target,aim:input.pointer?aim:null,life:duration,max:duration,color:'ray'});
    if(target){damage(target,2*(p.damageBonus||1));target.shock=.4;}
    event(s,'attack',{sound:'plasma'});
   }
   if(input.kick&&s.plasmaWait<=0){s.plasmaWait=.8;s.shotFlash=Math.max(s.shotFlash,.2);s.bullets.push({...origin,vx:aim.x*340,vy:aim.y*340-80,gravity:210,life:2,damage:1.5*(p.damageBonus||1),plasma:true,slot:9,enemy:false});event(s,'attack',{sound:'plasma'});}return;
  }
  if(input.kick&&p.form==='soldier'&&s.ramWait<=0){s.ramWait=.6;burst(s,p.x+50,p.y-36,28,'claw');for(const n of [...s.enemies,...(s.boss.active?[s.boss]:[])])if(n.hp>0&&Math.abs(n.y-p.y)<65&&n.x-n.w/2<p.x+120&&n.x+n.w/2>p.x-30)damage(n,2*(p.damageBonus||1));event(s,'attack',{sound:'kick'});}
  if(!down||s.shootWait>0)return;
  const q={...p,y:p.form==='robot'?p.y:p.y-10,facing:1,mountedGun:p.form==='robot'?(arm,gun)=>gunMuzzle(s,p,arm,gun):null};const shot=p.form==='robot'?A.fireRobot(e,q):A.fire(e.inventory,q);if(!shot)return;
  s.shootWait=shot.weapon.rate/(p.rateBonus||1);reload(e,s.shootWait);s.shotFlash=p.form==='tank'?.65:.12;event(s,'attack',{sound:p.form==='tank'?'rocket':Gold.sound(SOUNDS[shot.weapon.slot||e.inventory.selected]||'pistol',p)});
  if(shot.weapon.range){for(const n of [...s.enemies,...(s.boss.active?[s.boss]:[])])if(n.hp>0&&Math.abs(n.y-p.y)<65&&n.x-n.w/2<p.x+115&&n.x+n.w/2>p.x)damage(n,shot.weapon.damage*(p.meleeBonus||p.damageBonus||1));burst(s,p.x+65,p.y-40,35,'claw');}
  for(const b of shot.bullets){if(p.form!=='robot')Object.assign(b,origin);if(b.slot===9)b.groundLane=p.lane;s.bullets.push(b);}
 }
 function updateBoss(s,p,e,dt){const b=s.boss;b.hit=Math.max(0,b.hit-dt);if(p.cloak>0&&b.hp>0)return;if(!b.active||b.hp<=0)return;b.age+=dt;if(b.poison>0){b.poison-=dt;damage(b,dt*.6);}b.slow=Math.max(0,b.slow-dt);b.flash=Math.max(0,b.flash-dt);b.frozen=Math.max(0,b.frozen-dt);const stage=b.hp<=b.maxHp/3?2:b.hp<=b.maxHp*2/3?1:0;if(stage>b.stage){parts(s,b,8);burst(s,b.x-100+stage*60,b.y-125,95);b.stage=stage;event(s,'armor',{stage});}
  b.x+=(740-b.x)*dt*(b.slow>0?.5:1.2);
  if(b.phase==='entry'){if(b.x<800){b.phase='volley';b.age=0;}return;}
  if(b.frozen>0)return;
  if(b.phase==='volley'){b.shot-=dt;if(b.age>.85&&b.shot<=0){b.shot=.7*tune('bosses.reload',1);for(let gun=b.stage;gun<3;gun++){const x=b.x-145+gun*100,y=b.y-150-(gun===1?20:0),dx=p.x-x,dy=p.y-45-y,len=Math.hypot(dx,dy)||1;s.bullets.push({x,y,vx:dx/len*265,vy:dy/len*265,enemy:true,damage:Dano.foe.roadGun,life:4});}b.flash=.16;}if(b.age>3.6){b.phase='mines';b.age=0;b.shot=0;}}
  else if(b.phase==='mines'){b.shot-=dt;if(b.shot<=0&&b.age<2.5){b.shot=.7;s.mines.push({x:b.x-b.w/2,y:LANES[Math.floor(b.age/.7)%3],age:0,life:6});event(s,'mine');}if(b.age>3.5){b.phase='ramWarn';b.age=0;b.targetY=p.lane;event(s,'warning',{text:'¡EMBESTIDA! Cambia de carril o salta'});}}
  else if(b.phase==='ramWarn'){b.y+=(b.targetY-b.y)*Math.min(1,dt*3);if(b.age>1.25){b.phase='ram';b.age=0;event(s,'ram');}}
  else if(b.phase==='ram'){b.x-=(b.slow>0?350:560)*tune('bosses.speed',1)*dt;if(b.age>.85){b.phase='recover';b.age=0;}}
  else if(b.phase==='recover'&&b.age>2.4){b.phase='volley';b.age=0;}
  if(Math.abs(p.x-b.x)<b.w/2+40&&Math.abs(p.lane-b.y)<36&&s.jump<95)hurt(s,p,e,Dano.foe.roadRam,b.x);
 }
 function collect(s,p,e){for(const item of s.pickups){if(item.taken||Math.abs(item.x-p.x)>65||Math.abs(item.y-p.lane)>36||s.jump>80)continue;item.taken=true;s.taken.add(item.id);if(item.type==='health'){e.hp=Math.min(e.maxHp,e.hp+Dano.heal.big);event(s,'pickup',{text:'Botiquín · +'+Dano.heal.big+' de vida'});}else if(item.type==='star'){s.collected.add(item.id);event(s,'points',{id:item.id,amount:250,text:'Estrella'});}else{const slot=item.slot||3;const got=A.grantAmmo(e.inventory,slot,A.weapons[slot].ammo||36);event(s,'pickup',{text:A.weapons[got].name+' · Munición recogida'});}}}
 function supply(s,type,slot,id,x=1060,y=414){if(s.taken.has(id))return;s.pickups.push({id,type,slot,x,y,taken:false});}
 // Integral of camera speed: brake to rest at impact, then accelerate once seated.
 function crashDistance(age,speed){
  const contact=.55,brake=Math.min(age,contact),restart=Math.max(0,age-2);
  return speed*brake*(1-brake/(2*contact))+CRUISE*restart*restart/(2*(CRASH_TIME-2));
 }
 function advanceCrash(s,dt){
  const previous=s.crashAge;
  s.crashAge+=Math.min(s.crash,dt);s.crash=Math.max(0,s.crash-dt);
  if(previous<.55&&s.crashAge>=.55)event(s,'skid');
  const speed=s.crashSpeed??CRUISE;
  return crashDistance(s.crashAge,speed)-crashDistance(previous,speed);
 }
 function update(s,p,e,input,dt){
  dt=clamp(dt,0,.05);s.events=[];
  if(e.dead){if(s.fatalCrash&&s.crash>0){s.scroll+=advanceCrash(s,dt);s.time+=dt;}return s.events;}
  s.time+=dt;s.intro=Math.min(INTRO,s.intro+dt);
  if(s.ending>=0){s.boss.hit=Math.max(0,s.boss.hit-dt);s.scroll+=dt*endingSpeed(s.ending);s.ending+=dt;
   // Detonaciones en cadena mientras el camión se deshace.
   if(s.ending<3.6){const beat=Math.floor(s.ending/.4);if(beat!==s.blastBeat){s.blastBeat=beat;event(s,'blast',{big:beat===4});}}
   updateEffects(s,p,dt);if(s.ending>=ENDING&&!s.complete){s.complete=true;event(s,'complete');}return s.events;}
  if(s.intro<INTRO){s.scroll+=dt*CRUISE;return s.events;}
  s.elapsed+=dt;
  s.hitWait=Math.max(0,s.hitWait-dt);s.shootWait=Math.max(0,s.shootWait-dt);s.plasmaWait=Math.max(0,s.plasmaWait-dt);s.ramWait=Math.max(0,s.ramWait-dt);s.ram=Math.max(0,s.ram-dt);s.shotFlash=Math.max(0,s.shotFlash-dt);s.armed=Math.max(0,(s.armed||0)-dt);p.hurt=Math.max(0,(p.hurt||0)-dt);e.invincible=Math.max(0,(e.invincible||0)-dt);A.tickRobot(e,dt);
  let crashTravel;
  if(s.crash>0){const used=Math.min(s.crash,dt);crashTravel=advanceCrash(s,dt)+(dt-used)*CRUISE;input={};s.hitWait=Math.max(s.hitWait,.25);}
  s.boost=!!input.run;
  const speed=AHEAD*(p.speedBonus||1),back=BACK*(p.speedBonus||1);p.x=clamp(p.x+((input.right?speed:0)-(input.left?back:0))*dt,85,s.boss.active?650:790);p.lane=clamp((p.lane||414)+((input.down?1:0)-(input.up?1:0))*125*dt,LANES[0],LANES[2]);
  if(!s.jump||s.crash>0)turn.reset(p);
  s.landing=Math.max(0,(s.landing||0)-dt);s.jumpAge=s.jump>0?(s.jumpAge||0)+dt:0;if(input.jumpPressed&&p.jumps<(p.maxJumps||2)){turn.press(p);s.jumpV=310;p.jumps++;event(s,'jump');}if(s.jump>0||s.jumpV>0){s.jumpV-=760*dt;s.jump=Math.max(0,s.jump+s.jumpV*dt);if(!s.jump){s.landing=.24;s.jumpV=0;p.jumps=0;burst(s,p.x,p.lane,24,'dust');event(s,'land');}}
  p.y=p.lane-s.jump;p.grounded=s.jump===0;turn.advance(p,dt);p.facing=1;p.vx=(input.right?speed:0)-(input.left?back:0);
  const old=s.distance,travel=crashTravel===undefined?dt*(input.run?100:72):crashTravel/5;const held=Chopper.fighting(s);if(!held)s.distance=Math.min(LENGTH,s.distance+travel);
  // El Buitre corta el paso: la calzada sigue corriendo, pero no se avanza hasta derribarlo.
  if(Chopper.due(s,old)){s.distance=Chopper.AT;s.enemies.push(...Chopper.create(s));event(s,'chopper');}
  // Asphalt and world obstacles share the same displacement, including turbo and recovery.
  const roadTravel=(s.distance-old)*5;s.scroll+=old<LENGTH&&!held?roadTravel:travel*5;
  for(let next=s.wave+1;next<=Math.floor(s.distance/260)&&next<=WAVES;next++){s.wave=next;const n=spawn(s,next);if(!s.awarded.has(n.id)){
    if(n.rear){n.targetX=Math.min(900,Math.max(n.targetX,p.x+160));event(s,'rear',{lane:n.y});}
    s.enemies.push(n);
   }supply(s,supplyKind(next),[3,5,4,6,9][next%5],'road-supply-'+next,1160,LANES[(next+1)%3]);}
  for(const cp of CHECKPOINTS)if(old<cp&&s.distance>=cp&&s.checkpoint<cp){s.checkpoint=cp;event(s,'checkpoint');}
  for(const o of s.obstacles){let x=220+(o.distance-s.distance)*5-(o.slip||0);if(held&&x<1160){o.slip=(o.slip||0)+travel*5;x-=travel*5;}o.x=x;
   if(o.used||Math.abs(x-p.x)>(o.type==='ramp'?96:60)||Math.abs(o.lane-p.lane)>(o.type==='ramp'?26:20)||s.jump>35)continue;o.used=true;
   if(o.type==='ramp'){s.jumpV=input.run?540:460;s.jump=7;p.y=p.lane-s.jump;p.grounded=false;p.jumps=1;event(s,'jump');event(s,'warning',{text:'¡RAMPA! Mantén el impulso en el aire'});}
   // A pothole always throws the bike, even when a shield or a recent hit spares the damage.
   else{
    hurt(s,p,e,Dano.foe.crash);s.fatalCrash=e.dead;s.crash=e.dead?.94:CRASH_TIME;s.crashAge=0;s.crashLift=s.jump;s.crashSpeed=input.run?500:CRUISE;
    s.jump=s.jumpV=s.shotFlash=s.ram=0;turn.reset(p);s.boost=false;p.y=p.lane;p.grounded=true;p.jumps=0;
    event(s,'warning',{text:p.form==='tank'?'¡BACHE! Enderezando las orugas…':'¡BACHE! La moto derrapa…'});
    if(e.dead){updateEffects(s,p,dt);return s.events;}
   }
  }
  if(s.distance>=LENGTH&&!s.boss.active){s.boss.active=true;for(let k=0;k<GUARDS;k++){const n=guard(s,k);if(!s.awarded.has(n.id))s.enemies.push(n);}event(s,'boss');event(s,'warning',{text:'JEFE · EL DEVORADOR DE ASFALTO'});}
  if(s.boss.active||held){s.supplyAge+=dt;if(s.supplyAge>11){s.supplyAge=0;supply(s,'ammo',s.time%22<11?3:5,'boss-ammo-'+Math.floor(s.time),1000,p.lane);}}
  attack(s,p,e,input);updateBoss(s,p,e,dt);Chopper.update(s,p,e,dt,{event,burst,parts,supply});
  for(const n of s.enemies){if(n.chopper)continue;n.age+=dt;n.hit=Math.max(0,n.hit-dt);n.flash=Math.max(0,n.flash-dt);n.shock=Math.max(0,(n.shock||0)-dt);n.frozen=Math.max(0,n.frozen-dt);n.slow=Math.max(0,n.slow-dt);if(n.poison>0){n.poison-=dt;damage(n,dt*.6);}if(n.hp<=0){if(!s.awarded.has(n.id)){s.awarded.add(n.id);event(s,'points',{id:n.id,amount:n.type==='jeep'?250:100,text:n.type==='jetSoldier'?'Soldado aéreo neutralizado':'Vehículo destruido',wreck:n.type,x:n.x});if(n.type!=='jetSoldier')parts(s,n);burst(s,n.x,n.y-35,65);}n.x-=230*dt;n.death+=dt;if(n.type==='jetSoldier')n.y=Math.min(500,n.y+(100+n.death*320)*dt);continue;}
   if(n.fighterStagger>0){const step=Math.min(dt,n.fighterStagger);n.fighterStagger-=step;n.x+=n.fighterPush*step;continue;}
   // When the rig arrives the escort clears the road for it instead of piling up on top.
   if(s.boss.active&&!n.guard){if(n.type==='jetSoldier')n.y-=150*dt;else n.x+=(120+n.age*8)*dt;if(n.x-n.w/2>960||n.y<0)n.leftRoad=true;continue;}
   if(n.kind==='road'&&n.type==='jetSoldier')n.y=240+Math.sin(n.age*2.2)*35;if(n.frozen>0||p.cloak>0)continue;const factor=(n.slow>0?.35:1)*tune('enemies.speed',1);if(n.age>16&&!n.guard)n.targetX=-220;else if(n.rear&&n.x<p.x+100)n.targetX=Math.max(n.targetX,Math.min(900,p.x+160));
   n.x+=clamp((n.targetX-n.x)*.65,-780,n.rear?255:780)*dt*factor;n.x+=Math.sin(n.age*1.7)*dt*15;n.shot-=dt*(n.slow>0?.35:1);if(n.x<940&&n.x>80&&n.shot<=0&&(!n.rear||enemyMuzzle(n).x>p.x+32)){
      if((n.type==='jetSoldier'||n.type==='sidecar'&&!n.rear)&&!s.grenades.some(g=>!g.friendlyDamage)&&!n.justLobbed){
        const hand=enemyMuzzle(n),flight=.78,fuse=.78,roadSpeed=dt>0?travel*5/dt:0;
        const lane=n.type==='jetSoldier'?p.lane:n.y;
        s.grenades.push(Grenades.lob(s.scroll+hand.x,lane,lane-hand.y,
          s.scroll+p.x+roadSpeed*(flight+fuse),p.lane,62,{flight,fuse,depth:.52,rise:62}));
        n.justLobbed=true;n.shot=2.4;event(s,'warning',{text:'¡Granada en la calzada!'});
      }else{fireEnemy(s,n,p);n.justLobbed=false;n.shot=(n.type==='jeep'?.7:n.type==='sidecar'?1:1.8)*tune('enemies.reload',1);}
    }
   // Riders can reach across a gap when riding abreast. Overlapping wheel tracks still collide.
   const track=p.form==='fighter'?13:28;
   if((!n.rear||n.age>1.25)&&Math.abs(p.x-n.x)<n.w/2+35&&Math.abs(p.y-n.y)<track&&s.jump<55)hurt(s,p,e,Dano.foe.knife,n.x);
  }
  s.enemies=s.enemies.filter(n=>n.chopper?!n.gone:n.x>-180&&n.death<2.8&&!n.leftRoad);
  for(const m of s.mines){m.age+=dt;m.life-=dt;m.x-=travel*5;if(m.age>.65&&Math.abs(m.x-p.x)<32&&Math.abs(m.y-p.lane)<25&&s.jump<38){hurt(s,p,e,Dano.foe.mine,m.x);m.life=0;burst(s,m.x,m.y-5,55);}}s.mines=s.mines.filter(m=>m.life>0&&m.x>-80);
  const prey=[...s.enemies,...(s.boss.active&&s.boss.phase!=='entry'?[s.boss]:[])];
  for(const b of s.bullets){
   if(Gold.flame(b,s.bullets,prey,dt))continue;
   if(b.guided)Prize.steer(b,prey,dt);
   if(Prize.ride(b,dt)){if(b.life<=0)blast(s,b);continue;}
   if(b.limpet)b.age=(b.age||0)+dt;
   const ox=b.x,oy=b.y;b.life-=dt;b.vy+=(b.gravity||0)*dt;b.x+=b.vx*dt;b.y+=b.vy*dt;if(Prize.cling(b,prey,ox,oy))continue;
   if(b.tankMissile)b.age+=dt;
   // Los cohetes del Buitre estallan en la marca que anunciaron.
   if(b.enemy&&b.ground&&b.y>=b.ground&&b.vy>0){b.life=0;burst(s,b.x,b.ground,64);event(s,'rocketHit',{x:b.x});if(Math.abs(b.x-p.x)<62&&Math.abs(b.ground+6-p.lane)<26&&s.jump<60&&!(p.cloak>0))hurt(s,p,e,b.damage||Dano.foe.chopperRocket,b.x);continue;}
  if(b.enemy){if(swept(b,{x:p.x,y:p.y,w:70,h:80},ox,oy)){if(p.cloak>0||A.reflect(p,b))continue;hurt(s,p,e,b.damage||Dano.foe.rifle,b.x-b.vx);b.life=0;burst(s,b.x,b.y,18);}}else{const victims=[...s.enemies,...(s.boss.active&&s.boss.phase!=='entry'?[s.boss]:[])];for(const n of victims)if(n.hp>0&&swept(b,n,ox,oy)){if(b.slot===6||b.slot===9)blast(s,b);else{damage(n,b.damage||1);burst(s,b.x,b.y,17);}b.life=0;break;}if(b.life>0&&b.slot===9&&!b.plasma&&b.y>=(b.groundLane??490)&&b.vy>=0){
       s.grenades.push(Grenades.landed(s.scroll+b.x,b.groundLane??490,62,.52,b.damage));b.life=0;
     }else if(b.life>0&&b.plasma&&b.y>490){blast(s,b);b.life=0;}}
  }
  s.bullets=s.bullets.filter(b=>b.life>0&&b.x>-100&&b.x<1100&&b.y>-150&&b.y<600);
  for(const g of s.grenades)if(Grenades.advance(g,dt)){
    burst(s,g.tx-s.scroll,g.ty,60);
    if(g.friendlyDamage){
      for(const n of [...s.enemies,...(s.boss.active?[s.boss]:[])]){
        const x=clamp(g.tx-s.scroll,n.x-n.w/2,n.x+n.w/2);
        if(n.hp>0&&Grenades.inside(g,s.scroll+x,n.y))damage(n,g.friendlyDamage);
      }
    }else if(Grenades.inside(g,s.scroll+p.x,p.lane,s.jump))hurt(s,p,e,Dano.foe.grenade,g.tx-s.scroll);
  }
  s.grenades=s.grenades.filter(g=>!Grenades.spent(g));
  for(const pool of s.pools){pool.life-=dt;pool.x-=travel*5;for(const n of s.enemies)if(n.hp>0&&Math.abs(n.x-pool.x)<n.w/2+45&&Math.abs(n.y-pool.y)<32){n.slow=Math.max(n.slow,.4);damage(n,dt*.75);}}s.pools=s.pools.filter(f=>f.life>0&&f.x>-100).slice(-12);
  for(const item of s.pickups)item.x-=travel*5;collect(s,p,e);s.pickups=s.pickups.filter(i=>!i.taken&&i.x>-60);
  if(s.boss.active&&s.boss.hp<=0){turn.reset(p);e.dead=false;e.hp=Math.max(1,e.hp);e.invincible=15;e.weaponAction=null;s.ending=0;s.bullets=[];s.grenades=[];s.mines=[];s.enemies=[];s.pickups=[];parts(s,s.boss,18);burst(s,s.boss.x,s.boss.y-90,180);if(!s.awarded.has('road-rig')){s.awarded.add('road-rig');event(s,'points',{id:'road-rig',amount:6000,text:'El convoy ha caído'});}p.tankUnlocked=true;event(s,'unlock',{form:'tank'});event(s,'ending');}
  updateEffects(s,p,dt);return s.events;
 }
 function updateEffects(s,p,dt){
  for(const f of s.effects){
   f.life-=dt;
   if(f.color!=='ray')continue;
   if(s.crash||s.ending>=0||p.form!=='zombie'||p.transform>0){f.life=0;continue;}
   const palm=zombiePalm(s,p);
   f.x=palm.x;f.y=palm.y;
   f.toX=f.target?f.target.x-(f.aim?.x<0?-1:1)*(f.target.w/2-12):palm.x+400*(f.aim?.x??1);
   f.toY=f.target?f.target.y-f.target.h*.65:palm.y+400*(f.aim?.y||0);
  }
  s.effects=s.effects.filter(f=>f.life>0).slice(-90);for(const part of s.parts){part.age+=dt;part.life-=dt;part.x+=part.vx*dt;part.vy+=380*dt;part.y+=part.vy*dt;part.rotation+=dt*3;if(part.y>480){part.y=480;part.vy=-Math.abs(part.vy)*.35;}}s.parts=s.parts.filter(p=>p.life>0).slice(-60);}
 function snapshot(s){return{elapsed:s.elapsed,distance:s.distance,checkpoint:s.checkpoint,awarded:[...s.awarded],collected:[...s.collected],taken:[...s.taken],complete:s.complete,ending:s.ending>=0};}
 function retry(s){const result=create({...snapshot(s),distance:s.checkpoint,complete:false,ending:false},s.difficulty,s.bossDifficulty);result.intro=INTRO;return result;}
 // Cambio de dificultad o de balance con la persecución en marcha: cada uno conserva su
 // fracción de vida, así que nadie se cura ni cae por mover un control.
 function rescale(s,health,bossHealth=health){
  const fit=(n,ratio)=>{n.hp*=ratio;n.maxHp*=ratio;};
  for(const n of s.enemies)fit(n,health/s.difficulty);
  fit(s.boss,bossHealth/s.bossDifficulty);s.difficulty=health;s.bossDifficulty=bossHealth;return s;
 }
 // Saltar la presentación deja la carretera lista para jugar.
 function skipIntro(s){if(s.intro<INTRO)s.intro=INTRO;return s;}
 // Cifras del parte final. Los vehículos cuentan por identidad, no por los que hay en pantalla.
 function tally(s){const fallen=[...s.awarded].filter(id=>/^road-\d+$/.test(id)).length;return{fallen,total:WAVES,stars:s.collected.size,starTotal:STARS,seconds:s.elapsed};}
 const api={vehicleSize,create,update,snapshot,retry,skipIntro,tally,rescale,endingSpeed,brakeShare,spawn,enemyMuzzle,hurt,damage,swept,riderPose,gunPose,gunMuzzle,fighterMount,soldierMuzzle,zombiePalm,mountedEyes,RIDER_WIDTH,CRASH_TIME,AHEAD,BACK,LENGTH,LANES,CHECKPOINTS,STARS,WAVES,INTRO,ENDING,CRUISE,JET_SCALE,GUARDS,guard};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ArcadeRoadWar=api;
})(typeof window!=='undefined'?window:globalThis);
