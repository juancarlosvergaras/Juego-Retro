(function(root){
 'use strict';
 const Fight=typeof module!=='undefined'&&module.exports?require('./sovereign-fight'):root.ArcadeSovereignFight,T=Fight.TIMES;
 const attacks={lash:0,wave:1,laser:2,pods:3},durations={lash:T.lash,wave:T.wave,laser:T.laser,pods:T.pods},warnings={lash:T.lashWarn,wave:T.waveWarn,laser:T.laserWarn,pods:T.podsWarn};
 // Cada maniobra reutiliza las poses pintadas: enroscarse, rugir, encogerse y volver a alzarse.
 const base=index=>({sheet:'base',index}),step=(list,u)=>list[Math.min(list.length-1,Math.max(0,Math.floor(u*list.length)))];
 const MOVES={roar:[9,8,8,8,9],biteWarn:[4,11,10,11],bite:[8,8,9,4,5],sinkWarn:[3,2,2,1],rise:[3,3,3,8,8,8],climbWarn:[2,1,0,0],climb:[3,3],dropWarn:[9,8,8,11],drop:[11],land:[0,1,1,2,2,3]};
 function pose(b,ending=-1){
  if(ending>=0)return base(12+Math.min(3,Math.floor(ending/.7)));
  if(b.phase==='arrival')return base(Math.min(3,Math.floor(b.age/T.arrival*4)));
  const u=b.age/Fight.limit(b,b.phase);
  if(MOVES[b.phase])return base(step(MOVES[b.phase],u));
  const warning=b.phase.endsWith('Warn'),attack=(warning?b.phase.slice(0,-4):b.phase).replace('brood','pods');
  if(Object.hasOwn(attacks,attack)){const frame=warning?Math.min(2,Math.floor(u*3)):u<(attack==='laser'?.8:.6)?3:u<.88?4:5;return{sheet:'attack',index:attacks[attack]*6+frame};}
  // Colgado, abre las fauces cada vez que suelta una cápsula.
  if(b.phase==='ceiling'&&b.drip<.16)return{sheet:'attack',index:21};
  if(b.hit>0)return base(10+(Math.floor((b.anim||0)*14)%2));
  if(b.phase==='recover'&&b.age<.4)return base(8+Math.floor(b.age*5)%2);
  return base(4+Math.floor((b.anim||b.age)*7)%4);
 }
 // Isolate each body, including tentacles that extend beyond its nominal cell.
 // Cached canvases prevent neighbouring frames from leaking into the silhouette.
 function prepare(image,cols,cuts){const source=document.createElement('canvas');source.width=image.width;source.height=image.height;const g=source.getContext('2d');g.drawImage(image,0,0);const data=g.getImageData(0,0,image.width,image.height).data,w=image.width,frames=[];
  for(let row=0;row<cuts.length-1;row++){const top=Math.round(cuts[row]*image.height),bottom=Math.round(cuts[row+1]*image.height),seen=new Uint8Array(w*(bottom-top)),queue=new Int32Array(seen.length),parts=[];
   for(let start=0;start<seen.length;start++){if(seen[start]||data[((top*w)+start)*4+3]<200)continue;let head=0,tail=1,l=start%w,r=l,t=Math.floor(start/w),b=t;queue[0]=start;seen[start]=1;
    while(head<tail){const p=queue[head++],x=p%w,y=Math.floor(p/w);l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y);for(const q of [x?p-1:-1,x<w-1?p+1:-1,p-w,p+w])if(q>=0&&q<seen.length&&!seen[q]&&data[(top*w+q)*4+3]>=200){seen[q]=1;queue[tail++]=q;}}
    if(tail<500)continue;const canvas=document.createElement('canvas');canvas.width=r-l+1;canvas.height=b-t+1;const ctx=canvas.getContext('2d'),pixels=ctx.createImageData(canvas.width,canvas.height);for(let i=0;i<tail;i++){const p=queue[i],to=((Math.floor(p/w)-t)*canvas.width+p%w-l)*4;pixels.data.set(data.subarray((top*w+p)*4,(top*w+p)*4+4),to);}ctx.putImageData(pixels,0,0);const f=[l,top+t,canvas.width,canvas.height];f.image=canvas;f.area=tail;parts.push(f);
   }
   parts.sort((a,b)=>b.area-a.area);const bodies=parts.slice(0,cols).sort((a,b)=>(a[0]+a[2]/2)-(b[0]+b[2]/2));if(bodies.length!==cols)throw Error('Soberano: fila incompleta '+row);frames.push(...bodies);
  }return frames;
 }
 // Las luces del Soberano (ojos, ventosas y núcleo) en otro color, sobre la misma hoja:
 // 'fury' las enciende a media vida y 'spent' las apaga cuando el núcleo ya está vacío.
 const lamps={fury:v=>[Math.min(255,120+v*150),v*v*190,v*70],spent:v=>[24+v*36,18+v*24,34+v*46]};
 function recolour(frames,kind){return frames.map(f=>{
  const copy=f.slice();copy.area=f.area;const canvas=document.createElement('canvas');canvas.width=f.image.width;canvas.height=f.image.height;
  const g=canvas.getContext('2d');g.drawImage(f.image,0,0);const pixels=g.getImageData(0,0,canvas.width,canvas.height),d=pixels.data;
  for(let i=0;i<d.length;i+=4)if(d[i+3]&&(d[i+1]>d[i]*1.25&&d[i+2]>d[i]*1.1||kind==='spent'&&d[i+1]>140&&d[i+2]>=d[i]-4)){const c=lamps[kind](Math.max(d[i+1],d[i+2])/255);d[i]=c[0];d[i+1]=c[1];d[i+2]=c[2];}
  g.putImageData(pixels,0,0);copy.image=canvas;return copy;});}
 const api={pose,prepare,recolour,attacks,durations,warnings};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ArcadeSovereignAnimation=api;
})(typeof window!=='undefined'?window:globalThis);
