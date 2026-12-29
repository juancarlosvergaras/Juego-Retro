const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const Balance=require('../balance'),Aim=require('../mouse-aim'),Kit=require('../pixel-kit'),Hud=require('../combat-hud'),Panel=require('../balance-panel');
const Arsenal=require('../arsenal'),Encounter=require('../encounter'),Physics=require('../physics'),Controls=require('../controls');
const read=f=>fs.readFileSync(require('node:path').join(__dirname,'..',f),'utf8');
const memory=(data={})=>({getItem:k=>k in data?data[k]:null,setItem:(k,v)=>{data[k]=String(v);},data});
const pages=fs.readdirSync(require('node:path').join(__dirname,'..')).filter(f=>f.endsWith('.html')&&!['base.html','velada.html'].includes(f)&&read(f).includes('developer-mode.js'));

test('sin ajustes, la tabla de balance devuelve exactamente los valores escritos en las reglas',()=>{
 const b=Balance.create(memory());let seen=0;
 for(const file of ['physics.js','encounter.js','enemies.js','final-boss.js','difficulty.js','progression.js']){
  for(const [,id,fallback] of read(file).matchAll(/(?:tune|own)\('([\w.]+)',([\d.]+)\)/g)){seen++;assert.ok(b.item(id),file+' '+id);assert.equal(b.get(id),Number(fallback),file+' '+id);}
 }
 assert.ok(seen>=25,'reglas conectadas: '+seen);
});
test('un ajuste solo vale con la herramienta encendida, se guarda y se puede deshacer',()=>{
 const store=memory(),b=Balance.create(store);
 assert.ok(b.set('player.jump',560));assert.equal(b.get('player.jump'),430);
 b.setEnabled(true);assert.equal(b.get('player.jump'),560);assert.equal(b.active,1);
 const again=Balance.create(store);assert.equal(again.get('player.jump'),560);
 b.set('player.jump',99999);assert.equal(b.get('player.jump'),b.item('player.jump').max);
 assert.equal(b.set('player.jump',NaN),false);assert.equal(b.set('no.existe',1),false);
 b.reset('player');assert.equal(b.get('player.jump'),430);assert.equal(b.active,0);
 assert.equal(b.pace(),1);b.freeze(true);assert.equal(b.pace(),0);b.freeze(false);assert.equal(b.pace(),1);
});
test('un ajuste se copia y se pega sin aceptar basura',()=>{
 const a=Balance.create(memory());a.setEnabled(true);a.set('enemies.health',2);a.set('hud.arrows',0);
 const b=Balance.create(memory()),result=b.import(a.export());assert.ok(result.ok);assert.equal(result.count,2);assert.equal(b.get('enemies.health'),2);assert.equal(b.get('hud.arrows'),0);
 assert.equal(b.import('{no').ok,false);assert.equal(b.import('[1]').ok,false);assert.equal(b.import('{"otra.cosa":3}').ok,false);assert.equal(b.get('enemies.health'),2);
 assert.equal(Balance.create(memory({[Balance.KEY]:'{"version":1,"enabled":true,"values":[9]}'})).get('player.jump'),430);
});
test('los ajustes de armas modifican el arsenal y vuelven a su valor original',()=>{
 const weapons=[null,{name:'Pistola',damage:1,rate:.2,speed:600,ammo:36},{name:'Misil',damage:8,impact:4,rate:.9,speed:400,ammo:3}];
 const b=Balance.create(memory());Balance.linkWeapons(b,weapons);assert.equal(weapons[1].damage,1);
 b.setEnabled(true);b.set('weapons.damage',2);b.set('weapons.1.damage',3);assert.equal(weapons[1].damage,6);assert.equal(weapons[2].damage,16);assert.equal(weapons[2].impact,8);
 b.set('weapons.rate',2);assert.ok(Math.abs(weapons[1].rate-.1)<1e-9);
 b.setEnabled(false);assert.deepEqual(weapons[2],{name:'Misil',damage:8,impact:4,rate:.9,speed:400,ammo:3});
});
test('todas las páginas de misión cargan el balance antes que las reglas y traen el panel',()=>{
 assert.equal(pages.length,14);
 for(const page of pages){const html=read(page),at=f=>html.indexOf('src="'+f+'"');
  assert.ok(at('balance.js')>=0&&at('balance-panel.js')>at('developer-mode.js')&&html.includes('combat-hud.css'),page);
  for(const rule of ['physics.js','arsenal.js','encounter.js','progression.js'])if(at(rule)>=0)assert.ok(at('balance.js')<at(rule),page+' '+rule);
 }
 for(const file of ['game.js','level-two-game.js','level-three-game.js','level-four-game.js','level-five-game.js','level-six-game.js','level-seven-game.js','level-eight-game.js','level-nine-game.js','level-ten-game.js','quimera-game.js','fuga-game.js','puerto-game.js'])assert.match(read(file),/ArcadeBalance\?\.pace\(\)/,file);
});
test('tocar un indicador abre el ajuste que lo gobierna',()=>{
 const node=(...matches)=>({dataset:{slot:'7'},closest(selector){return selector.split(',').some(s=>matches.includes(s))?this:null;}});
 assert.deepEqual(Panel.targetFor(node('.health-hud')),{group:'player',item:'player.life'});
 assert.deepEqual(Panel.targetFor(node('.ammo-hud'),5),{group:'weapons',item:'weapons.5.damage'});
 assert.deepEqual(Panel.targetFor(node('.weapon-dock','[data-slot]')),{group:'weapons',item:'weapons.7.damage'});
 assert.deepEqual(Panel.targetFor(node('.health-hud','.in-vehicle .health-hud')),{group:'vehicles',item:'vehicles.armor'},'al volante, el casco');
 assert.equal(Panel.targetFor(node('.otra')),null);
 const b=Balance.create(memory());for(const [,group,item] of Panel.TOUCH){assert.ok(b.groups.some(g=>g.id===group));if(item)assert.ok(b.item(item),item);}
});

