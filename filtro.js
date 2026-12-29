(function(root){
  'use strict';
  // Filtros de color sin tirones. Pedirle al navegador un filtro (brillo, tono, saturación) en el lienzo del juego
  // cuesta una capa del tamaño de la pantalla por cada dibujo: con cuatro zombis teñidos la partida cae a 20 cuadros.
  // Aquí cada recorte se tiñe una sola vez, aparte y a su tamaño, y se reutiliza. Quien dibuja no cambia nada:
  // sigue escribiendo `c.filter='brightness(1.4)'` y después `c.drawImage(...)`.
  const LIMIT=420,STEP=20;
  // Los valores continuos (un destello que se apaga) se redondean para no crear un recorte por cuadro.
  function normal(filter){
    if(!filter||filter==='none')return'';
    return String(filter).replace(/(brightness|saturate|contrast|grayscale|sepia)\(([\d.]+)\)/g,(_,name,n)=>name+'('+Math.round(Number(n)*STEP)/STEP+')').replace(/hue-rotate\((-?[\d.]+)deg\)/g,(_,n)=>'hue-rotate('+Math.round(Number(n)/2)*2+'deg)');
  }
  function region(image,args){
    const w=image.naturalWidth||image.videoWidth||image.width,h=image.naturalHeight||image.videoHeight||image.height;
    return args.length>=8?args.slice(0,4):[0,0,w,h];
  }
  function create(doc){
    const known=new Map();
    function tinted(image,filter,args){
      const [sx,sy,sw,sh]=region(image,args),x=Math.floor(Math.min(sx,sx+sw)),y=Math.floor(Math.min(sy,sy+sh)),w=Math.ceil(Math.abs(sw)+Math.abs(sx-Math.floor(sx))),h=Math.ceil(Math.abs(sh)+Math.abs(sy-Math.floor(sy)));
      if(!(w>0&&h>0))return null;
      const key=filter+'|'+x+','+y+','+w+','+h;let own=known.get(image);if(!own)known.set(image,own=new Map());
      let copy=own.get(key);
      if(copy){own.delete(key);own.set(key,copy);return copy;}
      const canvas=doc.createElement('canvas');canvas.width=w;canvas.height=h;const c=canvas.getContext('2d');
      c.imageSmoothingEnabled=false;c.__plain=true;c.filter=filter;c.drawImage(image,x,y,w,h,0,0,w,h);
      copy={canvas,x,y};own.set(key,copy);
      let total=0;for(const m of known.values())total+=m.size;
      while(total>LIMIT){const [img,m]=known.entries().next().value;m.delete(m.keys().next().value);total--;if(!m.size)known.delete(img);else{known.delete(img);known.set(img,m);}}
      return copy;
    }
    return{tinted,get size(){let n=0;for(const m of known.values())n+=m.size;return n;}};
  }
  function install(proto,doc){
    const native=Object.getOwnPropertyDescriptor(proto,'filter');if(!native?.set||proto.__filtro)return null;
    const cache=create(doc),{save,restore,drawImage}=proto;proto.__filtro=true;
    const mine=c=>!c.__plain&&c.canvas?.isConnected===true;
    Object.defineProperty(proto,'filter',{configurable:true,enumerable:true,
      get(){return mine(this)?this.__tint||'none':native.get.call(this);},
      set(value){if(mine(this))this.__tint=normal(value);else native.set.call(this,value);}});
    proto.save=function(){if(this.__tint!==undefined)(this.__tints??=[]).push(this.__tint);else if(this.__tints)this.__tints.push('');return save.call(this);};
    proto.restore=function(){if(this.__tints?.length)this.__tint=this.__tints.pop();else if(this.__tint)this.__tint='';return restore.call(this);};
    proto.drawImage=function(image,...a){
      if(!this.__tint||!image||image.__live||!mine(this))return drawImage.call(this,image,...a);
      const copy=cache.tinted(image,this.__tint,a);if(!copy)return drawImage.call(this,image,...a);
      if(a.length>=8)return drawImage.call(this,copy.canvas,a[0]-copy.x,a[1]-copy.y,...a.slice(2));
      return drawImage.call(this,copy.canvas,...a);
    };
    return cache;
  }
  const api={normal,create,install};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  else{root.ArcadeFiltro=api;if(root.CanvasRenderingContext2D)api.cache=install(root.CanvasRenderingContext2D.prototype,root.document);}
})(typeof window!=='undefined'?window:globalThis);
