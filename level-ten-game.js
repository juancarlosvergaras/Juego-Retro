(() => {
 'use strict';
 if(window.ArcadeCampaign?.guardEntry&&!ArcadeCampaign.guardEntry('m10'))return;
 const $=id=>document.getElementById(id),canvas=$('level-two'),ctx=canvas.getContext('2d'),menu=$('level-two-menu'),play=$('play-two'),audio=ArcadeAudio.create(),host=canvas.parentElement;
 const World=ArcadeHorizon,Stage=ArcadeCenitStage,Cenit=ArcadeCenit,Lens=ArcadeHorizonRenderer,PAGE='level-ten.html';
 // Historia, puesta en escena e indicadores compartidos con las misiones 1 a 9.
 const story=window.ArcadeMissionTenStory?.mount(host),presentation=window.ArcadeBossPresentation?.create(host,canvas),staged={};let briefed=false;
 const indicators=window.ArcadeCombatHud?.create({canvas,host,scale:1}),cabin=ArcadeVehicleHud.create({host}),scope=ArcadeVehicleHud.createScope();
 const store=ArcadeDeveloperMode.storage(localStorage),key='cap-dollar.mission-ten.v1',entry=new URLSearchParams(location.search).get('entry'),fresh=entry==='select'||entry==='campaign';
 let saved={};try{if(!fresh)saved=JSON.parse(store.getItem(key)||'{}')||{};}catch{}
 const carry=ArcadeCampaign.loadout(store,fresh?'campaign':entry,saved),profile=ArcadeProgression.load(store);
 for(const id of ['tank','fighter','robot','zombie'])if(carry[id+'Unlocked'])profile[id+'Unlocked']=true;
 if(fresh)ArcadeProgression.beginWorld(profile);
 // El Cénit usa la vida de jefe; el daño que recibe el avión depende de la dificultad, no de la vida ajena.
 const bossScale=level=>level.bossHealth??level.health,harm=id=>(ArcadeDifficulty.levels.find(l=>l.id===id)?.health??1)*(window.ArcadeBalance?.get('enemies.damage')??1);
 let difficulty=ArcadeDifficulty.get(ArcadeDifficulty.load(store)),s=World.restore(10,saved.horizon,difficulty.health,bossScale(difficulty));
 const resumed=!!saved.horizon,fallen=!!saved.dead||s.phase==='lost';
 s.harm=harm(difficulty.id);s.bossScale=bossScale(difficulty);if(!saved.horizon)s.opening=0;if(fallen)s=World.retry(s);
 // El cazador viaja en la cabina con lo que llevaba: sus armas y formas siguen intactas al volver.
 const e=ArcadeMissionCombat.create(ArcadeCampaign.inventory(carry.inventory)),p=ArcadePhysics.createPlayer(),powers=ArcadePowers.create();ArcadeProgression.apply(profile,p,e,true);
 Object.assign(p,{form:carry.form||'soldier',facing:1,grounded:true,jumps:0,jetpack:false});ArcadeZombieForm.restoreBody(p,saved.form||p.form,true);
 for(const [id,v]of Object.entries(carry.cooldowns||{}))if(Number.isFinite(v)&&v>0)powers.cooldowns[id]=v;
 e.dead=false;ArcadeDifficulty.applyPlayerDamage(e,difficulty.id);ArcadeDeveloperMode.prepare(profile,p,e,powers);
 let score={total:carry.score||0},paused=true,started=false,loaded=false,loading=null,renderer,last=0,acc=0,age=0,noticeAge=0,notice='',mainMenu=null,leaving=false,pointer=null;
 const images={},keys=new Set(),queue=new Set(),firePointers=new Set();
 const opening=()=>s.opening!=null,ending=()=>s.ending!=null,carrier=()=>s.enemies.find(n=>n.kind==='carrier'),falling=()=>carrier()?.defeat!=null;
 function applyDifficulty(id){difficulty=ArcadeDifficulty.get(id);World.rescale(s,difficulty.health,bossScale(difficulty));s.harm=harm(difficulty.id);ArcadeDifficulty.applyPlayerDamage(e,difficulty.id);}
 // La dificultad y el panel de balance llegan por el mismo sitio, también a media partida.
 window.ArcadeBalance?.subscribe(()=>{ArcadeProgression.apply(profile,p,e);applyDifficulty(ArcadeDifficulty.load(store));});
 window.__arcadeSlot=()=>null;
 function save(){if(leaving||!started)return;if(e.dead)ArcadeProgression.loseLife(profile,e,key);try{profile.shield=p.shield;ArcadeProgression.save(profile,store);const shared=ArcadeCampaign.snapshot(p,e,score,powers);store.setItem(key,JSON.stringify({...shared,dead:e.dead,horizon:World.snapshot(s)}));ArcadeCampaign.write(store,{...shared,level:10,arrival:false,complete:s.phase==='won'});}catch(error){if(window.__game)console.error(error);}}
 function notify(text){notice=text;noticeAge=3;}
 const locked=()=>paused||opening()||ending()||falling()||s.phase!=='play';
 const wheel=ArcadeCharacterWheel.create($('characters-two'),()=>{});
 const hud=ArcadeMissionHud.create({player:p,encounter:e,profile,powers,canvas,audio,score:()=>score.total,onSelect(){},onPower(){},onCycle(){},onPersist:save});
 function clear(){keys.clear();queue.clear();firePointers.clear();}
 function pause(){if(!loaded)return;pointer?.release();paused=true;clear();audio.setRunning(false);save();menu.hidden=false;canvas.inert=true;$('pause-options').hidden=false;$('level-two-title').textContent=e.dead?'El interceptor no resistió':'Partida en pausa';$('level-two-message').textContent=e.dead?(s.impact?.source?'Último impacto: '+s.impact.source+'. ':'')+'Vuelve al último checkpoint con el avión reparado.':'La misión queda detenida mientras consultas el menú.';play.textContent=e.dead?'Volver al CHECK POINT':'Continuar';if(e.dead)ArcadeProgression.showGameOver(document,profile);play.focus();}
 function finale(){audio.setRunning(false);$('victory-screen').hidden=false;$('victory-next').focus();}
 const count=start=>[...s.awards].filter(id=>String(id).startsWith(start)).length;
 function finish(){ArcadeCampaign.markCompleted(store,10);pointer?.release();audio.loop?.('jetpack',0);paused=true;clear();save();canvas.inert=true;if(!$('victory-screen').hidden||story?.briefingOpen())return;
  audio.setRunning(!!story?.finale);const clock=window.ArcadeMissionKit?ArcadeMissionKit.clock(s.t):Math.round(s.t)+' s',
   stats=[['Puntuación final',(score.total||0).toLocaleString('es-CO')],['Aeronaves derribadas',String(count('wing'))],['Antenas destruidas',count('relay')+' / 3'],['Baterías silenciadas',count('battery')+' / 6'],['Tiempo',clock]];
  if(story?.finale){story.finale({store,player:p,stats,audio,form:p.form,inventory:ArcadeCampaign.inventory(e.inventory),actors:images},finale);return;}
  finale();}
 function revive(){s=World.retry(s);presentation?.reset();indicators?.reset();scope.reset();delete staged.half;e.dead=false;e.hp=e.maxHp;e.lifeLost=false;ArcadeProgression.protect(p);}
 play.onclick=()=>{if(!loaded||story?.briefingOpen())return;if(ArcadeProgression.restartLives(profile,store,key)){leaving=true;location.assign(PAGE+'?entry=select');return;}if(s.ending>=Stage.ENDING){audio.unlock();finish();return;}
  // Una partida nueva abre con el informe animado; reanudar o volver de la pausa va directo al aire.
  if(story&&!briefed&&!e.dead&&s.opening===0){briefed=true;menu.hidden=true;story.briefing(()=>play.click());return;}
  if(e.dead)revive();
  started=true;paused=false;clear();menu.hidden=true;canvas.inert=false;audio.unlock();audio.setRunning(true);canvas.focus();save();if(entry)history.replaceState(null,'',PAGE);};
 $('pause-two').onclick=()=>paused?play.click():pause();$('show-shortcuts').onclick=()=>{const panel=$('shortcuts'),button=$('show-shortcuts');panel.hidden=!panel.hidden;button.textContent=panel.hidden?'Ver controles':'Ocultar controles';button.setAttribute('aria-expanded',String(!panel.hidden));};$('restart').onclick=()=>{save();leaving=true;location.assign(PAGE+'?entry=select');};
 mainMenu=ArcadeMainMenu.create({mission:10,resumeAvailable:resumed,soundControls:document.querySelector('.sound-controls'),tutorial:ArcadeTutorial.create(store),difficulty:ArcadeDifficulty.load(store),onPlay(){play.click();},onPause(){pause();menu.hidden=true;},onSound(){audio.setRunning(false);},onSelectMission(){save();leaving=true;},onDifficulty(id){applyDifficulty(id);return ArcadeDifficulty.save(id,store);}});
 $('open-main-menu').onclick=()=>mainMenu.show();$('victory-next').onclick=()=>{save();leaving=true;location.assign('index.html?menu=levels');};$('victory-menu').onclick=()=>{save();leaving=true;location.assign('index.html');};$('victory-replay').onclick=()=>{save();leaving=true;location.assign(PAGE+'?entry=select');};
 function press(code){if(paused||story?.briefingOpen())return;
  if(code==='Space'||code==='Enter'){if(opening()){World.skipDeparture(s);return;}if(ending()){if(s.ending>1)s.ending=Math.max(s.ending,Stage.ENDING-.05);return;}}
  keys.add(code);if(locked())return;
  if(['KeyE','KeyK','KeyL'].includes(code))queue.add('missile');if(ArcadeArsenal.fireKeys.includes(code))queue.add('fire');}
 window.addEventListener('keydown',ev=>{if(mainMenu.isOpen()||!$('victory-screen').hidden||window.ArcadeMissionResults?.isOpen?.()||story?.briefingOpen())return;const code=ArcadeArsenal.controlCode(ev);if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Space',...ArcadeArsenal.fireKeys].includes(code))ev.preventDefault();if(code==='Escape'||code==='KeyP'){paused?play.click():pause();return;}if(!ev.repeat)press(code);});
 window.addEventListener('keyup',ev=>{keys.delete(ArcadeArsenal.controlCode(ev));keys.delete(ev.code);});
 for(const b of document.querySelectorAll('[data-key]')){b.addEventListener('pointerdown',ev=>{ev.preventDefault();b.setPointerCapture(ev.pointerId);press(b.dataset.key);});for(const kind of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(kind,()=>keys.delete(b.dataset.key));}
 // Mouse: el clic izquierdo dispara hacia el puntero y el derecho lanza el misil cuando el blanco está fijado.
 const playable=()=>loaded&&!locked()&&!e.dead&&!mainMenu?.isOpen();
 pointer=window.ArcadeMouseAim?.bind(canvas,{enabled:playable,settings:()=>window.ArcadeControls?.pointer?.()||{aim:'free'},toWorld:at=>at,
  onPrimary(ev){ev.preventDefault?.();canvas.focus({preventScroll:true});canvas.setPointerCapture?.(ev.pointerId);firePointers.add('mouse');queue.add('fire');},
  onRelease:()=>firePointers.clear(),onSecondary(down){if(down&&playable())press('KeyE');else keys.delete('KeyE');},onWheel(){},onMiddle(){}})||null;
 window.addEventListener('blur',()=>{if(!paused&&!window.__keepRunning)pause();});document.addEventListener('visibilitychange',()=>{if(document.hidden&&!paused&&!window.__keepRunning)pause();});window.addEventListener('pagehide',save);
 // Las órdenes comunes (teclas, mando y pantalla táctil) en el idioma del avión.
 function orders(){
  if(locked())firePointers.clear();
  const input=ArcadeControls.decorate({left:keys.has('KeyA')||keys.has('ArrowLeft'),right:keys.has('KeyD')||keys.has('ArrowRight'),up:keys.has('KeyW')||keys.has('ArrowUp'),down:keys.has('KeyS')||keys.has('ArrowDown'),run:keys.has('ShiftLeft')||keys.has('ShiftRight'),...ArcadeArsenal.triggerInput(keys,firePointers.size>0,queue.has('fire'))});
  const cursor=pointer?.cursor;
  return{x:Number(!!input.right)-Number(!!input.left),y:Number(!!input.down)-Number(!!input.up),boost:keys.has('Space')||input.run,fire:input.fire,special:queue.has('missile')||keys.has('KeyE')||keys.has('KeyK')||keys.has('KeyL'),aim:cursor?Lens.aim(s,cursor.x,cursor.y,canvas.width,canvas.height):null};
 }
 const C=Stage.CUES,near=(n,range)=>n.hp>0&&n.z-s.route<range&&n.z>s.route-20;
 // La radio sigue el vuelo; el contexto solo lleva datos sencillos.
 function narrate(dt){
  const once=(id,kind,...text)=>{if(staged[id]||!presentation)return;staged[id]=true;presentation[kind](...text);};
  if(opening()&&s.opening>.9&&s.opening<Stage.INTRO-2)once('title','title','MISIÓN 10','ÚLTIMO VECTOR','Archipiélago Cénit · Un renglón por cumplir');
  if(ending()&&s.ending>=C.convoy+.4&&s.ending<C.dark)once('credits','title','CAMPAÑA COMPLETADA','DOSCIENTOS CATORCE A SALVO','El convoy sigue su rumbo');
  if(!story)return;const boss=carrier();
  story.update({playing:!opening()&&!ending()&&s.phase==='play',route:s.route,hull:s.hp,view:s.blend,flight:s.flightTime,relays:s.blind,
   battery:s.blend<.2&&s.sites.some(n=>n.kind==='battery'&&near(n,96)),ala:!!wing(),capsule:!!s.gift||s.blend<.2&&Ala.DROPS.some((d,i)=>!s.awards.has('capsula-'+i)&&d.z-s.route>0&&d.z-s.route<90),boss:!!boss,stage:boss&&!falling()?boss.stage||1:0,port:s.blend<.2&&s.route>=Port.PORT[0]-140,ship:!!ship(),shipDown:s.puerto==='libre'&&s.blend<.2,down:falling()||s.phase==='won',
   wing:s.ending>=C.vega+1.4,convoy:s.ending>=C.convoy-2.6},dt);
 }
 function shake(amount){if(presentation)presentation.timeline.state.shake=Math.max(presentation.timeline.state.shake,amount);}
 function sceneSounds(from,to,cues){for(const [at,name,gain,pan=0,quake=0]of cues)if(from<at&&to>=at){if(name)audio.play(name,{gain,pan});if(quake)shake(quake);}}
 const openingCues=[[Stage.HOP[0],'jump',.3],[Stage.HOP[1],'land',.4],[Stage.IGNITE,'distant',.26],[Stage.GO,'rocket',.34,0,.2],[Stage.LIFT+.3,'rocket',.2,0,.25],[Stage.LIFT+1.1,'armorImpact',.2]],
  endingCues=[[C.sea-3.2,'steelTear',.4,0,.3],[C.sea-Cenit.collapseLength,'titanBlast',.5,0,.6],[C.sea-Cenit.collapseLength+.15,'splash',.7,0,.4],[C.vega,'rocket',.3,-.7],[C.convoy-2,'distant',.2,.4],[C.convoy+.9,'rocket',.32,0,.15]];
 const hits={gun:['rifle',.22],missile:['rocket',.6],hurt:['coverHit',.62],battery:['grenade',.3],blast:['explosion',.6],cenitCharge:['orbital',.31],cenitVolley:['rocket',.4],cenitDown:['titanBlast',.82],hullBreak:['steelTear',.7],boss:['orbital',.62]};
 const Ala=window.ArcadeCenitAla,wing=()=>Ala.alive(s),Port=window.ArcadeCenitPuerto,ship=()=>Port.alive(s);
 let clankAt=-1;
 function react(ev){
  if(ev.type==='capsule'){if(ev.act==='take'){notify(ev.text);audio.play(ev.kind==='hull'?'heal':'reload',{gain:.45});save();}else{notify('Suministro de Vega por delante · Atraviésalo');audio.play('uiMove',{gain:.4});}}
  if(ev.type==='ala'){const sound={gun:['rifle',.3],drop:['grenade',.35],tail:['uiMove',.4],mines:['armorImpact',.35],fan:['orbital',.25]}[ev.act];if(sound)audio.play(sound[0],{gain:sound[1]});
   if(ev.act==='enter'){presentation?.intro('ALA NEGRA','Bombardero de escolta · Siembra minas en tu ruta');audio.play('distant',{gain:.5});}
   if(ev.act==='fury'){presentation?.phase('ALA NEGRA HERIDA','Pierde un motor y dispara más');audio.play('steelTear',{gain:.4});shake(.4);}
   if(ev.act==='down'){presentation?.defeat('ALA NEGRA DERRIBADA','La caldera queda abierta hacia el Cénit');audio.play('titanBlast',{gain:.5});shake(.8);save();}
   if(ev.act==='flee')notify('El Ala Negra se retira · El Cénit está cerca');}
  if(ev.type==='duquesa'){const sound={salva:['uiMove',.4],morteros:['armorImpact',.35],abanico:['orbital',.25],muro:['orbital',.35],espiral:['orbital',.3]}[ev.act];if(sound)audio.play(sound[0],{gain:sound[1]});
   if(ev.act==='enter'){presentation?.intro('LA DUQUESA DE HIERRO','Buque hermano de la Reina · Cierra la salida del puerto');audio.play('distant',{gain:.55});shake(.4);}
   if(ev.act==='part'){audio.play('steelTear',{gain:.4});shake(.35);save();}
   if(ev.act==='open'){presentation?.phase('SIN CAÑONES','El puente queda al descubierto: apunta a la luz violeta');shake(.5);}
   if(ev.act==='down'){presentation?.defeat('LA DUQUESA SE HUNDE','El puerto se queda sin barco');audio.play('titanBlast',{gain:.6});shake(1);save();}}
  if(ev.type==='cenitTurret'){notify(ev.left?'Torreta destruida · Quedan '+ev.left:'Sin torretas · El núcleo se abre');audio.play('steelTear',{gain:.45});shake(.5);save();}
  if(ev.type==='cenitHangar')audio.play('rocket',{gain:.25});if(ev.type==='clank'&&!(clankAt>s.t-.25&&clankAt<=s.t)){clankAt=s.t;audio.play('armorImpact',{gain:.12});}
  if(hits[ev.type]){const [name,gain]=hits[ev.type];audio.play(name,{gain});}
  if(ev.type==='radio')notify(ev.text);
  if(ev.type==='rearWing')notify('Cazas a tus seis · Van a adelantarte');
  if(ev.type==='departed')save();
  if(ev.type==='hurt')shake(.3);
  if(ev.type==='relay'){notify(ev.left?'Antena destruida · Quedan '+ev.left+' · Turbo lleno':'Tres antenas menos · El Cénit tarda más en fijarte');audio.play('steelTear',{gain:.4});shake(.35);}
  if(ev.type==='boss'){presentation?.intro('EL CÉNIT','Fortaleza sin tripulación · Seis torretas guardan el núcleo');shake(.4);}
  if(ev.type==='cenitStage'){presentation?.phase(ev.stage===2?'ALAS SIN TORRETAS':'NÚCLEO ABIERTO',ev.stage===2?'Abre el hangar y fija su lanza: rompe las dos torretas de arriba':'Los testigos dicen su nombre: dispara al ojo violeta');audio.play('steelTear',{gain:.5});shake(.6);}
  if(ev.type==='cenitDown'){pointer?.release();presentation?.defeat('EL CÉNIT HA CAÍDO','La Orden de cierre queda sin cumplir');shake(1);}
  if(ev.type==='hullBreak')shake(.9);
  if(ev.type==='points'){score.total+=ev.points;ArcadeProgression.credit(profile,ev.points);save();}
  if(ev.type==='checkpoint'){audio.play('pickup',{gain:.5});save();}
  if(ev.type==='won'){ArcadeCampaign.markCompleted(store,10);clear();s.ending=0;save();}
 }
 // Ventaja secreta de este mundo (secrets.js): un globo a la deriva, en el borde del mapa y lejos de las antenas.
 const BALLOON={x:-84,y:30,z:2310},stash=window.ArcadeSecrets?.hold({id:'m10',profile,player:p,encounter:e,notify,play:(name,o)=>audio.play(name,o),save});
 function balloon(cam){
  if(!stash||!cam||opening()||ending()||stash.gone||Math.abs(BALLOON.z-s.player.z)>260)return;const at=ArcadeHorizonRenderer.project(cam,BALLOON);if(!at)return;
  const k=ctx.canvas.width/960,sway=Math.sin(s.t*1.3)*4*k;ctx.save();if(!stash.found)ArcadeSecrets.hide(ctx,'globo',at[0]+sway,at[1]+24*k,{scale:.62*k});stash.draw(ctx,at[0]+sway,at[1]+30*k,40*k);ctx.restore();
 }
 function update(dt){
  if(!locked())stash?.step(dt,s.blend<.4?Math.hypot(s.player.x-BALLOON.x,s.player.z-BALLOON.z):1e9,11,95);
  ArcadeProgression.tickProtection(p,dt);ArcadeDeveloperMode.tick(p,e);const dev=ArcadeDeveloperMode.options?.();s.god=!!dev?.god;if(dev?.resources){s.boost=1;s.usingBoost=false;}
  narrate(dt);noticeAge=Math.max(0,noticeAge-dt);s.kit=ArcadeProgression.vehicle(profile);const boss=carrier();
  audio.music?.follow?.(dt,p,e,{quiet:opening(),boss:(!!boss&&!falling())||!!ship(),victory:ending(),pressure:s.boosting||s.enemies.some(n=>n.hp>0&&World.targetInfo(s.player,n).d<120)});
  if(ending()){
   const from=s.ending;World.homeward(s,dt,renderer?.wet);sceneSounds(from,s.ending,endingCues);
   audio.loop('jetpack',.16*(1-Stage.ending(s.ending).dark),0,Math.max(.45,s.speed/76));
   if(s.ending>=Stage.ENDING)finish();
  }else{
   const scene=opening()?s.opening:null;
   if(scene!==null){const h=Stage.intro(scene).hero;Object.assign(p,{vx:h.vx,vy:h.vy,grounded:h.grounded,facing:1});ArcadeSoldierAnimation.advanceWalk(p,dt);}
   const events=World.update(s,locked()?{}:orders(),dt);
   if(scene!==null)sceneSounds(scene,s.opening??Stage.INTRO,openingCues);
   audio.loop('jetpack',scene!==null&&scene<Stage.IGNITE?0:.19,0,Math.max(.45,s.speed/76));
   if(s.phase==='lost')e.dead=true;
   for(const ev of events)react(ev);
  }
  indicators?.update(dt,combatView());
  queue.clear();if(e.dead){audio.loop('jetpack',0);pause();return;}age+=dt;if(age>3){age=0;save();}
 }
 // ── Lo que los indicadores comunes necesitan saber: el avión y sus enemigos, en la pantalla ──
 const pilot={x:480,y:340,form:'jet',grounded:true,vx:0},hull={hp:100,maxHp:100,shotSerial:0,cooldown:0,weaponAction:{duration:2.2}},siteSize={w:13,h:13},bossSize={w:96*Cenit.SCALE,h:42*Cenit.SCALE},shipSize={w:44,h:120};
 for(const m of Cenit.fleet)m.size={w:m.span,h:m.span*.62};
 function combatView(){
  const W=canvas.width,H=canvas.height,cam=Lens.camera(s,W,H),u=s.player,spot=n=>{const v=Lens.view(cam,n.x,n.y,n.z);if(v[2]<2)return null;const at=Lens.project(cam,n);return at&&{x:at[0],y:at[1],scale:cam.lens/v[2],depth:v[2]};};
  const jet=spot(u);if(jet){pilot.x=jet.x;pilot.y=jet.y;}pilot.hitDirection=s.impact&&s.impact.until>s.t?-s.impact.side:0;
  hull.hp=s.hp;hull.shotSerial=s.shotSerial||0;hull.cooldown=Math.max(0,s.missile);
  const side=n=>clampSide(((n.x-u.x)*Math.cos(u.yaw)-(n.z-u.z)*Math.sin(u.yaw))/30);
  const units=[...s.enemies.filter(n=>n.defeat==null&&n.hp>0),...s.sites.filter(n=>near(n,118))];
  for(const n of units){n.side=side(n);n.size=n.kind==='carrier'?bossSize:n.kind==='bomber'?Ala.SIZE:n.kind==='duquesa'?shipSize:n.kind==='relay'||n.kind==='battery'||n.kind==='gun'?siteSize:Cenit.model(n).size;}
  const list=scope.read(units,spot,W,H),boss=list.find(v=>['carrier','bomber','duquesa'].includes(v.source.kind));
  return{player:pilot,encounter:hull,foot:46,matter:'metal',enemies:list.filter(v=>v!==boss),bosses:boss?[{unit:boss,name:boss.source.kind==='bomber'?'Ala Negra':boss.source.kind==='duquesa'?'Duquesa de Hierro':'El Cénit'}]:[]};
 }
 const clampSide=v=>Math.max(-1,Math.min(1,v));
 function missionProgress(){
  if(opening()||ending()||e.dead)return null;
  const boss=carrier(),lead=ship(),free=s.route>=World.turnAt,value=boss?.75+.25*(1-boss.hp/boss.maxHp):free?.5+.25*Math.min(1,s.flightTime/32):.5*s.route/World.turnAt;
  return{axis:'x',value,label:boss?'CÉNIT · FASE '+(boss.stage||1)+' / 3':free?'CALDERA · VUELO LIBRE':lead?'PUERTO · DUQUESA DE HIERRO':s.route>=Port.PORT[0]-120?'PUERTO DEL CONSORCIO':(s.route>=Port.SEA[0]+100?'RUTA DE CARGUEROS · ':'ARCHIPIÉLAGO · ')+Math.max(0,Math.ceil(World.turnAt-s.route)).toLocaleString('es-CO')+' m',
   objective:boss?boss.stage>2?'Dispara al núcleo del Cénit':'Destruye las torretas del Cénit: '+(boss.turrets||[]).filter(q=>q.hp<=0).length+' / 6':lead?Port.exposed(lead)?'Dispara al puente de la Duquesa':'Destruye los cañones de la Duquesa: '+lead.parts.filter(q=>q.kind==='gun'&&q.hp<=0).length+' / 4':wing()?'Derriba el Ala Negra':free?'Derriba la escolta hasta que aparezca el Cénit':s.blind<3?'Destruye las antenas: '+s.blind+' / 3':'Sigue hasta la caldera',
   marks:[{at:.5*Port.BOSS/World.turnAt,icon:'skull',done:s.puerto==='libre'},...s.sites.filter(n=>n.kind==='relay').map(n=>({at:.5*n.z/World.turnAt,icon:'tower',done:n.hp<=0})),{at:.5,icon:'flag',done:s.checkpoint>=1},{at:.6,icon:'skull',done:s.awards.has('ala-negra')},{at:.75,icon:'flag',done:s.checkpoint>=2},{at:.985,icon:'skull',done:!!boss&&boss.hp<=0}]};
 }
 const acting=()=>started&&!opening()&&!ending()&&!falling()&&!e.dead;
 function drawIndicators(){if(acting())indicators?.draw(ctx,{...combatView(),camera:{x:0,y:0},zoom:1,pointer:pointer?.cursor||null});}
 function showIndicators(){indicators?.panels({player:pilot,encounter:hull});indicators?.progress(missionProgress());}
 const hints={fan:'Abanico · Pasa entre las balas.',sweep:'Barrido · Muévete en contra del fuego.',cross:'Fuego cruzado · Quédate en el centro y sube.',lance:'Lanza de plasma · Cambia de altura.',ring:'Anillo de plasma · Sal por el lado abierto.'};
 function context(){
  if(noticeAge>0)return notice;
  const boss=carrier();if(boss)return boss.lockPulse>0?'¡Te ha fijado! Vira o cambia de altura ya.':hints[boss.attack]||(boss.stage>2?'Núcleo abierto: dispara al ojo violeta.':'El casco rebota las balas: apunta a las torretas.');
  const lady=ship();if(lady)return{salva:'Cañones · No te quedes quieto.',morteros:'Morteros · Sal de donde estabas.',abanico:'Abanico · Busca el hueco entre las balas.',muro:'Muro de fuego · Colócate en el hueco.',espiral:'Espiral · Aléjate del barco y pasa entre las balas.'}[lady.move]||(Port.exposed(lady)?'El puente está al descubierto: dispárale.':'Rompe sus cuatro cañones para abrir el puente.');
  const lead=wing();if(lead)return{tail:'Torreta de cola · Muévete en zigzag.',mines:'Minas con globo · Dispárales o rodéalas.',fan:'Abanico · Busca el hueco entre las balas.'}[lead.move]||'Ponlo en el centro y dispara: el misil también lo fija.';
  if(s.hp<=35)return'Blindaje bajo · Las antenas y los botiquines lo reparan';
  if(s.blend>0)return s.blend<1?'Cambio de vista · Arriba sube el morro, abajo lo baja':'Vira a los lados · Arriba sube, abajo baja · El misil sale con el blanco fijado';
  if(s.route<700)return document.documentElement.classList.contains('mobile-play')?'Apunta tocando la pantalla · Misil al fijar el blanco':'Clic dispara · Clic derecho misil · Espacio turbo';
  return s.sites.some(n=>n.kind==='relay'&&near(n,118))?'Antena a la vista · Apúntale con el puntero':'Las plataformas del mar también disparan';
 }
 function bossBar(){const b=carrier()||wing()||ship(),bar=$('boss-fill').parentElement;$('boss-hud').hidden=!b||ending();if(!b)return;
  const max=Math.ceil(b.maxHp),hp=Math.max(0,Math.ceil(b.hp));const lead=b.kind==='bomber';$('boss-title').textContent=lead?'SUBJEFE · ALA NEGRA':b.kind==='duquesa'?'SUBJEFE · DUQUESA DE HIERRO':'JEFE FINAL · EL CÉNIT · FASE '+(b.stage||1)+' / 3';$('boss-value').textContent=hp+' / '+max;$('boss-fill').style.width=100*b.hp/b.maxHp+'%';bar.setAttribute('aria-label',lead?'Vida del Ala Negra':b.kind==='duquesa'?'Vida de la Duquesa de Hierro':'Vida del Cénit');bar.setAttribute('aria-valuemax',max);bar.setAttribute('aria-valuenow',hp);}
 function fireMissile(){if(playable())queue.add('missile');canvas.focus({preventScroll:true});}
 function cabinView(){
  const wait=Math.max(0,s.missile),fixed=s.lockTime>=1,ready=wait<=0,turbo=s.boosting?'Activo':s.usingBoost?'Suelta y recarga':Math.round(s.boost*100)+' %',full=2.2*(window.ArcadeBalance?.get('vehicles.torpedo')??1);
  const state=!ready?wait.toFixed(1).replace('.',',')+' s':fixed?'FIJADO':'Busca blanco',speed=Math.round(s.speed*12);
  p.cockpit={fire:'Cañones',jump:'Turbo',hook:ready?'Misil':'Misil '+Math.ceil(wait)+' s',weapon:'Cañones · ∞',status:'Misil: '+state.toLowerCase(),gauge:'Turbo '+Math.round(s.boost*100)+'%',aux:'Altura '+Math.round(s.player.y*10)+' m',hull:Math.ceil(s.hp),stick:s.blend>.5?'VIRAR · SUBIR Y BAJAR':'MANIOBRAR'};
  return{label:'BLINDAJE',hull:s.hp,max:100,weapon:'Cañones gemelos',unit:'Fuego continuo',gauge:{label:'TURBO',value:s.boost},aux:{label:'MISIL',ready,left:wait},status:speed+' km/h · Altura '+Math.round(s.player.y*10)+' m · Mejoras del avión en la tienda (ESC)',
   slots:[{id:'gun',key:'CLIC',icon:'bullet',name:'Cañones gemelos',status:'∞',ratio:1,active:s.gun>.04},{id:'missile',key:'E',icon:'rocket',name:'Misil guiado',status:state,ratio:ready?s.lockTime:1-wait/full,active:ready&&fixed,onUse:fireMissile},{id:'turbo',key:'ESP',icon:'fuel',name:'Turbo',status:turbo,ratio:s.boost,active:s.boosting}]};
 }
 function ui(){
  const guided=opening()||ending();host.classList.toggle('road-cinematic',guided);const view=cabinView();
  hud.update(locked());wheel.update(p.form,true,true,p.zombieUnlocked,p.formCooldown,p.robotUnlocked,p.tankUnlocked,p.fighterUnlocked,p.heroUnlocked);cabin.update(view);
  const info=missionProgress(),downed=count('wing');
  $('stars-two').textContent=downed+(downed===1?' derribo':' derribos')+' · '+s.blind+' / 3 antenas';
  $('region-two').textContent=carrier()?'Sobre la caldera · El Cénit':s.blend>=1?'Caldera · Vuelo libre':s.blend>0?'Cresta · Cambio de vista':opening()?'Aeródromo del archipiélago':ending()?'Rumbo a casa':s.route>=Port.PORT[0]-120?'Puerto del Consorcio':s.route>=Port.SEA[0]+100?'Ruta de los cargueros':'Archipiélago · Formación';
  $('route-two').value=info?info.value*100:ending()?100:0;$('distance-two').textContent=Math.round(s.speed*12)+' KM/H';
  $('context-two').textContent=context();$('state').textContent='Interceptor';$('hook-status').textContent='CLIC DERECHO · MISIL / ESPACIO · TURBO';bossBar();
 }
 // El cazador sobre la pista: el mismo dibujo que en las demás misiones, con los pies en el origen.
 function drawPilot(c,pose){ArcadeOilArt.player(c,{p:{...p,...pose,x:0,y:0,aim:{x:pose.facing||1,y:0},transform:0},gear:{e},crouch:false},images,{grace:0});}
 const sheets=['sea','freighter','yard','crane','duchess','deckgun','turret','bomber','balloon','capsule','sky','terrain','fleet','airFire','portraits',...Object.keys(ArcadeCenitArt.paths)];
 function image(id,path){return new Promise((resolve,reject)=>{const img=new Image();img.onload=()=>{images[id]=img;ArcadeLoading.step();resolve();};img.onerror=()=>reject(Error(path));img.src=path;});}
 function loadLevel(){if(loaded)return Promise.resolve(true);if(loading)return loading;
  ArcadeLoading.begin(sheets.length+ArcadeRigInterface.list(p).length,loadLevel);
  loading=Promise.all([ArcadeRigInterface.load(images,p,()=>ArcadeLoading.step()),...sheets.map(id=>image(id,Lens.paths[id]))]).then(()=>{
   renderer=Lens.create(ctx,images,{pilot:drawPilot});wheel.setSprites(images.soldier,SOLDIER_V2_FRAMES[0][0],images.wolf,ACTION_FRAMES.wolf[0][7]);
   canvas.width=960;canvas.height=540;warm();loaded=true;play.disabled=false;play.textContent='Despegar';ArcadeLoading.finish();mainMenu.ready({autoPlay:!!entry});ui();return true;
  }).catch(error=>{console.error(error);loading=null;ArcadeLoading.fail();mainMenu.fail();return false;});return loading;}
 // La primera vez que se pinta una hoja grande cuesta un tirón: se hace durante la carga.
 function warm(){ctx.save();ctx.globalAlpha=.004;for(const img of Object.values(images))if(img?.width)ctx.drawImage(img,0,0,img.width,img.height,0,0,96,96);ctx.restore();renderer.draw(s,null,null);}
 mainMenu.defer(loadLevel);if(entry)loadLevel();const budget=ArcadeFrameBudget.create();
 function frame(t){ArcadeDeveloperMode.poll();ArcadeControls.poll(t);const plan=budget.plan(t,{paused,hidden:document.hidden,width:960,height:540}),dt=Math.min(.08,(t-last)/1000||0);last=t;if(loaded){if(!paused&&!window.__hold){acc+=dt*(presentation?presentation.tick(dt):1)*(window.ArcadeBalance?.pace()??1);while(acc>=1/120){update(1/120);acc-=1/120;if(paused){acc=0;break;}}}else acc=0;if(plan.render)paint();story?.render(paused||opening());if(plan.hud){ui();showIndicators();}}requestAnimationFrame(frame);}requestAnimationFrame(frame);
 function bars(){const scene=opening()?Stage.intro(s.opening):ending()?Stage.ending(s.ending):null;if(!scene)return;
  ctx.save();ctx.setTransform(1,0,0,1,0,0);if(scene.dark>0){ctx.fillStyle='rgba(8,6,20,'+scene.dark+')';ctx.fillRect(0,0,960,540);}
  const top=Math.round(46*scene.bars),bottom=Math.round((ending()?22:58)*scene.bars);ctx.fillStyle='#05080d';ctx.fillRect(0,0,960,top);ctx.fillRect(0,540-bottom,960,bottom);
  if(scene.hint&&scene.bars>.9){ctx.fillStyle='#9fb4c4';ctx.font='10px monospace';ctx.textAlign='center';ctx.fillText('Espacio · Saltar la escena',480,540-Math.round(bottom/2)+3);}ctx.restore();}
 function paint(){balloon(renderer.draw(s,null,null));bars();
  if(opening()||ending())window.ArcadePixelCinema?.finish(ctx,{overlay:true});else window.ArcadePixelCinema?.release?.();
  presentation?.draw(ctx,960,540);drawIndicators();}
 if(window.ArcadeMissionKit&&new URLSearchParams(location.search).has('debug'))window.__game=ArcadeMissionKit.debug({ctx,images,player:p,stats:e,powers,profile,canvas,scope,get state(){return s;},set state(v){s=v;},get paused(){return paused;},get renderer(){return renderer;},revive},{step(dt){presentation?.tick(dt);update(dt);},dead:()=>paused||e.dead,redraw(){paint();ui();showIndicators();}});
})();
