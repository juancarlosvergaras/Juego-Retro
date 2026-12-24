(function(root){
  'use strict';
  // Banco de sonidos: descarga las hojas mp3 de audio-atlas.js, las descodifica en el contexto del juego y
  // las corta en búferes cortos. Lo comparten los efectos (sound-effects.js) y la música (music.js).
  // Mientras algo no ha llegado, quien lo pide recibe null y usa su versión sintetizada.
  const atlas=()=>root.ArcadeAudioAtlas||null;
  const bytes=new Map(),banks=new WeakMap();
  function fetchBytes(src){
    let job=bytes.get(src);
    if(!job){job=root.fetch(src).then(r=>{if(!r.ok)throw Error(src);return r.arrayBuffer();});job.catch(()=>bytes.delete(src));bytes.set(src,job);}
    return job;
  }
  // Cada navegador recorta o añade unos milisegundos al abrir un mp3: la señal de ajuste a 0,1 s dice cuántos.
  function offsetOf(data,rate,lead){
    let at=0,top=.2;const end=Math.min(data.length,Math.floor(rate*.22));
    for(let i=0;i<end;i++){const v=Math.abs(data[i]);if(v>top){top=v;at=i;}}
    return at?at/rate-lead-12/44100:0;
  }
  function create(context){
    const sheets=new Map(),takes=new Map(),loops=new Map(),tones=new Map(),drums=new Map(),last=new Map();
    const usable=!!(context?.decodeAudioData&&root.fetch&&atlas());
    function sheet(src){
      let job=sheets.get(src);
      if(!job){
        // decodeAudioData se queda con los bytes: se le da una copia y se suelta la original.
        job=fetchBytes(src).then(data=>context.decodeAudioData(data.slice(0))).then(buffer=>{bytes.delete(src);return{buffer,offset:offsetOf(buffer.getChannelData(0),buffer.sampleRate,atlas().lead)};});
        job.catch(()=>sheets.delete(src));sheets.set(src,job);
      }
      return job;
    }
    function cut({buffer,offset},[at,length],wide){
      const rate=buffer.sampleRate,from=Math.max(0,Math.round((at+offset)*rate)),n=Math.max(1,Math.min(buffer.length-from,Math.round(length*rate))),channels=wide?Math.min(2,buffer.numberOfChannels):1;
      const out=context.createBuffer(channels,n,rate);
      for(let c=0;c<channels;c++)out.getChannelData(c).set(buffer.getChannelData(c).subarray(from,from+n));
      return out;
    }
    const quietly=job=>job.catch(()=>false);
    function loadEffects(){
      if(!usable)return Promise.resolve(false);
      // En orden: acción primero, después lo menos urgente.
      let chain=Promise.resolve();
      for(const part of atlas().effects)chain=chain.then(()=>quietly(sheet(part.src).then(open=>{
        for(const [name,info] of Object.entries(part.sounds))takes.set(name,info.takes.map(span=>cut(open,span,info.wide)));
        sheets.delete(part.src);return true;
      })));
      return chain;
    }
    // Una toma distinta de la anterior, para que nada suene repetido.
    function take(name,variant){
      const list=takes.get(name);if(!list)return null;
      let i=variant!==undefined&&variant!==null?((variant%list.length)+list.length)%list.length:Math.floor(Math.random()*list.length);
      if(variant===undefined&&list.length>1&&i===last.get(name))i=(i+1)%list.length;
      last.set(name,i);return list[i];
    }
    const pending=new Set();
    function loop(name){
      if(loops.has(name))return loops.get(name);
      const info=usable&&atlas().loops?.[name];if(!info||pending.has(name))return null;
      pending.add(name);quietly(sheet(info.src).then(open=>{loops.set(name,cut(open,info.span,true));sheets.delete(info.src);}));
      return null;
    }
    // Instrumentos de un tema: la promesa se cumple cuando todos están listos.
    function loadMusic(names){
      if(!usable||!atlas().music)return Promise.resolve(false);
      const jobs=[];
      if(!drums.size)jobs.push(sheet(atlas().music.drums.src).then(open=>{for(const [hit,span] of Object.entries(atlas().music.drums.hits))drums.set(hit,cut(open,span,true));}));
      for(const name of names){
        const info=atlas().music.instruments[name];if(!info||tones.has(name))continue;
        jobs.push(sheet(info.src).then(open=>{tones.set(name,Object.entries(info.notes).map(([midi,span])=>({midi:Number(midi),buffer:cut(open,span,true)})));sheets.delete(info.src);}));
      }
      return Promise.all(jobs).then(()=>true).catch(()=>false);
    }
    function tone(name,midi){
      const list=tones.get(name);if(!list)return null;
      let best=list[0];for(const n of list)if(Math.abs(n.midi-midi)<Math.abs(best.midi-midi))best=n;
      return{buffer:best.buffer,rate:Math.pow(2,(midi-best.midi)/12)};
    }
    return{usable,loadEffects,loadMusic,take,loop,tone,drum:name=>drums.get(name)||null,has:name=>takes.has(name),status:()=>({effects:takes.size,loops:loops.size,tones:tones.size,drums:drums.size})};
  }
  // Un banco por contexto de audio.
  function forContext(context){let bank=banks.get(context);if(!bank)banks.set(context,bank=create(context));return bank;}
  // Adelanta la descarga de los disparos mientras el jugador lee el menú.
  if(root.document&&root.addEventListener)root.addEventListener('load',()=>{const list=atlas()?.effects;if(list&&!root.navigator?.connection?.saveData)root.setTimeout(()=>{for(const part of [list[0],list[3]])if(part)fetchBytes(part.src).catch(()=>{});},600);});
  const api={forContext,create,offsetOf};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ArcadeSoundBank=api;
})(typeof window!=='undefined'?window:globalThis);
