(function(){
 'use strict';
 // Ficha del especial 03 para la página común del combate callejero (quimera-game.js).
 const Q=ArcadeTren,Stage=ArcadeTrenStage;
 // Suena un aviso cada vez que la línea de tiempo cruza su instante.
 const ring=(audio,list,before,now)=>{for(const [at,name,gain]of list)if(before<at&&now>=at)audio.play(name,{gain});};
 const intro=[[.5,'trainWhistle',.3],[3.15,'door',.5],[4,'scream',.2],[4.9,'scream',.14],[Stage.ARRIVED+.35,'punch',.3],[Stage.ARRIVED+.45,'scream',.2]];
 const outro=q=>[[q.walk,'punch',.5],[q.walk+.25,'coverBreak',.5],[q.rise,'heal',.5],[q.take,'pickup',.6],[q.take+.1,'grip',.5],[q.horn,'trainWhistle',.75],[q.toss,'fistSwing',.5],[q.stick,'anvil',.6],[q.fire,'rocket',.6],[q.fire+.17,'rocket',.55],[q.fire+.34,'rocket',.55],
  [q.hit,'explosion',.6],[q.hit+.17,'explosion',.6],[q.hit+.34,'explosion',.6],[q.boom,'titanBlast',.7],[q.boom+.35,'steelTear',.6],[q.rest,'debris',.5],[q.win,'pickup',.5]];
 function direct({dt,state,stage,audio,presentation,from,endScene,opening,time,advance,script}){
  const now=advance();
  if(opening){
   script(stage.applyIntro(state,now));ring(audio,intro,time,now);
   if(time<1.1&&now>=1.1)presentation?.title('ESPECIAL 03','EXPRESO 13','Estación Central · Once y trece de la noche');
   audio.loop('train',.1*(1-Math.min(1,now/6)),0,.5);if(now>=Stage.INTRO)endScene();
  }else{
   const v=stage.applyEnding(state,now,from),q=v.q,past=at=>time<at&&now>=at;script(v);ring(audio,outro(q),time,now);
   if(past(q.rise+.5))presentation?.title('NUEVO ARSENAL','SABUESO Y LAPA','Misiles que siguen a su blanco · Granadas que se pegan donde caen');
   if(past(q.boom)&&presentation)presentation.timeline.state.shake=.6;
   if(past(q.people+.6))presentation?.title('EXPRESO 13','FIN DEL TRAYECTO','Todos los viajeros han bajado');
   audio.loop('train',now>q.horn&&now<q.boom?.34:0,-.5,1.3);if(now>=q.end)endScene();
  }
 }
 window.ArcadeBrawlLevel={id:'tren',page:'tren.html',save:'cap-dollar.tren.v1',rules:Q,stage:Stage,art:ArcadeTrenRenderer,story:ArcadeTrenStory,finish:13360,nook:{x:2137,y:176},final:'engineer',flags:[2,8,14,18,22],direct,
  prize:profile=>{profile.arsenalUnlocked=true;},
  text:{start:'Cruza el vestíbulo hasta el andén 13',pause:'El expreso queda detenido mientras consultas el menú.',unsaved:'El navegador bloqueó el guardado de las armas nuevas. Puedes volver a intentarlo.',arrival:'Estación Central · Llegada',rescue:'Taller del Expreso · Final',enter:'Entrar en la estación'},
  loops(audio,s){audio.loop('train',Q.moving(s)?.05+.17*Math.min(1,s.ride.v/500):0,0,Math.max(.25,s.ride.v/520));},
  sounds:{lever:['railBrake',.5],doors:['door',.6],whistle:['trainWhistle',.6],brakes:['railBrake',.5],stopped:['steelTear',.35],screech:['railBrake',.4],jolt:['steelTear',.45],clang:['anvil',.5],thud:['kick',.5],dazed:['wolfHurt',.3],wind:['fistSwing',.3],
   wrench:['axe',.5],drum:['grenade',.4],wheel:['steelTear',.4],hook:['fistSwing',.5],scrap:['coverHit',.5],cart:['debris',.4],loco:['trainWhistle',.55]},
  bosses:{porter:['ESTIBADOR 6','Llévalo a las vías cuando suene el silbato, o haz que se estrelle'],inspector:['EL REVISOR','Se aparta de tus golpes · Castígalo tras la embestida'],gunner:['ARTILLERO DEL CONVOY','Cruza su línea entre ráfagas y pega cuando recaliente'],engineer:['HOLLÍN, EL MAQUINISTA','Lee qué coge: llave, bidón, rueda, cadena o gancho']},
  fallen:{porter:'La carga se queda en el patio',inspector:'El andén 13 queda libre',gunner:'Nadie más dispara desde la lona',engineer:'La caja sigue latiendo al fondo del taller'},
  said:{overheat:'¡Cañón recalentado! Acércate al artillero',doors:'',whistle:'El Expreso 13 está en marcha',stopped:'Terminal de la Sierra · Baja y sigue',dazed:'¡Está mareado! Es tu momento',lever:'¡Freno de emergencia! Todos al suelo menos tú',brakes:'El tren frena: llegas a la terminal'},
  ambush:s=>['¡Los mozos no están para maletas!','¡Vigilantes! Que no te rodeen',,,'¡Emboscada en el andén! Vigila la puerta de servicio',,'¡Bajan por las trampillas del techo!',,,,'¡Aerosoldados! Patada en salto para derribarlos',,,,'¡La terminal estaba esperando!',,'Vías en servicio: sal de los raíles cuando suene el silbato',,'¡Patio de trenes! Saltan desde los techos de los vagones',,'Vías en servicio otra vez: deja pasar la locomotora',,'Taller: el puente grúa se mueve solo'][s.wave]||(Q.place(s)==='train'?s.wave%2?'¡Vienen de los dos lados del coche!':'¡Emboscada a bordo! Cúbrete cuando chirríen los frenos':'¡Emboscada! Que no te rodeen'),
  objective(s,chief,left){
   if(chief)return'Derrota '+({inspector:'al Revisor',porter:'al Estibador 6',gunner:'al artillero',engineer:'a Hollín'})[chief.kind];
   if(s.locked)return'Despeja la emboscada: '+left+(left===1?' rival':' rivales');
   const p=s.ride.phase;return p==='waiting'&&s.wave===Q.CLOSE?'Sube al Expreso 13 por la puerta abierta':p==='arrived'?'Baja por la puerta del furgón':p==='braking'||p==='docked'?'Prepárate para bajar':s.wave<Q.CLOSE?'Avanza hacia el andén 13':s.wave<Q.ARRIVE?'Cruza el tren hacia la cola':'Llega al taller del Expreso';
  },
  hint(s,phone){
   if(s.jolt.phase==='warn')return phone?'¡Frenazo! Cubrir o Saltar':'¡Frenazo! Shift para cubrirte o Espacio para saltar';
   if(s.ride.phase==='waiting'&&s.wave===Q.CLOSE)return'Acércate a la puerta: Cap sube solo';
   if(s.ride.phase==='braking'||s.ride.phase==='docked')return'El tren está llegando · Espera a que se abra la puerta';
   if(s.ride.phase==='arrived')return'Acércate a la puerta: Cap baja solo';
   if(s.props.some(b=>b.kind==='wrench'&&!b.back))return phone?'Cubrir justo a tiempo devuelve la llave':'Shift justo a tiempo le devuelve la llave';
   return'';
  },
  results:({state,clock,total})=>({kicker:'ESPECIAL 03 · MISIÓN COMPLETADA',title:'Fin del trayecto',
   stats:[['Puntos',state.score.toLocaleString('es-CO')],['Encuentros superados',state.clears+' / '+total],['Mejor combo','×'+(state.bestCombo||0)],['Tiempo',clock],['Arsenal nuevo','Sabueso y Lapa']],
   epilogue:'Nadia anota la hora de llegada en el libro; esta vez nadie la borrará. El lanzamisiles es ahora el Sabueso: sus misiles buscan al enemigo. Las granadas son Lapas: si caen sobre alguien, no se despegan.'})};
})();
