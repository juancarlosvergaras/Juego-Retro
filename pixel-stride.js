// Pixel art at the game's native resolution. Only the lower body is baked
// here so the equipped torso, weapon and hands can change mid-stride.
(function(root){
  'use strict';
  // One continuous leg, from heel strike back to heel strike.
  // Knee x/y, boot x, sole clearance, boot drawing. The far leg is six
  // drawings ahead. During support, x retreats by stride length / 12.
  const walk=[
    [ 7,12, 11,0,1], [ 6,11,  7,0,0], [ 4,11,  2,0,0],
    [ 1,12, -2,0,0], [-2,12, -6,0,0], [-5,11,-11,0,2],
    [-6,11,-14,0,3], [-4,11,-13,2,3], [ 1,12, -9,4,3],
    [ 6,14, -3,4,2], [ 9,14,  4,3,0], [ 9,13, 10,2,1]
  ];
  const run=[
    [ 6,13, 12,0,1], [ 5,11,  3,0,0], [ 2,10, -5,0,0],
    [-4,11,-14,0,3], [-9,13,-19,4,3], [-10,14,-19,9,3],
    [-6,12,-16,12,3], [ 0,10,-11,11,3], [ 6,13,-4,8,3],
    [ 8,16,  3,7,2], [ 8,19, 11,6,0], [ 7,16, 15,3,1]
  ];
  const low=[
    [ 8,10, 10,0,0], [ 7,10,  7,0,0], [ 5,10,  3,0,0],
    [ 4, 9,  0,0,0], [ 2, 8, -3,0,0], [ 0, 7, -7,0,2],
    [-3, 6,-10,0,3], [-4, 6,-12,1,3], [-1, 7,-10,2,3],
    [ 3, 9, -5,2,2], [ 7,10,  1,2,0], [ 9,11,  7,1,0]
  ];
  // A non-looping jump: push off, fold both knees, reach for the floor.
  // Unlike a stride these tracks never exchange roles at the apex.
  const jump=[
    [6,14,0,5,2],[8,16,2,6,2],[9,17,3,7,2],[9,18,4,8,2],
    [9,19,5,9,2],[10,18,7,8,0],[10,17,9,7,0],[10,16,11,6,1],
    [9,15,12,5,1],[8,14,12,3,1],[7,13,11,2,1],[6,12,9,1,0]
  ];
  const trailing=[
    [-8,11,-14,0,3],[-7,12,-15,2,3],[-6,13,-15,4,3],[-4,13,-14,6,3],
    [-2,13,-12,7,3],[0,14,-10,7,3],[2,14,-7,6,3],[2,13,-6,5,3],
    [1,12,-6,4,3],[0,12,-7,3,3],[-2,12,-8,2,3],[-4,12,-9,1,2]
  ];
  // Flat, heel first, rolling off the sole, toe down. A dark welt and
  // separate heel keep both feet legible when the silhouettes cross.
  const boots=[
    ['0111110..','0133320..','01224200.','013223420','012222210','000100000'],
    ['.011110..','.013320.0','.01224003','.01322320','01322210.','0121100..','00000....'],
    ['011110...','013320...','0122400..','01222320.','.00122420','...001210','.....0000'],
    ['.01110..','.032220.','0132320.','0122120.','0122320.','.012230.','..01220.','...0110.','....00..']
  ];
  const palettes={
    soldier:['#110e0b','#282012','#42361a','#625026','#826a34','#af9551'],
    fighter:['#160e0b','#30200f','#4c3618','#705123','#946d30','#c89a4c'],
    robot:  ['#100f0d','#292419','#4b4229','#695c35','#94804a','#c4ad6a'],
    zombie: ['#100e0b','#29231b','#453a26','#5f5032','#806d47','#a18b5f']
  };
  const leather=['#0f0b09','#2d1a11','#51301c','#77482b','#b57a42'];
  const styles={
    walk:{keys:walk,hip:20,x:-2,r:4,bob:[0,1,0,-1,-1,0]},
    run:{keys:run,hip:20,x:-3,r:4,bob:[0,1,1,0,-2,-2]},
    low:{keys:low,hip:13,x:-3,r:4,bob:[0,0,0,-1,-1,0]},
    jump:{keys:jump,hip:20,x:-2,r:4,bob:[0,0,0,0,0,0]},
    robot:{keys:walk,hip:22,x:-1,r:5,bob:[0,0,-1,-1,-1,0]},
    robotRun:{keys:run,hip:22,x:-1,r:5,bob:[0,1,1,0,-2,-2],palette:'robot'},
    fighter:{keys:walk,hip:24,x:-2,r:5,bob:[0,1,0,-2,-2,-1]},
    fighterRun:{keys:run,hip:24,x:-2,r:5,bob:[0,1,1,0,-2,-3],palette:'fighter'},
    shuffle:{keys:walk,hip:28,x:-3,r:6,bob:[0,1,1,-1,-1,0],palette:'zombie'},
    charge:{keys:run,hip:27,x:-4,r:6,bob:[0,2,1,0,-2,-3],palette:'zombie'}
  };
  const width=80,height=40,cache=new Map();
  function leg(style,index,near){
    const s=styles[style],frame=(index+(near?0:6))%12;
    const [kx,ky,fx,lift,boot]=style==='jump'&&!near?trailing[index]:s.keys[frame];
    const scale=style==='low'?1:s.hip/20;
    return {hipX:s.x+(near?-1:1),hipY:-s.hip+s.bob[index%6],
      kneeX:Math.round(kx*scale),kneeY:-Math.round(ky*scale),
      footX:Math.round(fx*scale),sole:lift?-Math.round(lift*scale):0,boot};
  }
  function paintLeg(c,style,i,near){
    const s=styles[style],r=s.r,material=s.palette||style,metal=material==='robot';
    const cloth=palettes[material]||palettes.soldier;
    const {hipX,hipY,kneeX,kneeY,footX,sole,boot}=leg(style,i,near);
    const shade=n=>n===0?0:Math.max(1,n-(near?0:1));
    const pixel=(x,y,color,w=1,h=1)=>{c.fillStyle=color;c.fillRect(x,y,w,h);};
    const dot=(x,y,n,w=1)=>pixel(x,y,cloth[shade(n)],w);
    // Rasterize the tapered limbs once. Light comes from above and ahead.
    function segment(x0,y0,x1,y1,a,b){
      const dx=x1-x0,dy=y1-y0,d2=dx*dx+dy*dy||1;
      for(let y=Math.min(y0,y1)-a;y<=Math.max(y0,y1)+a;y++){
        for(let x=Math.min(x0,x1)-a;x<=Math.max(x0,x1)+a;x++){
          const u=Math.max(0,Math.min(1,((x-x0)*dx+(y-y0)*dy)/d2));
          const px=x-x0-u*dx,py=y-y0-u*dy,size=a+(b-a)*u;
          const d=Math.hypot(px,py);
          if(d>=size)continue;
          const l=(px-py*.75)/size;
          dot(x,y,d>=size-1?0:l<-.38?1:l<.04?2:l<.52?3:4);
        }
      }
    }
    const zoom=r===6?1.34:r===5?1.14:1,pattern=boots[boot];
    const rows=Math.round(pattern.length*zoom),cols=Math.round(pattern[0].length*zoom);
    const bx=footX-Math.round((boot===3?4:3)*zoom),by=sole-rows;
    segment(kneeX,kneeY,footX,by+2,r,r-1);
    segment(hipX,hipY,kneeX,kneeY,r+1,r);
    const x=kneeX+r-3,y=kneeY-1;
    dot(x-3,y-2,2,3);dot(x-2,y-3,4,2);dot(x-1,y-2,5,2);
    if(metal){
      pixel(x-2,y-1,'#18191c',5,5);pixel(x-1,y,'#666662',3,3);
      pixel(x-1,y,near?'#f3e8cf':'#968974',2);pixel(x+1,y+1,'#c0b9a4');
    }else{
      dot(x-2,y+2,1,3);dot(x,y+1,2,2);dot(x,y,4,2);
      // Short diagonal pocket seam and a fold under the flap.
      const midX=Math.round((hipX+kneeX)/2),midY=Math.round((hipY+kneeY)/2);
      dot(midX-2,midY-1,2,3);dot(midX-1,midY,2,2);
      dot(midX-2,midY-2,4,2);dot(midX-1,midY+1,3,2);
    }
    for(let v=0;v<rows;v++)for(let u=0;u<cols;u++){
      const n=pattern[Math.floor(v*pattern.length/rows)][Math.floor(u*pattern[0].length/cols)];
      if(n!=='.')pixel(bx+u,by+v,leather[shade(Number(n))]);
    }
  }
  function sheet(style){
    if(cache.has(style))return cache.get(style);
    const canvas=root.document.createElement('canvas');
    canvas.width=width*12;canvas.height=height;
    const c=canvas.getContext('2d');
    for(let i=0;i<12;i++){
      c.save();c.translate(width*i+width/2,height);
      paintLeg(c,style,i,false);paintLeg(c,style,i,true);c.restore();
    }
    cache.set(style,canvas);return canvas;
  }
  function draw(c,style,i){
    c.drawImage(sheet(style),i*width,0,width,height,-width/2,-height,width,height);
  }
  // Space between the rails is fixed. As one boot moves two rungs, the
  // other stays on its rung. The opposite hand leads the free foot.
  function climbPose(y,ladder){
    const {top,bottom}=ladder,span=bottom-top-8;
    const spacing=ladder.rungSpacing||span/Math.max(1,Math.floor(span/13));
    const origin=ladder.rungSpacing?bottom-6:top+4;
    const progress=(origin-y)/spacing,step=Math.floor(progress),u=progress-step;
    const smooth=t=>t*t*(3-2*t);
    const reach=smooth(Math.min(1,u*1.3)),lift=smooth(Math.max(0,(u-.15)/.85));
    const rung=n=>Math.round(origin-(step+n)*spacing)-Math.round(y);
    const grip=Math.round(40/spacing);
    return {side:step%2?-1:1,planted:rung(1),free:rung(2*lift),
      holding:rung(grip+1),reaching:rung(grip+2*reach)};
  }
  // Same ladder, four bodies. `hip` and `shoulder` are heights over the soles;
  // `back` is the column of espaldas-formas-v1 (the soldier's comes in his sheet).
  const oliveArm=['#120f09','#413618','#665427'],darkLeg=['#110e0b','#382b15','#665027'];
  const glove=['#130e09','#524327','#ab9054','#291f12'];
  const climbers={
    soldier:{hip:20,shoulder:33,knee:10,thigh:3,shin:2,arm:3,fore:2,cloth:oliveArm,leg:darkLeg,skin:['#221109','#b26634','#ffbc74'],hand:glove},
    robot:{back:1,hip:22,shoulder:36,knee:11,thigh:3,shin:3,arm:3,fore:3,pants:oliveArm,cloth:['#15161a','#6d7277','#c3c8ca'],leg:['#110e0b','#54513f','#99957c'],skin:['#15161a','#7b8085','#dfe2e2'],hand:['#0e0e10','#33343a','#8c9096','#1d1e22']},
    fighter:{back:2,hip:22,shoulder:36,knee:11,thigh:4,shin:3,arm:3,fore:3,cloth:oliveArm,leg:['#160e0b','#4c3618','#705123'],skin:['#2a140b','#c47a44','#ffbc74'],hand:['#120f0e','#3a3230','#d9925c','#1f1a19']},
    zombie:{back:0,hip:28,shoulder:44,knee:14,thigh:4,shin:3,arm:4,fore:3,cloth:['#100e0b','#38301c','#5a4e30'],leg:['#100e0b','#332b1c','#574b32'],skin:['#14170f','#8a9a74','#dcebc9'],hand:['#14170f','#94a57e','#e4f1d3','#4c5a41']}
  };
  function climb(c,sheet,p,form='soldier'){
    const q=climbPose(p.y,p.ladder),k=climbers[form]||climbers.soldier;
    // Draw hard-edged links from back to front, then the pack over the joints.
    function link(x,y,tx,ty,r,colors){
      const n=Math.max(1,Math.abs(tx-x),Math.abs(ty-y));
      for(let j=0;j<colors.length;j++){
        c.fillStyle=colors[j];
        for(let i=0;i<=n;i++){
          const px=Math.round(x+(tx-x)*i/n),py=Math.round(y+(ty-y)*i/n);
          c.fillRect(px-r+j,py-r+j,r*2+1-2*j,r*2+1-2*j);
        }
      }
    }
    for(const side of [-1,1]){
      c.save();c.scale(side,1);
      const foot=q.side===side?q.free:q.planted,hand=q.side===side?q.holding:q.reaching;
      const kneeX=5+Math.round(-foot*.28),kneeY=Math.min(-k.knee,foot-3);
      link(4,-k.hip,kneeX,kneeY,k.thigh,k.pants||k.cloth);
      link(kneeX,kneeY,5,foot-4,k.shin,k.leg);
      c.fillStyle='#100c08';c.fillRect(2,foot-5,7,4);c.fillRect(3,foot-1,5,1);
      c.fillStyle='#54301a';c.fillRect(3,foot-5,5,3);
      c.fillStyle='#96613a';c.fillRect(4,foot-4,3,1);
      const elbowX=hand<-k.shoulder-14?10:13,elbowY=Math.round((-k.shoulder+hand)/2)+2;
      link(6,-k.shoulder,elbowX,elbowY,k.arm,k.cloth);
      link(elbowX,elbowY,9,hand,k.fore,k.skin);
      const [edge,palm,light,fold]=k.hand;
      c.fillStyle=edge;c.fillRect(6,hand-1,6,4);c.fillRect(7,hand-2,4,6);
      c.fillStyle=palm;c.fillRect(7,hand-1,4,4);
      c.fillStyle=light;c.fillRect(8,hand-1,2,1);
      c.fillStyle=fold;c.fillRect(7,hand+1,3,1);
      c.restore();
    }
    if(k.back===undefined)c.drawImage(sheet,4*256+112,6*192+70,32,62,-8,-49,16,31);
    else c.drawImage(sheet,k.back*56,0,56,72,-14,2-k.hip-36,28,36);
  }
  const api={leg,draw,climb,climbPose,bob:(style,i)=>styles[style].bob[i%6]};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  else root.ArcadePixelStride=api;
})(typeof window!=='undefined'?window:globalThis);
