(function(root){
  'use strict';const Dano=typeof module!=='undefined'&&module.exports?require('./dano.js'):root.ArcadeDamage;
  // Nivel secreto de «La obra»: la puerta de la planta baja (solo se abre con las tres estrellas),
  // el pasillo de las rejillas y la guarida de la Viuda. Aquí viven las reglas; el dibujo está en
  // nido-renderer.js y game.js decide cuándo se entra y se sale.
  const common=typeof module!=='undefined'&&module.exports;
  const N=common?require('./enemies.js'):root.ArcadeEnemies,E=common?require('./encounter.js'):root.ArcadeEncounter;
  const tune=(id,fallback)=>root.ArcadeBalance?.get?.(id)??fallback;
  const FLOOR=620,CEIL=420,HIGH=162,SPLIT=2486,LEFT=2486,RIGHT=3512,WAKE=2585;
  const WORLD={top:120,width:3560,height:760,ground:FLOOR};
  // Puerta en la torre: en el vano iluminado, a la izquierda de la primera escalera.
  const DOOR={x:189,reach:27};
  const STARS=3;
  const LEDGES=[[2580,500,160],[2920,420,160],[3270,500,160]];
  // Rejillas del techo y lo que baja por cada una: a araña, t tejedora.
  const VENTS=[[360,'a'],[620,'aa'],[900,'t'],[1180,'aa'],[1440,'at'],[1700,'aaa'],[1960,'tt'],[2220,'aat']];
  const KINDS={arana:{w:54,h:32,hp:3,speed:128,lift:45},tejedora:{w:78,h:48,hp:7,speed:82,lift:62}};
  const QUEEN={hp:210,w:196,h:150,lift:190};
  // Fase 1 y fase 2: tres ataques cada una, siempre distintos.
  const ATTACKS={1:['stab','web','leap'],2:['plunge','venom','charge']};
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),smooth=u=>{u=clamp(u,0,1);return u*u*(3-2*u);};

  function platforms(){
    return[{id:0,x:0,y:FLOOR,w:WORLD.width,kind:'ground',floor:0,thickness:140,noBurrow:false},
      {id:1,x:0,y:280,w:SPLIT-6,kind:'ground',thickness:CEIL-280,roof:true,noBurrow:true},
      {id:2,x:SPLIT-6,y:60,w:WORLD.width,kind:'ground',thickness:HIGH-62,roof:true,noBurrow:true},
      ...LEDGES.map(([x,y,w],i)=>({id:3+i,x,y,w,kind:'ledge',floor:0,thickness:12}))];
  }
  const open=challenges=>!!challenges?.stars&&challenges.stars.filter(s=>s.taken).length>=STARS;
  const atDoor=(p,ground)=>Math.abs(p.x-DOOR.x)<DOOR.reach&&p.grounded&&Math.abs(p.y-ground)<3&&!p.ladder&&!p.rope&&!p.burrow;
  const atExit=(s,p)=>p.x<98&&p.grounded&&!s.sealed&&!p.burrow;

  function create({health=1,boss=health,stage='door',random=Math.random}={}){
    const s={health,random,time:0,stage,sealed:false,plats:platforms(),serial:0,threads:[],globs:[],pools:[],waves:[],drops:[],eggs:[],parts:[],events:[],prize:null,done:false,quake:0,veil:0,stuck:0,
      vents:VENTS.map(([x,crew],i)=>({id:i,x,crew,state:stage==='lair'?'open':'shut',age:0,next:stage==='lair'?crew.length:0})),queen:null,supply:[]};
    s.queen=makeQueen(boss);
    s.supply=[{id:'nido-1',slot:0,x:1310,y:FLOOR,taken:false},{id:'nido-2',slot:0,x:2390,y:FLOOR,taken:false},{id:'nido-3',slot:0,x:3000,y:420,taken:false}];
    s.kits=[{id:'nido-k1',type:'red',x:1560,y:FLOOR,taken:false},{id:'nido-k2',type:'red',x:2340,y:FLOOR,taken:false},{id:'nido-k3',type:'red',x:2620,y:500,taken:false},{id:'nido-k4',type:'red',x:3390,y:500,taken:false}];
    if(stage==='lair'){s.supply[0].taken=true;s.kits[0].taken=true;}
    return s;
  }
  function makeQueen(health){
    const q=N.createSoldier({x:3000,y:362,facing:-1,kind:'reina',scriptedAI:true,wide:true,w:QUEEN.w,h:QUEEN.h},'nido-reina');
    q.hp=q.maxHp=Math.max(1,Math.round(QUEEN.hp*health));
    return Object.assign(q,{active:false,stage:1,state:'hang',age:0,last:null,wait:0,count:0,brood:5,stride:0,targetX:3000,grounded:false,taken:q.hp});
  }
  // Munición para lo que de verdad lleva el cazador: la mejor de sus armas con cargador, o un AK si solo tiene lo básico.
  function restock(s,inventory){
    const guns=(inventory?.owned||[]).filter(n=>n>=3&&n!==9&&n!==6),pick=guns.length>1?guns.filter(n=>n!==3):[];
    s.supply.forEach((item,i)=>{if(!item.slot)item.slot=i===1?5:pick.length?pick[i%pick.length]:i?4:5;});
    return s.supply;
  }
  function start(s,e){e.enemies=[s.queen];e.pickups=restock(s,e.inventory);e.medkits=s.kits;return s;}

  const say=(s,type,data)=>s.events.push({type,...data});
  const sound=(s,name,x,gain=.6)=>say(s,'sound',{name,x,gain});
  function spider(s,e,kind,x,y,state,extra={}){
    const k=KINDS[kind],n=N.createSoldier({x,y,facing:-1,kind,scriptedAI:true,active:true,w:k.w,h:k.h},'nido-'+(++s.serial));
    n.hp=n.maxHp=Math.max(1,Math.round(k.hp*s.health));
    Object.assign(n,{state,age:0,wait:.5+s.random()*.8,speed:k.speed*(.9+s.random()*.25),stride:s.random()*60,top:y,grounded:false,alert:true},extra);
    e.enemies.push(n);return n;
  }
  const alive=e=>e.enemies.filter(n=>KINDS[n.kind]&&n.hp>0);

  // ── Pasillo ──
  function vents(s,e,p,dt){
    for(const v of s.vents){
      v.age+=dt;
      if(v.state==='shut'&&Math.abs(p.x-v.x)<250){v.state='rattle';v.age=0;sound(s,'steelTear',v.x,.22);}
      else if(v.state==='rattle'&&v.age>.75){v.state='open';v.age=0;v.next=0;s.parts.push({kind:'grate',x:v.x,y:CEIL,vx:(s.random()-.5)*60,vy:0,turn:0,spin:(s.random()-.5)*7,life:9});}
      else if(v.state==='open'&&v.next<v.crew.length&&v.age>.12+v.next*.55){
        const kind=v.crew[v.next]==='t'?'tejedora':'arana',x=v.x+[0,-24,24][v.next%3];
        spider(s,e,kind,x,CEIL+6,'thread',{top:CEIL-4,facing:p.x<x?-1:1});v.next++;sound(s,'bat',x,.3);
      }
    }
  }
  const under=(s,x,y)=>s.plats.filter(q=>!q.roof&&x>=q.x&&x<=q.x+q.w&&q.y>=y-2).sort((a,b)=>a.y-b.y)[0]||s.plats[0];
  function crawl(s,e,n,p,dt){
    n.hit=Math.max(0,n.hit-dt);
    if(n.hp<=0){n.death=1;n.deadAge=(n.deadAge||0)+dt;if(!n.grounded){n.vy=(n.vy||0)+900*dt;const f=under(s,n.x,n.y);n.y+=n.vy*dt;if(n.y>=f.y){n.y=f.y;n.grounded=true;}}if(n.deadAge>1.5)n.death=0;return;}
    if(n.frozen>0){n.frozen=Math.max(0,n.frozen-dt);return;}
    if(n.sticky>0)dt*=.45;
    n.age+=dt;n.wait-=dt;
    const dx=p.x-n.x,dir=Math.sign(dx)||1,far=Math.abs(dx),hidden=p.cloak>0||s.sealed&&n.x<LEFT;
    const go=state=>{n.state=state;n.age=0;};
    // Con la tela echada, las que quedaron en el pasillo ya no la cruzan ni escupen a través.
    if(hidden&&(n.state==='aim'||n.state==='crouch'))go('run');
    if(n.state==='thread'){const f=under(s,n.x,n.y);n.y=Math.min(f.y,n.y+(150+n.age*120)*dt);n.facing=dir;if(n.y>=f.y){n.grounded=true;go('run');}return;}
    if(n.state==='jump'||n.state==='thrown'){
      const oldY=n.y;n.vy+=900*dt;n.x+=n.vx*dt;n.y+=n.vy*dt;
      if(n.vy>0){const f=s.plats.find(q=>!q.roof&&n.x>=q.x-6&&n.x<=q.x+q.w+6&&oldY<=q.y+1&&n.y>=q.y);if(f){n.y=f.y;n.vy=0;n.grounded=true;n.wait=.55+s.random()*.6;go('run');}}
    }else if(n.state==='crouch'){
      n.facing=dir;
      if(n.age>.34){
        const lift=p.y<n.y-50?clamp(Math.sqrt(2*900*(n.y-p.y+34)),260,620):270;
        n.vy=-lift;n.vx=clamp(dx/Math.max(.45,lift*2/900),-260,260);n.grounded=false;go('jump');
      }
    }else if(n.state==='aim'){
      n.facing=dir;
      if(n.age>.55){const t=clamp(far/300,.45,1),x=n.x+n.facing*26,y=n.y-30;s.globs.push({kind:'web',x,y,vx:(p.x-x)/t,vy:(p.y-24-y)/t-.5*520*t,g:520,r:7,age:0});sound(s,'crossbow',n.x,.25);n.wait=1.9+s.random();go('run');}
    }else{
      const floor=s.plats.find(q=>!q.roof&&Math.abs(q.y-n.y)<3&&n.x>=q.x-8&&n.x<=q.x+q.w+8);
      if(!floor){n.grounded=false;n.vx=n.facing*60;n.vy=0;go('jump');return;}
      let move=hidden?0:dir;
      if(n.kind==='tejedora'&&far<170&&Math.abs(p.y-n.y)<120)move=-dir;
      if(n.kind==='arana'&&far<14)move=0;
      // Entre ellas se dejan sitio: nunca forman un bulto.
      for(const o of e.enemies)if(o!==n&&KINDS[o.kind]&&o.hp>0&&o.grounded&&Math.abs(o.y-n.y)<20&&Math.abs(o.x-n.x)<(o.w+n.w)*.42&&(o.x-n.x||n.id<o.id)*move>0&&far>40)move*=.25;
      n.facing=dir;n.vx=move*n.speed*tune('enemies.speed',1);n.x+=n.vx*dt;n.stride+=Math.abs(n.vx)*dt;
      if(!hidden&&n.wait<=0){
        if(n.kind==='tejedora'?far<330:far<150||p.y<n.y-60&&far<230)go(n.kind==='tejedora'?'aim':'crouch');
      }
    }
    n.x=s.sealed&&n.x>LEFT-20?clamp(n.x,LEFT+20,RIGHT-20):clamp(n.x,30,s.sealed?SPLIT-50:RIGHT-20);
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
    const room=6-alive(e).length;if(room<=0)return 0;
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
        if(q.stage===2&&(q.brood-=dt)<=0&&alive(e).length<4){q.brood=10;go('spawn');q.fired=0;break;}
        q.facing=dir;if(far>150)steer(dir*(q.stage===2?150:112));
        if(q.age>(q.rest||.4)+(far>330&&q.stage===1?.5:0)&&!(p.cloak>0))choose(s,q,p);
        break;
      case 'spawn':if(q.age>.55&&!q.fired){q.fired=1;brood(s,e,q);}if(q.age>1)rest(q,.25);break;
      // 1 · Lanzada: alza las dos patas delanteras y las clava dos veces.
      case 'stabTell':q.facing=q.age<.3?dir:q.facing;if(q.age>(q.count?.38:.62)){go('stab');q.struck=false;q.lungeFrom=q.x;sound(s,'claw',q.x,.6);}break;
      case 'stab':
        if(q.age<.1)steer(q.facing*420);
        if(q.age>.05&&q.age<.24&&!q.struck&&area(p,q.x+q.facing*30,q.x+q.facing*200,FLOOR-78)&&p.y<=FLOOR+4){q.struck=true;hurt(s,e,p,q.x,Dano.foe.widowStab);}
        if(q.age>.12&&!q.fired){q.fired=1;s.quake=Math.max(s.quake,.16);}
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
        if(q.x<=lo+1||q.x>=hi-1){go('stun');s.quake=.55;sound(s,'titanBlast',q.x,.6);for(let i=0;i<5;i++)s.parts.push({kind:'brick',x:q.x+q.facing*105,y:300+i*50,vx:-q.facing*(40+s.random()*120),vy:-60*s.random(),turn:0,spin:5*s.random(),life:3});}break;}
      case 'stun':if(q.age>1.9)rest(q,.3);break;
    }
    if(!['climb','above','fall','stun','arrive','leap','charge'].includes(q.state)&&Math.abs(p.x-q.x)<62&&p.y>q.y-96&&p.y-(p.h||46)<q.y)hurt(s,e,p,q.x,Dano.foe.widowTouch);
  }

  function hazards(s,e,p,dt){
    for(const g of s.globs){
      const oldY=g.y;g.age+=dt;g.vy+=g.g*dt;g.x+=g.vx*dt;g.y+=g.vy*dt;
      const box=E.bodyBox(p);
      if(g.x>box.x-g.r&&g.x<box.x+box.w+g.r&&g.y>box.y-g.r&&g.y<box.y+box.h+g.r&&!(p.cloak>0)){g.dead=true;if(E.hurtPlayer(e,p,g.x-g.vx*.05,true,g.kind==='web'?Dano.foe.web:Dano.foe.spit)&&g.kind==='web')s.stuck=1.5;continue;}
      const f=g.vy>0&&s.plats.find(q=>!q.roof&&g.x>=q.x&&g.x<=q.x+q.w&&oldY<=q.y&&g.y>=q.y);
      if(f){g.dead=true;s.pools.push({kind:g.kind,x:clamp(g.x,f.x+16,f.x+f.w-16),y:f.y,w:g.kind==='web'?64:58,age:0,life:g.kind==='web'?5:3.4});if(s.pools.length>16)s.pools.shift();sound(s,'splash',g.x,.18);}
      if(g.x<20||g.x>WORLD.width-20||g.age>4)g.dead=true;
    }
    s.globs=s.globs.filter(g=>!g.dead);
    for(const w of s.waves){w.age+=dt;w.x+=w.dir*330*dt;w.left-=330*dt;if(!w.hit&&Math.abs(w.x-p.x)<20&&p.y>FLOOR-20&&!p.burrow){w.hit=true;hurt(s,e,p,w.x-w.dir*10,Dano.foe.widowWave);}}
    s.waves=s.waves.filter(w=>w.left>0&&w.x>LEFT&&w.x<RIGHT);
    s.stuck=Math.max(0,(s.stuck||0)-dt);
    for(const o of s.pools){o.age+=dt;const on=p.grounded&&Math.abs(p.y-o.y)<4&&Math.abs(p.x-o.x)<o.w/2+4;if(on&&o.kind==='web')s.stuck=Math.max(s.stuck,.12);if(on&&o.kind==='venom'&&o.age>.15)E.hurtPlayer(e,p,o.x,false,Dano.foe.touch);}
    s.pools=s.pools.filter(o=>o.age<o.life);
    for(const o of s.parts){o.life-=dt;if(o.rest)continue;o.vy+=900*dt;o.x+=o.vx*dt;o.y+=o.vy*dt;o.turn+=o.spin*dt;if(o.y>=FLOOR){o.y=FLOOR;if(Math.abs(o.vy)>160){o.vy*=-.3;o.vx*=.5;if(o.kind==='grate')sound(s,'coverHit',o.x,.3);}else o.rest=true;}}
    s.parts=s.parts.filter(o=>o.life>0);
  }
  // Una madeja o un charco de seda frenan las piernas; nunca detienen del todo.
  const slow=s=>s?.stuck>0?.5:1;

  /** Paredes, techo y tela que cierra la guarida. `x`,`y`: dónde estaba antes de moverse. */
  function confine(s,p,x){
    const h=p.h||46,half=(p.w||24)/2,roof=p.x<LEFT?CEIL:HIGH;
    if(x>=LEFT+half-1&&(s.sealed||p.y-h<CEIL)&&p.x<LEFT+half){p.x=LEFT+half;p.vx=Math.max(0,p.vx);}
    if(p.x>RIGHT-half){p.x=RIGHT-half;p.vx=Math.min(0,p.vx);}
    if(p.x<34){p.x=34;p.vx=Math.max(0,p.vx);}
    const top=p.x<LEFT?CEIL:roof;if(p.y-h<top){p.y=top+h;p.vy=Math.max(0,p.vy||0);}
  }
  /** La guarida se ve entera de alto y la cámara reparte el ancho entre el cazador y la Viuda. */
  function camera(s,c,p,view,dt){
    const q=s.queen;let x=p.x+p.facing*view.width*.1-view.width/2;
    if(s.sealed){
      const away=q.state==='above'||q.state==='dead'?p.x:q.x,half=view.width/2;
      x=clamp((p.x*1.25+away*.75)/2,p.x-half+70,p.x+half-70)-half;x=clamp(x,LEFT-46,Math.max(LEFT-46,WORLD.width-view.width));
    }
    x=clamp(x,0,WORLD.width-view.width);
    const y=clamp((s.sealed||p.x>LEFT-60?FLOOR+38:FLOOR+92)-view.height,WORLD.top,Math.max(WORLD.top,WORLD.height-view.height)),k=1-Math.exp(-(s.sealed?5:7)*dt);
    c.x+=(x-c.x)*k;c.y+=(y-c.y)*k;return c;
  }
  // En plena pelea la munición del andamio alto se repone: se descuelga otra caja del techo.
  function resupply(s,dt){
    const item=s.supply[2];if(!s.sealed||s.queen.state==='dead')return;
    if(item.taken){item.away=(item.away||0)+dt;if(item.away>16){Object.assign(item,{taken:false,away:0,y:HIGH-6,vy:0});}}
    else if(item.y<420){item.vy=(item.vy||0)+700*dt;item.y=Math.min(420,item.y+item.vy*dt);}
  }
  function update(s,e,p,dt){
    s.time+=dt;s.quake=Math.max(0,s.quake-dt);s.veil=clamp(s.veil+(s.sealed?dt*2.2:-dt*1.2),0,1);
    if(!e.dead){vents(s,e,p,dt);}
    matriarch(s,e,p,dt);
    for(const n of e.enemies)if(KINDS[n.kind])crawl(s,e,n,p,dt);
    e.enemies=e.enemies.filter(n=>n===s.queen||n.hp>0||n.death>0);
    hazards(s,e,p,dt);resupply(s,dt);
    const q=s.queen;
    if(q.state==='dead'){
      if(q.y<FLOOR){q.vy=(q.vy||0)+900*dt;q.y=Math.min(FLOOR,q.y+q.vy*dt);}
      if(!s.prize&&q.age>1.9){s.prize={x:q.x+(q.x>3000?-175:175),y:FLOOR-30,age:0,taken:false};sound(s,'heal',q.x,.4);}
    }
    if(s.prize){s.prize.age+=dt;if(!s.prize.taken&&s.prize.age>.7&&Math.abs(p.x-s.prize.x)<34&&p.y>FLOOR-90){s.prize.taken=true;s.prize.age=0;s.sealed=false;say(s,'prize',{});}else if(s.prize.taken&&s.prize.age>3.4&&!s.done){s.done=true;say(s,'leave',{});}}
    const out=s.events;s.events=[];return out;
  }
  const bossView=s=>({unit:s.queen,name:'La Viuda'});
  const api={WORLD,DOOR,STARS,FLOOR,CEIL,HIGH,LEFT,RIGHT,WAKE,LEDGES,VENTS,KINDS,QUEEN,ATTACKS,platforms,open,atDoor,atExit,create,start,restock,update,confine,camera,slow,alive,bossView};
  if(common)module.exports=api;else root.ArcadeNest=api;
})(typeof window!=='undefined'?window:globalThis);
