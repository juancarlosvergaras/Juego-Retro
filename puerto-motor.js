(function(root){
  'use strict';
  // Motor 3D del especial 04. Dibuja con WebGL2 en un lienzo propio que la página copia al suyo:
  // así el marcador, la mira y las escenas siguen siendo los de las demás misiones.
  //   sombras del sol · luz por bloques y ocho lámparas · figuras del juego de pie en el mundo ·
  //   agua · humo y destellos · y, al final, contorno de tinta y gama corta, como en los sprites.
  // La parte de arriba (matrices y constructor de piezas) es pura: la usan las reglas y las pruebas.
  const {sin,cos,tan,hypot,max,min,PI}=Math;

  // ── Matrices 4×4 por columnas ──
  const M={
    identity:()=>[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1],
    mul(a,b){const o=new Array(16);for(let c=0;c<4;c++)for(let r=0;r<4;r++)o[c*4+r]=a[r]*b[c*4]+a[4+r]*b[c*4+1]+a[8+r]*b[c*4+2]+a[12+r]*b[c*4+3];return o;},
    move:(x,y,z)=>[1,0,0,0,0,1,0,0,0,0,1,0,x,y,z,1],
    scale:(x,y=x,z=x)=>[x,0,0,0,0,y,0,0,0,0,z,0,0,0,0,1],
    rx:a=>[1,0,0,0,0,cos(a),sin(a),0,0,-sin(a),cos(a),0,0,0,0,1],
    ry:a=>[cos(a),0,-sin(a),0,0,1,0,0,sin(a),0,cos(a),0,0,0,0,1],
    rz:a=>[cos(a),sin(a),0,0,-sin(a),cos(a),0,0,0,0,1,0,0,0,0,1],
    chain:(...list)=>list.reduce(M.mul),
    point:(m,x,y,z)=>[m[0]*x+m[4]*y+m[8]*z+m[12],m[1]*x+m[5]*y+m[9]*z+m[13],m[2]*x+m[6]*y+m[10]*z+m[14]],
    turn:(m,x,y,z)=>[m[0]*x+m[4]*y+m[8]*z,m[1]*x+m[5]*y+m[9]*z,m[2]*x+m[6]*y+m[10]*z],
    perspective(fov,aspect,n,f){const t=1/tan(fov/2);return[t/aspect,0,0,0,0,t,0,0,0,0,(f+n)/(n-f),-1,0,0,2*f*n/(n-f),0];},
    ortho:(w,h,n,f)=>[1/w,0,0,0,0,1/h,0,0,0,0,-2/(f-n),0,0,0,-(f+n)/(f-n),1],
    // Inversa general: solo se usa para el cielo y para pasar un disparo al sistema de una pieza.
    invert(a){const o=new Array(16),b=[a[0]*a[5]-a[1]*a[4],a[0]*a[6]-a[2]*a[4],a[0]*a[7]-a[3]*a[4],a[1]*a[6]-a[2]*a[5],a[1]*a[7]-a[3]*a[5],a[2]*a[7]-a[3]*a[6],a[8]*a[13]-a[9]*a[12],a[8]*a[14]-a[10]*a[12],a[8]*a[15]-a[11]*a[12],a[9]*a[14]-a[10]*a[13],a[9]*a[15]-a[11]*a[13],a[10]*a[15]-a[11]*a[14]];
      const d=1/(b[0]*b[11]-b[1]*b[10]+b[2]*b[9]+b[3]*b[8]-b[4]*b[7]+b[5]*b[6]);
      o[0]=(a[5]*b[11]-a[6]*b[10]+a[7]*b[9])*d;o[1]=(a[2]*b[10]-a[1]*b[11]-a[3]*b[9])*d;o[2]=(a[13]*b[5]-a[14]*b[4]+a[15]*b[3])*d;o[3]=(a[10]*b[4]-a[9]*b[5]-a[11]*b[3])*d;
      o[4]=(a[6]*b[8]-a[4]*b[11]-a[7]*b[7])*d;o[5]=(a[0]*b[11]-a[2]*b[8]+a[3]*b[7])*d;o[6]=(a[14]*b[2]-a[12]*b[5]-a[15]*b[1])*d;o[7]=(a[8]*b[5]-a[10]*b[2]+a[11]*b[1])*d;
      o[8]=(a[4]*b[10]-a[5]*b[8]+a[7]*b[6])*d;o[9]=(a[1]*b[8]-a[0]*b[10]-a[3]*b[6])*d;o[10]=(a[12]*b[4]-a[13]*b[2]+a[15]*b[0])*d;o[11]=(a[9]*b[2]-a[8]*b[4]-a[11]*b[0])*d;
      o[12]=(a[5]*b[7]-a[4]*b[9]-a[6]*b[6])*d;o[13]=(a[0]*b[9]-a[1]*b[7]+a[2]*b[6])*d;o[14]=(a[13]*b[1]-a[12]*b[3]-a[14]*b[0])*d;o[15]=(a[8]*b[3]-a[9]*b[1]+a[10]*b[0])*d;return o;}
  };
  // Cámara: `yaw` 0 mira hacia −z y crece hacia la derecha.
  const forward=(yaw,pitch)=>[sin(yaw)*cos(pitch),sin(pitch),-cos(yaw)*cos(pitch)];
  function camera({x,y,z,yaw,pitch,roll=0,fov=.87,aspect=16/9,near=.12,far=420}){
    const view=M.chain(M.rz(-roll),M.rx(-pitch),M.ry(yaw),M.move(-x,-y,-z)),proj=M.perspective(fov,aspect,near,far);
    return{x,y,z,yaw,pitch,roll,fov,aspect,view,proj,vp:M.mul(proj,view)};
  }
  // Punto del mundo → píxeles de una pantalla de w × h (null si queda detrás).
  function project(cam,x,y,z,w=960,h=540){const v=cam.vp,W=v[3]*x+v[7]*y+v[11]*z+v[15];if(W<=.05)return null;return{x:(.5+.5*(v[0]*x+v[4]*y+v[8]*z+v[12])/W)*w,y:(.5-.5*(v[1]*x+v[5]*y+v[9]*z+v[13])/W)*h,depth:W,k:h*.5*cam.proj[5]/W};}
  // Rayo que sale de la cámara por el punto de pantalla (nx, ny), de −1 a 1.
  function ray(cam,nx,ny){const t=tan(cam.fov/2),d=[nx*t*cam.aspect,ny*t,-1],m=cam.view,o=[m[0]*d[0]+m[1]*d[1]+m[2]*d[2],m[4]*d[0]+m[5]*d[1]+m[6]*d[2],m[8]*d[0]+m[9]*d[1]+m[10]*d[2]],l=hypot(...o);return{o:[cam.x,cam.y,cam.z],d:o.map(v=>v/l)};}

  // ── Constructor de piezas ── vértice: posición 3, normal 3, uv 2, capa 1, color 3.
  const LAYERS=['chapa','puertas','techo','pintura','paneles','asfalto','losa','muro','peligro','patio','fachada','ventanaLuz','ventana','ladrillo','muroCristal','persiana','celosia','baranda','malla','casco','cubierta','madera','agua','peldanos','rotulosA','rotulosB','marcas','blindaje','nucleo','mangueras','palma','goma','municion','lona','carne','bidon','cristal','hueso','dorado','acero','pantalla','laminas'];
  const L=Object.fromEntries(LAYERS.map((n,i)=>[n,i])),METER=1/2.6,STRIDE=12;
  const color=c=>typeof c==='number'?[(c>>16&255)/255,(c>>8&255)/255,(c&255)/255]:c||[1,1,1];
  function builder(){
    const v=[],ix=[],stack=[];let m=M.identity();
    const b={v,ix,
      get matrix(){return m;},
      push(...list){stack.push(m);m=M.chain(m,...list);return b;},pop(){m=stack.pop();return b;},
      at(list,draw){b.push(...list);draw(b);b.pop();return b;},
      // Cuatro esquinas en sentido antihorario vistas desde fuera; uv por esquina.
      quad(p,uv,layer,tint=[1,1,1],shade=null,normal=null){
        const n0=v.length/STRIDE,q=p.map(a=>M.point(m,...a)),e=[0,1,2].map(i=>q[1][i]-q[0][i]),f=[0,1,2].map(i=>q[3][i]-q[0][i]);
        let n=normal?M.turn(m,...normal):[e[1]*f[2]-e[2]*f[1],e[2]*f[0]-e[0]*f[2],e[0]*f[1]-e[1]*f[0]];const l=hypot(...n)||1;n=n.map(a=>a/l);
        for(let i=0;i<4;i++){const k=shade?shade[i]:1;v.push(...q[i],...n,...uv[i],layer,tint[0]*k,tint[1]*k,tint[2]*k);}
        ix.push(n0,n0+1,n0+2,n0,n0+2,n0+3);return b;},
      // Caja: x y z son el centro de la base; las caras se nombran por hacia dónde miran.
      box(x,y,z,w,h,d,o={}){
        const t=color(o.tint),side=o.side??L.pintura,s=o.uv??METER,X0=x-w/2,X1=x+w/2,Z0=z-d/2,Z1=z+d/2,Y1=y+h,T=o.taper||0,g=o.ao??.72,low=[g,g,1,1];
        const face=(name,fallback)=>o[name]===undefined?fallback:o[name],fit=o.fit;
        const wall=(layer,p,u,sh=low)=>{if(layer===null)return;const a=fit?1:u*s,c=fit?1:h*s;b.quad(p,[[0,c],[a,c],[a,0],[0,0]],layer,color(o[layer+'Tint'])===undefined?t:t,sh);};
        wall(face('south',side),[[X0,y,Z1],[X1,y,Z1],[X1-T,Y1,Z1-T],[X0+T,Y1,Z1-T]],w);
        wall(face('north',side),[[X1,y,Z0],[X0,y,Z0],[X0+T,Y1,Z0+T],[X1-T,Y1,Z0+T]],w);
        wall(face('east',side),[[X1,y,Z1],[X1,y,Z0],[X1-T,Y1,Z0+T],[X1-T,Y1,Z1-T]],d);
        wall(face('west',side),[[X0,y,Z0],[X0,y,Z1],[X0+T,Y1,Z1-T],[X0+T,Y1,Z0+T]],d);
        const top=face('top',side);if(top!==null)b.quad([[X0+T,Y1,Z1-T],[X1-T,Y1,Z1-T],[X1-T,Y1,Z0+T],[X0+T,Y1,Z0+T]],[[0,d*s],[w*s,d*s],[w*s,0],[0,0]],top,color(o.topTint||o.tint));
        if(o.under)b.quad([[X0,y,Z0],[X1,y,Z0],[X1,y,Z1],[X0,y,Z1]],[[0,0],[w*s,0],[w*s,d*s],[0,d*s]],side,t,[.5,.5,.5,.5]);
        return b;},
      // Cilindro o cono entre dos alturas, a lo largo de y (gírese con `push`).
      tube(x,y,z,r,h,o={}){const n=o.sides||10,r2=o.r2??r,t=color(o.tint),layer=o.side??L.pintura,s=o.uv??METER,turns=o.wrap||max(1,Math.round(2*PI*r*s)),up=o.fit?1:h*s,slope=(r-r2)/h;
        for(let i=0;i<n;i++){const a=i/n*2*PI,c=(i+1)/n*2*PI,p=[[x+cos(c)*r,y,z+sin(c)*r],[x+cos(a)*r,y,z+sin(a)*r],[x+cos(a)*r2,y+h,z+sin(a)*r2],[x+cos(c)*r2,y+h,z+sin(c)*r2]],mid=(a+c)/2;
          b.quad(p,[[(i+1)/n*turns,up],[i/n*turns,up],[i/n*turns,0],[(i+1)/n*turns,0]],layer,t,[.8,.8,1,1],[cos(mid),slope,sin(mid)]);
          if(o.top!==null)b.quad([[x,y+h,z],[x+cos(c)*r2,y+h,z+sin(c)*r2],[x+cos((a+c)/2)*r2,y+h,z+sin((a+c)/2)*r2],[x+cos(a)*r2,y+h,z+sin(a)*r2]],[[.5,.5],[.5+cos(c)*.5,.5+sin(c)*.5],[.5+cos(mid)*.5,.5+sin(mid)*.5],[.5+cos(a)*.5,.5+sin(a)*.5]],o.top??layer,t,null,[0,1,0]);
          if(o.bottom)b.quad([[x,y,z],[x+cos(a)*r,y,z+sin(a)*r],[x+cos(mid)*r,y,z+sin(mid)*r],[x+cos(c)*r,y,z+sin(c)*r]],[[.5,.5],[.5+cos(a)*.5,.5+sin(a)*.5],[.5+cos(mid)*.5,.5+sin(mid)*.5],[.5+cos(c)*.5,.5+sin(c)*.5]],o.bottom===true?layer:o.bottom,t,null,[0,-1,0]);}
        return b;},
      ball(x,y,z,r,o={}){const n=o.sides||10,k=o.rings||6,t=color(o.tint),layer=o.side??L.pintura,sy=o.sy||1,from=o.from||0,to=o.to??PI,at=(i,j)=>{const a=from+(to-from)*i/k,c=j/n*2*PI;return[x+r*sin(a)*cos(c),y+r*cos(a)*sy,z+r*sin(a)*sin(c)];};
        for(let i=0;i<k;i++)for(let j=0;j<n;j++){const p=[at(i+1,j+1),at(i+1,j),at(i,j),at(i,j+1)],c=[0,1,2].map(q=>(p[0][q]+p[1][q]+p[2][q]+p[3][q])/4),u=o.uv??2;
          b.quad(p,[[(j+1)/n*u,(i+1)/k*u*.6],[j/n*u,(i+1)/k*u*.6],[j/n*u,i/k*u*.6],[(j+1)/n*u,i/k*u*.6]],layer,t,null,[c[0]-x,(c[1]-y)/sy,c[2]-z]);}
        return b;},
      // Lámina vista por las dos caras: celosías, barandas, mallas, rótulos.
      sheet(p0,p1,h,layer,o={}){const [x0,y0,z0]=p0,[x1,y1,z1]=p1,w=hypot(x1-x0,z1-z0),s=o.uv??METER,u=o.fit?1:max(1,Math.round(w*(o.u??s))),t=color(o.tint),band=o.band,v0=band===undefined?0:band/4+.004,v1=band===undefined?(o.fit?1:h*s*(o.v??1)):(band+1)/4-.004;
        const p=[[x0,y0,z0],[x1,y1,z1],[x1,y1+h,z1],[x0,y0+h,z0]],uv=[[0,v1],[u,v1],[u,v0],[0,v0]];b.quad(p,uv,layer,t);if(!o.single)b.quad([p[1],p[0],p[3],p[2]],[uv[1],uv[0],uv[3],uv[2]].map(q=>band===undefined?q:[1-q[0],q[1]]),layer,t);return b;},
      ground(x0,z0,x1,z1,y,layer,o={}){const s=o.uv??METER,t=color(o.tint),step=o.step||40,turn=o.turn;
        for(let x=x0;x<x1-.01;x+=step)for(let z=z0;z<z1-.01;z+=step){const a=min(x1,x+step),c=min(z1,z+step),uv=(X,Z)=>turn?[Z*s,X*s]:[X*s,Z*s];b.quad([[x,y,c],[a,y,c],[a,y,z],[x,y,z]],[uv(x,c),uv(a,c),uv(a,z),uv(x,z)],layer,t);}return b;},
      data(){return{v:new Float32Array(v),i:new Uint32Array(ix)};}
    };
    return b;
  }

  // ── Sombreadores ──
  const LIGHTS=8,HEAD='#version 300 es\nprecision highp float;precision highp int;\n',COMMON=`
uniform vec3 uSun,uSunC,uSky,uGround,uFog,uEye;uniform vec2 uFogR;uniform vec4 uLampP[${LIGHTS}];uniform vec3 uLampC[${LIGHTS}];uniform mat4 uShadow;uniform highp sampler2DShadow uDepth;uniform float uShade;
float covered(vec3 p,vec3 n){if(uShade<.5)return 1.;vec4 q=uShadow*vec4(p+n*.07,1.);vec3 c=q.xyz*.5+.5;if(c.x<0.||c.y<0.||c.x>1.||c.y>1.||c.z>1.)return 1.;c.z-=.0009;float e=1./2048.;return(texture(uDepth,c)+texture(uDepth,c+vec3(e,e*.4,0.))+texture(uDepth,c+vec3(-e*.4,e,0.))+texture(uDepth,c+vec3(-e,-e,0.)))*.25;}
vec3 lamps(vec3 p,vec3 n,float wrap){vec3 s=vec3(0.);for(int i=0;i<${LIGHTS};i++){vec3 d=uLampP[i].xyz-p;float l=length(d),a=clamp(1.-l/uLampP[i].w,0.,1.);if(a<=0.)continue;a=a*a;a=floor(a*9.+.6)/9.;float k=max(dot(n,d/l),0.);s+=uLampC[i]*a*mix(k,1.,wrap);}return s;}
vec3 fog(vec3 c,vec3 p){float d=length(p-uEye),f=clamp((d-uFogR.x)/(uFogR.y-uFogR.x),0.,1.);f=f*f*.6+f*.4;float s=max(dot(normalize(p-uEye),uSun),0.);return mix(c,uFog+uSunC*.22*s*s*s*s,min(f,.96));}
`;
  const SRC={
    solid:[HEAD+`layout(location=0) in vec3 aP;layout(location=1) in vec3 aN;layout(location=2) in vec2 aU;layout(location=3) in float aL;layout(location=4) in vec3 aC;
uniform mat4 uVP,uModel;out vec3 vP,vN,vC;out vec2 vU;flat out float vL;void main(){vec4 w=uModel*vec4(aP,1.);vP=w.xyz;vN=mat3(uModel)*aN;vU=aU;vL=aL;vC=aC;gl_Position=uVP*w;}`,
    HEAD+`precision highp sampler2DArray;in vec3 vP,vN,vC;in vec2 vU;flat in float vL;uniform sampler2DArray uTex;uniform vec3 uTint;uniform vec4 uGlow;uniform float uTime,uWater;out vec4 oC;`+COMMON+`
void main(){vec3 n=normalize(vN);
 if(uWater>.5){vec2 a=vP.xz*.13;vec4 q=texture(uTex,vec3(a+vec2(uTime*.02,uTime*.05)+.05*sin(a.yx*3.+uTime*.6),22.)),r=texture(uTex,vec3(a*.43-vec2(uTime*.013,uTime*.021),22.));vec3 e=normalize(uEye-vP);float f=pow(1.-max(e.y,0.),4.);
  vec3 b=mix(q.rgb,r.rgb,.45)*(uSky*.9+uSunC*.22),h=normalize(e+uSun);float g=step(.62,q.b*r.b*1.25)*pow(max(dot(normalize(vec3((q.r-.4)*.5,1.,(r.r-.4)*.5)),h),0.),24.);b=mix(b,uFog*1.05,f*.72)+uSunC*g*.8+lamps(vP,vec3(0.,1.,0.),.5)*q.rgb*1.4;oC=vec4(fog(b,vP),1.);return;}
 vec4 t=texture(uTex,vec3(vU,vL));if(t.a<.3)discard;
 float warm=smoothstep(.10,.26,t.r-t.b);vec3 c=t.rgb*mix(vC*uTint,vec3(dot(vC,vec3(.333)))*.55+.45,warm*step(max(abs(vC.r*uTint.r-vC.b*uTint.b),abs(vC.g*uTint.g-vC.b*uTint.b))*-1.,-.02));
 float d=max(dot(n,uSun),0.);d=floor(d*4.+.55)*.25;d*=covered(vP,n);
 vec3 light=mix(uGround,uSky,n.y*.5+.5)+uSunC*d+lamps(vP,n,.12);
 float own=t.a<.95?1.:0.;vec3 o=mix(c*light,c*(.75+.75*own),own*uGlow.a);o=mix(o,uGlow.rgb,clamp(-uGlow.a,0.,1.));
 oC=vec4(fog(o,vP),1.);}`],
    figure:[HEAD+`layout(location=0) in vec3 aP;layout(location=1) in vec2 aU;layout(location=2) in vec4 aC;layout(location=3) in vec4 aG;layout(location=4) in vec3 aB;uniform mat4 uVP;out vec3 vP,vB;out vec2 vU;out vec4 vC,vG;void main(){vP=aP;vB=aB;vU=aU;vC=aC;vG=aG;gl_Position=uVP*vec4(aP,1.);}`,
    HEAD+`in vec3 vP,vB;in vec2 vU;in vec4 vC,vG;uniform sampler2D uImg;out vec4 oC;`+COMMON+`
void main(){vec4 t=texture(uImg,vU);if(t.a*vC.a<.5)discard;vec3 toEye=normalize(uEye-vB);float s=covered(vB+toEye*.45+vec3(0.,.9,0.),vec3(0.,1.,0.));
 vec3 light=uSky*.82+uGround*.38+uSunC*(.24+.30*max(dot(toEye,uSun),0.))*s+lamps(vB,toEye,.45);light=max(light,vec3(.42));
 vec3 c=t.rgb*vC.rgb*mix(light,vec3(1.15),step(.0,vG.a)*vG.a);c=mix(c,vG.rgb,clamp(-vG.a,0.,1.));oC=vec4(fog(c,vP),1.);}`],
    shadow:[HEAD+`layout(location=0) in vec3 aP;layout(location=2) in vec2 aU;layout(location=3) in float aL;uniform mat4 uVP,uModel;out vec2 vU;flat out float vL;void main(){vU=aU;vL=aL;gl_Position=uVP*uModel*vec4(aP,1.);}`,
    HEAD+`precision highp sampler2DArray;in vec2 vU;flat in float vL;uniform sampler2DArray uTex;void main(){if(vL>15.5&&vL<18.5&&texture(uTex,vec3(vU,vL)).a<.4)discard;}`],
    cast:[HEAD+`layout(location=0) in vec3 aP;layout(location=1) in vec2 aU;uniform mat4 uVP;out vec2 vU;void main(){vU=aU;gl_Position=uVP*vec4(aP,1.);}`,HEAD+`in vec2 vU;uniform sampler2D uImg;void main(){if(texture(uImg,vU).a<.5)discard;}`],
    sky:[HEAD+`out vec2 vN;void main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);vN=p;gl_Position=vec4(p,.99999,1.);}`,
    HEAD+`in vec2 vN;uniform mat4 uInv;uniform sampler2D uImg;uniform vec3 uTone,uLow,uFog;uniform float uNight,uTime;out vec4 oC;float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
void main(){vec4 q=uInv*vec4(vN,1.,1.);vec3 d=normalize(q.xyz/q.w);float a=atan(d.x,-d.z)/3.14159265,e=asin(d.y)/3.14159265;vec2 s=vec2(a*2048.,392.-e*2048.);
 vec3 c=texture(uImg,vec2(s.x/2048.+uTime*.00006,clamp(s.y,1.,394.)/404.)).rgb;float up=clamp((96.-s.y)/96.,0.,1.);up=up*up*(3.-2.*up);c=mix(c,vec3(.17,.10,.36),up);
 float l=dot(c,vec3(.3,.5,.2));c=mix(c,uTone*(.25+l*1.1),uNight);c+=uLow*(1.-smoothstep(0.,.16,e))*.35;
 vec2 g=floor(s/3.);if(uNight>.3&&e>.02&&h(g)>.9975)c+=vec3(.75,.82,1.)*(uNight-.3)*(.6+.4*sin(uTime*2.+h(g.yx)*40.))*clamp(1.4-l*3.,0.,1.);
 c=mix(uFog,c,smoothstep(-.012,.012,e));oC=vec4(c,1.);}`],
    spark:[HEAD+`layout(location=0) in vec3 aP;layout(location=1) in vec3 aU;layout(location=2) in vec4 aC;uniform mat4 uVP;out vec2 vU;out vec4 vC;flat out float vT;out vec3 vP;void main(){vP=aP;vU=aU.xy;vT=aU.z;vC=aC;gl_Position=uVP*vec4(aP,1.);}`,
    HEAD+`in vec2 vU;in vec4 vC;in vec3 vP;flat in float vT;uniform vec3 uFog,uEye;uniform vec2 uFogR;out vec4 oC;float h(vec2 p){return fract(sin(dot(p,vec2(12.9,78.2)))*43758.5);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
// 0 halo · 1 cuadro · 2 aro · 3 humo · 4 rayo · 5 llama · 6 estrella de disparo · 7 onda de suelo
void main(){float r=length(vU),a=0.;vec3 c=vC.rgb;float g=min(1./11.,max(fwidth(vU.x),fwidth(vU.y))*3.);vec2 q=floor(vU/g+.5)*g;float p=length(q),kind=floor(vT),seed=fract(vT)*97.;
 if(kind<.5)a=pow(max(0.,1.-r),2.);else if(kind<1.5){a=1.;if(seed>.5&&g<.33){float w=atan(q.y,q.x)+seed;a=step(p,.6+.2*sin(w*2.+seed)+.14*sin(w*5.));c*=.66+.5*step(q.x*.6,q.y+.12)+.3*step(.42,q.y-q.x*.3);}}else if(kind<2.5)a=smoothstep(.16,.04,abs(p-.82));
 else if(kind<3.5){float m=n(q*2.6+seed)*.6+n(q*5.+seed)*.4;a=step(p+m*.55,.92);c*=.62+.5*step(.1,m-.45-q.x*.2+q.y*.35)+.2*step(.3,m);}
 else if(kind<4.5){float e=abs(vU.x);a=e<.34?1.:.5*(1.-e);c=mix(c,vec3(1.),step(e,.3)*.8);}
 else if(kind<5.5){float m=n(vec2(q.x*3.,q.y*2.4-seed*9.));float w=(1.-q.y)*.5;a=step(abs(q.x)+m*.5,.25+w*.75)*step(q.y+m*.4,.85);c=mix(c,vec3(1.,.95,.62),step(abs(q.x)+m*.5,w*.55));}
 else if(kind<6.5){float w=atan(q.y,q.x)+seed;float m=.42+.34*abs(sin(w*3.))+.2*abs(sin(w*7.+2.));a=step(p,m);c=mix(c,vec3(1.,.98,.86),step(p,m*.55));}
 else a=smoothstep(.2,.02,abs(p-.86))*.9;
 a*=abs(vC.a);if(a<.012)discard;float d=length(vP-uEye),f=clamp((d-uFogR.x)/(uFogR.y-uFogR.x),0.,1.)*.7;
 oC=vC.a<0.?vec4(c*a*(1.-f),0.):vec4(mix(c,uFog,f)*a,a);}`],
    post:[HEAD+`out vec2 vU;void main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);vU=p*.5+.5;gl_Position=vec4(p,0.,1.);}`,
    HEAD+`in vec2 vU;uniform sampler2D uImg,uZ;uniform vec2 uPix;uniform vec4 uHurt;uniform float uInk,uBlur;out vec4 oC;
float z(vec2 o){return texture(uZ,vU+o*uPix).r;}
void main(){vec3 c=texture(uImg,vU).rgb;if(uBlur>0.){vec2 d=(vU-.5)*uBlur;for(int i=1;i<5;i++)c+=texture(uImg,vU-d*float(i)*.25).rgb;c/=5.;}
 float d=z(vec2(0.)),l=z(vec2(-1.,0.)),r=z(vec2(1.,0.)),u=z(vec2(0.,1.)),b=z(vec2(0.,-1.)),k=max(1e-5,1.-d);
 float e=max(abs(l+r-2.*d),abs(u+b-2.*d))/k;float ink=smoothstep(.055,.17,e)*step(d,.99995);c=mix(c,c*vec3(.20,.16,.26),ink*uInk);
 float g=dot(c,vec3(.3,.55,.15));c=mix(vec3(g),c,1.12);c=c*(1.04-.04*c)+.012*vec3(-.4,-.2,1.);
 float v=length((vU-.5)*vec2(1.05,1.));c*=1.-smoothstep(.40,.86,v)*.52;c=mix(c,uHurt.rgb,uHurt.a*(.28+smoothstep(.2,.75,v)));
 ivec2 q=ivec2(gl_FragCoord.xy)%4;int m[16]=int[16](0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5);c=floor(c*30.+float(m[q.y*4+q.x])/16.)/30.;oC=vec4(c,1.);}`]
  };

  // ── Dibujante ──
  function create({width=960,height=540,canvas=root.document.createElement('canvas'),shadows=true}={}){
    canvas.width=width;canvas.height=height;
    const gl=canvas.getContext('webgl2',{alpha:false,antialias:false,depth:false,powerPreference:'high-performance'});if(!gl)throw Error('WebGL2 no disponible');
    const programs={},tau=2*PI;
    function program(name){const [vs,fs]=SRC[name],p=gl.createProgram();for(const [type,src]of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)&&!gl.isContextLost())throw Error(name+': '+gl.getShaderInfoLog(s));gl.attachShader(p,s);}
      gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS)&&!gl.isContextLost())throw Error(name+': '+gl.getProgramInfoLog(p));
      const u={},n=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS)||0;for(let i=0;i<n;i++){const a=gl.getActiveUniform(p,i),id=a.name.replace('[0]','');u[id]=gl.getUniformLocation(p,a.name);}return{p,u};}
    let color,depth,frameBuffer,sun,sunBuffer,array=null,stream,images,lost=false;const SUN=2048;
    function texture(target,filter){const t=gl.createTexture();gl.bindTexture(target,t);for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(target,k,filter);for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(target,k,gl.CLAMP_TO_EDGE);return t;}
    function boot(){
      for(const id of Object.keys(SRC))programs[id]=program(id);
      color=texture(gl.TEXTURE_2D,gl.NEAREST);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,width,height,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
      depth=texture(gl.TEXTURE_2D,gl.NEAREST);gl.texImage2D(gl.TEXTURE_2D,0,gl.DEPTH_COMPONENT24,width,height,0,gl.DEPTH_COMPONENT,gl.UNSIGNED_INT,null);
      frameBuffer=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,frameBuffer);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,color,0);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,depth,0);
      sun=texture(gl.TEXTURE_2D,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE);gl.texImage2D(gl.TEXTURE_2D,0,gl.DEPTH_COMPONENT24,SUN,SUN,0,gl.DEPTH_COMPONENT,gl.UNSIGNED_INT,null);
      sunBuffer=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,sunBuffer);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,sun,0);gl.drawBuffers([gl.NONE]);gl.readBuffer(gl.NONE);
      stream=[[3,2,4,4,3],[3,3,4]].map(layout=>{const vao=gl.createVertexArray(),buffer=gl.createBuffer(),size=layout.reduce((a,b)=>a+b);gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,buffer);let at=0;layout.forEach((n,i)=>{gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,n,gl.FLOAT,false,size*4,at*4);at+=n;});return{vao,buffer,size};});
      gl.bindVertexArray(null);images=new Map();
    }
    boot();
    canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();lost=true;});
    canvas.addEventListener('webglcontextrestored',()=>{boot();if(array)layers(array.source);for(const m of meshes)upload(m);lost=false;});
    const meshes=[];
    function upload(m){m.vao=gl.createVertexArray();gl.bindVertexArray(m.vao);const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,m.data.v,gl.STATIC_DRAW);const s=STRIDE*4;[[0,3,0],[1,3,12],[2,2,24],[3,1,32],[4,3,36]].forEach(([i,n,o])=>{gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,n,gl.FLOAT,false,s,o);});const e=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,e);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,m.data.i,gl.STATIC_DRAW);gl.bindVertexArray(null);return m;}
    function mesh(data){const lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9];for(let i=0;i<data.v.length;i+=STRIDE)for(let k=0;k<3;k++){lo[k]=min(lo[k],data.v[i+k]);hi[k]=max(hi[k],data.v[i+k]);}const m=upload({data,count:data.i.length,center:lo.map((v,k)=>(v+hi[k])/2),radius:hypot(hi[0]-lo[0],hi[1]-lo[1],hi[2]-lo[2])/2});meshes.push(m);return m;}
    // Las losetas del dibujo pasan a capas: así cada una se repite sin mezclarse con las vecinas.
    function layers(img){const n=256,cols=img.width/n,t=gl.createTexture(),total=LAYERS.length;gl.bindTexture(gl.TEXTURE_2D_ARRAY,t);gl.texStorage3D(gl.TEXTURE_2D_ARRAY,9,gl.RGBA8,n,n,total);
      const c=root.document.createElement('canvas');c.width=img.width;c.height=img.height;const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(img,0,0);
      for(let i=0;i<total;i++){const d=x.getImageData(i%cols*n,Math.floor(i/cols)*n,n,n);gl.texSubImage3D(gl.TEXTURE_2D_ARRAY,0,0,0,i,n,n,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(d.data.buffer));}
      gl.generateMipmap(gl.TEXTURE_2D_ARRAY);gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_MIN_FILTER,gl.NEAREST_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
      const ext=gl.getExtension('EXT_texture_filter_anisotropic');if(ext)gl.texParameterf(gl.TEXTURE_2D_ARRAY,ext.TEXTURE_MAX_ANISOTROPY_EXT,min(4,gl.getParameter(ext.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));array={t,source:img};}
    function picture(img,repeat=false){let t=images.get(img);if(t)return t;t=texture(gl.TEXTURE_2D,gl.NEAREST);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);if(repeat)gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.REPEAT);else{gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_NEAREST);}images.set(img,t);return t;}

    // Un cuadro: se apuntan las piezas y `flush` las dibuja en su orden.
    let solids=[],figures=new Map(),sparks=[];
    const draw=(m,model=null,o={})=>{solids.push({m,model:model||M.identity(),o});};
    // Figura de pie: x y z es el apoyo; `rect` recorta la hoja en píxeles; `foot` es el apoyo dentro de la celda (0 a 1).
    function figure(img,rect,x,y,z,h,o={}){
      let list=figures.get(img);if(!list)figures.set(img,list=[]);const W=img.width,H=img.height,k=h/rect[3],w=rect[2]*k,fx=o.footX??.5,fy=o.footY??1,flip=o.flip,yaw=o.yaw,rx=yaw===undefined?cam.right:[cos(yaw),0,sin(yaw)],lean=o.roll||0,cr=cos(lean),sr=sin(lean),t=o.tint||[1,1,1],a=o.alpha??1,g=o.glow||[0,0,0,0],up=o.flat?[-rx[2],0,rx[0]]:[0,1,0];
      const u0=(rect[0]+.05)/W,u1=(rect[0]+rect[2]-.05)/W,v0=(rect[1]+.05)/H,v1=(rect[1]+rect[3]-.05)/H,L0=-w*(flip?1-fx:fx),B0=-h*(1-fy);
      const p=(sx,sy)=>{const q=L0+w*sx,r=B0+h*sy,X=q*cr-r*sr,Y=q*sr+r*cr;return[x+rx[0]*X+up[0]*Y,y+up[1]*Y,z+rx[2]*X+up[2]*Y];},c=[p(0,0),p(1,0),p(1,1),p(0,1)],uv=[[flip?u1:u0,v1],[flip?u0:u1,v1],[flip?u0:u1,v0],[flip?u1:u0,v0]];
      for(const i of [0,1,2,0,2,3])list.push(...c[i],...uv[i],t[0],t[1],t[2],a,...g,x,y,z);
    }
    // Destello, humo o aro mirando a la cámara. `add` suma luz en lugar de tapar.
    function spark(kind,x,y,z,size,c,alpha=1,o={}){
      const r=cam.right,u=cam.up,s=o.spin||0,cs=cos(s),sn=sin(s),w=size,h=size*(o.tall||1),t=kind+(o.seed===undefined?0:(o.seed%97)/97*.96+.01),k=o.add===false?alpha:-alpha,flat=o.flat;
      const e=(a,b)=>{const X=(a*cs-b*sn)*w,Y=(a*sn+b*cs)*h;return flat?[x+X,y,z+Y]:[x+r[0]*X+u[0]*Y,y+r[1]*X+u[1]*Y,z+r[2]*X+u[2]*Y];},c4=[e(-1,-1),e(1,-1),e(1,1),e(-1,1)],uv=[[-1,-1],[1,-1],[1,1],[-1,1]];
      for(const i of [0,1,2,0,2,3])sparks.push(...c4[i],...uv[i],t,c[0],c[1],c[2],k);
    }
    // Trazo entre dos puntos: bala trazadora, láser o cable de luz.
    function beam(a,b,w,c,alpha=1,add=true){const d=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],e=[a[0]-cam.x,a[1]-cam.y,a[2]-cam.z],n=[d[1]*e[2]-d[2]*e[1],d[2]*e[0]-d[0]*e[2],d[0]*e[1]-d[1]*e[0]],l=hypot(...n)||1,s=n.map(v=>v/l*w),p=[[0,1,2].map(i=>a[i]-s[i]),[0,1,2].map(i=>a[i]+s[i]),[0,1,2].map(i=>b[i]+s[i]),[0,1,2].map(i=>b[i]-s[i])],uv=[[-1,-1],[1,-1],[1,1],[-1,1]];for(const i of [0,1,2,0,2,3])sparks.push(...p[i],...uv[i],4,c[0],c[1],c[2],add?-alpha:alpha);}

    let cam=null;
    function begin(view){cam=view;const m=view.view;cam.right=[m[0],m[4],m[8]];cam.up=[m[1],m[5],m[9]];solids=[];figures.clear();sparks=[];}
    const inside=(m,model,vp)=>{const c=M.point(model,...m.center),r=m.radius*max(hypot(model[0],model[1],model[2]),hypot(model[4],model[5],model[6]),hypot(model[8],model[9],model[10]));for(const [i,s]of [[0,1],[0,-1],[1,1],[1,-1]]){const a=vp[3]+s*vp[i],b=vp[7]+s*vp[4+i],d=vp[11]+s*vp[8+i],e=vp[15]+s*vp[12+i];if((a*c[0]+b*c[1]+d*c[2]+e)/hypot(a,b,d)<-r)return false;}return true;};
    function flush(light,time=0,post={}){
      if(lost)return canvas;const {solid,figure:fig,shadow,cast,sky,spark:part,post:last}=programs;
      gl.disable(gl.BLEND);gl.enable(gl.DEPTH_TEST);gl.enable(gl.CULL_FACE);gl.depthMask(true);gl.depthFunc(gl.LEQUAL);
      const uploadStream=(s,list)=>{gl.bindVertexArray(s.vao);gl.bindBuffer(gl.ARRAY_BUFFER,s.buffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(list),gl.DYNAMIC_DRAW);};
      const people=[],all=[];for(const [img,list]of figures){people.push([img,all.length/16,list.length/16]);for(let i=0;i<list.length;i++)all.push(list[i]);}
      if(all.length)uploadStream(stream[0],all);
      // Sombras: una caja centrada un poco por delante de quien mira, anclada a la rejilla para que no baile.
      const f=forward(cam.yaw,0),span=light.span||46,S=light.sun,yaw=Math.atan2(S[0],S[2]),pitch=Math.asin(S[1]),ahead=span*.62;let cx=cam.x+f[0]*ahead,cz=cam.z+f[2]*ahead,basis=M.mul(M.rx(pitch),M.ry(-yaw)),q=M.point(basis,cx,cam.y,cz);const step=span*2/SUN;q[0]=Math.round(q[0]/step)*step;q[1]=Math.round(q[1]/step)*step;
      const sunVP=M.chain(M.ortho(span,span,-140,140),M.move(-q[0],-q[1],-q[2]),basis);
      if(shadows&&light.shadow!==false){gl.bindFramebuffer(gl.FRAMEBUFFER,sunBuffer);gl.viewport(0,0,SUN,SUN);gl.clear(gl.DEPTH_BUFFER_BIT);gl.disable(gl.CULL_FACE);gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(1.5,3);
        gl.useProgram(shadow.p);gl.uniformMatrix4fv(shadow.u.uVP,false,sunVP);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D_ARRAY,array.t);gl.uniform1i(shadow.u.uTex,0);
        for(const {m,model,o}of solids)if(!o.water&&!o.ghost&&inside(m,model,sunVP)){gl.uniformMatrix4fv(shadow.u.uModel,false,model);gl.bindVertexArray(m.vao);gl.drawElements(gl.TRIANGLES,m.count,gl.UNSIGNED_INT,0);}
        if(all.length){gl.useProgram(cast.p);gl.uniformMatrix4fv(cast.u.uVP,false,sunVP);gl.uniform1i(cast.u.uImg,0);gl.bindVertexArray(stream[0].vao);for(const [img,at,n]of people){gl.bindTexture(gl.TEXTURE_2D,picture(img));gl.drawArrays(gl.TRIANGLES,at,n);}}
        gl.disable(gl.POLYGON_OFFSET_FILL);gl.enable(gl.CULL_FACE);}
      gl.bindFramebuffer(gl.FRAMEBUFFER,frameBuffer);gl.viewport(0,0,width,height);gl.clear(gl.DEPTH_BUFFER_BIT);
      // Lámparas: las ocho que más alumbran cerca de la cámara.
      const lit=(light.lamps||[]).map(l=>({l,d:hypot(l[0]-cam.x-f[0]*6,l[1]-cam.y,l[2]-cam.z-f[2]*6)-l[3]*(l[7]||1)})).sort((a,b)=>a.d-b.d).slice(0,LIGHTS),P=new Float32Array(LIGHTS*4),C=new Float32Array(LIGHTS*3);lit.forEach(({l},i)=>{P.set(l.slice(0,4),i*4);C.set(l.slice(4,7),i*3);});for(let i=lit.length;i<LIGHTS;i++)P[i*4+3]=.001;
      const shared=u=>{gl.uniform3fv(u.uSun,S);gl.uniform3fv(u.uSunC,light.sunColor);gl.uniform3fv(u.uSky,light.sky);gl.uniform3fv(u.uGround,light.ground);gl.uniform3fv(u.uFog,light.fog);gl.uniform2fv(u.uFogR,light.range);gl.uniform3f(u.uEye,cam.x,cam.y,cam.z);gl.uniform4fv(u.uLampP,P);gl.uniform3fv(u.uLampC,C);gl.uniformMatrix4fv(u.uShadow,false,sunVP);gl.uniform1i(u.uDepth,1);gl.uniform1f(u.uShade,shadows&&light.shadow!==false?1:0);gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,sun);gl.activeTexture(gl.TEXTURE0);};
      gl.useProgram(solid.p);shared(solid.u);gl.bindTexture(gl.TEXTURE_2D_ARRAY,array.t);gl.uniform1i(solid.u.uTex,0);gl.uniformMatrix4fv(solid.u.uVP,false,cam.vp);gl.uniform1f(solid.u.uTime,time);
      for(const {m,model,o}of solids)if(inside(m,model,cam.vp)){gl.uniformMatrix4fv(solid.u.uModel,false,model);gl.uniform3fv(solid.u.uTint,o.tint||[1,1,1]);gl.uniform4fv(solid.u.uGlow,o.glow||[0,0,0,1]);gl.uniform1f(solid.u.uWater,o.water?1:0);gl.bindVertexArray(m.vao);gl.drawElements(gl.TRIANGLES,m.count,gl.UNSIGNED_INT,0);}
      gl.disable(gl.CULL_FACE);
      if(all.length){gl.useProgram(fig.p);shared(fig.u);gl.uniform1i(fig.u.uImg,0);gl.uniformMatrix4fv(fig.u.uVP,false,cam.vp);gl.bindVertexArray(stream[0].vao);for(const [img,at,n]of people){gl.bindTexture(gl.TEXTURE_2D,picture(img));gl.drawArrays(gl.TRIANGLES,at,n);}}
      if(light.image){gl.useProgram(sky.p);gl.depthMask(false);const still=M.chain(M.rz(-cam.roll),M.rx(-cam.pitch),M.ry(cam.yaw+(light.turn||0)));gl.uniformMatrix4fv(sky.u.uInv,false,M.invert(M.mul(cam.proj,still)));gl.uniform1i(sky.u.uImg,0);gl.bindTexture(gl.TEXTURE_2D,picture(light.image,true));gl.uniform3fv(sky.u.uTone,light.tone);gl.uniform3fv(sky.u.uLow,light.low);gl.uniform3fv(sky.u.uFog,light.fog);gl.uniform1f(sky.u.uNight,light.night);gl.uniform1f(sky.u.uTime,time);gl.bindVertexArray(stream[1].vao);gl.drawArrays(gl.TRIANGLES,0,3);}
      if(sparks.length){uploadStream(stream[1],sparks);gl.useProgram(part.p);gl.depthMask(false);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.uniformMatrix4fv(part.u.uVP,false,cam.vp);gl.uniform3fv(part.u.uFog,light.fog);gl.uniform2fv(part.u.uFogR,light.range);gl.uniform3f(part.u.uEye,cam.x,cam.y,cam.z);gl.drawArrays(gl.TRIANGLES,0,sparks.length/10);gl.disable(gl.BLEND);}
      gl.depthMask(true);gl.disable(gl.DEPTH_TEST);gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,width,height);gl.useProgram(last.p);gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,depth);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,color);gl.uniform1i(last.u.uImg,0);gl.uniform1i(last.u.uZ,1);gl.uniform2f(last.u.uPix,1/width,1/height);gl.uniform4fv(last.u.uHurt,post.hurt||[0,0,0,0]);gl.uniform1f(last.u.uInk,post.ink??1);gl.uniform1f(last.u.uBlur,post.blur||0);gl.bindVertexArray(stream[1].vao);gl.drawArrays(gl.TRIANGLES,0,3);gl.bindVertexArray(null);
      return canvas;
    }
    return{canvas,gl,mesh,layers,picture,begin,draw,figure,spark,beam,flush,get camera(){return cam;},get lost(){return lost;},get triangles(){return solids.reduce((n,s)=>n+s.m.count/3,0);}};
  }
  const api={M,L,LAYERS,STRIDE,color,forward,camera,project,ray,builder,create};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.PuertoMotor=api;
})(typeof window!=='undefined'?window:globalThis);
