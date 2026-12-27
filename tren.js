(function(root){
  'use strict';
  // Especial 03 · Expreso 13. Mismo combate que el Distrito Quimera (quimera.js) sobre otro nivel:
  // vestíbulo, andén, cuatro coches en marcha, terminal, patio de vías, patio de trenes y taller. Aquí viven el viaje
  // del tren, los frenazos, lo que se cae o se lanza y el maquinista con sus cinco ataques.
  // El tren va cerrado: se sube y se baja por las puertas del costado, como en un metro.
  const Base=typeof module!=='undefined'&&module.exports?require('./quimera'):root.ArcadeQuimera;
  const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
  const zones=['Gran vestíbulo','Galería de taquillas','Andén 13','Coche de pasajeros','Coche restaurante','Vagón de carga','Furgón de correo','Terminal de la Sierra','Patio de vías','Patio de trenes','Apartadero','Taller del Expreso'];
  // El tren ocupa este tramo del mundo. Andén, tren y terminal son tres lugares: nunca se ven a la vez.
  const TRAIN={from:3010,to:7810,coach:1200},CLOSE=6,ARRIVE=14;
  // Puerta del andén, sitio de Cap ya dentro, puerta de salida del furgón y sitio en la terminal.
  const DOOR=2770,IN=3410,EXIT=7570,OUT=TRAIN.to+170,SILL=214,ENDS=196;
  const at=route=>kind=>({kind,route}),right=at('right'),left=at('left'),roof=at('roof'),shutter=at('shutter'),air=()=>({kind:'jet',route:'air'});
  const waves=[
    {x:400,cast:[right('batter'),left('batter'),right('rifle')]},
    {x:815,cast:[right('warden'),left('knife'),right('batter'),left('knife')]},
    {x:1250,hazard:'cart',cast:[right('foreman'),left('batter'),right('knife'),left('rifle')]},
    {x:1670,cast:[left('warden'),right('batter'),left('foreman'),right('knife'),right('rifle')]},
    {x:2130,hazard:'cart',door:150,cast:[right('rifle'),shutter('warden'),left('knife'),right('batter')]},
    {x:2560,cast:[{kind:'inspector',route:'coach'}]},
    {x:3500,cast:[roof('knife'),right('batter'),roof('batter'),right('rifle')]},
    {x:3850,jolt:true,cast:[left('warden'),right('knife'),roof('knife'),left('batter')]},
    {x:4640,cast:[right('foreman'),roof('knife'),left('batter'),right('rifle')]},
    {x:5040,jolt:true,cast:[left('robot'),right('warden'),roof('batter'),left('rifle')]},
    {x:5840,cast:[air(),right('batter'),left('knife'),air(),right('foreman')]},
    {x:6240,cast:[{kind:'gunner',route:'cover'}]},
    {x:6950,jolt:true,cast:[left('foreman'),right('robot'),roof('knife'),left('rifle'),right('warden')]},
    {x:7300,jolt:true,cast:[left('robot'),roof('foreman'),left('warden'),roof('batter'),roof('knife')]},
    {x:8240,hazard:'cart',door:-140,cast:[right('rifle'),shutter('warden'),air(),right('batter')]},
    {x:8650,door:60,cast:[right('foreman'),shutter('robot'),left('knife'),air(),right('knife')]},
    {x:9470,hazard:'loco',cast:[right('batter'),left('rifle'),right('porter'),air(),left('knife')]},
    {x:9880,hazard:'loco',cast:[right('robot'),left('warden'),right('rifle'),air(),left('batter'),right('knife')]},
    // Patio de trenes: vagones apartados a un lado y las vías en servicio al otro.
    {x:10650,hazard:'loco',cast:[roof('knife'),right('foreman'),roof('batter'),left('rifle'),right('warden')]},
    {x:11060,cast:[air(),left('robot'),roof('foreman'),right('knife'),air(),left('batter')]},
    {x:11470,hazard:'loco',cast:[right('robot'),roof('knife'),left('warden'),roof('batter'),right('rifle'),roof('knife')]},
    {x:11880,hazard:'cart',cast:[left('foreman'),right('robot'),roof('rifle'),left('knife'),roof('foreman')]},
    {x:13020,hazard:'crane',door:20,cast:[shutter('robot'),right('foreman'),left('foreman'),roof('batter'),right('warden')]},
    {x:13440,cast:[{kind:'engineer',route:'cab'}]}
  ];
  const foes={
    inspector:{like:'blackWolf',hp:150,speed:168,wind:.52,reach:74,damage:14,boss:true},
    porter:{like:'lote',hp:160,speed:104,wind:.78,reach:92,damage:17,boss:true},
    engineer:{hp:440,speed:132,wind:.5,reach:100,damage:14,boss:true}
  };
  const fixtures={
    brake:{label:'Freno de emergencia',like:'stack',tip:'brake',hp:14,width:40,height:100,score:120},
    trolley:{label:'Carro de equipajes',like:'stack',tip:'trolley',rolls:true,hp:34,width:104,height:86,score:160},
    bench:{label:'Banco',like:'stack',hp:26,width:108,height:50,score:110},
    kiosk:{label:'Quiosco de prensa',like:'van',hp:140,width:190,height:150,score:1500},
    panel:{label:'Cuadro eléctrico',like:'generator',hp:42,width:76,height:112,score:250},
    table:{label:'Mesa servida',like:'fish',hp:20,width:92,height:62,score:100},
    cage:{label:'Jaula de correo',like:'stack',hp:40,width:88,height:106,score:180},
    rack:{label:'Estantería de taller',like:'stack',hp:46,width:116,height:124,score:240},
    boiler:{label:'Caldera de pruebas',like:'tank',hp:44,width:84,height:128,score:260}
  };
  // [encuentro, tipo, distancia a su centro, carril]. Contra la pared; en el paso solo hay barricas sueltas.
  const fixtureSpots=[
    [0,'trolley',-150],[0,'bench',190],[1,'vending',-40],[1,'bench',220],[2,'kiosk',30],[3,'trolley',-120],[3,'vending',120],[3,'bench',290],
    [4,'panel',-120],[4,'bench',20],[5,'hydrant',-190],[5,'trolley',30],
    [6,'trolley',-240],[6,'brake',70],[7,'trolley',190],
    [8,'brake',150],[10,'brake',-60],[12,'brake',190],
    [8,'table',-190],[8,'table',40],[8,'table',260],[9,'table',20],[9,'table',240],[9,'cask',-250,424],
    [10,'cask',-240,316],[10,'cage',160],[11,'cask',-260,420],[11,'cage',-60],
    [12,'cage',-240],[12,'cage',60],[12,'cask',290,420],[13,'cage',-130],[13,'cage',130],[13,'panel',10],
    [14,'bench',-290],[14,'vending',110],[14,'trolley',300],[15,'hydrant',-120],[15,'kiosk',260],
    [16,'panel',-230],[16,'cask',240,420],[17,'boiler',-240],[17,'panel',150],
    [18,'panel',-200],[18,'cask',220,420],[19,'cage',120],[20,'panel',60],[20,'cask',-230,420],[21,'cage',-160],
    [22,'rack',-260],[22,'boiler',140],[23,'rack',-380],[23,'boiler',-60],[23,'rack',210]
  ];
  const barrelSpots=[[2330,322],[2640,420],[5660,420],[6080,322],[9290,420],[9690,322],[10080,420],[11240,420],[12040,322],[12800,322],[13120,424],[13650,322]];
  // Cinco cajas con botiquín en todo el trayecto y uno más tras cada jefe de zona y antes del maquinista.
  const supplySpots=[[4,-186],[9,-120],[13,-20],[18,40],[22,-60]],meals=[5,11,16,22];
  const ventSpots=[[2240,398,1.2],[2590,338,3.1],[8420,372,0],[8840,398,2.4],[9330,338,2.2],[9620,398,.8],[10120,372,3.3],[12860,398,1.1]];
  const riders={
    // Tractor de equipajes: se puede reventar de una patada voladora.
    cart:{speed:540,warn:1.15,every:7.5,half:66,reach:44,depth:20,damage:15,foe:26},
    // Locomotora de maniobras: va por sus vías y no se detiene ante nadie.
    loco:{speed:760,warn:1.7,every:8.6,half:190,reach:900,depth:25,damage:30,foe:95,solid:true,lanes:[338,402]}
  };
  // ── El viaje ──
  // waiting → board → closing → cruise → braking → docked → arrived → alight → landing → open
  const RIDE={top:640,push:150,brake:93,rest:2300,walk:230,step:.62,slide:.5};
  const ASHORE=['waiting','board'],LANDED=['landing','open'],SCENE=['board','alight','landing'];
  const place=s=>ASHORE.includes(s.ride.phase)?'start':LANDED.includes(s.ride.phase)?'end':'train';
  function rideFor(wave){
    const phase=wave<CLOSE?'waiting':wave===CLOSE?'closing':wave<ARRIVE?'cruise':'open';
    return{phase,t:0,v:phase==='cruise'?RIDE.top:0,d:phase==='cruise'?9000:0,rest:phase==='open'?0:null,door:0,from:null};
  }
  // Paso guiado hasta la puerta y a través de ella; devuelve los segundos que lleva ya dentro.
  function through(s,x,dt,k){
    const p=s.player,r=s.ride,[x0,y0]=r.from,near=Math.max(.12,Math.hypot(x-x0,(308-y0)/.72)/RIDE.walk),ox=r.at[0],oy=r.at[1];
    const u=clamp(r.t/near),v=clamp((r.t-near)/RIDE.step);
    r.at=[x0+(x-x0)*u,y0+(308-y0)*u+(SILL-308)*v];stand(p,ox,oy,r.at,dt,k,u<1&&Math.abs(x-x0)>4?Math.sign(x-x0):p.face);
    return r.t-near-RIDE.step;
  }
  function stand(p,ox,oy,[x,y],dt,k,face){
    p.x=x;p.y=y;p.z=p.vz=0;p.face=face;const moving=Math.hypot(x-ox,y-oy)>.01;
    k.activity(p,moving?'walk':'idle');k.groundStep(p,ox,oy,dt);p.gaitWeight=moving?1:0;
  }
  const free=p=>p.hp>0&&!p.z&&!p.roll&&!p.attack&&!p.grab&&!p.pickup&&!p.stun;
  function travel(s,dt,k){
    const r=s.ride,p=s.player;r.t+=dt;
    const turn=phase=>{r.phase=phase;r.t=0;};
    const slide=open=>{const was=r.door;r.door=clamp(was+(open?1:-1)*dt/RIDE.slide);if(was===(open?0:1)&&r.door!==was)s.events.push('doors');};
    const enter=phase=>{r.from=[p.x,p.y];r.at=[p.x,p.y];turn(phase);};
    const move=(x,y,cam)=>{Object.assign(p,{x,y,gaitWeight:0});k.activity(p,'idle');s.cam=cam;s.bikes=[];s.thrown=[];s.shots=[];s.grenades=[];s.nextBike=99;};
    if(r.phase==='waiting'){
      // La puerta se abre para que baje el Revisor y ya no se cierra hasta que sube Cap.
      if(s.wave===CLOSE-1&&s.locked||s.wave>=CLOSE)slide(true);
      if(s.wave===CLOSE&&r.door===1&&p.x>=DOOR-36&&free(p))enter('board');
    }else if(r.phase==='board'){
      const inside=through(s,DOOR,dt,k);if(inside>.05)slide(false);
      if(inside>.05&&r.door===0&&inside>.75){r.d=0;turn('closing');move(IN,352,TRAIN.from+26);}
    }else if(r.phase==='closing'){if(r.t>1){turn('cruise');s.events.push('whistle');}}
    else if(r.phase==='cruise'){
      r.v=Math.min(RIDE.top,r.v+RIDE.push*dt);
      if(s.wave>=ARRIVE){turn('braking');r.rest=RIDE.rest;s.events.push('brakes');}
    }else if(r.phase==='braking'){
      r.v=Math.max(16,Math.min(r.v+RIDE.push*dt,Math.sqrt(2*RIDE.brake*r.rest)));
      const step=Math.min(r.rest,r.v*dt);r.rest-=step;r.d+=step;
      if(r.rest<=0){r.rest=0;r.v=0;turn('docked');s.shake=6;s.events.push('stopped');}
      return;
    }else if(r.phase==='docked'){if(r.t>.6){slide(true);if(r.door===1)turn('arrived');}}
    else if(r.phase==='arrived'){if(p.x>=EXIT-36&&free(p))enter('alight');}
    else if(r.phase==='alight'){if(through(s,EXIT,dt,k)>.12){r.door=0;turn('landing');r.at=[OUT,472];move(OUT,472,TRAIN.to);}}
    else if(r.phase==='landing'){
      // Sale del tren hacia el andén: entra por el borde de abajo de la terminal.
      const old=r.at;r.at=[OUT,472-86*clamp(r.t/.62)];stand(p,...old,r.at,dt,k,1);if(r.t>.72)turn('open');
    }
    r.d+=r.v*dt;
  }
  const moving=s=>s.ride.v>0;
  // Durante los pasos por la puerta manda la escena.
  const control=s=>SCENE.includes(s.ride.phase)?{}:null;
  function bounds(s,[a,b]){
    const where=place(s);
    if(where==='start')b=Math.min(b,DOOR+120);
    else if(where==='train'){a=Math.max(a,TRAIN.from+ENDS);b=Math.min(b,TRAIN.to-ENDS);}
    else a=Math.max(a,TRAIN.to+50);
    return[a,b];
  }
  // La cámara no sale del lugar en el que está Cap: los extremos del tren siempre se ven cerrados.
  const window=s=>({start:[0,DOOR-290],train:[TRAIN.from,TRAIN.to-960],end:[TRAIN.to,Q.maxCam]})[place(s)];
  // Nadie combate en el primer coche hasta que arranca ni en la terminal hasta que Cap baja.
  const ready=s=>s.wave===CLOSE?s.ride.phase==='cruise':s.wave!==ARRIVE||s.ride.phase==='open';

  // ── Frenazos: aviso, tirón y equipaje que cae ──
  const JOLT={every:8.4,warn:1.15,pull:.5,force:290};
  function jolts(s,dt,k){
    const j=s.jolt,on=s.locked&&(waves[s.wave]?.jolt||j.pulled)&&moving(s);
    if(!on){if(j.phase!=='calm')Object.assign(j,{phase:'calm',t:0});j.wait=3.4;j.pulled=false;return;}
    j.t+=dt;
    if(j.phase==='calm'){if(j.t>j.wait){Object.assign(j,{phase:'warn',t:0,dir:j.count%2?-1:1});s.events.push('screech');}}
    else if(j.phase==='warn'){
      if(j.t<JOLT.warn)return;
      Object.assign(j,{phase:'pull',t:0,count:j.count+1});s.shake=12;s.events.push('jolt');
      for(const f of s.fixtures)if(f.kind==='cask'&&f.hp>0&&!f.roll&&Math.abs(f.x-s.cam-480)<560)k.smash(s,f,1,j.dir,60);
      // Si el freno lo tira Cap, el equipaje cae sobre los demás y él ya va agarrado.
      const p=s.player;if(j.pulled)for(const n of s.enemies.filter(n=>n.hp>0&&!n.entry&&n.kind!=='jet').slice(0,4))drop(s,'case',n.x,n.y,.2);
      else for(const [dx,y]of [[0,p.y],[j.dir*130,p.y>366?330:404]])drop(s,'case',clamp(p.x+dx,s.arenaLeft+40,s.arenaLeft+730),y,.75);
      for(const n of s.enemies)if(n.hp>0&&!n.entry&&!n.air&&!n.held&&!foes[n.kind]&&!Base.foes[n.kind].boss&&n.kind!=='robot'&&!k.cornered(n)&&n.kind!=='jet'){n.wind=n.strike=0;n.stun=Math.max(n.stun,j.pulled?1.5:.7);k.activity(n,'hurt');n.age=0;}
    }else{
      const force=JOLT.force*(1-j.t/JOLT.pull)*dt*j.dir,p=s.player;
      const steady=j.pulled||p.act==='guard'||p.z>0||p.roll||p.grab;
      if(!steady&&p.hp>0)p.x=clamp(p.x+force,...Q.span(s));
      for(const n of s.enemies)if(n.hp>0&&!n.entry&&!n.air&&!n.held&&n.kind!=='robot'&&n.kind!=='jet')n.x=clamp(n.x+force*.8,s.arenaLeft+27,s.arenaLeft+745);
      if(j.t>=JOLT.pull)Object.assign(j,{phase:'calm',t:0,wait:JOLT.every,pulled:false});
    }
  }

  // Freno de emergencia: bajar la palanca clava el tren cuando a Cap le conviene.
  function broken(s,f){
    if(f.kind!=='brake'||!moving(s)||s.jolt.phase==='pull')return;
    Object.assign(s.jolt,{phase:'warn',t:JOLT.warn-.28,dir:s.player.face||1,pulled:true});s.events.push('lever');
  }

  // ── Objetos en el aire: equipaje, llaves, ruedas, bidones y chatarra ──
  const RAIN=['gear','anvil','piston','toolbox'];
  function drop(s,kind,x,y,delay,data){s.props.push({kind,fall:true,x,y,z:320,delay,t:0,...data});}
  function props(s,dt,k){
    const p=s.player,hits=(b,rx,ry,top)=>Math.abs(p.x-b.x)<rx&&Math.abs(p.y-b.y)<ry&&p.z<top;
    for(const b of s.props){
      b.t+=dt;
      if(b.fall){
        if(b.t<b.delay)continue;
        b.z-=(b.t-b.delay)*2600*dt+60*dt;
        if(b.z>0)continue;
        b.done=true;b.z=0;const big=b.kind!=='case';s.shake=Math.max(s.shake,big?7:3);s.events.push(big?'clang':'thud');
        k.fx(s,'land',b.x,b.y,8,{kind:b.kind});
        if(((p.x-b.x)/(big?42:32))**2+((p.y-b.y)/(big?21:17))**2<1&&p.z<70)k.hurt(s,{x:b.x+(p.x<b.x?1:-1)},big?14:7,true);
        for(const n of s.enemies)if(n.hp>0&&!n.entry&&!isEngineer(n)&&((n.x-b.x)/44)**2+((n.y-b.y)/22)**2<1)k.strike(s,n,big?24:14,{dir:Math.sign(n.x-b.x)||1,push:24,source:'scrap'});
        // De la chatarra siempre se puede sacar algo con lo que pegar.
        if(b.gift&&!s.drops.length)s.drops.push({kind:'alloy',uses:7,x:b.x,y:b.y,readyAt:s.age+.3});
      }else if(b.kind==='wrench'){
        if(b.back&&!b.turned&&b.t>.92){b.turned=true;b.vx*=-1;b.vy*=-1;b.hit=false;}
        b.x+=b.vx*dt;b.y+=b.vy*dt;
        if(!b.hit&&hits(b,24,17,60)){b.hit=true;k.hurt(s,b,10);if(!b.back)b.done=true;}
        if(b.y<300||b.y>434){b.vy*=-1;b.y=clamp(b.y,300,434);}
        if(b.t>(b.back?1.9:1.6))b.done=true;
      }else if(b.kind==='wheel'){
        b.x+=b.vx*dt;b.spin=(b.spin||0)+b.vx*dt/30;
        if(b.mine){
          for(const n of s.enemies)if(n.hp>0&&!n.entry&&!b.struck?.has(n)&&Math.abs(n.x-b.x)<46&&Math.abs(n.y-b.y)<34){
            (b.struck??=new Set()).add(n);k.strike(s,n,isEngineer(n)?38:40,{dir:Math.sign(b.vx),push:60,launch:isEngineer(n)?0:260,source:'wheel'});
            if(isEngineer(n)&&n.hp>0){daze(s,n,k);b.done=true;k.fx(s,'land',b.x,b.y,30,{kind:'wheel'});}
          }
        }else if(!b.hit&&hits(b,34,18,42)){b.hit=true;k.hurt(s,{x:b.x-Math.sign(b.vx)*30},18,true);}
        k.wreckArea(s,b.x,b.y,22,14,60,Math.sign(b.vx));
        for(const o of s.barrels)if(o.hp>0&&Math.abs(o.x-b.x)<40&&Math.abs(o.y-b.y)<20)k.strikeBarrel(s,o,99);
        if(b.x<s.cam-120||b.x>s.cam+1080||b.t>4)b.done=true;
      }else if(b.kind==='drum'){
        const u=Math.min(1,b.t/b.flight);b.x=b.fromX+(b.toX-b.fromX)*u;b.y=b.fromY+(b.toY-b.fromY)*u;b.z=70*(1-u)+300*u*(1-u);
        if(u===1){b.done=true;s.slicks.push({x:b.toX,y:b.toY,t:0,life:4.4,rx:58,ry:24,tick:0});k.fx(s,'blast',b.toX,b.toY,14,{radius:64});s.shake=8;s.events.push('blast');
          if(((p.x-b.toX)/58)**2+((p.y-b.toY)/25)**2<1&&p.z<50)k.hurt(s,b,14,true);
          for(const o of s.barrels)if(o.hp>0&&Math.hypot(o.x-b.toX,(o.y-b.toY)*2)<70)k.strikeBarrel(s,o,99);}
      }
    }
    s.props=s.props.filter(b=>!b.done);
    for(const f of s.slicks){
      f.t+=dt;f.tick-=dt;const inside=a=>((a.x-f.x)/f.rx)**2+((a.y-f.y)/f.ry)**2<.85;
      if(f.t>.35&&f.t<f.life-.5&&f.tick<=0){
        if(inside(p)&&p.z<14&&p.hp>0){f.tick=.8;k.hurt(s,{x:f.x},6,true);}
        for(const n of s.enemies)if(n.hp>0&&!n.entry&&!isEngineer(n)&&!n.air&&inside(n)&&!(n.singed>s.age)){n.singed=s.age+.9;k.strike(s,n,8,{dir:n.x<f.x?-1:1,push:20,source:'fire'});}
      }
    }
    s.slicks=s.slicks.filter(f=>f.t<f.life);
  }
  // Una rueda que viene de frente se devuelve de un golpe.
  function swing(s,move){
    const p=s.player;
    for(const b of s.props)if(b.kind==='wheel'&&!b.mine&&Math.abs(b.y-p.y)<24&&(b.x-p.x)*p.face>-10&&(b.x-p.x)*p.face<move.reach+26&&p.z<50){
      b.mine=true;b.vx=p.face*640;b.t=0;b.hit=true;s.hitstop=.08;s.events.push('parry');s.score+=200;s.fx.push({type:'parry',x:b.x,y:b.y,z:34,dir:p.face,word:'¡DEVUELTA!'});
    }
  }

  // ── El maquinista ──
  const isEngineer=n=>n.kind==='engineer';
  const techniques={
    wrench:{label:'Abanico de llaves',row:3,wind:.60,active:.26,recover:.58,range:460,damage:10},
    drum:{label:'Bidón ardiendo',row:3,wind:.74,active:.24,recover:.62,range:430,damage:14},
    wheel:{label:'Rueda de vagón',row:3,wind:.86,active:.30,recover:.74,range:480,damage:18},
    hook:{label:'Gancho y cadena',row:3,wind:.62,active:1.05,recover:.66,range:175,damage:16},
    scrap:{label:'Lluvia de chatarra',row:3,wind:.78,active:.30,recover:1.0,range:620,damage:14}
  };
  const patterns=[['wrench','drum','wheel','hook','scrap'],['wheel','scrap','wrench','hook','drum']];
  const HOOK=[172,36];
  function daze(s,n,k){n.tech=null;n.dazed=1.9;n.z=0;n.age=0;k.activity(n,'hurt');s.events.push('dazed');s.shake=9;}
  function release(s,n,a,k){
    const p=s.player,rage=n.phase===2,hand={x:n.x+n.face*34,y:n.y};s.events.push(a.kind);
    if(a.kind==='wrench'){
      const aim=clamp((a.toY-n.y)/Math.max(90,Math.abs(a.toX-n.x)),-.4,.4);
      for(const fan of rage?[-.42,-.2,0,.2,.42]:[-.24,0,.24]){const slope=aim+fan;s.props.push({kind:'wrench',x:hand.x,y:n.y,z:44,t:0,vx:n.face*430,vy:430*slope,back:rage});}
    }else if(a.kind==='drum'){
      for(const o of rage?[-118,0,118]:[0]){const toX=clamp(a.toX+o,s.arenaLeft+40,s.arenaLeft+730),toY=clamp(a.toY+(o?Math.sign(o)*22:0),312,424);s.props.push({kind:'drum',x:hand.x,y:n.y,z:70,t:0,fromX:hand.x,fromY:n.y,toX,toY,flight:.66+Math.abs(o)/900});}
    }else if(a.kind==='wheel')s.props.push({kind:'wheel',x:hand.x,y:clamp(a.toY,312,424),z:0,t:0,vx:n.face*(rage?520:440)});
    else if(a.kind==='scrap'){
      const spots=rage?8:5;
      for(let i=0;i<spots;i++){const o=i?((i%2?1:-1)*(70+46*i)):0;drop(s,RAIN[(i+n.turn)%RAIN.length],clamp(p.x+o,s.arenaLeft+36,s.arenaLeft+735),i?clamp(330+((i*53+n.turn*31)%94),312,424):p.y,.72+i*.16,{gift:i===1});}
    }
  }
  function engineer(s,n,dt,k){
    const p=s.player,pace=k.tune('bosses.speed')*(n.phase===2?1.22:1);
    if(n.dazed>0){n.dazed-=dt;n.stun=0;if(n.dazed<=0){n.dazed=0;n.cool=.25;k.activity(n,'idle');}return;}
    // En la segunda mitad toca el silbato y entran dos fogoneros.
    if(n.phase===2&&!n.called){n.called=true;s.events.push('whistle');s.enemies.push(k.spawn(s,left('batter'),0),k.spawn(s,right('foreman'),1));}
    const dx=p.x-n.x,dy=p.y-n.y;
    if(!n.tech){
      // Primero enseña sus cinco ataques; luego los baraja, y en la segunda mitad con otro surtido.
      n.next??=k.order(s,n,patterns[0],patterns[n.phase===2?1:0]);const kind=n.next,m=techniques[kind];
      n.face=dx<0?-1:1;n.cool-=dt/k.tune('bosses.reload');
      const near=kind==='hook'?m.range*.62:kind==='scrap'?90:210,far=kind==='hook'?m.range*.8:330,gap=Math.abs(dx),ox=n.x,oy=n.y;
      if(n.cool>0||gap>m.range||kind==='wheel'&&Math.abs(dy)>30){
        if(gap>far)n.x+=n.face*foes.engineer.speed*pace*dt;else if(gap<near&&kind!=='hook')n.x-=n.face*foes.engineer.speed*pace*.9*dt;
        if(Math.abs(dy)>5)n.y+=Math.sign(dy)*foes.engineer.speed*pace*.6*dt;
        n.x=clamp(n.x,s.arenaLeft+30,s.arenaLeft+738);n.y=clamp(n.y,308,427);
        k.activity(n,ox!==n.x||oy!==n.y?'walk':'idle');return;
      }
      n.tech={kind,t:0,toX:clamp(p.x,s.arenaLeft+30,s.arenaLeft+738),toY:p.y};n.turn++;n.next=null;n.age=0;k.activity(n,kind);s.events.push('wind');return;
    }
    const a=n.tech,m=techniques[a.kind];a.t+=dt;
    if(a.t<m.wind){if(a.kind!=='hook'){a.toX=clamp(p.x,s.arenaLeft+30,s.arenaLeft+738);if(a.t<m.wind*.7)a.toY=p.y;n.face=dx<0?-1:1;}return;}
    if(!a.released){a.released=true;release(s,n,a,k);}
    if(a.kind==='wheel'&&n.phase===2&&!a.second&&a.t>m.wind+.42){a.second=true;s.props.push({kind:'wheel',x:n.x+n.face*34,y:clamp(p.y,312,424),z:0,t:0,vx:n.face*520});s.events.push('wheel');}
    if(a.kind==='hook'&&a.t<m.wind+m.active){
      n.x=clamp(n.x+Math.sign(dx)*118*pace*dt,s.arenaLeft+30,s.arenaLeft+738);n.y=clamp(n.y+Math.sign(dy)*70*pace*dt,308,427);
      const d=(dx/HOOK[0])**2+(dy/HOOK[1])**2;
      if(!a.connected&&d<1&&p.z<40){a.connected=true;k.hurt(s,n,m.damage,true);}
      k.wreckArea(s,n.x,n.y,90,18,30);
    }
    if(a.t>=m.wind+m.active+m.recover){n.tech=null;n.cool=n.phase===2?.22:.42;k.activity(n,'idle');}
  }

  const level={zones,waves,foes,fixtures,fixtureSpots,barrelSpots,ventSpots,riders,techniques,final:'engineer',supplySpots,meals,
    stepSpan:{inspector:32,porter:28,engineer:34},bodyScale:{inspector:1.44,porter:1.78,engineer:1.62},
    start(s){Object.assign(s,{ride:rideFor(s.wave),jolt:{phase:'calm',t:0,wait:3.4,dir:1,count:0},props:[],slicks:[]});},
    step(s,input,dt,k){travel(s,dt,k);jolts(s,dt,k);props(s,dt,k);},
    cleared(s){s.props=s.props.filter(b=>b.mine);},
    bounds,window,control,ready,swing,broken,bosses:{engineer},
    portal:(gate,route)=>route==='coach'?{x:DOOR,y:SILL+1,toY:334,duration:1.5}:route==='cover'?{x:gate.x+250,y:366}:route==='cab'?{x:gate.x+30,y:306}:null
  };
  const Q=Base.make(level);
  const api={...Q,level,TRAIN,CLOSE,ARRIVE,RIDE,JOLT,HOOK,patterns,DOOR,IN,EXIT,OUT,SILL,moving,place,rideFor,isEngineer};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ArcadeTren=api;
})(typeof window!=='undefined'?window:globalThis);
