(function(root){
  'use strict';
  // Orden de las armas elegido por quien juega: se arrastran con el mouse en la barra y la tecla sigue al hueco.
  // `order[i]` es el arma que ocupa el hueco i+1. Vale para todas las misiones y se guarda en el navegador.
  const STORE='cap-dollar.weapon-order.v1',plain=()=>[1,2,3,4,5,6,7,8,9];
  const valid=list=>Array.isArray(list)&&list.length===9&&plain().every(n=>list.includes(n));
  function read(store){try{const list=JSON.parse(store.getItem(STORE));return valid(list)?list:plain();}catch{return plain();}}
  // Las dos armas intercambian su sitio: ninguna otra se mueve.
  function swap(order,a,b){const next=order.slice(),i=next.indexOf(a),j=next.indexOf(b);if(i<0||j<0||i===j)return next;[next[i],next[j]]=[next[j],next[i]];return next;}
  function map(order,code){const m=/^(Digit|Numpad)([1-9])$/.exec(code||'');return m?m[1]+order[m[2]-1]:code;}
  function install(){
    const doc=root.document;let store=null;try{store=root.localStorage;}catch{}
    let order=read(store),drag=null,quiet=0;
    const bar=()=>doc.getElementById('weapon-slots'),slots=()=>[...(bar()?.querySelectorAll('[data-slot]')||[])];
    function paint(){for(const b of slots()){const at=order.indexOf(Number(b.dataset.slot));b.style.order=String(at+1);const n=b.querySelector('.slot-number');if(n&&n.textContent!==String(at+1))n.textContent=String(at+1);}}
    function save(){try{store?.setItem(STORE,JSON.stringify(order));}catch{}paint();}
    const under=e=>{const el=doc.elementFromPoint(e.clientX,e.clientY)?.closest?.('#weapon-slots [data-slot]');return el?Number(el.dataset.slot):null;};
    function finish(e){
      if(!drag)return;const d=drag;drag=null;d.el.style.transform='';d.el.style.zIndex='';d.el.style.pointerEvents='';bar()?.classList.remove('sorting');
      if(!d.moved)return;quiet=Date.now()+250;const target=e?under(e):null;if(target&&target!==d.slot){order=swap(order,d.slot,target);save();}
    }
    doc.addEventListener('pointerdown',e=>{const el=e.target.closest?.('#weapon-slots [data-slot]');if(!el||e.button)return;drag={el,slot:Number(el.dataset.slot),x:e.clientX,y:e.clientY,moved:false};},true);
    doc.addEventListener('pointermove',e=>{if(!drag)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;if(!drag.moved&&Math.hypot(dx,dy)<7)return;drag.moved=true;bar()?.classList.add('sorting');drag.el.style.transform='translate('+dx+'px,'+dy+'px)';drag.el.style.zIndex='30';drag.el.style.pointerEvents='none';e.preventDefault();},true);
    doc.addEventListener('pointerup',finish,true);doc.addEventListener('pointercancel',()=>finish(null),true);root.addEventListener('blur',()=>finish(null));
    // Soltar después de arrastrar no cuenta como elegir el arma.
    doc.addEventListener('click',e=>{if(Date.now()<quiet&&e.target.closest?.('#weapon-slots')){e.preventDefault();e.stopImmediatePropagation();}},true);
    if(root.MutationObserver){const watch=()=>{const host=bar();if(host)new root.MutationObserver(()=>paint()).observe(host,{childList:true});paint();};if(doc.readyState==='loading')doc.addEventListener('DOMContentLoaded',watch);else watch();}
    return{map:code=>map(order,code),get order(){return order.slice();},reset(){order=plain();save();},paint};
  }
  const api={STORE,plain,valid,read,swap,map};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ArcadeWeaponOrder=install();
})(typeof window!=='undefined'?window:globalThis);
