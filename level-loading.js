(function(root){
 'use strict';
 function create(total,onChange=()=>{}){let done=0,failed=false;return{step(){if(!failed){done=Math.min(total,done+1);onChange(Math.round(done/Math.max(1,total)*100),done===total?'Preparando escenario y animaciones…':'Cargando escenario y personajes…');}},fail(text='No se pudo cargar el nivel. Comprueba la conexión y vuelve a intentarlo.'){if(failed)return;failed=true;onChange(0,text);},get done(){return done;}};}
 // Mientras carga se ve el viaje hasta la misión (viaje.js). La tarjeta solo aparece si algo falla o si se detiene con Esc.
 function install(){const panel=root.document.getElementById('level-loading');let progress,busy=false,trip=null,wait=null;
  const retryButton=panel?.querySelector('button'),card=panel?.querySelector('.loading-card'),menu=()=>root.document.getElementById('main-menu');let back=null;
  if(retryButton){retryButton.textContent='Volver a intentar';back=root.document.createElement('button');back.type='button';back.className='secondary';back.dataset.loadingMenu='';back.textContent='Volver al menú';back.hidden=true;back.onclick=()=>root.location.assign('index.html');retryButton.after(back);}
  function land(){trip?.stop();trip=null;panel?.classList.remove('de-viaje');if(card)card.hidden=false;}
  function stopped(text){busy=false;land();wait=null;progress?.fail(text);if(panel){panel.hidden=false;retryButton.hidden=false;back.hidden=false;retryButton.focus({preventScroll:true});}}
  root.addEventListener?.('keydown',e=>{if(e.key!=='Escape'||!busy||!panel||panel.hidden)return;e.preventDefault();e.stopImmediatePropagation();stopped('Carga detenida. Puedes volver a intentarlo o regresar al menú.');root.stop?.();},true);
  function depart(){const T=root.ArcadeTravel,id=T?.here();if(!id||!card)return;land();const shell=root.ArcadeMenuShell,m=/^m\d/.test(id)?shell?.missions[id.slice(1)-1]:shell?.specials.find(q=>q.id===id);trip=T.play(panel,id,m);panel.classList.add('de-viaje');card.hidden=true;}
  return{begin(total,retry){if(!panel)return;busy=true;wait=null;back.hidden=true;panel.hidden=false;if(menu())menu().inert=true;panel.tabIndex=-1;panel.focus({preventScroll:true});depart();
    progress=create(total,(percent,text)=>{panel.querySelector('progress').value=percent;panel.querySelector('[data-loading-status]').textContent=text;panel.querySelector('[data-loading-percent]').textContent=percent+'%';trip?.progress(percent/100*.96);});panel.querySelector('progress').value=0;panel.querySelector('[data-loading-percent]').textContent='0%';panel.querySelector('[data-loading-status]').textContent='Cargando escenario y personajes…';panel.querySelector('button').hidden=true;// Si la carga detenida no vuelve a arrancar por sí sola, se recarga la página.
   panel.querySelector('button').onclick=()=>{const before=progress;if(!retry)return root.location.reload();retry();setTimeout(()=>{if(progress===before&&!panel.hidden)root.location.reload();},600);};},step(){progress?.step();},
   finish(){if(!busy&&back&&!back.hidden)return;busy=false;const close=()=>{land();wait=null;if(panel)panel.hidden=true;if(menu())menu().inert=false;};
    // La carga ya está: el viaje termina con calma y la misión no arranca hasta que se cierra.
    if(!trip){close();return;}const left=trip.finish();wait=new Promise(done=>setTimeout(()=>{close();done();},left*1000));},
   /** Promesa mientras el viaje no ha llegado; null si no hay nada que esperar. */
   get arriving(){return wait;},fail(){stopped();}};}
 const api={create};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ArcadeLoading=Object.assign(install(),api);
})(typeof window!=='undefined'?window:globalThis);
