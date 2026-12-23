(function(root){
  'use strict';
  // El puntero vive en las coordenadas internas del lienzo, incluso a pantalla completa.
  function bind(canvas,enabled,touchFire=false){
    let cursor=null,trigger=null,tapped=false;
    function reset(){
      if(cursor)canvas.classList.remove('aiming');
      cursor=null;trigger=null;tapped=false;
    }
    function point(event){
      if(!enabled()){reset();return false;}
      if(event.pointerType==='touch')return touchFire;
      if(!event.isPrimary)return false;
      const rect=canvas.getBoundingClientRect();
      const x=(event.clientX-rect.left)/rect.width,y=(event.clientY-rect.top)/rect.height;
      if(!(x>=0&&x<=1&&y>=0&&y<=1)){reset();return false;}
      cursor={x:x*canvas.width,y:y*canvas.height};
      canvas.classList.add('aiming');return true;
    }
    canvas.addEventListener('pointermove',point);
    canvas.addEventListener('pointerdown',event=>{
      if(event.button!==0||trigger!==null||!point(event))return;
      if(event.pointerType==='touch')reset();
      event.preventDefault();canvas.focus({preventScroll:true});
      trigger=event.pointerId;tapped=true;canvas.setPointerCapture(trigger);
    });
    canvas.addEventListener('pointerup',e=>{if(e.pointerId===trigger)trigger=null;});
    for(const name of ['pointercancel','lostpointercapture','pointerleave'])canvas.addEventListener(name,e=>{
      if(e.pointerId===trigger||name==='pointerleave'&&e.pointerType!=='touch')reset();
    });
    window.addEventListener('blur',reset);
    return {reset,consume(){tapped=false;},get cursor(){return cursor;},get firing(){return trigger!==null||tapped;}};
  }
  function draw(c,mouse){
    if(!mouse)return;
    const locked=mouse.id!=null;
    c.save();c.translate(Math.round(mouse.x),Math.round(mouse.y));
    for(let i=0;i<4;i++){
      c.fillStyle='#091524';c.fillRect(-2,-12,5,9);
      c.fillStyle=locked?'#ffad45':'#b5ffff';c.fillRect(-1,-11,3,7);
      c.fillStyle='#fff';c.fillRect(0,-11,1,7);
      c.rotate(Math.PI/2);
    }
    c.fillStyle=locked?'#ff5033':'#fff';c.fillRect(-1,-1,3,3);c.restore();
  }
  root.ArcadeVehicleSight={bind,draw};
})(window);
