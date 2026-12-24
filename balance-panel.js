(function(root){
  'use strict';
  // Panel «Balance» (opción de desarrollador, tecla F2). Es el mismo en todas las
  // misiones: edita la tabla de balance.js y el cambio se nota en el acto.
  // Con la herramienta encendida también se puede tocar un indicador de la pantalla
  // (salud, saltos, munición, jefe, saldo…) para abrir los ajustes que lo gobiernan.
  const TOUCH=[
    // En el beat 'em up del Distrito Quimera las casillas son golpes, no piezas de un vehículo.
    ['.mission-quimera .health-hud','player','player.health'],['.mission-quimera [data-vehicle],.mission-quimera .ammo-hud,.mission-quimera .jump-hud','weapons','weapons.damage'],['.mission-quimera #rival-card','enemies','enemies.health'],
    // Al volante (misiones 9 y 10) los mismos paneles hablan del vehículo.
    ['.in-vehicle .health-hud','vehicles','vehicles.armor'],['.in-vehicle .jump-hud,[data-vehicle="missile"],[data-vehicle="torpedo"]','vehicles','vehicles.torpedo'],
    ['.in-vehicle #fuel-value,.in-vehicle #fuel-meter,[data-vehicle="turbo"]','vehicles','vehicles.turbo'],['.in-vehicle .ammo-hud,[data-vehicle]','vehicles','vehicles.damage'],
    ['.health-hud','player','player.health'],['.jump-hud','player','player.jump'],['#fuel-value,#fuel-meter','player','player.jet'],
    ['.ammo-hud','weapons',null],['.weapon-dock','weapons',null],['.boss-hud','bosses','bosses.health'],
    ['.score-hud','game','game.points'],['.mission-progress,.combat-feed','hud','hud.progress'],['#challenge-status','game','game.speed']
  ];
  // Qué abrir según el elemento tocado. `slot` es el arma en uso.
  function targetFor(node,slot=3){
    if(!node?.closest)return null;
    for(const [selector,group,item] of TOUCH)if(node.closest(selector)){
      const button=group==='weapons'&&node.closest('[data-slot]');
      return{group,item:item||'weapons.'+(button?button.dataset.slot:slot)+'.damage'};
    }
    return null;
  }
  const show=(item,value)=>item.toggle?(value?'Sí':'No'):String(Number(value.toFixed(3))).replace('.',',')+(item.unit?' '+item.unit:'');

  function install(){
    const doc=root.document,B=root.ArcadeBalance,K=root.ArcadePixelKit;if(!doc||!B||!doc.body)return null;
    const el=(tag,cls,text)=>{const node=doc.createElement(tag);if(cls)node.className=cls;if(text!=null)node.textContent=text;return node;};
    const button=(text,run,cls='')=>{const node=el('button',cls,text);node.type='button';node.onclick=run;return node;};
    let group='player',rows=new Map(),back=null,gallery=null;
    const panel=el('aside','balance-panel');panel.hidden=true;panel.setAttribute('role','dialog');panel.setAttribute('aria-label','Balance del juego');
    const head=el('header'),title=el('h2','','Balance'),close=button('Cerrar  F2',()=>toggle(false),'balance-close');head.append(title,close);
    const enable=el('label','balance-switch'),enabled=el('input');enabled.type='checkbox';enabled.onchange=()=>B.setEnabled(enabled.checked);
    enable.append(enabled,el('span','','Aplicar mis ajustes'));
    const freeze=el('label','balance-switch'),frozen=el('input');frozen.type='checkbox';frozen.onchange=()=>B.freeze(frozen.checked);
    freeze.append(frozen,el('span','','Congelar la partida mientras ajusto'));
    const tabs=el('nav','balance-tabs'),body=el('div','balance-body'),notice=el('p','balance-notice');notice.setAttribute('role','status');
    const say=text=>{notice.textContent=text;};
    const foot=el('footer');
    const paste=el('textarea','balance-paste');paste.hidden=true;paste.rows=4;paste.placeholder='Pega aquí un ajuste copiado y pulsa Aplicar';
    const load=button('Aplicar',()=>{const result=B.import(paste.value);say(result.message);if(result.ok){paste.hidden=load.hidden=true;}});load.hidden=true;
    foot.append(
      button('Restablecer grupo',()=>{B.reset(group);say('Grupo restablecido.');}),
      button('Restablecer todo',()=>{B.reset();say('Todos los valores vuelven a ser los oficiales.');}),
      button('Copiar ajuste',async()=>{const text=B.export();try{await root.navigator.clipboard.writeText(text);say('Ajuste copiado. Pégalo en otro navegador, o en OFFICIAL de balance.js para hacerlo oficial.');}catch{paste.hidden=false;load.hidden=false;paste.value=text;paste.select();say('Copia el texto del recuadro.');}}),
      button('Pegar ajuste',()=>{paste.hidden=load.hidden=!paste.hidden;if(!paste.hidden)paste.focus();}));
    panel.append(head,enable,freeze,tabs,body,notice,paste,load,foot);doc.body.append(panel);

    for(const g of [...B.groups,{id:'art',label:'Pixel art',icon:'star'}]){
      const tab=button('',()=>{group=g.id;draw();});tab.dataset.group=g.id;if(K)tab.append(K.icon(g.icon,1));tab.append(el('span','',g.label));tabs.append(tab);
    }
    function row(item){
      const line=el('div','balance-row');line.dataset.item=item.id;
      const label=el('label'),name=el('span','balance-name',item.label),input=el('input'),value=el('output'),undo=button('↺',()=>B.reset(item.id),'balance-undo');
      undo.title='Volver al valor oficial';undo.setAttribute('aria-label','Restablecer '+item.label);
      if(item.toggle)input.type='checkbox';else{input.type='range';input.min=item.min;input.max=item.max;input.step=item.step;}
      input.oninput=()=>{if(!B.enabled)B.setEnabled(true);B.set(item.id,item.toggle?Number(input.checked):Number(input.value));};
      label.append(name,input);line.append(label,value,undo);
      rows.set(item.id,()=>{const now=B.stored(item.id),official=B.standard(item.id);
        if(item.toggle)input.checked=!!now;else if(Number(input.value)!==now)input.value=now;
        value.textContent=show(item,now);value.title='Oficial: '+show(item,official);line.classList.toggle('changed',now!==official);undo.disabled=now===official;});
      return line;
    }
    function draw(){
      rows=new Map();body.replaceChildren();
      for(const tab of tabs.children)tab.setAttribute('aria-pressed',String(tab.dataset.group===group));
      if(group==='art'){
        body.append(el('p','balance-help','Iconos y retratos comunes. Cualquier misión los pide por su nombre a ArcadePixelKit.'));
        if(K){gallery=K.gallery(body);}return;
      }
      const list=B.items.filter(item=>item.group===group);
      if(group==='weapons'){
        const slot=root.__arcadeSlot?.()||3,groups=new Map();
        for(const item of list){const match=/^weapons\.(\d)\./.exec(item.id);if(!match){body.append(row(item));continue;}
          if(!groups.has(match[1])){const box=el('details','balance-weapon'),sum=el('summary');box.dataset.slot=match[1];if(K&&K.ammoIcon[match[1]])sum.append(K.icon(K.ammoIcon[match[1]],1));sum.append(el('span','',match[1]+' · '+item.label.split(' · ')[0]));box.append(sum);box.open=Number(match[1])===slot;groups.set(match[1],box);body.append(box);}
          const line=row(item);line.querySelector('.balance-name').textContent=item.label.split(' · ').slice(1).join(' · ');groups.get(match[1]).append(line);}
      }else for(const item of list)body.append(row(item));
      sync();
    }
    function sync(){
      enabled.checked=B.enabled;for(const refresh of rows.values())refresh();
      const count=B.active;doc.body.classList.toggle('balance-on',B.enabled);
      let badge=doc.getElementById('balance-badge');
      if(B.enabled&&!badge){badge=button('',()=>toggle(true),'developer-badge');badge.id='balance-badge';doc.querySelector('.game-toolbar')?.append(badge);}
      if(badge){badge.hidden=!B.enabled;badge.textContent='BALANCE · '+(count===1?'1 CAMBIO':count+' CAMBIOS');}
      const box=doc.getElementById('balance-enabled');if(box)box.checked=B.enabled;
    }
    function toggle(on=panel.hidden,target=null){
      if(target){group=target.group;}
      if(on&&panel.hidden){back=doc.activeElement;panel.hidden=false;frozen.checked=true;B.freeze(true);}
      else if(!on&&!panel.hidden){panel.hidden=true;B.freeze(false);if(back?.isConnected)back.focus?.({preventScroll:true});}
      if(on){draw();if(target?.item){const line=body.querySelector('[data-item="'+target.item+'"]');const box=line?.closest('details');if(box)box.open=true;line?.classList.add('found');line?.scrollIntoView?.({block:'center'});line?.querySelector('input')?.focus({preventScroll:true});}else close.focus();}
    }
    doc.addEventListener('keydown',e=>{
      if(e.code==='F2'){e.preventDefault();toggle();}
      else if(!panel.hidden&&panel.contains(e.target)){if(e.code==='Escape'){e.preventDefault();toggle(false);}e.stopPropagation();}
    },true);
    // Tocar un indicador: solo con la herramienta encendida y sin estorbar al juego normal.
    doc.addEventListener('click',e=>{if(!B.enabled||panel.contains(e.target)||e.target.closest?.('[data-slot],[data-vehicle]')&&!e.shiftKey)return;const target=targetFor(e.target,root.__arcadeSlot?.()||3);if(target){e.preventDefault();e.stopPropagation();toggle(true,target);}},true);
    // Acceso desde Ajustes y desde la pausa.
    const host=doc.querySelector('.developer-settings')||doc.querySelector('[data-menu-page="settings"]');
    if(host){
      const box=el('div','balance-entry'),label=el('label'),check=el('input');check.type='checkbox';check.id='balance-enabled';check.onchange=()=>B.setEnabled(check.checked);
      label.append(check,doc.createTextNode(' Balance: tocar los indicadores para ajustarlos'));
      box.append(el('p','','Vida, salto, armas, enemigos, jefes e indicadores. Los valores se guardan en este navegador y valen para todas las misiones.'),label,button('Abrir panel de balance (F2)',()=>toggle(true),'secondary'));host.append(box);
    }
    const pause=doc.getElementById('pause-options');if(pause)pause.append(button('Balance del juego (F2)',()=>toggle(true),'secondary'));
    B.subscribe(sync);sync();
    return{toggle,open:target=>toggle(true,target),get isOpen(){return !panel.hidden;}};
  }
  const api={targetFor,show,TOUCH};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ArcadeBalancePanel=Object.assign(install()||{},api);
})(typeof window!=='undefined'?window:globalThis);
