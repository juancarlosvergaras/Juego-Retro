(function(root){
  'use strict';
  // Armas en primera persona, con sus dos manos. Son piezas del motor 3D, así que la animación es
  // continua: retroceso, corredera, bomba, cañones que giran, cargador que sale y entra.
  // El cañón mira a −z; el origen está en la empuñadura y las medidas son metros.
  const E=root.PuertoMotor||(typeof require==='function'?require('./puerto-motor'):null),{L,M}=E,{sin,cos,PI,max,min,abs}=Math;
  const align=(root.PuertoJefe||(typeof require==='function'?require('./puerto-jefe'):null)).align;
  const clamp=(v,a=0,b=1)=>max(a,min(b,v)),lerp=(a,b,t)=>a+(b-a)*t,ease=t=>{t=clamp(t);return t*t*(3-2*t);},mix=(a,b,t)=>a.map((v,i)=>lerp(v,b[i],t));
  const parts={};let b=null;const part=(id,draw)=>{b=parts[id]=E.builder();draw();};
  const box=(x,y,z,w,h,d,o={})=>b.box(x,y,z,w,h,d,{uv:3,under:true,...o}),front=(x,y,z,r,l,o={})=>{b.push(M.move(x,y,z),M.rx(-PI/2));b.tube(0,0,0,r,l,{sides:12,uv:3,...o});b.pop();},ball=(x,y,z,r,o={})=>b.ball(x,y,z,r,{sides:10,rings:6,...o});
  const tilt=(x,y,z,a,draw)=>{b.push(M.move(x,y,z),M.rx(a));draw();b.pop();};
  const INK=0x3c4254,GUN=0x5a6278,STEEL=0x9aa4ba,WOOD=0xb0683a,OLIVE=0x7d8f58,GOLD=0xe8b450,SKIN=0xe9a878,GLOVE=0x6b4630,CLOTH=0x77854a;
  const grip=(tint,o={})=>tilt(0,-.005,.012,.26,()=>{box(0,-.118,0,.03,.12,.046,{side:o.side??L.goma,tint,uv:6,taper:-.004});});
  const guard=()=>{for(const [y,z,h,d]of [[-.044,-.03,.006,.052],[-.044,-.056,.036,.006]])box(0,y,z,.009,h,d,{side:L.pintura,tint:INK});tilt(0,-.012,-.028,-.25,()=>box(0,-.026,0,.008,.028,.007,{side:L.pintura,tint:STEEL}));};

  part('pistola',()=>{box(0,-.012,-.05,.028,.026,.17,{side:L.paneles,tint:GUN,uv:5});grip(0x5a4436,{side:L.madera});guard();front(0,.022,-.1,.0085,.052,{side:L.pintura,tint:STEEL,top:L.asfalto});box(0,-.026,-.095,.018,.014,.05,{side:L.pintura,tint:INK});});
  part('corredera',()=>{box(0,.012,-.044,.031,.032,.19,{side:L.acero,tint:0x8a94ac,uv:6,taper:.004});for(let i=0;i<5;i++)box(0,.015,.018+i*.007,.0325,.024,.003,{side:L.pintura,tint:INK});box(0,.044,-.13,.005,.009,.008,{side:L.nucleo});for(const s of [-1,1])box(s*.009,.044,.04,.006,.009,.008,{side:L.pintura,tint:INK});front(0,.028,-.139,.0082,.003,{side:L.asfalto,top:L.asfalto});});
  part('cargadorP',()=>box(0,-.10,0,.022,.1,.034,{side:L.municion,uv:5}));
  // Láser: cuerpo blanco y dorado con tubo de cristal, bobinas y aletas.
  part('laser',()=>{box(0,-.014,-.03,.036,.05,.17,{side:L.acero,tint:0xe8ecf6,uv:5,taper:.006});grip(0x3c4254);guard();box(0,.036,-.02,.022,.014,.12,{side:L.dorado,uv:6});front(0,.012,-.11,.021,.13,{side:L.cristal,uv:8,wrap:2});for(let i=0;i<4;i++)front(0,.012,-.122-i*.032,.028,.012,{side:L.dorado,uv:6,top:L.pintura});front(0,.012,-.24,.024,.03,{side:L.acero,r2:.013,tint:0xe8ecf6,top:L.cristal});for(const s of [-1,1]){b.push(M.move(s*.02,.012,.02),M.rz(-s*.5));box(s*.012,-.004,0,.03,.006,.08,{side:L.dorado,taper:.01,uv:6});b.pop();}for(const s of [-1,1])box(s*.0195,0,-.03,.003,.016,.09,{side:L.cristal,uv:7});});
  part('celda',()=>{b.tube(0,-.09,0,.014,.085,{side:L.cristal,sides:10,wrap:1,uv:8});b.tube(0,-.1,0,.017,.014,{side:L.dorado,sides:10});});
  part('ak',()=>{box(0,-.012,-.06,.036,.052,.25,{side:L.acero,tint:0x76809a,uv:5});box(0,.036,-.045,.03,.018,.2,{side:L.paneles,tint:0x8a94ac,uv:6,taper:.006});grip(WOOD,{side:L.madera});guard();box(0,-.01,-.255,.042,.036,.15,{side:L.madera,tint:WOOD,uv:5,taper:.006});box(0,.03,-.25,.032,.02,.14,{side:L.madera,tint:WOOD,uv:5,taper:.006});front(0,.012,-.32,.0095,.21,{side:L.pintura,tint:GUN,top:L.asfalto});front(0,.042,-.31,.0085,.08,{side:L.pintura,tint:GUN});box(0,.012,-.46,.012,.05,.012,{side:L.pintura,tint:INK});front(0,.012,-.52,.0135,.05,{side:L.pintura,tint:INK,top:L.asfalto});box(0,.056,-.16,.014,.012,.03,{side:L.pintura,tint:INK});box(0,.062,-.458,.006,.01,.006,{side:L.nucleo});tilt(0,-.004,.07,-.12,()=>{box(0,-.03,.1,.032,.062,.22,{side:L.madera,tint:WOOD,uv:4,taper:-.008});box(0,-.04,.212,.034,.082,.012,{side:L.goma,tint:0x60584f});});});
  part('cerrojo',()=>{box(.024,.016,0,.02,.01,.014,{side:L.pintura,tint:STEEL});});
  part('cargadorA',()=>{for(let i=0;i<5;i++)tilt(0,-.03*i,-.0035*i*i,-.10*i,()=>box(0,-.034,0,.026,.036,.052,{side:L.acero,tint:i===4?0x5a6278:0x8a7a60,uv:7}));});
  // Super: ametralleta rotativa dorada con tambor y cinta.
  part('super',()=>{box(0,-.03,-.03,.08,.09,.23,{side:L.dorado,uv:4.5,taper:.012});box(0,.06,-.03,.05,.022,.17,{side:L.acero,tint:0xe8ecf6,uv:5});grip(0x46382e);guard();front(0,.012,-.15,.052,.05,{side:L.acero,tint:0xd8deec,uv:5,sides:16});front(0,.012,-.2,.044,.03,{side:L.dorado,uv:5,sides:16});for(const s of [-1,1]){box(s*.043,-.012,-.03,.008,.05,.16,{side:L.cristal,uv:6});box(s*.047,-.018,.06,.01,.06,.03,{side:L.peligro,uv:7});}box(0,.082,-.03,.014,.03,.14,{side:L.pintura,tint:INK});box(0,.11,-.03,.018,.012,.17,{side:L.goma});box(0,.016,.1,.05,.06,.04,{side:L.paneles,tint:INK,uv:6});box(-.01,-.07,-.2,.026,.06,.035,{side:L.goma});});
  part('canones',()=>{for(let i=0;i<6;i++){const a=i*PI/3;front(cos(a)*.026,sin(a)*.026,0,.0105,.36,{side:L.acero,tint:0xb8c2d8,uv:6,sides:8,top:L.asfalto});}for(const z of [-.09,-.21,-.335])front(0,0,z,.042,.016,{side:L.dorado,sides:16,uv:6,top:L.dorado});front(0,0,0,.012,.34,{side:L.pintura,tint:INK,sides:6});});
  part('tambor',()=>{b.push(M.rz(PI/2));b.tube(0,-.04,0,.066,.08,{side:L.dorado,sides:16,uv:5,top:L.municion,bottom:true});b.pop();for(let i=0;i<7;i++){b.push(M.move(.044,.03+i*.016,-.02-i*.004),M.rz(PI/2));b.tube(0,-.022,0,.0068,.044,{side:L.dorado,sides:7});b.pop();}});
  part('escopeta',()=>{box(0,-.014,-.04,.04,.06,.21,{side:L.acero,tint:0x6e7890,uv:5,taper:.004});grip(WOOD,{side:L.madera});guard();for(const y of [.03,.002])front(0,y,-.14,.0145,y?.42:.33,{side:L.pintura,tint:y?0x7a849c:GUN,top:L.asfalto});box(0,.046,-.54,.006,.01,.006,{side:L.nucleo});for(let i=0;i<7;i++)box(0,.045,-.18-i*.05,.018,.004,.02,{side:L.pintura,tint:INK});for(let i=0;i<4;i++){b.push(M.move(-.024,.012,-.10+i*.03));b.tube(0,-.02,0,.009,.036,{side:L.pintura,tint:0xc8402e,sides:8});b.tube(0,-.024,0,.0095,.01,{side:L.dorado,sides:8});b.pop();}tilt(0,0,.06,-.14,()=>{box(0,-.034,.1,.036,.066,.22,{side:L.madera,tint:WOOD,uv:4,taper:-.01});});});
  part('bomba',()=>{box(0,-.026,0,.046,.042,.13,{side:L.madera,tint:WOOD,uv:5,taper:.006});for(let i=0;i<5;i++)box(0,-.027,-.045+i*.022,.048,.036,.006,{side:L.goma});});
  part('cartucho',()=>{b.tube(0,-.03,0,.0095,.045,{side:L.pintura,tint:0xc8402e,sides:9});b.tube(0,-.036,0,.0102,.012,{side:L.dorado,sides:9});});
  // Sabueso: cuatro tubos al hombro con visor, como el premio del Expreso 13.
  part('sabueso',()=>{for(const x of [-.034,.034])for(const y of [.006,.074]){front(x,y,.26,.031,.62,{side:L.blindaje,tint:OLIVE,uv:4,sides:12,top:L.asfalto});front(x,y,-.352,.0345,.02,{side:L.pintura,tint:STEEL,sides:12,top:L.asfalto});}for(const z of [.2,-.02,-.24])box(0,-.036,z,.146,.152,.024,{side:L.paneles,tint:0x6a7488,uv:6});box(0,-.03,.29,.13,.14,.06,{side:L.goma,taper:.01});box(-.09,.05,-.08,.05,.06,.11,{side:L.paneles,tint:0x8a94ac,uv:6});box(-.09,.056,-.022,.04,.046,.006,{side:L.pantalla,fit:true});front(-.09,.08,-.135,.024,.03,{side:L.pintura,tint:INK,top:L.cristal});box(.071,.012,-.06,.005,.06,.36,{side:L.peligro,uv:5});b.push(M.move(0,-.03,0));grip(0x6a4a34,{side:L.madera});guard();b.pop();box(0,-.12,-.2,.026,.09,.034,{side:L.goma});});
  part('misil',()=>{front(0,0,.10,.026,.17,{side:L.pintura,tint:0xe2dccf,sides:12});front(0,0,-.07,.026,.06,{side:L.pintura,tint:0xd0402e,r2:.004,sides:12});front(0,0,.02,.0268,.02,{side:L.peligro,sides:12,wrap:3});for(let i=0;i<4;i++){b.push(M.rz(i*PI/2));box(0,.022,.085,.004,.03,.04,{side:L.pintura,tint:0xb03c2e,taper:.004});b.pop();}front(0,0,.115,.02,.016,{side:L.asfalto,sides:10});});
  part('lapa',()=>{ball(0,0,0,.042,{side:L.blindaje,tint:OLIVE,uv:3});b.tube(0,-.012,0,.047,.024,{side:L.paneles,tint:INK,sides:14,uv:6});b.tube(0,.036,0,.016,.022,{side:L.pintura,tint:STEEL,sides:8});ball(0,.064,0,.012,{side:L.nucleo});for(let i=0;i<7;i++){const a=i/7*2*PI;ball(cos(a)*.047,-.006,sin(a)*.047,.011,{side:L.goma,sides:6,rings:4});}});
  // Botín: cajitas que se reconocen por su color y su marca.
  part('botin_balas',()=>{box(0,-.16,0,.44,.3,.28,{side:L.municion,fit:true,uv:1});for(let i=0;i<5;i++)b.tube(-.15+i*.075,.14,0,.028,.12,{side:L.dorado,sides:8,uv:4});});
  part('botin_vida',()=>{box(0,-.17,0,.46,.34,.26,{side:L.pintura,tint:0xf4f0ea,uv:1,taper:.02});for(const s of [-1,1]){box(0,-.04,s*.13,.22,.075,.02,{side:L.pintura,tint:0xe03a32});box(0,-.112,s*.13,.075,.22,.02,{side:L.pintura,tint:0xe03a32});}box(0,.17,0,.16,.05,.05,{side:L.pintura,tint:0x565c6a});});
  part('botin_moneda',()=>{for(let i=0;i<4;i++){b.push(M.move((i%2)*.05-.02,-.14+i*.07,(i%3)*.03));b.tube(0,0,0,.17,.06,{side:L.dorado,sides:16,wrap:3,top:L.dorado,uv:3});b.pop();}});
  part('botin_granada',()=>{b.push(M.scale(4.4,4.4,4.4));ball(0,0,0,.042,{side:L.blindaje,tint:OLIVE});b.tube(0,-.012,0,.047,.024,{side:L.paneles,tint:INK,sides:14});b.tube(0,.036,0,.016,.022,{side:L.pintura,tint:STEEL,sides:8});ball(0,.064,0,.012,{side:L.nucleo});b.pop();});
  part('botin_escopeta',()=>{for(let i=0;i<6;i++){b.push(M.move(-.14+(i%3)*.14,i>2?.0:-.16,i>2?.05:-.05));b.tube(0,0,0,.055,.2,{side:L.pintura,tint:0xc8402e,sides:10});b.tube(0,-.02,0,.058,.06,{side:L.dorado,sides:10});b.pop();}});
  part('botin_sabueso',()=>{b.push(M.scale(2.6,2.6,2.6));for(const x of [-.034,.034]){b.push(M.move(x,0,0),M.rx(PI/2));front(0,0,.07,.026,.12,{side:L.pintura,tint:0xe2dccf,sides:10});front(0,0,-.05,.026,.05,{side:L.pintura,tint:0xd0402e,r2:.004,sides:10});b.pop();}b.pop();});
  // Mano cerrada: guante sin dedos, nudillos y pulgar. Los dedos rodean el eje x por delante (−z).
  part('puno',()=>{b.push(M.scale(1,.94,1.05));ball(0,0,.012,.036,{side:L.pintura,tint:GLOVE});b.pop();for(let i=0;i<4;i++){const y=.024-i*.0165;b.push(M.move(-.018,y,-.02),M.rz(-PI/2));b.tube(0,0,0,.0105,.03,{side:L.pintura,tint:GLOVE,sides:7});b.pop();ball(.016,y,-.024,.0108,{side:L.pintura,tint:SKIN,sides:7,rings:4});b.push(M.move(.016,y,-.024),M.rz(-PI/2-.1),M.rx(.75));b.tube(0,0,0,.0098,.026,{side:L.pintura,tint:SKIN,sides:7,r2:.0085});b.pop();}b.push(M.move(-.022,.018,.004),M.rx(-1.1),M.rz(.25));b.tube(0,0,0,.0115,.042,{side:L.pintura,tint:SKIN,sides:7,r2:.0095});b.pop();ball(-.02,.018,.006,.0135,{side:L.pintura,tint:GLOVE,sides:7,rings:4});});
  // Antebrazo de un metro de largo útil .3: muñequera, piel y manga remangada.
  part('brazo',()=>{b.tube(0,0,0,.0275,.055,{side:L.goma,tint:GLOVE,sides:12,uv:5});b.tube(0,.05,0,.026,.12,{side:L.pintura,tint:SKIN,sides:12,r2:.037,uv:3});b.tube(0,.155,0,.044,.03,{side:L.lona,tint:CLOTH,sides:12,uv:5});b.tube(0,.18,0,.042,.26,{side:L.lona,tint:CLOTH,sides:12,r2:.058,uv:4});});

  // ── Montaje y postura ──
  // muzzle: boca; right/left: dónde agarra cada mano; hip: sitio en pantalla; kick: retroceso.
  const RIGS={
    pistola:{muzzle:[0,.028,-.15],left:[-.012,-.062,.012],hip:[.115,-.135,-.40],kick:.05,climb:.30,clip:'cargadorP',well:[0,-.02,.028]},laser:{muzzle:[0,.012,-.275],left:[-.012,-.062,.012],hip:[.125,-.14,-.40],kick:.024,climb:.10,clip:'celda',well:[0,-.012,.03]},
    ak:{muzzle:[0,.012,-.575],left:[-.004,-.03,-.26],hip:[.125,-.145,-.34],kick:.034,climb:.045,clip:'cargadorA',well:[0,-.012,-.10]},super:{muzzle:[0,.012,-.58],left:[-.012,-.066,-.2],hip:[.15,-.165,-.36],kick:.022,climb:.018,clip:'tambor',well:[0,-.09,-.07]},
    escopeta:{muzzle:[0,.03,-.565],left:[0,-.034,-.30],hip:[.13,-.15,-.33],kick:.10,climb:.22,clip:'cartucho',well:[0,-.02,-.04]},sabueso:{muzzle:[0,.04,-.38],left:[0,-.1,-.2],hip:[.19,-.17,-.36],kick:.12,climb:.10,clip:'misil',well:[-.034,.006,-.36]}};
  // v: {gun, cam, cursor, since (desde el disparo), reload 0..1 o null, swap 0..1, cover, walk, thrown 0..1 o null, spin}
  function pose(v,time){
    const R=RIGS[v.gun],c=v.cam,draws=[],since=v.since??9,k=v.gun==='super'||v.gun==='ak'?Math.exp(-since*17):Math.exp(-since*8.5),hit=k*(since<.012?since/.012:1);
    const tan=Math.tan(c.fov/2),yaw=Math.atan((v.cursor.x/480-1)*tan*c.aspect)*.72,pitch=Math.atan((1-v.cursor.y/270)*tan)*.72,step=v.walk||0;
    const cover=ease(v.cover||0),swap=v.swap||0,rl=v.reload??null,down=rl===null?0:ease(rl/.16)*(1-ease((rl-.84)/.16));
    const p=[R.hip[0]+yaw*.10+.007*sin(step*PI)-.035*down-.03*cover,R.hip[1]+pitch*.045-.010*abs(cos(step*PI))+.003*sin(time*1.7)-.30*swap+.02*down+.035*cover-.02*(v.thrown?sin(PI*clamp(v.thrown)):0),R.hip[2]+R.kick*hit+.05*cover+.02*down];
    const base=M.chain(M.move(c.x,c.y,c.z),M.ry(-c.yaw),M.rx(c.pitch),M.rz(c.roll||0)),gun=M.chain(base,M.move(...p),M.ry(-yaw-.05-.34*down-.22*cover),M.rx(pitch+R.climb*hit+.32*down+.85*cover-.9*swap),M.rz(-.46*down-.10*cover));
    const put=(id,m=null,o)=>draws.push([id,m?M.mul(gun,m):gun,o]);
    // Lo que se mueve dentro del arma.
    const cycle=clamp(1-since/.10),empty=rl!==null&&rl<.78;
    if(v.gun==='pistola'){put('pistola');put('corredera',M.move(0,0,.036*max(cycle,empty?1:0)));}
    else if(v.gun==='laser'){put('laser',null,since<.1?{glow:[.4,.9,1,.7*(1-since/.1)]}:undefined);}
    else if(v.gun==='ak'){put('ak');put('cerrojo',M.move(0,0,-.09+.05*max(cycle,rl!==null?sin(PI*clamp((rl-.80)/.14)):0)));}
    else if(v.gun==='super'){put('super');put('canones',M.chain(M.move(0,.012,-.23),M.rz(v.spin||0)),since<1?{glow:[1,.36,.12,.28*(1-since)]}:undefined);}
    else if(v.gun==='escopeta'){const slide=rl!==null?sin(PI*clamp((rl-.86)/.12)):sin(PI*clamp((since-.16)/.32));put('escopeta');put('bomba',M.move(0,.002,-.31+.085*slide));v.slide=slide;}
    else{put('sabueso');for(let i=0;i<(v.loaded??3);i++)put('misil',M.move([-.034,.034,-.034][i],[.006,.074,.074][i],-.27));}
    // Recarga: la mano izquierda suelta el cargador, baja a por otro y lo encaja.
    const grab=(m,q)=>M.point(m,...q);let left=grab(gun,R.left),clip=null;const right=grab(gun,[0,-.052,.022]),belt=grab(base,[-.12,-.42,-.26]);
    if(v.gun==='escopeta')left=grab(gun,[0,-.034,-.31+.085*(v.slide||0)]);
    const well=grab(gun,R.well);
    if(rl!==null){
      if(v.gun==='escopeta'){ // cartucho a cartucho
        const u=clamp((rl-.12)/.70)*4,t=u%1;if(rl>.12&&rl<.82){const h=t<.5?mix(belt,well,ease(t*2)):mix(well,belt,ease(t*2-1));left=h;if(t<.52)clip=h;}else if(rl<=.12)left=mix(left,belt,ease(rl/.12));else left=mix(belt,left,ease((rl-.82)/.06));}
      else{const q=rl<.14?mix(left,well,ease(rl/.14)):rl<.38?mix(well,belt,ease((rl-.16)/.2)):rl<.62?mix(belt,well,ease((rl-.42)/.2)):rl<.70?well:mix(well,left,ease((rl-.72)/.14));left=q;if(rl>.14&&rl<.38)clip=q;else if(rl>.42&&rl<.62)clip=q;}
      if(clip&&R.clip!=='misil'&&R.clip!=='cartucho')draws.push([R.clip,M.chain(M.move(clip[0]-gun[12],clip[1]-gun[13],clip[2]-gun[14]),gun)]);else if(clip)draws.push([R.clip,M.chain(M.move(clip[0]-gun[12],clip[1]-gun[13],clip[2]-gun[14]),gun)]);
    }
    if(!(rl!==null&&rl>.14&&rl<.62)&&!['cartucho','misil'].includes(R.clip))put(R.clip,M.move(...R.well));
    // Granada: la izquierda sube desde el cinto y la lanza.
    if(v.thrown!=null&&v.thrown<1){const u=v.thrown,a=grab(base,[-.30,-.16,-.30]),z=grab(base,[-.16,.02,-.62]),q=u<.4?mix(belt,a,ease(u/.4)):u<.62?mix(a,z,ease((u-.4)/.22)):mix(z,belt,ease((u-.62)/.38));left=q;if(u<.55)draws.push(['lapa',M.chain(M.move(q[0],q[1]+.035,q[2]),base.map((n,i)=>i>11&&i<15?0:n))]);}
    const spin=base.map((n,i)=>i>11&&i<15?0:n),hand=(at,elbow,flip,m)=>{draws.push(['puno',M.chain(M.move(...at),m,flip?M.chain(M.ry(PI*.92),M.rz(.12)):M.identity(),M.scale(1.12))]);const e=grab(base,elbow),d=e.map((n,i)=>n-at[i]),l=Math.hypot(...d)||1,w=at.map((n,i)=>n+d[i]/l*.026);draws.push(['brazo',align(w,w.map((n,i)=>n+d[i]/l*.44),.44,1,[0,0,1])]);};
    const rot=gun.map((n,i)=>i>11&&i<15?0:n);
    hand(right,[.30,-.50,-.02],false,rot);hand(left,[-.30,-.56,-.10],true,rl!==null||v.thrown!=null&&v.thrown<1?spin:rot);
    return{draws,muzzle:grab(gun,R.muzzle),eject:grab(gun,[.02,.03,-.03]),gun};
  }
  const api={parts,RIGS,pose};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.PuertoArmas=api;
})(typeof window!=='undefined'?window:globalThis);
