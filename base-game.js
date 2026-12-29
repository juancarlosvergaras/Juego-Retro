(()=>{
  'use strict';
  // Página de la base militar: une las reglas (base.js), el dibujo y los viajes con los mostradores y el tablero.
  const $=id=>document.getElementById(id),B=ArcadeBase,R=ArcadeBaseRenderer,Loadout=ArcadeLoadout,P=ArcadePhysics,canvas=$('base'),ctx=canvas.getContext('2d');
  const store=ArcadeDeveloperMode.storage(localStorage),audio=ArcadeAudio.create();
  const SEEN='cap-dollar.base.v1';
  let access=ArcadeCampaign.profileAccess(store),profile=ArcadeProgression.load(store),inventory=ArcadeCampaign.locker(store),board=B.board({...access,level:access.current,profile}),last=0,left=0,loaded=false,panel=null,busy=null,going=null,walkTo=null,opener=null;
  const count=()=>ArcadeCampaign.missionsDone(store),player=P.createPlayer(),stats={inventory:{owned:[1],selected:1,ammo:{}},invincible:0,flash:0,cooldown:0,bullets:[],explosions:[],enemies:[],weaponAction:null},powers={flame:0,beams:[],effects:[]},camera={x:0},keys=new Set();let mode={},jump=false;
  Object.assign(P.WORLD,{top:0,width:B.WIDTH,height:B.HEIGHT,ground:B.FLOOR});const place=()=>B.PLACES[scene.place];
  let seen={};try{seen=JSON.parse(store.getItem(SEEN)||'{}')||{};}catch{}
  const remember=()=>{try{store.setItem(SEEN,JSON.stringify(seen));}catch{}};
  const scene=B.create(board.done);
  // Quien vuelve de una misión aparece en la sala, junto al tablero; la primera vez, a la puerta del cuartel.
  settle(seen.visited?'cuartel':'base',seen.visited?B.BOARD-110:B.START);
  function settle(where,x){scene.place=where;scene.pass=null;P.WORLD.width=place().width;Object.assign(player,{x,y:B.FLOOR,vx:0,vy:0,grounded:true,ground:place().platforms[0],facing:1});B.camera(scene,camera,player,canvas.width,9);}
  function resize(){const box=canvas.getBoundingClientRect();if(!(box.width>0&&box.height>0))return;const w=Math.round(Math.max(400,Math.min(1000,B.HEIGHT*box.width/box.height))),tall=Math.round(w*box.height/box.width);if(canvas.width!==w||canvas.height!==tall){canvas.width=w;canvas.height=tall;}}
  new ResizeObserver(resize).observe(canvas);
  const sfx=(name,gain=.4)=>audio.play(name,{gain});
  function toast(text){const el=$('base-toast');el.textContent=text;el.classList.add('on');clearTimeout(toast.timer);toast.timer=setTimeout(()=>el.classList.remove('on'),4200);}
  function refresh(){access=ArcadeCampaign.profileAccess(store);profile=ArcadeProgression.load(store);inventory=ArcadeCampaign.locker(store);board=B.board({...access,level:access.current,profile});$('base-wallet').textContent=profile.wallet.toLocaleString('es-CO');$('base-lives').textContent=profile.lives;$('base-done').textContent=board.done.length+' / '+board.list.length;}

  // ── Paneles ──
  function open(id){
    if(panel||going||!loaded)return;panel=$(id);opener=document.activeElement;keys.clear();walkTo=null;hush();panel.hidden=false;document.body.classList.add('in-panel');sfx('uiSelect',.5);
  }
  function close(){if(!panel)return;panel.hidden=true;panel=null;document.body.classList.remove('in-panel');sfx('uiBack',.4);refresh();canvas.focus({preventScroll:true});}
  function use(id){
    if(id==='menu'){location.assign('index.html');return;}if(id==='use'){interact();return;}
    if(id==='cuartel'||id==='salir'){if(B.go(scene,id==='cuartel'?'cuartel':'base')){walkTo=null;hush();sfx('door',.5);}return;}
    if(id==='vega'){speak(B.radio(scene),null);sfx('radio',.35);return;}
    if(id==='board'){if(panel||going||!loaded)return;if(scene.place!=='cuartel')settle('cuartel',B.BOARD);open('panel-board');drawBoard();return;}
    open('panel-shop');const upgrades=id==='shop';ArcadeShopUI.tab=upgrades?'upgrades':'armory';$('shop-title').textContent=upgrades?'Mejoras':'Armería';$('shop-text').textContent=upgrades?'Mejoras permanentes. Valen en todas las misiones. La tecla M las abre desde cualquier sitio.':'';$('shop-text').hidden=!upgrades;
    ArcadeShopUI.counter($('shop-host'),{store,sections:upgrades?['upgrades']:['armory'],onChange(){$('base-wallet').textContent=ArcadeProgression.load(store).wallet.toLocaleString('es-CO');}});
    ($('shop-host').querySelector('button:enabled')||$('shop-close')).focus({preventScroll:true});
  }
  // ── Diálogo con la gente ──
  let speech=null;
  function speak(line,person){speech={...line,age:0};busy=person;$('talk-name').textContent=line.name;$('talk-text').textContent='';$('base-talk').hidden=false;}
  function hush(){speech=null;busy=null;$('base-talk').hidden=true;}
  function interact(){
    if(panel||going||!loaded)return;const target=B.target(scene,player);
    if(speech&&speech.age*38<speech.text.length){speech.age=99;return;}
    if(!target){hush();return;}
    if(target.kind==='person'){speak(B.talk(scene,target.person),target.person);sfx('uiMove',.5);return;}
    use(target.id);
  }

  // ── Tablero ──
  let chosen=null;
  const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;};
  function drawBoard(focus=true){
    refresh();const host=$('board-posters');host.replaceChildren();const wanted=location.hash.slice(1),first=board.open.find(m=>m.id===(chosen||wanted))||board.next;
    board.open.forEach((m,i)=>{
      const b=el('button','poster'+(m.done?' done':'')+(m.special?' special':'')+(m===board.next&&!m.done?' next':''));b.type='button';b.dataset.mission=m.id;b.style.setProperty('--tilt',(((i*37)%7-3)*.7)+'deg');
      const pic=el('span','poster-art');pic.style.backgroundImage='url("'+m.card.art+'")';b.append(pic,el('small','',(m.special?'ESPECIAL ':'MISIÓN ')+String(m.card.n).padStart(2,'0')),el('strong','',m.card.title));
      b.setAttribute('aria-label',(m.special?'Especial ':'Misión ')+m.card.n+' · '+m.card.title+(m.done?' · completada':m===board.next?' · siguiente':''));
      b.onclick=e=>{pick(m);if(e.detail===0&&e.isTrusted!==false)$('board-go').click();};b.onfocus=()=>pick(m);b.ondblclick=()=>$('board-go').click();host.append(b);});
    requestAnimationFrame(string);const wait=board.coming;$('board-coming').textContent=wait?'Llegarán más encargos. '+wait.need:'Ya no queda nada por clavar en este tablero.';
    pick(first);if(focus)host.querySelector('[data-mission="'+first.id+'"]')?.focus({preventScroll:true});
  }
  // Hilo rojo de chincheta a chincheta, en el orden de la historia.
  function string(){
    const svg=$('board-string'),host=$('board-posters'),box=svg.parentElement.getBoundingClientRect(),cork=svg.parentElement,pins=board.open.filter(m=>!m.special).map(m=>host.querySelector('[data-mission="'+m.id+'"]')).filter(Boolean).map(n=>({x:host.offsetLeft+n.offsetLeft+n.offsetWidth/2,y:host.offsetTop+n.offsetTop-2}));
    svg.setAttribute('width',cork.clientWidth);svg.setAttribute('height',cork.scrollHeight);svg.replaceChildren();if(!box.width)return;
    for(let i=1;i<pins.length;i++){const a=pins[i-1],b=pins[i];/* De una fila a la siguiente el hilo taparía los títulos: ahí se corta. */if(Math.abs(a.y-b.y)>60)continue;const line=document.createElementNS('http://www.w3.org/2000/svg','path');line.setAttribute('d','M'+a.x+' '+a.y+' Q'+(a.x+b.x)/2+' '+((a.y+b.y)/2+22)+' '+b.x+' '+b.y);svg.append(line);}
  }
  // El hilo se vuelve a tender cuando cambia el tamaño de las fotos o llega la letra: nunca queda descolocado.
  new ResizeObserver(()=>{if(panel?.id==='panel-board')string();}).observe($('board-posters'));document.fonts?.ready?.then(()=>{if(panel?.id==='panel-board')string();});
  function pick(m){
    chosen=m.id;for(const b of $('board-posters').children)b.setAttribute('aria-pressed',String(b.dataset.mission===m.id));
    $('detail-art').style.backgroundImage='url("'+m.card.art+'")';$('detail-kind').textContent=(m.special?'ESPECIAL ':'MISIÓN ')+String(m.card.n).padStart(2,'0')+' · '+m.card.kind;$('detail-title').textContent=m.card.title;$('detail-text').textContent=m.card.text;
    $('detail-prize').textContent=m.card.prize;$('detail-secrets').textContent=ArcadeMenuShell.secretText(m.secrets,Math.min(m.secrets,ArcadeMissionMap.secretsFound(profile,m.id)));$('detail-stamp').hidden=!m.done;if(innerWidth<=700)panel?.querySelector('.board-cork')?.scrollTo?.({top:0,behavior:'smooth'});
    const kit=m.special||m.done||access.developer?{missing:0}:ArcadeProgression.equipment(profile,m.mission),half=B.halfway(store,m,access.current),note=$('detail-kit'),go=$('board-go'),more=$('board-fresh');
    note.hidden=!kit.missing||half;note.textContent=kit.missing?(kit.shortfall?'Te faltan '+kit.missing+(kit.missing===1?' mejora':' mejoras')+' y al menos '+kit.shortfall.toLocaleString('es-CO')+' puntos: repite una misión para ganarlos.':'Antes de salir, compra '+kit.missing+(kit.missing===1?' mejora':' mejoras')+' con la tecla M.'):'';
    go.disabled=!!kit.missing&&!half;go.textContent=(half?'Seguir donde quedé':m.done?'Repetir la salida':'Salir ahora')+' →';go.onclick=()=>depart(m,half);more.hidden=!half;more.onclick=()=>depart(m,false);
  }

  // ── Equipo y salida ──
  // Antes de cada misión se elige qué se lleva: una cosa por hueco, cuatro como mucho.
  // Los especiales que traen sus propias armas, y el avión de la 10, salen sin preguntar.
  const BRING=m=>!m.special&&m.mission!==10;
  let choice=null,order=null;
  function depart(m,resume,href=B.link(m,resume)){
    if(going)return;if(m.mission===1&&!resume)try{ArcadeCampaign.write(store,{...(ArcadeCampaign.read(store)||{}),level:1,inventory});}catch{}
    order={m,href};if(BRING(m))pack();else leave();
  }
  function pack(){
    if(panel)panel.hidden=true;panel=$('panel-kit');panel.hidden=false;document.body.classList.add('in-panel');hush();
    inventory=ArcadeCampaign.locker(store);choice=Loadout.read(store,inventory.owned,inventory.selected);
    $('kit-mission').textContent=(order.m.special?'Especial ':'Misión ')+order.m.card.n+' · '+order.m.card.title;$('kit-back').textContent=board.open.length?'← Tablero':'← Base';drawKit();$('kit-go').focus({preventScroll:true});
  }
  function drawKit(focus){
    const W=ArcadeArsenal.weapons,host=$('kit-groups');host.replaceChildren();
    Loadout.GROUPS.forEach((g,i)=>{
      const col=el('section','kit-group'),head=el('h3');head.append(el('kbd','',String(i+1)),el('span','',g.name));col.append(head);
      const options=[...g.slots.filter(s=>inventory.owned.includes(s)),...(g.id==='main'||g.id==='bomb'?[null]:[])];
      for(const slot of options){
        const b=el('button','kit-weapon'+(choice[g.id]===slot?' chosen':''));b.type='button';b.dataset.kit=g.id+':'+(slot||0);b.setAttribute('aria-pressed',String(choice[g.id]===slot));
        if(slot){const art=el('canvas');art.width=88;art.height=68;const c=art.getContext('2d');c.imageSmoothingEnabled=false;c.scale(2,2);ArcadeWeaponRenderer.pickup(c,slot,22,17);b.append(art,el('strong','',ArcadeGoldenKey.NAMES[slot]&&profile.goldenKey?ArcadeGoldenKey.NAMES[slot]:W[slot].name),el('small','',W[slot].ammo===null?'Sin munición':(inventory.ammo[slot]||0)+' de munición'));}
        else b.classList.add('nothing'),b.append(el('strong','','Sin nada'),el('small','','Dejar el hueco vacío'));
        b.onclick=()=>{choice[g.id]=slot;sfx('uiMove',.5);drawKit(b.dataset.kit);};col.append(b);
      }
      const missing=g.slots.filter(s=>!inventory.owned.includes(s)).length;if(missing)col.append(el('p','kit-missing',missing===1?'Queda 1 arma por comprar en la armería.':'Quedan '+missing+' armas por comprar en la armería.'));
      host.append(col);
    });
    const names=Loadout.list(choice).map(s=>W[s].name);$('kit-line').textContent='Llevas '+names.length+' de '+Loadout.MAX+': '+new Intl.ListFormat('es').format(names)+'.';
    if(focus)host.querySelector('[data-kit="'+focus+'"]')?.focus({preventScroll:true});
  }
  $('kit-back').onclick=()=>{panel.hidden=true;panel=null;order=null;document.body.classList.remove('in-panel');use('board');};
  $('kit-go').onclick=()=>{Loadout.write(store,choice);leave();};
  // El viaje es la pantalla de carga de la propia misión (viaje.js): aquí solo se cierra la puerta.
  function leave(){
    if(going)return;going=order.href;seen.visited=true;seen.count=count();remember();for(const id of ['wind'])audio.loop(id,0);sfx('door',.5);
    $('base-loading').textContent='';$('base-loading').hidden=false;setTimeout(()=>{audio.setRunning(false);location.assign(going);},180);
  }

  // ── Teclado, ratón, táctil y mando ──
  const DIRS={ArrowLeft:'left',KeyA:'left',ArrowRight:'right',KeyD:'right'};
  window.addEventListener('keydown',e=>{
    if(going)return;
    if(panel){
      const dir={ArrowLeft:'ArrowLeft',KeyA:'ArrowLeft',ArrowRight:'ArrowRight',KeyD:'ArrowRight',ArrowUp:'ArrowUp',KeyW:'ArrowUp',ArrowDown:'ArrowDown',KeyS:'ArrowDown'}[e.code],on=document.activeElement;
      if(e.key==='Escape'||e.code==='Escape'){e.preventDefault();if(panel.id==='panel-kit')$('kit-back').click();else close();}
      else if(dir){e.preventDefault();step2d(dir);}
      else if(e.code==='Enter'||e.code==='NumpadEnter'||e.code==='Space'){
        // En el tablero, Entrar sale a la misión marcada; en el equipo y en las tiendas pulsa lo que está elegido.
        if(e.repeat)return;e.preventDefault();if(on?.classList?.contains('poster'))$('board-go').click();else if(on?.tagName==='BUTTON'&&panel.contains(on))on.click();}
      else if(panel.id==='panel-board'&&/^(Digit|Numpad)\d$/.test(e.code)){e.preventDefault();const n=Number(e.code.slice(-1))||10;panel.querySelector('[data-mission="m'+n+'"]')?.focus({preventScroll:true});}
      else if(e.key==='Tab'){const list=[...panel.querySelectorAll('button')].filter(b=>!b.disabled&&b.getClientRects().length),i=list.indexOf(on);if(list.length){e.preventDefault();list[(i+(e.shiftKey?-1:1)+list.length)%list.length].focus();}}
      return;}
    if(e.ctrlKey||e.metaKey||e.altKey||scene.pass)return;
    if(DIRS[e.code]){e.preventDefault();keys.add(DIRS[e.code]);walkTo=null;return;}
    if(e.target?.tagName==='BUTTON'&&(e.code==='Space'||e.code==='Enter'))return;
    if(e.repeat)return;
    if(['ArrowUp','KeyW','KeyE','Enter'].includes(e.code)){e.preventDefault();interact();}
    else if(e.code==='Space'){e.preventDefault();if(speech)interact();else jump=true;}
    else if(e.code==='Escape'){e.preventDefault();if(speech)hush();else use('menu');}
    else if(e.code==='KeyM'){e.preventDefault();use('shop');}
  });
  // Los números eligen misión en el tablero: aquí no son armas.
  ArcadeControls.reserveKeys?.(Array.from({length:10},(_,i)=>['Digit'+i,'Numpad'+i]).flat());
  // Las flechas (o WASD) van al botón más cercano en esa dirección, prefiriendo la misma fila o columna.
  function step2d(key){
    const list=[...panel.querySelectorAll('button')].filter(b=>!b.disabled&&b.getClientRects().length),from=list.includes(document.activeElement)?document.activeElement:null;if(!from){list[0]?.focus();return;}
    const a=from.getBoundingClientRect(),dx={ArrowLeft:-1,ArrowRight:1}[key]||0,dy={ArrowUp:-1,ArrowDown:1}[key]||0;let best=null,score=1e9;
    for(const b of list){if(b===from)continue;const q=b.getBoundingClientRect(),x=(q.left+q.width/2)-(a.left+a.width/2),y=(q.top+q.height/2)-(a.top+a.height/2),main=dx?x*dx:y*dy,size=dx?(a.width+q.width)/2:(a.height+q.height)/2;if(main<size*.45)continue;
      const off=dx?Math.max(0,Math.abs(y)-(a.height+q.height)/2):Math.max(0,Math.abs(x)-(a.width+q.width)/2),v=main+off*6+(dx?Math.abs(y):Math.abs(x))*.6;if(v<score){score=v;best=b;}}
    if(best){best.focus({preventScroll:true});best.scrollIntoView?.({block:'nearest',inline:'nearest'});sfx('uiMove',.35);}
  }
  window.addEventListener('keyup',e=>{if(DIRS[e.code])keys.delete(DIRS[e.code]);});window.addEventListener('blur',()=>keys.clear());
  // Pulsar en el suelo lleva hasta allí; sobre un puesto o una persona, además, se usa.
  canvas.addEventListener('pointerdown',e=>{
    if(panel||!loaded||scene.pass)return;audio.unlock();canvas.focus({preventScroll:true});if(speech&&speech.age*38<speech.text.length){speech.age=99;return;}
    const box=canvas.getBoundingClientRect(),x=(e.clientX-box.left)/box.width*canvas.width+camera.x,spot={x},target=B.target(scene,spot);
    walkTo={x:Math.max(place().min,Math.min(place().width-place().min,target?.kind==='person'?target.person.x+(player.x<target.person.x?-24:24):x)),use:!!target&&(e.clientY-box.top)/box.height>.18};hush();});
  for(const b of document.querySelectorAll('[data-go]'))b.onclick=()=>{audio.unlock();use(b.dataset.go);};
  for(const b of document.querySelectorAll('[data-close]'))b.onclick=close;
  $('base-talk').onclick=()=>{if(speech&&speech.age*38<speech.text.length)speech.age=99;else hush();};
  for(const type of ['pointerdown','keydown'])document.addEventListener(type,()=>audio.unlock(),{capture:true,once:true});
  document.addEventListener('visibilitychange',()=>audio.setRunning(!document.hidden));
  let padUp=false;
  function pad(){const raw=ArcadeControls.decorate({left:keys.has('left'),right:keys.has('right'),up:false,jumpPressed:false,jumpHeld:false});if(raw.up&&!padUp&&!panel&&!going)interact();padUp=!!raw.up;return raw;}

  // ── Tiempo ──
  function step(dt){
    if(going)return;
    const was=scene.place;B.update(scene,player,dt,busy);if(scene.place!==was){P.WORLD.width=place().width;player.ground=place().platforms[0];player.y=B.FLOOR;B.camera(scene,camera,player,canvas.width,9);}if(speech){speech.age+=dt;$('talk-text').textContent=speech.text.slice(0,Math.floor(speech.age*38));}
    const raw=panel||scene.pass?{}:pad();let input={left:!!raw.left,right:!!raw.right,run:true,jumpPressed:jump||!!raw.jumpPressed,jumpHeld:true};jump=false;
    if(walkTo&&!input.left&&!input.right){const d=walkTo.x-player.x;if(Math.abs(d)<6){const go=walkTo;walkTo=null;if(go.use)interact();}else{input.left=d<0;input.right=d>0;input.run=true;}}
    if(speech&&(input.left||input.right))hush();
    player.speedBonus=1.12;mode=P.step(player,input,dt,place().platforms,{ladders:[],anchors:[]});player.x=Math.max(place().min,Math.min(place().width-place().min,player.x));player.aim={x:player.facing,y:0};player.crouching=false;player.aimHeight=28;ArcadeSoldierAnimation.advanceWalk(player,dt);/* Correr y mantener el salto van siempre puestos en la base: no cuentan como que se esté moviendo. */P.updateIdle(player,{left:input.left,right:input.right,jump:input.jumpPressed},dt);
    if(player.grounded&&Math.abs(player.vx)>20){left+=Math.abs(player.vx)*dt;if(left>34){left=0;sfx('step',.16);}}
    B.camera(scene,camera,player,canvas.width,dt);
  }
  function render(){
    R.draw(ctx,scene,{camera,w:canvas.width,h:canvas.height,player,mode,stats,powers,board,inventory,unlocked:slot=>ArcadeArmory.open(slot),target:B.target(scene,player),busy:!!panel||!!speech});
  }
  function loop(t){ArcadeControls.poll?.(t);const dt=Math.min(.05,(t-last)/1000||0);last=t;if(loaded){let rest=dt;while(rest>1e-6){const d=Math.min(1/120,rest);step(d);rest-=d;}render();}requestAnimationFrame(loop);}
  function arrive(){
    resize();B.camera(scene,camera,player,canvas.width,9);refresh();audio.setRunning(true);audio.loop('wind',.08);
    try{audio.music?.setTheme?.('marea');audio.music?.setMode?.('explore');}catch{}
    const news=B.arrivals(seen.count??-1,count());
    if(!seen.visited)speak({name:'VEGA · PILOTO',text:'Bienvenido a la base, Cap. Los encargos cuelgan dentro del cuartel: entra con W. Muévete con A y D, y con M mejoras a tu cazador.'},null);
    else if(news.length)toast('A la venta en la armería: '+new Intl.ListFormat('es').format(news.map(n=>ArcadeArsenal.weapons[n].name)));
    seen.visited=true;seen.count=count();remember();
    // Quien viene de otra misión pasa por aquí a elegir equipo y sigue su camino.
    const next=new URLSearchParams(location.search).get('salida'),m=next&&board.list.find(m=>m.id===next);
    if(m&&m.open){hush();history.replaceState(null,'','base.html');settle('cuartel',B.BOARD);depart(m,false,m.card.href+'?entry=campaign');return;}
    if(location.hash.length>1){chosen=board.open.some(m=>m.id===location.hash.slice(1))?location.hash.slice(1):null;hush();use('board');}
  }
  R.load().then(()=>{loaded=true;$('base-loading').hidden=true;arrive();if(new URLSearchParams(location.search).has('debug'))window.__base={settle,player,scene,camera,canvas,step,render,get board(){return board;},use,close,depart,advance(s){for(let i=0;i<s*120;i++)step(1/120);render();}};}).catch(e=>{console.error(e);$('base-loading').textContent='No se pudo cargar la base. Recarga la página para volver a intentarlo.';});
  requestAnimationFrame(loop);
})();
