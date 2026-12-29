const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const Score=require('../velada-partitura.js'),B=require('../velada-batalla.js'),Door=require('../velada-puerta.js'),Cine=require('../velada-cine.js'),Town=require('../velada-pueblo.js'),Sound=require('../velada-sonido.js'),P=require('../progression.js'),Map=require('../mission-map.js');
const IDS=['novato','normal','fuerte','extrema'],memory=()=>{const m=new globalThis.Map();return{getItem:k=>m.has(k)?m.get(k):null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k)};};
function play(sheet,id,{late=0,skip=()=>false}={}){const s=B.create(sheet,id),events=[],release=[];for(let t=0;t<=s.length+.2&&!s.over;t+=1/240){for(const n of s.notes)if(n.who===1&&n.state==='wait'&&t>=n.t+late&&!skip(n)){B.press(s,n.lane,t);release.push([n.lane,n.t+n.hold+.02]);}for(const r of release.splice(0))if(t>=r[1])B.release(s,r[0]);else release.push(r);B.update(s,t);events.push(...B.take(s));}return{s,events};}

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
test('en Novato se puede fallar una de cada tres y terminar; en Extremo no',()=>{
 let i=0;const third=()=>{const m=new globalThis.Map();return{skip:n=>{if(!m.has(n))m.set(n,i++%3===0);return m.get(n);}};};
 assert.equal(play(Score.duelo1,'novato',third()).s.won,true);assert.equal(play(Score.duelo2,'extrema',third()).s.won,false);
});
test('el acierto depende del momento y aporrear teclas no suma',()=>{
 const s=B.create(Score.duelo1,'normal'),n=s.notes.find(n=>n.who===1),w=s.level.windows;assert.equal(B.press(s,n.lane,n.t-w[2]-.03),null);assert.equal(s.score,0);
 assert.equal(B.press(s,n.lane,n.t+w[0]*.5).id,'brutal');const next=s.notes.find(q=>q.who===1&&q.state==='wait');assert.equal(B.press(s,next.lane,next.t+w[1]+.01).id,'pasa');
 const life=B.create(Score.duelo1,'normal');life.turn=1;for(let i=0;i<20;i++)B.press(life,0,0);assert.ok(life.life<.5&&life.score===0);
});
test('la nota larga suma mientras se mantiene y soltarla antes no cuenta como fallo',()=>{
 const run=keep=>{const s=B.create(Score.duelo1,'normal'),n=s.notes.find(n=>n.who===1&&n.hold>.2);for(const q of s.notes)if(q.t<n.t)q.state='hit',q.done=true;B.update(s,n.t);B.press(s,n.lane,n.t);if(!keep)B.release(s,n.lane);const before=s.score;for(let t=n.t;t<n.t+n.hold;t+=1/120)B.update(s,t);return{gain:s.score-before,n,s};};
 const a=run(true),b=run(false);assert.ok(a.gain>0);assert.equal(b.gain,0);assert.equal(b.n.dropped,true);assert.equal(b.s.counts.fallo,0);
});
test('el pasillo solo se alarga con el rey vencido y la puerta pide tres estrellas',()=>{
 const world={width:2500},ground={kind:'ground',w:2500};assert.equal(Door.widen(world,[ground],false),false);assert.equal(world.width,2500);assert.equal(Door.widen(world,[ground],true),true);assert.equal(world.width,Door.HALL);assert.equal(ground.w,Door.HALL);assert.equal(Door.widen(world,[ground],true),false);
 const p={x:Door.DOOR,y:620,grounded:true},loot=n=>({stars:[0,1,2,3,4].map(id=>({id,taken:id<n}))});assert.equal(Door.near(p,false),false);assert.equal(Door.near(p,true),true);assert.match(Door.prompt(p,true,loot(2)),/Tienes 2 de 3/);assert.match(Door.prompt(p,true,loot(3)),/abrir/);assert.equal(Door.prompt({...p,x:900},true,loot(3)),'');assert.ok(Door.DOOR<Door.HALL-200);
 const s=Door.create(),cues=[];assert.equal(Door.update(s,1),false);Door.begin(s);let t=0;while(!Door.update(s,1/60,c=>cues.push(c))&&t<10)t+=1/60;assert.deepEqual(cues,['star','star','star','door']);assert.ok(t>1.5&&t<4);assert.equal(Door.swing(s),1);assert.equal(Door.fade(s),1);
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
test('existen todos los archivos de sonido e imagen, y la página los carga en orden',()=>{
 for(const f of [...Object.values(Sound.FILES),...Object.values(Cine.FILES)])assert.ok(fs.statSync(f).size>500,f);for(const names of Object.values(Sound.GROUPS))for(const n of names)assert.ok(Sound.FILES[n],n);
 const html=fs.readFileSync('velada.html','utf8'),order=['velada-trazo.js','velada-cap.js','velada-dj.js','velada-vecinos.js','velada-dibujo.js','velada-casas.js','velada-club.js','velada-pueblo.js','velada-partitura.js','velada-batalla.js','velada-sonido.js','velada-cine.js','velada-escena.js','velada-game.js'].map(f=>html.indexOf('"'+f+'"'));for(let i=0;i<order.length;i++)assert.ok(order[i]>(order[i-1]||0));for(const [,f] of html.matchAll(/<script src="([^"]+)"/g))assert.ok(fs.existsSync(f),f);
});
test('las cinemáticas tienen muchos planos, tiempo para leer y el silencio en negro',()=>{
 const c=Cine.create({}),all={first:c.shots('first'),second:c.shots('second'),interlude:c.shots('interlude'),third:c.shots('third')};assert.ok(all.first.length>=20&&all.second.length>=13&&all.third.length>=8);
 for(const [name,list] of Object.entries(all)){assert.equal(new Set(list.map(s=>s.id)).size,list.length,name);for(const s of list){assert.ok(s.d>.8&&s.d<7,s.id);if(s.say){const read=s.say.at+s.say.text.length/38+.9;assert.ok(read<=s.d,name+' '+s.id+' '+read.toFixed(1)+' > '+s.d);}}}
 const ids=all.first.map(s=>s.id);for(const [a,b] of [['pelea','emboscada'],['emboscada','huida'],['huida','borde'],['borde','cede'],['cede','sima'],['sima','portal'],['portal','negro'],['negro','ojos'],['ojos','manos'],['manos','club']])assert.ok(ids.indexOf(a)<ids.indexOf(b),a+' antes que '+b);
 assert.ok(all.first.find(s=>s.id==='negro').d>=3);assert.equal(all.second.find(s=>s.id==='mira').say.text,'Ja, un humano, hace rato que no veo uno por aquí.');
});
test('el pueblo tiene plaza, tiendas, club y vecinos con algo que decir, sin pisarse',()=>{
 assert.ok(Town.FOLK.length>=9);for(const f of Town.FOLK){assert.ok(f.x>70&&f.x<Town.WORLD-70);assert.ok(f.say.length>=2);assert.equal(new Set(f.say).size,f.say.length);}
 const x=Town.FOLK.filter(f=>!f.walk).map(f=>f.x).sort((a,b)=>a-b);for(let i=1;i<x.length;i++)assert.ok(x[i]-x[i-1]>180,x[i]);assert.ok(Town.BLOCK.filter(b=>b.sign).length>=5);assert.ok(Town.CLUB<Town.WORLD-400);
});
test('al andar, el pie apoyado retrocede justo lo que avanza el cuerpo: no patina',()=>{
 const V=require('../velada-dibujo.js');for(const run of [0,1]){const step=.01,ground=V.pace(run)*step;for(let u=.05;u<.45;u+=step){const a=V.capWalk(u,run).footB[0],b=V.capWalk(u+step,run).footB[0];assert.ok(Math.abs(a-b-ground)<ground*.02,'fase '+u);}}
});
test('las posturas de Cap y del DJ tienen los mismos campos, así ninguna mezcla deja una parte suelta',()=>{
 const V=require('../velada-dibujo.js');for(const set of [V.CAPS,V.DJS]){const keys=Object.keys(set.idle).sort().join();for(const [id,p] of Object.entries(set))assert.equal(Object.keys(p).sort().join(),keys,id);}
 const s={};V.follow(s,V.CAPS.play,0);for(let i=0;i<90;i++)V.follow(s,V.CAPS.left,1/60);for(const [k,v] of Object.entries(V.CAPS.left))if(typeof v==='number')assert.ok(Math.abs(s.pose[k]-v)<.6,k);
});
test('cada vecino con nombre tiene su propia ropa, cara y peinado',()=>{
 const V=require('../velada-dibujo.js'),list=Object.values(V.CAST);assert.equal(list.length,Town.FOLK.length);for(const s of list){assert.ok(V.OUTFITS[s.outfit]&&V.HAIR[s.hair]&&V.SKINS[s.skin]);if(s.hat)assert.ok(V.HATS[s.hat]);if(s.prop)assert.ok(V.PROPS[s.prop]);}assert.equal(new Set(list.map(s=>s.outfit)).size,list.length);for(const f of Town.FOLK)assert.ok(V.BY_SEED[f.seed],f.id);
});
