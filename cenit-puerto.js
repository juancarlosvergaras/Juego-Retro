(function(root){
 'use strict';
 // Segunda mitad de la vista cenital de la misión 10: mar abierto con portacontenedores, el puerto
 // gigante del Consorcio y la Duquesa de Hierro, el barco que cierra el tramo antes del vuelo libre.
 // Reglas y dibujo; el mundo (horizon-world.js) decide cuándo avanza la partida.
 const node=typeof module!=='undefined'&&module.exports;
 const tune=(id,fallback=1)=>root.ArcadeBalance?.get?.(id)??fallback;
 const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),ease=u=>{u=clamp(u);return u*u*(3-2*u);};
 const SEA=[3380,6470],PORT=[5120,6330],MODULE=160,QUAY=44,DOCK=27,BOSS=5880,HIGH=34;
 // Cargueros en ruta: carril, posición y modelo.
 const SHIPS=[[3820,-46,0],[4080,38,1],[4350,-16,2],[4620,50,0],[4880,-52,1]].map(([z,x,kind])=>({z,x,kind}));
 // Cañones sobre los cargueros y sobre los barcos amarrados: son blancos de superficie como las baterías.
 const GUNS=[[3842,-46],[3790,-46],[4100,38],[4372,-16],[4320,-16],[4645,50],[4598,50],[4900,-52],[4850,-52],[5212,DOCK],[5160,DOCK],[5532,DOCK],[5478,DOCK],[5350,58],[5650,58]].map(([z,x])=>({z,x}));
 // La Duquesa: cuatro cañones, dos silos y el puente, en unidades desde su centro (z hacia la proa).
 const LAYOUT=[['gun',-10.5,36,36],['gun',10.5,36,36],['gun',-11.5,5,36],['gun',11.5,5,36],['silo',-10.5,-17.5,40],['silo',10.5,-17.5,40],['bridge',0,-37,250]];
 const HP=LAYOUT.reduce((n,v)=>n+v[3],0),AHEAD=50;
 const MOVES={salva:{wind:.7,act:2.1},morteros:{wind:.95,act:.9},abanico:{wind:.8,act:.9},muro:{wind:.95,act:1.1},espiral:{wind:.8,act:2.1}};
 const PLANS=[['salva','morteros','abanico','salva','muro'],['muro','espiral','abanico','morteros']];
 const armor=scale=>Math.round(HP*scale);
 const guns=()=>GUNS.map((g,i)=>({id:'canon'+i,kind:'gun',x:g.x,z:g.z,hp:6}));
 // Cuánto mar abierto hay a una distancia dada: 0 es archipiélago y 1, agua profunda.
 const open=(z,blend=0)=>ease((z-SEA[0])/190)*(1-ease((z-SEA[1])/210))*(1-ease(blend*2.5));
 const boss=s=>s.enemies.find(n=>n.kind==='duquesa'),alive=s=>s.enemies.find(n=>n.kind==='duquesa'&&n.hp>0);
 // Mientras dura el duelo la partida no avanza: el barco y el avión van a la par y es el puerto el que pasa.
 const holding=s=>{const n=boss(s);return !!n&&(n.hp>0||n.sunk<2.6);};
 function build(n,scale,fraction=1){
  n.parts=LAYOUT.map(([kind,x,z,hp])=>({kind,x,z,hp:hp*scale*fraction,max:hp*scale,flash:0,turn:0}));n.maxHp=HP*scale;tally(n);return n;
 }
 const tally=n=>n.hp=n.parts.reduce((v,q)=>v+Math.max(0,q.hp),0);
 const exposed=n=>!n.parts.some(q=>q.kind==='gun'&&q.hp>0);
 const at=(n,q)=>({x:n.x+q.x,y:9,z:n.z+q.z});
 // Lo que se puede romper ahora mismo; el puente solo cuando no quedan cañones.
 function targets(n){return n.parts.map((q,i)=>({id:n.id+'#'+i,kind:q.kind,part:q,owner:n,hp:q.hp,...at(n,q)})).filter(t=>t.hp>0&&(t.kind!=='bridge'||exposed(n)));}
 function spawn(s){
  const n=build({id:'duquesa',kind:'duquesa',x:-46,y:2,z:s.route+190,yaw:0,age:0,phase:0,flash:0,fire:0,ahead:190,move:null,at:0,shots:0,rest:1,step:0,sunk:0},s.bossScale??s.difficulty);
  s.enemies.push(n);s.puerto='duelo';s.events.push({type:'duquesa',act:'enter'});return n;
 }
 function damage(s,n,q,amount,tools){
  if(!(q.hp>0))return;q.hp-=amount;q.flash=.14;n.flash=.1;
  if(q.hp<=0){q.hp=0;const p=at(n,q);s.fx.push({x:p.x,y:12,z:p.z,vx:0,vy:0,vz:0,max:.9,life:.9,explosion:true,big:true});s.events.push({type:'blast'},{type:'duquesa',act:'part',kind:q.kind});if(q.kind!=='bridge')tools.award(s,'duquesa-'+n.parts.indexOf(q),180);
   if(q.kind==='gun'&&exposed(n)){n.move=null;n.rest=1.1;n.step=0;s.events.push({type:'duquesa',act:'open'});}}
  tally(n);
  // Con el puente en llamas se acaba el barco, aunque quede algún silo.
  if(n.parts[6].hp<=0){for(const v of n.parts)v.hp=0;n.hp=0;s.kills++;tools.award(s,'duquesa',1500);s.events.push({type:'duquesa',act:'down'});s.shots=s.shots.filter(b=>!b.enemy);}
 }
 function update(s,n,dt,fire,tools){
  const p=s.player;for(const q of n.parts)q.flash=Math.max(0,q.flash-dt);
  if(n.hp<=0){
   // Se parte en llamas y se queda atrás en cuanto la partida vuelve a avanzar.
   const before=n.sunk;n.sunk+=dt;for(let k=Math.floor(before/.16);k<Math.floor(n.sunk/.16)&&n.sunk<3.4;k++)s.fx.push({x:n.x+((k*37)%34)-17,y:10,z:n.z+((k*61)%118)-56,vx:0,vy:0,vz:0,max:.8,life:.8,explosion:true,big:k%3===0});
   if(before<2.6&&n.sunk>=2.6)s.puerto='libre';return;
  }
  const open=exposed(n),fury=open;n.ahead+=(AHEAD+3*Math.sin(n.age*.6)-n.ahead)*Math.min(1,dt*1.1);n.x=-42+(open?18:13)*Math.sin(n.age*(open?.42:.3)-.4);n.z=s.route+n.ahead;
  for(const q of n.parts)if(q.kind!=='bridge'){const v=at(n,q);q.turn=Math.atan2(p.x-v.x,v.z-p.z);}
  if(n.age<3.2)return;
  const plan=PLANS[open?1:0];
  if(!n.move){if((n.rest-=dt)<=0){n.move=plan[n.step++%plan.length];n.at=0;n.shots=0;n.aim={x:p.x,z:p.z};if(n.move==='muro')n.gap=clamp(p.x+((n.step*53)%2?-1:1)*(18+(n.step*29)%28),-70,70);s.events.push({type:'duquesa',act:n.move});}return;}
  const cfg=MOVES[n.move];n.at+=dt;const u=n.at-cfg.wind,speed=tune('enemies.bullet');
  const lob=(from,to,time)=>{const dx=to.x-from.x,dy=HIGH-from.y,dz=to.z-from.z,d=Math.hypot(dx,dy,dz)||1;fire(s,from,{x:dx/d,y:dy/d,z:dz/d},d/time,'plasma',true);s.shots[s.shots.length-1].source='Duquesa de Hierro';};
  const flat=(x,z,vx,vz,kind='bolt')=>{const v=Math.hypot(vx,vz)||1;fire(s,{x,y:HIGH,z},{x:vx/v,y:0,z:vz/v},v*speed,kind,true);s.shots[s.shots.length-1].source='Duquesa de Hierro';};
  const times=(count,gap,shoot)=>{while(u>=0&&n.shots<count&&u>=n.shots*gap)shoot(n.shots++);};
  const live=kind=>n.parts.filter(q=>q.kind===kind&&q.hp>0);
  if(n.move==='salva')times(open?4:7,.27,k=>{const list=live('gun').concat(live('silo'));if(!list.length)return;const q=list[k%list.length],v=at(n,q);lob(v,{x:p.x+(k%3-1)*5,z:p.z},Math.max(.75,Math.hypot(p.x-v.x,p.z-v.z)/82));q.flash=.05;});
  else if(n.move==='morteros')times(1,1,()=>{const list=live('silo'),from=list.length?list:[n.parts[6]];for(const [i,off]of (fury?[-44,-22,0,22,44]:[-26,0,26]).entries())lob(at(n,from[i%from.length]),{x:n.aim.x+off,z:n.aim.z+(i%2?7:-3)},1.25);});
  else if(n.move==='abanico')times(fury?3:2,.38,k=>{const v=at(n,n.parts[6]),x=v.x,z=n.z+30,a=Math.atan2(n.aim.x-x,z-n.aim.z);for(let j=-4;j<=4;j++){const w=a+(j+(k%2?.5:0))*.17;flat(x,z,Math.sin(w)*60,-Math.cos(w)*60);}});
  else if(n.move==='muro')times(fury?2:1,.85,k=>{const gap=clamp(n.gap*(k?-1:1),-70,70);for(let x=-93;x<=93;x+=9.3)if(Math.abs(x-gap)>16)flat(x,s.route+98,0,-56);});
  else times(22,.09,k=>{const a=k*.62;for(const d of[0,Math.PI])flat(n.x,n.z+8,Math.sin(a+d)*48,Math.cos(a+d)*48);});
  if(u>=cfg.act){n.move=null;n.rest=(open?.55:.95)*tune('bosses.reload');}
 }
 // Paso de cada cuadro: aparece una sola vez, al llegar a la mitad del puerto.
 function step(s){if(s.blend>0||s.puerto||s.route<BOSS)return;spawn(s);}
 // ── Dibujo ── `v`: ctx, images, project, view, push, lens, s y el tiempo.
 function draw(v){
  const {s,ctx,images,project,view,push,t}=v;if(s.route<SEA[0]-160||s.blend>.5||!images.freighter)return;
  const sc=s.scroll?.z||0,seen=1-ease(s.blend*2.2),TAU=Math.PI*2;
  const flat=(img,src,[ax,ay],x,y,z,bias=0,paint)=>{const o={x,y,z},spot=project(o),d=view(x,y,z)[2];if(!spot||d<4)return;const k=v.lens()/d/4,high=src[3]*k;if(spot[1]-ay*k>ctx.canvas.height+20||spot[1]+high-ay*k<-20)return;push({depth:d+bias,paint(){ctx.save();ctx.globalAlpha=seen;ctx.imageSmoothingEnabled=false;ctx.translate(Math.round(spot[0]),Math.round(spot[1]));paint?.(k,false);ctx.drawImage(img,...src,-ax*k,-ay*k,src[2]*k+.6,src[3]*k+.6);paint?.(k,true);ctx.restore();}});};
  // Espuma: bigote de proa y estela en V, en guiones que se abren y se apagan.
  const wake=(k,half,bow,stern,seed,speed=1)=>{ctx.fillStyle='#e8f7f4';for(let i=0;i<54;i++){const u=(t*.42*speed+i*.618+seed)%1,side=i%2?1:-1,front=i%3===0;ctx.globalAlpha=seen*(1-u)*(front?.85:.6);const y=front?-bow+u*170:stern-10+u*190,x=side*(front?half*(.12+Math.min(1,u*1.5)*1.02)+u*16:half*(.25+.75*((i*7%10)/10))+u*34);ctx.fillRect(Math.round(x*k),Math.round(y*k),Math.max(2,(front?5:9)*k*(1+u)),Math.max(1,3.2*k));}ctx.globalAlpha=seen;};
  const shade=(k,w,h,dx,dy)=>{ctx.fillStyle='rgba(2,8,30,.42)';ctx.beginPath();ctx.ellipse(dx*k,dy*k,w*k,h*k,0,0,TAU);ctx.fill();};
  for(const [i,o]of SHIPS.entries())if(Math.abs(o.z-s.route)<170)flat(images.freighter,[o.kind*140,0,140,470],[70,236],o.x+Math.sin(t*.4+i)*.8,1,o.z,2,(k,after)=>{if(!after){shade(k,58,214,12,10);wake(k,54,222,214,i*.37);}});
  // Módulos del muelle: el mismo patrón avanza aunque la partida esté detenida.
  for(let q=Math.floor((s.route-140+sc)/MODULE);q<=Math.floor((s.route+150+sc)/MODULE);q++){
   const z=q*MODULE-sc,mid=z+MODULE/2;if(q*MODULE<PORT[0]||z>PORT[1])continue;
   flat(images.yard,[(q%3===2?1:0)*480,0,480,640],[0,320],QUAY,0,mid,30,(k,after)=>{if(after&&images.yard){ctx.fillStyle='#dff3f0';for(let i=0;i<34;i++){const y=(i/34-.5)*640,w=6+5*Math.sin(t*2.2+i*1.9+q);ctx.globalAlpha=seen*(.45+.4*Math.sin(t*1.7+i));ctx.fillRect(Math.round(-w*k),Math.round(y*k),Math.max(2,Math.round(w*k)),Math.max(2,Math.round(7*k)));}ctx.globalAlpha=seen;}});
   if(q%2===0)flat(images.freighter,[(q%3)*140,0,140,470],[70,236],DOCK,1,z+70,4,(k,after)=>{if(!after)shade(k,58,216,-10,8);});
   for(const [i,off]of [18,92,136].entries()){const slide=Math.sin(t*.3+q*1.7+i*2)*7;flat(images.crane,[0,0,440,130],[300,66],QUAY+20,17,z+off+slide,0,(k,after)=>{if(!after){ctx.globalAlpha=seen*.3;ctx.fillStyle='#04081c';ctx.fillRect(-286*k+22*k,14*k,410*k,30*k);ctx.globalAlpha=seen;}});}
  }
  const n=boss(s);if(!n||!images.duchess)return;
  const down=n.hp<=0,gone=down?ease((n.sunk-1.2)/4.4):0;
  flat(images.duchess,[down&&n.sunk>.5?220:0,0,220,560],[110,282],n.x+(down?Math.sin(n.sunk*9)*.5*(1-gone):0),1,n.z,1.5,(k,after)=>{
   if(!after){shade(k,92,262,16,12);wake(k,88,268,256,.2,down?1-gone:1.25);ctx.rotate(down?.06*gone:0);ctx.scale(1-.12*gone,1-.05*gone);ctx.globalAlpha=seen*(1-gone*.75);return;}
   if(n.flash>0&&!down){ctx.save();ctx.globalCompositeOperation='lighter';ctx.globalAlpha=.16;ctx.drawImage(images.duchess,0,0,220,560,-110*k,-282*k,220*k,560*k);ctx.restore();}
   const glow=(x,y,r,rgb,a)=>{ctx.save();ctx.globalCompositeOperation='screen';const g=ctx.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,'rgba('+rgb+','+a+')');g.addColorStop(1,'rgba('+rgb+',0)');ctx.fillStyle=g;ctx.fillRect(x-r,y-r,r*2,r*2);ctx.restore();};
   const wind=n.move?clamp(n.at/MOVES[n.move].wind):0,charging=n.move&&n.at<MOVES[n.move].wind;
   for(const q of n.parts){
    const x=q.x*4*k,y=-q.z*4*k*.98;
    if(q.kind==='gun'){const dead=q.hp<=0,cell=dead?Math.floor(t*8)%8:(Math.round(q.turn/(Math.PI/4))+8)%8,size=64*k*1.55;if(images.deckgun){ctx.drawImage(images.deckgun,cell*64,dead?64:0,64,64,x-size/2,y-size*.53,size,size);if(q.flash>0){ctx.save();ctx.globalCompositeOperation='lighter';ctx.globalAlpha=.7;ctx.drawImage(images.deckgun,cell*64,dead?64:0,64,64,x-size/2,y-size*.53,size,size);ctx.restore();}}if(!dead&&charging&&n.move==='salva')glow(x,y,(10+26*wind)*k*1.6,'214,140,255',.5+.4*wind);}
    else if(q.kind==='silo'){if(q.hp>0){if(charging&&n.move==='morteros')glow(x,y,(14+34*wind)*k*1.4,'255,150,90',.5+.45*wind);if(q.flash>0)glow(x,y,40*k,'255,240,220',.7);}else if(!down){ctx.fillStyle='rgba(18,14,18,.75)';ctx.beginPath();ctx.ellipse(x,y,25*k,23*k,0,0,TAU);ctx.fill();glow(x,y,34*k,'255,140,60',.35+.2*Math.sin(t*11+q.x));}}
    else if(!down){if(exposed(n))glow(x,y,(40+8*Math.sin(t*8))*k*1.4,'206,132,255',.55);if(charging&&['abanico','muro','espiral'].includes(n.move))glow(x,y,(20+48*wind)*k*1.4,'255,120,80',.4+.5*wind);if(q.flash>0)glow(x,y,60*k,'255,240,220',.8);}
   }
  });
 }
 const api={SEA,PORT,MODULE,QUAY,BOSS,SHIPS,GUNS,LAYOUT,HP,MOVES,PLANS,armor,guns,open,boss,alive,holding,build,tally,exposed,targets,spawn,damage,update,step,draw};
 if(node)module.exports=api;else root.ArcadeCenitPuerto=api;
})(typeof window!=='undefined'?window:globalThis);
