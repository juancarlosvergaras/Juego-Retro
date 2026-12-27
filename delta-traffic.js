(function(root){
 'use strict';
 // Lo que hay en el delta además de las lanchas (misión 09): puentes, torres de vigía, balsas de
 // combustible, cajas de reparación y gabarras amarradas. Reglas; el dibujo está en delta-fx.js.
 const tune=(id,fallback=1)=>root.ArcadeBalance?.get?.(id)??fallback;
 const BRIDGES=[2166,5736],BARGES=[[700,1,0],[1720,-1,1],[2960,1,1],[3900,-1,0],[4720,1,0],[5400,-1,1],[6320,1,0],[7600,-1,0],[8420,1,1]];
 const TOWERS=[[1180,1],[2720,-1],[3560,1],[4330,-1],[5110,1],[6080,-1],[6640,1]];
 const at=(k,gap)=>235+k*255+gap;
 const FUEL=[[2,9],[5,-12],[9,11],[13,-9],[16,8],[20,-10],[25,12]].map(([k,lane])=>({z:at(k,190),lane}));
 const CRATES=[[1,-14],[4,13],[7,-10],[11,12],[15,-11],[18,9],[22,-9],[24,10],[30,-12],[33,11]].map(([k,lane],i)=>({z:at(k,222),lane,kind:i%2?'turbo':'hull'}));
 const TOWER={hp:4,wind:.85,reload:2.5,damage:7,top:12.6},BLAST={radius:21,foe:9,self:15};
 // Las gabarras flotan pegadas al muro y a lo largo: media manga y eslora en unidades del río.
 const BARGE={half:5.4,long:26,gap:.9};
 const barge=(i,M)=>{const [z,side,kind]=BARGES[i],lane=side*(M.breadth(z)-BARGE.half-BARGE.gap);return{x:M.center(z)+lane,z,side,kind,lane};};
 // Media luz libre del puente, en unidades del río: las pilas están en la orilla, no en el canal.
 const gap=(z,M)=>(M.breadth(z)-4)*.8;
 const place=(o,M)=>({x:M.center(o.z)+o.lane,z:o.z});
 const tower=(i,M)=>{const [z,side]=TOWERS[i];return{x:M.center(z)+side*(M.breadth(z)+2.6),z,side};};
 const boom=(s,x,y,z,big=false)=>s.fx.push({x,y,z,vx:0,vy:0,vz:0,max:big?.95:.76,life:big?.95:.76,explosion:true,big});
 function explode(s,id,spot,M){
  s.awards.add(id);s.score+=80;s.events.push({type:'points',points:80,id},{type:'blast'},{type:'fuel'});boom(s,spot.x,4,spot.z,true);M.burst(s,{x:spot.x,y:2,z:spot.z},'#ffb469',18);
  for(const n of s.rivals)if(n.hp>0&&Math.hypot(n.x-spot.x,n.z-spot.z)<BLAST.radius){
   n.hp-=BLAST.foe;n.flash=.2;
   if(n.boss)n.hp=Math.max(1,n.hp);
   else if(n.hp<=0){n.hp=0;n.sink=0;boom(s,n.x,n.y+2,n.z);M.award(s,n.id,M.points(n));}
  }
  for(const m of M.items)if(m.kind==='mine'&&!s.awards.has(m.id)&&Math.hypot(m.x-spot.x,m.z-spot.z)<BLAST.radius){M.award(s,m.id,60);boom(s,m.x,2,m.z);}
  const p=s.player;if(Math.hypot(p.x-spot.x,p.z-spot.z)<11&&s.air<3)M.hurt(s,BLAST.self,'Balsa de combustible',spot.x-p.x);
 }
 // Lo que se apunta solo, sin mouse: la torre o la balsa más cercana que quede por delante.
 function pick(s,M){
  const p=s.player,list=[];
  TOWERS.forEach((_,i)=>{const t=tower(i,M),v=s.vigias?.['vigia-'+i];if(!(v?.hp<=0))list.push({x:t.x,y:TOWER.top,z:t.z,reach:46});});
  FUEL.forEach((o,i)=>{if(!s.awards.has('fuel-'+i))list.push({...place(o,M),y:2,reach:13});});
  return list.filter(o=>o.z>p.z+14&&o.z-p.z<140&&Math.abs(o.x-p.x-(M.center(o.z)-M.center(p.z)))<o.reach).sort((a,b)=>a.z-b.z)[0]||null;
 }
 function update(s,old,dt,M){
  const p=s.player;s.vigias??={};
  for(let i=0;i<BARGES.length;i++){
   const [z,side]=BARGES[i];if(s.route<z-5||old>z+BARGE.long)continue;
   const free=M.breadth(s.route)-BARGE.half*2-BARGE.gap-3;if(s.lane*side<free||s.air>3.4)continue;
   // Contra la popa se choca; por el costado, se roza.
   if(old<z-5){M.hurt(s,16,'Gabarra',side);s.speed*=.45;s.slide=-side*34;M.burst(s,{x:p.x+side*2.4,y:1.6,z:p.z-1.2},'#8a5a34',12);s.events.push({type:'ram'});}
   else if(!(s.scrape>0)){s.scrape=.3;s.slide=-side*Math.max(9,Math.abs(s.slide)*.35);s.speed*=.93;M.burst(s,{x:p.x+side*2.6,y:1.2,z:p.z-1.2},'#ffe0a0',6);s.events.push({type:'scrape'});M.jolt?.(s,side,.35);}
   s.lane=side*Math.max(free,s.lane*side-64*dt);p.x=M.center(s.route)+s.lane;
  }
  s.scrape=Math.max(0,(s.scrape||0)-dt);
  for(const z of BRIDGES)if(z>=old&&z<s.route&&Math.abs(s.lane)>gap(z,M)){s.lane=Math.sign(s.lane)*gap(z,M)*.8;s.slide*=-.4;s.speed*=.6;p.x=M.center(s.route)+s.lane;M.hurt(s,14,'Pila del puente',s.lane);}
  for(const [i,o]of FUEL.entries()){
   const id='fuel-'+i;if(s.awards.has(id)||Math.abs(o.z-s.route)>280)continue;const spot=place(o,M);
   if(s.shots.some(b=>!b.enemy&&b.life>0&&Math.abs(b.z-spot.z)<6&&Math.abs(b.x-spot.x)<4.6&&b.y<7&&(b.life=0,true))||s.rivals.some(n=>n.hp>0&&!n.airborne&&!n.boss&&Math.abs(n.z-spot.z)<4&&Math.abs(n.x-spot.x)<4)){explode(s,id,spot,M);continue;}
   if(o.z>=old&&o.z<s.route&&Math.abs(p.x-spot.x)<5&&s.air<2.5)explode(s,id,spot,M);
  }
  for(const [i,o]of CRATES.entries()){
   const id='caja-'+i;if(s.awards.has(id)||o.z<old||o.z>=s.route)continue;const spot=place(o,M);if(Math.abs(p.x-spot.x)>6.2||s.air>4)continue;
   s.awards.add(id);if(o.kind==='hull')s.hp=Math.min(100,s.hp+20);else{s.boost=1;s.usingBoost=false;}s.glow={t:0,kind:o.kind};s.events.push({type:'supply',kind:o.kind,text:o.kind==='hull'?'Casco reparado · +20':'Turbo al máximo'});M.burst(s,{x:spot.x,y:2,z:spot.z},'#9af2c0',10);
  }
  for(const [i]of TOWERS.entries()){
   const t=tower(i,M),id='vigia-'+i,ahead=t.z-s.route;if(ahead<-20||ahead>240)continue;
   const v=s.vigias[id]??={hp:TOWER.hp*s.difficulty,max:TOWER.hp*s.difficulty,reload:.5,at:-1,flash:0,muzzle:0};if(v.hp<=0)continue;v.flash=Math.max(0,v.flash-dt);v.muzzle=Math.max(0,v.muzzle-dt);
   for(const b of s.shots)if(!b.enemy&&b.life>0&&Math.abs(b.z-t.z)<6.5&&Math.abs(b.x-t.x)<5.2&&b.y>-2&&b.y<19){b.life=0;v.hp-=b.damage;v.flash=.16;if(v.hp<=0){v.hp=0;boom(s,t.x,11,t.z,true);M.burst(s,{x:t.x,y:10,z:t.z},'#ffaf69',16);s.events.push({type:'blast'});M.award(s,id,260);break;}}
   if(v.hp<=0)continue;
   if(v.at>=0){v.at+=dt;if(v.at>=TOWER.wind){v.at=-1;v.reload=TOWER.reload*tune('enemies.reload');v.muzzle=.22;
     const travel=(.5+ahead/250)/tune('enemies.bullet'),destZ=p.z+s.speed*travel,destX=p.x+(M.center(destZ)-M.center(p.z))+s.slide*travel*.3;
     for(const off of [-3.5,3.5])s.shots.push({x:t.x,y:TOWER.top,z:t.z-3,vx:(destX+off-t.x)/travel,vy:(1-TOWER.top)/travel,vz:(destZ-t.z+3)/travel,source:'Torre de vigía',originX:t.x,damage:TOWER.damage,enemy:true,kind:'seaBolt',life:travel+.4});s.events.push({type:'patrolGun'});}}
   else if((v.reload-=dt)<=0&&ahead>46&&ahead<185)v.at=0;
  }
  s.shots=s.shots.filter(b=>b.life>0);
 }
 const near=(s,M)=>({vigia:TOWERS.some(([z],i)=>z-s.route>20&&z-s.route<230&&!(s.vigias?.['vigia-'+i]?.hp<=0)),fuel:FUEL.some((o,i)=>o.z-s.route>20&&o.z-s.route<230&&!s.awards.has('fuel-'+i)),supply:CRATES.some((o,i)=>o.z-s.route>20&&o.z-s.route<230&&!s.awards.has('caja-'+i))});
 const api={BARGE,barge,BRIDGES,BARGES,TOWERS,FUEL,CRATES,TOWER,BLAST,gap,place,tower,pick,update,near,boom};
 if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ArcadeDeltaTraffic=api;
})(typeof window!=='undefined'?window:globalThis);
