(function(root){
  'use strict';const Dano=typeof module!=='undefined'&&module.exports?require('./dano.js'):root.ArcadeDamage;
  const Grenades=typeof module!=='undefined'&&module.exports?require('./grenades'):root.ArcadeGrenades;
  const common=typeof module!=='undefined'&&module.exports,A=common?require('./arsenal.js'):root.ArcadeArsenal,E=common?require('./encounter.js'):root.ArcadeEncounter,V=common?require('./powers.js'):root.ArcadePowers,N=common?require('./enemies.js'):root.ArcadeEnemies,T=common?require('./city-tank.js'):root.ArcadeCityTank;
  function create(inventory){return{inventory,won:true,hp:Dano.LIFE,maxHp:Dano.LIFE,invincible:0,dead:false,cooldown:0,flash:0,bullets:[],explosions:[],debris:[],enemies:[],boss:{active:false,hp:0},finalBoss:{active:false,hp:0}};}
  const Prize=common?require('./arsenal-prize'):root.ArcadeArsenalPrize;
  const Gold=common?require('./arsenal-key'):root.ArcadeGoldenKey;
  const Cars=common?require('./wrecked-cars'):root.ArcadeWreckedCars;
  const K=common?require('./mausoleum-king'):root.ArcadeMausoleumKing;
  const Impact=common?require('./impact-effects.js'):root.ArcadeImpact;
  function cityEnemies(defeated=[]){
    const level=common?require('./level-two.js'):root.ArcadeLevelTwo;
    const {buildings,barricades,platforms,bridges}=level.geometry(),physics=common?require('./physics.js'):root.ArcadePhysics;
    // Keep the original five IDs stable so existing saves retain their defeated soldiers.
    const spawns=[1150,2300,3850,5600,7400,1510,2810,3450,4620,5250,6580,7950].map(x=>({x,y:physics.surfaceY(platforms[0],x),facing:-1}));
    for(const [building,floor] of [[0,0],[2,1],[4,2],[6,0],[7,1],[9,2],[11,0],[12,3]]){
      const deck=buildings[building].decks[floor];
      spawns.push({x:deck.x+deck.w*.55,y:deck.y,facing:-1});
    }
    for(const b of barricades)for(const [i,index]of b.guardLedges.entries()){const deck=b.platforms[index];spawns.push({x:deck.x+deck.w*.5,y:deck.y,facing:i?1:-1,guardPost:b.id});}
    for(const bridge of bridges){const x=bridge.x+bridge.w*.57;spawns.push({x,y:physics.surfaceY(bridge,x),facing:-1,kind:'turret',guardPost:'city-bridge'});}
    return spawns.map((spawn,id)=>{const kind=spawn.kind||([7,14,18].includes(id)?'turret':[5,8,10,16].includes(id)?'knife':'rifle');const n=N.createSoldier({...spawn,kind,grenadier:kind==='rifle'&&id%3===1},id);if(defeated.includes(id))n.hp=0;return n;});
  }
  // Las explosiones enemigas también castigan los vehículos cercanos, menos que las propias.
  function scorch(e,b,radius){
    Cars.blast(e.cars,b.x,b.y,radius,b,Cars.ENEMY_BLAST,e.onWreck);
    for(const box of e.streetTargets||[]){
      if(!box.vehicle)continue;
      const dx=b.x-Math.max(box.x,Math.min(b.x,box.x+box.w)),dy=b.y-Math.max(box.y,Math.min(b.y,box.y+box.thickness));
      if(Math.hypot(dx,dy)<=radius)box.impact(b,Cars.ENEMY_BLAST,b);
    }
  }
  function hit(x,y,dx,dy,box,padding=0){return E.segmentHit(x,y,dx,dy,{...box,h:box.h||box.thickness||12},padding);}
  // Quien lleva un escudo alzado (`shielded`) para de frente las balas: solo pasa una quinta parte.
  function pierce(n,b){if(!n.shielded||!(n.hp>0)||b.vx*(n.facing||1)>=0)return 1;n.block=.16;return .2;}
  function strike(e,target,damage){if(target===e.tank)T.damage(target,damage);else if(target===e.king)K.damage(target,damage);else N.damage(target,damage);}
  // Un zombi que aún no ha salido de la tierra no recibe disparos.
  function untouchable(n){return n.kind==='zombie'&&n.spawnType!=='sleep'&&(n.phase==='dormant'||n.phase==='waking'&&n.wakeAge<=.72);}
  // direct: blanco que recibió el misil de lleno. Se lleva `impact` en lugar de la onda expansiva (misma regla que encounter.js).
  function area(e,x,y,r,damage,direct=null,impact=damage){
    N.area([...e.enemies,...(K.targetable(e.king)?[e.king]:[])].filter(n=>n!==direct),x,y,r,damage);
    const t=e.tank;if(t&&t!==direct&&Math.hypot(x-Math.max(t.x-t.w/2,Math.min(t.x+t.w/2,x)),y-Math.max(t.y-t.h,Math.min(t.y,y)))<=r)T.damage(t,damage);
    if(direct)strike(e,direct,impact);
  }
  function melee(e,p,range,damage){N.melee(e.enemies,p,range,damage);if(K.targetable(e.king)){const b=K.box(e.king);if(Math.abs(e.king.x-p.x)<range+b.w/2&&(e.king.x-p.x)*p.facing>=-b.w/2&&p.y>b.y&&p.y-(p.h||46)<b.y+b.h)K.damage(e.king,damage);}const t=e.tank;if(t&&Math.abs(t.x-p.x)<range+t.w/2&&p.y>t.y-t.h&&p.y-(p.h||46)<t.y&&(t.x-p.x)*p.facing>=-t.w/2)T.damage(t,damage);}
  // Cuchillo, hacha, garras, puños y embestida abollan los vehículos igual que las balas: la mitad de
  // lo que quitan a un enemigo, con su marca, sus chispas y el sonido de la chapa.
  const DENT=.5;
  function vehicles(e){
    return[...(e.cars||[]).filter(c=>c.hp>0).map(c=>{const y=Math.min(...c.platforms.map(s=>s.y));
      return{key:c,x:c.x,y,w:c.w,thickness:c.y-y,impact:(shot,amount,at)=>e.damageCar?.(c.id,shot,amount,at)};}),
      ...(e.streetTargets||[]).filter(b=>(b.vehicle||b.breakable)&&b.hp!==0).map(b=>({key:b.key||b,x:b.x,y:b.y,w:b.w,thickness:b.thickness,impact:(...hit)=>b.impact(...hit)}))];
  }
  function dent(e,p,box,x,damage,onShot){
    const y=Math.max(box.y+4,Math.min(box.y+box.thickness-4,p.y-26));
    box.impact(null,damage*DENT,{x,y,vx:p.facing||1});E.chip(e,x,y,{kind:'deck'});onShot?.({x,y},'armorImpact');
  }
  function meleeVehicles(e,p,range,damage,onShot){
    const dir=p.facing||1,near=p.x-dir*10,far=p.x+dir*range,left=Math.min(near,far),right=Math.max(near,far);let landed=false;
    for(const box of vehicles(e)){
      if(p.y<=box.y+2||p.y-(p.h||46)>=box.y+box.thickness||box.x>right||box.x+box.w<left)continue;
      dent(e,p,box,Math.max(box.x,Math.min(box.x+box.w,p.x+dir*Math.min(range,24))),damage,onShot);landed=true;
    }
    return landed;
  }
  // En los mapas largos solo piensan los enemigos que pueden llegar a verse, y solo cuentan los apoyos que les
  // quedan cerca: los demás siguen donde estaban. Sin esto, cuarenta soldados a media ciudad gastan media jugada.
  const SPAN=1700,CELL=400;let crowd=[],zone=null;
  function nearby(platforms,x){
    const cell=Math.floor(x/CELL);
    if(zone?.from===platforms&&zone.size===platforms.length&&zone.cell===cell&&zone.last===platforms[platforms.length-1])return zone.list;
    const left=(cell-.5)*CELL-SPAN-500,right=(cell+1.5)*CELL+SPAN+500;
    zone={from:platforms,size:platforms.length,cell,last:platforms[platforms.length-1],list:platforms.filter(s=>s.x<right&&s.x+s.w>left)};return zone.list;
  }
  function awake(enemies,x){
    crowd.length=0;for(const n of enemies)if(Math.abs(n.x-x)<SPAN||n.hp<=0&&n.death>0)crowd.push(n);
    return crowd.length===enemies.length?enemies:crowd;
  }
  function advanceWeapon(e,dt){
    e.flash=Math.max(0,e.flash-dt);
    if(e.weaponAction)e.weaponAction.age+=dt;
  }
  function advanceImpacts(e,dt,platforms){
    e.explosions=e.explosions.filter(b=>(b.life-=dt)>0);
    E.updateDebris(e,dt,platforms);
  }
  function update(e,p,input,dt,platforms,powers,profile,view,onShot){
    A.carry(e.inventory);if(e.dead)return;
    E.applyFallDamage(e,p);if(e.dead)return;
    const firstNewBullet=e.bullets.length,previousCast=p.castAim;
    T.update(e.tank,p,dt*(e.tank?.hp>0&&e.tank.sticky>0?.45:1),e.bullets,e.explosions,view);
    e.invincible=Math.max(0,e.invincible-dt);p.hurt=Math.max(0,(p.hurt||0)-dt);
    K.update(e.king,p,dt*(K.targetable(e.king)&&e.king.sticky>0?.45:1),(x,amount)=>E.hurtPlayer(e,p,x,false,amount),e.enemies,platforms);
    A.tickRobot(e,dt);e.cooldown=Math.max(0,e.cooldown-dt);advanceWeapon(e,dt);
    const action=e.weaponAction;
    const Z=common?require('./zombie-form'):root.ArcadeZombieForm;Z.combat(e,p,input,dt,platforms);
    const t=e.tank;N.ram(e,p,input,dt,platforms,E.segmentHit,(t?.hp>0?[{target:t,x:t.x,y:t.y,w:t.w,h:t.h,strike(d){T.damage(t,d);return true;}}]:[]).concat(p.form==='wolf'?vehicles(e).map(b=>({target:b.key,x:b.x+b.w/2,y:b.y+b.thickness,w:b.w,h:b.thickness,strike(d,dir){dent(e,p,b,dir>0?b.x:b.x+b.w,d,onShot);return true;}})):[]));
    if(action?.melee&&!action.hitApplied&&action.age>=action.duration*(action.melee.contact??.28)){
      action.hitApplied=true;
      if(action.fighter){
        const targets=[...e.enemies,e.tank,K.targetable(e.king)?e.king:null];
        const landed=E.fighterContact(e,p,targets,platforms,(n,d)=>strike(e,n,d),null,
          n=>n===e.tank||n===e.king||n.scriptedAI||['mecha','mallGiant','alienBoss','cityBoss'].includes(n.kind));
        if(!landed&&!(p.hurt>0)&&!p.ladder&&!p.rope)meleeVehicles(e,p,action.melee.range,action.melee.damage,onShot);
        if(landed&&onShot)onShot(p.fighterImpact,p.fighterKick?'kick':'punch');
      }else if(!['wolf','zombie','fighter'].includes(p.form)&&!p.rope&&!p.ladder&&e.inventory.selected===action.slot){
        melee(e,p,action.melee.range,action.melee.damage);meleeVehicles(e,p,action.melee.range,action.melee.damage,onShot);
      }
    }
    N.wolfCombat(e,p,input,dt,(range,damage)=>{melee(e,p,range,damage);meleeVehicles(e,p,range,damage,onShot);});
    A.startAttack(e,p,input,onShot);
    const message=V.update(powers,e,p,profile,input.power,dt,platforms,view);
    const noises=e.explosions.filter(b=>b.life>.35).map(b=>({x:b.x,y:b.y,radius:600}));if(e.flash>0)noises.push({x:p.x,y:p.y,radius:A.noiseRadius(e.inventory.selected)});
    const around=nearby(platforms,p.x);N.update(awake(e.enemies,p.x),p,dt,around,e.bullets,E.segmentHit,noises,view);
    // Report each discharge at its muzzle, before the first collision can remove it.
    if(onShot){
      if(p.form==='zombie'&&p.castAim&&p.castAim!==previousCast)onShot(Z.castOrigin(p),'plasma');
      let previous;
      for(let i=firstNewBullet;i<e.bullets.length;i++){
        const b=e.bullets[i];
        if(b.tankShell||b.tankMissile||b.slot===7||b.slot===8||b.slot===9)continue;
        if(previous&&b.x===previous.x&&b.y===previous.y&&b.slot===previous.slot)continue;
        previous=b;
        const sound=b.eyeRay||b.zombiePlasma||b.stormRay?'plasma':b.slot===6?'rocket':b.slot===4?'shotgun':b.slot===3?'pistol':'rifle';
        onShot(b,Gold.sound(sound,p));
      }
    }
    // Blancos del Sabueso y de la Lapa: los mismos que admiten daño de bala, con la misma caja.
    const prey=e.bullets.some(b=>b.guided||b.limpet||b.fire||b.flame)?[...e.enemies.filter(n=>!untouchable(n)),...(e.tank?.hp>0?[e.tank]:[]),...(K.targetable(e.king)?[e.king]:[])]:[];
    const preyBox=n=>n===e.tank?T.box(n):n===e.king?K.box(n):E.bodyBox(n);
    const clear=(x0,y0,x1,y1)=>!platforms.some(pl=>N.blocksShot({x:x0,y:y0,vx:x1-x0,vy:y1-y0},pl)&&hit(x0,y0,x1-x0,y1-y0,pl)!==null);
    for(const b of e.bullets){
      if(b.life<=0||Gold.flame(b,e.bullets,prey,dt,preyBox))continue;
      T.steer(b,dt);if(b.guided)Prize.steer(b,prey,dt,{box:preyBox,clear});
      if(b.slot===9&&b.limpet)E.stepGrenade(b,dt,platforms,prey,preyBox);
      else if(b.slot===9)E.stepGrenade(b,dt,b.enemy?platforms:[...platforms,...(e.tank?.hp>0?[T.box(e.tank)]:[]),...(K.targetable(e.king)?[K.box(e.king)]:[])]);
      else{
        const travel=Math.min(dt,b.life);b.vy+=(b.gravity||0)*travel;const dx=b.vx*travel,dy=b.vy*travel;let contact=null,target=null,contactPlatform=null;
        for(const pl of around){if(!N.blocksShot(b,pl))continue;const t=hit(b.x,b.y,dx,dy,pl);if(t!==null&&(contact===null||t<contact)){contact=t;target=null;contactPlatform=pl;}}
        if(!b.fromPolice)for(const box of e.streetTargets||[]){
          if(b.enemy&&!box.police&&!box.vehicle||box.police?.hp===0||box.hp===0)continue;
          // A quien todavía no se ha unido no lo alcanzan los disparos lejanos del cazador.
          if(!b.enemy&&box.police?.joined===false)continue;
          const t=hit(b.x,b.y,dx,dy,box);
          // Lo que está sobre la acera (`through`) recibe el daño sin tapar el disparo.
          if(box.through){if(t!==null)box.impact(b.carShot??b,1,b);continue;}
          // Un vehículo cubre de las balas enemigas, pero ni las ahoga en el cañón ni protege a quien está delante de él.
          if(b.enemy&&box.vehicle&&(t===0||Math.abs(p.x-box.x-box.w/2)<box.w/2+(p.w||24)/2))continue;
          if(t!==null&&(contact===null||t<contact)){contact=t;target=null;contactPlatform=box;}
        }
        for(const n of b.enemy?(p.cloak>0?[]:[p]):[...e.enemies,...(e.tank?[e.tank]:[]),...(K.targetable(e.king)?[e.king]:[])]){if(n!==p&&n.hp<=0||untouchable(n))continue;const boxes=n===e.tank?[T.box(n),T.crewBox(n)].filter(Boolean):[n===p?E.bodyBox(n):E.shotBox(n)];for(const box of boxes){const t=hit(b.x,b.y,dx,dy,box,3);if(t!==null&&(contact===null||t<contact)){contact=t;target=n;contactPlatform=null;}}}
        b.x+=dx*(contact??1);b.y+=dy*(contact??1);b.life=contact===null?b.life-travel:0;
        contactPlatform?.impact?.(b.carShot??b,b.enemy?Cars.ENEMY:1,b);
        if(contactPlatform?.kind==='wreck')e.damageCar?.(contactPlatform.car,b.carShot??b,b.enemy?Cars.ENEMY:1,b);
        if(target===p){if(A.reflect(p,b))continue;if(!b.tankShell&&!b.tankMissile)E.hurtPlayer(e,p,b.x-b.vx*.05,true,b.damage||Dano.foe.rifle);}
        else if(target&&b.slot!==6){const k=pierce(target,b);strike(e,target,(b.damage||1)*k);if(k<1&&target.hp>0)target.hit=0;}
        else if(target)b.struck=target;
        else if(contact!==null&&b.slot!==6&&!b.zombiePlasma)E.chip(e,b.x,b.y,{kind:'deck'});
      }
      if(b.zombiePlasma){b.age+=dt;if(b.life<=0)e.explosions.push(Impact.create(b.x,b.y,24,'plasma'));}
      if(b.life<=0&&!b.enemy&&(b.slot===6||b.slot===9)){
        const radius=b.slot===6?95:85;Cars.blast(e.cars,b.x,b.y,radius,b.carShot??b,1,e.onWreck);
        for(const box of e.streetTargets||[]){
          const dx=b.x-Math.max(box.x,Math.min(b.x,box.x+box.w));
          const dy=b.y-Math.max(box.y,Math.min(b.y,box.y+box.thickness));
          if(Math.hypot(dx,dy)<=radius)box.impact(b.carShot??b,1,b);
        }area(e,b.x,b.y,radius,b.damage||4,b.struck||null,A.impactDamage(b));e.explosions.push(Impact.create(b.x,b.y,radius,b.slot===6?'rocket':'grenade'));
        // La granada propia hiere igual en todas las dificultades.
        if(b.slot===9){const d=Math.hypot(b.x-p.x,b.y-Math.max(p.y-(p.h||46),Math.min(p.y,b.y)));if(d<85)E.hurtPlayer(e,p,b.x,false,d<45?Dano.own.blastNear:Dano.own.blastFar,false);}
      }
      if(b.life<=0&&b.slot===9&&b.enemy&&(b.armed||b.tankGrenade)){E.enemyBlast(e,p,b);scorch(e,b,b.blastRadius||85);}
      if(b.life<=0&&(b.tankShell||b.tankMissile)){const radius=b.tankShell?65:55;e.explosions.push(Impact.create(b.x,b.y,radius,'rocket'));scorch(e,b,radius);const distance=Math.hypot(b.x-Math.max(p.x-12,Math.min(p.x+12,b.x)),b.y-Math.max(p.y-(p.h||46),Math.min(p.y,b.y)));if(distance<radius)E.hurtPlayer(e,p,b.x-b.vx*.05,true,b.damage);}
    }
    for(const n of crowd.length?crowd:e.enemies)if(N.contact(n,p,around,E.segmentHit))E.hurtPlayer(e,p,n.x,n.kind==='knife'||n.kind==='bat',Dano.touch(n.kind));
    if(e.tank?.hp>0&&Math.abs(e.tank.x-p.x)<e.tank.w/2+10&&p.y>e.tank.y-45&&p.y-(p.h||46)<e.tank.y)E.hurtPlayer(e,p,e.tank.x,false,Dano.foe.tankTouch);
    Cars.tick(e.cars||[],dt);Cars.sync(e.cars||[],platforms,e.pickups||[]);e.bullets=e.bullets.filter(b=>b.life>0);advanceImpacts(e,dt,platforms);return message;
  }
  // At victory the weapon can finish recoiling and its impact can burn out.
  // Keep this clock independent of firing input, enemy AI and inventory.
  function aftermath(e,p,powers,dt,platforms){
    advanceWeapon(e,dt);
    advanceImpacts(e,dt,platforms);
    V.aftermath(powers,p,dt);
    (common?require('./zombie-form'):root.ArcadeZombieForm).advancePlasma(e,p,dt,platforms);
  }
  function draw(c,e,powers,p,view){
    E.drawEnvironment(c,e,p,[]);
    for(const b of e.bullets){if(b.slot===9&&Number.isFinite(b.floorY))Grenades.ring(c,b.x,b.floorY,b.blastRadius||Grenades.radius,10,b.age,b.floorSlope);if(!b.alienLaser&&root.ArcadeBossAttackSprites?.projectile(c,b,e.time||0))continue;if(b.alienLaser){c.save();c.translate(Math.round(b.x),Math.round(b.y));c.rotate(Math.atan2(b.vy,b.vx));c.fillStyle='#298cac';c.fillRect(-17,-3,24,6);c.fillStyle='#78ffff';c.fillRect(-14,-2,23,4);c.fillStyle='#efffff';c.fillRect(-8,-1,17,2);c.restore();continue;}if(b.stormRay){c.strokeStyle='#81eaff';c.lineWidth=3;c.beginPath();c.moveTo(b.x-b.vx*.045,b.y-b.vy*.045);c.lineTo(b.x+3,b.y-4);c.lineTo(b.x,b.y);c.stroke();continue;}if(Impact.projectile(c,b))continue;c.save();c.translate(b.x,b.y);c.rotate(Math.atan2(b.vy,b.vx));c.fillStyle=b.slot===9?'#acc46b':'#ffdf88';const arrow=b.slot===7||b.slot===8;if(b.tankMissile){c.fillStyle='#17262c';c.fillRect(-9,-3,17,6);c.fillStyle='#b7c6bd';c.fillRect(-7,-2,12,4);c.fillStyle='#9f5941';c.fillRect(5,-1,4,2);c.fillStyle='#fff0ad';c.fillRect(-14-Math.floor((b.age*24)%3),-1,6,2);c.fillStyle='#f4a456';c.fillRect(-18,-1,4,2);}else c.fillRect(arrow?-7:-4,b.tankShell?-3:b.slot===9?-4:-1,arrow?14:b.tankShell?13:b.slot===6?12:7,b.tankShell?6:b.slot===9?8:2);c.restore();}
    for(const b of e.explosions)Impact.draw(c,b);
    if(p.fighterImpact)(common?require('./advanced-forms'):root.ArcadeAdvancedForms).drawFighterImpact(c,p);
    V.draw(c,powers,p,e,view);(common?require('./zombie-form'):root.ArcadeZombieForm).drawEffects(c,e);
  }
  const api={create,cityEnemies,update,aftermath,draw};if(common)module.exports=api;else root.ArcadeMissionCombat=api;
})(typeof window!=='undefined'?window:globalThis);
