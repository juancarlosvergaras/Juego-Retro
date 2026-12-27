(function(root){
  'use strict';
  // Tabla única de balance del juego. Todas las misiones leen de aquí, así que un
  // ajuste vale para las diez. Las reglas piden cada valor con su propio respaldo:
  //   tune('player.jump',430)
  // Sin esta tabla, o con la herramienta apagada, el juego usa el valor original.
  //
  // Para convertir un ajuste probado en el valor oficial de todos los jugadores:
  // panel «Balance» → Copiar ajuste, y pegar aquí el objeto resultante.
  const OFFICIAL={};

  const KEY='cap-dollar.balance.v1',VERSION=1;
  const groups=[
    ['player','Cazador','heart'],['weapons','Armas','bullet'],['enemies','Enemigos','skull'],
    ['bosses','Jefes','alert'],['vehicles','Vehículos','wheel'],['game','Partida','clock'],['hud','Indicadores','headshot']
  ].map(([id,label,icon])=>({id,label,icon}));
  const table=[
    // id, etiqueta, original, mínimo, máximo, paso, unidad
    ['player.life','Vida inicial',100,10,500,5,'puntos'],
    ['player.walk','Velocidad al caminar',145,60,320,5,'px/s'],
    ['player.run','Velocidad al correr',220,100,460,5,'px/s'],
    ['player.crouch','Velocidad agachado',65,20,160,5,'px/s'],
    ['player.accel','Aceleración en el suelo',1700,400,4000,100,'px/s²'],
    ['player.air','Control en el aire',950,200,3000,50,'px/s²'],
    ['player.jump','Impulso del salto',430,250,700,10,'px/s'],
    ['player.airJump','Impulso del segundo salto',350,200,700,10,'px/s'],
    ['player.gravity','Gravedad',1050,500,1800,25,'px/s²'],
    ['player.coyote','Margen para saltar tarde',.1,0,.3,.01,'s'],
    ['player.buffer','Margen para saltar antes',.13,0,.3,.01,'s'],
    ['player.slide','Impulso al deslizarse',330,150,600,10,'px/s'],
    ['player.climb','Velocidad en escaleras',95,40,260,5,'px/s'],
    ['player.jet','Velocidad del jetpack',160,80,360,10,'px/s'],
    ['player.burn','Consumo del jetpack',1,0,3,.05,'×'],
    ['player.grace','Protección tras un golpe',1,0,3,.05,'×'],
    ['weapons.damage','Daño de todas las armas',1,.1,5,.05,'×'],
    ['weapons.rate','Cadencia de todas las armas',1,.25,4,.05,'×'],
    ['enemies.health','Resistencia',1,.2,5,.05,'×'],
    ['enemies.damage','Daño que causan',1,0,5,.1,'×'],
    ['enemies.speed','Velocidad',1,.3,2.5,.05,'×'],
    ['enemies.sight','Alcance de la vista',1,.3,2,.05,'×'],
    ['enemies.reload','Tiempo entre disparos',1,.3,3,.05,'×'],
    ['enemies.bullet','Velocidad de sus balas',1,.4,2.5,.05,'×'],
    ['bosses.health','Resistencia',1,.2,5,.05,'×'],
    ['bosses.speed','Velocidad de persecución',1,.3,2.5,.05,'×'],
    ['bosses.reload','Tiempo entre ataques a distancia',1,.3,3,.05,'×'],
    ['vehicles.speed','Velocidad',1,.4,2,.05,'×'],
    ['vehicles.steer','Maniobra',1,.4,2.5,.05,'×'],
    ['vehicles.armor','Resistencia del casco',1,.2,5,.05,'×'],
    ['vehicles.damage','Daño de cañones y torpedos',1,.1,5,.05,'×'],
    ['vehicles.rate','Cadencia de los cañones',1,.25,4,.05,'×'],
    ['vehicles.torpedo','Recarga del torpedo',1,.2,3,.05,'×'],
    ['vehicles.turbo','Recarga del turbo',1,0,5,.1,'×'],
    ['game.speed','Velocidad del juego',1,.25,1.5,.05,'×'],
    ['game.points','Puntos ganados',1,0,5,.1,'×'],
    ['hud.scale','Tamaño de los paneles',1,.7,1.4,.05,'×'],
    ['hud.sight','Retícula',1,0,1,1,'sí/no'],
    ['hud.hits','Marca de impacto',1,0,1,1,'sí/no'],
    ['hud.impact','Fuerza de los impactos (chispas, pausa y temblor)',1,0,2,.1,'×'],
    ['hud.damage','Números de daño',1,0,1,1,'sí/no'],
    ['hud.direction','Dirección del golpe recibido',1,0,1,1,'sí/no'],
    ['hud.danger','Aviso de vida baja',1,0,1,1,'sí/no'],
    ['hud.ammo','Aviso de munición baja',1,0,1,1,'sí/no'],
    ['hud.arrows','Flechas de enemigos fuera de cuadro',1,0,1,1,'sí/no'],
    ['hud.feed','Bajas y rachas',1,0,1,1,'sí/no'],
    ['hud.progress','Progreso y objetivo de la misión',1,0,1,1,'sí/no']
  ];
  function entry([id,label,base,min,max,step,unit]){return{id,group:id.split('.')[0],label,base,min,max,step,unit,toggle:unit==='sí/no'};}

  function create(storage){
    const items=new Map(table.map(row=>[row[0],entry(row)])),listeners=new Set();
    let values={},enabled=false,frozen=false,cache=Object.create(null);
    const valid=(item,value)=>{
      if(typeof value!=='number'||!Number.isFinite(value))return null;
      const stepped=item.min+Math.round((Math.max(item.min,Math.min(item.max,value))-item.min)/item.step)*item.step;
      return Number(Math.max(item.min,Math.min(item.max,stepped)).toFixed(4));
    };
    const standard=item=>{const official=valid(item,OFFICIAL[item.id]);return official??item.base;};
    // Valores desconocidos (de otra versión) se conservan, pero solo se aplican los de la tabla.
    function load(){
      try{const saved=JSON.parse(storage?.getItem(KEY)||'null');if(saved?.version===VERSION){enabled=!!saved.enabled;values=saved.values&&typeof saved.values==='object'&&!Array.isArray(saved.values)?{...saved.values}:{};}}
      catch{values={};enabled=false;}
      cache=Object.create(null);
    }
    function save(){try{storage?.setItem(KEY,JSON.stringify({version:VERSION,enabled,values}));return true;}catch{return false;}}
    function changed(id=null){cache=Object.create(null);save();for(const listener of [...listeners])listener(id);}
    function get(id){
      if(id in cache)return cache[id];
      const item=items.get(id);if(!item)return undefined;
      const own=enabled?valid(item,values[id]):null;
      return cache[id]=own??standard(item);
    }
    const api={
      groups,get items(){return[...items.values()];},item:id=>items.get(id),get,
      // Valor de la regla: el de la tabla o, si no existe esa entrada, el del código.
      tune:(id,fallback)=>get(id)??fallback,
      standard:id=>items.has(id)?standard(items.get(id)):undefined,
      // Lo que marca el control aunque la herramienta esté apagada.
      stored(id){const item=items.get(id);return item?valid(item,values[id])??standard(item):undefined;},
      set(id,value){const item=items.get(id),next=item?valid(item,Number(value)):null;if(next===null)return false;if(next===standard(item))delete values[id];else values[id]=next;changed(id);return true;},
      get enabled(){return enabled;},setEnabled(on){if(enabled===!!on)return;enabled=!!on;changed();},
      reset(group){for(const item of items.values())if(!group||item.group===group||item.id===group)delete values[item.id];changed();},
      get changes(){const out={};for(const item of items.values()){const own=valid(item,values[item.id]);if(own!==null&&own!==standard(item))out[item.id]=own;}return out;},
      // Cuántos ajustes están cambiando la partida ahora mismo (los de la interfaz no cuentan).
      get active(){return enabled?Object.keys(this.changes).filter(id=>!id.startsWith('hud.')).length:0;},
      export(){return JSON.stringify(this.changes,null,2);},
      import(text){
        let data;try{data=typeof text==='string'?JSON.parse(text):text;}catch{return{ok:false,message:'El texto no es un ajuste válido.'};}
        if(data?.values&&typeof data.values==='object')data=data.values;
        if(!data||typeof data!=='object'||Array.isArray(data))return{ok:false,message:'El texto no es un ajuste válido.'};
        const next={};let skipped=0;
        for(const [id,value] of Object.entries(data)){const item=items.get(id),clean=item?valid(item,value):null;if(clean===null)skipped++;else if(clean!==standard(item))next[id]=clean;}
        if(!Object.keys(next).length&&skipped)return{ok:false,message:'Ese ajuste no contiene ningún valor reconocido.'};
        values=next;enabled=true;changed();
        return{ok:true,count:Object.keys(next).length,skipped,message:Object.keys(next).length+' valores aplicados'+(skipped?' · '+skipped+' no reconocidos':'')+'.'};
      },
      // Ritmo de la simulación: cada misión multiplica por él el tiempo de cada cuadro.
      pace:()=>frozen?0:get('game.speed'),freeze(on){frozen=!!on;},get frozen(){return frozen;},
      subscribe(listener){listeners.add(listener);return()=>listeners.delete(listener);},
      // Una entrada nueva (las armas se registran solas a partir de su tabla).
      add(row){const item=entry(row);if(!items.has(item.id)){items.set(item.id,item);cache=Object.create(null);}return items.get(item.id);},
      reload(){load();changed();}
    };
    load();return api;
  }
  // Daño, cadencia, velocidad y cargador de cada arma, a partir de la tabla del
  // arsenal. El arsenal se modifica en el sitio: todas las formas, jefes y misiones
  // que lo consultan ven el ajuste.
  function linkWeapons(balance,weapons){
    const fields=[['damage','daño',.5,.5],['rate','espera entre ataques',.02,.01],['speed','velocidad del proyectil',100,10],['ammo','munición al recogerla',1,1]];
    const original=weapons.map(w=>w?{...w}:null);
    weapons.forEach((w,slot)=>{if(!w)return;for(const [field,label,min,step] of fields){if(!Number.isFinite(w[field]))continue;
      const max=field==='rate'?3:field==='speed'?1500:field==='ammo'?500:Math.max(20,w[field]*4);
      balance.add(['weapons.'+slot+'.'+field,w.name+' · '+label,w[field],min,max,step,field==='rate'?'s':field==='speed'?'px/s':'']);}});
    function refresh(){weapons.forEach((w,slot)=>{if(!w)return;for(const [field] of fields){const base=original[slot][field];if(!Number.isFinite(base))continue;
      let value=balance.get('weapons.'+slot+'.'+field);
      if(field==='damage')value*=balance.get('weapons.damage');if(field==='rate')value/=balance.get('weapons.rate');
      // El misil reparte su daño entre impacto y onda: conserva la proporción original.
      if(field==='damage'&&Number.isFinite(original[slot].impact))w.impact=original[slot].impact*value/base;
      w[field]=value;}});}
    refresh();return balance.subscribe(refresh);
  }
  if(typeof module!=='undefined'&&module.exports){module.exports={KEY,groups,table,create,linkWeapons,OFFICIAL};return;}
  let storage=null;try{storage=root.localStorage;}catch{}
  const balance=create(storage);
  root.ArcadeBalance=Object.assign(balance,{KEY,linkWeapons:weapons=>linkWeapons(balance,weapons)});
})(typeof window!=='undefined'?window:globalThis);
