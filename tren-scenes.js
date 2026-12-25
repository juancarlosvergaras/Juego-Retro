(function(root){
  'use strict';
  // Planos del especial 03 (conjunto 'tren'), hechos con las hojas del propio nivel: el andén que no
  // figura en el tablero, Nadia en su torre, los pasajeros junto a la caja y el taller de Hollín.
  const Scenes=root.ArcadeStoryScenes;if(!Scenes)return;
  const {clamp,ease,hash,shade,plate,cut,glow,vignette,flash,smoke}=Scenes.tools,images=Scenes.images;
  const {person,gait}=root.ArcadeQuimeraScenes||{person(){},gait(){}};
  const floorShade=(c,x,y,w)=>{c.fillStyle='rgba(6,8,16,.6)';c.beginPath();c.ellipse(x,y,w,w*.16,0,0,7);c.fill();};
  const box=root.ArcadeArsenalPrize?.rects||{},prize=(c,name,x,y,w)=>{const r=box[name];if(r)cut(c,images.tPrize,r,x,y,w);};
  // Hoja del maquinista: fila 0 con la llave, fila 1 con las manos libres.
  function driver(c,row,i,x,floor,size,face=1){const img=images.tDriver;if(!img)return;const k=size/76;c.save();c.imageSmoothingEnabled=false;c.translate(Math.round(x),Math.round(floor));c.scale(face*k,k);c.drawImage(img,i*120,row*98,120,98,-53,-91,120,98);c.restore();}
  // Paisaje corriendo por detrás de las ventanillas: `band` es la franja de tren-paisaje.webp.
  function land(c,v,band,t,speed,top,tall){const img=images.tLand;if(!img)return;const k=tall/320,w=1440*k;for(let x=-((t*speed)%w);x<v.w;x+=w)c.drawImage(img,0,band*320,1440,320,Math.round(x),top,Math.ceil(w),tall);}
  function rails(c,v,t,speed,y,k,swept=true){const img=images.tTrack;if(!img)return;const w=1200*k;for(let x=-((t*speed)%w);x<v.w;x+=w)c.drawImage(img,0,swept?96:0,1200,96,Math.round(x),y,Math.ceil(w),96*k);}
  const load={tHall:'assets/worlds/tren-vestibulo.webp',tPlatform:'assets/worlds/tren-anden.webp',tYard:'assets/worlds/tren-patio.webp',tShop:'assets/worlds/tren-taller.webp',tLand:'assets/worlds/tren-paisaje.webp',tTrack:'assets/sprites/tren-via.webp',tSide:'assets/sprites/tren-fachada.webp',
    tCoach:'assets/sprites/tren-pasajeros.webp',tDiner:'assets/sprites/tren-restaurante.webp',tFront:'assets/sprites/tren-frente.webp',tDriver:'assets/sprites/tren-maquinista.webp',tThings:'assets/sprites/tren-objetos.webp',tPrize:'assets/sprites/armas-premio.webp',tInspector:'assets/sprites/tren-revisor.webp',tVehicles:'assets/sprites/tren-vehiculos.webp',
    tCivil:'assets/sprites/puerto-civiles.webp',tCap:'assets/sprites/quimera-fighter.png',tBatter:'assets/sprites/quimera-pasos-batter.webp',tForeman:'assets/sprites/quimera-pasos-foreman.webp'};
  Scenes.register('tren',load,[
    // 1 · El tablero vacío; al fondo, el andén 13 carga una caja que late.
    {id:'anden',dur:7,draw(c,t,v){
      const cutAt=2.9;
      if(t<cutAt){
        plate(c,images.tHall,v,{band:[560,40,620,300],u:.42+t*.03,vy:.3,zoom:1.05+t*.03});
        // Las lamas del tablero pasan y se quedan en blanco.
        const u=t%.5;if(u<.09)shade(c,v,'rgba(255,240,210,.05)');vignette(c,v,.9);flash(c,v,clamp(1-t*2)*.5,'20,24,40');return;}
      const a=t-cutAt;plate(c,images.tPlatform,v,{band:[0,60,960,480],u:.9,vy:.7,zoom:1.04+a*.01});const floor=v.h*.86,k=v.h/330;
      if(images.tCoach&&images.tSide){const z=k*1.25,x0=v.w*.80-300*z,y0=floor-6*k-305*z;c.drawImage(images.tCoach,496,140,140,176,x0+250*z,y0+183*z,100*z,124*z);c.drawImage(images.tSide,x0,y0,1200*z,330*z);c.drawImage(images.tSide,x0-1200*z,y0,1200*z,330*z);}glow(c,v.w*.80,floor-70*k,170*k,'255,206,130',.6+.1*Math.sin(a*5));
      const x=v.w*(.18+.115*a),bob=Math.abs(Math.sin(a*6))*4;floorShade(c,x,floor+26,120);gait(c,'tForeman',(a*.9)%1,x-140,floor+30,214);prize(c,'chest_shut',x,floor-54-bob,220);glow(c,x,floor-80-bob,90+18*Math.sin(a*6),'116,236,255',.75);gait(c,'tBatter',(a*.9+.4)%1,x+138,floor+18,206);
      smoke(c,v.w*.92,floor,a,2,1.1,'#5a5868');vignette(c,v,.95);}},
    // 2 · La torre de agujas: Nadia, la palanca y el tren que pasa por debajo.
    {id:'torre',dur:7.2,draw(c,t,v){
      plate(c,images.tYard,v,{u:.2+t*.012,vy:.45,zoom:1.12});shade(c,v,'rgba(10,14,40,.40)');
      const floor=v.h*.92,run=ease(clamp((t-1.2)/5)),k=1.15,x=v.w*1.25-run*v.w*2.1;
      for(let i=0;i<3;i++)if(images.tCoach)c.drawImage(i%2?images.tDiner:images.tCoach,0,70,1200,250,Math.round(x+i*700*k),v.h*.34,Math.round(700*k),Math.round(146*k));
      for(let i=0;i<9;i++)glow(c,x+90+i*230,v.h*.34+90,90,'255,206,130',.34);
      // Marco de la ventana y consola con las palancas, delante.
      c.fillStyle='#0c0e18';c.fillRect(0,0,v.w,v.h*.10);c.fillRect(0,v.h*.80,v.w,v.h*.2);for(const at of [.02,.5,.97]){c.fillStyle='#0c0e18';c.fillRect(v.w*at-13,0,26,v.h);c.fillStyle='#2b3042';c.fillRect(v.w*at-13,0,4,v.h);}c.fillStyle='#343a50';c.fillRect(0,v.h*.80,v.w,5);
      const pull=ease(clamp((t-3.2)/.5));for(let i=0;i<7;i++){const lx=v.w*(.50+i*.07),lean=(i===2?-.5+pull:.34)*.7,ly=v.h*.84;c.strokeStyle='#0a0c14';c.lineWidth=13;c.lineCap='round';c.beginPath();c.moveTo(lx,ly);c.lineTo(lx+Math.sin(lean)*104,ly-Math.cos(lean)*104);c.stroke();c.strokeStyle=i===2?'#d8a24c':'#7d8498';c.lineWidth=6;c.stroke();c.fillStyle=i===2?'#e2543c':'#3c4258';c.beginPath();c.arc(lx+Math.sin(lean)*108,ly-Math.cos(lean)*108,10,0,7);c.fill();}
      // Nadia respira, se inclina sobre la palanca y tira de ella con todo el cuerpo.
      const lean=Math.sin(Math.PI*ease(clamp((t-2.5)/1.3)));c.save();c.translate(v.w*.37+pull*14,floor+96);c.rotate(.07*lean-.03*pull);c.scale(1,1+.008*Math.sin(t*2.6)-.02*lean);root.ArcadeStorySprites?.draw(c,'nadia',1/11+.01,0,0,v.h*.74);c.restore();
      glow(c,v.w*.64,v.h*.66,120,pull>.5?'120,255,150':'255,80,60',.7);vignette(c,v,.95);}},
    // 3 · El coche en marcha: pasajeros sentados y la caja en el pasillo.
    {id:'coche',dur:7.2,draw(c,t,v){
      const k=v.h/420,top=-34*k;land(c,v,0,t,70,top+30*k,250*k);rails(c,v,t,1500,top+232*k,k);
      const flick=Math.sin(t*23)>.94?.5:1;if(images.tCoach){const w=1200*k,x=-(w-v.w)*(.2+t*.03);c.drawImage(images.tCoach,Math.round(x),Math.round(top+Math.sin(t*9)*1.2),Math.round(w),Math.round(540*k));for(const l of [146,438,730,1022])glow(c,x+l*k,top+100*k,170*k,'255,214,140',.44*flick);}
      const floor=v.h*.86,sway=Math.sin(t*2.1)*4;
      // Civiles del reparto, a contraluz, mirando la caja.
      if(images.tCivil)for(const [i,[base,fx]] of [[0,.13],[176,.28],[88,.75],[264,.90]].entries()){
        // Agachados junto a la caja; cuando entra el revisor, uno tras otro levantan las manos.
        const up=t>4.6+i*.22,n=base+(up?20:36)+Math.floor(t*(up?15:9)+i*5)%16,px=v.w*fx+sway,size=296;c.save();c.imageSmoothingEnabled=false;c.translate(Math.round(px),Math.round(floor+8));if(i>1)c.scale(-1,1);floorShade(c,0,0,60);c.drawImage(images.tCivil,n%16*128,Math.floor(n/16)*128,128,128,-size/2,-size*.92,size,size);c.restore();}
      floorShade(c,v.w*.52,floor+16,140);prize(c,'chest_shut',v.w*.52+sway*.4,floor-76,270);const beat=.55+.45*Math.max(0,Math.sin(t*4.2));glow(c,v.w*.52,floor-110,170*beat+40,'116,236,255',.8*beat);
      const near=ease(clamp((t-3.6)/2.6));if(near>0)person(c,'tInspector',2,2+Math.sin(t*2)*1.2+1.2,v.w*(1.2-.30*near),floor+70,380,-1);
      vignette(c,v,1);}},
    // 4 · Hollín elige herramienta; Cap cruza el vestíbulo.
    {id:'taller',dur:7.6,draw(c,t,v){
      const cutAt=3.9;
      if(t<cutAt){
        plate(c,images.tShop,v,{band:[330,20,620,360],u:.35+t*.04,vy:.6,zoom:1.04});shade(c,v,'rgba(30,10,10,.24)');const floor=v.h*.93,swing=t%1.5,hit=swing>.62&&swing<.8,pose=swing<.45?1:swing<.62?1:2;
        glow(c,v.w*.76,v.h*.62,300,'255,130,60',.55+.1*Math.sin(t*9));cut(c,images.tThings,[264,0,72,52],v.w*.68,floor-64,190);floorShade(c,v.w*.42,floor,120);driver(c,0,swing<.45?0:pose,v.w*.42,floor,v.h*.62);
        if(hit){const u=(swing-.62)/.18;for(let i=0;i<22;i++){const a=-Math.PI*hash(i+Math.floor(t/1.5)*30),r=u*(60+hash(i+7)*170);glow(c,v.w*.62+Math.cos(a)*r,floor-110+Math.sin(a)*r+u*u*50,7,'255,206,120',1-u*.6);}flash(c,v,(1-u)*.22,'255,190,120');}
        smoke(c,v.w*.9,floor-60,t,5,1.2,'#3a2c30');vignette(c,v,1);return;}
      const a=t-cutAt;plate(c,images.tHall,v,{band:[0,40,960,500],u:.1+a*.03,vy:.75,zoom:1.06});const floor=v.h*.94,go=Math.min(a,4.8),x=v.w*(.10+.085*go);floorShade(c,x,floor,90);person(c,'tCap',go<4.8?1:0,go<4.8?(a*11)%12:(a*8)%12,x,floor,300,1);
      glow(c,0,v.h*.5,360,'255,214,150',.4);vignette(c,v,.95);}}
  ]);
})(window);
