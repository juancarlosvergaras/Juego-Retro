(function(root){
 'use strict';const Dano=typeof module!=='undefined'&&module.exports?require('./dano.js'):root.ArcadeDamage;
 // Subjefe de la misión 04: el Buitre, helicóptero de asalto del Consorcio con un artillero en la
 // puerta. Primero dispara el artillero y el piloto suelta bombas; cuando el artillero cae a la
 // calzada, el aparato se vuelve hacia el cazador y ataca con cohetes y pasadas bajas. Al final
 // pierde el control, gira y se estrella. Mientras dura, la autopista corre pero no se avanza.
 const common=typeof module!=='undefined'&&module.exports;
 const Grenades=common?require('./grenades'):root.ArcadeGrenades;
 const tune=(id,fallback)=>root.ArcadeBalance?.get?.(id)??fallback;
 const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),ease=u=>{u=clamp(u,0,1);return u*u*(3-2*u);};
 const rnd=v=>{const q=Math.sin(v*127.1+311.7)*43758.5453;return q-Math.floor(q);};
 const AT=4400,ID='road-chopper',GUNNER='road-gunner',HULL=150,CREW=20,LANES=[366,414,462],ROAD=360;
 // Hoja helicoptero-negro.webp: la misma proyección con la que se modeló.
 const CELL=[420,190],CENTER=[210,104],PITCH=7*Math.PI/180,K=1.24;
 const MAST=[3,68,0],FAN=[-176,23,0],SILL=[34,-33,36],CHIN=[144,-45,0],PODS=[[24,-32,55],[24,-32,-55]],TOBERAS=[[-66,50,20],[-66,50,-20]];
 const ARRIVE=3.2,TURN=1.5,CRASH=2.3,WRECK=3;
 // Un punto del modelo, en píxeles desde el centro del casco, con su cercanía.
 function project([x,y,z],yaw){
  const a=-yaw*Math.PI/180,c=Math.cos(a),s=Math.sin(a),p=Math.sin(PITCH),q=Math.cos(PITCH);
  return{x:x*c-z*s,y:x*s*p-y*q+z*c*p,near:x*s*q+y*p+z*c*q};
 }
 function at(n,point){const q=project(point,n.yaw),c=Math.cos(n.tilt),s=Math.sin(n.tilt);return{x:n.cx+q.x*c-q.y*s,y:n.cy+q.x*s+q.y*c};}
 const frameOf=yaw=>((Math.round(yaw/15)%24)+24)%24;
 // Caja de impacto: se estrecha cuando el aparato está de frente. y es la panza, como en el resto de la carretera.
 function settle(n){const side=Math.abs(Math.cos(n.yaw*Math.PI/180));n.w=96+168*side;n.h=88;n.x=n.cx+Math.cos(n.yaw*Math.PI/180)*30;n.y=n.cy+44;return n;}
 function create(s){
  const hp=HULL*s.difficulty,crew=CREW*s.difficulty;
  const hull=settle({id:ID,kind:'road',type:'gunship',chopper:true,cx:-270,cy:120,yaw:0,tilt:.16,hp,maxHp:hp,phase:'arrive',age:0,clock:0,cycle:0,shot:0,shots:0,hit:0,frozen:0,slow:0,flash:0,death:0,targetX:690,smoke:0});
  const man={id:GUNNER,kind:'road',type:'gunner',chopper:true,x:0,y:0,w:46,h:60,hp:crew,maxHp:crew,age:0,hit:0,frozen:0,slow:0,flash:0,death:0,burst:0,angle:.5,aimX:200,aimY:370,falling:null};
  hull.man=man;seat(hull,man);return[hull,man];
 }
 function seat(n,man){const q=at(n,SILL);man.x=q.x;man.y=q.y;}
 // Arma del artillero: gira sobre su afuste y mira hacia atrás, a la izquierda.
 function gun(man){
  const pivot={x:man.x-15.6*K,y:man.y-28.2*K},angle=clamp(Math.atan2(man.aimY-pivot.y,pivot.x-man.aimX),-.2,1.25);
  return{pivot,angle,x:pivot.x-Math.cos(angle)*30*K,y:pivot.y+Math.sin(angle)*30*K};
 }
 function next(n,phase){n.phase=phase;n.age=0;n.shot=0;n.shots=0;}
 const lanesAway=(lane)=>LANES.map((y,i)=>({y,i,d:Math.abs(y-lane)})).sort((a,b)=>a.d-b.d);
 // `tools`: event, burst, parts, hurt y supply de road-war.js.
 function update(s,p,e,dt,tools){
  const n=s.enemies.find(q=>q.type==='gunship'),man=s.enemies.find(q=>q.type==='gunner');
  if(man)updateGunner(s,man,n,p,dt,tools);
  if(!n)return;
  n.clock+=dt;n.hit=Math.max(0,n.hit-dt);n.flash=Math.max(0,n.flash-dt);n.shock=Math.max(0,(n.shock||0)-dt);n.slow=Math.max(0,n.slow-dt);n.frozen=Math.max(0,n.frozen-dt);
  if(n.poison>0&&n.hp>0){n.poison-=dt;n.hp=Math.max(0,n.hp-dt*.6);}
  const alive=man&&!man.falling;
  if(n.hp<=0&&n.phase!=='crash'&&n.phase!=='wreck'){
   if(alive)drop(s,man,tools);
   next(n,'crash');n.from={x:n.cx,y:n.cy,yaw:n.yaw};n.death=0;s.bullets=s.bullets.filter(b=>!b.enemy);
   tools.event(s,'chopperHit',{x:n.cx});tools.burst(s,n.cx-60,n.cy-10,110);
  }
  if(n.phase==='crash'||n.phase==='wreck'){fall(s,n,dt,tools);settle(n);return;}
  // A medio casco una explosión en la cabina también saca al artillero.
  if(alive&&n.hp<=n.maxHp*.5){tools.burst(s,man.x,man.y-30,70);drop(s,man,tools);}
  const still=n.frozen>0||p.cloak>0,rate=(n.slow>0?.5:1)*tune('bosses.speed',1),d=still?0:dt*rate;n.age+=d;
  const sway=Math.sin(n.clock*1.3)*16+Math.sin(n.clock*.7)*12,bob=Math.sin(n.clock*2.1)*5;
  let tx=n.targetX+sway,ty=168+bob,lean=.03;
  if(n.phase==='arrive'){
   // Llega por detrás, adelanta a la moto y frena levantando el morro.
   const u=ease(n.age/ARRIVE);n.cx=-270+(690+270)*u;n.cy=112+56*ease((n.age-1.2)/2);n.tilt=.17*(1-ease((n.age-1.4)/.9))-.13*Math.sin(Math.PI*clamp((n.age-1.7)/1.4,0,1));
   settle(n);if(n.age>=ARRIVE)next(n,alive?'burst':'turn');if(alive)seat(n,man);return;
  }
  if(n.phase!=='turn'&&!alive&&n.yaw<=0&&n.yaw>-180){next(n,'turn');tools.event(s,'chopperTurn');}
  if(n.phase==='turn'){const u=ease(n.age/TURN);n.yaw=-180*u;tx=700;ty=150-30*Math.sin(Math.PI*u);lean=-.05;if(n.age>=TURN){n.yaw=-180;next(n,'rockets');}}
  else if(n.phase==='burst'){
   // Dos ráfagas, cada una con su aviso: la línea roja marca dónde va a caer.
   n.targetX=690;if(n.age>5){next(n,'bombs');n.pass=null;tools.event(s,'warning',{text:'¡BOMBAS! Busca el carril libre'});}
  }else if(n.phase==='bombs'){
   const u=n.age/4.6;tx=u<.18?760:u<.72?760-620*ease((u-.18)/.54):140+550*ease((u-.72)/.28);ty=138+bob;lean=u<.18?.08:u<.72?-.09:.13;
   // La carga cae en dos carriles; el tercero, distinto cada vez, queda libre.
   if(n.pass===null){const order=lanesAway(p.lane);n.pass=n.cycle%2?order[0].i:order[1].i;}
   n.shot-=d;if(u>.2&&u<.7&&n.shot<=0&&n.shots<6){n.shot=.4;const open=LANES.filter((_,i)=>i!==n.pass),lane=open[n.shots%2];n.shots++;bomb(s,n,lane,tools);}
   if(u>=1){n.cycle++;next(n,'burst');}
  }else if(n.phase==='rockets'){
   tx=715;n.yaw+=(-180-n.yaw)*Math.min(1,dt*6);lean=.06;
   if(n.age>.35&&!n.lock){n.lock=[p.lane,LANES.reduce((a,b)=>Math.abs(b-p.lane)>Math.abs(a-p.lane)?b:a)].map((lane,i)=>({lane,x:clamp(p.x+(i?90:0),110,560)}));tools.event(s,'warning',{text:'¡COHETES! Sal de la marca'});}
   n.shot-=d;if(n.lock&&n.age>1.35&&n.shots<4&&n.shot<=0){n.shot=.22;const k=n.shots%2,mark=n.lock[k],from=at(n,PODS[k]),y=mark.lane-6,len=Math.hypot(mark.x-from.x,y-from.y)||1,v=430*tune('enemies.bullet',1);n.shots++;
    s.bullets.push({x:from.x,y:from.y,vx:(mark.x-from.x)/len*v,vy:(y-from.y)/len*v,enemy:true,tankMissile:true,life:4,age:0,damage:Dano.foe.chopperRocket,ground:y});n.flash=.14;n.podFlash=k;tools.event(s,'attack',{sound:'rocket'});}
   if(n.age>3.4){n.lock=null;next(n,'strafe');}
  }else if(n.phase==='strafe'){
   // Pasada baja: es cuando también alcanzan las garras y los puños.
   const u=n.age/4.2,low=ease(u/.22)*(1-ease((u-.8)/.2));tx=690-70*low;ty=168+128*low+bob*(1-low);lean=.1*low;n.yaw+=(-180-n.yaw)*Math.min(1,dt*6);
   n.shot-=d;if(u>.3&&u<.78&&n.shot<=0){n.shot=.13*tune('bosses.reload',1);const from=at(n,CHIN),sweep=(u-.3)/.48,y=LANES[0]-60+Math.abs(Math.sin(sweep*Math.PI*1.5))*140,dx=60-from.x,dy=y-from.y,len=Math.hypot(dx,dy)||1,v=330*tune('enemies.bullet',1);
    s.bullets.push({x:from.x,y:from.y,vx:dx/len*v,vy:dy/len*v,enemy:true,life:4,damage:Dano.foe.chopperGun});n.flash=.1;n.podFlash=-1;if(n.shots++%3===0)tools.event(s,'attack',{sound:'rifle'});}
   if(u>=1){n.cycle++;next(n,'rockets');}
  }
  if(!still){
   const k=Math.min(1,dt*(n.phase==='bombs'?6:2.6)*(n.slow>0?.5:1)),before=n.cx;n.cx+=(tx-n.cx)*k;n.cy+=(ty-n.cy)*k;
   const hurtWobble=n.hp<n.maxHp*.25?Math.sin(n.clock*9)*.03:0,face=n.yaw<=-90?-1:1;
   n.tilt+=(lean*face+clamp((n.cx-before)/Math.max(dt,.001)*.00018,-.09,.09)+hurtWobble-n.tilt)*Math.min(1,dt*5);
  }
  settle(n);if(alive){seat(n,man);if(n.phase==='burst'&&!still)shootFromDoor(s,n,man,p,d,tools);else{man.warn=0;track(man,p,dt*.6);}}
 }
 function track(man,p,dt){const k=Math.min(1,dt*3.4);man.aimX+=(p.x-man.aimX)*k;man.aimY+=(p.y-44-man.aimY)*k;man.angle=gun(man).angle;}
 function shootFromDoor(s,n,man,p,dt,tools){
  const beat=n.age%2.5;man.warn=0;
  if(beat<.95){track(man,p,dt*1.5);man.warn=clamp((beat-.25)/.7,0,1);man.shot=0;return;}
  if(beat>1.95)return;
  // En la ráfaga el arma ya no sigue: se mueve hacia donde va el cazador, despacio.
  track(man,p,dt*.32);man.shot-=dt;if(man.shot>0)return;
  man.shot=.115*tune('bosses.reload',1);const g=gun(man),v=300*tune('enemies.bullet',1),spread=(rnd(++man.burst*3.7)-.5)*.07,a=g.angle+spread;
  s.bullets.push({x:g.x,y:g.y,vx:-Math.cos(a)*v,vy:Math.sin(a)*v,enemy:true,life:4,damage:Dano.foe.rifle});man.flash=.07;if(man.burst%2)tools.event(s,'attack',{sound:'rifle'});
 }
 function bomb(s,n,lane,tools){
  const flight=.62,fuse=.62,from={x:n.cx-10,y:n.cy+46},x=clamp(n.cx-30,70,880);
  s.grenades.push(Object.assign(Grenades.lob(s.scroll+from.x,lane,lane-from.y,s.scroll+x+ROAD*(flight+fuse),lane,58,{flight,fuse,depth:.52,rise:0}),{bomb:true}));tools.event(s,'mine');
 }
 // El artillero pierde pie, cae girando, rebota en el asfalto y se queda atrás con la calzada.
 function drop(s,man,tools){
  if(man.falling)return;man.hp=0;man.warn=0;man.flash=0;man.falling={age:0,vx:-34,vy:-150,spin:0,bounces:0,ground:LANES[1]+14,slide:0};
  tools.event(s,'gunnerDown',{x:man.x});tools.supply(s,'health',0,'chopper-first-aid',1040,LANES[1]);
  if(!s.awarded.has(GUNNER)){s.awarded.add(GUNNER);tools.event(s,'points',{id:GUNNER,amount:500,text:'Artillero abatido',x:man.x});}
 }
 function updateGunner(s,man,n,p,dt,tools){
  man.age+=dt;man.hit=Math.max(0,man.hit-dt);man.flash=Math.max(0,man.flash-dt);man.frozen=Math.max(0,man.frozen-dt);man.slow=Math.max(0,man.slow-dt);
  if(man.poison>0&&man.hp>0){man.poison-=dt;man.hp=Math.max(0,man.hp-dt*.6);}
  if(man.hp<=0&&!man.falling)drop(s,man,tools);
  const f=man.falling;if(!f)return;f.age+=dt;
  if(f.rest===undefined){
   f.vy+=620*dt;man.x+=f.vx*dt;man.y+=f.vy*dt;f.spin-=(f.bounces?9:5.4)*dt;
   if(man.y>=f.ground&&f.vy>0){man.y=f.ground;tools.burst(s,man.x,f.ground,f.bounces?26:40,'dust');if(!f.bounces)tools.event(s,'bodyFall',{x:man.x});f.bounces++;
    // Al tocar el suelo lo arrastra la calzada: lo que pierde de salto lo gana hacia atrás.
    if(f.bounces<3){f.vy=-190/f.bounces;f.vx=-190*f.bounces;}else{f.rest=f.age;f.vy=0;}}
  }else man.x-=ROAD*dt;
  if(man.x<-120)man.gone=true;
 }
 // Caída: humo, giros cada vez más rápidos y un golpe contra la calzada que lo deja en llamas.
 function fall(s,n,dt,tools){
  n.age+=dt;n.death=0;
  if(n.phase==='crash'){
   const u=clamp(n.age/CRASH,0,1);n.yaw=n.from.yaw-1150*u*u;n.cx=n.from.x-90*u+Math.sin(n.age*7)*22*(1-u);n.cy=n.from.y-34*Math.sin(Math.PI*Math.min(1,u*1.5))*(u<.67?1:0)+(396-n.from.y)*u*u*u;
   n.tilt=Math.sin(n.age*8)*.16*(1-u)+.3*u;
   const beat=Math.floor(n.age/.36);if(beat!==n.beat){n.beat=beat;tools.burst(s,n.cx+(rnd(beat)-.5)*150,n.cy-10+(rnd(beat+7)-.5)*50,58);tools.event(s,'chopperBlast',{x:n.cx});}
   if(u>=1){next(n,'wreck');n.yaw=Math.round(n.yaw/15)*15;n.cy=396;tools.burst(s,n.cx,n.cy-10,210);tools.burst(s,n.cx-90,n.cy+10,120);tools.burst(s,n.cx+90,n.cy+6,130);tools.parts(s,{x:n.cx,y:430,w:240,h:90,type:'rig'},10);tools.event(s,'chopperCrash',{x:n.cx});
    if(!s.awarded.has(ID)){s.awarded.add(ID);tools.event(s,'points',{id:ID,amount:2500,text:'El Buitre ha caído',x:n.cx});}
    tools.supply(s,'health',0,'chopper-health',1010,LANES[0]);tools.supply(s,'ammo',5,'chopper-ammo',1110,LANES[1]);tools.supply(s,'ammo',4,'chopper-shells',1210,LANES[2]);}
   return;
  }
  // Los restos patinan un instante y la calzada se los lleva.
  n.cx-=ROAD*ease(n.age/.7)*dt;n.tilt+=(.2-n.tilt)*Math.min(1,dt*6);if(n.age>WRECK||n.cx<-330)n.gone=true;
 }
 const fighting=s=>s.enemies.some(n=>n.type==='gunship'&&n.phase!=='wreck');
 // Entra al llegar a su kilómetro, una sola vez por partida.
 function due(s,old){return !s.awarded.has(ID)&&!s.boss.active&&old<=AT&&s.distance>=AT&&!s.enemies.some(n=>n.type==='gunship');}
 function lights(s){
  const list=[];for(const n of s.enemies){if(n.type!=='gunship')continue;
   const tail=at(n,[-200,78,0]),blink=Math.floor(n.clock*3)%2?1:.25;list.push({...tail,r:34,a:.4*blink,glow:'255,70,56',ga:.4*blink},{x:n.cx,y:n.cy,r:190,a:.5});
   if(n.man&&!n.man.falling&&n.yaw===0){const d=at(n,[16,10,36]);list.push({...d,r:60,a:.6,glow:'255,60,46',ga:.16});if(n.man.flash>0){const g=gun(n.man);list.push({x:g.x,y:g.y,r:120,a:.9,glow:'255,206,130',ga:.34});}}
   if(n.flash>0){const g=at(n,n.podFlash>=0?PODS[n.podFlash]:CHIN);list.push({...g,r:130,a:.9,glow:'255,190,110',ga:.34});}
   if(n.phase==='crash'||n.phase==='wreck'||n.hp<n.maxHp*.35)list.push({x:n.cx-20,y:n.cy-20,r:n.phase==='wreck'?230:140,a:.8,glow:'255,150,70',ga:.26+.08*Math.sin(n.clock*23)});
   if(n.phase==='strafe'||n.phase==='rockets'){const c=at(n,[133,-31,3]);list.push({...c,r:46,a:.6,glow:'255,60,46',ga:.4});}}
  return list;
 }

 // ── Dibujo ──
 function draw(c,n,s,images){
  const art=images.gunship;if(!art)return;const wreck=n.phase==='wreck',falling=n.phase==='crash',Fire=root.ArcadeAirMecha,f=frameOf(n.yaw),up=clamp((430-n.cy)/300,0,1);
  // Sombra y polvo que levanta el rotor: crecen cuando baja.
  const sw=n.w*(1.05-.35*up);c.fillStyle='rgba(8,12,16,'+(.42-.24*up).toFixed(3)+')';c.fillRect(Math.round(n.cx-sw*.5),424,Math.round(sw),4);c.fillRect(Math.round(n.cx-sw*.38),421,Math.round(sw*.76),10);
  if(!wreck)for(let i=0;i<14;i++){const u=(n.clock*1.5+i/14)%1,side=i%2?1:-1,k=(1-u)*(.5-.34*up);c.fillStyle='rgba(206,186,150,'+k.toFixed(3)+')';const r=3+u*7;c.fillRect(Math.round(n.cx+side*(24+u*(170-60*up))-n.clock*0-u*40-r),Math.round(428-u*18+i%3*9-r*.5),Math.round(r*2),Math.round(r));}
  // Humo de las toberas; negro y con fuego cuando el casco va cediendo.
  const worn=1-n.hp/n.maxHp;
  for(const t of TOBERAS){const q=at(n,t);for(let i=0;i<4;i++){const u=(n.clock*3+i/4)%1;c.fillStyle='rgba(60,58,66,'+(.26*(1-u)).toFixed(3)+')';const r=2+u*5;c.fillRect(Math.round(q.x-u*34*(n.yaw<-90?-1:1)-r),Math.round(q.y-u*10-r),Math.round(r*2),Math.round(r*2));}}
  c.save();c.translate(Math.round(n.cx),Math.round(n.cy));c.rotate(n.tilt);
  const x=f%6*CELL[0],y=Math.floor(f/6)*CELL[1];
  if(n.hit>0)root.ArcadeImpact.hitSprite(c,n.hit,art,x,y,...CELL,-CENTER[0],-CENTER[1],...CELL);else c.drawImage(art,x,y,...CELL,-CENTER[0],-CENTER[1],...CELL);
  if(wreck||falling){c.globalCompositeOperation='source-over';}
  // Rotor de cola dentro de su aro, aplastado según el rumbo.
  const yaw=f*15,side=Math.cos(yaw*Math.PI/180);if(Math.abs(side)>.2&&!wreck){const q=project([FAN[0],FAN[1],side>0?4:-4],yaw),w=52*Math.abs(side);c.drawImage(art,1600+Math.floor(n.clock*40)%8*52,760,52,52,Math.round(q.x-w/2),Math.round(q.y-26),w,52);}
  const m=project(MAST,yaw),turn=wreck?3:Math.floor(n.clock*(falling?7:11.5)*16)%16;
  c.drawImage(art,turn%4*400,760+Math.floor(turn/4)*44,400,44,Math.round(m.x-200),Math.round(m.y-22),400,44);
  c.restore();
  if(n.phase==='strafe'&&n.flash>0||n.phase==='rockets'&&n.flash>0){const g=at(n,n.podFlash>=0?PODS[n.podFlash]:CHIN);root.ArcadeBossAttackSprites?.draw(c,'blast',.14-n.flash,g.x,g.y,n.podFlash>=0?40:28,n.podFlash>=0?30:20,{duration:.14,loop:false});}
  if(Fire&&(worn>.45||wreck||falling)){const q=at(n,[-20,46,10]),z=at(n,[40,30,20]);c.save();c.globalAlpha=wreck||falling?1:clamp((worn-.45)*2.2,.25,1);Fire.smoke(c,q.x,q.y,n.clock,3,.5+worn*.5);c.restore();
   if(worn>.72||wreck||falling){Fire.flame(c,q.x,q.y+4,wreck?1.7:1,n.clock,5);if(wreck||falling){Fire.flame(c,z.x,z.y+8,1.5,n.clock,23);const t=at(n,[-110,12,0]);Fire.flame(c,t.x,t.y+6,1.2,n.clock,41);Fire.smoke(c,z.x,z.y,n.clock,9,1);}}}
  if(n.phase==='rockets'&&n.lock&&n.shots<4)for(const mark of n.lock){const k=clamp(n.age-.35,0,1);Grenades.ring(c,mark.x,mark.lane,60-14*k,24-6*k,n.age);c.fillStyle='rgba(255,190,150,'+(.35+.3*Math.sin(n.age*20)).toFixed(3)+')';c.fillRect(Math.round(mark.x-9),Math.round(mark.lane),18,2);c.fillRect(Math.round(mark.x-1),Math.round(mark.lane-5),2,12);}
 }
 function drawGunner(c,man,s,images){
  const f=man.falling;
  if(f){
   const sheet=images.thrown;if(!sheet)return;const poses=[[19,378,243,250],[315,380,272,234],[625,427,274,187],[946,526,289,106]],lying=f.rest!==undefined,index=lying?3:f.age<.16?0:f.bounces?2:1,q=poses[index],k=.19*K*1.12;
   if(man.y>330){const u=clamp((man.y-330)/90,0,1);c.fillStyle='rgba(8,12,16,'+(.4*u).toFixed(3)+')';c.fillRect(Math.round(man.x-26),f.ground-1,52,4);}
   c.save();c.translate(Math.round(man.x),Math.round(man.y-(lying?0:26)));if(!lying)c.rotate(f.spin);c.scale(-1,1);c.drawImage(sheet,...q,-q[2]*k/2,lying?-q[3]*k+4:-q[3]*k/2,q[2]*k,q[3]*k);c.restore();
   if(lying)for(let i=0;i<6;i++){const u=(man.age*3+i/6)%1;c.fillStyle='rgba(204,180,140,'+(.45*(1-u)).toFixed(3)+')';const r=2+u*6;c.fillRect(Math.round(man.x+20+u*46-r),Math.round(f.ground-3-u*12-r),Math.round(r*2),Math.round(r*1.4));}
   return;
  }
  const g=gun(man);
  if(man.warn>0){const reach=clamp((LANES[1]-g.y)/Math.max(.12,Math.sin(g.angle)),80,900);c.save();c.globalAlpha=(.25+.45*man.warn)*(Math.floor(man.age*18)%3?1:.45);c.strokeStyle='#ff4d42';c.lineWidth=man.warn>.7?2:1;c.beginPath();c.moveTo(g.x,g.y);c.lineTo(g.x-Math.cos(g.angle)*reach,g.y+Math.sin(g.angle)*reach);c.stroke();c.restore();}
  c.save();c.translate(Math.round(man.x),Math.round(man.y));c.scale(K,K);
  root.ArcadeEnemySpecialists?.draw(c,{kind:'turret',x:0,y:0,facing:-1,hp:man.hp,hit:man.hit,flash:man.flash,burst:man.burst,shot:0,alert:true,death:0,turretAim:{angle:g.angle,x:(g.x-man.x)/K,y:(g.y-man.y)/K}},{turret:images.doorgun});
  c.restore();
  if(man.flash>0)root.ArcadeBossAttackSprites?.draw(c,'blast',.07-man.flash,g.x-Math.cos(g.angle)*10,g.y+Math.sin(g.angle)*10,34,24,{duration:.07,loop:false});
 }
 const api={AT,ID,GUNNER,HULL,CREW,ARRIVE,TURN,CRASH,CELL,CENTER,project,at,frameOf,gun,create,update,due,fighting,lights,draw,drawGunner,drop};
 if(common)module.exports=api;else root.ArcadeRoadChopper=api;
})(typeof window!=='undefined'?window:globalThis);
