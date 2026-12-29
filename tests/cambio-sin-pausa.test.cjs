const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const Z=require('../zombie-form'),P=require('../physics'),L=require('../level-two'),C=require('../cemetery-events');
Object.assign(P.WORLD,L.WORLD);
const read=f=>fs.readFileSync(f,'utf8');
test('cambiar de forma no detiene nada: se sigue corriendo y saltando, y solo espera el ataque',()=>{
 const floor=[{id:0,x:0,y:620,w:3000,kind:'ground',thickness:20}],p=Object.assign(P.createPlayer(),{x:300,y:620,ground:floor[0],vx:200,wolfUnlocked:true}),e={inventory:{owned:[1,3],selected:3,ammo:{3:9}},won:true};
 assert.ok(Z.change(e,p,'wolf'));assert.ok(p.vx>150,'no frena en seco');const input={right:true,run:true,fire:true,kick:true,jumpPressed:false,up:true},from=p.x;let time=0;
 while(p.transform>0&&time<2){const sent=Z.steer(p,input);assert.ok(sent.right&&!sent.fire&&!sent.kick&&!sent.up);P.step(p,sent,1/120,floor,{ladders:[],anchors:[]});p.transform=Math.max(0,p.transform-1/120);Z.tick(p,1/120);time+=1/120;}
 assert.ok(time>.5&&time<.9,'dura '+time.toFixed(2));assert.ok(p.x-from>110,'avanza '+(p.x-from));assert.equal(Z.steer(p,input),input);
 for(const n of ['two','three','four','five','six','seven','eight','nine']){const code=read('level-'+n+'-game.js');assert.doesNotMatch(code,/if\(player\.transform>0\)\{queue\.clear/,n);assert.doesNotMatch(code,/transform>0\?\{\}:input/,n);assert.match(code,/ZombieForm\.steer\(/,n);assert.doesNotMatch(code,/function locked\(\)\{[^}]*transform/,n);}
});
test('la reja de La Fosa no se salta ni con el lobo y todas las mejoras',()=>{
 const gates=C.create().gates,plats=[{id:0,x:11000,y:620,w:1400,kind:'ground',thickness:20},...gates],g=gates[1];
 for(const maxJumps of [2,7]){const p=Object.assign(P.createPlayer(),{form:'wolf',x:g.x-60,y:620,ground:plats[0],maxJumps,speedBonus:1.4});let top=620;
  for(let i=0;i<120*6;i++){P.step(p,{right:true,run:true,jumpPressed:i%24===0,jumpHeld:true},1/120,plats,{ladders:[],anchors:[]});top=Math.min(top,p.y);assert.ok(p.x<g.x+2,'pasó a '+p.x+' con '+maxJumps);}
  assert.ok(top<470,'y mira que salta: '+top);}
});
test('los puestos del mausoleo se suben de un salto y se cruzan sin escalar torres',()=>{
 const plats=L.geometry(true).platforms;
 for(const s of L.scaffolds())for(const dir of [1,-1]){const p=Object.assign(P.createPlayer(),{x:dir>0?s.x-70:s.x+s.w+70,y:620,ground:plats[0]});let jumps=0;
  for(let i=0;i<120*5&&(dir>0?p.x<s.x+s.w+40:p.x>s.x-40);i++){const wall=p.grounded&&p.y>600&&Math.abs(p.x-(dir>0?s.x:s.x+s.w))<34;if(wall)jumps++;P.step(p,{right:dir>0,left:dir<0,jumpPressed:wall,jumpHeld:true},1/120,plats,{ladders:[],anchors:[]});}
  assert.ok(dir>0?p.x>=s.x+s.w+40:p.x<=s.x-40,'cruza '+s.id+' hacia '+dir+': '+p.x);assert.ok(jumps<=2,'sin esfuerzo: '+jumps);}
});
test('el salto se dibuja entero y la telaraña se ve en todas las misiones',()=>{
 assert.doesNotMatch(read('soldier-animation.js'),/style:'jump'/);
 for(const f of ['mission-kit.js','new-york-renderer.js']){const code=read(f),rope=code.indexOf('ArcadeWebLauncher?.hang('),body=code.indexOf('ArcadeSoldierAnimation.basePose(');assert.ok(rope>0&&rope<body,f);}
});
