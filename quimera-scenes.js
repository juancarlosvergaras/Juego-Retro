(function(root){
  'use strict';
  // Planos del especial 01 (conjunto 'quimera'), hechos con las hojas del propio nivel: la tubería
  // que suena, Inés que la golpea con el agua a las rodillas, Varela ante sus lotes y Vega sobre el muelle.
  const Scenes=root.ArcadeStoryScenes;if(!Scenes)return;
  const {clamp,ease,hash,shade,plate,cut,glow,vignette,flash,rain,heli,bubble}=Scenes.tools,images=Scenes.images;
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
  const load={qPort:'assets/worlds/quimera-puerto-dique.webp',qLab:'assets/worlds/distrito-quimera.png',qChamber:'assets/sprites/quimera-camara.webp',qFauna:'assets/sprites/quimera-fauna.webp',qHammer:'assets/sprites/ines-llave-8.webp',qObjects:'assets/sprites/quimera-objetos.webp',
    qShift:'assets/sprites/trabajadores-descanso-huida-v3.png',qVarela:'assets/sprites/quimera-scientist.png',qWolf:'assets/sprites/quimera-blackWolf.png',qGunner:'assets/sprites/quimera-gunner.png',qCap:'assets/sprites/quimera-fighter.png',qSteps:'assets/sprites/quimera-pasos-fighter.webp',qActions:'assets/sprites/quimera-acciones.webp'};
  Scenes.register('quimera',load,[
    // 1 · La lonja vacía y, al final del muelle, una tubería que salta con cada golpe: tres y silencio.
    {id:'golpes',dur:6.6,draw(c,t,v){
      const cutAt=2.5;
      if(t<cutAt){facade(c,v,0,.02+ease(t/cutAt)*.10,1.12);
        // Solo queda una rata, que cruza el muelle mojado.
        const x=v.w*(1.02-t*.34),y=v.h*.86,img=images.qFauna;if(img){c.fillStyle='rgba(6,8,16,.5)';c.beginPath();c.ellipse(x,y,24,4,0,0,7);c.fill();c.save();c.translate(Math.round(x),Math.round(y));c.scale(-2,2);c.drawImage(img,Math.floor(t*16)%4*44,0,44,26,-20,-21,44,26);c.restore();}
        rain(c,v,t,.3);vignette(c,v,.9);return;}
      const a=t-cutAt,view=facade(c,v,1,.86-a*.008,1.62),k=view.k,hit=[.5,.92,1.34,3,3.42,3.84].reduce((m,at)=>a>at?Math.max(m,1-(a-at)/.24):m,0),jolt=hit>0?Math.round(Math.sin(a*95)*5*hit):0;
      // La pieza que tiembla es la tubería pintada en la pared, con sus tres volantes.
      const box=[1556,440,178,150];if(jolt)c.drawImage(images.qPort,...box,Math.round(view.px(box[0])+jolt*.4),Math.round(view.py(box[1])+jolt),box[2]*k,box[3]*k);
      for(const at of [.5,.92,1.34,3,3.42,3.84]){const u=(a-at)/.9;if(u<=0||u>=1)continue;
        // El óxido se desprende de las juntas y cae.
        for(let i=0;i<18;i++){const x=view.px(1566+(i%3)*62+hash(i+at*9)*22),y=view.py(486+hash(i*3+at)*62);c.globalAlpha=1-u;c.fillStyle=i%3?'#c8793c':'#7d3c28';const z=i%4?4:6;c.fillRect(Math.round(x+(hash(i+3)-.5)*70*u),Math.round(y+u*u*170),z,z);}c.globalAlpha=1;}
      // Dos gaviotas dormidas en el murete echan a volar con el primer golpe.
      const gull=images.qFauna;if(gull)for(const [i,gx]of [1512,1770].entries()){const u=Math.max(0,a-.55-i*.16),dir=i?1:-1,x=view.px(gx)+dir*u*u*150,y=view.py(583)-u*150-u*u*60,f=u>0?1+[0,1,2,1][Math.floor(u*11)%4]:0;c.save();c.imageSmoothingEnabled=false;c.translate(Math.round(x),Math.round(y));c.scale(dir*2.2,2.2);c.drawImage(gull,f*44,52,44,34,-21,-24,44,34);c.restore();}
      rain(c,v,t,.3);vignette(c,v,.9);}},
    // 2 · Quien golpea es Inés, con una llave inglesa y el turno detrás. Después, la compuerta cerrada y el agua subiendo.
    {id:'agua',dur:8.4,draw(c,t,v){
      const cutAt=3.9;
      const crew=(row,cells,x,y,size,phase,face=1)=>{const img=images.qShift;if(!img)return;c.imageSmoothingEnabled=false;const w=img.width/4,h=img.height/4,k=size/h,n=cells[Math.floor((t*.9+phase)%cells.length)],breath=1+.012*Math.sin(t*3.1+phase*4);c.save();c.translate(Math.round(x+Math.sin(t*1.3+phase*3)*2),Math.round(y));c.scale(face,breath);c.drawImage(img,n%4*w+1,(row+Math.floor(n/4))*h+1,w-2,h-2,-w*k/2,-h*k*.96,w*k,h*k);c.restore();};
      const red=.5+.5*Math.sin(t*3.6);
      if(t<cutAt){
        const view=plate(c,images.qLab,v,{u:.60,vy:.72,zoom:1.42}),floor=v.h*.87,pipe=view?view.px(1520):v.w*.7;shade(c,v,'rgba(6,14,34,.34)');
        const hits=[.62,1.14,1.66,3.1],next=hits.find(h=>t<h+.16)??9,left=next-t;
        // Sube el brazo, baja en seco y rebota: el golpe cae justo en `hits`.
        const frame=left>1?0:left>.36?Math.min(3,Math.floor((1-left)/.2)):left>.12?3:left>.07?4:left>.02?5:left>-.09?6:left>-.16?7:0;
        const last=hits.filter(h=>t>=h).pop(),since=last==null?9:t-last,jolt=since<.22?Math.round(Math.sin(since*95)*4*(1-since/.22)):0;
        if(jolt&&view)c.drawImage(images.qLab,1504,0,72,540,Math.round(view.px(1504)+jolt),view.py(0),72*view.k,540*view.k);
        crew(1,[4,5,4,0],v.w*.16,floor-4,214,0);crew(1,[3,0,3,2],v.w*.31,floor+6,220,1.6);
        const img=images.qHammer,k=236/231,x=pipe-236*k;if(img){shade2(c,x+92*k,floor+8,70);c.drawImage(img,frame*280,0,280,300,Math.round(x),Math.round(floor+8-292*k),280*k,300*k);}
        if(since<.4)for(let i=0;i<20;i++){const u=since/.4,a=-Math.PI*(.35+.8*hash(i+last*7)),r=u*(40+hash(i+7)*110);c.globalAlpha=1-u;c.fillStyle=i%3?'#ffcf8a':'#fff3d0';const z=i%4?4:6;c.fillRect(Math.round(pipe-6+Math.cos(a)*r),Math.round(floor-118*k+Math.sin(a)*r+u*u*70),z,z);}c.globalAlpha=1;
        water(c,v,t,floor-10-t*2);glow(c,v.w*.66,v.h*.08,v.w*.5,'255,58,38',.26*red);vignette(c,v,1);return;}
      const a=t-cutAt;plate(c,images.qLab,v,{u:.98,vy:.7,zoom:1.08+a*.008});shade(c,v,'rgba(6,14,34,.42)');
      const floor=v.h*.88,gate=v.w*.84,k=v.h*.62/190;
      // Las dos hojas de la compuerta, cerradas: Inés las empuja y no ceden.
      const push=Math.max(0,Math.sin(a*4.2)),jolt=push>.94?Math.round(Math.sin(t*80)*2):0;if(images.qChamber)for(const x of [422,844])c.drawImage(images.qChamber,x+114,122,192,190,Math.round(gate-96*k)+jolt,Math.round(floor+6-190*k),Math.round(192*k),Math.round(190*k));
      crew(1,[4,5,4,0],v.w*.17,floor,196,0);crew(1,[3,0,3,2],v.w*.32,floor+8,202,1.6);
      root.ArcadeStorySprites?.draw(c,'ines',1/11+.01,gate-96*k-34+push*10,floor+6,186);
      water(c,v,t,floor-34-a*13);glow(c,v.w*.66,v.h*.08,v.w*.5,'255,58,38',.34*red);
      vignette(c,v,1);}},
    // 3 · Varela levanta el frasco; detrás, los tanques y las cajas de los lotes.
    {id:'lotes',dur:7,draw(c,t,v){
      plate(c,images.qLab,v,{u:.96-t*.006,vy:.62,zoom:1.12});const floor=v.h*.87;
      cut(c,images.qObjects,[0,170,260,166],v.w*.17,floor-v.h*.12,v.w*.33);
      // Mira el frasco al trasluz; el suero respira en su mano y en los tanques.
      const x=v.w*.54,f=[0,1,2,1][Math.floor(t*2.4)%4];shade2(c,x,floor,64);person(c,'qVarela',0,f,x,floor,248,1);
      glow(c,x+40,floor-150,34+8*Math.sin(t*4),'150,255,96',.55);
      for(let i=0;i<3;i++)glow(c,v.w*(.70+i*.13),floor-210,120+14*Math.sin(t*1.7+i*2),'110,255,140',.16+.08*Math.sin(t*1.7+i*2));
      vignette(c,v,1);}},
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
