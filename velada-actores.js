(function(root){
  'use strict';
  // Los actores de La Velada: una postura (giros del cuerpo y adónde van manos y pies) se convierte en huesos.
  // Todos comparten nombres de hueso, así que un mismo gesto vale para Cap, el DJ y los vecinos.
  const node=typeof module!=='undefined'&&module.exports,M=node?require('./velada-motor.js'):root.VeladaMotor,{X}=M;
  const {sin,cos,min,max,abs,PI,sqrt,acos,floor}=Math,TAU=PI*2;
  const clamp=(v,a=0,b=1)=>max(a,min(b,v)),lerp=(a,b,k)=>a+(b-a)*k,ease=u=>{u=clamp(u);return u*u*(3-2*u);};
  const add=(a,b,k=1)=>[a[0]+b[0]*k,a[1]+b[1]*k,a[2]+b[2]*k],sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],len=a=>Math.hypot(a[0],a[1],a[2]),unit=a=>{const l=len(a)||1;return[a[0]/l,a[1]/l,a[2]/l];};
  // Base ortonormal con el eje y hacia `d` y el z lo más cerca posible de `up`.
  function frame(d,up){const y=unit(d);let z=sub(up,y.map(v=>v*dot(up,y)));if(len(z)<1e-4)z=abs(y[0])<.9?cross(y,[1,0,0]):cross(y,[0,0,1]);z=unit(z);return[cross(y,z),y,z];}
  /** Matriz que lleva la base A (en el modelo) a la base B (en la escena) y el punto `from` a `to`. */
  function carry(A,B,from,to,s=1){const m=new Float32Array(16);for(let r=0;r<3;r++)for(let c=0;c<3;c++)m[c*4+r]=(B[0][r]*A[0][c]+B[1][r]*A[1][c]+B[2][r]*A[2][c])*s;const p=X.vec(m,from);m[12]=to[0]-p[0];m[13]=to[1]-p[1];m[14]=to[2]-p[2];m[15]=1;return m;}

  /** Prepara un modelo cargado: índice de huesos, medidas y direcciones de reposo. */
  function rig(mesh){
    const at={},parent={},index={};mesh.bones.forEach((b,i)=>{at[b.name]=b.at;index[b.name]=i;parent[b.name]=b.parent<0?null:mesh.bones[b.parent].name;});
    const limb=(a,b,c,up)=>({a,b,c,l1:len(sub(at[b],at[a])),l2:len(sub(at[c],at[b])),A1:frame(sub(at[b],at[a]),up),A2:frame(sub(at[c],at[b]),up)});
    const r={mesh,at,parent,index,count:mesh.bones.length,arms:{},legs:{},height:at.head[1]};
    for(const s of ['L','R']){r.arms[s]=limb('upper'+s,'fore'+s,'hand'+s,[0,0,1]);r.legs[s]=limb('thigh'+s,'shin'+s,'foot'+s,[0,0,1]);}
    return r;
  }
  const BODY=['hips','spine','chest','neck','head'];
  /**
   * Resuelve una postura. p.hips..p.head: giros [x,y,z] en radianes; p.shift: desplazamiento de la cadera;
   * p.handL/handR y p.footL/footR: {p:[x,y,z] en metros del personaje, pole, aim (dedos), back (dorso), pitch, yaw};
   * p.jaw, p.blink, p.brow, p.wide: cara. model: dónde está el personaje en la escena.
   */
  function solve(r,p,model){
    const {at,index}=r,out=new Float32Array(M.BONES*16),W={},E=p.squash||1;
    const base=X.mul(X.move(0,0,0),X.scale(1,1,1));
    let parentM=base,from=[0,0,0];
    for(const b of BODY){const a=at[b],q=p[b]||[0,0,0],off=sub(a,from);const T=X.move(off[0]+(b==='hips'&&p.shift?p.shift[0]:0),off[1]+(b==='hips'&&p.shift?p.shift[1]:0),off[2]+(b==='hips'&&p.shift?p.shift[2]:0));let m=X.mul(X.mul(parentM,T),X.turn(q[0],q[1],q[2]));if(b==='head'&&p.headScale)m=X.mul(m,X.scale(p.headScale));W[b]=m;parentM=m;from=a;}
    // Cara: mandíbula, párpados y cejas cuelgan de la cabeza.
    const face=(b,m)=>{if(index[b]===undefined)return;const o=sub(at[b],at.head);W[b]=X.mul(X.mul(W.head,X.move(o[0],o[1],o[2])),m);};
    face('jaw',r.mesh.name==='cap'?X.scale(1+(p.wide||0)*.5,1+(p.jaw||0)*5.5,1):X.mul(X.turn((p.jaw||0)*.55,0,(p.skew||0)*.12),X.scale(1)));
    const lid=1-clamp(p.blink||0)*.93;for(const s of ['L','R']){const k=s==='L'?1:-1;face('_eye'+s,X.mul(X.move((p.look?.[0]||0)*.012,(p.look?.[1]||0)*.01,0),X.scale(1,lid*(1+(p.wide||0)*.18),1)));face('_brow'+s,X.mul(X.move(0,(p.brow||0)*.014,0),X.turn(0,0,(p.frown||0)*-.42*k)));}
    const elbows={},hands={};
    for(const [kind,list] of [['hand',r.arms],['foot',r.legs]])for(const s of ['L','R']){
      const L=list[s],k=s==='L'?1:-1,mount=kind==='hand'?'chest':'hips',o=sub(at[L.a],at[mount]),sh=kind==='hand'&&p['shrug'+s]?[0,p['shrug'+s],0]:null,A=X.point(W[mount],sh?add(o,sh):o);
      let t=p[kind+s];if(!t)t={p:kind==='hand'?X.point(W.chest,sub(add(at[L.c],[k*-.2,-.12,.03]),at.chest)):at[L.c]};
      const goal=t.p,D=sub(goal,A),reach=(L.l1+L.l2)*.9995,d=clamp(len(D),abs(L.l1-L.l2)+.02,reach),dir=unit(D);
      const ca=clamp((L.l1*L.l1+d*d-L.l2*L.l2)/(2*L.l1*d),-1,1),h=L.l1*ca,u=L.l1*sqrt(max(0,1-ca*ca));
      let pole=t.pole||(kind==='hand'?[k*.55,-.75,-.55]:[k*.12,.05,1]);pole=sub(pole,dir.map(v=>v*dot(pole,dir)));pole=unit(len(pole)<1e-4?[0,0,1]:pole);
      const B=add(add(A,dir,h),pole,u),C=add(A,dir,d),up=kind==='hand'?pole.map(v=>-v):pole;
      // La torsión sigue al plano que forman hombro, codo y mano.
      const n1=kind==='hand'?frame(sub(B,A),add(X.vec(W.chest,[0,0,1]),pole,-.8)):frame(sub(B,A),up),n2=kind==='hand'?frame(sub(C,B),add(X.vec(W.chest,[0,0,1]),pole,-.8)):frame(sub(C,B),up);
      W[L.a]=carry(L.A1,n1,[0,0,0],A);W[L.b]=carry(L.A2,n2,[0,0,0],B);
      if(kind==='hand'){
        const rest=unit(sub(at[L.c],at[L.b])),upR=[0,-.1,1],aim=t.aim?unit(t.aim):unit(sub(C,B)),back=t.back||X.vec(W[L.b],upR);
        W[L.c]=carry(frame(rest,upR),frame(aim,back),[0,0,0],C,t.size||1);hands[s]=C;
      }else{const y=t.yaw??k*.12,q=t.pitch||0;W[L.c]=X.mul(X.move(C[0],C[1],C[2]),X.mul(X.turn(0,y,0),X.turn(q,0,t.roll||0)));}
      elbows[kind+s]=B;
    }
    for(const b of r.mesh.bones){const m=W[b.name]||(b.parent>=0?W[r.mesh.bones[b.parent].name]:base),i=index[b.name];out.set(X.mul(m,X.move(-b.at[0],-b.at[1],-b.at[2])),i*16);}
    return{bones:out,world:W,model,hands,elbows,E};
  }
  /** Punto de un hueso en metros del personaje. */
  const spot=(r,s,bone,p)=>X.point(s.world[bone],sub(p,r.at[bone]));
  const single=m=>{const o=new Float32Array(M.BONES*16);o.set(m,0);return o;};

  // ═════════════ Mezcla de posturas ═════════════
  function blend(a,b,k){
    if(k<=0)return a;if(k>=1)return b;const o={};
    for(const key of new Set([...Object.keys(a),...Object.keys(b)])){const x=a[key],y=b[key];
      if(typeof x==='number'||typeof y==='number')o[key]=lerp(x||0,y||0,k);
      else if(Array.isArray(x)||Array.isArray(y)){const n=(x||y).length;o[key]=Array.from({length:n},(_,i)=>lerp(x?.[i]||0,y?.[i]||0,k));}
      else if(x&&y&&typeof x==='object'){o[key]={};for(const q of new Set([...Object.keys(x),...Object.keys(y)])){const u=x[q],v=y[q];o[key][q]=Array.isArray(u)&&Array.isArray(v)?u.map((z,i)=>lerp(z,v[i],k)):typeof u==='number'&&typeof v==='number'?lerp(u,v,k):(k<.5?u??v:v??u);}}
      else o[key]=k<.5?x??y:y??x;}
    return o;
  }
  /** Un cuerpo con peso: persigue la postura que se le pide en vez de saltar a ella. */
  function chase(state,goal,dt,speed=16){state.pose=state.pose?blend(state.pose,goal,1-Math.exp(-dt*speed)):goal;return state.pose;}

  // ═════════════ Gestos ═════════════
  // Paso: u es la fase (0 a 1) y v la velocidad en metros por segundo. El pie apoyado retrocede lo que avanza el cuerpo.
  function stride(v,scale=1){return clamp(.55+.38*v,.5,2.3)*scale;}
  function walk(r,u,v,o={}){
    const k=clamp((v-1.2)/2.6),S=stride(v,o.scale||1),hold=lerp(.6,.36,k),foot=q=>{q=((q%1)+1)%1;const half=S*hold/2;
      if(q<hold){const w=q/hold;return{z:half-S*q,y:0,pitch:w<.16?lerp(-.32,0,w/.16):w>.72?lerp(0,.75,(w-.72)/.28):0};}
      const w=(q-hold)/(1-hold),e=ease(w);return{z:lerp(half-S*hold,half,e),y:sin(w*PI)*lerp(.085,.2,k)+sin(w*PI)**3*lerp(.02,.1,k),pitch:lerp(.75,-.32,ease(w*1.1))};};
    const L=foot(u),R=foot(u+.5),an=r.at.footL,sw=sin(u*TAU),bob=cos(u*TAU*2),wide=o.wide??.8,lean=o.lean??lerp(.05,.24,k),arm=lerp(.2,.36,k)*(o.arms??1),cy=lerp(.8,1.02,k);
    const hip=r.at.hips[1],reach=r.legs.L.l1+r.legs.L.l2,low=-lerp(.018,.05,k)+bob*lerp(-.013,.03,k)-(o.crouch||0),shX=r.at.upperL[0],shY=r.at.upperL[1],H=r.arms.L.l1+r.arms.L.l2;
    const hand=(s,q)=>({p:[s*(shX+lerp(.07,.02,k)),shY-H*lerp(.93,.62,k)+max(0,q)*lerp(.05,.24,k),lerp(.03,.1,k)+q*arm+lean*.25],pole:[s*.35,-.4,-1],...(o['hand'+(s>0?'L':'R')]||{})});
    return{shift:[sw*.012,low,0],hips:[lean*.5,sw*-.09*(1+k),sw*.03],spine:[lean*.35,sw*.05,sw*-.02],chest:[lean*.3+.02,sw*.13*(1+k*.5),sw*-.025],neck:[-lean*.45,sw*-.05,0],head:[-lean*.42+(o.nod||0),sw*-.04+(o.turn||0),0],
      footL:{p:[an[0]*wide,an[1]+L.y,L.z+.0],pitch:L.pitch},footR:{p:[-an[0]*wide,an[1]+R.y,R.z],pitch:R.pitch},handL:hand(1,-cos(u*TAU+.35)),handR:hand(-1,cos(u*TAU+.35)),step:S};
  }
  function stand(r,t,o={}){
    const b=sin(t*1.9),an=r.at.footL,sh=r.at.upperL,H=r.arms.L.l1+r.arms.L.l2,s=o.wide??1,w=sin(t*.53)*.5;
    return{shift:[w*.018,-.012+b*.003-(o.crouch||0),0],hips:[0,0,w*-.02],spine:[.02+b*.008,w*.03,w*.02],chest:[.02-b*.014+(o.lean||0),0,0],neck:[.02,0,0],head:[-.02+b*.01+(o.nod||0),(o.turn||0)+sin(t*.37)*.05,(o.tilt||0)],
      footL:{p:[an[0]*1.05*s,an[1],.03]},footR:{p:[-an[0]*1.05*s,an[1],-.03]},handL:{p:[sh[0]+.085,sh[1]-H*.94+b*.004,.03]},handR:{p:[-sh[0]-.085,sh[1]-H*.94+b*.004,.03]},blink:blink(t,o.seed||0)};
  }
  const blink=(t,s=0)=>{const q=(t+s*1.7)%3.7;return q<.13?sin(q/.13*PI):0;};

  /** Cap con la guitarra colgada: la caja al cinto, una mano en el mástil y la otra en las cuerdas. */
  const GUITAR={p:[-.045,.965,.175],aim:[.86,.42,.1],face:[-.05,.12,1],size:1.0};
  function strung(r,pose,model,o={}){
    // Primero el cuerpo, para saber dónde queda la guitarra; después las manos sobre ella.
    const g=o.guitar||GUITAR,first=solve(r,{...pose,handL:null,handR:null},model),A=[[1,0,0],[0,1,0],[0,0,1]],F=frame(g.aim,g.face),C=first.world.chest;
    const local=carry(A,F,[0,0,0],sub(g.p,r.at.chest),g.size),gm=X.mul(C,local);
    const fret=o.fret??.32,pick=o.strum||0,P=q=>X.point(gm,q),D=q=>X.vec(gm,q);
    const hands={handL:{p:P([.028,fret-.03,-.05]),aim:D([-.55,.42,.75]),back:D([.35,.1,-1]),pole:[.5,-1,.1]},handR:{p:P([.085,-.06-pick*.045,.075]),aim:D([-.72,-.22,-.5]),back:D([.1,.12,1]),pole:[-1,-.25,-.35]}};
    return{...solve(r,{...pose,...hands},model),guitar:gm};
  }
  const api={rig,solve,spot,single,blend,chase,walk,stand,stride,strung,blink,frame,carry,GUITAR,vec:{add,sub,dot,cross,len,unit},clamp,lerp,ease};
  if(node)module.exports=api;else root.VeladaActores=api;
})(typeof window!=='undefined'?window:globalThis);
