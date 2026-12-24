(function(root){
  'use strict';
  // Premio del Expreso 13, válido en todas las misiones: el lanzamisiles guiado «Sabueso»
  // (ranura 6) y la granada adhesiva «Lapa» (ranura 9). Cada motor mueve sus proyectiles;
  // aquí vive lo común: buscar blanco, girar hacia él, pegarse a un cuerpo y dibujarlos.
  // Recortes de armas-premio.webp (build-armas-premio.py): x, y, ancho, alto y punto de apoyo.
  const rects={launcher_scene:[0,0,176,104,92,58],launcher_game:[176,0,62,34,32,19],launcher_icon:[238,0,44,34,23,19],missile_scene:[0,104,92,44,46,22],missile_game:[92,104,34,18,17,9],missile_icon:[126,104,44,34,22,17],
    limpet_scene:[0,148,72,76,36,42],limpet_game:[72,148,18,18,9,11],limpet_icon:[90,148,44,34,22,20],idle_scene:[0,224,72,76,36,42],idle_game:[72,224,18,18,9,11],idle_icon:[90,224,44,34,22,20],chest_shut:[0,300,145,110,72,96],chest_open:[145,300,145,110,72,96]};
  const NAMES={6:'Sabueso',9:'Lapas'};
  const NOTES={6:'Misiles guiados: buscan al enemigo más cercano a tu puntería y giran hasta alcanzarlo.',9:'Granada adhesiva: si toca a un enemigo se le pega y estalla con él.'};
  // Giro en radianes por segundo, alcance del buscador y espoleta de la granada ya pegada.
  const TURN=5.2,SEEK=720,FUSE=.85,POWER=1.25,DIRECT=2;
  const POSE=[12,3],REACH=14; // agarre del arma en weapon-renderer.js y lo que asoma de más el cañón
  const boxOf=n=>({x:n.x-(n.w||28)/2,y:n.y-(n.h||46),w:n.w||28,h:n.h||46});
  const pointOf=box=>({x:box.x+box.w/2,y:box.y+(box.h||box.thickness||12)*.45});
  const alive=n=>!!n&&n.hp>0;
  const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));

  // Marca el disparo del jugador que ya tiene el premio (arsenal.js).
  function upgrade(b,p){
    if(!p?.arsenalUnlocked||b.enemy)return b;
    if(b.slot===6)Object.assign(b,{guided:true,age:0,life:Math.max(b.life,2.8),damage:b.damage*POWER});
    else if(b.slot===9)Object.assign(b,{limpet:true,damage:b.damage*POWER});
    return b;
  }
  // El blanco preferido es el que menos obliga a girar; uno tapado por el escenario solo se elige si no hay otro.
  function choose(b,targets,box,clear){
    const heading=Math.atan2(b.vy,b.vx);let best=null,score=Infinity;
    for(const n of targets){
      if(!alive(n))continue;const q=pointOf(box(n)),dx=q.x-b.x,dy=q.y-b.y,d=Math.hypot(dx,dy);if(d>SEEK)continue;
      const off=Math.abs(wrap(Math.atan2(dy,dx)-heading));if(off>2.2)continue;
      const value=d*(1+off*1.4)+(clear&&!clear(b.x,b.y,q.x,q.y)?SEEK*4:0);if(value<score){score=value;best=n;}
    }
    return best;
  }
  // Se llama antes de mover el misil. Conserva la rapidez: solo cambia el rumbo.
  function steer(b,targets,dt,{box=boxOf,clear=null}={}){
    if(!b.guided||b.enemy||b.life<=0)return;
    b.age=(b.age||0)+dt;if(b.age<.06)return;
    if(!alive(b.quarry)||!targets.includes(b.quarry))b.quarry=choose(b,targets,box,clear);
    if(!b.quarry)return;
    const q=pointOf(box(b.quarry)),speed=Math.hypot(b.vx,b.vy)||1,now=Math.atan2(b.vy,b.vx),off=wrap(Math.atan2(q.y-b.y,q.x-b.x)-now),most=TURN*Math.min(1,b.age/.25)*dt,to=now+Math.max(-most,Math.min(most,off));
    b.vx=Math.cos(to)*speed;b.vy=Math.sin(to)*speed;
  }
  function crosses(x0,y0,x1,y1,r,pad){
    let lo=0,hi=1;for(const [a,d,min,max]of [[x0,x1-x0,r.x-pad,r.x+r.w+pad],[y0,y1-y0,r.y-pad,r.y+(r.h||r.thickness||12)+pad]]){
      if(Math.abs(d)<1e-6){if(a<min||a>max)return null;continue;}let u=(min-a)/d,v=(max-a)/d;if(u>v)[u,v]=[v,u];lo=Math.max(lo,u);hi=Math.min(hi,v);if(lo>hi)return null;}
    return lo;
  }
  // Tras mover la granada desde (ox,oy): si su trayecto tocó un cuerpo, queda pegada en ese punto.
  function cling(b,targets,ox,oy,{box=boxOf}={}){
    if(!b.limpet||b.enemy||b.stuck||b.life<=0)return false;
    let best=null,first=Infinity;for(const n of targets){if(!alive(n))continue;const t=crosses(ox,oy,b.x,b.y,box(n),8);if(t!==null&&t<first){first=t;best=n;}}
    if(!best)return false;
    b.x=ox+(b.x-ox)*first;b.y=oy+(b.y-oy)*first;const r=box(best),h=r.h||r.thickness||12;
    // Un poco hacia dentro de la silueta, para que no flote en el borde de la caja.
    b.x+=(r.x+r.w/2-b.x)*.35;b.y=Math.max(r.y+h*.18,Math.min(r.y+h*.85,b.y));
    b.stuck={n:best,dx:b.x-best.x,dy:b.y-best.y};b.vx=b.vy=0;b.gravity=0;b.floorY=undefined;b.age=0;b.life=FUSE;b.fresh=true;b.struck=best;
    return true;
  }
  // Mientras está pegada viaja con su portador. Devuelve true si la granada ya no la mueve el motor.
  function ride(b,dt){
    if(!b.stuck)return false;const {n,dx,dy}=b.stuck;b.age+=dt;
    if(alive(n)){b.x=n.x+dx;b.y=n.y+dy;}
    b.life=Math.max(0,b.life-dt);if(b.life<1e-9)b.life=0;return true;
  }
  // Daño del portador: el golpe directo de la carga pegada, no solo la onda.
  const carried=b=>(b.damage||4)*DIRECT;

  // ── Página: recorte, nombres e iconos ────────────────────────────────────
  let on=false,sheet=null;const watchers=[];
  const ready=()=>!!sheet?.naturalWidth;
  function refresh(){for(let i=watchers.length-1;i>=0;i--){const {canvas,paint}=watchers[i];if(watchers[i].seen&&!canvas.isConnected){watchers.splice(i,1);continue;}watchers[i].seen=watchers[i].seen||canvas.isConnected;paint();}}
  function load(){if(sheet||!root.Image||!root.document)return;sheet=new root.Image();sheet.onload=refresh;sheet.src='assets/sprites/armas-premio.webp';}
  let plain=null;
  function set(value){
    if(!root.document||on===!!value)return;on=!!value;if(on)load();
    const weapons=root.ArcadeArsenal?.weapons;if(weapons){plain??={6:weapons[6].name,9:weapons[9].name};for(const slot of [6,9])weapons[slot].name=on?NAMES[slot]:plain[slot];}
    for(const label of root.document.querySelectorAll('[data-slot] .slot-name')){const slot=Number(label.parentNode.dataset.slot);if(NAMES[slot]&&weapons)label.textContent=weapons[slot].name;}
    refresh();
  }
  const active=()=>on;
  // Un icono de interfaz se vuelve a pintar cuando llega el recorte o cambia el premio.
  function watch(canvas,paint){watchers.push({canvas,paint,seen:canvas.isConnected});}
  function part(c,name,x,y,k=1){if(!ready()){load();return false;}const [sx,sy,w,h,ox,oy]=rects[name];c.drawImage(sheet,sx,sy,w,h,x-ox*k,y-oy*k,w*k,h*k);return true;}
  function icon(c,slot,x,y){const name={6:'launcher_icon',9:'idle_icon'}[slot];if(!on||!name||!ready())return false;const [sx,sy,w,h]=rects[name];c.drawImage(sheet,sx,sy,w,h,Math.round(x)-22,Math.round(y)-17,w,h);return true;}
  function held(c,slot,recoil=0){return slot===6?part(c,'launcher_game',POSE[0]+5-recoil,POSE[1]+4,.9):slot===9?part(c,'idle_game',16,0):false;}
  const Gold=()=>root.ArcadeGoldenKey;
  function projectile(c,b,size=1){
    if(Gold()?.projectile(c,b,size))return true;
    if(b.enemy||!b.guided&&!b.limpet||!ready())return false;
    c.save();c.imageSmoothingEnabled=false;c.translate(Math.round(b.x),Math.round(b.y));
    if(b.guided){
      const t=b.age||0,flick=Math.floor(t*40)%3;c.rotate(Math.atan2(b.vy,b.vx));if(Math.cos(Math.atan2(b.vy,b.vx))<0)c.scale(1,-1);
      for(let i=5;i>0;i--){c.globalAlpha=.3*(1-i/6);c.fillStyle='#c9c4bb';const r=(2+i*1.3)*size;c.fillRect(Math.round((-16-i*9)*size),Math.round(Math.sin(t*22+i)*2-r/2),r*2,r);}
      c.globalAlpha=1;c.fillStyle='#ff7a2e';c.fillRect((-25-flick*3)*size,-3*size,(11+flick*3)*size,6*size);c.fillStyle='#fff0b0';c.fillRect((-21-flick)*size,-1.5*size,(8+flick)*size,3*size);
      part(c,'missile_game',0,0,size);
    }else{
      const stuck=!!b.stuck,beat=stuck?Math.floor(b.life*(b.life<.4?22:11))%2===0:Math.floor((b.age||0)*8)%2===0;
      if(!stuck)c.rotate((b.age||0)*7);
      part(c,stuck||!beat?'limpet_game':'idle_game',0,0,size*(stuck?1.1:1));
      if(beat){c.globalAlpha=stuck?.5:.35;c.globalCompositeOperation='lighter';c.fillStyle='#ff4a30';c.beginPath();c.arc(0,0,(stuck?6.5:5)*size,0,7);c.fill();}
    }
    c.restore();return true;
  }
  const api={rects,NAMES,NOTES,TURN,SEEK,FUSE,POWER,REACH,upgrade,choose,steer,cling,ride,carried,boxOf,set,active,watch,icon,held,projectile,part};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ArcadeArsenalPrize=api;
})(typeof window!=='undefined'?window:globalThis);
