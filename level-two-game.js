(() => {
  'use strict';
  if(window.ArcadeCampaign?.guardEntry && !ArcadeCampaign.guardEntry('m2'))return;
  const L=ArcadeLevelTwo,P=ArcadePhysics,canvas=document.getElementById('level-two'),ctx=canvas.getContext('2d');
  const menu=document.getElementById('level-two-menu'),play=document.getElementById('play-two'),message=document.getElementById('level-two-message'),context=document.getElementById('context-two');
  const audio=ArcadeAudio.create(),keys=new Set(),queue=new Set(),firePointers=new Set(),camera={x:0,y:0},images={};
  let paused=true,loaded=false,started=false,last=0,accumulator=0,renderer,saveAge=0,shotWait=0,mode={},doorLatch=false,mainMenu=null,queuedAim=null,leavingMission=false,pointer=null;
  const fireBuffer=ArcadeArsenal.createFireBuffer();
  const story=window.ArcadeMissionTwoStory?.mount(canvas.parentElement);let briefed=false,gotMk2=false,outro=null,returnAge=0;
  const presentation=window.ArcadeBossPresentation?.create(canvas.parentElement,canvas),staged={};
  const indicators=window.ArcadeCombatHud?.create({canvas,host:canvas.parentElement});
  const storageKey='cap-dollar.mission-two.v1';
  function load(){try{const value=JSON.parse((window.ArcadeDeveloperMode?.storage(localStorage)||localStorage).getItem(storageKey)||'null');return value&&typeof value==='object'&&!Array.isArray(value)?value:{};}catch{return{};}}
  const entry=new URLSearchParams(location.search).get('entry'),fresh=entry==='select'||entry==='campaign';
  const saved=fresh?{}:load();
  // El cementerio se acortó: una partida de antes se reanuda en el punto equivalente.
  if(!saved.inside)saved.x=L.resume(saved.x,saved.map);if(saved.storm)saved.storm.x=L.resume(saved.storm.x,saved.map);
  if(Number.isFinite(saved.storm?.hp)&&saved.map!==2)saved.storm.hp*=2;
  let store;try{store=window.ArcadeDeveloperMode?.storage(localStorage)||localStorage;}catch{store={getItem:()=>null,setItem:()=>{}};}
  const campaign=ArcadeCampaign.loadout(store,entry,saved);
  const stats=ArcadeMissionCombat.create(ArcadeCampaign.inventory(campaign.inventory)),powers=ArcadePowers.create(),soundEvents=ArcadeSoundEvents.create(audio);
  for(const [id,time] of Object.entries(campaign.cooldowns||{}))if(Number.isFinite(time)&&time>0)powers.cooldowns[id]=time;
  const checkpoints=ArcadeCheckpoints.create(2,[],saved.checkpoints);
  const defeated=Array.isArray(saved.defeated)?saved.defeated:[];
  // Los jefes siguen su propio ajuste de balance; sin él, el de la dificultad.
  function bossScale(id){const level=ArcadeDifficulty.get(id);return level.bossHealth??level.health;}
  const king=ArcadeMausoleumKing.create(saved.king||{},bossScale(ArcadeDifficulty.load(store))),interiorEnemies=ArcadeMausoleumKing.interiorEnemies(Array.isArray(saved.interiorDefeated)?saved.interiorDefeated:[]),kingAtlases={};
  const storm=ArcadeStormZombie.create(saved.storm||{});
  const cemetery=window.ArcadeCemeteryEvents?.create(saved.cemetery||{},defeated)||null;
  const cars=ArcadeWreckedCars.restore(L.wreckedCars(),saved.cars);
  const cityTank=ArcadeCityTank.create(saved.tank||{},bossScale(ArcadeDifficulty.load(store)));
  const streetGeometry=L.geometry(false);
  const obstacles=[...streetGeometry.platforms.filter(p=>!p.airship),...(cemetery?.platforms||[])];
  const loot=ArcadeMissionTwoLoot.create(obstacles,Number.isFinite(saved.lootSeed)?saved.lootSeed:Math.floor(Math.random()*4294967296),saved.loot||{});
  const cityEnemies=[...ArcadeMissionCombat.cityEnemies(defeated),...ArcadeCemeteryZombies.create(defeated,obstacles,[...loot.weapons,...loot.stars,...loot.medkits,...loot.fuelTanks]),...ArcadeCemeteryBat.createAll(defeated),storm];
  stats.enemies=cityEnemies;
  const score=ArcadeScore.create();score.total=campaign.score||0;for(const n of [...cityEnemies,...interiorEnemies])if(n.hp<=0)score.awarded.add('soldiers:'+n.id);
  for(const id of cemetery?.pit.kills||[])score.awarded.add('soldiers:'+id);
  for(const w of loot.weapons)if(w.taken)score.awarded.add('weapons:'+w.id);
  for(const kit of loot.medkits)if(kit.taken)score.awarded.add('health:'+kit.id);
  for(const tank of loot.fuelTanks)if(tank.taken)score.awarded.add('fuel:'+tank.id);
  ArcadeProgression.carryStars(ArcadeProgression.load(store),'m2',{list:loot.stars});
  for(const star of loot.stars)if(star.taken)score.awarded.add('challenge:city-star:'+star.id);
  if(loot.stars.every(s=>s.taken))score.awarded.add('challenge:city-stars-all');
  if(cityTank.hp<=0)score.awarded.add('challenge:city-tank');if(king.defeated)score.awarded.add('challenge:mausoleum-king');
  const player=P.createPlayer(),state={player,time:Number.isFinite(saved.elapsed)?Math.max(0,saved.elapsed):0,inside:!!saved.inside,geometry:null,bullets:[],fade:0,waters:L.CRATERS.map(ArcadeWaterCrater.create)};
  Object.assign(P.WORLD,L.WORLD);
  function configure(inside,x){
    pointer?.release();
    state.inside=inside;state.geometry=inside?L.geometry(true):{...streetGeometry,platforms:streetGeometry.platforms.slice()};if(!inside){state.geometry.platforms=state.geometry.platforms.filter(p=>p.kind!=='wreck');state.geometry.cars=cars;state.geometry.platforms.push(...cars.flatMap(c=>c.platforms));for(const c of cars)c.collisionStage=null;ArcadeWreckedCars.sync(cars,state.geometry.platforms,loot.weapons);
      // Tombs are climbable; an unfinished ambush always restarts with its gates down.
      if(cemetery){state.geometry.platforms.push(...cemetery.platforms);if(cemetery.pit.state==='fight')ArcadeCemeteryEvents.leavePit(cemetery,cityEnemies,state.geometry.platforms);}}stats.cars=inside?[]:cars;stats.onWreck=c=>{if(c.hp>0)return;stats.explosions.push({x:c.x+c.w*.55,y:c.y-22,life:1.05,duration:1.05,radius:105,kind:'rocket'});audio.play('explosion',{gain:.6*ArcadeSoundEvents.spatial({x:c.x+c.w/2,y:c.y},player).gain});};stats.damageCar=(id,shot,amount,at)=>{const c=stats.cars.find(c=>c.id===id);if(!c)return;const top=Math.min(...c.platforms.map(p=>p.y));if(ArcadeWreckedCars.hit(c,shot,amount,ArcadeWreckedCars.spot({x:c.x,y:top,w:c.w,thickness:c.y-top},at,c.marks.length)))stats.onWreck(c);};stats.enemies=inside?interiorEnemies:cityEnemies;stats.king=inside?king:null;stats.tank=inside?null:cityTank;stats.pickups=inside?[]:loot.weapons;stats.medkits=inside?[]:loot.medkits;stats.bullets=[];stats.playerPlasma=[];stats.playerPools=[];stats.plasmaDrips=[];stats.zombieEffects=[];stats.explosions=[];stats.debris=[];stats.weaponAction=null;Object.assign(powers,ArcadePowers.create(),{cooldowns:powers.cooldowns});P.WORLD.width=inside?L.INTERIOR_WIDTH:L.WORLD.width;
    ArcadeZombieForm.setBody(player,player.form);if(inside)window.VeladaPuerta?.widen(P.WORLD,state.geometry.platforms,king.defeated);
    Object.assign(player,{x:Math.max(30,Math.min(P.WORLD.width-30,x)),y:620,vx:0,vy:0,grounded:true,ground:state.geometry.platforms[0],rope:null,ladder:null,jumps:0,jetpack:false,heroFlight:false,crouching:false,cloak:0,fighterImpact:null,fighterPose:0,transform:0,transformFrom:null,burrow:null,burrowLatch:false,claw:0,kick:0,kickAir:false,ramCooldown:0,ramBuffer:0,wolfSprintJump:false,zombiePose:0,slide:0,landing:0,hurt:0,fallPeak:620,fallDamage:0,ram:null,ramLatch:false,ramKickLatch:false,idleTime:0,wolfAttack:null,wolfChain:null,wolfQueued:null,wolfFireHeld:false,wolfKickHeld:false});
    if(!inside)window.ArcadeTankGate?.sync(state.geometry.platforms,cityTank);
    player.y=P.surfaceY(state.geometry.platforms[0],player.x);player.fallPeak=player.y;
    P.step(player,{},0,state.geometry.platforms);
    camera.x=Math.max(0,Math.min(P.WORLD.width-canvas.width,player.x-canvas.width*.35));camera.y=620-canvas.height*.84;
    state.bullets=[];state.fade=1;
  }
  const respawnPoint=()=>ArcadeCheckpoints.spawn(checkpoints,{inside:false,x:240,y:620});
  if(!fresh&&Number.isFinite(saved.x))story?.radio.state.seen.add('start');
  configure(saved.dead?respawnPoint().inside:state.inside,saved.dead?respawnPoint().x:Number.isFinite(saved.x)?saved.x:160);ArcadeProgression.protect(player,saved.dead?ArcadeProgression.RESPAWN_SECONDS:(saved.respawnProtection||0));
  state.weather=window.ArcadeWorldLighting?.create();state.fade=0;state.checkpoints=checkpoints;state.combat=stats;state.loot=loot;state.king=king;state.storm=storm;state.gate=window.ArcadeMausoleumGate?.create(storm.hp<=0)||null;
  // Dificultad y ajustes de balance sobre toda la misión: tropa, subjefes, rey y daño recibido.
  function applyDifficulty(id){
    const scale=bossScale(id),fraction=cityTank.maxHp?cityTank.hp/cityTank.maxHp:0;
    ArcadeDifficulty.apply({...stats,enemies:[...cityEnemies,...interiorEnemies]},id);ArcadeDifficulty.applyPlayerDamage(stats,id);
    ArcadeDifficulty.scaleEnemy(storm,{health:scale},ArcadeStormZombie.HP);
    cityTank.maxHp=Math.max(1,Math.round(ArcadeCityTank.HP*scale));cityTank.hp=cityTank.maxHp*fraction;ArcadeMausoleumKing.rescale(king,scale);
  }
  applyDifficulty(ArcadeDifficulty.load(store));
  const profile=ArcadeProgression.load(store);if(fresh)ArcadeProgression.beginWorld(profile);ArcadeProgression.apply(profile,player,stats,true);
  if(saved.storm?.rewarded===true||(saved.storm?.rewarded===undefined&&storm.hp<=0&&(profile.zombieUnlocked||saved.zombieUnlocked)))score.awarded.add('challenge:storm-zombie');
  if(fresh||!Number.isFinite(saved.x)||saved.dead)stats.hp=stats.maxHp;
  else if(Number.isFinite(campaign.life))stats.hp=Math.max(1,Math.min(stats.maxHp,campaign.life));
  if(Number.isFinite(campaign.fuel))player.fuel=Math.min(player.fuelMax,campaign.fuel);
  player.shield=fresh?0:campaign.shield??profile.shield;
  let arrivalAge=0,arrival=fresh||!Number.isFinite(saved.x)||saved.landed===false?ArcadeParachute.sample(0):null;
  state.civilians=arrival?L.createCivilians():[];
  if(saved.zombieUnlocked||campaign.zombieUnlocked){profile.zombieUnlocked=true;player.zombieUnlocked=true;}
  if(!arrival)ArcadeZombieForm.restoreBody(player,saved.form,true);
  player.formCooldown=Math.max(0,Math.min(5,Number(saved.formCooldown??campaign.formCooldown)||0));
  if(arrival){player.x=arrival.x;player.y=arrival.y;player.grounded=false;}
  window.ArcadeDeveloperMode?.prepare(profile,player,stats,powers);
  window.__arcadeSlot=()=>stats.inventory.selected;
  // Un ajuste de balance vale desde el momento en que se mueve su control.
  window.ArcadeBalance?.subscribe(()=>{ArcadeProgression.apply(profile,player,stats);applyDifficulty(ArcadeDifficulty.load(store));});
  const wheel=ArcadeCharacterWheel.create(document.getElementById('characters-two'),switchForm);
  function switchForm(target){if(paused||arrival?.active||outro)return;if(!ArcadeZombieForm.change(stats,player,target)){if(player.formCooldown>0)notify('Transformación disponible en '+Math.ceil(player.formCooldown)+' s');return;}audio.play('whiteRoar',{gain:.3});notify('Forma de '+ArcadeZombieForm.label(player.form)+' · T en 2 s');save();wheel.update(player.form,true,true,player.zombieUnlocked,player.formCooldown,player.robotUnlocked,player.tankUnlocked,player.fighterUnlocked,player.heroUnlocked);}
  function save(){if(leavingMission)return;if(stats.dead)ArcadeProgression.loseLife(profile,stats,storageKey);try{profile.shield=player.shield;ArcadeProgression.save(profile,store);const carry={formCooldown:player.formCooldown||0,zombieUnlocked:!!player.zombieUnlocked,robotUnlocked:!!player.robotUnlocked,tankUnlocked:!!player.tankUnlocked,fighterUnlocked:!!player.fighterUnlocked,score:score.total,life:stats.hp,fuel:player.fuel,shield:player.shield,inventory:stats.inventory,cooldowns:powers.cooldowns};store.setItem(storageKey,JSON.stringify({...carry,map:2,respawnProtection:player.respawnProtection,elapsed:state.time,checkpoints:ArcadeCheckpoints.snapshot(checkpoints),x:player.x,inside:state.inside,form:player.form,landed:!arrival?.active,dead:stats.dead,defeated:cityEnemies.filter(n=>n.hp<=0).map(n=>n.id),interiorDefeated:interiorEnemies.filter(n=>n.hp<=0).map(n=>n.id),cars:cars.map(c=>c.hp),king:ArcadeMausoleumKing.snapshot(king),storm:{x:storm.x,hp:storm.hp/storm.maxHp*ArcadeStormZombie.HP,rewarded:score.awarded.has('challenge:storm-zombie')},tank:{x:cityTank.x,hp:cityTank.hp},lootSeed:loot.seed,loot:ArcadeMissionTwoLoot.snapshot(loot),cemetery:cemetery?ArcadeCemeteryEvents.snapshot(cemetery):undefined}));ArcadeCampaign.write(store,{...carry,level:2,arrival:!!arrival?.active});}catch{}}
  // Vega espera fuera desde que cae el rey: pickup.age cuenta desde que asoma el helicóptero.
  let pickup=king.defeated&&!state.inside&&window.ArcadeMissionTwoOutro?{age:9}:null,upHeld=false,skipSecret=false;
  if(pickup)stats.enemies=[];
  let noticeAge=0,notice='';const oak=window.VeladaPuerta?.create();let oakSeen=king.defeated;
  function notify(text){notice=text;noticeAge=3;context.textContent=text;}
  function chooseWeapon(slot){if(outro)return;if(['fighter','hero','tank'].includes(player.form))return;if(player.form==='robot'&&(slot<3||slot>9)){notify('Robot · Elige un arma de disparo');return;}if(paused||arrival?.active||player.transform>0)return;if(player.form==='wolf'||player.form==='zombie'){notify('Vuelve al soldado con T para usar armas.');return;}if(ArcadeArsenal.selectWeapon(stats.inventory,slot,player.form)){save();hud.update(false);}else notify('Todavía no has recogido esa arma.');}
  function cycleWeapon(step){const inv=stats.inventory,list=inv.owned.filter(s=>ArcadeArsenal.canEquip(player.form,s)).sort((a,b)=>a-b);if(list.length)chooseWeapon(list[(list.indexOf(inv.selected)+step+list.length)%list.length]);}
  const hud=ArcadeMissionHud.create({hints:true,player,encounter:stats,profile,powers,canvas,audio,score:()=>score.total,onSelect:chooseWeapon,onPersist:save});
  function controls(){return{left:keys.has('KeyA')||keys.has('ArrowLeft'),right:keys.has('KeyD')||keys.has('ArrowRight'),up:keys.has('KeyW')||keys.has('ArrowUp')||queue.has('up'),down:keys.has('KeyS')||keys.has('ArrowDown'),run:keys.has('ShiftLeft')||keys.has('ShiftRight'),jumpPressed:queue.has('jump'),jumpHeld:queue.has('jump')||keys.has('Space'),hookPressed:queue.has('hook'),jetpackPressed:queue.has('jet'),...ArcadeArsenal.triggerInput(keys,firePointers.size>0,queue.has('fire')),kick:player.form!=='robot'&&(queue.has('kick')||keys.has('KeyL'))};}
  // Teclado, mando y táctil, con la mira del mouse encima si es lo último que se ha usado.
  function commands(){const raw=window.ArcadeControls?.decorate(controls())||controls();return pointer?pointer.apply(raw,player,stats.inventory.selected):raw;}
  function pause(){if(!loaded)return;pointer?.release();paused=true;player.wolfQueued=null;keys.clear();firePointers.clear();queue.clear();queuedAim=null;fireBuffer.clear();save();menu.hidden=false;canvas.inert=true;audio.rest();wheel.update(player.form,true,true,player.zombieUnlocked,player.formCooldown,player.robotUnlocked,player.tankUnlocked,player.fighterUnlocked,player.heroUnlocked);play.textContent='Continuar';document.getElementById('level-two-title').textContent='Partida en pausa';message.textContent='Tu partida queda detenida mientras consultas el menú.';document.getElementById('pause-options').hidden=false;document.getElementById('shop').hidden=true;document.getElementById('shortcuts').hidden=true;const shortcuts=document.getElementById('show-shortcuts');shortcuts.textContent='Ver controles';shortcuts.setAttribute('aria-expanded','false');play.focus();}
  play.onclick=()=>{if(!loaded)return;if(ArcadeProgression.restartLives(profile,store,storageKey)){leavingMission=true;location.assign('level-two.html?entry=select');return;}
    // A fresh drop opens with the animated briefing; resuming goes straight to play.
    if(story&&!briefed&&!stats.dead&&arrival?.active&&arrivalAge===0){briefed=true;menu.hidden=true;story.briefing(()=>play.click());return;}
    if(stats.dead){indicators?.reset();stats.dead=false;stats.hp=stats.maxHp;stats.lifeLost=false;ArcadeProgression.protect(player);player.hurt=0;stats.bullets=[];stats.explosions=[];const cp=respawnPoint();configure(cp.inside,cp.x);Object.assign(king,ArcadeMausoleumKing.create(ArcadeMausoleumKing.snapshot(king),king.healthScale));save();}started=true;paused=false;menu.hidden=true;canvas.inert=false;keys.clear();firePointers.clear();queue.clear();queuedAim=null;fireBuffer.clear();audio.unlock();audio.setRunning(true);wheel.update(player.form,true,arrival?.active||player.transform>0,player.zombieUnlocked,player.formCooldown,player.robotUnlocked,player.tankUnlocked,player.fighterUnlocked,player.heroUnlocked);canvas.focus();};
  document.getElementById('pause-two').onclick=()=>paused?play.click():pause();
  document.getElementById('show-shortcuts').onclick=()=>{const panel=document.getElementById('shortcuts'),button=document.getElementById('show-shortcuts');panel.hidden=!panel.hidden;button.textContent=panel.hidden?'Ver controles':'Ocultar controles';button.setAttribute('aria-expanded',String(!panel.hidden));};
  document.getElementById('restart').onclick=()=>{if(loaded)location.assign('level-two.html?entry=select');};
  mainMenu=window.ArcadeMainMenu?.create({mission:2,resumeAvailable:Number.isFinite(saved.x),soundControls:document.querySelector('.sound-controls'),tutorial:window.ArcadeTutorial?.create(store),difficulty:ArcadeDifficulty.load(store),
    onPlay(){play.click();},onPause(){pause();menu.hidden=true;},onSound(){audio.rest();},onSelectMission(){save();started=false;},
    onDifficulty(id){applyDifficulty(id);updateObjectives();return ArcadeDifficulty.save(id,store);}});
  document.getElementById('open-main-menu').onclick=()=>mainMenu?.show();
  function queueFire(){queue.add('fire');fireBuffer.press(stats.inventory.selected);queuedAim=ArcadeArsenal.aimDirection(ArcadeArsenal.aimInput(commands(),player),player.facing);}
  function press(code){
    if(paused)return;if(outro){if(code==='Space'||code==='Enter')outro.age=Math.max(outro.age,ArcadeMissionTwoOutro.DURATION);return;}if(arrival?.active){if(code==='KeyS'||code==='ArrowDown')keys.add(code);return;}keys.add(code);
    if(code==='BracketRight'||code==='BracketLeft')cycleWeapon(code==='BracketRight'?1:-1);if(/^Digit[0-9]$/.test(code))chooseWeapon(Number(code.slice(-1))||10);if(/^Numpad[0-9]$/.test(code))chooseWeapon(Number(code.slice(-1))||10);if(code==='KeyL'){if(player.form==='robot'){ArcadeRobotForm.cycle(stats.inventory);save();}else queue.add('kick');}if(code==='KeyT')switchForm();if(code==='KeyF')queue.add('jet');
    if(code==='Space')queue.add('jump');if(code==='KeyE')queue.add('hook');if(ArcadeArsenal.fireKeys.includes(code))queueFire();if(code==='KeyW'||code==='ArrowUp')queue.add('up');
  }
  window.addEventListener('keydown',e=>{
    if(mainMenu?.isOpen()||story?.briefingOpen())return;
    const code=ArcadeArsenal.controlCode(e);
    if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Space',...ArcadeArsenal.fireKeys].includes(code))e.preventDefault();
    if(code==='Escape'||code==='KeyP'){if(!e.repeat){if(paused&&started)play.click();else pause();}return;}
    if(!paused&&!arrival?.active&&!outro)keys.add(code);
    if(!e.repeat)press(code);
  });
  window.addEventListener('keyup',e=>{keys.delete(ArcadeArsenal.controlCode(e));keys.delete(e.code);},true);
  // Mouse: el puntero apunta, el botón izquierdo dispara, el derecho lanza el ataque
  // secundario de cada forma, la rueda cambia de arma y su clic, de poder.
  const playable=()=>loaded&&!paused&&!stats.dead&&!arrival?.active&&!outro&&!waitingAtDoor&&!mainMenu?.isOpen();
  function secondary(down){
    const choice=window.ArcadeControls?.pointer?.().right||'auto',strikes=(player.form||'soldier')!=='soldier';
    const code=choice==='hook'?'KeyE':choice==='kick'||strikes?'KeyL':'KeyR';
    if(down&&playable()){if(code==='KeyR')ArcadeArsenal.askReload();else press(code);}else for(const id of ['KeyE','KeyL'])keys.delete(id);
  }
  pointer=window.ArcadeMouseAim?.bind(canvas,{enabled:playable,settings:()=>window.ArcadeControls?.pointer?.()||{aim:'free'},toWorld:p=>({x:p.x+camera.x,y:p.y+camera.y}),
    onPrimary(e){e.preventDefault?.();canvas.focus({preventScroll:true});canvas.setPointerCapture?.(e.pointerId);firePointers.add('mouse');queueFire();},
    onRelease:()=>firePointers.clear(),onSecondary:secondary,onWheel:step=>cycleWeapon(step),onMiddle:()=>ArcadeArsenal.askReload()})||null;

  window.addEventListener('blur',()=>{if(!paused&&!window.__keepRunning)pause();});document.addEventListener('visibilitychange',()=>{if(document.hidden&&!paused&&!window.__keepRunning)pause();});
  window.addEventListener('pagehide',()=>{if(started&&!leavingMission)save();});
  menu.addEventListener('keydown',e=>{if(e.key!=='Tab')return;const items=Array.from(menu.querySelectorAll('button,a,input')).filter(el=>!el.disabled&&!el.closest('[hidden]'));const i=items.indexOf(document.activeElement);e.preventDefault();items[(i+(e.shiftKey?-1:1)+items.length)%items.length]?.focus();});
  for(const button of document.querySelectorAll('[data-key]')){
    button.addEventListener('pointerdown',e=>{e.preventDefault();button.setPointerCapture(e.pointerId);press(button.dataset.key);});
    for(const event of ['pointerup','pointercancel','lostpointercapture'])button.addEventListener(event,()=>keys.delete(button.dataset.key));
  }
  // Each boss gets one entrance, one phase change and one fall; reloads skip what already happened.
  function stage(){if(!presentation)return;
    const once=(id,kind,title,subtitle)=>{if(staged[id])return;staged[id]=true;presentation[kind](title,subtitle);};
    if(staged.init===undefined){staged.init=true;if(cityTank.hp<=0)staged.tankIn=staged.tankOut=true;if(storm.hp<=0)staged.stormIn=staged.stormOut=true;if(king.defeated)staged.kingIn=staged.kingTwo=staged.kingOut=true;if(king.stage===2)staged.kingIn=staged.kingTwo=true;}
    if(!state.inside){
      if(cityTank.hp>0&&Math.abs(player.x-cityTank.x)<620)once('tankIn','intro','TANQUE DE ASEDIO','Subjefe · Avenida central');
      if(cityTank.hp<=0&&staged.tankIn)once('tankOut','defeat','TANQUE DESTRUIDO','La avenida queda libre');
      if(storm.hp>0&&Math.abs(player.x-storm.x)<620)once('stormIn','intro','HERALDO ELÉCTRICO','Subjefe · Guardián del umbral');
      if(storm.hp<=0&&staged.stormIn)once('stormOut','defeat','HERALDO ABATIDO','Las rejas del mausoleo se abren');
    }else{
      if(king.active&&!king.defeated)once('kingIn','intro','EL REY DE PIEDRA','Jefe · Señor del mausoleo');
      if(king.stage===2&&!king.defeated)once('kingTwo','phase','EL REY PUTREFACTO','Fase 2 · La coraza ha caído');
      if(king.defeated&&staged.kingIn)once('kingOut','defeat','EL REY HA CAÍDO','Misión 02 completada');
    }}
  // Graveyard set pieces report what happened; rewards, sound and messages live here.
  function graveyard(dt){
    const events=ArcadeCemeteryEvents.update(cemetery,{player,stats,enemies:cityEnemies,platforms:state.geometry.platforms,dt,inside:state.inside,hurt:ArcadeEncounter.hurtPlayer,damage:ArcadeEnemies.damage});
    for(const ev of events){
      if(ev.type==='stone'){audio.play('debris',{gain:.7});const d=ev.drop;
        if(d.kind==='ammo'){const n=window.ArcadeSecrets?.ammo(d.amount)??d.amount;stats.inventory.ammo[3]=(stats.inventory.ammo[3]||0)+n;notify('Lápida rota · +'+n+' balas de pistola');}
        else if(d.kind==='health'){stats.hp=Math.min(stats.maxHp,stats.hp+d.amount);player.healGlow=.7;notify('Lápida rota · +'+d.amount+' de vida');}
        else{ArcadeScore.bonus(score,{id:'stone:'+ev.stone.id,points:d.amount,label:'Reliquia',x:ev.stone.x,y:ev.stone.y-30});notify('Lápida rota · Reliquia +'+d.amount);}}
      else if(ev.type==='warn')audio.play('shield',{gain:.25,pan:Math.max(-.8,Math.min(.8,(ev.x-player.x)/300))});
      else if(ev.type==='strike'){audio.play('thunder',{gain:1,pan:Math.max(-.8,Math.min(.8,(ev.x-player.x)/300))});if(presentation)presentation.timeline.state.shake=Math.max(presentation.timeline.state.shake,.28);}
      else if(ev.type==='crow')audio.play('bat',{gain:.3});
      else if(ev.type==='pitStart'){audio.play('door',{gain:.9});notify('¡LA FOSA! Las rejas se cierran: resiste');}
      else if(ev.type==='pitWave')notify('La Fosa · Oleada '+ev.wave+' / '+ev.total);
      else if(ev.type==='pitAbort')notify('Has salido de la Fosa. Las rejas se abren.');
      else if(ev.type==='pitEnd'){audio.play('door',{gain:.9});ArcadeScore.bonus(score,{id:'pit',points:800,label:'La Fosa superada',x:ev.x,y:560});stats.hp=stats.maxHp;player.healGlow=.7;notify('La Fosa superada · Vida completa · +800');save();}
    }
  }
  function leaveForRoute(level){
    save();leavingMission=true;
    location.assign(ArcadeCampaign.enterRoute(level,store,player,stats,score,powers));
  }
  // Aviso pequeño, el mismo de la misión 01: no detiene la partida ni mueve al cazador de sitio.
  let secretTip=null;
  function askSecret(){
    if(!secretTip){secretTip=document.createElement('div');secretTip.id='secret-tip';secretTip.setAttribute('role','status');
  secretTip.innerHTML='<strong>¿Estás seguro?</strong><small>Aún te falta un secreto en esta misión</small><span><button type="button" data-go="1"><kbd></kbd>Sí, subir</button><button type="button"><kbd></kbd>Volver por él</button></span>';
  secretTip.onclick=e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.go){skipSecret=true;board();}secretTip.hidden=true;canvas.focus({preventScroll:true});};
    canvas.parentElement.append(secretTip);}
    const kbd=secretTip.querySelectorAll('kbd');kbd[0].textContent=window.ArcadeControls?.keyFor?.('up')||'W';kbd[1].textContent=window.ArcadeControls?.keyFor?.('down')||'S';secretTip.hidden=false;
  }
  const asked=()=>!!secretTip&&!secretTip.hidden;
  function hush(){if(secretTip)secretTip.hidden=true;}
  function board(){
    if(outro)return;const O=ArcadeMissionTwoOutro;hush();outro={age:O.boardFrom(player.x,L.ENTRANCE),shown:false,from:player.x};
    mode={};firePointers.clear();player.jumpTurn=null;stats.flash=0;notice='';noticeAge=0;context.textContent='';keys.clear();queue.clear();queuedAim=null;fireBuffer.clear();
  }
  // El helicóptero baja y espera. Se sube con ↑ junto a la cabina; si falta el secreto, primero pregunta.
  function boarding(input,dt){
    const O=ArcadeMissionTwoOutro;pickup.age+=dt;const s=O.waiting(pickup.age,L.ENTRANCE),far=Math.abs(player.x-s.pick);
    audio.loop('helicopter',s.loud*Math.max(.12,Math.min(1,1-(far-180)/900)));
    const press=!!input.up&&!input.fire&&!upHeld;upHeld=!!input.up;
    pickup.near=s.landed&&far<62&&L.atDoorHeight(player);
    if(!pickup.near){hush();return false;}
    if(asked()){
      if(press){skipSecret=true;board();return true;}
      if(input.down&&!input.fire){hush();notify(window.VeladaPuerta&&VeladaPuerta.taken(loot)<VeladaPuerta.STARS?'Te faltan estrellas · El helicóptero te espera aquí':'El helicóptero te espera aquí');}
      return false;
    }
    if(!press)return false;
    if(window.VeladaPuerta&&!profile.partyPick&&!skipSecret){askSecret();return false;}
    board();return true;
  }
  // Scripted pickup after the king falls: the player only watches (or skips).
  function runOutro(dt){
    if(outro.shown)return;
    const O=ArcadeMissionTwoOutro;outro.age+=dt;state.time+=dt;state.fade=Math.max(0,state.fade-dt*2);
    const s=O.script(outro.age,L.ENTRANCE,outro.from);const anchor=s.player.hidden?s.cabin:s.player;
    Object.assign(player,{x:anchor.x,y:anchor.y,vx:s.player.vx,vy:0,facing:s.player.facing,grounded:s.player.grounded,jetpack:false,rope:null,ladder:null});
    player.aim={x:player.facing,y:0};player.anim+=dt;ArcadeSoldierAnimation.advanceWalk(player,dt);audio.loop('helicopter',s.loud);
    const focus=Math.max(s.pick,s.player.x-canvas.width*.19)+Math.max(0,s.heli.x-O.DOOR-s.pick)*.27;
    const targetX=Math.max(0,Math.min(P.WORLD.width-canvas.width,focus-canvas.width*.5));camera.x+=(targetX-camera.x)*(1-Math.exp(-5*dt));
    const rise=Math.max(0,Math.min(1,(outro.age-O.BOARD-.4)/3)),targetY=620-canvas.height*.84-rise*70;camera.y+=(targetY-camera.y)*(1-Math.exp(-4*dt));
    if(outro.age>=O.DURATION&&!outro.shown){outro.shown=true;audio.loop('helicopter',0);
      // Los muertos de La Fosa no se recrean al recargar: el parte los cuenta todos por sus bajas guardadas.
      const tallyCity=()=>{const pit=window.ArcadeCemeteryEvents?.PIT;if(!cemetery||!pit)return cityEnemies;const count=pit.waves.flat().length,inPit=id=>id>=pit.ids&&id<pit.ids+count;
        return[...cityEnemies.filter(n=>!inPit(n.id)),...Array.from({length:count},(_,i)=>({hp:cemetery.pit.kills.has(pit.ids+i)?0:1}))];};
      // Tras la salida del mausoleo, el epílogo a pantalla completa y después el parte.
      const debrief=()=>ArcadeMissionResults.show({kicker:'MISIÓN 02 COMPLETADA',title:'EL UMBRAL DEL REY',epilogue:'El rey ha caído. Vega espera tus coordenadas. Elige por dónde seguir la cacería.',
        stats:ArcadeMissionResults.rows(score,{enemies:[...tallyCity(),...interiorEnemies],seconds:state.time,extra:[['Estrellas',loot.stars.filter(x=>x.taken).length+' / '+loot.stars.length],['Traje de zombi',profile.zombieUnlocked?'Conseguido':'—']]}),
        next:{label:'Aire · Misión 03',run:()=>leaveForRoute(3)},
        routes:[{label:'Carretera · Misión 04',run:()=>leaveForRoute(4)}],
        retry:{label:'Repetir misión',run:()=>document.getElementById('restart').click()}});
      if(story?.outro)story.outro(debrief,{form:player.form,inventory:ArcadeCampaign.inventory(stats.inventory),actors:images});else debrief();}
  }
  function narrate(dt){stage();story?.update({pit:cemetery?.pit.state,strikes:cemetery?.strikes||0,landed:!arrival?.active,x:player.x,inside:state.inside,hp:stats.hp,enemyAlert:stats.enemies.some(n=>n.hp>0&&n.alert&&(n.kind==='rifle'||n.kind==='knife'||n.kind==='turret')),tankNear:!state.inside&&cityTank.hp>0&&Math.abs(player.x-cityTank.x)<700,tankDown:cityTank.hp<=0,mk2:!!profile.jetpackMk2,mk2Now:gotMk2,zombieAwake:!state.inside&&cityEnemies.some(n=>n.kind==='zombie'&&n.hp>0&&n.phase!=='dormant'),heraldNear:!state.inside&&storm.hp>0&&Math.abs(player.x-storm.x)<700,heraldDown:storm.hp<=0&&storm.death<=0&&!!profile.zombieUnlocked,kingActive:state.inside&&king.active&&!king.defeated,kingStage:king.stage,kingDown:!!king.defeated},dt);}
  function follow(dt){
    const focus=pickup&&!state.inside?player.x-canvas.width*(.5+.2*Math.max(0,Math.min(1,(player.x-L.ENTRANCE+ArcadeMissionTwoOutro.PICKUP-140)/260))):state.inside&&king.defeated?player.x-canvas.width*.5:state.inside&&king.active?player.x+Math.max(-canvas.width*.7,Math.min(canvas.width*.7,king.x-player.x))*.5-canvas.width*.5:player.x-canvas.width*.38;const targetX=Math.max(0,Math.min(P.WORLD.width-canvas.width,focus));camera.x+=(targetX-camera.x)*(1-Math.exp(-6*dt));
    // Horizontal exploration keeps the walking plane steady; height follows only substantial climbs.
    const targetY=Math.min(620-canvas.height*.84,player.y-canvas.height*.66);camera.y+=(targetY-camera.y)*(1-Math.exp(-5*dt));
  }
  function playDischarge(source,sound){audio.play(sound,ArcadeSoundEvents.spatial(source,player));}
  const gateOpen=()=>!state.gate||ArcadeMausoleumGate.isOpen(state.gate.age);
  // Las rejas esperan a que el Heraldo termine de caer y a que la puerta esté en pantalla.
  function openGate(dt){
    if(!state.gate||state.inside||gateOpen())return;
    const at=L.ENTRANCE-camera.x,visible=at>40&&at<canvas.width-40;
    for(const sound of ArcadeMausoleumGate.advance(state.gate,dt,{sealed:storm.hp>0||storm.death>.6,visible}))audio.play(sound,{...ArcadeSoundEvents.spatial({x:L.ENTRANCE,y:520},player),gain:.7});
  }
  function update(dt){ArcadeProgression.tickProtection(player,dt);
    const cityBoss=(cityTank.hp>0&&Math.abs(cityTank.x-player.x)<850)||(storm.hp>0&&Math.abs(storm.x-player.x)<800);
    audio.music?.follow?.(dt,player,stats,{quiet:arrival?.active||waitingAtDoor,boss:state.inside?king.active:cityBoss,victory:!!outro||state.inside&&king.defeated});
    if(waitingAtDoor)return;
    if(!state.inside&&!preloadedCemetery&&player.x>=9700){
      preloadedCemetery=true;
      loadMausoleum().catch(()=>{}); // Si la red falla se reintenta al entrar.
      window.ArcadeStoryScenes?.load('two:outro');
    }
    window.ArcadeDeveloperMode?.tick(player,stats);narrate(dt);
    if(outro){runOutro(dt);return;}
    if(oak&&oak.age!==null){context.textContent='';if(VeladaPuerta.update(oak,dt,cue=>audio.play(cue==='star'?'star':'door',{gain:.6}))&&!leavingMission){VeladaPuerta.unlock(store);save();leavingMission=true;location.assign('velada.html');}state.fade=VeladaPuerta.fade(oak);follow(dt);return;}
    state.civilians=L.updateCivilians(state.civilians,dt,p=>{if(Math.abs(p.x-player.x)<700)audio.play('scream',{gain:.22,pan:Math.max(-1,Math.min(1,(p.x-player.x)/500)),variant:p.sex?2:0});});
    state.time+=dt;returnAge+=dt;if(state.weather)window.ArcadeWorldLighting.update(state.weather,dt,!state.inside&&player.x>=9700,camera,canvas.width);state.fade=Math.max(0,state.fade-dt*2);shotWait=Math.max(0,shotWait-dt);const input=ArcadeZombieForm.steer(player,commands());
    ArcadeZombieForm.tick(player,dt);
    player.transform=Math.max(0,(player.transform||0)-dt);player.claw=Math.max(0,(player.claw||0)-dt);player.kick=Math.max(0,(player.kick||0)-dt);noticeAge=Math.max(0,noticeAge-dt);
    wheel.update(player.form,true,paused||arrival?.active||player.transform>0||!!player.rope||!!player.ladder||!!player.burrow,player.zombieUnlocked,player.formCooldown,player.robotUnlocked,player.tankUnlocked,player.fighterUnlocked,player.heroUnlocked);

    if(arrival?.active){const wasFlying=arrival.flight;arrivalAge=ArcadeParachute.advance(arrivalAge,dt,input.down);arrival=ArcadeParachute.sample(arrivalAge);player.x=arrival.x;player.y=arrival.y;player.grounded=arrival.landed;follow(dt);if(wasFlying&&arrival.landed)presentation?.title('MISIÓN 02','EL UMBRAL DEL REY','Ciudad en ruinas');if(wasFlying&&arrival.landed)audio.play('land',{gain:.35});context.textContent=arrival.flight?'Mantén ↓ / S para descender más rápido':arrival.active?'Aterrizando…':'A/D o flechas · Avanzar  |  T · Soldado / Lobo';queue.clear();queuedAim=null;fireBuffer.clear();if(!arrival.active){player.ground=state.geometry.platforms[0];player.fallPeak=620;player.coyote=.1;save();}return;}
    if(!input.up)doorLatch=false;
    // Tras el trono: el pasillo se alarga y la puerta de roble pide tres estrellas.
    if(state.inside&&window.VeladaPuerta){
      if(VeladaPuerta.widen(P.WORLD,state.geometry.platforms,king.defeated)&&!oakSeen){oakSeen=true;audio.play('debris',{gain:.5});}
      if(input.up&&!input.fire&&!doorLatch&&!player.burrow&&VeladaPuerta.near(player,king.defeated)){doorLatch=true;if(VeladaPuerta.taken(loot)>=VeladaPuerta.STARS){VeladaPuerta.begin(oak);Object.assign(player,{vx:0,slide:0});stats.flash=0;keys.clear();queue.clear();queuedAim=null;fireBuffer.clear();firePointers.clear();}else{audio.play('grip',{gain:.5});notify('Tres huecos con forma de estrella. Te faltan '+(VeladaPuerta.STARS-VeladaPuerta.taken(loot))+'.');}return;}
    }
    if(input.up&&!input.fire&&!player.burrow&&!doorLatch&&(L.canEnter(player,state.inside)||L.canExit(player,state.inside))){if(!state.inside&&(storm.hp>0||storm.death>0||!profile.zombieUnlocked||!gateOpen())){doorLatch=true;notify(storm.hp>0?'Derrota al Heraldo Eléctrico para abrir el mausoleo.':storm.death>0?'El Heraldo está cayendo… Recoge su poder antes de entrar.':'Las rejas se están abriendo…');}else{if(state.inside&&king.defeated){ArcadeCampaign.markCompleted(store,2);
        // With the outro available the hunter walks out to his pickup; otherwise leave at once.
        if(window.ArcadeMissionTwoOutro&&window.ArcadeMissionResults?.show){doorLatch=true;configure(false,L.ENTRANCE);pickup??={age:0};stats.enemies=[];upHeld=true;keys.delete('KeyW');keys.delete('ArrowUp');queue.clear();queuedAim=null;fireBuffer.clear();save();return;}
        leaveForRoute(3);return;}doorLatch=true;if(state.inside)configure(false,L.ENTRANCE);else enterMausoleum();queue.clear();queuedAim=null;fireBuffer.clear();save();return;}}
    if(pickup&&!state.inside&&boarding(input,dt))return;
    if(!state.inside)window.ArcadeTankGate?.sync(state.geometry.platforms,cityTank);
    if(!state.inside)window.ArcadeSkyExpedition?.update(state.geometry.platforms,player,state.time);
    if(cemetery)player.speedBonus=(1+(profile.levels.speed||0)*.08)*ArcadeCemeteryEvents.slow(cemetery,player,state.inside);
    const oldX=player.x,oldLadder=player.ladder;
    ArcadeArsenal.playerAim(player,input,{queuedAim,turn:false});
    if(input.hookPressed&&!player.noHook&&(player.form==='wolf'||player.form==='zombie'))notify('La telaraña solo está disponible para el soldado');
    mode=P.step(player,ArcadeArsenal.movementInput(player,input),dt,state.geometry.platforms,{ladders:state.geometry.ladders,anchors:[]});
    L.finishClimb(player,oldLadder,state.geometry);
    L.solidWalls(player,oldX,state.geometry.buildings);
    if(!state.inside)window.ArcadeTankGate?.constrain(player,oldX,cityTank);
    for(const water of state.waters)ArcadeWaterCrater.update(water,player,dt,state.inside,()=>audio.play('splash',{gain:.3}));

    player.crouching=!!mode.crouching;player.aimHeight=mode.crouching?20:28;
    if(player.aim.x&&(player.form!=='wolf'||input.mouseAim)&&!player.rope)player.facing=Math.sign(player.aim.x);ArcadeSoldierAnimation.advanceWalk(player,dt);
    const previousAction=stats.weaponAction;
    const powerMessage=ArcadeMissionCombat.update(stats,player,input,dt,state.geometry.platforms,powers,profile,{left:camera.x,right:camera.x+canvas.width,top:camera.y,bottom:camera.y+canvas.height},playDischarge);if(powerMessage)notify(powerMessage);
    indicators?.update(dt,combatView());
    const beforeScore=score.total;
    if(cemetery&&!stats.dead&&!pickup)graveyard(dt);
    player.healGlow=Math.max(0,(player.healGlow||0)-dt);
    if(!state.inside&&!stats.dead){
      const supplies=ArcadeMissionTwoLoot.collectSupplies(loot,player,stats);
      if(supplies.healed)notify('Botiquín rojo · +'+supplies.healed.amount+' de vida');
      if(supplies.fuel)notify('Gasolina repuesta · Depósito lleno');
      if(supplies.healed||supplies.fuel)save();
      const found=ArcadeMissionTwoLoot.collect(loot,player,stats.inventory);
      if(found.names.length)notify(found.names.join(' · ')+' recogida');
      if(found.stars.length)ArcadeProgression.carryStars(ArcadeProgression.load(store),'m2',{list:loot.stars});
      for(const star of found.stars){ArcadeScore.bonus(score,{id:'city-star:'+star.id,points:200,label:'Estrella',x:star.x,y:star.y});audio.play('star',{gain:.7});}
      if(loot.stars.every(s=>s.taken))ArcadeScore.bonus(score,{id:'city-stars-all',points:1000,label:'Cinco estrellas',x:player.x,y:player.y});
      if(cityTank.hp<=0)ArcadeScore.bonus(score,{id:'city-tank',points:1000,label:'Tanque destruido',x:cityTank.x,y:cityTank.y-65});
    }
    openGate(dt);
    if(!state.inside&&storm.hp<=0&&storm.death<=0&&!score.awarded.has('challenge:storm-zombie')){
      const first=!profile.zombieUnlocked;
      profile.zombieUnlocked=true;player.zombieUnlocked=true;
      ArcadeScore.bonus(score,{id:'storm-zombie',points:1500,label:'Heraldo derrotado',x:storm.x,y:storm.y-85});
      notify(first?'¡Traje de zombi desbloqueado! T · J rayos · L plasma · ↓ bajo tierra':'Heraldo derrotado · +1500 puntos');
    }
    if(state.inside){for(const effect of king.events)audio.play(effect,{gain:.55});if(king.defeated){const reward=ArcadeScore.bonus(score,{id:'mausoleum-king',points:5000,label:'Rey del mausoleo derrotado',x:king.x,y:king.y-90});if(reward){notify('¡Rey del mausoleo derrotado! Misión 02 completada · +5000 puntos');save();}}}
    P.updateIdle(player,input,dt);
    soundEvents.update({player,encounter:stats,powers,dischargesHandled:true,fuelTanks:state.inside?[]:loot.fuelTanks,weather:state.inside?{wind:.12}:{wind:.3+.4*L.atmosphere(player.x).dusk,rain:L.atmosphere(player.x).rain,bolt:state.weather?.bolt,distant:player.x<8100}},dt);state.bullets=stats.bullets;
    ArcadeScore.tick(score,dt);ArcadeScore.sync(score,{enemies:stats.enemies,pickups:stats.pickups,medkits:stats.medkits},state.inside?[]:loot.fuelTanks);const reward=score.total-beforeScore;if(reward){campaign.score=score.total;ArcadeProgression.credit(profile,reward);save();}
    if(stats.dead){player.jetpack=false;pause();document.getElementById('level-two-title').textContent='Has caído';play.textContent=checkpoints.active?'Volver al CHECK POINT':'Reintentar misión';message.textContent=checkpoints.active?'Volverás a la última PC activada con tu progreso conservado.':'Regresa al punto de entrada para continuar la misión.';ArcadeProgression.showGameOver(document,profile);return;}
    if(!stats.dead&&window.ArcadeSkyExpedition?.collect(profile,player,state.inside)){gotMk2=true;notify('¡JETPACK MK II desbloqueado! Velocidad ×2 · F para volar');audio.play('pickup',{gain:.65});save();}
    const activated=ArcadeCheckpoints.update(checkpoints,player,dt,{inside:state.inside,blocked:stats.dead});if(activated){notify('CHECK POINT · Progreso guardado');audio.play('pickup',{gain:.45});save();}
    queue.clear();if(fireBuffer.tick(dt,player,stats,previousAction))queue.add('fire');else queuedAim=null;
    follow(dt);
    saveAge+=dt;if(saveAge>2&&player.grounded){saveAge=0;save();}
  }
  // Lo que los indicadores comunes (combat-hud.js) necesitan saber de esta misión.
  function combatView(){return{player,encounter:stats,enemies:stats.enemies,bosses:state.inside?[{unit:king,name:king.stage===1?'Coraza del rey':'El Rey Putrefacto'}]:[{unit:cityTank,name:'Tanque de asedio'},{unit:storm,name:'Heraldo Eléctrico'}]};}
  function missionProgress(){
    if(arrival?.active||outro||stats.dead)return null;
    // El tramo final, dentro del mausoleo, ocupa el último quince por ciento.
    const at=x=>Math.max(0,Math.min(1,x/L.ENTRANCE))*.85,value=state.inside?.85+.15*(king.defeated?1:Math.min(1,player.x/king.x)*.8):at(player.x);
    const objective=state.inside?king.defeated?'Vuelve a la puerta: Vega espera':king.active?king.stage===1?'Rompe la coraza del rey':'Acaba con el Rey Putrefacto':'Despeja la sala y despierta al rey'
      :pickup?'Sube al helicóptero de Vega':storm.hp<=0?'Entra en el mausoleo':player.x>13500?'Derrota al Heraldo Eléctrico':player.x>9700?'Cruza el cementerio':cityTank.hp>0&&player.x>cityTank.x-900?'Destruye el tanque de asedio':'Avanza por la ciudad hacia el este';
    return{axis:'x',value,label:state.inside?'EL MAUSOLEO':Math.round(100*Math.min(1,player.x/L.ENTRANCE))+' % DEL CAMINO',objective,
      marks:checkpoints.stations.map(p=>({at:at(p.x),icon:'flag',done:checkpoints.visited.has(p.id)})).concat([{at:at(cityTank.x),icon:'skull',done:cityTank.hp<=0},{at:at(ArcadeStormZombie.POST),icon:'skull',done:storm.hp<=0},{at:1,icon:'skull',done:!!king.defeated}])};
  }
  function updateRoute(){
    if(arrival?.active)return;
    document.getElementById('region-two').textContent=L.zone(player.x,state.inside);
    const route=document.getElementById('route-two');
    route.max=L.ENTRANCE;route.value=state.inside||outro?L.ENTRANCE:Math.min(player.x,L.ENTRANCE);
    document.getElementById('distance-two').textContent=state.inside?'INTERIOR · EL MAUSOLEO':Math.round(100*route.value/L.ENTRANCE)+'% DEL RECORRIDO';
    const nearWall=state.geometry.ladders.some(l=>Math.abs(player.x-l.x)<32&&player.y>l.top+2);
    const oakText=state.inside&&window.VeladaPuerta?.prompt(player,king.defeated,loot);
    context.textContent=noticeAge>0?notice:asked()?'':oakText?oakText:player.burrow?'↑ / Espacio · Salir del subsuelo':!state.inside&&player.x>9400&&player.x<9750&&player.y<160?'Dirigible al oeste ↑ · Saltos extra o jetpack':player.jetpack?(player.jetBoost?'TURBO · Gasolina ×2 · Suelta Shift para vuelo normal':'Shift · Acelerar  |  F · Apagar jetpack'):pickup?.near?'W / ↑ · Subir al helicóptero':L.canEnter(player,state.inside)?pickup?'W / ↑ · Volver al mausoleo':'W / ↑ · Entrar al mausoleo':L.canExit(player,state.inside)?king.defeated?'W / ↑ · Salir: Vega espera fuera':'W / ↑ · Volver al cementerio':state.inside&&king.defeated?'MISIÓN 02 COMPLETADA · Regresa a la salida ← para abordar el helicóptero':state.inside&&king.phase==='crack'?'¡La coraza se rompe!':state.inside&&king.phase==='roar'?'EL REY PUTREFACTO · Segunda fase':player.rope?'A/D · Recorrer  |  W · Trepar  |  E / Espacio · Soltar':nearWall?'W / ↑ · Subir al siguiente piso':state.time<8&&player.x<800?'Avanza por la ciudad. Puedes atravesar los edificios y subir por sus plataformas.':'';
  }
  const robotDock=window.ArcadeRobotForm?.installDock(player,stats,save);
  function updateObjectives(){robotDock?.();
    document.getElementById('stars-two').textContent='★ '+loot.stars.filter(s=>s.taken).length+' / 5';
    if(state.inside){const visible=king.active||king.defeated;document.getElementById('boss-hud').hidden=!visible;document.getElementById('boss-title').textContent=king.defeated?'REY DERROTADO · MISIÓN COMPLETADA':king.phase==='crack'?'LA CORAZA SE ROMPE…':king.stage===1?'JEFE · EL REY DE PIEDRA · I / II':'JEFE · EL REY PUTREFACTO · II / II';const meter=document.getElementById('boss-fill');meter.style.width=(100*king.hp/king.maxHp)+'%';meter.parentElement.setAttribute('aria-label','Vida del rey del mausoleo');meter.parentElement.setAttribute('aria-valuemax',king.maxHp);meter.parentElement.setAttribute('aria-valuenow',Math.ceil(king.hp));document.getElementById('boss-value').textContent=ArcadeDamage.show(king.hp)+' / '+ArcadeDamage.show(king.maxHp);}
    const destroyed=cityTank.hp<=0;
    const active=!state.inside&&Math.abs(player.x-cityTank.x)<850&&(!destroyed||cityTank.deathAge<2.5);
    if(!state.inside){document.getElementById('boss-hud').hidden=!active;
    document.getElementById('boss-title').textContent=destroyed?'SUBJEFE · TANQUE DESTRUIDO':'SUBJEFE · TANQUE DE ASEDIO';
    const meter=document.getElementById('boss-fill');meter.style.width=(100*cityTank.hp/cityTank.maxHp)+'%';meter.parentElement.setAttribute('aria-label','Vida del subjefe: tanque de asedio');meter.parentElement.setAttribute('aria-valuemax',cityTank.maxHp);meter.parentElement.setAttribute('aria-valuenow',Math.ceil(cityTank.hp));
    document.getElementById('boss-value').textContent=ArcadeDamage.show(cityTank.hp)+' / '+ArcadeDamage.show(cityTank.maxHp);}
    if(!state.inside&&Math.abs(player.x-storm.x)<800&&storm.hp>0){document.getElementById('boss-hud').hidden=false;document.getElementById('boss-title').textContent='SUBJEFE · HERALDO ELÉCTRICO';const meter=document.getElementById('boss-fill');meter.style.width=(100*storm.hp/storm.maxHp)+'%';meter.parentElement.setAttribute('aria-label','Vida del Heraldo Eléctrico');meter.parentElement.setAttribute('aria-valuemax',storm.maxHp);meter.parentElement.setAttribute('aria-valuenow',Math.ceil(storm.hp));document.getElementById('boss-value').textContent=ArcadeDamage.show(storm.hp)+' / '+ArcadeDamage.show(storm.maxHp);}
    document.getElementById('state').textContent=player.heroFlight?'Centella · Volando':player.form==='hero'||player.form==='fighter'||player.form==='tank'?ArcadeZombieForm.label(player.form):player.form==='robot'?'Robot · Dos armas':player.form==='wolf'?'Lobo':player.form==='zombie'?(player.burrow?'Bajo tierra · '+(3-player.burrow.age).toFixed(1)+' s':'Zombi · Resistencia ×2'):player.jetpack?'Jetpack':player.rope?'Agarrado':player.grounded?'En tierra':'En el aire';
    document.getElementById('hook-status').textContent=player.noHook?'F · JETPACK':(player.form||'soldier')!=='soldier'?'TELARAÑA · SOLO SOLDADO':player.rope?'E · SOLTAR / W · TREPAR':'E · AGARRARSE AL TECHO';
  }
  updateObjectives();
  function sprite(img,frames,row,frame,scale,lift=0){const f=frames[row][frame];ctx.save();ctx.translate(Math.round(player.x),Math.round(player.y-lift));ctx.scale(player.facing,1);ctx.drawImage(img,...f.slice(0,4),-(f[5]??f[2]/2)*scale,-f[3]*scale,f[2]*scale,f[3]*scale);ctx.restore();}
  function drawEnemies(){
    for(const n of stats.enemies){
      if(n.x<camera.x-70||n.x>camera.x+canvas.width+70||n.hp<=0&&n.death<=0)continue;
      // Nobody is left standing frozen while the pickup plays.
      if(outro&&n.hp>0)continue;
      if(ArcadeEnemySpecialists.drawRam(ctx,n,images.ramHit))continue;
      if(n.kind==='stormZombie'){ArcadeStormZombie.draw(ctx,n);continue;}
      if(n.kind==='bat'){ArcadeCemeteryBat.draw(ctx,n,images.bat);continue;}
      if(n.kind==='zombie')ArcadeCemeteryZombies.draw(ctx,n,images.zombie);else if(!ArcadeEnemySpecialists.draw(ctx,n,images))ArcadeMissionKit.drawEnemy(ctx,n,images.enemy);
      if(n.kind!=='zombie'||n.phase==='active')ArcadeMissionKit.enemyBar(ctx,n);
    }
  }
  // La misma figura pasa del suelo a la puerta. El recorte de la cabina
  // sigue al helicóptero y no altera el equipo guardado del jugador.
  function drawBoarding(hop,aboard=false){
    const scale=1+(Math.min(.82,37/(player.h||46))-1)*hop;
    const actor={...player,x:0,y:0,respawnProtection:0,grounded:aboard||!hop};
    ctx.save();
    if(!aboard)ctx.translate(Math.round(player.x),Math.round(player.y));
    ctx.scale(scale,scale);
    ArcadeMissionKit.drawShooter(ctx,actor,{},stats,images,{},[]);
    ctx.restore();
  }
  function drawLoadout(){
    const sight={left:camera.x,right:camera.x+canvas.width,top:camera.y,bottom:camera.y+canvas.height};
    if(state.inside&&oak&&king.defeated)VeladaPuerta.draw(ctx,images.oakDoor,oak,sight,state.time);
    if(!state.inside&&cemetery)ArcadeCemeteryEvents.drawBack(ctx,cemetery,sight);
    if(!state.inside)window.ArcadeSkyExpedition?.draw(ctx,images,profile,state.time,{left:camera.x,right:camera.x+canvas.width,top:camera.y,bottom:camera.y+canvas.height});
    ArcadeCheckpoints.draw(ctx,checkpoints,state.inside,state.time,{left:camera.x,right:camera.x+canvas.width,top:camera.y,bottom:camera.y+canvas.height});
    if(!state.inside)window.ArcadeTankGate?.draw(ctx,cityTank,state.time,{top:camera.y,left:camera.x,right:camera.x+canvas.width},images.tankWall);
    if(!state.inside){ArcadeMissionTwoLoot.draw(ctx,loot,state.time,{left:camera.x,right:camera.x+canvas.width},player);ArcadeMedkits.draw(ctx,loot.medkits,player,camera,canvas.height);ArcadeCityTank.draw(ctx,cityTank,images.tankBattle,images.tankCrew,images.tankFragments);}
    if(!state.inside)ArcadeCemeteryZombies.drawGraves(ctx,cityEnemies,images.zombie,{left:camera.x,right:camera.x+canvas.width});
    if(outro)ArcadeMissionTwoOutro.draw(ctx,outro.age,L.ENTRANCE,images.heli,state.time,()=>drawBoarding(1,true),outro.from);
    else if(pickup&&!state.inside)ArcadeMissionTwoOutro.drawWaiting(ctx,pickup.age,L.ENTRANCE,images.heli,state.time);
    // The helicopter that dropped him pulls away above and behind the canopy as it opens.
    if(arrival?.active&&arrivalAge<3.4&&images.heli){
      const k=window.ArcadeMissionTwoOutro?.HELI||.62,drop=ArcadeParachute.sample(0);
      ctx.save();ctx.translate(Math.round(drop.x+50+arrivalAge*240),Math.round(drop.y-175-arrivalAge*32));
      ctx.rotate(-.08);ArcadeRescueHelicopter.draw(ctx,images.heli,-24,0,504*k,state.time);ctx.restore();
    }
    ctx.save();
    if(state.inside)ArcadeMausoleumKing.draw(ctx,king,kingAtlases);
    drawEnemies();
    if(arrival?.active){
      ArcadeParachute.drawCanopy(ctx,images.parachute,player,arrival);
      if(arrival.flight)ArcadeParachute.drawPassenger(ctx,images.climb,player,arrivalAge);
      else sprite(images.soldier,SOLDIER_V2_FRAMES,arrival.crouch?4:0,arrival.crouch?3:0,SOLDIER_V2_SCALE);
    }else if(outro){
      const pose=ArcadeMissionTwoOutro.script(outro.age,L.ENTRANCE,outro.from).player;
      if(!pose.hidden)drawBoarding(pose.hop);
    }else{
      ArcadeMissionKit.drawShooter(ctx,player,mode,stats,images,powers,state.geometry.platforms);
    }
    ctx.restore();
    if(!arrival?.active&&!outro){ArcadeMissionCombat.draw(ctx,stats,powers,player,{top:camera.y,bottom:camera.y+canvas.height});window.ArcadePowerFx?.draw(ctx,powers,player,stats);}
    if(state.inside)ArcadeMausoleumKing.drawEffects(ctx,king);
    if(!state.inside&&cemetery)ArcadeCemeteryEvents.drawFront(ctx,cemetery,sight);
    ArcadeScore.draw(ctx,score);
  }
  // Dusk and the mausoleum get real darkness with light sources; daylight only a vignette.
  const braziers=[200,820,1430,1950,2370].map(x=>({x,y:545,r:190,a:.9,glow:'255,167,68',ga:.12})).concat([{x:96,y:560,r:170,a:.85,glow:'130,150,200',ga:.1}]);
  function drawLight(){const Fx=window.ArcadeMissionOneFx;if(!Fx)return;const env=L.atmosphere(player.x,state.inside),ambient=state.inside?.34:.04+env.dusk*.3;
    const lamps=state.inside?braziers:state.geometry.buildings.filter(b=>b.decks?.[0]&&b.x+b.w>camera.x-200&&b.x<camera.x+canvas.width+200).map(b=>({x:b.decks[0].x+b.decks[0].w*.5,y:b.decks[0].y+50,r:150}));
    if(outro)lamps.push({x:player.x,y:player.y-24,r:88,a:1,glow:'255,211,139',ga:.09});
    if(!state.inside&&cemetery){lamps.push(...ArcadeCemeteryEvents.lights(cemetery,{left:camera.x,right:camera.x+canvas.width}));ArcadeCemeteryEvents.fog(ctx,cemetery,camera,canvas.width,canvas.height,env.cemetery);}
    const station=ArcadeCheckpoints.spawn(checkpoints,null);
    Fx.lightmap(ctx,camera,canvas.width,canvas.height,Fx.collect({player,encounter:stats,powers,time:state.time,arrival,departing:!!outro,lamps,checkpoint:station&&station.inside===state.inside?station:null}),ambient);}
  // Caído el rey, el letrero señala la puerta por la que se sale; se aparta al llegar a ella.
  function drawReturn(){
    if(!state.inside||!king.defeated||outro||stats.dead||presentation?.timeline.state.cue||player.x<300){returnAge=0;return;}
    window.ArcadeGoSign?.draw(ctx,{word:'RETURN',dir:-1,age:returnAge,width:canvas.width,y:canvas.height*.4});
  }
  function drawIndicators(){if(started&&!arrival?.active&&!outro&&!stats.dead)indicators?.draw(ctx,{...combatView(),camera,pointer:pointer?.cursor||null});}
  function showIndicators(){
    indicators?.panels({player,encounter:stats});indicators?.progress(missionProgress());
  }
  function resize(){const r=canvas.getBoundingClientRect();canvas.width=Math.min(880,Math.max(window.ArcadeMobile?.active?430:640,Math.round(r.width/(window.ArcadeMobile?.active?1.1:1.75))));canvas.height=Math.round(r.height/r.width*canvas.width);camera.y=Math.min(620-canvas.height*.84,player.y-canvas.height*.66);}
  new ResizeObserver(resize).observe(canvas);
  const frameBudget=window.ArcadeFrameBudget?.create();
  function frame(t){window.ArcadeDeveloperMode?.poll();window.ArcadeControls?.poll(t);const budget=frameBudget?.plan(t,{paused,hidden:document.hidden,width:canvas.width,height:canvas.height})||{render:true,hud:true};const dt=Math.min(.08,(t-last)/1000||0);last=t;if(loaded){if(!paused){accumulator+=dt*(presentation?presentation.tick(dt):1)*(window.ArcadeBalance?.pace()??1);while(accumulator>=1/120){update(1/120);accumulator-=1/120;if(paused||stats.dead){accumulator=0;break;}}}else accumulator=0;if(budget.render){renderer.draw(ctx,state,camera,canvas.width,canvas.height,drawLoadout);drawLight();if(arrival?.active)window.ArcadePixelCinema?.finish(ctx);if(outro)ArcadeMissionTwoOutro.overlay(ctx,outro.age,canvas.width,canvas.height,outro.from,L.ENTRANCE);drawIndicators();drawReturn();presentation?.draw(ctx,canvas.width,canvas.height);}story?.render(paused||!!arrival?.active||!!outro);if(budget.hud){updateObjectives();updateRoute();showIndicators();hud.update(paused||arrival?.active||!!outro||player.transform>0,!!arrival?.active&&!paused&&!(player.transform>0));}}requestAnimationFrame(frame);}
  const paths={heli:'assets/sprites/helicoptero-piezas-v1.webp',lightning:'assets/sprites/relampago-cementerio-v1.png',zombieCast:'assets/sprites/zombi-disparo-direcciones-v1.png',airship:'assets/worlds/mission-02/dirigible-v1.png',jetMk2:'assets/sprites/jetpack-mk2-v1.png',zombieRun:'assets/sprites/zombi-carrera-v2.png',shock:'assets/sprites/electrocucion-v1.png',checkpointPc:'assets/sprites/checkpoint-pc-v1.png',wolfJump:'assets/sprites/lobo-salto-carrera-v1.png',carDamage:'assets/sprites/carros-dano-v2.webp',formTransition:'assets/sprites/transformaciones-jugador-v4.png',mausoleumGate:'assets/sprites/reja-mausoleo-16.webp',oakDoor:'assets/sprites/puerta-velada.webp',mausoleumScaffold:'assets/worlds/mission-02/mausoleum-scaffold-v1.png',kingRock:'assets/sprites/rey-roca-v1.png',zombieIdle:'assets/sprites/zombi-soldado-reposo-v1.png',zombieSoldier:'assets/sprites/zombi-soldado-v1.png',zombieSoldierExtra:'assets/sprites/zombi-soldado-extra-v1.png',tankWall:'assets/worlds/mission-02/tank-wall-v1.png',zombiePlayer:'assets/sprites/zombi-electrico-v1.png',zombieExtra:'assets/sprites/zombi-electrico-extra-v1.png',kingStone:'assets/sprites/rey-piedra-v2.png',kingWalk:'assets/sprites/rey-zombi-marcha-v4.png',kingVomit:'assets/sprites/rey-zombi-plasma-v4.png',kingLeap:'assets/sprites/rey-zombi-salto-v4.png',kingClaw:'assets/sprites/rey-zombi-garras-v4.png',kingDeath:'assets/sprites/rey-zombi-derrota-v4.png',kingWalkBare:'assets/sprites/rey-zombi-marcha-calvo-v1.png',kingClawBare:'assets/sprites/rey-zombi-garras-calvo-v1.png',kingAttacks:'assets/sprites/rey-ataques-v1.webp',kingTransform:'assets/sprites/rey-transformacion-v1.png',wolfActions:'assets/sprites/lobo-reposo-patadas-v2.png',wolfCombos:'assets/sprites/lobo-combos-v1.png',wolfRam:'assets/sprites/lobo-cabezazo-v1.png',ramHit:'assets/sprites/enemigos-embestida-v1.png',cityBridge:'assets/worlds/mission-02/city-bridge-v1.png',cemeteryTrees:'assets/sprites/cemetery-trees-v2.png',bat:'assets/sprites/cemetery-bat-v1.png',zombie:'assets/sprites/zombi-cementerio-v1.png',wreckedCars:'assets/sprites/carros-destruidos-v1.png',tankFragments:'assets/sprites/tanque-fragmentos-v1.png',crater:'assets/worlds/mission-02/crater-ciudad-v1.png',wolfWalk:'assets/sprites/lobo-caminata-v2.png',crouch:'assets/sprites/soldado-agachado-pasos-v1.png',barricadeCity:'assets/worlds/mission-02/barricada-ciudad-v1.png',barricadeCemetery:'assets/worlds/mission-02/barricada-cementerio-v1.png',turret:'assets/sprites/enemigo-torreta-v1.png',knife:'assets/sprites/enemigo-cuchillo-v1.png',tankCrew:'assets/sprites/tanque-tripulante-granada-v1.png',impact:'assets/sprites/explosion-impacto-v1.png',wolfSprint:'assets/sprites/lobo-carrera-cuatro-patas-v1.png',enemy:'assets/sprites/soldado-enemigo-v1.png',tankBattle:'assets/sprites/tanques-batalla-v1.png',melee:'assets/sprites/soldado-cuerpo-a-cuerpo-v2.webp',kicks:'assets/sprites/lobo-patadas-v1.png',powerSheet:'assets/sprites/poderes-v1.png',orbitalSheet:'assets/sprites/orbital-superrayo-v1.png',cityObjects:'assets/worlds/mission-02/city-objects-v2.png',civilians:'assets/sprites/civiles-huyendo-v2.png',cityStart:'assets/worlds/mission-02/city-start-v1.png',city:'assets/worlds/mission-02/city-day-v1.png',cemetery:'assets/worlds/mission-02/cemetery-dusk-v1.png',interior:'assets/worlds/mission-02/mausoleum-interior-v1.png',atlas:'assets/worlds/mission-02/environment-atlas-v1.png',effects:'assets/sprites/ambiente-animado-v1.png',soldier:'assets/sprites/soldado-v2.png',climb:'assets/sprites/soldado-escalada-v2.png',walk:'assets/sprites/soldado-pasos-v3.png',slide:'assets/sprites/soldado-deslizamiento-v1.png',wolf:'assets/sprites/soldado-lobo-v1.png',wolfClimb:'assets/sprites/lobo-escalada-v1.png',transformation:'assets/sprites/soldado-transformacion-v2.png',parachute:'assets/sprites/paracaidas-v1.png'};
  const kingStrips=['kingWalk','kingVomit','kingLeap','kingClaw','kingDeath','kingWalkBare','kingClawBare'];
  const mausoleumKeys=new Set(['interior','mausoleumScaffold','kingStone','kingTransform','kingRock','kingAttacks',...kingStrips]);
  const streetKeys=Object.keys(paths).filter(key=>!mausoleumKeys.has(key));
  let loadPromise,mausoleumPromise,mausoleumReady=false,preloadedCemetery=false,waitingAtDoor=false;

  function readImage(key){
    return new Promise((resolve,reject)=>{
      const img=new Image();
      img.onload=()=>resolve(img);
      img.onerror=()=>reject(Error(paths[key]));
      img.src=paths[key];
    });
  }
  function loadMausoleum(){
    if(mausoleumPromise)return mausoleumPromise;
    mausoleumPromise=Promise.all(Array.from(mausoleumKeys,async key=>[key,await readImage(key)]))
      .then(entries=>{
        const art=Object.fromEntries(entries);
        kingAtlases.kingZombie=ArcadeMausoleumKing.prepareZombieStrips(kingStrips.map(key=>art[key]));
        for(const key of ['kingStone','kingTransform']){
          kingAtlases[key]=ArcadeMausoleumKing.prepareAtlas(prepareWhiteDeath(art[key]),key==='kingTransform'?2:5,key);
        }
        ArcadeMausoleumKing.setPieces(art.kingAttacks);
        ArcadeMausoleumKing.setRockSheet(prepareWhiteDeath(art.kingRock));
        images.mausoleumScaffold=prepareWhiteDeath(art.mausoleumScaffold);
        images.interior=art.interior;
        mausoleumReady=true;
      }).catch(error=>{mausoleumPromise=null;throw error;});
    return mausoleumPromise;
  }
  function enterMausoleum(x=100){
    if(mausoleumReady){configure(true,x);return;}
    waitingAtDoor=true;
    window.ArcadeLoading?.begin(1,()=>enterMausoleum(x));
    return loadMausoleum().then(()=>{
      configure(true,x);keys.clear();queue.clear();firePointers.clear();fireBuffer.clear();
      queuedAim=null;waitingAtDoor=false;window.ArcadeLoading?.finish();save();
    },()=>window.ArcadeLoading?.fail());
  }

  function loadLevel(){if(loaded)return Promise.resolve(true);if(loadPromise)return loadPromise;
  const nearDoor=state.inside||player.x>=L.ENTRANCE-1000;
  window.ArcadeLoading?.begin(streetKeys.length+(nearDoor?1:0),loadLevel);
  loadPromise=Promise.all([window.ArcadeAdvancedForms?.load(player),(player.robotUnlocked||player.form==='robot')?window.ArcadeRobotForm?.load():null,nearDoor?loadMausoleum().then(()=>window.ArcadeLoading?.step()):null,...streetKeys.map(async key=>{images[key]=await readImage(key);window.ArcadeLoading?.step();})]).then(()=>{images.airship=prepareWhiteDeath(images.airship);images.heli=prepareWhiteDeath(images.heli);ArcadeJetpackRenderer.setSheet(prepareWhiteDeath(images.jetMk2));ArcadeZombieForm.setRunSheet(prepareWhiteDeath(images.zombieRun));ArcadeZombieForm.setShockSheet(prepareWhiteDeath(images.shock));ArcadeCheckpoints.setSheet(prepareWhiteDeath(images.checkpointPc));window.ArcadeFormTransition?.setSheet(prepareWhiteDeath(images.formTransition));images.zombie=prepareWhiteDeath(images.zombie);images.crater=ArcadeWaterCrater.prepareSprite(prepareWhiteDeath(images.crater));images.barricadeCity=prepareWhiteDeath(images.barricadeCity);images.barricadeCemetery=prepareWhiteDeath(images.barricadeCemetery);images.turret=prepareWhiteDeath(images.turret);images.knife=prepareWhiteDeath(images.knife);images.tankCrew=prepareWhiteDeath(images.tankCrew);images.tankFragments=prepareWhiteDeath(images.tankFragments);images.wreckedCars=prepareWhiteDeath(images.wreckedCars);ArcadeImpact.setSheet(images.impact);images.wolfJump=prepareWhiteDeath(images.wolfJump);images.carDamage=prepareWhiteDeath(images.carDamage);images.wolfWalk=prepareWhiteDeath(images.wolfWalk);images.wolfActions=prepareWhiteDeath(images.wolfActions);images.crouch=prepareWhiteDeath(images.crouch);images.melee=prepareWhiteDeath(images.melee);ArcadePowerSprites.setSpriteSheet(images.powerSheet);ArcadePowerSprites.setOrbitalSheet(images.orbitalSheet);renderer=ArcadeLevelTwoRenderer.create(images,audio);resize();ArcadeZombieForm.setSheet(prepareWhiteDeath(images.zombiePlayer));ArcadeZombieForm.setExtra(prepareWhiteDeath(images.zombieExtra));ArcadeZombieForm.setCastSheet(prepareWhiteDeath(images.zombieCast));ArcadeZombieForm.setPlayerSheets(prepareWhiteDeath(images.zombieSoldier),prepareWhiteDeath(images.zombieSoldierExtra));ArcadeZombieForm.setIdleSheet(prepareWhiteDeath(images.zombieIdle));wheel.setSprites(images.soldier,SOLDIER_V2_FRAMES[0][0],images.wolf,ACTION_FRAMES.wolf[0][7]);window.ArcadeFormTransition?.setEndpoint('wolf',images.wolfActions,ArcadeSoldierAnimation.wolfActionFrames[0][0],ArcadeSoldierAnimation.wolfActionFrames[0][0][3]*ArcadeSoldierAnimation.wolfActionScale);wheel.update(player.form,true,true,player.zombieUnlocked,player.formCooldown,player.robotUnlocked,player.tankUnlocked,player.fighterUnlocked,player.heroUnlocked);loaded=true;window.ArcadeLoading?.finish();play.disabled=false;play.textContent=Number.isFinite(saved.x)?'Continuar misión 02':'Comenzar misión 02';canvas.inert=true;play.focus();if(mainMenu)mainMenu.ready({autoPlay:!!entry});else if(entry)play.click();if(entry){save();window.history?.replaceState(null,'','level-two.html');}}).catch(error=>{window.ArcadeLoading?.fail();mainMenu?.fail();message.textContent='No se pudo cargar el escenario. Recarga la página para volver a intentarlo.';console.error(error);loadPromise=null;return false;});return loadPromise;}
  if(mainMenu?.defer)mainMenu.defer(loadLevel);
  if(entry||!mainMenu?.defer)loadLevel();
  if(new URLSearchParams(location.search).has('debug'))window.__game=ArcadeMissionKit.debug({ctx,images,player,stats,state,camera,canvas,king,storm,cityTank,loot,cityEnemies,powers,profile,get pickup(){return pickup;},get outro(){return outro;},get paused(){return paused;},get arrival(){return arrival;},enter:(inside,x)=>inside?enterMausoleum(x):configure(false,x)},{step(dt){presentation?.tick(dt);update(dt);},dead:()=>stats.dead,redraw(){renderer.draw(ctx,state,camera,canvas.width,canvas.height,drawLoadout);drawLight();if(arrival?.active)window.ArcadePixelCinema?.finish(ctx);if(outro)ArcadeMissionTwoOutro.overlay(ctx,outro.age,canvas.width,canvas.height,outro.from,L.ENTRANCE);drawIndicators();drawReturn();presentation?.draw(ctx,canvas.width,canvas.height);showIndicators();story?.render(false);}});
  requestAnimationFrame(frame);
})();




