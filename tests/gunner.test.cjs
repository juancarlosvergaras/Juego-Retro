const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const Road=require('../road-war'),Gunner=require('../gunner'),parts=require('../piloto-tirador'),P=require('../physics'),A=require('../arsenal'),Combat=require('../mission-combat');
const Forms=require('../advanced-forms'),Mouse=require('../mouse-aim');
const dt=1/120,FORMS=['soldier','zombie','robot','hero','tank'];
const ways=Array.from({length:16},(_,i)=>i*Math.PI/8);
function rider(form,slot=3){
 const s=Road.create({distance:1020}),inventory=A.createInventory(),e=Combat.create(inventory);
 if(!inventory.owned.includes(slot))inventory.owned.push(slot);inventory.selected=slot;inventory.ammo[slot]=99;
 const p=Object.assign(P.createPlayer(),{x:430,lane:414,y:414,form,facing:1,grounded:true,onMotorcycle:true});
 Road.skipIntro(s);return{s,p,e};
}
const turn=(a,b)=>Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)));
const aimAt=angle=>({x:430+Math.cos(angle)*300,y:350+Math.sin(angle)*300});
test('en la moto cada disparo nace en la boca del arma y cruza la mira, en todas las direcciones',()=>{
 for(const form of FORMS)for(const angle of ways)for(const jumpPressed of [false,true]){
  const {s,p,e}=rider(form),pointer=aimAt(angle),name=form+' '+angle.toFixed(2);
  Road.update(s,p,e,{pointer,fire:true,jumpPressed},dt);
  if(form==='zombie'){
   const ray=s.effects.find(f=>f.color==='ray'),palm=Road.zombiePalm(s,p);assert.ok(ray,name);
   assert.ok(Math.hypot(ray.x-palm.x,ray.y-palm.y)<1e-9,name);
   assert.ok(turn(Math.atan2(ray.toY-ray.y,ray.toX-ray.x),Math.atan2(pointer.y-palm.y,pointer.x-palm.x))<.03,name);continue;
  }
  const shots=s.bullets.filter(b=>!b.enemy);assert.equal(shots.length,form==='robot'?2:1,name);
  for(const [arm,b] of shots.entries()){
   const from={x:b.x-b.vx*dt,y:b.y-b.vy*dt},mouth=Road.gunMuzzle(s,p,form==='robot'?arm:0),flight=Math.atan2(b.vy,b.vx);
   assert.ok(Math.hypot(from.x-mouth.x,from.y-mouth.y)<4,name+' boca');
   const drawn=Gunner.direction(Road.gunPose(s,p),s.gun);
   assert.ok(turn(flight,Math.atan2(drawn.y,drawn.x))<.02,name+' brazo');
   if(arm===0)assert.ok(turn(flight,Math.atan2(pointer.y-mouth.y,pointer.x-mouth.x))<.03,name+' mira');
  }
 }
});
test('el piloto se vuelve hacia atrás sin parpadear cuando la mira pasa justo por encima',()=>{
 for(const form of FORMS){
  const {s,p,e}=rider(form);let last=false,turns=0;
  for(let i=0;i<60;i++){Road.update(s,p,e,{pointer:{x:p.x+(i%2?5:-5)-14,y:120}},dt);if(s.gun.turned!==last)turns++;last=s.gun.turned;}
  assert.ok(turns<=1,form+' '+turns);
 }
});
test('cada arma sale de su propia boca y el robot dispara una por brazo',()=>{
 for(const slot of [3,4,5,6,7,8,9]){
  const {s,p,e}=rider('soldier',slot);Road.update(s,p,e,{pointer:{x:900,y:350}},dt);
  const reach=Road.gunMuzzle(s,p).x-p.x;assert.ok(reach>24&&reach<70,slot+' '+reach);
 }
 const {s,p,e}=rider('robot');Road.update(s,p,e,{pointer:{x:900,y:350},fire:true},dt);
 const a=Road.gunMuzzle(s,p,0),b=Road.gunMuzzle(s,p,1);assert.ok(Math.hypot(a.x-b.x,a.y-b.y)>5);
});
test('con teclas el arma se guarda tras disparar y con el mouse sigue a la mira',()=>{
 const {s,p,e}=rider('soldier');Road.update(s,p,e,{fire:true},dt);assert.ok(Gunner.raised(s,p));
 for(let i=0;i<Math.ceil(Gunner.HOLD/dt)+2;i++)Road.update(s,p,e,{},dt);
 assert.ok(!Gunner.raised(s,p));Road.update(s,p,e,{pointer:{x:100,y:300}},dt);assert.ok(Gunner.raised(s,p)&&s.gun.turned);
 for(const form of ['wolf','fighter'])assert.ok(!Gunner.has(form));
});
test('a pie el mini tanque levanta el cañón y dispara por su boca, también en el aire',()=>{
 for(const facing of [1,-1])for(const air of [null,.02,.06,.4])for(let i=-3;i<=3;i++){
  const a=i*Math.PI/6.5,aim={x:Math.cos(a)*facing,y:Math.sin(a)};
  const p={x:500,y:400,facing,form:'tank',aim,grounded:air===null,tankAirAge:air||0,vy:air===.4?120:-200},b=Forms.shot(p).bullets[0];
  const mouth=Gunner.cannonMouth(p);assert.ok(Math.hypot(b.x-mouth.x,b.y-mouth.y)<1e-9);
  assert.ok(turn(Math.atan2(b.vy,b.vx),Math.atan2(aim.y,aim.x))<1e-9);
  const long=Gunner.cannonTip(p),base=Gunner.cannonTip(p,a+Math.PI);
  assert.ok(turn(Math.atan2(long.y-base.y,long.x-base.x),a)<1e-9,'el tubo apunta adonde va el disparo');
  assert.ok(b.y<406&&b.y>285,'boca a '+b.y);
 }
});
test('con el mouse el disparo del mini tanque cruza la mira',()=>{
 for(const [x,y] of [[760,250],[700,100],[240,300],[300,120],[800,430]]){
  const p={x:500,y:400,form:'tank',facing:x>500?1:-1,grounded:true,vx:0},{aimVector}=Mouse.apply({},p,{x,y});p.aim=aimVector;
  const m=Gunner.cannonMouth(p);assert.ok(Math.abs((x-m.x)*aimVector.y-(y-m.y)*aimVector.x)<2,x+','+y);
 }
});
test('en la escalera el cañón sale recto por la boca del tanque trepador',()=>{
 const p={x:500,y:400,form:'tank',facing:1,aim:{x:1,y:0},ladder:{x:500,top:100,bottom:600},grounded:false,vy:-50},b=Forms.shot(p).bullets[0];
 assert.ok(Number.isFinite(b.x)&&Number.isFinite(b.y)&&Math.hypot(b.x-500,b.y-400)<110);
});
test('las piezas del piloto caben en su hoja y todos los mundos las cargan',()=>{
 const b=fs.readFileSync('assets/sprites/piloto-tirador.webp');assert.equal(b.toString('latin1',12,16),'VP8L');
 const bits=b.readUInt32LE(21),w=(bits&0x3fff)+1,h=(bits>>>14&0x3fff)+1;
 for(const form of [...FORMS,'leap','sub'])for(const part of ['base','torso','arm','far','blast']){const d=parts[form][part];if(!d)continue;const [x,y,dw,dh]=d.rect;assert.ok(x>=0&&y>=0&&x+dw*(d.frames||1)<=w&&y+dh<=h,form+part);}
 assert.equal(parts.leap.base.roots.length,12);
 for(const file of fs.readdirSync('.').filter(f=>f.endsWith('.html'))){
  const page=fs.readFileSync(file,'utf8'),at=f=>page.indexOf('src="'+f+'"');if(at('advanced-forms.js')<0)continue;
  assert.ok(at('piloto-tirador.js')>0&&at('piloto-tirador.js')<at('gunner.js')&&at('gunner.js')<at('advanced-forms.js'),file);
 }
 assert.match(fs.readFileSync('level-four-game.js','utf8'),/piloto-tirador\.webp/);
});
