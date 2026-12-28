// All GLSL for the explorer.
export const NOISE = `
float hash(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float noise(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
 return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
            mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){float v=0.,a=.5;for(int i=0;i<4;i++){v+=a*noise(p);p*=2.13;a*=.5;}return v;}`;

export const BODY_VERT = `
varying vec2 vUv;varying vec3 vW,vN,vO,vT,vB;
void main(){
 vUv=uv;vO=normalize(position);
 vec3 east=cross(vec3(0.,1.,0.),vO);east=length(east)<1e-4?vec3(0.,0.,-1.):normalize(east);
 mat3 m=mat3(modelMatrix);
 vN=normalize(m*(normal));vT=normalize(m*east);vB=normalize(cross(vN,vT));
 vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;
 gl_Position=projectionMatrix*viewMatrix*w;}`;

export const BODY_FRAG = `
uniform sampler2D map;uniform vec3 sunPos,center,pole;uniform float fill,limb,lunar,opacity;
uniform vec4 occ[4];
#ifdef NORMALS
uniform sampler2D normalMap;uniform float bump;
#endif
#ifdef EARTH
uniform sampler2D nightMap,waterMap,cloudMap;uniform float cloudShift;
#endif
#ifdef CLOUDS
uniform float cloudShift;
#endif
#ifdef RINGED
uniform sampler2D ringMap;uniform float ringIn,ringOut;
#endif
uniform vec3 cutA,cutB;uniform float cut;
varying vec2 vUv;varying vec3 vW,vN,vO,vT,vB;
void main(){
 if(cut>.5&&dot(vO,cutA)>0.&&dot(vO,cutB)>0.)discard;
 vec3 N=normalize(vN),L=normalize(sunPos-vW),V=normalize(cameraPosition-vW);
 vec3 n=N;
 #ifdef NORMALS
 vec3 t=texture2D(normalMap,vUv).xyz*2.-1.;t.xy*=bump;
 n=normalize(normalize(vT)*t.x+normalize(vB)*t.y+N*t.z);
 #endif
 float geo=dot(N,L),mu0=max(dot(n,L),0.),mu=max(dot(N,V),.02);
 // airless surfaces: Lommel–Seeliger blend; cloud decks: limb darkening
 float lit=mix(mu0,min(2.*mu0/(mu0+mu+.001),1.1)*smoothstep(0.,.35,mu0)*.85,lunar);
 lit*=mix(1.,pow(mu,.35),limb);
 lit*=smoothstep(-.06,.12,geo);
 float shadow=1.;
 for(int i=0;i<4;i++){ if(occ[i].w<=0.)continue;
  vec3 d=occ[i].xyz-vW;float s=dot(d,L);if(s<=0.)continue;
  float miss=length(d-L*s);shadow*=mix(.08,1.,smoothstep(occ[i].w*.85,occ[i].w*1.15,miss));}
 #ifdef RINGED
 float denom=dot(L,pole);
 if(abs(denom)>1e-4){float s=dot(center-vW,pole)/denom;
  if(s>0.){float r=length(vW+L*s-center);float u=(r-ringIn)/(ringOut-ringIn);
   if(u>0.&&u<1.)shadow*=1.-.88*texture2D(ringMap,vec2(u,.5)).a;}}
 #endif
 #ifdef CLOUDS
 float c=texture2D(map,vUv+vec2(cloudShift,0.)).r;
 gl_FragColor=vec4(vec3(.9)*(lit*shadow*.98+fill*.5+.004),smoothstep(.04,.95,c)*.95*opacity);
 #else
 vec3 base=texture2D(map,vUv).rgb;
 vec3 col=base*(lit*shadow*1.0+fill*.45+.006);
 #ifdef EARTH
 vec3 sunUv=vec3(dot(L,normalize(vT)),dot(L,normalize(vB)),0.);
 float cs=texture2D(cloudMap,vUv+vec2(cloudShift,0.)-sunUv.xy*.0016).r;
 col*=1.-.45*cs*smoothstep(0.,.3,geo);
 float water=texture2D(waterMap,vUv).r;
 vec3 H=normalize(L+V);
 float nh=max(dot(N,H),0.);
 col+=vec3(1.,.93,.82)*(pow(nh,220.)*.75+pow(nh,30.)*.07)*water*(1.-cs)*smoothstep(0.,.2,geo)*shadow;
 vec3 night=texture2D(nightMap,vUv).rgb;
 night=max(night-vec3(.018,.02,.045),0.);
 col+=night*1.5*(1.-smoothstep(-.18,.06,geo))*(1.-cs*.7);
 // reddened sunlight along the terminator
 col*=mix(vec3(1.),vec3(1.,.74,.55),(1.-smoothstep(0.,.28,geo))*step(0.,geo));
 #endif
 gl_FragColor=vec4(col,opacity);
 #endif
 #include <colorspace_fragment>
}`;

