(function(root){
  'use strict';
  // Una sola paleta para las viñetas, los decorados y los actores. Las rampas
  // comparten las sombras, pero separan el acero, la piel y las luces de señal.
  const ramps=[
    '05080d 0d1019 161926 202435 2c3244 414959 596275 768194 96a2b0 bdc7ce e6ece8 fffff1',
    '0a1826 102339 193553 244973 326199 5183b1 759cc6 95bddc cce7fc',
    '1b2b40 243853 344d69 45627e 577a96 638daa 79a3bc 90b7cb aaceda c8dede',
    '101e25 182e38 244553 305e6d 427d8a 619fa8 87c1c6 b8e0dd',
    '051c29 063648 07556a 097695 11a7bd 3ad9e2 86fafa d5ffff',
    '151629 26213d 393058 544477 725a9e 9776c0 b89adc e4ceff',
    '250f27 401d3b 5d2c58 893f75 ba5297 e981b6 ffc0dc',
    '2a141d 4a2028 792735 ae3341 de4141 ff6458 ff8f77 ffcdc2',
    '251918 402729 63382b 8e4b30 b86436 dc8143 f5a456 ffc879 ffe9ae',
    '3d2215 7e351a bd4519 ed6614 ff9925 ffcb34 fff573 fffbcc',
    '1c1b23 282732 353441 43424e 57545d 6e6870 8e8789 aaa093 c4b59f dacab0',
    '231d29 362c38 503d46 724e51 956561 bd8070 de9f80 eeb78d',
    '211e21 332d30 483d3b 63504a 81665a a88470 cca487 e5c5a7 f9e4ce',
    '272723 393831 514f41 696552 887e62 a69873 c9b47d e4d39a',
    '1b221e 2b382a 445133 626d3b 829341 afc74c d0f47a',
    '0a201e 10352e 1a5141 297456 38a764 5cd684 95ffc4'
  ];
  // 5 bits por canal para consultar una tabla en vez de buscar el tono más
  // cercano por cada píxel de cada fotograma. Sin ruido temporal en los fondos.
  function table(){
    const colors=ramps.join(' ').split(' ').map(hex=>{
      const n=parseInt(hex,16);return [n>>16,n>>8&255,n&255];
    });
    const lut=new Uint8Array(32768*3);
    for(let i=0;i<32768;i++){
      const r=(i>>10)*8+4,g=(i>>5&31)*8+4,b=(i&31)*8+4;
      let best=Infinity,match;
      for(const rgb of colors){
        const dr=r-rgb[0],dg=g-rgb[1],db=b-rgb[2];
        const d=3*dr*dr+5*dg*dg+2*db*db+(dr-dg)**2+(db-dg)**2;
        if(d<best){best=d;match=rgb;}
      }
      lut.set(match,i*3);
    }
    return lut;
  }
  let lut,grid,readable=true;
  let storyLayer;
  // Trama de cuatro por cuatro, fija en la rejilla del plano.
  const bayer=[-8,0,-6,2,4,-4,6,-2,-5,3,-7,1,7,-1,5,-3];
  const channel=n=>Math.max(0,Math.min(255,n))>>3;
  function colorize(pixels,width){
    lut=lut||table();
    for(let i=0,x=0,row=0;i<pixels.length;i+=4){
      const bias=pixels[i+1]<27?0:bayer[row+(x&3)];
      if(++x===width){x=0;row=(row+4)&15;}
      const key=(channel(pixels[i]+bias)<<10|channel(pixels[i+1]+bias)<<5|channel(pixels[i+2]+bias))*3;
      pixels[i]=lut[key];pixels[i+1]=lut[key+1];pixels[i+2]=lut[key+2];
    }
  }
  // Conservar el detalle de las caras pequeñas en las entradas jugables.
  // En los planos completos la cuadrícula es independiente del monitor.
  function surface(w,h){
    if(!grid)grid=root.document.createElement('canvas').getContext('2d',{willReadFrequently:true});
    if(grid.canvas.width!==w||grid.canvas.height!==h){
      grid.canvas.width=w;grid.canvas.height=h;readable=true;
    }
    grid.setTransform(1,0,0,1,0,0);
    grid.fillStyle='#05080d';grid.fillRect(0,0,w,h);
    return grid;
  }
  function present(c,w,h){
    const src=grid.canvas;
    if(readable){
      try{
        const frame=grid.getImageData(0,0,src.width,src.height);
        colorize(frame.data,src.width);grid.putImageData(frame,0,0);
      }catch(error){
        if(error.name!=='SecurityError')throw error;
        readable=false; // file:// puede permitir dibujar los sprites pero impedir la lectura.
      }
    }
    c.save();c.imageSmoothingEnabled=false;c.drawImage(src,0,0,w,h);c.restore();
  }
  function shot(c,scene,time,v){
    const g=surface(Math.round(v.w/2),Math.round(v.h/2));
    g.save();g.scale(g.canvas.width/v.w,g.canvas.height/v.h);g.imageSmoothingEnabled=false;
    try{scene.draw(g,time,v);}finally{g.restore();}
    present(c,v.w,v.h);
  }
  // Para las secuencias que se desarrollan en el escenario jugable, antes
  // de superponer las bandas, los rótulos y los controles.
  function finish(c){
    // El escenario jugable se sigue pintando detrás de la historia a pantalla completa.
    storyLayer=storyLayer||root.document.getElementById('briefing');
    if(storyLayer?.hidden===false)return;
    const {width:w,height:h}=c.canvas;
    if(!w||!h)return;
    const step=h>=540?2:1;
    const g=surface(Math.round(w/step),Math.round(h/step));
    g.imageSmoothingEnabled=true;
    g.drawImage(c.canvas,0,0,g.canvas.width,g.canvas.height);
    c.save();c.setTransform(1,0,0,1,0,0);c.globalAlpha=1;c.globalCompositeOperation='source-over';
    present(c,w,h);c.restore();
  }
  const clamp=x=>Math.max(0,Math.min(1,x));
  function smooth(x){const t=clamp(x);return t*t*(3-2*t);}
  // Las poses de cine son copias. El último paso cae en las coordenadas
  // reales de aparición sin mover la cámara, las colisiones ni el guardado.
  function actor(p,s,entry){
    const end=s.ending>=0,t=end?s.ending:s.intro;
    if(!end&&!(t<(entry==='dive'?5:4)))return p;
    const a={...p,anim:(p.anim||0)+t,cloak:0,respawnProtection:0,hurt:0,
      jumpTurn:null,jetpack:false,heroFlight:false,transform:0,slide:0,ram:null,
      wolfAttack:null,kick:0,claw:0,fighterImpact:null,rope:null,ladder:null};
    if(end){
      a.vx=0;
      const ground=s.geometry?.platforms?.[0];
      if(entry==='walk'&&!p.grounded&&ground&&p.y<ground.y){
        const fall=clamp(t/Math.sqrt((ground.y-p.y)/720));
        a.y=p.y+(ground.y-p.y)*fall*fall;a.grounded=fall===1;a.vy=fall<1?180:0;
      }
      return a;
    }
    if(entry==='dive'){
      const u=smooth(t/4.3);
      a.x-=Math.round(146*(1-u));a.y-=Math.round((210+Math.sin(t*4)*9)*(1-u));
      a.vx=60*(1-u);a.vy=80*(1-u);
    }else if(entry==='beam'){
      const u=smooth((t-.35)/2.5);
      a.y-=Math.round((p.y+64)*(1-u));a.grounded=u===1;a.vy=u<1?125:0;
      a.landing=Math.max(0,1-Math.abs(t-2.86)*4)*.16;
    }else{
      const distance=p.x-s.camera.x+66;
      const u=clamp((t-.25)/2.7),remaining=distance*(1-u);
      a.x-=Math.round(remaining);a.vx=u>0&&u<1?distance/2.7:0;
      a.grounded=true;a.facing=1;
      a.walkCycle=0;
      if(a.vx)root.ArcadeSoldierAnimation?.advanceWalk?.(a,(distance-remaining)/a.vx);
    }
    return a;
  }
  function beam(c,x,floor,t){
    const k=smooth(t/.48)*(1-smooth((t-2.85)/.7));
    if(!k)return;
    c.save();c.translate(Math.round(x),Math.round(floor));
    for(let i=0;i<4;i++){
      const r=2*Math.round((34-i*5)*k);
      c.fillStyle='#6bfafa20';c.fillRect(-r,-floor,r*2,floor);
      c.fillStyle='#a3ffff87';c.fillRect(-r,-i*2,r*2,2);
    }
    c.fillStyle='#b8ffff';
    for(let i=0;i<26;i++){
      const y=2*Math.floor((t*110+i*43)%(floor/2));
      c.fillRect(2*Math.round(Math.sin(19*i)*28*k),-floor+y,2,i%3?4:12);
    }
    c.restore();
  }
  const api={shot,finish,colorize,actor,beam};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ArcadePixelCinema=api;
})(typeof window!=='undefined'?window:globalThis);
