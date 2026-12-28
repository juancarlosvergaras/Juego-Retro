(() => {
 'use strict';
  if(window.ArcadeCampaign?.guardEntry && !ArcadeCampaign.guardEntry('m7'))return;
 const $=id=>document.getElementById(id),canvas=$('level-two'),ctx=canvas.getContext('2d'),menu=$('level-two-menu'),play=$('play-two'),audio=ArcadeAudio.create(),soundEvents=window.ArcadeSoundEvents?.create?.(audio);
 // Historia, puesta en escena e indicadores compartidos con las misiones 1 a 6.
 const story=window.ArcadeMissionSevenStory?.mount(canvas.parentElement),presentation=window.ArcadeBossPresentation?.create(canvas.parentElement,canvas),staged={};let briefed=false;
 const indicators=window.ArcadeCombatHud?.create({canvas,host:canvas.parentElement}),Space=ArcadeSpaceWorld,Stage=window.ArcadeSpaceStage;
 const store=ArcadeDeveloperMode.storage(localStorage),key='cap-dollar.mission-seven.v1',entry=new URLSearchParams(location.search).get('entry'),fresh=entry==='select'||entry==='campaign';
 let saved={};try{if(!fresh)saved=JSON.parse(store.getItem(key)||'{}')||{};}catch{}
 const carry=ArcadeCampaign.loadout(store,fresh?'campaign':entry,saved),profile=ArcadeProgression.load(store),e=ArcadeMissionCombat.create(ArcadeCampaign.inventory(carry.inventory)),p=ArcadePhysics.createPlayer(),powers=ArcadePowers.create();
 if(carry.tankUnlocked)profile.tankUnlocked=true;if(carry.fighterUnlocked)profile.fighterUnlocked=true;if(carry.robotUnlocked)profile.robotUnlocked=true;if(carry.zombieUnlocked)profile.zombieUnlocked=true;if(fresh)ArcadeProgression.beginWorld(profile);ArcadeProgression.apply(profile,p,e,true);
 Object.assign(p,{x:200,y:414,lane:414,form:carry.form||'soldier',facing:1,grounded:false,jumps:0,jetpack:false,roadBoost:false,onMotorcycle:false,inSeaMission:false});
 if(!fresh&&saved.space&&!saved.dead&&Number.isFinite(carry.life))e.hp=Math.max(1,Math.min(e.maxHp,carry.life));
 ArcadeZombieForm.restoreBody(p,saved.form||p.form,true);
 if(!fresh&&!saved.dead&&Number.isFinite(saved.fuel))p.fuel=Math.min(p.fuelMax,Math.max(0,saved.fuel));
 p.formCooldown=Math.min(2,Math.max(0,Number(carry.formCooldown)||0));for(const [id,v]of Object.entries(carry.cooldowns||{}))if(Number.isFinite(v)&&v>0)powers.cooldowns[id]=v;
 const bossScale=level=>level.bossHealth??level.health;
 let difficulty=ArcadeDifficulty.get(ArcadeDifficulty.load(store)),s=Space.create(saved.space||{},difficulty.health,bossScale(difficulty));if(saved.dead)s=ArcadeSpaceWorld.retry(s);
 ArcadeSpaceWorld.configure(s,p,e);
 ArcadeDifficulty.applyPlayerDamage(e,difficulty.id);let score={total:carry.score||0},paused=true,started=false,loaded=false,loading=null,renderer,last=0,acc=0,age=0,noticeAge=0,notice='',mainMenu=null,leaving=false;const images={},keys=new Set(),queue=new Set(),firePointers=new Set();let pointer=null;
 ArcadeProgression.protect(p,saved.dead?ArcadeProgression.RESPAWN_SECONDS:(saved.respawnProtection||0));
 ArcadeDeveloperMode.prepare(profile,p,e,powers);
 // La dificultad y el panel de balance llegan por el mismo sitio, también a media partida.
 function applyDifficulty(id){difficulty=ArcadeDifficulty.get(id);Space.rescale(s,difficulty.health,bossScale(difficulty));ArcadeDifficulty.applyPlayerDamage(e,difficulty.id);}
 window.ArcadeBalance?.subscribe(()=>{ArcadeProgression.apply(profile,p,e);applyDifficulty(ArcadeDifficulty.load(store));});
 window.__arcadeSlot=()=>e.inventory.selected;
 function save(){if(leaving||!started)return;if(e.dead)ArcadeProgression.loseLife(profile,e,key);try{profile.shield=p.shield;ArcadeProgression.save(profile,store);const shared=ArcadeCampaign.snapshot(p,e,score,powers);store.setItem(key,JSON.stringify({...shared,respawnProtection:p.respawnProtection,dead:e.dead,space:ArcadeSpaceWorld.snapshot(s,p)}));ArcadeCampaign.write(store,{...shared,level:7,arrival:false,complete:s.complete});}catch{}}
 function notify(text){notice=text;noticeAge=3;}
 function locked(){return paused||s.intro<Space.INTRO||s.travel>=0||s.ending>=0||p.transform>0;}
 function switchForm(target){if(locked())return;p.previousForm=p.form;if(ArcadeZombieForm.change(e,p,target)){notify(ArcadeZombieForm.label(p.form)+' · Nave alienígena'+' · T en 2 s');save();}else if(p.formCooldown>0)notify('Transformación en '+Math.ceil(p.formCooldown)+' s');}
 const wheel=ArcadeCharacterWheel.create($('characters-two'),switchForm);
 function chooseWeapon(slot){if(locked())return;if(ArcadeArsenal.selectWeapon(e.inventory,slot,p.form))save();}
 function cyclePower(){if(locked())return;const list=profile.owned;profile.equipped=list[(list.indexOf(profile.equipped)+1)%list.length]||null;save();}
 const hud=ArcadeMissionHud.create({hints:true,player:p,encounter:e,profile,powers,canvas,audio,score:()=>score.total,onSelect:chooseWeapon,onPower:()=>{if(!locked())queue.add('power');},onCycle:cyclePower,onPersist:save});
 const dock=ArcadeRobotForm.installDock(p,e,save);
 function clear(){keys.clear();queue.clear();firePointers.clear();}
 function pause(){if(!loaded)return;pointer?.release();paused=true;clear();audio.rest();save();menu.hidden=false;canvas.inert=true;$('pause-options').hidden=false;$('level-two-title').textContent=e.dead?'Has caído en la nave':'Partida en pausa';$('level-two-message').textContent=e.dead?'Vuelve al último checkpoint con tus armas y mejoras.':'La misión queda detenida mientras consultas el menú.';play.textContent=e.dead?'Volver al CHECK POINT':'Continuar';if(e.dead)ArcadeProgression.showGameOver(document,profile);play.focus();}
 // La misión cierra con el mismo parte que las misiones 1 a 4; el panel antiguo queda de respaldo.
 function finish(){ArcadeCampaign.markCompleted(store,7);pointer?.release();audio.loop?.('helicopter',0);paused=true;clear();audio.setRunning(false);save();canvas.inert=true;
  if(window.ArcadeMissionResults?.show){const t=Space.tally(s),debrief=()=>ArcadeMissionResults.show({kicker:'MISIÓN 07 COMPLETADA',title:'EL SOBERANO DEL VACÍO',epilogue:story?.epilogue||'',stats:[['Puntos',(score.total||0).toLocaleString('es-CO')],['Enemigos abatidos',t.fallen+' / '+t.total],['Tiempo',window.ArcadeMissionKit?ArcadeMissionKit.clock(t.seconds):Math.round(t.seconds)+' s'],['Estrellas',t.stars+' / '+t.starTotal],['Pulso del Vacío','Conseguido']],next:{label:'Nueva York · Misión 08',run:()=>$('victory-next').click()},retry:{label:'Repetir misión',run:()=>$('victory-replay').click()}});
  // Epílogo a pantalla completa antes del parte.
  if(story?.outro)story.outro(debrief,{form:p.form,inventory:ArcadeCampaign.inventory(e.inventory),actors:images});else debrief();return;}
  $('victory-screen').hidden=false;$('victory-menu').focus();}
 play.onclick=()=>{if(!loaded||story?.briefingOpen())return;if(ArcadeProgression.restartLives(profile,store,key)){leaving=true;location.assign('level-seven.html?entry=select');return;}if(s.complete){finish();return;}
  // Una partida nueva abre con el informe animado; reanudar o volver de la pausa va directo a la nave.
  if(story&&!briefed&&!e.dead&&s.intro===0){briefed=true;menu.hidden=true;story.briefing(()=>play.click());return;}
  if(e.dead){s=ArcadeSpaceWorld.retry(s);presentation?.reset();indicators?.reset();delete staged.boss;p.wolfAttack=null;e.weaponAction=null;e.dead=false;e.hp=e.maxHp;ArcadeSpaceWorld.configure(s,p,e);e.lifeLost=false;ArcadeProgression.protect(p);p.transform=0;p.hurt=0;e.robotWait=null;powers.beams=[];powers.drones=[];powers.turrets=[];powers.effects=[];}
  started=true;paused=false;clear();menu.hidden=true;canvas.inert=false;audio.unlock();audio.setRunning(true);canvas.focus();save();if(entry)history.replaceState(null,'','level-seven.html');};
 $('pause-two').onclick=()=>paused?play.click():pause();$('show-shortcuts').onclick=()=>{const panel=$('shortcuts'),button=$('show-shortcuts');panel.hidden=!panel.hidden;button.textContent=panel.hidden?'Ver controles':'Ocultar controles';button.setAttribute('aria-expanded',String(!panel.hidden));};$('restart').onclick=()=>{save();leaving=true;location.assign('level-seven.html?entry=select');};
 mainMenu=ArcadeMainMenu.create({mission:7,resumeAvailable:!!saved.space,soundControls:document.querySelector('.sound-controls'),tutorial:ArcadeTutorial.create(store),difficulty:ArcadeDifficulty.load(store),onPlay(){play.click();},onPause(){pause();menu.hidden=true;},onSound(){audio.rest();},onSelectMission(){save();leaving=true;},onDifficulty(id){applyDifficulty(id);return ArcadeDifficulty.save(id,store);}});
 $('open-main-menu').onclick=()=>mainMenu.show();$('victory-menu').onclick=()=>{save();leaving=true;location.assign('base.html');};$('victory-next').onclick=()=>{save();leaving=true;ArcadeCampaign.transferEight(store,p,e,score,powers);location.assign(ArcadeCampaign.next(8));};$('victory-replay').onclick=()=>{save();leaving=true;location.assign('level-seven.html?entry=select');};
 let queuedAim=null;
 function cycleWeapon(step){const a=e.inventory.owned.filter(s=>ArcadeArsenal.canEquip(p.form,s)).sort((x,y)=>x-y);if(a.length)chooseWeapon(a[(a.indexOf(e.inventory.selected)+step+a.length)%a.length]);}
 function press(code){if(paused||story?.briefingOpen())return;if(code==='Space'||code==='Enter'){if(s.intro<Space.INTRO){Space.skipIntro(s,p);return;}if(s.ending>=0&&!s.complete){s.ending=Math.max(s.ending,Space.ENDING-.05);return;}}keys.add(code);if(locked())return;if(code==='Space')queue.add('jump');if(code==='ArrowUp'||code==='KeyW')queue.add('interact');if(code==='KeyE')queue.add('hook');if(code==='KeyF')queue.add('jet');if(code==='KeyT')switchForm();if(code==='KeyG')queue.add('power');if(code==='KeyH')cyclePower();if(code==='KeyL'&&p.form==='robot'){ArcadeRobotForm.cycle(e.inventory);save();}if(code==='KeyL')queue.add('kick');if(ArcadeArsenal.fireKeys.includes(code)){queue.add('fire');queuedAim=ArcadeArsenal.aimDirection(ArcadeArsenal.aimInput(controls()),p.facing);}if(/^Digit[0-9]$/.test(code))chooseWeapon(Number(code.slice(-1))||10);if(code==='BracketLeft'||code==='BracketRight')cycleWeapon(code==='BracketRight'?1:-1);}
 window.addEventListener('keydown',ev=>{if(mainMenu.isOpen()||!$('victory-screen').hidden||window.ArcadeMissionResults?.isOpen?.()||story?.briefingOpen())return;const code=ArcadeArsenal.controlCode(ev);if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Space',...ArcadeArsenal.fireKeys].includes(code))ev.preventDefault();if(code==='Escape'||code==='KeyP'){paused?play.click():pause();return;}if(!ev.repeat)press(code);});
 window.addEventListener('keyup',ev=>{keys.delete(ArcadeArsenal.controlCode(ev));keys.delete(ev.code);});
 for(const b of document.querySelectorAll('[data-key]')){b.addEventListener('pointerdown',ev=>{ev.preventDefault();b.setPointerCapture(ev.pointerId);press(b.dataset.key);});for(const kind of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(kind,()=>keys.delete(b.dataset.key));}
 // Mouse: clic izquierdo dispara, el derecho lanza el poder (o el golpe secundario de cada
 // forma), la rueda cambia de arma y su clic, de poder.
 const playable=()=>loaded&&!locked()&&!e.dead&&!mainMenu?.isOpen();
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
 window.addEventListener('blur',()=>{if(!paused&&!window.__keepRunning)pause();});document.addEventListener('visibilitychange',()=>{if(document.hidden&&!paused&&!window.__keepRunning)pause();});window.addEventListener('pagehide',save);
 function controls(){
  if(locked())firePointers.clear();
  const input=ArcadeControls.decorate({left:keys.has('KeyA')||keys.has('ArrowLeft'),right:keys.has('KeyD')||keys.has('ArrowRight'),up:keys.has('KeyW')||keys.has('ArrowUp'),down:keys.has('KeyS')||keys.has('ArrowDown'),run:keys.has('ShiftLeft')||keys.has('ShiftRight'),jumpPressed:queue.has('jump'),hookPressed:queue.has('hook'),hookHeld:keys.has('KeyE'),jetpackPressed:queue.has('jet'),kick:p.form!=='robot'&&(queue.has('kick')||keys.has('KeyL')),power:queue.has('power')||keys.has('KeyG'),...ArcadeArsenal.triggerInput(keys,firePointers.size>0,queue.has('fire'))});
  return pointer?pointer.apply(input,p,e.inventory.selected):input;
 }
 function interact(){if(locked())return;if(ArcadeSpaceWorld.interact(s,p)==='airlock'){clear();audio.play('door',{gain:.4});e.bullets=[];p.rope=null;p.jetpack=false;p.burrow=null;save();}}
 $('mall-interact').onclick=interact;
 // La radio sigue lo que ocurre en la nave; el contexto solo lleva datos sencillos.
 function narrate(dt){
  if(presentation){const once=(id,kind,...text)=>{if(staged[id])return;staged[id]=true;presentation[kind](...text);};
   if(s.intro>=.7&&s.intro<Space.INTRO-1.5)once('title','title','MISIÓN 07','EL SOBERANO DEL VACÍO','El cliente de los lotes · Quiere vivo el 09');
   if(Stage&&s.ending>=Stage.CUES.take&&s.ending<Stage.CUES.deck)once('pulse','title','PODER PERMANENTE','PULSO DEL VACÍO','Lo que latía dentro del Soberano ahora late contigo');}
  if(!story)return;const b=s.boss,playing=s.intro>=Space.INTRO&&s.ending<0,core=s.floor===2,near=n=>n.hp>0&&Math.abs(n.x-p.x)<520;
  story.update({playing,floor:s.floor,x:p.x,hp:e.hp,
   aliens:playing&&!core?s.enemies.filter(n=>n.kind!=='alienPilot'&&near(n)).length:0,
   pilots:playing&&!core?s.enemies.filter(n=>n.kind==='alienPilot'&&near(n)).length:0,
   showcase:playing&&!!s.showcase,
   battery:playing&&Object.values(s.guns||{}).some(g=>g.age>=0),hatching:playing&&s.floor===1&&s.enemies.some(n=>n.kind==='larva'&&n.hp>0),openHull:playing&&s.floor===0&&p.x>2960&&p.x<4300,
   airlockNear:playing&&!core&&p.x>ArcadeSpaceWorld.widths[s.floor]-620,
   bossActive:core&&b.active&&b.phase!=='arrival'&&s.ending<0,bossHalf:core&&s.ending<0&&b.hp>0&&b.hp<=b.maxHp/2,bossDown:s.ending>=.6},dt);}
 function shake(amount){if(presentation)presentation.timeline.state.shake=Math.max(presentation.timeline.state.shake,amount);}
 // Lo que suena en las escenas: el helicóptero, la esclusa, el pulso, la nave que se apaga y el haz.
 function sceneSounds(introFrom,travelFrom,from){
  if(!Stage)return;const C=Stage.CUES;
  if(s.intro<Space.INTRO||introFrom<Space.INTRO){
   if(introFrom<Stage.HOP[1]&&s.intro>=Stage.HOP[1]&&s.intro<Space.INTRO)audio.play('land',{gain:.35});
   const cut=Stage.intro(s.intro,s.x).heli;audio.loop?.('helicopter',cut.visible?cut.loud:0);
  }
  if(travelFrom>=0&&travelFrom<1.85&&s.travel>=1.85)audio.play('door',{gain:.35});
  if(s.ending<0)return;const crossed=t=>from<t&&s.ending>=t;
  for(const [i,t]of [.1,.7,1.4].entries())if(crossed(t)){audio.play(i%2?'debris':'explosion',{gain:.42-i*.08,pan:.35});shake(.4);}
  if(crossed(C.take)){audio.play('shield',{gain:.45});shake(.3);}
  if(crossed(C.fail)){audio.play('distant',{gain:.5});shake(.8);}
  if(crossed(C.beam-.3))audio.play('door',{gain:.4});if(crossed(C.beam+.1))audio.play('plasma',{gain:.3});
  if(crossed(C.off))audio.play('land',{gain:.35});if(crossed(C.board))audio.play('land',{gain:.3});
  for(const [i,t]of [4.3,5.6,7.6,9.3,10.7,11.9,12.9,14.2].entries())if(crossed(t))audio.play(i%2?'explosion':'distant',{gain:.22+.05*(i%3),pan:i%2?.4:-.4});
  audio.loop?.('helicopter',s.ending<C.heli?0:Stage.heli(s.ending).loud);
 }
 // En la salida, el propio jugador sigue el guion: recibe el pulso, corre al haz, sube y embarca.
 function runEnding(){
  if(!Stage)return;const h=Stage.ending(s.ending,s.exit||p,s.boss.x).hero;
  Object.assign(p,{x:h.x,y:h.y,vx:h.vx,vy:h.floating?-40:h.vy,facing:h.facing,grounded:h.grounded,ground:s.geometry.platforms[0],jetpack:false,heroFlight:false,rope:null,ladder:null,burrow:null,crouching:false,sprinting:p.form==='wolf'&&Math.abs(h.vx)>170,slide:0,claw:0,kick:0,ram:null,wolfAttack:null,jumpTurn:null,hurt:0});
  p.aim={x:p.facing,y:0};
 }
 // Ventaja secreta de este mundo (secrets.js).
 const stash=window.ArcadeSecrets?.spot({id:'m7',profile,player:p,encounter:e,notify,play:(name,o)=>audio.play(name,o),save,x:4270,y:168,touch:36,grate:{max:3}});
 const stashHere=()=>s.floor===1&&s.ending<0&&s.travel<0;
 function update(dt){ArcadeProgression.tickProtection(p,dt);ArcadeDeveloperMode.tick(p,e);const input=controls();narrate(dt);ArcadeZombieForm.tick(p,dt);for(const k of ['transform','claw','kick','healGlow'])p[k]=Math.max(0,(p[k]||0)-dt);noticeAge=Math.max(0,noticeAge-dt);
  audio.music?.follow?.(dt,p,e,{quiet:s.intro<Space.INTRO||s.travel>=0,boss:s.boss.active,victory:s.ending>=0});
  if(queue.has('interact')){interact();queue.delete('interact');}
  if(s.intro>=Space.INTRO&&s.travel<0&&s.ending<0){const actual=p.transform>0?{}:input;ArcadeArsenal.playerAim(p,actual,{queuedAim,turn:false});s.mode=ArcadePhysics.step(p,ArcadeArsenal.movementInput(p,actual),dt,s.geometry.platforms,{anchors:[],ladders:[]});p.crouching=!!s.mode.crouching;p.aimHeight=p.crouching?20:28;if(p.aim.x&&p.form!=='wolf'&&!p.rope)p.facing=Math.sign(p.aim.x);ArcadeSoldierAnimation.advanceWalk(p,dt);
   ArcadeSpaceWorld.updateCamera(s,p);
   const message=ArcadeMissionCombat.update(e,p,actual,dt,s.geometry.platforms,powers,profile,{left:s.camera.x,right:s.camera.x+960,top:0,bottom:540},(source,sound)=>audio.play(sound,ArcadeSoundEvents.spatial(source,p)));if(message)notify(message);ArcadePhysics.updateIdle(p,actual,dt);
  }else if(s.ending>=0)ArcadeMissionCombat.aftermath(e,p,powers,dt,s.geometry.platforms);
  const ages=[s.intro,s.travel,s.ending],events=ArcadeSpaceWorld.update(s,p,e,input,dt);
  if(ages[0]<Space.INTRO||ages[1]>=0||s.ending>=0){if(s.ending>=0)runEnding();ArcadeSoldierAnimation.advanceWalk(p,dt);sceneSounds(...ages);}
  // Pasos, saltos, caídas, explosiones, recogidas y ataques del jefe.
  if(acting())soundEvents?.update({player:p,encounter:e,powers,dischargesHandled:true},dt);soundEvents?.boss?.(s.boss?.active?s.boss:null,s.hazards,p,['drone',.26]);
  if(stashHere()&&acting())stash?.update(dt,p,e);indicators?.update(dt,combatView());for(const ev of events){if(ev.type==='unlock'){if(!profile.owned.includes('alien'))profile.owned.push('alien');profile.equipped='alien';save();}if(ev.type==='points'){if(/^Estrella/.test(ev.text||''))audio.play('star',{gain:.7});score.total+=ev.amount;ArcadeProgression.credit(profile,ev.amount);notify(ev.text+' · +'+ev.amount);save();}if(ev.type==='checkpoint'){if(!ev.keepPowers){powers.beams=[];powers.drones=[];powers.turrets=[];powers.effects=[];}notify(ev.text);audio.play('pickup',{gain:.5});save();}if(ev.type==='pickup')notify(ev.text);
   if(ev.type==='gun'){audio.play(ev.act==='fire'?'cannon':'laser',{gain:ev.act==='fire'?.4:.22});if(ev.act==='charge'&&!staged.gun){staged.gun=true;notify('Batería del casco · Sal de las marcas y revienta el cañón');}if(ev.act==='fire')shake(.15);}
   if(ev.type==='orb')audio.play('plasma',{gain:.25});
   if(ev.type==='egg'){audio.play(ev.act==='crack'?'steelTear':'glass',{gain:.35});if(ev.act==='crack'&&!staged.egg){staged.egg=true;notify('La incubadora se abre · Rómpela antes de que salga la cría');}}
   if(ev.type==='crack')audio.play(ev.kind==='egg'?'glass':'armorImpact',{gain:.28});
   if(ev.type==='shatter'){audio.play(ev.kind==='egg'?'glass':'explosion',{gain:.45});if(ev.kind!=='egg')shake(ev.kind==='gun'?.5:.3);}
   if(ev.type==='quake'){shake(ev.amount*.6);if(ev.sound)audio.play(ev.sound,{gain:.45});}
   if(ev.type==='brood')audio.play('wolfHurt',{gain:.4});
   if(ev.type==='boss'){presentation?.intro('EL SOBERANO DEL VACÍO','Busca un cuerpo a su medida');audio.play('distant',{gain:.5});}
   if(ev.type==='rage'){presentation?.phase('EL VACÍO SE ENCIENDE','Encadena golpes · Su núcleo te devuelve 2 de salud');audio.play('plasma',{gain:.4});}
   if(ev.type==='ending'){pointer?.release();presentation?.defeat('EL SOBERANO HA CAÍDO','El pedido queda cancelado');audio.play('explosion',{gain:.5});save();}if(ev.type==='complete')finish();}
  queue.clear();queuedAim=null;if(e.dead){p.jetpack=false;pause();return;}age+=dt;if(age>2){age=0;save();}
 }
 // Lo que los indicadores comunes necesitan saber de esta misión.
 function combatView(){const core=s.floor===2;return{player:p,encounter:e,enemies:s.enemies,bosses:core&&s.boss.active&&s.boss.phase!=='arrival'?[{unit:s.boss,name:'El Soberano'}]:[]};}
 function missionProgress(){
  if(s.intro<Space.INTRO||s.ending>=0||e.dead)return null;
  // El casco es la mitad del camino, la galería otro tercio y el Soberano ocupa el final de la barra.
  const b=s.boss,core=s.floor===2,at=[0,.5,.85,1],part=core?1-b.hp/b.maxHp:Math.max(0,Math.min(1,p.x/(Space.widths[s.floor]-155)));
  return{axis:'x',value:at[s.floor]+(at[s.floor+1]-at[s.floor])*part,label:['CASCO EXTERIOR','GALERÍA','NÚCLEO'][s.floor],
   objective:core?b.active?b.rage?'Remata al Soberano: está encendido':'Derriba al Soberano':'Entra en el núcleo':s.travel>=0?'Cruza la esclusa':s.floor?'Llega al fondo de la galería':'Cruza el casco hasta la esclusa',
   marks:[1,2].map(i=>({at:at[i],icon:'flag',done:s.floor>=i})).concat({at:.985,icon:'skull',done:b.hp<=0})};
 }
 const acting=()=>started&&s.intro>=Space.INTRO&&s.travel<0&&s.ending<0&&!e.dead;
 // Letrero de avance: al entrar en cada sector y cuando alguien se queda parado sin saber adónde ir.
 let goAge=-1,goX=0,goFloor=-1,still=0;
 function drawGo(dt){
  if(!acting()||s.floor>1||ArcadeSpaceWorld.atAirlock(s,p)){goAge=-1;still=0;return;}
  if(goFloor!==s.floor){goFloor=s.floor;goAge=0;goX=p.x;}
  if(p.x>goX+60||p.x<goX-60){goX=p.x;still=0;}else still+=dt;if(still>7&&goAge<0)goAge=0;
  // Con una amenaza delante no se invita a avanzar.
  if(goAge<0||s.enemies.some(n=>n.hp>0&&Math.abs(n.x-p.x)<360)||Object.values(s.guns||{}).some(v=>v.age>=0))return;goAge+=dt;if(goAge>4&&still<7){goAge=-1;return;}
  window.ArcadeGoSign?.draw(ctx,{word:'GO',dir:1,age:goAge,width:960,y:196});
 }
 function drawIndicators(){if(!acting())return;const v=lens();indicators?.draw(ctx,{...combatView(),camera:{x:s.camera.x+v.x,y:s.camera.y+v.y},zoom:v.zoom,pointer:pointer?.cursor||null});}
 function showIndicators(){indicators?.panels({player:p,encounter:e});indicators?.progress(missionProgress());}
 const hints={arrival:'El Soberano despierta.',roar:'¡Se enciende! Ahora encadena más golpes.',glide:'Te busca: no te quedes quieto.',biteWarn:'Mordisco · Salta o aléjate.',bite:'Mordisco · Salta o aléjate.',sinkWarn:'Se hunde · Sigue el bulto de la cubierta.',under:'Va por debajo · Sigue el bulto de la cubierta.',riseWarn:'¡Va a brotar! Sal de la columna.',rise:'Ha brotado: dispárale.',climbWarn:'Toma impulso hacia el techo.',climb:'Toma impulso hacia el techo.',ceiling:'Está en el techo · Esquiva las cápsulas.',dropWarn:'¡Va a caer! Sal de la columna.',drop:'¡Cae! Prepara el salto.',land:'Aplastado contra el suelo: castígalo. Salta las ondas.',lashWarn:'Tentáculos · Colócate entre dos marcas.',lash:'Tentáculos · Colócate entre dos marcas.',waveWarn:'Onda · Salta cuando llegue.',wave:'Onda · Salta cuando llegue.',laserWarn:'Láser · Cambia de altura.',laser:'Láser · Cambia de altura.',podsWarn:'Cápsulas · Muévete entre las marcas.',pods:'Cápsulas · Muévete entre las marcas.',broodWarn:'Llama a sus crías · Acaba con ellas.',brood:'Llama a sus crías · Acaba con ellas.',recover:'Se repliega: es el momento de atacar.'};
 function ui(){const cinematic=s.intro<Space.INTRO||s.travel>=0||s.ending>=0;document.querySelector('.viewport').classList.toggle('road-cinematic',cinematic);hud.update(locked());dock();wheel.update(p.form,true,locked(),p.zombieUnlocked,p.formCooldown,p.robotUnlocked,p.tankUnlocked,p.fighterUnlocked,p.heroUnlocked);
  ArcadeProgression.carryStars(profile,'m7',{set:s.stars,taken:s.taken,store});$('stars-two').textContent='★ '+s.stars.size+' / 3';$('region-two').textContent=ArcadeSpaceWorld.names[s.floor];$('route-two').max=3;$('route-two').value=s.ending>=0?3:s.floor===2?2+(1-s.boss.hp/s.boss.maxHp):s.floor+p.x/ArcadeSpaceWorld.widths[s.floor];$('distance-two').textContent=s.floor===2?'NÚCLEO':'SECTOR '+(s.floor+1)+' / 3';const stairs=ArcadeSpaceWorld.atAirlock(s,p);const button=$('mall-interact');button.hidden=locked()||!stairs;button.textContent=s.floor===0?'↑ Entrar a la nave':'↑ Acceder al núcleo';$('context-two').textContent=noticeAge>0?notice:stairs?'↑ Cruza la esclusa':s.floor===2?s.boss.active&&hints[s.boss.phase]||'El núcleo está abierto. Algo se mueve al fondo.':'Avanza hasta la esclusa de la nave →';$('state').textContent=ArcadeZombieForm.label(p.form);$('hook-status').textContent=p.form==='soldier'?(p.noHook?'':'E · TELARAÑA / ')+'F · JETPACK':'T · CAMBIAR FORMA';$('boss-hud').hidden=!s.boss.active||s.ending>=0;$('boss-title').textContent='JEFE · EL SOBERANO DEL VACÍO';$('boss-value').textContent=ArcadeDamage.show(s.boss.hp)+' / '+ArcadeDamage.show(s.boss.maxHp);$('boss-fill').style.width=100*s.boss.hp/s.boss.maxHp+'%';const bar=$('boss-fill').parentElement;bar.setAttribute('aria-label','Vida del Soberano');bar.setAttribute('aria-valuemax',s.boss.maxHp);bar.setAttribute('aria-valuenow',s.boss.hp);
 }
 const paths=ArcadeSpaceRenderer.paths;
 function loadLevel(){if(loaded)return Promise.resolve(true);if(loading)return loading;const useZombie=p.zombieUnlocked||p.form==='zombie';
    const levelArt=Object.entries(paths).filter(([key])=>useZombie||!/^zombie[A-Z]/.test(key));
    ArcadeLoading.begin(levelArt.length,loadLevel);loading=Promise.all([ArcadeAdvancedForms.load(p),(p.robotUnlocked||p.form==='robot')?ArcadeRobotForm.load():null,...levelArt.map(([id,path])=>new Promise((resolve,reject)=>{const img=new Image();img.onload=()=>{images[id]=id==='space'||path.endsWith('.webp')||id.endsWith('Actions')?img:prepareWhiteDeath(img);ArcadeLoading.step();resolve();};img.onerror=()=>reject(Error(path));img.src=path;}))]).then(()=>{
    renderer=ArcadeSpaceRenderer.create(images);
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
    play.textContent='Entrar en la nave';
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
 const view=ArcadeFrameBudget.createView?.(1.75)||{limit:1,update(){},draw(c,w,h,x,y,f,d,paint){paint();}},stage=document.querySelector('.viewport'),closeUp=()=>!stage?.classList?.contains?.('road-cinematic')&&!!$('boss-hud')?.hidden;

 function frame(t){ArcadeDeveloperMode.poll();ArcadeControls.poll(t);const plan=budget.plan(t,{paused,hidden:document.hidden,width:960,height:540}),dt=Math.min(.08,(t-last)/1000||0);last=t;if(loaded){if(!paused&&!window.__hold){acc+=dt*(presentation?presentation.tick(dt):1)*(window.ArcadeBalance?.pace()??1);while(acc>=1/120){update(1/120);acc-=1/120;if(paused){acc=0;break;}}}else acc=0;if(plan.render)paint(dt);story?.render(paused||s.intro<Space.INTRO);if(plan.hud){ui();showIndicators();}}requestAnimationFrame(frame);}requestAnimationFrame(frame);
 // Con el mouse la cámara no se adelanta: se centra, para que la mira no la arrastre al girar.
 function paint(dt){view.update(closeUp()?view.limit:1,dt);view.draw(ctx,960,540,p.x-s.camera.x,p.y-s.camera.y-30,pointer?.cursor?0:p.facing||1,dt,()=>{renderer.draw(ctx,s,p,e,powers,profile);if(stashHere())stash?.draw(ctx,-s.camera.x,-s.camera.y);});renderer.overlay?.(ctx,s,p);
  if(s.intro<Space.INTRO||s.ending>=0)window.ArcadePixelCinema?.finish(ctx,{overlay:true});else window.ArcadePixelCinema?.release?.();
  presentation?.draw(ctx,960,540);drawIndicators();drawGo(dt);}
 if(window.ArcadeMissionKit&&new URLSearchParams(location.search).has('debug'))window.__game=ArcadeMissionKit.debug({ctx,images,player:p,stats:e,powers,profile,canvas,get state(){return s;},get paused(){return paused;},get renderer(){return renderer;},get view(){return view;}},{step(dt){presentation?.tick(dt);update(dt);},dead:()=>paused||e.dead,redraw(){paint(1/60);ui();showIndicators();}});
})();
