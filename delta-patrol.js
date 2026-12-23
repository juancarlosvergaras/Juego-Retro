(function(root){
  'use strict';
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
    sentinel:{label:'Centinela aéreo',hp:7,points:450,damage:9,altitude:14}
  };
  const spec=n=>types[n.type]||types.patrol;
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
      s.shots.push({kind:'seaRound',...pos,vx:dx*speed,vy:dy*speed,vz:dz*speed,life:1.3,damage:s.kit?.damage||1});
    }
    s.gun=.16/(s.kit?.rate||1);s.events.push({type:'gun'});
  }
  function update(s,input,dt,water){
    const {center,swell,clamp,award,hurt,burst}=water,p=s.player;
    if(s.route<water.riverLength-520&&s.route>=50+s.wave*485){
      const wave=s.wave++,rear=wave%3===1,side=wave%2?1:-1;
      function launch(fromRear,j,type='patrol'){
        const cfg=types[type],airborne=!!cfg.altitude,hp=Math.ceil((cfg.hp+(fromRear?2:0))*s.difficulty);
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
      if(n.hp<=0){n.sink+=dt;continue;}
      const rel=n.z-s.route,cfg=spec(n);
      if(n.airborne)fly(n,s,dt,center);
      else{
        n.vz=n.origin==='aft'?s.speed+clamp((70-rel)*.56,-14,54):n.type==='gunboat'?-12:-25;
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
        const travel=.42+rel/260,destZ=p.z+s.speed*travel;
        const destX=p.x+.22*(center(destZ)-center(p.z))+s.slide*travel*.35;
        const y=n.y+(n.airborne?0:1.25);
        for(const offset of n.type==='gunboat'?[-6,0,6]:[0])
          s.shots.push({x:n.x,y,z:n.z,vx:(destX+offset-n.x)/travel,vy:(1-y)/travel,vz:(destZ-n.z)/travel,
            source:cfg.label,originX:n.x,damage:cfg.damage,enemy:true,kind:'seaBolt',life:travel+.45});
        n.reload=(n.airborne?2:1.35)+.4*Math.abs(Math.sin(n.phase));n.muzzle=.22;s.events.push({type:'patrolGun'});
      }
      n.muzzle=Math.max(0,(n.muzzle||0)-dt);
    }
    s.gun-=dt;s.missile-=dt;
    const active=s.rivals.filter(n=>n.hp>0);
    const target=input.aim?active.find(n=>n.id===input.aim.id):
      active.filter(n=>n.z>p.z+5&&n.z-p.z<175&&(n.airborne||Math.abs(n.lane-s.lane)<13)).sort((a,b)=>a.z-b.z)[0];
    s.aim=target?lead(p,target,s,center):input.aim||null;
    if(input.fire&&s.gun<=0)fireAt(s,s.aim||{x:p.x+150*Math.sin(p.yaw),y:1,z:p.z+150*Math.cos(p.yaw)});
    if(input.special&&s.missile<=0){
      const target=active.filter(n=>!n.airborne&&Math.abs(n.z-p.z)<270).sort((a,b)=>Math.hypot(a.x-p.x,a.z-p.z)-Math.hypot(b.x-p.x,b.z-p.z))[0];
      const aft=target&&target.z<p.z,dir=aft?-1:1;
      s.shots.push({kind:'torpedo',x:p.x+Math.cos(p.yaw)*2.25,y:.2,z:p.z+dir*3,
        vx:Math.sin(p.yaw)*dir*100,vz:dir>0?s.speed+143:-88,target:target?.id,dir,life:2.8,damage:8});
      s.missile=1.95;s.events.push({type:'torpedo'});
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
      const hit=active.find(n=>n.hp>0&&!(n.airborne&&b.kind==='torpedo')&&Math.abs(b.z-n.z)<5.9&&Math.abs(b.x-n.x)<4.5&&Math.abs(b.y-n.y)<3.7);
      if(hit){b.life=0;hit.hp-=b.damage;hit.flash=.18;
        if(hit.hp<=0){hit.sink=0;burst(s,hit,'#ffaf69',15);s.events.push({type:'blast'});award(s,hit.id,spec(hit).points);}}
    }
    s.shots=s.shots.filter(b=>b.life>0);
    s.rivals=s.rivals.filter(n=>!(n.sink>.85)&&n.z>s.route-115&&n.age<(n.airborne?10:n.origin==='aft'?13:18));
  }
  const api={update,mount,muzzle,types};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ArcadeDeltaPatrol=api;
})(typeof window!=='undefined'?window:globalThis);
