// Asteroid impact film. Artistic visualisation, slowed down and with sizes enlarged: a hypothetical planet-sized body
// breaks the planet (an ordinary asteroid could not). Ejecta follow inverse-square gravity (air drag is ignored).
export function createImpact(T, { scene, cam, earth, glowMap, rockMap, wrap, onStart, onEnd, hd }) {
  const V = (...a) => new T.Vector3(...a), R = earth.rad, G = new T.Group(); earth.m.add(G); G.visible = false;
  const clamp = x => Math.min(1, Math.max(0, x)), ease = x => { x = clamp(x); return x * x * (3 - 2 * x); };
  const hit = V(-.55, .35, .76).normalize(), side = V(0, 1, 0).cross(hit).normalize(), up = hit.clone().cross(side);
  const HIT = 7, BREAK = 13, END = 27;
  // Breaking a planet needs a planet-sized body at extreme speed, so that is what this scenario uses.
  const ball = new T.SphereGeometry(R, 220, 150), bp = ball.attributes.position;
  for (let i = 0, q = V(); i < bp.count; i++) { q.fromBufferAttribute(bp, i).normalize();
    const a = q.angleTo(hit) * (1 + .09 * Math.sin(q.x * 13 + 2 * Math.sin(q.y * 9)) * Math.sin(q.z * 11)), r = .3;
    const h = a < r ? -.17 * (1 - (a / r) ** 2) + .035 * (a / r) ** 6 : .035 * Math.exp(-(((a - r) / .07) ** 2));
    q.multiplyScalar(R * (1 + h)); bp.setXYZ(i, q.x, q.y, q.z); }
  ball.computeVertexNormals();
  const shell = ball.toNonIndexed(), sp = shell.attributes.position, su = shell.attributes.uv, sn = shell.attributes.normal;
  const seeds = Array.from({ length: 36 }, () => V(Math.random() - .5, Math.random() - .5, Math.random() - .5).normalize());
  const parts = seeds.map(() => ({ p: [], u: [], n: [] })), mid = V(), w = V();
  for (let i = 0; i < sp.count; i += 3) {
    mid.set(0, 0, 0); for (let k = 0; k < 3; k++) mid.add(w.fromBufferAttribute(sp, i + k));
    mid.normalize();
    const n = (a, f) => Math.sin(a.y * f + 3 * Math.sin(a.z * f * .7)) + .5 * Math.sin(a.z * f * 2.3 + 2 * Math.sin(a.x * f * 1.9));
    w.set(n(mid, 5), n(V(mid.z, mid.x, mid.y), 6), n(V(mid.y, mid.z, mid.x), 7)).multiplyScalar(.11); mid.add(w).normalize();
    let best = 0, top = -9; seeds.forEach((q, k) => { const v = q.dot(mid) + (k < 5 ? .1 : (k % 7) * .006); if (v > top) { top = v; best = k; } });
    for (let k = i; k < i + 3; k++) { parts[best].p.push(sp.getX(k), sp.getY(k), sp.getZ(k)); parts[best].u.push(su.getX(k), su.getY(k)); parts[best].n.push(sn.getX(k), sn.getY(k), sn.getZ(k)); }
  }
  const world = new T.Group(); G.add(world); world.visible = false;
  const mantle = new T.ShaderMaterial({ side: T.DoubleSide,
    vertexShader: 'attribute vec3 home;varying vec3 p,w;void main(){p=home;vec4 q=modelMatrix*vec4(position,1.);w=q.xyz;gl_Position=projectionMatrix*viewMatrix*q;}',
    fragmentShader: `varying vec3 p,w;
      float h(vec3 a){return fract(sin(dot(a,vec3(127.1,311.7,74.7)))*43758.5453);}
      float nz(vec3 a){vec3 i=floor(a),f=fract(a);f=f*f*(3.-2.*f);return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+1.),f.x),f.y),f.z);}
      void main(){float g=nz(p*38.)*.5+nz(p*95.)*.3+nz(p*240.)*.2,r=length(p)/${R.toFixed(3)};
        vec3 N=normalize(cross(dFdx(w),dFdy(w))+(vec3(nz(p*120.),nz(p*120.+7.),nz(p*120.+19.))-.5)*.0000001);
        float lit=.12+.9*abs(dot(N,normalize(-w)));
        vec3 c=mix(vec3(.11,.1,.055),vec3(.2,.17,.14),smoothstep(.975,.99,r))*(.45+1.2*g)*lit;
        float vein=pow(1.-abs(nz(p*26.+nz(p*60.))*2.-1.),10.)*smoothstep(.99,.84,r);
        gl_FragColor=vec4(c+vec3(1.,.32,.04)*(vein+smoothstep(.9,.8,r)*.25*g),1.);}` });
  world.add(new T.Mesh(new T.SphereGeometry(R * .192, 64, 48), new T.MeshBasicMaterial({ color: 0xfff1c9 }))); // solid inner core
  const core = new T.Mesh(new T.SphereGeometry(R * .546, 96, 64), new T.ShaderMaterial({ transparent: true, depthWrite: false, // liquid outer core: 0.546 of Earth's radius
    vertexShader: 'varying vec3 p,n,v;void main(){p=position*30.;vec4 m=modelViewMatrix*vec4(position,1.);n=normalMatrix*normal;v=-m.xyz;gl_Position=projectionMatrix*m;}',
    fragmentShader: 'varying vec3 p,n,v;void main(){float f=sin(p.x+2.*sin(p.y*.8))*sin(p.z+2.*sin(p.x*1.3))+.5*sin(p.y*2.7+3.*sin(p.z*2.1));float mu=clamp(dot(normalize(n),normalize(v)),0.,1.);vec3 c=mix(vec3(.75,.22,.02),vec3(1.,.72,.32),smoothstep(-.8,1.1,f));gl_FragColor=vec4(c*(.45+.55*mu),mix(.95,.5,mu*mu));}' })); world.add(core);
  const chunks = parts.map((d, i) => {
    const P = d.p, edges = new Map(), key = a => `${P[a].toFixed(4)},${P[a + 1].toFixed(4)},${P[a + 2].toFixed(4)}`;
    for (let t = 0; t < P.length; t += 9) for (let k = 0; k < 3; k++) { const a = t + k * 3, b = t + (k + 1) % 3 * 3, id = [key(a), key(b)].sort().join('|');
      edges.has(id) ? edges.delete(id) : edges.set(id, [a, b]); }
    const deep = [], uv = [], put = (a, f) => { deep.push(P[a] * f, P[a + 1] * f, P[a + 2] * f); uv.push(su.getX(0) + P[a] * 4, P[a + 1] * 4 + P[a + 2] * 3); };
    const low = .8 + Math.random() * .08;
    for (const [a, b] of edges.values()) { put(a, 1); put(b, 1); put(b, low); put(a, 1); put(b, low); put(a, low); }
    for (let t = 0; t < P.length; t += 3) put(t, low);
    const make = (p, u) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(u, 2)); g.computeVertexNormals(); return g; };
    const c = seeds[i].clone().multiplyScalar(R * .9), top = make(P, d.u), base = make(deep, uv);
    base.setAttribute('home', base.attributes.position.clone()); top.setAttribute('normal', new T.Float32BufferAttribute(d.n, 3));
    
    const m = new T.Group(); for (const g of [top, base]) g.translate(-c.x, -c.y, -c.z);
    m.add(new T.Mesh(top, earth.globe.material), new T.Mesh(base, mantle)); world.add(m);
    return { m, c, o: V(), lag: seeds[i].angleTo(hit), v: V(), spin: V(Math.random() - .5, Math.random() - .5, Math.random() - .5) };
  });
  // thousands of rocks, many small and few large, each with its own path and spin
  const pebble = new T.IcosahedronGeometry(1, 1), pp = pebble.attributes.position;
  for (let i = 0; i < pp.count; i++) { const x = pp.getX(i), y = pp.getY(i), z = pp.getZ(i), h = 1 + .45 * Math.sin(x * 4.1 + y * 2.3) * Math.sin(z * 3.7 + x); pp.setXYZ(i, x * h * 1.3, y * h * .7, z * h); }
  pebble.computeVertexNormals();
  const M = hd ? 1800 : 500, rocks = new T.InstancedMesh(pebble, new T.MeshStandardMaterial({ map: rockMap, color: 0x6a5548, roughness: 1, flatShading: true }), M), one = new T.Object3D();
  rocks.frustumCulled = false; world.add(rocks);
  const stones = Array.from({ length: M }, () => { const d = V(Math.random() - .5, Math.random() - .5, Math.random() - .5).normalize();
    return { d, p: V(), v: V(), size: Math.random() < .025 ? .022 + Math.random() * .025 : .0015 + Math.random() ** 6 * .016, speed: .02 + Math.random() ** 2 * .12, turn: Math.random() * 6 }; });
  const halo = new T.Sprite(new T.SpriteMaterial({ map: glowMap, color: 0xff7a20, transparent: true, depthWrite: false, blending: T.AdditiveBlending })); world.add(halo); halo.scale.setScalar(R * 1.9); halo.material.opacity = .35; // soft bloom
  // film finish: copies the finished frame and adds bloom, red halation, soft highlight shoulder and grain
  let renderer = null, frame = null; const size = new T.Vector2(), fu = { map: { value: null }, px: { value: new T.Vector2() }, t: { value: 0 }, last: { value: null }, blur: { value: 0 } };
  let prev = null; const was = V();
  const film = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ uniforms: fu, transparent: true, depthTest: false, depthWrite: false,
    vertexShader: 'varying vec2 q;void main(){q=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: `uniform sampler2D map,last;uniform vec2 px;uniform float t,blur;varying vec2 q;
      void main(){vec3 c=texture2D(map,q).rgb,b=vec3(0.);
        for(int i=1;i<=${hd ? 32 : 10};i++){float f=float(i),r=sqrt(f/${hd ? '32.' : '10.'}),a=f*2.39996;vec3 x=texture2D(map,q+vec2(cos(a),sin(a))*r*px*26.).rgb;b+=max(x-.68,0.)*(1.-r*.7);}
        b/=${hd ? '9.' : '3.'};c+=b*.55+vec3(b.r,b.r*.22,0.)*.28;
        c=mix(c,.8+.2*(1.-exp(-(c-.8)*5.)),step(.8,c));
        float lum=dot(c,vec3(.299,.587,.114));c=mix(vec3(lum),c,1.08);c*=mix(vec3(.93,.98,1.08),vec3(1.05,1.,.93),smoothstep(.08,.65,lum));c=max((c-.45)*1.07+.45,0.);
        c=mix(c,texture2D(last,q).rgb,blur);
        float g=fract(sin(dot(floor(q/px/1.4)+t,vec2(12.9898,78.233)))*43758.5453)-.5;
        c+=g*.045*(1.-.6*dot(c,vec3(.333)));c*=1.-.28*pow(length(q-.5)*1.3,3.);
        gl_FragColor=vec4(c,1.);}` }));
  film.onAfterRender = r => { const at = new T.Vector2(); +T.REVISION >= 165 ? r.copyFramebufferToTexture(prev, at) : r.copyFramebufferToTexture(at, prev); fu.last.value = prev; };
  const release = () => { frame?.dispose(); prev?.dispose(); frame = prev = fu.map.value = fu.last.value = null; };
  film.frustumCulled = false; film.renderOrder = 999; G.add(film);
  film.onBeforeRender = r => { renderer = r; r.getDrawingBufferSize(size);
    if (!frame || frame.image.width !== size.x || frame.image.height !== size.y) { frame?.dispose(); frame = new T.FramebufferTexture(size.x, size.y); }
    const at = new T.Vector2(); +T.REVISION >= 165 ? r.copyFramebufferToTexture(frame, at) : r.copyFramebufferToTexture(at, frame);
    if (!prev || prev.image.width !== size.x || prev.image.height !== size.y) { prev?.dispose(); prev = new T.FramebufferTexture(size.x, size.y); was.copy(cam.position); }
    fu.blur.value = fu.last.value ? Math.min(.38, .12 + was.distanceTo(cam.position) * 6) : 0; was.copy(cam.position); fu.map.value = frame; fu.last.value ||= null; fu.px.value.set(1 / size.x, 1 / size.y); fu.t.value = (performance.now() % 997) / 7; };
  // ray-marched dust: real depth, lit and self-shadowed along the Sun direction
  const du = { sun: { value: V(-1, 0, 0) }, eye: { value: V() }, age: { value: 0 }, hit: { value: hit } };
  const dust = new T.Mesh(new T.SphereGeometry(R * 2.2, 48, 32), new T.ShaderMaterial({ uniforms: du, transparent: true, depthWrite: false, side: T.BackSide,
    vertexShader: 'varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform vec3 sun,eye,hit;uniform float age;varying vec3 p;const float R=${R.toFixed(3)};
      float h(vec3 a){return fract(sin(dot(a,vec3(127.1,311.7,74.7)))*43758.5453);}
      float nz(vec3 a){vec3 i=floor(a),f=fract(a);f=f*f*(3.-2.*f);return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+1.),f.x),f.y),f.z);}
      float dens(vec3 x){float r=length(x)/R,w=1.+age*.09;float shell=smoothstep(.7,1.,r)*(1.-smoothstep(w,w+.5,r));
        float n=nz(x*11.-normalize(x)*age*.5)*.65+nz(x*29.)*.35;return shell*smoothstep(.5,.85,n)*(.07+1.5*pow(max(dot(normalize(x),hit),0.),2.));}
      void main(){vec3 d=normalize(p-eye);float b=dot(eye,d),k=b*b-dot(eye,eye)+R*R*4.84;if(k<0.)discard;
        float a=max(-b-sqrt(k),0.),z=-b+sqrt(k),kc=b*b-dot(eye,eye)+R*R*.3;if(kc>0.&&-b-sqrt(kc)>0.)z=min(z,-b-sqrt(kc));
        float st=(z-a)/${hd ? '28.' : '10.'},T_=1.;vec3 col=vec3(0.),x=eye+d*(a+st*h(p*91.));
        for(int i=0;i<${hd ? 28 : 10};i++){float q=dens(x);if(q>.01){float al=1.-exp(-q*st*9.);float light=exp(-(dens(x+sun*.04)+dens(x+sun*.11))*1.6);
          vec3 c=vec3(.42,.35,.29)*(.12+1.*light)+vec3(.5,.13,.02)*smoothstep(1.15,.75,length(x)/R);col+=T_*al*c;T_*=1.-al;}x+=d*st;}
        float o=(1.-T_)*min(age/3.,1.)*mix(1.,.4,smoothstep(12.,19.,age));if(o<.01)discard;gl_FragColor=vec4(col/max(1.-T_,.01),o*.65);}` }));
  dust.visible = false; world.add(dust);
  const key = new T.DirectionalLight(0xfff1df, 2); key.castShadow = true; key.shadow.mapSize.setScalar(hd ? 2048 : 1024); key.shadow.bias = -.0008;
  Object.assign(key.shadow.camera, { left: -1, right: 1, top: 1, bottom: -1, near: .1, far: 4 }); key.shadow.camera.updateProjectionMatrix(); world.add(key, key.target, new T.HemisphereLight(0x33507a, 0x140a06, .5));
  let hadShadows = null;
  // clouds ride on the fragments in two layers, cleared from the crater; they never cover broken edges
  const cloudMap = new T.TextureLoader().load(`assets/planets/earth-clouds${hd ? '-hd' : ''}.webp`), cu = { map: { value: cloudMap }, sun: du.sun, hit: { value: hit } };
  const cloudMat = new T.ShaderMaterial({ uniforms: cu, transparent: true, depthWrite: false,
    vertexShader: 'attribute vec3 home;varying vec2 t;varying vec3 h0,n;void main(){t=uv;h0=home;n=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'uniform sampler2D map;uniform vec3 hit;varying vec2 t;varying vec3 h0,n;void main(){vec3 s=normalize(-vec3(11.2,0.,0.));float a=texture2D(map,t).r*.6*smoothstep(.33,.55,acos(clamp(dot(normalize(h0),hit),-1.,1.)));if(a<.02)discard;gl_FragColor=vec4(vec3(.85)*(.06+.94*max(dot(normalize(n),s),0.)),a);}' });
  chunks.forEach(k => { const top = k.m.children[0].geometry; k.m.children.forEach(o => { o.castShadow = o.receiveShadow = true; });
    for (const lift of [1.007, 1.015]) { const g = top.clone(), a = g.attributes.position, home = [];
      for (let i = 0; i < a.count; i++) { const x = a.getX(i) + k.c.x, y = a.getY(i) + k.c.y, z = a.getZ(i) + k.c.z; home.push(x, y, z); a.setXYZ(i, x * lift - k.c.x, y * lift - k.c.y, z * lift - k.c.z); }
      g.setAttribute('home', new T.Float32BufferAttribute(home, 3)); k.m.add(new T.Mesh(g, cloudMat)); }
    k.mass = top.attributes.position.count; k.rad = R * .9 * Math.sqrt(k.mass / shell.attributes.position.count); });
  rocks.castShadow = rocks.receiveShadow = true;
  const shells = [];
  let broken = false;
  const restore = () => { release(); if (renderer && hadShadows !== null) renderer.shadowMap.enabled = hadShadows; hadShadows = null; broken = false; world.visible = false; earth.globe.visible = true; shells.forEach(o => { o.visible = true; }); };
  const shatter = () => { broken = true; world.visible = true; earth.globe.visible = false;
    shells.length = 0; G.children.forEach(o => { if (o.isMesh && o !== rock && o !== film) shells.push(o); if (o.material?.alphaMap) o.visible = false; });
    stones.forEach(q => { q.p.copy(q.d).multiplyScalar(R * (.75 + Math.random() * .25)); q.v.copy(q.d).addScaledVector(hit, -.3).multiplyScalar(q.speed * (1 + .8 * Math.max(0, q.d.dot(hit)))); });
    chunks.forEach(k => { k.o.set(0, 0, 0); k.m.position.copy(k.c); k.m.rotation.set(0, 0, 0);
      k.v.copy(k.c).normalize().multiplyScalar((.022 + .03 * Math.max(0, k.c.dot(hit) / (R * .9))) * Math.min(1.8, Math.sqrt(1500 / k.mass))); });
    const total = chunks.reduce((n, k) => n + k.mass, 0), drift = chunks.reduce((v, k) => v.addScaledVector(k.v, k.mass / total), V());
    chunks.forEach(k => { k.v.sub(drift).addScaledVector(hit, -.008); }); };
  const tex = new T.TextureLoader(), res = hd ? '-hd' : '';
  if (hd) tex.load('assets/planets/earth-hd.webp', t => { t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; earth.globe.material.map = t; earth.globe.material.needsUpdate = true; });
  G.add(new T.Mesh(new T.SphereGeometry(R * 1.002, 128, 96), new T.MeshStandardMaterial({ color: 0xffffff, alphaMap: tex.load(`assets/planets/earth-clouds${res}.webp`), transparent: true, depthWrite: false, roughness: 1 })));
  const vs = 'varying vec2 t;varying vec3 n,w;void main(){t=uv;vec4 q=modelMatrix*vec4(position,1.);w=q.xyz;n=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*q;}';
  const night = tex.load(`assets/planets/earth-night${res}.webp`);
  G.add(new T.Mesh(new T.SphereGeometry(R * 1.003, 128, 96), new T.ShaderMaterial({ uniforms: { map: { value: night } }, vertexShader: vs, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    fragmentShader: 'uniform sampler2D map;varying vec2 t;varying vec3 n,w;void main(){float d=dot(normalize(n),normalize(-w));vec3 c=texture2D(map,t).rgb;float l=smoothstep(.12,.6,max(c.r,c.g));gl_FragColor=vec4(c*vec3(1.3,1.05,.7)*l*smoothstep(.05,-.2,d),1.);}' })));
  G.add(new T.Mesh(new T.SphereGeometry(R * 1.035, 128, 96), new T.ShaderMaterial({ vertexShader: vs, transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.BackSide,
    fragmentShader: `varying vec2 t;varying vec3 n,w;void main(){vec3 N=normalize(n),v=normalize(cameraPosition-w),s=normalize(-w);
      float depth=clamp(-dot(N,v)/.26,0.,1.),mu=dot(N,s),day=smoothstep(-.2,.35,mu),dusk=exp(-mu*mu*22.),c=dot(-v,s);
      vec3 col=vec3(.19,.45,1.)*day*.75*(1.+c*c)+vec3(1.,.36,.1)*dusk*(.25+pow(max(c,0.),6.));
      gl_FragColor=vec4(col*pow(depth,1.7),1.);}` })));
  const geo = new T.IcosahedronGeometry(.035, 48), p = geo.attributes.position, q = V();
  for (let i = 0; i < p.count; i++) { // Bennu-like top shape with rough ground
    q.fromBufferAttribute(p, i).normalize();
    let h = 1 + .16 * (1 - Math.abs(q.y)) ** 3 + .07 * Math.sin(q.x * 9) * Math.sin(q.y * 11) * Math.sin(q.z * 8) + .03 * Math.sin(q.x * 31 + q.y * 27) * Math.sin(q.z * 29);
    let dent = 0; for (let c = 0; c < 22; c++) { const dx = q.x - Math.sin(c * 12.9), dy = q.y - Math.sin(c * 78.2), dz = q.z - Math.sin(c * 37.7), l = Math.hypot(Math.sin(c * 12.9), Math.sin(c * 78.2), Math.sin(c * 37.7)), d = Math.hypot(q.x - Math.sin(c * 12.9) / l, q.y - Math.sin(c * 78.2) / l, q.z - Math.sin(c * 37.7) / l) / (.1 + .02 * (c % 9)); if (d < 1) dent -= (1 - d * d) * .09; else if (d < 1.3) dent += (1.3 - d) * .04; }
    h += dent + .007 * Math.sin(q.x * 61 + 4 * Math.sin(q.y * 23)) * Math.sin(q.z * 57 + 4 * Math.sin(q.x * 31));
    p.setXYZ(i, q.x * h * .035, q.y * h * .031, q.z * h * .035);
  }
  geo.computeVertexNormals();
  const rock = new T.Mesh(geo, new T.MeshStandardMaterial({ map: rockMap, color: 0x8c8c8c, roughness: 1, bumpMap: rockMap, bumpScale: .5, emissive: 0xff6a20, emissiveIntensity: 0 })); G.add(rock);
  const escort = new T.InstancedMesh(pebble, rock.material, 140), dot = new T.Object3D();
  for (let i = 0; i < 140; i++) { dot.position.randomDirection().multiplyScalar(.045 + Math.random() ** 2 * .09); dot.rotation.set(i, i * 2, i * 3); dot.scale.setScalar(.0006 + Math.random() ** 4 * .004); dot.updateMatrix(); escort.setMatrixAt(i, dot.matrix); }
  rock.add(escort);
  const pu = { age: { value: 0 } };
  const puffMat = new T.ShaderMaterial({ uniforms: pu, transparent: true, depthWrite: false,
    vertexShader: `uniform float age;varying vec3 p,n,v;void main(){p=position*3.+instanceMatrix[3].xyz*40.;
      vec3 q=position*(1.+.28*sin(p.x*2.+age)*sin(p.y*2.3)*sin(p.z*1.7+age)+.12*sin(p.x*6.)*sin(p.y*7.)*sin(p.z*5.));
      vec4 m=modelViewMatrix*instanceMatrix*vec4(q,1.);n=normalize(normalMatrix*mat3(instanceMatrix)*normal);v=-m.xyz;gl_Position=projectionMatrix*m;}`,
    fragmentShader: `uniform float age;varying vec3 p,n,v;void main(){float mu=abs(dot(normalize(n),normalize(v)));
      float f=.5+.5*sin(p.x*3.1+2.*sin(p.y*2.))*sin(p.z*2.7+2.*sin(p.x*4.));
      float heat=clamp(1.25-age*.2-f*.55,0.,1.);
      vec3 c=mix(vec3(.2,.15,.12)*(.5+f),vec3(1.,.36,.06),smoothstep(.05,.55,heat));c=mix(c,vec3(1.,.93,.72),smoothstep(.6,1.,heat));
      gl_FragColor=vec4(c,smoothstep(.05,.75,mu)*.92*(1.-smoothstep(4.,7.5,age)));}` });
  const plume = new T.InstancedMesh(new T.IcosahedronGeometry(1, 4), puffMat, hd ? 90 : 40); plume.frustumCulled = false; plume.visible = false; G.add(plume);
  const puffs = Array.from({ length: plume.count }, (_, i) => ({ h: i / plume.count, a: i * 2.4, r: Math.random(), s: .6 + Math.random() * .8 }));
  const glow = color => { const s = new T.Sprite(new T.SpriteMaterial({ map: glowMap, color, transparent: true, depthWrite: false, blending: T.AdditiveBlending })); G.add(s); return s; };
  const plasma = glow(0xff8a3a), flash = glow(0xffe2b0);
  const u = { hit: { value: hit }, t: { value: -1 } };
  const decal = new T.Mesh(new T.SphereGeometry(R * 1.004, 128, 96), new T.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false,
    vertexShader: 'varying vec3 n;void main(){n=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform vec3 hit;uniform float t;varying vec3 n;void main(){if(t<0.)discard;
      float a=acos(clamp(dot(normalize(n),hit),-1.,1.)),w=sin(n.x*90.)*sin(n.y*80.)*sin(n.z*70.);
      float ring=exp(-pow((a-t*.22)/.025,2.))*max(0.,1.-t/11.);
      float crater=1.-smoothstep(.05,.09,a+w*.012),hot=(1.-smoothstep(0.,.07,a))*max(.15,1.-t/10.);
      float dust=(1.-smoothstep(0.,.05+t*.09,a+w*.05))*min(t/3.,1.)*.75;
      vec3 c=mix(vec3(.22,.17,.13),vec3(.05,.03,.02),crater);c=mix(c,vec3(1.,.38,.06),hot);c=mix(c,vec3(1.,.9,.75),ring);
      gl_FragColor=vec4(c,clamp(max(max(dust,crater),ring*.45),0.,1.));}` })); G.add(decal);
  const N = hd ? 2600 : 700, pos = new Float32Array(N * 3), eg = new T.BufferGeometry(); eg.setAttribute('position', new T.BufferAttribute(pos, 3));
  const debris = new T.Points(eg, new T.PointsMaterial({ map: glowMap, color: 0xb59a82, size: .011, opacity: .85, transparent: true, depthWrite: false }));
  debris.frustumCulled = false; G.add(debris);
  const MU = .0125, bits = [];
  const launch = () => { bits.length = 0; for (let i = 0; i < N; i++) {
    const az = Math.random() * 6.283, el = .75 + Math.random() * .18, s = (.045 + Math.random() ** 2 * .1) * (1 - .45 * Math.cos(az)); // cone-shaped curtain, stronger downrange
    const v = hit.clone().multiplyScalar(Math.sin(el)).addScaledVector(side, Math.cos(el) * Math.cos(az)).addScaledVector(up, Math.cos(el) * Math.sin(az)).multiplyScalar(s);
    bits.push({ p: hit.clone().multiplyScalar(R * 1.01), v }); } };
  const ui = document.createElement('div');
  ui.style.cssText = 'position:absolute;left:0;right:0;bottom:calc(env(safe-area-inset-bottom,0px) + 24px);text-align:center;color:#fff;z-index:8;text-shadow:0 1px 6px #000';
  ui.innerHTML = '<p></p><div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap;pointer-events:auto"><button type="button">Pause</button><button type="button">Replay</button><button type="button">Record video</button><button type="button">Exit</button></div><p style="font-size:11px;opacity:.7">Artistic visualisation: slowed down, sizes enlarged</p>';
  const [caption, bar] = ui.children, [hold, again, rec, skip] = bar.children;
  let paused = false, recorder = null;
  const stopRec = () => { if (recorder?.state === 'recording') recorder.stop(); };
  const restart = () => { restore(); paused = false; hold.textContent = 'Pause'; time = 0; boomed = false; launch(); cue('approach'); };
  hold.onclick = () => { paused = !paused; hold.textContent = paused ? 'Resume' : 'Pause'; cue(paused ? 'pause' : 'resume'); recorder?.state === 'recording' && paused ? recorder.pause() : recorder?.state === 'paused' && recorder.resume(); };
  again.onclick = () => { stopRec(); restart(); };
  rec.onclick = () => {
    const type = ['video/mp4', 'video/webm;codecs=vp9', 'video/webm'].find(t => window.MediaRecorder?.isTypeSupported(t));
    if (!type || !renderer?.domElement.captureStream) { rec.textContent = 'Recording not supported'; return; }
    stopRec(); restart(); const parts = [];
    recorder = new MediaRecorder(renderer.domElement.captureStream(30), { mimeType: type, videoBitsPerSecond: 1e7 });
    recorder.ondataavailable = e => parts.push(e.data);
    recorder.onstop = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(parts, { type })); a.download = 'impact.' + (type.includes('mp4') ? 'mp4' : 'webm'); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); rec.textContent = 'Record video'; recorder = null; };
    recorder.start(1000); rec.textContent = 'Recording…';
  };
  let time = -1, yaw = 0, pitch = 0, boomed = false;
  const cue = detail => dispatchEvent(new CustomEvent('space-audio', { detail }));
  // the music bar and eclipse button step aside while the film plays
  const overlays = show => document.querySelectorAll('.x-root button').forEach(b => { const el = b.textContent === 'Eclipse 2027' ? b : b.getAttribute('aria-label') === 'Play or pause' ? b.parentElement : null; if (el) el.style.visibility = show ? '' : 'hidden'; });
  let fov0 = cam.fov;
  const finish = () => { if (time < 0) return; stopRec(); paused = false; hold.textContent = 'Pause'; cam.fov = fov0; cam.updateProjectionMatrix(); restore(); overlays(true); cue('end'); time = -1; G.visible = false; ui.remove(); onEnd(); };
  skip.onclick = finish;
  const look = (dist, s, h) => hit.clone().multiplyScalar(dist).addScaledVector(side, s).addScaledVector(up, h);
  return {
    get playing() { return time >= 0; }, finish, destroy: finish,
    orbit(dx, dy) { yaw -= dx * .006; pitch = Math.max(-.9, Math.min(.9, pitch - dy * .004)); },
    play() { if (time >= 0) return; fov0 = cam.fov; time = yaw = pitch = 0; launch(); overlays(false); boomed = false; cue('approach'); G.visible = true; wrap.append(ui); onStart(); },
    update(dt) {
      if (time < 0 || paused) return;
      const step = Math.min(dt, .05), since = time - HIT; time += step;
      const k = clamp(time / HIT), from = hit.clone().multiplyScalar(R * 2.4).addScaledVector(side, R * 1.4); // about 45 degrees to the ground
      rock.position.lerpVectors(from, hit.clone().multiplyScalar(R), k ** 1.7); // gravity speeds it up
      rock.scale.setScalar(4); rock.rotation.set(time * .5, time * .8, 0); rock.visible = since < 0;
      const air = clamp((k - .86) / .14); rock.material.emissiveIntensity = air * .3;
      plasma.visible = air > 0 && since < 0; plasma.position.copy(rock.position); plasma.scale.setScalar(.06 + air * .08);
      flash.visible = since >= 0 && since < 5; flash.position.copy(hit).multiplyScalar(R * 1.03);
      flash.scale.setScalar(.1 + ease(since / 1.2) * .32); flash.material.opacity = clamp(1 - since / 5);
      if (since >= 0 && !boomed) { boomed = true; cue('impact'); } // same frame as the visible collision
      plume.visible = since >= 0 && since < 7.5; pu.age.value = Math.max(0, since);
      if (plume.visible) { const grow = 1 - Math.exp(-since * .9); puffs.forEach((f, i) => { const cap = f.h > .45, wide = cap ? .03 + .11 * f.r : .012 + .03 * f.r + .12 * f.r * (f.h < .15);
          dot.position.copy(hit).multiplyScalar(R * .92 + grow * (cap ? .2 + .07 * f.r : f.h * .45)).addScaledVector(side, Math.cos(f.a) * wide * grow).addScaledVector(up, Math.sin(f.a) * wide * grow);
          dot.rotation.set(f.a, since * .2, 0); dot.scale.setScalar((cap ? .045 : .027) * f.s * (.25 + grow)); dot.updateMatrix(); plume.setMatrixAt(i, dot.matrix); }); plume.instanceMatrix.needsUpdate = true; }
      u.t.value = since < 0 ? -1 : since; debris.visible = since >= 0;
      if (since >= 0) {
        if (since > .5 && !broken) shatter();
        if (broken) decal.visible = false;
        if (time > BREAK) shells.forEach(o => { o.visible = false; });
        if (broken) chunks.forEach(k => {
          const open = ease((since - .8 - k.lag * 2.2) / 3), go = time - BREAK - k.lag * 1.3;
          if (go > 0) { k.v.addScaledVector(k.m.position, -.022 * step); k.o.addScaledVector(k.v, step * ease(go / 3) * 1.4); k.m.rotation.x += k.spin.x * step * .25; k.m.rotation.y += k.spin.y * step * .25; }
          k.m.position.copy(k.c).multiplyScalar(1 + .06 * open).add(k.o);
          const low = R * .86, len = k.m.position.length(); if (len < low) { const out = k.m.position.clone().divideScalar(len || 1), fall = Math.min(0, k.v.dot(out)); k.v.addScaledVector(out, -fall); k.o.addScaledVector(out, low - len); k.m.position.addScaledVector(out, low - len); } });
        rocks.visible = time > BREAK; if (time > BREAK) { stones.forEach((q, i) => { const r = Math.max(q.p.length(), R * .6); q.v.addScaledVector(q.p, -.0016 * step / (r * r * r));
          if (i % 4 === 0) for (const k of chunks) { const dx = q.p.x - k.m.position.x, dy = q.p.y - k.m.position.y, dz = q.p.z - k.m.position.z, d2 = dx * dx + dy * dy + dz * dz; if (d2 < .09) { const f = -2e-7 * k.mass * step / Math.pow(d2 + .004, 1.5); q.v.x += dx * f; q.v.y += dy * f; q.v.z += dz * f; } } q.p.addScaledVector(q.v, step);
          one.position.copy(q.p); one.rotation.set(q.turn + time * q.turn * .2, q.turn * 2, time * .3); one.scale.setScalar(q.size); one.updateMatrix(); rocks.setMatrixAt(i, one.matrix); }); rocks.instanceMatrix.needsUpdate = true; }
        if (broken && time > BREAK + 1.5) for (let i = 0; i < chunks.length; i++) for (let j = i + 1; j < chunks.length; j++) { const a = chunks[i], b = chunks[j], d = b.m.position.clone().sub(a.m.position), l = d.length(), min = (a.rad + b.rad) * .55;
          if (l < min && l > 1e-5) { d.divideScalar(l); const close = b.v.clone().sub(a.v).dot(d); if (close < 0) { const J = -1.3 * close / (1 / a.mass + 1 / b.mass); a.v.addScaledVector(d, -J / a.mass); b.v.addScaledVector(d, J / b.mass); a.spin.addScaledVector(d, .2); b.spin.addScaledVector(d, -.2); } } }
        if (broken) { earth.m.updateMatrixWorld(); earth.m.worldToLocal(du.sun.value.set(0, 0, 0)).normalize(); key.position.copy(du.sun.value).multiplyScalar(2); du.eye.value.copy(cam.position); earth.m.worldToLocal(du.eye.value); du.age.value = since; dust.visible = true; }
        if (renderer && hadShadows === null) { hadShadows = renderer.shadowMap.enabled; renderer.shadowMap.enabled = true; }
        const slow = step * (since < 6 ? .3 : .7); // slow motion just after the hit
        bits.forEach((b, i) => {
          const r = b.p.length();
          if (r >= R) { b.v.addScaledVector(b.p, -MU * slow / (r * r * r)); b.p.addScaledVector(b.v, slow); if (b.p.length() < R) b.p.setLength(R); }
          b.p.toArray(pos, i * 3);
        });
        eg.attributes.position.needsUpdate = true;
      }
      const SHOTS = [[0, 2.6, 1.5, .6, 0, 38], [3.5, 1.7, 1.1, .4, .5, 34], [5.6, 1.2, .75, .25, 1, 22], [7.4, 2, .9, .5, .6, 40], [9.5, .95, .5, .22, 1, 30], [12, 1.5, -.6, .5, .6, 36], [18, 2.8, 1.2, .8, 0, 42], [27, 3.4, 1.5, .9, 0, 44]];
      let i = 0; while (i < SHOTS.length - 2 && time > SHOTS[i + 1][0]) i++;
      const a = SHOTS[i], b = SHOTS[i + 1], x = ease((time - a[0]) / (b[0] - a[0])), v = a.map((n, k) => n + (b[k] - n) * x);
      const at = look(v[1], v[2], v[3]).multiplyScalar(cam.aspect < 1 ? Math.min(2, cam.aspect ** -.8) : 1); // tall phone screens step back
      cam.fov = v[5]; cam.updateProjectionMatrix();
at.applyAxisAngle(up, yaw).applyAxisAngle(side, pitch);
      earth.m.updateMatrixWorld();
      cam.position.copy(earth.m.localToWorld(at));
      cam.lookAt(earth.m.localToWorld(hit.clone().multiplyScalar(R * v[4])));
      caption.textContent = since < -1 ? 'Hypothetical planet-sized body approaches' : since < 0 ? 'Atmospheric entry: air heats to plasma' : since < 3 ? 'Impact: flash and shockwave' : since < 8 ? 'Ejecta fly on ballistic arcs and fall back' : time < BREAK ? 'Shock waves cross the whole planet' : 'The crust breaks and the molten interior is exposed';
      if (time > END) finish();
    },
  };
}
