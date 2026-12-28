(function(root){
  'use strict';const Dano=typeof module!=='undefined'&&module.exports?require('./dano.js'):root.ArcadeDamage;
  // Ajustes de balance (balance.js): sin esa tabla se usa el valor escrito aquí.
  const tune=(id,fallback)=>root.ArcadeBalance?.get?.(id)??fallback;
  const Grenades=typeof module!=='undefined'&&module.exports?require('./grenades'):root.ArcadeGrenades;
  const P=typeof module!=='undefined'&&module.exports?require('./physics.js'):root.ArcadePhysics;
  const Z=typeof module!=='undefined'&&module.exports?require('./cemetery-zombies.js'):root.ArcadeCemeteryZombies;
  const Bat=typeof module!=='undefined'&&module.exports?require('./cemetery-bat.js'):root.ArcadeCemeteryBat;
  const TURRET={range:660,verticalRange:520,pivotX:15.64,pivotY:-28.22,barrel:27.88,speed:245,life:3.2};
  // Un carro frena las balas, pero no esconde a quien está detrás: le siguen disparando y lo van deshaciendo.
  const cover=s=>s.kind==='wreck';
  // Un tablón de paso (repisa o andamio que se cruza saltando) no frena los disparos del cazador:
  // queda a la altura del pecho y se comía las balas dirigidas a quien estaba al otro lado.
  const plank=s=>!s.solid&&!s.crane&&(s.kind==='ledge'||s.kind==='scaffold');
  // Una valla baja (`cover`) para el fuego enemigo y deja pasar el del cazador.
  function blocksShot(b,s){if(s.cover&&!b.enemy)return false;if(b.zombiePlasma)return s.kind==='ground';if((!b.enemy||b.foreman)&&!b.fromTurret&&plank(s))return false;return !b.fromTurret||s.solid||s.kind==='ground'||(!s.kind&&(s.thickness||12)>24);}
  function turretAim(n,p){const x=n.x+n.facing*TURRET.pivotX,y=n.y+TURRET.pivotY,dx=p.x-x,dy=p.y-25-y,d=Math.hypot(dx,dy)||1;return{x:x+dx/d*TURRET.barrel,y:y+dy/d*TURRET.barrel,dx:dx/d,dy:dy/d,angle:Math.atan2(dy,dx*n.facing)};}
  function create(){
    const platforms=P.createPlatforms(),spawns=[];
    for(const floor of [2,5,8,11,14,17]){
      const deck=platforms.filter(s=>s.kind==='deck'&&s.floor===floor).sort((a,b)=>b.x-a.x)[0];
      spawns.push({x:Math.round(deck.x+deck.w*.55),y:deck.y,floor});
    }
    for(const floor of [4,10,16]){
      const deck=platforms.filter(s=>s.kind==='deck'&&s.floor===floor).sort((a,b)=>a.x-b.x)[0];
      spawns.push({x:Math.round(deck.x+deck.w*.4),y:deck.y,floor,facing:1});
    }
    // De la mitad para arriba la milicia es más dura, y tres de ellos guardan los pisos altos.
    for(const floor of [7,13,19]){
      const deck=platforms.filter(s=>s.kind==='deck'&&s.floor===floor).sort((a,b)=>b.w-a.w)[0];
      spawns.push({x:Math.round(deck.x+deck.w*.72),y:deck.y,floor});
    }
    return spawns.map((spawn,i)=>{const n=createSoldier({...spawn,grenadier:[1,4,7,10].includes(i)},i);n.hp=n.maxHp=spawn.floor>9?5:spawn.floor>4?4:3;return n;});
  }
  function createSoldier(spawn,id){return Object.assign(P.createPlayer(),{facing:-1,kind:'rifle'},spawn,{id,memory:0,lastKnown:null,hp:3,maxHp:3,shot:1.4+id*.2,jumpWait:0,flash:0,hit:0,death:0,alert:false,attackAge:null,strikePending:false,burst:0,runCycle:0});}
  function contact(n,p,platforms,segmentHit){if(p.cloak>0)return false;
    if(n.hp<=0||n.fighterStagger>0||n.ramHit||n.dropRoute||n.dropRecovery>0)return false;
    if(n.kind==='mallGiant'||n.kind==='alienBoss'||n.kind==='cityBoss')return false;
    if(n.kind==='mecha')return n.active&&(Math.abs(n.x-p.x)<64&&Math.abs(n.y-p.y)<145||n.waves.some(w=>Math.abs(w.x-p.x)<23&&p.y>n.y-24&&p.y<=n.y+8));
    if(n.kind==='bat')return Bat.contact(n,p);
    // El escudero (mall-watch.js) y el blindado (new-york-war.js) solo golpean al embestir.
    if(n.kind==='squire'||n.kind==='armored')return false;
    if(n.kind==='zombie')return n.phase==='active'&&Math.abs(n.x-p.x)<24&&Math.abs(n.y-p.y)<38&&!platforms.some(s=>segmentHit(n.x,n.y-25,p.x-n.x,p.y-n.y,{x:s.x,y:s.y,w:s.w,h:s.thickness||12,terrain:s.terrain})!==null);
    // A fighter can step inside a gunner's guard. Its shots still hit normally.
    if(p.form==='fighter'&&['rifle','turret','warden','jetSoldier','alien','alienElite','alienPilot','cityAssault','cityGrenadier'].includes(n.kind))return false;
    if(n.kind!=='knife')return Math.abs(n.x-p.x)<25&&Math.abs(n.y-p.y)<42;
    if(!n.strikePending)return false;n.strikePending=false;
    return Math.abs(p.x-n.x)<60&&Math.abs(p.y-n.y)<38&&(p.x-n.x)*n.facing>=-8&&!platforms.some(s=>segmentHit(n.x,n.y-25,p.x-n.x,p.y-n.y,{x:s.x,y:s.y,w:s.w,h:s.thickness||12,terrain:s.terrain})!==null);
  }
  function damage(n,amount){if(!(amount>0))return;if(n.kind==='stormZombie'&&amount>0)n.returnFire=4;if(n.kind==='cityBoss'&&n.invulnerable)return;if((n.kind==='mallGiant'||n.kind==='alienBoss'||n.kind==='cityBoss')&&!n.active)return;if(n.kind==='mecha'&&!n.active)return;if(n.kind==='king'){const K=typeof module!=='undefined'&&module.exports?require('./mausoleum-king'):root.ArcadeMausoleumKing;return K.damage(n,amount);}if(n.hp<=0||n.kind==='zombie'&&!Z.targetable(n))return;n.hp=n.kind==='bat'&&amount>0?0:Math.max(0,n.hp-amount);n.hit=.18;if(!n.hp){n.death=n.kind==='stormZombie'?1.5:n.kind==='bat'?1.6:n.kind==='zombie'?1.3:.8;n.vx=0;}}
  function area(list,x,y,r,amount){for(const n of list){const half=(n.w||28)/2,nx=Math.max(n.x-half,Math.min(n.x+half,x)),ny=Math.max(n.y-(n.h||46),Math.min(n.y,y));if(Math.hypot(x-nx,y-ny)<=r)damage(n,amount);}}
  // La granada de un enemigo también hiere a los suyos, bastante menos que al cazador. Los jefes no la notan.
  const FRIENDLY_BLAST=1,CHIEFS=['stormZombie','mecha','mallGiant','alienBoss','cityBoss','king'];
  function friendlyFire(list,x,y,r){area((list||[]).filter(n=>!n.scriptedAI&&!CHIEFS.includes(n.kind)),x,y,r,FRIENDLY_BLAST);}
  const supported=(platforms,x,y)=>platforms.some(s=>x>s.x&&x<s.x+s.w&&Math.abs(P.surfaceY(s,x)-y)<14);
  // Quien puede caminar se aparta de una granada propia que ya está en el suelo, sin tirarse por el borde.
  const WALKERS=['rifle','knife','alien','alienElite','cityAssault','cityGrenadier'],FUSE=.75;
  function flee(n,p,dt,platforms,bullets){
    if(n.guardPost||!WALKERS.includes(n.kind)||n.frozen>0||n.dropRoute||n.dropRecovery>0||n.jumpRoute)return false;
    const floats=n.kind==='alien'||n.kind==='alienElite';if(!floats&&!n.grounded)return false;
    const g=bullets.find(b=>b.enemy&&b.slot===9&&b.armed&&b.life>0&&b.life<FUSE&&Math.abs(b.floorY-n.y)<40&&Math.abs(n.x-b.x)<(b.blastRadius||Grenades.radius)+(n.w||28)/2+4);
    if(!g)return false;
    const dir=Math.sign(n.x-g.x)||-(n.facing||1),clear=supported(platforms,n.x+dir*26,n.y);
    n.facing=clear?dir:-dir;n.attackAge=null;n.burst=0;n.aimReady=false;n.shot=Math.max(n.shot||0,.35);
    if(floats){n.vx=clear?dir*170:0;n.x=Math.max(30,Math.min(P.WORLD.width-30,n.x+n.vx*dt));n.walkCycle=(n.walkCycle||0)+Math.abs(n.vx)*dt/9;n.anim+=dt;}
    else{const bonus=n.speedBonus;n.speedBonus=1;P.step(n,{left:clear&&dir<0,right:clear&&dir>0,run:true},dt,platforms);n.speedBonus=bonus;n.runCycle=(n.runCycle||0)+Math.abs(n.vx)*dt/72;n.march=(n.march||0)+Math.min(2.4,Math.abs(n.vx)/30)*8*dt;}
    return true;
  }
  // El del cuchillo pelea desde un lado: a esta distancia alcanza al cazador y el cazador a él.
  const KNIFE_GAP=42;
  // A quien ocupa mucho sitio (`wide`) se le alcanza por el cuerpo, no por el centro.
  function melee(list,p,range,amount){for(const n of list){const half=n.wide?n.w/2:0;if(n.hp>0&&Math.abs(n.y-p.y)<55+(n.wide?n.h/2:0)&&Math.abs(n.x-p.x)<range+half&&(n.x-p.x)*p.facing>=-10-half)damage(n,amount);}}
  function wolfCombat(e,p,input,dt,strike){
    const fire=!!input.fire,kick=!!input.kick;
    const pressed=kick&&!p.wolfKickHeld?'kick':fire&&!p.wolfFireHeld?'claw':null;
    p.wolfFireHeld=fire;p.wolfKickHeld=kick;
    if(p.form==='wolf'&&pressed==='kick'&&!p.grounded&&!p.hookHeld&&!p.rope?.surface&&!(p.hurt>0)&&!(p.transform>0)&&e.cooldown<=0){p.rope=null;p.ladder=null;}
    if(p.form!=='wolf'){p.wolfFireHeld=false;p.wolfKickHeld=false;}
    if(p.form!=='wolf'||p.ram||(p.sprinting&&(input.auto?p.ramBuffer>0&&!(p.ramCooldown>0):p.ramCooldown>0||p.ramBuffer>0))||p.rope||p.ladder||p.transform>0||p.hurt>0||e.dead){p.wolfAttack=null;p.wolfQueued=null;p.wolfChain=null;p.claw=0;p.kick=0;return;}
    let a=p.wolfAttack;
    if(a){
      a.age+=dt;p.facing=a.facing;
      // Damage occurs at extension, once per strike, not at the key press.
      if(!a.hit&&a.age>=a.duration*.38){a.hit=true;strike(a.range,a.damage*(p.meleeBonus||p.damageBonus||1),a);}
      if(pressed&&a.stage<3)p.wolfQueued=pressed;
      if(a.age>=a.duration||p.wolfQueued&&a.age>=a.duration*.76){
        p.wolfChain=a.stage<3?{stage:a.stage,remaining:.28}:null;
        p.wolfAttack=null;p.claw=0;p.kick=0;e.cooldown=a.stage===3?.2:0;a=null;
      }
    }else if(p.wolfChain){p.wolfChain.remaining-=dt;if(p.wolfChain.remaining<=0)p.wolfChain=null;}
    if(!a&&e.cooldown<=0){
      const next=p.wolfQueued||pressed||(fire?'claw':null);
      if(next){
        const deliberate=!!(p.wolfQueued||pressed),stage=deliberate&&p.wolfChain?p.wolfChain.stage+1:1;
        const duration=next==='kick'?[.44,.48,.54][stage-1]:[.32,.36,.46][stage-1];
        a=p.wolfAttack={kind:next,stage,age:0,duration,hit:false,facing:p.facing,range:next==='kick'?85+(stage-1)*5:65+(stage-1)*8,damage:(next==='kick'?4:3)+stage-1};
        p.wolfQueued=null;p.wolfChain=null;p.slide=0;e.cooldown=duration;
        p.kickAir=next==='kick'&&!p.grounded;p.kickFacing=p.facing;p.kickDuration=duration;
        if(p.kickAir){p.vx=p.facing*330;p.vy=Math.min(p.vy,40);}
      }
    }
    if(a){p[a.kind==='kick'?'kick':'claw']=Math.max(.001,a.duration-a.age);p[a.kind==='kick'?'claw':'kick']=0;}
  }
  // Blancos grandes de la embestida: se golpean por el cuerpo entero, no por los pies.
  const HEAVY=['mallGiant','alienBoss','cityBoss','mecha'];
  // `extra`: jefes que no están entre los soldados, como {target,x,y,w,h,strike(daño,dirección)}.
  // Si strike devuelve 'stop', el lobo choca y sale rebotado en vez de atravesarlo.
  function ram(e,p,input,dt,platforms,segmentHit,extra=[]){
    p.ramCooldown=Math.max(0,(p.ramCooldown||0)-dt);p.ramBuffer=Math.max(0,(p.ramBuffer||0)-dt);
    const pressed=(input.fire&&!p.ramLatch)||(input.kick&&!p.ramKickLatch);p.ramLatch=!!input.fire;p.ramKickLatch=!!input.kick;
    if(p.form!=='wolf'||p.rope||p.ladder||p.transform>0||p.hurt>0||e.dead){p.ram=null;p.ramBuffer=0;return;}
    if(pressed&&p.sprinting&&p.grounded)p.ramBuffer=.18;
    if(!p.sprinting||!p.grounded)p.ramBuffer=0;
    if(!p.ram&&p.ramBuffer>0&&p.sprinting&&p.grounded&&Math.abs(p.vx)>170&&p.ramCooldown<=0){
      p.ramBuffer=0;p.ram={remaining:.36,dir:p.facing,lastX:p.x,hits:new Set()};p.wolfAttack=null;p.wolfQueued=null;p.wolfChain=null;p.ramCooldown=.75;p.claw=0;p.kick=0;p.slide=0;p.vx=p.facing*520;e.cooldown=.36;p.ramSound=(p.ramSound||0)+1;
    }
    const r=p.ram;if(!r)return;
    const left=Math.min(r.lastX,p.x)-22,right=Math.max(r.lastX,p.x)+22;
    for(const n of e.enemies){
      if(n.hp<=0||!['rifle','turret','knife','alien','alienElite','warden','jetSoldier','zombie','stormZombie'].includes(n.kind)||r.hits.has(n)||Math.abs(n.y-p.y)>44||(n.x-r.lastX)*r.dir< -18||n.x<left-14||n.x>right+14)continue;
      if(platforms.some(s=>segmentHit(p.x,p.y-24,n.x-p.x,n.y-p.y,{x:s.x,y:s.y,w:s.w,h:s.thickness||12,terrain:s.terrain})!==null))continue;
      const hp=n.hp;damage(n,3*(p.meleeBonus||p.damageBonus||1));if(n.hp===hp)continue;
      r.hits.add(n);if(n.kind==='stormZombie'||n.kind==='mecha'||n.kind==='mallGiant'||n.kind==='cityBoss')continue;n.ramHit={age:0,dir:r.dir};n.vy=-150;n.grounded=false;n.ground=null;n.attackAge=null;n.strikePending=false;n.burst=0;n.shot=Math.max(1,n.shot||0);n.death=n.hp<=0?1.1:n.death;
    }
    for(const n of e.enemies)if((HEAVY.includes(n.kind)||n.scriptedAI&&n.w)&&n.active&&n.hp>0&&!r.hits.has(n)&&p.y>n.y-n.h&&p.y-(p.h||46)<n.y&&n.x+n.w/2>=left&&n.x-n.w/2<=right){damage(n,3*(p.meleeBonus||p.damageBonus||1));r.hits.add(n);}
    const king=e.king;if(king&&!r.hits.has(king)&&king.hp>0&&p.y>king.y-king.h&&p.y-(p.h||46)<king.y&&king.x+king.w/2>=left&&king.x-king.w/2<=right){if(damage(king,3*(p.meleeBonus||p.damageBonus||1)))r.hits.add(king);}
    for(const b of extra)if(!r.hits.has(b.target)&&p.y>b.y-b.h&&p.y-(p.h||46)<b.y&&b.x+b.w/2>=left&&b.x-b.w/2<=right){
      const result=b.strike(3*(p.meleeBonus||p.damageBonus||1),r.dir);if(!result)continue;
      r.hits.add(b.target);if(result==='stop'){p.ram=null;p.vx=-r.dir*170;return;}
    }
    r.lastX=p.x;r.remaining-=dt;if(r.remaining<=0||r.blocked||!p.grounded)p.ram=null;
  }
  function jumpRoute(n,goal,platforms,dir,edge){
    const candidates=platforms.filter(s=>s.w>=32&&s.y>=n.y-75&&s.y<=n.y+12&&(goal.y<n.y-40?s.y<n.y-20:edge&&Math.abs(s.y-n.y)<13&&(s.x+s.w/2-n.x)*dir>0));
    for(const s of candidates.sort((a,b)=>Math.abs(a.x+a.w/2-goal.x)-Math.abs(b.x+b.w/2-goal.x))){
      const x=Math.max(s.x+16,Math.min(s.x+s.w-16,n.x+dir*55));
      if(Math.abs(x-n.x)>100)continue;
      const probe={...n,ground:null,rope:null,ladder:null,jumps:0,buffer:0};
      for(let i=0;i<120;i++){
        P.step(probe,{left:probe.x>x+4,right:probe.x<x-4,jumpPressed:i===0},1/120,platforms);
        if(i>2&&probe.grounded){if(probe.ground===s)return{x,platform:s};break;}
      }
    }
    return null;
  }
  // Choose a supported landing outside the space the player may cross during the fall.
  function landingX(n,p,route,preferred){
    const {left,right,y}=route,x=Math.max(left,Math.min(right,preferred));
    if(p.y<n.y-(n.h||46)||p.y-(p.h||46)>y)return x;
    const speed=Math.max(60,n.vy||0),height=Math.max(0,y-n.y);
    const seconds=2*height/(speed+Math.sqrt(speed*speed+2100*height));
    const ahead=p.x+(p.vx||0)*seconds;
    const gap=((p.w||24)+(n.w||24))/2+44;
    const leftLimit=Math.min(p.x,ahead)-gap,rightLimit=Math.max(p.x,ahead)+gap;
    if(x<=leftLimit||x>=rightLimit)return x;
    const canLeft=left<=leftLimit,canRight=right>=rightLimit;
    if(canLeft&&(!canRight||Math.abs(n.x-leftLimit)<=Math.abs(n.x-rightLimit)))return leftLimit;
    return canRight?rightLimit:null;
  }
  function planDrop(n,p,goal,platforms){
    const upper=n.ground||platforms.find(s=>Math.abs(P.surfaceY(s,n.x)-n.y)<1&&n.x>=s.x&&n.x<=s.x+s.w);
    if(!upper||upper.solid||upper.kind==='ground')return null;
    const inset=(n.w||24)/2+3;
    let best=null,bestCost=Infinity;
    for(const lower of platforms){
      if(lower===upper||lower.y<=n.y+10||lower.y>n.y+360||lower.x>n.x+180||lower.x+lower.w<n.x-180)continue;
      const lowerLeft=Math.max(lower.x+inset,inset+8),lowerRight=Math.min(lower.x+lower.w-inset,P.WORLD.width-inset-8);
      const launchLeft=Math.max(upper.x+inset,lowerLeft),launchRight=Math.min(upper.x+upper.w-inset,lowerRight);
      if(launchLeft>launchRight)continue;
      const y=P.surfaceY(lower,Math.max(launchLeft,Math.min(launchRight,n.x)));
      // On a narrow upper ledge the last part of the sidestep can happen in the air.
      const drift=Math.min(40,Math.max(0,Math.min(y,p.y-(p.h||46))-n.y)*.3);
      const route={left:Math.max(lowerLeft,launchLeft-drift),right:Math.min(lowerRight,launchRight+drift),y};
      const x=landingX(n,p,route,n.x);
      if(x===null)continue;
      const cost=y-n.y+Math.abs(n.x-x)+.15*Math.abs(goal.x-x);
      if(cost<bestCost){best={...route,x,takeoff:Math.max(launchLeft,Math.min(launchRight,x))};bestCost=cost;}
    }
    return best;
  }
  // El fusilero de delante conserva su puesto. El siguiente frena o da un
  // paso atrás en la misma plataforma, sin usar los saltos de persecución.
  function firingLineDirection(n,playerX,list,direction){
    const toward=Math.sign(playerX-n.x),distance=Math.abs(playerX-n.x);
    if(!toward)return direction;
    const spacing=40,deck=n.ground,inset=n.w/2+4;
    const left=Math.max(deck.x+inset,n.w/2+8),right=Math.min(deck.x+deck.w-inset,P.WORLD.width-n.w/2-8);
    let nearest=Infinity,behind=0;
    for(const ally of list){
      if(ally===n||ally.kind!=='rifle'||ally.scriptedAI||ally.hp<=0||!ally.grounded||ally.ground!==deck)continue;
      const gap=(ally.x-n.x)*toward;
      if(gap<0||(gap===0&&ally.id>n.id)){
        if(ally.alert&&!ally.guardPost)behind++;
      }else if(gap<=distance)nearest=Math.min(nearest,gap);
    }
    const room=nearest-spacing,braking=n.vx*n.vx/3400;
    const rearSpace=toward>0?n.x-left:right-n.x,frontSpace=toward>0?right-n.x:n.x-left;
    if(room< -3&&rearSpace>braking+1)return -toward;
    if(room<=braking+2)return 0;
    // Junto al borde trasero es el primero quien abre espacio para la fila.
    if(behind&&rearSpace+2<behind*spacing&&frontSpace>braking+2&&distance>spacing+braking)return toward;
    return direction;
  }
  function update(list,p,elapsed,platforms,bullets,segmentHit,noises=[],view){
    let preparing=list.find(n=>n.hp>0&&n.throwAge!=null);
    for(const n of list){
      if(n.scriptedAI)continue;
      if(n.fighterStagger>0&&n.hp>0){
        const step=Math.min(n.fighterStagger,elapsed);
        n.fighterStagger-=step;n.hit=Math.max(0,(n.hit||0)-elapsed);
        // Keep ground support and walls authoritative during the brief recoil.
        if(!['jetSoldier','alienPilot','bat'].includes(n.kind)&&n.grounded!==undefined){
          n.vx=n.fighterPush;P.step(n,{},step,platforms);
        }
        continue;
      }
      if(p.cloak>0&&n.hp>0&&!n.ramHit){n.throwAge=null;if(n.kind==='mecha'||n.kind==='stormZombie')n.hit=Math.max(0,n.hit-elapsed);n.alert=false;n.memory=0;n.strikePending=false;n.flash=0;n.vx=0;n.shot=Math.max(n.shot||0,.3);continue;}
      const dt=elapsed*(n.sticky>0?.45:1);
      if(n.kind==='mallGiant'||n.kind==='alienBoss'||n.kind==='cityBoss')continue;
      if(n.enteringFromRear&&Number.isFinite(view?.left)&&n.hp>0&&!n.ramHit&&!n.frozen&&!n.hit){
        if(n.x<view.left+38){
          const speed=Math.max(175,(p.vx||0)+95);
          n.x+=speed*dt;n.vx=speed;n.facing=1;n.anim=(n.anim||0)+dt;n.runCycle=(n.runCycle||0)+speed*dt/58;
          if(n.kind==='jetSoldier')n.y=n.homeY+Math.sin(n.anim*2.3)*15;
          else{const floor=platforms.find(pl=>pl.kind==='ground'&&n.x>=pl.x&&n.x<=pl.x+pl.w);if(floor)n.y=P.surfaceY(floor,n.x);}
          continue;
        }
        n.enteringFromRear=false;
      }
      if(n.grenadier&&(!preparing||preparing===n)&&Grenades.soldier(n,p,dt,bullets,view)){preparing=n;continue;}
      if((typeof module!=='undefined'&&module.exports?require('./expansion-enemies'):root.ArcadeExpansionEnemies)?.update(n,p,dt,platforms,bullets))continue;
        if(n.kind==='mecha'){if(n.frozen>0&&n.hp>0){n.hit=Math.max(0,n.hit-dt);n.frozen=Math.max(0,n.frozen-dt);continue;}(typeof module!=='undefined'&&module.exports?require('./air-mecha'):root.ArcadeAirMecha).update(n,p,dt,bullets,view);continue;}
      n.strikePending=false;
      n.hit=Math.max(0,n.hit-dt);n.flash=Math.max(0,n.flash-dt);
      if(n.ramHit){
        const hit=n.ramHit;n.dropRoute=null;n.dropRecovery=0;hit.age+=dt;n.hurt=hit.age<.3?.2:0;n.hitDirection=hit.dir;
        P.step(n,{},dt,platforms);n.hurt=0;
        if(n.hp<=0){n.death=n.grounded?Math.max(0,n.death-dt):Math.max(.65,n.death-dt);if(n.death<=0)n.ramHit=null;}
        else if(hit.age>.55&&n.grounded){n.ramHit=null;n.shot=Math.max(n.shot,1);}
        continue;
      }
      if(n.hp>0&&flee(n,p,dt,platforms,bullets))continue;
      if(['alien','alienElite','alienPilot'].includes(n.kind)&&(typeof module!=='undefined'&&module.exports?require('./space-world'):root.ArcadeSpaceWorld).enemyUpdate(n,p,dt,bullets,view))continue;
      if(['cityAssault','cityGrenadier'].includes(n.kind)&&(typeof module!=='undefined'&&module.exports?require('./new-york-world'):root.ArcadeNewYorkWorld).enemyUpdate(n,p,dt,bullets,platforms))continue;
      if(n.kind==='stormZombie'&&!(n.frozen>0)){(typeof module!=='undefined'&&module.exports?require('./storm-zombie'):root.ArcadeStormZombie).update(n,p,dt,bullets,view);continue;}
      if(n.kind==='bat'&&n.hp<=0){Bat.update(n,p,dt);continue;}
      if(n.hp<=0){n.death=Math.max(0,n.death-dt);continue;}
      if(n.frozen>0){n.frozen=Math.max(0,n.frozen-dt);if(n.kind!=='bat')n.vx=0;continue;}
      if(n.kind==='bat'){Bat.update(n,p,dt);continue;}
      if(n.kind==='zombie'){Z.update(n,p,dt,platforms,bullets);continue;}
      const dx=p.x-n.x,dy=p.y-n.y,distance=Math.hypot(dx,dy);
      const turret=n.kind==='turret',obstructed=platforms.some(s=>!cover(s)&&(!turret||blocksShot({fromTurret:true},s))&&segmentHit(n.x,n.y-34,dx,p.y-25-(n.y-34),{x:s.x,y:s.y,w:s.w,h:s.thickness||12,terrain:s.terrain})!==null);
      const seen=distance<(turret?TURRET.range:480)*tune('enemies.sight',1)&&Math.abs(dy)<(turret?TURRET.verticalRange:160)&&dx*n.facing>=-18&&!obstructed;
      const footRadius=p.grounded&&Math.abs(p.vx)>170?220:p.grounded&&Math.abs(p.vx)>80?90:p.landing>0?160:0;
      // The running engine is audible even while hovering. This local sense is
      // for soldiers only; it must not wake bosses through the encounter noises.
      const jetRadius=p.jetpack&&p.fuel>0&&p.form!=='wolf'?280:0;
      const hearingRadius=Math.max(footRadius,jetRadius);
      let heard=hearingRadius>0&&distance<hearingRadius;
      let heardAt=heard?{x:p.x,y:p.y}:null;
      for(const sound of noises)if(Math.hypot(n.x-sound.x,n.y-sound.y)<sound.radius){heard=true;heardAt=sound;break;}
      const wasAlert=!!n.alert||(n.memory||0)>0;
      n.memory=Math.max(0,(n.memory||0)-dt);
      if(seen||heard||n.hit>0){n.memory=5;n.lastKnown=seen||n.hit>0?{x:p.x,y:p.y}:{x:heardAt.x,y:heardAt.y};}
      n.alert=n.memory>0;n.awareness=seen?'sight':heard?'sound':n.alert?'search':'idle';
      // A fresh alert always grants one full second to react, including after
      // a long idle period. Sustained sound must not restart this countdown.
      n.shot=n.alert&&!wasAlert?1:Math.max(0,n.shot-dt);n.jumpWait=Math.max(0,n.jumpWait-dt);
      if(n.dropRoute||n.dropRecovery>0){
        const route=n.dropRoute;
        if(route){
          // Keep the selected lane unless the player moves into it after takeoff.
          route.x=landingX(n,p,route,route.x)??route.x;
          P.step(n,{left:n.x>route.x+3,right:n.x<route.x-3},dt,platforms);
          if(n.grounded){n.dropRoute=null;n.dropRecovery=.4;}
        }else{
          n.dropRecovery=Math.max(0,n.dropRecovery-dt);
          P.step(n,{},dt,platforms);
        }
        n.shot=Math.max(n.shot,.25);
        continue;
      }
      if(n.kind==='turret'){
        P.step(n,{},dt,platforms);n.vx=0;
        if(n.alert&&Math.abs(dx)>2)n.facing=Math.sign(dx);
        n.turretAim=turretAim(n,n.alert?p:{x:n.x+n.facing*400,y:n.y-3.22});
        if(!seen||n.hit>0){n.aimReady=false;n.burst=0;n.shot=Math.max(n.shot,.35);continue;}
        n.aimReady=true;
        if(n.shot<=0){const aim=n.turretAim;
          if(!platforms.some(s=>!cover(s)&&blocksShot({fromTurret:true},s)&&segmentHit(n.x,n.y-29,aim.x-n.x,aim.y-(n.y-29),{x:s.x,y:s.y,w:s.w,h:s.thickness||12,terrain:s.terrain})!==null)){
            n.flash=.09;n.burst++;n.shot=n.burst<5?.14:2.1;
            bullets.push({x:aim.x,y:aim.y,vx:aim.dx*TURRET.speed*tune('enemies.bullet',1),vy:aim.dy*TURRET.speed*tune('enemies.bullet',1),life:TURRET.life,enemy:true,fromSoldier:true,fromTurret:true,damage:Dano.foe.turret});
            if(n.burst>=5)n.burst=0;
          }
        }continue;
      }
      if(n.kind==='knife'&&n.attackAge!==null){
        if(n.hit>0){n.attackAge=null;n.shot=Math.max(n.shot,.6);}
        else{const before=n.attackAge;n.attackAge+=dt;n.strikePending=before<.24&&n.attackAge>=.24;n.vx=0;P.step(n,{},dt,platforms);if(n.attackAge>=.65||n.attackAge>=.3&&Math.abs(dx)<KNIFE_GAP-8)n.attackAge=null;continue;}
      }
      if(n.kind==='knife'&&seen&&Math.abs(dx)<54&&Math.abs(dy)<36&&n.grounded&&n.shot<=0){n.attackAge=0;n.sidestep=0;n.shot=1.3;n.facing=Math.sign(dx)||n.facing;n.vx=0;continue;}
      const goal=n.lastKnown||{x:n.x,y:n.y},goalDy=goal.y-n.y;
      if(n.grounded){n.jumpRoute=null;n.standing=(n.standing||0)+dt;}else n.standing=0;
      const route=!n.holdDeck&&!n.guardPost&&n.alert&&goalDy>45&&n.grounded?planDrop(n,p,goal,platforms):null;
      let target=route?.takeoff??n.jumpRoute?.x??goal.x;
      const drop=!!route&&n.jumpWait===0&&Math.abs(n.x-target)<=5&&Math.abs(n.vx)<35;
      const stop=route?Math.max(2,n.vx*n.vx/3400):n.jumpRoute?4:Math.abs(goalDy)>45?12:seen?(n.kind==='knife'?KNIFE_GAP+n.vx*n.vx/3400+Math.max(0,(p.vx||0)*Math.sign(n.x-p.x))*.12:130):12;
      // Con un carro de por medio no se pega a la chapa: dispara desde el otro lado.
      const side=Math.sign(n.x-p.x),shelter=seen&&n.kind==='rifle'&&!route&&!n.jumpRoute?platforms.filter(s=>cover(s)&&(s.x+s.w/2-p.x)*side>0&&(n.x-s.x-s.w/2)*side>0&&Math.abs(n.y-s.y-(s.thickness||12))<30):[];
      const back=shelter.length?Math.max(...shelter.map(s=>side>0?s.x+s.w-p.x:p.x-s.x))+46:0;
      let move=!n.guardPost&&n.alert&&Math.abs(target-n.x)>Math.max(stop,back),dir=Math.sign(target-n.x);
      const edge=move&&!platforms.some(s=>Math.abs(P.surfaceY(s,n.x)-n.y)<3&&n.x+dir*24>s.x&&n.x+dir*24<s.x+s.w);
      let jump=false;
      if(!n.holdDeck&&!n.guardPost&&!route&&n.alert&&n.grounded&&n.jumpWait===0&&n.standing>.4&&(goalDy< -40||edge)){
        n.jumpRoute=jumpRoute(n,goal,platforms,dir,edge);jump=!!n.jumpRoute;
        n.jumpWait=jump?1.8:.7;
        if(jump){target=n.jumpRoute.x;dir=Math.sign(target-n.x);move=Math.abs(target-n.x)>4;}
      }
      if(n.grounded&&edge&&!jump&&!route)move=false;
      // Si quedan uno encima del otro, el del cuchillo retrocede; acorralado, sale por el otro lado.
      if(n.kind==='knife'&&n.alert&&n.grounded&&!route&&!jump&&Math.abs(dy)<45&&(Math.abs(dx)<KNIFE_GAP-8||n.sidestep&&Math.abs(dx)<KNIFE_GAP)){
        n.sidestep||=dx?-Math.sign(dx):-(p.facing||1);
        if(!supported(platforms,n.x+n.sidestep*26,n.y)||n.x+n.sidestep*26<20||n.x+n.sidestep*26>P.WORLD.width-20)n.sidestep*=-1;
        dir=n.sidestep;move=true;
      }else n.sidestep=0;
      if(n.kind==='rifle'&&seen&&n.ground&&n.grounded&&!n.guardPost&&!n.jumpRoute&&!route&&!jump&&Math.abs(goalDy)<=45){
        dir=firingLineDirection(n,p.x,list,move?dir:0);
        move=dir!==0;
      }
      P.step(n,{left:move&&dir<0,right:move&&dir>0,run:n.kind==='knife'&&!route,down:drop,jumpPressed:drop||jump},dt,platforms);
      if(drop&&n.dropping){n.dropRoute=route;n.jumpWait=1.2;n.flash=0;continue;}
      n.runCycle+=Math.abs(n.vx)*dt/72;
      if(n.alert&&Math.abs(goal.x-n.x)>2)n.facing=Math.sign(goal.x-n.x);
      const sx=n.x+n.facing*20,sy=n.y-28,tx=p.x-sx,ty=p.y-25-sy,d=Math.hypot(tx,ty)||1;
      const blocked=platforms.some(s=>!cover(s)&&segmentHit(sx,sy,tx,ty,{x:s.x,y:s.y,w:s.w,h:s.thickness||12,terrain:s.terrain})!==null);
      // aimReady: solo falta que acabe la cuenta atrás para disparar (lo lee aimWarning).
      n.aimReady=n.kind!=='knife'&&seen&&d<430&&!blocked;
      if(n.aimReady&&n.shot<=0){const pace=190*tune('enemies.bullet',1);n.shot=1.65*tune('enemies.reload',1);n.flash=.16;bullets.push({x:sx,y:sy,vx:tx/d*pace,vy:ty/d*pace,life:2.5,enemy:true,fromSoldier:true,damage:Dano.foe.rifle});}
    }
  }
  // Aviso de disparo: 0 mientras no hay peligro y sube hasta 1 durante los
  // últimos AIM_WARNING segundos antes de que el soldado o la torreta abran fuego.
  // Valor puro para el dibujo; no cambia tiempos ni daño. La torreta solo avisa
  // del primer tiro de cada ráfaga.
  const AIM_WARNING=.3;
  function aimWarning(n){
    if(!n||!n.aimReady||!(n.hp>0)||!n.alert||n.frozen>0||n.ramHit||n.dropRoute||n.dropRecovery>0)return 0;
    if(n.kind==='turret'&&n.burst>0)return 0;
    return n.shot<AIM_WARNING?Math.max(0,Math.min(1,1-n.shot/AIM_WARNING)):0;
  }
  const api={AIM_WARNING,aimWarning,TURRET,blocksShot,turretAim,create,createSoldier,damage,area,friendlyFire,flee,KNIFE_GAP,melee,ram,wolfCombat,update,contact};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ArcadeEnemies=api;
})(typeof window!=='undefined'?window:globalThis);
