(() => {
 'use strict';
 // `ArcadeBrawlLevel` (tren-level.js) cambia de nivel sin tocar los mandos ni los indicadores.
 const L=window.ArcadeBrawlLevel||{};
 if(window.ArcadeCampaign?.guardEntry&&!ArcadeCampaign.guardEntry(L.id||'quimera'))return;
 const $=id=>document.getElementById(id),canvas=$('level-two'),ctx=canvas.getContext('2d'),menu=$('level-two-menu'),play=$('play-two'),audio=ArcadeAudio.create(),host=canvas.parentElement;
 const Q=L.rules||ArcadeQuimera,Stage=L.stage||ArcadeQuimeraStage,Art=L.art||ArcadeQuimeraRenderer,TOP=Art.TOP,PAGE=L.page||'quimera.html',key=L.save||'cap-dollar.quimera.v1';
 // Historia, puesta en escena e indicadores compartidos con las misiones 1 a 10.
 const story=(L.story||ArcadeQuimeraStory).mount(host),presentation=window.ArcadeBossPresentation?.create(host,canvas),indicators=window.ArcadeCombatHud?.create({canvas,host,scale:1}),gym=ArcadeVehicleHud.create({host});
 const store=ArcadeDeveloperMode.storage(localStorage),entry=new URLSearchParams(location.search).get('entry'),fresh=entry==='select';
 let saved={};try{if(!fresh)saved=JSON.parse(store.getItem(key)||'{}')||{};}catch{}
 const profile=ArcadeProgression.load(store),resumed=!!saved.checkpoint||!!saved.ending;
 let difficulty=ArcadeDifficulty.get(ArcadeDifficulty.load(store)),state=Q.create(saved),lifeScore=Math.max(Number(saved.lifeScore)||0,Number(saved.score)||0);
 // El marcador común espera un cazador y un parte de combate: aquí reflejan al luchador.
 const p=ArcadePhysics.createPlayer(),e=ArcadeMissionCombat.create({owned:[1],selected:1,ammo:{}}),powers=ArcadePowers.create();ArcadeProgression.apply(profile,p,e,true);Object.assign(p,{form:'fighter',facing:1,grounded:true});
 let paused=true,started=false,loaded=false,loading=null,renderer,stage,last=0,acc=0,age=0,notice='',noticeAge=0,mainMenu=null,leaving=false,pointer=null,briefed=false;
 let scene=null,sceneTime=0,from=null,script=null,view={},slow=0,punch=0,rival=null,brawl=0,prizeSaved=false,lit='',look=Stage.edge(0),lift=Stage.playFy(366);
 const art={},keys=new Set(),queue=new Set(),firePointers=new Set(),staged={},shown=new WeakMap(),health=new WeakMap(),attacks={KeyK:'uppercut',KeyT:'uppercut',KeyQ:'uppercut',KeyO:'uppercut',KeyL:'kick',KeyI:'sweep',KeyH:'sweep',KeyC:'sweep',KeyM:'sweep'};
 const opening=()=>scene==='intro',ending=()=>scene==='ending',locked=()=>paused||!!scene||state.mode!=='play',boss=()=>state.enemies.find(n=>Q.foes[n.kind].boss&&(n.hp>0||n.morph>0));
 // Dificultad, balance y mejoras permanentes llegan juntas a las reglas, también a media pelea.
 const kit=()=>{const gift=window.ArcadeSecrets?.total(profile)||{};return{life:4*((profile.levels.life||0)+(gift.life||0)),speed:1+.08*(profile.levels.speed||0),damage:1+.1*((profile.levels.damage||0)+(gift.damage||0))};};
 function tuneUp(id=difficulty.id){difficulty=ArcadeDifficulty.get(id);Q.rescale(state,{health:difficulty.health,bossHealth:difficulty.bossHealth??difficulty.health,damage:difficulty.damage,grace:difficulty.grace/1.2},kit());}
 tuneUp();window.ArcadeBalance?.subscribe(()=>tuneUp(ArcadeDifficulty.load(store)));window.__arcadeSlot=()=>null;
 function save(){if(leaving||!started)return;try{ArcadeProgression.save(profile,store);const done=state.mode==='won';store.setItem(key,JSON.stringify({...Q.checkpoint(state),lifeScore,dead:state.mode==='down',respawnProtection:state.player.respawnProtection,...(done?{ending:true,finalScore:state.score}:{})}));}catch{notify('El navegador no ha podido guardar este puesto.');}}
 function savePrize(){if(L.prize)L.prize(profile);else profile.heroUnlocked=true;return ArcadeProgression.save(profile,store);}
 function notify(text,time=3.4){notice=text;noticeAge=time;}
 function mirror(){const f=state.player;e.hp=Math.max(0,f.hp);e.maxHp=f.maxHp;e.dead=state.mode==='down';p.respawnProtection=f.respawnProtection;}
 const hud=ArcadeMissionHud.create({player:p,encounter:e,profile,powers,canvas,audio,score:()=>state.score,onSelect(){},onPower(){},onCycle(){},onPersist(){ArcadeProgression.save(profile,store);tuneUp();}});
 function clear(){keys.clear();queue.clear();firePointers.clear();brawl=0;}
 function overlay(title,text,action){pointer?.release();paused=true;clear();audio.setRunning(false);menu.hidden=false;canvas.inert=true;$('pause-options').hidden=false;$('level-two-title').textContent=title;$('level-two-message').textContent=text;play.textContent=action;}
 function pause(){if(!loaded||$('mission-results')?.hidden===false)return;const down=state.mode==='down';if(state.mode==='play')save();
  overlay(down?'Has caído':'Partida en pausa',down?'Vuelve al inicio de la zona con cinco segundos de protección.':L.text?.pause||'El distrito queda detenido mientras consultas el menú.',down?'Volver al CHECK POINT':'Continuar');if(down)ArcadeProgression.showGameOver(document,profile);play.focus();}
 function leave(url){leaving=true;try{store.removeItem(key);}catch{}location.assign(url);}
 function results(){
  scene=null;script=null;view={...view};paused=true;clear();pointer?.release();canvas.inert=true;
  if(!prizeSaved&&!(prizeSaved=savePrize())){overlay('Premio pendiente',L.text?.unsaved||'El navegador bloqueó el guardado del traje. Puedes volver a intentarlo.','Guardar premio');play.focus();return;}
  save();audio.setRunning(false);const clock=ArcadeMissionKit.clock(state.age);
  ArcadeMissionResults.show({...{kicker:'ESPECIAL 01 · MISIÓN COMPLETADA',title:'El puerto vuelve a respirar',
   stats:[['Puntos',state.score.toLocaleString('es-CO')],['Encuentros superados',state.clears+' / '+Q.waves.length],['Mejor combo','×'+(state.bestCombo||0)],['Tiempo',clock],['Traje recuperado','Centella Azul']],
   epilogue:'Inés pasa lista a bordo del helicóptero de Vega. Están todos. Con Centella, F activa el vuelo y J dispara rayos azules. Las balas rebotan en el traje.'},...L.results?.({state,clock,total:Q.waves.length}),
   next:{label:'Volver al mapa',run:()=>leave('index.html?menu=levels')},retry:{label:'Repetir el especial',run:()=>leave(PAGE+'?entry=select')}});
 }
 function begin(id){scene=id;sceneTime=0;clear();pointer?.release();presentation?.reset();
  if(id==='ending'){const f=state.player;from={x:f.x,y:f.y,cam:state.cam,fx:look,fy:lift};Object.assign(state,{shots:[],chemicals:[],grenades:[],bikes:[],thrown:[],locked:false,crane:null});}}
 function endScene(){
  if(opening()){scene=null;script=null;view={};Object.assign(state.player,{...Stage.SPOT,z:0,act:'idle',age:0,attack:null,gaitWeight:0});state.cam=0;notify(L.text?.start||'Cruza la lonja hasta el varadero');save();}
  else if(ending()){sceneTime=Stage.cues(from).end;results();}
 }
 play.onclick=()=>{if(!loaded||story.briefingOpen())return;audio.unlock();
  if(state.mode==='won'&&started&&!scene){results();return;}
  if(ArcadeProgression.restartLives(profile,store,key)){leaving=true;location.assign(PAGE+'?entry=select');return;}
  if(saved.ending&&!started){state.mode='won';state.wave=state.clears=Q.waves.length;state.score=Number.isFinite(saved.finalScore)?saved.finalScore:state.score;Object.assign(state.player,{x:L.finish||7560,y:370,act:'win'});state.cam=Q.maxCam;prizeSaved=savePrize();begin('ending');}
  else if(state.mode==='down'||saved.dead&&!started){state=Q.create(Q.checkpoint(state));tuneUp();ArcadeProgression.protect(state.player);presentation?.reset();indicators?.reset();rival=null;slow=0;for(const id of Object.keys(staged))delete staged[id];}
  // Una partida nueva abre con el informe animado; reanudar o volver de la pausa va directo a la calle.
  else if(!started&&!state.checkpoint&&!briefed){briefed=true;story.reset();menu.hidden=true;story.briefing(()=>{begin('intro');play.click();});return;}
  else if(!started&&state.checkpoint){ArcadeProgression.protect(state.player,saved.respawnProtection||0);story.radio.prime(state);notify('Puesto de control · '+Q.zones[Q.zoneOf(state.wave)]);}
  saved.dead=false;started=true;paused=false;clear();menu.hidden=true;canvas.inert=false;audio.setRunning(true);canvas.focus({preventScroll:true});if(!scene)save();if(entry)history.replaceState(null,'',PAGE);};
 $('pause-two').onclick=()=>paused?play.click():pause();$('show-shortcuts').onclick=()=>{const panel=$('shortcuts'),button=$('show-shortcuts');panel.hidden=!panel.hidden;button.textContent=panel.hidden?'Ver controles':'Ocultar controles';button.setAttribute('aria-expanded',String(!panel.hidden));};$('restart').onclick=()=>leave(PAGE+'?entry=select');
 mainMenu=ArcadeMainMenu.create({mission:L.id||'quimera',resumeAvailable:resumed,soundControls:document.querySelector('.sound-controls'),tutorial:ArcadeTutorial.create(store),difficulty:ArcadeDifficulty.load(store),onPlay(){play.click();},onPause(){pause();menu.hidden=true;},onSound(){audio.setRunning(false);},onSelectMission(){save();leaving=true;},onDifficulty(id){tuneUp(id);return ArcadeDifficulty.save(id,store);},
  onShop(place){ArcadeShopUI.special(place,profile,store,()=>{tuneUp();});return true;}});
 $('open-main-menu').onclick=()=>mainMenu.show();
 // ── Órdenes: el mismo idioma de teclas, mando y pantalla táctil que en las demás misiones ──
 const touching=()=>!!window.ArcadeMobile?.active,walking=()=>['KeyA','KeyD','KeyW','KeyS','ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].some(k=>keys.has(k)),directions=/^(Key[ADWS]|Arrow(Left|Right|Up|Down))$/;
 // En el móvil la palanca al borde significa «correr»: allí se cubre con su propio botón.
 const padded=()=>[...(navigator.getGamepads?.()||[])].some(Boolean),guarding=()=>keys.has('KeyF')||(!touching()||padded())&&(keys.has('ShiftLeft')||keys.has('ShiftRight'));
 function strike(name){brawl=.26;queue.add('attack:'+name);}
 function press(code){if(paused||story.briefingOpen())return;
  if(scene){if(code==='Space'||code==='Enter')endScene();return;}
  const before=walking(),covered=guarding();keys.add(code);if(locked())return;brawl=.26;
  if(directions.test(code)&&covered&&!before||!covered&&guarding()&&before)queue.add('dodge');
  if(code==='Space')queue.add('jump');else if(code==='KeyE')queue.add('grab');else if(code==='KeyG'||code==='KeyB')queue.add('special');
  else if(attacks[code])strike(attacks[code]);else if(ArcadeArsenal.fireKeys.includes(code))strike('jab');}
 window.addEventListener('keydown',ev=>{if(mainMenu.isOpen()||window.ArcadeMissionResults?.isOpen?.()||story.briefingOpen())return;const code=ArcadeArsenal.controlCode(ev);if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Space',...ArcadeArsenal.fireKeys].includes(code))ev.preventDefault();if(code==='Escape'||code==='KeyP'){paused?play.click():pause();return;}if(!ev.repeat)press(code);});
 window.addEventListener('keyup',ev=>{keys.delete(ArcadeArsenal.controlCode(ev));keys.delete(ev.code);});
 for(const b of document.querySelectorAll('[data-key]')){b.addEventListener('pointerdown',ev=>{ev.preventDefault();b.setPointerCapture(ev.pointerId);press(b.dataset.key);});for(const kind of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(kind,()=>keys.delete(b.dataset.key));}
 // Mouse: el clic izquierdo pega o dispara hacia el puntero, el derecho da la patada y la rueda suelta el torbellino.
 const playable=()=>loaded&&!locked()&&!mainMenu?.isOpen(),spin=()=>{if(playable()){brawl=.26;queue.add('special');}};
 pointer=window.ArcadeMouseAim?.bind(canvas,{enabled:playable,settings:()=>window.ArcadeControls?.pointer?.()||{aim:'free'},toWorld:at=>unproject(at.x,at.y),
  onPrimary(ev){ev.preventDefault?.();canvas.focus({preventScroll:true});canvas.setPointerCapture?.(ev.pointerId);firePointers.add('mouse');strike('jab');},
  onRelease:()=>firePointers.clear(),onSecondary(down){if(down&&playable())strike('kick');},onWheel:spin,onMiddle:spin})||null;
 window.addEventListener('blur',()=>{if(!paused&&!window.__keepRunning)pause();});document.addEventListener('visibilitychange',()=>{if(document.hidden&&!paused&&!window.__keepRunning)pause();});window.addEventListener('pagehide',()=>{if(state.mode!=='down')save();});
 // Entre el mundo de la calle y la pantalla, con el encuadre del último fotograma.
 function lens(){const zoom=view.zoom||1;if(zoom<=1)return{zoom:1,x:0,y:0};const fx=Math.max(480/zoom,Math.min(960-480/zoom,view.fx??480)),fy=Math.max(270/zoom,Math.min(540-270/zoom,view.fy??430));return{zoom,x:480-fx*zoom,y:270-fy*zoom};}
 function project(x,y){const l=lens();return{x:(x-Math.round(view.cam??state.cam))*l.zoom+l.x,y:(y+TOP)*l.zoom+l.y};}
 function unproject(x,y){const l=lens();return{x:(x-l.x)/l.zoom+Math.round(view.cam??state.cam),y:(y-l.y)/l.zoom-TOP};}
 function orders(dt){
  if(locked()){firePointers.clear();return{};}
  const f=state.player,input=ArcadeControls.decorate({left:keys.has('KeyA')||keys.has('ArrowLeft'),right:keys.has('KeyD')||keys.has('ArrowRight'),up:keys.has('KeyW')||keys.has('ArrowUp'),down:keys.has('KeyS')||keys.has('ArrowDown'),...ArcadeArsenal.triggerInput(keys,firePointers.size>0,false)});
  const ready=!f.attack&&!f.pickup&&f.stun<=0&&state.hitstop<=0,wanted=[...queue].find(q=>q.startsWith('attack:')),held=input.fire,stick=input.aimVector;
  // Mantener el botón encadena golpes; con un fusil, dispara en ráfaga.
  const attack=ready?wanted?.slice(7)||(held&&(!f.weapon||Q.weapons[f.weapon.kind].auto)?'jab':''):'';
  const at=pointer?.target,aim=at?{x:at.x,y:at.y}:stick&&Math.abs(stick.x)>.3?{x:f.x+stick.x*200,y:f.y+stick.y*60}:null;
  const result={left:input.left,right:input.right,up:input.up,down:input.down,guard:guarding(),jump:ready&&queue.has('jump'),pickup:ready&&queue.has('grab'),dodge:queue.has('dodge'),special:ready&&queue.has('special'),primaryPressed:ready&&wanted==='attack:jab',attack,aim};
  if(ready||(brawl-=dt)<=0)queue.clear();queue.delete('dodge');return result;
 }
 // ── Sucesos: sonido, avisos y puesta en escena ──
 const sounds={grenade:['grenade',.4],blast:['explosion',.62],gas:['grenade',.34],call:['door',.55],charge:['blackRoar',.4],dazed:['wolfHurt',.35],flask:['bow',.3],shatter:['debris',.4],acid:['plasma',.3],tail:['axe',.5],leap:['blackRoar',.4],land:['land',.45],equip:['pickup',.4],playerShot:['rifle',.4],batHit:['axe',.5],shot:['turret',.3],hit:['punch',.62],swing:['fistSwing',.3],jump:['jump',.3],hurt:['hurt',.4],block:['shield',.4],boxHit:['kick',.4],boxBreak:['debris',.5],points:['pickup',.34],knockout:['kick',.6],knockdown:['kick',.5],heal:['heal',.5],checkpoint:['pickup',.5],morph:['thunder',.7],roar:['blackRoar',.75],
  parry:['shield',.75],grab:['grip',.5],throw:['kick',.7],dodge:['fistSwing',.35],whirl:['wave',.6],slam:['steelTear',.4],horn:['carHorn',.4],bike:['brake',.45],crash:['explosion',.7],phase:['blackRoar',.75],finisher:['titanBlast',.4],spent:['door',.26],rise:['zombieRoar',.35],overheat:['cryo',.4],glass:['debris',.6],splash:['wave',.35],zap:['thunder',.5],roll:['kick',.6],wind:['fistSwing',.18],clear:['critical',.4],arrival:['land',.4],...L.sounds};
 const bosses=L.bosses||{blackWolf:['EL LOBO NEGRO','Se aparta de tus golpes · Castígalo tras la embestida'],gunner:['ARTILLERO DEL DIQUE','Cruza su línea entre ráfagas y pega cuando recaliente'],lote:['LOTE 10','Haz que embista un bidón o el borde de la calle y castígalo'],scientist:['DOCTOR VARELA','El hombre que numeraba los lotes'],lizard:['QUIMERA','Lote sin número · Lee la marca del suelo antes de atacar']};
 const said={parry:'¡Desvío perfecto! El rival queda abierto',overheat:'¡Cañón recalentado! Acércate al artillero',call:'¡Varela abre una celda!',dazed:'¡Está aturdido! Castígalo ahora',spent:'Arma agotada · Vuelves a los puños',rise:'¡El infectado se levanta! Remátalo en el suelo',checkpoint:'Puesto de control guardado',...L.said};
 function react(id){
  if(sounds[id]){const [name,gain]=sounds[id];audio.play(name,{gain});}if(said[id])notify(said[id]);
  if(id==='equip'){const w=state.player.weapon;if(w)notify(Q.weapons[w.kind].label+' · '+w.uses+' usos · E la lanza');}
  if(id==='wave'){const lead=Q.waves[state.wave].cast[0].kind;rival=null;if(bosses[lead])presentation?.intro(...bosses[lead]);else notify(L.ambush?.(state)||(state.wave%3?'¡Emboscada! Vigila las persianas y las alcantarillas':'¡Emboscada! Que no te rodeen'),2.4);}
  if(id==='clear'){notify(state.food.some(f=>!f.used)?'Zona despejada · Recoge el botiquín y avanza':'Zona despejada · Avanza',2.8);save();}
  if(id==='checkpoint')save();
  if(id==='morph')notify('¡El suero está transformando a Varela!');
  if(id==='roar')presentation?.phase(...bosses.lizard);
  if(id==='phase'){const b=boss();presentation?.phase(b?.kind==='lizard'?'FURIA DE LA QUIMERA':(bosses[b?.kind]?.[0]||'EL JEFE'),'Media vida · Ataca más rápido y encadena golpes');}
  // El último golpe de cada emboscada se ve despacio y de cerca.
  if(id==='finisher'){slow=.62;punch=.62;}
 }
 function watch(){for(const n of state.enemies){if(Q.role(n)==='lote'&&!n.entry&&!n.met){n.met=true;presentation?.intro(...bosses[n.kind]);}const before=health.get(n);if(before!==undefined&&n.hp<before){rival={n,at:state.age};if(n.hp<=0&&Q.foes[n.kind].boss&&n.kind!=='scientist')presentation?.defeat((bosses[n.kind]||['JEFE'])[0]+' HA CAÍDO',L.fallen?.[n.kind]||(n.kind==='lote'?'En la libreta de Inés faltaba el diez':n.kind==='lizard'?'Los golpes de la tubería siguen sonando':'El camino queda libre'));}health.set(n,n.hp);}}
 const introCues=[[.3,'helicopterPass',0],[Stage.DROP-.1,'jump',.4],[Stage.LAND,'land',.7],[Stage.LAND+.05,'splash',.4],[Stage.LAND+.4,'scream',.24]];
 function endingCues(){const q=Stage.cues(from);return[[q.walk,'punch',.5],[q.walk+.3,'coverBreak',.45],[q.flash-.2,'thunder',.6],[q.flash,'orbital',.4],[q.beam,'plasma',.5],[q.beam+.7,'plasma',.45],[q.beam+1.4,'plasma',.45],[q.cut,'steelTear',.7],[q.swing+.1,'wave',.7],[q.swing+.3,'splash',.6],[q.rise,'wave',.3],[q.fly,'rocket',.4]];}
 function direct(dt){
  if(L.direct)return L.direct({dt,state,stage,Stage,audio,presentation,from,endScene,opening:opening(),time:sceneTime,advance:()=>sceneTime+=dt,script:v=>script=v});
  const before=sceneTime;sceneTime+=dt;for(const [at,name,gain]of opening()?introCues:endingCues())if(gain&&before<at&&sceneTime>=at)audio.play(name,{gain});
  if(opening()){
   script=stage.applyIntro(state,sceneTime);if(before<Stage.LAND&&sceneTime>=Stage.LAND){state.fx.push({type:'slam',x:Stage.SPOT.x,y:Stage.SPOT.y,z:0,radius:80});}
   if(before<1.2&&sceneTime>=1.2)presentation?.title('ESPECIAL 01','DISTRITO QUIMERA','Puerto viejo · Dos de la madrugada');
   audio.loop('helicopter',.17*(1-Math.max(0,sceneTime-7)/2.4),0,1);if(sceneTime>=Stage.INTRO)endScene();
  }else{
   script=stage.applyEnding(state,sceneTime,from);const q=script.q;if(before<q.cut&&sceneTime>=q.cut&&presentation)presentation.timeline.state.shake=.5;
   if(before<q.people+.5&&sceneTime>=q.people+.5)presentation?.title('DISTRITO QUIMERA','EL TURNO DE NOCHE SALE','Todos con su nombre');
   audio.loop('helicopter',.09*Math.min(1,Math.max(0,sceneTime-q.people)),0,1);if(sceneTime>=q.end)endScene();
  }
 }
 // Ventaja secreta de este mundo (secrets.js): detrás de una rejilla de la pared que solo se alcanza saltando.
 const nook=L.nook||{x:6044,y:174},stash=window.ArcadeSecrets?.spot({id:L.id||'quimera',profile,notify,play:(name,o)=>audio.play(name,o),save,retune:()=>tuneUp(),x:nook.x,y:nook.y,touch:46,reveal:190,size:40,grate:{max:3}});
 let blow=null;
 function rummage(dt){
  if(!stash)return;const f=state.player,a=f.attack,m=a&&Q.moves[a.name];
  // Pecho del luchador en la pared del fondo: cuenta el carril y la altura del salto.
  const high=f.y-45-(f.z||0);
  if(m&&a!==blow&&a.t>=m.impact&&high-nook.y<76&&Math.abs(f.x-nook.x)<Math.min(110,m.reach)+8){blow=a;stash.strike();}
  stash.update(dt,{x:f.x,y:high+24},null);
 }
 function update(dt){
  const f=state.player;ArcadeDeveloperMode.tick(p,e);const dev=ArcadeDeveloperMode.options?.();state.god=!!dev?.god;state.resources=!!dev?.resources;noticeAge=Math.max(0,noticeAge-dt);
  audio.music?.follow?.(dt,f,null,{quiet:opening(),boss:!!boss()&&!scene,victory:ending(),pressure:!scene&&state.locked});
  if(scene)direct(dt);
  else{
   L.loops?L.loops(audio,state):audio.loop('helicopter',0);ArcadeProgression.tickProtection(f,dt);
   const events=Q.update(state,orders(dt),dt);for(const id of events)react(id);watch();
   if(state.score>lifeScore){ArcadeProgression.addLifePoints(profile,state.score-lifeScore);lifeScore=state.score;}
   rummage(dt);story.update(state,dt);mirror();indicators?.update(dt,combatView());
   if(state.mode==='down'){state.lifeLost=false;ArcadeProgression.loseLife(profile,state,key);save();pause();return;}
   if(state.mode==='won'){prizeSaved=savePrize();ArcadeCampaign.markCompleted?.(store,L.id||'quimera');save();begin('ending');}
  }
  follow(dt);renderer.update(state,dt);slow=Math.max(0,slow-dt/.4);punch=Math.max(0,punch-dt/.4);age+=dt;if(age>4){age=0;if(!scene&&state.mode==='play')ArcadeProgression.save(profile,store);}
 }
 // ── Indicadores comunes ──
 function unitOf(n){let v=shown.get(n);if(!v||v.source!==n)shown.set(n,v={source:n,alert:true,awareness:'sight',active:true});const at=project(n.x,n.y-(n.z||0)),k=Q.scaleAt(n)*lens().zoom;Object.assign(v,{x:at.x,y:at.y,w:46*k,h:76*k,hp:n.hp,maxHp:n.maxHp,kind:n.kind});return v;}
 const self={x:0,y:0,form:'fighter',grounded:true,vx:0},pulse={hp:100,maxHp:100,shotSerial:0,cooldown:0};
 function combatView(){const f=state.player,at=project(f.x,f.y-f.z);self.x=at.x;self.y=at.y;self.grounded=!f.z;self.hitDirection=state.impact&&state.age-state.impact.at<.25?-state.impact.side:0;pulse.hp=f.hp;pulse.maxHp=f.maxHp;
  const all=state.enemies.filter(n=>!n.entry||n.entry.t>.3).map(unitOf),chief=boss(),chiefView=chief&&all.find(v=>v.source===chief);
  return{player:self,encounter:pulse,foot:0,ownFx:true,enemies:all.filter(v=>v!==chiefView),bosses:chiefView?[{unit:chiefView,name:bosses[chief.kind][0]}]:[]};}
 function drawIndicators(){if(started&&!scene&&state.mode==='play')indicators?.draw(ctx,{...combatView(),camera:{x:0,y:0},zoom:1,pointer:pointer?.cursor||null});}
 function missionProgress(){if(scene||state.mode!=='play')return null;const total=Q.waves.length,gate=Q.waves[state.wave],size=gate?gate.cast.length:1,left=state.locked?state.pending.length+state.enemies.filter(n=>n.hp>0).length:size,chief=boss();
  return{axis:'x',value:(state.wave+(state.locked?1-left/size:0))/total,label:Q.zones[Q.zoneOf(state.wave)].toUpperCase()+' · '+Math.min(total,state.wave+1)+' / '+total,
   objective:L.objective?.(state,chief,left)||(chief?'Derrota '+({blackWolf:'al Lobo Negro',gunner:'al artillero',lote:'al Lote 10',scientist:'al doctor Varela',lizard:'a la Quimera'})[chief.kind]:state.locked?'Despeja la emboscada: '+left+(left===1?' rival':' rivales'):'Avanza hacia el laboratorio'),
   marks:[...(L.id==='tren'?[5,11,16]:[5,11,15]).map(w=>({at:(w+.5)/total,icon:'skull',done:state.wave>w})),...(L.flags||[2,8,14]).map(w=>({at:w/total,icon:'flag',done:state.checkpoint>=w})),{at:.985,icon:'skull',done:false}]};}
 function context(){
  const f=state.player,phone=touching();if(noticeAge>0)return notice;
  if(f.grab)return phone?'Golpe: rodillazo · Patada: lanzar':'Clic: rodillazo · E o clic derecho: lanzar hacia el puntero';
  if(f.hp<=f.maxHp*.3)return'Salud baja · Busca una caja de madera: dentro hay un botiquín';
  const drop=Q.nearestDrop(state);if(drop)return Q.weapons[drop.kind].label+' a tus pies · '+(phone?'Agarrar':'E')+' para recogerla';
  if(!f.z&&!f.attack&&Q.grabbable(state))return phone?'Agárralo ahora':'E · Agárralo y lánzalo contra los demás';
  if(f.fury>=Q.WHIRL&&state.enemies.filter(n=>n.hp>0).length>2)return phone?'Torbellino listo':'Furia lista · G o rueda: torbellino';
  if(state.wave===0)return phone?'Golpe encadena · Cubrir + dirección esquiva':'Clic encadena golpes · Shift cubre · Shift + dirección esquiva';
  return L.hint?.(state,phone)||(state.locked?'Cúbrete justo antes del golpe para desviarlo':'Sigue hacia la derecha');
 }
 function bossBar(){const b=boss();$('boss-hud').hidden=!b||!!scene||!!b.entry&&b.entry.t<.5;if(!b)return;const name=bosses[b.kind][0],bar=$('boss-fill').parentElement,hp=Math.max(0,Math.ceil(b.hp)),max=Math.ceil(b.maxHp);$('boss-title').textContent=(b.kind!==(L.final||'lizard')&&b.kind!=='scientist'?'JEFE DE ZONA · ':'JEFE FINAL · ')+name;$('boss-value').textContent=hp+' / '+max;$('boss-fill').style.width=100*Math.max(0,b.hp)/b.maxHp+'%';bar.setAttribute('aria-label','Vida de '+name);bar.setAttribute('aria-valuemax',max);bar.setAttribute('aria-valuenow',hp);}
 // Ficha del rival que acabas de golpear, como en los salones recreativos.
 function rivalCard(){const box=$('rival-card'),n=rival?.n,on=!!n&&!scene&&!Q.foes[n.kind].boss&&state.age-rival.at<2.6;box.hidden=!on;if(!on)return;const id=n.kind;if(lit!==id){lit=id;renderer.portrait(box.querySelector('canvas'),id);box.querySelector('strong').textContent=Art.labels[id];}box.querySelector('i').style.width=100*Math.max(0,n.hp)/n.maxHp+'%';box.classList.toggle('down',n.hp<=0);}
 const back=action=>()=>{if(playable())action();canvas.focus({preventScroll:true});};
 function cabinView(){
  const f=state.player,w=f.weapon,spec=w&&Q.weapons[w.kind],fury=f.fury/100,ready=f.fury>=Q.WHIRL,name=spec?spec.label:'Puños',uses=w?state.resources?'∞':String(w.uses):'∞',grab=!!f.grab,chain=f.chainTime>0?['Jab','Cruzado','Patada','Gancho'][f.chain]:'Combo';
  p.cockpit={fire:grab?'Rodilla':spec?spec.ranged?'Disparar':'Batear':'Golpe',jump:'Saltar',kick:grab?'Lanzar':'Patada',form:'Gancho',hook:grab?'Lanzar':Q.nearestDrop(state)?'Recoger':w?'Lanzar arma':'Agarrar',jet:'Cubrir',power:ready?'Giro':'Furia '+Math.round(f.fury)+'%',cyclePower:'Barrido',weapon:name+' · '+uses,status:'Combo ×'+(state.combo||0),gauge:'Furia '+Math.round(f.fury)+'%',aux:Q.zones[Q.zoneOf(Math.min(Q.waves.length-1,state.wave))],hull:Math.round(100*f.hp/f.maxHp),stick:'MOVER POR LA CALLE'};
  const slot=(id,k,icon,label,status,active,onUse,ratio=1)=>({id,key:k,icon,name:label,status,ratio,active,onUse:back(onUse)});
  return{label:'SALUD',hull:Math.max(0,f.hp),max:f.maxHp,weapon:name,count:uses,unit:w?'USOS · E LANZA':'CUERPO A CUERPO',gauge:{label:'FURIA',value:fury},aux:{label:'TORBELLINO',ready,text:ready?'LISTO':Math.round(f.fury)+' / '+Q.WHIRL,left:0},status:'Racha ×'+(state.combo||0)+' · Mejor ×'+(state.bestCombo||0)+' · Desvía con Shift justo antes del golpe · ESC: tienda y ajustes',
   slots:[slot('punch','CLIC',spec?spec.ranged?'bullet':'blade':'fist',spec?name:'Puños',spec?uses+' usos':chain,!!f.attack&&['jab','cross','batSwing','heavySwing','rifleShot','pistolShot'].includes(f.attack.name),()=>strike('jab')),slot('kick','L','boot','Patada','Clic der.',['kick','airkick'].includes(f.attack?.name),()=>strike('kick')),slot('uppercut','K','jump','Gancho','Lanza al aire',f.attack?.name==='uppercut',()=>strike('uppercut')),
    slot('sweep','I','sweep','Barrido','En el aire: mazazo',['sweep','slam'].includes(f.attack?.name),()=>strike('sweep')),slot('grab','E','claw','Agarrar',grab?'Sujeto':w?'Lanza el arma':'Recoge y lanza',grab,()=>(brawl=.26,queue.add('grab'))),slot('whirl','G','spin','Torbellino',ready?'LISTO':Math.round(f.fury)+' %',ready,()=>queue.add('special'),Math.min(1,f.fury/Q.WHIRL))]};
 }
 function ui(){
  host.classList.toggle('road-cinematic',!!scene);mirror();hud.update(locked());gym.update(cabinView());const info=missionProgress(),wave=Math.min(Q.waves.length-1,state.wave);
  $('stars-two').textContent=state.score.toLocaleString('es-CO')+' puntos'+(state.combo>1?' · ×'+state.combo:'');$('region-two').textContent=opening()?L.text?.arrival||'Muelle viejo · Llegada':ending()?L.text?.rescue||'Laboratorio Quimera · Rescate':Q.zones[Q.zoneOf(wave)];
  $('route-two').value=info?info.value*100:scene==='ending'?100:0;$('distance-two').textContent='ENCUENTRO '+(wave+1)+' / '+Q.waves.length;
  $('context-two').textContent=context();$('state').textContent='Luchador';$('hook-status').textContent='CLIC GOLPEA · CLIC DERECHO PATADA · E AGARRA · G TORBELLINO';bossBar();rivalCard();
 }
 function showIndicators(){indicators?.panels({player:self,encounter:pulse});indicators?.progress(missionProgress());}
 function image(id,path){return new Promise((resolve,reject)=>{const img=new Image();img.onload=()=>{art[id]=img;ArcadeLoading.step();resolve();};img.onerror=()=>reject(Error(path));img.src=path;});}
 function loadLevel(){if(loaded)return Promise.resolve(true);if(loading)return loading;
  const sheets=Object.entries(Art.paths());ArcadeLoading.begin(sheets.length,loadLevel);window.ArcadeGrenades?.load?.();
  loading=Promise.all(sheets.map(([id,path])=>image(id,path))).then(()=>{
   canvas.width=960;canvas.height=540;renderer=Art.create(ctx,art);stage=Stage.create(renderer,art);warm();loaded=true;play.disabled=false;play.textContent=L.text?.enter||'Entrar al muelle';ArcadeLoading.finish();mainMenu.ready({autoPlay:!!entry});ui();return true;
  }).catch(error=>{console.error(error);loading=null;ArcadeLoading.fail();mainMenu.fail();return false;});return loading;}
 // La primera vez que se pinta una hoja grande cuesta un tirón: se hace durante la carga.
 function warm(){ctx.save();ctx.globalAlpha=.004;for(const img of Object.values(art))ctx.drawImage(img,0,0,img.width,img.height,0,0,96,96);ctx.restore();renderer.update(state,0);renderer.draw(state,{});}
 mainMenu.defer(loadLevel);if(entry)loadLevel();const budget=ArcadeFrameBudget.create();
 function frame(t){ArcadeDeveloperMode.poll();ArcadeControls.poll(t);const plan=budget.plan(t,{paused,hidden:document.hidden,width:960,height:540}),dt=Math.min(.08,(t-last)/1000||0);last=t;
  if(loaded){if(!paused&&!window.__hold){acc+=dt*(slow>0?.34:1)*(presentation?presentation.tick(dt):1)*(window.ArcadeBalance?.pace()??1);while(acc>=1/120){update(1/120);acc-=1/120;if(paused){acc=0;break;}}}else acc=0;
   if(plan.render)paint();story.render(paused||!!scene);if(plan.hud){ui();showIndicators();}}
  requestAnimationFrame(frame);}
 requestAnimationFrame(frame);
 function bars(){if(!script||!scene)return;ctx.save();ctx.setTransform(1,0,0,1,0,0);if(script.dark>0){ctx.fillStyle='rgba(5,7,16,'+script.dark+')';ctx.fillRect(0,0,960,540);}const h=Math.round(46*script.bars);ctx.fillStyle='#05080d';ctx.fillRect(0,0,960,h);ctx.fillRect(0,540-h,960,h);if(script.bars>.9){ctx.fillStyle='#9fb4c4';ctx.font='10px monospace';ctx.textAlign='center';ctx.fillText('Espacio · Saltar la escena',480,540-h/2+3);}ctx.restore();}
 // El encuadre cercano sigue a Cap con un poco de aire por delante, dentro de la calle.
 function follow(dt){const f=state.player,ease=Math.min(1,dt*5),chief=!scene&&boss(),lead=state.locked?f.face*30:70,half=480/Stage.PLAY-96,pull=chief&&!chief.entry?Math.max(-half,Math.min(half,(chief.x-f.x)/2)):lead,want=Stage.edge(f.x-state.cam+pull),jump=Math.abs(want-look)>500;look=jump?want:look+(want-look)*ease;lift+=(Stage.playFy(f.y)-lift)*Math.min(1,dt*4);}
 function framing(){
  if(opening())return stage.introView(state,sceneTime);if(ending())return stage.endingView(state,sceneTime,from);
  const near=Math.sin(Math.PI*Math.min(1,punch/.62))*.16,at=state.impact;
  // El remate acerca el plano hacia el golpe y vuelve sin salto al seguimiento normal.
  return{zoom:Stage.PLAY*(1+near),fx:at&&near?look+(at.x-state.cam-look)*Math.min(1,near*4):look,fy:lift,keys:touching()?{pick:'AGARRAR',grab:'AGARRAR',hold:'LANZAR'}:{pick:'E',grab:'E',hold:'E'}};
 }
 function paint(){view=framing();const scenery=view.wall;view.wall=(c,sx)=>{scenery?.(c,sx);if(!ending())stash?.draw(c,sx(nook.x)-nook.x,TOP);};renderer.draw(state,view);bars();if(scene)window.ArcadePixelCinema?.finish(ctx,{overlay:true});else window.ArcadePixelCinema?.release?.();presentation?.draw(ctx,960,540);drawIndicators();}
 if(new URLSearchParams(location.search).has('debug'))window.__game=ArcadeMissionKit.debug({ctx,art,player:p,stats:e,profile,canvas,press,queue,keys,begin,endScene,get state(){return state;},set state(v){state=v;tuneUp();},get scene(){return scene;},set scene(v){scene=v;},get sceneTime(){return sceneTime;},set sceneTime(v){sceneTime=v;},get paused(){return paused;},get renderer(){return renderer;}},{step(dt){presentation?.tick(dt);update(dt);},dead:()=>paused,redraw(){paint();ui();showIndicators();}});
})();
