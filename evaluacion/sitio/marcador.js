/* Marcar una captura: círculo, flecha o trazo libre sobre la imagen. Devuelve un PNG. */
(function(){
'use strict';
const HERRAMIENTAS=[['circulo','Círculo'],['flecha','Flecha'],['trazo','Trazo libre']];
function pintar(c,g,s){
  const [a,z]=[g.puntos[0],g.puntos[g.puntos.length-1]];
  const linea=()=>{c.beginPath();
    if(g.tipo==='circulo')c.ellipse((a.x+z.x)/2,(a.y+z.y)/2,Math.max(2,Math.abs(z.x-a.x)/2),Math.max(2,Math.abs(z.y-a.y)/2),0,0,7);
    else if(g.tipo==='flecha'){const n=Math.atan2(z.y-a.y,z.x-a.x),l=s*5;c.moveTo(a.x,a.y);c.lineTo(z.x,z.y);for(const d of [2.6,-2.6]){c.moveTo(z.x,z.y);c.lineTo(z.x+Math.cos(n+d)*l,z.y+Math.sin(n+d)*l);}}
    else g.puntos.forEach((p,i)=>i?c.lineTo(p.x,p.y):c.moveTo(p.x,p.y));
    c.stroke();};
  c.lineJoin=c.lineCap='round';c.strokeStyle='#0b141b';c.lineWidth=s*2;linea();c.strokeStyle='#ff5a3c';c.lineWidth=s;linea();
}
window.marcar=function(url){
  return new Promise((listo,mal)=>{
    const img=new Image();
    img.onerror=()=>mal(new Error('No se pudo abrir la captura.'));
    img.onload=()=>{
      const d=document.createElement('dialog');d.className='imagen';d.setAttribute('aria-label','Marcar la captura');
      d.innerHTML='<div class="tope"><h2>Señala el problema</h2><button type="button" class="boton simple" data-cerrar>Cancelar</button></div><div class="lienzo"><canvas></canvas></div><div class="pie"><div class="opciones"></div><button type="button" class="boton" data-atras>Deshacer</button><button type="button" class="boton fuerte" data-listo>Usar esta imagen</button></div>';
      const v=d.querySelector('canvas'),c=v.getContext('2d'),gestos=[];let modo='circulo',ahora=null;
      v.width=img.naturalWidth;v.height=img.naturalHeight;
      const grueso=Math.max(3,Math.round(v.width/260));
      const dibuja=()=>{c.drawImage(img,0,0);for(const g of gestos)pintar(c,g,grueso);if(ahora)pintar(c,ahora,grueso);};
      const donde=e=>{const r=v.getBoundingClientRect();return{x:(e.clientX-r.left)/r.width*v.width,y:(e.clientY-r.top)/r.height*v.height};};
      for(const [id,nombre] of HERRAMIENTAS){const l=document.createElement('label'),i=document.createElement('input'),s=document.createElement('span');i.type='radio';i.name='herramienta';i.checked=id===modo;i.onchange=()=>modo=id;s.textContent=nombre;l.append(i,s);d.querySelector('.opciones').append(l);}
      v.onpointerdown=e=>{e.preventDefault();v.setPointerCapture(e.pointerId);ahora={tipo:modo,puntos:[donde(e)]};};
      v.onpointermove=e=>{if(!ahora)return;ahora.puntos.push(donde(e));dibuja();};
      v.onpointerup=v.onpointercancel=()=>{if(ahora&&ahora.puntos.length>1)gestos.push(ahora);ahora=null;dibuja();};
      const fin=b=>{d.close();d.remove();listo(b);};
      d.querySelector('[data-cerrar]').onclick=()=>fin(null);d.oncancel=e=>{e.preventDefault();fin(null);};
      d.querySelector('[data-atras]').onclick=()=>{gestos.pop();dibuja();};
      d.querySelector('[data-listo]').onclick=()=>{if(!gestos.length)return fin(null);v.toBlob(fin,'image/png');};
      document.body.append(d);dibuja();d.showModal();
    };
    img.src=url;
  });
};
})();
