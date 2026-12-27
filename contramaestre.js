(function(root){
  'use strict';
  // El Contramaestre (misión 09). Camina, se coloca y encadena seis faenas; con media vida las dobla y
  // abre las válvulas. Todo golpe se anuncia con su propia postura y, si algo va a caer, con la franja de la cubierta.
  // Reglas puras: el daño, los premios y las plataformas los pone oil-rig.js.
  const tune=(id,fallback=1)=>root.ArcadeBalance?.get?.(id)??fallback,clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
  const ROOF=296,LEFT=54,RIGHT=675,HP=190,VENT=112,STEAM=118;
  const steps={barrel:{label:'Barril rodante',wind:.68,act:.42},wrench:{label:'Llave búmeran',wind:.62,act:.46},
    // La embestida ya no se queda a medias: cruza la cubierta entera hasta estrellarse contra la baranda.
    rush:{label:'Embestida',wind:.82,act:2.6},stomp:{label:'Salto sísmico',wind:.62,act:.72},crane:{label:'Gancho de grúa',wind:.86,act:.6},
    spill:{label:'Lluvia de bidones',wind:.9,act:.8},
    // Solo con media vida: abre tres válvulas de la cubierta y hay que ponerse entre los chorros.
    steam:{label:'Válvulas de vapor',wind:1.1,act:1}};
  const names=['barrel','wrench','rush','stomp','crane','spill'],TEACH=['barrel','wrench','rush','stomp','crane','spill'];
  const RUSH=400,REST=.26,HURRY=.1,DIZZY=1.05,FALL=560;
  const wind=(b,move=b.move)=>steps[move].wind*(b.rage?.8:1);
  function fresh(face=-1){return{face,move:null,age:0,rest:1,available:[],count:0,combo:0,stride:0,vx:0,dizzy:0};}
  function deal(b,seed){
    const list=names.map((k,i)=>[k,Math.sin((seed+i*31)*12.9898)*43758.5453%1]).sort((x,y)=>x[1]-y[1]).map(v=>v[0]);
    if(list[0]===b.last)list.push(list.shift());return list;
  }
  function pick(b,p,time){
    if(b.rage&&!b.vented){b.vented=true;return'steam';}
    // A quien se cuelga en el aire lo baja el gancho.
    if(p.y<ROOF-44&&b.last!=='crane')return'crane';
    b.turn=(b.turn||0)+1;
    if(b.turn<=TEACH.length)return TEACH[b.turn-1];
    if(!b.available.length){b.available=deal(b,Math.floor(time*60)+b.turn*7);if(b.rage)b.available.splice(3,0,'steam');}
    return b.available.shift();
  }
  function start(r,s,attack){
    const b=r.boss,p=r.p,dx=p.x-b.x;
    Object.assign(b,{move:attack,last:attack,age:0,fired:false,sent:0,face:dx<0?-1:1,targetX:clamp(p.x,LEFT,RIGHT),count:(b.count||0)+1,vx:0});
    // Los tres chorros salen alrededor de donde está el cazador, siempre con paso entre ellos.
    if(attack==='steam')b.vents=[-1,0,1].map(k=>clamp(p.x,34+VENT,695-VENT)+k*VENT);
    // Los bidones caen en fila con un hueco fijo: uno siempre sobre el cazador.
    if(attack==='spill')b.marks=[-3,-2,-1,0,1,2,3].map(k=>p.x+k*104).filter(x=>x>40&&x<690);
    if(attack==='stomp')b.targetX=clamp(b.x+clamp(dx,-300,300),LEFT,RIGHT);
    s.events.push({type:'foremanTell',attack});
  }
  function update(s,r,dt,{hurt,hazard,effects}){
    const b=r.boss,p=r.p;
    if(b.frozen>0){b.frozen=Math.max(0,b.frozen-dt);return;}
    if(!b.move&&p.cloak>0)return;
    if(b.dizzy>0){b.dizzy-=dt;b.vx=0;return;}
    if(!b.move){
      b.rest-=dt;
      // Entre faena y faena no se queda quieto: busca la distancia desde la que mejor pega.
      const side=b.x>=p.x?1:-1,goal=clamp(p.x+side*185,LEFT,RIGHT),dx=goal-b.x,speed=(b.rage?165:120)*tune('bosses.speed');
      const step=Math.sign(dx)*Math.min(Math.abs(dx),speed*dt);b.x+=step;b.vx=Math.abs(step)>.05?step/dt:0;b.stride=(b.stride||0)+Math.abs(step);b.face=p.x<b.x?-1:1;
      if(b.rest<=0)start(r,s,pick(b,p,s.t));return;
    }
    const cfg=steps[b.move],lead=wind(b),prev=b.age;b.age+=dt;
    if(b.age<lead){
      if(b.move==='crane'&&b.age<lead*.5)b.targetX=clamp(p.x,30,700);
      if(b.move==='stomp'&&b.age<lead*.45)b.targetX=clamp(b.x+clamp(p.x-b.x,-300,300),LEFT,RIGHT);
      if(b.move==='rush'){b.x=clamp(b.x-b.face*26*dt,LEFT,RIGHT);if(Math.floor(b.age*9)!==Math.floor(prev*9))effects(r,b.x-b.face*16,ROOF-2,'#c9b08a',3);}
      return;
    }
    const at=b.age-lead,t=clamp(at/cfg.act,0,1),hand=b.x+b.face*32;
    if(!b.fired){b.fired=true;b.fromX=b.x;s.events.push({type:'foremanStrike',attack:b.move});}
    const send=(n,gap)=>b.sent<n&&at>=b.sent*gap&&(b.sent++,true);
    if(b.move==='barrel'){if(send(b.rage?2:1,.26))hazard(r,'barrel',hand,ROOF-45,b.face*(b.sent>1?205:155),b.sent>1?-150:-42,b.rage?3:4.6,{bounces:b.rage?0:1});}
    else if(b.move==='wrench'){if(send(b.rage?2:1,.02))hazard(r,'wrench',b.x+(b.sent>1?-1:1)*b.face*32,ROOF-49,0,0,2.7,{startX:b.x+(b.sent>1?-1:1)*b.face*32,sign:(b.sent>1?-1:1)*b.face,span:2.6});}
    else if(b.move==='crane'){if(send(b.rage?2:1,.36))hazard(r,'hook',b.sent>1?clamp(p.x,30,700):b.targetX,ROOF-210,0,395,1.7+(b.sent>1?.36:0),b.sent>1?{delay:.36}:{});}
    else if(b.move==='steam'){if(send(1,0))for(const x of b.vents)hazard(r,'steam',x,ROOF,0,0,cfg.act);}
    else if(b.move==='spill'){if(send(1,0))b.marks.forEach((x,i)=>hazard(r,'can',x,ROOF-230-i*2,0,FALL,2.4,{delay:Math.abs(x-b.x)/760}));}
    else if(b.move==='rush'){
      b.x=clamp(b.x+b.face*RUSH*(b.rage?1.14:1)*tune('bosses.speed')*dt,LEFT,RIGHT);b.stride=(b.stride||0)+RUSH*dt;
      if(Math.floor(b.age*16)!==Math.floor(prev*16))effects(r,b.x-b.face*22,ROOF-2,'#c9b08a',2);
      if(Math.abs(p.x-b.x)<38&&p.y>ROOF-60&&p.y<=ROOF+4)hurt(s,17);
      if(b.x<=LEFT||b.x>=RIGHT){
        effects(r,b.x+b.face*26,ROOF-34,'#ffc878',12);s.events.push({type:'slam'});
        // Encendido, rebota y vuelve a cruzar una vez; después se queda viendo estrellas.
        if(b.rage&&!b.back){b.back=true;Object.assign(b,{face:-b.face,age:lead*.45,fired:false});return;}
        b.back=false;b.move=null;b.dizzy=DIZZY*(b.rage?.65:1);b.rest=.08;s.events.push({type:'foremanDizzy'});return;
      }
    }else if(b.move==='stomp'){
      b.x=b.fromX+(b.targetX-b.fromX)*t;b.y=ROOF-Math.sin(t*Math.PI)*(78+Math.abs(b.targetX-b.fromX)*.18);
      if(t>=1&&!b.landed){
        b.landed=true;if(Math.abs(p.x-b.x)<44&&p.y>ROOF-34)hurt(s,17);
        for(const dir of [-1,1])hazard(r,'wave',b.x+dir*26,ROOF-4,dir*200,0,3.6,{delay:.12});
        effects(r,b.x,ROOF,'#efb169',18);s.events.push({type:'slam'});
      }
    }
    if(t>=1){
      b.y=ROOF;b.move=null;b.landed=false;b.back=false;
      b.combo=(b.combo||0)+1;const breath=b.combo%(b.rage?5:4)===0?2.4:1;b.rest=(b.rage?HURRY:REST)*breath*tune('bosses.reload');
    }
  }
  // Qué parte del aviso va recorrida, de 0 a 1; nulo cuando no está avisando.
  const tell=b=>b.move&&b.age<wind(b)?b.age/wind(b):null;
  const api={HP,VENT,STEAM,ROOF,LEFT,RIGHT,RUSH,TEACH,names,steps,wind,fresh,pick,start,update,tell};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ArcadeContramaestre=api;
})(typeof window!=='undefined'?window:globalThis);
