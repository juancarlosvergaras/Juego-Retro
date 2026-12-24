(function(root){
  'use strict';
  // Marcador de los vehículos vistos en perspectiva (hidroplano, avión): usa los mismos paneles
  // que el resto de misiones con los datos del vehículo, y traduce los enemigos del mundo 3D a
  // unidades de pantalla para que los indicadores comunes (combat-hud.js) funcionen igual.
  //   const cabin=ArcadeVehicleHud.create({host});
  //   cabin.update({label:'CASCO',hull:80,max:100,weapon:'Cañones',unit:'Fuego continuo',
  //     gauge:{label:'TURBO',value:.7},aux:{label:'TORPEDO',ready:true,left:0},slots:[…],status:'…'});
  //   cabin.leave();                                   // al bajar del vehículo
  //   scope.read(units,project,width,height)           // unidades de pantalla persistentes
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  // project(n) → {x, y, scale, depth}: píxeles del punto de apoyo, píxeles por unidad y distancia.
  // Lo que queda detrás de la cámara se coloca bajo el borde inferior, en su lado.
  function createScope(){
    const known=new Map();
    return{
      reset(){known.clear();},
      read(units,project,width,height){
        const list=[],seen=new Set();
        for(const n of units){
          seen.add(n.id);let view=known.get(n.id);if(!view||view.source!==n)known.set(n.id,view={source:n,alert:true,awareness:'sight'});
          const at=project(n),size=n.size||{w:6,h:4};
          if(at&&at.depth>2){view.x=at.x;view.y=at.y;view.w=Math.max(16,size.w*at.scale);view.h=Math.max(14,size.h*at.scale);}
          else{view.x=clamp(width/2+(n.side||0)*width*.4,20,width-20);view.y=height+60;view.w=view.h=20;}
          view.hp=n.hp;view.maxHp=n.maxHp;view.type=n.type;view.active=n.active;list.push(view);
        }
        for(const id of known.keys())if(!seen.has(id))known.delete(id);
        return list;
      }
    };
  }
  function create({host}={}){
    const doc=root.document,K=root.ArcadePixelKit,el=id=>doc.getElementById(id),card=doc.querySelector('.game-card');
    const dock=doc.createElement('div');dock.id='vehicle-slots';dock.className='vehicle-slots';dock.hidden=true;dock.setAttribute('role','group');dock.setAttribute('aria-label','Armas del vehículo');
    (doc.querySelector('.weapon-dock')||host)?.append(dock);
    const healthLabel=doc.querySelector('.health-hud .hud-label'),jumpLabel=doc.querySelector('.jump-hud .hud-label');let on=false,slotKey='';
    // Las etiquetas llevan delante su icono: solo cambia el texto.
    function relabel(node,text){if(!node)return;const last=[...node.childNodes].filter(n=>n.nodeType===3).pop();if(last){if(last.nodeValue!==text)last.nodeValue=text;}else node.append(text);}
    const put=(node,text)=>{if(node&&node.textContent!==text)node.textContent=text;};
    function slots(list){
      const key=list.map(s=>s.id+s.name).join('|');
      if(key!==slotKey){
        slotKey=key;dock.replaceChildren();
        for(const s of list){const box=doc.createElement('button');box.type='button';box.dataset.vehicle=s.id;box.onclick=()=>s.onUse?.();
          const number=doc.createElement('b'),name=doc.createElement('span'),state=doc.createElement('small'),bar=doc.createElement('i');number.className='slot-number';number.textContent=s.key;name.className='slot-name';name.textContent=s.name;state.className='slot-ammo';bar.className='slot-bar';
          box.append(number);if(K)box.append(K.icon(s.icon,3));box.append(name,state,bar);dock.append(box);}
      }
      for(const s of list){const box=dock.querySelector('[data-vehicle="'+s.id+'"]');put(box.querySelector('small'),s.status);box.classList.toggle('waiting',s.ratio<1&&!s.active);box.classList.toggle('selected',!!s.active);box.querySelector('i').style.setProperty('--ready',Math.round(clamp(s.ratio,0,1)*100)+'%');}
    }
    function update(v){
      if(!on){on=true;card?.classList.add('in-vehicle');dock.hidden=false;}
      relabel(healthLabel,v.label);relabel(jumpLabel,v.aux.label);
      const hull=Math.ceil(v.hull);put(el('health'),hull+' / '+v.max);const fill=el('health-fill');if(fill){fill.style.width=100*v.hull/v.max+'%';fill.parentElement.setAttribute('aria-valuenow',hull);fill.parentElement.setAttribute('aria-valuemax',v.max);}
      put(el('weapon-name'),v.weapon);put(el('ammo-count'),v.count??'∞');put(el('ammo-unit'),v.unit);
      put(el('fuel-value'),v.gauge.label+' · '+Math.round(v.gauge.value*100)+'%');const meter=el('fuel-meter');if(meter)meter.value=v.gauge.value*100;
      put(el('jumps'),v.aux.text||(v.aux.ready?'LISTO':v.aux.left.toFixed(1).replace('.',',')+' s'));put(el('power-status'),v.status);slots(v.slots);
    }
    function leave(){if(!on)return;on=false;card?.classList.remove('in-vehicle');dock.hidden=true;relabel(healthLabel,'SALUD');relabel(jumpLabel,'SALTOS');}
    return{update,leave,get active(){return on;}};
  }
  const api={create,createScope};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ArcadeVehicleHud=api;
})(typeof window!=='undefined'?window:globalThis);
