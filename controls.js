(function(root){
 'use strict';
 const STORE='cap-dollar.controls.v1';
 const actions=[
  ['left','Izquierda','KeyA',['KeyA','ArrowLeft'],14],['right','Derecha','KeyD',['KeyD','ArrowRight'],15],
  ['up','Subir / entrar / apuntar arriba','KeyW',['KeyW','ArrowUp'],12],['down','Agacharse / enterrarse','KeyS',['KeyS','ArrowDown'],13],
  ['jump','Saltar','Space',['Space'],0],['fire','Disparar / zarpazo / rayos','KeyJ',['KeyJ','KeyX','Numpad0'],7],
  ['kick','Patada / plasma','KeyL',['KeyL'],1],
  ['run','Correr / turbo','ShiftLeft',['ShiftLeft','ShiftRight'],5],
  // C hace lo mismo que Control: en una ventana normal, Ctrl+W es del navegador y cierra la pestaña.
  ['aimHold','Mantener para apuntar quieto','ControlLeft',['ControlLeft','ControlRight','KeyC'],null],
  ['hook','Gancho','KeyE',['KeyE'],2],['jet','Activar jetpack','KeyF',['KeyF'],10],
  ['form','Cambiar forma','KeyT',['KeyT'],3],['reload','Recargar','KeyR',['KeyR'],4],
  // Solo las cabinas y las peleas de los mundos especiales (freno, granada, giro, barrido): no salen en la tabla.
  ['power','Acción especial','KeyG',['KeyG'],6],['cyclePower','Segunda acción especial','KeyH',['KeyH','KeyB'],null],['nextWeapon','Arma siguiente','BracketRight',['BracketRight'],11],
  ['prevWeapon','Arma anterior','BracketLeft',['BracketLeft'],8],['pause','Pausa / continuar','Escape',['Escape','KeyP'],9],
  ['shop','Mejoras','KeyM',['KeyM'],null],
  ['restart','Checkpoint (misión 1)','KeyZ',['KeyZ'],null],
  ...Array.from({length:9},(_,i)=>['weapon'+(i+1),'Arma '+(i+1),'Digit'+(i+1),['Digit'+(i+1),'Numpad'+(i+1)],null])
 ].map(([id,label,code,keys,button])=>({id,label,code,keys,button,...(id==='power'||id==='cyclePower'?{hidden:true}:{})}));
 const buttonNames=['A','B','X','Y','LB','RB','LT','RT','Vista','Menú','Stick izquierdo','Stick derecho','Cruceta ↑','Cruceta ↓','Cruceta ←','Cruceta →'];
 // mouse: 'free' apunta con el puntero; 'classic' dispara hacia donde apuntan las teclas.
 // rightButton: 'auto' usa el golpe de la forma y, con el soldado, recarga; también puede ser gancho.
 // sensX y sensY: cuánto corre la mira por cada centímetro de mouse; stick: velocidad de la mira con el mando.
 const fresh=()=>({mode:'auto',deadzone:.24,mouse:'free',sensX:1,sensY:1,stick:1,rightButton:'auto',keyboard:{},gamepad:{}});
 function clean(value){const result=fresh();if(!value||typeof value!=='object')return result;
  if(['auto','keyboard','gamepad'].includes(value.mode))result.mode=value.mode;
  if(['free','classic'].includes(value.mouse))result.mouse=value.mouse;if(['auto','kick','hook'].includes(value.rightButton))result.rightButton=value.rightButton;
  if(Number.isFinite(value.deadzone))result.deadzone=Math.max(.1,Math.min(.6,value.deadzone));
  for(const id of ['sensX','sensY','stick'])if(Number.isFinite(value[id]))result[id]=Math.max(.25,Math.min(3,value[id]));
  for(const a of actions){const k=value.keyboard?.[a.id],b=value.gamepad?.[a.id];if(typeof k==='string'&&/^(Key[A-Z]|Digit[0-9]|Numpad[0-9]|Arrow(Up|Down|Left|Right)|Space|Shift(Left|Right)|Control(Left|Right)|Bracket(Left|Right)|Comma|Period|Semicolon|Quote|Slash|Backslash|Minus|Equal|Enter|Backspace)$/.test(k))result.keyboard[a.id]=k;if(b===null||Number.isInteger(b)&&b>=0&&b<16)result.gamepad[a.id]=b;}
  // Apuntar quieto pasó por K y por Shift: quien los tenía guardados estrena Control. Shift vuelve a ser correr.
  if(/^(KeyK|Shift(Left|Right))$/.test(result.keyboard.aimHold||''))delete result.keyboard.aimHold;
  return result;
 }
 function load(store){try{return clean(JSON.parse(store.getItem(STORE)));}catch{return fresh();}}
 function keyboardAction(settings,code,key=''){if(/^Arrow(Left|Right|Up|Down)$/.test(key))code=key;if(code==='Escape')return actions.find(a=>a.id==='pause');return actions.find(a=>settings.keyboard[a.id]===code)||actions.find(a=>!settings.keyboard[a.id]&&a.keys.includes(code));}
 function sample(pad,settings){const held=new Set(),aim={x:0,y:0};if(!pad||pad.connected===false)return{held,aim};
  for(const a of actions){const b=Object.hasOwn(settings.gamepad,a.id)?settings.gamepad[a.id]:a.button;if(b!==null&&(pad.buttons[b]?.pressed||pad.buttons[b]?.value>.5))held.add(a.id);}
  const axis=i=>Number.isFinite(pad.axes[i])?pad.axes[i]:0,d=settings.deadzone;
  if(axis(0)<-d)held.add('left');if(axis(0)>d)held.add('right');if(axis(1)<-d)held.add('up');if(axis(1)>d)held.add('down');
  const x=axis(2),y=axis(3),m=Math.hypot(x,y);if(m>d){const angle=Math.round(Math.atan2(y,x)/(Math.PI/4))*Math.PI/4;aim.x=Math.abs(Math.cos(angle))<.01?0:Math.cos(angle);aim.y=Math.abs(Math.sin(angle))<.01?0:Math.sin(angle);}
  return{held,aim};
 }
 // The same canonical actions feed the existing combat code in both missions.
 // Sources are tracked separately so releasing a pad never releases a held key.
 function createRouter(emit){const sources=new Map();let active=new Set();
  function sync(){const next=new Set([...sources.values()].flatMap(s=>[...s])),previous=active;active=next;for(const id of previous)if(!next.has(id))emit(id,false);for(const id of next)if(!previous.has(id))emit(id,true);}
  return{get held(){return active;},set(source,ids){if(ids.length===0)sources.delete(source);else sources.set(source,new Set(ids));sync();},clear(){sources.clear();sync();}};
 }
 let steady=null;
 function decorateInput(input,held,aim,vehicle=false){const result={...input};for(const [id,key]of Object.entries({left:'left',right:'right',up:'up',down:'down',run:'run',hook:'hookHeld',kick:'kick',power:'power',aimHold:'aimHold'}))if(held.has(id))result[key]=true;
  if(held.has('up'))result.aimUp=true;if(held.has('down'))result.aimDown=true;
  if(held.has('fire'))result.fire=result.fireHeld=true;
  if(aim)result.aimVector=aim;
  // Al volante nadie se queda quieto; solo en la moto se puede soltar el manillar para apuntar con las teclas.
  if(vehicle&&vehicle!=='moto')result.aimHold=false;
  // Con esta tecla mantenida los pies no se mueven: las teclas de dirección solo apuntan, en ocho sentidos.
  if(result.aimHold){
    const x=(result.right?1:0)-(result.left?1:0),y=(result.down?1:0)-(result.up?1:0),m=Math.hypot(x,y);
    if(m)steady={x:x/m,y:y/m};if(steady&&!aim){result.aimVector=steady;result.steady=true;}
    result.left=result.right=result.up=result.down=result.run=result.aimUp=result.aimDown=false;
  }else steady=null;
  return result;
 }
 function keyName(code){return({Space:'Espacio',ArrowUp:'↑',ArrowDown:'↓',ArrowLeft:'←',ArrowRight:'→',ShiftLeft:'Shift',ControlLeft:'Ctrl',ControlRight:'Ctrl der.',ShiftRight:'Shift der.',Escape:'Esc',BracketLeft:'[',BracketRight:']'})[code]||code.replace(/^Key/,'').replace(/^Digit/,'').replace(/^Numpad/,'Num ');}
 function bind(settings,kind,id,value){const map=settings[kind==='key'?'keyboard':'gamepad'],action=actions.find(a=>a.id===id);
  if(!action)return{ok:false,message:'Acción desconocida.'};
  const conflict=actions.find(a=>a.id!==id&&(kind==='key'?(map[a.id]?map[a.id]===value:a.keys.includes(value)):(Object.hasOwn(map,a.id)?map[a.id]:a.button)===value));
  // Lo que ya estaba ocupado se intercambia: ninguna acción se queda sin tecla ni sin botón.
  if(conflict&&value!==null)map[conflict.id]=kind==='key'?map[id]||action.code:Object.hasOwn(map,id)?map[id]:action.button;
  map[id]=value;return{ok:true,message:conflict&&value!==null?(kind==='key'?'Teclas intercambiadas: ':'Botones intercambiados: ')+action.label+' y '+conflict.label+'.':''};
 }
 // Orden de la tabla de asignaciones: cada acción aparece una sola vez.
 const groups=[['Movimiento',['left','right','up','down','jump','run','hook','jet']],['Combate',['fire','kick','aimHold']],['Formas, poderes y armas',['form','shop','reload','nextWeapon','prevWeapon',...Array.from({length:9},(_,i)=>'weapon'+(i+1))]],['Partida',['pause','restart']]];
 // A controller has no native browser focus navigation. Keep an explicit selection,
 // including after a purchase replaces its button or a mouse click blurs the menu.
 function createMenuFocus(doc,visible){
  let surface=null,index=0,marked=null;
  function clear(){marked?.classList.remove('gamepad-focus');marked=null;}
  function list(host){return [...host.querySelectorAll('button,a[href],input,select')].filter(el=>!el.disabled&&visible(el));}
  function select(host,el){if(!el)return null;clear();el.focus({preventScroll:true});el.classList.add('gamepad-focus');marked=el;surface=host;index=Math.max(0,list(host).indexOf(el));el.scrollIntoView?.({block:'nearest',inline:'nearest'});return el;}
  function ensure(host){const choices=list(host);if(host!==surface){clear();surface=host;index=0;}if(!choices.length){clear();return null;}const active=doc.activeElement,current=choices.includes(active)?active:choices[Math.min(index,choices.length-1)];if(current!==marked||active!==current)select(host,current);return current;}
  function move(host,delta){const current=ensure(host),choices=list(host);return choices.length?select(host,choices[(choices.indexOf(current)+delta+choices.length)%choices.length]):null;}
  return{ensure,move,list,clear};
 }
 function install(){
  const doc=root.document;let store;try{store=root.localStorage;}catch{}let settings=load(store),capture=null,aim=null,padIndex=null,wasPad=false,previous=new Set(),neutral=true,lastMenu=null,lastStatus='',statusNode,rows=[],notice,dialog,returnFocus,menuRepeat=0,lastDirection='',focused=true;
  // Teclas cuya pulsación consumió este módulo: solo a ellas se les consume también la suelta.
  const routed=new Set();
  let keyAllowed=()=>true;
  // Teclas que una misión reserva para sí: llegan tal cual, sin convertirse en la acción compartida.
  let raw=new Set();
  const emit=(id,down)=>{const a=actions.find(a=>a.id===id);if(!a)return;if(down)root.ArcadeKeyHints?.use(id);
   // Los números siguen al orden que se haya dado a las armas (weapon-order.js).
   const code=root.ArcadeWeaponOrder?.map(a.code)||a.code;const e=new KeyboardEvent(down?'keydown':'keyup',{code,key:code==='Escape'?'Escape':code,bubbles:true,cancelable:true});Object.defineProperty(e,'arcadeControl',{value:true});doc.dispatchEvent(e);};
  const router=createRouter(emit);
  const visible=el=>el&&!el.hidden&&!el.closest('[hidden]')&&!el.closest('[inert]');
  const menuFocus=createMenuFocus(doc,visible);
  function menu(){const loading=doc.getElementById('level-loading');if(visible(loading))return loading;if(dialog&&!dialog.hidden)return dialog;for(const id of ['briefing','mission-results','main-menu','overlay','level-two-menu','victory-screen']){const el=doc.getElementById(id);if(visible(el))return el;}return doc.querySelector('.overlay:not([hidden])');}
  function reset(){root.ArcadeMobile?.release();routed.clear();router.clear();aim=null;neutral=true;previous.clear();}
  function save(){try{store.setItem(STORE,JSON.stringify(settings));notice.textContent='Configuración guardada para todas las misiones.';}catch{notice.textContent='Configuración aplicada durante esta sesión; el navegador no permite guardarla.';}reset();refresh();}
  function refresh(){for(const {a,key,pad}of rows){key.textContent=settings.keyboard[a.id]?keyName(settings.keyboard[a.id]):a.keys.map(keyName).join(' / ');const b=Object.hasOwn(settings.gamepad,a.id)?settings.gamepad[a.id]:a.button;pad.textContent=b===null?'Sin asignar':buttonNames[b];}}
  function close(){capture=null;dialog.hidden=true;reset();returnFocus?.focus();}
  function mount(){
   dialog=doc.createElement('section');dialog.className='controls-dialog';dialog.hidden=true;dialog.setAttribute('role','dialog');dialog.setAttribute('aria-modal','true');dialog.setAttribute('aria-labelledby','controls-title');
   const range=(id,label,min,max,step)=>'<label class="control-range"><span>'+label+'</span><input id="'+id+'" type="range" min="'+min+'" max="'+max+'" step="'+step+'"><output id="'+id+'-value"></output></label>';
   dialog.innerHTML='<div class="controls-panel"><h2 id="controls-title">Mouse, teclado y mando</h2><p>Valen para las catorce misiones y se guardan al momento.</p>'
    +'<fieldset><legend>Mouse</legend>'+range('control-sens-x','Sensibilidad horizontal',25,300,5)+range('control-sens-y','Sensibilidad vertical',25,300,5)
    +'<label>Puntería <select id="control-mouse"><option value="free">Apuntar con el puntero</option><option value="classic">Solo disparar (apuntan las teclas)</option></select></label><label>Clic derecho <select id="control-right"><option value="auto">Automático: golpe o recarga según la forma</option><option value="kick">Golpe secundario</option><option value="hook">Gancho</option></select></label>'
    +'<p class="menu-tip">Al 100 % la mira sigue al puntero del sistema. Con otro valor el juego toma el mouse al hacer clic; Esc lo suelta y pausa. Clic izquierdo: disparar. Rueda: cambiar de arma. Clic de la rueda: recargar.</p></fieldset>'
    +'<fieldset><legend>Mando</legend><p id="controller-status" role="status"></p><label>Dispositivo <select id="control-device"><option value="auto">Teclado + mando (automático)</option><option value="keyboard">Solo teclado</option><option value="gamepad">Mando + teclado de respaldo</option></select></label>'
    +range('control-deadzone','Zona muerta de los sticks',10,60,2)+range('control-stick','Velocidad de la mira en Puerto Cobalto',25,300,5)
    +'<p class="menu-tip">Stick izquierdo: moverse. Stick derecho: apuntar. Cruceta: moverse y navegar. En menús: A aceptar, B volver, Menú continuar. En ajustes: ↑/↓ elegir y ←/→ cambiar valores. Conecta el mando por USB o Bluetooth y pulsa un botón para detectarlo.</p></fieldset>'
    +'<fieldset><legend>Teclas y botones</legend><p id="controls-notice" role="status">Selecciona una acción y pulsa la tecla o el botón del mando. Esc cancela. Supr elimina una asignación de mando.</p><div class="control-table"><div class="control-row control-head"><strong>Acción</strong><strong>Teclado</strong><strong>Mando</strong></div><div id="control-rows"></div></div></fieldset>'
    +'<div class="controls-footer"><button id="controls-reset" class="secondary">Restaurar controles</button><button id="controls-close" class="primary">Listo · Volver</button></div></div>';
   doc.body.append(dialog);notice=doc.getElementById('controls-notice');statusNode=doc.getElementById('controller-status');const mode=doc.getElementById('control-device');
   // Cada control deslizante guarda su ajuste en tanto por uno.
   const sliders=[['control-sens-x','sensX'],['control-sens-y','sensY'],['control-deadzone','deadzone'],['control-stick','stick']].map(([id,name])=>({name,input:doc.getElementById(id),out:doc.getElementById(id+'-value')}));
   const mouse=doc.getElementById('control-mouse'),right=doc.getElementById('control-right');
   const options=()=>{mouse.value=settings.mouse;right.value=settings.rightButton;mode.value=settings.mode;for(const {name,input,out}of sliders){input.value=Math.round(settings[name]*100);out.textContent=input.value+' %';}};options();mode.onchange=()=>{settings.mode=mode.value;save();};mouse.onchange=()=>{settings.mouse=mouse.value;save();};right.onchange=()=>{settings.rightButton=right.value;save();};for(const {name,input,out}of sliders)input.oninput=()=>{settings[name]=Number(input.value)/100;out.textContent=input.value+' %';save();};
   for(const [title,ids]of groups){const head=doc.createElement('h3');head.className='control-group';head.textContent=title;doc.getElementById('control-rows').append(head);for(const id of ids){const a=actions.find(a=>a.id===id),row=doc.createElement('div'),name=doc.createElement('span'),key=doc.createElement('button'),pad=doc.createElement('button');row.className='control-row';name.textContent=a.label;key.type=pad.type='button';key.setAttribute('aria-label','Teclado: '+a.label);pad.setAttribute('aria-label','Mando: '+a.label);key.onclick=()=>{capture={kind:'key',id:a.id};notice.textContent=a.label+': pulsa una tecla. Esc cancela.';};pad.onclick=()=>{capture={kind:'pad',id:a.id};notice.textContent=a.label+': suelta los botones y pulsa uno del mando. Esc cancela; Supr deja sin asignar.';};row.append(name,key,pad);doc.getElementById('control-rows').append(row);rows.push({a,key,pad});}}
   doc.getElementById('controls-reset').onclick=()=>{settings=fresh();capture=null;options();save();};doc.getElementById('controls-close').onclick=close;refresh();
   function open(){returnFocus=doc.activeElement;reset();dialog.hidden=false;doc.getElementById('controls-close').focus();}
   for(const host of [doc.querySelector('[data-controls-host]')||doc.querySelector('[data-menu-page="settings"]'),doc.getElementById('pause-options')])if(host){const button=doc.createElement('button');button.type='button';button.className='secondary';button.textContent='Configurar sensibilidad, teclas y mando';button.onclick=open;host.append(button);}
  }
  function assign(kind,id,value){const result=bind(settings,kind,id,value);capture=null;if(!result.ok){notice.textContent=result.message;return;}save();if(result.message)notice.textContent+=' '+result.message;
  }
  let ctrl=false;
  root.addEventListener('keydown',e=>{
   if(e.arcadeControl)return;
   if(capture){e.preventDefault();e.stopImmediatePropagation();if(e.code==='Escape'){capture=null;notice.textContent='Asignación cancelada.';return;}if(capture.kind==='pad'){if(e.code==='Delete')assign('pad',capture.id,null);return;}if(e.repeat)return;const candidate=clean({keyboard:{[capture.id]:e.code}});if(candidate.keyboard[capture.id])assign('key',capture.id,e.code);else notice.textContent='Esta tecla está reservada. Elige otra.';return;}
   if(dialog&&!dialog.hidden){if(e.code==='Escape'){e.preventDefault();close();}else if(e.key==='Tab'){const list=focusable(dialog),i=list.indexOf(doc.activeElement);e.preventDefault();list[(i+(e.shiftKey?-1:1)+list.length)%list.length]?.focus();}e.stopImmediatePropagation();return;}
   const surface=menu();if(surface&&menuKeys(e,surface))return;if(surface||/^(INPUT|SELECT|TEXTAREA)$/.test(e.target?.tagName))return;
   // Atajo del navegador (Ctrl+R, Alt+D…): no es una orden del juego. No se cancela, pero tampoco llega a la misión,
   // que dejaría la tecla pulsada para siempre si su suelta no llega (macOS con Cmd).
   // Con Control mantenido para apuntar, las demás teclas siguen siendo del juego.
   const steadying=e.ctrlKey&&!e.metaKey&&!e.altKey&&(keyboardAction(settings,e.code)?.id==='aimHold'||router.held.has('aimHold'));if(steadying)ctrl=true;
   if(!steadying&&(e.ctrlKey||e.metaKey||e.altKey)){if(keyboardAction(settings,e.code,e.key)||actions.some(a=>a.keys.includes(e.code)))e.stopImmediatePropagation();return;}
   // A key may arrive after Continue but before the next animation frame.
   // Acknowledge that transition before recording it, so poll cannot erase it.
   if(surface!==lastMenu){reset();lastMenu=surface;}
   if(raw.has(e.code)||raw.has(e.key))return;
   const a=keyboardAction(settings,e.code,e.key);if(a){e.preventDefault();e.stopImmediatePropagation();routed.add(e.code);const continuous=['left','right','up','down','aimHold','run','fire'].includes(a.id);if((!e.repeat||continuous)&&keyAllowed(e.code,a.id))router.set('key:'+e.code,[a.id]);}else if(actions.some(a=>a.keys.includes(e.code))){e.preventDefault();e.stopImmediatePropagation();routed.add(e.code);}
  },true);
  // En un menú la suelta pertenece al navegador: Espacio activa botones y casillas al soltarse.
  root.addEventListener('keyup',e=>{if(!e.ctrlKey)ctrl=false;if(e.arcadeControl||!routed.delete(e.code))return;e.preventDefault();e.stopImmediatePropagation();router.set('key:'+e.code,[]);},true);
  // Ctrl+W no se puede quitar al navegador en una ventana normal: al menos pregunta antes de cerrar la partida.
  root.addEventListener('beforeunload',e=>{if(ctrl&&!menu()){e.preventDefault();e.returnValue='';}});
  // A pantalla completa sí: el juego se queda con todas las teclas (Esc pausa; mantenerlo pulsado sale).
  doc.addEventListener('fullscreenchange',()=>{try{if(doc.fullscreenElement)root.navigator.keyboard?.lock?.()?.catch?.(()=>{});else root.navigator.keyboard?.unlock?.();}catch{}});
  root.addEventListener('blur',()=>{focused=false;ctrl=false;reset();});root.addEventListener('focus',()=>{focused=true;reset();});doc.addEventListener('visibilitychange',()=>{if(doc.hidden)reset();});
  function focusable(surface){return menuFocus.list(surface);}
  function menuInput(surface,pad,t){const buttons=pad.buttons,pressed=i=>buttons[i]?.pressed||buttons[i]?.value>.5;
   const edges=new Set(buttons.flatMap((b,i)=>(b.pressed||b.value>.5)&&!previous.has(i)?[i]:[]));
   if(capture){if(capture.kind==='pad'){const b=[...edges].find(i=>i<16);if(b!==undefined)assign('pad',capture.id,b);}return;}
   menuFocus.ensure(surface);
   const direction=pressed(12)||pad.axes[1]<-.5?'up':pressed(13)||pad.axes[1]>.5?'down':pressed(14)||pad.axes[0]<-.5?'left':pressed(15)||pad.axes[0]>.5?'right':'';
   if(direction&&(direction!==lastDirection||t>=menuRepeat)){const current=doc.activeElement;if(current?.tagName==='SELECT'&&(direction==='left'||direction==='right')){const d=direction==='left'?-1:1;current.selectedIndex=Math.max(0,Math.min(current.options.length-1,current.selectedIndex+d));current.dispatchEvent(new Event('change',{bubbles:true}));}else if(current?.type==='range'&&(direction==='left'||direction==='right')){current.value=Number(current.value)+(direction==='left'?-1:1)*Number(current.step||1);current.dispatchEvent(new Event('input',{bubbles:true}));}else menuFocus.move(surface,direction==='up'||direction==='left'?-1:1);menuRepeat=t+(direction===lastDirection?180:350);}lastDirection=direction;
   if(edges.has(0)){const current=menuFocus.ensure(surface);if(current){if(current.tagName==='SELECT'||current.type==='range')menuFocus.move(surface,1);else current.click();}}
   if(edges.has(1)){if(surface===dialog)close();else{const unified=surface.id==='main-menu',shop=unified?null:surface.querySelector('#shop:not([hidden])'),shortcuts=unified?null:surface.querySelector('#shortcuts:not([hidden])');if(shop){shop.hidden=true;surface.querySelector('#show-shop')?.focus();}else if(shortcuts){surface.querySelector('#show-shortcuts')?.click();}else{const back=surface.querySelector('#arcade-close:not([hidden]),#menu-back:not([hidden]),#resume:not([hidden]),#play-two:not([hidden])');if(back&&!back.disabled&&visible(back))back.click();}}}
   if(edges.has(9)){if(surface===dialog)close();else surface.querySelector('#resume:not([hidden]),#play-two:not([hidden]),#menu-play:not([disabled])')?.click();}
  }
  function poll(t){let pads=[],padError='';try{if(typeof root.navigator.getGamepads!=='function')padError='Este navegador no ofrece acceso a mandos. El teclado sigue disponible.';else pads=Array.from(root.navigator.getGamepads()||[]);}catch{padError='El navegador bloquea el mando. Abre el juego en HTTPS o localhost; el teclado sigue disponible.';}const pad=pads.find(p=>p?.connected&&p.index===padIndex)||pads.find(p=>p?.connected);padIndex=pad?.index??null;
   const surface=menu();if(surface&&doc.pointerLockElement)doc.exitPointerLock?.();
   if(surface!==lastMenu){reset();lastMenu=surface;if(pad)previous=new Set(pad.buttons.flatMap((b,i)=>b.pressed||b.value>.5?[i]:[]));}
   if(statusNode&&dialog&&!dialog.hidden){const status=padError||(pad?(pad.mapping==='standard'?'Mando conectado: ':'Mando detectado; comprueba las asignaciones: ')+pad.id:'Sin mando detectado. Conéctalo y pulsa A.');if(status!==lastStatus){statusNode.textContent=status;lastStatus=status;}}
   if(!pad){menuFocus.clear();if(wasPad){reset();if(!surface&&settings.mode!=='keyboard')(doc.getElementById('pause-two')||doc.getElementById('pause'))?.click();}wasPad=false;return;}wasPad=true;
   if(doc.hidden||!focused||settings.mode==='keyboard'){menuFocus.clear();router.set('pad',[]);aim=null;return;}
   const heldButtons=new Set(pad.buttons.flatMap((b,i)=>b.pressed||b.value>.5?[i]:[]));
   if(surface){router.set('pad',[]);aim=null;menuInput(surface,pad,t);previous=heldButtons;neutral=true;return;}
   menuFocus.clear();const input=sample(pad,settings);if(neutral){if(!input.held.size&&Math.hypot(input.aim.x,input.aim.y)===0)neutral=false;previous=heldButtons;return;}
   aim=Math.hypot(input.aim.x,input.aim.y)>0?input.aim:null;router.set('pad',input.held);previous=heldButtons;
  }
  // Menú con el teclado: flechas para moverse entre los botones, Entrar para pulsar y ←/→ para cambiar valores.
  function menuKeys(e,surface){
   const dir={ArrowUp:-1,ArrowDown:1,ArrowLeft:-1,ArrowRight:1}[e.key];if(!dir||e.ctrlKey||e.metaKey||e.altKey)return false;
   const el=doc.activeElement,side=e.key==='ArrowLeft'||e.key==='ArrowRight';
   if(el&&surface.contains(el)&&(el.type==='range'||el.tagName==='SELECT')&&side)return false;
   if(/^(text|search|number|password|email)$/.test(el?.type||'')||el?.tagName==='TEXTAREA')return false;
   const next=nearest(surface,e.key)||(!side?menuFocus.move(surface,dir):null);if(!next)return false;
   next.focus({preventScroll:true});next.scrollIntoView?.({block:'nearest',inline:'nearest'});e.preventDefault();e.stopImmediatePropagation();return true;
  }
  // El botón más cercano en la dirección pedida: los menús tienen varias columnas.
  function nearest(surface,key){
   const list=menuFocus.list(surface).filter(el=>el.getClientRects().length),el=doc.activeElement;if(!list.includes(el))return list[0]||null;
   const box=el.getBoundingClientRect(),cx=box.left+box.width/2,cy=box.top+box.height/2;let best=null,score=Infinity;
   for(const o of list){if(o===el)continue;const q=o.getBoundingClientRect(),dx=q.left+q.width/2-cx,dy=q.top+q.height/2-cy,main=key==='ArrowUp'?-dy:key==='ArrowDown'?dy:key==='ArrowLeft'?-dx:dx,cross=/Up|Down/.test(key)?Math.max(0,Math.abs(dx)-(box.width+q.width)/2+8):Math.max(0,Math.abs(dy)-(box.height+q.height)/2+8);
    if(main<6)continue;const v=main+cross*20;if(v<score){score=v;best=o;}}
   return best;
  }
  mount();return{poll,reset,menuKeys,keyFor(id){const a=actions.find(a=>a.id===id);return a?settings.keyboard[id]?keyName(settings.keyboard[id]):a.keys.map(keyName)[0]:'';},pointer:()=>({aim:settings.mouse,right:settings.rightButton,x:settings.sensX,y:settings.sensY,stick:settings.stick}),setKeyFilter(filter){keyAllowed=filter;},reserveKeys(codes){raw=new Set(codes);},setTouch:(source,ids)=>router.set('touch:'+source,menu()?[]:ids),decorate:(input,vehicle=false)=>decorateInput(input,router.held,aim,vehicle)};
 }
 const api={actions,groups,buttonNames,fresh,clean,load,sample,keyboardAction,createRouter,createMenuFocus,decorateInput,bind};
 if(typeof module!=='undefined'&&module.exports)module.exports=api;else{root.ArcadeControls={...api,...install()};}
})(typeof window!=='undefined'?window:globalThis);