// Single-scattering atmosphere, ray-marched through a shell around the planet.
export const AIR_VERT = `varying vec3 vW;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`;
export const AIR_FRAG = `
uniform vec3 sunPos,center,beta,mie;uniform float R,Rt,H,strength;varying vec3 vW;
vec2 sphere(vec3 o,vec3 d,float r){float b=dot(o,d),c=dot(o,o)-r*r,h=b*b-c;if(h<0.)return vec2(1.,-1.);h=sqrt(h);return vec2(-b-h,-b+h);}
void main(){
 // work in planet radii to keep the numbers well-conditioned
 vec3 o=(cameraPosition-center)/R,d=normalize(vW-cameraPosition),L=normalize(sunPos-center);
 float rt=Rt/R;vec2 a=sphere(o,d,rt);if(a.y<0.)discard;
 vec3 p0=o+d*max(a.x,0.);vec2 g=sphere(p0,d,1.);
 float far=a.y-max(a.x,0.);if(g.x>0.&&g.y>g.x)far=min(far,g.x);
 float h=H/R,ds=far/float(STEPS),depth=0.;vec3 sum=vec3(0.);
 for(int i=0;i<STEPS;i++){vec3 p=p0+d*(ds*(float(i)+.5));float alt=max(length(p)-1.,0.);
  float dens=exp(-alt/h)*ds/h;depth+=dens;
  float mu=dot(normalize(p),L);float day=smoothstep(-.22,.22,mu);
  vec3 sunset=exp(-beta*max(.25-mu,0.)*9.);
  sum+=dens*day*sunset*exp(-beta*depth*.35);}
 float c=dot(d,L);
 float rayleigh=.75*(1.+c*c),fwd=pow(max(c,0.),12.)*2.;
 // optical depth is ~40 times longer at the limb than straight down, so keep the zenith faint
 vec3 col=sum*(beta*rayleigh+mie*(1.+fwd))*strength*.055;
 col=vec3(1.)-exp(-col);
 gl_FragColor=vec4(col,1.);
 #include <colorspace_fragment>
}`;

export const RING_VERT = `varying vec3 vW;varying float vR;void main(){vR=length(position.xy);vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`;
export const RING_FRAG = `
uniform sampler2D map;uniform vec3 sunPos,center,pole,tint;uniform float inner,outer,R,fill,gain;varying vec3 vW;varying float vR;
${NOISE}
void main(){
 float u=(vR-inner)/(outer-inner);if(u<0.||u>1.)discard;
 vec4 t=texture2D(map,vec2(u,.5));
 // fine radial structure below the resolution of the source map (visual detail only)
 float grain=.86+.28*noise(vec3(u*2600.,0.,0.));
 float a=min(t.a*grain*gain,1.);if(a<.004)discard;
 vec3 L=normalize(sunPos-vW),V=normalize(cameraPosition-vW);
 vec3 o=vW-center;float b=dot(o,L),c=dot(o,o)-R*R;
 float shadow=(b<0.&&b*b-c>0.)?smoothstep(0.,R*R*.04,c-b*b+R*R*.04)*.04:1.;
 if(b<0.&&b*b-c>0.)shadow=.05;
 float sameSide=step(0.,dot(L,pole)*dot(V,pole));
 float diff=abs(dot(L,pole));
 float light=mix(.18+.55*(1.-t.a),.45+.75*sqrt(diff),sameSide);
 light+=pow(max(dot(-V,L),0.),18.)*(1.-t.a)*1.2;
 gl_FragColor=vec4(t.rgb*tint*(light*shadow+fill*.3),a);
 #include <colorspace_fragment>
}`;

