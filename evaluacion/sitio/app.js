/* Evaluación humana de Cap Dollar: portada, misión, problemas y seguimiento. */
(function(){
'use strict';
const $=s=>document.querySelector(s),caja=$('#contenido'),barra=$('#barra');
let S={},vista=null;
/* Todo el texto entra como nodo de texto: nada de lo que escribe una persona se lee como HTML. */
function h(tag,props,...hijos){
  const e=document.createElement(tag);
  for(const [k,v] of Object.entries(props||{})){
    if(v===undefined||v===null||v===false)continue;
    if(k==='clase')e.className=v;else if(k.startsWith('on'))e.addEventListener(k.slice(2),v);
    else if(k in e&&!['list','form'].includes(k)&&typeof v!=='string')e[k]=v;else if(k==='value')e.value=v;else e.setAttribute(k,v===true?'':v);
  }
  e.append(...hijos.flat(3).filter(x=>x!==null&&x!==undefined&&x!==false));return e;
}
async function api(metodo,ruta,cuerpo){
  let r;
  const bin=cuerpo instanceof Blob;
  try{r=await fetch('/api/'+ruta,{method:metodo,credentials:'same-origin',headers:{'X-Evaluacion':'1',...(cuerpo&&!bin?{'Content-Type':'application/json'}:{})},body:cuerpo===undefined?undefined:bin?cuerpo:JSON.stringify(cuerpo)});}
  catch{throw Object.assign(new Error('No hay conexión. Lo escrito queda en este navegador y se guarda en cuanto vuelva.'),{red:true});}
  const d=await r.json().catch(()=>({error:'El servidor no respondió bien. Vuelve a intentarlo.'}));
  if(!r.ok){const e=Object.assign(new Error(d.error||'No se pudo completar.'),d,{codigo:r.status});if(r.status===401&&S.persona){S.persona=null;pintar();}throw e;}
  return d;
}
let reloj;
function avisar(t,mal){const a=$('#aviso');a.textContent=t;a.className='se-ve'+(mal?' error':'');clearTimeout(reloj);reloj=setTimeout(()=>a.className='',mal?7000:3200);}
const intenta=f=>async(...a)=>{try{return await f(...a);}catch(e){avisar(e.message,true);}};
const guarda={leer(k){try{return JSON.parse(localStorage.getItem('ev:'+k));}catch{return null;}},poner(k,v){try{v===null?localStorage.removeItem('ev:'+k):localStorage.setItem('ev:'+k,JSON.stringify(v));}catch{}}};
const nivel=id=>S.catalogo.niveles.find(n=>n.id===id);
const nombre=(lista,id)=>(S.catalogo[lista].find(x=>x.id===id)||{}).nombre||'';
const zona=(n,id)=>id==='todo'?'En toda la misión':(n.zonas.find(z=>z.id===id)||{}).nombre||'Sin ubicar';
const cuando=t=>t?new Date(t).toLocaleString('es-CO',{day:'numeric',month:'short',hour:'numeric',minute:'2-digit'}):'';
function gruposDe(n){
  return S.catalogo.grupos.filter(g=>!(g.sin||[]).includes(n.tipo)).map(g=>({...g,criterios:g.criterios.filter(c=>!(c.sin||[]).includes(n.tipo)&&(!c.solo||c.solo.includes(n.tipo)))})).filter(g=>g.criterios.length);
}
async function cargar(){S=await api('GET','yo');}

/* ── Piezas ── */
function opciones(nom,lista,valor,cambia){
  return h('div',{clase:'opciones'},lista.map(o=>{const x=typeof o==='string'?{id:o,nombre:o}:o;
    return h('label',{},h('input',{type:'radio',name:nom,checked:x.id===valor,onchange:()=>cambia(x.id)}),h('span',{},x.nombre,x.ayuda&&h('small',{},x.ayuda)));}));
}
const pregunta=(t,ayuda,...c)=>h('fieldset',{},h('legend',{},t),ayuda&&h('p',{clase:'ayuda'},ayuda),...c);
function campo(t,ayuda,control){return h('label',{clase:'campo'},h('span',{},t),ayuda&&h('small',{},ayuda),control);}
function monedas(nom,valor,cambia,sinVer){
  const caja=h('div',{clase:'monedas'}),dicho=h('output',{});
  const marca=v=>{[...caja.querySelectorAll('label:not(.novi)')].forEach((l,i)=>l.classList.toggle('llena',v!==null&&i<v));dicho.textContent=v?S.catalogo.escala.find(e=>e.valor===v).nombre:'';};
  for(const e of S.catalogo.escala){
    if(!e.valor){if(sinVer)caja.append(h('label',{clase:'novi'},h('input',{type:'radio',name:nom,checked:valor===0,onchange:()=>{marca(0);cambia(0);}}),h('span',{},e.nombre)));continue;}
    caja.append(h('label',{title:e.nombre},h('input',{type:'radio',name:nom,'aria-label':e.valor+' de 5, '+e.nombre,checked:valor===e.valor,onchange:()=>{marca(e.valor);cambia(e.valor);}}),h('i',{})));
  }
  caja.append(dicho);marca(valor??null);return caja;
}
function ampliar(c){
  const d=h('dialog',{clase:'imagen','aria-label':'Captura'},h('div',{clase:'tope'},h('h2',{},c.tipo==='secuencia'?'Los tres segundos anteriores':'Captura'),h('button',{clase:'boton simple',type:'button',onclick:()=>d.close()},'Cerrar')),h('div',{clase:'lienzo'},h('img',{src:'/captura/'+c.id,alt:'Captura ampliada'})));
  d.addEventListener('close',()=>d.remove());document.body.append(d);d.showModal();
}
const mini=c=>h('button',{clase:'ver',type:'button',title:'Ampliar',onclick:()=>ampliar(c)},h('img',{src:'/captura/'+c.id,loading:'lazy',alt:c.tipo==='secuencia'?'Secuencia de los tres segundos anteriores':'Captura del juego'}));
const visibles=lista=>{const tapadas=new Set(lista.map(c=>c.base).filter(Boolean));return lista.filter(c=>!tapadas.has(c.id));};

async function normal(archivo){
  if(!archivo.type.startsWith('image/'))throw new Error('Eso no es una imagen.');
  if(['image/png','image/jpeg','image/webp'].includes(archivo.type)&&archivo.size<11e6)return archivo;
  let m;try{m=await createImageBitmap(archivo);}catch{throw new Error('Este navegador no puede abrir esa imagen. Guárdala como PNG o JPG.');}
  const c=document.createElement('canvas');c.width=m.width;c.height=m.height;c.getContext('2d').drawImage(m,0,0);
  return new Promise(r=>c.toBlob(r,'image/webp',.93));
}
const imagenes=dt=>[...(dt?.items||[])].filter(i=>i.kind==='file'&&i.type.startsWith('image/')).map(i=>i.getAsFile()).filter(Boolean);
/* Zona para pegar, arrastrar o subir. Avisa con cada captura ya guardada en el servidor. */
function recibidor(n,lista,cambia){
  const galeria=h('div',{clase:'miniaturas'}),archivo=h('input',{type:'file',accept:'image/*',multiple:true,hidden:true,onchange:()=>{sumar([...archivo.files]);archivo.value='';}});
  const pega=h('div',{clase:'pega'},h('p',{},'Pega aquí la captura con ',h('kbd',{},'Ctrl'),' + ',h('kbd',{},'V'),', arrástrala o súbela.'),
    h('div',{clase:'fila'},h('button',{clase:'boton',type:'button',onclick:()=>archivo.click()},'Subir capturas'),navigator.clipboard?.read&&h('button',{clase:'boton',type:'button',onclick:intenta(delPortapapeles)},'Pegar captura')),archivo);
  async function delPortapapeles(){
    let t;try{t=await navigator.clipboard.read();}catch{throw new Error('El navegador no dio permiso para leer el portapapeles. Usa Ctrl + V.');}
    const f=[];for(const i of t){const k=i.types.find(x=>x.startsWith('image/'));if(k)f.push(await i.getType(k));}
    if(!f.length)throw new Error('No hay ninguna imagen copiada.');await sumar(f);
  }
  const sumar=intenta(async archivos=>{
    for(const a of archivos){avisar('Subiendo la captura…');const c=await api('POST','captura?nivel='+n.id,await normal(a));lista.push(c);dibuja();cambia();avisar('Captura agregada');}
  });
  const marca=intenta(async c=>{
    const b=await window.marcar('/captura/'+c.id);if(!b)return;
    const x=await api('POST','captura?nivel='+n.id+'&base='+c.id,b);
    /* La original se conserva junto a la marcada. */
    if(c.base)lista.splice(lista.indexOf(c),1,x);else lista.push(x);dibuja();cambia();avisar('Señal guardada');
  });
  function quitar(c){for(const x of [...lista])if(x===c||x.id===c.base)lista.splice(lista.indexOf(x),1);dibuja();cambia();}
  function dibuja(){galeria.replaceChildren(...visibles(lista).map(c=>h('figure',{},mini(c),h('figcaption',{},h('button',{clase:'boton simple',type:'button',onclick:()=>marca(c)},'Señalar'),h('button',{clase:'boton simple peligro',type:'button',onclick:()=>quitar(c)},'Quitar')))));}
  for(const t of ['dragenter','dragover'])pega.addEventListener(t,e=>{e.preventDefault();pega.classList.add('encima');});
  for(const t of ['dragleave','drop'])pega.addEventListener(t,()=>pega.classList.remove('encima'));
  pega.addEventListener('drop',e=>{e.preventDefault();sumar([...e.dataTransfer.files]);});
  dibuja();return{nodo:h('div',{},pega,galeria),sumar};
}
document.addEventListener('dragover',e=>{if([...e.dataTransfer.types].includes('Files'))e.preventDefault();});
document.addEventListener('drop',e=>e.preventDefault());
let receptor=null;
document.addEventListener('paste',e=>{
  const f=imagenes(e.clipboardData);if(!f.length||!S.persona)return;
  if(receptor){e.preventDefault();receptor(f);}
  else if(vista?.pegar){e.preventDefault();vista.pegar(f);}
});

/* ── Entrada ── */
function puerta(){
  let nueva=!guarda.leer('conocida');const error=h('p',{clase:'rojo',role:'alert'}),cuerpo=h('div');
  const pon=()=>{
    const f=h('form',{onsubmit:async e=>{e.preventDefault();error.textContent='';const d=Object.fromEntries(new FormData(f));f.querySelectorAll('.mal').forEach(x=>x.classList.remove('mal'));
      try{await api('POST',nueva?'registrar':'entrar',d);guarda.poner('conocida',true);await cargar();pintar();}catch(x){error.textContent=x.message;const c=f.elements[x.campo];if(c){c.closest('.campo').classList.add('mal');c.focus();}}}},
      campo('Tu nombre y apellido',null,h('input',{type:'text',name:'nombre',required:true,maxlength:'60',autocomplete:'name'})),
      nueva&&campo('Código del equipo','Te lo da quien organiza la evaluación.',h('input',{type:'text',name:'codigo',required:true,autocomplete:'off',autocapitalize:'off',spellcheck:'false',value:new URLSearchParams(location.hash.split('?')[1]).get('codigo')||''})),
      campo('Tu clave',nueva&&'Invéntala, de seis caracteres o más. Sirve para seguir otro día o desde otro equipo.',h('input',{type:'password',name:'clave',required:true,minlength:'6',autocomplete:nueva?'new-password':'current-password'})),
      error,h('button',{clase:'boton fuerte'},nueva?'Empezar a evaluar':'Entrar'));
    cuerpo.replaceChildren(h('div',{clase:'modos'},h('button',{type:'button','aria-pressed':String(nueva),onclick:()=>{nueva=true;pon();}},'Es mi primera vez'),h('button',{type:'button','aria-pressed':String(!nueva),onclick:()=>{nueva=false;pon();}},'Ya participo')),f);
  };pon();
  barra.hidden=true;
  caja.replaceChildren(h('div',{clase:'puerta'},h('img',{clase:'escena',src:'/img/menu-fondo.webp',alt:'Portada de Cap Dollar, The Hunter'}),
    h('section',{},h('h1',{},'Juega a Cap Dollar y dinos qué hay que arreglar'),h('p',{clase:'suave'},'Eliges una misión, la juegas y cuentas lo que viste. Cada problema que envías se corrige en el juego y vuelve a ti para que confirmes que quedó bien.'),cuerpo)));
}

/* ── Barra ── */
function pintarBarra(){
  const ruta=location.hash.split('?')[0]||'#/',toca=S.hallazgos.filter(x=>['corregido','pregunta','descartado'].includes(x.estado)).length;
  const p=(r,t,n)=>h('a',{clase:'pesta',href:r,'aria-current':(ruta===r||r==='#/'&&!['#/seguimiento','#/coordinacion'].includes(ruta))&&'page'},t,n?h('b',{clase:'globo','aria-label':n+' por revisar'},String(n)):null);
  barra.hidden=false;
  barra.replaceChildren(h('a',{clase:'marca',href:'#/'},h('img',{src:'/moneda.svg',alt:''}),h('span',{},'Evaluación de Cap Dollar')),p('#/','Misiones'),p('#/seguimiento','Mis reportes',toca),S.persona.rol==='coordinador'&&p('#/coordinacion','Coordinación'),
    h('span',{clase:'cuenta'},h('span',{},S.persona.nombre),' ',h('button',{clase:'boton simple',type:'button',onclick:intenta(async()=>{await api('POST','salir',{});location.hash='#/';await cargar();pintar();})},'Salir')));
}

/* ── Portada ── */
function portada(){
  const ficha=(n,ancha)=>{const e=S.evaluaciones[n.id],lista=e?.estado==='completada',abiertos=S.hallazgos.filter(x=>x.nivel===n.id&&!['borrador','verificado','descartado'].includes(x.estado)).length;
    const barra=h('i');barra.style.width=(e?.avance||0)+'%';
    return h('a',{clase:'mision'+(lista?' lista':'')+(ancha?' ancha':''),href:'#/'+n.id},h('img',{src:'/img/'+n.imagen+'.webp',alt:'',loading:'lazy'}),h('div',{clase:'datos'},h('span',{},n.numero),h('b',{},n.nombre),
      h('span',{},lista?'Enviada'+(e.ronda>1?', ronda '+e.ronda:'')+(abiertos?'. '+abiertos+(abiertos>1?' problemas':' problema')+' en curso':''):e?.avance?'Llevas el '+e.avance+' %':'Sin empezar')),h('div',{clase:'avance'},barra));};
  const ns=S.catalogo.niveles;
  caja.replaceChildren(h('h1',{},'¿Qué misión vas a evaluar?'),
    h('ol',{clase:'pasos'},[['Juega la misión','Ábrela desde aquí: entras aunque no hayas pasado las anteriores.'],['Pulsa F8 si algo falla','Guarda la pantalla y los tres segundos anteriores sin parar la partida.'],['Cuenta lo que viste','Describe cada captura, pega las tuyas y pon las notas.'],['Envía la misión','Se corrige y te avisamos aquí para que lo compruebes.']].map(([a,b])=>h('li',{},h('b',{},a),h('span',{},b)))),
    h('section',{clase:'bloque'},h('h2',{},'Campaña'),h('div',{clase:'mapa'},ns.filter(n=>/^m\d/.test(n.id)).map(n=>ficha(n)))),
    h('section',{clase:'bloque'},h('h2',{},'Misiones especiales'),h('div',{clase:'mapa'},ns.filter(n=>!/^m\d/.test(n.id)&&n.id!=='general').map(n=>ficha(n)))),
    h('section',{clase:'bloque'},h('h2',{},'Fuera de las misiones'),ficha(ns.find(n=>n.id==='general'),true)));
}

/* ── Un problema ── */
function faltaProblema(d){
  const f=[];if(!d.titulo)f.push('titulo');if(!d.tipo)f.push('tipo');if(!d.zona)f.push('zona');if(!d.paso)f.push('paso');
  if(d.tipo!=='idea')for(const k of ['esperado','gravedad','frecuencia'])if(!d[k])f.push(k);return f;
}
function abrirProblema(n,ev,previo,semilla={}){
  const llave='problema-'+ev.id,rescate=!previo&&!semilla.capturas&&guarda.leer(llave);
  const d=previo?{...previo.datos}:rescate?rescate.datos:{titulo:'',tipo:'',gravedad:'',frecuencia:'',zona:'',elemento:'',paso:'',esperado:'',pasos:'',forma:'',arma:'',...semilla.datos};
  const capturas=previo?[...previo.capturas]:rescate?rescate.capturas:[...(semilla.capturas||[])],cliente=rescate?.cliente||Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,10);
  const recuerda=()=>{if(!previo)guarda.poner(llave,{datos:d,capturas,cliente});};
  return new Promise(fin=>{
    const pon=k=>v=>{d[k]=v;d_.querySelector('[data-k="'+k+'"]')?.classList.remove('falta');if(k==='tipo')ajusta();recuerda();};
    const area=(k,ph)=>h('textarea',{rows:'3',placeholder:ph,oninput:e=>pon(k)(e.target.value)},d[k]);
    const env=(k,nodo)=>{nodo.dataset.k=k;return nodo;};
    const rec=recibidor(n,capturas,recuerda),sugerencias=h('datalist',{id:'elementos'},n.elementos.map(x=>h('option',{value:x})));
    const lista=(k,ops,vacio)=>h('select',{onchange:e=>pon(k)(e.target.value)},h('option',{value:''},vacio),ops.map(o=>h('option',{value:o.id||o,selected:d[k]===(o.id||o)},o.nombre||o)));
    const estricto=h('div',{clase:'cuerpo'});estricto.style.padding='0';
    const ajusta=()=>{estricto.hidden=d.tipo==='idea';};
    estricto.append(env('esperado',campo('¿Qué debería pasar?',null,area('esperado','Ejemplo: el policía debería quedarse por debajo del techo.'))),
      env('gravedad',pregunta('¿Qué tan grave es?',null,opciones('gravedad',S.catalogo.gravedades,d.gravedad,pon('gravedad')))),
      env('frecuencia',pregunta('¿Cada cuánto pasa?',null,opciones('frecuencia',S.catalogo.frecuencias,d.frecuencia,pon('frecuencia')))),
      campo('¿Cómo se repite?','Qué hiciste justo antes, paso a paso.',area('pasos','Ejemplo: subí al piso 14, disparé en diagonal y salté.')));
    const d_=h('dialog',{'aria-label':'Registrar un problema'},h('div',{clase:'tope'},h('h2',{},previo?'Problema '+previo.codigo:'Registrar un problema'),h('button',{clase:'boton simple',type:'button',onclick:()=>cierra(null)},'Cerrar')),
      h('div',{clase:'cuerpo'},
        pregunta('Capturas','Señala con un círculo o una flecha dónde está el problema.',rec.nodo),
        env('titulo',campo('Resúmelo en una frase',null,h('input',{type:'text',maxlength:'140',value:d.titulo,placeholder:'Ejemplo: los policías voladores atraviesan el techo',oninput:e=>pon('titulo')(e.target.value)}))),
        env('tipo',pregunta('¿De qué se trata?',null,opciones('tipo',S.catalogo.tipos,d.tipo,pon('tipo')))),
        h('div',{clase:'dos'},env('zona',campo('¿Dónde pasa?',null,lista('zona',[...n.zonas,{id:'todo',nombre:n.tipo==='general'?'En todas partes':'En toda la misión'}],'Elige el lugar'))),
          campo('¿Quién o qué falla?','Personaje, vehículo, objeto o texto.',h('input',{type:'text',list:'elementos',maxlength:'80',value:d.elemento,oninput:e=>pon('elemento')(e.target.value)}))),sugerencias,
        env('paso',campo('¿Qué pasó?',null,area('paso','Cuéntalo tal como lo viste.'))),estricto,
        n.tipo!=='general'&&h('div',{clase:'dos'},campo('Forma que llevabas',null,lista('forma',S.catalogo.formas,'No la recuerdo')),campo('Arma que usabas',null,lista('arma',S.catalogo.armas,'No la recuerdo')))),
      h('div',{clase:'pie'},h('button',{clase:'boton fuerte',type:'button',onclick:intenta(guardar)},'Guardar problema'),previo&&h('button',{clase:'boton simple peligro',type:'button',onclick:intenta(async()=>{if(!confirm('¿Borrar este problema?'))return;await api('DELETE','hallazgos/'+previo.id);S.hallazgos=S.hallazgos.filter(x=>x.id!==previo.id);await cargar();cierra(true);avisar('Problema borrado');})},'Borrar')));
    async function guardar(){
      const f=faltaProblema(d);d_.querySelectorAll('.falta').forEach(x=>x.classList.remove('falta'));
      if(f.length){for(const k of f)d_.querySelector('[data-k="'+k+'"]')?.classList.add('falta');const p=d_.querySelector('.falta');p?.scrollIntoView({block:'center'});p?.querySelector('input,select,textarea')?.focus({preventScroll:true});avisar('Completa lo que está marcado en rojo.',true);return;}
      const ids=[...new Set(capturas.map(c=>c.id))];
      await api(previo?'PUT':'POST','hallazgos'+(previo?'/'+previo.id:''),{evaluacion:ev.id,datos:d,capturas:ids,cliente});
      guarda.poner(llave,null);await cargar();cierra(true);avisar('Problema guardado');
    }
    let cerrado=false;
    function cierra(r){if(cerrado)return;cerrado=true;receptor=null;if(!previo&&!r&&!d.titulo&&!d.paso&&!capturas.length)guarda.poner(llave,null);d_.close();d_.remove();fin(r);}
    d_.addEventListener('cancel',e=>{e.preventDefault();cierra(null);});
    receptor=f=>rec.sumar(f);ajusta();document.body.append(d_);d_.showModal();
    if(semilla.archivos)rec.sumar(semilla.archivos);if(rescate&&(d.titulo||d.paso||capturas.length))avisar('Recuperé el problema que dejaste a medias.');
  });
}
/* Lo que el juego anotó al pulsar F8 adelanta parte del formulario. */
function desdeCaptura(lista){
  const x=lista.find(c=>c.contexto)?.contexto||{};
  return{capturas:lista,datos:{forma:S.catalogo.formas.includes(x.forma)?x.forma:'',arma:S.catalogo.armas.includes(x.arma)?x.arma:''}};
}
function tarjeta(x,{acciones,persona}={}){
  const d=x.datos,n=nivel(x.nivel);
  return h('li',{clase:d.gravedad},h('h3',{},d.titulo),h('p',{clase:'meta'},[x.codigo,persona&&x.persona,n.nombre,zona(n,d.zona),d.elemento,nombre('tipos',d.tipo),d.gravedad&&nombre('gravedades',d.gravedad)].filter(Boolean).join(', ')),
    x.estado!=='borrador'&&h('span',{clase:'estado '+x.estado},S.catalogo.estados[x.estado]+(x.estado==='corregido'&&x.corregida_en?'':'')),
    h('p',{},d.paso),d.esperado&&h('p',{clase:'suave'},'Debería: '+d.esperado),d.pasos&&h('p',{clase:'suave'},'Cómo se repite: '+d.pasos),
    x.capturas.length>0&&h('div',{clase:'miniaturas'},visibles(x.capturas).map(c=>h('figure',{},mini(c)))),
    x.historial.some(q=>q.nota)&&h('ul',{clase:'historia'},x.historial.filter(q=>q.nota).map(q=>h('li',{},h('span',{clase:'suave chico'},q.quien+', '+cuando(q.cuando)+'. '+(S.catalogo.estados[q.estado]||'')),h('p',{},q.nota)))),
    acciones&&acciones.length?h('div',{clase:'fila'},acciones):null);
}

/* ── Una misión ── */
function enlaceJuego(n){return S.juego+'/'+n.pagina+(n.pagina.includes('?')?'&':'?entry=select&')+'evaluar=1';}
async function mision(n){
  const ev=await api('GET','evaluacion/'+n.id),clave='ev-'+ev.id;
  let D=ev.datos;const local=guarda.leer(clave);
  if(ev.estado==='borrador'&&local?.sucio)D=local.datos;
  if(ev.estado==='completada')return enviada(n,ev);
  if(!D.partida.equipo)D.partida.equipo=(navigator.userAgent.match(/(Edg|OPR|Firefox|Chrome|Version)\/\d+/)||['navegador'])[0].replace('Edg/','Edge/').replace('Version/','Safari/')+', '+((navigator.userAgent.match(/\(([^);]+(?:;[^);]+)?)/)||[])[1]||'')+', pantalla '+screen.width+'×'+screen.height;
  const estado=h('p',{clase:'guardado',role:'status'},'Se guarda solo'),faltan=h('div',{clase:'faltan',hidden:true});
  let pend,enviando=false;
  const cambia=()=>{guarda.poner(clave,{datos:D,sucio:true});estado.textContent='Guardando…';clearTimeout(pend);pend=setTimeout(sube,700);cuentas();};
  async function sube(){try{const r=await api('PUT','evaluacion/'+ev.id,{datos:D});guarda.poner(clave,null);S.evaluaciones[n.id]=r;estado.textContent='Guardado';}catch(e){estado.textContent='Sin guardar en el servidor';if(!enviando)avisar(e.message,true);if(e.red)pend=setTimeout(sube,8000);}}
  const mios=()=>S.hallazgos.filter(x=>x.evaluacion===ev.id),grupos=gruposDe(n),total=grupos.reduce((a,g)=>a+g.criterios.length,0);
  /* Índice con lo que falta en cada parte */
  const secciones=[['partida','Tu partida'],['recorrido','Recorrido'],['problemas','Problemas'],['notas','Notas'],['cierre','Cierre']],enlaces={};
  const indice=h('nav',{clase:'indice','aria-label':'Partes de la evaluación'},secciones.map(([id,t])=>enlaces[id]=h('a',{href:'#s-'+id,onclick:e=>{e.preventDefault();$('#s-'+id).scrollIntoView({behavior:'smooth'});}},h('span',{},t),h('small',{}))),estado);
  function cuentas(){
    const p=D.partida,c=D.cierre,hechos={partida:[(!!p.mando)+(n.tipo==='general'?0:!!p.dificultad+!!p.termino),n.tipo==='general'?1:3],recorrido:[Object.keys(D.recorrido).length,n.zonas.length],
      notas:[Object.values(D.notas).filter(x=>x.v!==null).length,total],cierre:[!!c.nota+(c.cambio.trim().length>9),2]};
    for(const [id,a] of Object.entries(enlaces)){const q=hechos[id];a.querySelector('small').textContent=q?q[0]+' de '+q[1]:String(mios().length);a.classList.toggle('hecho',q?q[0]===q[1]:mios().length>0);}
  }
  const sec=(id,t,ayuda,...c)=>h('section',{clase:'seccion',id:'s-'+id},h('h2',{},t),ayuda&&h('p',{},ayuda),...c);
  /* Partida */
  const motivo=h('div',{hidden:D.partida.termino!=='no'},campo('¿Qué te lo impidió?',null,h('textarea',{oninput:e=>{D.partida.motivo=e.target.value;cambia();}},D.partida.motivo)));
  const pp=k=>v=>{D.partida[k]=v;if(k==='termino')motivo.hidden=v!=='no';cambia();},num=(k,t)=>campo(t,null,h('input',{type:'number',min:'0',max:'999',value:D.partida[k],oninput:e=>pp(k)(e.target.value)}));
  const partida=sec('partida','Tu partida',null,h('div',{clase:'campos'},pregunta('¿Con qué jugaste?',null,opciones('mando',S.catalogo.mandos,D.partida.mando,pp('mando'))),
    n.tipo!=='general'&&pregunta('Dificultad',null,opciones('dificultad',S.catalogo.dificultades,D.partida.dificultad,pp('dificultad'))),
    n.tipo!=='general'&&pregunta('¿Terminaste la misión?',null,opciones('termino',[{id:'si',nombre:'Sí'},{id:'no',nombre:'No'}],D.partida.termino,pp('termino'))),motivo,
    n.tipo!=='general'&&h('div',{clase:'dos'},num('minutos','Minutos que tardaste'),num('intentos','Veces que perdiste')),
    campo('Equipo','Lo detectamos solo. Corrígelo si jugaste en otro.',h('input',{type:'text',value:D.partida.equipo,maxlength:'400',oninput:e=>pp('equipo')(e.target.value)}))));
  /* Recorrido */
  const zonas=h('ul',{clase:'zonas'}),filas={};
  function pintaZona(z){
    const li=filas[z.id]||(filas[z.id]=h('li',{id:'z-'+z.id})),suyos=mios().filter(x=>x.datos.zona===z.id);
    li.replaceChildren(h('span',{},z.nombre),opciones('zona-'+z.id,[{id:'bien',nombre:'Bien'},{id:'problema',nombre:'Con problemas'},{id:'nollegue',nombre:n.tipo==='general'?'No lo vi':'No llegué'}],D.recorrido[z.id],v=>{D.recorrido[z.id]=v;cambia();pintaZona(z);}),
      D.recorrido[z.id]==='problema'?h('div',{clase:'extra fila'},suyos.length?h('span',{clase:'suave'},suyos.map(x=>x.datos.titulo).join('. ')):h('span',{clase:'rojo'},'Falta registrar el problema.'),h('button',{clase:'boton',type:'button',onclick:()=>registrar({datos:{zona:z.id}})},suyos.length?'Registrar otro':'Registrar el problema')):null);
    return li;
  }
  zonas.append(...n.zonas.map(pintaZona));
  /* Problemas */
  const bandeja=h('div'),lista=h('ul',{clase:'problemas'});
  function pintaProblemas(){
    const grupos={};for(const c of S.sueltas.filter(c=>c.nivel===n.id))(grupos[c.grupo]??=[]).push(c);
    const tomas=Object.values(grupos);
    bandeja.replaceChildren(...tomas.length?[h('h3',{},'Capturas de F8 sin describir'),h('div',{clase:'bandeja'},tomas.map(g=>h('div',{clase:'toma'},mini(g[0]),h('div',{},h('p',{clase:'suave chico'},cuando(g[0].creada)),h('div',{clase:'fila'},h('button',{clase:'boton',type:'button',onclick:()=>registrar(desdeCaptura(g))},'Describir'),h('button',{clase:'boton simple peligro',type:'button',onclick:intenta(async()=>{await api('DELETE','captura/'+g[0].id);await cargar();pintaProblemas();})},'Borrar'))))))]:[]);
    lista.replaceChildren(...mios().map(x=>tarjeta(x,{acciones:[h('button',{clase:'boton',type:'button',onclick:()=>registrar({},x)},'Editar')]})));
    cuentas();
  }
  async function registrar(semilla,previo){if(await abrirProblema(n,ev,previo,semilla)){for(const x of mios())if(filas[x.datos.zona]&&D.recorrido[x.datos.zona]!=='problema'){D.recorrido[x.datos.zona]='problema';cambia();}n.zonas.forEach(pintaZona);pintaProblemas();pintarBarra();}}
  const problemas=sec('problemas','Problemas','Uno por cada cosa que falla. También valen las ideas de mejora. Si copias una captura y pulsas Ctrl + V en esta página, se abre un problema nuevo con ella. F8 guarda la escena, sin los paneles de los bordes: si el fallo está en ellos, copia la pantalla con Windows + Mayús + S.',bandeja,h('button',{clase:'boton fuerte',type:'button',onclick:()=>registrar({})},'Registrar un problema'),lista);
  /* Notas */
  const notas=sec('notas','Notas','De una moneda, muy mal, a cinco, excelente. Con tres o menos te pedimos que cuentes qué viste: es lo que permite arreglarlo.',grupos.map(g=>h('div',{clase:'grupo'},h('h3',{},g.nombre),g.criterios.map(c=>{
    const x=D.notas[c.id]??={v:null,t:''},t=h('textarea',{'aria-label':'Qué viste en '+c.nombre,placeholder:'¿Qué viste exactamente? ¿Dónde?',hidden:!(x.v>=1&&x.v<=3)&&!x.t,oninput:e=>{x.t=e.target.value;cambia();}},x.t);
    return h('fieldset',{clase:'criterio',id:'c-'+c.id},h('div',{},h('div',{clase:'nombre'},c.nombre),h('p',{clase:'ayuda'},c.mira)),monedas('c-'+c.id,x.v,v=>{x.v=v;t.hidden=!(v>=1&&v<=3)&&!x.t;cambia();},true),t);}))));
  /* Cierre */
  const cc=k=>e=>{D.cierre[k]=e.target.value;cambia();};
  const enviar=h('button',{clase:'boton fuerte',type:'button',onclick:intenta(async()=>{
    enviar.disabled=enviando=true;clearTimeout(pend);
    try{await api('POST','evaluacion/'+ev.id+'/completar',{datos:D});guarda.poner(clave,null);await cargar();avisar('Misión enviada');pintar();scrollTo(0,0);}
    catch(e){if(!e.faltan)throw e;faltan.hidden=false;const ver=(f)=>{const q=f.seccion==='recorrido'?'#z-'+f.id:f.seccion==='notas'?'#c-'+f.id:'#s-'+f.seccion;const x=$(q);x?.scrollIntoView({behavior:'smooth',block:'center'});};
      faltan.replaceChildren(h('h3',{},e.faltan.length===1?'Falta una cosa':'Faltan '+e.faltan.length+' cosas'),h('ul',{},e.faltan.slice(0,40).map(f=>h('li',{},h('a',{href:'#',onclick:x=>{x.preventDefault();ver(f);}},f.texto)))));faltan.scrollIntoView({behavior:'smooth',block:'nearest'});}
    finally{enviar.disabled=enviando=false;}})},'Enviar la evaluación');
  const cierre=sec('cierre','Cierre',null,h('div',{clase:'campos'},h('fieldset',{clase:'grande'},h('legend',{},n.tipo==='general'?'¿Qué nota le pones al juego?':'¿Qué nota le pones a la misión?'),monedas('general',D.cierre.nota,v=>{D.cierre.nota=v;cambia();})),
    campo('Lo mejor',null,h('textarea',{oninput:cc('mejor')},D.cierre.mejor)),campo('Lo peor',null,h('textarea',{oninput:cc('peor')},D.cierre.peor)),campo('Si solo se pudiera cambiar una cosa, ¿cuál sería?',null,h('textarea',{oninput:cc('cambio')},D.cierre.cambio)),faltan,
    h('div',{},enviar,h('p',{clase:'ayuda'},'Al enviarla empieza la corrección. Después puedes evaluarla otra vez.'))));
  caja.replaceChildren(cabeza(n,ev),h('div',{clase:'hoja'},indice,h('div',{},partida,sec('recorrido','Recorrido',n.tipo==='general'?'Marca cómo encontraste cada parte.':'Marca cómo encontraste cada tramo, del principio al fin.',zonas),problemas,notas,cierre)));
  pintaProblemas();
  vista={pegar:f=>registrar({archivos:f}),async refrescar(){await cargar();pintaProblemas();n.zonas.forEach(pintaZona);pintarBarra();},sale(){clearTimeout(pend);if(guarda.leer(clave)?.sucio)sube();}};
}
function cabeza(n,ev,...mas){
  return h('div',{clase:'cabeza'},h('img',{src:'/img/'+n.imagen+'.webp',alt:''}),h('div',{},h('p',{clase:'suave'},n.numero+(ev.ronda>1?', ronda '+ev.ronda:'')),h('h1',{},n.nombre),
    h('p',{clase:'suave'},n.tipo==='general'?'Recorre los menús, los ajustes y la tienda. F8 guarda lo que ves.':'Entras directo a la misión, con el equipo que llevarías a esa altura. Tu partida de siempre no cambia. F8 guarda la pantalla y los tres segundos anteriores.'),
    h('div',{clase:'fila'},h('a',{clase:'boton fuerte',href:enlaceJuego(n),target:'cap-dollar'},n.tipo==='general'?'Abrir el juego':'Jugar la misión'),...mas)));
}
function enviada(n,ev){
  const hs=S.hallazgos.filter(x=>x.nivel===n.id&&x.estado!=='borrador');
  vista=null;
  caja.replaceChildren(cabeza(n,ev,h('button',{clase:'boton',type:'button',onclick:intenta(async()=>{await api('POST','evaluacion/'+n.id+'/ronda',{});await cargar();pintar();})},'Evaluarla otra vez')),
    h('p',{},'Enviaste esta evaluación el '+cuando(ev.completada)+'. '+(hs.length?'Estos son los problemas que salieron de ella y cómo va cada uno.':'No registraste problemas.')),h('ul',{clase:'problemas'},hs.map(x=>tarjeta(x,{acciones:deQuien(x)}))));
}

