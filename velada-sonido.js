(function(root){
  'use strict';
  // Sonido propio de La Velada: pistas sueltas de cada canción, para callar la guitarra de Cap cuando falla.
  // Respeta los volúmenes de música y de efectos que ya eligió quien juega.
  const FILES={
    'duelo1-base':'assets/audio/velada-duelo1-base.mp3','duelo1-dj':'assets/audio/velada-duelo1-dj.mp3','duelo1-cap':'assets/audio/velada-duelo1-cap.mp3',
    'duelo2-base':'assets/audio/velada-duelo2-base.mp3','duelo2-dj':'assets/audio/velada-duelo2-dj.mp3','duelo2-cap':'assets/audio/velada-duelo2-cap.mp3',
    club:'assets/audio/velada-club.mp3',pueblo:'assets/audio/velada-pueblo.mp3',caza:'assets/audio/velada-caza.mp3',final:'assets/audio/velada-final.mp3',
    portal:'assets/audio/velada-portal.mp3',caida:'assets/audio/velada-caida.mp3',publico:'assets/audio/velada-publico.mp3',abucheo:'assets/audio/velada-abucheo.mp3',rayado:'assets/audio/velada-rayado.mp3',
    fallo1:'assets/audio/velada-fallo1.mp3',fallo2:'assets/audio/velada-fallo2.mp3',fallo3:'assets/audio/velada-fallo3.mp3',latido:'assets/audio/velada-latido.mp3',brillo:'assets/audio/velada-brillo.mp3'};
  // Duración exacta de los bucles: el MP3 añade un poco de aire al final y se oiría el corte.
  const LOOPS={club:30,pueblo:24*3*60/126};
  const GROUPS={start:['caza','caida','portal','latido','pueblo','club','brillo'],club:['publico','rayado','abucheo','fallo1','fallo2','fallo3','final'],duelo1:['duelo1-base','duelo1-dj','duelo1-cap'],duelo2:['duelo2-base','duelo2-dj','duelo2-cap']};
  const LEVEL=1.5;
  /** Un corte de red de un instante no deja la noche a medias: se vuelve a pedir, cada vez con más calma. */
  async function again(job,tries=5,wait=350){for(let i=1;;i++)try{return await job();}catch(e){if(i>=tries)throw e;await new Promise(r=>setTimeout(r,wait*i));}}
  function create(storage){
    const AC=root.AudioContext||root.webkitAudioContext;let ctx=null;try{ctx=AC?new AC({latencyHint:'interactive'}):null;}catch{}
    const buffers=new Map(),jobs=new Map(),read=()=>{let fx=.55,muted=false;try{const s=JSON.parse(storage?.getItem('obra10-audio')||'null');if(s){fx=min1(s.volume);muted=!!s.muted;}}catch{}return{fx:muted?0:fx,music:muted?0:root.ArcadeMusic?root.ArcadeMusic.readVolume(storage):.45};};
    const min1=v=>Math.max(0,Math.min(1,Number(v)||0));
    let music=null,fx=null,bed=null,duel=null,free=0,hushed=false;const live=new Set();
    if(ctx){const press=ctx.createDynamicsCompressor();press.threshold.value=-10;press.ratio.value=4;press.attack.value=.004;press.release.value=.14;press.connect(ctx.destination);music=ctx.createGain();fx=ctx.createGain();music.connect(press);fx.connect(press);volumes();}
    function soft(on){hushed=on;volumes();}
    function volumes(){if(!ctx)return;const v=read();music.gain.setTargetAtTime(v.music*LEVEL*(hushed?.55:1),ctx.currentTime,.02);fx.gain.setTargetAtTime(v.fx*LEVEL,ctx.currentTime,.02);}
    function load(names){return Promise.all(names.map(name=>{if(!ctx||buffers.has(name))return null;if(!jobs.has(name))jobs.set(name,again(()=>fetch(FILES[name]).then(r=>{if(!r.ok)throw Error(name);return r.arrayBuffer();})).then(b=>ctx.decodeAudioData(b)).then(b=>{buffers.set(name,b);}).catch(e=>{console.warn('Sonido sin cargar:',name,e?.message||e);}).finally(()=>jobs.delete(name)));return jobs.get(name);}));}
    const drop=names=>{for(const n of names)buffers.delete(n);};
    function voice(name,out,{gain=1,rate=1,loop=0,at=0,lowpass=0}={}){
      const buffer=buffers.get(name);if(!ctx||!buffer)return null;const src=ctx.createBufferSource(),level=ctx.createGain();src.buffer=buffer;src.playbackRate.value=rate;level.gain.value=gain;let tail=level,filter=null;
      if(lowpass){filter=ctx.createBiquadFilter();filter.type='lowpass';filter.frequency.value=lowpass;level.connect(filter);tail=filter;}
      if(loop!==false&&loop!==0){src.loop=true;src.loopEnd=loop===true?buffer.duration:Math.min(buffer.duration,loop);}
      src.connect(level);tail.connect(out);src.start(at||ctx.currentTime);const v={src,level,filter,stop(fade=.05){const t=ctx.currentTime;level.gain.cancelScheduledValues(t);level.gain.setValueAtTime(level.gain.value,t);level.gain.linearRampToValueAtTime(0,t+fade);try{src.stop(t+fade+.02);}catch{}}};live.add(v);src.onended=()=>live.delete(v);return v;
    }
    /** Efecto suelto. */
    const cue=(name,o={})=>voice(name,fx,o);
    /** Fondo musical: solo suena uno; el anterior se apaga por debajo. */
    function background(name,{gain=1,lowpass=0,fade=.6,loop=true}={}){
      if(bed?.name===name){if(ctx&&bed.voice){const t=ctx.currentTime;bed.voice.level.gain.setTargetAtTime(gain,t,fade/3);if(bed.voice.filter&&lowpass)bed.voice.filter.frequency.setTargetAtTime(lowpass,t,fade/3);}return;}
      bed?.voice?.stop(fade);bed=null;if(!name)return;const v=voice(name,music,{gain:0,loop:loop?LOOPS[name]||true:0,lowpass:lowpass||(name==='club'?20000:0)});if(v)v.level.gain.setTargetAtTime(gain,ctx.currentTime,fade/3);bed={name,voice:v};
    }
    // Segundo fondo, para acercarse a algo que suena: el club desde la calle.
    let far=null;function ambient(name,gain=0,lowpass=500){
      if(!name){far?.voice?.stop(.3);far=null;return;}if(!far||far.name!==name){far?.voice?.stop(.3);far={name,voice:voice(name,music,{gain:0,loop:LOOPS[name]||true,lowpass})};}
      if(far.voice){const t=ctx.currentTime;far.voice.level.gain.setTargetAtTime(gain,t,.12);far.voice.filter?.frequency.setTargetAtTime(lowpass,t,.12);}
    }
    /** Las tres pistas de un duelo, clavadas al mismo instante. */
    function song(id){
      duel?.stop();const names=GROUPS[id],real=!!ctx&&ctx.state==='running'&&names.every(n=>buffers.has(n)),begin=real?ctx.currentTime+.12:0;free=-.12;
      const v=real?names.map((n,i)=>voice(n,music,{gain:i?.62:1,at:begin})):[];const cap=v[2]?.level.gain;
      return duel={id,real,mute(on){cap?.setTargetAtTime(on?0:.62,ctx.currentTime,.012);},
        time(){return real?ctx.currentTime-begin-Math.min(.25,ctx.outputLatency||ctx.baseLatency||0):free;},
        stop(fade=.08){v.forEach(x=>x?.stop(fade));if(duel===this)duel=null;}};
    }
    return{FILES,GROUPS,load,drop,cue,soft,background,ambient,song,volumes,read,get context(){return ctx;},get ready(){return!ctx||ctx.state==='running';},has:n=>buffers.has(n),
      tick(dt){free+=dt;},
      async unlock(){try{if(ctx&&ctx.state!=='running')await Promise.race([ctx.resume(),new Promise(r=>setTimeout(r,400))]);}catch{}return!ctx||ctx.state==='running';},
      pause(){try{ctx?.suspend();}catch{}},resume(){try{ctx?.resume();}catch{}},
      silence(fade=.1){background(null,{fade});for(const v of [...live])v.stop(fade);}};
  }
  const api={create,again,FILES,GROUPS};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.VeladaSonido=api;
})(typeof window!=='undefined'?window:globalThis);
