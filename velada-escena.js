(function(root){
  'use strict';
  // Lo que se juega en La Velada: el paseo por el pueblo y el duelo. El motor pinta la escena en 3D;
  // un segundo lienzo, encima, lleva las púas, los avisos y la barra del público. Las reglas viven en velada-batalla.js.
  const node=typeof module!=='undefined'&&module.exports,M=node?require('./velada-motor.js'):root.VeladaMotor,A=node?require('./velada-actores.js'):root.VeladaActores,R=node?require('./velada-reparto.js'):root.VeladaReparto,L=node?require('./velada-mundo.js'):root.VeladaMundo,K=node?require('./velada-cine.js'):root.VeladaCine,B=node?require('./velada-batalla.js'):root.VeladaBatalla;
  const {X}=M,{clamp,lerp,ease,blend}=A,{CAP,PLAY,DJ,FOLK:ACT}=R,{sin,cos,abs,min,max,floor,round,PI,pow}=Math,TAU=PI*2,put=X.place,hash=L.hash;
  const W=1280,H=720,FONT='"Arial Black","Segoe UI Black",Impact,"Trebuchet MS",sans-serif',INK='#1d1029';

  // ═════════════ El pueblo: una sola calle, de la fuente al club ═════════════
  const LEFT=L.STREET.left-2,RIGHT=L.STREET.right,DOOR=L.STREET.club+.5,START=L.STREET.plaza-3.2,LANE=.75;
  const FOLK=[
    {id:'enterrador',x:-4.3,z:-1.1,name:'JACINTO · ENTERRADOR EN PARO',say:['Mal negocio el mío. Aquí nadie se queda quieto.','Te oí caer. Buen golpe. Nota: siete.','¿El club? Todo recto, hacia la derecha. No hay más calle.']},
    {id:'nina',x:-1.3,z:-.9,name:'PEPA Y SU CORREA',say:['Mi perro se fue hacia las tiendas. Queda la correa. También ladra.','¿Tú también te caíste del cielo? Los martes caen zapatos.','Mi hermano está en el club. Baila tan mal que lo dejan pasar gratis.']},
    {id:'panadera',x:1.55,z:-1.7,name:'DOÑA MIGA · PANADERA',say:['¿Pan? Es de ayer. De ayer de hace noventa años.','Tienes las mejillas rojas. ¿Es una enfermedad o eres así?','Si hueles a tostado, no soy yo. Es el sombrerero otra vez.']},
    {id:'florista',x:5.5,z:-1.1,name:'ROSA SECA · FLORES',say:['Las riego con té frío. Crecen con ojeras.','Llévate una. Muerde poco.','Se oye el bajo desde aquí. A las margaritas les da por menear la cabeza.']},
    {id:'sombrerero',x:7.5,z:-1.5,name:'DON COPETE · SOMBRERERO',say:['Sigue la calle hacia la derecha. La puerta que retumba es la del club.','Vendo sombreros para cabezas que van y vienen.','¿Te lo quitas un momento? El casco. No la cabeza.']},
    {id:'cartero',x:9.8,z:-.6,walk:[9.2,10.5],name:'UN CARTERO PERDIDO',say:['Traigo una carta para «quien caiga». ¿Eres tú? Está en blanco.','Llevo perdido desde otoño. Y eso que la calle es una sola.']},
    {id:'musica',x:13.2,z:-1.7,name:'TÍA CLAVIJA · CUERDAS Y PÚAS',say:['En La Velada mandan las flechas: tocas cuando llegan a su hueco, ni antes ni después.','El DJ ganó la mesa jugando a las cartas. Jugaba con las mías.','Si nunca has tocado, tranquilo: la primera canción se la sabe enseñar.']},
    {id:'relojero',x:16.2,z:-1.6,name:'MAESTRO TIC · RELOJERO',say:['Aquí siempre son las doce y pico. El pico lo pongo yo.','El tiempo no pasa: hace cola.','El único que abre la salida es el de las gafas de colores. Aquí al lado.']},
    {id:'cola',x:23,z:-1.1,act:'baila',name:'LA COLA DEL CLUB',say:['¡Date prisa! Va a pinchar la de las guitarras.','¿Vivo? Je. Al DJ le va a encantar.','No hace falta entrada. Hace falta ritmo.']}
  ];
  const SPOTS=[
    {id:'fuente',x:L.STREET.plaza+.4,y:2.3,z:-.9,r:.8,label:'Mirar',name:'LA FUENTE',say:['Tiras una moneda. La fuente te la devuelve.','El agua sabe a verbena. Mejor no preguntar.']},
    {id:'cartel',x:17.8,y:3.75,z:-2.4,r:.6,label:'Leer',name:'CARTEL',say:['«LA VELADA. Esta noche: DJ MORTAJA. Mañana: DJ MORTAJA. Ayer: también.»']}
  ];
  const DOG=11.7;
  function town(memory={}){
    const bags=new Map(),x=clamp(memory.x??START,LEFT,RIGHT);
    return{x,vx:0,facing:1,ry:1.1,u:0,gait:0,cam:x,close:0,t:0,people:FOLK.map((f,i)=>({...f,seed:i*2.3,dir:1,ry:0,u:0})),speech:null,events:[],dog:{x:DOG,vx:0,ry:-1,state:memory.dog||'lost',run:0},
      line(who,list){let bag=bags.get(who);if(!bag?.length){bag=list.map((text,i)=>({text,i})).sort(()=>Math.random()-.5);const last=bags.get(who+':last');if(bag.length>1&&bag[0].text===last)bag.push(bag.shift());bags.set(who,bag);}const text=bag.shift().text;bags.set(who+':last',text);return text;}};
  }
  function target(s){
    const list=[{kind:'door',x:DOOR,y:3,z:-2.8,r:.95,label:'Entrar'},...s.people.map(p=>({kind:'person',x:p.x,y:p.id==='nina'?1.75:2.12,z:p.z,r:.95,label:'Hablar',person:p})),...SPOTS.map(p=>({kind:'spot',...p}))];if(s.dog.state==='lost')list.push({kind:'dog',x:s.dog.x,y:-.3,z:1.1,r:.9,label:'Acariciar'});
    return list.filter(q=>abs(q.x-s.x)<q.r).sort((a,b)=>abs(a.x-s.x)-abs(b.x-s.x))[0]||null;
  }
  const turnTo=(a,b,k)=>{let d=((b-a+PI)%TAU+TAU)%TAU-PI;return a+d*k;};
  function stepTown(s,dt,input){
    s.t+=dt;const talk=s.speech,dir=talk?0:(input.right?1:0)-(input.left?1:0),goal=dir*(input.run?4.7:2.9);s.vx+=(goal-s.vx)*min(1,dt*10);if(abs(s.vx)<.05)s.vx=0;s.x=clamp(s.x+s.vx*dt,LEFT,RIGHT);if(dir)s.facing=dir;
    const v=abs(s.vx),before=floor(s.u*2);s.u+=v*dt/A.stride(max(.6,v));if(v>.4&&floor(s.u*2)!==before)s.events.push('step');s.gait+=((v>.25?1:0)-s.gait)*min(1,dt*(dir?14:9));
    const who=talk?.person,face=who?Math.atan2(who.x-s.x,who.z-LANE):s.facing*lerp(.95,PI/2,s.gait);s.ry=turnTo(s.ry,face,min(1,dt*9));
    s.close+=((who?1:0)-s.close)*min(1,dt*4);s.cam+=(clamp(s.x+(who?0:s.facing*.9),-3.4,22)-s.cam)*min(1,dt*3.2);
    for(const p of s.people){const near=who===p||!who&&abs(p.x-s.x)<1.7;if(p.walk&&!near&&who!==p){p.x+=p.dir*.55*dt;p.u+=.55*dt/A.stride(.55);if(p.x>p.walk[1])p.dir=-1;if(p.x<p.walk[0])p.dir=1;p.moving=true;p.ry=turnTo(p.ry,p.dir*PI/2,min(1,dt*5));}else{p.moving=false;p.ry=turnTo(p.ry,near?clamp(Math.atan2(s.x-p.x,LANE-p.z),-.9,.9):sin(p.seed)*.35,min(1,dt*5));}}
    const d=s.dog;if(d.state==='home'){d.x=FOLK[1].x+.75;d.run=0;d.ry=-.5;}else{const q=d.state==='follow'?s.x-s.facing*1.05:d.x,gap=q-d.x;const vd=abs(gap)>.12?clamp(gap*3.5,-5.2,5.2):0;d.x+=vd*dt;d.run+=((abs(vd)>.4?min(1,abs(vd)/2.5):0)-d.run)*min(1,dt*10);d.ry=turnTo(d.ry,abs(vd)>.3?Math.sign(vd)*PI/2:s.x>d.x?.9:-.9,min(1,dt*9));}
  }
  function viewTown(C,s){
    const t=s.t,beat=K.pulse(t,128),k=ease(s.close),who=s.speech?.person||s.lastTalk||null;if(s.speech?.person)s.lastTalk=s.speech.person;const mid=who?(s.x+who.x)/2:s.cam,list=[],r=C.rigs;
    const v=abs(s.vx),pose=s.gait>.02?blend(CAP.calma(r.cap,t),A.walk(r.cap,s.u,max(.6,v)),s.gait):CAP.calma(r.cap,t);
    list.push(C.cap(put(s.x,0,LANE,s.ry),pose,{hands:v>3.4?['puno','puno']:['floja','floja']}));
    for(const p of s.people){if(abs(p.x-s.cam)>7.5)continue;const g=r[p.id],talk=s.speech?.person===p;const q=p.moving?A.walk(g,p.u,.55,{lean:.12}):talk?ACT.habla(g,t,p.seed):p.act?ACT[p.act](g,t,p.seed,beat):ACT.quieto(g,t,p.seed);list.push(C.folk(p.id,put(p.x,0,p.z,p.ry),p.moving?{...q,chest:[.2,0,0],head:[-.2,0,0]}:q,{far:k<.05}));}
    const d=s.dog;if(abs(d.x-s.cam)<7.5)list.push(C.dog(put(d.x,0,d.state==='home'?-.6:LANE-.5,d.ry),t,{run:d.run,happy:d.state!=='lost',sniff:d.state==='lost'&&sin(t*.7)>.2}));
    // De paseo, la calle entera; al hablar, la cámara se acerca a los dos.
    const side=who&&who.x<s.x?-1:1,by=ease(clamp(1-(abs(s.cam-DOOR)-1.5)/4)),eye=[lerp(s.cam,s.x+side*2.35,k),lerp(1.95,1.62,k),lerp(6.9+by*2,3.1,k)],at=[lerp(s.cam+.15,mid,k),lerp(1.78+by*.95,1.62,k),lerp(-1.5,who?(LANE+who.z)/2:-.7,k)];
    return{world:'town',o:{at:s.cam,beat},cam:K.lens(eye,at,lerp(.82,.76,k),t,{hand:.5}),list,grade:{vignette:.6}};
  }

  // ═════════════ Lienzo de encima ═════════════
  function letters(c,text,x,y,size,o={}){c.font='900 '+size+'px '+FONT;c.textAlign=o.align||'center';c.textBaseline='middle';c.lineJoin='round';c.lineWidth=o.w??size*.24;c.strokeStyle=o.line||INK;c.strokeText(text,x,y);c.fillStyle=o.fill||'#fff';c.fillText(text,x,y);}
  function plate(c,x,y,w,h,fill,r=12,line=5){c.beginPath();c.roundRect(x,y,w,h,r);c.fillStyle=fill;c.fill();c.lineWidth=line;c.strokeStyle=INK;c.stroke();}
  function screen(cam,p){const v=X.mul(cam.proj,cam.view),q=[0,1,2,3].map(r=>v[r]*p[0]+v[4+r]*p[1]+v[8+r]*p[2]+v[12+r]);return[(q[0]/q[3]*.5+.5)*W,(.5-q[1]/q[3]*.5)*H];}
  function overTown(c,s,cam,o={}){
    const q=o.target;if(s.speech||o.quiet)return;
    if(q&&cam){const p=screen(cam,[q.x,q.y,q.z]),x=clamp(p[0],90,W-90),y=clamp(p[1],60,H-120)+sin(s.t*4)*4;c.font='900 22px '+FONT;const w=c.measureText(q.label).width,all=w+(o.touch?36:72);plate(c,x-all/2,y-26,all,50,'#fff8e6',14);if(!o.touch){plate(c,x-all/2+9,y-17,34,32,'#ffe14d',7,4);c.fillStyle=INK;c.textAlign='center';c.textBaseline='middle';c.fillText('W',x-all/2+26,y+1);}c.fillStyle=INK;c.textAlign='left';c.textBaseline='middle';c.fillText(q.label,x-all/2+(o.touch?18:54),y+1);}
    // Adónde ir, siempre a la vista mientras el club no lo esté.
    if(s.x<DOOR-3.4&&!q){const text='El club, hacia la derecha  →';c.font='900 22px '+FONT;c.globalAlpha=.94;const w=c.measureText(text).width+44;plate(c,W-w-26,H/2-28,w,54,'#ff4fb0',14);c.fillStyle='#fff';c.textAlign='left';c.textBaseline='middle';c.fillText(text,W-w-4+sin(s.t*4)*2,H/2);c.globalAlpha=1;}
  }

  // ═════════════ El duelo ═════════════
  const HUES=['#ff5cba','#3fd0ff','#6cf08c','#ffd93d'],NAMES=['left','down','up','right'],ARROW=['←','↓','↑','→'],KEYS=['A','S','W','D'],TURN=[PI,PI/2,-PI/2,0];
  const LANES=[[52,112,172,232],[896,992,1088,1184]],TOP=108,SIZE=[27,45];
  const shade=(hex,k)=>{const v=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)),q=k<0?0:255;return'rgb('+v.map(n=>round(lerp(n,q,abs(k)))).join()+')';};
  /** Cada nota es una púa de guitarra con canto, brillo y su flecha en relieve. */
  function pick(c,lane,x,y,r,o={}){
    const col=o.fill||HUES[lane],shape=k=>{c.beginPath();c.moveTo(0,46*k);c.bezierCurveTo(-13*k,44*k,-42*k,2*k,-42*k,-18*k);c.bezierCurveTo(-42*k,-37*k,-20*k,-43*k,0,-43*k);c.bezierCurveTo(20*k,-43*k,42*k,-37*k,42*k,-18*k);c.bezierCurveTo(42*k,2*k,13*k,44*k,0,46*k);c.closePath();};
    c.save();c.translate(x,y);c.scale(r/46,r/46);c.lineJoin='round';shape(1);c.lineWidth=11;c.strokeStyle=INK;c.stroke();let g=c.createLinearGradient(-30,-40,26,44);g.addColorStop(0,shade(col,.55));g.addColorStop(.5,shade(col,-.12));g.addColorStop(1,shade(col,-.5));c.fillStyle=g;c.fill();
    c.translate(0,-1);shape(.8);g=c.createRadialGradient(-12,-22,4,0,-4,48);g.addColorStop(0,shade(col,o.flat?.1:.38));g.addColorStop(.6,col);g.addColorStop(1,shade(col,-.22));c.fillStyle=g;c.fill();c.lineWidth=2;c.strokeStyle=shade(col,-.45);c.stroke();
    if(!o.flat){c.save();shape(.8);c.clip();c.fillStyle='#ffffff55';c.beginPath();c.ellipse(-6,-34,34,15,-.12,0,TAU);c.fill();c.restore();}
    c.translate(0,-5);c.rotate(TURN[lane]);c.beginPath();for(const [a,b] of [[23,0],[3,-19],[-2,-14],[4,-7],[-20,-7],[-20,7],[4,7],[-2,14],[3,19]])c.lineTo(a,b);c.closePath();c.lineWidth=8;c.strokeStyle=shade(col,-.72);c.stroke();c.fillStyle=o.arrow||'#fff';c.fill();c.restore();
  }
  let sprites=null;const sheet=()=>sprites||(sprites=[0,1,2,3].map(l=>[{},{fill:'#4b3a72',arrow:'#a99ad6',flat:true},{fill:'#ffffff',arrow:HUES[l]}].map(o=>{const q=document.createElement('canvas');q.width=q.height=136;pick(q.getContext('2d'),l,68,66,52,o);return q;})));
  const stamp=(c,l,kind,x,y,r)=>{const k=r*1.31;c.drawImage(sheet()[l][kind],x-k,y-k*.97,k*2,k*2);};
  const track=()=>({pose:null,to:'calma',until:-9});
  function duel(state,o={}){return{s:state,heat:o.heat||0,t:0,cap:track(),dj:track(),pops:[],splash:[],press:[-9,-9,-9,-9],djPress:[-9,-9,-9,-9],shake:0,lean:0,misses:0,cheer:0,lost:0,lifeShown:state.life,strum:0};}
  function strike(who,to,t,hold){who.to=to;who.until=t+hold;}
  function react(d,e,t){
    if(e.kind==='dj'){strike(d.dj,NAMES[e.lane],t,max(.34,e.note.hold+.1));d.djPress[e.lane]=t+(e.note.hold||0);}
    if(e.kind==='hit'){strike(d.cap,NAMES[e.lane],t,max(.38,e.note.hold+.1));d.strum=1;d.splash.push({lane:e.lane,t,big:e.rating.id==='brutal'});d.pops=[{t,rating:e.rating,combo:d.s.combo}];d.misses=0;if(d.s.combo&&d.s.combo%20===0)d.cheer=t;}
    if(e.kind==='miss'){strike(d.cap,'miss',t,.34);if(!e.note.easy)d.shake=.2;d.pops=[{t,rating:{id:'fallo',name:e.note.easy?'CASI':'FALLO'},combo:0}];d.misses++;if(d.misses===4&&t>d.dj.until&&!e.note.easy)strike(d.dj,'rie',t,1);}
  }
  const beatOf=s=>{const spb=60/s.sheet.bpm,at=(s.time-s.sheet.lead)/spb,f=((at%1)+1)%1;return{at,beat:s.time<0?0:pow(1-f,2.4)};};
  function stepDuel(d,dt,C){
    d.t+=dt;const t=d.s.time,{beat}=beatOf(d.s),r=C.rigs,wait=q=>t>q.until&&(q.to='calma');wait(d.cap);wait(d.dj);
    // El cuerpo persigue la postura con su propio peso: nunca salta de una a otra.
    const k=1-Math.exp(-dt*19);const play=d.lost?PLAY.pierde(r.cap,d.t,0):PLAY[d.cap.to](r.cap,d.t,beat);d.cap.pose=d.cap.pose?R.mix(d.cap.pose,play,k):play;const spin=d.lost?DJ.rie(r.dj,d.t):DJ[d.dj.to](r.dj,d.t,beat);d.dj.pose=d.dj.pose?blend(d.dj.pose,spin,k):spin;
    d.strum=max(0,d.strum-dt*5);d.shake=max(0,d.shake-dt);d.lean+=((d.s.turn?1:-1)-d.lean)*min(1,dt*2.2);d.lifeShown+=(d.s.life-d.lifeShown)*min(1,dt*9);d.splash=d.splash.filter(q=>t-q.t<.34);d.pops=d.pops.filter(q=>t-q.t<.8);
  }
  /** La cámara mira un poco hacia quien toca. Cap y el DJ quedan a la izquierda: las púas de la derecha no tapan a nadie. */
  function viewDuel(C,d){
    const {beat,at}=beatOf(d.s),strong=((floor(at)%4)+4)%4===0?beat:0,k=ease(clamp(d.lost/1.4)),lean=d.lean,heat=d.heat*.75,r=C.rigs,s=d.s,cheer=d.cheer&&s.time-d.cheer<1.8;
    const eye=[lerp(1.12+lean*.14,-1.5,k),lerp(1.75,1.95,k),lerp(5.9-strong*.08,1.6,k)],look=[lerp(1.12+lean*.08,-1.95,k),lerp(1.58,2,k),-1.6];
    const cap=C.band(put(K.CAP_AT[0],0,K.CAP_AT[2],-.3,K.CAP_S),d.cap.pose||PLAY.calma(r.cap,d.t,0),{strum:sin(d.strum*PI)*1.2}),dj=K.dj(C,d.dj.pose||DJ.calma(r.dj,d.t,0),{glow:strong*.06,hands:[d.dj.to==='calma'?'plato':'garra','garra']});
    return{world:'club',o:{beat:d.lost?0:beat,heat,scratch:d.dj.to==='calma'?[3.4,3.4]:[9*sin(d.t*11),3.4],lasers:d.lost?0:1,beams:d.lost?.4:1,dim:d.lost?lerp(1,.6,k):1,stacks:[[-5.2,-2.5,1.1,.25],[.55,-3.3,.95,0],[5.6,-2.5,1.1,-.25]]},cam:K.lens(eye,look,.8,d.t,{hand:.4,shake:d.shake*.14}),
      list:[dj,cap,K.crowd(C,d.t,beat,{act:d.lost?'quieto':cheer?'brazos':undefined,only:[1,2,3,4,5,6]})],lights:[{p:[2.3,3,1.4],c:'#fff0d8',r:4.4,k:s.turn?1.7:.8},{p:[-1.7,3,.9],c:'#ffe0f0',r:4.4,k:s.turn?.9:1.9}],fx:[...(cheer?K.confetti(s.time-d.cheer,40,[1,5,-.4],[4,1.6]):[]),...(heat?[-4,.6].flatMap(x=>K.flame([x,0,-.9],.25+.75*strong,d.t,1)):[])],grade:{vignette:.6}};
  }
  const TIPS=[[-9,'Primero escucha: empieza DJ Mortaja'],[1,'¡Te toca! Cuando la púa encaje en su hueco, pulsa esa flecha'],[2,'Usa las flechas  ← ↓ ↑ →  o las letras  A S W D'],[3,'Sin prisa. Mira el hueco, no la púa'],[4,'La barra de abajo es el público: acierta y se pone de tu lado'],[5,'Si la púa lleva cola, deja la tecla pulsada'],[6,'Fin de la práctica. ¡Ahora sí cuenta!']];
  /** Qué enseña la práctica en cada momento; vacío cuando ya no hace falta. */
  function tip(s,touch=false){if(!s.lesson)return'';const n=(s.time-s.sheet.lead)/(60/s.sheet.bpm)/8;if(n>=6.9||n<-2)return'';const q=TIPS[clamp(floor(n),0,6)][1];return touch?q.replace(/ {2}← ↓ ↑ → {2}o las letras {2}A S W D/,' de abajo: una por cada púa').replace('pulsa esa flecha','toca su botón').replace('la tecla pulsada','el dedo puesto'):q;}
  function overDuel(c,d,o={}){
    const s=d.s,t=s.time,{at,beat}=beatOf(s),v=s.level.speed,learn=s.lesson&&t<s.practice+1;if(d.lost)return;
    // Fondo de las cuerdas de Cap: las púas se leen siempre.
    c.drawImage(strip(),836,0);
    const next=learn?s.notes.find(n=>n.who===1&&n.state==='wait'&&n.t-t<1.6):null;
    for(const who of [0,1])for(let l=0;l<4;l++){const r=SIZE[who],lit=who?s.down[l]:t<d.djPress[l]+.12,call=next&&who&&next.lane===l?.5+.5*sin(t*14):0;stamp(c,l,lit?2:1,LANES[who][l],TOP,r*(lit?.92:1+beat*.03+call*.05));
      if(who&&!o.touch){const x=LANES[1][l];c.globalAlpha=learn?1:.75;plate(c,x-33,TOP+58,66,30,call?'#ffe14d':'#fff8e6',9,3.5);c.font='900 18px '+FONT;c.fillStyle=INK;c.textAlign='center';c.textBaseline='middle';c.fillText(ARROW[l]+' '+KEYS[l],x,TOP+74);c.globalAlpha=1;}}
    for(const n of s.notes){const dt=n.t-t;if(dt*v>H)break;const end=n.t+n.hold;if(n.state==='hit'&&(!n.hold||n.done||t>end)||end-t<-.4)continue;const who=n.who,x=LANES[who][n.lane],r=SIZE[who],y=TOP+dt*v,gone=n.state==='miss';c.globalAlpha=gone?.3:who?1:.8;
      if(n.hold&&!(n.state==='hit'&&n.done)){const a=max(n.state==='hit'?TOP:y,TOP-90),b=min(H+20,TOP+(end-t)*v);if(b>a){c.lineCap='round';for(const [w,col] of [[r*.84,INK],[r*.56,shade(HUES[n.lane],-.35)],[r*.24,shade(HUES[n.lane],.3)]]){c.strokeStyle=col;c.lineWidth=w;c.beginPath();c.moveTo(x,a);c.lineTo(x,b);c.stroke();}}}
      if(n.state!=='hit')stamp(c,n.lane,0,x,y,r);}
    c.globalAlpha=1;
    for(const q of d.splash){const u=(t-q.t)/.34,x=LANES[1][q.lane];c.globalAlpha=1-u;c.strokeStyle='#fff';c.lineWidth=9*(1-u);c.beginPath();c.arc(x,TOP,44+u*42,0,TAU);c.stroke();if(q.big){c.fillStyle=HUES[q.lane];for(let i=0;i<8;i++){const a=i/8*TAU+.3,r=50+u*60;c.beginPath();c.arc(x+cos(a)*r,TOP+sin(a)*r,8*(1-u),0,TAU);c.fill();}}c.globalAlpha=1;}
    for(const q of d.pops){const u=(t-q.t)/.8,k=min(1,u*7);c.globalAlpha=1-clamp((u-.6)/.4);letters(c,q.rating.name,700,170-u*26,(q.rating.id==='brutal'?46:38)*(.7+.3*k),{fill:{brutal:'#ffe14d',bien:'#7dffa0',pasa:'#bfe8ff',fallo:'#ff8a94'}[q.rating.id]});if(q.combo>4)letters(c,q.combo+' seguidas',700,212-u*26,24);c.globalAlpha=1;}
    if(at<0&&t>=0){const spb=60/s.sheet.bpm,n=clamp(floor(t/spb),0,3),u=(t/spb)%1;c.globalAlpha=1-clamp((u-.7)/.3);letters(c,['3','2','1','¡YA!'][n],560,360,130*(.8+.2*min(1,u*5)),{fill:HUES[n]});c.globalAlpha=1;}
    const text=tip(s,o.touch);if(text){c.font='900 '+(o.touch?31:24)+'px '+FONT;const w=c.measureText(text).width+52,y=o.touch?420:588;plate(c,(o.touch?640:430)-w/2<20?20:(o.touch?640:430)-w/2,y-(o.touch?32:27),w,o.touch?64:54,text.startsWith('¡Te')||text.startsWith('Fin')?'#ffe14d':'#fff8e6',16);c.fillStyle=INK;c.textAlign='center';c.textBaseline='middle';c.fillText(text,((o.touch?640:430)-w/2<20?20:(o.touch?640:430)-w/2)+w/2,y+1);}
    // Barra del público: rosa para el DJ, verde para Cap.
    const x0=90,x1=770,y=o.touch?500:672,m=lerp(x1,x0,d.lifeShown);plate(c,x0,y-14,x1-x0,28,'#ff4fb0',14,7);c.save();c.beginPath();c.roundRect(x0+3,y-11,x1-x0-6,22,11);c.clip();c.fillStyle='#4dff86';c.fillRect(m,y-12,x1-m,24);c.fillStyle='#ffffff4a';c.fillRect(x0,y-10,x1-x0,6);c.fillStyle=INK;c.fillRect(m-3,y-14,6,28);c.restore();
    if(icons){const r=78+beat*7,low=s.life<.3,high=s.life>.72;c.drawImage(icons[1][low?1:high?2:0],m-r-1,y-r/2-5,r,r);c.drawImage(icons[0][low?2:high?1:0],m+1,y-r/2-5,r,r);}
    letters(c,s.score.toLocaleString('es-CO')+' puntos',1262,o.touch?470:690,20,{align:'right'});
  }
  let band=null;function strip(){if(band)return band;band=document.createElement('canvas');band.width=408;band.height=H;const c=band.getContext('2d'),g=c.createLinearGradient(0,0,408,0);for(const [q,a] of [[0,0],[.1,.62],[.9,.62],[1,0]])g.addColorStop(q,'rgba(14,6,34,'+a+')');c.fillStyle=g;c.fillRect(0,0,408,H);c.fillStyle='#ffffff16';for(const x of LANES[1])c.fillRect(x-837,0,2,H);return band;}
  /** Retratos de la barra: se fotografían una vez con el mismo motor. */
  let icons=null;function portraits(motor,C,canvas){
    const w=motor.width,h=motor.height;motor.size(256,256);const shot=(list,eye,at,bg)=>{motor.frame({time:1,cam:{eye,at,fov:.5},items:list,sky:{top:bg,mid:bg,low:bg},ambient:{sky:'#c8b8ff',ground:'#7a5a98',k:1.2},key:{dir:[.4,.7,.8],color:'#fff0dc',k:1.4,at,size:1.2},rim:{left:'#ff4fd8',right:'#4ad8ff',k:.8},grade:{vignette:0,bloom:.35,line:1.5}});const q=document.createElement('canvas');q.width=q.height=150;const c=q.getContext('2d');c.beginPath();c.arc(75,75,69,0,TAU);c.save();c.clip();c.drawImage(canvas,0,0,150,150);c.restore();c.lineWidth=9;c.strokeStyle=INK;c.stroke();return q;};
    const r=C.rigs,still={...CAP.calma(r.cap,1),head:[0,-.25,0],blink:0},cy=r.cap.at.head[1]+.12,dy=r.dj.at.head[1]+.12;
    icons=[[still,{...still,jaw:.9,brow:.6},{...still,jaw:.5,brow:1,wide:.7,head:[.15,-.2,.12]}].map(p=>shot(C.cap(put(0,0,0,0),p),[0,cy,1.55],[0,cy,0],'#2f8a5a')),[{jaw:.15,head:[0,.25,0]},{jaw:.5,head:[.2,.2,.14]},{jaw:1,head:[-.12,.25,-.08]}].map(p=>shot(C.dj(put(0,0,0,0),{...p}),[0,dy,1.7],[0,dy,0],'#5a2f86'))];
    motor.size(w,h);return icons;
  }
  const api={W,H,LEFT,RIGHT,DOOR,START,FOLK,SPOTS,DOG,LANES,TIPS,town,target,stepTown,viewTown,overTown,duel,react,stepDuel,viewDuel,overDuel,tip,portraits,letters,screen,sheet};
  if(node)module.exports=api;else root.VeladaEscena=api;
})(typeof window!=='undefined'?window:globalThis);
