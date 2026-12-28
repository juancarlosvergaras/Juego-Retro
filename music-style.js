(function(root){
  'use strict';
  // Producción de la banda sonora. music.js escribe melodía, bajo y armonía; aquí cada misión recibe un
  // género actual, sus instrumentos y un arreglo de unos 32 compases que crece con la acción:
  //   e exploración · c combate · b jefe. La victoria se toca con piano, cuerdas y tambores graves.
  // Cada capa: [modos, tipo, instrumento, nivel, dibujo, opciones]. Un compás son 16 pasos.
  //   bajo   la fundamental del acorde con el ritmo del dibujo
  //   riff   guitarra: x apagada, X acorde abierto que dura hasta el siguiente golpe
  //   osti   cifras: 0 fundamental, 1 tercera, 2 quinta, 3 octava, 4 décima
  //   acorde colchón de tres voces por compás · golpe acorde entero con el ritmo del dibujo
  //   linea  una pista escrita en music.js (lead, arp, bass, comp)
  //   bat    pieza de batería: X acento, x golpe, o suave, g fantasma, r redoble doble, t triple
  // Opciones: p vueltas en las que suena, o octavas, e eco, n panorama, bar compases del ciclo de cuatro.
  const HATS='x.o.x.o.x.o.x.or',ROLL='x.oxr.oxx.oxr.ot',DRIVE='xoxoxoxoxoxoxoxo',BACK='....X.......X...',HALF='........X.......',FOUR='X...X...X...X...',OFF='..x...x...x...x.';
  const FILL='....X..o..X.xrxt';
  const S={
    // Lo que respira debajo de la obra: latido, coro grave, piano desafinado por el eco y metal que cruje.
    cimientos:{pump:.15,cut:[1300,2600,5200],echo:[3,.5,.5],kit:[
      ['e','bat','kickDeep',.8,'x..o............'],['cb','bat','kickDeep',.9,'x..o....x..o....'],['ecb','bat','metal',.24,'..............x.',{bar:'0100'}],['ecb','bat','rim',.3,'......o.........',{bar:'0001'}],['cb','bat','shaker',.45,'..o...o...o...o.'],['b','bat','taiko',.6,'X.....x.X.....x.']],
      layers:[['ecb','bajo','sub808',.62,'X...............'],['ecb','acorde','choir',.42,0,{o:-1}],['ecb','acorde','pad',.4,0,{o:-1}],['e','linea','lead',.5,0,{i:'piano',e:.6}],['cb','linea','lead',.5,0,{i:'strings',e:.4}],['ecb','linea','arp',.4,0,{i:'bell',e:.65,p:'0111'}],['cb','osti','staccato',.34,'0.....1.....0...'],['b','riff','power',.35,'X...............']]},
    // La pelea de la Viuda: cuerdas a la carrera, tambores de guerra y metales que cierran.
    viuda:{pump:.3,cut:[4200,10000,16000],kit:[
      ['ecb','bat','taiko',.9,['X..x..x.X..x..x.','X..x..x.X..x..x.','X..x..x.X..x..x.','X..x..x.X.xxXrXt']],['ecb','bat','kickDeep',.7,'X.....x.X.....x.'],['ecb','bat','snareBig',.7,BACK],['ecb','bat','hatTight',.8,DRIVE],['b','bat','tom',.7,'..x..x..x.x.x.xr'],['b','bat','kickHard',.5,'X..xX..xX..xX.xx'],['b','bat','metal',.4,'......x.......x.']],
      layers:[['ecb','linea','bass',.62,0,{i:'synthBass'}],['ecb','bajo','sub808',.45,'X.......X.......'],['ecb','linea','arp',.62,0,{i:'staccato'}],['ecb','acorde','choir',.46,0],['ecb','linea','lead',.6,0,{i:'strings',p:'0111'}],['b','linea','lead',.62,0,{i:'brass',p:'11'}],['b','riff','chug',.5,'x.xxx.xxx.xxx.xx'],['b','golpe','brass',.45,'X.....X.........',{p:'01'}]]},
    // Trap oscuro de cine negro: 808, piano y cuerdas que muerden.
    obra:{pump:.4,cut:[2600,9000,16000],kit:[
      ['e','bat','kickDeep',.75,'X.....x...o.....'],['e','bat','rim',.7,HALF],['ecb','bat','hatTight',.8,HATS],
      ['cb','bat','kickDeep',.72,'X..x..x...x..x..'],['cb','bat','snareTrap',.8,[BACK,BACK,BACK,FILL]],['cb','bat','clap',.5,BACK],['c','bat','hatTight',.9,ROLL],['b','bat','hatTight',1,'xrxoxrxtxoxrxoxt'],['b','bat','taiko',.8,'X..x..X...x.X.x.'],['b','bat','kickHard',.55,'X.....X...X.....']],
      layers:[['ecb','bajo','sub808',.6,'X.....x...x.....'],['cb','bajo','reese',.42,'X..x..x.X..x..x.'],['e','acorde','pad',.6,0],['cb','acorde','strings',.5,0,{p:'0111'}],['ec','linea','arp',.42,0,{i:'sequencer',e:.3}],['cb','osti','staccato',.62,'0.2.1.2.3.2.1.2.',{p:'0110'}],
        ['e','linea','lead',.62,0,{i:'piano',p:'0101',e:.25}],['c','linea','lead',.6,0,{i:'pluck',p:'1011',e:.3}],['b','linea','lead',.6,0,{i:'brass',p:'1111'}],['b','riff','power',.55,'X.....x.X..x..x.'],['b','golpe','brass',.5,'X...............',{p:'0101'}]]},
    // Gótico orquestal: coro, tambores de guerra y campanas.
    umbral:{pump:.25,cut:[3200,10000,16000],kit:[
      ['e','bat','taiko',.7,'X.....o.x.......'],['cb','bat','taiko',1,['X..x..x.X..x.xx.','X..x..x.X..x.xx.','X..x..x.X..x.xx.','X.xxX.xxX.xxXrXt']],['cb','bat','kickDeep',.66,'X.....x.X.....x.'],['cb','bat','snareBig',.78,BACK],['cb','bat','shaker',.8,DRIVE],['b','bat','tom',.7,'..x..x..x.x.x.xr'],['b','bat','kickHard',.6,'X..xX..xX..xX.xx']],
      layers:[['ecb','bajo','sub808',.42,'X.......x.......'],['ecb','acorde','choir',.62,0],['cb','osti','staccato',.8,'0.020.120.020.32'],['e','osti','staccato',.35,'0...2...1...2...',{p:'0101'}],['e','linea','lead',.6,0,{i:'bell',o:1,p:'1011',e:.3}],['c','linea','lead',.72,0,{i:'strings',o:1,p:'0111'}],['b','linea','lead',.62,0,{i:'brass'}],['b','riff','chug',.62,'x.xxx.xxx.xxx.xx'],['b','riff','power',.45,'X.......X.......'],['b','acorde','strings',.45,0,{o:1}]]},
    // Batería rota a toda velocidad, guitarras y metales: heroísmo aéreo.
    aire:{pump:.35,cut:[4200,12000,17000],kit:[
      ['e','bat','kickTight',.8,'X.........x.....'],['e','bat','snareTight',.5,BACK],['e','bat','shaker',.9,DRIVE],
      ['cb','bat','kickTight',1,['X.x.......x.....','X.x.......x..x..','X.x.......x.....','X.x...x...x.x...']],['cb','bat','snareBig',.75,['....X..o.o..X..o','....X..o.o..X..o','....X..o.o..X..o','....X..o.oX.Xrxt']],['cb','bat','hatTight',1,'x.xox.xox.xox.xr'],['cb','bat','ride',.8,'x...x...x...x...',{p:'01'}],['b','bat','taiko',.7,'X.......X.x.....']],
      layers:[['ec','bajo','synthBass',.62,'x.x.x.x.x.x.x.x.'],['b','bajo','reese',.55,'X.xxx.xxx.xxx.xx'],['b','bajo','sub808',.5,'X.......X.......'],['ecb','acorde','strings',.5,0,{o:1}],['ec','linea','arp',.34,0,{i:'pluck',e:.25}],['e','linea','lead',.62,0,{i:'supersaw',p:'01'}],['cb','linea','lead',.62,0,{i:'brass',p:'11'}],['b','linea','lead',.34,0,{i:'leadGuitar',o:1}],['cb','riff','power',.42,'X.....X...X.....'],['cb','osti','staccato',.5,'0232023202320232',{p:'01'}]]},
    // Metal industrial de persecución: doble bombo, bajo sucio y solo de guitarra.
    carretera:{pump:.25,cut:[5200,13000,17000],kit:[
      ['e','bat','kickTight',.9,'X.......X.x.....'],['e','bat','snareTight',.62,BACK],['ecb','bat','hatTight',1,'x.o.x.o.x.o.x.o.'],
      ['c','bat','kickHard',.85,['X..xX.x.X..xX.x.','X..xX.x.X..xX.x.','X..xX.x.X..xX.x.','X..xX.x.X.xxXxxx']],['b','bat','kickHard',.8,['X.xxX.xxX.xxX.xx','X.xxX.xxX.xxX.xx','X.xxX.xxX.xxX.xx','XxxxXxxxXxxxXxxx']],['cb','bat','snareBig',.8,[BACK,BACK,BACK,'....X..o..X.XrXt']],['cb','bat','ride',.8,'X.x.X.x.X.x.X.x.'],['b','bat','metal',.6,'......x.......x.']],
      layers:[['e','bajo','synthBass',.7,'x.x.x.x.x.x.x.x.'],['cb','bajo','growl',.42,'X.xxx.xxX.xxx.xx'],['ecb','bajo','sub808',.35,'X.......X.......'],['e','riff','chug',.62,'x..x..x.x..x..x.'],['cb','riff','chug',.85,'x.xxx.xxx.xxx.xx'],['cb','riff','power',.6,'X.....X...X.....'],['e','linea','lead',.5,0,{i:'pluck',p:'01',e:.3}],['cb','linea','lead',.7,0,{i:'leadGuitar',o:1,p:'11'}],['cb','linea','arp',.28,0,{i:'sequencer',p:'01'}],['b','golpe','brass',.45,'X.....x.........']]},
    // Electrónica profunda: piano ahogado, coro y un golpe que tarda en llegar.
    abismo:{pump:.5,cut:[1500,5200,12000],echo:[3,.42,.4],kit:[
      ['e','bat','kickDeep',.7,'X...............'],['e','bat','rim',.55,'..........x.....'],['cb','bat','kickDeep',1,'X..x......x..x..'],['cb','bat','snareBig',.7,HALF],['c','bat','hatTight',.9,'x.xor.xox.xot.xo'],['b','bat','hatTight',1.1,'xoxrxoxtxoxrxrxt'],['b','bat','kickHard',.7,'X..x..x...x..x.x'],['cb','bat','metal',.4,'......x.......o.']],
      layers:[['ecb','bajo','sub808',.75,'X.......x.......'],['ecb','acorde','pad',.6,0],['ecb','acorde','choir',.36,0,{p:'0101'}],['e','linea','lead',.62,0,{i:'piano',e:.5}],['ecb','linea','arp',.42,0,{i:'pluck',e:.45}],['c','linea','lead',.55,0,{i:'bell',e:.4}],['cb','bajo','growl',.45,['X..x..x.........','X.....x.x.x.....']],['b','linea','lead',.62,0,{i:'strings'}],['b','riff','power',.5,'X.......X...x...'],['b','osti','staccato',.6,'0.2.3.2.0.2.3.2.']]},
    // Techno de infiltración: bajo de ácido, palmas y secuencias que se abren.
    centro:{pump:.55,cut:[2200,8500,15000],kit:[
      ['e','bat','kickTight',.85,'X.......X.......'],['e','bat','rim',.7,'....x..o....x...'],['cb','bat','kickTight',1.05,FOUR],['cb','bat','clap',.72,[BACK,BACK,BACK,'....X..o....X.xr']],['ecb','bat','hatTight',.85,'o.xoo.xoo.xoo.xo'],['cb','bat','hatOpen',.6,OFF],['b','bat','snareTight',.55,FILL,{bar:'0101'}],['b','bat','tom',.6,'..x..x....x..x.x']],
      layers:[['ec','bajo','synthBass',.7,'x..xx..x.xx.x..x'],['b','bajo','reese',.55,'x.xxx.xxx.xxx.xx'],['cb','bajo','sub808',.4,'X.......X.......'],['ecb','linea','arp',.42,0,{i:'sequencer',e:.25}],['ec','acorde','pad',.5,0],['e','linea','lead',.5,0,{i:'stabKeys',e:.35,p:'01'}],['c','linea','lead',.6,0,{i:'pluck',e:.3}],['b','linea','lead',.62,0,{i:'supersaw'}],['cb','golpe','stabKeys',.55,'..x..x....x..x..',{p:'01'}],['b','osti','staccato',.6,'0202120202023232'],['b','golpe','brass',.45,'X...............']]},
    // Dubstep espacial: coro disonante y un bajo que habla.
    vacio:{pump:.5,cut:[1900,8000,15000],echo:[3,.45,.4],kit:[
      ['e','bat','kickDeep',.75,'X.....o.........'],['e','bat','metal',.4,'..........x.....'],['cb','bat','kickHard',.9,'X.....x...x..x..'],['cb','bat','snareBig',.85,[HALF,HALF,HALF,'........X..xXrXt']],['cb','bat','hatTight',1,'x.or..xox.ot..xr'],['b','bat','metal',.6,'...x..x....x..x.'],['b','bat','taiko',.8,'X..x..x.....x.xr']],
      layers:[['ecb','bajo','sub808',.7,'X.......x.......'],['cb','bajo','growl',.6,['X..x..x.........','X.x...x...x.x...']],['ecb','acorde','choir',.6,0],['e','acorde','pad',.4,0],['ec','linea','arp',.45,0,{i:'bell',o:1,e:.4}],['ec','linea','lead',.55,0,{i:'pluck',e:.45}],['b','linea','lead',.6,0,{i:'brass'}],['b','riff','power',.55,'X..x..X.........'],['b','osti','staccato',.62,'0.1.2.1.3.2.1.2.']]},
    // Tráiler final: orquesta completa sobre batería moderna; vuelve el motivo de la obra.
    'nueva-york':{pump:.35,cut:[4200,13000,18000],kit:[
      ['e','bat','taiko',.7,'X.....x.x.......'],['e','bat','hatTight',.8,HATS],['cb','bat','kickHard',.75,['X..x..x...x.X...','X..x..x...x.X...','X..x..x...x.X...','X.x.X.x.X.xxX.xx']],['cb','bat','snareBig',.85,[BACK,BACK,BACK,'....X..o..X.XrXt']],['cb','bat','taiko',.8,'X..x..X..x..X.x.'],['cb','bat','hatTight',1,'xoxrxoxoxoxrxoxt'],['b','bat','tom',.6,'..x.x.....x.x.xr'],['b','bat','ride',.8,'x.x.x.x.x.x.x.x.']],
      layers:[['ecb','bajo','sub808',.65,'X.....x.X.....x.'],['cb','bajo','reese',.45,'X.xxx.xxX.xxx.xx'],['ecb','acorde','strings',.52,0,{o:1}],['cb','acorde','choir',.42,0,{p:'011'}],['ecb','osti','staccato',.62,'0232123202321232'],['e','linea','lead',.5,0,{i:'piano',p:'011'}],['cb','linea','lead',.66,0,{i:'brass',o:-1}],['b','linea','lead',.42,0,{i:'leadGuitar'}],['cb','riff','power',.5,'X.....X...X.X...'],['b','riff','chug',.5,'..xx..xx..xx..xx'],['b','golpe','brass',.4,'X.....X...X.....',{p:'010'}]]},
    // Ritmo roto de gimnasio: bajo pulgar, teclas con mordida y metales callejeros.
    quimera:{pump:.2,cut:[6000,13000,17000],swing:.12,kit:[
      ['e','bat','kickTight',.85,'X..x......x.....'],['e','bat','snareTight',.55,'....X..g.g..X...'],['ecb','bat','hatTight',1,'xoxoxoxoxoxoxoxr'],['ecb','bat','shaker',.7,OFF],['cb','bat','kickTight',1.05,['X..x..x...x..x..','X..x..x...x..x..','X..x..x...x..x..','X.x...x..xx..x.x']],['cb','bat','snareBig',.72,['....X..g.g..X..g','....X..g.g..X..g','....X..g.g..X..g','....X..g.gX.Xrxt']],['cb','bat','clap',.5,BACK],['b','bat','tom',.7,'..x..x....x.x.xx'],['b','bat','kickHard',.5,'X.....X...X.....']],
      layers:[['ecb','linea','bass',.85,0,{i:'slapBass'}],['ecb','linea','comp',.5,0,{i:'stabKeys'}],['b','bajo','growl',.35,'X.....x...x.....'],['cb','riff','chug',.5,'x..x..x...x..x..'],['e','linea','lead',.42,0,{i:'pluck',p:'0101',e:.2}],['c','linea','lead',.6,0,{i:'brass',p:'1011'}],['b','linea','lead',.62,0,{i:'leadGuitar'}],['cb','golpe','brass',.45,'X..x............',{bar:'0001'}],['b','riff','power',.45,'X.....X.........'],['b','osti','staccato',.42,'0.2.3.2.0.2.3.2.']]},
    // Synthwave de costa con producción de hoy: caja enorme y sierras anchas.
    fuga:{pump:.55,cut:[5200,13000,18000],echo:[3,.38,.34],kit:[
      ['e','bat','kickTight',.95,'X.......X.......'],['cb','bat','kickTight',1.05,FOUR],['ecb','bat','snareBig',.8,[BACK,BACK,BACK,'....X.......X.xr']],['ecb','bat','hatTight',.9,'x.oxx.oxx.oxx.or'],['cb','bat','hatOpen',.55,OFF],['b','bat','tom',.75,'..........x.x.xx',{bar:'0101'}],['b','bat','taiko',.6,'X.......X.......']],
      layers:[['ecb','bajo','synthBass',.78,'x.xxx.xxx.xxx.xx'],['cb','bajo','sub808',.4,'X.......X.......'],['ecb','acorde','pad',.62,0],['ecb','linea','arp',.4,0,{i:'pluck',e:.35}],['e','linea','lead',.52,0,{i:'supersaw',p:'0111',e:.3}],['cb','linea','lead',.64,0,{i:'supersaw',e:.25}],['b','linea','lead',.4,0,{i:'leadGuitar',o:1}],['cb','golpe','stabKeys',.42,'..x..x....x..x..'],['b','riff','power',.45,'X.......X.......']]},
    // Rock de hierro: el tren marca el compás con golpes de metal.
    expreso:{pump:.2,cut:[5000,13000,17000],kit:[
      ['e','bat','kickTight',.85,'X.......x.......'],['ecb','bat','metal',.42,'..x...x...x...x.'],['ecb','bat','shaker',.9,DRIVE],['e','bat','snareTight',.55,BACK],['cb','bat','kickHard',.75,['X..x..x.X..x..x.','X..x..x.X..x..x.','X..x..x.X..x..x.','X..x..x.X.xxX.xx']],['cb','bat','snareBig',.78,[BACK,BACK,BACK,'....X..o..X.XrXt']],['cb','bat','hatOpen',.5,OFF],['b','bat','taiko',.75,'X.xxX.xxX.xxX.xx']],
      layers:[['ecb','linea','bass',.72,0,{i:'slapBass'}],['cb','bajo','growl',.38,'X.x.X.x.X.x.X.x.'],['e','riff','chug',.6,'x.xxx.xxx.xxx.xx'],['cb','riff','chug',.8,'x.xxx.xxx.xxx.xx'],['cb','riff','power',.6,'X...........X...'],['e','linea','lead',.5,0,{i:'stabKeys',p:'0101',e:.25}],['cb','linea','lead',.68,0,{i:'leadGuitar'}],['e','acorde','pad',.4,0],['b','golpe','brass',.55,'X.....X...X.....'],['b','osti','staccato',.5,'0202320202023202']]},
    // Techno industrial de muelle: bombo que arrastra, cadenas y golpes de grúa.
    cobalto:{pump:.6,cut:[2600,9000,16000],kit:[
      ['e','bat','kickDeep',.8,'X.......X.......'],['cb','bat','kickHard',.85,FOUR],['ecb','bat','metal',.5,'...x..x....x..x.'],['cb','bat','clap',.65,BACK],['ecb','bat','hatTight',.9,'..x...x...x...xr'],['cb','bat','hatOpen',.55,OFF],['cb','bat','snareTight',.55,['................','................','................',FILL]],['b','bat','taiko',.85,'X..x..x.X..x..xr']],
      layers:[['ec','bajo','synthBass',.62,'..xx..xx..xx..xx'],['cb','bajo','growl',.48,'..x.x.x...x.x.xx'],['ecb','bajo','sub808',.36,'X.....x.....x...'],['ecb','linea','comp',.5,0,{i:'stabKeys',e:.2}],['e','acorde','pad',.5,0],['cb','acorde','strings',.4,0,{o:1,p:'0101'}],['e','linea','lead',.46,0,{i:'pluck',p:'0101',e:.3}],['c','linea','lead',.6,0,{i:'supersaw',p:'1011'}],['b','linea','lead',.62,0,{i:'brass'}],['b','riff','chug',.75,'x.xxx.x.x.xxx.x.'],['b','riff','power',.5,'X.......X.......']]},
    // Drum and bass de mar abierto: bajo que ondula y arpegios de agua.
    marea:{pump:.4,cut:[3200,11000,16000],kit:[
      ['e','bat','kickTight',.8,'X.........x.....'],['e','bat','rim',.7,BACK],['ecb','bat','shaker',1,DRIVE],['cb','bat','kickTight',1.05,['X.........x.....','X..x......x.....','X.........x.....','X..x......x..x..']],['cb','bat','snareTight',.85,['....X..o.o..X...','....X..o.o..X...','....X..o.o..X...','....X..o.oX.Xrxt']],['cb','bat','hatTight',1,'x.xox.xrx.xox.xt'],['b','bat','taiko',.7,'X.....x.X.....x.'],['b','bat','snareBig',.5,BACK]],
      layers:[['ecb','bajo','reese',.6,['X.....x.....x...','X.....x...x.....']],['ecb','bajo','sub808',.5,'X.........x.....'],['ecb','linea','arp',.4,0,{i:'pluck',e:.3}],['ec','acorde','pad',.5,0],['e','linea','lead',.52,0,{i:'bell',p:'0101',e:.35}],['c','linea','lead',.6,0,{i:'supersaw',p:'0111'}],['b','linea','lead',.64,0,{i:'brass',o:-1}],['cb','osti','staccato',.5,'0.2.1.2.0.2.3.2.',{p:'0101'}],['b','riff','power',.52,'X.....X.....X...'],['b','acorde','choir',.4,0]]},
    // Duelo en el cielo: sierras, metales y batería quebrada.
    cenit:{pump:.45,cut:[4600,13000,18000],kit:[
      ['e','bat','kickTight',.9,'X.......X.......'],['e','bat','clap',.55,BACK],['ecb','bat','hatTight',.95,'x.oxx.oxx.oxx.or'],['cb','bat','kickHard',.75,['X..x..x...x..x..','X..x..x...x..x..','X..x..x...x..x..','X..x..x.X.x.XxXx']],['cb','bat','snareBig',.82,[BACK,BACK,BACK,'....X..o..X.XrXt']],['cb','bat','ride',.8,'x...x...x...x...'],['b','bat','taiko',.75,'X..x..x.X..x..x.']],
      layers:[['ec','bajo','synthBass',.66,'x.xxx.xxx.xxx.xx'],['cb','bajo','reese',.45,'X.xxx.xxX.xxx.xx'],['b','bajo','sub808',.45,'X.......X.......'],['ecb','linea','arp',.36,0,{i:'pluck',e:.25}],['ecb','acorde','strings',.46,0,{o:1}],['e','linea','lead',.5,0,{i:'supersaw',p:'0101'}],['cb','linea','lead',.64,0,{i:'supersaw',o:-1}],['cb','golpe','brass',.5,'X..x..x.........',{p:'0101'}],['b','linea','lead',.42,0,{i:'leadGuitar'}],['cb','osti','staccato',.5,'0232023202320232',{p:'0111'}],['b','riff','power',.48,'X.....X...X.....']]}
  };
  // Ajuste de nivel medido por tema y modo [e, c, b, victoria], para que ninguna misión suene más fuerte que otra.
  const LEVEL={cimientos:[.86,.84,.8,.96],viuda:[.56,.56,.55,.96],
    obra:[0.66,0.74,0.7,0.96],
    umbral:[0.65,0.52,0.57,0.96],
    aire:[0.55,0.63,0.72,0.96],
    carretera:[0.48,0.49,0.56,0.96],
    abismo:[0.79,0.86,0.87,0.96],
    centro:[0.61,0.69,0.75,0.96],
    vacio:[0.65,0.78,0.75,0.96],
    'nueva-york':[0.52,0.52,0.58,0.96],
    quimera:[0.6,0.68,0.72,0.96],
    fuga:[0.51,0.63,0.7,0.96],
    expreso:[0.51,0.57,0.57,0.96],
    cobalto:[0.55,0.63,0.6,0.96],
    marea:[0.58,0.66,0.68,0.96],
    cenit:[0.52,0.61,0.64,0.96]};
  // Equilibrio entre instrumentos: el grave sostiene, la melodía y los agudos se entienden en un altavoz pequeño.
  const TRIM={sub808:.3,reese:.62,growl:.7,synthBass:.62,slapBass:.8,kickDeep:.5,kickTight:.62,kickHard:.55,taiko:.5,tom:.7,impact:.5,snareBig:.85,hatTight:1.7,hatOpen:1.5,shaker:1.7,ride:1.4,metal:1.2,rim:1.6,chug:1.15,power:1.1,leadGuitar:1.35,piano:1.5,bell:1.4,pluck:1.35,sequencer:1.3,supersaw:1.3,brass:1.1,strings:1.3,staccato:1.35,pad:1.35,choir:1.35,stabKeys:1.35};
  const HIT={X:1.15,x:.9,o:.5,g:.24,r:.7,t:.62};
  const RELEASE={sub808:.05,reese:.05,growl:.04,synthBass:.04,slapBass:.05,chug:.03,power:.09,leadGuitar:.12,pluck:.2,sequencer:.1,supersaw:.16,pad:.7,stabKeys:.12,strings:.4,staccato:.3,brass:.22,choir:.6,piano:.45,bell:.7};
  const PAN={hatTight:.16,hatOpen:-.14,shaker:-.24,ride:.26,tom:-.2,metal:.3,rim:-.12,staccato:-.18,sequencer:.2,stabKeys:.22,choir:0};
  const GROUP={sub808:'bajo',reese:'bajo',growl:'bajo',synthBass:'bajo',slapBass:'bajo'};
  const within=(midi,lo)=>lo+(((midi-lo)%12)+12)%12;
  // Instrumentos que necesita una página.
  function needs(id){
    const style=S[id];if(!style)return[];
    return[...new Set([...style.layers.map(l=>l[5]?.i||(l[1]==='linea'?null:l[2])),'piano','strings','sub808'])].filter(Boolean);
  }
  // Convierte la partitura compilada por music.js en el arreglo producido. `scale`: clases de altura del tema.
  function produce(seq,scale){
    const style=S[seq.id];if(!style||seq.stepsPerBar!==16)return null;
    const code={explore:'e',combat:'c',boss:'b',victory:'v'}[seq.mode],instruments=[],byKey=new Map();
    const inst=(sample,gain,opts={},drum=false)=>{
      const key=[sample,gain,opts.e||0,drum].join('|');let it=byKey.get(key);
      if(!it){it={name:sample,sample,drum,gain:gain*(TRIM[sample]||1)*(LEVEL[seq.id]?.['ecbv'.indexOf(code)]||1),pan:opts.n??PAN[sample]??0,send:opts.e||0,release:RELEASE[sample]||.1,group:drum?'bateria':GROUP[sample]||'musica'};byKey.set(key,it);instruments.push(it);}
      return it;
    };
    const base=seq.bars,passes=code==='v'?1:Math.max(1,Math.round(32/base)),bars=base*passes,totalSteps=bars*16,steps=new Array(totalSteps).fill(null);let count=0;
    const put=(it,step,len,midi,level,shift=0)=>{if(step<0||step>=totalSteps)return;(steps[step]||(steps[step]=[])).push({inst:it,step,len:Math.min(len,totalSteps-step),midi,frequency:midi===null?0:440*Math.pow(2,(midi-69)/12),level,shift});count++;};
    const done=()=>({id:seq.id,theme:seq.theme,mode:seq.mode,boss:seq.boss,tempo:seq.tempo,beats:seq.beats,div:seq.div,bars,stepsPerBar:16,stepsPerBeat:seq.stepsPerBeat,totalSteps,loopStart:code==='v'?seq.loopStart:0,stepSeconds:seq.stepSeconds,steps,count,instruments,produced:true,style});
    // Armonía: la nota del bajo al empezar cada compás manda en el acorde.
    const track=name=>{const out=[];for(const list of seq.steps)for(const e of list||[])if(e.inst.name===name)out.push(e);return out;};
    const bass=track('bass'),roots=[];
    for(let bar=0;bar<base;bar++)roots.push(bass.find(e=>e.step>=bar*16&&e.step<bar*16+16)?.midi??roots[bar-1]??48);
    const degree=(rootMidi,k)=>{const at=scale.indexOf(((rootMidi%12)+12)%12);if(at<0)return rootMidi+[0,3,7,12,15][k];const j=at+[0,2,4,scale.length,scale.length+2][k],up=((scale[j%scale.length]-scale[at])%12+12)%12;return rootMidi+up+(k>2?12:0);};
    if(code==='v'){
      // Victoria: la cadencia escrita, a piano y cuerdas, con tambores que se apagan.
      const piano=inst('piano',.95),strings=inst('strings',.6),low=inst('sub808',.5),drum=inst('taiko',.8,{},true),crash=inst('crash',.45,{},true),horn=inst('strings',.42);
      for(const list of seq.steps)for(const e of list||[]){
        if(e.inst.name==='lead'){put(piano,e.step,Math.max(4,e.len),e.midi,e.level);if(e.step<32)put(horn,e.step,e.len,e.midi,e.level);}
        else if(e.inst.name==='bass'){put(low,e.step,e.len,within(e.midi,28),e.level*.8);for(const k of [0,1,2])put(strings,e.step,Math.max(8,e.len),within(degree(e.midi,k),52),e.level*.7);}
        else if(e.midi===null)put(drum,e.step,1,null,e.level);
        else put(piano,e.step,e.len,e.midi,e.level*.8);
      }
      put(crash,0,1,null,.8);return done();
    }
    const accent=[1,.94,1,.96];
    for(const [modes,kind,sample,gain,pattern,opts={}] of [...style.kit,...style.layers]){
      if(!modes.includes(code))continue;
      const drum=kind==='bat',it=inst(opts.i||sample,gain,opts,drum),src=kind==='linea'?track(sample):null,octave=12*(opts.o||0);
      for(let pass=0;pass<passes;pass++){
        if(opts.p&&opts.p[pass%opts.p.length]==='0')continue;
        if(src){for(const e of src)put(it,pass*base*16+e.step,e.len,e.midi+octave,e.level);continue;}
        for(let b=0;b<base;b++){
          const bar=pass*base+b,start=bar*16,rootMidi=roots[b];
          if(opts.bar&&opts.bar[bar%opts.bar.length]==='0')continue;
          if(kind==='acorde'){for(const k of [0,1,2])put(it,start,16,within(degree(rootMidi,k),53)+octave,accent[k]);continue;}
          const cells=Array.isArray(pattern)?pattern[bar%pattern.length]:pattern;
          for(let k=0;k<16;k++){
            const c=cells[k];if(c==='.'||c===undefined)continue;
            // Un respiro antes de cada vuelta: el bombo calla y entra la subida.
            if(drum&&/^kick/.test(sample)&&passes>1&&b===base-1&&k>=12&&code!=='b')continue;
            let len=1;while(k+len<16&&cells[k+len]==='.')len++;
            const level=(HIT[c]||.9)*(k%4?.93:1);
            if(drum){put(it,start+k,1,null,level);if(c==='r')put(it,start+k,1,null,level*.75,.5);if(c==='t')for(const at of [1/3,2/3])put(it,start+k,1,null,level*(1-at*.4),at);}
            else if(kind==='bajo')put(it,start+k,Math.min(len,8),within(rootMidi,sample==='sub808'?28:31),level);
            else if(kind==='riff'){if((c==='X')===(sample==='power'))put(it,start+k,c==='X'?len:1,within(rootMidi,38),level);}
            else if(kind==='osti')put(it,start+k,1,within(rootMidi,50)+degree(rootMidi,Number(c))-rootMidi+octave,k%4?.7:1);
            else if(kind==='golpe')for(const n of [0,1,2])put(it,start+k,Math.min(len,4),within(degree(rootMidi,n),n?53:46)+octave,level);
          }
        }
      }
    }
    // Entradas y salidas de sección: platillo al empezar la vuelta, subida justo antes.
    const crash=inst('crash',code==='e'?.22:.5,{},true),rise=inst('riser',code==='e'?.16:.34,{},true),hit=inst('impact',.45,{},true);
    const lead=Math.min(16,Math.round(2.2/seq.stepSeconds));
    for(let pass=0;pass<passes;pass++){
      put(crash,pass*base*16,1,null,1);if(code==='b')put(crash,(pass*base+base/2)*16,1,null,.8);
      if(code!=='e'&&pass%2===0)put(hit,pass*base*16,1,null,1);
      put(rise,(pass+1)*base*16-lead,1,null,1);
    }
    return done();
  }
  const api={styles:S,level:LEVEL,needs,produce};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ArcadeMusicStyle=api;
})(typeof window!=='undefined'?window:globalThis);
