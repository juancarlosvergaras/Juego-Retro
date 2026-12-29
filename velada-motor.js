(function(root){
  'use strict';
  // El motor 3D de La Velada: pinta mallas con luz por bandas, contorno de tinta, contraluces de color, haces y neón.
  // Una escena es un objeto corriente (cámara, luces, piezas); aquí no hay nada de la historia ni del juego.
  const {sin,cos,tan,sqrt,min,max,PI,abs}=Math;

  // ═════════════ Matrices (columna a columna, como las quiere la tarjeta) ═════════════
  const X={
    id:()=>new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]),
    mul(a,b,o=new Float32Array(16)){for(let c=0;c<4;c++)for(let r=0;r<4;r++)o[c*4+r]=a[r]*b[c*4]+a[4+r]*b[c*4+1]+a[8+r]*b[c*4+2]+a[12+r]*b[c*4+3];return o;},
    move:(x,y,z)=>new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,x,y,z,1]),
    scale:(x,y=x,z=x)=>new Float32Array([x,0,0,0,0,y,0,0,0,0,z,0,0,0,0,1]),
    // Giro de Euler: primero z, después x y al final y.
    turn(x=0,y=0,z=0){const a=cos(x),b=sin(x),c=cos(y),d=sin(y),e=cos(z),f=sin(z);return new Float32Array([c*e+d*b*f,a*f,-d*e+c*b*f,0,-c*f+d*b*e,a*e,d*f+c*b*e,0,d*a,-b,c*a,0,0,0,0,1]);},
    place:(x,y,z,ry=0,s=1,rx=0,rz=0)=>{const m=X.turn(rx,ry,rz);for(let i=0;i<12;i++)m[i]*=s;m[12]=x;m[13]=y;m[14]=z;return m;},
    persp(fov,ratio,near,far){const f=1/tan(fov/2),m=new Float32Array(16);m[0]=f/ratio;m[5]=f;m[10]=(far+near)/(near-far);m[11]=-1;m[14]=2*far*near/(near-far);return m;},
    ortho(w,h,near,far){const m=new Float32Array(16);m[0]=1/w;m[5]=1/h;m[10]=-2/(far-near);m[14]=-(far+near)/(far-near);m[15]=1;return m;},
    look(e,a,roll=0){const n=v=>{const l=Math.hypot(...v)||1;return v.map(q=>q/l);},cr=(p,q)=>[p[1]*q[2]-p[2]*q[1],p[2]*q[0]-p[0]*q[2],p[0]*q[1]-p[1]*q[0]];
      const f=n([a[0]-e[0],a[1]-e[1],a[2]-e[2]]);let s=n(cr(f,abs(f[1])>.999?[0,0,1]:[0,1,0])),u=cr(s,f);if(roll){const c=cos(roll),d=sin(roll),s2=s.map((v,i)=>v*c+u[i]*d);u=u.map((v,i)=>v*c-s[i]*d);s=s2;}
      const d=(p,q)=>p[0]*q[0]+p[1]*q[1]+p[2]*q[2];return new Float32Array([s[0],u[0],-f[0],0,s[1],u[1],-f[1],0,s[2],u[2],-f[2],0,-d(s,e),-d(u,e),d(f,e),1]);},
    point:(m,p)=>[m[0]*p[0]+m[4]*p[1]+m[8]*p[2]+m[12],m[1]*p[0]+m[5]*p[1]+m[9]*p[2]+m[13],m[2]*p[0]+m[6]*p[1]+m[10]*p[2]+m[14]],
    vec:(m,p)=>[m[0]*p[0]+m[4]*p[1]+m[8]*p[2],m[1]*p[0]+m[5]*p[1]+m[9]*p[2],m[2]*p[0]+m[6]*p[1]+m[10]*p[2]],
    inverse(m){const a=m,o=new Float32Array(16),b=[];const s=[a[0]*a[5]-a[4]*a[1],a[0]*a[6]-a[4]*a[2],a[0]*a[7]-a[4]*a[3],a[1]*a[6]-a[5]*a[2],a[1]*a[7]-a[5]*a[3],a[2]*a[7]-a[6]*a[3]],c=[a[8]*a[13]-a[12]*a[9],a[8]*a[14]-a[12]*a[10],a[8]*a[15]-a[12]*a[11],a[9]*a[14]-a[13]*a[10],a[9]*a[15]-a[13]*a[11],a[10]*a[15]-a[14]*a[11]];
      const d=1/(s[0]*c[5]-s[1]*c[4]+s[2]*c[3]+s[3]*c[2]-s[4]*c[1]+s[5]*c[0]);
      o[0]=(a[5]*c[5]-a[6]*c[4]+a[7]*c[3])*d;o[1]=(-a[1]*c[5]+a[2]*c[4]-a[3]*c[3])*d;o[2]=(a[13]*s[5]-a[14]*s[4]+a[15]*s[3])*d;o[3]=(-a[9]*s[5]+a[10]*s[4]-a[11]*s[3])*d;
      o[4]=(-a[4]*c[5]+a[6]*c[2]-a[7]*c[1])*d;o[5]=(a[0]*c[5]-a[2]*c[2]+a[3]*c[1])*d;o[6]=(-a[12]*s[5]+a[14]*s[2]-a[15]*s[1])*d;o[7]=(a[8]*s[5]-a[10]*s[2]+a[11]*s[1])*d;
      o[8]=(a[4]*c[4]-a[5]*c[2]+a[7]*c[0])*d;o[9]=(-a[0]*c[4]+a[1]*c[2]-a[3]*c[0])*d;o[10]=(a[12]*s[4]-a[13]*s[2]+a[15]*s[0])*d;o[11]=(-a[8]*s[4]+a[9]*s[2]-a[11]*s[0])*d;
      o[12]=(-a[4]*c[3]+a[5]*c[1]-a[6]*c[0])*d;o[13]=(a[0]*c[3]-a[1]*c[1]+a[2]*c[0])*d;o[14]=(-a[12]*s[3]+a[13]*s[1]-a[14]*s[0])*d;o[15]=(a[8]*s[3]-a[9]*s[1]+a[10]*s[0])*d;return o;}
  };
  const hex=(h,k=1)=>typeof h==='string'?[parseInt(h.slice(1,3),16)/255*k,parseInt(h.slice(3,5),16)/255*k,parseInt(h.slice(5,7),16)/255*k]:h.map(v=>v*k);

  // ═════════════ Programas ═════════════
  const LIGHTS=8,BONES=24,HEAD='#version 300 es\nprecision highp float;precision highp int;precision highp sampler2DArray;precision highp sampler2DShadow;\n';
  const VERT=skin=>HEAD+`layout(location=0) in vec3 a_p;layout(location=1) in vec3 a_n;layout(location=2) in vec4 a_c;layout(location=3) in ${skin?'uvec4 a_b':'vec2 a_uv'};${skin?'layout(location=4) in vec4 a_w;uniform mat4 u_bone['+BONES+'];':''}
    uniform mat4 u_model,u_view,u_proj,u_sun;out vec3 v_p,v_n,v_o,v_on;out vec4 v_c;out vec2 v_uv;out vec4 v_s;flat out int v_m;
    void main(){vec4 p=vec4(a_p${skin?'*3.':''},1.);vec3 n=a_n;${skin?'mat4 m=a_w.x*u_bone[a_b.x]+a_w.y*u_bone[a_b.y]+a_w.z*u_bone[a_b.z]+a_w.w*u_bone[a_b.w];p=m*p;n=mat3(m)*n;v_uv=vec2(0.);':'v_uv=a_uv;'}
      vec4 w=u_model*p;v_p=w.xyz;v_n=mat3(u_model)*n;v_o=a_p${skin?'*3.':''};v_on=a_n;v_c=a_c;v_m=int(a_c.a*255.+.5);v_s=u_sun*w;gl_Position=u_proj*u_view*w;}`;
  const FRAG=skin=>HEAD+`in vec3 v_p,v_n,v_o,v_on;in vec4 v_c,v_s;in vec2 v_uv;flat in int v_m;layout(location=0) out vec4 o_c;layout(location=1) out vec4 o_n;layout(location=2) out vec4 o_g;
    uniform mat4 u_view;uniform vec3 u_eye,u_sky,u_ground,u_keyDir,u_key,u_fog,u_rimL,u_rimR,u_tint,u_glow;uniform vec4 u_lp[${LIGHTS}],u_lc[${LIGHTS}],u_ld[${LIGHTS}];uniform vec3 u_far;uniform float u_id,u_flat,u_time,u_ink;uniform int u_n;
    uniform sampler2DArray u_tex;uniform sampler2DShadow u_shade;
    vec3 tri(int l,vec3 p,vec3 n,float s){vec3 w=pow(abs(n),vec3(4.));w/=w.x+w.y+w.z;return texture(u_tex,vec3(p.zy*s,float(l))).rgb*w.x+texture(u_tex,vec3(p.xz*s,float(l))).rgb*w.y+texture(u_tex,vec3(p.xy*s,float(l))).rgb*w.z;}
    void main(){
      vec3 n=normalize(v_n),v=normalize(u_eye-v_p);if(!gl_FrontFacing)n=-n;vec3 base=v_c.rgb;base*=base;float gloss=0.,glow=0.,part;
      ${skin?`int mat=v_m&15;part=float(v_m>>4)/16.;
      vec3 br=tri(0,v_o,v_on,1.7);base*=.8+.4*br.r;
      if(mat==7){vec3 h=tri(1,v_o,v_on,2.1);base=h*h;}
      else if(mat==1||mat==12){float weave=sin(v_o.x*900.)*sin(v_o.y*900.);base*=1.+.05*weave*smoothstep(3.,1.,distance(u_eye,v_p));}
      else if(mat==9){float w=sin(v_o.y*118.+sin(v_o.x*22.)*.35);base=mix(base,vec3(.82,.72,.56)*(.8+.4*br.r),smoothstep(.05,.22,w));}
      else if(mat==11){vec2 q=abs(fract(v_o.xy*17.)-.5);base*=1.-.42*smoothstep(.3,.34,q.x)-.42*smoothstep(.3,.34,q.y);}
      else if(mat==8){base*=.72+.56*tri(0,v_o,v_on,5.).g;}
      else if(mat==5){base*=.7+.6*texture(u_tex,vec3(v_o.xy*vec2(9.,1.6),0.)).g;}
      if(mat==3)gloss=.9;if(mat==4)gloss=.3;if(mat==10)gloss=1.;if(mat==2)gloss=.1;if(mat==6)glow=1.;`
      :`int lay=v_m&31;glow=float((v_m>>5)&3)/3.;part=float(v_m>>7)*.5+float(lay)/64.;vec4 tx=texture(u_tex,vec3(v_uv,float(lay)));vec3 t=tx.rgb;if(lay==0)base*=.74+.52*t.r;else base*=t*t;if(lay==12)gloss=.6;if(lay==13)gloss=.55;`}
      base*=u_tint;
      // Sombra del foco principal, con el borde cuarteado de un pincel seco.
      vec3 s=v_s.xyz/v_s.w*.5+.5;float sh=1.;if(all(greaterThan(s,vec3(.002)))&&all(lessThan(s,vec3(.998)))){sh=0.;for(int i=0;i<4;i++)sh+=texture(u_shade,vec3(s.xy+vec2(i&1,i>>1)*.0009-.00045,s.z-.0016));sh*=.25;}
      float k=dot(n,u_keyDir),lit=smoothstep(.02,.1,k)*sh;vec3 light=mix(u_ground,u_sky,smoothstep(-.7,.8,n.y))+u_key*(lit*.72+smoothstep(.55,.63,k)*sh*.28);
      vec3 shine=vec3(0.);
      for(int i=0;i<u_n;i++){vec3 d=u_lp[i].xyz-v_p;float r=length(d);d/=r;float a=max(0.,1.-r/u_lp[i].w);a*=a;if(u_ld[i].w>-1.)a*=smoothstep(u_ld[i].w,mix(u_ld[i].w,1.,.35),dot(-d,u_ld[i].xyz));float q=dot(n,d);light+=u_lc[i].rgb*a*(smoothstep(-.05,.12,q)*.6+smoothstep(.45,.55,q)*.4);
        if(gloss>0.)shine+=u_lc[i].rgb*a*smoothstep(.93,.97,dot(n,normalize(d+v)))*gloss;}
      if(gloss>0.)shine+=u_key*sh*smoothstep(.94,.975,dot(n,normalize(u_keyDir+v)))*gloss*.7;
      vec3 c=base*light+shine*.6;
      // Contraluz: un color por cada costado de la pantalla, como los focos del club.
      vec3 nv=mat3(u_view)*n;float f=1.-max(0.,dot(n,v));float edge=smoothstep(.5,.72,f);c+=(u_rimL*smoothstep(.1,.6,-nv.x)+u_rimR*smoothstep(.1,.6,nv.x)+(u_rimL+u_rimR)*.25*smoothstep(.4,.9,nv.y))*edge*(.35+base*1.6);
      c=mix(c,u_tint*u_flat*.02+(u_rimL*smoothstep(.0,.5,-nv.x)+u_rimR*smoothstep(.0,.5,nv.x)+(u_rimL+u_rimR)*.5*smoothstep(.2,.8,nv.y))*smoothstep(.62,.7,f),u_flat);
      vec3 g=glow*base*(1.+u_glow*2.);c=mix(c,base*(1.35+u_glow)+glow*.12,glow);
      float dist=distance(u_eye,v_p),fog=smoothstep(u_far.x,u_far.y,dist)*u_far.z;c=mix(c,u_fog,fog*(1.-glow*.6));
      o_c=vec4(c,1.);o_n=vec4(nv.xy*.5+.5,fract(u_id+part),(1.-glow*.75)*u_ink*(1.-fog*.8));o_g=vec4(g*(1.-fog*.5),1.);}`;
  const SHADOW=skin=>HEAD+`layout(location=0) in vec3 a_p;${skin?'layout(location=3) in uvec4 a_b;layout(location=4) in vec4 a_w;uniform mat4 u_bone['+BONES+'];':''}uniform mat4 u_model,u_sun;void main(){vec4 p=vec4(a_p${skin?'*3.':''},1.);${skin?'p=(a_w.x*u_bone[a_b.x]+a_w.y*u_bone[a_b.y]+a_w.z*u_bone[a_b.z]+a_w.w*u_bone[a_b.w])*p;':''}gl_Position=u_sun*u_model*p;}`;
  const FULL=HEAD+'out vec2 v;void main(){v=vec2(gl_VertexID&1,gl_VertexID>>1)*2.;gl_Position=vec4(v*2.-1.,0.,1.);}';
  const NOISE='float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*vn(p);p=p*2.03+7.1;a*=.5;}return s;}';
  const SKY=HEAD+NOISE+`in vec2 v;layout(location=0) out vec4 o_c;layout(location=1) out vec4 o_n;layout(location=2) out vec4 o_g;uniform mat4 u_inv;uniform vec3 u_eye,u_top,u_mid,u_low,u_moonDir,u_moon,u_cloud;uniform float u_time,u_stars,u_amount,u_size;
    void main(){vec4 q=u_inv*vec4(v*2.-1.,1.,1.);vec3 d=normalize(q.xyz/q.w-u_eye);float y=d.y;vec3 c=mix(u_low,u_mid,smoothstep(-.12,.2,y));c=mix(c,u_top,smoothstep(.12,.62,y));vec3 g=vec3(0.);
      vec2 a=vec2(atan(d.x,-d.z),asin(clamp(y,-1.,1.)));vec2 sg=a*vec2(46.,46.),si=floor(sg);float sr=h1(si);vec2 sp=fract(sg)-.5-(vec2(h1(si+3.),h1(si+9.))-.5)*.6;float st=smoothstep(.055*sr,.0,length(sp))*step(.72,sr)*u_stars*smoothstep(.02,.2,y);c+=st*(.55+.45*sin(u_time*2.+sr*40.));
      float m=distance(d,normalize(u_moonDir)),disc=smoothstep(u_size,u_size*.97,m);
      if(u_size>0.){c+=u_moon*.34*exp(-m*7.)+u_moon*.2*exp(-m*2.2);vec2 mp=vec2(dot(d-normalize(u_moonDir),normalize(cross(normalize(u_moonDir),vec3(0,1,0)))),d.y-normalize(u_moonDir).y)/u_size;float cr=smoothstep(.45,.62,fbm(mp*2.6+4.));vec3 mc=u_moon*(1.12-.34*cr)*(1.-.22*smoothstep(.2,1.,length(mp-vec2(-.3,.3))));c=mix(c,mc,disc);g+=u_moon*disc*.45;}
      if(u_amount>0.){vec2 w=d.xz/max(.06,y+.1);float n=fbm(w*.55+vec2(u_time*.008,0.)),n2=fbm(w*.55+vec2(u_time*.008,-.22));float cl=smoothstep(1.-u_amount,1.-u_amount+.05,n)*smoothstep(.0,.14,y);float up=smoothstep(.0,.12,n-n2);c=mix(c,mix(u_cloud*.62,u_cloud*1.25,up)+u_moon*.16*exp(-m*3.),cl*.92);g*=1.-cl;float line=smoothstep(1.-u_amount-.022,1.-u_amount,n)*(1.-smoothstep(1.-u_amount,1.-u_amount+.012,n));c=mix(c,u_cloud*.32,line*.6*smoothstep(.0,.14,y));}
      o_c=vec4(c,1.);o_n=vec4(.5,.5,0.,1.);o_g=vec4(g,1.);}`;
  // Haces, resplandores y partículas: siempre suman luz y se funden al tocar lo que tienen delante.
  const FXV=HEAD+'layout(location=0) in vec3 a_p;layout(location=1) in vec4 a_c;layout(location=2) in vec4 a_q;uniform mat4 u_view,u_proj;out vec4 v_c,v_q;out float v_z;void main(){vec4 e=u_view*vec4(a_p,1.);v_z=-e.z;v_c=a_c;v_q=a_q;gl_Position=u_proj*e;}';
  const FXF=HEAD+NOISE+`in vec4 v_c,v_q;in float v_z;layout(location=0) out vec4 o_c;layout(location=1) out vec4 o_g;uniform sampler2D u_depth;uniform vec2 u_px;uniform vec2 u_clip;uniform float u_time;
    float lin(float d){float z=d*2.-1.;return 2.*u_clip.x*u_clip.y/(u_clip.y+u_clip.x-z*(u_clip.y-u_clip.x));}
    void main(){float z=lin(texture(u_depth,gl_FragCoord.xy*u_px).r);if(v_z>z)discard;float soft=clamp((z-v_z)*2.2,0.,1.),a=1.;int k=int(v_q.z+.5);vec2 p=v_q.xy;float g=.5,solid=0.;
      if(k==0){a=max(0.,1.-length(p));a*=a;}
      else if(k==1){float side=1.-abs(p.x);a=side*side*(1.-p.y)*(.75+.25*vn(vec2(p.x*3.+v_q.w,p.y*7.-u_time*.7)));g=.16;}
      else if(k==2){a=smoothstep(1.,.0,abs(p.x));a=a*a+pow(a,12.)*1.6;g=1.;}
      else if(k==3){float r=length(p),f=fbm(p*1.8+v_q.w*7.+vec2(0.,-u_time*.12));a=smoothstep(1.,.25,r+f*.55);g=0.;solid=1.;}
      else if(k==4){solid=1.;g=0.;}
      else if(k==5){float f=vn(vec2(p.x*2.6,p.y*2.2-u_time*3.4)+v_q.w)*.8+vn(vec2(p.x*6.,p.y*5.-u_time*6.)+v_q.w)*.3;a=smoothstep(.2,.5,f+.75-abs(p.x)*1.15-(p.y*.5+.5)*.95);g=.8;}
      else if(k==6){float f=fbm(vec2(p.x*2.+v_q.w+u_time*.03,p.y*1.4));a=smoothstep(.15,.75,f)*(1.-p.y*p.y)*(1.-smoothstep(.75,1.,abs(p.x)));g=0.;solid=1.;}
      a*=v_c.a*mix(1.,soft,k==4?0.:1.);if(a<.003)discard;o_c=vec4(v_c.rgb*a,solid*a);o_g=vec4(v_c.rgb*a*g,solid*a);}`;
  const BLUR=HEAD+'in vec2 v;out vec4 o;uniform sampler2D u_a;uniform vec2 u_d;void main(){vec3 c=texture(u_a,v).rgb*.227;c+=(texture(u_a,v+u_d*1.385).rgb+texture(u_a,v-u_d*1.385).rgb)*.316;c+=(texture(u_a,v+u_d*3.231).rgb+texture(u_a,v-u_d*3.231).rgb)*.0703;o=vec4(c,1.);}';
  const MIX=HEAD+NOISE+`in vec2 v;out vec4 o;uniform sampler2D u_c,u_n,u_g,u_b1,u_b2,u_depth;uniform vec2 u_px,u_clip;uniform float u_w,u_time,u_bloom,u_fade,u_bars,u_vig,u_sat,u_flash;uniform vec3 u_ink,u_fadeC,u_grade;
    float lin(float d){float z=d*2.-1.;return 2.*u_clip.x*u_clip.y/(u_clip.y+u_clip.x-z*(u_clip.y-u_clip.x));}
    void main(){vec2 p=v;vec3 c=texture(u_c,p).rgb;vec4 n=texture(u_n,p);float d=lin(texture(u_depth,p).r),e=0.;
      // Tinta: donde la profundidad salta, el volumen quiebra o cambia la pieza. Más gruesa por fuera que por dentro.
      for(int i=0;i<8;i++){float a=float(i)*.7854+.39;vec2 q=vec2(cos(a),sin(a))*u_px*u_w;vec2 s=p+q*1.5;float dn=lin(texture(u_depth,s).r);float jump=abs(dn-d)/max(.4,min(d,dn));e=max(e,smoothstep(.035,.09,jump)*max(n.a,texture(u_n,s).a));
        vec4 m=texture(u_n,p+q*.8);float nd=length(m.xy-n.xy);e=max(e,smoothstep(.3,.62,nd)*.85*min(m.a,n.a));if(abs(m.z-n.z)>.012&&jump<.09)e=max(e,.9*min(m.a,n.a));}
      c=mix(c,u_ink+c*.06,e);
      c+=(texture(u_b1,p).rgb*.75+texture(u_b2,p).rgb*.9)*u_bloom;
      c=c/(1.+max(max(c.r,c.g),c.b)*.22);c=min(pow(max(c,0.),vec3(.4545)),1.);float l=dot(c,vec3(.3,.59,.11));c=mix(vec3(l),c,u_sat)*u_grade;c=clamp(c,0.,1.);c=mix(c,c*c*(3.-2.*c),.35);
      vec2 q=p-.5;c*=1.-u_vig*dot(q,q)*1.7;c+=(h1(p*vec2(1931.,1097.)+fract(u_time)*7.)-.5)*.022;
      c=mix(c,vec3(1.),u_flash);c=mix(c,u_fadeC,u_fade);if(p.y<u_bars||p.y>1.-u_bars)c=vec3(.012,.008,.02);o=vec4(c,1.);}`;
  const FXAA=HEAD+`in vec2 v;out vec4 o;uniform sampler2D u_a;uniform vec2 u_px;float L(vec3 c){return dot(c,vec3(.3,.59,.11));}
    void main(){vec3 m=texture(u_a,v).rgb;float nw=L(texture(u_a,v+vec2(-1,-1)*u_px).rgb),ne=L(texture(u_a,v+vec2(1,-1)*u_px).rgb),sw=L(texture(u_a,v+vec2(-1,1)*u_px).rgb),se=L(texture(u_a,v+vec2(1,1)*u_px).rgb),c=L(m);float lo=min(c,min(min(nw,ne),min(sw,se))),hi=max(c,max(max(nw,ne),max(sw,se)));if(hi-lo<max(.03,hi*.1)){o=vec4(m,1.);return;}
      vec2 d=vec2(-((nw+ne)-(sw+se)),(nw+sw)-(ne+se));float r=max((nw+ne+sw+se)*.03125,.0078);d=clamp(d/(min(abs(d.x),abs(d.y))+r),-8.,8.)*u_px;vec3 a=.5*(texture(u_a,v+d*(1./3.-.5)).rgb+texture(u_a,v+d*(2./3.-.5)).rgb),b=a*.5+.25*(texture(u_a,v-d*.5).rgb+texture(u_a,v+d*.5).rgb);float bl=L(b);o=vec4(bl<lo||bl>hi?a:b,1.);}`;

  function create(canvas){
    const gl=canvas.getContext('webgl2',{alpha:false,antialias:false,depth:false,powerPreference:'high-performance',preserveDrawingBuffer:false});if(!gl)return null;
    const wide=!!gl.getExtension('EXT_color_buffer_float')||!!gl.getExtension('EXT_color_buffer_half_float');gl.getExtension('OES_texture_float_linear');
    function program(vs,fs){
      const p=gl.createProgram();for(const [type,src] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));gl.attachShader(p,s);}
      gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));const u={};for(let i=0,n=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);i<n;i++){const q=gl.getActiveUniform(p,i).name.replace('[0]','');u[q]=gl.getUniformLocation(p,q);}return{p,u};
    }
    const NIL=HEAD+'void main(){}';
    const P={skin:program(VERT(true),FRAG(true)),still:program(VERT(false),FRAG(false)),skinS:program(SHADOW(true),NIL),stillS:program(SHADOW(false),NIL),sky:program(FULL,SKY),fx:program(FXV,FXF),blur:program(FULL,BLUR),mix:program(FULL,MIX),fxaa:program(FULL,FXAA)};
    const empty=gl.createVertexArray();

    // ── Mallas ──
    function buffer(data,kind=gl.ARRAY_BUFFER,use=gl.STATIC_DRAW){const b=gl.createBuffer();gl.bindBuffer(kind,b);gl.bufferData(kind,data,use);return b;}
    function skinned(verts,faces,count){
      const vao=gl.createVertexArray();gl.bindVertexArray(vao);buffer(verts);const S=24;for(const [i,n,t,norm,at,int] of [[0,3,gl.SHORT,true,0],[1,3,gl.BYTE,true,8],[2,4,gl.UNSIGNED_BYTE,true,12],[3,4,gl.UNSIGNED_BYTE,false,16,1],[4,4,gl.UNSIGNED_BYTE,true,20]]){gl.enableVertexAttribArray(i);if(int)gl.vertexAttribIPointer(i,n,t,S,at);else gl.vertexAttribPointer(i,n,t,norm,S,at);}
      buffer(faces,gl.ELEMENT_ARRAY_BUFFER);gl.bindVertexArray(null);return{vao,count,type:gl.UNSIGNED_SHORT,skin:true};
    }
    /** verts: 7 palabras de 32 bits por vértice: posición, normal empaquetada, color+capa, uv. */
    function still(verts,faces){
      const vao=gl.createVertexArray();gl.bindVertexArray(vao);buffer(verts);const S=28;for(const [i,n,t,norm,at] of [[0,3,gl.FLOAT,false,0],[1,3,gl.BYTE,true,12],[2,4,gl.UNSIGNED_BYTE,true,16],[3,2,gl.FLOAT,false,20]]){gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,n,t,norm,S,at);}
      buffer(faces,gl.ELEMENT_ARRAY_BUFFER);gl.bindVertexArray(null);return{vao,count:faces.length,type:gl.UNSIGNED_INT,skin:false};
    }
    function models(bytes){
      const n=new DataView(bytes).getUint32(0,true),head=JSON.parse(new TextDecoder().decode(new Uint8Array(bytes,4,n)));const base=4+n,out={};
      for(const m of head){const mesh=skinned(new Uint8Array(bytes,base+m.at,m.verts*24),new Uint16Array(bytes.slice(base+m.faces,base+m.faces+m.index*2)),m.index);out[m.name]={...mesh,name:m.name,bones:m.bones.map(([name,parent,at])=>({name,parent,at}))};}
      for(const [k,m] of Object.entries(out))m.low=out[k+'-lejos']||m;return out;
    }

    // ── Texturas ──
    let array=null;const LAYERS=24;
    /** Hoja de 4 columnas; cada celda es una capa que se repite. */
    function textures(image,cells,size=512){
      array=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D_ARRAY,array);gl.texStorage3D(gl.TEXTURE_2D_ARRAY,Math.log2(size)+1,gl.RGBA8,size,size,LAYERS);const c=document.createElement('canvas');c.width=c.height=size;const x=c.getContext('2d',{willReadFrequently:true});
      for(let i=0;i<LAYERS;i++){if(i<cells&&image){const s=image.width/4;x.drawImage(image,i%4*s,Math.floor(i/4)*s,s,s,0,0,size,size);}else{x.fillStyle='#fff';x.fillRect(0,0,size,size);}gl.texSubImage3D(gl.TEXTURE_2D_ARRAY,0,0,0,i,size,size,1,gl.RGBA,gl.UNSIGNED_BYTE,x.getImageData(0,0,size,size));}
      finish();
    }
    function finish(){gl.bindTexture(gl.TEXTURE_2D_ARRAY,array);gl.generateMipmap(gl.TEXTURE_2D_ARRAY);gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);const e=gl.getExtension('EXT_texture_filter_anisotropic');if(e)gl.texParameterf(gl.TEXTURE_2D_ARRAY,e.TEXTURE_MAX_ANISOTROPY_EXT,4);}
    /** Una capa pintada en un lienzo 2D (carteles). */
    function layer(i,paint,size=512){const c=document.createElement('canvas');c.width=c.height=size;paint(c.getContext('2d'),size);gl.bindTexture(gl.TEXTURE_2D_ARRAY,array);gl.texSubImage3D(gl.TEXTURE_2D_ARRAY,0,0,0,i,size,size,1,gl.RGBA,gl.UNSIGNED_BYTE,c);finish();}

    // ── Lienzos intermedios ──
    let W=0,H=0,T=null;const kill=[];
    function texture(w,h,fmt,filter=gl.LINEAR){const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texStorage2D(gl.TEXTURE_2D,1,fmt,w,h);for(const [k,v] of [[gl.TEXTURE_MIN_FILTER,filter],[gl.TEXTURE_MAG_FILTER,filter],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v);kill.push(()=>gl.deleteTexture(t));return t;}
    function target(list,depth){const f=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,f);list.forEach((t,i)=>gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0+i,gl.TEXTURE_2D,t,0));if(depth)gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,depth,0);gl.drawBuffers(list.map((_,i)=>gl.COLOR_ATTACHMENT0+i));kill.push(()=>gl.deleteFramebuffer(f));return f;}
    const SUN=1536,sunTex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,sunTex);gl.texStorage2D(gl.TEXTURE_2D,1,gl.DEPTH_COMPONENT24,SUN,SUN);for(const [k,v] of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE],[gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE],[gl.TEXTURE_COMPARE_FUNC,gl.LEQUAL]])gl.texParameteri(gl.TEXTURE_2D,k,v);
    const sunBuf=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,sunBuf);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,sunTex,0);gl.drawBuffers([gl.NONE]);
    function size(w,h){
      if(w===W&&h===H)return;W=w;H=h;canvas.width=w;canvas.height=h;for(const k of kill.splice(0))k();const hdr=wide?gl.RGBA16F:gl.RGBA8,q=[max(1,w>>2),max(1,h>>2)],o=[max(1,w>>3),max(1,h>>3)];
      const c=texture(w,h,hdr),n=texture(w,h,gl.RGBA8,gl.NEAREST),g=texture(w,h,hdr),d=texture(w,h,gl.DEPTH_COMPONENT24,gl.NEAREST),b1=texture(...q,hdr),b1b=texture(...q,hdr),b2=texture(...o,hdr),b2b=texture(...o,hdr),last=texture(w,h,gl.RGBA8);
      T={c,n,g,d,b1,b1b,b2,b2b,last,q,o,main:target([c,n,g],d),fx:target([c,g]),fb1:target([b1]),fb1b:target([b1b]),fb2:target([b2]),fb2b:target([b2b]),out:target([last])};
    }
    function bind(unit,tex,kind=gl.TEXTURE_2D){gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(kind,tex);}
    function full(pr,fbo,w,h){gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);gl.viewport(0,0,w,h);gl.useProgram(pr.p);gl.bindVertexArray(empty);}

    // ── Haces y partículas: todo en un solo búfer por cuadro ──
    const FXN=11,fxData=new Float32Array(FXN*6*2600),fxVao=gl.createVertexArray(),fxBuf=gl.createBuffer();gl.bindVertexArray(fxVao);gl.bindBuffer(gl.ARRAY_BUFFER,fxBuf);gl.bufferData(gl.ARRAY_BUFFER,fxData.byteLength,gl.DYNAMIC_DRAW);[[0,3,0],[1,4,12],[2,4,28]].forEach(([i,n,at])=>{gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,n,gl.FLOAT,false,FXN*4,at);});gl.bindVertexArray(null);let fxAt=0;
    function quad(a,b,c,d,col,al,kind,seed,q=[[-1,-1],[1,-1],[1,1],[-1,1]]){if(fxAt+FXN*6>fxData.length)return;for(const i of [0,1,2,0,2,3]){const p=[a,b,c,d][i];fxData.set([p[0],p[1],p[2],col[0],col[1],col[2],al,q[i][0],q[i][1],kind,seed],fxAt);fxAt+=FXN;}}

    /** Pinta una escena entera. */
    function frame(s){
      const t=s.time||0,cam=s.cam,near=cam.near||.08,far=cam.far||140,view=X.look(cam.eye,cam.at,cam.roll||0),proj=X.persp(cam.fov||.8,W/H,near,far),eye=cam.eye;
      if(cam.shift){proj[8]=cam.shift[0];proj[9]=cam.shift[1];}
      const key=s.key||{},dir=(()=>{const d=key.dir||[.4,.8,.5],l=Math.hypot(...d);return d.map(v=>v/l);})(),c=key.at||[0,1,0],r=key.size||6,sunView=X.look([c[0]+dir[0]*30,c[1]+dir[1]*30,c[2]+dir[2]*30],c),sun=X.mul(X.ortho(r,r,1,60),sunView);
      const items=s.items.filter(q=>q&&q.mesh);
      gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.disable(gl.BLEND);
      // Sombras
      gl.bindFramebuffer(gl.FRAMEBUFFER,sunBuf);gl.viewport(0,0,SUN,SUN);gl.clear(gl.DEPTH_BUFFER_BIT);gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(1.5,2);gl.disable(gl.CULL_FACE);
      if((key.color||key.k)!==0)for(const pass of ['skinS','stillS']){const pr=P[pass];gl.useProgram(pr.p);gl.uniformMatrix4fv(pr.u.u_sun,false,sun);for(const q of items){if(q.mesh.skin!==(pass==='skinS')||q.cast===false)continue;gl.uniformMatrix4fv(pr.u.u_model,false,q.model||X.id());if(q.mesh.skin)gl.uniformMatrix4fv(pr.u.u_bone,false,q.bones);const g=q.mesh.low||q.mesh;gl.bindVertexArray(g.vao);gl.drawElements(gl.TRIANGLES,g.count,g.type,0);}}
      gl.disable(gl.POLYGON_OFFSET_FILL);
      // Cielo y cuerpo de la escena
      gl.bindFramebuffer(gl.FRAMEBUFFER,T.main);gl.viewport(0,0,W,H);gl.clear(gl.DEPTH_BUFFER_BIT);gl.disable(gl.DEPTH_TEST);const sky=s.sky||{},K=P.sky.u;
      gl.useProgram(P.sky.p);gl.bindVertexArray(empty);gl.uniformMatrix4fv(K.u_inv,false,X.inverse(X.mul(proj,view)));gl.uniform3fv(K.u_eye,eye);for(const [k,d] of [['top','#0b0720'],['mid','#1a1040'],['low','#2c1a55'],['moon','#e9e0ff'],['cloud','#3a2c74']])gl.uniform3fv(K['u_'+k],lin(sky[k]||d));gl.uniform3fv(K.u_moonDir,sky.moonDir||[.5,.4,-1]);gl.uniform1f(K.u_time,t);gl.uniform1f(K.u_stars,sky.stars??0);gl.uniform1f(K.u_amount,sky.clouds??0);gl.uniform1f(K.u_size,sky.size??0);gl.drawArrays(gl.TRIANGLES,0,3);
      gl.enable(gl.DEPTH_TEST);gl.enable(gl.CULL_FACE);bind(0,array,gl.TEXTURE_2D_ARRAY);bind(1,sunTex);
      const lights=(s.lights||[]).slice(0,LIGHTS),lp=new Float32Array(LIGHTS*4),lc=new Float32Array(LIGHTS*4),ld=new Float32Array(LIGHTS*4).fill(-2);lights.forEach((l,i)=>{lp.set([...l.p,l.r||6],i*4);lc.set([...lin(l.c,l.k??1),1],i*4);if(l.to){const d=[l.to[0]-l.p[0],l.to[1]-l.p[1],l.to[2]-l.p[2]],n=Math.hypot(...d);ld.set([d[0]/n,d[1]/n,d[2]/n,cos(l.cone||.4)],i*4);}});
      const amb=s.ambient||{},fog=s.fog||{},rim=s.rim||{};
      for(const name of ['still','skin']){
        const pr=P[name],u=pr.u;gl.useProgram(pr.p);gl.uniform1i(u.u_tex,0);gl.uniform1i(u.u_shade,1);gl.uniformMatrix4fv(u.u_view,false,view);gl.uniformMatrix4fv(u.u_proj,false,proj);gl.uniformMatrix4fv(u.u_sun,false,sun);gl.uniform3fv(u.u_eye,eye);gl.uniform3fv(u.u_sky,lin(amb.sky||'#5a4a8c',amb.k??.7));gl.uniform3fv(u.u_ground,lin(amb.ground||'#2a1c44',amb.k??.7));gl.uniform3fv(u.u_keyDir,dir);gl.uniform3fv(u.u_key,lin(key.color||'#fff0d8',key.k??1));gl.uniform3fv(u.u_fog,lin(fog.color||'#1a1040'));gl.uniform3fv(u.u_far,[fog.near??30,fog.far??90,fog.k??1]);
        gl.uniform4fv(u.u_lp,lp);gl.uniform4fv(u.u_lc,lc);gl.uniform4fv(u.u_ld,ld);gl.uniform1i(u.u_n,lights.length);gl.uniform1f(u.u_time,t);
        items.forEach((q,i)=>{
          if(q.mesh.skin!==(name==='skin'))return;const rk=q.rim??1;gl.uniform3fv(u.u_rimL,lin(rim.left||'#ff3fb8',(rim.k??.8)*rk));gl.uniform3fv(u.u_rimR,lin(rim.right||'#36c8ff',(rim.k??.8)*rk));
          gl.uniformMatrix4fv(u.u_model,false,q.model||X.id());if(q.mesh.skin)gl.uniformMatrix4fv(u.u_bone,false,q.bones);gl.uniform3fv(u.u_tint,q.tint?lin(q.tint):[1,1,1]);gl.uniform3fv(u.u_glow,[q.glow||0,q.glow||0,q.glow||0]);gl.uniform1f(u.u_id,(i*.137)%1);gl.uniform1f(u.u_flat,q.flat||0);gl.uniform1f(u.u_ink,q.ink??1);
          if(q.two)gl.disable(gl.CULL_FACE);const g=q.far&&q.mesh.low||q.mesh;gl.bindVertexArray(g.vao);gl.drawElements(gl.TRIANGLES,g.count,g.type,0);if(q.two)gl.enable(gl.CULL_FACE);});
      }
      // Luz en el aire
      const list=s.fx||[];
      if(list.length){
        fxAt=0;const right=[view[0],view[4],view[8]],up=[view[1],view[5],view[9]],add=(p,...q)=>q.reduce((o,[v,k])=>[o[0]+v[0]*k,o[1]+v[1]*k,o[2]+v[2]*k],p);
        for(const f of list){
          const col=lin(f.c||'#ffffff',f.k??1),al=f.a??1,seed=f.seed||0;
          if(f.kind==='cone'||f.kind==='beam'){const a=f.from,b=f.to,d=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],e=[eye[0]-(a[0]+b[0])/2,eye[1]-(a[1]+b[1])/2,eye[2]-(a[2]+b[2])/2],x=[d[1]*e[2]-d[2]*e[1],d[2]*e[0]-d[0]*e[2],d[0]*e[1]-d[1]*e[0]],l=Math.hypot(...x)||1,s0=x.map(v=>v/l),w0=f.w0??.06,w1=f.w1??(f.kind==='beam'?w0:1);
            quad(add(a,[s0,-w0]),add(a,[s0,w0]),add(b,[s0,w1]),add(b,[s0,-w1]),col,al,f.kind==='beam'?2:1,seed,[[-1,0],[1,0],[1,1],[-1,1]]);continue;}
          const w=f.w??f.s??1,h=f.h??w,ca=cos(f.rot||0),sa=sin(f.rot||0),kind={glow:0,smoke:3,chip:4,fire:5,mist:6}[f.kind]??0;let rx=add([0,0,0],[right,ca*w],[up,sa*w]),uy=add([0,0,0],[right,-sa*h],[up,ca*h]);
          if(kind===5||kind===6)uy=[0,h,0];if(f.spin){const q=cos(f.spin);rx=rx.map(v=>v*q);}
          const p=f.p;quad(add(p,[rx,-1],[uy,-1]),add(p,[rx,1],[uy,-1]),add(p,[rx,1],[uy,1]),add(p,[rx,-1],[uy,1]),col,al,kind,seed);
        }
        gl.bindFramebuffer(gl.FRAMEBUFFER,T.fx);gl.disable(gl.DEPTH_TEST);gl.disable(gl.CULL_FACE);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);const u=P.fx.u;gl.useProgram(P.fx.p);bind(0,T.d);gl.uniform1i(u.u_depth,0);gl.uniform2f(u.u_px,1/W,1/H);gl.uniform2f(u.u_clip,near,far);gl.uniform1f(u.u_time,t);gl.uniformMatrix4fv(u.u_view,false,view);gl.uniformMatrix4fv(u.u_proj,false,proj);
        gl.bindVertexArray(fxVao);gl.bindBuffer(gl.ARRAY_BUFFER,fxBuf);gl.bufferSubData(gl.ARRAY_BUFFER,0,fxData.subarray(0,fxAt));gl.drawArrays(gl.TRIANGLES,0,fxAt/FXN);gl.disable(gl.BLEND);
      }
      gl.disable(gl.DEPTH_TEST);gl.disable(gl.CULL_FACE);
      const blur=(src,fbo,[w,h],dx,dy)=>{full(P.blur,fbo,w,h);bind(0,src);gl.uniform1i(P.blur.u.u_a,0);gl.uniform2f(P.blur.u.u_d,dx/w,dy/h);gl.drawArrays(gl.TRIANGLES,0,3);};
      blur(T.g,T.fb1b,T.q,1,0);blur(T.b1b,T.fb1,T.q,0,1);blur(T.b1,T.fb2b,T.o,1.6,0);blur(T.b2b,T.fb2,T.o,0,1.6);blur(T.b2,T.fb2b,T.o,3,0);blur(T.b2b,T.fb2,T.o,0,3);
      const g=s.grade||{},m=P.mix.u;full(P.mix,T.out,W,H);[T.c,T.n,T.g,T.b1,T.b2,T.d].forEach((x,i)=>bind(i,x));gl.uniform1i(m.u_c,0);gl.uniform1i(m.u_n,1);gl.uniform1i(m.u_g,2);gl.uniform1i(m.u_b1,3);gl.uniform1i(m.u_b2,4);gl.uniform1i(m.u_depth,5);gl.uniform2f(m.u_px,1/W,1/H);gl.uniform2f(m.u_clip,near,far);gl.uniform1f(m.u_w,(g.line??1)*max(.8,H/720));gl.uniform1f(m.u_time,t);gl.uniform1f(m.u_bloom,g.bloom??1);gl.uniform1f(m.u_fade,g.fade||0);gl.uniform3fv(m.u_fadeC,hex(g.fadeTo||'#05030c'));gl.uniform1f(m.u_bars,g.bars||0);gl.uniform1f(m.u_vig,g.vignette??.8);gl.uniform1f(m.u_sat,g.sat??1.12);gl.uniform1f(m.u_flash,g.flash||0);gl.uniform3fv(m.u_ink,lin(g.ink||'#120a1e'));gl.uniform3fv(m.u_grade,g.tint?hex(g.tint):[1,1,1]);gl.drawArrays(gl.TRIANGLES,0,3);
      full(P.fxaa,null,W,H);bind(0,T.last);gl.uniform1i(P.fxaa.u.u_a,0);gl.uniform2f(P.fxaa.u.u_px,1/W,1/H);gl.drawArrays(gl.TRIANGLES,0,3);
      return{view,proj};
    }
    // Los colores se escriben como se ven; las cuentas de luz se hacen en lineal.
    const memo=new Map();function lin(c,k=1){let v=c;if(typeof c==='string'){v=memo.get(c);if(!v){v=hex(c).map(q=>q*q);memo.set(c,v);}}return k===1?v:[v[0]*k,v[1]*k,v[2]*k];}
    return{gl,size,models,still,textures,layer,frame,get width(){return W;},get height(){return H;},lost:()=>gl.isContextLost(),X};
  }

  /** Descomprime gzip. Los navegadores de antes de 2023 no traen el suyo: para ellos va uno pequeño. */
  async function unzip(data){
    if(new Uint8Array(data,0,2)[0]!==31)return data;
    if(root.DecompressionStream)return new Response(new Blob([data]).stream().pipeThrough(new root.DecompressionStream('gzip'))).arrayBuffer();
    return inflate(new Uint8Array(data)).buffer;
  }
  function inflate(src){
    let at=10,bits=0,have=0;const size=new DataView(src.buffer,src.byteOffset+src.length-4).getUint32(0,true),out=new Uint8Array(size);let n=0;
    const need=k=>{while(have<k){bits|=src[at++]<<have;have+=8;}const v=bits&((1<<k)-1);bits>>>=k;have-=k;return v;};
    const tree=l=>{const c=new Uint16Array(16),o=new Uint16Array(16),s=new Uint16Array(l.length);for(const v of l)c[v]++;c[0]=0;for(let i=1;i<16;i++)o[i]=o[i-1]+c[i-1];l.forEach((v,i)=>{if(v)s[o[v]++]=i;});return{c,s};};
    const read=t=>{let code=0,first=0,i=0;for(let k=1;k<16;k++){code|=need(1);const c=t.c[k];if(code-c<first)return t.s[i+code-first];i+=c;first=first+c<<1;code<<=1;}throw Error('datos dañados');};
    const LB=[3,4,5,6,7,8,9,10,11,13,15,17,19,23,27,31,35,43,51,59,67,83,99,115,131,163,195,227,258],LX=[0,0,0,0,0,0,0,0,1,1,1,1,2,2,2,2,3,3,3,3,4,4,4,4,5,5,5,5,0],DB=[1,2,3,4,5,7,9,13,17,25,33,49,65,97,129,193,257,385,513,769,1025,1537,2049,3073,4097,6145,8193,12289,16385,24577],DX=[0,0,0,0,1,1,2,2,3,3,4,4,5,5,6,6,7,7,8,8,9,9,10,10,11,11,12,12,13,13];
    let end=0;while(!end){end=need(1);const kind=need(2);
      if(!kind){bits=have=0;const len=src[at]|src[at+1]<<8;at+=4;out.set(src.subarray(at,at+len),n);at+=len;n+=len;continue;}
      let L,D;if(kind===1){L=tree(Array.from({length:288},(_,i)=>i<144?8:i<256?9:i<280?7:8));D=tree(new Array(30).fill(5));}
      else{const a=need(5)+257,b=need(5)+1,c=need(4)+4,l=new Array(19).fill(0);[16,17,18,0,8,7,9,6,10,5,11,4,12,3,13,2,14,1,15].slice(0,c).forEach(i=>{l[i]=need(3);});const t=tree(l),q=[];while(q.length<a+b){const s=read(t);if(s<16)q.push(s);else{const v=s===16?q[q.length-1]:0,k=s===16?3+need(2):s===17?3+need(3):11+need(7);for(let i=0;i<k;i++)q.push(v);}}L=tree(q.slice(0,a));D=tree(q.slice(a));}
      for(;;){const s=read(L);if(s<256)out[n++]=s;else if(s===256)break;else{const len=LB[s-257]+need(LX[s-257]),q=read(D),d=DB[q]+need(DX[q]);for(let i=0;i<len;i++,n++)out[n]=out[n-d];}}
    }
    return out;
  }

  // ═════════════ Taller de escenarios ═════════════
  // Junta cajas, tubos, tejados y carteles en una sola malla. mat: capa de textura; glow: 0 a 3.
  function yard(){
    const v=[],f=[];let M=null;const f32=new Float32Array(1),u32=new Uint32Array(f32.buffer),i8=new Int8Array(4),n32=new Uint32Array(i8.buffer),u8=new Uint8Array(4),c32=new Uint32Array(u8.buffer);let words=[];
    function vert(p,n,col,uv,mat){if(M){p=X.point(M,p);n=X.vec(M,n);const l=Math.hypot(...n)||1;n=n.map(q=>q/l);}for(const q of p){f32[0]=q;words.push(u32[0]);}for(let i=0;i<3;i++)i8[i]=Math.round(n[i]*127);words.push(n32[0]);for(let i=0;i<3;i++)u8[i]=Math.round(min(1,max(0,col[i]))*255);u8[3]=mat;words.push(c32[0]);for(const q of uv){f32[0]=q;words.push(u32[0]);}return words.length/7-1;}
    const code=(o)=>(o.mat||0)|((o.glow||0)<<5)|((o.alt?1:0)<<7),col=(o,k=1)=>hex(o.c||'#ffffff',k);
    function face(a,b,c,d,n,o,uv,k=1){const m=code(o),q=col(o,k),i=[a,b,c,d].map((p,j)=>vert(p,n,q,uv[j],m));f.push(i[0],i[1],i[2],i[0],i[2],i[3]);}
    const api={
      at(m,fn){const old=M;M=old?X.mul(old,m):m;fn(api);M=old;return api;},
      /** Caja con el centro en (x,y,z). s: metros que cubre una vuelta de textura. */
      box(x,y,z,w,h,d,o={}){const a=w/2,b=h/2,c=d/2,s=o.s||1,t=o.taper||0,A=a*(1-t),C=c*(1-t),k=o.top??1;
        const P=[[-a,-b,c],[a,-b,c],[A,b,C],[-A,b,C],[-a,-b,-c],[a,-b,-c],[A,b,-C],[-A,b,-C]].map(p=>[p[0]+x,p[1]+y,p[2]+z]),r=(u,v,q=0)=>[[q,v/s],[q+u/s,v/s],[q+u/s,0],[q,0]],ux=o.u||0;
        face(P[0],P[1],P[2],P[3],[0,0,1],o,r(w,h,ux));face(P[5],P[4],P[7],P[6],[0,0,-1],o,r(w,h,ux));face(P[1],P[5],P[6],P[2],[1,0,0],o,r(d,h,ux));face(P[4],P[0],P[3],P[7],[-1,0,0],o,r(d,h,ux));const e=o.lid||o;face(P[3],P[2],P[6],P[7],[0,1,0],e,r(w,d),k);if(!o.open)face(P[4],P[5],P[1],P[0],[0,-1,0],o,r(w,d));return api;},
      quad(a,b,c,d,o={}){const u=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],w=[d[0]-a[0],d[1]-a[1],d[2]-a[2]],n=[u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0]],l=Math.hypot(...n)||1,s=o.s||1,lu=Math.hypot(...u)/s,lw=Math.hypot(...w)/s;face(a,b,c,d,n.map(q=>q/l),o,o.uv||[[0,lw],[lu,lw],[lu,0],[0,0]]);return api;},
      tri(a,b,c,o={}){const u=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],w=[c[0]-a[0],c[1]-a[1],c[2]-a[2]],n=[u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0]],l=Math.hypot(...n)||1,s=o.s||1,m=code(o),q=col(o),k=n.map(z=>z/l),i=[vert(a,k,q,[0,0],m),vert(b,k,q,[Math.hypot(...u)/s,0],m),vert(c,k,q,[0,Math.hypot(...w)/s],m)];f.push(...i);return api;},
      /** Tubo entre dos puntos; r1 y r2, radios. */
      tube(a,b,r1,o={}){const r2=o.r2??r1,N=o.n||10,d=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],L=Math.hypot(...d)||1e-6,y=d.map(q=>q/L),h=abs(y[1])<.95?[0,1,0]:[1,0,0],x0=[y[1]*h[2]-y[2]*h[1],y[2]*h[0]-y[0]*h[2],y[0]*h[1]-y[1]*h[0]],xl=Math.hypot(...x0),x=x0.map(q=>q/xl),z=[x[1]*y[2]-x[2]*y[1],x[2]*y[0]-x[0]*y[2],x[0]*y[1]-x[1]*y[0]],m=code(o),q=col(o),s=o.s||1,ring=[];
        for(let i=0;i<=N;i++){const t=i/N*PI*2,n=[0,1,2].map(j=>x[j]*cos(t)+z[j]*sin(t));ring.push([vert(a.map((v,j)=>v+n[j]*r1),n,q,[i/N*max(1,Math.round(r1*6.3/s)),L/s],m),vert(b.map((v,j)=>v+n[j]*r2),n,q,[i/N*max(1,Math.round(r1*6.3/s)),0],m)]);}
        for(let i=0;i<N;i++)f.push(ring[i][0],ring[i][1],ring[i+1][1],ring[i][0],ring[i+1][1],ring[i+1][0]);
        if(o.caps!==false)for(const [c,r,sg,k] of [[a,r1,-1,0],[b,r2,1,1]]){if(r<.002)continue;const n=y.map(q=>q*sg),o0=vert(c,n,q,[.5,.5],m),e=[];for(let i=0;i<=N;i++){const t=i/N*PI*2;e.push(vert(c.map((v,j)=>v+(x[j]*cos(t)+z[j]*sin(t))*r),n,q,[.5+cos(t)*r/s,.5+sin(t)*r/s],m));}for(let i=0;i<N;i++)sg>0?f.push(o0,e[i+1],e[i]):f.push(o0,e[i],e[i+1]);}return api;},
      line(points,r,o={}){for(let i=0;i<points.length-1;i++)api.tube(points[i],points[i+1],r,{n:6,...o});return api;},
      ball(c,r,o={}){const N=o.n||12,K=Math.ceil(N*.6),m=code(o),q=col(o),sq=o.squash||[1,1,1],id=[];for(let j=0;j<=K;j++){const a=-PI/2+PI*j/K;for(let i=0;i<=N;i++){const b=i/N*PI*2,n=[cos(a)*cos(b),sin(a),cos(a)*sin(b)],w=o.rough?1+(sin(n[0]*9+c[0]*7)*sin(n[1]*8+c[1]*5)*sin(n[2]*9+c[2]*3))*o.rough:1;id.push(vert([c[0]+n[0]*r*sq[0]*w,c[1]+n[1]*r*sq[1]*w,c[2]+n[2]*r*sq[2]*w],n,q,[i/N*(o.rep||2),1-j/K],m));}}for(let j=0;j<K;j++)for(let i=0;i<N;i++){const p=j*(N+1)+i;f.push(id[p],id[p+N+1],id[p+N+2],id[p],id[p+N+2],id[p+1]);}return api;},
      ring(c,R,r,o={}){const N=o.n||24,K=o.k||8,m=code(o),q=col(o),ax=o.axis||'y',id=[],from=o.from||0,to=o.to||PI*2;for(let i=0;i<=N;i++){const a=from+(to-from)*i/N;for(let j=0;j<=K;j++){const b=j/K*PI*2,w=[cos(a)*cos(b),sin(b),sin(a)*cos(b)],p=[cos(a)*(R+r*cos(b)),r*sin(b),sin(a)*(R+r*cos(b))],t=v=>ax==='y'?v:ax==='z'?[v[0],v[2],-v[1]]:[v[1],v[2],v[0]];const P0=t(p),n=t(w);id.push(vert([P0[0]+c[0],P0[1]+c[1],P0[2]+c[2]],n,q,[i/N*4,j/K],m));}}for(let i=0;i<N;i++)for(let j=0;j<K;j++){const p=i*(K+1)+j;f.push(id[p],id[p+1],id[p+K+2],id[p],id[p+K+2],id[p+K+1]);}return api;},
      /** Contorno plano [x,y] extruido en z. */
      slab(points,z0,z1,o={}){const m=code(o),q=col(o),s=o.s||1,P0=points,tris=ear(P0);for(const [z,sg] of [[z1,1],[z0,-1]]){const i=P0.map(p=>vert([p[0],p[1],z],[0,0,sg],q,[p[0]/s,-p[1]/s],m));for(const t of tris)sg>0?f.push(i[t[0]],i[t[1]],i[t[2]]):f.push(i[t[0]],i[t[2]],i[t[1]]);}for(let i=0;i<P0.length;i++){const a=P0[i],b=P0[(i+1)%P0.length];api.quad([a[0],a[1],z0],[b[0],b[1],z0],[b[0],b[1],z1],[a[0],a[1],z1],o.side||o);}return api;},
      get faces(){return f.length/3;},
      done(motor){const w=new Uint32Array(words),i=new Uint32Array(f);words=[];f.length=0;return motor?motor.still(w,i):{words:w,index:i};}
    };
    return api;
  }
  // Recorte de orejas: convierte un contorno cualquiera en triángulos (sentido contrario al reloj).
  function ear(p){let area=0;for(let i=0;i<p.length;i++){const a=p[i],b=p[(i+1)%p.length];area+=a[0]*b[1]-b[0]*a[1];}let l=p.map((_,i)=>i);if(area<0)l.reverse();const out=[],cr=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);let guard=0;while(l.length>3&&guard++<2000){let hit=false;for(let i=0;i<l.length;i++){const a=l[(i+l.length-1)%l.length],b=l[i],c=l[(i+1)%l.length];if(cr(p[a],p[b],p[c])<=1e-9)continue;if(l.some(q=>q!==a&&q!==b&&q!==c&&cr(p[a],p[b],p[q])>=0&&cr(p[b],p[c],p[q])>=0&&cr(p[c],p[a],p[q])>=0))continue;out.push([a,b,c]);l.splice(i,1);hit=true;break;}if(!hit)break;}if(l.length===3)out.push(l);if(area<0)return out.map(t=>t);return out;}

  const api={X,hex,create,yard,ear,unzip,inflate,LIGHTS,BONES};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.VeladaMotor=api;
})(typeof window!=='undefined'?window:globalThis);
