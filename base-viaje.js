(function(root){
  'use strict';
  // El viaje a cada misión: Cap sale de la base en jeep, moto, coche, lancha, helicóptero o avión y llega
  // al fondo de la propia misión. Siempre la misma duración y siempre se puede saltar.
  const B=root.ArcadeBase,R=root.ArcadeBaseRenderer,FILES={moto:'assets/sprites/motos-carretera-v3.webp',boat:'assets/sprites/lancha-base-2.webp',jet:'assets/sprites/interceptor-giro.webp',car:'assets/sprites/fuga-coches.png'},art={};
  // Lo que se ve al llegar: [imagen, desde, hasta] en fracciones de su alto, sin el suelo de la misión.
  const VIEW={m1:['assets/worlds/ciudad-fondo-v2.png',0,.95],m2:['assets/thumbs/mision-02.webp',0,.88],m3:['assets/thumbs/mision-03.webp',0,1],m4:['assets/thumbs/mision-04.webp',0,.54],m5:['assets/worlds/puerto-cielo.webp',0,1],m6:['assets/worlds/mission-06/ciudad.webp',0,1],
    m7:['assets/sprites/planeta-orbita.webp',0,1],m8:['assets/thumbs/mision-08.webp',0,.8],m9:['assets/worlds/delta-de-hierro.webp',0,.66],m10:['assets/worlds/cielo-cenit.webp',0,1],quimera:['assets/worlds/quimera-vista-del-muelle.webp',.12,.66],
    fuga:['assets/worlds/fuga-costa.webp',0,.93],tren:['assets/worlds/tren-paisaje.webp',0,.325],puerto:['assets/worlds/fuga-costa.webp',0,.93]};
  const preview=id=>R.thumb(VIEW[id][0]);
  function load(kind){const src=FILES[kind];if(!src||art[kind])return Promise.resolve();return new Promise(done=>{const img=new root.Image();img.onload=()=>{art[kind]=img;done();};img.onerror=done;img.src=src;});}
  const smooth=u=>{u=Math.max(0,Math.min(1,u));return u*u*(3-2*u);},wrap=(v,n)=>((v%n)+n)%n;
  function speck(c,x,y,r,tone,a){c.fillStyle='rgba('+tone+','+Math.max(0,a).toFixed(3)+')';c.beginPath();c.arc(x,y,r,0,7);c.fill();}
  // Suelo o mar por debajo del horizonte, corriendo hacia la izquierda.
  function road(c,w,h,y,run){
    c.fillStyle='#2c2833';c.fillRect(0,y,w,h-y);c.fillStyle='#46404a';c.fillRect(0,y,w,3);c.fillStyle='#1d1a24';c.fillRect(0,y+3,w,5);
    for(let i=0;i<Math.ceil(w/90)+2;i++){const x=i*90-wrap(run*1.25,90);c.fillStyle='#d8b45c';c.fillRect(x,y+30,48,4);}
    for(let i=0;i<40;i++){const x=wrap(i*137-run*(1+i%3*.12),w+60)-30;c.fillStyle=i%2?'#3a3540':'#221f29';c.fillRect(x,y+12+(i*29)%(h-y-14),10+i%5*6,2);}
    // Postes que pasan por delante: dan la velocidad.
    for(let i=0;i<4;i++){const x=wrap(i*330-run*1.6,1320)-60;c.fillStyle='#14121b';c.fillRect(x,y-150,7,156);c.fillRect(x-16,y-150,40,5);}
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
    const u=smooth((t.age-B.ARRIVE+.5)/1.1),run=t.age*90;
    if(u<1){const k=Math.max(1,horizon/372);c.drawImage(R.images.sky,Math.round(-run*.5),Math.round(horizon-372*k),1500*k,400*k);c.fillStyle='#3e324a';c.fillRect(0,horizon-2,w,h);}
    if(u<=0)return;
    c.save();c.globalAlpha=u;const [,a,b]=VIEW[t.id],img=preview(t.id),drift=(t.age-B.ARRIVE)*14;
    if(t.id==='m7'){c.fillStyle='#05060f';c.fillRect(0,0,w,h);if(img.width){const k=(w+200)/img.width;c.drawImage(img,-100-drift*.3,h-img.height*k*.8,img.width*k,img.height*k);}}
    else if(img.width){const sy=img.height*a,sh=img.height*(b-a),k=Math.max((horizon+4)/sh,(w+130)/img.width);c.drawImage(img,0,sy,img.width,sh,Math.round(-drift),Math.round(horizon+4-sh*k),img.width*k,sh*k);}
    const g=c.createLinearGradient(0,horizon*.55,0,horizon+4);g.addColorStop(0,'rgba(18,14,30,0)');g.addColorStop(1,'rgba(18,14,30,.4)');c.fillStyle=g;c.fillRect(0,0,w,horizon+6);c.restore();
  }
  function draw(c,t,w,h,cap){
    const time=t.age,air=t.by==='heli'||t.by==='jet',horizon=air?h:h-92,run=time*(t.by==='jet'?520:t.by==='heli'?210:330);c.imageSmoothingEnabled=false;c.fillStyle='#15121f';c.fillRect(0,0,w,h);
    backdrop(c,t,w,h,horizon);
    const enter=smooth(time/1.5),leave=smooth((time-B.TRAVEL+1.5)/1.5),x=-200+(w*.44+200)*enter+leave*(w*.8),bump=Math.sin(time*19)*.8+Math.sin(time*31)*.5;
    if(t.by==='jeep'||t.by==='moto'){
      road(c,w,h,horizon,run);const y=horizon+34;c.fillStyle='rgba(8,6,14,.5)';c.beginPath();c.ellipse(x,y+2,t.by==='jeep'?104:66,6,0,0,7);c.fill();
      for(let i=0;i<14;i++){const k=wrap(time*1.9+i/14,1);speck(c,x-(t.by==='jeep'?96:62)-k*120,y-4-k*22-(i%3)*4,3+k*11,'176,150,132',.34*(1-k));}
      if(t.by==='jeep'){const f=root.JEEP_ARRIVAL_FRAMES[Math.floor(time*16)%3];c.save();c.translate(Math.round(x),Math.round(y+bump));c.scale(-1,1);c.drawImage(R.images.jeep,...f,-112,-126,224,128);c.restore();R.halo(c,x+112,y-58,60,'255,232,170',.5);}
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
      clouds(c,w,h,run,false);root.ArcadeHelicopter.draw(c,R.images.heli,x,h*.5+root.ArcadeHelicopter.sway(time)*3,.86,time,{anchor:[252,105],tilt:.05,door:0,passenger(k){k.save();k.translate(294,176);k.scale(1.12,1.12);cap(k,0,0);k.restore();}});
      // Sobre una ciudad, el banco de nubes se abre antes de llegar.
      const veil=t.id==='m3'?1:1-smooth(time-B.ARRIVE);if(veil>0){c.save();c.translate(0,(1-veil)*150);clouds(c,w,h,run,true);c.restore();}
    }else{
      const up=t.id==='m7';if(up)for(let i=0;i<60;i++){const k=(i*53%97)/97;c.fillStyle='rgba(255,255,255,'+(.25+.6*k)+')';c.fillRect(wrap(i*179-run*(.2+k),w),(i*83)%h,2+k*14,1+k);}else clouds(c,w,h,run,false);
      const y=h*.52+Math.sin(time*1.6)*9-(up?leave*h*.4:0);if(art.jet){c.save();c.translate(Math.round(x),Math.round(y));c.rotate((up?-.16:-.03)+Math.sin(time*1.1)*.03);
        for(let i=0;i<12;i++)speck(c,-92-i*9,6,11-i*.8,i<4?'255,240,200':'120,200,255',.5-i*.04);c.drawImage(art.jet,6*208,0,208,204,-156,-153,312,306);c.restore();}
      if(!up)clouds(c,w,h,run,true);
    }
    titles(c,t,w,h);
    const black=Math.max(1-time/.5,(time-B.TRAVEL+.7)/.6);if(black>0){c.fillStyle='rgba(6,5,10,'+Math.min(1,black).toFixed(3)+')';c.fillRect(0,0,w,h);}
  }
  function titles(c,t,w,h){
    const bar=Math.round(Math.max(42,h*.1)*smooth(t.age/.7));c.fillStyle='#06050a';c.fillRect(0,0,w,bar);c.fillRect(0,h-bar,w,bar);
    const u=smooth((t.age-B.ARRIVE)/.6)*(1-smooth((t.age-B.TRAVEL+1)/.5));c.save();c.textAlign='center';
    if(u>0){c.globalAlpha=u;c.font='bold 15px monospace';c.fillStyle='#0b0912';for(const [dx,dy] of [[1,1],[-1,1],[1,-1],[-1,-1],[0,2]])c.fillText(t.kicker,w/2+dx,bar+44+dy);c.fillStyle='#ffd27a';c.fillText(t.kicker,w/2,bar+44);c.font='bold 34px "Arial Narrow",Impact,sans-serif';c.fillStyle='#0b0912';c.fillText(t.title.toUpperCase(),w/2+2,bar+80);c.fillStyle='#fff6e2';c.fillText(t.title.toUpperCase(),w/2,bar+78);}
    const shown=t.text.slice(0,Math.max(0,Math.floor((t.age-.7)*34)));c.globalAlpha=1;c.font='15px monospace';c.fillStyle='#f3ead6';if(shown){
      // En pantallas estrechas la frase se parte en dos renglones.
      const cut=c.measureText(t.text).width>w-36?t.text.lastIndexOf(' ',Math.ceil(t.text.length*.55)):0,lines=cut>0?[shown.slice(0,cut),shown.slice(cut+1)]:[shown];lines.forEach((l,i)=>c.fillText(l,w/2,h-bar/2+5+(i-(lines.length-1)/2)*18));}c.restore();
  }
  root.ArcadeBaseTravel={VIEW,preview,load,draw};
})(typeof window!=='undefined'?window:globalThis);
