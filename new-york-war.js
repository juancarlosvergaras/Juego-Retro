(function(root){
 'use strict';const Dano=typeof module!=='undefined'&&module.exports?require('./dano.js'):root.ArcadeDamage;
 // La guerra en las avenidas de la misión 08: drones de asalto, el blindado que cierra Midtown y el
 // mobiliario que se rompe (bocas de riego, bombonas y carritos). Reglas; el dibujo, en new-york-fx.js.
 const common=typeof module!=='undefined'&&module.exports;
 const N=common?require('./enemies'):root.ArcadeEnemies,E=common?require('./encounter'):root.ArcadeEncounter,Arsenal=common?require('./arsenal'):root.ArcadeArsenal,Impact=common?require('./impact-effects'):root.ArcadeImpact;
 const tune=(id,fallback=1)=>root.ArcadeBalance?.get?.(id)??fallback;
 // Los objetos están en la acera, pero se les acierta disparando a la altura de siempre.
 const CURB=436;
 const FLOOR=472,clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),ease=u=>{u=clamp(u);return u*u*(3-2*u);};
 const GAS=[[1600,3310,4000,6570],[1600,3160,5700]],HYDRANTS=[[1760,4160,5540,7690],[1760,3310,4160,6570]],CARTS=[[3160,5700],[4000,5566]],DRONES=[[1700,2650,3350,5250,6100,7300],[900,1750,4450,5300,6000]];
 const BOX={gas:{w:44,h:50,hp:1},hydrant:{w:20,h:40,hp:2},cart:{w:60,h:46,hp:3}},BLAST={radius:118,foe:6,self:Dano.foe.grenade},JET={life:7,half:24,push:-560};
 const blast=(e,x,y,r,kind='rocket')=>e.explosions.push(Impact.create(x,y,r,kind));
 // ── Mobiliario ──
 function breakables(s){
  const list=[],add=(type,places)=>{for(const [i,x]of (places[s.floor]||[]).entries()){const key=type+'-'+s.floor+'-'+i,b=BOX[type];if(!s.broken.has(key))list.push({key,type,index:i,cx:x,x:x-b.w/2,y:CURB-b.h,w:b.w,thickness:b.h+FLOOR-CURB,through:type!=='gas',hp:b.hp});}};
  add('gas',GAS);add('hydrant',HYDRANTS);add('cart',CARTS);return list;
 }
 const wear=(s,key,full)=>s.broken.has(key)?0:s.wear.get(key)??full;
 // La onda alcanza a todos: soldados, drones, el cazador y lo que haya al lado.
 function burst(s,x,p,e,emit,{radius,foe,self}=BLAST){
  const y=FLOOR-26;blast(e,x,y,radius*.85);N.area(s.enemies,x,y,radius,foe);
  if(Math.hypot(p.x-x,p.y-25-y)<radius*.7)E.hurtPlayer(e,p,x,false,self);
  for(const b of breakables(s))if(Math.abs(b.cx-x)<radius+b.w/2)damage(s,b,9,p,e,emit);
 }
 function damage(s,b,amount,p,e,emit){
  if(s.broken.has(b.key))return;const left=wear(s,b.key,b.hp)-amount,y=b.y+b.thickness*.45;s.wear.set(b.key,left);
  if(left>0){emit(s,'crack',{kind:b.type,x:b.cx,y});return;}
  s.broken.add(b.key);emit(s,'shatter',{kind:b.type,x:b.cx,y});
  if(b.type==='gas'){emit(s,'points',{amount:60,text:'Bombonas'});burst(s,b.cx,p,e,emit);}
  else if(b.type==='hydrant')s.jets.push({x:b.cx,age:0});
  else{const kind=(b.index+s.floor)%2;s.drops.push({type:kind?'ammo':'health',slot:5,amount:2,x:b.cx,y:FLOOR-46,vx:44,vy:-150,age:0});}
 }
 function targets(s,p,e,emit){return breakables(s).map(b=>({...b,breakable:true,impact(shot,amount=1,at){if(shot!=null&&b.last===shot)return;b.last=shot;damage(s,b,Math.max(1,amount,at?.damage||0),p,e,emit);}}));}
 function updateDrops(s,p,e,dt,emit){
  for(const d of s.drops){d.age+=dt;if(d.y<FLOOR||d.vy<0){d.vy+=620*dt;d.x+=d.vx*dt;d.y+=d.vy*dt;if(d.y>=FLOOR&&d.vy>0){d.y=FLOOR;d.vy=d.vy>90?-d.vy*.32:0;d.vx*=.5;}}
   if(d.age<.35||Math.abs(p.x-d.x)>34||Math.abs(p.y-d.y)>60)continue;d.taken=true;
   if(d.type==='health'){e.hp=Math.min(e.maxHp,e.hp+Dano.heal.food);emit(s,'pickup',{text:'Almuerzo de carrito · +'+Dano.heal.food+' de vida'});}else{const got=Arsenal.grantAmmo(e.inventory,d.slot,40);emit(s,'pickup',{text:'Munición · '+Arsenal.weapons[got].name});}}
  s.drops=s.drops.filter(d=>!d.taken);
 }
 // El chorro de la boca rota lanza hacia arriba a quien se para encima; la caída no duele.
 function updateJets(s,p,dt,emit){
  for(const j of s.jets){j.age+=dt;if(j.age<JET.life-.6&&Math.abs(p.x-j.x)<JET.half&&p.y>FLOOR-70&&p.vy>-200&&!p.burrow&&!p.rope&&p.form!=='tank'){p.vy=JET.push;p.y-=2;p.grounded=false;p.ground=null;p.jumps=0;s.soaring=2.4;emit(s,'jet',{x:j.x});}}
  s.jets=s.jets.filter(j=>j.age<JET.life);s.soaring=p.grounded?0:Math.max(0,(s.soaring||0)-dt);if(s.soaring>0)p.fallPeak=p.y;
 }
 // ── Dron: se coloca delante, fija con su láser y dispara tres veces donde apuntó ──
 const FLY={hover:168,side:150,lock:.95,hold:.28,rest:1.7,hp:3};
 function drone(id,x,y,difficulty,facing=-1){
  const n=N.createSoldier({x,y,facing,kind:'drone',scriptedAI:true,active:true,grounded:false},id);
  return Object.assign(n,{w:50,h:26,maxHp:FLY.hp*difficulty,hp:FLY.hp*difficulty,state:'fly',stateAge:0,wait:.9,age:0,shots:0,tilt:0,seed:id.length+x%7});
 }
 function updateDrone(s,n,p,e,dt,emit,i){
  const floor=n.base??FLOOR,room=n.reach??FLY.hover;
  n.hit=Math.max(0,(n.hit||0)-dt);n.flash=Math.max(0,(n.flash||0)-dt);n.age+=dt;
  if(n.hp<=0){
   if(n.crashed){n.death=Math.max(0,n.death-dt);return;}
   // Cae girando y revienta contra el asfalto.
   n.death=.8;n.vy=(n.vy||0)+760*dt;n.y+=n.vy*dt;n.x+=(n.vx||0)*dt;n.tilt+=n.facing*7*dt;if(n.y>=floor){n.y=floor;n.crashed=true;n.death=.25;blast(e,n.x,floor-8,54);N.area(s.enemies.filter(q=>q!==n),n.x,floor-10,60,2);emit(s,'crash',{x:n.x});}return;
  }
  if(n.frozen>0){n.frozen=Math.max(0,n.frozen-dt);return;}
  dt*=n.sticky>0?.45:1;n.stateAge+=dt;n.wait-=dt;const dx=p.x-n.x,near=Math.abs(dx)<700&&!(p.cloak>0);n.alert=near;n.awareness=near?'sight':null;
  const side=n.side??=Math.sign(n.x-p.x)||1,tx=p.x+side*(FLY.side+i%2*58),ty=floor-room-i%2*26+Math.sin(n.age*2.6+n.seed)*7,k=n.state==='lock'?.25:1;
  if(near){const vx=clamp((tx-n.x)*1.9,-230,230)*k*tune('enemies.speed');n.vx+=(vx-n.vx)*Math.min(1,dt*4);n.x+=n.vx*dt;n.y+=clamp((ty-n.y)*2.2,-160,160)*dt;n.facing=dx<0?-1:1;}else n.vx*=1-Math.min(1,dt*3);
  n.tilt+=(clamp(n.vx/900,-.22,.22)-n.tilt)*Math.min(1,dt*6);
  if(n.state==='fly'){if(near&&n.wait<=0&&Math.abs(dx)<330&&n.y>floor-270){n.state='lock';n.stateAge=0;n.aim=null;emit(s,'drone',{act:'lock',x:n.x});}}
  else if(n.state==='lock'){if(n.stateAge<FLY.lock-FLY.hold||!n.aim)n.aim={x:p.x,y:p.y-24};if(n.stateAge>=FLY.lock){n.state='fire';n.stateAge=0;n.shots=0;}}
  else{if(n.stateAge>=n.shots*.13&&n.shots<3){const m=muzzle(n),a=Math.atan2(n.aim.y-m.y,n.aim.x-m.x),v=350*tune('enemies.bullet');e.bullets.push({x:m.x,y:m.y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,life:2,enemy:true,fromSoldier:true,damage:Dano.foe.burst});n.shots++;n.flash=.1;emit(s,'streetSound',{name:'rifle',x:n.x,gain:.6});}
   if(n.stateAge>.6){n.state='fly';n.wait=FLY.rest*tune('enemies.reload');n.aim=null;n.side=-n.side;}}
 }
 const muzzle=n=>({x:n.x+n.facing*22,y:n.y-6});
 function launch(s,id,x,y){if(s.awarded.has(id)||s.enemies.some(n=>n.id===id))return null;const n=drone(id,x,y,s.difficulty);s.enemies.push(n);return n;}
 // Los dos drones que el Titán suelta cuando pierde blindaje.
 function swarm(s,p,emit){const alive=s.enemies.filter(n=>n.kind==='drone'&&n.hp>0).length;s.wave=(s.wave||0)+1;for(let i=alive;i<2;i++)launch(s,'dron-t-'+s.wave+'-'+i,i?120:s.boss.x,150+i*20);emit(s,'swarm');}
 // ── Blindado del Consorcio: subjefe que cierra el final de Midtown ──
 const TRUCK={id:'ny-truck',gate:6730,stop:7090,hp:150,enter:2.4,back:7100,front:6590},PLANS=[['gun','mortar','ram'],['ram','gun','mortar'],['mortar','ram','gun']];
 function truck(s){
  const n=N.createSoldier({x:TRUCK.stop+760,y:FLOOR,facing:-1,kind:'armored',scriptedAI:true,active:true},TRUCK.id);
  return Object.assign(n,{w:214,h:92,hp:TRUCK.hp*s.bossDifficulty,maxHp:TRUCK.hp*s.bossDifficulty,state:'enter',stateAge:0,age:0,cycle:0,roll:0,aim:0,marks:[],shots:0,burstAt:0,pitch:0,pitchV:0,sink:0,sinkV:0,speed:0,parts:[]});
 }
 // Muelles: el casco cabecea al acelerar y frenar, se hunde con cada golpe y vuelve solo a su sitio.
 function suspension(n,dt){
  const push=clamp(((n.vx||0)-(n.speed||0))/Math.max(dt,1e-4),-900,900);n.speed=n.vx||0;
  n.pitchV+=(-n.pitch*150-n.pitchV*11-push*.0042)*dt;n.pitch=clamp(n.pitch+n.pitchV*dt,-.09,.09);
  n.sinkV+=(-n.sink*190-n.sinkV*10+(n.flash>0?260:0))*dt;n.sink=clamp(n.sink+n.sinkV*dt,-5,7);
 }
 // Trozos que salen volando, rebotan y se quedan en el asfalto (new-york-fx.js los dibuja).
 const LOOSE=[[0,70,-52],[1,20,-50],[2,58,-100],[3,-21,-96],[4,-50,-66],[5,-112,-28],['wheel',-80,-20],['wheel',30,-20],['turret',-21,-94]];
 function shed(n,i,force=1){const [kind,x,y]=LOOSE[i%LOOSE.length],once=(n.loose??=new Set());if(once.has(i%LOOSE.length)&&(kind==='turret'||kind==='wheel'||kind===2||kind===5))return;once.add(i%LOOSE.length);n.parts.push({kind,x:n.x+x,y:n.y+y,vx:(x*1.7+((i*53)%120-60))*force,vy:-(250+(i*71)%170)*force,a:0,va:((i%2?1:-1)*(3+i%4))*force,age:0});}
 function debris(n,dt){for(const q of n.parts){q.age+=dt;if(q.rest)continue;q.vy+=720*dt;q.x+=q.vx*dt;q.y+=q.vy*dt;q.a+=q.va*dt;const low=FLOOR+(q.kind==='wheel'?-14:-3);if(q.y>=low&&q.vy>0){q.y=low;q.vy*=-.36;q.vx*=.62;q.va*=.5;if(Math.abs(q.vy)<46){q.rest=true;if(q.kind!=='wheel')q.a=Math.round(q.a/Math.PI)*Math.PI;}}}}
 // ── Emboscada: el Consorcio cierra la calle por los dos lados y hay que resistir dos oleadas ──
 const AMBUSH=[{x:4250,waves:[['cityAssault','cityAssault','cityGrenadier','cityAssault'],['cityAssault','knife','cityAssault','cityGrenadier','knife']]},{x:4250,waves:[['cityAssault','knife','cityAssault','cityGrenadier'],['cityAssault','cityAssault','knife','cityGrenadier','cityAssault','knife']]}];
 function squad(s,id,x,kind){if(s.awarded.has(id)||s.enemies.some(n=>n.id===id))return;const n=N.createSoldier({x,y:FLOOR,kind,facing:-1,grenadier:kind==='cityGrenadier'},id);n.hp=n.maxHp=(kind==='cityAssault'?5:4)*s.difficulty;n.shot=.9;n.active=true;s.enemies.push(n);}
 function ambush(s,p,emit,dt){
  const plan=AMBUSH[s.floor],mark='asalto-'+s.floor,a=s.ambush;
  s.hold=clamp((s.hold||0)+(a?dt*1.7:-dt*1.4));
  if(!plan)return;
  if(!a){if(!s.awarded.has(mark)&&Math.abs(p.x-plan.x)<60&&p.y>FLOOR-260){s.ambush={wave:0,age:0};s.holdX=plan.x-480;emit(s,'ambush',{act:'start',x:plan.x});}return;}
  a.age+=dt;p.x=clamp(p.x,plan.x-455,plan.x+455);
  // Quien ataca va siempre a buscar al cazador, esté donde esté, y una vez dentro no sale del cuadro.
  for(const n of s.enemies){
   if(!(n.hp>0)||!String(n.id).startsWith(mark)||n.frozen>0)continue;const dx=p.x-n.x,dir=Math.sign(dx)||1;
   if(Math.abs(dx)>260){const v=(n.kind==='cityGrenadier'?95:125)*tune('enemies.speed');n.x+=dir*v*dt;n.vx=dir*v;n.facing=dir;n.march=(n.march||0)+v/20*dt;n.runCycle=(n.runCycle||0)+v*dt/14;n.alert=true;}
   if(Math.abs(n.x-plan.x)<440)n.inside=true;if(n.inside)n.x=clamp(n.x,plan.x-450,plan.x+450);
   // Si algo lo retiene, vuelve a entrar por el borde más cercano al cazador.
   if(a.age>18&&!n.again&&Math.abs(dx)>300){n.again=true;Object.assign(n,{x:clamp(p.x+(p.x>plan.x?-300:300),plan.x-440,plan.x+440),y:FLOOR,vy:0,grounded:true});}
  }
  // Pase lo que pase, la calle no se queda cerrada.
  if(a.sent&&a.age>45)for(const n of s.enemies)if(String(n.id).startsWith(mark))n.hp=0;
  if(!a.sent&&a.age>.9){a.sent=true;plan.waves[a.wave].forEach((kind,i)=>squad(s,mark+'-'+a.wave+'-'+i,plan.x+(i%2?-1:1)*(505+(i>>1)*46),kind));emit(s,'ambush',{act:'wave',wave:a.wave,x:plan.x});}
  if(a.sent&&!s.enemies.some(n=>n.hp>0&&String(n.id).startsWith(mark))){if(++a.wave<plan.waves.length){a.sent=false;a.age=0;}else{s.awarded.add(mark);s.ambush=null;emit(s,'ambush',{act:'clear',x:plan.x});}}
 }
 const pivot=n=>({x:n.x-21,y:n.y-92});
 function gunAt(n){const o=pivot(n);return{x:o.x-Math.cos(n.aim)*80,y:o.y+Math.sin(n.aim)*80};}
 function updateTruck(s,n,p,e,dt,emit){
  n.hit=Math.max(0,(n.hit||0)-dt);n.flash=Math.max(0,(n.flash||0)-dt);n.age+=dt;const go=x=>{n.vx=(x-n.x)/Math.max(dt,1e-6);n.roll+=n.x-x;n.x=x;};suspension(n,dt);debris(n,dt);if(!['enter','ram'].includes(n.state))n.vx=0;
  if(n.hp<=0){
   if(n.state!=='dead'){n.state='dead';n.stateAge=0;n.marks=[];n.burstAt=0;n.loose=new Set();s.shells=[];e.bullets=e.bullets.filter(b=>!b.enemy);emit(s,'truck',{act:'down',x:n.x});}
   n.stateAge+=dt;n.death=9;n.vx=0;
   if(n.stateAge<2.2&&n.stateAge>=n.burstAt){const i=Math.round(n.burstAt/.32);blast(e,n.x-80+(i*67)%170,FLOOR-20-(i*31)%70,i>5?120:62);emit(s,'truck',{act:'burst',x:n.x});n.burstAt+=.32;shed(n,i);n.sinkV+=70;}
   if(n.stateAge>=2.2&&!n.done){n.done=true;for(let i=0;i<9;i++)shed(n,i,1.25);blast(e,n.x,FLOOR-50,150);n.sinkV+=200;for(const [i,type]of ['health','ammo'].entries())s.drops.push({type,slot:5,amount:2,x:n.x-30+i*60,y:FLOOR-70,vx:i?50:-50,vy:-190,age:0});}
   return;
  }
  if(n.frozen>0){n.frozen=Math.max(0,n.frozen-dt);return;}
  // Con cada tercio de vida pierde blindaje a la vista; a la mitad baja la tripulación.
  const worn=n.hp<=n.maxHp/3?2:n.hp<=n.maxHp*.68?1:0;if(worn>(n.worn||0)){n.worn=worn;for(const i of worn===1?[4,1]:[5,1,4])shed(n,i,.7);blast(e,n.x+(worn===1?40:-20),n.y-60,70);emit(s,'truck',{act:'burst',x:n.x});}
  if(!n.crew&&n.hp<=n.maxHp/2){n.crew=true;for(const i of [0,1])squad(s,TRUCK.id+'-tropa-'+i,n.x+150+i*50,i?'cityGrenadier':'cityAssault');emit(s,'truck',{act:'crew',x:n.x});}
  const frenzy=n.hp<=n.maxHp/2,rate=(n.sticky>0?.6:1)*tune('bosses.speed');n.stateAge+=dt*(n.state.endsWith('Warn')||n.state==='rest'?rate*(frenzy?1.25:1):1);
  const next=state=>{n.state=state;n.stateAge=0;n.shots=0;n.marks=[];};
  const plan=PLANS[n.cycle%3],start=kind=>{next(kind+'Warn');emit(s,'truck',{act:kind,x:n.x});},follow=kind=>{const after=plan[plan.indexOf(kind)+1];if(after)start(after);else next('rest');};
  const o=pivot(n),want=clamp(Math.atan2(p.y-26-o.y,o.x-p.x),-.75,.62);
  if(n.state==='enter'){go(TRUCK.stop+760*(1-ease(n.stateAge/TRUCK.enter)));if(n.stateAge>=TRUCK.enter+.4)start('gun');}
  else if(n.state==='gunWarn'){n.aim+=(want-n.aim)*Math.min(1,dt*(n.stateAge<.75?7:0));if(n.stateAge>=1)next('gun');}
  else if(n.state==='gun'){
   // La ráfaga barre despacio hacia donde va el cazador: se esquiva saltando o agachándose.
   n.aim+=clamp(want-n.aim,-.34*dt,.34*dt);if(n.shots<9&&n.stateAge>=n.shots*.13){const m=gunAt(n),v=360*tune('enemies.bullet');e.bullets.push({x:m.x,y:m.y,vx:-Math.cos(n.aim)*v,vy:Math.sin(n.aim)*v,life:2.4,enemy:true,fromSoldier:true,damage:Dano.foe.truckGun});n.shots++;n.flash=.09;if(n.shots%2)emit(s,'streetSound',{name:'minigun',x:n.x,gain:.7});}
   if(n.stateAge>1.6)follow('gun');}
  else if(n.state==='mortarWarn'){if(!n.marks.length)n.marks=[-104,0,104].concat(frenzy?[208]:[]).map(d=>clamp(p.x+d,s.camera.x+20,n.x-120));if(n.stateAge>=1.05){const from={x:n.x+58,y:n.y-116};for(const to of n.marks)s.shells.push({x:from.x,y:from.y,x0:from.x,y0:from.y,to,age:0,life:.95});emit(s,'streetSound',{name:'rocket',x:n.x});next('mortar');}}
  else if(n.state==='mortar'){if(n.stateAge>1.5)follow('mortar');}
  else if(n.state==='ramWarn'){if(n.stateAge>=1.1){n.struck=false;next('ram');}}
  else if(n.state==='ram'){
   const reach=TRUCK.stop-TRUCK.front,u=n.stateAge,x=u<1.15?TRUCK.stop-reach*ease(u/1.15):TRUCK.stop-reach*(1-ease((u-1.5)/1.5));go(x);
   if(u<1.2&&!n.struck&&Math.abs(p.x-(n.x-100))<34&&p.y>FLOOR-74){n.struck=true;if(E.hurtPlayer(e,p,n.x,false,Dano.foe.truckBash))p.vx=-420;emit(s,'truck',{act:'bash',x:p.x});}
   if(u>3.05)follow('ram');}
  else if(n.state==='rest'&&n.stateAge>(frenzy?.8:1.5)*tune('bosses.reload')){n.cycle++;start(PLANS[n.cycle%3][0]);}
 }
 function updateShells(s,p,e,emit,dt){
  for(const h of s.shells){h.age+=dt;const u=clamp(h.age/h.life);h.x=h.x0+(h.to-h.x0)*u;h.y=h.y0+(FLOOR-6-h.y0)*u-190*Math.sin(u*Math.PI);if(u<1)continue;h.done=true;blast(e,h.to,FLOOR-10,58);emit(s,'crash',{x:h.to});if(Math.abs(p.x-h.to)<50&&p.y>FLOOR-60)E.hurtPlayer(e,p,h.to,false,Dano.foe.truckShell);}
  s.shells=s.shells.filter(h=>!h.done);
 }
 const fighting=s=>s.enemies.some(n=>n.kind==='armored'&&!(n.state==='dead'&&n.stateAge>2.2));
 const blocks=s=>fighting(s)||!!s.ambush;
 function clear(s){s.ambush=null;s.hold=0;s.jets=[];s.drops=[];s.shells=[];s.soaring=0;}
 function update(s,p,e,dt,emit){
  if(s.floor<2){
   for(const [i,x]of DRONES[s.floor].entries())if(p.x>x-380&&p.x<x+900&&s.enemies.filter(n=>n.kind==='drone'&&n.hp>0).length<2)launch(s,'dron-'+s.floor+'-'+i,p.x+520,60+i%2*30);
   if(s.floor===1&&p.x>TRUCK.gate&&!s.awarded.has(TRUCK.id)&&!s.enemies.some(n=>n.id===TRUCK.id)){s.enemies.push(truck(s));emit(s,'truck',{act:'enter',x:TRUCK.stop});}
   ambush(s,p,emit,dt);updateJets(s,p,dt,emit);updateDrops(s,p,e,dt,emit);
  }
  let i=0;for(const n of s.enemies.slice())if(n.kind==='drone')updateDrone(s,n,p,e,dt,emit,n.hp>0?i++:0);else if(n.kind==='armored'){
   updateTruck(s,n,p,e,dt,emit);
   // Nadie lo rodea mientras esté en pie: es el muro del final de la avenida.
   if(n.hp>0&&n.state!=='enter'&&p.x>n.x-112){p.x=n.x-112;p.vx=Math.min(0,p.vx);}
  }
  updateShells(s,p,e,emit,dt);
 }
 const api={CURB,AMBUSH,LOOSE,ambush,squad,shed,suspension,FLOOR,GAS,HYDRANTS,CARTS,DRONES,BOX,BLAST,JET,FLY,TRUCK,PLANS,breakables,wear,damage,burst,targets,drone,updateDrone,muzzle,launch,swarm,truck,updateTruck,pivot,gunAt,fighting,blocks,clear,update};
 if(common)module.exports=api;else root.ArcadeNewYorkWar=api;
})(typeof window!=='undefined'?window:globalThis);
