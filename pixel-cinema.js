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
  // ── Paso de paleta en la tarjeta gráfica ──
  // Leer el lienzo, recorrerlo en JavaScript y volver a escribirlo costaba hasta
  // 11 ms por cuadro. El mismo cálculo cabe en un sombreador: la tabla viaja una
  // vez como textura y cada cuadro solo sube el plano ya dibujado.
  const VERTEX='#version 300 es\nin vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
  const FRAGMENT='#version 300 es\nprecision highp float;precision highp int;uniform sampler2D scene,lut;uniform ivec2 size;out vec4 color;'+
    'const int bayer[16]=int[16](-8,0,-6,2,4,-4,6,-2,-5,3,-7,1,7,-1,5,-3);'+
    'void main(){ivec2 at=ivec2(int(gl_FragCoord.x),size.y-1-int(gl_FragCoord.y));'+
    'vec4 source=textureSize(scene,0)==size?texelFetch(scene,at,0):texture(scene,(vec2(at)+.5)/vec2(size));'+
    'ivec3 c=ivec3(source.rgb*255.+.5);int bias=c.g<27?0:bayer[(at.y&3)*4+(at.x&3)];c=clamp(c+bias,0,255)>>3;'+
    'color=vec4(texelFetch(lut,ivec2(c.g*32+c.b,c.r),0).rgb,1.);}';
  let painter=null,veil=null,noGpu=false;
  function createPainter(){
    const canvas=root.document?.createElement?.('canvas');
    const gl=canvas?.getContext?.('webgl2',{alpha:false,antialias:false,depth:false,stencil:false,preserveDrawingBuffer:true,powerPreference:'high-performance'});
    if(!gl||!gl.createShader)return null;
    const compile=(type,source)=>{const shader=gl.createShader(type);gl.shaderSource(shader,source);gl.compileShader(shader);return shader;};
    const program=gl.createProgram();
    gl.attachShader(program,compile(gl.VERTEX_SHADER,VERTEX));gl.attachShader(program,compile(gl.FRAGMENT_SHADER,FRAGMENT));
    gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))return null;
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
    const slot=gl.getAttribLocation(program,'p');gl.enableVertexAttribArray(slot);gl.vertexAttribPointer(slot,2,gl.FLOAT,false,0,0);
    const texture=unit=>{gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
      for(const [name,value] of [[gl.TEXTURE_MIN_FILTER,gl.NEAREST],[gl.TEXTURE_MAG_FILTER,gl.NEAREST],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,name,value);};
    gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL,gl.NONE);
    texture(1);lut=lut||table();gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB8,1024,32,0,gl.RGB,gl.UNSIGNED_BYTE,lut);
    texture(0);
    gl.uniform1i(gl.getUniformLocation(program,'scene'),0);gl.uniform1i(gl.getUniformLocation(program,'lut'),1);
    const size=gl.getUniformLocation(program,'size');let smooth=false;
    // Un plano ya viene a su tamaño; la escena jugable se reduce aquí mismo, sin lienzo intermedio.
    return{canvas,run(source,w=source.width,h=source.height){
      if(gl.isContextLost())return false;
      if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;gl.viewport(0,0,w,h);}
      const reduce=w!==source.width||h!==source.height;
      if(reduce!==smooth){smooth=reduce;for(const name of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,name,reduce?gl.LINEAR:gl.NEAREST);}
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,source);
      gl.uniform2i(size,w,h);gl.drawArrays(gl.TRIANGLES,0,3);return true;
    }};
  }
  // Devuelve el lienzo con la paleta aplicada, o null si no hay tarjeta gráfica disponible.
  function paletteOnGpu(source){
    if(noGpu)return null;
    try{painter=painter||createPainter();if(painter?.run(source))return painter.canvas;}
    catch(error){if(error.name==='SecurityError')readable=false;}
    // Contexto perdido o sin WebGL 2: el resto de la sesión usa el camino original.
    painter=null;noGpu=true;grid=null;return null;
  }
  // Conservar el detalle de las caras pequeñas en las entradas jugables.
  // En los planos completos la cuadrícula es independiente del monitor.
  function surface(w,h){
    if(!grid)grid=root.document.createElement('canvas').getContext('2d',{willReadFrequently:noGpu});
    if(grid.canvas.width!==w||grid.canvas.height!==h){
      grid.canvas.width=w;grid.canvas.height=h;readable=true;
    }
    grid.setTransform(1,0,0,1,0,0);
    grid.fillStyle='#05080d';grid.fillRect(0,0,w,h);
    return grid;
  }
  function present(c,w,h){
    const src=grid.canvas,ready=readable&&paletteOnGpu(src);
    if(!ready&&readable){
      try{
        const g=src.getContext('2d'),frame=g.getImageData(0,0,src.width,src.height);
        colorize(frame.data,src.width);g.putImageData(frame,0,0);
      }catch(error){
        if(error.name!=='SecurityError')throw error;
        readable=false; // file:// puede permitir dibujar los sprites pero impedir la lectura.
      }
    }
    c.save();c.imageSmoothingEnabled=false;c.drawImage(ready||src,0,0,w,h);c.restore();
  }
  function shot(c,scene,time,v){
    const g=surface(Math.round(v.w/2),Math.round(v.h/2));
    g.save();g.scale(g.canvas.width/v.w,g.canvas.height/v.h);g.imageSmoothingEnabled=false;
    try{scene.draw(g,time,v);}finally{g.restore();}
    present(c,v.w,v.h);
  }
  // Para las secuencias que se desarrollan en el escenario jugable, antes
  // de superponer las bandas, los rótulos y los controles.
  // Con `overlay` el resultado se muestra en una capa propia sobre el lienzo: volver a
  // copiarlo en la escena obliga al navegador a sincronizar los dos lienzos cada cuadro.
  function finish(c,{overlay=false}={}){
    // El escenario jugable se sigue pintando detrás de la historia a pantalla completa.
    storyLayer=storyLayer||root.document.getElementById('briefing');
    if(storyLayer?.hidden===false)return;
    const {width:w,height:h}=c.canvas;
    if(!w||!h)return;
    const step=h>=540?2:1;
    if(overlay&&!noGpu&&readable&&c.canvas.after){
      try{
        veil=veil||createPainter();
        if(veil?.run(c.canvas,Math.round(w/step),Math.round(h/step))){
          const layer=veil.canvas;
          if(layer.previousElementSibling!==c.canvas){layer.className='cinema-veil off';layer.setAttribute('aria-hidden','true');c.canvas.after(layer);}
          else layer.classList.remove('off');
          veil.on=true;return;
        }
      }catch(error){if(error.name!=='SecurityError')root.console?.warn?.('Paleta en GPU:',error);}
      release();veil=null;noGpu=true;grid=null;
    }
    const g=surface(Math.round(w/step),Math.round(h/step));
    g.imageSmoothingEnabled=true;
    g.drawImage(c.canvas,0,0,g.canvas.width,g.canvas.height);
    c.save();c.setTransform(1,0,0,1,0,0);c.globalAlpha=1;c.globalCompositeOperation='source-over';
    present(c,w,h);c.restore();
  }
  // La capa se desvanece sobre la partida: el paso de la secuencia al juego no da un salto.
  function release(){if(veil?.on){veil.on=false;veil.canvas.classList.add('off');}}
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
  const api={shot,finish,release,colorize,actor,beam,get gpu(){return !!painter;}};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ArcadePixelCinema=api;
})(typeof window!=='undefined'?window:globalThis);
