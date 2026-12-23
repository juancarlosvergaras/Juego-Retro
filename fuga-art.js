(function(root){
  'use strict';
  const R=root.FugaRoad;
  const paint=(c,color,x,y,w,h)=>{c.fillStyle=color;c.fillRect(Math.round(x),Math.round(y),Math.ceil(w),Math.ceil(h));};
  function text(c,str,x,y,size,color,align='center'){
    c.fillStyle=color;c.font='bold '+size+'px Consolas,monospace';c.textAlign=align;c.fillText(str,Math.round(x),Math.round(y));
  }
  // Coordenadas de la zaga en cada una de las trece poses del derrape.
  const rear=[0,-3,-6,-9,-13,-17,-21,-24,-28,-32,-37,-44,-55];
  // Cada piloto trasero tiene dos bombillas. La exterior se rompe primero.
  function tailPower(s,side){
    const wear=100-s.hp;
    return wear>=(side===(s.impacts[0]?.side||1)?20:57)?.51:1;
  }
  function damage(c,s,pose,mirror,height){
    if(s.hp>=100)return;
    c.save();c.scale(height/132,height/132);c.translate(rear[pose],0);
    const rect=(x,y,w,h,col)=>paint(c,col,x,y,w,h);
    const dark='#1b1520',steel='#817885',shine='#efcb91',wear=100-s.hp;
    const last=s.impacts.at(-1),side=(s.impacts[0]?.side||1)*mirror;
    const span=1-pose*.023;
    c.save();c.scale(span,1);
    for(let i=0;i<s.impacts.length;i++){
      const hit=s.impacts[i],d=hit.side*mirror,x=d*(17+(17*i+26)%53),y=-71+(i*13)%25;
      const hole=hit.kind==='Disparo';
      rect(x-3,y-1,7,3,shine);rect(x-2,y-3,4,6,steel);rect(x-2,y-2,5,4,dark);
      if(!hole){
        rect(x-5,y+3,12,2,dark);rect(x-6,y+5,9,1,steel);
        rect(x+4,y+1,6,2,dark);rect(x+10,y-2,4,3,dark);rect(x+13,y-3,3,1,shine);
      }
    }
    for(const d of [side,-side]){
      if(tailPower(s,d*mirror)===1)continue;
      c.save();c.scale(d,1);
      rect(53,-63,16,11,dark);rect(54,-61,6,5,'#672839');rect(61,-60,6,2,steel);
      rect(58,-57,3,2,shine);rect(66,-54,7,1,steel);
      for(let j=0;j<5;j++){rect(66+j*2,-51+j*2,6,4,dark);rect(70+j*2,-50+j*2,4,1,steel);}
      if(wear>40){
        rect(47,-44,27,11,dark);rect(54,-42,11,2,steel);rect(68,-43,9,4,'#644755');
        rect(57,-33,13,2,steel);rect(40,-29,10,2,dark);
      }
      c.restore();
    }
    if(wear>=35){
      // Vidrio roto y lamas torcidas sobre el motor.
      const offset=pose*2.5;
      for(let j=0;j<12;j++)rect(offset+side*(3+j+(j%4)), -108+j,3,1,'#cee7e1');
      for(let j=0;j<6;j++)rect(offset+side*(10-j*2),-104+j,3,1,'#e3d3bc');
      rect(-26,-82,22,4,dark);rect(-22,-78,19,2,steel);rect(-12,-76,18,2,dark);
    }
    if(wear>=62){
      rect(-36,-43,72,15,dark);rect(-33,-42,66,2,steel);
      for(let j=-30;j<=30;j+=6)rect(j,-39,2,8,'#5c4c59');
      c.save();c.translate(-side*33,-30);c.rotate(side*(.16+.018*Math.sin(s.age*28)));
      rect(side===1?0:-86,0,86,7,dark);rect(side===1?0:-85,1,85,2,steel);
      rect(side===1?7:-42,3,35,2,'#a4282b');c.restore();
    }
    c.restore();
    if(wear>=40){
      for(let j=0;j<14;j++){
        const t=(s.age*.98+j/14)%1,x=side*22+Math.sin(j*21+t*6)*(7+t*11)-mirror*s.slip*t*47;
        const y=-80-t*(wear>70?75:42),r=3+t*(wear>70?15:8);
        c.globalAlpha=(1-t)*.66;
        rect(x-r,y-r,r*2,r*1.6,wear>70?'#251e2a':'#aa9a99');
        rect(x-r*.7,y-r*1.3,r*1.3,r*1.5,wear>70?'#49404a':'#d0bdb0');
      }
      c.globalAlpha=1;
      if(wear>=80)for(let j=0;j<8;j++){
        const h=3+Math.round(5*(1+Math.sin(j*8+s.age*34)));
        rect(side*22+j*2-9,-78-h,3,h,'#ff5525');rect(side*22+j*2-9,-78-h*.55,2,h*.55,'#ffdf68');
      }
    }
    if(last&&s.time-last.at<.38){
      const t=(s.time-last.at)/.38;
      for(let j=0;j<13;j++){
        const d=last.side*mirror;
        rect(d*(62+t*(14+j*4)),-53-t*75*Math.sin(j*7)+65*t*t,2+j%4,2,j%2?'#ffe5a4':'#f87238');
      }
    }
    c.restore();
  }
  function repair(c,p,t){
    if(p.k<2.4)return;
    c.save();c.translate(p.x,p.y);c.scale(p.k/12,p.k/12);
    paint(c,'#10243299',-12,-2,24,3);c.translate(0,Math.round(Math.sin(t*4)*1.6));
    paint(c,'#0b373b',-11,-25,22,21);paint(c,'#52f2b7',-10,-24,20,19);paint(c,'#126459',-8,-22,16,15);
    for(let j=0;j<10;j++)paint(c,'#e5ffdf',j-6,-11-j,3,3);
    paint(c,'#e5ffdf',1,-20,4,6);paint(c,'#e5ffdf',2,-17,5,3);
    paint(c,'#126459',4,-20,3,3);c.restore();
  }
  function dashboard(c,s){
    const zone=s.stage,gate=R.gates[zone]||R.finish,distance=gate-s.z;
    c.save();
    paint(c,'#101c2bf0',18,17,235,72);paint(c,'#ffa95b',18,17,4,72);
    text(c,'TRAMO 0'+(zone+1)+' / 05',32,36,13,'#ffc589','left');
    text(c,R.sectors[zone].name.toUpperCase(),32,57,18,'#fff3d9','left');
    text(c,(zone===4?'PEAJE':'META 0'+(zone+1))+'  '+Math.ceil(distance)+' m',32,77,14,'#78ebdc','left');
    paint(c,'#101c2bf0',708,17,234,57);
    text(c,'DISTANCIA AL FUGITIVO',825,37,14,'#f8c68e');
    text(c,Math.ceil(Math.max(0,s.boss.z-s.z))+' m',825,63,23,'#fff1ce');
    // Mapa del próximo kilómetro, orientado hacia el sentido de la marcha.
    const x=858,y=87,w=84,h=155;
    paint(c,'#101c2bdc',x-w,y,w*2,h);paint(c,'#6394a3',x-w,y,2,h);
    c.save();c.beginPath();c.rect(x-w+3,y,w*2-6,h);c.clip();
    const start=s.z-145,at=(z,lane=0)=>[x+R.center(z)*.45+lane*1.7,y+h-(z-start)*.135];
    for(let j=0;j<2;j++){
      c.beginPath();
      for(let i=0;i<=116;i++){const a=at(start+i*10);if(i)c.lineTo(...a);else c.moveTo(...a);}
      c.strokeStyle=j?'#56707a':'#b8c0ad';c.lineWidth=j?17:21;c.stroke();
    }
    for(const post of R.gates){
      const [u,v]=at(post);paint(c,'#ffb753',u-17,v-2,34,4);
    }
    for(const n of R.repairs){const [u,v]=at(n.z,n.x);paint(c,'#63ffb0',u-2,v-2,5,5);}
    for(const n of s.cars){if(n.crash)continue;const [u,v]=at(n.z,n.x);paint(c,'#ffd4b7',u-1,v-2,3,4);}
    for(const [n,col] of [[s.boss,'#ffb04a'],[s,'#69f8ff']]){
      const [u,v]=at(n.z,n.x);
      c.fillStyle=col;c.strokeStyle='#112335';c.lineWidth=2;c.beginPath();c.moveTo(u,v-9);c.lineTo(u+7,v+6);c.lineTo(u,v+3);c.lineTo(u-7,v+6);c.closePath();c.stroke();c.fill();
    }
    c.restore();
    paint(c,'#101c2bed',276,17,408,45);
    const pct=Math.min(1,s.z/R.finish);
    text(c,(s.z/1000).toFixed(2).replace('.',',')+' / 24 KM',480,35,14,'#f9e8c5');
    paint(c,'#435364',292,46,376,5);paint(c,'#69e6cf',292,46,376*pct,5);
    for(const z of R.gates)paint(c,z>s.z?'#edac59':'#a4fce1',290+376*z/R.finish,43,5,11);
    paint(c,'#fff4cc',290+376*pct,42,4,13);
    const last=s.impacts.at(-1);
    if(s.banner>0||last&&s.time-last.at<1.25||distance<380){
      const title=s.banner>0?'META 0'+zone+'   ·   COCHE REPARADO':last&&s.time-last.at<1.25?
        last.kind.toUpperCase()+'   −'+Math.round(last.loss)+' %':zone===4?'¡ALCANZA AL FUGITIVO!':'META A '+Math.ceil(distance)+' m';
      paint(c,'#101c2bea',333,72,294,31);text(c,title,480,93,16,s.banner>0?'#89ffcf':'#ffc282');
    }
    c.restore();
  }
  root.FugaArt={damage,tailPower,rear,repair,dashboard};
})(window);
