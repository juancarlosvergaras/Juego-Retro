(function(root){
  'use strict';
  const Scenes=root.ArcadeStoryScenes;if(!Scenes)return;
  const {FLOOR,lerp,ease,ramp,atlas,fill,shade,plate,cut,put,glow,radio,beam,seal,hash,flash,clamp,calm,smoke,shadow,vignette,prop}=Scenes.tools,images=Scenes.images;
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
      shadow(c,x+98,FLOOR,60);put(c,troops(),4,x+98,FLOOR,122,{flip:true});
      // El agente se acerca andando con la carpeta en la mano, se la pone delante, espera la firma y la retira.
      const come=ease(ramp(t,0,1.15)),give=ease(ramp(t,1.05,1.55))*(1-ease(ramp(t,3.15,3.6))),sign=ramp(t,1.9,2.8),px=x-190+74*come,step=come>.02&&come<.98,sheetT=troops();
      const bob=step?-Math.abs(Math.sin(t*9))*2:Math.sin(t*2)*.6;shadow(c,px,FLOOR,60);
      const carpeta=(hx,hy,tilt)=>{c.save();c.translate(Math.round(hx),Math.round(hy));c.rotate(tilt);c.fillStyle='#0f1218';c.fillRect(-15,-5,31,40);c.fillStyle='#6b4a30';c.fillRect(-13,-3,27,36);c.fillStyle='#e6d9b8';c.fillRect(-10,2,21,28);c.fillStyle='#aab4bc';c.fillRect(-5,-5,11,5);c.fillStyle='#8a7a5c';for(let i=0;i<4;i++)c.fillRect(-7,6+i*4,i%2?10:15,2);if(sign>0){c.fillStyle='#23407a';for(let q=0;q<14*sign;q++)c.fillRect(-7+q,25+Math.round(Math.sin(q*1.7)*2),1,2);}c.restore();};
      if(sheetT){
       // Brazo recogido al andar y extendido al entregar: es la misma figura, sin el arma.
       if(give<.35){put(c,sheetT,step?[1,0,2,0][Math.floor(t*7)%4]:0,px,FLOOR+bob,122);carpeta(px+27,FLOOR-52+bob,.12);}
       else{c.save();c.beginPath();c.rect(px-90,FLOOR-160,90+23,170);c.clip();put(c,sheetT,3,px,FLOOR+bob,122);c.restore();carpeta(px+33,FLOOR-74+bob,-.1+.06*Math.sin(sign*26)*(sign>0&&sign<1?1:0));}
      }
      vignette(c,v,.65);
    }},
    // 2 · El Comandante levanta la cabeza: la última orden ya no depende de nadie.
    {id:'ultima',dur:6,draw(c,t,v){
      const push=ease(ramp(t,0,6));fill(c,v,'#3a2148','#a8482e');plate(c,images.m8plaza,v,{ground:[920,FLOOR+90],u:.34,zoom:1.7+.12*push});shade(c,v,'rgba(16,8,26,.52)');
      const red=Math.floor(t*5)%2,sheet=images.f8chief,x=v.cx-150,size=350+26*push;
      glow(c,x+20,300,290,red?'255,60,60':'70,120,255',.24);shadow(c,x,FLOOR+22,240,.6);if(sheet)cut(c,sheet,[sheet.width/2,0,sheet.width/2,142],x,FLOOR+24-size*142/152/2,size);
      // La hoja que ya firmó cae sobre la mesa de la plaza y se enciende sola, renglón a renglón.
      const land=ease(ramp(t,.9,1.9)),px=v.cx+150,py=lerp(-330,92,land);c.save();c.translate(px,py);c.rotate((1-land)*.5+.05);prop(c,'carta',4,148);
      seal(c,-70,28,15,'#8c2f2a');c.fillStyle='#33261c';c.font='bold 16px Consolas,monospace';c.textAlign='left';c.fillText('ORDEN DE CIERRE',-48,34);
      for(let i=0;i<6;i++){const lit=ramp(t,2.6+i*.45,2.8+i*.45);c.fillStyle='#75614a';for(let q=0,W=100+hash(i+2)*56;q<W;q+=2)if((q*5+i*7)%26<20)c.fillRect(-82+q,66+i*30,2,6);if(lit>0){c.fillStyle='#b3322b';c.fillRect(-88,68+i*30,Math.round(88*lit)*2,4);}}
      c.strokeStyle='#23407a';c.lineWidth=3;c.beginPath();for(let i=0;i<=30;i++){const u=i/30;c[i?'lineTo':'moveTo'](-20+u*100,262+Math.sin(u*21)*8*(1-u*.5));}c.stroke();c.restore();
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
