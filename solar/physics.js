// Orbital mechanics. All vectors are returned in scene axes: x = ecliptic x, y = north, z = -ecliptic y.
import { byId } from './data.js';
const D = Math.PI / 180, EPS = 23.43928 * D;
export const J2000 = 2451545.0, JD_MIN = 2378497, JD_MAX = 2469807; // 1800-01-01 … 2050-12-31
export const jdFromDate = d => d.getTime() / 86400000 + 2440587.5;
export const dateFromJd = jd => new Date((jd - 2440587.5) * 86400000);

export function solveKepler(M, e) {
  M = Math.atan2(Math.sin(M), Math.cos(M));
  let E = e < .8 ? M : Math.PI * Math.sign(M || 1);
  for (let k = 0; k < 12; k++) { const d = (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E)); E -= d; if (Math.abs(d) < 1e-9) break; }
  return E;
}
// point on an ellipse, given eccentric anomaly; angles in radians
export function orbitPoint(a, e, i, node, peri, E, out) {
  const x = a * (Math.cos(E) - e), y = a * Math.sqrt(1 - e * e) * Math.sin(E);
  const cw = Math.cos(peri), sw = Math.sin(peri), cn = Math.cos(node), sn = Math.sin(node), ci = Math.cos(i), si = Math.sin(i);
  const X = (cw * cn - sw * sn * ci) * x + (-sw * cn - cw * sn * ci) * y;
  const Y = (cw * sn + sw * cn * ci) * x + (-sw * sn + cw * cn * ci) * y;
  const Z = sw * si * x + cw * si * y;
  out[0] = X; out[1] = Z; out[2] = -Y; return out;
}
export function elements(id, jd) {
  const [base, rate] = byId[id].el, T = (jd - J2000) / 36525;
  const [a, e, i, L, lp, node] = base.map((v, k) => v + rate[k] * T);
  return { a, e, i: i * D, node: node * D, peri: (lp - node) * D, M: (L - lp) * D };
}
export function planetPosition(id, jd, out = [0, 0, 0]) {
  const o = elements(id, jd);
  return orbitPoint(o.a, o.e, o.i, o.node, o.peri, solveKepler(o.M, o.e), out);
}
export function cometPosition(c, jd, out = [0, 0, 0]) {
  const n = 2 * Math.PI / (365.256 * c.a ** 1.5);
  return orbitPoint(c.a, c.e, c.i * D, c.node * D, c.peri * D, solveKepler(n * (jd - c.tp), c.e), out);
}
// equatorial (ICRF) unit vector to scene axes
export function eqToScene(v) {
  const [x, y, z] = v, ey = y * Math.cos(EPS) + z * Math.sin(EPS), ez = -y * Math.sin(EPS) + z * Math.cos(EPS);
  return [x, ez, -ey];
}
// body orientation: returns pole and prime-meridian unit vectors in scene axes
export function orientation(b, jd) {
  const a = b.pole[0] * D, d = b.pole[1] * D;
  const pole = [Math.cos(d) * Math.cos(a), Math.cos(d) * Math.sin(a), Math.sin(d)];
  const q = [-Math.sin(a), Math.cos(a), 0];
  const r = [pole[1] * q[2] - pole[2] * q[1], pole[2] * q[0] - pole[0] * q[2], pole[0] * q[1] - pole[1] * q[0]];
  const W = (((b.w0 + b.wd * (jd - J2000)) % 360 + 360) % 360) * D;
  const m = q.map((v, k) => v * Math.cos(W) + r[k] * Math.sin(W));
  return { pole: eqToScene(pole), meridian: eqToScene(m) };
}
// Earth's Moon: leading terms of the lunar theory (good to about a degree). Ecliptic direction + distance in km.
export function moonEcliptic(jd) {
  const d = jd - J2000, L = (218.316 + 13.176396 * d) * D, M = (134.963 + 13.064993 * d) * D, F = (93.272 + 13.22935 * d) * D;
  const lon = L + 6.289 * D * Math.sin(M), lat = 5.128 * D * Math.sin(F), r = 385001 - 20905 * Math.cos(M);
  return { dir: [Math.cos(lat) * Math.cos(lon), Math.sin(lat), -Math.cos(lat) * Math.sin(lon)], r };
}
