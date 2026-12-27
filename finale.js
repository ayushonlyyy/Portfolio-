import { position } from './explore.js';
const AU = [[0,4.4],[.387,7],[.723,9],[1,11.2],[1.524,13.2],[5.2,18.4],[9.54,23.8],[19.19,28.5],[30.07,32.3],[39.48,36.5]];
export function createFinale(T, { scene, P, sun, wrap, card, button, home, view, isTrue }) {
  const radius = au => { if (isTrue()) return au * 1.2; const i = AU.findIndex(p => p[0] >= au); if (i < 1) return 36.5 + (au - 39.48) * .5; const [a, x] = AU[i - 1], [b, y] = AU[i]; return x + (au - a) / (b - a) * (y - x); };

  const cap = document.createElement('div'); cap.className = 'sol-cap'; cap.setAttribute('aria-live', 'polite'); cap.hidden = true; wrap.querySelector('.sol-view').append(cap);
  const SHOTS = [
    [{ m: sun, rad: 4.4, a: 0 }, .8, .45, .1, .5, 'The Sun holds about 99.86% of the Solar System’s mass. Surface motion shown here is artistic.'],
    [P.Earth, 2.2, .7, .12, .35, 'Earth: about 71% of the surface is covered by water.'],
    [P.Jupiter, 1.8, .7, .05, .15, 'Jupiter’s bands are jet streams. The Great Red Spot is a storm wider than Earth.'],
    [P.Saturn, 2.4, .8, .1, .55, 'Saturn’s rings span hundreds of thousands of kilometres but are mostly only tens of metres thick.']];
  let shot = -1, t = 0;
  const end = () => { if (shot < 0) return; shot = -1; cap.hidden = true; };
  button('.sol-actions', '🎬 Cinematic tour').onclick = () => { home(); shot = 0; t = 0; };
  wrap.addEventListener('pointerdown', end);

  const sky = new T.Group(); sky.userData.extra = true; scene.add(sky); sky.visible = false;
  // a AU, e, i, node, arg. of perihelion (deg), period (years), a perihelion date
  const comets = [['Halley', 17.83, .967, 162.26, 58.42, 111.33, 75.3, '1986-02-09', 0x9fd8ff], ['Encke', 2.215, .848, 11.8, 334.6, 186.5, 3.3, '2023-10-22', 0xb8ffb0], ['67P', 3.46, .641, 7.0, 50.1, 12.8, 6.44, '2021-11-02', 0xffd27a]];
  const at = (c, M) => { const [, a, e, i, N, w] = c, D = Math.PI / 180; let E = Math.PI; for (let k = 0; k < 30; k++) E -= (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
    const x = a * (Math.cos(E) - e), y = a * Math.sqrt(1 - e * e) * Math.sin(E), u = x * Math.cos(w * D) - y * Math.sin(w * D), v = x * Math.sin(w * D) + y * Math.cos(w * D);
    const p = new T.Vector3(u * Math.cos(N * D) - v * Math.sin(N * D) * Math.cos(i * D), v * Math.sin(i * D), -(u * Math.sin(N * D) + v * Math.cos(N * D) * Math.cos(i * D)));
    return p.setLength(radius(p.length())); };
  const draw = () => {
    sky.children.forEach(o => { o.geometry.dispose(); o.material.dispose(); }); sky.clear();
    for (const c of comets) {
      const color = c[8], M = ((Date.now() - Date.parse(c[7])) / (c[6] * 365.25 * 864e5) % 1) * 2 * Math.PI;
      sky.add(new T.LineLoop(new T.BufferGeometry().setFromPoints(Array.from({ length: 400 }, (_, k) => at(c, k / 400 * 2 * Math.PI))), new T.LineBasicMaterial({ color })));
      sky.add(new T.Points(new T.BufferGeometry().setFromPoints([at(c, M)]), new T.PointsMaterial({ color, size: 1 })));
    }
    for (const [from, to, color] of [[2.1, 3.3, 0xffb38a], [30, 50, 0x6fc3ff]]) for (const au of [from, to])
      sky.add(new T.LineLoop(new T.BufferGeometry().setFromPoints(Array.from({ length: 200 }, (_, k) => new T.Vector3(Math.cos(k / 200 * 6.2832), 0, Math.sin(k / 200 * 6.2832)).multiplyScalar(radius(au)))), new T.LineBasicMaterial({ color })));
  };
  button('.sol-actions', '☄ Comets and belts').onclick = () => {
    home(); sky.visible = !sky.visible; if (!sky.visible) return; draw(); view(null, 1.4, 1.3, 0);
    card.hidden = false; card.innerHTML = '<b>Comets and belts</b><br>Blue path: Halley, about 75 years. Green path: Encke, about 3.3 years. Gold path: 67P, visited by Rosetta. Dots are approximate positions today.<br>Orange rings: asteroid belt, about 2.1–3.3 AU, mostly rock and metal.<br>Blue rings: Kuiper belt, about 30–50 AU, mostly icy bodies.<br><small>Press the button again to hide.</small>';
  };

  const GAS = { Venus: { 'CO₂': 96.5, 'N₂': 3.5 }, Earth: { 'N₂': 78, 'O₂': 21, Ar: .9 }, Mars: { 'CO₂': 95, 'N₂': 2.8, Ar: 2 }, Jupiter: { 'H₂': 90, He: 10 }, Saturn: { 'H₂': 96, He: 3 }, Uranus: { 'H₂': 83, He: 15, 'CH₄': 2 }, Neptune: { 'H₂': 80, He: 19, 'CH₄': 1.5 } };
  const tint = { 'CO₂': '#d98a66', 'N₂': '#6fc3ff', 'O₂': '#7ee0a0', Ar: '#b89cff', 'H₂': '#e6d3a3', He: '#ff9db0', 'CH₄': '#5b7cff' };
  button('.sol-actions', '◔ Atmospheres').onclick = () => {
    home(); card.hidden = false;
    card.innerHTML = '<b>Main atmospheric gases (% by volume, approximate)</b>' + Object.entries(GAS).map(([n, g]) => `<div style="margin-top:6px">${n}: ${Object.entries(g).map(([k, v]) => `${k} ${v}`).join(', ')}<div style="display:flex;height:8px">${Object.entries(g).map(([k, v]) => `<i style="width:${v}%;background:${tint[k]}"></i>`).join('')}</div></div>`).join('');
  };
  document.head.append(Object.assign(document.createElement('style'), { textContent: `
    .sol-wrap .sol-actions{display:flex;flex-wrap:wrap}
    .sol-wrap .sol-chips button,.sol-wrap .sol-actions button,.sol-wrap select,.sol-full{border-radius:3px;background:#000c;border-color:#8fb4d966;min-height:40px;box-shadow:none;color:#e6eef7}
    .sol-wrap .sol-chips button[aria-pressed=true]{background:#e6eef7;color:#000}
    .sol-wrap .sol-card{border-radius:2px;background:#000e;border-width:0 0 0 2px;border-color:#8fb4d9}
    .sol-cap{position:absolute;left:12px;right:12px;bottom:12px;line-height:1.5;padding:8px 12px;background:#000b;color:#fff;font-size:13px;pointer-events:none}.sol-cap[hidden]{display:none}
    .full .sol-cap{bottom:220px}.sol-wrap .sol-chips,.sol-wrap .sol-actions{flex:none}
    @media(max-width:560px){.sol-wrap .sol-actions{flex-wrap:nowrap;overflow-x:auto;justify-content:flex-start}.sol-wrap .sol-actions button{flex:none}}` }));

  return dt => {
    if (shot < 0) return;
    const [body, from, to, pitch, sweep, text] = SHOTS[shot], k = Math.min(1, t / 9), s = k * k * (3 - 2 * k);
    view(body, from + (to - from) * s, pitch + s * .2, s * sweep * 3); cap.hidden = false; cap.textContent = text;
    t += dt; if (t > 10) { t = 0; if (++shot === SHOTS.length) { end(); home(); } }
  };
}