export const SUN_VERT = `varying vec3 vO,vN,vW;void main(){vO=normalize(position);vN=normalize(mat3(modelMatrix)*normal);vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`;
export const SUN_FRAG = `
uniform float time,euv,cut,flare;uniform vec3 flareDir,cutA,cutB,spots[6];
varying vec3 vO,vN,vW;
${NOISE}
// cellular pattern: bright cell centres, dark lanes (granulation)
float cells(vec3 p){vec3 i=floor(p),f=fract(p);float a=8.,b=8.;
 for(int z=-1;z<=1;z++)for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
  vec3 g=vec3(x,y,z),c=i+g;
  vec3 o=vec3(hash(c),hash(c+17.3),hash(c+41.7));o=.5+.38*sin(time*.35+6.2831*o);
  vec3 r=g+o-f;float d=dot(r,r);if(d<a){b=a;a=d;}else if(d<b)b=d;}
 return sqrt(b)-sqrt(a);}
void main(){
 if(cut>.5&&dot(vO,cutA)>0.&&dot(vO,cutB)>0.)discard;
 vec3 V=normalize(cameraPosition-vW);float mu=clamp(dot(normalize(vN),V),0.,1.);
 vec3 p=vO;
 vec3 warp=vec3(noise(p*9.+time*.05),noise(p*9.+31.),noise(p*9.+67.))-.5;
 float px=length(fwidth(p))*70.;
 float g=px<1.2?cells(p*70.+warp*2.2):.45;g=mix(g,.45,smoothstep(.45,1.2,px));
 float super_=fbm(p*11.+warp+vec3(0,time*.02,0));
 float heat=.78+.34*smoothstep(0.,.75,g)+(super_-.47)*.32+(noise(p*190.+time*.3)-.5)*.1*(1.-smoothstep(.2,.8,px));
 // sunspots: umbra and penumbra
 float umbra=1.,fac=0.;
 for(int i=0;i<6;i++){vec3 s=spots[i];float r=length(s),d=distance(vO,s/r)+(fbm(vO*60.)-.5)*r*.55;
  umbra*=mix(.22,1.,smoothstep(r*.38,r*.55,d));
  float pen=smoothstep(r,r*.75,d);
  umbra*=1.-pen*(.34+.18*noise(vO*260.))*smoothstep(r*.4,r*.6,d);
  fac+=exp(-pow((d-r*1.7)/(r*.8),2.))*smoothstep(.45,.75,fbm(vO*55.+time*.05));}
 // limb darkening (linear law, coefficient .6 at visible wavelengths)
 float limbD=1.-.62*(1.-mu);
 vec3 deep=vec3(.93,.34,.03),mid=vec3(1.,.66,.2),hot=vec3(1.,.93,.66);
 vec3 col=mix(deep,mid,smoothstep(.45,.95,heat*limbD));col=mix(col,hot,smoothstep(.9,1.28,heat*limbD));
 col*=limbD*(.35+.65*umbra)*(umbra*.5+.5);
 col+=vec3(1.,.85,.55)*fac*(1.-mu)*.45;
 if(euv>.5){ // false-colour extreme-ultraviolet style, as used by solar observatories
  float act=0.;for(int i=0;i<6;i++){float r=length(spots[i]);act+=exp(-pow(distance(vO,spots[i]/r)/(r*2.6),2.));}
  float web=pow(1.-abs(fbm(p*14.+warp*3.+time*.04)*2.-1.),5.);
  float hole=smoothstep(.62,.86,abs(vO.y))*.7;
  float e=(.12+web*.55+fbm(p*40.+time*.08)*.25+act*(.5+web*1.6))*(1.-hole)*(1.+.7*pow(1.-mu,2.));
  col=vec3(1.,.55,.08)*e*1.1+vec3(1.,.95,.8)*pow(e,3.)*.35;}
 // flare ribbons: two bright, twisting strands around the active region
 if(flare>0.){float d=distance(vO,flareDir);
  float ribbon=pow(1.-abs(fbm(vO*34.+time*.6)*2.-1.),6.);
  col+=vec3(1.,.95,.82)*flare*(exp(-d*d*260.)*1.5+ribbon*exp(-d*d*60.)*1.8);}
 gl_FragColor=vec4(col,1.);
 #include <colorspace_fragment>
}`;

