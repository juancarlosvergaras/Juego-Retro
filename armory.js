(function(root){
  'use strict';
  // Armería de la tienda: armas y munición a cambio de puntos. Es el único
  // sitio donde se consiguen: por el camino solo hay munición.
  const Arsenal=typeof module!=='undefined'&&module.exports?require('./arsenal.js'):root.ArcadeArsenal;
  // Precios medidos con lo que paga cada misión la primera vez: unos 5.500 puntos la 1 y entre 10.000 y 15.000 las
  // demás. Con la primera paga da para un arma; las fuertes piden ahorrar. La munición, en cambio, es barata.
  const prices={2:2000,10:3500,5:4000,7:6000,4:8000,9:7000,8:12000,6:18000};
  const ammoPrices={3:100,5:200,7:120,4:180,9:300,8:220,6:450};
  const ORDER=[2,10,3,5,7,4,9,8,6];
  const notes={2:'Golpe lento y contundente. Sin munición.',10:'Pega como el cuchillo, pero su tajo llega mucho más lejos. Sin munición.',3:'Fiable y rápida. Tu arma de reserva.',4:'Cinco perdigones en abanico. Letal de cerca.',5:'Fuego automático. Devora la munición.',6:'Explosión en área contra grupos. El impacto directo triplica el daño: pensado para jefes.',7:'Silencioso: no alerta a los enemigos cercanos.',8:'Virotes pesados y precisos. Mucho menos ruidosa que un arma de fuego.',9:'Rebotan y estallan a los 3 s. Cuidado con tus pies.'};
  // Cuántas misiones completadas (especiales incluidos) hacen falta para que se ponga a la venta cada arma.
  const UNLOCK={2:0,10:0,3:0,5:0,7:1,4:2,9:3,8:5,6:7};
  const known=()=>typeof module!=='undefined'&&module.exports?Infinity:root.ArcadeCampaign?.missionsDone?.()??Infinity;
  // El premio del Expreso 13 y la llave de oro traen sus armas aunque no estén a la venta.
  const early=slot=>!!root.ArcadeGoldenKey?.active?.()||!!root.ArcadeArsenalPrize?.active?.()&&(slot===6||slot===9);
  const open=(slot,done=known())=>done>=(UNLOCK[slot]??0)||early(slot);
  // Un arma nueva trae cargador y medio.
  const FIRST=1.5,AMMO_PACKS=5,Secrets=()=>typeof module!=='undefined'&&module.exports?require('./secrets.js'):root.ArcadeSecrets;
  const ammoCost=slot=>ammoPrices[slot]||0;
  // En plena misión se compra desde el equipo que se lleva: lo demás está en el armario de la base.
  const Loadout=typeof module!=='undefined'&&module.exports?require('./equipo.js'):root.ArcadeLoadout,store=()=>root.ArcadeDeveloperMode?.storage?.(root.localStorage)||root.localStorage;
  function offer(inv,slot,done=known(),kept=null){
    const w=Arsenal.weapons[slot];if(!w||!ORDER.includes(slot))return null;
    const stored=!inv.owned.includes(slot)&&!!kept?.owned.includes(slot);
    const free=!!root.ArcadeGoldenKey?.active?.(),owned=inv.owned.includes(slot),have=(stored?kept:inv).ammo[slot]||0,pack=Secrets()?.ammo(w.ammo)??w.ammo,limit=pack===null?null:pack*AMMO_PACKS;
    const full=owned&&(w.ammo===null||have>=limit);
    const locked=!owned&&!stored&&!open(slot,done),first=pack===null?null:Math.round(pack*FIRST);
    return{slot,locked,need:locked?UNLOCK[slot]-done:0,name:w.name,note:root.ArcadeArsenalPrize?.active?.()&&root.ArcadeArsenalPrize.NOTES[slot]||free&&root.ArcadeGoldenKey.NOTES[slot]||notes[slot],owned,stored,full,kind:stored?'stored':owned?'ammo':'weapon',cost:free||stored?0:owned?ammoCost(slot):prices[slot],pack,first,have,limit,
      stats:{damage:w.impact||w.damage*(w.pellets||1),rate:1/w.rate,reach:w.range?w.range/8:w.speed*(w.life||1.8)/60}};
  }
  function offers(inv,done=known(),field=false){const kept=field?root.ArcadeCampaign?.locker(store()):null;return ORDER.map(slot=>offer(inv,slot,done,kept));}
  const wait=n=>'Se desbloquea al completar '+n+(n===1?' misión más':' misiones más');
  function buy(profile,inv,slot,done=known(),field=false){
    const o=offer(inv,slot,done,field?root.ArcadeCampaign?.locker(store()):null);if(!o)return{ok:false,message:'Arma desconocida.'};if(o.locked)return{ok:false,message:wait(o.need)+'.'};
    if(o.stored){root.ArcadeCampaign.rearm(store(),inv,slot);return{ok:true,message:o.name+' en tu equipo.'};}
    if(o.full)return{ok:false,message:o.pack===null?'Ya tienes '+o.name.toLowerCase()+'.':'No puedes cargar más munición de '+o.name.toLowerCase()+'.'};
    if(profile.wallet<o.cost)return{ok:false,message:'Faltan '+(o.cost-profile.wallet).toLocaleString('es-CO')+' puntos.'};
    profile.wallet-=o.cost;
    if(!o.owned){if(field)root.ArcadeCampaign.rearm(store(),inv,slot);else inv.owned.push(slot);}
    if(o.pack!==null)inv.ammo[slot]=Math.min(o.limit,o.have+(o.owned?o.pack:o.first));
    return{ok:true,message:(o.owned?'Munición de '+o.name.toLowerCase():o.name)+' en tu equipo. −'+o.cost.toLocaleString('es-CO')+' puntos.'};
  }
  const api={UNLOCK,ORDER,ammoPrices,FIRST,open,wait,prices,notes,AMMO_PACKS,offer,offers,buy};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ArcadeArmory=api;
})(typeof window!=='undefined'?window:globalThis);
