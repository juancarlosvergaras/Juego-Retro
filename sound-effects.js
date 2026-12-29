(function(root){
  'use strict';
  const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
  // Single-shot field recordings cropped, downmixed and levelled from "Gunshot Sounds",
  // Vincent Sevedge (Tabasco), https://opengameart.org/content/gunshot-sounds
  // CC BY 3.0, https://creativecommons.org/licenses/by/3.0/ (license included with archive).
  // CC0 footsteps: https://opengameart.org/content/footsteps-0
  // CC0 firework recording by rubberduck: https://opengameart.org/content/25-cc0-bang-firework-sfx
  // Esas grabaciones son la capa real de los disparos y de la explosión en las hojas que crea
  // assets/audio/build-efectos.py; sound-bank.js las reparte. Lo que sigue siendo síntesis en directo
  // es la reserva que suena mientras las hojas llegan o si no se pueden descargar.
  const names=['magOut','magIn','bolt','shell','arrows','crank','rocketIn','stoneQuake','bladeThrow','bladeStuck','bladeDraw','wallRise','wallThrow','crownSpin','boneSpike','plasmaGeyser','star','radio','megaphone','knife','axe','pistol','shotgun','rifle','rocket','bow','crossbow','grenade','explosion','debris','whiteRoar','blackRoar','zombieRoar','wolfHurt','wolfDeath','claw','kick','punch','fistSwing','scream','brake','carHorn','door','pickup','heal','cryo','wave','drone','turret','orbital','shield','hurt','jump','land','step','grip','splash','plasma','bat','thunder','distant','coverHit','coverBreak','steelTear','titanBlast','trainWhistle','railBrake','anvil','laser','minigun','reload','shipHorn','leviathan',
    'cannon','casing','armorImpact','ricochet','fleshHit','glass','enemyHurt','enemyDeath','zombieHurt','alienHurt','robotHurt','stepMetal','stepEarth','stepWater','heartbeat','uiMove','uiSelect','uiBack','uiBuy','uiDeny','hitMark','killMark','critical','missionStart','bossAlarm','missionDone'];
  // Síntesis de reserva de los sonidos que nacieron con las hojas.
  const stand={magOut:'grip',magIn:'grip',bolt:'coverHit',shell:'grip',arrows:'grip',crank:'grip',rocketIn:'coverHit',stoneQuake:'explosion',bladeThrow:'axe',bladeStuck:'coverHit',bladeDraw:'steelTear',wallRise:'debris',wallThrow:'debris',crownSpin:'axe',boneSpike:'claw',plasmaGeyser:'plasma',cannon:'explosion',casing:'grip',armorImpact:'coverHit',ricochet:'coverHit',fleshHit:'punch',glass:'coverBreak',enemyHurt:'hurt',enemyDeath:'hurt',zombieHurt:'wolfHurt',alienHurt:'wolfHurt',robotHurt:'coverHit',stepMetal:'step',stepEarth:'step',stepWater:'step',heartbeat:'land',uiMove:'grip',uiSelect:'pickup',uiBack:'grip',uiBuy:'heal',uiDeny:'grip',hitMark:'grip',killMark:'grip',critical:'coverHit',missionStart:'distant',bossAlarm:'distant',missionDone:'heal'};
  // Lo grande aparta la música un instante: [cuánto, segundos].
  const heavy={stoneQuake:[.45,1.3],explosion:[.3,.7],cannon:[.3,.5],titanBlast:[.65,2],orbital:[.6,2.4],thunder:[.3,1.4],wave:[.3,.8],whiteRoar:[.45,1.5],blackRoar:[.55,1.9],zombieRoar:[.45,1.6],wolfDeath:[.5,2],leviathan:[.6,2.8],shipHorn:[.45,2.4],trainWhistle:[.4,1.8],bossAlarm:[.6,2.2],missionStart:[.5,1.6],missionDone:[.5,1.8],critical:[.25,.4],steelTear:[.25,1]};
  const urgent=new Set(['steelTear','titanBlast','explosion','bossAlarm','hurt','leviathan','orbital','missionDone']);
  const shells=new Set(['pistol','rifle','shotgun','minigun']);
  // Suelo y fondo sonoro de cada página: [pisada, bucle, nivel].
  const places={obra:['step','ciudad',.75],umbral:['step','cripta',.8],aire:['stepMetal','wind',.4],carretera:['step','wind',.3],abismo:['stepMetal','bajoMar',.6],centro:['step','centroComercial',.85],vacio:['stepMetal','espacio',.8],'nueva-york':['step','ciudad',.85],quimera:['step','ciudad',.75],fuga:['step','mar',.35],expreso:['stepMetal',null,0],cobalto:['step','muelle',.8],marea:['stepMetal','mar',.8],cenit:['stepMetal','wind',.5]};
  // How much of each effect is sent to the shared room reverb.
  const space={shipHorn:.8,leviathan:.7,laser:.3,minigun:.2,trainWhistle:.7,railBrake:.35,anvil:.3,coverHit:.12,coverBreak:.2,steelTear:.28,titanBlast:.44,pistol:.3,rifle:.28,shotgun:.4,rocket:.4,explosion:.65,orbital:.6,grenade:.2,whiteRoar:.45,blackRoar:.5,zombieRoar:.5,wolfDeath:.45,wolfHurt:.25,scream:.35,thunder:.8,distant:.9,wave:.4,land:.12,debris:.25,door:.2,plasma:.25,splash:.2,turret:.25,kick:.1,claw:.1,axe:.1};
  function create(options={}){
    let context=options.context||null,master,gate,compressor,send=null,noiseBuffer,unlocked=!!context,running=true,muted=false,volume=.55;
    const voices=new Set(),loops=new Map(),limits=new Map();
    const sounding=new Map();
    let bank=null,place=null,surface='step';
    function loadBank(){
      if(bank||!root.ArcadeSoundBank)return;
      const next=root.ArcadeSoundBank.forContext(context);if(!next.usable)return;
      bank=next;bank.loadEffects();
      const theme=root.ArcadeMusic?.detectTheme?.(root.document,root.location);
      place=places[theme?.id]||null;if(place)surface=place[0];
    }
    let storage=options.storage;
    if(storage===undefined)try{storage=root.localStorage;}catch{}
    try{const saved=JSON.parse(storage?.getItem('obra10-audio')||'null');if(saved){volume=clamp(Number(saved.volume)||0,0,1);muted=!!saved.muted;}}catch{}
    function save(){try{storage?.setItem('obra10-audio',JSON.stringify({volume,muted}));}catch{}}
    // Optional music (music.js): it shares this context and follows unlock, pause
    // and mute, but keeps its own gain and volume. It never passes through
    // `master`, which is the effects volume.
    let music=options.music;
    if(music===undefined)try{music=root.ArcadeMusic?.create({storage})||null;}catch{music=null;}
    music?.setMuted(muted);
    function setup(){
      if(master)return;
      master=context.createGain();gate=context.createGain();compressor=context.createDynamicsCompressor();
      // Deja pasar el golpe inicial y sujeta el cuerpo: pega sin que todo suene aplastado.
      compressor.threshold.value=-12;compressor.knee.value=10;compressor.ratio.value=4;compressor.attack.value=.006;compressor.release.value=.16;
      gate.connect(compressor);compressor.connect(master);master.connect(context.destination);master.gain.value=muted?0:volume;gate.gain.value=running?1:0;
      noiseBuffer=context.createBuffer(1,context.sampleRate*2,context.sampleRate);const data=noiseBuffer.getChannelData(0);
      for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;
      // A short synthetic room: decaying stereo noise gives shots and blasts a tail
      // instead of ending dry. Skipped where the context cannot convolve.
      if(context.createConvolver){try{
        const length=Math.floor(context.sampleRate*.82),impulse=context.createBuffer(2,length,context.sampleRate);
        for(let ch=0;ch<2;ch++){const d=impulse.getChannelData(ch);for(let i=0;i<length;i++){const t=i/length;d[i]=(Math.random()*2-1)*Math.pow(1-t,2.6)*(i<context.sampleRate*.012?t*80:1);}}
        const reverb=context.createConvolver(),wet=context.createGain(),tone=context.createBiquadFilter();reverb.buffer=impulse;wet.gain.value=.24;tone.type='lowpass';tone.frequency.value=3200;
        send=context.createGain();send.connect(reverb);reverb.connect(tone);tone.connect(wet);wet.connect(gate);
      }catch{send=null;}}
    }
    function target(param,value,time=.02){param.cancelScheduledValues(context.currentTime);param.setTargetAtTime(value,context.currentTime,time);}
    async function unlock(){
      try{if(!context){const Audio=root.AudioContext||root.webkitAudioContext;if(!Audio)return false;context=new Audio();}setup();
        // iOS deja el contexto en «interrupted» tras una llamada o al volver del segundo plano: también hay que reanudarlo.
        if(context.state!=='running')await context.resume?.();unlocked=context.state==='running';if(unlocked){music?.attach(context,noiseBuffer);loadBank();bed();}return unlocked;}catch{return false;}
    }
    function output(gain,pan,room=0,direct=false){const g=context.createGain(),p=context.createStereoPanner();g.gain.value=gain;p.pan.value=clamp(pan,-1,1);g.connect(p);p.connect(direct?compressor:gate);let s=null;if(room>0&&send){s=context.createGain();s.gain.value=room;p.connect(s);s.connect(send);}return{g,p,s};}
    // No two shots are identical: a little pitch and level drift keeps bursts alive.
    const drift=(value,amount=.06)=>value*(1+(Math.random()*2-1)*amount);
    function voice(out,{type='noise',freq=180,end=freq,cut=2000,q=.7,filter='lowpass',gain=.2,duration=.2,delay=0,attack=.003,vibrato=0,flutter=0}){
      const t=context.currentTime+delay,node=type==='noise'?context.createBufferSource():context.createOscillator(),f=context.createBiquadFilter(),env=context.createGain(),extra=[];
      if(type==='noise'){node.buffer=noiseBuffer;node.loop=true;}else{node.type=type;node.frequency.setValueAtTime(freq,t);node.frequency.exponentialRampToValueAtTime(Math.max(15,end),t+duration);}
      f.type=filter;f.frequency.value=cut;f.Q.value=q;node.connect(f);f.connect(env);env.connect(out);
      env.gain.setValueAtTime(0,t);env.gain.linearRampToValueAtTime(gain,t+attack);
      // Keep a short, audible body between the transient and the tail, even on phone speakers.
      const bodyTime=attack+(duration-attack)*.32;
      env.gain.exponentialRampToValueAtTime(Math.max(.0002,gain*.24),t+bodyTime);
      env.gain.exponentialRampToValueAtTime(.0001,t+duration);
      if(vibrato&&type!=='noise'){const lfo=context.createOscillator(),depth=context.createGain();lfo.frequency.value=7;depth.gain.value=vibrato;lfo.connect(depth);depth.connect(node.frequency);lfo.start(t);lfo.stop(t+duration);extra.push(lfo,depth);}
      if(flutter){const lfo=context.createOscillator(),depth=context.createGain();lfo.frequency.value=flutter;depth.gain.setValueAtTime(gain*.22,t);depth.gain.exponentialRampToValueAtTime(.0001,t+duration);lfo.connect(depth);depth.connect(env.gain);lfo.start(t);lfo.stop(t+duration);extra.push(lfo,depth);}
      const entry={node,stop(){try{node.stop();}catch{}for(const n of extra)try{n.stop?.();}catch{}}};voices.add(entry);
      node.onended=()=>{voices.delete(entry);node.disconnect();f.disconnect();env.disconnect();for(const n of extra)n.disconnect();};
      if(type==='noise')node.start(t,Math.random()*1.9);else node.start(t);
      node.stop(t+duration+.01);return duration+delay+.03;
    }
    function sampled(name,buffer,{gain,pan,far,delay,rate,direct}){
      // Seis voces iguales como mucho: la más antigua cede su sitio con un fundido corto.
      let group=sounding.get(name);if(!group)sounding.set(name,group=[]);
      if(group.length>=6)group[0].fade();
      const t=context.currentTime+delay,source=context.createBufferSource(),{g,p,s:roomSend}=output(clamp(gain,0,1.2),pan,direct||buffer.numberOfChannels>1?0:(space[name]||0)*(1+far),direct);
      source.buffer=buffer;source.playbackRate.value=drift(rate,.035);
      let muffle=null;
      if(far>.2){muffle=context.createBiquadFilter();muffle.type='lowpass';muffle.frequency.value=600+15000*(1-far)**2.2;source.connect(muffle);muffle.connect(g);}else source.connect(g);
      const entry={stop(){try{source.stop();}catch{}},fade(){const i=group.indexOf(entry);if(i>=0)group.splice(i,1);target(g.gain,0,.02);try{source.stop(context.currentTime+.1);}catch{}}};
      voices.add(entry);group.push(entry);
      source.onended=()=>{voices.delete(entry);const i=group.indexOf(entry);if(i>=0)group.splice(i,1);source.disconnect();muffle?.disconnect();g.disconnect();p.disconnect();roomSend?.disconnect();};
      source.start(t);return true;
    }
    // ui: sonido de interfaz (comprar en la tienda). Suena también con la partida en pausa, sin pasar por la compuerta del juego.
    // far: 0 junto al jugador, 1 al límite del oído; apaga los agudos como lo hace el aire. delay: segundos de espera.
    function play(name,{gain=1,pan=0,variant,ui=false,far=0,delay=0,rate=1}={}){
      if(!context||!unlocked||(!running&&!ui)||muted||!volume||gain<.015||!names.includes(name))return false;
      setup();if(name==='step')name=surface;
      const now=context.currentTime,minGap=name==='debris'||name==='casing'?.07:/^step/.test(name)?.065:.018;
      if(now-(limits.get(name)??-Infinity)<minGap||voices.size>(urgent.has(name)?144:90))return false;limits.set(name,now);
      const direct=ui&&!running,push=heavy[name];
      if(push&&!direct)music?.duck?.(push[0]*Math.min(1,gain*1.3),push[1]);
      if(shells.has(name)&&gain>.7&&far<.05&&bank?.has('casing'))play('casing',{gain:.5+Math.random()*.3,pan:pan-.18,delay:name==='shotgun'?.52:.24+Math.random()*.1});
      const buffer=bank?.take(name,variant);
      if(buffer)return sampled(name,buffer,{gain,pan,far,delay,rate,direct});
      if(stand[name])name=stand[name];
      variant=variant||0;
      const {g,p,s:roomSend}=output(clamp(gain,0,1),pan,direct?0:space[name]||0,direct);let length=0;
      const layer=o=>{length=Math.max(length,voice(g,o));};
      const tone=(freq,end,duration,gain=.2,type='sine',delay=0)=>layer({type,freq,end,duration,gain,delay,cut:4500});
      const noise=(duration,gain=.2,cut=2000,delay=0)=>layer({duration,gain,cut,delay});
      const crack=(gain=.6,duration=.014)=>layer({duration,gain,filter:'highpass',cut:5200,attack:.001});
      const body=(duration,gain,cut,q=.8,delay=0)=>layer({duration,gain,filter:'bandpass',cut,q,delay,attack:.002});
      // Blast: sharp front, chest-level drop, rolling rumble and scattered crackle.
      const boom=(size=1)=>{crack(.75,.02);tone(drift(96),22,.9*size,.78);tone(46,19,1.25*size,.5,'sine',.02);noise(.95*size,.62,drift(900,.15));body(.3*size,.4,drift(420,.2),.6,.03);for(let i=0;i<6;i++)noise(.045,.16,2400+Math.random()*3200,.14+Math.random()*.6*size);};
      if(['pistol','rifle','shotgun'].includes(name)){
        const heavy=name==='shotgun',rapid=name==='rifle',k=drift(1,.07);
        // Crack, bark, thump and tail are separate layers, as in a recorded shot.
        crack(heavy?.7:.6,rapid?.01:.014);body(heavy?.3:rapid?.1:.15,heavy?.62:.44,(heavy?880:rapid?2100:1500)*k);
        tone((heavy?128:rapid?205:168)*k,heavy?32:46,heavy?.27:.13,heavy?.58:.4);noise(heavy?.5:.22,heavy?.2:.12,heavy?1200:2600,.03);
        if(heavy){noise(.05,.15,2400,.34);noise(.06,.19,1500,.44);tone(240,120,.05,.07,'triangle',.44);}
        else tone(drift(2400,.2),drift(1500,.2),.03,.028,'triangle',.15+Math.random()*.09);
      }else if(name==='rocket'){crack(.4,.03);body(.7,.4,drift(1300,.1),.5);noise(.75,.34,1750);tone(drift(150),38,.55,.42);layer({type:'sawtooth',freq:620,end:210,duration:.6,gain:.07,cut:1800});}
      else if(name==='thunder'){crack(.35,.05);tone(drift(72,.12),26,2.3,.5);noise(2.6,.5,drift(520,.2));for(let i=0;i<4;i++)noise(.5,.22,380+Math.random()*300,.35+i*.42+Math.random()*.2);}
      else if(name==='distant'){tone(drift(58,.15),28,.9,.3);noise(1.2,.22,drift(300,.2));noise(.4,.1,180,.5);}
      else if(name==='explosion')boom(1.25);
      else if(name==='steelTear'){
        layer({type:'sawtooth',freq:224,end:69,duration:.79,cut:950,filter:'bandpass',q:1.3,gain:.24,flutter:18});
        body(.37,.42,640,.9,.07);tone(480,148,.52,.12,'triangle',.12);
      }else if(name==='trainWhistle'){
        // Acorde de silbato con aire: dos pitidos, el segundo largo.
        for(const [at,span]of [[0,.34],[.46,1.15]]){for(const hz of [370,440,554,622])tone(drift(hz,.006),hz*.985,span,.075,'triangle',at);noise(span,.05,2300,at);}
      }else if(name==='railBrake'){
        for(const hz of [2140,2690,3180])tone(drift(hz,.02),hz*.72,1.05,.032,'sawtooth');noise(1.1,.1,3600);body(.9,.2,310,.7);
      }else if(name==='anvil'){
        for(const [hz,gain]of [[1180,.16],[1770,.1],[2660,.06]])tone(drift(hz,.03),hz*.99,.42,gain,'sine');noise(.04,.16,5200);body(.08,.3,420,.8);
      }else if(name==='laser'){
        tone(drift(1900,.05),260,.15,.2,'sawtooth');tone(drift(980,.05),150,.2,.16,'triangle');layer({duration:.1,gain:.12,filter:'highpass',cut:4200,attack:.001});
      }else if(name==='minigun'){
        crack(.4,.008);body(.06,.4,drift(1700,.1),1);tone(drift(188),52,.09,.36);noise(.1,.09,3000,.015);
      }else if(name==='reload'){
        noise(.05,.2,3200);tone(310,170,.05,.1,'triangle');noise(.05,.26,2300,.24);tone(520,240,.06,.12,'triangle',.24);noise(.07,.22,1500,.46);tone(190,95,.07,.16,'triangle',.47);
      }else if(name==='shipHorn'){
        for(const hz of [87,130,174])tone(drift(hz,.008),hz*.985,1.9,.12,'sawtooth');noise(1.9,.07,620);
      }else if(name==='leviathan'){
        // Casco que gime bajo el agua y ruge al salir.
        layer({type:'sawtooth',freq:58,end:33,duration:2.1,gain:.3,cut:760,vibrato:6,flutter:17,attack:.12});layer({type:'triangle',freq:172,end:88,duration:1.8,gain:.14,cut:1500,vibrato:9,attack:.1});body(1.6,.42,420,.7);tone(41,24,2.2,.4,'sine',.05);
      }else if(name==='titanBlast'){
        boom(1.45);body(.68,.66,530,.65);tone(174,64,.51,.47,'triangle',.015);
        body(.64,.32,730,.8,.22);tone(116,39,.83,.35,'sine',.28);
        for(const [delay,hz] of [[.39,840],[.58,630],[.85,1150]])tone(hz,hz*.64,.18,.1,'triangle',delay);
      }else if(name==='coverHit'||name==='coverBreak'){
        body(.09,.48,1250,1.1);tone(440,135,.105,.16,'triangle');
        if(name==='coverBreak'){body(.19,.35,695,.8,.035);noise(.11,.25,3400,.09);body(.15,.27,470,.6,.29);}
      }
      else if(name==='orbital'){tone(90,680,.44,.22,'sawtooth');tone(45,30,1.85,.5,'sine',.43);noise(1.7,.45,2800,.45);tone(960,170,1.5,.09,'triangle',.45);}
      else if(name==='fistSwing')body(.095,.23,drift(1150,.17),1.05);
      else if(name==='punch'){body(.052,.5,drift(650,.12),.8);tone(drift(140),54,.085,.34);noise(.019,.12,1800);}
      else if(name==='knife'||name==='axe'||name==='claw'||name==='kick'){
        // A swing is air moving: a band of noise that sweeps, then the hit.
        layer({duration:name==='axe'?.26:.15,gain:.24,filter:'bandpass',cut:drift(name==='knife'?4400:name==='axe'?1500:2300,.15),q:1.6,attack:.03});noise(name==='axe'?.3:.16,.12,name==='knife'?4800:2100);
        if(name==='kick'){tone(drift(95),38,.16,.36);body(.07,.3,drift(520,.2),.7,.02);}if(name==='axe'){tone(drift(120),45,.12,.22,'sine',.12);body(.05,.22,900,.8,.12);}
        if(name==='claw'){noise(.16,.16,3200,.045);noise(.15,.12,4000,.09);}
      }else if(name==='bow'||name==='crossbow'){tone(name==='bow'?280:450,90,.12,.2,'triangle');noise(.12,.12,3800);if(name==='crossbow')noise(.04,.2,1700);}
      else if(name==='grenade'){noise(.06,.1,6200);tone(1800,1100,.055,.1,'triangle');noise(.16,.08,1800,.1);}
      else if(name==='debris'){for(let i=0;i<4;i++){noise(.065,.13,1800+i*700,i*.04);tone(760+i*430,200,.04,.04,'triangle',i*.04);}}
      else if(['whiteRoar','blackRoar','zombieRoar','wolfHurt','wolfDeath'].includes(name)){
        const deep=name==='blackRoar'||name==='zombieRoar',death=name==='wolfDeath',short=name==='wolfHurt',freq=name==='zombieRoar'?42:deep?64:105,duration=short?.28:death?1.2:name==='zombieRoar'?1.7:1.35;
        layer({type:'sawtooth',freq,end:death?28:freq*.65,duration,gain:.25,cut:deep?550:1100,vibrato:8,flutter:24,attack:.06});
        layer({type:'triangle',freq:freq*1.51,end:freq*.8,duration,gain:.16,cut:1800,vibrato:11,attack:.05});noise(duration,.25,deep?500:1250);
      }else if(name==='scream'){
        const pitch=390+variant*85;
        layer({type:'sawtooth',freq:pitch,end:pitch*.72,duration:.7,gain:.19,filter:'bandpass',cut:1300+variant*170,q:1.1,vibrato:28,attack:.06});
        layer({type:'triangle',freq:pitch*1.02,end:pitch*.85,duration:.82,gain:.08,cut:2300,vibrato:21,attack:.07});noise(.3,.035,3000);
      }else if(name==='carHorn'){tone(392,388,.27,.15,'sawtooth');tone(494,490,.29,.12,'triangle',.012);body(.055,.075,960,.8);}
      else if(name==='brake'){layer({duration:.55,gain:.27,filter:'bandpass',cut:drift(1710,.1),q:2.4,attack:.05});layer({type:'triangle',freq:1010,end:410,duration:.43,gain:.13,vibrato:23,cut:2700,attack:.04});}
      else if(name==='door'){noise(.18,.16,1600);tone(130,55,.16,.2);noise(.055,.2,2700,.17);}
      else if(name==='pickup'||name==='heal'){const heal=name==='heal',notes=heal?[392,494,587]:[659,880,1175];for(const [i,hz] of notes.entries())tone(hz,hz*(heal?1.025:1),heal?.28:.17,.13,heal?'sine':'triangle',i*(heal?.11:.066));}
      else if(name==='star'){for(const [i,hz] of [988,1319,1568,2093].entries())tone(hz,hz*1.005,.2+.05*i,.12,'triangle',i*.055);noise(.18,.03,6800,.05);}
      // Radio: clic de portadora, soplido y dos tonos cortos. Megafonía: acople grave y golpe de altavoz.
      else if(name==='radio'){crack(.12,.012);noise(.16,.09,2600);body(.2,.14,1500,2.2,.02);tone(1180,1180,.06,.05,'square',.07);tone(1480,1480,.07,.05,'square',.15);noise(.05,.07,3400,.24);}
      else if(name==='megaphone'){body(.09,.3,520,1.1);layer({type:'sawtooth',freq:610,end:880,duration:.34,gain:.07,filter:'bandpass',cut:1250,q:3,delay:.05,attack:.05});noise(.3,.06,1500,.05);tone(740,740,.16,.07,'square',.36);tone(588,588,.22,.07,'square',.52);}
      else if(name==='cryo'){noise(.7,.2,6500);for(let i=0;i<4;i++)tone(1400+i*280,2600,.22,.065,'sine',i*.06);}
      else if(name==='plasma'){tone(620,95,.32,.18,'sawtooth');noise(.16,.09,850);}
      else if(name==='wave'){tone(360,32,.7,.4);noise(.5,.25,1100);}
      else if(name==='drone'){tone(210,650,.6,.11,'triangle');tone(840,1100,.12,.08,'sine',.2);}
      else if(name==='turret'){noise(.2,.15,2700);tone(170,70,.15,.13);tone(600,900,.2,.08,'square',.1);}
      else if(name==='shield'){tone(1600,280,.28,.16,'sine');noise(.17,.13,4600);}
      else if(name==='hurt'){tone(drift(132),58,.2,.24,'triangle');body(.09,.3,drift(620,.2),.7);layer({type:'sawtooth',freq:drift(175,.1),end:92,duration:.2,gain:.07,filter:'bandpass',cut:760,q:2,attack:.02,delay:.02});}
      else if(name==='jump'){noise(.13,.09,1800);tone(130,260,.11,.045,'triangle');}
      else if(name==='bat'){tone(1700,3100,.09,.075,'sine');tone(2800,900,.14,.06,'sine',.10);noise(.12,.035,2800);}
      else if(name==='splash'){body(.18,.24,1100,.8);noise(.33,.17,2350,.018);for(let i=0;i<3;i++)tone(260+i*95,450+i*110,.09,.06,'sine',.075*i);}
      else if(name==='land'){tone(drift(88),33,.18,.26);body(.1,.24,drift(480,.2),.6);noise(.16,.14,950);noise(.05,.07,2600,.06);}
      else if(name==='step'||name==='grip'){body(.05,.11,drift(name==='step'?760:1500,.25),.9);noise(.06,.06,drift(name==='step'?1500:2200,.2));tone(drift(102,.12),52,.07,.08);}
      // Each effect owns its output bus; release it after its final layer ends.
      const timer=context.createBufferSource();timer.buffer=context.createBuffer(1,1,context.sampleRate);timer.connect(g);timer.onended=()=>{timer.disconnect();g.disconnect();p.disconnect();roomSend?.disconnect();};timer.start(now+length);
      return true;
    }
    // Bucle grabado: motor, llama, tiempo o el fondo de un lugar.
    const levels={jeep:1.6,helicopter:1.6,jetpack:1.5,flame:1.2,beam:1,wind:3,rain:3,train:1.3};
    const pace={jeep:.8,helicopter:.6,jetpack:.35,train:.7};
    function recordedLoop(name,buffer){
      const {g,p}=output(0,0),source=context.createBufferSource();source.buffer=buffer;source.loop=true;source.connect(g);source.start(0,Math.random()*buffer.duration*.9);
      const item={g,p,nodes:[source],osc:source,source,recorded:true};loops.set(name,item);return item;
    }
    // El lugar suena siempre por debajo de la acción.
    function bed(){if(place?.[1]&&running)loop('@'+place[1],place[2]);}
    function stopLoop(name){const item=loops.get(name);if(!item)return;target(item.g.gain,0,.015);for(const n of item.nodes)try{n.stop?.(context.currentTime+.08);}catch{}item.osc.onended=()=>{for(const n of item.nodes)n.disconnect();item.g.disconnect();item.p.disconnect();};loops.delete(name);}
    function loop(name,gain=0,pan=0,speed=1){
      if(!context||!unlocked||!running||muted||!volume||gain<.01){stopLoop(name);return;}
      setup();let item=loops.get(name);
      if(bank&&!item?.recorded){
        const own=name[0]==='@',buffer=bank.loop(own?name.slice(1):name);
        if(buffer){if(item)stopLoop(name);item=recordedLoop(name,buffer);}
        else if(own){root.setTimeout?.(()=>{if(running)bed();},700);return;}
      }
      if(item?.recorded){
        target(item.g.gain,clamp(gain*(levels[name]||1.5),0,1.4),name[0]==='@'?.8:.05);target(item.p.pan,clamp(pan,-1,1));
        if(pace[name])target(item.source.playbackRate,clamp(Math.pow(Math.max(.2,speed),pace[name]),.45,2.2),.12);
        return;
      }
      if(name[0]==='@')return;
      if(!item){
        const {g,p}=output(0,pan),nodes=[],source=context.createBufferSource(),filter=context.createBiquadFilter(),bed=context.createGain();source.buffer=noiseBuffer;source.loop=true;filter.type='lowpass';filter.frequency.value={jeep:620,helicopter:850,jetpack:2600,flame:1700,beam:2000,wind:420,rain:6200,train:380}[name]||900;bed.gain.value=name==='rain'?.2:name==='wind'?.26:.12;source.connect(filter);filter.connect(bed);bed.connect(g);source.start();nodes.push(source,filter,bed);
        const osc=context.createOscillator(),body=context.createGain(),pulse=context.createOscillator(),depth=context.createGain();osc.type=name==='jeep'?'sawtooth':'triangle';osc.frequency.value=name==='jeep'?47:name==='helicopter'?36:65;const weather=name==='wind'||name==='rain';body.gain.value=weather?0:name==='jeep'?.13:.08;pulse.frequency.value=name==='helicopter'?14:name==='jeep'?22:name==='wind'?.23:name==='train'?3.1:9;depth.gain.value=weather?0:.055;
        // Weather breathes: a slow gust opens and closes the noise bed.
        if(name==='helicopter'){const rotor=context.createGain();rotor.gain.value=.08;pulse.connect(rotor);rotor.connect(bed.gain);nodes.push(rotor);}
        // El traqueteo de las juntas: un golpe sordo por par de ruedas.
        if(name==='train'){pulse.type='sawtooth';const clack=context.createGain();clack.gain.value=.11;pulse.connect(clack);clack.connect(bed.gain);nodes.push(clack);}
        if(name==='wind'){const gust=context.createGain();gust.gain.value=170;pulse.connect(gust);gust.connect(filter.frequency);nodes.push(gust);}pulse.connect(depth);depth.connect(body.gain);osc.connect(body);body.connect(g);osc.start();pulse.start();nodes.push(osc,body,pulse,depth);
        item={g,p,nodes,osc,pulse,filter};loops.set(name,item);
      }
      if(name==='jeep'||name==='helicopter'){
        const engine=name==='jeep';target(item.pulse.frequency,(engine?22:14)*speed,.12);
        target(item.filter.frequency,(engine?620:850)*Math.sqrt(speed),.12);
      }
      if(name==='train')target(item.pulse.frequency,3.1*speed,.2);
      target(item.g.gain,clamp(gain,0,1));target(item.p.pan,clamp(pan,-1,1));target(item.osc.frequency,(name==='jeep'?47:name==='helicopter'?36:65)*speed,.08);
    }
    // `score`: si la música sigue aunque los efectos paren (un menú abierto en plena misión).
    function setRunning(value,{score=value}={}){music?.setRunning(!!score);music?.setSoft?.(!!score&&!value);if(running===value)return;running=value;if(gate)target(gate.gain,value?1:0,.01);if(!value){for(const name of [...loops.keys()])stopLoop(name);for(const v of [...voices])v.stop();}else bed();}
    function rest(){setRunning(false,{score:!!music?.status().running});}
    function setVolume(value){volume=clamp(Number(value)||0,0,1);if(master)target(master.gain,muted?0:volume);save();}
    function setMuted(value){muted=!!value;music?.setMuted(muted);if(master)target(master.gain,muted?0:volume);if(muted)for(const name of [...loops.keys()])stopLoop(name);save();}
    function status(){return{unlocked,muted,volume,running,voices:voices.size,loops:loops.size,supported:!!(context||root.AudioContext||root.webkitAudioContext)};}
    if(context){setup();music?.attach(context,noiseBuffer);loadBank();}
    const instance={unlock,play,loop,setSurface(value){surface=value||place?.[0]||'step';},setRunning,rest,setVolume,setMuted,status,music};
    // Los módulos comunes (impactos, menús, rótulos) hablan con el sonido de la página en curso.
    if(root.ArcadeAudio)root.ArcadeAudio.current=instance;
    return instance;
  }
  const api={create,names};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ArcadeAudio=api;
})(typeof window!=='undefined'?window:globalThis);

