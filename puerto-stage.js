(function(root){
  'use strict';
  // Puesta en escena de Puerto Cobalto dentro de su propio motor 3D. La llegada es un solo plano:
  // la cámara sigue al helicóptero sobre el barco, las grúas y el patio, baja con Cap por la cuerda y
  // termina en sus ojos, justo donde empieza la partida. El final arranca donde quedó la mirada.
  const need=(name,file)=>root[name]||(typeof require==='function'?require(file):null);
  const E=need('PuertoMotor','./puerto-motor'),W=need('PuertoMundo','./puerto-mundo'),{M,L}=E,{sin,cos,PI,hypot,atan2,max,min,exp,floor}=Math;
  const clamp=(v,a=0,b=1)=>max(a,min(b,v)),span=(t,a,b)=>clamp((t-a)/(b-a)),lerp=(a,b,u)=>a+(b-a)*u,ease=u=>{u=clamp(u);return u*u*(3-2*u);};
  const mix=(a,b,u)=>a.map((v,i)=>lerp(v,b[i],u)),turn=(a,b,u)=>a+((b-a+PI*3)%(2*PI)+2*PI)%(2*PI)*u-PI*u;
  const D=W.DECK,EYE=W.STOPS[0].p[1],GOLD=[1,.80,.30];
  // Curva suave por instantes: pasa por cada punto a su hora, sin tirones de velocidad.
  function track(keys,moving=false){const n=keys.length,slope=keys.map((k,i)=>{const a=keys[max(0,i-1)],b=keys[min(n-1,i+1)];return i===0&&!moving||i===n-1?k[1].map(()=>0):k[1].map((_,c)=>(b[1][c]-a[1][c])/(b[0]-a[0]));});
    return t=>{if(t<=keys[0][0])return keys[0][1].slice();if(t>=keys[n-1][0])return keys[n-1][1].slice();let i=0;while(t>keys[i+1][0])i++;const [t0,a]=keys[i],[t1,b]=keys[i+1],d=t1-t0,u=(t-t0)/d,v=u*u,w=v*u;return a.map((p,c)=>(2*w-3*v+1)*p+(w-2*v+u)*d*slope[i][c]+(3*v-2*w)*b[c]+(w-v)*d*slope[i+1][c]);};}

  // ── Llegada ──
  const INTRO=12.4,ROPE=[7.2,8.55],TOUCH=[8.55,9.3],RUN=[9.3,10.45],SPOT=[1.7,12.6],POST=[.2,8.5],FIRST=W.STOPS[0];
  const eye=track([[0,[214,27,-228]],[1.9,[158,32,-190]],[3.4,[100,35,-152]],[4.8,[46,30,-104]],[6,[9,22,-46]],[7.1,[-9,15,-3]],[8.2,[-6.4,6.4,21]],[9.3,[-1.4,3,20.4]],[10.5,[.35,2.3,13.4]],[11.9,FIRST.p]],true);
  const gaze=track([[0,[136,20,-168]],[1.9,[92,24,-146]],[3.4,[44,18,-112]],[4.8,[8,12,-58]],[6,[1,11,-2]],[7.1,[1.6,9.5,12]],[8.2,[1.8,4.6,12.4]],[9.3,[1.3,2,10]],[10.5,[.2,2.4,-4]],[11.9,FIRST.look]],true);
  const flight=track([[0,[190,24,-206]],[1.9,[130,31,-168]],[3.4,[74,33,-132]],[4.8,[22,27,-80]],[6,[1.4,17,-16]],[7.1,[1.7,12,12.4]],[8.6,[1.7,11.4,12.6]],[9.7,[2.6,13.4,14]],[12.4,[24,34,46]]],true);
  function course(path,t,rest){const a=path(t-.05),b=path(t+.05),x=b[0]-a[0],z=b[2]-a[2],v=hypot(x,z)/.1;return{yaw:turn(rest,atan2(x,z),ease(v/9)),lean:.05+min(.22,v*.006)};}
  function shot(p,look,fov=.87,roll=0){const a=W.aim(p,look);return{x:p[0],y:p[1],z:p[2],yaw:a.yaw,pitch:a.pitch,roll,fov};}
  function intro(t){
    const f=flight(t),c=course(flight,t,-.5),cam=eye(t),down=span(t,...ROPE),run=span(t,...RUN),x=lerp(SPOT[0],POST[0],run),z=lerp(SPOT[1],POST[1],run),near=hypot(cam[0]-x,cam[2]-z);
    return{cam:shot(cam,gaze(t),lerp(.98,.87,ease(span(t,6,11.6))),.05*sin(t*.8)*(1-ease(span(t,7,9)))),
      heli:{x:f[0],y:f[1],z:f[2],...c,visible:t<12.2,noise:.3*(1-span(t,9.6,12.2)),target:t>5.6&&t<9.6?[SPOT[0],0,SPOT[1]]:null},
      rope:{on:t>6.7&&t<9.5,length:ease(span(t,6.7,7.2))*(1-ease(span(t,9,9.5)))},
      cap:{visible:t>ROPE[0]-.35&&near>1.25&&t<11.4,x,y:lerp(f[1]-2.6,0,1-(1-down)*(1-down*.45)),z,move:t<ROPE[1]?'rope':t<TOUCH[1]?'land':t<RUN[1]?'run':'aim',t:t<ROPE[1]?t:t<TOUCH[1]?t-ROPE[1]:t<RUN[1]?t-TOUCH[1]:t,alpha:ease((near-1.25)/1.3)*ease((t-ROPE[0]+.35)/.2)},
      raise:1-ease(span(t,INTRO-1,INTRO-.25)),weapon:t>INTRO-1.05,bars:t<INTRO-.7?ease(t/.45):ease((INTRO-t)/.7),hint:t<INTRO-1.2,dark:1-span(t,0,.5),done:t>=INTRO};
  }
  const introCues=[[ROPE[0],'grip',.4],[TOUCH[0],'land',.5],[RUN[0]+.1,'step',.4],[RUN[0]+.4,'step',.4],[RUN[0]+.7,'step',.4],[RUN[1],'land',.3],[INTRO-.9,'door',.4]];

  // ── Final ──
  const POP=1.1,FALL=2.9,WALK=[4.1,5.5],LIFT=[5.5,7.3],SHOW=[7.7,11.6],END=17.2,LAST=W.STOPS[14],REST=[191.45,-180.4],HAND=[192.1,-179.6];
  const back=track([[0,LAST.p],[2.2,[189.5,D+1.95,-174.2]],[4,[190.6,D+2.5,-170.8]],[5.6,[192.6,D+2.3,-173.2]],[7.4,[193,D+2.1,-174.4]],[10.6,[191.6,D+2.5,-173.6]],[12.6,[196,D+7,-168]],[15,[216,D+22,-206]],[17.2,[232,D+30,-236]]]);
  const toward=track([[0,LAST.look],[1.3,[187.6,11,-206]],[2.9,[191.4,D+1.3,-184]],[4,[191.6,D+1.2,-181]],[5.6,[192.1,D+1.15,-180.2]],[7.4,[192.1,D+2.1,-179.6]],[10.6,[192.1,D+2.3,-179.6]],[12.6,[186,D+2,-176]],[15,[168,D+3,-172]],[17.2,[140,D+4,-164]]]);
  const vega=track([[9.6,[262,46,-110]],[12.4,[206,D+15,-158]],[14,[198,D+12.5,-166]],[END,[197,D+12,-167]]]);
  function key(t){ // sale del agua con el núcleo, cae en cubierta, rebota y sube con la mano de Cap
    const u=span(t,POP,FALL),hop=span(t,FALL,3.8),up=ease(span(t,LIFT[0]+.8,LIFT[0]+1.35)),float=ease(span(t,SHOW[0],SHOW[0]+.8));
    const a=[lerp(187.5,REST[0],u),lerp(4,D+.12,u)+4*8.5*u*(1-u)+.75*Math.abs(sin(hop*PI*2))*(1-hop),lerp(-206,REST[1],u)],hand=[HAND[0]+.55,D+2.36,HAND[1]+.15];
    const p=mix(a,hand,up);p[1]+=.62*float+.06*sin(t*2.4)*float;p[0]-=.5*float;return{visible:t>POP&&t<13.6,p,spin:u<1?t*11:lerp(1.2,1.2+t*1.9,up),flat:lerp(u<1?0:1,0,up)*ease(span(t,FALL,3.8)),glow:.55+.45*sin(t*5)*.4+float,scale:lerp(1.5,1.25,up)+.5*float};}
  function ending(t){
    const v=vega(t),c=course(vega,t,-2.2),walk=span(t,...WALK),cam=back(t),cap={x:lerp(189.3,HAND[0],ease(walk*1.5)),y:D,z:lerp(-175.2,HAND[1],walk)},near=hypot(cam[0]-cap.x,cam[2]-cap.z),dawn=ease(span(t,8.4,15.2));
    return{cam:shot(cam,toward(t)),key:key(t),dawn,
      cap:{visible:near>1.2,...cap,move:t<WALK[0]?'aim':t<WALK[1]?'walk':t<LIFT[1]?'lift':'triumph',t:t<WALK[0]?t:t<WALK[1]?t-WALK[0]:t<LIFT[1]?t-LIFT[0]:t,alpha:ease((near-1.2)/1.2)},
      arsenal:{on:ease(span(t,SHOW[0]+.3,SHOW[0]+1))*(1-ease(span(t,SHOW[1]-.2,SHOW[1]+.6))),spin:(t-SHOW[0])*1.5},
      heli:{visible:t>9.6,x:v[0],y:v[1],z:v[2],...c,noise:.22*span(t,9.6,13)*(1-span(t,15.8,END)),target:t>12.8?[191,D,-172]:null},
      crowd:ease(span(t,10.9,11.7)),bars:ease(t/.7),hint:t>1.2&&t<END-1.4,dark:ease(span(t,END-1.2,END-.1)),done:t>=END};
  }
  const endCues=[[.1,'splash',.6],[POP,'splash',.7],[POP+.05,'pickup',.5],[FALL,'anvil',.35],[FALL+.45,'anvil',.2],[WALK[0]+.2,'step',.4],[WALK[0]+.6,'step',.4],[WALK[0]+1,'step',.4],[LIFT[0]+.9,'pickup',.6],[SHOW[0],'heal',.6],[SHOW[0]+.4,'orbital',.3],[SHOW[0]+1.1,'plasma',.3]];
  const CROWD=[['secretaria',182.4,-171.4],['estibador',184.2,-170.2],['policia',186.1,-171],['cocinera',193.4,-171.6],['capataz',191.8,-170.4],['antidisturbios',195,-172.8],['oficinista',180.8,-172.8]];

  // ── La llave de oro ── anillo con la C de Cobalto, caña torneada y paletón dentado.
  const parts={};
  {const b=E.builder(),gold={side:L.dorado,top:L.dorado,bottom:true,uv:6},n=20;
    for(let i=0;i<n;i++){const a=i/n*2*PI;b.push(M.move(cos(a)*.17,.42+sin(a)*.17,0),M.rz(a));b.tube(0,-.031,0,.034,.062,{...gold,sides:10});b.pop();}
    for(let i=0;i<8;i++){const a=.8+i/7*(2*PI-1.6);b.push(M.move(cos(a)*.075,.42+sin(a)*.075,0),M.rz(a));b.tube(0,-.02,0,.017,.04,{...gold,sides:8});b.pop();}
    b.tube(0,-.36,0,.034,.6,{...gold,sides:12});for(const [y,r]of [[.21,.062],[.165,.05],[-.02,.046],[-.37,.05]])b.tube(0,y,0,r,.034,{...gold,sides:14});
    for(const [y,w,h]of [[-.33,.17,.07],[-.235,.12,.05],[-.16,.15,.045]])b.box(.03+w/2,y,0,w,h,.05,{side:L.dorado,taper:.006,uv:6});
    b.ball(0,.62,0,.042,{side:L.cristal});parts.llave=b;}

  // ── Reparto: solo dibuja lo que dicen las funciones de tiempo ──
  function cast(A){
    const {engine,stage}=A,put=(id,...m)=>stage.put(id,...m);let trail=0;
    const fly=h=>h.visible&&stage.heli(h.x,h.y,h.z,h.yaw,{lean:h.lean,target:h.target});
    function wash(x,y,z,k,time){for(let i=0;i<9;i++){const u=(time*.9+i/9)%1,a=i*2.4;engine.spark(3,x+cos(a)*(1+u*5),y+.2+u*.5,z+sin(a)*(1+u*5),.5+u*1.5,[.86,.76,.66],.3*k*(1-u),{seed:i*9,add:false});}}
    function hero(c){if(!c.visible)return;engine.spark(7,c.x,(c.y>D-1?D:0)+.03,c.z,1.25,[.04,.03,.07],.55*c.alpha,{flat:true,add:false});A.person('cap',c.move,c.t,c.x,c.y,c.z,{alpha:c.alpha,flip:c.move==='lift'||c.move==='triumph'});}
    // La cuerda cuelga del patín, pasa por las manos de Cap y sigue hasta el suelo.
    function strand(points,sway){for(const [w,color,off]of [[.085,[.10,.07,.06],0],[.052,[.60,.46,.30],0],[.018,[.86,.72,.50],.02]]){let q=null;for(const [i,p]of points.entries()){const k=[p[0]+sway(i)+off,p[1],p[2]+off];if(q)engine.beam(q,k,w,color,1,false);q=k;}}}
    function rope(s,v){
      if(!v.rope.on||!v.heli.visible)return;const c=v.cap,held=c.visible&&c.move==='rope',top=[v.heli.x+.9,v.heli.y-.9,v.heli.z],end=[SPOT[0],lerp(top[1],.05,v.rope.length),SPOT[1]],n=10,points=[];
      const cam=v.cam,d=hypot(c.x-cam.x,c.z-cam.z)||1,grip=held?[c.x+(c.x-cam.x)/d*.16-(c.z-cam.z)/d*-.05,c.y+1.5,c.z+(c.z-cam.z)/d*.16-(c.x-cam.x)/d*.05]:null;
      if(grip&&grip[1]<top[1]-.2){for(let i=0;i<=n;i++)points.push(mix(top,grip,i/n));for(let i=1;i<=n;i++)points.push(mix(grip,[grip[0],end[1],grip[2]],i/n));}
      else for(let i=0;i<=2*n;i++)points.push(mix(top,end,i/n/2));
      const last=points.length-1;strand(points,i=>held&&i<=n?0:.07*sin(s.age*4.5-i*.5)*(held?(i-n)/n:sin(PI*i/last)+.35*i/last));
    }
    function first(s,v){
      A.draw(s,v.cam,{weapon:v.weapon,extra(){
        fly(v.heli);rope(s,v);
        if(v.heli.target)wash(SPOT[0],0,SPOT[1],1,s.age);hero(v.cap);}});
    }
    function last(s,v,dt){
      const k=v.key;A.draw(s,v.cam,{weapon:false,extra(){
        const time=s.age;fly(v.heli);if(v.heli.target)wash(191,D,-172,.7,time);
        // El agua sigue hirviendo donde se hundió Leviatán.
        for(let i=0;i<12;i++){const u=(time*.6+i/12)%1,a=i*2.4;engine.spark(3,187.5+cos(a)*(2+u*5),.6+sin(u*PI)*3*(1-v.dawn),-206+sin(a)*(2+u*4),1+u*2,[.66,.8,.95],.4*(1-u)*(1-v.dawn*.7),{add:false,seed:i*7});}
        if(v.crowd>0)for(const [i,[kind,x,z]]of CROWD.entries())A.person(kind,'wave',time+i*.37,x,D,z,{alpha:v.crowd,flip:i%2===1});
        hero(v.cap);
        if(k.visible){const m=[M.move(...k.p),M.ry(k.spin),M.rx(k.flat*PI/2*.96),M.scale(k.scale)];put('llave',...m);stage.lamp(k.p[0],k.p[1]+.2,k.p[2]+.7,7,GOLD,1.1*k.glow,0);
          engine.spark(0,k.p[0],k.p[1]+.35*k.scale*(1-k.flat),k.p[2]-.1,1.5*k.glow,GOLD,.4);
          for(let i=0;i<7;i++){const u=(time*.55+i/7)%1,a=i*2.4+time*.7;engine.spark(6,k.p[0]+cos(a)*.62,k.p[1]+.1+u*.9,k.p[2]+sin(a)*.4,.13*sin(u*PI),[1,.93,.6],1,{seed:i,spin:time*2+i});}
          if(v.arsenal.on>0)for(let i=0;i<12;i++){const a=i/12*2*PI+time*.35,r=2.6+.5*sin(time*3+i*2);engine.beam([k.p[0],k.p[1]+.4,k.p[2]-.5],[k.p[0]+cos(a)*r,k.p[1]+.4+sin(a)*r,k.p[2]-.5],.12,GOLD,.16*v.arsenal.on);}}
        const g=v.arsenal;if(g.on>0)for(const [side,ids]of [[-1,[['super'],['canones',M.move(0,.012,-.22),M.rz(time*7)],['tambor']]],[1,[['laser'],['celda']]]]){const at=[HAND[0]-.05+side*1.95,D+2.25+.08*sin(time*2+side),HAND[1]-.4],size=(side<0?3.1:4.3)*(.3+.7*g.on);for(const [id,...m]of ids)put(id,M.move(...at),M.ry(PI/2*side+.55*sin(g.spin*.8)),M.rz(.08*side),M.scale(size),...m);stage.lamp(at[0],at[1]+.4,at[2]+1.4,5,side<0?GOLD:[.4,.95,1],1.1*g.on,0);engine.spark(0,at[0],at[1],at[2]-.3,2.4,side<0?GOLD:[.4,.95,1],.3*g.on);}
      }});
      if(dt&&k.visible&&k.p[1]>D+.6&&!k.flat&&s.age>trail){trail=s.age+.03;A.sparks(...k.p,2,GOLD,1.6);}
    }
    return{first,last,burst(){A.blast(187.5,2,-206,9,[.7,.85,1]);A.sparks(187.5,4,-206,40,GOLD,12);}};
  }
  const api={INTRO,END,ROPE,TOUCH,RUN,SHOW,POP,introCues,endCues,intro,ending,key,cast,parts,track,CROWD};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.PuertoEscena=api;
})(typeof window!=='undefined'?window:globalThis);
