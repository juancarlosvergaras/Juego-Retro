const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const D=require('../dano'),A=require('../arsenal'),E=require('../encounter'),P=require('../physics'),M=require('../mission-combat'),U=require('../progression'),C=require('../campaign');
test('se empieza con 100 en la obra y en el resto de misiones, con cualquier forma',()=>{
 assert.equal(E.createEncounter().maxHp,100);const e=M.create(A.createInventory());assert.equal(e.hp,100);const p=P.createPlayer();U.apply(U.fresh(),p,e,true);assert.equal(e.maxHp,100);
 const profile=U.fresh();profile.wallet=1e6;for(let i=0;i<5;i++)U.buy(profile,'melee');U.apply(profile,p,e,true);assert.equal(e.maxHp,150);
});
test('los pequeños rondan los 10, los fuertes hacen más y los jefes, más que nadie',()=>{
 const f=D.foe,small=['turret','bat','fan','burst','rifle','touch','laser','jet','knife','zombie','plasma','diver','spider','pilot'],strong=['tankShell','tankMissile','mechaMissile','stormRing','truckBash','slam'],bosses=['chiefKick','blackKick','wolfSlam','kingSword','captainLand','giantFist','voidDrop','titanFist','widowFall'];
 for(const k of small)assert.ok(f[k]>=8&&f[k]<=13,k);for(const k of strong)assert.ok(f[k]>=20&&f[k]<=26,k);for(const k of bosses)assert.ok(f[k]>=24&&f[k]<=34,k);
 assert.ok(Math.max(...strong.map(k=>f[k]))<Math.max(...bosses.map(k=>f[k])));for(const k in f)assert.ok(Number.isInteger(f[k])&&f[k]<=35,k+' no fulmina');
});
test('cada arma del inventario hace un daño distinto',()=>{
 const shots=A.weapons.filter(Boolean).map(w=>w.impact||w.damage);assert.equal(new Set(shots).size,9,shots.join());
 assert.equal(D.show(A.weapons[3].damage),13);assert.equal(D.show(A.weapons[5].damage),10);assert.equal(D.show(0),0);
});
test('ningún golpe quedó en la escala vieja de 1 a 3',()=>{
 const files=fs.readdirSync('.').filter(f=>f.endsWith('.js'));
 for(const f of files){const s=fs.readFileSync(f,'utf8');
  if(/^(quimera|tren|puerto|fuga|horizon|cenit|delta|contramaestre)/.test(f))continue;
  assert.doesNotMatch(s,/hurtPlayer\([^()]*,(true|false),[123](\.5)?\)/,f);assert.doesNotMatch(s,/[^\w]hurt\(s,p,e,[123],/,f);
  for(const m of s.matchAll(/enemy:true[^{}]*?damage:([\d.]+)/g))assert.ok(Number(m[1])>=8,f+': bala con daño '+m[1]);
 }
});
test('una partida guardada con la vida antigua reaparece con la vida llena, no con seis puntos',()=>{
 const disk={},store={getItem:k=>disk[k]??null,setItem:(k,v)=>{disk[k]=v;}},e=E.createEncounter(),p=P.createPlayer();e.hp=43;
 C.transfer(store,p,e,{total:0},{});assert.equal(C.read(store).life,43);assert.equal(C.read(store).hp,undefined);
 for(const n of ['two','three','four','five','six','seven','eight'])assert.doesNotMatch(fs.readFileSync('level-'+n+'-game.js','utf8'),/(carry|campaign)\.hp\b/,n);
});
test('todas las páginas cargan la tabla antes que el combate',()=>{
 for(const f of fs.readdirSync('.').filter(f=>f.endsWith('.html')&&fs.readFileSync(f,'utf8').includes('src="encounter.js"'))){const s=fs.readFileSync(f,'utf8');assert.ok(s.indexOf('src="dano.js"')>0&&s.indexOf('src="dano.js"')<s.indexOf('src="encounter.js"'),f);}
});
