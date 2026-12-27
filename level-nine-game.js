(() => {
 'use strict';
 if(window.ArcadeCampaign?.guardEntry&&!ArcadeCampaign.guardEntry('m9'))return;
 const $=id=>document.getElementById(id),canvas=$('level-two'),ctx=canvas.getContext('2d'),menu=$('level-two-menu'),play=$('play-two'),audio=ArcadeAudio.create(),host=canvas.parentElement;
 const World=ArcadeHorizon,Rig=ArcadeOilRig,Stage=ArcadeDeltaStage,Lens=ArcadeHorizonRenderer,soundEvents=window.ArcadeSoundEvents?.create?.(audio);
 // Historia, puesta en escena e indicadores compartidos con las misiones 1 a 8.
 const story=window.ArcadeMissionNineStory?.mount(host),presentation=window.ArcadeBossPresentation?.create(host,canvas),staged={};let briefed=false;
 const indicators=window.ArcadeCombatHud?.create({canvas,host,scale:1}),cabin=ArcadeVehicleHud.create({host}),scope=ArcadeVehicleHud.createScope();
 const store=ArcadeDeveloperMode.storage(localStorage),key='cap-dollar.mission-nine.v1',entry=new URLSearchParams(location.search).get('entry'),fresh=entry==='select'||entry==='campaign';
 let saved={};try{if(!fresh)saved=JSON.parse(store.getItem(key)||'{}')||{};}catch{}
 const carry=ArcadeCampaign.loadout(store,fresh?'campaign':entry,saved),profile=ArcadeProgression.load(store);
 for(const id of ['tank','fighter','robot','zombie'])if(carry[id+'Unlocked'])profile[id+'Unlocked']=true;
 if(fresh)ArcadeProgression.beginWorld(profile);
 // La orilla castiga según la dificultad elegida; el ajuste de vida de los enemigos no cuenta aquí.
 const bossScale=level=>level.bossHealth??level.health,harm=id=>(ArcadeDifficulty.levels.find(l=>l.id===id)?.health??1)*(window.ArcadeBalance?.get('enemies.damage')??1);
 let difficulty=ArcadeDifficulty.get(ArcadeDifficulty.load(store)),s=World.restore(9,saved.horizon,difficulty.health,bossScale(difficulty)),p,e,powers;
 const resumed=!!saved.horizon,fallen=!!saved.dead||s.phase==='lost';
 s.harm=harm(difficulty.id);s.bossScale=bossScale(difficulty);if(!saved.horizon)s.opening=0;if(fallen)s=World.retry(s);
 // Un solo cazador para toda la misión: viaja en la cabina y luego pisa la torre con lo que llevaba.
 if(s.rig){({e,powers}=Rig.equip(s,profile,carry,difficulty.id));p=s.rig.p;}
 else{
  e=ArcadeMissionCombat.create(ArcadeCampaign.inventory(carry.inventory));p=ArcadePhysics.createPlayer();powers=ArcadePowers.create();ArcadeProgression.apply(profile,p,e,true);
  Object.assign(p,{form:carry.form||'soldier',facing:1,grounded:true,jumps:0,jetpack:false});ArcadeZombieForm.restoreBody(p,saved.form||p.form,true);
  if(resumed&&!fallen&&Number.isFinite(saved.fuel))p.fuel=Math.min(p.fuelMax,Math.max(0,saved.fuel));
  p.formCooldown=Math.min(2,Math.max(0,Number(carry.formCooldown)||0));for(const [id,v]of Object.entries(carry.cooldowns||{}))if(Number.isFinite(v)&&v>0)powers.cooldowns[id]=v;
 }
 p.gadget=s.rig?'Granada':null;e.dead=false;ArcadeDifficulty.applyPlayerDamage(e,difficulty.id);ArcadeDeveloperMode.prepare(profile,p,e,powers);
 let score={total:carry.score||0},paused=true,started=false,loaded=false,loading=null,renderer,last=0,acc=0,age=0,noticeAge=0,notice='',mainMenu=null,leaving=false,queuedAim=null,pointer=null;
 const images={},keys=new Set(),queue=new Set(),firePointers=new Set();
 const opening=()=>s.opening!=null,ending=()=>s.ending>=0,boarding=()=>!!s.rig&&s.rig.arrival>0,sailing=()=>!s.rig&&!opening(),aboard=()=>!!s.rig&&!boarding()&&!ending();
 function applyDifficulty(id){difficulty=ArcadeDifficulty.get(id);World.rescale(s,difficulty.health,bossScale(difficulty));s.harm=harm(difficulty.id);ArcadeDifficulty.applyPlayerDamage(e,difficulty.id);}
 // La dificultad y el panel de balance llegan por el mismo sitio, también a media partida.
 window.ArcadeBalance?.subscribe(()=>{ArcadeProgression.apply(profile,p,e);applyDifficulty(ArcadeDifficulty.load(store));});
 window.__arcadeSlot=()=>s.rig?e.inventory.selected:null;
 function save(){if(leaving||!started)return;if(e.dead)ArcadeProgression.loseLife(profile,e,key);try{profile.shield=p.shield;ArcadeProgression.save(profile,store);const shared=ArcadeCampaign.snapshot(p,e,score,powers);store.setItem(key,JSON.stringify({...shared,respawnProtection:p.respawnProtection,dead:e.dead,horizon:World.snapshot(s)}));ArcadeCampaign.write(store,{...shared,level:9,arrival:false,complete:s.ending>=Stage.ENDING});}catch(error){if(window.__game)console.error(error);}}
 function notify(text){notice=text;noticeAge=3;}
 function locked(){return paused||opening()||boarding()||ending()||p.transform>0;}
 // Al pisar la torre el cazador pasa de la cabina a la cubierta con sus armas, formas y poderes.
 function step(r,retry=false){
  const at=r.p;Object.assign(p,{x:at.x,y:at.y,ground:at.ground,grounded:true,fallPeak:at.y,vx:0,vy:0,facing:1,jumps:0,rope:null,ladder:null,burrow:null,jetpack:false,heroFlight:false,crouching:false,slide:0,kick:0,claw:0,hurt:0,transform:0,ram:null,wolfAttack:null,jumpTurn:null,cockpit:null,gadget:'Granada'});
  r.p=p;Rig.reinforce(e.inventory,retry);Object.defineProperty(r,'gear',{value:{e,powers,profile},configurable:true});e.bullets=[];
 }
 function switchForm(target){if(locked()||!s.rig)return;p.previousForm=p.form;if(ArcadeZombieForm.change(e,p,target)){notify(ArcadeZombieForm.label(p.form)+' · T en 2 s');save();}else if(p.formCooldown>0)notify('Transformación en '+Math.ceil(p.formCooldown)+' s');}
 const wheel=ArcadeCharacterWheel.create($('characters-two'),switchForm);
 function chooseWeapon(slot){if(locked()||!s.rig)return;if(ArcadeArsenal.selectWeapon(e.inventory,slot,p.form))save();}
 function cyclePower(){if(locked()||!s.rig)return;const list=[...profile.owned,...(p.shield>0?['shield']:[])];profile.equipped=list[(list.indexOf(profile.equipped)+1)%list.length]||null;save();}
 const hud=ArcadeMissionHud.create({player:p,encounter:e,profile,powers,canvas,audio,score:()=>score.total,onSelect:chooseWeapon,onPower:()=>{if(!locked()&&s.rig)queue.add('power');},onCycle:cyclePower,onPersist:save});
 const dock=ArcadeRobotForm.installDock(p,e,save);
 function clear(){keys.clear();queue.clear();firePointers.clear();queuedAim=null;}
 function pause(){if(!loaded)return;pointer?.release();paused=true;clear();audio.setRunning(false);save();menu.hidden=false;canvas.inert=true;$('pause-options').hidden=false;$('level-two-title').textContent=e.dead?(s.rig?'Has caído en la torre':'El casco no resistió'):'Partida en pausa';$('level-two-message').textContent=e.dead?'Vuelve al último checkpoint con tus armas y mejoras.':'La misión queda detenida mientras consultas el menú.';play.textContent=e.dead?'Volver al CHECK POINT':'Continuar';if(e.dead)ArcadeProgression.showGameOver(document,profile);play.focus();}
 function finale(){audio.setRunning(false);$('victory-screen').hidden=false;$('victory-next').focus();}
 const count=start=>[...s.awards].filter(id=>String(id).startsWith(start)).length;
 function finish(){ArcadeCampaign.markCompleted(store,9);pointer?.release();for(const id of ['helicopter','jeep','jetpack'])audio.loop?.(id,0);paused=true;clear();save();canvas.inert=true;if(!$('victory-screen').hidden||story?.briefingOpen())return;
  audio.setRunning(!!story?.finale);const clock=window.ArcadeMissionKit?ArcadeMissionKit.clock(s.t):Math.round(s.t)+' s',
   stats=[['Puntuación final',(score.total||0).toLocaleString('es-CO')],['Lanchas hundidas',String(count('patrol-')+count('flagship'))],['Derribos',String(count('air-'))],['Guardias de la torre',count('rig-guard-')+' / 7'],['Tiempo',clock]];
  if(story?.finale){story.finale({store,player:p,stats,audio,form:p.form,inventory:ArcadeCampaign.inventory(e.inventory),actors:images},finale);return;}
  finale();}
 function revive(){
  s=World.retry(s);presentation?.reset();indicators?.reset();scope.reset();for(const id of ['boss','flagship'])delete staged[id];
  p.wolfAttack=null;e.weaponAction=null;e.dead=false;e.hp=e.maxHp;e.lifeLost=false;e.robotWait=null;e.bullets=[];p.transform=0;p.hurt=0;ArcadeProgression.protect(p);
  for(const id of ['beams','drones','turrets','effects'])powers[id]=[];if(s.rig)step(s.rig,true);
 }
 play.onclick=()=>{if(!loaded||story?.briefingOpen())return;if(ArcadeProgression.restartLives(profile,store,key)){leaving=true;location.assign('level-nine.html?entry=select');return;}if(s.ending>=Stage.ENDING){audio.unlock();finish();return;}
  // Una partida nueva abre con el informe animado; reanudar o volver de la pausa va directo al agua.
  if(story&&!briefed&&!e.dead&&s.opening===0){briefed=true;menu.hidden=true;story.briefing(()=>play.click());return;}
  if(e.dead)revive();
  started=true;paused=false;clear();menu.hidden=true;canvas.inert=false;audio.unlock();audio.setRunning(true);canvas.focus();save();if(entry)history.replaceState(null,'','level-nine.html');};
 $('pause-two').onclick=()=>paused?play.click():pause();$('show-shortcuts').onclick=()=>{const panel=$('shortcuts'),button=$('show-shortcuts');panel.hidden=!panel.hidden;button.textContent=panel.hidden?'Ver controles':'Ocultar controles';button.setAttribute('aria-expanded',String(!panel.hidden));};$('restart').onclick=()=>{save();leaving=true;location.assign('level-nine.html?entry=select');};
 mainMenu=ArcadeMainMenu.create({mission:9,resumeAvailable:resumed,soundControls:document.querySelector('.sound-controls'),tutorial:ArcadeTutorial.create(store),difficulty:ArcadeDifficulty.load(store),onPlay(){play.click();},onPause(){pause();menu.hidden=true;},onSound(){audio.setRunning(false);},onSelectMission(){save();leaving=true;},onDifficulty(id){applyDifficulty(id);return ArcadeDifficulty.save(id,store);}});
 $('open-main-menu').onclick=()=>mainMenu.show();$('victory-next').onclick=()=>{save();leaving=true;location.assign(ArcadeCampaign.enterRoute(10,store,p,e,score,powers));};$('victory-menu').onclick=()=>{save();leaving=true;location.assign('index.html');};$('victory-replay').onclick=()=>{save();leaving=true;location.assign('level-nine.html?entry=select');};
 function cycleWeapon(way){const a=e.inventory.owned.filter(slot=>ArcadeArsenal.canEquip(p.form,slot)).sort((x,y)=>x-y);if(a.length)chooseWeapon(a[(a.indexOf(e.inventory.selected)+way+a.length)%a.length]);}
 function press(code){if(paused||story?.briefingOpen())return;
  if(code==='Space'||code==='Enter'){if(opening()){World.skipDeparture(s);return;}if(ending()){if(s.ending>1)s.ending=Math.max(s.ending,Stage.ENDING-.05);return;}}
  keys.add(code);if(locked())return;
  if(code==='KeyE'||sailing()&&(code==='KeyK'||code==='KeyL'))queue.add('gadget');if(ArcadeArsenal.fireKeys.includes(code)){queue.add('fire');if(s.rig)queuedAim=ArcadeArsenal.aimDirection(ArcadeArsenal.aimInput(controls()),p.facing);}
  if(!s.rig)return;
  if(code==='Space')queue.add('jump');if(code==='KeyF')queue.add('jet');if(code==='KeyT')switchForm();if(code==='KeyG')queue.add('power');if(code==='KeyH')cyclePower();if(code==='KeyL'&&p.form==='robot'){ArcadeRobotForm.cycle(e.inventory);save();}if(code==='KeyL')queue.add('kick');if(/^Digit[1-9]$/.test(code))chooseWeapon(Number(code.slice(-1)));if(code==='BracketLeft'||code==='BracketRight')cycleWeapon(code==='BracketRight'?1:-1);}
 window.addEventListener('keydown',ev=>{if(mainMenu.isOpen()||!$('victory-screen').hidden||window.ArcadeMissionResults?.isOpen?.()||story?.briefingOpen())return;const code=ArcadeArsenal.controlCode(ev);if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Space',...ArcadeArsenal.fireKeys].includes(code))ev.preventDefault();if(code==='Escape'||code==='KeyP'){paused?play.click():pause();return;}if(!ev.repeat)press(code);});
 window.addEventListener('keyup',ev=>{keys.delete(ArcadeArsenal.controlCode(ev));keys.delete(ev.code);});
 for(const b of document.querySelectorAll('[data-key]')){b.addEventListener('pointerdown',ev=>{ev.preventDefault();b.setPointerCapture(ev.pointerId);press(b.dataset.key);});for(const kind of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(kind,()=>keys.delete(b.dataset.key));}
 // Mouse: clic izquierdo dispara. En el agua el derecho lanza el torpedo; en la torre, el poder o el
 // golpe de cada forma. La rueda cambia de arma y su clic, de poder.
 const playable=()=>loaded&&!locked()&&!e.dead&&!mainMenu?.isOpen();
 function secondary(down){
  const choice=window.ArcadeControls?.pointer?.().right||'auto',strikes=(p.form||'soldier')!=='soldier';
  const code=!s.rig||choice==='hook'?'KeyE':choice==='power'?'KeyG':choice==='kick'||strikes?'KeyL':'KeyG';
  if(down&&playable())press(code);else for(const id of ['KeyE','KeyG','KeyL'])keys.delete(id);
 }
 const zoom=()=>canvas.width/Rig.VIEW.w;
 pointer=window.ArcadeMouseAim?.bind(canvas,{enabled:playable,settings:()=>window.ArcadeControls?.pointer?.()||{aim:'free'},
  toWorld:at=>{if(!s.rig)return at;const c=Rig.camera(s.rig);return{x:at.x/zoom()+c.x,y:at.y/zoom()+c.y};},
  onPrimary(ev){ev.preventDefault?.();canvas.focus({preventScroll:true});canvas.setPointerCapture?.(ev.pointerId);firePointers.add('mouse');queue.add('fire');},
  onRelease:()=>firePointers.clear(),onSecondary:secondary,onWheel:cycleWeapon,onMiddle:cyclePower})||null;
 window.addEventListener('blur',()=>{if(!paused&&!window.__keepRunning)pause();});document.addEventListener('visibilitychange',()=>{if(document.hidden&&!paused&&!window.__keepRunning)pause();});window.addEventListener('pagehide',save);
 function controls(){
  if(locked())firePointers.clear();
  const input=ArcadeControls.decorate({left:keys.has('KeyA')||keys.has('ArrowLeft'),right:keys.has('KeyD')||keys.has('ArrowRight'),up:keys.has('KeyW')||keys.has('ArrowUp'),down:keys.has('KeyS')||keys.has('ArrowDown'),run:keys.has('ShiftLeft')||keys.has('ShiftRight'),jumpPressed:queue.has('jump'),jetpackPressed:queue.has('jet'),kick:p.form!=='robot'&&(queue.has('kick')||keys.has('KeyL')),power:queue.has('power')||keys.has('KeyG'),...ArcadeArsenal.triggerInput(keys,firePointers.size>0,queue.has('fire'))});
  return pointer&&s.rig?pointer.apply(input,p,e.inventory.selected):input;
 }
 // Las mismas órdenes, en el idioma del río (timón y gas) y de la torre (a pie).
 function orders(){
  const input=controls(),x=Number(!!input.right)-Number(!!input.left),y=Number(!!input.down)-Number(!!input.up),special=queue.has('gadget')||keys.has('KeyE');
  if(s.rig)return{x,y,run:input.run,jump:keys.has('Space')||queue.has('jump'),fire:input.fire,kick:input.kick,power:input.power,jet:queue.has('jet'),special,orders:input,queuedAim};
  const cursor=pointer?.cursor;
  return{x,y,boost:keys.has('Space')||input.run,fire:input.fire,special:special||keys.has('KeyK')||keys.has('KeyL'),aim:cursor?Lens.aim(s,cursor.x,cursor.y,canvas.width,canvas.height):null};
 }
 const flagship=()=>s.rivals.find(n=>n.boss),leader=()=>{const n=flagship();return n&&n.hp>0?n:null;};
 // La radio sigue lo que ocurre en el río y en la torre; el contexto solo lleva datos sencillos.
 function narrate(dt){
  const once=(id,kind,...text)=>{if(staged[id]||!presentation)return;staged[id]=true;presentation[kind](...text);};
  if(opening()&&s.opening>.9&&s.opening<Stage.INTRO-2)once('title','title','MISIÓN 09','MAREA DE HIERRO','El delta · La torre petrolera · Tres barcos esperan');
  if(ending()&&s.ending>=Stage.CUES.boats+2.2&&s.ending<Stage.CUES.near)once('open','title','CONTRATO CERRADO','COMPUERTAS ABIERTAS','Los tres barcos del convoy salen a mar abierto');
  if(!story)return;const r=s.rig,boss=r?.boss,lead=flagship();
  story.update({playing:!opening()&&!ending(),rig:!!r&&!boarding(),deck:r?r.deck:-1,route:s.route,hull:s.hp,
   mine:!r&&(s.mines?.length>0||World.items.some(o=>o.kind==='mine'&&o.z>s.route+30&&o.z<s.route+230)),
   stern:s.rivals.some(n=>n.origin==='aft'&&!n.airborne&&n.hp>0&&n.z<s.route),air:s.rivals.some(n=>n.airborne&&n.hp>0),
   ...(!r&&!opening()?window.ArcadeDeltaTraffic.near(s,World):{}),leak:!!r&&!boarding()&&r.deck>0&&r.deck<4&&window.ArcadeRigWorks.LEAKS.some(([d],i)=>d===r.deck&&!r.works?.gone.includes('leak-'+i)),
   flagship:!!lead&&lead.hp>0&&lead.z-s.route<150,flagshipHalf:!!lead?.fury&&lead.hp>0,flagshipDown:!!s.sunk,
   bossActive:!!boss?.active&&boss.hp>0,half:!!boss?.rage&&boss.hp>0,bossDown:!!boss?.active&&boss.hp<=0,
   opened:s.ending>=Stage.CUES.open,passing:s.ending>=Stage.CUES.boats+3.4,cenit:s.ending>=Stage.CUES.cenit},dt);
 }
 function shake(amount){if(presentation)presentation.timeline.state.shake=Math.max(presentation.timeline.state.shake,amount);}
 // Lo que suena en las escenas guiadas: pasos en el muelle, motores, el salto a la torre, la palanca y Vega.
 function sceneSounds(from,to,cues){for(const [at,name,gain,pan=0,quake=0]of cues)if(from<at&&to>=at){if(name)audio.play(name,{gain,pan});if(quake)shake(quake);}}
 const C=Stage.CUES,openingCues=[[Stage.HOP[0],'jump',.3],[Stage.HOP[1],'land',.4],[Stage.IGNITE,'distant',.22],[Stage.GO,'splash',.5,0,.25]],
  boardingCues=[[Stage.LEAP[0],'jump',.4],[Stage.LEAP[1],'land',.5,0,.2]],
  endingCues=[[C.lever,'armorImpact',.3],[C.open,'steelTear',.45,0,.6],[C.wide+.6,'debris',.3,-.5],[C.boats,'splash',.4,-.6],[C.boats+1.6,'splash',.3,-.2],[C.boats+3.2,'splash',.3,.3],[C.seat,'land',.3],[C.cenit,'orbital',.34,0,.7]];
 // En el final, el propio cazador sigue el guion: camina al mando, baja la palanca y salta al helicóptero.
 function runEnding(){const h=Stage.ending(s.ending,s.exit).hero;Object.assign(p,{x:h.x,y:h.y,vx:h.vx,vy:h.vy,facing:h.facing,grounded:h.grounded,ground:h.grounded?Rig.platforms[4]:null,jetpack:false,heroFlight:p.form==='hero'&&!h.grounded,rope:null,ladder:null,burrow:null,crouching:false,sprinting:false,slide:0,claw:0,kick:0,ram:null,wolfAttack:null,jumpTurn:null,hurt:0,aim:{x:h.facing,y:0}});s.rig.crouch=false;}
 const hits={patrolGun:['rifle',.4],deckGun:['rifle',.42],torpedo:['rocket',.48],throw:['grenade',.42],foremanTell:['coverHit',.4],foremanStrike:['steelTear',.4],slam:['explosion',.72],foremanImpact:['debris',.62],gun:['rifle',.22],hurt:['coverHit',.6],ram:['coverHit',.7],jump:['jump',.42],splash:['splash',.66],blast:['explosion',.65],mineBlast:['explosion',.5],mineDrop:['splash',.4],flagshipTell:['coverHit',.3]};
 function react(ev){
  if(hits[ev.type]){const [name,gain]=hits[ev.type];audio.play(name,{gain});}
  if(ev.type==='weaponSound')audio.play(ev.sound,ev.source?ArcadeSoundEvents.spatial(ev.source,p):{gain:.4});
  if(ev.type==='notice'||ev.type==='radio')notify(ev.text);
  if(ev.type==='supply'||ev.type==='locker'||ev.type==='valve'){notify(ev.text);audio.play(ev.type==='valve'?'steelTear':ev.kind==='turbo'?'reload':'heal',{gain:.4});if(ev.type==='locker')save();}
  if(ev.type==='fuel')shake(.45);if(ev.type==='hurt'&&!s.rig)shake(.5);if(ev.type==='hiss')audio.play('cryo',{gain:.3});if(ev.type==='droneGun')audio.play('rifle',{gain:.25});if(ev.type==='droneCall'){audio.play('drone',{gain:.35});notify('Dron de asalto · Muévete cuando el láser se quede fijo');}
  if(ev.type==='board'){clear();step(s.rig);cabin.leave();audio.loop('jeep',0);audio.play('splash',{gain:.62});save();}
  if(ev.type==='departed')save();
  if(ev.type==='flagship'){presentation?.intro('LA INSIGNIA','Huye río abajo con la caja 13');audio.play('distant',{gain:.4});}
  if(ev.type==='flagshipFury'){presentation?.phase('LA INSIGNIA ARDE','Dispara con todo lo que le queda');audio.play('steelTear',{gain:.5});shake(.5);}
  if(ev.type==='flagshipDown'){s.sunk=true;presentation?.defeat('PATRULLERA HUNDIDA',ev.crashed?'Se estrelló contra las defensas de la torre':'La caja 13 flota en el canal');shake(.8);save();}
  if(ev.type==='boss'){presentation?.intro('EL CONTRAMAESTRE','Clavó todas las cajas · Guarda las compuertas');audio.play('distant',{gain:.4});}
  if(ev.type==='rage'){presentation?.phase('PRESIÓN MÁXIMA','Dobla cada golpe · La grúa te baja un botiquín y un arma');audio.play('steelTear',{gain:.5});shake(.6);}
  if(ev.type==='slam')shake(.45);if(ev.type==='foremanDizzy'){audio.play('coverHit',{gain:.5});notify('¡Está aturdido! Es tu momento');}if(ev.type==='scrape')audio.play('steelTear',{gain:.16});
  if(ev.type==='foremanDown'){pointer?.release();presentation?.defeat('EL CONTRAMAESTRE HA CAÍDO','El mando de las compuertas queda libre');shake(.6);}
  if(ev.type==='points'){score.total+=ev.points;ArcadeProgression.credit(profile,ev.points);if(!/^ramp|^mine|^drop/.test(ev.id))save();}
  if(ev.type==='checkpoint'){audio.play('pickup',{gain:.5});save();}
  if(ev.type==='won'){s.ending=0;s.exit={x:p.x,y:p.y,facing:p.facing};s.rig.hazards=[];s.rig.shots=[];e.bullets=[];for(const id of ['beams','drones','turrets','effects'])powers[id]=[];audio.loop('jetpack',0);audio.loop('flame',0);save();}
 }
 // Ventaja secreta de este mundo (secrets.js): cuelga bajo la cubierta, en el extremo contrario a la escalera.
 const stash=window.ArcadeSecrets?.spot({id:'m9',profile,notify,play:(name,o)=>audio.play(name,o),save,retune(){profile.shield=p.shield;ArcadeProgression.apply(profile,p,e);},x:664,y:478,touch:28,reveal:120,size:32,cable:[422,440],prop:{name:'gancho',y:496,scale:.72}});
 function update(dt){
  if(s.rig){s.corner=c=>{if(!ending())stash?.draw(c);};if(aboard())stash?.update(dt,p,null);}
  ArcadeProgression.tickProtection(p,dt);ArcadeDeveloperMode.tick(p,e);const dev=ArcadeDeveloperMode.options?.();s.god=!!dev?.god;if(dev?.resources&&!s.rig){s.boost=1;s.usingBoost=false;}
  narrate(dt);noticeAge=Math.max(0,noticeAge-dt);if(!s.rig)s.kit=ArcadeProgression.vehicle(profile);
  audio.music?.follow?.(dt,p,e,{quiet:opening()||boarding(),boss:!!leader()||!!s.rig?.boss.active,victory:ending(),pressure:!s.rig&&(s.boosting||s.rivals.some(n=>n.hp>0&&Math.abs(n.z-s.route)<42))});
  if(ending()){
   const from=s.ending;s.t+=dt;s.ending=Math.min(Stage.ENDING,s.ending+dt);runEnding();ArcadeSoldierAnimation.advanceWalk(p,dt);for(const id of ['transform','claw','kick','healGlow'])p[id]=Math.max(0,(p[id]||0)-dt);
   sceneSounds(from,s.ending,endingCues);audio.loop?.('helicopter',Stage.ending(s.ending,s.exit).heli.visible?Stage.ending(s.ending,s.exit).heli.loud:0);
   if(s.ending>=Stage.ENDING)finish();
  }else{
   const scene=opening()?s.opening:null,landing=boarding()?Rig.ARRIVAL-s.rig.arrival:null,playing=aboard();
   if(scene!==null){const h=Stage.intro(scene).hero;Object.assign(p,{vx:h.vx,vy:h.vy,grounded:h.grounded,facing:1});ArcadeSoldierAnimation.advanceWalk(p,dt);}
   const events=World.update(s,locked()&&!(p.transform>0)?{}:orders(),dt);
   if(scene!==null)sceneSounds(scene,s.opening??Stage.INTRO,openingCues);
   if(landing!==null){ArcadeSoldierAnimation.advanceWalk(p,dt);sceneSounds(landing,Rig.ARRIVAL-s.rig.arrival,boardingCues);audio.loop('jetpack',boarding()&&landing>Stage.LEAP[0]&&landing<Stage.LEAP[1]&&p.form==='soldier'?.2:0);}
   // El motor sube de tono con la velocidad.
   if(!s.rig)audio.loop('jeep',scene!==null&&scene<Stage.IGNITE?0:.26,0,Math.max(.45,s.speed/83));
   if(s.phase==='lost')e.dead=true;
   for(const ev of events)react(ev);
   if(playing)soundEvents?.update({player:p,encounter:e,powers,dischargesHandled:true},dt);
  }
  indicators?.update(dt,combatView());
  queue.clear();queuedAim=null;if(e.dead){p.jetpack=false;audio.loop('jeep',0);pause();return;}age+=dt;if(age>3){age=0;save();}
 }
 // ── Lo que los indicadores comunes necesitan saber ──
 // En el río, el casco y las lanchas se traducen a la pantalla; en la torre basta con la cámara.
 const pilot={x:480,y:420,form:'boat',grounded:true,vx:0},hull={hp:100,maxHp:100,shotSerial:0,cooldown:0,weaponAction:{duration:1.95}},sizes={patrol:{w:8,h:5},gunboat:{w:9.5,h:6},drone:{w:7,h:4.6},sentinel:{w:9,h:6},flagship:{w:12,h:11}};
 function combatView(){
  if(s.rig)return{player:p,encounter:e,enemies:s.rig.guards,bosses:s.rig.boss.active?[{unit:s.rig.boss,name:'El Contramaestre'}]:[]};
  const W=canvas.width,H=canvas.height,cam=Lens.camera(s,W,H),spot=n=>{const v=Lens.view(cam,n.x,n.y,n.z);if(v[2]<2)return null;const at=Lens.project(cam,n);return at&&{x:at[0],y:at[1],scale:cam.lens/v[2],depth:v[2]};};
  const boat=spot(s.player);if(boat){pilot.x=boat.x;pilot.y=boat.y;}pilot.hitDirection=s.impact&&s.impact.until>s.t?-s.impact.side:0;
  hull.hp=s.hp;hull.shotSerial=s.shotSerial||0;hull.cooldown=Math.max(0,s.missile);
  const list=scope.read(s.rivals.map(n=>{n.size=sizes[n.type];n.side=Math.sign(n.x-s.player.x)*Math.min(1,Math.abs(n.x-s.player.x)/18);return n;}),spot,W,H),boss=list.find(v=>v.source.boss);
  return{player:pilot,encounter:hull,foot:64,matter:'metal',enemies:list.filter(v=>v!==boss),bosses:boss?[{unit:boss,name:'Patrullera insignia'}]:[]};
 }
 const decks=['Muelle','Taller','Bombas','Grúas','Control'];
 function missionProgress(){
  if(opening()||ending()||e.dead)return null;
  const r=s.rig,boss=r?.boss,lead=leader(),docking=!r&&World.approachRig(s.route)>0;
  return{axis:'x',value:r?.6+r.deck*.07+.12*(boss.active?1-boss.hp/boss.maxHp:0):.6*s.route/World.riverLength,
   label:r?'TORRE · '+decks[r.deck].toUpperCase():'DELTA · '+Math.max(0,Math.ceil(World.riverLength-s.route)).toLocaleString('es-CO')+' m',
   objective:r?boss.active?boss.rage?'Remátalo entre los chorros de vapor':'Derriba al Contramaestre':'Sube al mando de las compuertas':lead?'Hunde la patrullera insignia':docking?'Vega guía el atraque':'Llega a la torre petrolera',
   marks:[{at:.2,icon:'flag',done:s.checkpoint>=1},{at:.4,icon:'flag',done:s.checkpoint>=2},{at:.47,icon:'skull',done:!!s.sunk},{at:.6,icon:'tower',done:s.checkpoint>=3},{at:.985,icon:'skull',done:!!r&&boss.hp<=0}]};
 }
 const acting=()=>started&&!opening()&&!boarding()&&!ending()&&!e.dead;
 function drawIndicators(){if(!acting())return;const c=s.rig?Rig.camera(s.rig):{x:0,y:0};indicators?.draw(ctx,{...combatView(),camera:c,zoom:s.rig?zoom():1,pointer:pointer?.cursor||null});}
 function showIndicators(){const v=s.rig?{player:p,encounter:e}:{player:pilot,encounter:hull};indicators?.panels(v);indicators?.progress(missionProgress());}
 const hints={barrel:'Barril · Salta por encima o revienta el barril a tiros.',wrench:'Llave · Agáchate: va y vuelve.',rush:'Embestida · Cruza toda la cubierta: salta por encima. Al chocar queda aturdido.',stomp:'Salto · Sal de la marca y salta las dos ondas.',spill:'Lluvia de bidones · Colócate entre dos marcas.',crane:'Gancho · Sal de la sombra.',steam:'Vapor · Ponte entre las franjas marcadas.'};
 const volleys={fan:'Abanico · Pasa entre las balas.',burst:'Ráfaga · No dejes de moverte.',mines:'Suelta minas · Dispárales o rodéalas.'};
 function context(){
  if(noticeAge>0)return notice;
  if(s.rig){const b=s.rig.boss;if(b.active)return b.hp<=0?'El Contramaestre se rinde.':hints[b.move]||'Recupera el aliento: es el momento de atacar.';return s.rig.deck<4?'↑ Escalera amarilla · Hay un arma al azar en el taller y en las grúas':'El mando de las compuertas está ahí.';}
  const lead=leader();if(lead)return volleys[lead.move]||'Apunta a la popa de la insignia.';
  if(World.approachRig(s.route)>0)return'Atraque asistido';
  if(s.route<900)return'Clic dispara · Clic derecho torpedo · Espacio turbo';
  if(s.rivals.some(n=>n.hp>0&&n.airborne))return'Contacto aéreo · Usa los cañones';
  return s.hp<=35?'Casco dañado · Esquiva':'Sigue el canal · El botiquín repara el casco y el bidón llena el turbo';
 }
 function bossBar(){const b=s.rig?.boss,lead=leader(),unit=b?.active?b:lead,bar=$('boss-fill').parentElement;$('boss-hud').hidden=!unit||ending();if(!unit)return;
  const name=unit===b?'JEFE · EL CONTRAMAESTRE':'PATRULLERA INSIGNIA · CAJA 13',max=Math.ceil(unit.maxHp),hp=Math.max(0,Math.ceil(unit.hp));$('boss-title').textContent=name;$('boss-value').textContent=hp+' / '+max;$('boss-fill').style.width=100*unit.hp/unit.maxHp+'%';bar.setAttribute('aria-label',unit===b?'Vida del Contramaestre':'Vida de la patrullera insignia');bar.setAttribute('aria-valuemax',max);bar.setAttribute('aria-valuenow',hp);}
 function fireTorpedo(){if(playable())queue.add('gadget');canvas.focus({preventScroll:true});}
 function cabinView(){
  const wait=Math.max(0,s.missile),ready=wait<=0,turbo=s.boosting?'Activo':s.usingBoost?'Suelta y recarga':Math.round(s.boost*100)+' %';
  p.cockpit={fire:'Cañones',jump:'Turbo',hook:ready?'Torpedo':'Torpedo '+Math.ceil(wait)+' s',weapon:'Cañones · ∞',status:ready?'Torpedo listo':'Torpedo '+wait.toFixed(1).replace('.',',')+' s',gauge:'Turbo '+Math.round(s.boost*100)+'%',aux:Math.round(s.speed*1.9)+' km/h',hull:Math.ceil(s.hp),stick:'TIMÓN · ARRIBA: ACELERAR'};
  return{label:'CASCO',hull:s.hp,max:100,weapon:'Cañones gemelos',unit:'Fuego continuo',gauge:{label:'TURBO',value:s.boost},aux:{label:'TORPEDO',ready,left:wait},status:'Velocidad '+Math.round(s.speed*1.9)+' km/h · Mejoras del hidroplano en la tienda (ESC)',
   slots:[{id:'gun',key:'CLIC',icon:'bullet',name:'Cañones gemelos',status:'∞',ratio:1,active:s.gun>.04},{id:'torpedo',key:'E',icon:'rocket',name:'Torpedo guiado',status:ready?'LISTO':wait.toFixed(1).replace('.',',')+' s',ratio:1-wait/1.95,onUse:fireTorpedo},{id:'turbo',key:'ESP',icon:'fuel',name:'Turbo',status:turbo,ratio:s.boost,active:s.boosting}]};
 }
 function ui(){
  const guided=opening()||boarding()||ending();host.classList.toggle('road-cinematic',guided);const view=s.rig?null:cabinView();
  hud.update(locked());dock();wheel.update(p.form,true,locked(),p.zombieUnlocked,p.formCooldown,p.robotUnlocked,p.tankUnlocked,p.fighterUnlocked,p.heroUnlocked);if(view)cabin.update(view);else cabin.leave();
  const r=s.rig,info=missionProgress(),sunk=count('patrol-')+count('flagship'),air=count('air-');
  $('stars-two').textContent=r?count('rig-guard-')+' / '+Rig.GUARDS+' guardias':sunk+(sunk===1?' hundida':' hundidas')+' · '+air+(air===1?' derribo':' derribos');
  $('region-two').textContent=r?'Torre petrolera · '+decks[r.deck]:s.route>World.riverLength-450?'Torre · Atraque':['Delta · Aguas abiertas','Astillero · Canal estrecho','Torre · Aproximación'][Math.min(2,s.checkpoint)];
  $('route-two').value=info?info.value*100:ending()?100:0;$('distance-two').textContent=r?'CUBIERTA '+(r.deck+1)+' / 5':Math.round(s.speed*1.9)+' KM/H';
  $('context-two').textContent=context();$('state').textContent=r?ArcadeZombieForm.label(p.form):'Hidroplano';$('hook-status').textContent=r?p.form==='soldier'?'E · GRANADA / F · JETPACK':'E · GRANADA / T · CAMBIAR FORMA':'CLIC DERECHO · TORPEDO / ESPACIO · TURBO';bossBar();
 }
 // El cazador sobre el muelle: el mismo dibujo que en la torre, con los pies en el origen.
 function drawPilot(c,pose){ArcadeOilArt.player(c,{p:{...p,...pose,x:0,y:0,aim:{x:pose.facing||1,y:0},transform:0},gear:{e},crouch:false},images,{grace:0});}
 function image(id,path){return new Promise((resolve,reject)=>{const img=new Image();img.onload=()=>{images[id]=img;ArcadeLoading.step();resolve();};img.onerror=()=>reject(Error(path));img.src=path;});}
 function loadLevel(){if(loaded)return Promise.resolve(true);if(loading)return loading;
  const river=['bridge','lookout','floaters','barge','raft','airFire','delta','portraits','sky','hull','exhaust','mine','flagship','timber','buoy'].map(id=>[id,Lens.paths[id]]),art=[...river,...Object.entries(ArcadeOilArt.paths)];
  ArcadeLoading.begin(art.length+ArcadeRigInterface.list(p).length,loadLevel);
  loading=Promise.all([ArcadeRigInterface.load(images,p,()=>ArcadeLoading.step()),...art.map(([id,path])=>image(id,path))]).then(()=>{
   renderer=Lens.create(ctx,images,{pilot:drawPilot});wheel.setSprites(images.soldier,SOLDIER_V2_FRAMES[0][0],images.wolf,ACTION_FRAMES.wolf[0][7]);
   canvas.width=960;canvas.height=540;warm();loaded=true;play.disabled=false;play.textContent='Soltar amarras';ArcadeLoading.finish();mainMenu.ready({autoPlay:!!entry});ui();return true;
  }).catch(error=>{console.error(error);loading=null;ArcadeLoading.fail();mainMenu.fail();return false;});return loading;}
 // La primera vez que se pinta una hoja grande cuesta un tirón: se hace durante la carga.
 function warm(){ctx.save();ctx.globalAlpha=.004;for(const img of Object.values(images))if(img?.width)ctx.drawImage(img,0,0,img.width,img.height,0,0,96,96);ctx.restore();renderer.draw(s,null,null);}
 mainMenu.defer(loadLevel);if(entry)loadLevel();const budget=ArcadeFrameBudget.create();
 function frame(t){ArcadeDeveloperMode.poll();ArcadeControls.poll(t);const plan=budget.plan(t,{paused,hidden:document.hidden,width:960,height:540}),dt=Math.min(.08,(t-last)/1000||0);last=t;if(loaded){if(!paused&&!window.__hold){acc+=dt*(presentation?presentation.tick(dt):1)*(window.ArcadeBalance?.pace()??1);while(acc>=1/120){update(1/120);acc-=1/120;if(paused){acc=0;break;}}}else acc=0;if(plan.render)paint();story?.render(paused||opening());if(plan.hud){ui();showIndicators();}}requestAnimationFrame(frame);}requestAnimationFrame(frame);
 function bars(){const scene=opening()?Stage.intro(s.opening):ending()?Stage.ending(s.ending,s.exit):null;if(!scene||!(scene.bars>0))return;
  const top=Math.round(46*scene.bars),bottom=Math.round((ending()?22:58)*scene.bars);ctx.save();ctx.setTransform(1,0,0,1,0,0);ctx.fillStyle='#05080d';ctx.fillRect(0,0,960,top);ctx.fillRect(0,540-bottom,960,bottom);
  if(scene.hint&&scene.bars>.9){ctx.fillStyle='#9fb4c4';ctx.font='10px monospace';ctx.textAlign='center';ctx.fillText('Espacio · Saltar la escena',480,540-Math.round(bottom/2)+3);}ctx.restore();}
 function paint(){renderer.draw(s,null,null);bars();
  if(opening()||boarding()||ending())window.ArcadePixelCinema?.finish(ctx,{overlay:true});else window.ArcadePixelCinema?.release?.();
  presentation?.draw(ctx,960,540);drawIndicators();}
 if(window.ArcadeMissionKit&&new URLSearchParams(location.search).has('debug'))window.__game=ArcadeMissionKit.debug({ctx,images,player:p,stats:e,powers,profile,canvas,scope,get state(){return s;},set state(v){s=v;},get paused(){return paused;},get renderer(){return renderer;},revive,step},{step(dt){presentation?.tick(dt);update(dt);},dead:()=>paused||e.dead,redraw(){paint();ui();showIndicators();}});
})();
