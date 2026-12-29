(function(root){
  'use strict';
  // Ventajas secretas: una por mundo, para siempre. Aquí viven la lista, lo que suma cada una y el
  // objeto que las guarda en pantalla; cada mundo solo dice dónde está escondida y cuándo se toca.
  const list=[
    {id:'m1',kind:'life',name:'Corazón de obra'},
    {id:'m3',kind:'ammo',name:'Cartuchera de altura'},
    {id:'m4',kind:'life',name:'Corazón de carretera'},
    {id:'m5',kind:'fuel',name:'Bombona de abismo'},
    {id:'m6',kind:'life',name:'Corazón de escaparate'},
    {id:'m7',kind:'damage',name:'Célula del vacío'},
    {id:'m8',kind:'ammo',name:'Cartuchera de Manhattan'},
    {id:'m9',kind:'life',name:'Corazón de marea'},
    {id:'m10',kind:'points',name:'Medalla del último vector'},
    {id:'quimera',kind:'damage',name:'Guantelete Quimera'},
    {id:'fuga',kind:'lives',name:'Placa de repuesto'},
    {id:'tren',kind:'guard',name:'Escudo del revisor'},
    {id:'puerto',kind:'life',name:'Corazón de cobalto'}
  ];
  const kinds=['life','ammo','fuel','power','points','guard','damage','lives'];
  const gains={life:'+10 de vida máxima',ammo:'+25 % de munición en cada recogida y compra',fuel:'+5 segundos de jetpack',power:'los poderes se recargan un 15 % antes',points:'+15 % de puntos para la tienda',guard:'+35 % de protección tras cada golpe',damage:'+10 % de daño',lives:'una vida extra cada 4.000 puntos'};
  const tones={life:'255,96,104',ammo:'255,206,110',fuel:'96,226,240',power:'130,255,248',points:'255,222,130',guard:'140,186,255',damage:'255,140,96',lives:'220,228,255'};
  const byId=Object.fromEntries(list.map(s=>[s.id,s]));
  const clean=raw=>Array.isArray(raw)?list.filter(s=>raw.includes(s.id)).map(s=>s.id):[];
  const has=(profile,id)=>!!profile?.secrets?.includes(id);
  function total(profile){const out=Object.fromEntries(kinds.map(k=>[k,0]));for(const id of clean(profile?.secrets))out[byId[id].kind]++;return out;}
  // Lo que consultan la munición, los puntos y la dificultad sin conocer el perfil.
  let active=total(null);
  function set(profile){active=total(profile);return active;}
  const ammo=n=>n===null||n===undefined?n:Math.round(n*(1+.25*active.ammo)),points=()=>1+.15*active.points,guard=()=>1+.35*active.guard;
  function grant(profile,id){if(!byId[id]||has(profile,id))return false;profile.secrets=clean([...(profile.secrets||[]),id]);set(profile);return true;}
  const message=id=>{const s=byId[id];return 'VENTAJA SECRETA · '+s.name+': '+gains[s.kind]+', para siempre';};

  // ── En pantalla ──
  const RECTS={andamio:[0,0,84,150],globo:[84,0,150,128],rejilla0:[234,0,58,62],rejilla1:[292,0,58,62],rejilla2:[350,0,58,62],cofre:[408,0,78,72],gancho:[486,0,56,84],portico:[542,0,190,292]};
  let art=null;
  function images(){if(!art&&root.Image){art={};for(const [k,src] of [['items','assets/sprites/secretos.webp'],['hides','assets/sprites/secretos-escondites.webp']]){art[k]=new root.Image();art[k].src=src;}}return art;}
  const ready=img=>img?.complete&&img.naturalWidth;
  const smooth=u=>{u=Math.max(0,Math.min(1,u));return u*u*(3-2*u);};
  function hide(c,name,x,y,{scale=1,alpha=1,flip=1,rotate=0}={}){
    const img=images()?.hides,r=RECTS[name];if(!ready(img)||!r)return;c.save();c.imageSmoothingEnabled=false;c.globalAlpha*=alpha;c.translate(Math.round(x),Math.round(y));if(rotate)c.rotate(rotate);c.scale(flip*scale,scale);c.drawImage(img,...r,-Math.round(r[2]/2),-r[3],r[2],r[3]);c.restore();
  }
  function halo(c,x,y,r,tone,alpha){const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,'rgba('+tone+','+alpha+')');g.addColorStop(.45,'rgba('+tone+','+alpha*.38+')');g.addColorStop(1,'rgba('+tone+',0)');c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);}
  /** Objeto de un mundo. `near` va de 0 (solo un destello suelto) a 1 (a la vista, girando con luz). */
  function create(id,profile){
    const s=byId[id];if(!s)return null;images();
    const state={id,kind:s.kind,name:s.name,time:0,near:0,taken:has(profile,id)?9:-1,x:0,y:0};
    return{state,
      get found(){return state.taken>=0;},
      get gone(){return state.taken>2.2;},
      /** distance: del jugador al objeto; reveal: desde dónde empieza a verse. */
      tick(dt,distance=1e9,reveal=190){state.time+=dt;if(state.taken>=0)state.taken+=dt;const goal=distance<reveal?1:0;state.near+=(goal-state.near)*Math.min(1,dt*4);},
      take(){if(state.taken>=0||!grant(profile,id))return false;state.taken=0;state.near=1;return true;},
      message:()=>message(id),
      draw(c,x,y,size=40){
        const img=images()?.items,t=state.time,tone=tones[s.kind];if(!ready(img)||state.taken>2.2)return;state.x=x;state.y=y;
        c.save();c.imageSmoothingEnabled=false;
        if(state.taken<0){
          // Un destello breve cada pocos segundos es la única pista a distancia.
          const wink=Math.max(0,1-Math.abs(t%3.6-.3)/.3)*(1-state.near);if(wink>0){c.fillStyle='rgba('+tone+','+.85*wink+')';const n=Math.round(1+3*wink);c.fillRect(Math.round(x)-n,Math.round(y),n*2+1,1);c.fillRect(Math.round(x),Math.round(y)-n,1,n*2+1);}
          if(state.near>.02){
            const bob=Math.sin(t*2.4)*3,pulse=.8+.2*Math.sin(t*4.1);c.save();c.globalCompositeOperation='screen';halo(c,x,y+bob,size*1.25,tone,.5*state.near*pulse);c.restore();
            c.globalAlpha*=state.near;const f=Math.floor(t*20)%24;c.drawImage(img,f*48,kinds.indexOf(s.kind)*48,48,48,Math.round(x-size/2),Math.round(y+bob-size/2),size,size);
            for(let i=0;i<5;i++){const u=(t*.55+i/5)%1,a=i*2.4+t*.7;c.globalAlpha=state.near*(1-u)*.9;c.fillStyle='rgb('+tone+')';c.fillRect(Math.round(x+Math.cos(a)*size*.5),Math.round(y+size*.4-u*size*.95),2,2);}
          }
        }else{
          // Al recogerlo sube girando más deprisa, crece y se deshace en chispas.
          const u=state.taken/2.2,rise=smooth(u)*size*1.5,grow=size*(1+.5*smooth(u*2)),fade=1-smooth((u-.7)/.3);
          c.save();c.globalCompositeOperation='screen';halo(c,x,y-rise,size*(1.4+u),tone,.75*fade);c.restore();
          c.globalAlpha*=fade;const f=Math.floor(t*20+state.taken*state.taken*26)%24;c.drawImage(img,f*48,kinds.indexOf(s.kind)*48,48,48,Math.round(x-grow/2),Math.round(y-rise-grow/2),Math.round(grow),Math.round(grow));
          for(let i=0;i<26;i++){const a=i*2.39996,r=size*(.3+1.7*smooth(u*1.3))*(.55+.45*((i*7)%5)/4),n=i%3?2:3;c.fillStyle=i%4?'rgb('+tone+')':'#fff6d8';c.fillRect(Math.round(x+Math.cos(a)*r),Math.round(y-rise*.7+Math.sin(a)*r+u*u*size*.7),n,n);}
        }
        c.restore();
      }};
  }
  /** Recoge el objeto y reparte su ventaja al momento. Cada mundo decide la distancia. */
  function hold({id,profile,player,encounter,notify,play,save,retune}){
    const item=create(id,profile);
    return{item,get found(){return item.found;},get gone(){return item.gone;},
      step(dt,distance,touch=34,reveal=190){
        item.tick(dt,distance,reveal);if(item.found||distance>touch||!item.take())return false;
        const P=root.ArcadeProgression;
        if(player&&encounter&&P){if(Number.isFinite(player.shield))profile.shield=player.shield;P.apply(profile,player,encounter);}
        retune?.();notify?.(item.message());play?.('heal',{gain:.5});play?.('orbital',{gain:.3});save?.();return true;
      },draw:item.draw};
  }
  /** Escondite en un mundo con suelo: decorado, objeto y, si hace falta, una rejilla que romper. */
  function spot({x,y,touch=34,reveal=170,size=38,prop=null,cable=null,grate:bars=null,...rest}){
    const h=hold(rest),blows=new WeakSet(),max=bars?.max||0;let hits=h.found?max:0,shake=0;
    function strike(){if(hits>=max)return false;hits++;shake=.28;rest.play?.(hits>=max?'steelTear':'coverHit',{gain:.35});return true;}
    return{hold:h,x,y,strike,get open(){return hits>=max;},get hits(){return hits;},
      update(dt,p,e){
        shake=Math.max(0,shake-dt);const px=p.x,py=p.y-(p.crouching?14:24),d=Math.hypot(px-x,py-y);
        if(hits<max){
          for(const b of e?.bullets||[])if(!b.enemy&&!blows.has(b)&&Math.abs(b.x-x)<30&&Math.abs(b.y-y)<34){blows.add(b);strike();}
          const a=e?.weaponAction;if(a?.melee&&!blows.has(a)&&d<(a.melee.range||0)+34){blows.add(a);strike();}
          for(const n of e?.explosions||[])if(!blows.has(n)&&Math.hypot(n.x-x,n.y-y)<(n.radius||50)){blows.add(n);strike();}
        }
        h.step(dt,hits>=max?d:1e9,touch,reveal);
      },
      draw(c,ox=0,oy=0){
        if(cable){c.save();c.fillStyle='#2a2630';c.fillRect(Math.round(x+ox)-1,Math.round(cable[0]+oy),3,cable[1]-cable[0]);c.fillStyle='#8d8a92';c.fillRect(Math.round(x+ox),Math.round(cable[0]+oy),1,cable[1]-cable[0]);c.restore();}
        if(prop)hide(c,prop.name,(prop.x??x)+ox,prop.y+oy,prop);
        if(max)grate(c,x+ox,y+31+oy,hits,max,shake);
        if(hits>=max)h.draw(c,x+ox,y+oy,size);
      }};
  }
  /** Rejilla de pared: aguanta `max` golpes. Se abre y deja ver lo que guarda. */
  function grate(c,x,y,hits,max,shake=0,scale=1){hide(c,'rejilla'+(hits>=max?2:hits?1:0),x+Math.sin(shake*70)*shake*9,y,{scale});}
  const api={list,kinds,gains,clean,has,total,set,ammo,points,guard,grant,message,create,hold,spot,hide,grate,images,RECTS};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ArcadeSecrets=api;
})(typeof window!=='undefined'?window:globalThis);
