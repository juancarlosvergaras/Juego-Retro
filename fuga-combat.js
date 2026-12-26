(function(root){
  'use strict';
  // Combate de Fuga del Sol. El coche dispara hacia el puntero (o al blanco fijado) y lanza un
  // misil guiado. Todos los vehículos llevan vida: el daño se acumula, se ve en la chapa y no se
  // detiene al reventar, porque la chatarra también recibe impactos hasta deshacerse.
  // x se mide desde el eje de la calzada; las balas vuelan rectas en el mundo, no con la curva.
  const node=typeof module!=='undefined'&&module.exports;
  const Route=node?require('./fuga-route'):root.FugaRoute;
  const Tabano=node?require('./fuga-tabano'):root.FugaTabano;
  const tune=(id,fallback=1)=>root.ArcadeBalance?.get?.(id)??fallback;
  const clamp=(n,a=0,b=1)=>Math.max(a,Math.min(b,n)),center=z=>43*Math.sin(z/237)+21*Math.sin(z/121+.7)+65*Math.sin(z/537);
  // hp, ancho de choque, ancho y alto del dibujo en metros, puntos.
  const models={
    sedan:{hp:26,width:1,w:2.65,h:1.82,points:60},turret:{hp:36,width:1,w:3.25,h:2.23,points:90},
    truck:{hp:54,width:1.35,w:3.95,h:2.72,points:40},traffic:{hp:24,width:1,w:2.65,h:1.82,points:0,civil:true},
    tanker:{hp:300,width:1.75,w:4.9,h:4.83,points:300},heli:{hp:190,width:1.7,w:9.6,h:3.6,points:350},boss:{hp:880,width:1.05,w:2.65,h:1.82,points:800}
  };
  const RANGE=150,LOCK=1.6,ROCKET=2.6;
  // Desprendimientos del cañón: metro donde cae cada roca y carril que tapa.
  const slides=[[10120,-3.4],[10560,3.4],[10575,0],[11090,0],[11480,-3.4],[11500,0],[11990,3.4],[12420,0],[12440,3.4],[12880,-3.4],[13260,0],[13275,-3.4],[13560,3.4]];
  const stageOf=n=>n.crash?4:n.hp>=n.maxHp?0:Math.min(3,1+Math.floor((1-n.hp/n.maxHp)*3.02));
  function arm(s,{health=1,boss=1}={}){
    s.health=health;s.bossHealth=boss;
    Object.assign(s,{score:0,gun:0,rocket:0,locked:null,lockTime:0,shotSerial:0,bolts:[],rockets:[],hazards:[],blasts:[],drops:[],debris:[],
      duel:false,tanker:null,tankerDone:false,heli:null,heliDone:s.z>Tabano.SPAN.last,strafes:[],h:0,vh:0,kills:0,civil:0,phase:0,rockfall:0,serial:0});
    Object.assign(s.boss,{hp:models.boss.hp*boss,maxHp:models.boss.hp*boss,width:models.boss.width,hit:0,cloak:0,cloakFor:0,flash:0,attack:1.6,burst:0});
    return s;
  }
  function rescale(s,health,boss){
    for(const n of s.cars)if(!n.crash&&n.kind!=='tanker'&&n.kind!=='heli'){n.hp*=health/s.health;n.maxHp*=health/s.health;}
    for(const n of [s.boss,s.tanker,s.heli])if(n){n.hp*=boss/s.bossHealth;n.maxHp*=boss/s.bossHealth;}
    s.health=health;s.bossHealth=boss;
  }
  function car(s,n){
    const m=models[n.kind],k=(n.kind==='tanker'||n.kind==='heli'?s.bossHealth*tune('bosses.health'):s.health*tune('enemies.health'))||1;
    return Object.assign({x:n.lane,vx:0,width:m.width,flash:0,bump:0,spin:0,crash:0,hit:0,hp:m.hp*k,maxHp:m.hp*k,hulk:0,seed:Number(String(n.id).replace(/\D/g,''))||4},n,{speed:n.speed*(m.civil?1:tune('enemies.speed'))});
  }
  function explode(s,x,z,size,damage=0,own=false){
    s.blasts.push({id:++s.serial,x,z,size,age:0});if(s.blasts.length>14)s.blasts.shift();
    if(!damage)return;
    for(const n of s.cars)if(!n.air&&Math.abs(n.z-z)<size*1.5&&Math.abs(n.x-x)<size)strike(s,n,damage,own);
    if(own&&s.duel&&Math.abs(s.boss.z-z)<size*1.5&&Math.abs(s.boss.x-x)<size)strike(s,s.boss,damage,true);
  }
  // Los trozos saltan en abanico y siguen rodando con el impulso del vehículo.
  function scatter(s,n,count){
    for(let k=0;k<count;k++)s.debris.push({kind:(k+s.serial)%4,x:n.x+(k%3-1)*.6,z:n.z,h:1,vx:(k%2?1:-1)*(2+k%4*1.7),vh:5+k%3*2.4,vz:n.speed*(.55+k%4*.14),spin:k,age:0});
    if(s.debris.length>40)s.debris.splice(0,s.debris.length-40);
  }
  function strike(s,n,amount,own=false){
    if(n.kind==='boss'){
      if(!s.duel||n.hp<=0)return;
      n.hp=Math.max(0,n.hp-amount);n.hit=.12;return;
    }
    if(n.gone)return;
    n.hit=.12;
    if(n.crash){
      n.hulk-=amount;
      if(n.hulk<=0){n.gone=true;explode(s,n.x,n.z,models[n.kind].w*1.05);scatter(s,n,7);s.events.push('wreck');}
      return;
    }
    n.hp-=amount;if(own)n.mine=true;
    if(n.hp<=0)wreck(s,n);
  }
  function wreck(s,n){
    if(n.crash)return;
    const m=models[n.kind],near=Math.abs(n.z-s.z)<150;
    n.crash=.01;n.hp=0;n.hulk=m.hp*.7;n.speed*=.70;n.side=Math.sign(n.vx)||(n.x>=0?1:-1);
    n.vx=n.side*Math.max(Math.abs(n.vx)*.7,(8.2-Math.abs(n.x))*1.15);n.vh=3.4;n.h=n.air?n.h:0;
    s.wrecks++;explode(s,n.x,n.z,m.w*1.5,m.civil?0:7);
    if(!near)return;
    scatter(s,n,n.kind==='tanker'||n.air?10:4);s.shake=Math.max(s.shake,n.kind==='tanker'||n.air?.7:.16);s.events.push('wreck');
    if(m.civil){if(n.mine){s.civil++;s.events.push('civil');}return;}
    s.kills++;s.score+=m.points;s.nitro=Math.min(1,s.nitro+.12);
    if(s.kills%4===0)s.drops.push({x:clamp(n.x,-3.4,3.4),z:n.z+46});
    if(n.kind==='heli'){s.heli=null;s.drops.push({x:clamp(n.x,-3.4,3.4),z:n.z+30});s.events.push('heliDown');}
    if(n.kind==='tanker'){s.tanker=null;s.events.push('tankerDown');}
  }
  // La escolta no se deja adelantar: durante unos segundos iguala la marcha y pelea delante de ti.
  function escort(s,n,dt){
    const gap=n.z-s.z,place=18+n.seed%3*8;
    n.engage??=8.5;
    const fight=n.engage>0&&gap<place+16&&gap>6&&s.speed>40;
    if(fight)n.engage-=dt;
    n.pace??=n.speed;
    const goal=fight?clamp(s.speed+(place-gap)*.7,40,104):n.pace;
    n.speed+=clamp(goal-n.speed,-26*dt,46*dt);
    n.warn=n.shot<.42&&gap>10&&gap<105;
  }
  // Un vehículo reventado no se borra: salta, derrapa hasta el arcén y se queda ardiendo.
  function roll(s,n,dt){
    n.crash+=dt;n.speed=Math.max(0,n.speed-15*dt);n.x+=n.vx*dt;
    n.vh=(n.vh||0)-13*dt;n.h=Math.max(0,(n.h||0)+n.vh*dt);if(!n.h&&n.vh<0)n.vh=n.vh<-2?-n.vh*.34:0;
    n.spin+=(n.side||1)*dt*(n.speed>4||n.h?2.6:0)*Math.exp(-n.crash);
    const edge=6.75;if(Math.abs(n.x)>edge){n.x=Math.sign(n.x)*edge;n.vx*=-.18;}
    n.vx*=Math.exp(-(n.speed<6?3.2:.5)*dt);
  }
  // Cisterna del Distrito Industrial: se mantiene delante y suelta bidones a la calzada.
  function tanker(s,n,dt){
    const gap=n.z-s.z,leave=s.z>18150;
    n.speed+=clamp((leave?112:clamp(s.speed+(28-gap)*.7,38,112))-n.speed,-30*dt,30*dt);
    n.lane=2.5*Math.sin(n.z/210);
    if(leave&&gap>330){n.away=true;s.tanker=null;s.events.push('tankerGone');return;}
    n.drop=(n.drop??1.5)-dt;
    if(!leave&&n.drop<=0&&gap>18&&gap<130){
      n.drop=(n.hp<n.maxHp*.5?.95:1.45)*tune('bosses.reload');
      const at=[-3.4,0,3.4][(s.serial*5+Math.floor(s.time*3))%3];
      hazard(s,{kind:'barrel',x:n.x,z:n.z-2.4,vx:(at-n.x)*1.1,vz:n.speed*.6,h:1.7,vh:3.2,hp:3});s.events.push('barrel');
    }
  }
  function hazard(s,n){s.hazards.push(Object.assign({id:'h'+(++s.serial),vx:0,vz:0,h:0,vh:0,age:0,spin:0,hp:2},n));}
  function enemyShot(s,n,spread=0){
    const gap=n.z-s.z,v=clamp(gap*1.75,54,118)*tune('enemies.bullet');
    s.shots.push({z:n.z-1,x:n.x+(n.kind==='turret'?.5:0),vx:(s.x+spread-n.x)*v/(gap+4),speed:s.speed-v,from:n.id});s.events.push('shot');
  }
  // Las balas perdidas del Consorcio también gastan los vehículos que encuentran, aunque menos.
  function stray(s,dt){
    for(const b of s.shots){
      const next=b.z+(b.speed-0)*dt;
      for(const n of s.cars)if(!b.hit&&n.id!==b.from&&!n.gone&&!n.air&&b.z>=n.z&&next<=n.z+n.speed*dt+.6&&Math.abs(b.x-n.x)<n.width){b.hit=true;b.x=99;strike(s,n,2.4);}
    }
  }
  const visible=s=>!(s.boss.cloak>.55);
  function candidates(s){
    const list=s.cars.filter(n=>!n.crash&&n.kind!=='traffic'&&n.kind!=='truck');
    if(s.duel&&s.boss.hp>0&&visible(s))list.push(s.boss);
    return list.filter(n=>n.z-s.z>7&&n.z-s.z<100);
  }
  function weapons(s,i,dt){
    s.gun-=dt;s.rocket=Math.max(0,s.rocket-dt);
    let best=null,rank=1e9;const cursor=i.aim;
    for(const n of candidates(s)){
      const d=n.z-s.z,r=cursor?Math.abs((n.x-(cursor.x??n.x))*28/(d+9))+d*.012:d+Math.abs(n.x-s.x)*7-(n.kind==='boss'||n.kind==='tanker'||n.kind==='heli'?18:0);
      if(r<rank){rank=r;best=n;}
    }
    const pointed=cursor?.id!=null&&[...s.cars,s.boss,...s.hazards].find(n=>n.id===cursor.id&&!n.gone);
    if(pointed&&candidates(s).includes(pointed))best=pointed;
    if(s.locked!==(best?.id??null))s.lockTime=0;
    s.locked=best?.id??null;s.lockTime=best?Math.min(1,s.lockTime+dt*LOCK):0;
    if(i.fire&&s.gun<=0){
      const v=265+s.speed,target=cursor?pointed||null:best;
      for(const side of [-1,1]){
        const from={X:center(s.z)+s.x+side*.62,z:s.z+2,h:.72};
        let to;
        if(target){
          const speed=target.speed??target.vz??0,t=(target.z-from.z)/Math.max(60,v-speed),z=target.z+speed*t;
          to={X:center(z)+target.x+(target.vx||0)*t,z,h:(target.h||0)+(models[target.kind]?.h||1)*.45};
        }else if(cursor){const z=s.z+cursor.d;to={X:center(z)+cursor.x,z,h:cursor.h};}
        else{const z=s.z+120;to={X:center(z)+s.x,z,h:.8};}
        const dz=Math.max(4,to.z-from.z),t=dz/v;
        s.bolts.push({...from,vX:(to.X-from.X)/t,vz:v,vh:(to.h-from.h)/t,age:0});
      }
      s.gun=.125/(s.kit?.rate||1)/tune('vehicles.rate');s.shotSerial++;s.events.push('gun');
    }
    if(i.special&&s.rocket<=0&&s.lockTime>=1&&best){
      s.rockets.push({x:s.x,z:s.z+2,h:1.3,target:best.id,age:0,side:s.serial%2?1:-1});
      s.rocket=ROCKET*tune('vehicles.torpedo');s.shotSerial++;s.events.push('rocket');
    }
  }
  function flight(s,dt){
    const power=(s.kit?.damage||1)*tune('vehicles.damage');
    for(const b of s.bolts){
      const z0=b.z,X0=b.X;b.age+=dt;b.z+=b.vz*dt;b.X+=b.vX*dt;b.h+=b.vh*dt;
      let hit=null,at=1e9;
      for(const n of [...s.cars,...(s.duel?[s.boss]:[]),...s.hazards]){
        if(n.gone||n.kind==='fire'||n.z<z0-.6||n.z>b.z+.6||n.z>=at)continue;
        const k=clamp((n.z-z0)/Math.max(.01,b.z-z0)),x=X0+(b.X-X0)*k-center(n.z),m=models[n.kind];
        const w=m?m.w*.46:1.05,top=(n.h||0)+(m?m.h:1.5);
        if(Math.abs(x-n.x)<w&&b.h<top+.25&&b.h>(n.h||0)-.5){hit=n;at=n.z;b.x=x;}
      }
      if(hit){
        b.dead=true;s.blasts.push({id:++s.serial,x:b.x,z:hit.z-.4,h:b.h,size:.55,age:0,spark:true});
        // De lejos los cañones solo rozan: hay que acercarse para rematar.
        if(models[hit.kind])strike(s,hit,power*(hit.z-s.z>55?.45:1),true);else{hit.hp-=power;hit.shot=true;}
        s.hits=(s.hits||0)+1;
      }
      if(b.z-s.z>RANGE||b.age>1.1||b.h<-.1)b.dead=true;
    }
    s.bolts=s.bolts.filter(b=>!b.dead);
    for(const m of s.rockets){
      m.age+=dt;const v=60+Math.min(130,m.age*330)+s.speed,n=[...s.cars,s.boss].find(o=>o.id===m.target&&!o.gone);
      m.z+=v*dt;m.roll=(m.roll||0)+dt*7;
      const left=n?Math.max(.05,(n.z-m.z)/Math.max(20,v-n.speed)):1;
      if(n)m.x+=clamp((n.x-m.x)/left,-34,34)*dt+m.side*Math.max(0,.35-m.age)*9*dt;
      m.h=n?.air?m.h+(n.h+1.4-m.h)*(1-Math.exp(-5*dt)):1.3+Math.sin(Math.min(1,m.age*1.6)*Math.PI)*1.1;
      if(n&&m.z>=n.z-1){m.dead=true;explode(s,n.x,n.z,2.5);strike(s,n,24*power,true);s.events.push('blast');}
      else if(m.z-s.z>RANGE){m.dead=true;explode(s,m.x,m.z,3.4,10,true);}
    }
    s.rockets=s.rockets.filter(m=>!m.dead);
    for(const b of s.blasts)b.age+=dt;s.blasts=s.blasts.filter(b=>b.age<(b.spark?.16:.8)&&b.z>s.z-6);
    for(const d of s.debris){d.age+=dt;d.vh-=16*dt;d.h+=d.vh*dt;if(d.h<0){d.h=0;d.vh=Math.abs(d.vh)*.4;d.vz*=.7;d.vx*=.7;}d.x+=d.vx*dt;d.z+=d.vz*dt;d.spin+=dt*9;}
    s.debris=s.debris.filter(d=>d.age<3&&d.z>s.z-5);
    s.drops=s.drops.filter(d=>!d.taken&&d.z>s.z-6);
  }
  const wounds={mine:[12,'Mina'],barrel:[12,'Bidón'],rock:[14,'Roca'],fire:[6,'Fuego']};
  function dangers(s,dt,hurt){
    // Las rocas avisan con una marca y tocan el suelo antes de que llegues.
    while(s.rockfall<slides.length&&s.z>slides[s.rockfall][0]-175){
      const [z,x]=slides[s.rockfall++];if(z<s.z+60)continue;
      const from=x>0||x===0&&s.rockfall%2?1:-1,t=1.05;
      hazard(s,{kind:'rock',x:from*15,z,h:9,vx:(x-from*15)/t,vh:-9/t+9.5*t,vz:0,g:19,hp:7,mark:{x,z,at:t}});s.events.push('slide');
    }
    for(const n of s.hazards){
      n.age+=dt;const z0=n.z;n.z+=n.vz*dt;n.x+=n.vx*dt;n.spin+=dt*(Math.abs(n.vz-(n.kind==='barrel'?0:0))*.16+Math.abs(n.vx)*.4);
      if(n.h>0||n.vh>0){n.vh-=(n.g||12)*dt;n.h+=n.vh*dt;if(n.h<=0){n.h=0;n.vh=Math.abs(n.vh)>3?Math.abs(n.vh)*.28:0;if(n.kind==='rock'){n.vx*=n.vh?.12:0;if(!n.landed){n.landed=true;s.events.push('land');s.shake=Math.max(s.shake,.2);}}else n.vx*=.4;}}
      if(n.kind==='mine')n.vz*=Math.exp(-.9*dt);
      if(n.kind==='fire')n.vz*=Math.exp(-.8*dt);
      n.x=clamp(n.x,-16,16);
      if(n.hp<=0&&n.kind!=='fire'){n.dead=true;s.score+=10;explode(s,n.x,n.z,n.kind==='rock'?2.4:4,n.kind==='rock'?0:16,true);s.events.push(n.kind==='rock'?'barrier':'blast');continue;}
      // Los demás vehículos también tropiezan con lo que rueda por la calzada.
      if(n.kind!=='fire'&&n.age>.8&&n.h<1.2)for(const c of s.cars)if(!c.crash&&!c.air&&c.kind!=='tanker'&&Math.abs(c.z-n.z)<2.2&&Math.abs(c.x-n.x)<c.width+.6){n.hp=0;strike(s,c,9);break;}
      const reach=n.kind==='fire'?1.5:1.75,passed=z0>=s.z-3&&n.z<=s.z+2.4;
      if(passed&&n.h<1.5&&!Tabano.airborne(s)&&Math.abs(n.x-s.x)<reach){
        const [amount,label]=wounds[n.kind];
        if(n.kind!=='fire'){n.dead=true;explode(s,n.x,n.z,n.kind==='rock'?2.2:3.2);s.speed*=n.kind==='rock'?.72:.88;s.events.push(n.kind==='rock'?'barrier':'blast');}
        hurt(s,amount,label,n.x-s.x);
      }
    }
    s.hazards=s.hazards.filter(n=>!n.dead&&n.z>s.z-8&&n.age<(n.kind==='fire'?7:14));
  }
  // El coupé: siembra minas, se esconde con el módulo robado y acaba huyendo en llamas.
  function duel(s,dt,hurt){
    const b=s.boss;b.hit=Math.max(0,b.hit-dt);b.flash=Math.max(0,b.flash-dt);
    if(!s.duel||b.hp<=0){b.cloak=Math.max(0,b.cloak-dt*2);return;}
    const phase=b.hp>b.maxHp*.66?1:b.hp>b.maxHp/3?2:3;
    if(phase!==s.phase){s.phase=phase;b.attack=1.2;b.cloakFor=phase===2?.6:0;if(phase>1){s.events.push('phase');explode(s,b.x,b.z,3.2);scatter(s,b,5);}}
    if(phase===2){b.cloakFor-=dt;if(b.cloakFor<-1.9)b.cloakFor=3.2;}
    b.cloak=clamp(b.cloak+(phase===2&&b.cloakFor>0&&!(b.hit>0&&b.cloak<.4)?1.7:-2.4)*dt);
    const gap=b.z-s.z;b.attack-=dt;
    if(b.burst>0){b.wait-=dt;if(b.wait<=0){b.burst--;b.wait=.16;b.flash=.09;enemyShot(s,b,(b.burst-1)*1.5);}}
    Tabano.ram(s,dt,hurt,{strike});
    if(b.ram||b.attack>0||gap<14||gap>170)return;
    const reload=tune('bosses.reload');
    // Desde la tercera vuelta mezcla los ataques de su fase con el frenazo en seco.
    if(phase<3&&gap<60&&(b.turn||0)>=2&&b.rammed!==b.turn&&Tabano.roll(s.time)<.4){b.rammed=b.turn;Tabano.startRam(s);return;}
    b.turn=(b.turn||0)+1;
    if(phase===1){
      const open=b.turn<2?1:Math.floor(Tabano.roll(s.time+b.turn)*3);[-3.4,0,3.4].forEach((x,k)=>{if(k!==open)hazard(s,{kind:'mine',x:b.x,z:b.z-2.2,vx:(x-b.x)*1.6,vz:b.speed*.62,h:.6,vh:3.6});});
      b.attack=2.3*reload;s.events.push('mine');
    }else if(phase===2){
      if(b.turn%2){b.burst=3;b.wait=0;b.attack=1.7*reload;}
      else{hazard(s,{kind:'mine',x:b.x,z:b.z-2.2,vx:(s.x-b.x)*.9,vz:b.speed*.62,h:.6,vh:3.6});b.attack=1.5*reload;s.events.push('mine');}
    }else{
      for(let k=0;k<3;k++)hazard(s,{kind:'fire',x:b.x+(k-1)*.35,z:b.z-2-k*4,vz:b.speed*.6,hp:99});
      if(b.turn%3===0){b.burst=3;b.wait=0;}
      b.attack=1*reload;s.events.push('mine');
    }
  }
  function update(s,i,dt,hurt){
    if(!s.tankerDone&&s.z>=15050&&s.z<17300){
      s.tankerDone=true;s.tanker=car(s,{id:'tanker',kind:'tanker',z:s.z+185,lane:0,speed:s.speed*.9,shot:99});s.cars.push(s.tanker);s.events.push('tanker');
    }
    Tabano.arrive(s,{car});
    const bossHp=s.boss.hp;
    weapons(s,i,dt);flight(s,dt);dangers(s,dt,hurt);Tabano.strafes(s,dt,hurt,{strike,models});duel(s,dt,hurt);
    if(bossHp>0&&s.boss.hp<=0){s.score+=models.boss.points;s.events.push('bossDown');explode(s,s.boss.x,s.boss.z,4.6);scatter(s,s.boss,8);}
  }
  // Durante las escenas solo siguen su curso el humo, los trozos y los coches que ya se alejan.
  function settle(s,dt){
    for(const b of s.blasts)b.age+=dt;s.blasts=s.blasts.filter(b=>b.age<(b.spark?.16:.8));
    for(const d of s.debris){d.age+=dt;d.vh-=16*dt;d.h+=d.vh*dt;if(d.h<0){d.h=0;d.vh=Math.abs(d.vh)*.4;d.vz*=.7;d.vx*=.7;}d.x+=d.vx*dt;d.z+=d.vz*dt;d.spin+=dt*9;}
    s.debris=s.debris.filter(d=>d.age<3);
    for(const n of s.cars){n.hit=Math.max(0,n.hit-dt);n.z+=n.speed*dt;if(n.crash)roll(s,n,dt);}
  }
  const api={settle,models,RANGE,slides,stageOf,arm,rescale,car,strike,wreck,roll,escort,tanker,enemyShot,stray,explode,update,visible,candidates,hazard};
  if(node)module.exports=api;else root.FugaCombat=api;
})(typeof window==='undefined'?globalThis:window);
