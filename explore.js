import { FACTS } from './hd.js';
// J2000 elements (JPL approximate): a AU, e, i, L, perihelion, node (deg), period (days)
export const EL = { Mercury:[.3871,.20563,7.005,252.251,77.458,48.331,87.969], Venus:[.72333,.00678,3.395,181.98,131.602,76.68,224.701], Earth:[1,.01671,0,100.464,102.938,0,365.256], Mars:[1.52371,.09339,1.85,-4.553,-23.944,49.56,686.98], Jupiter:[5.20289,.04839,1.304,34.396,14.728,100.474,4332.59], Saturn:[9.53668,.05386,2.486,49.954,92.599,113.662,10759.2], Uranus:[19.1892,.04726,.773,313.238,170.954,74.017,30688.5], Neptune:[30.0699,.00859,1.77,-55.12,44.965,131.784,60182], Pluto:[39.482,.24883,17.14,238.929,224.069,110.304,90560] };
const R = Math.PI / 180;
// ecliptic x, y, z in AU, n days after 1 Jan 2000 12:00
export function position(name, n) {
  const [a, e, i, L, p, N, T] = EL[name], M = ((L - p) * R + 2 * Math.PI * n / T) % (2 * Math.PI);
  let E = M; for (let k = 0; k < 8; k++) E -= (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
  const x = a * (Math.cos(E) - e), y = a * Math.sqrt(1 - e * e) * Math.sin(E), w = (p - N) * R, O = N * R, I = i * R;
  const u = x * Math.cos(w) - y * Math.sin(w), v = x * Math.sin(w) + y * Math.cos(w);
  return [u * Math.cos(O) - v * Math.sin(O) * Math.cos(I), u * Math.sin(O) + v * Math.cos(O) * Math.cos(I), v * Math.sin(I)];
}
const km = { Mercury:4879, Venus:12104, Earth:12756, Mars:6792, Jupiter:142984, Saturn:120536, Uranus:51118, Neptune:49528, Pluto:2377 };
// name, orbit radius (display), period in days (negative = retrograde)
const MOONS = { Mars:[['Phobos',.55,.319],['Deimos',.75,1.263]], Jupiter:[['Io',1.5,1.769],['Europa',1.8,3.551],['Ganymede',2.2,7.155],['Callisto',2.7,16.689]], Saturn:[['Titan',2.5,15.945],['Rhea',2.2,4.518]], Uranus:[['Titania',1.2,8.706],['Oberon',1.5,13.463]], Neptune:[['Triton',1,-5.877]] };
export function createExplore(T, { scene, P, wrap, card, button, home, intro }) {
  const start = Date.now() / 864e5 - 10957.5;
  let day = start, real = false, trueScale = false, rate = 30, flare = 0;
  const radius = (name, au) => trueScale ? au * 1.2 : au / EL[name][0] * P[name].d;
  const place = (name, n, out) => { const [x, y, z] = position(name, n), au = Math.hypot(x, y, z), k = radius(name, au) / au; return out.set(x * k, z * k, -y * k); };
  const lines = new T.Group(); lines.userData.extra = true; scene.add(lines);
  const drawOrbits = () => {
    lines.children.forEach(l => l.geometry.dispose()); lines.clear(); lines.visible = real;
    for (const name in EL) lines.add(new T.LineLoop(new T.BufferGeometry().setFromPoints(Array.from({ length: 256 }, (_, i) => place(name, i / 256 * EL[name][6], new T.Vector3()))), new T.LineBasicMaterial({ color: 0x667799, transparent: true, opacity: .45 })));
  };
  const moons = [];
  const moonGeo = new T.SphereGeometry(.07, 16, 12), moonMat = new T.MeshStandardMaterial({ color: 0x999999 });
  for (const planet in MOONS) for (const [name, d, period] of MOONS[planet]) { const m = new T.Mesh(moonGeo, moonMat); m.userData.extra = true; m.userData.moon = name; scene.add(m); moons.push({ m, planet, d, period }); }

  const bar = document.createElement('div'); bar.style.cssText = 'display:flex;flex-wrap:wrap;gap:8px;justify-content:center;align-items:center;font-size:12px';
  bar.innerHTML = '<label><input type="checkbox"> Real orbits</label><label><input type="checkbox"> True distances</label><select aria-label="Time speed"></select><output></output>';
  const [a, b] = bar.querySelectorAll('input'), speed = bar.querySelector('select'), out = bar.querySelector('output');
  for (const [v, t] of [[-365,'1 year/s back'],[-30,'30 days/s back'],[1,'1 day/s'],[30,'30 days/s'],[365,'1 year/s']]) speed.add(new Option(t, v, v === 30, v === 30));
  a.onchange = () => { real = a.checked; if (!real) { b.checked = trueScale = false; } drawOrbits(); };
  b.onchange = () => { trueScale = b.checked; if (trueScale) a.checked = real = true; drawOrbits(); };
  speed.onchange = () => { rate = +speed.value; };
  wrap.querySelector('.sol-bar').prepend(bar);

  // flare loops and a CME cloud: an artistic simulation, not data
  const fx = new T.Group(); fx.visible = false; fx.userData.extra = true; scene.add(fx);
  const glow = new T.MeshBasicMaterial({ color: 0xff7a22, transparent: true, blending: T.AdditiveBlending, depthWrite: false });
  for (let i = 0; i < 7; i++) {
    const s = (i - 3) * .07, h = 6 + Math.random() * 2, at = (x, y, z) => new T.Vector3(x, y, z).setLength(y === 0 ? 4.4 : h);
    const curve = new T.CubicBezierCurve3(at(1, 0, s), new T.Vector3(h, 1, s * 9), new T.Vector3(h * .6, h * .8, s * 9), new T.Vector3(.4, 1, s).setLength(4.4));
    fx.add(new T.Mesh(new T.TubeGeometry(curve, 40, .035, 6), glow));
  }
  const pts = Array.from({ length: 1500 }, () => new T.Vector3(1, (Math.random() - .5) * .8 + .5, (Math.random() - .5) * .8).setLength(4.6 + Math.random()));
  const cmeMat = new T.PointsMaterial({ color: 0xffb066, size: .12, transparent: true, blending: T.AdditiveBlending, depthWrite: false });
  const cme = new T.Points(new T.BufferGeometry().setFromPoints(pts), cmeMat); fx.add(cme);
  button('.sol-actions', '✺ Solar flare (simulation)').onclick = () => { home(); flare = 6; };

  button('.sol-actions', '▤ Compare').onclick = () => {
    home(); card.hidden = false;
    const chart = (title, value) => { const max = Math.max(...Object.keys(EL).map(value)); return `<b>${title}</b>` + Object.keys(EL).map(n => `<div style="display:flex;gap:6px;line-height:1.5"><span style="width:56px">${n}</span><i style="flex:none;height:8px;margin-top:5px;background:#ffb38a;width:${value(n) / max * 40}%"></i><span>${+value(n).toFixed(1)}</span></div>`).join(''); };
    card.innerHTML = '<div style="max-height:260px;overflow:auto">' + chart('Diameter (km)', n => km[n]) + chart('Distance from Sun (AU)', n => EL[n][0]) + chart('Orbit (Earth years)', n => EL[n][6] / 365.256) + chart('Gravity (m/s²)', n => FACTS[n][1]) + chart('Mean temperature (K)', n => FACTS[n][0] + 273) + '</div>';
  };

  const loaded = new Set();
  button('.sol-actions', '◆ 3D asteroids').onclick = async e => {
    const btn = e.target; home(); btn.disabled = true;
    try {
      const { GLTFLoader } = await import('https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/loaders/GLTFLoader.js/+esm');
      const loader = new GLTFLoader();
      for (const [i, file] of ['Vesta_1_100', 'Eros_1_10', 'Ceres_1_1000'].entries()) {
        if (loaded.has(file)) continue;
        const g = (await loader.loadAsync(`assets/space/hd/${file}.glb`, x => { btn.textContent = `${file.split('_')[0]} ${(x.loaded / 1048576).toFixed(1)} MB`; })).scene;
        const box = new T.Box3().setFromObject(g), size = box.getSize(new T.Vector3()), mid = box.getCenter(new T.Vector3()), k = 1.4 / Math.max(size.x, size.y, size.z);
        g.scale.multiplyScalar(k); g.position.sub(mid.multiplyScalar(k));
        const holder = new T.Group(); holder.userData.extra = true; holder.add(g); holder.position.set(Math.cos(i - 1) * 15.5, .8, Math.sin(i - 1) * 15.5); scene.add(holder); loaded.add(file);
      }
      btn.textContent = '◆ Asteroids added (enlarged)';
    } catch (err) { console.warn(err); btn.textContent = '◆ Asteroids failed, retry'; }
    btn.disabled = false;
  };
  if (!matchMedia('(prefers-reduced-motion:reduce)').matches) intro();

  const step = (dt, running) => {
    if (running) day += dt * rate;
    if (real) {
      for (const name in P) { place(name, day, P[name].m.position); P[name].a = Math.atan2(P[name].m.position.z, P[name].m.position.x); P[name].pivot.visible = false; }
    } else for (const name in P) P[name].pivot.visible = true;
    out.textContent = real ? new Date((day + 10957.5) * 864e5).toISOString().slice(0, 10) : `${new Date((day + 10957.5) * 864e5).toISOString().slice(0, 10)} (illustrative layout)`;
    for (const x of moons) { const t = 2 * Math.PI * day / x.period; x.m.position.copy(P[x.planet].m.position); x.m.position.x += Math.cos(t) * x.d; x.m.position.z -= Math.sin(t) * x.d; }
    flare = Math.max(0, flare - dt); fx.visible = flare > 0;
    if (flare) { const k = 1 - flare / 6; glow.opacity = Math.sin(Math.PI * k); cme.scale.setScalar(1 + k * 2.5); cmeMat.opacity = 1 - k; }
  };
  return Object.assign(step, { rate: () => rate / 30, isTrue: () => trueScale });
}
