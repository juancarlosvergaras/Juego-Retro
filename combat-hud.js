(function(root){
  'use strict';
  // Indicadores de combate comunes a todas las misiones: retícula, impactos,
  // números de daño, dirección de los golpes, vida y munición bajas, enemigos
  // fuera de cuadro, bajas, rachas, objetivo y progreso.
  //
  // No interviene en las reglas: observa cómo cambian la vida y los disparos de un
  // fotograma a otro. Para usarlo en una misión:
  //   const hud=ArcadeCombatHud.create({canvas,host});
  //   hud.update(dt,{player,encounter,enemies,bosses:[{unit,name}],camera});  // por paso o por cuadro
  //   hud.draw(ctx,{player,encounter,enemies,bosses,camera,pointer});         // tras dibujar la escena
  //   hud.progress({value:.4,label:'PISO 8 / 20',objective:'Sube a la azotea',marks:[…]});
  const NAMES={inspector:'El Revisor',engineer:'Hollín',rifle:'Soldado',knife:'Cuchillero',turret:'Torreta',bat:'Murciélago',zombie:'Zombi',swimmer:'Buzo',jetSoldier:'Soldado volador',
    bike:'Motorista',sidecar:'Sidecar',jeep:'Todoterreno',diver:'Buzo',sub:'Minisubmarino',shark:'Tiburón',squid:'Calamar',warden:'Antidisturbios',squire:'Escudero',larva:'Cría del Soberano',armored:'Blindado del Consorcio',
    patrol:'Patrullera',gunboat:'Cañonera',drone:'Dron',sentinel:'Centinela aéreo',
    batter:'Matón',foreman:'Capataz',jet:'Aerosoldado',infected:'Infectado',robot:'Autómata',blackWolf:'Lobo Negro',gunner:'Artillero',scientist:'Doctor Varela',lizard:'Quimera',
    sedan:'Escolta',gunCar:'Coche con torreta',truck:'Camión del Consorcio',tanker:'Cisterna',
    soldado:'Soldado',granadero:'Granadero',guardia:'Antidisturbios',alien:'Alienígena',capitan:'Capitán alienígena',zombi:'Zombi soldado',obrero:'Estibador zombi',electrico:'Zombi eléctrico',centinela:'Centinela'};
  // Los vehículos y lo que nada comparten `kind` y se distinguen por `type`.
  const nameOf=unit=>NAMES[unit.kind]||NAMES[unit.type]||'Enemigo';
  const STREAK=3.2,STREAKS=['','','DOBLE','TRIPLE','CUÁDRUPLE'];
  const kit=()=>typeof module!=='undefined'&&module.exports?require('./pixel-kit.js'):root.ArcadePixelKit;
  const setting=(id,fallback)=>root.ArcadeBalance?.get?.(id)??fallback;
  const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));

  // ── Observador: convierte cambios de estado en sucesos. Puro y comprobable ──
  function createTracker(){
    let known=new WeakMap(),health=null,serial=null;
    return{
      reset(){known=new WeakMap();health=null;serial=null;},
      read({player,encounter,enemies=[],bosses=[]}){
        const events=[];
        const look=(unit,name,boss)=>{
          if(!unit||!Number.isFinite(unit.hp))return;
          const before=known.get(unit);known.set(unit,{hp:unit.hp,max:unit.maxHp});
          // Un cambio de vida máxima es un ajuste de dificultad o de fase, no un golpe.
          if(!before||before.max!==unit.maxHp||unit.hp>=before.hp)return;
          const amount=before.hp-Math.max(0,unit.hp),killed=before.hp>0&&unit.hp<=0;
          events.push({type:killed?'kill':'hit',unit,name,boss,amount,x:unit.x,y:unit.y-(unit.h||46)*.7});
        };
        // Algunos jefes también figuran en la lista de enemigos: cuentan una sola vez.
        for(const unit of enemies)if(!bosses.some(b=>b.unit===unit))look(unit,nameOf(unit),false);
        for(const {unit,name} of bosses)look(unit,name||'Jefe',true);
        const hp=encounter.hp,max=encounter.maxHp;
        if(health&&health.owner===encounter&&health.max===max&&hp<health.hp)events.push({type:'hurt',amount:health.hp-hp,direction:-(player.hitDirection||0)});
        health={owner:encounter,hp,max};
        const shots=encounter.shotSerial||0;
        if(serial&&serial.owner===encounter&&shots>serial.shots)events.push({type:'shot',slot:encounter.inventory?.selected});
        serial={owner:encounter,shots};
        return events;
      }
    };
  }
  // De dónde vino el golpe: el enemigo despierto más cercano de ese lado.
  function sourceAngle(player,direction,units){
    if(!direction)return Math.PI/2;
    let best=null,range=Infinity;
    for(const n of units){if(!n||n.hp<=0)continue;const dx=n.x-player.x,dy=n.y-player.y;if(Math.sign(dx)!==direction)continue;const d=Math.hypot(dx,dy);if(d<range&&d<700){range=d;best=Math.atan2(dy,dx);}}
    return best??(direction>0?0:Math.PI);
  }
  // Munición: 'melee', 'ok', 'low' (la cuarta parte de una recarga o menos) o 'empty'.
  function ammoState(encounter,player){
    const A=typeof module!=='undefined'&&module.exports?require('./arsenal.js'):root.ArcadeArsenal;
    const inv=encounter.inventory,slot=inv?.selected,weapon=A?.weapons[slot],form=player.form||'soldier';
    if(!weapon||form!=='soldier'&&form!=='robot')return{slot,form,state:'free',left:Infinity,pack:0,ratio:1};
    if(weapon.ammo===null)return{slot,form,state:'melee',left:Infinity,pack:0,ratio:1};
    const left=inv.ammo[slot]||0,pack=weapon.ammo||1,mag=A.magazine?.(inv,slot),change=encounter.reload?.slot===slot?encounter.reload:null;
    // Con cargador, la cuenta que importa en plena pelea es la de las balas que quedan dentro.
    if(mag&&left>0)return{slot,form,left:mag.loaded,pack:mag.size,ratio:change?clamp(change.age/change.duration):clamp(mag.loaded/mag.size),state:change?'reload':mag.loaded<=Math.max(1,Math.ceil(mag.size*.25))?'low':'ok'};
    return{slot,form,left,pack,ratio:clamp(left/pack),state:left<=0?'empty':left<=Math.max(1,Math.ceil(pack*.25))?'low':'ok'};
  }
  // Punto del borde por el que se sale hacia un objetivo fuera de cuadro (o null si se ve).
  function edgePoint(x,y,width,height,margin=20){
    if(x>=0&&x<=width&&y>=0&&y<=height)return null;
    const cx=width/2,cy=height/2,dx=x-cx,dy=y-cy,k=Math.min((cx-margin)/Math.max(1e-6,Math.abs(dx)),(cy-margin)/Math.max(1e-6,Math.abs(dy)));
    return{x:cx+dx*k,y:cy+dy*k,angle:Math.atan2(dy,dx),distance:Math.hypot(dx,dy)};
  }

  // scale: a cuánto equivale en pantalla una herida del enemigo (dano.js); 1 si la misión ya cuenta en puntos.
  function create({canvas,host=canvas?.parentElement,scale=10}={}){
    const doc=root.document,K=kit(),tracker=createTracker(),feel=root.ArcadeCombatFeel?.create()||null;
    let numbers=[],mark=null,wounds=[],streak={count:0,age:0},recoil=0,clock=0,vignette=null,feedAge=0,radioCheck=0,shownAmmo='',shownProgress='',kills=0;
    // ── Interfaz: iconos en los paneles que ya existen ──
    const el=(tag,cls,text)=>{const node=doc.createElement(tag);if(cls)node.className=cls;if(text!=null)node.textContent=text;return node;};
    const add=(parent,node,first=true)=>{if(parent&&node)first?parent.prepend(node):parent.append(node);};
    const label=(selector,icon)=>{const node=doc.querySelector(selector);if(node&&K&&!node.querySelector('.pixel-icon'))add(node,K.icon(icon,2));return node;};
    label('.health-hud .hud-label','heart');label('.jump-hud .hud-label','jump');label('.game-toolbar .arcade-lives','life');label('.game-toolbar .score-hud','coin');
    const ammoPanel=doc.querySelector('.ammo-hud'),ammoLine=doc.getElementById('ammo-count');let ammoIcon=null,ammoBar=null;
    if(ammoPanel&&ammoLine){
      ammoIcon=el('span','ammo-icon');ammoLine.before(ammoIcon);ammoBar=el('span','ammo-bar');ammoBar.append(el('i'));ammoLine.after(ammoBar);
      const fuel=doc.getElementById('fuel-value');if(fuel&&K){const icon=K.icon('fuel',1);icon.classList.add('fuel-icon');fuel.before(icon);}
    }
    const feed=el('div','combat-feed');feed.setAttribute('aria-hidden','true');host?.append(feed);
    const track=el('div','mission-progress');track.hidden=true;track.innerHTML='<span class="progress-objective" role="status"></span><span class="progress-label"></span><span class="progress-track"><i></i></span>';host?.append(track);
    const objective=track.querySelector('.progress-objective'),progressLabel=track.querySelector('.progress-label'),progressTrack=track.querySelector('.progress-track'),fill=progressTrack.querySelector('i');
    function applyScale(){doc.documentElement.style.setProperty('--hud-scale',String(setting('hud.scale',1)));feed.hidden=!setting('hud.feed',1);}
    applyScale();root.ArcadeBalance?.subscribe?.(applyScale);

    function announce(event){
      kills++;streak.count=streak.age>0?streak.count+1:1;streak.age=STREAK;
      if(!setting('hud.feed',1))return;
      const line=el('p',event.boss?'feed-boss':'');if(K)line.append(K.icon(event.boss?'alert':'skull',1));
      line.append(el('span','',event.name));
      if(streak.count>1)line.append(el('b','',STREAKS[streak.count]||'RACHA ×'+streak.count));
      feed.prepend(line);while(feed.children.length>4)feed.lastElementChild.remove();
      feedAge=4;
    }
    function reset(){tracker.reset();numbers=[];mark=null;wounds=[];streak={count:0,age:0};recoil=0;kills=0;feel?.reset();feed.replaceChildren();}

    function update(dt,state){
      clock+=dt;recoil=Math.max(0,recoil-dt*5);streak.age=Math.max(0,streak.age-dt);
      if(mark&&(mark.age+=dt)>mark.life)mark=null;
      for(const n of numbers){n.age+=dt;n.span+=dt;n.y-=dt*(30-n.age*18);n.x+=n.drift*dt;}numbers=numbers.filter(n=>n.age<.75);
      for(const w of wounds)w.age+=dt;wounds=wounds.filter(w=>w.age<.9);
      feel?.update(dt,state);
      if(feedAge>0&&(feedAge-=dt)<=0){feed.lastElementChild?.remove();if(feed.children.length)feedAge=.6;}
      for(const event of tracker.read(state)){
        if(event.type==='shot'){recoil=Math.min(1,recoil+(event.slot===4||event.slot===6?1:.45));continue;}
        if(event.type==='hurt'){wounds.push({age:0,angle:sourceAngle(state.player,event.direction,[...(state.enemies||[]),...(state.bosses||[]).map(b=>b.unit)])});continue;}
        feel?.hit(event,state);
        // Los impactos seguidos de una ráfaga se suman en el mismo número, pero solo durante medio
        // segundo: con fuego continuo cada tanda deja el suyo en vez de un total que no para.
        const recent=numbers.find(n=>n.unit===event.unit&&n.age<.16&&n.span<.5);
        if(recent){recent.amount+=event.amount;recent.kill=recent.kill||event.type==='kill';recent.age=0;}
        else numbers.push({unit:event.unit,amount:event.amount,x:event.x,y:event.y,age:0,span:0,kill:event.type==='kill',drift:(numbers.length%2?1:-1)*9});
        mark={age:0,life:event.type==='kill'?.36:.18,kill:event.type==='kill',x:event.x,y:event.y+10};
        if(event.type==='kill')announce(event);
      }
    }

    function text(c,value,x,y,color,size=9){c.font='bold '+size+'px Consolas,monospace';c.textAlign='center';c.lineWidth=3;c.lineJoin='round';c.strokeStyle='#0b1420';c.strokeText(value,x,y);c.fillStyle=color;c.fillText(value,x,y);}
    // Retícula: forma según el arma, apertura según el retroceso y el movimiento.
    function drawSight(c,x,y,state,ammo,over){
      const {player,encounter}=state,style=K.formIcon[ammo.form]?'dot':K.sightStyle[ammo.slot]||'cross';
      const empty=ammo.state==='empty',change=ammo.state==='reload',tint=empty?'#8b98a3':over?'#ff6a4d':null;
      const gap=Math.round((style==='wide'?13:style==='lock'?12:7)+recoil*7+Math.min(4,Math.abs(player.vx||0)/70)+(player.grounded?0:2));
      const piece=style==='lock'?'sight-corner':style==='blade'?'sight-blade':'sight-tick';
      if(style==='lock')for(let i=0;i<4;i++){const a=i*Math.PI/2;K.draw(c,piece,x+Math.cos(a+Math.PI*1.25)*gap,y+Math.sin(a+Math.PI*1.25)*gap,{rotate:a,tint});}
      else if(style==='blade'){K.draw(c,piece,x+7,y-7,{tint,rotate:-Math.PI/2});K.draw(c,piece,x-7,y+7,{tint,rotate:Math.PI/2});}
      else if(style!=='dot')for(let i=0;i<4;i++){const a=i*Math.PI/2;K.draw(c,piece,x+Math.sin(a)*gap,y-Math.cos(a)*gap,{rotate:a,tint});}
      K.draw(c,'sight-dot',x,y,{scale:style==='dot'?2:1,tint:tint||(style==='dot'?'#8ff0dc':null)});
      // Recarga: solo en armas lentas, donde saber cuándo vuelve a disparar importa.
      const action=encounter.weaponAction,total=action?.duration||0,left=encounter.cooldown||0;
      if(!change&&total>.35&&left>.03){const w=22,u=clamp(1-left/total);c.fillStyle='#0b1420';c.fillRect(x-w/2-1,y+gap+9,w+2,4);c.fillStyle='#f7b64c';c.fillRect(x-w/2,y+gap+10,Math.round(w*u),2);}
      if(change){const w=26;c.fillStyle='#0b1420';c.fillRect(x-w/2-1,y+gap+9,w+2,5);c.fillStyle='#f7e3a0';c.fillRect(x-w/2,y+gap+10,Math.round(w*ammo.ratio),3);}
      if(setting('hud.ammo',1)&&(empty||change||ammo.state==='low'))text(c,empty?'SIN MUNICIÓN':change?'RECARGANDO':String(ammo.left),x,y+gap+(change||total>.35&&left>.03?24:18),empty?'#ff8d73':'#ffd77a',empty||change?8:10);
    }
    function dangerFrame(width,height){
      if(vignette?.width===width&&vignette.height===height)return vignette;
      vignette=doc.createElement('canvas');vignette.width=width;vignette.height=height;const g=vignette.getContext('2d');
      const glow=g.createRadialGradient(width/2,height/2,Math.min(width,height)*.42,width/2,height/2,Math.hypot(width,height)*.56);
      glow.addColorStop(0,'rgba(190,28,24,0)');glow.addColorStop(1,'rgba(190,28,24,.85)');g.fillStyle=glow;g.fillRect(0,0,width,height);return vignette;
    }

    // Se dibuja en píxeles del lienzo, con la escena ya terminada.
    // Ningún indicador tapa a quien juega: la placa que le cae encima se vuelve casi transparente hasta que se aparta.
    const PLATES='.weapon-dock,.combat-hud,#power-wheel,.health-hud,#character-selector,#challenge-status,.route,.progress-objective,#key-hints,#context-two,.toast';let peek=0;
    function clearView(state){
      const now=Date.now();if(now<peek||!canvas.getBoundingClientRect||!doc.querySelectorAll)return;peek=now+110;
      const {player:p,camera}=state,box=canvas.getBoundingClientRect(),k=box.width/(canvas.width||1)*1,z=(state.zoom||1)*k;if(!p||!camera||!(box.width>0))return;
      const x=box.left+(p.x-camera.x)*z,y=box.top+(p.y-camera.y)*z,half=(p.w||24)*z*.6+6,tall=(p.h||46)*z+8;
      for(const plate of doc.querySelectorAll(PLATES)){const q=plate.getBoundingClientRect(),over=q.width>0&&x+half>q.left&&x-half<q.right&&y>q.top&&y-tall<q.bottom;plate.classList.toggle('see-through',over);}
    }
    function draw(c,state){
      clearView(state);
      if(!K)return;
      const {player,encounter,camera={x:0,y:0},zoom=1,enemies=[],bosses=[],pointer=null}=state,width=canvas.width,height=canvas.height;
      // `zoom` es el del encuadre cercano (frame-budget.js); la cámara ya incluye su esquina.
      const sx=x=>(x-camera.x)*zoom,sy=y=>(y-camera.y)*zoom,px=sx(player.x),py=sy(player.y);
      // La radio se aclara si el cazador pasa por detrás.
      if(--radioCheck<=0){
        radioCheck=8;const radio=doc.getElementById?.('radio');
        if(radio&&!radio.hidden&&radio.getBoundingClientRect){
          const box=radio.getBoundingClientRect(),view=canvas.getBoundingClientRect(),kx=view.width/width,ky=view.height/height,x=view.left+px*kx,y=view.top+py*ky,near=radio.classList.contains('see-through')?34:22;
          radio.classList.toggle('see-through',x+near*kx>box.left&&x-near*kx<box.right&&y>box.top&&y-62*ky<box.bottom);
        }
      }
      c.save();c.imageSmoothingEnabled=false;
      const ratio=encounter.maxHp?encounter.hp/encounter.maxHp:1;
      if(setting('hud.danger',1)&&ratio>0&&ratio<=.34){c.save();c.globalAlpha=(.24+.13*Math.sin(clock*(ratio<.18?9:5.5)))*(ratio<.18?1.35:1);c.drawImage(dangerFrame(width,height),0,0);c.restore();}
      if(setting('hud.direction',1))for(const w of wounds){
        const a=1-w.age/.9,r=44;c.save();c.translate(px,py-26);c.rotate(w.angle);c.globalAlpha=a;
        for(const [step,size] of [[-2,3],[-1,5],[0,7],[1,5],[2,3]]){c.save();c.rotate(step*.2);c.fillStyle='#0b1420';c.fillRect(r-1,-5,size+2,10);c.fillStyle='#ff5a3f';c.fillRect(r,-4,size,8);c.restore();}
        c.restore();
      }
      if(setting('hud.arrows',1)){
        // `foot`: franja inferior ocupada por el marcador, donde una flecha no se vería.
        const away=[],height=canvas.height-(state.foot||0);
        for(const n of enemies)if(n.hp>0&&(n.alert||n.kind==='road')&&Math.hypot(n.x-player.x,n.y-player.y)<(n.kind==='road'?1000:620)){const p=edgePoint(sx(n.x),sy(n.y-24),width,height,16);if(p)away.push({...p,seen:n.awareness==='sight'});}
        away.sort((a,b)=>a.distance-b.distance);
        for(const p of away.slice(0,4))K.draw(c,'chevron',p.x,p.y,{rotate:p.angle,scale:p.seen?2:1,tint:p.seen?'#ff6a4d':null,alpha:.9});
        for(const {unit} of bosses)if(unit?.active&&unit.hp>0){const p=edgePoint(sx(unit.x),sy(unit.y-34),width,height,24);if(p){K.draw(c,'chevron',p.x,p.y,{rotate:p.angle,scale:2,tint:'#ff6a4d'});K.draw(c,'skull',p.x-Math.cos(p.angle)*18,p.y-Math.sin(p.angle)*18,{scale:1});}}
      }
      feel?.draw(c,(x,y)=>[sx(x),sy(y)]);
      if(setting('hud.damage',1))for(const n of numbers){c.globalAlpha=clamp((.75-n.age)*4);text(c,String(Math.max(1,Math.round(n.amount*scale))),Math.round(sx(n.x)),Math.round(sy(n.y)),n.kill?'#ff8d5c':'#ffffff',n.kill?13:11);c.globalAlpha=1;}
      const ammo=ammoState(encounter,player),alive=encounter.hp>0&&!(player.transform>0);
      if(setting('hud.sight',1)&&alive){
        if(pointer){
          const wx=pointer.x/zoom+camera.x,wy=pointer.y/zoom+camera.y,over=[...enemies,...bosses.filter(b=>b.unit?.active).map(b=>b.unit)].some(n=>n.hp>0&&Math.abs(n.x-wx)<Math.max(20,(n.w||0)/2)&&wy<n.y+3&&wy>n.y-(n.h||48)-5);
          drawSight(c,Math.round(pointer.x),Math.round(pointer.y),state,ammo,over);
        }else if(player.aim&&!player.ladder&&!player.rope&&ammo.state!=='melee'&&player.form!=='wolf'&&player.form!=='fighter'){
          // Sin mouse: un punto a media distancia marca hacia dónde irá el disparo.
          K.draw(c,'sight-dot',px+player.aim.x*(player.swimming?118:86)*zoom,py+((player.swimming?-20:-28)+player.aim.y*(player.swimming?118:86))*zoom,{scale:1,tint:'#8ff0dc',alpha:.8});
          if(setting('hud.ammo',1)&&(ammo.state==='empty'||ammo.state==='reload'))text(c,ammo.state==='empty'?'SIN MUNICIÓN':'RECARGANDO',px,py-62,ammo.state==='empty'?'#ff8d73':'#ffd77a',8);
        }
      }
      if(mark&&setting('hud.hits',1)){
        const u=mark.age/mark.life,x=pointer?pointer.x:sx(mark.x),y=pointer?pointer.y:sy(mark.y);
        K.draw(c,'hit',x,y,{scale:mark.kill?2:1,tint:mark.kill?'#ff5a3f':null,alpha:1-u*u});
      }
      c.restore();
    }
    // Paneles de la página: basta con la cadencia del resto del marcador.
    function panels({player,encounter}){
      const ammo=ammoState(encounter,player),key=ammo.slot+'|'+ammo.form+'|'+ammo.state+'|'+Math.round(ammo.ratio*40);
      if(ammoPanel&&key!==shownAmmo){
        shownAmmo=key;ammoPanel.classList.toggle('ammo-low',ammo.state==='low');ammoPanel.classList.toggle('ammo-empty',ammo.state==='empty');
        const id=K?.formIcon[ammo.form]||K?.ammoIcon[ammo.slot];if(ammoIcon&&id&&ammoIcon.dataset.icon!==id){ammoIcon.dataset.icon=id;ammoIcon.replaceChildren(K.icon(id,2));}
        if(ammoBar){ammoBar.hidden=!Number.isFinite(ammo.left);ammoBar.firstElementChild.style.width=ammo.ratio*100+'%';}
      }
      const health=doc.querySelector('.health-hud');health?.classList.toggle('health-low',encounter.maxHp>0&&encounter.hp/encounter.maxHp<=.34&&encounter.hp>0);
    }
    function progress(info){
      const on=!!info&&!!setting('hud.progress',1);track.hidden=!on;if(!on)return;
      const key=JSON.stringify(info);if(key===shownProgress)return;
      const before=objective.textContent;shownProgress=key;
      objective.textContent=info.objective||'';progressLabel.textContent=info.label||'';fill.style.setProperty('--value',clamp(info.value||0)*100+'%');
      track.classList.toggle('progress-across',info.axis==='x');
      progressTrack.querySelectorAll('.progress-mark').forEach(m=>m.remove());
      for(const m of info.marks||[]){const pin=el('span','progress-mark'+(m.done?' done':''));pin.style.setProperty('--at',clamp(m.at)*100+'%');if(K)pin.append(K.icon(m.icon||'flag',2));progressTrack.append(pin);}
      if(info.objective&&info.objective!==before&&before){objective.classList.remove('fresh');void objective.offsetWidth;objective.classList.add('fresh');}
    }
    return{update,draw,panels,progress,reset,get kills(){return kills;},get streak(){return streak.age>0?streak.count:0;}};
  }
  const api={NAMES,createTracker,sourceAngle,ammoState,edgePoint,create};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ArcadeCombatHud=api;
})(typeof window!=='undefined'?window:globalThis);
