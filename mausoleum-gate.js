(function(root){
  'use strict';
  // Rejas de la portada del mausoleo (assets/sprites/build-mausoleum-gate.py).
  // Mientras vive el Heraldo están encadenadas; al caer, el candado revienta y las
  // hojas giran hacia dentro. `age` son los segundos transcurridos desde la rotura.
  const W=120,H=240,FRAMES=16,FALL=.11,SWING=.13,DURATION=5*FALL+10*SWING;
  // Los tres primeros cuadros son el latido del candado; el resto, la apertura.
  function frame(age,time=0){
    if(!(age>0))return[0,1,2,1][Math.floor(time*5)%4];
    if(age<5*FALL)return 3+Math.min(4,Math.floor(age/FALL));
    return Math.min(FRAMES-1,8+Math.floor((age-5*FALL)/(SWING*10/8)));
  }
  const isOpen=age=>age>=DURATION;
  // Avanza solo con el Heraldo muerto y la puerta a la vista: nadie se pierde la apertura.
  // Devuelve los sonidos que tocan en este paso.
  function advance(gate,dt,{sealed,visible}){
    if(sealed||isOpen(gate.age)||!visible&&!(gate.age>0))return[];
    const before=gate.age,sounds=[];gate.age=Math.min(DURATION,before+dt);
    if(before<=0)sounds.push('steelTear');
    if(before<4*FALL&&gate.age>=4*FALL)sounds.push('debris');
    if(before<5*FALL&&gate.age>=5*FALL)sounds.push('door');
    return sounds;
  }
  function create(open=false){return{age:open?DURATION:0};}
  // `base` es el suelo de la portada; `kx` y `ky`, su escala respecto al tamaño de juego (520×505).
  function draw(c,image,x,base,age,time,kx=1,ky=kx){
    if(!image)return;const n=frame(age,time),w=Math.round(W*kx),h=Math.round(H*ky),left=Math.round(x-W*kx/2),top=Math.round(base-h);
    c.drawImage(image,n*W,0,W,H,left,top,w,h);
  }
  const api={W,H,FRAMES,DURATION,create,advance,frame,isOpen,draw};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ArcadeMausoleumGate=api;
})(typeof window!=='undefined'?window:globalThis);
