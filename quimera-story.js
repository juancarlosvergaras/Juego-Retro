(function(root){
  'use strict';
  // Guion del especial 01. Varela es la mano que preparó los lotes: el 11 convirtió a Cap en el
  // luchador (misión 5) y el 12 hizo al Coloso (misión 6). El turno de noche del puerto no es un
  // rehén cualquiera: son quienes firmaron las cajas. Los planos están en quimera-scenes.js.
  const briefing=[
    {text:'Dos de la madrugada. En la lonja no queda nadie, pero alguien golpea una tubería. Tres golpes. Silencio. Tres golpes.'},
    {text:'Es Inés Duarte, la mecánica del puerto. Está encerrada con el turno de noche tras la compuerta del laboratorio, y el agua ya les llega a las rodillas.'},
    {text:'El doctor Varela enfría su suero con el puerto entero. Suyo fue el lote 11, el que te puso estos puños. Suyo es también el 12.'},
    {text:'El turno firmó cada caja que salió de aquí. Varela no los tiene presos: los está borrando. Vega baja el helicóptero. «Sin armas, Cap. Esta calle se cruza a golpes».'}
  ];
  const vega='VEGA · PILOTO',ines='INÉS · MECÁNICA',cap='CAP DOLLAR',varela='DR. VARELA · MEGAFONÍA';
  const on=(s,wave)=>s.wave===wave&&s.locked,last=s=>s.wave>=17;
  const beats=[
    {id:'start',who:ines,text:'¿Hay alguien ahí arriba? Si oyes tres golpes, vas bien. Si dejas de oírlos, corre.',when:s=>s.wave===0},
    {id:'startCap',who:cap,text:'Te oigo, Inés. Súbelos a los bancos. Voy andando.',when:s=>s.wave===0,after:'start',until:s=>s.wave>2},
    {id:'megafono',who:varela,text:'Atención, muelle. Entró un paciente mío sin cita. Ochenta y dos kilos. Lo quiero despierto.',when:s=>s.wave===2,until:s=>s.wave>4},
    {id:'bike',who:vega,text:'Una moto viene por tu carril. Salta sobre ella, o espérala con el bate.',when:s=>s.bikes.length>0,urgent:true,until:s=>s.wave>4},
    {id:'wolf',who:vega,text:'Esa silueta en la persiana… El Lobo Negro. Baja la cabeza antes de cargar: hazte a un lado y castígalo.',when:s=>on(s,5),urgent:true,until:s=>s.wave>5},
    {id:'canal',who:ines,text:'Ya veo tu sombra por la rejilla. Cuidado con los respiraderos: Varela suelta por ahí el vapor de las bombas.',when:s=>s.wave===6,until:s=>s.wave>8},
    {id:'lista',who:ines,text:'¿Sabes por qué estamos aquí dentro? Firmamos las cajas. Lote nueve, lote once, lote doce. Con nombre y apellido.',when:s=>s.wave===8,until:s=>s.wave>10},
    {id:'listaCap',who:cap,text:'El once lo llevo puesto. Guarda esa libreta, Inés. Que no se moje.',when:s=>s.wave===8,after:'lista',until:s=>s.wave>10},
    {id:'gun',who:vega,text:'El artillero del dique. Cruza su línea entre ráfagas y golpea cuando el cañón eche humo.',when:s=>on(s,11),urgent:true,until:s=>s.wave>11},
    {id:'pumps',who:ines,text:'¡Las bombas se han parado! El agua ya no sube. Pero la compuerta está torcida: aquí no hay fuerza humana que la abra.',when:s=>s.wave===12,until:s=>s.wave>14},
    {id:'traje',who:ines,text:'Yo misma probé un traje de rescate: Centella. Corta acero con la mirada. Varela lo tiene en su cámara, de trofeo.',when:s=>s.wave===12,after:'pumps',until:s=>s.wave>15},
    {id:'grua',who:vega,text:'Alguien maneja la grúa del muelle. No te quedes quieto debajo del contenedor… o deja a ellos debajo.',when:s=>!!s.crane,urgent:true,until:s=>s.wave>14},
    {id:'lote',who:ines,text:'El lote diez. En la libreta alguien lo tachó. No sabe frenar, Cap: que embista contra un bidón.',when:s=>s.enemies.some(n=>n.kind==='lote'&&!n.entry),urgent:true,until:s=>s.wave>15},
    {id:'puerta',who:varela,text:'El luchador funciona mejor de lo que anoté. Lástima. Los ensayos no vuelven a casa.',when:s=>s.wave===15,until:last},
    {id:'puertaCap',who:cap,text:'Este sí.',when:s=>s.wave===15,after:'puerta',until:last},
    {id:'lab',who:varela,text:'Me pidieron un arma y les di cuatro. La quinta la guardé para mí.',when:s=>on(s,17),urgent:true},
    {id:'morph',who:ines,text:'¡Se lo ha inyectado! ¡Sal de delante de esa cola, Cap!',when:s=>s.enemies.some(n=>n.morph>0||n.kind==='lizard'),urgent:true},
    {id:'furia',who:vega,text:'Está perdiendo el control. Cuando salte, apártate del círculo y remátalo al caer.',when:s=>s.enemies.some(n=>n.kind==='lizard'&&n.phase===2),urgent:true}
  ];
  function mount(host){
    root.ArcadeStorySprites?.load?.('ines');
    return root.ArcadeMissionOneStory.mount(host,{briefing,beats,scenes:'quimera',eyebrow:'ESPECIAL 01 · DISTRITO QUIMERA',startLabel:'Entrar al muelle',
      ambient:/^(startCap|megafono|canal|lista|listaCap|traje|puerta|puertaCap)$/,series:/^(lista|puerta)/});
  }
  const api={briefing,beats,mount};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ArcadeQuimeraStory=api;
})(typeof window!=='undefined'?window:globalThis);
