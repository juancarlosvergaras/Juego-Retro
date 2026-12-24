(function(root){
  'use strict';
  // Puntería libre con el mouse para cualquier misión a pie: el personaje mira y
  // dispara hacia el cursor mientras las teclas solo lo mueven.
  //   clic izquierdo: disparar · clic derecho: ataque secundario o poder
  //   rueda: cambiar de arma    · clic de la rueda: cambiar de poder
  // El último dispositivo usado manda: al apuntar o disparar con el teclado o con
  // el stick derecho la mira se retira, y vuelve en cuanto se mueve el mouse.
  // El táctil no pasa por aquí. La moto de la misión 4, el buceo de la 5 y el hidroplano de la 9
  // también la usan; el avión de la 10 conserva su mira (vehicle-sight.js) hasta que le llegue el turno.
  const AIM_KEYS=new Set(['KeyJ','KeyX','Numpad0','KeyI','KeyK','KeyQ','KeyC','KeyO','KeyM']);
  const NEAR=30,DEAD=7;
  const swimmer=()=>typeof module!=='undefined'&&module.exports?require('./sea-sprites.js'):root.ArcadeSeaSprites;
  const afloat=p=>!!p.swimming&&!p.onMotorcycle;
  // Altura del hombro: el eje sobre el que gira el arma. A nado, el centro del cuerpo.
  function shoulder(p){
    if(afloat(p))return swimmer().point(p,0,0);
    if(p.form==='robot')return{x:p.x,y:p.y-35};
    if(p.form==='tank')return{x:p.x,y:p.y-26};
    if(p.form==='wolf')return{x:p.x,y:p.y-38};
    return{x:p.x,y:p.y-(p.crouching?20:p.form&&p.form!=='soldier'?38:30)};
  }
  // Dirección que hace pasar el disparo por el punto señalado. La bala no sale del
  // hombro sino de la boca del arma, que además gira con la mira: dos pasadas bastan
  // para que la trayectoria cruce el cursor. Muy cerca del cuerpo se usa el hombro.
  function solve(p,target,muzzle){
    const pivot=shoulder(p),facing=p.facing||1;let dx=target.x-pivot.x,dy=target.y-pivot.y;
    // Justo encima o debajo del personaje se conserva el lado al que mira: no parpadea.
    const side=Math.abs(dx)<DEAD?facing:Math.sign(dx);
    if(Math.abs(dx)<DEAD)dx=side*Math.max(.01,Math.abs(dx));
    const length=Math.hypot(dx,dy)||1,first={x:dx/length,y:dy/length};
    if(!muzzle||length<=NEAR*1.6)return first;
    // El cuerpo cambia de postura según la inclinación y con ella salta la boca del
    // arma: se prueban varias pasadas y gana la que más se acerca al cursor.
    let aim=first,best=first,error=Infinity;
    for(let i=0;i<5;i++){
      const origin=muzzle({...p,aim,facing:side}),mx=target.x-origin.x,my=target.y-origin.y,reach=Math.hypot(mx,my);
      // Si el cursor queda por detrás de la boca del cañón, la corrección daría la vuelta.
      if(reach<NEAR*.5||mx*aim.x+my*aim.y<=0)break;
      const miss=Math.abs(mx*aim.y-my*aim.x);if(miss<error-.01){error=miss;best=aim;}
      if(miss<.5)break;
      const x=Math.sign(mx)===side?mx/reach:side*.001,norm=Math.hypot(x,my/reach)||1;
      aim={x:x/norm,y:my/reach/norm};
    }
    return best;
  }
  function muzzleFor(slot){
    const A=typeof module!=='undefined'&&module.exports?require('./arsenal.js'):root.ArcadeArsenal;
    return p=>afloat(p)&&p.form!=='robot'?swimmer().muzzle(p):p.form==='robot'?A.robotMuzzle(p,0,slot):p.form&&p.form!=='soldier'?shoulder(p):A.muzzle(p,slot);
  }
  // Mezcla la mira con las órdenes del jugador. Función pura: sin documento ni eventos.
  function apply(input,p,target,slot=3){
    if(!target||input.aimVector||p.transform>0||p.rope)return input;
    // En la escalera no hay mira libre, pero las teclas siguen siendo de movimiento: disparar no frena la subida.
    if(p.ladder)return{...input,mouseAim:true};
    // El lobo no apunta: corre hacia donde va y solo se vuelve hacia el cursor al atacar.
    if(p.form==='wolf'&&!input.fire&&!input.kick)return input;
    return{...input,aimVector:solve(p,target,muzzleFor(slot)),mouseAim:true};
  }
  // options: enabled(), onPrimary(), onRelease(), onSecondary(pulsado), onWheel(±1), onMiddle(),
  // toWorld({x,y}) convierte píxeles del lienzo en coordenadas del mundo.
  function bind(canvas,options){
    const enabled=options.enabled||(()=>true),settings=options.settings||(()=>({aim:'free'}));
    let cursor=null,source='none',fire=null,secondary=false,wheel=0;
    const free=()=>settings().aim!=='classic';
    function show(on){canvas.classList?.toggle('aiming',!!on);}
    function place(event){
      const rect=canvas.getBoundingClientRect(),x=(event.clientX-rect.left)/(rect.width||1),y=(event.clientY-rect.top)/(rect.height||1);
      if(!Number.isFinite(x)||!Number.isFinite(y))return;
      // Al arrastrar fuera del lienzo la mira se queda en el borde: no se pierde el control.
      cursor={x:Math.max(0,Math.min(1,x))*canvas.width,y:Math.max(0,Math.min(1,y))*canvas.height};
      source='mouse';show(free());
    }
    function release(){if(fire!==null){fire=null;options.onRelease?.();}if(secondary){secondary=false;options.onSecondary?.(false);}}
    function reset(){release();cursor=null;source='none';show(false);}
    const mouse=e=>e.pointerType!=='touch'&&e.isPrimary!==false;
    canvas.addEventListener('pointermove',e=>{
      if(!mouse(e))return;place(e);
      // Con un botón ya pulsado los demás no emiten pointerdown: se leen de `buttons`.
      if(!enabled()||fire===null&&!secondary)return;
      const left=!!(e.buttons&1),right=!!(e.buttons&2);
      if(fire!==null&&!left){fire=null;options.onRelease?.();}else if(fire===null&&left){fire=e.pointerId;options.onPrimary?.(e);}
      if(secondary!==right){secondary=right;options.onSecondary?.(right);}
    });
    canvas.addEventListener('pointerdown',e=>{
      if(!enabled())return;
      if(e.pointerType==='touch'){if(e.button===0){source='touch';show(false);cursor=null;fire=e.pointerId;options.onPrimary?.(e);}return;}
      if(Number.isFinite(e.clientX))place(e);
      if(e.button===0){fire=e.pointerId??1;options.onPrimary?.(e);}
      else if(e.button===2){e.preventDefault?.();secondary=true;canvas.focus?.({preventScroll:true});options.onSecondary?.(true);}
      else if(e.button===1){e.preventDefault?.();options.onMiddle?.();}
    });
    for(const type of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(type,release);
    canvas.addEventListener('pointerleave',e=>{if(mouse(e)&&fire===null){show(false);if(!secondary)cursor=null;}});
    // El clic derecho es del juego; el menú del navegador queda para el resto de la página.
    canvas.addEventListener('contextmenu',e=>e.preventDefault());
    canvas.addEventListener('wheel',e=>{
      e.preventDefault();if(!enabled()||!e.deltaY)return;
      // Los paneles táctiles mandan muchos saltos pequeños: se acumulan hasta un paso.
      wheel=Math.sign(wheel)===Math.sign(e.deltaY)?wheel+e.deltaY:e.deltaY;
      if(Math.abs(wheel)>=(e.deltaMode?1:40)){options.onWheel?.(Math.sign(wheel));wheel=0;}
    },{passive:false});
    root.addEventListener?.('keydown',e=>{if(AIM_KEYS.has(e.code)&&source==='mouse'){source='keys';show(false);}});
    root.addEventListener?.('blur',reset);
    const aiming=()=>free()&&source==='mouse'&&!!cursor;
    return{reset,release,
      get cursor(){return aiming()?cursor:null;},get active(){return aiming();},get source(){return source;},
      get target(){return aiming()?(options.toWorld?options.toWorld(cursor):cursor):null;},
      apply(input,p,slot){
        // El stick derecho acaba de apuntar: la mira del mouse se retira.
        if(input.aimVector&&source==='mouse'){source='pad';show(false);}
        return apply(input,p,this.target,slot);
      }};
  }
  const api={bind,apply,solve,shoulder,AIM_KEYS};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ArcadeMouseAim=api;
})(typeof window!=='undefined'?window:globalThis);