test('la bala cruza el punto señalado con el mouse en todas las direcciones',()=>{
 for(const slot of [3,4,5])for(let a=0;a<360;a+=15)for(const range of [90,220,420]){
  const p={x:0,y:0,facing:1,form:'soldier'},shoulder=Aim.shoulder(p),r=a*Math.PI/180;
  const target={x:shoulder.x+Math.cos(r)*range,y:shoulder.y+Math.sin(r)*range};
  const out=Aim.apply({},p,target,slot),aim=out.aimVector;assert.ok(out.mouseAim);assert.ok(Math.abs(Math.hypot(aim.x,aim.y)-1)<1e-6);
  const from=Arsenal.muzzle({...p,aim,facing:Math.sign(aim.x)||1},slot),dx=target.x-from.x,dy=target.y-from.y;
  // El cambio de postura del soldado deja unos píxeles de margen: siempre menos que medio cuerpo.
  const miss=Math.abs(dx*aim.y-dy*aim.x);assert.ok(miss<14,[slot,a,range,miss].join());
 }
});
test('la mira cede ante el mando, la escalera y la carrera del lobo',()=>{
 const p={x:0,y:0,facing:1,form:'soldier'},target={x:100,y:-20};
 const pad={aimVector:{x:0,y:-1}};assert.equal(Aim.apply(pad,p,target),pad);
 const idle={};assert.deepEqual(Aim.apply(idle,{...p,ladder:{}},target),{mouseAim:true});assert.equal(Aim.apply(idle,{...p,form:'wolf'},target),idle);
 assert.ok(Aim.apply({fire:true},{...p,form:'wolf'},target).aimVector);assert.equal(Aim.apply(idle,p,null),idle);
});
test('los botones y la rueda llegan al juego, y soltar fuera del lienzo deja de disparar',()=>{
 const handlers={},log=[],canvas={width:200,height:100,addEventListener:(t,f)=>(handlers[t]??=[]).push(f),getBoundingClientRect:()=>({left:0,top:0,width:400,height:200}),focus(){},classList:{toggle(){}}};
 const m=Aim.bind(canvas,{onPrimary:()=>log.push('fire'),onRelease:()=>log.push('stop'),onSecondary:d=>log.push('alt'+d),onWheel:d=>log.push('w'+d),onMiddle:()=>log.push('mid'),toWorld:p=>({x:p.x+1000,y:p.y})});
 const send=(type,e={})=>handlers[type].forEach(f=>f({preventDefault(){},pointerType:'mouse',pointerId:1,isPrimary:true,buttons:0,button:0,clientX:100,clientY:50,...e}));
 send('pointermove');assert.deepEqual(m.target,{x:1050,y:25});
 send('pointerdown',{buttons:1});send('pointermove',{buttons:3});send('pointermove',{buttons:1});send('pointerup');
 send('pointerdown',{button:1});send('wheel',{deltaY:120});send('wheel',{deltaY:-10});send('wheel',{deltaY:-40});
 assert.deepEqual(log,['fire','alttrue','altfalse','stop','mid','w1','w-1']);
 send('pointerdown',{buttons:1});m.reset();assert.equal(log.at(-1),'stop');assert.equal(m.target,null);
});
test('las preferencias del mouse se validan como el resto de los controles',()=>{
 assert.equal(Controls.fresh().mouse,'free');assert.equal(Controls.clean({mouse:'classic',rightButton:'hook'}).rightButton,'hook');
 const bad=Controls.clean({mouse:'x',rightButton:7});assert.equal(bad.mouse,'free');assert.equal(bad.rightButton,'auto');
});

