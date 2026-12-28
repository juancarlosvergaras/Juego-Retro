const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const B=require('../base'),Shell=require('../menu-shell'),Armory=require('../armory'),Arsenal=require('../arsenal'),U=require('../progression'),C=require('../campaign'),P=require('../physics');
const read=f=>fs.readFileSync(f,'utf8'),memory=()=>{const m=new Map();return{getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k)};};
test('el tablero empieza con una sola misión y enseña más según se completan',()=>{
 const first=B.board({level:1});assert.deepEqual(first.open.map(m=>m.id),['m1']);assert.equal(first.next.id,'m1');assert.deepEqual(first.done,[]);assert.match(first.coming.need,/misión 1/);
 const second=B.board({level:1,completed:[1]});assert.deepEqual(second.open.map(m=>m.id),['m1','m2']);assert.deepEqual(second.done,['m1'],'la cumplida queda tachada');assert.equal(second.next.id,'m2');
 const fork=B.board({level:2,completed:[1,2]});assert.deepEqual(fork.open.map(m=>m.id).sort(),['m1','m2','m3','m4']);
 const all=B.board({level:10,completed:[1,2,3,4,5,6,7,8,9,10],fighter:true,all:true,profile:{heroUnlocked:true,arsenalUnlocked:true,goldenKey:false,owned:['cloak']}});assert.equal(all.open.length,14);assert.equal(all.next.id,'puerto');assert.equal(all.coming,null);
});
test('cada misión tiene viaje, vehículo dibujado, fondo y enlace',()=>{
 const viaje=read('base-viaje.js'),kinds=new Set(['jeep','moto','car','boat','heli','jet']);
 for(const m of B.board({developer:true}).open){const t=B.travel(m);assert.ok(kinds.has(t.by),m.id);assert.ok(t.text.length>20&&t.text.length<90,m.id+' '+t.text.length);
  const art=viaje.match(new RegExp('[{,\\s]'+m.id+":\\['([^']+)'"))?.[1];assert.ok(art&&fs.existsSync(art),m.id+' '+art);
  assert.ok(fs.existsSync(B.link(m).split('?')[0]));assert.equal(B.link(m).split('?')[1],m.special?'entry=resume':'entry=select');}
 const t=B.travel(B.board().next);let steps=0;while(!t.done){B.advance(t,.1);steps++;}assert.ok(steps*.1<8,'ningún viaje pasa de ocho segundos');
 for(const id of ['m5','m9','quimera','puerto'])assert.equal(B.ROUTES[id][0],'boat',id+' es de agua');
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
 const html=read('base.html');for(const k of ['M','W','1','2','Esc'])assert.ok(html.includes('<kbd>'+k+'</kbd>'),k);assert.ok(html.includes('class="ink"')&&html.includes('id="board-string"'),'se elige sobre el papel');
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
test('las armas llegan a la armería cada dos misiones y no se venden antes',()=>{
 const steps=[...new Set(Object.values(Armory.UNLOCK))].sort((a,b)=>a-b);assert.deepEqual(steps,[0,2,4,6,8]);
 const inv=Arsenal.createInventory(),profile={wallet:1e6};assert.ok(Armory.offer(inv,5,1).locked);const no=Armory.buy(profile,inv,5,1);assert.equal(no.ok,false);assert.match(no.message,/1 misión más/);assert.equal(profile.wallet,1e6);
 assert.ok(Armory.buy(profile,inv,5,2).ok);assert.deepEqual(B.arrivals(1,2).sort(),[4,5]);assert.deepEqual(B.arrivals(2,3),[]);
 assert.ok(!Armory.offer({owned:[1,6],ammo:{6:2}},6,0).locked,'lo que ya se tiene se puede recargar');
});
test('lo comprado en la base entra en la misión y lo gastado vuelve a la base',()=>{
 const store=memory(),inv=C.locker(store);assert.deepEqual(inv.owned,[1,3]);inv.owned.push(5);inv.ammo[5]=90;C.stow(store,inv);
 assert.deepEqual(C.loadout(store,'select').inventory.owned,[1,3,5]);
 C.write(store,{level:2,inventory:{selected:5,owned:[1,3,5],ammo:{3:4,5:11}}});assert.equal(C.locker(store).ammo[5],11);assert.equal(C.locker(store).ammo[3],36,'nadie sale sin balas de pistola');
 const more=C.locker(store);more.owned.push(8);more.ammo[8]=15;C.stow(store,more);const back=C.loadout(store,'resume',{inventory:{selected:5,owned:[1,3,5],ammo:{3:4,5:11}}}).inventory;assert.ok(back.owned.includes(8)&&back.ammo[8]===15&&back.ammo[5]===11);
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
 const html=read('base.html'),order=['physics.js','campaign.js','arsenal.js','mission-map.js','armory.js','shop-ui.js','base.js','base-renderer.js','base-viaje.js','base-game.js'].map(f=>html.indexOf('src="'+f+'"'));assert.ok(order.every((n,i)=>n>0&&(!i||n>order[i-1])),order.join());
 const game=read('base-game.js');for(const id of new Set([...game.matchAll(/\$\('([\w-]+)'\)/g)].map(m=>m[1])))assert.ok(html.includes('id="'+id+'"'),id);
 assert.match(game,/pointerdown/);assert.match(game,/ArcadeControls\.poll/);assert.match(html,/id="base-skip"/);
 for(const f of [...read('base-renderer.js').matchAll(/'(assets\/[^']+)'/g),...read('base-viaje.js').matchAll(/'(assets\/[^']+)'/g)].map(m=>m[1]))assert.ok(fs.existsSync(f),f);
});
test('la base sigue siendo compacta: Cap del tamaño de las puertas, cuartel y armería juntos y helicóptero a su escala',()=>{
 const x=id=>B.STATIONS.find(s=>s.id===id).x;assert.ok(x('armory')-x('cuartel')<560,'del cuartel a la armería se tarda poco');assert.ok(46*B.BODY/B.HEIGHT>.16,'Cap no se pierde en la escena');assert.ok(46*B.BODY>.66*94,'y llena la puerta del cuartel');
 const scale=Number(read('base-renderer.js').match(/images\.heli,PAD,FLOOR\+\d+,([\d.]+)/)[1]);assert.ok(70*scale>=46*B.BODY,'cabe por la puerta del helicóptero');
 for(const n of B.PEOPLE)for(const at of n.walk||[n.x,n.pair||n.x])assert.ok(at>30&&at<B.PLACES[n.place].width-30,n.id);
 const py=read('assets/worlds/build-base.py'),[w,h,floor,,pad,room]=py.match(/W, H, FLOOR, BACK, PAD, ROOM = (\d+), (\d+), (\d+), (\d+), (\d+), (\d+)/).slice(1).map(Number);assert.deepEqual([w,h,floor,pad,room],[B.WIDTH,B.HEIGHT,B.FLOOR,B.PAD,B.ROOM],'la imagen y las reglas usan las mismas medidas');
 const [quay,hq,arm]=py.match(/QUAY, HQ, ARM, TOWER = (\d+), (\d+), (\d+)/).slice(1).map(Number);assert.deepEqual([quay,hq,arm],[B.QUAY,B.HQ,B.ARM]);
});
