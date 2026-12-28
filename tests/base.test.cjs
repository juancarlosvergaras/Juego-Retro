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
 for(const [i,a] of B.STATIONS.entries())for(const b of B.STATIONS.slice(i+1))assert.ok(Math.abs(a.x-b.x)>a.half+b.half,a.id+' y '+b.id);
 const done=['m1','m8'],s=B.create(done),old={...P.WORLD},p=P.createPlayer();Object.assign(P.WORLD,{width:B.WIDTH,height:B.HEIGHT,ground:B.FLOOR,top:0});
 try{Object.assign(p,{x:B.START,y:B.FLOOR});const seen=new Set(),met=new Set();for(let i=0;i<120*16;i++){P.step(p,{right:true},1/120,B.PLATFORMS,{});B.update(s,p,1/120);const t=B.target(s,p);if(t?.kind==='station')seen.add(t.id);if(t?.kind==='person')met.add(t.person.id);}
  assert.deepEqual([...seen].sort(),['armory','board','menu','shop','vega']);assert.ok(met.has('obreros')&&met.has('guardia')&&met.has('patrullera'),[...met].join());
 }finally{Object.assign(P.WORLD,old);}
 assert.ok(!B.create([]).people.some(n=>n.id==='obreros'),'los obreros llegan al terminar la torre');
 const guard=s.people.find(n=>n.id==='guardia'),lines=new Set([0,1,2].map(()=>B.talk(s,guard).text));assert.equal(lines.size,3);assert.notEqual(B.radio(s).text,B.radio(s).text);
 for(const n of B.PEOPLE)for(const line of n.lines(done))assert.ok(line.length<130,line);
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
test('la base es compacta: Cap manda en la escena, las tiendas están juntas y el helicóptero es de su tamaño',()=>{
 const x=id=>B.STATIONS.find(s=>s.id===id).x;assert.ok(x('board')-x('shop')<260&&x('armory')-x('board')<380,'del taller a la armería hay tres pasos');assert.ok(B.WIDTH/(B.HEIGHT*16/9)<3.3,'poco más de tres pantallas');
 assert.ok(46*B.BODY/B.HEIGHT>.18,'Cap ocupa casi un quinto del alto');assert.ok(46*B.BODY>.7*82*B.S,'y llena la puerta del barracón');
 const scale=Number(read('base-renderer.js').match(/images\.heli,PAD,FLOOR\+\d+,([\d.]+)/)[1]);assert.ok(70*scale>=46*B.BODY,'cabe por la puerta del helicóptero');
 for(const n of B.PEOPLE)for(const at of n.walk||[n.x,n.pair||n.x])assert.ok(at>30&&at<B.WIDTH-30,n.id);
 const [w,h,floor]=read('assets/worlds/build-base.py').match(/W, H, FLOOR, S, PAD = (\d+), (\d+), (\d+)/).slice(1).map(Number);assert.deepEqual([w,h,floor],[B.WIDTH,B.HEIGHT,B.FLOOR],'la imagen y las reglas usan las mismas medidas');
});
