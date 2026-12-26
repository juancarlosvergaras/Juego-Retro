(function(root){
  'use strict';
  // Peso de los golpes, común a todas las misiones: cada impacto y cada baja que detecta combat-hud.js
  // suena según de qué está hecho el enemigo, salta en chispas o esquirlas y, si es una baja, detiene el
  // juego un instante. Tampoco interviene en las reglas.
  const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
  const setting=(id,fallback)=>root.ArcadeBalance?.get?.(id)??fallback;
  const sound=(name,options)=>root.ArcadeAudio?.current?.play(name,options)||false;

  // ── Materia: decide la voz y las chispas ──
  const RULES=[
    ['bat',/^bat$|murci/i],
    ['stone',/mallgiant|coloso$|piedra/i],
    ['undead',/zomb|zombi|infected|king|rey |heraldo|mausoleo|obrero|electrico/i],
    ['alien',/alien|sovereign|soberano|capitan$|leviat/i],
    ['sea',/shark|squid|tibur|calamar/i],
    ['beast',/wolf|lobo|capataz$|lizard|quimera|coloso/i],
    ['metal',/turret|drone|dron|sentinel|centinela|robot|mecha|tank|tanque|jeep|bike|sidecar|sedan|guncar|truck|tanker|patrol|gunboat|patrullera|insignia|titan|titán|devorador|c[ée]nit|sub$|cityboss|boss$|convoy|site|battery|relay|fighter$/i]
  ];
  function matter(unit={},name='',boss=false){
    if(unit.matter)return unit.matter;
    const kind=String(unit.kind||''),type=String(unit.type||'');
    // Un capataz de la calle es una persona; El Capataz de la obra, un lobo.
    if(!boss&&kind==='foreman')return'human';
    for(const word of boss?[name,kind,type]:[kind,type])if(word)for(const [id,test]of RULES)if(test.test(word))return id;
    return'human';
  }
  // [golpe, ganancia, voz al recibirlo, ganancia, voz al caer, ganancia]
  const VOICES={
    human:['fleshHit',.42,'enemyHurt',.4,'enemyDeath',.6],
    undead:['fleshHit',.45,'zombieHurt',.42,'zombieHurt',.7],
    alien:['fleshHit',.4,'alienHurt',.42,'alienHurt',.7],
    // Los animales del mar no gritan: el golpe y un remolino de agua.
    sea:['fleshHit',.3,'splash',.12,'splash',.3],
    beast:['fleshHit',.45,'wolfHurt',.42,'wolfDeath',.6],
    metal:['armorImpact',.36,'robotHurt',.22,'robotHurt',.6],
    stone:['coverHit',.5,'coverBreak',.3,'coverBreak',.7],
    bat:['fleshHit',.28,'bat',.3,'bat',.5]
  };
  const CHIPS={
    human:['#fff1cf','#f0b981','#b5493c','#7d2a28'],undead:['#d9f0a6','#8fb04e','#5d6f3a','#6d2f33'],
    alien:['#e4ffd2','#8df0b0','#3fb59a','#5a3f8c'],sea:['#e4fbff','#8fd6e4','#3f7f96','#6d2f3f'],beast:['#fff1cf','#d8b48c','#9c4a3a','#5b3a2e'],
    metal:['#fffbe0','#ffd35c','#ff8f2e','#9aa6b4'],stone:['#efe6d2','#b3a88f','#7f7565','#554d43'],bat:['#e9d9f2','#8c6ba0','#4b3659','#7d2a28']
  };

  // Humo de cada materia: sombra, cuerpo y luz.
  const SMOKE={human:['#4a3a34','#8a6d5b','#cfb295'],undead:['#2f3a26','#5d7040','#a9bd72'],alien:['#2a3452','#3f7f86','#93dcc0'],sea:['#17384a','#4a8499','#bfe9f2'],beast:['#43352f','#84695a','#c9b29c'],metal:['#2b2e36','#5f6470','#b9b2a4'],stone:['#4b463e','#8d8474','#d2c8b4'],bat:['#2f2638','#5b4869','#9d86ad']};
  const LAYERS=[[0,0,.06,1.08,1],[1,-.08,-.1,.84,.92],[2,-.24,-.34,.44,.62]];
  // Mancha redonda de píxeles; cada tamaño y color se pinta una vez y después solo se estampa.
  const blobs=new Map();
  function blob(c,x,y,r,color){
    const R=Math.max(1,Math.round(r)),key=color+R;let art=blobs.get(key);
    if(!art){
      art=root.document.createElement('canvas');art.width=art.height=R*2+1;const g=art.getContext('2d');g.fillStyle=color;
      for(let j=-R;j<=R;j++){const w=Math.round(Math.sqrt(Math.max(0,R*R+R*.6-j*j)));if(w)g.fillRect(R-w,R+j,w*2,1);}
      blobs.set(key,art);
    }
    c.drawImage(art,Math.round(x)-R,Math.round(y)-R);
  }
  // Punta afilada de un destello.
  function ray(c,x,y,angle,length,width,color,core){
    const ux=Math.cos(angle),uy=Math.sin(angle);
    for(let i=0;i<length;i++){const w=Math.max(1,Math.round(width*(1-i/length)));c.fillStyle=core&&i<length*.6?core:color;c.fillRect(Math.round(x+ux*i-w/2),Math.round(y+uy*i-w/2),w,w);}
  }
  const glows=new Map();
  function glow(color){
    let art=glows.get(color);if(art)return art;
    art=root.document.createElement('canvas');art.width=art.height=64;const g=art.getContext('2d'),fill=g.createRadialGradient(32,32,1,32,32,31);
    fill.addColorStop(0,color);fill.addColorStop(.35,color+'88');fill.addColorStop(1,color+'00');g.fillStyle=fill;g.fillRect(0,0,64,64);glows.set(color,art);return art;
  }

  function create(){
    let bursts=[],pulse=0,health=null,stopped=-9,combo=0,comboAge=9;const spoke=new WeakMap();let clock=0;
    // Lejos del cazador suena más bajo y más sordo; a los lados, en su lado.
    function place(event,player){
      const dx=event.x-(player?.x??event.x),dy=event.y-(player?.y??event.y),d=Math.hypot(dx,dy*1.1);
      return{gain:clamp(1.08-d/1100,.32),pan:clamp(dx/480,-.8,.8),far:clamp(d/1500,0,.7)};
    }
    function hit(event,state){
      const strength=setting('hud.impact',1),id=state.matter||matter(event.unit.source?{...event.unit.source,...event.unit}:event.unit,event.name,event.boss),v=VOICES[id],at=place(event,state.player),kill=event.type==='kill',big=event.boss||(event.unit.maxHp||0)>=30;
      sound(v[0],{gain:v[1]*at.gain,pan:at.pan,far:at.far});
      if(id==='metal'&&Math.random()<.22)sound('ricochet',{gain:.3*at.gain,pan:at.pan,far:at.far,delay:.03});
      if(kill){
        combo=comboAge<3.2?combo+1:1;comboAge=0;
        sound(v[4],{gain:v[5]*at.gain,pan:at.pan,far:at.far,rate:big?.82:1});sound('killMark',{gain:.34});
        // Racha: el mismo acento, cada vez más agudo.
        if(combo>=3)sound('critical',{gain:.22,rate:Math.min(1.5,.94+combo*.05),delay:.05});
      }else{
        sound('hitMark',{gain:.16});
        const last=spoke.get(event.unit)??-9;if(clock-last>(event.boss?.9:.45)){spoke.set(event.unit,clock);sound(v[2],{gain:v[3]*at.gain,pan:at.pan,far:at.far,rate:big?.84:1});}
      }
      // Lo que cae fuera de cuadro se oye a lo lejos, pero no sacude la pantalla.
      if(!strength||Math.abs(event.x-(state.player?.x??event.x))>820)return;
      // Micropausa y temblor: solo en bajas y golpes fuertes, y nunca encadenados.
      const stage=api.stage?.state,heavy=event.amount>=4;
      if(stage&&(kill||heavy)&&clock-stopped>.3){stopped=clock;if(kill)stage.freeze=Math.max(stage.freeze,(big?.075:.034)*strength);stage.shake=Math.max(stage.shake,(big?.24:heavy?.12:.07)*strength);}
      if(!state.ownFx){
        const count=Math.round((kill?18:7+Math.min(6,event.amount))*Math.min(1.5,strength)),side=Math.sign(event.x-(state.player?.x??event.x))||1,bits=[];
        for(let i=0;i<count;i++){const a=-Math.PI/2+side*(.35+Math.random()*1.1)*(Math.random()<.24?-1:1),speed=(kill?90:70)+Math.random()*(kill?230:160);bits.push({x:0,y:0,vx:Math.cos(a)*speed,vy:Math.sin(a)*speed-(kill?50:20),size:Math.random()<.35?4:Math.random()<.5?3:2,spin:7+Math.random()*16,shade:1+Math.floor(Math.random()*2),life:.3+Math.random()*.4});}
        const puffs=[],n=kill?big?9:6:2,wide=big?26:15;for(let i=0;i<n;i++){const a=i/n*Math.PI*2+Math.random();puffs.push({dx:Math.cos(a)*wide*(.5+Math.random()*.6)*(kill?1:.4)+side*5,dy:Math.sin(a)*wide*.6-(kill?4:2),size:(kill?big?13:8.5:4.5)*(.7+Math.random()*.5),delay:.03+Math.random()*.07,life:(kill?.5:.3)+Math.random()*.22});}
        bursts.push({x:event.x,y:event.y+(kill?6:10),id,kill,big,age:0,turn:Math.random()*.5-.25,life:kill?.85:.6,bits,puffs});if(bursts.length>14)bursts.shift();
      }
    }
    function update(dt,state){
      clock+=dt;comboAge+=dt;
      for(const b of bursts){b.age+=dt;for(const q of b.bits){q.vy+=620*dt;q.x+=q.vx*dt;q.y+=q.vy*dt;q.vx*=1-1.6*dt;}}
      bursts=bursts.filter(b=>b.age<b.life);
      // Con poca vida se oye el corazón: más rápido cuanto menos queda.
      const e=state.encounter,ratio=e?.maxHp?e.hp/e.maxHp:1;
      if(ratio>0&&ratio<=.34&&!e.dead){pulse-=dt;if(pulse<=0){pulse=.5+ratio*1.5;sound('heartbeat',{gain:.5-ratio*.4});}}else pulse=0;
      if(health!==null&&health>0&&e?.hp<=0){sound('enemyDeath',{gain:.6,rate:.86});sound('distant',{gain:.6,delay:.12});}
      health=e?.hp??null;
    }
    // toScreen(x,y) → [x,y] en píxeles del lienzo.
    function draw(c,toScreen){
      if(!bursts.length||!setting('hud.impact',1))return;
      c.save();c.imageSmoothingEnabled=false;
      for(const b of bursts){
        const [x,y]=toScreen(b.x,b.y),shades=CHIPS[b.id],smoke=SMOKE[b.id],X=Math.round(x),Y=Math.round(y),reach=b.kill?b.big?44:27:15;
        // Humo o polvo con volumen: sombra, cuerpo y luz arriba a la izquierda.
        // Primero todas las sombras, después los cuerpos y al final las luces: una sola nube, no una suma de bolas.
        for(const [layer,ox,oy,k,until]of LAYERS)for(const q of b.puffs){
          const t=(b.age-q.delay)/q.life;if(t<=0||t>=until)continue;const grow=1-Math.pow(1-t,2.4),r=q.size*(.35+.65*grow)*(t>.6?1.6-t:1);
          c.globalAlpha=Math.min(1,(until-t)*(layer?2.4:3));blob(c,X+q.dx*grow+r*ox,Y+q.dy*grow-t*t*11+r*oy,r*k,smoke[layer]);
        }
        // Resplandor y destello en estrella de ocho puntas: los primeros cuadros del golpe.
        if(b.age<.15){
          const u=b.age/.15,size=reach*(2.5+u);c.save();c.globalCompositeOperation='lighter';c.globalAlpha=(1-u)*.75;c.drawImage(glow(shades[1]),X-size,Y-size,size*2,size*2);c.restore();
          if(b.age<.1){const k=1-b.age/.14;c.globalAlpha=1;for(let i=0;i<8;i++)ray(c,X,Y,i*Math.PI/4+b.turn,reach*k*(i%2?.55:1),(b.kill?5:3)*k,shades[1],i%2?null:'#ffffff');blob(c,X,Y,reach*.24*k,'#ffffff');}
        }
        for(const q of b.bits){
          const left=1-b.age/q.life;if(left<=0)continue;c.globalAlpha=Math.min(1,left*2.6);const px=X+q.x,py=Y+q.y,tone=shades[left>.8?0:q.shade];
          // El metal deja una estela al rojo; lo demás son esquirlas que giran, con su cara en sombra.
          if(b.id==='metal'&&q.size<4){const l=Math.hypot(q.vx,q.vy)||1,n=Math.min(7,2+l/45);for(let i=n;i>=0;i--){c.fillStyle=i<1?'#fffbe0':i<n*.45?'#ffd35c':'#e0641f';c.fillRect(Math.round(px-q.vx/l*i*1.5),Math.round(py-q.vy/l*i*1.5),i<2?2:1,i<2?2:1);}}
          else{const flat=Math.abs(Math.sin(b.age*q.spin)),w=Math.max(1,Math.round(q.size*(.45+.55*flat))),h=Math.max(1,Math.round(q.size*(1.15-.5*flat)));c.fillStyle=shades[3];c.fillRect(Math.round(px),Math.round(py)+1,w,h);c.fillStyle=tone;c.fillRect(Math.round(px),Math.round(py),w,Math.max(1,h-1));}
        }
      }
      c.restore();
    }
    return{hit,update,draw,reset(){bursts=[];pulse=0;health=null;combo=0;comboAge=9;},get bursts(){return bursts.length;}};
  }
  // Acento sonoro de los rótulos grandes (boss-presentation.js).
  function cue(kind,title='',kicker=''){
    if(kind==='title')return /RECOMPENSA|ARSENAL|LLAVE/i.test(kicker+' '+title)?sound('missionDone',{gain:.55}):sound('missionStart',{gain:.55});
    if(kind==='intro')return sound('bossAlarm',{gain:.6});
    if(kind==='phase')return sound('bossAlarm',{gain:.38,rate:1.16});
    if(kind==='defeat')return sound('critical',{gain:.7,rate:.8});
    return false;
  }
  const api={create,matter,cue,VOICES,CHIPS,stage:null};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ArcadeCombatFeel=api;
})(typeof window!=='undefined'?window:globalThis);
