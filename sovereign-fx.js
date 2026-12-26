(function(root){
 'use strict';
 // Dibujo del Soberano en combate: el cuerpo ondula franja a franja sobre sus hojas pintadas, los
 // brazos no paran nunca y cada desplazamiento (arrastre, zambullida, salto al techo, caída) deforma
 // la figura. También pinta sus marcas, sus tentáculos y sus estallidos. Solo lee el estado.
 const FLOOR=472,ARM=[190,200,110,190],COUNT=16,clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),ease=t=>{t=clamp(t);return t*t*(3-2*t);};
 const hash=n=>{const v=Math.sin(n*91.7+3.1)*43758.5453;return v-Math.floor(v);};
 function create(images,{base,attack,fury,spent,effect}){
  const Pose=root.ArcadeSovereignAnimation,Fight=root.ArcadeSovereignFight;
  const cut=()=>Array.from({length:COUNT*2},(_,i)=>{const canvas=document.createElement('canvas');canvas.width=ARM[0];canvas.height=ARM[1];canvas.getContext('2d').drawImage(images.sovereignArms,i%COUNT*ARM[0],Math.floor(i/COUNT)*ARM[1],ARM[0],ARM[1],0,0,ARM[0],ARM[1]);const f=[0,0,ARM[0],ARM[1]];f.image=canvas;return f;});
  const calmArms=cut(),madArms=Pose.recolour(calmArms,'fury');
  const K={base:270/base[4][3],attack:270/attack[0][3]};let shown=null,pop=0,last=0;
  function arm(c,s,row,frame,x,y,k,dir=1,alpha=1){const f=(s.boss.rage&&s.ending<0?madArms:calmArms)[row*COUNT+((Math.floor(frame)%COUNT)+COUNT)%COUNT];c.save();c.globalAlpha*=alpha;c.translate(Math.round(x),Math.round(y));c.scale(dir*k,k);c.drawImage(f.image,-ARM[2],-ARM[3]);c.restore();}
  function shape(b,ending){
   // Estirón y aplastamiento de cada maniobra; en reposo, solo la respiración.
   const t=b.anim||b.age||0,u=clamp(b.age/Fight.limit(b,b.phase)||0),fade=Math.exp(-b.age*5);let sx=1-.012*Math.sin(t*2.6),sy=1+.022*Math.sin(t*2.6),lean=0,amp=5;
   if(ending>=0)return{sx:1,sy:1,lean:0,amp:2*Math.max(0,1-ending)};
   if(b.phase==='laser'||b.phase==='laserWarn')amp=0;
   else if(b.phase==='roar'){amp=7;sy=1+.10*Math.sin(u*Math.PI);sx=1+.05*Math.sin(t*46)*Math.sin(u*Math.PI);}
   else if(b.phase==='biteWarn'){lean=26*ease(u);sy=1-.10*ease(u);sx=1+.06*ease(u);}
   else if(b.phase==='bite'){const push=u<.28?ease(u/.28):1-ease((u-.5)/.5);lean=-62*push;sx=1+.16*push;sy=1-.10*push;}
   else if(b.phase==='climbWarn'){sy=1-.24*ease(u);sx=1+.16*ease(u);}
   else if(b.phase==='climb'||b.phase==='drop'){sy=1.2;sx=.86;amp=2;}
   else if(b.phase==='rise'){sy=1+.24*fade;sx=1-.12*fade;}
   else if(b.phase==='land'){const w=fade*Math.cos(b.age*17);sy=1-.34*w;sx=1+.24*w;amp=3;}
   else if(b.phase==='dropWarn'){sy=1-.12*ease(u);sx=1+.05*Math.sin(t*50);}
   else if(b.phase==='recover'){amp=8;sy=.95+.035*Math.sin(t*4.4);}
   const roll=Math.sin((b.stride||0)*.055),run=clamp(Math.abs(b.vx||0)/220);sy*=1+.05*roll*run;sx*=1-.04*roll*run;lean+=-(b.vx||0)*(b.facing===1?-1:1)*-.07;
   return{sx,sy,lean,amp:amp+3*run};
  }
  // El cuerpo se dibuja en franjas: cuanto más alta, más se mece, y la base nunca se despega.
  function body(c,s,ending,empty,alpha=1){
   const b=s.boss,pose=b.active||ending>=0?Pose.pose(b,ending):{sheet:'base',index:0},att=pose.sheet==='attack',mad=b.rage&&ending<0;
   const f=empty&&pose.index===15?spent:(mad?fury[pose.sheet]:att?attack:base)[pose.index],cols=att?6:4,k=K[pose.sheet],sheet=att?images.sovereignAttack:images.sovereign;
   const id=pose.sheet+pose.index;if(alpha===1){if(id!==shown){shown=id;pop=1;}pop*=Math.exp(-Math.max(0,s.time-last)*13);last=s.time;}
   const q=shape(b,ending),sx=q.sx*(1+.035*pop),sy=q.sy*(1-.04*pop),w=f[2]*k*sx,h=f[3]*k*sy,left=(f[0]-(pose.index%cols+.5)*sheet.width/cols)*k*sx,n=Math.max(1,Math.ceil(h/4)),t=b.anim||0;
   c.save();c.globalAlpha*=alpha;c.imageSmoothingEnabled=false;
   const paint=()=>{for(let i=0;i<n;i++){const v=1-(i+.5)/n,off=q.amp*Math.sin(t*3.1-v*2.6)*v**1.4+q.lean*v*v;c.drawImage(f.image,0,i*f[3]/n,f[2],f[3]/n+.02,Math.round(left+off),Math.round(-h+i*4),Math.round(w),5);}};
   paint();
   if(b.hit>0&&ending<0&&alpha===1&&Math.floor(t*26)%2){c.globalCompositeOperation='lighter';c.globalAlpha=.26;paint();}
   c.restore();
  }
  function rocks(c,x,t,n,spread,high,tone='#4a3c60'){for(let i=0;i<n;i++){const u=(t*1.7+hash(i*3+7))%1,d=(hash(i*5+1)-.5)*spread,r=2+hash(i*7)*4;c.globalAlpha=1-u*u;c.fillStyle=i%3?tone:'#8d6fb0';c.fillRect(Math.round(x+d*(1+u*.4)),Math.round(FLOOR-4-Math.sin(u*Math.PI)*high*(.4+hash(i))),Math.ceil(r),Math.ceil(r*.8));}c.globalAlpha=1;}
  // Bajo la cubierta: un bulto que avanza, grietas encendidas y placas que saltan.
  function mound(c,s){
   const b=s.boss,up=b.phase==='riseWarn',u=clamp(b.age/Fight.limit(b,b.phase)),ink=b.rage?'255,110,60':'90,230,240',t=b.anim;
   c.save();c.globalCompositeOperation='lighter';const r=up?70+60*u:58,g=c.createRadialGradient(b.x,FLOOR,2,b.x,FLOOR,r);g.addColorStop(0,'rgba('+ink+','+(up?.5+.4*u:.42)+')');g.addColorStop(1,'rgba('+ink+',0)');c.fillStyle=g;c.fillRect(b.x-r,FLOOR-r*.45,r*2,r*.6);c.restore();
   c.save();c.strokeStyle='rgba('+ink+',.9)';c.lineWidth=2;c.beginPath();for(let i=0;i<7;i++){let x=b.x+(i-3)*13,y=FLOOR+2;c.moveTo(x,y);for(let j=1;j<4;j++){x+=(i-3)*(up?5+7*u:4)+(hash(i*9+j)-.5)*10;y+=3+hash(i+j*5)*4;c.lineTo(Math.round(x),Math.round(y));}}c.stroke();c.restore();
   for(const [i,x]of (up?[-54,-20,18,52]:[-26,20]).entries())arm(c,s,1,1.2+(up?1.1*u:0)+.5*Math.sin(t*19+i),b.x+x,FLOOR+4,up?.7+.35*u:.62,i%2?-1:1);
   rocks(c,b.x,t,up?20:12,up?150:90,up?46+40*u:26);
  }
  const PLACE=[[-104,.98,0,1],[-58,1.12,5,1],[62,1.08,9,-1],[108,.94,3,-1]];
  function boss(c,s,ending=-1,empty=false){
   const b=s.boss;if(b.hidden&&ending<0&&b.phase!=='climb'){mound(c,s);return;}
   const flip=!!b.flip&&ending<0,t=b.anim||0,sink=ending>=0?0:b.sink||0,awake=b.active&&ending<0?1:ending>=0?clamp(1-ending/.6):0,calm=b.phase==='arrival'&&ending<0?ease((b.age-1)/1.2):1;
   // Sombra en el suelo: encoge cuando está arriba y avisa de dónde caerá.
   const height=clamp((FLOOR-b.y)/FLOOR);c.save();c.globalAlpha=.5*(1-.5*height)*(1-sink);c.fillStyle='#05040c';c.beginPath();c.ellipse(b.x,FLOOR+3,128*(1-.45*height),9,0,0,7);c.fill();c.restore();
   c.save();if(sink>0){c.beginPath();c.rect(0,0,960,FLOOR+3);c.clip();}
   const trail=['bite','drop','climb'].includes(b.phase)&&ending<0;
   for(const g of trail?[2,1,0]:[0]){
    c.save();const back=g*(b.phase==='bite'?26:0),rise=g*(b.phase==='drop'?-46:b.phase==='climb'?46:0);
    c.translate(Math.round(b.x-back*(b.facing||-1)),Math.round((flip?b.y-270:b.y)+rise+sink*292));if(flip)c.scale(1,-1);if(b.facing===1)c.scale(-1,1);
    if(!g&&awake>0){const speed=9+Math.abs(b.vx||0)*.05+(b.rage?4:0)+(b.phase==='roar'?10:0),reach=awake*calm*(b.phase==='land'?.72:b.phase==='lashWarn'?1.14:1);for(const [x,k,o,d]of PLACE)arm(c,s,0,t*speed+o,x,2,k*Math.max(.05,reach),d);}
    body(c,s,ending,empty,g?.26/g:1);
    if(!g&&awake>0)for(const [x,k,o,d]of [[-122,.56,7,1],[120,.52,12,-1]])arm(c,s,0,t*11+o,x,3,k*Math.max(.05,awake*calm),d);
    c.restore();
   }
   c.restore();
   if(ending<0&&['sinkWarn','rise'].includes(b.phase)&&b.age<.6)rocks(c,b.x,t,22,230,70);
   if(flip){c.save();for(let i=0;i<9;i++){const u=(t*.9+i/9)%1;c.globalAlpha=.8*(1-u);c.fillStyle=i%2?'#6f4a94':'#3b2c55';c.fillRect(Math.round(b.x-120+i*30+6*Math.sin(i*4)),Math.round(18+u*u*430),3,5);}c.restore();}
  }
  // ── Marcas: cada una cubre justo lo que va a golpear ──
  function mark(c,x,half,k,ink,beat){
   const left=Math.round(x-half),wide=Math.round(half*2);c.save();c.globalAlpha=(.3+.35*beat)*k;c.fillStyle='#ac86ff';c.fillRect(left,FLOOR-3,wide,9);
   c.globalAlpha=k;c.fillStyle=ink;for(const [q,d]of[[left,1],[left+wide,-1]]){c.fillRect(Math.min(q,q+d*14),FLOOR+6,14,3);c.fillRect(d>0?q:q-3,FLOOR-10,3,19);}c.restore();
  }
  function column(c,x,half,k,ink,t,top=0,bottom=FLOOR){c.save();c.globalAlpha=.13*k;c.fillStyle='#ac86ff';c.fillRect(Math.round(x-half),top,Math.round(half*2),bottom-top);c.globalAlpha=.6*k;c.fillStyle=ink;for(let y=top+(t*300)%44;y<bottom;y+=44)c.fillRect(Math.round(x)-1,y,3,12);c.restore();}
  function warning(c,s){
   const b=s.boss,k=Math.min(1,b.age/.2),beat=.55+.45*Math.sin(b.age*16),ink=b.rage?'#ff7a4a':'#8ff0f4',R=Fight.REACH;
   for(const x of b.targets){
    if(b.phase==='laserWarn'){
     const a=root.ArcadeSpaceWorld.laserSegment(b,x,b.laserX),long=Math.hypot(a.tx-a.x,a.ty-a.y);c.save();c.translate(a.x,a.y);c.rotate(Math.atan2(a.ty-a.y,a.tx-a.x));c.globalAlpha=.22*k;c.fillStyle='#ac86ff';c.fillRect(0,-20,long,40);c.globalAlpha=(.4+.5*beat)*k;c.fillStyle=ink;for(let q=(b.age*220)%24;q<long;q+=24)c.fillRect(Math.round(q),-1,12,2);c.fillRect(0,-20,long,1);c.fillRect(0,19,long,1);c.restore();continue;
    }
    if(b.phase==='podsWarn'){column(c,x,40,k,ink,b.age);mark(c,x,40,k,ink,beat);}
    else if(b.phase==='lashWarn'){mark(c,x,R.lash,k,ink,beat);rocks(c,x,b.age+hash(x),7,R.lash*1.6,18);}
    else if(b.phase==='biteWarn'){mark(c,x,b.reach,k,ink,beat);c.save();c.globalAlpha=(.35+.5*beat)*k;c.fillStyle=ink;for(let i=0;i<7;i++){const u=((i/7+b.age*1.1)%1),q=x+(b.facing||-1)*(u-.5)*b.reach*1.8;c.beginPath();c.moveTo(q,FLOOR-34);c.lineTo(q+(b.facing||-1)*13,FLOOR-25);c.lineTo(q,FLOOR-16);c.fill();}c.restore();}
    else if(b.phase==='riseWarn'){column(c,x,R.rise,k,ink,b.age,FLOOR-Fight.HIGH.rise);mark(c,x,R.rise,k,ink,beat);}
    else if(b.phase==='dropWarn'){column(c,x,R.drop,k,ink,b.age,Fight.HANG);mark(c,x,R.drop,k,ink,beat);}
   }
   for(const h of s.hazards)if(h.delay>0&&h.type!=='wave'){const n=clamp(1.2-h.delay);if(h.type==='pod')column(c,h.x,40,.8*n,ink,s.time);mark(c,h.x,h.type==='pod'?40:h.radius,n,ink,.6);}
  }
  // Devuelve verdadero si el peligro es suyo; los demás los pinta la misión.
  function hazard(c,s,h){
   if(h.delay>0)return true;
   if(h.type==='tentacle'){arm(c,s,1,Math.min(15,h.age/.8*16),h.x,FLOOR+4,.82,h.x>s.boss.x?-1:1);return true;}
   if(h.type==='burst'){
    const u=clamp(h.age/.7);c.save();c.globalCompositeOperation='lighter';c.translate(h.x,FLOOR);c.scale(1,1.7);const r=h.radius*(1.05+.5*u),glow=c.createRadialGradient(0,0,4,0,0,r),tint=s.boss.rage?'255,150,90':'110,225,255';glow.addColorStop(0,'rgba('+tint+','+(.7*(1-u)).toFixed(3)+')');glow.addColorStop(.45,'rgba('+tint+','+(.28*(1-u)).toFixed(3)+')');glow.addColorStop(1,'rgba('+tint+',0)');c.fillStyle=glow;c.fillRect(-r,-r,r*2,r);c.restore();
    effect(c,3,u<.55?2:3,h.x,FLOOR+6,300*(.7+.5*u),210*(.8+.3*u));for(const [i,x]of [-120,-72,74,122].entries())arm(c,s,1,3+u*11,h.x+x,FLOOR+4,.7+.12*(i%2),i<2?1:-1);
    c.save();c.globalAlpha=1-u;c.strokeStyle=s.boss.rage?'#ffc08a':'#bff8ff';c.lineWidth=4*(1-u)+1;c.beginPath();c.ellipse(h.x,FLOOR+2,h.radius*(.5+1.5*u),12+16*u,0,0,7);c.stroke();c.restore();return true;}
   return false;
  }
  return{boss,warning,hazard,warm(c){for(const f of [...calmArms,...madArms])c.drawImage(f.image,0,0,48,48);}};
 }
 const api={create};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ArcadeSovereignFx=api;
})(typeof window!=='undefined'?window:globalThis);
