// Lighting effects. Atmospheres, clouds and Sun granulation are artistic approximations.
const AIR = { Venus: 0xffd9a0, Mars: 0xd98a66, Jupiter: 0xd8c3a5, Saturn: 0xe6d3a3, Uranus: 0x9fe8ee, Neptune: 0x5b7cff };
export function createVisuals(T, { renderer, scene, sun, P, moon }) {
  for (const name in AIR) {
    const air = new T.Mesh(new T.SphereGeometry(P[name].rad * 1.045, 64, 48), new T.ShaderMaterial({
      uniforms: { tint: { value: new T.Color(AIR[name]) } }, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
      vertexShader: 'varying vec3 n,w;void main(){w=(modelMatrix*vec4(position,1.)).xyz;n=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}',
      fragmentShader: 'uniform vec3 tint;varying vec3 n,w;void main(){float rim=pow(1.-abs(dot(normalize(cameraPosition-w),n)),3.);float day=smoothstep(-.25,.5,dot(n,normalize(-w)));gl_FragColor=vec4(tint,rim*day*.8);\n#include <colorspace_fragment>\n}'
    }));
    P[name].m.add(air);
  }
  const map = new T.TextureLoader().load('assets/skins/clouds.webp');
  const clouds = new T.Mesh(new T.SphereGeometry(P.Earth.rad * 1.012, 64, 48), new T.MeshStandardMaterial({ alphaMap: map, transparent: true, depthWrite: false, opacity: .85 }));
  P.Earth.m.add(clouds);

  // real shadow maps: Saturn and its rings shade each other, Moon and Earth can eclipse
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap;
  const light = scene.children.find(o => o.isPointLight);
  light.castShadow = true; light.shadow.mapSize.set(2048, 2048); light.shadow.camera.near = 5; light.shadow.camera.far = 60; light.shadow.bias = -.001;
  for (const m of [P.Saturn.globe, P.Earth.globe, moon]) m.castShadow = m.receiveShadow = true;
  const ring = P.Saturn.m.children[1], ringMap = ring.material.map;
  ring.material = new T.MeshStandardMaterial({ map: ringMap, emissive: 0x333333, emissiveMap: ringMap, side: T.DoubleSide, transparent: true, alphaTest: .05, depthWrite: false });
  ring.material.isRing = true;
  ring.castShadow = ring.receiveShadow = true;

  // moving granulation and limb darkening on the Sun
  const time = { value: 0 };
  sun.material.onBeforeCompile = s => {
    s.uniforms.time = time;
    s.vertexShader = 'varying vec3 op,vn,vv;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nop=position;vn=normalize(normalMatrix*normal);vv=-mvPosition.xyz;');
    s.fragmentShader = `uniform float time;varying vec3 op,vn,vv;
float h(vec3 p){return fract(sin(dot(p,vec3(12.99,78.23,37.72)))*43758.55);}
float noise(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}
` + s.fragmentShader.replace('#include <opaque_fragment>', 'outgoingLight*=(.6+.55*noise(op*7.+time*.35)+.25*noise(op*19.-time*.6))*(.45+.55*max(dot(normalize(vn),normalize(vv)),0.));\n#include <opaque_fragment>');
  };
  sun.material.needsUpdate = true;
  // supplied Earth maps: daytime surface, and city lights on the night side only
  const loader = new T.TextureLoader(), earth = P.Earth.globe.material;
  const map2 = file => { const t = loader.load('assets/space/hd/' + file, undefined, undefined, () => console.warn('Missing', file)); t.colorSpace = T.SRGBColorSpace; t.anisotropy = renderer.capabilities.getMaxAnisotropy(); return t; };
  loader.load('assets/space/hd/earth_day.jpg', t => { t.colorSpace = T.SRGBColorSpace; earth.map = t; earth.needsUpdate = true; });
  earth.emissive.set(0xffffff); earth.emissiveMap = map2('earth_night.jpg');
  earth.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= smoothstep(.15,-.2,dot(normal,normalize(viewMatrix[3].xyz+vViewPosition)));'); };
  earth.needsUpdate = true;
  return dt => { time.value += dt; clouds.rotation.y += dt * .02; };
}
