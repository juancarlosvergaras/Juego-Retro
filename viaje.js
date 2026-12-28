(function(root){
  'use strict';
  const common=typeof module!=='undefined'&&module.exports;
  // El viaje a cada misión es su pantalla de carga: Cap sale de la base en jeep, moto, coche, lancha, helicóptero o
  // avión hacia el fondo de la propia misión, con la barra de carga debajo. Sigue rodando lo que tarde la carga y
  // nunca dura menos de MIN segundos. level-loading.js lo pone en marcha.
  const FILES={sky:'assets/worlds/base-cielo.webp',jeep:'assets/sprites/jeep-llegada-v1.png',heli:'assets/sprites/helicoptero-piezas-v1.webp',soldier:'assets/sprites/soldado-v2.png',moto:'assets/sprites/motos-carretera-v3.webp',boat:'assets/sprites/lancha-base-2.webp',jet:'assets/sprites/interceptor-giro.webp',car:'assets/sprites/fuga-coches.png'},art={};
  const NEEDS={jeep:['jeep'],moto:['moto'],car:['car'],boat:['boat','soldier'],heli:['heli','soldier'],jet:['jet']};
  const MIN=3.4,ENTER=1.1,ARRIVE=1,LEAVE=.9;
  // Cómo se va a cada sitio. El fondo de llegada es la imagen de la propia misión.
  const ROUTES={
    m1:['jeep','Vega se queda arriba, contando pisos con la luz apagada.'],m2:['heli','Desde aquí la ciudad parece dormida. No lo está.'],
    m3:['heli','Hay una sombra sobre las nubes que no proyecta ninguna nube.'],m4:['moto','La Autopista 04 empieza donde se acaban las farolas.'],
    m5:['boat','El agua se vuelve negra dos millas antes de la fosa.'],m6:['jeep','Las luces del centro se ven desde la carretera. Todas encendidas.'],
    m7:['jet','Más arriba del azul no hay radio. Vega silba para que oigas algo.'],m8:['heli','Manhattan huele a humo antes de verse.'],
    m9:['boat','El delta está bajando. Los tres barcos ya soltaron amarras.'],m10:['jet','Dos cabinas, un cielo y una lista de nombres.'],
    quimera:['boat','Entras al muelle con el motor en silencio. Se oyen tres golpes.'],fuga:['car','Ese coupé lleva doce minutos de ventaja y una página arrancada.'],
    tren:['jeep','Once y siete de la noche. El andén 13 no sale en el mapa.'],puerto:['boat','Los contenedores tienen luz por dentro.']
  };
  const PAGES={'index.html':'m1','level-two.html':'m2','level-three.html':'m3','level-four.html':'m4','level-five.html':'m5','level-six.html':'m6','level-seven.html':'m7','level-eight.html':'m8','level-nine.html':'m9','level-ten.html':'m10','quimera.html':'quimera','fuga.html':'fuga','tren.html':'tren','puerto.html':'puerto'};
  /** `end` se conoce al terminar la carga: hasta entonces el viaje sigue. */
  function create(id,card){const [by,text]=ROUTES[id];return{id,by,text,age:0,end:Infinity,real:0,shown:0,title:card?.title||'',kicker:(/^m\d/.test(id)?'MISIÓN ':'ESPECIAL ')+String(card?.n||id.slice(1)).padStart(2,'0'),done:false};}
  /** La barra no corre más que el reloj: llena de verdad y como pronto a los MIN segundos. */
  function advance(t,dt){t.age+=dt;const goal=Math.min(t.real,t.age/(MIN-.3));t.shown=Math.max(t.shown,Math.min(1,t.shown+Math.min(goal-t.shown,dt*1.6)));if(t.age>=t.end){t.shown=1;t.done=true;}return t;}
  function finish(t){t.real=1;if(t.end===Infinity)t.end=Math.max(MIN,t.age+LEAVE);return t.end-t.age;}
  // Lo que se ve al llegar: [imagen, desde, hasta] en fracciones de su alto, sin el suelo de la misión.
  const VIEW={m1:['assets/worlds/ciudad-fondo-v2.png',0,.95],m2:['assets/thumbs/mision-02.webp',0,.88],m3:['assets/thumbs/mision-03.webp',0,1],m4:['assets/thumbs/mision-04.webp',0,.54],m5:['assets/worlds/puerto-cielo.webp',0,1],m6:['assets/worlds/mission-06/ciudad.webp',0,1],
    m7:['assets/sprites/planeta-orbita.webp',0,1],m8:['assets/thumbs/mision-08.webp',0,.8],m9:['assets/worlds/delta-de-hierro.webp',0,.66],m10:['assets/worlds/cielo-cenit.webp',0,1],quimera:['assets/worlds/quimera-vista-del-muelle.webp',.12,.66],
    fuga:['assets/worlds/fuga-costa.webp',0,.93],tren:['assets/worlds/tren-paisaje.webp',0,.325],puerto:['assets/worlds/fuga-costa.webp',0,.93]};
  const thumbs={};
  function preview(id){const src=VIEW[id][0];if(!thumbs[src]){const img=thumbs[src]=new root.Image();img.src=src;}return thumbs[src];}
function load(by){for(const kind of ['sky',...NEEDS[by]])if(!art[kind]){const img=new root.Image();img.onload=()=>{art[kind]=img;};img.src=FILES[kind];}}
  function halo(c,x,y,r,color,a){const g=c.createRadialGradient(x,y,1,x,y,r);g.addColorStop(0,'rgba('+color+','+a+')');g.addColorStop(.35,'rgba('+color+','+a*.34+')');g.addColorStop(1,'rgba('+color+',0)');c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);}
  // Quien va a bordo: la misma viñeta de reposo que en las misiones, con los pies en (x, y).
  function cap(c,x,y){const f=root.SOLDIER_V2_FRAMES?.[0]?.[0];if(!art.soldier||!f)return;const k=46/f[3];c.drawImage(art.soldier,f[0],f[1],f[2],f[3],x-f[2]*k/2,y-46,f[2]*k,46);}
  const smooth=u=>{u=Math.max(0,Math.min(1,u));return u*u*(3-2*u);},wrap=(v,n)=>((v%n)+n)%n;
  function speck(c,x,y,r,tone,a){c.fillStyle='rgba('+tone+','+Math.max(0,a).toFixed(3)+')';c.beginPath();c.arc(x,y,r,0,7);c.fill();}
  // Suelo o mar por debajo del horizonte, corriendo hacia la izquierda.
  function road(c,w,h,y,run){
    c.fillStyle='#2c2833';c.fillRect(0,y,w,h-y);c.fillStyle='#46404a';c.fillRect(0,y,w,3);c.fillStyle='#1d1a24';c.fillRect(0,y+3,w,5);
    for(let i=0;i<Math.ceil(w/90)+2;i++){const x=i*90-wrap(run*1.25,90);c.fillStyle='#d8b45c';c.fillRect(x,y+30,48,4);}
    for(let i=0;i<40;i++){const x=wrap(i*137-run*(1+i%3*.12),w+60)-30;c.fillStyle=i%2?'#3a3540':'#221f29';c.fillRect(x,y+12+(i*29)%(h-y-14),10+i%5*6,2);}
    // Postes de la luz que pasan por delante, con su cruceta, sus aisladores y los cables combados: dan la velocidad.
    const poles=[...Array(5).keys()].map(i=>wrap(i*330-run*1.6,1650)-200).sort((p,q)=>p-q);
    c.strokeStyle='#17131d';c.lineWidth=1.4;c.beginPath();for(const [i,x] of poles.entries())if(poles[i+1]-x<340)for(const [dx,dy] of [[-15,-143],[21,-143],[3,-128]]){c.moveTo(x+dx,y+dy);c.quadraticCurveTo(x+165+dx,y+dy+34,poles[i+1]+dx,y+dy);}c.stroke();
    for(const x of poles){
      c.fillStyle='#120f18';c.fillRect(x-1,y-152,9,160);c.fillStyle='#4a3630';c.fillRect(x,y-151,7,158);c.fillStyle='#6d5140';c.fillRect(x,y-151,2,158);c.fillStyle='#2a1f22';c.fillRect(x+5,y-151,2,158);
      c.fillStyle='#38292a';for(let k=0;k<9;k++)c.fillRect(x+2+k*7%4,y-140+k*17,1,7+k%3*3);
      c.fillStyle='#120f18';c.fillRect(x-19,y-141,45,8);c.fillRect(x-9,y-126,25,6);c.fillStyle='#5a4236';c.fillRect(x-18,y-140,43,6);c.fillRect(x-8,y-125,23,4);c.fillStyle='#80604a';c.fillRect(x-18,y-140,43,1);
      c.strokeStyle='#3a2b2c';c.lineWidth=2;c.beginPath();c.moveTo(x+3,y-118);c.lineTo(x-14,y-134);c.moveTo(x+4,y-118);c.lineTo(x+21,y-134);c.stroke();
      for(const dx of [-16,20]){c.fillStyle='#120f18';c.fillRect(x+dx-1,y-147,5,8);c.fillStyle='#8fa6a8';c.fillRect(x+dx,y-146,3,6);c.fillStyle='#d6e4de';c.fillRect(x+dx,y-146,1,5);}
      c.fillStyle='#120f18';c.fillRect(x+7,y-104,12,18);c.fillStyle='#6a6470';c.fillRect(x+8,y-103,10,16);c.fillStyle='#94909a';c.fillRect(x+8,y-103,3,16);
    }
  }
  function sea(c,w,h,y,run,time){
    const g=c.createLinearGradient(0,y,0,h);g.addColorStop(0,'#33406a');g.addColorStop(1,'#131a34');c.fillStyle=g;c.fillRect(0,y,w,h-y);
    for(let r=0;r<9;r++){const yy=y+6+r*r*1.5,k=.5+r*.16;for(let i=0;i<Math.ceil(w/70)+2;i++){const x=wrap(i*70+r*31-run*k,w+90)-45;c.fillStyle=r%2?'rgba(255,190,140,.32)':'rgba(150,180,230,.34)';c.fillRect(Math.round(x),Math.round(yy+Math.sin(time*2+i+r)*1.6),18+r*4,2);}}
  }
  // Una nube se pinta una sola vez, maciza y con su panza en sombra; luego solo se mueve.
  const puffs=[];
  function puff(k){
    if(puffs[k])return puffs[k];const o=root.document.createElement('canvas');o.width=150;o.height=64;const q=o.getContext('2d'),lobes=[[34,42,17],[56,30,22],[84,26,24],[108,36,19],[124,44,13],[70,44,18]];
    for(const [tone,dx,dy,cut] of [['#8a5f7e',0,3,0],['#c08a9a',0,0,1],['#eab7a8',-2,-4,4],['#ffdcc0',-4,-8,9]]){q.fillStyle=tone;for(const [x,y,r] of lobes){if(r-cut<4)continue;q.beginPath();q.arc(x+dx+k*2*((x%3)-1),y+dy,r-cut,0,7);q.fill();}}
    q.clearRect(0,54,150,10);return puffs[k]=o;
  }
  function clouds(c,w,h,run,front){
    c.save();for(let i=0;i<(front?4:8);i++){const k=front?1.9:.4+i%4*.18,s=front?2.6:1+i%3*.5,x=wrap(i*271-run*k,w+460)-230,y=front?h-70-(i*31)%36:h*.3+(i*67)%(h*.5);c.globalAlpha=front?.92:.55+i%3*.12;c.drawImage(puff(i%3),Math.round(x-75*s),Math.round(y-32*s),150*s,64*s);}c.restore();
  }
  function backdrop(c,t,w,h,horizon){
    const u=smooth((t.age-ARRIVE+.5)/1.1),run=t.age*90;
    if(u<1&&art.sky){const k=Math.max(1,horizon/372);c.drawImage(art.sky,Math.round(-run*.5),Math.round(horizon-372*k),1500*k,400*k);c.fillStyle='#3e324a';c.fillRect(0,horizon-2,w,h);}
    if(u<=0)return;
    c.save();c.globalAlpha=u;const [,a,b]=VIEW[t.id],img=preview(t.id),drift=(t.age-ARRIVE)*14;
    if(t.id==='m7'){c.fillStyle='#05060f';c.fillRect(0,0,w,h);if(img.width){const k=(w+200)/img.width;c.drawImage(img,-100-drift*.3,h-img.height*k*.8,img.width*k,img.height*k);}}
    else if(img.width){const sy=img.height*a,sh=img.height*(b-a),k=Math.max((horizon+4)/sh,(w+130)/img.width);c.drawImage(img,0,sy,img.width,sh,Math.round(-drift),Math.round(horizon+4-sh*k),img.width*k,sh*k);}
    const g=c.createLinearGradient(0,horizon*.55,0,horizon+4);g.addColorStop(0,'rgba(18,14,30,0)');g.addColorStop(1,'rgba(18,14,30,.4)');c.fillStyle=g;c.fillRect(0,0,w,horizon+6);c.restore();
  }
  function draw(c,t,w,h){
    const time=t.age,air=t.by==='heli'||t.by==='jet',horizon=air?h:h-92,run=time*(t.by==='jet'?520:t.by==='heli'?210:330);c.imageSmoothingEnabled=false;c.fillStyle='#15121f';c.fillRect(0,0,w,h);
    backdrop(c,t,w,h,horizon);
    const enter=smooth(time/ENTER),leave=smooth((time-t.end+LEAVE)/LEAVE),x=-200+(w*.44+200)*enter+leave*(w*.8),bump=Math.sin(time*19)*.8+Math.sin(time*31)*.5;
    if(t.by==='jeep'||t.by==='moto'){
      road(c,w,h,horizon,run);const y=horizon+34;c.fillStyle='rgba(8,6,14,.5)';c.beginPath();c.ellipse(x,y+2,t.by==='jeep'?104:66,6,0,0,7);c.fill();
      for(let i=0;i<14;i++){const k=wrap(time*1.9+i/14,1);speck(c,x-(t.by==='jeep'?96:62)-k*120,y-4-k*22-(i%3)*4,3+k*11,'176,150,132',.34*(1-k));}
      if(t.by==='jeep'&&art.jeep){const f=root.JEEP_ARRIVAL_FRAMES[Math.floor(time*16)%3];c.save();c.translate(Math.round(x),Math.round(y+bump));c.scale(-1,1);c.drawImage(art.jeep,...f,-112,-126,224,128);c.restore();halo(c,x+112,y-58,60,'255,232,170',.5);}
      else if(art.moto){const f=Math.floor(time*5)%2;c.drawImage(art.moto,f*384,0,384,341,Math.round(x-82),Math.round(y-134+bump),164,146);}
    }else if(t.by==='car'){
      // Desde atrás, persiguiendo: la carretera se abre hacia el horizonte.
      const cx=w*.5,hy=h*.5;c.fillStyle='#2a2632';c.fillRect(0,hy,w,h-hy);c.fillStyle='#3a3541';c.beginPath();c.moveTo(cx-14,hy);c.lineTo(cx+14,hy);c.lineTo(cx+w*.62,h);c.lineTo(cx-w*.62,h);c.fill();
      for(let i=0;i<12;i++){const z=wrap(i/12+time*.9,1)**2.2,yy=hy+(h-hy)*z;c.fillStyle='#e2be66';c.fillRect(cx-2-7*z,yy,4+14*z,3+26*z);for(const s of [-1,1]){c.fillStyle=i%2?'#e8e0d2':'#b63a34';c.fillRect(cx+s*(18+w*.6*z)-6*z,yy,3+16*z,2+12*z);}}
      if(art.car)c.drawImage(art.car,0,0,256,176,Math.round(cx-120+Math.sin(time*1.3)*26),Math.round(h-172+bump-leave*90),240*(1-leave*.4),165*(1-leave*.4));
    }else if(t.by==='boat'){
      sea(c,w,h,horizon,run,time);const y=horizon+48+Math.sin(time*3.1)*4,tilt=-.05+Math.sin(time*3.1+1)*.022;c.save();c.translate(Math.round(x),Math.round(y));c.rotate(tilt);
      if(art.boat){c.drawImage(art.boat,0,0,300,130,-150,-116,300,130);cap(c,-22,-32);c.drawImage(art.boat,300,0,300,130,-150,-116,300,130);}c.restore();
      for(let i=0;i<26;i++){const k=wrap(time*1.6+i/26,1);speck(c,x-128-k*150,y-2-Math.sin(k*3.1)*(16+i%4*5),2+k*7,'226,238,255',.6*(1-k));}
      for(let i=0;i<10;i++){const k=wrap(time*2.4+i/10,1);speck(c,x+92+k*46,y+2-Math.sin(k*3.1)*22,2+k*4,'240,246,255',.7*(1-k));}
    }else if(t.by==='heli'){
      clouds(c,w,h,run,false);if(art.heli)root.ArcadeHelicopter?.draw(c,art.heli,x,h*.5+root.ArcadeHelicopter.sway(time)*3,.86,time,{anchor:[252,105],tilt:.05,door:0,passenger(k){k.save();k.translate(294,176);k.scale(1.12,1.12);cap(k,0,0);k.restore();}});
      // Sobre una ciudad, el banco de nubes se abre antes de llegar.
      const veil=t.id==='m3'?1:1-smooth(time-ARRIVE);if(veil>0){c.save();c.translate(0,(1-veil)*150);clouds(c,w,h,run,true);c.restore();}
    }else{
      const up=t.id==='m7';if(up)for(let i=0;i<60;i++){const k=(i*53%97)/97;c.fillStyle='rgba(255,255,255,'+(.25+.6*k)+')';c.fillRect(wrap(i*179-run*(.2+k),w),(i*83)%h,2+k*14,1+k);}else clouds(c,w,h,run,false);
      const y=h*.52+Math.sin(time*1.6)*9-(up?leave*h*.4:0);if(art.jet){c.save();c.translate(Math.round(x),Math.round(y));c.rotate((up?-.16:-.03)+Math.sin(time*1.1)*.03);
        for(let i=0;i<12;i++)speck(c,-92-i*9,6,11-i*.8,i<4?'255,240,200':'120,200,255',.5-i*.04);c.drawImage(art.jet,6*208,0,208,204,-156,-153,312,306);c.restore();}
      if(!up)clouds(c,w,h,run,true);
    }
    titles(c,t,w,h);
    const black=Math.max(1-time/.4,(time-t.end+.45)/.4);if(black>0){c.fillStyle='rgba(6,5,10,'+Math.min(1,black).toFixed(3)+')';c.fillRect(0,0,w,h);}
  }
  const LETTER='"Cap Dollar",monospace';
  function titles(c,t,w,h){
    const top=Math.round(Math.max(34,h*.08)),low=Math.round(Math.max(70,h*.19)),y=h-low;c.fillStyle='#06050a';c.fillRect(0,0,w,top);c.fillRect(0,y,w,low);c.fillStyle='#57503f';c.fillRect(0,y,w,2);
    c.save();c.textAlign='center';c.textBaseline='alphabetic';
    const write=(text,x,yy,size,tone,bold)=>{c.font=(bold?'bold ':'')+size+'px '+LETTER;c.fillStyle='#0b0912';c.fillText(text,x+Math.max(1,size/12),yy+Math.max(1,size/12));c.fillStyle=tone;c.fillText(text,x,yy);};
    const u=smooth((t.age-.35)/.4);if(u>0){c.globalAlpha=u;write(t.kicker,w/2,top+26,12,'#ffd27a',true);write(t.title.toUpperCase(),w/2,top+54,24,'#fff6e2',true);c.globalAlpha=1;}
    // En pantallas estrechas la frase se parte en dos renglones.
    c.font='12px '+LETTER;const cut=c.measureText(t.text).width>w-30?t.text.lastIndexOf(' ',Math.ceil(t.text.length*.55)):0,lines=cut>0?[t.text.slice(0,cut),t.text.slice(cut+1)]:[t.text];
    c.globalAlpha=smooth(t.age/.5);lines.forEach((l,i)=>write(l,w/2,y+(lines.length>1?15:22)+i*14,12,'#f3e6c6',false));c.globalAlpha=1;
    // La barra: carril hundido, tramos de latón y el tanto por ciento.
    const bw=Math.round(Math.min(420,w*.62)),bx=Math.round((w-bw)/2-16),by=h-26,fill=Math.round((bw-6)*t.shown);
    c.fillStyle='#8b7e62';c.fillRect(bx-2,by-2,bw+4,18);c.fillStyle='#0e0c12';c.fillRect(bx,by,bw,14);c.fillStyle='#241c18';c.fillRect(bx+2,by+2,bw-4,10);
    for(let x=0;x<fill;x+=9){const q=Math.min(8,fill-x);c.fillStyle='#e0a040';c.fillRect(bx+3+x,by+3,q,8);c.fillStyle='#ffd98a';c.fillRect(bx+3+x,by+3,q,2);c.fillStyle='#96601f';c.fillRect(bx+3+x,by+9,q,2);}
    if(t.shown<1){const px=bx+3+(t.age*150%Math.max(1,fill+1));c.fillStyle='rgba(255,246,220,.55)';c.fillRect(px,by+3,3,8);}
    c.textAlign='left';write(Math.round(t.shown*100)+'%',bx+bw+10,by+12,12,'#f0bd5e',true);c.restore();
  }
  /** Lo pone en un lienzo a pantalla completa. Devuelve qué hacer con él. */
  function play(host,id,card){
    const doc=root.document,canvas=doc.createElement('canvas');canvas.className='viaje';canvas.setAttribute('aria-hidden','true');host.prepend(canvas);
    const c=canvas.getContext('2d'),t=create(id,card);let last=0,frame=0;load(t.by);preview(id);
    function loop(now){
      const box=host.getBoundingClientRect(),h=box.width>box.height?400:560,w=Math.round(h*Math.max(.4,box.width/Math.max(1,box.height)));if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
      advance(t,last?Math.min(1,(now-last)/1000):0);last=now;draw(c,t,w,h);if(!t.done)frame=root.requestAnimationFrame(loop);
    }
    frame=root.requestAnimationFrame(loop);
    return{state:t,progress(v){t.real=Math.max(t.real,v);},finish:()=>finish(t),stop(){t.done=true;root.cancelAnimationFrame(frame);canvas.remove();}};
  }
  const here=()=>PAGES[String(root.location?.pathname||'').split('/').pop()||'index.html']||null;
  const api={ROUTES,VIEW,PAGES,NEEDS,FILES,MIN,create,advance,finish,draw,play,here};
  if(common)module.exports=api;else root.ArcadeTravel=api;
})(typeof window!=='undefined'?window:globalThis);
