(() => {
  'use strict';
  const $=id=>document.getElementById(id), level=10;
  // Misión 10. La 9 comparte el mundo y el dibujo, pero tiene su propio motor (level-nine-game.js).
  if(!ArcadeCampaign.guardEntry('m'+level))return;
  const world=ArcadeHorizon,graphics=ArcadeHorizonRenderer,canvas=$('horizon'),images={};
  const page='level-ten.html',key='cap-dollar.mission-ten.v1';
  const store=ArcadeDeveloperMode.storage(localStorage),entry=new URLSearchParams(location.search).get('entry');
  const fresh=entry==='campaign'||entry==='select';
  let saved={};try{if(!fresh)saved=JSON.parse(store.getItem(key))||{};}catch{}
  const profile=ArcadeProgression.load(store),carry=ArcadeCampaign.loadout(store,fresh?'campaign':entry,saved);
  const baseScore=saved.baseScore??Number(carry.score||0);
  if(fresh)ArcadeProgression.beginWorld(profile);
  const audio=ArcadeAudio.create(),tutorial=ArcadeTutorial.create(store),cinema=ArcadeStoryCinema.create(document);
  let state=world.restore(level,saved.horizon,ArcadeDifficulty.get(ArcadeDifficulty.load(store)).health);
  let started=false,briefed=!!saved.briefed,endingSeen=!!saved.endingSeen,leaving=false,mode='menu',renderer,loading,menu,radioUntil=0;
  let last=0,accumulator=0,hudAt=0,savedAt=0;
  const keys=new Set(),touches=new Map(),actions=new Set();
  const canAim=()=>mode==='play'&&world.vehicleAim(state);
  const sight=ArcadeVehicleSight.bind(canvas,canAim);
  // El enrutador convierte las teclas alternativas en J. Filtrar X antes de esa conversión.
  ArcadeControls.setKeyFilter((code,action)=>code!=='KeyX'||action!=='fire'||canAim());
  function clear(){sight.reset();keys.clear();touches.clear();actions.clear();ArcadeTouchScreen.reset();accumulator=0;}
  function save(){
    if(!started||leaving)return;
    const shared={...carry,score:baseScore+state.score,level,arrival:false};
    delete shared.horizon;delete shared.briefed;delete shared.baseScore;delete shared.endingSeen;
    try{store.setItem(key,JSON.stringify({...shared,baseScore,briefed,endingSeen,horizon:world.snapshot(state)}));
      ArcadeProgression.save(profile,store);ArcadeCampaign.write(store,shared);}catch{}
  }
  function radio(message,seconds=4){$('pilot-radio').textContent=message;$('pilot-radio').hidden=false;radioUntil=state.t+seconds;}
  function hud(){
    const boss=state.enemies.find(n=>n.kind==='carrier');
    $('sector').textContent=boss?'CÉNIT · '+(boss.defeat!=null?'SIN CONTROL':boss.lockPulse>0?'FIJACIÓN · ESQUIVA':boss.attack?ArcadeCenit.patterns[boss.attack].label.toUpperCase():'NÚCLEO EXPUESTO')+' '+Math.ceil(100*boss.hp/boss.maxHp)+' %':state.blend>=1?'CALDERA · VUELO LIBRE':state.blend>0?'CRESTA · CAMBIO DE VISTA':'ARCHIPIÉLAGO · FORMACIÓN';
    $('route').value=boss?75+25*(1-boss.hp/boss.maxHp):Math.min(75,50*state.route/world.turnAt);
    $('instrument').textContent=state.lockTime>=1?'BLANCO FIJADO':state.blend===1?'ALT '+Math.round(state.player.y*10)+' m':'CAÑÓN DOBLE';
    $('integrity').textContent='BLINDAJE '+Math.ceil(state.hp)+' %'+(state.god?' · INVULNERABLE':'');
    $('score-value').textContent=profile.wallet.toLocaleString('es-CO');ArcadeProgression.showLives(document,profile);
    if(state.t>=radioUntil)$('pilot-radio').hidden=true;
  }
  function navigate(url){save();leaving=true;location.assign(url);}
  function result(){
    mode='result';audio.setRunning(false);clear();const won=state.phase==='won';
    $('level-two-menu').hidden=false;
    $('level-two-title').textContent=won?'Último contrato cumplido':'Interceptor caído';
    $('level-two-message').textContent=won?('El Cénit ha caído. El canal de evacuación vuelve a estar en manos de la ciudad.'):(state.reason||'El vehículo ha quedado inutilizado.')+' Punto de control '+(state.checkpoint+1)+' de 3.';
    $('play-two').textContent=won?'Volver al mapa':'Volver al punto de control';
    if(won){
      const report=state.kills+(state.kills===1?' aeronave derribada':' aeronaves derribadas');
      $('level-two-message').textContent+=' '+report+' · '+state.score.toLocaleString('es-CO')+' puntos.';
    }else ArcadeProgression.showGameOver(document,profile);
    $('play-two').focus({preventScroll:true});hud();
  }
  function run(){
    mode='play';clear();last=performance.now();$('level-two-menu').hidden=true;canvas.focus({preventScroll:true});audio.setRunning(true);
    if(state.t<1&&!state.checkpoint&&tutorial.state.enabled)radio('← → maniobra · J cañón · K misil al fijar',5);
    hud();save();
  }
  function endStory(){endingSeen=true;save();result();}
  function showStory(part,done){
    clear();mode='story';audio.setRunning(true);
    ArcadeHorizonStory.play(cinema,level,part,images,audio,done);
  }
  function play(){
    if(!renderer||cinema.isOpen())return;
    started=true;audio.unlock();
    if(state.phase==='won'&&!endingSeen){showStory('ending',endStory);return;}
    if(state.phase!=='play'){result();return;}
    if(briefed){run();return;}
    showStory('intro',()=>{briefed=true;run();});
  }
  function pause(){if(mode==='play'){mode='paused';clear();save();audio.setRunning(false);}}
  const events={cenitCharge:['orbital',.31],cenitVolley:['rocket',.40],cenitDown:['titanBlast',.82],hullBreak:['steelTear',.7],ram:['coverHit',.8],gun:['rifle',.22],missile:['rocket',.60],hurt:['coverHit',.64],jump:['jump',.42],splash:['splash',.66],gate:['pickup',.34],blast:['explosion',.65],boss:['orbital',.62]};
  function update(input,dt){
    const options=ArcadeDeveloperMode.options();
    state.god=!!options?.god;
    if(options?.resources){state.boost=1;state.usingBoost=false;}
    state.kit=ArcadeProgression.vehicle(profile);
    const flying3D=world.vehicleAim(state);
    const notes=world.update(state,input,dt);
    if(!flying3D&&world.vehicleAim(state))radio('Vuelo 3D · Ratón y clic o J para disparar · K misil',4);
    let changed=false;
    for(const note of notes){
      if(note.type==='boss')for(const id of ['cenit-picado','cenit-mar'])window.ArcadeStoryIllustrations?.load(id);
      if(events[note.type]){const [effect,gain]=events[note.type];audio.play(effect,{gain});}
      if(note.type==='radio'&&(tutorial.state.enabled||note.text.includes('Cénit')))radio(note.text,4.5);
      if(note.type==='rearWing')radio('Vega · Cazas a tus seis.',2);
      if(note.type==='points'){ArcadeProgression.credit(profile,note.points);changed=true;}
      if(note.type==='checkpoint')changed=true;
      if(note.type==='lost'){ArcadeProgression.loseLife(profile,state,key);save();result();return;}
      if(note.type==='won'){
        ArcadeCampaign.markCompleted(store,level);save();renderer.draw(state);hud();
        audio.loop('jetpack',0);
        showStory('ending',endStory);return;
      }
    }
    if(changed)save();
  }
  function input(){
    const has=(...codes)=>codes.some(code=>keys.has(code)||[...touches.values()].includes(code));
    if(!canAim()&&sight.cursor)sight.reset();
    const held=has('KeyJ','Numpad0')||canAim()&&has('KeyX'),click=sight.firing,cursor=sight.cursor;
    const aim=cursor&&(!held||click)?graphics.aim(state,cursor.x,cursor.y,canvas.width,canvas.height):null;
    if(cursor)cursor.id=aim?.id;
    return {x:Number(has('ArrowRight','KeyD'))-Number(has('ArrowLeft','KeyA')),y:Number(has('ArrowDown','KeyS'))-Number(has('ArrowUp','KeyW')),
      aim,boost:has('Space','ShiftLeft','ShiftRight'),fire:held||click,special:has('KeyK','KeyL')};
  }
  addEventListener('keydown',event=>{
    if(mode!=='play'||menu.isOpen()||cinema.isOpen())return;
    if(event.code==='Escape'||event.code==='KeyP'){event.preventDefault();menu.show();return;}
    if(/^(Arrow|Space|Key[WASDJKLX]|Shift|Numpad0)/.test(event.code)){event.preventDefault();keys.add(event.code);}
  });
  addEventListener('keyup',event=>keys.delete(event.code));
  ArcadeTouchScreen.bindPads(document.querySelectorAll('[data-drive]'),{allow:()=>mode==='play',down:(id,el)=>{touches.set(id,el.dataset.drive);},up:id=>touches.delete(id)});
  document.addEventListener('pointerdown',()=>audio.unlock(),{capture:true,once:true});
  document.addEventListener('keydown',()=>audio.unlock(),{capture:true,once:true});
  $('play-two').onclick=()=>{
    if(state.phase==='won'){
      navigate('index.html?menu=levels');return;
    }
    if(ArcadeProgression.restartLives(profile,store,key)){leaving=true;location.assign(page+'?entry=select');return;}
    state=world.retry(state);radio('Punto de control · Protección de salida',3);audio.unlock();run();
  };
  $('pause-two').onclick=()=>{if(mode==='play')menu.show();};
  $('restart').onclick=()=>navigate(page+'?entry=select');
  const volume=$('sound-volume'),mute=$('sound-toggle');
  volume.value=Math.round(audio.status().volume*100);volume.oninput=()=>audio.setVolume(volume.value/100);
  function soundLabel(){mute.textContent=audio.status().muted?'♫ ×':'♫';mute.setAttribute('aria-label',audio.status().muted?'Activar sonido':'Silenciar sonido');}
  mute.onclick=()=>{audio.unlock();audio.setMuted(!audio.status().muted);soundLabel();};soundLabel();
  menu=ArcadeMainMenu.create({mission:level,onShop(host){
      ArcadeShopUI.permanent(host,profile,store,null,()=>{audio.play('pickup');save();});return true;
    },soundControls:document.querySelector('.sound-controls'),tutorial,
    difficulty:ArcadeDifficulty.load(store),resumeAvailable:!!saved.horizon,onPlay:play,onPause:pause,onSound:()=>audio.setRunning(false),
    onSelectMission(){save();leaving=true;},onDifficulty(id){const next=ArcadeDifficulty.get(id).health,boss=state.enemies.find(n=>n.kind==='carrier');
      if(boss){const ratio=boss.hp/boss.maxHp;boss.maxHp=ArcadeCenit.armor(next);boss.hp=Math.ceil(boss.maxHp*ratio);}
      state.difficulty=next;return ArcadeDifficulty.save(id,store);}});
  function load(){
    if(loading)return loading;
    const ids=['sky','terrain','delta','portraits','jet','fleet','airFire','wreck'];
    ArcadeLoading.begin(ids.length,load);
    loading=Promise.all(ids.map(id=>new Promise((resolve,reject)=>{
      const image=new Image();image.onload=()=>{images[id]=image;ArcadeLoading.step();resolve();};
      const path=graphics.paths[id];image.onerror=()=>reject(new Error(path));image.src=path;
    }))).then(()=>{
      renderer=graphics.create(canvas.getContext('2d',{alpha:false}),images);renderer.draw(state);ArcadeLoading.finish();
      if(entry){history.replaceState(null,'',page);menu.ready({autoPlay:true});}
      return true;
    }).catch(error=>{console.error(error);loading=null;ArcadeLoading.fail();menu.fail();return false;});
    return loading;
  }
  menu.defer(load);if(entry)load();
  addEventListener('pagehide',save);
  addEventListener('blur',()=>{if(mode==='play')menu.show();});
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&mode==='play')menu.show();});
  function frame(now){
    ArcadeDeveloperMode.poll();ArcadeControls.poll(now);
    const elapsed=Math.min(.075,Math.max(0,(now-last)/1000));last=now;
    if(mode==='play'){
      const held=input();accumulator+=elapsed*(window.ArcadeBalance?.pace()??1);
      while(accumulator>=1/120&&mode==='play'){accumulator-=1/120;update(held,1/120);sight.consume();}
      if(mode==='play'){
        renderer.draw(state,null,sight.cursor);
        if(now>=hudAt){
          audio.loop('jetpack',.19,0,state.speed/76);
          audio.music?.follow(.12,null,null,{boss:state.carrier,
            pressure:state.enemies.some(e=>world.targetInfo(state.player,e).d<180)});
          hud();hudAt=now+120;
        }
        if(now>=savedAt){save();savedAt=now+3000;}
      }
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
