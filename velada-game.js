(()=>{
  'use strict';
  // La Velada, de principio a fin: caída → pueblo → club → dos duelos → vuelta a la misión 2.
  const $=id=>document.getElementById(id),B=VeladaBatalla,E=VeladaEscena,K=VeladaCine,canvas=$('velada'),top=$('velada-top'),ctx=top.getContext('2d'),body=document.body;
  let motor=null,C=null,cine=null,view=null;
  const KEY='cap-dollar.velada.v1',HOME='level-two.html?entry=resume',query=new URLSearchParams(location.search),store=ArcadeDeveloperMode.storage(localStorage);
  let memory={};try{memory=JSON.parse(store.getItem(KEY)||'{}')||{};}catch{}
  const profile=ArcadeProgression.load(store);
  // Solo se llega por la puerta de madera del mausoleo.
  if(!memory.open&&!profile.partyPick&&!query.has('debug')){location.replace('level-two.html');return;}
  const remember=()=>{try{store.setItem(KEY,JSON.stringify(memory));}catch{}};
  const difficulty=ArcadeDifficulty.get(ArcadeDifficulty.load(store)).id,sound=VeladaSonido.create(store),fx=ArcadeAudio.create({storage:store,music:null});
  const effect=(name,gain=.4)=>{fx.play(name,{gain});};
  const stage={effect,fx:(n,g=.6)=>sound.cue(n,{gain:g}),bed:(n,g=1,fade=.6,loop=true,low=20000)=>sound.background(n,{gain:g,fade,loop,lowpass:low}),hush:()=>sound.silence(.12)};
  // mode: loading, ready, cine, town, duel, fall (derrota) o end.
  const touching=()=>body.classList.contains('touch');
  let mode='loading',town=null,duel=null,song=null,round=0,paused=false,last=0,fall=0,results=[],leaving=false,speech=null,wonAt=0,padBefore=[];const held={left:false,right:false,run:false};
  const offset=()=>(Number(memory.offset)||0)/1000;

  function setMode(next){mode=next;body.classList.toggle('town',next==='town');body.classList.toggle('duel',next==='duel');$('v-skip').hidden=next!=='cine';held.left=held.right=held.run=false;}
  let later='';
  // Un aviso no pisa una conversación: espera a que se cierre.
  function toast(text){if(speech){later=text;return;}const el=$('v-toast');el.textContent=text;el.classList.add('on');clearTimeout(toast.timer);toast.timer=setTimeout(()=>el.classList.remove('on'),4600);}
  function line(who,text){const el=$('v-line');if(!who){el.hidden=true;return;}$('v-who').textContent=who;if($('v-text').textContent!==text)$('v-text').textContent=text;el.hidden=false;}
  function movie(id,end){speech=null;later='';$('v-toast').classList.remove('on');line();sound.ambient(null);setMode('cine');cine.play(id,()=>{line();end();});}

  // ── Recorrido ──
  function begin(){
    if(memory.town){walk();return;}
    movie('first',()=>{memory.town=true;remember();walk(true);});
  }
  function walk(fresh=false){
    town=E.town(memory);if(!fresh&&memory.at!==undefined)town=E.town({...memory,x:memory.at});setMode('town');sound.background('pueblo',{gain:.8,fade:1.2,lowpass:20000});sound.ambient('club',0,420);
    toast(body.classList.contains('touch')?'El club está al final de la calle, a la derecha':'A y D para caminar · W para hablar y entrar');
  }
  async function enterClub(){effect('door',.7);memory.at=E.DOOR-1.6;remember();sound.load(VeladaSonido.GROUPS.duelo1);movie('second',()=>fight(0));}
  /** La primera vez, una ficha explica las teclas antes de que suene nada. */
  function lesson(){return new Promise(go=>panel({title:'Cómo se toca',keys:true,text:touching()?'Las púas suben por cuatro cuerdas. Cuando una llegue a su hueco de arriba, toca su botón.':'Las púas suben por cuatro cuerdas. Cuando una llegue a su hueco de arriba, pulsa su flecha o su letra.',main:['¡A tocar!',()=>{closePanel();go();}]}));}
  async function fight(n){
    round=n;setMode('ready');sound.background(null,{fade:.2});const id=n?'duelo2':'duelo1',job=sound.load(VeladaSonido.GROUPS[id]);
    if(!n&&!memory.record){view=K.compose(C,E.viewDuel(C,E.duel(B.create(VeladaPartitura[id],difficulty,true))),1);await lesson();}
    ready('Afinando…');await job;await sound.unlock();if(mode!=='ready')return;ready();
    // El primer duelo enseña: su primera mitad es una práctica que no se puede perder.
    const state=B.create(VeladaPartitura[id],difficulty,!n);if(!n&&memory.dog==='home')state.life=.62;duel=E.duel(state,{heat:n});setMode('duel');song=sound.song(id);sound.load(VeladaSonido.GROUPS[n?'club':'duelo2']);
  }
  function ready(text){$('v-loading').classList.toggle('gone',!text);if(text)$('v-progress').textContent=text;}
  function won(){
    results[round]={score:duel.s.score,best:duel.s.best,accuracy:B.accuracy(duel.s),rank:B.rank(duel.s),miss:duel.s.counts.fallo};song.stop(.6);song=null;
    if(!round){sound.drop(VeladaSonido.GROUPS.duelo1);movie('interlude',()=>fight(1));}
    else{sound.drop(VeladaSonido.GROUPS.duelo2);prize();movie('third',finish);}
  }
  // La púa de La Velada se gana una sola vez; volver a tocar es por gusto.
  let paid=0;
  function prize(){
    if(!profile.partyPick){profile.partyPick=true;paid=ArcadeProgression.credit(profile,5000,{difficulty});}
    memory={offset:memory.offset,dog:memory.dog,record:Math.max(memory.record||0,results.reduce((n,r)=>n+(r?.score||0),0))};if(!ArcadeProgression.save(profile,store))toast('El navegador no ha podido guardar el premio.');remember();
  }
  function lose(){song.stop(.05);song=null;sound.cue('abucheo',{gain:.8});sound.cue('rayado',{gain:.7});fall=0;setMode('fall');}

  // ── Paneles ──
  function panel(o){
    $('v-title').textContent=o.title;$('v-message').textContent=o.text;const list=$('v-stats');list.hidden=!o.stats;list.replaceChildren(...(o.stats||[]).map(([k,v])=>{const d=document.createElement('div'),a=document.createElement('dt'),b=document.createElement('dd');a.textContent=k;b.textContent=v;d.append(a,b);return d;}));
    $('v-settings').hidden=!o.settings;$('v-keys').hidden=!o.keys;for(const [id,b] of [['v-main',o.main],['v-second',o.second],['v-third',o.third]]){const el=$(id);el.hidden=!b;if(b){el.textContent=b[0];el.onclick=b[1];}}
    $('v-panel').hidden=false;$('v-main').focus({preventScroll:true});
  }
  const closePanel=()=>{$('v-panel').hidden=true;canvas.focus({preventScroll:true});};
  function pause(){
    if(paused||!['cine','town','duel'].includes(mode))return;paused=true;held.left=held.right=held.run=false;if(mode==='town')sound.soft(true);else sound.pause();fx.setRunning(false);const v=sound.read();$('v-music').value=Math.round(v.music*100);$('v-fx').value=Math.round(v.fx*100);$('v-offset').value=memory.offset||0;showOffset();
    panel({title:'Pausa',text:mode==='duel'?'El público aguanta la respiración. Al volver, la canción sigue donde estaba.':'La noche espera. Aquí siempre es de noche.',settings:true,main:['Seguir',resume],second:['Volver al mausoleo',()=>go(HOME)]});
  }
  function resume(){if(!paused)return;paused=false;closePanel();sound.resume();sound.soft(false);fx.setRunning(true);}
  function showOffset(){const n=Number($('v-offset').value);$('v-offset-value').textContent=(n>0?'+':'')+n+' ms';}
  $('v-music').oninput=e=>{ArcadeMusic.writeVolume(store,e.target.value/100);sound.volumes();};
  $('v-fx').oninput=e=>{fx.setVolume?.(e.target.value/100);sound.volumes();};
  $('v-offset').oninput=e=>{memory.offset=Number(e.target.value);remember();showOffset();};
  function finish(){
    setMode('end');sound.background('pueblo',{gain:.5,fade:1,lowpass:20000});const n=v=>v.toLocaleString('es-CO'),all=results.filter(Boolean),pct=v=>Math.round(v*100)+' %';
    panel({title:'¡Te ganaste la noche!',text:paid?'Vuelves con la púa de La Velada y '+n(paid)+' puntos para la tienda. Nadie va a creerte.':'La púa de La Velada ya era tuya. Esta vez tocaste por gusto.',
      stats:[['Puntos',n(all.reduce((s,r)=>s+r.score,0))],['Récord',n(memory.record||0)],...all.flatMap((r,i)=>[[(i?'Segunda':'Primera')+' canción',r.rank+' · '+pct(r.accuracy)],['Mejor racha',n(r.best)]])],
      main:['Volver al mausoleo',()=>go(HOME)],second:['Tocar otra vez',()=>{closePanel();results=[];paid=0;fight(0);}]});
  }
  function defeat(){
    setMode('end');panel({title:'El club te abuchea',text:round?'La segunda canción no perdona. DJ Mortaja te deja repetirla.':'DJ Mortaja se ríe, pero te guarda el sitio. Toca cada púa justo cuando encaje en su hueco de arriba.',main:['Tocar otra vez',()=>{closePanel();fight(round);}],second:['Salir a la calle',()=>{closePanel();sound.silence(.1);walk();}],third:['Volver al mausoleo',()=>go(HOME)]});
  }
  function go(url){if(leaving)return;leaving=true;sound.silence(.2);remember();location.assign(url);}

  // ── Pueblo ──
  function use(){
    if(mode!=='town'||paused)return;
    if(speech){if(speech.age*42<speech.text.length)speech.age=99;else{speech=null;town.speech=null;line();if(later){toast(later);later='';}}return;}
    const q=E.target(town);if(!q)return;
    if(q.kind==='door'){enterClub();return;}
    if(q.kind==='dog'){town.dog.state=memory.dog='follow';remember();effect('uiSelect',.5);say({name:'UN PERRO SIN CORREA',text:'¡Guau! (Te huele las botas, decide que eres de fiar y se pega a tu lado.)'});return;}
    if(q.kind==='spot'){say({name:q.name,text:town.line(q.id,q.say)});if(q.id==='fuente')effect('splash',.35);return;}
    const p=q.person;effect('uiMove',.5);
    if(p.id==='nina'&&town.dog.state==='follow'){town.dog.state=memory.dog='home';remember();sound.cue('brillo',{gain:.6});say({name:p.name,text:'¡Croqueta! ¡Has encontrado a Croqueta! Le diré a mi hermano que grite muy fuerte cuando toques.'},p);toast('Empiezas el primer duelo con más público a favor');return;}
    if(p.id==='nina'&&town.dog.state==='home'){say({name:p.name,text:town.line('nina2',['Croqueta dice que hueles a persona. Es un piropo.','Mi hermano ya está calentando la voz para ti.'])},p);return;}
    say({name:p.name,text:town.line(p.id,p.say)},p);
  }
  function say(q,person=null){$('v-toast').classList.remove('on');speech={...q,age:0};town.speech={person};if(person)town.facing=person.x<town.x?-1:1;line(q.name,'');}

  // ── Teclas, mando y pantalla táctil ──
  const LANE={ArrowLeft:0,KeyA:0,KeyD:3,ArrowDown:1,KeyS:1,ArrowUp:2,KeyW:2,ArrowRight:3,KeyF:1,KeyJ:2,KeyK:3};
  let clock=0;const now=()=>song?song.time()-offset():clock;
  function hit(lane){if(mode!=='duel'||paused||!duel)return;duel.press[lane]=now();B.press(duel.s,lane,now());flush();}
  function flush(){for(const e of B.take(duel.s)){E.react(duel,e,duel.s.time);if(e.kind==='hit')song?.mute(false);if(e.kind==='miss'){song?.mute(true);sound.cue('fallo'+(1+Math.floor(Math.random()*3)),{gain:.45});}if(e.kind==='drop')song?.mute(true);if(e.kind==='lost'){lose();return;}if(e.kind==='won'){won();return;}}if(duel.cheer&&!duel.cheered){sound.cue('publico',{gain:.45});duel.cheered=duel.cheer;}else if(duel.cheered&&duel.cheered!==duel.cheer){sound.cue('publico',{gain:.45});duel.cheered=duel.cheer;}}
  function down(code){
    if(code==='Escape'||code==='KeyP'){if(paused)resume();else pause();return true;}
    if(mode==='ready'&&waiting){start();return true;}if(paused||!$('v-panel').hidden)return false;
    if(mode==='cine'){if(code==='Enter'||code==='Space'){cine.skip();return true;}return false;}
    if(mode==='duel'){if(LANE[code]!==undefined){hit(LANE[code]);return true;}return code==='Space';}
    if(mode==='town'){if(code==='KeyA'||code==='ArrowLeft')held.left=true;else if(code==='KeyD'||code==='ArrowRight')held.right=true;else if(code.startsWith('Shift'))held.run=true;else if(['KeyW','ArrowUp','Enter','Space','KeyE'].includes(code))use();else return false;return true;}
    return false;
  }
  function up(code){if(LANE[code]!==undefined&&duel)B.release(duel.s,LANE[code]);if(code==='KeyA'||code==='ArrowLeft')held.left=false;if(code==='KeyD'||code==='ArrowRight')held.right=false;if(code.startsWith('Shift'))held.run=false;}
  addEventListener('keydown',e=>{if(e.ctrlKey||e.metaKey||e.altKey)return;wake();if(e.repeat){if(mode==='duel'||mode==='town')e.preventDefault();return;}if(down(e.code))e.preventDefault();});
  addEventListener('keyup',e=>up(e.code));addEventListener('blur',()=>{if(mode==='duel')pause();else held.left=held.right=held.run=false;});document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();});
  addEventListener('pointerdown',e=>{if(e.pointerType==='touch')body.classList.add('touch');wake();if(mode==='ready'&&waiting)start();},{capture:true});
  $('v-skip').onclick=()=>{if(mode==='cine'&&!paused)cine.skip();canvas.focus({preventScroll:true});};$('v-line').onclick=()=>use();$('v-pause-touch').onclick=()=>pause();
  for(const b of document.querySelectorAll('[data-hold]')){b.onpointerdown=e=>{e.preventDefault();held[b.dataset.hold]=true;};b.onpointerup=b.onpointercancel=b.onpointerleave=()=>{held[b.dataset.hold]=false;};}
  document.querySelector('[data-tap=use]').onclick=()=>use();
  for(const b of document.querySelectorAll('[data-lane]')){const l=Number(b.dataset.lane);b.onpointerdown=e=>{e.preventDefault();b.classList.add('held');hit(l);};b.onpointerup=b.onpointercancel=b.onpointerleave=()=>{b.classList.remove('held');if(duel)B.release(duel.s,l);};}
  canvas.addEventListener('pointerdown',e=>{if(mode!=='town'||paused)return;canvas.focus({preventScroll:true});if(speech){use();return;}const r=canvas.getBoundingClientRect(),x=(e.clientX-r.left)/r.width*1280,q=E.target(town);if(q&&lastCam&&Math.abs(E.screen(lastCam,[q.x,q.y,q.z])[0]-x)<150)use();});
  // Mando: cruceta o botones para las cuerdas; palanca para andar.
  const PAD={14:'ArrowLeft',15:'ArrowRight',13:'ArrowDown',12:'ArrowUp',2:'KeyA',1:'KeyD',0:'KeyS',3:'KeyW',9:'Escape'};
  function pollPad(){const g=[...(navigator.getGamepads?.()||[])].find(Boolean);if(!g)return;const next=g.buttons.map(b=>b.pressed);next[14]=next[14]||g.axes[0]<-.5;next[15]=next[15]||g.axes[0]>.5;
    for(const [i,code] of Object.entries(PAD))if(!!next[i]!==!!padBefore[i]){const c=mode!=='duel'&&i==='0'?(mode==='town'?'KeyW':'Enter'):mode==='town'&&(i==='1'||i==='2')?'':code;if(!c)continue;if(next[i]){wake();if(!$('v-panel').hidden&&i==='0')$('v-main').click();else down(c);}else up(c);}padBefore=next;}
  let awake=false;function wake(){if(awake&&sound.ready)return;awake=true;fx.unlock();sound.unlock();}

  // ── Bucle ──
  function step(dt){
    if(paused)return;clock+=dt;sound.tick(dt);
    if(mode==='cine'){cine.update(dt);const q=cine.line;if(mode==='cine'){const p=cine.parts;$('v-part').textContent=p.at+' de '+p.all;if(q)line(q.who,q.text.slice(0,Math.ceil(q.age*38)));else line();}}
    else if(mode==='town'){E.stepTown(town,dt,held);for(const e of town.events.splice(0))if(e==='step')effect('step',.22);if(speech){speech.age+=dt;line(speech.name,speech.text.slice(0,Math.ceil(speech.age*42)));}const near=Math.max(0,1-Math.abs(town.x-E.DOOR)/13);sound.background('pueblo',{gain:.85-near*.6,fade:.3,lowpass:20000});sound.ambient('club',near**1.6*.75,300+near**3*1500);}
    else if(mode==='duel'){B.update(duel.s,now());flush();if(mode==='duel')E.stepDuel(duel,dt,C);}
    else if(mode==='fall'){fall+=dt;duel.lost=fall;E.stepDuel(duel,dt,C);if(fall>2.6)defeat();}
  }
  // En un duelo manda el ritmo: si el equipo no sostiene 50 cuadros por segundo, la escena se pinta con menos puntos.
  // Las púas van en su propio lienzo, siempre nítidas. Si el tropiezo era pasajero, recupera la nitidez.
  const FINE=[1,.84,.7,.58];let fine=0,slow=0,seen=0,calm=0,patience=1,lastCam=null;
  const fit=()=>motor.size(Math.round(1280*FINE[fine]),Math.round(720*FINE[fine]));
  function pace(ms){if(!motor||paused||!['cine','town','duel'].includes(mode)||ms>250)return;seen++;if(ms>21)slow++;if(ms>34)slow++;if(seen<60&&slow<30)return;if(slow>22){calm=0;if(fine<FINE.length-1){fine++;fit();}}else if(slow<2){if(++calm>(patience*8)&&fine>0){calm=0;patience*=2;fine--;fit();}}else calm=0;seen=slow=0;}
  function render(){
    if(!motor||motor.lost())return;let s=null;
    if(mode==='cine'){const v=cine.view();if(v)s=K.compose(C,v,clock);}else if(mode==='town')s=K.compose(C,E.viewTown(C,town),town.t);else if(duel&&(mode==='duel'||mode==='fall'||mode==='end'&&fall>2.6))s=K.compose(C,E.viewDuel(C,duel),duel.t);
    if(s)view=s;if(view)lastCam=motor.frame(view);
    ctx.setTransform(1,0,0,1,0,0);ctx.globalAlpha=1;ctx.clearRect(0,0,1280,720);
    if(mode==='town')E.overTown(ctx,town,lastCam,{target:E.target(town),quiet:paused,touch:touching()});else if(mode==='duel')E.overDuel(ctx,duel,{touch:touching()});
    else if(mode==='cine'&&cine.title){const q=cine.title,a=Math.min(1,q.age*3,q.left*2.5);ctx.globalAlpha=Math.max(0,a);q.lines.forEach((l,i)=>{const small=q.lines.length===3&&i===1;E.letters(ctx,l,640,q.lines.length===1?372:[250,356,462][i],small?38:88,{fill:['#ffe14d','#fff','#ff6ad0'][q.lines.length===1?0:i]});});ctx.globalAlpha=1;}
  }
  function loop(t){const dt=Math.min(.05,(t-last)/1000||0);pace(t-last);last=t;pollPad();if(mode!=='loading'){step(dt);if(!paused||!view)render();}requestAnimationFrame(loop);}
  let waiting=false;
  function start(){waiting=false;ready();fx.setRunning(true);begin();}
  async function load(){
    let done=0;const total=5,tick=()=>{if($('v-loading').querySelector('button'))return;$('v-progress').textContent='Abriendo la puerta… '+Math.round(100*++done/total)+' %';},breath=()=>new Promise(r=>setTimeout(r));
    try{motor=VeladaMotor.create(canvas);}catch(e){console.warn(e);}
    if(!motor){$('v-progress').textContent='Este navegador no puede mostrar La Velada en 3D. Prueba con Chrome, Edge, Firefox o Safari al día.';const b=document.createElement('button');b.type='button';b.textContent='Volver al mausoleo';b.onclick=()=>go(HOME);$('v-loading').append(b);return;}
    fit();const again=VeladaSonido.again,image=src=>again(()=>new Promise((ok,bad)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=()=>bad(Error(src));i.src=src;}));
    const [img,bin]=await Promise.all([image('assets/modelos/velada-texturas.webp').then(async i=>{await i.decode?.().catch(()=>{});tick();return i;}),again(()=>fetch('assets/modelos/velada.bin').then(r=>{if(!r.ok)throw Error('modelos');return r.arrayBuffer();})).then(b=>VeladaMotor.unzip(b)).then(b=>{tick();return b;}),sound.load(VeladaSonido.GROUPS.start).then(tick)]);
    motor.textures(img,16);await breath();const lib=motor.models(bin);C=VeladaReparto.create(lib);C.lib=lib;C.props=K.props(motor);await breath();
    VeladaMundo.letters(motor);C.world={};for(const k of ['crypt','cliff','shaft','town','club']){C.world[k]=VeladaMundo[k](motor);await breath();}tick();
    cine=K.create(C,stage);E.sheet();E.portraits(motor,C,canvas);
    // Un cuadro de cada lugar antes de empezar: así la tarjeta gráfica no se para a prepararlo a mitad de escena.
    for(const [a,b] of [['first','sala'],['first','campo'],['first','sima'],['first','pueblo'],['second','cartel']]){const q=K.create(C);q.play(a,()=>{});q.jump(b,1);motor.frame(K.compose(C,q.view(),1));await breath();}
    tick();sound.load(VeladaSonido.GROUPS.club);
    mode='ready';await sound.unlock();
    // Si el navegador exige una pulsación para dejar sonar la música, se pide aquí y no a mitad de escena.
    if(sound.ready)start();else{waiting=true;$('v-progress').textContent='Pulsa una tecla o toca la pantalla para entrar';}
    canvas.focus({preventScroll:true});
  }
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();if(leaving)return;pause();$('v-loading').classList.remove('gone');$('v-progress').textContent='La imagen se ha perdido. Vuelve a cargar la página: el paseo sigue donde estaba.';});
  requestAnimationFrame(loop);
  load().catch(e=>{console.error(e);$('v-progress').textContent='La puerta se ha atascado. Vuelve a intentarlo.';const b=document.createElement('button');b.type='button';b.textContent='Reintentar';b.onclick=()=>location.reload();$('v-loading').append(b);});
  if(query.has('debug'))window.__velada={get mode(){return mode;},get town(){return town;},get duel(){return duel;},get cine(){return cine;},get song(){return song;},get memory(){return memory;},get fine(){return fine;},get motor(){return motor;},get stage(){return C;},profile,sound,fight:n=>{resume();closePanel();line();return fight(n);},walk,movie,enterClub,use,step,render,now,start:()=>{if(waiting)start();},results:finish,
    // Toca sola: útil para repasar el duelo entero sin manos.
    auto(late=0){const id=setInterval(()=>{if(mode!=='duel'||paused)return;const t=now();for(const n of duel.s.notes)if(n.who===1&&n.state==='wait'&&t>=n.t+late){hit(n.lane);const l=n.lane;setTimeout(()=>duel&&B.release(duel.s,l),n.hold*1000+30);}},8);return id;}};
})();
