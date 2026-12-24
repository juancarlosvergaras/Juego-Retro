const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const Feel=require('../combat-feel'),Interface=require('../interface-sound'),Audio=require('../sound-effects'),Events=require('../sound-events');
function rig(){
  const calls=[],stage={state:{freeze:0,shake:0}};globalThis.ArcadeAudio={current:{play:(name,o)=>{calls.push({name,...o});return true;}}};Feel.stage=stage;
  return{calls,stage,feel:Feel.create(),state:{player:{x:100,y:500},encounter:{hp:10,maxHp:10}},names:()=>calls.map(c=>c.name)};
}
const strike=(kind,o={})=>({type:'hit',unit:{kind,maxHp:5,...o.unit},name:o.name||kind,boss:!!o.boss,amount:1,x:200,y:470,...o});
test('cada enemigo suena según de qué está hecho',()=>{
  for(const [unit,matter] of [[{kind:'rifle'},'human'],[{kind:'zombie'},'undead'],[{kind:'turret'},'metal'],[{type:'jeep',kind:'road'},'metal'],[{type:'shark'},'beast'],[{kind:'bat'},'bat'],[{kind:'centinela'},'metal'],[{kind:'soldado'},'human'],[{kind:'capitan'},'alien'],[{kind:'electrico'},'undead'],[{kind:'foreman'},'human'],[{kind:'batter'},'human'],[{kind:'robot'},'metal'],[{kind:'jetSoldier'},'human']])assert.equal(Feel.matter(unit),matter,JSON.stringify(unit));
  for(const [name,matter] of [['El Capataz','beast'],['Lobo Negro','beast'],['El Coloso','stone'],['El Soberano','alien'],['Titán de Acero','metal'],['El Comandante','human'],['Tanque de asedio','metal'],['El Rey Putrefacto','undead'],['Devorador de Asfalto','metal'],['Centinela Aéreo','metal'],['El Contramaestre','human']])assert.equal(Feel.matter({},name,true),matter,name);
  const f=rig();f.feel.hit(strike('turret'),f.state);assert.ok(f.names().includes('armorImpact'));f.calls.length=0;f.feel.hit(strike('zombie',{type:'kill'}),f.state);assert.ok(f.names().includes('zombieHurt')&&f.names().includes('killMark'));
});
test('todas las voces y los acentos existen en el banco de sonidos',()=>{
  const all=new Set(Audio.names);for(const v of Object.values(Feel.VOICES))for(const name of v.filter(x=>typeof x==='string'))assert.ok(all.has(name),name);
  for(const pair of Object.values(Events.HAZARDS))for(const [name] of pair)assert.ok(all.has(name),name);
  const f=rig();for(const kind of ['title','intro','phase','defeat'])Feel.cue(kind,'X','MISIÓN');Feel.cue('title','LUCHADOR','RECOMPENSA');for(const n of f.names())assert.ok(all.has(n),n);assert.equal(f.names().at(-1),'missionDone');
});
test('una baja detiene el juego un instante, sin encadenar pausas en una ráfaga',()=>{
  const f=rig();f.feel.hit(strike('rifle',{type:'kill'}),f.state);const first=f.stage.state.freeze;assert.ok(first>0&&first<.1);
  f.stage.state.freeze=0;f.feel.hit(strike('rifle',{type:'kill'}),f.state);assert.equal(f.stage.state.freeze,0);
  f.feel.update(.4,f.state);f.feel.hit(strike('rifle',{type:'kill'}),f.state);assert.ok(f.stage.state.freeze>0);
});
test('las esquirlas aparecen y se apagan solas; las misiones con efectos propios no las duplican',()=>{
  const f=rig();f.feel.hit(strike('rifle'),f.state);assert.equal(f.feel.bursts,1);for(let i=0;i<60;i++)f.feel.update(1/60,f.state);assert.equal(f.feel.bursts,0);
  f.feel.hit(strike('rifle'),{...f.state,ownFx:true});assert.equal(f.feel.bursts,0);
});
test('con poca vida late el corazón, más deprisa cuanto menos queda',()=>{
  const beats=hp=>{const f=rig();f.state.encounter.hp=hp;for(let t=0;t<6;t+=1/60)f.feel.update(1/60,f.state);return f.names().filter(n=>n==='heartbeat').length;};
  assert.equal(beats(8),0);assert.ok(beats(3)>=4);assert.ok(beats(1)>beats(3));assert.equal(beats(0),0);
});
test('la interfaz distingue elegir, volver y bloqueado',()=>{
  const node=(text,o={})=>({textContent:text,disabled:!!o.disabled,getAttribute:()=>null,matches:q=>(o.is||[]).some(c=>q.includes(c))});
  assert.equal(Interface.verdict(node('Jugar')),'uiSelect');assert.equal(Interface.verdict(node('← Volver')),'uiBack');assert.equal(Interface.verdict(node('Nueva York',{is:['.locked']})),'uiDeny');assert.equal(Interface.verdict(node('Comprar',{disabled:true})),'uiDeny');
});
test('los ataques del jefe suenan al nacer y al estrellarse, una sola vez',()=>{
  const calls=[],ev=Events.create({play:(n,o)=>calls.push(n),loop(){}}),p={x:100,y:500},b={x:400,y:500,hp:10,phase:'arrival'},rock={type:'aimedRock',x:300,y:200,age:0};
  ev.boss(b,[],p);b.phase='throwWarn';ev.boss(b,[],p,['distant',.4]);ev.boss(b,[rock],p);ev.boss(b,[rock],p);ev.boss(b,[],p);assert.deepEqual(calls,['distant','fistSwing','debris']);
});
test('ningún sonido pedido por el juego falta en el banco',()=>{
  const all=new Set(Audio.names),dir=path.join(__dirname,'..');
  for(const file of fs.readdirSync(dir).filter(f=>/-(game|level)\.js$|^(game|puerto-stage|fuga-stage|sound-events)\.js$/.test(f))){
    const text=fs.readFileSync(path.join(dir,file),'utf8');
    for(const m of text.matchAll(/(?:audio|sound)\.play\('(\w+)'/g))assert.ok(all.has(m[1]),file+': '+m[1]);
    for(const m of text.matchAll(/(?:const sounds=|const hits=|sounds:|ENEMY=|GUNS=)\{([^}]*)\}/g))for(const q of m[1].matchAll(/\w+:\['(\w+)',/g))assert.ok(all.has(q[1]),file+': '+q[1]);
  }
});
