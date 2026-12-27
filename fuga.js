(function(root){
  'use strict';
  const Grenades=typeof module!=='undefined'&&module.exports?require('./grenades'):root.ArcadeGrenades;
  const Route=typeof module!=='undefined'&&module.exports?require('./fuga-route'):root.FugaRoute;
  const Combat=typeof module!=='undefined'&&module.exports?require('./fuga-combat'):root.FugaCombat;
  const Tabano=typeof module!=='undefined'&&module.exports?require('./fuga-tabano'):root.FugaTabano;
  const {sectors,finish}=Route,tune=(id,fallback=1)=>root.ArcadeBalance?.get?.(id)??fallback;
  const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
  const lanes=[-3.4,0,3.4],kinds=['sedan','traffic','truck','turret','traffic','sedan','truck','sedan','turret'];
  function center(z){return 43*Math.sin(z/237)+21*Math.sin(z/121+.7)+65*Math.sin(z/537);}
  function slope(z){return 43/237*Math.cos(z/237)+21/121*Math.cos(z/121+.7)+65/537*Math.cos(z/537);}
  function curvature(z){return -43/237**2*Math.sin(z/237)-21/121**2*Math.sin(z/121+.7)-65/537**2*Math.sin(z/537);}
  const roadblocks=[[680,1],[1910,-1],[3230,1],[4590,-1],[6030,-1],[7390,1]];
  for(let j=1;j<=3;j++)for(const [z,side] of roadblocks.slice(0,6))if(z+j*8000<finish-1200)roadblocks.push([z+j*8000,j===1?-side:side]);
  const gates=sectors.slice(1).map(o=>o.z);
  const repairs=sectors.flatMap((o,i)=>[1,2].map(j=>({z:o.z+j*1600,x:lanes[(i+j)%3]})));
  function checkpoint(s){
    return {version:1,stage:s.stage,time:s.time,wrecks:s.wrecks,score:s.score,gap:clamp(s.boss.z-s.z,200,430)};
  }
  function resume(save,scale){
    const s=create(scale);
    if(save?.version!==1||!Number.isInteger(save.stage)||!sectors[save.stage]||!save.stage)return s;
    s.stage=save.stage;s.z=sectors[s.stage].z;s.mode='race';s.speed=74;
    s.time=Number.isFinite(save.time)?Math.max(0,save.time):0;s.age=s.time+2.6;
    s.wrecks=Number.isInteger(save.wrecks)?Math.max(0,save.wrecks):0;
    s.score=Number.isFinite(save.score)?Math.max(0,save.score):0;
    s.boss.z=s.z+clamp(Number(save.gap)||280,200,430);
    s.next=Math.ceil((s.z+60)/136);s.banner=2.4;Tabano.skip(s);
    return s;
  }
  function create(scale={}){return Combat.arm({mode:'launch',stage:0,banner:0,impacts:[],age:0,time:0,z:0,x:0,vx:0,speed:0,hp:100,nitro:1,boost:false,
    driftSide:0,driftHeld:false,driftBuffer:0,slideTime:0,assistedDrift:false,lastSteer:0,slip:0,skids:[],marking:false,
    posts:roadblocks.map(([z,side])=>({z,side,x:side*3.4,officerX:side*4.65,phase:'watch',reaction:0,steps:0,hitAt:null})),
    boss:{kind:'boss',id:'boss',z:13,x:-2.6,vx:0,speed:0},cars:[],shots:[],grenades:[],wrecks:0,next:0,immune:0,shake:0,events:[]},scale);}
  function spawn(s){
    const i=s.next++,kind=kinds[i%kinds.length],lane=lanes[(i*7+Math.floor(i/3))%3],z=105+i*136;
    // Durante el duelo final y frente a la cisterna solo queda la mitad de la escolta.
    if((s.duel||s.tanker||s.heli)&&i%2)return;
    s.cars.push(Combat.car(s,{id:i,kind,z,lane,speed:kind==='truck'?34:kind==='traffic'?41:47+i%6,shot:1.4+i%3}));
    // Desde el viaducto la escolta viaja por parejas, y en la ronda casi siempre.
    if((z>19300?i%3<2:z>4900&&i%3===0)&&!s.duel&&!s.heli)s.cars.push(Combat.car(s,{id:'par'+i,kind:i%2?'sedan':'turret',z:z+34,lane:lanes[(lanes.indexOf(lane)+1)%3],speed:49,shot:2.1}));
  }
  const wreck=(s,n)=>Combat.wreck(s,n);
  // Tráfico visible desde el principio de la ruta: lo usa la llegada para que ya esté en marcha.
  function populate(s){while(105+s.next*136<760)spawn(s);}
  function hurt(s,amount,kind,side){
    if(s.respawnProtection>0||s.immune>0||s.god)return;
    const loss=amount*(s.difficulty||1)*tune('enemies.damage')/(s.kit?.armor||1)/tune('vehicles.armor');
    s.hp=Math.max(0,s.hp-loss);s.immune=s.protection||1.6;s.shake=.25;
    s.impacts.push({kind,side:Math.sign(side)||1,at:s.time,loss});
    if(s.impacts.length>24)s.impacts.shift();
    s.events.push('hurt');
  }
  function service(s,points){
    s.hp=Math.min(100,s.hp+points);
    while(s.impacts.length&&s.impacts.reduce((sum,h)=>sum+h.loss,0)>100-s.hp+.1)s.impacts.shift();
  }
  function passingLane(posts,z,lane,steer=true){
    // Nadie sube a una rampa de obra: se aparta al carril de al lado.
    const ramp=steer&&Tabano.ramps.find(r=>r.z-z<90&&r.z-z>-3&&Math.abs(lane-r.x)<2.9);if(ramp)lane=ramp.x===0?(lane<0?-3.4:3.4):0;
    const post=posts.find(p=>p.hitAt===null&&p.z-z<100&&p.z-z> -10&&Math.abs(lane-p.x)<2.6);
    return post?post.x-post.side*3.65:lane;
  }
  function hitsBarrier(p,oldX,oldZ,x,z,width){
    if(p.hitAt!==null||oldZ>p.z||z<p.z)return false;
    const impactX=oldX+(x-oldX)*(p.z-oldZ)/Math.max(.001,z-oldZ);
    return Math.abs(impactX-p.x)<1.30+width;
  }
  function patrols(s,oldX,oldZ,dt){
    for(const p of s.posts){
      const distance=p.z-s.z;
      if(p.phase==='watch'&&distance<clamp(s.speed*1.25,42,115)&&distance>=-2){
        p.phase='alert';p.reaction=.2;
      }else if(p.phase==='alert'){
        p.reaction-=dt;if(p.reaction<=0)p.phase='run';
      }else if(p.phase==='run'){
        const step=Math.min(9.6-Math.abs(p.officerX),5.6*dt);
        p.officerX+=p.side*step;p.steps+=step;
        if(Math.abs(p.officerX)>=9.59)p.phase='safe';
      }
      if(!Tabano.airborne(s)&&hitsBarrier(p,oldX,oldZ,s.x,s.z,.94)){
        p.hitAt=s.time;p.impactSpeed=s.speed;s.speed*=.80;s.vx-=p.side*2.8;hurt(s,7,'Valla',p.side);s.events.push('barrier');
      }
    }
  }
  function drive(s,i,dt){
    s.braking=!!i.brake;
    const steer=Number(!!i.right)-Number(!!i.left),off=Math.abs(s.x)>5.55;
    // En el aire no hay ruedas que frenen ni derrapen: solo se corrige el rumbo.
    const handbrake=!s.h&&!!(i.drift||(i.brake&&steer));
    if(steer)s.lastSteer=steer;
    if(i.driftTap||(handbrake&&!s.driftHeld))s.driftBuffer=1.05;
    s.driftHeld=handbrake;s.slideTime=Math.max(0,s.slideTime-dt);
    if(s.driftSide&&s.assistedDrift&&steer&&s.slideTime>.20){s.driftSide=steer;s.assistedDrift=false;}
    if(s.driftSide&&(off||s.speed<5||steer*s.driftSide<0||(!handbrake&&!s.slideTime)))s.driftSide=0;
    if(s.driftBuffer>0&&!off&&s.speed>=9&&!s.driftSide){
      s.driftSide=steer||s.lastSteer||Math.sign(curvature(s.z+24))||1;
      s.assistedDrift=!steer;s.slideTime=.48;s.driftBuffer=0;s.events.push('drift');
    }
    s.driftBuffer=Math.max(0,s.driftBuffer-dt);
    const recovering=steer*s.slip<0||off;
    const targetSlip=s.driftSide*(steer?.66:.56);
    s.slip+=(targetSlip-s.slip)*(1-Math.exp(-(s.driftSide?5:recovering?7:3.8)*dt));
    if(!s.driftSide&&Math.abs(s.slip)<.002)s.slip=0;
    s.boost=!!(i.boost&&!i.brake&&!s.driftSide&&Math.abs(s.slip)<.18&&s.nitro>.005);
    s.nitro=clamp(s.nitro+(s.boost?-.22:i.boost?0:.068*tune('vehicles.turbo'))*dt,0,1);
    let target=(s.boost?99:i.gas?83:62)*(s.kit?.engine||1)*tune('vehicles.speed');
    if(s.driftSide)target=i.brake?54:i.gas?74:61;
    else if(i.brake)target=27;
    if(off)target=Math.min(target,47);
    s.speed+=clamp(target-s.speed,-(s.driftSide?14:i.brake?47:24)*dt,(s.boost?28:16)*dt);
    const slip=Math.min(1,Math.abs(s.slip)/.60);
    // With the rear unloaded, steering changes the heading before the tyres regain lateral grip.
    const grip=recovering?6.4:8-6.25*slip;
    const wheel=steer||(s.driftSide*.52);
    s.vx+=(wheel*(4+s.speed*.067)*tune('vehicles.steer')-s.vx)*(1-Math.exp(-grip*dt));
    const slide=s.vx-curvature(s.z)*s.speed*s.speed*(.46+.11*slip);
    // El coche se queda del lado de la calzada: ni monta la valla ni atraviesa las farolas. Contra la valla, roza y saca chispas.
    const side=Math.sign(s.x)||1,edge=5.7,out=Math.abs(s.x)>edge;
    s.x=out?s.x-side*Math.min(Math.abs(s.x)-edge,6*dt):clamp(s.x+slide*dt,-edge,edge);s.z+=s.speed*dt;
    const touching=Math.abs(s.x)>=edge-.001&&slide*s.x>0;
    if(touching&&s.x*s.vx>0)s.vx=0;
    s.scrape=touching&&(Route.rail(s.z,side)||Route.tunnelAt(s.z,0))?(s.scrape||0)+dt:0;
    if(s.scrape&&(s.scrape<=dt||Math.floor(s.scrape/.55)!==Math.floor((s.scrape-dt)/.55)))s.events.push('scrape');
    if(Math.abs(s.slip)>.11&&!off&&!s.h){
      const last=s.skids.at(-1);
      if(!s.marking||!last||s.z-last.z>=.54){
        s.skids.push({x:s.x,z:s.z,yaw:s.slip,join:s.marking});s.marking=true;
      }
    }else s.marking=false;
    while(s.skids.length&&s.skids[0].z<s.z-12)s.skids.shift();
  }
  function traffic(s,dt){
    while(105+s.next*136<s.z+760)spawn(s);
    for(const n of s.cars){
      const oldZ=n.z,oldX=n.x;
      n.z+=n.speed*dt;n.flash=Math.max(0,n.flash-dt);n.bump=Math.max(0,n.bump-dt);n.hit=Math.max(0,n.hit-dt);
      if(n.crash){Combat.roll(s,n,dt);continue;}
      if(n.air){Tabano.step(s,n,dt,Combat);continue;}
      if(n.kind==='tanker')Combat.tanker(s,n,dt);
      n.x+=n.vx*dt;n.vx*=Math.exp(-1.8*dt);
      const delta=n.z-s.z,armed=n.kind==='sedan'||n.kind==='turret';
      if(armed)Combat.escort(s,n,dt);
      if(Math.abs(n.x)>6.15&&n.kind!=='tanker'){wreck(s,n);continue;}
      if(!n.bump){
        const lane=passingLane(s.posts,n.z,n.lane);
        n.x+=(lane+(armed?.55*Math.sin(s.time*1.1+n.seed):0)-n.x)*dt*(lane===n.lane?.8:2.25);
      }
      const post=s.posts.find(p=>hitsBarrier(p,oldX,oldZ,n.x,n.z,n.width));
      if(post){
        post.hitAt=s.time;post.impactSpeed=n.speed;n.speed*=.82;n.bump=.75;n.vx-=post.side*2;
        if(Math.abs(delta)<100)s.events.push('barrier');
      }
      n.shot-=dt;
      if(armed&&delta>10&&delta<105&&n.shot<=0){
        n.flash=.3;n.shot=(n.kind==='turret'?1.35:2.4)*tune('enemies.reload');
        if(n.kind==='sedan'&&!n.justLobbed&&!s.grenades.length&&s.speed>22){
          const flight=.58,fuse=.83,targetZ=s.z+s.speed*(flight+fuse);
          s.grenades.push(Grenades.lob(n.x+1,n.z,1.17,s.x,targetZ,2.65,{flight,fuse,rise:2.3}));
          n.flash=0;n.justLobbed=true;s.events.push('grenade');
        }else{n.justLobbed=false;Combat.enemyShot(s,n);}
      }
      if(Math.abs(delta)<5.1&&Math.abs(n.x-s.x)<n.width+1&&!n.bump&&!Tabano.airborne(s)){
        const dir=Math.abs(s.vx)>1?Math.sign(s.vx):(n.x>=s.x?1:-1);
        const heavy=n.kind==='truck'||n.kind==='tanker';
        n.bump=1.2;n.vx=dir*(heavy?n.kind==='tanker'?1.5:5:12);if(n.kind!=='tanker')n.lane=clamp(n.x+dir*2.6,-5.7,5.7);
        s.vx=-dir*4;s.speed*=heavy?.73:.87;s.x-=dir*.35;hurt(s,heavy?15:8,'Choque',n.x-s.x);
        s.events.push('bump');Combat.strike(s,n,7,true);
      }
    }
    for(let i=0;i<s.cars.length;i++)for(let j=i+1;j<s.cars.length;j++){
      const a=s.cars[i],b=s.cars[j];if(a.crash||b.crash||a.air||b.air||(a.bump&&b.bump)||Math.abs(a.z-b.z)>5||Math.abs(a.x-b.x)>a.width+b.width)continue;
      // La cisterna no frena por nadie: aparta lo que encuentra.
      if(a.kind==='tanker'||b.kind==='tanker'){const n=a.kind==='tanker'?b:a;n.vx=(n.x>=0?1:-1)*9;Combat.strike(s,n,99);continue;}
      const dir=a.x>=b.x?1:-1;a.vx=dir*8;b.vx=-dir*8;a.bump=b.bump=1.1;
      if(a.speed>b.speed)a.speed=b.speed-3;else b.speed=a.speed-3;
      if(Math.abs(a.z-s.z)<110)s.events.push('bump');
    }
    s.cars=s.cars.filter(n=>n.z>s.z-26&&!n.away);
    for(const g of s.grenades){
      if(Grenades.advance(g,dt)){s.events.push('blast');Combat.explode(s,g.tx,g.ty,3.4,8);}
      if(!g.hit&&g.age>=g.flight+g.fuse&&!Grenades.spent(g)&&!Tabano.airborne(s)&&Grenades.inside(g,s.x,s.z)){
        g.hit=true;hurt(s,13,'Granada',g.tx-s.x);
      }
    }
    s.grenades=s.grenades.filter(g=>!Grenades.spent(g));
    Combat.stray(s,dt);
    for(const b of s.shots){const before=b.z-s.z;b.z+=b.speed*dt;b.x+=b.vx*dt;if(before>=-4&&b.z-s.z<=3&&!Tabano.airborne(s)&&Math.abs(b.x-s.x)<1.1){hurt(s,5,'Disparo',b.x-s.x);b.hit=true;}}
    s.shots=s.shots.filter(b=>!b.hit&&b.z>s.z-6&&b.z<s.z+200);
  }
  function update(s,i={},dt){
    s.events=[];if(!['launch','race'].includes(s.mode))return;s.age+=dt;
    if(s.mode==='launch'){if(i.driftTap||i.drift)s.driftBuffer=1.05;s.boss.speed=Math.min(90,s.age*46);s.boss.z+=s.boss.speed*dt;
      if(s.age>=2.6){s.mode='race';s.events.push('go');}return;}
    s.time+=dt;s.immune=Math.max(0,s.immune-dt);s.shake=Math.max(0,s.shake-dt);
    const oldX=s.x,oldZ=s.z;
    drive(s,i,dt);Tabano.fly(s,oldZ,dt,Combat);patrols(s,oldX,oldZ,dt);
    // La escolta cubre la huida hasta el puerto. Allí el coupé planta cara, y en la recta
    // final pierde su ventaja y se puede interceptar.
    const gap=s.boss.z-s.z,home=s.z>=finish-1700;
    if(!s.duel&&s.stage===gates.length&&s.z>=gates.at(-1)+120&&!s.boss.down){s.duel=true;s.events.push('duel');}
    const chase=home||s.boss.hp<s.boss.maxHp/3&&s.z>gates.at(-1)+2300?62:s.duel?
      clamp(s.speed+((s.phase>1?22:27)+6*Math.sin(s.time*.6)-gap)*.9,40,118):
      clamp(78+Math.sin(s.z/320)*3+(275-gap)*.055,67,110);
    let pace=chase*(home?1:tune('bosses.speed'));
    if(!s.duel&&gap<150)pace=Math.max(s.speed+(gap<85?9:5),pace);
    const stop=Tabano.ramPace(s,gap);if(stop!=null)pace=stop;
    s.boss.speed+=clamp(pace-s.boss.speed,-(stop!=null?52:34)*dt,34*dt);
    s.banner=Math.max(0,s.banner-dt);
    s.boss.z+=s.boss.speed*dt;
    const lane=(s.duel?3.5:2.8)*Math.sin(s.boss.z/(s.duel?118:175)),was=s.boss.x;
    s.boss.x+=(passingLane(s.posts,s.boss.z,s.boss.ram?s.boss.ram.x:lane,!s.boss.ram)-s.boss.x)*(1-Math.exp(-(s.boss.ram?4.6:2.4)*dt));
    s.boss.vx=(s.boss.x-was)/dt;
    traffic(s,dt);Combat.update(s,i,dt,hurt);
    if(s.hp>0){
      for(const pack of repairs)if(oldZ<pack.z&&s.z>=pack.z&&Math.abs(pack.x-s.x)<1.75){
        service(s,24);s.events.push('repair');
      }
      for(const pack of s.drops)if(!pack.taken&&oldZ<pack.z&&s.z>=pack.z&&Math.abs(pack.x-s.x)<1.75){
        pack.taken=true;service(s,18);s.events.push('repair');
      }
      if(s.z>=gates[s.stage]){
        s.stage++;s.banner=2.5;service(s,100);s.nitro=1;
        s.events.push('checkpoint');
      }
      if(s.z>=finish-1700&&oldZ<finish-1700)s.events.push('chase');
    }
    if(s.hp<=0)s.mode='wrecked';
    else if(!s.h&&(s.boss.hp<=0||s.stage===gates.length&&s.boss.z-s.z<=4)){s.boss.hp=0;s.boss.down=true;s.boss.cloak=0;s.mode='caught';}
    else if(s.boss.z>=finish||s.boss.z-s.z>960)s.mode='escaped';
    if(s.mode!=='race')s.grenades=[];
  }
  const api={create,populate,update,hurt,curvature,finish,center,slope,sectors,gates,repairs,checkpoint,resume};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.FugaRoad=api;
})(typeof window==='undefined'?globalThis:window);
