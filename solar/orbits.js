// Places spacecraft, landing sites and two visitors in the live scene. Spacecraft orbits are illustrative
// (sizes and speed changed, real inclinations); Apophis and 3I/ATLAS use heliocentric elements from JPL.
const D = Math.PI / 180;
// name, model, host, size (body radii), eccentricity, inclination°, real period (min), colour, agency, launch, note
const CRAFT = [
  ['ISS', 'iss', 'earth', 1.18, 0, 51.6, 93, '#6fd3ff', 'NASA, Roscosmos, ESA, JAXA, CSA', '20 November 1998 (first module)', 'Crewed laboratory, about 400 km up.'],
  ['Tiangong', 'tiangong', 'earth', 1.27, 0, 41.5, 92, '#ff8a6b', 'CMSA (China)', '29 April 2021 (first module)', 'China’s crewed space station.'],
  ['Hubble', 'hubble', 'earth', 1.37, 0, 28.5, 95, '#ffd166', 'NASA, ESA', '24 April 1990', 'Ultraviolet, visible and near-infrared observatory.'],
  ['Fermi', 'fermi', 'earth', 1.48, 0, 25.6, 96, '#c59bff', 'NASA with partners', '11 June 2008', 'Surveys the gamma-ray sky.'],
  ['Chandra', 'chandra', 'earth', 2.9, .7, 60, 3810, '#7dffa0', 'NASA', '23 July 1999', 'X-ray observatory on a long, elliptical orbit. Its real tilt changes over the years.'],
  ['James Webb', 'webb', 'l2', 1.1, 0, 30, 262800, '#ffb347', 'NASA, ESA, CSA', '25 December 2021', 'Infrared telescope on a wide halo orbit around Sun–Earth L2.'],
  ['Roman', 'roman', 'l2', .7, 0, -30, 262800, '#ff7ad9', 'NASA', null, 'Wide-field infrared telescope designed for an orbit around Sun–Earth L2.'],
];
const SITES = [['Apollo 11', 'moon', .674, 23.473, 'apollo11.jpg', 'NASA · 20 July 1969 · Sea of Tranquility. First crewed Moon landing.'],
  ['Chandrayaan-3', 'moon', -69.37, 32.35, 'chandrayaan3.jpg', 'ISRO · 23 August 2023 · Vikram landed near the south pole.'],
  ['Perseverance', 'mars', 18.44, 77.45, 'perseverance.png', 'NASA · 18 February 2021 · Jezero crater. Studies rocks for signs of ancient life.']];
// name, q (AU), e, i, node, peri, perihelion time (JD), colour, shown from/to (JD), note
const VISITORS = [['Apophis', .92238 * (1 - .19115), .19115, 3.34, 203.904, 126.672, 2460719.353, '#ff5d5d', 2460719, 2461060, 'Passes about 32,000 km above Earth on 13 April 2029 and will not hit. The line is its orbit before that flyby; Earth’s gravity will then change it.'],
  ['3I/ATLAS', 1.35606, 6.13737, 175.113, 322.153, 128.012, 2460977.983, '#8fffe0', 2460700, 2461900, 'Interstellar comet, closest to the Sun on 29 October 2025 (1.36 AU). It is leaving the Solar System. Small non-gravitational forces are ignored.']];