test('los indicadores distinguen golpe, baja, daño recibido y cambio de dificultad',()=>{
 const player=Physics.createPlayer(),encounter=Encounter.createEncounter(),foe={kind:'rifle',x:50,y:0,hp:3,maxHp:3},boss={x:0,y:0,hp:18,maxHp:18};
 const t=Hud.createTracker(),state={player,encounter,enemies:[foe],bosses:[{unit:boss,name:'El Capataz'}]};
 assert.deepEqual(t.read(state),[]);
 foe.hp=2;assert.deepEqual(t.read(state).map(e=>[e.type,e.amount]),[['hit',1]]);
 foe.hp=0;boss.hp=17;assert.deepEqual(t.read(state).map(e=>[e.type,e.name]),[['kill','Soldado'],['hit','El Capataz']]);
 boss.maxHp=9;boss.hp=8;assert.deepEqual(t.read(state),[],'bajar la dificultad no es un golpe');
 player.hitDirection=1;encounter.hp-=1;assert.deepEqual(t.read(state),[{type:'hurt',amount:1,direction:-1}]);
});
test('la munición avisa al llegar a la cuarta parte y el cuchillo nunca se agota',()=>{
 const inventory={selected:3,ammo:{3:36}},state=()=>Hud.ammoState({inventory},{form:'soldier'}).state;
 assert.equal(state(),'ok');inventory.ammo[3]=Math.ceil(Arsenal.weapons[3].ammo*.25);assert.equal(state(),'low');inventory.ammo[3]=0;assert.equal(state(),'empty');
 inventory.selected=1;assert.equal(state(),'melee');assert.equal(Hud.ammoState({inventory},{form:'wolf'}).state,'free');
});
test('la flecha de un enemigo fuera de cuadro queda en el borde y apunta hacia él',()=>{
 assert.equal(Hud.edgePoint(50,50,100,100),null);
 const p=Hud.edgePoint(500,50,100,100,10);assert.equal(Math.round(p.x),90);assert.equal(Math.round(p.y),50);assert.equal(p.angle,0);
});

