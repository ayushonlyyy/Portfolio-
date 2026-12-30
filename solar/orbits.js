// Places spacecraft, landing sites and two visitors in the live scene, and flies the camera to them and back.
// Spacecraft orbits are illustrative (sizes, speed and orbit orientation changed; tilt to the equator is real).
// Apophis and 3I/ATLAS use two-body heliocentric elements from JPL solutions.
import { MISSIONS, infoHtml } from './missions.js';
import { dispose, fitBox } from './extras.js';
import { SATS, JWST, NEAR, APO, hermite, fromState, satellite, refresh } from './ephem.js';
import { eqToScene } from './physics.js';
const AU = 149597870.7, ecl = k => [k[0] / AU, k[2] / AU, -k[1] / AU];
const D = Math.PI / 180;
// name, host, size (Earth radii as drawn), eccentricity, inclination°, node° (illustrative), period (min), colour, orbit note
const CRAFT = [
  ['ISS', 'earth', 1.2, 0, 51.6, 0, 93, '#6fd3ff', 'Circular low orbit, 51.6° tilt. Height is exaggerated.'],
  ['Tiangong', 'earth', 1.15, 0, 41.5, 140, 92, '#ff8a6b', 'Circular low orbit, 41.5° tilt. Height is exaggerated.'],
  ['Hubble', 'earth', 1.32, 0, 28.5, 60, 95, '#ffd166', 'Circular low orbit, 28.5° tilt. Height is exaggerated.'],
  ['Fermi', 'earth', 1.4, 0, 25.6, 220, 96, '#c59bff', 'Circular low orbit, 25.6° tilt. Height is exaggerated.'],
  ['Chandra', 'earth', 3.8, .65, 60, 300, 3810, '#7dffa0', 'Highly elliptical orbit of about 63.5 hours. The real ellipse is far larger and longer, and its tilt changes over the years.'],
  ['James Webb', 'l2', .42, 0, 0, 0, 0, '#ffb347', 'Wide halo orbit around Sun–Earth L2, taking about six months.'],
  ['Roman', 'l2', .26, 0, 0, 0, 0, '#ff7ad9', 'Orbit around Sun–Earth L2. The shape drawn here is schematic.'],
];
// name, body, latitude, east longitude, photo, note
const SITES = [['Apollo 11', 'moon', .674, 23.473, 'apollo11.jpg', 'NASA · 20 July 1969 · Sea of Tranquility. First crewed Moon landing.'],
  ['Chandrayaan-3', 'moon', -69.37, 32.35, 'chandrayaan3.jpg', 'ISRO · 23 August 2023 · Vikram landed near the south pole.'],
  ['Perseverance', 'mars', 18.44, 77.45, 'perseverance.png', 'NASA · 18 February 2021 · Jezero crater. Studies rocks for signs of ancient life.']];
const FLYBY = 2462240; // JD of 13 April 2029
// name, q (AU), e, i, node, peri, perihelion time (JD), colour, path from/to (JD), note
const VISITORS = [['Apophis', .92238 * (1 - .19115), .19115, 3.34, 203.904, 126.672, 2460719.353, '#ff5d5d', 2460719, 2461043, 'Passes about 32,000 km above Earth on 13 April 2029 and will not hit.<br><small>Positions from JPL Horizons (solution 220). The model’s surface colour is assumed, and it is drawn far larger than life.</small>'],
  ['3I/ATLAS', 1.351998619, 6.123467, 175.240312, 323.025178, 128.796943, 2460977.941796, '#8fffe0', 2460700, 2461900, 'Interstellar comet, closest to the Sun on 29 October 2025 (1.36 AU). It is leaving the Solar System.<br><small>Elements: JPL solution 55, epoch 27 October 2026. Outgassing forces are ignored, so the position drifts from the real one.</small>']];
