(function(root){
 'use strict';
 const cuts={deck:[12,344,642,172],tower:[674,49,347,474],jet:[1027,313,509,208],cloud:[16,576,570,164],crate:[616,677,296,206],heli:[936,640,600,240]};
 function create(images){
  const theatre=root.ArcadeAirTheatre?.create(art);
  function art(c,key,x,y,w,h){c.drawImage(images.airAtlas,...cuts[key],Math.round(x),Math.round(y),Math.round(w),Math.round(h));}
  // Disco del sol por filas de dos píxeles, con el halo en el mismo escalonado.
  function sun(c,x,y){
    for(const [radius,color,alpha] of [[24,'#ffedba',.13],[18,'#ffedba',.2],[12,'#ffedba',1],[8,'#fff8dc',1]]){
      c.globalAlpha=alpha;c.fillStyle=color;
      for(let row=-radius;row<radius;row+=2){const half=Math.round(Math.sqrt(radius*radius-(row+1)*(row+1))/2)*2;c.fillRect(x-half,y+row,half*2,2);}
    }
    c.globalAlpha=1;
  }
  function sky(c,w,h,time,camera,rise=0){const g=c.createLinearGradient(0,0,0,h);g.addColorStop(0,'#254566');g.addColorStop(.55,'#69a8c5');g.addColorStop(1,'#d1decc');c.fillStyle=g;c.fillRect(0,0,w,h);sun(c,Math.round(w*.77+11),56);for(let i=0;i<7;i++){const span=w+650,x=((i*379-time*(10+i*2)-camera.x*.12)%span+span)%span-500;art(c,'cloud',x,70+rise*.12+(i*67)%(Math.max(160,h-60)),500,140);}root.ArcadeWorldLighting?.sky(c,{x:camera.x,y:camera.y},w,h,time,{mission:1});}
  // The insertion is drawn in world space on the very same plate that supports play.
  function insertSoldier(c,state,w,h){
    const L=root.ArcadeLevelThree,ground=state.geometry.platforms[0];
    const floor=root.ArcadePhysics.surfaceY(ground,L.INSERTION.x),t=state.introAge;
    const drop=L.insertion(t,w,h,floor);
    const actor={...state.player,x:drop.x,y:drop.y,grounded:drop.grounded,anim:t,landing:drop.landing,
      rope:drop.grounded?null:{},facing:1,aim:{x:1,y:0}};
    const paint=()=>root.ArcadeMissionKit.drawShooter(c,actor,{},state.combat,images,{},state.geometry.platforms);
    if(drop.rope>0){
      c.fillStyle='#3b3126';c.fillRect(Math.round(drop.heliX)-1,Math.round(drop.sill),2,Math.ceil((floor-drop.sill-4)*drop.rope));
    }
    if(drop.grounded)paint();
    else if(drop.y>drop.sill){
      c.save();c.beginPath();c.rect(actor.x-75,drop.sill,150,Math.ceil(drop.y-drop.sill)+2);c.clip();paint();c.restore();
    }
    const cabin=!drop.grounded&&drop.y-drop.sill<56?paint:null;
    root.ArcadeRescueHelicopter.draw(c,images.rescueHeli,drop.heliX,drop.sill,L.INSERTION.heliWidth,t,cabin);
  }
  // Las pasarelas se apoyan en las mismas patas pintadas de la torre de mando: media pata de la
  // lámina y su reflejo, metidas por debajo del casco de la pasarela para que nada quede en el aire.
  const LEG=[701,389,128,129];
  function gantry(c,p){
    const top=Math.round(p.y+13),h=621-top,w=Math.round(p.w*.84),x=Math.round(p.x+(p.w-w)/2),half=Math.ceil(w/2);
    c.fillStyle='#0b111680';c.fillRect(x+6,619,w-12,3);
    c.drawImage(images.airAtlas,...LEG,x,top,half,h);
    c.save();c.translate(x+w,0);c.scale(-1,1);c.drawImage(images.airAtlas,...LEG,0,top,half,h);c.restore();
  }
  // Focos de trabajo bajo la pasarela: cono cálido y charco de luz en la cubierta.
  function worklights(c,p,t){
    for(const u of [.36,.64]){const x=Math.round(p.x+p.w*u),y=Math.round(p.y+41),on=.8+.2*Math.sin(t*13+x)*Math.sin(t*3.1+x);
      c.fillStyle='#10171b';c.fillRect(x-4,y-5,9,5);c.fillStyle='#ffe7a3';c.fillRect(x-3,y,7,2);
      c.save();c.globalCompositeOperation='screen';const g=c.createLinearGradient(0,y,0,620);g.addColorStop(0,'rgba(255,214,140,'+(.3*on).toFixed(3)+')');g.addColorStop(1,'rgba(255,214,140,.03)');c.fillStyle=g;c.beginPath();c.moveTo(x-3,y+2);c.lineTo(x+4,y+2);c.lineTo(x+34,620);c.lineTo(x-33,620);c.fill();c.restore();}
  }
  function draw(c,state,camera,w,h,loadout){const t=state.time;c.save();c.imageSmoothingEnabled=false;
   const End=root.ArcadeMissionEndings,ending=state.endingAge>=0&&!!End;
   const entering=state.introAge<root.ArcadeLevelThree.INSERTION.duration;
   // Lo que ha subido la cámara sobre la cubierta: cada fondo baja lo que le toca por su lejanía.
   const rise=620-h*.84-camera.y;
   sky(c,w,h,t,camera,rise);
   if(!entering&&!ending)theatre?.sky(c,t,camera,w,h,rise);
   const decor=root.ArcadeSceneryAnimation;
   if(decor&&!entering){
     if(decor.next){
       const gull=decor.next(state,'aire',t);
       // La gaviota vuela sobre la cubierta: su trayectoria es del mundo, ni corre ni salta con el cazador.
       decor.place(c,gull,camera.x,h*.23+rise+Math.sin(t*2)*3,w,52,.92,w+76);
     }
     const x=decor.pass(w*.16+120+t*28-camera.x*.10,w,100);
     if(x>-62&&x<w+62)decor.draw(c,'plane',t,x,h*.31+rise*.10+Math.sin(t*.46)*3,100,.78);
   }
   // A second carrier in the formation makes flight and the scale of the fleet visible during play.
   // Al terminar la misión, la escolta se queda atrás y se pierde en la bruma.
   const astern=ending?End.script(state.endingAge).dusk:0;c.globalAlpha=.45*(1-astern);c.drawImage(images.carrier,w*.52-camera.x*.025-astern*90,110+rise*.025,430,287);c.globalAlpha=1;
   c.save();c.translate(-Math.round(camera.x),-Math.round(camera.y));
   if(ending)c.save(),End.shipTransform(c,state.endingAge);
   for(const x of [1330,2640,3690,4900]){if(x<camera.x-500||x>camera.x+w+300)continue;art(c,'tower',x-145,620-260,290,260);c.fillStyle=Math.sin(t*4+x)>0?'#ff8066':'#603b43';c.fillRect(x+36,358,4,4);c.save();c.translate(x+55,402);c.scale(Math.cos(t*1.8),1);c.strokeStyle='#9bc0c7';c.strokeRect(-19,-14,38,25);c.restore();}
   // The plating has a lit top face about 9 px tall. Raising the art by 7 px puts
   // every foot, footing and wreck on that face instead of on its upper edge.
   for(let x=Math.floor(camera.x/400)*400;x<Math.min(7800,camera.x+w+400);x+=400){art(c,'deck',x,613,402,140);c.fillStyle=Math.sin(t*5-x)>.4?'#8bedee':'#476c77';c.fillRect(x+70,624,5,3);}
   if(!ending)theatre?.runway(c,t,camera,w);
   for(const p of state.geometry.platforms.slice(1)){if(p.x+p.w<camera.x||p.x>camera.x+w)continue;if(!p.solid)gantry(c,p);art(c,'deck',p.x,p.y-6,p.w,32);if(!p.solid)worklights(c,p,t);if(p.solid)art(c,'crate',p.x,p.y+13,p.w,620-p.y-13);}
   for(const x of [370,2130,4100,5660])if(x>camera.x-300&&x<camera.x+w+300){c.fillStyle='#0b111666';c.fillRect(x+30,618,180,4);art(c,'jet',x,554,240,66);}
   // Un caza de la escolta despega por encima, con la posquema encendida.
   if(!ending)theatre?.launch(c,t,camera,w);
   if(state.mecha?.active&&state.mecha.hp>0){
     for(const x of [6160,7620]){
       c.fillStyle='#26323b';c.fillRect(x-9,616,18,5);
       c.fillStyle=Math.sin(t*5)>0?'#ffc06a':'#a34e33';c.fillRect(x-6,615,12,2);
     }
   }
   for(const [cell,x] of [[1,7085],[2,7405]])if(images.lots&&x>camera.x-140&&x<camera.x+w+140){c.fillStyle='#0b111666';c.fillRect(x-60,618,124,4);c.drawImage(images.lots,cell*278,0,278,199,x-62,532,124,89);}
   loadout(entering,ending);if(entering)insertSoldier(c,state,w,h);
   if(ending){
     End.drawDeck(c,state.endingAge,t);c.restore();
     End.drawHeli(c,state.endingAge,images.rescueHeli,t,()=>state.boarding?.(1,true));
     const pose=End.script(state.endingAge,state.exitX).player;if(!pose.hidden)state.boarding?.(pose.hop);
   }
   c.restore();
   // Foreground wisps are fast, translucent, and kept away from the aiming centre.
   for(let i=0;i<3;i++){const span=w+1000,x=((i*580-t*(340+i*70))%span+span)%span-650;c.globalAlpha=.18;art(c,'cloud',x,i===1?h-70:20+i*31,650,125);}c.globalAlpha=1;
   c.restore();
  }
  return{draw};
 }
 root.ArcadeLevelThreeRenderer={create};
})(window);
