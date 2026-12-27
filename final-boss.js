(function(root){
  'use strict';const Dano=typeof module!=='undefined'&&module.exports?require('./dano.js'):root.ArcadeDamage;
  // Ajustes de balance (balance.js): sin esa tabla se usa el valor escrito aquí.
  const tune=(id,fallback)=>root.ArcadeBalance?.get?.(id)??fallback;
  const ARENA={x:24,y:-140,w:681,ladderX:160,bottom:235};
  function create(){return{x:545,y:ARENA.y,hp:40,maxHp:40,stage:1,active:false,phase:'guard',age:0,cycle:0,facing:-1,hit:0,death:0,landed:false,t:0,missileWait:3.2,missiles:[],recoil:0};}
  function airborne(b){return ['leap','track','lock','slam'].includes(b.phase);}
  // En plena embestida corre a cuatro patas: es más larga y se puede saltar por encima.
  const DASH={run:330,warn:.85,speed:620,rest:.8,height:62,reach:58,every:5.2};
  const dashing=b=>b.stage===2&&b.phase==='dash';
  function box(b){if(dashing(b))return{x:b.x-DASH.reach,y:b.y-DASH.height,w:DASH.reach*2,h:DASH.height};return b.stage===2?{x:b.x-46,y:b.y-146,w:92,h:146}:{x:b.x-34,y:b.y-104,w:68,h:104};}
  function mutate(b){const port=cannon(b);b.discarded={x:port.x,y:port.y,vx:-b.facing*150,vy:-180,angle:0,life:3};b.stage=2;b.hp=Math.round(84*(b.healthScale||1));b.maxHp=b.hp;b.phase='mutate';b.age=0;b.active=true;b.engaged=true;b.missiles=[];b.frozen=0;b.leapWait=2;b.dashWait=4.2;}
  function damage(b,amount){if(!b||!b.active||b.hp<=0||!(amount>0)||b.phase==='mutate'||airborne(b))return;b.hp=Math.max(0,b.hp-amount);b.hit=.16;if(!b.hp){if(b.stage!==2)mutate(b);else{b.phase='dead';b.age=0;b.death=2.4;b.active=false;b.marker=null;b.missiles=[];}}}
  // Embestida del lobo: resta vida, lo empuja y lo deja un instante sin respuesta. No corta un ataque ya lanzado.
  const JOLT=.42,STAGGER=.28;
  function ram(b,amount,dir){
    const hp=b?.hp,stage=b?.stage;damage(b,amount);if(!b||b.hp===hp&&b.stage===stage)return false;
    b.ramHit={age:0,dir,x:b.x-dir*(b.stage===2?40:30),y:b.y-44};return true;
  }
  const staggered=b=>!!b.ramHit&&b.ramHit.age<STAGGER;
  function shove(b,dt,platforms){
    const r=b.ramHit;if(!r)return;r.age+=dt;if(r.age>=JOLT){b.ramHit=null;return;}
    if(r.age>.16||b.hp<=0||b.phase==='mutate'||airborne(b))return;
    const s=platforms.find(q=>Math.abs(q.y-b.y)<2&&b.x>=q.x&&b.x<=q.x+q.w),left=(s?s.x:ARENA.x)+35,right=(s?s.x+s.w:ARENA.x+ARENA.w)-35;
    b.x=Math.max(left,Math.min(right,b.x+r.dir*190*dt));
  }
  // Inclinación y encogimiento del cuerpo tras el golpe; vuelve a su sitio con suavidad.
  function jolt(b){
    const r=b.ramHit;if(!r||b.hp<=0||b.phase==='mutate')return null;
    const t=Math.min(1,r.age/JOLT),k=t<.2?t/.2:Math.pow(1-(t-.2)/.8,2);
    return{lean:r.dir*.17*k,squash:1-.08*k};
  }
  function groundTarget(p,platforms){const x=Math.max(25,Math.min(704,p.x)),support=platforms.filter(s=>s.y>=p.y-2&&x>=s.x&&x<=s.x+s.w).sort((a,b)=>a.y-b.y)[0];return{x,y:support?.y??Math.max(ARENA.y,p.y)};}
  function zombie(e,p,dt,hurt,platforms){const b=e.finalBoss;
    if(b.phase==='mutate'){if(b.age>=2.4){b.phase='chase';b.age=0;}return;}
    if(b.frozen>0){b.frozen=Math.max(0,b.frozen-dt);b.age-=dt;return;}
    if(b.phase==='chase'&&staggered(b))return;
    if(b.phase==='crouch'){if(b.age>=.55){b.phase='leap';b.age=0;b.launchY=b.y;}return;}
    if(b.phase==='leap'){b.y=b.launchY-1200*b.age;if(b.age>=.6){b.phase='track';b.age=0;b.y=Math.min(ARENA.y-900,p.y-900);b.marker=groundTarget(p,platforms);}return;}
    if(b.phase==='track'){b.marker=groundTarget(p,platforms);if(b.age>=1.1){b.phase='lock';b.age=0;}return;}
    if(b.phase==='lock'){if(b.age>=.75){b.phase='slam';b.age=0;b.x=b.marker.x;b.slamStart=Math.min(b.marker.y-650,b.y);b.slamHit=false;}return;}
    if(b.phase==='slam'){const t=Math.min(1,b.age/.45);const previousY=b.y;b.y=b.slamStart+(b.marker.y-b.slamStart)*t*t;
      if(!b.slamHit&&Math.abs(p.x-b.x)<52&&b.y>=p.y-(p.h||46)&&previousY<=p.y){hurt(e,p,b.x,false,Dano.foe.wolfSlam);b.slamHit=true;}
      if(t===1){b.y=b.marker.y;b.marker=null;b.phase='impact';b.age=0;e.explosions.push({x:b.x,y:b.y-3,radius:100,life:.65});if(!b.slamHit&&Math.abs(p.x-b.x)<100&&p.y>b.y-105&&p.y<b.y+25)hurt(e,p,b.x,false,Dano.foe.wolfSlam);}return;}
    if(b.phase==='impact'){if(b.age>=1.1){b.phase='chase';b.age=0;b.leapWait=3.6;}return;}
    const floor=platforms.find(s=>Math.abs(s.y-b.y)<2&&b.x>=s.x&&b.x<=s.x+s.w),west=(floor?floor.x:ARENA.x)+52,east=(floor?floor.x+floor.w:ARENA.x+ARENA.w)-52;
    // Embestida de punta a punta: se va a un extremo, se agacha para avisar y cruza la azotea. Solo se esquiva saltándola.
    if(b.phase==='dashGo'){b.facing=b.dashTo<b.x?-1:1;b.x+=b.facing*Math.min(DASH.run*tune('bosses.speed',1)*dt,Math.abs(b.dashTo-b.x));if(Math.abs(b.dashTo-b.x)<2){b.phase='dashWarn';b.age=0;b.facing=b.x<(west+east)/2?1:-1;b.dashTo=b.facing>0?east:west;}return;}
    if(b.phase==='dashWarn'){if(b.age>=(b.dashes?DASH.warn*.7:DASH.warn)){b.phase='dash';b.age=0;b.landed=false;}return;}
    if(b.phase==='dash'){
      b.x+=b.facing*Math.min(DASH.speed*tune('bosses.speed',1)*dt,Math.abs(b.dashTo-b.x));
      if(!b.landed&&Math.abs(p.x-b.x)<DASH.reach+(p.w||24)/2-6&&p.y>b.y-DASH.height&&p.y-(p.h||46)<b.y){hurt(e,p,b.x,false,Dano.foe.wolfDash);b.landed=true;}
      if(Math.abs(b.dashTo-b.x)<2){
        // Con menos de media vida vuelve por el mismo camino.
        if(b.hp<b.maxHp/2&&!b.dashes){b.dashes=1;b.phase='dashWarn';b.age=0;b.facing=-b.facing;b.dashTo=b.facing>0?east:west;}
        else{b.dashes=0;b.phase='dashEnd';b.age=0;}
      }return;
    }
    if(b.phase==='dashEnd'){if(b.age>=DASH.rest){b.phase='chase';b.age=0;b.dashWait=DASH.every*tune('bosses.reload',1);b.leapWait=Math.max(b.leapWait,1.8);}return;}
    b.leapWait-=dt;b.dashWait=(b.dashWait??4)-dt;
    if(b.phase==='chase'&&b.dashWait<=0&&Math.abs(p.y-b.y)<220){b.phase='dashGo';b.age=0;b.dashes=0;b.dashTo=b.x-west<east-b.x?west:east;return;}
    if(b.phase==='chase'&&b.leapWait<=0){b.phase='crouch';b.age=0;return;}
    const dx=p.x-b.x;b.facing=dx<0?-1:1;
    if(b.phase==='chase'){if(Math.abs(dx)>95){const support=platforms.find(s=>Math.abs(s.y-b.y)<2&&b.x>=s.x&&b.x<=s.x+s.w);b.x=Math.max(support?support.x+35:110,Math.min(support?support.x+support.w-35:620,b.x+b.facing*138*tune('bosses.speed',1)*dt));}else if(Math.abs(p.y-b.y)<100){b.phase='zWindup';b.age=0;b.landed=false;}}
    else if(b.phase==='zWindup'&&b.age>=.42){b.phase='zClaw';b.age=0;}
    else if(b.phase==='zClaw'){if(!b.landed&&b.age>=.12&&b.age<.4&&dx*b.facing>=-15&&Math.abs(dx)<145&&Math.abs(p.y-b.y)<105){hurt(e,p,b.x,false,Dano.foe.wolfClaw);b.landed=true;}if(b.age>=.5){b.phase='zRecover';b.age=0;}}
    else if(b.phase==='zRecover'&&b.age>=.45){b.phase='chase';b.age=0;}
  }
  function melee(b,p,range,amount){if(b&&Math.abs(b.y-p.y)<70&&Math.abs(b.x-p.x)<range+20&&(b.x-p.x)*p.facing>=-10)damage(b,amount);}
  function area(b,x,y,r,amount){if(!b)return;const q=box(b);if(Math.hypot(x-Math.max(q.x,Math.min(q.x+q.w,x)),y-Math.max(q.y,Math.min(q.y+q.h,y)))<=r)damage(b,amount);}
  function update(e,p,dt,hurt,platforms=[]){
    const b=e.finalBoss;if(!b)return;
    b.hit=Math.max(0,b.hit-dt);if(p.cloak>0&&b.hp>0)return;
    b.t+=dt;b.age+=dt;shove(b,dt,platforms);
    if(b.discarded){const d=b.discarded;d.life-=dt;d.vy+=500*dt;d.x+=d.vx*dt;d.y+=d.vy*dt;d.angle+=dt*5;if(d.life<=0)b.discarded=null;}
    if(b.hp<=0){if(b.stage!==2){mutate(b);return;}b.missiles=[];
      // A defeated boss must still land if its supporting platform moved away.
      const support=platforms.find(s=>Math.abs(s.y-b.y)<1&&b.x>=s.x&&b.x<=s.x+s.w);
      if(support){b.y=support.y;b.deathVy=0;}
      else if(platforms.length){const oldY=b.y;b.deathVy=Math.min(600,(b.deathVy||0)+900*dt);b.y+=b.deathVy*dt;
        const landing=platforms.filter(s=>s.y>=oldY&&s.y<=b.y&&b.x>=s.x&&b.x<=s.x+s.w).sort((a,c)=>a.y-c.y)[0];
        if(landing){b.y=landing.y;b.deathVy=0;}
      }
      b.death=Math.max(0,b.death-dt);e.finalWon=true;return;}
    if(b.stage===2){zombie(e,p,dt,hurt,platforms);return;}
    if(!e.won||!b.engaged&&!b.active&&p.y>ARENA.y+20){b.active=false;b.phase='guard';b.age=0;b.missiles=[];return;}
    b.engaged=true;
    if(!b.active){b.active=true;b.phase='chase';b.age=0;}
    b.recoil=Math.max(0,b.recoil-dt);b.missileWait-=dt;
    for(const m of b.missiles){
      m.t+=dt;
      const pos=missilePosition(m);if(m.t>.7&&!m.hit&&Math.abs(pos.x-p.x)<22&&pos.y>p.y-(p.h||46)&&pos.y<p.y+8){m.hit=true;hurt(e,p,pos.x,false,Dano.foe.blackMissile);e.explosions.push({x:pos.x,y:pos.y,radius:48,life:.55});}
      if(m.t>=2.1&&!m.hit){m.hit=true;e.explosions.push({x:m.targetX,y:(m.targetY??ARENA.y)-4,radius:48,life:.55});if(Math.abs(p.x-m.targetX)<48&&p.y>(m.targetY??ARENA.y)-65&&p.y<(m.targetY??ARENA.y)+25)hurt(e,p,m.targetX,false,Dano.foe.blackMissile);}
    }
    b.missiles=b.missiles.filter(m=>!m.hit);
    if(b.frozen>0){b.frozen=Math.max(0,b.frozen-dt);b.age=Math.max(0,b.age-dt);return;}
    if(b.phase==='chase'&&staggered(b))return;
    if(b.phase==='chase'&&b.missileWait<=0){b.phase='charge';b.age=0;}
    if(b.phase==='charge'){
      if(b.age>=.8){const port=cannon(b),first=Math.max(20,Math.min(709,p.x)),second=first>364?first-140:first+140;
        for(const [i,targetX] of [first,second,first>364?Math.max(20,first-280):Math.min(709,first+280)].entries()){const support=platforms.filter(s=>s.y>=p.y-2&&targetX>=s.x&&targetX<=s.x+s.w).sort((a,b)=>a.y-b.y)[0];b.missiles.push({x:port.x+(i-1)*10,y:port.y,targetX,targetY:i===0&&p.y<(support?.y??ARENA.y)-80?p.y-(p.h||46)/2:support?.y??Math.max(ARENA.y,p.y),t:0,hit:false});}
        b.recoil=.22;b.phase='launch';b.age=0;b.missileWait=5.2*tune('bosses.reload',1);}

      return;
    }
    if(b.phase==='launch'){if(b.age>.5){b.phase='recover';b.age=0;}return;}
    const dx=p.x-b.x;
    if(b.phase==='chase'){
      b.facing=dx<0?-1:1;
      if(Math.abs(dx)>82)b.x=Math.max(ARENA.x+35,Math.min(ARENA.x+ARENA.w-35,b.x+b.facing*95*tune('bosses.speed',1)*dt));
      else if(Math.abs(p.y-b.y)<65){b.phase='windup';b.age=0;b.kind=b.cycle++%2?'kick':'claw';b.landed=false;}
    }else if(b.phase==='windup'&&b.age>=.48){b.phase='attack';b.age=0;}
    else if(b.phase==='attack'){
      const reach=b.kind==='kick'?112:95;
      if(!b.landed&&b.age>=.07&&b.age<.23&&dx*b.facing>=-12&&Math.abs(dx)<reach&&p.y>b.y-55&&p.y<b.y+25){hurt(e,p,b.x,false,b.kind==='kick'?Dano.foe.blackKick:Dano.foe.blackClaw);b.landed=true;}
      if(b.age>=.28){b.phase='recover';b.age=0;}
    }else if(b.phase==='recover'&&b.age>=.72){b.phase='chase';b.age=0;}
  }
  function deathPose(b){
    // Ground contact excludes the transparent/glow padding below the artwork.
    if(b.age<.45)return{row:0,frame:3,groundInset:0};
    if(b.age<.95)return{row:3,frame:0,groundInset:8};
    if(b.age<1.35)return{row:3,frame:2,groundInset:9};
    return{row:3,frame:3,groundInset:8};
  }
  function pose(b){if(b.hp<=0)return{row:3,frame:Math.min(3,Math.floor(b.age/.23))};if(b.phase==='charge')return{row:3,frame:1};if(b.phase==='launch')return{row:3,frame:0};if(['windup','attack','recover'].includes(b.phase))return{row:b.kind==='kick'?2:1,frame:b.phase==='windup'?0:b.phase==='recover'?3:b.age<.14?1:2};if(b.hit>0||staggered(b))return{row:3,frame:0};return{row:0,frame:b.phase==='chase'?1+Math.floor(b.t*8)%3:0};}
  function cannon(b){const kick=['windup','attack','recover'].includes(b.phase)&&b.kind==='kick',crouch=b.phase==='charge';return{x:b.x-b.facing*(kick?27:23),y:b.y-(crouch?83:kick?112:116)+(b.recoil>0?4:0)};}
  function missilePosition(m){if(m.t<.7)return{x:m.x,y:m.y-m.t/.7*160};const t=Math.min(1,(m.t-.7)/1.4);return{x:m.x+(m.targetX-m.x)*t,y:m.y-160+((m.targetY??ARENA.y)-(m.y-160))*t*t};}
  const BULLET=270;
  function whiteGun(b,p){
    const facing=p.x<b.x?-1:1;
    // Grip stays at the forward fist, below the muzzle and clear of the face.
    const hand={x:b.x+facing*25,y:b.y-32};
    // Por encima de su pecho apunta sin tope, hasta un poco más allá de la vertical, y se adelanta a quien corre.
    const airAim=p.y<b.y-18;
    const ahead=Math.max(-45,Math.min(45,(p.vx||0)*Math.hypot(p.x-hand.x,p.y-25-hand.y)/BULLET*.35));
    const dx=(p.x+ahead-hand.x)*facing;
    const requested=Math.atan2(p.y-25-hand.y,airAim?dx:Math.max(1,dx));
    const angle=Math.max(airAim?-Math.PI*.7:-.55,Math.min(.55,requested));
    return{facing,hand,angle,x:hand.x+facing*Math.cos(angle)*31,y:hand.y+Math.sin(angle)*31};
  }
  const api={DASH,dashing,BULLET,ram,jolt,staggered,deathPose,airborne,ARENA,create,box,damage,melee,area,update,pose,whiteGun,cannon,missilePosition};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ArcadeFinalBoss=api;
})(typeof window!=='undefined'?window:globalThis);
