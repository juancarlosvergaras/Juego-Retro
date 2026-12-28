(function(root){
  'use strict';const Dano=typeof module!=='undefined'&&module.exports?require('./dano.js'):root.ArcadeDamage;
  const physics=typeof module!=='undefined'&&module.exports?require('./physics'):root.ArcadePhysics;
  const anim=typeof module!=='undefined'&&module.exports?require('./soldier-animation'):root.ArcadeSoldierAnimation;
  const node=typeof module!=='undefined'&&module.exports;
  const combat=node?require('./mission-combat'):root.ArcadeMissionCombat;
  const arsenal=node?require('./arsenal'):root.ArcadeArsenal;
  const progression=node?require('./progression'):root.ArcadeProgression;
  const campaign=node?require('./campaign'):root.ArcadeCampaign;
  const forms=node?require('./zombie-form'):root.ArcadeZombieForm;
  const powerSystem=node?require('./powers'):root.ArcadePowers;
  const soldiers=node?require('./enemies'):root.ArcadeEnemies;
  const encounter=node?require('./encounter'):root.ArcadeEncounter;
  const Impact=node?require('./impact-effects'):root.ArcadeImpact;
  const Chief=node?require('./contramaestre'):root.ArcadeContramaestre;
  const Works=node?require('./rig-works'):root.ArcadeRigWorks;
  // Trozo de torre que se ve: más cerca que el río, para que la gente no quede pequeña.
  const VIEW={w:560,h:315,rise:193,floor:580};
  // El fusil y su munición con los que se sube a la torre.
  function reinforce(inv,retry){
    if(!inv.owned.includes(5))inv.owned.push(5);
    inv.ammo[5]=retry?Math.max(60,inv.ammo[5]||0):Math.max(inv.ammo[5]||0,Math.min((inv.ammo[5]||0)+300,600));
  }
  function equip(s,profile=progression.fresh(),carry={},difficultyId='normal'){
    const r=s.rig,p=r.p;if(r.gear)return r.gear;
    const retry=r.respawnKit;
    if(retry)carry={...carry,...retry};
    const saved=r.loadout,inv=campaign.inventory(saved?.inventory||carry.inventory);
    if(!saved){reinforce(inv,retry);if(!carry.inventory)inv.selected=5;}
    const e=combat.create(inv),powers=powerSystem.create();
    const resting={fuel:p.fuel,shield:p.shield,form:p.form,formCooldown:p.formCooldown};
    progression.apply(profile,p,e,true);
    if(saved){
      const maxHp=e.maxHp,prior=saved.encounter||{hp:saved.hp,invincible:saved.invincible||0};
      Object.assign(p,resting);forms.restoreBody(p,resting.form,true);p.fuel=Math.min(p.fuel??p.fuelMax,p.fuelMax);
      Object.assign(e,prior,{maxHp,hp:Math.max(0,Math.min(maxHp,(prior.hp??maxHp)+Math.max(0,maxHp-(prior.maxHp??maxHp))))});
      // El guardado copia las cubiertas por valor: los charcos de plasma vuelven a apoyarse en las de verdad.
      for(const a of [...(e.playerPools||[]),...(e.plasmaDrips||[])])a.surface=platforms[a.surface?.id]||a.surface;
      Object.assign(powers,saved.powers||{});
      const byId=new Map([...r.guards,r.boss].map(n=>[n.id??'contramaestre',n]));
      for(const beam of powers.beams)beam.hits=new Set((Array.isArray(beam.hits)?beam.hits:[]).map(id=>byId.get(id)).filter(Boolean));
      for(const d of powers.drones){
        const id=typeof d.target==='string'?d.target:d.target?.id??(d.target?.active?'contramaestre':null);
        d.target=byId.get(id)||r.guards.find(n=>n.hp>0)||(r.boss.active&&r.boss.hp>0?r.boss:null);
      }
      powers.drones=powers.drones.filter(d=>d.target);
    }
    else{
      e.hp=Math.max(1,Math.round(e.maxHp*s.hp/100));
      const selected=carry.form||p.form;
      if(selected!=='soldier'&&forms.change(e,p,selected)){p.transform=0;p.formCooldown=0;e.cooldown=0;}
    }
    Object.assign(powers.cooldowns,saved?.cooldowns||carry.cooldowns);
    (node?require('./difficulty'):root.ArcadeDifficulty).applyPlayerDamage(e,difficultyId);
    const gear={e,powers,profile};Object.defineProperty(r,'gear',{value:gear});return gear;
  }
  function saveLoadout(r){
    if(!r.gear)return r.loadout;
    const {e,powers}=r.gear;const {enemies,streetTargets,inventory,developerInvulnerable,...encounter}=e;
    return {inventory,encounter,powers:{...powers,
      beams:powers.beams.map(b=>({...b,hits:Array.from(b.hits,n=>n.id??'contramaestre')})),
      drones:powers.drones.map(d=>({...d,target:d.target?.id??'contramaestre'}))},cooldowns:powers.cooldowns};
  }
  // Ajustes de balance (balance.js): sin esa tabla se usa el valor escrito aquí.
  const tune=(id,fallback=1)=>root.ArcadeBalance?.get?.(id)??fallback;
  const Stage=node?require('./delta-stage'):root.ArcadeDeltaStage,ARRIVAL=Stage.BOARD;
  const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
  const floors=[805,670,541,412,296];
  // Con el jefe en pie, la vista se inclina hacia él para que sus avisos entren en cuadro.
  function camera(r){return {x:Math.round(clamp(r.p.x+(r.look||0)-VIEW.w/2,0,729-VIEW.w)),y:Math.round(r.cam)};}
  const platforms=floors.map((y,i)=>({id:i,x:[0,48,34,61,14][i],y,w:[729,635,660,612,701][i],kind:i?'deck':'ground',thickness:12}));
  const ladders=[165,559,207,464].map((x,i)=>({id:i,x,top:floors[i+1],bottom:floors[i],rungSpacing:9}));
  const {steps,VENT,STEAM}=Chief;
  // Dos por cubierta y separados: cada uno se ve, se oye y se encara por su lado.
  const posts=[[0,410,'rifle'],[0,610,'knife'],[1,330,'rifle'],[1,640,'rifle'],[2,470,'knife'],[2,110,'rifle'],[3,340,'rifle'],[3,560,'knife']];
  function guard(post,index,difficulty){
    const [deck,x,kind]=post,hp=Math.ceil(4*difficulty);
    const n=soldiers.createSoldier({x,y:floors[deck],floor:deck,ground:platforms[deck],kind,grenadier:index===3||index===6},index);
    return Object.assign(n,{id:'rig-guard-'+deck+'-'+x,deck,hp,maxHp:hp,fallPeak:n.y});
  }
  function restoreGuards(r,difficulty){
    r.guards=r.guards.map(n=>{
      if(!n.kind){
        const index=posts.findIndex(([deck,x])=>'rig-guard-'+deck+'-'+x===n.id);
        if(index<0)return null;
        const soldier=guard(posts[index],index,difficulty);
        if(n.y===soldier.y) soldier.x=n.x;
        return Object.assign(soldier,{facing:n.face||-1,hp:Math.ceil(soldier.maxHp*n.hp/Math.ceil(5*difficulty)),death:n.dead||0});
      }
      // Recuperar las patrullas que ya habían abandonado su planta en partidas anteriores.
      const home=platforms[n.deck];
      if(n.hp>0&&home&&!n.ramHit&&(n.dropRoute||n.dropping||n.y>home.y+1||n.grounded&&n.ground?.id!==home.id)){
        const post=posts.find(([i,x])=>'rig-guard-'+i+'-'+x===n.id);
        Object.assign(n,{x:post?.[1]??home.x+home.w/2,y:home.y,ground:home,grounded:true,
          vx:0,vy:0,dropRoute:null,dropping:null,dropRecovery:0,jumpRoute:null,fallPeak:home.y});
      }
      if(n.ground)n.ground=platforms[n.ground.id]||null;
      return n;
    }).filter(Boolean);
  }
  function rescaleBoss(r,scale){
    const b=r.boss,max=Math.ceil(Chief.HP*scale),part=b.max?b.hp/b.max:1;
    b.hp=part>0?Math.max(1,Math.ceil(max*part)):0;b.max=b.maxHp=max;
  }
  function create(checkpoint,difficulty,bossScale=difficulty){
    const deck=checkpoint>=5?4:checkpoint===4?2:0;
    const p=Object.assign(physics.createPlayer(),{form:'soldier',x:deck?ladders[deck-1].x:70,y:floors[deck],ground:platforms[deck],facing:1,fallPeak:floors[deck]});
    const guards=posts.map((post,i)=>guard(post,i,difficulty)).filter(n=>n.deck>=deck);
    const max=Math.ceil(Chief.HP*bossScale);
    return {p,deck,guards,shots:[],hazards:[],effects:[],gun:0,grenade:0,trigger:false,throwHeld:false,crouch:false,
      works:Works.fresh(),drones:[],cam:clamp(p.y-VIEW.rise,16,VIEW.floor),arrival:checkpoint===3?ARRIVAL:0,
      boss:{id:'contramaestre',x:615,y:floors[4],face:-1,hp:max,max,maxHp:max,active:deck===4,...Chief.fresh(),flash:0,defeat:0}};
  }
  function effects(r,x,y,color,count){
    for(let j=0;j<count;j++){
      const a=j*2.4,d=18+(j%5)*15;r.effects.push({x,y,vx:Math.cos(a)*d,vy:Math.sin(a)*d-35,life:.36+j%4*.09,color});
    }
  }
  function hazard(r,kind,x,y,vx,vy,life,extra={}){
    r.hazards.push({kind,x,y,vx,vy,age:0,life,angle:0,hp:kind==='barrel'?8:0,...extra});
  }
  const collapseTiming=[0,.11,.23,.35,.48,.59,.71,.86];
  function collapseFrame(age){
    return collapseTiming.filter(start=>age>=start).length-1;
  }
  function beginDefeat(s,r,helpers){
    const b=r.boss;
    b.move=null;b.defeat=.001;b.dropSpeed=0;b.groundedAge=0;b.hit=0;b.flash=0;
    r.hazards.length=0;
    helpers.award(s,'contramaestre',2400);
    s.events.push({type:'foremanDown'});
  }
  function foreman(s,r,dt,helpers){
    const b=r.boss,roof=floors[4];b.hit=Math.max(0,(b.hit||0)-dt);b.flash=Math.max(0,b.flash-dt);
    if(!b.active)return;
    if(b.hp>0&&b.hp<=b.max/2&&!b.rage){b.rage=true;b.available=[];b.rest=Math.min(b.rest,.4);Works.relief(r,b);s.events.push({type:'rage'});}
    if(b.hp<=0){
      b.defeat+=dt;
      if(b.y<roof){
        b.dropSpeed=(b.dropSpeed||0)+520*dt;
        b.y=Math.min(roof,b.y+b.dropSpeed*dt);
      }
      if(b.y>=roof){
        const prev=b.groundedAge??Math.max(0,b.defeat-dt);
        b.groundedAge=prev+dt;
        if(prev<collapseTiming[6]&&b.groundedAge>=collapseTiming[6]){
          effects(r,b.x,roof-2,'#b29a79',7);
          s.events.push({type:'foremanImpact'});
        }
        if(b.groundedAge>=1.8)helpers.win(s);
      }
      return;
    }
    Chief.update(s,r,dt,{hurt:helpers.hurt,hazard,effects});
    const look=b.hp>0?clamp((b.x-r.p.x)*.55,-150,150):0;r.look=(r.look||0)+(look-(r.look||0))*Math.min(1,dt*3.2);
  }
  function strikeBoss(s,r,amount,helpers){
    const b=r.boss;if(!b.active||b.hp<=0)return;
    b.hp=Math.max(0,b.hp-amount);b.flash=.14;
    if(!b.hp)beginDefeat(s,r,helpers);
  }
  function hitGuard(s,r,n,amount,helpers){
    soldiers.damage(n,amount);
    if(n.hp<=0)helpers.award(s,n.id,165);
  }
  function explode(s,r,q,helpers){
    q.life=0;effects(r,q.x,q.y,'#ffc878',16);s.events.push({type:'blast'});
    for(const n of r.guards)if(n.hp>0&&Math.hypot(n.x-q.x,n.y-24-q.y)<65)hitGuard(s,r,n,10,helpers);
    if(Math.hypot(r.boss.x-q.x,r.boss.y-40-q.y)<83)strikeBoss(s,r,13,helpers);
    for(const h of r.hazards)if(h.kind==='barrel'&&Math.hypot(h.x-q.x,h.y-q.y)<65)h.life=0;
  }
  function projectiles(s,r,dt,helpers){
    const p=r.p,b=r.boss;
    for(const q of r.shots){
      q.life-=dt;const old=q.y;q.x+=q.vx*dt;q.y+=q.vy*dt;
      if(q.kind==='grenade'){
        q.vy+=370*dt;
        if(q.life<=0||platforms.some(f=>q.x>f.x&&q.x<f.x+f.w&&old<=f.y&&q.y>=f.y)||b.active&&b.hp>0&&Math.abs(q.x-b.x)<28&&Math.abs(q.y-(b.y-35))<35)explode(s,r,q,helpers);
        continue;
      }
      if(q.enemy){
        if(Math.abs(q.x-p.x)<12&&q.y<p.y-2&&q.y>p.y-(r.crouch?24:43)){helpers.hurt(s,8,q.x,true);q.life=0;}
        continue;
      }
      const barrel=r.hazards.find(h=>h.kind==='barrel'&&h.life>0&&Math.abs(q.x-h.x)<16&&Math.abs(q.y-h.y)<17);
      if(barrel){barrel.hp-=q.damage;q.life=0;if(barrel.hp<=0){barrel.life=0;effects(r,barrel.x,barrel.y,'#ec9d5d',8);}continue;}
      const n=r.guards.find(n=>n.hp>0&&Math.abs(q.x-n.x)<15&&q.y>n.y-46&&q.y<n.y);
      if(n){hitGuard(s,r,n,q.damage,helpers);q.life=0;}
      else if(b.active&&b.hp>0&&Math.abs(q.x-b.x)<30&&q.y>b.y-84&&q.y<b.y){strikeBoss(s,r,q.damage,helpers);q.life=0;}
    }
    r.shots=r.shots.filter(q=>q.life>0&&q.x>-30&&q.x<760);
    for(const h of r.hazards){
      if(h.life<=0)continue;
      if(h.delay>0){h.delay-=dt;continue;}
      h.age+=dt;h.life-=dt;h.x+=h.vx*dt;h.y+=h.vy*dt;
      if(h.kind==='barrel'){
        h.vy+=370*dt;if(h.y>=floors[4]-13){h.y=floors[4]-13;h.vy=Math.abs(h.vy)>85?-h.vy*.35:0;}
        h.angle+=h.vx*dt/13;
        if((h.x<24||h.x>705)&&h.bounces){h.bounces--;h.vx*=-.85;}
      }else if(h.kind==='wrench'){
        h.x=h.startX+h.sign*285*Math.sin(Math.min(1,h.age/(h.span||3.25))*Math.PI);h.y=floors[4]-38-32*Math.sin(h.age*2);h.angle+=dt*10;
      }else if(h.kind==='hook'){
        if(h.age<.9)h.y=Math.min(floors[4]-12,h.y);else h.vy=-225;
      }
      if(h.kind==='can'){
        // El bidón revienta al tocar la cubierta: hiere en su marca y deja libre el hueco de al lado.
        h.angle+=dt*7;if(h.y<floors[4]-12){if(Math.abs(h.x-p.x)<16&&Math.abs(h.y-(p.y-22))<24){helpers.hurt(s,14,h.x);h.y=floors[4]-12;}else continue;}
        h.life=0;effects(r,h.x,floors[4]-10,'#ff9a4a',12);r.gear?.e.explosions.push(Object.assign(Impact.create(h.x,floors[4]-14,42,'rocket'),{floorY:floors[4]}));s.events.push({type:'blast'});
        if(Math.abs(h.x-p.x)<35&&p.y>floors[4]-46)helpers.hurt(s,14,h.x);continue;
      }
      if(h.kind==='steam'){
        // El chorro tarda un instante en subir y otro en apagarse: ahí ya no quema.
        if(h.age>.12&&h.life>.22&&Math.abs(h.x-p.x)<21&&p.y>floors[4]-STEAM&&p.y<=floors[4]+4)helpers.hurt(s,14,h.x);
        continue;
      }
      if(Math.abs(h.x-p.x)<(h.kind==='wave'?21:24)&&h.y>=p.y-(r.crouch?24:42)&&h.y<=p.y+2){
        helpers.hurt(s,h.kind==='wave'?11:16);if(h.kind!=='hook')h.life=0;
      }
    }
    r.hazards=r.hazards.filter(h=>h.life>0&&h.x>-35&&h.x<760);
  }
  function update(s,i,dt,helpers){
    const r=s.rig,p=r.p;
    if(r.arrival>0){r.arrival=Math.max(0,r.arrival-dt);r.trigger=!!i.jump;return;}
    const {e,powers,profile}=equip(s);
    forms.tick(p,dt);
    for(const key of ['transform','claw','kick','healGlow'])p[key]=Math.max(0,(p[key]||0)-dt);
    const move={left:i.x<-.2,right:i.x>.2,up:i.y<-.3,down:i.y>.3,run:!!i.run,stroll:!!i.stroll,jumpPressed:!!i.jump&&!r.trigger,jumpHeld:!!i.jump,
      diagonalUp:i.diagonalUp,diagonalDown:i.diagonalDown,
      fire:!!i.fire,kick:!!i.kick,power:!!i.power,jetpackPressed:!!i.jet,
      // Con las órdenes completas de los mandos comunes (mouse, stick derecho, diagonales) mandan ellas.
      ...i.orders};
    arsenal.playerAim(p,move,{queuedAim:i.queuedAim,turn:false});
    const pose=physics.step(p,i.orders?arsenal.movementInput(p,move):move,dt,platforms,{ladders});
    if(i.orders&&p.aim.x&&p.form!=='wolf'&&!p.rope)p.facing=Math.sign(p.aim.x);
    p.aimHeight=p.crouching?20:28;
    p.crouching=!!pose.crouching;
    helpers={...helpers,hurt:(state,amount,x=r.boss.x,projectile=false)=>{
      if(!state.grace&&!state.god)encounter.hurtPlayer(e,p,x,projectile,Math.round(amount*1.25));
    }};
    p.x=clamp(p.x,23,704);anim.advanceWalk(p,dt);
    r.trigger=!!i.jump;r.crouch=!!pose.crouching;
    // Once the fight starts the upper maintenance hatch closes behind Cap.
    if(r.boss.active&&p.y>floors[4]){p.x=clamp(p.x,30,696);p.y=floors[4];p.vy=0;p.grounded=true;p.ladder=null;p.ground=platforms[4];}
    if(p.grounded&&p.ground)r.deck=Math.max(r.deck,p.ground.id);
    if(r.deck>=2&&s.checkpoint<4)helpers.checkpoint(s,4,'Punto de control · Las bombas');
    if(r.deck===4&&!r.boss.active){
      r.boss.active=true;helpers.checkpoint(s,5,'Punto de control · Control de compuertas');s.events.push({type:'boss'});}
    r.gun-=dt;r.grenade-=dt;
    const before=e.hp,shield=p.shield,falling=p.fallDamage>0;
    e.developerInvulnerable=!!s.god;
    if(s.grace>0)e.invincible=Math.max(e.invincible,Math.min(s.grace,.08));
    r.boss.scriptedAI=true;
    // Un disparo se oye entre plantas, pero solo la patrulla de la cubierta
    // ocupada puede perseguirlo. No iniciar rutas de salto tras el jugador.
    for(const n of r.guards){
      n.guardPost=Math.abs(p.y-floors[n.deck])>40;
      n.holdDeck=true;
    }
    r.drones??=[];e.enemies=[...r.guards,...r.drones,...r.boss.active&&r.boss.hp>0?[r.boss]:[]];
    r.boss.w=59;r.boss.h=81;
    e.streetTargets=r.hazards.filter(h=>h.kind==='barrel'&&h.life>0).map(h=>({x:h.x-13,y:h.y-13,w:26,thickness:26,
      impact(){h.hp-=3;if(h.hp<=0)h.life=0;}})).concat(Works.targets(s,r,e,p,helpers));
    const message=combat.update(e,p,move,dt,platforms,powers,profile,{left:0,right:729,top:r.cam,bottom:r.cam+VIEW.h},
      (source,sound)=>s.events.push({type:'weaponSound',sound,source}));
    if(message)s.events.push({type:'notice',text:message});
    Works.update(s,r,e,p,dt,helpers);
    for(const n of r.guards)if(n.hp<=0)helpers.award(s,n.id,165);
    if(r.boss.active&&r.boss.hp<=0&&!r.boss.defeat)beginDefeat(s,r,helpers);
    if(i.special&&!r.throwHeld&&r.grenade<=0){
      r.shots.push({x:p.x+p.facing*13,y:p.y-31,vx:p.facing*190,vy:-198,kind:'grenade',life:1.6});
      r.grenade=2.8;s.events.push({type:'throw'});
    }
    r.throwHeld=!!i.special;r.flash=Math.max(0,(r.flash||0)-dt);
    r.guards=r.guards.filter(n=>n.hp>0||n.death>0);
    foreman(s,r,dt,helpers);projectiles(s,r,dt,helpers);
    if(e.hp<before||p.shield<shield){
      const absorbed=e.hp===before;
      s.impact={source:absorbed?'Escudo':falling?'Caída':r.boss.active?'Contramaestre':'Guardia',
        loss:absorbed?shield-p.shield:before-e.hp,side:absorbed?0:-p.hitDirection,absorbed,until:s.t+1.15};
      s.events.push({type:absorbed?'ram':'hurt'});s.shieldFlash=.32;
    }
    s.hp=100*e.hp/e.maxHp;
    if(e.dead&&s.phase==='play'){s.phase='lost';s.reason='Cap ha caído en la plataforma.';s.events.push({type:'lost'});}
    for(const f of r.effects){f.life-=dt;f.x+=f.vx*dt;f.y+=f.vy*dt;f.vy+=130*dt;}r.effects=r.effects.filter(f=>f.life>0);
    r.cam+=(clamp(p.y-VIEW.rise,16,VIEW.floor)-r.cam)*(1-Math.exp(-dt*7));
  }
  function hand(r){
    const p=r.p;
    if(r.crouch||p.slide>0)return {x:11,y:-18};
    if(p.ladder)return {x:8,y:-31};
    return anim.grip(p,{}, {inventory:{selected:5}});
  }
  function muzzle(r){
    const p=r.p,h=hand(r),a=p.aim||{x:p.facing,y:0};
    return {x:p.x+h.x*p.facing+a.x*15+a.y*p.facing*5,y:p.y+h.y+a.y*15-a.x*p.facing*5};
  }
  const api={VIEW,GUARDS:posts.length,reinforce,ARRIVAL,VENT,STEAM,rescaleBoss,equip,saveLoadout,hand,muzzle,camera,create,restoreGuards,update,floors,platforms,ladders,steps,collapseFrame};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ArcadeOilRig=api;
})(typeof window!=='undefined'?window:globalThis);
