(() => {
 'use strict';
 if(window.ArcadeCampaign?.guardEntry&&!ArcadeCampaign.guardEntry('puerto'))return;
 const $=id=>document.getElementById(id),canvas=$('level-two'),ctx=canvas.getContext('2d'),menu=$('level-two-menu'),play=$('play-two'),audio=ArcadeAudio.create(),host=canvas.parentElement;
 const Rules=PuertoReglas,Stage=PuertoEscena,Boss=PuertoJefe,PAGE='puerto.html',key='cap-dollar.puerto.v1',W=960,H=540;
 // Historia, puesta en escena e indicadores compartidos con el resto de misiones.
 const story=ArcadePuertoStory.mount(host),presentation=window.ArcadeBossPresentation?.create(host,canvas),indicators=window.ArcadeCombatHud?.create({canvas,host,scale:1}),cabin=ArcadeVehicleHud.create({host}),scope=ArcadeVehicleHud.createScope();
 const store=ArcadeDeveloperMode.storage(localStorage),entry=new URLSearchParams(location.search).get('entry'),fresh=entry==='select';
 let saved={};try{if(fresh)store.removeItem(key);else saved=JSON.parse(store.getItem(key)||'{}')||{};}catch{}
 const profile=ArcadeProgression.load(store),resumed=!!saved.stop||!!saved.ending,tune=(id,base=1)=>window.ArcadeBalance?.get?.(id)??base;
 let difficulty=ArcadeDifficulty.get(ArcadeDifficulty.load(store));
 const scale=()=>({health:difficulty.health,boss:difficulty.bossHealth??difficulty.health});
 const birth=save=>Rules.resume(save,{golden:!!profile.goldenKey||!!ArcadeDeveloperMode.active(),scale:scale()});
 let s=birth(saved),lifeScore=Math.max(Number(saved.lifeScore)||0,s.score);
 const e=ArcadeMissionCombat.create({owned:[1,4],selected:4,ammo:{4:60}}),p=ArcadePhysics.createPlayer(),powers=ArcadePowers.create();ArcadeProgression.apply(profile,p,e,true);Object.assign(p,{form:'soldier',facing:1,grounded:true,jetpack:false});
 let paused=true,started=false,loaded=false,loading=null,film,troupe,last=0,acc=0,age=0,notice='',noticeAge=0,mainMenu=null,leaving=false,pointer=null,briefed=false;
 let scene=null,sceneTime=0,script=null,slow=0,prizeSaved=false,paid=0,reticle={x:480,y:270},lastAim='mouse',purr=0;
 const art={},keys=new Set(),queue=new Set(),firePointers=new Set(),staged={},once=ArcadeMissionKit.once(staged,presentation);
 const opening=()=>scene==='intro',ending=()=>scene==='ending',over=()=>s.mode==='down',locked=()=>paused||!!scene||s.mode!=='play',points=()=>Math.round(s.score);

 // Dificultad, balance y mejoras permanentes llegan juntas a las reglas, también a media partida.
 function tuneUp(id=difficulty.id){
  difficulty=ArcadeDifficulty.get(id);const v=scale(),kit=ArcadeProgression.vehicle(profile);Rules.rescale(s,v.health,v.boss);
  Object.assign(s.scale,{damage:difficulty.damage,speed:tune('enemies.speed'),reload:tune('enemies.reload')});s.graceScale=difficulty.grace/1.2;
  s.kit={damage:kit.damage*tune('weapons.damage'),rate:kit.rate*tune('weapons.rate'),armor:kit.armor*tune('player.life',100)/100};
 }
 tuneUp();window.ArcadeBalance?.subscribe(()=>tuneUp(ArcadeDifficulty.load(store)));window.__arcadeSlot=()=>null;
 let mark=saved.stop?{...saved}:{...Rules.checkpoint(s),stop:0};
 function save(){if(leaving||!started)return;try{ArcadeProgression.save(profile,store);store.setItem(key,JSON.stringify({...mark,lifeScore,dead:over(),respawnProtection:s.respawnProtection||0,...(ending()||s.mode==='won'?{ending:true,final:{...Rules.checkpoint(s),innocent:s.innocent}}:{})}));}catch{notify('El navegador no ha podido guardar este punto de control.');}}
 function notify(text,time=3){notice=text;noticeAge=time;}
 // Cada escena superada paga una sola vez por perfil.
 function reward(id,amount){const prize='cap-dollar.puerto.prize.'+id;try{if(store.getItem(prize))return;ArcadeProgression.credit(profile,amount,{difficulty:difficulty.id});if(ArcadeProgression.save(profile,store))store.setItem(prize,'1');}catch{}}
 // Monedas del nivel: rescates y cajas suman; cada inocente herido descuenta del saldo.
 function coins(amount){if(amount>0)paid+=ArcadeProgression.credit(profile,amount,{difficulty:difficulty.id});else{const charge=Math.min(profile.wallet,-amount);profile.wallet-=charge;paid-=charge;}}
 function savePrize(){ArcadeProgression.unlockAll(profile);ArcadeProgression.apply(profile,p,e,true);return ArcadeProgression.save(profile,store);}
 function mirror(){e.hp=Math.max(0,s.hp);e.maxHp=100;e.dead=over();p.respawnProtection=s.respawnProtection||0;}
 const hud=ArcadeMissionHud.create({player:p,encounter:e,profile,powers,canvas,audio,score:()=>profile.wallet,onSelect(){},onPower(){},onCycle(){},onPersist(){ArcadeProgression.save(profile,store);tuneUp();}});
 function clear(){keys.clear();queue.clear();firePointers.clear();}
 function overlay(title,text,action){pointer?.release();paused=true;clear();audio.setRunning(false);menu.hidden=false;canvas.inert=true;$('pause-options').hidden=false;$('level-two-title').textContent=title;$('level-two-message').textContent=text;play.textContent=action;}
 function pause(){if(!loaded||$('mission-results')?.hidden===false)return;const down=over();if(!down)save();
  const back='Vuelves a «'+Rules.SPOTS[mark.stop||0]+'» con la salud completa.',shame=s.cause==='Inocentes';
  overlay(!down?'Partida en pausa':shame?'Cinco inocentes':'El puerto pudo contigo',!down?'La subasta espera mientras consultas el menú.':(shame?'Mira antes de disparar: los que llevan la marca verde no van armados. ':s.cause?'Último golpe: '+s.cause.toLowerCase()+'. Agáchate cuando el aro se ponga rojo. ':'')+back,down?'Volver al CHECK POINT':'Continuar');
  if(down)ArcadeProgression.showGameOver(document,profile);play.focus();}
 function leave(url){leaving=true;try{store.removeItem(key);}catch{}location.assign(url);}
 function results(){
  scene=null;paused=true;clear();pointer?.release();canvas.inert=true;for(const id of ['helicopter','wind'])audio.loop(id,0);
  if(!prizeSaved&&!(prizeSaved=savePrize())){overlay('Premio pendiente','El navegador bloqueó el guardado de la llave de oro. Puedes volver a intentarlo.','Guardar premio');play.focus();return;}
  save();audio.setRunning(false);
  ArcadeMissionResults.show({kicker:'ESPECIAL 04 · MISIÓN COMPLETADA',title:'Adjudicado',
   stats:[['Puntos',points().toLocaleString('es-CO')],['Bajas',s.kills+' · '+s.heads+' a la cabeza'],['Puntería',Math.round(100*s.landed/Math.max(1,s.shots))+' %'],['Mejor racha','×'+s.best],['Inocentes a salvo',s.rescued+' · '+s.innocent+(s.innocent===1?' herido':' heridos')],['Monedas del puerto',(paid<0?'−':'+')+Math.abs(paid).toLocaleString('es-CO')],['Tiempo',ArcadeMissionKit.clock(s.time)],['Premio','Llave de oro']],
   epilogue:'La llave de oro abre toda la tienda: mejoras al máximo y todos los poderes. Desde ahora, en todas las misiones, la superametralleta sustituye al AK, la pistola láser a la pistola, y el arco y la ballesta disparan flechas de fuego.',
   next:{label:'Volver al mapa',run:()=>leave('index.html?menu=levels')},retry:{label:'Repetir el especial',run:()=>leave(PAGE+'?entry=select')}});
 }
 function begin(id){scene=id;sceneTime=0;script=null;clear();pointer?.release();presentation?.reset();indicators?.reset();film.reset();if(id==='ending'){Object.assign(s,{enemies:[],civils:[],shells:[],rockets:[],loot:[],queue:[],mode:'won',phase:'fight',cover:0,stop:14});if(s.boss)s.boss.gone=s.boss.dead=true;troupe.burst();}}
 function endScene(){
  if(opening()){scene=null;script=null;s.cursor.x=480;s.cursor.y=270;notify('Los que llevan la marca verde son inocentes');presentation?.title('ESCENA 1 · LOTE UNO',Rules.SCENES[0],'Apunta con el mouse · Agáchate para recargar');save();}
  else if(ending())results();
 }
 // Tras caer o al volver del menú se reaparece en la última posición alcanzada.
 function revive(){s=birth(mark);tuneUp();ArcadeProgression.protect(s);presentation?.reset();indicators?.reset();scope.reset();film.reset();slow=0;for(const id of Object.keys(staged))delete staged[id];}
 play.onclick=()=>{if(!loaded||story.briefingOpen())return;audio.unlock();
  if(s.mode==='won'&&started&&!scene){results();return;}
  if(ArcadeProgression.restartLives(profile,store,key)){leaving=true;location.assign(PAGE+'?entry=select');return;}
  if(saved.ending&&!started){
   // Se cerró la página durante el final: se retoma en la proa, con Leviatán recién hundido.
   s=birth({...saved.final,stop:14});tuneUp();s.innocent=Math.max(0,Number(saved.final?.innocent)||0);prizeSaved=savePrize();started=true;begin('ending');}
  else if(over()||saved.dead&&!started)revive();
  // Una partida nueva abre con el informe animado; reanudar o volver de la pausa va directo a la acción.
  else if(!started&&!s.stop&&!briefed){briefed=true;story.reset();menu.hidden=true;story.briefing(()=>{begin('intro');play.click();});return;}
  else if(!started&&s.stop){ArcadeProgression.protect(s,saved.respawnProtection||0);story.radio.prime(facts());notify(Rules.SCENES[Math.floor(s.stop/3)]+' · '+Rules.SPOTS[s.stop]);}
  saved.dead=false;saved.ending=false;started=true;paused=false;clear();menu.hidden=true;canvas.inert=false;audio.setRunning(true);canvas.focus({preventScroll:true});if(!scene)save();if(entry)history.replaceState(null,'',PAGE);};
 $('pause-two').onclick=()=>paused?play.click():pause();$('show-shortcuts').onclick=()=>{const panel=$('shortcuts'),button=$('show-shortcuts');panel.hidden=!panel.hidden;button.textContent=panel.hidden?'Ver controles':'Ocultar controles';button.setAttribute('aria-expanded',String(!panel.hidden));};$('restart').onclick=()=>leave(PAGE+'?entry=select');
 mainMenu=ArcadeMainMenu.create({mission:'puerto',resumeAvailable:resumed,soundControls:document.querySelector('.sound-controls'),tutorial:ArcadeTutorial.create(store),difficulty:ArcadeDifficulty.load(store),onPlay(){play.click();},onPause(){pause();menu.hidden=true;},onSound(){audio.setRunning(false);},onSelectMission(){save();leaving=true;},onDifficulty(id){tuneUp(id);return ArcadeDifficulty.save(id,store);},
  onShop(place){ArcadeShopUI.special(place,profile,store,()=>{tuneUp();});return true;}});
 $('open-main-menu').onclick=()=>mainMenu.show();

 // ── Órdenes: el mismo idioma de teclas, mando y pantalla táctil que en las demás misiones ──
 const touching=()=>!!window.ArcadeMobile?.active||document.documentElement.classList.contains('mobile-play');
 const COVER=['Space','KeyS','ShiftLeft','ShiftRight','KeyL'],RELOAD=['KeyR','KeyF'],BOMB=['KeyG','KeyE'],NEXT=['BracketRight','KeyT','KeyH'],PREV=['BracketLeft'];
 // Las flechas llevan la mira; A y D mueven a Cap: no pueden ser la misma orden.
 window.ArcadeControls?.reserveKeys?.(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown']);
 function press(code){if(paused||story.briefingOpen())return;
  if(scene){if(code==='Space'||code==='Enter')endScene();return;}
  keys.add(code);if(locked())return;
  if(RELOAD.includes(code))queue.add('reload');else if(BOMB.includes(code))queue.add('grenade');else if(NEXT.includes(code))queue.add('next');else if(PREV.includes(code))queue.add('prev');
  else if(/^(Digit|Numpad)[1-4]$/.test(code))queue.add('pick'+(Number(code.at(-1))-1));else if(ArcadeArsenal.fireKeys.includes(code)&&!NEXT.includes(code))queue.add('fire');}
 window.addEventListener('keydown',ev=>{if(mainMenu.isOpen()||window.ArcadeMissionResults?.isOpen?.()||story.briefingOpen())return;const code=ArcadeArsenal.controlCode(ev);if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Space',...ArcadeArsenal.fireKeys].includes(code))ev.preventDefault();if(code==='Escape'||code==='KeyP'){paused?play.click():pause();return;}if(!ev.repeat)press(code);});
 window.addEventListener('keyup',ev=>{keys.delete(ArcadeArsenal.controlCode(ev));keys.delete(ev.code);});
 for(const b of document.querySelectorAll('[data-key]')){b.addEventListener('pointerdown',ev=>{ev.preventDefault();b.setPointerCapture(ev.pointerId);press(b.dataset.key);});for(const kind of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(kind,()=>keys.delete(b.dataset.key));}
 // Mouse o pistola de luz (que el sistema ve como un mouse): se dispara justo donde se apunta.
 // En pantalla táctil basta con tocar al enemigo.
 const playable=()=>loaded&&!locked()&&!mainMenu?.isOpen();
 const spot=ev=>{const r=canvas.getBoundingClientRect();return{x:Math.max(0,Math.min(W,(ev.clientX-r.left)/(r.width||1)*W)),y:Math.max(0,Math.min(H,(ev.clientY-r.top)/(r.height||1)*H))};};
 pointer=window.ArcadeMouseAim?.bind(canvas,{enabled:playable,settings:()=>({...window.ArcadeControls?.pointer?.(),aim:'free'}),toWorld:at=>at,
  onPrimary(ev){ev.preventDefault?.();canvas.focus({preventScroll:true});try{canvas.setPointerCapture?.(ev.pointerId);}catch{}if(Number.isFinite(ev.clientX)){const at=ev.pointerType!=='touch'&&pointer?.cursor;reticle=at?{x:at.x,y:at.y}:spot(ev);lastAim=ev.pointerType==='touch'?'touch':'mouse';}
   // Un disparo fuera del borde recarga, como en las recreativas.
   if(lastAim==='mouse'&&(reticle.x<3||reticle.x>W-3||reticle.y>H-3)){queue.add('reload');return;}
   firePointers.add('mouse');queue.add('fire');},
  onRelease:()=>firePointers.clear(),onSecondary(down){if(down&&playable())press('Space');else keys.delete('Space');},onWheel(step){if(playable())queue.add(step>0?'next':'prev');},onMiddle(){if(playable())queue.add('grenade');}})||null;
 canvas.addEventListener('pointermove',ev=>{if(ev.pointerType==='touch'){if(firePointers.size&&playable()){reticle=spot(ev);lastAim='touch';}}else lastAim='mouse';});
 canvas.addEventListener('contextmenu',ev=>ev.preventDefault());
 window.addEventListener('blur',()=>{if(!paused&&!window.__keepRunning)pause();});document.addEventListener('visibilitychange',()=>{if(document.hidden&&!paused&&!window.__keepRunning)pause();});window.addEventListener('pagehide',()=>{if(!over())save();});
 // Con teclas, palanca o stick la mira se desliza y se frena sola al pasar por encima de un blanco.
 function targets(){const list=[];for(const n of s.enemies)if(n.hp>0&&!n.pinned)list.push(Rules.chest(n));for(const b of s.shells)if(b.hp>0)list.push([b.x,b.y,b.z]);if(s.boss&&!s.boss.dead&&s.boss.rise>=1){const v=Rules.bossPose(s);for(const id of Rules.STAGES[s.boss.stage]||[])if(!s.boss.parts[id].dead&&v?.spots[id])list.push(v.spots[id]);}if(Rules.giantOpen(s)&&!s.giant.gone){const h=Rules.giantPose(s)?.spots.head;if(h)list.push(h);}return list;}
 function glide(vx,vy,dt){
  const m=Math.hypot(vx,vy);if(m<.12)return;if(m>1){vx/=m;vy/=m;}lastAim='pad';const pace=window.ArcadeControls?.pointer?.().stick||1;let speed=720*pace,pullX=0,pullY=0;
  for(const t of targets()){const q=Rules.screen(s,t[0],t[1],t[2]);if(!q)continue;const d=Math.hypot(q.x-reticle.x,q.y-reticle.y);if(d<46){speed=330*pace;pullX=(q.x-reticle.x)*2.2;pullY=(q.y-reticle.y)*2.2;break;}}
  reticle.x=Math.max(0,Math.min(W,reticle.x+(vx*speed+pullX)*dt));reticle.y=Math.max(0,Math.min(H,reticle.y+(vy*speed+pullY)*dt));
 }
 function orders(dt){
  if(locked()){firePointers.clear();queue.clear();return{};}
  // A y D (o el stick izquierdo) corren a Cap a los lados de su puesto; las flechas (o el derecho) llevan la mira.
  const input=ArcadeControls.decorate({left:keys.has('KeyA'),right:keys.has('KeyD'),...ArcadeArsenal.triggerInput(keys,firePointers.size>0,queue.has('fire'))});
  // Un mando con una sola palanca, como las pistolas antiguas, la usa para apuntar.
  const pads=[...(navigator.getGamepads?.()||[])].filter(Boolean),single=pads.some(g=>g.axes.length<4&&Math.hypot(g.axes[0]||0,g.axes[1]||0)>.2),stick=pads.map(g=>g.axes.length<4?[g.axes[0]||0,g.axes[1]||0]:[g.axes[2]||0,g.axes[3]||0]).find(a=>Math.hypot(...a)>.2);
  const cursor=pointer?.cursor;if(cursor&&lastAim==='mouse')reticle={x:cursor.x,y:cursor.y};
  if(stick)glide(stick[0],stick[1],dt);else glide((keys.has('ArrowRight')?1:0)-(keys.has('ArrowLeft')?1:0),(keys.has('ArrowDown')?1:0)-(keys.has('ArrowUp')?1:0),dt);
  const pick=[0,1,2,3].find(i=>queue.has('pick'+i)),result={aim:{...reticle},side:single?0:(input.right?1:0)-(input.left?1:0),fire:input.fire,tap:queue.has('fire'),cover:!single&&COVER.some(k=>keys.has(k)&&!(touching()&&k.startsWith('Shift')))||single&&['Space','KeyL'].some(k=>keys.has(k)),reload:queue.has('reload'),grenade:queue.has('grenade'),weapon:queue.has('next')?1:queue.has('prev')?-1:0};
  if(pick!==undefined)result.pick=pick;queue.clear();return result;
 }

 // ── Sucesos: sonido, avisos y puesta en escena ──
 const GUNS={pistola:['pistol',.42],ak:['rifle',.3],escopeta:['shotgun',.5],sabueso:['rocket',.55],laser:['laser',.34],super:['minigun',.3]};
 const sounds={metal:['coverHit',.14],shield:['armorImpact',.32],break:['coverBreak',.42],glass:['debris',.5],boom:['explosion',.55],burst:['explosion',.34],crash:['steelTear',.55],patrol:['titanBlast',.5],thud:['land',.3],saved:['pickup',.4],loot:['pickup',.5],intercept:['coverBreak',.45],cover:['coverHit',.5],sidestep:['step',.4],kill:['fleshHit',.2],stop:['uiSelect',.3],loaded:['door',.2],wave:['bossAlarm',.16],hurt:['hurt',.55],reload:['reload',.5],empty:['door',.25],swap:['door',.22],throw:['grenade',.45],stick:['grenade',.4],lob:['grenade',.3],grab:['steelTear',.35],hurl:['titanBlast',.35],roar:['blackRoar',.6],giantHurt:['zombieRoar',.5],giantDown:['titanBlast',.7],snap:['steelTear',.6],missile:['rocket',.4],charge:['orbital',.3],beam:['plasma',.6],raise:['steelTear',.4],slam:['titanBlast',.6],claw:['claw',.5],cancel:['steelTear',.4],crack:['coverBreak',.55],part:['titanBlast',.7],bossRoar:['leviathan',.7],bossBlast:['explosion',.5],bossDown:['titanBlast',.8]};
 const ENEMY={plasma:['plasma',.2],rayo:['thunder',.22],bullet:['turret',.2]};
 const LOTS=['LOTE UNO · INFANTERÍA','LOTE DOS · FAUNA EXTERIOR','LOTE TRES · MANO DE OBRA','LOTE CUATRO · GUARDIA MECÁNICA','LOTE CINCO · UN CAZADOR'];
 function shake(amount){if(presentation)presentation.timeline.state.shake=Math.max(presentation.timeline.state.shake,amount);}
 // Panorámica y volumen salen de la posición real del suceso en la imagen.
 function hear(v,gain){if(v.x===undefined)return{gain};const q=Rules.screen(s,v.x,v.y??1,v.z);return q?{gain:gain*Math.max(.35,Math.min(1,14/q.depth+.3)),pan:Math.max(-.8,Math.min(.8,(q.x-480)/520))}:{gain:gain*.5};}
 function react(v){
  film.react(v,s);const known=v.id==='shot'?GUNS[v.gun]:v.id==='enemyShot'?ENEMY[v.kind]||ENEMY.bullet:sounds[v.id];if(known)audio.play(known[0],hear(v,known[1]));
  switch(v.id){
   case'coins':coins(v.amount);break;
   case'loot':notify(v.name||'Recogido',1.8);break;
   case'innocent':audio.play('scream',{gain:.45,variant:v.count%3});notify(v.count>=5?'Cinco inocentes':'¡Inocente! '+v.count+' de 5 · −'+v.fine+' monedas',3.4);shake(.4);break;
   case'whiz':audio.play('ricochet',{gain:v.dodge?.34:.24,pan:Math.random()*1.2-.6});if(v.dodge)audio.play('fistSwing',{gain:.3});break;
   case'chip':case'dust':if(Math.random()<.3)audio.play('ricochet',hear(v,.26));else audio.play('coverHit',hear(v,.1));break;
   case'kill':if(v.head)audio.play('critical',{gain:.5});break;
   case'empty':if(s.reserve[s.gun]<=0)notify('Sin munición de reserva · Cambia de arma',2);break;
   case'stop':mark=Rules.checkpoint(s);ArcadeProgression.save(profile,store);if(v.fresh){reward('scene'+v.scene,400);presentation?.title('ESCENA '+(v.scene+1)+' · '+LOTS[v.scene],Rules.SCENES[v.scene],'Punto de control · Salud y munición repuestas');}else notify(Rules.SPOTS[v.stop]+' · Punto de control');
    if(v.stop===5)once('coloso','intro','EL COLOSO','Rompe los contenedores en el aire · Dispárale a la cabeza');save();break;
   case'clear':notify(v.scene?'Escena superada · Cap avanza':'Zona despejada · Cap avanza',2);break;
   case'giantDown':presentation?.defeat('COLOSO ABATIDO','La barricada resiste');slow=.8;shake(.8);break;
   case'snap':shake(.6);break;
   case'chief':presentation?.intro(v.name,{muro:'El escudo para las balas · A la cabeza, o cuando abre fuego',mole:'Lanza bidones · Reviéntaselos antes de que los suelte',guardian:'Alterna ráfaga y misiles · Derríbalos en el aire'}[v.kind]);break;
   case'chiefDown':presentation?.defeat(v.name+' ABATIDO','Suelta suministros');slow=.6;shake(.8);break;
   case'raise':if(once('rise','intro','LEVIATÁN','El comprador número trece · Rómpelo por piezas'))audio.play('shipHorn',{gain:.4});break;
   case'part':shake(.7);slow=.35;break;
   case'stage':presentation?.phase(v.stage===1?'GARRA Y BLINDAJE':'EL NÚCLEO QUEDA ABIERTO',v.stage===1?'Dispara a la garra cuando la levante para detener el golpe':'Apaga el visor y atraviesa el corazón rojo');break;
   case'bossDown':presentation?.defeat('LEVIATÁN HUNDIDO','La subasta ha terminado');slow=1;shake(1);break;
  }
 }
 const facts=()=>Object.assign(Object.create(s),{scene,sceneTime});
 function direct(dt){
  const before=sceneTime;sceneTime+=dt;for(const [at,name,gain]of opening()?Stage.introCues:Stage.endCues)if(before<at&&sceneTime>=at)audio.play(name,{gain});
  s.age+=dt;if(ending())s.time+=dt*0;film.tick(s,dt);
  script=opening()?Stage.intro(sceneTime):Stage.ending(sceneTime);s.dawn=script.dawn||0;s.swap=script.weapon?.15*script.raise:0;
  audio.loop('helicopter',script.heli?.visible?(script.heli.noise??.2):0,0,1);
  if(script.done){s.dawn=ending()?1:0;s.swap=0;audio.loop('helicopter',0);endScene();}
 }
 // Ventaja secreta de este mundo (secrets.js): un objeto pequeño que no se marca en la mira; hay que descubrirlo y acertarle.
 const HIDEOUT=[9,{x:152.7,y:14.5,z:-172.4}],stash=window.ArcadeSecrets?.hold({id:'puerto',profile,player:p,encounter:e,notify,play:(name,o)=>audio.play(name,o),save,retune:()=>tuneUp()});
 const spied=()=>{if(!stash||scene||s.stop!==HIDEOUT[0]||s.phase!=='fight'||stash.gone)return null;const at=HIDEOUT[1];return Rules.screen(s,at.x,at.y,at.z);};
 function search(dt){const at=spied(),hit=at&&s.events.some(v=>v.id==='shot')&&Math.hypot(s.cursor.x-at.x,s.cursor.y-at.y)<Math.max(16,at.k*.4);if(stash&&(at||stash.found))stash.step(dt,hit?0:100,30,300);}
 function update(dt){
  ArcadeDeveloperMode.tick(p,e);const dev=ArcadeDeveloperMode.options?.();s.god=!!dev?.god;s.resources=!!dev?.resources;if(s.resources)s.grenades=9;noticeAge=Math.max(0,noticeAge-dt);
  const hot=s.enemies.some(n=>n.hp>0)||s.shells.length>0,chief=s.stop>=12||s.enemies.some(n=>n.hp>0&&Rules.KINDS[n.kind].chief)||s.stop===5&&!s.giant?.dead;
  audio.music?.follow?.(dt,null,null,{quiet:opening(),boss:chief&&!scene,victory:ending(),pressure:!scene&&hot});
  if(scene)direct(dt);
  else{
   ArcadeProgression.tickProtection(s,dt);Rules.update(s,orders(dt),dt);search(dt);for(const v of s.events)react(v);film.tick(s,dt);
   if(s.score>lifeScore){ArcadeProgression.addLifePoints(profile,Math.floor((s.score-lifeScore)/2));lifeScore=s.score;}
   mirror();indicators?.update(dt,combatView());
   // El generador de los pasos: uno por zancada mientras Cap corre a la siguiente cobertura.
   if(s.phase==='walk'){const n=Math.floor(s.leg*PuertoMundo.legs[s.stop].length*2.5/Math.PI);if(n!==purr){purr=n;audio.play('step',{gain:.42,pan:n%2?.2:-.2});}}else purr=0;
   if(over()){s.lifeLost=false;ArcadeProgression.loseLife(profile,s,key);save();if((s.downAge||0)===0)audio.play('wolfHurt',{gain:.4});downWait=1.15;}
   if(s.mode==='won'){reward('finish',1500);prizeSaved=savePrize();ArcadeCampaign.markCompleted?.(store,'puerto');save();presentation?.reset();begin('ending');}
  }
  audio.loop('wind',scene||s.stop<2?.05:.12,0);
  story.update(facts(),dt);slow=Math.max(0,slow-dt/.45);age+=dt;if(age>4){age=0;if(!scene&&s.mode==='play')ArcadeProgression.save(profile,store);}
 }
 // Al caer, la cámara termina de desplomarse antes de abrir el menú.
 let downWait=0;
 function fallen(dt){Rules.update(s,{},dt);film.tick(s,dt);noticeAge=Math.max(0,noticeAge-dt);if((downWait-=dt)<=0)pause();}

 // ── Lo que los indicadores comunes necesitan saber: los enemigos, en la pantalla ──
 const pilot={x:480,y:470,form:'jet',grounded:true,vx:0},hull={hp:100,maxHp:100,shotSerial:0,cooldown:0,weaponAction:{duration:0}};
 function combatView(){
  pilot.hitDirection=s.time-s.hitAt<.1?s.hitDirection:0;pilot.y=470;hull.hp=s.hp;hull.shotSerial=s.shotSerial;
  const cam=Rules.pose(s),lens=PuertoMotor.camera(cam),at=(x,y,z)=>PuertoMotor.project(lens,x,y,z,W,H),view=n=>{const q=at(n.x,n.y-(n.sink||0),n.z);return q&&{x:q.x,y:q.y,scale:q.k,depth:q.depth+2};};
  const units=s.enemies.filter(n=>!n.pinned&&!Rules.KINDS[n.kind].chief);for(const n of units){n.type=Rules.look(n);n.size??={w:.9*n.big,h:1.9*n.big};const dx=(n.x-cam.x)*Math.cos(cam.yaw)+(n.z-cam.z)*Math.sin(cam.yaw);n.side=dx>0?.4:-.4;}
  const list=scope.read(units,view,W,H),bosses=[];
  const chief=(spot,hp,max,name,id)=>{const q=spot&&at(spot[0],spot[1],spot[2]);const unit=chiefs[id]??={active:true,matter:id==='giant'?'alien':'metal'};unit.hp=hp;unit.maxHp=max;unit.x=q?.x??480;unit.y=(q?.y??200)+30;unit.w=60;unit.h=70;bosses.push({unit,name});};
  for(const n of s.enemies){const k=Rules.KINDS[n.kind];if(k.chief&&n.hp>0)chief([n.x,n.y+1.9*n.big,n.z],n.hp,n.maxHp,k.name,'sub'+n.id);}
  if(s.giant&&s.stop===5&&!s.giant.gone)chief(Rules.giantPose(s)?.spots.head,s.giant.hp,s.giant.maxHp,'El Coloso','giant');
  if(s.boss&&!s.boss.gone&&s.stop>=12&&s.boss.rise>=1){const v=Rules.bossPose(s);for(const id of Rules.STAGES[s.boss.stage]||[]){const q=s.boss.parts[id];chief(v?.spots[id],q.hp,q.max,q.name,id);}}
  return{player:pilot,encounter:hull,foot:46,enemies:list,bosses,ownFx:true};
 }
 const chiefs={};
 const active=()=>started&&!scene&&s.mode==='play';
 function drawIndicators(){if(!active())return;indicators?.draw(ctx,{...combatView(),camera:{x:0,y:0},zoom:1,pointer:null});}
 function missionProgress(){if(!active())return null;const at=Math.floor(s.stop/3),alive=s.enemies.filter(n=>n.hp>0).length;
  return{axis:'x',value:Rules.progress(s),label:Rules.SCENES[at].toUpperCase()+' · POSICIÓN '+(s.stop%3+1)+' / 3',
   objective:s.phase==='walk'?'Avanzando a la siguiente posición':s.stop===5&&!s.giant?.dead?'Derriba al Coloso: dispárale a la cabeza':s.stop>=12?s.boss?.rise<1?'Algo sube del agua':['Rompe los lanzamisiles y el cañón','Arranca la garra y el blindaje','Apaga el visor y destruye el núcleo'][s.stop-12]:alive?'Despeja «'+Rules.SPOTS[s.stop]+'»':'Atento: llegan más',
   marks:[[2.8,1],[3],[6,1],[8.8,1],[9],[10.8,1],[12,1]].map(([n,boss])=>({at:n/15,icon:boss?'skull':'flag',done:s.stop>=n}))};}
 function context(){
  const phone=touching(),g=s.guns[s.gun];if(noticeAge>0)return notice;
  if(s.innocent===4)return'Cuatro inocentes heridos · Uno más y se acabó';
  if(s.hp<=30)return phone?'Salud baja · Cúbrete y busca un botiquín':'Salud baja · Clic derecho para cubrirte · Las cajas guardan botiquines';
  if(s.clips[s.gun]<=0&&!s.reloading)return phone?'Cargador vacío · Pulsa Cubrirse':'Cargador vacío · Clic derecho recarga a cubierto';
  if(s.shells.some(b=>b.hp>0&&b.kind==='container'))return'¡Contenedor! Revienta la carga en el aire o cúbrete';
  if(s.shells.some(b=>b.hp>0))return'Derriba los proyectiles marcados antes de que lleguen';
  if(s.stop===0)return phone?'Toca a los enemigos para disparar · La palanca te corre a los lados':'Clic: disparar · A y D: correrte a los lados · Clic derecho: cubrirte y recargar';
  if(s.stop===1)return phone?'Bomba lanza una granada adhesiva':'La rueda o 1–4 cambian de arma · G lanza una granada';
  if(s.stop===6)return'A la cabeza caen antes · No dejes que te agarren';
  return s.phase==='walk'?'Corriendo a cubierto':g.name+' · Los barriles rojos explotan';
 }
 function bossBar(){
  const sub=s.enemies.find(n=>n.hp>0&&Rules.KINDS[n.kind].chief);
  if(sub&&!scene){$('boss-hud').hidden=false;const name=Rules.KINDS[sub.kind].chief,b=$('boss-fill').parentElement;$('boss-title').textContent='SUBJEFE · '+name;$('boss-value').textContent=Math.ceil(sub.hp)+' / '+Math.ceil(sub.maxHp);$('boss-fill').style.width=100*sub.hp/sub.maxHp+'%';b.setAttribute('aria-label','Vida: '+name.toLowerCase());b.setAttribute('aria-valuemax',Math.ceil(sub.maxHp));b.setAttribute('aria-valuenow',Math.ceil(sub.hp));return;}
  const lev=s.boss&&s.stop>=12&&!s.boss.dead&&s.boss.rise>.6,giant=!lev&&s.stop===5&&s.giant&&!s.giant.dead,bar=$('boss-fill').parentElement;$('boss-hud').hidden=!(lev||giant)||!!scene;if(!lev&&!giant)return;
  const parts=lev?Object.values(s.boss.parts):null,hp=lev?parts.reduce((n,q)=>n+Math.max(0,q.hp),0):Math.max(0,s.giant.hp),max=lev?parts.reduce((n,q)=>n+q.max,0):s.giant.maxHp,name=lev?'LEVIATÁN':'EL COLOSO',left=lev?parts.filter(q=>!q.dead).length:0;
  $('boss-title').textContent=lev?'JEFE FINAL · FASE '+(s.boss.stage+1)+' / 3 · '+name+' · '+left+(left===1?' PIEZA':' PIEZAS'):'JEFE DE ZONA · '+name;$('boss-value').textContent=Math.ceil(hp)+' / '+Math.ceil(max);$('boss-fill').style.width=100*hp/max+'%';bar.setAttribute('aria-label','Vida: '+name.toLowerCase());bar.setAttribute('aria-valuemax',Math.ceil(max));bar.setAttribute('aria-valuenow',Math.ceil(hp));}
 const back=action=>()=>{if(playable())action();canvas.focus({preventScroll:true});};
 const ICONS={pistola:'bullet',laser:'bolt',ak:'bullet',super:'bullet',escopeta:'shell',sabueso:'rocket'};
 function cabinView(){
  const g=s.guns[s.gun],clip=s.clips[s.gun],reserve=v=>s.resources||!Number.isFinite(v)?'∞':String(v),busy=s.reloading>0,share=busy?1-s.reloading/s.reload:clip/g.clip;
  p.cockpit={fire:'Disparar',jump:'Cubrirse',kick:'Recarga',form:'Arma',hook:'Bomba ×'+s.grenades,weapon:g.name+' · '+clip+'/'+reserve(s.reserve[s.gun]),status:'Inocentes heridos '+s.innocent+'/5',gauge:busy?'Recargando':'Cargador '+clip,aux:'A salvo '+s.rescued,hull:Math.ceil(s.hp),stick:'MOVERSE · ABAJO: CUBRIRSE'};
  return{label:'SALUD',hull:Math.max(0,s.hp),max:100,weapon:g.name,count:clip+' / '+reserve(s.reserve[s.gun]),unit:busy?'RECARGANDO':clip?'CARGADOR / RESERVA':'¡RECARGA!',gauge:{label:busy?'RECARGA':'CARGADOR',value:share},aux:{label:'INOCENTES',ready:true,left:0,text:s.innocent+' / 5'},status:'A salvo '+s.rescued+' · Racha ×'+s.combo+' · Precisión '+Math.round(100*s.landed/Math.max(1,s.shots))+' % · Mejoras en la tienda (ESC)',
   slots:[...s.guns.map((n,i)=>({id:'gun'+i,key:String(i+1),icon:ICONS[n.id],name:n.name,status:s.clips[i]+' / '+reserve(s.reserve[i]),ratio:s.gun===i&&busy?share:s.clips[i]+(Number.isFinite(s.reserve[i])?s.reserve[i]:1)>0?1:0,active:s.gun===i,onUse:back(()=>queue.add('pick'+i))})),
    {id:'bomb',key:'G',icon:'grenade',name:'Lapas',status:'×'+s.grenades,ratio:s.grenades?1:0,active:s.thrown>0,onUse:back(()=>queue.add('grenade'))},{id:'cover',key:'ESP',icon:'shield',name:'Cubrirse',status:s.cover>.5?'A cubierto':'Recarga',ratio:1,active:s.cover>.5}]};
 }
 function ui(){
  host.classList.toggle('port-cinematic',!!scene);host.classList.toggle('port-play',active());mirror();hud.update(locked());cabin.update(cabinView());const info=missionProgress(),at=Math.floor(s.stop/3);
  $('stars-two').textContent=points().toLocaleString('es-CO')+' puntos · '+s.kills+(s.kills===1?' baja':' bajas');$('region-two').textContent=opening()?'Puerto Cobalto · Llegada':ending()?'Reina de Hierro · Amanecer':Rules.SPOTS[s.stop];
  $('route-two').value=info?info.value*100:ending()?100:0;$('distance-two').textContent='POSICIÓN '+(s.stop+1)+' / 15';
  $('context-two').textContent=context();$('state').textContent=Rules.SCENES[at];$('hook-status').textContent='CLIC · DISPARAR / A D · MOVERSE / CLIC DERECHO · CUBRIRSE Y RECARGAR / G · GRANADA';bossBar();
 }
 function showIndicators(){indicators?.panels({player:pilot,encounter:hull});indicators?.progress(missionProgress());}

 function image(id,path){return new Promise((resolve,reject)=>{const img=new Image();img.onload=()=>{art[id]=img;ArcadeLoading.step();resolve();};img.onerror=()=>reject(Error(path));img.src=path;});}
 function loadLevel(){if(loaded)return Promise.resolve(true);if(loading)return loading;
  const sheets=Object.entries({...PuertoRenderer.paths,...PuertoAccion.paths});ArcadeLoading.begin(sheets.length+2,loadLevel);
  loading=Promise.all(sheets.map(([id,path])=>image(id,path))).then(()=>new Promise(done=>setTimeout(done,30))).then(()=>{
   canvas.width=W;canvas.height=H;const world=PuertoRenderer.create(art);ArcadeLoading.step();film=PuertoAccion.create(world,art);troupe=Stage.cast(film);window.ArcadePuertoScenes?.prepare(film);warm();ArcadeLoading.step();
   loaded=true;play.disabled=false;play.textContent='Bajar';ArcadeLoading.finish();mainMenu.ready({autoPlay:!!entry});ui();return true;
  }).catch(error=>{console.error(error);loading=null;
   if(/WebGL2/.test(error?.message)){ArcadeLoading.finish?.();mainMenu.fail();overlay('Este nivel necesita WebGL 2','Puerto Cobalto se dibuja en 3D. Activa la aceleración gráfica del navegador o ábrelo en otro.','Volver a intentarlo');play.disabled=true;}else{ArcadeLoading.fail();mainMenu.fail();}return false;});return loading;}
 // La primera vez que se pinta cada zona cuesta un tirón: se hace durante la carga.
 function warm(){for(const stop of [0,1,2,4,5,7,9,11,12]){const t=Rules.create({stop,golden:!!profile.goldenKey||!!ArcadeDeveloperMode.active()});film.draw(t,Rules.pose(t));}film.draw(s,Rules.pose(s));}
 mainMenu.defer(loadLevel);if(entry)loadLevel();const budget=ArcadeFrameBudget.create();
 function frame(t){ArcadeDeveloperMode.poll();ArcadeControls.poll(t);const plan=budget.plan(t,{paused,hidden:document.hidden,width:W,height:H}),dt=Math.min(.08,(t-last)/1000||0);last=t;
  if(loaded){if(!paused&&!window.__hold){acc+=dt*(slow>0?.4:1)*(presentation?presentation.tick(dt):1)*(window.ArcadeBalance?.pace()??1);while(acc>=1/120){step(1/120);acc-=1/120;if(paused){acc=0;break;}}}else acc=0;
   if(plan.render&&!story.briefingOpen())paint();story.render(paused||opening());if(plan.hud){ui();showIndicators();}}
  requestAnimationFrame(frame);}
 const step=dt=>{if(over()&&!scene)fallen(dt);else update(dt);};
 requestAnimationFrame(frame);
 function bars(){if(!script||!scene)return;ctx.save();ctx.setTransform(1,0,0,1,0,0);if(script.dark>0){ctx.fillStyle='rgba(6,5,16,'+script.dark+')';ctx.fillRect(0,0,W,H);}
  // El rótulo de la llave aparece cuando Cap la levanta.
  if(ending()&&sceneTime>Stage.SHOW[0]&&sceneTime<Stage.SHOW[1]+.5){const u=sceneTime-Stage.SHOW[0],a=Math.min(1,u*3)*Math.min(1,(Stage.SHOW[1]+.5-sceneTime)*3),x=44,y=92;ctx.globalAlpha=a;ctx.textAlign='left';ctx.lineJoin='round';ctx.font='bold '+Math.round(34+14*Math.max(0,1-u*4))+'px "Arial Black",Impact,sans-serif';ctx.lineWidth=9;ctx.strokeStyle='#1c0f14';const g=ctx.createLinearGradient(0,y-34,0,y+6);g.addColorStop(0,'#fff3b0');g.addColorStop(.5,'#ffcf3e');g.addColorStop(1,'#c9741a');ctx.strokeText('LLAVE DE ORO',x,y);ctx.fillStyle=g;ctx.fillText('LLAVE DE ORO',x,y);ctx.font='bold 13px Consolas,monospace';ctx.lineWidth=4;ctx.fillStyle='#fff6da';['Toda la tienda','Superametralleta','Pistola láser','Flechas de fuego'].forEach((line,i)=>{ctx.strokeText(line,x+2,y+24+i*18);ctx.fillText(line,x+2,y+24+i*18);});ctx.globalAlpha=1;}
  const h=Math.round((ending()?26:46)*script.bars);ctx.fillStyle='#05080d';ctx.fillRect(0,0,W,h);ctx.fillRect(0,H-h,W,h);if(script.hint&&script.bars>.9){ctx.fillStyle='#9fb4c4';ctx.font='10px monospace';ctx.textAlign='center';ctx.fillText('Espacio · Saltar la escena',480,H-h/2+3);}ctx.restore();}
 let drawn=-1;
 function paint(){
  // El final se dibuja en paint, pero sus chispas solo avanzan con el reloj de la escena.
  if(scene&&!script)script=opening()?Stage.intro(0):Stage.ending(0);
  if(scene){const dt=Math.max(0,sceneTime-Math.max(0,drawn));drawn=sceneTime;if(opening())troupe.first(s,script);else troupe.last(s,script,Math.min(dt,.05));}else{drawn=-1;film.draw(s,Rules.pose(s));}
  ctx.setTransform(1,0,0,1,0,0);ctx.globalAlpha=1;ctx.drawImage(film.engine.canvas,0,0);
  if(!scene){const nook=spied();if(nook)stash.draw(ctx,nook.x,nook.y,Math.max(20,Math.min(60,nook.k*.75)));film.overlay(ctx,s,{aim:tune('hud.sight')!==0});if(s.respawnProtection>0&&Math.sin(s.age*14)>0){ctx.strokeStyle='rgba(120,220,255,.35)';ctx.lineWidth=8;ctx.strokeRect(4,4,W-8,H-8);}}
  bars();if(scene)window.ArcadePixelCinema?.finish(ctx,{overlay:true});else window.ArcadePixelCinema?.release?.();presentation?.draw(ctx,W,H);drawIndicators();}
 if(new URLSearchParams(location.search).has('debug'))window.__game=ArcadeMissionKit.debug({ctx,art,player:p,stats:e,profile,canvas,press,queue,keys,begin,endScene,revive,get film(){return film;},get reticle(){return reticle;},set reticle(v){reticle=v;lastAim='pad';},get state(){return s;},set state(v){s=v;tuneUp();},get mark(){return mark;},set mark(v){mark=v;},get scene(){return scene;},set scene(v){scene=v;},get sceneTime(){return sceneTime;},set sceneTime(v){sceneTime=v;},get script(){return script;},get paused(){return paused;}},{step(dt){presentation?.tick(dt);step(dt);},dead:()=>paused,redraw(){paint();ui();showIndicators();}});
})();
