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
 for(const f of fs.readdirSync('.').filter(f=>f.endsWith('.js')&&!['weapon-renderer.js','sea-sprites.js','base-renderer.js'].includes(f)))assert.doesNotMatch(fs.readFileSync(f,'utf8'),/WeaponRenderer\??\.pickup\(/,f);
});
test('todas las páginas cargan la interfaz de píxel al final, con su letra y sus piezas',()=>{
 for(const f of fs.readdirSync('.').filter(f=>f.endsWith('.html'))){const css=[...fs.readFileSync(f,'utf8').matchAll(/href="([\w-]+\.css)"/g)].map(m=>m[1]);assert.equal(css.at(-1),'pixel-ui.css',f);}
 const css=fs.readFileSync('pixel-ui.css','utf8');assert.equal((css.match(/data:font\/woff2;base64,[A-Za-z0-9+/=]{2000,}/g)||[]).length,2,'la letra va dentro');for(const m of css.matchAll(/url\('(assets[^']+)'\)/g))assert.ok(fs.existsSync(m[1]),m[1]);
});
test('con un menú abierto en plena misión la música sigue, más baja, y los efectos paran',()=>{
 for(const f of fs.readdirSync('.').filter(f=>/-game\.js$/.test(f)&&f!=='base-game.js'))assert.match(fs.readFileSync(f,'utf8'),/audio\.rest\(\)/,f);
 assert.match(fs.readFileSync('game.js','utf8'),/sound\.rest\(\)/);assert.match(fs.readFileSync('sound-effects.js','utf8'),/setSoft\?\.\(!!score&&!value\)/);assert.match(fs.readFileSync('music.js','utf8'),/soft&&!previewing\?\.55:1/);
});

// ── Shift apunta quieto y el gancho se gana ──
const C=require('../controls');
test('Shift apunta sin moverse, K no hace nada y a pie se va siempre a paso de carrera',()=>{
 const f=C.fresh();for(const code of ['ShiftLeft','ShiftRight'])assert.equal(C.keyboardAction(f,code).id,'aimHold');assert.equal(C.keyboardAction(f,'KeyK'),undefined);assert.ok(!C.actions.some(a=>a.id==='run'));
 const walk=C.decorateInput({},new Set(['right']),null);assert.ok(walk.run&&walk.auto&&walk.right);assert.ok(!C.decorateInput({},new Set(),null).run);
 const hold=C.decorateInput({run:true},new Set(['right','up','aimHold']),null);assert.ok(!hold.right&&!hold.run&&hold.aimVector.x>.7&&hold.aimVector.y<-.7);C.decorateInput({},new Set(),null);
 // En los vehículos la misma tecla es el turbo y no detiene a nadie.
 const ride=C.decorateInput({},new Set(['right','aimHold']),null,true);assert.ok(ride.right&&ride.run&&!ride.aimHold&&!ride.aimVector);assert.ok(!C.decorateInput({},new Set(['right']),null,true).run);
 for(const n of ['four','ten'])assert.match(fs.readFileSync('level-'+n+'-game.js','utf8'),/ArcadeControls\.decorate\([\s\S]{0,900}?,(true|'moto')\)/);assert.match(fs.readFileSync('level-nine-game.js','utf8'),/ArcadeControls\.decorate\([\s\S]{0,1200}?,!s\.rig\)/);
 const bike=C.decorateInput({},new Set(['right','rideAim']),null,'moto');assert.ok(!bike.right&&bike.aimVector.x===1,'en la moto, Q apunta sin girar');assert.ok(C.decorateInput({},new Set(['right','rideAim']),null,true).right);C.decorateInput({},new Set(),null);
 const old=C.clean({keyboard:{run:'KeyQ',aimHold:'KeyK',jump:'KeyV'}});assert.equal(old.keyboard.aimHold,undefined);assert.equal(old.keyboard.jump,'KeyV','lo demás se conserva');
 for(const p of fs.readdirSync('.').filter(p=>p.endsWith('.html')))assert.doesNotMatch(fs.readFileSync(p,'utf8'),/<kbd>K<\/kbd>|<dt>Correr<\/dt>/,p);
});
test('quieto con Shift y con el mouse manda el puntero; con solo teclado, las direcciones',()=>{
 const M=require('../mouse-aim'),p=P.createPlayer();p.x=100;p.y=600;const hold=C.decorateInput({},new Set(['right','aimHold']),null);C.decorateInput({},new Set(),null);
 assert.ok(M.apply(hold,p,{x:100,y:100}).aimVector.y<-.8,'mira al puntero');assert.equal(M.apply(hold,p,null).aimVector.x,1);
 // Y con los eventos de verdad: mover el mouse no se toma por el stick del mando.
 const on={},canvas={width:200,height:200,style:{},classList:{toggle(){}},getBoundingClientRect:()=>({left:0,top:0,width:200,height:200}),addEventListener:(t,f)=>on[t]=f},m=M.bind(canvas,{});on.pointermove({type:'pointermove',pointerType:'mouse',clientX:100,clientY:10,buttons:0});
 assert.ok(m.apply(hold,p).aimVector.y<-.8);assert.equal(m.source,'mouse');
});
test('con la carrera automática se sigue pudiendo agachar, deslizar, volar y dar zarpazos',()=>{
 const floor=[{id:0,x:0,y:600,w:9000,kind:'ground',thickness:20}],mk=x=>Object.assign(P.createPlayer(),{x:400,y:600,grounded:true,ground:floor[0],...x}),go=(p,ids,t)=>{let m;for(let i=0;i<t*120;i++)m=P.step(p,C.decorateInput({},new Set(ids),null),1/120,floor,{ladders:[],anchors:[]});return m;};
 const old={...P.WORLD};Object.assign(P.WORLD,{width:9000,height:700,ground:600,top:0});try{
  const p=mk();go(p,['right'],1);assert.ok(p.vx>200,'corre '+p.vx);let slid=false;for(let i=0;i<30;i++)slid||=go(p,['right','down'],1/120).sliding;assert.ok(slid,'S corriendo desliza');
  const q=mk();go(q,['down'],.3);const m=go(q,['down','right'],.4);assert.ok(m.crouching&&!m.sliding&&q.vx<90,'agachado se anda despacio');
  const j=mk({jetpack:true,y:500,grounded:false,ground:null,fuel:500});const x=j.x;go(j,['right'],1);assert.ok(j.x-x>200&&!j.jetBoost);assert.ok(Math.abs((500-j.fuel)-(j.x-x))<12,'gasta según lo que avanza');
 }finally{Object.assign(P.WORLD,old);}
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
