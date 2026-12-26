/* Coordinación: avance por persona, notas por misión y todos los problemas. */
(function(){
'use strict';
window.coordinar=async function(){
  const {h,api,intenta,avisar,campo,tarjeta,S,caja}=window.Evaluacion,d=await api('GET','coordinacion'),ns=S.catalogo.niveles;
  const corto=n=>/^m\d/.test(n.id)?n.id.slice(1):n.id==='general'?'Menús':n.nombre;
  const de=(p,n)=>d.evaluaciones.find(e=>e.persona===p.id&&e.nivel===n.id);
  const matriz=h('div',{clase:'tabla'},h('table',{},h('thead',{},h('tr',{},h('th',{},'Persona'),ns.map(n=>h('th',{title:n.nombre},corto(n))))),h('tbody',{},
    d.personas.map(p=>h('tr',{},h('th',{scope:'row'},p.nombre),ns.map(n=>{const e=de(p,n);return h('td',{clase:'num'+(e?.estado==='completada'?' listo':e?.avance?' medio':'')},e?e.estado==='completada'?'Enviada':e.avance+' %':'');}))),
    h('tr',{},h('th',{scope:'row'},'Nota media'),ns.map(n=>{const x=d.promedios[n.id];return h('td',{clase:'num',title:x.bajos.map(b=>b.nombre+' '+b.promedio).join(', ')},x.promedio===null?'':x.promedio.toLocaleString('es-CO'));})))));
  const f={nivel:'',estado:'',gravedad:'',persona:''},lista=h('ul',{clase:'problemas'}),cuenta=h('p',{clase:'suave',role:'status'});
  const sel=(k,t,ops)=>campo(t,null,h('select',{onchange:e=>{f[k]=e.target.value;dibuja();}},h('option',{value:''},'Todos'),ops.map(([v,n])=>h('option',{value:v},n))));
  const envia=intenta(async(x,cambio)=>{const r=await api('POST','coordinacion/hallazgos/'+x.id,cambio);Object.assign(x,r,{persona:x.persona});dibuja();avisar('Guardado');});
  function acciones(x){
    const a=[h('label',{clase:'fila'},h('span',{},'Gravedad'),h('select',{onchange:e=>envia(x,{gravedad:e.target.value})},S.catalogo.gravedades.map(g=>h('option',{value:g.id,selected:g.id===x.datos.gravedad},g.nombre))))];
    if(['enviado','reabierto','en_correccion'].includes(x.estado))a.push(h('button',{clase:'boton',type:'button',onclick:()=>{const nota=prompt('¿Por qué no se cambia? Lo verá quien lo reportó.');if(nota)envia(x,{estado:'descartado',nota});}},'No se cambia'));
    if(['descartado','verificado','corregido'].includes(x.estado))a.push(h('button',{clase:'boton',type:'button',onclick:()=>envia(x,{estado:'enviado',nota:prompt('Nota para la corrección (opcional)')||''})},'Devolver a corrección'));
    return a;
  }
  function dibuja(){
    const l=d.hallazgos.filter(x=>(!f.nivel||x.nivel===f.nivel)&&(!f.estado||x.estado===f.estado)&&(!f.gravedad||x.datos.gravedad===f.gravedad)&&(!f.persona||x.persona===f.persona));
    cuenta.textContent=l.length===1?'1 problema':l.length+' problemas';lista.replaceChildren(...l.slice(0,300).map(x=>tarjeta(x,{persona:true,acciones:acciones(x)})));
  }
  const clave=intenta(async p=>{const c=prompt('Clave nueva para '+p.nombre+' (seis caracteres o más)');if(!c)return;await api('POST','coordinacion/personas/'+p.id+'/clave',{clave:c});avisar('Clave cambiada. Dísela a '+p.nombre+'.');});
  caja.replaceChildren(h('h1',{},'Coordinación'),h('p',{clase:'suave'},'Versión publicada del juego: '+(d.version||'sin dato')),
    h('section',{clase:'bloque'},h('h2',{},'Avance del equipo'),matriz),
    h('section',{clase:'bloque'},h('h2',{},'Problemas'),h('div',{clase:'filtros'},sel('nivel','Misión',ns.map(n=>[n.id,n.nombre])),sel('estado','Estado',Object.entries(S.catalogo.estados).filter(([k])=>k!=='borrador')),sel('gravedad','Gravedad',S.catalogo.gravedades.map(g=>[g.id,g.nombre])),sel('persona','Persona',d.personas.map(p=>[p.nombre,p.nombre]))),
      h('div',{clase:'fila'},cuenta,h('a',{clase:'boton',href:'/api/coordinacion/exportar?formato=csv'},'Descargar en Excel (CSV)'),h('a',{clase:'boton',href:'/api/coordinacion/exportar?formato=json'},'Descargar completo (JSON)')),lista),
    h('section',{clase:'bloque'},h('h2',{},'Personas'),h('div',{clase:'tabla'},h('table',{},h('tbody',{},d.personas.map(p=>h('tr',{},h('th',{scope:'row'},p.nombre),h('td',{},p.rol==='coordinador'?'Coordina':'Evalúa'),h('td',{},h('button',{clase:'boton simple',type:'button',onclick:()=>clave(p)},'Cambiar clave')))))))));
  dibuja();
};
})();
