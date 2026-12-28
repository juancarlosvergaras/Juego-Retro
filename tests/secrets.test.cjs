const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const Secrets=require('../secrets'),Progression=require('../progression'),Arsenal=require('../arsenal'),Difficulty=require('../difficulty'),Map=require('../mission-map');
const reset=()=>Secrets.set(null),body=()=>({x:0,y:0}),gear=()=>({hp:6,maxHp:6});
test('cada mundo guarda una sola ventaja y el segundo conserva la mochila del Zepelín',()=>{
 assert.deepEqual(Secrets.list.map(s=>s.id).sort(),['fuga','m1','m10','m3','m4','m5','m6','m7','m8','m9','puerto','quimera','tren']);
 assert.equal(Secrets.list.filter(s=>s.kind==='life').length,5,'cinco corazones: la vida sube hasta cinco puntos');
 for(const s of Secrets.list)assert.ok(Secrets.gains[s.kind],s.id);
});
test('una ventaja se concede una vez, se guarda y se recupera',()=>{
 const profile=Progression.fresh(),disk=new globalThis.Map(),store={getItem:k=>disk.get(k)??null,setItem:(k,v)=>disk.set(k,v)};
 assert.ok(Secrets.grant(profile,'m1'));assert.ok(!Secrets.grant(profile,'m1'));assert.ok(!Secrets.grant(profile,'inventado'));
 Progression.save(profile,store);assert.deepEqual(Progression.load(store).secrets,['m1']);assert.deepEqual(Secrets.clean(['m1','m1','x',4]),['m1']);assert.deepEqual(Secrets.clean('m1'),[]);reset();
});
test('los cinco corazones suman cincuenta puntos de vida y curan lo que añaden',()=>{
 const profile=Progression.fresh(),p=body(),e=gear();Progression.apply(profile,p,e,true);const base=e.maxHp;e.hp=2;
 for(const s of Secrets.list.filter(s=>s.kind==='life')){Secrets.grant(profile,s.id);Progression.apply(profile,p,e);}
 assert.equal(e.maxHp,base+50);assert.equal(e.hp,52);reset();
});
test('munición, combustible, daño, poderes, puntos, protección y vidas mejoran de verdad',()=>{
 const profile=Progression.fresh(),p=body(),e=gear();Progression.apply(profile,p,e,true);const before={fuel:p.fuelMax,damage:p.damageBonus,power:p.powerRecharge,grace:Difficulty.get('normal').grace,lives:Progression.lifeInterval(profile),car:Progression.vehicle(profile).armor};
 for(const s of Secrets.list)Secrets.grant(profile,s.id);Progression.apply(profile,p,e);
 assert.ok(p.fuelMax>before.fuel);assert.ok(p.damageBonus>before.damage);assert.ok(p.powerRecharge<before.power);assert.ok(Difficulty.get('normal').grace>before.grace);assert.equal(Progression.lifeInterval(profile),4000);assert.ok(before.lives>4000);assert.ok(Progression.vehicle(profile).armor>before.car);
 assert.equal(Secrets.ammo(20),30);assert.equal(Secrets.ammo(null),null,'la munición infinita sigue infinita');assert.ok(Secrets.points()>1);reset();assert.equal(Secrets.ammo(20),20);
});
test('una rejilla aguanta tres golpes, no cuenta balas enemigas y solo entonces suelta el objeto',()=>{
 const profile=Progression.fresh(),notes=[],s=Secrets.spot({id:'m6',profile,notify:t=>notes.push(t),x:100,y:100,grate:{max:3}}),p={x:100,y:124},e={bullets:[]};
 s.update(.016,p,e);assert.equal(s.hold.found,false);e.bullets=[{x:100,y:100,enemy:true}];s.update(.016,p,e);assert.equal(s.hits,0);
 const b={x:100,y:100};e.bullets=[b];s.update(.016,p,e);s.update(.016,p,e);assert.equal(s.hits,1,'la misma bala golpea una vez');
 e.bullets=[{x:95,y:104},{x:104,y:98}];s.update(.016,p,e);assert.ok(s.hold.found);assert.ok(Secrets.has(profile,'m6'));assert.match(notes[0],/VENTAJA SECRETA/);
 const again=Secrets.spot({id:'m6',profile,x:0,y:0,grate:{max:3}});assert.ok(again.open&&again.hold.gone,'al volver al mundo sigue abierta y vacía');reset();
});
test('los catorce mundos esconden la suya en su propio código y cuentan la encontrada',()=>{
 const files={m1:'game.js',m3:'level-three-game.js',m4:'level-four-game.js',m5:'level-five-game.js',m6:'level-six-game.js',m7:'level-seven-game.js',m8:'level-eight-game.js',m9:'level-nine-game.js',m10:'level-ten-game.js',quimera:'quimera-game.js',tren:'tren-level.js',fuga:'fuga-game.js',puerto:'puerto-game.js'};
 for(const s of Secrets.list){const code=fs.readFileSync(files[s.id],'utf8');assert.ok(s.id==='tren'?code.includes('nook:{'):code.includes("'"+s.id+"'")&&code.includes('ArcadeSecrets?.'),s.id);}
 const profile=Progression.fresh();assert.equal(Map.secretsFound(profile,'m7'),0);Secrets.grant(profile,'m7');assert.equal(Map.secretsFound(profile,'m7'),1);assert.equal(Map.secretsFound({...profile,jetpackMk2:true},'m2'),1);reset();
 for(const file of ['secretos','secretos-escondites'])assert.ok(fs.existsSync('assets/sprites/'+file+'.webp'),file);
});
test('las ventajas llegan también a los mundos con reglas propias',()=>{
 // Corazones de Quimera y del Expreso 13: los diez puntos que anuncian, no cuatro.
 assert.match(fs.readFileSync('quimera-game.js','utf8'),/life:ArcadeDamage\.HEART\*/);
 assert.match(fs.readFileSync('horizon-world.js','utf8'),/s\.grace=1\.35\*tune\('player\.grace'\)\*guard\(\)/);
 for(const [file,mark] of [['new-york-world.js',/ArcadeSecrets\)\?\.ammo\(/],['level-two-game.js',/ArcadeSecrets\?\.ammo\(d\.amount\)/],['puerto.js',/pouch\(s\.guns/]])assert.match(fs.readFileSync(file,'utf8'),mark,file);
 for(const page of fs.readdirSync('.').filter(f=>f.endsWith('.html')&&/src="(horizon-world|new-york-world|puerto|quimera-game)\.js"/.test(fs.readFileSync(f,'utf8'))))assert.ok(fs.readFileSync(page,'utf8').includes('src="secrets.js"'),page);reset();
});
test('la cabeza de Centella se vuelve hacia donde disparan sus ojos',()=>{
 const A=require('../advanced-forms'),shoot=aim=>{const p={x:200,y:300,form:'hero',facing:aim.x<0?-1:1,vx:0,vy:0,grounded:true,anim:0,aim};for(let i=0;i<40;i++)A.tick(p,1/60);const calm=p.heroNod;A.shot(p);return{calm,nod:p.heroNod,p};};
 const flat=shoot({x:1,y:0}),up=shoot({x:.7,y:-.7}),down=shoot({x:.7,y:.7}),left=shoot({x:-.7,y:-.7});
 assert.ok(Math.abs(flat.nod)<.05);assert.ok(up.nod<-.6&&down.nod>.6);assert.ok(Math.abs(left.nod-up.nod)<1e-9,'igual hacia los dos lados');assert.ok(Math.abs(up.calm)<.05,'sin disparar mira al frente');
 for(let i=0;i<120;i++)A.tick(up.p,1/60);assert.ok(Math.abs(up.p.heroNod)<.05,'y vuelve al frente');
});
