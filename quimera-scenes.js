(function(root){
  'use strict';
  // Planos del especial 01 (conjunto 'quimera'), hechos con las hojas del propio nivel: la tubería
  // que suena, el turno con el agua a las rodillas, Varela ante sus lotes y Vega sobre el muelle.
  const Scenes=root.ArcadeStoryScenes;if(!Scenes)return;
  const {clamp,ease,hash,shade,plate,cut,glow,vignette,flash,rain,heli,ringPx,bubble}=Scenes.tools,images=Scenes.images;
  // Celda de una hoja de luchador, con los pies en (x, floor) y `size` de alto.
  function person(c,key,row,frame,x,floor,size,face=1,alpha=1){const img=images[key];if(!img)return;const k=size/76;c.save();c.imageSmoothingEnabled=false;c.translate(Math.round(x),Math.round(floor));c.scale(face*k,k);c.globalAlpha*=alpha;c.drawImage(img,Math.floor(frame)%12*120,row*98,120,98,-53,-91,120,98);c.restore();}
  function gait(c,key,phase,x,floor,size,face=1){const img=images[key];if(!img)return;const k=size/76;c.save();c.translate(Math.round(x),Math.round(floor));c.scale(face*k,k);c.drawImage(img,Math.floor(phase*32)%32*96,8*90,96,90,-47,-86,96,90);c.restore();}
  function shade2(c,x,y,w){c.fillStyle='rgba(6,8,16,.6)';c.beginPath();c.ellipse(x,y,w,w*.16,0,0,7);c.fill();}
  function facade(c,v,row,u,zoom=1){const img=images.qPort;return plate(c,img,v,{band:[0,row*362,2172,362],u,vy:.55,zoom});}
  // Agua turbia: más opaca cuanto más honda, con la línea de espuma y destellos por bloques.
  function water(c,v,t,level,tone='22,74,92'){
    const wave=x=>Math.round((Math.sin(x*.021+t*2.6)*4+Math.sin(x*.052-t*3.4)*2)/2)*2,g=c.createLinearGradient(0,level,0,v.h);g.addColorStop(0,'rgba('+tone+',.5)');g.addColorStop(.5,'rgba('+tone+',.78)');g.addColorStop(1,'rgba(6,22,40,.94)');c.fillStyle=g;
    for(let x=0;x<v.w;x+=8)c.fillRect(x,level+wave(x),8,v.h);
    for(let x=0;x<v.w;x+=8){const y=level+wave(x),h=hash(Math.floor(x/8)+Math.floor(t*6)*7);c.fillStyle=h>.7?'#e6fbf6':'#7fc3cc';c.globalAlpha=.55+.4*h;c.fillRect(x,y,8,2);if(h>.45){c.globalAlpha=.3;c.fillRect(x,y+4,6,2);}}
    // Reflejos rotos: se estiran y se aprietan con la corriente.
    for(let i=0;i<70;i++){const d=hash(i+20)**1.4,y=level+12+Math.floor(d*(v.h-level)/6)*6,x=(hash(i)*v.w*1.1+t*(14+hash(i+3)*26)*(1+d))%(v.w+120)-60,w=(8+hash(i+9)*30)*(.6+d)*(.6+.4*Math.sin(t*2.3+i));c.globalAlpha=(.2+.4*Math.abs(Math.sin(t*1.7+i)))*(1-d*.5);c.fillStyle=i%6?'#5fb2c2':i%4?'#ffb08a':'#d8f6f4';c.fillRect(Math.round(x/2)*2,y+wave(x)*.5,Math.max(4,Math.round(w/2)*2),2);}
    for(let i=0;i<14;i++){const u=(t*(.3+hash(i)*.3)+hash(i+5))%1;bubble(c,hash(i+31)*v.w,v.h-u*(v.h-level-10),4+hash(i+8)*6,.5*(1-u));}c.globalAlpha=1;}
  const load={qPort:'assets/worlds/quimera-puerto-dique.webp',qLab:'assets/worlds/distrito-quimera.png',qFront:'assets/sprites/quimera-frente.webp',qChamber:'assets/sprites/quimera-camara.webp',qObjects:'assets/sprites/quimera-objetos.webp',
    qShift:'assets/sprites/trabajadores-descanso-huida-v3.png',qVarela:'assets/sprites/quimera-scientist.png',qLizard:'assets/sprites/quimera-lizard.png',qWolf:'assets/sprites/quimera-blackWolf.png',qGunner:'assets/sprites/quimera-gunner.png',qCap:'assets/sprites/quimera-fighter.png',qSteps:'assets/sprites/quimera-pasos-fighter.webp',qActions:'assets/sprites/quimera-acciones.webp'};
  Scenes.register('quimera',load,[
    // 1 · La lonja vacía; la tubería tiembla con cada tanda de tres golpes.
    {id:'golpes',dur:6.4,draw(c,t,v){
      facade(c,v,0,.02+t*.012,1.12);
      const beat=(t+.5)%2.3,knock=[0,.28,.56].some(k=>beat>k&&beat<k+.11),jolt=knock?Math.round(Math.sin(t*90)*4):0;
      cut(c,images.qFront,[686,0,420,170],v.w*.56,v.h*.80+jolt,v.w*.66);
      if(images.qFront)for(const k of [0,.28,.56]){const u=(beat-k)/.7;if(u>0&&u<1){
        // Cada golpe despega óxido y agua de la tubería, y el eco se abre en dos aros.
        for(let i=0;i<16;i++){const a=-Math.PI*(.08+.84*hash(i+k*50)),r=u*(70+hash(i+7)*130);c.globalAlpha=1-u;c.fillStyle=i%3?'#ffcf8a':i%2?'#b8642e':'#cfeff2';const s=i%4?4:6;c.fillRect(Math.round(v.w*.44+Math.cos(a)*r),Math.round(v.h*.78+Math.sin(a)*r*.7+u*u*90),s,s);}c.globalAlpha=1;
        for(let i=0;i<2;i++)ringPx(c,v.w*.44,v.h*.79,30+u*150+i*18,12+u*62+i*8,'#ffd9a0',(1-u)*.55,{size:u>.5?2:4,gap:1.6});}}
      rain(c,v,t,.3);vignette(c,v,.9);}},
    // 2 · Inés golpea la compuerta; el agua sube y la luz de emergencia respira.
    {id:'agua',dur:7,draw(c,t,v){
      plate(c,images.qLab,v,{u:.98,vy:.7,zoom:1.08+t*.008});shade(c,v,'rgba(6,14,34,.42)');
      const floor=v.h*.88,gate=v.w*.84,k=v.h*.62/190;
      // Las dos hojas de la compuerta, cerradas, con el golpe de Inés en la chapa.
      const jolt=Math.sin(t*5.4)>.96?Math.round(Math.sin(t*80)*2):0;if(images.qChamber)for(const x of [422,844])c.drawImage(images.qChamber,x+114,122,192,190,Math.round(gate-96*k)+jolt,Math.round(floor+6-190*k),Math.round(192*k),Math.round(190*k));
      // El turno, con el agua a las rodillas: uno pide auxilio con los brazos y otro señala la compuerta.
      const crew=(row,cells,x,y,size,phase)=>{const img=images.qShift;if(!img)return;c.imageSmoothingEnabled=false;const w=img.width/4,h=img.height/4,k=size/h,n=cells[Math.floor((t*.9+phase)%cells.length)],breath=1+.012*Math.sin(t*3.1+phase*4);c.save();c.translate(Math.round(x+Math.sin(t*1.3+phase*3)*3),Math.round(y));c.scale(1,breath);c.drawImage(img,n%4*w+1,(row+Math.floor(n/4))*h+1,w-2,h-2,-w*k/2,-h*k*.96,w*k,h*k);c.restore();};
      crew(1,[4,5,4,0],v.w*.17,floor,196,0);crew(1,[3,0,3,2],v.w*.32,floor+8,202,1.6);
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
      // Vega se queda a dos metros del muelle; Cap salta, cae agachado, se aprieta las vendas y echa a andar.
      const a=t-cutAt,floor=v.h*.94,size=250,come=ease(clamp(a/1.5)),leave=ease(clamp((a-3.4)/3)),hx=v.w*(1.1-.44*come+.5*leave),hy=v.h*(.20+.10*come-.24*leave)+Math.sin(a*2.1)*5;
      facade(c,v,0,.52-a*.008,1.05);heli(c,hx,hy,v.w*.40,t,{flip:true,tilt:-.05*(1-come)+.08*leave});
      const jump=clamp((a-1.7)/.62),x0=v.w*.58,x1=v.w*.34;
      if(a>1.7){
        if(jump<1){const x=x0+(x1-x0)*jump,y=v.h*.34+(floor-v.h*.34)*jump*jump-Math.sin(jump*Math.PI)*36;person(c,'qCap',3,5+jump*2,x,y,size,-1);}
        else if(a<2.75){const u=(a-2.32)/.43;shade2(c,x1,floor,74);person(c,'qCap',3,u<.6?0:1,x1,floor,size,1);for(let i=0;i<22;i++){const s=clamp(u),a=-Math.PI*(.04+.92*hash(i)),r=34+s*(50+hash(i+3)*70);c.globalAlpha=(1-s)*.85;c.fillStyle=i%3?'#bfe2ec':'#f2ffff';c.fillRect(Math.round(x1+Math.cos(a)*r),Math.round(floor+Math.sin(a)*r*.42+s*s*20),4,i%2?4:6);}c.globalAlpha=1;}
        else if(a<4.6){shade2(c,x1,floor,70);person(c,'qCap',12,2+(Math.sin((a-2.75)*5)*.5+.5)*3.4,x1,floor,size,1);}
        else{const go=Math.min(a-4.6,3.2),x=x1+go*64;shade2(c,x,floor,70);if(go<3.2)gait(c,'qSteps',(go*64)/(52*size/46)*1.02,x,floor,size,1);else person(c,'qCap',0,(a*8)%12,x,floor,size,1);}
      }
      rain(c,v,t,.34);vignette(c,v,.9);}}
  ]);
  root.ArcadeQuimeraScenes={person,gait,water};
})(window);
