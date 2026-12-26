// Render WebGL2: iluminación original (plana) o moderna (sol, cielo, sombras en tiempo real)
"use strict";
(function () {
  const BRR = window.BRR;
  const sh = (gl, t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x)); return x; };
  const prog = (gl, vs, fs, attrs) => { const p = gl.createProgram(); gl.attachShader(p, sh(gl, gl.VERTEX_SHADER, vs)); gl.attachShader(p, sh(gl, gl.FRAGMENT_SHADER, fs));
    attrs.forEach((a, i) => gl.bindAttribLocation(p, i, a)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p)); return p; };
  const uniforms = (gl, p, names) => { const U = {}; for (const n of names) U[n] = gl.getUniformLocation(p, n); return U; };

  BRR.Renderer = class {
    constructor(canvas) {
      const gl = this.gl = canvas.getContext('webgl2', { antialias: true, powerPreference: 'high-performance' }); BRR.maxTex = gl ? gl.getParameter(gl.MAX_TEXTURE_SIZE) : 4096;
      if (!gl) throw new Error('Este navegador no tiene WebGL2');
      this.canvas = canvas;
      const VS = `#version 300 es
in vec3 p; in vec2 uv; in vec3 col; in float lay; in vec3 nrm; in vec4 iP; in vec4 iR; uniform mat4 VP; uniform mat4 W; uniform mat4 LVP; uniform vec3 cam; uniform float layK;
// iP, iR: sitio, tamaño, giro y tono de cada copia (bosque.js); en lo demás, valores neutros
vec3 gira(vec3 v){ return vec3(iR.x*v.x-iR.y*v.z,v.y,iR.y*v.x+iR.x*v.z); }
out vec2 vuv; out vec3 vcol; out vec3 wp; out vec3 rp; out vec4 lp; out float vwat; out vec3 vn; out float vo;
void main(){ vec4 w=W*vec4(gira(p)*iP.w+iP.xyz,1.); vo=p.z*.26+p.x*.12; vn=mat3(W)*gira(nrm); vuv=uv; vcol=col*iR.z;
  if(lay<-5.){ vec3 tc0=cam-w.xyz; tc0.y=0.; vec3 r=normalize(cross(vec3(0.,1.,0.),tc0)+vec3(1e-5,0.,0.)); w.xyz+=r*nrm.x+vec3(0.,nrm.y,0.); vn=normalize(tc0+vec3(0.,1e-4,0.)); }   // sprites: de cara a la cámara
  wp=w.xyz; rp=(iP.w==1.&&iP.x==0.&&iP.y==0.&&iP.z==0.&&lay>=-5.) ? mat3(W)*gira(p)+(W[3].xyz-cam) : w.xyz-cam;   // sitio respecto a la cámara: números pequeños, para que las cuentas de cerca no pierdan decimales (salían puntitos)
  lp=LVP*w; vwat=(lay<-0.5&&lay>-5.)?1.:0.;
  // capas: caras coplanarias posteriores se acercan un poco a la cámara (sustituye al orden de pintado del original)
  vec3 tc=cam-w.xyz; float d=length(tc); if(lay>0.) w.xyz+=tc/max(d,1e-3)*lay*layK*(0.003+d*0.00035);
  gl_Position=VP*w; }`;
      const FS = `#version 300 es
precision highp float; precision highp sampler2DShadow;
in float vo; in vec2 vuv; in vec3 vcol; in vec3 wp; in vec3 rp; in vec4 lp; in float vwat; in vec3 vn;
uniform float time; uniform vec3 animPal[16]; uniform int animN; uniform float animStep;
uniform sampler2D T; uniform sampler2DShadow SM; uniform int useTex; uniform int mode; uniform int shadows; uniform float smTexel; uniform mat4 LVP; uniform float smW; uniform vec3 smC;
uniform vec3 cam; uniform float far; uniform vec3 fogc; uniform vec3 L; uniform vec3 sunC; uniform vec3 skyC; uniform vec3 gndC; uniform float glow;
uniform float fogK; uniform float wet; uniform float gloss; uniform float toon; uniform float kjt; uniform float detK; uniform int nN; uniform vec4 nP[8]; uniform vec4 nF[8]; uniform vec4 nR[8]; uniform vec3 nC[8]; uniform vec4 hlP[16]; uniform vec4 hlD[16]; uniform int hlN; uniform float relief; uniform float gdet;
out vec4 o;
float lum3(vec3 c){ return dot(c,vec3(.299,.587,.114)); }
float hsh(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float vnoise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hsh(i),hsh(i+vec2(1,0)),f.x),mix(hsh(i+vec2(0,1)),hsh(i+vec2(1,1)),f.x),f.y); }
/* agua pintada en el suelo de los mapas grandes que llevan mar o lago (gdet 2): se conoce por su azul verdoso */
float azulw(vec3 c){ return step(c.r*1.55,c.b)*step(c.g*1.03,c.b)*step(c.b,c.g*1.6)*step(.14,c.b)*step(c.b,.66); }
/* ruido con su pendiente (x: valor; yz: derivadas), para las olas */
vec3 dnoise(vec2 p){ vec2 i=floor(p), f=fract(p), u=f*f*f*(f*(f*6.-15.)+10.), du=30.*f*f*(f*(f-2.)+1.); float a=hsh(i), b=hsh(i+vec2(1,0)), c=hsh(i+vec2(0,1)), e=hsh(i+vec2(1,1)); return vec3(a+(b-a)*u.x+(c-a)*u.y+(a-b-c+e)*u.x*u.y, du*(vec2(b,c)-a+(a-b-c+e)*u.yx)); }
/* faros: focos que alumbran hacia delante (de noche, con niebla o lluvia) */
/* neones bajo el coche: cuatro tubos alrededor de los bajos que iluminan lo que haya debajo y a los lados (terreno, puentes, túneles, autopista…) y un poco los faldones y las ruedas */
vec3 neon(vec3 rgb, vec3 alb, vec3 n){ for(int i=0;i<8;i++){ if(i>=nN) break; vec3 v=wp-nP[i].xyz; if(dot(v,v)>30.) continue; vec3 F=nF[i].xyz, D=nR[i].xyz, U=cross(F,D); float y=dot(v,U), gap=max(0.,-y-.35); if(y>.4) continue;
    vec2 h=vec2(nR[i].w,nF[i].w), q=abs(vec2(dot(v,D),dot(v,F)))-h+.28; float e=length(max(q,0.))+min(max(q.x,q.y),0.)-.28, s=.42+gap*.55, k=e>0.?exp(-e*e/(s*s))*.62+.38*exp(-e/(s*1.1)):mix(.62,1.,exp(e/.30));
    k*=(1.-smoothstep(1.3,1.9,e))*(1.-smoothstep(.0,.30,y))*mix(1.,.45,smoothstep(-.14,-.02,y))/(1.+gap*gap*1.6)*mix(.45,1.,clamp(abs(dot(n,U)),0.,1.)); float t=k*nP[i].w; vec3 c=nC[i]*(.42+.85*lum3(alb)); rgb=mix(rgb,c+rgb*.22,min(.94,t))+nC[i]*max(0.,t-.6)*.22; } return rgb; }
vec3 headl(vec3 n){ vec3 s=vec3(0.); for(int i=0;i<16;i++){ if(i>=hlN) break; vec3 v=wp-hlP[i].xyz; float dd=length(v); if(dd>48.) continue; vec3 l=v/max(dd,.01);
  float cone=smoothstep(.78,.94,dot(l,hlD[i].xyz)); float att=hlD[i].w*cone/(1.+dd*dd*.010); float ty=hlP[i].w; vec3 hc=ty<.5?vec3(1.,.94,.8):ty<1.5?vec3(.86,.93,1.08):ty<2.5?vec3(1.,.96,.88):vec3(1.,.8,.38); s+=hc*att*(max(dot(n,-l),0.)*.75+.25); } return s; }
float shadow(vec3 n){
  if(shadows==0) return 1.;
  /* «normal offset»: se mira la sombra un poco separado de la superficie (1,5 texels) -> sin el parpadeo de las sombras sobre la carrocería al moverse */
  float nl=max(dot(n,L),0.); vec4 lq=LVP*vec4(wp+n*smW*(1.5+2.*(1.-nl)),1.); vec3 q=lq.xyz/lq.w*.5+.5; if(q.x<0.||q.x>1.||q.y<0.||q.y>1.||q.z>1.) return 1.; float fade=smoothstep(.85,1.,max(abs(q.x-.5-smC.x),abs(q.y-.5-smC.y))*smC.z); if(fade>=1.) return 1.;   /* smC: el centro de verdad (el mapa se mueve a saltos) */
  float b=0.00008+0.0002*(1.-nl); /* ~7-37 cm de 600 m: los coches en el suelo también dan sombra */ float s=0.;
  for(int i=-1;i<=1;i++) for(int j=-1;j<=1;j++) s+=texture(SM,vec3(q.xy+vec2(i,j)*smTexel,q.z-b));
  return mix(s/9.,1.,fade); }
/* suelo pintado de los mapas grandes (Baja y drift): un píxel ocupa casi un metro, así que de cerca se le añade tierra, piedrecitas y hierba */
vec3 gdetail(vec3 b, float d){ vec2 q=wp.xz; float k=1.-smoothstep(45.,170.,d), n1=1.-smoothstep(9.,42.,d), px=length(fwidth(q));
  vec2 j=vec2(vnoise(q*1.7)+.5*vnoise(q*5.3),vnoise(q*1.7+31.)+.5*vnoise(q*5.3+17.))-.75; b=mix(b,texture(T,vuv+j*1.5/vec2(textureSize(T,0))).rgb,k);   /* bordes de color irregulares en vez de manchas borrosas */
  float g=smoothstep(.0,.07,b.g-max(b.r,b.b)*.97), sn=smoothstep(.55,.8,min(b.r,min(b.g,b.b)));
  float a=vnoise(q*.45)*.4+vnoise(q*1.9)*.35+vnoise(q*6.1)*.25-.5; b*=1.+a*.42*k;
  if(n1>0.){ float f=vnoise(q*17.)-.5; vec2 w=mat2(.8,-.6,.6,.8)*q; float bl=vnoise(q*vec2(9.,21.))*.35+vnoise(w*vec2(26.,11.))*.35+vnoise(q*3.7)*.3-.5;
    b*=1.+(mix(f*.3,bl*.85,g))*n1*smoothstep(.12,.03,px);
    vec2 c0=floor(q*1.1); float h=hsh(c0), r=.03+.075*fract(h*7.3)*fract(h*3.1); vec2 o2=fract(q*1.1)-vec2(.2+.6*fract(h*13.1),.2+.6*fract(h*29.7)); float an=h*40.; o2=mat2(cos(an),-sin(an),sin(an),cos(an))*o2*vec2(1.,1.35); float dd=length(o2)*(1.+.25*sin(atan(o2.y,o2.x)*3.+an)), on=step(.45,h)*(1.-g)*n1;   /* piedrecitas: más claras que el suelo por la cara del sol y con una sombra corta */
    vec2 lo=mat2(cos(an),-sin(an),sin(an),cos(an))*normalize(L.xz+vec2(.001))*vec2(1.,1.35); b*=1.-on*.3*(1.-smoothstep(r*.7,r*1.3,length(o2+lo*r*.55)));
    vec3 st=mix(b,vec3(lum3(b)),.45)*(1.12+.38*clamp(dot(o2,lo)/r,-1.,1.)); b=mix(b,st,on*(1.-smoothstep(r*.85,r,dd))); }
  return b; }
/* ---- suelos nuevos de los mapas originales: 8 suelos por mapa (pesos en GA y GB), cada uno con su color y su textura de detalle ---- */
uniform float su; uniform sampler2D GA; uniform sampler2D GB; uniform mediump sampler2DArray GD; uniform vec3 gC[8]; uniform int gT[8]; uniform vec4 gR;
float suTam(int t){ return t==0?3.4:t==1?(su>1.5?2.9:5.):t==2?7.:t==3?4.:t==4?9.:t==5?8.:t==6?8.:6.5; }
vec4 suTex(int t, vec2 q, vec2 dx, vec2 dy){ float s=1./suTam(t), l=float(t); vec4 a=textureGrad(GD,vec3(q*s,l),dx*s,dy*s); if(t==6) return a;   /* la acera va en cuadrícula: sin mezclar */
  vec2 r=mat2(.8,.6,-.6,.8)*q; float e=s*.37; vec4 b=textureGrad(GD,vec3(r*e+.31,l),mat2(.8,.6,-.6,.8)*dx*e,mat2(.8,.6,-.6,.8)*dy*e); b.yz=mat2(.8,-.6,.6,.8)*(b.yz-.5)+.5; float k=t==3?.35:t==7?.2:.45; return vec4(mix(a.x,b.x,k),mix(a.yz,b.yz,k),a.w); }
/* lava: placas de costra oscura que se mueven despacio, con el fuego asomando por las grietas, y charcos fundidos */
vec3 lavaC(vec2 p,float d,float borde,float sol){ float t=time*.055; vec2 e=vec2(vnoise(p*.09+t),vnoise(p*.09-t+17.))-.5; vec2 q=p*.30+e*3.2+vec2(t*.9,t*.55); vec2 w=vec2(vnoise(q*2.3+t*2.),vnoise(q*2.3-t*2.+9.))-.5; q+=w*.55;
  vec2 ci=floor(q), cf=fract(q); float a=9.,b=9.,id=0.; for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y); float h=hsh(ci+g); vec2 o2=.5+.38*sin(vec2(h,fract(h*57.3))*6.283+t*3.2); float r=length(g+o2-cf); if(r<a){ b=a; a=r; id=h; } else if(r<b) b=r; }
  float gr=b-a, fund=smoothstep(.50,.72,vnoise(p*.055+e*1.5+t*.7)*.7+vnoise(p*.16-t)*.3), fino=1.-smoothstep(40.,150.,d);
  float n1=vnoise(p*1.9+w*2.), n2=vnoise(p*6.3), ve=1.-abs(vnoise(q*3.1+t*1.6)*2.-1.);
  float gt=1.-smoothstep(.03,.20+.10*n1,gr), fil=smoothstep(.86,.98,ve)*.55*fino; float cal=max(gt,fil); cal=max(cal,fund*(.55+.45*ve)); cal=max(cal,borde*.75); cal*=.86+.14*sin(time*1.3+id*20.);
  vec3 cos0=vec3(.085,.040,.034)*(.55+.75*n1+.45*n2*fino)*(.7+1.1*sol)+vec3(.13,.018,.004)*(1.-smoothstep(.05,.55,gr));
  vec3 fue=mix(vec3(.62,.05,.01),vec3(1.,.33,.03),smoothstep(.15,.6,cal)); fue=mix(fue,vec3(1.,.80,.30),smoothstep(.62,.98,cal)*(.55+.45*n1)); fue*=.80+.35*vnoise(p*.8+vec2(t*9.,-t*7.));
  return mix(cos0,fue,smoothstep(.08,.50,cal)); }
/* textura de un suelo en este punto: t en llano, tp en pared; g: pendiente en el mundo */
void suMat(int t,int tp,float wy,float bx,vec3 dX,vec3 dY,out vec4 m,out vec3 g){ m=vec4(0.); g=vec3(0.); if(t==6){ m=suTex(t,wp.xz,dX.xz,dY.xz); g=vec3(m.y-.5,0.,m.z-.5); return; }
  if(wy>0.){ vec4 a=suTex(t,wp.xz,dX.xz,dY.xz); m+=a*wy; g+=vec3(a.y-.5,0.,a.z-.5)*wy; }
  if(wy<1.){ if(bx<1.){ float w=(1.-wy)*(1.-bx); vec4 a=suTex(tp,wp.xy,dX.xy,dY.xy); m+=a*w; g+=vec3(a.y-.5,a.z-.5,0.)*w; } if(bx>0.){ float w=(1.-wy)*bx; vec4 a=suTex(tp,wp.zy+vec2(13.7,0.),dX.zy,dY.zy); m+=a*w; g+=vec3(0.,a.z-.5,a.y-.5)*w; } } }
/* devuelve el color y cambia la normal; ag: agua (x cuánta, y orilla); lv: lava */
bool suelo(inout vec3 c, inout vec3 n, float d, out vec2 ag, out float lv, out float brillo, out float lg, out float le){ lg=0.; le=0.; ag=vec2(0.); lv=0.; brillo=0.; vec2 q=wp.xz, px2=fwidth(q); float px=length(px2);
  float cer=1.-smoothstep(60.,220.,d); vec2 j=(vec2(vnoise(q*.31),vnoise(q*.31+37.))-.5)*2.2+(cer>0.?(vec2(vnoise(q*1.3+5.),vnoise(q*1.3+71.))-.5)*.9:vec2(0.));
  vec2 u0=(vec2(q.x,-q.y)-gR.xy)*gR.zw, u=u0+vec2(j.x,j.y)*gR.zw; vec4 A=texture(GA,u), B=texture(GB,u); vec4 A0=texture(GA,u0), B0=texture(GB,u0);
  if(dot(A0,vec4(1.))+dot(B0,vec4(1.))<.5) return false;
  float w[8]; w[0]=A.x; w[1]=A.y; w[2]=A.z; w[3]=A.w; w[4]=B.x; w[5]=B.y; w[6]=B.z; w[7]=B.w; float v[8]; v[0]=A0.x; v[1]=A0.y; v[2]=A0.z; v[3]=A0.w; v[4]=B0.x; v[5]=B0.y; v[6]=B0.z; v[7]=B0.w;
  float duro=0.; for(int i=0;i<8;i++) if(gT[i]==6||gT[i]==3) duro+=v[i]; duro=smoothstep(.02,.3,duro); for(int i=0;i<8;i++) w[i]=mix(w[i],v[i],duro*.8);
  float agu=0.; for(int i=0;i<8;i++) if(gT[i]==8) agu+=v[i]; agu=smoothstep(.02,.3,agu)*.62; if(agu>0.) for(int i=0;i<8;i++) w[i]=mix(w[i],v[i],agu);   /* el borde de aceras y asfalto es recto; el de la hierba o la arena, irregular */
  int a=0,b=0; float wa=-1.,wb=-1.; for(int i=0;i<8;i++){ if(w[i]>wa){ b=a; wb=wa; a=i; wa=w[i]; } else if(w[i]>wb){ b=i; wb=w[i]; } }
  int ta=gT[a], tb=gT[b];
  /* cada pared se pinta de frente (por el eje al que mira) y las cuestas mezclan suelo y pared: ni estirones ni remolinos */
  float wy=smoothstep(.56,.80,abs(n.y)), bx=smoothstep(.38,.62,abs(n.x)/max(abs(n.x)+abs(n.z),1e-4)); bool pa=wy<.5; int da=(ta==1||ta==2)?4:ta, db=(tb==1||tb==2)?4:tb;
  vec3 dX=dFdx(rp), dY=dFdy(rp); vec4 ma=vec4(.5), mb2=ma; vec3 ga=vec3(0.), gb=ga; if(ta<8) suMat(ta,da,wy,bx,dX,dY,ma,ga); if(wb>.04 && tb<8) suMat(tb,db,wy,bx,dX,dY,mb2,gb); if(!pa){ da=ta; db=tb; }
  vec3 ka=gC[a], kb=gC[b]; if(su>1.5){ vec3 fo=texture(T,vuv+j*gR.zw*1.4,1.6).rgb; float lf=lum3(fo); float hd=step(2.5,su); fo=mix(vec3(lf),fo,.85+hd*.1)*((.45+(lf-.45)*(.62+hd*.28))/max(lf,.05)); ka=mix(ka,fo,.45+hd*.43); kb=mix(kb,fo,.45+hd*.43); }   /* motocross: la foto del mapa da el tono */
  vec3 ca=ka*ma.x*2., cb=kb*mb2.x*2.; bool ig=ta==tb && ta<8;
  float s=max(ig?.35:.07,px*.35), m=wb>.04?smoothstep(-s,s,wa-wb+(ig?0.:(ma.w-mb2.w)*.55*cer*(1.-duro*.7))):1.; if(ig) m=mix(.5,1.,clamp((wa-wb)/.6,0.,1.));
  /* agua: se aparta para pintarla con su propio efecto */
  float wA=ta==8?m:0., wB=tb==8?1.-m:0.; float la=ta==9?m:tb==9?1.-m:0.; lv=la; { int kl=-1; for(int i=0;i<8;i++) if(gT[i]==9) kl=i; if(kl>=0){ vec4 LA=kl<4?textureLod(GA,u,2.6):textureLod(GB,u,2.6), LB=kl<4?textureLod(GA,u,4.3):textureLod(GB,u,4.3); int c2=kl&3; le=1.-smoothstep(.45,.95,LA[c2]); lg=(1.-la)*smoothstep(.02,.55,LB[c2]*.7+LA[c2]*.5); } }
  if(wA+wB>.5){ vec4 LA=textureLod(GA,u,3.), LB=textureLod(GB,u,3.); float t=0.; for(int i=0;i<8;i++) if(gT[i]==8) t+=i<4?LA[i]:LB[i-4]; float t1=0.; for(int i=0;i<8;i++) if(gT[i]==8) t1+=w[i]; ag=vec2(1.,clamp(max(0.,.92-t)*.42+(1.-t1)*1.15,0.,1.)); c=ta==8?gC[a]:gC[b]; return true; }
  vec3 dg=mix(cb,ca,m); vec3 g=mix(gb,ga,m);
  if(ta==8) { dg=cb; g=gb; } if(tb==8) { dg=ca; g=ga; }
  if(ta==8||tb==8) dg*=mix(.62,1.,smoothstep(.0,.8,abs(wa-wb)));   /* tierra mojada junto al agua */
  float mac=vnoise(q*.021)*.5+vnoise(q*.083+9.)*.3+vnoise(q*.23+3.)*.2-.5; float gr=float((m>.5?ta:tb)==0); float ro=float((m>.5?da:db)==4); dg*=1.+mac*(gr>.5?.62:ro>.5?.85:.34); if(gr>.5) dg=mix(dg,dg*vec3(1.16,1.05,.72),clamp(mac*1.6,0.,1.));
  /* bordillo de la acera */
  if(duro>0.){ float wp6=0.; for(int i=0;i<8;i++) if(gT[i]==6) wp6+=v[i]; float bo=smoothstep(.46,.50,wp6)*(1.-smoothstep(.66,.70,wp6)); if(bo>0.&&d<220.){ vec3 cl=vec3(lum3(dg))*.35+dg*.85+.05; dg=mix(dg,cl,bo*.8); g*=1.-bo*.6; } float som=smoothstep(.36,.46,wp6)*(1.-smoothstep(.47,.50,wp6)); dg*=1.-som*.35*cer; }
  c=dg; float rel=(1.-smoothstep(35.,130.,d))*(relief>0.?1.:.35); vec3 pn=g*2.*rel; n=normalize(n-pn*.95);
  brillo=(m>.5?ta:tb)==5?1.:0.; return true; }
void main(){ vec4 c = useTex>=1 ? texture(T,vuv) : vec4(vcol,1.); float ven=0.; vec3 vc4=vcol; if(useTex==4){ if(vcol.r>1.9){ vc4=vcol-2.; ven=smoothstep(.93,.78,c.a); } float lo=max(0.,log2(max(length(dFdx(vuv)),length(dFdy(vuv)))*1024.)); c.a*=1.+lo*.28; if(c.a<.42) discard; c=vec4(c.rgb*vc4*2.,1.); } if(c.a<.5) discard;   /* 4: hojas, corteza, madera… teñidas del color de cada pieza */
  /* decoración de los coches del Grand Prix: el alfa dice lo que luce (0,75: tira RGB, que recorre los colores despacio; 0,88: faros y pilotos) */
  float luz=0.; if(useTex==3){ luz=clamp((1.-c.a)*4.,0.,1.); float tr=smoothstep(.72,.95,luz); vec3 hs=clamp(abs(mod((vo-time*.22)*6.+vec3(0.,4.,2.),6.)-3.)-1.,0.,1.); c.rgb=mix(c.rgb,hs*.95+.05,tr); c.a=1.; }
  bool wpx = useTex==2 && c.a<0.9985;   /* píxel de agua del terreno (alfa 254 o color animado) */
  // colores animados del original (palanim): el alfa guarda la posición en el ciclo
  bool anm=false; if(useTex==2 && animN>0 && c.a<0.99){ anm=true; int i=int(floor(c.a*255.+.5))-200; if(i>=0 && i<animN){ c.rgb=animPal[(i+animN-int(animStep))%animN]; } c.a=1.; }
  // normal: suave si la malla la trae (terreno), si no la de la cara
  bool ter=dot(vn,vn)>0.25; vec3 n; if(ter) n=normalize(vn); else { n=normalize(cross(dFdx(rp),dFdy(rp))); if(dot(n,rp)>0.) n=-n; }
  /* Kanjo: asfalto con grano y parches, hormigón con juntas y chorretones, pantallas acanaladas y azulejo en los túneles (eran colores lisos). kjt 1: autopista */
  if(useTex==0 && vuv.x<-500. && glow==0.){   /* cataratas: hebras de agua que caen (uv: metros a lo ancho y hacia abajo) */
    vec2 q=vec2(-vuv.x-1000.,vuv.y); float cae=pow(max(q.y,0.),.8)*1.7, t=time*7.5; float a=vnoise(vec2(q.x*.9,cae*.16-t*.16))*.45+vnoise(vec2(q.x*2.7+5.,cae*.30-t*.32))*.33+vnoise(vec2(q.x*7.,cae*.62-t*.62))*.22; float b=smoothstep(.30,.66,a); if(a<.27) discard; c.rgb=mix(vec3(.40,.60,.66),vec3(.97,.99,1.),b); }
  if(kjt>1.5 && useTex==0 && vuv.x>500.){   /* Destruction Derby: tablones, chapa estriada y bordes de peligro (uv: material y metros) */
    float m=floor(vuv.x/1000.); vec2 q=vec2(vuv.x-m*1000.-300.,vuv.y); float px=max(length(fwidth(q)),1e-4), f1=1.-smoothstep(.02,.09,px), f2=1.-smoothstep(.10,.5,px), f3=1.-smoothstep(.4,1.6,px), man=vnoise(q*.35+m*9.)*.6+vnoise(q*1.1+3.)*.4;
    if(m<1.5){ float b=q.x/.34, id=floor(b), f=abs(fract(b)-.5)*2., w=clamp(px/.17,.05,.9), h=hsh(vec2(id,7.)), ju=(h-.5)*3.2, g=vnoise(vec2(q.x*30.+h*50.,q.y*1.5+h*30.))*.6+vnoise(vec2(q.x*75.,q.y*4.+h*9.))*.4;
      c.rgb*=mix(1.,.62+.72*hsh(vec2(id,2.)),f3); c.rgb=mix(c.rgb,vec3(lum3(c.rgb)),.45*hsh(vec2(id,4.))*f3); c.rgb*=1.+(g-.5)*.85*f1; float nu=length((vec2(fract(b)-.5,fract(q.y*.21+h)*4.76-2.4))*vec2(.34,.55)); c.rgb*=1.-.45*f1*(1.-smoothstep(.02,.07,nu));
      c.rgb*=1.-.78*f2*smoothstep(1.-w*1.6,1.,f); c.rgb*=1.-.6*f2*(1.-smoothstep(px,px+.018,abs(q.y-ju))); float cl=length(vec2((abs(fract(b)-.5)-.26)*.34,abs(abs(q.y-ju)-.10))); c.rgb=mix(c.rgb,vec3(.09,.085,.08),f1*(1.-smoothstep(.012,.02,cl)));
      c.rgb*=1.-.38*smoothstep(.52,.72,man); c.rgb*=1.-.30*f2*smoothstep(.55,.8,vnoise(vec2(q.x*.22,q.y*2.6)+5.)); }
    else if(m<2.5){ vec2 p=abs(fract(q/2.5)-.5)*2.5, s=1.25-p; float ds=min(s.x,s.y); vec2 t=q/.13, id=floor(t), z=fract(t)-.5; if(mod(id.x+id.y,2.)<.5) z=vec2(-z.x,z.y); float r=length(vec2((z.x+z.y)*.42,(z.x-z.y)*1.6)), es=1.-smoothstep(.24,.34,r);
      c.rgb*=mix(1.,.80+.62*es,f1*step(.07,ds)); c.rgb*=1.+(hsh(floor(q/2.5)+3.)-.5)*.34*f3; c.rgb*=1.-.7*f2*(1.-smoothstep(max(px,.014),max(px,.014)*2.,ds)); vec2 rv=vec2(ds-.075,abs(fract((s.x<s.y?q.y:q.x)/.42)-.5)*.42); float rr=length(rv); c.rgb*=1.+f1*(.7*(1.-smoothstep(.018,.026,rr))-.4*(1.-smoothstep(.026,.04,rr)));
      float ox=smoothstep(.54,.74,man+.12*vnoise(q*7.)); c.rgb=mix(c.rgb,vec3(.33,.16,.07)*(.7+.6*vnoise(q*13.)),ox*.8); c.rgb*=1.-.25*f2*smoothstep(.55,.8,vnoise(vec2(q.x*.5,q.y*3.))); }
    else if(m<3.5){ float s=fract((q.x+q.y)*1.1), k=smoothstep(.5-px,.5+px,s)*(1.-smoothstep(1.-px*2.,1.,s)); c.rgb=mix(c.rgb,vec3(.055,.05,.045),mix(.42,k,f3)); float ch=smoothstep(.60,.70,vnoise(q*3.3)*.55+vnoise(q*11.)*.45); c.rgb=mix(c.rgb,vec3(.24,.17,.11),ch*.8*f2); c.rgb*=.8+.4*vnoise(q*vec2(1.3,5.)); }
    else if(m<4.5){ float g=vnoise(vec2(q.x*1.6,q.y*26.))*.6+vnoise(vec2(q.x*5.,q.y*60.))*.4; c.rgb*=(1.+(g-.5)*.9*f1)*(1.-.55*f2*(1.-smoothstep(px,px+.02,abs(fract(q.y/.28)-.5)*.28)))*(.75+.5*man); }
    else { float v=abs(fract(q.x/1.25)-.5)*1.25; c.rgb*=(1.-.5*f2*(1.-smoothstep(px+.01,px+.04,v)))*(.8+.4*man); c.rgb=mix(c.rgb,vec3(.30,.15,.07),.75*smoothstep(.5,.72,man)); } }
  if(kjt>0. && kjt<1.5 && useTex==0){ float l=lum3(c.rgb), px=length(fwidth(rp)), f1=1.-smoothstep(.012,.06,px), f2=1.-smoothstep(.08,.5,px); if(l<.6){
    if(n.y>.6){ vec2 q=wp.xz; float g=vnoise(q*41.)*.55+vnoise(q*mat2(.8,.6,-.6,.8)*19.)*.45-.5, m=vnoise(q*.22)*.55+vnoise(q*.9+7.)*.45-.5; c.rgb*=1.+g*.85*f1+m*.55*f2; float gr=abs(vnoise(q*.55+vnoise(q*2.1)*.9)-.5); c.rgb*=1.-.22*f1*(1.-smoothstep(.002,.008,gr))*step(.52,vnoise(q*.09+3.)); }
    else if(abs(n.y)<.4){ vec2 q=vec2(abs(n.x)>abs(n.z)?wp.z:wp.x,wp.y); float w=max(px*1.3,.008);
      if(c.r>c.b*1.8){ vec2 u=q/vec2(.62,.31), e=abs(fract(u)-.5); u.x+=.0; vec2 dl=(.5-e)*vec2(.62,.31); float li=1.-smoothstep(w*.5,w*1.5,min(dl.x,dl.y)); c.rgb*=(1.+(hsh(floor(u))-.5)*.16*f2)*(1.-li*.34*f2)*(1.+(vnoise(q*vec2(1.7,.35))-.5)*.3); }
      else if(c.b>c.r*1.15){ float x=abs(fract(q.x*2.2)-.5)*2.; c.rgb*=1.+(smoothstep(.15,.5,x)-.55)*.42*f2; float j=abs(fract(q.y/.93)-.5)*.93; c.rgb*=1.-.3*f2*(1.-smoothstep(w,w*2.,j)); c.rgb*=1.+(vnoise(q*vec2(2.3,.3))-.5)*.25; }
      else { float s1=vnoise(q*vec2(3.1,.28))*.6+vnoise(q*vec2(9.,.9))*.4-.5, j=abs(fract(q.x/2.4)-.5)*2.4; c.rgb*=(1.+s1*.55*f2)*(1.+(vnoise(q*23.)-.5)*.3*f1)*(1.-.35*f2*(1.-smoothstep(w,w*2.2,j))); } } } }
  float d=length(wp-cam); vec3 rgb; vec2 sag=vec2(0.); float slv=0., sbr=0., slg=0., sle=0.; bool hs2=su>0.&&mode==1&&(useTex==2||useTex==0||su>1.5)&&glow==0.&&(useTex==2||su>1.5||vn.y>.2)&&suelo(c.rgb,n,d/detK,sag,slv,sbr,slg,sle); if(!hs2&&anm&&mode==1&&c.r>c.b*2.2&&c.r>c.g*1.1){ slv=1.; }   /* (con el suelo de 1995, la lava son sus colores animados) */ bool wg=gdet>1.5 && mode==1 && n.y>.96 && azulw(c.rgb)>.5; if(gdet>0. && !hs2 && gdet!=2.25 && mode==1 && !wg && d<170.*detK) c.rgb=gdetail(c.rgb,d/detK);
  /* texturas con volumen: relieve sacado del brillo de la propia textura (lo claro sobresale) y grano fino en el suelo; se apaga a lo lejos */
  if(relief>0. && mode==1 && useTex>=1 && gloss<=0. && glow==0. && !hs2 && !wg && !(vwat>0.5 && wpx)){ float fd=1.-smoothstep(30.,110.,d/detK);
    if(fd>0.){ vec2 e=3./vec2(textureSize(T,0));
      vec2 g=vec2(lum3(texture(T,vuv+vec2(e.x,0.)).rgb)-lum3(texture(T,vuv-vec2(e.x,0.)).rgb), lum3(texture(T,vuv+vec2(0.,e.y)).rgb)-lum3(texture(T,vuv-vec2(0.,e.y)).rgb));
      vec3 dpx=dFdx(rp), dpy=dFdy(rp); vec2 dtx=dFdx(vuv), dty=dFdy(vuv); vec3 p2=cross(dpy,n), p1=cross(n,dpx);
      vec3 Tt=p2*dtx.x+p1*dty.x, Bt=p2*dtx.y+p1*dty.y; float iv=inversesqrt(max(max(dot(Tt,Tt),dot(Bt,Bt)),1e-12));
      n=normalize(n-(g.x*Tt+g.y*Bt)*iv*relief*fd*(ter?3.2:2.2));
      if(ter){ float dn=vnoise(wp.xz*2.3)*.55+vnoise(wp.xz*7.7)*.3+vnoise(wp.xz*21.)*.15; c.rgb*=1.+(dn-.5)*.3*relief*fd; } } }
  if(glow>9.){   /* interior del coche (cámara de cabina): luz propia, más clara que fuera para que se vean los relojes y los plásticos negros; de noche, solo los relojes */
    float dl=clamp(lum3(sunC)*.45+lum3(skyC)*.6,.2,1.05); vec3 b=useTex>=1?c.rgb*max(dl,.85)*1.6:max(c.rgb,vec3(.085,.09,.1))*(.8+.95*abs(dot(n,normalize(vec3(.35,.8,.45)))))*(dl*1.35); if(useTex<1) b=.8*(1.-exp(-b*1.45));   /* (sin quemar los suelos y paneles de color) */ o=vec4(b,1.); return; }
  if(glow>8.4&&glow<8.6){ /* paisaje de fondo: siluetas que nacen de la bruma del horizonte (vuv.x: cuánto se ven; vuv.y: ventanas) */
    vec3 lz=mix(gndC,skyC,.7)*.55+sunC*.62; vec3 b=vcol*lz; float a=clamp(vuv.x,0.,1.)/pow(max(1.,fogK),1.6); vec3 r=mix(fogc,b,a);
    if(vuv.y>.5){ vec3 dr=normalize(wp-cam); vec2 q=vec2(atan(dr.z,dr.x)*420.,dr.y*380.); vec2 cq=fract(q); float on=step(.60,hsh(floor(q)))*step(.22,cq.x)*step(cq.x,.78)*step(.25,cq.y)*step(cq.y,.75); float no=1.-smoothstep(.45,.85,lum3(sunC)); r=mix(r,vec3(1.,.78,.42),on*no*a*1.1); r*=1.-on*(1.-no)*.10; }
    o=vec4(r,1.); return; }
  if(glow>8.2&&glow<8.3){ /* aurora: cortinas de luz */ float h=vuv.x, n1=vnoise(vec2(vuv.y*3.+time*.12,time*.05)), n2=vnoise(vec2(vuv.y*26.-time*.25,h*1.2)); float a=smoothstep(0.,.12,h)*pow(1.-h,1.5)*(.25+.95*n1)*(.55+.6*n2); float no=1.-smoothstep(.45,.85,lum3(sunC)); o=vec4(vcol*mix(1.,1.25,no),a*mix(.40,.95,no)/max(1.,fogK)); return; }
  if(glow>0.){ float f=clamp((d-far*.55)/(far*.45),0.,1.); vec3 g=c.rgb*glow; if(nN>0&&kjt>0.) g=neon(g,c.rgb,n); o=vec4(mix(g,fogc,f*.7),1.); return; }   // luces: sin sombreado
  if(glow<-2.5){ o=vec4(c.rgb,-glow-3.); return; }   /* haces de luz (checkpoints del motocross): color plano translúcido */
  if(glow<0.){ float l=.62+.38*abs(dot(n,normalize(vec3(.4,.85,.3)))); bool gold=glow<-1.&&glow>=-2.5; o=vec4(mix(c.rgb*l,gold?vec3(1.,.82,.3):vec3(.62,.86,1.),.45),gold?-glow-1.:-glow); return; }   /* fantasma: translúcido azulado */
  if(mode==0){ float l=.66+.34*abs(dot(n,normalize(vec3(.4,.85,.3)))); rgb=c.rgb*l; if(nN>0) rgb=neon(rgb,c.rgb,n);
    float f=clamp((d-far*.55)/(far*.45),0.,1.); o=vec4(mix(rgb,fogc,f),1.); return; }
  // agua: oleaje de varios tamaños, reflejo del cielo según el ángulo, destellos del sol, fondo claro y espuma en la orilla y ondas de lluvia
  if(hs2 ? sag.x>.5 : ((vwat>0.5 && wpx) || wg)){ vec2 q=wp.xz; float t=time, px=length(fwidth(q)); vec2 g=vec2(0.); vec2 fl=q; float fr=.32, am=.30;   /* solo en los píxeles con color de agua (las baldosas de la orilla tienen arena y hierba que no deben ondular) */
    for(int i=0;i<5;i++){ float w=1.-smoothstep(.22,.8,px*fr); if(w<=0.) break; float a=float(i)*2.1+.6; vec3 m=dnoise(fl*fr+vec2(cos(a),sin(a))*t*(.35+.13*float(i))+float(i)*19.7); g+=m.yz*am*w; fl+=m.yz*.35/fr*.25; fr*=2.13; am*=.80; }
    if(wet>0. && d<40.){ vec2 c0=floor(q*1.6); float h=hsh(c0), ph=fract(t*(.7+.5*h)+h*9.); vec2 o2=fract(q*1.6)-.5; float r=length(o2), an=sin((r-ph*.45)*48.)*smoothstep(.10,.0,abs(r-ph*.45))*(1.-ph); g+=o2/max(r,.02)*an*.55*wet*(1.-d/40.); }
    vec3 nw=normalize(vec3(-g.x*.30,1.,-g.y*.30)), Vd=normalize(cam-wp); float cv=max(dot(nw,Vd),0.);
    /* orilla: cuánta tierra hay alrededor de este punto de la baldosa */
    float ori=0.; if(hs2) ori=sag.y*(1.-smoothstep(120.,260.,d)); else if(d<150.){ vec2 e=1./vec2(textureSize(T,0)); for(int k=0;k<8;k++){ float a=float(k)*.7854+.39; vec2 v=vec2(cos(a),sin(a))*e; ori+=wg?(1.-azulw(texture(T,vuv+v*1.2).rgb))*.075+(1.-azulw(texture(T,vuv+v*3.).rgb))*.05:step(.9985,texture(T,vuv+v*4.).a)*.075+step(.9985,texture(T,vuv+v*10.).a)*.05; } ori*=1.-smoothstep(90.,150.,d); }
    vec3 cw=anm||wg||hs2?c.rgb:mix(c.rgb,textureLod(T,vuv,3.).rgb,.8); float lu=lum3(cw), gr=vnoise(q*.045+t*.01)*.6+vnoise(q*.13-t*.02)*.4;
    vec3 hondo=mix(vec3(lu),cw,1.45)*vec3(.50,.66,.72)*(.80+.40*gr), claro=cw*1.12+.03; vec3 b=mix(hondo,claro,smoothstep(.05,.75,ori)*.75+clamp(g.x+g.y,-1.,1.)*.10);
    float sh=shadow(vec3(0.,1.,0.)), dif=max(dot(nw,L),0.); vec3 hemi=mix(gndC,skyC,.9), li=hemi*.42+sunC*dif*sh*.95;
    vec3 col=max(b,0.)*(li+headl(nw)*.8)*1.25;
    float rizo=vnoise(q*2.6+g*.8+vec2(t*.25,-t*.2)), osc=.5+.5*sin(ori*11.-t*1.5+vnoise(q*.35)*5.), esp=smoothstep(.10,.62,ori)*smoothstep(.42,.80,rizo*.62+osc*.48)+smoothstep(.50,.78,ori)*.35*smoothstep(.3,.6,rizo);
    esp+=smoothstep(.62,.92,vnoise(q*.4+t*.10))*smoothstep(.50,.82,vnoise(q*vec2(5.5,3.1)+g*1.4-t*.3)*.6+rizo*.4)*.24*(1.-smoothstep(25.,90.,d));   /* alguna cresta suelta */
    col=mix(col,vec3(.95,.98,1.)*(hemi*.55+sunC*sh*.75),clamp(esp,0.,.85));
    vec3 rf=reflect(-Vd,nw); vec3 r2=reflect(-Vd,normalize(vec3(nw.x*2.2,1.,nw.z*2.2))); float gl=pow(max(dot(r2,L),0.),240.)*2.6+pow(max(dot(rf,L),0.),36.)*.10; col+=sunC*gl*sh*(1.-clamp(esp,0.,1.)*.7);
    col=clamp((col*(2.51*col+.03))/(col*(2.43*col+.59)+.14),0.,1.);
    float fres=.03+.72*pow(1.-cv,4.); vec3 cielo=mix(fogc,mix(fogc,clamp(skyC,0.,1.),.55)*.92,smoothstep(.04,.6,abs(rf.y))); col=mix(col,cielo,fres*(1.-clamp(esp,0.,1.)*.6));
    float f=1.-exp(-d*2.2*fogK/far); f=max(f*.75,clamp((d-far*.7)/(far*.3),0.,1.)); o=vec4(mix(col,fogc,f),1.); return; }
  float ndl=max(dot(n,L),0.), sh=ndl>0.||gloss>0.?shadow(n):0.;   /* lo que da la espalda al sol no necesita mirar el mapa de sombras */
  vec3 hemi=mix(gndC,skyC,n.y*.5+.5);
  // más contraste entre caras al sol y a la sombra (volumen), oclusión aproximada en caras que miran abajo
  float occ=mix(.62,1.,clamp(n.y*.5+.75,0.,1.));
  vec3 light=hemi*.36*occ+sunC*ndl*sh*1.3+headl(n)*1.3;
  if(toon>0.){ float t=ndl*sh, b=t>.55?1.:(t>.18?.62:.32); light=hemi*.42+sunC*b*1.15+headl(n)*1.3; }   /* cel shading (Kanjo Loop): la luz en tres tonos planos */
  rgb=c.rgb*light*1.25*(1.-wet*.18*clamp(n.y,0.,1.));
  if(gloss>0.&&toon>0.){ vec3 Vd=normalize(cam-wp), rf=reflect(-Vd,n); rgb+=sunC*step(.96,max(dot(rf,L),0.))*.35*gloss*sh; } else
  if(gloss>0.){ vec3 Vd=normalize(cam-wp); float fr=pow(1.-max(dot(n,Vd),0.),3.); vec3 rf=reflect(-Vd,n);   /* carrocería: reflejo del cielo/suelo y brillo del sol */
    vec3 env=mix(gndC*.8,skyC*1.15,smoothstep(-.25,.35,rf.y)); rgb=mix(rgb,env*max(vec3(.5),rgb*1.6),(.02+fr*.3)*gloss)+sunC*pow(max(dot(rf,L),0.),60.)*.45*gloss*sh; }
  // tonemapping filmico (ACES aproximado) y algo de saturación
  rgb=clamp((rgb*(2.51*rgb+.03))/(rgb*(2.43*rgb+.59)+.14),0.,1.);
  float lu=dot(rgb,vec3(.299,.587,.114)); rgb=mix(vec3(lu),rgb,toon>0.?1.3:1.12);
  if(luz>0.) rgb=mix(rgb,max(rgb,c.rgb),smoothstep(.1,.6,luz)*mix(1.,.55,clamp(lum3(sunC),0.,1.)));
  if(ven>0.){ float no=1.-smoothstep(.45,.85,lum3(sunC)); float q=hsh(floor(wp.xz*.35)+floor(wp.y*.3)); rgb=mix(rgb,mix(vec3(1.,.74,.36),vec3(.86,.90,.95),step(.8,q))*(.62+.5*lum3(c.rgb)),ven*no*(.55+.45*q)); }   /* ventanas encendidas */
  if(slg>0.) rgb+=(c.rgb*.8+.05)*vec3(1.,.27,.05)*slg*mix(1.5,.75,clamp(lum3(sunC),0.,1.))*(.88+.12*sin(time*1.7+wp.x*.2));   /* resplandor de la lava en el suelo de alrededor */
  if(slv>0.) rgb=mix(rgb,lavaC(wp.xz,d,sle,ndl*sh),slv);
  if(nN>0) rgb=neon(rgb,c.rgb,n);
  // niebla atmosférica + desvanecido al final de la distancia de dibujado
  float f=1.-exp(-d*2.2*fogK/far); f=max(f*.75,clamp((d-far*.7)/(far*.3),0.,1.));
  o=vec4(mix(rgb,fogc,f),1.); }`;
      this.pr = prog(gl, VS, FS, ['p', 'uv', 'col', 'lay', 'nrm', 'iP', 'iR']); gl.vertexAttrib3f(4, 0, 0, 0); gl.vertexAttrib4f(5, 0, 0, 0, 1); gl.vertexAttrib4f(6, 1, 0, 1, 0);
      this.U = uniforms(gl, this.pr, ['VP', 'W', 'LVP', 'T', 'SM', 'useTex', 'mode', 'shadows', 'smTexel', 'smW', 'smC', 'cam', 'far', 'fogc', 'layK', 'L', 'sunC', 'skyC', 'gndC', 'glow', 'time', 'animPal', 'animN', 'animStep', 'fogK', 'wet', 'gloss', 'kjt', 'detK', 'nN', 'nP', 'nF', 'nR', 'nC', 'toon', 'hlP', 'hlD', 'hlN', 'relief', 'gdet', 'su', 'GA', 'GB', 'GD', 'gC', 'gT', 'gR']);
      // pase de sombras (solo profundidad, con recorte por transparencia para árboles y vallas)
      this.dpr = prog(gl, `#version 300 es
in vec3 p; in vec2 uv; in vec4 iP; in vec4 iR; uniform mat4 LVP; uniform mat4 W; out vec2 vuv; void main(){ vuv=uv; gl_Position=LVP*W*vec4(vec3(iR.x*p.x-iR.y*p.z,p.y,iR.y*p.x+iR.x*p.z)*iP.w+iP.xyz,1.); }`,
        `#version 300 es
precision mediump float; in vec2 vuv; uniform sampler2D T; uniform int useTex; out vec4 o; void main(){ if(useTex==1 && texture(T,vuv).a<.5) discard; o=vec4(1.); }`, ['p', 'uv', 'a2', 'a3', 'a4', 'iP', 'iR']);
      this.DU = uniforms(gl, this.dpr, ['LVP', 'W', 'T', 'useTex']);
      // cielo con degradado y halo del sol
      this.spr = prog(gl, `#version 300 es
in vec2 p; uniform mat4 IVP; out vec3 dir; void main(){ vec4 a=IVP*vec4(p,1.,1.); dir=a.xyz/a.w; gl_Position=vec4(p,0.9999,1.); }`,
        `#version 300 es
precision highp float; in vec3 dir; uniform vec3 cam; uniform vec3 hor; uniform vec3 zen; uniform vec3 L; uniform int mode; out vec4 o;
uniform float night; uniform float cloudK; uniform vec3 cloudC; uniform float time; uniform vec3 sunCol; uniform int gN; uniform vec3 gS[24]; uniform float starK;
float hs(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float s=0., a=.5; for(int i=0;i<5;i++){ s+=vn(p)*a; p=p*2.03+vec2(17.1,9.3); a*=.5; } return s; }
vec3 stars(vec3 d){ /* cielo de estrellas con la Vía Láctea (la Luna) */
  vec3 o=vec3(0.); if(d.y<-0.02) return o;
  /* cada estrella es un punto redondo con su halo, en una rejilla sobre las caras de un cubo (así no se estiran cerca del cénit) */
  vec3 ad=abs(d); vec2 cu; float ca; if(ad.y>=ad.x&&ad.y>=ad.z){ cu=d.xz/ad.y; ca=1.; } else if(ad.x>=ad.z){ cu=d.zy/ad.x; ca=d.x>0.?2.:3.; } else { cu=d.xy/ad.z; ca=d.z>0.?4.:5.; }
  float px=length(fwidth(d))*.75;
  for(int l=0;l<3;l++){ float sc=l==0?26.:l==1?70.:150.; vec2 g=cu*sc, id=floor(g); float h=hs(id+ca*17.3+float(l)*37.); if(h<(l==0?.82:l==1?.80:.87)) continue; float h2=hs(id+ca*5.1+3.7), h3=hs(id*1.7+ca+9.1);
    vec2 c2=vec2(.2+.6*h2,.2+.6*h3); float r=length((fract(g)-c2)/sc), br=pow(fract(h*91.7),l==0?2.2:3.6); float tam=max((l==0?.0021:l==1?.0013:.0008)*(.55+.9*br),px*.62); float nu=exp(-r*r/(tam*tam))*min(1.,(l==0?.0021:.0012)/tam+.35);
    vec3 col=mix(vec3(.66,.78,1.),vec3(1.,.86,.68),smoothstep(.25,.85,h3)); float tw=.82+.18*sin(time*(1.2+2.5*h2)+h*60.); o+=col*nu*(l==0?1.6:l==1?.95:.5)*(.22+.78*br)*tw;
    if(l==0&&br>.55){ vec2 q=abs((fract(g)-c2)/sc); float ha=exp(-r*180.)*.30+(exp(-q.x*900.)*exp(-q.y*110.)+exp(-q.y*900.)*exp(-q.x*110.))*.45; o+=col*ha*(br-.55)*1.6*tw; } }
  vec3 nm=normalize(vec3(.35,.55,.75)); float bd=dot(d,nm), band=exp(-bd*bd/0.03); vec2 uv=vec2(atan(d.z,d.x),d.y)*3.;
  float n=fbm(uv*2.2)*.7+fbm(uv*6.+3.)*.3; o+=vec3(.42,.36,.6)*band*n*.55+vec3(.9,.85,1.)*band*pow(n,4.)*.6;
  return o*smoothstep(-.02,.12,d.y); }
void main(){ vec3 d=normalize(dir-cam); if(mode==0){ /* degradado por franjas como en el original (de horizonte a cénit) */ if(gN>0){ int k=int(clamp(d.y/.5,0.,.9999)*float(gN)); vec3 g=gS[0]; for(int i=1;i<24;i++) if(i==k) g=gS[i]; o=vec4(g+(starK>0.?stars(d)*starK:vec3(0.)),1.); return; } o=vec4(hor+(starK>0.?stars(d)*starK:vec3(0.)),1.); return; }
  float h=clamp(d.y,0.,1.); vec3 c=mix(hor,zen,pow(h,.55)); float sd=max(dot(d,L),0.);
  c+=sunCol*(pow(sd,180.)*.8*(1.-night)+pow(sd,8.)*.18);
  /* estrellas de noche */
  if(night>0.) c+=stars(d)*night*.75*smoothstep(.02,.22,d.y)*(1.-cloudK*.6);
  /* nubes procedurales en una capa alta: más o menos cielo cubierto según el clima, iluminadas por el sol */
  if(cloudK>0. && d.y>0.01){ vec2 uv=d.xz/(d.y+.08)*.9+vec2(time*.012,time*.004); float n=fbm(uv)*.75+fbm(uv*3.1+5.)*.25;
    float cov=smoothstep(1.-cloudK*.9,1.15-cloudK*.75,n)*smoothstep(.01,.18,d.y); vec3 cc=cloudC*(.78+.32*fbm(uv*2.+11.))+sunCol*pow(sd,6.)*.25;
    c=mix(c,cc,cov*.95); }
  if(starK>0.) c+=stars(d)*starK*(1.-cloudK);
  o=vec4(c,1.); }`, ['p']);
      this.SU = uniforms(gl, this.spr, ['IVP', 'cam', 'hor', 'zen', 'L', 'mode', 'night', 'cloudK', 'cloudC', 'time', 'sunCol', 'gN', 'gS', 'starK']);
      this.skyVao = gl.createVertexArray(); gl.bindVertexArray(this.skyVao); const sb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, sb);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.bindVertexArray(null);
      this.aniso = gl.getExtension('EXT_texture_filter_anisotropic');
      this.filter = 'nearest'; this.mode = 1; this.shadowSize = 2048; this.shadowRange = 110;
      this.L = [0.4, 0.8, 0.3];
    }
    setShadows(q) {   // 0 sin sombras, 1 media, 2 alta
      this.shadowQ = q; const lejos = this.detK > 1 && BRR.maxTex >= 8192, size = lejos ? (q === 2 ? 6144 : 4096) : q === 2 ? 4096 : 2048; this.shadowRange = lejos ? 200 : q === 2 ? 130 : 100;   // (detalle a lo lejos: sombras hasta el doble de distancia, con la misma nitidez)
      if (!q) return; if (this.smTex && this.shadowSize === size) return;
      const gl = this.gl; this.shadowSize = size;
      if (this.smTex) { gl.deleteTexture(this.smTex); gl.deleteFramebuffer(this.smFbo); }
      const t = this.smTex = this.mapaSombra(size);
      this.smFbo = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.smFbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, t, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }
    // ambiente del circuito: dirección del sol (script "light") y colores de cielo/suelo
    setEnvironment(L, sky, grad) {
      this.L = BRR.V.norm(L); this.sky = sky;
      const lum = sky[0] * .3 + sky[1] * .59 + sky[2] * .11;
      this.zen = sky.map(c => c * 0.78); this.hor = sky.map(c => Math.min(1, c * 0.85 + 0.2));
      /* cielo con degradado del original (colores de horizonte a cénit, 0-255) */ this.skyGrad = grad && grad.length ? new Float32Array(grad.flat().map(x => x / 255)) : null;
      if (grad && grad.length) { const g = grad.map(c => c.map(x => x / 255)); this.hor = g[0]; this.zen = g[g.length - 1]; }
      this.skyC = sky.map(c => 0.6 + c * 0.55); this.gndC = [0.45, 0.4, 0.34]; this.sunC = [1.05, 0.98, 0.88].map(c => c * (0.85 + lum * 0.3));
      this.base = { L: this.L, zen: this.zen, hor: this.hor, skyC: this.skyC, gndC: this.gndC, sunC: this.sunC }; this.atmos = null;
    }
    // ambiente (hora del día y clima): cambia el sol, el cielo, la niebla y las nubes sobre la luz base del circuito
    setAtmos(A) {
      const B = this.base; if (!B) return; this.atmos = A;
      if (!A) { Object.assign(this, { L: B.L, zen: B.zen, hor: B.hor, skyC: B.skyC, gndC: B.gndC, sunC: B.sunC }); return; }
      this.L = BRR.V.norm(A.L || B.L); this.zen = A.zen || B.zen; this.hor = A.hor || B.hor; this.skyC = A.skyC || B.skyC; this.gndC = A.gndC || B.gndC; this.sunC = A.sunC || B.sunC;
    }
    // dibuja un modelo suelto en una imagen (caras de los pilotos para el menú)
    thumb(batches, { size = 160, yaw = 0, pitch = -0.1, dist = 3, target = [0, 0, 0], fov = 0.5, canvas = null, parts = null } = {}) {
      const gl = this.gl;
      if (!this.thFbo) {
        this.thFbo = gl.createFramebuffer(); this.thCol = gl.createTexture(); this.thDep = gl.createRenderbuffer();
      }
      gl.bindTexture(gl.TEXTURE_2D, this.thCol); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, size, size, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.bindRenderbuffer(gl.RENDERBUFFER, this.thDep); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, size, size);
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.thFbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.thCol, 0); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, this.thDep);
      const keep = [this.viewRect, this.shadowQ, this.mode, this.LVP], keepA = [this.atmos, this.headl, this.L, this.sunC, this.skyC]; this.atmos = null; this.headl = null; if (this.base) Object.assign(this, { L: this.base.L, sunC: this.base.sunC, skyC: this.base.skyC });   /* miniaturas: siempre con luz de día neutra */ this.viewRect = [0, 0, size, size]; this.shadowQ = 0; this.mode = 1; this.thumbMode = true;
      const eye = [target[0] + Math.sin(yaw) * Math.cos(pitch) * dist, target[1] - Math.sin(pitch) * dist, target[2] + Math.cos(yaw) * Math.cos(pitch) * dist];
      const view = BRR.M4.lookAt(eye, target, [0, 1, 0]), proj = BRR.M4.persp(fov, 1, 0.05, 100);
      this.begin(eye, view, proj, 1000, [0.5, 0.5, 0.5]); this.draw(batches); if (parts) for (const q of parts) this.draw(q.b, q.W);
      const px = new Uint8Array(size * size * 4); gl.readPixels(0, 0, size, size, gl.RGBA, gl.UNSIGNED_BYTE, px);
      gl.disable(gl.SCISSOR_TEST); gl.bindFramebuffer(gl.FRAMEBUFFER, this.target || null);
      [this.viewRect, this.shadowQ, this.mode, this.LVP] = keep; [this.atmos, this.headl, this.L, this.sunC, this.skyC] = keepA; this.thumbMode = false;
      const c = canvas || document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d'), im = g.createImageData(size, size);
      for (let y = 0; y < size; y++) im.data.set(px.subarray((size - 1 - y) * size * 4, (size - y) * size * 4), y * size * 4);
      g.putImageData(im, 0, 0); return canvas ? c : c.toDataURL();
    }
    // mundo = true: escenario fijo. Cada malla grande se ordena por casillas de 64 m para dibujar solo las que se ven (y en las sombras, solo las que caen en su caja), y no se guarda copia en memoria
    upload(mb, mundo = false) {
      const gl = this.gl, texs = new Map(), out = [];
      for (const [key, g] of mb.groups) {
        if (!g.pos.length) continue;
        let tex = null;
        if (!key.startsWith('COLOR')) {
          const name = (key.startsWith('tex:') ? key.slice(4) : key).split('#')[0], img = mb.textures.get(name);
          if (!img) continue;
          if (img.shared && img.gl) texs.set(name, img.gl);   // una textura común a muchas mallas (vallas publicitarias)
          if (!texs.has(name)) {
            const w = img.w || 256, h = img.h || 192, data = img.data || img;
            const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, (img.terrain ? 3 : 2) + Math.max(0, Math.round(Math.log2(w / (img.terrain ? 768 : 256)))));   /* texturas nítidas ×2/×4: más niveles de mipmap */
            if (img.wrap) { gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, 8); }   // se repite (asfalto de los circuitos propios)
            gl.generateMipmap(gl.TEXTURE_2D);
            if (mb.planos && mb.planos.has(name)) t._plano = true; if (img.smooth) t._smooth = true; if (img.tinte) t._tin = true; if (img.led) t._led = true; if (img.gdet) t._gd = img.agua ? 2 : 1; if (img.suelo) t._su = this.subeSuelo(img.suelo); if (img.terrain) t._pal = true;   /* solo el terreno lleva colores animados (palanim): los cristales semitransparentes de los coches se ponían de colores */ this.setFilter(t); texs.set(name, t); if (img.shared) { img.gl = t; t._keep = true; const X = gl.getExtension('EXT_texture_filter_anisotropic'); if (X) gl.texParameterf(gl.TEXTURE_2D, X.TEXTURE_MAX_ANISOTROPY_EXT, 8); }
          }
          tex = texs.get(name);
        }
        const vao = gl.createVertexArray(); gl.bindVertexArray(vao); const Q = mundo && !g.trozo ? this.casillas(g) : null, ord = (arr, n) => { if (!Q || !Q.perm) return arr instanceof Float32Array ? arr : new Float32Array(arr); const P = Q.perm, k = n * 3, o = new Float32Array(P.length * k); for (let t = 0, w = 0; t < P.length; t++) for (let i = P[t] * k, e = i + k; i < e; i++) o[w++] = arr[i]; return o; };
        let pbuf = null; const att = [], bufs = [], put = (loc, arr, n) => { const b = gl.createBuffer(); bufs.push(b); if (!mundo) att.push([loc, arr, n]); if (loc === 0) pbuf = b; gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, ord(arr, n), gl.STATIC_DRAW); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, n, gl.FLOAT, false, 0, 0); };
        put(0, g.pos, 3);
        if (g.uv) put(1, g.uv, 2); else gl.vertexAttrib2f(1, 0, 0);
        if (g.col) put(2, g.col, 3); else gl.vertexAttrib3f(2, 1, 1, 1);
        if (g.lay && g.lay.length) put(3, g.lay, 1); else gl.vertexAttrib1f(3, 0);
        if (g.nrm && g.nrm.length === g.pos.length) put(4, g.nrm, 3);
        let esf = null; if (g.trozo) { const a = [1e9, 1e9, 1e9], z = [-1e9, -1e9, -1e9], P = g.pos; for (let i = 0; i < P.length; i++) { const k = i % 3; if (P[i] < a[k]) a[k] = P[i]; if (P[i] > z[k]) z[k] = P[i]; } esf = { c: a.map((v, i) => (v + z[i]) / 2), r: Math.hypot(z[0] - a[0], z[1] - a[1], z[2] - a[2]) / 2, max: g.trozo === 2 ? 150 : 1e9, sin: g.trozo > 1 }; }
        let rad = 0; if (!mundo) { const P = g.pos, sp = g.lay && g.lay.some(v => v < -5); if (!sp) { for (let i = 0; i < P.length; i += 3) { const d = P[i] * P[i] + P[i + 1] * P[i + 1] + P[i + 2] * P[i + 2]; if (d > rad) rad = d; } rad = Math.sqrt(rad) + 0.35; } }   // radio desde el centro de la pieza (con margen para abolladuras), para no dibujar lo que queda fuera de la vista
        out.push({ esf, rad, partes: Q && Q.partes, su: key === 'COLOR#su', vao, n: g.pos.length / 3, tex, pbuf, bufs, att: !mundo && g.pos.length > 13500 ? att : null, base: mundo ? null : g.pos, key });   // base/pbuf: para abollar la carrocería
      }
      { const su = out.find(b => b.tex && b.tex._su); for (const b of out) b.su = b.su && su ? su.tex : null; }   // casillas lisas que se pintan con el suelo de al lado
      gl.bindVertexArray(null);
      (this.allTex = this.allTex || []).push(...[...texs.values()].filter(t => !t._keep));
      return out;
    }
    // reparte los triángulos en casillas (sin cambiar el orden dentro de cada una): perm = nuevo orden; partes = [{ i, n, c, r }]
    casillas(g) { const P = g.pos, L = g.lay, N = g.nrm, nT = P.length / 9, T = 64, M = new Map(); if (!nT || nT % 1) return null; const cel = new Array(nT);
      for (let t = 0; t < nT; t++) { const i = t * 9, k = nT < 200 ? 0 : Math.floor((P[i] + P[i + 3] + P[i + 6]) / 3 / T) * 4096 + Math.floor((P[i + 2] + P[i + 5] + P[i + 8]) / 3 / T); let q = M.get(k); if (!q) M.set(k, q = { k, n: 0, a: [1e9, 1e9, 1e9], z: [-1e9, -1e9, -1e9] }); q.n++; cel[t] = q;
        for (let v = 0; v < 3; v++) { const j = i + v * 3, m = L && L[t * 3 + v] < -5 && N ? Math.abs(N[j]) + Math.abs(N[j + 1]) : 0; for (let e = 0; e < 3; e++) { const x = P[j + e]; if (x - m < q.a[e]) q.a[e] = x - m; if (x + m > q.z[e]) q.z[e] = x + m; } } }
      const O = [...M.values()].sort((a, b) => a.k - b.k); let i = 0; for (const q of O) { q.i = i; q.w = i; i += q.n; }
      let perm = null; if (O.length > 1) { perm = new Uint32Array(nT); for (let t = 0; t < nT; t++) perm[cel[t].w++] = t; }
      return { perm, partes: O.map(q => ({ i: q.i * 3, n: q.n * 3, c: q.a.map((v, e) => (v + q.z[e]) / 2), r: Math.hypot(q.z[0] - q.a[0], q.z[1] - q.a[1], q.z[2] - q.a[2]) / 2 + 0.05 })) }; }
    // dibuja de una malla del escenario solo las casillas que pasan la prueba (las seguidas, en una sola orden)
    dibujaPartes(L, ok) { const gl = this.gl; if (this.multi === undefined) { this.multi = gl.getExtension('WEBGL_multi_draw'); this.mdA = new Int32Array(4096); this.mdB = new Int32Array(4096); } const A = this.mdA, B = this.mdB; let k = 0, i = -1, n = 0;
      for (const q of L) { if (!ok(q)) continue; if (i >= 0 && i + n === q.i) { n += q.n; continue; } if (i >= 0) { A[k] = i; B[k++] = n; } i = q.i; n = q.n; } if (i < 0) return; A[k] = i; B[k++] = n;
      if (k === 1) gl.drawArrays(gl.TRIANGLES, A[0], B[0]); else if (this.multi) this.multi.multiDrawArraysWEBGL(gl.TRIANGLES, A, 0, B, 0, k); else for (let j = 0; j < k; j++) gl.drawArrays(gl.TRIANGLES, A[j], B[j]); }
    // pieza suelta (coche, rueda, cono…) colocada con W: ¿queda fuera de la vista?
    fuera(rad, W) { const p = this.plan; if (!p) return false; const r = rad * Math.sqrt(Math.max(W[0] * W[0] + W[1] * W[1] + W[2] * W[2], W[4] * W[4] + W[5] * W[5] + W[6] * W[6], W[8] * W[8] + W[9] * W[9] + W[10] * W[10])); for (const q of p) if (q[0] * W[12] + q[1] * W[13] + q[2] * W[14] + q[3] < -r) return true; return false; }
    // ¿cae en la caja de las sombras?
    enSombra(x, y, z, r) { const S = this.shB; return Math.abs((x - S.c[0]) * S.s[0] + (y - S.c[1]) * S.s[1] + (z - S.c[2]) * S.s[2]) - r <= S.h && Math.abs((x - S.c[0]) * S.u[0] + (y - S.c[1]) * S.u[1] + (z - S.c[2]) * S.u[2]) - r <= S.h; }
    // suelos nuevos: pesos del mapa y texturas de detalle (estas, una sola vez)
    subeSuelo(S) { const gl = this.gl, X = this.aniso || gl.getExtension('EXT_texture_filter_anisotropic'), mk = d => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, S.w, S.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, d); gl.generateMipmap(gl.TEXTURE_2D);
        for (const [a, b] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAX_LEVEL, 6]]) gl.texParameteri(gl.TEXTURE_2D, a, b); return t; };
      const act = gl.getParameter(gl.ACTIVE_TEXTURE), prev = gl.getParameter(gl.TEXTURE_BINDING_2D);
      if (!this.sueloDet) { const D = BRR.sueloDetalle(), t = this.sueloDet = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D_ARRAY, t); gl.texImage3D(gl.TEXTURE_2D_ARRAY, 0, gl.RGBA, D.n, D.n, 8, 0, gl.RGBA, gl.UNSIGNED_BYTE, D.data); gl.generateMipmap(gl.TEXTURE_2D_ARRAY); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.LINEAR); if (X) gl.texParameterf(gl.TEXTURE_2D_ARRAY, X.TEXTURE_MAX_ANISOTROPY_EXT, 8); }
      const o = { a: mk(S.A), b: mk(S.B), col: S.col, tipo: S.tipo, foto: S.foto, r: [S.ox, S.oz, S.sx, S.sz] }; gl.activeTexture(act); gl.bindTexture(gl.TEXTURE_2D, prev); return o; }
    // libera en la tarjeta gráfica lo que subió upload() (mallas y texturas del circuito anterior). Sin esto cada carrera dejaba
    // sus texturas ocupando memoria de vídeo (unos 80 MB con las texturas HD) hasta que el navegador quisiera limpiarlas
    free(up) {
      const gl = this.gl; if (!up) return; const texs = new Set();
      for (const m of up) { if (!m || m.freed) continue; m.freed = true; if (m.vao) gl.deleteVertexArray(m.vao); if (m.lig) { gl.deleteVertexArray(m.lig.vao); m.lig = null; } m.att = null; for (const b of m.bufs || []) gl.deleteBuffer(b); if (m.tex && !m.tex._keep) texs.add(m.tex); m.vao = null; m.bufs = null; m.pbuf = null; m.base = null; m.n = 0; }
      for (const t of texs) { if (t._su) { gl.deleteTexture(t._su.a); gl.deleteTexture(t._su.b); t._su = null; } gl.deleteTexture(t); if (this.allTex) { const i = this.allTex.indexOf(t); if (i >= 0) this.allTex.splice(i, 1); } }
    }
    setFilter(t) {
      const gl = this.gl; gl.bindTexture(gl.TEXTURE_2D, t);
      const smooth = this.filter === 'smooth' || t._smooth;
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, smooth ? gl.LINEAR : gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, smooth ? gl.LINEAR_MIPMAP_LINEAR : gl.NEAREST_MIPMAP_LINEAR);
      if (this.aniso) gl.texParameterf(gl.TEXTURE_2D, this.aniso.TEXTURE_MAX_ANISOTROPY_EXT, smooth ? Math.min(16, this.anMax || (this.anMax = gl.getParameter(this.aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT))) : 1);
    }
    setFilterAll(f) { this.filter = f; for (const t of this.allTex || []) this.setFilter(t); }
    // ---- sombras: caja ortográfica del sol que sigue a la cámara (ajustada a la rejilla para que no tiemble) ----
    // fijo = true: el escenario se guarda en un mapa aparte, que solo se rehace al avanzar unos metros (sombraFija dice si toca); en cada fotograma se copia y encima van los coches
    shadowBegin(center, fijo = false) {
      const gl = this.gl, V = BRR.V, L = this.L, size = this.shadowSize, SA = 8, h = this.shadowRange + (fijo ? SA / 2 : 0);
      const up = Math.abs(L[1]) > 0.95 ? [1, 0, 0] : [0, 1, 0], s = V.norm(V.cross(up, L)), u = V.cross(L, s), tex = 2 * h / size, paso = fijo ? Math.round(SA / tex) * tex : tex;
      const cx = V.dot(center, s), cy = V.dot(center, u), cz = V.dot(center, L), snap = v => Math.round(v / paso) * paso, dx = snap(cx) - cx, dy = snap(cy) - cy, dz = fijo ? Math.round(cz / 16) * 16 - cz : 0;
      const c = V.add(V.madd(center, L, dz), V.add(V.mul(s, dx), V.mul(u, dy)));
      const view = BRR.M4.lookAt(V.madd(c, L, 400), c, up), proj = BRR.M4.ortho(-h, h, -h, h, 100, 700);
      this.LVP = BRR.M4.mul(proj, view); this.shB = { c, s, u, h };
      { const q = [0, 4, 8].map(k => 0), a = this.LVP, uv = k => (a[k] * center[0] + a[4 + k] * center[1] + a[8 + k] * center[2] + a[12 + k]) * 0.5; q[0] = uv(0); q[1] = uv(1); q[2] = 2 * h / this.shadowRange; this.shC = q; }
      this.shK = fijo ? [c, L].map(v => v.map(x => x.toFixed(2))).join() + size + '/' + h : null;
      this.shR = null; this.sombraA(this.smFbo, !fijo);   // sin el recorte de la vista anterior (pantalla partida: el mapa de sombras del jugador 2+ se quedaba a medio borrar)
    }
    sombraA(fbo, borra) { const gl = this.gl, size = this.shadowSize; gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.disable(gl.SCISSOR_TEST); gl.viewport(0, 0, size, size); if (borra) gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 3);
      gl.useProgram(this.dpr); gl.uniformMatrix4fv(this.DU.LVP, false, this.LVP); gl.uniform1i(this.DU.T, 0); }
    // clave: lo que hace que el escenario cambie (circuito, conos tirados…). dibuja(): el escenario
    sombraFija(clave, dibuja) { const gl = this.gl, size = this.shadowSize, F = this.smF; let nuevo = false;
      if (!F || F.size !== size) { if (F) { gl.deleteTexture(F.t); gl.deleteFramebuffer(F.f); } const t = this.mapaSombra(size), f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, t, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); this.smF = { t, f, size, k: null, ref: null, R: null }; }
      const Q = this.smF; if (Q.k !== this.shK || Q.ref !== clave[0] || Q.n !== clave[1]) { Q.k = this.shK; Q.ref = clave[0]; Q.n = clave[1]; nuevo = true; this.sombraA(Q.f, true); dibuja(); }
      // copia: entera si ha cambiado; si no, solo los huecos que ocuparon los coches en el fotograma anterior
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, Q.f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.smFbo); const cop = (a, b, c, d) => gl.blitFramebuffer(a, b, c, d, a, b, c, d, gl.DEPTH_BUFFER_BIT, gl.NEAREST);
      if (nuevo || !Q.R) cop(0, 0, size, size); else for (const r of Q.R) cop(r[0], r[1], r[2], r[3]);
      Q.R = this.shR = []; this.sombraA(this.smFbo, false); }
    mapaSombra(size) { const gl = this.gl, t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, size, size);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); gl.bindTexture(gl.TEXTURE_2D, null); return t; }
    // malla ligera de una pieza con mucho detalle: junta los vértices que caen en la misma casilla de 5 cm (menos que un punto de la sombra o que un píxel a lo lejos)
    ligera(b) { if (b.lig !== undefined) return b.lig; b.lig = null; const P = b.base, nT = b.n / 3; if (!P || nT < 1500 || !b.att) return null; const D = 0.05, M = new Map(), id = new Uint32Array(b.n), rep = [], tri = [], ya = new Set();
      for (let i = 0; i < b.n; i++) { const k = (Math.floor(P[i * 3] / D) + 1024) * 4194304 + (Math.floor(P[i * 3 + 1] / D) + 1024) * 2048 + Math.floor(P[i * 3 + 2] / D) + 1024; let q = M.get(k); if (q === undefined) { M.set(k, q = rep.length); rep.push(i); } id[i] = q; }
      const nv = rep.length; for (let t = 0; t < nT; t++) { const a = id[t * 3], c = id[t * 3 + 1], d = id[t * 3 + 2]; if (a === c || c === d || a === d) continue; const m = Math.min(a, c, d), r = a === m ? [a, c, d] : c === m ? [c, d, a] : [d, a, c], k = (r[0] * nv + r[1]) * nv + r[2]; if (ya.has(k)) continue; ya.add(k); tri.push(t); }
      if (tri.length > nT * 0.75) return null; const gl = this.gl, vao = gl.createVertexArray(), bufs = []; gl.bindVertexArray(vao);
      for (const [loc, arr, n] of b.att) { const o = new Float32Array(tri.length * 3 * n); let w = 0; for (const t of tri) for (let v = 0; v < 3; v++) { const i = (loc === 0 ? rep[id[t * 3 + v]] : t * 3 + v) * n; for (let e = 0; e < n; e++) o[w++] = arr[i + e]; }
        const q = gl.createBuffer(); bufs.push(q); gl.bindBuffer(gl.ARRAY_BUFFER, q); gl.bufferData(gl.ARRAY_BUFFER, o, gl.STATIC_DRAW); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, n, gl.FLOAT, false, 0, 0); }
      gl.bindVertexArray(null); b.bufs.push(...bufs); b.att = null; return b.lig = { vao, n: tri.length * 3 }; }
    drawDepth(batches, W) {
      const gl = this.gl; gl.uniformMatrix4fv(this.DU.W, false, W || BRR.M4.I); const okS = this._okS || (this._okS = q => this.enSombra(q.c[0], q.c[1], q.c[2], q.r)), esc = W ? Math.max(Math.hypot(W[0], W[1], W[2]), Math.hypot(W[4], W[5], W[6]), Math.hypot(W[8], W[9], W[10])) : 1; let R0 = 0;
      for (const b of batches) { if (!b.vao || (b.esf && (b.esf.sin || !okS(b.esf)))) continue; if (W ? b.rad && !this.enSombra(W[12], W[13], W[14], b.rad * esc) : b.partes && !b.partes.some(okS)) continue; if (W) R0 = Math.max(R0, b.rad ? b.rad * esc : 1e3);
        gl.uniform1i(this.DU.useTex, b.tex ? 1 : 0); if (b.tex) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, b.tex); } const g = (W && this.ligera(b)) || b; gl.bindVertexArray(g.vao); if (b.partes && !W) this.dibujaPartes(b.partes, okS); else gl.drawArrays(gl.TRIANGLES, 0, g.n); }
      if (R0 && this.shR) { const S = this.shB, z = this.shadowSize, m = (e, o) => ((W[12] - S.c[0]) * e[0] + (W[13] - S.c[1]) * e[1] + (W[14] - S.c[2]) * e[2] + o) / S.h * 0.5 * z + z / 2, lim = v => Math.max(0, Math.min(z, v)), r = [lim(Math.floor(m(S.s, -R0)) - 3), lim(Math.floor(m(S.u, -R0)) - 3), lim(Math.ceil(m(S.s, R0)) + 3), lim(Math.ceil(m(S.u, R0)) + 3)]; if (r[2] > r[0] && r[3] > r[1]) this.shR.push(r); }
    }
    // muchas copias de una malla en una sola orden: D = 8 números por copia (x, y, z, tamaño, coseno, seno, tono, 0)
    copias(batches, D, n, sombra) { if (!n) return; const gl = this.gl, U = sombra ? this.DU : this.U; gl.uniformMatrix4fv(U.W, false, BRR.M4.I); if (!this.copBuf) this.copBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, this.copBuf); gl.bufferData(gl.ARRAY_BUFFER, D.subarray(0, n * 8), gl.STREAM_DRAW);
      for (const b of batches) { if (!b.vao) continue; if (sombra) gl.uniform1i(U.useTex, b.tex ? 1 : 0); else { gl.uniform1i(U.useTex, b.tex ? (b.tex._tin ? 4 : 1) : 0); gl.uniform1f(U.gdet, 0); if (this.relief) gl.uniform1f(U.relief, 0); }
        if (b.tex) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, b.tex); } gl.bindVertexArray(b.vao); gl.bindBuffer(gl.ARRAY_BUFFER, this.copBuf);
        for (const [l, o] of [[5, 0], [6, 16]]) { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 4, gl.FLOAT, false, 32, o); gl.vertexAttribDivisor(l, 1); } gl.drawArraysInstanced(gl.TRIANGLES, 0, b.n, n); }
      gl.bindVertexArray(null); if (!sombra && this.relief) gl.uniform1f(U.relief, this.relief); }
    shadowEnd() { const gl = this.gl; gl.disable(gl.POLYGON_OFFSET_FILL); gl.bindFramebuffer(gl.FRAMEBUFFER, this.target || null); }
    // posproceso de toda la imagen: antialiasing FXAA, exposición y desenfoque por profundidad (modo foto)
    // frameBegin: si hace falta, se dibuja en una textura; frameEnd: se pasa a la pantalla con el filtro
    frameBegin(W, H) {
      const gl = this.gl, need = this.fxaa || this.exposure || this.dof || this.ssao || this.bloom || (this.toon && this.mode); this.target = null; if (!need) return;
      if (!this.post) {
        const VS = `#version 300 es
out vec2 uv; void main(){ vec2 p=vec2((gl_VertexID<<1)&2, gl_VertexID&2); uv=p; gl_Position=vec4(p*2.-1.,0.,1.); }`;
        const FS = `#version 300 es
precision highp float; in vec2 uv; uniform sampler2D C; uniform highp sampler2D D; uniform vec2 px; uniform int aa; uniform float expo; uniform float dof; uniform float focus; uniform float ssao; uniform sampler2D BL; uniform float bloom; uniform float edge; out vec4 o;
float lum(vec3 c){ return dot(c, vec3(.299,.587,.114)); }
vec3 fxaa(vec2 p){ vec3 cM=texture(C,p).rgb; float lM=lum(cM), lN=lum(texture(C,p+vec2(0.,-px.y)).rgb), lS=lum(texture(C,p+vec2(0.,px.y)).rgb), lW=lum(texture(C,p+vec2(-px.x,0.)).rgb), lE=lum(texture(C,p+vec2(px.x,0.)).rgb);
  float mn=min(lM,min(min(lN,lS),min(lW,lE))), mx=max(lM,max(max(lN,lS),max(lW,lE))); if(mx-mn<max(.0312,mx*.125)) return cM;
  float lNW=lum(texture(C,p-px).rgb), lNE=lum(texture(C,p+vec2(px.x,-px.y)).rgb), lSW=lum(texture(C,p+vec2(-px.x,px.y)).rgb), lSE=lum(texture(C,p+px).rgb);
  vec2 dir=vec2(-((lNW+lNE)-(lSW+lSE)), (lNW+lSW)-(lNE+lSE)); float red=max((lNW+lNE+lSW+lSE)*.03125,1./128.), rc=1./(min(abs(dir.x),abs(dir.y))+red);
  dir=clamp(dir*rc,-8.,8.)*px;
  vec3 a=.5*(texture(C,p+dir*(1./3.-.5)).rgb+texture(C,p+dir*(2./3.-.5)).rgb), b=a*.5+.25*(texture(C,p-dir*.5).rgb+texture(C,p+dir*.5).rgb);
  float lb=lum(b); return (lb<mn||lb>mx)?a:b; }
float lin(float z){ return 0.6/(1.0001-z); }
float aoAt(vec2 p){ float z=texture(D,p).r; if(z>.9999) return 1.; float d=lin(z), r=clamp(28./d,1.5,26.), occ=0.;   /* oclusión ambiental (SSAO) sencilla: esquinas y bajos más oscuros */
  for(int i=0;i<12;i++){ float a=float(i)*2.39996+fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5)*6.283, rr=r*(.35+.65*fract(float(i)*.618)); vec2 q=p+vec2(cos(a),sin(a))*rr*px;
    float ds=lin(texture(D,q).r), dz=d-ds; occ+=smoothstep(.04*d,.12*d,dz)*(1.-smoothstep(.25*d+1.,.6*d+2.,dz)); }
  return 1.-occ/12.*.55; }
void main(){ vec3 c = aa==1 ? fxaa(uv) : texture(C,uv).rgb;
  if(ssao>0.) c*=mix(1.,aoAt(uv),ssao);
  if(dof>0.){ float d=lin(texture(D,uv).r), f=lin(focus), k=clamp((abs(d-f)/max(f,1.)-.15)*dof*.7,0.,1.); if(k>.02){ vec3 acc=vec3(0.); float n=0.;
      for(int i=-3;i<=3;i++) for(int j=-3;j<=3;j++){ vec2 q=uv+vec2(float(i),float(j))*px*k*3.; acc+=texture(C,q).rgb; n+=1.; } c=mix(c,acc/n,k); } }
  if(bloom>0.){ vec3 b=texture(BL,uv).rgb; c=c+b*bloom*(1.-c); }
  if(edge>0.){ float z0=texture(D,uv).r; if(z0<.9999){ float d0=lin(z0), e=0.;   /* cel shading: contorno negro donde salta la profundidad (siluetas de coches, pilotos y objetos) */
    for(int i=0;i<8;i++){ vec2 q=uv+vec2(i==0||i==4||i==5?1.:i==1||i==6||i==7?-1.:0., i==2||i==4||i==6?1.:i==3||i==5||i==7?-1.:0.)*px*(i<4?1.6:1.15); float dz=lin(texture(D,q).r)-d0; e=max(e,smoothstep(.05,.1,abs(dz)/d0)); }   /* (algo más grueso y marcado que al principio) */
    c=mix(c,vec3(.02),e*edge*.9*(1.-smoothstep(80.,200.,d0))); } }   /* resplandor: luces, sol y reflejos brillantes se derraman un poco */
  c*=exp2(expo); o=vec4(c,1.); }`;
        this.post = prog(gl, VS, FS, []); this.PU = {}; for (const n of ['C', 'D', 'px', 'aa', 'expo', 'dof', 'focus', 'ssao', 'BL', 'bloom', 'edge']) this.PU[n] = gl.getUniformLocation(this.post, n);
        this.postVao = gl.createVertexArray();
      }
      if (!this.ppFbo || this.ppW !== W || this.ppH !== H) {
        if (this.ppFbo) { gl.deleteFramebuffer(this.ppFbo); gl.deleteTexture(this.ppC); gl.deleteTexture(this.ppD); }
        const tex = (ifmt, fmt, type) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, ifmt, W, H, 0, fmt, type, null);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t; };
        this.ppC = tex(gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE); this.ppD = tex(gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT);
        gl.bindTexture(gl.TEXTURE_2D, this.ppD); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
        this.ppFbo = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.ppFbo);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.ppC, 0); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.ppD, 0);
        this.ppW = W; this.ppH = H;
      }
      this.target = this.ppFbo; gl.bindFramebuffer(gl.FRAMEBUFFER, this.ppFbo);
    }
    // resplandor (bloom): lo más brillante de la imagen, a 1/4 de resolución, se desenfoca en horizontal y vertical (dos veces)
    bloomPass() {
      const gl = this.gl, W = Math.max(1, this.ppW >> 2), H = Math.max(1, this.ppH >> 2);
      if (!this.blP) {
        const VS = `#version 300 es
out vec2 uv; void main(){ vec2 p=vec2((gl_VertexID<<1)&2, gl_VertexID&2); uv=p; gl_Position=vec4(p*2.-1.,0.,1.); }`;
        const FS = `#version 300 es
precision highp float; in vec2 uv; uniform sampler2D S; uniform vec2 px; uniform vec2 dir; uniform int bright; uniform highp sampler2D D; out vec4 o;
void main(){ if(bright==1){ vec3 c=vec3(0.); for(int i=-1;i<=2;i+=2) for(int j=-1;j<=2;j+=2) c+=texture(S,uv+vec2(float(i),float(j))*px).rgb; c*=.25;
    float l=max(c.r,max(c.g,c.b)), sat=l-min(c.r,min(c.g,c.b)), k=smoothstep(.93-sat*.25,1.,l); if(texture(D,uv).r>.9999) k*=smoothstep(.9,.98,l-sat);   /* el cielo no es una lámpara: de él solo brilla lo blanco puro (el sol); si no, clareaba el borde de árboles y montañas */
    o=vec4(c*k*k,1.); return; }   /* solo lo que casi satura (luces, sol, destellos); los colores vivos antes que el blanco (la nieve no se empaña) */
  vec3 s=texture(S,uv).rgb*.227; const float w[4]=float[4](.194,.122,.054,.016);
  for(int i=0;i<4;i++){ vec2 d=dir*px*(float(i)+1.)*1.6; s+=(texture(S,uv+d).rgb+texture(S,uv-d).rgb)*w[i]; } o=vec4(s,1.); }`;
        this.blP = prog(gl, VS, FS, []); this.BU = {}; for (const n of ['S', 'px', 'dir', 'bright', 'D']) this.BU[n] = gl.getUniformLocation(this.blP, n);
      }
      if (!this.blT || this.blW !== W || this.blH !== H) {
        if (this.blT) for (let i = 0; i < 2; i++) { gl.deleteTexture(this.blT[i]); gl.deleteFramebuffer(this.blF[i]); }
        this.blT = []; this.blF = [];
        for (let i = 0; i < 2; i++) { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, W, H, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
          for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
          const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); this.blT.push(t); this.blF.push(f); }
        this.blW = W; this.blH = H;
      }
      const U = this.BU; gl.useProgram(this.blP); gl.viewport(0, 0, W, H); gl.bindVertexArray(this.postVao); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.ppD); gl.uniform1i(U.D, 1); gl.activeTexture(gl.TEXTURE0); gl.uniform1i(U.S, 0);
      const pass = (src, dst, bright, dx, dy, pw, ph) => { gl.bindFramebuffer(gl.FRAMEBUFFER, this.blF[dst]); gl.bindTexture(gl.TEXTURE_2D, src); gl.uniform1i(U.bright, bright); gl.uniform2f(U.dir, dx, dy); gl.uniform2f(U.px, 1 / pw, 1 / ph); gl.drawArrays(gl.TRIANGLES, 0, 3); };
      pass(this.ppC, 0, 1, 0, 0, this.ppW, this.ppH);
      for (let k = 0; k < 2; k++) { pass(this.blT[0], 1, 0, 1, 0, W, H); pass(this.blT[1], 0, 0, 0, 1, W, H); }
      gl.bindVertexArray(null);
    }
    frameEnd() {
      const gl = this.gl; if (!this.target) return; this.target = null;
      const bl = this.mode && this.bloom > 0; if (bl) { gl.disable(gl.SCISSOR_TEST); gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND); this.bloomPass(); }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.disable(gl.SCISSOR_TEST); gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND);
      gl.viewport(0, 0, this.ppW, this.ppH); gl.useProgram(this.post); const U = this.PU;
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.ppC); gl.uniform1i(U.C, 0);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.ppD); gl.uniform1i(U.D, 1); if (bl) { gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, this.blT[0]); } gl.uniform1i(U.BL, 2); gl.uniform1f(U.bloom, bl ? this.bloom : 0); gl.activeTexture(gl.TEXTURE0);
      gl.uniform2f(U.px, 1 / this.ppW, 1 / this.ppH); gl.uniform1i(U.aa, this.fxaa ? 1 : 0); gl.uniform1f(U.expo, this.exposure || 0); gl.uniform1f(U.dof, this.dof || 0); gl.uniform1f(U.focus, this.focusZ || 0.99); gl.uniform1f(U.ssao, this.mode ? (this.ssao || 0) : 0); gl.uniform1f(U.edge, this.toon && this.mode ? 1 : 0);
      gl.bindVertexArray(this.postVao); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.bindVertexArray(null);
    }
    cielo(camPos, VP, fogc, fog) { const gl = this.gl, modern = this.mode === 1; 
      if (this.alFondo) { gl.enable(gl.DEPTH_TEST); gl.depthRange(1, 1); } else gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.useProgram(this.spr);
      gl.uniformMatrix4fv(this.SU.IVP, false, BRR.M4.inv(VP)); gl.uniform3fv(this.SU.cam, camPos);
      gl.uniform3fv(this.SU.hor, fogc); gl.uniform3fv(this.SU.zen, this.zen || fog); gl.uniform3fv(this.SU.L, this.L); gl.uniform1i(this.SU.mode, modern ? 1 : 0);
      { const A = this.atmos || {}; gl.uniform1f(this.SU.night, A.night || 0); gl.uniform1f(this.SU.cloudK, A.cloudK || 0); gl.uniform3fv(this.SU.cloudC, A.cloudC || [1, 1, 1]); gl.uniform1f(this.SU.time, (performance.now() / 1000) % 10000); gl.uniform3fv(this.SU.sunCol, A.sunCol || [1, .9, .7]); gl.uniform1f(this.SU.starK, this.starK || 0); const G = this.skyGrad; gl.uniform1i(this.SU.gN, G ? G.length / 3 : 0); if (G) gl.uniform3fv(this.SU.gS, G); }
      if (!this.thumbMode) { gl.bindVertexArray(this.skyVao); gl.drawArrays(gl.TRIANGLES, 0, 3); }
    }
    // el cielo al final: lo que ya tiene algo dibujado delante no se calcula. fn: lo que va pegado al fondo (montañas lejanas, aurora, la Tierra)
    cieloDetras(fn) { const gl = this.gl; gl.depthMask(false); gl.depthFunc(gl.LEQUAL); this.alFondo = true; this.cielo(...this.cieloP); gl.useProgram(this.pr); gl.enable(gl.DEPTH_TEST); if (this.cull !== false) gl.enable(gl.CULL_FACE); gl.depthRange(1, 1); if (fn) fn(); gl.depthRange(0, 1); this.alFondo = false; gl.depthFunc(gl.LESS); gl.depthMask(true); }
    begin(camPos, view, proj, far, fog, cieloLuego = false) {
      const gl = this.gl, modern = this.mode === 1, VP = BRR.M4.mul(proj, view);
      const fogc = modern && this.hor ? this.hor : fog;
      const vr = this.viewRect || [0, 0, this.canvas.width, this.canvas.height];   // pantalla partida: rectángulo de la vista
      gl.viewport(vr[0], vr[1], vr[2], vr[3]);
      if (this.viewRect) { gl.enable(gl.SCISSOR_TEST); gl.scissor(vr[0], vr[1], vr[2], vr[3]); } else gl.disable(gl.SCISSOR_TEST);
      if (this.thumbMode) { gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); }
      else gl.clearColor(fogc[0], fogc[1], fogc[2], 1), gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      // cielo (cieloLuego: se pinta después del escenario, solo donde se ve: con nubes y estrellas es caro)
      if (!cieloLuego) this.cielo(camPos, VP, fogc, fog);
      this.cieloP = [camPos, VP, fogc, fog];
      gl.enable(gl.DEPTH_TEST); gl.useProgram(this.pr);
      if (this.cull !== false) { gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK); gl.frontFace(gl.CCW); } else gl.disable(gl.CULL_FACE);
      const U = this.U;
      gl.uniformMatrix4fv(U.VP, false, VP); gl.uniformMatrix4fv(U.LVP, false, this.LVP || BRR.M4.I);
      this.camP = camPos; this.farP = far; this.esqK = Math.hypot(1, 1 / proj[0], 1 / proj[5]); this.lejosK = this.thumbMode ? 1e9 : 0.05 * proj[5] * vr[3] * (this.detK > 1 ? 8 : 1);   // desde aquí, 5 cm son medio píxel: malla ligera
      this.plan = [[0, 1], [0, -1], [1, 1], [1, -1]].map(([r, s]) => { const q = [0, 1, 2, 3].map(j => VP[j * 4 + 3] + s * VP[j * 4 + r]), l = Math.hypot(q[0], q[1], q[2]) || 1; return q.map(v => v / l); });
      gl.uniform3fv(U.cam, camPos); gl.uniform1f(U.far, far); gl.uniform3fv(U.fogc, fogc); gl.uniform1i(U.T, 0); gl.uniform1f(U.layK, this.layers === false ? 0 : 1);
      gl.uniform1i(U.mode, modern ? 1 : 0); gl.uniform1i(U.shadows, modern && this.shadowQ && this.LVP ? 1 : 0); gl.uniform1f(U.smTexel, 1 / this.shadowSize); gl.uniform1f(U.smW, 2 * (this.shB ? this.shB.h : this.shadowRange) / this.shadowSize); gl.uniform3fv(U.smC, this.shC || [0, 0, 2]);
      { const A = this.atmos || {}; gl.uniform1f(U.fogK, A.fogK || 1); gl.uniform1f(U.gloss, 0); gl.uniform1f(U.toon, this.toon ? 1 : 0); gl.uniform1f(U.kjt, 0); gl.uniform1f(U.detK, this.detK || 1); { const N = this.neones || [], m = Math.min(8, N.length); gl.uniform1i(U.nN, m); if (m) { const P = new Float32Array(32), F = new Float32Array(32), D = new Float32Array(32), C = new Float32Array(24); for (let i = 0; i < m; i++) { const q = N[i]; P.set([...q.p, q.k], i * 4); F.set([...q.f, q.l], i * 4); D.set([...q.r, q.w], i * 4); C.set(q.c, i * 3); } gl.uniform4fv(U.nP, P); gl.uniform4fv(U.nF, F); gl.uniform4fv(U.nR, D); gl.uniform3fv(U.nC, C); } this.neones = null; } gl.uniform1f(U.relief, this.relief || 0); gl.uniform1f(U.wet, A.wet || 0); const H = this.headl || []; gl.uniform1i(U.hlN, Math.min(16, H.length)); if (H.length) { const P = new Float32Array(64), D = new Float32Array(64); H.slice(0, 16).forEach((q, i) => { P.set([q.p[0], q.p[1], q.p[2], q.t || 0], i * 4); D.set([q.d[0], q.d[1], q.d[2], q.k], i * 4); }); gl.uniform4fv(U.hlP, P); gl.uniform4fv(U.hlD, D); } }
      gl.uniform3fv(U.L, this.L); gl.uniform3fv(U.sunC, this.sunC || [1, 1, 1]); gl.uniform3fv(U.skyC, this.skyC || [.8, .8, .8]); gl.uniform3fv(U.gndC, this.gndC || [.4, .4, .4]);
      gl.uniform1f(U.glow, 0); const tnow = performance.now() / 1000; gl.uniform1f(U.time, tnow % 3600);
      const PA = this.palAnim; gl.uniform1i(U.animN, PA ? PA.n : 0); if (PA) { gl.uniform3fv(U.animPal, PA.cols); gl.uniform1f(U.animStep, Math.floor(tnow * PA.rate) % PA.n); }
      gl.uniform1i(U.SM, 1); gl.uniform1i(U.GA, 2); gl.uniform1i(U.GB, 3); gl.uniform1i(U.GD, 4); gl.uniform1f(U.su, 0); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.smTex || null); gl.activeTexture(gl.TEXTURE0);
      this.fogUsed = fogc;
    }
    // palanim del nivel: [velocidad, primero, último] con la paleta (bytes 0-255)
    setPalAnim(pa, pal) { if (!pa) { this.palAnim = null; return; } const n = pa[2] - pa[1] + 1, cols = new Float32Array(48);
      for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) cols[i * 3 + k] = pal[(pa[1] + i) * 3 + k] / 255; this.palAnim = { n, cols, rate: 24 / Math.max(1, pa[0]) }; }
    drawBeam(batches, W, a = 0.35) { const gl = this.gl; gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.disable(gl.CULL_FACE); gl.uniform1f(this.U.glow, -3 - a);
      BRR.Renderer.prototype.draw.call(this, batches, W); gl.uniform1f(this.U.glow, 0); gl.depthMask(true); gl.disable(gl.BLEND); }
    drawGhost(batches, W, a = 0.4) { const gl = this.gl; gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.uniform1f(this.U.glow, -a);
      BRR.Renderer.prototype.draw.call(this, batches, W); gl.uniform1f(this.U.glow, 0); gl.depthMask(true); gl.disable(gl.BLEND); }
    ambient(sky, gnd) { this.gl.uniform3fv(this.U.skyC, sky || this.skyC || [.8, .8, .8]); this.gl.uniform3fv(this.U.gndC, gnd || this.gndC || [.4, .4, .4]); }   // luz ambiente para lo que se dibuje a continuación (sin argumentos: la normal). Túneles con luz de sodio
    drawGloss(batches, W, k = 1) { this.gl.uniform1f(this.U.gloss, k); this.draw(batches, W); this.gl.uniform1f(this.U.gloss, 0); }
    drawCarBody(batches, W, k = 0) { const U = this.U, gl = this.gl; gl.uniform1f(U.relief, 0); gl.uniform1f(U.gloss, k); this.draw(batches, W); gl.uniform1f(U.gloss, 0); gl.uniform1f(U.relief, this.relief || 0); }   // coches: sin relieve (los logos quedaban abultados)
    // lo de dentro del coche: siempre por delante del mundo (franja propia de profundidad: z0 más cerca que z1) y con su propia proyección para que nada cercano se recorte
    cabin(VP, z0, z1, fn) { const gl = this.gl; gl.uniformMatrix4fv(this.U.VP, false, VP); gl.depthRange(z0, z1); fn(); gl.depthRange(0, 1); }
    detalleKJ(v) { this.gl.useProgram(this.pr); this.gl.uniform1f(this.U.kjt, v); }   // texturas de la autopista del Kanjo, solo mientras se dibuja
    drawGlow(batches, W, g = 1) { this.gl.uniform1f(this.U.glow, g); this.draw(batches, W); this.gl.uniform1f(this.U.glow, 0); }
    // ¿se ve este trozo? (campo de visión y distancia)
    seVe(e) { const c = e.c, p = this.plan, o = this.camP; if (!p || !o) return true; if (Math.hypot(c[0] - o[0], c[1] - o[1], c[2] - o[2]) - e.r > Math.min(e.max * (this.trozoK || 1), this.farP || 1e9)) return false; for (const q of p) if (q[0] * c[0] + q[1] * c[1] + q[2] * c[2] + q[3] < -e.r) return false; return true; }
    enVista(e) { const p = this.plan, c = e.c, o = this.camP; if (!p) return true; for (let i = 0; i < p.length; i++) { const q = p[i]; if (q[0] * c[0] + q[1] * c[1] + q[2] * c[2] + q[3] < -e.r) return false; } return Math.hypot(c[0] - o[0], c[1] - o[1], c[2] - o[2]) - e.r <= this.farP * this.esqK; }   // (esqK: la esquina de la pantalla llega más lejos que el centro)
    draw(batches, W) {
      const gl = this.gl; gl.uniformMatrix4fv(this.U.W, false, W || BRR.M4.I); const okV = this._okV || (this._okV = q => this.enVista(q));
      for (const b of batches) {
        if (!b.vao || (b.esf && !this.seVe(b.esf))) continue;   // (malla ya liberada, o fuera de la vista)
        const pt = b.partes && b.partes.length ? b.partes : null; if (pt ? !pt.some(okV) : W && b.rad && this.fuera(b.rad, W)) continue;
        gl.uniform1i(this.U.useTex, b.tex ? (b.tex._pal ? 2 : b.tex._led ? 3 : b.tex._tin ? 4 : 1) : 0); gl.uniform1f(this.U.gdet, b.tex && b.tex._gd && (this.relief || b.tex._gd > 1) ? b.tex._gd + (this.relief ? 0 : 0.25) : 0); const flat = b.tex && (b.tex._keep || b.tex._plano) && this.relief; if (flat) gl.uniform1f(this.U.relief, 0);   /* vallas: lisas */
        const su = b.tex ? b.tex._su : b.su && b.su._su; if (su) { const U = this.U; gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, su.a); gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, su.b); gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.sueloDet); gl.uniform1f(U.su, su.foto ? 1 + su.foto : 1); gl.uniform3fv(U.gC, su.col); gl.uniform1iv(U.gT, su.tipo); gl.uniform4fv(U.gR, su.r); }
        if (b.tex) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, b.tex); }
        gl.bindVertexArray(b.vao); if (pt) this.dibujaPartes(pt, okV); else { let g = b; if (W && b.rad && (b.lig || b.att) && Math.hypot(W[12] - this.camP[0], W[13] - this.camP[1], W[14] - this.camP[2]) > this.lejosK) { g = this.ligera(b) || b; if (g !== b) gl.bindVertexArray(g.vao); } gl.drawArrays(gl.TRIANGLES, 0, g.n); } if (flat) gl.uniform1f(this.U.relief, this.relief); if (su) gl.uniform1f(this.U.su, 0);
      }
    }
  };
  // matrices 4x4 en orden de columnas (WebGL)
  const M4 = BRR.M4 = {
    I: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1],
    mul(a, b) { const r = new Array(16).fill(0); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + i] * b[j * 4 + k]; r[j * 4 + i] = s; } return r; },
    persp(fovy, asp, n, f) { const t = 1 / Math.tan(fovy / 2); return [t / asp, 0, 0, 0, 0, t, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, 2 * f * n / (n - f), 0]; },
    ortho(l, r, b, t, n, f) { return [2 / (r - l), 0, 0, 0, 0, 2 / (t - b), 0, 0, 0, 0, -2 / (f - n), 0, -(r + l) / (r - l), -(t + b) / (t - b), -(f + n) / (f - n), 1]; },
    lookAt(e, c, up) {
      const V = BRR.V, f = V.norm(V.sub(c, e)), s = V.norm(V.cross(f, up)), u = V.cross(s, f);
      return [s[0], u[0], -f[0], 0, s[1], u[1], -f[1], 0, s[2], u[2], -f[2], 0, -V.dot(s, e), -V.dot(u, e), V.dot(f, e), 1];
    },
    fromRT(R, t) { return [R[0][0], R[1][0], R[2][0], 0, R[0][1], R[1][1], R[2][1], 0, R[0][2], R[1][2], R[2][2], 0, t[0], t[1], t[2], 1]; },
    inv(m) {   // inversa general 4x4
      const a = m, r = new Array(16);
      const b00 = a[0] * a[5] - a[1] * a[4], b01 = a[0] * a[6] - a[2] * a[4], b02 = a[0] * a[7] - a[3] * a[4], b03 = a[1] * a[6] - a[2] * a[5], b04 = a[1] * a[7] - a[3] * a[5], b05 = a[2] * a[7] - a[3] * a[6];
      const b06 = a[8] * a[13] - a[9] * a[12], b07 = a[8] * a[14] - a[10] * a[12], b08 = a[8] * a[15] - a[11] * a[12], b09 = a[9] * a[14] - a[10] * a[13], b10 = a[9] * a[15] - a[11] * a[13], b11 = a[10] * a[15] - a[11] * a[14];
      const det = 1 / (b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06);
      r[0] = (a[5] * b11 - a[6] * b10 + a[7] * b09) * det; r[1] = (a[2] * b10 - a[1] * b11 - a[3] * b09) * det; r[2] = (a[13] * b05 - a[14] * b04 + a[15] * b03) * det; r[3] = (a[10] * b04 - a[9] * b05 - a[11] * b03) * det;
      r[4] = (a[6] * b08 - a[4] * b11 - a[7] * b07) * det; r[5] = (a[0] * b11 - a[2] * b08 + a[3] * b07) * det; r[6] = (a[14] * b02 - a[12] * b05 - a[15] * b01) * det; r[7] = (a[8] * b05 - a[10] * b02 + a[11] * b01) * det;
      r[8] = (a[4] * b10 - a[5] * b08 + a[7] * b06) * det; r[9] = (a[1] * b08 - a[0] * b10 - a[3] * b06) * det; r[10] = (a[12] * b04 - a[13] * b02 + a[15] * b00) * det; r[11] = (a[9] * b02 - a[8] * b04 - a[11] * b00) * det;
      r[12] = (a[5] * b07 - a[4] * b09 - a[6] * b06) * det; r[13] = (a[0] * b09 - a[1] * b07 + a[2] * b06) * det; r[14] = (a[13] * b01 - a[12] * b03 - a[14] * b00) * det; r[15] = (a[8] * b03 - a[9] * b01 + a[10] * b00) * det;
      return r;
    },
  };
})();
