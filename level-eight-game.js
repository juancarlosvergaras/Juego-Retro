(() => {
 'use strict';
  if(window.ArcadeCampaign?.guardEntry && !ArcadeCampaign.guardEntry('m8'))return;
 const $=id=>document.getElementById(id),canvas=$('level-two'),ctx=canvas.getContext('2d'),menu=$('level-two-menu'),play=$('play-two'),audio=ArcadeAudio.create();
 const soundEvents=window.ArcadeSoundEvents?.create?.(audio);
 // Informe previo y radio, compartidos con las misiones 1 a 4. Sin el módulo la misión funciona igual.
 const story=window.ArcadeMissionEightStory?.mount(canvas.parentElement);let briefed=false;
 const store=ArcadeDeveloperMode.storage(localStorage),key='cap-dollar.mission-eight.v1',entry=new URLSearchParams(location.search).get('entry'),fresh=entry==='select'||entry==='campaign';
 let saved={};try{if(!fresh)saved=JSON.parse(store.getItem(key)||'{}')||{};}catch{}
 const carry=ArcadeCampaign.loadout(store,fresh?'campaign':entry,saved),profile=ArcadeProgression.load(store),e=ArcadeMissionCombat.create(ArcadeCampaign.inventory(carry.inventory)),p=ArcadePhysics.createPlayer(),powers=ArcadePowers.create();
 if(carry.tankUnlocked)profile.tankUnlocked=true;if(carry.fighterUnlocked)profile.fighterUnlocked=true;if(carry.robotUnlocked)profile.robotUnlocked=true;if(carry.zombieUnlocked)profile.zombieUnlocked=true;if(fresh)ArcadeProgression.beginWorld(profile);ArcadeProgression.apply(profile,p,e,true);
 Object.assign(p,{x:200,y:414,lane:414,form:carry.form||'soldier',facing:1,grounded:false,jumps:0,jetpack:false,roadBoost:false,onMotorcycle:false,inSeaMission:false});
 if(!fresh&&saved.newYork&&!saved.dead&&Number.isFinite(carry.hp))e.hp=Math.max(1,Math.min(e.maxHp,carry.hp));
 ArcadeZombieForm.restoreBody(p,saved.form||p.form,true);
 if(!fresh&&!saved.dead&&Number.isFinite(saved.fuel))p.fuel=Math.min(p.fuelMax,Math.max(0,saved.fuel));
 p.formCooldown=Math.min(5,Math.max(0,Number(carry.formCooldown)||0));for(const [id,v]of Object.entries(carry.cooldowns||{}))if(Number.isFinite(v)&&v>0)powers.cooldowns[id]=v;
 let difficulty=ArcadeDifficulty.get(ArcadeDifficulty.load(store)),s=ArcadeNewYorkWorld.create(saved.newYork||{},difficulty.health);if(saved.dead)s=ArcadeNewYorkWorld.retry(s);
 ArcadeNewYorkWorld.configure(s,p,e);
 ArcadeDifficulty.applyPlayerDamage(e,difficulty.id);let score={total:carry.score||0},paused=true,started=false,loaded=false,loading=null,renderer,last=0,acc=0,age=0,noticeAge=0,notice='',mainMenu=null,leaving=false,arcade=null;const images={},keys=new Set(),queue=new Set(),pointers=new Set();
 ArcadeProgression.protect(p,saved.dead?ArcadeProgression.RESPAWN_SECONDS:(saved.respawnProtection||0));
 ArcadeDeveloperMode.prepare(profile,p,e,powers);
 function save(){if(leaving||!started)return;if(e.dead)ArcadeProgression.loseLife(profile,e,key);try{profile.shield=p.shield;ArcadeProgression.save(profile,store);const shared=ArcadeCampaign.snapshot(p,e,score,powers);store.setItem(key,JSON.stringify({...shared,respawnProtection:p.respawnProtection,dead:e.dead,newYork:ArcadeNewYorkWorld.snapshot(s,p)}));ArcadeCampaign.write(store,{...shared,level:8,arrival:false,complete:s.complete});}catch{}}
 function notify(text){notice=text;noticeAge=3;}
 function locked(){return paused||s.intro<4||s.travel>=0||s.ending>=0||p.transform>0||!!arcade?.active;}
 function switchForm(target){if(locked())return;p.previousForm=p.form;if(ArcadeZombieForm.change(e,p,target)){notify(ArcadeZombieForm.label(p.form)+' · Nueva York'+' · T en 5 s');save();}else if(p.formCooldown>0)notify('Transformación en '+Math.ceil(p.formCooldown)+' s');}
 const wheel=ArcadeCharacterWheel.create($('characters-two'),switchForm);
 function chooseWeapon(slot){if(locked())return;if(ArcadeArsenal.selectWeapon(e.inventory,slot,p.form))save();}
 function cyclePower(){if(locked())return;const list=profile.owned;profile.equipped=list[(list.indexOf(profile.equipped)+1)%list.length]||null;save();}
 const hud=ArcadeMissionHud.create({player:p,encounter:e,profile,powers,canvas,audio,score:()=>score.total,onSelect:chooseWeapon,onPower:()=>{if(!locked())queue.add('power');},onCycle:cyclePower,onPersist:save});
 const dock=ArcadeRobotForm.installDock(p,e,save);
 function clear(){keys.clear();queue.clear();pointers.clear();}
 function pause(){if(!loaded)return;paused=true;clear();audio.setRunning(false);save();menu.hidden=false;canvas.inert=true;$('pause-options').hidden=false;$('level-two-title').textContent=e.dead?'Has caído en Nueva York':'Partida en pausa';$('level-two-message').textContent=e.dead?'Vuelve al último checkpoint con tus armas y mejoras.':'La misión queda detenida mientras consultas el menú.';play.textContent=e.dead?'Volver al CHECK POINT':'Continuar';if(e.dead)ArcadeProgression.showGameOver(document,profile);play.focus();}
 // La detención del Comandante enlaza con la salida hacia el delta.
 function finale(){audio.setRunning(false);$('victory-screen').hidden=false;$('victory-next').focus();}
 function finish(){ArcadeCampaign.markCompleted(store,8);paused=true;clear();save();canvas.inert=true;if(!$('victory-screen').hidden||story?.briefingOpen())return;
  audio.setRunning(!!story?.finale);
  if(story?.finale){story.finale({store,player:p,stats:[['Puntuación final',(score.total||0).toLocaleString('es-CO')],['Estrellas en Nueva York',s.stars.size+' / 4'],['Policías a tu lado',String(s.allies.filter(a=>a.joined&&a.hp>0).length)]],audio},finale);return;}
  if(window.ArcadeMissionResults?.show){ArcadeMissionResults.show({kicker:'MISIÓN 08 COMPLETADA',title:'NUEVA YORK LIBERADA',epilogue:story?.epilogue||'',stats:[['Puntos',(score.total||0).toLocaleString('es-CO')],['Estrellas',s.stars.size+' / 4'],['Policías a tu lado',String(s.recruited.size)],['Próximo destino','Delta de Hierro']],next:{label:'Continuar',run:finale},retry:{label:'Repetir misión',run:()=>$('victory-replay').click()}});return;}
  finale();}
 play.onclick=()=>{if(!loaded||story?.briefingOpen())return;if(ArcadeProgression.restartLives(profile,store,key)){leaving=true;location.assign('level-eight.html?entry=select');return;}if(s.complete){audio.unlock();finish();return;}
  // Una partida nueva abre con el informe animado; reanudar o volver de la pausa va directo a la calle.
  if(story&&!briefed&&!e.dead&&s.intro===0){briefed=true;menu.hidden=true;story.briefing(()=>play.click());return;}
  if(e.dead){s=ArcadeNewYorkWorld.retry(s);e.dead=false;e.hp=e.maxHp;ArcadeNewYorkWorld.configure(s,p,e);e.lifeLost=false;ArcadeProgression.protect(p);p.transform=0;p.hurt=0;e.robotWait=null;powers.beams=[];powers.drones=[];powers.turrets=[];powers.effects=[];}
  started=true;paused=false;clear();menu.hidden=true;canvas.inert=false;audio.unlock();audio.setRunning(true);canvas.focus();save();if(entry)history.replaceState(null,'','level-eight.html');};
 $('pause-two').onclick=()=>paused?play.click():pause();$('show-shortcuts').onclick=()=>{$('shortcuts').hidden=!$('shortcuts').hidden;};$('restart').onclick=()=>{save();leaving=true;location.assign('level-eight.html?entry=select');};
 mainMenu=ArcadeMainMenu.create({mission:8,resumeAvailable:!!saved.newYork,soundControls:document.querySelector('.sound-controls'),tutorial:ArcadeTutorial.create(store),difficulty:ArcadeDifficulty.load(store),onPlay(){play.click();},onPause(){pause();menu.hidden=true;},onSound(){audio.setRunning(false);},onSelectMission(){save();leaving=true;},onDifficulty(id){const next=ArcadeDifficulty.get(id),ratio=next.health/s.difficulty;for(const n of [...s.enemies,s.boss]){n.hp*=ratio;n.maxHp*=ratio;}s.difficulty=next.health;difficulty=next;ArcadeDifficulty.applyPlayerDamage(e,next.id);return ArcadeDifficulty.save(id,store);}});
 $('open-main-menu').onclick=()=>mainMenu.show();$('victory-next').onclick=()=>{save();leaving=true;location.assign(ArcadeCampaign.enterRoute(9,store,p,e,score,powers));};$('victory-menu').onclick=()=>{save();leaving=true;location.assign('index.html');};$('victory-replay').onclick=()=>{save();leaving=true;location.assign('level-eight.html?entry=select');};
 let queuedAim=null;
 function press(code){if(paused||arcade?.active||story?.briefingOpen())return;keys.add(code);if(locked())return;if(code==='Space')queue.add('jump');if(code==='ArrowUp'||code==='KeyW')queue.add('interact');if(code==='KeyE')queue.add('hook');if(code==='KeyF')queue.add('jet');if(code==='KeyT')switchForm();if(code==='KeyG')queue.add('power');if(code==='KeyH')cyclePower();if(code==='KeyL'&&p.form==='robot'){ArcadeRobotForm.cycle(e.inventory);save();}if(code==='KeyL')queue.add('kick');if(ArcadeArsenal.fireKeys.includes(code)){queue.add('fire');queuedAim=ArcadeArsenal.aimDirection(ArcadeArsenal.aimInput(controls()),p.facing);}if(/^Digit[1-9]$/.test(code))chooseWeapon(Number(code.slice(-1)));if(code==='BracketLeft'||code==='BracketRight'){const a=e.inventory.owned.filter(s=>ArcadeArsenal.canEquip(p.form,s)).sort((x,y)=>x-y);if(a.length)chooseWeapon(a[(a.indexOf(e.inventory.selected)+(code==='BracketRight'?1:-1)+a.length)%a.length]);}}
 window.addEventListener('keydown',ev=>{if(arcade?.active||mainMenu.isOpen()||!$('victory-screen').hidden||window.ArcadeMissionResults?.isOpen?.()||story?.briefingOpen())return;const code=ArcadeArsenal.controlCode(ev);if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Space',...ArcadeArsenal.fireKeys].includes(code))ev.preventDefault();if(code==='Escape'||code==='KeyP'){paused?play.click():pause();return;}if(!ev.repeat)press(code);});
 window.addEventListener('keyup',ev=>{keys.delete(ArcadeArsenal.controlCode(ev));keys.delete(ev.code);});
 for(const b of document.querySelectorAll('[data-key]')){b.addEventListener('pointerdown',ev=>{ev.preventDefault();b.setPointerCapture(ev.pointerId);press(b.dataset.key);});for(const kind of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(kind,()=>keys.delete(b.dataset.key));}
 canvas.addEventListener('pointerdown',ev=>{if(ev.button!==0||locked())return;ev.preventDefault();canvas.focus();canvas.setPointerCapture(ev.pointerId);pointers.add(ev.pointerId);queue.add('fire');});for(const kind of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(kind,ev=>pointers.delete(ev.pointerId));
 window.addEventListener('blur',()=>{if(!paused)pause();});document.addEventListener('visibilitychange',()=>{if(document.hidden&&!paused)pause();});window.addEventListener('pagehide',save);
 function controls(){return ArcadeControls.decorate({left:keys.has('KeyA')||keys.has('ArrowLeft'),right:keys.has('KeyD')||keys.has('ArrowRight'),up:keys.has('KeyW')||keys.has('ArrowUp'),down:keys.has('KeyS')||keys.has('ArrowDown'),run:keys.has('ShiftLeft')||keys.has('ShiftRight'),jumpPressed:queue.has('jump'),hookPressed:queue.has('hook'),hookHeld:keys.has('KeyE'),jetpackPressed:queue.has('jet'),kick:p.form!=='robot'&&(queue.has('kick')||keys.has('KeyL')),power:queue.has('power')||keys.has('KeyG'),...ArcadeArsenal.triggerInput(keys,pointers.size>0,queue.has('fire'))});}
 function interact(){if(locked())return;const result=ArcadeNewYorkWorld.interact(s,p);if(result==='arcade'){paused=true;clear();audio.setRunning(false);save();menu.hidden=true;canvas.inert=true;arcade.show();}else if(result==='street'){clear();e.bullets=[];p.rope=null;p.jetpack=false;p.burrow=null;save();}}
 arcade={active:false};$('mall-interact').onclick=interact;
 // La radio sigue lo que ocurre en la ciudad; el contexto solo lleva datos sencillos.
 function narrate(dt){if(!story)return;const b=s.boss,playing=s.intro>=4&&s.ending<0,street=playing&&s.floor<2,plaza=s.floor===2&&s.ending<0;
  story.update({playing,floor:s.floor,x:p.x,hp:e.hp,
   traffic:street&&s.traffic.some(car=>car.warn&&Math.abs(p.x-car.center)<420),
   soldiers:street?s.enemies.filter(n=>n.hp>0&&Math.abs(n.x-p.x)<480).length:0,
   policeNear:street&&s.allies.some(a=>!a.joined&&Math.abs(a.x-p.x)<420),allies:s.recruited.size,
   bossActive:plaza&&b.active&&b.stage===1&&!b.invulnerable&&b.phase!=='arrival',retreat:plaza&&!!b.invulnerable,
   titan:plaza&&b.stage===2&&b.phase!=='robotArrival',titanHalf:plaza&&b.stage===2&&b.hp>0&&b.hp<=b.maxHp/2,
   bossDown:s.ending>=1},dt);}
 function update(dt){ArcadeProgression.tickProtection(p,dt);ArcadeDeveloperMode.tick(p,e);const input=controls();narrate(dt);ArcadeZombieForm.tick(p,dt);for(const k of ['transform','claw','kick','healGlow'])p[k]=Math.max(0,(p[k]||0)-dt);noticeAge=Math.max(0,noticeAge-dt);
  audio.music?.follow?.(dt,p,e,{quiet:s.intro<4||s.travel>=0,boss:s.boss.active,victory:s.ending>=0});
  if(queue.has('interact')){interact();queue.delete('interact');if(arcade.active)return;}
  if(s.intro>=4&&s.travel<0&&s.ending<0){const actual=p.transform>0?{}:input;ArcadeArsenal.playerAim(p,actual,{queuedAim,turn:false});s.mode=ArcadePhysics.step(p,ArcadeArsenal.movementInput(p,actual),dt,s.geometry.platforms,{anchors:[],ladders:[]});p.crouching=!!s.mode.crouching;p.aimHeight=p.crouching?20:28;if(p.aim.x&&p.form!=='wolf'&&!p.rope)p.facing=Math.sign(p.aim.x);ArcadeSoldierAnimation.advanceWalk(p,dt);
   ArcadeNewYorkWorld.updateCamera(s,p);
   const message=ArcadeMissionCombat.update(e,p,actual,dt,s.geometry.platforms,powers,profile,{left:s.camera.x,right:s.camera.x+960,top:0,bottom:540},(source,sound)=>audio.play(sound,ArcadeSoundEvents.spatial(source,p)));if(message)notify(message);ArcadePhysics.updateIdle(p,actual,dt);
  }
  const events=ArcadeNewYorkWorld.update(s,p,e,input,dt);for(const ev of events){
   if(ev.type==='streetSound'){const pos=ArcadeSoundEvents.spatial({x:ev.x,y:p.y},p);audio.play(ev.name,{...pos,gain:pos.gain*(ev.gain??1)});}
   if(ev.type==='collapseSound')audio.play(ev.name,{gain:ev.gain,pan:.12});
   if(ev.type==='trafficHorn')audio.play('carHorn',{gain:.48,pan:Math.max(-1,Math.min(1,(ev.x-p.x)/240))});if(ev.type==='phase'){notify(ev.text);save();}if(ev.type==='points'){score.total+=ev.amount;ArcadeProgression.credit(profile,ev.amount);notify(ev.text+' · +'+ev.amount);save();}if(ev.type==='checkpoint'){if(!ev.keepPowers){powers.beams=[];powers.drones=[];powers.turrets=[];powers.effects=[];}notify(ev.text);audio.play('pickup',{gain:.5});save();}if(ev.type==='pickup'){notify(ev.text);save();}if(ev.type==='ending'){powers.beams=[];powers.drones=[];powers.turrets=[];powers.effects=[];audio.loop('jetpack',0);audio.loop('flame',0);save();}if(ev.type==='complete')finish();}
  if(s.intro>=4&&s.travel<0&&s.ending<0)soundEvents?.update({player:p,encounter:e,powers,dischargesHandled:true},dt);
  queue.clear();queuedAim=null;if(e.dead){p.jetpack=false;pause();return;}age+=dt;if(age>2){age=0;save();}
 }
 function ui(){const cinematic=s.intro<4||s.travel>=0||s.ending>=0;document.querySelector('.viewport').classList.toggle('road-cinematic',cinematic);hud.update(locked());dock();wheel.update(p.form,true,locked(),p.zombieUnlocked,p.formCooldown,p.robotUnlocked,p.tankUnlocked,p.fighterUnlocked,p.heroUnlocked);
  $('stars-two').textContent='★ '+s.stars.size+' / 4';$('region-two').textContent=ArcadeNewYorkWorld.names[s.floor];$('route-two').max=3;$('route-two').value=s.floor+p.x/ArcadeNewYorkWorld.widths[s.floor];$('distance-two').textContent=s.floor===2?'PLAZA FINAL':'SECTOR '+(s.floor+1)+' / 3';const shop=false,stairs=s.floor<2&&p.x>ArcadeNewYorkWorld.widths[s.floor]-260;const button=$('mall-interact');button.hidden=locked()||!p.grounded||!!p.burrow||!shop&&!stairs;button.textContent=s.floor===0?'↑ Hacia Midtown':'↑ Entrar a la plaza';$('context-two').textContent=noticeAge>0?notice:shop?'↑ Tienda Arcade · Tres minijuegos originales':stairs?'↑ Avanza al siguiente distrito':s.floor===2?'Comandante: esquiva sus ráfagas. Robot: salta las ondas y evita las marcas.':'Cruces: espera la señal o salta los carros · Acércate a los policías →';$('state').textContent=ArcadeZombieForm.label(p.form);$('hook-status').textContent=p.form==='soldier'?'E · GANCHO / F · JETPACK':'T · CAMBIAR FORMA';$('boss-hud').hidden=!s.boss.active||s.ending>=0;$('boss-title').textContent=s.boss.invulnerable?'TRANSICIÓN · ABORDANDO EL ROBOT':s.boss.stage===1?'JEFE · EL COMANDANTE':'JEFE · TITÁN DE ACERO';$('boss-value').textContent=Math.ceil(s.boss.hp)+' / '+Math.ceil(s.boss.maxHp);$('boss-fill').style.width=100*s.boss.hp/s.boss.maxHp+'%';const bar=$('boss-fill').parentElement;bar.setAttribute('aria-label',s.boss.stage===1?'Vida del Comandante':'Vida del Titán de Acero');bar.setAttribute('aria-valuemax',s.boss.maxHp);bar.setAttribute('aria-valuenow',s.boss.hp);
 }
 const paths=ArcadeNewYorkRenderer.paths;
 function loadLevel(){if(loaded)return Promise.resolve(true);if(loading)return loading;const useZombie=p.zombieUnlocked||p.form==='zombie';
    const levelArt=Object.entries(paths).filter(([key])=>useZombie||!/^zombie[A-Z]/.test(key));
    ArcadeLoading.begin(levelArt.length,loadLevel);loading=Promise.all([ArcadeAdvancedForms.load(p),(p.robotUnlocked||p.form==='robot')?ArcadeRobotForm.load():null,...levelArt.map(([id,path])=>new Promise((resolve,reject)=>{const img=new Image();img.onload=()=>{images[id]=['city','midtown','plaza'].includes(id)?img:prepareWhiteDeath(img);ArcadeLoading.step();resolve();};img.onerror=()=>reject(Error(path));img.src=path;}))]).then(()=>{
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
    ArcadeLoading.finish();
    mainMenu.ready({autoPlay:!!entry});
    ui();
    return true;
  }).catch(error=>{console.error(error);loading=null;ArcadeLoading.fail();mainMenu.fail();return false;});return loading;}
 mainMenu.defer(loadLevel);if(entry)loadLevel();const budget=ArcadeFrameBudget.create();
 // Cámara cercana: personajes más grandes fuera de cinemáticas y jefes.
 const view=ArcadeFrameBudget.createView?.(1.55)||{limit:1,update(){},draw(c,w,h,x,y,f,d,paint){paint();}},stage=document.querySelector('.viewport'),closeUp=()=>!stage?.classList?.contains?.('road-cinematic')&&!!$('boss-hud')?.hidden;

 function frame(t){ArcadeDeveloperMode.poll();ArcadeControls.poll(t);const plan=budget.plan(t,{paused,hidden:document.hidden,width:960,height:540}),dt=Math.min(.08,(t-last)/1000||0);last=t;if(loaded){if(!paused){acc+=dt*(window.ArcadeBalance?.pace()??1);while(acc>=1/120){update(1/120);acc-=1/120;if(paused){acc=0;break;}}}else acc=0;if(plan.render){view.update(closeUp()?view.limit:1,dt);view.draw(ctx,960,540,p.x-s.camera.x,p.y-s.camera.y-30,p.facing||1,dt,()=>renderer.draw(ctx,s,p,e,powers,profile));}story?.render(paused||s.intro<4);if(plan.hud)ui();}requestAnimationFrame(frame);}requestAnimationFrame(frame);
})();
