// CelesTrak GP (Dec 2026) and JPL Horizons vectors (J2000 ecliptic, km, km/s)
export const SATS = {
  ISS: [25544,'2026-12-28T16:02:23.882Z',15.50035822,.0006473,51.6325,57.4853,177.575,182.5272],
  Tiangong: [48274,'2026-12-29T01:26:55.416Z',15.59512228,.0006207,41.4677,217.7273,163.4251,196.6791],
  Hubble: [20580,'2026-12-28T21:16:35.388Z',15.32709318,.0002269,28.4713,187.8638,141.9706,218.1051],
  Chandra: [25867,'2026-12-31T01:40:06.696Z',.37806667,.75311939,58.8412,111.6394,308.1595,.4519],
  Fermi: [33053,'2026-12-28T21:41:27.960Z',15.24833775,.00081994,25.5824,291.5398,105.2363,254.9082],
};
const rows = s => s.trim().split('\n').map(r => r.split(' ').map(Number));
export const JWST = rows(`2461375.5 294228 1640999 -334570 -.05357 -.00204 -.04608
2461405.5 193170 1646089 -307930 -.06916 -.01313 .06381
2461435.5 -229669 1514763 -40151 -.25500 -.14890 .12817
2461465.5 -990808 694408 245676 -.23210 -.50954 .06228
2461495.5 -1092643 -735401 174781 .15822 -.46935 -.10286
2461525.5 -606240 -1511114 -142424 .17335 -.13608 -.11629
2461555.5 -348421 -1669943 -352907 .04029 -.00186 -.03526
2461585.5 -258565 -1686588 -309631 .05975 .00760 .06744
2461615.5 136906 -1584826 -43185 .23769 .12033 .12524
2461645.5 907161 -877415 244117 .26815 .45204 .06820
2461675.5 1166905 526452 200059 -.10520 .50036 -.09919
2461705.5 718468 1409996 -122610 -.17844 .16433 -.12465
2461735.5 421876 1605877 -350159 -.04415 .00465 -.04052
2461770.5 293278 1624070 -272802 -.08400 .00836 .08824`);
export const NEAR = rows(`2462239.5 -375217 -276252 -129560 4.26130 3.85525 1.66645
2462239.75 -282805 -192708 -93435 4.29965 3.88292 1.67985
2462240 -189141 -108322 -56892 4.38699 3.93784 1.70769
2462240.166666667 -125017 -51122 -32028 4.54660 4.01577 1.75214
2462240.25 -91657 -21987 -19262 4.74633 4.08007 1.79862
2462240.291666667 -74255 -7238 -12725 4.93751 4.11210 1.83504
2462240.333333333 -55940 7578 -6037 5.26949 4.10569 1.88138
2462240.375 -36019 22098 803 5.84122 3.90145 1.90855
2462240.416666667 -13824 35034 7541 6.43191 3.20213 1.80359
2462240.458333333 9596 45072 13666 6.49886 2.42955 1.60282
2462240.5 32708 52988 19169 6.33456 2.01942 1.46730
2462240.583333333 77284 66211 29225 6.07429 1.71534 1.34674
2462240.75 162867 89526 47966 5.85091 1.56062 1.27198
2462241 287749 122487 75003 5.73241 1.50420 1.23712
2462241.5 533208 186883 127698 5.64559 1.48075 1.20870
2462242.5 1018332 313988 231430 5.59585 1.46533 1.19532`);
export const APO = rows(`2461405.5 103393038 64303763 -987667 -13.70160 32.03343 -2.03382
2461595.5 -134179987 -65148366 305400 16.74915 -23.11753 1.63003
2461795.5 -40213214 147941964 -8847729 -27.51613 -3.04581 -.48779
2462005.5 82080973 -76136965 6004451 24.47555 28.38601 -.93702
2462195.5 -158140754 38842825 -5810276 -4.60750 -25.38345 1.24664
2462255.5 -110404532 -91870514 1553522 23.91309 -21.69734 1.14310
2462385.5 159188646 23635369 1627157 1.20946 29.02472 -1.01316
2462495.5 17781843 194548418 -6641027 -23.31999 3.08452 -.47107`);
export function hermite(t, jd) {
  const k = t.findIndex(r => r[0] > jd) - 1; if (k < 0) return null;
  const a = t[k], b = t[k + 1], h = (b[0] - a[0]) * 86400, u = (jd - a[0]) / (b[0] - a[0]), u2 = u * u, u3 = u2 * u;
  return [1, 2, 3].map(i => (2*u3-3*u2+1)*a[i] + (u3-2*u2+u)*h*a[i+3] + (3*u2-2*u3)*b[i] + (u3-u2)*h*b[i+3]);
}
export function fromState(t, jd) { // two-body from the nearest state
  const s = t.reduce((p, r) => Math.abs(r[0] - jd) < Math.abs(p[0] - jd) ? r : p), mu = 132712440018, dt = (jd - s[0]) * 86400, q = Math.sqrt(mu);
  const r = s.slice(1, 4), v = s.slice(4), r0 = Math.hypot(...r), vr = (r[0]*v[0]+r[1]*v[1]+r[2]*v[2]) / r0, al = 2 / r0 - (v[0]**2+v[1]**2+v[2]**2) / mu;
  let x = q * Math.abs(al) * dt, C = .5, S = 1 / 6;
  for (let i = 0; i < 40; i++) {
    const z = al * x * x, w = Math.sqrt(Math.abs(z));
    C = z > 1e-8 ? (1-Math.cos(w))/z : z < -1e-8 ? (Math.cosh(w)-1)/-z : .5; S = z > 1e-8 ? (w-Math.sin(w))/w**3 : z < -1e-8 ? (Math.sinh(w)-w)/w**3 : 1/6;
    const F = r0*vr/q*x*x*C + (1-al*r0)*x**3*S + r0*x - q*dt, G = r0*vr/q*x*(1-z*S) + (1-al*r0)*x*x*C + r0, step = F / G; x -= step; if (Math.abs(step) < 1e-6) break;
  }
  const f = 1 - x*x/r0*C, g = dt - x**3/q*S; return r.map((c, i) => f * c + g * v[i]);
}
export function satellite([, epoch, n, e, inc, node, argp, m0], jd, mAt) { // Kepler + J2, not SGP4
  const D = Math.PI / 180, dt = jd - (Date.parse(epoch) / 86400000 + 2440587.5), w = n * 2 * Math.PI, a = Math.cbrt(398600.4418 / (w / 86400) ** 2);
  const k = 1.5 * .00108263 * (6378.137 / (a * (1 - e * e))) ** 2 * w, ci = Math.cos(inc * D), si = Math.sin(inc * D);
  const O = node * D - k * ci * dt, W = argp * D + k * (2 - 2.5 * si * si) * dt, M = mAt ?? (m0 * D + w * dt) % (2 * Math.PI);
  let E = e > .5 ? Math.PI : M; for (let i = 0; i < 20; i++) E -= (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
  const x = a * (Math.cos(E) - e), y = a * Math.sqrt(1 - e * e) * Math.sin(E), u = x*Math.cos(W) - y*Math.sin(W), v = x*Math.sin(W) + y*Math.cos(W);
  return [u*Math.cos(O) - v*ci*Math.sin(O), u*Math.sin(O) + v*ci*Math.cos(O), v*si];
}
export async function refresh() { // at most every 2 hours
  await Promise.all(Object.values(SATS).map(async s => {
    const key = 'gp-' + s[0]; let c = null; try { c = JSON.parse(localStorage.getItem(key)); } catch {}
    try {
      if (!c || Date.now() - c.at > 72e5) {
        const res = await fetch(`https://celestrak.org/NORAD/elements/gp.php?CATNR=${s[0]}&FORMAT=CSV`); if (!res.ok) return;
        const [h, r] = (await res.text()).trim().split(/\r?\n/).map(l => l.split(',')), o = Object.fromEntries(h.map((k, i) => [k, r?.[i]]));
        c = { at: Date.now(), v: [o.EPOCH + 'Z', ...['MEAN_MOTION','ECCENTRICITY','INCLINATION','RA_OF_ASC_NODE','ARG_OF_PERICENTER','MEAN_ANOMALY'].map(k => +o[k])] };
        if (c.v.slice(1).some(Number.isNaN)) return; localStorage.setItem(key, JSON.stringify(c));
      }
      if (Date.parse(c.v[0]) > Date.parse(s[1])) s.splice(1, 7, ...c.v);
    } catch {}
  }));
}
