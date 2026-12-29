(function(root){
  'use strict';
  // Reglas del duelo de guitarras. No dibuja ni suena: recibe el segundo de la canción y las teclas,
  // y devuelve lo que ha pasado. Una partitura vale para las cuatro dificultades; cada una la aligera o la carga.
  const {abs,max,min,round}=Math;
  const LEVELS={
    // gap: separación mínima entre notas; windows: brutal, bien y pasa; miss: vida que quita un fallo; speed: píxeles por segundo.
    novato:{gap:.55,windows:[.105,.18,.26],miss:.026,heal:2,speed:330,ghost:0,double:false},
    normal:{gap:.38,windows:[.09,.15,.22],miss:.034,heal:1.6,speed:370,ghost:.002,double:false},
    fuerte:{gap:.19,windows:[.07,.12,.175],miss:.044,heal:1.2,speed:450,ghost:.004,double:false},
    extrema:{gap:0,windows:[.05,.095,.14],miss:.058,heal:.9,speed:560,ghost:.006,double:true}
  };
  const RATINGS=[{id:'brutal',name:'¡BRUTAL!',points:350,heal:.024},{id:'bien',name:'¡BIEN!',points:200,heal:.014},{id:'pasa',name:'PASA',points:80,heal:.002}];
  const level=id=>LEVELS[id]||LEVELS.normal;
  // La primera canción enseña a tocar. Su primera mitad va despacio, perdona el doble y no quita público;
  // la segunda ya cuenta, con algo más de aire entre notas que el resto del duelo.
  const LESSON={gap:.8,wide:1.5,after:1.2};
  /** Paso en el que termina la práctica: siempre al cerrar una respuesta de Cap. */
  const half=sheet=>Math.floor(sheet.steps/128)*64;
  /** Notas en segundos de canción. El DJ toca en pantalla lo mismo que se le va a pedir a Cap. */
  function chart(sheet,id,lesson=false){
    const L=level(id),step=60/sheet.bpm/4,out=[],recent=[-9,-9],edge=lesson?half(sheet):0;
    for(const [who,at,len,lane,midi] of sheet.notes){
      const t=sheet.lead+at*step;
      const easy=at<edge,gap=easy?max(LESSON.gap,L.gap*1.6):lesson?L.gap*LESSON.after:L.gap;if(t-recent[who]<gap-1e-6)continue;recent[who]=t;
      const n={easy,who,lane,midi,t,hold:len>=4?(len-1)*step:0,state:'wait',held:0,step:at};out.push(n);
      // En Extremo, los golpes largos que abren compás piden dos flechas a la vez.
      if(who===1&&L.double&&!lesson&&len>=4&&at%16===0)out.push({...n,lane:(lane+2)%4,twin:true});
    }
    return out.sort((a,b)=>a.t-b.t||a.lane-b.lane);
  }
  const duration=sheet=>sheet.lead+sheet.steps*60/sheet.bpm/4;
  function create(sheet,id,lesson=false){
    const notes=chart(sheet,id,lesson);
    return{id,level:level(id),sheet,notes,lesson,practice:lesson?sheet.lead+half(sheet)*60/sheet.bpm/4:0,time:0,length:duration(sheet),life:.5,score:0,combo:0,best:0,counts:{brutal:0,bien:0,pasa:0,fallo:0},total:notes.filter(n=>n.who===1).length,down:[false,false,false,false],turn:0,over:false,won:false,events:[]};
  }
  function lose(s,n,t){n.state='miss';n.at=t;s.counts.fallo++;s.combo=0;if(!n.easy)s.life=max(0,s.life-s.level.miss);s.events.push({kind:'miss',note:n,lane:n.lane});if(s.life<=0){s.over=true;s.won=false;s.events.push({kind:'lost'});}}
  const late_=(s,n)=>s.level.windows[2]*(n.easy?LESSON.wide:1);
  function update(s,t){
    if(s.over)return;const dt=max(0,min(.1,t-s.time));s.time=t;
    for(const n of s.notes){
      if(n.t>t+1.2)break;
      if(n.who===0){
        if(n.state==='wait'&&t>=n.t){n.state='hit';n.at=n.t;s.turn=0;s.events.push({kind:'dj',note:n,lane:n.lane});}
      }else{
        if(n.state==='wait'&&t>n.t+late_(s,n)){lose(s,n,t);if(s.over)return;}
        // La nota larga suma mientras se mantiene; soltarla antes solo pierde lo que faltaba.
        if(n.state==='hit'&&n.hold&&!n.done){
          if(t>=n.t+n.hold){n.done=true;s.events.push({kind:'held',note:n,lane:n.lane});}
          else if(s.down[n.lane]){n.held+=dt;s.score+=round(dt*400);s.life=min(1,s.life+dt*.03*s.level.heal);}
          else if(t<n.t+n.hold-.12){n.done=true;n.dropped=true;s.events.push({kind:'drop',note:n,lane:n.lane});}
        }
      }
    }
    const next=s.notes.find(n=>n.state==='wait');if(next&&next.t-t<.9)s.turn=next.who;
    if(t>=s.length){s.over=true;s.won=true;s.events.push({kind:'won'});}
  }
  function press(s,lane,t){
    s.down[lane]=true;if(s.over)return null;let best=null;
    for(const n of s.notes){if(n.t>t+.6)break;if(n.who===1&&n.lane===lane&&n.state==='wait'&&abs(n.t-t)<=late_(s,n)&&(!best||n.t<best.t))best=n;}
    if(!best){
      // Aporrear teclas no gana: fuera de compás se pierde un poco de público, pero solo cuando le toca a Cap.
      if(s.turn===1&&t>=s.practice){s.life=max(.02,s.life-s.level.ghost);s.events.push({kind:'ghost',lane});}
      return null;
    }
    const off=abs(best.t-t),r=RATINGS[s.level.windows.findIndex(w=>off<=w*(best.easy?LESSON.wide:1)+1e-9)];
    best.state='hit';best.at=t;s.counts[r.id]++;s.combo++;s.best=max(s.best,s.combo);
    s.score+=round(r.points*(1+min(1,s.combo/40)));s.life=min(1,s.life+r.heal*s.level.heal);
    s.events.push({kind:'hit',note:best,lane,rating:r,off:t-best.t});return r;
  }
  function release(s,lane){s.down[lane]=false;}
  const take=s=>s.events.splice(0);
  function accuracy(s){const c=s.counts,n=c.brutal+c.bien+c.pasa+c.fallo;return n?(c.brutal+c.bien*.75+c.pasa*.4)/n:1;}
  function rank(s){const a=accuracy(s);return a>=.95&&!s.counts.fallo?'S':a>=.88?'A':a>=.75?'B':a>=.55?'C':'D';}
  const api={LESSON,half,LEVELS,RATINGS,level,chart,duration,create,update,press,release,take,accuracy,rank};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.VeladaBatalla=api;
})(typeof window!=='undefined'?window:globalThis);
