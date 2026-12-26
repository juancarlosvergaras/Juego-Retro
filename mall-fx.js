(function(root){
 'use strict';
 // Luz y piezas vivas de la misión 06: el pórtico que une dos plantas, conos de lámpara, alarma roja,
 // cámaras, máquinas, y el salón Arcade con su letrero de neón y la tecla que lo abre.
 const W=960,H=540,FLOOR=472,TAU=Math.PI*2,clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
 const rnd=n=>{const s=Math.sin(n*127.1+311.7)*43758.5453;return s-Math.floor(s);};
 function glow(c,x,y,r,rgb,a){if(a<=.006||r<2)return;c.save();c.globalCompositeOperation='screen';const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,'rgba('+rgb+','+Math.min(1,a).toFixed(3)+')');g.addColorStop(.4,'rgba('+rgb+','+Math.min(1,a*.36).toFixed(3)+')');g.addColorStop(1,'rgba('+rgb+',0)');c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);c.restore();}
 // Apliques pintados en cada fachada, en la rejilla de 576 píxeles de la lámina.
 const SCONCES=[[[15,230],[195,230],[383,230],[562,229]],[[2,238],[175,238],[400,238],[574,238]],[[10,180],[138,179],[204,177],[378,180],[440,180],[568,179]]];
 const HALLS=['255,196,112','232,150,214','255,202,120'],LAMP_GAP=430;
 const W6=()=>root.ArcadeMallWatch;
 function create(images){
  // Lugar de una fachada en el mundo: el fondo se mueve algo menos que el suelo.
  const facade=(s,x)=>x+s.camera.x*(1-root.ArcadeMallInterior.parallax);
  function sconces(s){
   const l=root.ArcadeMallInterior.storefront(s.floor);if(!l)return[];const list=[],scroll=s.camera.x*root.ArcadeMallInterior.parallax,k=(l.threshold-l.top)/(l.sill-l.cornice);
   for(let i=Math.floor((scroll-60)/l.tile);i<=Math.floor((scroll+W+60)/l.tile);i++)for(const [x,y]of SCONCES[s.floor])list.push({x:facade(s,i*l.tile+x*l.scale),y:l.top+(y-l.cornice)*k,id:i*7+x});
   return list;
  }
  // Lámparas de techo: un cono por tramo, con polvo que flota dentro.
  function cones(c,s,visible=1){
   if(s.floor>2)return;const end=root.ArcadeMallWorld.widths[s.floor]-420;
   for(let i=Math.max(0,Math.floor((s.camera.x-260)/LAMP_GAP));i<=Math.floor((s.camera.x+W+260)/LAMP_GAP);i++){
    const x=i*LAMP_GAP+250;if(x>end||x<(s.floor?430:60))continue;const flick=i%5===3&&rnd(Math.floor(s.time*13)+i)<.16?.3:1;
    c.save();c.globalCompositeOperation='screen';for(const [w,a]of[[150,.05],[112,.06],[70,.07]]){const g=c.createLinearGradient(0,40,0,FLOOR+8);g.addColorStop(0,'rgba('+HALLS[s.floor]+','+(a*2.1*flick*visible).toFixed(3)+')');g.addColorStop(1,'rgba('+HALLS[s.floor]+','+(a*.55*flick*visible).toFixed(3)+')');c.fillStyle=g;c.beginPath();c.moveTo(x-9,40);c.lineTo(x+9,40);c.lineTo(x+w,FLOOR+8);c.lineTo(x-w,FLOOR+8);c.fill();}
    c.fillStyle='#fff3d6';for(let j=0;j<12;j++){const u=(s.time*.045*(1+j%3)+rnd(i*9+j))%1,y=90+u*360,half=9+(y-40)/440*110;c.globalAlpha=.42*Math.sin(u*Math.PI)*flick*visible;c.fillRect(Math.round(x+(rnd(j*5+i)-.5)*half*1.7+Math.sin(s.time*.6+j)*6),Math.round(y),2,2);}
    c.restore();
    c.save();c.globalCompositeOperation='screen';c.translate(x,FLOOR+10);c.scale(1,.13);const p=c.createRadialGradient(0,0,0,0,0,150);p.addColorStop(0,'rgba('+HALLS[s.floor]+','+(.3*flick*visible).toFixed(3)+')');p.addColorStop(1,'rgba('+HALLS[s.floor]+',0)');c.fillStyle=p;c.fillRect(-150,-150,300,300);c.restore();
   }
  }
  // El pórtico se planta sobre la junta de las dos láminas: detrás de él cambia la decoración.
  function portal(c,j,time){
   if(!images.portal)return;const x=-Math.round(j.upperX),y=Math.round(j.upperY),dx=x-110,dy=FLOOR-500+y;if(dx>W||dx+520<0)return;
   // Sombra propia sobre los dos lados, para que el grosor del muro se note.
   for(const [from,to,a]of[[dx+48,dx-46,.5],[dx+144,dx+214,.42],[dx+454,dx+392,.4]]){const g=c.createLinearGradient(from,0,to,0);g.addColorStop(0,'rgba(10,7,18,'+a+')');g.addColorStop(1,'rgba(10,7,18,0)');c.fillStyle=g;c.fillRect(Math.min(from,to),from===dx+48?0:Math.max(0,dy+140),Math.abs(to-from),H);}
   c.drawImage(images.portal,j.lower*520,0,520,800,dx,dy,520,800);
   for(const lx of[dx+96,dx+486])glow(c,lx,dy+408,92,'255,206,122',.5+.05*Math.sin(time*5+lx));glow(c,dx+300,dy+58,150,'255,204,120',.24);
  }
  function machines(c,s){
   const watch=W6();if(!images.vending||s.floor>2)return;
   for(const [i,x]of watch.MACHINES[s.floor].entries()){
    if(x<s.camera.x-80||x>s.camera.x+W+80)continue;const key='vend-'+s.floor+'-'+i,left=watch.wear(s,key,watch.MACHINE.hp),state=left<=0?2:left<watch.MACHINE.hp?1:0;
    c.fillStyle='rgba(10,8,16,.5)';c.fillRect(x-22,FLOOR-2,46,4);c.drawImage(images.vending,state*60,0,60,84,x-27,FLOOR-79,60,84);
    if(state<2){glow(c,x,FLOOR-48,44,'190,232,255',.26+.04*Math.sin(s.time*9+i));}
    else for(let k=0;k<5;k++){const u=(s.time*1.6+k/5)%1;c.fillStyle=u<.4?'#ffe08a':'#7d8894';if(rnd(Math.floor(s.time*2)+i)>.55||u>.4){c.globalAlpha=1-u;c.fillRect(Math.round(x+Math.sin(k*4)*10*u),Math.round(FLOOR-48-u*(u<.4?8:34)),u<.4?3:5,u<.4?3:5);c.globalAlpha=1;}}
   }
  }
  function cameras(c,s){
   const watch=W6();if(!images.eye||s.floor>2)return;
   for(const [i,x]of watch.CAMERAS[s.floor].entries()){
    if(x<s.camera.x-300||x>s.camera.x+W+300)continue;const id=s.floor+'-'+i,y=watch.CAM.y,dead=s.broken.has('cam-'+id),state=s.cams?.[id],a=watch.camAngle(s,i),hot=clamp(state?.seen||0);
    if(!dead){
     const rgb=hot>.05?'255,'+Math.round(196-140*hot)+','+Math.round(130-80*hot):'150,226,255',ex=x+Math.cos(a)*14,ey=y+8+Math.sin(a)*6;
     c.save();c.globalCompositeOperation='screen';const g=c.createRadialGradient(ex,ey,4,ex,ey,watch.CAM.reach);g.addColorStop(0,'rgba('+rgb+','+(.16+.12*hot).toFixed(3)+')');g.addColorStop(1,'rgba('+rgb+',0)');c.fillStyle=g;for(const k of[1,.7,.4]){c.beginPath();c.moveTo(ex,ey);c.arc(ex,ey,watch.CAM.reach,a-watch.CAM.half*k,a+watch.CAM.half*k);c.closePath();c.fill();}c.restore();
     if(hot>.05){c.strokeStyle='rgba(255,90,70,'+(.35+.5*hot).toFixed(2)+')';c.lineWidth=1;c.beginPath();c.moveTo(ex,ey);c.lineTo(ex+Math.cos(a)*watch.CAM.reach*.8,ey+Math.sin(a)*watch.CAM.reach*.8);c.stroke();}
    }
    // El cuadro central mira de frente; los extremos, a cada lado.
    const cell=dead?9:clamp(Math.round(4+Math.cos(a)*4),0,8);c.drawImage(images.eye,cell*72,0,72,56,x-36,y-18,72,56);
    if(!dead)glow(c,x+4,y+4,hot>.05?26:12,hot>.05?'255,70,56':'110,255,170',.5+.4*Math.sin(s.time*(hot>.05?22:4)+i));
    else if(rnd(Math.floor(s.time*7)+i)>.72){c.fillStyle='#fff2b0';for(let k=0;k<4;k++)c.fillRect(Math.round(x+rnd(k+s.time)*16-8),Math.round(y+4+rnd(k*3+s.time)*18),2,2);glow(c,x,y+6,30,'160,220,255',.6);}
   }
  }
  function drops(c,s,p){for(const d of s.drops||[])root.ArcadePickupRenderer?.draw(c,{...d,y:d.y},s.time,p);}
  // ── Salón Arcade ──
  const center=()=>{const l=root.ArcadeMallInterior.storefront(0),a=root.ArcadeMallInterior.arcadeFront;return a.bay*l.tile+(a.x+a.width/2)*l.scale;};
  function arcade(c,s,props){
   if(s.floor!==0||!images.mallProps)return;const x=Math.round(facade(s,center()));if(x<s.camera.x-260||x>s.camera.x+W+260)return;
   const put=(i,px,base,h)=>{const f=props[i],w=Math.round(h*f[2]/f[3]);c.drawImage(images.mallProps,...f,Math.round(px-w/2),Math.round(base-h),w,h);return w;};
   for(const [i,px,rgb]of[[0,x-104,'90,236,236'],[1,x-62,'255,110,200'],[2,x+72,'255,170,80']]){c.fillStyle='rgba(8,6,14,.55)';c.fillRect(px-19,FLOOR-13,40,4);put(i,px,FLOOR-10,66);const k=.5+.16*Math.sin(s.time*7+i*2)+.1*(rnd(Math.floor(s.time*9)+i)-.5);glow(c,px,FLOOR-52,40,rgb,k);glow(c,px,FLOOR-6,34,rgb,k*.4);}
   // Letrero colgado, con las bombillas que corren y un parpadeo de neón.
   const top=FLOOR-206,on=rnd(Math.floor(s.time*6))>.06;c.save();if(!on)c.globalAlpha=.62;put(3,x,top+70,78);c.restore();
   if(on){glow(c,x,top+40,128,'255,92,58',.42+.06*Math.sin(s.time*11));glow(c,x,top+40,70,'90,236,236',.16);}
   c.save();c.textAlign='center';c.font='bold 11px monospace';const beat=Math.floor(s.time*2.4)%2;c.fillStyle='#1a1020';c.fillRect(x-44,top+76,88,16);c.strokeStyle=beat?'#6ff3ec':'#ff5aa8';c.strokeRect(x-43.5,top+76.5,87,15);c.fillStyle=beat?'#fff6cf':'#ffd35c';c.fillText('¡JUEGA GRATIS!',x,top+88);
   for(let k=0;k<3;k++){c.globalAlpha=Math.floor(s.time*5)%3===k?1:.32;c.fillStyle='#ffd35c';const y=top+98+k*8;c.beginPath();c.moveTo(x-8,y);c.lineTo(x+8,y);c.lineTo(x,y+6);c.fill();}c.restore();
  }
  // Tecla flotante sobre el cazador mientras está frente al salón.
  function prompt(c,p,time,text='JUGAR'){
   const x=Math.round(p.x),y=Math.round(p.y-(p.h||46)-34+Math.sin(time*5)*2);c.save();c.textAlign='left';c.font='bold 11px monospace';const w=c.measureText(text).width+34;
   c.fillStyle='#0d1220';c.fillRect(x-w/2-2,y-13,w+4,24);c.fillStyle='#ffd35c';c.fillRect(x-w/2-2,y-13,w+4,1);c.fillRect(x-w/2-2,y+10,w+4,1);
   const down=Math.floor(time*2.2)%2;c.fillStyle='#59627a';c.fillRect(x-w/2+3,y-9,18,18);c.fillStyle='#f4efe0';c.fillRect(x-w/2+3,y-9+down,18,15);c.fillStyle='#1a2030';c.beginPath();c.moveTo(x-w/2+12,y-6+down);c.lineTo(x-w/2+17,y+down);c.lineTo(x-w/2+7,y+down);c.fill();c.fillRect(x-w/2+11,y+down,3,4);
   c.fillStyle='#fff3cf';c.fillText(text,x-w/2+27,y+4);c.restore();
  }
  // ── Detector ──
  // Roto: la misma hoja con las luces apagadas y la chapa ahumada; se prepara una sola vez.
  let dead=null;
  function deadArch(){
   if(dead)return dead;dead=root.document.createElement('canvas');dead.width=120;dead.height=300;const g=dead.getContext('2d');g.drawImage(images.arch,840,0,120,300,0,0,120,300);
   g.globalCompositeOperation='saturation';g.fillStyle='#808080';g.fillRect(0,0,120,300);g.globalCompositeOperation='multiply';g.fillStyle='#6b6470';g.fillRect(0,0,120,300);g.globalCompositeOperation='destination-in';g.drawImage(images.arch,840,0,120,300,0,0,120,300);return dead;
  }
  function brokenArch(c,a,time){for(let k=0;k<9;k++){const u=(time*1.3+k/9)%1,spark=rnd(Math.floor(time*3)+k)>.6;if(spark&&u<.35){c.fillStyle='#ffe79a';c.fillRect(Math.round(a.gate+30+Math.sin(k*5)*26*u),Math.round(FLOOR-100+u*70),2,3);}else{c.globalAlpha=.4*(1-u);c.fillStyle='#4b4652';const r=3+u*9;c.fillRect(Math.round(a.gate+28+Math.sin(k*3)*10+u*8-r),Math.round(FLOOR-104-u*56-r),r*2,r*2);c.globalAlpha=1;}}}
  function siren(c,s){
   if(!(s.alarm>0))return;const k=clamp(s.alarm/1.2)*(.5+.5*Math.sin(s.time*9)),a=s.time*4.6;
   c.save();c.globalCompositeOperation='screen';for(const side of[0,1])for(const turn of[0,Math.PI]){const x=side?W-70:70,b=a+turn+side;const g=c.createRadialGradient(x,60,0,x,60,560);g.addColorStop(0,'rgba(255,48,30,'+(.2*clamp(s.alarm/1.2)).toFixed(3)+')');g.addColorStop(1,'rgba(255,60,44,0)');c.fillStyle=g;c.beginPath();c.moveTo(x,60);c.arc(x,60,560,b-.2,b+.2);c.closePath();c.fill();}c.restore();
   c.fillStyle='rgba(150,8,10,'+(.1*k).toFixed(3)+')';c.fillRect(0,0,W,H);
  }
  // Escudo del escudero: destello al parar un tiro y aviso antes de embestir.
  function squire(c,n,time){
   if(n.hp<=0)return;const f=n.facing||1;
   if(n.block>0){glow(c,n.x+f*17,n.y-28,36,'150,230,255',.9*n.block/.16);c.fillStyle='#e8fbff';for(let i=0;i<6;i++)c.fillRect(Math.round(n.x+f*(18+rnd(i+n.anim)*16)),Math.round(n.y-28+(rnd(i*3+n.anim)-.5)*34),3,1);}
   if(n.state==='brace'){const k=clamp(n.stateAge/.6);glow(c,n.x+f*8,n.y-40,20+18*k,'110,240,255',.5+.5*k);c.save();c.textAlign='center';c.font='bold 16px monospace';c.fillStyle=Math.floor(time*12)%2?'#ffef9a':'#ff7a5a';c.fillText('!',n.x,n.y-66);c.restore();}
   if(n.state==='charge'){for(let i=1;i<7;i++){c.globalAlpha=.42*(1-i/7);c.fillStyle=i%2?'#8fe9ff':'#d8c7b0';c.fillRect(Math.round(n.x-f*(18+i*13)),Math.round(n.y-6-(i*17)%44),14,2);}c.globalAlpha=1;}
   if(n.state==='tired'){for(let i=0;i<3;i++){const a=time*5+i*TAU/3;c.fillStyle='#ffe28a';c.fillRect(Math.round(n.x+Math.cos(a)*13),Math.round(n.y-60+Math.sin(a)*4),3,3);}}
  }
  // ── Mapa de luz ──
  function light(c,s,p,e,powers,cut){
   const Fx=root.ArcadeMissionOneFx;if(!Fx)return;const list=[],t=s.time,roof=s.floor===3,rgb=HALLS[s.floor]||'255,170,130';
   if(!roof){
    for(const q of sconces(s))list.push({x:q.x,y:q.y,r:104,a:.62+.04*Math.sin(t*6+q.id),glow:rgb,ga:.1});
    for(let i=Math.max(0,Math.floor((s.camera.x-200)/LAMP_GAP));i<=Math.floor((s.camera.x+W+200)/LAMP_GAP);i++)list.push({x:i*LAMP_GAP+250,y:FLOOR-70,r:180,a:.62});
    if(s.floor===0){const x=facade(s,center());list.push({x,y:FLOOR-120,r:190,a:.95},{x,y:FLOOR-40,r:150,a:.9});}
    const watch=W6();for(const [i,x]of watch.MACHINES[s.floor].entries())if(!s.broken.has('vend-'+s.floor+'-'+i))list.push({x,y:FLOOR-42,r:66,a:.8});
    const a=root.ArcadeMallStage.ARCHES[s.floor];list.push({x:a.x+66,y:FLOOR-70,r:96,a:.8,glow:s.alarm>0?'255,70,50':'120,255,180',ga:s.alarm>0?.3:.08});
    if(s.stairs?.active||p.x>root.ArcadeMallWorld.escalator(s.floor).entry-300){const st=root.ArcadeMallWorld.escalator(s.floor);for(const u of[0,.5,1])list.push({x:st.lower+(st.upper-st.lower)*u,y:FLOOR-st.rise*u-30,r:170,a:.8});list.push({x:st.exit+190,y:FLOOR-st.rise-90,r:230,a:.75});}
    if(s.floor>0&&p.x<700)list.push({x:60,y:FLOOR-60,r:230,a:.8},{x:280,y:FLOOR-110,r:220,a:.7});
   }else{list.push({x:480,y:200,r:520,a:.75},{x:root.ArcadeMallStage.ANTENNA.mast,y:120,r:170,a:.7,glow:'110,230,242',ga:.14});if(s.boss.active&&s.boss.hp>0)list.push({x:s.boss.x,y:300,r:230,a:.7});for(const h of s.hazards||[])list.push({x:h.x??p.x,y:h.y??FLOOR-20,r:90,a:.7,glow:'255,176,90',ga:.14});}
   list.push({x:p.x,y:p.y-28,r:136,a:.85});for(const n of s.enemies||[])if(n.hp>0&&Math.abs(n.x-p.x)<700)list.push({x:n.x,y:n.y-28,r:64,a:.62});
   Fx.lightmap(c,s.camera,W,H,Fx.collect({player:p,encounter:{...e,enemies:s.floor===3?[]:s.enemies},powers,time:t,arrival:null,departing:cut,lamps:list,checkpoint:null}),roof?.14:.3);
  }
  return{cones,portal,machines,cameras,drops,arcade,prompt,deadArch,brokenArch,siren,squire,light};
 }
 const api={create,SCONCES,LAMP_GAP};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ArcadeMallFx=api;
})(typeof window!=='undefined'?window:globalThis);
