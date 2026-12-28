(function(root){
  'use strict';
  const S=729/692;
  // Samples from the original construction artwork, in reference coordinates.
  function patch(ctx,img,sx,sy,sw,sh,x,y,w,h){ctx.drawImage(img,Math.round(sx*S),Math.round(sy*S),Math.round(sw*S),Math.round(sh*S),Math.round(x),Math.round(y),Math.round(w),Math.round(h));}
  function tile(ctx,img,sx,sy,sw,sh,x,y,w,h){
    const tw=Math.round(sw*S),th=Math.round(sh*S);
    ctx.save();ctx.beginPath();ctx.rect(x,y,w,h);ctx.clip();
    for(let yy=y;yy<y+h;yy+=th)for(let xx=x;xx<x+w;xx+=tw)patch(ctx,img,sx,sy,sw,sh,xx,yy,tw,th);
    ctx.restore();
  }
  function cleanArtwork(img){
    const canvas=document.createElement('canvas');canvas.width=img.width;canvas.height=img.height;
    const ctx=canvas.getContext('2d');ctx.imageSmoothingEnabled=false;ctx.drawImage(img,0,0);
    // Las escaleras pintadas ya vienen borradas del archivo (assets/worlds/build-torre-limpia.py).
    // Keep the crane and rooftop silhouettes; the sky comes exclusively from the live background.
    const mask=document.createElement('canvas');mask.width=canvas.width;mask.height=canvas.height;const m=mask.getContext('2d');m.fillStyle='#fff';m.fillRect(0,223*S,canvas.width,canvas.height);
    const silhouettes=[
      [[150,65],[442,24],[461,39],[461,52],[173,97],[150,90]],
      [[159,75],[163,18],[175,15],[189,79],[183,190],[189,195],[189,224],[147,224],[147,195],[159,190]],
      [[97,68],[194,61],[195,121],[98,119]],
      [[167,16],[443,26],[443,30],[167,20]],
      [[169,18],[105,73],[101,72],[166,16]],
      [[70,171],[87,165],[87,148],[92,148],[92,163],[98,163],[98,150],[103,150],[103,165],[113,166],[113,189],[143,189],[143,224],[70,224]],
      [[208,195],[245,195],[245,223],[208,223]],
      [[242,200],[366,200],[366,224],[242,224]],
      [[455,224],[455,212],[505,212],[505,165],[513,153],[519,168],[602,168],[602,135],[615,135],[619,224]]
    ];
    for(const polygon of silhouettes){m.beginPath();polygon.forEach(([x,y],i)=>m[i?'lineTo':'moveTo'](x*S,y*S));m.closePath();m.fill();}
    ctx.save();ctx.globalCompositeOperation='destination-in';ctx.drawImage(mask,0,0);ctx.restore();
    // Remove blue sky inside the open truss and around its support cables.
    const pixels=ctx.getImageData(0,0,canvas.width,Math.ceil(190*S));
    for(let i=0;i<pixels.data.length;i+=4){const r=pixels.data[i],g=pixels.data[i+1],b=pixels.data[i+2];const x=(i/4)%canvas.width,y=Math.floor(i/4/canvas.width);if(y<125*S||x>145*S&&x<465*S){if(b>45&&b>r-10&&b>g+3)pixels.data[i+3]=0;}}
    ctx.putImageData(pixels,0,0);
    // Preserve continuous steel stays after removing the baked blue sky.
    ctx.strokeStyle='#23282a';ctx.lineWidth=2*S;ctx.beginPath();ctx.moveTo(105*S,73*S);ctx.lineTo(168*S,18*S);ctx.lineTo(443*S,28*S);ctx.stroke();
    ctx.strokeStyle='#969180';ctx.lineWidth=.7*S;ctx.stroke();
    // Erase only the obsolete load and cable below the sloping lower rail.
    ctx.save();ctx.beginPath();ctx.moveTo(343*S,(107.5-.132*343)*S);ctx.lineTo(432*S,(107.5-.132*432)*S);ctx.lineTo(432*S,184*S);ctx.lineTo(343*S,184*S);ctx.closePath();ctx.clip();
    ctx.clearRect(343*S,48*S,89*S,136*S);ctx.restore();
    // Blue scenery painted inside open bays is not part of the structure.
    // Keep warm masonry, chains, lamps and platform silhouettes over the live skyline.
    const openings=ctx.getImageData(0,0,canvas.width,canvas.height);
    // Cada vano llega de columna a columna y también entre los cantos de las dos losas partidas.
    const gaps=[[262,357,254,458],[357,392,330,422],[386,501,310,458],[540,669,254,458],[665,712,334,390],[709,830,254,458],[826,874,288,453],[861,999,254,458],[996,1040,314,365],[1038,1167,254,458],[1164,1210,327,396],[1206,1347,254,458],[1385,1518,254,458],[1515,1556,288,367],[1553,1666,254,458]];
    const data=openings.data,W=canvas.width;
    for(const [top,bottom,left,right] of gaps)for(let y=Math.ceil(top*S);y<bottom*S;y++)for(let x=Math.ceil(left*S);x<right*S;x++){
      const i=(y*W+x)*4,r=data[i],g=data[i+1],b=data[i+2],sky=b>r+3&&b>=g-2&&g>r-14,cloud=b>g+4&&r>b&&b>52&&r-g<92||y<400*S&&b>60&&r>95&&Math.abs(x-402)>9;
      // La cadena que sujeta la carga de la azotea cruza el cielo: se queda.
      if((sky||cloud)&&!(y<345&&Math.abs(x-402)<5&&r+g+b<190))data[i+3]=0;
    }
    loose(data,W,Math.ceil(205*S),Math.floor(1668*S),Math.floor(250*S),Math.ceil(462*S));
    tidy(data,W,Math.ceil(362*S),Math.floor(1668*S),Math.floor(262*S),Math.ceil(452*S));
    ctx.putImageData(openings,0,0);
    return canvas;
  }
  // Restos del paisaje pintado (ventanas, escombro sin losa): lo que no toca la estructura se borra.
  // Losas, repisas y los dos bordes del hueco sostienen lo demás; un salto de un píxel no corta una cadena.
  function loose(data,W,top,bottom,left,right){
    const w=right-left+1,h=bottom-top+1,held=new Uint8Array(w*h),stack=[],solid=(x,y)=>data[((y+top)*W+x+left)*4+3]>60;
    const hold=(x,y)=>{if(x>=0&&y>=0&&x<w&&y<h&&!held[y*w+x]&&solid(x,y)){held[y*w+x]=1;stack.push(x,y);}};
    const P=root.ArcadePhysics;
    for(const p of P.createPlatforms())if(!p.custom){const y=p.y>=P.EXTENSION.cut+P.EXTENSION.height?p.y-P.EXTENSION.height:p.y;for(let yy=y+1;yy<y+p.thickness;yy++)for(let x=Math.max(left,p.x+2);x<=Math.min(right,p.x+p.w-3);x++)hold(x-left,yy-top);}
    for(let y=0;y<h;y++){hold(0,y);hold(w-1,y);}
    while(stack.length){const y=stack.pop(),x=stack.pop();for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++)if(dx||dy)hold(x+dx,y+dy);}
    // El escombro que el corte de la torre dejó sin suelo tampoco se queda en el aire.
    const cut=P.EXTENSION.cut-top,decks=P.createPlatforms().filter(p=>p.custom&&p.kind==='deck'&&p.y===P.EXTENSION.cut);
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const orphan=y<cut&&!decks.some(p=>x+left>=p.x&&x+left<p.x+p.w)&&y>cut-40;
      if(!held[y*w+x]||orphan)data[((y+top)*W+x+left)*4+3]=0;
    }
  }
  // Lo que la limpieza dejó mordido: cielo pintado pegado a las losas, escombro calado y ganchos cortados.
  function tidy(data,W,top,bottom,left,right){
    const P=root.ArcadePhysics,w=right-left+1,h=bottom-top+1,at=(x,y)=>((y+top)*W+x+left)*4,on=(x,y)=>data[at(x,y)+3]>60;
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=at(x,y),r=data[i],g=data[i+1],b=data[i+2];if(b>r+11&&b>g+3)data[i+3]=0;}
    const slab=new Uint8Array(w*h);
    for(const p of P.createPlatforms())if(!p.custom){const y=(p.y>=P.EXTENSION.cut+P.EXTENSION.height?p.y-P.EXTENSION.height:p.y)-top;for(let yy=Math.max(0,y);yy<Math.min(h,y+(p.kind==='deck'?34:p.thickness+10));yy++)for(let x=Math.max(0,p.x-left-3);x<Math.min(w,p.x+p.w-left+3);x++)slab[yy*w+x]=1;}
    const seen=new Uint8Array(w*h);
    for(let sy=0;sy<h;sy++)for(let sx=0;sx<w;sx++){
      if(seen[sy*w+sx]||slab[sy*w+sx]||!on(sx,sy))continue;
      const cells=[],stack=[sx,sy];seen[sy*w+sx]=1;let x0=sx,x1=sx,y0=sy,y1=sy,edge=false;
      while(stack.length){const y=stack.pop(),x=stack.pop();cells.push(x,y);x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);if(x<=1||x>=w-2)edge=true;
        for(const [nx,ny] of [[x+1,y],[x-1,y],[x,y+1],[x,y-1]])if(nx>=0&&ny>=0&&nx<w&&ny<h&&!seen[ny*w+nx]&&!slab[ny*w+nx]&&on(nx,ny)){seen[ny*w+nx]=1;stack.push(nx,ny);}}
      const area=cells.length/2,full=area/((x1-x0+1)*(y1-y0+1));
      if(!edge&&(area<340||full<.42))for(let i=0;i<cells.length;i+=2)data[at(cells[i],cells[i+1])+3]=0;
    }
  }
  // Vigas traseras a la altura de cada losa: de ellas cuelgan los tablones.
  const deckLevels=platforms=>[...new Set(platforms.filter(p=>p.kind==='deck'&&!p.arena).map(p=>p.y))].sort((a,b)=>a-b);
  function frame(ctx,img,platforms){
    for(const y of deckLevels(platforms).slice(1,-1)){
      tile(ctx,img,111,1370,139,13,108,y+19,512,13);
      ctx.fillStyle='rgba(12,18,32,.42)';ctx.fillRect(108,y+19,512,13);ctx.fillStyle='rgba(6,9,18,.5)';ctx.fillRect(108,y+32,512,2);
    }
  }
  // Cadena de acero y sus grilletes (build-municion.py): el mismo eslabón de arriba abajo, sin cortes.
  let links=null;
  function chain(ctx,x,top,bottom){
    if(!links&&root.Image){links=new root.Image();links.src='assets/sprites/cadena-obra.webp';}
    if(!links?.complete||!links.naturalWidth)return;
    // Se cuelga desde abajo: el último eslabón siempre entra en el grillete de la tabla.
    for(let y=bottom;y>top;y-=72){const h=Math.min(72,y-top);ctx.drawImage(links,0,96-h,14,h,x-7,y-h,14,h);}
    ctx.drawImage(links,14,0,22,20,x-11,top-8,22,20);ctx.drawImage(links,36,0,22,20,x-11,bottom-13,22,20);
  }
  // Cadenas de los tablones, por delante de muros y pilares: siempre se ven las dos y siempre salen de una viga entera.
  function chains(ctx,platforms,top=-Infinity,bottom=Infinity,img=null){
    const levels=deckLevels(platforms),hung=[];
    for(const p of platforms){
      if(p.kind!=='ledge'||p.crane||p.floor<0||p.y<top-10||p.y>bottom+180)continue;const middle=p.x+p.w/2;
      // La carga de la azotea ya trae su cadena pintada.
      if(!p.custom&&(middle<262||middle>470||p.y<420))continue;const basket=!p.custom&&p.w===Math.round(112*S);
      const above=levels.filter(y=>y<p.y-12).pop();if(above===undefined)continue;hung.push({p,above,basket});
    }
    if(img)for(const y of new Set(hung.filter(h=>!h.p.custom).map(h=>h.above))){tile(ctx,img,111,1370,139,13,250,y+19,246,13);ctx.fillStyle='rgba(6,9,18,.5)';ctx.fillRect(250,y+32,246,2);}
    for(const {p,above,basket} of hung)for(const x of basket?[342,418]:[p.x+9,p.x+p.w-10])chain(ctx,x,above+30,p.y-1);
  }
  // Interiores de la propia pintura, a su escala: se turnan para que dos pisos seguidos no sean iguales.
  const rooms=[[120,1272,118,146],[120,572,118,130],[120,1622,118,132],[120,745,118,130]];
  function bay(ctx,img,y,height,index,clean=img){
    ctx.save();ctx.beginPath();ctx.rect(75,y,581,height);ctx.clip();
    // The distant city remains visible through the unfinished central shaft.
    // Leave open spans transparent so the same city is visible inside and outside.
    const left=index%3!==1,right=index%3!==0,P=root.ArcadePhysics,all=bay.decks||=P.createPlatforms().filter(p=>p.kind==='deck');
    // El muro nunca asoma más allá de las losas que tiene arriba y abajo.
    const edge=level=>all.filter(p=>Math.abs(p.y-level)<3),upper=edge(y),lower=edge(y+height),reach=Math.min(...[upper,lower].map(l=>Math.min(...l.filter(p=>p.x<120).map(p=>p.x+p.w))));
    const start=Math.max(493,...[upper,lower].map(l=>Math.max(...l.filter(p=>p.x+p.w>600).map(p=>p.x))));
    const room=(k,x,w,flip)=>{const [sx,sy,sw,sh]=rooms[k%rooms.length];ctx.save();if(flip){ctx.translate(729,0);ctx.scale(-1,1);x=729-x-w;}ctx.drawImage(clean,sx,sy,sw,sh,x,y+19,w,height-19);ctx.restore();};
    if(left)room(index,106,Math.min(reach,238)-106,false);
    if(right)room(index+2,start,622-start,true);
    // Real masonry pillars replace the flat painted strips.
    for(const x of [76,620])tile(ctx,img,76,1190,29,151,x,y,32,height);
    // Cada interior acaba en un pilar que se apoya en las dos losas.
    if(left&&reach>=255)tile(ctx,img,76,1190,18,151,236,y+19,19,height-19);
    if(right)tile(ctx,img,76,1190,18,151,start,y+19,19,height-19);
    ctx.restore();
  }
  function platform(ctx,img,p){
    if(p.kind==='scaffold'){
      const bottom=p.supportBottom,left=p.x+9,right=p.x+p.w-10;
      ctx.save();
      // Rear bracing stays below the walkable plank, with feet on the slab.
      ctx.lineWidth=3;ctx.strokeStyle='#394343';ctx.beginPath();
      ctx.moveTo(left,p.y+12);ctx.lineTo(right,bottom-5);
      ctx.moveTo(right,p.y+12);ctx.lineTo(left,bottom-5);ctx.stroke();
      ctx.lineWidth=1;ctx.strokeStyle='#8d9987';ctx.stroke();
      for(const x of [left,right]){
        ctx.fillStyle='#292b28';ctx.fillRect(x-3,p.y+9,6,bottom-p.y-9);
        ctx.fillStyle='#a88043';ctx.fillRect(x-2,p.y+9,3,bottom-p.y-9);
        ctx.fillStyle='#e2ba72';ctx.fillRect(x-2,p.y+10,1,bottom-p.y-11);
        ctx.fillStyle='#454b45';ctx.fillRect(x-7,bottom-4,14,4);
        ctx.fillStyle='#b4b4a0';ctx.fillRect(x-5,bottom-4,10,1);
      }
      tile(ctx,img,327,1247,69,9,p.x,p.y,p.w,p.thickness);
      ctx.fillStyle='#f1ce87';ctx.fillRect(p.x,p.y,p.w,2);
      ctx.fillStyle='#3a2e23';ctx.fillRect(p.x,p.y+8,p.w,3);
      for(let x=p.x+19;x<p.x+p.w;x+=25){ctx.fillStyle='#4b3e2d';ctx.fillRect(x,p.y+2,1,5);}
      ctx.restore();return;
    }
    if(p.kind==='deck'){
      // The visible upper edge is the collision surface, including every gap.
      tile(ctx,img,75,1348,175,18,p.x,p.y,p.w,p.thickness);
      tile(ctx,img,111,1370,139,13,p.x+5,p.y+p.thickness,Math.max(0,p.w-10),13);
      ctx.fillStyle='#111b2380';ctx.fillRect(p.x+5,p.y+p.thickness+13,p.w-10,3);
    }else{
      patch(ctx,img,327,1247,69,12,p.x,p.y,p.w,p.thickness+4);
      patch(ctx,img,331,1259,10,8,p.x+6,p.y+p.thickness+4,10,8);
      patch(ctx,img,331,1259,10,8,p.x+p.w-16,p.y+p.thickness+4,10,8);
    }
  }
  function ladder(ctx,img,l){
    const x=Math.round(l.x),top=Math.round(l.top),bottom=Math.round(l.bottom);
    ctx.save();
    // Open space between the rails: never repeat a rectangular background crop.
    for(const side of [-1,1]){
      const rail=x+side*8-2;
      ctx.fillStyle='#302819';ctx.fillRect(rail-1,top,5,bottom-top);
      ctx.fillStyle='#aa762c';ctx.fillRect(rail,top,3,bottom-top);
      ctx.fillStyle='#e3b858';ctx.fillRect(rail,top,1,bottom-top);
      for(let y=top+26;y<bottom-8;y+=39){ctx.fillStyle='#715329';ctx.fillRect(rail+1,y,2,3);}
    }
    const steps=Math.max(1,Math.floor((bottom-top-8)/13)),spacing=(bottom-top-8)/steps;
    for(let i=0;i<=steps;i++){
      const y=Math.round(top+4+i*spacing);
      ctx.fillStyle='#3d2d19';ctx.fillRect(x-7,y,14,4);
      ctx.fillStyle='#b78a40';ctx.fillRect(x-7,y,14,2);
      ctx.fillStyle='#f0cd79';ctx.fillRect(x-6,y,12,1);
    }
    ctx.restore();
  }
  root.ArcadeBuildingRenderer={bay,frame,chains,platform,ladder,cleanArtwork};
})(typeof window!=='undefined'?window:globalThis);
