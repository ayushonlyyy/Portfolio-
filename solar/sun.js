// The Sun: photosphere shader, corona, prominence loops, flares and coronal mass ejections.
// All activity here is an illustrative animation, not live or recorded solar data.
import { SUN_VERT, SUN_FRAG, CORONA_VERT, CORONA_FRAG, PLASMA_VERT, PLASMA_FRAG } from './shaders.js';

export function createSun(T, keep) {
  const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
  let seed = 5; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const onSphere = (lat, lon) => V(Math.cos(lat) * Math.cos(lon), Math.sin(lat), -Math.cos(lat) * Math.sin(lon));
  const D = Math.PI / 180;
  // active regions sit in two belts either side of the equator, as sunspots do
  const regions = [[17, 20], [-14, 75], [12, 160], [-21, 215], [24, 285], [-9, 330]].map(([la, lo]) => onSphere(la * D, lo * D));
  const spots = regions.map((r, i) => r.clone().multiplyScalar(.035 + .028 * ((i * 37) % 5) / 4));

  const group = new T.Group(), spin = new T.Group(); group.add(spin);
  const uniforms = { time: { value: 0 }, euv: { value: 0 }, aia: { value: null }, cut: { value: 0 }, cutA: { value: V() }, cutB: { value: V() },
    flare: { value: 0 }, flareDir: { value: regions[0].clone() }, spots: { value: spots } };
  const mesh = new T.Mesh(keep(new T.SphereGeometry(1, 192, 128)), keep(new T.ShaderMaterial({ vertexShader: SUN_VERT, fragmentShader: SUN_FRAG, uniforms })));
  spin.add(mesh);
  const maps = {};
  uniforms.setView = n => {
    uniforms.euv.value = n; if (!n) return;
    const w = [193, 171, 304][n - 1];
    uniforms.aia.value = maps[w] ||= keep(new T.TextureLoader().load(`assets/sun/aia${w}.jpg`, t => { t.needsUpdate = true; }));
    uniforms.aia.value.colorSpace = T.SRGBColorSpace; uniforms.aia.value.anisotropy = 8;
  };

  const corona = new T.Mesh(keep(new T.PlaneGeometry(2, 2)), keep(new T.ShaderMaterial({ vertexShader: CORONA_VERT, fragmentShader: CORONA_FRAG,
    transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    uniforms: { time: uniforms.time, size: { value: 3 }, R: { value: 1 }, power: { value: 1 } } })));
  corona.frustumCulled = false; corona.renderOrder = 4; group.add(corona);

  const plasma = (strength, tint, s) => keep(new T.ShaderMaterial({ vertexShader: PLASMA_VERT, fragmentShader: PLASMA_FRAG,
    transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    uniforms: { time: uniforms.time, seed: { value: s }, strength: { value: strength }, tint: { value: V(...tint) } } }));
  // a bundle of thin strands following a magnetic arch between two foot points
  function arch(centre, span, height, strands, thick, strength, tint, lean = 0) {
    const g = new T.Group();
    const side = V().crossVectors(centre, V(.3, 1, .2)).normalize(), other = V().crossVectors(centre, side);
    const along = side.clone().multiplyScalar(Math.cos(lean)).addScaledVector(other, Math.sin(lean));
    const across = V().crossVectors(centre, along);
    for (let s = 0; s < strands; s++) {
      const w = span * (.75 + rnd() * .5), h = height * (.6 + rnd() * .6), off = (rnd() - .5) * span * .7, pts = [];
      for (let i = 0; i <= 24; i++) {
        const t = i / 24, a = (t - .5) * w;
        const p = centre.clone().addScaledVector(along, a).addScaledVector(across, off * (.5 + .5 * Math.sin(t * Math.PI))).normalize();
        p.multiplyScalar(.998 + Math.sin(t * Math.PI) * h * (1 + .12 * Math.sin(t * 9 + s)));
        pts.push(p);
      }
      const geo = keep(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 48, thick * (.5 + rnd()), 5));
      g.add(new T.Mesh(geo, plasma(strength, tint, rnd())));
    }
    spin.add(g); return g;
  }
  const loops = regions.flatMap(r => Array.from({ length: 4 }, (_, k) => arch(r, .09 + k * .014 + rnd() * .05, .03 + k * .012 + rnd() * .03, 14, k ? .001 : .0016, k ? .6 : .75, [1, .42, .14], rnd() * 3)));
  // large quiescent prominences
  const proms = [[34, 120, .5, .2], [-42, 300, .36, .15], [8, 250, .22, .11]].map(([la, lo, span, h], i) =>
    arch(onSphere(la * D, lo * D), span, h, 26, .0024, .5, [.95, .2, .1], i));

  // flare arcade, re-used by every flare
  let arcade = null, flareT = -1;
  const events = [];
  // coronal mass ejection particles
  const N = 6000, cmeGeo = keep(new T.BufferGeometry()), cmePos = new Float32Array(N * 3), cmeCol = new Float32Array(N * 3);
  cmeGeo.setAttribute('position', new T.BufferAttribute(cmePos, 3)); cmeGeo.setAttribute('color', new T.BufferAttribute(cmeCol, 3));
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
  const grad = x.createRadialGradient(32, 32, 0, 32, 32, 32); grad.addColorStop(0, '#fff'); grad.addColorStop(.4, '#fff5'); grad.addColorStop(1, '#fff0');
  x.fillStyle = grad; x.fillRect(0, 0, 64, 64);
  const cme = new T.Points(cmeGeo, keep(new T.PointsMaterial({ size: .06, map: keep(new T.CanvasTexture(c)), vertexColors: true, transparent: true, depthWrite: false, blending: T.AdditiveBlending })));
  cme.visible = false; cme.frustumCulled = false; spin.add(cme);
  const seeds = Array.from({ length: N }, () => [rnd(), rnd() * 6.283, (rnd() + rnd() + rnd() - 1.5), (rnd() + rnd() + rnd() - 1.5), (rnd() + rnd() + rnd() - 1.5), rnd()]);
  let cmeT = -1, cmeDir = V(), cmeU = V(), cmeW = V(), next = 14;

  function flare(region) {
    const k = region ?? Math.floor(Math.random() * regions.length);
    uniforms.flareDir.value.copy(regions[k]); flareT = 0;
    if (arcade) { spin.remove(arcade); arcade.children.forEach(m => { m.geometry.dispose(); m.material.dispose(); }); }
    arcade = arch(regions[k], .15, .09, 22, .0022, 1.4, [1, .55, .25], 1.2);
    events.forEach(f => f('flare', k));
  }
  function eject(region) {
    const k = region ?? Math.floor(Math.random() * regions.length);
    cmeDir.copy(regions[k]); cmeU.crossVectors(cmeDir, V(0, 1, 0)).normalize(); cmeW.crossVectors(cmeDir, cmeU);
    cmeT = 0; flare(k); dispatchEvent(new Event('solar-cme')); events.forEach(f => f('cme', k));
  }

  let wait = 4, count = 0; // flares fire by themselves; every third one throws a mass ejection
  function update(dt, time, R, camera) {
    if ((wait -= dt) < 0) { wait = 7 + Math.random() * 8; if (++count % 3) flare(); else eject(); }
    uniforms.time.value = time;
    spin.scale.setScalar(R);
    corona.material.uniforms.R.value = R; corona.material.uniforms.size.value = R * 4.5;
    corona.material.uniforms.power.value = uniforms.cut.value ? .25 : uniforms.euv.value ? .4 : .68;
    // the cross-section hides the loops
    loops.forEach(l => { l.visible = !uniforms.cut.value; }); proms.forEach(l => { l.visible = !uniforms.cut.value; });
    if (flareT >= 0) {
      flareT += dt;
      // fast rise, slow decay
      const e = flareT < 1.6 ? flareT / 1.6 : Math.exp(-(flareT - 1.6) / 5);
      uniforms.flare.value = e * 1.4;
      if (arcade) { const grow = Math.min(1, flareT / 5); arcade.scale.setScalar(1 + grow * .012); arcade.children.forEach(m => { m.material.uniforms.strength.value = 1.5 * Math.min(1, flareT / 1.2) * Math.exp(-Math.max(0, flareT - 4) / 6); }); }
      if (flareT > 25) { flareT = -1; uniforms.flare.value = 0; arcade.visible = false; }
    }
    if (cmeT >= 0) {
      cmeT += dt;
      const t = cmeT, out = .02 + t * .11 + t * t * .006, width = .05 + out * .55, fade = Math.min(1, t / 1.2) * Math.max(0, 1 - t / 16);
      cme.visible = true; cme.material.size = R * (.028 + out * .012);
      seeds.forEach(([u, v, jx, jy, jz, kind], i) => {
        let along, across, depth, col;
        if (kind < .68) { // twisted flux rope: an arch whose legs stay rooted
          const a = u * Math.PI, ringR = width * .22 * Math.sin(a) + .012, tw = v + a * 5 - t * 1.6;
          along = 1 + Math.sin(a) * out + Math.sin(tw) * ringR;
          across = Math.cos(a) * width * .75 + Math.cos(tw) * ringR * .6;
          depth = Math.cos(tw) * ringR + jz * ringR * .5;
          col = [1, .5 + .25 * Math.sin(tw), .24];
        } else { // leading front
          const spread = Math.sqrt(u) * .75, lead = out * 1.32 * Math.cos(spread * .9);
          along = 1 + lead + jx * .035 * (1 + out);
          across = Math.cos(v) * spread * lead * .9; depth = Math.sin(v) * spread * lead * .9;
          col = [.55, .42, .35];
        }
        const j = .012 + out * .03;
        cmePos[i * 3] = cmeDir.x * along + cmeU.x * across + cmeW.x * depth + jx * j;
        cmePos[i * 3 + 1] = cmeDir.y * along + cmeU.y * across + cmeW.y * depth + jy * j;
        cmePos[i * 3 + 2] = cmeDir.z * along + cmeU.z * across + cmeW.z * depth + jz * j;
        const f = fade * .48; cmeCol[i * 3] = col[0] * f; cmeCol[i * 3 + 1] = col[1] * f; cmeCol[i * 3 + 2] = col[2] * f;
      });
      cmeGeo.attributes.position.needsUpdate = cmeGeo.attributes.color.needsUpdate = true;
      if (cmeT > 16) { cmeT = -1; cme.visible = false; }
    }
  }
  return {
    group, spin, mesh, uniforms, regions, update, flare, eject,
    onEvent: f => events.push(f),
    // occasional spontaneous events while someone is watching the Sun
    watch(dt) { next -= dt; if (next <= 0 && flareT < 0 && cmeT < 0) { Math.random() < .3 ? eject() : flare(); next = 25 + Math.random() * 30; } },
    get busy() { return cmeT >= 0; },
  };
}
