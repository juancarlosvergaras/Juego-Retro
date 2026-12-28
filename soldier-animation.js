(function(root){
  'use strict';
  const basePaths={
    soldier:'assets/sprites/base-soldado-12.webp',wolf:'assets/sprites/base-lobo-12.webp',
    zombie:'assets/sprites/base-zombi-12.webp',robot:'assets/sprites/base-robot-12.webp',
    fighter:'assets/sprites/base-luchador-12.webp',tank:'assets/sprites/base-tanque-12.webp',
    // Espaldas de las formas que trepan sin hoja propia de escalera.
    backs:'assets/sprites/espaldas-formas-v1.webp'
  };
  const baseSheets=new Map(),pendingSheets=new Map();
  function loadBase(form){
    if(!basePaths[form]||!root.Image)return;
    if(!pendingSheets.has(form)){
      const ready=new Promise((resolve,reject)=>{
        const image=new root.Image();
        image.onload=()=>{baseSheets.set(form,image);resolve();};
        image.onerror=()=>reject(Error(basePaths[form]));
        image.src=basePaths[form];
      });
      pendingSheets.set(form,ready);
      ready.catch(()=>pendingSheets.delete(form));
    }
    return pendingSheets.get(form);
  }
  const strides={soldier:['walk','run','low'],robot:['robot'],fighter:['fighter'],zombie:['shuffle','charge']};
  // Source columns come in pairs. Follow the same arm from back to front
  // opposite the leading leg. Extend the crop just under each low glove.
  const torsos={
    walk:{split:21},run:{split:21},low:{split:14},
    fighter:{split:24,arms:[0,0,3,1,4,2,2,2,4,1,3,5],
      hands:[[[-10,9,8]],[[-6,10,6]],[[-12,7,3]],[[-6,9,8],[4,6,4]],[[-9,6,4]],[[-9,8,6]]]},
    shuffle:{split:27,arms:[0,0,2,3,1,4,4,4,1,3,2,5],
      hands:[[[-10,10,8],[12,9,4]],[[-1,17,4]],[[-7,10,7],[11,9,2]],[[-1,11,5],[12,10,4]],[[13,15,3]],[[-9,11,8],[12,13,4]]]},
    charge:{split:26,arms:[2,2,0,1,3,4,4,4,3,1,0,5],
      hands:[[[-16,11,2]],[[-7,9,6]],[],[],[],[]]},
    jump:{split:20,arms:[0,0,1,1,2,2,2,3,3,4,4,4]}
  };
  function drawStride(c,sheet,row,style,frame){
    const stride=root.ArcadePixelStride,torso=torsos[style==='fighterRun'?'fighter':style];
    stride.draw(c,style,frame);
    if(!torso)return; // The robot has a separate torso with two gun mounts.
    const source=torso.arms?torso.arms[frame]*2:frame,bob=stride.bob(style,frame);
    const sx=source*256,sy=row*192,h=84-torso.split;
    c.drawImage(sheet,sx,sy,256,h*2,-64,bob-84,128,h);
    if(torso.hands)for(const [x,w,d] of torso.hands[source/2]){
      c.drawImage(sheet,sx+128+x*2,sy+h*2,w*2,d*2,x,bob-torso.split,w,d);
    }
  }
  function cycleFrame(phase){
    return Math.min(11,Math.floor((phase-Math.floor(phase))*12));
  }
  function baseSprite(c,p,row,phase,options={}){
    const form=p.form||'soldier',sheet=baseSheets.get(form);
    if(!sheet)return false;
    const frame=cycleFrame(options.once?Math.max(0,Math.min(.99999,phase)):phase);
    c.save();c.imageSmoothingEnabled=false;
    c.translate(Math.round(p.x),Math.round(p.y+(options.bob||0)));
    c.scale(options.facing??(p.facing||1),1);
    const sprint=(form==='fighter'||form==='robot')&&Math.abs(p.vx)>170;
    const stride=root.ArcadePixelStride,style=options.style||(sprint?form+'Run':strides[form]?.[row]);
    if(stride&&form==='soldier'&&row===6&&p.ladder&&p.ladder.bottom>p.ladder.top){
      stride.climb(c,sheet,p);
    }else if(stride&&style){
      drawStride(c,sheet,row,style,frame);
    }else if(form==='soldier'&&row===4){
      const bob=breath(p);
      c.drawImage(sheet,0,row*192+124,256,44,-64,-22,128,22);
      c.drawImage(sheet,0,row*192,256,128,-64,-84+bob,128,64);
    }else c.drawImage(sheet,frame*256,row*192,256,192,-64,-84,128,96);
    c.restore();
    return true;
  }
  // Zombi, robot y luchador suben de espaldas, con manos y pies en los peldaños.
  function climbBack(c,p){
    const sheet=baseSheets.get('backs'),stride=root.ArcadePixelStride,l=p.ladder;
    if(!sheet||!stride||!l||!(l.bottom>l.top))return false;
    c.save();c.imageSmoothingEnabled=false;c.translate(Math.round(p.x),Math.round(p.y));
    if(p.hurt>0)c.filter='brightness(1.6)';
    stride.climb(c,sheet,p,p.form);c.restore();return true;
  }
  function breath(p){
    return Math.round(Math.sin((p.anim||0)*2.7)*.85);
  }
  function resting(p,encounter){
    const action=encounter.weaponAction;
    return Math.abs(p.vx||0)<=15&&(!action||action.age>=action.duration);
  }
  function basePose(c,p,mode={},encounter={}){
    if(p.transform||p.jetpack||p.rescueGrip||p.victoryAge!==undefined)return false;
    if(p.form==='wolf')return !!(p.ladder||p.rope?.mantle)&&baseSprite(c,p,0,-p.y/32,{facing:1});
    if(p.form&&p.form!=='soldier')return false;
    if(p.ladder)return baseSprite(c,p,6,-p.y/32,{facing:1});
    if(p.rope?.mantle)return baseSprite(c,p,6,p.rope.mantle.age/.65,{facing:1,once:true});
    if(p.rope)return baseSprite(c,p,7,p.rope.surface?(p.hangCycle||0)/4:(p.anim||0)*.9);
    const poseNow=pose(p,mode,encounter);
    if(poseNow.sheet==='slide')return baseSprite(c,p,3,1-p.slide/.44,{once:true});
    if(poseNow.sheet==='crouch')return baseSprite(c,p,2,p.walkCycle||0);
    if(!p.grounded&&!poseNow.armed&&!poseNow.sheet)return baseSprite(c,p,5,(p.vy+430)/860,{once:true,style:'jump'});
    if(poseNow.row===5&&!poseNow.sheet&&resting(p,encounter))return baseSprite(c,p,4,0);
    return false;
  }
  // Interior morph poses use the current soldier's costume and pixel detail.
  // The two endpoints are the actual gameplay sprites, not redrawn stand-ins.
  const transformationFrames=[[[127,85,195,353],[532,122,239,316],[982,118,252,320],[1395,89,265,353],[73,558,318,274],[484,500,328,333],[901,467,356,370],[1367,467,335,370]]];
  function transformation(frame){
    frame=Math.max(0,Math.min(7,frame));
    if(frame===0)return{sheet:'soldier',row:0,frame:0,scale:46/145};
    if(frame===7)return{sheet:'wolf',row:0,frame:7,scale:.48};
    const heights=[46,41,43,49,50,58,65,65.76];
    return{sheet:'transformation',row:0,frame,scale:heights[frame]/transformationFrames[0][frame][3]};
  }
  function meleeFrame(action,slot){
    if(!action||action.slot!==slot||action.age>=action.duration)return 0;
    const t=Math.max(0,action.age/action.duration);
    return t<.14?1:t<.28?2:t<.43?3:t<.57?4:t<.73?5:t<.9?6:7;
  }
  const wolfJumpFrames=[[[10,238,345,205],[390,206,350,237],[770,205,438,238],[1208,198,320,245],[13,639,364,251],[398,640,353,250],[768,700,377,190],[1168,672,356,218]]];
  function wolfAirPose(p){
    if(p.wolfSprintJump&&!p.rope&&!p.ladder&&!p.jetpack&&!(p.hurt>0)){
      if(p.grounded)return p.landing>0?{sheet:'jump',row:0,frame:p.landing>.12?6:7}:null;
      return{sheet:'jump',row:0,frame:p.vy< -430?0:p.vy< -310?1:p.vy< -110?2:p.vy<110?3:p.vy<350?4:5};
    }
    if(p.grounded)return p.landing>0?{row:3,frame:p.landing>.14?5:p.landing>.06?6:7}:null;
    // Separate launch, apex, descent and impact; row 3 / frame 4 is a standing pose.
    if(p.vy< -240)return{row:2,frame:3};
    if(p.vy< -70)return{row:2,frame:4};
    if(p.vy<70)return{row:2,frame:5};
    return{row:3,frame:p.vy<250?0:p.vy<450?1:2};
  }
  // Fixed scale and row baselines preserve body size while the head folds down.
  const wolfRamFrames=[[[39,199,432,251,null,220],[542,206,382,244,null,195],[1021,224,473,226,null,225],[39,619,423,248,null,205],[526,637,455,230,null,218],[1034,619,461,248,null,235]]];
  const wolfRamScale=.20;
  const wolfComboScale=.31;
  const wolfComboFrames=[
    [[29,33,198,212,null,116],[273,33,208,212,null,116],[517,39,264,206,null,121],[793,36,266,209,null,100],[1073,34,221,211,null,94],[1318,36,184,209,null,97]],
    [[28,283,198,213,null,117],[273,283,202,213,null,116],[531,285,211,211,null,107],[789,289,275,207,null,104],[1077,288,216,208,null,90],[1315,286,189,210,null,100]],
    [[28,600,235,153,null,117],[290,553,207,200,null,99],[527,517,211,236,null,111],[784,513,209,240,null,109],[1065,544,191,209,null,102],[1315,540,189,213,null,100]],
    [[31,778,195,215,null,114],[284,778,171,215,null,105],[538,778,182,215,null,100],[767,779,288,214,null,126],[1066,779,194,214,null,101],[1307,779,191,214,null,108]]
  ];
  // Tight, non-overlapping crops; every row shares a floor and hip origin.
  const wolfActionScale=.31;
  const wolfActionFrames=[
    [[28,37,191,213,null,112],[291,37,192,213,null,109],[548,35,184,215,null,107],[801,25,174,225,null,109],[1050,44,188,206,null,115],[1307,37,191,213,null,113]],
    [[32,298,197,207,null,108],[294,275,176,230,null,106],[539,273,179,232,null,116],[796,271,167,234,null,114],[1042,316,184,189,null,123],[1308,291,191,214,null,112]],
    [[38,531,192,215,null,102],[296,527,171,219,null,104],[539,524,175,222,null,116],[788,524,239,222,null,122],[1059,530,181,216,null,106],[1312,530,189,216,null,108]],
    [[44,785,178,217,null,96],[293,775,223,227,null,107],[539,772,246,230,null,116],[806,774,168,228,null,104],[1053,789,173,213,null,112],[1310,789,189,213,null,110]]
  ];
  // Weight and follow-through for the wolf, layered over its sprite frames:
  // breathing at rest, a bob in the stride, a lunge into each blow, a squash on
  // landing and a recoil when hurt. All of it pivots on the paws.
  function wolfMotion(p,mode={}){
    const still={lean:0,bob:0,stretch:1,dx:0};
    if(p.form!=='wolf'||p.transform>0||p.ladder||p.rope)return still;
    const t=p.anim||0,facing=p.facing||1;
    if(p.hurt>0)return{lean:-.15*Math.min(1,p.hurt/.32),bob:0,stretch:1,dx:-facing*2*Math.min(1,p.hurt/.32)};
    const a=p.wolfAttack;
    if(a&&a.kind!=='kick'&&p.grounded===false){const u=Math.max(0,Math.min(1,a.age/a.duration));return{lean:-.16+.42*Math.sin(Math.PI*Math.min(1,u*1.25)),bob:0,stretch:1,dx:facing*4*Math.sin(Math.PI*u)};}
    if(a){const u=Math.max(0,Math.min(1,a.age/a.duration)),swing=Math.sin(Math.PI*u),windup=u<.25?-(1-u/.25)*.05:0;return{lean:windup+swing*(a.stage===3?.1:.07),bob:0,stretch:1,dx:facing*swing*(a.kind==='kick'?5:7)};}
    if(p.ram)return{lean:.1,bob:0,stretch:1,dx:0};
    if(!p.grounded)return{lean:Math.max(-.08,Math.min(.1,(p.vy||0)/5200)),bob:0,stretch:1+Math.max(-.03,Math.min(.05,-(p.vy||0)/9000)),dx:0};
    if(p.landing>0){const k=Math.min(1,p.landing/.24);return{lean:.04*k,bob:0,stretch:1-.09*k,dx:0};}
    if(mode.crouching)return still;
    if(p.sprinting&&Math.abs(p.vx)>30)return{lean:0,bob:-Math.abs(Math.sin((p.sprintCycle||0)*Math.PI*2))*2.2,stretch:1,dx:0};
    if(Math.abs(p.vx)>15){const step=(p.walkCycle||0)*Math.PI*2;return{lean:.035+Math.sin(step*2)*.012,bob:-Math.abs(Math.sin(step))*1.3,stretch:1,dx:0};}
    return{lean:Math.sin(t*1.1)*.012,bob:0,stretch:1+Math.sin(t*2.3)*.014,dx:0};
  }
  // Applies the motion around the feet at (x,y); call inside save()/restore().
  function applyWolfMotion(ctx,p,mode){
    const m=wolfMotion(p,mode);if(!m.lean&&!m.bob&&m.stretch===1&&!m.dx)return m;
    ctx.translate(p.x+m.dx,p.y+m.bob);ctx.rotate(m.lean*(p.facing||1));ctx.scale(1,m.stretch);ctx.translate(-p.x,-p.y);return m;
  }
  function wolfIdlePose(p,mode={}){
    if(p.form!=='wolf'||!p.grounded||Math.abs(p.vx)>15||p.sprinting||p.ladder||p.rope||p.jetpack||p.transform>0||p.hurt>0||p.landing>0||p.claw>0||p.kick>0||p.slide>0||p.ram||p.wolfAttack||mode.crouching||mode.sliding)return null;
    const pose={row:0,frame:0,scale:wolfActionScale,lift:0};
    if((p.idleTime||0)<6)return pose;
    const phase=(p.idleTime-6)%14;
    if(phase<2.5)pose.frame=phase<.3?0:phase<.6?1:phase<.8?2:phase<1.8?3:phase<2.15?4:5;
    else if(phase>=7&&phase<8){const t=phase-7;pose.row=1;pose.frame=t<.16?0:t<.29?1:t<.48?2:t<.66?3:t<.84?4:5;pose.lift=t>.16&&t<.66?Math.sin((t-.16)/.5*Math.PI)*7:0;}
    return pose;
  }
  function wolfComboPose(p){
    const a=p.wolfAttack;if(p.form!=='wolf'||!a)return null;
    const t=Math.max(0,Math.min(.999,a.age/a.duration));
    // En el aire el zarpazo va con el cuerpo estirado del salto, no con la pose de pie.
    if(a.kind!=='kick'&&p.grounded===false)return{sheet:'jump',row:0,frame:t<.18?2:t<.62?3:t<.84?4:5,scale:.24};
    if(a.kind==='kick')return{sheet:'actions',row:p.kickAir?3:2,frame:p.kickAir?(t<.12?0:t<.25?1:t<.60?2:t<.76?3:t<.90?4:5):(t<.12?0:t<.24?1:t<.34?2:t<.64?3:t<.84?4:5),scale:wolfActionScale};
    return{sheet:'combo',row:a.kind==='kick'?3:a.stage-1,frame:t<.14?0:t<.3?1:t<.43?2:t<.64?3:t<.83?4:5,scale:wolfComboScale};
  }
  function wolfRamPose(p){
    if(p.form!=='wolf'||!p.ram)return null;
    const age=Math.max(0,.36-p.ram.remaining);
    return{row:0,frame:age<.045?0:age<.09?1:age<.16?2:age<.23?3:age<.30?4:5};
  }
  function wolfSprintPose(p){
    if(p.ram)return null;
    if(p.form!=='wolf'||!p.sprinting||!p.grounded||Math.abs(p.vx)<30||p.ladder||p.rope||p.jetpack||p.transform>0||p.hurt>0||p.landing>0||p.claw>0||p.kick>0||p.slide>0)return null;
    return{row:0,frame:Math.floor(((p.sprintCycle||0)%1+1)%1*8)};
  }
  function wolfWalkPose(p,mode={}){
    if(p.form!=='wolf'||!p.grounded||Math.abs(p.vx)<=15||p.sprinting||p.ladder||p.rope||p.jetpack||p.transform>0||p.hurt>0||p.landing>0||p.claw>0||p.kick>0||p.slide>0||mode.crouching||mode.sliding)return null;
    return{row:0,frame:Math.floor(((p.walkCycle||0)%1+1)%1*8)};
  }
  // At running speed a full 240 ms recovery would slide the planted feet
  // over 50 pixels. Resume the stride after the impact pose.
  function landingPose(p){
    return p.landing>0&&(Math.abs(p.vx||0)<=15||p.landing>.16);
  }
  // Con la mira libre casi nunca se apunta en horizontal exacto: hasta unos 17° el
  // cuerpo conserva la postura recta y solo el arma sigue al cursor.
  const tilted=aim=>Math.abs(aim.y)>.3;
  function pose(p,mode={},encounter={}){
    // Position drives the climbing cycle, so stopping on a rung freezes the pose.
    if(p.ladder)return{sheet:'mobility',row:0,frame:((Math.floor(p.y/6.5)%4)+4)%4,armed:false};
    if(p.rope?.mantle)return{sheet:'mobility',row:0,frame:Math.floor(p.rope.mantle.age*8)%2,armed:false};
    if(p.rope)return{sheet:'mobility',row:1,frame:p.rope.surface?Math.floor(p.hangCycle||0)%4:Math.floor((p.anim||0)*4)%4,armed:false};
    const slot=encounter.inventory?.selected,action=encounter.weaponAction;
    const melee=slot===1||slot===2||slot===10,attacking=!!action&&action.slot===slot&&action.age<action.duration;
    if(melee&&!mode.sliding&&!mode.crouching&&!p.crouching&&!landingPose(p)&&(p.grounded||p.jetpack||attacking))return{sheet:'melee',row:slot===10?2:slot-1,frame:meleeFrame(action,slot),armed:false};
    if(p.jetpack){const a=p.aim||{x:p.facing,y:0};return{row:tilted(a)?(a.y<0?6:7):5,frame:tilted(a)?(Math.abs(a.x)>.2?3:0):attacking&&action.age<.1?1:0,armed:true};}
    const moving=Math.abs(p.vx)>15,cycle=cycleFrame(p.walkCycle||0)>>1;
    if(mode.sliding&&p.grounded)return{sheet:'slide',row:0,frame:Math.min(5,Math.floor((1-p.slide/.44)*6)),armed:false};
    if(landingPose(p)&&p.grounded)return{row:4,frame:p.landing>.14?3:p.landing>.06?4:5,armed:false};
    if(!p.grounded){
      const action=encounter.weaponAction;
      const firing=action&&(!encounter.inventory||action.slot===encounter.inventory.selected)&&action.age<Math.max(.26,Math.min(action.duration||0,.4));
      if(firing){
        const aim=p.aim||{x:p.facing,y:0};
        if(tilted(aim))return{row:aim.y<0?6:7,frame:Math.abs(aim.x)>.2?3:0,armed:true};
        return{row:3,frame:1,armed:true};
      }
      return p.vy>0?{row:4,frame:p.vy<220?0:p.vy<450?1:2,armed:false}:{row:3,frame:p.vy< -200?1:2,armed:false};
    }
    // Rest on the current low step: changing atlases here changes body proportions.
    if(mode.crouching||p.crouching)return{sheet:'crouch',row:0,frame:cycle,armed:true};
    if(mode.sliding)return{row:3,frame:0,armed:false};
    if(p.idleGesture)return{row:0,frame:Math.floor((p.idleTime||0)*2)%6,armed:false};
    const a=p.aim||{x:p.facing,y:0};
    if(tilted(a))return{row:a.y<0?6:7,frame:(Math.abs(a.x)>.2?3:0)+Math.floor(p.anim*3)%3,armed:true};
    if(moving)return{row:Math.abs(p.vx)>170?2:1,frame:cycle,armed:true};
    const age=encounter.weaponAction?encounter.weaponAction.age:10;
    return{row:5,frame:age<.1?1:age<.2?2:0,armed:true};
  }
  // Colgado con una mano, el arma asoma en la otra mientras se apunta o acaba de disparar.
  function hangingShot(p,encounter={}){const a=encounter.weaponAction,slot=encounter.inventory?.selected;return !!p.rope&&!p.rope.mantle&&(p.form||'soldier')==='soldier'&&(slot>=3&&slot<10)&&!!a&&a.slot===slot&&a.age<Math.max(.55,Math.min(1,(a.duration||0)+.2));}
  function grip(p,mode={},encounter={}){
    if(p.rope)return{x:9,y:-27};
    const f=pose(p,mode,encounter);
    if(f.sheet==='crouch')return{x:10,y:-17+(root.ArcadePixelStride?.bob('low',cycleFrame(p.walkCycle||0))||0)};
    const points={1:[[10,-24],[11,-24],[12,-24],[11,-24],[12,-24],[12,-24]],2:[[16,-25],[18,-24],[16,-25],[16,-27],[19,-24],[16,-25]],5:[[13,-30],[13,-33],[13,-30],[13,-30],[13,-33],[13,-30]],6:[[6,-45],[6,-44],[6,-44],[13,-39],[13,-39],[14,-39]],7:[[7,-19],[7,-19],[7,-19],[10,-21],[10,-21],[10,-21]]};
    points[3]=[[12,-24],[13,-32],[13,-26],[13,-26],[12,-24],[12,-24]];
    const [x,handY]=(points[f.row]||points[5])[f.frame]||points[5][0];
    // Grips and projectile origins use the same shift as the torso on every map.
    const idle=f.row===5&&p.grounded&&!p.jetpack&&baseSheets.has('soldier')&&resting(p,encounter);
    const y=handY+(idle?breath(p):gait(p,mode,encounter)?.bob||0);
    if(encounter.inventory?.selected===7){const aim=p.aim||{x:p.facing||1,y:0},angle=Math.atan2(aim.y,aim.x*(p.facing||1));return{x:x+Math.cos(angle)*9,y:y+Math.sin(angle)*9};}
    return{x,y};
  }
  function weaponGrip(slot){return slot<=2||slot===10?{x:13,y:0}:slot===3?{x:18,y:3}:slot===7?{x:25,y:0}:slot===8?{x:12,y:3}:slot===9?{x:16,y:0}:{x:12,y:3};}
  // The running row is a complete stride: drawing it whole gives a real run
  // instead of walking legs under a running torso. Its frames are cropped to
  // their own height, so each one is lifted to keep the helmet on one line and
  // let the feet leave the ground during the flight phases.
  const RUN_LIFT=[2.6,3.5,1.9,0,3.5,2.2];
  function gait(p,mode={},encounter){
    if(p.ladder||p.rope||p.transform>0||p.form==='wolf')return null;
    if(p.jetpack)return{row:4,frame:0,split:21,bob:0,flight:true};
    if(!p.grounded||Math.abs(p.vx)<=15||landingPose(p)||p.crouching||mode.crouching||mode.sliding)return null;
    const phase=p.walkCycle||0,index=cycleFrame(phase),frame=index>>1,running=Math.abs(p.vx)>170;
    const stride=root.ArcadePixelStride;
    if(stride&&baseSheets.has('soldier')&&(!p.form||p.form==='soldier')){
      const style=running?'run':'walk',poseNow=pose(p,mode,encounter||{});
      // Running torsos have individually trimmed bounds. Cancel that crop
      // offset before applying the compression and lift of the new stride.
      const trim=poseNow.row===2?[0,-1,0,2,-1,0][frame]:0;
      return{row:running?2:1,frame,index,style,split:21,bob:trim+stride.bob(style,index)};
    }
    if(running&&encounter){const torso=pose(p,mode,encounter);if(!torso.sheet&&torso.row===2)return{row:2,frame,split:21,bob:-RUN_LIFT[frame],full:true};}
    return{row:running?2:1,frame,split:21,bob:-(Math.sin(phase*Math.PI*2)**2)*1.2};
  }
  function advanceWalk(p,dt){
    if(!p.grounded||!p.vx)return;
    const soldier=!p.form||p.form==='soldier';
    const running=Math.abs(p.vx)>170;
    const distance=p.form==='wolf'?110:p.form==='robot'?(running?114:57):
      p.form==='fighter'?(running?125:62):p.crouching?40:running?104:52;
    const backwards=(soldier||p.form==='robot'||p.form==='fighter')&&p.vx*p.facing<0;
    p.walkCycle=(p.walkCycle||0)+(backwards?-1:1)*Math.abs(p.vx)*dt/distance;
  }
  // All missions compose the equipped torso over the same distance-driven feet.
  // In particular, a melee sheet must not bypass locomotion with its idle legs.
  function drawGait(ctx,p,steps,drawLegs,drawTorso,melee=null){
    if(!steps)return drawTorso(0);
    const base=baseSheets.has('soldier')&&!steps.flight&&(!p.form||p.form==='soldier');
    if(steps.full&&!base)return drawTorso(steps.bob);
    const x=Math.round(p.x),y=Math.round(p.y);
    ctx.save();ctx.beginPath();ctx.rect(x-80,y-(steps.style?30:steps.split),160,steps.style?30:steps.split+3);ctx.clip();
    if(steps.flight){const sway=Math.max(-.08,Math.min(.08,(p.vx||0)/3500))+Math.sin((p.anim||0)*4)*.025;ctx.translate(p.x,p.y-steps.split);ctx.rotate(sway);ctx.translate(-p.x,-(p.y-steps.split));}
    if(steps.style){
      ctx.translate(x,y);ctx.scale(p.facing||1,1);root.ArcadePixelStride.draw(ctx,steps.style,steps.index);
    }else if(base)baseSprite(ctx,p,steps.row===2?1:0,p.walkCycle||0,{bob:steps.full?steps.bob:0});
    else drawLegs(steps.frame);ctx.restore();
    ctx.save();ctx.beginPath();ctx.rect(x-80,y-100,160,100-steps.split+1+(steps.style?steps.bob:0));
    // Low-held blades and a downward axe swing extend below the belt, in front
    // of the legs. Keep that part of the original art instead of cutting it off.
    if(melee){
      const knife=[[-10,-22],[-9,-14],[-2,-14],[0,-16],[10,-18],[12,-22]];
      const axe=[[-2,-23],[0,-16],[8,-15],[13,-17],[17,-14],[25,-14],[25,-25]];
      const chop=[[2,-23],[4,-16],[20,-7],[29,-1],[49,-1],[52,-30],[25,-30]];
      const blade=melee.row===2?root.SWORD_CLIP[melee.frame]:melee.row===0?(melee.frame===5?[[1,-23],[12,-16],[15,-18],[9,-23]]:knife):([3,4].includes(melee.frame)?chop:axe);
      const contour=blade.map(([x,y])=>[p.x+x*(p.facing||1),p.y+y+steps.bob]);
      if(contour.reduce((sum,[x,y],i)=>{const next=contour[(i+1)%contour.length];return sum+x*next[1]-next[0]*y;},0)<0)contour.reverse();
      contour.forEach(([x,y],i)=>ctx[i?'lineTo':'moveTo'](x,y));ctx.closePath();
    }
    ctx.clip();
    const height=drawTorso(steps.bob);ctx.restore();return height;
  }
  const api={hangingShot,loadBase,climbBack,baseSprite,basePose,RUN_LIFT,wolfMotion,applyWolfMotion,wolfJumpFrames,pose,grip,weaponGrip,gait,advanceWalk,drawGait,meleeFrame,wolfIdlePose,wolfActionFrames,wolfActionScale,wolfAirPose,wolfComboPose,wolfComboFrames,wolfComboScale,wolfRamPose,wolfRamFrames,wolfRamScale,wolfSprintPose,wolfWalkPose,transformation,transformationFrames};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ArcadeSoldierAnimation=api;
})(typeof window!=='undefined'?window:globalThis);

