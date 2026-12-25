(function(root){
  'use strict';
  // Each tile is painted for a single narrative action, in reading order.
  // Solo paisajes, máquinas y manos: las personas de cuerpo entero las pone el
  // reparto de la partida, para que nadie cambie de proporciones entre planos.
  const plates={
    'four-intro':'assets/sprites/historia-four-intro-24.webp',
    'four-outro':'assets/sprites/historia-four-outro-24.webp',
    'five-intro':'assets/sprites/historia-five-intro-24.webp',
    'five-outro':'assets/sprites/historia-five-outro-24.webp',
    'six-outro':'assets/sprites/historia-six-outro-24.webp',
    'seven-intro':'assets/sprites/historia-seven-intro-24.webp',
    'seven-outro':'assets/sprites/historia-seven-outro-24.webp',
    'nine-release':'assets/sprites/historia-nine-release-8.webp',
    'nine-scramble':'assets/sprites/historia-nine-scramble-8.webp',
    'ten-intro':'assets/sprites/historia-ten-intro-8.webp',
    'ten-outro':'assets/sprites/historia-ten-outro-8.webp',
    'nine-gate':'assets/sprites/historia-nine-release-8.webp',
    'nine-interlock':'assets/sprites/historia-nine-interlock-8.webp',
    'nine-passage':'assets/sprites/historia-nine-passage-8.webp',
    'nine-taxi':'assets/sprites/historia-nine-taxi-8.webp',
    'eight-signal':'assets/sprites/historia-eight-signal-24.webp',
    'nine-patrol':'assets/sprites/historia-nine-patrol-8.webp',
    'nine-launch':'assets/sprites/historia-nine-launch-8.webp',
    'ten-formation':'assets/sprites/historia-ten-formation-8.webp',
    'ten-vector':'assets/sprites/historia-ten-vector-8.webp',
    'ten-escape':'assets/sprites/historia-ten-escape-8.webp',
    'cenit-picado':'assets/sprites/historia-cenit-picado-8.webp',
    'cenit-mar':'assets/sprites/historia-cenit-mar-8.webp',
    'cenit-estela':'assets/sprites/historia-cenit-estela-8.webp',
    'cenit-regreso':'assets/sprites/historia-cenit-regreso-v2-8.webp'
  };
  const shots={
    four:{convoy:'four-intro',botin:'four-outro'},
    five:{submarino:'five-intro',libros:'five-outro'},
    six:{senal:'six-outro'},
    seven:{haz:'seven-intro',apagon:'seven-outro'},
    eight:{senal:'eight-signal'},
    nine:{signal:'nine-gate',patrol:'nine-patrol',launch:'nine-launch',control:'nine-interlock',release:'nine-release',scramble:'nine-scramble'},
    ten:{formation:'ten-formation',vector:'ten-vector',rupture:'ten-outro',escape:'ten-escape'}
  };
  const cache=new Map();
  function load(id){
    if(!plates[id]||!root.Image)return;
    if(!cache.has(id)){
      const img=new root.Image();
      img.decoding='async';cache.set(id,img);
      img.onerror=()=>root.setTimeout(()=>{if(cache.get(id)===img)cache.delete(id);},30000);
      img.src=plates[id];
    }
    return cache.get(id);
  }
  function draw(c,id,time,v,span=2.4){
    const img=load(id);
    if(!img?.complete||!img.naturalWidth)return false;
    // Celdas de 512×216: 8 dibujos en las láminas antiguas, 24 en las de movimiento continuo.
    const fw=512,fh=216,cols=Math.max(1,Math.round(img.naturalWidth/fw)),count=cols*Math.max(1,Math.round(img.naturalHeight/fh));
    const progress=Math.min(1,Math.max(0,time/span));
    let frame=v.still?Math.round((count-1)*.7):Math.min(count-1,Math.floor(progress*count));
    // La compuerta que se cierra es la que se abre, vista al revés.
    if(id==='nine-gate')frame=v.still?0:Math.max(0,4-frame);
    // Llena el cuadro entre la franja de cine y el subtítulo (hasta el 19 % en teléfonos bajos),
    // con un acercamiento lento. En pantallas muy anchas, la misma lámina en penumbra cierra los lados.
    const top=v.h*.1,bottom=v.h*.82,tall=bottom-top,fit=Math.min(v.w/fw,tall/fh),scale=Math.min(Math.max(v.w/fw,tall/fh),fit*1.12)*(v.still?1:1+.035*progress);
    const width=fw*scale,height=fh*scale,sx=(frame%cols)*fw,sy=Math.floor(frame/cols)*fh;
    c.save();c.imageSmoothingEnabled=false;c.fillStyle='#05080d';c.fillRect(0,0,v.w,v.h);
    c.beginPath();c.rect(0,Math.round(top),v.w,Math.round(tall));c.clip();
    if(width<v.w-1){const wide=v.w/fw*1.02;c.drawImage(img,sx,sy,fw,fh,-v.w*.01,(top+bottom-fh*wide)/2,v.w*1.02,fh*wide);c.fillStyle='rgba(5,8,13,.72)';c.fillRect(0,0,v.w,v.h);}
    c.drawImage(img,sx,sy,fw,fh,Math.round((v.w-width)/2),Math.round((top+bottom-height)/2),Math.round(width),Math.round(height));c.restore();
    return true;
  }
  function decorate(set,list){
    return list.map((raw,index)=>{
      const shot=root.ArcadeStoryCinema.normalize(raw,index);
      const id=shots[set]?.[shot.id];
      if(!id)return raw;
      load(id);
      const follow={'nine-release':'nine-passage','nine-scramble':'nine-taxi'}[id];
      if(follow)load(follow);
      return {...shot,draw(c,t,v){
        // A close-up followed by the moving wide shot. Consecutive captions share the
        // same shot clock so irreversible gestures never start over mid-sentence.
        if(follow){
          if(t>=2.65&&!v.still){
            if(t<5.4&&draw(c,follow,t-2.65,v,2.65))return;
            if(t>=5.4){shot.draw(c,t,v);return;}
          }
          if(draw(c,id,t,v,2.55))return;
        }else if(id==='nine-interlock'){
          // El engranaje no deja de girar mientras dura el plano.
          if(draw(c,id,v.still?t:t%1.6,v,1.6))return;
        }else if((v.still||t<2.65)&&draw(c,id,t,v,2.5))return;
        shot.draw(c,t,v);
      }};
    });
  }
  root.ArcadeStoryIllustrations={load,draw,decorate};
})(typeof window==='undefined'?globalThis:window);
