(function(root){
  'use strict';
  // Lo que ocurre en Puerto Cobalto: reparto, balas, explosiones, botín, los dos gigantes y el arma
  // de Cap sobre el puerto dibujado; y, encima, la mira y las marcas de peligro.
  const R=root.PuertoReglas,W=root.PuertoMundo,J=root.PuertoJefe,A=root.PuertoArmas,Atlas=root.PuertoAtlas,E=root.PuertoMotor,{M}=E,{sin,cos,PI,hypot,max,min,abs,floor}=Math;
  const clamp=(v,a=0,b=1)=>max(a,min(b,v)),lerp=(a,b,t)=>a+(b-a)*t,ease=t=>{t=clamp(t);return t*t*(3-2*t);},hash=W.hash,D=W.DECK;
  const paths={soldado:'assets/sprites/puerto-soldado.webp',granadero:'assets/sprites/puerto-granadero.webp',guardia:'assets/sprites/puerto-guardia.webp',jet:'assets/sprites/puerto-jet.webp',alien:'assets/sprites/puerto-alien.webp',capitan:'assets/sprites/puerto-capitan.webp',zombi:'assets/sprites/puerto-zombi.webp',obrero:'assets/sprites/puerto-obrero.webp',electrico:'assets/sprites/puerto-electrico.webp',robot:'assets/sprites/puerto-robot.webp',centinela:'assets/sprites/puerto-centinela.webp',civiles:'assets/sprites/puerto-civiles.webp',policias:'assets/sprites/puerto-policias.webp',cap:'assets/sprites/puerto-cap.webp'};
  const CELL=128,COLS=16,FOOT=118/128;
  // Cuadros por segundo de cada movimiento.
  const FPS={run:25,advance:21,charge:26,aim:14,fire:45,rise:24,hit:20,back:29,side:27,throw:17,drop:18,claw:19,cower:14,wave:14,rope:21,land:24,walk:26,lift:16.6,triumph:12};
  const HOT=[1,.72,.28],CYAN=[.35,.92,1],VIOLET=[.86,.42,1],RED=[1,.26,.18],GOLD=[1,.84,.4];
  function rect(kind,move,t){const a=Atlas[kind],m=a.moves[move]||a.moves.aim,n=floor(max(0,t)*(FPS[move]||14)),f=m[0]+(m[2]?n%m[1]:min(m[1]-1,n));return[(f%COLS)*CELL,floor(f/COLS)*CELL,CELL,CELL];}

  function create(stage,art){
    const {engine}=stage,put=(id,m,o)=>engine.draw(stage.parts[id],m,o);let bits=[],decals=[],time=0,texts=[],rings=[],kick=9,spin=0,spinRate=0,stride=0,down=0,last={shot:-9};
    const reset=()=>{bits=[];decals=[];texts=[];rings=[];kick=9;};
    const add=o=>{if(bits.length>520)bits.shift();bits.push({age:0,life:.6,g:0,vx:0,vy:0,vz:0,size:.2,grow:0,c:HOT,a:1,kind:1,drag:0,seed:1+hash(bits.length*3.7+time*61)*90,...o});};
    const around=(n,f)=>{for(let i=0;i<n;i++)f(i,hash(i*7.3+time*131),hash(i*3.1+time*77),hash(i*9.7+time*53));};
    // ── Fábrica de efectos ──
    const chips=(x,y,z,n,c,v=3,o={})=>around(n,(i,a,b,d)=>add({x,y,z,vx:(a-.5)*v*2,vy:b*v+.6,vz:(d-.5)*v*2,g:9,life:.45+a*.5,size:.035+.05*d,c,add:false,spin:a*9,vs:(b-.5)*16,...o}));
    const sparks=(x,y,z,n,c=HOT,v=5)=>around(n,(i,a,b,d)=>add({x,y,z,vx:(a-.5)*v*2,vy:b*v,vz:(d-.5)*v*2,g:8,life:.22+a*.3,size:.03+.03*b,c,drag:1.4}));
    const smoke=(x,y,z,n,r,o={})=>around(n,(i,a,b,d)=>add({kind:3,x:x+(a-.5)*r,y:y+(b-.4)*r*.6,z:z+(d-.5)*r,vx:(a-.5)*r*.8,vy:.5+b*1.1,vz:(d-.5)*r*.8,life:.9+a*.9,size:r*.34,grow:r*.6,c:[.36,.33,.40],a:.55,add:false,seed:i*13+a*50,vs:(b-.5)*1.4,...o}));
    function blast(x,y,z,r,c=HOT){const k=r/4;add({kind:0,x,y,z,life:.16,size:r*1.2,c:[1,.95,.8],a:1});add({kind:2,x,y,z,life:.42,size:r*.2,grow:r*3.4,c,a:.9});add({kind:7,x,y:max(y-.6,.05),z,life:.55,size:r*.3,grow:r*2.6,c,a:.6,flat:true});
      around(floor(9+7*k),(i,a,b,d)=>add({kind:5,x:x+(a-.5)*r*.5,y:y+(b-.3)*r*.35,z:z+(d-.5)*r*.5,vx:(a-.5)*r*1.5,vy:1+b*r*.7,vz:(d-.5)*r*1.5,life:.35+a*.4,size:r*(.16+.12*b),grow:r*.35,c:i%3?c:[1,.4,.16],a:.95,seed:i*17,vs:(d-.5)*3,drag:2}));
      smoke(x,y+.4,z,floor(5+5*k),r*.7,{life:1.5});sparks(x,y,z,floor(12+10*k),GOLD,3+r*1.2);chips(x,y,z,floor(6+6*k),[.22,.20,.26],3+r*.6,{size:.07,life:1.1});}
    const say=(text,x,y,z,c='#fff4d0',o={})=>{texts.push({text,x,y,z,c,age:0,life:1.1,size:13,...o});if(texts.length>14)texts.shift();};
    // ── Sucesos de las reglas → efectos ──
    function react(v,s){
      const {x,y,z}=v;switch(v.id){
        case'shot':kick=0;last.gun=v.gun;break;
        case'tracer':last.to=[x,y,z];if(muzzle){const c=v.gun==='laser'?CYAN:v.gun==='super'?GOLD:HOT;add({beam:[muzzle.slice(),[x,y,z]],life:v.gun==='laser'?.11:.055,size:v.gun==='laser'?.045:.02,c,a:v.gun==='laser'?1:.8});}break;
        case'dust':chips(x,y,z,5,[.62,.56,.56],1.6);add({kind:3,x,y,z,life:.5,size:.12,grow:.7,c:[.62,.56,.58],a:.5,add:false,seed:time*40%97});sparks(x,y,z,3);decals.push({x,y,z,age:0});if(decals.length>26)decals.shift();break;
        case'metal':sparks(x,y,z,8,GOLD);add({kind:0,x,y,z,life:.09,size:.5,c:HOT});break;
        case'chip':chips(x,y,z,6,v.kind==='barril'?[.8,.34,.2]:[.62,.42,.24],2.4);break;
        case'flesh':{const c={alien:[.62,.95,.62],capitan:[.62,.95,.62],coloso:[.80,.42,.95],robot:GOLD,centinela:GOLD,zombi:[.52,.66,.42],obrero:[.52,.66,.42],electrico:CYAN}[v.kind]||[.96,.86,.62];if(v.kind==='robot'||v.kind==='centinela')sparks(x,y,z,8,GOLD);else chips(x,y,z,v.kind==='coloso'?9:6,c,v.kind==='coloso'?5:2.4,{size:v.kind==='coloso'?.13:.045});add({kind:0,x,y,z,life:.08,size:v.kind==='coloso'?1.6:.42,c:[1,.95,.8]});break;}
        case'shield':sparks(x,y,z,10,CYAN);add({kind:2,x,y,z,life:.22,size:.2,grow:2.4,c:CYAN});say('ESCUDO',x,y+1,z,'#9fdcff',{size:10,life:.5});break;
        case'kill':{const m=['robot','centinela'].includes(v.kind);if(m){blast(x,y-.3,z,1.7);chips(x,y,z,14,[.5,.54,.62],4,{size:.08,life:1.2});}else if(v.kind==='electrico'){sparks(x,y,z,20,CYAN,6);add({kind:0,x,y,z,life:.25,size:2.4,c:CYAN});}else smoke(x,y-1.1,z,3,.7,{a:.35});say((v.head?'¡A LA CABEZA! ':'')+'+'+v.points,x,y+.9,z,v.head?'#ffd24a':'#fff4d0',{size:v.head?15:12});break;}
        case'break':if(v.kind==='barril')break;chips(x,y,z,18,v.kind==='armas'?[.42,.5,.30]:[.70,.47,.27],3.6,{size:.11,life:1.1});smoke(x,y,z,3,.8,{a:.4});break;
        case'glass':around(26,(i,a,b,d)=>add({x:x+(v.face==='s'?(a-.5)*v.w:0),y:y+b*v.h,z:z+(v.face==='s'?.1:(a-.5)*v.w),vx:(a-.5)*3,vy:d*1.6,vz:.6+b*2.4,g:9,life:.8+d*.5,size:.05+.07*a,c:[.72,.9,1],add:i%3===0,spin:a*9,vs:(b-.5)*22,tall:1.7}));break;
        case'boom':blast(x,y,z,v.r);break;case'burst':blast(x,y,z,max(1.4,v.r*.8));break;
        case'crash':smoke(x,.3+y,z,v.big?16:9,v.big?4.6:3,{life:1.7,c:[.56,.50,.52]});add({kind:7,x,y:max(.06,y-.5),z,life:.7,size:1,grow:v.big?14:8,c:[.9,.8,.7],a:.7,flat:true});chips(x,y+.4,z,18,[.5,.44,.46],6,{size:.12,life:1.2});sparks(x,y+.3,z,18,GOLD,8);break;
        case'patrol':blast(x,1,z,3);say('PATRULLA PERDIDA',x,3,z,'#ff9a7a',{size:11});break;
        case'thud':smoke(x,y+.1,z,3,.7,{a:.4,life:.6});break;
        case'cop':add({kind:6,x:x+.2,y:y+.1,z:z-.4,life:.06,size:.5,c:HOT});add({beam:[[x+.2,y,z-.5],[J.COLOSSUS.at[0]+hash(time)*3-1.5,5+hash(time*3)*6,J.COLOSSUS.at[2]+3]],life:.06,size:.03,c:HOT,a:.7});break;
        case'innocent':say('−'+v.fine+' MONEDAS',x,y+.5,z,'#ff6a5a',{size:17,life:1.7});add({kind:2,x,y:y-.4,z,life:.5,size:.4,grow:3,c:RED});break;
        case'saved':say('A SALVO +'+v.amount,x,y,z,'#9dffb0',{size:12});break;
        case'keg':say('¡EN LA CARA!',x,y+1,z,'#ffd24a',{size:16});break;
        case'chiefDown':blast(x,y,z,3.4);say(v.name+' ABATIDO',x,y+2,z,'#ffd24a',{size:17,life:2});break;
        case'intercept':say('+80',x,y,z,'#8df0ff');break;
        case'slam':{const e=R.eyeOf(s);chips(e[0]+1,D+1,e[2]-5,30,[.62,.58,.5],7,{size:.14,life:1.1});add({kind:7,x:e[0]+1,y:D+.1,z:e[2]-5,life:.6,size:1,grow:15,c:GOLD,a:.8,flat:true});break;}
        case'part':{const q=s.boss.view?.stumps?.[v.part];if(q){blast(...q,5.5);blast(q[0]+1.5,q[1]-1,q[2]+1,3);}say(v.name.toUpperCase()+' DESTRUIDO',q?.[0]??x,(q?.[1]??y)+2.4,q?.[2]??z,'#ffd24a',{size:16,life:2});break;}
        case'crack':{const q=s.boss.view?.spots?.[v.part];if(q){smoke(q[0],q[1],q[2]+1,6,2.4);sparks(q[0],q[1],q[2]+1.4,22,GOLD,8);}break;}
        case'bossBlast':{const t=s.boss.view?.torso;if(t)blast(t[0]+(hash(time*3)-.5)*13,t[1]+(hash(time*5)-.3)*11,t[2]+4,3.5+hash(time)*3);break;}
        case'giantDown':case'giantHurt':{const h=s.giant?.view?.spots.head;if(h)chips(h[0],h[1],h[2],22,[.80,.42,.95],8,{size:.2,life:1.2});break;}
        case'giantGone':{const q=J.COLOSSUS.at;around(40,(i,a,b,d)=>add({kind:0,x:q[0]+(a-.5)*14,y:b*2,z:q[2]+(d-.5)*8,vy:2+b*4,life:1+a,size:.3+.4*d,c:VIOLET}));break;}
        case'stick':say('PEGADA',s.rockets.at(-1)?.x??0,(s.rockets.at(-1)?.y??0)+.8,s.rockets.at(-1)?.z??0,'#ffd24a',{size:10,life:.5});break;
        case'beam':last.beam=time;break;
      }
    }
    let muzzle=null;
    function tick(s,dt){
      time+=dt;kick+=dt;spinRate=lerp(spinRate,kick<.16&&last.gun==='super'?34:0,min(1,dt*7));spin+=spinRate*dt;
      for(const b of bits){b.age+=dt;if(b.beam)continue;const k=b.drag?Math.exp(-b.drag*dt):1;b.vx*=k;b.vz*=k;b.vy=b.vy*k-b.g*dt;b.x+=b.vx*dt;b.y+=b.vy*dt;b.z+=b.vz*dt;b.size+=b.grow*dt;b.spin=(b.spin||0)+(b.vs||0)*dt;}
      bits=bits.filter(b=>b.age<b.life);for(const t of texts)t.age+=dt;texts=texts.filter(t=>t.age<t.life);for(const d of decals)d.age+=dt;decals=decals.filter(d=>d.age<7);
      // Estelas y humo que no dependen de un golpe.
      for(const b of s.shells){if(b.kind==='missile'&&hash(b.id+time*97)<.55)add({kind:3,x:b.x,y:b.y,z:b.z,life:.7,size:.16,grow:.7,c:[.72,.68,.72],a:.6,add:false,seed:time*60%97});}
      for(const r of s.rockets)if(!r.limpet&&!r.stuck)add({kind:3,x:r.x,y:r.y,z:r.z,life:.5,size:.09,grow:.6,c:[.8,.76,.78],a:.6,add:false,seed:time*60%97});
      if(s.boss?.view&&!s.boss.gone)for(const id of Object.keys(s.boss.parts)){const p=s.boss.parts[id],q=p.dead?s.boss.view.stumps[id]:p.hp<p.max*.5?s.boss.view.spots[id]:null;if(q&&hash(time*61+id.length*7)<dt*(p.dead?9:5)){smoke(q[0],q[1],q[2]+1,1,2.2,{life:2.2,vy:2.4});if(p.dead&&hash(time*19)<.4)sparks(q[0],q[1],q[2]+1,7,GOLD,5);}}
      for(const i of s.wrecked){const c=W.POLICE[i];if(c&&s.stop<7&&hash(time*41+i*9)<dt*7){smoke(c[0],1,c[1],1,1.7,{life:2.4,vy:1.8,c:[.22,.2,.26]});}}
    }

    // ── Reparto ──
    function person(kind,move,t,x,y,z,o={}){const a=Atlas[kind];engine.figure(art[a.sheet],rect(kind,move,t),x,y,z,R.BIG*(o.big||R.HERO),{footX:.5,footY:FOOT,...o});}
    // De perfil se refleja según corre; de frente, según el lado de la pantalla: todos se vuelven hacia Cap.
    const look=n=>R.look(n),mirrored=(n,move)=>move==='run'?!n.flip:!!n.west!==(Atlas[look(n)].face===-1);
    // La boca del arma, medida sobre el dibujo de frente y llevada al mundo en el plano de la pantalla.
    const muzzleOf=n=>{const t=Atlas[look(n)].tip||[64,74],k=R.BIG*n.big/CELL,u=(mirrored(n,n.anim)?64-t[0]:t[0]-64)*k,yaw=stage.view.yaw;return[n.x+cos(yaw)*u,n.y-n.sink+(118-t[1])*k,n.z+sin(yaw)*u];};
    function cast(s){
      const eye=R.eyeOf(s),near=(x,y,z,k)=>{const dx=eye[0]-x,dz=eye[2]-z,l=hypot(dx,dz)||1;return[x+dx/l*k,y,z+dz/l*k];};
      for(const n of s.enemies){const flash=n.hurt>.09,o={flip:mirrored(n,n.anim),big:n.big,glow:flash?[1,1,1,-.55]:undefined};
        if(n.hp<=0){o.alpha=1-ease((n.age-1.35)/.5);if(R.KINDS[n.kind].air)smokeTrail(n);}
        // Agachado: solo se hunde; al trepar, la propia animación sube.
        if(R.KINDS[n.kind].chief&&!o.glow)o.tint=[1.12,.86,.82];
        person(look(n),n.anim,n.hp<=0?n.age:n.frame,n.x,n.y-(n.how==='climb'&&n.hp>0?0:n.sink),n.z,o);
        // Láser del tirador: tiembla al buscar y se clava justo antes de disparar.
        if(R.KINDS[n.kind].sniper&&n.hp>0&&n.state==='aim'){const u=clamp(n.t/n.tell),q=near(...muzzleOf(n),.4),w=(1-u)*.5,cam=stage.view,to=[eye[0]+cos(cam.yaw)*(.16+w*sin(time*5+n.id)),eye[1]-.30+w*.4*cos(time*6.3+n.id),eye[2]+sin(cam.yaw)*(.16+w*sin(time*5+n.id))];for(let i=0,a=q;i<7;i++){const v=(i+1)/7.6,b=q.map((p,j)=>lerp(p,to[j],v)),far=hypot(b[0]-cam.x,b[1]-cam.y,b[2]-cam.z);engine.beam(a,b,.0011*(1+u)*far,RED,.5+.5*u);a=b;}engine.spark(0,...q,.35+1.1*u,RED,.95);if(u>.8&&floor(time*24)%2)engine.spark(2,...q,.7,[1,.9,.8],1);}
        if(n.keg&&n.hp>0){const q=R.kegAt(n),j=.04*sin(time*30);put('barril',M.chain(M.move(q[0]+j,q[1]-.45,q[2]),M.rz(.25+j),M.scale(1.25)));engine.spark(0,...near(...q,.7),.9+.3*sin(time*20),RED,.6);}
        if(n.flash>0){const q=near(...muzzleOf(n),.5),c=n.kind==='alien'||n.kind==='capitan'?VIOLET:n.kind==='electrico'?CYAN:HOT;engine.spark(6,...q,.55*n.big,c,1,{seed:floor(time*40)});engine.spark(0,...q,1.3,c,.7);}
        if(n.kind==='electrico'&&n.hp>0){const q=[n.x,n.y+1.1,n.z];for(let i=0;i<2;i++)if(hash(floor(time*16)+i*7+n.id)>.5)bolt(near(q[0]+(hash(time+i)-.5)*.8,q[1]+.8,q[2],.3),near(q[0]+(hash(time*2+i)-.5)*1,q[1]-.8,q[2],.3),CYAN,.02,5);if(n.state==='aim')engine.spark(0,...near(n.x,n.y+1.3,n.z,.5),.5+n.t*.9,CYAN,.9);}}
      for(const n of s.civils){const a=n.state==='down'?'back':n.state==='run'?'run':n.state==='wave'?'wave':n.mode==='cower'?'cower':'aim';person(n.kind,a,n.t,n.x,n.y,n.z,{flip:mirrored(n,a),alpha:n.state==='down'?1-ease((n.age-2)/.6):1});}
      for(const p of s.police){const a=p.state==='down'?'side':p.state==='flee'?'run':p.state==='fire'?'fire':'aim';person(p.kind,a,p.state==='down'?p.age:p.t+p.id*.3,p.x,p.y,p.z,{flip:a==='run'?p.x<=2:a==='side'&&p.id%2===1,alpha:p.state==='down'?1-ease((p.age-1.8)/.6):1});}
    }
    const smokeTrail=n=>{if(hash(time*50+n.id)<.4)add({kind:3,x:n.x,y:n.y+.8,z:n.z,life:.7,size:.2,grow:.8,c:[.25,.23,.28],a:.6,add:false,seed:time*50%97});};
    function bolt(a,b,c,w,n){let q=a;for(let i=1;i<=n;i++){const u=i/n,r=i===n?0:.16*hypot(b[0]-a[0],b[1]-a[1],b[2]-a[2])/n*2,p=a.map((v,k)=>lerp(v,b[k],u)+(hash(floor(time*30)*3+i*7+k*13)-.5)*r*2);engine.beam(q,p,w,c,1);q=p;}}
    function props(s){
      for(const i of s.items)if(i.hp>0){const j=i.hurt>0?.05*sin(time*90):0;put(i.kind,M.chain(M.move(i.x+j,i.y,i.z),M.ry(hash(i.id*3.3)*.9-.45)),i.hurt>.06?{glow:[1,1,1,-.45]}:undefined);}
      for(const g of s.glass)if(g.broken)put('vidrioRoto',M.chain(M.move(g.x,g.y,g.z),M.ry(g.face==='w'?-PI/2:0),M.move(0,0,.02),M.scale(g.w,g.h,1)));
      for(const l of s.loot){let p=[l.x,l.y+.08*sin(time*4+l.id),l.z],k=1;if(l.fly){const e=[stage.view.x,stage.view.y-.35,stage.view.z],u=ease(l.fly/.45);p=p.map((v,i)=>lerp(v,e[i],u)+(i===1?sin(u*PI)*.7:0));k=1-.75*u;}put('botin_'+l.kind,M.chain(M.move(...p),M.ry(time*3),M.scale(k)));engine.spark(0,...p,.8*k,GOLD,.45);}
      if(s.stop>1&&s.stop<9)W.POLICE.forEach(([x,z,yaw],i)=>put(s.wrecked.includes(i)?'patrullaRota':'patrulla',M.chain(M.move(x,0,z),M.ry(yaw))));
      for(const i of s.wrecked)if(s.stop<8){const [x,z]=W.POLICE[i];for(let k=0;k<4;k++)engine.spark(5,x+(k-1.5)*.5,.9+.12*sin(time*9+k),z+.3*sin(k*4),.42+.08*sin(time*13+k*2),[1,.5,.16],.95,{tall:1.5,seed:floor(time*18)+k*11});stage.lamp(x,1.6,z,8,[1,.5,.2],1+.2*sin(time*17+i),0);}
      for(const d of s.debris)put(d.kind+d.tint,d.kind==='plancha'?M.chain(M.move(d.x,d.y,d.z),M.ry(d.yaw),M.rx(d.still?.06:d.turn)):M.chain(M.move(d.x,d.y,d.z),M.ry(d.yaw)),{tint:[.86,.82,.82]});
      // La carga de la segunda grúa cuelga de su gancho mientras nadie lo rompa.
      if(R.hung(s)||s.stop===6&&s.phase==='walk'){const [x,y,z]=R.HOOK,sway=.05*sin(time*.9),X=x+sway*4;put('caja3',M.chain(M.move(X,y-3.7,z),M.rz(sway*.5)));for(const a of [-1,1])for(const b of [-1,1])engine.beam([X,y,z],[X+a*4.6,y-1.1,z+b*1.1],.04,[.12,.1,.14],1,false);engine.beam([x,23.4,z],[X,y,z],.07,[.12,.1,.14],1,false);engine.spark(0,X,y,z+.6,.9,GOLD,.55+.3*sin(time*6));}
      if(s.fall){const f=s.fall;if(f.t<f.dur)put('caja3',M.chain(M.move(f.x,f.y,f.z),M.rz(.5*f.t),M.rx(.12*f.t)));else put('cajaRota',M.chain(M.move(f.x,0,f.z),M.ry(.18)));if(f.t<.7)for(const k of [-1,1])engine.beam([f.x+k,22,f.z],[f.x+k*1.6,22-6*f.t,f.z+sin(f.t*9)],.04,[.12,.1,.14],1,false);}
      for(const d of decals)engine.spark(0,d.x,d.y,d.z,.07,[.08,.06,.1],.8*(1-ease((d.age-5)/2)),{add:false});
    }
    function projectiles(s){
      for(const b of s.shells){const p=[b.x,b.y,b.z],q=[b.px??b.x,b.py??b.y,b.pz??b.z];
        if(b.kind==='bullet'){const l=hypot(p[0]-q[0],p[1]-q[1],p[2]-q[2])||1,t=p.map((v,i)=>v-(p[i]-q[i])/l*1.5);engine.beam(t,p,.035,b.hits?[1,.42,.2]:HOT,1);engine.spark(0,...p,b.hits?.5:.3,b.hits?[1,.3,.16]:HOT,.9);}
        else if(b.kind==='plasma'){engine.spark(0,...p,.75,VIOLET,.95);engine.spark(0,...p,.3,[1,.9,1],1);engine.spark(2,...p,.3+.08*sin(time*30),CYAN,.8,{spin:time*9});}
        else if(b.kind==='rayo'){bolt(b.from,p,CYAN,.035,7);engine.spark(0,...p,.7,CYAN,1);}
        else if(b.keg){put('barril',M.chain(M.move(...p),M.rx(b.t*7),M.rz(b.t*5),M.move(0,-.45,0),M.scale(1.2)),b.hurt>0?{glow:[1,1,1,-.6]}:undefined);engine.spark(5,p[0],p[1]+.3,p[2],.4,[1,.6,.2],.9,{seed:floor(time*24)});engine.spark(0,...p,1,RED,.6);}
        else if(b.kind==='grenade'){put('lapa',M.chain(M.move(...p),M.rx(time*9),M.rz(time*7),M.scale(3.4)),b.hurt>0?{glow:[1,1,1,-.6]}:undefined);engine.spark(0,...p,.7+.25*sin(time*24),RED,.85);}
        else if(b.kind==='missile'){const d=p.map((v,i)=>v-q[i]),l=hypot(...d)||1,back=p.map((v,i)=>v-d[i]/l*.8);put('misil',M.mul(J.align(back,p,1,4.2),M.chain(M.rx(PI/2),M.move(0,0,.13),M.scale(1,1,1),M.move(0,0,-.13))),b.hurt>0?{glow:[1,1,1,-.6]}:undefined);engine.spark(5,...back,.42,[1,.6,.2],1,{seed:floor(time*30)+b.id});engine.spark(0,...p,1.1,RED,.6);}
        else if(b.kind==='container'){put('caja'+(b.tint||0),M.chain(M.move(...p),M.ry(b.seed+b.t*2.4),M.rx(b.t*3.1),M.move(0,-1.3,0),M.scale(.92)),b.hurt>0?{glow:[1,1,1,-.4]}:undefined);}}
      for(const r of s.rockets){if(r.limpet){put('lapa',M.chain(M.move(r.x,r.y,r.z),M.rx(r.stuck?0:r.t*15),M.scale(2.6)));engine.spark(0,r.x,r.y,r.z,.4+.3*sin(time*46),RED,.9);}
        else{const t=r.trail.at(-1)||r.from,d=[r.x-t[0],r.y-t[1],r.z-t[2]],l=hypot(...d)||1,h=[r.x+d[0]/l*.5,r.y+d[1]/l*.5,r.z+d[2]/l*.5];put('misil',M.mul(J.align([r.x,r.y,r.z],h,.5,2.2),M.rx(PI/2)));engine.spark(5,r.x,r.y,r.z,.3,[1,.66,.24],1,{seed:floor(time*30)});engine.spark(0,r.x,r.y,r.z,.9,HOT,.8);}}
    }
    function giants(s){
      const g=R.giantPose(s);if(g){for(const [k,m,o]of g.draws)put(k,m,o);for(const q of g.eyes)engine.spark(0,...q,1.2,CYAN,.75);for(const q of g.gems)engine.spark(0,...q,1.1,CYAN,.5);if(s.giant.held)put('caja'+s.giant.tint,M.chain(M.move(g.hand[0],g.hand[1]-1.7,g.hand[2]+.4),M.ry(.5+.2*sin(time*2)),M.rz(.10*sin(time*3)),M.scale(.92)));if(s.giant.mode==='throw'&&s.stop===5&&s.giant.t<1.9)engine.spark(0,...g.mouth,2.4,VIOLET,.6);}
      const b=R.bossPose(s);if(b){const boss=s.boss,m=boss.move;for(const [k,q,o]of b.draws)put(k,q,o);
        const eyeOn=!boss.parts.visor.dead;if(eyeOn)engine.spark(0,...b.eye,3.2+.3*sin(time*5),[1,.42,.16],.7);if(boss.parts.plateL.dead&&boss.parts.plateR.dead&&!boss.parts.core.dead){engine.spark(0,...b.core,3.6+.5*sin(time*8),[1,.66,.24],.9);stage.lamp(...b.core,16,[1,.6,.25],1.2,0);}
        // Agua que rompe contra el casco del robot.
        for(let i=0;i<14;i++){const a=i/14*2*PI+time*.2,u=(time*.7+hash(i))%1,r=5.4+u*3+(b.rise<1?3:0);engine.spark(3,b.water[0]+cos(a)*r,b.water[1]+.4+sin(u*PI)*(b.rise<1||boss.down?5:.9),b.water[2]+sin(a)*r*.8,.9+u*1.4,[.62,.78,.92],.42*(1-u),{add:false,seed:i*7});}
        for(let i=0;i<3;i++){const u=(time*.35+i/3)%1;engine.spark(7,b.water[0],b.water[1]+.35,b.water[2],4+u*15,[.6,.8,1],.45*(1-u),{flat:true});}
        if(m.held&&b.claw)put('caja'+m.tint,M.chain(M.move(...b.claw),M.ry(.4),M.move(0,-1.3,0)));
        if(m.id==='cannon'&&b.muzzle){const c=b.charge;if(c>0&&m.t<1.9){engine.spark(0,...b.muzzle,1+c*4.4,CYAN,.9);engine.spark(2,...b.muzzle,5.5*(1-c)+.6,CYAN,.9,{spin:time*3});for(let i=0;i<9;i++){const u=(time*1.9+hash(i*3))%1,a=hash(i*7)*6.3,r=(1-u)*5;engine.spark(0,b.muzzle[0]+cos(a)*r,b.muzzle[1]+sin(a)*r,b.muzzle[2]+(1-u)*2,.28,CYAN,u);}stage.lamp(...b.muzzle,22,CYAN,c*1.8,0);}
          if(m.t>=1.9&&m.t<2.4){const k=1-(m.t-1.9)/.5,e=R.eyeOf(s),to=b.muzzle.map((v,i)=>v+(e[i]+(i===1?1.1:i===0?.5:0)-v)*1.15);engine.beam(b.muzzle,to,1.5*k,CYAN,.9);engine.beam(b.muzzle,to,.6*k,[1,1,1],1);engine.spark(0,...b.muzzle,6*k,CYAN,1);stage.lamp(e[0],e[1]+1,e[2]-3,20,CYAN,2*k,0);}}
        if(m.id==='sweep'){const o=eyeOn?b.eye:b.core;if(m.t<1.3)engine.spark(0,...o,1.5+b.charge*4,RED,1);else if(m.x!=null){const e=R.eyeOf(s),yaw=stage.view.yaw,to=[e[0]+cos(yaw)*m.x*7+sin(yaw)*1.4,e[1]+.02,e[2]+sin(yaw)*m.x*7-cos(yaw)*1.4],far=o.map((v,i)=>v+(to[i]-v)*1.02);engine.beam(o,far,.34,RED,1);engine.beam(o,far,.13,[1,.9,.8],1);engine.spark(0,...far,1.1,RED,1);engine.spark(0,...o,3.4,RED,1);if(hash(time*37)<.7)sparks(...far,3,HOT,4);}}
        if(boss.stun>0)for(let i=0;i<3;i++)if(hash(floor(time*14)+i)>.4)bolt([b.torso[0]-5+i*4,b.torso[1]+4,b.torso[2]+3.6],[b.torso[0]-3+i*3,b.torso[1]-3,b.torso[2]+3.9],CYAN,.08,6);}
    }
    // Lo que estalla pegado a la cámara se deshace: nunca tapa la vista.
    function particles(){for(const b of bits){const u=b.age/b.life;let a=b.a*(u<.12&&b.kind===3?u/.12:1-u*u);const cam=stage.view,near=b.flat||b.beam?0:clamp((b.size*(b.kind===1&&b.size>.02?5:1)/max(.01,hypot(b.x-cam.x,b.y-cam.y,b.z-cam.z))-.16)/.22);if(near>=1)continue;a*=1-near;if(b.beam){engine.beam(b.beam[0],b.beam[1],b.size*(1-u*.6),b.c,a);if(b.size>.04)engine.beam(b.beam[0],b.beam[1],b.size*.4,[1,1,1],a);continue;}engine.spark(b.kind,b.x,b.y,b.z,b.size,b.c,a,{add:b.add,spin:b.spin,seed:b.seed,tall:b.tall,flat:b.flat});}}
    function weapon(s){
      if(s.mode==='down')down=min(1,down+.04);else down=0;
      const g=s.guns[s.gun],cam=stage.view,v={gun:g.id,cam,cursor:s.cursor,since:s.time-(s.fired??-9),reload:s.reloading>0?1-s.reloading/s.reload:null,swap:down||(s.swap>0?abs(sin(PI*clamp(s.swap/.3)))*.8:0),cover:s.cover*.8,walk:s.phase==='walk'?s.leg*W.legs[s.stop].length*2.5/PI:0,thrown:s.thrown>0?1-s.thrown/.55:null,spin,loaded:s.clips[s.gun]},q=A.pose(v,time);
      for(const [k,m,o]of q.draws)put(k,m,o);muzzle=q.muzzle;
      if(v.since<.075&&s.mode!=='down'){const c=g.id==='laser'?CYAN:HOT,k=g.pellets?1.5:g.rocket?1.7:g.id==='super'?1.25:1;engine.spark(6,...q.muzzle,.052*k*(1+hash(time*60)*.5),c,1,{seed:floor(time*60),spin:hash(floor(time*60))*6});engine.spark(0,...q.muzzle,.2*k,c,.8);stage.lamp(...q.muzzle,9,c,1.5*k,0);}
      if(g.id!=='laser'&&!g.rocket&&v.since<.35&&s.shotSerial!==last.serial){last.serial=s.shotSerial;const y=cam.yaw;add({kind:1,x:q.eject[0],y:q.eject[1],z:q.eject[2],vx:cos(y)*1.3,vz:sin(y)*1.3,vy:1.4,g:7,life:.5,size:.006,tall:2.2,c:[.96,.76,.34],add:false,spin:1,vs:24});}
    }
    function draw(s,cam,o={}){
      stage.draw(s,cam,()=>{props(s);cast(s);projectiles(s);giants(s);particles();if(o.weapon!==false)weapon(s);o.extra?.(api);});
    }
    // ── Mira y marcas sobre la imagen ──
    function overlay(c,s,o={}){
      const at=(x,y,z)=>R.screen(s,x,y,z);c.save();c.lineJoin='round';c.textAlign='center';
      if(s.mode==='play'&&s.phase==='fight'){
        // Quien va a acertar: aro que se cierra del amarillo al rojo.
        for(const n of s.enemies){if(n.hp<=0||!n.deadly)continue;const k=R.KINDS[n.kind],q=at(n.x,n.y-n.sink+1.2*n.big,n.z);if(!q)continue;const u=n.state==='claw'?clamp(n.t/.62):n.state==='aim'?clamp(n.t/((k.lob?.72:k.tell)*s.scale.reload)):1,r=max(12,q.k*.62)*(1.9-u*.9),hot=u>.62;c.strokeStyle='#170d1c';c.lineWidth=5;c.beginPath();c.arc(q.x,q.y,r,0,7);c.stroke();c.strokeStyle=hot?'#ff3b2c':'#ffc93a';c.lineWidth=2.5;c.beginPath();c.arc(q.x,q.y,r,-PI/2,-PI/2+2*PI*max(.08,u));c.stroke();if(hot){c.fillStyle='#ff3b2c';for(let i=0;i<4;i++){const a=i*PI/2+PI/4;c.beginPath();c.moveTo(q.x+cos(a)*(r-1),q.y+sin(a)*(r-1));c.lineTo(q.x+cos(a+.16)*(r+8),q.y+sin(a+.16)*(r+8));c.lineTo(q.x+cos(a-.16)*(r+8),q.y+sin(a-.16)*(r+8));c.fill();}}}
        for(const b of s.shells)if(b.hp>0){const q=at(b.x,b.y,b.z);if(!q)continue;const r=max(11,min(90,q.k*(b.kind==='container'?1.7:.55))),l=r*.45;c.strokeStyle='#130c18';c.lineWidth=5;for(let i=0;i<2;i++){c.beginPath();for(const a of [-1,1])for(const e of [-1,1]){c.moveTo(q.x+a*r,q.y+e*(r-l));c.lineTo(q.x+a*r,q.y+e*r);c.lineTo(q.x+a*(r-l),q.y+e*r);}c.stroke();c.strokeStyle='#6ff0ff';c.lineWidth=2;}}
        for(const n of s.civils)if(n.state!=='down'&&!n.left){const q=at(n.x,n.y+(n.low?1.5:2.2),n.z);if(!q||q.x<10||q.x>950)continue;const e=R.eyeOf(s),far=hypot(n.x-e[0],n.z-e[2]);if(s.enemies.some(m=>{if(m.hp<=0||hypot(m.x-e[0],m.z-e[2])>far)return false;const p=at(m.x,m.y+1.2,m.z);return p&&abs(p.x-q.x)<p.k*.7;}))continue;const y=q.y-8+2*sin(time*5);c.font='bold 10px Consolas,monospace';c.lineWidth=3;c.strokeStyle='#0c2415';c.fillStyle='#8dffa6';c.strokeText('CIVIL',q.x,y);c.fillText('CIVIL',q.x,y);c.beginPath();c.moveTo(q.x-5,y+4);c.lineTo(q.x+5,y+4);c.lineTo(q.x,y+9);c.closePath();c.fill();}
        // Blancos que no son enemigos: gancho, bidón en alto y el primer objeto de cada clase bajo la mira.
        const mark=(p,r3,text,color='#ffd24a')=>{const q=at(...p);if(!q||q.x<0||q.x>960)return;const r=max(13,q.k*r3),l=r*.5;c.strokeStyle='#130c18';c.lineWidth=5;for(let i=0;i<2;i++){c.beginPath();for(const a of [-1,1])for(const e of [-1,1]){c.moveTo(q.x+a*r,q.y+e*(r-l));c.lineTo(q.x+a*r,q.y+e*r);c.lineTo(q.x+a*(r-l),q.y+e*r);}c.stroke();c.strokeStyle=color;c.lineWidth=2;}
          c.font='bold 11px Consolas,monospace';c.lineWidth=4;c.strokeStyle='#130c18';c.fillStyle=color;const x=clamp(q.x,130,830),y=q.y-r-8<60?q.y+r+16:q.y-r-8;c.strokeText(text,x,y);c.fillText(text,x,y);};
        if(R.hookable(s))mark(R.HOOK.slice(0,3),.9,'DISPARA AL GANCHO');
        for(const n of s.enemies){if(n.keg&&n.hp>0)mark(R.kegAt(n),.75,'¡REVIENTA EL BIDÓN!','#ff8a5a');else if(R.KINDS[n.kind].sniper&&n.hp>0&&n.state==='aim'&&!s.known?.sniper)mark([n.x,n.y-n.sink+1.2,n.z],.9,'TIRADOR · DERRÍBALO O CÚBRETE','#ff8a5a');}
        const TIP={barril:'EXPLOTA',cajon:'RÓMPELO · SUMINISTROS',armas:'RÓMPELA · MUNICIÓN'};let tip=null,best=64;
        for(const i of s.items)if(i.hp>0&&!s.known?.[i.kind]){const q=at(i.x,i.y+.5,i.z);if(!q)continue;const d=hypot(q.x-s.cursor.x,q.y-s.cursor.y);if(d<best){best=d;tip=i;}}
        if(tip)mark([tip.x,tip.y+.45,tip.z],.6,TIP[tip.kind]);
        // Piezas del jefe que toca romper, con su vida.
        const b=R.bossPose(s);if(b&&s.boss.rise>=1&&!s.boss.dead)for(const id of R.STAGES[s.boss.stage]||[]){const p=s.boss.parts[id],q0=b.spots[id];if(p.dead||!q0)continue;const q=at(q0[0],q0[1],q0[2]);if(!q)continue;const r=max(16,q.k*q0[3]*.92),w=44,x=q.x-w/2,y=q.y+r+5;c.strokeStyle='#ffd24a';c.globalAlpha=.65+.3*sin(time*6);c.lineWidth=2;c.beginPath();for(let i=0;i<4;i++){const a=i*PI/2+.35+time*.4;c.moveTo(q.x+cos(a)*r,q.y+sin(a)*r);c.arc(q.x,q.y,r,a,a+.86);}c.stroke();c.globalAlpha=1;c.fillStyle='#150d1a';c.fillRect(x-1,y-1,w+2,6);c.fillStyle=p.hp/p.max<.34?'#ff5a3c':'#ffd24a';c.fillRect(x,y,w*p.hp/p.max,4);}
        if(R.giantOpen(s)&&!s.giant.gone){const g=R.giantPose(s),h=g?.spots.head,q=h&&at(...h);if(q){const r=q.k*h[3]*.9;c.strokeStyle='#ffd24a';c.lineWidth=2;c.beginPath();for(let i=0;i<4;i++){const a=i*PI/2+.35+time*.4;c.moveTo(q.x+cos(a)*r,q.y+sin(a)*r);c.arc(q.x,q.y,r,a,a+.86);}c.stroke();}}
      }
      for(const t of texts){const q=at(t.x,t.y,t.z);if(!q||q.x<-60||q.x>1020)continue;const u=t.age/t.life;c.globalAlpha=1-ease((u-.6)/.4);c.font='bold '+Math.round(t.size*(1+.5*max(0,1-t.age*9)))+'px Consolas,monospace';c.lineWidth=4;c.strokeStyle='#170d1c';c.fillStyle=t.c;const y=clamp(q.y,60,470)-22*ease(u),x=clamp(q.x,70,890);c.strokeText(t.text,x,y);c.fillText(t.text,x,y);}
      c.globalAlpha=1;
      if(s.mode==='play'&&o.aim!==false){const g=s.guns[s.gun],x=s.cursor.x,y=s.cursor.y,open=(g.pellets?20:g.rocket?16:8)+s.recoil*9+(g.auto?s.heat*7:0),hid=s.cover>.4;c.globalAlpha=hid?.35:1;
        for(const [w,col]of [[4.5,'#160e1c'],[2,last.kick!==kick&&kick<.07?'#ff5a3c':'#fff6da']]){c.strokeStyle=col;c.lineWidth=w;c.beginPath();for(let i=0;i<4;i++){const a=i*PI/2;c.moveTo(x+cos(a)*open,y+sin(a)*open);c.lineTo(x+cos(a)*(open+8),y+sin(a)*(open+8));}c.stroke();}
        c.fillStyle='#ff4a34';c.fillRect(x-1.5,y-1.5,3,3);c.globalAlpha=1;
        if(s.reloading>0){c.strokeStyle='#160e1c';c.lineWidth=6;c.beginPath();c.arc(x,y,24,0,7);c.stroke();c.strokeStyle='#ffd24a';c.lineWidth=3;c.beginPath();c.arc(x,y,24,-PI/2,-PI/2+2*PI*(1-s.reloading/s.reload));c.stroke();}
        else if(s.clips[s.gun]<=0&&floor(time*5)%2){c.font='bold 13px Consolas,monospace';c.lineWidth=4;c.strokeStyle='#160e1c';c.fillStyle='#ff6a4a';c.strokeText('¡RECARGA!',x,y+36);c.fillText('¡RECARGA!',x,y+36);}}
      c.restore();
    }
    const api={draw,overlay,react,tick,reset,person,put,blast,smoke,sparks,chips,add,say,bolt,get time(){return time;},set time(v){time=v;},get muzzle(){return muzzle;},get bits(){return bits.length;},engine,stage,art};
    return api;
  }
  const out={paths,create,rect,FPS};
  if(typeof module!=='undefined'&&module.exports)module.exports=out;else root.PuertoAccion=out;
})(typeof window!=='undefined'?window:globalThis);
