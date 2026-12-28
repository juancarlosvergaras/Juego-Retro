(function(root){
  'use strict';
  const common=typeof module!=='undefined'&&module.exports;
  // El viaje a cada misión es su pantalla de carga: Cap sale de la base en jeep, moto, coche, lancha, helicóptero o
  // avión hacia el fondo de la propia misión, con la barra de carga debajo. Sigue rodando lo que tarde la carga y
  // nunca dura menos de MIN segundos. level-loading.js lo pone en marcha.
  const FILES={sky:'assets/worlds/base-cielo.webp',jeep:'assets/sprites/jeep-llegada-v1.png',heli:'assets/sprites/helicoptero-piezas-v1.webp',soldier:'assets/sprites/soldado-v2.png',moto:'assets/sprites/motos-carretera-v3.webp',boat:'assets/sprites/lancha-base-3.webp',jet:'assets/sprites/interceptor-giro.webp',car:'assets/sprites/fuga-coches.png'},art={};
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
  // Las imágenes se piden igual en la página que en el hilo del viaje, donde no existe Image.
  function fetchArt(src,done){
    if(root.document){const img=new root.Image();img.decoding='async';img.onload=()=>done(img);img.src=src;return;}
    root.fetch(src).then(r=>r.blob()).then(b=>root.createImageBitmap(b)).then(done).catch(()=>{});
  }
  const sheet=(w,h)=>{if(!root.document)return new root.OffscreenCanvas(w,h);const o=root.document.createElement('canvas');o.width=w;o.height=h;return o;};
  const thumbs={},NONE={width:0,height:0};
  function preview(id){const src=VIEW[id][0];if(!thumbs[src]){thumbs[src]=NONE;fetchArt(src,img=>{thumbs[src]=img;});}return thumbs[src];}
  const asked={};
  function load(by){for(const kind of ['sky',...NEEDS[by]])if(!asked[kind]){asked[kind]=true;fetchArt(FILES[kind],img=>{art[kind]=img;});}}
  function halo(c,x,y,r,color,a){const g=c.createRadialGradient(x,y,1,x,y,r);g.addColorStop(0,'rgba('+color+','+a+')');g.addColorStop(.35,'rgba('+color+','+a*.34+')');g.addColorStop(1,'rgba('+color+',0)');c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);}
  // Quien va a bordo: la misma viñeta de reposo que en las misiones, con los pies en (x, y).
  function cap(c,x,y){const f=root.SOLDIER_V2_FRAMES?.[0]?.[0];if(!art.soldier||!f)return;const k=46/f[3];c.drawImage(art.soldier,f[0],f[1],f[2],f[3],x-f[2]*k/2,y-46,f[2]*k,46);}
  const smooth=u=>{u=Math.max(0,Math.min(1,u));return u*u*(3-2*u);},wrap=(v,n)=>((v%n)+n)%n;
  // Una mota de polvo, humo o espuma: racimo de píxeles enteros con su luz arriba, no una bola.
  function speck(c,x,y,r,tone,a){
    if(a<=0)return;const s=Math.max(1,Math.round(r)),X=Math.round(x),Y=Math.round(y),k=Math.abs(Math.round(x*.7+r*5))%3;c.fillStyle='rgba('+tone+','+a.toFixed(3)+')';
    if(s<3){c.fillRect(X,Y,s,s);return;}
    c.fillRect(X-s,Y-Math.round(s*.4),s*2,Math.round(s*.9));c.fillRect(X-Math.round(s*(.7-k*.2)),Y-Math.round(s*.85),Math.round(s*1.1),Math.round(s*.5));c.fillRect(X-Math.round(s*.6),Y+Math.round(s*.5),Math.round(s*(1+k*.25)),Math.round(s*.4));
  }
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
    for(let r=0;r<9;r++){const yy=y+6+r*r*1.5,k=.5+r*.16;for(let i=0;i<Math.ceil(w/70)+2;i++){const x=wrap(i*70+r*31+(i*53+r*97)%61-run*k,w+90)-45;c.fillStyle=r%2?'rgba(255,190,140,.32)':'rgba(150,180,230,.34)';c.fillRect(Math.round(x),Math.round(yy+Math.sin(time*2+i+r)*1.6),10+r*4+(i*29+r*17)%19,2);}}
  }
  // Una nube se pinta una sola vez, maciza y con su panza en sombra; luego solo se mueve.
  const puffs=[];
  function puff(k){
    if(puffs[k])return puffs[k];const W=150,H=64,o=sheet(W,H),q=o.getContext('2d'),px=q.createImageData(W,H),lobes=[],rnd=n=>{const v=Math.sin(n*127.1+k*311.7)*43758.5453;return v-Math.floor(v);};
    // Cúmulo: una base ancha, torres en medio y borlas pequeñas en el borde; cada píxel toma su luz del relieve.
    for(let i=0;i<30;i++){const u=rnd(i),big=i<9,arch=Math.sin(Math.PI*Math.min(1,Math.max(0,u*1.06-.03)));lobes.push([12+u*126,50-arch*(big?18:30)*(.45+rnd(i+50)*.6),(big?12:5)+rnd(i+90)*(big?9:6)]);}
    const high=new Float32Array(W*H);
    for(let y=0;y<H;y++)for(let x=0;x<W;x++){let v=0;for(const [a,b,r] of lobes){const d=r*r-(x-a)**2-(y-b)**2;if(d>0)v=Math.max(v,Math.sqrt(d)+r*.35);}const flatEnd=y>50?Math.max(0,1-(y-50)/(5+4*rnd(Math.floor(x/7)))):1;high[y*W+x]=v*flatEnd;}
    const tones=[[122,84,122],[164,112,138],[206,146,148],[236,184,164],[250,214,184],[255,236,208]];
    for(let y=1;y<H-1;y++)for(let x=1;x<W-1;x++){const i=y*W+x,v=high[i];if(v<1.5)continue;const gx=high[i+1]-high[i-1],gy=high[i+W]-high[i-W],up=(gx*.35+gy)*.2,lift=1-y/H,n=(rnd(x*3+y*157)-.5)*.32,l=Math.max(0,Math.min(5,Math.floor(1.1+lift*2.7+Math.max(-1.6,Math.min(1.8,up))+n)));const t=tones[l],at=i*4;px.data[at]=t[0];px.data[at+1]=t[1];px.data[at+2]=t[2];px.data[at+3]=255;}
    q.putImageData(px,0,0);return puffs[k]=o;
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
  // Alto de la franja de abajo, con la frase y la barra. La escena termina donde empieza ella: nada se apoya detrás.
  const strip=h=>Math.round(Math.max(70,h*.19));
  function draw(c,t,w,full){
    const h=full-strip(full),time=t.age,air=t.by==='heli'||t.by==='jet',horizon=air?h:h-64,run=time*(t.by==='jet'?520:t.by==='heli'?210:330);c.imageSmoothingEnabled=false;c.fillStyle='#15121f';c.fillRect(0,0,w,full);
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
      if(art.boat){
        // La hoja viene al doble; suavizar aquí evita que el cabeceo deje escalones en la borda. Cap pisa la cubierta y la borda le tapa las botas.
        c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';c.drawImage(art.boat,0,0,640,340,-160,-148,320,170);
        c.imageSmoothingEnabled=false;cap(c,-39,-14);
        c.imageSmoothingEnabled=true;c.drawImage(art.boat,640,0,640,340,-160,-148,320,170);c.imageSmoothingEnabled=false;
      }
      c.restore();
      // Espuma: el bigote de proa se abre hacia atrás, la estela queda a popa y una franja blanca lame la línea de flotación.
      for(let i=0;i<30;i++){const k=wrap(time*1.5+i/30,1),q=(i*7%5)/5;speck(c,x-152-k*(110+q*70),y+3-Math.sin(k*3.1)*(5+q*13),2+(1-k)*3.4,i%3?'214,228,248':'246,250,255',.62*(1-k));}
      for(let i=0;i<16;i++){const k=wrap(time*2.1+i/16,1),q=(i*5%4)/4;speck(c,x+118-k*(64+q*40),y+4-Math.sin(k*3.1)*(4+q*10),1.6+(1-k)*3,'240,246,255',.75*(1-k));}
      for(let q=-148;q<146;q+=2){const n=Math.sin(q*.21+time*6)*.6+Math.sin(q*.083-time*4.3)*.8+Math.sin(q*.6+time*11)*.4,hgt=Math.max(1,Math.round(2.2+n)),cy=y+5-(q>92?(q-92)*.05:0);c.fillStyle='rgba(228,237,250,'+(.62+n*.14).toFixed(2)+')';c.fillRect(Math.round(x+q),Math.round(cy-hgt/2),2,hgt);}
    }else if(t.by==='heli'){
      clouds(c,w,h,run,false);if(art.heli)root.ArcadeHelicopter?.draw(c,art.heli,x,h*.62+root.ArcadeHelicopter.sway(time)*3,.86,time,{anchor:[252,105],tilt:.05,door:0,passenger(k){k.save();k.translate(294,176);k.scale(1.12,1.12);cap(k,0,0);k.restore();}});
      // Sobre una ciudad, el banco de nubes se abre antes de llegar.
      const veil=t.id==='m3'?1:1-smooth(time-ARRIVE);if(veil>0){c.save();c.translate(0,(1-veil)*150);clouds(c,w,h,run,true);c.restore();}
    }else{
      const up=t.id==='m7';if(up)for(let i=0;i<60;i++){const k=(i*53%97)/97;c.fillStyle='rgba(255,255,255,'+(.25+.6*k)+')';c.fillRect(wrap(i*179-run*(.2+k),w),(i*83)%h,2+k*14,1+k);}else clouds(c,w,h,run,false);
      const y=h*.52+Math.sin(time*1.6)*9-(up?leave*h*.4:0);if(art.jet){c.save();c.translate(Math.round(x),Math.round(y));c.rotate((up?-.16:-.03)+Math.sin(time*1.1)*.03);
        for(let i=0;i<12;i++)speck(c,-92-i*9,6,11-i*.8,i<4?'255,240,200':'120,200,255',.5-i*.04);c.drawImage(art.jet,6*208,0,208,204,-156,-153,312,306);c.restore();}
      if(!up)clouds(c,w,h,run,true);
    }
    titles(c,t,w,full);
    const black=Math.max(1-time/.4,(time-t.end+.45)/.4);if(black>0){c.fillStyle='rgba(6,5,10,'+Math.min(1,black).toFixed(3)+')';c.fillRect(0,0,w,full);}
  }
  const LETTER='"Cap Dollar",monospace';
  function titles(c,t,w,h){
    const top=Math.round(Math.max(34,h*.08)),low=strip(h),y=h-low;c.fillStyle='#06050a';c.fillRect(0,0,w,top);c.fillRect(0,y,w,low);c.fillStyle='#57503f';c.fillRect(0,y,w,2);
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
  const fit=(w,h)=>{const high=w>h?400:560;return[Math.round(high*Math.max(.4,w/Math.max(1,h))),high];};
  /** Bucle del viaje sobre un lienzo cualquiera, de la página o del hilo aparte. `size()` da su tamaño en pantalla. */
  function run(canvas,t,size){
    // En el hilo aparte se pinta sin la tarjeta gráfica, que durante la carga está ocupada con los dibujos de la misión.
    const c=canvas.getContext('2d',root.document?undefined:{willReadFrequently:true}),clock=()=>root.performance.now();let last=0,frame=0;load(t.by);preview(t.id);
    const next=f=>root.requestAnimationFrame?root.requestAnimationFrame(f):root.setTimeout(()=>f(clock()),16),drop=id=>root.cancelAnimationFrame?root.cancelAnimationFrame(id):root.clearTimeout(id);
    function loop(){const now=clock(),[w,h]=fit(...size());if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}if(last){t.frames=(t.frames||0)+1;t.worst=Math.max(t.worst||0,now-last);}advance(t,last?Math.min(1,(now-last)/1000):0);if(!last)t.onfirst?.();last=now;draw(c,t,w,h);if(!t.done)frame=next(loop);}
    frame=next(loop);return()=>{t.done=true;drop(frame);};
  }
  // El hilo aparte: mientras la misión descifra y recorta sus dibujos, el viaje sigue rodando sin un solo tirón.
  function attend(){
    let t=null,box=[1,1],ready=Promise.resolve(),canvas=null;const had=new Set(),bring=list=>{for(const url of list)if(!had.has(url))try{root.importScripts(url);had.add(url);}catch{}};
    root.onmessage=({data:m})=>{
      if(m.type==='warm'){
        // Reservar el lienzo ahora: con la tarjeta gráfica ocupada en la misión, el primer cuadro tardaría casi un segundo.
        canvas=m.canvas;[canvas.width,canvas.height]=fit(...m.box);const c=canvas.getContext('2d',{willReadFrequently:true});c.fillStyle='#06050a';c.fillRect(0,0,canvas.width,canvas.height);
        bring(m.scripts);
        if(m.font&&root.FontFace)ready=Promise.race([Promise.all(m.font.map(f=>new root.FontFace('Cap Dollar',f.src,{weight:f.weight}).load().then(face=>root.fonts.add(face)))).catch(()=>{}),new Promise(done=>root.setTimeout(done,150))]);
        if(m.id){load(ROUTES[m.id][0]);preview(m.id);}
      }else if(m.type==='go'){
        // El reloj cuenta desde que se pidió, aunque el hilo haya tardado en despertar.
        // Al despertar, la página aún no había llegado a todos los guiones de dibujo: aquí entran los que falten.
        bring(m.scripts);box=m.box;t=create(m.id,m.card);t.onfirst=()=>root.postMessage({first:Date.now()-m.born});t.age=Math.max(0,Math.min(1.2,(Date.now()-m.born)/1000));ready.then(()=>run(canvas,t,()=>box));
      }else if(m.type==='box')box=m.box;else if(t&&m.type==='progress')t.real=Math.max(t.real,m.value);else if(t&&m.type==='finish'){t.real=1;t.end=Math.max(t.age+.5,t.age+m.left);root.postMessage({frames:t.frames,worst:Math.round(t.worst)});}
    };
  }
  // Direcciones reales de los guiones que el hilo necesita: al publicar, los nombres llevan una huella.
  const scriptOf=name=>[...root.document.scripts].map(q=>q.src).find(src=>new RegExp('/'+name+'(\\.[0-9a-f]+)?\\.js').test(src));
  const atlases=()=>['jeep-atlas','helicopter-atlas','soldier-v2-atlas'].map(scriptOf).filter(Boolean);
  function letter(){const out=[];for(const sheet of root.document.styleSheets){let rules=[];try{rules=sheet.cssRules;}catch{}for(const q of rules)if(q.type===5&&/Cap Dollar/.test(q.style.fontFamily||q.cssText)){const src=/url\([^)]+\)/.exec(q.cssText)?.[0];if(src)out.push({src,weight:q.style.fontWeight||'400'});}}return out;}
  // El hilo se despierta al abrir la página, con la letra y los dibujos del viaje ya pedidos: cuando empieza la carga ya está listo.
  let helper=null;
  function slate(){const canvas=root.document.createElement('canvas');canvas.className='viaje';canvas.setAttribute('aria-hidden','true');return canvas;}
  function warm(){
    if(helper)return helper;if(!root.Worker||!root.OffscreenCanvas)return null;
    const canvas=slate();if(!canvas.transferControlToOffscreen)return null;
    try{
      helper=new root.Worker(scriptOf('viaje'));helper.canvas=canvas;const off=canvas.transferControlToOffscreen();
      helper.postMessage({type:'warm',canvas:off,box:[root.innerWidth,root.innerHeight],id:here(),font:letter(),scripts:atlases()},[off]);
    }catch{helper=null;}
    return helper;
  }
  /** Lo pone en un lienzo a pantalla completa. Devuelve qué hacer con él. */
  function play(host,id,card){
    const worker=warm(),canvas=worker?.canvas||slate();host.prepend(canvas);helper=null;
    const t=create(id,card),size=()=>{const q=host.getBoundingClientRect();return[q.width,q.height];},born=root.performance.now();
    if(worker)try{
      const measure=()=>worker.postMessage({type:'box',box:size()});
      worker.postMessage({type:'go',id,card:card&&{title:card.title,n:card.n},scripts:atlases(),box:size(),born:Date.now()});
      worker.onmessage=e=>{api.pace={...api.pace,...e.data};};root.addEventListener('resize',measure);
      return{state:t,progress(value){worker.postMessage({type:'progress',value});},
        finish(){t.age=(root.performance.now()-born)/1000;const left=finish(t);worker.postMessage({type:'finish',left});return left;},
        stop(){root.removeEventListener('resize',measure);worker.terminate();canvas.remove();}};
    }catch{/* sin hilo aparte, el viaje se dibuja en la página */}
    const plain=canvas.cloneNode();canvas.replaceWith(plain);const halt=run(plain,t,size);
    return{state:t,progress(v){t.real=Math.max(t.real,v);},finish:()=>finish(t),stop(){halt();plain.remove();}};
  }
  const here=()=>PAGES[String(root.location?.pathname||'').split('/').pop()||'index.html']||null;
  const api={ROUTES,VIEW,PAGES,NEEDS,FILES,MIN,create,advance,finish,draw,play,here};
  if(common)module.exports=api;else if(!root.document&&root.importScripts){root.window=root;attend();}else{root.ArcadeTravel=api;if(here()&&root.document.getElementById('level-loading'))warm();}
})(typeof window!=='undefined'?window:globalThis);
