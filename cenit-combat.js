(function(root){
  'use strict';
  // The order also identifies each row of the illustrated fleet.
  const fleet=[
    {id:'aguja',name:'Aguja',hp:3,span:12,reload:3.1,turn:1.26,speed:54,offsets:[[0,0]]},
    {id:'manta',name:'Manta',hp:5,span:18,reload:4.4,turn:.76,speed:44,offsets:[[-.19,0],[0,0],[.19,0]]},
    {id:'martillo',name:'Martillo',hp:10,span:19,reload:4.7,turn:.52,speed:32,offsets:[[0,0]]},
    {id:'avispa',name:'Avispa',hp:4,span:14,reload:3.4,turn:1.46,speed:61,offsets:[[-.055,0],[.055,0]]},
    {id:'centinela',name:'Centinela',hp:8,span:14,reload:4.8,turn:.7,speed:36,offsets:[[0,0]]},
    {id:'tijera',name:'Tijera',hp:7,span:17,reload:4.2,turn:.88,speed:42,offsets:[[-.13,.025],[.13,-.025]]},
    {id:'espectro',name:'Espectro',hp:5,span:16,reload:3.8,turn:1.62,speed:57,offsets:[[0,0]]}
  ];
  function model(n){return fleet.find(v=>v.id===n.model)||fleet[n.kind==='hunter'?2:0];}
  // La fortaleza mide 2,3 veces su lámina. Seis torretas guardan el núcleo: cuatro en las alas y dos arriba.
  const SCALE=2.3,UNIT=.205*SCALE,CORE=420,TURRETS=[[-33,5,85,1],[33,5,85,1],[-18,9,85,1],[18,10,85,1],[-8,16,120,2],[9,17,120,2]];
  const TOTAL=CORE+TURRETS.reduce((n,v)=>n+v[2],0),armor=difficulty=>Math.round(TOTAL*difficulty);
  function build(b,scale,fraction=1){
    b.turrets=TURRETS.map(([x,y,hp,group])=>({x,y,group,hp:hp*scale*fraction,max:hp*scale,flash:0}));b.core=CORE*scale*fraction;b.maxHp=TOTAL*scale;b.combatRevision=3;tally(b);b.stage=phase(b);return b;
  }
  const tally=b=>b.hp=Math.max(0,b.core)+b.turrets.reduce((n,q)=>n+Math.max(0,q.hp),0);
  // Fase 1: torretas de las alas. Fase 2: las de arriba y el hangar. Fase 3: el núcleo abierto.
  const phase=b=>b.turrets.some(q=>q.group===1&&q.hp>0)?1:b.turrets.some(q=>q.hp>0)?2:3;
  const spot=(b,x,y)=>mount(b,x*SCALE,y*SCALE);
  function targets(b){const now=phase(b);return now===3?[{id:b.id,kind:'core',owner:b,hp:b.core,...spot(b,0,0)}]:b.turrets.map((q,i)=>({id:b.id+'#'+i,kind:'turret',part:q,owner:b,hp:q.hp,...spot(b,q.x,q.y)})).filter(t=>t.hp>0&&t.part.group===now);}
  // Impacto en unidades de la lámina. El casco cerrado rebota las balas; devuelve lo que se ha quitado.
  function strike(s,b,x,y,damage){
    const q=b.turrets.filter(v=>v.hp>0&&Math.hypot(v.x-x,v.y+1-y)<6.4).sort((u,v)=>Math.hypot(u.x-x,u.y-y)-Math.hypot(v.x-x,v.y-y))[0];
    if(q){
      const dealt=Math.min(q.hp,damage);q.hp-=dealt;q.flash=.14;
      if(q.hp<=0){q.hp=0;const at=spot(b,q.x,q.y);s.fx.push({...at,vx:0,vy:0,vz:0,max:.9,life:.9,explosion:true,big:true});for(let i=0;i<3;i++)s.fx.push({x:at.x+(i-1)*5,y:at.y-3*i,z:at.z-4,vx:(i-1)*14,vy:10-6*i,vz:0,max:.7+i*.15,life:.7+i*.15,explosion:true});
        s.events.push({type:'blast'},{type:'cenitTurret',left:b.turrets.filter(v=>v.hp>0).length});}
      tally(b);return dealt;
    }
    if(phase(b)<3)return 0;
    const dealt=Math.min(b.core,damage*(Math.hypot(x,y)<=5?2:1));b.core-=dealt;tally(b);return dealt;
  }
  const patterns={
    fan:{label:'Abanico de proa',wind:1.05,count:2,gap:.4},
    sweep:{label:'Barrido lateral',wind:.95,count:7,gap:.16},
    cross:{label:'Fuego cruzado',wind:.9,count:4,gap:.24},
    lance:{label:'Lanza de plasma',wind:1.15,count:3,gap:.44},
    ring:{label:'Anillo de plasma',wind:1.1,count:3,gap:.55}
  };
  const collapseLength=3.25;
  function mount(b,x,y){
    return {x:b.x+Math.cos(b.yaw)*x,y:b.y+y,z:b.z-Math.sin(b.yaw)*x};
  }
  // Aim in fortress coordinates so the spread remains correct after any approach heading.
  function shotAt(s,b,fire,x,y,target,side,height,speed,kind){
    const from=mount(b,x*SCALE,y*SCALE),dx=target.x+Math.cos(b.yaw)*side-from.x,dy=target.y+height-from.y,
      dz=target.z-Math.sin(b.yaw)*side-from.z,d=Math.hypot(dx,dy,dz)||1;
    fire(s,from,{x:dx/d,y:dy/d,z:dz/d},speed,kind,true);
  }
  const speedOf=stage=>stage===3?117:stage===2?108:101;
  // Cada antena derribada (s.blind) retrasa la fijación de la lanza.
  function updateBoss(s,b,dt,fire){
    if(!b.turrets)build(b,s.bossScale??s.difficulty,b.maxHp?b.hp/b.maxHp:1);
    const stage=phase(b);for(const q of b.turrets)q.flash=Math.max(0,q.flash-dt);
    const p=s.player,side=(p.x-b.x)*Math.cos(b.yaw)-(p.z-b.z)*Math.sin(b.yaw);
    const range=Math.hypot(p.x-b.x,p.z-b.z),target={x:p.x,y:p.y,z:p.z};
    if(b.stage!==stage){
      b.stage=stage;b.coreOpen=stage>2;b.attack=null;b.fire=1.3;b.volley=null;b.told=stage;
      if(stage>1)s.events.push({type:'cenitStage',stage});
    }
    // Cada torreta viva dispara por turno: carga un instante y tira a donde va el cazador.
    if(stage<3){
      if(b.volley){b.volley.t-=dt;const q=b.turrets[b.volley.i];if(!(q.hp>0))b.volley=null;else if(b.volley.t<=0){for(const side of stage===1?[0]:[-4,4])shotAt(s,b,fire,q.x,q.y,target,side,0,speedOf(stage)-8,'bolt');b.volley=null;b.turretWait=(stage===1?.62:.5)/Math.sqrt(s.difficulty);}}
      else if((b.turretWait=(b.turretWait??1)-dt)<=0){const list=b.turrets.map((q,i)=>[q,i]).filter(([q])=>q.hp>0);b.turn=((b.turn||0)+1)%list.length;b.volley={i:list[b.turn][1],t:.5};}
    }
    // El hangar suelta cazas de dos en dos mientras queden torretas arriba, y uno solo al final.
    if(stage>=2){
      const guards=s.enemies.filter(n=>n.mission==='guard'&&n.hp>0).length,most=stage===2?2:1;b.hangar=(b.hangar??1.4)-dt;
      if(b.hangar<=0&&guards<most){b.hangar=stage===2?6.5:9;for(let i=guards;i<most;i++){const m=fleet[(b.salvo+i*3)%fleet.length],hp=Math.ceil(m.hp*s.difficulty);s.enemies.push({id:'guardia'+(b.launched=(b.launched||0)+1),kind:'escort',model:m.id,mission:'guard',side:i%2?1:-1,x:b.x,y:b.y-6,z:b.z,yaw:b.yaw+Math.PI,phase:i*2.4,age:0,fire:2.4+i,hp,maxHp:hp,flash:0});}s.events.push({type:'cenitHangar'});}
    }
    // An exposed pilot can break this independent lock by changing lane or altitude.
    if(stage>=2){
      const anchor=b.track;
      if(!anchor||Math.hypot(p.x-anchor.x,p.y-anchor.y,p.z-anchor.z)>12){
        b.track=target;b.tracking=0;
      }else b.tracking=(b.tracking||0)+dt;
      if(b.lockPulse>0){
        b.lockPulse-=dt;
        if(b.lockPulse<=0){
          shotAt(s,b,fire,0,0,b.lockAim,0,0,139,'plasma');b.tracking=-1.1;
          s.events.push({type:'cenitVolley',attack:'lance'});
        }
      }else if(b.tracking>1.05+.3*(s.blind||0)){
        b.lockAim=target;b.lockPulse=.9;s.events.push({type:'cenitCharge',attack:'lance'});
      }
    }
    if(!b.attack){
      if(b.fire>0)return;
      const previous=b.lastAttack;
      const order=range<132?['fan','cross','sweep','lance']:Math.abs(side)>32?['cross','sweep','fan','lance']:['sweep','fan','cross','lance'];
      const pool=stage===1?order.filter(id=>id!=='lance'):stage===2?order:['ring','lance','sweep','ring','fan','cross'];
      let id=pool[b.salvo%pool.length];
      if(id===previous)id=pool[(b.salvo+1)%pool.length];
      b.attack=id;b.lastAttack=id;b.salvo++;b.fired=0;b.aim=target;b.sweepSign=side<0?-1:1;
      b.fire=patterns[id].wind;s.events.push({type:'cenitCharge',attack:id});return;
    }
    if(b.fire>0)return;
    const attack=b.attack,pattern=patterns[attack],i=b.fired,aim=b.aim;
    const speed=speedOf(stage);
    switch(attack){
      case 'fan':
        for(let j=-2;j<=2;j++)shotAt(s,b,fire,i?17:-17,-3,aim,(j+(i?.4:0))*16,0,speed,'bolt');
        break;
      case 'sweep':
        shotAt(s,b,fire,b.sweepSign*(-36+i*12),2,aim,b.sweepSign*(-42+i*14),0,speed+8,'bolt');break;
      case 'cross':
        for(const d of [-1,1])shotAt(s,b,fire,32*d,5,aim,-d*(19-i*8),d*(i-1)*4,speed,'bolt');
        break;
      case 'ring':
        // Anillos que se cierran sobre el punto fijado, abiertos siempre por el mismo lado.
        for(let j=0;j<12;j++){const a=j*Math.PI/6,r=30-i*9;if(Math.abs(Math.atan2(Math.sin(a-(b.sweepSign>0?0:Math.PI)),Math.cos(a-(b.sweepSign>0?0:Math.PI))))<.6)continue;shotAt(s,b,fire,0,0,aim,Math.cos(a)*r,Math.sin(a)*r*.6,speed-14,'bolt');}
        break;
      case 'lance':
        shotAt(s,b,fire,0,0,aim,0,0,155,'plasma');
        // The next pulse has a fresh aim point, locked for the whole warning interval.
        b.aim=target;break;
    }
    b.fired++;
    if(i===0)s.events.push({type:'cenitVolley',attack});
    if(b.fired<pattern.count)b.fire=pattern.gap;
    else{b.attack=null;b.fire=(stage===1?1.35:stage===2?1.05:.75)/Math.sqrt(s.difficulty);}
  }
  function wingFire(s,n,fire){
    const p=s.player,m=model(n),dx=p.x-n.x,dy=p.y-n.y,dz=p.z-n.z,d=Math.hypot(dx,dy,dz)||1;
    const fx=dx/d,fy=dy/d,fz=dz/d;
    const plasma=m.id==='martillo'||m.id==='centinela',speed=(plasma?38:54)+(s.blend||0)*28;
    for(const [side,y] of m.offsets){
      const origin=m.id==='tijera'?mount(n,Math.sign(side)*4,0):n;
      const cross=side*(m.id==='tijera'?-1:1);
      fire(s,origin,{x:fx+fz*cross,y:fy+y,z:fz-fx*cross},speed,plasma?'plasma':'bolt',true);
      s.shots[s.shots.length-1].vz+=s.speed*(1-s.blend);
    }
    n.fire=m.reload/Math.sqrt(s.difficulty);
    if(m.id==='espectro'&&!n.echo){n.fire=.36;n.echo=true;}else n.echo=false;
  }
  const api={SCALE,UNIT,TURRETS,CORE,build,tally,phase,targets,strike,fleet,model,patterns,mount,armor,collapseLength,updateBoss,wingFire};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ArcadeCenit=api;
})(typeof window!=='undefined'?window:globalThis);
