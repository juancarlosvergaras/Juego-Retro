(function(root){
 'use strict';
 // Tecla flotante sobre el cazador cuando algo se usa con ↑: una tecla que se hunde y qué hace.
 function draw(c,p,time,text){
  const x=Math.round(p.x),y=Math.round(p.y-(p.h||46)-34+Math.sin(time*5)*2);c.save();c.textAlign='left';c.font='bold 11px monospace';const w=c.measureText(text).width+34;
  c.fillStyle='#0d1220';c.fillRect(x-w/2-2,y-13,w+4,24);c.fillStyle='#ffd35c';c.fillRect(x-w/2-2,y-13,w+4,1);c.fillRect(x-w/2-2,y+10,w+4,1);
  const down=Math.floor(time*2.2)%2;c.fillStyle='#59627a';c.fillRect(x-w/2+3,y-9,18,18);c.fillStyle='#f4efe0';c.fillRect(x-w/2+3,y-9+down,18,15);c.fillStyle='#1a2030';c.beginPath();c.moveTo(x-w/2+12,y-6+down);c.lineTo(x-w/2+17,y+down);c.lineTo(x-w/2+7,y+down);c.fill();c.fillRect(x-w/2+11,y+down,3,4);
  c.fillStyle='#fff3cf';c.fillText(text,x-w/2+27,y+4);c.restore();
 }
 const api={draw};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ArcadeKeyPrompt=api;
})(typeof window!=='undefined'?window:globalThis);
