// Aurora ovals around both geomagnetic poles (about 100-300 km up; height exaggerated to stay visible).
// A CME on the Sun brightens them and pushes them toward the equator; the 1-3 day trip is compressed to 6 s.
export function addAurora(T, parent) {
  const u = { time: { value: 0 }, storm: { value: 0 } };
  const m = new T.Mesh(new T.SphereGeometry(1.025, 128, 96), new T.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide,
    vertexShader: 'varying vec3 n;void main(){n=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform float time,storm;varying vec3 n;void main(){
      vec3 axis=normalize(vec3(.05,.985,-.16));float d=dot(n,axis),lat=asin(clamp(abs(d),0.,1.)),lon=atan(n.z,n.x);
      float c=1.17-storm*.18+.025*sin(lon*3.+time*.2),x=(lat-c)/(.045+storm*.04);
      float curtain=.55+.45*sin(lon*70.+sin(lon*11.+time)*4.)*sin(lon*23.-time*1.7);
      float a=exp(-x*x)*curtain*(.45+storm*.8);
      vec3 col=mix(vec3(.15,1.,.45),vec3(1.,.15,.25),smoothstep(.2,1.6,-x));
      gl_FragColor=vec4(col,a);}` }));
  let hit = -1e9;
  addEventListener('solar-cme', () => { hit = performance.now() + 6000; });
  m.onBeforeRender = () => { const now = performance.now(), s = (now - hit) / 1000; u.time.value = now / 1000; u.storm.value = s < 0 ? 0 : Math.min(1, s / 2) * Math.exp(-s / 25); };
  parent.add(m);
}
