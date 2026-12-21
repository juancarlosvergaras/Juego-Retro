const test=require('node:test'),assert=require('node:assert/strict');
const S=require('../pixel-stride'),A=require('../soldier-animation'),P=require('../physics');
const fs=require('node:fs'),vm=require('node:vm');

async function loadedAnimation(){
  const window={ArcadePixelStride:S,Image:class{set src(url){this.onload();}}};
  vm.runInNewContext(fs.readFileSync(require.resolve('../soldier-animation'),'utf8'),{window});
  await window.ArcadeSoldierAnimation.loadBase('soldier');
  return window.ArcadeSoldierAnimation;
}

test('a rope mantle plays once and never reads absent ladder geometry',async()=>{
  const animation=await loadedAnimation(),calls=[];
  const c={save(){},restore(){},translate(){},scale(){},drawImage(image,x,y){calls.push([x/256,y/192]);}};
  const p={...P.createPlayer(),rope:{mantle:{age:0}},ladder:null};
  for(const age of [0,.325,.65,.7]){
    p.rope.mantle.age=age;
    assert.ok(animation.basePose(c,p));
  }
  assert.deepEqual(calls,[[0,6],[6,6],[11,6],[11,6]]);
});

test('the loaded gait keeps both halves of a torso frame attached to the grip in both directions',async()=>{
  const animation=await loadedAnimation(),stats={inventory:{selected:3}};
  for(const facing of [1,-1])for(const speed of [145,220])for(const diagonal of [false,true]){
    const p={...P.createPlayer(),vx:speed*facing,facing,aim:{x:facing,y:diagonal?-1:0}};
    for(let i=0;i<12;i++){
      p.walkCycle=(i+.25)/12;
      const g=animation.gait(p,{},stats);
      assert.equal(g.index,i);
      const raw=A.grip(p,{},stats).y-A.gait(p,{},stats).bob;
      assert.equal(animation.grip(p,{},stats).y,raw+g.bob);
    }
  }
});

test('each leg follows a complete cycle, exchanging support exactly half a stride later',()=>{
  for(const style of ['walk','run','low','fighter','fighterRun','robot','robotRun','shuffle','charge']){
    const poses=new Set();
    for(let i=0;i<12;i++){
      const a=S.leg(style,i,true),b=S.leg(style,i,false),next=S.leg(style,(i+1)%12,true);
      const other=S.leg(style,(i+6)%12,true);
      poses.add(JSON.stringify(a));
      for(const k of ['footX','sole','kneeX','kneeY','boot'])assert.equal(b[k],other[k],style);
      assert.ok(a.sole<=0&&b.sole<=0);
      assert.ok(Math.abs(next.footX-a.footX)<=13,style+' '+i);
      assert.ok(Math.abs(next.sole-a.sole)<=7,style+' '+i);
      if(['walk','low','fighter','robot','shuffle'].includes(style))assert.ok(!a.sole||!b.sole);
    }
    assert.equal(poses.size,12,style);
  }
});

test('heel contact is stationary during support and reverses when backpedalling',()=>{
  for(const [style,speed,distance,frames] of [['walk',145,52,6],['run',220,104,4],['low',65,40,6]]){
    const p={grounded:true,vx:speed,facing:1,crouching:style==='low',walkCycle:0};
    const dt=distance/speed/12;
    for(let i=0;i<frames;i++){
      const foot=S.leg(style,i,true);
      assert.equal(foot.sole,0);
      assert.ok(Math.abs(foot.footX+speed*dt*i-S.leg(style,0,true).footX)<=1);
      A.advanceWalk(p,dt);
    }
    assert.ok(Math.abs(p.walkCycle-frames/12)<1e-8);
    p.facing=-1;
    for(let i=0;i<=frames;i++)A.advanceWalk(p,dt);
    assert.equal(A.pose(p).frame,5);
  }
});

test('free foot and opposite glove climb two rungs while the supporting pair stays fixed',()=>{
  for(const l of [...P.createLadders(),{top:0,bottom:160,rungSpacing:9}]){
    const spacing=l.rungSpacing||(l.bottom-l.top-8)/Math.floor((l.bottom-l.top-8)/13);
    const origin=l.rungSpacing?l.bottom-6:l.top+4;
    let prev;
    for(let k=1;k<=60;k++){
      const y=origin-spacing*k/30,q=S.climbPose(y,l);
      const world={side:q.side};
      for(const key of ['free','planted','holding','reaching'])world[key]=Math.round(y)+q[key];
      if(prev&&q.side===prev.side){
        assert.equal(world.planted,prev.planted);
        assert.equal(world.holding,prev.holding);
      }else if(prev){
        assert.equal(world.planted,prev.free);
        assert.equal(world.holding,prev.reaching);
      }
      prev=world;
    }
  }
});

test('jump tucks, extends and resumes the moving stride after compression',()=>{
  for(const near of [false,true]){
    const clearance=i=>-S.leg('jump',i,near).sole;
    assert.ok(clearance(4)>clearance(0)&&clearance(4)>clearance(11));
  }
  const p={grounded:true,vx:220,landing:.23};
  assert.equal(A.gait(p),null);
  p.landing=.15;
  assert.equal(A.gait(p).row,2);
  p.vx=0;
  assert.equal(A.pose(p).row,4);
});

test('the cached pixel art uses solid integer pixels and never spills past the floor',()=>{
  const sheets=[];
  global.document={createElement(){
    let x=0,y=0;
    const c={save(){},restore(){x=y=0;},translate(dx,dy){x+=dx;y+=dy;},
      fillRect(a,b,w,h){
        assert.ok([a,b,w,h].every(Number.isInteger));
        assert.ok(Math.abs(a)+w<40&&y+b+h<=40&&y+b>=0);
      }};
    const sheet={getContext:()=>c};sheets.push(sheet);return sheet;
  }};
  try{
    for(const style of ['walk','run','low','fighter','fighterRun','robot','robotRun','shuffle','charge','jump']){
      for(let i=0;i<12;i++)S.draw({drawImage(sheet,sx){assert.equal(sx,i*80);}},style,i);
    }
    assert.equal(sheets.length,10);
  }finally{delete global.document;}
});
