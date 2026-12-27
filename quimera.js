(function(root){
  'use strict';
  const Grenades=typeof module!=='undefined'&&module.exports?require('./grenades'):root.ArcadeGrenades;
  // Base de los combates callejeros. Sin argumento es el Distrito Quimera; otro especial pasa sus
  // encuentros, su reparto y unos pocos ganchos (`start`, `step`, `ready`, `bounds`, `bosses`).
  function make(level={}){
  const zones=level.zones||['Calle del muelle','Lonja del puerto','Varadero del Lobo','Canal de servicio','Patio de bombas','Dique de contención','Zona de carga','Pabellón de aislamiento','Laboratorio Quimera'];
  const right=kind=>({kind,route:'right'}),left=kind=>({kind,route:'left'}),hatch=kind=>({kind,route:'hatch'}),
    shutter=kind=>({kind,route:'shutter'}),air=()=>({kind:'jet',route:'air'});
  const waves=level.waves||[
    {x:400,door:-210,cast:[shutter('batter'),right('rifle'),left('batter')]},
    {x:815,cast:[right('warden'),left('knife'),right('batter'),left('knife')]},
    {x:1250,cast:[hatch('infected'),right('knife'),hatch('infected'),left('batter')]},
    {x:1640,hazard:'bike',cast:[air(),right('rifle'),left('batter'),air()]},
    {x:2090,cast:[left('foreman'),right('warden'),air(),left('knife'),right('batter')]},
    {x:2490,door:-150,cast:[shutter('blackWolf')]},
    {x:2915,cast:[right('rifle'),hatch('infected'),left('batter'),hatch('infected'),right('knife')]},
    {x:3330,cast:[air(),left('knife'),right('rifle'),left('warden')]},
    {x:3790,hazard:'bike',cast:[shutter('robot'),right('foreman'),left('rifle'),right('batter')]},
    {x:4195,cast:[hatch('infected'),hatch('infected'),left('warden'),right('knife'),hatch('infected')]},
    {x:4610,cast:[right('robot'),air(),left('rifle'),right('warden')]},
    {x:5070,cast:[shutter('gunner')]},
    {x:5490,door:385,hazard:'crane',cast:[shutter('warden'),right('batter'),left('knife'),right('foreman'),left('rifle')]},
    {x:5915,hazard:'crane',cast:[air(),hatch('infected'),air(),hatch('infected'),right('robot')]},
    {x:6350,door:20,hazard:'bike',cast:[shutter('robot'),left('rifle'),right('knife'),left('foreman'),right('batter')]},
    {x:6770,cast:[hatch('infected'),right('lote'),air(),left('knife'),hatch('infected')]},
    {x:7200,door:20,cast:[left('knife'),shutter('robot'),right('rifle'),left('warden'),air(),right('robot')]},
    {x:7620,door:-125,cast:[shutter('scientist')]}
  ];
  // Cuántos caben a la vez en la arena y cuántos atacan juntos: la calle empieza suave y se va cerrando.
  const crowd=4,heat=level.heat||(wave=>wave<4?{crowd,attackers:2}:wave<10?{crowd:5,attackers:3}:{crowd:6,attackers:3});
  // Bidones de combustible repartidos por las arenas y respiraderos del canal.
  const barrelSpots=level.barrelSpots||[[985,420],[1795,415],[3060,418],[3925,416],[4760,418],[6040,416],[6930,418]];
  const ventSpots=level.ventSpots||[[2790,372,0],[3260,398,1.1],[3680,392,.6],[4300,352,3.8]];
  // Keep the same space behind the final arena as in the original district.
  const worldEnd=waves[waves.length-1].x+310, maxCam=worldEnd-960;
  const moves={
    jab:{duration:.24,impact:.122,damage:9,reach:65,depth:22,push:10},
    cross:{duration:.33,impact:.157,damage:15,reach:73,depth:21,push:26},
    kick:{duration:.37,impact:.189,damage:19,reach:99,depth:23,push:38},
    uppercut:{duration:.43,impact:.246,damage:23,reach:58,depth:26,push:40,launch:300},
    sweep:{duration:.46,impact:.17,damage:14,reach:86,depth:31,push:30,launch:130},
    batSwing:{duration:.45,impact:.18,damage:27,reach:113,depth:28,push:49},
    heavySwing:{duration:.51,impact:.22,damage:34,reach:119,depth:26,push:54,launch:220},
    rifleShot:{duration:.17,impact:.05,damage:15,reach:700,depth:18,push:13},
    pistolShot:{duration:.25,impact:.09,damage:21,reach:560,depth:17,push:15},
    airkick:{duration:.35,impact:.10,damage:21,reach:92,depth:25,push:42},
    lunge:{duration:.42,impact:.12,damage:25,reach:104,depth:26,push:58,launch:190},
    slam:{duration:.62,impact:.20,damage:28,reach:92,depth:38,push:36,launch:250},
    knee:{duration:.30,impact:.13,damage:12,reach:40,depth:16,push:0},
    toss:{duration:.52,impact:.26,damage:20,reach:44,depth:18,push:0},
    whirl:{duration:.96,impact:.10,damage:19,reach:128,depth:50,push:46,launch:270}
  };
  // Distances from the pivot to the extended glove or boot in the 120 px action cells.
  const limbReach={jab:47,cross:49,uppercut:32,kick:49};
  const weapons={
    bat:{label:'Bate',move:'batSwing',sprite:'capBat',icon:0,uses:7,toss:26},
    alloy:{label:'Bate de metal',move:'heavySwing',sprite:'capAlloy',icon:1,uses:7,toss:32},
    carbine:{label:'Fusil',move:'rifleShot',sprite:'capRifle',icon:2,ranged:true,auto:true,uses:18,toss:18},
    pistol:{label:'Pistola',move:'pistolShot',sprite:'capPistol',icon:3,ranged:true,uses:10,toss:14}
  };
  const WHIRL=50;
  const foes={
    batter:{hp:38,speed:177,wind:.46,reach:84,damage:10,drop:'bat'},
    foreman:{hp:64,speed:119,wind:.71,reach:100,damage:15,drop:'alloy'},
    rifle:{drop:'carbine',hp:42,speed:130,wind:.43,reach:59,damage:9},
    knife:{hp:32,speed:204,wind:.30,reach:52,damage:7},
    warden:{hp:78,speed:100,wind:.55,reach:77,damage:16},
    jet:{drop:'pistol',hp:36,speed:155,wind:.42,reach:184,damage:8},
    infected:{hp:47,speed:126,wind:.39,reach:62,damage:11},
    robot:{hp:72,speed:102,wind:.58,reach:170,damage:12},
    blackWolf:{hp:290,speed:178,wind:.49,reach:70,damage:14,boss:true},
    gunner:{hp:260,speed:0,wind:.66,reach:900,damage:11,boss:true},
    lote:{hp:250,speed:112,wind:.78,reach:92,damage:17,boss:true},
    scientist:{hp:260,speed:105,wind:.59,reach:185,damage:9,boss:true},
    lizard:{hp:640,speed:158,wind:.48,reach:100,damage:16,boss:true},
    ...level.foes
  };
  // Un rival de otro nivel puede pelear como uno conocido (`like`) sin repetir sus reglas.
  const role=n=>foes[n.kind]?.like||n.kind,FINAL=level.final||'lizard',isFinal=n=>n.kind==='scientist'||n.kind===FINAL;
  const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
  const zoneOf=wave=>Math.min(zones.length-1,Math.floor(wave/2));
  // Pixel span of a planted sole in the authored gait, before projection.
  const stepSpan={batter:34,foreman:34,fighter:36,knife:33,rifle:30,warden:32,infected:25,lote:25,robot:28,...level.stepSpan};
  const armedRows={batter:0,foreman:1,capBat:2,capAlloy:3,capRifle:4,capPistol:5};
  // El paquete publicado renombra las hojas con su hash (deployment/build.py).
  const published=path=>(typeof ARCADE_ASSETS!=='undefined'&&ARCADE_ASSETS[path])||path;
  function characterSprites(){
    const paths={};
    for(const kind of ['fighter',...Object.keys(foes).filter(k=>!(k in armedRows)),'hero'])
      paths[kind]=published('assets/sprites/quimera-'+kind+'.png');
    for(const kind of new Set([...Object.keys(stepSpan),...Object.keys(armedRows)]))
      paths['steps_'+kind]=published('assets/sprites/quimera-pasos-'+kind+'.webp');
    return paths;
  }
  const bodyScale={batter:1.27,foreman:1.32,fighter:1.28,knife:1.34,rifle:1.22,warden:1.29,jet:1.63,infected:1.28,lote:1.8,robot:1.28,
    scientist:1.29,lizard:1.59,blackWolf:1.53,gunner:1.34,...level.bodyScale};
  // El fondo de la calle está pintado a la escala de su borde: nadie encoge más al salir de una puerta.
  function floorScale(y){return (Math.max(306,y)-80)/(366-80);}
  function scaleAt(a){
    const base=a.morph>0?bodyScale.scientist+(bodyScale.lizard-bodyScale.scientist)*(1-a.morph/1.8):bodyScale[a.kind];
    return base*floorScale(a.y);
  }
  function groundStep(a,fromX,fromY,dt){
    const dx=a.x-fromX,dy=(a.y-fromY)/.72;
    const distance=Math.hypot(dx,dy);
    a.stepping=distance>.001;
    if(a.stepping){
      const scale=bodyScale[a.kind]*floorScale((fromY+a.y)/2);
      const reverse=dx*a.face<0&&Math.abs(dx)>Math.abs(dy);
      a.stride=(1+a.stride+(reverse?-distance:distance)/(2*(stepSpan[a.kind]||32)*scale))%1;
    }
    a.gaitWeight=clamp(a.gaitWeight+(a.stepping?8:-8)*dt,0,1);
  }
  // Cajas de madera con un botiquín dentro: pocas, siempre iguales y pegadas al borde del paso.
  const supplies={medical:{hp:18,width:58,height:49,reward:'heal',amount:28}};
  const supplySpots=level.supplySpots||[[3,-186],[7,-186],[10,-110],[13,-250],[16,-20]],meals=level.meals||[5,11,15];
  function createSupplies(saved){
    return supplySpots.map(([id,offset])=>{
      const kind='medical',spec=supplies[kind],prior=Array.isArray(saved)?saved.find(item=>item?.id===id):null;
      const hp=Number.isInteger(prior?.hp)?clamp(prior.hp,0,spec.hp):spec.hp;
      return {id,kind,x:waves[id].x+offset,y:314,hp,taken:hp===0&&prior?.taken===true,hitAt:-10,brokenAt:-10,takenAt:-10,gained:0};
    });
  }
  // Mobiliario de la calle: tres estados pintados y una consecuencia propia al romperse.
  const fixtures={
    cask:{label:'Barrica',hp:26,width:46,height:54,score:120},
    fish:{label:'Cajón de pescado',hp:18,width:84,height:34,score:90},
    hydrant:{label:'Hidrante',hp:30,width:34,height:60,score:150},
    vending:{label:'Expendedora',hp:58,width:72,height:122,score:300},
    generator:{label:'Generador',hp:42,width:92,height:66,score:250},
    tank:{label:'Tanque de suero',hp:36,width:66,height:138,score:220},
    van:{label:'Furgón de Quimera',hp:150,width:236,height:108,score:1500,food:true},
    ...level.fixtures
  };
  const thing=f=>fixtures[f.kind].like||f.kind;
  // El primer uso de cada objeto apaga su rótulo de ayuda.
  const learn=(s,kind)=>{s.known[kind]=true;};
  // [encuentro, tipo, distancia a su centro]. El mobiliario va contra las fachadas, fuera del camino;
  // se golpea desde el carril alto. Una pieza por encuentro: en la calle solo quedan unas pocas barricas.
  const BACK=268,fixtureSpots=(level.fixtureSpots||[
    [0,'fish',-20],[1,'fish',215],[2,'vending',5],[2,'cask',290,424],[3,'hydrant',270],[4,'van',-30],[5,'cask',285,424],
    [6,'generator',-60],[7,'cask',290,424],[8,'vending',-45],[9,'hydrant',230],[10,'generator',30],[11,'cask',285,424],
    [12,'hydrant',5],[13,'van',135],[14,'generator',235],[15,'vending',40],[16,'tank',-100],[16,'tank',220],[17,'tank',10],[17,'tank',215]
  ]).map(([wave,kind,offset,y=BACK])=>[wave,kind,offset,y]);
  const JET=7;
  function createFixtures(gone){
    return fixtureSpots.map(([wave,kind,offset,y],id)=>{
      const broken=gone.includes(id);
      return {id,kind,wave,x:waves[wave].x+offset,y,lane:Math.max(306,y),hp:broken?0:fixtures[kind].hp,hitAt:-10,brokenAt:broken?-99:null,dir:1,roll:null,struck:null};
    });
  }
  const fixtureStage=f=>f.hp<=0?2:f.hp<=fixtures[f.kind].hp*.55?1:0;
  // Una patada, un choque o una explosión echa a rodar la barrica en vez de astillarla en el sitio.
  function smash(s,f,damage,dir=1,push=0){
    if(f.hp<=0||f.roll)return;
    const spec=fixtures[f.kind],before=fixtureStage(f);f.hp=Math.max(0,f.hp-damage);f.hitAt=s.age;f.dir=dir;
    spark(s,f.x,f.y-spec.height*.5,'hit');if(thing(f)!=='cask'&&!spec.rolls||push>=36||!f.hp)learn(s,fixtures[f.kind].tip||thing(f));
    if((thing(f)==='cask'||spec.rolls)&&push>=36){f.hp=Math.max(1,f.hp);f.roll={t:0,vx:dir*400,struck:new Set()};s.events.push('roll');return;}
    if(f.hp>0){fx(s,'wear',f.x,f.y,spec.height*.5,{kind:f.kind,worse:fixtureStage(f)!==before});s.events.push(fixtureStage(f)!==before&&['vending','tank','van'].includes(thing(f))?'glass':'boxHit');return;}
    wreckFixture(s,f);
  }
  function wreckFixture(s,f){
    const spec=fixtures[f.kind],near=(rx,ry,hit)=>{for(const n of s.enemies)if(n.hp>0&&!n.entry&&((n.x-f.x)/rx)**2+((n.y-f.lane)/ry)**2<1)hit(n);};
    f.hp=0;f.roll=null;f.brokenAt=s.age;s.score+=spec.score;s.wrecked=(s.wrecked||0)+1;
    fx(s,'wreck',f.x,f.y,spec.height*.5,{kind:f.kind,score:spec.score,dir:f.dir});
    s.events.push({cask:'boxBreak',fish:'splash',hydrant:'splash',vending:'glass',generator:'zap',tank:'glass',van:'crash',stack:'boxBreak'}[thing(f)]);
    if(spec.food)s.food.push({x:clamp(f.x+f.dir*34,s.cam+32,worldEnd-50),y:clamp(f.lane+20,310,424),used:false,at:s.age,amount:28});
    if(thing(f)==='generator'){s.shake=8;near(170,62,n=>{strike(s,n,18,{dir:Math.sign(n.x-f.x)||1,push:10,source:'shock'});if(n.hp>0&&!foes[n.kind].boss){n.stun=Math.max(n.stun,1.5);}});}
    if(thing(f)==='tank')near(96,44,n=>strike(s,n,22,{dir:Math.sign(n.x-f.x)||1,push:46,launch:220,source:'glass'}));
    if(thing(f)==='van'){s.shake=12;gainFury(s,40);}
    level.broken?.(s,f,tools);
  }
  // Todo lo que golpea una zona de la calle (cuerpos, motos, contenedores, bombas) pasa por aquí.
  function wreckArea(s,x,y,rx,ry,damage,dir=0,push=60){
    for(const f of s.fixtures)if(f.hp>0&&!f.roll&&Math.abs(f.x-x)<rx+fixtures[f.kind].width/2&&Math.abs(f.lane-y)<ry)smash(s,f,damage,dir||Math.sign(f.x-x)||1,push);
  }
  function rollingCasks(s,dt){
    for(const f of s.fixtures){
      if(thing(f)==='hydrant'&&f.hp<=0&&s.age-f.brokenAt<JET){
        // El chorro levanta a quien lo pisa; a Cap solo lo moja.
        for(const n of s.enemies)if(n.hp>0&&!n.entry&&!n.air&&!cornered(n)&&!(n.soaked>s.age)&&Math.abs(n.x-f.x)<42&&Math.abs(n.y-f.lane)<30){n.soaked=s.age+1.6;strike(s,n,7,{dir:Math.sign(n.x-f.x)||1,push:34,launch:270,source:'water'});}
      }
      const r=f.roll;if(!r)continue;
      r.t+=dt;f.x+=r.vx*dt;r.vx*=1-Math.min(1,dt*.35);
      for(const n of s.enemies)if(n.hp>0&&!n.entry&&!n.air&&!r.struck.has(n)&&Math.abs(n.x-f.x)<36&&Math.abs(n.y-f.y)<22){r.struck.add(n);strike(s,n,18,{dir:Math.sign(r.vx),push:46,launch:240,source:'cask'});}
      for(const b of s.barrels)if(b.hp>0&&Math.abs(b.x-f.x)<34&&Math.abs(b.y-f.y)<20){strikeBarrel(s,b,99);r.t=9;}
      if(r.t>1.35||r.struck.size>3||f.x<Math.max(20,s.cam-40)||f.x>s.cam+1000)wreckFixture(s,f);
    }
  }
  function supplySnapshot(items){
    return items.filter(item=>item.hp<supplies[item.kind].hp).map(({id,hp,taken})=>({id,hp,taken}));
  }
  function savedWeapon(item){
    if(!item||!Object.hasOwn(weapons,item.kind)||!Number.isInteger(item.uses)||item.uses<1||item.uses>weapons[item.kind].uses)return null;
    return {kind:item.kind,uses:item.uses};
  }
  function gearSnapshot(s){
    return {weapon:savedWeapon(s.player.weapon),fury:Math.round(s.player.fury),barrels:s.barrels.filter(b=>b.hp<=0).map(b=>b.id),fixtures:s.fixtures.filter(f=>f.hp<=0).map(f=>f.id),floor:s.drops.filter(d=>d.x>=s.cam-30).map(({kind,uses,x,y})=>({kind,uses,x,y}))};
  }
  function nearestDrop(s){
    const p=s.player;if(p.z>0||p.vz>0)return null;
    let nearest=null,best=Infinity;
    for(const d of s.drops){
      const dx=d.x-p.x,dy=d.y-p.y,dist=dx*dx+dy*dy*2;
      if(s.age>=d.readyAt&&Math.abs(dx)<=38&&Math.abs(dy)<=22&&dist<best){nearest=d;best=dist;}
    }
    return nearest;
  }
  // Tramo que puede pisar Cap: la arena cerrada o la calle abierta, con lo que añada el nivel.
  function span(s){
    const free=s.locked?[s.arenaLeft+24,s.arenaLeft+768]:[Math.max(28,s.cam+22),worldEnd-60];
    return level.bounds?level.bounds(s,free):free;
  }
  function equipDrop(s,d){
    const p=s.player;s.drops.splice(s.drops.indexOf(d),1);
    if(p.weapon){
      const [left,right]=span(s);
      const behind=p.x-51*p.face,at=behind<left||behind>right?p.x+51*p.face:behind;
      s.drops.push({...p.weapon,x:clamp(at,left,right),y:p.y,readyAt:s.age+.22});
    }
    p.weapon=savedWeapon(d);s.events.push('equip');
  }
  // Dificultad, mejoras y ajustes de balance que la página cambia en caliente.
  const plain={health:1,bossHealth:1,damage:1,grace:1};
  const tune=(id,base=1)=>{const v=root.ArcadeBalance?.get?.(id);return Number.isFinite(v)?v/base:1;};
  const lifeOf=(s,kind)=>Math.max(1,Math.round(foes[kind].hp*(foes[kind].boss?s.level.bossHealth??s.level.health:s.level.health)));
  function rescale(s,level,kit){
    s.level={...plain,...level};if(kit)s.kit={...s.kit,...kit};
    for(const n of s.enemies){const share=n.hp/n.maxHp;n.maxHp=lifeOf(s,n.kind);if(n.hp>0)n.hp=Math.max(1,Math.round(n.maxHp*share));}
    const p=s.player,max=100+s.kit.life;if(p.maxHp!==max){if(p.hp>0)p.hp=Math.max(1,Math.min(max,p.hp+max-p.maxHp));p.maxHp=max;}
    return s;
  }
  function fx(s,type,x,y,z=0,data){if(s.fx.length>160)s.fx.shift();s.fx.push({type,x,y,z,...data});}
  function create(saved={}){
    const cp=saved.version===2?saved.checkpoint:[0,2,4].includes(saved.checkpoint)?saved.checkpoint*3:0;
    const wave=Number.isInteger(cp)&&cp>=0&&cp<waves.length&&cp%2===0?cp:0;
    const objects=createSupplies(saved.supplies),weapon=savedWeapon(saved.gear?.weapon);
    const floor=(Array.isArray(saved.gear?.floor)?saved.gear.floor:[]).filter(d=>savedWeapon(d)&&Number.isFinite(d.x)&&d.x>=0&&d.x<=worldEnd&&d.y>=306&&d.y<=429).map(d=>({...savedWeapon(d),x:d.x,y:d.y}));

    const smashed=Array.isArray(saved.gear?.fixtures)?saved.gear.fixtures:[];
    const gone=Array.isArray(saved.gear?.barrels)?saved.gear.barrels:[],fury=Number.isFinite(saved.gear?.fury)?clamp(saved.gear.fury,0,100):0;
    const state={wave,checkpoint:wave,locked:false,level:{...plain},kit:{damage:1,speed:1,life:0},god:false,resources:false,fx:[],bikes:[],crane:null,thrown:[],nextBike:0,
      barrels:barrelSpots.map(([x,y],id)=>({id,x,y,hp:gone.includes(id)?0:14,burst:gone.includes(id),fuse:0,hitAt:-10})),arenaLeft:0,mode:'play',age:0,clears:wave,pending:[],waveTime:0,cam:wave?Math.min(maxCam,Math.max(0,waves[wave].x-650)):0,
      drops:floor.map(d=>({...d,readyAt:0})),tracers:[],goSince:-10,checkpointGear:{weapon,floor,fury,barrels:gone,fixtures:smashed},fixtures:createFixtures(smashed),wrecked:0,
      supplies:objects,checkpointSupplies:supplySnapshot(objects),
      player:{kind:'fighter',weapon:weapon&&{...weapon},x:wave?waves[wave].x-290:145,y:366,z:0,vz:0,face:1,hp:100,maxHp:100,act:'idle',stride:0,stepping:false,gaitWeight:0,age:0,stun:0,immune:0,attack:null,pickup:null,chain:0,chainTime:0,fury,guardAge:0,roll:null,grab:null,land:0},
      enemies:[],shots:[],grenades:[],chemicals:[],sparks:[],food:[],known:{},score:Number.isFinite(saved.score)?Math.max(0,saved.score):0,
      checkpointScore:Number.isFinite(saved.score)?Math.max(0,saved.score):0,combo:0,comboTime:0,hitstop:0,shake:0,serial:0,events:[]};
    level.start?.(state);const [from,to]=level.window?.(state)||[0,maxCam];state.cam=clamp(state.cam,from,to);return state;
  }
  function portal(gate,route){const own=level.portal?.(gate,route);if(own)return own;return route==='shutter'?{x:gate.x+(gate.door??116),y:226}:{x:gate.x+42,y:406};}
  function spawn(s,{kind,route},i){
    const cfg=foes[kind],gate=waves[s.wave],door=portal(gate,route),lane=330+(i%3)*36;
    const landing=gate.x+[145,230,-230,60,-120,300][i%6];
    const fromX=route==='left'?s.cam-92:route==='right'?s.cam+1052:route==='air'||route==='roof'?landing:door.x;
    const fromY=route==='left'||route==='right'||route==='air'||route==='roof'?lane:door.y;
    const toX=route==='left'?s.arenaLeft+90:route==='right'?s.arenaLeft+698:route==='shutter'?clamp(fromX,s.arenaLeft+70,s.arenaLeft+690):fromX;
    const toY=door.toY!=null&&fromY===door.y?door.toY:route==='shutter'?322:route==='cab'?352:fromY;
    const duration=door.duration&&fromY===door.y?door.duration:route==='air'?1.05:route==='roof'?.72:route==='cover'||route==='cab'?1.1:route==='hatch'?.73:route==='shutter'?1.25:Math.max(.5,Math.abs(toX-fromX)/360);
    return {kind,x:fromX,y:fromY,z:route==='air'?550:route==='roof'?250:0,face:s.player.x<fromX?-1:1,
      entry:{route,fromX,fromY,toX,toY,t:0,duration},hp:lifeOf(s,kind),maxHp:lifeOf(s,kind),act:'walk',age:0,stride:0,stepping:false,gaitWeight:0,hoverAge:0,stun:0,cool:.32,wind:0,move:'jab',turn:0,id:++s.serial};
  }
  function arrive(s,n,dt){
    const e=n.entry;e.t+=dt;const t=Math.min(1,e.t/e.duration);
    n.x=e.fromX+(e.toX-e.fromX)*t;n.y=e.fromY+(e.toY-e.fromY)*t;
    if(e.route==='shutter'||e.route==='coach'){const out=Math.max(0,(t-.38)/.62);n.y=e.fromY+(e.toY-e.fromY)*out;n.x=e.fromX+(e.toX-e.fromX)*out;}
    if(e.route==='air'){const hover=13+Math.sin(n.hoverAge*6)*5;n.z=hover+(550-hover)*(1-t)*(1-t);}
    if(e.route==='roof')n.z=250*(1-t*t);
    if(t===1){if(e.route==='roof'){n.z=0;n.landing=.3;s.events.push('land');fx(s,'dust',n.x,n.y);}n.entry=null;n.age=0;}
  }
  function activity(a,act){if(a.act!==act){a.age=0;a.act=act;}}
  function spark(s,x,y,type){s.sparks.push({x,y,type,t:.25});s.shake=type==='block'?2:5;}
  function startAttack(p,name,weapon=null){p.attack={name,t:0,hit:false,weapon,rate:weapon?tune('weapons.rate'):1};p.face=p.face||1;p.age=0;activity(p,name);}
  function hitSupplies(s,move,only=null){
    const p=s.player;level.swing?.(s,move,tools);
    for(const box of s.supplies){
      if(box.hp<=0||(only&&only!==box))continue;
      const spec=supplies[box.kind],ahead=(box.x-p.x)*p.face;
      if(ahead< -spec.width/2||ahead>move.reach+spec.width/2||Math.abs(box.y-p.y)>move.depth||p.z>spec.height+10)continue;
      breakBox(s,box,move.damage);
    }
    for(const b of s.barrels){
      if(b.hp<=0||(only&&only!==b))continue;
      const ahead=(b.x-p.x)*p.face;
      if(ahead< -16||ahead>move.reach+18||Math.abs(b.y-p.y)>move.depth||p.z>62)continue;
      strikeBarrel(s,b,move.damage);
    }
    for(const f of s.fixtures){
      if(f.hp<=0||f.roll||(only&&only!==f))continue;
      const spec=fixtures[f.kind],ahead=(f.x-p.x)*p.face;
      if(ahead< -spec.width/2||ahead>move.reach+spec.width/2||Math.abs(f.lane-p.y)>move.depth+4||p.z>spec.height+10)continue;
      smash(s,f,Math.round(move.damage*s.kit.damage),p.face,move.push);
    }
  }
  function breakBox(s,box,damage){
    const height=supplies[box.kind].height;
    box.hp=Math.max(0,box.hp-damage);box.hitAt=s.age;
    if(box.hp===0)box.brokenAt=s.age;
    spark(s,box.x,box.y-height/2,'hit');fx(s,box.hp?'chips':'crate',box.x,box.y,height/2,{kind:box.kind});s.events.push(box.hp?'boxHit':'boxBreak');
  }
  // Un bidón tocado de muerte humea y tiembla cada vez más antes de estallar: da tiempo a salir corriendo.
  const FUSE=1.8;
  function strikeBarrel(s,b,damage){
    learn(s,'barrel');
    b.hp=Math.max(0,b.hp-damage);b.hitAt=s.age;spark(s,b.x,b.y-34,'hit');fx(s,'chips',b.x,b.y,34,{kind:'metal'});s.events.push('boxHit');
    if(!b.hp&&!b.burst&&!(b.fuse>0)){b.fuse=FUSE;s.events.push('fuse');}
  }
  function explode(s,x,y,{radius=112,depth=44,foe=46,own=14}={}){
    const p=s.player,ground={x,y};
    fx(s,'blast',x,y,26,{radius});s.shake=11;s.events.push('blast');
    if(((p.x-x)/radius)**2+((p.y-y)/depth)**2<1&&p.z<90)hurt(s,ground,own,true);
    for(const n of s.enemies)if(n.hp>0&&!n.entry&&((n.x-x)/radius)**2+((n.y-y)/depth)**2<1)strike(s,n,foe,{dir:Math.sign(n.x-x)||1,push:70,launch:290,source:'blast'});
    for(const b of s.barrels)if(b.hp>0&&Math.hypot(b.x-x,(b.y-y)*2)<radius)strikeBarrel(s,b,99);
    for(const box of s.supplies)if(box.hp>0&&Math.hypot(box.x-x,(box.y-y)*2)<radius)breakBox(s,box,99);
    wreckArea(s,x,y,radius*.7,depth,60);
    for(const m of s.bikes)if(!m.wreck&&!m.solid&&Math.abs(m.x-x)<radius&&Math.abs(m.y-y)<depth)crash(s,m);
  }
  function collectSupplies(s){
    const p=s.player;
    if(p.z>15)return;
    for(const box of s.supplies){
      if(box.hp>0||box.taken||s.age-box.brokenAt<.35||Math.abs(box.x-p.x)>32||Math.abs(box.y-p.y)>21)continue;
      const {reward,amount}=supplies[box.kind];
      if(reward==='heal'){
        box.gained=Math.min(amount,p.maxHp-p.hp);
        if(box.gained<=0)continue;
        p.hp+=box.gained;
      }
      box.taken=true;box.takenAt=s.age;s.events.push(reward);
    }
  }
  const fallTime=.48,downTime=1.12,riseTime=.65;
  function knockDown(s,n,push,height=44){
    n.air=null;n.held=false;n.prone=0;
    n.fall=downTime;n.down={fromX:n.x,toX:clamp(n.x+push,s.arenaLeft+27,s.arenaLeft+745),fromZ:n.z||0,height,
      returns:n.kind==='infected'&&!n.revived,landed:false};
    n.wind=n.strike=n.stun=n.dash=0;n.tech=n.leap=n.raid=null;n.evade=null;n.age=0;activity(n,'fall');
    s.events.push(n.down.returns?'knockdown':'knockout');if(!n.down.returns)s.score+=150;
  }
  function settle(s,n,dt){
    n.fall=Math.max(0,n.fall-dt);
    const d=n.down,t=clamp((downTime-n.fall)/fallTime,0,1);
    n.x=d.fromX+(d.toX-d.fromX)*(1-(1-t)**2);
    n.z=d.fromZ*(1-t)+d.height*t*(1-t);
    if(t===1&&!d.landed){d.landed=true;s.sparks.push({type:'land',x:n.x,y:n.y,t:.25});fx(s,'dust',n.x,n.y);s.events.push('land');}
    if(!n.fall&&d.returns){
      n.revived=true;n.rise=riseTime;n.hp=Math.ceil(n.maxHp*.48);n.cool=.4;n.down=null;
      activity(n,'rise');s.events.push('rise');
    }
  }
  const cornered=n=>n.rise>0||n.prone>0||n.down||n.morph>0||n.howl>0;
  // Golpe que no sale de los puños de Cap: explosiones, choques, lanzamientos y trampas.
  function strike(s,n,damage,{dir=1,push=30,launch:up=0,source=''}={}){
    damageEnemy(s,n,{damage,push,launch:up,dir,source});
  }
  const heavy=kind=>foes[kind].boss||kind==='robot';
  function launch(s,n,vz,vx,thrown=false){
    if(heavy(n.kind)&&!thrown)return false;
    n.air={vz,vx,thrown,bounced:false,struck:new Set()};n.wind=n.strike=n.dash=0;n.stun=0;n.recoil=0;n.age=0;activity(n,'fall');return true;
  }
  function gainFury(s,amount){const p=s.player;p.fury=Math.min(100,p.fury+amount);}
  function damageEnemy(s,n,m){
    if(cornered(n))return;
    const p=s.player,boss=foes[n.kind].boss,dir=m.dir??p.face,own=m.source==null;
    const final=isFinal(n);
    const armored=final||(role(n)==='gunner'&&!(n.overheat>0))||(role(n)==='blackWolf'&&!(n.exposed>0))||(role(n)==='lote'&&!(n.dazed>0))||
      (n.wind>0&&n.kind==='robot');
    if(n.kind==='warden'&&!n.stun&&!n.air&&n.act==='guard'&&(p.x-n.x)*n.face>0&&(m===moves.jab||m===moves.cross)){
      spark(s,n.x,n.y-45,'block');s.events.push('block');return;
    }
    const impactX=n.x-12*dir*scaleAt(n),impactY=n.y-(n.z||0)-(m===moves.uppercut?58:43)*scaleAt(n);
    const multiplier=final&&n.tech&&techniques[n.tech.kind]?(techPhase(n)==='recovery'?1.25:.83):role(n)==='gunner'&&n.overheat>0?1.5:n.dazed>0?1.35:1;
    const damage=Math.max(1,Math.round(m.damage*multiplier*s.kit.damage*tune('weapons.damage')*(n.air?.85:1)));
    n.hp=Math.max(0,n.hp-damage);
    if(boss&&damage>0)n.hitUntil=s.age+.18;
    if(n.hp>0&&role(n)!=='gunner'&&!n.tech&&!n.evade)n.recoil=dir*m.push*(boss?.24:1);
    n.taunt=0;if(!armored){n.wind=0;n.stun=m===moves.uppercut||m===moves.sweep?.65:.32;n.cool=Math.max(n.cool,.18);}
    spark(s,impactX,impactY,'hit');s.hitstop=Math.max(s.hitstop,m.damage>=23||n.hp<=0?.075:.045);s.events.push('hit');
    fx(s,'impact',impactX,n.y,n.y-impactY,{dir,power:m.damage,ko:n.hp<=0,kind:n.kind});
    s.combo=s.comboTime>0?s.combo+1:1;s.comboTime=2.1;s.bestCombo=Math.max(s.bestCombo||0,s.combo);s.score+=Math.round(m.damage*7*(1+Math.min(40,s.combo-1)*.025));
    if(own&&m!==moves.whirl)gainFury(s,3+m.damage*.12);
    if(n.hp<=0&&n.kind==='scientist'){n.hp=1;n.morph=1.8;n.stun=0;n.tech=null;n.evade=null;n.wind=0;n.z=0;activity(n,'morph');s.shots=[];s.chemicals=[];s.events.push('morph');}
    else if(n.hp<=0){
      if(final)s.chemicals=[];
      knockDown(s,n,dir*Math.min(150,m.push*(m.launch?1.7:1)+17),m.launch?210:m.damage>=23?120:44);
      if(!n.down.returns&&!s.pending.length&&!s.enemies.some(o=>o!==n&&(o.hp>0||o.down?.returns)))s.events.push('finisher');
    }
    else if(n.air){n.air.vz=Math.max(n.air.vz,150);n.air.vx=dir*Math.max(60,m.push*2);n.age=0;}
    else if(!armored&&m.launch&&launch(s,n,m.launch,dir*(m.push*2.4)))fx(s,'dust',n.x,n.y);
    else if(!armored){activity(n,'hurt');n.age=0;}
    if(boss&&n.hp>0&&!n.phase&&!n.morph&&n.kind!=='scientist'&&n.hp<=n.maxHp*.5)rouse(s,n);
  }
  // Segunda mitad de cada jefe: aviso, un respiro y reglas nuevas.
  function rouse(s,n){
    n.phase=2;n.howl=1;n.wind=n.strike=n.volley=n.dash=0;n.overheat=n.exposed=n.dazed=n.rain=0;n.tech=n.leap=n.raid=null;n.evade=null;n.stun=0;n.z=0;n.recoil=0;n.age=0;activity(n,'guard');
    s.shots=[];s.events.push('phase');s.shake=9;fx(s,'howl',n.x,n.y,50,{kind:n.kind});
    if(role(n)==='blackWolf')[left('knife'),right('knife')].forEach((entry,i)=>s.enemies.push(spawn(s,entry,i)));
  }
  // Con el mouse, la bala sigue la recta hasta el punto del suelo señalado; sin él, va por el carril.
  function fireWeapon(s,move,aim=null){
    const p=s.player;let target=null,range=move.reach;
    const slope=aim&&(aim.x-p.x)*p.face>30?clamp((aim.y-p.y)/Math.abs(aim.x-p.x),-.62,.62):0,lane=x=>p.y+slope*Math.max(0,(x-p.x)*p.face);
    for(const body of [...s.enemies,...s.supplies,...s.barrels,...s.fixtures.filter(f=>!f.roll),...s.bikes.filter(b=>!b.wreck&&!b.solid&&b.warn<=0)]){
      if(body.hp<=0||body.entry||body.morph||body.rise>0||body.prone>0||body.howl>0||(body.z||0)>56||Math.abs((body.lane??body.y)-lane(body.x))>move.depth)continue;
      const forward=(body.x-p.x)*p.face;
      if(forward< -12||forward>range)continue;
      target=body;range=Math.max(0,forward);
    }
    const scale=scaleAt(p),pistol=move===moves.pistolShot;
    s.tracers.push({x:p.x+p.face*Math.min(range,(pistol?36:47)*scale),end:p.x+range*p.face,
      y:p.y,endY:lane(p.x+range*p.face),hit:!!target,height:(pistol?47:44)*scale,until:s.age+.13});
    fx(s,'muzzle',p.x+p.face*(pistol?36:47)*scale,p.y,(pistol?47:44)*scale,{dir:p.face});
    if(!target)return;
    if(supplies[target.kind])breakBox(s,target,move.damage);else if(target.fuse!=null)strikeBarrel(s,target,move.damage);else if(fixtures[target.kind])smash(s,target,move.damage,p.face);
    else if(target.rider)crash(s,target);else damageEnemy(s,target,move);
  }
  function hurt(s,source,damage,heavyHit=false){
    const p=s.player;if(p.respawnProtection>0||p.immune>0||p.hp<=0||p.roll?.t<.3||p.attack?.name==='whirl'||p.attack?.name==='toss')return;
    if(p.act==='guard'&&!heavyHit&&(source.x-p.x)*p.face>=-5){p.immune=.16;
      if(p.guardAge<.17){
        // Parada perfecta: levantar la guardia justo a tiempo desarma al atacante y llena la furia.
        p.immune=.35;gainFury(s,18);s.hitstop=.09;s.events.push('parry');fx(s,'parry',p.x+p.face*22,p.y,50,{dir:p.face});
        if(source.hp>0&&!foes[source.kind]?.boss){source.wind=source.strike=source.dash=0;source.stun=1.1;source.exposed=1.1;activity(source,'hurt');source.age=0;}
        return;
      }spark(s,p.x+p.face*20,p.y-56,'block');s.events.push('block');return;}
    release(s);
    const taken=Math.max(1,Math.round(damage*s.level.damage));if(!s.god)p.hp=Math.max(0,p.hp-taken);gainFury(s,7);
    for(const n of s.enemies)if(n.hp>0&&!n.entry&&!n.air&&!n.stun&&!n.held&&!cornered(n)&&!foes[n.kind].boss&&!(n.wind>0||n.strike>0)&&n!==source&&n.kind!=='jet')n.taunt=.75;
    p.stun=.33;p.immune=.72*s.level.grace;p.attack=null;p.pickup=null;p.roll=null;s.combo=0;
    s.impact={x:source.x,side:Math.sign(source.x-p.x)||-p.face,at:s.age};fx(s,'hurt',p.x,p.y,46,{dir:Math.sign(p.x-source.x)||1,power:taken});activity(p,p.hp?'hurt':'fall');p.age=0;
    spark(s,p.x,p.y-45,'hurt');s.events.push('hurt');if(!p.hp)s.mode='down';
  }
  // ── Agarres ──
  function release(s,push=0){
    const p=s.player,g=p.grab;if(!g)return;p.grab=null;g.n.held=false;
    if(g.n.hp>0&&!g.n.air&&!g.n.down){g.n.stun=.35;g.n.recoil=p.face*push;g.n.cool=.5;activity(g.n,'hurt');}
  }
  function grabbable(s){
    const p=s.player;if(p.z>0)return null;
    let best=null,near=Infinity;
    for(const n of s.enemies){
      if(n.hp<=0||n.entry||n.air||cornered(n)||n.kind==='jet'||foes[n.kind].boss||heavy(n.kind)&&!n.stun||n.dash>0)continue;
      const ahead=(n.x-p.x)*p.face,gap=Math.abs(n.x-p.x)+Math.abs(n.y-p.y)*2;
      if(ahead> -14&&ahead<56*scaleAt(p)&&Math.abs(n.y-p.y)<19&&gap<near){best=n;near=gap;}
    }
    return best;
  }
  function seize(s,n){
    const p=s.player;p.grab={n,t:0,knees:0};n.held=true;n.wind=n.strike=n.dash=n.stun=0;n.recoil=0;n.face=-p.face;n.age=0;activity(n,'hurt');activity(p,'grab');s.events.push('grab');
  }
  function holding(s,i,dt,dx){
    const p=s.player,g=p.grab,n=g.n,a=p.attack;g.t+=dt;
    if(n.hp<=0||n.down||n.air){p.grab=null;return false;}
    if(!a){
      if(i.attack==='kick'||i.attack==='uppercut'||i.pickup||dx&&i.attack&&dx!==p.face){
        if(dx)g.dir=dx;else if(i.aim&&Math.abs(i.aim.x-p.x)>20)g.dir=Math.sign(i.aim.x-p.x);else g.dir=p.face;
        startAttack(p,'toss');s.events.push('swing');
      }else if(i.attack)startAttack(p,'knee');
      else if(g.t>2.6){release(s,40);activity(p,'idle');return false;}
      else activity(p,'grab');
    }
    const now=p.attack;
    if(now){
      const m=moves[now.name];now.t+=dt;p.age=now.t;
      if(now.name==='knee'){
        if(!now.hit&&now.t>=m.impact){
          now.hit=true;g.knees++;n.held=false;damageEnemy(s,n,g.knees===3?{...m,damage:18,push:42,launch:230,dir:p.face}:m);
          if(n.hp<=0||g.knees===3){p.grab=null;}else{n.held=true;n.stun=0;}
        }
      }else if(!now.hit&&now.t>=m.impact){
        now.hit=true;p.face=g.dir;p.grab=null;n.held=false;n.x=p.x+g.dir*20;n.z=52;n.face=-g.dir;
        launch(s,n,205,g.dir*430,true);s.events.push('throw');fx(s,'dust',p.x,p.y);
      }
      if(now.t>=m.duration){p.attack=null;activity(p,p.grab?'grab':'idle');}
    }
    if(p.grab){
      const lift=p.attack?.name==='toss'?clamp(p.attack.t/moves.toss.impact,0,1):0;
      n.x=p.x+p.face*(30*scaleAt(p))*(1-lift*.9);n.y=p.y+.5;n.z=62*lift;n.lift=lift;n.age+=dt;
    }
    return true;
  }
  // Lo que vuela por la calle: matones lanzados, bates y fusiles vacíos.
  function flight(s,n,dt){
    const a=n.air;n.x=clamp(n.x+a.vx*dt,s.arenaLeft+27,s.arenaLeft+745);n.z=Math.max(0,n.z+a.vz*dt);a.vz-=880*dt;n.age+=dt;
    if(a.thrown){
      for(const o of s.enemies)if(o!==n&&o.hp>0&&!o.entry&&!o.air&&!a.struck.has(o)&&Math.abs(o.x-n.x)<40&&Math.abs(o.y-n.y)<26&&n.z<84){a.struck.add(o);strike(s,o,20,{dir:Math.sign(a.vx),push:44,launch:210,source:'body'});}
      for(const b of s.barrels)if(b.hp>0&&Math.abs(b.x-n.x)<34&&Math.abs(b.y-n.y)<24&&n.z<62)strikeBarrel(s,b,99);
      for(const b of s.supplies)if(b.hp>0&&Math.abs(b.x-n.x)<38&&Math.abs(b.y-n.y)<24&&n.z<52)breakBox(s,b,99);
      if(n.z<96)wreckArea(s,n.x,n.y,16,24,40,Math.sign(a.vx));
    }
    if(n.z>0||a.vz>0)return;
    s.sparks.push({type:'land',x:n.x,y:n.y,t:.25});fx(s,'dust',n.x,n.y);s.events.push('land');
    if(a.thrown&&!a.bounced){n.air=null;strike(s,n,moves.toss.damage,{dir:Math.sign(a.vx),push:30,source:'floor'});if(n.hp<=0)return;n.air=a;}
    if(!a.bounced){a.bounced=true;a.vz=Math.min(150,Math.abs(a.vz)*.36);a.vx*=.45;a.thrown=false;return;}
    n.air=null;n.z=0;n.prone=.42;n.stun=0;
  }
  function tossWeapon(s){
    const p=s.player,scale=scaleAt(p);
    s.thrown.push({kind:p.weapon.kind,x:p.x+p.face*24,y:p.y,z:46*scale,dir:p.face,t:0,damage:weapons[p.weapon.kind].toss});p.weapon=null;startAttack(p,'cross');p.attack.hit=true;s.events.push('swing');
  }
  function thrownItems(s,dt){
    for(const w of s.thrown){
      w.t+=dt;w.x+=w.dir*560*dt;w.z-=(20+70*w.t)*dt;
      const n=s.enemies.find(n=>n.hp>0&&!n.entry&&!cornered(n)&&Math.abs(n.x-w.x)<30&&Math.abs(n.y-w.y)<22);
      const barrel=!n&&s.barrels.find(b=>b.hp>0&&Math.abs(b.x-w.x)<28&&Math.abs(b.y-w.y)<20);
      if(n){strike(s,n,w.damage,{dir:w.dir,push:40,launch:190,source:'item'});w.done=true;}else if(barrel){strikeBarrel(s,barrel,99);w.done=true;}
      else if(s.fixtures.some(f=>f.hp>0&&!f.roll&&Math.abs(f.x-w.x)<fixtures[f.kind].width/2+8&&Math.abs(f.lane-w.y)<18&&w.z<fixtures[f.kind].height)){wreckArea(s,w.x,w.y,10,18,w.damage,w.dir);w.done=true;}
      else if(w.z<=4||w.x<s.cam-60||w.x>s.cam+1020){fx(s,'chips',w.x,w.y,6,{kind:'wood'});w.done=true;}
    }
    s.thrown=s.thrown.filter(w=>!w.done);
  }
  function burstBarrels(s,dt){
    for(const b of s.barrels)if(b.hp<=0&&!b.burst&&(b.fuse-=dt)<=0){b.burst=true;explode(s,b.x,b.y);}
  }
  // ── Trampas de la calle ──
  const VENT=4.6;
  function ventPhase(v,age){const t=(age+v[2])%VENT;return t<2.6?{state:'calm',t}:t<3.5?{state:'warn',t:t-2.6}:{state:'blow',t:t-3.5};}
  function vents(s){
    const p=s.player;
    for(const v of ventSpots){
      if(Math.abs(v[0]-s.cam-480)>640)continue;
      const now=ventPhase(v,s.age);if(now.state!=='blow')continue;
      const cycle=Math.floor((s.age+v[2])/VENT),inside=a=>((a.x-v[0])/62)**2+((a.y-v[1])/20)**2<1;
      s.burnt??={};
      if(inside(p)&&p.z<120&&s.burnt.cap!==v[0]+':'+cycle&&now.t>.06){s.burnt.cap=v[0]+':'+cycle;hurt(s,{x:v[0]-p.face},9,true);}
      for(const n of s.enemies)if(n.hp>0&&!n.entry&&!n.air&&n.burnt!==v[0]+':'+cycle&&inside(n)){n.burnt=v[0]+':'+cycle;strike(s,n,16,{dir:n.x<v[0]?-1:1,push:26,launch:330,source:'steam'});}
    }
  }
  function crash(s,m){
    if(m.wreck)return;m.wreck=true;m.t=0;m.vx*=.4;s.score+=300;s.events.push('crash');explode(s,m.x+m.dir*20,m.y,{radius:96,depth:36,own:12,foe:40});
  }
  // Lo que cruza la arena por un carril. `solid` no se puede derribar: solo cabe apartarse o saltar.
  const riders={bike:{speed:640,warn:1.15,every:7.5,half:58,reach:44,depth:19,damage:17,foe:26},...level.riders};
  function bikes(s,dt){
    const gate=waves[s.wave],p=s.player,spec=riders[gate?.hazard];
    if(s.locked&&spec&&s.waveTime>s.nextBike&&s.enemies.some(n=>n.hp>0)&&!s.bikes.length){
      const dir=s.serial%2?1:-1;s.nextBike=s.waveTime+spec.every;
      s.bikes.push({kind:gate.hazard,rider:true,solid:spec.solid,hp:1,x:dir>0?s.cam-92-spec.half:s.cam+1052+spec.half,y:spec.lanes?spec.lanes.reduce((a,b)=>Math.abs(b-p.y)<Math.abs(a-p.y)?b:a):clamp(p.y,318,420),dir,vx:spec.speed*dir*tune('enemies.speed'),warn:spec.warn,t:0,struck:new Set()});s.events.push('horn');
    }
    for(const m of s.bikes){
      const r=riders[m.kind]||riders.bike;
      m.t+=dt;if(m.warn>0){m.warn-=dt;m.x=m.dir>0?s.cam-92-r.half:s.cam+1052+r.half;if(m.warn<=0)s.events.push(m.kind||'bike');continue;}
      m.x+=m.vx*dt;if(m.wreck){m.vx*=1-Math.min(1,dt*3.2);continue;}
      if(Math.abs(p.x-m.x)<r.half&&Math.abs(p.y-m.y)<r.depth){
        const name=p.attack?.name,m2=p.attack&&moves[name];
        if(!m.solid&&(p.z>26&&(name==='airkick'||name==='slam')||m2&&p.attack.t>=m2.impact*.6&&(name==='batSwing'||name==='heavySwing'||name==='whirl'))){crash(s,m);continue;}
        if(p.z<r.reach&&!m.struck.has(p)){m.struck.add(p);hurt(s,{x:m.x-m.dir*40},r.damage,true);}
      }
      for(const n of s.enemies)if(n.hp>0&&!n.entry&&!n.air&&!m.struck.has(n)&&Math.abs(n.x-m.x)<r.half-2&&Math.abs(n.y-m.y)<r.depth){m.struck.add(n);strike(s,n,r.foe,{dir:m.dir,push:60,launch:280,source:'bike'});if(role(n)==='lote'&&n.hp>0){n.raid=null;n.dash=n.wind=0;n.dazed=2.4;n.age=0;activity(n,'hurt');s.events.push('dazed');}}
      wreckArea(s,m.x,m.y,30,13,99,m.dir);
      for(const b of s.barrels)if(b.hp>0&&Math.abs(b.x-m.x)<50&&Math.abs(b.y-m.y)<18){if(m.solid)strikeBarrel(s,b,99);else{crash(s,m);break;}}
    }
    const edge=162+Math.max(58,...s.bikes.map(m=>(riders[m.kind]||riders.bike).half));
    s.bikes=s.bikes.filter(m=>m.wreck?m.t<2.4:m.x>s.cam-edge&&m.x<s.cam+970+edge);
  }
  // Grúa de la zona de carga: sigue a Cap, se detiene, suelta el contenedor y lo recoge.
  const CRANE={track:3.4,warn:.95,drop:.22,rest:.9,lift:1.1};
  function crane(s,dt){
    const p=s.player,on=s.locked&&waves[s.wave]?.hazard==='crane';
    if(!s.crane){if(!on)return;s.crane={x:p.x+180,y:366,phase:'track',t:0,height:420};}
    const k=s.crane;k.t+=dt;
    if(k.phase==='track'){k.x+=clamp(p.x-k.x,-150*dt,150*dt);k.y+=clamp(p.y-k.y,-60*dt,60*dt);k.height=300;if(!on){if(k.t>.6)s.crane=null;return;}}
    if(k.phase==='drop')k.height=300*(1-Math.min(1,k.t/CRANE.drop)**2);
    if(k.phase==='lift')k.height=300*(k.t/CRANE.lift)**1.4;
    if(k.t<CRANE[k.phase])return;
    k.t=0;const order=Object.keys(CRANE),next=order[(order.indexOf(k.phase)+1)%order.length];k.phase=next;
    if(next==='warn')s.events.push('horn');
    if(next==='rest'){
      k.height=0;s.shake=13;s.events.push('slam');fx(s,'slam',k.x,k.y,0,{radius:120});const hit=a=>Math.abs(a.x-k.x)<104&&Math.abs(a.y-k.y)<30;
      if(hit(p)&&p.z<90)hurt(s,{x:k.x},22,true);
      for(const n of s.enemies)if(n.hp>0&&!n.entry&&hit(n))strike(s,n,58,{dir:Math.sign(n.x-k.x)||1,push:80,launch:210,source:'crane'});
      for(const b of s.barrels)if(b.hp>0&&hit(b))strikeBarrel(s,b,99);for(const b of s.supplies)if(b.hp>0&&hit(b))breakBox(s,b,99);wreckArea(s,k.x,k.y,96,30,99);
    }
  }
  function fighter(s,i,dt){
    const p=s.player,dx=(i.right?1:0)-(i.left?1:0),dy=(i.down?1:0)-(i.up?1:0);
    if(s.resources)p.fury=100;
    const startX=p.x,startY=p.y;p.stepping=false;
    p.age+=dt;p.stun=Math.max(0,p.stun-dt);p.immune=Math.max(0,p.immune-dt);p.chainTime-=dt;
    p.guardAge=i.guard?p.guardAge+dt:0;
    const pull=935*tune('player.gravity',1050);
    if(p.z>0||p.vz>0){
      p.z=Math.max(0,p.z+p.vz*dt);p.vz-=(p.attack?.name==='slam'&&p.attack.t>.12?3400:pull)*dt;
      if(!p.z){p.vz=0;p.landedAt=s.age;fx(s,'dust',p.x,p.y);
        if(p.attack?.name==='slam'&&!p.attack.hit){
          p.attack.hit=true;p.attack.t=Math.max(p.attack.t,moves.slam.impact);s.shake=9;s.events.push('slam');fx(s,'slam',p.x,p.y,0,{radius:92});
          for(const n of s.enemies)if(n.hp>0&&!n.entry&&!n.air&&((n.x-p.x)/moves.slam.reach)**2+((n.y-p.y)/moves.slam.depth)**2<1)damageEnemy(s,n,{...moves.slam,dir:Math.sign(n.x-p.x)||p.face});
          for(const b of s.barrels)if(b.hp>0&&Math.hypot(b.x-p.x,(b.y-p.y)*2)<80)strikeBarrel(s,b,99);
          for(const b of s.supplies)if(b.hp>0&&Math.hypot(b.x-p.x,(b.y-p.y)*2)<80)breakBox(s,b,28);
          wreckArea(s,p.x,p.y,62,30,28);
        }
      }
    }
    if(p.stun>0){p.roll=null;return;}
    // Al andar se mira hacia donde se camina; parado o al golpear manda el puntero.
    if(i.aim&&(!dx||i.attack)&&!p.attack&&!p.grab&&!p.roll&&!p.pickup&&Math.abs(i.aim.x-p.x)>14)p.face=Math.sign(i.aim.x-p.x);
    if(p.grab&&holding(s,i,dt,dx)){p.gaitWeight=0;return;}
    if(i.dodge&&!p.roll&&!p.attack&&!p.pickup&&!p.z){
      const len=Math.hypot(dx,dy)||1;p.roll={t:0,x:dx||dy?dx/len:-p.face,y:dy/len};p.stride=0;activity(p,'roll');p.age=0;s.events.push('dodge');fx(s,'dust',p.x,p.y);
    }
    if(p.roll){
      const r=p.roll;r.t+=dt;p.x+=r.x*(470-520*r.t)*dt;p.y=clamp(p.y+r.y*(300-300*r.t)*dt,306,429);
      p.x=clamp(p.x,...span(s));
      if(i.attack&&r.t>.07){if(r.x)p.face=Math.sign(r.x);p.roll=null;startAttack(p,'lunge');s.events.push('swing');}
      else if(r.t>=.42){p.roll=null;activity(p,'idle');}
      else{p.gaitWeight=0;return;}
    }
    if(i.special&&!p.attack&&!p.pickup&&!p.z&&p.fury>=WHIRL){p.fury-=s.resources?0:WHIRL;startAttack(p,'whirl');p.attack.struck=new Map();s.events.push('whirl');fx(s,'whirl',p.x,p.y);}
    if(!p.pickup&&!p.attack&&(i.pickup||(i.primaryPressed??(i.attack==='jab')))){
      const item=nearestDrop(s);
      if(item){
        if(Math.abs(item.x-p.x)>3)p.face=Math.sign(item.x-p.x);
        p.pickup={item,t:0,gripped:false};p.gaitWeight=0;activity(p,'pickup');
      }
    }
    if(!p.pickup&&!p.attack&&i.pickup){
      const n=grabbable(s);if(n){seize(s,n);return;}
      if(p.weapon&&!p.z){tossWeapon(s);}
    }
    if(p.pickup){
      const action=p.pickup;action.t+=dt;
      if(!action.gripped&&action.t>=.26){equipDrop(s,action.item);action.gripped=true;}
      if(action.t>=.48){p.pickup=null;activity(p,'idle');}
      return;
    }
    if(!p.attack){
      if(dx&&!(i.aim&&i.attack))p.face=dx;
      if(i.jump&&!p.z&&!p.vz){p.vz=350*tune('player.jump',430);p.z=.1;s.events.push('jump');}
      let move=i.attack;
      if(move==='jab'&&p.weapon&&!p.z)move=weapons[p.weapon.kind].move;
      if(move==='jab'){p.chain=p.chainTime>0?(p.chain+1)%4:0;move=['jab','cross','kick','uppercut'][p.chain];p.chainTime=.83;}
      if(p.z>0&&move)move=move==='sweep'?'slam':'airkick';
      if(move&&moves[move])startAttack(p,move,p.weapon&&weapons[p.weapon.kind].move===move?p.weapon.kind:null);
    }
    if(p.attack){
      const a=p.attack,m=moves[a.name];a.t+=dt*(a.rate||1);p.age=a.t;
      if(a.name==='airkick')p.x+=p.face*105*dt;
      else if(a.name==='lunge')p.x+=p.face*Math.max(0,420-980*a.t)*dt;
      else if(a.name==='whirl'){
        p.x+=dx*230*dt;p.y=clamp(p.y+dy*150*dt,306,429);
        if(a.t>=m.impact&&a.t<m.duration-.12){
          for(const n of s.enemies)if(n.hp>0&&!n.entry&&!(a.t-(a.struck.get(n)??-1)<.3)&&((n.x-p.x)/m.reach)**2+((n.y-p.y)/m.depth)**2<1){a.struck.set(n,a.t);damageEnemy(s,n,{...m,launch:a.t>.55?m.launch:0,dir:Math.sign(n.x-p.x)||1,source:'whirl'});}
          for(const b of [...s.barrels,...s.supplies])if(b.hp>0&&!a.struck.has(b)&&Math.hypot(b.x-p.x,(b.y-p.y)*2.4)<m.reach){a.struck.set(b,a.t);b.fuse!=null?strikeBarrel(s,b,99):breakBox(s,b,28);}
          for(const shot of s.shots)if(Math.abs(shot.x-p.x)<m.reach&&Math.abs(shot.y-p.y)<40)shot.age=9;
        }
      }
      else if(limbReach[a.name]&&dx===p.face&&a.t<m.impact)p.x+=dx*108*dt;
      if(!a.hit&&a.t>=m.impact&&a.name!=='slam'){
        a.hit=true;if(a.name==='whirl')return;const weapon=weapons[a.weapon];
        if(weapon&&!s.resources&&--p.weapon.uses===0){p.weapon=null;s.events.push('spent');}
        if(weapon?.ranged){fireWeapon(s,m,i.aim||a.aim);s.events.push('playerShot');}
        else{
          s.events.push(weapon?'batHit':'swing');hitSupplies(s,m);
          const limb=limbReach[a.name];
          let first=null,closest=Infinity;
          for(const n of s.enemies){
            if(n.hp<=0||n.entry||cornered(n)||Math.abs(n.y-p.y)>m.depth||Math.abs(p.z-(n.z||0))>=73)continue;
            const ahead=(n.x-p.x)*p.face;
            if(limb){
              const surface=ahead-16*scaleAt(n);
              if(ahead>=0&&surface<=limb*scaleAt(p)&&surface<closest){closest=surface;first=n;}
            }else if(ahead>=-19&&ahead<=m.reach+(n.kind==='lizard'?18:0))damageEnemy(s,n,m);
          }
          if(first)damageEnemy(s,first,m);
        }
      }
      if(a.t>=m.duration){p.attack=null;activity(p,'idle');}
    }else{
      const guarding=i.guard&&!p.z;activity(p,p.z?'jump':guarding?'guard':dx||dy?'walk':'idle');
      const norm=Math.hypot(dx,dy)||1,speed=guarding?90:286*s.kit.speed*tune('player.run',220);
      p.x+=dx*speed/norm*dt;p.y=clamp(p.y+dy*speed*.72/norm*dt,306,429);
    }
    p.x=clamp(p.x,...span(s));
    if(p.act==='walk'||p.act==='guard'){
      groundStep(p,startX,startY,dt);
      if(!p.stepping&&p.act==='walk')activity(p,'idle');
    }else if(p.act==='idle')groundStep(p,p.x,p.y,dt);
    else p.gaitWeight=0;
    collectSupplies(s);
    for(const f of s.food)if(!f.used&&Math.abs(p.x-f.x)<32&&Math.abs(p.y-f.y)<22){f.used=true;p.hp=Math.min(p.maxHp,p.hp+(f.amount||28));fx(s,'heal',p.x,p.y,40);s.events.push('heal');}
  }
  // Los jefes enseñan primero sus ataques en orden; después los barajan sin repetir el último.
  function order(s,n,first,bag=first){
    if(n.turn<first.length)return n.last=first[n.turn];
    if(!n.bag?.length){
      const seed=Math.floor(s.age*60)+n.turn*7;n.bag=bag.map((kind,i)=>[kind,Math.sin((seed+i*31)*12.9898)*43758.5453%1]).sort((a,b)=>a[1]-b[1]).map(v=>v[0]);
      if(n.bag[0]===n.last)n.bag.push(n.bag.shift());
    }
    return n.last=n.bag.shift();
  }
  function gunner(s,n,dt){
    const p=s.player;
    if(n.overheat>0){activity(n,'hurt');return;}
    // Lluvia de granadas: cada círculo sale donde pisa Cap, así que hay que seguir andando.
    if(n.rain>0){
      activity(n,'throw');n.shotTimer-=dt;
      if(n.shotTimer<=0){n.shotTimer+=.36;n.rain--;s.events.push('grenade');
        s.grenades.push(Grenades.lob(n.x+20*n.face,n.y,66,clamp(p.x+(n.rain%2?26:-26),s.arenaLeft+30,s.arenaLeft+740),p.y,56,{depth:.52,rise:92}));
        if(!n.rain){n.overheat=1.6;n.cool=.35*tune('bosses.reload');n.turn++;n.next=null;s.events.push('overheat');}
      }return;
    }
    if(n.volley>0){
      n.volley-=dt;n.shotTimer-=dt;
      if(n.shotTimer<=0){
        const y=n.aimY+(n.round-3)*(n.phase===2?17:11)*(n.turn%2?-1:1);
        const x=n.x+36*n.face,angle=Math.atan2(y-n.y,n.aimX-x);
        s.shots.push({kind:'shoot',x,y:n.y,dir:n.face,vx:500*Math.cos(angle)*tune('enemies.bullet'),vy:500*Math.sin(angle)*tune('enemies.bullet'),age:0,damage:11});
        n.shotTimer+=.13;n.round++;s.events.push('shot');
      }
      if(n.volley<=0){n.overheat=n.phase===2?1.45:1.7;n.cool=.35*tune('bosses.reload');n.turn++;n.next=null;s.events.push('overheat');
        if(n.phase===2)for(const side of [-70,70]){s.grenades.push(Grenades.lob(n.x+20*n.face,n.y,60,p.x+side,clamp(p.y+side*.3,310,424),56,{depth:.52,rise:58}));}
      }return;
    }
    if(n.wind>0){n.wind-=dt;if(n.wind<=0&&n.next==='rain'){n.rain=n.phase===2?5:4;n.shotTimer=0;activity(n,'throw');}else if(n.wind<=0){n.volley=n.phase===2?1.15:.90;n.shotTimer=0;n.round=0;activity(n,'throw');}return;}
    n.face=p.x<n.x?-1:1;n.cool-=dt;activity(n,'idle');
    if(n.cool<=0){n.next??=order(s,n,['volley','rain']);n.wind=foes.gunner.wind;n.aimX=p.x;n.aimY=p.y;activity(n,'guard');s.events.push('wind');}
  }
  const techniques={
    flask:{label:'Frasco de suero',row:3,wind:.62,active:.28,recover:.56,range:430,damage:12},
    gas:{label:'Nube química',row:4,wind:.68,active:.34,recover:.64,range:105,damage:15},
    tail:{label:'Latigazo de cola',row:5,wind:.53,active:.31,recover:.48,range:150,damage:17},
    leap:{label:'Salto de caza',row:6,wind:.58,active:.53,recover:.65,range:380,damage:21},
    acid:{label:'Escupitajo ácido',row:7,wind:.56,active:.32,recover:.56,range:480,damage:14},
    call:{label:'Abrir una celda',row:3,wind:.6,active:.3,recover:.9,range:430,damage:0},
    ...level.techniques
  };
  const bossPatterns={scientist:['flask','gas'],lizard:['tail','leap','acid']};
  const bossBags={scientist:['flask','gas','call'],lizard:['tail','leap','acid']};
  function techPhase(n){
    const a=n.tech,m=techniques[a.kind];
    return a.t<m.wind?'windup':a.t<m.wind+m.active?'active':'recovery';
  }
  function newChemical(s,kind,x,y,toX,toY,damage){
    const duration=kind==='gas'?.96:kind==='flask'?.54:Math.max(.30,Math.abs(toX-x)/445);
    s.chemicals.push({kind,x,y,startX:x,startY:y,toX,toY,t:0,duration,damage,hit:false,z:kind==='gas'?0:51});
  }
  function updateChemicals(s,dt){
    const p=s.player;
    for(const b of s.chemicals){
      b.t+=dt;const t=Math.min(1,b.t/b.duration);
      if(b.kind==='gas'){
        const radius=30+68*Math.min(1,t*2.8);
        if(!b.hit&&((p.x-b.x)/radius)**2+((p.y-b.y)/26)**2<1&&p.z<30){hurt(s,b,b.damage);b.hit=true;}
      }else{
        b.x=b.startX+(b.toX-b.startX)*t;b.y=b.startY+(b.toY-b.startY)*t;
        if(b.kind==='flask'){
          b.z=51*(1-t)+260*t*(1-t);
          if(t===1){
            s.sparks.push({x:b.x,y:b.y-6,t:.25,type:'acid'});s.events.push('shatter');
            if(((p.x-b.x)/46)**2+((p.y-b.y)/21)**2<1&&p.z<34)hurt(s,b,b.damage);
          }
        }else{
          b.z=48-13*t;
          if(!b.hit&&Math.abs(p.x-b.x)<24&&Math.abs(p.y-b.y)<17&&p.z<45){
            hurt(s,b,b.damage);b.hit=true;
          }
        }
      }
    }
    s.chemicals=s.chemicals.filter(b=>b.t<b.duration&&!(b.kind==='acid'&&b.hit));
  }
  function finalBoss(s,n,dt){
    const p=s.player,pattern=bossPatterns[n.kind];
    if(n.evade){
      const step=n.evade;step.t+=dt;
      const t=Math.min(1,step.t/step.duration),ease=t*t*(3-2*t);
      n.x=step.fromX+(step.toX-step.fromX)*ease;n.y=step.fromY+(step.toY-step.fromY)*ease;
      n.face=Math.sign(step.toX-step.fromX)||n.face;activity(n,'walk');
      if(t===1)n.evade=null;
      return;
    }
    if(!n.tech){
      const dx=p.x-n.x,dy=p.y-n.y;n.next??=order(s,n,pattern,bossBags[n.kind]);if(n.next==='call'&&s.enemies.length>2)n.next='flask';
      const kind=n.next,m=techniques[kind],cfg={speed:foes[n.kind].speed*tune('bosses.speed')*(n.phase===2?1.25:1)};
      n.face=dx<0?-1:1;n.cool-=dt/tune('bosses.reload');
      if(n.cool>0||Math.abs(dx)>m.range||Math.abs(dy)>25){
        const ox=n.x,oy=n.y;
        if(Math.abs(dx)>m.range*.72)n.x=clamp(n.x+n.face*cfg.speed*dt,s.arenaLeft+22,s.arenaLeft+748);
        if(Math.abs(dy)>4)n.y=clamp(n.y+Math.sign(dy)*cfg.speed*.72*dt,306,429);
        activity(n,ox!==n.x||oy!==n.y?'walk':'idle');return;
      }
      n.tech={kind,t:0,fromX:n.x,fromY:n.y,toX:clamp(p.x,s.arenaLeft+22,s.arenaLeft+748),toY:p.y};
      n.turn++;n.next=null;n.age=0;activity(n,kind);s.events.push('wind');return;
    }
    const a=n.tech,m=techniques[a.kind];a.t+=dt;
    const t=clamp((a.t-m.wind)/m.active,0,1);
    if(a.t>=m.wind&&!a.released){
      a.released=true;s.events.push(a.kind);
      if(a.kind==='flask')newChemical(s,'flask',n.x+n.face*36,n.y,a.toX,a.toY,m.damage);
      if(a.kind==='call'){
        // Lo que sale de la celda ya cayó una vez: no vuelve a levantarse.
        const guest=spawn(s,p.x<n.x?left('infected'):right('infected'),n.turn);guest.revived=true;guest.hp=Math.ceil(guest.maxHp*.6);s.enemies.push(guest);
      }
      if(a.kind==='gas')newChemical(s,'gas',n.x+20*n.face,n.y,n.x,n.y,m.damage);
      if(a.kind==='acid'){
        const start=n.x+n.face*43,end=n.x+n.face*515;
        const slope=clamp((a.toY-n.y)/Math.max(75,Math.abs(a.toX-n.x)),-.32,.32);
        for(const fan of n.phase===2?[-.16,0,.16]:[0])newChemical(s,'acid',start,n.y,end,n.y+(slope+fan)*Math.abs(end-start),m.damage);
      }
    }
    if(a.kind==='leap'&&a.released){
      const travel=t*t*(3-2*t);
      n.x=a.fromX+(a.toX-a.fromX)*travel;n.y=a.fromY+(a.toY-a.fromY)*travel;n.z=102*4*t*(1-t);
      if(t===1&&!a.landed){
        a.landed=true;s.shake=8;s.sparks.push({x:n.x,y:n.y,t:.25,type:'land'});fx(s,'slam',n.x,n.y,0,{radius:73});s.events.push('land');
        if(n.phase===2)for(const side of [-1,1])newChemical(s,'flask',n.x,n.y,clamp(n.x+side*120,s.arenaLeft+30,s.arenaLeft+740),clamp(n.y+side*24,310,424),techniques.flask.damage);
        if(Math.abs(p.x-n.x)<73&&Math.abs(p.y-n.y)<26&&p.z<38)hurt(s,n,m.damage);
      }
    }
    if(a.kind==='tail'&&!a.connected&&t>=.33&&t<.94){
      const front=(p.x-n.x)*n.face;
      if(front>=-25&&front<=m.range&&Math.abs(p.y-n.y)<28&&p.z<40){hurt(s,n,m.damage);a.connected=true;}
    }
    if(a.t>=m.wind+m.active+m.recover){
      n.tech=null;n.cool=n.phase===2?.16:.30;n.z=0;activity(n,'idle');
      if(a.kind==='gas'||a.kind==='tail'){
        // Make space for the next vial or leap, including when pressed against a gate.
        const left=s.arenaLeft+38,right=s.arenaLeft+730,stride=a.kind==='gas'?154:118;
        let dir=p.x>=n.x?-1:1;
        if(n.x+dir*stride<left||n.x+dir*stride>right)dir=-dir;
        n.evade={fromX:n.x,fromY:n.y,toX:clamp(n.x+dir*stride,left,right),
          toY:clamp(n.y+(n.y>366?-27:27),310,424),t:0,duration:a.kind==='gas'?.75:.52};
      }
    }
  }
  function throwHand(n,phase){
    const scale=scaleAt(n),angle=-2.15+2.36*phase;
    const shoulder=(n.z||0)+(n.kind==='jet'?37:49)*scale;
    return {x:n.x+n.face*scale*(3+16*Math.cos(angle)),height:shoulder-16*scale*Math.sin(angle),shoulder};
  }
  const LEAP=.46;
  function aimLeap(s,n){n.leapX=clamp(s.player.x,s.arenaLeft+30,s.arenaLeft+742);n.leapY=s.player.y;}
  // Lote 10 (y quien pelee como él): lento, pesado y sin freno. Si no te encuentra al embestir, se estrella y queda vendido.
  const LOTE={smash:{wind:.78,recover:.62,ahead:66,rx:88,ry:30,damage:17},rush:{wind:.74,speed:470,time:1.5,damage:19},gas:{wind:.82,recover:.55,damage:13}};
  function lote(s,n,dt){
    const p=s.player,dx=p.x-n.x,dy=p.y-n.y,mad=n.phase===2;n.stun=0;
    const daze=time=>{n.raid=null;n.dash=0;n.wind=0;n.dazed=time;n.cool=.3;n.age=0;activity(n,'hurt');s.shake=10;s.events.push('slam','dazed');fx(s,'slam',n.x,n.y,0,{radius:96});};
    if(n.dazed>0){n.dazed-=dt;if(n.dazed<=0){n.dazed=0;activity(n,'idle');}return;}
    const a=n.raid;
    if(a){
      const m=LOTE[a.kind];a.t+=dt;n.wind=Math.max(0,a.wind-a.t);
      if(a.t<a.wind)return;
      if(!a.done){
        a.done=true;n.age=0;
        if(a.kind==='smash'){
          const x=n.x+m.ahead*n.face,inside=o=>((o.x-x)/m.rx)**2+((o.y-n.y)/m.ry)**2<1;s.shake=9;s.events.push('slam');fx(s,'slam',x,n.y,0,{radius:m.rx});
          if(inside(p)&&p.z<40)hurt(s,n,m.damage);
          for(const o of s.enemies)if(o!==n&&o.hp>0&&!o.entry&&!o.air&&inside(o))strike(s,o,14,{dir:n.face,push:40,launch:230,source:'lote'});
          wreckArea(s,x,n.y,m.rx*.7,m.ry,40,n.face);for(const b of s.barrels)if(b.hp>0&&inside(b))strikeBarrel(s,b,99);
        }else if(a.kind==='gas'){newChemical(s,'gas',n.x,n.y,n.x,n.y,m.damage);s.events.push('gas');}
        else s.events.push('charge');
      }
      if(a.kind==='rush'){
        n.dash=.1;n.x+=n.face*m.speed*tune('bosses.speed')*dt;
        if(a.t%.09<dt)fx(s,'dust',n.x-n.face*26,n.y);
        if(!a.hit&&Math.abs(dx)<52&&Math.abs(dy)<24&&p.z<40){a.hit=true;hurt(s,n,m.damage);}
        for(const o of s.enemies)if(o!==n&&o.hp>0&&!o.entry&&!o.air&&!cornered(o)&&Math.abs(o.x-n.x)<48&&Math.abs(o.y-n.y)<24)strike(s,o,16,{dir:n.face,push:56,launch:250,source:'lote'});
        wreckArea(s,n.x+n.face*22,n.y,24,20,60,n.face);
        const keg=s.barrels.find(b=>b.hp>0&&Math.abs(b.x-n.x)<44&&Math.abs(b.y-n.y)<24);
        if(keg){strikeBarrel(s,keg,99);daze(3.2);return;}
        if(n.x<s.arenaLeft+42||n.x>s.arenaLeft+728){n.x=clamp(n.x,s.arenaLeft+42,s.arenaLeft+728);daze(1.5);if(mad)newChemical(s,'gas',n.x,n.y,n.x,n.y,LOTE.gas.damage);return;}
        if(a.t>a.wind+m.time){n.raid=null;n.dash=0;n.cool=.6;activity(n,'idle');}
        return;
      }
      if(a.t<a.wind+m.recover)return;
      if(a.kind==='smash'&&mad&&!a.again){n.face=dx<0?-1:1;n.raid={kind:'smash',t:0,wind:.5,again:true};n.age=0;s.events.push('wind');return;}
      n.raid=null;n.cool=mad?.4:.65;activity(n,'idle');return;
    }
    n.face=dx<0?-1:1;n.cool-=dt/tune('bosses.reload');n.next??=order(s,n,['smash','rush','gas']);
    const [reach,lane]={smash:[112,20],rush:[560,15],gas:[120,34]}[n.next],speed=foes[n.kind].speed*tune('bosses.speed')*(mad?1.3:1),ox=n.x,oy=n.y;
    if(n.cool<=0&&Math.abs(dx)<reach&&Math.abs(dy)<lane){n.raid={kind:n.next,t:0,wind:LOTE[n.next].wind};n.wind=LOTE[n.next].wind;n.next=null;n.turn++;n.age=0;activity(n,'guard');s.events.push('wind');return;}
    if(Math.abs(dx)>74)n.x=clamp(n.x+n.face*speed*dt,s.arenaLeft+42,s.arenaLeft+728);
    if(Math.abs(dy)>5)n.y=clamp(n.y+Math.sign(dy)*speed*.72*dt,306,429);
    activity(n,ox!==n.x||oy!==n.y?'walk':'idle');
  }
  function enemy(s,n,dt){
    n.age+=dt;if(n.kind==='jet')n.hoverAge+=dt;
    if(n.entry){arrive(s,n,dt);return;}
    if(n.morph>0){n.morph-=dt;if(n.morph<=0){Object.assign(n,{kind:'lizard',hp:lifeOf(s,'lizard'),maxHp:lifeOf(s,'lizard'),cool:.28,wind:0,turn:0,age:0,act:'idle',morph:0});s.events.push('roar');}return;}
    if(n.down){n.recoil=0;settle(s,n,dt);return;}
    if(n.howl>0){n.howl-=dt;if(n.howl<=0){n.howl=0;activity(n,'idle');n.cool=.2;}return;}
    if(n.held)return;
    if(n.air){flight(s,n,dt);return;}
    if(n.prone>0){n.prone-=dt;if(n.prone<=0){n.prone=0;n.rise=riseTime*.7;n.cool=.35;n.age=0;activity(n,'rise');}return;}
    if(n.recoil){
      const travel=n.recoil*Math.min(1,dt*24);
      n.x=clamp(n.x+travel,s.arenaLeft+32,s.arenaLeft+740);
      n.recoil=Math.abs(n.recoil-travel)<.25?0:n.recoil-travel;
    }
    if(n.rise>0){n.rise=Math.max(0,n.rise-dt);if(!n.rise)activity(n,'idle');return;}
    if(level.bosses?.[n.kind]){level.bosses[n.kind](s,n,dt,tools);return;}
    if(role(n)==='lote'){lote(s,n,dt);return;}
    if(isFinal(n)){finalBoss(s,n,dt);return;}
    if(n.kind==='jet')n.z=13+Math.sin(n.hoverAge*6)*5;
    if(n.overheat>0)n.overheat-=dt;if(n.exposed>0)n.exposed-=dt;
    if(n.leap){
      const l=n.leap;l.t+=dt;const u=Math.min(1,l.t/LEAP);n.x=l.fromX+(l.toX-l.fromX)*u;n.y=l.fromY+(l.toY-l.fromY)*u;n.z=96*4*u*(1-u);
      if(u<1)return;
      n.leap=null;n.z=0;s.shake=7;fx(s,'slam',n.x,n.y,0,{radius:70});s.events.push('land');
      if(((s.player.x-n.x)/70)**2+((s.player.y-n.y)/26)**2<1&&s.player.z<38)hurt(s,n,foes[n.kind].damage+2);
      if(n.phase===2&&!n.again){n.again=true;n.move='pounce';n.wind=.42;aimLeap(s,n);activity(n,'guard');s.events.push('wind');return;}
      n.again=false;n.stun=.52;n.exposed=.82;activity(n,'hurt');n.age=0;return;
    }
    if(n.stun>0){n.stun-=dt;return;}
    if(role(n)==='gunner'){gunner(s,n,dt);return;}
    const p=s.player,spec=foes[n.kind],pace=spec.boss?tune('bosses.speed')*(n.phase===2?1.25:1):tune('enemies.speed'),cfg={...spec,speed:spec.speed*pace},dx=p.x-n.x,dy=p.y-n.y;
    n.cool-=dt/tune(spec.boss?'bosses.reload':'enemies.reload');
    if(n.dash>0){n.dash-=dt;n.x=clamp(n.x+n.face*470*dt,s.arenaLeft+24,s.arenaLeft+748);
      if(Math.abs(dx)<53&&Math.abs(dy)<22&&p.z<31&&!n.connected){hurt(s,n,cfg.damage);n.connected=true;}
      if(n.dash%.09<dt)fx(s,'dust',n.x-n.face*20,n.y);
      if(n.dash<=0&&n.phase===2&&!n.again){n.again=true;n.face=dx<0?-1:1;n.wind=.26;n.move='charge';activity(n,'guard');n.y=clamp(p.y,306,429);s.events.push('wind');return;}
      if(n.dash<=0){n.again=false;n.stun=.52;n.exposed=.82;activity(n,'hurt');}return;}
    if(n.wind>0){
      n.wind-=dt;
      if(n.wind<=0){n.strike=.25;activity(n,n.move);n.age=0;
        if(n.move==='throw'){
          const hand=throwHand(n,1);
          s.grenades.push(Grenades.lob(hand.x,n.y,hand.height,n.throwX,n.throwY,56,{depth:.52,rise:58}));
          s.events.push('grenade');
        }else if(n.move==='charge'){n.dash=.45;n.connected=false;}
        else if(n.move==='pounce'){n.strike=0;n.leap={t:0,fromX:n.x,fromY:n.y,toX:n.leapX,toY:n.leapY};s.events.push('leap');}
        else if(n.move==='shoot'||n.move==='pulse'){
          const count=role(n)==='warden'?3:1;
          for(let j=0;j<count;j++)s.shots.push({kind:n.move,x:n.x+28*n.face,y:n.y,dir:n.face,age:-j*.095,damage:cfg.damage});
          s.events.push('shot');
        }
        else if(dx*n.face>-25&&Math.abs(dx)<cfg.reach+14&&Math.abs(dy)<23&&p.z<=33)hurt(s,n,cfg.damage);
        n.cool=n.kind==='knife'?.6:.88;
      }return;
    }
    if(n.strike>0){n.strike-=dt;return;}
    n.face=dx<0?-1:1;
    if(n.taunt>0){n.taunt-=dt;activity(n,'taunt');return;}
    const ranged=n.kind==='jet'||(n.kind==='rifle'||role(n)==='warden')&&n.turn%2===0;
    // Dos atacan y los demás rodean a Cap a la espera de su hueco, repartidos a ambos lados.
    const busy=s.enemies.filter(o=>o!==n&&(o.wind>0||o.strike>0||o.dash>0||o.volley>0)).length,turnFree=spec.boss||busy<heat(s.wave).attackers+(s.level.damage>1.4?1:0);
    if(role(n)==='blackWolf')n.next??=order(s,n,['charge','jab','pounce']);
    const range=(n.kind==='jet'||n.kind==='rifle')&&n.turn%3===1?260:n.next==='charge'?210:n.next==='pounce'?330:ranged?168:cfg.reach;
    if(turnFree&&Math.abs(dx)<range&&Math.abs(dy)<19&&n.cool<=0){
      if((n.kind==='jet'||n.kind==='rifle')&&n.turn%3===1&&!s.grenades.length){
        n.move='throw';n.throwX=p.x;n.throwY=p.y;
      }else switch(role(n)){
        case 'blackWolf':n.move=n.next;n.next=null;if(n.move==='pounce')aimLeap(s,n);break;
        case 'batter':case 'foreman':n.move='batStrike';break;
        case 'robot':n.move='pulse';break;
        default:n.move=ranged?'shoot':role(n)==='warden'?'bash':role(n)==='knife'?'slash':'jab';
      }
      n.turn++;
      n.wind=cfg.wind;activity(n,'guard');n.age=0;s.events.push('wind');return;
    }
    const startX=n.x,startY=n.y;
    const tooClose=n.kind==='jet'?122:n.kind==='rifle'&&n.cool>.18?85:32;
    const crowdNear=s.enemies.filter(o=>o!==n&&o.hp>0&&!o.entry&&!cornered(o)&&(Math.abs(o.x-p.x)-Math.abs(dx)<-2||Math.abs(o.x-p.x)-Math.abs(dx)<2&&o.id<n.id)).length;
    if(!spec.boss&&crowdNear>=2){
      // Rodeo: mantiene distancia, busca el flanco libre y se mece entre carriles.
      const side=n.id%2?1:-1,goalX=clamp(p.x+side*(118+n.id%3*22),s.arenaLeft+34,s.arenaLeft+734),goalY=clamp(p.y+Math.sin(s.age*.9+n.id*2.1)*46,312,424),gx=goalX-n.x,gy=goalY-n.y;
      if(Math.abs(gx)>9)n.x+=Math.sign(gx)*cfg.speed*.78*dt;
      if(Math.abs(gy)>6)n.y+=Math.sign(gy)*cfg.speed*.5*dt;
    }else{
    if(Math.abs(dx)<tooClose&&Math.abs(dy)<32)n.x-=n.face*cfg.speed*dt;
    else if(Math.abs(dx)>range*.74)n.x+=n.face*cfg.speed*dt;
    if(Math.abs(dy)>5)n.y+=Math.sign(dy)*cfg.speed*.72*dt;
    }
    for(const other of s.enemies){
      if(other===n||other.entry||other.hp<=0)continue;
      const gapX=n.x-other.x,gapY=n.y-other.y;
      const overlap=(1-Math.abs(gapX)/46)*(1-Math.abs(gapY)/19);
      if(Math.abs(gapX)<46&&Math.abs(gapY)<19){
        n.x+=(Math.sign(gapX)||Math.sign(n.id-other.id))*90*overlap*dt;
        n.y+=(Math.sign(gapY)||Math.sign(n.id-other.id))*26*overlap*dt;
      }
    }
    n.x=clamp(n.x,s.arenaLeft+20,s.arenaLeft+748);n.y=clamp(n.y,306,429);
    activity(n,Math.hypot(n.x-startX,n.y-startY)>.001?'walk':'idle');
  }
  function update(s,input={},dt){
    s.events=[];if(s.mode!=='play')return s.events;dt=Math.min(.05,dt);s.age+=dt;s.tracers=s.tracers.filter(b=>b.until>s.age);
    s.shake=Math.max(0,s.shake-28*dt);s.sparks=s.sparks.filter(f=>(f.t-=dt)>0);
    if(s.hitstop>0){s.hitstop=Math.max(0,s.hitstop-dt);return s.events;}
    s.comboTime-=dt;if(s.comboTime<=0)s.combo=0;
    input=level.control?.(s,input)||input;
    fighter(s,input,dt);burstBarrels(s,dt);rollingCasks(s,dt);thrownItems(s,dt);vents(s);bikes(s,dt);crane(s,dt);level.step?.(s,input,dt,tools);
    const gate=waves[s.wave];if(!gate)return s.events;
    if(!s.locked&&(!level.ready||level.ready(s))&&s.age-s.goSince>=.75&&s.player.x>=gate.x-80){
      s.locked=true;s.arenaLeft=clamp(gate.x-375,0,worldEnd-810);s.waveTime=0;s.nextBike=2.6;
      s.pending=gate.cast.map((_,i)=>({i,at:.12+i*(.72+(s.wave%3)*.18)}));s.events.push('wave');
    }
    const [camFrom,camTo]=level.window?.(s)||[0,maxCam];
    const target=clamp(s.locked?s.arenaLeft-96+(s.player.x-s.arenaLeft-320)*.30:Math.max(s.cam,s.player.x-374),camFrom,camTo);
    const follow=(target-s.cam)*(1-Math.exp(-7*dt));
    s.cam+=clamp(follow,-340*dt,340*dt);
    if(s.locked){
      s.waveTime+=dt;
      if(s.pending.length&&s.pending[0].at<=s.waveTime&&s.enemies.filter(n=>n.hp>0).length<heat(s.wave).crowd){
        const {i}=s.pending.shift(),n=spawn(s,gate.cast[i],i);s.enemies.push(n);s.events.push('arrival');
        if(n.entry.route==='hatch')fx(s,'steam',n.x,n.y);
        if(s.pending.length)s.pending[0].at=Math.max(s.pending[0].at,s.waveTime+.35);
      }
    }
    for(const n of s.enemies){
      const x=n.x,y=n.y;enemy(s,n,dt);
      if(n.act==='idle'||n.act==='walk')groundStep(n,x,y,dt);
      else{n.stepping=false;n.gaitWeight=0;}
    }
    for(const b of s.shots){b.age+=dt;if(b.age<0)continue;b.x+=(b.vx??b.dir*(b.speed||(b.kind==='shoot'?460:270)*tune('enemies.bullet')))*dt;b.y+=(b.vy||0)*dt;if(Math.abs(b.x-s.player.x)<19&&Math.abs(b.y-s.player.y)<22&&s.player.z<44&&!(s.player.roll?.t<.3)){hurt(s,b,b.damage||9);b.age=9;}}
    s.shots=s.shots.filter(b=>b.age<2.8);
    for(const g of s.grenades)if(Grenades.advance(g,dt)){
      if(Grenades.inside(g,s.player.x,s.player.y,s.player.z))hurt(s,{x:g.tx},12);
      spark(s,g.tx,g.ty-5,'hit');fx(s,'blast',g.tx,g.ty,20,{radius:70});s.shake=8;s.events.push('blast');
      for(const b of s.barrels)if(b.hp>0&&Math.hypot(b.x-g.tx,(b.y-g.ty)*2)<62)strikeBarrel(s,b,99);
      wreckArea(s,g.tx,g.ty,40,30,40);
    }
    s.grenades=s.grenades.filter(g=>!Grenades.spent(g));
    updateChemicals(s,dt);
    for(const n of s.enemies){
      const kind=foes[n.kind].drop;
      if(n.hp<=0&&n.fall<=0&&kind)s.drops.push({kind,uses:weapons[kind].uses,x:n.x,y:n.y,readyAt:s.age+.12});
    }
    // Dos armas en el suelo como mucho: la más vieja se retira.
    while(s.drops.length>2)s.drops.splice(s.drops.findIndex(d=>d!==s.player.pickup?.item),1);
    for(const n of s.enemies)if(n.kind===FINAL&&n.hp<=0&&n.fall<=0)s.remains={x:n.x,y:n.y,face:n.face};
    s.enemies=s.enemies.filter(n=>n.hp>0||n.fall>0);
    s.drops=s.drops.filter(d=>d.x>s.cam-80);
    if(s.locked&&!s.enemies.length&&!s.pending.length&&s.mode==='play'){
      s.locked=false;s.wave++;s.clears++;level.cleared?.(s,tools);s.shots=[];s.chemicals=[];s.score+=400;s.events.push('clear');if(s.crane&&s.crane.phase!=='track')s.crane.phase='lift',s.crane.t=0;
      if(s.wave===waves.length){s.mode='won';s.grenades=[];s.thrown=[];release(s);activity(s.player,'win');}
      else{s.goSince=s.age;if(s.wave%2===0){s.checkpoint=s.wave;s.checkpointGear=gearSnapshot(s);s.checkpointScore=s.score;s.checkpointSupplies=supplySnapshot(s.supplies);s.events.push('checkpoint');}
        // Solo los jefes de zona dejan un botiquín al caer.
        s.food=s.food.filter(f=>!f.used&&f.x>s.cam);if(meals.includes(s.wave-1))s.food.push({x:clamp(s.player.x+62,...span(s)),y:s.player.y,used:false,at:s.age});}
    }
    return s.events;
  }
  function checkpoint(s){return {version:2,checkpoint:s.checkpoint,score:s.checkpointScore,supplies:s.checkpointSupplies,gear:s.checkpointGear};}
  // Herramientas que reciben los ganchos del nivel.
  const tools={clamp,tune,hurt,strike,strikeBarrel,breakBox,wreckArea,explode,smash,fx,spark,activity,spawn,cornered,scaleAt,groundStep,order,launch,gainFury,lifeOf,moves,foes,waves};
  return {make,thing,role,riders,span,fixtures,fixtureSpots,fixtureStage,JET,FUSE,WHIRL,crowd,heat,meals,supplySpots,LOTE,barrelSpots,ventSpots,ventPhase,CRANE,rescale,launch,strike,grabbable,worldEnd,throwHand,zones,waves,moves,techniques,techPhase,fallTime,downTime,riseTime,foes,supplies,weapons,nearestDrop,stepSpan,armedRows,characterSprites,floorScale,scaleAt,maxCam,portal,zoneOf,create,update,checkpoint};
  }
  const api=make();
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ArcadeQuimera=api;
})(typeof window!=='undefined'?window:globalThis);
