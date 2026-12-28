(() => {
 'use strict';
  if(window.ArcadeCampaign?.guardEntry && !ArcadeCampaign.guardEntry('m8'))return;
 const $=id=>document.getElementById(id),canvas=$('level-two'),ctx=canvas.getContext('2d'),menu=$('level-two-menu'),play=$('play-two'),audio=ArcadeAudio.create();
 const soundEvents=window.ArcadeSoundEvents?.create?.(audio);
 // Historia, puesta en escena e indicadores compartidos con las misiones 1 a 7.
 const story=window.ArcadeMissionEightStory?.mount(canvas.parentElement),presentation=window.ArcadeBossPresentation?.create(canvas.parentElement,canvas),staged={};let briefed=false;
 const indicators=window.ArcadeCombatHud?.create({canvas,host:canvas.parentElement}),City=ArcadeNewYorkWorld,Stage=window.ArcadeNewYorkStage;
 const store=ArcadeDeveloperMode.storage(localStorage),key='cap-dollar.mission-eight.v1',entry=new URLSearchParams(location.search).get('entry'),fresh=entry==='select'||entry==='campaign';
 let saved={};try{if(!fresh)saved=JSON.parse(store.getItem(key)||'{}')||{};}catch{}
 const carry=ArcadeCampaign.loadout(store,fresh?'campaign':entry,saved),profile=ArcadeProgression.load(store),e=ArcadeMissionCombat.create(ArcadeCampaign.inventory(carry.inventory)),p=ArcadePhysics.createPlayer(),powers=ArcadePowers.create();
 if(carry.tankUnlocked)profile.tankUnlocked=true;if(carry.fighterUnlocked)profile.fighterUnlocked=true;if(carry.robotUnlocked)profile.robotUnlocked=true;if(carry.zombieUnlocked)profile.zombieUnlocked=true;if(fresh)ArcadeProgression.beginWorld(profile);ArcadeProgression.apply(profile,p,e,true);
 Object.assign(p,{x:200,y:414,lane:414,form:carry.form||'soldier',facing:1,grounded:false,jumps:0,jetpack:false,roadBoost:false,onMotorcycle:false,inSeaMission:false});
 if(!fresh&&saved.newYork&&!saved.dead&&Number.isFinite(carry.life))e.hp=Math.max(1,Math.min(e.maxHp,carry.life));
 ArcadeZombieForm.restoreBody(p,saved.form||p.form,true);
 if(!fresh&&!saved.dead&&Number.isFinite(saved.fuel))p.fuel=Math.min(p.fuelMax,Math.max(0,saved.fuel));
 p.formCooldown=Math.min(2,Math.max(0,Number(carry.formCooldown)||0));for(const [id,v]of Object.entries(carry.cooldowns||{}))if(Number.isFinite(v)&&v>0)powers.cooldowns[id]=v;
 const bossScale=level=>level.bossHealth??level.health;
 let difficulty=ArcadeDifficulty.get(ArcadeDifficulty.load(store)),s=City.create(saved.newYork||{},difficulty.health,bossScale(difficulty));if(saved.dead)s=ArcadeNewYorkWorld.retry(s);
 ArcadeNewYorkWorld.configure(s,p,e);
 ArcadeDifficulty.applyPlayerDamage(e,difficulty.id);let score={total:carry.score||0},paused=true,started=false,loaded=false,loading=null,renderer,last=0,acc=0,age=0,noticeAge=0,notice='',mainMenu=null,leaving=false;const images={},keys=new Set(),queue=new Set(),firePointers=new Set();let pointer=null;
 ArcadeProgression.protect(p,saved.dead?ArcadeProgression.RESPAWN_SECONDS:(saved.respawnProtection||0));
 ArcadeDeveloperMode.prepare(profile,p,e,powers);
 // La dificultad y el panel de balance llegan por el mismo sitio, también a media partida.
 function applyDifficulty(id){difficulty=ArcadeDifficulty.get(id);City.rescale(s,difficulty.health,bossScale(difficulty));ArcadeDifficulty.applyPlayerDamage(e,difficulty.id);}
 window.ArcadeBalance?.subscribe(()=>{ArcadeProgression.apply(profile,p,e);applyDifficulty(ArcadeDifficulty.load(store));});
 window.__arcadeSlot=()=>e.inventory.selected;
 function save(){if(leaving||!started)return;if(e.dead)ArcadeProgression.loseLife(profile,e,key);try{profile.shield=p.shield;ArcadeProgression.save(profile,store);const shared=ArcadeCampaign.snapshot(p,e,score,powers);store.setItem(key,JSON.stringify({...shared,respawnProtection:p.respawnProtection,dead:e.dead,newYork:ArcadeNewYorkWorld.snapshot(s,p)}));ArcadeCampaign.write(store,{...shared,level:8,arrival:false,complete:s.complete});}catch{}}
 function notify(text){notice=text;noticeAge=3;}
 function locked(){return paused||s.intro<City.INTRO||s.travel>=0||s.ending>=0||p.transform>0;}
 function switchForm(target){if(locked())return;p.previousForm=p.form;if(ArcadeZombieForm.change(e,p,target)){notify(ArcadeZombieForm.label(p.form)+' · Nueva York'+' · T en 2 s');save();}else if(p.formCooldown>0)notify('Transformación en '+Math.ceil(p.formCooldown)+' s');}
 const wheel=ArcadeCharacterWheel.create($('characters-two'),switchForm);
 function chooseWeapon(slot){if(locked())return;if(ArcadeArsenal.selectWeapon(e.inventory,slot,p.form))save();}
 function cyclePower(){if(locked())return;const list=profile.owned;profile.equipped=list[(list.indexOf(profile.equipped)+1)%list.length]||null;save();}
 const hud=ArcadeMissionHud.create({hints:true,player:p,encounter:e,profile,powers,canvas,audio,score:()=>score.total,onSelect:chooseWeapon,onPower:()=>{if(!locked())queue.add('power');},onCycle:cyclePower,onPersist:save});
 const dock=ArcadeRobotForm.installDock(p,e,save);
 function clear(){keys.clear();queue.clear();firePointers.clear();}
 function pause(){if(!loaded)return;pointer?.release();paused=true;clear();audio.rest();save();menu.hidden=false;canvas.inert=true;$('pause-options').hidden=false;$('level-two-title').textContent=e.dead?'Has caído en Nueva York':'Partida en pausa';$('level-two-message').textContent=e.dead?'Vuelve al último checkpoint con tus armas y mejoras.':'La misión queda detenida mientras consultas el menú.';play.textContent=e.dead?'Volver al CHECK POINT':'Continuar';if(e.dead)ArcadeProgression.showGameOver(document,profile);play.focus();}
 // La detención del Comandante enlaza con la salida hacia el delta.
 function finale(){audio.setRunning(false);$('victory-screen').hidden=false;$('victory-next').focus();}
 function finish(){ArcadeCampaign.markCompleted(store,8);pointer?.release();audio.loop?.('helicopter',0);audio.loop?.('siren',0);paused=true;clear();save();canvas.inert=true;if(!$('victory-screen').hidden||story?.briefingOpen())return;
  audio.setRunning(!!story?.finale);const t=City.tally(s),clock=window.ArcadeMissionKit?ArcadeMissionKit.clock(t.seconds):Math.round(t.seconds)+' s',
   stats=[['Puntuación final',(score.total||0).toLocaleString('es-CO')],['Enemigos abatidos',t.fallen+' / '+t.total],['Tiempo',clock],['Estrellas en Nueva York',t.stars+' / '+t.starTotal],['Policías a tu lado',String(t.allies)]];
  if(story?.finale){story.finale({store,player:p,stats:[...stats],audio,form:p.form,inventory:ArcadeCampaign.inventory(e.inventory),actors:images},finale);return;}
  if(window.ArcadeMissionResults?.show){ArcadeMissionResults.show({kicker:'MISIÓN 08 COMPLETADA',title:'NUEVA YORK LIBERADA',epilogue:story?.epilogue||'',stats:[...stats,['Próximo destino','Delta de Hierro']],next:{label:'Continuar',run:finale},retry:{label:'Repetir misión',run:()=>$('victory-replay').click()}});return;}
  finale();}
 play.onclick=()=>{if(!loaded||story?.briefingOpen())return;if(ArcadeProgression.restartLives(profile,store,key)){leaving=true;location.assign('level-eight.html?entry=select');return;}if(s.complete){audio.unlock();finish();return;}
  // Una partida nueva abre con el informe animado; reanudar o volver de la pausa va directo a la calle.
  if(story&&!briefed&&!e.dead&&s.intro===0){briefed=true;menu.hidden=true;story.briefing(()=>play.click());return;}
  if(e.dead){s=ArcadeNewYorkWorld.retry(s);presentation?.reset();indicators?.reset();delete staged.boss;p.wolfAttack=null;e.weaponAction=null;e.dead=false;e.hp=e.maxHp;ArcadeNewYorkWorld.configure(s,p,e);e.lifeLost=false;ArcadeProgression.protect(p);p.transform=0;p.hurt=0;e.robotWait=null;powers.beams=[];powers.drones=[];powers.turrets=[];powers.effects=[];}
  started=true;paused=false;clear();menu.hidden=true;canvas.inert=false;audio.unlock();audio.setRunning(true);canvas.focus();save();if(entry)history.replaceState(null,'','level-eight.html');};
 $('pause-two').onclick=()=>paused?play.click():pause();$('show-shortcuts').onclick=()=>{const panel=$('shortcuts'),button=$('show-shortcuts');panel.hidden=!panel.hidden;button.textContent=panel.hidden?'Ver controles':'Ocultar controles';button.setAttribute('aria-expanded',String(!panel.hidden));};$('restart').onclick=()=>{save();leaving=true;location.assign('level-eight.html?entry=select');};
 mainMenu=ArcadeMainMenu.create({mission:8,resumeAvailable:!!saved.newYork,soundControls:document.querySelector('.sound-controls'),tutorial:ArcadeTutorial.create(store),difficulty:ArcadeDifficulty.load(store),onPlay(){play.click();},onPause(){pause();menu.hidden=true;},onSound(){audio.rest();},onSelectMission(){save();leaving=true;},onDifficulty(id){applyDifficulty(id);return ArcadeDifficulty.save(id,store);}});
 $('open-main-menu').onclick=()=>mainMenu.show();$('victory-next').onclick=()=>{save();leaving=true;location.assign(ArcadeCampaign.enterRoute(9,store,p,e,score,powers));};$('victory-menu').onclick=()=>{save();leaving=true;location.assign('base.html');};$('victory-replay').onclick=()=>{save();leaving=true;location.assign('level-eight.html?entry=select');};
 let queuedAim=null;
 function cycleWeapon(step){const a=e.inventory.owned.filter(s=>ArcadeArsenal.canEquip(p.form,s)).sort((x,y)=>x-y);if(a.length)chooseWeapon(a[(a.indexOf(e.inventory.selected)+step+a.length)%a.length]);}
 function press(code){if(paused||story?.briefingOpen())return;if(code==='Space'||code==='Enter'){if(s.intro<City.INTRO){City.skipIntro(s,p);return;}if(s.ending>=0&&!s.complete){s.ending=Math.max(s.ending,City.ENDING-.05);return;}}keys.add(code);if(locked())return;if(code==='Space')queue.add('jump');if(code==='ArrowUp'||code==='KeyW')queue.add('interact');if(code==='KeyE')queue.add('hook');if(code==='KeyF')queue.add('jet');if(code==='KeyT')switchForm();if(code==='KeyG')queue.add('power');if(code==='KeyH')cyclePower();if(code==='KeyL'&&p.form==='robot'){ArcadeRobotForm.cycle(e.inventory);save();}if(code==='KeyL')queue.add('kick');if(ArcadeArsenal.fireKeys.includes(code)){queue.add('fire');queuedAim=ArcadeArsenal.aimDirection(ArcadeArsenal.aimInput(controls()),p.facing);}if(/^Digit[0-9]$/.test(code))chooseWeapon(Number(code.slice(-1))||10);if(code==='BracketLeft'||code==='BracketRight')cycleWeapon(code==='BracketRight'?1:-1);}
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
 function interact(){if(locked())return;if(ArcadeNewYorkWorld.interact(s,p)==='street'){clear();audio.play('distant',{gain:.3});e.bullets=[];p.rope=null;p.jetpack=false;p.burrow=null;save();}}
 $('mall-interact').onclick=interact;
 // La radio sigue lo que ocurre en la ciudad; el contexto solo lleva datos sencillos.
 function narrate(dt){
  if(presentation){const once=(id,kind,...text)=>{if(staged[id])return;staged[id]=true;presentation[kind](...text);};
   if(s.intro>=.7&&s.intro<City.INTRO-1.5)once('title','title','MISIÓN 08','NUEVA YORK','La plaza del Comandante · Última firma del Consorcio');
   if(Stage&&s.ending>=Stage.CUES.cuffs+.3&&s.ending<Stage.CUES.go)once('arrest','title','CONTRATO CERRADO','NUEVA YORK LIBERADA','El Comandante sale esposado, sin su último lote');}
  if(!story)return;const b=s.boss,playing=s.intro>=City.INTRO&&s.ending<0,street=playing&&s.floor<2,plaza=s.floor===2&&s.ending<0;
  story.update({playing,floor:s.floor,x:p.x,hp:e.hp,
   traffic:street&&s.traffic.some(car=>car.warn&&Math.abs(p.x-car.center)<420),
   soldiers:street?s.enemies.filter(n=>n.hp>0&&Math.abs(n.x-p.x)<480).length:0,
   ambush:street&&!!s.ambush,drone:playing&&s.enemies.some(n=>n.kind==='drone'&&n.hp>0),truck:street&&s.enemies.some(n=>n.kind==='armored'&&n.hp>0),truckDown:street&&s.awarded.has('ny-truck'),
   policeNear:street&&s.allies.some(a=>!a.joined&&Math.abs(a.x-p.x)<420),allies:s.recruited.size,
   bossActive:plaza&&b.active&&b.stage===1&&!b.invulnerable&&b.phase!=='arrival',retreat:plaza&&!!b.invulnerable,
   titan:plaza&&b.stage===2&&b.phase!=='robotArrival',titanHalf:plaza&&b.stage===2&&b.hp>0&&b.hp<=b.maxHp/2,
   bossDown:s.ending>=(Stage?Stage.CUES.crawl-.1:1)},dt);}
 function shake(amount){if(presentation)presentation.timeline.state.shake=Math.max(presentation.timeline.state.shake,amount);}
 // Lo que suena en las escenas: el helicóptero, el metro, las sirenas y las esposas.
 function sceneSounds(introFrom,travelFrom,from){
  if(!Stage)return;const C=Stage.CUES;
  if(s.intro<City.INTRO||introFrom<City.INTRO){
   if(introFrom<Stage.HOP[1]&&s.intro>=Stage.HOP[1]&&s.intro<City.INTRO)audio.play('land',{gain:.35});
   const cut=Stage.intro(s.intro,s.x).heli;audio.loop?.('helicopter',cut.visible?cut.loud:0);
  }
  if(s.ending<0)return;const crossed=t=>from<t&&s.ending>=t;
  for(const [t,k]of [[.12,.35],[1,.6],[2.5,.7],[4,1]])if(crossed(t))shake(k);
  if(crossed(C.kneel))audio.play('land',{gain:.35});if(crossed(C.cars))audio.play('carHorn',{gain:.28,pan:-.6});
  if(crossed(C.park))audio.play('brake',{gain:.3});if(crossed(C.officers)||crossed(C.board))audio.play('door',{gain:.3});
  if(crossed(C.cuffs))audio.play('armorImpact',{gain:.35});
 }
 // En la detención, el propio jugador sigue el guion: se acerca, espera las esposas y sube a la patrulla.
 function runEnding(){
  if(!Stage)return;const h=Stage.ending(s.ending,s.exit||p,s.boss.x).hero;
  Object.assign(p,{x:h.x,y:h.y,vx:h.vx,vy:h.vy,facing:h.facing,grounded:h.grounded,ground:s.geometry.platforms[0],jetpack:false,heroFlight:false,rope:null,ladder:null,burrow:null,crouching:false,sprinting:p.form==='wolf'&&Math.abs(h.vx)>170,slide:0,claw:0,kick:0,ram:null,wolfAttack:null,jumpTurn:null,hurt:0});
  p.aim={x:p.facing,y:0};
 }
 // Ventaja secreta de este mundo (secrets.js).
 const stash=window.ArcadeSecrets?.spot({id:'m8',profile,player:p,encounter:e,notify,play:(name,o)=>audio.play(name,o),save,x:4000,y:120,touch:38,cable:[-40,72],prop:{name:'gancho',y:140}});
 const stashHere=()=>s.floor===1&&s.ending<0&&s.travel<0;
 function update(dt){ArcadeProgression.tickProtection(p,dt);ArcadeDeveloperMode.tick(p,e);const input=controls();narrate(dt);ArcadeZombieForm.tick(p,dt);for(const k of ['transform','claw','kick','healGlow'])p[k]=Math.max(0,(p[k]||0)-dt);noticeAge=Math.max(0,noticeAge-dt);
  audio.music?.follow?.(dt,p,e,{quiet:s.intro<City.INTRO||s.travel>=0,boss:s.boss.active,victory:s.ending>=0});
  // La primera vez que alguien se queda contra la valla se le dice cómo pasar.
  if(!staged.fence&&s.floor<2&&s.intro>=City.INTRO&&s.barriers.some(b=>b.hp>0&&p.grounded&&Math.abs(p.x-b.at)<36&&p.y>City.FLOOR-4)){staged.fence=true;notify('Valla policial · Salta por encima o rómpela a tiros');}
  // Se pasa al siguiente distrito con solo seguir caminando.
  queue.delete('interact');if(p.vx>20&&City.atExit(s,p))interact();
  if(s.intro>=City.INTRO&&s.travel<0&&s.ending<0){const actual=p.transform>0?{}:input;ArcadeArsenal.playerAim(p,actual,{queuedAim,turn:false});s.mode=ArcadePhysics.step(p,ArcadeArsenal.movementInput(p,actual),dt,s.geometry.platforms,{anchors:[],ladders:[]});p.crouching=!!s.mode.crouching;p.aimHeight=p.crouching?20:28;if(p.aim.x&&p.form!=='wolf'&&!p.rope)p.facing=Math.sign(p.aim.x);ArcadeSoldierAnimation.advanceWalk(p,dt);
   ArcadeNewYorkWorld.updateCamera(s,p);
   const message=ArcadeMissionCombat.update(e,p,actual,dt,s.geometry.platforms,powers,profile,{left:s.camera.x,right:s.camera.x+960,top:0,bottom:540},(source,sound)=>audio.play(sound,ArcadeSoundEvents.spatial(source,p)));if(message)notify(message);ArcadePhysics.updateIdle(p,actual,dt);
  }else if(s.ending>=0)ArcadeMissionCombat.aftermath(e,p,powers,dt,s.geometry.platforms);
  const ages=[s.intro,s.travel,s.ending],events=ArcadeNewYorkWorld.update(s,p,e,input,dt);
  if(ages[0]<City.INTRO||ages[1]>=0||s.ending>=0){
   if(s.ending>=0)runEnding();else if(s.travel>=0&&Stage){p.vx=Stage.crossing(s.travel,s.travelX-City.widths[s.travelFrom]+960).vx;p.facing=1;p.grounded=true;}
   ArcadeSoldierAnimation.advanceWalk(p,dt);sceneSounds(...ages);
  }
  if(stashHere()&&acting())stash?.update(dt,p,e);
  // El aviso de cada ataque del jefe y lo que lanza.
  soundEvents?.boss?.(s.boss?.active?s.boss:null,s.hazards,p,['armorImpact',.4]);
  indicators?.update(dt,combatView());for(const ev of events){
   if(ev.type==='streetSound'){const pos=ArcadeSoundEvents.spatial({x:ev.x,y:p.y},p);audio.play(ev.name,{...pos,gain:pos.gain*(ev.gain??1)});}
   if(ev.type==='collapseSound')audio.play(ev.name,{gain:ev.gain,pan:.12});
   if(ev.type==='trafficHorn')audio.play('carHorn',{gain:.48,pan:Math.max(-1,Math.min(1,(ev.x-p.x)/240))});if(ev.type==='phase'){notify(ev.text);save();if(ev.titan){presentation?.phase('FASE 2 · TITÁN DE ACERO','El asiento era para el lote 09');shake(.8);}}
   if(ev.type==='crack')audio.play(ev.kind==='cart'?'coverHit':'armorImpact',{gain:.3});
   if(ev.type==='shatter'){audio.play({gas:'explosion',hydrant:'splash',cart:'coverBreak'}[ev.kind],{gain:.45});if(ev.kind==='gas')shake(.35);if(ev.kind==='hydrant'&&!staged.jet){staged.jet=true;notify('Agua a presión · Súbete al chorro para llegar a las plataformas');}}
   if(ev.type==='jet')audio.play('splash',{gain:.4});if(ev.type==='crash')audio.play('explosion',{gain:.3});
   if(ev.type==='drone'){audio.play('uiMove',{gain:.4});if(!staged.drone){staged.drone=true;notify('Dron de asalto · Muévete cuando el láser se quede fijo');}}
   if(ev.type==='quake'){shake(.6);audio.play('explosion',{gain:.25});}if(ev.type==='vaultLand'){shake(1);audio.play('titanBlast',{gain:.4});}if(ev.type==='step'){shake(.16);audio.play('land',{gain:.22});}
   if(ev.type==='fury'){presentation?.phase('EL COMANDANTE PIDE APOYO','Dos drones y ninguna prisa por terminar');shake(.3);}
   if(ev.type==='ambush'){if(ev.act==='start'){notify('¡Emboscada! Aguanta aquí');audio.play('distant',{gain:.35});}if(ev.act==='wave')audio.play('door',{gain:.3});if(ev.act==='clear'){notify('Calle despejada');goAge=0;goX=p.x;audio.play('pickup',{gain:.4});save();}}
   if(ev.type==='swarm'&&s.boss.stage===2){audio.play('drone',{gain:.4});notify('El Titán suelta drones');}
   if(ev.type==='truck'){if(ev.act==='enter'){presentation?.intro('EL BLINDADO','Subjefe · Cierra la avenida hacia la plaza');audio.play('carHorn',{gain:.5,pan:.6});}if(ev.act==='ram')audio.play('brake',{gain:.4});if(ev.act==='bash'){audio.play('coverHit',{gain:.6});shake(.5);}if(ev.act==='burst'){audio.play('explosion',{gain:.4});shake(.25);}if(ev.act==='down'){presentation?.defeat('EL BLINDADO CAE','La avenida queda libre');audio.play('steelTear',{gain:.6});}}
   if(ev.type==='boss'){presentation?.intro('EL COMANDANTE','Firmó cada contrato · Quiere vivo al último');audio.play('distant',{gain:.4});}
   if(ev.type==='rage'){presentation?.phase('EL TITÁN PIERDE BLINDAJE','El Comandante ya no guarda distancia');audio.play('steelTear',{gain:.6});shake(.6);}
   if(ev.type==='points'){if(/^Estrella/.test(ev.text||''))audio.play('star',{gain:.7});score.total+=ev.amount;ArcadeProgression.credit(profile,ev.amount);notify(ev.text+' · +'+ev.amount);save();}if(ev.type==='checkpoint'){if(!ev.keepPowers){powers.beams=[];powers.drones=[];powers.turrets=[];powers.effects=[];}notify(ev.text);audio.play('pickup',{gain:.5});save();}if(ev.type==='pickup'){notify(ev.text);save();}if(ev.type==='ending'){pointer?.release();presentation?.defeat('EL TITÁN HA CAÍDO','El Comandante se queda sin su última pieza');powers.beams=[];powers.drones=[];powers.turrets=[];powers.effects=[];audio.loop('jetpack',0);audio.loop('flame',0);save();}if(ev.type==='complete')finish();}
  if(s.intro>=City.INTRO&&s.travel<0&&s.ending<0)soundEvents?.update({player:p,encounter:e,powers,dischargesHandled:true},dt);
  queue.clear();queuedAim=null;if(e.dead){p.jetpack=false;pause();return;}age+=dt;if(age>2){age=0;save();}
 }
 // Lo que los indicadores comunes necesitan saber de esta misión.
 function combatView(){const b=s.boss,plaza=s.floor===2;const van=s.enemies.find(n=>n.kind==='armored'&&n.hp>0&&n.state!=='enter');return{player:p,encounter:e,enemies:s.enemies.filter(n=>n.kind!=='armored'),bosses:van?[{unit:van,name:'Blindado del Consorcio'}]:plaza&&b.active&&!b.invulnerable&&b.phase!=='arrival'&&b.phase!=='robotArrival'?[{unit:b,name:b.stage===1?'El Comandante':'Titán de Acero'}]:[]};}
 function missionProgress(){
  if(s.intro<City.INTRO||s.ending>=0||e.dead)return null;
  // Las dos avenidas son dos tercios del camino; el Comandante y el Titán ocupan el final de la barra.
  const b=s.boss,plaza=s.floor===2,at=[0,.36,.7,1],left=1-b.hp/b.maxHp,part=plaza?b.stage===1?left*.35:.35+left*.65:Math.max(0,Math.min(1,p.x/(City.widths[s.floor]-260)));
  return{axis:'x',value:at[s.floor]+(at[s.floor+1]-at[s.floor])*part,label:['MANHATTAN','MIDTOWN','LA PLAZA'][s.floor],
   objective:plaza?!b.active?'Entra en la plaza':b.invulnerable?'El Comandante sube al Titán':b.stage===1?'Derriba al Comandante':b.rage?'Remata al Titán: perdió blindaje':'Derriba al Titán de Acero':s.travel>=0?'Cruza al siguiente distrito':s.ambush?'Resiste la emboscada':s.floor?s.enemies.some(n=>n.kind==='armored'&&n.hp>0)?'Destruye el blindado':'Llega a la plaza del Comandante':'Cruza la avenida hasta Midtown',
   marks:[1,2].map(i=>({at:at[i],icon:'flag',done:s.floor>=i})).concat({at:.64,icon:'skull',done:s.awarded.has('ny-truck')},{at:.985,icon:'skull',done:b.stage===2&&b.hp<=0})};
 }
 const acting=()=>started&&s.intro>=City.INTRO&&s.travel<0&&s.ending<0&&!e.dead;
 // Letrero de avance: al entrar en cada distrito y cuando alguien se queda parado sin saber adónde ir.
 let goAge=-1,goX=0,goFloor=-1,still=0;
 function drawGo(dt){
  if(!acting()||s.floor>1||s.ambush){goAge=-1;still=0;return;}
  if(goFloor!==s.floor){goFloor=s.floor;goAge=0;goX=p.x;}
  if(Math.abs(p.x-goX)>60){goX=p.x;still=0;}else still+=dt;if(still>7&&goAge<0)goAge=0;
  // Con una amenaza delante no se invita a avanzar.
  // Al final de cada avenida el letrero se queda puesto: basta con seguir andando.
  if(p.x>City.widths[s.floor]-1000){if(goAge<0)goAge=0;still=8;}
  if(goAge<0||City.atExit(s,p)&&s.travel>=0||s.enemies.some(n=>n.hp>0&&Math.abs(n.x-p.x)<360))return;goAge+=dt;if(goAge>4&&still<7){goAge=-1;return;}
  window.ArcadeGoSign?.draw(ctx,{word:'GO',dir:1,age:goAge,width:960,y:196});
 }
 function drawIndicators(){if(!acting())return;const v=lens();indicators?.draw(ctx,{...combatView(),camera:{x:s.camera.x+v.x,y:s.camera.y+v.y},zoom:v.zoom,pointer:pointer?.cursor||null});}
 function showIndicators(){indicators?.panels({player:p,encounter:e});indicators?.progress(missionProgress());}
 const hints={arrival:'El Comandante te espera junto al robot.',rifleWarn:'Ráfaga · Salta o sal de la línea.',rifle:'Ráfaga · Salta o sal de la línea.',grenadeWarn:'Granada · Sal de la marca.',grenade:'Granada · Sal de la marca.',slideWarn:'Barrida · Cruza toda la plaza: salta por encima.',leapWarn:'Salto · Muévete, dispara desde el aire.',leap:'Salto · Muévete, dispara desde el aire.',vaultWarn:'Se va a lanzar por el aire.',vault:'¡Sal de la sombra y salta las ondas!',slide:'Barrida · Salta por encima.',retreat:'El Comandante corre hacia el robot.',climb:'Está subiendo al robot.',cockpit:'La cabina se cierra.',robotArrival:'El Titán de Acero despierta.',gatlingWarn:'Ametralladora · Cambia de altura.',gatling:'Ametralladora · Cambia de altura.',missileWarn:'Misiles · Sal de las marcas.',missile:'Misiles · Sal de las marcas.',stompWarn:'Pisotón · Salta las ondas.',stomp:'Pisotón · Salta las ondas.',sweepWarn:'Barrido · Sal de la zona marcada.',sweep:'Barrido · Sal de la zona marcada.',recover:'Recarga: es el momento de atacar.'};
 function ui(){const cinematic=s.intro<City.INTRO||s.travel>=0||s.ending>=0;document.querySelector('.viewport').classList.toggle('road-cinematic',cinematic);hud.update(locked());dock();wheel.update(p.form,true,locked(),p.zombieUnlocked,p.formCooldown,p.robotUnlocked,p.tankUnlocked,p.fighterUnlocked,p.heroUnlocked);
  ArcadeProgression.carryStars(profile,'m8',{set:s.stars,taken:s.taken,store});$('stars-two').textContent='★ '+s.stars.size+' / 4';$('region-two').textContent=ArcadeNewYorkWorld.names[s.floor];$('route-two').max=3;$('route-two').value=s.ending>=0?3:s.floor+(s.floor===2?s.boss.stage===1?.35*(1-s.boss.hp/s.boss.maxHp):.35+.65*(1-s.boss.hp/s.boss.maxHp):p.x/ArcadeNewYorkWorld.widths[s.floor]);$('distance-two').textContent=s.floor===2?'PLAZA FINAL':'SECTOR '+(s.floor+1)+' / 3';const stairs=ArcadeNewYorkWorld.atExit(s,p);const button=$('mall-interact');button.hidden=true;$('context-two').textContent=noticeAge>0?notice:stairs?'Sigue adelante':s.ambush?'¡Emboscada! Vienen por los dos lados.':s.floor===2?s.boss.active&&hints[s.boss.phase]||'La plaza está en silencio. Alguien espera junto al robot.':s.enemies.some(n=>n.kind==='armored'&&n.hp>0)?({gunWarn:'Ametralladora · Salta o agáchate.',gun:'Ametralladora · Salta o agáchate.',mortarWarn:'Morteros · Sal de las marcas.',mortar:'Morteros · Sal de las marcas.',ramWarn:'Embestida · Salta o retrocede.',ram:'Embestida · Salta o retrocede.',rest:'Recarga: dispara ahora.'}[s.enemies.find(n=>n.kind==='armored').state]||'Un blindado cierra la avenida.'):s.traffic.some(car=>car.warn&&Math.abs(p.x-car.center)<300)?'Viene un carro · Espera la señal o salta':s.allies.some(a=>!a.joined&&a.hp>0&&Math.abs(a.x-p.x)<420)?'Un agente resiste · Llega hasta su puesto':'Avanza por la avenida →';$('state').textContent=ArcadeZombieForm.label(p.form);$('hook-status').textContent=p.form==='soldier'?(p.noHook?'':'E · TELARAÑA / ')+'F · JETPACK':'T · CAMBIAR FORMA';$('boss-hud').hidden=!s.boss.active||s.ending>=0;$('boss-title').textContent=s.boss.invulnerable?'TRANSICIÓN · ABORDANDO EL ROBOT':s.boss.stage===1?'JEFE · EL COMANDANTE':'JEFE · TITÁN DE ACERO';$('boss-value').textContent=ArcadeDamage.show(s.boss.hp)+' / '+ArcadeDamage.show(s.boss.maxHp);$('boss-fill').style.width=100*s.boss.hp/s.boss.maxHp+'%';const bar=$('boss-fill').parentElement;bar.setAttribute('aria-label',s.boss.stage===1?'Vida del Comandante':'Vida del Titán de Acero');bar.setAttribute('aria-valuemax',s.boss.maxHp);bar.setAttribute('aria-valuenow',s.boss.hp);
 }
 const paths=ArcadeNewYorkRenderer.paths;
 function loadLevel(){if(loaded)return Promise.resolve(true);if(loading)return loading;const useZombie=p.zombieUnlocked||p.form==='zombie';
    const levelArt=Object.entries(paths).filter(([key])=>useZombie||!/^zombie[A-Z]/.test(key));
    ArcadeLoading.begin(levelArt.length,loadLevel);loading=Promise.all([ArcadeAdvancedForms.load(p),(p.robotUnlocked||p.form==='robot')?ArcadeRobotForm.load():null,...levelArt.map(([id,path])=>new Promise((resolve,reject)=>{const img=new Image();img.onload=()=>{images[id]=['city','midtown','plaza'].includes(id)||path.endsWith('.webp')||id.endsWith('Actions')?img:prepareWhiteDeath(img);ArcadeLoading.step();resolve();};img.onerror=()=>reject(Error(path));img.src=path;}))]).then(()=>{
    renderer=ArcadeNewYorkRenderer.create(images);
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
    play.textContent='Entrar en Nueva York';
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
 const view=ArcadeFrameBudget.createView?.(1.75)||{limit:1,update(){},draw(c,w,h,x,y,f,d,paint){paint();}},stage=document.querySelector('.viewport'),closeUp=()=>!stage?.classList?.contains?.('road-cinematic')&&!!$('boss-hud')?.hidden&&!s.ambush&&!window.ArcadeNewYorkWar?.fighting(s);
 // Con el blindado la cámara se aparta lo justo para que quepan los dos.
 const zoomTo=view.update.bind(view);view.update=(target,dt)=>zoomTo(target===1&&window.ArcadeNewYorkWar?.fighting(s)?1.4:target,dt);

 function frame(t){ArcadeDeveloperMode.poll();ArcadeControls.poll(t);const plan=budget.plan(t,{paused,hidden:document.hidden,width:960,height:540}),dt=Math.min(.08,(t-last)/1000||0);last=t;if(loaded){if(!paused&&!window.__hold){acc+=dt*(presentation?presentation.tick(dt):1)*(window.ArcadeBalance?.pace()??1);while(acc>=1/120){update(1/120);acc-=1/120;if(paused){acc=0;break;}}}else acc=0;if(plan.render)paint(dt);story?.render(paused||s.intro<City.INTRO);if(plan.hud){ui();showIndicators();}}requestAnimationFrame(frame);}requestAnimationFrame(frame);
 // Con el mouse la cámara no se adelanta: se centra, para que la mira no la arrastre al girar.
 // Contra el Comandante a pie el encuadre se abre o se cierra para que quepan los dos.
 const duel=()=>{const b=s.boss;return s.floor===2&&s.ending<0&&s.travel<0&&b.active&&b.stage===1&&b.phase!=='climb'&&b.phase!=='cockpit'?{x:(p.x+b.x)/2-s.camera.x,zoom:Math.max(1,Math.min(1.6,960/(Math.abs(p.x-b.x)+300)))}:null;};
 function paint(dt){const both=duel();if(both)zoomTo(both.zoom,dt);else view.update(closeUp()?view.limit:1,dt);view.draw(ctx,960,540,both?both.x:p.x-s.camera.x,p.y-s.camera.y-30,both||pointer?.cursor?0:p.facing||1,dt,()=>{renderer.draw(ctx,s,p,e,powers,profile);if(stashHere())stash?.draw(ctx,-s.camera.x,-s.camera.y);});renderer.overlay?.(ctx,s,p);
  if(s.intro<City.INTRO||s.ending>=0)window.ArcadePixelCinema?.finish(ctx,{overlay:true});else window.ArcadePixelCinema?.release?.();
  presentation?.draw(ctx,960,540);drawIndicators();drawGo(dt);}
 if(window.ArcadeMissionKit&&new URLSearchParams(location.search).has('debug'))window.__game=ArcadeMissionKit.debug({ctx,images,player:p,stats:e,powers,profile,canvas,get state(){return s;},get paused(){return paused;},get renderer(){return renderer;},get view(){return view;}},{step(dt){presentation?.tick(dt);update(dt);},dead:()=>paused||e.dead,redraw(){paint(1/60);ui();showIndicators();}});
})();
