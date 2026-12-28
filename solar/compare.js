// Interactive comparisons. Every chart is built from data.js, and every row flies you to that world.
import { BODIES, MOONS, COMETS, byId } from './data.js';
import { planetPosition, cometPosition, elements, orbitPoint } from './physics.js';
import { CONTENT } from './content.js';

const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
const fmt = (n, d = 0) => n.toLocaleString('en-US', { maximumFractionDigits: d, minimumFractionDigits: 0 });
const PLANETS = BODIES.filter(b => b.id !== 'sun');
const HUE = { sun:'#ffb347', mercury:'#9c948a', venus:'#d9b77a', earth:'#5b8fd6', mars:'#c1643c', jupiter:'#c9a178', saturn:'#d8c189', uranus:'#93cdd0', neptune:'#5d83d4', pluto:'#bfa98c' };
export const TABS = [['map','Orbit map'],['size','Size'],['distance','Distance'],['year','Year'],['temp','Temperature'],['gravity','Gravity'],['makeup','Composition'],['moons','Moons']];

export function createCompare(root, { getJd, fly }) {
  const state = { tab: 'map', log: false, inner: false, weight: 60, sunToo: true };
  const nav = el('div', 'x-cnav'), body = el('div', 'x-cbody');
  root.append(nav, body);
  nav.setAttribute('role', 'tablist');
  const buttons = TABS.map(([id, label]) => { const b = el('button', '', label); b.type = 'button'; b.setAttribute('role', 'tab'); b.onclick = () => { state.tab = id; render(); }; nav.append(b); return b; });

  const toggle = (label, on, f) => { const b = el('button', 'x-toggle', label); b.type = 'button'; b.setAttribute('aria-pressed', on); b.onclick = () => { f(); render(); }; return b; };
  const note = t => body.append(el('p', 'x-note', t));
  const bar = (b, value, max, text, { min = 0, log = false } = {}) => {
    const row = el('button', 'x-row'); row.type = 'button'; row.onclick = () => fly(b.id);
    const track = el('span', 'x-track'), fill = el('i');
    const k = log ? (Math.log(value) - Math.log(min)) / (Math.log(max) - Math.log(min)) : (value - min) / (max - min);
    fill.style.width = `${Math.max(.3, Math.min(100, k * 100))}%`; fill.style.background = HUE[b.id] || '#8fa3bb';
    track.append(fill); row.append(el('span', 'x-name', b.name), track, el('span', 'x-val', text)); body.append(row);
  };

  const views = {
    size() {
      body.append(toggle('Include the Sun', state.sunToo, () => state.sunToo = !state.sunToo));
      note('Discs are drawn to one common scale. Tap one to visit.');
      const list = (state.sunToo ? BODIES : [...PLANETS, byId.moon]), max = Math.max(...list.map(b => b.r));
      const wrap = el('div', 'x-discs');
      const unit = Math.min(state.sunToo ? 520 : 230, root.clientWidth * .8) / (max * 2);
      for (const b of list) {
        const item = el('button', 'x-disc'); item.type = 'button'; item.onclick = () => fly(b.id);
        const d = el('i'), px = Math.max(1, b.r * 2 * unit); d.style.width = d.style.height = `${px}px`;
        d.style.background = `radial-gradient(circle at 35% 35%, ${HUE[b.id] || '#aaa'}, #111 120%)`;
        item.append(d, el('b', '', b.name), el('span', '', `${fmt(b.r * 2)} km`), el('span', '', `${fmt(b.r / byId.earth.r, b.r < 3000 ? 2 : 1)} × Earth`));
        wrap.append(item);
      }
      body.append(wrap);
    },
    distance() {
      body.append(toggle('Logarithmic scale', state.log, () => state.log = !state.log));
      note('Mean distance from the Sun. On the linear scale the four inner planets crowd into the first few percent: that is the real layout.');
      for (const b of PLANETS) { const a = b.el[0][0]; bar(b, a, 39.5, `${fmt(a, 2)} au · ${fmt(a * 8.317, 0)} light-min`, { log: state.log, min: .2 }); }
    },
    year() {
      body.append(toggle('Logarithmic scale', state.log, () => state.log = !state.log));
      note('Time for one orbit. Farther worlds travel a longer path and also move more slowly (Kepler’s third law).');
      for (const b of PLANETS) bar(b, b.year, byId.pluto.year, b.year < 1000 ? `${fmt(b.year, 1)} days` : `${fmt(b.year / 365.25, 1)} years`, { log: state.log, min: 40 });
    },
    temp() {
      note('Surface temperature, or temperature at the 1-bar level for giant planets. Bar shows the range; the mark is a typical value.');
      const lo = -250, hi = 480, k = t => (t - lo) / (hi - lo) * 100;
      for (const b of PLANETS) {
        const [a, m, z] = b.temp, row = el('button', 'x-row'); row.type = 'button'; row.onclick = () => fly(b.id);
        const track = el('span', 'x-track'), r = el('i'), mark = el('u');
        r.style.marginLeft = `${k(a)}%`; r.style.width = `${Math.max(.8, k(z) - k(a))}%`; r.style.background = 'linear-gradient(90deg,#6ea8ff,#ff8a55)'; mark.style.left = `${k(m)}%`;
        track.append(r, mark); row.append(el('span', 'x-name', b.name), track, el('span', 'x-val', `${a} to ${z} °C`)); body.append(row);
      }
    },
    gravity() {
      const label = el('label', 'x-weigh', 'Your weight on Earth (kg) ');
      const input = el('input'); Object.assign(input, { type: 'number', min: 1, max: 500, value: state.weight });
      label.append(input); body.append(label);
      const rows = el('div'); body.append(rows);
      const fill = () => {
        rows.textContent = '';
        for (const b of [byId.sun, ...PLANETS, byId.moon]) {
          const g = b.g; bar(b, b.id === 'sun' ? 25 : g, 25, `${fmt(g, 2)} m/s² · feels like ${fmt(state.weight * g / 9.81, 1)} kg`);
          rows.append(body.lastElementChild);
        }
      };
      input.oninput = () => { state.weight = +input.value || 0; fill(); }; fill();
      note('Gas and ice giants have no solid ground; their value is at the 1-bar pressure level. The Sun’s bar is cut off at 25.');
    },
    makeup() {
      note('What each world, or its atmosphere, is made of. The basis is stated on each bar.');
      for (const id of ['sun', ...PLANETS.map(b => b.id), 'moon']) {
        const c = CONTENT[id].composition, row = el('button', 'x-comp'); row.type = 'button'; row.onclick = () => fly(id);
        const head = el('span'); head.append(el('b', '', byId[id].name), el('em', '', c.label));
        const stack = el('span', 'x-stack'), key = el('span', 'x-key');
        c.parts.forEach(([name, v], i) => { const s = el('i'); s.style.flexGrow = v; s.style.background = ['#d8c6a3', '#7fa6c9', '#c9795a', '#8fb89a', '#9a8fb8'][i]; stack.append(s);
          const k = el('span', '', `${name} ${v}%`); k.style.setProperty('--c', s.style.background); key.append(k); });
        row.append(head, stack, key); body.append(row);
      }
    },
    moons() {
      note(`Known natural satellites (2026). The ${MOONS.length} listed by name can be visited.`);
      for (const b of PLANETS.filter(p => p.moons)) {
        const group = el('div', 'x-moonrow'); group.append(el('b', '', `${b.name} · ${b.moons}`));
        const list = el('div');
        for (const m of MOONS.filter(m => m.parent === b.id)) {
          const t = el('button'); t.type = 'button'; t.onclick = () => fly(m.id);
          const d = el('i'), px = Math.max(4, m.r / 2634 * 56); d.style.width = d.style.height = `${px}px`;
          t.append(d, el('span', '', m.name), el('em', '', `${fmt(m.r * 2)} km`)); list.append(t);
        }
        group.append(list); body.append(group);
      }
    },
    map() {
      const controls = el('div', 'x-mapctl');
      controls.append(toggle('Inner system', state.inner, () => state.inner = true), toggle('Whole system', !state.inner, () => state.inner = false));
      body.append(controls);
      note('Top view of the ecliptic plane at the current simulation date, to scale. Tap a planet to visit. Dot sizes are not to scale.');
      const c = el('canvas', 'x-map'), size = Math.max(260, Math.min(root.clientWidth - 40, root.clientHeight - 230, 720)), dpr = Math.min(devicePixelRatio, 2);
      c.width = c.height = size * dpr; c.style.width = c.style.height = size + 'px'; c.setAttribute('role', 'img'); c.setAttribute('aria-label', 'Orbit map of the Solar System');
      body.append(c);
      const g = c.getContext('2d'); g.scale(dpr, dpr);
      const max = state.inner ? 1.85 : 50, s = size / 2 / max, cx = size / 2, pt = [0, 0, 0], jd = getJd();
      const xy = p => [cx + p[0] * s, cx + p[2] * s];
      const belt = (a, z, color) => { g.beginPath(); g.arc(cx, cx, (a + z) / 2 * s, 0, 7); g.lineWidth = (z - a) * s; g.strokeStyle = color; g.stroke(); };
      belt(2.1, 3.3, '#8a7c6a2e'); belt(39, 48, '#6f8cae26');
      const path = (o, color) => { g.beginPath(); for (let k = 0; k <= 360; k++) { const [x, y] = xy(orbitPoint(o.a, o.e, o.i, o.node, o.peri, k * Math.PI / 180, pt)); k ? g.lineTo(x, y) : g.moveTo(x, y); } g.lineWidth = 1; g.strokeStyle = color; g.stroke(); };
      const D = Math.PI / 180, hits = [];
      for (const k of COMETS) {
        path({ a: k.a, e: k.e, i: k.i * D, node: k.node * D, peri: k.peri * D }, '#5f9d9a66');
        const [x, y] = xy(cometPosition(k, jd, pt)); g.fillStyle = '#9fe0d8';
        if (x > 0 && y > 0 && x < size && y < size) { g.fillRect(x - 1.5, y - 1.5, 3, 3); g.font = '10px system-ui'; g.fillText(k.name.split('/')[1], x + 5, y - 3); }
      }
      g.fillStyle = '#ffb347'; g.beginPath(); g.arc(cx, cx, 5, 0, 7); g.fill();
      for (const b of PLANETS) {
        path(elements(b.id, jd), '#8fa3bb55');
        const [x, y] = xy(planetPosition(b.id, jd, pt));
        if (x < 0 || y < 0 || x > size || y > size) continue;
        g.fillStyle = HUE[b.id]; g.beginPath(); g.arc(x, y, 4, 0, 7); g.fill(); hits.push([x, y, b.id]);
        const crowded = !state.inner && b.el[0][0] < 2;
        if (!crowded) { g.fillStyle = '#e8e4da'; g.font = '11px system-ui'; g.fillText(b.name, x + 7, y + 4); }
      }
      c.onclick = e => { const r = c.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
        const hit = hits.map(h => [Math.hypot(h[0] - x, h[1] - y), h[2]]).sort((a, b) => a[0] - b[0])[0]; if (hit && hit[0] < 22) fly(hit[1]); };
    },
  };
  function render() {
    buttons.forEach((b, i) => b.setAttribute('aria-selected', TABS[i][0] === state.tab));
    body.textContent = ''; views[state.tab]();
  }
  return { render, show(tab) { if (tab) state.tab = tab; render(); } };
}
