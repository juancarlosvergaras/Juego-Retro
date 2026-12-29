(function(root){
  'use strict';
  // La puerta de roble del fondo del mausoleo. Con el rey vencido el pasillo sigue más allá del trono;
  // al final hay una hoja con tres huecos en forma de estrella que solo cede con tres estrellas de la misión.
  const HALL=3420,DOOR=3120,STARS=3,CELL=[104,130],FRAMES=8,KEY='cap-dollar.velada.v1',LIGHT=.32,OPEN=.75,LEAVE=.75;
  const clamp=(n,a,b)=>Math.max(a,Math.min(b,n)),taken=loot=>loot?.stars?.filter(s=>s.taken).length||0;
  function create(){return{open:false,age:null,cue:0,asked:false};}
  /** Alarga el suelo y el mundo cuando cae el rey. Devuelve verdadero la vez que lo hace. */
  function widen(world,platforms,defeated){
    if(!defeated||world.width>=HALL)return false;world.width=HALL;const ground=platforms.find(p=>p.kind==='ground');if(ground)ground.w=HALL;return true;
  }
  const near=(p,defeated)=>!!defeated&&Math.abs(p.x-DOOR)<46&&Math.abs(p.y-620)<10&&p.grounded!==false&&!p.heroFlight&&!p.jetpack;
  function prompt(p,defeated,loot){
    if(!near(p,defeated))return p.x>2380&&defeated?'El pasillo sigue →':'';const n=taken(loot);
    return n>=STARS?'W / ↑ · Colocar tres estrellas y abrir':'La puerta tiene tres huecos con forma de estrella · Tienes '+n+' de 3';
  }
  function begin(s){if(s.age===null){s.age=0;s.cue=0;}}
  /** Avanza la apertura: se encienden las estrellas, cede la hoja y Cap entra. cue(nombre) avisa de cada sonido. */
  function update(s,dt,cue=()=>{}){
    if(s.age===null)return false;s.age+=dt;while(s.cue<STARS&&s.age>=s.cue*LIGHT){s.cue++;cue('star');}
    if(s.cue===STARS&&s.age>=STARS*LIGHT+.15){s.cue++;cue('door');}
    return s.age>=STARS*LIGHT+.15+OPEN+LEAVE;
  }
  const lit=s=>s.age===null?0:Math.min(STARS,Math.floor(s.age/LIGHT)+1);
  const swing=s=>s.age===null?0:clamp((s.age-STARS*LIGHT-.15)/OPEN,0,1);
  const fade=s=>s.age===null?0:clamp((s.age-STARS*LIGHT-.15-OPEN)/LEAVE,0,1);
  function draw(c,image,s,view,time=0){
    if(!image||DOOR<view.left-90||DOOR>view.right+90)return;const k=swing(s),f=Math.round(k*(FRAMES-1)),x=DOOR-52,y=620-125;
    c.save();c.imageSmoothingEnabled=false;c.drawImage(image,f*CELL[0],0,...CELL,x,y,...CELL);
    if(k<.12)for(let i=0;i<lit(s);i++)star(c,DOOR+[-12,0,12][i],620-[60,65,60][i],s.age-i*LIGHT);
    c.globalCompositeOperation='lighter';const g=c.createRadialGradient(DOOR,585,6,DOOR,585,86);g.addColorStop(0,'rgba(255,190,110,'+((.16+.03*Math.sin(time*5))*(1-k)).toFixed(3)+')');g.addColorStop(1,'rgba(255,170,90,0)');c.fillStyle=g;c.fillRect(DOOR-90,495,180,180);c.restore();
  }
  function star(c,x,y,age){const pop=1+Math.max(0,.18-age)*5;c.save();c.translate(x,y);c.scale(pop,pop);c.beginPath();for(let i=0;i<10;i++){const a=-Math.PI/2+i*Math.PI/5,r=i%2?2.2:4.8;c[i?'lineTo':'moveTo'](Math.cos(a)*r,Math.sin(a)*r);}c.closePath();c.fillStyle='#ffe77b';c.strokeStyle='#5a3216';c.lineWidth=1;c.fill();c.stroke();c.restore();}
  /** Deja constancia de que Cap cruzó: sin esto la página del pueblo devuelve a la misión. */
  function unlock(store){let m={};try{m=JSON.parse(store.getItem(KEY)||'{}')||{};}catch{}m.open=true;try{store.setItem(KEY,JSON.stringify(m));return true;}catch{return false;}}
  const api={HALL,DOOR,STARS,KEY,create,widen,near,prompt,begin,update,lit,swing,fade,draw,unlock,taken};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.VeladaPuerta=api;
})(typeof window!=='undefined'?window:globalThis);
