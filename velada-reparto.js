(function(root){
  'use strict';
  // Quién sale en La Velada y cómo se mueve: posturas de Cap, del DJ, de los vecinos y del perro.
  const node=typeof module!=='undefined'&&module.exports,M=node?require('./velada-motor.js'):root.VeladaMotor,A=node?require('./velada-actores.js'):root.VeladaActores;
  const {X}=M,{blend,ease,clamp,lerp}=A,{sin,cos,abs,PI,max,min,floor}=Math,TAU=PI*2;
  const NAMES=['panadera','sombrerero','musica','nina','relojero','enterrador','florista','cartero','cola'];

  // ═════════════ Posturas ═════════════
  // Cada una recibe el esqueleto, el segundo y el pulso de la música (de 1 a 0 en cada golpe).
  const hands=(r,l,rr)=>({handL:l,handR:rr});
  const CAP={
    calma:(r,t)=>A.stand(r,t),
    alerta:(r,t)=>({...A.stand(r,t,{wide:1.5,crouch:.06}),chest:[.12,sin(t*.9)*.12,0],head:[-.05,sin(t*1.3)*.5,0],wide:.5,handL:{p:[.27,1.0,.2],aim:[-.1,.4,.9]},handR:{p:[-.27,1.0,.2],aim:[.1,.4,.9]}}),
    miedo:(r,t)=>({...A.stand(r,t,{wide:1.3,crouch:.05}),shift:[sin(t*31)*.004,-.06,-.03],spine:[-.16,0,0],chest:[-.1,0,0],head:[.06,sin(t*2)*.12,0],wide:1,brow:1,jaw:.9,handL:{p:[.3,1.12,.3],aim:[.1,.9,.35],back:[0,-.2,-1]},handR:{p:[-.3,1.12,.3],aim:[-.1,.9,.35],back:[0,-.2,-1]}}),
    sentado:(r,t)=>({shift:[0,-.56,0],hips:[-.18,0,0],spine:[.14,0,0],chest:[.1,0,0],head:[-.06+sin(t*1.4)*.04,sin(t*1.1)*.35,.08],footL:{p:[.2,.1,.52],pole:[.3,1,.3]},footR:{p:[-.16,.1,.58],pole:[-.2,1,.4]},handL:{p:[.34,.34,-.16],aim:[.4,-.7,-.3]},handR:{p:[-.12,1.42,.16],aim:[.3,.9,.1],pole:[-1,-.2,.2]},blink:.35}),
    tumbado:()=>({shift:[0,-.62,0],hips:[-1.35,0,0],spine:[-.1,0,0],chest:[-.05,0,0],head:[.1,.3,0],footL:{p:[.26,.1,.55],pole:[.3,1,.3]},footR:{p:[-.1,.1,.72],pole:[-.2,1,.4]},handL:{p:[.55,.14,-.45],aim:[.7,0,-.5]},handR:{p:[-.5,.14,-.75],aim:[-.4,0,-.8]},blink:1}),
    cae:(r,t)=>({shift:[0,.02,0],hips:[-1.1+sin(t*1.7)*.2,sin(t*.9)*.3,sin(t*1.2)*.25],spine:[-.2,0,0],chest:[-.2,sin(t*2)*.1,0],head:[.35,sin(t*1.5)*.2,0],wide:1,brow:1,jaw:1,footL:{p:[.3+sin(t*3)*.08,.42+cos(t*2.3)*.12,.5],pole:[.4,.6,1]},footR:{p:[-.28+cos(t*2.7)*.08,.5+sin(t*2.9)*.12,.42],pole:[-.4,.6,1]},handL:{p:[.62+sin(t*4)*.05,1.25+cos(t*4.4)*.12,.42],aim:[.6,.6,.5]},handR:{p:[-.62+cos(t*4.2)*.05,1.3+sin(t*3.8)*.12,.4],aim:[-.6,.6,.5]}}),
    salto:(r,t)=>({shift:[0,.1,0],hips:[.2,0,0],spine:[.1,0,0],chest:[-.1,0,0],head:[-.15,0,0],footL:{p:[.14,.4,.3]},footR:{p:[-.14,.28,-.25],pitch:.6},handL:{p:[.42,1.55,.2],aim:[.3,1,0]},handR:{p:[-.42,1.55,.2],aim:[-.3,1,0]}}),
    mira:(r,t)=>({...A.stand(r,t),head:[-.5,0,0],chest:[-.1,0,0],jaw:.35,brow:.8,wide:.6}),
    manos:(r,t)=>({...A.stand(r,t),chest:[.1,0,0],neck:[.2,0,0],head:[.3,0,0],handL:{p:[.16,1.12,.3],aim:[-.15,.75,.5],back:[.2,-.5,1]},handR:{p:[-.16,1.12,.3],aim:[.15,.75,.5],back:[-.2,-.5,1]}}),
    coge:(r,t)=>({...A.stand(r,t,{wide:1.3}),chest:[-.14,0,0],head:[-.35,0,0],brow:.6,handL:{p:[.2,1.75,.28],aim:[0,1,.2]},handR:{p:[-.2,1.62,.3],aim:[0,1,.2]}}),
    saluda:(r,t)=>({...A.stand(r,t),head:[-.06,.15,0],handR:{p:[-.34+sin(t*8)*.07,1.52,.18],aim:[sin(t*8)*.3,1,.1],back:[0,-.1,-1],pole:[-1,-.4,0]}})
  };
  // Con la guitarra: el cuerpo, cómo se inclina el mástil y dónde va la mano que pisa las cuerdas.
  const base=(r,t,beat,o={})=>({...A.stand(r,t,{wide:2.05,crouch:.06}),shift:[0,-.075-beat*.022,0],hips:[0,-.1,0],spine:[.03,-.03,0],chest:[.06+beat*.03,-.06,0],neck:[.05,0,0],head:[.1+beat*.07,.12,.03],footL:{p:[.3,.1,.1],yaw:.45},footR:{p:[-.3,.1,-.1],yaw:-.2,pitch:beat*.12},...o});
  const PLAY={
    calma:(r,t,b)=>[base(r,t,b),{aim:[.86,.42+.03*sin(t*2),.1],fret:.32}],
    left:(r,t,b)=>[base(r,t,b,{shift:[-.13,-.1,0],hips:[0,-.24,.1],spine:[.02,-.12,.12],chest:[.04,-.2,.14],head:[.12,-.3,.2],footL:{p:[.36,.1,.12],yaw:.4,pitch:.3},footR:{p:[-.38,.1,-.04],yaw:-.3}}),{aim:[.72,.66,.16],fret:.46}],
    down:(r,t,b)=>[base(r,t,b,{shift:[0,-.24,.02],hips:[.16,-.1,0],spine:[.16,0,0],chest:[.24,-.08,0],head:[.2,.05,0],footL:{p:[.4,.1,.16],yaw:.5},footR:{p:[-.4,.1,-.12],yaw:-.4},frown:.6}),{aim:[.98,.06,.16],fret:.22}],
    up:(r,t,b)=>[base(r,t,b,{shift:[-.02,.0,-.02],hips:[-.06,-.1,0],spine:[-.14,0,0],chest:[-.24,-.05,0],head:[-.32,.1,0],footL:{p:[.28,.1,.12],yaw:.4},footR:{p:[-.3,.12,-.1],pitch:.45},jaw:.7,blink:.8}),{aim:[.66,.72,.2],fret:.5}],
    right:(r,t,b)=>[base(r,t,b,{shift:[.13,-.09,.02],hips:[0,.12,-.1],spine:[.02,.1,-.1],chest:[.06,.16,-.12],head:[.08,.42,-.14],footL:{p:[.42,.1,.14],yaw:.6},footR:{p:[-.32,.1,-.12],yaw:-.1,pitch:.4}}),{aim:[.96,.24,.24],fret:.28}],
    miss:(r,t,b)=>[base(r,t,b,{shift:[-.03,-.1,-.05],spine:[.14,0,.05],chest:[.2,.1,.05],head:[.3,-.25,.16],brow:1,wide:.4,jaw:.6,blink:.5}),{aim:[.9,.1,.1],fret:.4}],
    gana:(r,t,b)=>[base(r,t,b,{shift:[0,-.02+.07*abs(sin(t*7)),0],chest:[-.16,0,0],head:[-.2,.1,0],jaw:.8,brow:.5}),{aim:[.38,.92,.1],fret:.5}],
    pierde:(r,t,b)=>[base(r,t,0,{shift:[0,-.16,0],hips:[.1,0,0],spine:[.3,0,0],chest:[.3,0,0],neck:[.2,0,0],head:[.35,0,0],blink:.7,brow:-.4}),{aim:[.92,-.12,.1],fret:.3}],
    cuelga:(r,t)=>[{...A.stand(r,t),head:[-.04,.08,0]},{p:[.02,.93,.17],aim:[.8,-.36,.1],fret:.4}]
  };
  // El DJ mide las cosas en su propia escala: la mesa le queda a la altura del ombligo.
  const deck=(x,y=1.02,z=.5,o={})=>({p:[x,y,z],aim:[-.12*Math.sign(x),-.62,.78],back:[0,.75,.66],pole:[Math.sign(x)*1,-.25,-.5],...o});
  const stoop=(r,t,b,o={})=>({shift:[sin(t*.8)*.02,-.05-b*.02,.02],hips:[.08,0,0],spine:[.14,sin(t*.7)*.04,0],chest:[.22+b*.05,sin(t*.9)*.05,0],neck:[.12,0,0],head:[-.34+b*.12,sin(t*.8)*.12,sin(t*.6)*.05],jaw:.12,footL:{p:[.24,.1,.02]},footR:{p:[-.24,.1,.02]},handL:deck(.6+sin(t*3)*.03),handR:deck(-.6+cos(t*3)*.03),...o});
  const DJ={
    calma:(r,t,b)=>stoop(r,t,b),
    left:(r,t,b)=>stoop(r,t,b,{shift:[-.16,-.02,0],spine:[.08,-.16,.14],chest:[.1,-.24,.14],head:[-.22,-.36,.2],jaw:.95,handR:{p:[-.98,1.62,.34],aim:[-.5,.85,.2],pole:[-1,-.6,-.1]},handL:deck(.5)}),
    down:(r,t,b)=>stoop(r,t,b,{shift:[0,-.18,.08],spine:[.3,0,0],chest:[.36,0,0],head:[-.2,0,0],jaw:1,handL:deck(.42,1.0,.56),handR:deck(-.42,1.0,.56)}),
    up:(r,t,b)=>stoop(r,t,b,{shift:[0,.07,0],hips:[0,0,0],spine:[-.1,0,0],chest:[-.12,0,0],neck:[0,0,0],head:[-.42,0,.05],jaw:1,handL:{p:[.6,2.12,.22],aim:[.2,1,.1],pole:[1,-.3,0]},handR:{p:[-.6,2.12,.22],aim:[-.2,1,.1],pole:[-1,-.3,0]}}),
    right:(r,t,b)=>stoop(r,t,b,{shift:[.16,-.02,0],spine:[.08,.16,-.14],chest:[.1,.24,-.14],head:[-.22,.36,-.2],jaw:.95,handL:{p:[.98,1.62,.34],aim:[.5,.85,.2],pole:[1,-.6,-.1]},handR:deck(-.5)}),
    habla:(r,t,b)=>stoop(r,t,b,{chest:[.16,sin(t*1.7)*.12,0],head:[-.26+sin(t*5)*.05,sin(t*1.3)*.2,0],jaw:.25+.45*abs(sin(t*9)),handL:{p:[.62,1.32+sin(t*2.4)*.08,.5],aim:[.4,.5,.75],back:[0,-.6,-.5]},handR:deck(-.6)}),
    rie:(r,t)=>stoop(r,t,0,{shift:[0,.02+.025*abs(sin(t*11)),0],spine:[-.12,0,0],chest:[-.12+.06*sin(t*22),0,0],neck:[.16,0,0],head:[-.3+.06*sin(t*22),0,.1],jaw:.7+.3*abs(sin(t*11)),handL:{p:[.34,1.24,.34],aim:[-.9,.1,.2]},handR:deck(-.62)}),
    asoma:(r,t)=>stoop(r,t,0,{shift:[.05,-.02,.34],hips:[.34,0,0],spine:[.34,0,0],chest:[.24,0,0],neck:[-.2,0,0],head:[-.7,.05,sin(t)*.06],jaw:.1,handL:deck(.52,1.03,.78),handR:deck(-.52,1.03,.78)}),
    senala:(r,t)=>stoop(r,t,0,{shift:[.1,0,.1],chest:[.12,.3,-.05],head:[-.2,.4,0],jaw:.5+.4*abs(sin(t*9)),handL:{p:[.86,1.5,.82],aim:[.55,-.05,.85],back:[0,1,.1],pole:[.6,-1,-.2]},handR:deck(-.55)}),
    rabia:(r,t)=>stoop(r,t,0,{shift:[sin(t*37)*.008,-.12,.12],spine:[.3,0,0],chest:[.34,0,sin(t*31)*.02],head:[-.42,0,sin(t*29)*.03],jaw:.9,handL:{p:[.5,1.03,.62],aim:[-.2,-.8,.5]},handR:{p:[-.5,1.03,.62],aim:[.2,-.8,.5]}}),
    vencido:(r,t)=>stoop(r,t,0,{shift:[0,-.12,0],spine:[.34,0,0],chest:[.36,0,0],neck:[.3,0,0],head:[.2,.1,.12],jaw:.25,handL:deck(.62),handR:deck(-.62)}),
    saluda:(r,t)=>stoop(r,t,0,{chest:[.05,.15,0],head:[-.2,.3,0],jaw:.5,handL:{p:[.62+sin(t*6)*.1,1.95,.3],aim:[sin(t*6)*.35,1,.1],back:[0,-.1,-1],pole:[1,-.4,0]}})
  };
  // Vecinos y horda.
  const slump=(r,t,s=0,o={})=>{const q=t+s*1.7;return{...A.stand(r,q,{seed:s}),spine:[.12,sin(q*.5)*.06,sin(q*.7)*.05],chest:[.2,0,0],neck:[.12,0,0],head:[-.24+sin(q*.9)*.05,sin(q*.43)*.2,.08*sin(q*.6+s)],jaw:.12+.08*sin(q*1.3),...o};};
  const FOLK={
    quieto:(r,t,s)=>slump(r,t,s),
    habla:(r,t,s)=>slump(r,t,s,{jaw:.2+.5*abs(sin(t*8)),chest:[.1,sin(t*1.6)*.12,0],head:[-.12,sin(t*1.4)*.15,0],handL:{p:[.32,1.06+sin(t*2.6)*.07,.34],aim:[.3,.45,.8],back:[0,-.5,-.6]}}),
    saluda:(r,t,s)=>slump(r,t,s,{head:[-.16,0,.1],jaw:.5,handR:{p:[-.38+sin(t*7+s)*.06,1.62,.16],aim:[sin(t*7+s)*.3,1,.1],back:[0,-.1,-1],pole:[-1,-.4,0]}}),
    baila:(r,t,s,b=0)=>{const k=t*PI*2.13+s,w=sin(k);return{shift:[w*.07,-.05-abs(cos(k))*.05,0],hips:[0,w*.25,w*.12],spine:[.05,-w*.12,-w*.08],chest:[.08,-w*.2,-w*.06],neck:[0,0,0],head:[-.12+.1*cos(k*2),w*.15,w*.14],jaw:.4+.3*abs(w),footL:{p:[.2,.1+max(0,w)*.07,.04]},footR:{p:[-.2,.1+max(0,-w)*.07,-.02]},handL:{p:[.36+w*.08,1.32+.3*max(0,sin(k+s)),.22],aim:[.2,1,.2]},handR:{p:[-.36+w*.08,1.32+.3*max(0,-sin(k+s)),.22],aim:[-.2,1,.2]}};},
    brazos:(r,t,s)=>{const k=t*PI*2.13+s,w=sin(k);return{...slump(r,t,s),shift:[w*.04,.02+.05*abs(w),0],chest:[-.05,w*.08,w*.06],head:[-.2,0,w*.1],jaw:.8,handL:{p:[.34+w*.08,1.78,.1],aim:[.15+w*.3,1,.1]},handR:{p:[-.34+w*.08,1.72+.08*w,.1],aim:[-.15+w*.3,1,.1]}};},
    acecha:(r,t,s,v=1)=>{const w=A.walk(r,t*.55*v+s*.37,.7*v,{wide:1.1,arms:.2,lean:.28}),q=sin(t*1.9+s);return{...w,chest:[.24,q*.12,q*.1],head:[-.3,q*.2,.25*sin(t*.8+s)],jaw:.45+.25*q,handL:{p:[.24,1.3+q*.06,.52],aim:[-.1,.15,1],back:[0,1,0],pole:[.6,-1,0]},handR:{p:[-.24,1.22-q*.06,.5],aim:[.1,.1,1],back:[0,1,0],pole:[-.6,-1,0]}};},
    corre:(r,t,s)=>{const w=A.walk(r,t*1.75+s*.37,3.4,{lean:.4,arms:.4}),q=sin(t*9+s);return{...w,head:[-.45,q*.15,q*.12],jaw:.8,handL:{p:[.26,1.32+q*.09,.5],aim:[0,.3,1],pole:[.6,-1,0]},handR:{p:[-.26,1.26-q*.09,.5],aim:[0,.3,1],pole:[-.6,-1,0]}};},
    asoma:(r,t,s)=>slump(r,t,s,{shift:[0,-.04,.05],chest:[.3,0,.1],head:[-.3,.3,.3],jaw:.6,handL:{p:[.28,1.38,.42],aim:[-.4,.6,.7]},handR:{p:[-.3,1.05,.3],aim:[0,-.5,.8]}})
  };
  /** Mezcla dos posturas con su instrumento. */
  const mix=(a,b,k)=>[blend(a[0],b[0],k),blend(a[1]||{},b[1]||{},k)];

  // ═════════════ De la postura a las piezas ═════════════
  function create(lib){
    const rigs={};for(const n of ['cap','dj',...NAMES])rigs[n]=A.rig(lib[n]);
    const attach=(r,s,k)=>A.single(X.mul(s.world['hand'+k],X.move(...r.at['hand'+k].map(v=>-v))));
    const O={
      rigs,
      cap(model,pose,o={}){const r=rigs.cap,s=A.solve(r,pose,model),h=o.hands||['floja','floja'],q=[{mesh:lib.cap,bones:s.bones,model,...o.more},...['L','R'].map((k,i)=>({mesh:lib['mano-'+h[i]+'-'+k],bones:attach(r,s,k),model,...o.more}))];q.solved=s;q.rig=r;return q;},
      /** Cap con la guitarra puesta. play: [postura, {aim, fret, p…}]. */
      band(model,[pose,g={}],o={}){const r=rigs.cap,n=A.vec.len(g.aim||[1,0,0])||1,s=A.strung(r,pose,model,{guitar:{...A.GUITAR,...(g.p?{p:g.p}:{}),aim:(g.aim||A.GUITAR.aim).map(v=>v/n)},fret:g.fret,strum:o.strum||0});const q=[{mesh:lib.cap,bones:s.bones,model,...o.more},{mesh:lib.guitarra,bones:A.single(s.guitar),model,...o.more},{mesh:lib['mano-mastil-L'],bones:attach(r,s,'L'),model,...o.more},{mesh:lib['mano-pua-R'],bones:attach(r,s,'R'),model,...o.more}];q.solved=s;q.rig=r;return q;},
      /** Una mano suelta en la escena: dónde está la muñeca, adónde apuntan los dedos y hacia dónde mira el dorso. */
      hand(k,name,{p,aim,back,size=1},more){const r=rigs.cap,rest=A.vec.unit(A.vec.sub(r.at['hand'+k],r.at['fore'+k])),m=A.carry(A.frame(rest,[0,-.1,1]),A.frame(aim,back),[0,0,0],p,size);return{mesh:lib['mano-'+name+'-'+k],bones:A.single(X.mul(m,X.move(...r.at['hand'+k].map(v=>-v)))),...more};},
      guitar:(model,more)=>[{mesh:lib.guitarra,bones:A.single(X.id()),model,...more}],
      dj(model,pose,o={}){const r=rigs.dj,s=A.solve(r,pose,model),h=o.hands||['garra','garra'],q=[{mesh:lib.dj,bones:s.bones,model,glow:o.glow||0,...o.more},...['L','R'].map((k,i)=>({mesh:lib['zarpa-'+h[i]+'-'+k],bones:attach(r,s,k),model,...o.more}))];q.solved=s;q.rig=r;return q;},
      folk(name,model,pose,more){const r=rigs[name],s=A.solve(r,pose,model),q=[{mesh:lib[name],bones:s.bones,model,...more}];q.solved=s;q.rig=r;q.model=model;return q;},
      /** Ojos encendidos en la oscuridad. */
      eyes(q,c='#ffe27a',k=1,size=.03){const s=q.solved,r=q.rig,m=q.model;return[['L',1],['R',-1]].map(([n,g])=>{const p=X.point(m,X.point(s.world['_eye'+n],[0,0,.05]));return{kind:'glow',p,s:size,c,k:2.2*k};}).concat([{kind:'glow',p:X.point(m,X.point(s.world._eyeL,[-.05,0,.05])),s:size*5,c,k:.22*k}]);},
      dog(model,t,o={}){const m=lib.perro,at=Object.fromEntries(m.bones.map(b=>[b.name,b.at])),W={},run=o.run||0,k=t*(o.rate||13),hop=run*abs(sin(k))*.05,out=new Float32Array(M.BONES*16);
        const J=(b,parent,rot)=>{const o=parent?A.vec.sub(at[b],at[parent]):at[b];W[b]=X.mul(X.mul(parent?W[parent]:X.move(0,hop+(o.sit?-.05:0),0),X.move(...o)),rot);};
        J('body',null,X.turn(run*sin(k)*.08+(o.happy?0:0),0,0));J('head','body',X.turn(o.sniff?.7+.1*sin(t*9):-.05+sin(t*2)*.06-run*sin(k)*.08,sin(t*.9)*.25*(1-run),o.tilt||0));J('jaw','head',X.turn(.15+.12*sin(t*11),0,0));J('tail','body',X.turn(0,sin(t*(o.happy?17:7))*(o.happy?.7:.25),0));for(const n of ['L','R']){const s=n==='L'?1:-1;J('ear'+n,'head',X.turn(run*sin(k+1)*.3,0,sin(t*3+s)*.06));J('front'+n,'body',X.turn(run*sin(k+(s>0?0:.7))*.85,0,0));J('back'+n,'body',X.turn(run*-sin(k+(s>0?.3:1))*.85,0,0));}
        m.bones.forEach((b,i)=>out.set(X.mul(W[b.name],X.move(-b.at[0],-b.at[1],-b.at[2])),i*16));return[{mesh:m,bones:out,model,...o.more}];}
    };
    return O;
  }
  const api={NAMES,CAP,PLAY,DJ,FOLK,mix,create,base,stoop};
  if(node)module.exports=api;else root.VeladaReparto=api;
})(typeof window!=='undefined'?window:globalThis);