function helio([, q, e, i, node, peri, tp], jd) {
  const a = q / Math.abs(1 - e), M = .01720209895 / a ** 1.5 * (jd - tp);
  let x, y;
  if (e < 1) { let E = M; for (let k = 0; k < 12; k++) E -= (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E)); x = a * (Math.cos(E) - e); y = a * Math.sqrt(1 - e * e) * Math.sin(E); }
  else { let H = Math.asinh(M / e); for (let k = 0; k < 30; k++) H -= (e * Math.sinh(H) - H - M) / (e * Math.cosh(H) - 1); x = a * (e - Math.cosh(H)); y = a * Math.sqrt(e * e - 1) * Math.sinh(H); }
  const c = Math.cos(peri * D), s = Math.sin(peri * D), u = x * c - y * s, v = x * s + y * c, cn = Math.cos(node * D), sn = Math.sin(node * D), ci = Math.cos(i * D);
  return [u * cn - v * sn * ci, u * sn + v * cn * ci, v * Math.sin(i * D)];
}
export function addOrbits(root, T, { world, time }, missions) {
  const { scene, bodies, camera } = world, V = () => new T.Vector3(), group = new T.Group(); scene.add(group);
  const css = 'background:rgba(8,10,18,.88);border:1px solid rgba(255,255,255,.22);color:#fff;border-radius:10px;padding:6px 10px;cursor:pointer';
  const el = (tag, style, html = '') => { const n = document.createElement(tag); n.style.cssText = style; n.innerHTML = html; root.append(n); return n; };
  const layer = el('div', 'position:absolute;inset:0;pointer-events:none;overflow:hidden;z-index:6');
  const toggle = el('button', css + ';position:absolute;right:8px;top:calc(22% + 46px);z-index:8', 'Orbits');
  const menu = el('div', css + ';position:absolute;right:8px;top:18%;z-index:9;display:none;max-height:52%;overflow:auto;cursor:auto;font-size:13px');
  const panel = el('div', css + ';position:absolute;left:8px;right:8px;bottom:8px;max-width:420px;margin:auto;z-index:10;display:none;max-height:45%;overflow:auto;cursor:auto;font-size:13px;line-height:1.5');
  const tag = (text, colour, pick) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = text; b.style.cssText = `position:absolute;transform:translate(-50%,-140%);pointer-events:auto;background:rgba(0,0,0,.6);border:1px solid ${colour};color:${colour};border-radius:8px;font-size:11px;padding:3px 7px;white-space:nowrap`; b.onclick = pick; layer.append(b); return b; };
  const line = (colour, n) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(n * 3), 3)); const l = new T.Line(g, new T.LineBasicMaterial({ color: colour, transparent: true, opacity: .55, depthWrite: false })); l.frustumCulled = false; group.add(l); return l; };
  const dot = colour => { const m = new T.Mesh(new T.SphereGeometry(1, 10, 8), new T.MeshBasicMaterial({ color: colour })); group.add(m); return m; };
  let focus = null, model = null, spin = 0, drag = null, blend = 0;
  const light = new T.HemisphereLight(0xffffff, 0x333344, 2.2); light.visible = false; group.add(light);
  const release = () => { focus = null; blend = 0; panel.style.display = 'none'; light.visible = false; if (model) { group.remove(model); model.traverse(o => { o.geometry?.dispose(); o.material?.dispose?.(); }); model = null; } };
  const open = (item, html) => {
    release(); focus = item; panel.style.display = 'block';
    panel.innerHTML = `<b>${item.name}</b><br>${html}<br><button type="button" data-back style="${css};margin-top:6px">Return to Solar System view</button>`;
    panel.querySelector('[data-back]').onclick = () => { release(); world.onReturn?.(); };
  };
  const items = [];
  CRAFT.forEach(c => {
    const [name, file, host, size, e, inc, period, colour, agency, launch, note] = c;
    const it = { name, c, on: true, path: true, pos: V(), line: line(colour, 129), mark: dot(colour), arrow: dot('#ffffff'), phase: items.length * 1.3 };
    it.label = tag(name, colour, async () => {
      open(it, `${agency}${launch ? ' · launched ' + launch : ''}<br>${note}<br><small>Orbit shown is illustrative, not to scale. Drag to rotate the model.</small>`);
      try { const m = await missions.load(file + '.glb'); if (focus !== it) return; model = m; group.add(m); light.visible = true; } catch (err) { console.error(err); }
    });
    items.push(it);
  });
  SITES.forEach(([name, body, lat, lon, photo, note]) => {
    const it = { name, body, on: true, pos: V(), mark: dot('#ffcc33'), local: new T.Vector3(Math.cos(lat * D) * Math.cos(lon * D), Math.sin(lat * D), -Math.cos(lat * D) * Math.sin(lon * D)) };
    it.label = tag(name, '#ffcc33', async () => {
      open(it, `${note}<br>${Math.abs(lat)}° ${lat < 0 ? 'S' : 'N'}, ${lon}° E <small>(the marker is illustrative)</small><br><img alt="${name}" style="width:100%;border-radius:8px;margin-top:6px">`);
      const url = URL.createObjectURL(await missions.saved('assets/missions/' + photo)), img = panel.querySelector('img'); if (img) { img.onload = () => URL.revokeObjectURL(url); img.src = url; }
    });
    items.push(it);
  });
  VISITORS.forEach(v => {
    const it = { name: v[0], v, on: true, path: true, pos: V(), line: line(v[7], 257), mark: dot(v[7]) };
    it.label = tag(v[0], v[7], () => open(it, v[10]));
    items.push(it);
  });
  menu.innerHTML = items.map((it, i) => `<div>${it.name} <label><input type="checkbox" checked data-i="${i}" data-k="on">show</label>${it.line ? ` <label><input type="checkbox" checked data-i="${i}" data-k="path">path</label>` : ''}</div>`).join('');
  menu.onchange = e => { const t = e.target; items[+t.dataset.i][t.dataset.k] = t.checked; };
  toggle.onclick = () => { menu.style.display = menu.style.display === 'none' ? 'block' : 'none'; };
  const canvas = root.querySelector('canvas');
  canvas.addEventListener('pointerdown', e => { if (focus) drag = e.clientX; });
  addEventListener('pointerup', () => { drag = null; });
  canvas.addEventListener('pointermove', e => { if (drag !== null) { spin += (e.clientX - drag) * .01; drag = e.clientX; } });
  const a = V(), b = V(), c = V(), n = V(), p = V(), want = V(), eye = V(), look = V(), helioScene = (au, out) => (world.mapHelio(au, out), out.add(bodies.sun.group.position));
  const before = scene.onBeforeRender;
  scene.onBeforeRender = (r, s, cam, t) => {
    before?.(r, s, cam, t);
    if (!root.isConnected || cam !== camera) return;
    const E = bodies.earth, now = performance.now() / 1000, jd = time.jd, w = canvas.clientWidth, h = canvas.clientHeight;
    const l2 = c.copy(E.group.position).sub(bodies.sun.group.position).normalize().multiplyScalar(E.r * 7).add(E.group.position);
    for (const it of items) {
      let show = it.on;
      if (it.c) {
        const [, , host, size, e, inc, period] = it.c, centre = host === 'l2' ? l2 : E.group.position;
        n.copy(E.pole).normalize(); a.set(1, 0, 0).addScaledVector(n, -n.x).normalize(); b.crossVectors(n, a);
        b.multiplyScalar(Math.cos(inc * D)).addScaledVector(n, Math.sin(inc * D)); // tilt against the equator
        const at = (M, out) => { let K = M; for (let k = 0; k < 8; k++) K = M + e * Math.sin(K); return out.copy(centre).addScaledVector(a, E.r * size * (Math.cos(K) - e)).addScaledVector(b, E.r * size * Math.sqrt(1 - e * e) * Math.sin(K)); };
        const speed = 6.283 / (host === 'l2' ? 120 : Math.min(200, period / 4)), M = it.phase + now * speed;
        at(M, it.pos); at(M + .25, it.arrow.position); it.arrow.scale.setScalar(E.r * .008); it.arrow.visible = it.path && it.on;
        const arr = it.line.geometry.attributes.position; for (let k = 0; k <= 128; k++) at(k / 128 * 6.283, p).toArray(arr.array, k * 3); arr.needsUpdate = true;
        show &&= cam.position.distanceTo(centre) < E.r * 45;
      } else if (it.v) {
        const [, , e, , , , tp, , from, to] = it.v;
        helioScene(helio(it.v, jd), it.pos);
        const arr = it.line.geometry.attributes.position; for (let k = 0; k <= 256; k++) helioScene(helio(it.v, from + (to - from) * k / 256), p).toArray(arr.array, k * 3); arr.needsUpdate = true;
        show &&= e < 1 || Math.abs(jd - tp) < 1500;
      } else {
        const body = bodies[it.body]; body.mesh.updateMatrixWorld(); it.pos.copy(it.local).multiplyScalar(1.01).applyMatrix4(body.mesh.matrixWorld);
        const near = cam.position.distanceTo(body.group.position);
        show &&= near < body.r * 14 && a.copy(it.pos).sub(body.group.position).dot(b.copy(cam.position).sub(it.pos)) > 0; // not on the far side
      }
      if (it.line) it.line.visible = it.on && it.path;
      it.mark.visible = it.on && (show || !!it.v) && !(focus === it && model); it.mark.position.copy(it.pos); it.mark.scale.setScalar(cam.position.distanceTo(it.pos) * .004);
      p.copy(it.pos).project(cam);
      const vis = show && p.z < 1 && Math.abs(p.x) < 1 && Math.abs(p.y) < 1;
      it.label.style.display = vis ? '' : 'none'; if (vis) { it.label.style.left = (p.x + 1) * w / 2 + 'px'; it.label.style.top = (1 - p.y) * h / 2 + 'px'; }
    }
    group.updateMatrixWorld(true);
    if (focus) { // glide the camera to the selection
      blend = Math.min(1, blend + .03);
      const body = focus.body ? bodies[focus.body] : null, size = body ? body.r : focus.c ? E.r * .09 : cam.position.distanceTo(focus.pos) * .05;
      if (model) { if (!model.userData.fit) { const box = new T.Box3().setFromObject(model), dim = box.getSize(V()); model.userData = { fit: 1 / Math.max(dim.x, dim.y, dim.z), mid: box.getCenter(V()) }; }
        const k = model.userData.fit * E.r * .09; model.scale.setScalar(k); model.rotation.y = spin; model.position.copy(model.userData.mid).applyEuler(model.rotation).multiplyScalar(-k).add(focus.pos); light.position.copy(focus.pos); }
      if (body) want.copy(focus.pos).sub(body.group.position).normalize().multiplyScalar(body.r * 2.4).add(focus.pos);
      else want.copy(focus.pos).sub(E.group.position).normalize().multiplyScalar(size * 2.6).add(focus.pos);
      const k = blend * blend * (3 - 2 * blend);
      eye.copy(cam.position).lerp(want, k); look.set(0, 0, -1).applyQuaternion(cam.quaternion).multiplyScalar(cam.position.distanceTo(focus.pos)).add(cam.position).lerp(focus.pos, k);
      cam.position.copy(eye); cam.near = Math.min(cam.near, size * .05); cam.updateProjectionMatrix(); cam.lookAt(look); cam.updateMatrixWorld(); group.updateMatrixWorld(true);
    }
  };
}
