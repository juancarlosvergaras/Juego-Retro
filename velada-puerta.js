(function(root){
  'use strict';
  // El portón del fondo del mausoleo: roble, herrajes y dos reyes de piedra. Con el rey vencido el pasillo sigue
  // más allá del trono; el dintel tiene tres huecos en forma de estrella y solo cede con tres estrellas de la misión.
  const HALL=3520,DOOR=3170,STARS=3,CELL=[430,480],COLS=4,FRAMES=8,KEY='cap-dollar.velada.v1',LIGHT=.42,OPEN=1.7,LEAVE=.8,SOCKETS=[-52,0,52],LINTEL=199;
  const clamp=(n,a,b)=>Math.max(a,Math.min(b,n)),taken=loot=>loot?.stars?.filter(s=>s.taken).length||0;
  function create(){return{open:false,age:null,cue:0,asked:false};}
  /** Alarga el suelo y el mundo cuando cae el rey. Devuelve verdadero la vez que lo hace. */
  function widen(world,platforms,defeated){
    if(!defeated||world.width>=HALL)return false;world.width=HALL;const ground=platforms.find(p=>p.kind==='ground');if(ground)ground.w=HALL;return true;
  }
  const near=(p,defeated)=>!!defeated&&Math.abs(p.x-DOOR)<78&&Math.abs(p.y-620)<10&&p.grounded!==false&&!p.heroFlight&&!p.jetpack;
  function prompt(p,defeated,loot){
    if(!near(p,defeated))return p.x>2380&&p.x<DOOR-230&&defeated?'El pasillo sigue →':'';const n=taken(loot);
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
    if(!image||DOOR<view.left-240||DOOR>view.right+240)return;const k=swing(s),f=Math.min(FRAMES-1,Math.round(k*(FRAMES-1))),x=DOOR-CELL[0]/2,y=620-470,flick=1+.06*Math.sin(time*9)+.05*Math.sin(time*23);
    // Al ceder, el marco entero tiembla un instante.
    const shake=k>0&&k<.45?Math.sin(time*70)*1.4*(1-k/.45):0;
    c.save();c.imageSmoothingEnabled=false;c.translate(Math.round(shake),0);c.drawImage(image,f%COLS*CELL[0],Math.floor(f/COLS)*CELL[1],...CELL,x,y,...CELL);
    c.globalCompositeOperation='lighter';
    for(const e of [-1,1])lamp(c,DOOR+e*180,394,96,'255,178,96',.34*flick);
    if(k>.02){lamp(c,DOOR,540,210,'226,120,214',.42*k);const g=c.createLinearGradient(0,618,0,668);g.addColorStop(0,'rgba(226,130,216,'+(.38*k).toFixed(3)+')');g.addColorStop(1,'rgba(226,130,216,0)');c.fillStyle=g;c.beginPath();c.moveTo(DOOR-88*k-6,618);c.lineTo(DOOR+88*k+6,618);c.lineTo(DOOR+150*k+20,668);c.lineTo(DOOR-150*k-20,668);c.fill();}
    c.globalCompositeOperation='source-over';for(let i=0;i<lit(s);i++)star(c,DOOR+SOCKETS[i],620-LINTEL,s.age-i*LIGHT);
    // Polvo de las bisagras mientras giran las hojas.
    if(k>0&&k<1)for(let i=0;i<14;i++){const u=(k*2.2+i*.37)%1,e=i%2?1:-1;c.fillStyle='rgba(190,172,160,'+(.5*(1-u)).toFixed(3)+')';const q=2+i%3;c.fillRect(Math.round(DOOR+e*(86-(i*13)%30)),Math.round(436+u*170+(i*29)%40),q,q);}
    c.restore();
  }
  function lamp(c,x,y,r,rgb,a){const g=c.createRadialGradient(x,y,4,x,y,r);g.addColorStop(0,'rgba('+rgb+','+a.toFixed(3)+')');g.addColorStop(1,'rgba('+rgb+',0)');c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);}
  function star(c,x,y,age){const pop=1+Math.max(0,.2-age)*3.5;c.save();c.translate(x,y);c.save();c.globalCompositeOperation='lighter';lamp(c,0,0,34,'255,214,110',.55);c.restore();c.scale(pop,pop);for(const [r,q,col] of [[11.5,5.2,'#8a4d16'],[10,4.4,'#ffd24f'],[6.4,2.8,'#fff2b0']]){c.beginPath();for(let i=0;i<10;i++){const a=-Math.PI/2+i*Math.PI/5,l=i%2?q:r;c[i?'lineTo':'moveTo'](Math.cos(a)*l,Math.sin(a)*l);}c.closePath();c.fillStyle=col;c.fill();}c.restore();}
  /** Deja constancia de que Cap cruzó: sin esto la página del pueblo devuelve a la misión. */
  function unlock(store){let m={};try{m=JSON.parse(store.getItem(KEY)||'{}')||{};}catch{}m.open=true;try{store.setItem(KEY,JSON.stringify(m));return true;}catch{return false;}}
  const api={HALL,DOOR,STARS,KEY,CELL,SOCKETS,create,widen,near,prompt,begin,update,lit,swing,fade,draw,unlock,taken};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.VeladaPuerta=api;
})(typeof window!=='undefined'?window:globalThis);
