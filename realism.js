// Earth: single Rayleigh scattering (thickness exaggerated to be visible). Sun corona: artistic.
export function createRealism(T, { scene, P, sun, moon }) {
  const R = P.Earth.rad, A = R * 1.06;
  P.Earth.m.add(new T.Mesh(new T.SphereGeometry(A, 96, 64), new T.ShaderMaterial({
    uniforms: { R: { value: R }, A: { value: A } }, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    vertexShader: 'varying vec3 w,c;void main(){w=(modelMatrix*vec4(position,1.)).xyz;c=modelMatrix[3].xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}',
    fragmentShader: `uniform float R,A;varying vec3 w,c;
vec2 hit(vec3 o,vec3 d,float r){float b=dot(o,d),q=b*b-dot(o,o)+r*r;return q<0.?vec2(1e5,-1e5):vec2(-b-sqrt(q),-b+sqrt(q));}
void main(){
 vec3 o=cameraPosition-c,d=normalize(w-cameraPosition),s=normalize(-c);
 float H=(A-R)*.25;vec3 beta=vec3(.045,.11,.27)/H;
 vec2 a=hit(o,d,A),g=hit(o,d,R);float t0=max(a.x,0.),t1=a.y;if(g.x>0.&&g.x<t1)t1=g.x;
 float ds=(t1-t0)/16.,view=0.;vec3 sum=vec3(0);
 for(int i=0;i<16;i++){
  vec3 p=o+d*(t0+ds*(float(i)+.5));float rho=exp(-max(length(p)-R,0.)/H)*ds;view+=rho;
  vec2 b=hit(p,s,R);if(b.x>0.&&b.y>0.)continue;
  float l=hit(p,s,A).y/6.,sunDepth=0.;
  for(int j=0;j<6;j++)sunDepth+=exp(-max(length(p+s*l*(float(j)+.5))-R,0.)/H)*l;
  sum+=rho*exp(-beta*(view+sunDepth));
 }
 float mu=dot(d,s);gl_FragColor=vec4(sum*beta*14.*.0597*(1.+mu*mu),1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}` })));

  const time = { value: 0 };
  const corona = new T.Mesh(new T.PlaneGeometry(22, 22), new T.ShaderMaterial({
    uniforms: { time }, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    vertexShader: 'varying vec2 p;void main(){p=position.xy;gl_Position=projectionMatrix*(modelViewMatrix*vec4(0,0,0,1)+vec4(position.xy,0,0));}',
    fragmentShader: `uniform float time;varying vec2 p;
void main(){float r=length(p)/4.4;if(r<1.)discard;float a=atan(p.y,p.x);
 float s=.65+.2*sin(a*7.+sin(a*3.+time*.1)*2.)+.15*sin(a*17.-r*3.+time*.25);
 float f=pow(1./r,4.5)*s*smoothstep(2.5,1.8,r);
 gl_FragColor=vec4(vec3(1.,.55,.22)*f,1.);
 #include <colorspace_fragment>
}` }));
  corona.frustumCulled = false; scene.add(corona);

  // optional maps: listed in assets/space/hd/extra.json, used when you add the files
  const loader = new T.TextureLoader(), get = (f, use) => loader.load('assets/space/hd/' + f, use, undefined, () => console.warn('Missing', f));
  fetch('assets/space/hd/extra.json').then(r => r.json()).then(x => {
    const bump = (mat, f) => f && get(f, t => { mat.bumpMap = t; mat.bumpScale = 1.5; mat.needsUpdate = true; });
    bump(moon.material, x.moon_height); bump(P.Mars.globe.material, x.mars_height); bump(P.Mercury.globe.material, x.mercury_height);
    for (const o of scene.children) { const f = x[o.userData.moon]; if (f) get(f, t => { t.colorSpace = T.SRGBColorSpace; o.material = new T.MeshStandardMaterial({ map: t }); }); }
  }).catch(e => console.warn('extra.json', e));
  return dt => { time.value += dt; };
}
