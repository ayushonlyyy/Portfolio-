// Builds and animates the 3D scene. Positions are kept in JS doubles and drawn relative to the
// camera's target (floating origin), so true-scale views stay steady.
import { addAurora } from './aurora.js';
import { ALL, BODIES, MOONS, COMETS, byId, AU } from './data.js';
import { planetPosition, cometPosition, orientation, moonEcliptic, elements, orbitPoint, J2000 } from './physics.js';
import { BODY_VERT, BODY_FRAG, AIR_VERT, AIR_FRAG, RING_VERT, RING_FRAG, BELT_VERT, BELT_FRAG, CUT_VERT, CUT_FRAG } from './shaders.js';
import { LAYERS } from './layers.js';
import { createSun } from './sun.js';
import { CRAFT, craftPosition, craftModel } from './voyager.js';

const UNIT = 100; // scene units per au in linear modes
export const MODES = {
  explorer: { label: 'Explorer', note: 'Distances and sizes are both compressed so every world is visible. Not to scale.' },
  distance: { label: 'True distances', note: 'Orbit spacing is to scale. Worlds are enlarged many times so you can find them.' },
  true: { label: 'True scale', note: 'Sizes and distances are both to scale. Planets are specks: use the labels to travel.' },
};

// air: [top as fraction of radius, scale height fraction, rayleigh rgb, haze rgb, strength]
const AIR = {
  venus: [1.035, .007, [2.2, 1.9, 1.2], [.9, .75, .45], .75], earth: [1.028, .0046, [.85, 1.9, 4.6], [.12, .12, .12], 1.1],
  mars: [1.025, .005, [1.5, .95, .65], [.3, .2, .12], .45], jupiter: [1.012, .0022, [.9, 1.1, 1.5], [.2, .17, .13], .5],
  saturn: [1.012, .0024, [1.3, 1.15, .9], [.2, .17, .12], .45], uranus: [1.018, .0035, [.7, 1.7, 2.2], [.1, .12, .12], .6],
  neptune: [1.018, .0035, [.6, 1.3, 3.0], [.08, .1, .14], .7], pluto: [1.07, .012, [.35, .6, 1.2], [.03, .04, .06], .45],
  titan: [1.12, .022, [1.8, 1.15, .5], [.7, .42, .15], .55],
};
const BUMP = { earth: .9, moon: 1.3, mars: 1.1, mercury: 1.0, venus: .25, pluto: .9, charon: .9, ceres: .8 };

