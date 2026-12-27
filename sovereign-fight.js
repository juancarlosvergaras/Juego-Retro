(function(root){
 'use strict';const Dano=typeof module!=='undefined'&&module.exports?require('./dano.js'):root.ArcadeDamage;
 // El combate del Soberano. Ya no espera en su rincón: se arrastra detrás de Cap, se hunde en la
 // cubierta y brota bajo sus pies, trepa al techo y se deja caer, muerde y encadena ataques casi
 // sin descanso. Cada golpe se marca antes en el suelo y todos tienen salida corriendo o saltando.
 const common=typeof module!=='undefined'&&module.exports,E=common?require('./encounter'):root.ArcadeEncounter;
 const tune=(id,fallback=1)=>root.ArcadeBalance?.get?.(id)??fallback,clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),ease=t=>{t=clamp(t,0,1);return t*t*(3-2*t);};
 const FLOOR=472,LEFT=150,RIGHT=810,HANG=286,W=960;
 // Segundos de cada fase. Los avisos no bajan de seis décimas ni con el jefe encendido.
 const TIMES={arrival:2.2,roar:1,glide:.34,recover:1.05,lashWarn:.85,lash:.5,waveWarn:.78,wave:.5,laserWarn:1,laser:1.05,podsWarn:.85,pods:.85,broodWarn:.8,brood:.35,
  biteWarn:.7,bite:.62,sinkWarn:.5,under:.95,riseWarn:1,rise:.55,climbWarn:.45,climb:.45,ceiling:2.2,dropWarn:.9,drop:.24,land:.85};
 const MAD={glide:.14,recover:.55,lashWarn:.68,lash:.32,waveWarn:.64,wave:.34,laserWarn:.85,podsWarn:.66,pods:.8,broodWarn:.6,biteWarn:.6,sinkWarn:.4,under:.75,riseWarn:.84,rise:.4,climbWarn:.38,ceiling:1.9,dropWarn:.78,land:.62};
 const ATTACKS=['lash','wave','laser','pods','bite','dive','climb'],WARN={dive:'sinkWarn',climb:'climbWarn'};
 // Primera vuelta en orden, para aprenderlos; después salen barajados sin repetir el último.
 const TEACH=['lash','wave','laser','dive','pods','bite','climb'],COMBO=4;
 const REACH={lash:44,step:132,bite:300,rise:84,drop:104},HIGH={lash:110,bite:48,rise:190,drop:150};
 const limit=(b,phase)=>(b.rage&&MAD[phase])||TIMES[phase];
 const side=(b,p)=>p.x>b.x?1:-1;
 const hidden=b=>b.phase==='under'||b.phase==='riseWarn'||b.phase==='climb'&&b.age>.3;
 const above=b=>['ceiling','dropWarn'].includes(b.phase);
 function shuffle(list,seed){return list.map((kind,i)=>[kind,Math.sin((seed+i*31)*12.9898)*43758.5453%1]).sort((a,b)=>a[1]-b[1]).map(v=>v[0]);}
 function choose(s,b,p){
  // A quien se sube a la plataforma no le sirve un ataque de suelo.
  const high=p.y<FLOOR-110;
  if(high&&b.last!=='laser')return'laser';
  b.turn=(b.turn||0)+1;let kind;
  if(b.turn<=TEACH.length)kind=TEACH[b.turn-1];
  else{if(!b.bag?.length){b.bag=shuffle(ATTACKS,Math.floor(s.time*60)+b.turn*7);if(b.bag[0]===b.last)b.bag.push(b.bag.shift());}kind=b.bag.shift();}
  return high&&['wave','lash','bite','laser'].includes(kind)?'dive':kind;
 }
 function crawl(b,goal,speed,dt){
  const want=clamp((clamp(goal,LEFT,RIGHT)-b.x)*3.2,-speed,speed);b.vx=(b.vx||0)+(want-(b.vx||0))*(1-Math.exp(-6*dt));
  const was=b.x;b.x=clamp(b.x+b.vx*dt,LEFT,RIGHT);b.stride=(b.stride||0)+Math.abs(b.x-was);
 }
 // Ronda a Cap desde el lado en que está; si se queda sin sitio, se conforma con el borde.
 const orbit=(b,p)=>p.x+(b.x>=p.x?1:-1)*285;
 const hit=(e,p,x,amount)=>E.hurtPlayer(e,p,x,false,amount);
 function columns(b,p){const list=[];for(let k=-7;k<=7;k++){const x=p.x+k*REACH.step;if(x>30&&x<W-30&&Math.abs(k)<=(b.rage?3:2))list.push(x);}return list;}
 function start(s,b,p,kind,lock){
  b.targets=[];b.facing=side(b,p);b.last=kind;b.count=(b.count||0)+1;
  if(kind==='wave')b.waveDir=b.facing;
  else if(kind==='laser')lock(b,p);
  else if(kind==='lash')b.targets=columns(b,p);
  else if(kind==='pods'){b.targets=[p.x,clamp(p.x+160,18,942),clamp(p.x-160,18,942)];if(b.rage)b.targets.push(clamp(p.x+(p.x<480?320:-320),18,942));}
  else if(kind==='bite'){const a=b.x+b.facing*40,z=clamp(b.x+b.facing*(40+REACH.bite),20,940);b.targets=[(a+z)/2];b.reach=Math.abs(z-a)/2;}
  enter(b,WARN[kind]||kind+'Warn');
 }
 function enter(b,phase){b.phase=phase;b.age=0;b.done=false;}
 function dry(b){b.hidden=hidden(b);}
 // De vuelta al suelo y a la vista: lo usan la muerte y el reinicio.
 function settle(b){b.sink=0;b.flip=false;b.hidden=false;b.vx=0;}
 function update(s,p,e,dt,{emit,lock,brood}){
  const b=s.boss,acting=b.frozen<=0&&!(p.cloak>0);b.anim=(b.anim||0)+dt;b.hit=Math.max(0,b.hit-dt);b.frozen=Math.max(0,b.frozen-dt);
  if(!b.rage&&b.phase!=='arrival'&&b.hp<=b.maxHp/2){b.rage=true;b.roar=true;emit(s,'rage');e.hp=Math.min(e.maxHp??e.hp,e.hp+Dano.heal.food);}
  if(!acting){b.vx=0;dry(b);return;}
  const slow=b.sticky>0?.7:1,haste=/^(arrival|glide|recover|ceiling|under|land)$/.test(b.phase)?tune('bosses.speed'):1;
  b.age+=dt*slow*haste;const step=dt*slow*tune('bosses.speed'),over=()=>b.age>=limit(b,b.phase)*(b.phase==='recover'?tune('bosses.reload'):1);
  const next=()=>{
   if(b.roar){b.roar=false;b.count=0;enter(b,'roar');emit(s,'quake',{amount:.7,sound:'blackRoar'});return;}
   if((b.count||0)>=COMBO+(b.rage?2:0)){b.count=0;enter(b,b.rage?'broodWarn':'recover');return;}
   if(b.rage&&b.count%2===1&&!['laser','climb','dive'].includes(b.last)){start(s,b,p,choose(s,b,p),lock);return;}
   enter(b,'glide');
  };
  switch(b.phase){
   case'arrival':if(over()){if(p.y<FLOOR-110)start(s,b,p,'laser',lock);else start(s,b,p,choose(s,b,p),lock);}break;
   case'roar':if(over())enter(b,'glide');break;
   case'glide':b.facing=side(b,p);crawl(b,orbit(b,p),b.rage?330:250,step);if(over())start(s,b,p,choose(s,b,p),lock);break;
   // La pausa del jefe es la ocasión de Cap: se mece casi quieto y recibe de lleno.
   case'recover':b.facing=side(b,p);crawl(b,b.x+Math.sin(b.anim*2)*60,60,step);if(over()){b.cycle++;start(s,b,p,choose(s,b,p),lock);}break;
   case'lashWarn':crawl(b,orbit(b,p),70,step);if(over()){for(const x of b.targets)s.hazards.push({type:'tentacle',x,y:FLOOR,age:0,delay:Math.abs(x-b.x)/1500,life:.8,radius:REACH.lash,damage:1});b.targets=[];enter(b,'lash');}break;
   case'lash':if(over())next();break;
   case'waveWarn':if(over()){const d=b.waveDir||-1;for(const delay of b.rage?[0,.95]:[0])s.hazards.push({type:'wave',x:b.x+d*85,vx:d*345,y:FLOOR,age:0,delay,life:3,radius:28,damage:1});emit(s,'quake',{amount:.3});enter(b,'wave');}break;
   case'wave':if(over())next();break;
   case'laserWarn':b.vx=0;if(over()){s.hazards.push({type:'laser',aimX:b.laserX,y:b.targets[0],age:0,life:.98,radius:16,turn:b.rage?46:0,damage:2});b.targets=[];enter(b,'laser');}break;
   case'laser':if(over())next();break;
   case'podsWarn':crawl(b,orbit(b,p),150,step);if(over()){seed(s,b.targets,0);b.targets=[];enter(b,'pods');}break;
   // Mientras caen, sigue moviéndose; encendido, lanza una segunda tanda a donde esté Cap.
   case'pods':crawl(b,orbit(b,p),150,step);if(b.rage&&!b.done&&b.age>.4){b.done=true;seed(s,[p.x,clamp(p.x+(p.x<480?150:-150),18,942)],.62);}if(over())next();break;
   case'biteWarn':if(over()){b.biteFrom=b.x;enter(b,'bite');emit(s,'quake',{amount:.25,sound:'wolfHurt'});}break;
   case'bite':{
    const u=b.age/limit(b,'bite'),push=u<.28?ease(u/.28):1-ease((u-.5)/.5);b.x=clamp(b.biteFrom+b.facing*170*push,LEFT-40,RIGHT+40);
    if(u>.12&&u<.42&&Math.abs(p.x-b.targets[0])<b.reach&&p.y>FLOOR-HIGH.bite)hit(e,p,b.x,Dano.foe.voidBite);
    if(b.age>.4)b.targets=b.targets.slice(0,1);if(over()){b.targets=[];b.x=clamp(b.x,LEFT,RIGHT);next();}break;}
   case'sinkWarn':b.sink=ease(b.age/limit(b,'sinkWarn'));if(over()){b.sink=1;enter(b,'under');emit(s,'quake',{amount:.35});}break;
   // Bajo la cubierta persigue a Cap: el bulto y las grietas dicen por dónde va.
   case'under':b.sink=1;crawl(b,p.x,b.rage?520:430,step);if(over()){b.vx=0;b.targets=[b.x];enter(b,'riseWarn');}break;
   case'riseWarn':b.sink=1;if(over()){emit(s,'quake',{amount:.8,sound:'steelTear'});s.hazards.push({type:'burst',x:b.x,y:FLOOR,age:0,life:.7,radius:REACH.rise,damage:0});if(b.rage)for(const d of [-1,1])s.hazards.push({type:'tentacle',x:b.x+d*205,y:FLOOR,age:0,delay:.45,life:.8,radius:REACH.lash,damage:1});b.facing=side(b,p);enter(b,'rise');}break;
   case'rise':b.sink=1-ease(b.age/.32);if(b.age<.3&&Math.abs(p.x-b.targets[0])<REACH.rise&&p.y>FLOOR-HIGH.rise)hit(e,p,b.x,Dano.foe.voidRise);if(b.age>.3)b.targets=[];if(over())next();break;
   case'climbWarn':if(over()){enter(b,'climb');emit(s,'quake',{amount:.4});}break;
   case'climb':b.lift=b.age/limit(b,'climb');b.y=FLOOR-b.lift*b.lift*(FLOOR+90);if(over()){b.flip=true;b.drip=.5;enter(b,'ceiling');}break;
   // Colgado del techo avanza sobre Cap y va soltando cápsulas.
   case'ceiling':b.y=HANG-190*(1-ease(b.age/.45));b.facing=side(b,p);crawl(b,p.x,b.rage?250:190,step);
    if(b.age>.5&&(b.drip-=dt*slow)<=0){b.drip=b.rage?.42:.62;seed(s,[clamp(b.x+(b.turn%2?-1:1)*(40+70*((b.drops=(b.drops||0)+1)%3)),30,930)],0,170);}
    if(over()){b.vx=0;b.targets=[clamp(b.x,LEFT,RIGHT)];enter(b,'dropWarn');}break;
   case'dropWarn':b.y=HANG+5*Math.sin(b.age*44);if(over()){b.flip=false;enter(b,'drop');}break;
   case'drop':b.y=clamp(HANG+(FLOOR-HANG)*(b.age/limit(b,'drop'))**2,HANG,FLOOR);if(over()){b.y=FLOOR;if(Math.abs(p.x-b.targets[0])<REACH.drop&&p.y>FLOOR-HIGH.drop)hit(e,p,b.x,Dano.foe.voidDrop);
     for(const d of [-1,1])s.hazards.push({type:'wave',x:b.x+d*95,vx:d*330,y:FLOOR,age:0,delay:.4,life:3,radius:28,damage:1});s.hazards.push({type:'burst',x:b.x,y:FLOOR,age:0,life:.7,radius:REACH.drop,damage:0});emit(s,'quake',{amount:1,sound:'explosion'});b.targets=[];enter(b,'land');}break;
   // Aplastado contra la cubierta: otra ocasión para castigarlo.
   case'land':b.facing=side(b,p);if(over())next();break;
   case'broodWarn':if(over()){brood();enter(b,'brood');}break;
   case'brood':if(over())enter(b,'recover');break;
   default:enter(b,'glide');
  }
  if(!above(b)&&!['climb','drop'].includes(b.phase))b.y=FLOOR;
  if(!['sinkWarn','under','riseWarn','rise'].includes(b.phase))b.sink=0;
  dry(b);
 }
 function seed(s,list,delay,y=-45){for(const [i,x]of list.entries())s.hazards.push({type:'pod',x,y,vy:50,age:0,delay:delay+(delay?i*.12:0),life:4,radius:38,damage:1});}
 // ── Lo que ya salió del Soberano ── sigue su curso aunque él se detenga.
 function hazards(s,p,e,dt,beam){
  const b=s.boss,exposed=!(p.cloak>0);
  for(const h of s.hazards){
   if(h.delay>0){h.delay-=dt;continue;}
   h.age+=dt;h.life-=dt;const dmg=h.damage??Dano.foe.voidDefault;
   if(h.type==='wave'){h.x+=(h.vx??-310)*dt;if(exposed&&Math.abs(p.x-h.x)<30&&p.y>FLOOR-45)hit(e,p,h.x,dmg);if(h.x<-60||h.x>W+60)h.life=0;}
   else if(h.type==='tentacle'){if(exposed&&h.age>.18&&h.age<.56&&Math.abs(p.x-h.x)<h.radius&&p.y>FLOOR-HIGH.lash)hit(e,p,h.x,dmg);}
   else if(h.type==='laser'){
    // Encendido, el rayo busca a Cap despacio: esquivarlo y quedarse quieto ya no basta.
    if(h.turn&&exposed&&h.age>.3){h.y+=clamp(p.y-24-h.y,-h.turn*dt,h.turn*dt);h.aimX+=clamp(p.x-h.aimX,-h.turn*dt,h.turn*dt);}
    if(exposed&&h.age>.14&&beam(b,h,p))hit(e,p,b.x,dmg);}
   else if(h.type==='pod'){h.vy+=550*dt;h.y+=h.vy*dt;if(exposed&&Math.abs(p.x-h.x)<40&&Math.abs(p.y-25-h.y)<42)hit(e,p,h.x,dmg);if(h.y>FLOOR){h.life=0;s.debris.push({x:h.x,y:FLOOR,age:0});}}
  }
  s.hazards=s.hazards.filter(h=>h.life>0);
 }
 const api={TIMES,MAD,ATTACKS,TEACH,COMBO,REACH,HIGH,HANG,LEFT,RIGHT,limit,hidden,above,settle,update,hazards,start,choose};
 if(common)module.exports=api;else root.ArcadeSovereignFight=api;
})(typeof window!=='undefined'?window:globalThis);