test('la biblioteca de pixel art cubre armas, formas y todas las voces de la radio',()=>{
 for(let slot=1;slot<=9;slot++)assert.ok(Kit.art[Kit.ammoIcon[slot]],'arma '+slot);
 for(const icon of Object.values(Kit.formIcon))assert.ok(Kit.art[icon],icon);
 for(const group of Balance.groups)assert.ok(Kit.art[group.icon],group.icon);
 const sheet=fs.readFileSync(require('node:path').join(__dirname,'../assets/sprites/retratos-radio-v2.webp'));assert.ok(sheet.length>1000);
 assert.equal(Kit.faceFor('VEGA · PILOTO'),'vega');assert.equal(Kit.faceFor('EL CAPATAZ'),'capataz');assert.equal(Kit.faceFor('INÉS · MECÁNICA'),'ines');
 assert.equal(Kit.faceFor('MEGAFONÍA DE LA OBRA'),null,'la voz de la obra no se delata');assert.equal(Kit.faceFor('MEGAFONÍA DEL CENTRO'),'megafonia');assert.equal(Kit.faceFor('VOZ DEL VACÍO'),'soberano');
});
test('la historia no usa láminas con personas ajenas al reparto',()=>{
 const code=read('story-illustrations.js')+read('story-sprites.js')+read('horizon-story.js')+read('fuga-renderer.js')+read('quimera-story.js');
 for(const plate of ['six-intro','eight-intro','eight-outro','nine-intro','nine-outro','quimera-intro','quimera-outro','ten-home','fuga-intro','fuga-outro','cine-ines','cine-cuerda','cine-radio'])assert.ok(!code.includes(plate),plate);
});
test('las misiones 1 a 10 y los cuatro especiales usan la misma interfaz, el mismo mouse y los mismos indicadores',()=>{
 for(const [page,game] of [['index.html','game.js'],['level-two.html','level-two-game.js'],['level-three.html','level-three-game.js'],['level-four.html','level-four-game.js'],['level-five.html','level-five-game.js'],['level-six.html','level-six-game.js'],['level-seven.html','level-seven-game.js'],['level-eight.html','level-eight-game.js'],['level-nine.html','level-nine-game.js'],['level-ten.html','level-ten-game.js'],['quimera.html','quimera-game.js'],['fuga.html','fuga-game.js'],['tren.html','quimera-game.js'],['puerto.html','puerto-game.js']]){
  const html=read(page),code=read(game),at=f=>html.indexOf('src="'+f+'"');
  for(const file of ['mouse-aim.js','combat-hud.js'])assert.ok(at('controls.js')>=0&&at(file)>at('controls.js')&&at(file)<at(game),page+' '+file);
  for(const wire of ['ArcadeMouseAim','ArcadeCombatHud','ArcadeBalance'])assert.ok(code.includes(wire),game+' '+wire);
 }
 const section=page=>read(page).match(/<h3[^>]*>Mouse<\/h3>[\s\S]*?(?=<h3|<\/section>)/)?.[0];
 assert.ok(section('index.html'),'la ayuda explica el mouse');for(const page of ['level-two.html','level-three.html','level-four.html','level-five.html','level-six.html','level-seven.html','level-eight.html','level-nine.html','level-ten.html'])assert.equal(section(page),section('index.html'),'la ayuda del mouse es la misma en '+page);
});
test('un jefe que también está en la lista de enemigos cuenta un solo golpe',()=>{
 const tracker=Hud.createTracker(),unit={kind:'storm',hp:42,x:0,y:0,h:80},encounter={hp:6,maxHp:6},player={};
 const look=()=>tracker.read({enemies:[unit],bosses:[{unit,name:'Heraldo'}],encounter,player});
 look();unit.hp=40;const hits=look().filter(e=>e.type==='hit');assert.equal(hits.length,1);assert.equal(hits[0].name,'Heraldo');assert.equal(hits[0].boss,true);
});
test('cada voz de la misión 2 tiene su retrato en la radio',()=>{
 const Story=require('../mission-two-story'),faces=new Set(Story.beats.map(b=>{const face=Kit.faceFor(b.who);assert.ok(face,b.who);return face;}));
 for(const face of ['vega','cap','voz','heraldo','rey','reyvivo'])assert.ok(faces.has(face),face);
});
test('un aviso que ya no viene a cuento se descarta y uno urgente se adelanta',()=>{
 const {createRadio}=require('../mission-one-story'),said=[];
 const radio=createRadio([{id:'start',who:'A',text:'Hola.',when:()=>true},{id:'long',who:'A',text:'Charla.',when:c=>c.talk},{id:'tank',who:'A',text:'¡Tanque!',when:c=>c.near,urgent:true,until:c=>c.down}],/^$/,/^$/);
 const run=(c,time)=>{for(let t=0;t<time;t+=.1){const id=radio.update(c,.1)?.id;if(id&&said.at(-1)!==id)said.push(id);}};
 run({talk:false},.5);run({talk:true,near:true},20);assert.deepEqual(said,['start','tank','long']);
 const late=createRadio([{id:'start',who:'A',text:'Hola.',when:()=>true},{id:'tank',who:'A',text:'¡Tanque!',when:c=>c.near,until:c=>c.down}],/^$/,/^$/);
 said.length=0;for(let t=0;t<20;t+=.1){const id=late.update({near:t>.5,down:t>1},.1)?.id;if(id&&said.at(-1)!==id)said.push(id);}
 assert.deepEqual(said,['start']);
 // Lo que está sonando también cede si ya pasó y espera uno urgente.
 const cut=createRadio([{id:'start',who:'A',text:'Una explicación larga sobre la última torreta.',when:()=>true,until:c=>c.down},{id:'burn',who:'A',text:'Se acabó.',when:c=>c.down,urgent:true}],/^$/,/^$/);
 said.length=0;let at=0;for(let t=0;t<5;t+=.1){const id=cut.update({down:t>1},.1)?.id;if(id&&said.at(-1)!==id){said.push(id);at=t;}}
 assert.deepEqual(said,['start','burn']);assert.ok(at<1.6,'entra enseguida: '+at);
});
test('la radio deja libre el centro donde se trepa y no pisa la rueda de poderes ni las bajas',()=>{
 const css=read('combat-hud.css'),rule=css.match(/:has\(\.combat-feed\) #radio\{([^}]*)\}/)?.[1]||'';
 assert.match(rule,/left:auto;right:\d+px/);assert.ok(!css.includes('.boss-battle #radio'),'contra un jefe tampoco vuelve al centro');
 assert.match(css,/:has\(\.power-card\) #radio\{top:\d{3}px\}/);assert.match(css,/:has\(#radio:not\(\[hidden\]\)\) \.combat-feed\{top:\d{3}px\}/);
 assert.ok(read('combat-hud.js').includes("radio.classList.toggle('see-through'"),'se aclara si el cazador pasa por detrás');
});
test('con todas las formas, cada carta de personaje queda entera a la vista, también el superhéroe',()=>{
 const element=()=>{const e={style:{},dataset:{},children:[],attributes:{},setAttribute(k,v){e.attributes[k]=v;},getAttribute:k=>e.attributes[k],append(...n){e.children.push(...n);},replaceChildren(...n){e.children=n;},
  classes:new Set(),getContext:()=>({drawImage(){}})};e.classList={toggle:(n,on)=>on?e.classes.add(n):e.classes.delete(n)};return e;};
 const icon=()=>({image:{},frame:[0,0,40,48]}),window={ArcadeZombieForm:{icon},ArcadeRobotForm:{icon},ArcadeAdvancedForms:{icon}};
 require('node:vm').runInNewContext(read('character-wheel.js'),{window,document:{createElement:element}});
 const host=element(),wheel=window.ArcadeCharacterWheel.create(host,()=>{});wheel.setSprites({},[0,0,40,48],{},[0,0,40,48]);
 const cards=()=>host.children[1].children;
 for(const form of ['soldier','hero','tank']){
  wheel.update(form,true,false,true,0,true,true,true,true);
  assert.deepEqual(cards().map(c=>c.dataset.form),['soldier','wolf','zombie','robot','tank','fighter','hero']);assert.ok(host.classes.has('crowded'));
  const spots=cards().filter(c=>c.dataset.form!==form).map(c=>c.style.transform.match(/calc\((\d+)px.*?\),(\d+)px\) scale\((\.\d+)\)/).slice(1).map(Number));
  for(let i=0;i<spots.length;i++)for(let j=0;j<i;j++){const [x,y,k]=spots[i],[a,b]=spots[j];assert.ok(Math.abs(x-a)>=67*k||Math.abs(y-b)>=40,'sin solapes '+form);}
 }
 wheel.update('soldier',true,false);assert.equal(host.classes.has('crowded'),false,'con pocas formas se conserva el abanico');
});
test('la salida de la misión 3 es continua: Vega baja, el cazador sube y después cae la nave',()=>{
 const End=require('../mission-endings');
 for(const start of [7440,7600,7770]){
  const at=s=>s.player.hidden?s.cabin:s.player;let last=End.script(0,start),first=last;
  assert.equal(first.player.x,start,'arranca donde está el jugador');assert.equal(first.sink,0);
  for(let t=1/60;t<=End.DURATION;t+=1/60){
   const now=End.script(t,start);
   assert.ok(Math.hypot(now.heli.x-last.heli.x,now.heli.y-last.heli.y)<9,'helicóptero sin saltos en '+t.toFixed(2));
   assert.ok(Math.hypot(at(now).x-at(last).x,at(now).y-at(last).y)<9,'cazador sin saltos en '+t.toFixed(2));
   assert.ok(now.sink>=last.sink&&Math.abs(now.list-last.list)<.01,'la nave cae sin tirones');last=now;
  }
 }
 const jump=End.script(End.RUN[1]);assert.ok(End.GROUND-jump.heli.y<32&&Math.abs(jump.heli.x-End.DOOR-End.PICK)<2,'el helicóptero ya está abajo al saltar');
 assert.ok(End.script(End.BOARD).player.hidden&&End.script(End.FALL).sink===0,'sube antes de que la nave ceda');
 assert.ok(End.script(End.DURATION).sink>150);
});
test('cada estallido de la salida suena una sola vez',()=>{
 const End=require('../mission-endings');let heard=0;for(let t=0;t<End.DURATION;t+=1/60)heard+=End.blasts(t,t+1/60).length;
 const all=End.blasts(-1,End.DURATION+1).length;assert.ok(all>=12);assert.ok(Math.abs(heard-all)<=1);
});
test('el Centinela avisa antes de disparar y cada ataque pasa por sus poses',()=>{
 const Mecha=require('../air-mecha'),pose=(phase,age,shot=9)=>Mecha.stance({phase,age,shot,anim:0});
 assert.equal(pose('volley',.6).pose,0);assert.ok(pose('volley',.6).charge>.5,'el cañón se carga');assert.equal(pose('volley',1.2,.2).pose,4);assert.equal(pose('volley',1.2,.02).pose,0);assert.equal(pose('volley',2.4,.2).pose,0);
 assert.equal(pose('missiles',.2).pose,0);assert.equal(pose('missiles',.45).pose,5);assert.equal(pose('missiles',1.3).pose,0);
 assert.equal(pose('stomp',.6).pose,6);assert.equal(pose('stomp',1.1).pose,7);assert.equal(pose('stomp',1.8).pose,0);
 assert.equal(Mecha.POSES.length,8);
});
test('cada voz de la misión 3 tiene su retrato y la nave conoce al jugador por su número',()=>{
 const Story=require('../mission-three-story'),faces=Story.beats.filter(b=>!b.who.startsWith('MEGAFONÍA')).map(b=>{const face=Kit.faceFor(b.who);assert.ok(face,b.who);return face;});
 for(const face of ['vega','cap','centinela'])assert.ok(faces.includes(face),face);
 const ids=new Set(Story.beats.map(b=>b.id));for(const b of Story.beats)if(b.after)assert.ok(ids.has(b.after),b.after);
 assert.ok(Story.beats.some(b=>b.text.includes('El 09'))&&Story.config.outro.some(p=>p.text.includes('caja 09')));
});

test('disparar con el mouse no frena la subida por una escalera',()=>{
 const Mouse=require('../mouse-aim'),P=require('../physics'),A=require('../arsenal'),ladder={id:0,x:100,top:200,bottom:400};
 const climb=target=>{const p=P.createPlayer();Object.assign(p,{x:100,y:380,ladder,grounded:false});for(let i=0;i<60;i++){const input=Mouse.apply({up:true,fire:true},p,target,5);P.step(p,A.movementInput(p,input),1/60,[],{ladders:[ladder]});}return p.y;};
 assert.ok(climb({x:300,y:100})<300,'con el mouse sigue subiendo');assert.equal(climb(null),380,'sin mouse, arriba apunta mientras se dispara');
});
