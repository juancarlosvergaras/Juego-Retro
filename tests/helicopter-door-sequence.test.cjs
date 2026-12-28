const {test}=require('node:test'),assert=require('node:assert/strict'),X=require('../extraction');
test('door closes immediately after boarding and stays sealed throughout departure',()=>{for(const form of ['soldier','wolf']){const p={x:366,y:-140,anim:0,form},s=X.create(p);X.update(s,p,s.boardAt-.01);assert.equal(s.door,0);X.update(s,p,.26);assert.equal(s.phase,'close');assert.ok(s.door>0);const x=s.x;X.update(s,p,.9);assert.equal(s.door,1);assert.equal(s.phase,'latch');assert.equal(s.x,x);for(let i=0;i<300;i++){X.update(s,p,1/60);assert.equal(s.door,1);}assert.equal(s.phase,'depart');assert.ok(s.x>x);}});
const recorder=()=>{const calls=[],c={calls,clips:[],fills:0,save(){},restore(){},translate(){},scale(){},rotate(){},beginPath(){},clip(){},fillRect(){c.fills++;},rect(...a){c.clips.push(a);},drawImage(...a){calls.push(a);}};return c;};
const {ArcadeHelicopter:H}=require('../helicopter-atlas');
const hull=a=>a[1]===0&&a[2]===0&&a[3]===504,panel=a=>a[2]===0&&a[4]===70;
test('el casco es siempre el mismo: subir a bordo solo añade al pasajero dentro del hueco',()=>{
 const sheet={},art={soldier:{},wolf:{},zombie:{}};X.setSpriteSheet(sheet);
 X.setPassengerSprites(art.soldier,[62,29,83,145],art.wolf,[10,20,100,140]);X.setPassengerSprite('zombie',{image:art.zombie,frame:[10,20,80,100]},68);
 for(const form of ['soldier','wolf','zombie'])for(const t of [0,.31,.77]){
  const state={x:366,y:-465,ground:-140,t,age:t,boardAt:0,form,door:0,boarded:false},empty=recorder();X.draw(empty,state);
  assert.equal(empty.calls.filter(a=>a[0]===art[form]).length,0);
  for(const door of [.01,.35,.7,.99]){
   const c=recorder();X.draw(c,{...state,boarded:true,door});
   assert.deepEqual(c.calls.find(hull),empty.calls.find(hull));assert.equal(c.fills,empty.fills,'sin bloques pintados a mano');
   assert.deepEqual(c.clips,[H.DOOR],'el pasajero solo asoma por la puerta');
   const rider=c.calls.findIndex(a=>a[0]===art[form]),slide=c.calls.findIndex(panel);
   assert.ok(rider>0&&slide>rider,'la puerta corre por delante del pasajero');
   const [,,,w,,x,,shown]=c.calls[slide];assert.equal(w,shown);assert.equal(x,H.DOOR[0]);assert.ok(Math.abs(shown-H.DOOR[2]*door)<1e-9);
  }
  const shut=recorder();X.draw(shut,{...state,boarded:true,door:1});assert.equal(shut.calls.filter(a=>a[0]===art[form]).length,0,'con la puerta cerrada ya no se ve');
 }
});
test('los rotores giran sin saltos ni marcha atrás y el casco no se mueve',()=>{
 const sheet={},main=[],hulls=[];
 for(let i=0;i<120;i++){const c=recorder();H.draw(c,sheet,0,0,1,i/60);hulls.push(c.calls.find(hull));const m=c.calls.find(a=>a[3]===424);main.push((m[2]-216)/64*4+m[1]/424);
  for(const [,x,y,w,h] of c.calls)assert.ok(x>=0&&y>=0&&x+w<=1696&&y+h<=720);}
 assert.ok(hulls.every(a=>JSON.stringify(a.slice(1))===JSON.stringify(hulls[0].slice(1))));
 for(let i=1;i<main.length;i++){const step=(main[i]-main[i-1]+24)%24;assert.ok(step>0&&step<12,'avanza menos de media pala por cuadro: '+step);}
});
test('el rescate llega frenando, no vibra y se va con el morro abajo',()=>{
 const p={x:366,y:-140,anim:0,form:'soldier'},h=X.hover(),xs=[];let s=h;
 for(let i=0;i<60*2.6;i++){X.settleDown(s,1/60);xs.push([s.x,s.y,s.tilt]);}
 for(let i=2;i<xs.length;i++){assert.ok(xs[i][0]>=xs[i-1][0]&&xs[i][0]-xs[i-1][0]<=xs[i-1][0]-xs[i-2][0]+1e-6);assert.ok(xs[i][1]>=xs[i-1][1]-1e-9);assert.ok(xs[i][2]<=1e-9);}
 assert.ok(Math.abs(s.x-s.pickX)<1);s=X.create(p,h);for(let t=0;t<12;t+=1/60)assert.ok(Math.abs(H.sway(t+1/60)-H.sway(t))<.12,'vaivén suave');
 while(s.phase!=='depart')X.update(s,p,1/60);X.update(s,p,1.6);assert.ok(s.tilt>.03);
});
test('ninguna misión vuelve a las hojas de poses sueltas',()=>{
 const fs=require('node:fs'),path=require('node:path'),dir=path.join(__dirname,'..');
 for(const f of fs.readdirSync(dir).filter(f=>f.endsWith('.js')))assert.doesNotMatch(fs.readFileSync(path.join(dir,f),'utf8'),/helicoptero-rescate-v\d|helicoptero-puerta-cerrada|HELICOPTER_FRAMES/,f);
});
