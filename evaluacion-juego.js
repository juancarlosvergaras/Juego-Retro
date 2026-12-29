(function(root){
 'use strict';
 // Enlace con evaluacionjuego.proyectoia.org. Solo se enciende al llegar desde allí (?evaluar): abre
 // cualquier misión, guarda la partida aparte y, con F8, envía la pantalla, los tres segundos
 // anteriores y los datos exactos de ese instante. Sin ese enlace no hace nada.
 const FLAG='cap-dollar.evaluacion.v1',PREFIX='cap-dollar.evaluacion:';
 const pages={'base.html':'general','index.html':'m1','level-two.html':'m2','velada.html':'m2','level-three.html':'m3','level-four.html':'m4','level-five.html':'m5','level-six.html':'m6','level-seven.html':'m7','level-eight.html':'m8','level-nine.html':'m9','level-ten.html':'m10','quimera.html':'quimera','fuga.html':'fuga','tren.html':'tren','puerto.html':'puerto'};
 const forms={soldier:'Soldado',wolf:'Lobo',zombie:'Zombi',robot:'Robot',tank:'Mini tanque',fighter:'Luchador',hero:'Centella Azul'};
 const EACH=125,FRAMES=25;
 const isolated=store=>({getItem:k=>store.getItem(PREFIX+k),setItem:(k,v)=>store.setItem(PREFIX+k,String(v)),removeItem:k=>store.removeItem(PREFIX+k)});
 // Resumen de un objeto de la partida: números, textos y lo que tenga cerca, sin imágenes ni funciones.
 function digest(value,depth){
  if(typeof value==='number')return Number.isFinite(value)?Math.round(value*100)/100:String(value);
  if(typeof value==='string')return value.slice(0,80);
  if(typeof value==='boolean'||value===null)return value;
  if(typeof value!=='object'||depth<0)return undefined;
  if(value instanceof Set||value instanceof Map)return digest([...(value instanceof Map?value.keys():value)],depth);
  if(ArrayBuffer.isView(value))return undefined;
  if(Array.isArray(value)){
   if(value.length<=12&&value.every(v=>typeof v!=='object'||v===null))return value.map(v=>digest(v,0)).filter(v=>v!==undefined);
   const near=depth>0?value.slice(0,6).map(v=>digest(v,depth-1)).filter(v=>v!==undefined):[];
   return near.length?{total:value.length,primeros:near}:{total:value.length};
  }
  if(root.Node&&value instanceof root.Node||root.CanvasRenderingContext2D&&value instanceof root.CanvasRenderingContext2D)return undefined;
  const out={},most=depth?60:14;let n=0;
  for(const key of Object.keys(value)){let v;try{v=digest(value[key],depth-1);}catch{continue;}if(v!==undefined&&!(typeof v==='object'&&v&&!Object.keys(v).length)){out[key]=v;if(++n>=most)break;}}
  return out;
 }
 // Tiempo jugado: solo suma entre dos momentos seguidos de juego, así que una pausa o un salto no cuentan.
 function stopwatch(){
  let last=0,on=false,total=0;
  return{tick(now,playing){if(on&&playing)total+=Math.min(1000,Math.max(0,now-last));last=now;on=playing;return total;},get seconds(){return Math.floor(total/1000);}};
 }
 // Equipo que un jugador llevaría al llegar a esta misión: formas de las anteriores y mejoras exigidas.
 function equip(store,id,P=root.ArcadeProgression){
  const profile=P.load(store),level=Number(id.slice(1))||({quimera:6,fuga:5,tren:9,puerto:10})[id]||1;
  if(level>2)profile.zombieUnlocked=true;if(level>3)profile.robotUnlocked=true;/* El mini tanque solo se gana en la 04, que tiene ruta alternativa: a la 05 se puede llegar sin él. */if(level>5)profile.tankUnlocked=true;if(level>5)profile.fighterUnlocked=true;
  const upgrades=P.catalog.filter(c=>c.kind==='upgrade');
  for(let guard=0;guard<40&&P.equipment(profile,Math.min(10,level)).missing;guard++){
   const next=upgrades.filter(c=>(profile.levels[c.id]||0)<c.max).sort((a,b)=>(profile.levels[a.id]||0)-(profile.levels[b.id]||0))[0];
   if(!next)break;P.raise(profile.levels,next,(profile.levels[next.id]||0)+1);
  }
  P.save(profile,store);return profile;
 }
 function turnedOn(){
  try{const on=new URLSearchParams(root.location.search).has('evaluar');if(on)root.sessionStorage.setItem(FLAG,'1');return on||root.sessionStorage.getItem(FLAG)==='1';}catch{return false;}
 }
 function install(){
  const local=/^(localhost|127\.0\.0\.1)$/.test(root.location.hostname),server=local?'http://localhost:8081':'https://evaluacionjuego.proyectoia.org';
  const page=root.location.pathname.split('/').pop()||'index.html',level=pages[page]||'general',started=Date.now();
  // Los juegos dejan ver su estado con ?debug: se pide aquí para que la captura lo pueda leer.
  const url=new URL(root.location.href);url.searchParams.delete('evaluar');if(!url.searchParams.has('debug'))url.searchParams.set('debug','');root.history.replaceState(root.history.state,'',url);
  const errors=[],inputs=[],pace=[],ring=[];let last=0,taken=0,device='',busy=false,chip=null,flag=null,rest='';
  const note=(kind,text)=>{errors.push({hace:Date.now(),tipo:kind,texto:String(text).slice(0,400)});if(errors.length>20)errors.shift();};
  root.addEventListener('error',e=>{if(e.target&&e.target!==root)note('recurso',e.target.src||e.target.href||e.target.tagName);else note('error',(e.message||'')+' '+(e.filename||'').split('/').pop()+':'+e.lineno+':'+e.colno+' '+(e.error?.stack||'').split('\n').slice(1,4).join(' | '));},true);
  root.addEventListener('unhandledrejection',e=>note('promesa',e.reason?.stack||e.reason));
  const log=root.console.error;root.console.error=(...a)=>{note('consola',a.map(String).join(' '));log.apply(root.console,a);};
  const press=(what,how)=>{inputs.push({hace:Date.now(),que:what,como:how});if(inputs.length>60)inputs.shift();};
  root.addEventListener('keydown',e=>{
   if(e.code==='F8'){e.preventDefault();e.stopImmediatePropagation();if(!e.repeat)report();return;}
   if(e.isTrusted&&!e.repeat){device='teclado';press(e.code,'pulsa');}},true);
  root.addEventListener('keyup',e=>{if(e.isTrusted)press(e.code,'suelta');},true);
  root.addEventListener('pointerdown',e=>{if(e.isTrusted){device=e.pointerType==='touch'?'táctil':'mouse';press(device+' '+e.button+' en '+Math.round(e.clientX)+','+Math.round(e.clientY),'pulsa');}},true);
  root.addEventListener('pointerup',e=>{if(e.isTrusted)press((e.pointerType==='touch'?'táctil':'mouse')+' '+e.button,'suelta');},true);
  const doc=root.document,big=c=>{const r=c.getBoundingClientRect();return r.width*r.height;};
  // El lienzo que se está viendo: la partida o la escena de historia que la tapa.
  const stage=()=>{let best=null;for(const c of doc.querySelectorAll('canvas'))if(big(c)>(best?big(best):20000))best=c;if(!best)return null;const r=best.getBoundingClientRect();return doc.elementsFromPoint(r.left+r.width/2,Math.min(root.innerHeight-1,r.top+r.height/2)).find(e=>e.tagName==='CANVAS'&&big(e)>20000)||best;};
  let target=null;
  function watch(t){
   root.requestAnimationFrame(watch);
   if(last){pace.push(t-last);if(pace.length>300)pace.shift();}last=t;
   if(t-taken<EACH||doc.hidden||doc.querySelector('.overlay:not([hidden]) .overlay-panel')?.offsetParent)return;taken=t;
   target=stage();if(!target?.width)return;
   const ratio=Math.max(.4,Math.min(2.5,target.width/target.height)),w=Math.round(Math.sqrt(66000*ratio)),h=Math.round(w/ratio);
   const slot=ring.length<FRAMES?{c:doc.createElement('canvas')}:ring.shift();
   if(slot.c.width!==w||slot.c.height!==h){slot.c.width=w;slot.c.height=h;}
   try{slot.c.getContext('2d').drawImage(target,0,0,w,h);slot.t=Date.now();ring.push(slot);}catch{}
  }
  root.requestAnimationFrame(watch);
  // Se cuenta la misión con sus escenas de historia. No cuentan la pausa, los menús, la carga, los
  // resultados ni el rato con otra ventana delante.
  const shown=sel=>[...doc.querySelectorAll(sel)].some(e=>e.getClientRects().length&&root.getComputedStyle(e).visibility!=='hidden');
  const playing=()=>!doc.hidden&&doc.hasFocus()&&!shown('#level-loading,#main-menu,#mission-results,.controls-dialog,.overlay .overlay-panel')&&(!root.__game?.paused||shown('.story-cinema'));
  const watchTime=stopwatch(),visit=[...root.crypto.getRandomValues(new Uint8Array(12))].map(b=>b.toString(16).padStart(2,'0')).join('');let sent=0,due=0;
  function sendTime(){
   const s=watchTime.seconds;if(s<=sent)return;const before=sent;sent=s;due=Date.now()+15000;
   root.fetch(server+'/api/juego/tiempo',{method:'POST',credentials:'include',keepalive:true,headers:{'Content-Type':'application/json','X-Evaluacion':'1'},body:JSON.stringify({nivel:level,visita:visit,segundos:s})}).then(r=>{if(!r.ok)sent=before;}).catch(()=>{sent=before;});
  }
  root.setInterval(()=>{const now=playing();watchTime.tick(root.performance.now(),now);if(Date.now()>=due||!now)sendTime();},250);
  root.addEventListener('pagehide',sendTime);doc.addEventListener('visibilitychange',()=>{if(doc.hidden)sendTime();});
  function sheet(now){
   if(ring.length<2)return null;
   const {width:w,height:h}=ring[ring.length-1].c,cols=w>h?5:8,rows=Math.ceil(ring.length/cols),out=doc.createElement('canvas'),c=out.getContext('2d');out.width=w*cols;out.height=rows*(h+20);
   c.fillStyle='#0b141b';c.fillRect(0,0,out.width,out.height);c.fillStyle='#ffe7ae';c.font='14px sans-serif';
   ring.forEach((f,i)=>{const x=i%cols*w,y=Math.floor(i/cols)*(h+20);c.drawImage(f.c,x,y+20);c.fillText('−'+((now-f.t)/1000).toFixed(2).replace('.',',')+' s',x+6,y+15);});
   return out.toDataURL('image/webp',.86);
  }
  const text=sel=>[...doc.querySelectorAll(sel)].filter(e=>e.offsetParent!==null).map(e=>e.innerText.replace(/\s+/g,' ').trim()).filter(Boolean).join(' | ').slice(0,500);
  function context(now){
   const g=root.__game,frames=[...pace].sort((a,b)=>a-b),mean=frames.reduce((a,b)=>a+b,0)/(frames.length||1),p=g?.player,inv=g?.stats?.inventory;
   const ago=list=>list.map(({hace,...x})=>({hace_ms:now-hace,...x}));
   const state=d=>g?{jugador:digest(p,Math.min(1,d)),combate:digest(g.stats,Math.min(1,d)),estado:digest(g.state,d),escena:digest(g.scene,1),tiempo_escena:digest(g.sceneTime,0),en_pausa:digest(g.paused,0),perfil:digest(g.profile,1)}:null;
   let partida=state(2);if(JSON.stringify(partida)?.length>24000)partida=state(1);
   return{nivel:level,pagina:page,programa:[...doc.scripts].map(s=>s.src.split('/').pop()).filter(s=>/(-game|^game|^quimera|^puerto|^tren|^fuga)\b/.test(s)).slice(0,6),segundos_abierto:Math.round((now-started)/1000),
    forma:forms[p?.form]||'',arma:g?.state?.guns?.[g.state.gun]?.name||root.ArcadeArsenal?.weapons?.[inv?.selected]?.name||'',dificultad:root.ArcadeDifficulty?.get?.(root.ArcadeDifficulty.load?.())?.name||'',ultimo_control:device,
    indicadores:text('.game-toolbar,.hud,.boss-hud,.ammo-hud,#challenge-status'),texto_en_escena:text('.story-cinema:not([hidden])'),menu_abierto:text('.overlay:not([hidden]) h2,#main-menu:not([hidden]) h2'),
    rendimiento:{cuadros_por_segundo:Math.round(1000/(mean||1)),peor_cuadro_ms:Math.round(frames[frames.length-1]||0),p95_ms:Math.round(frames[Math.floor(frames.length*.95)]||0)},
    equipo:{navegador:root.navigator.userAgent,pantalla:root.screen.width+'x'+root.screen.height,ventana:root.innerWidth+'x'+root.innerHeight,densidad:root.devicePixelRatio,lienzo:target?target.width+'x'+target.height:'',mandos:[...(root.navigator.getGamepads?.()||[])].filter(Boolean).map(x=>x.id)},
    entradas:ago(inputs.filter(x=>now-x.hace<6000)),errores:ago(errors),partida};
  }
  // El aviso va en la barra de arriba; si una escena la tapa, sale un momento en la esquina.
  const covered=()=>{const r=chip.getBoundingClientRect();return !r.width||doc.elementFromPoint(r.left+r.width/2,r.top+r.height/2)!==chip;};
  function say(message,kind){
   if(!chip)return;chip.textContent=message;chip.dataset.estado=kind||'';flag.textContent=message;flag.dataset.estado=kind||'';flag.hidden=!covered();
   clearTimeout(say.timer);say.timer=setTimeout(()=>{chip.textContent=rest;chip.dataset.estado='';flag.hidden=true;},kind==='mal'?9000:3500);
  }
  async function report(){
   // El menú no se dibuja en el lienzo: la foto saldría sin él.
   if(doc.querySelector('#main-menu:not([hidden])')){say('El menú no sale en la foto. Cópialo con Windows + Mayús + S y pégalo en la evaluación','mal');return;}
   if(busy)return;busy=true;say('Guardando…');
   try{
    const now=Date.now();target=stage()||target;let photo=null;
    // WebGL vacía su lienzo al presentar: la foto se toma dentro de un cuadro.
    await new Promise(r=>root.requestAnimationFrame(()=>{try{photo=target?.toDataURL('image/png');}catch(e){note('captura',e);}r();}));
    const answer=await root.fetch(server+'/api/juego/captura',{method:'POST',credentials:'include',headers:{'Content-Type':'application/json','X-Evaluacion':'1'},body:JSON.stringify({nivel:level,foto:photo,secuencia:sheet(now),contexto:context(now)})});
    if(answer.status===401)throw Error('Entra primero en la evaluación');
    const data=await answer.json();if(!answer.ok)throw Error(data.error);
    say('Captura guardada · '+data.total+' por describir','bien');
   }catch(e){say(e instanceof TypeError?'Sin conexión: la captura no se guardó':e.message||'No se pudo guardar','mal');}
   busy=false;
  }
  function mount(){
   rest='F8 · Reportar un problema';chip=doc.createElement('button');chip.type='button';chip.className='evaluation-chip';chip.textContent=rest;chip.title='Guarda la pantalla para la evaluación sin parar la partida';
   chip.onclick=()=>{report();chip.blur();};
   const bar=doc.querySelector('.game-toolbar');bar?.append(chip);
   flag=doc.createElement('output');flag.className='evaluation-chip evaluation-flag';flag.hidden=true;doc.body.append(flag);
   const pause=doc.getElementById('pause-options');if(pause){const b=doc.createElement('button');b.type='button';b.className='secondary';b.textContent='Reportar un problema (F8)';b.onclick=()=>report();pause.append(b);}
   root.fetch(server+'/api/juego/estado',{credentials:'include'}).then(r=>r.json()).then(d=>{if(!d.persona)say('Entra en la evaluación para guardar capturas','mal');}).catch(()=>say('No hay conexión con la evaluación','mal'));
  }
  mount();
  return{report,context:()=>context(Date.now()),level,playing,time:watchTime};
 }
 const active=!!root.document&&turnedOn(),api={active,storage:store=>active&&store?isolated(store):store,equip,digest,pages,isolated,stopwatch};
 if(typeof module!=='undefined'&&module.exports)module.exports=api;else{root.ArcadeEvaluation=api;if(active)Object.assign(api,install());}
})(typeof window!=='undefined'?window:globalThis);
