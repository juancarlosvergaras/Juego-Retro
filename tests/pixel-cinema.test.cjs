const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const cinema=require('../pixel-cinema'),fx=require('../mission-one-fx');
const read=file=>fs.readFileSync(path.join(__dirname,'..',file),'utf8');

test('all campaign and special pages load the pixel renderer before the story',()=>{
  for(const name of ['index','level-two','level-three','level-four','level-five','level-six',
    'level-seven','level-eight','level-nine','level-ten','fuga','quimera','tren','puerto']){
    const html=read(name+'.html');
    const at=html.indexOf('src="pixel-cinema.js"');
    assert.ok(at>=0&&at<html.indexOf('src="story-illustrations.js"'),name);
  }
});

test('a saved ending cannot replay an entrance over the hero, even with partial progress',()=>{
  for(const [level,duration] of [['road-war',5],['sea-war',5],['mall-world',5.6],['space-world',6.2],['new-york-world',6.2]]){
    const world=require('../'+level);
    assert.equal(world.create().intro,0);
    for(const saved of [{ending:true},{complete:true}]){
      const s=world.create(saved);
      assert.ok(s.ending>=0,level);
      assert.ok(s.intro>=duration,level);
    }
  }
});

test('fixed palette preserves alpha and a repeat shot renders identically',()=>{
  const source=new Uint8ClampedArray(4096*4);
  for(let i=0;i<4096;i++)source.set([(i&15)*17,((i>>4)&15)*17,(i>>8)*17,i%256],i*4);
  const frame=source.slice(),other=source.slice(),colors=new Set();
  cinema.colorize(frame,256);cinema.colorize(other,256);
  assert.deepEqual(frame,other);
  for(let i=0;i<frame.length;i+=4){
    assert.equal(frame[i+3],source[i+3]);
    colors.add(frame.slice(i,i+3).join(','));
  }
  assert.ok(colors.size>24&&colors.size<=160);
});

test('walking, beam and dive land at the actual spawn without mutating the hero',()=>{
  const p=Object.freeze({form:'soldier',x:142,y:472,shield:8,anim:2,cloak:1,respawnProtection:2});
  const {actor}=cinema;
  for(const [entry,duration] of [['walk',4],['beam',4],['dive',5]]){
    const sample=t=>actor(p,{intro:t,ending:-1,camera:{x:0}},entry);
    let prev=sample(0);
    assert.ok(prev.x<p.x||prev.y<p.y);
    for(let i=1;i<=duration*60;i++){
      const a=sample(i/60);
      // Peak beam speed is 1.5 * 536 / 2.5 px/s, rounded to whole pixels.
      assert.ok(Math.hypot(a.x-prev.x,a.y-prev.y)<=6,entry+' '+i);
      assert.equal(a.shield,8);
      if(i<duration*60)assert.equal(a.cloak,0);
      prev=a;
    }
    assert.equal(prev,p);
  }
});

test('no stray character, muzzle or power lights while arriving or boarding',()=>{
  const state={player:{x:13,y:90,facing:1},encounter:{flash:.2},time:0,lamps:[{x:99,y:15}],powers:{}};
  const window={ArcadePowerFx:{lights:()=>[{x:22,y:80}]}};
  vm.runInNewContext(read('mission-one-fx.js'),{window});
  const collect=window.ArcadeMissionOneFx.collect;
  assert.equal(collect(state).length,4);
  assert.equal(collect({...state,arrival:{active:true}}).length,1);
  assert.equal(collect({...state,departing:true}).length,1);
  const lights=fx.collect({...state,encounter:{flash:.2,extraction:{boarded:true,x:87,y:33}}});
  assert.deepEqual(lights.map(l=>l.x),[99,87]);
});

test('the passenger stays on the cabin sill as the helicopter rises and tilts',()=>{
  const window={};
  for(const file of ['helicopter-atlas.js','mission-two-outro.js'])vm.runInNewContext(read(file),{window});
  const O=window.ArcadeMissionTwoOutro;
  const stack=[];let x=0,y=0,angle=0;
  const c={save(){stack.push([x,y,angle]);},restore(){[x,y,angle]=stack.pop();},
    translate(dx,dy){x+=dx;y+=dy;},rotate(a){angle+=a;},scale(){},drawImage(){},
    beginPath(){},rect(){},clip(){},fillRect(){}};
  for(let age=3;age<=7.8;age+=1/60){
    const s=O.script(age,17500);let drawn=0;
    O.draw(c,age,17500,{},age,()=>{
      drawn++;
      assert.equal(x,Math.round(s.cabin.x));assert.equal(y,Math.round(s.cabin.y));
      assert.equal(angle,s.heli.tilt);
    });
    assert.equal(drawn,Number(s.player.hidden));
    assert.equal(stack.length,0);
  }
  const boarding=O.script(O.BOARD,17500);
  assert.equal(boarding.player.x,boarding.cabin.x);
  assert.ok(Math.abs(boarding.player.y-boarding.cabin.y)<.01);
});
