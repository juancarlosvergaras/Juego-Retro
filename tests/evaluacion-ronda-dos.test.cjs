// Correcciones de la segunda ronda de evaluación.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const P=require('../physics');
test('un doble salto a tiempo vuelve a contar la caída desde ahí; sin él, la caída larga duele',()=>{
 const drop=P.EXTENSION.tileHeight*2+120,floor=[{id:0,x:0,y:2000,w:700,kind:'ground',thickness:20}];
 const fall=at=>{const p=P.createPlayer();Object.assign(p,{x:300,y:2000-drop,vy:0,grounded:false,ground:null,jumps:1,fallPeak:2000-drop,maxJumps:2});let worst=0,used=false;for(let i=0;i<900&&!p.grounded;i++){const jumpPressed=!used&&at&&p.y>2000-at;if(jumpPressed)used=true;P.step(p,{jumpPressed,jumpHeld:true},1/120,floor,{ladders:[],anchors:[]});worst=Math.max(worst,p.fallDamage||0);}assert.ok(p.grounded);return worst;};
 assert.ok(fall(0)>0,'caer desde muy alto hiere');assert.equal(fall(200),0,'el doble salto la frena');
});
test('en el suelo solo hay munición: ningún mundo dibuja armas para recoger',()=>{
 const src=fs.readFileSync('pickup-renderer.js','utf8');assert.match(src,/municion-7\.webp/);assert.doesNotMatch(src,/WeaponRenderer/);assert.ok(fs.existsSync('assets/sprites/municion-7.webp'));
 for(const f of fs.readdirSync('.').filter(f=>f.endsWith('.js')&&!['weapon-renderer.js','sea-sprites.js','base-renderer.js','base-game.js'].includes(f)))assert.doesNotMatch(fs.readFileSync(f,'utf8'),/WeaponRenderer\??\.pickup\(/,f);
});
test('todas las páginas cargan la interfaz de píxel al final, con su letra y sus piezas',()=>{
 for(const f of fs.readdirSync('.').filter(f=>f.endsWith('.html'))){const css=[...fs.readFileSync(f,'utf8').matchAll(/href="([\w-]+\.css)"/g)].map(m=>m[1]);assert.equal(css.at(-1),'pixel-ui.css',f);}
 const css=fs.readFileSync('pixel-ui.css','utf8');assert.equal((css.match(/data:font\/woff2;base64,[A-Za-z0-9+/=]{2000,}/g)||[]).length,2,'la letra va dentro');for(const m of css.matchAll(/url\('(assets[^']+)'\)/g))assert.ok(fs.existsSync(m[1]),m[1]);
});
test('con un menú abierto en plena misión la música sigue, más baja, y los efectos paran',()=>{
 for(const f of fs.readdirSync('.').filter(f=>/-game\.js$/.test(f)&&!['base-game.js','velada-game.js'].includes(f)))assert.match(fs.readFileSync(f,'utf8'),/audio\.rest\(\)/,f);
 // En La Velada el paseo baja la música; en pleno duelo se detiene, porque la canción es la partida.
 assert.match(fs.readFileSync('velada-game.js','utf8'),/if\(mode==='town'\)sound\.soft\(true\);else sound\.pause\(\)/);
 assert.match(fs.readFileSync('game.js','utf8'),/sound\.rest\(\)/);assert.match(fs.readFileSync('sound-effects.js','utf8'),/setSoft\?\.\(!!score&&!value\)/);assert.match(fs.readFileSync('music.js','utf8'),/soft&&!previewing\?\.55:1/);
});

// ── Shift apunta quieto y el gancho se gana ──
const C=require('../controls');
test('Control (o C) apunta sin moverse, Shift corre y K no hace nada',()=>{
 const f=C.fresh();for(const code of ['ControlLeft','ControlRight','KeyC'])assert.equal(C.keyboardAction(f,code).id,'aimHold');for(const code of ['ShiftLeft','ShiftRight'])assert.equal(C.keyboardAction(f,code).id,'run');assert.equal(C.keyboardAction(f,'KeyK'),undefined);
 const held=(ids,v)=>C.decorateInput({},new Set(ids),null,v);assert.ok(!held(['right']).run);assert.ok(held(['right','run']).run);
 const hold=held(['right','up','run','aimHold']);assert.ok(!hold.right&&!hold.run&&hold.aimVector.x>.7&&hold.aimVector.y<-.7);held([]);
 // Al volante nadie se detiene; en la moto se suelta el manillar para apuntar con las teclas.
 const ride=held(['right','run','aimHold'],true);assert.ok(ride.right&&ride.run&&!ride.aimHold);const bike=held(['right','aimHold'],'moto');assert.ok(!bike.right&&bike.aimVector.x===1);held([]);
 const old=C.clean({keyboard:{aimHold:'ShiftLeft',jump:'KeyV'}});assert.equal(old.keyboard.aimHold,undefined);assert.equal(old.keyboard.jump,'KeyV','lo demás se conserva');
 for(const p of fs.readdirSync('.').filter(p=>p.endsWith('.html')))assert.doesNotMatch(fs.readFileSync(p,'utf8'),/<kbd>K<\/kbd>/,p);
});
test('andar es algo más lento que antes y correr con Shift algo más rápido',()=>{
 const old={...P.WORLD};Object.assign(P.WORLD,{width:9000,height:700,ground:600,top:0});try{
  const floor=[{id:0,x:0,y:600,w:9000,kind:'ground',thickness:20}],go=run=>{const p=Object.assign(P.createPlayer(),{x:400,y:600,ground:floor[0]});for(let i=0;i<120;i++)P.step(p,{right:true,run},1/120,floor,{ladders:[],anchors:[]});return p.vx;};
  assert.ok(go(false)>150&&go(false)<220,'andar '+go(false));assert.ok(go(true)>220&&go(true)<270,'correr '+go(true));
 }finally{Object.assign(P.WORLD,old);}
});
test('quieto con Control y con el mouse manda el puntero; con solo teclado, las direcciones',()=>{
 const M=require('../mouse-aim'),p=P.createPlayer();p.x=100;p.y=600;const hold=C.decorateInput({},new Set(['right','aimHold']),null);C.decorateInput({},new Set(),null);
 assert.ok(M.apply(hold,p,{x:100,y:100}).aimVector.y<-.8,'mira al puntero');assert.equal(M.apply(hold,p,null).aimVector.x,1);
 // Y con los eventos de verdad: mover el mouse no se toma por el stick del mando.
 const on={},canvas={width:200,height:200,style:{},classList:{toggle(){}},getBoundingClientRect:()=>({left:0,top:0,width:200,height:200}),addEventListener:(t,f)=>on[t]=f},m=M.bind(canvas,{});on.pointermove({type:'pointermove',pointerType:'mouse',clientX:100,clientY:10,buttons:0});
 assert.ok(m.apply(hold,p).aimVector.y<-.8);assert.equal(m.source,'mouse');
});
test('no hay gancho en ninguna misión hasta ganar el lanzador de telaraña, y al ganarlo sirve en el acto',()=>{
 const U=require('../progression'),profile=U.fresh(),p=P.createPlayer(),e={hp:100,maxHp:100},roof=[{id:1,x:0,y:400,w:700,kind:'deck',thickness:18},{id:0,x:0,y:560,w:700,kind:'ground',thickness:20}];
 Object.assign(p,{x:300,y:560,grounded:true,ground:roof[1]});U.apply(profile,p,e);assert.ok(p.noHook);assert.equal(P.findAnchor(p,[],roof),null);P.step(p,{hookPressed:true,hookHeld:true},1/120,roof,{ladders:[],anchors:[]});assert.equal(p.rope,null);
 profile.webLauncher=true;U.apply(profile,p,e);assert.ok(!p.noHook);assert.ok(P.findAnchor(p,[],roof));P.step(p,{hookPressed:true,hookHeld:true},1/120,roof,{ladders:[],anchors:[]});assert.ok(p.rope);
 const H=require('../key-hints').create();H.lock('hook',true);const s={form:'soldier',forms:1};assert.ok(!H.list(s).some(h=>h.id==='hook'));H.lock('hook',false);assert.ok(H.list(s).some(h=>h.id==='hook'));
});
test('la torre se sube entera sin gancho ni jetpack: a saltos y por escaleras',()=>{
 const plats=P.createPlatforms().filter(q=>!q.arena&&!q.crane),ladders=P.createLadders(),RISE=138,GAP=118,seen=new Set([0]),queue=[0];
 const gap=(a,b)=>Math.max(0,Math.max(a.x,b.x)-Math.min(a.x+a.w,b.x+b.w));
 while(queue.length){const a=plats[queue.shift()];for(const [i,b] of plats.entries()){if(seen.has(i))continue;const rise=a.y-b.y,jump=rise<=RISE&&gap(a,b)<=GAP,climb=ladders.some(l=>Math.abs(l.bottom-a.y)<14&&Math.abs(l.top-b.y)<14&&l.x>a.x-12&&l.x<a.x+a.w+12&&l.x>b.x-26&&l.x<b.x+b.w+26);if(jump||climb){seen.add(i);queue.push(i);}}}
 const decks=[...new Set(plats.filter(q=>q.kind==='deck').map(q=>q.y))];for(const y of decks)assert.ok(plats.some((q,i)=>q.y===y&&q.kind==='deck'&&seen.has(i)),'no se llega a la altura '+y);
});

// ── Tercera ronda ──
test('el lobo ganado y las estrellas cogidas se conservan al repetir una misión',()=>{
 const U=require('../progression'),Z=require('../zombie-form'),Ch=require('../challenges'),E=require('../encounter'),disk=new Map(),store={getItem:k=>disk.get(k)??null,setItem:(k,v)=>disk.set(k,v)};
 const profile=U.fresh(),p=P.createPlayer(),e=E.createEncounter();U.apply(profile,p,e);assert.ok(!Z.change(e,p,'wolf'),'antes de ganarlo no');
 profile.wolfUnlocked=true;profile.stars.m1=[0,2];U.save(profile,store);const back=U.load(store),q=P.createPlayer(),again=E.createEncounter();U.apply(back,q,again);assert.ok(!again.won&&Z.change(again,q,'wolf'));
 const s=Ch.create(P.createPlatforms());Ch.keep(s,back.stars.m1);assert.deepEqual(s.stars.map(x=>x.taken),[true,false,true]);
 const last=s.stars[1],pay=()=>Ch.update(s,{x:last.x,y:last.y+23,h:46},{damageTaken:0},.01);assert.equal(pay().filter(r=>r.id==='stars').length,1);
 U.carryStars(back,'m1',{list:s.stars,store});const full=Ch.create(P.createPlatforms());Ch.keep(full,U.load(store).stars.m1);assert.ok(full.stars.every(x=>x.taken));assert.equal(Ch.update(full,{x:0,y:0},{damageTaken:0},.01).length,0,'no se vuelven a pagar');
 const set=new Set(['a']),taken=new Set();back.stars.m6=['b'];U.carryStars(back,'m6',{set,taken,store});assert.deepEqual([...set].sort(),['a','b']);assert.ok(taken.has('b'));assert.deepEqual(U.load(store).stars.m6.sort(),['a','b']);
 for(const n of ['two','three','four','five','six','seven','eight'])assert.match(fs.readFileSync('level-'+n+'-game.js','utf8'),/carryStars\(/,n);
});
test('al helicóptero sin el secreto se sube con W dos veces: la primera solo pregunta',()=>{
 const game=fs.readFileSync('game.js','utf8');assert.match(game,/¿Estás seguro\?/);assert.match(game,/const press=!!controls\.up&&!controls\.fire&&!upHeld/);
});
