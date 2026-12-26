(function(root){
 'use strict';
 // Efectos de la misión 05: torpedos y balas con estela de cavitación, explosiones que son burbujas,
 // tinta, columnas hirviendo, focos, y la luz de cada profundidad. Solo dibuja: nada decide aquí.
 const TAU=Math.PI*2,clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),ease=u=>{u=clamp(u);return u*u*(3-2*u);};
 const rnd=n=>{const s=Math.sin(n*127.1+311.7)*43758.5453;return s-Math.floor(s);};
 // Nube de píxel con volumen: borde irregular, cuerpo, luz arriba a la izquierda. Se pinta una vez por tono.
 const clouds=new Map();
 function cloud(tone,form){
  const key=tone+form;let art=clouds.get(key);if(art)return art;
  const [dark,mid,lit]=tone.split('|');art=root.document.createElement('canvas');art.width=art.height=28;const g=art.getContext('2d');
  for(let y=0;y<28;y++)for(let x=0;x<28;x++){
   const dx=x-13.5,dy=y-13.5,a=Math.atan2(dy,dx),r=10.6+1.9*Math.sin(a*3+form*2.1)+1.3*Math.sin(a*5-form*1.3),d=Math.hypot(dx,dy);if(d>r)continue;
   const light=(-dx*.6-dy*.8)/r+(rnd(x*7+y*31+form*5)-.5)*.45;g.fillStyle=light>.38?lit:light>-.3?mid:dark;g.fillRect(x,y,1,1);
  }
  clouds.set(key,art);return art;
 }
 function puff(c,x,y,r,tone,alpha,form=0){if(alpha<=.01||r<1)return;c.globalAlpha=Math.min(1,alpha);c.drawImage(cloud(tone,form%4),Math.round(x-r),Math.round(y-r),Math.round(r*2),Math.round(r*2));c.globalAlpha=1;}
 function glow(c,x,y,r,rgb,a){if(a<=.006||r<2)return;c.save();c.globalCompositeOperation='screen';const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,'rgba('+rgb+','+Math.min(1,a).toFixed(3)+')');g.addColorStop(.35,'rgba('+rgb+','+Math.min(1,a*.42).toFixed(3)+')');g.addColorStop(1,'rgba('+rgb+',0)');c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);c.restore();}
 function bubble(c,x,y,r,alpha=1){
  if(alpha<=.02)return;x=Math.round(x);y=Math.round(y);r=Math.max(1,Math.round(r));c.globalAlpha=Math.min(1,alpha);
  if(r<2){c.fillStyle='#d9fbff';c.fillRect(x,y,2,2);}
  else{c.fillStyle='rgba(120,214,236,.28)';c.fillRect(x-r+1,y-r+1,r*2-2,r*2-2);c.fillStyle='#a8ecf6';c.fillRect(x-r+1,y-r,r*2-2,1);c.fillRect(x-r+1,y+r-1,r*2-2,1);c.fillRect(x-r,y-r+1,1,r*2-2);c.fillRect(x+r-1,y-r+1,1,r*2-2);c.fillStyle='#ffffff';c.fillRect(x-r+1,y-r+1,Math.max(1,r>>1),Math.max(1,r>>1));}
  c.globalAlpha=1;
 }
 const FOAM='#4f93ad|#9fdcea|#eefeff',SILT='#0f2434|#1d3b4d|#355b6b',INKY='#04060d|#0b0f1c|#1a2133',SOOT='#17131c|#2b2430|#4c3d42',STEAM='#8ba6b0|#cfe2e8|#ffffff',FIRE='#b3321c|#f2812c|#ffe08a';

 function create(images){
  const TORPEDO=[371,545,98,32];
  // Estela: la parte más vieja ya ha subido y se ha abierto.
  function wake(c,b,count,step,back,size){
   const v=Math.hypot(b.vx,b.vy)||1,ux=b.vx/v,uy=b.vy/v,far=b.waterDistance??Infinity;
   for(let j=0;j<count;j++){const d=back+j*step;if(d-back>far)break;const old=d/v,k=j/count,id=j*3.7+(b.seed??=Math.random()*90),spread=(rnd(id)-.5)*(4+k*size*2.2);
    bubble(c,b.x-ux*d-uy*spread,b.y-uy*d+ux*spread-old*old*34-old*16,1+rnd(id+5)*size*(.4+k*.6),(1-k)*.85);}
  }
  function torpedo(c,b,width){
   const a=Math.atan2(b.vy,b.vx),h=width*TORPEDO[3]/TORPEDO[2],enemy=!!b.enemy;
   wake(c,b,20,6.5,width*.46,4);
   c.save();c.translate(Math.round(b.x),Math.round(b.y));c.rotate(a);if(Math.abs(a)>Math.PI/2)c.scale(1,-1);
   // Hélice: tres palas vistas de canto que cambian de alto en cada cuadro.
   const spin=Math.abs(Math.sin((b.age??b.life)*46));c.fillStyle='#d7c07a';c.fillRect(Math.round(-width*.5-3),Math.round(-h*.44*spin),2,Math.max(2,Math.round(h*.88*spin)));
   c.scale(-1,1);if(images.naval)c.drawImage(images.naval,...TORPEDO,-width/2,-h/2,width,h);
   if(enemy){c.fillStyle='#ff4a3a';c.fillRect(-width*.36,-1,3,3);}
   c.restore();glow(c,b.x-Math.cos(a)*width*.5,b.y-Math.sin(a)*width*.5,enemy?22:26,enemy?'255,120,80':'150,236,255',.45);if(enemy)glow(c,b.x+Math.cos(a)*width*.36,b.y+Math.sin(a)*width*.36,15,'255,70,50',.35+.35*Math.sin((b.age||0)*22));
  }
  // Bala o arpón bajo el agua: punta caliente, funda de vapor y burbujas.
  function slug(c,b){
   const a=Math.atan2(b.vy,b.vx),slim=b.slot===7||b.slot===8||b.enemy;
   wake(c,b,b.slot===4?6:10,6,9,slim?1.6:2.2);
   c.save();c.translate(b.x,b.y);c.rotate(a);const len=Math.min(30,b.waterDistance??30);
   const g=c.createLinearGradient(-len,0,2,0);g.addColorStop(0,'rgba(190,244,255,0)');g.addColorStop(1,b.enemy?'rgba(255,190,150,.75)':'rgba(214,250,255,.8)');c.fillStyle=g;c.fillRect(-len,-2,len,4);
   if(b.slot===7||b.slot===8||b.enemy){c.fillStyle='#1b2730';c.fillRect(-13,-2,16,4);c.fillStyle='#b9c7cc';c.fillRect(-12,-1,15,2);c.fillStyle=b.enemy?'#ff7a5c':'#f0f6f2';c.fillRect(3,-2,3,4);c.fillRect(6,-1,3,2);}
   else{c.fillStyle='#6b4a22';c.fillRect(-4,-2,8,4);c.fillStyle='#ffd987';c.fillRect(-3,-1,7,2);c.fillStyle='#fffbe6';c.fillRect(3,-1,2,2);}
   c.restore();glow(c,b.x,b.y,13,b.enemy?'255,130,96':'255,224,150',.4);
  }
  function plasma(c,b,t){for(let i=5;i>=0;i--){const k=i/6;glow(c,b.x-b.vx*.012*i,b.y-b.vy*.012*i,16-9*k,'130,255,120',.5*(1-k));}c.fillStyle='#eaffd0';const r=3+Math.round(Math.sin(t*30));c.fillRect(Math.round(b.x-r),Math.round(b.y-r),r*2,r*2);}
  function shot(c,s,b){
   if(b.eyeRay||b.reflected||b.fire||b.flame||b.guided||b.limpet)return false;
   if(!s.inside){
    if(b.plasma){plasma(c,b,s.time);return true;}
    if(b.type==='torpedo'){torpedo(c,b,50);return true;}
    if(b.superCannon){torpedo(c,b,58);return true;}
    if(b.slot===6){torpedo(c,b,44);return true;}
    if(b.slot===9){wake(c,b,9,5,5,2);return !!root.ArcadeImpact?.projectile(c,b);}
    if(b.enemy&&b.type!=='red')return false;
    slug(c,b);return true;
   }
   if(b.enemy&&b.type==='red'){
    // La ametralladora del Capitán: trazadora al rojo con cola.
    const a=Math.atan2(b.vy,b.vx);c.save();c.translate(b.x,b.y);c.rotate(a);const g=c.createLinearGradient(-34,0,4,0);g.addColorStop(0,'rgba(255,92,40,0)');g.addColorStop(1,'rgba(255,190,96,.95)');c.fillStyle=g;c.fillRect(-34,-2,36,4);c.fillStyle='#fff6d2';c.fillRect(-4,-1,9,2);c.restore();glow(c,b.x,b.y,20,'255,140,70',.5);return true;
   }
   if(b.superCannon||b.slot===6){const a=Math.atan2(b.vy,b.vx);for(let j=1;j<9;j++)puff(c,b.x-Math.cos(a)*j*9,b.y-Math.sin(a)*j*9-j*.6,3+j*.8,j<3?FIRE:SOOT,.7*(1-j/9),j);c.save();c.translate(b.x,b.y);c.rotate(a);if(Math.abs(a)>Math.PI/2)c.scale(1,-1);c.scale(-1,1);if(images.naval)c.drawImage(images.naval,...TORPEDO,-20,-6,40,13);c.restore();glow(c,b.x-Math.cos(a)*20,b.y-Math.sin(a)*20,34,'255,180,90',.7);return true;}
   return false;
  }

  // Explosión submarina: destello, bola de fuego que el agua ahoga, onda, burbuja que sube y limo.
  function burst(c,f,mine){
   const t=f.max-f.life,u=t/f.max,z=f.size,seed=f.seed||1,x=f.x,y=f.y;
   glow(c,x,y,z*(1.15+u),'255,226,170',.8*(1-clamp(t/.3)));glow(c,x,y-z*.2*u,z*1.8,'90,200,240',.24*(1-ease(t/.8)));
   // Dos anillos de presión que doblan la luz.
   for(const [delay,speed,w]of [[0,1,3],[.09,.72,2]]){const q=(t-delay)/(mine?.55:.42);if(q<=0||q>=1)continue;const r=z*speed*(1-Math.pow(1-q,2.4))*1.25;c.save();c.globalAlpha=(1-q)*.8;c.strokeStyle='#e4fdff';c.lineWidth=w;c.beginPath();c.ellipse(x,y,r,r*.93,0,0,TAU);c.stroke();c.globalAlpha*=.4;c.strokeStyle='#5cc8e4';c.lineWidth=w*3;c.beginPath();c.ellipse(x,y,r*.93,r*.86,0,0,TAU);c.stroke();c.restore();}
   const n=mine?16:9;
   for(let i=0;i<n;i++){const a=i/n*TAU+seed,far=z*.62*(1-Math.exp(-t*7))*(.45+rnd(seed+i)*.6),r=z*(.2+rnd(seed+i*3)*.17)*(.5+ease(t/.3)*.9);puff(c,x+Math.cos(a)*far,y+Math.sin(a)*far*.8-t*t*20,r,SILT,.72*(1-ease((t-.35)/(f.max-.4))),i);}
   for(let i=0;i<n;i++){const hot=t/(mine?.42:.3)+rnd(seed+i*5)*.3;if(hot>=1)continue;const a=i/n*TAU*1.6+seed*2,far=z*.4*(1-Math.exp(-t*10))*rnd(seed+i*7);puff(c,x+Math.cos(a)*far,y+Math.sin(a)*far*.85,z*(.16+rnd(seed+i)*.15)*(1.15-hot*.5),FIRE,1-hot*hot,i);}
   // Espuma: nace con la bola y sube en columna.
   const foam=mine?22:12;for(let i=0;i<foam;i++){const q=clamp((t-.08-rnd(seed+i*11)*.2)/(f.max-.35));if(q<=0||q>=1)continue;const a=rnd(seed+i*2)*TAU,far=z*.5*(1-Math.pow(1-q,3));puff(c,x+Math.cos(a)*far+Math.sin(q*7+i)*5,y+Math.sin(a)*far*.6-q*q*z*1.3,z*(.09+.1*rnd(seed+i*4))*(1-q*.35),FOAM,.62*(1-q),i);}
   const many=mine?54:26;for(let i=0;i<many;i++){const q=clamp((t-rnd(seed+i)*.35)/(f.max-.3));if(q<=0||q>=1)continue;const a=rnd(seed+i*9)*TAU,out=z*(.3+rnd(seed+i*6)*.75)*(1-Math.exp(-q*5));bubble(c,x+Math.cos(a)*out+Math.sin(q*9+i)*4,y+Math.sin(a)*out*.75-q*q*z*(1.2+rnd(i)),1+rnd(seed+i*8)*4.4*(1-q*.3),1-q);}
   // Metralla: trozos de casco que giran y se hunden dejando un hilo de burbujas.
   const bits=mine?12:5;for(let i=0;i<bits;i++){const a=rnd(seed+i*13)*TAU,k=1-Math.exp(-t*4),px=x+Math.cos(a)*z*(.6+rnd(i+seed)*.7)*k,py=y+Math.sin(a)*z*.8*k+t*t*26,fade=clamp((f.life-.1)/.5);if(fade<=0)continue;c.save();c.globalAlpha=fade;c.translate(Math.round(px),Math.round(py));c.rotate(t*(5+i)*(i%2?1:-1));c.fillStyle='#0b1118';c.fillRect(-4,-3,8+i%3*2,6);c.fillStyle=i%3?'#4c5c68':'#8a4a38';c.fillRect(-3,-2,6+i%3*2,3);c.restore();if(t<.9)bubble(c,px-Math.cos(a)*6,py-7,1+i%2,.6*fade);}
   if(mine&&images.naval&&t<.7){const k=1+t*1.7,w=60*k;c.save();c.globalAlpha=1-t/.7;c.translate(x,y);c.rotate(t*1.4);c.drawImage(images.naval,1160,398,268,250,-w/2,-w/2,w,w);c.restore();}
  }
  function effect(c,s,f){
   const t=f.max-f.life,u=t/f.max,seed=f.seed||1;
   if(f.color==='mine'||f.color==='burst'){burst(c,f,f.color==='mine');return true;}
   if(f.color==='cloud'){for(let i=0;i<8;i++){const q=clamp(u*1.3-rnd(seed+i)*.3);if(q<=0||q>=1)continue;const a=rnd(seed+i*3)*TAU,far=f.size*.7*(1-Math.exp(-q*4));puff(c,f.x+Math.cos(a)*far,f.y+Math.sin(a)*far*.7-q*q*f.size*.9,f.size*(.12+.13*rnd(seed+i*5)),FOAM,.5*(1-q),i);bubble(c,f.x+Math.cos(a*2)*far*1.2,f.y+Math.sin(a*2)*far-q*q*f.size*1.6,1+i%4,1-q);}return true;}
   if(f.color==='bite'){const k=1-u,open=Math.sin(u*Math.PI)*16;c.save();c.globalAlpha=k;c.fillStyle='#f4fbff';for(let i=-4;i<=4;i++)for(const d of [-1,1]){const x=f.x+i*8,y=f.y+d*(20-open)+d*Math.abs(i);c.beginPath();c.moveTo(x-4,y);c.lineTo(x+4,y);c.lineTo(x,y-d*11);c.fill();}c.restore();for(let i=0;i<9;i++)puff(c,f.x+(rnd(seed+i)-.5)*60*(.4+u),f.y+(rnd(seed+i*3)-.5)*40-u*18,4+rnd(i)*6,'#5a1420|#9c2a30|#d8665c',.5*k,i);return true;}
   if(f.color==='blast'&&s.inside){root.ArcadeImpact?.draw(c,{x:f.x,y:f.y,radius:f.size*1.15,kind:'rocket',life:f.life*1.5,duration:f.max*1.5});glow(c,f.x,f.y,f.size*2.6,'255,176,96',.75*(1-ease(u*1.3)));return true;}
   return false;
  }
  function ink(c,s){for(const k of s.ink||[]){const t=k.max-k.life,grow=1-Math.exp(-t*3.4),fade=clamp(k.life/1.3);for(let i=0;i<18;i++){const a=i*2.399+k.seed,far=k.r*Math.sqrt((i+.5)/18)*grow;puff(c,k.x+Math.cos(a+t*.12)*far,k.y+Math.sin(a+t*.12)*far*.8-t*5+Math.sin(t*1.3+i)*3,k.r*(.27+.12*rnd(i+k.seed))*(.5+.5*grow),INKY,.86*fade,i);}}}

  // ── Escenario ──
  const A=()=>root.ArcadeSeaAbyss,bed=x=>root.ArcadeSeaReef.seabed(x);
  function landmarks(c,s){
   const cam=s.camera,abyss=A(),t=s.time,near=(x,w)=>x+w>cam.x-60&&x-w<cam.x+1020;if(!abyss)return;
   if(images.wreck)for(const w of abyss.WRECKS){
    const [px,py,pw,ph]=w.part;if(!near(w.x,pw*w.k))continue;
    c.save();c.translate(w.x,bed(w.x)+34);c.rotate(Math.atan(w.x<10900?.22:0));c.scale(w.flip?-w.k:w.k,w.k);c.globalAlpha=.93;c.drawImage(images.wreck,px,py,pw,ph,-w.foot[0],-w.foot[1],pw,ph);c.restore();
    for(let i=0;i<10;i++){const u=(t*.16+i*.137+rnd(i+w.x))%1;bubble(c,w.x+(rnd(i*3+w.x)-.5)*pw*w.k*.8+Math.sin(u*9+i)*5,bed(w.x)-60-u*330,1+i%4,(1-u)*.8);}
   }
   if(images.vents)for(const v of abyss.CHIMNEYS){
    if(!near(v.x,300))continue;const x0=v.x-130*v.k,base=abyss.BED+34;
    glow(c,v.x,base-20,210,'255,92,30',.17+.04*Math.sin(t*2+v.x));
    for(const [mx,my]of abyss.MOUTHS[v.cell]){const x=x0+(v.flip?260-mx:mx)*v.k,y=base-(432-my)*v.k;for(let i=0;i<13;i++){const u=(t*.17+i/13)%1;puff(c,x+Math.sin(u*5+i*2+t*.4)*(6+u*22)+u*30,y-u*250,(7+u*31)*v.k,u<.12?FIRE:SOOT,(u<.12?.8:.72)*(1-Math.pow(u,1.6)),i);}glow(c,x,y-4,54,'255,150,60',.6+.15*Math.sin(t*7+x));}
    c.save();c.translate(v.x,base);c.scale(v.flip?-v.k:v.k,v.k);c.drawImage(images.vents,v.cell*260,0,260,440,-130,-432,260,440);c.restore();
    for(let i=0;i<7;i++){const u=(t*.3+i/7+rnd(v.x+i))%1;c.globalAlpha=1-u;c.fillStyle=i%2?'#ffb45a':'#ff7a34';c.fillRect(Math.round(v.x+(rnd(i+v.x)-.5)*170+Math.sin(u*8+i)*9),Math.round(base-30-u*330),2,2);c.globalAlpha=1;}
   }
   if(images.station&&near(abyss.STATION.x+858,900)){
    const st=abyss.STATION,top=abyss.spot(0,0);c.drawImage(images.station,Math.round(top.x),Math.round(top.y),Math.round(1560*st.k),Math.round(560*st.k));
    for(const [x,y,r,rgb]of [[222,300,150,'110,240,150'],[903,290,230,'90,220,255'],[540,192,110,'110,230,255'],[1290,330,90,'255,206,120']]){const q=abyss.spot(x,y);glow(c,q.x,q.y,r*st.k,rgb,.26+.04*Math.sin(t*1.7+x));}
    for(const [x,y]of [[222,230],[539,42],[903,187]]){const q=abyss.spot(x,y),on=Math.floor(t*1.6+x)%2;if(on)glow(c,q.x,q.y,38,'255,80,60',.8);}
   }
  }
  // Fisuras: el aviso burbujea y enrojece; la columna es agua hirviendo con espuma y ceniza.
  function vents(c,s){
   const abyss=A();if(!abyss)return;for(const v of abyss.VENTS){
    if(v.x<s.camera.x-120||v.x>s.camera.x+1080)continue;const q=abyss.vent(v,s.time),y=abyss.BED-6,high=abyss.scald(v,s.time);
    c.fillStyle='#0a0d16';c.fillRect(v.x-30,y-3,60,8);c.fillStyle=q.phase==='calm'?'#7a2f1c':'#ffb052';c.fillRect(v.x-22,y-1,44,3);
    glow(c,v.x,y,q.phase==='calm'?46:110,'255,110,40',q.phase==='calm'?.3:.75);
    if(q.phase==='warn'){for(let i=0;i<16;i++){const u=(s.time*2.1+i/16)%1;bubble(c,v.x+(rnd(i)-.5)*46+Math.sin(u*9+i)*4,y-u*110*(.4+q.u),1+i%4,(1-u)*(.4+q.u*.6));}c.globalAlpha=.25+.35*Math.abs(Math.sin(s.time*9));c.fillStyle='#ff6a3a';c.fillRect(v.x-34,y-high-130,2,130);c.fillRect(v.x+32,y-high-130,2,130);c.globalAlpha=1;}
    if(high>4){const g=c.createLinearGradient(0,y-high,0,y);g.addColorStop(0,'rgba(190,240,250,.12)');g.addColorStop(.55,'rgba(226,246,248,.4)');g.addColorStop(1,'rgba(255,190,110,.78)');c.fillStyle=g;for(const w of [30,21,12]){c.globalAlpha=.42;c.fillRect(v.x-w,y-high+(30-w),w*2,high-(30-w));}c.globalAlpha=1;
     for(let i=0;i<34;i++){const u=(s.time*1.9+i/34)%1,h=u*high;puff(c,v.x+Math.sin(i*3+s.time*6)*(13+u*20),y-h,12+u*20,u<.16?FIRE:STEAM,.62*(1-u*.7),i);}
     for(let i=0;i<20;i++){const u=(s.time*2.4+i/20)%1;bubble(c,v.x+(rnd(i*7)-.5)*(50+u*66),y-u*high*1.08,1+i%5,1-u);}glow(c,v.x,y-high*.4,high*.62,'255,168,96',.34);}
   }
  }
  // Focos de la estación: haz con polvo en suspensión; enrojece cuando te ha visto.
  function lamps(c,s){
   const abyss=A();if(!abyss||s.camera.x+960<abyss.ZONES.estacion[0]-300)return;const hot=clamp(s.alarm||0),rgb=hot>.25?'255,'+Math.round(210-130*hot)+','+Math.round(170-110*hot):'226,246,255';
   for(const [i,l]of abyss.LAMPS.entries()){if(l.x<s.camera.x-700||l.x>s.camera.x+1660)continue;const a=abyss.lampAngle(l,s.time,i),R=abyss.REACH,w=abyss.HALF;
    c.save();c.globalCompositeOperation='screen';const g=c.createRadialGradient(l.x,l.y,8,l.x,l.y,R);g.addColorStop(0,'rgba('+rgb+',.26)');g.addColorStop(.5,'rgba('+rgb+',.09)');g.addColorStop(1,'rgba('+rgb+',0)');c.fillStyle=g;
    for(const k of [1.2,1,.8,.55,.3]){c.beginPath();c.moveTo(l.x,l.y);c.arc(l.x,l.y,R,a-w*k,a+w*k);c.closePath();c.fill();}
    for(let j=0;j<16;j++){const d=60+rnd(j+i*9)*R*.8,b=a+(rnd(j*3+i)-.5)*w*1.7;c.globalAlpha=.6*(1-d/R);c.fillStyle='#fff';c.fillRect(Math.round(l.x+Math.cos(b)*d),Math.round(l.y+Math.sin(b)*d+Math.sin(s.time+j)*4),2,2);}
    c.restore();glow(c,l.x,l.y,40,rgb,.9);}
  }
  // Corriente de superficie: hilos que bajan en diagonal donde el agua empuja hacia el fondo.
  function current(c,s,p){
   const abyss=A();if(!abyss||s.inside)return;const cam=s.camera,near=clamp(1-(p.y-abyss.ceiling(p.x)-120)/260);if(near<=0)return;
   c.save();for(let i=0;i<46;i++){const u=(s.time*.75+rnd(i))%1,x=cam.x+rnd(i*3)*1040-40+u*46,roof=abyss.ceiling(x),y=roof-210+rnd(i*7)*190+u*130;c.globalAlpha=near*.5*Math.sin(u*Math.PI);c.fillStyle=i%3?'#bff3ff':'#ffffff';for(let j=0;j<5;j++)c.fillRect(Math.round(x+j*2),Math.round(y+j*6),2,6);}c.restore();
  }

  // ── Cámara del Capitán ──
  function deck(c,s){
   const FLOOR=root.ArcadeSeaWar.FLOOR,S=root.ArcadeSeaWar.STEAM,b=s.boss;
   if(b.phase==='leapWarn'||b.phase==='leap'){const k=b.phase==='leap'?1:clamp(b.age/.6),r=70-14*k;c.save();c.translate(Math.round(b.targetX),FLOOR);c.fillStyle='rgba(227,52,52,'+(.16+.2*k).toFixed(2)+')';c.strokeStyle='#ff6256';c.lineWidth=2;c.setLineDash([6,4]);c.lineDashOffset=-s.time*40;c.beginPath();c.ellipse(0,-2,r,9,0,0,TAU);c.fill();c.stroke();c.restore();}
   for(const w of s.waves||[]){const k=1-w.age/2.4;for(let i=0;i<7;i++){const x=w.x-w.dir*i*9,h=(30-i*3.4)*(.55+.45*Math.sin(w.age*24+i));puff(c,x,FLOOR-h*.4,7+h*.22,i<2?FIRE:STEAM,k*(1-i/8),i);}c.fillStyle='#fff3cf';c.globalAlpha=k;for(let i=0;i<6;i++)c.fillRect(Math.round(w.x-w.dir*rnd(i+w.age*30)*34),Math.round(FLOOR-rnd(i*3+w.age*30)*30),3,2);c.globalAlpha=1;glow(c,w.x,FLOOR-10,60,'255,170,80',.6*k);}
   for(const h of s.steam||[]){const top=86,on=h.age>S.warn;
    c.fillStyle='#0c1216';c.fillRect(h.x-13,top-10,26,8);c.fillStyle='#b98a3a';c.fillRect(h.x-10,top-8,20,3);
    if(!on){c.globalAlpha=.3+.3*Math.sin(h.age*22);c.fillStyle='#ff6a4a';c.fillRect(h.x-27,top,2,FLOOR-top);c.fillRect(h.x+25,top,2,FLOOR-top);c.globalAlpha=1;for(let i=0;i<6;i++){const u=(h.age*2+i/6)%1;puff(c,h.x+Math.sin(i*4+h.age*9)*9,top+u*46,3+u*7,STEAM,.6*(1-u),i);}}
    else{const k=Math.sin(clamp((h.age-S.warn)/S.blow)*Math.PI);for(let i=0;i<30;i++){const u=(h.age*2.6+i/30)%1;puff(c,h.x+Math.sin(i*2.7+h.age*11)*(5+u*17),top+u*(FLOOR-top),8+u*15,STEAM,.7*k*(1-u*.35),i);}for(let i=0;i<9;i++){const u=(h.age*2+i/9)%1,d=i%2?1:-1;puff(c,h.x+d*(14+u*54),FLOOR-8-u*12,7+u*8,STEAM,.55*k*(1-u),i);}}}
  }
  // Peso y respiración del Capitán: la lámina trae ocho poses por gesto y esto une las unas con las otras.
  function gait(b,s,ending){
   const o={x:0,y:0,sx:1,sy:1,turn:0};if(ending){o.y=0;return o;}
   if(b.phase==='recover'&&b.stride>0){const u=b.stride*4*Math.PI;o.y=-Math.abs(Math.sin(u))*4;o.turn=.05;}
   else if(b.phase==='arrival'||b.phase==='recover'){const k=Math.sin(b.age*4.6);o.sy=1+k*.012;o.sx=1-k*.008;}
   else if(/Warn$/.test(b.phase)){const k=ease(b.age/.55);o.sy=1-.05*k;o.sx=1+.035*k;o.x=Math.sin(b.age*52)*1.2*k;}
   else if(b.phase==='gun'){o.x=-Math.max(0,b.shot-.12)*42;o.turn=-.02;}
   else if(b.phase==='sweep'){const u=b.age/root.ArcadeSeaWar.SWEEP;o.x=-b.shot*34;o.turn=-.02-.13*u;}
   else if(b.phase==='leap'){const u=clamp(b.age/root.ArcadeSeaWar.LEAP.air);o.turn=(u-.5)*.34;o.sy=1+.07*Math.sin(u*Math.PI);o.sx=1-.04*Math.sin(u*Math.PI);}
   else if(b.phase==='land'){const k=Math.exp(-b.age*9);o.sy=1-.17*k;o.sx=1+.13*k;}
   else if(b.phase==='dash'){o.turn=.1;}
   else if(b.phase==='dying'){o.x=b.hit>0?Math.sin(s.time*70)*3:0;}
   return o;
  }
  function captain(c,s,paint){
   const b=s.boss,FLOOR=root.ArcadeSeaWar.FLOOR,up=clamp((FLOOR-b.y)/180);
   c.fillStyle='rgba(2,6,10,'+(.5-.28*up).toFixed(2)+')';c.fillRect(Math.round(b.x-46+16*up),FLOOR-1,Math.round(92-32*up),4);
   if(b.phase==='dash'||b.phase==='leap'){for(let i=3;i>0;i--){c.save();c.globalAlpha=.13*(4-i);paint(-b.facing*i*15*(b.phase==='dash'?1:.8),b.phase==='leap'?i*7*(b.age<.32?1:-1):0);c.restore();}}
   paint(0,0);
   const back=b.x-b.facing*24,t=s.time;
   if(s.ending<0&&b.phase!=='dying'){for(let i=0;i<4;i++){const u=(t*1.1+i/4)%1;puff(c,back-b.facing*u*14,b.y-96-u*26,2+u*6,STEAM,(b.rage?.6:.35)*(1-u),i);}if(b.rage)glow(c,back,b.y-80,46,'255,90,60',.4+.2*Math.sin(t*12));}
   if(b.phase==='gun'||b.phase==='sweep'){const m=root.ArcadeSeaWar.captainSocket(b,'muzzle'),k=b.phase==='gun'?clamp((b.shot-.12)/.12):clamp(b.shot/.09);glow(c,m.x+b.facing*10,m.y,70,'255,200,110',.8*k);for(let i=0;i<5;i++){const u=(t*3.4+i/5)%1;c.fillStyle=i%2?'#ffd46a':'#c98f34';c.fillRect(Math.round(m.x-b.facing*(34+u*40)),Math.round(m.y+4-Math.sin(u*Math.PI)*28+u*u*60),4,2);}}
   if(b.phase==='recover'&&b.stride>0||b.phase==='dash')for(let i=0;i<4;i++){const u=(t*3+i/4)%1;puff(c,b.x-b.facing*(20+u*44),FLOOR-4-u*9,3+u*6,SOOT,.4*(1-u),i);}
   if(b.phase==='dying'||s.ending>=0){const hot=s.ending>=0?Math.max(0,1-s.ending/3):1;for(let i=0;i<9;i++){const u=(t*.7+i/9)%1;puff(c,back+Math.sin(u*6+i)*8+u*12,(s.ending>=0||b.age>2.3?FLOOR-24:b.y-78)-u*96,4+u*16,u<.16?FIRE:SOOT,.7*(1-u)*hot,i);}glow(c,back,FLOOR-46,80,'255,140,70',.45*hot);}
  }

  // ── Luz ──
  // Arriba manda el sol; abajo, los faros, la lava y las lámparas. Devuelve la oscuridad ambiente.
  function darkness(s,p){
   if(s.inside)return s.ending>=0?.2:.26+(s.boss.rage?.07:0);
   const abyss=A(),deep=clamp((s.camera.y+270)/3000);return .05+.4*Math.pow(deep,1.25)+(abyss?.05*abyss.weight('chimeneas',p.x):0);
  }
  const LAMP=[[24,54],[311,54],[480,54],[648,54],[934,54],[116,113],[344,113],[614,113],[843,113]];
  function lights(s,p){
   const list=[],abyss=A(),t=s.time,aim=p.aim||{x:p.facing||1,y:0};
   if(s.inside){
    for(const [i,[x,y]]of LAMP.entries()){const on=s.boss.rage&&rnd(Math.floor(t*9)+i*7)<.22?.35:1;list.push({x,y,r:i<5?170:150,a:.85*on,glow:'255,196,96',ga:.2*on});}
    for(const x of [230,790])list.push({x,y:230,r:110,a:.5,glow:'90,255,190',ga:.1});
    list.push({x:p.x,y:p.y-30,r:130,a:.8},{x:s.boss.x,y:s.boss.y-60,r:150,a:.75});
   }else{
    // Faro del cazador: un cono de luz por delante y un halo propio.
    const o={x:p.x,y:p.y-22},w=p.form==='tank'?1.25:1;list.push({...o,r:130*w,a:.85,glow:'150,226,255',ga:.06});
    for(const [d,r]of [[90,86],[170,116],[270,146],[390,170]])list.push({x:o.x+aim.x*d*w,y:o.y+aim.y*d*w,r:r*w,a:.72-d*.0011});
    for(const n of s.enemies){if(n.hp<=0||Math.abs(n.x-p.x)>760||Math.abs(n.y-p.y)>480)continue;const q=n.facing||-1;
     if(n.type==='sub')list.push({x:n.x+q*52,y:n.y-34,r:74,a:.7,glow:'255,232,160',ga:.24},{x:n.x+q*120,y:n.y-28,r:96,a:.5,glow:'255,232,160',ga:.08});
     else if(n.type==='diver')list.push({x:n.x+q*30,y:n.y-28,r:46,a:.55,glow:'130,236,255',ga:.16});
     else if(n.type==='squid')list.push({x:n.x,y:n.y-20,r:n.attack?96:58,a:.6,glow:n.attack==='warn'?'255,96,150':'190,130,255',ga:n.attack?.34:.18});
     else if(n.type==='shark')list.push({x:n.x,y:n.y-28,r:92,a:.5});}
    for(const m of s.mines)if(m.active&&Math.abs(m.x-p.x)<700){const blink=m.fuse>=0?(Math.sin(m.fuse*46)>0?1:.2):.35+.25*Math.sin(t*3+m.x);list.push({x:m.x,y:m.y,r:m.fuse>=0?90:44,a:.7*blink,glow:'255,60,46',ga:(m.fuse>=0?.6:.3)*blink});}
    for(const i of s.pickups)if(!s.taken.has(i.id)&&Math.abs(i.x-p.x)<700)list.push({x:i.x,y:i.y-14,r:54,a:.6,glow:'160,240,255',ga:.08});
    for(let i=0;i<5;i++){const st=root.ArcadeSeaWar.stations[i];if(Math.abs(st.x-p.x)<800)list.push({x:st.x,y:st.y-40,r:90,a:.8,glow:'110,255,160',ga:.24});}
    if(abyss){
     for(const v of abyss.CHIMNEYS)if(Math.abs(v.x-p.x)<800)list.push({x:v.x,y:abyss.BED-70,r:190,a:.62,glow:'255,110,44',ga:.05},{x:v.x,y:abyss.BED-330*v.k,r:96,a:.55,glow:'255,150,70',ga:.05});
     for(const v of abyss.VENTS){const h=abyss.scald(v,t);if(h>6&&Math.abs(v.x-p.x)<800)list.push({x:v.x,y:abyss.BED-h*.5,r:h*.7,a:.85,glow:'255,176,100',ga:.16});}
     if(p.x>abyss.ZONES.estacion[0]-900){for(const [x,y,r]of [[222,300,190],[540,192,150],[903,290,270],[1290,330,150],[390,350,90],[690,350,90],[1130,370,90]]){const q=abyss.spot(x,y);list.push({...q,r:r*1.1,a:.85});}
      for(const [i,l]of abyss.LAMPS.entries()){const a=abyss.lampAngle(l,t,i);for(const d of [60,170,290,410])list.push({x:l.x+Math.cos(a)*d,y:l.y+Math.sin(a)*d,r:34+d*.17,a:.8-d*.0012});}
      const h=root.ArcadeSeaStage.HATCH;list.push({x:h.x,y:h.y,r:150,a:.9,glow:'150,240,255',ga:.12},{x:h.x+150,y:h.y-20,r:170,a:.7});}
     for(const w of abyss.WRECKS)if(Math.abs(w.x-p.x)<900)list.push({x:w.x,y:bed(w.x)-150,r:210,a:.42});
    }
    if(s.flash>0){const m=root.ArcadeSeaWar.weaponOrigin(s,{...p,aim});list.push({...m,r:130,a:.9,glow:'190,240,255',ga:.3});}
   }
   for(const f of s.effects){if(!['burst','mine','blast'].includes(f.color))continue;const k=Math.pow(clamp(f.life/f.max),1.7);list.push({x:f.x,y:f.y,r:f.size*2.6,a:Math.min(1,k*1.3),glow:'255,190,120',ga:.2*k});}
   let n=0;for(const b of s.bullets){if(n++>26)break;list.push({x:b.x,y:b.y,r:b.type==='torpedo'||b.superCannon?64:32,a:.65,glow:b.enemy?'255,130,90':'170,240,255',ga:.16});}
   for(const h of s.hazards||[])list.push({x:h.x,y:h.y,r:h.stage==='electric'?170:60,a:.8,glow:'110,190,255',ga:h.stage==='electric'?.4:.2});
   return list;
  }
  // Haz visible del faro y rayos de sol: se ven más cuanto más oscuro está.
  function beams(c,s,p){
   if(s.inside)return;const cam=s.camera,deep=clamp((cam.y+270)/3000),sun=clamp(1-cam.y/1100);
   if(sun>0){c.save();c.globalCompositeOperation='screen';for(let i=0;i<7;i++){const x=((i*190-cam.x*.3+Math.sin(s.time*.21+i*1.7)*40)%1260+1260)%1260-150,w=34+18*Math.sin(s.time*.34+i*2.3),a=(.1+.06*Math.sin(s.time*.6+i*3))*sun;const g=c.createLinearGradient(0,0,0,540);g.addColorStop(0,'rgba(190,255,240,'+a.toFixed(3)+')');g.addColorStop(1,'rgba(120,230,240,0)');c.fillStyle=g;c.beginPath();c.moveTo(x,-10);c.lineTo(x+w,-10);c.lineTo(x+w*2.1-120,540);c.lineTo(x-w-120,540);c.fill();}c.restore();}
   if(s.intro<5||s.airlock>=0||p.cloak>0)return;
   const aim=p.aim||{x:p.facing||1,y:0},a=Math.atan2(aim.y,aim.x),x=p.x-cam.x+aim.x*30,y=p.y-cam.y-22+aim.y*24,k=.035+.085*deep;c.save();c.globalCompositeOperation='screen';const g=c.createRadialGradient(x,y,6,x,y,430);g.addColorStop(0,'rgba(200,242,255,'+k.toFixed(3)+')');g.addColorStop(.45,'rgba(140,214,240,'+(k*.45).toFixed(3)+')');g.addColorStop(1,'rgba(120,200,240,0)');c.fillStyle=g;for(const w of [.36,.31,.26,.21,.16,.1]){c.beginPath();c.moveTo(x,y);c.arc(x,y,430,a-w,a+w);c.closePath();c.fill();}c.restore();
  }
  function light(c,s,p){const Fx=root.ArcadeMissionOneFx;if(!Fx)return;Fx.lightmap(c,s.inside?{x:0,y:0}:s.camera,960,540,lights(s,p),darkness(s,p));}
  return{shot,effect,ink,landmarks,vents,lamps,current,deck,gait,captain,beams,light,lights,darkness};
 }
 const api={create,puff,glow,bubble};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ArcadeSeaFx=api;
})(typeof window!=='undefined'?window:globalThis);