export function createWorld(T, renderer, images, { lite = false } = {}) {
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(40, 1, .001, 1e6);
  const aniso = Math.min(lite ? 4 : 16, renderer.capabilities.getMaxAnisotropy());
  const disposables = new Set(), keep = x => (disposables.add(x), x);
  const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);

  const texture = (bitmap, { srgb = true, wrap = true } = {}) => {
    const t = new T.Texture(bitmap);
    t.flipY = false; t.colorSpace = srgb ? T.SRGBColorSpace : T.NoColorSpace; t.anisotropy = aniso;
    if (wrap) t.wrapS = T.RepeatWrapping;
    t.needsUpdate = true; return keep(t);
  };
  const DATA = /normal|water|clouds/;
  const tex = {};
  for (const [name, bmp] of Object.entries(images)) tex[name] = texture(bmp, { srgb: !DATA.test(name), wrap: !/ring/.test(name) });

  const sphere = keep(new T.SphereGeometry(1, lite ? 96 : 160, lite ? 64 : 100)), smallSphere = keep(new T.SphereGeometry(1, lite ? 48 : 72, lite ? 32 : 48));
  const shared = { sunPos: { value: V() }, fill: { value: 0 } };
  let mode = 'explorer';

  const visRadius = b => {
    if (mode === 'true') return b.r / AU * UNIT;
    if (b.id === 'sun') return mode === 'explorer' ? 8.3 : 3.6;
    const r = Math.max(.045, .0026 * b.r ** .6);
    return mode === 'explorer' ? r : r * .45;
  };
  const mapHelio = (p, out) => { // au (scene axes) → scene units
    const r = Math.hypot(p[0], p[1], p[2]) || 1e-9, d = mode === 'explorer' ? 22 * r ** .55 : r * UNIT;
    return out.set(p[0] / r * d, p[1] / r * d, p[2] / r * d);
  };
  const moonDistance = m => {
    const p = byId[m.parent];
    if (mode === 'true') return m.a / AU * UNIT;
    if (mode === 'distance') return m.a / p.r * visRadius(p);
    return visRadius(p) * (1.5 + .72 * Math.sqrt(m.a / p.r));
  };

  let craft = null;
  // ---------- bodies ----------
  const bodies = {};
  const material = (b, extraUniforms, defines) => keep(new T.ShaderMaterial({
    vertexShader: BODY_VERT, fragmentShader: BODY_FRAG, defines,
    uniforms: {
      sunPos: shared.sunPos, fill: shared.fill, center: { value: V() }, pole: { value: V(0, 1, 0) },
      occ: { value: [0, 1, 2, 3].map(() => new T.Vector4()) }, limb: { value: 0 }, lunar: { value: 0 }, opacity: { value: 1 },
      cut: { value: 0 }, cutA: { value: V() }, cutB: { value: V() }, ...extraUniforms,
    },
  }));

  function addBody(b) {
    const map = tex[b.id];
    const uniforms = { map: { value: map } }, defines = {};
    const giant = /jupiter|saturn|uranus|neptune|venus|titan/.test(b.id);
    if (tex[b.id + '-normal']) { defines.NORMALS = ''; uniforms.normalMap = { value: tex[b.id + '-normal'] }; uniforms.bump = { value: BUMP[b.id] || 1 }; }
    if (b.id === 'earth') {
      defines.EARTH = ''; uniforms.nightMap = { value: tex['earth-night'] }; uniforms.waterMap = { value: tex['earth-water'] };
      uniforms.cloudMap = { value: tex['earth-clouds'] }; uniforms.cloudShift = { value: 0 };
    }
    if (b.id === 'saturn') { defines.RINGED = ''; Object.assign(uniforms, { ringMap: { value: tex['saturn-ring'] }, ringIn: { value: 1 }, ringOut: { value: 2 } }); }
    const mat = material(b, uniforms, defines);
    mat.uniforms.limb.value = giant ? 1 : 0;
    if (b.id === 'venus') uniforms.bump && (uniforms.bump.value = 0); mat.uniforms.lunar.value = giant || b.id === 'earth' ? 0 : .85;
    const group = new T.Group(), spin = new T.Group(), mesh = new T.Mesh(b.r > 2000 || b.id === 'pluto' ? sphere : smallSphere, mat);
    spin.add(mesh); group.add(spin); scene.add(group);
    const o = bodies[b.id] = { radar: b.id === 'venus' ? tex['venus-surface'] : null, data: b, group, spin, mesh, mat, pos: V(), r: 1, pole: V(0, 1, 0), visible: true };
    mesh.userData.id = b.id;
    const air = AIR[b.id];
    if (air) {
      const [top, H, beta, mie, strength] = air;
      o.air = new T.Mesh(smallSphere, keep(new T.ShaderMaterial({ vertexShader: AIR_VERT, fragmentShader: AIR_FRAG, defines: { STEPS: lite ? 5 : 8 },
        transparent: true, depthWrite: false, blending: T.AdditiveBlending,
        uniforms: { sunPos: shared.sunPos, center: mat.uniforms.center, R: { value: 1 }, Rt: { value: top }, H: { value: H },
          beta: { value: V(...beta) }, mie: { value: V(...mie) }, strength: { value: strength } } })));
      o.airTop = top; group.add(o.air);
    }
    if (b.id === 'earth') {
      addAurora(T, mesh);
      o.clouds = new T.Mesh(sphere, material(b, { map: { value: tex['earth-clouds'] }, cloudShift: uniforms.cloudShift }, { CLOUDS: '' }));
      o.clouds.material.uniforms.center = mat.uniforms.center; o.clouds.material.transparent = true; o.clouds.material.depthWrite = false;
      o.clouds.renderOrder = 1; o.air.renderOrder = 2; spin.add(o.clouds);
    }
    if (b.id === 'saturn') addRing(o, 'saturn-ring', 74500 / 60268, 140300 / 60268, [1.05, 1, .94], 1);
    if (b.id === 'uranus') addRing(o, 'uranus-ring', 41660 / 25559, 51800 / 25559, [.75, .78, .8], 1);
    return o;
  }
  function addRing(o, name, inner, outer, tint, gain) {
    const g = keep(new T.RingGeometry(inner, outer, 256, 4));
    const m = keep(new T.ShaderMaterial({ vertexShader: RING_VERT, fragmentShader: RING_FRAG, side: T.DoubleSide, transparent: true, depthWrite: false,
      uniforms: { map: { value: tex[name] }, sunPos: shared.sunPos, fill: shared.fill, center: o.mat.uniforms.center, pole: o.mat.uniforms.pole,
        tint: { value: V(...tint) }, inner: { value: inner }, outer: { value: outer }, R: { value: 1 }, gain: { value: gain } } }));
    const ring = new T.Mesh(g, m); ring.rotation.x = -Math.PI / 2; ring.renderOrder = 3;
    o.ring = ring; o.ringIn = inner; o.ringOut = outer; o.group.add(ring); // oriented with the pole, not spun
    o.ringHolder = new T.Group(); o.ringHolder.add(ring); o.group.add(o.ringHolder);
  }
  [...BODIES.filter(b => b.id !== 'sun'), ...MOONS].forEach(addBody);

  const sun = createSun(T, keep);
  scene.add(sun.group);
  bodies.sun = { data: byId.sun, group: sun.group, mesh: sun.mesh, mat: sun.mesh.material, pos: V(), r: 8.3, pole: V(0, 1, 0), visible: true };
  sun.mesh.userData.id = 'sun';

  // ---------- sky ----------
  const skyMat = keep(new T.MeshBasicMaterial({ map: tex.milkyway, side: T.BackSide, depthTest: false, depthWrite: false, color: new T.Color(1.5, 1.5, 1.6) }));
  const sky = new T.Mesh(smallSphere, skyMat); sky.renderOrder = -10; sky.frustumCulled = false; sky.rotation.x = 60 * Math.PI / 180; sky.scale.setScalar(5e4); scene.add(sky);
  {
    const n = lite ? 1800 : 4200, pos = new Float32Array(n * 3), col = new Float32Array(n * 3), tint = new T.Color();
    let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < n; i++) {
      const u = rnd() * 2 - 1, a = rnd() * 6.2832, s = Math.sqrt(1 - u * u), mag = .12 + rnd() ** 7 * .95;
      pos.set([s * Math.cos(a) * 4e4, u * 4e4, s * Math.sin(a) * 4e4], i * 3);
      tint.setHSL(rnd() < .5 ? .6 : .09, rnd() * .45, .8);
      col.set([tint.r * mag, tint.g * mag, tint.b * mag], i * 3);
    }
    const g = keep(new T.BufferGeometry()); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('color', new T.BufferAttribute(col, 3));
    const stars = new T.Points(g, keep(new T.PointsMaterial({ size: 1.5, sizeAttenuation: false, vertexColors: true, depthWrite: false, transparent: true, blending: T.AdditiveBlending })));
    stars.renderOrder = -9; stars.frustumCulled = false; scene.add(stars); sky.userData.stars = stars;
  }

  // ---------- orbit lines ----------
  const orbitGroup = new T.Group(); scene.add(orbitGroup);
  const lines = [];
  const line = (color, opacity, n) => {
    const g = keep(new T.BufferGeometry()); g.setAttribute('position', new T.BufferAttribute(new Float32Array(n * 3), 3));
    const l = new T.Line(g, keep(new T.LineBasicMaterial({ color, transparent: true, opacity, depthWrite: false }))); l.frustumCulled = false; return l;
  };
  const planets = BODIES.filter(b => b.el);
  for (const b of planets) { const l = line(b.id === 'pluto' ? 0x8c7a66 : 0x6c85a6, .34, 721); orbitGroup.add(l); lines.push({ id: b.id, l }); }
  for (const c of COMETS) { const l = line(0x5f9d9a, .25, 721); orbitGroup.add(l); lines.push({ comet: c, l }); }
  let linesJd = 0;
  function buildLines(jd) {
    linesJd = jd; const p = [0, 0, 0], v = V();
    for (const { id, comet, l } of lines) {
      const a = l.geometry.attributes.position, D = Math.PI / 180;
      const o = id ? elements(id, jd) : { a: comet.a, e: comet.e, i: comet.i * D, node: comet.node * D, peri: comet.peri * D };
      // start the loop at the body so the polyline passes exactly through it
      for (let k = 0; k <= 720; k++) { mapHelio(orbitPoint(o.a, o.e, o.i, o.node, o.peri, k / 720 * 6.283185307, p), v); a.setXYZ(k, v.x, v.y, v.z); }
      a.needsUpdate = true;
    }
  }
  const moonLines = MOONS.map(m => { const l = line(0x8fa3bb, .28, 193); scene.add(l); return { m, l }; });

  // ---------- belts ----------
  let seed = 11; const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647, gauss = () => rnd() + rnd() + rnd() - 1.5;
  const beltMats = [];
  function belt(count, make, color, opacity, size) {
    if (lite) count = Math.round(count * .4);
    const orb = new Float32Array(count * 4), orb2 = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const [a, e, inc, node, peri, M] = make(i);
      orb.set([a, e, inc, node], i * 4); orb2.set([peri, M, .01720209895 / a ** 1.5], i * 3);
    }
    const g = keep(new T.BufferGeometry());
    g.setAttribute('position', new T.BufferAttribute(new Float32Array(count * 3), 3));
    g.setAttribute('orb', new T.BufferAttribute(orb, 4)); g.setAttribute('orb2', new T.BufferAttribute(orb2, 3));
    const m = keep(new T.ShaderMaterial({ vertexShader: BELT_VERT, fragmentShader: BELT_FRAG, transparent: true, depthWrite: false,
      uniforms: { days: { value: 0 }, linear: { value: 0 }, unit: { value: UNIT }, pix: { value: 1 }, size: { value: size }, color: { value: new T.Color(color) }, opacity: { value: opacity } } }));
    const p = new T.Points(g, m); p.frustumCulled = false; scene.add(p); beltMats.push(m); return p;
  }
  const angle = () => rnd() * 6.283185;
  const gaps = [2.502, 2.825, 2.958, 3.279]; // Kirkwood gaps (resonances with Jupiter)
  const asteroids = belt(9000, () => { let a; do { a = 2.7 + gauss() * .48; } while (a < 2.08 || a > 3.45 || gaps.some(g => Math.abs(a - g) < .028));
    return [a, Math.abs(gauss()) * .12, Math.abs(gauss()) * .2, angle(), angle(), angle()]; }, 0xa79a8a, .75, .8);
  const trojans = belt(1400, i => { // cluster around Jupiter's L4 and L5 points
    const node = angle(), peri = angle(), lead = (i % 2 ? 60 : -60) * Math.PI / 180;
    const L = 34.396 * Math.PI / 180 + lead + gauss() * .28;
    return [5.203 + gauss() * .09, Math.abs(gauss()) * .07, Math.abs(gauss()) * .28, node, peri, L - node - peri]; }, 0x8d8175, .7, .8);
  const kuiper = belt(8000, i => i % 5 === 0
    ? [39.4 + gauss() * .25, .1 + rnd() * .18, Math.abs(gauss()) * .3, angle(), angle(), angle()] // plutinos
    : i % 11 === 0 ? [50 + rnd() * 35, .3 + rnd() * .25, Math.abs(gauss()) * .45, angle(), angle(), angle()] // scattered disc
      : [42.2 + rnd() * 5.3, Math.abs(gauss()) * .09, Math.abs(gauss()) * .14, angle(), angle(), angle()], 0x93a6bd, .6, .7);
  const belts = [asteroids, trojans, kuiper];

  // ---------- comets ----------
  const dot = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
    const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, '#fff'); g.addColorStop(.35, '#fff6'); g.addColorStop(1, '#fff0');
    x.fillStyle = g; x.fillRect(0, 0, 64, 64); const t = keep(new T.CanvasTexture(c)); return t; })();
  const comets = COMETS.map(c => {
    const make = (n, color, size) => {
      const g = keep(new T.BufferGeometry()), p = new Float32Array(n * 3), col = new Float32Array(n * 3), base = new T.Color(color), seeds = [];
      for (let i = 0; i < n; i++) { const u = rnd() ** 1.6; seeds.push([u, gauss(), gauss(), gauss()]); const f = (1 - u) ** 2 * .22; col.set([base.r * f, base.g * f, base.b * f], i * 3); }
      g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('color', new T.BufferAttribute(col, 3));
      const pts = new T.Points(g, keep(new T.PointsMaterial({ size, sizeAttenuation: false, map: dot, vertexColors: true, transparent: true, depthWrite: false, blending: T.AdditiveBlending })));
      pts.frustumCulled = false; scene.add(pts); return { pts, seeds };
    };
    const coma = new T.Sprite(keep(new T.SpriteMaterial({ map: dot, color: 0xbfe6dd, transparent: true, depthWrite: false, blending: T.AdditiveBlending, sizeAttenuation: false })));
    scene.add(coma);
    return { c, coma, ion: make(1100, 0x7fb4ff, 4), dust: make(1700, 0xe8d3ad, 5), pos: V(), au: [0, 0, 0] };
  });

  // ---------- Earth's magnetic field (schematic) ----------
  const field = new T.Group(); field.visible = false; bodies.earth.group.add(field);
  for (const Ls of [1.8, 2.7, 4]) for (let k = 0; k < 10; k++) {
    const phi = k / 10 * 6.283, max = Math.acos(Math.sqrt(1 / Ls)), pts = [];
    for (let i = 0; i <= 60; i++) { const lat = -max + 2 * max * i / 60, r = Ls * Math.cos(lat) ** 2;
      pts.push(V(r * Math.cos(lat) * Math.cos(phi), r * Math.sin(lat), r * Math.cos(lat) * Math.sin(phi))); }
    const l = new T.Line(keep(new T.BufferGeometry().setFromPoints(pts)), keep(new T.LineBasicMaterial({ color: 0x66c8ff, transparent: true, opacity: .4, depthWrite: false })));
    field.add(l);
  }

  // ---------- Voyager spacecraft ----------
  const craftLines = new T.Group(); scene.add(craftLines);
  const sunLight = new T.DirectionalLight(0xfff4e0, 2.2), skyLight = new T.HemisphereLight(0x9fb4d8, 0x1a1410, .9);
  scene.add(sunLight, sunLight.target, skyLight);
  craft = CRAFT.map(c => {
    const group = craftModel(T, keep); scene.add(group);
    group.rotation.set(c.id === 'voyager1' ? .5 : -.35, c.id === 'voyager1' ? .7 : 2.4, .25);
    const path = line(c.id === 'voyager1' ? 0xd9b45c : 0x5cc7d9, .55, 600); craftLines.add(path);
    const o = bodies[c.id] = { data: c, group, pos: V(), r: 1, pole: V(0, 1, 0), mesh: group, visible: false };
    return { c, o, path };
  });
  const craftPath = (jd) => {
    const p = [0, 0, 0], v = V();
    for (const { c, path } of craft) {
      const a = path.geometry.attributes.position, start = c.nodes[0][0], end = Math.max(jd, start);
      for (let k = 0; k < 600; k++) {
        // more samples near the planets, fewer far out
        const t = start + (end - start) * (k / 599) ** 2.2;
        craftPosition(c, t, p); mapHelio(p, v); a.setXYZ(k, v.x, v.y, v.z);
      }
      a.needsUpdate = true;
    }
  };
  let craftJd = -1e9;
  function placeCraft(jd, origin) {
    if (Math.abs(jd - craftJd) > 20) { craftJd = jd; craftPath(jd); }
    craftLines.position.copy(origin).negate(); craftLines.visible = flags.craft && flags.orbits;
    for (const { c, o } of craft) {
      const launched = craftPosition(c, jd, tmpA);
      o.visible = !!launched && flags.craft;
      if (launched) mapHelio(tmpA, o.pos);
      o.r = mode === 'explorer' ? 1.1 : mode === 'distance' ? .6 : .02;
      o.group.position.copy(o.pos).sub(origin); o.group.scale.setScalar(o.r);
      o.group.visible = o.visible;
    }
    sunLight.position.copy(origin).negate().normalize(); sunLight.target.position.set(0, 0, 0);
  }

  // ---------- cross-section ----------
  let cutState = null;
  const cutGeo = keep(new T.CircleGeometry(1, 96, -Math.PI / 2, Math.PI));
  // pictures for the rocky layers, fetched the first time a world is cut open
  let cutTex = null;
  const cutPictures = () => cutTex ||= (() => {
    const ready = { value: 0 }, loader = new T.TextureLoader(); let n = 0;
    const list = ['crust', 'mantle', 'outercore', 'innercore'].map(name => keep(loader.load(`assets/interior/${name}.jpg`, () => { if (++n === 4) ready.value = 1; })));
    list.forEach(t => { t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.MirroredRepeatWrapping; t.anisotropy = aniso; });
    return { list, ready };
  })();
  const ROCKY = ['mercury', 'venus', 'earth', 'moon', 'mars'];
  const picture = (id, l) => !ROCKY.includes(id) ? -1 : /^Crust$/.test(l.name) ? 0 : /antle/.test(l.name) ? 1 : /Inner core/.test(l.name) ? 3 : /core|Core/.test(l.name) ? 2 : -1;
  // a true-to-scale crust is under a pixel wide, so it is drawn a little thicker
  const shownRadius = (id, layers, i) => ROCKY.includes(id) && i === 1 && layers[1].r > .95 ? .95 : layers[i]?.r ?? 0;
  function setCut(id, on) {
    if (cutState) {
      const o = bodies[cutState.id];
      o.mat.uniforms.cut.value = 0; if (o.clouds) o.clouds.visible = true; if (o.air) o.air.visible = true;
      cutState.faces.forEach(f => { o.mesh.remove(f); f.material.dispose(); }); cutState = null;
    }
    if (!on || !LAYERS[id]) return;
    const o = bodies[id], layers = LAYERS[id];
    o.mesh.updateWorldMatrix(true, false);
    const local = o.mesh.worldToLocal(camera.position.clone()), phi = Math.atan2(local.z, local.x) + .15;
    const dir = a => V(Math.cos(a), 0, Math.sin(a));
    o.mat.uniforms.cut.value = 1; o.mat.uniforms.cutA.value.copy(dir(phi + Math.PI / 4)); o.mat.uniforms.cutB.value.copy(dir(phi - Math.PI / 4));
    if (o.clouds) o.clouds.visible = false; if (o.air) o.air.visible = false;
    const colors = [0, 1, 2, 3, 4].map(i => new T.Color(layers[i]?.color || '#000'));
    // how each layer is drawn: 0 crust, 1 mantle, 2 liquid, 3 solid core, 4 gas, 5 glowing solar interior
    const kind = l => /Radiative|^Core$/.test(l.name) && id === 'sun' ? 5 : /Convective|envelope|Molecular/.test(l.name) ? (id === 'sun' ? 2 : 4)
      : /liquid|Liquid|ocean|Metallic|Fluid/.test(l.name) ? 2 : /[Cc]ore/.test(l.name) ? 3 : /[Mm]antle/.test(l.name) && !/Crust/.test(l.name) ? 1 : /Crust and/.test(l.name) ? 1 : 0;
    const pics = cutPictures();
    const uniforms = { ready: pics.ready, tCrust: { value: pics.list[0] }, tMantle: { value: pics.list[1] }, tOuter: { value: pics.list[2] }, tInner: { value: pics.list[3] },
      photo: { value: [0, 1, 2, 3, 4].map(i => layers[i] ? picture(id, layers[i]) : -1) }, time: { value: 0 }, kind: { value: [0, 1, 2, 3, 4].map(i => layers[i] ? kind(layers[i]) : 0) }, colors: { value: colors }, radii: { value: [0, 1, 2, 3, 4].map(i => shownRadius(id, layers, i)) }, count: { value: layers.length }, hi: { value: -1 } };
    const faces = [phi - Math.PI / 4, phi + Math.PI / 4].map(a => {
      const f = new T.Mesh(cutGeo, new T.ShaderMaterial({ vertexShader: CUT_VERT, fragmentShader: CUT_FRAG, uniforms, side: T.DoubleSide }));
      f.rotation.y = -a; o.mesh.add(f); return f;
    });
    cutState = { id, faces, uniforms, jd: null };
  }

  // ---------- per frame ----------
  const tmpA = [0, 0, 0], tmpV = V(), basis = new T.Matrix4(), qa = new T.Quaternion();
  const poleQuat = (o, pole, meridian, target) => {
    const y = V(...pole).normalize(), x = V(...meridian); x.addScaledVector(y, -x.dot(y)).normalize();
    const z = V().crossVectors(x, y); basis.makeBasis(x, y, z); target.quaternion.setFromRotationMatrix(basis);
    o.pole.copy(y);
  };
  const flags = { orbits: true, belts: true, comets: true, craft: true };
  let focusId = null;

  function moonOffset(m, jd, out) {
    const p = bodies[m.parent], d = moonDistance(m);
    if (m.id === 'moon') { const e = moonEcliptic(jd); return out.set(...e.dir).multiplyScalar(d * (mode === 'true' ? e.r / m.a : 1)); }
    const e1 = V().crossVectors(p.pole, V(0, 0, 1)).normalize(), e2 = V().crossVectors(p.pole, e1);
    const phase = m.name.length * 1.7 + m.a % 6, sense = m.parent === 'uranus' ? -1 : 1;
    const th = phase + sense * 2 * Math.PI * (jd - J2000) / m.per, inc = m.inc * Math.PI / 180;
    // tilt the orbit plane about e1
    const e2i = e2.clone().multiplyScalar(Math.cos(inc)).addScaledVector(p.pole, Math.sin(inc));
    return out.copy(e1).multiplyScalar(Math.cos(th) * d).addScaledVector(e2i, Math.sin(th) * d);
  }

  function updatePositions(jd) {
    for (const { c, o } of craft || []) if (craftPosition(c, jd, tmpA)) mapHelio(tmpA, o.pos);
    bodies.sun.pos.set(0, 0, 0);
    for (const b of planets) mapHelio(planetPosition(b.id, jd, tmpA), bodies[b.id].pos);
    for (const b of BODIES) {
      const o = bodies[b.id], or = orientation(b, jd);
      poleQuat(o, or.pole, or.meridian, b.id === 'sun' ? sun.spin : o.spin);
      o.r = visRadius(b);
    }
    for (const m of MOONS) {
      const o = bodies[m.id], p = bodies[m.parent];
      moonOffset(m, jd, tmpV); o.pos.copy(p.pos).add(tmpV); o.r = visRadius(m);
      const toParent = tmpV.clone().negate().normalize(); // tidally locked: same face inward
      let up = p.pole.clone(); if (m.parent === 'uranus') up.negate(); if (m.per < 0) up.negate();
      if (m.id === 'moon') up = V(...orientation({ pole: [270, 66.54], w0: 0, wd: 0 }, jd).pole);
      poleQuat(o, up.toArray(), toParent.toArray(), o.spin);
    }
  }

  function update(jd, origin, realDt, time, focus) {
    focusId = focus;
    if (cutState) cutState.uniforms.time.value = time;
    placeCraft(jd, origin);
    if (Math.abs(jd - linesJd) > 3650) buildLines(jd);
    shared.sunPos.value.copy(origin).negate();
    orbitGroup.position.copy(origin).negate(); orbitGroup.visible = flags.orbits;
    const sys = focus && (byId[focus]?.parent || focus);
    for (const b of ALL) {
      if (b.id === 'sun') continue;
      const o = bodies[b.id], R = o.r, moon = !!b.parent;
      o.group.position.copy(o.pos).sub(origin);
      // moons of distant systems are not drawn (they would be sub-pixel)
      o.group.visible = !moon || camera.position.distanceTo(o.group.position) < Math.max(o.r * 900, moonDistance(b) * 14);
      const oblate = b.polarR ? b.polarR / b.eqR : 1;
      o.mesh.scale.set(R, R * oblate, R);
      o.mat.uniforms.center.value.copy(o.group.position); o.mat.uniforms.pole.value.copy(o.pole);
      if (o.air) { o.air.scale.setScalar(R * o.airTop); o.air.material.uniforms.R.value = R * (oblate < 1 ? (1 + oblate) / 2 : 1); o.air.material.uniforms.Rt.value = o.air.material.uniforms.R.value * o.airTop; o.air.material.uniforms.H.value = R * AIR[b.id][1]; }
      if (o.clouds) { o.clouds.scale.setScalar(R * 1.004); o.mat.uniforms.cloudShift.value = (time * .00012) % 1; }
      if (o.ring) {
        o.ring.scale.setScalar(R); o.ringHolder.quaternion.setFromUnitVectors(tmpV.set(0, 1, 0), o.pole);
        o.ring.material.uniforms.R.value = R * oblate ** .5; o.ring.material.uniforms.inner.value = o.ringIn; o.ring.material.uniforms.outer.value = o.ringOut;
        // the ring shader measures radius in the ring's own units
        if (o.mat.uniforms.ringIn) { o.mat.uniforms.ringIn.value = o.ringIn * R; o.mat.uniforms.ringOut.value = o.ringOut * R; }
      }
      const occ = o.mat.uniforms.occ.value;
      occ.forEach(v => v.set(0, 0, 0, 0));
      // eclipse shadows only where sizes and spacing are real
      if (mode === 'true' && (b.id === sys || b.parent === sys)) {
        const casters = moon ? [bodies[b.parent]] : MOONS.filter(m => m.parent === b.id).sort((x, y) => y.r - x.r).slice(0, 4).map(m => bodies[m.id]);
        casters.forEach((c, i) => { const p = tmpV.copy(c.pos).sub(origin); occ[i].set(p.x, p.y, p.z, c.r); });
      }
    }
    for (const { m, l } of moonLines) {
      l.visible = flags.orbits && sys === m.parent;
      if (!l.visible) continue;
      const a = l.geometry.attributes.position, p = bodies[m.parent], per = Math.abs(m.per);
      for (let k = 0; k <= 192; k++) { moonOffset(m, jd + per * k / 192, tmpV); a.setXYZ(k, tmpV.x, tmpV.y, tmpV.z); }
      a.needsUpdate = true; l.position.copy(p.pos).sub(origin);
    }
    // Sun
    sun.group.position.copy(origin).negate();
    sun.update(realDt, time, visRadius(byId.sun), camera);
    // belts
    belts.forEach(b => {
      b.visible = flags.belts; b.position.copy(origin).negate();
      const u = b.material.uniforms; u.days.value = jd - J2000; u.linear.value = mode === 'explorer' ? 0 : 1; u.pix.value = renderer.getPixelRatio();
    });
    // comets: tails grow near the Sun and point away from it
    for (const k of comets) {
      cometPosition(k.c, jd, k.au); mapHelio(k.au, k.pos);
      const r = Math.hypot(...k.au), activity = Math.max(0, Math.min(1, (4.5 - r) / 3.5));
      const here = tmpV.copy(k.pos).sub(origin);
      k.coma.position.copy(here); k.coma.scale.setScalar(.006 + .03 * activity); k.coma.visible = flags.comets;
      const away = k.pos.clone().normalize();
      cometPosition(k.c, jd - 12, tmpA);
      const lag = mapHelio(tmpA, V()).sub(k.pos).normalize();
      const len = (mode === 'explorer' ? 16 : 60) * activity;
      for (const [set, dustiness] of [[k.ion, 0], [k.dust, 1]]) {
        set.pts.visible = flags.comets && activity > .02;
        if (!set.pts.visible) continue;
        const a = set.pts.geometry.attributes.position, spread = dustiness ? .13 : .025;
        set.seeds.forEach(([u, x, y, z], i) => {
          const d = u * len * (dustiness ? .7 : 1), w = u * len * spread;
          a.setXYZ(i, here.x + away.x * d + lag.x * u * u * len * .45 * dustiness + x * w,
            here.y + away.y * d + lag.y * u * u * len * .45 * dustiness + y * w,
            here.z + away.z * d + lag.z * u * u * len * .45 * dustiness + z * w);
        });
        a.needsUpdate = true;
      }
    }
    // magnetic field: follows Earth's tilt, fixed schematic shape
    field.scale.setScalar(bodies.earth.r); field.quaternion.setFromUnitVectors(tmpV.set(0, 1, 0), bodies.earth.pole);
    sky.position.copy(camera.position); sky.userData.stars.position.copy(camera.position);
  }

  return {
    craft: CRAFT, scene, camera, bodies, comets, sun, texture, field, flags,
    get mode() { return mode; },
    setMode(m, jd) { mode = m; updatePositions(jd); buildLines(jd); craftJd = -1e9; },
    updatePositions, update, moonDistance, visRadius, mapHelio,
    setFill(v) { shared.fill.value = v; },
    setCut, get cut() { return cutState?.id; },
    highlightLayer(i) { if (cutState) cutState.uniforms.hi.value = i; },
    init(jd) { updatePositions(jd); buildLines(jd); placeCraft(jd, V()); },
    // swap a body's surface to a sharper set, and back
    detail(id, map, normal, clouds) {
      const o = bodies[id]; o.base ||= { map: o.mat.uniforms.map.value, normal: o.mat.uniforms.normalMap?.value, clouds: o.clouds?.material.uniforms.map.value };
      o.mat.uniforms.map.value = map; if (normal) o.mat.uniforms.normalMap.value = normal;
      if (clouds) { o.clouds.material.uniforms.map.value = clouds; o.mat.uniforms.cloudMap.value = clouds; }
    },
    restore(id) {
      const o = bodies[id]; if (!o.base) return;
      const u = o.mat.uniforms, drop = t => { t.dispose(); t.image.close?.(); disposables.delete(t); };
      if (u.map.value !== o.base.map) { drop(u.map.value); u.map.value = o.base.map; }
      if (o.base.normal && u.normalMap.value !== o.base.normal) { drop(u.normalMap.value); u.normalMap.value = o.base.normal; }
      if (o.clouds && o.clouds.material.uniforms.map.value !== o.base.clouds) { drop(o.clouds.material.uniforms.map.value); o.clouds.material.uniforms.map.value = o.base.clouds; u.cloudMap.value = o.base.clouds; }
    },
    dispose() {
      setCut(null, false);
      for (const d of disposables) { d.dispose?.(); if (d.isTexture) d.image?.close?.(); }
      disposables.clear(); scene.clear();
    },
  };
}
