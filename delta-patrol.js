(function(root){
  'use strict';
  // Ajustes de balance (balance.js): sin esa tabla se usa el valor escrito aquí.
  const tune=(id,fallback=1)=>root.ArcadeBalance?.get?.(id)??fallback;
  function mount(p,side,forward=2.9){
    const sin=Math.sin(p.yaw),cos=Math.cos(p.yaw);
    return {x:p.x+sin*forward+cos*side*1.65,y:p.y+1.15,z:p.z+cos*forward-sin*side*1.65};
  }
  // El proyectil nace en la misma punta que se dibuja al girar el cañón.
  function muzzle(p,side,aim){
    if(!aim)return mount(p,side);
    const base=mount(p,side,1.25);
    const ratio=1.65/(Math.hypot(aim.x-base.x,aim.y-base.y,aim.z-base.z)||1);
    return {x:base.x+ratio*(aim.x-base.x),y:base.y+ratio*(aim.y-base.y),z:base.z+ratio*(aim.z-base.z)};
  }
  const types={
    patrol:{label:'Patrullera',hp:4,points:240,damage:7},
    gunboat:{label:'Cañonera',hp:9,points:390,damage:11},
    drone:{label:'Dron',hp:3,points:280,damage:5,altitude:10},
    sentinel:{label:'Centinela aéreo',hp:7,points:450,damage:9,altitude:14},
    flagship:{label:'Patrullera insignia',hp:130,points:1600,damage:9}
  };
  const spec=n=>types[n.type]||types.patrol;
  const strength=(n,scale)=>Math.max(1,Math.ceil((spec(n).hp+(n.origin==='aft'&&!n.boss?2:0))*scale));
  // ── La patrullera insignia: huye con la caja 13 y pelea de popa, siempre por delante ──
  const FLAG=7000,LAST=560,volleys={fan:{wind:.75,act:.3},burst:{wind:.6,act:.9},mines:{wind:.4,act:1.1}},cycle=['fan','burst','mines'];
  function launchFlagship(s,center,scale){
    const z=s.route+190,hp=strength({type:'flagship'},scale);
    s.flagship=true;
    s.rivals.push({id:'flagship',type:'flagship',boss:true,active:true,lane:0,z,x:center(z),y:0,origin:'bow',heading:1,age:0,hp,maxHp:hp,flash:0,phase:0,baseLane:0,reload:1.7,count:0,move:null,at:0,shots:0});
    s.events.push({type:'flagship'});
  }
  function sail(s,n,dt,water){
    const {center,swell,clamp,breadth}=water,p=s.player,fury=n.hp<=n.maxHp/2;
    const ahead=62+13*Math.sin(n.age*.63),limit=breadth(n.z)-7;
    n.vz=s.speed+clamp((s.route+ahead-n.z)*1.3,-70,58);n.z+=n.vz*dt;
    n.lane+=(clamp(21*Math.sin(n.age*(fury?.78:.55)*tune('bosses.speed')),-limit,limit)-n.lane)*Math.min(1,dt*2);
    n.x=center(n.z)+n.lane;n.y=swell(n.x,n.z,s.t);
    if(fury&&!n.fury){n.fury=true;s.events.push({type:'flagshipFury'});}
    if(n.move){
      const cfg=volleys[n.move];n.at+=dt;
      if(n.at>=cfg.wind){
        const u=n.at-cfg.wind,total=n.move==='fan'?1:n.move==='burst'?(fury?6:4):(fury?4:3);
        while(n.shots<total&&u>=n.shots*cfg.act/total){fireStern(s,n,water,n.shots++,fury);}
        if(u>=cfg.act){n.move=null;n.reload=(fury?.75:1.35)*tune('bosses.reload');}
      }
    }else if((n.reload-=dt)<=0&&n.z-p.z<150){n.move=cycle[n.count++%cycle.length];n.at=0;n.shots=0;s.events.push({type:'flagshipTell',attack:n.move});}
  }
  function fireStern(s,n,{center},k,fury){
    const p=s.player,travel=(.62+(n.z-p.z)/230)/tune('enemies.bullet'),destZ=p.z+s.speed*travel,destX=p.x+(center(destZ)-center(p.z));
    const bolt=(aimX,side)=>s.shots.push({x:n.x+side*3,y:n.y+3,z:n.z-4,vx:(aimX-n.x-side*3)/travel,vy:(-2-n.y)/travel,vz:(destZ-n.z+4)/travel,source:'Patrullera insignia',originX:n.x,damage:types.flagship.damage,enemy:true,kind:'seaBolt',life:travel+.45});
    if(n.move==='fan')for(const x of fury?[-24,-12,0,12,24]:[-20,0,20])bolt(destX+x,Math.sign(x));
    else if(n.move==='burst')bolt(destX+s.slide*travel*.3,k%2?1:-1);
    else{(s.mines||=[]).push({id:'drop'+n.count+'-'+k,kind:'mine',x:n.x+(k-1)*9,z:n.z-6,y:0,age:0});s.events.push({type:'mineDrop'});return;}
    n.muzzle=.22;s.events.push({type:'patrolGun'});
  }
  function fly(n,s,dt,center){
    const heavy=n.type==='sentinel',u=n.age;
    const ahead=(heavy?68:45)+16*Math.sin(u*1.2+n.phase);
    n.vz=s.speed+Math.max(-95,Math.min(80,(s.route+ahead-n.z)*1.6))+(u>7?90:0);
    n.z+=n.vz*dt;
    n.lane=(heavy?16:23)*Math.sin(u*(heavy?.86:1.28)+n.phase);
    n.x=center(n.z)+n.lane;
    n.y=spec(n).altitude+Math.sin(u*2.5+n.phase)*1.6;
    n.bank=Math.cos(u*(heavy?.86:1.28)+n.phase)*.16;
  }
  function lead(p,n,s,center){
    const time=(n.z-p.z)/Math.max(90,s.speed+215-(n.vz||0)),z=n.z+(n.vz||0)*time;
    if(n.airborne){
      const future={...n,age:n.age+time};
      fly(future,s,0,center);
      return {x:center(z)+future.lane,y:future.y,z};
    }
    return {x:center(z)+n.lane,y:n.y+1,z};
  }
  function fireAt(s,aim){
    const p=s.player;
    for(const side of [-1,1]){
      const pos=muzzle(p,side,s.aim),dx=aim.x-pos.x,dy=aim.y-pos.y,dz=aim.z-pos.z;
      const speed=(s.speed+215)/(Math.hypot(dx,dy,dz)||1);
      s.shots.push({kind:'seaRound',...pos,vx:dx*speed,vy:dy*speed,vz:dz*speed,life:1.3,damage:(s.kit?.damage||1)*tune('vehicles.damage')});
    }
    s.shotSerial=(s.shotSerial||0)+1;s.gun=.16/(s.kit?.rate||1)/tune('vehicles.rate');s.events.push({type:'gun'});
  }
  function update(s,input,dt,water){
    const {center,swell,clamp,award,hurt,burst}=water,p=s.player;
    if(!s.flagship&&s.route>=FLAG&&s.route<water.riverLength-LAST-600)launchFlagship(s,center,s.bossScale??s.difficulty);
    const leader=s.rivals.find(n=>n.boss&&n.hp>0);
    // Si llega viva al final del canal, se estrella contra las defensas de la torre.
    if(leader&&s.route>=water.riverLength-LAST){leader.hp=0;leader.sink=0;sinkFlagship(s,leader,burst,true);}
    const calm=s.route>=FLAG-250&&(!s.flagship||leader);
    // Mientras manda la insignia no salen más oleadas; las que tocaban se pierden.
    if(calm)s.wave=Math.max(s.wave,Math.ceil((s.route-50)/485));
    else if(s.route<water.riverLength-520&&s.route>=50+s.wave*485){
      const wave=s.wave++,rear=wave%3===1,side=wave%2?1:-1;
      function launch(fromRear,j,type='patrol'){
        const cfg=types[type],airborne=!!cfg.altitude,hp=strength({type,origin:fromRear?'aft':'bow'},s.difficulty);
        const lane=j?-side*18:side*(9+wave%4*3),z=s.route+(fromRear?-76:300+j*57);
        s.rivals.push({id:(airborne?'air-':'patrol-')+wave+'-'+j,type,airborne,lane,z,x:center(z)+lane,y:cfg.altitude||0,
          origin:fromRear?'aft':'bow',heading:fromRear?1:-1,age:0,hp,maxHp:hp,
          reload:airborne?3.5:fromRear?2.8:1.0,flash:0,baseLane:lane,phase:wave*.7+j});
      }
      const type=['patrol','patrol','drone','gunboat','patrol','sentinel'][wave%6];
      launch(rear,0,type);
      const escort=wave%4===2&&!rear;
      if(escort)launch(true,1);
      if(rear||escort)s.events.push({type:'stern'});
      if(types[type].altitude)s.events.push({type:'airContact',name:types[type].label});
    }
    for(const n of s.rivals){
      n.age+=dt;n.flash=Math.max(0,n.flash-dt);
      if(n.hp<=0){
        const before=n.sink;n.sink+=dt;
        if(n.boss){n.z+=s.speed*.84*dt;n.x=center(n.z)+n.lane;for(const at of [.35,.8,1.3])if(before<at&&n.sink>=at){burst(s,{x:n.x+(at-.8)*9,y:2,z:n.z},'#ffb469',16);s.events.push({type:'blast'});}}
        continue;
      }
      if(n.boss){sail(s,n,dt,water);n.muzzle=Math.max(0,(n.muzzle||0)-dt);continue;}
      const rel=n.z-s.route,cfg=spec(n);
      if(n.airborne)fly(n,s,dt,center);
      else{
        n.vz=n.origin==='aft'?s.speed+clamp((70-rel)*.56,-14,54):n.type==='gunboat'?-12:-25;
        if(n.origin!=='aft')n.vz*=tune('enemies.speed');
        n.z+=n.vz*dt;
        const desired=n.baseLane+Math.sin(n.age*1.1+n.phase)*(n.origin==='aft'?5:3);
        n.lane+=(desired-n.lane)*Math.min(1,dt*1.3);
        n.x=center(n.z)+n.lane;n.y=swell(n.x,n.z,s.t);
        const limit=water.breadth(n.z)-5;
        n.lane=clamp(n.lane,-limit,limit);n.x=center(n.z)+n.lane;
        const dx=n.x-p.x,along=n.z-p.z;
        if(Math.abs(along)<7.8&&Math.abs(dx)<6.5&&s.air<2.6){
          const side=dx===0?(n.baseLane>=s.lane?1:-1):Math.sign(dx);
          const shove=(6.7-Math.abs(dx))*.65;
          n.lane=clamp(n.lane+side*shove,-limit,limit);n.x=center(n.z)+n.lane;
          s.lane=clamp(s.lane-side*shove,-water.breadth(p.z)+4,water.breadth(p.z)-4);p.x=center(p.z)+s.lane;
          if(!n.contact){
            n.contact=true;n.baseLane=clamp(n.lane+side*5,-limit,limit);
            s.slide=-side*19;s.speed*=.70;hurt(s,12,'Abordaje',dx);n.hp-=2;n.flash=.22;
            burst(s,{x:(p.x+n.x)/2,y:.2,z:p.z},'#e1ead5',9);s.events.push({type:'ram'});
            if(n.hp<=0){n.sink=0;award(s,n.id,cfg.points);s.events.push({type:'blast'});continue;}
          }
        }else if(Math.abs(along)>11||Math.abs(dx)>8)n.contact=false;
      }
      n.reload-=dt;
      // Pursuers must draw alongside and enter the forward view before opening fire.
      if(rel>12&&rel<205&&n.reload<=0&&s.route<water.riverLength-215&&(!n.airborne||n.age<7)){
        const travel=(.42+rel/260)/tune('enemies.bullet'),destZ=p.z+s.speed*travel;
        const destX=p.x+.22*(center(destZ)-center(p.z))+s.slide*travel*.35;
        const y=n.y+(n.airborne?0:1.25);
        for(const offset of n.type==='gunboat'?[-6,0,6]:[0])
          s.shots.push({x:n.x,y,z:n.z,vx:(destX+offset-n.x)/travel,vy:(1-y)/travel,vz:(destZ-n.z)/travel,
            source:cfg.label,originX:n.x,damage:cfg.damage,enemy:true,kind:'seaBolt',life:travel+.45});
        n.reload=((n.airborne?2:1.35)+.4*Math.abs(Math.sin(n.phase)))*tune('enemies.reload');n.muzzle=.22;s.events.push({type:'patrolGun'});
      }
      n.muzzle=Math.max(0,(n.muzzle||0)-dt);
    }
    s.gun-=dt;s.missile-=dt;
    const active=s.rivals.filter(n=>n.hp>0);
    const target=input.aim?active.find(n=>n.id===input.aim.id):
      active.filter(n=>n.z>p.z+5&&n.z-p.z<175&&(n.airborne||Math.abs(n.lane-s.lane)<13)).sort((a,b)=>a.z-b.z)[0];
    s.aim=target?lead(p,target,s,center):input.aim||water.pick?.(s)||null;
    if(input.fire&&s.gun<=0)fireAt(s,s.aim||{x:p.x+150*Math.sin(p.yaw),y:1,z:p.z+150*Math.cos(p.yaw)});
    if(input.special&&s.missile<=0){
      const target=active.filter(n=>!n.airborne&&Math.abs(n.z-p.z)<270).sort((a,b)=>Math.hypot(a.x-p.x,a.z-p.z)-Math.hypot(b.x-p.x,b.z-p.z))[0];
      const aft=target&&target.z<p.z,dir=aft?-1:1;
      s.shots.push({kind:'torpedo',x:p.x+Math.cos(p.yaw)*2.25,y:.2,z:p.z+dir*3,
        vx:Math.sin(p.yaw)*dir*100,vz:dir>0?s.speed+143:-88,target:target?.id,dir,life:2.8,damage:8*(s.kit?.damage||1)*tune('vehicles.damage')});
      s.missile=1.95*tune('vehicles.torpedo');s.events.push({type:'torpedo'});
    }
    for(const b of s.shots){
      if(b.kind==='torpedo'){
        const target=active.find(n=>n.id===b.target&&n.hp>0);
        if(target){const dx=target.x-b.x,dz=target.z-b.z,d=Math.hypot(dx,dz)||1,v=185+(dz>0?s.speed*.55:0);
          b.vx+=(dx/d*v-b.vx)*Math.min(1,dt*11);b.vz+=(dz/d*v-b.vz)*Math.min(1,dt*11);}
      }
      b.x+=b.vx*dt;b.y+=(b.vy||0)*dt;b.z+=b.vz*dt;b.life-=dt;
      if(b.kind==='torpedo')b.y=swell(b.x,b.z,s.t)*.65+.24;
      if(b.enemy){if(Math.abs(b.z-p.z)<3.8&&Math.abs(b.x-p.x)<3&&s.air<2.8&&Math.abs(b.y-p.y-1)<2.8){
        hurt(s,b.damage||7,b.source||'Patrullera',(b.originX??b.x)-p.x);b.life=0;}continue;}
      // Las minas también se pueden despejar a tiros, las del mapa y las de la insignia.
      const near=o=>Math.abs(b.z-o.z)<6&&Math.abs(b.x-o.x)<3.6&&b.y<5;
      const mine=(s.mines||[]).find(o=>!o.gone&&near(o))||water.items?.find(o=>o.kind==='mine'&&o.z>s.route&&near(o)&&!s.awards.has(o.id));
      if(mine){b.life=0;mine.gone=mine.id.startsWith('drop');award(s,mine.id,60);burst(s,{x:mine.x,y:1,z:mine.z},'#ffad64',12);s.events.push({type:'mineBlast'});continue;}
      const hit=active.find(n=>n.hp>0&&!(n.airborne&&b.kind==='torpedo')&&Math.abs(b.z-n.z)<5.9&&Math.abs(b.x-n.x)<(n.boss?6.4:4.5)&&Math.abs(b.y-n.y)<(n.boss?6:3.7));
      if(hit){b.life=0;hit.hp-=b.damage;hit.flash=.18;
        if(hit.hp<=0&&hit.boss){hit.hp=0;hit.sink=0;sinkFlagship(s,hit,burst,false);award(s,'flagship',types.flagship.points);}
        else if(hit.hp<=0){hit.sink=0;water.boom?.(s,hit.x,hit.y+2,hit.z);burst(s,hit,'#ffaf69',15);s.events.push({type:'blast'});award(s,hit.id,spec(hit).points);}}
    }
    s.shots=s.shots.filter(b=>b.life>0);
    s.rivals=s.rivals.filter(n=>n.boss?!(n.sink>2):!(n.sink>.85)&&n.z>s.route-115&&n.age<(n.airborne?10:n.origin==='aft'?13:18));
  }
  // Se hunde despacio y suelta la caja 13, que queda flotando en el canal.
  function sinkFlagship(s,n,burst,crashed){
    n.active=false;n.move=null;n.muzzle=0;s.shots=s.shots.filter(b=>!b.enemy);
    burst(s,n,'#ffaf69',22);s.events.push({type:'blast'},{type:'flagshipDown',crashed});
    s.crate={x:n.x+4,y:0,z:n.z+18,age:0};
  }
  const api={update,strength,FLAG,volleys,mount,muzzle,types};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ArcadeDeltaPatrol=api;
})(typeof window!=='undefined'?window:globalThis);
