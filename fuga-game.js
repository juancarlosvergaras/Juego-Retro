(() => {
 'use strict';
 if(window.ArcadeCampaign?.guardEntry&&!ArcadeCampaign.guardEntry('fuga'))return;
 const $=id=>document.getElementById(id),canvas=$('level-two'),ctx=canvas.getContext('2d'),menu=$('level-two-menu'),play=$('play-two'),audio=ArcadeAudio.create(),host=canvas.parentElement;
 const Road=FugaRoad,Route=FugaRoute,Combat=FugaCombat,Stage=FugaStage,Lens=FugaRenderer,PAGE='fuga.html',key='cap-dollar.fuga.retry.v1';
 // Historia, puesta en escena e indicadores compartidos con las misiones 1 a 10.
 const story=ArcadeFugaStory.mount(host),presentation=window.ArcadeBossPresentation?.create(host,canvas),indicators=window.ArcadeCombatHud?.create({canvas,host,scale:1}),cabin=ArcadeVehicleHud.create({host}),scope=ArcadeVehicleHud.createScope();
 const store=ArcadeDeveloperMode.storage(localStorage),entry=new URLSearchParams(location.search).get('entry'),fresh=entry==='select';
 let saved={};try{if(fresh)store.removeItem(key);else saved=JSON.parse(store.getItem(key)||'{}')||{};}catch{}
 const profile=ArcadeProgression.load(store),resumed=!!saved.stage||!!saved.ending;
 let difficulty=ArcadeDifficulty.get(ArcadeDifficulty.load(store));
 const scale=()=>({health:difficulty.health,boss:difficulty.bossHealth??difficulty.health});
 let s=Road.resume(saved,scale()),lifeScore=Math.max(Number(saved.lifeScore)||0,s.score);
 // El cazador va al volante: su cuerpo solo se ve en la llegada y en el final.
 const e=ArcadeMissionCombat.create({owned:[1,4],selected:4,ammo:{4:60}}),p=ArcadePhysics.createPlayer(),powers=ArcadePowers.create();ArcadeProgression.apply(profile,p,e,true);Object.assign(p,{form:'soldier',facing:1,grounded:true,jetpack:false});
 let paused=true,started=false,loaded=false,loading=null,renderer,troupe,last=0,acc=0,age=0,notice='',noticeAge=0,mainMenu=null,leaving=false,pointer=null,briefed=false;
 let scene=null,sceneTime=0,from=null,script=null,slow=0,prizeSaved=false;
 const art={},kitArt={},keys=new Set(),queue=new Set(),firePointers=new Set(),staged={};
 const opening=()=>scene==='intro',ending=()=>scene==='ending',over=()=>s.mode==='wrecked'||s.mode==='escaped',locked=()=>paused||!!scene||s.mode!=='race',points=s=>Math.round(s.score);
 // Dificultad, balance y mejoras permanentes llegan juntas a las reglas, también a media carrera.
 function tuneUp(id=difficulty.id){difficulty=ArcadeDifficulty.get(id);const v=scale();Combat.rescale(s,v.health,v.boss);s.kit=ArcadeProgression.vehicle(profile);s.difficulty=difficulty.damage;s.protection=1.6*difficulty.grace/1.2;}
 tuneUp();window.ArcadeBalance?.subscribe(()=>tuneUp(ArcadeDifficulty.load(store)));window.__arcadeSlot=()=>null;
 let mark=s.stage?{...saved}:{version:1,stage:0,time:0,wrecks:0,score:0,gap:300};
 function save(){if(leaving||!started)return;try{ArcadeProgression.save(profile,store);store.setItem(key,JSON.stringify({...mark,lifeScore,dead:over(),respawnProtection:s.respawnProtection||0,...(ending()||s.mode==='caught'?{ending:true,finalScore:points(s),finalTime:s.time,finalKills:s.kills,finalZ:s.z}:{})}));}catch{notify('El navegador no ha podido guardar esta meta.');}}
 function notify(text,time=3){notice=text;noticeAge=time;}
 // Las metas y la llegada pagan una sola vez por perfil.
 function reward(id,amount){const prize='cap-dollar.fuga.prize.'+id;try{if(store.getItem(prize))return;ArcadeProgression.credit(profile,amount,{difficulty:difficulty.id});if(ArcadeProgression.save(profile,store))store.setItem(prize,'1');}catch{}}
 function savePrize(){if(!profile.owned.includes('cloak')){profile.owned.push('cloak');profile.equipped='cloak';}return ArcadeProgression.save(profile,store);}
 function mirror(){e.hp=Math.max(0,s.hp);e.maxHp=100;e.dead=over();p.respawnProtection=s.respawnProtection||0;}
 const hud=ArcadeMissionHud.create({player:p,encounter:e,profile,powers,canvas,audio,score:()=>points(s),onSelect(){},onPower(){},onCycle(){},onPersist(){ArcadeProgression.save(profile,store);tuneUp();}});
 function clear(){keys.clear();queue.clear();firePointers.clear();}
 function overlay(title,text,action){pointer?.release();paused=true;clear();audio.setRunning(false);menu.hidden=false;canvas.inert=true;$('pause-options').hidden=false;$('level-two-title').textContent=title;$('level-two-message').textContent=text;play.textContent=action;}
 function pause(){if(!loaded||$('mission-results')?.hidden===false)return;const down=over();if(!down)save();
  const back=mark.stage?'Vuelves a la meta '+mark.stage+' con el coche reparado.':'Vuelves a la salida con el coche reparado.';
  overlay(!down?'Partida en pausa':s.mode==='escaped'?'El coupé llegó al muelle':'El coche no resistió',!down?'La persecución queda detenida mientras consultas el menú.':(s.mode==='escaped'?'Guarda nitro para las rectas y no pierdas de vista la distancia. ':s.impacts.at(-1)?'Último impacto: '+s.impacts.at(-1).kind.toLowerCase()+'. ':'')+back,down?'Volver al CHECK POINT':'Continuar');
  if(down)ArcadeProgression.showGameOver(document,profile);play.focus();}
 function leave(url){leaving=true;try{store.removeItem(key);}catch{}location.assign(url);}
 function results(){
  scene=null;paused=true;clear();pointer?.release();canvas.inert=true;audio.loop('jeep',0);audio.loop('helicopter',0);
  if(!prizeSaved&&!(prizeSaved=savePrize())){overlay('Premio pendiente','El navegador bloqueó el guardado de la Invisibilidad. Puedes volver a intentarlo.','Guardar premio');play.focus();return;}
  save();audio.setRunning(false);
  ArcadeMissionResults.show({kicker:'ESPECIAL 02 · MISIÓN COMPLETADA',title:'La página que faltaba',
   stats:[['Puntos',points(s).toLocaleString('es-CO')],['Vehículos del Consorcio',String(s.kills)],['Tiempo de persecución',ArcadeMissionKit.clock(s.time)],['Distancia',(Math.min(s.z,Road.finish)/1000).toFixed(1).replace('.',',')+' km'],['Poder recuperado','Invisibilidad']],
   epilogue:'Cap guarda la página en blanco. El Notario declara esa misma noche, con nombre y apellido. En la campaña, equipa Invisibilidad y pulsa G: durante seis segundos nadie te ve y las balas te atraviesan.',
   next:{label:'Volver al mapa',run:()=>leave('index.html?menu=levels')},retry:{label:'Repetir el especial',run:()=>leave(PAGE+'?entry=select')}});
 }
 function begin(id){scene=id;sceneTime=0;clear();pointer?.release();presentation?.reset();indicators?.reset();if(id==='ending')from=Stage.beginEnding(s);}
 function endScene(){
  if(opening()){scene=null;script=null;Stage.handOver(s);notify('Alcanza al coupé antes de Puerto Medianoche');save();}
  else if(ending()){sceneTime=Stage.cues(from).end;script=Stage.applyEnding(s,sceneTime,from);troupe.ending(s,script);results();}
 }
 // Tras caer o al volver del menú, la carrera sale de la última meta, con la escolta en marcha.
 function revive(){s=Road.resume(mark,scale());if(!mark.stage)Stage.handOver(s);tuneUp();ArcadeProgression.protect(s);presentation?.reset();indicators?.reset();scope.reset();slow=0;for(const id of Object.keys(staged))delete staged[id];}
 play.onclick=()=>{if(!loaded||story.briefingOpen())return;audio.unlock();
  if(s.mode==='caught'&&started&&!scene){results();return;}
  if(ArcadeProgression.restartLives(profile,store,key)){leaving=true;location.assign(PAGE+'?entry=select');return;}
  if(saved.ending&&!started){
   // Se cerró la página durante el final: se retoma en el muelle, con el coupé recién caído.
   const z=Math.max(19500,Math.min(23400,Number(saved.finalZ)||21500));Object.assign(s,{mode:'caught',z,x:0,speed:70,stage:4,score:Number(saved.finalScore)||s.score,time:Number(saved.finalTime)||s.time,kills:Number(saved.finalKills)||0});Object.assign(s.boss,{z:z+28,x:1,speed:62});prizeSaved=savePrize();started=true;begin('ending');}
  else if(over()||saved.dead&&!started)revive();
  // Una partida nueva abre con el informe animado; reanudar o volver de la pausa va directo a la carretera.
  else if(!started&&!s.stage&&!briefed){briefed=true;story.reset();menu.hidden=true;story.briefing(()=>{begin('intro');play.click();});return;}
  else if(!started&&s.stage){ArcadeProgression.protect(s,saved.respawnProtection||0);story.radio.prime(facts());notify('Meta '+s.stage+' · '+Route.sectors[s.stage].name);}
  saved.dead=false;saved.ending=false;started=true;paused=false;clear();menu.hidden=true;canvas.inert=false;audio.setRunning(true);canvas.focus({preventScroll:true});if(!scene)save();if(entry)history.replaceState(null,'',PAGE);};
 $('pause-two').onclick=()=>paused?play.click():pause();$('show-shortcuts').onclick=()=>{const panel=$('shortcuts'),button=$('show-shortcuts');panel.hidden=!panel.hidden;button.textContent=panel.hidden?'Ver controles':'Ocultar controles';button.setAttribute('aria-expanded',String(!panel.hidden));};$('restart').onclick=()=>leave(PAGE+'?entry=select');
 mainMenu=ArcadeMainMenu.create({mission:'fuga',resumeAvailable:resumed,soundControls:document.querySelector('.sound-controls'),tutorial:ArcadeTutorial.create(store),difficulty:ArcadeDifficulty.load(store),onPlay(){play.click();},onPause(){pause();menu.hidden=true;},onSound(){audio.setRunning(false);},onSelectMission(){save();leaving=true;},onDifficulty(id){tuneUp(id);return ArcadeDifficulty.save(id,store);},
  onShop(place){ArcadeShopUI.special(place,profile,store,()=>{tuneUp();});return true;}});
 $('open-main-menu').onclick=()=>mainMenu.show();
 // ── Órdenes: el mismo idioma de teclas, mando y pantalla táctil que en las demás misiones ──
 const touching=()=>!!window.ArcadeMobile?.active||document.documentElement.classList.contains('mobile-play'),padded=()=>[...(navigator.getGamepads?.()||[])].some(Boolean),missiles=['KeyE','KeyK','KeyL'],slides=['KeyF','KeyQ','KeyC'];
 // En el móvil la palanca al borde significa «correr»: allí se derrapa con su propio botón.
 const shift=()=>(!touching()||padded())&&(keys.has('ShiftLeft')||keys.has('ShiftRight')),sliding=()=>shift()||slides.some(k=>keys.has(k));
 function press(code){if(paused||story.briefingOpen())return;
  if(scene){if(code==='Space'||code==='Enter')endScene();return;}
  const before=sliding();keys.add(code);if(locked())return;
  if(missiles.includes(code))queue.add('missile');else if(ArcadeArsenal.fireKeys.includes(code))queue.add('fire');
  if(!before&&sliding())queue.add('drift');}
 window.addEventListener('keydown',ev=>{if(mainMenu.isOpen()||window.ArcadeMissionResults?.isOpen?.()||story.briefingOpen())return;const code=ArcadeArsenal.controlCode(ev);if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Space',...ArcadeArsenal.fireKeys].includes(code))ev.preventDefault();if(code==='Escape'||code==='KeyP'){paused?play.click():pause();return;}if(!ev.repeat)press(code);});
 window.addEventListener('keyup',ev=>{keys.delete(ArcadeArsenal.controlCode(ev));keys.delete(ev.code);});
 for(const b of document.querySelectorAll('[data-key]')){b.addEventListener('pointerdown',ev=>{ev.preventDefault();b.setPointerCapture(ev.pointerId);press(b.dataset.key);});for(const kind of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(kind,()=>keys.delete(b.dataset.key));}
 // Mouse: el clic izquierdo dispara hacia el puntero y el derecho lanza el misil cuando el blanco está fijado.
 const playable=()=>loaded&&!locked()&&!mainMenu?.isOpen();
 pointer=window.ArcadeMouseAim?.bind(canvas,{enabled:playable,settings:()=>window.ArcadeControls?.pointer?.()||{aim:'free'},toWorld:at=>at,
  onPrimary(ev){ev.preventDefault?.();canvas.focus({preventScroll:true});canvas.setPointerCapture?.(ev.pointerId);firePointers.add('mouse');queue.add('fire');},
  onRelease:()=>firePointers.clear(),onSecondary(down){if(down&&playable())press('KeyE');else keys.delete('KeyE');},onWheel(){},onMiddle(){if(playable())queue.add('drift');}})||null;
 window.addEventListener('blur',()=>{if(!paused&&!window.__keepRunning)pause();});document.addEventListener('visibilitychange',()=>{if(document.hidden&&!paused&&!window.__keepRunning)pause();});window.addEventListener('pagehide',()=>{if(!over())save();});
 function orders(){
  if(locked()){firePointers.clear();return{};}
  const input=ArcadeControls.decorate({left:keys.has('KeyA')||keys.has('ArrowLeft'),right:keys.has('KeyD')||keys.has('ArrowRight'),up:keys.has('KeyW')||keys.has('ArrowUp'),down:keys.has('KeyS')||keys.has('ArrowDown'),...ArcadeArsenal.triggerInput(keys,firePointers.size>0,queue.has('fire'))});
  const cursor=pointer?.cursor,stick=input.aimVector,at=cursor||(stick?{x:480+stick.x*430,y:300+stick.y*190}:null);
  const result={left:input.left,right:input.right,gas:true,brake:input.down||keys.has('KeyG'),boost:keys.has('Space'),drift:sliding(),driftTap:queue.has('drift'),fire:input.fire,special:queue.has('missile')||missiles.some(k=>keys.has(k)),aim:at?Lens.aim(s,at.x,at.y):null};
  queue.clear();return result;
 }
 // ── Sucesos: sonido, avisos y puesta en escena ──
 const sounds={gun:['rifle',.16],rocket:['rocket',.5],shot:['turret',.2],wreck:['explosion',.42],blast:['explosion',.5],hurt:['coverHit',.5],bump:['armorImpact',.5],barrier:['debris',.45],scrape:['steelTear',.16],ramp:['jump',.5],landing:['armorImpact',.45],crush:['steelTear',.5],minigun:['turret',.6],strafe:['critical',.35],brakeLights:['brake',.5],drift:['brake',.4],grenade:['grenade',.4],barrel:['door',.34],mine:['grenade',.3],slide:['distant',.42],land:['armorImpact',.5],checkpoint:['pickup',.55],repair:['heal',.5],phase:['steelTear',.6],tanker:['carHorn',.5],tankerDown:['titanBlast',.7],go:['missionStart',.4],civil:['uiDeny',.4],bossDown:['titanBlast',.7],duel:['brake',.5],chase:['carHorn',.45]};
 const said={repair:'Reparación recogida',crush:'¡Aplastado! Caer sobre un coche lo destroza',strafe:'¡Ráfaga desde el aire! Sal de la franja roja',brakeLights:'¡Va a frenar en seco! Cambia de carril',heliGone:'El Tábano se aleja sobre el mar',grenade:'¡Granada en la calzada! Sal del círculo',slide:'¡Desprendimiento! Aléjate de la marca roja',tankerGone:'La cisterna se aleja por la salida del puerto',chase:'¡Pierde velocidad! Alcánzalo con el nitro',civil:'Los coches claros son vecinos: no les dispares'};
 const clampGain=v=>Math.max(0,Math.min(1,v/60));
 function shake(amount){if(presentation)presentation.timeline.state.shake=Math.max(presentation.timeline.state.shake,amount);}
 function react(id){
  if(sounds[id]){const [name,gain]=sounds[id];audio.play(name,{gain});}if(said[id])notify(said[id]);
  if(id==='checkpoint'){mark=Road.checkpoint(s);reward(s.stage,350);notify('Meta '+s.stage+' · '+Route.sectors[s.stage].name+' · Coche reparado y nitro lleno');save();}
  if(id==='tanker')presentation?.intro('LA CISTERNA','Suelta bidones · Quémale la cuba antes del túnel');
  if(id==='heli')presentation?.intro(s.heli?.raid?'EL TÁBANO VUELVE':'EL TÁBANO','Apunta arriba · Sal de las franjas rojas y usa el misil');
  if(id==='heliDown'){presentation?.defeat('TÁBANO DERRIBADO',s.z>19000?'La ronda queda despejada':'El viaducto queda despejado');shake(.8);slow=.5;}
  if(id==='tankerDown'){presentation?.defeat('CISTERNA DESTRUIDA','El paso de la ronda queda abierto');shake(.8);slow=.5;}
  if(id==='duel')presentation?.intro('EL COUPÉ NEGRO','El Notario · Tres fases: minas, camuflaje y fuego');
  if(id==='phase'){presentation?.phase(s.phase===2?'CAMUFLAJE ACTIVO':'MÓDULO QUEMADO',s.phase===2?'Sigue el polvo de sus ruedas y dispara cuando reaparezca':'Deja un rastro de fuego: cambia de carril y remátalo');shake(.5);}
  if(id==='bossDown'){slow=.9;shake(.9);}
 }
 const facts=()=>Object.assign(Object.create(s),{scene,talk:script?.talk??-9});
 const introCues=[[Stage.PASS-1.1,'jeep',.35],[Stage.PASS-.1,'rocket',.4],[Stage.HOP[0],'jump',.35],[Stage.HOP[1],'door',.4],[Stage.IGNITE,'jeep',.5],[Stage.GO+.05,'brake',.45]];
 function endingCues(){const q=Stage.cues(from);return[[.1,'brake',.6],[from.boss.rest*.55,'steelTear',.5],[q.out,'door',.45],[q.offer,'pickup',.3],[q.lift,'plasma',.4],[q.cloak,'orbital',.35],[q.back,'plasma',.25]];}
 function direct(dt){
  const before=sceneTime;sceneTime+=dt;for(const [at,name,gain]of opening()?introCues:endingCues())if(before<at&&sceneTime>=at)audio.play(name,{gain});
  if(opening()){
   script=Stage.applyIntro(s,sceneTime,dt);troupe.intro(s,script);if(before<Stage.PASS&&sceneTime>=Stage.PASS)shake(.22);
  }else{
   const q=Stage.cues(from);script=Stage.applyEnding(s,sceneTime,from,dt);troupe.ending(s,script);
   audio.loop('helicopter',.16*Math.min(1,Math.max(0,sceneTime-q.vega)/3)*(1-script.dark),0,1);
  }
  const hero=script.hero;Object.assign(p,{vx:hero.vx,vy:hero.vy,grounded:hero.grounded,facing:hero.facing});ArcadeSoldierAnimation.advanceWalk(p,dt);
  if(script.done)endScene();
 }
 // Ventaja secreta de este mundo (secrets.js): en el arcén, pegado a la roca y lejos de cualquier carril.
 const VERGE={z:11830,x:5.62,h:.9},stash=window.ArcadeSecrets?.hold({id:'fuga',profile,player:p,encounter:e,notify,play:(name,o)=>audio.play(name,o),save,retune:()=>tuneUp()});
 const crate={...VERGE,draw(c,at){const k=Math.min(1.5,at.k/62);if(k<.06)return;ArcadeSecrets.hide(c,'cofre',at.x,at.y,{scale:k});stash.draw(c,at.x,at.y-at.k*1.15,Math.max(12,46*k));}};
 function update(dt){
  ArcadeDeveloperMode.tick(p,e);const dev=ArcadeDeveloperMode.options?.();s.god=!!dev?.god;if(dev?.resources&&!scene){s.nitro=1;s.rocket=Math.min(s.rocket,.6);}noticeAge=Math.max(0,noticeAge-dt);
  const near=s.cars.some(n=>!n.crash&&!Combat.models[n.kind].civil&&Math.abs(n.z-s.z)<75);
  audio.music?.follow?.(dt,null,null,{quiet:opening(),boss:(s.duel||!!s.tanker||!!s.heli)&&!scene,victory:ending(),pressure:!scene&&(s.boost||near||s.shots.length>0)});
  if(scene)direct(dt);
  else{
   ArcadeProgression.tickProtection(s,dt);Road.update(s,orders(),dt);if(stash){s.extras=stash.gone?[]:[crate];stash.step(dt,Math.hypot((s.x-VERGE.x)*2.6,Math.max(0,Math.abs(s.z-VERGE.z)-3)),2.4,150);}for(const id of s.events)react(id);
   if(s.score>lifeScore){ArcadeProgression.addLifePoints(profile,s.score-lifeScore);lifeScore=s.score;}
   mirror();indicators?.update(dt,combatView());
   if(over()){s.lifeLost=false;ArcadeProgression.loseLife(profile,s,key);audio.loop('jeep',0);save();pause();return;}
   if(s.mode==='caught'){
    presentation?.defeat('COUPÉ DETENIDO','Puerto Medianoche');reward('finish',1000);prizeSaved=savePrize();ArcadeCampaign.markCompleted?.(store,'fuga');save();begin('ending');}
  }
  // El motor canta con la velocidad; en los túneles suena más cerca.
  const run=opening()&&sceneTime<Stage.IGNITE?0:.12+.13*Math.min(1,s.speed/80)+.08*Route.cover(s.z);audio.loop('jeep',ending()&&s.speed<1?0:run,0,.75+s.speed*.019);
  if(!ending())audio.loop('helicopter',s.heli&&!scene?.16*clampGain(90-(s.heli.z-s.z)):0,0,1.1);
  story.update(facts(),dt);slow=Math.max(0,slow-dt/.45);age+=dt;if(age>4){age=0;if(!scene&&s.mode==='race')ArcadeProgression.save(profile,store);}
 }
 // ── Lo que los indicadores comunes necesitan saber: los coches, en la pantalla ──
 const pilot={x:480,y:400,form:'jet',grounded:true,vx:0},hull={hp:100,maxHp:100,shotSerial:0,cooldown:0,weaponAction:{duration:2.6}};
 function combatView(){
  const cam=Lens.lens(s),W=canvas.width,H=canvas.height,at=cam.project(s.z,s.x),spot=n=>{const d=n.z-cam.z+9;if(d<4)return null;const v=cam.project(n.z,n.x,n.h||0);return{x:v.x,y:v.y,scale:v.k,depth:d};};
  pilot.x=at.x;pilot.y=at.y;const hit=s.impacts.at(-1);pilot.hitDirection=hit&&s.time-hit.at<.25?-hit.side:0;
  hull.hp=s.hp;hull.shotSerial=s.shotSerial;hull.cooldown=s.rocket;
  const units=[...s.cars.filter(n=>!Combat.models[n.kind].civil&&n.z-s.z<125&&n.z-s.z>-24),...(s.duel?[s.boss]:[])];
  for(const n of units){const m=Combat.models[n.kind];n.type=n.kind==='turret'?'gunCar':n.kind;n.size??={w:m.w,h:m.h};n.side=n.x>=s.x?.4:-.4;}
  const list=scope.read(units,spot,W,H),chief=list.find(v=>['boss','tanker','heli'].includes(v.source.kind));
  return{player:pilot,encounter:hull,foot:46,ownFx:true,matter:'metal',enemies:list.filter(v=>v!==chief),bosses:chief?[{unit:chief,name:{boss:'El coupé negro',heli:'El Tábano'}[chief.source.kind]||'Cisterna'}]:[]};
 }
 const active=()=>started&&!scene&&s.mode==='race';
 // Blanco fijado por el misil: cuatro esquinas que se cierran hasta que la mira se vuelve dorada.
 function drawLock(){
  const n=s.locked!=null&&[...s.cars,s.boss].find(n=>n.id===s.locked&&!n.crash);if(!n||s.rocket>0)return;
  const m=Combat.models[n.kind],v=Lens.lens(s).project(n.z,n.x,(n.h||0)+m.h*.5),r=Math.max(13,v.k*m.w*.6)*(1.9-.9*s.lockTime),ready=s.lockTime>=1,l=Math.max(5,r*.32);
  ctx.save();ctx.lineWidth=2;ctx.strokeStyle=ready?'#ffd15c':'#d8e6ee';ctx.globalAlpha=ready?1:.35+.5*s.lockTime;ctx.beginPath();
  for(const a of [-1,1])for(const b of [-1,1]){const x=Math.round(v.x+a*r),y=Math.round(v.y+b*r*.78);ctx.moveTo(x-a*l,y);ctx.lineTo(x,y);ctx.lineTo(x,y-b*l);}ctx.stroke();ctx.restore();
 }
 // Distancia al fugitivo sobre la ruta, mientras no es un blanco.
 function drawRunner(){
  if(s.duel||s.boss.down)return;const v=Lens.lens(s).project(s.boss.z,s.boss.x,2.2),gap=s.boss.z-s.z,far=gap>420,x=Math.max(60,Math.min(900,v.x)),y=Math.round(Math.max(74,Math.min(330,v.y))-8);
  ctx.save();ctx.textAlign='center';ctx.font='bold 11px Consolas,monospace';ctx.lineWidth=3;ctx.strokeStyle='#0b1420';ctx.fillStyle=far&&Math.sin(s.age*8)>0?'#ff7a5c':'#ffd77a';const text=Math.round(gap)+' m';ctx.strokeText(text,x,y-9);ctx.fillText(text,x,y-9);ctx.beginPath();ctx.moveTo(x-6,y-5);ctx.lineTo(x+6,y-5);ctx.lineTo(x,y+2);ctx.closePath();ctx.stroke();ctx.fill();ctx.restore();
 }
 function drawIndicators(){if(!active())return;drawRunner();drawLock();indicators?.draw(ctx,{...combatView(),camera:{x:0,y:0},zoom:1,pointer:pointer?.cursor||null});}
 function missionProgress(){if(!active())return null;const zone=Route.zoneAt(s.z),gap=s.boss.z-s.z,F=Road.finish;
  return{axis:'x',value:s.z/F,label:Route.sectors[zone].name.toUpperCase()+' · '+((F-Math.min(F,s.z))/1000).toFixed(1).replace('.',',')+' KM AL PUERTO',
   objective:s.duel?s.phase===2&&s.boss.cloak>.5?'Busca al coupé por su polvo':'Detén el coupé negro':s.heli?'Derriba al Tábano':s.tanker?'Destruye la cisterna':gap>420?'¡Se aleja! Usa el nitro':'Persigue al coupé hasta el puerto',
   marks:[...Road.gates.map((z,i)=>({at:z/F,icon:'flag',done:s.stage>i})),{at:6500/F,icon:'skull',done:s.heliDone&&!s.heli},{at:15800/F,icon:'skull',done:s.tankerDone&&!s.tanker},{at:21000/F,icon:'skull',done:s.heliBack&&!s.heli},{at:.985,icon:'skull',done:false}]};}
 function context(){
  const phone=touching();if(noticeAge>0)return notice;
  if(s.hp<=30)return'Carrocería baja · Recoge las cajas de reparación de la calzada';
  if(s.duel)return s.phase===1?'Minas · Siempre queda un carril libre':s.phase===2?'Camuflaje · El polvo de las ruedas lo delata':'Rastro de fuego · Cambia de carril';
  if(s.heli)return phone?'Apunta al helicóptero · Sal de la franja roja':'Apunta arriba con el mouse · Sal de la franja roja antes de la ráfaga';
  if(!s.jumps&&FugaTabano.ramps.some(r=>r.z>s.z&&r.z-s.z<170))return'Rampa · Por el aire no te alcanza nada, y al caer aplastas coches';
  if(s.tanker)return'Dispara a los bidones antes de que lleguen';
  if(s.z<900)return phone?'El coche acelera solo · Mueve la palanca para cambiar de carril':'El coche acelera solo · A y D cambian de carril · Clic dispara';
  if(s.z<2200)return phone?'Misil cuando la mira se vuelva dorada':'Clic derecho lanza el misil cuando la mira se vuelve dorada';
  if(s.boss.z-s.z>420)return phone?'Se aleja · Nitro':'Se aleja · Espacio activa el nitro';
  return Math.abs(Road.curvature(s.z+60))>.0011?phone?'Curva · Derrape':'Curva · Shift derrapa':'Esquiva las vallas y no pierdas al coupé';
 }
 function bossBar(){const b=s.heli||s.tanker||(s.duel?s.boss:null),bar=$('boss-fill').parentElement;$('boss-hud').hidden=!b||!!scene||b.hp<=0;if(!b)return;const last=b===s.boss,name=last?'EL COUPÉ NEGRO':b===s.heli?'EL TÁBANO':'LA CISTERNA',max=Math.ceil(b.maxHp),hp=Math.max(0,Math.ceil(b.hp));
  $('boss-title').textContent=(last?'JEFE FINAL · FASE '+Math.max(1,s.phase)+' / 3 · ':'JEFE DE ZONA · ')+name;$('boss-value').textContent=hp+' / '+max;$('boss-fill').style.width=100*Math.max(0,b.hp)/b.maxHp+'%';bar.setAttribute('aria-label','Vida: '+name.toLowerCase());bar.setAttribute('aria-valuemax',max);bar.setAttribute('aria-valuenow',hp);}
 const back=action=>()=>{if(playable())action();canvas.focus({preventScroll:true});};
 function cabinView(){
  const wait=Math.max(0,s.rocket),ready=wait<=0,fixed=ready&&s.lockTime>=1,full=2.6*(window.ArcadeBalance?.get('vehicles.torpedo')??1),speed=Math.round(s.speed*2.3),state=!ready?wait.toFixed(1).replace('.',',')+' s':fixed?'FIJADO':'Busca blanco',slide=s.driftSide!==0,gap=Math.max(0,Math.round(s.boss.z-s.z));
  p.cockpit={fire:'Cañones',jump:'Nitro',hook:ready?'Misil':'Misil '+Math.ceil(wait)+' s',jet:'Derrape',power:'Freno',weapon:'Cañones · ∞',status:'Misil: '+state.toLowerCase(),gauge:'Nitro '+Math.round(s.nitro*100)+'%',aux:speed+' km/h',hull:Math.ceil(s.hp),stick:'CAMBIAR DE CARRIL'};
  return{label:'CARROCERÍA',hull:Math.max(0,s.hp),max:100,weapon:'Cañones del capó',unit:'FUEGO CONTINUO',gauge:{label:'NITRO',value:s.nitro},aux:{label:'MISIL',ready,left:wait,text:fixed?'FIJADO':undefined},status:speed+' km/h · Coupé a '+gap+' m · Mejoras del coche en la tienda (ESC)',
   slots:[{id:'gun',key:'CLIC',icon:'bullet',name:'Cañones',status:'∞',ratio:1,active:s.gun>.04},{id:'missile',key:'E',icon:'rocket',name:'Misil guiado',status:state,ratio:ready?s.lockTime:1-wait/full,active:fixed,onUse:back(()=>queue.add('missile'))},{id:'turbo',key:'ESP',icon:'fuel',name:'Nitro',status:s.boost?'Activo':Math.round(s.nitro*100)+' %',ratio:s.nitro,active:s.boost},{id:'drift',key:'⇧',icon:'spin',name:'Derrape',status:slide?'Activo':'En curva',ratio:1,active:slide,onUse:back(()=>queue.add('drift'))}]};
 }
 function ui(){
  host.classList.toggle('road-cinematic',!!scene);mirror();hud.update(locked());cabin.update(cabinView());const info=missionProgress(),zone=Route.zoneAt(s.z);
  $('stars-two').textContent=points(s).toLocaleString('es-CO')+' puntos · '+s.kills+(s.kills===1?' baja':' bajas');$('region-two').textContent=opening()?'Mirador de Bahía Cobalto':ending()?'Puerto Medianoche · Detención':Route.sectors[zone].name;
  $('route-two').value=info?info.value*100:ending()?100:0;$('distance-two').textContent=Math.round(s.speed*2.3)+' KM/H';
  $('context-two').textContent=context();$('state').textContent='Persecución';$('hook-status').textContent='CLIC DERECHO · MISIL / ESPACIO · NITRO / SHIFT · DERRAPE';bossBar();
 }
 function showIndicators(){indicators?.panels({player:pilot,encounter:hull});indicators?.progress(missionProgress());}
 // El cazador en pie junto al coche: el mismo dibujo que en las demás misiones.
 function drawPilot(c,pose){
  // En las escenas sin peligro Cap va con el arma guardada: anda, escucha y mira.
  const calm=window.ArcadeStoryScenes?.tools?.calm;
  if(pose.calm&&calm&&p.form==='soldier'&&ArcadeStoryScenes.images.soldier){calm(c,0,0,46,pose.time||0,{},pose.walk!=null?{walk:pose.walk}:{look:pose.look});return;}
  ArcadeOilArt.player(c,{p:{...p,...pose,x:0,y:0,aim:{x:pose.facing||1,y:0},transform:0},gear:{e},crouch:false},kitArt,{grace:0});}
 function image(id,path){return new Promise((resolve,reject)=>{const img=new Image();img.onload=()=>{art[id]=img;ArcadeLoading.step();resolve();};img.onerror=()=>reject(Error(path));img.src=path;});}
 function loadLevel(){if(loaded)return Promise.resolve(true);if(loading)return loading;
  const sheets=[...Object.entries(Lens.paths),...Object.entries(Stage.paths)];ArcadeLoading.begin(sheets.length+ArcadeRigInterface.list(p).length,loadLevel);window.ArcadeGrenades?.load?.();
  loading=Promise.all([ArcadeRigInterface.load(kitArt,p,()=>ArcadeLoading.step()),...sheets.map(([id,path])=>image(id,path))]).then(()=>{
   canvas.width=960;canvas.height=540;renderer=Lens.create(ctx,art);troupe=Stage.cast(art,drawPilot);window.ArcadeFugaScenes?.prepare(art,drawPilot);warm();loaded=true;play.disabled=false;play.textContent='Arrancar';ArcadeLoading.finish();mainMenu.ready({autoPlay:!!entry});ui();return true;
  }).catch(error=>{console.error(error);loading=null;ArcadeLoading.fail();mainMenu.fail();return false;});return loading;}
 // La primera vez que se pinta una hoja grande cuesta un tirón: se hace durante la carga.
 function warm(){ctx.save();ctx.globalAlpha=.004;for(const img of [...Object.values(art),...Object.values(kitArt)])if(img?.width)ctx.drawImage(img,0,0,img.width,img.height,0,0,96,96);ctx.restore();renderer.draw(s);}
 mainMenu.defer(loadLevel);if(entry)loadLevel();const budget=ArcadeFrameBudget.create();
 function frame(t){ArcadeDeveloperMode.poll();ArcadeControls.poll(t);const plan=budget.plan(t,{paused,hidden:document.hidden,width:960,height:540}),dt=Math.min(.08,(t-last)/1000||0);last=t;
  if(loaded){if(!paused&&!window.__hold){acc+=dt*(slow>0?.4:1)*(presentation?presentation.tick(dt):1)*(window.ArcadeBalance?.pace()??1);while(acc>=1/120){update(1/120);acc-=1/120;if(paused){acc=0;break;}}}else acc=0;
   if(plan.render)paint();story.render(paused||opening());if(plan.hud){ui();showIndicators();}}
  requestAnimationFrame(frame);}
 requestAnimationFrame(frame);
 function bars(){if(!script||!scene)return;ctx.save();ctx.setTransform(1,0,0,1,0,0);if(script.dark>0){ctx.fillStyle='rgba(6,5,16,'+script.dark+')';ctx.fillRect(0,0,960,540);}const h=Math.round((ending()?26:46)*script.bars);ctx.fillStyle='#05080d';ctx.fillRect(0,0,960,h);ctx.fillRect(0,540-h,960,h);if(script.hint&&script.bars>.9){ctx.fillStyle='#9fb4c4';ctx.font='10px monospace';ctx.textAlign='center';ctx.fillText('Espacio · Saltar la escena',480,540-h/2+3);}ctx.restore();}
 function paint(){renderer.draw(s,{ui:!scene});bars();if(scene)window.ArcadePixelCinema?.finish(ctx,{overlay:true});else window.ArcadePixelCinema?.release?.();presentation?.draw(ctx,960,540);drawIndicators();}
 if(new URLSearchParams(location.search).has('debug'))window.__game=ArcadeMissionKit.debug({ctx,art,player:p,stats:e,profile,canvas,press,queue,keys,begin,endScene,revive,get state(){return s;},set state(v){s=v;tuneUp();},get mark(){return mark;},set mark(v){mark=v;},get scene(){return scene;},set scene(v){scene=v;},get sceneTime(){return sceneTime;},set sceneTime(v){sceneTime=v;},get script(){return script;},get paused(){return paused;},get renderer(){return renderer;}},{step(dt){presentation?.tick(dt);update(dt);},dead:()=>paused,redraw(){paint();ui();showIndicators();}});
})();
