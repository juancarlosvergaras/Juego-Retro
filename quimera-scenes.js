(function(root){
  'use strict';
  // Planos del especial 01 (conjunto 'quimera'), hechos con las hojas del propio nivel: la tubería
  // que suena, el turno con el agua a las rodillas, Varela ante sus lotes y Vega sobre el muelle.
  const Scenes=root.ArcadeStoryScenes;if(!Scenes)return;
  const {clamp,ease,hash,shade,plate,cut,glow,vignette,flash,rain,heli}=Scenes.tools,images=Scenes.images;
  // Celda de una hoja de luchador, con los pies en (x, floor) y `size` de alto.
  function person(c,key,row,frame,x,floor,size,face=1,alpha=1){const img=images[key];if(!img)return;const k=size/76;c.save();c.imageSmoothingEnabled=false;c.translate(Math.round(x),Math.round(floor));c.scale(face*k,k);c.globalAlpha*=alpha;c.drawImage(img,Math.floor(frame)%12*120,row*98,120,98,-53,-91,120,98);c.restore();}
  function gait(c,key,phase,x,floor,size,face=1){const img=images[key];if(!img)return;const k=size/76;c.save();c.translate(Math.round(x),Math.round(floor));c.scale(face*k,k);c.drawImage(img,Math.floor(phase*32)%32*96,8*90,96,90,-47,-86,96,90);c.restore();}
  function shade2(c,x,y,w){c.fillStyle='rgba(6,8,16,.6)';c.beginPath();c.ellipse(x,y,w,w*.16,0,0,7);c.fill();}
  function worker(c,t,x,floor,size,phase=0){const f=root.WORKER_RUN_FRAMES?.[Math.floor(t*9+phase*3)%8],img=images.qWorkers;if(!f||!img)return;const [sx,sy,sw,sh,pivot,dir]=f,k=size/250;c.save();c.translate(x,floor);c.scale(dir,1);c.drawImage(img,sx,sy,sw,sh,-pivot*k,-sh*k,sw*k,sh*k);c.restore();}
  function facade(c,v,row,u,zoom=1){const img=images.qPort;return plate(c,img,v,{band:[0,row*362,2172,362],u,vy:.55,zoom});}
  function water(c,v,t,level,tone='22,74,92'){c.fillStyle='rgba('+tone+',.76)';c.beginPath();c.moveTo(0,v.h);c.lineTo(0,level);for(let x=0;x<=v.w;x+=16)c.lineTo(x,level+Math.sin(x*.021+t*2.6)*4+Math.sin(x*.052-t*3.4)*2);c.lineTo(v.w,v.h);c.fill();
    c.lineWidth=2;for(let i=0;i<40;i++){const x=(hash(i)*v.w*1.1+t*(18+hash(i+3)*30))%(v.w+80)-40,y=level+8+hash(i+20)*(v.h-level),w=14+hash(i+9)*36;c.globalAlpha=.24+.4*Math.abs(Math.sin(t*1.7+i));c.strokeStyle=i%5?'#8fd0d6':'#e6fbf6';c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x+w/2,y-3,x+w,y);c.stroke();}c.globalAlpha=1;}
  const load={qPort:'assets/worlds/quimera-puerto-dique.webp',qLab:'assets/worlds/distrito-quimera.png',qFront:'assets/sprites/quimera-frente.webp',qChamber:'assets/sprites/quimera-camara.webp',qObjects:'assets/sprites/quimera-objetos.webp',
    qWorkers:'assets/sprites/trabajadores-carrera-v4.png',qVarela:'assets/sprites/quimera-scientist.png',qLizard:'assets/sprites/quimera-lizard.png',qWolf:'assets/sprites/quimera-blackWolf.png',qGunner:'assets/sprites/quimera-gunner.png',qCap:'assets/sprites/quimera-fighter.png',qSteps:'assets/sprites/quimera-pasos-fighter.webp',qActions:'assets/sprites/quimera-acciones.webp'};
  Scenes.register('quimera',load,[
    // 1 · La lonja vacía; la tubería tiembla con cada tanda de tres golpes.
    {id:'golpes',dur:6.4,draw(c,t,v){
      facade(c,v,0,.02+t*.012,1.12);
      const beat=(t+.5)%2.3,knock=[0,.28,.56].some(k=>beat>k&&beat<k+.11),jolt=knock?Math.round(Math.sin(t*90)*4):0;
      cut(c,images.qFront,[686,0,420,170],v.w*.56,v.h*.80+jolt,v.w*.66);
      if(images.qFront)for(const k of [0,.28,.56]){const u=(beat-k)/.7;if(u>0&&u<1){c.save();c.globalAlpha=(1-u)*.8;c.strokeStyle='#ffd9a0';c.lineWidth=4*(1-u)+1;for(let i=0;i<2;i++){c.beginPath();c.ellipse(v.w*.44,v.h*.79,30+u*150+i*18,12+u*62+i*8,0,0,7);c.stroke();}c.restore();}}
      rain(c,v,t,.3);vignette(c,v,.9);}},
    // 2 · Inés golpea la compuerta; el agua sube y la luz de emergencia respira.
    {id:'agua',dur:7,draw(c,t,v){
      plate(c,images.qLab,v,{u:.98,vy:.7,zoom:1.08+t*.008});shade(c,v,'rgba(6,14,34,.42)');
      const floor=v.h*.88,gate=v.w*.84,k=v.h*.62/190;
      // Las dos hojas de la compuerta, cerradas, con el golpe de Inés en la chapa.
      const jolt=Math.sin(t*5.4)>.96?Math.round(Math.sin(t*80)*2):0;if(images.qChamber)for(const x of [422,844])c.drawImage(images.qChamber,x+114,122,192,190,Math.round(gate-96*k)+jolt,Math.round(floor+6-190*k),Math.round(192*k),Math.round(190*k));
      worker(c,t*.4,v.w*.20,floor,170,0);worker(c,t*.36,v.w*.33,floor+8,176,2);
      const hit=Math.max(0,Math.sin(t*5.4));root.ArcadeStorySprites?.draw(c,'ines',t*.35,gate-96*k-26+hit*7,floor+6,186);
      water(c,v,t,floor-34-t*3);const red=.5+.5*Math.sin(t*3.6);glow(c,v.w*.66,v.h*.08,v.w*.5,'255,58,38',.34*red);
      vignette(c,v,1);}},
    // 3 · Varela levanta el frasco; detrás, los tanques y las cajas de los lotes.
    {id:'lotes',dur:7,draw(c,t,v){
      plate(c,images.qLab,v,{u:.96-t*.006,vy:.62,zoom:1.12});const floor=v.h*.87;
      cut(c,images.qObjects,[0,170,260,166],v.w*.17,floor-v.h*.12,v.w*.33);
      shade2(c,v.w*.54,floor,64);person(c,'qVarela',2,3+Math.sin(t*2)*1.2+1.2,v.w*.54,floor,236,1);
      const lift=ease(clamp((t-1.4)/1.6)),x=v.w*.54+58,y=floor-128-lift*66;glow(c,x,y,60+16*Math.sin(t*4),'150,255,96',.8);
      const loom=ease(clamp((t-3)/2.4));if(loom>0){c.save();c.globalAlpha=.42*loom;person(c,'qLizard',2,3,v.w*.80,floor-10,340+40*loom,-1);c.restore();glow(c,v.w*.78,floor-190,150,'110,255,140',.25*loom);}
      for(let i=0;i<18;i++){const u=(t*.24+hash(i))%1;glow(c,v.w*(.62+hash(i+5)*.36),floor-40-u*260,5+hash(i)*5,'150,255,150',.5*(1-u));}
      flash(c,v,clamp(1-Math.abs(t-3)*7)*.35,'190,255,170');vignette(c,v,1);}},
    // 4 · El Lobo y el artillero esperan en el dique; Vega baja y Cap se ajusta las vendas.
    {id:'bajada',dur:7.4,draw(c,t,v){
      const cutAt=3.2;
      if(t<cutAt){facade(c,v,1,.52+t*.02,1.1);const floor=v.h*.88;shade2(c,v.w*.30,floor,70);person(c,'qWolf',10,2+Math.sin(t*3)*2+2,v.w*.30,floor,250,1);shade2(c,v.w*.72,floor-12,70);person(c,'qGunner',0,t*7,v.w*.72,floor-12,214,-1);rain(c,v,t,.3);flash(c,v,clamp(1-Math.abs(t-1.5)*8)*.6,'200,214,255');vignette(c,v,1);return;}
      const a=t-cutAt;facade(c,v,0,.52-a*.01,1.05);heli(c,v.w*(.60-.03*a),v.h*(.34+.02*Math.sin(a*2)),v.w*.62,t,{flip:true});
      const floor=v.h*.94;c.save();c.globalAlpha=.98;shade2(c,v.w*.26,floor,74);person(c,'qCap',2,2+Math.sin(a*3.2)*1.6+1.6,v.w*.26,floor,290,1);c.restore();rain(c,v,t,.34);vignette(c,v,.9);}}
  ]);
  root.ArcadeQuimeraScenes={person,gait,water};
})(window);
