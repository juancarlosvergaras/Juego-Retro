(function(root){
  'use strict';
  // «La Velada» (nivel secreto de la misión 2): la otra dimensión no es de píxeles, es de dibujo animado.
  // Aquí viven el trazo y los personajes: Cap, el DJ y los vecinos. Todo son curvas con contorno grueso, color plano,
  // una sombra y un brillo; cada postura se mezcla con la anterior, así que nada salta de un cuadro a otro.
  const LINE='#1d1029',TAU=Math.PI*2,{sin,cos,max,min,abs,PI,floor,hypot,atan2}=Math;
  const clamp=(v,a=0,b=1)=>max(a,min(b,v)),lerp=(a,b,t)=>a+(b-a)*t,ease=t=>{t=clamp(t);return t*t*(3-2*t);},hash=n=>{const s=sin(n*127.1+311.7)*43758.5453;return s-floor(s);};
  const back=t=>{t=clamp(t);const k=1.9;return 1+(k+1)*(t-1)**3+k*(t-1)**2;};

  // ── Trazo ──
  /** Curva por puntos. Un tercer valor 1 deja la esquina viva. */
  function path(c,pts,closed=true){
    const n=pts.length,mid=(a,b)=>[(a[0]+b[0])/2,(a[1]+b[1])/2];c.beginPath();
    if(closed){const s=mid(pts[n-1],pts[0]);c.moveTo(s[0],s[1]);for(let i=0;i<n;i++){const p=pts[i],m=mid(p,pts[(i+1)%n]);if(p[2]){c.lineTo(p[0],p[1]);c.lineTo(m[0],m[1]);}else c.quadraticCurveTo(p[0],p[1],m[0],m[1]);}c.closePath();}
    else{c.moveTo(pts[0][0],pts[0][1]);for(let i=1;i<n-1;i++){const p=pts[i],m=i===n-2?pts[n-1]:mid(p,pts[i+1]);if(p[2]){c.lineTo(p[0],p[1]);c.lineTo(m[0],m[1]);}else c.quadraticCurveTo(p[0],p[1],m[0],m[1]);}if(n===2)c.lineTo(pts[1][0],pts[1][1]);}
  }
  function shape(c,pts,fill,w=5,line=LINE){path(c,pts);if(fill){c.fillStyle=fill;c.fill();}if(w){c.strokeStyle=line;c.lineWidth=w;c.lineJoin='round';c.stroke();}}
  /** Sombra o brillo recortados dentro de una forma. */
  function inside(c,pts,draw){c.save();path(c,pts);c.clip();draw(c);c.restore();}
  function stroke(c,pts,w,color=LINE){path(c,pts,false);c.strokeStyle=color;c.lineWidth=w;c.lineCap='round';c.lineJoin='round';c.stroke();}
  function oval(c,x,y,rx,ry,fill,w=5,rot=0,line=LINE){c.beginPath();c.ellipse(x,y,max(.1,rx),max(.1,ry),rot,0,TAU);if(fill){c.fillStyle=fill;c.fill();}if(w){c.strokeStyle=line;c.lineWidth=w;c.stroke();}}
  /** Miembro de goma: del hombro a la mano pasando por el codo, con contorno, color y sombra. */
  function limb(c,a,k,b,w,fill,shade,o=5){
    c.lineCap='round';c.lineJoin='round';const go=()=>{c.beginPath();c.moveTo(a[0],a[1]);c.quadraticCurveTo(k[0],k[1],b[0],b[1]);};
    go();c.strokeStyle=LINE;c.lineWidth=w+o*2;c.stroke();go();c.strokeStyle=fill;c.lineWidth=w;c.stroke();
    if(shade){c.save();c.translate(w*.16,w*.2);go();c.strokeStyle=shade;c.lineWidth=w*.38;c.globalAlpha*=.75;c.stroke();c.restore();}
  }
  /** Codo o rodilla natural: el punto medio empujado hacia un lado. */
  function joint(a,b,bend){const x=(a[0]+b[0])/2,y=(a[1]+b[1])/2,d=hypot(b[0]-a[0],b[1]-a[1])||1;return[x-(b[1]-a[1])/d*bend,y+(b[0]-a[0])/d*bend];}
  function glow(c,x,y,r,rgb,a){if(a<=0||r<=0)return;const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,'rgba('+rgb+','+a+')');g.addColorStop(.4,'rgba('+rgb+','+a*.42+')');g.addColorStop(1,'rgba('+rgb+',0)');c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);}
  const FONT='"Arial Black","Segoe UI Black",Impact,"Trebuchet MS",sans-serif';
  /** Rótulo de tebeo: letra gorda con contorno y relieve, algo torcida letra a letra. */
  function letters(c,text,x,y,size,{fill='#fff',line=LINE,w=size*.2,drop='#0006',align='center',wobble=0,t=0,spacing=0,rot=0}={}){
    c.save();c.translate(x,y);c.rotate(rot);c.font='900 '+size+'px '+FONT;c.textAlign='left';c.textBaseline='alphabetic';c.lineJoin='round';
    const widths=[...text].map(ch=>c.measureText(ch).width+spacing),total=widths.reduce((a,b)=>a+b,0)-spacing;let at=align==='center'?-total/2:align==='right'?-total:0;
    for(const pass of [0,1,2]){let q=at;[...text].forEach((ch,i)=>{const dy=wobble?sin(t*5+i*.9)*wobble:0,r=wobble?sin(t*3+i*1.7)*.05:0;c.save();c.translate(q+widths[i]/2,dy);c.rotate(r);
      if(pass===0){if(drop){c.fillStyle=drop;c.strokeStyle=drop;c.lineWidth=w;c.strokeText(ch,-widths[i]/2+size*.05,size*.09);}}
      else if(pass===1){c.strokeStyle=line;c.lineWidth=w;c.strokeText(ch,-widths[i]/2,0);}
      else{c.fillStyle=typeof fill==='function'?fill(i):fill;c.fillText(ch,-widths[i]/2,0);}
      c.restore();q+=widths[i];});}
    c.restore();return total;
  }

  // ── Posturas ──
  // Una postura son números y puntos; `blend` mezcla dos. El motor guarda la última y va hacia la nueva.
  function blend(a,b,t){const o={};for(const k in b)o[k]=Array.isArray(b[k])?b[k].map((v,i)=>lerp(a[k]?.[i]??v,v,t)):typeof b[k]==='number'?lerp(a[k]??b[k],b[k],t):t>.4?b[k]:a[k]??b[k];return o;}

  // ═════════════ CAP ═════════════
  // Pies en (0, 0); mide unos 300. Mira a la derecha.
  const CAP={skin:'#f7b583',skinShade:'#d98458',cloth:'#7f9440',clothShade:'#56692c',helmet:'#66803a',helmetShade:'#435828',helmetLight:'#9fbd5c',boot:'#7a4526',bootShade:'#4f2a18',glove:'#3b3140',gloveShade:'#251d2b',strap:'#c79a53'};
  const REST={lean:0,drop:0,tilt:0,headX:0,headY:0,stretch:1,armA:[-52,-96],bendA:14,armB:[50,-98],bendB:-14,footA:[-28,0],footB:[28,0],hop:0,eyes:'normal',brow:0,mouth:'smile',look:[.35,0],guitar:0,gx:4,gy:-112,ga:-.42,twist:0};
  const P=(o,base=REST)=>({...base,...o});
  const PLAY=P({guitar:1,armA:[-22,-104],bendA:26,armB:[74,-150],bendB:-20,footA:[-34,0],footB:[34,0],brow:.2});
  const CAPS={
    idle:P({}),
    wary:P({brow:-.35,mouth:'flat',armA:[-46,-104],armB:[46,-112],tilt:-.03}),
    walk:P({mouth:'flat'}),
    sit:P({drop:74,footA:[52,-2],footB:[78,0],armA:[-58,-22],bendA:-10,armB:[34,-76],lean:-.12,eyes:'half',mouth:'open',brow:-.4,tilt:.12}),
    lie:P({drop:150,lean:1.35,footA:[-110,-10],footB:[-126,-4],armA:[60,-14],armB:[96,-22],eyes:'closed',mouth:'flat',tilt:.2}),
    hands:P({armA:[34,-140],bendA:30,armB:[62,-144],bendB:26,look:[.2,.8],brow:-.5,mouth:'open',tilt:.12}),
    scared:P({armA:[-66,-168],bendA:-24,armB:[70,-172],bendB:24,brow:-.9,mouth:'scream',eyes:'wide',lean:-.12,stretch:1.05}),
    point:P({armB:[118,-168],bendB:-6,brow:.3,mouth:'grin',lean:.06}),
    catch:P({armA:[-20,-226],bendA:-24,armB:[54,-238],bendB:24,look:[.1,-.9],mouth:'open',stretch:1.06}),
    play:PLAY,
    left:P({lean:-.2,tilt:-.14,headX:-10,ga:-.12,gx:-10,gy:-104,armA:[-30,-92],armB:[70,-118],footA:[-60,0],footB:[22,0],look:[-.7,.1],brow:.45,mouth:'yeah'},PLAY),
    down:P({drop:34,tilt:.16,headY:8,ga:.18,gy:-86,armA:[-26,-74],armB:[72,-66],footA:[-56,0],footB:[56,0],look:[.1,.9],brow:.55,mouth:'teeth'},PLAY),
    up:P({stretch:1.09,tilt:-.2,headY:-10,ga:-1.02,gy:-120,gx:24,armA:[2,-104],armB:[88,-222],footA:[-20,0],footB:[30,-10],look:[.2,-.95],brow:.2,mouth:'scream',hop:14},PLAY),
    right:P({lean:.22,tilt:.13,headX:12,ga:-.36,gx:18,gy:-110,armA:[2,-104],armB:[96,-150],footA:[-22,0],footB:[66,0],look:[.95,0],brow:.45,mouth:'yeah'},PLAY),
    hey:P({back:1,armB:[92,-286],bendB:-16,armA:[-22,-104],stretch:1.08,hop:16,mouth:'scream',eyes:'happy',tilt:-.08},PLAY),
    miss:P({drop:18,lean:-.08,tilt:.18,ga:.1,gy:-96,armA:[-30,-88],armB:[66,-104],eyes:'dizzy',brow:-.8,mouth:'ouch'},PLAY),
    lose:P({drop:74,lean:.3,tilt:.42,headY:10,footA:[-46,0],footB:[60,0],armA:[-20,-26],armB:[52,-22],eyes:'closed',mouth:'flat',brow:-.8}),
    cheer:P({back:1,armA:[-70,-268],bendA:-16,armB:[74,-274],bendB:16,stretch:1.07,hop:18,eyes:'happy',mouth:'grin'})
  };
  function eyes(c,p,s=1){
    const y=-216,kind=p.eyes,[lx,ly]=p.look;
    for(const [x,r] of [[8,17],[42,14]]){
      if(kind==='closed'||kind==='happy'){stroke(c,kind==='happy'?[[x-r*.8,y+6],[x,y-12],[x+r*.8,y+6]]:[[x-r*.8,y],[x,y+8],[x+r*.8,y]],6);continue;}
      const h=kind==='wide'?26:kind==='half'?12:21;oval(c,x,y,r,h,'#fff',5);
      if(kind==='dizzy'){c.strokeStyle=LINE;c.lineWidth=3.5;c.beginPath();for(let i=0;i<34;i++){const a=i*.42+s*3,q=i*.36;c.lineTo(x+cos(a)*q,y+sin(a)*q*1.3);}c.stroke();continue;}
      const small=kind==='wide'?.62:1;oval(c,x+lx*r*.42,y+ly*h*.4,7.5*small,10.5*small,LINE,0);oval(c,x+lx*r*.42+2.5,y+ly*h*.4-4,2.6*small,3.4*small,'#fff',0);
      if(kind==='half'){c.fillStyle=CAP.skinShade;c.beginPath();c.ellipse(x,y-h*.5,r+3,h*.75,0,PI,TAU);c.fill();stroke(c,[[x-r,y-3],[x,y-5],[x+r,y-3]],5);}
    }
    const b=p.brow;for(const [x,k] of [[6,1],[44,-1]])stroke(c,[[x-15,y-29+b*9*k],[x,y-34],[x+15,y-29-b*9*k]],8,'#4a2c1c');
  }
  function mouth(c,p){
    const x=32,y=-180,m=p.mouth;
    if(m==='smile')stroke(c,[[x-14,y-2],[x,y+8],[x+15,y-4]],5);
    else if(m==='flat')stroke(c,[[x-11,y+3],[x,y+1],[x+12,y+3]],5);
    else if(m==='ouch')stroke(c,[[x-15,y+5],[x-7,y-3],[x,y+6],[x+8,y-3],[x+15,y+5]],5);
    else{const [w,h]={open:[10,11],scream:[17,19],yeah:[19,13],grin:[21,12],teeth:[20,10]}[m]||[10,10],pts=m==='grin'||m==='yeah'?[[x-w,y-4],[x,y-7],[x+w,y-5],[x+w*.8,y+h*.6],[x,y+h],[x-w*.8,y+h*.6]]:[[x-w,y],[x-w*.7,y-h*.8],[x,y-h],[x+w*.7,y-h*.8],[x+w,y],[x+w*.7,y+h*.8],[x,y+h],[x-w*.7,y+h*.8]];
      shape(c,pts,'#6d1830',5);inside(c,pts,()=>{oval(c,x+2,y+h*.95,w*.7,h*.6,'#ef6b78',0);if(m!=='open'&&m!=='scream'){c.fillStyle='#fff';c.fillRect(x-w,y-h*1.1,w*2,h*.75);if(m==='teeth'){c.fillRect(x-w,y+h*.25,w*2,h);c.strokeStyle=LINE;c.lineWidth=2.5;c.beginPath();for(let k=-2;k<3;k++){c.moveTo(x+k*8,y-h);c.lineTo(x+k*8,y+h);}c.moveTo(x-w,y+1);c.lineTo(x+w,y+1);c.stroke();}}else if(m==='scream'){c.fillStyle='#fff';c.fillRect(x-w,y-h*1.1,w*2,h*.4);}});path(c,pts);c.strokeStyle=LINE;c.lineWidth=5;c.stroke();}
  }
  function hand(c,x,y,r=17,fist=0){oval(c,x,y,r,r*.94,CAP.glove,5);c.save();c.beginPath();c.ellipse(x,y,r-2,r*.94-2,0,0,TAU);c.clip();oval(c,x+r*.35,y+r*.45,r*.9,r*.7,CAP.gloveShade,0);c.restore();for(let i=0;i<3;i++)oval(c,x+r*.55+i*.6-(fist?4:0),y-r*.45+i*r*.5,r*.36,r*.3,CAP.skin,3.5);}
  function boot(c,x,y,dir=1,rot=0){c.save();c.translate(x,y);c.rotate(rot);c.scale(dir,1);const b=[[-17,-32],[15,-32],[17,-17],[40,-14],[44,-1,1],[-18,-1,1]];shape(c,b,CAP.boot,5);inside(c,b,()=>{c.fillStyle=CAP.bootShade;c.fillRect(-24,-9,80,12);c.fillStyle='#a86a3c';c.fillRect(-12,-30,8,14);});stroke(c,[[-14,-22],[0,-19],[14,-23]],3.5);c.restore();}
  /** Guitarra eléctrica roja, en rayo; (0,0) es el centro de la caja. */
  function guitar(c,s=1,tint='#e8384f'){
    c.save();c.scale(s,s);
    shape(c,[[28,-8,1],[142,-7,1],[142,7,1],[28,8,1]],'#7b4a2a',5);c.strokeStyle='#f3d59a';c.lineWidth=2;for(let k=0;k<7;k++){c.beginPath();c.moveTo(44+k*14,-6);c.lineTo(44+k*14,6);c.stroke();}
    shape(c,[[138,-12,1],[176,-18,1],[168,0,1],[176,12,1],[138,11,1]],'#2b1a35',5);for(let k=0;k<3;k++){oval(c,148+k*9,-17-k*1.3,4,4,'#ffd35c',2.5);oval(c,148+k*9,14,4,4,'#ffd35c',2.5);}
    const body=[[38,-16],[14,-30],[-34,-58],[-60,-52],[-36,-14],[-40,12],[-66,50],[-38,58],[12,30],[36,16]];shape(c,body,tint,6);
    inside(c,body,()=>{c.globalAlpha=.32;c.fillStyle='#3a0620';c.beginPath();c.moveTo(-80,70);c.lineTo(50,18);c.lineTo(50,70);c.fill();c.globalAlpha=.7;c.fillStyle='#fff';c.beginPath();c.moveTo(-50,-48);c.lineTo(8,-22);c.lineTo(4,-16);c.lineTo(-46,-40);c.fill();c.globalAlpha=1;});
    shape(c,[[-22,-15,1],[24,-13,1],[24,13,1],[-22,15,1]],'#fff7e6',4);for(const x of [-10,8]){c.fillStyle='#2b1a35';c.fillRect(x-4,-11,9,22);}oval(c,-32,14,5,5,'#ffd35c',3);oval(c,-34,-6,5,5,'#ffd35c',3);
    c.strokeStyle='#fff';c.lineWidth=1.4;for(const y of [-4,-1.4,1.4,4]){c.beginPath();c.moveTo(-18,y);c.lineTo(166,y*.8);c.stroke();}
    c.restore();
  }
  /** Dibuja a Cap. o: {x,y,s,flip,pose,t,beat(0-1),tint,strum(0-1),dark} */
  function cap(c,o){
    const p=o.pose||CAPS.idle,s=o.s||1,bob=(o.beat||0)*7,d=p.drop+bob,L=p.lean;
    c.save();c.translate(o.x,o.y);if(o.rot)c.rotate(o.rot);c.scale((o.flip?-1:1)*s*(1+(1-p.stretch)*.6+bob*.004),s*(p.stretch-bob*.003));c.translate(0,-p.hop-(o.lift||0));
    const hip=[L*-26,-92+d*.86],chest=[L*42,-166+d],head=[chest[0]+p.headX+L*30,d+p.headY];
    const shA=[chest[0]-27,chest[1]+14],shB=[chest[0]+27,chest[1]+14];
    // Mochila, detrás de todo.
    c.save();c.translate(chest[0]-34,chest[1]+34);c.rotate(L*.7);const pack=[[-26,-34],[14,-38],[18,34],[-24,38],[-34,4]];shape(c,pack,'#5f7331',5);inside(c,pack,()=>{c.fillStyle='#43542a';c.fillRect(-40,12,70,40);});stroke(c,[[-28,-4],[-8,-1],[14,-6]],4);c.restore();
    // Brazo de atrás, si no hay guitarra delante.
    const armB=()=>{limb(c,shB,joint(shB,p.armB,p.bendB),p.armB,22,CAP.cloth,CAP.clothShade);const m=joint(shB,p.armB,p.bendB);limb(c,[lerp(m[0],p.armB[0],.35),lerp(m[1],p.armB[1],.35)],[lerp(m[0],p.armB[0],.7),lerp(m[1],p.armB[1],.7)],p.armB,17,CAP.skin,CAP.skinShade);hand(c,p.armB[0],p.armB[1]);};
    const armA=()=>{const q=o.strum&&p.guitar>.5?[p.armA[0]+sin((o.t||0)*46)*5*o.strum,p.armA[1]+cos((o.t||0)*46)*13*o.strum]:p.armA,m=joint(shA,q,p.bendA);limb(c,shA,m,q,23,CAP.cloth,CAP.clothShade);limb(c,[lerp(m[0],q[0],.35),lerp(m[1],q[1],.35)],[lerp(m[0],q[0],.7),lerp(m[1],q[1],.7)],q,18,CAP.skin,CAP.skinShade);hand(c,q[0],q[1],18,1);};
    if(p.guitar<.5&&!(p.back>.5))armB();
    // Piernas y botas.
    for(const [f,k] of [[p.footA,-1],[p.footB,1]]){const h=[hip[0]+k*15,hip[1]],q=[f[0]-2,f[1]-28];limb(c,h,joint(h,q,-7*k-d*.25),q,28,k<0?CAP.clothShade:'#6d8138',k<0?null:CAP.clothShade);boot(c,f[0],f[1],1,(p.footRot||0)*k);}
    // Tronco: guerrera, cinturón y correas.
    const w=36,body=[[chest[0]-w,chest[1]+2],[chest[0],chest[1]-9],[chest[0]+w,chest[1]+2],[hip[0]+33,hip[1]-26],[hip[0]+31,hip[1]+10],[hip[0]-31,hip[1]+10],[hip[0]-33,hip[1]-26]];shape(c,body,CAP.cloth,6);
    inside(c,body,()=>{c.fillStyle=CAP.clothShade;c.beginPath();c.moveTo(chest[0]-60,hip[1]+30);c.lineTo(chest[0]-8,hip[1]-8);c.lineTo(chest[0]+60,chest[1]+30);c.lineTo(chest[0]+60,hip[1]+40);c.fill();c.fillStyle='#4a3323';c.fillRect(hip[0]-50,hip[1]-12,100,14);c.fillStyle='#f0c25a';c.fillRect(hip[0]-9,hip[1]-14,20,18);});
    stroke(c,[[chest[0]-22,chest[1]-4],[(chest[0]+hip[0])/2-20,(chest[1]+hip[1])/2],[hip[0]-20,hip[1]-12]],8,CAP.strap);stroke(c,[[chest[0]+8,chest[1]+6],[(chest[0]+hip[0])/2+8,(chest[1]+hip[1])/2],[hip[0]+7,hip[1]-14]],3.5);
    // Cabeza grande, casco y barbuquejo.
    const face=()=>{c.save();c.translate(head[0],head[1]);c.translate(6,-166);c.rotate(p.tilt+L*.5);c.translate(-6,166);
      const f=[[-40,-236],[-34,-186],[-8,-162],[34,-160],[58,-186],[62,-232]];shape(c,f,CAP.skin,6);inside(c,f,()=>{c.fillStyle=CAP.skinShade;c.beginPath();c.ellipse(-26,-176,40,34,0,0,TAU);c.fill();c.fillStyle='#f08a78';c.globalAlpha=.45;c.beginPath();c.ellipse(50,-188,11,7,0,0,TAU);c.fill();c.globalAlpha=1;});
      oval(c,-34,-206,11,15,CAP.skin,5);stroke(c,[[-37,-210],[-31,-206],[-35,-200]],3);
      eyes(c,p,o.t||0);stroke(c,[[27,-206],[35,-198],[27,-194]],4,'#a8583a');mouth(c,p);
      stroke(c,[[-38,-222],[-24,-176],[8,-160]],6,'#5a3a22');
      const h=[[-62,-232],[-58,-282],[-14,-312],[36,-308],[70,-276],[82,-236],[66,-226],[-52,-222]];shape(c,h,CAP.helmet,6.5);
      inside(c,h,()=>{c.fillStyle=CAP.helmetShade;c.beginPath();c.ellipse(-46,-236,52,60,.4,0,TAU);c.fill();c.fillRect(-80,-242,180,30);c.fillStyle=CAP.helmetLight;c.beginPath();c.ellipse(34,-290,22,9,.25,0,TAU);c.fill();c.fillStyle='#fff';c.globalAlpha=.75;c.beginPath();c.ellipse(42,-293,8,4,.25,0,TAU);c.fill();c.globalAlpha=1;});
      stroke(c,[[-62,-238],[4,-246],[82,-238]],4.5);stroke(c,[[-20,-300],[-8,-276],[-14,-250]],2.5,'#2f3f1d');stroke(c,[[20,-304],[32,-280],[34,-248]],2.5,'#2f3f1d');
      c.restore();};
    // Los brazos en alto pasan por detrás de la cabeza para no tapar la cara.
    if(p.back>.5)armB();
    face();
    if(p.guitar>.5){stroke(c,[[chest[0]-26,chest[1]+2],[chest[0]+14,chest[1]+30],[p.gx+20,p.gy]],9,'#f2e3c0');c.save();c.translate(p.gx,p.gy+d*.3);c.rotate(p.ga);guitar(c,.92);c.restore();if(!(p.back>.5))armB();}
    armA();
    if(o.tint){c.globalCompositeOperation='source-atop';}
    c.restore();
  }
  /** Ciclo de paso: devuelve una postura para la fase de la marcha. */
  function capWalk(phase,run=0){const a=phase*TAU,k=run?1.35:1,foot=q=>{const u=((q%TAU)+TAU)%TAU;return[cos(u)*40*k,-max(0,-sin(u))*26*k];};return P({footA:foot(a+PI),footB:foot(a),armA:[-30-cos(a+PI)*-34*k,-100-abs(sin(a))*8],bendA:22,armB:[28+cos(a+PI)*34*k,-102],bendB:-22,lean:.05+run*.12,hop:abs(sin(a))*7*k,tilt:sin(a*2)*.025,mouth:run?'scream':'flat',brow:run?-.7:-.1,eyes:run?'wide':'normal'});}

  // ═════════════ DJ MORTAJA ═════════════
  // Un gigante detrás de su mesa. (0,0) es el centro de la mesa a ras del escenario; asoma unos 520 de alto.
  const DJ={skin:'#7cc98f',skinShade:'#4a8f6c',skinLight:'#b5ecb0',fur:'#ff3fa4',furShade:'#b01f7e',stripe:'#ffe14d',shirt:'#1fc7c1',hair:'#9a4dff',hairShade:'#5f22b8',hairTip:'#3cf5d2'};
  const DREST={lean:0,drop:0,tilt:0,headX:0,headY:0,stretch:1,a:[-196,-150],ba:46,b:[196,-150],bb:-46,mouth:'grin',brow:0,look:[.4,0],handA:'flat',handB:'flat',hop:0};
  const D=o=>({...DREST,...o});
  const DJS={
    idle:D({}),
    left:D({lean:-.17,tilt:-.14,headX:-16,a:[-300,-300],ba:30,b:[150,-160],handA:'point',mouth:'A',look:[-.8,0],brow:.3}),
    down:D({drop:42,tilt:.14,headY:14,a:[-150,-120],b:[150,-120],ba:70,bb:-70,mouth:'O',look:[.1,.8],brow:.5}),
    up:D({stretch:1.07,headY:-16,tilt:-.08,a:[-210,-560],ba:-60,b:[214,-572],bb:60,handA:'horns',handB:'horns',mouth:'A',look:[.1,-.8]}),
    right:D({lean:.16,tilt:.14,headX:18,b:[320,-318],bb:-30,a:[-150,-160],handB:'point',mouth:'E',look:[.95,0],brow:.35}),
    stare:D({lean:.1,headX:14,headY:18,tilt:.05,a:[-130,-150],b:[178,-150],mouth:'flat',look:[.7,.7],brow:-.3}),
    talk:D({lean:.05,b:[250,-300],bb:-40,handB:'open',mouth:'A',look:[.7,.4]}),
    laugh:D({stretch:1.04,tilt:-.16,headY:-8,a:[-96,-250],ba:80,b:[226,-190],mouth:'laugh',look:[0,-.4]}),
    angry:D({drop:16,a:[-236,-190],b:[236,-190],ba:80,bb:-80,handA:'fist',handB:'fist',mouth:'teeth',brow:.9,look:[.7,.2]}),
    beaten:D({drop:58,lean:-.12,tilt:-.24,headY:20,a:[-214,-130],b:[140,-124],mouth:'wobble',brow:-.8,look:[0,.6]}),
    bow:D({drop:46,headY:40,tilt:.2,a:[-60,-240],ba:70,b:[300,-240],handB:'open',mouth:'grin',look:[.4,.9]})
  };
  function djHand(c,x,y,kind,side){
    c.save();c.translate(x,y);c.scale(side,1);const G=DJ.skin,S=DJ.skinShade,finger=(a,l,w=20)=>{c.save();c.rotate(a);limb(c,[0,0],[l*.5,-4],[l,0],w,G,S,5);oval(c,l+3,-1,6,5,'#ff7bd0',3);c.restore();};
    if(kind==='point'){finger(-.05,62);finger(.75,26);finger(1.25,24);}else if(kind==='horns'){finger(-2.05,56);finger(-1.0,52);finger(-.2,30);}else if(kind==='open'){for(const a of [-.75,-.3,.12,.55])finger(a,50,18);finger(-1.6,36,18);}else if(kind==='flat'){for(const a of [.1,.42,.74,1.05])finger(a,40,18);}
    oval(c,0,0,35,31,G,6);c.save();c.beginPath();c.ellipse(0,0,32,28,0,0,TAU);c.clip();oval(c,8,16,34,22,S,0);c.restore();
    if(kind==='fist')for(let i=0;i<4;i++)oval(c,-20+i*13,-10+abs(i-1.5)*3,10,13,G,4.5);
    oval(c,6,2,10,7,'#ffd35c',4);c.restore();
  }
  function glasses(c,t,flash=0){
    // Lo primero que se ve de él: una lente rosa y otra verde.
    stroke(c,[[-108,-14],[0,-20],[112,-12]],13);
    for(const [x,r,a,b] of [[-52,46,'#ff4fb0','#8f1a78'],[56,46,'#4dff86','#0f8a52']]){
      const lens=Array.from({length:8},(_,i)=>{const q=i/8*TAU+PI/8;return[x+cos(q)*r*1.12,sin(q)*r*1.04];});shape(c,lens,a,10);
      inside(c,lens,()=>{const g=c.createLinearGradient(x,-r,x,r);g.addColorStop(0,a);g.addColorStop(1,b);c.fillStyle=g;c.fillRect(x-r*1.3,-r*1.3,r*2.6,r*2.6);c.fillStyle='#fff';c.globalAlpha=.8;const s=((t*.16+(x>0?.1:0))%1)*r*6-r*3;c.beginPath();c.moveTo(x+s-8,-r*1.2);c.lineTo(x+s+16,-r*1.2);c.lineTo(x+s-14,r*1.2);c.lineTo(x+s-38,r*1.2);c.fill();c.globalAlpha=.9;c.beginPath();c.ellipse(x-r*.42,-r*.45,11,7,-.6,0,TAU);c.fill();c.globalAlpha=1;});
      path(c,lens);c.strokeStyle='#fff6cf';c.lineWidth=4;c.stroke();
      if(flash>0)glow(c,x,0,r*2.4,x<0?'255,110,200':'110,255,160',.9*flash);
    }
    shape(c,[[-14,-20],[16,-20],[14,0],[-12,0]],'#ffe14d',6);
  }
  /** o: {x,y,s,pose,t,beat,flash,scratch,booth,sick} */
  function dj(c,o){
    const p=o.pose||DJS.idle,t=o.t||0,s=o.s||1,beat=o.beat||0,d=p.drop+beat*14;
    c.save();c.translate(o.x,o.y);c.scale(s*(1+(1-p.stretch)*.6+beat*.012),s*(p.stretch-beat*.012));c.translate(0,-p.hop);
    const base=[0,-110],neck=[p.lean*170,-300+d],head=[neck[0]+p.headX,neck[1]-74+p.headY];
    const shA=[neck[0]-112,neck[1]+42],shB=[neck[0]+112,neck[1]+42];
    // Cresta con llamas de color.
    c.save();c.translate(head[0],head[1]);c.rotate(p.tilt+p.lean*.4);
    for(let i=0;i<6;i++){const a=-1.05+i*.38,l=112+24*sin(t*6+i*1.4)+beat*22-(abs(i-2.5)*13),x=sin(a)*62,y=-92-cos(a)*18,tip=[x+sin(a*.8)*l*.75+sin(t*3.4+i)*8,y-l],h=[[x-27,y+34],[x-22,y-l*.4],tip,[x+24,y-l*.34],[x+27,y+34]];shape(c,h,DJ.hair,6);inside(c,h,()=>{c.fillStyle=DJ.hairTip;c.beginPath();c.ellipse(tip[0],tip[1],40,52,0,0,TAU);c.fill();c.fillStyle=DJ.hairShade;c.fillRect(x+4,y-l*.35,40,l);});}
    c.restore();
    // Tronco: costillas al aire y camisa turquesa abierta.
    const torso=[[neck[0]-118,neck[1]+34],[neck[0],neck[1]+2],[neck[0]+118,neck[1]+34],[118,-120],[126,-60],[-126,-60],[-118,-120]];shape(c,torso,DJ.shirt,7);
    inside(c,torso,()=>{const m=(neck[0])/2;c.fillStyle=DJ.skin;c.beginPath();c.moveTo(neck[0]-46,neck[1]);c.lineTo(neck[0]+46,neck[1]);c.lineTo(m*.4+30,-60);c.lineTo(m*.4-30,-60);c.fill();c.fillStyle=DJ.skinShade;c.fillRect(-40,neck[1]+150,90,140);for(let i=0;i<4;i++){const y=neck[1]+62+i*25;stroke(c,[[neck[0]*.8-36+i*3,y],[neck[0]*.8,y+11],[neck[0]*.8+36-i*3,y]],8,'#eaffd8');}c.globalAlpha=.3;c.fillStyle='#07304a';c.beginPath();c.ellipse(150,-120,110,180,0,0,TAU);c.fill();c.globalAlpha=1;});
    // Abrigo de pelo rosa con rayas: dos solapas enormes.
    for(const k of [-1,1]){const x=neck[0]+k*98,fur=[];const edge=[[x-k*46,neck[1]+18],[x+k*22,neck[1]+14],[x+k*62,neck[1]+58],[x+k*58,neck[1]+140],[k*150,-96],[k*140,-58],[k*62,-58],[x-k*40,neck[1]+150],[x-k*58,neck[1]+74]];
      for(let i=0;i<edge.length;i++){const a=edge[i],b=edge[(i+1)%edge.length];for(let j=0;j<4;j++){const u=j/4,q=j%2?9+3*sin(t*5+i+j):-3,nx=b[1]-a[1],ny=a[0]-b[0],n=hypot(nx,ny)||1;fur.push([lerp(a[0],b[0],u)+nx/n*q*k,lerp(a[1],b[1],u)+ny/n*q*k]);}}
      shape(c,fur,DJ.fur,7);inside(c,fur,()=>{c.fillStyle=DJ.stripe;for(let i=0;i<6;i++){const y=neck[1]+26+i*44;c.beginPath();c.moveTo(x-90,y);c.quadraticCurveTo(x,y+24*k,x+90,y-8);c.lineTo(x+90,y+7);c.quadraticCurveTo(x,y+42*k,x-90,y+14);c.fill();}c.globalAlpha=.35;c.fillStyle=DJ.furShade;c.fillRect(x-(k>0?-10:110),neck[1]+90,120,300);c.globalAlpha=1;});path(c,fur);c.strokeStyle=LINE;c.lineWidth=7;c.stroke();}
    // Cadena con un disco de vinilo.
    stroke(c,[[neck[0]-56,neck[1]+18],[neck[0],neck[1]+112],[neck[0]+56,neck[1]+18]],12);stroke(c,[[neck[0]-56,neck[1]+18],[neck[0],neck[1]+112],[neck[0]+56,neck[1]+18]],6,'#ffd35c');
    c.save();c.translate(neck[0]+sin(t*2.6)*5,neck[1]+92);c.rotate(t*2.2);oval(c,0,0,31,31,'#22162e',6);c.strokeStyle='#5a4a70';c.lineWidth=1.8;for(const r of [24,19])oval(c,0,0,r,r,null,1.8,0,'#5a4a70');oval(c,0,0,12,12,'#ff4fb0',3);c.fillStyle='#fff';c.fillRect(-3,-10,6,6);c.restore();
    // Brazos por detrás de la mesa.
    const arm=(sh,q,bend,kind,side)=>{const m=joint(sh,q,bend);limb(c,sh,m,q,54,DJ.fur,DJ.furShade,7);c.lineCap='round';for(let i=1;i<4;i++){const u=i/5,x=(1-u)**2*sh[0]+2*u*(1-u)*m[0]+u*u*q[0],y=(1-u)**2*sh[1]+2*u*(1-u)*m[1]+u*u*q[1];oval(c,x,y,24,7,DJ.stripe,0,atan2(q[1]-sh[1],q[0]-sh[0])+PI/2);}const e=[lerp(m[0],q[0],.55),lerp(m[1],q[1],.55)];limb(c,e,[lerp(e[0],q[0],.5),lerp(e[1],q[1],.5)],q,34,DJ.skin,DJ.skinShade,6);for(let i=0;i<9;i++){const a=i/9*TAU;oval(c,e[0]+cos(a)*27,e[1]+sin(a)*27,11,11,DJ.fur,4);}oval(c,e[0],e[1],25,25,DJ.fur,0);djHand(c,q[0],q[1],kind,side);};
    const table=o.booth!==false,resting=q=>q[1]>-190;
    if(!resting(p.a)||!table)arm(shA,p.a,p.ba,p.handA,-1);if(!resting(p.b)||!table)arm(shB,p.b,p.bb,p.handB,1);
    // Cabeza: mandíbula cuadrada, puntos de sutura, cascos y gafas.
    c.save();c.translate(head[0],head[1]);c.rotate(p.tilt+p.lean*.4);
    limb(c,[0,60],[-4,90],[-p.headX*.5,118-p.headY],66,DJ.skinShade,null,6);
    const jaw=p.mouth==='laugh'?16:/[AEO]/.test(p.mouth)?9:0,skull=[[-98,-62],[-60,-112],[0,-120],[62,-112],[100,-60],[104,16],[92,74+jaw],[44,104+jaw],[-46,104+jaw],[-92,72+jaw],[-104,14]];
    stroke(c,[[-112,-40],[-66,-142],[0,-156],[66,-142],[112,-40]],22);stroke(c,[[-112,-40],[-66,-142],[0,-156],[66,-142],[112,-40]],11,'#ffe14d');
    shape(c,skull,DJ.skin,8);inside(c,skull,()=>{c.fillStyle=DJ.skinShade;c.beginPath();c.ellipse(70,60,90,90,0,0,TAU);c.fill();c.fillStyle=DJ.skin;c.beginPath();c.ellipse(-14,20,96,96,0,0,TAU);c.fill();c.fillStyle=DJ.skinLight;c.globalAlpha=.6;c.beginPath();c.ellipse(-46,-86,40,15,-.3,0,TAU);c.fill();c.globalAlpha=1;c.fillStyle='#4a8f6c';for(const [x,y,r] of [[70,-78,8],[82,-62,5],[-84,44,7]]){c.beginPath();c.arc(x,y,r,0,TAU);c.fill();}});
    stroke(c,[[44,-116],[52,-92],[40,-70]],5);for(let i=0;i<3;i++)stroke(c,[[36+i*2,-108+i*15],[60-i*2,-104+i*15]],4);
    const mouthAt=[4,58+jaw*.4],wide=52,m=p.mouth;
    if(m==='flat')stroke(c,[[-34,60],[4,57],[40,62]],8);else if(m==='wobble')stroke(c,[[-38,64],[-18,52],[2,66],[22,53],[42,65]],8);
    else{const h={grin:19,teeth:20,A:30,E:21,O:27,laugh:38}[m]||20,w={O:26,A:44}[m]||wide,pts=m==='O'?Array.from({length:8},(_,i)=>[mouthAt[0]+cos(i/8*TAU)*w*1.1,mouthAt[1]+sin(i/8*TAU)*h*1.1]):[[mouthAt[0]-w,mouthAt[1]-h*.55],[mouthAt[0],mouthAt[1]-h*.75],[mouthAt[0]+w,mouthAt[1]-h*.55],[mouthAt[0]+w*.86,mouthAt[1]+h*.55],[mouthAt[0],mouthAt[1]+h],[mouthAt[0]-w*.86,mouthAt[1]+h*.55]];
      shape(c,pts,'#4a1038',7);inside(c,pts,()=>{if(m!=='teeth'&&m!=='grin')oval(c,mouthAt[0]+6,mouthAt[1]+h*.95,w*.62,h*.6,'#ff6fae',0);c.fillStyle='#fffbe0';const n=6,tw=w*2/n;for(let i=0;i<n;i++){if(i===4)continue;const x=mouthAt[0]-w+i*tw;c.fillRect(x+2,mouthAt[1]-h*1.2,tw-3,h*(m==='grin'||m==='teeth'?1.18:.72)+(i%2)*4);if(m==='grin'||m==='teeth')c.fillRect(x+6,mouthAt[1]+h*.12,tw-4,h);}c.fillStyle='#ffd35c';c.fillRect(mouthAt[0]-w+4*tw+2,mouthAt[1]-h*1.2,tw-3,h*(m==='grin'||m==='teeth'?1.18:.72));});path(c,pts);c.strokeStyle=LINE;c.lineWidth=7;c.stroke();}
    stroke(c,[[-8,16],[4,30],[18,18]],6,'#3f7a5c');
    c.save();c.translate(2,-26);glasses(c,t,o.flash||0);c.restore();
    const br=p.brow;for(const [x,k] of [[-54,1],[58,-1]])stroke(c,[[x-34,-92+br*15*k],[x,-99],[x+34,-92-br*15*k]],14,DJ.hairShade);
    for(const k of [-1,1]){oval(c,k*112,-14,25,38,'#22162e',7);oval(c,k*118,-14,14+beat*4,24+beat*5,'#ff4fb0',5);oval(c,k*119,-14,6,11,'#ffe14d',0);}
    c.restore();
    if(table){booth(c,t,beat,o.scratch||0);if(resting(p.a))arm([shA[0]*.92,shA[1]+20],p.a,p.ba,p.handA,-1);if(resting(p.b))arm([shB[0]*.92,shB[1]+20],p.b,p.bb,p.handB,1);}
    c.restore();
  }
  /** La mesa: dos ataúdes en cuña con platos, luces y altavoces que empujan. */
  function booth(c,t,beat,scratch){
    const front=[[-216,-128,1],[216,-128,1],[186,0,1],[-186,0,1]];shape(c,front,'#5a2f86',8);
    inside(c,front,()=>{c.fillStyle='#3d1c62';c.fillRect(-230,-40,460,50);for(let i=0;i<9;i++){c.strokeStyle='#7a48ac';c.lineWidth=3;c.beginPath();c.moveTo(-216+i*54,-128);c.lineTo(-190+i*47,0);c.stroke();}});
    for(const k of [-1,1]){oval(c,k*116,-62,47+beat*4,47+beat*4,'#22162e',7);oval(c,k*116,-62,32+beat*7,32+beat*7,'#3b2a52',5);oval(c,k*116,-62,13+beat*3,13+beat*3,'#ff4fb0',5);}
    letters(c,'M',0,-34,66,{fill:'#4dff86',w:14,drop:null});
    shape(c,[[-236,-158,1],[236,-158,1],[222,-122,1],[-222,-122,1]],'#8a4fc0',8);
    for(let i=0;i<11;i++){const on=(floor(t*7)+i)%3===0||beat>.6;c.fillStyle=on?['#ffe14d','#4dff86','#ff4fb0','#3cd5ff'][i%4]:'#4a2a70';c.beginPath();c.arc(-200+i*40,-139,7,0,TAU);c.fill();}
    for(const k of [-1,1]){c.save();c.translate(k*128,-160);c.scale(1,.34);c.rotate(k>0?t*3.2+scratch*sin(t*38)*1.4:t*3.2);oval(c,0,0,70,70,'#22162e',8);for(const r of [58,48,38])oval(c,0,0,r,r,null,2.5,0,'#57466e');oval(c,0,0,24,24,k<0?'#ff4fb0':'#4dff86',5);c.fillStyle='#fff';c.fillRect(-4,-20,8,14);c.restore();}
    for(let i=0;i<4;i++){const x=-36+i*24;c.strokeStyle=LINE;c.lineWidth=4;c.beginPath();c.moveTo(x,-168);c.lineTo(x,-150);c.stroke();c.fillStyle=['#ffe14d','#3cd5ff'][i%2];c.fillRect(x-7,-164+7*sin(t*4+i*2),14,8);}
  }

  // ═════════════ VECINOS ═════════════
  const SKINS=[['#8ecf86','#5c9a66'],['#9bbfd6','#648aa8'],['#b9c96f','#86953f'],['#c3a6d8','#8c6fae'],['#7fc9b4','#4d9482'],['#d6c3a0','#a48c64']];
  const CLOTHES=['#d94f4f','#3f7fd9','#e0a030','#8a4fc0','#2fa58a','#e06aa8','#5b6474','#c96b2e'],HATS=['none','bowler','bun','cap','mohawk','curls','bald','top','bow','flower'];
  /** Vecino según su semilla. o: {x,y,s,seed,t,beat,act:'idle|walk|dance|talk|cheer|carry',flip,dark} */
  function zombie(c,o){
    const n=o.seed||0,t=(o.t||0)+hash(n)*9,[skin,shade]=o.skin||SKINS[floor(hash(n+1)*SKINS.length)],cloth=o.cloth||CLOTHES[floor(hash(n+2)*CLOTHES.length)],hat=o.hat||HATS[floor(hash(n+3)*HATS.length)],fat=.8+hash(n+4)*.6,tall=.82+hash(n+5)*.4,dress=hash(n+6)>.62,act=o.act||'idle',beat=o.beat||0;
    const dance=act==='dance'||act==='cheer',ph=dance?(o.time??t)*PI*(o.rate||2.1)+hash(n+7)*(n%3?0:PI):t*5,sway=dance?sin(ph)*.13:act==='walk'?sin(ph)*.05:sin(t*1.4)*.03,hop=dance?abs(sin(ph))*20:act==='walk'?abs(sin(ph))*6:0,dip=dance?(1-abs(sin(ph)))*10:0;
    c.save();c.translate(o.x,o.y);c.scale((o.flip?-1:1)*(o.s||1),o.s||1);c.translate(0,-hop);if(o.dark)c.filter='brightness('+o.dark+')';
    const hipY=-78*tall+dip,topY=hipY-74*tall,lean=sway*90;
    for(const k of [-1,1]){const step=act==='walk'?cos(ph+(k>0?0:PI))*26:dance?k*(4+sin(ph)*8):0,up=act==='walk'?max(0,-sin(ph+(k>0?0:PI)))*14:0,h=[k*14*fat,hipY],f=[k*17*fat+step,hop-up-8];limb(c,h,joint(h,f,-5*k),f,17,dress?skin:'#4b4256',dress?shade:'#2f2838',4.5);const b=[[f[0]-11,f[1]-6],[f[0]+7,f[1]-8],[f[0]+25,f[1]+2],[f[0]+25,f[1]+8,1],[f[0]-12,f[1]+8,1]];shape(c,b,'#3a2c3c',4.5);}
    const body=dress?[[lean-26*fat,topY+4],[lean,topY-5],[lean+26*fat,topY+4],[34*fat,hipY-6],[48*fat,hipY+32],[0,hipY+40],[-48*fat,hipY+32],[-34*fat,hipY-6]]:[[lean-32*fat,topY+4],[lean,topY-5],[lean+32*fat,topY+4],[35*fat,hipY-22],[29*fat,hipY+12],[-29*fat,hipY+12],[-35*fat,hipY-22]];
    const arm=k=>{const sh=[lean+k*29*fat,topY+16];let q;if(act==='cheer'||dance&&n%2)q=[lean+k*(46+sin(ph+k)*16),topY-58-cos(ph)*18];else if(dance)q=[lean+k*(62*fat+8),topY+30+sin(ph+k*1.4)*30];else if(act==='carry')q=[lean+k*34,topY-52];else if(act==='talk'&&k>0)q=[lean+58,topY+18+sin(t*7)*10];else if(act==='walk')q=[lean+k*20+30,topY+34+sin(ph+k)*8];else q=[lean+k*(37*fat+5),hipY-4+sin(t*1.6+k)*3];limb(c,sh,joint(sh,q,k*-16),q,15,cloth,'#0003',4.5);oval(c,q[0],q[1],10,10,skin,4.5);};
    arm(-1);shape(c,body,cloth,5.5);
    inside(c,body,()=>{c.fillStyle='#0000002e';c.beginPath();c.ellipse(lean+34*fat,hipY-6,40*fat,70,0,0,TAU);c.fill();const m=floor(hash(n+8)*5);c.fillStyle='#ffffff55';if(m===0)for(let i=0;i<5;i++)c.fillRect(-70,topY+12+i*20,140,8);else if(m===1)for(let i=0;i<14;i++){c.beginPath();c.arc(-50+(i*29)%100,topY+14+(i*37)%90,5,0,TAU);c.fill();}else if(m===2){c.fillStyle='#fff';c.beginPath();c.moveTo(lean-10,topY);c.lineTo(lean+10,topY);c.lineTo(lean,topY+44);c.fill();c.fillStyle='#c0304a';c.beginPath();c.moveTo(lean-5,topY+4);c.lineTo(lean+5,topY+4);c.lineTo(lean+7,topY+36);c.lineTo(lean,topY+46);c.lineTo(lean-7,topY+36);c.fill();}else if(m===3){c.fillStyle=skin;c.fillRect(-14,hipY-30,22,18);c.fillStyle=shade;for(let i=0;i<3;i++)c.fillRect(-12,hipY-28+i*6,18,3);}
      if(n%4===1){shape(c,[[-23*fat,hipY-34],[23*fat,hipY-34],[27*fat,hipY+4],[18*fat,hipY+30],[-18*fat,hipY+30],[-27*fat,hipY+4]],'#f3efe0',4);stroke(c,[[-23*fat,hipY-30],[-46*fat,hipY-36]],4);stroke(c,[[23*fat,hipY-30],[46*fat,hipY-36]],4);c.fillStyle='#0002';c.fillRect(-9,hipY-14,18,12);}});
    arm(1);
    const hy=topY-40,hx=lean*1.5+(act==='walk'?4:0),r=36+hash(n+9)*8;c.save();c.translate(hx,hy);c.rotate(sway*1.3+(act==='walk'?.08:0));
    const jaw=(act==='talk'?abs(sin(t*11))*10:dance?beat*8:2),skull=[[-r,-10],[-r*.8,-r*.86],[0,-r*1.08],[r*.84,-r*.84],[r*1.04,-6],[r*.86,r*.6+jaw],[r*.2,r*.94+jaw],[-r*.55,r*.74+jaw],[-r*.95,r*.3]];
    if(hat==='curls')for(let i=0;i<9;i++)oval(c,cos(-2.9+i*.36)*r*1.05,-8+sin(-2.9+i*.36)*r*1.1,15,15,['#5a2f86','#c94f2e','#2b2233'][n%3],5);
    if(hat==='bun'){oval(c,-4,-r*1.35,17,16,'#4b2a1c',5);}
    shape(c,skull,skin,5.5);inside(c,skull,()=>{c.fillStyle=shade;c.beginPath();c.ellipse(-r*.5,r*.55,r*.9,r*.7,0,0,TAU);c.fill();});
    const wink=hash(floor(t*.7)+n)>.9&&(t*.7)%1<.12;
    for(const [x,q] of [[4,12],[r*.68,n%3?10:7]]){if(wink){stroke(c,[[x-q,-8],[x,-4],[x+q,-8]],4);continue;}oval(c,x,-9,q,q*1.15,'#fffbd6',4.5);const look=o.look??.35;oval(c,x+look*q*.5,-8,3.6,4.8,LINE,0);}
    stroke(c,[[-6,-26],[6,-28],[16,-24]],5,shade);const mp=[[2,r*.36],[r*.42,r*.3],[r*.82,r*.34],[r*.72,r*.5+jaw],[r*.4,r*.56+jaw],[6,r*.5+jaw]];shape(c,mp,'#4a1838',4);inside(c,mp,()=>{c.fillStyle='#fffbe0';c.fillRect(8,r*.26,7,9);c.fillRect(r*.6,r*.26,8,8);});
    stroke(c,[[-r*.7,-r*.4],[-r*.5,-r*.1],[-r*.62,r*.14]],3.5);for(let i=0;i<3;i++)stroke(c,[[-r*.74+i*2,-r*.3+i*r*.17],[-r*.42,-r*.26+i*r*.17]],3);
    if(hat==='bowler'||hat==='top'){const h=hat==='top'?46:27;shape(c,[[-25,-r*.88,1],[-24,-r*.9-h,hat==='top'?1:0],[24,-r*.9-h,hat==='top'?1:0],[25,-r*.88,1]],'#2f2640',5);shape(c,[[-40,-r*.94],[40,-r*.94],[42,-r*.8],[-42,-r*.8]],'#2f2640',5);c.fillStyle='#d94f4f';c.fillRect(-23,-r*.9-10,46,7);}
    else if(hat==='cap'){shape(c,[[-34,-r*.62],[-26,-r*1.18],[22,-r*1.2],[36,-r*.66]],CLOTHES[(n+3)%8],5);shape(c,[[24,-r*.74],[62,-r*.62],[58,-r*.52],[24,-r*.6]],CLOTHES[(n+3)%8],5);}
    else if(hat==='mohawk')for(let i=0;i<5;i++)shape(c,[[-26+i*12,-r*.86],[-24+i*13,-r*1.55-(i%2)*8],[-12+i*12,-r*.9]],['#4dff86','#ff4fb0','#3cd5ff'][n%3],5);
    else if(hat==='bun'||hat==='bow'){shape(c,[[-r*.98,-6],[-r*.8,-r*.98],[2,-r*1.2],[r*.8,-r*.98],[r*.7,-r*.5],[0,-r*.72],[-r*.72,-r*.4]],hat==='bun'?'#4b2a1c':'#c94f2e',5);if(hat==='bow'){shape(c,[[-6,-r*1.18],[-36,-r*1.44],[-34,-r*.92]],'#ff6fae',4.5);shape(c,[[-6,-r*1.18],[24,-r*1.44],[22,-r*.92]],'#ff6fae',4.5);oval(c,-6,-r*1.18,7,7,'#ff6fae',4);}}
    else if(hat==='flower'){for(let i=0;i<6;i++)oval(c,-18+cos(i*1.05)*12,-r*1.02+sin(i*1.05)*12,8,8,'#fff',3.5);oval(c,-18,-r*1.02,7,7,'#ffd35c',3.5);}
    c.restore();c.restore();
  }

  const api={LINE,FONT,path,shape,inside,stroke,oval,limb,joint,glow,letters,blend,clamp,lerp,ease,back,hash,CAPS,REST,cap,capWalk,guitar,hand,CAP,DJS,DJ,dj,booth,glasses,zombie};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.VeladaDibujo=api;
})(typeof window!=='undefined'?window:globalThis);
