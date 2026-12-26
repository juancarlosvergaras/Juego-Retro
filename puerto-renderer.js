(function(root){
  'use strict';
  // Dibujante de Puerto Cobalto: coloca en el motor 3D el puerto, lo que se mueve en él, el reparto,
  // el gigante, el jefe y los efectos. Las reglas no saben nada de esto.
  const E=root.PuertoMotor,W=root.PuertoMundo,J=root.PuertoJefe,{M}=E,{sin,cos,PI,hypot,max,min,abs,floor}=Math;
  const clamp=(v,a=0,b=1)=>max(a,min(b,v)),lerp=(a,b,t)=>a+(b-a)*t,ease=t=>{t=clamp(t);return t*t*(3-2*t);},hash=W.hash,mix=(a,b,t)=>a.map((v,i)=>Array.isArray(v)?mix(v,b[i],t):lerp(v,b[i],t));
  const paths={texturas:'assets/worlds/puerto-texturas.webp',cielo:'assets/worlds/puerto-cielo.webp'};
  const unit=(...v)=>{const l=hypot(...v);return v.map(a=>a/l);};
  // Hora del día por parada: atardecer en las oficinas, noche cerrada en la proa.
  const mood=(sun,sunColor,sky,ground,fog,range,tone,low,night,span=46,turn=0)=>({sun:unit(...sun),sunColor,sky,ground,fog,range,tone,low,night,span,turn});
  const MOODS=[
    mood([-.62,.62,.52],[1.22,.80,.50],[.56,.50,.64],[.36,.28,.32],[.86,.52,.42],[60,330],[1,.9,1],[.55,.22,.06],0,34),
    mood([-.62,.62,.52],[1.0,.62,.36],[.62,.55,.62],[.44,.36,.38],[.62,.40,.40],[60,330],[1,.9,1],[.5,.2,.05],0,30),
    mood([-.7,.52,.48],[1.18,.72,.44],[.52,.45,.60],[.33,.25,.31],[.82,.46,.42],[60,330],[1,.9,1],[.5,.2,.06],.05,32),
    mood([-.74,.46,.4],[1.12,.60,.36],[.48,.40,.58],[.30,.22,.31],[.72,.38,.42],[50,300],[.8,.7,1],[.45,.16,.08],.12,42),
    mood([-.76,.42,.36],[1.02,.50,.34],[.44,.37,.58],[.27,.20,.31],[.60,.31,.42],[46,290],[.75,.66,1],[.4,.12,.1],.2,42),
    mood([-.78,.38,.30],[.92,.42,.34],[.40,.35,.58],[.25,.19,.31],[.50,.27,.42],[44,280],[.7,.62,1],[.34,.1,.12],.3,44),
    mood([-.7,.40,.34],[.72,.40,.44],[.36,.35,.58],[.22,.18,.31],[.34,.24,.42],[46,280],[.6,.6,1],[.24,.08,.14],.45,44),
    mood([-.6,.46,.38],[.56,.40,.52],[.33,.34,.58],[.20,.18,.31],[.26,.21,.40],[46,280],[.5,.56,1],[.16,.07,.16],.58,44),
    mood([-.5,.54,.42],[.48,.42,.60],[.31,.34,.58],[.19,.18,.31],[.21,.20,.39],[46,280],[.46,.54,1],[.12,.07,.18],.68,44),
    mood([-.4,.62,.46],[.44,.46,.68],[.30,.34,.58],[.19,.18,.31],[.17,.19,.37],[46,270],[.42,.52,1],[.08,.07,.2],.78,36),
    mood([-.36,.64,.46],[.44,.48,.72],[.30,.35,.60],[.18,.18,.31],[.15,.18,.36],[46,270],[.40,.52,1],[.06,.07,.2],.84,36),
    mood([-.32,.66,.48],[.46,.52,.78],[.30,.36,.62],[.18,.18,.32],[.14,.18,.36],[46,270],[.38,.52,1],[.05,.08,.22],.9,36),
    ...[0,1,2].map(()=>mood([-.34,.60,.62],[.88,.98,1.34],[.33,.40,.66],[.19,.20,.34],[.13,.18,.36],[70,320],[.36,.52,1],[.04,.09,.24],.95,42))];
  // Amanecer del final: el mismo puerto con otra luz.
  const DAWN=mood([-.30,.40,.70],[1.5,1.02,.70],[.62,.58,.72],[.40,.32,.36],[.96,.66,.56],[90,420],[1.1,1,1],[.62,.30,.12],0,46);
  const CRANES=[{x:35.5,a:1.5,s:.045,p:0},{x:68,a:.8,s:.05,p:2},{x:109,a:4,s:.04,p:4},{x:134,a:4,s:.05,p:1}];
  const RAIL=-144;
  // Dónde está cada grúa, su carro y su gancho en el instante t. Las reglas usan lo mismo para el accidente.
  function crane(i,t){const c=CRANES[i],x=c.x+c.a*sin(t*c.s*PI+c.p),u=t*.11+c.p,z=-9+15*sin(u),drop=.5-.5*cos(u*2.7+c.p);return{x,z:RAIL+z,y:lerp(20.5,12.2,ease(drop*1.3-.15)),load:floor((u*2.7+c.p)/(2*PI))%3!==1};}

  function create(art,{width=960,height=540}={}){
    const engine=E.create({width,height});engine.layers(art.texturas);
    const zones=Object.fromEntries(Object.entries(W.zones).map(([k,b])=>[k,engine.mesh(b.data())])),parts=Object.fromEntries(Object.entries({...W.parts,...J.parts,...root.PuertoArmas.parts,...root.PuertoEscena?.parts}).map(([k,b])=>[k,engine.mesh(b.data())]));
    const cloth=(()=>{const b=E.builder();b.sheet([0,0,0],[1,0,0],1,E.L.lona,{fit:true,uv:1});return engine.mesh(b.data());})();
    let time=0,lamps=[],view=null;const put=(id,...m)=>engine.draw(parts[id],M.chain(...m));
    const near=(x,z,r)=>hypot(x-view.x,z-view.z)<r;
    // Bandera o toldo: una fila de paños que se mueven como una ola.
    function flag(x,y,z,w,h,tint,yaw=0,wind=1){const n=9,l=w/n;let m=M.chain(M.move(x,y,z),M.ry(yaw));for(let i=0;i<n;i++){const a=sin(time*5.2*wind-i*.72+x)*.5*(i+1)/n;m=M.mul(m,M.ry(a-(i?sin(time*5.2*wind-(i-1)*.72+x)*.5*i/n:0)));engine.draw(cloth,M.mul(m,M.scale(l*1.02,h,1)),{tint});m=M.mul(m,M.move(l,0,0));}}
    const lamp=(x,y,z,r,c,p=1,bulb=.5)=>{lamps.push([x,y,z,r,c[0]*p,c[1]*p,c[2]*p]);if(bulb)engine.spark(0,x,y,z,bulb*2.2,c,.55*min(1,p));};
    const WARM=[1,.8,.5];
    // ── Lo que vive en el puerto aunque nadie dispare ──
    function offices(s){
      for(const [x,tint]of [[-5.6,[.9,.32,.28]],[5.6,[.35,.55,.95]]])flag(x,7.7,-7.6,2.5,1.5,tint,.3);
      for(const z of [-24,-31,-38])for(const x of [-3.2,3.2])put('ventilador',M.move(x,W.OFFICE.top-.02,z),M.ry(time*3.6+x));
      for(const [i,[x,z]]of [[0,-22],[0,-28],[0,-34],[0,-40],[-10,-20],[10,-20]].entries()){const a=.05*sin(time*1.3+i*1.7),b=.04*sin(time*1.1+i);put('colgante',M.move(x,W.OFFICE.top,z),M.rz(a),M.rx(b));if(near(x,z,40)){const p=[x+sin(a)*1.7,W.OFFICE.top-1.72,z];engine.spark(0,p[0],p[1],p[2],.9,WARM,.7);}}
      // La puerta metálica del fondo sube cuando Cap se acerca.
      const lift=s.stop>1||s.stop===1&&s.phase==='walk'?max(s.stop===1&&s.gate?1:0,ease((s.stop>1?1:s.leg)*2.4-1)):s.stop===1?ease(s.gate||0):0;put('persiana',M.move(0,3.3*lift,-44.05));
      // Papeles al vuelo con el aire de los ventiladores.
      for(let i=0;i<26;i++){const u=(time*(.05+.03*hash(i))+hash(i*3))%1,x=(hash(i*7)-.5)*18+sin(time*.8+i)*1.4,y=.3+4*((u*1.7+hash(i))%1),z=-18-hash(i*5)*24;if(near(x,z,34))engine.spark(1,x,y,z,.11,[.96,.93,.86],.95,{spin:time*(1+hash(i))+i,tall:.35+.6*abs(sin(time*2.6+i)),add:false});}
      // Montacargas que va y viene por el muelle de carga.
      const u=(time*.045)%1,go=u<.5?u*2:2-u*2,x=lerp(9,-8.5,ease(go));put('montacargas',M.move(x,0,-58.8),M.ry(u<.5?-PI/2:PI/2));if(near(x,-58.8,60))lamp(x,2.5,-58.8,5,[1,.6,.15],floor(time*3)%2?.9:.2,.24);
    }
    function heli(x,y,z,yaw,o={}){const m=[M.move(x,y+.25*sin(time*1.7),z),M.ry(yaw),M.rx(o.lean||.12),M.rz(.05*sin(time*1.3))];put('heli',...m);put('rotor',...m,M.move(0,1.6,0),M.ry(time*31));engine.spark(0,x,y+1.7,z,4.6,[.6,.62,.7],.14,{flat:true});
      if(o.target){const t=o.target;for(const [w,k]of [[.35,.10],[.8,.07],[1.5,.05]])engine.beam([x,y-1,z],t,w,[.8,.9,1],k);lamp(t[0],t[1]+1.6,t[2],9,[.8,.9,1.1],1.1,0);engine.spark(0,x,y-1,z,1.4,[.85,.93,1],.9);}}
    function yard(s){
      const beat=time*7,police=[[-6.4,-112.6],[1.4,-114.2],[9.2,-112.4],[15.4,-117]];
      police.forEach(([x,z],i)=>{if(s.wrecked?.includes(i))return;const a=floor(beat+i)%2,c=a?[1,.16,.14]:[.2,.42,1];engine.spark(0,x+(a?-.35:.35),1.56,z,1.1,c,.9);if(near(x,z,46))lamps.push([x,1.9,z,9,c[0]*1.3,c[1]*1.3,c[2]*1.3]);});
      // Soldador en lo alto de una pila, chispas y vapor de los respiraderos.
      if(sin(time*.7)>-.2&&hash(floor(time*18))>.35){engine.spark(6,20.4,10.7,-66.8,.5,[.7,.9,1],1,{seed:floor(time*30)});lamp(20.4,11.2,-66,9,[.6,.85,1.2],1,0);for(let i=0;i<7;i++){const u=(time*1.8+i/7)%1;engine.spark(1,20.4-u*1.6*(hash(i)-.3),10.7-u*u*6,-66.8+u*(hash(i*3)-.2),.05,[1,.85,.5],1-u);}}
    }
    function steam(x,y,z,k=1){for(let i=0;i<5;i++){const u=(time*.34+i/5+hash(x))%1;engine.spark(3,x+sin(time*.7+i)*.3*u,y+u*2.6*k,z,(.3+u*.9)*k,[.66,.64,.74],.42*(1-u),{seed:i*13+x,add:false,spin:u});}}
    function quay(s){
      CRANES.forEach((c,i)=>{const q=crane(i,time);put('grua',M.move(q.x,0,RAIL));put('carro',M.move(q.x,24.1,q.z));
        const swing=.03*sin(time*.9+i*2),broken=i===1&&(s.fall||s.stop===7||s.stop===6&&s.phase==='walk'),down=broken?21:q.y;put('spreader',M.move(q.x+swing*8,down,q.z),M.rz(swing));
        for(const a of [-1,1])for(const b of [-1,1])engine.beam([q.x+a,23.4,q.z+b*1.4],[q.x+a+swing*8,down+.8,q.z+b*1.4],.035,[.10,.09,.13],1,false);
        if(q.load&&!broken)put('caja'+(i*2+1)%6,M.move(q.x+swing*8,down-2.6,q.z),M.rz(swing));
        const blink=floor(time*1.6+i)%2;for(const x of [-7,7])engine.spark(0,q.x+x,24.4,RAIL+6,1.1,[1,.22,.16],blink?.95:.15);engine.spark(0,q.x,25.6,RAIL-36,1.5,[1,.22,.16],blink?.95:.15);
        for(const x of [-4,4]){engine.spark(0,q.x+x,22.2,RAIL+5,1.5,[1,.9,.66],.8);lamps.push([q.x+x,13,RAIL+3,22,.75,.62,.42,.8]);}});
      const u=(time*.03)%1,go=u<.5?u*2:2-u*2,x=lerp(64,112,ease(go));if(s.stop>=6)put('montacargas',M.move(x,0,-147.4),M.ry(u<.5?PI/2:-PI/2));
      put('lancha',M.move(-20+((time*3.4)%300),W.SEA+.3+.2*sin(time*1.6),-205),M.ry(PI/2),M.rx(.04*sin(time*2)));
      for(let i=0;i<4;i++)put('lancha',M.move(260-((time*(1.6+i*.5)+i*90)%360),W.SEA+.2*sin(time*1.4+i),-235-i*17),M.ry(-PI/2));
    }
    function deck(s){
      put('radar',M.move(156,W.DECK+22.6,-172),M.ry(time*1.7));put('radar',M.move(156,W.DECK+19.8,-170),M.ry(-time*2.6),M.scale(.6));
      const open=s.stop>11||s.stop===11&&s.phase==='walk'?ease((s.stop>11?1:s.leg)*4):0;for(const k of [-1,1])put('compuerta',M.move(152.4,W.DECK,-172+k*(.9+1.75*open)));
      for(const [x,z]of [[106,-173.6],[132.4,-165.4],[168,-163]])if(near(x,z,50))steam(x,W.DECK+2,z,.8);
      const turn=time*4;for(const [x,y,z]of [[152.3,W.DECK+2.9,-172],[163.8,W.DECK+3.2,-172],[196,W.DECK+7,-172]]){if(!near(x,z,70))continue;engine.spark(0,x-.2,y,z,1.2,[1,.4,.12],.9);lamps.push([x+cos(turn)*3,y,z+sin(turn)*3,8,1.2,.4,.12]);}
      flag(196,W.DECK+5.6,-172,1.9,1.1,[.35,.55,.95],-.6,1.3);
    }
    function farAway(){const a=time*.55,p=[232,24.4,-262],d=[cos(a),sin(a)];for(const k of [1,-1])engine.beam(p,[p[0]+d[0]*150*k,24,p[2]+d[1]*150*k],5,[1,.92,.66],.12);engine.spark(0,...p,8,[1,.92,.66],.7);
      for(let i=0;i<7;i++){const t=time*(.10+.02*i)+i*1.9,x=view.x+cos(t)*(30+i*7),z=view.z-38+sin(t)*(24+i*4),y=15+i*1.7+sin(time*.6+i)*2,f=sin(time*(6+i*.4)+i*2)*.5;for(const k of [-1,1])engine.beam([x,y,z],[x+k*.9*cos(t+PI/2),y+f*.8,z+k*.9*sin(t+PI/2)],.11,[.86,.84,.9],.9,false);}}

    const camera=(v)=>{view=v;engine.begin(v);};
    function light(s){if(s.dawn){const a={...s,dawn:0},l=light(a),o={};for(const k of Object.keys(l))o[k]=Array.isArray(l[k])?mix(l[k],DAWN[k],s.dawn):lerp(l[k],DAWN[k],s.dawn);o.sun=unit(...o.sun);return o;}const i=s.stop,a=MOODS[i],b=MOODS[min(MOODS.length-1,i+1)],t=s.phase==='walk'?ease(s.leg):0;if(!t)return{...a};const o={};for(const k of Object.keys(a))o[k]=Array.isArray(a[k])?mix(a[k],b[k],t):lerp(a[k],b[k],t);o.sun=unit(...o.sun);return o;}
    function world(s){
      const p=view;for(const id of Object.keys(zones)){if(id==='sea')continue;engine.draw(zones[id]);}engine.draw(zones.sea,null,{water:true});
      if(p.z>-75)offices(s);if(p.z<-40&&p.z>-150&&p.x<90)yard(s);if(p.z<-52)quay(s);if(p.x>60)deck(s);farAway();
      for(const l of W.LAMPS)lamps.push(l);if(s.stop>=11)lamps.push([172,17,-184,42,1.5,.9,.45,2],[202,17,-186,42,.5,.8,1.5,2]);if(s.stop>1&&s.stop<6)lamps.push([-5,13,-112,30,1.3,.8,.45,1.4],[10,8,-113,26,.5,.7,1.4,1.4]);
      for(const l of W.LAMPS)if(l[3]>=12&&near(l[0],l[2],70))engine.spark(0,l[0],l[1],l[2],1.7,[l[4]/1.7,l[5]/1.7,l[6]/1.7],.55);
    }
    function draw(s,cam,extra){
      time=s.age;lamps=[];camera(E.camera(cam));world(s);extra?.();const l=light(s);
      return engine.flush({...l,lamps,image:art.cielo},time,s.post||{});
    }
    return{engine,draw,parts,zones,put,flag,heli,lamp,steam,crane,get lamps(){return lamps;},get view(){return view;}};
  }
  const api={paths,create,crane,CRANES,RAIL,MOODS};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.PuertoRenderer=api;
})(typeof window!=='undefined'?window:globalThis);
