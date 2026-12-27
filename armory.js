(function(root){
  'use strict';
  // Armería de la tienda: armas y munición a cambio de puntos. Es el único
  // sitio donde se consiguen: por el camino solo hay munición.
  const Arsenal=typeof module!=='undefined'&&module.exports?require('./arsenal.js'):root.ArcadeArsenal;
  const prices={2:600,3:150,4:1200,5:1800,6:2500,7:900,8:1400,9:1600};
  const notes={2:'Golpe lento y contundente. Sin munición.',3:'Fiable y rápida. Tu arma de reserva.',4:'Cinco perdigones en abanico. Letal de cerca.',5:'Fuego automático. Devora la munición.',6:'Explosión en área contra grupos. El impacto directo triplica el daño: pensado para jefes.',7:'Silencioso: no alerta a los enemigos cercanos.',8:'Virotes pesados y precisos. Mucho menos ruidosa que un arma de fuego.',9:'Rebotan y estallan a los 3 s. Cuidado con tus pies.'};
  // Con cuántas misiones completadas (especiales incluidos) llega cada arma: un envío nuevo cada dos.
  const UNLOCK={2:0,3:0,7:0,4:2,5:2,9:4,8:6,6:8};
  const known=()=>typeof module!=='undefined'&&module.exports?Infinity:root.ArcadeCampaign?.missionsDone?.()??Infinity;
  // El premio del Expreso 13 y la llave de oro traen sus armas aunque el envío no haya llegado.
  const early=slot=>!!root.ArcadeGoldenKey?.active?.()||!!root.ArcadeArsenalPrize?.active?.()&&(slot===6||slot===9);
  const open=(slot,done=known())=>done>=(UNLOCK[slot]??0)||early(slot);
  const AMMO_PACKS=5,Secrets=()=>typeof module!=='undefined'&&module.exports?require('./secrets.js'):root.ArcadeSecrets;
  function ammoCost(slot){return slot===3?prices[3]:Math.max(50,Math.round(prices[slot]*.4/50)*50);}
  function offer(inv,slot,done=known()){
    const w=Arsenal.weapons[slot];if(!w||!prices[slot])return null;
    const free=!!root.ArcadeGoldenKey?.active?.(),owned=inv.owned.includes(slot),have=inv.ammo[slot]||0,pack=Secrets()?.ammo(w.ammo)??w.ammo,limit=pack===null?null:pack*AMMO_PACKS;
    const full=owned&&(w.ammo===null||have>=limit);
    const locked=!owned&&!open(slot,done);
    return{slot,locked,need:locked?UNLOCK[slot]-done:0,name:w.name,note:root.ArcadeArsenalPrize?.active?.()&&root.ArcadeArsenalPrize.NOTES[slot]||free&&root.ArcadeGoldenKey.NOTES[slot]||notes[slot],owned,full,kind:owned?'ammo':'weapon',cost:free?0:owned?ammoCost(slot):prices[slot],pack,have,limit,
      stats:{damage:w.impact||w.damage*(w.pellets||1),rate:1/w.rate,reach:w.range?w.range/8:w.speed*(w.life||1.8)/60}};
  }
  function offers(inv,done=known()){return [2,3,4,5,6,7,8,9].map(slot=>offer(inv,slot,done));}
  const wait=n=>'Llega al completar '+n+(n===1?' misión más':' misiones más');
  function buy(profile,inv,slot,done=known()){
    const o=offer(inv,slot,done);if(!o)return{ok:false,message:'Arma desconocida.'};if(o.locked)return{ok:false,message:wait(o.need)+'.'};
    if(o.full)return{ok:false,message:o.pack===null?'Ya tienes '+o.name.toLowerCase()+'.':'No puedes cargar más munición de '+o.name.toLowerCase()+'.'};
    if(profile.wallet<o.cost)return{ok:false,message:'Faltan '+(o.cost-profile.wallet).toLocaleString('es-CO')+' puntos.'};
    profile.wallet-=o.cost;
    if(!o.owned)inv.owned.push(slot);
    if(o.pack!==null)inv.ammo[slot]=Math.min(o.limit,o.have+o.pack);
    return{ok:true,message:(o.owned?'Munición de '+o.name.toLowerCase():o.name)+' en tu equipo. −'+o.cost.toLocaleString('es-CO')+' puntos.'};
  }
  const api={UNLOCK,open,wait,prices,notes,AMMO_PACKS,offer,offers,buy};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ArcadeArmory=api;
})(typeof window!=='undefined'?window:globalThis);
