(function(root){
  'use strict';
  // Premio de Puerto Cobalto, válido en todas las misiones: la llave de oro abre la tienda entera y
  // cambia la pistola por la pistola láser (ranura 3), el AK por la superametralleta (ranura 5) y
  // enciende las flechas del arco y la ballesta (7 y 8). Los motores siguen moviendo sus proyectiles;
  // aquí vive lo común: cifras, llamas que quedan sobre el enemigo y dibujo.
  const rects={super_game:[0,0,64,34,30,15],super_icon:[0,34,44,34,22,16],laser_icon:[44,34,44,34,17,20],laser_game:[88,34,30,20,11,12],fire:[0,68,32,44,16,42]},TURNS=8;
  const NAMES={3:'Pistola láser',5:'Superametralleta',7:'Arco de fuego',8:'Ballesta de fuego'};
  const NOTES={3:'Rayo continuo de energía: el doble de daño y nunca se queda sin carga.',5:'Seis cañones giratorios: el doble de cadencia y cada cartucho rinde tres balas.',7:'Silencioso: la flecha prende al enemigo y sigue ardiendo.',8:'Virotes pesados: atraviesan el blindaje ligero y dejan al enemigo en llamas.'};
  // Multiplicadores sobre el arma original, para que el panel de balance siga mandando.
  const GUNS={3:{damage:2,rate:.72,speed:1.7},5:{damage:1.15,rate:.5,speed:1.15},7:{damage:1.25,rate:.85,speed:1.1},8:{damage:1.25,rate:.85,speed:1.1}};
  const BELT=3,BURN=1.5,BEAT=.3,EMBER=.22; // balas por cartucho, segundos en llamas, ritmo y parte del daño de cada quemadura
  const REACH=11; // lo que asoma de más la superametralleta
  const tuned=(w,slot)=>{const g=GUNS[slot];return g?{...w,damage:w.damage*g.damage,rate:w.rate*g.rate,speed:w.speed*g.speed}:w;};
  const belts=new WeakMap(); // tiros sueltos de la cinta, por equipo (el robot dispara con copias del inventario)
  // Gasto por disparo: el láser no consume y la cinta cunde el triple. Devuelve false si no queda munición.
  function spend(inv,slot){
    if(slot===3)return true;if(!(inv.ammo[slot]>0))return false;
    if(slot===5){const used=((belts.get(inv.ammo)||0)+1)%BELT;belts.set(inv.ammo,used);if(used)return true;}
    inv.ammo[slot]--;return true;
  }
  function upgrade(b,p){
    if(!p?.goldenKey||b.enemy)return b;
    if(b.slot===3)b.laser=true;else if(b.slot===5)b.heavy=true;else if(b.slot===7||b.slot===8)b.fire=true;
    return b;
  }
  const arms=()=>(typeof module!=='undefined'&&module.exports?require('./arsenal.js'):root.ArcadeArsenal)?.weapons;
  // Las nueve armas quedan en el equipo y el láser siempre tiene carga.
  function sustain(p,e){
    const inv=e?.inventory;if(!p?.goldenKey||!inv?.owned)return;inv.ammo??={};
    const weapons=arms();if(!weapons)return;
    if(inv.owned.length<9)for(let slot=1;slot<=9;slot++)if(!inv.owned.includes(slot)){inv.owned.push(slot);if(weapons[slot].ammo!==null)inv.ammo[slot]=Math.max(inv.ammo[slot]||0,weapons[slot].ammo*(slot===5?2:1));}
    inv.ammo[3]=Math.max(inv.ammo[3]||0,weapons[3].ammo);
  }

  // ── Fuego ── una llama es un proyectil más de la lista: viaja con el enemigo y cada poco suelta una
  // brasa que choca con él por el camino normal del motor, así que bajas, puntos y escudos no cambian.
  const boxOf=n=>({x:n.x-(n.w||28)/2,y:n.y-(n.h||46),w:n.w||28,h:n.h||46}),tall=r=>r.h||r.thickness||12;
  function crosses(x0,y0,x1,y1,r,pad){
    let lo=0,hi=1;for(const [a,d,min,max]of [[x0,x1-x0,r.x-pad,r.x+r.w+pad],[y0,y1-y0,r.y-pad,r.y+tall(r)+pad]]){
      if(Math.abs(d)<1e-6){if(a<min||a>max)return null;continue;}let u=(min-a)/d,v=(max-a)/d;if(u>v)[u,v]=[v,u];lo=Math.max(lo,u);hi=Math.min(hi,v);if(lo>hi)return null;}
    return lo;
  }
  // Devuelve true si el proyectil es una llama y el motor no debe moverlo.
  function flame(b,list,prey,dt,box=boxOf){
    if(b.enemy)return false;
    if(b.flame){
      const n=b.on;b.age+=dt;b.life=n?.hp>0?Math.max(0,b.life-dt):Math.min(Math.max(0,b.life-dt),.35);
      if(n){const r=box(n);b.x=r.x+r.w/2;b.y=r.y+tall(r)*.55;b.tall=Math.min(90,tall(r));b.wide=Math.min(80,r.w);}
      if(n?.hp>0&&b.life>0&&(b.next-=dt)<=0){b.next+=BEAT;list.push({x:b.x,y:b.y,vx:20*(b.side||1),vy:0,gravity:0,life:.05,damage:b.damage,slot:b.slot,ember:true,enemy:false,waterDistance:999});}
      return true;
    }
    if(!b.fire||b.lit||b.life<=0)return false;
    b.age=(b.age||0)+dt;let best=null,first=Infinity;
    for(const n of prey){if(!(n?.hp>0))continue;const t=crosses(b.x,b.y,b.x+b.vx*dt,b.y+b.vy*dt,box(n),3);if(t!==null&&t<first){first=t;best=n;}}
    if(!best)return false;
    b.lit=true;const old=list.find(q=>q.flame&&q.on===best&&q.life>0),hurt=(b.damage||2)*EMBER;
    if(old){old.life=BURN;old.damage=Math.max(old.damage,hurt);}else list.push({flame:true,on:best,x:b.x,y:b.y,vx:0,vy:0,life:BURN,age:0,next:BEAT,damage:hurt,slot:b.slot,side:Math.sign(b.vx)||1,enemy:false,tall:46,wide:28});
    return false;
  }

  // ── Página: recortes, nombres e iconos ───────────────────────────────────
  let on=false,sheet=null,plain=null;const watchers=[];
  const ready=()=>!!sheet?.naturalWidth;
  function refresh(){for(let i=watchers.length-1;i>=0;i--){const w=watchers[i];if(w.seen&&!w.canvas.isConnected){watchers.splice(i,1);continue;}w.seen=w.seen||w.canvas.isConnected;w.paint();}}
  function load(){if(sheet||!root.Image||!root.document)return;sheet=new root.Image();sheet.onload=refresh;sheet.src='assets/sprites/armas-llave.webp';}
  function set(value){
    if(!root.document||on===!!value)return;on=!!value;if(on)load();
    const weapons=root.ArcadeArsenal?.weapons;if(weapons){plain??=Object.fromEntries(Object.keys(NAMES).map(slot=>[slot,weapons[slot].name]));for(const slot of Object.keys(NAMES))weapons[slot].name=on?NAMES[slot]:plain[slot];
      for(const label of root.document.querySelectorAll('[data-slot] .slot-name')){const slot=Number(label.parentNode.dataset.slot);if(NAMES[slot])label.textContent=weapons[slot].name;}}
    refresh();
  }
  const active=()=>on;
  function watch(canvas,paint){watchers.push({canvas,paint,seen:canvas.isConnected});}
  function part(c,name,x,y,k=1,turn=0){if(!ready()){load();return false;}const [sx,sy,w,h,ox,oy]=rects[name];c.drawImage(sheet,sx+turn*w,sy,w,h,x-ox*k,y-oy*k,w*k,h*k);return true;}
  // Llama del ciclo de 24 cuadros, apoyada en (x, y); la semilla la desfasa de sus vecinas.
  const FLAMES=24;
  function tongue(c,x,y,w,h,t,seed=0){
    if(!ready()){load();return;}const [sx,sy,fw,fh]=rects.fire,f=((Math.floor(t*22+seed*7)%FLAMES)+FLAMES)%FLAMES;c.save();c.imageSmoothingEnabled=false;c.drawImage(sheet,sx+f*fw,sy,fw,fh,x-w*.75,y-h,w*1.5,h*1.05);c.restore();
  }
  function icon(c,slot,x,y,base){
    if(!on)return false;const at=[Math.round(x)-22,Math.round(y)-17];
    if(slot===3||slot===5){if(!ready())return false;const [sx,sy,w,h]=rects[slot===3?'laser_icon':'super_icon'];c.drawImage(sheet,sx,sy,w,h,...at,w,h);return true;}
    if((slot===7||slot===8)&&base){c.save();c.imageSmoothingEnabled=false;c.drawImage(base,...at);tongue(c,at[0]+(slot===7?37:38),at[1]+(slot===7?20:19),10,16,.4,slot);c.restore();return true;}
    return false;
  }
  // Arma en la mano, con el origen de weapon-renderer.js. `age`: segundos desde el último disparo.
  let turn=0,rate=0,last=0;
  function held(c,slot,recoil=0,age=9){
    const now=(root.performance?.now?.()??0)/1000,dt=Math.min(.05,Math.max(0,now-last));last=now;
    if(slot===5){rate+=((age<.18?46:0)-rate)*Math.min(1,dt*6);turn=(turn+rate*dt)%TURNS;return part(c,'super_game',14-recoil*.7,2,.86,Math.floor(turn)%TURNS);}
    if(slot!==3||!part(c,'laser_game',15-recoil,2,.8))return false;
    c.save();c.globalCompositeOperation='lighter';c.globalAlpha=.25+.2*Math.sin(now*6)+(age<.1?.4:0);c.fillStyle='#59e6ff';c.fillRect(Math.round(12-recoil),-3,8,3);c.restore();return true;
  }
  function flash(c,slot,age){
    if(slot!==3)return false;const u=1-age/.1;c.save();c.globalCompositeOperation='lighter';for(const [r,color]of [[9,'#1c6f9a'],[6,'#3fd4ff'],[3,'#eaffff']]){c.fillStyle=color;const k=r*(.6+.4*u);c.fillRect(32-k,-1-k*.45,k*2,k*.9);c.fillRect(32-k*.4,-1-k,k*.8,k*2);}c.restore();return true;
  }
  function halo(c,x,y,r){const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,'rgba(255,150,60,.75)');g.addColorStop(.45,'rgba(255,96,30,.28)');g.addColorStop(1,'rgba(255,80,20,0)');c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);}
  const tip=(c,x,y,t)=>tongue(c,x,y+1,7,11,t,x);
  function projectile(c,b,size=1){
    if(b.enemy)return false;if(b.ember)return true;
    if(b.flame){
      const fade=Math.min(1,b.life*4)*Math.min(1,b.age*8),t=b.age,h=b.tall*.8*fade,foot=b.y+b.tall*.42;c.save();c.imageSmoothingEnabled=false;
      c.globalCompositeOperation='lighter';c.globalAlpha=.5*fade;halo(c,b.x,b.y,b.tall*.9);c.globalCompositeOperation='source-over';c.globalAlpha=.86*fade;
      for(const [i,dx,lift,size]of [[0,-.34,0,.74],[1,.34,.05,.68],[2,.02,.12,1.1]])tongue(c,b.x+dx*b.wide,foot-lift*b.tall,Math.max(14,b.wide*.62*size),h*size,t,i+1);
      for(let i=0;i<6;i++){const u=(t*1.1+i/6)%1;c.globalAlpha=(1-u)*fade;c.fillStyle=u<.5?'#ffd24a':'#ff7a26';c.fillRect(Math.round(b.x+Math.sin(i*2.4+t*3)*b.wide*.45),Math.round(foot-b.tall*(.5+u*.9)),2,2);}
      c.restore();return true;
    }
    if(!b.laser&&!b.heavy&&!b.fire)return false;
    const a=Math.atan2(b.vy,b.vx),t=b.age||b.life*7;c.save();c.translate(b.x,b.y);c.rotate(a);
    if(b.laser){c.globalCompositeOperation='lighter';for(const [l,h,color,alpha]of [[34,9,'#0f5f9a',.45],[30,5,'#28c8ff',.9],[25,2,'#f2ffff',1]]){c.globalAlpha=alpha;c.fillStyle=color;c.fillRect(-l*size,-h*size/2,(l+4)*size,h*size);}}
    else if(b.heavy){c.globalCompositeOperation='lighter';c.fillStyle='#ff8a22';c.globalAlpha=.5;c.fillRect(-22*size,-2*size,24*size,4*size);c.globalAlpha=1;c.fillStyle='#ffe9a0';c.fillRect(-12*size,-1*size,15*size,2*size);}
    else{
      // La llama va detrás de la punta y se estira con el vuelo.
      if(Math.cos(a)<0)c.scale(1,-1);const r=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(x*size,y*size,w*size,h*size);};
      r(-17,-1,26,2,'#c79453');r(-19,-3,5,2,'#e1e6d6');r(-19,1,5,2,'#aabdbc');r(8,-2,4,4,'#d4dfd3');
      c.save();c.translate(8*size,0);c.rotate(-Math.PI/2);tongue(c,0,3*size,10*size,25*size,t*1.6,1);c.restore();c.globalCompositeOperation='lighter';c.globalAlpha=.55;halo(c,2*size,0,17*size);
    }
    c.restore();return true;
  }
  const sound=(name,p)=>p?.goldenKey?{pistol:'laser',rifle:'minigun'}[name]||name:name;
  const api={rects,NAMES,NOTES,GUNS,BELT,BURN,BEAT,EMBER,REACH,tuned,spend,upgrade,sustain,flame,set,active,watch,icon,held,flash,tip,tongue,projectile,sound};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ArcadeGoldenKey=api;
})(typeof window!=='undefined'?window:globalThis);
