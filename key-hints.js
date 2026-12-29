(function(root){
  'use strict';
  // Teclas que aún no se han usado, a la derecha de la pantalla. Cada una desaparece para siempre al estrenarla.
  // Solo salen las que sirven en ese momento: `when` recibe la forma y lo que ya se tiene.
  const STORE='cap-dollar.key-hints.v3';
  const hints=[
    {id:'jump',label:'Saltar · Dos veces, voltereta'},
    {id:'jet',label:'Jetpack: volar',when:s=>s.form==='soldier'},
    {id:'hook',label:'Telaraña al techo · W trepa',when:s=>s.form==='soldier'},
    {id:'run',label:'Correr'},
    {id:'aimHold',label:'Mantén para apuntar quieto',when:s=>s.form!=='wolf'},
    {id:'form',label:'Cambiar de personaje',when:s=>s.forms>1},
    {id:'shop',label:'Mejoras'},
    {id:'kick',label:'Patada',when:s=>s.form==='wolf'||s.form==='fighter'},
    {id:'reload',label:'Recargar el arma',when:s=>s.form==='soldier'||s.form==='robot'},
    {id:'restart',label:'Volver al check point',when:s=>s.checkpoint}
  ];
  const SHOWN=5;
  function create(used=[]){
    const seen=new Set(used.filter(id=>hints.some(h=>h.id===id)));
    const locked=new Set();
    return{seen,lock(id,on=true){if(on)locked.add(id);else locked.delete(id);},use(id){if(!hints.some(h=>h.id===id)||seen.has(id))return false;seen.add(id);return true;},list(state={}){return hints.filter(h=>!seen.has(h.id)&&!locked.has(h.id)&&(!h.when||h.when(state))).slice(0,SHOWN);}};
  }
  function install(){
    const doc=root.document;let store=null,used=[];try{store=root.localStorage;used=JSON.parse(store.getItem(STORE)||'null')||JSON.parse(store.getItem('cap-dollar.key-hints.v2')||store.getItem('cap-dollar.key-hints.v1')||'[]').filter(id=>id!=='aimHold'&&id!=='run');}catch{}
    const model=create(Array.isArray(used)?used:[]);let panel=null,key='';
    function mount(){const host=doc.querySelector('.viewport')||doc.querySelector('.game-card');if(!host)return null;panel=doc.createElement('aside');panel.id='key-hints';panel.hidden=true;panel.setAttribute('aria-label','Teclas que aún no has usado');host.append(panel);return panel;}
    function use(id){if(!model.use(id))return;key='';try{store?.setItem(STORE,JSON.stringify([...model.seen]));}catch{}}
    function render(state,blocked){
      if(!panel&&!mount())return;
      const list=blocked||root.ArcadeMobile?.active?[]:model.list(state),next=list.map(h=>h.id+(root.ArcadeControls?.keyFor?.(h.id)||'')).join('|');panel.hidden=!list.length;if(next===key||!list.length)return;key=next;
      panel.replaceChildren(...list.map(h=>{const row=doc.createElement('p'),k=doc.createElement('kbd'),t=doc.createElement('span');k.textContent=root.ArcadeControls?.keyFor?.(h.id)||'';t.textContent=h.label;row.append(k,t);return row;}));
    }
    return{use,render,lock:model.lock,reset(){model.seen.clear();key='';try{store?.removeItem(STORE);}catch{}}};
  }
  const api={STORE,SHOWN,hints,create};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ArcadeKeyHints=install();
})(typeof window!=='undefined'?window:globalThis);
