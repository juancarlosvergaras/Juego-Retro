const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const B=require('../base'),Shell=require('../menu-shell'),Armory=require('../armory'),Arsenal=require('../arsenal'),U=require('../progression'),C=require('../campaign'),P=require('../physics');
const read=f=>fs.readFileSync(f,'utf8'),memory=()=>{const m=new Map();return{getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k)};};
test('el tablero empieza con una sola misión y enseña más según se completan',()=>{
 const first=B.board({level:1});assert.deepEqual(first.open.map(m=>m.id),['m1']);assert.equal(first.next.id,'m1');assert.deepEqual(first.done,[]);assert.match(first.coming.need,/misión 1/);
 const second=B.board({level:1,completed:[1]});assert.deepEqual(second.open.map(m=>m.id),['m1','m2']);assert.deepEqual(second.done,['m1'],'la cumplida queda tachada');assert.equal(second.next.id,'m2');
 const fork=B.board({level:2,completed:[1,2]});assert.deepEqual(fork.open.map(m=>m.id).sort(),['m1','m2','m3','m4']);
 const all=B.board({level:10,completed:[1,2,3,4,5,6,7,8,9,10],fighter:true,all:true,specials:['quimera','fuga','tren']});assert.equal(all.open.length,14);assert.equal(all.next.id,'puerto');assert.equal(all.coming,null);
});
test('cada misión tiene viaje, vehículo dibujado, fondo y enlace',()=>{
 const T=require('../viaje'),viaje=read('viaje.js').split('const VIEW=')[1],kinds=new Set(['jeep','moto','car','boat','heli','jet']);
 for(const m of B.board({developer:true}).open){const t=T.create(m.id,m.card);assert.equal(T.PAGES[m.card.href],m.id);assert.ok(kinds.has(t.by),m.id);assert.ok(t.text.length>20&&t.text.length<90,m.id+' '+t.text.length);
  const art=viaje.match(new RegExp('[{,\\s]'+m.id+":\\['([^']+)'"))?.[1];assert.ok(art&&fs.existsSync(art),m.id+' '+art);
  assert.ok(fs.existsSync(B.link(m).split('?')[0]));assert.equal(B.link(m).split('?')[1],m.special?'entry=resume':'entry=select');}
 // La barra dura al menos tres segundos aunque todo cargue al instante, y espera lo que haga falta si tarda.
 const ride=load=>{const t=T.create('m1',B.board().next.card);let time=0,ended=false,last=0;while(!t.done&&time<60){t.real=Math.min(.96,time/load);if(time>=load&&!ended){ended=true;T.finish(t);}T.advance(t,1/60);time+=1/60;assert.ok(t.shown>=last);last=t.shown;}assert.equal(t.shown,1);return time;};
 assert.ok(ride(.05)>=3&&ride(.05)<4);assert.ok(ride(9)>=9&&ride(9)<10.5);
 for(const id of ['m5','m9','quimera','puerto'])assert.equal(T.ROUTES[id][0],'boat',id+' es de agua');
});
test('los puestos no se pisan, se llega andando a todos y la gente responde por turnos',()=>{
 for(const place of Object.values(B.PLACES))for(const [i,a] of place.stations.entries())for(const b of place.stations.slice(i+1))assert.ok(Math.abs(a.x-b.x)>a.half+b.half,a.id+' y '+b.id);
 const done=['m1','m8'],s=B.create(done),old={...P.WORLD},p=P.createPlayer();
 try{const seen=new Set(),met=new Set();for(const [place,x] of [['base',45],['cuartel',50]]){s.place=place;s.pass=null;Object.assign(P.WORLD,{width:B.PLACES[place].width,height:B.HEIGHT,ground:B.FLOOR,top:0});Object.assign(p,{x,y:B.FLOOR,vx:0,ground:B.PLACES[place].platforms[0],grounded:true});
   for(let i=0;i<120*20;i++){P.step(p,{right:true},1/120,B.PLACES[place].platforms,{});B.update(s,p,1/120);const t=B.target(s,p);if(t?.kind==='station')seen.add(t.id);if(t?.kind==='person')met.add(t.person.id);}}
  assert.deepEqual([...seen].sort(),['armory','board','cuartel','salir','vega']);for(const n of B.PEOPLE)if(n.reach)assert.ok(met.has(n.id),'se puede hablar con '+n.id);
 }finally{Object.assign(P.WORLD,old);}
 assert.ok(!B.create([]).people.some(n=>n.id==='obreros'),'los obreros llegan al terminar la torre');
 const guard=s.people.find(n=>n.id==='guardia'),lines=new Set([0,1,2].map(()=>B.talk(s,guard).text));assert.equal(lines.size,3);assert.notEqual(B.radio(s).text,B.radio(s).text);
 for(const n of B.PEOPLE)for(const line of n.lines(done))assert.ok(line.length<130,line);
});
test('al cuartel se entra y se sale por su puerta, y el tablero está dentro',()=>{
 const s=B.create([]),p={x:B.HQ,facing:1,vx:0};assert.equal(B.target(s,p).id,'cuartel');assert.ok(!B.PLACES.base.stations.some(q=>q.id==='board'||q.id==='shop'),'fuera ya no hay tablero ni tienda de mejoras');
 assert.ok(B.go(s,'cuartel'));assert.ok(!B.go(s,'cuartel'),'una puerta cada vez');let dark=0;for(let i=0;i<120&&s.pass;i++){B.update(s,p,1/120);dark=Math.max(dark,B.veil(s));}
 assert.equal(s.place,'cuartel');assert.ok(dark>.9);assert.ok(p.x>60&&p.x<200);p.x=B.BOARD;assert.equal(B.target(s,p).id,'board');assert.ok(B.go(s,'base'));for(let i=0;i<120;i++)B.update(s,p,1/120);assert.equal(p.x,B.HQ);
 for(let i=0;i<14;i++){const x=B.CORK.x+(i%B.CORK.cols+1)*B.CORK.w,y=B.CORK.y+(Math.floor(i/B.CORK.cols)+1)*B.CORK.h;assert.ok(x<=B.BOARD+128&&y<=246,'la foto '+i+' cabe en el corcho');}
});
test('la cámara de la base no se mueve al girarse y la sala no enseña lo que no hay',()=>{
 const s=B.create([]),a={x:0},b={x:0};for(let i=0;i<600;i++){B.camera(s,a,{x:1200,facing:1},711,1/120);B.camera(s,b,{x:1200,facing:-1},711,1/120);}assert.equal(a.x,b.x);assert.ok(Math.abs(a.x+355.5-1200)<1);
 s.place='cuartel';const c={x:0};B.camera(s,c,{x:890},711,9);assert.equal(c.x,B.ROOM-711);B.camera(s,c,{x:890},1000,9);assert.equal(c.x,(B.ROOM-1000)/2);
});
test('la tecla M abre las mejoras en la base y en las misiones, y la armería solo vende armas',()=>{
 const game=read('base-game.js'),menu=read('main-menu.js');assert.match(game,/'KeyM'\)\{e\.preventDefault\(\);use\('shop'\)/);assert.match(menu,/KeyM[\s\S]{0,500}show\('shop'\)/);assert.match(game,/\['upgrades','powers'\]:\['armory'\]/);
 assert.ok(require('../key-hints').hints.some(h=>h.id==='shop'));assert.match(read('controls.js'),/\['shop','Mejoras','KeyM'/);
 const html=read('base.html');for(const k of ['M','W','Esc'])assert.ok(html.includes('<kbd>'+k+'</kbd>'),k);assert.doesNotMatch(html,/data-go="(board|armory)"/,'al tablero y a la armería se va andando');assert.doesNotMatch(game,/Digit1'\|\|/);assert.ok(html.includes('class="ink"')&&html.includes('id="board-string"'),'se elige sobre el papel');
});
test('hay exactamente cuatro mejoras y cada una arrastra lo que promete',()=>{
 const four=U.catalog.filter(c=>c.kind==='upgrade');assert.deepEqual(four.map(c=>c.name),['Fuerza cuerpo a cuerpo','Poder de armas','Potencia de habilidades','Agilidad']);
 const profile=U.fresh(),p={},e={hp:100,maxHp:100};profile.wallet=1e6;for(const c of four)assert.ok(U.buy(profile,c.id).ok);U.apply(profile,p,e,true);
 assert.ok(p.meleeBonus>1&&p.damageBonus>1&&p.rateBonus>1&&p.skillBonus>1&&p.regenLevel===1&&p.speedBonus>1&&p.maxJumps===3&&e.maxHp===110);
 const only=U.fresh(),q={};only.wallet=1e6;U.buy(only,'melee');U.apply(only,q,{hp:100,maxHp:100},true);assert.equal(q.damageBonus,1,'la fuerza no toca las armas');assert.ok(q.meleeBonus>1);
});
test('un perfil con las siete mejoras antiguas no pierde nada',()=>{
 const store=memory(),old={version:1,wallet:10,levels:{jump:3,jet:1,life:2,speed:1,damage:4,rate:2,regen:0}};store.setItem('obra10.progress.v1',JSON.stringify(old));
 const l=U.load(store).levels;for(const [id,n] of Object.entries(old.levels))assert.ok(l[id]>=n,id);assert.deepEqual([l.melee,l.damage,l.skill,l.speed],[4,4,4,3]);
 U.save(U.load(store),store);assert.deepEqual(U.load(store).levels,l,'volver a cargar no regala más');
});
test('la armería abre las armas según se avanza: en la primera misión, hacha, espada, pistola y AK',()=>{
 const inv=Arsenal.createInventory(),profile={wallet:1e6},on=n=>Armory.offers(inv,n).filter(o=>!o.locked).map(o=>o.slot).sort((a,b)=>a-b);
 assert.deepEqual(on(0),[2,3,5,10]);for(let n=1;n<=8;n++)assert.ok(on(n).length>=on(n-1).length);assert.equal(on(8).length,9);
 const no=Armory.buy(profile,inv,4,1);assert.equal(no.ok,false);assert.match(no.message,/1 misión más/);assert.equal(profile.wallet,1e6);
 assert.ok(Armory.buy(profile,inv,4,2).ok);assert.ok(inv.owned.includes(4),'el arma se tiene en cuanto se paga');assert.equal(inv.ammo[4],24,'con cargador y medio');assert.deepEqual(B.arrivals(1,2),[4]);assert.deepEqual(B.arrivals(3,4),[]);
 assert.ok(!Armory.offer({owned:[1,6],ammo:{6:2}},6,0).locked,'lo que ya se tiene se puede recargar');
});
test('los precios obligan a ahorrar y la munición es barata',()=>{
 // La primera misión paga unos 5.500 puntos; las demás, entre 10.000 y 15.000 (deployment/releases explica la medida).
 const FIRST=5500,LATER=12000,guns=Object.values(Armory.prices),total=guns.reduce((a,b)=>a+b,0);
 assert.ok(Armory.prices[5]<=FIRST-1500,'tras la 1 alcanza para el AK y la mejora que pide la 2');assert.ok(Armory.prices[5]+Armory.prices[10]>FIRST,'pero no para todo');
 assert.ok(Armory.prices[6]>LATER,'la más fuerte no se paga con una sola misión');assert.ok(total>LATER*4);
 for(const [slot,cost] of Object.entries(Armory.ammoPrices)){const w=Arsenal.weapons[slot];assert.ok(cost<=450&&cost<(Armory.prices[slot]??2000)*.08,w.name);}
});
test('se sale con cuatro armas como mucho, una por hueco, y lo demás espera en la base',()=>{
 const L=require('../equipo'),store=memory(),all={selected:5,owned:[1,2,3,4,5,6,7,8,9,10],ammo:{3:50,4:10,5:90,6:3,7:9,8:7,9:4}};C.stow(store,all);
 const go=C.loadout(store,'select').inventory;assert.equal(go.owned.length,4);assert.equal(new Set(go.owned.map(n=>L.groupOf(n).id)).size,4);
 assert.ok(L.write(store,{melee:10,main:null,side:7,bomb:null}));const light=C.loadout(store,'select').inventory;assert.deepEqual(light.owned,[10,7]);assert.deepEqual(light.ammo,{7:9});assert.equal(light.selected,7);
 light.ammo[7]=2;C.stow(store,light);const back=C.locker(store);assert.equal(back.owned.length,10,'nada se pierde');assert.equal(back.ammo[7],2);assert.equal(back.ammo[5],90);
 const inv={selected:7,owned:[10,7],ammo:{7:2}};C.rearm(store,inv,3);assert.deepEqual(inv.owned.sort((a,b)=>a-b),[3,10]);assert.equal(inv.ammo[3],50);assert.equal(inv.selected,3);assert.equal(C.locker(store).ammo[7],2);
 for(const g of L.GROUPS)for(const n of g.slots)assert.ok(Arsenal.weapons[n]);assert.equal(L.GROUPS.flatMap(g=>g.slots).length,Arsenal.weapons.length-1,'cada arma tiene su hueco');
});
test('la espada larga pega como el cuchillo y llega mucho más lejos',()=>{
 const [knife,sword]=[Arsenal.weapons[1],Arsenal.weapons[Arsenal.SWORD]];assert.equal(sword.damage,knife.damage);assert.ok(sword.range>knife.range*1.8&&sword.ammo===null);
 const Anim=require('../soldier-animation'),e={inventory:{selected:10},weaponAction:{slot:10,age:.1,duration:.44}},pose=Anim.pose({form:'soldier',grounded:true,facing:1,vx:0,anim:0},{},e);assert.equal(pose.sheet,'melee');assert.equal(pose.row,2);
 assert.ok(!Arsenal.canEquip('robot',10),'el robot solo lleva armas de fuego');
 const w={};new Function('window',read('melee-atlas.js'))(w);assert.equal(w.MELEE_FRAMES[2].length,8);assert.equal(w.SWORD_CLIP.length,8);assert.ok(fs.existsSync('assets/sprites/soldado-cuerpo-a-cuerpo-v2.webp'));
});
test('lo comprado en la base entra en la misión y lo gastado vuelve a la base',()=>{
 const store=memory(),inv=C.locker(store);assert.deepEqual(inv.owned,[1,3]);inv.owned.push(5);inv.ammo[5]=90;C.stow(store,inv);
 assert.deepEqual(C.loadout(store,'select').inventory.owned,[1,5,3]);
 C.write(store,{level:2,inventory:{selected:5,owned:[1,3,5],ammo:{3:4,5:11}}});assert.equal(C.locker(store).ammo[5],11);assert.equal(C.locker(store).ammo[3],36,'nadie sale sin balas de pistola');
 const more=C.locker(store);more.owned.push(9);more.ammo[9]=15;C.stow(store,more);const back=C.loadout(store,'resume',{inventory:{selected:5,owned:[1,3,5],ammo:{3:4,5:11}}}).inventory;assert.ok(back.owned.includes(9)&&back.ammo[9]===15&&back.ammo[5]===11);
 const legacy=memory();legacy.setItem('cap-dollar.campaign.v1',JSON.stringify({version:1,level:4,inventory:{selected:4,owned:[1,3,4,6],ammo:{4:9,6:2}}}));assert.deepEqual(C.locker(legacy).owned.sort(),[1,3,4,6],'las armas de antes se conservan');
});
test('una misión a medias ofrece continuar y una terminada no',()=>{
 const store=memory(),b=B.board({level:4,completed:[1,2]}),m4=b.list.find(m=>m.id==='m4');assert.equal(B.halfway(store,m4,4),false);
 store.setItem('cap-dollar.mission-four.v1','{"road":{}}');assert.equal(B.halfway(store,m4,4),true);assert.equal(B.halfway(store,m4,5),false);assert.match(B.link(m4,true),/entry=resume/);
});
test('los enlaces viejos al mapa llevan al tablero y todas las misiones vuelven a la base',()=>{
 assert.equal(Shell.toBase({search:'?menu=levels',hash:'#fuga'}),'base.html#fuga');assert.equal(Shell.toBase({search:'?menu=levels&evaluar=1',hash:''}),'base.html?evaluar=1#tablero');assert.equal(Shell.toBase({search:'?entry=select',hash:''}),'');
 for(const f of fs.readdirSync('.').filter(f=>/-game\.js$/.test(f)&&f!=='base-game.js'))assert.doesNotMatch(read(f),/menu=levels|assign\('index\.html'\)/,f);
 assert.match(read('mission-results.js'),/Volver a la base/);
});
test('la página de la base carga sus piezas en orden y se puede usar con teclado, ratón y dedo',()=>{
 const html=read('base.html'),order=['physics.js','campaign.js','arsenal.js','mission-map.js','armory.js','shop-ui.js','base.js','base-renderer.js','base-game.js'].map(f=>html.indexOf('src="'+f+'"'));assert.ok(order.every((n,i)=>n>0&&(!i||n>order[i-1])),order.join());
 const game=read('base-game.js');for(const id of new Set([...game.matchAll(/\$\('([\w-]+)'\)/g)].map(m=>m[1])))assert.ok(html.includes('id="'+id+'"'),id);
 assert.match(game,/pointerdown/);assert.match(game,/ArcadeControls\.poll/);for(const id of ['panel-kit','kit-groups','kit-go'])assert.ok(html.includes('id="'+id+'"'),id);
 for(const f of [...read('base-renderer.js').matchAll(/'(assets\/[^']+)'/g),...read('viaje.js').matchAll(/'(assets\/[^']+)'/g)].map(m=>m[1]))assert.ok(fs.existsSync(f),f);
});
test('la base sigue siendo compacta: Cap del tamaño de las puertas, cuartel y armería juntos y helicóptero a su escala',()=>{
 const x=id=>B.STATIONS.find(s=>s.id===id).x;assert.ok(x('armory')-x('cuartel')<560,'del cuartel a la armería se tarda poco');assert.ok(46*B.BODY/B.HEIGHT>.16,'Cap no se pierde en la escena');assert.ok(46*B.BODY>.66*94,'y llena la puerta del cuartel');
 const scale=Number(read('base-renderer.js').match(/images\.heli,PAD,FLOOR\+\d+,([\d.]+)/)[1]);assert.ok(70*scale>=46*B.BODY,'cabe por la puerta del helicóptero');
 for(const n of B.PEOPLE)for(const at of n.walk||[n.x,n.pair||n.x])assert.ok(at>30&&at<B.PLACES[n.place].width-30,n.id);
 const py=read('assets/worlds/build-base.py'),[w,h,floor,,pad,room]=py.match(/W, H, FLOOR, BACK, PAD, ROOM = (\d+), (\d+), (\d+), (\d+), (\d+), (\d+)/).slice(1).map(Number);assert.deepEqual([w,h,floor,pad,room],[B.WIDTH,B.HEIGHT,B.FLOOR,B.PAD,B.ROOM],'la imagen y las reglas usan las mismas medidas');
 const [quay,hq,arm]=py.match(/QUAY, HQ, ARM, TOWER = (\d+), (\d+), (\d+)/).slice(1).map(Number);assert.deepEqual([quay,hq,arm],[B.QUAY,B.HQ,B.ARM]);
});

test('tener los premios de un especial no lo marca como completado: hay que terminarlo',()=>{
 // El modo desarrollador da todas las formas y poderes; al pasar la misión 1 solo debe tacharse la 1.
 const all={heroUnlocked:true,arsenalUnlocked:true,goldenKey:true,owned:['cloak']};
 assert.deepEqual(B.board({level:1,completed:[1],developer:true,profile:all}).done,['m1']);assert.deepEqual(B.board({level:1,completed:[1],developer:true,specials:['tren'],profile:all}).done.sort(),['m1','tren']);
 globalThis.ArcadeProgression=U;try{
  const dev=memory();const p=U.fresh();Object.assign(p,all);U.save(p,dev);globalThis.ArcadeDeveloperMode={active:()=>true};assert.deepEqual(C.specialsDone(dev),[]);assert.equal(C.missionsDone(dev),0);
  // Una partida antigua, sin esa marca, conserva lo que terminó; y a partir de ahí los premios ya no cuentan.
  delete globalThis.ArcadeDeveloperMode;const old=memory(),q=U.fresh();q.heroUnlocked=true;U.save(q,old);assert.deepEqual(C.specialsDone(old),['quimera']);q.arsenalUnlocked=true;U.save(q,old);assert.deepEqual(C.specialsDone(old),['quimera']);C.markCompleted(old,'tren');assert.deepEqual(C.specialsDone(old),['quimera','tren']);
 }finally{delete globalThis.ArcadeProgression;delete globalThis.ArcadeDeveloperMode;}
 const D=require('../developer-mode');for(const id of ['quimera','fuga','tren','puerto'])assert.ok(D.SAVE_KEYS.includes('cap-dollar.completed.v1:'+id),id);
});
test('el botón de tienda de la ventana pequeña abre la tienda y devuelve a esa ventana',()=>{
 const menu=read('main-menu.js');assert.match(menu,/shop\.id='overlay-shop'[\s\S]{0,140}show\('shop'\);direct=true/);assert.match(menu,/back\.onclick=\(\)=>direct\?leaveShop\(\):show\('home'\)/);assert.doesNotMatch(menu,/Menú · Tienda · Ajustes/);
});

test('el viaje rueda en un hilo aparte y en la página solo si el navegador no lo permite',()=>{
 const v=read('viaje.js');assert.match(v,/transferControlToOffscreen/);assert.match(v,/new root\.Worker\(scriptOf\('viaje'\)\)/);assert.match(v,/createImageBitmap/);assert.match(v,/run\(plain,t,size\)/);
 // El lienzo se reserva al abrir la página, y la escena acaba donde empieza la franja de la frase: ni ruedas ni cascos cortados.
 assert.match(v,/type:'warm',canvas:off/);assert.match(v,/scripts:atlases\(\),box:size\(\)/,'el helicóptero y Cap también llegan al hilo');assert.match(v,/const h=full-strip\(full\)/);assert.match(v,/low=strip\(h\)/);
 // Un mundo sin documento: el guion se queda atendiendo mensajes y no toca la página.
 const vm=require('node:vm'),sent=[],w={importScripts(){},postMessage:m=>sent.push(m),performance,fetch:()=>new Promise(()=>{}),setTimeout,clearTimeout};w.globalThis=w;vm.runInNewContext(v,w);assert.equal(typeof w.onmessage,'function');assert.equal(w.ArcadeTravel,undefined);
 for(const f of fs.readdirSync('.').filter(f=>f.endsWith('.html')&&read(f).includes('src="viaje.js"')))for(const need of ['jeep-atlas.js','helicopter-atlas.js','soldier-v2-atlas.js'])assert.ok(read(f).includes('src="'+need+'"'),f+' '+need);
});
test('el tablero es siempre la misma rejilla de cinco por tres y se maneja con teclas',()=>{
 const css=read('base.css'),game=read('base-game.js'),html=read('base.html');assert.match(css,/repeat\(5,minmax\(0,1fr\)\);grid-template-rows:repeat\(3,minmax\(0,1fr\)\)/);assert.ok(B.board({developer:true}).open.length<=15,'caben todas');assert.doesNotMatch(css,/#board-posters\.many/);
 for(const code of ['ArrowLeft','KeyA','ArrowUp','KeyW','Enter','NumpadEnter','Space'])assert.ok(game.includes(code),code);assert.match(game,/data-mission="m'\+n/);assert.match(html,/class="board-keys"/);
});
test('una misión tachada no pierde su X al pasar las siguientes, ni en partida normal ni en modo desarrollador',()=>{
 const D=require('../developer-mode'),ids=[1,2,3,4,5,6,7,8,9,10,'quimera','fuga','tren','puerto'],crossed=store=>[...C.completedMissions(store),...C.specialsDone(store)];
 globalThis.ArcadeProgression=U;try{
  const normal=memory();normal.setItem('cap-dollar.specials-sorted.v1','1');
  ids.forEach((id,i)=>{C.markCompleted(normal,id);assert.deepEqual(crossed(normal),ids.slice(0,i+1),'normal '+id);});
  // En modo desarrollador la media hora caduca entre una misión y otra y hay que activarlo de nuevo.
  let time=1000;const own=memory(),session=memory(),now=()=>time;own.setItem('cap-dollar.specials-sorted.v1','1');
  ids.forEach((id,i)=>{
   assert.equal(D.create(own,session,now).start(),true);const page=D.create(own,session,now);assert.deepEqual(crossed(page.storage()),ids.slice(0,i),'antes de '+id);
   C.markCompleted(page.storage(),id);assert.deepEqual(crossed(D.create(own,session,now).storage()),ids.slice(0,i+1),'desarrollador '+id);
   if(i%2)page.stop();else time+=31*60*1000;
  });
  // La partida normal sigue sin nada completado: solo se guarda el apunte aparte.
  assert.deepEqual(crossed(own),[]);assert.equal(JSON.parse(own.getItem(D.MARKS)).length,14);
 }finally{delete globalThis.ArcadeProgression;}
});
test('cada persona de la base se dibuja una sola vez',()=>{
 const code=read('base-renderer.js');assert.equal((code.match(/n\.id==='mora'/g)||[]).length,1);assert.match(code,/if\(n\.behind\|\|n\.place!==s\.place\)continue;/);
 assert.equal((code.match(/[^n]\scrowd\(c,s\)|;crowd\(c,s\)/g)||[]).length,2,'una vez fuera y otra dentro');
});
test('las frases de la base salen barajadas, sin repetir hasta oírlas todas',()=>{
 const s=B.create(['m1','m8','m10']);let differ=0;
 for(const n of s.people){const total=n.lines(s.done).length;if(total<3)continue;assert.ok(total>=4,n.id+' tiene de qué hablar');
  const round=()=>Array.from({length:total},()=>B.talk(s,n).text);let last=null;const orders=[];
  for(let k=0;k<6;k++){const r=round();assert.equal(new Set(r).size,total,'las dice todas');assert.notEqual(r[0],last,'no repite al volver a empezar');last=r.at(-1);orders.push(r.join());}
  differ+=new Set(orders).size>1;}
 assert.ok(differ>=5,'el orden cambia');const v=new Set(Array.from({length:6},()=>B.radio(s).text));assert.equal(v.size,6);
});
test('en el tablero el círculo es de la siguiente, y en modo desarrollador el armario está lleno',()=>{
 const css=read('base.css');assert.match(css,/\.poster\.next::after\{content:''/);assert.doesNotMatch(css,/aria-pressed=true\]::after/);
 const b=B.board({level:4,completed:[1,2,3]});assert.equal(b.next.id,'m4');assert.deepEqual(b.done,['m1','m2','m3']);
 const dev=read('developer-mode.js');assert.match(dev,/cap-dollar\.armory\.v1',JSON\.stringify\(\{selected:5,owned:Array\.from\(\{length:10\}/);
 // Con todo comprado, de la base sale una cosa por hueco.
 const Kit=require('../equipo'),full={owned:[1,2,3,4,5,6,7,8,9,10],ammo:{3:9999,4:9999,5:9999,6:9999,7:9999,8:9999,9:9999},selected:5},pack=Kit.pack(full,Kit.settle({},full.owned));
 assert.equal(pack.owned.length,4);assert.equal(new Set(pack.owned.map(n=>Kit.groupOf(n).id)).size,4);
});
