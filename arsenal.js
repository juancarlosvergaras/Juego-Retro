(function(root){
  'use strict';const Dano=typeof module!=='undefined'&&module.exports?require('./dano.js'):root.ArcadeDamage;
  const turn=(typeof module!=='undefined'&&module.exports?require('./physics'):root.ArcadePhysics).jumpTurn;
  const Prize=typeof module!=='undefined'&&module.exports?require('./arsenal-prize.js'):root.ArcadeArsenalPrize;
  const Gold=typeof module!=='undefined'&&module.exports?require('./arsenal-key.js'):root.ArcadeGoldenKey;
  // noise: radio en el que el disparo alerta a los enemigos (sin dato, GUN_NOISE).
  // impact: daño al blanco que recibe el misil de lleno; damage es su onda expansiva.
  const GUN_NOISE=430,QUIET_NOISE=100;
  const weapons=[null,
    {name:'Cuchillo',ammo:null,damage:2,range:48,rate:.32,row:0,noise:QUIET_NOISE},
    {name:'Hacha',ammo:null,damage:4,range:68,rate:.5,row:1,noise:QUIET_NOISE},
    {name:'Pistola',ammo:60,damage:1.3,speed:510,rate:.24,row:3},
    {name:'Escopeta',ammo:16,damage:1.1,speed:420,rate:.7,pellets:5,life:.55,row:2},
    // La AK reparte su daño en muchas balas: en conjunto rinde un 20 % más que la pistola.
    {name:'AK',ammo:150,damage:.845,speed:600,rate:.13,row:4},
    {name:'Lanzamisiles',short:'Misiles',ammo:6,damage:5,impact:15,speed:300,rate:1,row:5},
    {name:'Arco',ammo:20,damage:2.4,speed:420,rate:.6,bow:3,noise:QUIET_NOISE},
    {name:'Ballesta',ammo:15,damage:3.5,speed:540,rate:.85,bow:4,noise:220},
    {name:'Granadas',ammo:8,damage:4.5,speed:260,rate:.9,gravity:420,life:3},
    // Pega como el cuchillo, pero su tajo barre casi el doble de sitio.
    {name:'Espada larga',short:'Espada',ammo:null,damage:2,range:92,rate:.44,contact:.34,row:0,noise:QUIET_NOISE}
  ];
  // Cargador de cada arma y lo que tarda en cambiarse. La munición sigue contándose entera en `ammo`; `mag` dice
  // cuántas de esas balas están ya dentro. Las granadas se lanzan de una en una y no llevan.
  const MAGS={3:10,4:8,5:30,6:2,7:10,8:5},RELOAD={3:.8,4:1.4,5:1.15,6:1.7,7:1,8:1.2};
  // En qué momento del cambio (de 0 a 1) suena cada pieza; el dibujo de weapon-renderer.js sigue los mismos tiempos.
  const CUES={3:[[.24,'magOut'],[.66,'magIn'],[.82,'bolt']],4:[[.24,'shell'],[.41,'shell'],[.58,'shell'],[.75,'shell'],[.88,'bolt']],5:[[.24,'magOut'],[.66,'magIn'],[.82,'bolt']],
    6:[[.16,'magOut'],[.6,'rocketIn'],[.84,'magIn']],7:[[.3,'arrows'],[.72,'arrows']],8:[[.16,'crank'],[.36,'crank'],[.8,'magIn']]};
  function magazine(inv,slot=inv?.selected){
    const size=MAGS[slot];if(!size||!inv)return null;
    const total=inv.ammo?.[slot]||0;inv.mag??={};const held=inv.mag[slot],loaded=Math.max(0,Math.min(size,total,Number.isFinite(held)?held:size));
    inv.mag[slot]=loaded;return{size,loaded,total,count:Math.ceil(total/size)};
  }
  /** Cambia el cargador: lo que quedaba vuelve a la reserva y el arma no dispara hasta terminar. */
  function reload(e,slot=e.inventory?.selected){
    const m=magazine(e.inventory,slot);
    if(!m||!m.total||m.loaded>=Math.min(m.size,m.total)||e.reload?.slot===slot||e.dead)return false;
    e.reload={slot,age:0,duration:RELOAD[slot],from:m.loaded,cue:0};e.inventory.mag[slot]=0;return true;
  }
  let asked=0;const clock=()=>root.performance?.now?.()??Date.now();
  /** Tecla R, botón del mando o del teléfono. Caduca enseguida si la partida no la recoge. */
  function askReload(){asked=clock();}
  function tickReload(e,dt){
    const inv=e.inventory;if(!inv||e.dead)return;
    const want=asked&&clock()-asked<260;if(want)asked=0;
    if(e.reload){
      const r=e.reload;
      // Guardar el arma interrumpe el cambio: al volver a empuñarla empieza otra vez.
      if(r.slot!==inv.selected&&r.slot!==inv.secondary){e.reload=null;return;}
      r.age+=dt;if(r.age>=r.duration){const m=magazine(inv,r.slot);inv.mag[r.slot]=Math.min(m.size,m.total);e.reload=null;}
      return;
    }
    for(const slot of [inv.selected,inv.secondary]){const m=slot&&magazine(inv,slot);if(m&&m.total&&!m.loaded&&reload(e,slot))return;}
    if(want)reload(e);
  }
  const SWORD=10,gun=n=>n>=3&&n<SWORD;
  function noiseRadius(slot){return weapons[slot]?.noise??GUN_NOISE;}
  // El proyectil conserva en damage las mejoras del jugador: el impacto directo guarda la misma proporción.
  function impactDamage(bullet){if(bullet?.stuck)return Prize.carried(bullet);const w=weapons[bullet?.slot],base=bullet?.damage||w?.damage||1;return w?.impact?base*w.impact/w.damage:base;}
  function createInventory(){return{selected:3,owned:[1,3],ammo:{3:60}};}
  function createPickups(options={}){
    const common=typeof module!=='undefined'&&module.exports;
    const P=common?require('./physics.js'):root.ArcadePhysics,C=common?require('./challenges.js'):root.ArcadeChallenges,M=common?require('./medkits.js'):root.ArcadeMedkits;
    const platforms=options.platforms||P.createPlatforms(),random=options.random||Math.random;
    const shuffle=list=>{for(let i=list.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[list[i],list[j]]=[list[j],list[i]];}return list;};
    // Keep the stars' own coordinates as the source of truth, even after collection.
    const protectedItems=[...C.create(platforms).stars,...M.create()];
    for(const floor of [6,14]){const d=platforms.filter(s=>s.kind==='deck'&&s.floor===floor).sort((a,b)=>b.w-a.w)[0];if(d)protectedItems.push({x:d.x+d.w*.5,y:d.y-15});}
    const candidates=[];
    for(const pl of platforms){
      if(pl.crane||pl.arena||pl.w<60||pl.y<P.WORLD.roof)continue;
      for(let x=pl.x+28;x<=pl.x+pl.w-28;x+=18){
        if(pl.y===P.WORLD.ground&&Math.abs(x-145)<85)continue;
        if(protectedItems.some(item=>Math.abs(x-item.x)<62&&Math.abs(pl.y-18-item.y)<68))continue;
        if(platforms.some(other=>other!==pl&&other.y<pl.y&&other.y+(other.thickness||0)>pl.y-45&&x+23>other.x&&x-23<other.x+other.w))continue;
        const zone=Math.min(3,Math.max(0,Math.floor((P.WORLD.ground-pl.y)/(P.WORLD.ground-P.WORLD.roof)*4)));
        candidates.push({x:Math.round(x),y:pl.y,zone});
      }
    }
    // No se dejan en el suelo armas que ya se llevan; si casi no falta ninguna, valen las que gastan munición.
    const owned=options.owned||[],all=shuffle([2,3,4,5,6,7,8,9]),slots=[...all.filter(n=>!owned.includes(n)),...all.filter(n=>owned.includes(n)&&weapons[n].ammo!==null)].slice(0,4),items=[];
    // One random placement per height zone keeps all four spread through the level.
    for(let id=0;id<4;id++){
      const free=candidates.filter(c=>items.every(item=>Math.abs(c.x-item.x)>=62||Math.abs(c.y-item.y)>=68));
      const zone=free.filter(c=>c.zone===id),pool=zone.length?zone:free;
      if(!pool.length)throw new Error('No hay cuatro ubicaciones libres para las armas');
      const site=pool[Math.floor(random()*pool.length)];items.push({id,slot:slots[id],x:site.x,y:site.y,taken:false});
    }
    return items;
  }
  function canEquip(form,slot){return !!weapons[slot]&&(!form||form==='soldier'||form==='robot'&&gun(slot));}
  function selectWeapon(inv,slot,form){if(!canEquip(form,slot)||!inv.owned.includes(slot))return false;inv.selected=slot;return true;}
  function supplyRolls(choices,count,saved){
    if(Array.isArray(saved)&&saved.length===count&&saved.every(value=>choices.includes(value)))return saved.slice();
    const rolls=[],bag=[];
    while(rolls.length<count){
      if(!bag.length)bag.push(...choices);
      rolls.push(bag.splice(Math.floor(Math.random()*bag.length),1)[0]);
    }
    return rolls;
  }
  // Las cartucheras secretas agrandan cada recogida (secrets.js).
  const Secrets=()=>typeof module!=='undefined'&&module.exports?require('./secrets.js'):root.ArcadeSecrets,load=amount=>Secrets()?.ammo(amount)??amount;
  // Las armas se compran en la armería de la base: por el camino solo hay munición, y siempre de algo que
  // el cazador lleva encima. `carried` es su equipo de ahora, para que el dibujo de la caja diga lo mismo.
  let carried=null;
  function carry(inventory){carried=inventory||carried;return carried;}
  function supply(inventory,slot){
    if(!inventory)return slot;const guns=inventory.owned.filter(n=>weapons[n]?.ammo),best=guns.filter(n=>n!==3);
    return guns.includes(slot)?slot:best.length?best[slot%best.length]:3;
  }
  // Devuelve de qué arma ha sido la munición.
  function grantAmmo(inventory,slot,amount){
    const own=supply(inventory,slot),dose=own===slot?amount:Math.max(1,Math.round(weapons[own].ammo*amount/(weapons[slot].ammo||60)));
    if(!inventory.owned.includes(own))inventory.owned.push(own);
    inventory.ammo[own]=(inventory.ammo[own]||0)+load(dose);return own;
  }
  function collect(inv,pickups,p){const found=[];for(const item of pickups){if(item.taken||Math.abs(p.x-item.x)>23||Math.abs(p.y-item.y)>24)continue;item.taken=true;const slot=supply(inv,item.slot);found.push((item.bag?'Saco de munición de ':'Munición de ')+weapons[grantAmmo(inv,slot,item.amount??weapons[slot].ammo)].name.toLowerCase());}return found;}
  function controlCode(event){return /^Arrow(Left|Right|Up|Down)$/.test(event.key||'')?event.key:event.code;}
  const fireKeys=['KeyJ','KeyX','Numpad0'];
  function triggerInput(keys,pointerHeld=false,queued=false){
    const fireHeld=pointerHeld||fireKeys.some(code=>keys.has(code));
    return{fireHeld,fire:fireHeld||queued};
  }
  function createFireBuffer(){
    let remaining=0,slot=null;
    return{
      press(selected){remaining=.18;slot=selected;},
      clear(){remaining=0;slot=null;},
      tick(dt,p,e,previousAction){
        remaining=Math.max(0,remaining-dt);
        // Luchador, tanque y héroe no gastan munición; el robot dispara mientras le quede algún cañón cargado.
        const loaded=n=>!!weapons[n]&&(weapons[n].ammo===null||e.inventory.ammo[n]>0&&magazine(e.inventory,n)?.loaded!==0);
        const armed=p.form==='fighter'||p.form==='tank'||p.form==='hero'||loaded(slot)||p.form==='robot'&&e.inventory.owned.some(n=>gun(n)&&loaded(n));
        if(e.weaponAction!==previousAction||e.dead||p.form==='wolf'||p.transform>0||hanging(p,slot)||p.ladder||slot!==e.inventory.selected||!armed)remaining=0;
        return remaining>0;
      }
    };
  }
  // Colgado del gancho queda una mano libre: se puede disparar, pero no blandir un arma ni mientras se trepa.
  function hanging(p,slot){return !!p.rope&&(!!p.rope.mantle||(p.form||'soldier')!=='soldier'||!gun(slot));}
  function lowStance(p,input){return p.form==='soldier'&&p.grounded&&p.crouching&&input.down&&!input.up&&!p.ladder&&!p.rope&&!p.jetpack;}
  // Con mouse las teclas arriba y abajo no apuntan: siguen sirviendo para subir y agacharse.
  function movementInput(p,input){if(input.mouseAim)return input;return input.fire&&!input.jumpPressed&&!p.rope&&!p.jetpack&&!p.heroFlight&&!input.jetpackPressed&&p.form!=='wolf'?{...input,up:false,down:!!lowStance(p,input),blockLadder:true}:input;}
  function firingAim(input,facing,queuedAim){
    // Key releases can straddle simulation frames. A queued tap keeps the
    // direction at trigger time; a held trigger continues to track live aim.
    if(queuedAim&&input.fire&&input.fireHeld===false)return queuedAim;
    return aimDirection(input,facing);
  }
  // Puntería única de todas las misiones y formas. Arriba y abajo apuntan; con K mantenida
  // el personaje se queda quieto y las teclas de dirección solo apuntan (controls.js);
  // una pulsación breve conserva la dirección del momento del disparo.
  function aimInput(input,p){const low=p&&lowStance(p,input)&&!input.left&&!input.right;return{...input,aimUp:!!(input.aimUp||input.up),aimDown:!low&&!!(input.aimDown||input.down)};}
  function playerAim(p,input,{queuedAim=null,turn=true}={}){
    const aim=firingAim(aimInput(input,p),p.facing||1,queuedAim);
    if(turn&&aim.x&&(!p.rope||input.fire&&!p.rope.mantle)&&(turn==='always'||p.form!=='wolf'))p.facing=Math.sign(aim.x);
    p.aim=aim;return aim;
  }
  function aimDirection(input,facing=1){
    if(input.aimVector&&Number.isFinite(input.aimVector.x)&&Number.isFinite(input.aimVector.y)){const {x,y}=input.aimVector,length=Math.hypot(x,y);if(length>.01)return{x:x/length,y:y/length};}
    const diagonal=input.diagonalUp||input.diagonalDown;
    // Dedicated aim keys take precedence over movement, including moving left.
    const y=diagonal?(input.diagonalDown?1:-1):(input.aimDown?1:0)-(input.aimUp?1:0);
    const horizontal=input.aimRight?1:input.aimLeft?-1:(input.right?1:0)-(input.left?1:0);
    const x=y?(horizontal||(diagonal?facing:0)):(horizontal||facing),length=Math.hypot(x,y)||1;
    return{x:x/length,y:y/length};
  }
  // Shots leave from the barrel of the gun each fist is holding.
  function robotMuzzle(p,arm=0,slot=3){if(p.mountedGun)return p.mountedGun(arm,slot);return turn.point(p,robotSocket(p,arm,slot));}
  function robotSocket(p,arm,slot){
    if(p.swimming&&!p.onMotorcycle){
      const swim=typeof module!=='undefined'&&module.exports?require('./sea-sprites'):root.ArcadeSeaSprites;
      const {x,y}=swim.robotGun(p,arm,slot);return {x,y};
    }
    const R=typeof module!=='undefined'&&module.exports?require('./robot-form.js'):root.ArcadeRobotForm;
    if(R?.hands&&!p.onMotorcycle&&!p.swimming){const a=p.aim||{x:p.facing||1,y:0},fists=R.hands(p),f=fists[arm]||fists[0],facing=p.facing||1,reach=13;return{x:p.x+facing*f.x+a.x*reach,y:p.y+f.y+a.y*reach};}
    const a=p.aim||{x:p.facing||1,y:0},k=p.onMotorcycle?.8:1;return{x:p.x+(p.onMotorcycle?(p.facing||1)*12:0)+a.x*(54+arm*8)*k,y:p.y-(p.onMotorcycle?64:p.swimming?22:p.crouching?23:35)+arm*8*k+a.y*(54+arm*8)*k};}
  // De la mano a la boca del cañón, con el arma en horizontal.
  function barrel(p,slot=3){
    const A=typeof module!=='undefined'&&module.exports?require('./soldier-animation.js'):root.ArcadeSoldierAnimation,grip=A.weaponGrip(slot);
    return{x:(slot===7?32:26)+(slot===6&&p.arsenalUnlocked?Prize.REACH:slot===5&&p.goldenKey?Gold.REACH:0)-grip.x,y:-grip.y};
  }
  function muzzle(p,slot=3){
    const A=typeof module!=='undefined'&&module.exports?require('./soldier-animation.js'):root.ArcadeSoldierAnimation;
    const a=p.aim||{x:p.facing,y:0},hand=A.grip(p,{}, {inventory:{selected:slot},weaponAction:{slot,age:0}}),{x:dx,y:dy}=barrel(p,slot),angle=Math.atan2(a.y,a.x*p.facing);
    return turn.point(p,{x:p.x+p.facing*(hand.x+Math.cos(angle)*dx-Math.sin(angle)*dy),y:p.y+hand.y+Math.sin(angle)*dx+Math.cos(angle)*dy});
  }
  function reflect(p,b){
    if(p.form!=='hero'||!b.enemy||b.slot===6||b.slot===9||b.gravity||b.type==='missile'||b.type==='torpedo'||b.plasma||b.zombiePlasma||b.stormRay||b.tankShell||b.tankMissile||b.tankGrenade||b.alienLaser)return false;
    b.enemy=false;b.vx=-b.vx;b.vy=-b.vy;b.life=Math.max(b.life,.9);b.damage=Math.max(2,(b.damage||0)/Dano.SHOWN);b.reflected=true;return true;
  }
  function fire(inv,p){
      if(p.form==='tank'||p.form==='fighter'||p.form==='hero')return (typeof module!=='undefined'&&module.exports?require('./advanced-forms'):root.ArcadeAdvancedForms).shot(p);
      if(p.form==='robot'&&!p.singleArm){inv.mag??={};const guns=inv.owned.filter(gun),primary=guns.includes(inv.selected)?inv.selected:guns[0];if(!primary)return null;const secondary=guns.includes(inv.secondary)?inv.secondary:primary;const a=fire({...inv,selected:primary},{...p,singleArm:true,robotArm:0}),b=fire({...inv,selected:secondary},{...p,singleArm:true,robotArm:1});if(!a&&!b)return null;return{weapon:{...(a||b).weapon,rate:Math.max(a?.weapon.rate||0,b?.weapon.rate||0)},bullets:[...(a?.bullets||[]),...(b?.bullets||[])]};}
      const mag=magazine(inv);if(mag&&mag.total>0&&!mag.loaded)return null;
      const gold=!!p.goldenKey&&!!Gold.GUNS[inv.selected],w=gold?Gold.tuned(weapons[inv.selected],inv.selected):weapons[inv.selected];if(gold){if(!Gold.spend(inv,inv.selected))return null;}else if(w.ammo!==null){if(!(inv.ammo[inv.selected]>0))return null;inv.ammo[inv.selected]--;}if(mag)inv.mag[inv.selected]=Math.max(0,mag.loaded-(mag.total-(inv.ammo[inv.selected]||0)));const bullets=[],a=p.aim||{x:p.facing,y:0},origin=p.form==='robot'?robotMuzzle(p,p.robotArm||0,inv.selected):muzzle(p,inv.selected);
    if(!w.range)for(let i=0;i<(w.pellets||1);i++){const angle=Math.atan2(a.y,a.x)+(i-((w.pellets||1)-1)/2)*.08;bullets.push({x:origin.x,y:origin.y,vx:Math.cos(angle)*w.speed,vy:Math.sin(angle)*w.speed-(inv.selected===9&&a.y===0?150:0),gravity:w.gravity||0,life:w.life||1.8,damage:w.damage*(p.damageBonus||1),slot:inv.selected,robotArm:p.robotArm,enemy:false});Prize?.upgrade(bullets[bullets.length-1],p);Gold?.upgrade(bullets[bullets.length-1],p);}
    return{weapon:w,bullets};
  }
  function tickRobot(e,dt){tickReload(e,dt);if(e.robotWait)e.robotWait=e.robotWait.map(n=>Math.max(0,n-dt));}
  function fireRobot(e,p){
    const inv=e.inventory;inv.mag??={};const guns=inv.owned.filter(gun),primary=guns.includes(inv.selected)?inv.selected:guns[0];if(!primary)return null;
    const slots=[primary,guns.includes(inv.secondary)?inv.secondary:primary],shots=[];e.robotWait??=[0,0];
    for(let arm=0;arm<2;arm++)if(e.robotWait[arm]<=.00001){const shot=fire({...inv,selected:slots[arm]},{...p,singleArm:true,robotArm:arm});if(shot){shots.push(shot);e.robotWait[arm]=shot.weapon.rate/(p.rateBonus||1);}else e.robotWait[arm]=.1;}
    if(!shots.length)return null;
    return{weapon:{...shots[0].weapon,rate:Math.max(.001,Math.min(...e.robotWait))*(p.rateBonus||1)},bullets:shots.flatMap(s=>s.bullets)};
  }
  // The level resolves contacts against its own scenery and bosses. A trigger
  // pull always creates the same action, ammunition cost and projectiles.
  function startAttack(e,p,input,onShot){
    const fighter=p.form==='fighter',alternate=(fighter||p.form==='tank')&&input.kick;
    if(!input.fire&&!alternate||e.dead||e.cooldown>0||p.transform||hanging(p,e.inventory.selected)||p.ladder||
       p.form==='wolf'||p.form==='zombie'||fighter&&p.hurt>0)return false;
    if(fighter||p.form==='tank')p.fighterKickInput=!!input.kick;
    const shot=p.form==='robot'?fireRobot(e,p):fire(e.inventory,p);
    if(!shot)return false;
    const {weapon,bullets}=shot;
    e.cooldown=weapon.rate/(p.rateBonus||1);
    e.weaponAction={slot:e.inventory.selected,age:0,duration:e.cooldown,fighter,soundHandled:!!onShot};
    if(weapon.range)e.weaponAction.melee={range:weapon.range,contact:weapon.contact,damage:weapon.damage*(p.meleeBonus||p.damageBonus||1)};
    e.lastAim={...(p.aim||{x:p.facing,y:0})};e.flash=fighter?0:.14;
    const serial=e.shotSerial=(e.shotSerial||0)+1;
    for(const bullet of bullets)bullet.carShot=serial;
    e.bullets.push(...bullets);
    if(fighter&&onShot)onShot(p,'fistSwing');
    return true;
  }
  const api={MAGS,RELOAD,CUES,magazine,reload,askReload,tickReload,SWORD,gun,hanging,GUN_NOISE,noiseRadius,impactDamage,supplyRolls,carry,supply,get carried(){return carried;},grantAmmo,reflect,robotMuzzle,controlCode,fireKeys,triggerInput,createFireBuffer,movementInput,firingAim,aimInput,playerAim,weapons,createInventory,createPickups,canEquip,selectWeapon,collect,aimDirection,barrel,muzzle,fire,tickRobot,fireRobot,startAttack};if(typeof module!=='undefined'&&module.exports)module.exports=api;else{root.ArcadeArsenal=api;root.ArcadeBalance?.linkWeapons?.(weapons);root.addEventListener?.('keydown',ev=>{if(!ev.repeat&&controlCode(ev)==='KeyR')askReload();});}
})(typeof window!=='undefined'?window:globalThis);

