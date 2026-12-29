(function(root){
  'use strict';
  // Lo que se ve mientras se juega: el paseo por el pueblo y el duelo. Las reglas viven en velada-batalla.js.
  const V=root.VeladaDibujo,P=root.VeladaPueblo,C=root.VeladaCine,B=root.VeladaBatalla;
  const {LINE,CAPS,DJS,shape,inside,stroke,oval,limb,glow,letters,clamp,lerp,ease,back,hash,blend,cap,capWalk,dj,zombie}=V,{sin,cos,abs,min,max,floor,round,PI}=Math,TAU=PI*2;
  const W=1280,H=720,FEET=650;

  // ═════════════ El paseo ═════════════
  const SPOTS=[
    {id:'fuente',x:P.PLAZA,r:110,label:'Mirar',name:'LA FUENTE',say:['Una estatua que toca hacia la luna. A ratos afina.','Tiras una moneda. La fuente te la devuelve.','El agua sabe a verbena. Mejor no preguntar.']},
    {id:'cartel',x:P.CLUB-165,r:42,label:'Leer',name:'CARTEL',say:['«LA VELADA. Esta noche: DJ MORTAJA. Mañana: DJ MORTAJA. Ayer: también.»']}
  ];
  // El perro de Pepa anda perdido cerca del club. Si se le encuentra, sigue a Cap.
  function town(memory={}){
    const people=P.FOLK.map(f=>({...f,home:f.x,phase:hash(f.seed)*9,talk:0,dir:f.flip?-1:1})),bags=new Map();
    return{x:P.PLAZA-230,vx:0,facing:1,phase:0,cam:clamp(P.PLAZA-230-560,0,P.WORLD-W),t:0,step:0,people,speech:null,events:[],
      dog:{x:P.LAMPS[7]+190,phase:0,dir:-1,state:memory.dog||'lost',bark:0},
      line(who,list){let bag=bags.get(who);if(!bag?.length){bag=list.map((text,i)=>({text,i})).sort(()=>Math.random()-.5);const last=bags.get(who+':last');if(bag.length>1&&bag[0].text===last)bag.push(bag.shift());bags.set(who,bag);}const text=bag.shift().text;bags.set(who+':last',text);return text;}};
  }
  function target(s){
    const list=[{kind:'door',x:P.DOOR,r:78,label:'Entrar'},...s.people.map(p=>({kind:'person',x:p.x,r:86,label:'Hablar',person:p})),...SPOTS.map(p=>({kind:'spot',...p}))];if(s.dog.state==='lost')list.push({kind:'dog',x:s.dog.x,r:80,label:'Acariciar'});
    return list.filter(q=>abs(q.x-s.x)<q.r).sort((a,b)=>abs(a.x-s.x)-abs(b.x-s.x))[0]||null;
  }
  function stepTown(s,dt,input){
    s.t+=dt;const talking=!!s.speech,dir=talking?0:(input.right?1:0)-(input.left?1:0),speed=input.run?560:350;s.vx+=(dir*speed-s.vx)*min(1,dt*11);if(abs(s.vx)<4)s.vx=0;s.x=clamp(s.x+s.vx*dt,70,P.WORLD-70);if(dir)s.facing=dir;
    const before=floor(s.phase*2);s.phase+=abs(s.vx)*dt/160;if(abs(s.vx)>30&&floor(s.phase*2)!==before)s.events.push('step');
    s.cam+=(clamp(s.x-560+s.facing*70,0,P.WORLD-W)-s.cam)*min(1,dt*3.6);
    for(const p of s.people){p.talk=max(0,p.talk-dt);const facing=talking&&s.speech.person===p;if(p.walk&&!facing&&abs(p.x-s.x)>90){p.x+=p.dir*62*dt;if(p.x>p.walk[1])p.dir=-1;if(p.x<p.walk[0])p.dir=1;p.moving=true;}else p.moving=false;if(facing||(!p.walk&&abs(p.x-s.x)<150))p.dir=s.x<p.x?-1:1;}
    const d=s.dog;if(d.state!=='home'){const goal=d.state==='follow'?s.x-s.facing*96:d.x,gap=goal-d.x;if(abs(gap)>14){const v=clamp(gap*3.2,-620,620);d.x+=v*dt;d.dir=v>0?1:-1;d.phase+=abs(v)*dt/70;d.moving=true;}else{d.moving=false;d.dir=s.x>d.x?1:-1;}}
    else{const pepa=s.people.find(p=>p.id==='nina');d.x=pepa.x+70;d.dir=-1;d.moving=false;}
  }
  /** Perro zombi: orejas de trapo, parche en un ojo y un hueso por collar. */
  function dog(c,o){
    c.save();c.translate(o.x,o.y);c.scale((o.dir||1)*(o.s||1),o.s||1);const run=o.moving,a=o.phase*TAU,t=o.t,hop=run?abs(sin(a))*9:0,wag=sin(t*(run?20:11))*.5;c.translate(0,-hop);
    for(const [x,k] of [[-32,0],[26,PI]])limb(c,[x+5,-36],[x+3,-20],[x+5+(run?cos(a+k+1)*17:0),-3],11,'#5f8f86','#41685f',4.5);
    c.save();c.translate(-44,-54);c.rotate(-.9+wag);limb(c,[0,0],[-10,-14],[-4,-32],9,'#7fb5a8',null,4.5);c.restore();
    const body=[[-50,-58],[-18,-68],[30,-64],[44,-44],[30,-26],[-34,-26],[-52,-38]];shape(c,body,'#7fb5a8',5.5);inside(c,body,()=>{c.fillStyle='#5f8f86';c.fillRect(-60,-38,120,20);c.fillStyle='#5a8a80';c.beginPath();c.ellipse(-16,-62,18,13,.2,0,TAU);c.fill();});stroke(c,[[2,-60],[8,-48],[2,-38]],3);for(const y of [-56,-48])stroke(c,[[-2,y],[10,y-1]],3);
    for(const [x,k] of [[-24,PI],[34,0]])limb(c,[x,-34],[x-2,-18],[x+(run?cos(a+k)*17:0),-3],12,'#7fb5a8','#5f8f86',4.5);
    c.save();c.translate(46,-74+sin(t*3)*1.5);c.rotate(run?sin(a)*.08:sin(t*1.7)*.09);const head=[[-24,-22],[2,-30],[24,-20],[48,-8],[48,8],[22,16],[-14,16],[-28,0]];shape(c,head,'#7fb5a8',5.5);inside(c,head,()=>{c.fillStyle='#5f8f86';c.fillRect(-30,6,90,14);});oval(c,48,-6,8,7,'#3a2238',3.5);oval(c,8,-12,11,12,'#fff9dc',4.5);oval(c,11,-11,4,5,LINE,0);stroke(c,[[18,8],[32,10],[42,6]],4);if(run||o.happy)shape(c,[[24,10],[36,9],[34,24],[26,24]],'#ff6fae',3.5);shape(c,[[-22,-20],[-6,-26],[-10,2+wag*6],[-24,12+wag*8],[-32,-4]],'#41685f',5);c.restore();
    shape(c,[[30,-60],[42,-54],[36,-38],[26,-44]],'#e8384f',4);c.restore();
  }
  function key(c,x,y,label,t,touch){
    c.save();c.translate(x,y+sin(t*4)*4);c.font='900 22px '+V.FONT;const w=c.measureText(label).width,all=w+(touch?36:66);shape(c,[[-all/2,-24,1],[all/2,-24,1],[all/2,22,1],[-all/2,22,1]],'#fff8e6',5.5);shape(c,[[-6,20],[0,34,1],[6,20]],'#fff8e6',0);if(!touch)shape(c,[[-all/2+9,-15,1],[-all/2+41,-15,1],[-all/2+41,13,1],[-all/2+9,13,1]],'#ffe14d',4);c.fillStyle=LINE;c.textBaseline='middle';c.textAlign='center';if(!touch)c.fillText('W',-all/2+25,1);c.textAlign='left';c.fillText(label,-all/2+(touch?18:51),1);c.restore();
  }
  function drawTown(c,s,o={}){
    const cam=round(s.cam),beat=C.pulse(s.t,128);P.town(c,cam,s.t,{beat});
    for(const p of [...s.people].sort((a,b)=>(b.walk?1:0)-(a.walk?1:0))){const x=p.x-cam;if(x<-140||x>W+140)continue;zombie(c,{x,y:p.y||612,s:.72*(p.s||1),seed:p.seed,t:s.t,time:s.t,beat,rate:2.13,act:p.act||(s.speech?.person===p?'talk':p.moving?'walk':'idle'),flip:p.dir<0,look:.4});}
    if(s.dog.state!=='home'||true)dog(c,{...s.dog,x:s.dog.x-cam,y:s.dog.state==='home'?620:642,s:.86,t:s.t,happy:s.dog.state!=='lost'});
    const walk=abs(s.vx)>30,near=o.target;oval(c,s.x-cam,FEET+1,38,8,'#1d102955',0);cap(c,{x:s.x-cam,y:FEET,s:.54,flip:s.facing<0,pose:walk?{...capWalk(s.phase),lean:.05+abs(s.vx)/5200,mouth:'smile',eyes:'normal',brow:-.1}:near&&!s.speech?{...CAPS.idle,brow:-.15}:CAPS.idle,t:s.t,lift:walk?0:0});
    // Hojas y papelillos que cruzan por delante: dan profundidad a la calle.
    for(let i=0;i<7;i++){const x=((hash(i)*2200-cam*1.25+s.t*(30+i*7))%1500+1500)%1500-100,y=470+hash(i+4)*230+sin(s.t*1.6+i)*24;c.save();c.translate(x,y);c.rotate(s.t*1.4+i);shape(c,[[-9,0],[0,-6],[9,0],[0,6]],['#ff9f45','#c08bff','#7dffb0'][i%3],3);c.restore();}
    if(near&&!s.speech&&!o.quiet)key(c,near.x-cam,near.kind==='door'?390:near.kind==='dog'?430:near.kind==='spot'?(near.id==='fuente'?250:400):lerp(400,470,near.person.s?1:0),near.label,s.t,o.touch);
  }

  // ═════════════ El duelo ═════════════
  const HUES=['#ff6fbe','#58dcff','#7dffa0','#ffe14d'],DARK=['#a82a72','#1f86ad','#2b9a55','#b8920f'],TURN=[PI,PI/2,-PI/2,0];
  const LANES=[[96,186,276,366],[800,912,1024,1136]],TOP=104,NAMES=['left','down','up','right'],icons=[[],[]];
  /** Cada nota es una púa de guitarra con su flecha dentro. */
  function pick(c,lane,x,y,r,o={}){
    c.save();c.translate(x,y);c.scale(r/44,r/44);if(o.alpha!==undefined)c.globalAlpha*=o.alpha;const p=[[-40,-30],[0,-42],[40,-30],[31,14],[0,46],[-31,14]];shape(c,p,o.fill||HUES[lane],7,o.line||LINE);if(!o.flat)inside(c,p,()=>{c.fillStyle='#ffffff55';c.beginPath();c.ellipse(-12,-27,25,9,-.2,0,TAU);c.fill();c.fillStyle='#00000024';c.beginPath();c.ellipse(10,28,40,17,0,0,TAU);c.fill();});
    c.translate(0,-3);c.rotate(TURN[lane]);shape(c,[[22,0,1],[2,-20,1],[2,-8,1],[-19,-8,1],[-19,8,1],[2,8,1],[2,20,1]],o.arrow||'#fff',5.5,o.line||LINE);c.restore();
  }
  let sprites=null;
  // Las púas se pintan una vez: en los pasajes rápidos hay veinte a la vista.
  function plates(){if(sprites)return sprites;sprites=[0,1,2,3].map(l=>[{},{fill:'#4a3a6e',arrow:'#8f80b8',flat:true},{fill:'#fff',arrow:HUES[l]}].map(o=>{const q=root.document.createElement('canvas');q.width=q.height=128;pick(q.getContext('2d'),l,64,62,50,o);return q;}));return sprites;}
  const stamp=(c,lane,kind,x,y,r)=>c.drawImage(plates()[lane][kind],x-r*1.28,y-r*1.24,r*2.56,r*2.56);
  function duel(state,o={}){return{s:state,heat:o.heat||0,t:0,cap:{from:CAPS.play,to:CAPS.play,at:-9,until:-9},dj:{from:DJS.idle,to:DJS.idle,at:-9,until:-9},pops:[],splash:[],press:[-9,-9,-9,-9],djPress:[-9,-9,-9,-9],shake:0,lean:0,zoom:0,misses:0,cheer:0,lost:0,lifeShown:state.life};}
  function strike(who,pose,t,hold){who.from=who.now||who.to;who.to=pose;who.at=t;who.until=t+hold;}
  function react(d,e,t){
    if(e.kind==='dj'){strike(d.dj,DJS[NAMES[e.lane]],t,max(.26,e.note.hold+.08));d.djPress[e.lane]=t+(e.note.hold||0);d.djHold=e.note;}
    if(e.kind==='hit'){strike(d.cap,CAPS[NAMES[e.lane]],t,max(.3,e.note.hold+.08));d.splash.push({lane:e.lane,t,big:e.rating.id==='brutal'});d.pops.length=0;d.pops.push({t,rating:e.rating,combo:d.s.combo,x:rand(d)});d.misses=0;if(d.s.combo&&d.s.combo%25===0)d.cheer=t;}
    if(e.kind==='miss'){strike(d.cap,CAPS.miss,t,.32);d.shake=.25;d.pops.length=0;d.pops.push({t,rating:{id:'fallo',name:'FALLO'},combo:0,x:rand(d)});d.misses++;if(d.misses===4&&t>d.dj.until)strike(d.dj,DJS.laugh,t,.9);}
  }
  const rand=d=>sin((d.n=(d.n||0)+1)*37.3)*26;
  function pose(who,t,rest){if(t>who.until&&who.to!==rest){who.from=who.now||who.to;who.to=rest;who.at=t;}const k=clamp((t-who.at)/.085,0,1);return who.now=k>=1?who.to:blend(who.from,who.to,back(k));}
  function heads(){if(icons[0].length)return icons;for(const [i,list] of [[CAPS.idle,CAPS.cheer,CAPS.miss],[DJS.idle,DJS.laugh,DJS.beaten]].entries())for(const p of list){const q=root.document.createElement('canvas');q.width=q.height=150;const c=q.getContext('2d');if(i)dj(c,{x:75-(p.headX||0)*.36-p.lean*60,y:235-(p.headY||0)*.36-(p.drop||0)*.36,s:.37,pose:{...p,a:[-190,-60],b:[190,-60]},t:1});else cap(c,{x:80,y:228,s:.68,flip:true,pose:{...p,drop:0,hop:0,stretch:1,armA:[-52,-60],armB:[50,-60],back:0,guitar:0},t:1});const g=c.globalCompositeOperation;c.globalCompositeOperation='destination-in';c.beginPath();c.arc(75,75,70,0,TAU);c.fill();c.globalCompositeOperation='destination-over';c.fillStyle=i?'#5a2f86':'#2f8a5a';c.beginPath();c.arc(75,75,70,0,TAU);c.fill();c.globalCompositeOperation=g;c.strokeStyle=LINE;c.lineWidth=9;c.beginPath();c.arc(75,75,69,0,TAU);c.stroke();icons[i].push(q);}return icons;}
  function stepDuel(d,dt){d.t+=dt;d.shake=max(0,d.shake-dt);d.lean+=((d.s.turn?1:-1)-d.lean)*min(1,dt*2.6);d.lifeShown+=(d.s.life-d.lifeShown)*min(1,dt*9);d.splash=d.splash.filter(q=>d.s.time-q.t<.34);d.pops=d.pops.filter(q=>d.s.time-q.t<.75);}
  function drawDuel(c,d,o={}){
    const s=d.s,t=s.time,spb=60/s.sheet.bpm,at=(t-s.sheet.lead)/spb,frac=((at%1)+1)%1,beat=t<0?0:Math.pow(1-frac,2.4),bar=max(0,floor(at/4)),strong=((floor(at)%4)+4)%4===0?beat:0,heat=d.heat,wobble=d.shake>0?d.shake*28:0;
    c.save();const z=1.035+strong*.022+beat*.008+(o.lost?ease(clamp(d.lost/1.2,0,1))*.3:0),cx=640+d.lean*34+(o.lost?ease(clamp(d.lost/1.2,0,1))*230:0),cy=352+(o.lost?ease(clamp(d.lost/1.2,0,1))*40:0);c.translate(W/2+sin(t*71)*wobble,H/2+cos(t*63)*wobble);c.scale(z,z);c.translate(-cx,-cy);
    P.interior(c,t,beat,{bar,heat});
    if(heat){c.save();c.globalCompositeOperation='multiply';c.fillStyle='rgba(255,'+round(150+40*beat)+',150,1)';c.fillRect(-90,-10,W+180,H+40);c.restore();for(const x of [150,1130])pyro(c,x,470,strong*(bar%2?1:.55),t);}
    c.save();c.globalCompositeOperation='lighter';const spot=s.turn?985:345;c.fillStyle='rgba(255,246,210,.13)';c.beginPath();c.moveTo(spot-30,-30);c.lineTo(spot+30,-30);c.lineTo(spot+190,474);c.lineTo(spot-190,474);c.fill();c.restore();
    // Franja oscura detrás de Cap: las púas se leen y a él no lo tapa nada.
    if(!o.lost&&!o.won){const g=c.createLinearGradient(690,0,1246,0);for(const [q,a] of [[0,0],[.16,.52],[.84,.52],[1,0]])g.addColorStop(q,'rgba(16,6,38,'+a+')');c.fillStyle=g;c.fillRect(690,-20,556,478);}
    const lost=o.lost,won=o.won;dj(c,{x:345,y:478,s:.72,pose:lost?DJS.laugh:won?DJS.beaten:pose(d.dj,t,DJS.idle),t:d.t,beat:lost?.4*abs(sin(d.t*10)):beat*.8,flash:max(strong*.35,0)});
    const cp=lost?blend(CAPS.miss,CAPS.lose,ease(clamp(d.lost/.5,0,1))):won?{...CAPS.hey,hop:16*abs(sin(d.t*8))}:pose(d.cap,t,CAPS.play);oval(c,985,480,78,13,'#1d102966',0);cap(c,{x:985,y:478,s:.98,flip:true,pose:cp,t:d.t,beat:lost?0:beat,strum:s.turn===1&&t<d.cap.until?1:0});
    P.floorLights(c,t,beat);P.crowd(c,d.t,beat,{row:1,act:lost?'idle':t-d.cheer<1.4&&d.cheer?'cheer':'dance',time:max(0,at)*.5});
    if(d.cheer&&t-d.cheer<2.2)C.confetti(c,t-d.cheer);c.restore();
    if(!lost&&!won){if(s.life<.24){const k=(.24-s.life)/.24*(.55+.45*beat),g=c.createRadialGradient(640,360,300,640,360,760);g.addColorStop(0,'rgba(255,30,60,0)');g.addColorStop(1,'rgba(255,30,60,'+(.6*k).toFixed(3)+')');c.fillStyle=g;c.fillRect(0,0,W,H);}hud(c,d,t,beat,at,o);}
  }
  function pyro(c,x,y,k,t){if(k<.05)return;c.save();c.globalCompositeOperation='lighter';glow(c,x,y-90,190,'255,150,60',.5*k);c.restore();for(const [w,h,f] of [[52,220,'#ff5a2a'],[36,170,'#ffb02e'],[18,110,'#fff3a8']]){const p=[[x-w/2,y]];for(let i=1;i<5;i++)p.push([x-w/2*(1-i/5)+sin(t*26+i*2)*9,y-h*k*i/5]);p.push([x+sin(t*19)*13,y-h*k*1.15]);for(let i=4;i>0;i--)p.push([x+w/2*(1-i/5)+sin(t*23+i)*9,y-h*k*i/5]);p.push([x+w/2,y]);shape(c,p,f,f==='#ff5a2a'?5:0);}}
  function hud(c,d,t,beat,at,o){
    const s=d.s,v=s.level.speed;
    
    for(const who of [0,1])for(let l=0;l<4;l++){const r=who?46:34,x=LANES[who][l],hit=(who?d.press:d.djPress)[l],lit=who?s.down[l]:t<hit+.12,k=lit?.9:1+beat*.03;stamp(c,l,lit?2:1,x,TOP,r*k);}
    c.save();c.beginPath();c.rect(0,0,W,H-78);c.clip();
    for(const n of s.notes){const dt=n.t-t;if(dt*v>H)break;const end=n.t+n.hold;if(n.state==='hit'&&(!n.hold||n.done||t>end)||end-t<-.4)continue;const who=n.who,x=LANES[who][n.lane],r=who?46:34,y=TOP+dt*v,gone=n.state==='miss';
      c.globalAlpha=gone?.32:who?1:.86;
      if(n.hold&&!(n.state==='hit'&&n.done)){const a=max(n.state==='hit'?TOP:y,TOP-90),b=min(H,TOP+(end-t)*v);if(b>a){const pts=[];const q=max(2,floor((b-a)/16));for(let i=0;i<=q;i++){const yy=a+(b-a)*i/q;pts.push([x+(n.state==='hit'?sin(yy*.09-t*34)*5:0),yy]);}c.lineCap='round';c.lineJoin='round';for(const [w,col] of [[r*.86,LINE],[r*.56,DARK[n.lane]],[r*.26,HUES[n.lane]]]){c.strokeStyle=col;c.lineWidth=w;c.beginPath();pts.forEach((p,i)=>c[i?'lineTo':'moveTo'](p[0],p[1]));c.stroke();}}}
      if(n.state!=='hit')stamp(c,n.lane,0,x,y,r);}
    c.restore();c.globalAlpha=1;
    for(const q of d.splash){const u=(t-q.t)/.34,x=LANES[1][q.lane];c.save();c.globalAlpha=1-u;c.strokeStyle='#fff';c.lineWidth=9*(1-u);c.beginPath();c.arc(x,TOP,44+u*46,0,TAU);c.stroke();if(q.big)for(let i=0;i<9;i++){const a=i/9*TAU+.3,r=50+u*66;oval(c,x+cos(a)*r,TOP+sin(a)*r,9*(1-u),9*(1-u),HUES[q.lane],3);}c.restore();}
    for(const q of d.pops){const u=(t-q.t)/.75,k=back(clamp(u*6,0,1)),x=600+q.x,y=236-u*30;c.save();c.globalAlpha=1-clamp((u-.6)/.4,0,1);c.translate(x,y);c.scale(k,k);letters(c,q.rating.name,0,0,q.rating.id==='brutal'?54:44,{fill:{brutal:'#ffe14d',bien:'#7dffa0',pasa:'#bfe8ff',fallo:'#ff5a6a'}[q.rating.id],w:17,rot:-.05});if(q.combo>4)letters(c,q.combo+' seguidas',0,42,27,{fill:'#fff',w:10,rot:-.05});c.restore();}
    // Cuenta de entrada, clavada a los cuatro golpes de la canción.
    if(at<0&&t>=0){const n=clamp(floor(t/(60/s.sheet.bpm)),0,3),u=(t/(60/s.sheet.bpm))%1,k=back(clamp(u*4,0,1));c.save();c.translate(600,390);c.scale(k,k);c.globalAlpha=1-clamp((u-.7)/.3,0,1);letters(c,['3','2','1','¡YA!'][n],0,0,150,{fill:HUES[n],w:38,rot:-.06});c.restore();}
    else if(o.help&&at>=0&&at<28){const who=s.turn;c.save();c.globalAlpha=clamp(min(at,28-at)*1.5,0,1);letters(c,who?'¡Te toca! Pulsa cuando la púa llegue arriba':'Escucha: el DJ toca primero',640,590,30,{fill:who?'#ffe14d':'#fff',w:12});c.restore();}
    // Barra de público: rosa para el DJ, verde para Cap.
    const x0=300,x1=980,y=o.touch?500:676,m=lerp(x1,x0,d.lifeShown);shape(c,[[x0,y-15,1],[x1,y-15,1],[x1,y+15,1],[x0,y+15,1]],'#ff4fb0',8);c.fillStyle='#4dff86';c.fillRect(m,y-13,x1-m-2,26);c.fillStyle='#ffffff50';c.fillRect(x0+4,y-11,x1-x0-8,7);c.fillStyle=LINE;c.fillRect(m-3,y-15,6,30);
    const I=heads(),r=80+beat*9,low=s.life<.3,high=s.life>.72;c.drawImage(I[1][low?1:high?2:0],m-r-3,y-r/2-6,r,r);c.drawImage(I[0][low?2:high?1:0],m+3,y-r/2-6,r,r);
    letters(c,s.score.toLocaleString('es-CO')+' puntos',1262,y+10,22,{fill:'#fff',w:9,align:'right',drop:null});letters(c,'Aciertos '+round(B.accuracy(s)*100)+' %',18,y+10,22,{fill:'#fff',w:9,align:'left',drop:null});
  }
  root.VeladaEscena={town,target,stepTown,drawTown,dog,duel,react,stepDuel,drawDuel,pick,SPOTS,plates,heads};
})(window);
