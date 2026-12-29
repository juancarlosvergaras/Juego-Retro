(function(root){
  'use strict';
  // El eje principal avanza por etapas. Los especiales son desvíos opcionales.
  const lanes=[{id:'sky',name:'RUTA ALTERNATIVA',short:'ALTERNATIVA',y:18},{id:'land',name:'CAMPAÑA',short:'CAMPAÑA',y:50},{id:'sea',name:'MISIONES ESPECIALES',short:'ESPECIALES',y:80}];
  const campaign=typeof module!=='undefined'&&module.exports?require('./campaign'):root.ArcadeCampaign;
  const COLUMNS=8;
  const plan=[
    {id:'m1',mission:1,col:0,lane:'land'},{id:'m2',mission:2,col:1,lane:'land'},
    {id:'m3',mission:3,col:2,lane:'sky'},{id:'m4',mission:4,col:2,lane:'land'},
    {id:'m5',mission:5,col:3,lane:'land'},{id:'fuga',special:true,col:3,lane:'sea'},
    {id:'m6',mission:6,col:4,lane:'land'},{id:'m7',mission:7,col:4,lane:'sky'},
    {id:'quimera',special:true,col:4,lane:'sea'},{id:'m8',mission:8,col:5,lane:'land'},
    {id:'m9',mission:9,col:6,lane:'land'},{id:'tren',special:true,col:6,lane:'sea'},{id:'m10',mission:10,col:7,lane:'land'},{id:'puerto',special:true,col:7,lane:'sea'}
  ];
  // Puerto Cobalto está solo en el mapa: ningún camino lleva a él y se abre al completar todo lo demás.
  const links=[...plan.flatMap(n=>campaign.previous[n.id].map(level=>['m'+level,n.id]))];
  function graph(){
    const nodes=plan.map(n=>({...n,x:8+n.col*(84/(COLUMNS-1)),y:lanes.find(l=>l.id===n.lane).y}));
    const byId=Object.fromEntries(nodes.map(n=>[n.id,n]));
    const edges=links.map(([a,b])=>({from:byId[a],to:byId[b],soon:!!(byId[a].soon||byId[b].soon)}));
    // Una bifurcación es una columna con más de un mundo: se elige uno.
    const forks=[...new Set(nodes.map(n=>n.col))].filter(col=>nodes.filter(n=>n.col===col&&n.mission).length>1).map(col=>({col,x:8+(col-.5)*(84/(COLUMNS-1)),choices:nodes.filter(n=>n.col===col&&n.mission).map(n=>n.id)}));
    return{nodes,edges,forks};
  }
  // done: ya superada · current: la misión de la campaña · choice: alternativa
  // de la misma bifurcación · open: disponible · soon: mundo aún por construir.
  function states(level,nodes,specialCleared=false,chaseCleared=false,completed=[],trainCleared=false,portCleared=false){
    const last=Math.max(...nodes.filter(n=>n.mission).map(n=>n.mission)),current=Math.max(1,Math.min(last,Math.floor(Number(level)||1))),here=nodes.find(n=>n.mission===current);
    const next=completed.includes(current)?nodes.filter(n=>n.mission&&campaign.previous[n.id].includes(current)):[];
    return nodes.map(n=>{
      if(n.special)return ({fuga:chaseCleared,tren:trainCleared,puerto:portCleared}[n.id]??specialCleared)?'done':'open';
      if(completed.includes(n.mission))return 'done';
      if(n.mission===current)return 'current';
      if(next.includes(n))return next.length>1?'choice':'open';
      return !completed.includes(current)&&n.col===here.col?'choice':'open';
    });
  }
  function locks(level,nodes,completed=[],fighterUnlocked=false,developer=false,all=false){
    return nodes.map(n=>!campaign.available(n.id,level,completed,fighterUnlocked,developer,all));
  }
  // Ventajas permanentes que ninguna misión obliga a encontrar, por mundo.
  // La del mundo 2 es la mochila del Zepelín; las demás viven en secrets.js.
  const gifts=typeof module!=='undefined'&&module.exports?require('./secrets'):root.ArcadeSecrets;
  const secrets={m2:[profile=>profile.jetpackMk2],...Object.fromEntries((gifts?.list||[]).map(({id})=>[id,[profile=>gifts.has(profile,id)]]))};
  // La obra guarda dos: la suya y la que da el nivel escondido (nido.js).
  secrets.m1?.push(profile=>profile.webLauncher);
  // La Velada: la púa que se gana tocando detrás de la puerta de roble.
  secrets.m2?.push(profile=>profile.partyPick);
  function secretsFound(profile,id){return profile?(secrets[id]||[]).filter(test=>test(profile)).length:0;}
  // Qué hay que completar para abrir un mundo, en una frase para su tarjeta.
  function requirement(id){
    if(id==='quimera')return 'Consigue el traje de luchador al vencer al Capitán del Abismo.';
    if(id==='fuga')return 'Completa Furia en la Carretera (misión 4).';
    if(id==='tren')return 'Consigue el traje de luchador y completa Nueva York (misión 8).';
    if(id==='puerto')return 'Nivel final. Se activa al completar las diez misiones y los otros tres especiales.';
    const required=campaign.previous[id]||[];
    if(!required.length)return '';
    return 'Completa '+(required.length===1?'la misión '+required[0]:'una de las misiones '+required.join(' o '))+' para abrir este mundo.';
  }
  const api={secretsFound,lanes,graph,states,locks,requirement};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ArcadeMissionMap=api;
})(typeof window!=='undefined'?window:globalThis);
