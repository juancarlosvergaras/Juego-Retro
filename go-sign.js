(function(root){
  'use strict';
  // Letrero de avance «GO» de las misiones de pelea para cualquier otra misión: letras de
  // píxel doradas con contorno y sombra, y una flecha hacia donde hay que ir. Entra desde el
  // borde, se mece y parpadea; vive pegado al borde de la pantalla y no tapa el centro.
  const GLYPHS={
    G:['01110','11011','11000','11011','11001','11011','01110'],O:['01110','11011','11011','11011','11011','11011','01110'],
    R:['11110','11011','11011','11110','11100','11110','11011'],E:['11111','11000','11000','11110','11000','11000','11111'],
    T:['11111','00100','00100','00100','00100','00100','00100'],U:['11011','11011','11011','11011','11011','11011','01110'],
    N:['11001','11101','11101','11111','10111','10111','10011']};
  const CELL=4,TOP=9,ARROW=46,MARGIN=22,smooth=u=>{u=Math.max(0,Math.min(1,u));return u*u*(3-2*u);};
  const wordWidth=word=>word.length*6*CELL+6,width=word=>wordWidth(word)+ARROW+20;
  // Posición y opacidad del letrero para una edad dada; función pura.
  function pose(age,word,dir,view){
    if(dir===0)return{x:Math.round((view-width(word))/2),alpha:(age*1.6)%1>.86?.35:1,fall:Math.round(Math.abs(Math.sin(age*4.4))*12)};
    const w=width(word),slide=(1-smooth(age*3))*(w+MARGIN)+Math.sin(age*7)*4;
    return{x:Math.round(dir<0?MARGIN-slide:view-MARGIN-w+slide),alpha:(age*1.6)%1>.86?.35:1};
  }
  const cache=new Map();
  function sheet(word,dir){
    const key=word+dir;if(cache.has(key))return cache.get(key);
    const canvas=root.document.createElement('canvas'),down=dir===0;canvas.width=width(word);canvas.height=down?96:54;
    const c=canvas.getContext('2d'),left=down?Math.round((canvas.width-wordWidth(word))/2)+3:dir<0?ARROW+10:8,tip=dir<0?8:canvas.width-12,back=tip-dir*ARROW;
    const shape=(ox,oy,color)=>{
      c.fillStyle=color;
      [...word].forEach((letter,i)=>GLYPHS[letter].forEach((line,y)=>{for(let x=0;x<5;x++)if(line[x]==='1')c.fillRect(left+(i*6+x)*CELL+ox+Math.floor((6-y)/2),TOP+y*CELL+oy,CELL+1,CELL+1);}));
      const cx=Math.round(canvas.width/2);c.beginPath();for(const [x,y]of down?[[cx-6,44],[cx+6,44],[cx+6,66],[cx+17,66],[cx,86],[cx-17,66],[cx-6,66]]:[[back,17],[tip-dir*20,17],[tip-dir*20,8],[tip,23],[tip-dir*20,38],[tip-dir*20,29],[back,29]])c.lineTo(x+ox,y+oy);c.fill();
    };
    for(const [x,y]of [[-2,0],[2,0],[0,-2],[0,2],[3,3],[4,4]])shape(x,y,'#140d1c');
    shape(2,2,'#7c2f1c');shape(0,0,'#ffcf5e');
    c.globalCompositeOperation='source-atop';const g=c.createLinearGradient(0,6,0,down?86:42);
    g.addColorStop(0,'rgba(255,255,230,.75)');g.addColorStop(.45,'rgba(255,220,110,0)');g.addColorStop(1,'rgba(214,72,24,.7)');
    c.fillStyle=g;c.fillRect(0,0,canvas.width,canvas.height);cache.set(key,canvas);return canvas;
  }
  function draw(c,{word='GO',dir=1,age=0,width:view,y=120}){
    if(age<0)return;const p=pose(age,word,dir,view);
    c.save();c.imageSmoothingEnabled=false;c.globalAlpha=p.alpha;c.drawImage(sheet(word,dir),p.x,Math.round(y)+(p.fall||0));c.restore();
  }
  const api={GLYPHS,MARGIN,width,pose,draw};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ArcadeGoSign=api;
})(typeof window!=='undefined'?window:globalThis);
