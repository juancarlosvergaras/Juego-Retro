(function(root){
  'use strict';
  // Historia de la misión 01. La intro y el epílogo se ven a pantalla completa
  // (story-cinema.js, planos en mission-one-scenes.js); la radio acompaña el
  // ascenso sin detener la partida. Cada página es un subtítulo de su plano, en
  // orden; una página sin texto deja el plano en silencio.
  // Hilo de la misión: el Capataz no manda en la torre, sujeta la puerta de lo que
  // hay en la azotea. Lo va contando él mismo por la megafonía, sin decir quién es.
  const briefing=[
    {text:'Acabó la guerra y el Consorcio compró la ciudad. Sus torres suben cada noche, y la gente que entra a trabajar en ellas no vuelve a salir.'},
    {text:'Cap Dollar es cazador a sueldo. Vega, su piloto, lo deja al pie de la torre y lo recogerá arriba, en la azotea.'},
    {text:'El encargo de esta noche es el Capataz. Tiene encerrados a los obreros de esta obra y paga a una milicia para que nadie suba.'},
    {text:'Un solo obrero escapó. Dijo que el Capataz se ha vuelto un lobo blanco y que arriba encierra algo peor. Hasta él hay veinte pisos.'}
  ];
  // Tras el vuelo de victoria: la mordida y el rastro que deja.
  const outro=[
    {text:'Con el último aliento, el Capataz alcanzó a morder. La mordida no sangra: arde. Y algo ahí dentro ha empezado a respirar.'},
    {text:'Él nunca mandó en la torre: vigilaba la puerta. Quien le pagaba sirve a un rey enterrado, y Vega ya puso rumbo a su tumba.'}
  ];
  const VEGA='VEGA · PILOTO',CAP='CAP DOLLAR',SPEAKER='MEGAFONÍA DE LA OBRA',BOSS='EL CAPATAZ';
  const beats=[
    {id:'start',who:VEGA,text:'Aquí Vega. Veinte pisos y una azotea donde recogerte. A las dos entro yo.',when:c=>c.arrived},
    {id:'workers',who:CAP,text:'Los obreros no huyen de mí. Lo que temen está más arriba.',when:c=>c.workersAlerted},
    {id:'militia',who:VEGA,text:'Eso es milicia: cobran por que nadie suba. Cúbrete.',when:c=>c.enemyAlert},
    {id:'hurt',who:VEGA,text:'Te oigo respirar mal, Cap. Busca un botiquín rojo.',when:c=>c.hp<=30&&c.hp>0&&!c.won},
    {id:'floor5',who:SPEAKER,text:'Hay un hombre en el piso cinco. Que nadie le abra la puerta de arriba.',when:c=>c.floor>=5},
    {id:'floor10',who:VEGA,text:'Mitad del camino. Veo dos focos de calor. El contrato hablaba de uno.',when:c=>c.floor>=10},
    {id:'floor15',who:SPEAKER,text:'Yo también subí a cobrar, cazador. Baja mientras tengas manos.',when:c=>c.floor>=15},
    {id:'boss',who:BOSS,text:'¿Oyes cómo araña? Llevo seis noches sujetando esa puerta.',when:c=>c.bossActive},
    {id:'bite',who:BOSS,text:'Ya no puedo con ella… Ahora la puerta la cuidas tú.',when:c=>c.won&&!c.transforming},
    {id:'roof',who:VEGA,text:'Tu pulso va a doscientos, Cap. Usa esa mordida: la azotea está abierta.',when:c=>c.won&&!c.transforming,after:'bite'},
    {id:'black',who:VEGA,text:'El segundo foco. Negro, enorme… y te mira como a uno de los suyos.',when:c=>c.finalActive},
    {id:'mutate',who:VEGA,text:'¡Se está levantando! Eso ya no es un lobo. ¡Acaba con él!',when:c=>c.finalStage===2},
    {id:'rescue',who:VEGA,text:'Te dije que volvía. Sujétate, y me explicas esa mordida.',when:c=>c.extraction}
  ];
  const epilogue='El Capataz guardaba una puerta. La manada obedece a un rey, y la mordida ya late por su cuenta. Vega ha puesto rumbo a las ruinas.';
  // Un aviso puede traer `after` (id que debe haber salido antes), `until` (condición que
  // lo vuelve inútil) y `urgent` (pasa delante de los que esperan).
  // `list` son los avisos de la mision; `ambient` marca los que caducan cuando
  // llega un aviso de historia y `series` los que se sustituyen entre si.
  function createRadio(list=beats,ambient=/^(workers|militia|hurt|floor)/,series=/^floor/){
    const beats=list,state={seen:new Set(),queue:[],current:null,age:0,gap:0,primed:false};
    return{state,
      reset(){state.seen.clear();state.queue.length=0;state.current=null;state.age=0;state.gap=0;state.primed=true;},
      // Al reanudar una partida, lo ya vivido no se repite.
      prime(c){state.primed=true;for(const b of beats)if(b.id!=='start'&&b.when(c))state.seen.add(b.id);},
      update(c,dt){
        if(!state.primed)this.prime(c);
        for(const b of beats)if(!state.seen.has(b.id)&&(!b.after||state.seen.has(b.after))&&b.when(c)){state.seen.add(b.id);const story=!ambient.test(b.id);
          // Un aviso atrasado no debe sonar despues de lo que anuncia.
          state.queue=state.queue.filter(q=>story?!ambient.test(q.id):!(series.test(q.id)&&series.test(b.id)));b.urgent?state.queue.unshift(b):state.queue.push(b);}
        // `until`: lo que anunciaba ya pasó; el aviso se descarta sin sonar.
        state.queue=state.queue.filter(q=>!q.until?.(c));
        // Y si ya está sonando, cede el canal en cuanto espera uno urgente.
        if(state.current?.until?.(c)&&state.queue.some(q=>q.urgent)){state.current=null;state.gap=.2;}
        if(state.current){state.age+=dt;if(state.age>=state.current.duration){state.current=null;state.gap=.6;}}
        else if(state.gap>0)state.gap=Math.max(0,state.gap-dt);
        else if(state.queue.length){const next=state.queue.shift();state.current={...next,duration:Math.max(4,2.2+next.text.length*.055)};state.age=0;}
        return state.current;
      }
    };
  }
  // Otras misiones reutilizan la historia y la radio pasando su propio guion:
  // config = {briefing, outro, beats, eyebrow, scenes, epilogue, ambient, series}.
  // La API que usan los motores no cambia: briefing(cb), briefingOpen(), reset(),
  // update(), render() y epilogue; outro(cb) y finale(datos, cb) son nuevas y, sin
  // reproductor o sin planos, llaman al callback en el acto.
  function mount(host,config=api.config){
    const doc=root.document,pages=config.briefing||api.briefing,radio=createRadio(config.beats,config.ambient,config.series),set=config.scenes||'one';
    const panel=doc.createElement('aside');panel.id='radio';panel.hidden=true;panel.setAttribute('role','status');panel.setAttribute('aria-live','polite');
    panel.innerHTML='<span class="radio-icon" aria-hidden="true">◉</span><div><span class="radio-speaker"></span><span class="radio-text"></span></div>';
    host.append(panel);
    const speaker=panel.querySelector('.radio-speaker'),text=panel.querySelector('.radio-text');let shown=null;
    // Con la biblioteca de pixel art, la radio enseña el rostro de quien habla.
    const Kit=root.ArcadePixelKit,badge=panel.querySelector('.radio-icon');let face=null;Kit?.portraitSheet?.();
    function portrait(who,age,length){
      const id=Kit?.faceFor?.(who);
      if(!id){if(face!==false){face=false;badge.classList.toggle('radio-portrait',false);badge.textContent='';if(Kit?.icon)badge.append(Kit.icon('radio',2));else badge.textContent='◉';}return;}
      if(!face){face=doc.createElement('canvas');face.width=face.height=Kit.FACE;badge.textContent='';badge.append(face);badge.classList.toggle('radio-portrait',true);}
      const talking=age<length/24;Kit.portrait(face.getContext('2d'),id,0,0,Kit.FACE,talking?Math.floor(age*8)%2:0);
    }
    const Cinema=root.ArcadeStoryCinema,Scenes=root.ArcadeStoryScenes,player=Cinema?.create(doc)||null;
    // Las imágenes de los planos se piden ya, sin esperar: un plano dibuja lo que haya llegado.
    let art=null;try{art=Scenes?.load(set);}catch{}
    const eyebrow=config.eyebrow||'MISIÓN 01 · LA OBRA';
    // Una sola llamada al callback, aunque se salte, se cierre o falle el reproductor.
    function run(kind,list,options,label,callback,extra={}){
      let called=false;const done=()=>{if(called)return;called=true;callback?.();};
      // Las imágenes que solo usa esta secuencia (p. ej. 'eight:finale') se piden ahora.
      let extraArt=null;try{extraArt=Scenes?.load(set+':'+kind);}catch{}
      const shots=Scenes?.sequence?.(set,kind)||[];
      if(!player||!Cinema||!shots.length||!list?.length){done();return false;}
      const film=shots;
      const cues=Cinema.buildCues(list,film,options);
      if(!cues.length||!player.play({cues,label,musicMode:kind==='intro'?'explore':'victory',theme:extra.theme,data:extra.data,dissolve:kind!=='intro',ready:Promise.all([art,extraArt]),onDone:done})){done();return false;}
      return true;
    }
    return{radio,epilogue:config.epilogue||epilogue,player,
      briefingOpen:()=>!!player?.isOpen(),
      briefing(callback,data){return run('intro',pages,{title:Cinema?.titleFrom(eyebrow)},'Historia · '+eyebrow,callback,{data});},
      outro(callback,data){return run('outro',config.outro,{},'Epílogo · '+eyebrow,callback,{data});},
      finale(data,callback){const script=typeof config.finale?.script==='function'?config.finale.script(data||{}):config.finale?.script;return run('finale',script,{},config.finale?.label||'Epílogo',callback,{theme:config.finale?.theme,data});},
      reset(){radio.reset();panel.hidden=true;shown=null;},
      update(c,dt){radio.update(c,dt);},
      render(blocked){const current=blocked?null:radio.state.current;if(current?.id!==shown?.id){shown=current;if(current){speaker.textContent=current.who;text.textContent=current.text;
        // Cada aviso entra con su ruido: chasquido de radio o acople de megafonía.
        if(current.who!=='CAP DOLLAR')root.ArcadeAudio?.current?.play(/MEGAFON/.test(current.who)?'megaphone':'radio',{gain:.42});}}panel.hidden=!current;if(current)portrait(current.who,radio.state.age,current.text.length);if(current)panel.classList.toggle('leaving',radio.state.age>current.duration-.35);}
    };
  }
  const config={briefing,outro,beats,epilogue,eyebrow:'MISIÓN 01 · LA OBRA',scenes:'one'};
  const api={briefing,outro,beats,epilogue,config,createRadio,mount};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ArcadeMissionOneStory=api;
})(typeof window!=='undefined'?window:globalThis);
