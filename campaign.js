(function(root){
  'use strict';const Dano=()=>typeof module!=='undefined'&&module.exports?require('./dano.js'):root.ArcadeDamage;
  const Loadout=typeof module!=='undefined'&&module.exports?require('./equipo.js'):root.ArcadeLoadout,Weapons=()=>(typeof module!=='undefined'&&module.exports?require('./arsenal.js'):root.ArcadeArsenal)?.weapons;
  const key='cap-dollar.campaign.v1';
  const firstKey='cap-dollar.mission-one-loadout.v1';
  const number=(n,f=0)=>Number.isFinite(n)?Math.max(0,n):f;
  function read(store){try{const s=JSON.parse(store.getItem(key)||'null');return s&&s.version===1?s:null;}catch{return null;}}
  function write(store,data){if(data?.inventory)stow(store,data.inventory);try{store.setItem(key,JSON.stringify({version:1,...data}));return true;}catch{return false;}}
  // El armario de la base: las armas y la munición del perfil, las mismas dentro y fuera de las misiones.
  const lockerKey='cap-dollar.armory.v1';
  // Lo que se lleva encima actualiza el armario; lo que se quedó en la base sigue donde estaba.
  function stow(store,inv){
    try{
      const now=inventory(inv);let kept=null;try{kept=JSON.parse(store.getItem(lockerKey)||'null');}catch{}
      const old=Array.isArray(kept?.owned)?inventory(kept):null;
      if(old)for(const n of old.owned)if(!now.owned.includes(n)){now.owned.push(n);if(old.ammo[n]!==undefined)now.ammo[n]=old.ammo[n];}
      store.setItem(lockerKey,JSON.stringify(now));return true;
    }catch{return false;}
  }
  function locker(store){
    let kept=null;try{kept=JSON.parse(store.getItem(lockerKey)||'null');}catch{}
    if(!kept){const now=read(store)?.inventory,one=first(store)?.inventory,both=[now,one].filter(i=>Array.isArray(i?.owned));
      kept=both.length?{...both[0],owned:both.flatMap(i=>i.owned),ammo:Object.assign({},...both.slice().reverse().map(i=>i.ammo))}:null;}
    const inv=inventory(kept);for(const n of [1,3])if(!inv.owned.includes(n))inv.owned.push(n);
    // Nadie sale de la base con la pistola vacía.
    inv.ammo[3]=Math.max(60,inv.ammo[3]||0);
    // La llave de oro abre la armería entera.
    const W=Weapons();if(W&&root.ArcadeProgression?.load?.(store)?.goldenKey)for(let n=1;n<W.length;n++)if(!inv.owned.includes(n)){inv.owned.push(n);if(W[n].ammo!==null)inv.ammo[n]=W[n].ammo*2;}
    return inv;
  }
  const missionsDone=(store=root.ArcadeDeveloperMode?.storage(root.localStorage)||root.localStorage)=>{
    const p=root.ArcadeProgression?.load(store);return completedMissions(store).length+specialsDone(store).length;};
  const missionKeys=['one','two','three','four','five','six','seven','eight','nine','ten'];
  // Los especiales son desvíos opcionales y nunca abren una misión principal.
  const previous={m1:[],m2:[1],m3:[2],m4:[2],m5:[3,4],m6:[5],m7:[5],m8:[6,7],m9:[8],m10:[9],fuga:[4],quimera:[5],tren:[8],puerto:[]};
  // Puerto Cobalto cierra el juego: pide las diez misiones y los premios de los otros tres especiales.
  const everything=(completed,specials)=>missionKeys.every((_,i)=>completed.includes(i+1))&&['quimera','fuga','tren'].every(id=>specials.includes(id));
  function available(id,current,completed,fighterUnlocked,developer=false,all=false){
    if(developer)return true;
    if(id==='quimera')return !!fighterUnlocked;
    if(id==='fuga')return completed.includes(4);
    if(id==='tren')return !!fighterUnlocked&&completed.includes(8);
    if(id==='puerto')return !!all;
    const level=Number(id.slice(1));
    return level===1||level===current||completed.includes(level)||!!previous[id]?.some(n=>completed.includes(n));
  }
  function profileAccess(store){
    const profile=root.ArcadeProgression?.load(store),completed=completedMissions(store);
    return {current:read(store)?.level||1,completed,fighter:!!profile?.fighterUnlocked,specials:specialsDone(store),all:everything(completed,specialsDone(store)),
      developer:!!root.ArcadeDeveloperMode?.active?.()||!!root.ArcadeEvaluation?.active};
  }
  function guardEntry(id){
    if(!root.document)return true;
    const store=root.ArcadeDeveloperMode?.storage(root.localStorage)||root.localStorage;
    const {current,completed,fighter,developer,all}=profileAccess(store);
    if(available(id,current,completed,fighter,developer,all)){
      const level=Number(id.slice(1));
      if(root.ArcadeEvaluation?.active&&!root.ArcadeDeveloperMode?.active?.())root.ArcadeEvaluation.equip(store,id);
      if(developer||!level||completed.includes(level)||!root.ArcadeShopUI?.prepareMission)return true;
      // Respetar puntos de control creados antes de introducir los requisitos.
      const entry=new URLSearchParams(root.location.search).get('entry');
      if(entry!=='select'&&entry!=='campaign'){
        try{if(JSON.parse(store.getItem('cap-dollar.mission-'+missionKeys[level-1]+'.v1')))return true;}catch{}
      }
      return root.ArcadeShopUI.prepareMission(store,level);
    }
    root.location.replace('base.html#'+id);
    return false;
  }
  const completionKey=level=>'cap-dollar.completed.v1:'+level;
  function markCompleted(store,level){
    try{store.setItem(completionKey(level),'1');}catch{}
  }
  // Los especiales se dan por hechos cuando se terminan. El modo desarrollador regala sus premios, y eso no los completa.
  // Las partidas de antes de guardar esta marca se reconocen una sola vez por el premio que ya tenían.
  const SPECIALS=['quimera','fuga','tren','puerto'],sortedKey='cap-dollar.specials-sorted.v1';
  function specialsDone(store){
    const marked=id=>store?.getItem(completionKey(id))==='1';
    try{
      if(store&&!store.getItem(sortedKey)&&!root.ArcadeDeveloperMode?.active?.()){
        const p=root.ArcadeProgression?.load(store),won={quimera:p?.heroUnlocked,fuga:p?.trophies?.includes('cloak'),tren:p?.arsenalUnlocked,puerto:p?.goldenKey};
        for(const id of SPECIALS)if(won[id])markCompleted(store,id);store.setItem(sortedKey,'1');
      }
      return SPECIALS.filter(marked);
    }catch{return[];}
  }
  function completedMissions(store){
    return missionKeys.flatMap((name,index)=>{
      const level=index+1;
      try{
        if(store.getItem(completionKey(level))==='1')return [level];
        const s=JSON.parse(store.getItem('cap-dollar.mission-'+name+'.v1')||'null');
        // Earlier versions saved the last objective within each mission.
        const cleared=[s?.finalWon&&s.challenges?.done!==false,s?.king?.defeated&&!s.inside,s?.ending,s?.road?.complete,
          s?.sea?.complete,s?.mall?.complete,s?.space?.complete,s?.newYork?.complete,s?.horizon?.phase==='won',s?.horizon?.phase==='won'];
        if(cleared[index]){markCompleted(store,level);return [level];}
      }catch{}
      return [];
    });
  }
  function snapshot(player,encounter,score,powers){return{form:player.form||'soldier',formCooldown:number(player.formCooldown),zombieUnlocked:!!player.zombieUnlocked,robotUnlocked:!!player.robotUnlocked,tankUnlocked:!!player.tankUnlocked,fighterUnlocked:!!player.fighterUnlocked,score:number(score.total),life:number(encounter.hp,Dano().LIFE),fuel:number(player.fuel),shield:number(player.shield),inventory:encounter.inventory,cooldowns:{...powers?.cooldowns}};}
  function remember(store,player,encounter,score,powers){stow(store,encounter.inventory);try{store.setItem(firstKey,JSON.stringify({version:1,...snapshot(player,encounter,score,powers)}));return true;}catch{return false;}}
  function first(store){try{const s=JSON.parse(store.getItem(firstKey)||'null');return s?.version===1?s:null;}catch{return null;}}
  function transfer(store,player,encounter,score,powers){remember(store,player,encounter,score,powers);return write(store,{level:2,arrival:true,...snapshot(player,encounter,score,powers)});}
  function inventory(source){
    if(!source||!Array.isArray(source.owned))return{selected:3,owned:[1,3],ammo:{3:60}};
    const owned=[...new Set(source.owned.filter(n=>Number.isInteger(n)&&n>=1&&n<=10))];if(!owned.length)owned.push(1);
    return{owned,...(owned.includes(source.secondary)&&source.secondary>=3&&source.secondary<10?{secondary:source.secondary}:{}),selected:owned.includes(source.selected)?source.selected:owned[0],ammo:Object.fromEntries(owned.filter(n=>n>2&&n<10).map(n=>[n,Math.floor(number(source.ammo?.[n]))])),...(source.mag&&typeof source.mag==='object'?{mag:Object.fromEntries(owned.filter(n=>Number.isInteger(source.mag[n])&&source.mag[n]>=0).map(n=>[n,source.mag[n]]))}:{})};
  }
  function loadout(store,entry,saved={}){const current=read(store),original=first(store);const base=entry==='campaign'?current||original||{}:entry==='select'?original||current||{}:{...original,...current,...saved};
    // Al reanudar se conserva la munición de la partida y se suma lo comprado mientras tanto en la base.
    const kept=locker(store);let bought=null;try{bought=inventory(JSON.parse(store.getItem(lockerKey)));}catch{}if(entry!=='campaign'&&entry!=='select'&&Array.isArray(saved?.inventory?.owned)){const inv=inventory(saved.inventory);
      for(const n of store.getItem(lockerKey)?bought?.owned||[]:[]){if(!inv.owned.includes(n))inv.owned.push(n);if(n>2&&n<10)inv.ammo[n]=Math.max(inv.ammo[n]||0,bought.ammo[n]||0);}return{...base,inventory:Loadout.pack(inv,Loadout.read(store,inv.owned,inv.selected))};}
    return{...base,inventory:Loadout.pack(kept,Loadout.read(store,kept.owned,kept.selected))};}
  // Cambio de arma sin volver a la base: la que se deja vuelve al armario con su munición.
  function rearm(store,inv,slot){
    stow(store,inv);const kept=locker(store);Loadout.swap(inv,slot);if(Loadout.gun(slot))inv.ammo[slot]=Math.max(inv.ammo[slot]||0,kept.ammo[slot]||0);
    const choice=Loadout.read(store,[...new Set([...kept.owned,slot])]);choice[Loadout.groupOf(slot).id]=slot;Loadout.write(store,choice);return inv;
  }
  // Entre misión y misión se pasa por la base a elegir equipo (base-game.js, «salida»).
  const next=level=>'base.html?salida=m'+level;
  const routePages={3:'level-three.html',4:'level-four.html',5:'level-five.html',6:'level-six.html',7:'level-seven.html',8:'level-eight.html',9:'level-nine.html',10:'level-ten.html'};
  function enterRoute(level,store,player,encounter,score,powers){
    write(store,{level,arrival:true,...snapshot(player,encounter,score,powers)});
    return next(level);
  }
  function transferThree(store,p,e,score,powers){return write(store,{level:3,arrival:true,...snapshot(p,e,score,powers)});}
  function transferFour(store,p,e,score,powers){return write(store,{level:4,arrival:true,...snapshot(p,e,score,powers)});}
  function transferFive(store,p,e,score,powers){return write(store,{level:5,arrival:true,...snapshot(p,e,score,powers)});}
  function transferSix(store,p,e,score,powers){return write(store,{level:6,arrival:true,...snapshot(p,e,score,powers)});}
  function transferSeven(store,p,e,score,powers){return write(store,{level:7,arrival:true,...snapshot(p,e,score,powers)});}
  function transferEight(store,p,e,score,powers){return write(store,{level:8,arrival:true,...snapshot(p,e,score,powers)});}
  const api={specialsDone,next,locker,stow,rearm,missionsDone,previous,everything,available,profileAccess,guardEntry,completedMissions,markCompleted,enterRoute,transferEight,transferSeven,transferSix,snapshot,read,write,transferFive,transferFour,transferThree,transfer,remember,first,inventory,loadout};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ArcadeCampaign=api;
})(typeof window!=='undefined'?window:globalThis);
