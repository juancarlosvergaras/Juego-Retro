(function(root){
  'use strict';
  const node=typeof module!=='undefined'&&module.exports;
  const Rig=node?require('./oil-rig'):root.ArcadeOilRig,Patrol=node?require('./delta-patrol'):root.ArcadeDeltaPatrol,Traffic=node?require('./delta-traffic'):root.ArcadeDeltaTraffic;
  const Cenit=node?require('./cenit-combat'):root.ArcadeCenit,Ala=node?require('./cenit-ala'):root.ArcadeCenitAla,Puerto=node?require('./cenit-puerto'):root.ArcadeCenitPuerto;
  // Altura de la cámara cenital sobre el avión: la usan el dibujo y la puntería.
  const OVER=92;
  const Stage=node?require('./delta-stage'):root.ArcadeDeltaStage,Sky=node?require('./cenit-stage'):root.ArcadeCenitStage;
  // Ajustes de balance (balance.js): sin esa tabla se usa el valor escrito aquí.
  const tune=(id,fallback=1)=>root.ArcadeBalance?.get?.(id)??fallback;
  // El escudo del revisor (ventaja secreta) también protege a la lancha y al avión.
  const guard=()=>(node?require('./secrets'):root.ArcadeSecrets)?.guard?.()??1;
  const TAU=2*Math.PI,clamp=(n,a,b)=>Math.max(a,Math.min(b,n)),mix=(a,b,t)=>a+(b-a)*t;
  const ease=t=>{t=clamp(t,0,1);return t*t*(3-2*t);};
  const approach=(a,b,rate,dt)=>mix(a,b,1-Math.exp(-rate*dt));
  const angle=a=>Math.atan2(Math.sin(a),Math.cos(a));
  const riverLength=9600,turnAt=6700,orbitLength=360,WAVES=Math.floor(turnAt/555)+7;
  const center=z=>34*Math.sin(z/155)+49*Math.sin(z/365+.6);
  const canal=z=>ease((z-2920)/450)*ease((6700-z)/450);
  const breadth=z=>mix(51+6*Math.sin(z/275),36+5*Math.sin(z/210),canal(z));
  const swell=(x,z,t)=>.50*Math.sin(z*.079-t*2.1)+.26*Math.sin(x*.21+z*.033-t*2.7);
  const items=[];
  for(let k=0;k<36;k++){
    const z=235+k*255,side=[-1,1,1,-1,-1,1][k%6],lane=side*(12+5*Math.sin(k*1.7));

    if(k%3===1)items.push({id:'ramp'+k,kind:'ramp',z:z+108,x:center(z+108)+lane});
    if(k>1&&k%3!==0)items.push({id:'mine'+k,kind:'mine',z:z+70,x:center(z+70)-lane*.7});
  }
  function create(level,difficulty=1){
    return {level,difficulty,phase:'play',t:0,route:0,checkpoint:0,score:0,awards:new Set(),events:[],fx:[],hp:100,grace:0,
      player:{x:level===9?center(0):0,y:level===9?0:34,z:0,yaw:0,pitch:0,roll:0},
      speed:level===9?53:70,lane:0,slide:0,air:0,vy:0,boost:1,boosting:false,usingBoost:false,
      rivals:[],wave:0,rig:null,
      blend:0,lead:0,nextWave:0,enemies:[],shots:[],nextId:1,gun:0,missile:0,locked:null,lockTime:0,
      tramo:2,puerto:null,flightTime:0,carrier:false,kills:0,bonusMessage:0,shieldFlash:0,sites:level===10?surface(difficulty):[],blind:0};
  }
  // Antenas y baterías del archipiélago: los blancos de superficie de la vista cenital.
  function surface(difficulty){return Sky.SITES.map(n=>{const hp=Math.ceil(n.hp*difficulty);return{...n,y:2,hp,maxHp:hp,flash:0,fire:1.2,turn:0};});}
  function award(s,id,points){
    if(s.awards.has(id))return;s.awards.add(id);s.score+=points;s.events.push({type:'points',points,id});
  }
  function cue(s,text){s.events.push({type:'radio',text});}
  function checkpoint(s,value,text){if(s.checkpoint>=value)return;s.checkpoint=value;cue(s,text);s.events.push({type:'checkpoint'});}
  function burst(s,obj,color,count=12){
    for(let i=0;i<count;i++){const a=i*2.399+s.t,n=(i%5+2)*1.6;
      s.fx.push({x:obj.x,y:obj.y||1,z:obj.z,vx:Math.cos(a)*n,vy:2+i%7,vz:Math.sin(a)*n,life:.48+i%6*.12,max:1.15,color});}
  }
  function hurt(s,dmg,source='Impacto',side=0){
    if(s.grace>0||s.god||s.phase!=='play')return;
    const before=s.hp;
    s.hp=Math.max(0,s.hp-dmg*(s.harm??s.difficulty)/(s.kit?.armor||1)/tune('vehicles.armor'));s.grace=1.35*tune('player.grace')*guard();s.shieldFlash=.35;
    s.impact={source,side:Math.sign(side),loss:before-s.hp,until:s.t+1.2};
    if(s.level===9&&!s.rig){
      // Chispas del casco y agua levantada, del lado del golpe y por delante de la lancha.
      const at={x:s.player.x+Math.sign(side)*2.2,y:1.8,z:s.player.z-1.4};burst(s,at,'#ffe2a6',9);burst(s,{...at,y:.4},'#dcfff6',9);
      jolt(s,Math.sign(side)||(s.t%2<1?1:-1),clamp((before-s.hp)/12,.6,1.5));
    }
    s.events.push({type:'hurt'});
    if(!s.hp){s.reason=s.rig?'Cap ha caído en la plataforma.':s.level===9?'El casco no resistió el impacto.':'El interceptor perdió el blindaje.';s.phase='lost';s.events.push({type:'lost'});}
  }
  // Sacudida del casco: se inclina hacia el lado contrario del golpe, cabecea y vuelve a su sitio.
  function jolt(s,side,power){if((s.jolt?.power||0)*Math.exp(-(s.jolt?.t||9)*4)<power)s.jolt={t:0,side,power};}
  function win(s){
    if(s.phase!=='play')return;s.phase='won';award(s,'finish',s.level===9?3200:6500);s.events.push({type:'won'});
  }
  function waterTrail(boat,time,yaw,air=0){
    const trail=boat.wakeTrail||(boat.wakeTrail=[]);
    if(trail.length&&time-trail[0].t<.055)return;
    trail.unshift({x:boat.x-Math.sin(yaw)*2.4,z:boat.z-Math.cos(yaw)*2.4,yaw,t:time,wet:air<.45});
    if(trail.length>19)trail.pop();
  }
  function position(s){return 1+s.rivals.filter(r=>r.z>s.route).length;}
  function approachRig(z){return ease((z-riverLength+215)/215);}
  // Los primeros segundos son la salida del muelle: el guion lleva el casco y la partida
  // empieza con la posición, la velocidad y la cámara en las que termina.
  function depart(s,dt){
    const t=s.opening=Math.min(Stage.INTRO,s.opening+dt),scene=Stage.intro(t),p=s.player;
    s.route=scene.route;s.speed=scene.speed;p.z=s.route;p.x=center(s.route)+s.lane;p.y=swell(p.x,p.z,s.t);
    p.yaw=Math.atan2(center(s.route+4)-center(s.route-4),8)*clamp(s.speed/20,0,1);p.pitch=.045*Math.cos(s.route*.079-s.t*2.1)*clamp(s.speed/40,0,1)+.09*(scene.speed/Stage.CRUISE)*(1-scene.near);p.roll=.03*Math.sin(s.t*1.4);
    if(s.speed>6)waterTrail(p,s.t,p.yaw);
    if(t>=Stage.INTRO){delete s.opening;s.events.push({type:'departed'});}
  }
  function skipDeparture(s){if(s.opening==null)return;const sky=s.level===10;s.opening=(sky?Sky:Stage).INTRO-1e-6;(sky?takeOff:depart)(s,1e-3);}
  // Misión 10: el guion lleva el avión desde la pista hasta la altura y la velocidad de la partida.
  function takeOff(s,dt){
    const t=s.opening=Math.min(Sky.INTRO,s.opening+dt),scene=Sky.intro(t),p=s.player;
    s.route=scene.z;s.speed=scene.speed;Object.assign(p,{x:scene.x,y:scene.y,z:scene.z,yaw:0,pitch:scene.pitch,roll:scene.roll});
    if(t>=Sky.INTRO){delete s.opening;Object.assign(p,{x:0,y:34,z:0,pitch:0,roll:0});s.route=0;s.speed=70;s.events.push({type:'departed'});}
  }
  // Y la vuelta a casa: el avión vuela solo mientras la fortaleza cae al mar.
  function homeward(s,dt,wet){
    if(!s.exit)s.exit=Sky.plan(s.player,wet);
    s.t+=dt;s.ending=Math.min(Sky.ENDING,(s.ending||0)+dt);s.speed=Sky.fly(s.player,s.exit,s.ending,dt);s.route+=s.speed*dt;s.shots=[];
    for(const n of s.enemies)if(n.defeat!=null)n.defeat+=dt;
    s.enemies=s.enemies.filter(n=>n.defeat!=null);
    fade(s,dt);
  }
  function boat(s,i,dt){
    const p=s.player,old=s.route,steer=i.x||0;
    const docking=approachRig(old);
    if(!i.boost)s.usingBoost=false;
    s.boosting=!!i.boost&&!s.usingBoost&&s.boost>0&&!docking;
    s.boost=clamp(s.boost+(s.boosting?-.31:.055*tune('vehicles.turbo'))*dt,0,1);if(!s.boost)s.usingBoost=true;
    const target=s.boosting?142:i.y<-.25?106:i.y>.25?63:92;
    s.speed=approach(s.speed,mix(target*(s.kit?.engine||1)*tune('vehicles.speed'),15,docking),docking?3.8:s.boosting?2.8:1.25,dt);
    s.slide=approach(s.slide,steer*(s.air>0?32:54)*tune('vehicles.steer'),s.air>0?1.2:4.1,dt);
    s.route=Math.min(riverLength,s.route+s.speed*dt);
    s.lane+=(s.slide*dt-.78*(center(s.route)-center(old)))*(1-docking);
    if(docking)s.lane=approach(s.lane,0,2.6*docking,dt);
    const width=breadth(s.route)-3;
    if(Math.abs(s.lane)>width){s.lane=clamp(s.lane,-width,width);s.slide*=-.28;s.speed=Math.min(s.speed,74);hurt(s,10,'Orilla',s.lane);}
    p.x=center(s.route)+s.lane;p.z=s.route;
    const water=swell(p.x,p.z,s.t);
    // El vuelo se integra en altura absoluta. Una ola no levanta el casco en el aire.
    if(s.air>0||s.vy>0){
      const height=(s.flightY??p.y)+s.vy*dt-12*dt*dt;
      s.vy-=24*dt;s.flightY=height;s.air=Math.max(0,height-water);
      if(!s.air){
        s.landing=.55;s.vy=0;delete s.flightY;
        s.events.push({type:'splash'});burst(s,{...p,y:water},'#d3f7e8',20);
      }
    }
    s.landing=Math.max(0,(s.landing||0)-dt);
    const ramp=items.find(o=>o.kind==='ramp'&&o.z>=s.route&&o.z-s.route<14&&Math.abs(p.x-o.x)<7);
    const lift=ramp?2.1*(1-(ramp.z-s.route)/14):0;
    p.yaw=Math.atan2(center(s.route+4)-center(s.route-4),8)+s.slide*.008*(1-docking);
    p.roll=approach(p.roll,(-steer*.26+Math.sin(s.route*.09)*.035)*(1-docking),5,dt);
    for(const obj of items){
      if(obj.z<old||obj.z>=s.route)continue;
      const dx=Math.abs(p.x-obj.x);
      if(obj.kind==='ramp'&&dx<7&&s.air<1){
        s.vy=4.8+s.speed*.034;s.air=2.1;s.flightY=water+s.air;
        award(s,obj.id,260);s.events.push({type:'jump'});
      }
      if(obj.kind==='mine'&&!s.awards.has(obj.id)&&dx<5&&s.air<2.5)strikeMine(obj);
    }
    // Las que suelta la patrullera insignia flotan igual, pero no están en el mapa.
    for(const obj of s.mines||[]){
      obj.age+=dt;obj.y=swell(obj.x,obj.z,s.t);
      if(obj.z>=old&&obj.z<s.route&&Math.abs(p.x-obj.x)<5&&s.air<2.5){obj.gone=true;strikeMine(obj);}
    }
    if(s.mines)s.mines=s.mines.filter(obj=>!obj.gone&&obj.z>s.route-20);
    function strikeMine(obj){hurt(s,19,'Mina',obj.x-p.x);s.speed*=.76;burst(s,p,'#ffad64');}
    // La caja 13 sigue un rato la corriente antes de quedar atrás.
    if(s.crate){s.crate.age+=dt;s.crate.z+=s.speed*.9*Math.max(0,1-s.crate.age/4)*dt;s.crate.x+=(center(s.crate.z)+5-s.crate.x)*Math.min(1,dt*2);s.crate.y=swell(s.crate.x,s.crate.z,s.t);if(s.crate.z<s.route-25)delete s.crate;}
    const elevation=Math.max(lift,s.air);
    const rebound=Math.sin((.55-s.landing)*16)*s.landing;
    p.y=water+elevation-rebound*.55;
    const pitch=s.air>0?clamp(Math.atan2(s.vy,s.speed)*1.6,-.19,.19):lift>0?.15:.045*Math.cos(s.route*.079-s.t*2.1)-rebound*.18;
    p.pitch=approach(p.pitch,pitch,10,dt);
    if(s.glow&&(s.glow.t+=dt)>1)delete s.glow;
    if(s.jolt){const j=s.jolt;j.t+=dt;const k=j.power*Math.exp(-j.t*4.2);p.roll+=-j.side*k*.15*Math.cos(j.t*17);p.pitch+=k*.05*Math.sin(j.t*21);if(j.t>1.2)delete s.jolt;}
    waterTrail(p,s.t,p.yaw,elevation);
    const water_={jolt,center,breadth,swell,clamp,award,hurt,burst,riverLength,items,boom:Traffic.boom,points:n=>(Patrol.types[n.type]||Patrol.types.patrol).points};
    Patrol.update(s,i,dt,{...water_,pick:q=>Traffic.pick(q,water_)});Traffic.update(s,old,dt,water_);
    for(const n of s.rivals)if(n.hp>0&&!n.airborne)waterTrail(n,s.t,Math.atan2(center(n.z+4)-center(n.z-4),8)+(n.heading<0?Math.PI:0));
    if(s.route>=3200)checkpoint(s,1,'Punto de control · El astillero');
    if(s.route>=6400)checkpoint(s,2,'Punto de control · Último tramo del canal');
    if(s.route>=riverLength&&s.phase==='play'){
      s.route=riverLength;s.speed=0;s.boosting=false;s.rivals=[];s.shots=[];s.fx=[];s.mines=[];delete s.crate;delete s.impact;delete s.aim;delete s.jolt;delete s.glow;
      s.rig=Rig.create(3,s.difficulty,s.bossScale);s.hp=100;s.grace=2;
      checkpoint(s,3,'Punto de control · La torre petrolera');
      s.events.push({type:'board'});
    }
  }
  function direction(yaw,pitch){const c=Math.cos(pitch);return{x:Math.sin(yaw)*c,y:Math.sin(pitch),z:Math.cos(yaw)*c};}
  function targetInfo(p,n){
    const x=n.x-p.x,y=n.y-p.y,z=n.z-p.z,d=Math.hypot(x,y,z)||1,f=direction(p.yaw,p.pitch);
    return {d,dot:(x*f.x+y*f.y+z*f.z)/d};
  }
  // Rear silhouette in flight units, measured about the illuminated core.
  // Each station gives the lateral coordinate and the bottom and top of the armor.
  const carrierHull=[[-48,0,1],[-38,-1,6],[-31,-8,7],[-27,-5,8],[-21,-11,9],[-11,-5,12],
    [-4,-7,17],[0,-8,22],[8,-5,28],[17,-11,20],[21,-12,17],[27,-6,11],[33,-9,10],[42,-1,7],[52,1,3]];
  // Punto del casco que toca un disparo, en unidades de la lámina; nulo si pasa de largo.
  function carrierImpact(b,n,dt){
    const f=direction(n.yaw,0),dx=b.x-n.x,dz=b.z-n.z,S=Cenit.SCALE;
    const depth=dx*f.x+dz*f.z,advance=(b.vx*f.x+b.vz*f.z)*dt,previous=depth-advance;
    if(Math.min(previous,depth)>2||Math.max(previous,depth)<-2)return null;
    const back=advance?clamp(depth/advance,0,1)*dt:0;
    const x=((dx-b.vx*back)*f.z-(dz-b.vz*back)*f.x)/S,y=(b.y-n.y-b.vy*back)/S;
    if(Math.hypot(x,y)<=4.4||n.turrets?.some(q=>q.hp>0&&Math.hypot(q.x-x,q.y+1-y)<6.4))return[x,y];
    const i=carrierHull.findIndex(v=>v[0]>=x);if(i<1)return null;
    const [a,lo,hi]=carrierHull[i-1],[z,low,high]=carrierHull[i],t=(x-a)/(z-a);
    return y>=mix(lo,low,t)&&y<=mix(hi,high,t)?[x,y]:null;
  }
  // Todo lo que se puede apuntar: cazas y puestos enteros, y de los jefes solo la pieza que toca romper.
  function targets(s){return s.enemies.flatMap(n=>n.defeat!=null||!(n.hp>0)?[]:n.kind==='carrier'?(n.turrets?Cenit.targets(n):[n]):n.kind==='duquesa'?Puerto.targets(n):[n]).concat(s.sites.filter(n=>n.hp>0));}
  // Screen-space stations are expressed in scroll coordinates. Moving the
  // interceptor forward or sideways never drags these aircraft along with it.
  const stations=[[-56,47],[0,57],[56,47]];
  function spawnWave(s){
    const wave=s.nextWave++,p=s.player,top=s.route<turnAt,dir=direction(p.yaw,0);
    let ordinal=0;
    function wing(mission,slot,side,dist){
      const j=ordinal++,model=Cenit.fleet[(mission==='pass'?wave+2:wave*2+j)%Cenit.fleet.length];
      const x=top?side:p.x+dir.x*dist+dir.z*side,z=top?s.route+dist:p.z+dir.z*dist-dir.x*side;
      const hp=Math.ceil(model.hp*s.difficulty);
      s.enemies.push({id:'wing'+wave+'-'+j,kind:model.hp>=6?'hunter':'escort',model:model.id,mission,slot,fromRear:true,side,entryDepth:dist,
        x,y:top?34:p.y+Math.sin(wave+j)*6,z,yaw:p.yaw,
        phase:j+wave,age:0,fire:1.6+j*.53,hp,maxHp:hp,flash:0,settled:false});
    }
    if(top){
      for(let slot=0;slot<stations.length;slot++){
        if(s.enemies.some(n=>n.mission==='station'&&n.slot===slot&&n.hp>0))continue;
        const lane=slot===1?(wave%2?-32:32):stations[slot][0]*1.36;
        wing('station',slot,lane,-85-slot*12);
      }
      if(wave>0)wing('pass',null,wave%2?-78:78,-119);
    }else{
      const side=wave%2?-1:1;
      // Adelantan por los lados: ninguno cruza por encima del cazador.
      wing('overtake',null,side*36,-94);
      wing('overtake',null,-side*42,-147);
      wing('overtake',null,side*58,-206);
    }
    if(ordinal)s.events.push({type:'rearWing'});
  }
  function escort(s,n,dt){
    const p=s.player;
    if(!s.carrier&&s.route<turnAt&&(n.mission==='station'||n.mission==='pass')){
      if(n.mission==='pass'){
        n.z+=(s.speed+38)*dt;
        const ahead=n.z-s.route;n.yaw=Math.PI*ease((ahead-12)/30);
        return ahead>35&&ahead<58;
      }
      const [x,depth]=stations[n.slot],offset=n.z-(s.route-(Puerto.holding(s)?0:s.speed*dt));
      const travel=Math.sign(depth-offset)*Math.min(Math.abs(depth-offset),49*dt);
      n.x=mix(n.side,x,ease((offset+travel-8)/(depth-8)));n.z=s.route+offset+travel;
      if(n.fromRear)n.yaw=Math.PI*ease((offset-depth+37)/37);
      if(!n.settled&&Math.abs(offset+travel-depth)<.01){n.settled=true;n.fire=.95+n.slot*.63;}
      return n.settled;
    }
    if(n.mission==='station'||n.mission==='pass'){
      n.mission='intercept';n.age=0;n.fire=2.7;
    }
    if(n.mission==='guard'){
      // Escolta del Cénit: cruza por delante de él, sube y baja, y dispara de frente.
      const b=s.enemies.find(q=>q.kind==='carrier');if(!b||b.defeat!=null){n.hp=0;return false;}
      const f=direction(b.yaw,0),out=ease(n.age/2.2),side=n.side*(24+46*Math.sin(n.age*.55+n.phase))*out,near=-62*out;
      n.x=b.x+f.x*near+f.z*side;n.z=b.z+f.z*near-f.x*side;n.y=approach(n.y,p.y+10+15*Math.sin(n.age*.8+n.phase),1.6,dt);n.yaw=b.yaw+Math.PI;return n.age>2.4;
    }
    if(n.mission==='overtake'){
      const start=n.entryDepth??-94;
      const f=direction(p.yaw,0),t=clamp(n.age/(3.4+(-94-start)/56),0,1),ahead=mix(start,106,ease(t));
      const side=n.side*(1+.22*Math.sin(Math.PI*t));
      n.x=p.x+f.x*ahead+f.z*side;n.z=p.z+f.z*ahead-f.x*side;
      n.y=approach(n.y,p.y+9,2,dt);n.yaw=p.yaw;
      if(t===1){n.mission='intercept';n.fire=1.15;}
      return false;
    }
    if(s.blend<.05&&s.route<turnAt){n.z-=16*dt;return true;} // Older saves with a passing wave.
    const dx=p.x-n.x,dz=p.z-n.z;
    const m=Cenit.model(n),weave=m.id==='espectro'||m.id==='avispa'?.33*Math.sin(n.age*1.7+n.phase):0;
    // De cerca se abre hacia su lado y sube: pasa junto al cazador, no a través de él.
    const gap=Math.hypot(dx,dz),close=clamp((130-gap)/85,0,1),lateral=(n.x-p.x)*Math.cos(p.yaw)-(n.z-p.z)*Math.sin(p.yaw);n.flank??=Math.sign(lateral)||(n.phase%2?1:-1);
    const goal={x:p.x+Math.cos(p.yaw)*n.flank*44*close,z:p.z-Math.sin(p.yaw)*n.flank*44*close};
    const desired=s.carrier?n.yaw:Math.atan2(goal.x-n.x,goal.z-n.z)+weave;
    n.yaw=angle(n.yaw+clamp(angle(desired-n.yaw),-m.turn,m.turn)*dt);
    const speed=s.carrier?102:m.speed;
    n.x+=Math.sin(n.yaw)*speed*dt;n.z+=Math.cos(n.yaw)*speed*dt;
    n.y+=clamp(p.y+6+8*close-n.y,-14,14)*dt*.7;
    if(!s.carrier&&gap<30){const push=(30-gap)*3.2*dt;n.x+=Math.cos(p.yaw)*n.flank*push;n.z-=Math.sin(p.yaw)*n.flank*push;}
    const inSights=dx*Math.sin(n.yaw)+dz*Math.cos(n.yaw)>.65*Math.hypot(dx,dz);
    return !s.carrier&&inSights&&targetInfo(p,n).dot>.47&&n.age>1.5;
  }
  function spawnCarrier(s){
    s.carrier=true;const p=s.player,f=direction(p.yaw,0);
    s.enemies.push({id:'cenit',kind:'carrier',anchored:true,x:p.x+f.x*240,y:clamp(p.y+14,58,100),z:p.z+f.z*240,yaw:p.yaw,
      age:0,fire:2.1,phase:0,salvo:0,attack:null,flash:0});
    Cenit.build(s.enemies[s.enemies.length-1],s.bossScale??s.difficulty);
    s.events.push({type:'boss'});
  }
  function fire(s,from,dir,speed,kind,enemy=false,target=null){
    s.shots.push({x:from.x,y:from.y,z:from.z,vx:dir.x*speed,vy:dir.y*speed,vz:dir.z*speed,
      kind,enemy,target,life:kind==='missile'?4:enemy?4:2,damage:enemy?1:(kind==='missile'?8:1)*(s.kit?.damage||1)*tune('vehicles.damage')});
    if(enemy)Object.assign(s.shots[s.shots.length-1],{ox:from.x,oz:from.z});
  }
  // Turbo: gasta la reserva y, si se agota, hay que soltar el botón para volver a usarlo.
  function turbo(s,wanted,dt){
    if(!wanted)s.usingBoost=false;
    s.boosting=!!wanted&&!s.usingBoost&&s.boost>0;
    s.boost=clamp(s.boost+(s.boosting?-.2:.11*tune('vehicles.turbo'))*dt,0,1);if(!s.boost)s.usingBoost=true;
    s.speed=approach(s.speed,(s.boosting?108*(s.kit?.engine||1):72)*tune('vehicles.speed'),2,dt);
    return s.boosting;
  }
  function moveJet(s,i,dt){
    const p=s.player,b=s.blend;
    const nimble=tune('vehicles.steer');turbo(s,i.boost,dt);
    s.lead=clamp(s.lead-(i.y||0)*45*nimble*(1-b)*dt,-30,34);
    // Un toque corto corrige unos grados; mantener la tecla llega al giro completo.
    s.turn=approach(s.turn||0,i.x||0,i.x?6.5:11,dt);const yawRate=s.turn*1.12*nimble*b;p.yaw=angle(p.yaw+yawRate*dt);
    const requestedPitch=-(i.y||0)*.53*b;
    p.pitch=approach(p.pitch,requestedPitch,3.5,dt);p.roll=approach(p.roll,-(i.x||0)*mix(.48,.98,b),4.6,dt);
    const f=direction(p.yaw,p.pitch);
    p.x+=((i.x||0)*62*nimble*(1-b)+f.x*s.speed*b)*dt;
    if(b<.01)p.x=clamp(p.x,-91,91);
    p.y=clamp(p.y+f.y*s.speed*b*dt,14,120);
    s.route+=s.speed*dt;p.z+=f.z*s.speed*dt-(i.y||0)*45*nimble*(1-b)*dt;
    if(b===0)p.z=s.route+s.lead;
  }
  function approachCarrier(s,b,i,dt){
    const p=s.player,f=direction(b.yaw,0),dx=p.x-b.x,dz=p.z-b.z;
    const range=-(dx*f.x+dz*f.z),lateral=dx*f.z-dz*f.x,nimble=tune('vehicles.steer'),pushing=turbo(s,i.boost,dt);
    const side=clamp(lateral+(i.x||0)*72*nimble*dt,-112,112);
    const distance=approach(range,(pushing?122:176)-(b.stage===3?18:0),1.05,dt);
    p.x=b.x-f.x*distance+f.z*side;p.z=b.z-f.z*distance-f.x*side;
    const bearing=Math.atan2(b.x-p.x,b.z-p.z);
    p.yaw=angle(p.yaw+angle(bearing+(i.x||0)*.065-p.yaw)*(1-Math.exp(-4*dt)));
    p.pitch=approach(p.pitch,-(i.y||0)*.43,3.5,dt);
    p.y=clamp(p.y+Math.sin(p.pitch)*63*nimble*dt,Math.max(14,b.y-38),Math.min(128,b.y+38));
    p.roll=approach(p.roll,-(i.x||0)*.62,4.6,dt);
    s.route+=s.speed*dt;glide(s,b,s.speed*.72*dt);
  }
  // El Cénit y el avión avanzan juntos: el combate queda en el mismo sitio y es el mar el que pasa.
  function glide(s,b,step){s.scroll={x:(s.scroll?.x||0)+Math.sin(b.yaw)*step,z:(s.scroll?.z||0)+Math.cos(b.yaw)*step};}
  function vehicleAim(s){
    return s.level===9?!s.rig&&s.opening==null:s.level===10&&s.opening==null&&s.ending==null&&s.phase==='play'&&!s.enemies.some(n=>n.defeat!=null);
  }
  // Con teclado o mando no hay puntero: los cañones buscan solos al blanco que queda por delante. Se
  // elige con el morro y se conserva mientras siga a la vista, para que la mira no salte de uno a otro.
  function assist(s){
    const p=s.player,over=s.blend<.5;let best=null,rank=-Infinity;
    for(const n of targets(s)){
      const low=['relay','battery','gun','silo','bridge'].includes(n.kind);if(!over&&low)continue;const site=low,dx=n.x-p.x,dz=n.z-p.z,d=Math.hypot(dx,site?0:n.y-p.y,dz)||1;
      const ahead=dx*Math.sin(p.yaw)+dz*Math.cos(p.yaw),dot=ahead/(Math.hypot(dx,dz)||1);
      if(ahead<6||d>(over?125:n.kind==='turret'||n.kind==='core'?420:330)||dot<(over?.5:.84))continue;
      const score=dot*(over?70:260)-d*(over?.8:.35)+(n.id===s.assisted?(over?16:26):0);if(score>rank){rank=score;best=n;}
    }
    s.assisted=best?best.id:null;return best;
  }
  function weapons(s,i,dt){
    const p=s.player,f=direction(p.yaw,p.pitch);
    let best=null,rank=-Infinity;
    const list=targets(s);
    for(const n of list){if(!n.owner&&s.sites.includes(n))continue;const {d,dot}=targetInfo(p,n);
      if(d<510&&dot>(n.kind==='core'||n.kind==='turret'?.95:s.blend>.5?.935:.96)&&dot-d/15000>rank){rank=dot-d/15000;best=n;}}
    const cursor=vehicleAim(s)&&i.aim;
    const pointed=cursor?.id&&list.find(n=>n.id===cursor.id);
    if(pointed&&targetInfo(p,pointed).d<510)best=pointed;
    const helped=cursor?null:assist(s);if(helped)best=helped;
    if(s.locked!==best?.id)s.lockTime=0;s.locked=best?.id||null;s.lockTime=best?Math.min(1,s.lockTime+dt*1.6):0;
    s.gun-=dt;s.missile-=dt;
    if(i.fire&&s.gun<=0){
      for(const side of [-1,1]){
        const from={x:p.x+f.x*6+Math.cos(p.yaw)*side*3,y:p.y+f.y*6,z:p.z+f.z*6-Math.sin(p.yaw)*side*3};
        const speed=240+s.speed;
        let dir=f;
        if(cursor||helped){
          const aim=pointed||helped||cursor;
          const dx=aim.x-from.x,dy=aim.y-from.y,dz=aim.z-from.z;
          // Estimar el cruce con el blanco a partir de su último movimiento.
          // Desde arriba, un punto de la pantalla avanza con el mapa.
          const known=pointed||helped,velocity=known?known.motion||{x:0,y:0,z:0}:{x:0,y:0,z:s.speed*(1-s.blend)};
          let time=Math.hypot(dx,dy,dz)/speed;
          for(let k=0;k<3;k++){
            const x=dx+velocity.x*time,y=dy+velocity.y*time,z=dz+velocity.z*time;
            const distance=Math.hypot(x,y,z);
            if(distance<.01)break;
            dir={x:x/distance,y:y/distance,z:z/distance};time=distance/speed;
          }
        }
        fire(s,from,dir,speed,'tracer');
      }s.gun=.14/(s.kit?.rate||1)/tune('vehicles.rate');s.shotSerial=(s.shotSerial||0)+1;s.events.push({type:'gun'});
    }
    if(i.special&&s.missile<=0&&s.lockTime>=1&&best){fire(s,p,f,195,'missile',false,best.id);s.missile=2.2*tune('vehicles.torpedo');s.shotSerial=(s.shotSerial||0)+1;s.events.push({type:'missile'});}
  }
  // Un disparo que pasa por delante de un blanco de superficie, visto desde la cámara cenital, le da.
  function overSite(s,b,n){
    if(Math.hypot(b.x-n.x,b.y-n.y,b.z-n.z)<9.5)return true;
    if(s.blend>.3||b.y<12)return false;
    const p=s.player,eye={x:0,y:p.y+OVER,z:p.z+14-s.lead},k=(eye.y-n.y)/(eye.y-b.y);
    return Math.hypot(eye.x+(b.x-eye.x)*k-n.x,eye.z+(b.z-eye.z)*k-n.z)<10;
  }
  function ground(s,dt){
    if(s.blend>.5)return;
    const p=s.player;
    for(const n of s.sites){
      n.flash=Math.max(0,n.flash-dt);const ahead=n.z-s.route;
      if(n.hp<=0||ahead>150||ahead<-60)continue;
      if(n.kind!=='battery'&&n.kind!=='gun'){n.turn+=dt;continue;}
      // Rumbo 0 mira hacia abajo en la pantalla y crece hacia la derecha.
      n.turn=Math.atan2(p.x-n.x,n.z-p.z);n.fire-=dt;
      if(n.fire>0||ahead>104||ahead<-8||s.blend>.2)continue;
      n.fire=(n.kind==='gun'?3.3:2.7)/Math.sqrt(s.difficulty);
      const from={x:n.x,y:6,z:n.z},reach=Math.hypot(p.x-n.x,p.y-6,p.z-n.z),time=reach/74;
      const dx=p.x-n.x,dy=p.y-6,dz=p.z-n.z,d=Math.hypot(dx,dy,dz)||1;
      fire(s,from,{x:dx/d,y:dy/d,z:dz/d},d/time,'plasma',true);
      const b=s.shots[s.shots.length-1];b.vz+=s.speed;b.source=n.kind==='gun'?'Cañón de cubierta':'Batería';s.events.push({type:'battery'});
    }
  }
  function struck(s,n,b){
    n.hp-=b.damage;n.flash=.16;b.life=0;if(n.hp>0)return;
    n.hp=0;s.kills++;s.events.push({type:'blast'});s.fx.push({x:n.x,y:8,z:n.z,vx:0,vy:0,vz:0,max:.9,life:.9,explosion:true,big:true});
    if(n.kind==='relay'){s.blind++;s.boost=1;s.hp=Math.min(100,s.hp+12);s.events.push({type:'relay',left:s.sites.filter(v=>v.kind==='relay'&&v.hp>0).length});award(s,n.id,600);}
    else award(s,n.id,n.kind==='gun'?220:350);
  }
  const names={battery:'Batería',carrier:'Cénit'};
  // Los restos siguen el rumbo del derribado mientras caen.
  function wreckage(s,n){
    return [0,1,2,3].map(k=>{const a=k*1.9+n.phase;return{x:n.x,y:n.y,z:n.z,vx:Math.sin(n.yaw)*22+Math.cos(a)*17,vy:9+k*3,vz:Math.cos(n.yaw)*22+Math.sin(a)*17+s.speed*(1-s.blend),max:1.3,life:1.3,piece:k,model:n.model,spin:a};});
  }
  function flight(s,i,dt){
    const p=s.player;s.blend=ease((s.route-turnAt)/orbitLength);
    const carrier=s.carrier&&s.enemies.find(n=>n.kind==='carrier');
    if(carrier&&carrier.defeat!=null){
      const before=carrier.defeat;carrier.defeat+=dt;glide(s,carrier,s.speed*.72*(1-ease(before/Cenit.collapseLength))*dt);
      if(before<1.53&&carrier.defeat>=1.53)s.events.push({type:'hullBreak'});
      if(carrier.defeat>=Cenit.collapseLength)win(s);
      return;
    }
    if(carrier)approachCarrier(s,carrier,i,dt);else moveJet(s,i,dt);
    Puerto.step(s);
    if(Puerto.holding(s)){const back=s.speed*dt;s.route-=back;p.z-=back;s.scroll={x:s.scroll?.x||0,z:(s.scroll?.z||0)+back};}
    if(s.route>=Puerto.PORT[0]-90&&s.route<turnAt&&s.checkpoint<.4)checkpoint(s,.4,'Punto de control · El puerto del Consorcio');
    if(s.puerto==='libre'&&s.checkpoint<.7)checkpoint(s,.7,'Punto de control · La Duquesa de Hierro, hundida');
    if(s.route>=turnAt&&s.checkpoint<1)checkpoint(s,1,'Punto de control · Vuelo libre: vira y cambia de altura');
    // El reloj de la caldera espera a que caiga el Ala Negra.
    const wing=Ala.alive(s);if(s.blend>=1&&!wing)s.flightTime+=dt;
    if(!(carrier?.defeat!=null))Ala.step(s,s.route-(Puerto.holding(s)?0:s.speed*dt),dt,{hurt});
    if(s.flightTime>32&&!s.carrier&&!wing){checkpoint(s,2,'Punto de control · El Cénit está delante');spawnCarrier(s);}
    // Ni durante el duelo del puerto ni justo antes: el barco llega con el cielo despejado.
    if(Math.abs(s.route-Puerto.BOSS+60)<130&&!s.puerto)s.nextWave=Math.max(s.nextWave,1+Math.floor(s.route/555));
    if(!s.carrier&&!wing&&!Puerto.holding(s)&&s.nextWave<Math.min(WAVES,1+Math.floor(s.route/555)))spawnWave(s);
    weapons(s,i,dt);ground(s,dt);
    for(const n of s.enemies){
      n.age+=dt;n.flash=Math.max(0,n.flash-dt);n.fire-=dt;
      if(n.kind==='carrier'){Cenit.updateBoss(s,n,dt,fire);continue;}
      if(n.kind==='bomber'){if(n.hp>0)Ala.update(s,n,dt,fire);continue;}
      if(n.kind==='duquesa'){Puerto.update(s,n,dt,fire);continue;}
      const {x,y,z}=n,attacking=escort(s,n,dt);
      if(dt>0&&vehicleAim(s))n.motion={x:(n.x-x)/dt,y:(n.y-y)/dt,z:(n.z-z)/dt};
      if(attacking&&n.fire<=0){
        const distance=targetInfo(p,n).d;
        if(distance>15&&distance<410)Cenit.wingFire(s,n,fire);
      }
    }
    for(const b of s.shots){
      const aim=b.target&&targets(s).find(n=>n.id===b.target);
      if(aim){const dx=aim.x-b.x,dy=aim.y-b.y,dz=aim.z-b.z,d=Math.hypot(dx,dy,dz)||1;
        b.vx=approach(b.vx,dx/d*225,6,dt);b.vy=approach(b.vy,dy/d*225,6,dt);b.vz=approach(b.vz,dz/d*225,6,dt);}
      b.x+=b.vx*dt;b.y+=b.vy*dt;b.z+=b.vz*dt;b.life-=dt;
      if(b.enemy){
        if(Math.hypot(b.x-p.x,b.y-p.y,b.z-p.z)<(b.kind==='plasma'?5.1:4.1)){
          const side=((b.ox??b.x)-p.x)*Math.cos(p.yaw)-((b.oz??b.z)-p.z)*Math.sin(p.yaw);
          hurt(s,b.kind==='plasma'?17:12,b.source||(s.carrier?names.carrier:'Escolta'),side);b.life=0;}continue;
      }
      const site=s.blend<.5&&s.sites.find(n=>n.hp>0&&Math.abs(n.z-b.z)<90&&overSite(s,b,n));
      if(site){struck(s,site,b);continue;}
      const ship=s.blend<.5&&Puerto.alive(s);
      if(ship){const part=Puerto.targets(ship).find(n=>overSite(s,b,n));if(part){Puerto.damage(s,ship,part.part,b.damage,{award});b.life=0;continue;}}
      for(const n of s.enemies){
        if(n.hp<=0||n.kind==='duquesa')continue;
        if(n.kind==='carrier'){
          const at=carrierImpact(b,n,dt);if(!at)continue;b.life=0;
          if(Cenit.strike(s,n,at[0],at[1],b.damage)>0)n.flash=.16;else{s.fx.push({x:b.x,y:b.y,z:b.z-1,vx:0,vy:4,vz:-20,life:.3,max:1.1,color:'#ffd9a0'});s.events.push({type:'clank'});}
          if(n.hp<=0){n.hp=0;s.kills++;s.events.push({type:'blast'});award(s,n.id,2400);n.defeat=0;n.attack=null;s.events.push({type:'cenitDown'});}
          break;
        }
        const damage=n.kind==='bomber'?Ala.hit(b,n):Math.hypot(b.x-n.x,b.y-n.y,b.z-n.z)<5.5?b.damage:0;
        if(!damage)continue;
        n.hp-=damage;n.flash=.16;b.life=0;
        if(n.hp<=0&&n.kind==='bomber'){Ala.down(s,n);award(s,n.id,1100);}
        else if(n.hp<=0){
          n.hp=0;s.kills++;s.events.push({type:'blast'});award(s,n.id,250);
          s.fx.push({x:n.x,y:n.y,z:n.z,vx:0,vy:0,vz:s.speed*(1-s.blend),max:.76,life:.76,explosion:true},...wreckage(s,n));
        }
        break;
      }
    }
    s.shots=carrier?.defeat!=null?[]:s.shots.filter(b=>b.life>0);
    s.enemies=s.enemies.filter(n=>n.defeat!=null||n.kind==='duquesa'&&n.sunk<7||n.hp>0&&!n.fled&&(n.kind==='carrier'||n.kind==='bomber'||n.mission==='station'||n.mission==='guard'||
      (n.mission==='pass'?n.z-s.route<130:n.age<23)));
    if(s.carrier){
      const boss=s.enemies.find(n=>n.kind==='carrier');
      if(boss&&boss.hp>0&&Math.hypot(boss.x-p.x,boss.y-p.y,boss.z-p.z)<17)hurt(s,16);
    }
  }
  function update(s,input,dt){
    s.events=[];if(s.phase!=='play')return s.events;dt=clamp(dt,0,.05);s.t+=dt;s.grace=Math.max(0,s.grace-dt);s.shieldFlash=Math.max(0,s.shieldFlash-dt);
    if(s.opening!=null)(s.level===10?takeOff:depart)(s,dt);else if(s.rig)Rig.update(s,input,dt,{hurt,award,win,checkpoint});else if(s.level===9)boat(s,input,dt);else flight(s,input,dt);
    fade(s,dt);return s.events;
  }
  function fade(s,dt){for(const f of s.fx){f.x+=f.vx*dt;f.y+=f.vy*dt;f.z+=f.vz*dt;f.vy-=(f.piece!=null?26:9)*dt;f.life-=dt;}s.fx=s.fx.filter(f=>f.life>0);}
  function snapshot(s){
    const {events,fx,god,impact,aim,kit,harm,bossScale,jolt,glow,...save}=s;
    return {...save,rig:s.rig?JSON.parse(JSON.stringify({...s.rig,loadout:Rig.saveLoadout(s.rig)},(k,v)=>k==='ram'?null:v)):null,version:1,awards:[...s.awards],player:{...s.player},rivals:s.rivals.map(r=>({...r})),sites:s.sites.map(n=>({...n})),enemies:s.enemies.map(n=>({...n})),shots:s.shots.map(b=>({...b}))};
  }
  function restore(level,save,difficulty=1,bossScale=difficulty){
    const fresh=create(level,difficulty);if(save?.level!==level||save.version!==1||!Number.isFinite(save.route))return fresh;
    const restored=Object.assign(fresh,save,{difficulty,events:[],fx:[],awards:new Set(save.awards||[]),player:{...fresh.player,...save.player},
      rivals:(save.rivals||fresh.rivals).map(r=>({...r})),enemies:(save.enemies||[]).map(n=>({...n})),shots:(save.shots||[]).map(b=>({...b})),sites:(save.sites?.length?save.sites:fresh.sites).map(n=>({...n}))});
    if(level===9){
      restored.rivals=restored.rivals.filter(n=>n.id);
      restored.wave=save.wave??Math.max(0,Math.ceil((save.route-50)/485));
      if(save.rig){
        restored.rig=JSON.parse(JSON.stringify(save.rig));
        Rig.restoreGuards(restored.rig,difficulty);Rig.rescaleBoss(restored.rig,bossScale);
        const p=restored.rig.p;
        if(p.ground)p.ground=Rig.platforms[p.ground.id];
        if(p.ladder)p.ladder=Rig.ladders[p.ladder.id];
      }
    }
    if(level===10){
      // Una partida terminada antes de que existiera el vuelo de regreso ya lo da por visto.
      if(restored.phase==='won'&&restored.ending==null)restored.ending=Sky.ENDING;
      for(const n of restored.enemies)n.maxHp??=Math.max(n.hp,1);
      const carrier=restored.enemies.find(n=>n.kind==='carrier');
      // Partidas de antes del puerto: el tramo cenital era más corto y todo lo de después se corre lo mismo.
      if(save.tramo!==2){const late=save.route>=3650,by=turnAt-3650;if(late){restored.route+=by;restored.player.z+=by;restored.nextWave=(save.nextWave||0)+Math.floor(by/555);restored.puerto='libre';for(const list of [restored.enemies,restored.shots,restored.balloons||[]])for(const n of list)n.z+=by;if(restored.gift)restored.gift.z+=by;}
        const known=new Set(restored.sites.map(n=>n.id));for(const n of fresh.sites===restored.sites?surface(difficulty):surface(difficulty))if(!known.has(n.id))restored.sites.push(late?{...n,hp:0}:n);restored.tramo=2;}
      if(carrier&&!carrier.turrets){
        const fraction=clamp(carrier.hp/carrier.maxHp,.05,1);
        Cenit.build(carrier,bossScale,fraction);carrier.attack=null;carrier.fire=1.1;carrier.salvo=0;
      }
      if(carrier&&!carrier.anchored){
        const p=restored.player;
        carrier.yaw=Math.atan2(carrier.x-p.x,carrier.z-p.z);carrier.anchored=true;
      }
    }
    return restored;
  }
  function retry(s){
    const next=create(s.level,s.difficulty),cp=s.checkpoint;
    next.bossScale=s.bossScale;next.harm=s.harm;next.checkpoint=cp;next.score=s.score;next.awards=new Set(s.awards);next.kills=s.kills;next.grace=5;
    if(s.level===9){next.route=Math.min(cp*3200,riverLength);next.wave=Math.max(0,Math.ceil((next.route-50)/485));if(cp>=3){
        next.rig=Rig.create(cp,s.difficulty,s.bossScale);next.rig.arrival=0;next.speed=0;
        if(s.rig){const kit=Rig.saveLoadout(s.rig);if(kit)next.rig.respawnKit={form:s.rig.p.form,inventory:kit.inventory,cooldowns:kit.cooldowns};}
      }next.player.z=next.route;next.player.x=center(next.route);next.rivals.forEach(r=>r.z+=next.route);}
    else if(cp){next.route=cp<.6?Puerto.PORT[0]-90:cp<1?Puerto.BOSS+20:cp===1?turnAt:turnAt+orbitLength+2400;if(cp>=.7)next.puerto='libre';next.nextWave=Math.floor(next.route/555);
      next.player.z=next.route;next.lead=0;for(const n of next.sites)if(s.awards.has(n.id)){n.hp=0;if(n.kind==='relay')next.blind++;}
      if(cp===2){next.blend=1;next.flightTime=32;spawnCarrier(next);}}
    return next;
  }
  // Cambiar la dificultad o el balance a media partida conserva la proporción de vida.
  function rescale(s,difficulty,bossScale=difficulty){
    const scale=(n,max)=>{const part=n.maxHp?n.hp/n.maxHp:1;n.maxHp=max;n.hp=part>0?Math.max(1,Math.ceil(max*part)):0;};
    for(const n of s.rivals)scale(n,Patrol.strength(n,n.boss?bossScale:difficulty));
    for(const n of s.enemies)if(n.turrets||n.parts){const k=(n.turrets?Cenit.armor(1):Puerto.armor(1))*bossScale/n.maxHp;for(const q of n.turrets||n.parts){q.hp*=k;q.max*=k;}if(n.turrets){n.core*=k;Cenit.tally(n);}else Puerto.tally(n);n.maxHp*=k;}
    for(const n of s.enemies)if(!n.turrets&&!n.parts)scale(n,n.kind==='carrier'?Cenit.armor(bossScale):n.kind==='bomber'?Ala.armor(bossScale):Math.ceil(Cenit.model(n).hp*difficulty));
    for(const n of s.sites)scale(n,Math.ceil(Sky.SITES.find(v=>v.id===n.id).hp*difficulty));
    if(s.rig){for(const n of s.rig.guards)scale(n,Math.max(1,Math.ceil(3*difficulty)));Rig.rescaleBoss(s.rig,bossScale);}
    s.difficulty=difficulty;s.bossScale=bossScale;
  }
  const api={targets,WAVES,OVER,create,update,homeward,skipDeparture,rescale,vehicleAim,snapshot,restore,retry,position,center,breadth,canal,swell,items,riverLength,approachRig,turnAt,orbitLength,direction,targetInfo,angle,ease,clamp,mix};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ArcadeHorizon=api;
})(typeof window!=='undefined'?window:globalThis);
