(function(root){
  'use strict';
  // Vida del Distrito Quimera: mobiliario que se rompe, fauna del muelle, trabajadores que huyen y
  // salpicaduras de los pasos. Solo dibujo: lee `state.fixtures` y la cola de efectos de quimera.js.
  // `build(Q, tema)` crea la vida de otro nivel: sus muebles, su fauna y dónde hay charcos.
  function build(Q,theme={}){
  const W=960,TOP=90,INDOORS=6560,thing=f=>Q.thing(f),puddled=theme.wet||(x=>x<=INDOORS);
  // Recorte en quimera-mobiliario.webp (x, y, ancho, alto de cada estado) y punto de apoyo.
  const cells={cask:[0,0,84,80,42,72],fish:[252,0,116,72,58,62],hydrant:[600,0,76,82,38,74],vending:[0,82,110,150,55,140],
    generator:[330,82,136,104,68,92],tank:[0,232,112,160,56,148],van:[0,392,310,170,155,152],...theme.cells};
  const debris={cask:['#b0713a','#8a5630','#d6975a'],fish:['#cfe6f2','#a9c8dc','#b07a48'],hydrant:['#cf3f31','#a33430','#e2b654'],vending:['#9fdcf0','#e05a44','#f0c05a','#7fcf8a'],
    generator:['#d8a03a','#5f5b68','#a87830'],tank:['#a8f0c0','#6fd08e','#5e7276'],van:['#77808f','#a9c6d8','#565b68'],...theme.debris};
  const wet={cask:'#b4384e',fish:'#cfe4f4',hydrant:'#bcd9f6',tank:'#8dfa9c',...theme.splash};
  const gullSpots=theme.birds||[610,640,1165,1200,1225,1890,2345,2380,3120,3560,3600,4395,4430,5190,5225,5770,6240,6275];
  const ratSpots=theme.rats||[760,1420,2010,2660,3300,4020,4540,5010,5630,6120,6700,7060,7440];
  const fleeing=theme.fleeing||[1,4,8,10,14];
  const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),hash=n=>{const v=Math.sin(n*91.7+3.1)*43758.5453;return v-Math.floor(v);};

  function create(c,art,{sx,add,say,ring,smoke,halo,light}){
    let s=null,time=0,gulls=[],rats=[],runners=[],arcs=[],stride=new Map(),wave=-1,last=null;
    function reset(){
      gulls=gullSpots.map((x,i)=>({x,y:236+hash(i)*52,z:0,face:hash(i+40)>.5?1:-1,fly:0,delay:hash(i+9)*.22,gone:false}));
      rats=ratSpots.map((x,i)=>({x,y:232+hash(i+3)*14,dir:0,t:0}));runners=[];arcs=[];stride=new Map();wave=-1;
    }
    const scare=(x,radius)=>{for(const g of gulls)if(!g.fly&&!g.gone&&Math.abs(g.x-x)<radius){g.fly=.001;g.dir=g.x<x?-1:1;}for(const r of rats)if(!r.dir&&Math.abs(r.x-x)<radius)r.dir=r.x<x?-1:1;};
    // ── Efectos al golpear y al romper ──
    function burst(type,f){
      if(type!=='wear'&&type!=='wreck')return false;
      const r=Math.random,all=type==='wreck',kind=thing(f),big=kind==='van'?2:1,tones=debris[f.kind],n=(all?22:f.worse?12:5)*big,w=Q.fixtures[f.kind].width;
      for(let i=0;i<n;i++)add({type:'chip',x:f.x+(r()-.5)*w*.8,y:f.y+(r()-.5)*8,z:f.z*(.3+r()*1.3),vx:(r()-.5)*(all?420:240)+(f.dir||0)*60,vz:70+r()*(all?330:200),g:760,life:.8+r()*.7,size:(3+r()*6)*(all?1.15:.8),spin:(r()-.5)*22,color:tones[i%tones.length]});
      if(wet[f.kind])for(let i=0;i<(all?26:7);i++)add({type:'drop',x:f.x+(r()-.5)*w*.6,y:f.y,z:f.z*(.4+r()),vx:(r()-.5)*300,vz:80+r()*260,g:760,life:1,color:wet[f.kind]});
      if(kind==='van'&&!theme.calm?.[f.kind]||kind==='generator'||kind==='vending')for(let i=0;i<(all?16:5);i++)add({type:'spark',x:f.x+(r()-.5)*w*.7,y:f.y,z:f.z,vx:(r()-.5)*420,vz:60+r()*260,g:700,life:.3+r()*.4,color:i%2?'#ffc46a':'#d8f2ff'});
      if(all){
        say('+'+f.score,f.x,f.y,f.z*2+16,'#ffe08b',18,1);scare(f.x,520);
        for(let i=0;i<5*big;i++)add({type:'smoke',x:f.x+(r()-.5)*w,y:f.y,z:8,vx:(r()-.5)*70,vz:20+r()*24,life:.6+r()*.4,size:.3+r()*.3,pale:true});
        if(kind==='generator'){ring(f.x,f.y,170,'#a8e4ff',.5);light(f.x,f.y+TOP-40,420,3,.6);for(const n of s.enemies)if(Math.abs(n.x-f.x)<180&&Math.abs(n.y-f.y)<66)arcs.push({x:f.x,y:f.y-40,to:n,age:0});arcs.push({x:f.x,y:f.y-40,tx:f.x-70,ty:f.y,age:0},{x:f.x,y:f.y-40,tx:f.x+80,ty:f.y+6,age:0});}
        if(kind==='tank')light(f.x,f.y+TOP-50,300,theme.tankTone||2,.6);
        if(kind==='van'&&!theme.calm?.[f.kind])add({type:'blast',x:f.x+80,y:f.y,z:62,life:.6,size:.8});
      }
      return true;
    }
    function update(state,dt){
      if(last!==state){last=state;reset();}s=state;time+=dt;const p=s.player;
      if(Math.abs(p.vx||0)||p.stepping||p.attack||p.roll)scare(p.x,150);
      for(const g of gulls)if(g.fly){g.fly+=dt;const t=g.fly-g.delay;if(t>0){g.face=g.dir;g.x+=g.dir*(90+150*Math.min(1,t))*dt;g.z+=(70+90*Math.min(1,t))*dt;if(t>5)g.gone=true;}}
      gulls=gulls.filter(g=>!g.gone);
      for(const r of rats)if(r.dir&&r.t<4){r.t+=dt;r.x+=r.dir*(170+40*Math.sin(r.t*9))*dt;}
      rats=rats.filter(r=>r.t<4);
      if(s.locked&&wave!==s.wave){wave=s.wave;if(fleeing.includes(wave)){const dir=wave%2?1:-1;for(let i=0;i<3;i++)runners.push({x:dir>0?s.cam-80-i*104-hash(i+wave)*46:s.cam+W+80+i*104+hash(i+wave)*46,y:278+i*8,dir,t:hash(i+wave)*2});}}
      for(const r of runners){r.t+=dt;r.x+=r.dir*300*dt;}runners=runners.filter(r=>r.x>s.cam-400&&r.x<s.cam+W+400);
      for(const a of arcs)a.age+=dt;arcs=arcs.filter(a=>a.age<.7);
      // Cada pisada en la calle mojada levanta agua.
      for(const a of [p,...s.enemies]){
        if(!a.stepping||a.z>0||!puddled(a.x))continue;const half=Math.floor(a.stride*2),key=a===p?0:a.id;if(stride.get(key)===half)continue;stride.set(key,half);
        ring(a.x+a.face*8,a.y,15,'#8fa4d8',.45,true);for(let i=0;i<3;i++)add({type:'drop',x:a.x+a.face*8,y:a.y,z:1,vx:(Math.random()-.5)*90,vz:40+Math.random()*60,g:760,life:.4,color:'#b8c9f0'});
      }
      for(const f of s.fixtures){
        if(Math.abs(f.x-s.cam-W/2)>680)continue;const kind=thing(f),calm=theme.calm?.[f.kind],old=f.brokenAt==null?0:s.age-f.brokenAt,chance=rate=>Math.random()<rate*dt,r=Math.random;
        if(f.kind==='hydrant'&&f.hp<=0&&old<Q.JET){for(let i=0;i<2;i++)add({type:'drop',x:f.x+(r()-.5)*10,y:f.y+(r()-.5)*6,z:60+r()*60,vx:(r()-.5)*170,vz:60+r()*130,g:620,life:1.2,color:'#d4e8fb'});}
        else if(kind==='generator'&&!calm&&f.hp>0){if(chance(4))add({type:'smoke',x:f.x+36,y:f.y,z:78,vx:8,vz:34,life:.8,size:.16,pale:true});}
        else if(f.hp<=0&&(kind==='generator'||kind==='van')&&!(calm&&kind==='van')&&old<40){if(chance(5))add({type:'smoke',x:f.x+(kind==='van'?84:-8)+(r()-.5)*20,y:f.y,z:54,vx:10,vz:46,life:1.2,size:.34});}
        if((kind==='vending'||kind==='generator')&&Q.fixtureStage(f)&&old<12&&chance(f.hp>0?2:4))for(let i=0;i<4;i++)add({type:'spark',x:f.x+(r()-.5)*30,y:f.y,z:50+r()*30,vx:(r()-.5)*150,vz:r()*130,g:600,life:.4,color:i%2?'#ffd28a':'#cfeaff'});
        if(f.roll&&chance(30))add({type:'smoke',x:f.x,y:f.y,z:3,vx:-Math.sign(f.roll.vx)*30,vz:12,life:.35,size:.18,pale:true});
      }
    }
    // ── Muebles ──
    function puddle(f,tone,rim,age,rx,ry){
      const u=1-(1-clamp(age/1.1))**3;c.save();c.translate(sx(f.x),f.y+TOP+4);
      const edge=k=>{c.beginPath();for(let i=0;i<=26;i++){const a=i*Math.PI/13,n=1+.09*Math.sin(i*2.3+f.id)+.06*Math.sin(i*4.7);c.lineTo(Math.cos(a)*rx*u*k*n,Math.sin(a)*ry*u*k*n);}c.closePath();};
      c.globalAlpha=.5;c.fillStyle=tone;edge(1);c.fill();c.globalAlpha=.4;edge(.82);c.fill();c.globalAlpha=.55;c.strokeStyle=rim;c.lineWidth=1.3;
      for(let i=0;i<3;i++){const g=(time*.5+i/3)%1;c.globalAlpha=.45*(1-g);c.beginPath();c.ellipse((i-1)*rx*.3,0,rx*.5*g*u,ry*.5*g*u,0,0,7);c.stroke();}c.restore();
    }
    // Lo que se derrama va pegado al suelo, por debajo de todas las figuras.
    function ground(){
      for(const f of s.fixtures){
        if(f.hp>0||Math.abs(f.x-s.cam-W/2)>700)continue;const age=s.age-f.brokenAt,spill=theme.spills?.[f.kind];
        if(spill)puddle(f,spill[0],spill[1],age,spill[2],spill[3]);else if(f.kind==='cask')puddle(f,'#5c1a30','#d8788a',age,44,12);else if(f.kind==='hydrant')puddle(f,'#4a6a96','#d4e8fb',age*.5,104,27);
        else if(f.kind==='tank')puddle(f,'#2f9a52','#c8ffd0',age,92,24);else if(f.kind==='fish')puddle(f,'#7fa2be','#eef8ff',age,58,14);
      }
    }
    function fixture(f){
      const [a,b,w,h,ox,oy,sheet='fixtures']=cells[f.kind],pic=art[sheet],kind=thing(f),k=Q.floorScale(f.y),x=sx(f.x),y=f.y+TOP,stage=Q.fixtureStage(f),dt=s.age-f.hitAt,jolt=dt<.24&&f.hp>0?Math.sin(dt*85)*(kind==='van'?2:3.4)*(1-dt/.24):0,hum=kind==='generator'&&!theme.calm?.[f.kind]&&f.hp>0?Math.sin(time*46)*.6:0,half=Q.fixtures[f.kind].width*.52*k,age=f.brokenAt==null?0:s.age-f.brokenAt;
      if(f.roll){
        const r=f.roll;
        if(Q.fixtures[f.kind].rolls){
          // Lo que lleva ruedas no da tumbos: traquetea y se inclina hacia delante.
          c.save();c.translate(x,y);c.fillStyle='#05060e90';c.beginPath();c.ellipse(0,1,half,7*k,0,0,7);c.fill();c.translate(0,-Math.abs(Math.sin(r.t*26))*3);c.rotate(.05*Math.sign(r.vx)+Math.sin(r.t*31)*.025);c.drawImage(pic,a+w*stage,b,w,h,-ox*k,-oy*k,w*k,h*k);c.restore();return;
        }
        const hop=Math.abs(Math.sin(r.t*8))*13*Math.max(.25,1-r.t*.5);c.fillStyle='#05060e90';c.beginPath();c.ellipse(x,y,25*k,6*k,0,0,7);c.fill();
        c.save();c.translate(x,y-27*k-hop);c.rotate(r.t*11*Math.sign(r.vx));c.scale(k,k);c.drawImage(pic,a+w*stage,b,w,h,-ox,-oy+27,w,h);c.restore();return;
      }
      c.fillStyle='rgba(5,6,14,'+(stage===2?.4:.6)+')';c.beginPath();c.ellipse(x,y+1,half,kind==='van'?17:7*k,0,0,7);c.fill();
      if(stage<2){c.save();c.globalAlpha=.17;c.translate(x,y+2);c.scale(k,-k*.6);c.drawImage(pic,a+w*stage,b,w,h,-ox,-oy,w,h);c.restore();}
      c.drawImage(pic,a+w*stage,b,w,h,Math.round(x-ox*k+jolt),Math.round(y-oy*k+hum),w*k,h*k);
      if(f.kind==='tank'&&stage<2){c.save();c.fillStyle='#d8ffd6';for(let i=0;i<8;i++){const u=(time*(.22+hash(i+f.id)*.2)+hash(i*3+f.id))%1;c.globalAlpha=.7*Math.sin(Math.PI*u);c.beginPath();c.arc(x+(hash(i*7+f.id)-.5)*38*k+Math.sin(time*3+i)*2,y-(30+u*82)*k,1+hash(i)*1.8,0,7);c.fill();}c.restore();}
      if(f.kind==='vending'&&stage<2){const flick=stage&&Math.sin(time*31+f.id)>.3?.1:.34;halo(c,3,x-8*k,y-68*k,64,flick);}
      if(f.kind==='generator'&&stage<2)halo(c,Math.floor(time*2)%2?2:1,x+22*k,y-44*k,16,.7);
      if(f.kind==='van'&&stage===1&&Math.floor(time*3)%2){halo(c,4,x+108*k,y-44*k,40,.9);halo(c,4,x-118*k,y-40*k,34,.8);}
      if(f.kind==='hydrant'&&stage===2&&age<Q.JET)jet(x,y-20*k,age);
      if(f.kind==='fish'&&stage===2&&age>=0)for(let i=0;i<5;i++){
        const t=Math.max(0,age-i*.05),calm=clamp(1-t/7),beat=t*(5+hash(i+f.id)*3),hop=t<.5?Math.sin(Math.PI*t/.5)*46:Math.abs(Math.sin(beat))*13*calm,px=x+(i-2)*(12+17*clamp(t*2))+Math.sin(beat*.5)*5*calm,py=y+6+(i%3)*7;
        c.fillStyle='#05060e80';c.beginPath();c.ellipse(px,py,10,2.5,0,0,7);c.fill();c.drawImage(art.fauna,calm>0?Math.floor(beat*1.3)%4*44:0,26,44,26,Math.round(px-22),Math.round(py-20-hop),44,26);
      }
    }
    function jet(x,y,age){
      const force=Math.min(1,age*6)*clamp((Q.JET-age)/1.3),height=118*force+5*Math.sin(time*19);if(force<=0)return;
      c.save();const body=c.createLinearGradient(0,y-height,0,y);body.addColorStop(0,'rgba(226,240,255,.12)');body.addColorStop(.3,'rgba(206,228,250,.6)');body.addColorStop(1,'rgba(160,198,236,.85)');c.fillStyle=body;
      c.beginPath();c.moveTo(x-7,y);for(let i=1;i<=8;i++){const u=i/8;c.lineTo(x-7-13*u*u+Math.sin(time*24+i*1.4)*2.4*u,y-height*u);}for(let i=8;i>=1;i--){const u=i/8;c.lineTo(x+7+13*u*u+Math.sin(time*22+i*1.7)*2.4*u,y-height*u);}c.lineTo(x+7,y);c.fill();
      c.strokeStyle='#f4fbff';c.lineWidth=1.6;for(let i=0;i<9;i++){const u=(time*2.4+i/9)%1,o=(hash(i)-.5)*(12+22*u*u);c.globalAlpha=.85*(1-u*.7);c.beginPath();c.moveTo(x+o,y-height*u);c.lineTo(x+o*1.08,y-height*Math.min(1,u+.13));c.stroke();}
      // Corona de agua que cae a los lados.
      for(let i=0;i<14;i++){const u=(time*1.5+hash(i*5))%1,d=i%2?1:-1,ox=d*(8+(22+hash(i)*26)*u),oy=y-height*(.97-1.05*u*u);c.globalAlpha=.75*(1-u);c.beginPath();c.moveTo(x+ox,oy);c.lineTo(x+ox-d*3,oy-7);c.stroke();}
      c.restore();
    }
    // ── Fauna y gente ──
    const gullAt=(g,frame)=>{const x=sx(g.x),y=g.y+TOP;c.save();c.translate(Math.round(x),Math.round(y-g.z));c.scale(g.face,1);c.drawImage(art.fauna,frame*44,52,44,34,-21,-24,44,34);c.restore();};
    function perched(g){const x=sx(g.x);c.fillStyle='#05060e70';c.beginPath();c.ellipse(x,g.y+TOP,8,2,0,0,7);c.fill();const nod=Math.floor(time*1.3+hash(g.x)*9)%5===0;c.save();if(nod)c.translate(0,1);gullAt(g,0);c.restore();}
    function rat(r){const x=sx(r.x),run=r.dir&&r.t>0;c.fillStyle='#05060e70';c.beginPath();c.ellipse(x,r.y+TOP,12,2.4,0,0,7);c.fill();c.save();c.translate(Math.round(x),r.y+TOP);c.scale((r.dir||(hash(r.x)>.5?1:-1))*.86,.86);c.drawImage(art.fauna,run?Math.floor(r.t*18)%4*44:0,0,44,26,-20,-21,44,26);c.restore();}
    function runner(r){if(theme.runner)return theme.runner(c,art,r,sx(r.x),r.y+TOP);const [fx,fy,fw,fh,pivot,face]=root.WORKER_RUN_FRAMES[Math.floor(r.t*13)%8],m=.27*.86,x=sx(r.x);c.fillStyle='#05060e80';c.beginPath();c.ellipse(x,r.y+TOP,17,4,0,0,7);c.fill();c.save();c.translate(x,r.y+TOP);c.scale(face*r.dir,1);c.drawImage(art.workers,fx,fy,fw,fh,-pivot*m,-fh*m,fw*m,fh*m);c.restore();}
    const near=(x,m)=>x>s.cam-m&&x<s.cam+W+m;
    // Piezas que se ordenan por carril junto a las figuras.
    function things(){
      return[...s.fixtures.filter(f=>near(f.x,170)).map(f=>[f.hp<=0?f.y-6:f.y,fixture,f]),...gulls.filter(g=>g.fly<=g.delay&&near(g.x,30)).map(g=>[g.y,perched,g]),
        ...rats.filter(r=>near(r.x,30)).map(r=>[r.y,rat,r]),...(theme.runner||root.WORKER_RUN_FRAMES?runners.map(r=>[r.y,runner,r]):[])];
    }
    // Por encima de la calle: aves en vuelo y descargas.
    function over(){
      for(const g of gulls)if(g.fly>g.delay)gullAt(g,1+[0,1,2,1][Math.floor((g.fly+hash(g.x))*11)%4]);
      c.save();c.globalCompositeOperation='lighter';c.lineCap='round';
      for(const a of arcs){const tx=a.to?a.to.x:a.tx,ty=a.to?a.to.y-(a.to.z||0)-38:a.ty,seed=Math.floor(time*32);for(const [w,tone]of [[6,'rgba(80,150,255,.45)'],[2,'#eafaff']]){c.lineWidth=w;c.strokeStyle=tone;c.globalAlpha=clamp((.7-a.age)*4);c.beginPath();for(let i=0;i<=8;i++){const u=i/8,j=i%8?22:0;c.lineTo(sx(a.x+(tx-a.x)*u)+(hash(seed+i*3+a.x)-.5)*j,a.y+(ty-a.y)*u+TOP+(hash(seed*2+i*5+a.x)-.5)*j);}c.stroke();}}
      c.restore();
    }
    function lighting(glow){
      for(const f of s.fixtures){if(!near(f.x,200)||f.roll)continue;theme.glow?.(f,glow,sx(f.x),f.y+TOP,Q.fixtureStage(f)<2);const x=sx(f.x),y=f.y+TOP,on=Q.fixtureStage(f)<2,age=f.brokenAt==null?9:s.age-f.brokenAt;
        if(f.kind==='vending'&&on)glow(x,y-50,150,3,Q.fixtureStage(f)&&Math.sin(time*31+f.id)>.3?.2:.55);
        if(f.kind==='tank')glow(x,y-(on?70:10),on?170:130,2,on?.55:.35);
        if(f.kind==='generator'&&on)glow(x,y-40,100,1,.3);
        if(f.kind==='van'&&Q.fixtureStage(f)===1&&Math.floor(time*3)%2)glow(x,y-30,210,4,.5);
        if(thing(f)==='generator'&&!on&&age<1.2)glow(x,y-40,240,3,(1.2-age)*hash(Math.floor(time*30)));}
    }
    return{update,burst,ground,things,over,lighting,scare,counts:()=>({gulls:gulls.length,rats:rats.length,runners:runners.length,arcs:arcs.length})};
  }
  return{cells,gullSpots,ratSpots,fleeing,create};
  }
  const api=build(root.ArcadeQuimera||(typeof module!=='undefined'&&module.exports?require('./quimera'):null));api.build=build;
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ArcadeQuimeraLife=api;
})(typeof window!=='undefined'?window:globalThis);
