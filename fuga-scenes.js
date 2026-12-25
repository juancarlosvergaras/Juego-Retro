(function(root){
  'use strict';
  // Planos del especial 02 (conjunto 'fuga'). Tres de los cuatro los pinta el motor de la propia
  // persecución en un lienzo aparte, con sus coches y su carretera; el último es el primer cuadro
  // de la llegada, así que del informe se pasa al juego sin corte.
  const Scenes=root.ArcadeStoryScenes;if(!Scenes)return;
  const {clamp,ease,hash,fill,glow,vignette,flash}=Scenes.tools,Road=root.FugaRoad,Stage=root.FugaStage;
  let film=null,states={};
  // El juego entrega sus imágenes ya cargadas y el dibujo de Cap.
  function prepare(art,pilot){
    const sheet=document.createElement('canvas');sheet.width=960;sheet.height=540;
    film={sheet,renderer:root.FugaRenderer.create(sheet.getContext('2d',{willReadFrequently:true}),art),cast:Stage.cast(art,pilot)};states={};
  }
  function shoot(c,v,s,zoom=1,fy=.5){
    if(!film){fill(c,v,'#2b2350','#0b0a18');return;}
    film.renderer.draw(s,{ui:false});
    const k=Math.max(v.w/960,1)*zoom,sw=v.w/k,sh=540/k;
    c.drawImage(film.sheet,(960-sw)/2,(540-sh)*fy,sw,sh,0,0,v.w,540);
  }
  const state=(id,make)=>states[id]||(states[id]=make());
  const quiet=()=>Object.assign(Road.create(),{hideHero:true,next:999});
  // Hoja de cartón del convoy, con la página arrancada: bordes rasgados, renglones y sello.
  function sheetOfLots(c,v,t){
    fill(c,v,'#20151a','#0c0709','#2a1a1c');
    for(let i=0;i<26;i++){c.fillStyle='rgba('+(i%2?'74,44,34':'28,15,14')+','+(.10+.12*hash(i)).toFixed(2)+')';c.fillRect(0,i*21+hash(i+4)*7,v.w,3+hash(i+9)*8);}
    const u=ease(clamp(t/6)),x=v.cx,y=262;
    c.save();c.translate(x,y);c.rotate(-.045+.02*u);c.scale(1+.05*u,1+.05*u);
    // Cuaderno abierto: tapa, lomo y dos páginas con grano.
    c.fillStyle='rgba(0,0,0,.5)';c.fillRect(-316,-158,660,344);c.fillStyle='#3d2320';c.fillRect(-332,-172,664,344);c.fillStyle='#5a352c';c.fillRect(-332,-172,664,5);
    for(const side of [-1,1]){const px=side<0?-320:6;const g=c.createLinearGradient(px,0,px+314,0);g.addColorStop(side<0?0:1,'#eadfc2');g.addColorStop(side<0?1:0,'#b9a985');c.fillStyle=g;c.fillRect(px,-160,314,320);
      for(let i=0;i<150;i++){c.fillStyle=i%3?'rgba(120,92,60,.10)':'rgba(255,250,230,.16)';c.fillRect(px+hash(i+side*7)*310,-160+hash(i+40)*316,2+hash(i+3)*5,1);}
      c.fillStyle='rgba(110,84,58,.45)';for(let i=0;i<9;i++)c.fillRect(px+22,-118+i*31,270,1);}
    c.fillStyle='#3a2a20';c.textAlign='left';c.font='bold 19px Consolas, monospace';
    [['06','UN LOBO','VIVO'],['07','UN REY','2 M'],['08','CENTINELA','9 M']].forEach((r,i)=>{const y0=-94+i*62;c.fillText(r[0],-296,y0);c.fillText(r[1],-244,y0);c.fillText(r[2],-92,y0);});
    ['10','11'].forEach((n,i)=>{const y0=-94+i*62;c.fillText(n,62,y0);c.fillText(i?'SUERO':'TANQUE',110,y0);c.fillText(i?'1 U':'4 M',250,y0);});
    // La hoja que falta: solo queda la tira del lomo, con el borde roto.
    c.fillStyle='rgba(30,14,10,.42)';c.beginPath();c.moveTo(0,-160);for(let i=0;i<=26;i++)c.lineTo(30+hash(i)*13+5*(i%2),-160+i*12.3);c.lineTo(0,160);c.fill();
    c.fillStyle='#f3ead0';c.beginPath();c.moveTo(-3,-160);for(let i=0;i<=26;i++)c.lineTo(20+hash(i)*13+5*(i%2),-160+i*12.3);c.lineTo(-3,160);c.fill();
    c.fillStyle='#8c7a5a';c.fillRect(-4,-160,5,320);
    c.font='bold 16px Consolas, monospace';c.fillStyle='#3a2a20';c.fillText('0',3,-94);
    const ring=ease(clamp((t-2.2)/1.3));if(ring>0){c.strokeStyle='rgba(188,34,26,.9)';c.lineWidth=5;c.beginPath();c.ellipse(12,-99,34,27,-.2,-1.2,-1.2+Math.PI*2*ring);c.stroke();}
    c.restore();
    const lamp=c.createRadialGradient(x-40+Math.sin(t*.6)*30,210,80,x,250,520);lamp.addColorStop(0,'rgba(255,214,150,.10)');lamp.addColorStop(1,'rgba(8,4,8,.92)');c.fillStyle=lamp;c.fillRect(0,0,v.w,540);
    for(let i=0;i<16;i++){const p=(t*.05+hash(i))%1;glow(c,v.w*(.25+hash(i+6)*.5)+Math.sin(t+i)*12,400-p*330,3,'255,226,170',.5*Math.sin(Math.PI*p));}
  }
  Scenes.register('fuga',{},[
    // 1 · El retén mira la carretera vacía: el coupé se borra delante de ellos.
    {id:'reten',dur:7,draw(c,t,v){
      const s=state('reten',quiet),base=3230-46*4.6;s.age=t;s.time=t;s.z=base+t*41;s.x=-1;
      s.boss.z=base+13+t*46;s.boss.x=-3.2+.35*Math.sin(t*1.3);s.boss.cloak=ease(clamp((t-2.7)/1.1));s.boss.speed=46;
      s.view={z:s.z,x:-1.2+.5*Math.sin(t*.4),lift:.6,horizon:226};shoot(c,v,s,1.12,.7);vignette(c,v,.8);}},
    // 2 · El cuaderno de lotes, con la página arrancada.
    {id:'pagina',dur:7,draw(c,t,v){sheetOfLots(c,v,t);}},
    // 3 · El Notario, en el muelle, con el módulo en la mano. El coupé desaparece a su espalda.
    {id:'notario',dur:7.4,draw(c,t,v){
      const s=state('notario',quiet),z=20410;s.age=t;s.time=t;s.z=z-11;s.x=0;s.boss.z=z;s.boss.x=2.4;s.boss.speed=0;
      const lit=ease(clamp((t-2.4)/.9));s.boss.cloak=lit*.97;s.view={z:z-1.1-.7*ease(t/7),x:.7+.2*Math.sin(t*.3),lift:.6,horizon:246};
      const who={x:-.35,z:z-.7,row:0,frame:Math.min(3,Math.max(0,Math.floor((t-1.4)*5))),facing:1};
      s.extras=film?[film.cast.clerk(who,t),film.cast.gadget({x:who.x+.82+.12*lit,z:z-.75,h:1.3+.12*lit,open:clamp((t-2)/.8),glow:.3+.7*lit},t)]:[];
      shoot(c,v,s,1.08,.75);flash(c,v,clamp(1-Math.abs(t-2.9)*4)*.28,'150,250,240');vignette(c,v,.9);}},
    // 4 · El mirador: el mismo cuadro con el que empieza la llegada.
    {id:'mirador',dur:7,draw(c,t,v){
      const s=state('mirador',()=>Road.create());if(film){s.age=t;const pose=Stage.intro(0);Stage.applyIntro(s,0,0);Object.assign(pose.hero,{time:t,look:t>.9&&t<6.2});film.cast.intro(s,pose);}
      shoot(c,v,s,1+.10*(1-ease(clamp(t/6.4))),.7);}}
  ]);
  root.ArcadeFugaScenes={prepare};
})(window);
