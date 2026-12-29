(function(root){
  'use strict';
  // El trazo de «La Velada»: curvas que pasan por sus puntos, contorno exterior grueso, líneas interiores finas del color
  // de cada tela y sombreado de dos tonos con filo de luz. Las piezas quietas se pintan una vez y se reutilizan.
  const LINE='#1d1029',TAU=Math.PI*2,{sin,cos,max,min,abs,PI,floor,hypot,atan2}=Math;
  const clamp=(v,a=0,b=1)=>max(a,min(b,v)),lerp=(a,b,t)=>a+(b-a)*t,ease=t=>{t=clamp(t);return t*t*(3-2*t);},hash=n=>{const s=sin(n*127.1+311.7)*43758.5453;return s-floor(s);};
  const back=t=>{t=clamp(t);const k=1.9;return 1+(k+1)*(t-1)**3+k*(t-1)**2;};

  // ── Curvas ──
  /** Curva que pasa por los puntos. Un tercer valor 1 deja la esquina viva. Devuelve un Path2D. */
  function curve(pts,closed=true){
    const p=new root.Path2D(),n=pts.length,at=i=>closed?pts[(i+n)%n]:pts[clamp(i,0,n-1)];p.moveTo(pts[0][0],pts[0][1]);
    for(let i=0;i<(closed?n:n-1);i++){const a=at(i-1),b=at(i),c=at(i+1),d=at(i+2),k=1/6,l=hypot(c[0]-b[0],c[1]-b[1]),q=(u,v)=>{const m=hypot(v[0]-u[0],v[1]-u[1])||1,f=min(1,l*2.1/m);return[(v[0]-u[0])*k*f,(v[1]-u[1])*k*f];},s=b[2]?[0,0]:q(a,c),e=c[2]?[0,0]:q(b,d);p.bezierCurveTo(b[0]+s[0],b[1]+s[1],c[0]-e[0],c[1]-e[1],c[0],c[1]);}
    if(closed)p.closePath();return p;
  }
  const round=(x,y,rx,ry=rx,rot=0)=>{const p=new root.Path2D();p.ellipse(x,y,max(.1,rx),max(.1,ry),rot,0,TAU);p.closePath();return p;};
  /** Caja de esquinas redondas. */
  const box=(x,y,w,h,r=4)=>{const p=new root.Path2D();r=min(r,w/2,h/2);p.moveTo(x+r,y);p.arcTo(x+w,y,x+w,y+h,r);p.arcTo(x+w,y+h,x,y+h,r);p.arcTo(x,y+h,x,y,r);p.arcTo(x,y,x+w,y,r);p.closePath();return p;};
  const asPath=p=>Array.isArray(p)?curve(p):p;
  const LIGHT=[.6,-.8];
  // ── Un personaje es un solo dibujo ──
  // Mientras se compone una figura (`joined`>0) ninguna pieza lleva contorno propio: solo una línea fina del color de su tela.
  // El contorno grueso y la sombra se sacan después de la silueta entera, así que brazos, piernas y cara nacen del mismo cuerpo.
  let joined=0;const tones=new Map();
  function rgb(col){const m=/^#([0-9a-f]{3,8})$/i.exec(col);if(m){let h=m[1];if(h.length<6)h=[...h].map(x=>x+x).join('');return[0,2,4].map(i=>parseInt(h.slice(i,i+2),16));}const q=/rgba?\(([^)]+)\)/.exec(col);return q?q[1].split(',').slice(0,3).map(Number):[60,40,70];}
  /** Color de línea interior: el tono oscuro de la pieza, tirando a la tinta. */
  function seam(col,k=.5){const id=col+k;let v=tones.get(id);if(!v){const a=rgb(col),b=[38,18,54];v='rgb('+a.map((x,i)=>Math.round(lerp(x*.62,b[i],k))).join()+')';tones.set(id,v);}return v;}
  /** Forma con volumen. o: fill, dark, lit, d (hondura de la sombra), h (ancho de la luz), w, line, detail(c), glow [color,ancho] a contraluz. */
  function form(c,p,o){
    p=asPath(p);const body=joined&&p.long||p;c.fillStyle=o.fill;c.fill(p);
    if(o.dark||o.lit||o.detail||o.rim){
      // El recorte inverso abarca justo el lienzo visible: con cifras enormes el borde salía con pelillos.
      const v=c.getTransform().inverse(),W=c.canvas.width,H=c.canvas.height,xs=[v.e,v.a*W+v.e,v.c*H+v.e,v.a*W+v.c*H+v.e],ys=[v.f,v.b*W+v.f,v.d*H+v.f,v.b*W+v.d*H+v.f],X0=min(...xs)-60,Y0=min(...ys)-60,X1=max(...xs)+60,Y1=max(...ys)+60;
      c.save();c.clip(p);const ring=(dx,dy,color,a=1)=>{const q=new root.Path2D();q.rect(X0,Y0,X1-X0,Y1-Y0);q.addPath(body,{a:1,b:0,c:0,d:1,e:dx,f:dy});c.globalAlpha*=a;c.fillStyle=color;c.fill(q,'evenodd');c.globalAlpha/=a;},L=o.light||LIGHT;
      if(o.lit){const h=o.h??4;ring(-L[0]*h,-L[1]*h,o.lit);}
      if(o.dark){const d=o.d??8;ring(L[0]*d,L[1]*d,o.dark);}
      o.detail?.(c);
      if(o.rim)ring(-L[0]*-(o.rimW??3.4),0,o.rim,.9);
      c.restore();
    }
    if(o.w!==0){const own=joined&&(!o.line||o.line===LINE);c.strokeStyle=own?seam(o.ton||o.dark||o.fill,o.seam??.5):o.line||LINE;c.lineWidth=own?max(1.7,(o.w??6)*(o.thin??.46)):o.w??6;c.lineJoin='round';c.lineCap='round';c.stroke(joined&&p.sides||p);}
  }
  /** Línea interior: más fina que el contorno y afilada en las puntas. */
  function ink(c,pts,w=3,color=LINE,taper=true){
    if(joined&&color===LINE)color='#37203f';
    c.lineCap='round';c.lineJoin='round';if(!taper||pts.length<2){c.strokeStyle=color;c.lineWidth=w;c.stroke(curve(pts,false));return;}
    const s=sample(pts,18),L=[],R=[];for(let i=0;i<s.length;i++){const a=s[max(0,i-1)],b=s[min(s.length-1,i+1)],l=hypot(b[0]-a[0],b[1]-a[1])||1,u=i/(s.length-1),q=w/2*(.22+.78*sin(PI*clamp(u*.92+.04))**.6),nx=-(b[1]-a[1])/l*q,ny=(b[0]-a[0])/l*q;L.push([s[i][0]+nx,s[i][1]+ny]);R.push([s[i][0]-nx,s[i][1]-ny]);}
    c.fillStyle=color;c.beginPath();L.concat(R.reverse()).forEach((p,i)=>c[i?'lineTo':'moveTo'](p[0],p[1]));c.closePath();c.fill();
  }
  function sample(pts,n){const N=pts.length,o=[];for(let j=0;j<=n;j++){const u=j/n*(N-1),i=min(N-2,floor(u)),t=u-i,a=pts[max(0,i-1)],b=pts[i],c=pts[i+1],d=pts[min(N-1,i+2)],f=k=>.5*(2*b[k]+(c[k]-a[k])*t+(2*a[k]-5*b[k]+4*c[k]-d[k])*t*t+(3*b[k]-a[k]-3*c[k]+d[k])*t*t*t);o.push([f(0),f(1)]);}return o;}
  /** Punto medio de un brazo o una pierna, empujado hacia un lado. */
  function joint(a,b,bend){const x=(a[0]+b[0])/2,y=(a[1]+b[1])/2,d=hypot(b[0]-a[0],b[1]-a[1])||1;return[x-(b[1]-a[1])/d*bend,y+(b[0]-a[0])/d*bend];}
  /** Miembro con grosor propio en hombro, codo y muñeca. Devuelve su contorno. */
  function tube(a,m,b,w0,w1,w2,cap=1){
    const line=[],q1=[lerp(a[0],m[0],.5),lerp(a[1],m[1],.5)],q2=[lerp(m[0],b[0],.5),lerp(m[1],b[1],.5)];for(let i=0;i<3;i++)line.push([lerp(a[0],q1[0],i/3),lerp(a[1],q1[1],i/3)]);for(let i=0;i<=6;i++){const t=i/6;line.push([(1-t)**2*q1[0]+2*t*(1-t)*m[0]+t*t*q2[0],(1-t)**2*q1[1]+2*t*(1-t)*m[1]+t*t*q2[1]]);}for(let i=1;i<=3;i++)line.push([lerp(q2[0],b[0],i/3),lerp(q2[1],b[1],i/3)]);
    const L=[],R=[],n=line.length-1;line.forEach((p,i)=>{const u=i/n,w=(u<.5?lerp(w0,w1,ease(u*2)):lerp(w1,w2,ease(u*2-1)))/2,s=line[max(0,i-1)],e=line[min(n,i+1)],l=hypot(e[0]-s[0],e[1]-s[1])||1,nx=-(e[1]-s[1])/l*w,ny=(e[0]-s[0])/l*w;L.push([p[0]+nx,p[1]+ny]);R.push([p[0]-nx,p[1]-ny]);});
    const dir=(p,q,w)=>{const l=hypot(p[0]-q[0],p[1]-q[1])||1;return[p[0]+(p[0]-q[0])/l*w,p[1]+(p[1]-q[1])/l*w];},out=[...L];if(cap)out.push(dir(line[n],line[n-1],w2*.42));out.push(...[...R].reverse(),dir(line[0],line[1],w0*.42));const p=curve(out);
    // Al unirse al cuerpo, el miembro no dibuja sus extremos: solo los costados, y se sombrea como si siguiera por dentro.
    const from=max(1,Math.round(n*.2)),side=new root.Path2D();side.addPath(curve(L.slice(from),false));side.addPath(curve(R.slice(from),false));p.sides=side;
    const ext=(a,b,k)=>[a[0]+(a[0]-b[0])*k,a[1]+(a[1]-b[1])*k];p.long=curve([ext(L[0],L[2],3),...L,ext(L[n],L[n-2],3),ext(R[n],R[n-2],3),...[...R].reverse(),ext(R[0],R[2],3)]);return p;
  }

  /** Lienzo para guardar dibujo ya hecho. Vive en memoria normal: si la tarjeta gráfica se queda sin sitio o se reinicia, no se borra. */
  function keep(w,h){const q=root.document.createElement('canvas');q.width=Math.ceil(w);q.height=Math.ceil(h);q.getContext('2d',{willReadFrequently:true});q.kept=true;return q;}
  // Lienzos de trabajo por tamaño: uno enorme compartido obligaba a copiarlo entero en cada figura pequeña.
  const pool=new Map(),step=v=>v<=256?Math.ceil(v/64)*64:v<=768?Math.ceil(v/128)*128:Math.ceil(v/256)*256;
  function sheetOf(i,w,h,kept){const W=step(w+2),H=step(h+2),id=(kept?'k':'')+i+':'+W+'x'+H;let q=pool.get(id);if(q){pool.delete(id);pool.set(id,q);}else{if(pool.size>26){const old=pool.keys().next().value,o=pool.get(old);pool.delete(old);o.width=o.height=0;}if(kept)q=keep(W,H);else{q=root.document.createElement('canvas');q.width=W;q.height=H;}pool.set(id,q);}const g=q.getContext('2d');g.setTransform(1,0,0,1,0,0);g.globalAlpha=1;g.globalCompositeOperation='source-over';g.clearRect(0,0,W,H);return[q,g];}
  /** Compone una figura entera y la entrega como un solo sprite: una silueta, un contorno, una sombra y un filo de luz.
   *  area=[x,y,ancho,alto] en unidades del dibujo; paint(g) la pinta; o.hole(g) recorta lo que otra pieza deja delante. */
  function figure(c,area,paint,o={}){
    const m=c.getTransform(),k=clamp(hypot(m.a,m.b)*1.12,.25,o.sharp??3.2),w=Math.ceil(area[2]*k),h=Math.ceil(area[3]*k),line=o.line??5.4,kept=c.canvas.kept,[A,a]=sheetOf(0,w,h,kept);
    a.setTransform(k,0,0,k,-area[0]*k,-area[1]*k);a.lineCap='round';joined++;paint(a);joined--;
    const[Q,b]=sheetOf(1,w,h,kept),copy=(x=0,y=0)=>b.drawImage(A,0,0,w,h,x,y,w,h),tint=col=>{b.globalCompositeOperation='source-in';b.fillStyle=col;b.fillRect(0,0,w,h);b.globalCompositeOperation='source-over';},over=al=>{a.setTransform(1,0,0,1,0,0);a.globalCompositeOperation='source-atop';a.globalAlpha=al;a.drawImage(Q,0,0,w,h,0,0,w,h);a.globalAlpha=1;a.globalCompositeOperation='source-over';};
    if(o.shade!==0){const d=(o.depth??9)*k;copy();b.globalCompositeOperation='destination-out';copy(LIGHT[0]*d,LIGHT[1]*d*.7);tint('#2a1060');over(o.shade??.3);b.clearRect(0,0,w,h);}
    if(o.rim){const d=(o.rimW??3)*k;copy();b.globalCompositeOperation='destination-out';copy(-LIGHT[0]*d,-LIGHT[1]*d*.6);tint(o.rim);over(o.rimA??.4);b.clearRect(0,0,w,h);}
    const n=line*k>9?24:line*k>5?16:12;for(let i=0;i<n;i++)copy(cos(i/n*TAU)*line*k,sin(i/n*TAU)*line*k);if(line*k>9)for(let i=0;i<8;i++)copy(cos(i/8*TAU)*line*k*.5,sin(i/8*TAU)*line*k*.5);tint(LINE);b.drawImage(A,0,0,w,h,0,0,w,h);
    if(o.hole){const [Z,z]=sheetOf(2,w,h,kept);z.setTransform(k,0,0,k,-area[0]*k,-area[1]*k);joined++;o.hole(z);joined--;b.globalCompositeOperation='destination-out';for(let i=0;i<8;i++)b.drawImage(Z,0,0,w,h,cos(i/8*TAU)*line*k*.92,sin(i/8*TAU)*line*k*.92,w,h);b.globalCompositeOperation='source-over';}
    c.drawImage(Q,0,0,w,h,area[0],area[1],w/k,h/k);
  }

  /** Como `figure`, para algo cuya silueta ya viene hecha: pinta encima lo que se mueve y recorta lo que queda delante. */
  function layer(c,area,paint,hole,line=5){
    const m=c.getTransform(),k=clamp(hypot(m.a,m.b)*1.12,.25,3.2),w=Math.ceil(area[2]*k),h=Math.ceil(area[3]*k),kept=c.canvas.kept,[A,a]=sheetOf(3,w,h,kept);a.setTransform(k,0,0,k,-area[0]*k,-area[1]*k);a.lineCap='round';joined++;paint(a);joined--;
    if(hole){const [Z,z]=sheetOf(2,w,h,kept);z.setTransform(k,0,0,k,-area[0]*k,-area[1]*k);joined++;hole(z);joined--;a.setTransform(1,0,0,1,0,0);a.globalCompositeOperation='destination-out';for(let i=0;i<8;i++)a.drawImage(Z,0,0,w,h,cos(i/8*TAU)*line*k*.92,sin(i/8*TAU)*line*k*.92,w,h);a.globalCompositeOperation='source-over';}
    c.drawImage(A,0,0,w,h,area[0],area[1],w/k,h/k);
  }

  // ── Piezas guardadas ──
  const parts=new Map(),RES=2.4;
  /** Pieza quieta: se pinta una vez a más del doble de tamaño y luego solo se copia. area = [x,y,ancho,alto] en unidades del dibujo. */
  function part(c,key,area,paint,res=RES){
    const id=(joined?'·':'')+key;let q=parts.get(id);if(!q){q=keep(area[2]*res,area[3]*res);const g=q.getContext('2d');g.scale(res,res);g.translate(-area[0],-area[1]);paint(g);parts.set(id,q);}
    c.drawImage(q,area[0],area[1],area[2],area[3]);
  }

  /** Rodilla de verdad: dobla hacia delante lo que haga falta para que la pierna no se estire ni encoja. */
  function knee(h,a,len,dir=1){const dx=a[0]-h[0],dy=a[1]-h[1],d=hypot(dx,dy)||1,l=len/2,b=Math.sqrt(max(0,l*l-min(d,len)**2/4));return[(h[0]+a[0])/2+dy/d*b*1.35*dir,(h[1]+a[1])/2-dx/d*b*1.35*dir];}
  /** Pie en marcha: apoyado y lineal media vuelta, por el aire la otra media. Devuelve [x, alto, giro]. */
  function stride(phase,reach,lift){const u=((phase%1)+1)%1;if(u<.5){const q=u*2;return[lerp(reach,-reach,q),0,q<.16?-(1-q/.16)*.32:q>.72?(q-.72)/.28*.5:0];}const q=(u-.5)*2,e=ease(q);return[lerp(-reach,reach,e),sin(q*PI)**.9*lift,q<.45?lerp(.5,.12,q/.45):lerp(.12,-.32,(q-.45)/.55)];}

  // ── Compatibles con los escenarios ──
  function path(c,pts,closed=true){
    const n=pts.length,mid=(a,b)=>[(a[0]+b[0])/2,(a[1]+b[1])/2];c.beginPath();
    if(closed){const s=mid(pts[n-1],pts[0]);c.moveTo(s[0],s[1]);for(let i=0;i<n;i++){const p=pts[i],m=mid(p,pts[(i+1)%n]);if(p[2]){c.lineTo(p[0],p[1]);c.lineTo(m[0],m[1]);}else c.quadraticCurveTo(p[0],p[1],m[0],m[1]);}c.closePath();}
    else{c.moveTo(pts[0][0],pts[0][1]);for(let i=1;i<n-1;i++){const p=pts[i],m=i===n-2?pts[n-1]:mid(p,pts[i+1]);if(p[2]){c.lineTo(p[0],p[1]);c.lineTo(m[0],m[1]);}else c.quadraticCurveTo(p[0],p[1],m[0],m[1]);}if(n===2)c.lineTo(pts[1][0],pts[1][1]);}
  }
  function shape(c,pts,fill,w=5,line=LINE){path(c,pts);if(fill){c.fillStyle=fill;c.fill();}if(w){c.strokeStyle=line;c.lineWidth=w;c.lineJoin='round';c.stroke();}}
  function inside(c,pts,draw){c.save();path(c,pts);c.clip();draw(c);c.restore();}
  function stroke(c,pts,w,color=LINE){path(c,pts,false);c.strokeStyle=color;c.lineWidth=w;c.lineCap='round';c.lineJoin='round';c.stroke();}
  function oval(c,x,y,rx,ry,fill,w=5,rot=0,line=LINE){c.beginPath();c.ellipse(x,y,max(.1,rx),max(.1,ry),rot,0,TAU);if(fill){c.fillStyle=fill;c.fill();}if(w){c.strokeStyle=line;c.lineWidth=w;c.stroke();}}
  function limb(c,a,k,b,w,fill,shade,o=5){
    c.lineCap='round';c.lineJoin='round';const go=()=>{c.beginPath();c.moveTo(a[0],a[1]);c.quadraticCurveTo(k[0],k[1],b[0],b[1]);};
    go();c.strokeStyle=LINE;c.lineWidth=w+o*2;c.stroke();go();c.strokeStyle=fill;c.lineWidth=w;c.stroke();
    if(shade){c.save();c.translate(w*.16,w*.2);go();c.strokeStyle=shade;c.lineWidth=w*.38;c.globalAlpha*=.75;c.stroke();c.restore();}
  }
  function glow(c,x,y,r,rgb,a){if(a<=0||r<=0)return;const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,'rgba('+rgb+','+a+')');g.addColorStop(.4,'rgba('+rgb+','+a*.42+')');g.addColorStop(1,'rgba('+rgb+',0)');c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);}
  const FONT='"Arial Black","Segoe UI Black",Impact,"Trebuchet MS",sans-serif';
  /** Rótulo de tebeo: letra gorda con contorno, relieve y brillo, algo torcida letra a letra. */
  function letters(c,text,x,y,size,{fill='#fff',line=LINE,w=size*.2,drop='#0006',align='center',wobble=0,t=0,spacing=0,rot=0,gloss=false}={}){
    c.save();c.translate(x,y);c.rotate(rot);c.font='900 '+size+'px '+FONT;c.textAlign='left';c.textBaseline='alphabetic';c.lineJoin='round';
    const widths=[...text].map(ch=>c.measureText(ch).width+spacing),total=widths.reduce((a,b)=>a+b,0)-spacing,start=align==='center'?-total/2:align==='right'?-total:0;
    for(const pass of [0,1,2]){let q=start;[...text].forEach((ch,i)=>{const dy=wobble?sin(t*5+i*.9)*wobble:0,r=wobble?sin(t*3+i*1.7)*.05:0;c.save();c.translate(q+widths[i]/2,dy);c.rotate(r);const X=-widths[i]/2;
      if(pass===0){if(drop){c.fillStyle=drop;c.strokeStyle=drop;c.lineWidth=w;c.strokeText(ch,X+size*.05,size*.09);}}
      else if(pass===1){c.strokeStyle=line;c.lineWidth=w;c.strokeText(ch,X,0);if(gloss){c.fillStyle=line;c.strokeText(ch,X,size*.06);}}
      else{const f=typeof fill==='function'?fill(i):fill;if(gloss){c.fillStyle='#0004';c.fillText(ch,X,size*.05);}c.fillStyle=f;c.fillText(ch,X,0);if(gloss){c.save();c.beginPath();c.rect(X-4,-size*.78,widths[i]+8,size*.36);c.clip();c.fillStyle='#ffffff60';c.fillText(ch,X,0);c.restore();}}
      c.restore();q+=widths[i];});}
    c.restore();return total;
  }
  /** Mezcla dos posturas. Las palabras (boca, mano) cambian a mitad de camino. */
  function blend(a,b,t){const o={};for(const k in b)o[k]=Array.isArray(b[k])?b[k].map((v,i)=>lerp(a[k]?.[i]??v,v,t)):typeof b[k]==='number'?lerp(a[k]??b[k],b[k],t):t>.4?b[k]:a[k]??b[k];return o;}

  // ── Peso ──
  // Cada parte sigue a su postura con un muelle: el tronco manda, las manos se pasan un poco y la cabeza llega la última.
  const FEEL={tilt:[420,27],headX:[420,27],headY:[420,27],look:[900,50],brow:[900,50],armA:[820,38],armB:[820,38],a:[700,36],b:[700,36],ga:[620,34],gx:[620,34],gy:[620,34],sweat:[90,18]},BODY=[620,37];
  /** Lleva la figura `s` (creada con {}) hacia la postura `to`. Devuelve la postura del momento. */
  function follow(s,to,dt){
    s.pose||(s.pose=blend(to,to,1),s.speed={});let left=min(.1,dt);while(left>1e-5){const h=min(1/120,left);left-=h;for(const k in to){const v=to[k];if(typeof v==='number'){const [K1,C1]=FEEL[k]||BODY,x=s.pose[k]??v,q=s.speed[k]||0,n=q+((v-x)*K1-q*C1)*h;s.speed[k]=n;s.pose[k]=x+n*h;}else if(Array.isArray(v)){const [K1,C1]=FEEL[k]||BODY,x=s.pose[k]||(s.pose[k]=[...v]),q=s.speed[k]||(s.speed[k]=v.map(()=>0));v.forEach((w,i)=>{const n=q[i]+((w-x[i])*K1-q[i]*C1)*h;q[i]=n;x[i]+=n*h;});}else s.pose[k]=v;}}
    return s.pose;
  }

  /** Suelta las piezas que ya no hacen falta. */
  const forget=test=>{for(const [id,q] of parts)if(test(id)){parts.delete(id);q.width=q.height=0;}};
  const api={keep,forget,get joined(){return joined;},LINE,TAU,LIGHT,FONT,clamp,lerp,ease,back,hash,curve,round,box,form,figure,layer,seam,knee,stride,ink,sample,joint,tube,part,parts,path,shape,inside,stroke,oval,limb,glow,letters,blend,follow};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.VeladaTrazo=api;
})(typeof window!=='undefined'?window:globalThis);
