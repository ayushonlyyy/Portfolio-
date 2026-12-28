// Asteroid impact film. Artistic visualisation, slowed down and with sizes enlarged: a hypothetical planet-sized body
// breaks the planet (an ordinary asteroid could not). Ejecta follow inverse-square gravity (air drag is ignored).
export function createImpact(T, { scene, cam, earth, glowMap, rockMap, wrap, onStart, onEnd, hd }) {
  const V = (...a) => new T.Vector3(...a), R = earth.rad, G = new T.Group(); earth.m.add(G); G.visible = false;
  const clamp = x => Math.min(1, Math.max(0, x)), ease = x => { x = clamp(x); return x * x * (3 - 2 * x); };
  const hit = V(-.55, .35, .76).normalize(), side = V(0, 1, 0).cross(hit).normalize(), up = hit.clone().cross(side);
  const HIT = 7, BREAK = 13, END = 27;
  // Breaking a planet needs a planet-sized body at extreme speed, so that is what this scenario uses.
  const shell = new T.SphereGeometry(R, 96, 64).toNonIndexed(), sp = shell.attributes.position, su = shell.attributes.uv;
  const seeds = Array.from({ length: 36 }, () => V(Math.random() - .5, Math.random() - .5, Math.random() - .5).normalize());
  const parts = seeds.map(() => ({ p: [], u: [] })), mid = V(), w = V();
  for (let i = 0; i < sp.count; i += 3) {
    mid.set(0, 0, 0); for (let k = 0; k < 3; k++) mid.add(w.fromBufferAttribute(sp, i + k));
    mid.normalize(); let best = 0; seeds.forEach((s, k) => { if (s.dot(mid) > seeds[best].dot(mid)) best = k; });
    for (let k = i; k < i + 3; k++) { parts[best].p.push(sp.getX(k), sp.getY(k), sp.getZ(k)); parts[best].u.push(su.getX(k), su.getY(k)); }
  }
  const world = new T.Group(); G.add(world); world.visible = false;
  const molten = new T.MeshStandardMaterial({ map: rockMap, color: 0x3a1c10, emissive: 0xb53a08, emissiveMap: rockMap, side: T.BackSide });
  const core = new T.Mesh(new T.SphereGeometry(R * .5, 48, 32), new T.MeshStandardMaterial({ map: rockMap, emissive: 0xff7a1a, emissiveMap: rockMap })); world.add(core);
  const chunks = parts.map((d, i) => {
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(d.p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(d.u, 2)); g.computeVertexNormals();
    const c = seeds[i].clone().multiplyScalar(R * .8); g.translate(-c.x, -c.y, -c.z);
    const m = new T.Group(), inner = new T.Mesh(g, molten); inner.scale.setScalar(.96);
    m.add(new T.Mesh(g, earth.globe.material), inner); world.add(m);
    return { m, c, v: V(), spin: V(Math.random() - .5, Math.random() - .5, Math.random() - .5) };
  });
  const shells = [];
  let broken = false;
  const restore = () => { broken = false; world.visible = false; earth.globe.visible = true; shells.forEach(o => { o.visible = true; }); };
  const shatter = () => { broken = true; world.visible = true; earth.globe.visible = false;
    shells.length = 0; G.children.forEach(o => { if (o.isMesh && o !== rock) { shells.push(o); o.visible = false; } });
    chunks.forEach(k => { k.m.position.copy(k.c); k.m.rotation.set(0, 0, 0);
      k.v.copy(k.c).normalize().multiplyScalar(.035 + Math.random() * .045 + .05 * Math.max(0, k.c.dot(hit) / (R * .8))).addScaledVector(hit, -.015); }); };
  const tex = new T.TextureLoader(), res = hd ? '-hd' : '';
  if (hd) tex.load('assets/planets/earth-hd.webp', t => { t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; earth.globe.material.map = t; earth.globe.material.needsUpdate = true; });
  G.add(new T.Mesh(new T.SphereGeometry(R * 1.002, 128, 96), new T.MeshStandardMaterial({ color: 0xffffff, alphaMap: tex.load(`assets/planets/earth-clouds${res}.webp`), transparent: true, depthWrite: false, roughness: 1 })));
  G.add(new T.Mesh(new T.SphereGeometry(R * 1.025, 96, 64), new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.BackSide,
    vertexShader: 'varying vec3 n,v;void main(){vec4 p=modelViewMatrix*vec4(position,1.);n=normalize(normalMatrix*normal);v=p.xyz;gl_Position=projectionMatrix*p;}',
    fragmentShader: 'varying vec3 n,v;void main(){float d=clamp(dot(normalize(n),normalize(v))/.22,0.,1.);gl_FragColor=vec4(.3,.55,1.,d*d*.8);}' })));
  const geo = new T.IcosahedronGeometry(.035, 20), p = geo.attributes.position, q = V();
  for (let i = 0; i < p.count; i++) { // Bennu-like top shape with rough ground
    q.fromBufferAttribute(p, i).normalize();
    const h = 1 + .16 * (1 - Math.abs(q.y)) ** 3 + .07 * Math.sin(q.x * 9) * Math.sin(q.y * 11) * Math.sin(q.z * 8) + .03 * Math.sin(q.x * 31 + q.y * 27) * Math.sin(q.z * 29);
    p.setXYZ(i, q.x * h * .035, q.y * h * .031, q.z * h * .035);
  }
  geo.computeVertexNormals();
  const rock = new T.Mesh(geo, new T.MeshStandardMaterial({ map: rockMap, color: 0x8c8c8c, roughness: 1, emissive: 0xff6a20, emissiveIntensity: 0 })); G.add(rock);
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
        const slow = step * (since < 6 ? .3 : .7); // slow motion just after the hit
        bits.forEach((b, i) => {
          const r = b.p.length();
          if (r >= R) { b.v.addScaledVector(b.p, -MU * slow / (r * r * r)); b.p.addScaledVector(b.v, slow); if (b.p.length() < R) b.p.setLength(R); }
          b.p.toArray(pos, i * 3);
        });
        eg.attributes.position.needsUpdate = true;
      }
      const a = look(2.2, 1.5, .5), b = look(1.15, .75, .15), c = look(1.7, -.5, .6);
      const at = a.lerp(b, ease((time - 3) / 3.5)).lerp(c, ease((time - 10) / 5));
      at.multiplyScalar(1 + .9 * ease((time - BREAK + 1) / 5)); at.applyAxisAngle(up, yaw).applyAxisAngle(side, pitch);
      earth.m.updateMatrixWorld();
      cam.position.copy(earth.m.localToWorld(at));
      cam.lookAt(earth.m.localToWorld(hit.clone().multiplyScalar(R * ease((time - 2) / 3) * (1 - ease((time - BREAK) / 3)))));
      caption.textContent = since < -1 ? 'Hypothetical planet-sized body approaches' : since < 0 ? 'Atmospheric entry: air heats to plasma' : since < 3 ? 'Impact: flash and shockwave' : since < 8 ? 'Ejecta fly on ballistic arcs and fall back' : time < BREAK ? 'Shock waves cross the whole planet' : 'The crust breaks and the molten interior is exposed';
      if (time > END) finish();
    },
  };
}
