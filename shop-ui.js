(function(root){
  'use strict';
  // Presentación de la tienda de la misión 01: pestañas, tarjetas con icono,
  // niveles y precios. La lógica de compra sigue en progression.js y armory.js.
  const doc=root.document,money=n=>n.toLocaleString('es-CO');
  const glyphs={
    melee:['.........','.##.##.#.','#########','#########','#########','########.','.#######.','..#####..','..#####..'],
    skill:['.....##..','....##...','...##....','..######.','.######..','....##...','...##....','..##.....','.##......'],
    jump:['....#....','...###...','..#####..','.#######.','...###...','...###...','.........','..#####..','.#######.'],
    jet:['..##.##..','..##.##..','.#######.','.#######.','.#######.','.#######.','..#...#..','.###.###.','..#...#..'],
    vida:['.........','.##...##.','####.####','#########','#########','.#######.','..#####..','...###...','....#....'],
    life:['.........','.##...##.','####.####','#########','#########','.#######.','..#####..','...###...','....#....'],
    speed:['.....###.','....###..','...###...','..######.','....###..','...###...','..###....','.###.....','.#.......'],
    damage:['#...#...#','.#..#..#.','..#.#.#..','...###...','#########','...###...','..#.#.#..','.#..#..#.','#...#...#'],
    rate:['.#...#...','..#...#..','...#...#.','....#...#','...#...#.','..#...#..','.#...#...','.........','.........'],
    regen:['...###...','...###...','...###...','#########','#########','#########','...###...','...###...','...###...'],
    shield:['#########','#########','#########','#########','.#######.','.#######.','..#####..','...###...','....#....']
  };
  const tints={melee:'#ff9a86',skill:'#8fe0ff',jump:'#8fe3cf',jet:'#f1c553',life:'#ff8a7a',vida:'#ff6a78',speed:'#ffe08a',damage:'#ff9f5a',rate:'#b9c8ff',regen:'#a8f0a0',shield:'#9fd0ff'};
  function glyph(canvas,id){const c=canvas.getContext('2d'),map=glyphs[id];if(!map)return false;c.clearRect(0,0,canvas.width,canvas.height);const s=Math.floor(Math.min(canvas.width,canvas.height)/11),ox=Math.floor((canvas.width-9*s)/2),oy=Math.floor((canvas.height-9*s)/2);
    c.fillStyle='#0b141c';map.forEach((line,y)=>[...line].forEach((ch,x)=>{if(ch==='#')c.fillRect(ox+x*s+1,oy+y*s+2,s,s);}));
    c.fillStyle=tints[id]||'#ffd58a';map.forEach((line,y)=>[...line].forEach((ch,x)=>{if(ch==='#')c.fillRect(ox+x*s,oy+y*s,s,s);}));return true;}
  function art(item){const canvas=doc.createElement('canvas');canvas.className='shop-art';canvas.width=72;canvas.height=54;canvas.setAttribute('aria-hidden','true');
    try{if(item.slot)root.ArcadeWeaponRenderer?.icon(canvas,item.slot,36,27);else if(!glyph(canvas,item.id))root.ArcadePowerSprites?.draw(canvas.getContext('2d'),item.id,item.id==='flame'?2:1,36,27,66,48);}catch{}
    return canvas;}
  function el(tag,cls,text){const node=doc.createElement(tag);if(cls)node.className=cls;if(text!==undefined)node.textContent=text;return node;}
  function pips(level,max){const row=el('div','shop-pips');row.setAttribute('aria-label','Nivel '+level+' de '+max);for(let i=0;i<max;i++)row.append(el('i',i<level?'on':''));return row;}
  function bar(label,value,top){const row=el('div','shop-stat'),track=el('span','shop-stat-track'),fill=el('i');fill.style.width=Math.round(Math.max(.08,Math.min(1,value/top))*100)+'%';track.append(fill);row.append(el('span','shop-stat-label',label),track);return row;}
  // Las mejoras se compran en cualquier sitio; las armas y la munición, solo en la armería de la base.
  const tabs=[['upgrades','Mejoras','Permanentes, en todas las misiones'],['armory','Armería','Armas y munición']],OPEN=['upgrades'];
  let active='upgrades';
  // state: {profile,inventory,catalog,onBuy(id),onEquip(id),onBuyWeapon(slot),flash}
  function render(host,state){
    const {profile,inventory,catalog}=state,wallet=profile.wallet;host.replaceChildren();
    const nav=el('div','shop-tabs');nav.setAttribute('role','tablist');
    // `sections`: qué mostradores se enseñan; sin él, solo las mejoras.
    const shown=tabs.filter(t=>(state.sections||OPEN).includes(t[0]));if(!shown.some(t=>t[0]===active))active=shown[0][0];
    for(const [id,label,hint] of shown){const b=el('button','shop-tab'+(id===active?' active':''));b.type='button';b.setAttribute('role','tab');b.setAttribute('aria-selected',String(id===active));b.append(el('strong','',label),el('small','',hint));b.onclick=()=>{active=id;render(host,state);host.querySelector('.shop-tab.active')?.focus({preventScroll:true});};nav.append(b);}
    const grid=el('div','shop-grid');
    if(!state.permanent&&shown.length>1)host.append(nav);
    host.append(grid);
    const card=(item,{title,meta,body,price,label,disabled,status,tone,onClick})=>{
      const node=el('article','shop-card '+tone+(state.flash===(item.slot?'w'+item.slot:item.id)?' bought':'')),info=el('div','shop-info'),button=el('button','shop-buy');
      info.append(el('strong','',title));if(meta)info.append(meta);info.append(el('p','',body),el('small','shop-availability',status));
      button.type='button';button.disabled=disabled;if(item.id)button.dataset.upgrade=item.id;if(item.slot)button.dataset.weapon=item.slot;
      if(price!==null)button.append(el('span','shop-price',price?'◈ '+money(price):'Llave de oro'));button.append(el('small','',label));button.onclick=onClick;
      node.append(art(item),info,button);grid.append(node);};
    if(!state.permanent&&active==='armory'&&!inventory){grid.append(el('p','shop-closed','Este mundo especial trae su propio equipo. La armería abre en las misiones de la campaña.'));return;}
    if(!state.permanent&&active==='armory'){
      const list=root.ArcadeArmory.offers(inventory,undefined,!!state.field),top={damage:Math.max(...list.map(o=>o.stats.damage)),rate:Math.max(...list.map(o=>o.stats.rate)),reach:Math.max(...list.map(o=>o.stats.reach))};
      for(const o of list){const stats=el('div','shop-stats');stats.append(bar('Daño',o.stats.damage,top.damage),bar('Cadencia',o.stats.rate,top.rate),bar('Alcance',o.stats.reach,top.reach));
        const can=wallet>=o.cost&&!o.locked;
        card(o,{title:o.name,meta:stats,body:o.note,price:o.full||o.locked||o.stored?null:o.cost,label:o.locked?'Bloqueada':o.stored?'Llevar':o.full?(o.pack===null?'En tu equipo':'Munición al máximo'):o.owned?'+'+o.pack+' de munición':'Comprar arma',disabled:o.full||!can,
          status:o.locked?root.ArcadeArmory.wait(o.need):o.stored?'Guardada en la base':o.owned?(o.pack===null?'Sin munición · siempre lista':'Tienes '+o.have+' / '+o.limit):o.pack===null?'Cuerpo a cuerpo':'Incluye '+o.first+' de munición',tone:o.full?'maxed':o.owned||o.stored?'owned':can?'affordable':'locked',onClick:()=>state.onBuyWeapon(o.slot)});}
      return;
    }
    for(const c of catalog.filter(c=>state.permanent?c.kind==='upgrade':active==='powers'?c.kind==='power':c.kind!=='power')){
      const level=profile.levels[c.id]||0,owned=profile.owned.includes(c.id),equipped=profile.equipped===c.id,full=c.kind==='upgrade'?level>=c.max:c.kind==='shield'?profile.shield>=10:owned,cost=root.ArcadeProgression.cost(profile,c),can=wallet>=cost,reward=c.rewardOnly&&!owned;
      const meta=c.kind==='upgrade'?pips(level,c.max):c.kind==='shield'?pips(profile.shield,10):null;
      card(c,{title:c.name,meta,body:c.text,price:owned||full||reward?null:cost,label:reward?(c.rewardLabel||'Recompensa · Misión 7'):owned?(equipped?'Equipado':'Equipar'):full?'Al máximo':'Comprar',disabled:reward||(owned?equipped:full||!can),
        status:reward?(c.rewardHint||'Derrota al Soberano'):owned?'Poder adquirido':full?'Mejora completa':can?'Puedes comprarlo':'Te faltan '+money(cost-wallet)+' puntos',tone:equipped?'equipped':owned?'owned':full?'maxed':reward?'locked':can?'affordable':'locked',onClick:()=>owned?state.onEquip(c.id):state.onBuy(c.id)});
    }
  }
  // Tienda de los mundos especiales: el mismo panel, pestañas y tarjetas que en las misiones.
  // Lo comprado vale para todo el perfil; el escudo, que dura un solo mundo, no se ofrece aquí.
  function special(host,profile,store,onChange){
    const P=root.ArcadeProgression,shop=doc.getElementById('shop'),list=doc.getElementById('shop-list'),message=doc.getElementById('shop-message');
    if(shop.parentElement!==host)host.replaceChildren(shop);
    shop.hidden=false;message.textContent='';
    const catalog=P.catalog.filter(c=>c.kind!=='shield');
    function change(next,text,flash){
      if(!P.save(next,store)){message.textContent='No se pudo guardar. Conservas tus puntos.';return;}
      Object.assign(profile,next);message.textContent=text;draw(flash);onChange?.(profile);
    }
    function draw(flash){
      const note=P.rewardNote?.();doc.getElementById('shop-balance').textContent=money(profile.wallet)+' puntos disponibles'+(note?' · '+note:'');
      render(list,{profile,catalog,flash,
        onEquip(id){change({...profile,equipped:id},'');},
        onBuy(id){const next=JSON.parse(JSON.stringify(profile)),result=P.buy(next,id);
          if(!result.ok){message.textContent=result.message;root.ArcadeInterfaceSound?.play('uiDeny');return;}
          root.ArcadeInterfaceSound?.play('uiBuy',{gain:.6});change(next,result.message,id);}});
    }
    draw();return shop;
  }
  function permanent(host,profile,store,level,onChange){
    const P=root.ArcadeProgression,summary=el('section','kit-summary'),text=el('div'),status=el('p','kit-note');
    const list=el('div'),heading=el('strong'),balance=el('span');
    list.className='kit-list';if(!doc.getElementById('shop-list'))list.id='shop-list';status.setAttribute('role','status');text.append(heading,balance,status);summary.append(text);
    host.replaceChildren(summary,list);
    const catalog=P.catalog.filter(c=>c.kind==='upgrade');
    function draw(flash){
      const kit=P.equipment(profile,level);
      heading.textContent=level?'Misión '+String(level).padStart(2,'0')+' · Equipo '+kit.count+' / '+kit.required:'Mejoras permanentes';
      balance.textContent='◈ '+money(profile.wallet)+' puntos';
      status.textContent=!level?'Fuerza refuerza el blindaje, Agilidad mejora el motor y Poder de armas, los cañones del bote y el avión.':
        !kit.missing?'Equipo listo. Puedes iniciar la misión.':
        kit.shortfall?'Te faltan al menos '+money(kit.shortfall)+' puntos. Repite una misión completada para conseguirlos.':
        'Compra '+kit.missing+(kit.missing===1?' mejora':' mejoras')+' a tu elección. Cada nivel comprado cuenta para toda la campaña.';
      render(list,{profile,catalog,permanent:true,flash,onBuy(id){
        const next=JSON.parse(JSON.stringify(profile)),result=P.buy(next,id);
        if(!result.ok){status.textContent=result.message;root.ArcadeInterfaceSound?.play('uiDeny');return;}
        if(!P.save(next,store)){status.textContent='No se pudo guardar. Conservas tus puntos.';return;}
        Object.assign(profile,next);root.ArcadeInterfaceSound?.play('uiBuy',{gain:.6});draw(id);onChange?.(profile);
      }});
      // No permitir que una compra cara deje incompleto un equipo que ya se podía pagar.
      if(kit.missing>1&&!kit.shortfall)for(const b of list.querySelectorAll('[data-upgrade]:enabled')){
        const next=JSON.parse(JSON.stringify(profile));P.buy(next,b.dataset.upgrade);
        if(P.equipment(next,level).shortfall){
          b.disabled=true;b.querySelector('small').textContent='Reserva para las demás mejoras';
        }
      }
      if(flash)list.querySelector('[data-upgrade="'+flash+'"]:enabled')?.focus({preventScroll:true});
    }
    draw();return summary;
  }
  function prepareMission(store,level){
    const P=root.ArcadeProgression,profile=P.load(store);
    if(!P.equipment(profile,level).missing)return true;
    const layer=doc.getElementById('main-menu'),host=doc.getElementById('menu-shop-host');
    for(const surface of doc.querySelectorAll('body > main,body > header,body > footer'))surface.inert=true;
    for(const page of layer.querySelectorAll('[data-menu-page]'))page.hidden=page.dataset.menuPage!=='shop';
    doc.getElementById('shop-list')?.remove();
    layer.hidden=false;layer.classList.add('in-game');doc.getElementById('level-loading')?.setAttribute('hidden','');
    const back=doc.getElementById('menu-back'),go=el('button','primary','Iniciar misión');
    back.hidden=false;back.textContent='← Volver a la base';back.onclick=()=>root.location.assign('base.html#m'+level);
    go.disabled=true;go.onclick=()=>root.location.reload();
    const summary=permanent(host,profile,store,level,()=>{
      go.disabled=P.equipment(profile,level).missing>0;if(!go.disabled)go.focus();
    });
    summary.append(go);
    root.addEventListener('keydown',e=>{if(e.key==='Escape')back.click();});
    (host.querySelector('button:enabled')||back).focus();
    if(root.ArcadeControls?.poll){
      const poll=t=>{root.ArcadeControls.poll(t);root.requestAnimationFrame(poll);};root.requestAnimationFrame(poll);
    }
    return false;
  }
  // Mostrador de la base: vende para el perfil y guarda en el momento. `sections` elige qué se ve.
  function counter(host,{store,sections,onChange}){
    const P=root.ArcadeProgression,Campaign=root.ArcadeCampaign,profile=P.load(store),inventory=Campaign.locker(store),head=el('div','kit-summary'),text=el('div'),balance=el('strong'),status=el('p','kit-note'),list=el('div','kit-list');
    status.setAttribute('role','status');text.append(balance,status);head.append(text);host.replaceChildren(head,list);
    const sync=()=>{Object.assign(profile,P.load(store));};
    function done(result,flash){status.textContent=result.message;root.ArcadeInterfaceSound?.play(result.ok?'uiBuy':'uiDeny',{gain:.6});if(result.ok){if(!P.save(profile,store)||!Campaign.stow(store,inventory))status.textContent='No se pudo guardar. Conservas tus puntos.';onChange?.(profile,inventory);}draw(flash);}
    function draw(flash){
      balance.textContent='◈ '+money(profile.wallet)+' puntos';
      render(list,{profile,inventory,catalog:P.catalog.filter(c=>c.kind!=='shield'),sections,flash,
        onEquip(id){profile.equipped=id;done({ok:true,message:'Habilidad equipada.'},id);},
        onBuy(id){done(P.buy(profile,id),id);},
        onBuyWeapon(slot){done(root.ArcadeArmory.buy(profile,inventory,slot),'w'+slot);}});
      const again=flash&&list.querySelector(String(flash)[0]==='w'&&flash!=='wave'?'[data-weapon="'+flash.slice(1)+'"]:enabled':'[data-upgrade="'+flash+'"]:enabled');again?.focus({preventScroll:true});
    }
    sync();draw();return{draw,profile,inventory};
  }
  root.ArcadeShopUI={counter,prepareMission,special,permanent,render,glyph,get tab(){return active;},set tab(id){if(tabs.some(t=>t[0]===id))active=id;}};
})(typeof window!=='undefined'?window:globalThis);
