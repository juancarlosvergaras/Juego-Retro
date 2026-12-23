(function(root){
  'use strict';
  // Dos siluetas a la escala del delta. Los rotores y las toberas se animan
  // alrededor de puntos fijos para que la mira siempre coincida con el núcleo.
  const sprites=new Map();
  function flyer(doc,heavy,phase){
    const key=phase+(heavy?8:0);
    if(sprites.has(key))return sprites.get(key);
    const tile=doc.createElement('canvas');tile.width=60;tile.height=48;
    const c=tile.getContext('2d');c.translate(30,24);
    const ink='#101623',steel='#485569',rim='#91a5ab',light='#e3dfc1',hot='#ff4438';
    const plate=heavy?'#964229':'#176578',edge=heavy?'#fa9942':'#46cacc';
    const rect=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(x,y,w,h);};
    const jet=(x,y)=>{
      const len=[6,8,7,5,7,9,6,8][phase];
      rect(x-3,y,6,2,'#0fa0ba');rect(x-2,y+2,4,len-2,'#35d9ff');
      rect(x-1,y,2,len-1,'#efffff');
    };
    for(const sign of [-1,1]){
      c.save();c.scale(sign,1);
      if(heavy){
        // Mochila, toma de aire y articulación de la rodilla.
        rect(6,-12,8,18,ink);rect(8,-11,5,12,steel);rect(9,-10,3,5,rim);
        rect(2,4,8,10,ink);rect(4,7,5,6,steel);rect(5,7,4,2,rim);
        rect(5,11,7,5,ink);rect(6,12,5,2,plate);jet(8,16);
        rect(9,-8,10,16,ink);rect(11,-6,6,13,steel);rect(14,-6,2,11,rim);
        rect(8,-10,10,9,ink);rect(10,-8,10,6,ink);rect(9,-9,8,6,plate);
        rect(10,-9,7,2,edge);rect(10,-9,3,1,light);rect(17,-7,2,3,edge);
        rect(11,1,10,10,ink);rect(12,2,8,7,plate);rect(12,2,7,2,edge);
        rect(13,5,5,5,rim);rect(14,6,3,3,ink);rect(15,7,1,1,hot);
        rect(5,-16,2,8,ink);rect(5,-16,1,5,rim);
      }else{
        rect(5,-4,17,5,ink);rect(7,-3,14,2,rim);rect(11,-1,7,1,steel);
        rect(15,-9,6,15,ink);rect(13,-6,10,10,ink);rect(14,-5,8,7,plate);
        rect(15,-5,6,2,edge);rect(16,-5,3,1,light);rect(16,-2,4,3,ink);
        rect(17,-1,2,1,hot);jet(18,5);
        const span=[11,8,3,7,11,9,4,8][phase];
        rect(18-span,-10,span*2,2,ink);rect(18-span,-10,span,1,rim);
        rect(16,-11,4,3,steel);rect(16,-11,3,1,light);
        rect(6,3,3,5,ink);rect(7,5,1,3,edge);
      }
      rect(0,-7,7,15,ink);rect(0,-4,9,9,ink);
      rect(0,-6,6,12,steel);rect(3,-3,5,6,plate);rect(5,-3,2,4,edge);
      rect(0,-5,5,2,rim);rect(0,4,4,1,light);rect(0,6,3,1,plate);
      c.restore();
    }
    if(heavy){
      rect(-5,-13,10,9,ink);rect(-4,-14,8,6,ink);rect(-4,-12,8,3,plate);
      rect(-3,-13,6,2,edge);rect(-3,-9,6,2,hot);rect(0,-9,2,1,light);
    }
    rect(-5,-3,10,6,ink);rect(-3,-2,6,4,hot);rect(-2,-1,4,2,'#ffcf68');rect(0,-1,2,1,'#fff');
    sprites.set(key,tile);return tile;
  }
  function aircraft(c,n,x,y,scale){
    const heavy=n.type==='sentinel',size=scale*(heavy?16:12);
    const tile=flyer(c.canvas.ownerDocument,heavy,Math.floor(n.age*16)%8);
    c.save();c.translate(Math.round(x),Math.round(y));c.rotate(n.bank||0);
    c.drawImage(tile,-size/2,-size*.4,size,size*.8);
    if(n.muzzle>0||n.flash>0){
      c.fillStyle=n.flash>0?'#fff8db':'#ff8130';c.fillRect(-size*.12,-size*.04,size*.24,size*.08);
      c.fillRect(-size*.04,-size*.12,size*.08,size*.24);
    }
    c.restore();
  }
  function status(c,n,x,y,width){
    if(!n.maxHp||n.hp<=0||width<14)return;
    const size=Math.round(Math.min(42,Math.max(16,width*.65))),left=Math.round(x-size/2),top=Math.round(y);
    c.fillStyle='#101822';c.fillRect(left-1,top-1,size+2,4);
    c.fillStyle=n.flash>0?'#fff4bc':'#fc7654';c.fillRect(left,top,Math.ceil(size*n.hp/n.maxHp),2);
    if(n.reload<.45&&n.reload>0){
      c.fillStyle='#ffd775';c.fillRect(left-5,top-4,2,5);c.fillRect(left-5,top+2,2,2);
    }
  }
  function feedback(c,s){
    const hit=s.impact,w=c.canvas.width,h=c.canvas.height;
    c.save();
    if(hit&&s.t<hit.until){
      const remaining=hit.until-s.t,shield=hit.absorbed;
      c.globalAlpha=Math.min(1,remaining*4);
      const label=hit.source.toUpperCase()+'  −'+Number(hit.loss.toFixed(1))+(s.rig?'':' %');
      const color=shield?'#75eeff':'#ff8063',y=s.rig?(s.rig.boss.active?142:81):65;
      c.font='bold 11px monospace';c.textAlign='center';
      const half=Math.ceil(c.measureText(label).width/2)+11;
      c.fillStyle='#141622e8';c.fillRect(w/2-half,y-12,half*2,18);
      c.fillStyle=color;c.fillRect(w/2-half,y+5,half*2,1);c.fillText(label,w/2,y);
      if(hit.side){
        const edge=hit.side>0?w-4:0;
        for(let j=0;j<5;j++)c.fillRect(edge-hit.side*j*3,h/2-48+j*10,3,96-j*20);
      }
      c.globalAlpha=Math.max(0,remaining-.83);c.fillStyle=color;
      c.fillRect(0,0,w,5);c.fillRect(0,h-5,w,5);
    }
    c.restore();
  }
  root.ArcadeDeltaArt={aircraft,status,feedback};
})(window);
