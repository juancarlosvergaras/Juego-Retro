'use strict';
// Las pruebas de reglas no dibujan: un cuadro negativo en las llamas dejó la misión 8 sin cargar en
// partida nueva. Aquí se pinta de verdad con un lienzo que solo comprueba los números que recibe.
const test=require('node:test'),assert=require('node:assert/strict');
const gradient={addColorStop(){}};
function canvas(){
 const calls={n:0},c=new Proxy({},{get(t,k){if(k in t)return t[k];if(/^create.*Gradient$/.test(k))return()=>gradient;return(...a)=>{calls.n++;for(const v of a)if(typeof v==='number')assert.ok(Number.isFinite(v),String(k)+' recibe '+v);};},set(t,k,v){t[k]=v;return true;}});
 return{c,calls};
}
test('las llamas aceptan cualquier número de cuadro, también negativo o con decimales',()=>{
 const Cars=require('../wrecked-cars');for(const frame of [-7,-3,-2,-1,-.4,0,1,2.6,50,NaN]){const {c,calls}=canvas();Cars.flame(c,10,10,2,frame);assert.ok(calls.n>20,'cuadro '+frame);}
});
test('la calle de la misión 8 se dibuja desde el instante cero y desde cualquier punto',()=>{
 globalThis.ArcadeWreckedCars=require('../wrecked-cars');globalThis.ArcadeNewYorkWorld=require('../new-york-world');
 const Fx=require('../new-york-fx');globalThis.document={createElement:()=>({getContext:()=>canvas().c})};const W=globalThis.ArcadeNewYorkWorld,sheet={width:400,height:720};
 const fx=Fx.create({rubble:sheet,scaffold:sheet,street:sheet,drone:sheet,truck:sheet,truckGun:sheet});
 for(const floor of [0,1,2]){const s=W.create({floor,started:floor>0});for(const time of [0,.01,.2,3])for(let camera=0;camera<W.widths[floor]-900;camera+=430)fx.war(canvas().c,s,camera,time);}
});