/* ── Mis reportes ── */
function deQuien(x){
  const actua=(texto,ruta,{bien,pide}={})=>h('button',{clase:'boton'+(bien?' fuerte':''),type:'button',onclick:()=>bien?intenta(async()=>{await api('POST','hallazgos/'+x.id+'/'+ruta,{bien:true});await cargar();pintar();avisar('Gracias por comprobarlo');})():conNota(x,texto,ruta,pide)},texto);
  if(x.estado==='corregido')return[h('a',{clase:'boton',href:enlaceJuego(nivel(x.nivel)),target:'cap-dollar'},'Probarlo'),actua('Quedó bien','verificar',{bien:true}),actua('Sigue fallando','verificar',{pide:'¿Qué sigue fallando?'})];
  if(x.estado==='pregunta')return[actua('Responder','responder',{pide:'Tu respuesta'})];
  if(x.estado==='descartado')return[actua('De acuerdo','verificar',{bien:true}),actua('Pedir que se revise','verificar',{pide:'¿Por qué hay que cambiarlo?'})];
  return[];
}
function conNota(x,titulo,ruta,pide){
  const t=h('textarea',{rows:'4'}),cs=[],rec=recibidor(nivel(x.nivel),cs,()=>{});
  const d=h('dialog',{'aria-label':titulo},h('div',{clase:'tope'},h('h2',{},titulo),h('button',{clase:'boton simple',type:'button',onclick:()=>d.close()},'Cerrar')),h('div',{clase:'cuerpo'},campo(pide,null,t),rec.nodo),
    h('div',{clase:'pie'},h('button',{clase:'boton fuerte',type:'button',onclick:intenta(async()=>{await api('POST','hallazgos/'+x.id+'/'+ruta,{bien:false,nota:t.value,capturas:cs.map(c=>c.id)});d.close();await cargar();pintar();avisar('Enviado');})},'Enviar')));
  d.addEventListener('close',()=>{receptor=null;d.remove();});receptor=f=>rec.sumar(f);document.body.append(d);d.showModal();
}
function seguimiento(){
  const de=(...e)=>S.hallazgos.filter(x=>e.includes(x.estado)),toca=de('corregido','pregunta','descartado'),curso=de('enviado','reabierto','en_correccion'),listos=de('verificado');
  const parte=(t,ayuda,l)=>l.length?h('section',{clase:'bloque'},h('h2',{},t),h('p',{clase:'suave'},ayuda),h('ul',{clase:'problemas'},l.map(x=>tarjeta(x,{acciones:deQuien(x)})))):null;
  caja.replaceChildren(h('h1',{},'Mis reportes'),...[parte('Te toca a ti','Compruébalos en el juego y di cómo quedaron.',toca),parte('En proceso','Ya los recibimos. Aquí verás la respuesta.',curso),parte('Terminados','Diste el visto bueno.',listos)].filter(Boolean),
    ...toca.length+curso.length+listos.length?[]:[h('div',{clase:'vacio bloque'},h('p',{},'Aún no has enviado ninguna misión. Cuando envíes la primera, sus problemas aparecerán aquí con la respuesta a cada uno.'),h('p',{},h('a',{clase:'boton',href:'#/'},'Elegir una misión')))]);
}

/* ── Rutas ── */
let fresco=true;
const pintar=intenta(async()=>{
  vista?.sale?.();vista=null;
  if(!S.persona)return puerta();
  if(!fresco)await cargar();fresco=false;if(!S.persona)return puerta();
  pintarBarra();const r=(location.hash.split('?')[0]||'#/').slice(2),n=S.catalogo.niveles.find(x=>x.id===r);
  if(r==='seguimiento')seguimiento();else if(r==='coordinacion'&&S.persona.rol==='coordinador')await window.coordinar();else if(n)await mision(n);else portada();
});
addEventListener('hashchange',()=>{if(!location.hash.startsWith('#/'))return;document.querySelectorAll('dialog[open]').forEach(d=>d.dispatchEvent(new Event('cancel',{cancelable:true})));pintar();scrollTo(0,0);});
addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'){if(!document.querySelector('dialog[open]'))vista?.refrescar?.().catch(()=>{});}else vista?.sale?.();});
window.Evaluacion={h,api,intenta,avisar,opciones,campo,tarjeta,cuando,nivel,caja,get S(){return S;},pintar};
cargar().then(pintar).catch(e=>caja.replaceChildren(h('p',{clase:'espera'},e.message)));
})();
