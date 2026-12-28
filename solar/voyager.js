// Voyager 1 and 2. Flyby dates and today's distance and direction are from NASA/JPL-based sources;
// the path between those points is an approximation, and the NASA model is greatly enlarged.
import { loadGLB } from './glb.js';
import { planetPosition, jdFromDate, eqToScene } from './physics.js';

const D = Math.PI / 180, AU_YEAR = 365.25;
const jd = s => jdFromDate(new Date(s + 'T00:00:00Z'));
const dir = (ra, dec) => eqToScene([Math.cos(dec * D) * Math.cos(ra * D), Math.cos(dec * D) * Math.sin(ra * D), Math.sin(dec * D)]);

export const CRAFT = [
  { id: 'voyager1', name: 'Voyager 1', kind: 'craft', launch: '1977-09-05', speed: 16.9, out: dir(257.45, 12.44),
    flybys: [['earth', '1977-09-05'], ['jupiter', '1979-03-05'], ['saturn', '1980-11-12']],
    later: [['2012-08-25', 121], ['2026-11-18', 173]],
    line: 'The most distant object ever built by people. On 18 November 2026 it passed one light-day from Earth.',
    history: [['5 Sep 1977', 'Launched from Cape Canaveral.'], ['5 Mar 1979', 'Jupiter: discovered active volcanoes on Io.'],
      ['12 Nov 1980', 'Saturn and its moon Titan. The Titan pass bent its path up and out of the planets’ plane.'],
      ['14 Feb 1990', 'Took the “family portrait”, including the Pale Blue Dot.'], ['25 Aug 2012', 'First spacecraft to enter interstellar space.'],
      ['18 Nov 2026', 'One light-day from Earth.']],
    working: 'Magnetometer and plasma wave instrument (after 17 April 2026).' },
  { id: 'voyager2', name: 'Voyager 2', kind: 'craft', launch: '1977-08-20', speed: 15.3, out: dir(302.87, -59.43),
    flybys: [['earth', '1977-08-20'], ['jupiter', '1979-07-09'], ['saturn', '1981-08-26'], ['uranus', '1986-01-24'], ['neptune', '1989-08-25']],
    later: [['2018-11-05', 119], ['2026-11-18', 144.5]],
    line: 'The only spacecraft that has visited Uranus and Neptune.',
    history: [['20 Aug 1977', 'Launched, 16 days before Voyager 1.'], ['9 Jul 1979', 'Jupiter.'], ['26 Aug 1981', 'Saturn.'],
      ['24 Jan 1986', 'Uranus: the first and so far only visit.'], ['25 Aug 1989', 'Neptune and Triton: the first and so far only visit.'],
      ['5 Nov 2018', 'Entered interstellar space.']],
    working: 'Cosmic ray, magnetometer and plasma wave instruments.' },
];

export const GOLDEN = [
  'Each Voyager carries a 12-inch gold-plated copper disc: a time capsule for anyone who might ever find it.',
  'It holds 115 pictures of life on Earth, spoken greetings in 55 languages, sounds such as wind, thunder, birds and whales, and about 90 minutes of music from many cultures, including the Indian raga “Jaat Kahan Ho” sung by Kesarbai Kerkar.',
  'The cover is a diagram showing how to play the record and where the Sun is, using the positions of pulsars.',
  'The contents were chosen by a committee chaired by Carl Sagan.',
];

// nodes: [julian date, heliocentric position in au]
for (const c of CRAFT) {
  c.nodes = c.flybys.map(([p, d]) => [jd(d), planetPosition(p, jd(d), [0, 0, 0]).slice()]);
  c.from = c.nodes[c.nodes.length - 1];
}
const len = v => Math.hypot(v[0], v[1], v[2]);
function slerp(a, b, t, out) {
  const la = len(a), lb = len(b), dot = Math.max(-1, Math.min(1, (a[0] * b[0] + a[1] * b[1] + a[2] * b[2]) / (la * lb))), w = Math.acos(dot), s = Math.sin(w);
  const p = s < 1e-6 ? 1 - t : Math.sin((1 - t) * w) / s, q = s < 1e-6 ? t : Math.sin(t * w) / s;
  for (let k = 0; k < 3; k++) out[k] = a[k] / la * p + b[k] / lb * q;
  return out;
}
export function craftDistance(c, t) {
  const pts = [[c.from[0], len(c.from[1])], ...c.later.map(([d, r]) => [jd(d), r])];
  let i = 0; while (i < pts.length - 2 && t > pts[i + 1][0]) i++;
  const [a, b] = [pts[i], pts[i + 1]];
  return t > b[0] ? b[1] + (t - b[0]) / AU_YEAR * c.speed * .2108 : a[1] + (b[1] - a[1]) * (t - a[0]) / (b[0] - a[0]);
}
// returns false before launch
export function craftPosition(c, t, out = [0, 0, 0]) {
  const n = c.nodes;
  if (t < n[0][0]) return false;
  if (t < c.from[0]) {
    let i = 0; while (t > n[i + 1][0]) i++;
    const [a, b] = [n[i], n[i + 1]], x = (t - a[0]) / (b[0] - a[0]), r = len(a[1]) + (len(b[1]) - len(a[1])) * x;
    slerp(a[1], b[1], x, out);
  } else {
    const r0 = len(c.from[1]), now = jd('2026-11-18'), r = craftDistance(c, t);
    slerp(c.from[1], c.out, Math.min(1, (1 - r0 / r) / (1 - r0 / craftDistance(c, now))), out);
  }
  const r = t < c.from[0] ? (() => { let i = 0; while (t > n[i + 1][0]) i++; const x = (t - n[i][0]) / (n[i + 1][0] - n[i][0]); return len(n[i][1]) + (len(n[i + 1][1]) - len(n[i][1])) * x; })() : craftDistance(c, t);
  const l = len(out); for (let k = 0; k < 3; k++) out[k] *= r / l;
  return out;
}

