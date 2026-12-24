(function(root){
  'use strict';
  // Un solo helicóptero para todas las misiones: casco fijo y dos rotores con giro continuo.
  // Coordenadas dentro del casco de helicoptero-piezas-v1.webp (504×211).
  // HOIST es la grúa, el punto del que cuelga el cable; SILL, el centro del umbral.
  const HULL=[504,211],HOIST=[332,174],SILL=[294,173],CENTER=[225,61];
  const DOOR=[263,105,59,70],MAST=[297,34],TAIL=[46,50],MAIN=[424,64,24],SMALL=[104,12];
  // Vueltas por segundo: por debajo de media pala por cuadro, para que nunca parezca girar al revés.
  const MAIN_TURNS=2.3,TAIL_TURNS=3.1;
  const phase=(time,turns,count)=>{const u=Math.max(0,time||0)*turns*4;return Math.floor((u-Math.floor(u))*count)%count;};
  // (x, y) es donde cae `anchor`. door: 0 abierta, 1 cerrada. passenger se pinta tras la puerta.
  function draw(c,sheet,x,y,scale,time,{anchor=HOIST,door=1,passenger=null,tilt=0,flip=false}={}){
    if(!sheet)return;
    c.save();c.translate(Math.round(x),Math.round(y));if(flip)c.scale(-1,1);if(tilt)c.rotate(tilt);
    c.scale(scale,scale);c.translate(-anchor[0],-anchor[1]);
    c.drawImage(sheet,0,0,...HULL,0,0,...HULL);
    const [dx,dy,dw,dh]=DOOR;
    if(door<1&&passenger){
      c.save();c.beginPath();c.rect(dx,dy,dw,dh);c.clip();passenger(c);c.restore();
    }
    if(door>0){
      // El panel corre por dentro del hueco: nunca descubre una segunda puerta.
      const shown=dw*Math.min(1,door);c.drawImage(sheet,512+dw-shown,0,shown,dh,dx,dy,shown,dh);
    }
    const t=phase(time,TAIL_TURNS,SMALL[1]),m=phase(time,MAIN_TURNS,MAIN[2]),size=SMALL[0];
    c.drawImage(sheet,t*size,608,size,size,TAIL[0]-size/2,TAIL[1]-size/2,size,size);
    c.drawImage(sheet,m%4*MAIN[0],216+Math.floor(m/4)*MAIN[1],MAIN[0],MAIN[1],MAST[0]-MAIN[0]/2,MAST[1]-MAIN[1]/2,MAIN[0],MAIN[1]);
    c.drawImage(sheet,276,14,43,20,276,14,43,20);
    c.restore();
  }
  // Vaivén en el aire: lento y con dos ritmos, para que no vibre ni se repita.
  function sway(time){return Math.sin(time*1.7)*2.2+Math.sin(time*2.9+1)*.8;}
  const ArcadeHelicopter={draw,sway,HULL,HOIST,SILL,DOOR,MAST,TAIL,MAIN_TURNS,TAIL_TURNS,phase};
  // Escolta de los fondos: (x, y) es el centro del cuadro de suceso-helicoptero-8 y width su ancho con el rotor.
  const ArcadePatrolHelicopter={
    draw(c,sheet,x,y,width,time,flip=false){draw(c,sheet,x,y,width*141/165/504,time,{anchor:CENTER,flip});}
  };
  // Rescate con la puerta abierta: (x, y) es el centro del umbral y width el largo del casco.
  const ArcadeRescueHelicopter={
    draw(c,sheet,x,y,width,time,passenger){
      const scale=width/HULL[0];draw(c,sheet,x,y,scale,time,{anchor:SILL,door:0});
      if(sheet&&passenger){
        c.save();c.beginPath();c.rect(x-29*scale,y-69*scale,57*scale,68*scale);c.clip();
        passenger();c.restore();
      }
    }
  };
  const api={ArcadeHelicopter,ArcadePatrolHelicopter,ArcadeRescueHelicopter};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else Object.assign(root,api);
})(typeof window!=='undefined'?window:globalThis);
