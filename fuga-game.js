(()=>{
  'use strict';
  if(!ArcadeCampaign.guardEntry('fuga'))return;
  const $=id=>document.getElementById(id),canvas=$('road'),audio=ArcadeAudio.create();
  let touchPad,menu;
  const store=ArcadeDeveloperMode.storage(localStorage),keyboard=new Set(),touch=new Map();
  const profile=ArcadeProgression.load(store),retryKey='cap-dollar.fuga.retry.v1';
  let s=FugaRoad.create(),screen='loading',last=0,carry=0,endTime=0,renderer,padStart=false,padDrift=false,driftTap=false,stored=false;
  let difficulty=ArcadeDifficulty.load(store);
  const volume=$('sound-volume');
  volume.value=Math.round(audio.status().volume*100);volume.oninput=()=>audio.setVolume(volume.value/100);
  const active=()=>screen==='race'||screen==='ending';
  function sound(){const muted=audio.status().muted;$('audio').textContent=muted?'♫ Silenciado':'♫ Sonido';$('audio').setAttribute('aria-pressed',String(muted));}
  $('audio').onclick=()=>{audio.setMuted(!audio.status().muted);sound();};sound();
  function panel(id,tag,title,copy,button){screen=id;keyboard.clear();touchPad?.clear();touch.clear();driftTap=false;audio.setRunning(false);$('pause').disabled=true;$('panel').hidden=false;$('tag').textContent=tag;$('title').textContent=title;$('copy').textContent=copy;$('go').disabled=false;$('go').textContent=button;$('go').focus({preventScroll:true});}
  function drive(id){screen=id;carry=0;keyboard.clear();touchPad?.clear();touch.clear();$('panel').hidden=true;$('pause').disabled=false;audio.unlock();audio.setRunning(true);canvas.focus({preventScroll:true});}
  function start(fresh=false){
    const reset=ArcadeProgression.restartLives(profile,store,retryKey);
    let save;
    try{
      if(fresh)store.removeItem(retryKey);
      else if(!reset)save=JSON.parse(store.getItem(retryKey));
    }catch{}
    s=FugaRoad.resume(save);
    if(!fresh&&!reset&&(screen==='lost'||save))ArcadeProgression.protect(s);
    endTime=0;stored=false;
    $('notice').textContent=s.stage?'Vega · Retomamos desde la meta '+s.stage+'.':'Vega · Cruza las cuatro metas y atrapa al coupé en el puerto.';
    drive('race');
  }
  let pausedFrom='race';
  function suspend(){
    if(!active())return;
    pausedFrom=screen;screen='paused';keyboard.clear();touchPad?.clear();touch.clear();
    driftTap=false;audio.setRunning(false);
  }
  function pause(){if(active())menu.show();}
  function reward(id,points){
    const key='cap-dollar.fuga.prize.'+id;
    try{
      if(store.getItem(key))return;
      ArcadeProgression.credit(profile,points,{difficulty});
      if(ArcadeProgression.save(profile,store))store.setItem(key,'1');
    }catch{}
  }
  function checkpoint(){
    const save=FugaRoad.checkpoint(s);reward(s.stage,350);
    try{store.setItem(retryKey,JSON.stringify(save));}
    catch{$('notice').textContent='Sin espacio para guardar la meta.';return;}
    $('notice').textContent='Meta '+s.stage+' guardada · Reparación completa y nitro al máximo.';
  }
  function finishSave(){
    reward('finish',1000);
    const ok=grant();if(ok)try{store.removeItem(retryKey);}catch{}
    return ok;
  }
  function grant(){if(!profile.owned.includes('cloak')){profile.owned.push('cloak');profile.equipped='cloak';}return ArcadeProgression.save(profile,store);}
  function results(){
    if(!stored&&!finishSave()){panel('save','PREMIO PENDIENTE','Fugitivo alcanzado','El navegador no pudo guardar la invisibilidad en este perfil.','Reintentar guardado');return;}
    screen='won';$('panel').hidden=true;$('pause').disabled=true;audio.setRunning(false);
    ArcadeMissionResults.show({kicker:'ESPECIAL 02 · INTERCEPCIÓN CONFIRMADA',title:'Fuga del Sol',
      stats:[['Distancia recorrida',(s.z/1000).toFixed(2)+' km'],['Tiempo de persecución',Math.ceil(s.time)+' s'],['Poder recuperado','Invisibilidad']],
      epilogue:'Vega recupera el módulo de camuflaje. En campaña, equipa Invisibilidad y pulsa G para desaparecer durante seis segundos. Las balas te atravesarán.',
      next:{label:'Volver al mapa',run:()=>location.assign('index.html?menu=levels')},
      retry:{label:'Volver a conducir',run:()=>start(true)}});
  }
  $('go').onclick=()=>{if(screen==='paused')drive(pausedFrom);else if(screen==='save')results();else if(screen==='error')location.reload();else start();};
  $('pause').onclick=pause;$('restart').onclick=()=>start(true);
  menu=ArcadeMainMenu.create({mission:'fuga',soundControls:document.querySelector('.sound-controls'),
    tutorial:ArcadeTutorial.create(store),difficulty,onDifficulty(id){difficulty=id;return ArcadeDifficulty.save(id,store);},
    onPlay(){if(screen==='paused')drive(pausedFrom);else start();},onPause:suspend,onSound(){audio.setRunning(false);},
    onShop(host){ArcadeShopUI.permanent(host,profile,store,null,()=>audio.play('pickup'));return true;}});

  const codes=['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space','KeyA','KeyD','KeyW','KeyS','KeyX','ShiftLeft','ShiftRight'];
  onkeydown=e=>{if(menu.isOpen())return;if(e.arcadeControl&&e.code==='KeyJ'){if(active()){driftTap=true;keyboard.add('KeyX');}return;}if(['Escape','KeyP'].includes(e.code)&&!e.repeat){pause();return;}if(active()&&codes.includes(e.code)){e.preventDefault();if(e.code==='KeyX'&&!e.repeat)driftTap=true;keyboard.add(e.code);}};
  onkeyup=e=>keyboard.delete(e.arcadeControl&&e.code==='KeyJ'?'KeyX':e.code);onblur=()=>{if(active())pause();};document.addEventListener('visibilitychange',()=>{if(document.hidden&&active())pause();});
  touchPad=ArcadeTouchScreen.bindPads(document.querySelectorAll('[data-key]'),{
    allow:active,down(id,b){touch.set(id,b.dataset.key);if(b.dataset.key==='KeyX')driftTap=true;},up:id=>touch.delete(id)
  });
  $('steer-drift').onclick=e=>{if(e.detail===0&&screen==='race')driftTap=true;};
  function tick(i,dt){
    const closing=s.mode==='race'&&(s.boss.z>FugaRoad.finish-900||s.boss.z-s.z<65);
    const underPressure=s.boost||s.driftSide!==0||s.shots.length>0||s.cars.some(car=>!car.crash&&car.kind!=='traffic'&&Math.abs(car.z-s.z)<75);
    audio.music?.follow?.(dt,null,null,{quiet:s.mode==='launch',boss:closing,victory:screen==='ending',pressure:underPressure});
    if(screen==='ending'){endTime+=dt;const ease=1-Math.exp(-2*dt),gap=s.boss.z-s.z;
      s.speed=Math.max(0,s.speed-s.finishSpeed*dt/3.5);s.z+=s.speed*dt;
      s.boss.z=s.z+gap+(3-gap)*ease;s.boss.x+=(s.finishLane-s.boss.x)*ease;s.slip*=Math.exp(-6*dt);s.vx*=Math.exp(-6*dt);s.boost=false;s.x+=(0-s.x)*dt*1.8;s.age+=dt;if(endTime>=3.8)results();return;}
    if(screen!=='race')return;if(s.mode==='race')ArcadeProgression.tickProtection(s,dt);const settings=ArcadeDifficulty.get(difficulty);
    s.kit=ArcadeProgression.vehicle(profile);s.difficulty=settings.damage;s.protection=1.6*settings.grace/1.2;
    s.god=!!ArcadeDeveloperMode.options()?.god;
    FugaRoad.update(s,i,dt);
    for(const event of s.events){const effect={checkpoint:'pickup',repair:'pickup',grenade:'grenade',blast:'explosion',go:'jump',hurt:'debris',bump:'brake',wreck:'explosion',shot:'rifle',drift:'brake',barrier:'debris'}[event];if(effect)audio.play(effect,{gain:.38});
      if(event==='checkpoint')checkpoint();
      if(event==='repair')$('notice').textContent='Reparación en marcha · Carrocería '+Math.ceil(s.hp)+' %';
      if(event==='chase')$('notice').textContent='¡Ahora! Usa el nitro para alcanzar al coupé antes del peaje.';
      if(event==='grenade')$('notice').textContent='¡Granada en la carretera!';if(event==='wreck')$('notice').textContent='Un vehículo de la escolta ha salido de la carretera.';if(event==='go')$('notice').textContent='Cierra la distancia antes del peaje.';}
    if(s.mode==='caught'){window.ArcadeStoryIllustrations?.load('fuga-outro');s.finishSpeed=s.speed;s.finishLane=s.boss.x>=s.x?2.6:-2.6;stored=finishSave();endTime=0;screen='ending';$('notice').textContent='Vega · Lo tengo. Módulo de camuflaje recuperado.';audio.play('pickup');}
    if(s.mode==='escaped'||s.mode==='wrecked'){
      ArcadeProgression.loseLife(profile,s,retryKey);ArcadeProgression.save(profile,store);
      if(!s.stage)try{store.setItem(retryKey,'1');}catch{}
      const end=ArcadeProgression.gameOver;
      if(!profile.lives)panel('lost','COSTA SUR',end.title,end.message,end.action);
      else panel('lost','COSTA SUR',s.mode==='escaped'?'Se escapó el fugitivo':'Fuera de carrera',s.mode==='escaped'?'El coupé se alejó. Acelera y reserva nitro para recuperar distancia.':'Tu coche quedó inmovilizado. Evita la parte trasera del camión y embiste de lado.',s.stage?'Volver a la meta '+s.stage:'Reintentar');
    }
  }
  function frame(now){
    ArcadeProgression.showLives(document,profile);
    if(menu.isOpen()){ArcadeControls.poll(now);last=now;requestAnimationFrame(frame);return;}
    const dt=Math.min(.08,(now-last)/1000||0);last=now;
    const pad=Array.from(navigator.getGamepads?.()||[]).find(Boolean),btn=n=>!!pad?.buttons[n]?.pressed;
    if(btn(9)&&!padStart){if(active())pause();else if(screen==='lost')start();}padStart=btn(9);
    if(active()&&btn(5)&&!padDrift)driftTap=true;padDrift=btn(5);
    $('steer-drift').disabled=screen!=='race';
    if(active()){
      const keys=new Set([...keyboard,...touch.values()]),has=(a,b)=>keys.has(a)||keys.has(b);
      const i={drift:keys.has('KeyX')||btn(5),gas:has('ArrowUp','KeyW')||btn(7)||btn(12),brake:has('ArrowDown','KeyS')||btn(6)||btn(13),boost:has('Space','ShiftLeft')||keys.has('ShiftRight')||btn(0),
        left:has('ArrowLeft','KeyA')||btn(14)||pad?.axes[0]<-.22,right:has('ArrowRight','KeyD')||btn(15)||pad?.axes[0]>.22};
      carry+=dt;while(carry>=1/120){i.driftTap=driftTap;driftTap=false;tick(i,1/120);carry-=1/120;}
      audio.loop('jeep',.26,0,.75+s.speed*.019);
    }
    renderer.draw(s,screen==='paused'?pausedFrom:screen,endTime);requestAnimationFrame(frame);
  }
  function image(path){return new Promise((resolve,reject)=>{const im=new Image();im.onload=()=>{ArcadeLoading.step();resolve(im);};im.onerror=reject;im.src=path;});}
  ArcadeLoading.begin(10,()=>location.reload());
  Promise.all([image('assets/sprites/fuga-coches.png'),image('assets/worlds/fuga-costa.webp'),image('assets/sprites/fuga-arcenes.png'),
    image('assets/sprites/fuga-derrape.webp'),image('assets/sprites/fuga-agente.webp'),image('assets/sprites/fuga-valla.webp'),
    image('assets/worlds/mission-04/carretera-atardecer-v1.png'),image('assets/worlds/ciudad-fondo-v2.png'),
    image('assets/worlds/fuga-ruta.png'),image('assets/worlds/fuga-superficies.png')]).then(([cars,sky,verge,drift,officer,barrier,industry,city,props,materials])=>{
    window.ArcadeStoryIllustrations?.load('fuga-intro');
    renderer=FugaRenderer.create(canvas.getContext('2d'),{cars,sky,verge,drift,officer,barrier,industry,city,props,materials});$('route-length').textContent='RUTA COSTERA / '+(FugaRoad.finish/1000).toLocaleString('es-CO')+' KM';screen='ready';ArcadeLoading.finish();menu.ready({autoPlay:true});requestAnimationFrame(frame);
  }).catch(()=>{ArcadeLoading.fail();menu.fail();});
  if(new URLSearchParams(location.search).has('debug'))window.__fuga={get state(){return s;},get screen(){return screen;},tick,render:()=>renderer.draw(s,screen,endTime)};
})();
