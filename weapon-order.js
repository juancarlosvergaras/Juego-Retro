(function(root){
  'use strict';
  // La tecla de cada arma es la de su sitio en la barra, y la barra solo enseña lo que se lleva encima (equipo.js).
  // Quien quiera otro orden arrastra un arma sobre otra: se guarda en el navegador y vale para todas las misiones.
  const Loadout=typeof module!=='undefined'&&module.exports?require('./equipo.js'):root.ArcadeLoadout;
  const STORE='cap-dollar.weapon-order.v2',plain=()=>Loadout.GROUPS.map(g=>g.id);
  const valid=list=>Array.isArray(list)&&list.length===plain().length&&plain().every(id=>list.includes(id));
  function read(store){try{const list=JSON.parse(store.getItem(STORE));return valid(list)?list:plain();}catch{return plain();}}
  // Los dos huecos intercambian su sitio: ningún otro se mueve.
  function swap(order,a,b){const next=order.slice(),i=next.indexOf(a),j=next.indexOf(b);if(i<0||j<0||i===j)return next;[next[i],next[j]]=[next[j],next[i]];return next;}
  const arrange=(order,owned)=>order.flatMap(id=>Loadout.GROUPS.find(g=>g.id===id).slots.filter(s=>owned.includes(s)));
  // Digit10 no existe: la décima arma viaja como Digit0.
  function map(bar,code){const m=/^(Digit|Numpad)([1-9])$/.exec(code||'');if(!m)return code;const slot=bar[m[2]-1];return slot?m[1]+slot%10:'';}
  function install(){
    const doc=root.document;let store=null;try{store=root.localStorage;}catch{}
    let order=read(store),drag=null,quiet=0,owned=[1,3];
    const bar=()=>doc.getElementById('weapon-slots'),slots=()=>[...(bar()?.querySelectorAll('[data-slot]')||[])];
    function paint(){const now=arrange(order,owned);for(const b of slots()){const at=now.indexOf(Number(b.dataset.slot));b.hidden=at<0;b.style.order=String(at+1);const n=b.querySelector('.slot-number');if(n&&at>=0&&n.textContent!==String(at+1))n.textContent=String(at+1);}bar()?.style.setProperty('--slots',String(Math.max(1,now.length)));bar()?.classList.toggle('crowded',now.length>5);}
    function save(){try{store?.setItem(STORE,JSON.stringify(order));}catch{}paint();}
    const under=e=>{const el=doc.elementFromPoint(e.clientX,e.clientY)?.closest?.('#weapon-slots [data-slot]');return el?Number(el.dataset.slot):null;};
    function finish(e){
      if(!drag)return;const d=drag;drag=null;d.el.style.transform='';d.el.style.zIndex='';d.el.style.pointerEvents='';bar()?.classList.remove('sorting');
      if(!d.moved)return;quiet=Date.now()+250;const target=e?under(e):null;if(target&&target!==d.slot){order=swap(order,Loadout.groupOf(d.slot)?.id,Loadout.groupOf(target)?.id);save();}
    }
    doc.addEventListener('pointerdown',e=>{const el=e.target.closest?.('#weapon-slots [data-slot]');if(!el||e.button)return;drag={el,slot:Number(el.dataset.slot),x:e.clientX,y:e.clientY,moved:false};},true);
    doc.addEventListener('pointermove',e=>{if(!drag)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;if(!drag.moved&&Math.hypot(dx,dy)<7)return;drag.moved=true;bar()?.classList.add('sorting');drag.el.style.transform='translate('+dx+'px,'+dy+'px)';drag.el.style.zIndex='30';drag.el.style.pointerEvents='none';e.preventDefault();},true);
    doc.addEventListener('pointerup',finish,true);doc.addEventListener('pointercancel',()=>finish(null),true);root.addEventListener('blur',()=>finish(null));
    // Soltar después de arrastrar no cuenta como elegir el arma.
    doc.addEventListener('click',e=>{if(Date.now()<quiet&&e.target.closest?.('#weapon-slots')){e.preventDefault();e.stopImmediatePropagation();}},true);
    if(root.MutationObserver){const watch=()=>{const host=bar();if(host)new root.MutationObserver(()=>paint()).observe(host,{childList:true});paint();};if(doc.readyState==='loading')doc.addEventListener('DOMContentLoaded',watch);else watch();}
    let seen='';
    return{map:code=>map(arrange(order,owned),code),get order(){return order.slice();},get bar(){return arrange(order,owned);},reset(){order=plain();save();},paint,
      /** Lo que se lleva ahora mismo; la barra y las teclas cambian con ello. */
      carry(list){const key=list.join();if(key===seen)return;seen=key;owned=list.slice();paint();},
      keyOf(slot){const at=arrange(order,owned).indexOf(slot);return at<0?'':String(at+1);}};
  }
  const api={STORE,plain,valid,read,swap,arrange,map};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ArcadeWeaponOrder=install();
})(typeof window!=='undefined'?window:globalThis);
