(function(root){
  'use strict';
  const R=root.FugaRoad;
  const stride=32;
  const ambient=[.88,.69,.96,.74,.49],strength=[.54,.85,.37,.66,1];
  const clamp=x=>Math.max(0,Math.min(1,x));
  function tile(doc,w,h){
    const canvas=doc.createElement('canvas');canvas.width=w;canvas.height=h;
    return canvas.getContext('2d',{willReadFrequently:true});
  }
  function create(ctx,art){
    const doc=ctx.canvas.ownerDocument;
    // Muestras precalculadas a dos escalas: menos centelleo cerca del horizonte.
    const maps=[512,128,32].map(size=>{
      const c=tile(doc,size*2,size*2);
      c.drawImage(art.materials,0,0,size*2,size*2);
      return c.getImageData(0,0,size*2,size*2).data;
    });
    const road=tile(doc,480,180),frame=road.createImageData(480,180),out=frame.data;
    const body=tile(doc,196,88),coat=body.createImageData(196,88);
    const poses=Array.from({length:13},(_,i)=>{
      body.clearRect(0,0,196,88);body.drawImage(art.drift,i%7*392,Math.floor(i/7)*176,392,176,0,0,196,88);
      return body.getImageData(0,0,196,88).data;
    });
    function ground(s,horizon,project,yaw){
      const zone=s.stage,sun=ambient[zone],light=strength[zone];
      const left=root.FugaArt.tailPower(s,-1),right=root.FugaArt.tailPower(s,1);
      const rearX=s.x-Math.sin(yaw)*.8;
      const first=Math.round(horizon)+5,rows=Math.ceil((540-first)/2);
      // El rayo de cada fila corta el suelo a una distancia fija. Las marcas,
      // texturas y huellas de luz permanecen ancladas a ese punto del recorrido.
      for(let j=0;j<rows;j++){
        const d=2470/(first+2*j+1-horizon)-9,z=s.z+d,a=project(z);
        const tex=d>68?2:d>21?1:0,size=[512,128,32][tex],map=maps[tex],mask=size-1;
        const step=2/a.k,detail=clamp(1-d/170);
        const asphalt=(Math.floor(-z*size/17)&mask)*size*2;
        const water=(Math.floor((-z*.025+s.age*.036)*size)&mask)*size*2;
        const dirt=(size+(Math.floor(-z*size/23)&mask))*size*2;
        const concrete=(size+(Math.floor(-z*size/8)&mask))*size*2;
        const wave=Math.sin(z*2.3+s.age*2.7)*.054+Math.sin(z*.73-s.age*1.8)*.07;
        const lamp=Math.round(z/stride),side=lamp%2?-1:1;
        const dz=z-stride*lamp,coverage=1/(1+dz*dz*.033);
        // Imagen virtual de la lámpara bajo el asfalto, vista desde la cámara.
        const virtual=s.z-9+(d+9)*3.35,source=Math.round(virtual/stride);
        const gleam=1/(1+((virtual-source*stride)*.25)**2);
        const line=(source%2?-1:1)*1.23+s.x*.55;
        const beams=clamp((d-1.2)*.5)*clamp((49-d)/33);
        const width=1/(.49+Math.max(0,d)*.105);
        const aim=s.x+Math.sin(yaw)*Math.max(0,d)*.8;
        // Luces de los coches que se aproximan o nos adelantan.
        const traffic=s.cars.find(n=>!n.crash&&Math.abs(n.z-z)<4.7);
        const trafficLight=traffic?clamp(1-Math.abs(z-traffic.z)/4.7)*light:0;
        const rear=clamp(-d*2.5),dash=Math.floor(z/7)%2===0;
        const shoulder=Math.floor(z/3)%2===0;
        let x=(1-a.x)/a.k;
        for(let i=0,k=j*1920;i<480;i++,x+=step,k+=4){
          const ax=Math.abs(x);
          let r,g,b;
          if(ax<5.8){
            const at=(asphalt+(Math.floor(x*size/17)&mask))*4;
            const grain=(map[at+1]-72)*.57;
            const wet=clamp(.53+grain*.019+wave);
            const stripe=ax>5.49&&ax<5.59||dash&&Math.abs(ax-1.92)<.06;
            const base=stripe?182+grain:(64+grain+Math.sin(x*7.3)*2);
            const patch=coverage/(1+((x-side*3.9)*.31)**2);
            const gloss=gleam/(1+((x-line-wave)*2.9)**2);
            const glow=light*(patch*42+gloss*155)*(.2+wet*1.5);
            const u=(Math.abs(x-aim)-.75)*width;
            const head=beams*light*(.4+wet)*112/(1+u*u*u*u);
            const v=(Math.abs(x-rearX)-.73)*3;
            const lampDistance=traffic?(Math.abs(x-traffic.x)-.72)*3:0;
            const spill=trafficLight*wet*110/(1+lampDistance*lampDistance);
            const tail=rear*(x<rearX?left:right)*(s.braking?275:109)*wet/(1+v*v)+spill;
            const fire=s.boost?rear*wet*164/(1+v*v):0;
            r=base*sun+(zone===2?21:7)+head+glow*.35+tail;
            g=base*sun+10+head*.94+glow*.88+tail*.12+fire*.7;
            b=base*sun+19+head*.68+glow+fire;
          }else if(ax<7.35||zone===3){
            const at=(concrete+size+(Math.floor(x*size/8)&mask))*4;
            const curb=ax<6.21,reflector=curb&&shoulder;
            const m=(map[at+1]+20)*sun;
            r=curb?m+106:m+9;g=curb?m+(reflector?90:-16):m;b=curb?m+(reflector?67:-25):m+1;
          }else if(zone===1||zone===4){
            const at=(water+size+(Math.floor((x*.023+wave*.12)*size)&mask))*4;
            const reflection=coverage*light*clamp(1-(ax-7.3)*.24);
            r=map[at]*sun+16*reflection;g=map[at+1]*sun+38*reflection;b=map[at+2]*sun+55*reflection;
          }else{
            const at=(dirt+(Math.floor(x*size/23)&mask))*4;
            r=map[at]*.91;g=map[at+1]*(zone===0?1.18:.9);b=map[at+2]*(zone===0?1.38:.86);
          }
          out[k]=r*detail+92*(1-detail);out[k+1]=g*detail+81*(1-detail);out[k+2]=b*detail+95*(1-detail);out[k+3]=255;
        }
      }
      road.putImageData(frame,0,0);ctx.drawImage(road.canvas,0,0,480,rows,0,first,960,rows*2);
    }
    function car(s,pose,mirror,w,h){
      // Barrido especular sobre el cristal, las aletas y la pintura. Las
      // transparencias y las ruedas conservan el contorno del fotograma original.
      const from=poses[pose],to=coat.data,zone=s.stage;
      const lamp=Math.round(s.z/stride),dz=lamp*stride-s.z,dx=(lamp%2?-4:4)-s.x;
      const power=strength[zone]*clamp((stride*.5-Math.abs(dz))*.24)/(1+(dz*dz+dx*dx)*.028);
      const tower=zone===1?clamp(1-Math.abs((s.z-stride*.5+80)%160-80)/7):0;
      const shine=mirror*(dx*7-dz*1.8)-pose*2.6,center=98+shine;
      const tint=ambient[zone]*.69+.34-tower*.25;
      const tail=root.FugaArt.rear[pose]*2/3+98;
      const left=root.FugaArt.tailPower(s,-mirror),right=root.FugaArt.tailPower(s,mirror);
      const close=s.cars.find(n=>!n.crash&&Math.abs(n.z-s.z)<11);
      const warm=close?clamp(1-Math.abs(close.z-s.z)/11):0;
      for(let j=0,k=0;j<88;j++){
        const y=j-28-dz*1.7;
        const band=1/(1+y*y*.015);
        for(let i=0;i<196;i++,k+=4){
          to[k+3]=from[k+3];if(!to[k+3])continue;
          const red=from[k],green=from[k+1],blue=from[k+2];
          const x=i-center+(j-30)*.29*mirror;
          // En los bordes pulidos queda una línea fría más estrecha que en la chapa.
          const edge=clamp((red+green-140)/125);
          const glint=edge/(1+x*x*.19);
          const gloss=power*((band*.62+1/(1+x*x*.013))*(.18+green/200+red/690)+glint);
          const rx=Math.abs(i-tail)-31+pose*.65,ry=j-49;
          const bounce=clamp(red/85)*(s.braking?82:26)*(i<tail?left:right)/(1+rx*rx*.012+ry*ry*.048);
          const beam=close?warm*clamp(1-Math.abs(i-98-(close.x-s.x)*mirror*17)/48)*clamp(red/90):0;
          const lampPixel=j>42&&j<55&&Math.abs(i-tail)<52&&green>45&&red>165&&blue<85;
          const brake=lampPixel?(s.braking?1:.32):0;
          to[k]=red*tint+bounce+78*gloss+beam*110+brake*121+tower*band*red*.32;
          to[k+1]=green*tint+150*gloss+beam*72+brake*49+tower*band*red*.15;
          to[k+2]=blue*(tint+.15)+182*gloss+beam*27+brake*28;
        }
      }
      body.putImageData(coat,0,0);ctx.drawImage(body.canvas,-w/2,-h,w,h);
    }
    return {ground,car};
  }
  root.FugaLight={create,stride};
})(window);
