(function(root){
  'use strict';
  // El equipo de cada salida: del armario de la base se eligen cuatro cosas como mucho, una por hueco.
  // La tecla de cada arma es la de su hueco: 1 cuerpo a cuerpo, 2 principal, 3 secundaria y 4 granadas.
  const GROUPS=[
    {id:'melee',name:'Cuerpo a cuerpo',slots:[1,2,10]},
    {id:'main',name:'Principal',slots:[5,4,6]},
    {id:'side',name:'Secundaria',slots:[3,7,8]},
    {id:'bomb',name:'Granadas',slots:[9]}
  ];
  const STORE='cap-dollar.loadout.v1',MAX=GROUPS.length;
  const groupOf=slot=>GROUPS.find(g=>g.slots.includes(slot))||null;
  const gun=slot=>slot>=3&&slot<=9;
  /** Elección completa y posible con lo que hay en el armario; `null` es un hueco vacío. */
  function settle(choice,owned){
    const out={};
    for(const g of GROUPS){
      const have=g.slots.filter(s=>owned.includes(s)),want=choice?.[g.id];
      // El cuchillo y la pistola nunca faltan. Lo que se dejó vacío a propósito se respeta.
      out[g.id]=have.includes(want)?want:want===null&&g.id!=='melee'&&g.id!=='side'?null:have[0]??null;
    }
    return out;
  }
  // Sin nada elegido todavía, se conserva el arma que se llevaba en la mano.
  function read(store,owned,held=0){let kept=null;try{kept=JSON.parse(store.getItem(STORE)||'null');}catch{}if(!kept&&groupOf(held))kept={[groupOf(held).id]:held};return settle(kept,owned);}
  function write(store,choice){try{store.setItem(STORE,JSON.stringify(choice));return true;}catch{return false;}}
  const list=choice=>GROUPS.map(g=>choice[g.id]).filter(Boolean);
  /** Lo que sale de la base: solo las armas elegidas, con su munición. */
  function pack(locker,choice){
    const owned=list(settle(choice,locker.owned)),fire=owned.find(s=>gun(s)&&s!==9);
    return{owned,ammo:Object.fromEntries(owned.filter(gun).map(s=>[s,locker.ammo[s]||0])),selected:owned.includes(locker.selected)?locker.selected:fire??owned[0],...(owned.includes(locker.secondary)&&gun(locker.secondary)?{secondary:locker.secondary}:{})};
  }
  /** Cambia un arma del equipo por otra del mismo hueco. Lo que sale vuelve al armario. */
  function swap(inv,slot){
    const g=groupOf(slot);if(!g)return[];const out=inv.owned.filter(s=>s!==slot&&g.slots.includes(s));
    inv.owned=[...inv.owned.filter(s=>!out.includes(s)&&s!==slot),slot];
    for(const s of out){delete inv.ammo[s];if(inv.mag)delete inv.mag[s];}
    if(!inv.owned.includes(inv.selected))inv.selected=slot;if(!inv.owned.includes(inv.secondary))delete inv.secondary;return out;
  }
  /** Orden de la barra: por hueco y, si alguna vez hay más de una por hueco (modo de prueba), una detrás de otra. */
  const order=owned=>GROUPS.flatMap(g=>g.slots.filter(s=>owned.includes(s)));
  const api={GROUPS,STORE,MAX,groupOf,gun,settle,read,write,list,pack,swap,order};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ArcadeLoadout=api;
})(typeof window!=='undefined'?window:globalThis);
