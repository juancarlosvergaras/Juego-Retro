(function(root){
  'use strict';
  const Scenes=root.ArcadeStoryScenes;if(!Scenes)return;
  const {FLOOR,lerp,ease,ramp,atlas,fill,shade,plate,cut,put,glow,radio,beam,seal,hash,flash,clamp,calm,smoke,shadow,vignette}=Scenes.tools,images=Scenes.images;
  const STREET=[920,FLOOR+12];
  const titan=()=>atlas('m8titan',4,4),boss=()=>atlas('m8boss',4,4),troops=()=>atlas('m8troops',4,4);
  // Coche patrulla (recorte de la hoja de tráfico) con su barra de luces.
  const PATROL=[1089,140,341,158];
  function patrol(c,x,y,w,t,flip=false){
    cut(c,images.f8traffic,PATROL,x,y-w*PATROL[3]/PATROL[2]/2,w,{flip});
    const red=Math.floor(t*5)%2;glow(c,x-w*.06,y-w*.4,70,'255,60,60',red?.8:.15);glow(c,x+w*.06,y-w*.4,70,'70,120,255',red?.15:.8);
  }
  Scenes.register('eight:finale',{f8traffic:'assets/sprites/nueva-york-trafico-v1.png',f8chief:'assets/sprites/comandante-rendido-2.webp'},{});
  Scenes.register('eight',{},{finale:[
    // 1 · Las esposas: el Comandante, de rodillas entre los restos, y el papel que le toca firmar.
    {id:'esposas',dur:4,draw(c,t,v){
      fill(c,v,'#5a3a78','#e0703a');plate(c,images.m8plaza,v,{ground:STREET,u:.28,zoom:1.2});shade(c,v,'rgba(24,12,30,.3)');
      put(c,titan(),15,v.cx+300,FLOOR+2,300);for(let i=0;i<3;i++)smoke(c,v.cx+220+i*80,FLOOR-60,t,i*3+2,1.2);
      patrol(c,v.cx-260,FLOOR+4,230,t);
      // Ya esposado y desarmado, como lo deja la escena de la plaza; un agente le acerca el papel.
      const x=v.cx+30,sheet=images.f8chief;glow(c,x-10,FLOOR-70,120,'255,190,120',.4);glow(c,x,FLOOR-60,200,'255,60,60',Math.floor(t*5)%2?.18:.05);glow(c,x,FLOOR-60,200,'70,120,255',Math.floor(t*5)%2?.05:.18);shadow(c,x,FLOOR,90,.6);if(sheet)cut(c,sheet,[sheet.width/2,0,sheet.width/2,142],x,FLOOR-66,150,{flip:true});
      for(const [side,frame] of [[-1,0],[1,4]]){const px=x+side*(side<0?104:98);shadow(c,px,FLOOR,60);put(c,troops(),frame,px,FLOOR,122,{flip:side>0});}
      const hand=ease(ramp(t,.4,1.3)),nod=ramp(t,2.2,2.35),bx=Math.round(x-88+hand*14),by=Math.round(FLOOR-84+hand*18);
      c.fillStyle='#0f1218';c.fillRect(bx-2,by-2,28,34);c.fillStyle='#e6d9b8';c.fillRect(bx,by,24,30);c.fillStyle='#8a7a5c';for(let i=0;i<4;i++)c.fillRect(bx+4,by+4+i*4,i%2?11:16,2);
      if(nod>0){c.fillStyle='#23407a';c.fillRect(bx+4,by+24,Math.round(15*nod),2);c.fillRect(bx+8,by+22,Math.round(5*nod),2);}
      vignette(c,v,.65);
    }},
    // 2 · El Comandante levanta la cabeza: la última orden ya no depende de nadie.
    {id:'ultima',dur:6,draw(c,t,v){
      const push=ease(ramp(t,0,6));fill(c,v,'#3a2148','#a8482e');plate(c,images.m8plaza,v,{ground:[920,FLOOR+90],u:.34,zoom:1.7+.12*push});shade(c,v,'rgba(16,8,26,.52)');
      const red=Math.floor(t*5)%2,sheet=images.f8chief,x=v.cx-150,size=350+26*push;
      glow(c,x+20,300,290,red?'255,60,60':'70,120,255',.24);shadow(c,x,FLOOR+22,240,.6);if(sheet)cut(c,sheet,[sheet.width/2,0,sheet.width/2,142],x,FLOOR+24-size*142/152/2,size);
      // La hoja que ya firmó cae sobre la mesa de la plaza y se enciende sola, renglón a renglón.
      const land=ease(ramp(t,.9,1.9)),px=v.cx+150,py=lerp(-260,96,land);c.save();c.translate(px,py);c.rotate((1-land)*.5+.05);c.fillStyle='rgba(0,0,0,.45)';c.fillRect(-88,8,200,246);c.fillStyle='#e6d9b8';c.fillRect(-96,0,200,246);c.fillStyle='#cdbd95';c.fillRect(-96,240,200,6);c.fillRect(99,0,5,246);
      for(let i=0;i<60;i++){c.fillStyle=i%2?'rgba(120,92,60,.16)':'rgba(255,250,230,.3)';c.fillRect(-94+hash(i)*180,2+hash(i+70)*236,3+hash(i+5)*14,2);}
      seal(c,-70,28,15,'#8c2f2a');c.fillStyle='#33261c';c.font='bold 16px Consolas,monospace';c.textAlign='left';c.fillText('ORDEN DE CIERRE',-48,34);
      for(let i=0;i<6;i++){const lit=ramp(t,2.6+i*.45,2.8+i*.45);c.fillStyle='#75614a';c.fillRect(-78,64+i*24,96+hash(i+2)*56,5);if(lit>0){c.fillStyle='#b3322b';c.fillRect(-84,65+i*24,168*lit,3);}}
      c.strokeStyle='#23407a';c.lineWidth=3;c.beginPath();for(let i=0;i<=30;i++){const u=i/30;c[i?'lineTo':'moveTo'](-20+u*100,220+Math.sin(u*21)*8*(1-u*.5));}c.stroke();c.restore();
      glow(c,px,py+120,170,'255,90,60',.22*ramp(t,2.6,5.2));flash(c,v,.22*clamp(1-Math.abs(t-1.95)*7),'255,220,180');vignette(c,v,.85);
    }},
    {id:'senal',dur:4,draw(c,t,v){
      fill(c,v,'#36414d','#ba8663');plate(c,images.m8plaza,v,{ground:STREET,u:.28,zoom:1.2});
      put(c,titan(),15,v.cx+300,FLOOR+2,300);smoke(c,v.cx+230,FLOOR-64,t,3,1.1);
      const x=v.cx-210;patrol(c,x,FLOOR+4,260,t);
      // Cap escucha junto al coche y mira hacia el río.
      shadow(c,v.cx+16,FLOOR+10,70,.6);calm(c,v.cx+16,FLOOR+10,138,t,v.data,{look:true});
      glow(c,x+26,FLOOR-52,40,'120,225,233',.2+.15*Math.sin(t*6));radio(c,0,v.cx+16,170,124,t,t>3,'VEGA',ramp(t,2.6,2.9));
      vignette(c,v,.65);
    }}
  ]});
})(typeof window!=='undefined'?window:globalThis);
