(function(root){
  'use strict';
  // Lanzador de telaraña: el gancho, después de vencer a la Viuda (nido.js). Aquí solo está cómo se ve;
  // su alcance y su velocidad viven en physics.js.
  const name=p=>p?.web?'Telaraña':'Gancho';
  /** Cuerda entre la mano y el techo. Con el lanzador, dos hebras trenzadas, gotas y su mancha de seda arriba. */
  function rope(c,x0,y0,x1,y1,web,time=0){
    const d=Math.hypot(x1-x0,y1-y0);c.save();c.lineCap='round';
    if(!web){c.strokeStyle='#142331';c.lineWidth=4;c.beginPath();c.moveTo(x0,y0);c.lineTo(x1,y1);c.stroke();c.strokeStyle='#a6eef7';c.lineWidth=1.5;c.stroke();c.restore();return;}
    c.translate(x0,y0);c.rotate(Math.atan2(y1-y0,x1-x0));
    c.strokeStyle='rgba(20,20,34,.85)';c.lineWidth=6;c.beginPath();c.moveTo(0,0);c.lineTo(d,0);c.stroke();
    for(const side of [1,-1]){c.strokeStyle=side>0?'#f6f8ff':'#c3cade';c.lineWidth=1.4;c.beginPath();for(let x=0;x<=d;x+=3){const y=Math.sin(x*.34)*2.4*side*Math.min(1,x/10);x?c.lineTo(x,y):c.moveTo(0,0);}c.lineTo(d,0);c.stroke();}
    c.fillStyle='#ffffff';for(let x=9+(time*26)%18;x<d;x+=18)c.fillRect(Math.round(x),-1,2,2);
    c.restore();splat(c,x1,y1,d>12?11:8);
  }
  // Mancha de seda donde se pega: siempre la misma, sin parpadeos.
  function splat(c,x,y,r){
    c.save();c.translate(Math.round(x),Math.round(y));const arms=[];
    for(let i=0;i<9;i++){const a=.12+i*(Math.PI-.24)/8,l=r*(.8+.35*((i*5)%4)/3);arms.push([Math.cos(a)*l*1.35,Math.sin(a)*l*.72]);}
    for(const [style,width] of [['rgba(20,20,34,.8)',3],['#eef1fa',1]]){c.strokeStyle=style;c.lineWidth=width;c.beginPath();for(const [ax,ay] of arms){c.moveTo(0,0);c.lineTo(ax,ay);}for(const k of [.5,.85])arms.forEach(([ax,ay],i)=>i?c.lineTo(ax*k,ay*k):c.moveTo(ax*k,ay*k));c.stroke();}
    c.restore();
  }
  /** Lo que se ve mientras se usa: la cuerda durante el tirón y, ya colgado, la seda que sujeta las dos manos al techo. */
  function hang(c,p,hx=p.x+(p.facing||1)*3,hy=p.y-47){
    const r=p.rope;if(!r||r.mantle)return;
    if(r.length>4){rope(c,hx,hy,r.x,r.y,!!p.web,p.anim);return;}
    if(!p.web)return;
    const x=Math.round(p.x),y=Math.round(r.surface?r.surface.y+(r.surface.thickness||0):r.y),sway=Math.sin((p.anim||0)*3)*1.2,low=Math.max(6,Math.min(16,p.y-44-y));
    splat(c,x,y,15);c.save();c.lineCap='round';
    for(const [tone,width] of [['rgba(20,20,34,.8)',4],['#eef1fa',1.4]]){c.strokeStyle=tone;c.lineWidth=width;c.beginPath();for(const [a,b] of [[-12,-5],[-6,-4],[0,0],[6,4],[12,5]]){c.moveTo(x+a,y+1);c.quadraticCurveTo(x+(a+b)/2+sway,y+low*.45,x+b,y+low);}c.moveTo(x-6,y+low*.55);c.quadraticCurveTo(x,y+low*.8,x+6,y+low*.55);c.stroke();}
    c.fillStyle='#fff';for(let i=0;i<4;i++){const u=((p.anim||0)*.7+i/4)%1;c.fillRect(Math.round(x-8+i*5+sway*u),Math.round(y+u*low),1,2);}
    c.restore();
  }
  const api={name,rope,splat,hang};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ArcadeWebLauncher=api;
})(typeof window!=='undefined'?window:globalThis);
