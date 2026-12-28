(() => {
 'use strict';
  if(window.ArcadeCampaign?.guardEntry && !ArcadeCampaign.guardEntry('m4'))return;
 const $=id=>document.getElementById(id),canvas=$('level-two'),ctx=canvas.getContext('2d'),menu=$('level-two-menu'),play=$('play-two'),audio=ArcadeAudio.create();
 // Historia y puesta en escena compartidas con las misiones 1 a 3.
 const story=window.ArcadeMissionFourStory?.mount(canvas.parentElement),presentation=window.ArcadeBossPresentation?.create(canvas.parentElement,canvas),staged={};let briefed=false;
 // Retícula, impactos, avisos y progreso: los mismos que en las misiones a pie (combat-hud.js).
 const indicators=window.ArcadeCombatHud?.create({canvas,host:canvas.parentElement});
 const store=ArcadeDeveloperMode.storage(localStorage),key='cap-dollar.mission-four.v1',entry=new URLSearchParams(location.search).get('entry'),fresh=entry==='select'||entry==='campaign';
 let saved={};try{if(!fresh)saved=JSON.parse(store.getItem(key)||'{}')||{};}catch{}
 const carry=ArcadeCampaign.loadout(store,fresh?'campaign':entry,saved),profile=ArcadeProgression.load(store),e=ArcadeMissionCombat.create(ArcadeCampaign.inventory(carry.inventory)),p=ArcadePhysics.createPlayer(),powers=ArcadePowers.create();
 if(carry.tankUnlocked)profile.tankUnlocked=true;if(carry.fighterUnlocked)profile.fighterUnlocked=true;if(carry.robotUnlocked)profile.robotUnlocked=true;if(carry.zombieUnlocked)profile.zombieUnlocked=true;if(fresh)ArcadeProgression.beginWorld(profile);ArcadeProgression.apply(profile,p,e,true);
 Object.assign(p,{x:200,y:414,lane:414,form:'soldier',facing:1,grounded:true,jumps:0,jetpack:false,roadBoost:false,onMotorcycle:true});
 if(!fresh&&saved.road&&!saved.dead&&Number.isFinite(carry.life))e.hp=Math.max(1,Math.min(e.maxHp,carry.life));
 ArcadeZombieForm.restoreBody(p,saved.form||p.form,true);
 if(!fresh&&!saved.dead&&Number.isFinite(saved.fuel))p.fuel=Math.min(p.fuelMax,Math.max(0,saved.fuel));
 p.formCooldown=Math.min(2,Math.max(0,Number(carry.formCooldown)||0));for(const [id,v]of Object.entries(carry.cooldowns||{}))if(Number.isFinite(v)&&v>0)powers.cooldowns[id]=v;
 const bossScale=level=>level.bossHealth??level.health;
 let difficulty=ArcadeDifficulty.get(ArcadeDifficulty.load(store)),s=ArcadeRoadWar.create(saved.road||{},difficulty.health,bossScale(difficulty));if(saved.dead)s=ArcadeRoadWar.retry(s);s.shared=!!presentation;
 if(s.ending>=0){profile.tankUnlocked=true;p.tankUnlocked=true;ArcadeProgression.save(profile,store);}
 ArcadeDifficulty.applyPlayerDamage(e,difficulty.id);let score={total:carry.score||0},paused=true,started=false,loaded=false,loading=null,renderer,last=0,acc=0,age=0,noticeAge=0,notice='',mainMenu=null,leaving=false;const images={},keys=new Set(),queue=new Set(),firePointers=new Set();let pointer=null;
 ArcadeProgression.protect(p,saved.dead?ArcadeProgression.RESPAWN_SECONDS:(saved.respawnProtection||0));
 ArcadeDeveloperMode.prepare(profile,p,e,powers);
 // La dificultad y el panel de balance llegan por el mismo sitio, también a media persecución.
 function applyDifficulty(id){difficulty=ArcadeDifficulty.get(id);ArcadeRoadWar.rescale(s,difficulty.health,bossScale(difficulty));ArcadeDifficulty.applyPlayerDamage(e,difficulty.id);}
 window.ArcadeBalance?.subscribe(()=>{ArcadeProgression.apply(profile,p,e);applyDifficulty(ArcadeDifficulty.load(store));});
 window.__arcadeSlot=()=>e.inventory.selected;
 function save(){if(leaving||!started)return;if(e.dead)ArcadeProgression.loseLife(profile,e,key);try{profile.shield=p.shield;ArcadeProgression.save(profile,store);const shared=ArcadeCampaign.snapshot(p,e,score,powers);store.setItem(key,JSON.stringify({...shared,respawnProtection:p.respawnProtection,dead:e.dead,road:ArcadeRoadWar.snapshot(s)}));ArcadeCampaign.write(store,{...shared,level:4,arrival:false,complete:s.complete});}catch{}}
 function notify(text){notice=text;noticeAge=3;}
 function locked(){return paused||s.crash>0||s.intro<5||s.ending>=0||p.transform>0;}
 function switchForm(target){if(locked())return;p.previousForm=p.form;if(ArcadeZombieForm.change(e,p,target)){notify(ArcadeZombieForm.label(p.form)+' en moto · T en 2 s');save();}else if(p.formCooldown>0)notify('Transformación en '+Math.ceil(p.formCooldown)+' s');}
 const wheel=ArcadeCharacterWheel.create($('characters-two'),switchForm);
 function chooseWeapon(slot){if(locked()||p.form==='wolf'||p.form==='zombie')return;if(p.form==='robot'&&(slot<3||slot>9))return;if(ArcadeArsenal.selectWeapon(e.inventory,slot,p.form))save();}
 function cyclePower(){if(locked())return;const list=profile.owned;profile.equipped=list[(list.indexOf(profile.equipped)+1)%list.length]||null;save();}
 const hud=ArcadeMissionHud.create({player:p,encounter:e,profile,powers,canvas,audio,score:()=>score.total,onSelect:chooseWeapon,onPower:()=>{if(!locked())queue.add('power');},onCycle:cyclePower,onPersist:save});
 const dock=ArcadeRobotForm.installDock(p,e,save);
 function clear(){keys.clear();queue.clear();firePointers.clear();}
 function pause(){if(!loaded)return;pointer?.release();paused=true;clear();audio.rest();save();menu.hidden=false;canvas.inert=true;$('pause-options').hidden=false;$('level-two-title').textContent=e.dead?'Moto fuera de combate':'Partida en pausa';$('level-two-message').textContent=e.dead?'Vuelve al último checkpoint con tus armas y mejoras.':'La persecución queda detenida mientras consultas el menú.';play.textContent=e.dead?'Volver al CHECK POINT':'Continuar';if(e.dead)ArcadeProgression.showGameOver(document,profile);play.focus();}
 // The mission closes on the same debrief card as the others; the old screen stays as a fallback.
 function finish(){ArcadeCampaign.markCompleted(store,4);pointer?.release();paused=true;clear();audio.setRunning(false);save();canvas.inert=true;
  if(window.ArcadeMissionResults?.show){const t=ArcadeRoadWar.tally(s),debrief=()=>ArcadeMissionResults.show({kicker:'MISIÓN 04 COMPLETADA',title:'FURIA EN LA CARRETERA',epilogue:story?.epilogue||'',stats:[['Puntos',(score.total||0).toLocaleString('es-CO')],['Enemigos abatidos',t.fallen+' / '+t.total],['Tiempo',window.ArcadeMissionKit?ArcadeMissionKit.clock(t.seconds):Math.round(t.seconds)+' s'],['Estrellas',t.stars+' / '+t.starTotal],['Mini tanque','Conseguido']],next:{label:'Continuar · Misión 05',run:()=>$('victory-next').click()},routes:[{label:'Especial · Fuga del Sol',run:()=>$('victory-fuga').click()}],retry:{label:'Repetir misión',run:()=>$('victory-replay').click()}});
   // Epílogo a pantalla completa antes del parte.
   if(story?.outro)story.outro(debrief,{form:p.form,inventory:ArcadeCampaign.inventory(e.inventory),actors:images});else debrief();return;}
  $('victory-screen').hidden=false;$('victory-menu').focus();}
 play.onclick=()=>{if(!loaded||story?.briefingOpen())return;if(ArcadeProgression.restartLives(profile,store,key)){leaving=true;location.assign('level-four.html?entry=select');return;}if(s.complete){finish();return;}
  // A fresh chase opens with the animated briefing; resuming goes straight to the road.
  if(story&&!briefed&&!e.dead&&s.intro===0){briefed=true;menu.hidden=true;story.briefing(()=>play.click());return;}
  if(e.dead){s=ArcadeRoadWar.retry(s);s.shared=!!presentation;presentation?.reset();indicators?.reset();e.dead=false;e.hp=e.maxHp;e.lifeLost=false;ArcadeProgression.protect(p);p.x=200;p.lane=414;p.y=414;p.jumps=0;p.transform=0;p.hurt=0;e.robotWait=null;powers.beams=[];powers.drones=[];powers.turrets=[];powers.effects=[];}
  started=true;paused=false;clear();menu.hidden=true;canvas.inert=false;audio.unlock();audio.setRunning(true);canvas.focus();save();if(entry)history.replaceState(null,'','level-four.html');};
 $('pause-two').onclick=()=>paused?play.click():pause();$('show-shortcuts').onclick=()=>{const panel=$('shortcuts'),button=$('show-shortcuts');panel.hidden=!panel.hidden;button.textContent=panel.hidden?'Ver controles':'Ocultar controles';button.setAttribute('aria-expanded',String(!panel.hidden));};$('restart').onclick=()=>{save();leaving=true;location.assign('level-four.html?entry=select');};
 mainMenu=ArcadeMainMenu.create({mission:4,resumeAvailable:!!saved.road,soundControls:document.querySelector('.sound-controls'),tutorial:ArcadeTutorial.create(store),difficulty:ArcadeDifficulty.load(store),onPlay(){play.click();},onPause(){pause();menu.hidden=true;},onSound(){audio.rest();},onSelectMission(){save();leaving=true;},onDifficulty(id){applyDifficulty(id);return ArcadeDifficulty.save(id,store);}});
 function leaveForRoute(level){
  save();leaving=true;
  location.assign(ArcadeCampaign.enterRoute(level,store,p,e,score,powers));
 }
 $('open-main-menu').onclick=()=>mainMenu.show();$('victory-next').onclick=()=>leaveForRoute(5);$('victory-menu').onclick=()=>{save();leaving=true;location.assign('base.html');};$('victory-replay').onclick=()=>{save();leaving=true;location.assign('level-four.html?entry=select');};
 function cycleWeapon(step){const a=e.inventory.owned.filter(s=>ArcadeArsenal.canEquip(p.form,s)).sort((x,y)=>x-y);if(a.length)chooseWeapon(a[(a.indexOf(e.inventory.selected)+step+a.length)%a.length]);}
 function press(code){if(paused||story?.briefingOpen())return;keys.add(code);
  // Both cinematics can be skipped.
  if(code==='Space'||code==='Enter'){if(s.intro<ArcadeRoadWar.INTRO){ArcadeRoadWar.skipIntro(s);return;}if(s.ending>=0&&!s.complete){s.ending=Math.max(s.ending,ArcadeRoadWar.ENDING-.05);return;}}
  if(locked())return;if(code==='Space')queue.add('jump');if(code==='KeyT')switchForm();if(code==='KeyG')queue.add('power');if(code==='KeyH')cyclePower();if(code==='KeyL'&&p.form==='robot'){ArcadeRobotForm.cycle(e.inventory);save();}if(code==='KeyL')queue.add('kick');if(ArcadeArsenal.fireKeys.includes(code))queue.add('fire');if(/^Digit[0-9]$/.test(code))chooseWeapon(Number(code.slice(-1))||10);if(code==='BracketLeft'||code==='BracketRight')cycleWeapon(code==='BracketRight'?1:-1);if(code==='KeyE'||code==='KeyF')notify('Sobre la moto: Espacio salta · Shift acelera · Flechas cambian de carril');}
 window.addEventListener('keydown',ev=>{if(mainMenu.isOpen()||!$('victory-screen').hidden||window.ArcadeMissionResults?.isOpen?.()||story?.briefingOpen())return;const code=ArcadeArsenal.controlCode(ev);if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Space',...ArcadeArsenal.fireKeys].includes(code))ev.preventDefault();if(code==='Escape'||code==='KeyP'){paused?play.click():pause();return;}if(!ev.repeat)press(code);});
 window.addEventListener('keyup',ev=>{keys.delete(ArcadeArsenal.controlCode(ev));keys.delete(ev.code);});
 for(const b of document.querySelectorAll('[data-key]')){b.addEventListener('pointerdown',ev=>{ev.preventDefault();b.setPointerCapture(ev.pointerId);press(b.dataset.key);});for(const kind of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(kind,()=>keys.delete(b.dataset.key));}

 // Mouse: clic izquierdo dispara, el derecho lanza el poder (o el ataque secundario de cada
 // forma), la rueda cambia de arma y su clic, de poder. En moto no hay gancho: ese botón usa el poder.
 const playable=()=>loaded&&!locked()&&!e.dead&&!mainMenu?.isOpen();
 function secondary(down){
  const choice=window.ArcadeControls?.pointer?.().right||'auto',strikes=(p.form||'soldier')!=='soldier';
  const code=choice==='power'||choice==='hook'?'KeyG':choice==='kick'||strikes?'KeyL':'KeyG';
  if(down&&playable())press(code);else for(const id of ['KeyG','KeyL'])keys.delete(id);
 }
 pointer=window.ArcadeMouseAim?.bind(canvas,{enabled:playable,settings:()=>window.ArcadeControls?.pointer?.()||{aim:'free'},
  onPrimary(ev){ev.preventDefault?.();canvas.focus({preventScroll:true});canvas.setPointerCapture?.(ev.pointerId);firePointers.add('mouse');queue.add('fire');},
  onRelease:()=>firePointers.clear(),onSecondary:secondary,onWheel:cycleWeapon,onMiddle:cyclePower})||null;

 window.addEventListener('blur',()=>{if(!paused&&!window.__keepRunning)pause();});document.addEventListener('visibilitychange',()=>{if(document.hidden&&!paused&&!window.__keepRunning)pause();});window.addEventListener('pagehide',save);
 function controls(){
  if(locked())firePointers.clear();
  const input=ArcadeControls.decorate({left:keys.has('KeyA')||keys.has('ArrowLeft'),right:keys.has('KeyD')||keys.has('ArrowRight'),up:keys.has('KeyW')||keys.has('ArrowUp'),down:keys.has('KeyS')||keys.has('ArrowDown'),run:keys.has('ShiftLeft')||keys.has('ShiftRight'),jumpPressed:queue.has('jump'),kick:p.form!=='robot'&&(queue.has('kick')||keys.has('KeyL')),power:queue.has('power')||keys.has('KeyG'),...ArcadeArsenal.triggerInput(keys,firePointers.size>0,queue.has('fire'))},'moto');
  // El stick derecho retira la mira del mouse; en la carretera la cámara no se mueve, así que
  // el cursor ya está en coordenadas del mundo.
  if(pointer&&input.aimVector)pointer.apply(input,p,e.inventory.selected);
  if(pointer?.cursor&&!locked())input.pointer=pointer.cursor;
  return input;
 }
 // Radio and title cards follow what is happening on the road.
 function narrate(dt){
  if(presentation){if(s.intro>=1.1&&s.intro<ArcadeRoadWar.INTRO&&!staged.title){staged.title=true;presentation.title('MISIÓN 04','FURIA EN LA CARRETERA','Autopista 04 · El convoy huye');}
   if(s.ending>=8.4&&!staged.reward){staged.reward=true;presentation.title('RECOMPENSA','MINI TANQUE · LOTE 10','Súper cañón · Se sumerge en el mar');audio.play('pickup',{gain:.5});}}
  story?.update({riding:s.intro>=ArcadeRoadWar.INTRO&&s.ending<0,buitre:!!buitre(),artillero:!!buitre()?.man.falling,buitreDown:s.awarded.has(ArcadeRoadChopper.ID),vehicles:s.enemies.filter(n=>n.hp>0&&!n.chopper&&n.type!=='jetSoldier'&&n.x<930).length,jets:s.enemies.filter(n=>n.hp>0&&n.type==='jetSoldier'&&n.x<900).length,rampNear:s.ending<0&&s.obstacles.some(o=>!o.used&&o.type==='ramp'&&o.x>p.x+120&&o.x<p.x+520),crashed:s.crash>0,hp:e.hp,distance:s.distance,bossActive:s.boss.active&&s.boss.phase!=='entry'&&s.ending<0,bossStage:s.ending<0?s.boss.stage:0,bossDown:s.ending>=1.6,boarding:s.ending>=7,reward:s.ending>=8.4},dt);
 }
 function engine(input){const cut=window.ArcadeRoadStage&&s.intro<ArcadeRoadWar.INTRO?ArcadeRoadStage.intro(s.intro):null,idle=s.crash>0||s.ending>=4&&s.ending<10.5;audio.loop('jeep',idle?.07:s.ending>=0?.14:.22,0,idle?.6:input.run||cut?.rider.boost?1.5:1);if(window.ArcadeRoadStage){const bird=buitre();audio.loop('helicopter',cut?.heli.visible?Math.max(0,.3-s.intro*.06):bird?(bird.phase==='strafe'?.36:.26):0,bird?Math.max(-.7,Math.min(.7,(bird.cx-480)/600)):0,bird?.phase==='crash'?.7:1);}}
 // Lo que suena mientras el mini tanque sale de los restos y el cazador lo aborda.
 function exitSounds(from,to){const at=window.ArcadeRoadStage?.CUES;if(!at)return;const past=t=>from<t&&to>=t;
  if(past(at.roll))audio.play('debris',{gain:.4,pan:.3});if(past(at.parked))audio.play('brake',{gain:.2});
  if(p.form==='tank')return;if(past(at.off)||past(at.hop))audio.play('jump',{gain:.2});if(past(at.walk)||past(at.hatch))audio.play('land',{gain:.25});if(past(at.seated))audio.play('debris',{gain:.25});}
 function shake(amount){if(presentation)presentation.timeline.state.shake=Math.max(presentation.timeline.state.shake,amount);}
 // Ventaja secreta de este mundo (secrets.js): cuelga de un pórtico, a la altura que da una rampa.
 const GANTRY=6614*5,stash=window.ArcadeSecrets?.spot({id:'m4',profile,player:p,encounter:e,notify,play:(name,o)=>audio.play(name,o),save,x:GANTRY,y:196,touch:52,reveal:330,size:42,prop:{name:'portico',x:GANTRY-50,y:352}});
 function roadside(dt){const shift=220-s.distance*5;s.roadside=c=>{if(s.ending<0&&Math.abs(GANTRY+shift-480)<700)stash?.draw(c,shift);};if(!locked())stash?.update(dt,{x:p.x-shift,y:p.y},null);}
 function update(dt){roadside(dt);ArcadeProgression.tickProtection(p,dt);ArcadeDeveloperMode.tick(p,e);const input=controls();p.roadBoost=input.run&&!locked();engine(input);narrate(dt);ArcadeZombieForm.tick(p,dt);p.transform=Math.max(0,(p.transform||0)-dt);noticeAge=Math.max(0,noticeAge-dt);
  e.enemies=s.enemies;e.tank=s.boss.active?s.boss:null;e.bullets=s.bullets;
  audio.music?.follow?.(dt,p,s,{quiet:s.intro<ArcadeRoadWar.INTRO,boss:s.boss.active||!!buitre(),victory:s.ending>=0,pressure:input.run||s.crash>0});
  if(s.intro>=5&&s.ending<0){const text=ArcadePowers.update(powers,e,p,profile,!locked()&&input.power,dt,[],{left:0,right:960,top:0,bottom:540});if(text)notify(text);}
  const cue=s.ending;const events=ArcadeRoadWar.update(s,p,e,p.transform>0?{}:input,dt);
  e.cooldown=s.shootWait;if(e.weaponAction?.road)e.weaponAction.age+=dt;indicators?.update(dt,combatView());if(s.ending>=0)exitSounds(cue,s.ending);for(const ev of events){if(ev.type==='unlock'){profile.tankUnlocked=true;p.tankUnlocked=true;save();}if(ev.type==='points'){if(/^Estrella/.test(ev.text||''))audio.play('star',{gain:.7});score.total+=ev.amount;ArcadeProgression.credit(profile,ev.amount);notify(ev.text+' · +'+ev.amount);save();}if(ev.type==='checkpoint'){notify('CHECK POINT · Puesto '+(ArcadeRoadWar.CHECKPOINTS.indexOf(s.checkpoint)+1)+' de '+ArcadeRoadWar.CHECKPOINTS.length);audio.play('pickup',{gain:.5});save();}if(ev.type==='warning'||ev.type==='pickup')notify(ev.text);if(ev.type==='rear'){notify('← Motoristas por detrás');audio.play('brake',{gain:.22,pan:-.8});}if(ev.type==='hurt')audio.play('hurt',{gain:.35});
   // Each weapon sounds like itself, and wrecks, jumps and the boss have a voice too.
   if(ev.type==='attack')audio.play(ev.sound||'pistol',{gain:ev.sound==='rocket'?.34:.22,pan:-.25});if(ev.type==='pickup')audio.play('pickup',{gain:.35});if(ev.type==='jump')audio.play('jump',{gain:.2});if(ev.type==='skid')audio.play('debris',{gain:.45});if(ev.type==='land')audio.play('land',{gain:.25});if(ev.type==='ram')audio.play('brake',{gain:.4,pan:.3});if(ev.type==='warning'&&ev.text.startsWith('¡BACHE'))audio.play('brake',{gain:.35});
   if(ev.type==='points'&&ev.wreck&&ev.wreck!=='jetSoldier'){audio.play('explosion',{gain:ev.wreck==='jeep'?.42:.3,pan:Math.max(-.8,Math.min(.8,(ev.x-480)/480))});audio.play('debris',{gain:.25});shake(.12);}
   // El Buitre: llegada, caída del artillero, bombas, cohetes y derribo.
   const pan=ev.x===undefined?0:Math.max(-.8,Math.min(.8,(ev.x-480)/480));
   if(ev.type==='chopper'){presentation?.intro('EL BUITRE','Helicóptero de asalto · Subjefe');audio.play('distant',{gain:.6,pan:-.6});}
   if(ev.type==='gunnerDown'){presentation?.phase('EL ARTILLERO CAE','El piloto da la vuelta');audio.play('enemyDeath',{gain:.5,pan});}
   if(ev.type==='bodyFall'){audio.play('land',{gain:.5,pan});audio.play('armorImpact',{gain:.2,pan});}
   if(ev.type==='mine'&&buitre())audio.play('grenade',{gain:.25});if(ev.type==='rocketHit'){audio.play('explosion',{gain:.38,pan});shake(.16);}
   if(ev.type==='chopperHit'){presentation?.defeat('EL BUITRE CAE','La autopista queda libre');audio.play('explosion',{gain:.6,pan});}
   if(ev.type==='chopperBlast'){audio.play('explosion',{gain:.3+Math.random()*.15,pan});shake(.15);}
   if(ev.type==='chopperCrash'){audio.play('explosion',{gain:.8,pan});audio.play('steelTear',{gain:.4,pan});audio.play('debris',{gain:.5,pan});shake(.6);save();}
   if(ev.type==='boss'){presentation?.intro('EL DEVORADOR DE ASFALTO','Camión de asalto · Tres torretas');audio.play('distant',{gain:.6});}
   if(ev.type==='armor'){presentation?.phase(ev.stage===2?'ÚLTIMA TORRETA':'TORRETA DESTRUIDA',ev.stage===2?'Embiste sin descanso':'Quedan dos');audio.play('explosion',{gain:.5,pan:.3});audio.play('debris',{gain:.3});}
   if(ev.type==='ending'){presentation?.defeat('EL DEVORADOR HA CAÍDO','Convoy neutralizado');audio.play('explosion',{gain:.6,pan:.3});}
   if(ev.type==='blast'){audio.play('explosion',{gain:ev.big?.8:.4+Math.random()*.2,pan:.2+Math.random()*.4});shake(ev.big?.6:.2);}
   if(ev.type==='complete')finish();}
  queue.clear();if(e.dead&&(!s.fatalCrash||s.crash<=0)){pause();return;}age+=dt;if(age>2){age=0;save();}
 }
 // Lo que los indicadores comunes necesitan saber de esta misión.
 function combatView(){return{player:p,encounter:e,enemies:s.enemies,bosses:[{unit:s.boss,name:'Devorador de Asfalto'},...(buitre()?[{unit:buitre(),name:'El Buitre'}]:[])]};}
 function missionProgress(){
  if(s.intro<ArcadeRoadWar.INTRO||s.ending>=0||e.dead)return null;
  // El camión ocupa el último diez por ciento de la barra.
  const at=d=>.9*Math.max(0,Math.min(1,d/ArcadeRoadWar.LENGTH)),boss=s.boss,share=Math.round(100*s.distance/ArcadeRoadWar.LENGTH);
  return{axis:'x',value:boss.active?.9+.1*(1-boss.hp/boss.maxHp):at(s.distance),label:boss.active?'EL DEVORADOR':share+' % DE LA AUTOPISTA',
   objective:boss.active?boss.stage===2?'Rompe la última torreta':'Destruye las torretas del Devorador':buitre()?buitre().man.falling?'Derriba al Buitre':'Dispara al artillero de la puerta':s.distance>7800?'Alcanza el camión del lote 10':s.distance>3200?'Rompe la escolta del convoy':'Da caza al convoy',
   marks:ArcadeRoadWar.CHECKPOINTS.map(d=>({at:at(d),icon:'flag',done:s.checkpoint>=d})).concat({at:at(ArcadeRoadChopper.AT),icon:'skull',done:s.awarded.has(ArcadeRoadChopper.ID)},{at:.985,icon:'skull',done:boss.hp<=0})};
 }
 function drawIndicators(){if(started&&s.intro>=ArcadeRoadWar.INTRO&&s.ending<0&&!s.crash&&!e.dead)indicators?.draw(ctx,{...combatView(),camera:{x:0,y:0},pointer:pointer?.cursor||null});}
 function showIndicators(){indicators?.panels({player:p,encounter:e});indicators?.progress(missionProgress());}
 function buitre(){return s.enemies.find(n=>n.type==='gunship'&&n.phase!=='wreck')||null;}
 function bossBar(title,unit,label){$('boss-title').textContent=title;$('boss-value').textContent=ArcadeDamage.show(unit.hp)+' / '+ArcadeDamage.show(unit.maxHp);$('boss-fill').style.width=100*unit.hp/unit.maxHp+'%';const bar=$('boss-fill').parentElement;bar.setAttribute('aria-label',label);bar.setAttribute('aria-valuemax',unit.maxHp);bar.setAttribute('aria-valuenow',unit.hp);}
 function ui(){const cinematic=s.intro<5||s.ending>=0;document.querySelector('.viewport').classList.toggle('road-cinematic',cinematic);hud.update(locked());dock();wheel.update(p.form,true,locked(),p.zombieUnlocked,p.formCooldown,p.robotUnlocked,p.tankUnlocked,p.fighterUnlocked,p.heroUnlocked);
  ArcadeProgression.carryStars(profile,'m4',{set:s.collected,taken:s.taken,list:s.pickups,store});$('stars-two').textContent='★ '+s.collected.size+' / '+ArcadeRoadWar.STARS;$('region-two').textContent=buitre()?'A la sombra del Buitre':s.boss.active?'El Devorador de Asfalto':s.distance<2400?'Acceso a la autopista':s.distance<4800?'Convoy de saqueadores':s.distance<7200?'Paso industrial':'Último control';$('route-two').max=ArcadeRoadWar.LENGTH;$('route-two').value=s.distance;$('distance-two').textContent=Math.round(s.distance/ArcadeRoadWar.LENGTH*100)+'% DEL RECORRIDO';$('context-two').textContent=noticeAge>0?notice:window.ArcadeMobile?.active?'Palanca para maniobrar · Al borde para turbo · Toca Saltar o Atacar':'↑ ↓ Carril · ← → Maniobrar · Espacio Saltar · Shift Turbo · Clic o J Atacar';$('fuel-value').textContent=p.roadBoost?'TURBO · ACTIVO':'MOTO · MOTOR EN MARCHA';$('fuel-meter').value=100;$('fuel-meter').setAttribute('aria-label','Motor de la moto');$('state').textContent=ArcadeZombieForm.label(p.form)+' en moto';$('hook-status').textContent='ESPACIO · SALTO / SHIFT · TURBO';const bird=buitre();$('boss-hud').hidden=!(s.boss.active||bird)||s.ending>=0;if(bird){bossBar('SUBJEFE · EL BUITRE'+(bird.man.falling?'':' · ARTILLERO EN LA PUERTA'),bird,'Vida del helicóptero');return;}bossBar('JEFE · EL DEVORADOR DE ASFALTO · '+(3-s.boss.stage)+' TORRETAS',s.boss,'Vida del Devorador de Asfalto');}
 const paths={gunship:'assets/sprites/helicoptero-negro.webp',doorgun:'assets/sprites/enemigo-torreta-v1.png',thrown:'assets/sprites/enemigos-embestida-v1.png',pilot:'assets/sprites/piloto-tirador.webp',mounted:'assets/sprites/motos-robot-luchador-v2.png',obstacles:'assets/sprites/carretera-rampas-agua-v1.png',stunts:'assets/sprites/caidas-moto-v4.webp',expansion:'assets/sprites/enemigos-expansion-v1.png',actions:'assets/sprites/motos-personajes-acciones-v2.png',checkpoint:'assets/sprites/checkpoint-pc-v1.png',riders:'assets/sprites/motos-carretera-v3.webp',foes:'assets/sprites/enemigos-motorizados-v3.webp',rig:'assets/sprites/jefe-convoy-v3.png',heli:'assets/sprites/helicoptero-piezas-v1.webp',road:'assets/worlds/mission-04/carretera-atardecer-v1.png',power:'assets/sprites/poderes-v1.png',orbital:'assets/sprites/orbital-superrayo-v1.png',soldier:'assets/sprites/soldado-v2.png',wolf:'assets/sprites/soldado-lobo-v1.png',
  // A pie, camino del mini tanque: las hojas del cazador en las demás misiones.
  walk:'assets/sprites/soldado-pasos-v3.png',melee:'assets/sprites/soldado-cuerpo-a-cuerpo-v2.webp',wolfWalk:'assets/sprites/lobo-caminata-v2.png',wolfActions:'assets/sprites/lobo-reposo-patadas-v2.png'};
 const zombieArt={zombiePlayer:'assets/sprites/zombi-electrico-v1.png',zombieExtra:'assets/sprites/zombi-electrico-extra-v1.png',zombieSoldier:'assets/sprites/zombi-soldado-v1.png',zombieSoldierExtra:'assets/sprites/zombi-soldado-extra-v1.png',zombieIdle:'assets/sprites/zombi-soldado-reposo-v1.png'};
 function loadLevel(){if(loaded)return Promise.resolve(true);if(loading)return loading;const useZombie=p.zombieUnlocked||p.form==='zombie';if(useZombie)Object.assign(paths,zombieArt);ArcadeLoading.begin(Object.keys(paths).length,loadLevel);loading=Promise.all([ArcadeAdvancedForms.load(p,'tank'),(p.robotUnlocked||p.form==='robot')?ArcadeRobotForm.load():null,...Object.entries(paths).map(([id,path])=>new Promise((resolve,reject)=>{const img=new Image();img.onload=()=>{images[id]=id==='road'||id==='foes'||id==='gunship'||zombieArt[id]?img:prepareWhiteDeath(img);ArcadeLoading.step();resolve();};img.onerror=()=>reject(Error(path));img.src=path;}))]).then(()=>{renderer=ArcadeRoadRenderer.create(images);ArcadePowerSprites.setSpriteSheet(images.power);ArcadePowerSprites.setOrbitalSheet(images.orbital);ArcadeCheckpoints.setSheet(images.checkpoint);if(useZombie){ArcadeZombieForm.setSheet(images.zombiePlayer);ArcadeZombieForm.setExtra(images.zombieExtra);ArcadeZombieForm.setPlayerSheets(images.zombieSoldier,images.zombieSoldierExtra);ArcadeZombieForm.setIdleSheet(images.zombieIdle);}wheel.setSprites(images.soldier,SOLDIER_V2_FRAMES[0][0],images.wolf,ACTION_FRAMES.wolf[0][7],(()=>{const rider=i=>({image:images.riders,frame:renderer.riders[i]}),own=(sheet,frames,i)=>frames?.[i]&&{image:images[sheet],frame:frames[i]},set={soldier:rider(0),wolf:rider(4),zombie:own('actions',renderer.actions,1)||rider(5),robot:own('mounted',renderer.mounted,0)||rider(6)},fighter=own('mounted',renderer.mounted,4);if(fighter)set.fighter=fighter;return set;})());loaded=true;play.disabled=false;play.textContent='Comenzar persecución';canvas.width=960;canvas.height=540;renderer.warm?.(ctx,p,s,e,['soldier','wolf','zombie','robot','fighter','hero'].filter(form=>form==='soldier'||form==='wolf'||form===p.form||p[form+'Unlocked']));ArcadeLoading.finish();mainMenu.ready({autoPlay:!!entry});ui();return true;}).catch(error=>{console.error(error);loading=null;ArcadeLoading.fail();mainMenu.fail();return false;});return loading;}
 mainMenu.defer(loadLevel);if(entry)loadLevel();const budget=ArcadeFrameBudget.create();
 function frame(t){ArcadeDeveloperMode.poll();ArcadeControls.poll(t);const plan=budget.plan(t,{paused,hidden:document.hidden,width:960,height:540}),dt=Math.min(.08,(t-last)/1000||0);last=t;if(loaded){if(!paused&&!window.__hold){acc+=dt*(presentation?presentation.tick(dt):1)*(window.ArcadeBalance?.pace()??1);while(acc>=1/120){update(1/120);acc-=1/120;if(paused){acc=0;break;}}}else acc=0;if(plan.render){renderer.draw(ctx,s,p,e,powers,profile);presentation?.draw(ctx,960,540);drawIndicators();}story?.render(paused||s.intro<ArcadeRoadWar.INTRO);if(plan.hud){ui();showIndicators();}}requestAnimationFrame(frame);}requestAnimationFrame(frame);
 if(window.ArcadeMissionKit&&new URLSearchParams(location.search).has('debug'))window.__game=ArcadeMissionKit.debug({ctx,images,player:p,stats:e,powers,profile,canvas,get state(){return s;},get paused(){return paused;},get renderer(){return renderer;}},{step(dt){presentation?.tick(dt);update(dt);},dead:()=>paused||(e.dead&&(!s.fatalCrash||s.crash<=0)),redraw(){renderer.draw(ctx,s,p,e,powers,profile);presentation?.draw(ctx,960,540);drawIndicators();ui();showIndicators();}});
})();
