(function(root){
  'use strict';
  // Salida de la misión 03, en la misma cubierta y sin cortes: la nave empieza a
  // reventar, Vega baja hasta la proa, el cazador corre y salta a la cabina, y el
  // portaaviones se hunde bajo ellos. Guion puro (edad → posiciones) y dibujo aparte.
  // Las medidas del helicóptero son las de la salida de la misión 02.
  const DURATION=8.2,GROUND=620,PICK=7600,DOOR=56,HELI=.62,RUN=[2.15,3.15],BOARD=3.65,FALL=4.2;
  const clamp=u=>Math.max(0,Math.min(1,u)),ease=u=>{u=clamp(u);return u*u*(3-2*u);};
  const hash=n=>{const s=Math.sin(n*127.1+311.7)*43758.5453;return s-Math.floor(s);};
  function script(age,startX=7470){
    const hover={x:PICK+DOOR,y:GROUND-27},down=ease((age-.25)/2.3),away=ease((age-5.9)/2.7);
    // La nave cede: primero despacio, después a plomo. El helicóptero ya no baja con ella.
    const u=Math.max(0,age-FALL),sink=u*u*10.5,list=.055*ease(u/3.6);
    const heli={x:hover.x-600*(1-down)+away*300,y:hover.y-350*(1-down)-46*ease((age-FALL)/2)-away*170+Math.sin(age*2.1)*1.6,tilt:-(1-down)*Math.min(1,down*5)*.1+away*(1-away*.4)*.13};
    const run=clamp((age-RUN[0])/(RUN[1]-RUN[0])),dx=PICK-startX,moving=run>0&&run<1&&Math.abs(dx)>4;
    const hop=clamp((age-RUN[1])/(BOARD-RUN[1])),hidden=age>=BOARD;
    const sill=hover.y+3+Math.sin(age*2.1)*1.6;
    const player={x:startX+dx*run,y:GROUND+(sill-GROUND)*ease(hop)-Math.sin(hop*Math.PI)*10,vx:moving?dx/(RUN[1]-RUN[0]):0,
      facing:moving&&dx<0?-1:1,grounded:hop===0,hidden,hop};
    return{heli,cabin:{x:heli.x-DOOR,y:heli.y+3},player,sink,list,pick:PICK,dusk:ease(age/6),light:down*(1-ease((age-FALL)/.8)),done:age>=DURATION,loud:.12+.3*down*(1-away*.7)};
  }
  // Estallidos en cadena por la cubierta: cada uno con su sitio, su instante y su tamaño.
  const BLASTS=Array.from({length:22},(_,i)=>({at:.35+i*.36,x:6900+hash(i)*860,y:GROUND-6-hash(i+40)*46,life:.7+hash(i+9)*.3}));
  function fires(age){return[7015,7250,7395,7725].filter((_,i)=>age>.6+i*.9);}
  // Avisa una vez de cada estallido entre dos instantes, para el sonido y el temblor.
  function blasts(from,to){return BLASTS.filter(b=>b.at>from&&b.at<=to);}
  // El hundimiento se aplica a todo lo que pertenece a la nave.
  function shipTransform(c,age){const s=script(age);if(s.sink<=0)return;c.translate(PICK,GROUND+s.sink);c.rotate(s.list);c.translate(-PICK,-GROUND);}
  function drawDeck(c,age,time){
    const Fire=root.ArcadeAirMecha;if(!Fire)return;
    for(const [i,x] of fires(age).entries()){Fire.smoke(c,x,GROUND-14,time,i*5+2,.9);Fire.flame(c,x,GROUND+2,1.5,time,i*17+3);}
    for(const [i,b] of BLASTS.entries())if(age>b.at&&age<b.at+b.life)Fire.blast(c,b.x,b.y,(age-b.at)/b.life,i+4);
  }
  function drawHeli(c,age,image,time,passenger){
    const s=script(age),h=s.heli;if(!image||!root.ArcadeRescueHelicopter)return;
    c.save();c.imageSmoothingEnabled=false;
    if(s.light>.02)for(let i=0;i<16;i++){const u=(time*1.3+i/16)%1,side=i%2?1:-1;c.fillStyle='rgba(196,206,208,'+((1-u)*.45*s.light).toFixed(3)+')';c.fillRect(Math.round(h.x-40+side*(30+u*150)),Math.round(GROUND-3-u*14),u>.5?6:4,2);}
    if(s.light>.3){c.fillStyle='rgba(8,12,16,'+(.4*s.light).toFixed(3)+')';c.fillRect(Math.round(h.x-150),GROUND-2,230,3);}
    c.translate(Math.round(s.cabin.x),Math.round(s.cabin.y));c.rotate(h.tilt);
    root.ArcadeRescueHelicopter.draw(c,image,0,0,504*HELI,time,s.player.hidden?passenger:null);
    c.restore();
  }
  // Sobre la escena ya iluminada: cae la tarde del epílogo y entran las bandas de cine.
  function overlay(c,age,w,h){
    const s=script(age),bars=Math.round(h*.085*ease(age/.6));
    const sky=c.createLinearGradient(0,0,0,h);sky.addColorStop(0,'rgba(196,96,84,'+(.2*s.dusk).toFixed(3)+')');sky.addColorStop(.7,'rgba(255,176,112,'+(.2*s.dusk).toFixed(3)+')');sky.addColorStop(1,'rgba(255,176,112,0)');
    c.save();c.globalCompositeOperation='screen';c.fillStyle=sky;c.fillRect(0,0,w,h);c.restore();
    root.ArcadePixelCinema?.finish(c);
    c.fillStyle='#05080d';c.fillRect(0,0,w,bars);c.fillRect(0,h-bars,w,bars);
    if(age<DURATION-1&&bars>10){c.fillStyle='#9fb4c4';c.font='10px monospace';c.textAlign='center';c.fillText('Espacio · Saltar la escena',w/2,h-Math.round(bars/2)+3);c.textAlign='start';}
    // Funde a negro: el epílogo empieza desde ahí, sin corte.
    const out=ease((age-DURATION+.6)/.6);if(out>0){c.fillStyle='rgba(5,8,13,'+out.toFixed(3)+')';c.fillRect(0,0,w,h);}
  }
  const api={DURATION,GROUND,PICK,DOOR,HELI,RUN,BOARD,FALL,script,blasts,shipTransform,drawDeck,drawHeli,overlay};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ArcadeMissionEndings=api;
})(typeof window!=='undefined'?window:globalThis);
