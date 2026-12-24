(function(root){
  'use strict';
  // Voz de los menús, la tienda, el mapa y los resultados: pasar por una opción, elegirla, volver, comprar
  // o toparse con algo bloqueado. Escucha la página entera; ninguna pantalla tiene que ocuparse de ello.
  const BACK=/volver|cerrar|atr[aá]s|cancelar/i;
  function verdict(node){
    if(!node)return null;
    if(node.disabled||node.getAttribute?.('aria-disabled')==='true'||node.matches?.('.locked,.map-locked'))return'uiDeny';
    if(node.matches?.('.menu-back,#controls-close,[data-back]')||BACK.test((node.textContent||'').trim().slice(0,24)))return'uiBack';
    return'uiSelect';
  }
  let spoken=-9;const now=()=>(root.performance?.now?.()??Date.now())/1000;
  function play(name,options={}){const done=root.ArcadeAudio?.current?.play(name,{gain:.45,ui:true,...options});if(done&&/^ui(Buy|Deny)$|^mission/.test(name))spoken=now();return done;}
  function install(doc){
    const SURFACE='#main-menu,.overlay,#mission-results,.controls-dialog,#briefing,#victory-screen,.balance-panel,.menu-shell,#mall-arcade',OPTIONS='button,a[href],[role=button],select,input[type=range],input[type=checkbox]';
    const option=ev=>{const node=ev.target?.closest?.(OPTIONS);return node&&node.closest(SURFACE)?node:null;};
    let over=null,pointed=-9;
    doc.addEventListener('pointermove',()=>{pointed=now();},{passive:true,capture:true});
    doc.addEventListener('pointerover',ev=>{const node=option(ev);if(node===over)return;over=node;if(node&&ev.pointerType!=='touch'&&!node.disabled)play('uiMove',{gain:.2});},{passive:true});
    // Con teclado o mando el foco salta de una opción a otra.
    doc.addEventListener('focusin',ev=>{const node=option(ev);if(node&&now()-pointed>.25&&now()-spoken>.12)play('uiMove',{gain:.24});});
    // Después de que la pantalla haya respondido: si ya sonó una compra o un aviso, el clic no lo pisa.
    doc.addEventListener('click',ev=>{const node=option(ev);if(!node)return;const name=verdict(node);root.setTimeout(()=>{if(now()-spoken>.1)play(name,{gain:name==='uiSelect'?.42:.36});},0);});
    // Un botón desactivado no recibe el clic, pero sí el toque.
    doc.addEventListener('pointerdown',ev=>{const node=option(ev);if(node?.disabled)play('uiDeny',{gain:.34});},{passive:true,capture:true});
  }
  const api={play,verdict,install};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else{root.ArcadeInterfaceSound=api;if(root.document?.addEventListener)install(root.document);}
})(typeof window!=='undefined'?window:globalThis);
