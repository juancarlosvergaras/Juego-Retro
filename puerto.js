(function(root){
  'use strict';
  // Reglas del especial 04. Quince paradas en cinco escenas: Cap corre de cobertura en cobertura y en
  // cada una se asoma, da pasos a los lados, dispara a donde apunta la mira y se agacha para recargar. Al
  // vaciar la zona avanza solo. No dibuja nada: el
  // disparo es un rayo que se cruza con cuerpos, cajas y piezas de los gigantes, igual que en pantalla.
  const need=(name,file)=>root[name]||(typeof require==='function'?require(file):null);
  const E=need('PuertoMotor','./puerto-motor'),W=need('PuertoMundo','./puerto-mundo'),J=need('PuertoJefe','./puerto-jefe');
  const {sin,cos,PI,hypot,max,min,abs,floor}=Math,clamp=(v,a=0,b=1)=>max(a,min(b,v)),lerp=(a,b,t)=>a+(b-a)*t,ease=t=>{t=clamp(t);return t*t*(3-2*t);};
  // Las cartucheras secretas (secrets.js) agrandan cada recogida, también aquí.
  const pouch=n=>need('ArcadeSecrets','./secrets')?.ammo(n)??n;
  const dist=(a,b)=>hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
  const SCENES=['Oficinas del puerto','Patio de contenedores','Muelle de las grúas','Reina de Hierro','La proa'];
  const SPOTS=['Plaza de la aduana','Recepción','Muelle de carga','Calle de contenedores','Cruce del patio','Línea policial','Grúa uno','Bajo la carga','La pasarela','Cubierta de popa','Boca de la bodega','El castillo','Proa · estribor','Proa · centro','Proa · babor'];
  // Vida, puntería, daño por impacto y tiempos de cada enemigo. `head`: cuánto multiplica la cabeza.
  const KINDS={
    soldado:{name:'Soldado',hp:2,acc:.64,dmg:8,tell:.86,burst:3,rest:1.5,head:3,points:100},granadero:{name:'Granadero',hp:3,acc:.82,dmg:20,tell:.95,burst:1,rest:2.6,head:3,points:150,lob:true},
    guardia:{name:'Antidisturbios',hp:8,acc:.74,dmg:14,tell:1.03,burst:1,rest:2.0,head:2,points:250,shield:true},jet:{name:'Soldado volador',hp:2,acc:.62,dmg:8,tell:.82,burst:3,rest:1.7,head:3,points:180,air:true},
    alien:{name:'Alienígena',hp:3,acc:.70,dmg:10,tell:.82,burst:2,rest:1.5,head:2.5,points:140,bolt:'plasma'},capitan:{name:'Capitán alienígena',hp:11,acc:.84,dmg:14,tell:.86,burst:4,rest:1.6,head:2,points:400,bolt:'plasma'},
    zombi:{name:'Zombi soldado',hp:3,speed:1.5,dmg:12,head:3,points:110,walker:true},obrero:{name:'Estibador zombi',hp:4,speed:3.1,dmg:12,head:3,points:140,walker:true,fast:true},electrico:{name:'Zombi eléctrico',hp:4,speed:1.35,dmg:11,acc:.86,tell:.95,head:3,points:180,walker:true,bolt:'rayo'},
    robot:{name:'Robot soldado',hp:6,acc:.72,dmg:7,tell:.77,burst:4,rest:1.5,head:1.8,points:200},centinela:{name:'Centinela',hp:20,acc:.86,dmg:6,tell:1.07,burst:9,rest:1.8,head:1.8,points:600,big:1.18},
    // Tiradores: no fallan, pero el láser los delata casi dos segundos antes.
    mira:{name:'Tirador',skin:'soldado',hp:2,acc:1,dmg:22,tell:1.9,burst:1,rest:2.6,head:3,points:260,sniper:true},ojo:{name:'Robot tirador',skin:'robot',hp:5,acc:1,dmg:24,tell:1.75,burst:1,rest:2.4,head:1.8,points:320,sniper:true},
    // Subjefes: un solo cuerpo grande por escena, con su punto débil a la vista.
    muro:{name:'El Muro',skin:'guardia',chief:'EL MURO',hp:44,acc:.9,dmg:16,tell:1.1,burst:3,rest:1.7,head:2.2,points:1500,shield:true,big:1.42},
    mole:{name:'La Mole',skin:'obrero',chief:'LA MOLE',hp:64,speed:.95,dmg:26,head:2,points:1800,walker:true,big:1.62},
    guardian:{name:'Guardián de cubierta',skin:'centinela',chief:'GUARDIÁN DE CUBIERTA',hp:78,acc:.9,dmg:6,tell:1.15,burst:12,rest:1.5,head:1.8,points:2000,salvo:true,big:1.52}};
  // Con qué dibujo y con qué cuerpo aparece cada uno.
  const look=n=>KINDS[n.kind]?.skin||n.kind;
  // Armas: 1 infinita; las demás gastan reserva. `golden` cambia la pistola y el AK por las del premio.
  const GUNS=[
    {id:'pistola',name:'Pistola',clip:12,rate:.17,dmg:1,spread:0,reload:.8,auto:false},
    {id:'ak',name:'AK',clip:36,rate:.098,dmg:.9,spread:7,reload:1.05,auto:true,pack:72,start:108},
    {id:'escopeta',name:'Escopeta',clip:7,rate:.62,dmg:.85,pellets:9,spread:30,reload:1.2,auto:false,pack:14,start:14},
    {id:'sabueso',name:'Sabueso',clip:3,rate:.8,dmg:13,spread:0,reload:1.4,auto:false,pack:3,start:3,rocket:true}];
  const GOLD={pistola:{id:'laser',name:'Pistola láser',clip:24,rate:.13,dmg:2,pierce:true,auto:true},ak:{id:'super',name:'Superametralleta',clip:120,rate:.052,dmg:1.15,spread:9,start:360,pack:180}};
  const BIG=2.64,TALL=1.9,HERO=1.18; // altura de la celda del dibujo y del cuerpo, en metros
  const D=W.DECK;
  // ── Guion de cada parada ── [quién, cómo entra, x, z, {y, from, at, …}]
  const go=(k,x,z,from,o={})=>({k,how:'walk',x,z,from,...o}),up=(k,x,z,o={})=>({k,how:'rise',x,z,...o}),fly=(x,y,z,from,o={})=>({k:'jet',how:'fly',x,y,z,from,...o}),drop=(k,x,z,o={})=>({k,how:'drop',x,z,...o}),
    crawl=(k,x,z,o={})=>({k,how:'climb',x,z,...o}),civ=(k,x,z,from,o={})=>({k,civil:true,x,z,from,...o});
  const WAVES=[
    // Oficinas: soldados y aerosoldados.
    [[go('soldado',-1.8,-8.8,[3.4,-17.8]),up('soldado',4.8,-5.6,{at:0.9}),drop('soldado',-7.6,-14.7,{y:3.84,at:1.6}),civ('secretaria',13,-4.2,[11.8,-5.2],{at:2.4,via:[6.9,-9.3]})],
     [fly(-6.6,6.9,-8,[-20,13,-24]),fly(6.8,7.8,-9,[21,14,-22],{at:0.8}),up('soldado',-4.6,-4.4,{at:1.4}),drop('granadero',8.4,-14.7,{y:3.84,at:2})],
     [go('guardia',0.2,-8.4,[-3.4,-18.2]),up('soldado',-4.6,-11.4,{at:0.8}),up('soldado',4.7,-12.6,{at:1.5}),civ('oficinista',-13.7,-6.6,[3.7,-17.4],{at:0.4,via:[-8.6,-11.7]}),drop('soldado',2.8,-14.7,{y:3.84,at:2.4})],
     [fly(0,8.6,-10,[0,17,-24]),fly(-9,6.4,-6,[-22,10,-14],{at:0.6}),go('soldado',2.4,-7.6,[-3.2,-17.3],{at:1}),drop('granadero',-8.8,-14.7,{y:3.84,at:1.2}),up('soldado',4.8,-5.6,{at:2.4}),civ('capataz',-13.7,-6.6,[3.7,-17.4],{at:1.6,via:[-8.6,-11.7]})]],
    [[up('soldado',-4.4,-31.4),up('soldado',4.2,-32.7,{at:0.6}),go('soldado',-9.4,-31.6,[-9.4,-42.8],{y:2.92,at:1.2}),civ('oficinista',-1.4,-27.6,[-7.2,-30.3],{at:2,mode:'hands'})],
     [up('soldado',-4.2,-37.6),go('soldado',9.4,-31.8,[9.4,-43],{y:2.92,at:0.6}),go('guardia',0.6,-29,[8.1,-31.7],{at:1.2}),go('mira',-9.4,-31.6,[-9.4,-42.8],{y:2.92,at:2}),civ('cocinera',6.2,-27.4,[11.2,-34.6],{at:1,mode:'cower'})],
     [fly(-2.6,1.7,-33,[-1.5,.1,-51]),fly(3,1.9,-35,[1.6,.1,-52],{at:0.7}),up('soldado',4.5,-38.2,{at:1.2}),go('granadero',-9.4,-31.8,[-9.4,-43],{y:2.92,at:1.8}),civ('secretaria',8.2,-26.5,[-11.7,-37.8],{at:2.2,via:[-0.4,-33.7]})],
     [go('guardia',-1.6,-29.8,[-11.4,-38]),go('guardia',2.2,-31.6,[11.4,-38],{at:1.2}),up('soldado',-4.1,-25.9,{at:1.8}),go('soldado',10.6,-33.4,[12,-38.8],{y:2.92,at:2.2}),go('soldado',-10.6,-33.4,[-12,-38.8],{y:2.92,at:2.6})]],
    [[go('soldado',6.2,-58.8,[2.9,-71.2]),drop('soldado',2.4,-59.1,{at:0.7}),go('soldado',-2,-62.1,[-10,-61.4],{y:3.72,at:1.3}),civ('estibador',9.8,-52.7,[2.9,-74.6],{at:2,via:[9,-61.5]})],
     [fly(6,6.4,-59,[20,17,-74]),fly(-3,5.4,-57,[-14,17,-70],{at:0.7}),drop('soldado',9.2,-57.6,{at:1.2}),drop('granadero',-7.8,-61.7,{y:7.42,at:1.6})],
     [go('guardia',5.2,-55.6,[2.7,-69.8]),go('guardia',8.2,-57.6,[1.5,-65.6],{at:1.4}),drop('mira',-1.8,-61.7,{y:7.42,at:0.8}),drop('soldado',-5,-55,{y:3.78,at:2}),civ('capataz',-1.8,-56.7,[1.6,-66.4],{at:0.4,via:[3.3,-62.8]})],
     [go('granadero',7.4,-59.6,[2.7,-72.4]),go('muro',5.2,-56.4,[2.7,-69.8],{at:3}),fly(2,4.8,-56,[2,18,-74],{at:0.5}),fly(8.2,6.4,-57.8,[22,15,-70],{at:1}),drop('soldado',2.4,-59.1,{at:1.4}),drop('soldado',4.6,-52.2,{at:2.2}),go('soldado',-2,-62.1,[-10,-61.4],{y:3.72,at:1.8})]],
    // Patio: alienígenas, con el Coloso al fondo.
    [[go('alien',9.6,-83.2,[5.7,-86]),drop('alien',12.2,-83.2,{at:0.8}),drop('alien',4,-91.6,{y:2.64,at:1.5}),civ('estibador',15,-72.9,[6.1,-83.5],{at:2.2,via:[13.6,-80.8]})],
     [go('alien',10.8,-79.6,[17.2,-79.6]),go('alien',7.6,-87,[5.3,-87.8],{at:0.7}),drop('alien',1.5,-77.8,{y:5.26,at:1.2}),drop('capitan',9.8,-85.2,{at:2.4})],
     [up('alien',6.4,-71.4),go('alien',8.4,-81.8,[5.6,-86.6],{at:0.8}),drop('alien',9.8,-91.6,{y:5.24,at:1.4}),drop('alien',5,-79.6,{y:2.64,at:2}),civ('cocinera',3.5,-86.2,[5.1,-89],{at:1,via:[8.9,-87.6]})]],
    [[drop('alien',-3.2,-98.4),go('alien',4.2,-97.8,[14.6,-103.8],{at:0.7}),go('alien',-7,-97.4,[-14.7,-99.5],{at:1.4}),civ('secretaria',-9.7,-94.2,[13.7,-103.1],{at:2,via:[-0.5,-100.6]})],
     [drop('capitan',1,-99.8),up('alien',9,-102.8,{at:0.8}),drop('alien',-7,-103.2,{at:1.3}),go('alien',0.2,-95.6,[-14.8,-98.2],{at:2})],
     [go('alien',5.4,-99.8,[13.1,-101.9]),go('alien',-5.6,-95.4,[-14.6,-98.7],{at:0.5}),drop('alien',-0.8,-100.8,{at:1.1}),drop('capitan',4.4,-102.6,{at:2.2}),civ('estibador',-7.8,-100.2,[6.5,-95],{at:1.2,mode:'hands'})]],
    [[drop('alien',-5.8,-116.2),drop('alien',7.2,-115.6,{at:0.8})],
     [go('alien',-4.6,-117.6,[-13.3,-119.1]),drop('capitan',5,-117.8,{at:1}),go('alien',8.4,-116,[16.9,-122],{at:1.6})],
     [drop('alien',-2.8,-116.8),drop('alien',4.6,-117.2,{at:0.6}),go('capitan',-6.6,-117.4,[-15.1,-119.7],{at:1.4})]],
    // Muelle: zombis que salen de los contenedores, del agua y de bajo la carga.
    [[go('zombi',0,0,[32.6,-143.2]),go('obrero',0,0,[42,-137.4],{at:1.2}),crawl('zombi',29.2,-150.8,{at:0.6}),civ('capataz',23.8,-134.4,[44.1,-146.4],{at:2.6,via:[34.3,-138.2]})],
     [go('zombi',0,0,[28.6,-142.6]),go('zombi',0,0,[32.6,-143.2],{at:0.8}),crawl('zombi',25.9,-150.8,{at:1.4}),go('electrico',0,0,[39.8,-141.8],{at:2}),go('obrero',0,0,[46,-142],{at:2.6})],
     [crawl('zombi',28,-150.8),crawl('electrico',26.6,-150.8,{at:0.5}),go('obrero',0,0,[44,-136],{at:1}),go('obrero',0,0,[46.6,-141],{at:1.8}),go('zombi',0,0,[32.6,-143.2],{at:2.2}),civ('oficinista',31.7,-149.6,[43.2,-147],{at:1.4,via:[33.4,-143.4]})]],
    [[go('zombi',0,0,[58.6,-137]),go('obrero',0,0,[74,-140],{at:0.8}),crawl('zombi',62,-150.8,{at:1.2}),go('zombi',0,0,[61.2,-136.2],{at:1.8})],
     [go('zombi',0,0,[66,-142.4],{fall:true}),go('zombi',0,0,[69.2,-146.8],{at:0.3}),go('zombi',0,0,[69.4,-146.2],{at:0.5}),go('electrico',0,0,[72,-147.4],{at:2}),civ('estibador',54.8,-134.5,[68.8,-133.6],{at:2.4,via:[63.3,-136.8]})],
     [go('electrico',0,0,[62.8,-135.8]),go('obrero',0,0,[74,-142],{at:0.6}),go('obrero',0,0,[74,-138.4],{at:1.4}),crawl('zombi',57.4,-150.8,{at:0.4}),crawl('zombi',62.6,-150.8,{at:1}),go('zombi',0,0,[58.6,-137],{at:2})]],
    [[go('zombi',0,0,[93,-141.4]),go('zombi',0,0,[96.2,-143.2],{at:0.6}),crawl('electrico',86.8,-150.8,{at:1.2}),go('obrero',0,0,[105,-142.6],{at:1.8})],
     [go('obrero',0,0,[104,-147]),go('obrero',0,0,[106,-140.6],{at:0.7}),go('zombi',0,0,[93.2,-142.6],{at:0.4}),go('electrico',0,0,[97.6,-143],{at:1.4}),civ('secretaria',84.8,-134.7,[105.8,-138.9],{at:2,via:[93.8,-139.9]})],
     [go('zombi',0,0,[91,-142.2]),go('zombi',0,0,[95.2,-143],{at:0.4}),crawl('zombi',91.6,-150.8,{at:0.8}),go('obrero',0,0,[107,-144],{at:1.2}),go('obrero',0,0,[108,-148],{at:1.8}),go('electrico',0,0,[96,-141.6],{at:2.4}),go('mole',0,0,[93.2,-142.6],{at:3}),civ('cocinera',84.4,-147.8,[92.7,-136],{at:1.4,mode:'hands'})]],
    // Barco: robots. En la proa solo queda Leviatán.
    [[go('robot',123.8,-172.8,[118.7,-177.9]),up('robot',120.2,-169.6,{at:0.8}),go('robot',122.2,-175,[118.3,-177.8],{at:1.4}),drop('robot',126.4,-172.6,{at:2})],
     [drop('robot',116.8,-173.6),go('robot',126.8,-169.6,[118.9,-177.5],{at:0.6}),go('robot',128.8,-174.6,[117.8,-176.5],{at:1.2}),civ('estibador',113.3,-174.7,[119,-177.6],{at:1.8,via:[122.1,-173.9]})],
     [go('centinela',122.4,-172.8,[119.2,-178.3]),up('robot',120.2,-169.6,{at:1}),drop('robot',129.8,-169.4,{at:1.8}),drop('robot',126.4,-174,{at:2.4})]],
    [[up('robot',134.9,-172.8),go('robot',151.6,-168.2,[151.6,-178.6],{y:D+3,at:0.7}),go('robot',139.8,-168.8,[149,-175.2],{at:1.3}),civ('capataz',146.8,-178,[148.6,-166.2],{at:2,via:[148,-173.4]})],
     [go('robot',151.6,-174.2,[151.6,-163],{y:D+3}),go('ojo',151.4,-167.2,[151.4,-180],{y:D+6,at:0.6}),up('robot',146.3,-168.4,{at:1.1}),drop('robot',138.4,-174.2,{at:1.6}),go('robot',141.4,-170.8,[149,-175.2],{at:2.2})],
     [go('guardian',140.4,-171.2,[148.4,-174.9]),go('robot',151.6,-165.8,[151.6,-178.6],{y:D+3,at:0.8}),drop('robot',137.2,-169,{at:1.6}),go('robot',151.4,-174.2,[151.4,-163.8],{y:D+6,at:2.2})]],
    [[drop('robot',151.8,-170,{y:D+3}),go('robot',151.6,-173.8,[151.6,-184.2],{y:D+3,at:0.6}),go('robot',151.4,-169.2,[151.4,-162.8],{y:D+6,at:1.2}),drop('robot',151.8,-175.6,{y:D+3,at:1.8})],
     [go('robot',151.6,-168.6,[151.6,-163],{y:D+3}),go('ojo',151.4,-175.2,[151.4,-164],{y:D+6,at:0.4}),drop('robot',151.8,-172.8,{y:D+3,at:0.9}),go('robot',151.6,-177.2,[151,-183.6],{y:D+3,at:1.6}),civ('oficinista',151.6,-184.2,[151.6,-163],{y:D+3,at:1.2,via:[151.6,-173]})],
     [drop('centinela',151.8,-172.4,{y:D+3}),drop('robot',151.8,-168.2,{y:D+3,at:1.4}),go('robot',151.6,-175.8,[151,-183],{y:D+3,at:2}),drop('robot',151.8,-177,{y:D+3,at:2.6}),go('robot',151.4,-170.6,[151.4,-163.4],{y:D+6,at:3})]],
    [],
    [],
    []];
  // Qué piezas hay que arrancar en cada parada de la proa.
  const STAGES=[['podL','podR','cannon'],['claw','plateL','plateR'],['visor','core']];
  // Rompibles: [qué, x, z, y, premio]
  const ITEMS=[
    [['barril',-3,-7.6],['barril',4.4,-13.2],['cajon',2,-10.6,0,'balas'],['cajon',-3,-12.8,0,'moneda'],['armas',9.2,-15,3.84,'escopeta'],['cajon',-10.8,-6.2,0,'vida'],['barril',-12.8,-15.1,3.84]],
    [['cajon',-2.6,-34.2,0,'moneda'],['cajon',2.2,-40.8,0,'balas'],['barril',-9.8,-38],['barril',7.2,-34.2],['armas',10,-38,0,'granada'],['cajon',-5,-29,0,'vida']],
    [['barril',1.6,-59.8],['barril',9.2,-58.6],['barril',10.6,-59.1],['cajon',4.6,-60,0,'balas'],['armas',-1.4,-58.8,0,'sabueso'],['cajon',7.2,-55,0,'vida'],['cajon',-1.6,-61.4,3.72,'moneda']],
    [['barril',11.2,-86.8],['barril',14.6,-78.8],['cajon',8.2,-74.8,0,'balas'],['cajon',5.2,-89.6,0,'moneda'],['armas',12.4,-88.6,0,'escopeta'],['cajon',5.6,-91.8,2.64,'vida']],
    [['barril',0,-103.6],['barril',6.2,-104.8],['cajon',2.4,-94.8,0,'balas'],['cajon',-7.8,-99.4,0,'vida'],['armas',7.2,-96.2,0,'granada'],['cajon',-4.8,-105.2,0,'moneda']],
    [['barril',-7.2,-118.2],['barril',6.8,-118.2],['cajon',-2,-114.4,0,'vida'],['cajon',5.4,-114.4,0,'balas'],['armas',7.6,-115.4,0,'sabueso'],['cajon',-3.6,-114,0,'granada']],
    [['barril',31.8,-137.2],['barril',36.2,-144],['barril',27.4,-140.8],['cajon',23.2,-145.2,0,'balas'],['cajon',34.2,-135.8,0,'vida'],['armas',27.8,-136.2,0,'escopeta'],['cajon',41.8,-144.2,0,'moneda']],
    [['barril',58.2,-143.2],['barril',61.4,-136.8],['barril',65.8,-140.2],['cajon',53.8,-144.8,0,'balas'],['cajon',57.8,-135.6,0,'moneda'],['armas',64.2,-148.2,0,'granada'],['cajon',56.2,-148.6,0,'vida']],
    [['barril',89.4,-145.6],['barril',94.4,-140],['barril',96.8,-147.6],['cajon',84.6,-143.2,0,'balas'],['cajon',92.6,-137.6,0,'vida'],['armas',86.4,-146.8,0,'sabueso'],['cajon',99.8,-141.2,0,'moneda']],
    [['barril',125.8,-171.2,D],['barril',119.4,-174.8,D],['cajon',115.8,-173.4,D,'balas'],['cajon',131.2,-168.8,D,'vida'],['armas',115.8,-168.8,D,'escopeta'],['barril',133,-170,D]],
    [['barril',137.8,-171.8,D],['barril',142.4,-174.8,D],['cajon',135.2,-168.8,D,'balas'],['cajon',143.2,-170.2,D,'vida'],['armas',136.8,-175.6,D,'sabueso'],['barril',148.4,-174.2,D]],
    [['barril',151.8,-171.4,D+3],['barril',151.6,-173.2,D+6],['cajon',151.8,-167,D+3,'vida'],['armas',151.8,-176.6,D+3,'sabueso'],['cajon',151.6,-177,D+6,'balas']],
    [['armas',173.8,-182.8,D,'sabueso'],['cajon',177.8,-183.8,D,'vida'],['cajon',181.6,-182,D,'balas']],
    [['armas',187.4,-184,D,'sabueso'],['cajon',184.8,-184.8,D,'vida'],['cajon',186.4,-184.4,D,'balas']],
    [['armas',192.4,-182.6,D,'sabueso'],['cajon',189.4,-182.4,D,'vida'],['cajon',186.4,-182.4,D,'balas']]];
  const LOOT={balas:'Munición',vida:'Botiquín',granada:'Granadas',moneda:'Monedas',escopeta:'Cartuchos',sabueso:'Misiles Sabueso'};
  const FINE=25,SAVED=20,PURSE=30; // monedas: multa por inocente, rescate y caja
  let serial=1;

  function arsenal(golden){return GUNS.map(g=>golden&&GOLD[g.id]?{...g,...GOLD[g.id],slot:g.id}:{...g,slot:g.id});}
  function create(o={}){
    const guns=arsenal(o.golden),s={mode:'play',stop:0,phase:'fight',leg:0,age:0,time:0,clock:0,hp:100,cover:0,hide:false,grace:0,cursor:{x:480,y:270},gun:0,guns,clips:guns.map(g=>g.clip),reserve:guns.map(g=>g.start??Infinity),cool:0,reload:0,reloading:0,recoil:0,heat:0,
      grenades:4,score:0,coins:0,known:{},innocent:0,rescued:0,kills:0,heads:0,shots:0,landed:0,combo:0,comboAge:0,best:0,enemies:[],civils:[],shells:[],rockets:[],loot:[],items:[],glass:[],queue:[],wave:0,rest:.6,side:0,slide:0,wrecked:[],debris:[],police:[],fall:null,giant:null,boss:null,events:[],shotSerial:0,shake:0,slow:0,seed:o.seed||7,
      scale:{health:1,boss:1,damage:1,speed:1,reload:1},kit:{damage:1,rate:1,armor:1},god:false,resources:false,hitDirection:0,hitAt:-9};
    Object.assign(s.scale,o.scale);enter(s,o.stop||0,true);return s;
  }
  const rnd=s=>{s.seed=(s.seed*16807+11)%2147483647;return(s.seed%100000)/100000;};
  const emit=(s,id,data)=>s.events.push({id,...data});
  // ── Puesto ── Cap no camina por la zona: pisa su sitio y solo se corre a un lado u otro de la cobertura.
  const STEP=1.15,PACE=2.5,DODGE=.55,reaches=[];
  // Hasta dónde llega a cada lado sin meterse en una pared, de pie y agachado.
  function reach(stop){return reaches[stop]??=(()=>{const p=W.STOPS[stop].p,yaw=W.aim(p,W.STOPS[stop].look).yaw,far=k=>max(0,min(STEP,...[0,-.8].map(y=>W.hit([p[0],p[1]+y,p[2]],[cos(yaw)*k||1e-9,1e-9,sin(yaw)*k||1e-9],STEP+.5,W.near(stop))).map(t=>t===Infinity?STEP:t-.5)));return[-far(-1),far(1)];})();}
  const beside=(s,p,yaw)=>[p[0]+cos(yaw)*s.side,p[1],p[2]+sin(yaw)*s.side];
  function sidestep(s,want,dt){const [lo,hi]=reach(s.stop),pace=PACE*(s.cover>.5?.55:1),v=clamp(Number(want)||0,-1,1)*pace;s.slide=lerp(s.slide,v,1-Math.exp(-dt*13));const before=s.side;s.side=clamp(s.side+s.slide*dt,lo,hi);if(s.side===lo&&s.slide<0||s.side===hi&&s.slide>0)s.slide=0;
    s.paces=(s.paces||0)+abs(s.side-before);if(s.paces>.62){s.paces=0;emit(s,'sidestep',{to:Math.sign(s.slide)});}}
  // ── Cámara ── la misma para apuntar, para dibujar y para los indicadores.
  function pose(s){
    let p,look,walk=0;if(s.phase==='walk'){const leg=W.legs[s.stop],q=leg.at(ease(s.leg)*.35+s.leg*.65);p=q.p.slice();look=q.look;walk=min(1,s.leg*9,(1-s.leg)*9);}else{p=W.STOPS[s.stop].p.slice();look=W.STOPS[s.stop].look;}
    const a=W.aim(p,look);p=beside(s,p,a.yaw);const steps=s.phase==='walk'?s.leg*W.legs[s.stop].length*2.5:0,c=ease(s.cover),k=s.shake*s.shake;
    return{x:p[0]+cos(a.yaw)*.035*sin(steps)*walk,y:p[1]-.80*c+.055*abs(sin(steps))*walk+.012*sin(s.age*1.5),z:p[2]+sin(a.yaw)*.035*sin(steps)*walk,yaw:a.yaw+(s.cursor.x-480)/480*.055+.012*k*sin(s.age*61),pitch:a.pitch+(270-s.cursor.y)/270*.035-.05*c+.004*s.recoil+.014*k*sin(s.age*53),roll:.010*sin(steps)*walk-.007*s.slide+.012*k*sin(s.age*47),fov:zoom(s)};
  }
  // En el puesto la lente se cierra y acerca a la tropa; al correr, y ante los dos gigantes, se abre.
  const WIDE=.87,CLOSE=[.79,WIDE,WIDE,.76,.80,WIDE,.74,.74,.74,.81,.74,.76,WIDE,WIDE,WIDE];
  const zoom=s=>lerp(WIDE,CLOSE[s.stop],s.phase==='walk'?1-ease(s.leg*legTime(s.stop)/.6):ease(s.clock/.6));
  const lens=s=>E.camera(pose(s));
  const screen=(s,x,y,z)=>E.project(lens(s),x,y,z,960,540);
  function rayAt(s,x,y){return E.ray(lens(s),x/480-1,1-y/270);}

  // ── Paradas ──
  function enter(s,stop,first=false){
    s.stop=stop;s.phase='fight';s.leg=0;s.gate=0;s.debris=s.debris.filter(d=>stop<7);s.side=0;s.slide=0;s.wave=0;s.clock=0;s.rest=first?.8:.35;s.queue=[];s.shells=[];s.enemies=s.enemies.filter(n=>n.hp<=0);s.civils=s.civils.filter(n=>n.left);
    s.items=(ITEMS[stop]||[]).map(([kind,x,z,y=0,loot])=>({id:serial++,kind,x,z,y:y||(stop>8?D:0),loot,hp:kind==='barril'?2:kind==='armas'?3:2,maxHp:3}));s.glass=W.GLASS.filter(g=>g.stop===stop).map(g=>({...g,broken:false}));
    if(stop>=2&&stop<6&&!s.giant)s.giant={mode:'idle',t:0,side:1,hp:150*s.scale.boss,maxHp:150*s.scale.boss,wait:2.5,rise:stop===2?0:1,dead:false};
    if(stop>=3&&stop<6&&!s.police.length)s.police=[[-4.4,-109.8],[-8.6,-110.6],[3.6,-110.4],[7.2,-109.6],[12,-109.4],[-1,-111.6]].map(([x,z],i)=>({id:serial++,kind:i%2?'antidisturbios':'policia',x,y:0,z,t:rnd(s)*3,state:'aim',age:0}));
    if(stop>5){s.police=[];s.giant=null;}
    if(stop>=12){if(!s.boss)s.boss=makeBoss(s,stop);s.boss.stage=stop-12;s.boss.wait=1.6;s.boss.move={id:stop===12&&s.boss.rise<1?'rise':'roar',t:0};}
    if(!first)emit(s,'stop',{stop,scene:floor(stop/3),fresh:stop%3===0});
    // Cada escena nueva repone un poco: nunca se llega seco.
    if(!first&&stop%3===0){s.hp=min(100,s.hp+35);s.grenades=min(9,s.grenades+2);s.guns.forEach((g,i)=>{if(g.pack)s.reserve[i]=max(s.reserve[i],g.start);});}
  }
  function makeBoss(s,stop){const parts={};for(const p of J.PARTS){const stage=STAGES.findIndex(l=>l.includes(p.id)),dead=stage<stop-12,hp=p.hp*s.scale.boss;parts[p.id]={id:p.id,name:p.name,hp:dead?0:hp,max:hp,dead,hurt:0};}return{rise:stop===12?0:1,parts,move:{id:'idle',t:0},wait:2,stun:0,phase:1,stage:0,down:0,fired:0,next:0};}
  function rescale(s,health,boss){const h=health/s.scale.health,b=boss/s.scale.boss;if(abs(h-1)>1e-6)for(const n of s.enemies){n.hp*=h;n.maxHp*=h;}if(abs(b-1)>1e-6){if(s.giant){s.giant.hp*=b;s.giant.maxHp*=b;}if(s.boss)for(const p of Object.values(s.boss.parts)){p.hp*=b;p.max*=b;}}s.scale.health=health;s.scale.boss=boss;}

  // ── Aparición ──
  function spawn(s,q){
    const from=q.from||[q.x,q.z],base=q.y??(s.stop>8?D:0);
    const eye=W.STOPS[s.stop],yaw=W.aim(eye.p,eye.look).yaw,west=(q.x-eye.p[0])*cos(yaw)+(q.z-eye.p[2])*sin(yaw)>0; // quien está a la derecha mira a la izquierda: siempre hacia Cap
    if(q.civil){s.civils.push({west,id:serial++,civil:true,kind:q.k,x:from[0],y:base,z:from[1],goal:[q.x,q.z],door:from.slice(0,2),route:q.via?[q.via,[q.x,q.z]]:[[q.x,q.z]],mode:q.mode||'run',state:'run',t:0,age:0,hp:1,flip:false});return;}
    const k=KINDS[q.k],hp=k.hp*s.scale.health,n={west,id:serial++,kind:q.k,how:q.how,x:from[0],y:q.from?.length===3?q.from[1]:base,z:q.from?.length===3?q.from[2]:from[1],goal:[q.x,q.how==='fly'?q.y:base,q.z],home:[q.x,q.z],hp,maxHp:hp,state:'enter',t:0,anim:'advance',frame:0,sink:0,hurt:0,shot:0,flip:false,hold:.3+rnd(s)*.7,phase:rnd(s)*6,big:(k.big||1)*HERO,sight:true,alert:true,active:true};
    if(q.how==='rise'){n.sink=1.75;n.anim='rise';}
    if(q.how==='drop'){n.y=base+9;n.anim='drop';n.vy=0;}
    if(q.how==='climb'){n.anim='rise';}
    if(q.how==='fly')n.anim='run';
    if(q.fall)n.pinned=true;
    // Bajo techo entran por la puerta del muelle: la persiana se levanta para ellos.
    if(q.how==='fly'&&W.STOPS[s.stop].roof)s.gate=s.gate||.01;
    s.enemies.push(n);if(k.chief)emit(s,'chief',{kind:q.k,name:k.chief});
  }
  // El bidón que levanta la Mole, sobre su cabeza: se le puede reventar encima.
  const kegAt=n=>[n.x,n.y-n.sink+2.22*n.big,n.z];
  // El gancho de la segunda grúa: la carga cuelga hasta que alguien lo rompe o se rompe solo.
  const HOOK=[66.6,10,-144.6,1.1],hung=s=>s.stop===7&&s.phase==='fight'&&!s.fall,hookable=s=>hung(s)&&s.wave>=1;
  function snap(s){s.fall={t:0,dur:.9,x:HOOK[0],y:HOOK[1]-3.7,z:HOOK[2]};emit(s,'snap',{});}
  function eyeOf(s){const q=s.phase==='walk'?W.legs[s.stop].at(s.leg):W.STOPS[s.stop];return s.side?beside(s,q.p,W.aim(q.p,q.look).yaw):q.p;}
  // Rayo contra los cuerpos sólidos cercanos a la parada.
  const wall=(s,o,d,far)=>W.hit(o,d,far,s.phase==='walk'?W.solids:W.near(s.stop));
  // Un zombi rodea lo que tiene delante: prueba rumbos cada vez más abiertos.
  function wander(s,n,tx,tz){const base=Math.atan2(tz-n.z,tx-n.x);if((n.turnAt||0)<s.time||n.turn===undefined){n.turnAt=s.time+.22;n.turn=0;for(const off of [0,.5,-.5,.95,-.95,1.4,-1.4]){const a=base+off,o=[n.x,n.y+.45,n.z];if([-.34,.34].every(side=>W.hit([o[0]-sin(a)*side,o[1],o[2]+cos(a)*side],[cos(a),0.0001,sin(a)],1.3,W.near(s.stop))===Infinity)){n.turn=off;break;}}}return base+n.turn;}
  // El contenedor caído no se atraviesa: se sale por la puerta abierta o se rodea por tierra.
  function detour(s,n){const f=s.fall;if(!f||s.stop!==7||f.t<f.dur||n.x<f.x-2.4)return null;if(n.z<f.z+6.9)return[abs(n.x-f.x)<2.2?f.x+1.2:f.x+3.6,0,f.z+7.6];return[f.x-3.4,0,f.z+7.4];}
  function attackers(s){let c=0;for(const n of s.enemies)if(n.hp>0&&n.state==='aim'&&n.deadly)c++;return c;}
  function set(n,state,anim){n.state=state;n.t=0;if(anim&&n.anim!==anim){n.anim=anim;n.frame=0;}}
  function chest(n){return[n.x,n.y-n.sink+1.15*n.big,n.z];}

  // ── Disparos del enemigo ── `true` viaja a la cara; si no, pasa rozando.
  function shell(s,n,kind,o={}){
    const e=eyeOf(s),hits=o.hits??true,view=pose(s).yaw,reach=n?(n.west?-1:1)*(look(n)==='centinela'?1.13:.56)*n.big:0,a=o.from||[n.x+cos(view)*reach,n.y-n.sink+1.05*n.big,n.z+sin(view)*reach],side=(rnd(s)<.5?-1:1)*(.9+rnd(s)*1.3),yaw=W.aim(a,e).yaw,to=hits?[e[0],e[1]-.18,e[2]]:[e[0]+cos(yaw)*side,e[1]+rnd(s)*.9-.2,e[2]+sin(yaw)*side],l=dist(a,to),speed={bullet:62,plasma:26,rayo:34,grenade:0,missile:0,container:0}[kind];
    const b={id:serial++,kind,from:a,to,t:0,dur:o.dur||max(.12,l/(speed||30)),hits,dmg:o.dmg??KINDS[n?.kind]?.dmg??10,x:a[0],y:a[1],z:a[2],hp:o.hp||0,arc:o.arc||0,by:n?.id,side:s.side,seed:rnd(s)*9,...o.extra};
    // La bala que falla sigue de largo; la que acierta muere en el cazador.
    if(!hits&&kind!=='container'&&kind!=='grenade'){b.to=a.map((v,i)=>v+(to[i]-v)*1.35);b.dur*=1.35;}
    s.shells.push(b);return b;
  }
  function hurt(s,amount,from,kind){
    if(s.god||s.grace>0||s.mode!=='play'||s.respawnProtection>0)return false;
    const e=eyeOf(s),a=W.aim(e,W.STOPS[s.stop].look).yaw,dx=from?(from[0]-e[0])*cos(a)+(from[2]-e[2])*sin(a):0;
    s.hp=max(0,s.hp-amount*s.scale.damage/s.kit.armor);s.grace=.42*(s.graceScale||1);s.hitDirection=-Math.sign(dx)||0;s.hitAt=s.time;s.shake=min(1,s.shake+.42);s.combo=0;emit(s,'hurt',{kind,amount});
    if(s.hp<=0){s.mode='down';s.cause=kind;emit(s,'down',{cause:kind});}return true;
  }
  const covered=s=>s.cover>.55,AHEAD=9.5; // a cuántos metros de Cap revienta un contenedor lanzado
  function land(s,b){ // llega el proyectil
    if(b.kind==='container'){boom(s,b.to,2.4,0,{quiet:true});emit(s,'crash',{x:b.to[0],y:b.to[1],z:b.to[2]});s.shake=min(1,s.shake+(b.target===undefined?.7:.35));wreck(s,b,b.to,true);
      if(b.target!==undefined){if(!s.wrecked.includes(b.target)){s.wrecked.push(b.target);emit(s,'patrol',{i:b.target,x:b.to[0],z:b.to[2]});for(const p of s.police)if(p.state!=='down'&&hypot(p.x-b.to[0],p.z-b.to[2])<5){p.state=rnd(s)<.5?'down':'flee';p.age=0;}}}
      else if(!covered(s))hurt(s,24,b.from,'Contenedor');else emit(s,'cover',{});return;}
    if(b.kind==='grenade'||b.kind==='missile'){boom(s,b.to,2,0,{quiet:true});if(b.hits&&b.kind==='grenade'&&abs(s.side-b.side)>1.05){emit(s,'whiz',{dodge:true});return;}if(b.hits&&!covered(s))hurt(s,b.dmg,b.from,b.kind==='missile'?'Misil':'Granada');else if(b.hits)emit(s,'cover',{});return;}
    if(!b.hits){emit(s,'whiz',{});return;}
    // Iba a donde Cap estaba al apretar el gatillo: si ya se corrió, pasa de largo.
    if(abs(s.side-b.side)>DODGE){s.dodged=(s.dodged||0)+1;emit(s,'whiz',{dodge:true});return;}
    if(covered(s)){emit(s,'cover',{});return;}
    hurt(s,b.dmg,b.from,b.kind==='bullet'?'Disparo':b.kind==='rayo'?'Descarga':'Plasma');
  }
  // Un contenedor reventado: las planchas salen despedidas y se quedan tendidas; el resto, aplastado, no tapa la vista.
  function wreck(s,b,at,flat){
    const low=s.stop>8?D:0;for(let i=0;i<6;i++){const a=i/6*2*PI+rnd(s),v=2.4+rnd(s)*3;s.debris.push({id:serial++,kind:'plancha',x:at[0]+cos(a),y:max(low+.6,at[1]),z:at[2]+sin(a)*.6-.6,vx:cos(a)*v,vy:3+rnd(s)*3.4,vz:min(1,sin(a)*v)-1,low,yaw:a,turn:rnd(s)*6,spin:4+rnd(s)*6,tint:b.tint||0,age:0});}
    if(flat)s.debris.push({id:serial++,kind:'aplastado',x:at[0],y:low,z:at[2],yaw:1.2+rnd(s)*.7,tint:b.tint||0,age:0});
    while(s.debris.length>21)s.debris.shift();
  }
  function scraps(s,dt){for(const d of s.debris){d.age+=dt;if(d.kind!=='plancha'||d.still)continue;d.vy-=12*dt;d.x+=d.vx*dt;d.y+=d.vy*dt;d.z+=d.vz*dt;d.turn+=d.spin*dt;if(d.y<=d.low+.06){d.y=d.low+.06;if(d.vy<-3){d.vy*=-.28;d.spin*=.4;d.vx*=.5;d.vz*=.5;}else d.still=true;}}}
  // Explosión: daña enemigos, rompibles y piezas de los gigantes. Nunca a los inocentes.
  function boom(s,at,r,dmg,o={}){
    emit(s,o.quiet?'burst':'boom',{x:at[0],y:at[1],z:at[2],r});if(!dmg)return;s.shake=min(1,s.shake+.30);
    for(const n of [...s.enemies])if(n.hp>0){const d=dist(at,chest(n));if(d<r)wound(s,n,dmg*(1-.55*d/r),{blast:true});}
    for(const i of [...s.items])if(i.hp>0&&hypot(i.x-at[0],i.y+.4-at[1],i.z-at[2])<r*.8)smash(s,i,9);
    for(const g of s.glass)if(!g.broken&&hypot(g.x-at[0],g.y+g.h/2-at[1],g.z-at[2])<r)shatter(s,g);
    const giant=giantPose(s);if(giant&&giantOpen(s))for(const [id,q]of Object.entries(giant.spots))if(dist(at,q)<r+q[3]){strikeGiant(s,dmg,id);break;}
    const boss=bossPose(s);if(boss){let best=null,b=Infinity;for(const [id,q]of Object.entries(boss.spots)){const d=dist(at,q)-q[3];if(d<r*.6&&d<b&&s.boss.parts[id]&&!s.boss.parts[id].dead&&STAGES[s.boss.stage]?.includes(id)){b=d;best=id;}}if(best)strikeBoss(s,best,dmg);}
  }
  function kill(s,n,o){
    n.hp=0;n.sink=min(n.sink,.2);n.pinned=false;set(n,'dead',KINDS[n.kind].air||look(n)==='centinela'?'back':o.blast||rnd(s)<.5?'back':'side');n.age=0;n.vy=0;s.kills++;s.combo++;s.comboAge=3.2;s.best=max(s.best,s.combo);if(o.head)s.heads++;
    const k=KINDS[n.kind];if(k.sniper)s.known.sniper=true;const points=Math.round((k.points+(o.head?60:0))*(1+min(1.5,.1*(s.combo-1))));s.score+=points;emit(s,'kill',{kind:look(n),x:n.x,y:n.y+1.4,z:n.z,head:!!o.head,points});
    if(k.chief){n.keg=0;s.shake=1;emit(s,'chiefDown',{name:k.chief,x:n.x,y:n.y+1,z:n.z});for(const [i,kind]of['vida','balas','granada'].entries())drop_(s,n.x+(i-1)*.9,n.y+1,n.z,kind);return;}
    if(rnd(s)<.17)drop_(s,n.x,n.y+.9,n.z,['balas','moneda','balas','granada','vida'][floor(rnd(s)*5)]);
  }
  function wound(s,n,dmg,o={}){if(n.hp<=0)return;const k=KINDS[n.kind];if(k.shield&&!o.head&&!o.blast&&!n.open&&n.state!=='fire'){dmg*=.18;emit(s,'shield',{x:n.x,y:n.y+1,z:n.z});}else emit(s,'flesh',{kind:look(n),x:o.x??n.x,y:o.y??n.y+1,z:o.z??n.z});
    n.hp-=dmg;n.hurt=.16;if(n.hp<=0){kill(s,n,o);return;}
    // Un golpe fuerte corta la puntería; a los grandes les hace falta más.
    if((o.head||o.blast||dmg>=n.maxHp*.3)&&n.state!=='enter'&&!n.stagger){n.stagger=k.chief?3.6:1.4;n.keg=0;set(n,'hit','hit');}}
  function drop_(s,x,y,z,kind){s.loot.push({id:serial++,kind,x,y,z,t:0});}
  function smash(s,i,dmg){if(i.hp<=0)return;s.known[i.kind]=true;i.hp-=dmg;i.hurt=.12;emit(s,'chip',{x:i.x,y:i.y+.5,z:i.z,kind:i.kind});if(i.hp>0)return;s.score+=25;emit(s,'break',{kind:i.kind,x:i.x,y:i.y+.4,z:i.z});if(i.kind==='barril')boom(s,[i.x,i.y+.5,i.z],5,8);else if(i.loot)drop_(s,i.x,i.y+.6,i.z,i.loot);}
  function shatter(s,g){g.broken=true;s.score+=10;emit(s,'glass',{...g});}
  function collect(s,l){
    if(l.kind==='balas'){for(const i of [1,2])s.reserve[i]=min(999,s.reserve[i]+pouch(s.guns[i].pack*(i===1?1:.5)));}else if(l.kind==='vida')s.hp=min(100,s.hp+30);else if(l.kind==='granada')s.grenades=min(9,s.grenades+2);else if(l.kind==='moneda'){s.coins+=PURSE;emit(s,'coins',{amount:PURSE});}
    else{const i=l.kind==='escopeta'?2:3;s.reserve[i]=min(99,s.reserve[i]+pouch(s.guns[i].pack));}
    emit(s,'loot',{kind:l.kind,name:LOOT[l.kind]});
  }

  // ── Disparo del cazador ──
  // Cuerpo de pie mirando a la cámara: cruza el rayo con su plano. Devuelve {t, head} o null.
  function body(o,d,n,big=1){const dx=n.x-o[0],dz=n.z-o[2],l=hypot(dx,dz)||1,nx=dx/l,nz=dz/l,den=d[0]*nx+d[2]*nz;if(den<=.02)return null;const t=l/den,x=o[0]+d[0]*t-n.x,z=o[2]+d[2]*t-n.z,at=n.anim==='run'?0:n.west?-1:1,u=x*-nz+z*nx-(look(n)==='centinela'?0:.09*at*big),v=(o[1]+d[1]*t-(n.y-(n.sink||0)))/big,lying=n.low?.8:1;if(look(n)==='centinela')return v>-.05&&v<2.12&&abs(u)<(v<1?.86:.98)*big?{t,head:abs(u-.42*at*big)<.32*big&&v>1.14&&v<1.72,u,v}:null;if(v<-.05||v>TALL*lying+.06)return null;const w=(v>1.18*lying?.43:.50)*big;return abs(u)<w?{t,head:v>1.20*lying,u,v}:null;}
  const ball=(o,d,q)=>{const x=q[0]-o[0],y=q[1]-o[1],z=q[2]-o[2],b=x*d[0]+y*d[1]+z*d[2],c=x*x+y*y+z*z-b*b;return b>0&&c<q[3]*q[3]?b-Math.sqrt(q[3]*q[3]-c):null;};
  function giantPose(s){const g=s.giant;if(!g||g.gone||g.rise<=0)return null;if(g.stamp!==s.time||!g.view){g.stamp=s.time;g.view=J.giant(g,s.time);}return g.view;}
  function bossPose(s){const b=s.boss;if(!b||b.gone)return null;if(b.stamp!==s.time||!b.view){b.stamp=s.time;b.view=J.leviathan(b,s.time,eyeOf(s));}return b.view;}
  const giantOpen=s=>!!s.giant&&!s.giant.dead&&s.stop===5;
  // Lo primero que toca el rayo. Lo sólido del mundo tapa; los inocentes también cuentan.
  function trace(s,o,d){
    let best={t:wall(s,o,d,320),type:'wall'};const put=(t,type,ref,more)=>{if(t!==null&&t>.2&&t<best.t)best={t,type,ref,...more};};
    for(const n of s.enemies)if(n.hp>0&&n.sink<1.55){const h=body(o,d,n,n.big);if(h)put(h.t,'enemy',n,{head:h.head});if(n.keg)put(ball(o,d,[...kegAt(n),.8]),'keg',n);}
    if(hookable(s))put(ball(o,d,HOOK),'hook',s);
    for(const n of s.civils)if(!n.left&&n.state!=='down'){n.low=n.mode==='cower'&&n.state==='hold';const h=body(o,d,n,HERO);if(h)put(h.t,'civil',n);}
    for(const i of s.items)if(i.hp>0)put(ball(o,d,[i.x,i.y+.45,i.z,.56]),'item',i);
    for(const l of s.loot)put(ball(o,d,[l.x,l.y,l.z,.6]),'loot',l);
    for(const g of s.glass)if(!g.broken){const axis=g.face==='s'?2:0,t=((axis===2?g.z:g.x)-o[axis])/d[axis];if(t>0&&t<best.t+.4){const a=axis===2?o[0]+d[0]*t-g.x:o[2]+d[2]*t-g.z,y=o[1]+d[1]*t-g.y;if(abs(a)<g.w/2&&y>0&&y<g.h)best={t,type:'glass',ref:g};}}
    for(const b of s.shells)if(b.hp>0)put(ball(o,d,[b.x,b.y,b.z,b.kind==='container'?2.6:b.kind==='missile'?.95:.7]),'shell',b);
    const g=giantPose(s);if(g&&!s.giant.dead)for(const [id,q]of Object.entries(g.spots))put(ball(o,d,q),'giant',id,{q});
    const b=bossPose(s);if(b&&!s.boss.dead){for(const [id,q]of Object.entries(b.spots)){const t=ball(o,d,q);
      // Una pieza que todavía no toca protege a las de detrás, pero la activa gana si está al lado.
      if(t!==null&&t<best.t)if(STAGES[s.boss.stage]?.includes(id)||best.type!=='boss')best={t,type:'boss',ref:id,q};}}
    best.x=o[0]+d[0]*min(best.t,320);best.y=o[1]+d[1]*min(best.t,320);best.z=o[2]+d[2]*min(best.t,320);return best;
  }
  function apply(s,h,dmg,o={}){ // devuelve si acertó en algo que cuenta
    const at={x:h.x,y:h.y,z:h.z};
    if(h.type==='enemy'){wound(s,h.ref,dmg*(h.head?KINDS[h.ref.kind].head:1),{head:h.head,...at,...o});return true;}
    if(h.type==='civil'){innocent(s,h.ref);return false;}
    if(h.type==='item'){smash(s,h.ref,dmg);return true;}
    if(h.type==='hook'){emit(s,'metal',at);snap(s);s.score+=250;return true;}
    if(h.type==='keg'){const n=h.ref;n.keg=0;boom(s,kegAt(n),3.4,5);s.score+=200;emit(s,'keg',at);if(n.hp>0){n.stagger=0;wound(s,n,17,{blast:true});}return true;}
    if(h.type==='loot'){h.ref.taken=true;return true;}
    if(h.type==='glass'){shatter(s,h.ref);return false;}
    if(h.type==='shell'){h.ref.hp-=dmg;h.ref.hurt=.1;emit(s,'metal',at);if(h.ref.hp<=0){h.ref.dead=true;s.score+=80;boom(s,[h.ref.x,h.ref.y,h.ref.z],2.2,0,{quiet:true});if(h.ref.kind==='container')wreck(s,h.ref,[h.ref.x,h.ref.y,h.ref.z],false);if(h.ref.keg)boom(s,[h.ref.x,h.ref.y,h.ref.z],4,8);emit(s,'intercept',at);}return true;}
    if(h.type==='giant'){emit(s,'flesh',{kind:'coloso',...at});if(giantOpen(s))strikeGiant(s,dmg*(h.ref==='head'?1.7:1),h.ref,at);else emit(s,'far',{});return true;}
    if(h.type==='boss'){emit(s,'metal',at);if(STAGES[s.boss.stage]?.includes(h.ref))strikeBoss(s,h.ref,dmg,at);return true;}
    if(h.t<300)emit(s,'dust',at);return false;
  }
  function innocent(s,n){
    n.state='down';n.t=0;n.age=0;s.innocent++;const fine=min(FINE*s.innocent,125);s.coins-=fine;s.score=max(0,s.score-300);s.combo=0;s.shake=min(1,s.shake+.3);emit(s,'innocent',{count:s.innocent,fine,x:n.x,y:n.y+1.6,z:n.z});emit(s,'coins',{amount:-fine});
    if(s.innocent>=5&&!s.god){s.hp=0;s.mode='down';s.cause='inocentes';emit(s,'down',{cause:'inocentes'});}
  }
  function shoot(s){
    const g=s.guns[s.gun];if(s.clips[s.gun]<=0){if(!s.reloading)startReload(s);return false;}
    if(!s.resources)s.clips[s.gun]--;s.cool=g.rate/s.kit.rate;s.recoil=min(1,s.recoil+(g.rocket?1:g.pellets?.9:g.auto?.28:.5));s.heat=min(1,s.heat+(g.auto?.16:.4));s.shotSerial++;s.shots++;s.fired=s.time;emit(s,'shot',{gun:g.id,slot:s.gun});
    if(g.rocket){const r=rayAt(s,s.cursor.x,s.cursor.y),h=trace(s,r.o,r.d),yaw=pose(s).yaw,a=[r.o[0]+cos(yaw)*.35+r.d[0],r.o[1]-.3+r.d[1],r.o[2]+sin(yaw)*.35+r.d[2]];let lock=null;
      // Sabueso: si no se apunta a nadie, busca al enemigo más cercano a la mira.
      if(h.type==='enemy')lock=h.ref;else if(h.type==='wall'){let b=170;for(const n of s.enemies)if(n.hp>0&&n.sink<1){const q=screen(s,...chest(n));if(q){const e=hypot(q.x-s.cursor.x,q.y-s.cursor.y);if(e<b){b=e;lock=n;}}}}
      s.rockets.push({id:serial++,x:a[0],y:a[1],z:a[2],from:a,to:[h.x,h.y,h.z],t:0,dur:max(.16,min(h.t,140)/52),lock,part:h.type==='boss'?h.ref:null,dmg:g.dmg*s.kit.damage,trail:[]});return true;}
    let hit=false;for(let i=0;i<(g.pellets||1);i++){const w=(g.spread||0)*(g.pellets?1:.35+s.heat),a=rnd(s)*2*PI,q=Math.sqrt(rnd(s))*w,r=rayAt(s,s.cursor.x+cos(a)*q,s.cursor.y+sin(a)*q),h=trace(s,r.o,r.d);if(apply(s,h,g.dmg*s.kit.damage))hit=true;s.trace={x:h.x,y:h.y,z:h.z,at:s.time,gun:g.id};emit(s,'tracer',{x:h.x,y:h.y,z:h.z,gun:g.id});
      // El láser atraviesa: sigue detrás del primer blanco.
      if(g.pierce&&h.type==='enemy'){const o=[h.x+r.d[0]*.4,h.y+r.d[1]*.4,h.z+r.d[2]*.4],second=trace(s,o,r.d);if(second.type==='enemy')apply(s,second,g.dmg*s.kit.damage*.7);}}
    if(hit)s.landed++;return true;
  }
  function startReload(s){const g=s.guns[s.gun];if(s.reloading||s.clips[s.gun]>=g.clip||s.reserve[s.gun]<=0){if(s.reserve[s.gun]<=0&&s.clips[s.gun]<=0&&!s.reloading){s.gun=0;emit(s,'empty',{});}return;}s.reloading=s.reload=g.reload/s.kit.rate;emit(s,'reload',{gun:g.id});}
  function select(s,i){i=(i+s.guns.length)%s.guns.length;if(i===s.gun||s.clips[i]+s.reserve[i]<=0)return false;s.gun=i;s.reloading=0;s.cool=.22;s.swap=.3;emit(s,'swap',{gun:s.guns[i].id});return true;}
  function throwGrenade(s){
    if(s.grenades<=0||s.thrown>0)return false;if(!s.resources)s.grenades--;s.thrown=.55;const r=rayAt(s,s.cursor.x,s.cursor.y),h=trace(s,r.o,r.d),far=min(h.t,70),yaw=pose(s).yaw,a=[r.o[0]-cos(yaw)*.3+r.d[0]*.6,r.o[1]-.35,r.o[2]-sin(yaw)*.3+r.d[2]*.6];
    s.rockets.push({id:serial++,limpet:true,x:a[0],y:a[1],z:a[2],from:a,to:[r.o[0]+r.d[0]*far,max(s.stop>8?D+.15:.15,r.o[1]+r.d[1]*far),r.o[2]+r.d[2]*far],t:0,dur:.42+far*.013,arc:1+far*.05,lock:h.type==='enemy'?h.ref:null,part:h.type==='boss'?h.ref:null,dmg:13*s.kit.damage,trail:[]});emit(s,'throw',{});return true;
  }

  // ── Coloso ──
  function strikeGiant(s,dmg,id,at){const g=s.giant;if(!g||g.dead)return;g.hp-=dmg;g.hurt=.12;if(g.hp>0){if((g.pain=(g.pain||0)+dmg)>24&&g.mode!=='throw'&&g.mode!=='hurt'){g.pain=0;g.mode='hurt';g.t=0;emit(s,'giantHurt',{});}return;}g.hp=0;g.dead=true;g.mode='dying';g.t=0;s.score+=3000;s.shells=s.shells.filter(b=>b.kind!=='container');s.slow=1;s.shake=1;emit(s,'giantDown',at||{});for(const n of [...s.enemies])if(n.hp>0)kill(s,n,{blast:true});s.queue=[];}
  function giantTick(s,dt){
    const g=s.giant;if(!g||g.gone)return;g.t+=dt;g.hurt=max(0,(g.hurt||0)-dt);if(s.stop>=3&&g.rise<1)g.rise=min(1,g.rise+dt*.5);
    if(g.dead){if(g.t>3.6){g.gone=true;emit(s,'giantGone',{});}return;}
    if(g.mode==='throw'){
      if(g.t>.9&&!g.held&&!g.thrown){g.held=true;g.tint=floor(rnd(s)*6);emit(s,'grab',{});}
      if(g.t>=1.98&&g.held){g.held=false;g.thrown=true;const p=giantPose(s),from=p.hand,targets=W.POLICE.map((_,i)=>i).filter(i=>!s.wrecked.includes(i)),mine=s.stop===5&&s.phase==='fight'&&(g.count=(g.count||0)+1)%3!==0;
        if(mine||!targets.length&&s.stop===5){const e=eyeOf(s);shell(s,null,'container',{from,hits:true,dur:1.75,hp:7*s.scale.health,arc:5,dmg:24,extra:{tint:g.tint,to:[e[0]-.6,1.3,e[2]-AHEAD]}});}
        else{const i=targets[floor(rnd(s)*targets.length)]??0,c=W.POLICE[i];shell(s,null,'container',{from,hits:false,dur:1.25,hp:0,arc:4,extra:{tint:g.tint,target:i,to:[c[0],1.4,c[1]]}});}emit(s,'hurl',{});}
      if(g.t>3){g.mode='idle';g.t=0;g.side*=-1;g.wait=(s.stop===5?1.3:3.4)*(g.hp<g.maxHp*.45?.7:1);}return;}
    if(g.mode==='roar'&&g.t>1.8||g.mode==='hurt'&&g.t>.7){g.mode='idle';g.t=0;}
    if(g.mode==='idle'&&s.stop>=3&&s.stop<6&&(g.wait-=dt)<=0){if(s.stop===5||rnd(s)<.8){g.mode='throw';g.held=g.thrown=false;}else{g.mode='roar';emit(s,'roar',{});}g.t=0;g.wait=2.6;}
    for(const p of s.police){p.t+=dt;p.age+=dt;if(p.state==='aim'&&p.t>1.8+rnd(s)){p.state='fire';p.age=0;p.t=0;emit(s,'cop',{x:p.x,y:1.3,z:p.z});}else if(p.state==='fire'&&p.age>.36){p.state='aim';p.t=rnd(s);}else if(p.state==='flee'){p.x+=(p.x<2?-1:1)*4.4*dt;if(p.age>5)p.gone=true;}}
    s.police=s.police.filter(p=>!p.gone);
  }

  // ── Leviatán ──
  function strikeBoss(s,id,dmg,at){
    const b=s.boss,p=b.parts[id];if(!p||p.dead||b.rise<1)return;p.hp-=dmg*(b.stun>0?1.25:1);p.hurt=.14;const m=b.move;
    // Daño fuerte sobre el arma que está cargando: se le corta el ataque.
    if((m.id==='cannon'&&id==='cannon'&&m.t<1.85)||((m.id==='slam'&&m.t<1.3||m.id==='hurl'&&m.t<1.7)&&id==='claw')){m.taken=(m.taken||0)+dmg;if(m.taken>15*s.scale.boss){b.move={id:'idle',t:0};b.stun=1.5;s.score+=400;emit(s,'cancel',{part:id});}}
    if(p.hp>0){const third=floor(3*p.hp/p.max);if(p.third!==undefined&&third<p.third)emit(s,'crack',{part:id});p.third=third;return;}
    p.hp=0;p.dead=true;s.score+=1200;b.stun=2;b.move={id:'idle',t:0};s.shake=1;s.shells=s.shells.filter(x=>x.kind!=='missile'||rnd(s)<.4);emit(s,'part',{part:id,name:p.name,...(at||{})});
    // Cada pieza arrancada suelta suministros sobre la cubierta.
    if(id!=='core'){const e=eyeOf(s);for(const [i,kind]of['vida','balas','sabueso'].entries())drop_(s,e[0]+(i-1)*1.3,D+1.1,e[2]-4.6,kind);}
    if(id==='core'){b.dead=true;b.down=.01;s.score+=6000;s.shells=[];s.slow=1.4;emit(s,'bossDown',{});return;}
    if(STAGES[b.stage].every(q=>b.parts[q].dead))emit(s,'stage',{stage:b.stage});
  }
  function bossTick(s,dt){
    const b=s.boss;if(!b||b.gone)return;const m=b.move;m.t+=dt;for(const p of Object.values(b.parts))p.hurt=max(0,p.hurt-dt);b.stun=max(0,b.stun-dt);
    if(b.dead){b.down+=dt;if(floor(b.down*5)!==floor((b.down-dt)*5)&&b.down<4.4)emit(s,'bossBlast',{});if(b.down>5){b.gone=true;s.mode='won';emit(s,'won',{});}return;}
    if(m.id==='rise'){b.rise=clamp(m.t/4.2);if(b.rise>=1){b.move={id:'roar',t:0};emit(s,'bossRoar',{});}return;}b.rise=1;
    if(s.phase!=='fight'||s.mode!=='play'||b.stun>0)return;
    const e=eyeOf(s),alive=id=>!b.parts[id].dead,rate=s.scale.reload;
    if(m.id==='missiles'){const n=b.stage?6:5;if(m.t>.6&&(m.count||0)<n&&m.t>.6+(m.count||0)*.26){const q=bossPose(s),pods=['podL','podR'].filter(alive),pod=pods[(m.count||0)%pods.length],i=m.count||0;m.count=i+1;if(pod){const from=q.pods[pod][i%6];shell(s,null,'missile',{from,hits:true,dur:2.6/s.scale.speed+i*.12,hp:1.4*s.scale.health,dmg:12,arc:0,extra:{to:[e[0]+(i%3-1)*.7,e[1]-.1,e[2]-.8],swirl:i,up:6+i%3*2}});emit(s,'missile',{});}}if(m.t>3.2)idle(s);}
    else if(m.id==='cannon'){if(!m.warned){m.warned=true;emit(s,'charge',{});}if(m.t>1.9&&!m.fired){m.fired=true;emit(s,'beam',{});s.shake=1;if(!covered(s))hurt(s,30,b.view?.muzzle||[e[0],e[1],e[2]-9],'Rayo del cañón');else emit(s,'cover',{});}if(m.t>3.2)idle(s);}
    else if(m.id==='slam'){if(!m.warned){m.warned=true;emit(s,'raise',{});}if(m.t>1.52&&!m.fired){m.fired=true;s.shake=1;emit(s,'slam',{});if(!covered(s))hurt(s,24,[e[0]-4,e[1],e[2]-6],'Garra');else emit(s,'cover',{});}if(m.t>2.9)idle(s);}
    else if(m.id==='hurl'){if(m.t>.75&&!m.held&&!m.fired){m.held=true;m.tint=floor(rnd(s)*6);emit(s,'grab',{});}if(m.t>1.93&&m.held){m.held=false;m.fired=true;const q=bossPose(s);shell(s,null,'container',{from:q.claw||q.head,hits:true,dur:1.45,hp:9*s.scale.health,arc:3,extra:{tint:m.tint,to:[e[0]-.6,D+1.3,e[2]-AHEAD]}});emit(s,'hurl',{});}if(m.t>2.9)idle(s);}
    else if(m.id==='sweep'){if(!m.warned){m.warned=true;emit(s,'charge',{});}
      // El rayo cruza tres veces a la altura del pecho: hay que agacharse a su paso.
      if(m.t>1.3&&m.t<3.3){const x=sin((m.t-1.3)/2*PI*3-PI/2);if(!m.fired){m.fired=true;emit(s,'beam',{});}if(abs(x)<.16&&!covered(s)&&s.grace<=0)hurt(s,13,[e[0]+x*4,e[1],e[2]-9],'Barrido láser');m.x=x;}else m.x=null;if(m.t>4)idle(s);}
    else if(m.id==='roar'){if(m.t>2.2)idle(s,.4);}
    else if((b.wait-=dt)<=0){const list=[];if(alive('podL')||alive('podR'))list.push('missiles');if(alive('cannon')&&b.stage===0)list.push('cannon');if(alive('claw')&&b.stage>0)list.push('slam','hurl');if(b.stage===1&&!alive('claw'))list.push('sweep');if(b.stage===2)list.push('sweep','sweep','core');
      // La primera vuelta enseña los ataques en orden; después se mezclan sin repetir el último.
      const turn=b.next++,fresh=list.filter(v=>v!==b.last);let id=(turn<list.length?list[turn]:(fresh.length?fresh:list)[floor(rnd(s)*(fresh.length||list.length))])||'sweep';b.last=id;if(id==='core'){for(let i=0;i<6;i++)shell(s,null,'missile',{from:bossPose(s).core,hits:true,dur:2.4+i*.2,hp:1.4*s.scale.health,dmg:12,extra:{to:[e[0]+(i%3-1)*.6,e[1]-.1,e[2]-.8],swirl:i,up:4+i%4*2}});emit(s,'missile',{});id='roar';}b.move={id,t:0};}
    function idle(s,w=null){b.move={id:'idle',t:0};b.wait=(w??lerp(1.5,.8,b.stage/2))*rate;}
  }

  // ── Enemigos ──
  function enemy(s,n,dt){
    const k=KINDS[n.kind],e=eyeOf(s);n.t+=dt;n.frame+=dt;n.hurt=max(0,n.hurt-dt);n.stagger=max(0,(n.stagger||0)-dt);
    if(n.hp<=0){n.age+=dt;if(k.air){const low=s.stop>8?D:0;if(n.y>low){n.vy-=13*dt;n.y=max(low,n.y+n.vy*dt);n.x+=(n.phase>3?1:-1)*1.4*dt;n.age=min(n.age,1);if(n.y<=low){set(n,'dead','down');n.age=.9;emit(s,'thud',{x:n.x,y:n.y,z:n.z});}}}else if(n.how==='drop'&&n.y>n.goal[1]){n.y=max(n.goal[1],n.y-9*dt);}return;}
    if(n.pinned){if(s.fall&&s.fall.t<s.fall.dur)return;n.pinned=false;}
    const speed=(k.speed||(look(n)==='centinela'?1.7:3.1))*s.scale.speed,toward=(tx,tz,v)=>{const dx=tx-n.x,dz=tz-n.z,l=hypot(dx,dz);if(l<v*dt+.02){n.x=tx;n.z=tz;return true;}n.x+=dx/l*v*dt;n.z+=dz/l*v*dt;return false;};
    if(n.state==='hit'){if(n.t>.42)set(n,k.walker?'walk':'ready',k.walker?'advance':'aim');return;}
    if(k.walker)return walker(s,n,dt,k,e,speed);
    if(n.state==='enter'){
      if(n.how==='rise'){n.sink=max(0,1.75*(1-ease(n.t/.45)));if(n.t>.5)set(n,'ready','aim');}
      else if(n.how==='drop'){n.vy+=22*dt;n.y-=n.vy*dt;if(n.y<=n.goal[1]){n.y=n.goal[1];if(!n.landed){n.landed=n.t;n.frame=.32;emit(s,'thud',{x:n.x,y:n.y,z:n.z});}if(n.t-n.landed>.5)set(n,'ready','aim');}else n.frame=min(n.frame,.3);}
      else if(n.how==='fly'){const l=hypot(n.goal[0]-n.x,n.goal[1]-n.y,n.goal[2]-n.z),v=min(9,2+l*1.6)*dt;if(l<.3)set(n,'ready','aim');else{n.x+=(n.goal[0]-n.x)/l*v;n.y+=(n.goal[1]-n.y)/l*v;n.z+=(n.goal[2]-n.z)/l*v;side(s,n,n.goal[0]-n.x,n.goal[2]-n.z,true);}}
      else{const dx=n.goal[0]-n.x,dz=n.goal[2]-n.z;side(s,n,dx,dz);if(toward(n.goal[0],n.goal[2],speed*(n.anim==='run'?1.25:1)))set(n,'ready','aim');}
      return;}
    if(k.air){const roof=W.STOPS[s.stop].roof;n.x=n.goal[0]+(roof?.9:1.5)*sin(s.time*.9+n.phase);n.y=n.goal[1]+(roof?.3:.55)*sin(s.time*1.7+n.phase*2);if(!roof)n.z=n.goal[2]+.8*cos(s.time*.7+n.phase);}
    if(n.state==='ready'){if(n.how==='rise'&&n.ducked){n.sink=max(0,n.sink-dt*3.6);if(n.sink<=0)n.ducked=false;n.t=0;return;}
      if(k.salvo&&n.t>n.hold&&(n.rounds||0)%2===1){n.sent=0;set(n,'salvo','aim');emit(s,'charge',{});return;}
      if(n.t>n.hold){n.deadly=rnd(s)<k.acc*(s.scale.aim||1)&&attackers(s)<(s.scale.guns||2);n.burst=0;n.tell=k.tell*s.scale.reload;set(n,'aim',k.lob?'throw':'aim');if(k.lob)n.frame=0;}}
    else if(n.state==='salvo'){
      // Tres misiles lentos, en espiral, que se pueden derribar.
      if(n.t>.8+n.sent*.34&&n.sent<3){const i=n.sent++;shell(s,n,'missile',{from:[n.x+(i%2?.7:-.7)*n.big,n.y+2.05*n.big,n.z],hits:true,dur:2.5/s.scale.speed+i*.1,hp:1.3*s.scale.health,dmg:12,extra:{swirl:i*2,up:3.2}});emit(s,'missile',{});}
      if(n.t>2.4){n.rounds++;n.hold=k.rest*s.scale.reload;set(n,'ready','aim');}}
    else if(n.state==='aim'){if(n.t>(k.lob?.72:n.tell)){set(n,'fire',k.lob?'throw':'fire');if(k.lob)n.frame=.72;n.shot=0;}}
    else if(n.state==='fire'){n.shot-=dt;if(n.burst<k.burst&&n.shot<=0){n.burst++;n.shot=look(n)==='centinela'?.09:.13;n.flash=.07;if(!k.lob)n.frame=0;
        if(k.lob){const to=[e[0]+(n.deadly?0:2.4),e[1]-.6,e[2]];shell(s,n,'grenade',{hits:n.deadly,dur:1.35/s.scale.speed,arc:3.4,hp:.8,from:[n.x,n.y+1.9,n.z],extra:{to}});emit(s,'lob',{});}
        else{const last=n.burst===k.burst;shell(s,n,k.bolt||'bullet',{hits:n.deadly&&(last||k.burst>5&&n.burst%3===0||n.kind==='capitan'&&n.burst%2===0)});emit(s,'enemyShot',{kind:n.kind,x:n.x,y:n.y+1.1,z:n.z});}}
      if(n.t>(k.lob?.6:k.burst*(look(n)==='centinela'?.09:.13)+.25)){n.hold=k.rest*s.scale.reload*(.7+rnd(s)*.7);n.rounds=(n.rounds||0)+1;n.deadly=false;
        if(n.how==='rise'&&rnd(s)<.75){n.ducked=true;set(n,'duck','rise');}else if(!k.air&&n.how!=='drop'&&n.goal[1]<=(s.stop>8?D:0)&&rnd(s)<.5&&!n.moved){n.moved=true;const x=n.home[0]+(rnd(s)-.5)*3.4,z=n.home[1]+(rnd(s)-.2)*1.2;if(W.clear([n.x,n.y+.6,n.z],[x,n.y+.6,z])){n.goal=[x,n.y,z];set(n,'enter','advance');n.how='walk';}else set(n,'ready','aim');}else{n.moved=false;set(n,'ready','aim');}}}
    else if(n.state==='duck'){n.sink=min(1.75,n.sink+dt*4.2);if(n.t>n.hold+.5){set(n,'ready','rise');n.hold=.35;n.anim='aim';}}
    n.flash=max(0,(n.flash||0)-dt);
  }
  // De lado cuando cruza la pantalla, de frente cuando se acerca.
  function side(s,n,dx,dz,always){const a=pose(s).yaw,right=dx*cos(a)+dz*sin(a),deep=dx*sin(a)-dz*cos(a);if(n.kind!=='centinela'&&(always||abs(right)>abs(deep)*.75)){n.anim='run';n.flip=right>0;}else n.anim='advance';}
  function walker(s,n,dt,k,e,speed){
    const dx=e[0]-n.x,dz=e[2]-n.z,l=hypot(dx,dz);n.flash=max(0,(n.flash||0)-dt);
    if(n.state==='enter'){if(n.how==='climb'){if(n.t>1.05)set(n,'walk','advance');}else set(n,'walk',k.fast?'charge':'advance');return;}
    if(n.state==='walk'){
      if(k.bolt&&l<15&&(n.zap=(n.zap??1.2)-dt)<=0&&attackers(s)<(s.scale.guns||2)){n.deadly=rnd(s)<k.acc;set(n,'aim','claw');return;}
      if(k.chief&&l>7&&(n.toss=(n.toss??2.2)-dt)<=0){n.toss=4.2*s.scale.reload;n.keg=1;set(n,'heave','claw');emit(s,'grab',{});return;}
      if(l<2.5){n.deadly=true;set(n,'claw','claw');return;}
      const to=detour(s,n)||e,a=wander(s,n,to[0],to[2]),v=speed*(l<6&&k.fast?.72:1);side(s,n,cos(a),sin(a));if(k.fast&&n.anim==='advance')n.anim='charge';n.x+=cos(a)*v*dt;n.z+=sin(a)*v*dt;}
    else if(n.state==='aim'){n.frame=min(n.frame,.44);if(n.t>k.tell*s.scale.reload){n.frame=.45;n.flash=.12;shell(s,n,'rayo',{hits:n.deadly});emit(s,'enemyShot',{kind:n.kind,x:n.x,y:n.y+1.2,z:n.z});n.zap=2.6*s.scale.reload;set(n,'after');}}
    else if(n.state==='heave'){n.frame=min(n.frame,.44);
      if(n.t>1.5*s.scale.reload&&n.keg){n.keg=0;n.frame=.45;shell(s,n,'grenade',{from:kegAt(n),hits:true,dur:1.5/s.scale.speed,arc:2.4,hp:1.1*s.scale.health,dmg:20,extra:{keg:true}});emit(s,'hurl',{});set(n,'after');}}
    else if(n.state==='after'){if(n.t>.5)set(n,'walk','advance');}
    else if(n.state==='claw'){
      // El zarpazo llega aunque Cap esté agachado, pero duele menos.
      if(n.t>.62&&!n.struck){n.struck=true;hurt(s,k.dmg*(covered(s)?.5:1),[n.x,n.y,n.z],'Zarpazo');emit(s,'claw',{});}if(n.t>1.05){n.struck=false;n.deadly=false;set(n,l<2.7?'claw':'walk','claw');n.frame=0;}}
  }
  function civil(s,n,dt){
    n.t+=dt;n.age+=dt;if(n.state==='down')return;
    const goal=n.route[0]||n.goal,dx=goal[0]-n.x,dz=goal[1]-n.z,l=hypot(dx,dz);
    if(n.state==='run'){const a=pose(s).yaw;n.flip=dx*cos(a)+dz*sin(a)>0;const v=3.5*dt;if(l<v+.03){n.x=goal[0];n.z=goal[1];if(n.route.length>1)n.route.shift();else if(n.mode==='run')leave(s,n);else{n.state='hold';n.t=0;}}else{n.x+=dx/l*v;n.z+=dz/l*v;}}
    else if(n.state==='hold'&&n.t>4.6){n.state='wave';n.t=0;}
    else if(n.state==='wave'&&n.t>1.1){n.state='run';n.mode='run';n.route=[n.door];n.t=0;}
  }
  function leave(s,n){n.left=true;n.t=0;s.rescued++;s.coins+=SAVED;s.score+=150;emit(s,'saved',{x:n.x,y:n.y+1.8,z:n.z,amount:SAVED});emit(s,'coins',{amount:SAVED});}
  // Contenedor que se suelta de la grúa: aplasta a quien pille debajo.
  function fallTick(s,dt){
    if(s.stop===7&&s.phase==='fight'&&!s.fall&&s.wave===2){s.snapAt??=s.time+3.4;if(s.time>=s.snapAt)snap(s);}
    const f=s.fall;if(!f)return;const before=f.t;f.t+=dt;f.y=max(0,(HOOK[1]-3.7)*(1-clamp(f.t/f.dur)**2));if(before<f.dur&&f.t>=f.dur){s.shake=1;emit(s,'crash',{x:f.x,y:0,z:f.z,big:true});for(const n of [...s.enemies])if(n.hp>0&&!n.pinned&&hypot(n.x-f.x,n.z-f.z)<5)kill(s,n,{blast:true});}
  }

  // ── Paso ── orders: {aim:{x,y}, side:-1..1, fire, tap, cover, reload, grenade, weapon:±1, pick:n}
  function update(s,orders,dt){
    s.events=[];s.age+=dt;if(s.mode==='down'){s.downAge=(s.downAge||0)+dt;return s;}
    s.time+=dt;s.shake=max(0,s.shake-dt*1.7);s.recoil=max(0,s.recoil-dt*6);s.heat=max(0,s.heat-dt*1.8);s.grace=max(0,s.grace-dt);s.cool=max(0,s.cool-dt);s.swap=max(0,(s.swap||0)-dt);s.thrown=max(0,(s.thrown||0)-dt);s.comboAge=max(0,s.comboAge-dt);if(!s.comboAge)s.combo=0;
    if(orders.aim){s.cursor.x=clamp(orders.aim.x,0,960);s.cursor.y=clamp(orders.aim.y,0,540);}
    if(s.mode==='won'){return s;}
    const fighting=s.phase==='fight';s.hide=fighting&&!!orders.cover;s.cover=clamp(s.cover+(s.hide?dt/.13:-dt/.17));
    if(fighting)sidestep(s,orders.side,dt);else{s.side*=Math.exp(-dt*5);s.slide*=Math.exp(-dt*8);}
    if(orders.pick!==undefined&&orders.pick!==null)select(s,orders.pick);else if(orders.weapon)select(s,s.gun+orders.weapon);
    const g=s.guns[s.gun];
    if(s.reloading>0){s.reloading=max(0,s.reloading-dt*(s.cover>.6?1.5:1));if(!s.reloading){const want=g.clip-s.clips[s.gun],n=min(want,s.reserve[s.gun]);s.clips[s.gun]+=n;if(Number.isFinite(s.reserve[s.gun])&&!s.resources)s.reserve[s.gun]-=n;emit(s,'loaded',{gun:g.id});}}
    else if(orders.reload||s.cover>.8&&s.clips[s.gun]<g.clip||!fighting&&s.clips[s.gun]<g.clip*.5&&!orders.fire)startReload(s);
    if(orders.grenade&&s.cover<.5)throwGrenade(s);
    // El gatillo pulsado agachado espera a que Cap se asome.
    if((g.auto?orders.fire:orders.tap||orders.fire&&s.time-(s.fired||0)>g.rate*1.9)&&s.cover<.25&&s.cool<=0&&!s.reloading&&!s.swap)shoot(s);
    for(const n of s.enemies)enemy(s,n,dt);s.enemies=s.enemies.filter(n=>n.hp>0||n.age<1.9);
    for(const n of s.civils)civil(s,n,dt);s.civils=s.civils.filter(n=>!n.left&&!(n.state==='down'&&n.age>2.6));
    for(const b of s.shells){b.t+=dt;b.hurt=max(0,(b.hurt||0)-dt);const u=clamp(b.t/b.dur),lift=b.arc?4*b.arc*u*(1-u):0,up=b.up?b.up*sin(PI*min(1,u*1.25))*(1-u):0,w=b.swirl!==undefined?(1-u)*sin(u*PI)*2.4:0;b.px=b.x;b.py=b.y;b.pz=b.z;const k=b.up?u*u*.55+u*.45:u;b.x=lerp(b.from[0],b.to[0],k)+(w?cos(b.swirl*1.9+u*7)*w*1.6:0);b.y=lerp(b.from[1],b.to[1],k)+lift+up+(w?sin(b.swirl*1.9+u*7)*w:0);b.z=lerp(b.from[2],b.to[2],k);if(!b.dead&&b.t>=b.dur){b.dead=true;land(s,b);if(s.mode!=='play')break;}}
    s.shells=s.shells.filter(b=>!b.dead);
    for(const r of s.rockets){r.t+=dt;r.trail.push([r.x,r.y,r.z]);if(r.trail.length>9)r.trail.shift();if(r.lock?.hp>0)r.to=chest(r.lock);else if(r.part){const q=bossPose(s)?.spots[r.part];if(q)r.to=[q[0],q[1],q[2]];}const u=clamp(r.t/r.dur),k=r.limpet?u:u*u*.6+u*.4;r.px=r.x;r.x=lerp(r.from[0],r.to[0],k);r.y=lerp(r.from[1],r.to[1],k)+(r.arc?4*r.arc*u*(1-u):0);r.z=lerp(r.from[2],r.to[2],k);
      if(u>=1&&!r.stuck){if(r.limpet&&r.lock?.hp>0){r.stuck=.35;emit(s,'stick',{});}else if(r.limpet){r.stuck=.22;}else r.done=true;}if(r.stuck){if(r.lock?.hp>0){const c=chest(r.lock);[r.x,r.y,r.z]=c;}if((r.stuck-=dt)<=0)r.done=true;}
      if(r.done)boom(s,[r.x,r.y,r.z],r.limpet?5:4.6,r.dmg);}
    s.rockets=s.rockets.filter(r=>!r.done);
    for(const l of s.loot){l.t+=dt;if(l.taken||l.t>.7){l.fly=(l.fly||0)+dt;if(l.fly>.45){l.done=true;collect(s,l);}}}s.loot=s.loot.filter(l=>!l.done);
    for(const i of s.items)i.hurt=max(0,(i.hurt||0)-dt);
    if(s.mode!=='play')return s;
    giantTick(s,dt);bossTick(s,dt);fallTick(s,dt);scraps(s,dt);if(s.gate)s.gate=min(1,s.gate+dt*1.7);
    if(s.phase==='walk'){s.leg+=dt/legTime(s.stop);if(s.leg>=1)enter(s,s.stop+1);return s;}
    s.clock+=dt;director(s,dt);return s;
  }
  const legTime=stop=>max(3.4,W.legs[stop].length/5);
  // Oleadas: la siguiente entra cuando quedan pocos o cuando tarda demasiado.
  function director(s,dt){
    for(const q of s.queue)q.wait-=dt;const ready=s.queue.filter(q=>q.wait<=0);s.queue=s.queue.filter(q=>q.wait>0);for(const q of ready)spawn(s,q.q);
    const alive=s.enemies.filter(n=>n.hp>0).length,list=WAVES[s.stop],boss=s.stop>=12;
    if(boss){if(STAGES[s.stop-12].every(id=>s.boss.parts[id].dead)&&!s.boss.dead){s.rest-=dt;if(s.rest<=-1.6&&s.stop<14)walk(s);}else s.rest=0;return;}
    s.rest-=dt;const foes=s.queue.filter(q=>!q.q.civil).length,again=s.wave>=list.length,more=s.wave<list.length||s.stop===5&&!s.giant?.dead;
    if(more&&!foes&&s.rest<=0&&alive<=(s.wave&&!again?1+min(1,s.stop%3):0)){
      // Con el Coloso en pie la tropa vuelve, pero sin civiles y dejando un respiro para apuntarle.
      const wave=again?list[s.wave%list.length].filter(q=>!q.civil).slice(0,2):list[s.wave];s.wave++;s.rest=s.stop===5&&s.wave>=list.length?5.5:1.1;for(const q of wave)s.queue.push({q,wait:q.at||0});emit(s,'wave',{wave:s.wave,of:list.length});return;}
    if(!more&&!foes&&!alive&&(!s.giant||s.stop!==5||s.giant.gone)&&!(s.fall&&s.stop===7&&s.fall.t<s.fall.dur)){if(s.rest<=-.55&&s.stop<14)walk(s);}
    else if(more||foes||alive)s.rest=min(max(s.rest,0),s.rest);
  }
  function walk(s){for(const n of s.civils)if(n.state!=='down'&&!n.left)leave(s,n);s.phase='walk';s.leg=0;s.cover=min(s.cover,.5);s.shells=[];s.queue=[];emit(s,'clear',{stop:s.stop,scene:s.stop%3===2});}
  // Avance total de la misión, de 0 a 1.
  function progress(s){if(s.mode==='won')return 1;const n=WAVES[s.stop].length;let u=n?clamp((s.wave-(s.enemies.some(q=>q.hp>0)?1:0))/n):0;if(s.stop>=12&&s.boss){const l=STAGES[s.stop-12];u=l.filter(id=>s.boss.parts[id].dead).length/l.length;}if(s.phase==='walk')u=1;return(s.stop+u*.8+(s.phase==='walk'?.2*s.leg:0))/15;}
  function checkpoint(s){return{version:1,stop:s.stop,score:s.score,coins:0,innocent:min(4,s.innocent),rescued:s.rescued,kills:s.kills,heads:s.heads,shots:s.shots,landed:s.landed,best:s.best,time:s.time,grenades:s.grenades,reserve:s.reserve.map(v=>Number.isFinite(v)?v:-1),gun:s.gun};}
  function resume(save={},o={}){const stop=Number.isInteger(save.stop)?clamp(save.stop,0,14):0,s=create({...o,stop});
    if(save.stop!==undefined){for(const k of ['score','rescued','kills','heads','shots','landed','best','time'])s[k]=max(0,Number(save[k])||0);s.innocent=clamp(Number(save.innocent)||0,0,4);s.grenades=clamp(Number(save.grenades)||0,3,9);if(Array.isArray(save.reserve))s.guns.forEach((g,i)=>{if(g.pack)s.reserve[i]=max(g.start,Number(save.reserve[i])||0);});}
    if(s.giant&&stop>=3)s.giant.rise=1;return s;}
  const api={SCENES,SPOTS,KINDS,look,kegAt,HOOK,hung,hookable,GUNS,GOLD,WAVES,STAGES,ITEMS,LOOT,BIG,TALL,HERO,arsenal,create,resume,checkpoint,update,pose,lens,screen,rayAt,trace,giantPose,bossPose,giantOpen,rescale,select,progress,reach,STEP,legTime,enter,walk,hurt,wound,kill,strikeBoss,strikeGiant,eyeOf,chest,covered,makeBoss};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.PuertoReglas=api;
})(typeof window!=='undefined'?window:globalThis);
