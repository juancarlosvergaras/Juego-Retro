(function(root){
  'use strict';const common=typeof module!=='undefined'&&module.exports;
  const Dano=common?require('./dano.js'):root.ArcadeDamage;
  // Nivel secreto de «La obra»: la puerta de la planta baja solo se abre con las tres estrellas y lleva cada vez
  // más abajo. Sótano → túnel en rampa (con la bola de seda detrás) → pozo de redes → cueva de los capullos →
  // guarida de la Viuda → huida por la chimenea con la camada subiendo.
  // Aquí viven las reglas; el dibujo está en nido-renderer.js y game.js decide cuándo se entra y se sale.
  const N=common?require('./enemies.js'):root.ArcadeEnemies,E=common?require('./encounter.js'):root.ArcadeEncounter,P=common?require('./physics.js'):root.ArcadePhysics;
  const tune=(id,fallback)=>root.ArcadeBalance?.get?.(id)??fallback;
  // `FLOOR`, `CEIL`, `HIGH`, `LEFT` y `RIGHT` son de la guarida; `ENTRY` es el suelo del sótano.
  const ENTRY=620,FLOOR=2200,CEIL=2000,HIGH=1742,SPLIT=4300,LEFT=4300,RIGHT=5326,WAKE=4399,MIDDLE=4814;
  const WORLD={top:200,width:5370,height:2340,ground:FLOOR};
  // Suelo y techo por tramos: a cada x le toca un solo hueco, así que el túnel baja sin escalones.
  const TUNNEL=[[0,620],[600,620],[1040,790],[1270,790],[1770,1000],[1960,1000],[2440,1190],[2640,1190]];
  const CAVE=[[2640,2050],[3160,2050],[3420,2110],[3660,2110],[3880,2170],[4080,2200],[5370,2200]];
  const VAULT=[[0,420],[620,420],[760,432],[1060,552],[1290,556],[1790,768],[1980,772],[2460,952],[2640,950],[3160,950]];
  const DOME=[[3160,1780],[3400,1735],[3700,1790],[3960,1880],[4180,1985],[4300,2000]];
  const WELL={x0:2640,x1:3160,mouth:1190,top:950,bottom:2050};
  const SHAFT={x0:4960,x1:5290,top:1000,exit:1180};
  const along=(line,x)=>{if(x<=line[0][0])return line[0][1];for(let i=1;i<line.length;i++)if(x<=line[i][0]){const [a,b]=line[i-1],[c,d]=line[i];return b+(d-b)*(x-a)/(c-a||1);}return line[line.length-1][1];};
  const floorAt=x=>along(x<WELL.x0?TUNNEL:CAVE,x);
  const ceilAt=(x,open=false)=>x<=WELL.x1?along(VAULT,x):x<LEFT?along(DOME,x):open&&x>SHAFT.x0&&x<SHAFT.x1?SHAFT.top:HIGH;
  // Paredes: `side` 1 si el hueco queda a su derecha, -1 si queda a su izquierda.
  const WALLS=[{x:WELL.x0,side:1,y0:WELL.mouth+6,y1:3000},{x:WELL.x1,side:-1,y0:0,y1:1780},{x:LEFT,side:1,y0:0,y1:CEIL},{x:SHAFT.x0,side:1,y0:0,y1:HIGH},{x:SHAFT.x1,side:-1,y0:0,y1:HIGH}];
  // Puerta en la torre: en el vano iluminado, a la izquierda de la primera escalera.
  const DOOR={x:189,reach:27};
  const STARS=3;
  const SPAWN={door:[74,ENTRY],cave:[2780,2050],lair:[4210,FLOOR]};
  const LEDGES=[[4394,2080,160],[4734,2000,160],[5084,2080,160]];
  // Repisas del pozo: madera a la derecha y redes de seda a la izquierda, que ceden si uno se queda encima.
  const RUNGS=[[2990,1370,168],[2646,1530,180,'silk'],[2970,1690,188],[2646,1850,190,'silk']];
  // La escalera de mano del pozo, por donde se vuelve a subir, y el tablón al que llega.
  const LADDER={x:2680,top:1190,bottom:2050},BRINK=[2640,1190,74];
  // Vigas de la chimenea, que quedan a la vista cuando se viene abajo el techo de la guarida.
  const BEAMS=[[4964,1950,136],[5152,1822,136],[4964,1694,136],[5152,1566,136],[4964,1438,136],[5152,1310,136],[4960,SHAFT.exit,330]];
  // Huecos del techo y lo que baja por cada uno: a araña, t tejedora. Los dos primeros son rejillas del sótano,
  // que no abre nadie: el primer tramo es para respirar, y nada baja hasta que el cazador se ha alejado de la entrada.
  const VENTS=[[340,''],[540,''],[1000,'aa'],[1290,'at'],[1880,'aa'],[2330,'a'],[3200,'aa'],[3560,'at'],[4010,'aat']].map(([x,crew])=>[x,crew,Math.round(ceilAt(x))]);
  const GRATES=2;
  // Arañas que esperan pegadas al techo y se descuelgan para disparar bolas de telaraña: [x, techo, hilo].
  const HANGERS=[[1130,0,104],[1530,0,92],[2110,0,92],[2790,0,150],[3060,1382,92],[3110,1702,92],[3400,0,170],[3800,0,150]].map(([x,top,len])=>[x,top||Math.round(ceilAt(x)),len]);
  // Obreros envueltos en seda que se pueden liberar, y nidadas que se abren si alguien se acerca.
  const COCOONS=[3270,3510,3730,4140],EGGS=[3340,3640,3890];
  const ROCK_WARN=1.15; // lo que avisa una roca antes de caer
  const BALL={x:1120,r:44,trigger:1400,speed:204};
  const KINDS={arana:{w:32,h:28,hp:5,speed:128,lift:29},tejedora:{w:42,h:31,hp:9,speed:82,lift:36},colgada:{w:34,h:44,hp:4,speed:0,lift:58}};
  const QUEEN={hp:210,w:196,h:150,lift:190};
  // Fase 1 y fase 2: tres ataques cada una, siempre distintos.
  const ATTACKS={1:['stab','web','leap'],2:['plunge','venom','charge']};
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),smooth=u=>{u=clamp(u,0,1);return u*u*(3-2*u);};
  const surface=(q,x)=>P.surfaceY(q,x);

  function platforms(){
    const ground=(id,line,thickness)=>({id,x:line[0][0],y:line[line.length-1][1],w:line[line.length-1][0]-line[0][0],kind:'ground',floor:0,thickness,terrain:line,noBurrow:false});
    const roof=(id,line,thickness,extra)=>({id,x:line[0][0],y:line[0][1]-thickness,w:line[line.length-1][0]-line[0][0],kind:'ground',thickness,terrain:line.map(([x,y])=>[x,y-thickness]),roof:true,noBurrow:true,...extra});
    const ledge=(id,[x,y,w,silk],extra)=>({id,x,y,w,kind:'ledge',floor:0,thickness:silk?6:12,...(silk?{silk:true,hold:0,torn:0}:{}),...extra});
    return[ground(0,TUNNEL,1300),ground(1,CAVE,200),...LEDGES.map((l,i)=>ledge(3+i,l)),
      roof(10,VAULT.filter(([x])=>x<=WELL.x0),400),roof(11,[[WELL.x0,950],[WELL.x1,950]],400),roof(12,DOME,900),
      roof(13,[[LEFT,HIGH],[SHAFT.x0,HIGH]],900),roof(14,[[SHAFT.x0,HIGH],[SHAFT.x1,HIGH]],90,{cap:true}),roof(15,[[SHAFT.x1,HIGH],[WORLD.width,HIGH]],900),
      ...RUNGS.map((l,i)=>ledge(20+i,l)),ledge(29,BRINK,{brink:true}),ledge(30,[WELL.x0,WELL.mouth,WELL.x1-WELL.x0,'silk'],{cover:true})];
  }
  const open=challenges=>!!challenges?.stars&&challenges.stars.filter(s=>s.taken).length>=STARS;
  const atDoor=(p,ground)=>Math.abs(p.x-DOOR.x)<DOOR.reach&&p.grounded&&Math.abs(p.y-ground)<3&&!p.ladder&&!p.rope&&!p.burrow;
  const atExit=(s,p)=>p.x<98&&p.grounded&&!s.sealed&&!p.burrow;
  const spawn=s=>{const [x,y]=SPAWN[s.stage];return{x,y,ground:s.plats.find(q=>q.kind==='ground'&&!q.roof&&x>=q.x&&x<=q.x+q.w)};};

  // `cleared`: la Viuda ya cayó en esta partida. Todo queda abierto y vacío, y se puede subir por la chimenea.
  function create({health=1,boss=health,stage='door',random=Math.random,saved=[],cleared=false}={}){
    if(cleared)saved=COCOONS.map((_,i)=>i);
    const depth=cleared?WORLD.width:stage==='lair'?LEFT:stage==='cave'?WELL.x1-20:0,past=x=>x<depth;
    const s={health,random,time:0,stage,sealed:false,all:platforms(),plats:[],serial:0,globs:[],pools:[],waves:[],parts:[],events:[],workers:[],saved:[...saved],prize:null,done:false,quake:0,veil:0,stuck:0,hatch:null,swarm:null,
      vents:VENTS.map(([x,crew,y],i)=>({id:i,x,y,crew,grate:i<GRATES,state:past(x)?'open':'shut',age:0,next:past(x)?crew.length:0})),queen:null,supply:[]};
    if(depth)s.all.find(q=>q.cover).torn=Infinity;
    refresh(s);
    s.ball={x:BALL.x,y:ceilAt(BALL.x)+BALL.r+26,r:BALL.r,state:depth?'done':'hung',age:0,v:0,vy:0,turn:0};
    s.eggs=EGGS.map((x,i)=>({id:i,x,y:floorAt(x),age:0,state:past(x)?'open':'shut'}));
    s.cocoons=COCOONS.map((x,i)=>({id:i,x,y:floorAt(x)-14,top:Math.round(ceilAt(x)),age:0,sway:0,state:saved.includes(i)?'open':'shut'}));
    s.queen=makeQueen(boss);
    // Nada más entrar espera un saco de munición; antes de la Viuda, un botiquín que lo cura todo.
    s.supply=[{id:'nido-saco',slot:0,x:215,y:ENTRY,bag:true,amount:125},{id:'nido-1',slot:0,x:1160,y:790},{id:'nido-2',slot:0,x:3090,y:1690},{id:'nido-3',slot:0,x:MIDDLE,y:2000},{id:'nido-4',slot:0,x:4060}].map(i=>({y:floorAt(i.x),...i,taken:past(i.x)}));
    s.kits=[[1900],[3110,1370],[3460],[4230],[4434,2080],[5204,2080]].map(([x,y],i)=>({id:'nido-k'+(i+1),type:x===4230?'full':'red',x,y:y??floorAt(x),taken:past(x)&&x<4200}));
    s.hangers=HANGERS.filter(([x])=>!past(x));s.cleared=cleared;
    if(cleared){Object.assign(s.queen,{hp:0,state:'dead',age:99,gone:true,y:FLOOR});for(const k of s.kits)k.taken=true;s.hatch={age:99};s.all.push(...beams());refresh(s);}
    return s;
  }
  // Las redes rotas dejan de sostener hasta que la seda se vuelve a tejer; la losa de la chimenea, para siempre.
  const beams=()=>BEAMS.map(([x,y,w],i)=>({id:40+i,x,y,w,kind:'ledge',floor:0,thickness:12,beam:true}));
  function refresh(s){s.plats=s.all.filter(q=>!(q.torn>0)&&!(q.cap&&s.hatch));return s.plats;}
  function makeQueen(health){
    const q=N.createSoldier({x:MIDDLE,y:1942,facing:-1,kind:'reina',scriptedAI:true,wide:true,w:QUEEN.w,h:QUEEN.h},'nido-reina');
    q.hp=q.maxHp=Math.max(1,Math.round(QUEEN.hp*health));
    return Object.assign(q,{active:false,stage:1,state:'hang',age:0,last:null,wait:0,count:0,brood:5,stride:0,targetX:MIDDLE,grounded:false,taken:q.hp});
  }
  // Munición para lo que de verdad lleva el cazador: la mejor de sus armas con cargador, o un AK si solo tiene lo básico.
  function restock(s,inventory){
    const guns=(inventory?.owned||[]).filter(n=>n>=3&&n<9&&n!==6),pick=guns.length>1?guns.filter(n=>n!==3):[];
    const rifle=guns.includes(5)?5:3;s.supply.forEach((item,at)=>{const i=at-1;if(!item.slot)item.slot=item.bag?rifle:i===1?5:pick.length?pick[i%pick.length]:i?4:5;});
    return s.supply;
  }
  function start(s,e){
    e.enemies=[s.queen];e.pickups=restock(s,e.inventory);e.medkits=s.kits;
    for(const [x,top,len] of s.hangers)spider(s,e,'colgada',x,top+26,'lurk',{home:x,top,len,climb:0,grounded:false});
    // Capullos y nidadas reciben los golpes como cualquier objeto rompible del escenario.
    e.streetTargets=[...s.cocoons.filter(o=>o.state==='shut').map(o=>({key:'capullo-'+o.id,breakable:true,hp:2,x:o.x-15,y:o.y-56,w:30,thickness:56,impact(shot,amount=1){if(this.hp<=0||shot?.enemy)return;this.hp=Math.max(0,this.hp-amount);o.sway=1;if(this.hp<=0)release(s,o);}})),
      ...s.eggs.filter(o=>o.state==='shut').map(o=>({key:'nidada-'+o.id,breakable:true,hp:2,x:o.x-24,y:o.y-32,w:48,thickness:32,impact(shot,amount=1){if(this.hp<=0||shot?.enemy)return;this.hp=Math.max(0,this.hp-amount);o.hurt=.2;if(this.hp<=0&&o.state!=='open'){o.state='open';o.age=0;o.broken=true;splat(s,o.x,o.y-14,10);sound(s,'splash',o.x,.4);}}}))];
    return s;
  }

  const say=(s,type,data)=>s.events.push({type,...data});
  const sound=(s,name,x,gain=.6)=>say(s,'sound',{name,x,gain});
  function splat(s,x,y,n,kind='silk'){for(let i=0;i<n;i++)s.parts.push({kind,x,y,vx:(s.random()-.5)*260,vy:-60-s.random()*200,turn:s.random()*6,spin:(s.random()-.5)*10,life:.7+s.random()*.8});}
  function release(s,o){
    o.state='open';o.age=0;splat(s,o.x,o.y-34,12);s.saved.push(o.id);
    s.workers.push({id:o.id,x:o.x,y:o.y,vy:0,state:'fall',age:0,facing:-1,stride:0,alpha:1});
    sound(s,'steelTear',o.x,.2);say(s,'rescue',{id:o.id,n:s.saved.length,total:COCOONS.length,x:o.x,y:o.y-70});
  }
  function spider(s,e,kind,x,y,state,extra={}){
    const k=KINDS[kind],n=N.createSoldier({x,y,facing:-1,kind,scriptedAI:true,active:true,w:k.w,h:k.h},'nido-'+(++s.serial));
    n.hp=n.maxHp=Math.max(1,Math.round(k.hp*s.health));
    Object.assign(n,{state,age:0,wait:.5+s.random()*.8,speed:k.speed*(.9+s.random()*.25),stride:s.random()*60,top:y,grounded:false,alert:true},extra);
    e.enemies.push(n);return n;
  }
  const alive=e=>e.enemies.filter(n=>KINDS[n.kind]&&n.hp>0);

  // ── Camino hasta la guarida ──
  // Ninguna cae encima de otra: cada una espera a que su sitio, en el suelo y en el hilo, esté libre.
  const LANES=[0,-68,68,-132,132];
  function lane(s,e,x,w){return LANES.map(d=>x+d).find(at=>!(s.ball.state==='hung'&&Math.abs(at-s.ball.x)<s.ball.r+36)&&!alive(e).some(o=>o.kind!=='colgada'&&Math.abs(o.x-at)<(o.w+w)*.85));}
  function vents(s,e,p,dt){
    for(const v of s.vents){
      v.age+=dt;
      if(v.state==='shut'&&v.crew&&Math.abs(p.x-v.x)<250&&p.y>v.y&&p.y-v.y<420){v.state='rattle';v.age=0;sound(s,v.grate?'steelTear':'coverHit',v.x,.22);}
      else if(v.state==='rattle'&&v.age>.75){v.state='open';v.age=0;v.next=0;v.gap=.12;if(v.grate)s.parts.push({kind:'grate',x:v.x,y:v.y,vx:(s.random()-.5)*60,vy:0,turn:0,spin:(s.random()-.5)*7,life:9});}
      else if(v.state==='open'&&v.next<v.crew.length&&v.age>v.gap){
        const kind=v.crew[v.next]==='t'?'tejedora':'arana',x=lane(s,e,v.x,KINDS[kind].w);if(x===undefined)continue;
        const top=Math.round(ceilAt(x));spider(s,e,kind,x,top+2,'emerge',{top:top-4,facing:p.x<x?-1:1});v.next++;v.gap=v.age+.6;sound(s,'bat',x,.3);
      }
    }
  }
  const under=(s,x,y)=>s.plats.filter(q=>!q.roof&&x>=q.x&&x<=q.x+q.w&&surface(q,x)>=y-2).sort((a,b)=>surface(a,x)-surface(b,x))[0]||s.plats[x<WELL.x0?0:1];
  function falling(s,n,dt){
    n.deadAge=(n.deadAge||0)+dt;n.death=n.deadAge>1.5?0:1;
    if(!n.grounded){n.vy=(n.vy||0)+900*dt;const f=under(s,n.x,n.y);n.y+=n.vy*dt;if(n.y>=surface(f,n.x)){n.y=surface(f,n.x);n.grounded=true;}}
  }
  // La que cuelga: se descuelga, se balancea, abre las patas y dispara. Un tiro la hace trepar un momento.
  function dangle(s,e,n,p,dt){
    n.hit=Math.max(0,n.hit-dt);
    if(n.hp<=0){if(!n.cut){n.cut=true;n.vy=0;}falling(s,n,dt);return;}
    if(n.frozen>0){n.frozen=Math.max(0,n.frozen-dt);return;}
    n.age+=dt;n.wait-=dt;const dx=p.x-n.x,near=Math.abs(dx)<330&&p.y>n.top&&p.y-n.top<430&&!(p.cloak>0),low=n.top+n.len,go=state=>{n.state=state;n.age=0;};
    if(Math.abs(dx)>8)n.facing=Math.sign(dx);
    if(n.hp<(n.taken??n.hp)&&n.state!=='climb'&&n.state!=='lurk')go('climb');n.taken=n.hp;
    n.x=n.home+Math.sin(s.time*1.3+n.home)*9*clamp((n.y-n.top)/n.len,0,1);
    switch(n.state){
      case 'lurk':n.y=n.top+26;if(near&&n.wait<=0){go('drop');n.from=n.y;sound(s,'bat',n.x,.25);}break;
      case 'drop':n.y=n.from+(low-n.from)*smooth(n.age/.7);if(n.age>.7){go('hang');n.wait=.35;}break;
      case 'hang':n.y=low+Math.sin(n.age*2.2)*5;if(near&&n.wait<=0)go('aim');else if(!near&&n.age>4){go('climb');}break;
      case 'aim':n.y=low+Math.sin(n.age*2.2)*2;if(!near)go('hang');else if(n.age>.7){spit(s,p,n.x+n.facing*14,n.y-14);go('spit');}break;
      case 'spit':n.y=low-5*Math.sin(Math.min(1,n.age/.3)*Math.PI);if(n.age>.3){go('hang');n.wait=1.5+s.random()*.9;}break;
      case 'climb':n.y=Math.max(n.top+26,n.y-330*dt);if(n.y<=n.top+26&&n.age>.9){go('lurk');n.wait=.25;}break;
    }
  }
  function spit(s,p,x,y){
    const d=Math.hypot(p.x-x,p.y-24-y),t=clamp(d/290,.45,1.15);
    s.globs.push({kind:'web',x,y,vx:(p.x-x)/t,vy:(p.y-24-y)/t-.5*300*t,g:300,r:7,age:0});sound(s,'crossbow',x,.28);
  }
  function crawl(s,e,n,p,dt){
    if(n.kind==='colgada')return dangle(s,e,n,p,dt);
    n.hit=Math.max(0,n.hit-dt);
    if(n.hp<=0){falling(s,n,dt);return;}
    if(n.frozen>0){n.frozen=Math.max(0,n.frozen-dt);return;}
    if(n.sticky>0)dt*=.45;
    n.age+=dt;n.wait-=dt;
    const dx=p.x-n.x,dir=Math.sign(dx)||1,far=Math.abs(dx),away=Math.abs(p.y-n.y)>330,hidden=p.cloak>0||away||s.sealed&&n.x<LEFT;
    const go=state=>{n.state=state;n.age=0;};
    // Con la tela echada, las que quedaron fuera ya no la cruzan ni escupen a través.
    if(hidden&&(n.state==='aim'||n.state==='crouch'))go('run');
    // Asoma por el hueco boca abajo, se coge al borde, se da la vuelta y baja por su hilo.
    if(n.state==='emerge'){n.facing=dir;n.y=n.top-26+28*smooth(n.age/.42)+(n.age>.42?22*smooth((n.age-.42)/.18):0);if(n.age>.6)go('thread');return;}
    if(n.state==='thread'){const y=surface(under(s,n.x,n.y),n.x);n.y=Math.min(y,n.y+(150+n.age*120)*dt);n.facing=dir;if(n.y>=y){n.grounded=true;go('run');}return;}
    if(n.state==='jump'||n.state==='thrown'){
      const oldY=n.y;n.vy+=900*dt;n.x+=n.vx*dt;n.y+=n.vy*dt;
      if(n.vy>0){const f=s.plats.find(q=>!q.roof&&n.x>=q.x-6&&n.x<=q.x+q.w+6&&oldY<=surface(q,n.x)+4&&n.y>=surface(q,n.x));if(f){n.y=surface(f,n.x);n.vy=0;n.grounded=true;n.wait=.55+s.random()*.6;go('run');}}
    }else if(n.state==='crouch'){
      n.facing=dir;
      if(n.age>.34){
        const lift=p.y<n.y-50?clamp(Math.sqrt(2*900*(n.y-p.y+34)),260,620):270;
        n.vy=-lift;n.vx=clamp(dx/Math.max(.45,lift*2/900),-260,260);n.grounded=false;go('jump');
      }
    }else if(n.state==='aim'){
      n.facing=dir;
      if(n.age>.55){spit(s,p,n.x+n.facing*20,n.y-24);n.wait=1.9+s.random();go('run');}
    }else{
      const floor=s.plats.find(q=>!q.roof&&n.x>=q.x-8&&n.x<=q.x+q.w+8&&Math.abs(surface(q,n.x)-n.y)<6);
      if(!floor){n.grounded=false;n.vx=n.facing*60;n.vy=0;go('jump');return;}
      let move=hidden?0:dir;
      if(n.kind==='tejedora'&&far<170&&Math.abs(p.y-n.y)<120)move=-dir;
      if(n.kind==='arana'&&far<14)move=0;
      // Entre ellas se dejan sitio: nunca forman un bulto.
      let push=0;
      for(const o of e.enemies)if(o!==n&&KINDS[o.kind]&&o.kind!=='colgada'&&o.hp>0&&o.grounded&&Math.abs(o.y-n.y)<34){
        const gap=(o.w+n.w)*.78-Math.abs(o.x-n.x);if(gap<=0)continue;const side=Math.sign(n.x-o.x)||(n.id<o.id?-1:1);push+=side*Math.min(120,gap*9);if(side*move<0&&far>40)move*=.25;
      }
      n.facing=dir;n.vx=move*n.speed*tune('enemies.speed',1);const oldX=n.x;n.x+=(n.vx+clamp(push,-150,150))*dt;n.stride+=Math.abs(n.vx)*dt;
      if(n.x>=floor.x&&n.x<=floor.x+floor.w)n.y=surface(floor,n.x);else if(floor.id===0&&!away)n.x=oldX;
      if(!hidden&&n.wait<=0){
        if(n.kind==='tejedora'?far<330:far<150||p.y<n.y-60&&far<230)go(n.kind==='tejedora'?'aim':'crouch');
      }
    }
    // Cada una se queda en su galería: ni atraviesa la pared del pozo ni la tela de la guarida.
    const left=n.y>WELL.mouth+30?s.sealed&&n.x>LEFT-20?LEFT+20:WELL.x0+20:30,right=n.y<1700&&n.x>WELL.x0?WELL.x1-20:s.sealed&&n.x<LEFT-20?SPLIT-50:RIGHT-20;
    n.x=clamp(n.x,left,right);
  }
  // La bola de seda: cuelga sobre el primer rellano, se suelta cuando el cazador lo deja atrás y rueda túnel abajo
  // hasta reventar la red que tapa el pozo. Corriendo no alcanza; también se puede saltar.
  function roll(s,e,p,dt){
    const b=s.ball;if(b.state==='done')return;b.age+=dt;
    const go=state=>{b.state=state;b.age=0;};
    if(b.state==='hung'){if(p.x>BALL.trigger&&p.x<WELL.x0&&p.grounded){go('crack');sound(s,'steelTear',b.x,.5);}return;}
    if(b.state==='crack'){s.quake=Math.max(s.quake,.08);if(b.age>.75){go('drop');b.vy=0;}return;}
    const floor=floorAt(b.x)-b.r;
    if(b.state==='drop'){b.vy+=1100*dt;b.y+=b.vy*dt;if(b.y>=floor){b.y=floor;b.vy=0;b.v=60;go('roll');s.quake=.4;sound(s,'titanBlast',b.x,.5);splat(s,b.x,b.y+b.r,8,'dust');}}
    else if(b.state==='roll'){
      b.v=Math.min(BALL.speed,b.v+190*dt);b.x+=b.v*dt;b.y=floorAt(b.x)-b.r;b.turn+=b.v*dt/b.r;s.quake=Math.max(s.quake,.07);
      if((b.dust=(b.dust||0)-dt)<=0){b.dust=.09;splat(s,b.x-b.r*.6,b.y+b.r,1,'dust');}
      if((b.noise=(b.noise||0)-dt)<=0){b.noise=.42;sound(s,'coverHit',b.x,.34);}
      if(b.x>=WELL.x0){b.x=WELL.x0+1;b.y=WELL.mouth-b.r;go('fall');b.vy=40;}
    }else if(b.state==='fall'){
      b.vy+=1000*dt;b.y+=b.vy*dt;b.v*=1-.9*dt;b.x=Math.min(b.x+b.v*dt,WELL.x1-b.r);b.turn+=dt*5;
      for(const q of s.all)if(q.silk&&!(q.torn>0)&&b.x+b.r>q.x&&b.x-b.r<q.x+q.w&&b.y+b.r>q.y&&b.y-b.r<q.y+20)tear(s,q,q.cover?Infinity:4.5);
      if(b.y>=WELL.bottom-b.r){b.y=WELL.bottom-b.r;go('done');b.burst=true;s.quake=.6;sound(s,'titanBlast',b.x,.6);splat(s,b.x,b.y,34);s.pools.push({kind:'web',x:b.x,y:WELL.bottom,w:110,age:0,life:6});return;}
    }
    // Se lleva por delante lo que pilla, también a las arañas.
    for(const n of alive(e))if(n.grounded&&Math.hypot(n.x-b.x,n.y-14-b.y)<b.r+12){n.hp=0;n.hit=.2;sound(s,'splash',n.x,.3);}
    const body=E.bodyBox(p),nx=clamp(b.x,body.x,body.x+body.w),ny=clamp(b.y,body.y,body.y+body.h);
    if(Math.hypot(nx-b.x,ny-b.y)<b.r-6)E.hurtPlayer(e,p,b.x,false,Dano.foe.silkBall);
  }
  function tear(s,q,time){
    q.torn=time;q.hold=0;refresh(s);sound(s,'steelTear',q.x+q.w/2,q.cover?.6:.25);
    for(let i=0;i<(q.cover?26:9);i++)s.parts.push({kind:'silk',x:q.x+s.random()*q.w,y:q.y,vx:(s.random()-.5)*90,vy:-s.random()*70,turn:s.random()*6,spin:(s.random()-.5)*8,life:.8+s.random()});
  }
  function nets(s,p,dt){
    let changed=false;
    for(const q of s.all)if(q.silk){
      if(q.torn>0){q.torn-=dt;if(!(q.torn>0)){if(Math.abs(p.x-q.x-q.w/2)<q.w/2+20&&Math.abs(p.y-q.y)<60)q.torn=.3;else changed=true;}continue;}
      const on=p.grounded&&p.ground===q;if(on)p.fallDamage=0;
      q.hold=clamp((q.hold||0)+(on?dt:-dt*.8),0,2);
      if(on&&!q.cover&&q.hold>1.6)tear(s,q,4.5);
    }
    if(changed)refresh(s);
    // Al fondo del pozo hay un colchón de seda: nadie se rompe nada por saltar.
    if(p.grounded&&p.x>WELL.x0&&p.x<WELL.x1&&p.y>1300)p.fallDamage=0;
  }
  function nursery(s,e,p,dt){
    for(const o of s.eggs){
      o.age+=dt;o.hurt=Math.max(0,(o.hurt||0)-dt);
      if(o.state==='shut'&&Math.abs(p.x-o.x)<135&&Math.abs(p.y-o.y)<130&&!(p.cloak>0)){o.state='shake';o.age=0;sound(s,'bat',o.x,.3);}
      else if(o.state==='shake'&&o.age>.95){
        o.state='open';o.age=0;splat(s,o.x,o.y-14,10);sound(s,'splash',o.x,.4);const t=e.streetTargets?.find(t=>t.key==='nidada-'+o.id);if(t)t.hp=0;
        for(const d of [-1,1])spider(s,e,'arana',o.x+d*14,o.y-26,'thrown',{vx:d*110,vy:-230,facing:d,wait:.8});
      }
    }
    // Quien sigue envuelto se revuelve a tirones, y con más ganas cuando oye al cazador cerca: así se nota que está vivo.
    for(const o of s.cocoons){o.age+=dt;o.sway=Math.max(0,o.sway-dt*1.6);if(o.state!=='shut')continue;const near=Math.abs(p.x-o.x)<430&&Math.abs(p.y-o.y)<260,every=near?1.5:2.8,t=(s.time+o.id*.9)%every,want=t<.85?Math.sin(t/.85*Math.PI)*(near?1:.55):0;o.kick=(o.kick||0)+(want-(o.kick||0))*Math.min(1,dt*14);}
    for(const w of s.workers){
      w.age+=dt;const floor=floorAt(w.x);
      if(w.state==='fall'){w.vy+=900*dt;w.y=Math.min(floor,w.y+w.vy*dt);if(w.y>=floor){w.state='thanks';w.age=0;w.facing=p.x<w.x?-1:1;}}
      else if(w.state==='thanks'){if(w.age>1.5){w.state='run';w.age=0;w.facing=-1;}}
      else{w.x-=150*dt;w.stride+=150*dt;w.y=floorAt(Math.max(w.x,WELL.x0));if(w.x<WELL.x0+110)w.alpha-=dt*2.4;}
    }
    s.workers=s.workers.filter(w=>w.alpha>0);
    if(s.stage==='door'&&p.grounded&&p.x>WELL.x0&&p.y>WELL.bottom-4&&p.x<3300){s.stage='cave';say(s,'checkpoint',{});}
  }

  // ── La Viuda ──
  const area=(p,x0,x1,top)=>p.x+10>Math.min(x0,x1)&&p.x-10<Math.max(x0,x1)&&p.y>top;
  function hurt(s,e,p,x,amount){return E.hurtPlayer(e,p,x,false,amount);}
  function shock(s,x,reach=520){for(const d of [-1,1])s.waves.push({x:x+d*70,dir:d,age:0,left:reach});s.quake=Math.max(s.quake,.32);sound(s,'titanBlast',x,.5);}
  function lob(s,q,p,kind,x,t,spread=0){
    const sx=q.x-q.facing*44,sy=q.y-150;
    s.globs.push({kind,x:sx,y:sy,vx:(x+spread-sx)/t,vy:(p.y-20-sy)/t-.5*620*t,g:620,r:kind==='web'?10:8,age:0});
  }
  function brood(s,e,q){
    // Los huevos salen a los dos lados y se abren al tocar el suelo.
    const room=6-alive(e).filter(n=>n.x>LEFT).length;if(room<=0)return 0;
    const n=Math.min(room,4);
    for(let i=0;i<n;i++){const d=i%2?1:-1,x=q.x-q.facing*40;spider(s,e,'arana',x,q.y-120,'thrown',{vx:d*(150+45*i),vy:-300-s.random()*60,facing:d,wait:1.1});}
    sound(s,'splash',q.x,.5);return n;
  }
  function choose(s,q,p){
    const list=ATTACKS[q.stage].filter(a=>a!==q.last),near=Math.abs(p.x-q.x)<215&&p.y>FLOOR-90;
    const pick=q.stage===1&&near&&q.last!=='stab'&&s.random()<.6?'stab':list[Math.floor(s.random()*list.length)%list.length];
    q.last=pick;q.count=0;q.state={stab:'stabTell',web:'webTell',leap:'leapTell',plunge:'climb',venom:'venomTell',charge:'chargeTell'}[pick];q.age=0;q.fired=0;q.struck=false;
    if(pick!=='plunge')q.facing=p.x<q.x?-1:1;
    if(pick==='charge'){q.facing=p.x<q.x?-1:1;sound(s,'zombieRoar',q.x,.45);}
    if(pick==='climb'||pick==='plunge')sound(s,'bat',q.x,.4);
  }
  function rest(q,time){q.state='walk';q.age=0;q.rest=time;}
  function matriarch(s,e,p,dt){
    const q=s.queen;q.hit=Math.max(0,q.hit-dt);
    if(q.state==='dead'){q.age+=dt;return;}
    if(q.state==='hang'){
      q.age+=dt;q.hp=q.maxHp;q.taken=q.hp;
      if(p.x>WAKE&&p.grounded){s.sealed=true;s.stage='lair';q.state='arrive';q.age=0;q.fromY=q.y;q.facing=p.x<q.x?-1:1;sound(s,'steelTear',q.x,.4);say(s,'checkpoint',{});}
      return;
    }
    // Aturdida tras estrellarse: el castigo cuenta una vez y media.
    if(q.hp<q.taken&&q.state==='stun'&&q.hp>0)q.hp=Math.max(0,q.hp-(q.taken-q.hp)*.5);
    q.taken=q.hp;
    if(q.hp<=0){
      Object.assign(q,{state:'dying',age:0,active:false,death:9});for(const n of alive(e)){n.hp=0;n.hit=.2;}
      s.globs.length=0;s.waves.length=0;q.y=Math.min(q.y,FLOOR);q.state='dead';q.vy=0;s.quake=.5;sound(s,'wolfDeath',q.x,.8);say(s,'defeat',{x:q.x,y:q.y-120});return;
    }
    if(q.frozen>0){q.frozen=Math.max(0,q.frozen-dt);return;}
    const pace=tune('bosses.speed',1)*(q.sticky>0?.7:1);
    dt*=pace;q.age+=dt;
    const dx=p.x-q.x,dir=dx<0?-1:1,far=Math.abs(dx),lo=LEFT+112,hi=RIGHT-112,go=state=>{q.state=state;q.age=0;};
    const steer=v=>{q.x=clamp(q.x+v*dt,lo,hi);q.stride+=Math.abs(v)*dt;};
    // Con media vida se abre: pierde dos patas y estrena sus otros tres ataques.
    if(q.stage===1&&q.hp<=q.maxHp/2&&['walk','stabRest','webRest','landed'].includes(q.state)){
      q.stage=2;go('break');s.quake=.6;sound(s,'steelTear',q.x,.6);say(s,'phase',{});
      for(const [side,z] of [[-1,-40],[1,26]])s.parts.push({kind:'leg',x:q.x+z,y:q.y-86,vx:side*(120+s.random()*60),vy:-240,turn:0,spin:side*6,life:30});
      return;
    }
    switch(q.state){
      case 'arrive':{const u=smooth(q.age/1.5);q.y=q.fromY+(FLOOR-q.fromY)*u;q.facing=dir;if(q.age>=1.5){q.y=FLOOR;q.grounded=true;go('roar');shock(s,q.x,0);}break;}
      case 'roar':if(!q.active){q.active=true;sound(s,'blackRoar',q.x,.75);say(s,'intro',{});}if(q.age>1.2)rest(q,.35);break;
      case 'break':if(q.age>.5&&!q.fired){q.fired=1;sound(s,'blackRoar',q.x,.8);}if(q.age>1.1&&q.fired===1){q.fired=2;brood(s,e,q);}if(q.age>1.9){q.brood=8;rest(q,.3);}break;
      case 'walk':
        if(q.stage===2&&(q.brood-=dt)<=0&&alive(e).filter(n=>n.x>LEFT).length<4){q.brood=10;go('spawn');q.fired=0;break;}
        q.facing=dir;if(far>150)steer(dir*(q.stage===2?150:112));
        if(q.age>(q.rest||.4)+(far>330&&q.stage===1?.5:0)&&!(p.cloak>0))choose(s,q,p);
        break;
      case 'spawn':if(q.age>.55&&!q.fired){q.fired=1;brood(s,e,q);}if(q.age>1)rest(q,.25);break;
      // 1 · Lanzada: alza las dos patas delanteras y las clava dos veces.
      case 'stabTell':q.facing=q.age<.3?dir:q.facing;if(q.age>(q.count?.38:.62)){go('stab');q.struck=false;q.lungeFrom=q.x;sound(s,'claw',q.x,.6);}break;
      case 'stab':
        if(q.age<.1)steer(q.facing*420);
        if(q.age>.05&&q.age<.24&&!q.struck&&area(p,q.x+q.facing*30,q.x+q.facing*200,FLOOR-78)&&p.y<=FLOOR+4){q.struck=true;hurt(s,e,p,q.x,Dano.foe.widowStab);}
        if(q.age>.12&&!q.fired){q.fired=1;for(const d of [96,150])s.parts.push({kind:'burst',x:q.x+q.facing*d,y:FLOOR,vx:0,vy:0,turn:0,spin:0,life:.5,rest:true});s.quake=Math.max(s.quake,.16);}
        if(q.age>.4){q.fired=0;if(!q.count){q.count=1;go('stabTell');}else go('stabRest');}break;
      case 'stabRest':if(q.age>.75)rest(q,.3);break;
      // 2 · Red: alza el abdomen y lanza tres madejas, cada una donde está el cazador en ese instante.
      case 'webTell':q.facing=dir;if(q.age>.6)go('web');break;
      case 'web':while(q.fired<3&&q.age>q.fired*.24){lob(s,q,p,'web',p.x+(p.vx||0)*.35,.72);q.fired++;sound(s,'crossbow',q.x,.35);}if(q.age>.8)go('webRest');break;
      case 'webRest':if(q.age>.5)rest(q,.25);break;
      // 3 · Salto: cae donde estaba el cazador al despegar y levanta el suelo a los dos lados.
      case 'leapTell':q.facing=dir;if(q.age>.55){q.fromX=q.x;q.targetX=clamp(p.x,lo,hi);go('leap');q.struck=false;sound(s,'jump',q.x,.6);}break;
      case 'leap':{const u=q.age/.8;q.grounded=false;q.x=q.fromX+(q.targetX-q.fromX)*Math.min(1,u);q.y=FLOOR-4*215*u*(1-u);
        if(u>=1){q.y=FLOOR;q.grounded=true;go('landed');shock(s,q.x);if(area(p,q.x-105,q.x+105,FLOOR-70))hurt(s,e,p,q.x,Dano.foe.widowLeap);}break;}
      case 'landed':if(q.age>.85)rest(q,.25);break;
      // 4 · Desplome: sube por su hilo, su sombra sigue al cazador y cae tres veces.
      case 'climb':q.grounded=false;q.y=FLOOR-(FLOOR+30)*smooth(q.age/.75);if(q.age>.75){go('above');q.targetX=clamp(p.x,lo,hi);}break;
      case 'above':{const lock=q.count?.72:1.05;if(q.age<lock)q.targetX+=clamp(clamp(p.x,lo,hi)-q.targetX,-430*dt,430*dt);q.x=q.targetX;q.y=-10;if(q.age>lock+.52)go('fall');break;}
      case 'fall':{const u=q.age/.26;q.y=-10+(FLOOR+10)*Math.min(1,u*u);if(u>=1){q.y=FLOOR;q.grounded=true;q.count++;go('crash');shock(s,q.x,360);if(area(p,q.x-100,q.x+100,FLOOR-108))hurt(s,e,p,q.x,Dano.foe.widowFall);}break;}
      case 'crash':if(q.age>(q.count<3?.5:1.35)){if(q.count<3)go('climb');else rest(q,.25);}break;
      // 5 · Veneno: una andanada que barre la sala y deja charcos.
      case 'venomTell':q.facing=dir;if(q.age>.65)go('venom');break;
      case 'venom':while(q.fired<7&&q.age>q.fired*.12){const x=q.x+q.facing*(130+q.fired*92);if(x>LEFT+10&&x<RIGHT-10)lob(s,q,{y:FLOOR},'venom',x,.78);else lob(s,q,{y:FLOOR},'venom',q.x-q.facing*(120+(q.fired-3)*70),.78);q.fired++;sound(s,'plasma',q.x,.3);}if(q.age>1.15)go('venomRest');break;
      case 'venomRest':if(q.age>.75)rest(q,.25);break;
      // 6 · Embestida: cruza la sala; subido a un andamio no alcanza, y contra el muro queda aturdida.
      case 'chargeTell':if(q.age<.35)q.facing=dir;if(q.age>.8){go('charge');q.struck=false;}break;
      case 'charge':{const v=Math.min(1,q.age/.25)*520;steer(q.facing*v);
        if(!q.struck&&area(p,q.x-92,q.x+92,FLOOR-104)){q.struck=true;hurt(s,e,p,q.x-q.facing*40,Dano.foe.widowCharge);}
        if(q.x<=lo+1||q.x>=hi-1){go('stun');s.quake=.55;sound(s,'titanBlast',q.x,.6);for(let i=0;i<5;i++)s.parts.push({kind:'brick',x:q.x+q.facing*105,y:HIGH+140+i*50,vx:-q.facing*(40+s.random()*120),vy:-60*s.random(),turn:0,spin:5*s.random(),life:3});}break;}
      case 'stun':if(q.age>1.9)rest(q,.3);break;
    }
    if(!['climb','above','fall','stun','arrive','leap','charge'].includes(q.state)&&Math.abs(p.x-q.x)<62&&p.y>q.y-96&&p.y-(p.h||46)<q.y)hurt(s,e,p,q.x,Dano.foe.widowTouch);
  }

  function hazards(s,e,p,dt){
    for(const g of s.globs){
      const oldY=g.y;g.age+=dt;g.vy+=g.g*dt;g.x+=g.vx*dt;g.y+=g.vy*dt;
      const box=E.bodyBox(p);
      if(g.x>box.x-g.r&&g.x<box.x+box.w+g.r&&g.y>box.y-g.r&&g.y<box.y+box.h+g.r&&!(p.cloak>0)){g.dead=true;if(E.hurtPlayer(e,p,g.x-g.vx*.05,true,g.kind==='web'?Dano.foe.web:Dano.foe.spit)&&g.kind==='web')s.stuck=1.5;continue;}
      const f=s.plats.find(q=>!q.roof&&g.x>=q.x&&g.x<=q.x+q.w&&oldY<=surface(q,g.x)+3&&g.y>=surface(q,g.x)&&(g.vy>0||q.terrain));
      if(f){g.dead=true;s.pools.push({kind:g.kind,x:clamp(g.x,f.x+16,f.x+f.w-16),y:surface(f,clamp(g.x,f.x+16,f.x+f.w-16)),w:g.kind==='web'?64:58,age:0,life:g.kind==='web'?5:3.4});if(s.pools.length>16)s.pools.shift();sound(s,'splash',g.x,.18);}
      if(g.x<20||g.x>WORLD.width-20||g.age>4||g.y<ceilAt(g.x,!!s.hatch))g.dead=true;
    }
    s.globs=s.globs.filter(g=>!g.dead);
    for(const w of s.waves){w.age+=dt;w.x+=w.dir*330*dt;w.left-=330*dt;if(!w.hit&&Math.abs(w.x-p.x)<20&&p.y>FLOOR-20&&!p.burrow){w.hit=true;hurt(s,e,p,w.x-w.dir*10,Dano.foe.widowWave);}}
    s.waves=s.waves.filter(w=>w.left>0&&w.x>LEFT&&w.x<RIGHT);
    s.stuck=Math.max(0,(s.stuck||0)-dt);
    for(const o of s.pools){o.age+=dt;const on=p.grounded&&Math.abs(p.y-o.y)<16&&Math.abs(p.x-o.x)<o.w/2+4;if(on&&o.kind==='web')s.stuck=Math.max(s.stuck,.12);if(on&&o.kind==='venom'&&o.age>.15)E.hurtPlayer(e,p,o.x,false,Dano.foe.touch);}
    s.pools=s.pools.filter(o=>o.age<o.life);
    for(const o of s.parts){o.life-=dt;if(o.rest)continue;o.vy+=900*dt;o.x+=o.vx*dt;o.y+=o.vy*dt;o.turn+=o.spin*dt;const floor=o.x>LEFT?FLOOR:surface(under(s,o.x,o.y-20),o.x);if(o.y>=floor){o.y=floor;if(Math.abs(o.vy)>160){o.vy*=-.3;o.vx*=.5;if(o.kind==='grate')sound(s,'coverHit',o.x,.3);}else o.rest=true;}}
    s.parts=s.parts.filter(o=>o.life>0);
  }
  // Una madeja o un charco de seda frenan las piernas; nunca detienen del todo.
  const slow=s=>s?.stuck>0?.5:1;
  const slope=(p,at=p.x)=>p.ground?.terrain?(surface(p.ground,at+8)-surface(p.ground,at-8))/16:0;
  /** En la rampa el cañón sigue la pendiente: apuntar al frente es apuntar túnel abajo o túnel arriba. */
  function level(p,input){
    if(input.aimVector||input.up||input.aimUp||input.aimDown||input.diagonalUp||input.diagonalDown||input.down||!p.grounded)return input;
    const k=slope(p);if(Math.abs(k)<.04)return input;
    const dir=input.aimRight?1:input.aimLeft?-1:input.right&&!input.left?1:input.left&&!input.right?-1:p.facing||1;
    return{...input,aimVector:{x:dir,y:k*dir}};
  }

  /** Techos, paredes y la tela que cierra la guarida. */
  function confine(s,p){
    const h=p.h||46,half=(p.w||24)/2;
    if(s.sealed&&p.x<LEFT+half){p.x=LEFT+half;p.vx=Math.max(0,p.vx);}
    for(const w of WALLS){
      if(p.y<=w.y0||p.y-h>=w.y1-1||Math.abs(p.x-w.x)>=half)continue;
      p.x=w.x+w.side*half;if(p.vx*w.side<0)p.vx=0;
    }
    if(p.x>RIGHT-half){p.x=RIGHT-half;p.vx=Math.min(0,p.vx);}
    if(p.x<34){p.x=34;p.vx=Math.max(0,p.vx);}
    const top=ceilAt(p.x,!!s.hatch);if(p.y-h<top&&!p.rope){p.y=top+h;p.vy=Math.max(0,p.vy||0);}
  }
  /** Sigue solo al cazador, nunca hacia dónde mira o apunta; en la rampa acompaña la pendiente, se centra en los tramos verticales y en la guarida reparte el ancho entre los dos. */
  function camera(s,c,p,view,dt){
    const q=s.queen,h=view.height;let x=p.x-view.width/2;
    const well=p.x>WELL.x0-10&&p.x<WELL.x1&&p.y<WELL.bottom-60&&p.y>WELL.mouth-1,climb=!!s.hatch&&p.y<FLOOR-150;
    if(s.sealed&&!climb){
      const away=q.state==='above'||q.state==='dead'?p.x:q.x,half=view.width/2;
      x=clamp((p.x*1.25+away*.75)/2,p.x-half+70,p.x+half-70)-half;x=clamp(x,LEFT-46,Math.max(LEFT-46,WORLD.width-view.width));
    }
    if(climb)x=(SHAFT.x0+SHAFT.x1)/2-view.width/2;if(well)x=(WELL.x0+WELL.x1)/2-view.width/2+(p.x-(WELL.x0+WELL.x1)/2)*.35;
    // Bajo el túnel, a la izquierda del pozo, solo hay roca: no se enseña.
    if(p.x>=WELL.x0&&p.y>WELL.mouth+40&&!s.hatch)x=Math.max(x,WELL.x0-4);
    // En la chimenea manda ella: queda en el centro aunque se vea más allá del mundo.
    if(!climb)x=clamp(x,0,WORLD.width-view.width);
    // Al fondo del pozo solo cuenta el suelo de la cueva: el túnel que queda encima tiraba de la cámara hacia arriba.
    const side=d=>floorAt(clamp(p.x+d,p.x<WELL.x0?20:WELL.x0,p.x<WELL.x0?WELL.x0-4:RIGHT)),ahead=(side(-110)+side(110))/2;
    let y=climb?p.y-h*.62:well?p.y-h*.42:s.sealed||p.x>LEFT-60?FLOOR+Math.max(38,(s.foot||0)+12)-h:Math.min(ahead+Math.min(92,h*.24),p.y+h*.62)-h;
    if(!s.sealed&&!well)y=Math.min(y,p.y-h*.2);
    y=clamp(y,WORLD.top,Math.max(WORLD.top,WORLD.height-h));const k=1-Math.exp(-(s.sealed?5:7)*dt);
    c.x+=(x-c.x)*k;c.y+=(y-c.y)*k;return c;
  }
  // En plena pelea la munición del andamio alto se repone: se descuelga otra caja del techo.
  function resupply(s,dt){
    const item=s.supply[3];if(!s.sealed||s.queen.state==='dead')return;
    if(item.taken){item.away=(item.away||0)+dt;if(item.away>16){Object.assign(item,{taken:false,away:0,y:HIGH-6,vy:0});}}
    else if(item.y<2000){item.vy=(item.vy||0)+700*dt;item.y=Math.min(2000,item.y+item.vy*dt);}
  }
  // ── La huida ──
  // Con el lanzador en la mano se viene abajo el techo: hay que subir por la chimenea antes de que llegue la camada.
  function escape(s,e,p,dt){
    const out=()=>p.grounded&&p.y<=SHAFT.exit+1&&p.x>SHAFT.x0&&p.x<SHAFT.x1;
    if(s.cleared){if(!s.done&&out()){s.done=true;say(s,'leave',{});}return;}
    if(!s.prize?.taken||s.done)return;const t=s.prize.age;
    if(!s.hatch&&t>1.5){
      s.hatch={age:0};s.all.push(...beams());refresh(s);s.quake=.9;sound(s,'titanBlast',5125,.8);sound(s,'steelTear',5125,.5);
      for(let i=0;i<30;i++)s.parts.push({kind:'brick',x:SHAFT.x0+20+s.random()*290,y:HIGH-s.random()*60,vx:(s.random()-.5)*80,vy:s.random()*90,turn:s.random()*6,spin:(s.random()-.5)*9,life:3+s.random()*2});
      say(s,'escape',{});s.rocks=1.4;
    }
    if(!s.hatch)return;s.hatch.age+=dt;
    if(!s.swarm&&s.hatch.age>5){s.swarm={y:FLOOR+50,age:0};sound(s,'zombieRoar',p.x,.35);}
    if(s.swarm){
      // Aprieta cuando se le deja mucha ventaja y afloja cuando ya está encima.
      s.swarm.age+=dt;const gap=s.swarm.y-p.y;s.swarm.y=Math.max(SHAFT.exit+40,s.swarm.y-(gap>420?78:gap>200?50:34)*dt);
      if(p.y>s.swarm.y-8)E.hurtPlayer(e,p,p.x-p.facing*10,false,Dano.foe.spider);
    }
    // Cascotes: la roca se suelta de la pared a la vista, tiembla y deja caer polvo por donde va a pasar, y su sombra
    // crece en la viga donde se va a estrellar. Entonces cae.
    s.rocks-=dt;if(s.rocks<=0&&p.y>SHAFT.exit+190&&p.y<FLOOR-60){
      s.rocks=2+s.random()*.9;s.falls=s.falls||[];const x=clamp(p.x+(s.random()-.5)*50,SHAFT.x0+26,SHAFT.x1-26),land=under(s,x,p.y-6);
      s.falls.push({x,y:Math.max(SHAFT.top+24,p.y-190),land:surface(land,x),age:0,vy:0,turn:s.random()*6});sound(s,'coverHit',x,.4);}
    for(const o of s.falls||[]){
      o.age+=dt;if(o.broken)continue;
      if(o.age<ROCK_WARN){if(!o.crack&&o.age>ROCK_WARN*.6){o.crack=true;sound(s,'steelTear',o.x,.18);}continue;}
      o.vy+=900*dt;o.y+=o.vy*dt;o.turn+=dt*5;
      if(!o.hit&&Math.abs(o.x-p.x)<24&&o.y+14>p.y-(p.h||46)&&o.y-14<p.y){o.hit=true;E.hurtPlayer(e,p,o.x,false,Dano.foe.touch);}
      if(o.y+13>=o.land){o.broken=true;o.age=ROCK_WARN;s.quake=Math.max(s.quake,.16);sound(s,'coverHit',o.x,.5);for(let k=0;k<9;k++)s.parts.push({kind:k<4?'brick':'dust',x:o.x+(s.random()-.5)*20,y:o.land-6,vx:(s.random()-.5)*230,vy:-70-s.random()*150,turn:s.random()*6,spin:(s.random()-.5)*10,life:.5+s.random()*.6});}
    }
    s.falls=(s.falls||[]).filter(o=>!o.broken&&o.y<FLOOR&&o.age<6);
    if(out()){s.done=true;s.sealed=false;say(s,'leave',{});}
  }
  /** Quien cae durante la huida la empieza de nuevo, con la camada otra vez abajo. */
  function retry(s){s.swarm=null;s.falls=[];if(s.hatch)s.hatch.age=2;return s;}
  function update(s,e,p,dt){
    s.time+=dt;s.quake=Math.max(0,s.quake-dt);s.veil=clamp(s.veil+(s.sealed?dt*2.2:-dt*1.2),0,1);
    if(!e.dead)vents(s,e,p,dt);
    nets(s,p,dt);roll(s,e,p,dt);nursery(s,e,p,dt);
    matriarch(s,e,p,dt);
    for(const n of e.enemies)if(KINDS[n.kind])crawl(s,e,n,p,dt);
    e.enemies=e.enemies.filter(n=>n===s.queen||n.hp>0||n.death>0);
    hazards(s,e,p,dt);resupply(s,dt);
    const q=s.queen;
    if(q.state==='dead'){
      if(q.y<FLOOR){q.vy=(q.vy||0)+900*dt;q.y=Math.min(FLOOR,q.y+q.vy*dt);}
      if(!s.prize&&!s.cleared&&q.age>1.9){s.prize={x:q.x+(q.x>MIDDLE?-175:175),y:FLOOR-30,age:0,taken:false};sound(s,'heal',q.x,.4);}
    }
    if(s.prize){s.prize.age+=dt;if(!s.prize.taken&&s.prize.age>.7&&Math.abs(p.x-s.prize.x)<34&&p.y>FLOOR-90){s.prize.taken=true;s.prize.age=0;say(s,'prize',{});}}
    escape(s,e,p,dt);
    const out=s.events;s.events=[];return out;
  }
  /** Por dónde va: de 0 en la puerta a 1 ante la Viuda; de vuelta arriba, la altura ganada. */
  function progress(s,p){
    if(s.hatch)return clamp((FLOOR-p.y)/(FLOOR-SHAFT.exit),0,1);
    const well=clamp((p.y-WELL.mouth)/(WELL.bottom-WELL.mouth),0,1);
    return clamp(p.x<WELL.x0?p.x/WELL.x0*.45:.45+well*.2+Math.max(0,p.x-2900)/(LEFT+200-2900)*.35,0,1);
  }
  const bossView=s=>({unit:s.queen,name:'La Viuda'});
  const api={WORLD,DOOR,STARS,ENTRY,FLOOR,CEIL,HIGH,LEFT,RIGHT,WAKE,MIDDLE,TUNNEL,CAVE,VAULT,DOME,WELL,SHAFT,WALLS,SPAWN,LEDGES,RUNGS,LADDER,BRINK,ROCK_WARN,BEAMS,VENTS,HANGERS,COCOONS,EGGS,BALL,KINDS,QUEEN,ATTACKS,floorAt,ceilAt,platforms,open,atDoor,atExit,spawn,create,start,restock,retry,update,confine,camera,level,slope,slow,progress,alive,bossView};
  if(common)module.exports=api;else root.ArcadeNest=api;
})(typeof window!=='undefined'?window:globalThis);
