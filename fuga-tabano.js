(function(root){
  'use strict';
  // Lo que Fuga del Sol tiene fuera de la calzada: el helicóptero Tábano sobre el viaducto, las
  // rampas de obra que hacen volar el coche y el orden en que los jefes eligen sus ataques.
  // Reglas puras; el dibujo está en fuga-renderer.js y los daños en fuga-combat.js.
  const node=typeof module!=='undefined'&&module.exports;
  const Grenades=node?require('./grenades'):root.ArcadeGrenades;
  const tune=(id,fallback=1)=>root.ArcadeBalance?.get?.(id)??fallback;
  const clamp=(n,a=0,b=1)=>Math.max(a,Math.min(b,n)),LANES=[-3.4,0,3.4];
  // Metro y carril de cada rampa: lejos de vallas, túneles, reparaciones y rocas.
  const ramps=[[1500,0],[2850,-3.4],[4200,3.4],[5450,0],[9250,3.4],[10300,-3.4],[12760,3.4],[14800,-3.4],[17800,0],[19850,3.4],[21900,-3.4],[24500,3.4],[25500,-3.4]].map(([z,x])=>({z,x}));
  // El helicóptero ataca dos veces: sobre el viaducto y, más bravo, en la Ronda Vieja.
  const SPANS=[{from:5700,last:8000,to:8950,flag:'heliDone'},{from:20250,last:22300,to:23050,flag:'heliBack'}],SPAN=SPANS[0],HEIGHT=5.1,CLEAR=1.1,G=13;
  const airborne=s=>(s.h||0)>CLEAR;
  // Enseña los ataques en orden y después los baraja sin repetir el último.
  function order(n,list,seed){
    n.turn=(n.turn||0)+1;
    if(n.turn<=list.length)return n.last=list[n.turn-1];
    if(!n.bag?.length){n.bag=list.map((kind,i)=>[kind,Math.sin((Math.floor(seed*60)+i*31+n.turn*7)*12.9898)*43758.5453%1]).sort((a,b)=>a[1]-b[1]).map(v=>v[0]);if(n.bag[0]===n.last)n.bag.push(n.bag.shift());}
    return n.last=n.bag.shift();
  }
  const roll=seed=>{const v=Math.sin(Math.floor(seed*60)*78.233+4.1)*43758.5453;return v-Math.floor(v);};
  // Al reanudar más allá de un ataque, ese ataque ya no vuelve.
  function skip(s){for(const span of SPANS)s[span.flag]=s.z>span.last;}
  // ── Rampas ──
  // La plancha sube desde el asfalto (`LENGTH` metros antes) hasta el borde de salto, a `LIP` metros.
  const LENGTH=7,LIP=.95,WIDE=1.95;
  function rise(n){for(const r of ramps)if(n.z>r.z-LENGTH&&n.z<r.z&&Math.abs(n.x-r.x)<WIDE)return LIP*(n.z-r.z+LENGTH)/LENGTH;return 0;}
  function fly(s,oldZ,dt,api){
    s.h??=0;
    if(!s.h){
      const r=ramps.find(r=>oldZ<r.z&&s.z>=r.z&&Math.abs(s.x-r.x)<WIDE);if(!r)return;
      s.vh=5.2+s.speed*.026;s.h=LIP;s.jumps=(s.jumps||0)+1;s.jumped=s.time;s.score+=25;s.nitro=Math.min(1,s.nitro+.15);s.driftSide=0;s.driftBuffer=0;s.events.push('ramp');return;
    }
    s.vh-=G*dt;s.h+=s.vh*dt;
    if(s.h>0)return;
    s.h=0;s.vh=0;s.shake=Math.max(s.shake,.2);s.landed=s.time;s.events.push('landing');
    // Caer encima de un coche lo aplasta.
    for(const n of s.cars)if(!n.crash&&!n.air&&n.kind!=='tanker'&&Math.abs(n.z-s.z)<6&&Math.abs(n.x-s.x)<n.width+1.2){s.crushed=(s.crushed||0)+1;api.strike(s,n,999,true);n.bump=1.2;s.events.push('crush');}
  }
  // ── Tábano: vuela de espaldas delante del coche ──
  function arrive(s,api){
    const raid=SPANS.findIndex(o=>!s[o.flag]&&s.z>=o.from&&s.z<o.last);if(raid<0||s.heli)return;
    s[SPANS[raid].flag]=true;s.heli=api.car(s,{id:'heli',kind:'heli',z:s.z+150,lane:9,speed:s.speed,shot:99,raid});
    if(raid){s.heli.hp*=1.3;s.heli.maxHp*=1.3;}Object.assign(s.heli,{air:true,h:17,cool:2.2,tilt:0});s.cars.push(s.heli);s.events.push('heli');
  }
  function step(s,n,dt,api){
    const gap=n.z-s.z,leave=s.z>SPANS[n.raid||0].to,angry=!!n.raid||n.hp<n.maxHp*.5;
    n.speed+=clamp((leave?125:clamp(s.speed+(23-gap)*.9,30,125))-n.speed,-46*dt,46*dt);
    if(leave&&gap>190){n.away=true;s.heli=null;s.events.push('heliGone');return;}
    const x=leave?12:2.6*Math.sin(s.time*.8)+s.x*.35,h=(leave?15:HEIGHT)+.5*Math.sin(s.time*1.9),was=n.x;
    n.x+=(x-n.x)*(1-Math.exp(-1.6*dt));n.h+=(h-n.h)*(1-Math.exp(-1.5*dt));n.vx=0;
    n.tilt+=(clamp((n.x-was)/dt*.4,-1,1)-n.tilt)*(1-Math.exp(-4*dt));
    if(n.bombs>0){
      n.bombWait-=dt;if(n.bombWait<=0){
        n.bombs--;n.bombWait=.42;const flight=.62,fuse=.8,z=s.z+s.speed*(flight+fuse);
        s.grenades.push(Grenades.lob(n.x,n.z,n.h,clamp(s.x+(n.bombs%2?1.6:-1.6),-4.6,4.6),z,2.4,{flight,fuse,rise:.6}));s.events.push('grenade');
      }
    }
    if(leave||gap>70||n.h>9)return;
    n.cool-=dt;if(n.cool>0)return;
    const kind=order(n,['strafe','bombs','sweep'],s.time);n.cool=(kind==='bombs'?2.6:2.9)*(angry?.72:1)*tune('bosses.reload');
    if(kind==='bombs'){n.bombs=angry?4:3;n.bombWait=.25;}
    else{
      const near=LANES.reduce((a,b)=>Math.abs(b-s.x)<Math.abs(a-s.x)?b:a),spare=LANES.filter(l=>l!==near);
      // La pasada marca un carril; el barrido, dos: el libre nunca es el que ya ocupa Cap.
      const open=spare[Math.floor(roll(s.time)*spare.length)];
      for(const x of kind==='strafe'?[near]:LANES.filter(l=>l!==open))s.strafes.push({x,age:0,warn:kind==='strafe'?.95:1.3,fire:.6,half:1.5});
      s.events.push('strafe');
    }
  }
  function strafes(s,dt,hurt,api){
    for(const b of s.strafes){
      const before=b.age;b.age+=dt;if(b.age<b.warn)continue;
      if(before<b.warn)s.events.push('minigun');
      if(!airborne(s)&&Math.abs(s.x-b.x)<b.half+.35)hurt(s,10,'Ametralladora',b.x-s.x);
      for(const n of s.cars)if(!n.air&&!n.crash&&!api.models[n.kind].civil&&n.z-s.z>4&&n.z-s.z<70&&Math.abs(n.x-b.x)<b.half)api.strike(s,n,34*dt);
    }
    s.strafes=s.strafes.filter(b=>b.age<b.warn+b.fire&&(s.heli||b.age>=b.warn));
  }
  // ── Frenazo del coupé: luces rojas, un respiro y clava los frenos en el carril marcado ──
  const RAM={warn:.85,time:1.5};
  function startRam(s){const b=s.boss;b.ram={t:0,x:LANES.reduce((a,c)=>Math.abs(c-s.x)<Math.abs(a-s.x)?c:a),hit:false};s.events.push('brakeLights');}
  function ram(s,dt,hurt,api){
    const b=s.boss,r=b.ram;if(!r)return;r.t+=dt;const gap=b.z-s.z;
    if(!r.hit&&r.t>RAM.warn&&gap<12.5&&!airborne(s)&&Math.abs(b.x-s.x)<2.1){r.hit=true;hurt(s,13,'Frenazo',b.x-s.x);s.speed*=.8;api.strike(s,b,10);s.events.push('bump');}
    if(r.hit||r.t>RAM.warn+RAM.time||b.hp<=0){b.ram=null;b.attack=Math.max(b.attack,1);}
  }
  // Velocidad que pide el frenazo: no baja de diez metros para que siga habiendo sitio por delante.
  const ramPace=(s,gap)=>s.boss.ram&&s.boss.ram.t>RAM.warn?clamp(s.speed+(10.5-gap)*3.2,20,118):null;
  const api={ramps,LENGTH,LIP,WIDE,rise,skip,SPANS,SPAN,CLEAR,RAM,order,roll,airborne,fly,arrive,step,strafes,startRam,ram,ramPace};
  if(node)module.exports=api;else root.FugaTabano=api;
})(typeof window==='undefined'?globalThis:window);