// simplified model, about 1 unit in radius: dish, ten-sided body, record, power source and booms
export function craftModel(T, keep) {
  const g = new T.Group();
  const mat = (color, o = {}) => keep(new T.MeshStandardMaterial({ color, roughness: .55, metalness: .45, side: T.DoubleSide, ...o }));
  const white = mat(0xe9e7e0, { metalness: .1, roughness: .7 }), dark = mat(0x2b2b2e), gold = mat(0xd4a64a, { metalness: .9, roughness: .3, emissive: 0x3a2a08 }), grey = mat(0x8d9096);
  const add = (geo, m, x = 0, y = 0, z = 0) => { const n = new T.Mesh(keep(geo), m); n.position.set(x, y, z); g.add(n); return n; };
  const rod = (a, b, r, m = grey) => { const u = new T.Vector3(...a), v = new T.Vector3(...b), d = v.clone().sub(u);
    const n = add(new T.CylinderGeometry(r, r, d.length(), 6), m); n.position.copy(u).addScaledVector(d, .5); n.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize()); return n; };
  const dish = []; for (let i = 0; i <= 14; i++) { const x = i / 14; dish.push(new T.Vector2(x, x * x * .3)); }
  add(new T.LatheGeometry(dish, 48), white, 0, .12, 0);
  for (let k = 0; k < 3; k++) { const a = k * 2.094; rod([Math.cos(a) * .92, .38, Math.sin(a) * .92], [0, .72, 0], .009); }
  add(new T.CylinderGeometry(.11, .08, .06, 20), white, 0, .72, 0);
  add(new T.CylinderGeometry(.42, .42, .22, 10), dark, 0, -.01, 0);
  add(new T.CylinderGeometry(.435, .435, .05, 10), gold, 0, .02, 0);
  const rec = add(new T.CylinderGeometry(.13, .13, .02, 40), gold, 0, -.01, .42); rec.rotation.x = Math.PI / 2;
  rod([-.4, 0, 0], [-1.5, -.25, 0], .022);
  for (let i = 0; i < 3; i++) { const c = add(new T.CylinderGeometry(.11, .11, .24, 12), dark, -1.15 - i * .27, -.17 - i * .06, 0); c.rotation.z = Math.PI / 2 - .22; }
  rod([.4, 0, 0], [1.35, .12, 0], .022);
  add(new T.BoxGeometry(.28, .2, .22), grey, 1.42, .14, 0);
  for (const y of [.26, .02]) { const c = add(new T.CylinderGeometry(.055, .055, .24, 12), dark, 1.6, y, 0); c.rotation.z = Math.PI / 2; }
  for (let i = 0; i < 16; i++) { const a = [-.2 - i * .2, -.06, -.2 - i * .1], b = [-.4 - i * .2, -.06, -.3 - i * .1]; rod(a, b, .008); rod(a, [a[0] - .1, .05, a[2] - .05], .005); }
  rod([0, -.1, -.3], [1.9, -.9, -1.1], .007); rod([0, -.1, -.3], [-.4, -.9, -2], .007);
  // swap in the NASA model, fitted to the same size; the simple shapes stay only if it cannot load
  const size = o => new T.Box3().setFromObject(o).getSize(new T.Vector3()), target = Math.max(...size(g).toArray());
  loadGLB(T, 'assets/space/voyager.glb', keep).then(model => {
    const box = new T.Box3().setFromObject(model), fit = target / Math.max(...size(model).toArray());
    model.scale.setScalar(fit); model.position.copy(box.getCenter(new T.Vector3())).multiplyScalar(-fit);
    g.clear(); g.add(model);
  }).catch(e => console.warn('Voyager model not loaded', e));
  return g;
}