// position in scene axes (x, ecliptic north, -y), AU
export function helio([name, q, e, i, node, peri, tp], jd) {
  if (name === 'Apophis') return ecl(fromState(APO, jd));
  const a = q / Math.abs(1 - e), M = .01720209895 / a ** 1.5 * (jd - tp);
  let x, y;
  if (e < 1) { let E = M; for (let k = 0; k < 12; k++) E -= (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E)); x = a * (Math.cos(E) - e); y = a * Math.sqrt(1 - e * e) * Math.sin(E); }
  else { let H = Math.asinh(M / e); for (let k = 0; k < 30; k++) H -= (e * Math.sinh(H) - H - M) / (e * Math.cosh(H) - 1); x = a * (e - Math.cosh(H)); y = a * Math.sqrt(e * e - 1) * Math.sinh(H); }
  const c = Math.cos(peri * D), s = Math.sin(peri * D), u = x * c - y * s, v = x * s + y * c, cn = Math.cos(node * D), sn = Math.sin(node * D), ci = Math.cos(i * D);
  return [u * cn - v * sn * ci, v * Math.sin(i * D), -(u * sn + v * cn * ci)];
}
export function addOrbits(root, T, app, missions) {
  const { world, time } = app, { scene, bodies, camera } = world, V = () => new T.Vector3(), group = new T.Group(); scene.add(group);
  const css = 'background:rgba(8,10,18,.9);border:1px solid rgba(255,255,255,.22);color:#fff;border-radius:10px;padding:6px 10px;cursor:pointer';
  const el = (tag, cls, style, html = '') => { const n = document.createElement(tag); n.className = cls; n.style.cssText = style; n.innerHTML = html; root.append(n); return n; };
  const layer = el('div', 'x-olayer', 'position:absolute;inset:0;pointer-events:none;overflow:hidden;z-index:1');
  root.querySelector('.x-hud').before(layer); // under the toolbar and panels
  const toggle = document.createElement('button'); toggle.type = 'button'; toggle.className = 'x-tool x-extra'; toggle.textContent = 'Orbits';
  root.querySelector('.x-tools').prepend(toggle);
  const menu = el('div', 'x-omenu', css + ';position:absolute;z-index:9;display:none;overflow:auto;cursor:auto;font-size:13px');
  const panel = el('div', 'x-opanel', css + ';position:absolute;z-index:10;display:none;overflow:auto;cursor:auto;font-size:13px;line-height:1.5');
  const tag = (text, colour, pick) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = text; b.style.cssText = `position:absolute;left:0;top:0;display:none;pointer-events:auto;min-height:26px;padding:2px 7px;background:rgba(0,0,0,.65);border:1px solid ${colour};color:${colour};border-radius:8px;font-size:11px;white-space:nowrap`; b.onclick = pick; layer.append(b); return b; };
  const line = (colour, n) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(n * 3), 3)); const l = new T.Line(g, new T.LineBasicMaterial({ color: colour, transparent: true, opacity: .55, depthWrite: false })); l.frustumCulled = false; group.add(l); return l; };
  const dot = colour => { const m = new T.Mesh(new T.SphereGeometry(1, 10, 8), new T.MeshBasicMaterial({ color: colour })); group.add(m); return m; };
  const light = new T.HemisphereLight(0xffffff, 0x333344, 2.2); light.visible = false; group.add(light);
  const holder = new T.Group(); holder.visible = false; group.add(holder); // the close-up spacecraft model

  // ---------- selection and camera ----------
  // The explorer keeps computing its own camera underneath. We blend from that live view to the
  // selected object and back again, so Return always lands exactly where the visitor was.
  let focus = null, blend = 0, dir = 0, token = 0, turn = { x: 0, y: 0 }, zoom = 1;
  const view = {
    holding: false, body: null,
    rotate(dx, dy) { turn.x += dx * .008; turn.y = Math.max(-1.2, Math.min(1.2, turn.y + dy * .006)); },
    zoom(f) { zoom = Math.max(.6, Math.min(3, zoom * f)); },
    back() { endTrip(); view.holding = false; view.body = null; dir = -1; token++; panel.style.display = 'none'; },
  };
  const unload = () => { dispose(holder); holder.clear(); holder.visible = false; };
  const open = async (item, html) => {
    menu.style.display = 'none';
    unload(); endTrip(); focus = item; dir = 1; turn = { x: 0, y: 0 }; zoom = 1;
    const mine = ++token;
    view.holding = true; view.body = item.body || null;
    app.enter(view);
    panel.style.display = 'block'; panel.scrollTop = 0;
    panel.innerHTML = `<button type="button" data-back style="${css};float:right;margin:0 0 6px 8px">Return to Solar System view</button>${html}`;
    panel.querySelector('[data-back]').onclick = () => app.leave();
    if (item.photo) {
      const img = document.createElement('img'); img.alt = item.name; img.style.cssText = 'display:block;width:100%;border-radius:8px;margin-top:6px'; panel.append(img);
      try {
        const url = URL.createObjectURL(await missions.saved('assets/missions/' + item.photo));
        img.onload = img.onerror = () => URL.revokeObjectURL(url); img.src = url;
      } catch (e) { img.replaceWith('The photograph could not be loaded: ' + e.message); }
    }
    if (item.c) {
      const note = document.createElement('p'); note.textContent = 'Loading 3D model…'; panel.append(note);
      try {
        const model = await missions.load(MISSIONS[item.name].file);
        if (mine !== token) return dispose(model);
        const b = fitBox(T, model), size = b.getSize(V()), fit = 1 / Math.max(size.x, size.y, size.z);
        model.scale.multiplyScalar(fit); model.position.sub(b.getCenter(V()).multiplyScalar(fit));
        holder.add(model); holder.visible = true; light.visible = true; note.textContent = 'Drag to rotate the model, pinch or scroll to zoom.';
      } catch (e) { console.error(e); if (mine === token) note.textContent = 'The 3D model could not be loaded: ' + e.message; }
    }
  };

  const items = [];
  const picked = new Set(); let showPaths = true;
  try { JSON.parse(localStorage.getItem('solar-track') || '[]').forEach(n => picked.add(n)); } catch {}
  refresh();
  CRAFT.forEach((c, i) => {
    const [name, , , , , , , colour, orbit] = c;
    const it = { name, c, on: true, path: false, pos: V(), line: line(colour, 129), mark: dot(colour), arrow: dot('#ffffff'), phase: i * 1.3 };
    it.pick = () => open(it, `${infoHtml(name)}<p><small>${orbit} The orbit shown is illustrative: not to scale, and the position is not live.</small></p>`);
    it.label = tag(name, colour, it.pick);
    items.push(it);
  });
  const LANDERS = { 'Apollo 11': 'apollo-lm.glb', Perseverance: 'perseverance.glb' };
  SITES.forEach(([name, body, lat, lon, photo, note]) => {
    const it = { file: LANDERS[name], phase: 0, name, body, photo, on: true, pos: V(), mark: dot('#ffcc33'), local: new T.Vector3(Math.cos(lat * D) * Math.cos(lon * D), Math.sin(lat * D), -Math.cos(lat * D) * Math.sin(lon * D)) };
    it.pick = () => open(it, `<b>${name}</b><br>${note}<br>${Math.abs(lat)}° ${lat < 0 ? 'S' : 'N'}, ${lon}° E<br><small>Placed from published coordinates on a global map, so expect some offset. Any 3D model is far larger than life. Time is paused and the study light is on so the site can be seen.</small>`);
    it.label = tag(name, '#ffcc33', it.pick);
    items.push(it);
  });
  VISITORS.forEach(v => {
    const it = { file: v[0] === 'Apophis' ? 'apophis.glb' : null, phase: 0, name: v[0], v, on: true, path: false, pos: V(), line: line(v[7], 257), mark: dot(v[7]), mode: null };
    it.pick = () => open(it, `<b>${v[0]}</b><br>${v[10]}`);
    it.label = tag(v[0], v[7], it.pick);
    items.push(it);
  });
  menu.innerHTML = items.map((it, i) => `<div style="display:flex;gap:10px;align-items:center;margin:2px 0"><button type="button" data-go="${i}" style="${css};flex:1;text-align:left">${it.name}</button><label><input type="checkbox" checked data-i="${i}" data-k="on"> show</label><label style="min-width:52px">${it.line && !SATS[it.name] ? `<input type="checkbox" data-i="${i}" data-k="path"> path` : ''}</label></div>`).join('');
  menu.onchange = e => { const t = e.target; items[+t.dataset.i][t.dataset.k] = t.checked; };
  menu.onclick = e => { const b = e.target.closest('[data-go]'); if (!b) return; const i = +b.dataset.go, it = items[i];
    if (!it.on) { it.on = true; menu.querySelector(`[data-i="${i}"][data-k="on"]`).checked = true; }
    it.pick(); };
  toggle.onclick = () => { menu.style.display = menu.style.display === 'none' ? 'block' : 'none'; };
  root.querySelector('canvas').addEventListener('pointerdown', () => { menu.style.display = 'none'; }, { signal: app.signal });

  const track = document.createElement('button'); track.type = 'button'; track.className = 'x-tool x-extra'; track.textContent = 'Earth Orbital Tracking'; root.querySelector('.x-tools').prepend(track);
  const tm = el('div', 'x-omenu', css + ';position:absolute;z-index:9;display:none;overflow:auto;cursor:auto;font-size:14px;line-height:2');
  const draw = () => { tm.innerHTML = `<b>Earth Orbital Tracking</b><br>${Object.keys(SATS).map(n => `<label style="display:block"><input type="checkbox" value="${n}" ${picked.has(n) ? 'checked' : ''}> ${n}</label>`).join('')}<button type="button" data-a="all" style="${css}">Select All</button> <button type="button" data-a="none" style="${css}">Clear All</button> <button type="button" data-a="vis" style="${css}">${showPaths ? 'Hide' : 'Show'} paths</button><br><small>Estimated from orbit elements; best within 2 weeks of their date. Heights are exaggerated in Easy view.</small>`; };
  const keep = () => { try { localStorage.setItem('solar-track', JSON.stringify([...picked])); } catch {} };
  tm.onchange = e => { picked[e.target.checked ? 'add' : 'delete'](e.target.value); showPaths = true; keep(); draw(); };
  tm.onclick = e => { const a = e.target.dataset?.a; if (!a) return; if (a === 'vis') showPaths = !showPaths; else { picked.clear(); if (a === 'all') { Object.keys(SATS).forEach(n => picked.add(n)); showPaths = true; } keep(); } draw(); };
  track.onclick = () => { draw(); menu.style.display = 'none'; tm.style.display = tm.style.display === 'none' ? 'block' : 'none'; };
  root.querySelector('canvas').addEventListener('pointerdown', () => { tm.style.display = 'none'; }, { signal: app.signal });

  // Every craft is drawn as its own model, turning slowly, from any distance at which it is shown.
  const far = (it) => {
    if (it.model !== undefined) return it.model;
    it.model = null;
    queue = queue.then(async () => {
      const model = await missions.load(it.file || MISSIONS[it.name].file, true) /* light copy for the moving scene */, wrap = new T.Group();
      // the Apophis file is shape only (no material), so it gets a plain stony surface
      if (it.file === 'apophis.glb') model.traverse(o => { if (o.isMesh) { o.material.dispose(); o.material = new T.MeshStandardMaterial({ color: 0x9a8b7a, roughness: .95, metalness: 0 }); } });
      const bx = fitBox(T, model), size = bx.getSize(V()), fit = 1 / Math.max(size.x, size.y, size.z);
      const mid = bx.getCenter(V()); if (it.body) mid.y = bx.min.y; // landers stand on their base
      model.scale.multiplyScalar(fit); model.position.sub(mid.multiplyScalar(fit)); wrap.add(model);
      if (app.signal.aborted) return dispose(wrap);
      wrap.visible = false; group.add(wrap); it.model = wrap; light.visible = true;
    }).catch(e => console.error(it.name, e));
    return null;
  };
  let queue = Promise.resolve();
  // 3I/ATLAS has no known shape: a glow and a tail pointing away from the Sun stand in for it.
  const glow = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    r.addColorStop(0, '#fff'); r.addColorStop(.2, 'rgba(170,255,225,.8)'); r.addColorStop(1, 'rgba(120,255,220,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128);
    return new T.CanvasTexture(c); })();
  const soft = () => new T.Sprite(new T.SpriteMaterial({ map: glow, transparent: true, depthWrite: false, blending: T.AdditiveBlending }));
  const comet = new T.Group(); comet.add(soft()); for (let k = 1; k < 9; k++) { const s = soft(); s.material.opacity = .5 - k * .05; s.position.z = k * .28; s.scale.setScalar(1 - k * .06); comet.add(s); }
  comet.visible = false; group.add(comet);

  // ---------- Apophis 2029: the trip from the chosen date to the flyby ----------
  const CLOSEST = 2462240.407, CRUISE = 25, PASS = 30; // 13 April 2029 21:46 UT; playback seconds
  const trip = { journey: true, name: 'trip', pos: V() };
  let tripT = 0, tripOn = true, tripMix = 0, from = 0, home = null, ui = null;
  const ringLine = line('#7fd8ff', 129); ringLine.visible = false;
  const earthTag = tag('Earth', '#7fb8ff', () => {}), ringTag = tag('Satellite ring, 36,000 km up', '#7fd8ff', () => {});
  const endTrip = () => { hideHalley(); if (home !== null) time.jd = home; home = null; ringLine.visible = false; earthTag.style.display = ringTag.style.display = 'none'; };
  function startTrip() {
    menu.style.display = tm.style.display = 'none';
    unload(); endTrip(); home = time.jd; from = Math.min(Math.max(time.jd, 2461406), CLOSEST - 30);
    focus = trip; dir = 1; turn = { x: 0, y: 0 }; zoom = 1; tripT = 0; tripOn = true; tripMix = 0; token++;
    view.holding = true; view.body = null; app.enter(view);
    panel.style.display = 'block'; panel.scrollTop = 0;
    panel.innerHTML = `<button type="button" data-back style="${css};float:right;margin:0 0 6px 8px">Exit</button><b>Apophis: the road to 2029</b><div data-read style="margin:4px 0;font-size:15px"></div>
      <button type="button" data-play style="${css}">Pause</button> <button type="button" data-again style="${css}">Replay</button> <button type="button" data-pass style="${css}">Jump to flyby</button>
      <input type="range" min="0" max="${CRUISE + PASS}" step="0.1" value="0" aria-label="Journey position" style="width:100%;margin-top:8px">
      <small>Positions from JPL Horizons; between its data points the path is estimated. Sizes are not to scale. Apophis will not hit Earth.</small>`;
    const q = s => panel.querySelector(s);
    ui = { read: q('[data-read]'), play: q('[data-play]'), bar: q('input') };
    q('[data-back]').onclick = () => app.leave();
    ui.play.onclick = () => { if (tripT >= CRUISE + PASS) tripT = 0; tripOn = !tripOn; };
    q('[data-again]').onclick = () => { tripT = 0; tripOn = true; };
    q('[data-pass]').onclick = () => { tripT = CRUISE; tripOn = true; };
    ui.bar.oninput = () => { tripT = +ui.bar.value; tripOn = false; };
  }
  function stepTrip(dt) { // moves the date; called before positions are worked out
    if (focus !== trip || !view.holding) return;
    if (tripOn) tripT = Math.min(CRUISE + PASS, tripT + dt);
    if (tripT >= CRUISE + PASS) tripOn = false;
    if (tripT < CRUISE) time.jd = from + (CLOSEST - 1.2 - from) * (tripT / CRUISE);
    else { const u = (tripT - CRUISE) / PASS * 2 - 1; time.jd = CLOSEST + .8 * u * (.2 + .8 * u * u); } // slowest at the closest point
    const date = new Date((time.jd - 2440587.5) * 864e5), near = tripT >= CRUISE && hermite(NEAR, time.jd);
    const days = Math.round(CLOSEST - time.jd), alt = near && Math.round((Math.hypot(...near.slice(0, 3)) - 6378) / 100) * 100;
    const html = `<b>${date.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })}</b>${near ? ` · ${date.toISOString().slice(11, 16)} UTC<br>Height above Earth: <b>${alt.toLocaleString('en-US')} km</b><br>${time.jd < CLOSEST - .01 ? 'Coming closer' : time.jd > CLOSEST + .01 ? 'Moving away' : 'Closest point'}` : `<br>${days} days to the closest point`}`;
    if (ui.read.innerHTML !== html) ui.read.innerHTML = html;
    const label = tripOn ? 'Pause' : 'Play'; if (ui.play.textContent !== label) ui.play.textContent = label;
    ui.bar.value = tripT;
  }
  const side = V();
  function aimTrip(dt) { // where the camera should be: the whole inner system first, then beside Earth
    const E = bodies.earth, Sun = bodies.sun.group.position, wide = apparent();
    tripMix = Math.max(0, Math.min(1, tripMix + (tripT >= CRUISE ? dt : -dt) / 2));
    const m = tripMix * tripMix * (3 - 2 * tripMix);
    trip.pos.lerpVectors(Sun, E.group.position, m);
    world.mapHelio([1.25, 0, 0], p);
    const farRange = p.length() * 2.6, nearRange = E.r * 25;
    const a0 = hermite(NEAR, CLOSEST - .3), a1 = hermite(NEAR, CLOSEST + .3);
    side.fromArray(ecl(a0)).cross(b.fromArray(ecl(a1))).normalize(); if (side.y < 0) side.negate();
    side.multiplyScalar(.85).addScaledVector(b.copy(E.pos).normalize(), -.55).normalize();
    want.set(0, 1, .55).normalize().lerp(side, m).normalize().applyAxisAngle(up, -turn.x);
    return Math.exp(Math.log(farRange) * (1 - m) + Math.log(nearRange) * m) * zoom * wide;
  }
  function dressTrip(active, w, h) { // ring and names around Earth during the pass
    const E = bodies.earth, on = active && focus === trip && view.holding, close = on && tripMix > .5;
    ringLine.visible = close;
    if (close) {
      n.copy(E.pole).normalize(); a.set(1, 0, 0).addScaledVector(n, -n.x).normalize(); b.crossVectors(n, a);
      const arr = ringLine.geometry.attributes.position, R = E.r * 6.61;
      for (let k = 0; k <= 128; k++) { const t = k / 128 * 6.283185; p.copy(E.group.position).addScaledVector(a, R * Math.cos(t)).addScaledVector(b, R * Math.sin(t)).toArray(arr.array, k * 3); }
      arr.needsUpdate = true;
    }
    const put = (el2, point, show) => { p.copy(point).project(camera); const ok = show && p.z < 1 && Math.abs(p.x) < 1 && Math.abs(p.y) < 1; el2.style.display = ok ? '' : 'none';
      if (ok) el2.style.transform = `translate(${((p.x + 1) * w / 2).toFixed(1)}px,${((1 - p.y) * h / 2).toFixed(1)}px) translate(-50%,40%)`; };
    put(earthTag, E.group.position, on);
    if (close) put(ringTag, b.multiplyScalar(-E.r * 6.61).add(E.group.position), true); else ringTag.style.display = 'none';
  }
  const tripButton = document.createElement('button'); tripButton.type = 'button'; tripButton.className = 'x-tool x-extra x-trip'; tripButton.textContent = '☄ Apophis 2029';
  tripButton.onclick = startTrip; root.querySelector('.x-tools').prepend(tripButton);

  // ---------- Halley's Comet: its 1986 pass, with both tails ----------
  const TP = 2446470.5, HALLEY = ['Halley', .586, .967, 162.26, 58.42, 111.33, TP], LOOP = 45;
  const halley = { journey: true, name: 'halley', pos: V() };
  let hT = 0, hOn = true, hui = null;
  const nucleus = (() => { // shape built from the measured size (about 16 × 8 × 8 km), not a scan
    const g = new T.IcosahedronGeometry(1, 24), at = g.attributes.position, v = V();
    for (let k = 0; k < at.count; k++) { v.fromBufferAttribute(at, k);
      const bump = 1 + .09 * Math.sin(v.x * 5 + v.y * 3) * Math.sin(v.z * 4 - v.y * 6) + .045 * Math.sin(v.x * 13 + 1) * Math.sin(v.y * 11) * Math.sin(v.z * 12) + .018 * Math.sin(v.x * 31) * Math.sin(v.y * 29 + 2) * Math.sin(v.z * 33);
      const waist = 1 - .2 * Math.exp(-((v.x - .15) ** 2) * 14), egg = 1 + .14 * v.x;
      at.setXYZ(k, v.x * bump, v.y * .5 * bump * waist * egg, v.z * .5 * bump * waist * egg); }
    g.computeVertexNormals();
    // rocky surface lit from the Sun's side: craters and grain are drawn by the shader
    const rock = new T.ShaderMaterial({ uniforms: { sun: { value: V().set(1, 0, 0) } },
      vertexShader: `varying vec3 q; varying vec3 nw; void main() { q = position; nw = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `uniform vec3 sun; varying vec3 q; varying vec3 nw;
        float h(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
        float nz(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(mix(h(i), h(i + vec3(1,0,0)), f.x), mix(h(i + vec3(0,1,0)), h(i + vec3(1,1,0)), f.x), f.y), mix(mix(h(i + vec3(0,0,1)), h(i + vec3(1,0,1)), f.x), mix(h(i + vec3(0,1,1)), h(i + vec3(1,1,1)), f.x), f.y), f.z); }
        float rough(vec3 p) { return nz(p * 7.0) * .5 + nz(p * 17.0) * .3 + nz(p * 41.0) * .2; }
        void main() { float e = .03, c = rough(q);
          vec3 slope = vec3(rough(q + vec3(e,0,0)) - c, rough(q + vec3(0,e,0)) - c, rough(q + vec3(0,0,e)) - c) / e;
          vec3 n = normalize(nw - .16 * (slope - nw * dot(slope, nw)));
          float lit = .16 + max(dot(n, sun), 0.0) * 1.15;
          gl_FragColor = vec4(vec3(.42, .38, .34) * (.55 + c * .9) * lit, 1.0); }` });
    const m = new T.Mesh(g, rock); m.visible = false; group.add(m); return m;
  })();
  const trail = (count, size) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(count * 3), 3)); g.setAttribute('color', new T.BufferAttribute(new Float32Array(count * 3), 3));
    const pts = new T.Points(g, new T.PointsMaterial({ size: size * Math.min(devicePixelRatio, 2), sizeAttenuation: false, map: glow, vertexColors: true, transparent: true, depthWrite: false, blending: T.AdditiveBlending }));
    pts.frustumCulled = false; pts.visible = false; group.add(pts); return pts; };
  const dust = trail(900, 13), ion = trail(400, 8), coma = soft(); coma.visible = false; group.add(coma);
  const hPath = line('#ffe3b0', 201); hPath.visible = false; const hTag = tag('Halley’s Comet', '#ffe3b0', () => {});
  const noise = k => { const s = Math.sin(k * 127.1) * 43758.5453; return s - Math.floor(s) - .5; };
  const hideHalley = () => { nucleus.visible = dust.visible = ion.visible = coma.visible = hPath.visible = false; hTag.style.display = 'none'; };
  function startHalley() {
    menu.style.display = tm.style.display = 'none';
    unload(); endTrip(); home = time.jd; time.jd = TP - 60; hT = 0; hOn = true;
    focus = halley; dir = 1; turn = { x: 0, y: 0 }; zoom = 1; token++;
    view.holding = true; view.body = null; app.enter(view); light.visible = true;
    panel.style.display = 'block'; panel.scrollTop = 0;
    panel.innerHTML = `<button type="button" data-back style="${css};float:right;margin:0 0 6px 8px">Exit</button><b>Halley’s Comet: the 1986 visit</b><div data-read style="margin:4px 0;font-size:15px"></div>
      <button type="button" data-play style="${css}">Pause</button> <button type="button" data-near style="${css}">See the nucleus</button>
      <p>Seen about every 76 years. The next visit is in 2061. Blue: gas tail, pushed straight away from the Sun. Golden: dust tail, curving behind.</p>
      <small>Orbit uses rounded published values, so positions are approximate. The nucleus shape is modelled from its measured size (about 16 × 8 × 8 km), not scanned. Sizes and tails are not to scale.</small>`;
    hui = { read: panel.querySelector('[data-read]'), play: panel.querySelector('[data-play]') };
    panel.querySelector('[data-back]').onclick = () => app.leave();
    hui.play.onclick = () => { hOn = !hOn; };
    panel.querySelector('[data-near]').onclick = e => { zoom = zoom > .5 ? .12 : 1; e.target.textContent = zoom > .5 ? 'See the nucleus' : 'See the tails'; };
  }
  function stepHalley(dt) {
    if (focus !== halley || !view.holding) return;
    if (hOn) hT = (hT + dt) % LOOP;
    time.jd = TP - 60 + 130 * hT / LOOP;
    const date = new Date((time.jd - 2440587.5) * 864e5), h = helio(HALLEY, time.jd), days = Math.round(time.jd - TP);
    const html = `<b>${date.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })}</b><br>${Math.round(Math.hypot(...h) * 149.6)} million km from the Sun · ${days < 0 ? -days + ' days before' : days + ' days after'} its closest point`;
    if (hui.read.innerHTML !== html) hui.read.innerHTML = html;
    const label = hOn ? 'Pause' : 'Play'; if (hui.play.textContent !== label) hui.play.textContent = label;
  }
  function aimHalley() {
    world.mapHelio(helio(HALLEY, time.jd), halley.pos).add(bodies.sun.group.position);
    want.set(0, 1, .7).normalize().applyAxisAngle(up, -turn.x);
    return world.mapHelio([.9, 0, 0], p).length() * 1.7 * zoom * apparent();
  }
  function drawHalley(active, w, h, now) {
    if (!(active && focus === halley && view.holding)) return hideHalley();
    const Sun = bodies.sun.group.position, C = halley.pos, AU_ = world.mapHelio([1, 0, 0], p).length();
    const away = a.copy(C).sub(Sun).normalize(), across = b.crossVectors(away, up).normalize(), over = n.crossVectors(across, away);
    const near = camera.position.distanceTo(C);
    nucleus.visible = true; nucleus.position.copy(C); nucleus.scale.setScalar(Math.min(near * .06, AU_ * .045)); nucleus.rotation.set(.3, now * .35, .2); nucleus.material.uniforms.sun.value.copy(Sun).sub(C).normalize().lerp(b.copy(camera.position).sub(C).normalize(), .45).normalize();
    coma.visible = zoom > .5; coma.position.copy(C); coma.scale.setScalar(near * .09); coma.material.opacity = .75;
    dust.visible = ion.visible = hPath.visible = true;
    const fill = (pts, count, place_) => { const at = pts.geometry.attributes.position.array, col = pts.geometry.attributes.color.array;
      for (let k = 0; k < count; k++) { const s = (k / count + now * .06) % 1, fade = (1 - s) ** 1.6 * Math.min(1, s * 12), tint = place_(k, s, p); p.toArray(at, k * 3); col[k * 3] = tint[0] * fade; col[k * 3 + 1] = tint[1] * fade; col[k * 3 + 2] = tint[2] * fade; }
      pts.geometry.attributes.position.needsUpdate = pts.geometry.attributes.color.needsUpdate = true; };
    fill(ion, 400, (k, s, out) => { const spread = s * AU_ * .045; out.copy(C).addScaledVector(away, s * AU_ * .85).addScaledVector(across, noise(k) * spread).addScaledVector(over, noise(k + 977) * spread); return [.22, .45, .9]; });
    // dust drifts behind along the path it came from, fanning outwards
    const past = []; for (let k = 0; k <= 12; k++) past.push(world.mapHelio(helio(HALLEY, time.jd - k * 1.6), V()).add(Sun));
    fill(dust, 900, (k, s, out) => { const f = s * 12, j = Math.min(11, f | 0), spread = s * AU_ * .2; out.lerpVectors(past[j], past[j + 1], f - j).addScaledVector(away, s * s * AU_ * .5 + s * AU_ * .12).addScaledVector(across, noise(k + 31) * spread).addScaledVector(over, noise(k + 613) * spread * .5); return [.6, .46, .25]; });
    const arr = hPath.geometry.attributes.position.array; for (let k = 0; k <= 200; k++) world.mapHelio(helio(HALLEY, TP - 200 + k * 2), p).add(Sun).toArray(arr, k * 3); hPath.geometry.attributes.position.needsUpdate = true;
    p.copy(C).project(camera); hTag.style.display = p.z < 1 && Math.abs(p.x) < 1 && Math.abs(p.y) < 1 ? '' : 'none';
    hTag.style.transform = `translate(${((p.x + 1) * w / 2).toFixed(1)}px,${((1 - p.y) * h / 2).toFixed(1)}px) translate(-50%,70%)`;
  }
  const halleyButton = document.createElement('button'); halleyButton.type = 'button'; halleyButton.className = 'x-tool x-extra x-trip'; halleyButton.textContent = '☄ Halley';
  halleyButton.onclick = startHalley; tripButton.after(halleyButton);

  // ---------- per frame ----------
  const a = V(), b = V(), n = V(), p = V(), l2 = V(), sunward = V(), e1 = V(), e2 = V(), want = V(), look = V(), d0 = V(), d1 = V(), yaw = new T.Quaternion(), up = V().set(0, 1, 0), q0 = new T.Quaternion(), q1 = new T.Quaternion();
  const apparent = () => { const s = camera.aspect < 1 ? 1 / Math.max(camera.aspect, .5) : 1; return s; };
  // Spacecraft never run faster than one orbit-minute per second, however fast the planets are moving.
  let cjd = time.jd, seen = time.jd, then = 0;
  const craftClock = now => {
    const dt = Math.min(.1, now - then), step = time.jd - seen; then = now; seen = time.jd;
    if (!time.playing || Math.abs(step) <= dt / 1440 * 1.5 || Math.abs(step) > 40) cjd = time.jd;
    else cjd += Math.sign(step) * dt / 1440;
    return cjd;
  };
  function place(now) {
    const E = bodies.earth, cj = craftClock(now), jd = time.jd, Sun = bodies.sun.group.position;
    // Sun–Earth L2: about 1.5 million km beyond Earth; kept clear of the enlarged planet in compressed views
    sunward.copy(E.pos).normalize(); // Earth's heliocentric direction, away from the Sun
    const trueL2 = world.mode === 'explorer' ? 0 : E.pos.length() * .01001, dist = Math.max(trueL2, E.r * 12);
    l2.copy(sunward).multiplyScalar(dist).add(E.group.position);
    e1.crossVectors(up, sunward).normalize(); e2.crossVectors(sunward, e1);
    for (const it of items) {
      if (it.c) {
        const [, host, size, e, inc, node, period] = it.c;
        const sat = SATS[it.name];
        if (sat) {
          const real = world.mode !== 'explorer', scale = k => { const h = Math.hypot(...k) / 6378.137; return E.r * (real ? h : h < 2 ? 1 + (h - 1) * 3 : 4 * Math.sqrt(h / 4)) / (h * 6378.137); };
          const at = (M, out) => { const k = satellite(sat, cj, M), f = scale(k); return out.fromArray(eqToScene(k)).multiplyScalar(f); };
          at(undefined, it.pos).add(E.group.position); it.centre = E.group.position; it.reach = E.r * 400; it.arrow.position.copy(it.pos);
          it.line.position.copy(E.group.position);
          if (it.mode !== world.mode || Math.abs(jd - it.at) > .05 || it.sr !== E.r) { it.mode = world.mode; it.at = jd; it.sr = E.r; trace(it, k => at(k * 6.283185, p), 128); }
        } else if (it.name === 'James Webb' && hermite(JWST, jd)) {
          const g = k => out => out.fromArray(ecl(k)).multiplyScalar(dist / .01001).add(E.group.position);
          g(hermite(JWST, jd))(it.pos); it.centre = l2; it.reach = E.r * 400; it.arrow.position.copy(it.pos);
          it.line.position.set(0, 0, 0); trace(it, k => g(hermite(JWST, JWST[0][0] + k * (JWST.at(-1)[0] - JWST[0][0] - .01)))(p), 128);
        } else if (host === 'l2') {
          const at = (M, out) => out.copy(l2).addScaledVector(e1, dist * size * Math.cos(M)).addScaledVector(e2, dist * size * .7 * Math.sin(M));
          const M = it.phase + now * 6.283 / 600; it.centre = l2; it.reach = Math.max(E.r * 45, dist * 4);
          at(M, it.pos); at(M + .2, it.arrow.position); trace(it, k => at(k * 6.283, p), 128);
        } else {
          n.copy(E.pole).normalize(); a.set(1, 0, 0).addScaledVector(n, -n.x).normalize().applyAxisAngle(n, node * D); b.crossVectors(n, a);
          b.multiplyScalar(Math.cos(inc * D)).addScaledVector(n, Math.sin(inc * D)); // tilt against the equator
          const at = (M, out) => { let K = M; for (let k = 0; k < 24; k++) K -= (K - e * Math.sin(K) - M) / (1 - e * Math.cos(K));
            return out.copy(E.group.position).addScaledVector(a, E.r * size * (Math.cos(K) - e)).addScaledVector(b, E.r * size * Math.sqrt(1 - e * e) * Math.sin(K)); };
          const M = it.phase + now * 6.283 / period; it.centre = E.group.position; it.reach = E.r * 45;
          at(M, it.pos); at(M + .25, it.arrow.position); trace(it, k => at(k * 6.283, p), 128);
        }
        it.arrow.scale.setScalar(E.r * .008);
      } else if (it.v) {
        const [, , , , , , , , from, to] = it.v;
        world.mapHelio(helio(it.v, jd), it.pos).add(Sun);
        const near = it.name === 'Apophis' && hermite(NEAR, jd);
        if (near && Math.abs(jd - 2462240.4) < 1) it.pos.fromArray(ecl(near)).multiplyScalar(E.r * AU / 6378.137).add(E.group.position);
        it.line.position.copy(Sun);
        if (it.mode !== world.mode) { it.mode = world.mode; trace(it, k => world.mapHelio(helio(it.v, from + (to - from) * k), p), 256); }
      } else {
        const body = bodies[it.body];
        if (focus === it) body.group.visible = true; // moons are not drawn from far away
        body.mesh.updateWorldMatrix(true, false); it.pos.copy(it.local).multiplyScalar(1.004).applyMatrix4(body.mesh.matrixWorld);
      }
    }
  }
  function trace(it, at, count) { const arr_ = it.line; if (!arr_.visible && !SATS[it.name] && !it.v) return; const arr = it.line.geometry.attributes.position; for (let k = 0; k <= count; k++) at(k / count).toArray(arr.array, k * 3); arr.needsUpdate = true; }

  function frame(dt, still) {
    const range_ = focus === trip ? aimTrip(dt) : focus === halley ? aimHalley() : 0;
    const k0 = blend; blend = still ? (dir > 0 ? 1 : 0) : Math.max(0, Math.min(1, blend + dir * dt / 1.6));
    if (!blend && dir < 0) { focus = null; unload(); return false; }
    if (!focus) return false;
    const E = bodies.earth, s = blend * blend * (3 - 2 * blend), wide = apparent();
    // where the close-up camera wants to be: an offset from the selected object
    look.copy(focus.pos);
    if (focus.journey) {} // aimTrip has set the direction
    else if (focus.body) {
      const body = bodies[focus.body];
      want.copy(focus.pos).sub(body.group.position).normalize();
    } else if (focus.c) want.copy(focus.pos).sub(E.group.position).normalize();
    else want.copy(focus.pos).sub(bodies.sun.group.position).normalize().addScaledVector(up, .9).normalize();
    let range;
    if (focus.journey) range = range_;
    else if (focus.body) {
      a.crossVectors(up, want).normalize(); if (focus.file) want.applyAxisAngle(a, .85).applyAxisAngle(up, .25);
      want.applyAxisAngle(up, focus.file ? 0 : -turn.x).applyAxisAngle(a, -turn.y * (focus.file ? .4 : 1)); range = bodies[focus.body].r * (focus.file ? .32 : 1.3) * zoom * wide;
    } else if (focus.c) {
      range = E.r * .2 * zoom * wide;
      holder.position.copy(focus.pos); holder.scale.setScalar(E.r * .09); holder.rotation.set(turn.y + .25, turn.x - .6, 0); light.position.copy(focus.pos);
    } else if (focus.file) range = E.r * .6 * zoom * wide; // close enough to see the rock
    else range = Math.max(bodies.sun.r * 8, focus.pos.distanceTo(bodies.sun.group.position) * 1.1) * zoom * wide;

    const r0 = camera.position.length(); d0.copy(camera.position).divideScalar(r0); d1.copy(want);
    q0.identity(); q1.setFromUnitVectors(d0, d1); q0.slerp(q1, s);
    const r = Math.exp(Math.log(r0) * (1 - s) + Math.log(range) * s);
    const lead = Math.min(1, blend * 1.25), sl = lead * lead * (3 - 2 * lead);
    look.multiplyScalar(sl); // the app always looks at the origin
    camera.position.copy(d0).applyQuaternion(q0).multiplyScalar(r).add(look);
    for (const id of ['sun', 'earth', 'moon', 'mars']) { // never fly through a world
      const body = bodies[id], c = body.group.position, R = body.r * 1.08;
      if (body.group.visible && camera.position.distanceToSquared(c) < R * R) camera.position.sub(c).setLength(R).add(c);
    }
    camera.near = Math.min(camera.near, Math.max(r * .02, 1e-7)); camera.updateProjectionMatrix(); camera.lookAt(look); camera.updateMatrixWorld();
    return true;
  }

  // called by the explorer every frame, after its camera is set and before drawing
  app.hook((dt, still) => {
    stepTrip(dt); stepHalley(dt);
    place(performance.now() / 1000);
    const active = frame(dt, still);
    const canvas = app.renderer.domElement, w = canvas.clientWidth, h = canvas.clientHeight;
    camera.updateMatrixWorld();
    for (const it of items) {
      let show = it.on;
      if (it.c) show &&= camera.position.distanceTo(it.centre) < it.reach;
      else if (it.v) show &&= it.v[0] === 'Apophis' ? time.jd > 2461000 && time.jd < 2462500 : Math.abs(time.jd - it.v[6]) < 1500;
      else {
        const body = bodies[it.body];
        show &&= body.group.visible && camera.position.distanceTo(body.group.position) < body.r * 14 && a.copy(it.pos).sub(body.group.position).dot(b.copy(camera.position).sub(it.pos)) > 0; // not on the far side
      }
      const mine = active && focus === it, onTrip = active && focus === trip && view.holding;
      const onHalley = active && focus === halley && view.holding;
      if (onTrip) show = it.name === 'Apophis';
      if (onHalley) show = false;
      if (it.line) it.line.visible = onHalley ? false : onTrip ? it.name === 'Apophis' && tripMix < .5 : mine || (SATS[it.name] ? showPaths && picked.has(it.name) : it.on && it.path && (!it.c || show));
      if (it.arrow) it.arrow.visible = it.line.visible && !view.holding;
      const model = it.c || it.file ? (show || mine ? far(it) : it.model) : null;
      if (model) {
        model.visible = (show || mine) && !(mine && holder.visible);
        model.position.copy(it.pos); model.scale.setScalar(Math.min(camera.position.distanceTo(it.pos) * .05, bodies.earth.r * .09));
        model.rotation.set(.35, performance.now() / 6000 + it.phase, 0);
        if (it.v) model.scale.setScalar(camera.position.distanceTo(it.pos) * (mine ? .14 : .013));
        if (it.body) { // upright on the ground, turning about the local vertical; not to scale
          const body = bodies[it.body];
          b.copy(it.pos).sub(body.group.position).normalize();
          model.scale.setScalar(Math.min(camera.position.distanceTo(it.pos) * (mine ? .25 : .09), body.r * .09));
          model.quaternion.setFromUnitVectors(up, b).multiply(yaw.setFromAxisAngle(up, performance.now() / 6000 + (mine ? turn.x : 0)));
        }
      }
      if (it.name === '3I/ATLAS') {
        comet.visible = show; comet.position.copy(it.pos); comet.scale.setScalar(camera.position.distanceTo(it.pos) * .03);
        comet.lookAt(b.copy(it.pos).multiplyScalar(2).sub(bodies.sun.group.position));
      }
      it.mark.visible = show && !model && it.name !== '3I/ATLAS';
      it.mark.position.copy(it.pos); it.mark.scale.setScalar(camera.position.distanceTo(it.pos) * (it.body ? .006 : .004));
      p.copy(it.pos).project(camera);
      const vis = show && !(view.holding && (onTrip ? false : it !== focus || it.c || it.model)) && p.z < 1 && Math.abs(p.x) < 1 && Math.abs(p.y) < 1;
      it.label.style.display = vis ? '' : 'none';
      if (vis) it.label.style.transform = `translate(${((p.x + 1) * w / 2).toFixed(1)}px,${((1 - p.y) * h / 2).toFixed(1)}px) translate(-50%,-140%)`;
    }
    dressTrip(active, w, h);
    drawHalley(active, w, h, performance.now() / 1000);
    group.updateMatrixWorld(true);
    return active;
  });
  app.signal.addEventListener('abort', () => { token++; unload(); });
}
