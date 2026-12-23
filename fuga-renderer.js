(function(root){
  'use strict';
  const R=root.FugaRoad,W=960,H=540,tiles={hero:0,boss:1,sedan:2,turret:3,truck:4,traffic:5};
  const A=root.FugaArt;
  function backdrop(c,art,zone,heading,horizon){
    const sky=zone===3?art.industry:zone===4?art.city:art.sky;
    const sw=sky.width*(zone===2?.53:.72),sx=(sky.width-sw)*(.5+Math.min(.48,Math.max(-.48,heading*1.1)));
    c.drawImage(sky,sx,0,sw,sky.height*[1,1,.83,.48,.76][zone],0,0,W,horizon+14);
    if(zone===1||zone===4){c.fillStyle=zone===1?'#37317755':'#101d4255';c.fillRect(0,0,W,horizon+14);}
    if(zone===2){
      for(let j=0;j<3;j++){
        c.fillStyle=['#bd5c52','#8b4043','#512d3b'][j];
        for(let x=-2;x<W;x+=3){
          const a=x+Math.floor(heading*(70+j*130));
          const base=16+Math.sin(a*.023)*7+Math.cos(a*.058)*4;
          const height=Math.floor((base+Math.abs(x-480)*.10+Math.max(0,Math.sin(a*.016+j))*28)/(1+j*.42));
          c.fillRect(x,horizon+14-height,3,height);
        }
      }
    }
  }
  const frames=[
    [6,3,498,494],[521,10,491,482],[1031,5,503,486],
    [35,521,369,498],[499,517,506,494],[1026,551,510,468]
  ];
  function create(c,art){
    const light=root.FugaLight.create(c,art);
    function structure(index,p,meters,side=1,time=0){
      const frame=frames[index],width=Math.round(meters*p.k),height=Math.round(width*frame[3]/frame[2]);
      if(width<2||Math.abs(p.x-480)>480+width)return;
      c.save();c.translate(Math.round(p.x),Math.round(p.y));c.scale(side,1);
      if(index!==0&&index!==5){
        c.fillStyle='#22152d66';c.beginPath();c.ellipse(0,0,width*.4,height*.034,0,0,Math.PI*2);c.fill();
      }
      const anchor=index===3?.78:.5;
      if((index===0||index===4)&&height>30){
        // Reflejar los apoyos sobre el mar a partir de los mismos píxeles.
        const [sx,sy,sw,sh]=frame,limit=Math.min(height*.27,540-p.y);
        for(let y=0;y<limit;y+=3){
          const wobble=Math.round(Math.sin(y*.72-time*3)*4+Math.sin(time*5+y*.26)*3);
          c.globalAlpha=.47*(1-y/limit);
          c.drawImage(art.props,sx,sy+sh-(y+3)*sh/height,sw,3*sh/height,-width*.5+wobble,y,width,3);
        }
        c.globalAlpha=1;
      }
      c.drawImage(art.props,...frame,-Math.round(width*anchor),-height,width,height);c.restore();
    }
    function scenery(index,p,meters){
      const w=p.k*meters,h=w*224/256;
      c.drawImage(art.verge,index%2*256,Math.floor(index/2)*224,256,224,p.x-w/2,p.y-h,w,h);
    }
    function poly(color,coords){c.fillStyle=color;c.beginPath();c.moveTo(coords[0],coords[1]);for(let i=2;i<coords.length;i+=2)c.lineTo(coords[i],coords[i+1]);c.closePath();c.fill();}
    function label(str,x,y,font,color,align='left'){c.font=font+'px Consolas,monospace';c.textAlign=align;c.fillStyle=color;c.fillText(str,x,y);c.textAlign='left';}
    function draw(s,ui='race',end=0){
      c.save();c.imageSmoothingEnabled=false;
      if(s.shake>0)c.translate(Math.sin(s.age*91)*s.shake*11,Math.cos(s.age*75)*s.shake*6);
      const horizon=200+Math.sin(s.z/340)*8,base=R.center(s.z),heading=R.slope(s.z),camX=s.x*.76,zone=s.stage;
      function project(z,x=0){const d=z-s.z,k=780/Math.max(4,d+9);
        return {x:480+(R.center(z)-base-heading*d+x-camX)*k,y:horizon+2470/Math.max(4,d+9),k};}
      backdrop(c,art,zone,heading,horizon);
      const transition=Math.min(1,(s.z-R.sectors[zone].z)/150);
      if(zone>0&&transition<1){c.save();c.globalAlpha=1-transition;backdrop(c,art,zone-1,heading,horizon);c.restore();}
      const yaw=s.slip+Math.atan2(s.vx,Math.max(25,s.speed))*.42;
      light.ground(s,horizon,project,yaw);
      function tire(mark,side){
        const turn=Math.sin(mark.yaw);
        return project(mark.z+.12+side*.08*turn,mark.x-.76*turn+side*(1.05-.06*Math.abs(turn)));
      }
      for(let i=1;i<s.skids.length;i++){
        const b=s.skids[i],a=s.skids[i-1];if(!b.join||b.z<s.z-4)continue;
        for(const side of [-1,1]){
          const p=tire(a,side),q=tire(b,side),l=p.k*.075,r=q.k*.075;
          poly('#31323cc4',[p.x-l,p.y,p.x+l,p.y,q.x+r,q.y,q.x-r,q.y]);
        }
      }
      function tireSmoke(p,yaw){
        const density=Math.min(1,Math.abs(s.slip)/.55);
        if(density<.16)return;
        for(const side of [-1,1]){
          const axle=tire({x:s.x,z:s.z,yaw},side);
          for(let j=4;j>=0;j--){
            const age=(s.age*2.8+j/5+(side+1)*.12)%1;
            const radius=(.045+.22*age)*p.k*density;
            const x=axle.x+(side*.25-Math.sin(yaw)*.81)*p.k*age;
            const y=axle.y+age*(22-17*age)-radius*.48;
            c.save();c.translate(Math.round(x),Math.round(y));c.scale(radius,radius);
            c.globalAlpha=(1-age)*density*.65;
            poly('#a29ca2',[-1,.16,-.94,-.32,-.60,-.43,-.53,-.73,.05,-.81,.29,-.56,.76,-.53,.98,-.04,.78,.31,.16,.43,-.47,.39]);
            poly('#dfd8cd',[-.86,-.18,-.70,-.4,-.44,-.4,-.36,-.65,.05,-.68,.31,-.36,-.04,-.33,-.28,-.12]);c.restore();
          }
        }
      }
      function vehicle(n){
        const p=project(n.z,n.x),idx=tiles[n.kind],w=p.k*(n.kind==='truck'?3.95:n.kind==='turret'?3.25:2.65),h=w*176/256;
        c.fillStyle='#16162091';c.beginPath();c.ellipse(p.x,p.y-w*.032,w*.45,Math.max(1,w*.055),0,0,7);c.fill();
        c.save();if(n.kind==='hero'&&s.respawnProtection>0)c.globalAlpha*=Math.max(.7,root.ArcadeProgression.respawnAlpha(s));c.translate(p.x,p.y);if(n.crash)c.rotate(Math.sin(n.spin)*.8);else if(n.bump)c.rotate(n.vx*.017);
        if(n.kind==='hero'&&s.boost){for(const d of [-1,1])poly('#66e8fd',[d*w*.33,-h*.11,d*w*.24,-h*.11,d*w*.30,8+8*Math.sin(s.age*62)]);}
        if(n.kind==='hero'){
          const pose=Math.min(12,Math.round(Math.abs(yaw)*12/.66)),bodyWidth=w*392/256;
          c.scale(yaw<0?-1:1,1);light.car(s,pose,yaw<0?-1:1,bodyWidth,h);
          A.damage(c,s,pose,yaw<0?-1:1,h);
          c.restore();tireSmoke(p,yaw);
        }else{
          c.drawImage(art.cars,(idx%3)*256,Math.floor(idx/3)*176,256,176,-w/2,-h,w,h);c.restore();
        }
        if(n.flash>0||n.crash){const size=Math.min(43,p.k*(n.crash?1.6:.52)),cx=p.x+(n.kind==='sedan'?.38:0)*w,cy=p.y-h*.63;c.fillStyle='#ffb143';c.beginPath();for(let k=0;k<12;k++){const r=k%2?size*.32:size,a=k*Math.PI/6+s.age*5;c.lineTo(cx+Math.cos(a)*r,cy+Math.sin(a)*r);}c.fill();c.fillStyle='#fff6c7';c.fillRect(cx-size*.2,cy-size*.2,size*.4,size*.4);}
        if(n.kind==='boss'&&ui==='race'&&n.z-s.z>12){label('▼',p.x,p.y-h-4,15,'#fff0a2','center');}
      }
      const objects=[];
      // Todas las luminarias usan las mismas posiciones mundiales que sus reflejos.
      const spacing=root.FugaLight.stride;
      for(let z=Math.ceil((s.z-3-spacing*.5)/spacing)*spacing;z<s.z+360;z+=spacing){
        const index=z/spacing,side=index%2?-1:1;
        if(z>=s.z-3)objects.push({z,draw:()=>structure(3,project(z,side*6.89),5.1,side)});
        if(zone===1&&index%5===0){
          const tower=z+spacing*.5;
          objects.push({z:tower,draw:()=>structure(0,project(tower),37,1,s.age)});
        }
      }
      for(let z=Math.ceil((s.z-3)/21)*21;z<s.z+465;z+=21){
        const i=Math.round(z/21),side=i%2?-1:1;
        objects.push({z,draw:()=>{
          if(!zone){
            if(i%13===4)scenery(2,project(z,side*13.5),10.5);
            else scenery(i%3?0:1,project(z,side*9.2),i%3?8.4:5.2);
          }else if(zone===2){
            if(i%3===0)structure(1,project(z,side*(23+i%7)),16+Math.abs(i*7%15),side);
            else scenery(1,project(z,side*10),5.5);
          }else if(zone===3){
            if(i%3===0)structure(2,project(z,side*(20+i%9)),13+i%10,side);
            else if(i%5===0)scenery(2,project(z,side*13.5),10.5);
          }else if(zone===4&&i%5===0)structure(4,project(z,side*(29+i%6)),32,side,s.age);
        }});
      }
      for(const pack of R.repairs)if(pack.z>s.z&&pack.z<s.z+320)
        objects.push({z:pack.z,draw:()=>A.repair(c,project(pack.z,pack.x),s.age)});
      R.gates.forEach((z,i)=>{
        if(z<s.z-3||z>s.z+360)return;
        objects.push({z,draw:()=>{
          const a=project(z),b=project(z+2);
          for(let j=-6;j<6;j++)for(let row=0;row<2;row++){
            const p=row?b:a;
            c.fillStyle=(j+row)%2?'#fff3c2':'#262638';
            c.fillRect(p.x+j*p.k,p.y-2,p.k+1,Math.max(2,(a.y-b.y)*.5));
          }
          structure(5,a,17);
          if(a.k>3){
            c.save();c.font='bold '+Math.round(a.k*1.45)+'px Consolas,monospace';
            c.textAlign='center';c.fillStyle='#fff4bd';c.fillText('META 0'+(i+1),a.x,a.y-a.k*10.5);c.restore();
          }
        }});
      });
      for(const post of s.posts){
        const z=post.z,elapsed=post.hitAt===null?0:s.time-post.hitAt;
        const debrisTravel=post.hitAt!==null&&elapsed<.9?post.impactSpeed*elapsed*(1-.42*elapsed):0;
        if(z+debrisTravel<s.z-4||z>s.z+530)continue;
        objects.push({z:z+debrisTravel,draw:()=>{
          const p=project(z+debrisTravel,post.x),w=3.48*p.k,h=w*art.barrier.height/art.barrier.width;
          if(post.hitAt===null){
            c.fillStyle='#23242f67';c.beginPath();c.ellipse(p.x,p.y,w*.47,h*.11,0,0,Math.PI*2);c.fill();
            c.drawImage(art.barrier,p.x-w/2,p.y-h,w,h);
          }else if(elapsed<.9){
            for(let i=0;i<4;i++){
              const dx=(i-1.5)*(.25+elapsed*1.85)*w,jump=elapsed*(3.4-elapsed*5)*p.k;
              c.save();c.translate(p.x+dx,p.y-h*.5-jump);c.rotate((i-1.5)*elapsed*3);
              c.drawImage(art.barrier,i*art.barrier.width/4,0,art.barrier.width/4,art.barrier.height,-w/8,-h/2,w/4,h);c.restore();
            }
          }
        }});
        if(z+1.55<s.z-3)continue;
        objects.push({z:z+1.55,draw:()=>{
          const p=project(z+1.55,post.officerX),running=post.phase==='run';
          const frame=running?1+Math.floor(post.steps/1.95*8)%8:0,face=running?post.side:-post.side;
          const scale=p.k*1.76/88;
          c.fillStyle='#22202d7d';c.beginPath();c.ellipse(p.x,p.y,p.k*.28,p.k*.07,0,0,Math.PI*2);c.fill();
          c.save();c.translate(p.x,p.y);c.scale(scale*face,scale);
          c.drawImage(art.officer,frame*96,0,96,100,-48,-96,96,100);c.restore();
          if(post.phase==='alert')label('!',p.x,p.y-1.94*p.k,Math.max(8,p.k*.55),'#ffe4a0','center');
        }});
      }
      for(const z of [210,1840]){
        if(z<=s.z||z>s.z+550)continue;
        objects.push({z,draw:()=>{
          const p=project(z,-44),width=p.k*12;
          if(p.x+width/2>0&&p.x-width/2<W)root.ArcadeSceneryAnimation?.draw(c,'lighthouse',s.age,p.x,p.y,width);
        }});
      }
      const boss=s.boss;
      for(const n of [...s.cars,boss,{kind:'hero',x:s.x,z:s.z}])if(n.z>s.z-4&&n.z<s.z+860)objects.push({z:n.z,draw:()=>vehicle(n)});
      for(const g of s.grenades||[]){
        if(g.ty>s.z-3&&g.ty<s.z+220)objects.push({z:g.ty+.03,draw:()=>{
          c.save();c.beginPath();
          for(let i=0;i<=40;i++){const a=2*Math.PI*i/40,p=project(g.ty+Math.sin(a)*g.radius,g.tx+Math.cos(a)*g.radius);if(i)c.lineTo(p.x,p.y);else c.moveTo(p.x,p.y);}
          c.closePath();c.fillStyle=g.age>=g.flight+g.fuse?'#ffac5ea0':'#e32b3238';c.fill();
          c.strokeStyle=Math.sin(g.age*18)>0?'#ff917a':'#fb4644';c.lineWidth=2;c.stroke();c.restore();
        }});
        if(g.y>=s.z-2&&g.age<g.flight+g.fuse)objects.push({z:g.y,draw:()=>{
          const p=project(g.y,g.x);root.ArcadeGrenades.body(c,p.x,p.y-(g.height+.12)*p.k,g.age<g.flight?g.age*9:0,p.k*.045);
        }});
      }
      for(const shot of s.shots)if(shot.z>=s.z)objects.push({z:shot.z,draw:()=>{const p=project(shot.z,shot.x);c.fillStyle='#ffe48b';c.fillRect(p.x,p.y-p.k*.64,Math.max(2,p.k*.07),Math.max(3,p.k*.18));}});
      objects.sort((a,b)=>b.z-a.z).forEach(o=>o.draw());
      c.restore();if(ui==='ready')return;
      if(ui==='race'&&s.mode==='launch'&&s.age<2.25&&root.ArcadeStoryIllustrations?.draw(c,'fuga-intro',s.age,{w:W,h:H},2.15)){
        root.ArcadePixelCinema?.finish(c);
        label('EL FUGITIVO SE ADELANTA',480,43,20,'#fff5d7','center');return;
      }
      if(ui==='ending'){
        if(end>=.65&&root.ArcadeStoryIllustrations?.draw(c,'fuga-outro',end-.65,{w:W,h:H},2.85)){
          root.ArcadePixelCinema?.finish(c);
          label('MÓDULO DE INVISIBILIDAD',480,475,18,'#a5eeef','center');return;
        }
        root.ArcadePixelCinema?.finish(c);
        const reveal=Math.max(0,Math.min(1,(end-.65)/.45));
        c.save();c.globalAlpha=reveal;
        if(reveal>0){c.fillStyle='#101f2bdc';c.fillRect(342,50,276,150);
          root.ArcadeStorySprites?.draw(c,'modulo',end,480,161,93);
          label('MÓDULO DE INVISIBILIDAD',480,185,15,'#a5eeef','center');}c.restore();
        label('INTERCEPCIÓN CONFIRMADA',480,37,21,'#fff4cf','center');return;
      }
      if(s.mode==='launch')root.ArcadePixelCinema?.finish(c);
      A.dashboard(c,s);
      c.fillStyle='#16212ce8';c.fillRect(18,469,155,54);label('KM/H',120,508,12,'#e2c593');label(String(Math.round(s.speed*3.6)).padStart(3,'0'),30,509,36,'#fff1d3');
      c.fillStyle='#16212ce8';c.fillRect(735,468,207,55);for(const [j,key,val,color] of [[0,'CARROCERÍA',s.hp/100,'#ffb46c'],[1,'NITRO',s.nitro,'#68e4df']]){label(key,746,488+j*21,12,'#e2dfd2');c.fillStyle='#43505b';c.fillRect(827,480+j*21,101,7);c.fillStyle=color;c.fillRect(827,480+j*21,101*val,7);}
      if(s.driftSide||Math.abs(s.slip)>.18){c.fillStyle='#16212ce8';c.fillRect(18,440,155,25);label('DERRAPE '+((s.driftSide||s.slip)<0?'◀':'▶'),30,458,15,'#ffcd81');}
      if(s.mode==='launch')label('EL FUGITIVO SE ADELANTA',480,115,20,'#fff5d7','center');
    }
    return {draw};
  }root.FugaRenderer={create};
})(window);