export const CORONA_VERT = `uniform float size;varying vec2 q;void main(){q=position.xy;vec4 c=modelViewMatrix*vec4(0.,0.,0.,1.);c.xy+=position.xy*size;gl_Position=projectionMatrix*c;}`;
export const CORONA_FRAG = `
uniform float time,size,R,power;varying vec2 q;
${NOISE}
void main(){
 float r=length(q)*size/R;if(r<.985||length(q)>1.)discard;
 float ang=atan(q.y,q.x);vec3 d=vec3(cos(ang),sin(ang),0.);
 float streams=fbm(d*3.2+vec3(0,0,time*.015))*.7+fbm(d*11.+vec3(0,0,r*.5-time*.05))*.3;
 float glow=pow(1./r,5.)*.55+pow(1./r,2.6)*smoothstep(.38,.75,streams)*.42;
 float edge=exp(-pow((r-1.006)/.012,2.))*.5;
 vec3 col=mix(vec3(1.,.62,.3),vec3(.92,.9,.88),smoothstep(1.,2.2,r))*glow+vec3(1.,.36,.12)*edge;
 col*=1.-smoothstep(.7,1.,length(q));
 gl_FragColor=vec4(col*power,1.);
 #include <colorspace_fragment>
}`;

export const PLASMA_VERT = `varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
export const PLASMA_FRAG = `
uniform float time,seed,strength;uniform vec3 tint;varying vec2 vUv;
${NOISE}
void main(){
 float flow=fbm(vec3(vUv.x*14.-time*(.5+seed*.4),vUv.y*3.,seed*9.));
 float ends=smoothstep(0.,.04,vUv.x)*smoothstep(1.,.96,vUv.x);
 float feet=.55+.45*pow(abs(vUv.x*2.-1.),2.);
 float a=smoothstep(.34,.78,flow)*ends*feet*strength;
 gl_FragColor=vec4(mix(tint,vec3(1.,.86,.6),smoothstep(.62,.85,flow))*a,1.);
 #include <colorspace_fragment>
}`;

// Keplerian belt particles computed on the GPU.
export const BELT_VERT = `
attribute vec4 orb;attribute vec3 orb2;uniform float days,linear,unit,pix,size;varying float vShade;
void main(){
 float a=orb.x,e=orb.y,inc=orb.z,node=orb.w,peri=orb2.x;
 float M=orb2.y+days*orb2.z;float E=M+e*sin(M);
 for(int i=0;i<4;i++)E-=(E-e*sin(E)-M)/(1.-e*cos(E));
 float x=a*(cos(E)-e),y=a*sqrt(1.-e*e)*sin(E);
 float cw=cos(peri),sw=sin(peri),cn=cos(node),sn=sin(node),ci=cos(inc),si=sin(inc);
 vec3 p=vec3((cw*cn-sw*sn*ci)*x+(-sw*cn-cw*sn*ci)*y, sw*si*x+cw*si*y, -((cw*sn+sw*cn*ci)*x+(-sw*sn+cw*cn*ci)*y));
 float r=length(p);p=p/r*mix(22.*pow(r,.55),r*unit,linear);
 vec4 mv=modelViewMatrix*vec4(p,1.);
 vShade=fract(orb2.y*7.31);
 gl_PointSize=clamp(size*(.4+vShade*vShade*1.6)*pix*60./-mv.z,1.,3.5*pix);
 gl_Position=projectionMatrix*mv;}`;
export const BELT_FRAG = `
uniform vec3 color;uniform float opacity;varying float vShade;
void main(){vec2 c=gl_PointCoord-.5;float d=dot(c,c);if(d>.25)discard;
 gl_FragColor=vec4(color*(.55+.55*vShade),opacity*smoothstep(.25,.12,d));
 #include <colorspace_fragment>
}`;

// internal-structure cross-section faces
export const CUT_VERT = `varying vec2 q;void main(){q=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
export const CUT_FRAG = `
uniform vec3 colors[5];uniform float radii[5],kind[5],photo[5];uniform int count;uniform float hi,time,ready;varying vec2 q;
uniform sampler2D tCrust,tMantle,tOuter,tInner;
${NOISE}
// distance to the nearest of a jittered grid of points: crystals and grains
float cells(vec2 p){vec2 i=floor(p),f=fract(p);float a=8.,b=8.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 o=vec2(x,y);
 vec2 h=vec2(noise(vec3(i+o,1.7)*7.3),noise(vec3(i+o,4.1)*5.9));float d=length(o+h-f);if(d<a){b=a;a=d;}else if(d<b)b=d;}return b-a;}
void main(){
 float wob=(fbm(vec3(q*16.,3.))-.5)*.016;
 float r=length(q);if(r>1.)discard;
 int layer=0;for(int i=1;i<5;i++){if(i<count&&r+(radii[i]<.97?wob:0.)<=radii[i])layer=i;}
 vec3 col=colors[0];float k=0.,top=1.,bot=0.;
 for(int i=0;i<5;i++){if(i==layer){col=colors[i];k=kind[i];top=radii[i];bot=i<4&&i+1<count?radii[i+1]:0.;}}
 float depth=clamp((top-r)/max(top-bot,.001),0.,1.),ang=atan(q.y,q.x);
 vec2 pol=vec2(ang*6.,r*30.);vec3 glow=vec3(0.);
 if(k<.5){ // rock or ice crust: strata and fractured grains
  float strata=fbm(vec3(ang*3.,r*190.,2.)),grain=fbm(vec3(q*95.,5.)),crack=1.-smoothstep(0.,.07,cells(q*42.));
  col*=.62+.55*strata+.3*(grain-.5);col*=1.-.35*crack;
 }else if(k<1.5){ // solid but slowly flowing mantle: convection plumes
  float w=fbm(vec3(q*5.,time*.025));float plume=fbm(vec3(ang*7.+w*3.,r*5.-time*.06+w*2.,7.));
  col*=.55+.85*plume;col+=vec3(.55,.2,.03)*pow(max(plume-.45,0.)*2.,2.)*(.4+depth);
  col*=1.-.18*(1.-smoothstep(0.,.1,cells(q*19.+w)));col*=.85+.3*depth;
 }else if(k<2.5){ // liquid: moving swirls
  float a=ang+time*.09*(.4+depth);vec2 s=vec2(cos(a),sin(a))*r;
  float w=fbm(vec3(s*9.,time*.12)),f=fbm(vec3(s*14.+w*4.,time*.08));float vein=pow(1.-abs(f*2.-1.),4.);
  col*=.6+.6*w;glow=col*vein*.9+vec3(1.,.65,.2)*vein*.18;
 }else if(k<3.5){ // solid metal or rock core: crystals, hottest at the centre
  float c=cells(q*30.);col*=.75+.35*fbm(vec3(q*55.,9.))+.3*c;glow=vec3(1.,.85,.55)*pow(1.-r/max(top,.001),1.5)*.7;
 }else if(k<4.5){ // gas envelope: soft bands
  float b=fbm(vec3(r*26.,ang*1.5+time*.02,1.));col*=.7+.5*b+.15*depth;
 }else{ // fusion core or radiative zone
  float f=fbm(vec3(q*11.-normalize(q+.0001)*time*.12,time*.15));col*=.8+.5*f;glow=col*(1.-depth*.3)*.25*smoothstep(.5,0.,r);
 }
 // photographic surface for rocky worlds, with relief taken from the picture's own brightness
 float ph=-1.;for(int i=0;i<5;i++){if(i==layer)ph=photo[i];}
 if(ph>-.5&&ready>.5){
  vec3 t,tx,ty;vec2 uv,e=vec2(.004,0.);glow=vec3(0.);
  if(ph<.5){ uv=vec2(ang*1.9,(r-bot)/max(top-bot,.02)*.42+.1);
   t=texture2D(tCrust,uv).rgb;tx=texture2D(tCrust,uv+e.xy).rgb;ty=texture2D(tCrust,uv+e.yx).rgb;col=t*1.25;
  }else if(ph<1.5){ float w=fbm(vec3(q*4.,time*.04));uv=q*.52+.5+vec2(w,fbm(vec3(q*4.+7.,time*.04)))*.035;
   t=texture2D(tMantle,uv).rgb;tx=texture2D(tMantle,uv+e.xy).rgb;ty=texture2D(tMantle,uv+e.yx).rgb;
   col=t*mix(vec3(.95,.92,.85),vec3(1.05,.62,.4),depth*.75);glow=t*smoothstep(.12,.5,t.r-t.b)*(.35+.9*depth)*(.8+.4*fbm(vec3(q*6.,time*.3)));
  }else if(ph<2.5){ float a=time*.05+(1.-r)*1.4+.25*fbm(vec3(q*5.,time*.1));mat2 m=mat2(cos(a),sin(a),-sin(a),cos(a));uv=m*q*.72+.5;
   t=texture2D(tOuter,uv).rgb;tx=texture2D(tOuter,uv+e.xy).rgb;ty=texture2D(tOuter,uv+e.yx).rgb;col=t*.9;glow=t*t*.55;
  }else{ uv=q/max(top,.05)*.62+.5;
   t=texture2D(tInner,uv).rgb;tx=texture2D(tInner,uv+e.xy).rgb;ty=texture2D(tInner,uv+e.yx).rgb;
   col=t*1.05;glow=t*t*.45+vec3(1.,.82,.45)*pow(1.-r/max(top,.001),1.6)*.55;
  }
  vec3 g=vec3(.3,.6,.1);float h=dot(t,g),relief=(h-dot(tx,g))*.7+(h-dot(ty,g))*-.9;
  col*=clamp(1.+relief*3.2,.55,1.6);
 }
 // each layer is a ledge: shade just inside its upper edge
 col*=1.-.38*(1.-smoothstep(0.,.07,depth))*step(.5,float(layer));
 col+=glow;
 float line=0.;for(int i=1;i<5;i++){if(i<count)line=max(line,1.-smoothstep(0.,.004,abs(r+(radii[i]<.97?wob:0.)-radii[i])));}
 col=mix(col,col*1.9+.08,line*.6);
 col*=.72+.28*smoothstep(0.,.22,abs(q.x)); // shadow in the corner of the cut
 col+=vec3(.12)*smoothstep(.985,1.,r);
 col*=hi<0.||int(hi)==layer?1.:.25;
 gl_FragColor=vec4(col,1.);
 #include <colorspace_fragment>
}`;
