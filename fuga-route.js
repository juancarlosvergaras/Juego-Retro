(function(root){
  'use strict';
  // Ruta de Fuga del Sol: una sola carretera de 28,8 km. Nada depende del «tramo actual»: cada metro
  // sabe qué suelo tiene, hasta dónde llega la costa, qué luz recibe y si está bajo techo, y todo
  // cambia poco a poco. Los tres cambios de cielo ocurren dentro de los túneles, donde no se ve.
  const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),smooth=t=>{t=clamp(t);return t*t*(3-2*t);},span=(z,a,b)=>clamp((z-a)/(b-a)),lerp=(a,b,t)=>a+(b-a)*t;
  const sectors=[
    {z:0,name:'Bahía Cobalto'},
    {z:4800,name:'Viaducto Sur'},
    {z:9600,name:'Cañón del Sol'},
    {z:14400,name:'Distrito Industrial'},
    {z:19200,name:'Ronda Vieja'},
    {z:24000,name:'Puerto Medianoche'}
  ];
  const finish=28800,EDGE=7.35,FAR=420;
  // El túnel acaba justo antes de la meta de su tramo.
  const tunnels=[{from:13900,to:14340,style:0,half:8.6,roof:7.5},{from:18700,to:19140,style:1,portal:2,half:8.6,roof:7.5},{from:23500,to:23940,style:1,half:8.6,roof:7.5}];
  const zoneAt=z=>{let i=sectors.length-1;while(i&&z<sectors[i].z)i--;return i;};
  const tunnelAt=(z,margin=0)=>tunnels.find(t=>z>=t.from-margin&&z<=t.to+margin)||null;
  // 0 a cielo abierto, 1 bajo techo; en las bocas la luz tarda unos metros en cambiar.
  function cover(z){let k=0;for(const t of tunnels)k=Math.max(k,Math.min(span(z,t.from-4,t.from+16),1-span(z,t.to-16,t.to+4)));return k;}
  // Costa: distancia del eje a la que acaba la tierra a cada lado. En la bahía el mar queda a la
  // derecha; la playa se estrecha hasta el estribo del viaducto y vuelve a abrirse en el cañón.
  function ragged(z){return 2.6*Math.sin(z*.037)+1.7*Math.sin(z*.093+1.2)+.8*Math.sin(z*.21+.4);}
  function shore(z,side){
    if(z>=23940)return EDGE;
    const open=side>0&&z<7000?lerp(58,38,span(z,600,2600)):FAR;
    const land=z<7000?1-span(z,3700,4760):span(z,9080,10080);
    if(land<=0)return EDGE;
    const reach=EDGE+(open-EDGE)*land**(z<7000?2.2:2.6);
    return Math.max(EDGE,reach+ragged(z)*Math.min(1,(reach-EDGE)/14));
  }
  // Suelo firme fuera de la calzada: arena, tierra del cañón u hormigón. Los dos primeros solo se
  // tocan en el viaducto y el tercero empieza dentro del túnel.
  const surface=z=>z<7000?'sand':z<14120?'dirt':'concrete';
  // Luz del sol, fuerza de las farolas, calidez del asfalto y color de la bruma lejana.
  const day=[
    [0,.93,.42,10,96,84,98],[3900,.92,.46,10,96,84,98],[5200,.80,.66,7,88,76,102],[8900,.80,.66,7,88,76,102],
    [10200,.90,.44,20,126,84,84],[13800,.84,.52,20,120,80,82],[14360,.70,.72,10,104,82,84],[18600,.64,.82,8,88,76,88],
    [19160,.60,.88,7,74,62,84],[23400,.56,.94,6,64,58,82],
    [23960,.50,1,4,50,56,80],[28800,.48,1,4,48,54,80]];
  const roofs=[[.52,.95,16,34,26,28],[.50,1,4,24,32,42]];
  function tone(z){
    let i=1;while(i<day.length-1&&z>day[i][0])i++;
    const a=day[i-1],b=day[i],t=smooth(span(z,a[0],b[0])),k=cover(z),roof=roofs[z<16000?0:1],at=n=>lerp(lerp(a[n],b[n],t),roof[n-1],k);
    return{sun:at(1),light:at(2),warm:at(3),haze:[at(4),at(5),at(6)],cover:k,style:z<16000?0:1};
  }
  // Cielo según dónde está la cámara. `sierra` hace asomar las mesas al acercarse al cañón.
  function sky(z){
    if(z>=tunnels[2].from+24)return{pano:'city',crop:.72,height:.76,tint:'16,29,66',veil:.33,sierra:0};
    if(z>=tunnels[1].from+24)return{pano:'city',crop:.60,height:.62,tint:'92,38,74',veil:.30-.08*span(z,19140,23500),sierra:0};
    if(z>=tunnels[0].from+24)return{pano:'industry',crop:.72,height:.48,tint:'30,20,58',veil:.26*span(z,14340,18700),sierra:0};
    const canyon=smooth(span(z,8300,10700));
    return{pano:'sky',crop:lerp(.72,.53,canyon),height:lerp(1,.845,canyon),tint:'55,49,119',veil:.30*smooth(span(z,3400,5600))*(1-.7*smooth(span(z,8600,10400))),sierra:canyon};
  }
  // Torres del viaducto y vanos de los cables, y barandilla continua junto al agua.
  const towers=Array.from({length:26},(_,i)=>4976+i*160).filter(z=>z<9000);
  const rail=(z,side)=>!tunnelAt(z,8)&&(shore(z,side)<11||z>9600&&z<13880&&Math.sin(z*.0021+side)>.35);
  const api={sectors,finish,EDGE,FAR,tunnels,zoneAt,tunnelAt,cover,shore,surface,tone,sky,towers,rail,clamp,smooth,span,lerp};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.FugaRoute=api;
})(typeof window==='undefined'?globalThis:window);
