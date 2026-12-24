(function(root){
  'use strict';
  const clamp=v=>Math.max(0,Math.min(1,v)),ease=v=>{v=clamp(v);return v*v*(3-2*v);};
  function scene(t){
    const catchup=ease((t-1.6)/4.5);
    return {lead:{x:.63+Math.sin(t*.28)*.002,y:.32+Math.sin(t*.45)*.001,size:.38},
      ally:{x:-.35+catchup*.68,y:.20+Math.sin(t*.4+1)*.001,size:.29,visible:t>=1.6},
      scenery:(t*.006)%2,blur:ease((t-2.5)/4.5),
      title:ease((t-3)/1.3),subtitle:ease((t-4.7)/1.4),ready:t>=7.5};
  }
  // El vuelo se dibuja entero en un lienzo pequeño (bloques de 2×2 como las demás
  // cinemáticas) y el navegador solo lo amplía. Antes se animaba un desenfoque CSS
  // sobre toda la ventana: era lo más caro de la misión justo en su último plano.
  const HEIGHT=540;
  const hash=n=>{const s=Math.sin(n*127.1+311.7)*43758.5453;return s-Math.floor(s);};
  function create({drawHelicopter,onFinish,sky=null}){
    const layer=document.createElement('section');layer.id='victory-screen';layer.className='victory-screen';layer.hidden=true;
    layer.setAttribute('role','dialog');layer.setAttribute('aria-modal','true');layer.setAttribute('aria-label','Victoria · Cap Dollar, The Hunter');
    layer.innerHTML='<canvas aria-hidden="true"></canvas><div class="victory-vignette" aria-hidden="true"></div><div class="victory-titles"><p class="victory-kicker">MISIÓN CUMPLIDA</p><h1><span>Cap</span> <span>Dollar</span></h1><p class="victory-subtitle"><span>The Hunter</span></p></div><button class="victory-next" type="button">Omitir escena</button>';
    document.body.append(layer);
    const canvas=layer.querySelector('canvas'),ctx=canvas.getContext('2d'),title=layer.querySelector('h1'),subtitle=layer.querySelector('.victory-subtitle'),kicker=layer.querySelector('.victory-kicker'),button=layer.querySelector('button');
    let active=false,age=0,ready=false,previousOverflow='',soft=null,sheen='',leaveTimer=0;
    const surfaces=()=>Array.from(document.querySelectorAll('body > header,body > main,body > footer'));
    function finish(){
      if(!active)return;active=false;
      // La siguiente escena aparece sobre este último cuadro.
      layer.classList.add('victory-leaving');clearTimeout(leaveTimer);leaveTimer=setTimeout(()=>layer.classList.remove('victory-leaving'),950);
      layer.hidden=true;document.body.style.overflow=previousOverflow;surfaces().forEach(el=>el.inert=false);onFinish();
    }
    button.onclick=finish;
    layer.addEventListener('keydown',e=>{e.stopPropagation();if(e.key==='Escape'){e.preventDefault();finish();}if(e.key==='Tab'){e.preventDefault();button.focus();}});
    // Copia suave del cielo, calculada una sola vez: el fondo pierde foco al salir el título.
    const skyImage=()=>typeof sky==='function'?sky():sky;
    function softSky(){
      const image=skyImage();if(soft||!image?.naturalWidth)return soft;
      soft=document.createElement('canvas');soft.width=192;soft.height=128;
      const g=soft.getContext('2d');g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';g.drawImage(image,0,0,192,128);
      return soft;
    }
    function drawSky(c,v,s,t){
      const dawn=c.createLinearGradient(0,0,0,v.h);dawn.addColorStop(0,'#15203a');dawn.addColorStop(.55,'#3b4a68');dawn.addColorStop(1,'#a4664a');c.fillStyle=dawn;c.fillRect(0,0,v.w,v.h);
      const city=skyImage();if(!city?.naturalWidth)return;
      const h=v.h*1.06,w=h*city.naturalWidth/city.naturalHeight,shift=(s.scenery*w)%(w*2);
      for(const [image,alpha,smooth] of [[city,1,false],[softSky(),s.blur*.8,true]]){
        if(!image||alpha<=0)continue;c.save();c.globalAlpha=alpha;c.imageSmoothingEnabled=smooth;
        // La ciudad se repite reflejada: las uniones no se notan.
        for(let i=0,x=-shift;x<v.w;i++,x+=w){if(x+w<0)continue;c.save();c.translate(Math.round(x)+(i%2?Math.ceil(w):0),-v.h*.03);if(i%2)c.scale(-1,1);c.drawImage(image,0,0,Math.ceil(w)+1,h);c.restore();}
        c.restore();
      }
      c.save();c.globalCompositeOperation='multiply';c.fillStyle='rgb(120,128,170)';c.fillRect(0,0,v.w,v.h);c.restore();
      // Amanece sobre el horizonte mientras se alejan de la torre.
      const light=c.createLinearGradient(0,v.h*.35,0,v.h);light.addColorStop(0,'rgba(255,150,80,0)');light.addColorStop(1,'rgba(255,150,80,'+(.18+.34*ease(t/9)).toFixed(3)+')');c.fillStyle=light;c.fillRect(0,0,v.w,v.h);
    }
    // Jirones de nube y lluvia: dan velocidad y profundidad sin tapar los aparatos.
    function puffs(c,v,t,near){
      for(let i=0;i<(near?5:8);i++){
        const speed=(near?420:120)*(.7+hash(i+3)*.6),w=(near?250:150)*(.7+hash(i+9)*.8),span=v.w+w*2,x=span-((t*speed+hash(i+20)*span)%span)-w;
        const y=near?v.h*(.72+hash(i+40)*.3):v.h*(.1+hash(i+50)*.75);
        c.globalAlpha=near?.2:.13;c.fillStyle=near?'#cfd8e6':'#8ea2c0';
        for(let k=0;k<7;k++){const u=k/6,ww=2*Math.round(w*(.2+.2*Math.sin(u*Math.PI))/2),hh=2*Math.round((near?22:12)*(.4+hash(i*7+k))/2);c.fillRect(2*Math.round((x+u*w)/2),2*Math.round((y+Math.sin(k*2.1+i)*8)/2),ww,hh);}
      }
      c.globalAlpha=1;
    }
    function streaks(c,v,t){
      c.fillStyle='#b8cfe6';
      for(let i=0;i<46;i++){const speed=760+hash(i)*320,x=v.w-((t*speed+hash(i+60)*v.w*1.4)%(v.w*1.4)),y=(hash(i+90)*v.h+t*300)%v.h;c.globalAlpha=.1+.14*hash(i+5);c.fillRect(2*Math.round(x/2),2*Math.round(y/2),14,2);c.fillRect(2*Math.round(x/2)+14,2*Math.round(y/2)-2,10,2);}
      c.globalAlpha=1;
    }
    const picture={id:'vuelo',draw(c,t,v){
      const s=scene(t),unit=Math.min(v.w,v.h*1.9);
      drawSky(c,v,s,t);puffs(c,v,t,false);
      if(s.ally.visible)drawHelicopter(c,s.ally.x*v.w,s.ally.y*v.h,unit*s.ally.size,t+.19);
      drawHelicopter(c,s.lead.x*v.w,s.lead.y*v.h,unit*s.lead.size,t);
      streaks(c,v,t);puffs(c,v,t,true);
      if(s.blur>0){c.fillStyle='rgba(5,8,13,'+(s.blur*.42).toFixed(3)+')';c.fillRect(0,0,v.w,v.h);}
    }};
    function draw(){
      const ratio=Math.max(.45,(layer.clientWidth||960)/(layer.clientHeight||540)),wide=2*Math.round(HEIGHT*ratio/2),v={w:wide,h:HEIGHT};
      if(canvas.width!==wide/2||canvas.height!==HEIGHT/2){canvas.width=wide/2;canvas.height=HEIGHT/2;}
      const s=scene(age);
      ctx.setTransform(.5,0,0,.5,0,0);ctx.imageSmoothingEnabled=false;
      if(window.ArcadePixelCinema?.shot)window.ArcadePixelCinema.shot(ctx,picture,age,v);else picture.draw(ctx,age,v);
      // El brillo del rótulo solo se repinta mientras lo recorre.
      const gleam=Math.round((160-ease((age-4.3)/2.2)*220)/4)*4+'%';if(gleam!==sheen){sheen=gleam;layer.style.setProperty('--title-sheen',gleam);}
      title.style.opacity=s.title;title.style.transform='translateY('+((1-s.title)*20).toFixed(2)+'px) scale('+(.94+s.title*.06).toFixed(4)+')';
      subtitle.style.opacity=s.subtitle;subtitle.style.transform='translateY('+((1-s.subtitle)*12).toFixed(2)+'px)';kicker.style.opacity=s.title*.8;
      if(s.ready!==ready){ready=s.ready;button.textContent=ready?'Continuar':'Omitir escena';}
    }
    return {layer,isActive:()=>active,start(){if(active)return;active=true;age=0;ready=false;previousOverflow=document.body.style.overflow;document.body.style.overflow='hidden';layer.classList.remove('victory-leaving');layer.hidden=false;button.textContent='Omitir escena';surfaces().forEach(el=>el.inert=true);draw();button.focus({preventScroll:true});},update(dt){if(!active)return;age+=dt;draw();},finish};
  }
  const api={scene,create};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ArcadeVictory=api;
})(typeof window!=='undefined'?window:globalThis);
