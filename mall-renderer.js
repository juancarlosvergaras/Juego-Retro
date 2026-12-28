(function(root){'use strict';const paths={
   portal:'assets/worlds/mission-06/portico.webp',vending:'assets/sprites/expendedora-3.webp',eye:'assets/sprites/camara-vigilancia-9.webp',
   squireSteps:'assets/sprites/escudero-pasos.webp',squireActions:'assets/sprites/escudero-acciones.webp',
   escalator:'assets/worlds/mission-06/escalera-mecanica.webp',
   balconies:'assets/worlds/mission-06/pasarelas.webp',
   rideNiche:'assets/worlds/mission-06/rincon-del-caballito.webp',
   shoppers:'assets/sprites/compradores-centro.webp',
   arcadeFront:'assets/worlds/mission-06/local-arcade.webp',
   atriumUpper:'assets/worlds/mission-06/atrio-alto.webp',galleryUpper:'assets/worlds/mission-06/galeria-alta.webp',foodUpper:'assets/worlds/mission-06/restaurantes-altos.webp',
   rifleSteps:'assets/sprites/quimera-pasos-rifle.webp',knifeSteps:'assets/sprites/quimera-pasos-knife.webp',
   wardenSteps:'assets/sprites/quimera-pasos-warden.webp',fighterSteps:'assets/sprites/quimera-pasos-fighter.webp',
   rifleActions:'assets/sprites/quimera-rifle.png',knifeActions:'assets/sprites/quimera-knife.png',wardenActions:'assets/sprites/quimera-warden.png',"expansion":"assets/sprites/enemigos-expansion-v1.png","giantEffects":"assets/sprites/coloso-impactos-v1.png","zombieCast":"assets/sprites/zombi-disparo-direcciones-v1.png","jetMk2":"assets/sprites/jetpack-mk2-v1.png","zombieRun":"assets/sprites/zombi-carrera-v2.png","shock":"assets/sprites/electrocucion-v1.png","checkpointPc":"assets/sprites/checkpoint-pc-v1.png","wolfJump":"assets/sprites/lobo-salto-carrera-v1.png","formTransition":"assets/sprites/transformaciones-jugador-v4.png","zombieIdle":"assets/sprites/zombi-soldado-reposo-v1.png","zombieSoldier":"assets/sprites/zombi-soldado-v1.png","zombieSoldierExtra":"assets/sprites/zombi-soldado-extra-v1.png","zombiePlayer":"assets/sprites/zombi-electrico-v1.png","zombieExtra":"assets/sprites/zombi-electrico-extra-v1.png","wolfActions":"assets/sprites/lobo-reposo-patadas-v2.png","wolfCombos":"assets/sprites/lobo-combos-v1.png","wolfRam":"assets/sprites/lobo-cabezazo-v1.png","ramHit":"assets/sprites/enemigos-embestida-v1.png","wolfWalk":"assets/sprites/lobo-caminata-v2.png","crouch":"assets/sprites/soldado-agachado-pasos-v1.png","turret":"assets/sprites/enemigo-torreta-v1.png","knife":"assets/sprites/enemigo-cuchillo-v1.png","impact":"assets/sprites/explosion-impacto-v1.png","wolfSprint":"assets/sprites/lobo-carrera-cuatro-patas-v1.png","enemy":"assets/sprites/soldado-enemigo-v1.png","melee":"assets/sprites/soldado-cuerpo-a-cuerpo-v2.webp","kicks":"assets/sprites/lobo-patadas-v1.png","powerSheet":"assets/sprites/poderes-v1.png","orbitalSheet":"assets/sprites/orbital-superrayo-v1.png","soldier":"assets/sprites/soldado-v2.png","climb":"assets/sprites/soldado-escalada-v2.png","walk":"assets/sprites/soldado-pasos-v3.png","slide":"assets/sprites/soldado-deslizamiento-v1.png","wolf":"assets/sprites/soldado-lobo-v1.png","wolfClimb":"assets/sprites/lobo-escalada-v1.png","transformation":"assets/sprites/soldado-transformacion-v2.png","atrium":"assets/worlds/mission-06/atrio.webp","gallery":"assets/worlds/mission-06/galeria.webp","food":"assets/worlds/mission-06/restaurantes.webp","roof":"assets/worlds/mission-06/ciudad.webp","roofDeck":"assets/worlds/mission-06/piso-azotea.webp","giant":"assets/sprites/coloso-exterior.webp",antenna:'assets/sprites/antena-consorcio-8.webp',arch:'assets/sprites/arco-seguridad-8.webp',showcase:'assets/sprites/vitrina-lote-09.webp',lots:'assets/sprites/cajas-consorcio-v1.webp',giantCracked:'assets/sprites/coloso-agrietado.webp',heli:'assets/sprites/helicoptero-piezas-v1.webp',
   "mallProps":"assets/sprites/centro-comercial-objetos-v1.png"};function create(images){let ctx,player,stats,mode,state;const Stage=root.ArcadeMallStage,{INTRO,FLOOR}=Stage;const props=ArcadeAdvancedForms.atlas(images.mallProps,4,3,{y:[0,.378,.661,1],x:{0:[0,.25,.5,.708,1]}}),art=root.ArcadeMallStageArt,giantEffects=ArcadeAdvancedForms.atlas(images.giantEffects,4,2,{y:[0,.62,1]});
  const fx=root.ArcadeMallFx.create(images);
  // El cazador se dibuja como en las demás misiones; solo el Luchador tiene aquí su propia marcha.
  function hunter(c,powers){
   if(player.form==='fighter'&&player.grounded&&!player.transform&&!player.fighterPose&&!player.hurt&&!player.crouching&&!(player.cloak>0)&&player.victoryAge===undefined){
    c.save();c.globalAlpha*=ArcadeProgression.respawnAlpha(player);art.gait(c,images.fighterSteps,player,.77,state.time,player.walkCycle||0);c.restore();return;
   }
   root.ArcadeMissionKit.drawShooter(c,player,mode,stats,images,powers||{},state.geometry.platforms);
  }

  function prop(c,index,x,base,height){
   const f=props[index],width=Math.round(height*f[2]/f[3]);
   c.drawImage(images.mallProps,...f,Math.round(x-width/2),base-height,width,height);
  }
  function supplies(c,s,p,floor,camera){
   if(camera<210&&camera+960>130)prop(c,9,170,472,38);
   if(floor===3)return;
   for(const item of ArcadeMallWorld.pickups(s))
    if(item.x>=camera-32&&item.x<=camera+992&&!s.taken.has(item.id))root.ArcadePickupRenderer.draw(c,item,s.time,p);
  }
  // ── Piezas propias del centro (build-centro-comercial.py) ──
  function archway(c,s,front){
   const a=Stage.ARCHES[s.floor];if(!a||!images.arch||a.x+130<s.camera.x||a.x>s.camera.x+960)return;
   const broken=s.broken?.has('arch-'+s.floor);c.drawImage(broken?fx.deadArch():images.arch,broken?0:120*Stage.arch(s.scans?.[s.floor]??-1,s.time),front?150:0,120,150,a.x,FLOOR-120,120,150);
   if(broken&&front)fx.brokenArch(c,a,s.time);
  }
  function showcase(c,s){
   const v=Stage.SHOWCASE;if(s.floor!==v.floor||!images.showcase||Math.abs(v.x-s.camera.x-480)>560)return;
   c.fillStyle='#120e1266';c.fillRect(v.x-52,v.base-2,104,4);
   const beat=Math.floor(s.time*3)%9;c.drawImage(images.showcase,96*(beat===7?2:beat%2),0,96,128,v.x-48,v.base-128,96,128);
  }
  // La señal sale por la punta del mástil: un hilo fijo y pulsos que suben.
  function signal(c,k,time){
   if(k<=0)return;const {mast,top}=Stage.ANTENNA;c.save();c.globalCompositeOperation='screen';
   for(const [w,a]of [[22,.1],[10,.16],[3,.5]]){c.globalAlpha=a*k;c.fillStyle='#6fe6f2';c.fillRect(mast-w/2,-20,w,top-34);}
   c.globalAlpha=k;for(let i=0;i<4;i++){const y=Math.round(top-54-((time*90+i*24)%96));c.fillStyle='#d8ffff';c.fillRect(mast-2,y,4,9);}
   c.restore();
  }
  function rooftopGear(c,s,end){
   const A=Stage.ANTENNA,box=Stage.CRATE,h=Math.round(box.width*199/278);
   if(images.lots){c.fillStyle='#0c121a77';c.fillRect(box.x-box.width/2,box.base-2,box.width,4);c.drawImage(images.lots,8*278,0,278,199,box.x-box.width/2,box.base-h,box.width,h);}
   if(!images.antenna)return;
   signal(c,end?end.signal:1,s.time);
   c.fillStyle='#0c121a77';c.fillRect(A.x+8,A.base-3,126,5);
   c.drawImage(images.antenna,150*Stage.antenna(end?s.ending:-1,s.time),0,150,400,A.x,A.base-400,150,400);
  }
  // Polvo y cascotes en la cornisa mientras el Coloso se hunde tras ella.
  function crumble(c,s,k){
   if(k<=0)return;c.save();
   for(let i=0;i<34;i++){
    const u=(s.time*(.55+i%5*.09)+i*.137)%1,x=s.boss.x-190+(i*61)%380,side=i%2?1:-1;
    c.globalAlpha=k*(1-u)*.75;c.fillStyle=i%3?'#8f8a90':'#5e5a66';const r=Math.round(5+u*13);
    c.fillRect(Math.round(x+side*u*46),Math.round(438-u*u*20-u*62),r,r);
   }
   c.globalAlpha=k;for(let i=0;i<9;i++){const u=(s.time*.9+i/9)%1,x=s.boss.x-170+i*42;c.fillStyle=i%2?'#a9a3a6':'#6d6871';c.fillRect(Math.round(x+Math.sin(i*5)*50*u),Math.round(436-Math.sin(u*Math.PI)*70+u*26),5+i%3*2,5+i%2*3);}
   c.restore();
  }
  function rescue(c,s,end){
   const h=end.heli;if(!h.visible||!images.heli||!root.ArcadeRescueHelicopter)return;
   c.save();c.imageSmoothingEnabled=false;
   if(h.light>.02)for(let i=0;i<18;i++){const u=(s.time*1.3+i/18)%1,side=i%2?1:-1;c.fillStyle='rgba(206,196,204,'+((1-u)*.45*h.light).toFixed(3)+')';c.fillRect(Math.round(Stage.PICK+20+side*(24+u*170)),Math.round(FLOOR+4-u*14),u>.5?6:4,2);}
   if(h.light>.3){c.fillStyle='rgba(8,12,16,'+(.4*h.light).toFixed(3)+')';c.fillRect(Math.round(h.x-100),FLOOR+2,250,3);}
   // El morro mira a la izquierda: el mismo helicóptero, en espejo.
   c.translate(Math.round(h.x),Math.round(h.y));c.scale(-1,1);c.rotate(h.tilt);
   root.ArcadeRescueHelicopter.draw(c,images.heli,0,0,504*Stage.HELI,s.time,end.hero.aboard?()=>{
    const own=player,k=Math.min(.82,37/(own.h||46));player={...own,x:0,y:0,facing:1,grounded:true,vx:0,respawnProtection:0};c.save();c.scale(k,k);hunter(c);c.restore();player=own;}:null);
   c.restore();
  }
  function floorActors(c,s,p){
   if(s.floor<3){
    for(const pl of s.geometry.platforms){
     if(pl.kind==='balcony'&&pl.x+pl.w>s.camera.x&&pl.x<s.camera.x+960)art.balcony(c,pl,images.balconies,s.floor);
    }
   }
   fx.cones(c,s);fx.arcade(c,s,props);fx.machines(c,s);archway(c,s,false);showcase(c,s);supplies(c,s,p,s.floor,s.camera.x);
   for(const n of s.enemies){if(n.x<s.camera.x-100||n.x>s.camera.x+1060||n.hp<=0&&n.death<=0)continue;if(ArcadeEnemySpecialists.drawRam(c,n,images.ramHit))continue;if(!art.guard(c,n,images,s.time)&&!ArcadeEnemySpecialists.draw(c,n,images))root.ArcadeMissionKit.drawEnemy(c,n,images.enemy);if(s.intro>=INTRO)root.ArcadeMissionKit.enemyBar(c,n,Math.max(n.h||46,n.kind==='squire'?60:n.kind==='warden'?57:46)+11);if(n.kind==='squire')fx.squire(c,n,s.time);}
   fx.drops(c,s,p);fx.cameras(c,s);
  }
  function draw(c,s,p,e,powers,profile){ctx=c;player=p;stats=e;mode=s.mode||{};state=s;const cut=s.intro<INTRO||s.ending>=0,end=s.ending>=0?Stage.ending(s.ending,s.exit||p):null;c.save();c.imageSmoothingEnabled=false;
   const j=art.junction(s),panorama=art.background(c,s,images,j,p.x-s.camera.x);if(j)fx.portal(c,j,s.time);
   let neighbour=null;
   if(j){
    const below=s.floor===j.lower,floor=below?j.lower+1:j.lower;
    neighbour={...s,...ArcadeMallWorld.room(s,floor),floor,
     camera:{x:below?j.upperX:j.x,y:below?-j.upperY:-j.lift}};
   }
   c.save();c.translate(0,-Math.round(s.camera.y));
   const decor=root.ArcadeSceneryAnimation;
   if(s.floor<3&&s.intro>=INTRO&&!s.stairs?.active&&decor?.next){
     const scene=decor.next(s.geometry,'tiendas',s.time),layout=ArcadeMallInterior.storefront(s.floor);
     decor.place(c,scene,s.camera.x*ArcadeMallInterior.parallax,layout.threshold+2,960,41,.91,180);
   }
   root.ArcadeMallShoppers.draw(c,s,images.shoppers,panorama);c.restore();
   if(neighbour){
    c.save();c.translate(0,-Math.round(neighbour.camera.y));
    root.ArcadeMallShoppers.draw(c,neighbour,images.shoppers,art.interiorArt(images,neighbour.floor));c.restore();
   }
   if(s.floor===3){art.giant(c,s,s.boss.rage&&images.giantCracked||images.giant);art.rooftop(c,images.roofDeck,s.time);}
   c.save();c.translate(-Math.round(s.camera.x),-s.camera.y);
   art.escalators(c,s,images,j);
   if(neighbour){
    c.save();c.translate(s.camera.x-neighbour.camera.x,s.camera.y-neighbour.camera.y);
    floorActors(c,neighbour,p);c.restore();
   }
   floorActors(c,s,p);
   if(s.floor===3){rooftopGear(c,s,end);if(end){crumble(c,s,end.dust);rescue(c,s,end);}}
   if(cut){player=p=calm(p,s);mode={};}
   c.save();
   if(end?.hero.aboard);
   else if(p.form==='tank'&&p.grounded&&p.ground?.terrain&&s.floor<3){
    // The tread spans several steps; its front and rear follow the incline through both landings.
    const stair=ArcadeMallWorld.escalator(s.floor),span=80;
    const rise=ArcadeMallWorld.treadY(stair,p.x+span/2)-ArcadeMallWorld.treadY(stair,p.x-span/2);
    c.save();c.translate(p.x,p.y);c.rotate(Math.atan2(rise,span));c.translate(-p.x,-p.y);hunter(c,powers);c.restore();
   }else hunter(c,powers);
   c.restore();archway(c,s,true);
   // El poste delantero de la planta vecina también se ve al subir y al bajar.
   if(neighbour){c.save();c.translate(s.camera.x-neighbour.camera.x,s.camera.y-neighbour.camera.y);archway(c,neighbour,true);c.restore();}
   const transition=cut||s.stairs?.active;
   if(!transition){ArcadeMissionCombat.draw(c,e,powers,p,{left:s.camera.x,right:s.camera.x+960,top:s.camera.y,bottom:s.camera.y+540});root.ArcadePowerFx?.draw(c,powers,p,e);}
   for(const f of s.debris)for(let i=0;i<14;i++){const t=f.age,x=f.x+Math.sin(i*7)*100*t,y=f.y-Math.abs(Math.cos(i*4))*130*t+110*t*t;c.fillStyle=i%2?'#b8b49b':'#5f7076';c.fillRect(Math.round(x),Math.round(y),7-i%3,5+i%4);}
   if(s.floor===3&&s.boss.active&&s.ending<0)art.hazards(c,s,images,giantEffects);
   c.restore();
   art.landingRail(c,j);fx.light(c,s,p,e,powers,cut);fx.siren(c,s);
   if(!transition&&s.floor===0&&p.grounded&&!p.burrow&&ArcadeMallWorld.nearArcade(s,p)){c.save();c.translate(-Math.round(s.camera.x),-s.camera.y);fx.prompt(c,p,s.time);c.restore();}
   art.veil(c,s);
   c.restore();
  }
  // En las escenas nadie arrastra un golpe, un salto o un gancho a medias.
  function calm(p,s){return{...p,cloak:0,hurt:0,transform:0,respawnProtection:0,jumpTurn:null,jetpack:false,heroFlight:false,slide:0,ram:null,wolfAttack:null,kick:0,claw:0,landing:0,fighterPose:0,fighterImpact:null,rope:null,ladder:null,crouching:false,aim:{x:p.facing||1,y:0},anim:s.time};}
  // Lo que va por encima del encuadre: franjas de cine y fundido de la salida.
  function overlay(c,s,p){
   const cut=s.intro<INTRO?Stage.intro(s.intro,s.x):s.ending>=0?Stage.ending(s.ending,s.exit||p):null;if(!cut)return;c.save();
   if(cut.dark>0){c.globalAlpha=cut.dark;c.fillStyle='#05080d';c.fillRect(0,0,960,540);c.globalAlpha=1;}
   const k=cut.bars,top=Math.round(46*k),bottom=Math.round(58*k);c.fillStyle='#05080d';c.fillRect(0,0,960,top);c.fillRect(0,540-bottom,960,bottom);
   if(cut.hint&&k>.9){c.fillStyle='#9fb4c4';c.font='10px monospace';c.textAlign='center';c.fillText('Espacio · Saltar la escena',480,540-Math.round(bottom/2)+3);}
   c.restore();
  }
  // La primera vez que se pinta una hoja grande cuesta un tirón: se hace durante la carga.
  function warm(c,s,p,e,forms,powers){
   c.save();c.globalAlpha=.004;
   for(const img of Object.values(images))if(img?.width)c.drawImage(img,0,0,img.width,img.height,0,0,96,96);
   for(let floor=0;floor<3;floor++)art.interiorArt(images,floor);
   for(const form of forms)for(const vx of [0,120])draw(c,{...s,intro:INTRO,ending:-1},{...p,form,vx,x:300,y:FLOOR,grounded:true},e,powers,{});
   c.restore();
  }
  return{draw,overlay,warm,props};

 }
 root.ArcadeMallRenderer={create,paths};
})(window);
