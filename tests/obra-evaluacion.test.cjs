const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const P=require('../physics'),F=require('../final-boss'),E=require('../encounter'),A=require('../arsenal'),W=require('../weapon-order'),H=require('../key-hints'),Anim=require('../soldier-animation');
const dt=1/120,plats=P.createPlatforms();
test('la azotea final está cerrada hasta vencer al Capataz',()=>{
 const closed=P.availablePlatforms(plats,{won:false}),open=P.availablePlatforms(plats,{won:true}),roof=plats.find(p=>p.arena);
 assert.ok(roof&&!closed.includes(roof)&&open.includes(roof));
 const p=Object.assign(P.createPlayer(),{x:300,y:roof.y+roof.thickness+120,grounded:false,facing:1});
 assert.equal(P.findAnchor(p,[],closed),null,'el gancho no la alcanza');assert.equal(P.findAnchor(p,[],open)?.surface,roof);
 assert.match(fs.readFileSync('game.js','utf8'),/holdRoof\(\)/);
});
test('con W se trepa a cualquier plataforma desde el gancho, aunque algo estorbe justo encima',()=>{
 let tried=0;
 for(const s of plats){if(s.kind==='ground'||s.arena||s.crane)continue;
  // Bajo una losa pegada no cabe nadie de pie: esas no cuentan.
  const room=x=>!plats.some(o=>o!==s&&x+12>o.x&&x-12<o.x+o.w&&o.y<s.y&&o.y+(o.thickness||0)>s.y-49);let fits=false;for(let x=s.x+15;x<=s.x+s.w-15;x+=4)fits||=room(x);if(!fits)continue;
  for(const k of [.12,.5,.88]){
   const p=P.createPlayer();Object.assign(p,{x:s.x+Math.max(8,Math.min(s.w-8,s.w*k)),grounded:false,facing:1});p.y=s.y+s.thickness+51;
   p.rope={x:p.x,y:s.y+s.thickness,id:s.id,length:3,surface:s,offset:p.x-s.x};let up=false;
   for(let i=0;i<120*4&&!up;i++){P.step(p,{up:true},dt,plats,{ladders:[],anchors:[]});up=p.grounded&&p.ground===s;}
   assert.ok(up,s.kind+' en '+Math.round(s.x)+','+Math.round(s.y)+' desde '+k);tried++;
  }}
 assert.ok(tried>90);
});
test('el Lobo Zombi avisa en un extremo, cruza la azotea agachado y se le puede saltar por encima',()=>{
 for(const jump of [true,false]){
  const e=E.createEncounter(),b=e.finalBoss,p=P.createPlayer();e.won=true;b.active=true;F.damage(b,999);p.x=364;p.y=F.ARENA.y;p.form='wolf';p.h=64;
  let hits=0,warned=0,seen=new Set();const roof=plats.filter(s=>s.arena);const hurt=()=>{hits++;};
  for(let i=0;i<120*16;i++){
   b.leapWait=9;if(b.phase==='chase')b.x=Math.max(b.x,p.x+140);
   F.update(e,p,dt,hurt,roof);seen.add(b.phase);if(b.phase==='dashWarn')warned+=dt;
   if(b.phase==='dash'){const gap=(p.x-b.x)*b.facing;if(jump&&gap>0&&gap<230&&!p.vy)p.vy=-510;assert.ok(F.box(b).h<=66,'va agachado');}
   if(p.vy){p.vy+=1050*dt;p.y+=p.vy*dt;if(p.y>=F.ARENA.y){p.y=F.ARENA.y;p.vy=0;}}
   if(b.phase==='dashEnd')break;
  }
  for(const phase of ['dashGo','dashWarn','dash','dashEnd'])assert.ok(seen.has(phase),phase);assert.ok(warned>=.8,'avisa '+warned);
  assert.equal(hits>0,!jump,jump?'saltando no toca':'quieto recibe el golpe');
 }
});
test('el lobo salta más, corre más y pega más; cambiar de forma cuesta dos segundos',()=>{
 const run=form=>{const p=Object.assign(P.createPlayer(),{form,x:120});for(let i=0;i<60;i++)P.step(p,{right:true,run:true},dt,plats,{});return p.vx;};assert.ok(run('wolf')>run('soldier')*1.45);
 const leap=form=>{const p=Object.assign(P.createPlayer(),{form});P.step(p,{jumpPressed:true,jumpHeld:true},dt,plats,{});return -p.vy;};assert.ok(leap('wolf')>leap('soldier')*1.25);
 const Z=require('../zombie-form'),p=P.createPlayer(),e=E.createEncounter();e.won=true;assert.ok(Z.change(e,p));assert.equal(p.formCooldown,2);
});
test('en el aire el zarpazo usa el cuerpo estirado del salto',()=>{
 const attack={kind:'claw',stage:1,age:.1,duration:.32};
 assert.equal(Anim.wolfComboPose({form:'wolf',grounded:false,wolfAttack:attack}).sheet,'jump');assert.equal(Anim.wolfComboPose({form:'wolf',grounded:true,wolfAttack:attack}).sheet,'combo');
 for(const f of ['game.js','mission-kit.js','new-york-renderer.js'])assert.match(fs.readFileSync(f,'utf8'),/comboPose\.sheet==='jump'/,f);
});
test('no aparecen en el suelo armas que ya se llevan',()=>{
 for(let i=0;i<30;i++){const slots=E.createEncounter().pickups.map(p=>p.slot);assert.ok(!slots.includes(3)&&!slots.includes(1),slots.join());assert.equal(new Set(slots).size,4);}
 assert.equal(A.createPickups({owned:[1,2,3,4,5,6,7,8,9]}).length,4,'con todo el arsenal, dan munición');
});
test('las armas se reordenan intercambiando huecos y la tecla sigue al hueco',()=>{
 const bar=order=>W.arrange(order,[3,1,9,5]),order=W.swap(W.plain(),'main','side');assert.deepEqual(bar(W.plain()),[1,5,3,9]);assert.deepEqual(bar(order),[1,3,5,9]);assert.equal(W.map(bar(order),'Digit2'),'Digit3');assert.equal(W.map(bar(order),'Numpad3'),'Numpad5');assert.equal(W.map(bar(order),'KeyJ'),'KeyJ');assert.equal(W.map(bar(order),'Digit7'),'','fuera de la barra no hay nada');assert.equal(W.map([10],'Digit1'),'Digit0','la décima arma viaja como 0');
 assert.deepEqual(W.read({getItem:()=>'[1,1,2]'}),W.plain());assert.deepEqual(W.read({getItem:()=>JSON.stringify(order)}),order);
});
test('los avisos de teclas salen hasta que se estrenan y solo cuando sirven',()=>{
 const m=H.create(['jump']),ids=s=>m.list(s).map(h=>h.id),state={form:'soldier',forms:1,power:false,checkpoint:false};
 assert.deepEqual(ids(state),['jet','hook','run','aimHold','shop']);m.use('jet');m.use('hook');assert.deepEqual(ids(state),['run','aimHold','shop','reload']);
 assert.ok(ids({...state,form:'wolf',forms:2}).includes('form'));assert.ok(!ids({...state,form:'wolf'}).includes('aimHold'));
 for(const page of ['index.html','level-two.html','quimera.html'])assert.match(fs.readFileSync(page,'utf8'),/weapon-order\.js"><\/script><script src="key-hints\.js"><\/script><script src="controls\.js"/);
});
test('estrellas, radio y megafonía tienen su sonido',()=>{
 const names=require('../sound-effects').names;for(const n of ['star','radio','megaphone'])assert.ok(names.includes(n),n);
 assert.match(fs.readFileSync('game.js','utf8'),/sound\.play\('star'/);for(const n of ['two','three','four','five','six','seven','eight'])assert.match(fs.readFileSync('level-'+n+'-game.js','utf8'),/audio\.play\('star'/,n);
 assert.match(fs.readFileSync('mission-one-story.js','utf8'),/'megaphone':'radio'/);
});
test('la torre se dibuja sobre la pintura sin escaleras y con vigas que sostienen los tablones',()=>{
 const game=fs.readFileSync('game.js','utf8'),art=fs.readFileSync('building-renderer.js','utf8');
 assert.match(game,/mundo-01-edificio-v2\.webp/);assert.ok(fs.existsSync('assets/worlds/mundo-01-edificio-v2.webp'));assert.match(game,/ArcadeBuildingRenderer\.frame\(ctx,building,platforms\)/);
 assert.ok(!art.includes('const painted='),'ya no se copia la franja de al lado');assert.match(art,/loose\(data,W/);
});
test('al detener o fallar la carga hay dos salidas: volver a intentar o volver al menú',()=>{
 const code=fs.readFileSync('level-loading.js','utf8');assert.match(code,/Volver a intentar/);assert.match(code,/Volver al menú/);assert.match(code,/e\.key!=='Escape'/);
});
