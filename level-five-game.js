(() => {
 'use strict';
  if(window.ArcadeCampaign?.guardEntry && !ArcadeCampaign.guardEntry('m5'))return;
 const $=id=>document.getElementById(id),canvas=$('level-two'),ctx=canvas.getContext('2d'),menu=$('level-two-menu'),play=$('play-two'),audio=ArcadeAudio.create(),soundEvents=window.ArcadeSoundEvents?.create?.(audio,{mute:['hurt','fistSwing','punch','kick','pistol','rifle','shotgun','rocket','grenade','bow','crossbow','knife','axe']});
 // Historia, puesta en escena e indicadores compartidos con las misiones 1 a 4.
 const story=window.ArcadeMissionFiveStory?.mount(canvas.parentElement),presentation=window.ArcadeBossPresentation?.create(canvas.parentElement,canvas),staged={};let briefed=false;
 const indicators=window.ArcadeCombatHud?.create({canvas,host:canvas.parentElement}),War=ArcadeSeaWar;
 const store=ArcadeDeveloperMode.storage(localStorage),key='cap-dollar.mission-five.v1',entry=new URLSearchParams(location.search).get('entry'),fresh=entry==='select'||entry==='campaign';
 let saved={};try{if(!fresh)saved=JSON.parse(store.getItem(key)||'{}')||{};}catch{}
 const carry=ArcadeCampaign.loadout(store,fresh?'campaign':entry,saved),profile=ArcadeProgression.load(store),e=ArcadeMissionCombat.create(ArcadeCampaign.inventory(carry.inventory)),p=ArcadePhysics.createPlayer(),powers=ArcadePowers.create();
 if(carry.tankUnlocked)profile.tankUnlocked=true;if(carry.fighterUnlocked)profile.fighterUnlocked=true;if(carry.robotUnlocked)profile.robotUnlocked=true;if(carry.zombieUnlocked)profile.zombieUnlocked=true;if(fresh)ArcadeProgression.beginWorld(profile);ArcadeProgression.apply(profile,p,e,true);
 Object.assign(p,{x:200,y:414,lane:414,form:profile.tankUnlocked?'tank':'soldier',facing:1,grounded:false,jumps:0,jetpack:false,roadBoost:false,onMotorcycle:false,inSeaMission:true});
 if(!fresh&&saved.sea&&!saved.dead&&Number.isFinite(carry.life))e.hp=Math.max(1,Math.min(e.maxHp,carry.life));
 ArcadeZombieForm.restoreBody(p,saved.form||p.form,true);
 if(!fresh&&!saved.dead&&Number.isFinite(saved.fuel))p.fuel=Math.min(p.fuelMax,Math.max(0,saved.fuel));
 p.formCooldown=Math.min(2,Math.max(0,Number(carry.formCooldown)||0));for(const [id,v]of Object.entries(carry.cooldowns||{}))if(Number.isFinite(v)&&v>0)powers.cooldowns[id]=v;
 const bossScale=level=>level.bossHealth??level.health;
 let difficulty=ArcadeDifficulty.get(ArcadeDifficulty.load(store)),s=War.create(saved.sea||{},difficulty.health,bossScale(difficulty));if(saved.dead)s=ArcadeSeaWar.retry(s);
 if(s.ending>=0){profile.fighterUnlocked=true;p.fighterUnlocked=true;ArcadeProgression.save(profile,store);}Object.assign(p,{x:s.x,y:s.inside?ArcadeSeaWar.FLOOR:s.y,grounded:s.inside,submersible:!s.inside&&p.form==='tank'});
 ArcadeDifficulty.applyPlayerDamage(e,difficulty.id);let score={total:carry.score||0},paused=true,started=false,loaded=false,loading=null,renderer,last=0,acc=0,age=0,noticeAge=0,notice='',mainMenu=null,leaving=false;const images={},keys=new Set(),queue=new Set(),firePointers=new Set();let pointer=null;
 ArcadeProgression.protect(p,saved.dead?ArcadeProgression.RESPAWN_SECONDS:(saved.respawnProtection||0));
 ArcadeDeveloperMode.prepare(profile,p,e,powers);
 // La dificultad y el panel de balance llegan por el mismo sitio, también a media inmersión.
 function applyDifficulty(id){difficulty=ArcadeDifficulty.get(id);War.rescale(s,difficulty.health,bossScale(difficulty));ArcadeDifficulty.applyPlayerDamage(e,difficulty.id);}
 window.ArcadeBalance?.subscribe(()=>{ArcadeProgression.apply(profile,p,e);applyDifficulty(ArcadeDifficulty.load(store));});
 window.__arcadeSlot=()=>e.inventory.selected;
 function save(){if(leaving||!started)return;if(e.dead)ArcadeProgression.loseLife(profile,e,key);try{profile.shield=p.shield;ArcadeProgression.save(profile,store);const shared=ArcadeCampaign.snapshot(p,e,score,powers);store.setItem(key,JSON.stringify({...shared,respawnProtection:p.respawnProtection,dead:e.dead,sea:ArcadeSeaWar.snapshot(s,p)}));ArcadeCampaign.write(store,{...shared,level:5,arrival:false,complete:s.complete});}catch{}}
 function notify(text){notice=text;noticeAge=3;}
 function locked(){return paused||s.intro<War.INTRO||s.airlock>=0||s.ending>=0;}
 function switchForm(target){if(locked())return;p.previousForm=p.form;if(ArcadeZombieForm.change(e,p,target)){notify(ArcadeZombieForm.label(p.form)+(s.inside?' · A bordo':' · Bajo el agua')+' · T en 2 s');save();}else if(p.formCooldown>0)notify('Transformación en '+Math.ceil(p.formCooldown)+' s');}
 const wheel=ArcadeCharacterWheel.create($('characters-two'),switchForm);
 function chooseWeapon(slot){if(locked())return;if(ArcadeArsenal.selectWeapon(e.inventory,slot,p.form))save();}
 function cyclePower(){if(locked())return;const list=profile.owned;profile.equipped=list[(list.indexOf(profile.equipped)+1)%list.length]||null;save();}
 const hud=ArcadeMissionHud.create({player:p,encounter:e,profile,powers,canvas,audio,score:()=>score.total,onSelect:chooseWeapon,onPower:()=>{if(!locked())queue.add('power');},onCycle:cyclePower,onPersist:save});
 const dock=ArcadeRobotForm.installDock(p,e,save);
 function clear(){keys.clear();queue.clear();firePointers.clear();}
 function pause(){if(!loaded)return;pointer?.release();paused=true;clear();audio.rest();save();menu.hidden=false;canvas.inert=true;$('pause-options').hidden=false;$('level-two-title').textContent=e.dead?'Sin fuerzas en el abismo':'Partida en pausa';$('level-two-message').textContent=e.dead?'Vuelve al último checkpoint con tus armas y mejoras.':'La misión queda detenida mientras consultas el menú.';play.textContent=e.dead?'Volver al CHECK POINT':'Continuar';if(e.dead)ArcadeProgression.showGameOver(document,profile);play.focus();}
 // La misión cierra con el mismo parte que las misiones 1 a 4; el panel antiguo queda de respaldo.
 function leaveForRoute(level){save();leaving=true;location.assign(ArcadeCampaign.enterRoute(level,store,p,e,score,powers));}
 function finish(){ArcadeCampaign.markCompleted(store,5);$('victory-quimera').hidden=!profile.fighterUnlocked;pointer?.release();paused=true;clear();audio.setRunning(false);save();canvas.inert=true;
  if(window.ArcadeMissionResults?.show){const t=War.tally(s),debrief=()=>ArcadeMissionResults.show({kicker:'MISIÓN 05 COMPLETADA',title:'BAJO EL ABISMO',epilogue:story?.epilogue||'',stats:[['Puntos',(score.total||0).toLocaleString('es-CO')],['Enemigos abatidos',t.fallen+' / '+t.total],['Tiempo',window.ArcadeMissionKit?ArcadeMissionKit.clock(t.seconds):Math.round(t.seconds)+' s'],['Estrellas',t.stars+' / '+t.starTotal],['Luchador','Conseguido']],next:{label:'Centro comercial · Misión 06',run:()=>$('victory-next').click()},routes:[{label:'Espacio · Misión 07',run:()=>$('victory-space').click()},...(profile.fighterUnlocked?[{label:'Especial · Distrito Quimera',run:()=>$('victory-quimera').click()}]:[])],retry:{label:'Repetir misión',run:()=>$('victory-replay').click()}});
   // Epílogo a pantalla completa antes del parte.
   if(story?.outro)story.outro(debrief,{form:p.form,inventory:ArcadeCampaign.inventory(e.inventory),actors:images});else debrief();return;}
  $('victory-screen').hidden=false;$('victory-menu').focus();}
 play.onclick=()=>{if(!loaded||story?.briefingOpen())return;if(ArcadeProgression.restartLives(profile,store,key)){leaving=true;location.assign('level-five.html?entry=select');return;}if(s.complete){finish();return;}
  // Una inmersión nueva abre con el informe animado; reanudar o volver de la pausa va directo al agua.
  if(story&&!briefed&&!e.dead&&s.intro===0){briefed=true;menu.hidden=true;story.briefing(()=>play.click());return;}
  if(e.dead){s=ArcadeSeaWar.retry(s);presentation?.reset();indicators?.reset();p.wolfAttack=null;e.weaponAction=null;e.dead=false;e.hp=e.maxHp;e.lifeLost=false;ArcadeProgression.protect(p);p.x=s.x;p.y=s.inside?ArcadeSeaWar.FLOOR:s.y;p.vy=0;p.swimPitch=0;p.grounded=s.inside;p.jumps=0;p.transform=0;p.hurt=0;e.robotWait=null;powers.beams=[];powers.drones=[];powers.turrets=[];powers.effects=[];}
  started=true;paused=false;clear();menu.hidden=true;canvas.inert=false;audio.unlock();audio.setRunning(true);canvas.focus();save();if(entry)history.replaceState(null,'','level-five.html');};
 $('pause-two').onclick=()=>paused?play.click():pause();$('show-shortcuts').onclick=()=>{const panel=$('shortcuts'),button=$('show-shortcuts');panel.hidden=!panel.hidden;button.textContent=panel.hidden?'Ver controles':'Ocultar controles';button.setAttribute('aria-expanded',String(!panel.hidden));};$('restart').onclick=()=>{save();leaving=true;location.assign('level-five.html?entry=select');};
 mainMenu=ArcadeMainMenu.create({mission:5,resumeAvailable:!!saved.sea,soundControls:document.querySelector('.sound-controls'),tutorial:ArcadeTutorial.create(store),difficulty:ArcadeDifficulty.load(store),onPlay(){play.click();},onPause(){pause();menu.hidden=true;},onSound(){audio.rest();},onSelectMission(){save();leaving=true;},onDifficulty(id){applyDifficulty(id);return ArcadeDifficulty.save(id,store);}});
 $('open-main-menu').onclick=()=>mainMenu.show();$('victory-next').onclick=()=>leaveForRoute(6);$('victory-space').onclick=()=>leaveForRoute(7);$('victory-menu').onclick=()=>{save();leaving=true;location.assign('base.html');};$('victory-replay').onclick=()=>{save();leaving=true;location.assign('level-five.html?entry=select');};
 function cycleWeapon(step){const a=e.inventory.owned.filter(s=>ArcadeArsenal.canEquip(p.form,s)).sort((x,y)=>x-y);if(a.length)chooseWeapon(a[(a.indexOf(e.inventory.selected)+step+a.length)%a.length]);}
 function press(code){if(paused||story?.briefingOpen())return;keys.add(code);
  // La zambullida, la esclusa y la salida se pueden saltar.
  if(code==='Space'||code==='Enter'){if(s.intro<War.INTRO){War.skipIntro(s);return;}if(s.airlock>=0){War.skipAirlock(s);return;}if(s.ending>=0&&!s.complete){s.ending=Math.max(s.ending,War.ENDING-.05);return;}}
  if(locked())return;if(code==='Space')queue.add('jump');if(code==='KeyT')switchForm();if(code==='KeyG')queue.add('power');if(code==='KeyH')cyclePower();if(code==='KeyL'&&p.form==='robot'){ArcadeRobotForm.cycle(e.inventory);save();}if(code==='KeyL')queue.add('kick');if(ArcadeArsenal.fireKeys.includes(code))queue.add('fire');if(/^Digit[0-9]$/.test(code))chooseWeapon(Number(code.slice(-1))||10);if(code==='BracketLeft'||code==='BracketRight')cycleWeapon(code==='BracketRight'?1:-1);if(code==='KeyE'||code==='KeyF')notify('En el agua: flechas para nadar · Shift para impulso · Dentro: Espacio para saltar');}
 window.addEventListener('keydown',ev=>{if(mainMenu.isOpen()||!$('victory-screen').hidden||window.ArcadeMissionResults?.isOpen?.()||story?.briefingOpen())return;const code=ArcadeArsenal.controlCode(ev);if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Space',...ArcadeArsenal.fireKeys].includes(code))ev.preventDefault();if(code==='Escape'||code==='KeyP'){paused?play.click():pause();return;}if(!ev.repeat)press(code);});
 window.addEventListener('keyup',ev=>{keys.delete(ArcadeArsenal.controlCode(ev));keys.delete(ev.code);});
 for(const b of document.querySelectorAll('[data-key]')){b.addEventListener('pointerdown',ev=>{ev.preventDefault();b.setPointerCapture(ev.pointerId);press(b.dataset.key);});for(const kind of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(kind,()=>keys.delete(b.dataset.key));}
 // Mouse: clic izquierdo dispara, el derecho lanza el poder (o el ataque secundario de cada
 // forma), la rueda cambia de arma y su clic, de poder. Bajo el agua no hay gancho: usa el poder.
 const playable=()=>loaded&&!locked()&&!e.dead&&!mainMenu?.isOpen();
 function secondary(down){
  const choice=window.ArcadeControls?.pointer?.().right||'auto',strikes=(p.form||'soldier')!=='soldier';
  const code=choice==='power'||choice==='hook'?'KeyG':choice==='kick'||strikes?'KeyL':'KeyG';
  if(down&&playable())press(code);else for(const id of ['KeyG','KeyL'])keys.delete(id);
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
  const input=ArcadeControls.decorate({left:keys.has('KeyA')||keys.has('ArrowLeft'),right:keys.has('KeyD')||keys.has('ArrowRight'),up:keys.has('KeyW')||keys.has('ArrowUp'),down:keys.has('KeyS')||keys.has('ArrowDown'),run:keys.has('ShiftLeft')||keys.has('ShiftRight'),jumpPressed:queue.has('jump'),kick:p.form!=='robot'&&(queue.has('kick')||keys.has('KeyL')),power:queue.has('power')||keys.has('KeyG'),...ArcadeArsenal.triggerInput(keys,firePointers.size>0,queue.has('fire'))});
  return pointer?pointer.apply(input,p,e.inventory.selected):input;
 }
 // La radio sigue lo que ocurre en la inmersión; el contexto solo lleva datos sencillos.
 function narrate(dt){
  if(presentation){if(s.intro>=1.3&&s.intro<War.INTRO&&!s.inside&&!staged.title){staged.title=true;presentation.title('MISIÓN 05','BAJO EL ABISMO','Fosa del puerto · Un submarino espera al fondo');}
   if(s.ending>=6.3&&s.ending<War.ENDING-1&&!staged.reward){staged.reward=true;presentation.title('RECOMPENSA','LUCHADOR · LOTE 11','Combos con J · Patadas con L');audio.play('pickup',{gain:.5});}}
  if(!story)return;const b=s.boss,diving=s.intro>=War.INTRO&&!s.inside&&s.airlock<0&&s.ending<0,fighting=s.inside&&s.airlock<0&&s.ending<0&&s.fall<0;
  story.update({diving,depth:p.y,squid:diving&&s.enemies.some(n=>n.type==='squid'&&n.hp>0&&Math.hypot(n.x-p.x,n.y-p.y)<330),submersible:!!p.submersible,x:p.x,hp:e.hp,checkpoint:s.checkpoint,inside:s.inside,airlock:s.airlock>=0,
   mines:diving&&s.mines.some(m=>m.active&&Math.abs(m.x-p.x)<330&&Math.abs(m.y-p.y)<230),
   shark:diving&&s.enemies.some(n=>n.type==='shark'&&n.hp>0&&n.phase!=='swim'&&n.phase!=='recover'),
   chamber:fighting||s.inside&&s.airlock>=War.SEAL+.6,bossActive:fighting&&b.active&&b.phase!=='arrival',bossHalf:fighting&&b.hp>0&&b.hp<=b.maxHp/2,bossLow:fighting&&b.hp>0&&b.hp<=b.maxHp*.2,bossDown:s.fall>=.4||s.ending>=0,reward:s.ending>=6.3},dt);}
 function shake(amount){if(presentation)presentation.timeline.state.shake=Math.max(presentation.timeline.state.shake,amount);}
 // Lo que suena en la zambullida, la esclusa y la salida.
 function sceneSounds(before){const crossed=(id,t)=>before[id]<t&&s[id]>=t,at=window.ArcadeSeaStage?.CUES;
  if(!s.inside&&crossed('intro',.4))audio.play('splash',{gain:.5});
  if(crossed('airlock',.5)||crossed('airlock',2.1))audio.play('door',{gain:.4});if(crossed('airlock',3))audio.play('splash',{gain:.3});
  if(!at)return;if(crossed('ending',at.leak)){audio.play('steelTear',{gain:.4});shake(.5);}if(crossed('ending',at.open))audio.play('door',{gain:.35});if(crossed('ending',at.serum))audio.play('heal',{gain:.5});if(crossed('ending',at.changed))audio.play('punch',{gain:.3});if(crossed('ending',at.turn)){audio.play('steelTear',{gain:.45});shake(.6);}if(crossed('ending',at.swim))audio.play('splash',{gain:.45});}
 // Todo lo que revienta, avisa o muerde bajo el agua, y lo que hace el Capitán. Grave y sordo según la distancia.
 function underwater(ev){
  if(ev.x===undefined&&!['siren','captainDown'].includes(ev.type))return;
  const dx=(ev.x??p.x)-p.x,d=Math.hypot(dx,(ev.y??p.y)-p.y),near=Math.max(0,1-d/900),pan=Math.max(-.8,Math.min(.8,dx/480)),say=(name,gain,o={})=>audio.play(name,{gain:gain*near,pan,far:s.inside?0:Math.min(.7,.2+d/1300),...o});
  if(ev.type==='mine'){say('explosion',.95,{rate:.66});say('titanBlast',.34,{rate:1.15});say('splash',.4,{rate:.6,delay:.12});say('distant',.5,{delay:.3});shake(.5*near);}
  else if(ev.type==='boom'){const big=ev.size/100;say('explosion',(s.inside?.5:.62)*(.6+big*.4),{rate:s.inside?1:.76});if(!s.inside)say('splash',.24,{rate:.7,delay:.08});shake((s.inside?.22:.14+big*.14)*near);}
  else if(ev.type==='mineArm')say('uiDeny',.4,{rate:1.4});
  else if(ev.type==='ventWarn')say('distant',.34,{rate:1.3});
  else if(ev.type==='vent'){say('steelTear',.16,{rate:.6});say('splash',.5,{rate:.55});say('explosion',.3,{rate:.55});}
  else if(ev.type==='siren')audio.play('bossAlarm',{gain:.3,rate:1.15});
  else if(ev.type==='creature'){
   if(ev.kind==='shark'){if(ev.act==='warn')say('leviathan',.3,{rate:1.55});else if(ev.act==='rush')say('splash',.55,{rate:.75});else{say('claw',.6,{rate:.72});say('fleshHit',.6,{rate:.8});shake(.3);}}
   else if(ev.act==='warn')say('leviathan',.13,{rate:2.1});else if(ev.act==='dash')say('splash',.42,{rate:1.15});else say('splash',.34,{rate:.5});
  }
  else if(ev.type==='captainLand'){say('titanBlast',.42,{rate:1.1});say('land',.7,{rate:.7});shake(.45);}
  else if(ev.type==='steam')say('steelTear',.2,{rate:1.7});
 }
 // Ventaja secreta de este mundo (secrets.js).
 const stash=window.ArcadeSecrets?.spot({id:'m5',profile,player:p,encounter:e,notify,play:(name,o)=>audio.play(name,o),save,x:6700,y:ArcadeSeaReef.seabed(6700)-46,touch:44,reveal:230,prop:{name:'cofre',y:ArcadeSeaReef.seabed(6700)-12}});
 function update(dt){ArcadeProgression.tickProtection(p,dt);ArcadeDeveloperMode.tick(p,e);const input=controls();narrate(dt);p.roadBoost=!!input.run;ArcadeZombieForm.tick(p,dt);p.transform=Math.max(0,(p.transform||0)-dt);noticeAge=Math.max(0,noticeAge-dt);
  audio.music?.follow?.(dt,p,s,{quiet:s.intro<War.INTRO||s.airlock>=0,boss:s.inside&&s.boss.active,victory:s.ending>=0});
  e.enemies=s.inside?(s.boss.phase==='arrival'?[]:[s.boss]):s.enemies.filter(n=>Math.abs(n.x-p.x)<650&&Math.abs(n.y-p.y)<400);e.tank=null;e.bullets=s.bullets;
  if(!locked()){const floor=s.inside?[{x:0,y:ArcadeSeaWar.FLOOR,w:960,kind:'ground'}]:[];const text=ArcadePowers.update(powers,e,p,profile,input.power,dt,floor,{left:s.camera.x,right:s.camera.x+960,top:s.camera.y,bottom:s.camera.y+540});if(text)notify(text);}
  const before={intro:s.intro,airlock:s.airlock,ending:s.ending},events=War.update(s,p,e,ArcadeZombieForm.steer(p,input,!s.inside),dt);if(acting()&&s.inside)soundEvents?.update({player:p,encounter:e,powers,dischargesHandled:true},dt);if(!s.inside&&!locked())stash?.update(dt,p,null);indicators?.update(dt,combatView());sceneSounds(before);for(const ev of events){if(ev.type==='unlock'){profile.fighterUnlocked=true;p.fighterUnlocked=true;save();}if(ev.type==='points'){if(/^Estrella/.test(ev.text||''))audio.play('star',{gain:.7});score.total+=ev.amount;ArcadeProgression.credit(profile,ev.amount);notify(ev.text+' · +'+ev.amount);save();}if(ev.type==='checkpoint'){notify(ev.text);audio.play('pickup',{gain:.5});save();}if(ev.type==='warning'||ev.type==='pickup')notify(ev.text);if(ev.type==='hurt')audio.play('hurt',{gain:.35});if(ev.type==='attack')audio.play(ev.sound||window.ArcadeGoldenKey?.sound(SHOTS[ev.slot],p)||(p.form==='tank'?'cannon':p.form==='zombie'?'plasma':'pistol'),{gain:ev.sound==='fistSwing'?.16:.25,...(s.inside||ev.sound?{}:{rate:.8,far:.3})});if(ev.type==='attack'&&!s.inside&&!ev.sound&&p.form==='tank')audio.play('splash',{gain:.16,rate:.8});if(ev.type==='pickup')audio.play('pickup',{gain:.35});
   underwater(ev);
   if(ev.type==='airlock')audio.play('door',{gain:.3});
   if(ev.type==='boss'){presentation?.intro('EL CAPITÁN DEL ABISMO','Dueño del submarino · Guardián del lote 11');audio.play('distant',{gain:.5});}
   if(ev.type==='rage'){presentation?.phase('EL CASCO CEDE','El Capitán ya no descansa entre ataques');audio.play('steelTear',{gain:.5});}
   if(ev.type==='captainSound')audio.play(ev.sound,{gain:ev.sound==='rifle'?.3:.42});if(ev.type==='captainDown'){presentation?.defeat('EL CAPITÁN CAE','Su mochila revienta');audio.play('steelTear',{gain:.5});}if(ev.type==='ending'){audio.play('steelTear',{gain:.4});shake(.4);}if(ev.type==='complete')finish();}
  queue.clear();if(e.dead){pause();return;}age+=dt;if(age>2){age=0;save();}
 }
 // Sonido de cada arma por su número.
 const SHOTS={1:'knife',2:'axe',3:'pistol',4:'shotgun',5:'rifle',6:'rocket',7:'bow',8:'crossbow',9:'grenade'};
 // Lo que los indicadores comunes necesitan saber de esta misión.
 function combatView(){return{player:p,encounter:e,enemies:s.inside?[]:s.enemies,bosses:s.inside?[{unit:s.boss,name:'Capitán del Abismo'}]:[]};}
 function missionProgress(){
  if(s.intro<War.INTRO||s.airlock>=0||s.ending>=0||e.dead)return null;
  const abyss=ArcadeSeaAbyss.region(p.x);
  // El Capitán ocupa el último décimo de la barra.
  const at=x=>.9*Math.max(0,Math.min(1,(x-180)/(ArcadeSeaStage.HATCH.x-180))),b=s.boss,share=Math.min(99,Math.round(100*at(p.x)/.9));
  return{axis:'x',value:s.inside?.9+.1*(1-b.hp/b.maxHp):at(p.x),label:s.inside?'EL CAPITÁN':share+' % DE LA FOSA',
   objective:s.inside?b.rage?'Remata al Capitán: el casco cede':'Derrota al Capitán y abre el lote 11':p.x>18000?'Entra por la esclusa del submarino':abyss==='estacion'?'Cruza la estación sin quedarte en los focos':abyss==='chimeneas'?'Pasa entre las chimeneas cuando no soplen':abyss==='naufragio'?'Rodea el carguero hundido':p.x>War.reef.right?'Baja hasta el fondo de la fosa':p.x>War.reef.left-250?'Cruza la Gruta de las Tres Bocas':'Sigue la fosa hacia el submarino',
   marks:War.stations.slice(0,War.INSIDE).map((c,i)=>({at:at(c.x),icon:'flag',done:s.checkpoint>=i})).concat({at:.985,icon:'skull',done:b.hp<=0})};
 }
 let dive=0;
 const acting=()=>started&&s.intro>=War.INTRO&&s.airlock<0&&s.ending<0&&s.fall<0&&!e.dead;
 function drawIndicators(){if(!acting())return;const v=lens();indicators?.draw(ctx,{...combatView(),camera:{x:s.camera.x+v.x,y:s.camera.y+v.y},zoom:v.zoom,pointer:pointer?.cursor||null});}
 function showIndicators(){indicators?.panels({player:p,encounter:e});indicators?.progress(missionProgress());}
 function ui(){const cinematic=s.intro<War.INTRO||s.airlock>=0||s.ending>=0;document.querySelector('.viewport').classList.toggle('road-cinematic',cinematic);hud.update(locked());dock();wheel.update(p.form,true,locked(),p.zombieUnlocked,p.formCooldown,p.robotUnlocked,p.tankUnlocked,p.fighterUnlocked,p.heroUnlocked);
  const jumps=$('jumps').closest?.('.jump-hud');if(jumps)jumps.hidden=!s.inside; // Bajo el agua no hay saltos que contar.
  ArcadeProgression.carryStars(profile,'m5',{set:s.stars,taken:s.taken,store});$('stars-two').textContent='★ '+s.stars.size+' / '+War.STARS;$('region-two').textContent=s.inside?'Interior del submarino':ArcadeSeaWar.reef.inCave(p.x,p.y)?'Gruta de las Tres Bocas':p.x<2000?'Restos de la flota':p.x<4900?'Campos de minas':p.x<7000?'Arrecife de las Tres Bocas':({naufragio:'El carguero hundido',chimeneas:'Campo de chimeneas',estacion:'Estación del Consorcio'})[ArcadeSeaAbyss.region(p.x)]||'Fosa del capitán';$('route-two').max=ArcadeSeaWar.WIDTH;$('route-two').value=s.inside?ArcadeSeaWar.WIDTH:p.x;$('distance-two').textContent=s.inside?'CÁMARA DEL CAPITÁN':'PROFUNDIDAD · '+Math.round(p.y)+' m';$('context-two').textContent=noticeAge>0?notice:s.inside?'Esquiva las marcas rojas y salta la descarga eléctrica.':s.current>.15?'Corriente de superficie: te empuja hacia el fondo ↓':s.shallow>1.6?'↓ Baja: la misión está en el fondo de la fosa.':p.x>4700&&p.x<ArcadeSeaWar.reef.left+250?(p.y<ArcadeSeaWar.seabed(p.x)-680?'↓ Desciende hasta las tres bocas del arrecife.':'Gruta de las Tres Bocas · Elige un paso entre las cornisas.'):window.ArcadeMobile?.active?'Palanca para nadar y apuntar · Al borde para impulso · Esclusa al fondo →':'WASD o flechas Nadar · Shift Impulso · Mouse Apuntar · Clic o J Atacar · Esclusa al fondo →';$('fuel-value').textContent=s.inside?'CÁMARA PRESURIZADA':p.submersible?'PROPULSIÓN SUBMARINA':'EQUIPO DE BUCEO';$('fuel-meter').value=100;$('fuel-meter').setAttribute('aria-label','Equipo marino operativo');$('state').textContent=p.submersible?'Mini submarino':ArcadeZombieForm.label(p.form);$('hook-status').textContent=s.inside?'ESPACIO · SALTO':'FLECHAS · NADAR / SHIFT · IMPULSO';$('boss-hud').hidden=!s.inside||s.airlock>=0||s.ending>=0||s.fall>=0;$('boss-title').textContent='JEFE · CAPITÁN DEL ABISMO';$('boss-value').textContent=ArcadeDamage.show(s.boss.hp)+' / '+ArcadeDamage.show(s.boss.maxHp);$('boss-fill').style.width=100*s.boss.hp/s.boss.maxHp+'%';const bar=$('boss-fill').parentElement;bar.setAttribute('aria-label','Vida del Capitán del Abismo');bar.setAttribute('aria-valuemax',s.boss.maxHp);bar.setAttribute('aria-valuenow',s.boss.hp);
 }
 const paths={fighterSwim:'assets/sprites/luchador-golpes-abismo.webp',seaShield:'assets/sprites/escudo-inmersion-8.webp',arch:'assets/worlds/mission-05/bocas-arrecife.webp',trench:'assets/worlds/mission-05/fosa-panoramica.webp',reef:'assets/worlds/mission-05/arrecife-abismo.webp',grotto:'assets/worlds/mission-05/gruta-tres-bocas.webp',wildlife:'assets/sprites/fauna-abismo-8.webp',swimmers:'assets/sprites/nadadores-abismo-8.webp',submarines:'assets/sprites/submarinos-abismo-8.webp',sea:'assets/worlds/mission-05/abismo-submarino-v1.png',wreck:'assets/worlds/mission-05/naufragio.webp',vents:'assets/worlds/mission-05/chimeneas.webp',station:'assets/worlds/mission-05/estacion.webp',impact:'assets/sprites/explosion-impacto-v1.png',divers:'assets/sprites/personajes-buceo-v1.png',naval:'assets/sprites/enemigos-marinos-v1.png',captainMotion:'assets/sprites/capitan-abismo-combate.webp',zombie:'assets/sprites/zombi-soldado-v1.png',power:'assets/sprites/poderes-v1.png',orbital:'assets/sprites/orbital-superrayo-v1.png',soldier:'assets/sprites/soldado-v2.png',wolf:'assets/sprites/soldado-lobo-v1.png',
  hatch:'assets/sprites/esclusa-abismo-8.webp',lots:'assets/sprites/cajas-consorcio-v1.webp',
  // A bordo: las hojas del cazador en las demás misiones a pie.
  walk:'assets/sprites/soldado-pasos-v3.png',crouch:'assets/sprites/soldado-agachado-pasos-v1.png',melee:'assets/sprites/soldado-cuerpo-a-cuerpo-v2.webp',wolfWalk:'assets/sprites/lobo-caminata-v2.png',wolfSprint:'assets/sprites/lobo-carrera-cuatro-patas-v1.png',wolfActions:'assets/sprites/lobo-reposo-patadas-v2.png',wolfCombos:'assets/sprites/lobo-combos-v1.png',formTransition:'assets/sprites/transformaciones-jugador-v4.png'};
 const zombieArt={zombiePlayer:'assets/sprites/zombi-electrico-v1.png',zombieExtra:'assets/sprites/zombi-electrico-extra-v1.png',zombieSoldier:'assets/sprites/zombi-soldado-v1.png',zombieSoldierExtra:'assets/sprites/zombi-soldado-extra-v1.png',zombieIdle:'assets/sprites/zombi-soldado-reposo-v1.png',zombieRun:'assets/sprites/zombi-carrera-v2.png',zombieCast:'assets/sprites/zombi-disparo-direcciones-v1.png'};
 // Estas hojas ya traen transparencia; a las demás se les quita el fondo blanco.
 const clean=new Set(['wreck','vents','station','fighterSwim','seaShield','sea','arch','trench','reef','grotto','wildlife','swimmers','submarines','captainMotion','hatch','lots',...Object.keys(zombieArt)]);
 function loadLevel(){if(loaded)return Promise.resolve(true);if(loading)return loading;const useZombie=p.zombieUnlocked||p.form==='zombie';if(useZombie)Object.assign(paths,zombieArt);ArcadeLoading.begin(Object.keys(paths).length,loadLevel);loading=Promise.all([ArcadeAdvancedForms.load(p,'fighter'),(p.robotUnlocked||p.form==='robot')?ArcadeRobotForm.load():null,...Object.entries(paths).map(([id,path])=>new Promise((resolve,reject)=>{const img=new Image();img.onload=()=>{images[id]=clean.has(id)?img:prepareWhiteDeath(img);ArcadeLoading.step();resolve();};img.onerror=()=>reject(Error(path));img.src=path;}))]).then(()=>{renderer=ArcadeSeaRenderer.create(images);window.ArcadeImpact?.setSheet?.(images.impact);ArcadePowerSprites.setSpriteSheet(images.power);ArcadePowerSprites.setOrbitalSheet(images.orbital);
  window.ArcadeFormTransition?.setSheet?.(images.formTransition);ArcadeZombieForm.setForms?.(images.soldier,SOLDIER_V2_FRAMES[0][0],images.wolf,ACTION_FRAMES.wolf[0][7]);
  if(useZombie){ArcadeZombieForm.setRunSheet?.(images.zombieRun);ArcadeZombieForm.setCastSheet?.(images.zombieCast);ArcadeZombieForm.setSheet?.(images.zombiePlayer);ArcadeZombieForm.setExtra?.(images.zombieExtra);ArcadeZombieForm.setPlayerSheets?.(images.zombieSoldier,images.zombieSoldierExtra);ArcadeZombieForm.setIdleSheet?.(images.zombieIdle);}
  wheel.setSprites(images.soldier,SOLDIER_V2_FRAMES[0][0],images.wolf,ACTION_FRAMES.wolf[0][7],Object.fromEntries(['soldier','wolf','zombie','robot'].map((id,i)=>[id,{image:images.divers,frame:renderer.divers[i*4]}])));loaded=true;play.disabled=false;play.textContent='Comenzar inmersión';canvas.width=960;canvas.height=540;renderer.warm?.(ctx,p,s,e,['soldier','wolf','zombie','robot','tank','fighter','hero'].filter(form=>form==='soldier'||form==='wolf'||form===p.form||p[form+'Unlocked']));ArcadeLoading.finish();mainMenu.ready({autoPlay:!!entry});ui();return true;}).catch(error=>{console.error(error);loading=null;ArcadeLoading.fail();mainMenu.fail();return false;});return loading;}
 mainMenu.defer(loadLevel);if(entry)loadLevel();const budget=ArcadeFrameBudget.create();
 // Cámara cercana: personajes más grandes fuera de cinemáticas y jefes.
 const view=ArcadeFrameBudget.createView?.(1.3)||{limit:1,update(){},draw(c,w,h,x,y,f,d,paint){paint();}},stage=document.querySelector('.viewport'),closeUp=()=>!stage?.classList?.contains?.('road-cinematic')&&!!$('boss-hud')?.hidden;

 function frame(t){ArcadeDeveloperMode.poll();ArcadeControls.poll(t);const plan=budget.plan(t,{paused,hidden:document.hidden,width:960,height:540}),dt=Math.min(.08,(t-last)/1000||0);last=t;if(loaded){if(!paused&&!window.__hold){acc+=dt*(presentation?presentation.tick(dt):1)*(window.ArcadeBalance?.pace()??1);while(acc>=1/120){update(1/120);acc-=1/120;if(paused){acc=0;break;}}}else acc=0;if(plan.render)paint(dt);story?.render(paused||s.intro<War.INTRO);if(plan.hud){ui();showIndicators();}}requestAnimationFrame(frame);}requestAnimationFrame(frame);
 // Con el mouse la cámara no se adelanta: se centra, para que la mira no la arrastre al girar.
 // Mientras cae el Capitán el encuadre lo busca a él, sin perder del todo al cazador.
 let look=null;
 function paint(dt){const want=s.fall>=0?s.boss.x*.92+p.x*.08:p.x-s.camera.x;look=s.inside&&look!==null?look+(want-look)*Math.min(1,dt*(s.fall>=0||s.ending>=0?3.2:14)):want;view.update(closeUp()?view.limit:1,dt);view.draw(ctx,960,540,look,p.y-s.camera.y+56,pointer?.cursor||s.fall>=0?0:p.facing||1,dt,()=>{renderer.draw(ctx,s,p,e,powers,profile);if(!s.inside&&s.ending<0)stash?.draw(ctx,-s.camera.x,-s.camera.y);});renderer.overlay?.(ctx,s,p);presentation?.draw(ctx,960,540);drawIndicators();drawDive();}
 // Quien se queda arriba ve el letrero GO con la flecha hacia abajo.
 function drawDive(){if(!acting()||s.inside||!(s.shallow>1.2)){dive=0;return;}dive+=1/60;window.ArcadeGoSign?.draw(ctx,{word:'GO',dir:0,age:dive,width:960,y:330});}
 if(window.ArcadeMissionKit&&new URLSearchParams(location.search).has('debug'))window.__game=ArcadeMissionKit.debug({ctx,images,player:p,stats:e,powers,profile,canvas,get state(){return s;},get paused(){return paused;},get renderer(){return renderer;},get view(){return view;}},{step(dt){presentation?.tick(dt);update(dt);},dead:()=>paused||e.dead,redraw(){paint(1/60);ui();showIndicators();}});
})();

