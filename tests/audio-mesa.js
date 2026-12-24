// Mesa de medida para el navegador: renderiza música y efectos sin altavoces y devuelve cifras.
// Uso (consola de cualquier misión): await import('/tests/audio-mesa.js'); await mesa.music('obra','combat',30)
(function(root){
  const RATE=44100,store={getItem:()=>null,setItem(){}};let shared=null;
  async function bank(){
    if(shared)return shared;
    const c=new OfflineAudioContext(2,RATE,RATE);shared=root.ArcadeSoundBank.create(c);
    root.ArcadeSoundBank.forContext=()=>shared;return shared;
  }
  // Sonoridad con ponderación K aproximada y bloques de 400 ms (LUFS integrados con puerta).
  async function loudness(buffer){
    const c=new OfflineAudioContext(2,buffer.length,RATE),s=c.createBufferSource(),shelf=c.createBiquadFilter(),hp=c.createBiquadFilter();
    s.buffer=buffer;shelf.type='highshelf';shelf.frequency.value=1500;shelf.gain.value=4;hp.type='highpass';hp.frequency.value=38;hp.Q.value=.5;s.connect(shelf);shelf.connect(hp);hp.connect(c.destination);s.start();
    const w=await c.startRendering(),n=Math.round(RATE*.4),hop=n>>2,blocks=[];const L=w.getChannelData(0),R=w.getChannelData(1);
    for(let i=0;i+n<=L.length;i+=hop){let e=0;for(let k=i;k<i+n;k++)e+=L[k]*L[k]+R[k]*R[k];blocks.push(e/n);}
    const db=e=>-.691+10*Math.log10(e+1e-12),mean=a=>a.reduce((x,y)=>x+y,0)/Math.max(1,a.length);
    const first=blocks.filter(e=>db(e)>-60),gate=db(mean(first))-10,kept=first.filter(e=>db(e)>gate);
    const sorted=kept.map(db).sort((a,b)=>a-b);
    return{lufs:+db(mean(kept)).toFixed(1),range:+((sorted[Math.floor(sorted.length*.95)]||0)-(sorted[Math.floor(sorted.length*.1)]||0)).toFixed(1),top:+(Math.max(...blocks.map(db))).toFixed(1)};
  }
  function facts(buffer){
    let peak=0,clip=0;const L=buffer.getChannelData(0),R=buffer.getChannelData(1);
    for(let i=0;i<L.length;i++){const v=Math.max(Math.abs(L[i]),Math.abs(R[i]));if(v>peak)peak=v;if(v>=1)clip++;}
    return{peak:+peak.toFixed(2),clip};
  }
  async function bands(buffer){
    const out=[];for(const [lo,hi] of [[20,120],[120,500],[500,2500],[2500,16000]]){
      const c=new OfflineAudioContext(1,buffer.length,RATE),s=c.createBufferSource(),a=c.createBiquadFilter(),b=c.createBiquadFilter();s.buffer=buffer;a.type='highpass';a.frequency.value=lo;b.type='lowpass';b.frequency.value=hi;s.connect(a);a.connect(b);b.connect(c.destination);s.start();
      const d=(await c.startRendering()).getChannelData(0);let e=0;for(let i=0;i<d.length;i++)e+=d[i]*d[i];out.push(e);}
    const t=out.reduce((a,b)=>a+b,0);return out.map(e=>+(e/t).toFixed(2));
  }
  async function renderMusic(theme,mode='explore',seconds=30,{volume=1,script=[]}={}){
    const b=await bank();await b.loadMusic(root.ArcadeMusicStyle.needs(root.ArcadeMusic.themeFor(theme).id));
    const c=new OfflineAudioContext(2,Math.round(RATE*seconds),RATE);let tick=null,voices=0;
    const timers={setInterval(f){tick=f;return 1;},clearInterval(){},setTimeout:()=>1,clearTimeout(){}};
    const m=root.ArcadeMusic.create({storage:store,timers,theme,document:null});m.setVolume(volume);m.setMode(mode);m.attach(c);m.setRunning(true);
    await new Promise(r=>setTimeout(r,30));
    for(let t=.09;t<seconds;t+=.09)c.suspend(t).then(()=>{for(const s of script)if(!s.done&&c.currentTime>=s.at){s.done=true;s.run(m);}tick?.();voices=Math.max(voices,m.status().voices);c.resume();});
    const buffer=await c.startRendering();return{buffer,voices,produced:m.status().produced};
  }
  async function music(theme,mode,seconds,options){
    const {buffer,voices,produced}=await renderMusic(theme,mode,seconds,options);
    return{theme,mode,produced,voices,...await loudness(buffer),...facts(buffer),bands:await bands(buffer)};
  }
  async function renderEffects(list,seconds=3,volume=.55){
    const b=await bank();await b.loadEffects();
    const c=new OfflineAudioContext(2,Math.round(RATE*seconds),RATE),a=root.ArcadeAudio.create({context:c,storage:store,music:null});a.setVolume(volume);a.setRunning(true);
    for(const [at,name,options] of list){if(at<=0)a.play(name,options);else c.suspend(at).then(()=>{a.play(name,options);c.resume();});}
    return c.startRendering();
  }
  async function effect(name,options){const buffer=await renderEffects([[0,name,options]],3);return{name,...await loudness(buffer),...facts(buffer)};}
  root.mesa={bank,loudness,facts,bands,renderMusic,music,renderEffects,effect};
})(window);
