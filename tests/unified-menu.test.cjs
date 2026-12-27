const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const shell=require('../menu-shell.js');
const pages=['index.html','level-two.html','level-three.html','level-four.html','level-five.html','level-six.html','level-seven.html','level-eight.html','level-nine.html','level-ten.html'];
test('one menu definition serves the ten missions',()=>{
 assert.equal(shell.missions.length,10);
 pages.forEach((page,i)=>{const html=fs.readFileSync(page,'utf8');
  assert.match(html,new RegExp('<section id="main-menu"[^>]*data-mission="'+(i+1)+'"></section>'),page+' only declares the menu container');
  assert.equal((html.match(/<script src="/)||{}).index,html.indexOf('<script src="menu-shell.js">'),page+': menu-shell.js is the first script');});
});
test('the menu offers play, missions, shop, settings, help, restart, developer mode and exit',()=>{
 for(const mission of [1,5,8]){const html=shell.markup(mission);
  for(const id of ['menu-play','menu-shop','menu-restart','menu-developer','menu-exit','menu-back','menu-sound','menu-help','menu-shop-host','difficulty-choices','tutorial-enabled'])assert.ok(html.includes('id="'+id+'"'),id);
  for(const page of ['home','levels','shop','settings','help','exit'])assert.ok(html.includes('data-menu-page="'+page+'"'),page);
  assert.ok(html.includes('Modo desarrollador temporal'),'the temporary developer option stays in the menu');
  assert.equal((html.match(/class="secondary mission-card"/g)||[]).length,10);
  assert.ok(html.includes(shell.missions[mission-1].help),'help text matches the mission being played');}
});
test('mission cards use light thumbnails instead of full backgrounds',()=>{
 for(const m of shell.missions){assert.match(m.art,/^assets\/thumbs\/mision-\d{2}\.webp$/);assert.ok(fs.statSync(m.art).size<120000,m.art+' stays small');}
 assert.ok(!fs.readFileSync('mission-map.js','utf8').includes('assets/worlds/'),'special cards use thumbnails too');
});
test('pausing opens the same menu instead of a second pause panel',()=>{
 const menu=fs.readFileSync('main-menu.js','utf8'),css=fs.readFileSync('styles.css','utf8');
 assert.match(menu,/MutationObserver\(\(\)=>\{if\(layer\.hidden&&plainPause\(\)\)show\(\);\}\)/);
 assert.ok(css.includes('.menu-unified #pause-options,.menu-unified #show-shop{display:none!important}'));
 for(const file of ['game.js','level-two-game.js','level-three-game.js','level-four-game.js','level-five-game.js','level-six-game.js','level-seven-game.js','level-eight-game.js'])
  assert.ok(fs.readFileSync(file,'utf8').includes("'Partida en pausa'"),file+' announces a plain pause with the title the menu watches');
});
test('the mission map fills the window and adapts to each screen',()=>{
 const css=fs.readFileSync('mission-map.css','utf8'),map=fs.readFileSync('mission-map.js','utf8');
 assert.ok(css.includes('.main-menu:has([data-menu-page="levels"]:not([hidden])){place-items:stretch'),'the missions page stretches to the whole window');
 assert.ok(css.includes('grid-template-areas:"title summary" "map detail" "foot detail"'),'wide screens: map on the left, mission sheet on the right');
 assert.ok(css.includes('container-type:size'),'stops scale with the map');
 for(const query of ['@media (max-width:1099px)','@media (max-height:560px) and (orientation:landscape)','@media (max-width:720px) and (orientation:portrait)'])assert.ok(css.includes(query),query);
 assert.ok(css.includes('left:var(--y)!important;top:calc(var(--x)*.9 + 3%)!important'),'portrait phones turn the map: the route runs top to bottom');
 assert.ok(css.includes('transform:translateY(3cqh) matrix(0,.9,1,0,0,0)'),'the roads turn with the stops');
 for(const piece of ["setProperty('--x',node.x+'%')","setProperty('--y',node.y+'%')","setProperty('--y',lane.y+'%')","className='map-summary'","className='map-legend'",'list.hidden=true'])assert.ok(map.includes(piece),piece);
 assert.match(map,/upright\?\.matches,along=turned\?\['ArrowDown','ArrowUp'\]:\['ArrowRight','ArrowLeft'\]/,'arrow keys follow the turned map');
});
test('las catorce fichas comparten formato: historia, qué se gana y ventajas secretas, sin contar jefes',()=>{
 assert.equal(shell.specials.length,4);
 const worlds=[...shell.missions,...shell.specials],shape=/^<(button|a) class="secondary mission-card" [^>]+><img [^>]+><div><small>(MISIÓN|ESPECIAL) \d{2} · [^<]+<\/small><strong>[^<]+<\/strong><span>[^<]+<\/span><em class="mission-prize"><b>Ganas<\/b> [^<]+<\/em><em class="mission-secret" data-total="\d+"><b>Ventajas secretas<\/b> <i>[^<]+<\/i><\/em><\/div><\/\1>$/;
 for(const world of worlds){
  assert.match(shell.card(world),shape,world.title);
  assert.ok(world.text.length>=120&&world.text.length<=190,world.title+': '+world.text.length+' letras');
  assert.doesNotMatch(world.text+' '+world.kind,/\bjefes?\b|gigantes|minijuegos/i,world.title+' habla del mundo, no de sus jefes');
 }
 for(const world of worlds)assert.match(shell.card(world),world.id||world.n!==1?/data-total="1"/:/data-total="2"/,world.title+' cuenta sus ventajas');
 for(const world of worlds)assert.doesNotMatch(world.text+' '+world.prize+' '+(world.help||''),/rejilla|andamio|globo|corazón|medalla|cartuchera|guantelete|telara|arañ|viuda|persiana/i,world.title+' no revela su secreto');
 assert.equal(shell.secretText(0),'ninguna');assert.equal(shell.secretText(1,0),'0 de 1 encontrada');assert.equal(shell.secretText(1,1),'1 de 1 encontrada');
 assert.doesNotMatch(shell.card(shell.missions[1]),/jetpack|mochila|dirigible/i,'la ficha no revela el secreto');
});
test('«Jugar esta misión» empieza a jugar sin pasar por la portada',()=>{
 for(const world of [...shell.missions.slice(1),...shell.specials])assert.ok(shell.card(world).includes('href="'+world.href+'?entry='+(world.id?'resume':'select')+'"'),world.title);
 assert.ok(shell.card(shell.missions[0]).includes('data-start-level="1"'));
 for(const page of ['index.html',...shell.missions.slice(1).map(m=>m.href),...shell.specials.map(m=>m.href)]){const html=fs.readFileSync(page,'utf8');assert.ok(html.indexOf('id="level-loading"')>0&&html.indexOf('id="level-loading"')<html.indexOf('menu-shell.js'),page+': la carga tapa la portada desde el principio');}
 const map=fs.readFileSync('mission-map.js','utf8');assert.ok(map.includes('shell.card(shell.specials.find(s=>s.id===node.id))'),'el mapa usa la misma ficha');
});
test('la tienda es el mismo panel en los catorce mundos',()=>{
 const summary=page=>fs.readFileSync(page,'utf8').match(/<section id="shop" hidden>.*?<div id="shop-list"><\/div><\/section>/)?.[0];
 const model=summary('index.html');assert.ok(model);
 for(const world of [...shell.missions,...shell.specials])assert.equal(summary(world.href),model,world.href);
 for(const file of ['quimera-game.js','fuga-game.js','puerto-game.js'])assert.ok(fs.readFileSync(file,'utf8').includes('ArcadeShopUI.special(place,profile,store'),file+' usa el panel común');
});
