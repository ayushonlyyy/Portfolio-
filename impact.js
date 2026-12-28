// Asteroid impact film. Artistic visualisation, slowed down and with sizes enlarged: a hypothetical planet-sized body
// breaks the planet (an ordinary asteroid could not). Ejecta follow inverse-square gravity (air drag is ignored).
export function createImpact(T, { scene, cam, earth, glowMap, rockMap, wrap, onStart, onEnd, hd }) {
  const V = (...a) => new T.Vector3(...a), R = earth.rad, G = new T.Group(); earth.m.add(G); G.visible = false;
  const clamp = x => Math.min(1, Math.max(0, x)), ease = x => { x = clamp(x); return x * x * (3 - 2 * x); };
  const hit = V(-.55, .35, .76).normalize(), side = V(0, 1, 0).cross(hit).normalize(), up = hit.clone().cross(side);
  const HIT = 7, BREAK = 13, END = 27;
  // Breaking a planet needs a planet-sized body at extreme speed, so that is what this scenario uses.
  const shell = new T.SphereGeometry(R, 220, 150).toNonIndexed(), sp = shell.attributes.position, su = shell.attributes.uv;
  const seeds = Array.from({ length: 36 }, () => V(Math.random() - .5, Math.random() - .5, Math.random() - .5).normalize());
  const parts = seeds.map(() => ({ p: [], u: [] })), mid = V(), w = V();
  for (let i = 0; i < sp.count; i += 3) {
    mid.set(0, 0, 0); for (let k = 0; k < 3; k++) mid.add(w.fromBufferAttribute(sp, i + k));
    mid.normalize();
    const n = (a, f) => Math.sin(a.y * f + 3 * Math.sin(a.z * f * .7)) + .5 * Math.sin(a.z * f * 2.3 + 2 * Math.sin(a.x * f * 1.9));
    w.set(n(mid, 5), n(V(mid.z, mid.x, mid.y), 6), n(V(mid.y, mid.z, mid.x), 7)).multiplyScalar(.11); mid.add(w).normalize();
    let best = 0, top = -9; seeds.forEach((q, k) => { const v = q.dot(mid) + (k % 7) * .012; if (v > top) { top = v; best = k; } });
    for (let k = i; k < i + 3; k++) { parts[best].p.push(sp.getX(k), sp.getY(k), sp.getZ(k)); parts[best].u.push(su.getX(k), su.getY(k)); }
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
    base.setAttribute('home', base.attributes.position.clone());
    top.setAttribute('normal', new T.Float32BufferAttribute(P.map(x => x / R), 3));
    const m = new T.Group(); for (const g of [top, base]) g.translate(-c.x, -c.y, -c.z);
    m.add(new T.Mesh(top, earth.globe.material), new T.Mesh(base, mantle)); world.add(m);
    return { m, c, v: V(), spin: V(Math.random() - .5, Math.random() - .5, Math.random() - .5) };
  });
  // thousands of rocks, many small and few large, each with its own path and spin
  const pebble = new T.IcosahedronGeometry(1, 1), pp = pebble.attributes.position;
  for (let i = 0; i < pp.count; i++) { const x = pp.getX(i), y = pp.getY(i), z = pp.getZ(i), h = 1 + .45 * Math.sin(x * 4.1 + y * 2.3) * Math.sin(z * 3.7 + x); pp.setXYZ(i, x * h * 1.3, y * h * .7, z * h); }
  pebble.computeVertexNormals();
  const M = hd ? 1800 : 500, rocks = new T.InstancedMesh(pebble, new T.MeshStandardMaterial({ map: rockMap, color: 0x6a5548, roughness: 1, flatShading: true }), M), one = new T.Object3D();
  rocks.frustumCulled = false; world.add(rocks);
  const stones = Array.from({ length: M }, () => { const d = V(Math.random() - .5, Math.random() - .5, Math.random() - .5).normalize();
    return { d, p: V(), v: V(), size: .0015 + Math.random() ** 6 * .016, speed: .02 + Math.random() ** 2 * .12, turn: Math.random() * 6 }; });
  const halo = new T.Sprite(new T.SpriteMaterial({ map: glowMap, color: 0xff7a20, transparent: true, depthWrite: false, blending: T.AdditiveBlending })); world.add(halo); halo.scale.setScalar(R * 1.9); halo.material.opacity = .35; // soft bloom
  const shells = [];
  let broken = false;
  const restore = () => { broken = false; world.visible = false; earth.globe.visible = true; shells.forEach(o => { o.visible = true; }); };
  const shatter = () => { broken = true; world.visible = true; earth.globe.visible = false;
    shells.length = 0; G.children.forEach(o => { if (o.isMesh && o !== rock) { shells.push(o); o.visible = false; } });
    stones.forEach(q => { q.p.copy(q.d).multiplyScalar(R * (.75 + Math.random() * .25)); q.v.copy(q.d).addScaledVector(hit, -.3).multiplyScalar(q.speed * (1 + .8 * Math.max(0, q.d.dot(hit)))); });
    chunks.forEach(k => { k.m.position.copy(k.c); k.m.rotation.set(0, 0, 0);
      k.v.copy(k.c).normalize().multiplyScalar(.035 + Math.random() * .045 + .05 * Math.max(0, k.c.dot(hit) / (R * .8))).addScaledVector(hit, -.015); }); };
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
    let dent = 0; for (let c = 0; c < 22; c++) { const dx = q.x - Math.sin(c * 12.9), dy = q.y - Math.sin(c * 78.2), dz = q.z - Math.sin(c * 37.7), l = Math.hypot(Math.sin(c * 12.9), Math.sin(c * 78.2), Math.sin(c * 37.7)), d = Math.hypot(q.x - Math.sin(c * 12.9) / l, q.y - Math.sin(c * 78.2) / l, q.z - Math.sin(c * 37.7) / l) / (.1 + .02 * (c % 9)); if (d < 1) dent -= (1 - d * d) * .05; else if (d < 1.3) dent += (1.3 - d) * .04; }
    h += dent + .007 * Math.sin(q.x * 61 + 4 * Math.sin(q.y * 23)) * Math.sin(q.z * 57 + 4 * Math.sin(q.x * 31));
    p.setXYZ(i, q.x * h * .035, q.y * h * .031, q.z * h * .035);
  }
  geo.computeVertexNormals();
  const rock = new T.Mesh(geo, new T.MeshStandardMaterial({ map: rockMap, color: 0x8c8c8c, roughness: 1, bumpMap: rockMap, bumpScale: .5, emissive: 0xff6a20, emissiveIntensity: 0 })); G.add(rock);
  const glow = color => { const s = new T.Sprite(new T.SpriteMaterial({ map: glowMap, color, transparent: true, depthWrite: false, blending: T.AdditiveBlending })); G.add(s); return s; };
  const plasma = glow(0xff8a3a), flash = glow(0xffe2b0);
  const u = { hit: { value: hit }, t: { value: -1 } };
  G.add(new T.Mesh(new T.SphereGeometry(R * 1.004, 128, 96), new T.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false,
    vertexShader: 'varying vec3 n;void main(){n=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform vec3 hit;uniform float t;varying vec3 n;void main(){if(t<0.)discard;
      float a=acos(clamp(dot(normalize(n),hit),-1.,1.)),w=sin(n.x*90.)*sin(n.y*80.)*sin(n.z*70.);
      float ring=exp(-pow((a-t*.22)/.025,2.))*max(0.,1.-t/11.);
      float crater=1.-smoothstep(.05,.09,a+w*.012),hot=(1.-smoothstep(0.,.07,a))*max(.15,1.-t/10.);
      float dust=(1.-smoothstep(0.,.05+t*.09,a+w*.05))*min(t/3.,1.)*.75;
      vec3 c=mix(vec3(.22,.17,.13),vec3(.05,.03,.02),crater);c=mix(c,vec3(1.,.38,.06),hot);c=mix(c,vec3(1.,.9,.75),ring);
      gl_FragColor=vec4(c,clamp(max(max(dust,crater),ring*.45),0.,1.));}` })));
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
  ui.innerHTML = '<p></p><button type="button">Skip</button><p style="font-size:11px;opacity:.7">Artistic visualisation: slowed down, sizes enlarged</p>';
  const [caption, skip] = ui.children;
  let time = -1, yaw = 0, pitch = 0;
  const finish = () => { if (time < 0) return; restore(); time = -1; G.visible = false; ui.remove(); onEnd(); };
  skip.onclick = finish;
  const look = (dist, s, h) => hit.clone().multiplyScalar(dist).addScaledVector(side, s).addScaledVector(up, h);
  return {
    get playing() { return time >= 0; }, finish, destroy: finish,
    orbit(dx, dy) { yaw -= dx * .006; pitch = Math.max(-.9, Math.min(.9, pitch - dy * .004)); },
    play() { if (time >= 0) return; time = yaw = pitch = 0; launch(); G.visible = true; wrap.append(ui); onStart(); },
    update(dt) {
      if (time < 0) return;
      const step = Math.min(dt, .05), since = time - HIT; time += step;
      const k = clamp(time / HIT), from = hit.clone().multiplyScalar(R * 2.4).addScaledVector(side, R * 1.4); // about 45 degrees to the ground
      rock.position.lerpVectors(from, hit.clone().multiplyScalar(R), k ** 1.7); // gravity speeds it up
      rock.scale.setScalar(4); rock.rotation.set(time * .5, time * .8, 0); rock.visible = since < 0;
      const air = clamp((k - .86) / .14); rock.material.emissiveIntensity = air * .3;
      plasma.visible = air > 0 && since < 0; plasma.position.copy(rock.position); plasma.scale.setScalar(.06 + air * .08);
      flash.visible = since >= 0 && since < 5; flash.position.copy(hit).multiplyScalar(R * 1.03);
      flash.scale.setScalar(.1 + ease(since / 1.2) * .32); flash.material.opacity = clamp(1 - since / 5);
      u.t.value = since < 0 ? -1 : since; debris.visible = since >= 0;
      if (since >= 0) {
        if (time > BREAK && !broken) shatter();
        if (broken) chunks.forEach(k => { k.v.addScaledVector(k.m.position, -.12 * step); k.m.position.addScaledVector(k.v, step * 1.6); k.m.rotation.x += k.spin.x * step * .5; k.m.rotation.y += k.spin.y * step * .5; });
        if (broken) { stones.forEach((q, i) => { const r = Math.max(q.p.length(), R * .6); q.v.addScaledVector(q.p, -.0016 * step / (r * r * r)); q.p.addScaledVector(q.v, step);
          one.position.copy(q.p); one.rotation.set(q.turn + time * q.turn * .2, q.turn * 2, time * .3); one.scale.setScalar(q.size); one.updateMatrix(); rocks.setMatrixAt(i, one.matrix); }); rocks.instanceMatrix.needsUpdate = true; }
        if (broken) for (let i = 0; i < chunks.length; i++) for (let j = i + 1; j < chunks.length; j++) { const a = chunks[i], b = chunks[j], d = b.m.position.clone().sub(a.m.position), l = d.length(), min = R * .24;
          if (l < min && l > 1e-5 && time > BREAK + 1.5) { d.divideScalar(l); const hitV = Math.min(0, b.v.clone().sub(a.v).dot(d)) * .8; a.v.addScaledVector(d, hitV); b.v.addScaledVector(d, -hitV); a.m.position.addScaledVector(d, (l - min) * .2); b.m.position.addScaledVector(d, (min - l) * .2); } }
        const slow = step * (since < 6 ? .3 : .7); // slow motion just after the hit
        bits.forEach((b, i) => {
          const r = b.p.length();
          if (r >= R) { b.v.addScaledVector(b.p, -MU * slow / (r * r * r)); b.p.addScaledVector(b.v, slow); if (b.p.length() < R) b.p.setLength(R); }
          b.p.toArray(pos, i * 3);
        });
        eg.attributes.position.needsUpdate = true;
      }
      const SHOTS = [[0, 2.6, 1.5, .6, 0, 38], [3.5, 1.7, 1.1, .4, .5, 34], [5.6, 1.2, .75, .25, 1, 22], [7.4, 2, .9, .5, .6, 40], [9.5, .95, .5, .22, 1, 30], [12, 1.5, -.6, .5, .6, 36], [18, 3.3, .4, 1, 0, 40]];
      let i = 0; while (i < SHOTS.length - 2 && time > SHOTS[i + 1][0]) i++;
      const a = SHOTS[i], b = SHOTS[i + 1], x = ease((time - a[0]) / (b[0] - a[0])), v = a.map((n, k) => n + (b[k] - n) * x);
      const at = look(v[1], v[2], v[3]); cam.fov = v[5]; cam.updateProjectionMatrix();
at.applyAxisAngle(up, yaw).applyAxisAngle(side, pitch);
      earth.m.updateMatrixWorld();
      cam.position.copy(earth.m.localToWorld(at));
      cam.lookAt(earth.m.localToWorld(hit.clone().multiplyScalar(R * v[4])));
      caption.textContent = since < -1 ? 'Hypothetical planet-sized body approaches' : since < 0 ? 'Atmospheric entry: air heats to plasma' : since < 3 ? 'Impact: flash and shockwave' : since < 8 ? 'Ejecta fly on ballistic arcs and fall back' : time < BREAK ? 'Shock waves cross the whole planet' : 'The crust breaks and the molten interior is exposed';
      if (time > END) finish();
    },
  };
}
