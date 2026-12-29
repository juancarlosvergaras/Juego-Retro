(function(root){
'use strict';const Dano=typeof module!=='undefined'&&module.exports?require('./dano.js'):root.ArcadeDamage;
const gold=()=>typeof module!=='undefined'&&module.exports?require('./arsenal-key.js'):root.ArcadeGoldenKey;
const Secrets=()=>typeof module!=='undefined'&&module.exports?require('./secrets.js'):root.ArcadeSecrets;
// Cada nivel cuesta más que el anterior. Una mejora arrastra otras (`grants`): por dentro el juego sigue contando
// salud, reflejos, recuperación, depósito y saltos, pero el cazador solo elige entre cuatro.
const STEPS=[1500,2200,3000,4000,5000],LIFE_STEPS=[1500,2000,2500,3000,3500,4000,4500,5000,5500,6000],EXTRA_LIFE=50,LEVELS=['jump','jet','life','speed','damage','rate','regen','melee','skill','vida'];
// Las habilidades de la tecla G se retiraron del juego: la tabla solo sirve para devolver lo que costaron y para
// que sigan funcionando por dentro sus efectos. Nada del juego las vende, las regala ni las deja usar.
const retired=[
{id:'cloak',name:'Invisibilidad',kind:'power',cost:0,rewardOnly:true,rewardHint:'Alcanza al fugitivo en Fuga del Sol',rewardLabel:'Recompensa · Fuga del Sol',cooldown:18,text:'Durante 6 s los enemigos pierden tu rastro y las balas te atraviesan. Recarga: 18 s.'},
{id:'alien',name:'Pulso del Vacío',cost:0,rewardOnly:true,kind:'power',cooldown:9,text:'Recompensa del Soberano: energía alienígena que alcanza hasta tres enemigos, los inmoviliza brevemente y causa daño. Recarga: 9 s.'},
];
const catalog=[
{id:'melee',name:'Fuerza cuerpo a cuerpo',cost:1500,costs:STEPS,max:5,kind:'upgrade',grants:['life'],text:'+15 % de daño con cuchillo, hacha, puños y garras, y +10 de vida máxima por nivel.'},
{id:'damage',name:'Poder de armas',cost:1500,costs:STEPS,max:5,kind:'upgrade',grants:['rate'],text:'+10 % de daño y +10 % de cadencia por nivel con cualquier arma de fuego, arco o granada.'},
{id:'speed',name:'Agilidad',cost:1500,costs:STEPS,max:5,kind:'upgrade',grants:['jump','jet'],text:'+8 % de velocidad, +1 salto en el aire y +5 segundos de jetpack por nivel.'},
{id:'vida',name:'Vida máxima extra',cost:1500,costs:LIFE_STEPS,max:10,kind:'upgrade',grants:['regen'],text:'+50 de vida máxima por nivel, hasta +500. Además, la vida vuelve sola antes.'},
];
const POWERS=[
{id:'flame',name:'Lanzallamas',cost:4000,kind:'power',cooldown:.12,text:'Mantén G: fuego de corto alcance. Solo soldado; no consume balas.'},
{id:'drone',name:'Dron bomba',cost:4000,kind:'power',cooldown:12,text:'Persigue al enemigo más próximo y explota. Recarga: 12 s.'},
{id:'turret',name:'Torreta automática',cost:4000,kind:'power',cooldown:20,text:'Colócala sobre una plataforma: dispara en 360° durante 15 s. Recarga: 20 s.'},
{id:'wave',name:'Onda expansiva',cost:3500,kind:'power',cooldown:10,text:'Daño en un radio de 130. Recarga: 10 s.'},
{id:'cryo',name:'Congelación',cost:3500,kind:'power',cooldown:14,text:'Inmoviliza enemigos cercanos durante 3 s. Recarga: 14 s.'},
{id:'heal',name:'Pulso de curación',cost:4500,kind:'power',cooldown:25,text:'Recupera 30 de vida, sin superar el máximo. Recarga: 25 s.'},
{id:'orbital',name:'Ataque orbital',cost:5000,kind:'power',cooldown:90,damage:60,text:'Superrayo desde el cielo: cae sobre ti y atraviesa todos los pisos visibles en una franja ancha. Golpea a todos los enemigos que alcanza; a los jefes, solo si ya están en combate. Daño: 60. Recarga: 90 s.'}
];
retired.push(...POWERS);
// Vida inicial del soldado y vida tras vencer al Capataz (encounter.js arranca con la misma cifra).
const START_HP=Dano.LIFE;
// Economía: repetir una misión ya completada paga una cuarta parte y la dificultad
// pondera lo ganado (difficulty.js, campo points). Sin página (Node) el factor es 1.
const REPEAT_FACTOR=.25;
const pages={'index.html':1,'level-two.html':2,'level-three.html':3,'level-four.html':4,'level-five.html':5,'level-six.html':6,'level-seven.html':7,'level-eight.html':8,'level-nine.html':9,'level-ten.html':10};
const Difficulty=()=>typeof module!=='undefined'&&module.exports?require('./difficulty.js'):root.ArcadeDifficulty;
function rewardFactor({repeat=false,difficulty='normal'}={}){return(repeat?REPEAT_FACTOR:1)*(Difficulty()?.get(difficulty).points??1)*(root.ArcadeBalance?.get?.('game.points')??1)*Secrets().points();}
// La repetición se decide en el primer abono de cada partida: completar la misión
// no rebaja lo que aún quede por cobrar en esa misma partida. beginWorld la reinicia.
let run=null;
function rewardContext(env=root){
  try{
    const doc=env.document;if(!doc?.getElementById)return null;
    const mission=Number(doc.getElementById('main-menu')?.dataset?.mission)||pages[String(env.location?.pathname||'').split('/').pop()]||0;
    if(!mission)return null;
    const store=env.ArcadeDeveloperMode?.storage?.(env.localStorage)||env.localStorage;
    if(!run||run.env!==env||run.mission!==mission)run={env,mission,repeat:!!env.ArcadeCampaign?.completedMissions(store).includes(mission)};
    return{mission,repeat:run.repeat,difficulty:env.ArcadeDifficulty?.load(store)||'normal'};
  }catch{return null;}
}
// Aviso para la tienda; cadena vacía cuando la misión paga el 100 %.
function rewardNote(context=rewardContext()){
  if(!context)return'';const factor=rewardFactor(context),level=Difficulty()?.get(context.difficulty);if(factor===1)return'';
  const why=[...(context.repeat?['misión ya completada']:[]),...(level&&(level.points??1)!==1?['dificultad '+level.name]:[])];
  return'Esta misión paga el '+String(Math.round(factor*1000)/10).replace('.',',')+' % de los puntos ('+why.join(' · ')+')';
}
const START_LIVES=3, LIFE_INTERVAL=5000, RESPAWN_SECONDS=2;
const gameOver={title:'Fin de la partida',message:'Has usado todas tus vidas. Puedes comenzar esta misión de nuevo.',action:'Reiniciar misión · 3 vidas'};
// La placa de repuesto (ventaja secreta de Fuga del Sol) acerca la vida extra.
const lifeInterval=profile=>LIFE_INTERVAL-1000*Secrets().total(profile).lives;
function addLifePoints(profile,amount){
  if(!Number.isSafeInteger(amount)||amount<=0)return 0;
  const interval=lifeInterval(profile),total=(profile.lifePoints||0)+amount,bonus=Math.floor(total/interval);
  profile.lifePoints=total%interval;
  profile.lives=(profile.lives??START_LIVES)+bonus;
  return bonus;
}
// where: clave de guardado de la misión en curso. Al agotar las vidas el perfil
// recuerda en qué misión ocurrió, porque solo esa debe empezar de nuevo.
function loseLife(profile,attempt,where){
  if(attempt.lifeLost)return;
  attempt.lifeLost=true;
  profile.lives=Math.max(0,(profile.lives??START_LIVES)-1);
  if(profile.lives===0)profile.gameOver=typeof where==='string'?where:null;
}
// Repone las vidas y borra el guardado de la misión donde se agotaron. Devuelve
// true si esa misión es la de esta página (o el perfil no lo recuerda), y la
// página debe empezar de cero; false si se agotaron en otra misión: la partida
// de esta página sigue intacta y ya cuenta con las vidas repuestas.
function restartLives(profile,storage,missionKey){
  if(profile.lives!==0)return false;
  const where=profile.gameOver||null,here=!where||where===missionKey;
  for(const key of new Set([where,here?missionKey:null]))if(key)try{storage.removeItem(key);}catch{}
  profile.lives=START_LIVES;profile.gameOver=null;
  save(profile,storage);
  return here;
}
function protect(player,remaining=RESPAWN_SECONDS){
  player.respawnProtection=Number.isFinite(remaining)?Math.max(0,Math.min(RESPAWN_SECONDS,remaining)):0;
}
function tickProtection(player,dt){
  if(player.respawnProtection>0)player.respawnProtection=Math.max(0,player.respawnProtection-dt);
}
function respawnAlpha(player){
  return 1-.60*Math.min(1,(player.respawnProtection||0)/.45);
}
function showGameOver(doc,profile){
  if(profile.lives!==0)return;
  doc.getElementById('level-two-title').textContent=gameOver.title;
  doc.getElementById('level-two-message').textContent=gameOver.message;
  doc.getElementById('play-two').textContent=gameOver.action;
}
function showLives(doc,profile){
  const counter=doc.getElementById('life-count');
  if(counter&&counter.textContent!==String(profile.lives))counter.textContent=String(profile.lives);
}
// Cada estrella se coge una sola vez: las encontradas quedan en el perfil y ya no vuelven a salir.
function cleanStars(kept){const out={};if(kept&&typeof kept==='object')for(const [m,ids] of Object.entries(kept))if(Array.isArray(ids)&&/^m\d+$/.test(m))out[m]=[...new Set(ids.filter(id=>typeof id==='string'||Number.isInteger(id)))].slice(0,24);return out;}
// `have` son las de esta partida. Devuelve las que ya se tenían y faltan por marcar, y si hay alguna nueva que guardar.
function syncStars(profile,mission,have){const kept=(profile.stars??={})[mission]||[],now=new Set(have),missing=kept.filter(id=>!now.has(id)),fresh=[...now].filter(id=>!kept.includes(id));if(fresh.length)profile.stars[mission]=[...kept,...fresh];return{missing,fresh:fresh.length>0};}
// Une las estrellas del perfil con las de la partida: `list` son objetos con id y taken; `set` y `taken`, conjuntos de ids.
function carryStars(profile,mission,{list=null,set=null,taken=null,store=null}){
  const {missing,fresh}=syncStars(profile,mission,set||list.filter(s=>s.taken).map(s=>s.id));
  for(const id of missing){set?.add(id);taken?.add(id);const star=list?.find(s=>s.id===id);if(star)star.taken=true;}
  if(fresh&&store)save(profile,store);return fresh;
}
function fresh(){return{version:1,secrets:[],jetpackMk2:false,tankUnlocked:false,heroUnlocked:false,arsenalUnlocked:false,goldenKey:false,webLauncher:false,partyPick:false,nestOpen:false,wolfUnlocked:false,trophies:[],stars:{},fighterUnlocked:false,robotUnlocked:false,zombieUnlocked:false,wallet:0,earned:0,lives:START_LIVES,gameOver:null,lifePoints:0,levels:Object.fromEntries(LEVELS.map(id=>[id,0])),owned:[],equipped:null,shield:0};}
function load(storage){const p=fresh();try{const r=JSON.parse(storage.getItem('obra10.progress.v1'));if(!r){Secrets().set(p);return p;}p.secrets=Secrets().clean(r.secrets);p.tankUnlocked=r.tankUnlocked===true;p.heroUnlocked=r.heroUnlocked===true;p.arsenalUnlocked=r.arsenalUnlocked===true;p.goldenKey=r.goldenKey===true;p.webLauncher=r.webLauncher===true;p.partyPick=r.partyPick===true;p.nestOpen=r.nestOpen===true||p.webLauncher;p.wolfUnlocked=r.wolfUnlocked===true;p.stars=cleanStars(r.stars);p.fighterUnlocked=r.fighterUnlocked===true;p.robotUnlocked=r.robotUnlocked===true;p.zombieUnlocked=r.zombieUnlocked===true;p.jetpackMk2=r.jetpackMk2===true;p.wallet=Math.max(0,Math.floor(Number(r.wallet)||0));p.earned=Math.max(p.wallet,Math.floor(Number(r.earned)||0));p.lives=Number.isSafeInteger(r.lives)&&r.lives>=0?r.lives:START_LIVES;p.gameOver=p.lives===0&&typeof r.gameOver==='string'?r.gameOver:null;p.lifePoints=Number.isSafeInteger(r.lifePoints)&&r.lifePoints>=0?r.lifePoints%LIFE_INTERVAL:p.earned%LIFE_INTERVAL;for(const id of LEVELS)p.levels[id]=Math.max(0,Math.min(id==='vida'?10:5,Math.floor(Number(r.levels?.[id])||0)));retire(p,r);settle(p.levels,r.levels);p.trophies=[...new Set([...(Array.isArray(r.trophies)?r.trophies:[]),...(r.owned?.includes?.('cloak')?['cloak']:[]),...(r.owned?.includes?.('alien')?['alien']:[])])].filter(id=>id==='cloak'||id==='alien');}catch{}Secrets().set(p);return p;}
// Quien había comprado habilidades o su mejora recupera los puntos que pagó, una sola vez.
function retire(p,r){
  if(r.levels&&r.levels.vida!==undefined)return;let back=0;
  if(!p.goldenKey){
    for(const c of retired)if(!c.rewardOnly&&r.owned?.includes?.(c.id))back+=c.cost;
    if(Number(r.shield)>0)back+=3000;for(let i=0;i<(p.levels.skill||0);i++)back+=STEPS[i];
  }
  if(p.levels.skill)p.levels.regen=p.levels.jet=0;p.levels.skill=0;p.wallet+=back;
}
/** Premio de un mundo en puntos: se cobra una vez. Devuelve verdadero si es nuevo. */
const TROPHY=5000;
function award(p,id){p.trophies??=[];if(p.trophies.includes(id))return false;p.trophies.push(id);p.wallet+=TROPHY;p.earned+=TROPHY;return true;}
// Un perfil de cuando había siete mejoras conserva lo mejor que tenía en cada una de las cuatro.
function settle(levels,saved){
  if(saved&&saved.melee===undefined){levels.melee=Math.max(levels.life,levels.damage);}
  for(const c of catalog)if(c.kind==='upgrade'){const top=c.id==='vida'?levels.vida||0:Math.max(levels[c.id]||0,...c.grants.map(id=>levels[id]||0));raise(levels,c,top);}
  return levels;
}
function raise(levels,c,level){levels[c.id]=level;for(const id of c.grants)levels[id]=Math.max(levels[id]||0,Math.min(5,level));}
function save(p,storage){try{storage.setItem('obra10.progress.v1',JSON.stringify(p));return true;}catch{return false;}}
function beginWorld(p){run=null;p.shield=0;}
// Llave de oro (Puerto Cobalto): mejoras al máximo, todas las formas, y la tienda deja de cobrar.
function unlockAll(p){
  p.goldenKey=p.arsenalUnlocked=p.heroUnlocked=p.tankUnlocked=p.fighterUnlocked=p.robotUnlocked=p.zombieUnlocked=p.jetpackMk2=true;
  for(const c of catalog)if(c.kind==='upgrade')raise(p.levels,c,c.max);
  p.owned=[];p.equipped=null;p.shield=0;return p;
}
const price=(p,cost)=>p.goldenKey?0:cost;
const cost=(p,c)=>price(p,c.costs?c.costs[Math.min(c.costs.length-1,p.levels[c.id]||0)]:c.cost);
// Abona `amount` ponderado por la misión y la dificultad en curso; devuelve lo abonado.
function credit(p,amount,context=rewardContext()){if(!(amount>0)||!Number.isFinite(amount))return 0;const paid=Math.floor(amount*rewardFactor(context||{}));addLifePoints(p,Math.floor(amount));p.wallet+=paid;p.earned+=paid;return paid;}
function buy(p,id){const c=catalog.find(c=>c.id===id);if(!c)return{ok:false,message:'Mejora desconocida.'};if((p.levels[id]||0)>=c.max)return{ok:false,message:'Ya tienes el máximo.'};const due=cost(p,c);if(p.wallet<due)return{ok:false,message:'Faltan '+(due-p.wallet)+' puntos.'};p.wallet-=due;raise(p.levels,c,(p.levels[id]||0)+1);return{ok:true,message:c.name+' comprado. −'+due.toLocaleString('es-CO')+' puntos. Saldo: '+p.wallet.toLocaleString('es-CO')+' puntos.'};}
function apply(profile,p,e,fill=false){p.wolfUnlocked=!!profile.wolfUnlocked;p.tankUnlocked=!!profile.tankUnlocked;p.heroUnlocked=!!profile.heroUnlocked;p.arsenalUnlocked=!!profile.arsenalUnlocked;root.ArcadeArsenalPrize?.set(p.arsenalUnlocked);p.goldenKey=!!profile.goldenKey;gold()?.set(p.goldenKey);gold()?.sustain(p,e);p.fighterUnlocked=!!profile.fighterUnlocked;p.robotUnlocked=!!profile.robotUnlocked;p.zombieUnlocked=!!profile.zombieUnlocked;p.jetpackMk2=!!profile.jetpackMk2;p.web=!!profile.webLauncher;p.noHook=!p.web;root.ArcadeKeyHints?.lock?.('hook',p.noHook);const l=profile.levels,found=Secrets().set(profile),oldMax=e.maxHp,oldFuel=p.fuelMax||676;p.maxJumps=2+(l.jump||0);p.fuelMax=676+((l.jet||0)+found.fuel)*800;p.speedBonus=1+(l.speed||0)*.08;p.damageBonus=1+((l.damage||0)+found.damage)*.1;p.meleeBonus=1+(l.melee||0)*.15+found.damage*.1;p.skillBonus=1+(l.skill||0)*.15+found.damage*.1;p.rateBonus=1+(l.rate||0)*.1;p.regenLevel=l.regen||0;p.healthBonus=((l.life||0)+found.life)*Dano.HEART+(l.vida||0)*EXTRA_LIFE;p.powerRecharge=1-.15*found.power;p.shield=profile.shield;const startHp=root.ArcadeBalance?.get?.('player.life')??START_HP;e.maxHp=startHp+p.healthBonus;e.hp=fill?e.maxHp:Math.min(e.maxHp,e.hp+Math.max(0,e.maxHp-oldMax));p.fuel=fill?p.fuelMax:Math.min(p.fuelMax,(p.fuel??oldFuel)+Math.max(0,p.fuelMax-oldFuel));}
// Las dos bifurcaciones tienen el mismo coste en ambas rutas. Cada nivel
// comprado cuenta una vez, nunca la munición.
const requirements=[0,0,1,1,1,2,3,3,4,5,6];
function equipment(profile,mission){
  const required=requirements[mission]||0;
  let count=0;
  const prices=[];
  for(const c of catalog){
    const n=profile.levels[c.id]||0;count+=n;
    for(let i=n;i<c.max;i++)prices.push(c.costs[i]);
  }
  const missing=Math.max(0,required-count);
  const minimum=prices.sort((a,b)=>a-b).slice(0,missing).reduce((a,b)=>a+b,0);
  return {required,count,missing,minimum,shortfall:Math.max(0,minimum-profile.wallet)};
}
function vehicle(profile){
  const {life=0,speed=0,rate=0,damage=0,vida=0}=profile.levels,found=Secrets().set(profile);
  return {armor:1+(life+found.life+vida*.5)*.1,engine:1+speed*.025,rate:1+rate*.1,damage:1+(damage+found.damage)*.1};
}
const api={retired,award,TROPHY,EXTRA_LIFE,syncStars,carryStars,lifeInterval,unlockAll,price,cost,raise,LEVELS,equipment,vehicle,START_LIVES,LIFE_INTERVAL,RESPAWN_SECONDS,addLifePoints,loseLife,restartLives,protect,tickProtection,respawnAlpha,showLives,showGameOver,gameOver,START_HP,REPEAT_FACTOR,rewardFactor,rewardContext,rewardNote,beginWorld,catalog,fresh,load,save,credit,buy,apply};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ArcadeProgression=api;
})(typeof window!=='undefined'?window:globalThis);
