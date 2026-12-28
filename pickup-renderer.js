(function(root){
 'use strict';
 // The mission-one artwork is the single visual vocabulary for every world.
 // En el suelo nunca hay armas, solo munición (build-municion.py): cada caja enseña la carga del arma que se lleva.
 let sheet=null;
 function crate(){if(!sheet&&root.Image){sheet=new root.Image();sheet.src='assets/sprites/municion-7.webp';}return sheet?.complete&&sheet.naturalWidth?sheet:null;}
 function weapon(ctx,item,time=0,p){
  const A=root.ArcadeArsenal;if(A?.carried)item={...item,slot:A.supply(A.carried,item.slot)};
  const x=Math.round(item.x),near=!!p&&Math.abs(p.x-x)<65&&Math.abs(p.y-item.y)<45,seed=typeof item.id==='number'?item.id:0,pulse=.5+.5*Math.sin(time*3+seed),img=crate();
  ctx.save();ctx.fillStyle='#0a0c14a0';ctx.beginPath();ctx.ellipse(x,item.y,21,3.5,0,0,7);ctx.fill();
  if(img){ctx.imageSmoothingEnabled=false;ctx.shadowColor='#ffd476';ctx.shadowBlur=near?9:3+pulse*4;ctx.drawImage(img,(Math.max(3,Math.min(9,item.slot))-3)*52,0,52,44,x-25,Math.round(item.y)-38,52,44);}
  if(near){ctx.shadowBlur=0;ctx.textAlign='center';ctx.font='8px monospace';ctx.lineWidth=3;ctx.strokeStyle='#10151d';const text='Munición · '+A.weapons[item.slot].name;ctx.strokeText(text,x,item.y-43);ctx.fillStyle='#ffe9b6';ctx.fillText(text,x,item.y-43);}
  ctx.restore();
 }
 function fuel(ctx,t){ctx.save();ctx.translate(Math.round(t.x),Math.round(t.y));ctx.shadowColor='#7ddce6';ctx.shadowBlur=7;ctx.fillStyle='#152c32';ctx.fillRect(-10,-26,20,26);ctx.shadowBlur=0;ctx.fillStyle='#cc9a35';ctx.fillRect(-8,-23,16,22);ctx.fillStyle='#ffe395';ctx.fillRect(-7,-22,3,19);ctx.fillStyle='#293d42';ctx.fillRect(-5,-29,10,5);ctx.fillRect(2,-27,7,4);ctx.fillStyle='#22383e';ctx.fillRect(-3,-17,6,10);ctx.fillStyle='#d6f7ee';ctx.fillRect(-1,-16,2,6);ctx.font='7px monospace';ctx.textAlign='center';ctx.fillStyle='#bff6ec';ctx.fillText('GAS',0,-34);ctx.restore();}
 function star(ctx,a,time=0){const seed=typeof a.id==='number'?a.id:0,y=a.y+Math.sin(time*3+seed)*3;ctx.save();ctx.beginPath();for(let i=0;i<10;i++){const angle=-Math.PI/2+i*Math.PI/5,r=i%2?5:12,x=a.x+Math.cos(angle)*r,py=y+Math.sin(angle)*r;if(i===0)ctx.moveTo(x,py);else ctx.lineTo(x,py);}ctx.closePath();ctx.fillStyle='#ffe77b';ctx.strokeStyle='#895126';ctx.lineWidth=2;ctx.fill();ctx.stroke();ctx.fillStyle='#fff9da';ctx.fillRect(a.x-2,y-4,3,3);ctx.restore();}
 function draw(ctx,item,time=0,p){if(item.taken)return;if(item.type==='health'||item.type==='red'||item.type==='full')root.ArcadeMedkits.draw(ctx,[item],p,{y:item.y-50},100);else if(item.type==='fuel')fuel(ctx,item);else if(item.type==='star')star(ctx,{...item,y:item.y-23},time);else weapon(ctx,item,time,p);}
 // El mismo dibujo en un lienzo propio de 48 × 48 con la base en (24, 40), para las vistas que lo amplían o lo cuelgan.
 const icons={};
 function icon(type,doc=root.document){if(icons[type]||!doc)return icons[type];const o=doc.createElement('canvas');o.width=o.height=48;draw(o.getContext('2d'),{id:1,type,x:24,y:40,taken:false},0,{x:-999,y:-999});return icons[type]=o;}
 root.ArcadePickupRenderer={draw,weapon,fuel,star,icon};
})(typeof window!=='undefined'?window:globalThis);
