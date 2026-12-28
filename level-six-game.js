(() => {
 'use strict';
  if(window.ArcadeCampaign?.guardEntry && !ArcadeCampaign.guardEntry('m6'))return;
 const $=id=>document.getElementById(id),canvas=$('level-two'),ctx=canvas.getContext('2d'),menu=$('level-two-menu'),play=$('play-two'),audio=ArcadeAudio.create(),soundEvents=window.ArcadeSoundEvents?.create?.(audio);
 // Historia, puesta en escena e indicadores compartidos con las misiones 1 a 5.
 const story=window.ArcadeMissionSixStory?.mount(canvas.parentElement),presentation=window.ArcadeBossPresentation?.create(canvas.parentElement,canvas),staged={};let briefed=false;
 const indicators=window.ArcadeCombatHud?.create({canvas,host:canvas.parentElement}),Mall=ArcadeMallWorld,Stage=window.ArcadeMallStage;
 const store=ArcadeDeveloperMode.storage(localStorage),key='cap-dollar.mission-six.v1',entry=new URLSearchParams(location.search).get('entry'),fresh=entry==='select'||entry==='campaign';
 let saved={};try{if(!fresh)saved=JSON.parse(store.getItem(key)||'{}')||{};}catch{}
 const carry=ArcadeCampaign.loadout(store,fresh?'campaign':entry,saved),profile=ArcadeProgression.load(store),e=ArcadeMissionCombat.create(ArcadeCampaign.inventory(carry.inventory)),p=ArcadePhysics.createPlayer(),powers=ArcadePowers.create();
 if(carry.tankUnlocked)profile.tankUnlocked=true;if(carry.fighterUnlocked)profile.fighterUnlocked=true;if(carry.robotUnlocked)profile.robotUnlocked=true;if(carry.zombieUnlocked)profile.zombieUnlocked=true;if(fresh)ArcadeProgression.beginWorld(profile);ArcadeProgression.apply(profile,p,e,true);
 Object.assign(p,{x:200,y:414,lane:414,form:carry.form||'soldier',facing:1,grounded:false,jumps:0,jetpack:false,roadBoost:false,onMotorcycle:false,inSeaMission:false});
 if(!fresh&&saved.mall&&!saved.dead&&Number.isFinite(carry.life))e.hp=Math.max(1,Math.min(e.maxHp,carry.life));
 ArcadeZombieForm.restoreBody(p,saved.form||p.form,true);
 if(!fresh&&!saved.dead&&Number.isFinite(saved.fuel))p.fuel=Math.min(p.fuelMax,Math.max(0,saved.fuel));
 p.formCooldown=Math.min(2,Math.max(0,Number(carry.formCooldown)||0));for(const [id,v]of Object.entries(carry.cooldowns||{}))if(Number.isFinite(v)&&v>0)powers.cooldowns[id]=v;
 const bossScale=level=>level.bossHealth??level.health;
 let difficulty=ArcadeDifficulty.get(ArcadeDifficulty.load(store)),s=Mall.create(saved.mall||{},difficulty.health,bossScale(difficulty));if(saved.dead)s=ArcadeMallWorld.retry(s);
 ArcadeMallWorld.configure(s,p,e);
 ArcadeDifficulty.applyPlayerDamage(e,difficulty.id);let score={total:carry.score||0},paused=true,started=false,loaded=false,loading=null,renderer,last=0,acc=0,age=0,noticeAge=0,notice='',mainMenu=null,leaving=false,arcade=null;const images={},keys=new Set(),queue=new Set(),firePointers=new Set();let pointer=null;
 ArcadeProgression.protect(p,saved.dead?ArcadeProgression.RESPAWN_SECONDS:(saved.respawnProtection||0));
 ArcadeDeveloperMode.prepare(profile,p,e,powers);
 // La dificultad y el panel de balance llegan por el mismo sitio, también a media partida.
 function applyDifficulty(id){difficulty=ArcadeDifficulty.get(id);Mall.rescale(s,difficulty.health,bossScale(difficulty));ArcadeDifficulty.applyPlayerDamage(e,difficulty.id);}
 window.ArcadeBalance?.subscribe(()=>{ArcadeProgression.apply(profile,p,e);applyDifficulty(ArcadeDifficulty.load(store));});
 window.__arcadeSlot=()=>e.inventory.selected;
 function save(){if(leaving||!started)return;if(e.dead)ArcadeProgression.loseLife(profile,e,key);try{profile.shield=p.shield;ArcadeProgression.save(profile,store);const shared=ArcadeCampaign.snapshot(p,e,score,powers);store.setItem(key,JSON.stringify({...shared,respawnProtection:p.respawnProtection,dead:e.dead,mall:ArcadeMallWorld.snapshot(s,p)}));ArcadeCampaign.write(store,{...shared,level:6,arrival:false,complete:s.complete});}catch{}}
 function notify(text){notice=text;noticeAge=3;}
 function locked(){return paused||s.intro<Mall.INTRO||s.ending>=0||p.transform>0||!!arcade?.active;}
 function switchForm(target){if(locked()||s.stairs.active)return;p.previousForm=p.form;if(ArcadeZombieForm.change(e,p,target)){notify(ArcadeZombieForm.label(p.form)+' · Centro comercial'+' · T en 2 s');save();}else if(p.formCooldown>0)notify('Transformación en '+Math.ceil(p.formCooldown)+' s');}
 const wheel=ArcadeCharacterWheel.create($('characters-two'),switchForm);
 function chooseWeapon(slot){if(locked())return;if(ArcadeArsenal.selectWeapon(e.inventory,slot,p.form))save();}
 function cyclePower(){if(locked())return;const list=profile.owned;profile.equipped=list[(list.indexOf(profile.equipped)+1)%list.length]||null;save();}
 const hud=ArcadeMissionHud.create({hints:true,player:p,encounter:e,profile,powers,canvas,audio,score:()=>score.total,onSelect:chooseWeapon,onPower:()=>{if(!locked())queue.add('power');},onCycle:cyclePower,onPersist:save});
 const dock=ArcadeRobotForm.installDock(p,e,save);
 function clear(){keys.clear();queue.clear();firePointers.clear();}
 function pause(){if(!loaded)return;pointer?.release();paused=true;clear();audio.rest();save();menu.hidden=false;canvas.inert=true;$('pause-options').hidden=false;$('level-two-title').textContent=e.dead?'Has caído en el centro':'Partida en pausa';$('level-two-message').textContent=e.dead?'Vuelve al último checkpoint con tus armas y mejoras.':'La misión queda detenida mientras consultas el menú.';play.textContent=e.dead?'Volver al CHECK POINT':'Continuar';if(e.dead)ArcadeProgression.showGameOver(document,profile);play.focus();}
 // La misión cierra con el mismo parte que las misiones 1 a 4; el panel antiguo queda de respaldo.
 function finish(){ArcadeCampaign.markCompleted(store,6);pointer?.release();audio.loop?.('helicopter',0);paused=true;clear();audio.setRunning(false);save();canvas.inert=true;
  if(window.ArcadeMissionResults?.show){const t=Mall.tally(s),debrief=()=>ArcadeMissionResults.show({kicker:'MISIÓN 06 COMPLETADA',title:'EL ÚLTIMO CENTRO',epilogue:story?.epilogue||'',stats:[['Puntos',(score.total||0).toLocaleString('es-CO')],['Enemigos abatidos',t.fallen+' / '+t.total],['Tiempo',window.ArcadeMissionKit?ArcadeMissionKit.clock(t.seconds):Math.round(t.seconds)+' s'],['Estrellas',t.stars+' / '+t.starTotal],['Antena del Consorcio','Apagada']],next:{label:'Nueva York · Misión 08',run:()=>$('victory-next').click()},retry:{label:'Repetir misión',run:()=>$('victory-replay').click()}});
  // Epílogo a pantalla completa antes del parte.
  if(story?.outro)story.outro(debrief,{form:p.form,inventory:ArcadeCampaign.inventory(e.inventory),actors:images});else debrief();return;}
  $('victory-screen').hidden=false;$('victory-menu').focus();}
 play.onclick=()=>{if(!loaded||story?.briefingOpen())return;if(ArcadeProgression.restartLives(profile,store,key)){leaving=true;location.assign('level-six.html?entry=select');return;}if(s.complete){finish();return;}
  // Una partida nueva abre con el informe animado; reanudar o volver de la pausa va directo al centro.
  if(story&&!briefed&&!e.dead&&s.intro===0){briefed=true;menu.hidden=true;story.briefing(()=>play.click());return;}
  if(e.dead){s=ArcadeMallWorld.retry(s);presentation?.reset();indicators?.reset();delete staged.boss;p.wolfAttack=null;e.weaponAction=null;e.dead=false;e.hp=e.maxHp;ArcadeMallWorld.configure(s,p,e);e.lifeLost=false;ArcadeProgression.protect(p);p.transform=0;p.hurt=0;e.robotWait=null;powers.beams=[];powers.drones=[];powers.turrets=[];powers.effects=[];}
  started=true;paused=false;clear();menu.hidden=true;canvas.inert=false;audio.unlock();audio.setRunning(true);canvas.focus();save();if(entry)history.replaceState(null,'','level-six.html');};
 $('pause-two').onclick=()=>paused?play.click():pause();$('show-shortcuts').onclick=()=>{const panel=$('shortcuts'),button=$('show-shortcuts');panel.hidden=!panel.hidden;button.textContent=panel.hidden?'Ver controles':'Ocultar controles';button.setAttribute('aria-expanded',String(!panel.hidden));};$('restart').onclick=()=>{save();leaving=true;location.assign('level-six.html?entry=select');};
 mainMenu=ArcadeMainMenu.create({mission:6,resumeAvailable:!!saved.mall,soundControls:document.querySelector('.sound-controls'),tutorial:ArcadeTutorial.create(store),difficulty:ArcadeDifficulty.load(store),onPlay(){play.click();},onPause(){pause();menu.hidden=true;},onSound(){audio.rest();},onSelectMission(){save();leaving=true;},onDifficulty(id){applyDifficulty(id);return ArcadeDifficulty.save(id,store);}});
 $('open-main-menu').onclick=()=>mainMenu.show();$('victory-menu').onclick=()=>{save();leaving=true;location.assign('base.html');};$('victory-replay').onclick=()=>{save();leaving=true;location.assign('level-six.html?entry=select');};
 $('victory-next').onclick=()=>{save();leaving=true;ArcadeCampaign.transferEight(store,p,e,score,powers);location.assign(ArcadeCampaign.next(8));};
 let queuedAim=null;
 function cycleWeapon(step){const a=e.inventory.owned.filter(s=>ArcadeArsenal.canEquip(p.form,s)).sort((x,y)=>x-y);if(a.length)chooseWeapon(a[(a.indexOf(e.inventory.selected)+step+a.length)%a.length]);}
 function press(code){if(paused||arcade?.active||story?.briefingOpen())return;keys.add(code);
  // La entrada y la salida se pueden saltar.
  if(code==='Space'||code==='Enter'){if(s.intro<Mall.INTRO){Mall.skipIntro(s,p);return;}if(s.ending>=0&&!s.complete){s.ending=Math.max(s.ending,Mall.ENDING-.05);return;}}
  if(locked())return;if(code==='Space')queue.add('jump');if(code==='ArrowUp'||code==='KeyW')queue.add('interact');if(code==='KeyE')queue.add('hook');if(code==='KeyF')queue.add('jet');if(code==='KeyT')switchForm();if(code==='KeyG')queue.add('power');if(code==='KeyH')cyclePower();if(code==='KeyL'&&p.form==='robot'){ArcadeRobotForm.cycle(e.inventory);save();}if(code==='KeyL')queue.add('kick');if(ArcadeArsenal.fireKeys.includes(code)){queue.add('fire');queuedAim=ArcadeArsenal.aimDirection(ArcadeArsenal.aimInput(controls()),p.facing);}if(/^Digit[0-9]$/.test(code))chooseWeapon(Number(code.slice(-1))||10);if(code==='BracketLeft'||code==='BracketRight')cycleWeapon(code==='BracketRight'?1:-1);}
 window.addEventListener('keydown',ev=>{if(arcade?.active||mainMenu.isOpen()||!$('victory-screen').hidden||window.ArcadeMissionResults?.isOpen?.()||story?.briefingOpen())return;const code=ArcadeArsenal.controlCode(ev);if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Space',...ArcadeArsenal.fireKeys].includes(code))ev.preventDefault();if(code==='Escape'||code==='KeyP'){paused?play.click():pause();return;}if(!ev.repeat)press(code);});
 window.addEventListener('keyup',ev=>{keys.delete(ArcadeArsenal.controlCode(ev));keys.delete(ev.code);});
 for(const b of document.querySelectorAll('[data-key]')){b.addEventListener('pointerdown',ev=>{ev.preventDefault();b.setPointerCapture(ev.pointerId);press(b.dataset.key);});for(const kind of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(kind,()=>keys.delete(b.dataset.key));}
 // Mouse: clic izquierdo dispara, el derecho lanza el poder (o el golpe secundario de cada
 // forma), la rueda cambia de arma y su clic, de poder.
 const playable=()=>loaded&&!locked()&&!e.dead&&!s.stairs.active&&!mainMenu?.isOpen();
 function secondary(down){
  const choice=window.ArcadeControls?.pointer?.().right||'auto',strikes=(p.form||'soldier')!=='soldier';
  const code=choice==='hook'?'KeyE':choice==='power'?'KeyG':choice==='kick'||strikes?'KeyL':'KeyG';
  if(down&&playable())press(code);else for(const id of ['KeyE','KeyG','KeyL'])keys.delete(id);
 }
 // El encuadre cercano amplía la escena: el cursor se traduce por él antes de llegar al mundo.
 const lens=()=>view.window?.()||{x:0,y:0,zoom:1};
 pointer=window.ArcadeMouseAim?.bind(canvas,{enabled:playable,settings:()=>window.ArcadeControls?.pointer?.()||{aim:'free'},
  toWorld:at=>{const v=lens();return{x:at.x/v.zoom+v.x+s.camera.x,y:at.y/v.zoom+v.y+s.camera.y};},
  onPrimary(ev){ev.preventDefault?.();canvas.focus({preventScroll:true});canvas.setPointerCapture?.(ev.pointerId);firePointers.add('mouse');queue.add('fire');},
  onRelease:()=>firePointers.clear(),onSecondary:secondary,onWheel:cycleWeapon,onMiddle:cyclePower})||null;
 window.addEventListener('blur',()=>{if(!paused&&!arcade?.active&&!window.__keepRunning)pause();});document.addEventListener('visibilitychange',()=>{if(document.hidden&&!paused&&!arcade?.active&&!window.__keepRunning)pause();});window.addEventListener('pagehide',save);
 function controls(){
  if(locked())firePointers.clear();
  const input=ArcadeControls.decorate({left:keys.has('KeyA')||keys.has('ArrowLeft'),right:keys.has('KeyD')||keys.has('ArrowRight'),up:keys.has('KeyW')||keys.has('ArrowUp'),down:keys.has('KeyS')||keys.has('ArrowDown'),run:keys.has('ShiftLeft')||keys.has('ShiftRight'),jumpPressed:queue.has('jump'),hookPressed:queue.has('hook'),hookHeld:keys.has('KeyE'),jetpackPressed:queue.has('jet'),kick:p.form!=='robot'&&(queue.has('kick')||keys.has('KeyL')),power:queue.has('power')||keys.has('KeyG'),...ArcadeArsenal.triggerInput(keys,firePointers.size>0,queue.has('fire'))});
  return pointer?pointer.apply(input,p,e.inventory.selected):input;
 }
 function interact(){if(locked())return;const result=ArcadeMallWorld.interact(s,p);if(result==='arcade'){paused=true;clear();audio.setRunning(false);save();menu.hidden=true;canvas.inert=true;arcade.show();}}
 arcade=ArcadeMallArcadeUI.create({store,onClose(){clear();paused=false;canvas.inert=false;audio.setRunning(true);canvas.focus();save();},onReward(amount){score.total+=amount;ArcadeProgression.credit(profile,amount);save();}});$('mall-interact').onclick=interact;
 function gunshot(source,sound){
  if(!['fistSwing','punch','kick'].includes(sound))ArcadeMallWorld.hearShot(s,p,source);
  audio.play(sound,ArcadeSoundEvents.spatial(source,p));
 }
 // La radio sigue lo que ocurre en el centro; el contexto solo lleva datos sencillos.
 function narrate(dt){
  if(presentation){const once=(id,kind,...text)=>{if(staged[id])return;staged[id]=true;presentation[kind](...text);};
   if(s.intro>=.7&&s.intro<Mall.INTRO-1.5)once('title','title','MISIÓN 06','EL ÚLTIMO CENTRO','La cara limpia del Consorcio · La antena está en la azotea');
   if(Stage&&s.ending>=Stage.CUES.dead+.35&&s.ending<Stage.CUES.run)once('order','title','ÚLTIMA ORDEN INTERCEPTADA','LOTE 09 · NUEVA YORK','Firma: el Comandante');}
  if(!story)return;const b=s.boss,playing=s.intro>=Mall.INTRO&&s.ending<0,roof=s.floor===3;
  story.update({playing,floor:s.floor,x:p.x,hp:e.hp,
   guards:playing&&!roof?s.enemies.filter(n=>n.hp>0&&!n.rear&&Math.abs(n.x-p.x)<430).length:0,
   scanned:playing&&s.floor===0&&s.scans?.[0]>=0,showcase:playing&&!!s.showcase,
   rear:playing&&!roof&&s.enemies.some(n=>n.rear&&n.hp>0),
   arcade:playing&&ArcadeMallWorld.nearArcade(s,p),
   squire:playing&&!roof&&s.enemies.some(n=>n.kind==='squire'&&n.hp>0&&Math.abs(n.x-p.x)<420),alarm:playing&&s.floor<2&&s.alarm>0,
   camera:playing&&!roof&&Object.values(s.cams||{}).some(c=>c.seen>.2),
   bossActive:roof&&b.active&&b.phase!=='arrival'&&s.ending<0,bossHalf:roof&&s.ending<0&&b.hp>0&&b.hp<=b.maxHp/2,bossDown:s.ending>=.5},dt);}
 function shake(amount){if(presentation)presentation.timeline.state.shake=Math.max(presentation.timeline.state.shake,amount);}
 // Lo que suena en la salida: la cornisa cede, la palanca baja, la antena muere y llega Vega.
 function sceneSounds(from){
  if(!Stage||s.ending<0)return;const at=Stage.CUES,to=s.ending,crossed=t=>from<t&&to>=t;
  if(crossed(at.crack)){audio.play('steelTear',{gain:.35});shake(.4);}
  for(const [i,t]of [1.8,2.5,3.3,4.1].entries())if(crossed(t)){audio.play(i%2?'debris':'explosion',{gain:.4-i*.06,pan:.4});shake(.45-i*.08);}
  if(crossed(at.pull))audio.play('door',{gain:.45});if(crossed(at.pull+.12)||crossed(at.pull+.4))audio.play('plasma',{gain:.2});if(crossed(at.dead))audio.play('distant',{gain:.4});
  if(crossed(at.board))audio.play('land',{gain:.3});
  audio.loop?.('helicopter',to<at.heli?0:Stage.ending(to,s.exit||p).heli.loud);
 }
 // En la salida, el propio jugador sigue el guion: anda, baja la palanca, corre y sube.
 function runEnding(dt){
  if(!Stage)return;const h=Stage.ending(s.ending,s.exit||p).hero;
  Object.assign(p,{x:h.x,y:h.y,vx:h.vx,vy:h.vy,facing:h.facing,grounded:h.grounded,ground:s.geometry.platforms[0],jetpack:false,heroFlight:false,rope:null,ladder:null,burrow:null,crouching:false,sprinting:p.form==='wolf'&&Math.abs(h.vx)>170,slide:0,claw:0,kick:0,ram:null,wolfAttack:null,jumpTurn:null,hurt:0});
  p.aim={x:p.facing,y:0};
 }
 // Ventaja secreta de este mundo (secrets.js).
 const stash=window.ArcadeSecrets?.spot({id:'m6',profile,player:p,encounter:e,notify,play:(name,o)=>audio.play(name,o),save,x:3166,y:270,touch:36,grate:{max:3}});
 const stashHere=()=>s.floor===1&&s.ending<0&&!s.stairs.active;
 let sirens=0,sirenWait=0;
 function update(dt){ArcadeProgression.tickProtection(p,dt);ArcadeDeveloperMode.tick(p,e);const input=controls();narrate(dt);ArcadeZombieForm.tick(p,dt);for(const k of ['transform','claw','kick','healGlow'])p[k]=Math.max(0,(p[k]||0)-dt);noticeAge=Math.max(0,noticeAge-dt);
  audio.music?.follow?.(dt,p,e,{quiet:s.intro<Mall.INTRO||s.stairs.active,boss:s.boss.active,victory:s.ending>=0});
  if(queue.has('interact')){interact();queue.delete('interact');if(arcade.active)return;}
  if(s.intro>=Mall.INTRO&&s.ending<0){const actual=p.transform>0||s.stairs.active?{}:input;ArcadeArsenal.playerAim(p,actual,{queuedAim,turn:false});s.mode=ArcadeMallWorld.stepPlayer(s,p,ArcadeArsenal.movementInput(p,actual),dt);p.crouching=!!s.mode.crouching;p.aimHeight=p.crouching?20:28;if(p.aim.x&&p.form!=='wolf'&&!p.rope)p.facing=Math.sign(p.aim.x);ArcadeSoldierAnimation.advanceWalk(p,dt);
   const message=ArcadeMissionCombat.update(e,p,actual,dt,s.geometry.platforms,powers,profile,{left:s.camera.x,right:s.camera.x+960,top:s.camera.y,bottom:s.camera.y+540},gunshot);if(message)notify(message);ArcadePhysics.updateIdle(p,actual,dt);
  }else if(s.ending>=0)ArcadeMissionCombat.aftermath(e,p,powers,dt,s.geometry.platforms);
  // La sirena suena tres veces y se calla: las luces siguen girando.
  if(sirens>0&&acting()&&(sirenWait-=dt)<=0){sirens--;sirenWait=1.1;audio.play('bossAlarm',{gain:.4});}
  const sceneAge=s.ending,events=ArcadeMallWorld.update(s,p,e,input,dt);
  if(s.intro<Mall.INTRO||s.ending>=0){if(s.ending>=0)runEnding(dt);ArcadeSoldierAnimation.advanceWalk(p,dt);sceneSounds(sceneAge);}
  // Pasos, saltos, caídas, explosiones, recogidas y ataques del jefe.
  if(acting())soundEvents?.update({player:p,encounter:e,powers,dischargesHandled:true},dt);soundEvents?.boss?.(s.boss?.active?s.boss:null,s.hazards,p,['distant',.4]);
  if(stashHere()&&acting())stash?.update(dt,p,e);indicators?.update(dt,combatView());for(const ev of events){if(ev.type==='rear'){notify('← Refuerzos por el pasillo');audio.play('land',{gain:.25,pan:-.75});}if(ev.type==='points'){if(/^Estrella/.test(ev.text||''))audio.play('star',{gain:.7});score.total+=ev.amount;ArcadeProgression.credit(profile,ev.amount);notify(ev.text+' · +'+ev.amount);save();}if(ev.type==='checkpoint'){if(!ev.keepPowers){powers.beams=[];powers.drones=[];powers.turrets=[];powers.effects=[];}notify(ev.text);audio.play('pickup',{gain:.5});save();}if(ev.type==='pickup')notify(ev.text);
   if(ev.type==='scan'){audio.play('pickup',{gain:.3});audio.play('shield',{gain:.2});}
   if(ev.type==='alarm'){sirens=3;notify(s.floor?'¡Alarma! El detector ha llamado a un escudero':'¡Alarma! El detector ha avisado a los guardias');}
   if(ev.type==='camera'){audio.play(ev.act==='call'?'bossAlarm':'uiMove',{gain:ev.act==='call'?.32:.4});if(ev.act==='call')notify('Una cámara te ha visto · Llega un guardia');}
   if(ev.type==='crack')audio.play(ev.kind==='machine'?'glass':'armorImpact',{gain:.3});
   if(ev.type==='shatter'){audio.play('glass',{gain:.45});audio.play(ev.kind==='camera'?'plasma':'steelTear',{gain:.25});e.explosions.push({x:ev.x,y:ev.y,radius:26,maxLife:.3,life:.3,kind:'spark'});if(ev.kind==='arch')shake(.25);}
   if(ev.type==='squire'){if(ev.act==='block')audio.play('ricochet',{gain:.35});if(ev.act==='brace')audio.play('grip',{gain:.5});if(ev.act==='bash'){audio.play('coverHit',{gain:.5});shake(.3);}
    if(ev.act==='brace'&&!staged.squire){staged.squire=true;notify('Escudero · Rodéalo, golpéalo de cerca o espera a que se canse');}}
   if(ev.type==='boss'){presentation?.intro('EL COLOSO','Lote 12 · Piedra que respira');audio.play('distant',{gain:.5});}
   if(ev.type==='rage'){presentation?.phase('LA PIEDRA SE AGRIETA','El Coloso ya casi no descansa');audio.play('steelTear',{gain:.45});}if(ev.type==='stairs'&&(ev.phase==='walk'||ev.dir<0&&ev.phase==='out'))audio.play('step',{gain:.35});if(ev.type==='ending'){pointer?.release();presentation?.defeat('EL COLOSO HA CAÍDO','La azotea es tuya');audio.play('explosion',{gain:.5});save();}if(ev.type==='complete')finish();}
  queue.clear();queuedAim=null;if(e.dead){p.jetpack=false;pause();return;}age+=dt;if(age>2){age=0;save();}
 }
 // Lo que los indicadores comunes necesitan saber de esta misión.
 function combatView(){const roof=s.floor===3;return{player:p,encounter:e,enemies:roof?[]:s.enemies,bosses:roof&&s.boss.active&&s.boss.phase!=='arrival'?[{unit:s.boss,name:'El Coloso'}]:[]};}
 function missionProgress(){
  if(s.intro<Mall.INTRO||s.ending>=0||e.dead)return null;
  // Tres plantas, tres tercios largos; el Coloso ocupa el último décimo de la barra.
  const b=s.boss,roof=s.floor===3,value=roof?.9+.1*(1-b.hp/b.maxHp):.3*(s.floor+Math.max(0,Math.min(1,p.x/Mall.escalator(s.floor).entry)));
  return{axis:'x',value,label:roof?'AZOTEA':'PLANTA '+(s.floor+1)+' DE 3',
   objective:roof?b.active?b.rage?'Remata al Coloso: la piedra cede':'Derriba al Coloso':'Llega a la antena de la azotea':s.stairs.active?'Sube':'Cruza la planta '+(s.floor+1)+' hasta la escalera mecánica',
   marks:[1,2,3].map(i=>({at:i*.3,icon:'flag',done:s.floor>=i})).concat({at:.985,icon:'skull',done:b.hp<=0})};
 }
 const acting=()=>started&&s.intro>=Mall.INTRO&&!s.stairs.active&&s.ending<0&&!e.dead;
 function drawIndicators(){if(!acting())return;const v=lens();indicators?.draw(ctx,{...combatView(),camera:{x:s.camera.x+v.x,y:s.camera.y+v.y},zoom:v.zoom,pointer:pointer?.cursor||null});}
 function showIndicators(){indicators?.panels({player:p,encounter:e});indicators?.progress(missionProgress());}
 function ui(){const cinematic=s.intro<Mall.INTRO||s.ending>=0;document.querySelector('.viewport').classList.toggle('road-cinematic',cinematic);hud.update(locked());dock();wheel.update(p.form,true,locked(),p.zombieUnlocked,p.formCooldown,p.robotUnlocked,p.tankUnlocked,p.fighterUnlocked,p.heroUnlocked);
  ArcadeProgression.carryStars(profile,'m6',{set:s.stars,taken:s.taken,store});$('stars-two').textContent='★ '+s.stars.size+' / 3';$('region-two').textContent=ArcadeMallWorld.names[s.floor];$('route-two').max=4;$('route-two').value=s.floor+p.x/ArcadeMallWorld.widths[s.floor];$('distance-two').textContent=s.floor===3?'AZOTEA':'PLANTA '+(s.floor+1)+' / 3';const shop=ArcadeMallWorld.nearArcade(s,p);const button=$('mall-interact');button.hidden=locked()||!p.grounded||!!p.burrow||!shop;button.textContent='▶ JUGAR · Salón Arcade (↑ o W)';$('context-two').textContent=noticeAge>0?notice:shop?'▶ Pulsa ↑ o W para jugar · Tres máquinas gratis':s.floor===3?({arrival:'El Coloso trepa por la fachada.',fistWarn:'Puño · Sal de la marca en el suelo.',sweepWarn:'Barrido · Salta la onda.',sweep:'Barrido · Salta la onda.',throwWarn:'Lanzamiento · Sal de la mira.',rocksWarn:'Escombros · Muévete entre las marcas.',recover:'Ataca al torso mientras recupera el equilibrio.'}[s.boss.phase]||'Dispara al torso del Coloso.'):'Avanza por la galería · Escaleras mecánicas al fondo →';$('state').textContent=ArcadeZombieForm.label(p.form);$('hook-status').textContent=p.form==='soldier'?(p.noHook?'':'E · TELARAÑA / ')+'F · JETPACK':'T · CAMBIAR FORMA';$('boss-hud').hidden=s.floor!==3||!s.boss.active||s.ending>=0;$('boss-title').textContent='JEFE · EL COLOSO';$('boss-value').textContent=ArcadeDamage.show(s.boss.hp)+' / '+ArcadeDamage.show(s.boss.maxHp);$('boss-fill').style.width=100*s.boss.hp/s.boss.maxHp+'%';const bar=$('boss-fill').parentElement;bar.setAttribute('aria-label','Vida del Coloso');bar.setAttribute('aria-valuemax',s.boss.maxHp);bar.setAttribute('aria-valuenow',s.boss.hp);
 }
 const paths=ArcadeMallRenderer.paths;
 function loadLevel(){if(loaded)return Promise.resolve(true);if(loading)return loading;const useZombie=p.zombieUnlocked||p.form==='zombie';
    const levelArt=Object.entries(paths).filter(([key])=>useZombie||!/^zombie[A-Z]/.test(key));
    ArcadeLoading.begin(levelArt.length,loadLevel);loading=Promise.all([ArcadeAdvancedForms.load(p),(p.robotUnlocked||p.form==='robot')?ArcadeRobotForm.load():null,...levelArt.map(([id,path])=>new Promise((resolve,reject)=>{const img=new Image();img.onload=()=>{images[id]=path.endsWith('.webp')||id.endsWith('Actions')?img:prepareWhiteDeath(img);ArcadeLoading.step();resolve();};img.onerror=()=>reject(Error(path));img.src=path;}))]).then(()=>{
    renderer=ArcadeMallRenderer.create(images);
    ArcadeJetpackRenderer.setSheet(images.jetMk2);
    ArcadeZombieForm.setShockSheet(images.shock);
    ArcadeCheckpoints.setSheet(images.checkpointPc);
    ArcadeFormTransition.setSheet(images.formTransition);
    ArcadeImpact.setSheet(images.impact);
    ArcadePowerSprites.setSpriteSheet(images.powerSheet);
    ArcadePowerSprites.setOrbitalSheet(images.orbitalSheet);
    if(useZombie){
      ArcadeZombieForm.setRunSheet(images.zombieRun);
      ArcadeZombieForm.setCastSheet(images.zombieCast);
      ArcadeZombieForm.setSheet(images.zombiePlayer);
      ArcadeZombieForm.setExtra(images.zombieExtra);
      ArcadeZombieForm.setPlayerSheets(images.zombieSoldier,images.zombieSoldierExtra);
      ArcadeZombieForm.setIdleSheet(images.zombieIdle);
    }
    wheel.setSprites(images.soldier,SOLDIER_V2_FRAMES[0][0],images.wolf,ACTION_FRAMES.wolf[0][7]);
    ArcadeFormTransition.setEndpoint('wolf',images.wolfActions,ArcadeSoldierAnimation.wolfActionFrames[0][0],ArcadeSoldierAnimation.wolfActionFrames[0][0][3]*ArcadeSoldierAnimation.wolfActionScale);
    loaded=true;
    play.disabled=false;
    play.textContent='Entrar al centro comercial';
    canvas.width=960;
    canvas.height=540;
    renderer.warm?.(ctx,s,p,e,['soldier','wolf','zombie','robot','tank','fighter','hero'].filter(form=>form==='soldier'||form==='wolf'||form===p.form||p[form+'Unlocked']),powers);
    ArcadeLoading.finish();
    mainMenu.ready({autoPlay:!!entry});
    ui();
    return true;
  }).catch(error=>{console.error(error);loading=null;ArcadeLoading.fail();mainMenu.fail();return false;});return loading;}
 mainMenu.defer(loadLevel);if(entry)loadLevel();const budget=ArcadeFrameBudget.create();
 // Cámara cercana: personajes más grandes fuera de cinemáticas y jefes.
 const view=ArcadeFrameBudget.createView?.(1.75)||{limit:1,update(){},draw(c,w,h,x,y,f,d,paint){paint();}},stage=document.querySelector('.viewport'),closeUp=()=>!stage?.classList?.contains?.('road-cinematic')&&!!$('boss-hud')?.hidden&&!s.stairs?.roof;

 function frame(t){ArcadeDeveloperMode.poll();ArcadeControls.poll(t);const plan=budget.plan(t,{paused,hidden:document.hidden,width:960,height:540}),dt=Math.min(.08,(t-last)/1000||0);last=t;if(loaded){if(!paused&&!window.__hold){acc+=dt*(presentation?presentation.tick(dt):1)*(window.ArcadeBalance?.pace()??1);while(acc>=1/120){update(1/120);acc-=1/120;if(paused){acc=0;break;}}}else acc=0;if(plan.render)paint(dt);story?.render(paused||s.intro<Mall.INTRO);if(plan.hud){ui();showIndicators();}}requestAnimationFrame(frame);}requestAnimationFrame(frame);
 // Con el mouse la cámara no se adelanta: se centra, para que la mira no la arrastre al girar.
 function paint(dt){view.update(closeUp()?view.limit:1,dt);view.draw(ctx,960,540,p.x-s.camera.x,p.y-s.camera.y-30,pointer?.cursor?0:p.facing||1,dt,()=>{renderer.draw(ctx,s,p,e,powers,profile);if(stashHere())stash?.draw(ctx,-s.camera.x,-s.camera.y);});renderer.overlay?.(ctx,s,p);
  if(s.intro<Mall.INTRO||s.ending>=0)window.ArcadePixelCinema?.finish(ctx,{overlay:true});else window.ArcadePixelCinema?.release?.();
  presentation?.draw(ctx,960,540);drawIndicators();}
 if(window.ArcadeMissionKit&&new URLSearchParams(location.search).has('debug'))window.__game=ArcadeMissionKit.debug({ctx,images,player:p,stats:e,powers,profile,canvas,get state(){return s;},get paused(){return paused;},get renderer(){return renderer;},get view(){return view;}},{step(dt){presentation?.tick(dt);update(dt);},dead:()=>paused||e.dead,redraw(){paint(1/60);ui();showIndicators();}});
})();
