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
