(function(root){
 'use strict';
 // Vehículos que se rompen poco a poco (misiones 02 y 08). Cada impacto se nota: deja su
 // marca, hunde un poco el techo, aumenta el humo y, al final, prende fuego. Las tres láminas
 // de daño solo cambian cuando la chapa ya ha bajado hasta la altura de la siguiente.
 const frames=[[[10,72,511,182],[537,108,490,146],[1048,183,474,72]],[[10,300,511,199],[537,340,494,159],[1048,428,477,72]],[[10,534,516,190],[538,554,497,173],[1047,651,477,80]],[[12,740,524,237],[544,758,496,219],[1045,887,479,89]]];
 const HP=10,FALL=.5,JOLT=.16,KEEP=.42;
 // Un disparo propio quita 1. Las balas enemigas dañan bastante menos; sus explosiones, algo más.
 const ENEMY=.35,ENEMY_BLAST=.7;
 const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),lerp=(a,b,u)=>a+(b-a)*u;
 const stage=c=>c.hp<=0?3:c.hp<=4?2:c.hp<=7?1:0;
 // Avance dentro del estado actual: 0 recién llegado, 1 a punto de pasar al siguiente.
 const progress=c=>c.hp<=0?1:c.hp<=4?(4-c.hp)/4:c.hp<=7?(7-c.hp)/3:(HP-c.hp)/3;
 const noise=n=>{const v=Math.sin(n*127.1+31.7)*43758.5453;return v-Math.floor(v);};
 // `tall` da la altura natural de cada lámina; el resultado baja con cada impacto y nunca salta.
 function height(c,tall){
  const s=stage(c),k=progress(c),low=lerp(tall[2],tall[3],.45);
  if(s===3){const u=clamp((c.fall??FALL)/FALL);return lerp(low,tall[3],u*u*(3-2*u));}
  return lerp(tall[s],s===2?low:tall[s+1],k);
 }
 function mark(n,power=1){return{u:.1+.8*noise(n),v:.24+.36*noise(n+40),power};}
 // Punto de la carrocería que marca un proyectil: entra por su lado y se queda a su altura.
 function spot(box,shot,n=0){
  if(!shot||!(box.w>0))return mark(n);
  const from=clamp((shot.x-box.x)/box.w,.06,.94),into=(shot.vx||0)<0?-1:1,tall=box.thickness||box.h||1;
  return{u:clamp(from+into*(.03+.5*noise(n+7)),.08,.92),v:clamp((box.y+tall-shot.y)/tall+.12*(noise(n+3)-.5),.22,.62)};
 }
 // Al reanudar solo se guarda la vida: las marcas se reponen en sitios fijos.
 function rebuild(c){c.marks=Array.from({length:Math.round(HP-Math.max(0,c.hp))},(_,i)=>mark(i));c.jolt=0;c.fall=FALL;return c;}
 function restore(cars,saved=[]){for(const c of cars){const hp=saved?.[c.id];c.hp=Number.isFinite(hp)?clamp(hp,0,HP):HP;c.hits=new Set();rebuild(c);}return cars;}
 function hit(c,shot,amount=1,at=null){
  if(!c||c.hp<=0||shot!=null&&c.hits.has(shot))return false;
  if(shot!=null){c.hits.add(shot);if(c.hits.size>32)c.hits.delete(c.hits.values().next().value);}
  c.hp=c.hp-amount<.01?0:c.hp-amount;
  c.marks??=[];const n=c.marks.length;c.marks.push({...(at||mark(n)),power:amount});if(c.marks.length>28)c.marks.shift();
  c.jolt=JOLT*Math.min(1,.45+amount*.55);if(!c.hp)c.fall=0;return true;
 }
 function tick(cars,dt){for(const c of cars){if(c.jolt>0)c.jolt=Math.max(0,c.jolt-dt);if(c.hp<=0&&c.fall<FALL)c.fall=Math.min(FALL,c.fall+dt);}}
 function naturals(c){return[c.frame[3]*c.w/c.frame[2],...frames[c.id].map(f=>f[3]*c.w/f[2])];}
 function sync(cars,platforms,pickups=[]){for(const c of cars){const s=c.hp>0?c.hp:0;if(s===c.collisionStage)continue;c.collisionStage=s;const max=Math.max(...c.platforms.map(p=>p.originalHeight??p.thickness)),tall=naturals(c);const now=c.hp>0?height(c,tall)/tall[0]:0;for(const p of c.platforms){p.originalHeight??=p.thickness;p.thickness=c.hp>0?p.originalHeight*Math.min(1,now):p.originalHeight*Math.min(1,tall[3]/max);p.y=c.y-p.thickness;}if(!c.hp)for(let i=platforms.length-1;i>=0;i--)if(platforms[i].kind==='wreck'&&platforms[i].car===c.id)platforms.splice(i,1);for(const item of pickups){if(item.taken||item.x<c.x||item.x>c.x+c.w||item.y<c.y-max-16||item.y>=c.y)continue;const under=c.platforms.filter(p=>item.x>=p.x&&item.x<=p.x+p.w);if(under.length)item.y=(c.hp?Math.min(...under.map(p=>p.y)):c.y)-12;}}}
 function blast(cars,x,y,r,shot,amount=1,onHit){for(const c of cars||[]){const top=Math.min(...c.platforms.map(p=>p.y)),dx=x-Math.max(c.x,Math.min(c.x+c.w,x)),dy=y-Math.max(top,Math.min(c.y,y));if(Math.hypot(dx,dy)<=r&&hit(c,shot,amount,spot({x:c.x,y:top,w:c.w,thickness:c.y-top},{x,y,vx:c.x+c.w/2-x},c.marks?.length||0)))onHit?.(c);}}

 // ── Dibujo ──
 // Pinta un vehículo de altura natural `full` hundido hasta `now`: ruedas y bajos conservan su
 // escala y solo se aplasta lo que queda por encima.
 function crush(ctx,x,y,w,full,now,paint){
  if(Math.abs(full-now)<.6){paint();return;}
  const low=Math.round(Math.min(full,now)*KEEP);
  ctx.save();ctx.beginPath();ctx.rect(x-12,y-low,w+24,low+12);ctx.clip();paint();ctx.restore();
  ctx.save();ctx.beginPath();ctx.rect(x-12,y-Math.max(full,now)-12,w+24,Math.max(full,now)+12-low);ctx.clip();
  ctx.translate(0,y-low);ctx.scale(1,(now-low)/(full-low));ctx.translate(0,low-y);paint();ctx.restore();
 }
 const shudder=c=>c.jolt>0?Math.round(Math.sin(c.jolt*95)*2.4*c.jolt/JOLT):0;
 // Agujeros de bala y golpes, a la escala del vehículo y siempre dentro de su silueta.
 function holes(ctx,c,x,y,w,tall,k=1){
  if(!c.marks?.length||c.hp<=0)return;
  for(const m of c.marks){
   const px=Math.round(x+m.u*w),py=Math.round(y-m.v*tall),r=Math.max(1,Math.round((m.power>=1?2:1)*k));
   ctx.fillStyle='rgba(18,17,22,.4)';ctx.fillRect(px-r-1,py-r,r*2+3,r*2+1);ctx.fillRect(px-r,py-r-1,r*2+1,r*2+3);
   ctx.fillStyle='#0c0d12';ctx.fillRect(px-r+1,py-r+1,r*2-1,r*2-1);
   ctx.fillStyle='#d5d8da';ctx.fillRect(px+r,py,1,r);ctx.fillRect(px,py+r,r,1);
  }
 }
 const FLAMES=[['...r....','..ro..r.','..rror..','.rooyrr.','.royyor.','rroyyyor','royywyor','.oywwyo.'],['....r...','.r..or..','..roor..','.rroyor.','.royyorr','royyyyor','roywwyor','.oywwyo.'],['..r.....','..or..r.','.roor.r.','.royror.','rroyyor.','royyyyor','roywwyor','.oywwyo.']];
 const HUES={r:'#c93a22',o:'#f28a2e',y:'#ffd45c',w:'#fff6cf'};
 function flame(ctx,x,y,size,frame){const rows=FLAMES[((Math.floor(frame)||0)%3+3)%3];for(let r=0;r<8;r++)for(let i=0;i<8;i++){const hue=HUES[rows[r][i]];if(hue){ctx.fillStyle=hue;ctx.fillRect(Math.round(x+(i-4)*size),Math.round(y-(8-r)*size),Math.ceil(size),Math.ceil(size));}}}
 // Tres grises: el claro se ve sobre el asfalto y el oscuro sobre las fachadas.
 const SOOT=['#8f9097','#5b5c64','#34353c'];
 function plume(ctx,x,y,age,strength,k){
  ctx.save();const count=3+Math.round(strength*5);
  for(let i=0;i<count;i++){
   const t=(age*.4+i/count)%1,r=Math.round((4+t*13*(.6+strength*.6))*k/2)*2,px=Math.round(x+(t*20+Math.sin(i*2.4+age)*5)*k),py=Math.round(y-t*(38+strength*46)*k);
   ctx.globalAlpha=Math.min(1,(1-t)*1.5)*(.3+.42*strength);ctx.fillStyle=SOOT[i%3];
   ctx.fillRect(px-r,py-Math.round(r*.6),r*2,Math.round(r*1.2));ctx.fillRect(px-Math.round(r*.6),py-r,Math.round(r*1.2),r*2);
  }
  ctx.restore();
 }
 // El humo crece con cada impacto; con el motor tocado asoman las llamas y luego se extienden.
 function burn(ctx,c,x,y,w,time,k=1,rust=0){
  const wear=Math.max(rust,1-clamp(c.hp/HP));if(wear<=0)return;const seed=x*.013%7;
  plume(ctx,x+w*.78,y-14*k,time+seed,c.hp>0?wear:.45,k);
  const hot=c.hp>0?clamp((4.5-c.hp)/4):.55;if(hot<=0)return;
  for(const [i,at]of [.8,.66,.42].entries())if(hot>i*.3)flame(ctx,x+w*at,y-(c.hp>0?17:6)*k,Math.max(1,(1.1+hot*.9-i*.25)*k),Math.floor(time*9+i*1.7+seed));
 }
 function draw(ctx,c,image,original,time=0){
  const s=stage(c),tall=naturals(c),now=height(c,tall),falling=s===3&&(c.fall??FALL)<FALL*.55,at=falling?2:s;
  const f=at?frames[c.id][at-1]:c.frame,x=c.x+shudder(c);
  const paint=()=>ctx.drawImage(at?image:original,...f,x,c.y-tall[at],c.w,tall[at]);
  if(at===0){const base=c.y-(c.baseline-f[1])*c.w/f[2];crush(ctx,x,c.y,c.w,tall[0],now,()=>ctx.drawImage(original,...f,x,base,c.w,tall[0]));}
  else if(s===3&&!falling)ctx.drawImage(image,...f,x,c.y-now,c.w,now);
  else crush(ctx,x,c.y,c.w,tall[at],now,paint);
  holes(ctx,c,x,c.y,c.w,now);burn(ctx,c,c.x,c.y,c.w,time,1,.22);
 }
 const api={frames,HP,FALL,ENEMY,ENEMY_BLAST,stage,progress,height,naturals,spot,rebuild,restore,hit,tick,sync,blast,crush,shudder,holes,burn,flame,draw};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ArcadeWreckedCars=api;
})(typeof window!=='undefined'?window:globalThis);
