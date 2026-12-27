(function(root){
 'use strict';const Dano=typeof module!=='undefined'&&module.exports?require('./dano.js'):root.ArcadeDamage;
 // Lo que se usa en la torre petrolera (misión 09): barriles que estallan, fugas de vapor con su
 // válvula, botiquines, un arma al azar por visita y drones de asalto. Reglas; el dibujo, en delta-fx.js.
 const common=typeof module!=='undefined'&&module.exports;
 const N=common?require('./enemies'):root.ArcadeEnemies,E=common?require('./encounter'):root.ArcadeEncounter,Arsenal=common?require('./arsenal'):root.ArcadeArsenal,Impact=common?require('./impact-effects'):root.ArcadeImpact,War=common?require('./new-york-war'):root.ArcadeNewYorkWar;
 const FLOORS=[805,670,541,412,296];
 // Por cubierta, un barril y una fuga como mucho, y nunca a menos de 70 px de otra cosa.
 const BARRELS=[[0,300],[1,450],[2,385],[3,100]],LEAKS=[[1,235],[2,275],[3,250]],DRONES=[[2,330],[3,330]];
 // Los mismos recogibles que en todo el juego. Las armas salen de un sorteo distinto cada partida.
 const PICKS=[[0,685,'health'],[1,75,'weapon'],[2,655,'health'],[3,650,'weapon']],RACK=[4,6,7,8,9],ROUNDS={4:18,6:4,7:14,8:12,9:3};
 const JET={warn:.75,blow:1.1,rest:1.7,tall:84,half:15,side:40},CYCLE=JET.warn+JET.blow+JET.rest;
 const fresh=()=>({gone:[],clocks:LEAKS.map((_,i)=>i*1.1),opened:[],called:[],rolls:Arsenal.supplyRolls(RACK,3),drops:[]});
 const ready=r=>{const w=r.works??=fresh();w.rolls??=Arsenal.supplyRolls(RACK,3);w.drops??=[];return w;};
 const items=r=>{const w=ready(r);let n=0;return PICKS.map(([deck,x,type],i)=>({id:i,type,slot:type==='weapon'?w.rolls[n++]:undefined,x,y:FLOORS[deck],taken:w.opened.includes(i)}));};
 // A media vida del jefe, la grúa baja un botiquín y otra arma sorteada.
 function relief(r,b){const w=ready(r),far=b.x>360?-1:1;w.drops.push({id:20,type:'health',x:360+far*190,y:40,vy:0,taken:false},{id:21,type:'weapon',slot:w.rolls[2],x:360+far*70,y:10,vy:0,taken:false});}
 function take(s,e,o){if(o.type==='health'){e.hp=Math.min(e.maxHp,e.hp+Dano.heal.big);s.events.push({type:'locker',text:'Botiquín · +'+Dano.heal.big+' de vida'});}else{const got=Arsenal.grantAmmo(e.inventory,o.slot,ROUNDS[o.slot]);s.events.push({type:'locker',kind:'turbo',text:'Munición · '+Arsenal.weapons[got].name});}}
 // Fase de una fuga: 0 en reposo, de 0 a 1 mientras silba y 1 cuando sopla.
 function leak(r,i){const w=ready(r);if(w.gone.includes('leak-'+i))return{shut:true,warn:0,blow:false};const t=w.clocks[i]%CYCLE;return{shut:false,warn:t<JET.warn?t/JET.warn:0,blow:t>=JET.warn&&t<JET.warn+JET.blow,age:t-JET.warn};}
 function burst(s,r,e,p,i,helpers){
  const [deck,x]=BARRELS[i],y=FLOORS[deck]-18,key='barrel-'+i;if(r.works.gone.includes(key))return;r.works.gone.push(key);
  e.explosions.push(Object.assign(Impact.create(x,y,78,'rocket'),{floorY:FLOORS[deck]}));N.area([...r.guards,...r.drones||[]],x,y,82,6);s.events.push({type:'blast'});helpers.award(s,'rig-'+key,60);
  if(Math.hypot(p.x-x,p.y-24-y)<58)E.hurtPlayer(e,p,x,false,Dano.foe.grenade);
  BARRELS.forEach(([d,ox],j)=>{if(d===deck&&Math.abs(ox-x)<90)burst(s,r,e,p,j,helpers);});
 }
 function targets(s,r,e,p,helpers){
  const w=ready(r),list=[];
  BARRELS.forEach(([deck,x],i)=>{if(!w.gone.includes('barrel-'+i))list.push({x:x-10,y:FLOORS[deck]-28,w:20,thickness:28,breakable:true,impact(){burst(s,r,e,p,i,helpers);}});});
  LEAKS.forEach(([deck,x],i)=>{if(!w.gone.includes('leak-'+i))list.push({x:x-16,y:FLOORS[deck]-34,w:24,thickness:26,breakable:true,impact(){if(w.gone.includes('leak-'+i))return;w.gone.push('leak-'+i);s.events.push({type:'valve',text:'Válvula cerrada'});helpers.award(s,'rig-leak-'+i,90);}});});
  return list;
 }
 function update(s,r,e,p,dt,helpers){
  const w=ready(r);r.drones??=[];
  LEAKS.forEach(([deck,x],i)=>{if(w.gone.includes('leak-'+i))return;const before=leak(r,i);w.clocks[i]+=dt;const now=leak(r,i);if(now.blow&&!before.blow&&Math.abs(p.y-FLOORS[deck])<70)s.events.push({type:'hiss'});
   if(now.blow&&now.age>.12&&Math.abs(p.x-x-JET.side)<JET.half+8&&p.y<=FLOORS[deck]+4&&p.y>FLOORS[deck]-JET.tall)E.hurtPlayer(e,p,x+JET.side,false,Dano.foe.steam);});
  for(const o of items(r))if(!o.taken&&Math.abs(p.x-o.x)<=24&&Math.abs(p.y-o.y)<=6){w.opened.push(o.id);take(s,e,o);}
  for(const o of w.drops){if(o.taken)continue;if(o.y<FLOORS[4]){o.vy=Math.min(150,o.vy+240*dt);o.y=Math.min(FLOORS[4],o.y+o.vy*dt);}if(Math.abs(p.x-o.x)<=24&&Math.abs(p.y-o.y)<=26){o.taken=true;take(s,e,o);}}
  DRONES.forEach(([deck,x],i)=>{if(r.deck!==deck||w.called.includes(i)||!(p.y<=FLOORS[deck]+4))return;w.called.push(i);const n=War.drone('rig-dron-'+i,x<p.x?60:690,FLOORS[deck]-120,s.difficulty);n.base=FLOORS[deck];n.reach=96;r.drones.push(n);s.events.push({type:'droneCall'});});
  const shim={enemies:r.guards};
  r.drones.forEach((n,i)=>War.updateDrone(shim,n,p,e,dt,(_,type,data)=>{if(type==='crash')s.events.push({type:'blast'});else if(type==='streetSound')s.events.push({type:'droneGun'});},i));
  for(const n of r.drones)if(n.hp<=0)helpers.award(s,n.id,150);
  r.drones=r.drones.filter(n=>n.hp>0||!n.crashed);
 }
 const api={FLOORS,BARRELS,LEAKS,PICKS,RACK,ROUNDS,items,relief,DRONES,JET,CYCLE,fresh,leak,targets,update};
 if(common)module.exports=api;else root.ArcadeRigWorks=api;
})(typeof window!=='undefined'?window:globalThis);
