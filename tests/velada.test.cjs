const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const Score=require('../velada-partitura.js'),B=require('../velada-batalla.js'),Door=require('../velada-puerta.js'),Motor=require('../velada-motor.js'),Actors=require('../velada-actores.js'),World=require('../velada-mundo.js'),Cast=require('../velada-reparto.js'),Cine=require('../velada-cine.js'),Scene=require('../velada-escena.js'),Sound=require('../velada-sonido.js'),P=require('../progression.js'),Map=require('../mission-map.js');
const IDS=['novato','normal','fuerte','extrema'],memory=()=>{const m=new globalThis.Map();return{getItem:k=>m.has(k)?m.get(k):null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k)};};
function play(sheet,id,{late=0,skip=()=>false,lesson=false}={}){const s=B.create(sheet,id,lesson),events=[],release=[];for(let t=0;t<=s.length+.2&&!s.over;t+=1/240){for(const n of s.notes)if(n.who===1&&n.state==='wait'&&t>=n.t+late&&!skip(n)){B.press(s,n.lane,t);release.push([n.lane,n.t+n.hold+.02]);}for(const r of release.splice(0))if(t>=r[1])B.release(s,r[0]);else release.push(r);B.update(s,t);events.push(...B.take(s));}return{s,events};}

test('las dos canciones duran unos cuarenta segundos y la segunda es más rápida y más densa',()=>{
 const a=Score.duelo1,b=Score.duelo2;for(const s of [a,b]){const d=B.duration(s);assert.ok(d>38&&d<50,d);for(const [who,at,len,lane,midi] of s.notes)assert.ok([0,1].includes(who)&&at>=0&&at<s.steps&&len>0&&lane>=0&&lane<4&&midi>30&&midi<110);}
 const own=s=>s.notes.filter(n=>n[0]===1).length;assert.ok(b.bpm>a.bpm);assert.ok(own(b)/B.duration(b)>own(a)/B.duration(a)*1.2);
 for(const s of [a,b])for(let l=0;l<4;l++)assert.ok(s.notes.some(n=>n[0]===1&&n[3]===l),'se usan las cuatro flechas');
});
test('cada dificultad pide más notas, menos margen y castiga más',()=>{
 for(const sheet of Object.values(Score)){const n=IDS.map(id=>B.chart(sheet,id).filter(n=>n.who===1).length);assert.ok(n[0]<n[1]&&n[1]<=n[2]&&n[2]<n[3],n.join());}
 for(let i=1;i<4;i++){const a=B.LEVELS[IDS[i-1]],b=B.LEVELS[IDS[i]];assert.ok(b.windows[2]<a.windows[2]&&b.miss>a.miss&&b.speed>a.speed);}
 for(const id of ['novato','normal'])for(const sheet of Object.values(Score)){const t=B.chart(sheet,id).filter(n=>n.who===1).map(n=>n.t);for(let i=1;i<t.length;i++)assert.ok(t[i]-t[i-1]>=B.LEVELS[id].gap-1e-6);}
});
test('tocar bien gana en todas las dificultades y no tocar pierde',()=>{
 for(const id of IDS)for(const sheet of Object.values(Score)){const good=play(sheet,id);assert.equal(good.s.won,true,id);assert.equal(good.s.counts.fallo,0);assert.equal(B.rank(good.s),'S');assert.ok(good.events.some(e=>e.kind==='won'));
  const none=play(sheet,id,{skip:()=>true});assert.equal(none.s.won,false,id);assert.ok(none.events.some(e=>e.kind==='lost'));}
});
test('en Novato y en Normal se puede fallar una de cada tres y terminar; en Extremo no',()=>{
 let i=0;const third=()=>{const m=new globalThis.Map();return{skip:n=>{if(!m.has(n))m.set(n,i++%3===0);return m.get(n);}};};
 for(const id of ['novato','normal'])for(const sheet of Object.values(Score))assert.equal(play(sheet,id,third()).s.won,true,id);assert.equal(play(Score.duelo2,'extrema',third()).s.won,false);
});
test('el primer duelo enseña: su primera mitad va despacio, perdona y no se puede perder',()=>{
 const sheet=Score.duelo1,cut=B.half(sheet);assert.ok(cut>=sheet.steps*.45&&cut<=sheet.steps*.55);
 for(const id of IDS){const all=B.chart(sheet,id,true).filter(n=>n.who===1),a=all.filter(n=>n.easy),b=all.filter(n=>!n.easy);assert.ok(a.length>=9&&b.length>a.length,id+' '+a.length+' '+b.length);
  for(let i=1;i<a.length;i++)assert.ok(a[i].t-a[i-1].t>=B.LESSON.gap-1e-6);assert.ok(a.every(n=>n.step<cut)&&b.every(n=>n.step>=cut));assert.ok(all.length<=B.chart(sheet,id).filter(n=>n.who===1).length);
  for(let l=0;l<4;l++)assert.ok(all.some(n=>n.lane===l),'se practican las cuatro flechas');
  const s=B.create(sheet,id,true);for(let t=0;t<s.practice-.05;t+=1/60)B.update(s,t);assert.equal(s.life,.5,'fallar en la práctica no quita público');assert.ok(s.counts.fallo>0);
  const n=B.create(sheet,id,true),q=n.notes.find(n=>n.who===1);assert.ok(B.press(n,q.lane,q.t+n.level.windows[2]*1.3),'la práctica acepta llegar tarde');}
 assert.equal(play(sheet,'normal',{lesson:true,skip:n=>!n.easy&&n.lane===0}).s.won,true);
});
test('la práctica explica las teclas en su momento y calla al terminar',()=>{
 const s=B.create(Score.duelo1,'normal',true),seen=[];for(let t=0;t<s.length;t+=.1){s.time=t;const q=Scene.tip(s);if(q&&seen.at(-1)!==q)seen.push(q);}assert.equal(seen.length,Scene.TIPS.length);assert.match(seen.join(' '),/A S W D/);assert.match(seen.join(' '),/← ↓ ↑ →/);assert.match(seen[1],/Te toca/);
 s.time=s.practice-.5;assert.ok(Scene.tip(s));s.time=s.practice+4;assert.equal(Scene.tip(s),'');s.time=5;assert.doesNotMatch(Scene.tip(s,true),/tecla|letras/);assert.equal(Scene.tip(B.create(Score.duelo2,'normal')),'');
 const page=fs.readFileSync('velada-game.js','utf8');assert.match(page,/B\.create\(VeladaPartitura\[id\],difficulty,!n\)/);assert.match(fs.readFileSync('velada.html','utf8'),/id="v-keys"[\s\S]*<kbd>A<\/kbd>[\s\S]*<kbd>S<\/kbd>[\s\S]*<kbd>W<\/kbd>[\s\S]*<kbd>D<\/kbd>/);
});
test('el acierto depende del momento y aporrear teclas no suma',()=>{
 const s=B.create(Score.duelo1,'normal'),n=s.notes.find(n=>n.who===1),w=s.level.windows;assert.equal(B.press(s,n.lane,n.t-w[2]-.03),null);assert.equal(s.score,0);
 assert.equal(B.press(s,n.lane,n.t+w[0]*.5).id,'brutal');const next=s.notes.find(q=>q.who===1&&q.state==='wait');assert.equal(B.press(s,next.lane,next.t+w[1]+.01).id,'pasa');
 const life=B.create(Score.duelo1,'normal');life.turn=1;for(let i=0;i<20;i++)B.press(life,0,0);assert.ok(life.life<.5&&life.life>.4&&life.score===0);
});
test('la nota larga suma mientras se mantiene y soltarla antes no cuenta como fallo',()=>{
 const run=keep=>{const s=B.create(Score.duelo1,'normal'),n=s.notes.find(n=>n.who===1&&n.hold>.2);for(const q of s.notes)if(q.t<n.t)q.state='hit',q.done=true;B.update(s,n.t);B.press(s,n.lane,n.t);if(!keep)B.release(s,n.lane);const before=s.score;for(let t=n.t;t<n.t+n.hold;t+=1/120)B.update(s,t);return{gain:s.score-before,n,s};};
 const a=run(true),b=run(false);assert.ok(a.gain>0);assert.equal(b.gain,0);assert.equal(b.n.dropped,true);assert.equal(b.s.counts.fallo,0);
});
test('el pasillo solo se alarga con el rey vencido y la puerta pide tres estrellas',()=>{
 const world={width:2500},ground={kind:'ground',w:2500};assert.equal(Door.widen(world,[ground],false),false);assert.equal(world.width,2500);assert.equal(Door.widen(world,[ground],true),true);assert.equal(world.width,Door.HALL);assert.equal(ground.w,Door.HALL);assert.equal(Door.widen(world,[ground],true),false);
 const p={x:Door.DOOR,y:620,grounded:true},loot=n=>({stars:[0,1,2,3,4].map(id=>({id,taken:id<n}))});assert.equal(Door.near(p,false),false);assert.equal(Door.near(p,true),true);assert.match(Door.prompt(p,true,loot(2)),/Tienes 2 de 3/);assert.match(Door.prompt(p,true,loot(3)),/abrir/);assert.equal(Door.prompt({...p,x:900},true,loot(3)),'');assert.ok(Door.DOOR+Door.CELL[0]/2<Door.HALL);assert.ok(Door.CELL[1]>=430&&Door.CELL[0]>=400,'el portón es enorme');
 const s=Door.create(),cues=[];assert.equal(Door.update(s,1),false);Door.begin(s);let t=0;while(!Door.update(s,1/60,c=>cues.push(c))&&t<10)t+=1/60;assert.deepEqual(cues,['star','star','star','door']);assert.ok(t>2.5&&t<5);assert.equal(Door.swing(s),1);assert.equal(Door.fade(s),1);
 const store=memory();store.setItem(Door.KEY,'{"offset":20}');Door.unlock(store);assert.deepEqual(JSON.parse(store.getItem(Door.KEY)),{offset:20,open:true});
});
test('la misión 2 carga la puerta, guarda antes de salir y vuelve por la misma página',()=>{
 const html=fs.readFileSync('level-two.html','utf8'),game=fs.readFileSync('level-two-game.js','utf8'),page=fs.readFileSync('velada-game.js','utf8');assert.ok(html.indexOf('velada-puerta.js')>0&&html.indexOf('velada-puerta.js')<html.indexOf('level-two-game.js'));
 assert.match(game,/VeladaPuerta\.unlock\(store\);save\(\);leavingMission=true;location\.assign\('velada\.html'\)/);assert.match(page,/HOME='level-two\.html\?entry=resume'/);assert.match(fs.readFileSync('evaluacion-juego.js','utf8'),/'velada\.html':'m2'/);
});
test('la púa queda en el perfil, cuenta como secreto de la misión 2 y se paga una vez',()=>{
 const store=memory(),p=P.load(store);assert.equal(p.partyPick,false);const before=Map.secretsFound(p,'m2');p.partyPick=true;P.save(p,store);assert.equal(P.load(store).partyPick,true);assert.equal(Map.secretsFound(P.load(store),'m2'),before+1);
 assert.match(fs.readFileSync('velada-game.js','utf8'),/if\(!profile\.partyPick\)\{profile\.partyPick=true;paid=/);assert.match(fs.readFileSync('menu-shell.js','utf8'),/'level-two\.html'[^}]*secrets:2/);
});
test('existen los sonidos y los modelos, el paquete los publica y la página carga todo en orden',()=>{
 for(const f of [...Object.values(Sound.FILES),'assets/modelos/velada.bin','assets/modelos/velada-texturas.webp','assets/sprites/puerta-velada.webp'])assert.ok(fs.statSync(f).size>500,f);for(const names of Object.values(Sound.GROUPS))for(const n of names)assert.ok(Sound.FILES[n],n);
 const html=fs.readFileSync('velada.html','utf8'),order=['velada-partitura.js','velada-batalla.js','velada-sonido.js','velada-motor.js','velada-actores.js','velada-mundo.js','velada-reparto.js','velada-cine.js','velada-escena.js','velada-game.js'].map(f=>html.indexOf('"'+f+'"'));for(let i=0;i<order.length;i++)assert.ok(order[i]>(order[i-1]||0));
 assert.match(fs.readFileSync('deployment/build.py','utf8'),/ASSET_REF = .*\|bin\)/);for(const f of html.matchAll(/src="([^"]+\.js)"/g))assert.ok(fs.existsSync(f[1]),f[1]);
 // Todo efecto que piden las escenas existe en el juego.
 const known=fs.readFileSync('sound-effects.js','utf8')+fs.readFileSync('sound-bank.js','utf8')+fs.readFileSync('audio-atlas.js','utf8'),cine=fs.readFileSync('velada-cine.js','utf8');for(const m of cine.matchAll(/effect\('([a-zA-Z]+)'/g))assert.ok(new RegExp('\\b'+m[1]+'\\b').test(known),m[1]);for(const m of cine.matchAll(/\b(?:fx|bed)\('([a-z0-9]+)'/g))assert.ok(Sound.FILES[m[1]],m[1]);
});
const read=()=>{const zlib=require('node:zlib'),raw=zlib.gunzipSync(fs.readFileSync('assets/modelos/velada.bin')),n=raw.readUInt32LE(0),lib={};for(const m of JSON.parse(raw.subarray(4,4+n)))lib[m.name]={...m,bones:m.bones.map(([name,parent,at])=>({name,parent,at})),skin:true,count:m.index};return lib;};
/** Reparto sin tarjeta gráfica: mallas de mentira para lugares y accesorios, esqueletos de verdad. */
function stage(){const lib=read(),mesh=()=>({count:3,skin:false}),motor={still:mesh,layer(){}},C=Cast.create(lib);C.lib=lib;C.props=Cine.props(motor);C.world=World.build(motor);return C;}
const finite=(v,where)=>{for(const n of v)assert.ok(Number.isFinite(n),where);};
test('las cinemáticas son largas, van por partes y dejan leer cada frase',()=>{
 const c=Cine.create({}),all={first:c.shots('first'),second:c.shots('second'),interlude:c.shots('interlude'),third:c.shots('third')},sum=l=>l.reduce((n,s)=>n+s.d,0);assert.ok(sum(all.first)>110,'la llegada dura casi dos minutos: '+sum(all.first));assert.ok(sum(all.second)>50);assert.ok(sum(all.third)>35);
 for(const [name,list] of Object.entries(all)){assert.equal(new Set(list.map(s=>s.id)).size,list.length,name);const parts=[...new Set(list.map(s=>s.part))];assert.ok(parts.length>=2,name);let last='';const closed=new Set();for(const s of list){assert.ok(s.part&&!closed.has(s.part),'cada parte va seguida: '+s.id);if(last&&last!==s.part)closed.add(last);last=s.part;assert.ok(s.d>2&&s.d<8,s.id);if(s.say){const end=s.say.at+s.say.text.length/38+.9;assert.ok(end<=s.d,name+' '+s.id+' '+end.toFixed(1)+' > '+s.d);}}}
 const ids=all.first.map(s=>s.id);for(const [a,b] of [['puerta','antorchas'],['antorchas','despiertan'],['pelea','detras'],['detras','emboscada'],['emboscada','huida'],['huida','borde'],['borde','cede'],['cede','sima'],['sima','portal'],['portal','negro'],['negro','parpados'],['parpados','manos'],['manos','club']])assert.ok(ids.indexOf(a)>=0&&ids.indexOf(a)<ids.indexOf(b),a+' antes que '+b);
 assert.ok(all.first.find(s=>s.id==='negro').d>=3);assert.equal(all.second.find(s=>s.id==='mira').say.text,'Ja, un humano, hace rato que no veo uno por aquí.');
});
test('saltar adelanta una parte, nunca la escena entera de golpe',()=>{
 for(const id of ['first','second','interlude','third']){let ended=0;const c=Cine.create({}),seen=[];c.play(id,()=>ended++);const all=c.parts.all;assert.equal(c.parts.at,1);while(!ended){seen.push(c.part);c.skip();}assert.equal(seen.length,all,id);assert.equal(new Set(seen).size,all);assert.equal(ended,1);}
 const page=fs.readFileSync('velada-game.js','utf8');assert.match(page,/code==='Enter'\|\|code==='Space'\)\{cine\.skip\(\)/);assert.match(fs.readFileSync('velada.html','utf8'),/Saltar parte <span id="v-part">/);
});
test('todos los planos se pueden pintar en cualquier instante: cámara, cuerpos y luces con números válidos',()=>{
 const C=stage(),used=new Set();for(const id of ['first','second','interlude','third'])for(const s of Cine.script(id,{}))for(const u of [0,.02,.13,.31,.5,.68,.86,.999]){const t=s.d*u,v=s.see(t,u,C),q=Cine.compose(C,v,t),at=id+' '+s.id+' '+u;used.add(v.world);finite([...q.cam.eye,...q.cam.at,q.cam.fov],at);assert.ok(q.lights.length<=8,at);assert.ok(q.fx.length<900,at+' '+q.fx.length);for(const l of q.lights)finite([...l.p,l.k,l.r],at);for(const f of q.fx)finite([...(f.p||f.from),f.k??1,f.a??1],at+' '+f.kind);for(const i of q.items){assert.ok(i.mesh,at);if(i.model)finite(i.model,at);if(i.bones)finite(i.bones,at+' '+i.mesh.name);}}
 assert.deepEqual([...used].sort(),['cliff','club','crypt','shaft','town']);
});
test('el pueblo se cruza en menos de quince segundos y nadie se pisa',()=>{
 const s=Scene.town({});let t=0;while(s.x<Scene.DOOR&&t<60){Scene.stepTown(s,1/60,{right:true});t+=1/60;}assert.ok(t<10,'de la plaza al club andando: '+t.toFixed(1));assert.ok((Scene.RIGHT-Scene.LEFT)/2.9<15);assert.equal(Scene.target(s).kind,'door');
 assert.ok(Scene.FOLK.length>=9);for(const f of Scene.FOLK){assert.ok(f.x>Scene.LEFT-1&&f.x<Scene.RIGHT+1,f.id);assert.ok(Cast.NAMES.includes(f.id),f.id);assert.ok(f.say.length>=2);assert.equal(new Set(f.say).size,f.say.length);}
 const x=[...Scene.FOLK.map(f=>f.x),Scene.DOG,Scene.DOOR].sort((a,b)=>a-b);for(let i=1;i<x.length;i++)assert.ok(x[i]-x[i-1]>1.4,x[i]);
 // Se puede hablar con todo el mundo y el perro vuelve con Pepa.
 for(const f of Scene.FOLK){const w=Scene.town({});w.x=f.x;assert.equal(Scene.target(w).person?.id,f.id);}const w=Scene.town({dog:'follow'});for(let i=0;i<600;i++)Scene.stepTown(w,1/60,{left:true});assert.ok(Math.abs(w.dog.x-w.x)<1.6);
});
test('al andar, el pie apoyado retrocede justo lo que avanza el cuerpo: no patina',()=>{
 const C=stage(),r=C.rigs.cap;for(const v of [1.05,2.9,4.7]){const step=.01,ground=Actors.stride(v)*step;for(let u=.08;u<.28;u+=step){const a=Actors.walk(r,u,v).footL.p[2],b=Actors.walk(r,u+step,v).footL.p[2];assert.ok(Math.abs(a-b-ground)<ground*.02,v+' '+u);}}
});
test('las manos llegan donde pide cada postura y ninguna articulación se separa',()=>{
 const C=stage(),far=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]),W=(s,b)=>[s.world[b][12],s.world[b][13],s.world[b][14]];
 const check=(r,pose,name)=>{const s=Actors.solve(r,pose,Motor.X.id());for(const k of ['L','R'])for(const [a,b,l] of [['upper','fore',r.arms[k].l1],['fore','hand',r.arms[k].l2],['thigh','shin',r.legs[k].l1],['shin','foot',r.legs[k].l2]])assert.ok(Math.abs(far(W(s,a+k),W(s,b+k))-l)<.012,name+' '+a+k+' '+far(W(s,a+k),W(s,b+k)).toFixed(3)+' '+l.toFixed(3));};
 for(let t=0;t<6;t+=.7){for(const [n,f] of Object.entries(Cast.CAP))check(C.rigs.cap,f(C.rigs.cap,t),'cap '+n);for(const [n,f] of Object.entries(Cast.DJ))check(C.rigs.dj,f(C.rigs.dj,t,.5),'dj '+n);for(const id of Cast.NAMES)for(const [n,f] of Object.entries(Cast.FOLK))check(C.rigs[id],f(C.rigs[id],t,1),id+' '+n);}
 for(const n of ['left','down','up','right','miss','calma'])for(let t=0;t<3;t+=.5){const [p,g]=Cast.PLAY[n](C.rigs.cap,t,.5),q=C.band(Motor.X.id(),[p,g]);finite(q[1].bones.subarray(0,16),n);}
});
test('el duelo se pinta sin tapar a nadie y las cuatro cuerdas caben en pantalla',()=>{
 const C=stage(),d=Scene.duel(B.create(Score.duelo1,'normal',true));for(let i=0;i<120;i++){d.s.time=i/30;Scene.stepDuel(d,1/30,C);}const v=Scene.viewDuel(C,d),q=Cine.compose(C,v,1);finite(q.cam.eye,'cámara');assert.ok(q.lights.length<=8);
 const {X}=Motor,cam={view:X.look(q.cam.eye,q.cam.at,q.cam.roll),proj:X.persp(q.cam.fov,16/9,.08,140)},cap=Scene.screen(cam,[Cine.CAP_AT[0],1.1,Cine.CAP_AT[2]]),dj=Scene.screen(cam,[Cine.DJ_AT[0],1.9,Cine.DJ_AT[2]]);
 assert.ok(cap[0]<Scene.LANES[1][0]-40,'Cap queda a la izquierda de sus púas: '+cap[0]);assert.ok(dj[0]>Scene.LANES[0][3]+20&&dj[0]<cap[0]-200,'el DJ se ve entero: '+dj[0]);assert.ok(Scene.LANES[1][3]+50<1280);
});
test('cada vecino tiene su figura y una versión ligera para verse de lejos',()=>{
 const lib=read();for(const n of ['cap','dj',...Cast.NAMES]){assert.ok(lib[n]&&lib[n+'-lejos'],n);assert.ok(lib[n+'-lejos'].index<lib[n].index*.35);assert.deepEqual(lib[n].bones.map(b=>b.name),lib[n+'-lejos'].bones.map(b=>b.name));}for(const k of ['L','R'])for(const h of ['mano-abierta','mano-floja','mano-puno','mano-mastil','mano-pua','zarpa-abierta','zarpa-garra','zarpa-senala','zarpa-plato'])assert.ok(lib[h+'-'+k],h);
});
test('un corte de red pasajero no impide entrar: se reintenta y solo se rinde al final',async()=>{
 let n=0;assert.equal(await Sound.again(async()=>{if(++n<3)throw Error('corte');return 'listo';},5,1),'listo');assert.equal(n,3);n=0;await assert.rejects(Sound.again(async()=>{n++;throw Error('caído');},4,1),/caído/);assert.equal(n,4);
 assert.match(fs.readFileSync('velada-game.js','utf8'),/again\(\(\)=>fetch\('assets\/modelos\/velada\.bin'\)/);
});
