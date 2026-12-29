// The explorer: compatibility → loading → scene, camera, time, panels and clean shutdown.
import { BODIES, MOONS, ALL, byId, COMETS } from './data.js';
import { jdFromDate, dateFromJd, JD_MIN, JD_MAX } from './physics.js';
import { CONTENT, SOURCES } from './content.js';
import { LAYERS } from './layers.js';
import { checkDevice, MINIMUM, SUGGESTED } from './compat.js';
import { loadImage, prefetch, canStore } from './loader.js';
import { choose, save } from './quality.js';
import { CRAFT, GOLDEN, craftDistance } from './voyager.js';
import { createCompare } from './compare.js';
import { createAudio, isMuted, setMuted } from './audio.js';

const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
const btn = (label, onclick, cls = '', aria) => { const b = el('button', cls, label); b.type = 'button'; b.onclick = onclick; if (aria) b.setAttribute('aria-label', aria); return b; };
const fmt = (n, d = 0) => n.toLocaleString('en-US', { maximumFractionDigits: d });
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const ease = x => x < .5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2;
const frame = () => new Promise(r => requestAnimationFrame(() => r()));

const SPEEDS = [['Real time', 1 / 86400], ['1 min/s', 1 / 1440], ['30 min/s', 1 / 48], ['1 hour/s', 1 / 24], ['1 day/s', 1], ['1 week/s', 7], ['1 month/s', 30.44], ['1 year/s', 365.25]];
const HD = { earth: ['earth-hd', 'earth-normal-hd', 'earth-clouds-hd'], moon: ['moon-hd', 'moon-normal-hd'], mars: ['mars-hd', 'mars-normal-hd'], mercury: ['mercury-hd', 'mercury-normal-hd'] };
for (const id of ['venus', 'jupiter', 'saturn', 'pluto', ...MOONS.map(m => m.id)]) HD[id] ||= [id + '-hd'];

const craftById = Object.fromEntries(CRAFT.map(c => [c.id, c]));
const ICONS = {
  home: 'M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10', reset: 'M4 4v6h6M5 10a8 8 0 1 1-1 5', compare: 'M5 21V9M12 21V3M19 21v-8',
  tour: 'M7 4l13 8-13 8z', layers: 'M12 3l9 5-9 5-9-5zM3 13l9 5 9-5', photo: 'M4 7h4l2-3h4l2 3h4v13H4zM12 17a4 4 0 1 0 0-8 4 4 0 0 0 0 8z',
  full: 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5', close: 'M5 5l14 14M19 5L5 19', hide: 'M3 3l18 18M10.6 6.1A10 10 0 0 1 22 12a14 14 0 0 1-3 3.6M6.5 7.6A14 14 0 0 0 2 12s3.5 6 10 6a10 10 0 0 0 4-.8',
  sound: 'M4 9h4l5-4v14l-5-4H4zM16.5 9a4 4 0 0 1 0 6M19 6.5a8 8 0 0 1 0 11', muted: 'M4 9h4l5-4v14l-5-4H4zM17 9.5l5 5M22 9.5l-5 5',
  quality: 'M4 6h16M4 12h16M4 18h16M9 4v4M15 10v4M8 16v4',
};
// a button with a drawn icon and a plain-words label (the label hides on short screens)
const tool = (icon, label, onclick, aria) => {
  const b = btn('', onclick, 'x-tool', aria || label); b.title = aria || label;
  b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONS[icon]}"/></svg>`; b.append(el('span', '', label));
  return b;
};
const relabel = (b, label) => { b.querySelector('span').textContent = label; b.setAttribute('aria-label', label); b.title = label; };

const CREDITS = [
  'Planet, Moon and star-field maps: Solar System Scope (CC BY 4.0), based on NASA data.',
  'Moon, Pluto and dwarf-planet maps and terrain: Celestia Content contributors. Pluto and Charon maps by Askaniy Anpilogov (CC BY-NC-SA 3.0).',
  'Full list with licences: assets/planets/CREDITS.md',
];

export async function openExplorer({ start, film: wantFilm, onClose }) {
  const ac = new AbortController(), { signal } = ac;
  const root = el('div', 'x-root'); root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true'); root.setAttribute('aria-label', 'Solar System explorer');
  const opener = document.activeElement, prevOverflow = document.body.style.overflow;
  document.body.append(root); document.body.style.overflow = 'hidden'; root.tabIndex = -1; root.focus();
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  let renderer = null, world = null, closed = false, film = null, filmScene = null;
  let q = choose(), lastTarget = start;

  // close this view and open again (used when the picture quality changes)
  function restart() {
    const again = { start: lastTarget, onClose };
    onClose = null; close(); openExplorer(again);
  }
  function check() {
    let r = checkDevice(q.tier);
    if (!r.ok && q.tier === 'hd' && q.choice === 'auto' && checkDevice('lite').ok) { q = { ...q, tier: 'lite' }; r = checkDevice('lite'); }
    return r;
  }

  function close() {
    if (closed) return; closed = true;
    ac.abort();
    root.sound?.stop();
    renderer?.setAnimationLoop(null);
    try { film?.destroy(); } catch (e) { console.warn(e); }
    try { speechSynthesis?.cancel(); } catch {}
    filmScene?.traverse(o => { o.geometry?.dispose(); [o.material].flat().forEach(m => { if (m) { m.map?.dispose(); m.alphaMap?.dispose(); m.dispose(); } }); });
    world?.dispose();
    renderer?.dispose(); renderer?.forceContextLoss();
    renderer = world = film = filmScene = null;
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    root.remove(); document.body.style.overflow = prevOverflow; opener?.focus?.({ preventScroll: true });
    onClose?.();
  }

  // ---------- compatibility ----------
  function unsupported(result) {
    root.textContent = '';
    const s = el('div', 'x-screen x-compat');
    s.append(el('p', 'x-kicker', 'Compatibility check'), el('h2', '', 'YOUR DEVICE CANNOT SUPPORT THIS EXPERIENCE'),
      el('p', 'x-lead', 'This Solar System exploration experience requires more powerful graphics hardware. Unfortunately, your current device does not meet the minimum requirements for this experience.'));
    const list = (title, items) => { s.append(el('h3', '', title)); const u = el('ul'); items.forEach(t => u.append(el('li', '', t))); s.append(u); };
    list('What was detected', result.issues);
    list('Minimum requirements', MINIMUM);
    s.append(el('h3', '', 'Suggested setup'), el('p', '', SUGGESTED));
    const row = el('div', 'x-actions');
    row.append(btn('Check again', () => { const again = check(); if (again.ok) run(); else unsupported(again); }, 'primary'), btn('Back to portfolio', close));
    if (q.tier === 'hd' && checkDevice('lite').ok) row.prepend(btn('Use Lite quality', () => { save('lite'); restart(); }, 'primary'));
    s.append(row); root.append(s); row.firstChild.focus();
  }

  // ---------- loading ----------
  const STEPS = ['Initializing space environment', 'Loading astronomical assets', 'Preparing planetary textures', 'Constructing celestial bodies',
    'Initializing orbital mechanics', 'Preparing lighting and atmosphere', 'Calibrating camera and interactions', 'Entering the Solar System'];
  function loadingScreen() {
    root.textContent = '';
    const s = el('div', 'x-screen x-load'), sun = el('div', 'x-loadsun'), pct = el('div', 'x-pct', '0%');
    const step = el('p', 'x-step'), detail = el('p', 'x-detail'), bar = el('div', 'x-bar'), fill = el('i');
    bar.setAttribute('role', 'progressbar'); bar.append(fill);
    const list = el('ol'); STEPS.forEach(t => list.append(el('li', '', t)));
    const back = btn('Cancel', close, 'x-cancel');
    s.append(el('div', 'x-stars'), sun, el('h2', '', 'Solar System'), pct, bar, step, detail, list, back); root.append(s);
    return {
      node: s,
      step(i, text = '') { [...list.children].forEach((li, k) => li.className = k < i ? 'done' : k === i ? 'now' : ''); step.textContent = STEPS[i]; detail.textContent = text; },
      progress(v, text) { const p = Math.floor(v * 100); pct.textContent = p + '%'; fill.style.width = p + '%'; bar.setAttribute('aria-valuenow', p); if (text != null) detail.textContent = text; },
      fail(message) {
        s.classList.add('failed'); step.textContent = 'Loading stopped'; detail.textContent = message;
        const row = el('div', 'x-actions'); row.append(btn('Retry', run, 'primary'), btn('Back to portfolio', close));
        s.querySelector('.x-actions')?.remove(); back.remove(); s.append(row); row.firstChild.focus();
      },
    };
  }

  async function run() {
    const ui = loadingScreen();
    try {
      ui.step(0, 'Starting the 3D engine');
      const [T, manifest, { createWorld }] = await Promise.all([
        import('./vendor/three.module.min.js'),
        fetch('solar/manifest.json', { signal }).then(r => { if (!r.ok) throw new Error('The asset list could not be downloaded (' + r.status + ').'); return r.json(); }),
        import('./world.js'),
      ]);
      if (closed) return;
      // HD downloads everything once and keeps it on the device; Lite takes only the standard maps
      const lite = q.tier === 'lite';
      const SIM = 'assets/film/impact.mp4', base = Object.keys(manifest).filter(f => !/-hd\./.test(f));
      const sharp = lite || !(await canStore()) ? [] : Object.keys(manifest).filter(f => /-hd\./.test(f));
      const files = [...base.filter(f => f !== SIM), ...sharp, ...(manifest[SIM] ? [SIM] : [])];
      if (sharp.length) navigator.storage?.persist?.().catch(() => {});
      const total = files.reduce((n, f) => n + manifest[f], 0), got = {}, images = {};
      let done = 0, stored = 0, failed = null;
      ui.step(1, `0 of ${files.length} files`);
      const sum = () => Object.values(got).reduce((a, b) => a + b, 0);
      const report = () => ui.progress(sum() / total * .9,
        `${lite ? 'Lite' : 'HD'} quality · ${done} of ${files.length} files · ${(sum() / 1048576).toFixed(1)} of ${(total / 1048576).toFixed(1)} MB` +
        (sharp.length ? (stored === done && done ? ' · already saved on this device' : ' · saved after the first time') : ''));
      const queue = [...files];
      await Promise.all(Array.from({ length: 4 }, async () => {
        while (queue.length && !failed && !closed) {
          const f = queue.shift(), opts = { signal, size: manifest[f], onBytes: n => { got[f] = n; report(); } };
          try {
            if (/-hd\.|\.mp4$|^assets\/(models|missions)\//.test(f)) { if (await prefetch(f, opts)) stored++; }
            else { images[f.replace(/\.\w+$/, '')] = await loadImage(f, opts); stored++; }
            got[f] = manifest[f]; done++; report();
          } catch (e) { failed ||= new Error(`Could not load ${f}: ${e.message || e}. Check your connection and retry.`); }
        }
      }));
      if (closed) return;
      if (failed) throw failed;

      ui.step(2, 'Sending textures to the graphics card'); await frame();
      renderer?.dispose();
      renderer = new T.WebGLRenderer({ antialias: !lite, powerPreference: 'high-performance' });
      const small = Math.min(screen.width, screen.height) < 600;
      renderer.setPixelRatio(Math.min(devicePixelRatio || 1, lite ? 1.25 : small ? 1.75 : 2));
      renderer.domElement.className = 'x-canvas';
      renderer.domElement.addEventListener('webglcontextlost', e => { if (closed) return; e.preventDefault(); renderer.setAnimationLoop(null);
        loadingScreen().fail('The graphics driver reset the 3D view, usually because memory ran low. Retry to rebuild it.'); }, { signal });
      ui.step(3, `${ALL.length} bodies`); await frame();
      world?.dispose();
      world = createWorld(T, renderer, images, { lite });
      ui.progress(.92); ui.step(4, 'Kepler orbits for today’s date'); await frame();
      const jd = clamp(jdFromDate(new Date()), JD_MIN, JD_MAX);
      world.init(jd);
      let n = 0;
      world.scene.traverse(o => { for (const m of [o.material].flat()) if (m?.uniforms) for (const u of Object.values(m.uniforms)) if (u.value?.isTexture) { renderer.initTexture(u.value); n++; } });
      ui.progress(.95); ui.step(5, 'Compiling shaders'); await frame();
      renderer.setSize(root.clientWidth, root.clientHeight);
      await renderer.compileAsync(world.scene, world.camera);
      if (closed) return;
      ui.progress(.98); ui.step(6, 'Camera, controls and interface'); await frame();
      const app = build(T, jd, manifest, small);
      ui.progress(1); ui.step(7);
      await frame();
      if (closed) return;
      app.begin(ui.node);
    } catch (e) {
      if (closed || signal.aborted) return;
      console.error(e);
      ui.fail(e?.message || String(e));
    }
  }

  // ---------- the explorer itself ----------
  function build(T, jd0, manifest, small) {
    const canvas = renderer.domElement;
    const time = { jd: jd0, speed: 4, dir: 1, playing: !calm, chosen: false };
    const cam = { az: .5, el: .42, k: 1, target: 'sun', mode: 'system' }; // k = zoom multiplier
    let flight = null, settle = null, clock = 0, last = performance.now(), intro = null, panelTab = 'overview', tour = null, hdId = null, hdJob = null, hdFailed = null, idle = 0;
    world.sun.uniforms.setView(2); // real AIA 171 image by default
    // close-up views added by orbits.js: they borrow the camera and give it back
    let view = null, frameHook = null, wasPlaying = false, paused = false;
    function enterView(v) {
      if (!root.classList.contains('viewing')) wasPlaying = time.playing; // keep the first value when switching objects
      skipIntro(); endTour(); closeSheet(); menu.hidden = true; settle = null; say(null);
      view = v; time.playing = false; syncTime(); root.classList.add('viewing');
      world.setFill(v.body ? .55 : toggles.fill ? .55 : 0);
    }
    function leaveView() {
      if (!view?.holding) return;
      view.back(); root.classList.remove('viewing');
      time.playing = wasPlaying; syncTime(); world.setFill(toggles.fill ? .55 : 0);
    }
    const toggles = { labels: true, orbits: true, belts: true, comets: true, craft: true, fill: false, field: false, euv: 2, radar: false };

    const hud = el('div', 'x-hud'), labelLayer = el('div', 'x-labels');
    root.append(canvas, labelLayer, hud);

    // top bar
    const top = el('div', 'x-top');
    const title = el('div', 'x-title'), kicker = el('p', 'x-kicker', 'Sol system'), name = el('h2', '', 'Overview');
    title.append(kicker, name);
    const tools = el('div', 'x-tools');
    const scaleSel = el('select'); scaleSel.setAttribute('aria-label', 'Visual scale');
    for (const [v, l] of [['explorer', 'Easy view (compressed)'], ['distance', 'Real distances'], ['true', 'Real size + distance']]) scaleSel.append(Object.assign(el('option', '', l), { value: v }));
    const bHome = tool('home', 'All planets', () => goHome(), 'Return to the whole Solar System');
    const bReset = tool('reset', 'Reset camera', () => resetView());
    const bCompare = tool('compare', 'Compare', () => openCompare());
    const bTour = tool('tour', 'Guided tour', () => tour ? endTour() : startTour());
    const bView = tool('layers', 'Show / hide', () => { menu.hidden = !menu.hidden; bView.setAttribute('aria-expanded', !menu.hidden); });
    const bQuality = tool('quality', q.tier === 'hd' ? 'HD quality' : 'Lite quality', () => openSheet('Picture quality', s => {
      s.append(el('p', '', `Now: ${q.tier === 'hd' ? 'HD' : 'Lite'}${q.choice === 'auto' ? ' (chosen automatically for this device)' : ''}. Changing it reloads the explorer.`));
      const row_ = el('div', 'x-actions');
      for (const [v, l] of [['auto', 'Automatic'], ['hd', 'HD'], ['lite', 'Lite']]) row_.append(btn(l, () => { save(v); restart(); }, v === q.choice ? 'primary' : ''));
      s.append(row_, el('p', 'x-note', 'HD: sharpest maps. About 70 MB is downloaded once and kept on this device. Lite: standard maps (about 7 MB), fewer particles and lighter drawing, for older phones. In both, the drawing resolution adjusts itself to keep movement smooth.'));
    }));
    const bPhoto = tool('photo', 'Take photo', () => photo());
    const bHide = tool('hide', 'Hide controls', () => { root.classList.add('clean'); bShow.focus(); });
    const bFull = tool('full', 'Full screen', () => document.fullscreenElement ? document.exitFullscreen()
      : root.requestFullscreen?.().then(() => screen.orientation?.lock?.('landscape').catch(() => {})).catch(() => {}));
    if (!root.requestFullscreen) bFull.hidden = true; // the explorer already fills the window
    const bClose = tool('close', 'Exit', close, 'Close explorer and return to portfolio');
    const bShow = btn('Show controls', () => root.classList.remove('clean'), 'x-show');
    const muteLook = b => { const off = isMuted(); b.querySelector('path').setAttribute('d', ICONS[off ? 'muted' : 'sound']); b.querySelector('span').textContent = off ? 'Unmute' : 'Mute'; b.setAttribute('aria-label', off ? 'Turn music on' : 'Mute music'); b.title = b.getAttribute('aria-label'); };
    const bMute = tool('sound', 'Mute', () => { setMuted(!isMuted()); muteLook(bMute); }, 'Mute music');
    muteLook(bMute);
    tools.append(scaleSel, bHome, bReset, bCompare, bTour, bView, bQuality, bMute, bPhoto, bHide, bFull, bClose);
    function photo() {
      world.scene.updateMatrixWorld(); renderer.render(world.scene, world.camera);
      renderer.domElement.toBlob(blob => {
        if (!blob || closed) return toast('The photo could not be made on this device.');
        const a = el('a'); a.href = URL.createObjectURL(blob); a.download = `solar-system-${cam.mode === 'system' ? 'overview' : cam.target}.png`; a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 30000); toast('Photo saved to your downloads.');
      }, 'image/png');
    }
    top.append(title, tools);
    const scaleNote = el('p', 'x-scalenote');

    const menu = el('div', 'x-menu'); menu.hidden = true;
    const check = (label, key, apply) => {
      const l = el('label'), i = el('input'); i.type = 'checkbox'; i.checked = toggles[key];
      i.onchange = () => { toggles[key] = i.checked; apply?.(); }; l.append(i, label); menu.append(l); return i;
    };
    check('Labels', 'labels'); check('Orbit paths', 'orbits', () => world.flags.orbits = toggles.orbits);
    check('Asteroid and Kuiper belts', 'belts', () => world.flags.belts = toggles.belts);
    check('Comets', 'comets', () => world.flags.comets = toggles.comets);
    check('Voyager spacecraft', 'craft', () => world.flags.craft = toggles.craft);
    check('Study light (show night sides)', 'fill', () => world.setFill(toggles.fill ? .55 : 0));
    const creditsBtn = btn('Sources and credits', () => openSheet('Sources and credits', s => {
      for (const t of CREDITS) s.append(el('p', '', t));
      for (const [label, url] of SOURCES) { const a = el('a', '', label); a.href = url; a.target = '_blank'; a.rel = 'noopener'; const p = el('p'); p.append(a); s.append(p); }
      s.append(el('p', 'x-note', 'Planet positions use JPL’s approximate elements (1800–2050). Moon phases other than Earth’s, belt particles, comet tails and all solar activity are illustrative. Sunlight is not dimmed with distance, so outer worlds stay visible. Voyager flyby dates and distances are from NASA/JPL-based sources; their paths between flybys are approximate and the models are simplified.'));
      s.append(el('p', 'x-note', 'Missions: spacecraft facts and their dated sources are shown with each craft. Apophis and 3I/ATLAS elements are JPL solutions as listed by the International Asteroid Warning Network. Spacecraft orbits are illustrative. Landing photographs: NASA, ISRO and NASA/JPL-Caltech.'));
    }));
    menu.append(creditsBtn);

    // destinations
    const rail = el('div', 'x-rail'); rail.setAttribute('role', 'navigation'); rail.setAttribute('aria-label', 'Destinations');
    const chips = [...BODIES, ...CRAFT].map(b => { const c = btn(b.name, () => { endTour(); select(b.id); }); c.dataset.id = b.id; rail.append(c); return c; });

    // time
    const bar = el('div', 'x-time');
    const bPlay = btn('', () => { time.playing = !time.playing; syncTime(); });
    const bDir = btn('', () => { time.dir *= -1; time.playing = true; syncTime(); });
    const speed = el('select'); speed.setAttribute('aria-label', 'Simulation speed');
    SPEEDS.forEach(([l], i) => speed.append(Object.assign(el('option', '', l), { value: i })));
    speed.onchange = () => { time.speed = +speed.value; time.chosen = true; time.playing = true; syncTime(); };
    const date = el('input'); Object.assign(date, { type: 'date', min: '1800-01-01', max: '2050-12-31' }); date.setAttribute('aria-label', 'Simulation date');
    date.onchange = () => { const d = new Date(date.value + 'T12:00:00Z'); if (!isNaN(d)) { time.jd = clamp(jdFromDate(d), JD_MIN, JD_MAX); shownDay = null; } };
    const bNow = btn('Today', () => { time.jd = clamp(jdFromDate(new Date()), JD_MIN, JD_MAX); time.speed = 0; time.dir = 1; time.playing = true; time.chosen = true; syncTime(); });
    const stamp = el('output', 'x-stamp');
    bar.append(bDir, bPlay, speed, date, bNow, stamp);
    let shownDay = null;
    function syncTime() {
      bPlay.textContent = time.playing ? '❚❚ Pause' : '▶ Play';
      bDir.textContent = time.dir > 0 ? 'Time: forward ▸▸' : '◂◂ Time: backward'; bDir.setAttribute('aria-label', 'Time direction: ' + (time.dir > 0 ? 'forward' : 'backward'));
      speed.value = time.speed;
    }

    const caption = el('div', 'x-caption'); caption.setAttribute('aria-live', 'polite'); caption.hidden = true;
    const status = el('div', 'x-status'); status.setAttribute('role', 'status'); status.hidden = true;
    const panel = el('div', 'x-panel'); panel.hidden = true; if (matchMedia('(max-height:520px)').matches) panel.classList.add('min'); panel.setAttribute('role', 'complementary'); panel.setAttribute('aria-label', 'Details');
    const sheet = el('div', 'x-sheet'); sheet.hidden = true;
    const hint = el('p', 'x-hint', matchMedia('(pointer:coarse)').matches ? 'Drag to look around · pinch to zoom · tap a world' : 'Drag to rotate · scroll to zoom · click a world · arrows, +/−, space');
    hud.append(top, scaleNote, menu, panel, caption, status, hint, rail, bar, sheet);
    root.append(bShow);

    let noteTimer = 0;
    function toast(text, action, ms = 5000) {
      clearTimeout(noteTimer); status.textContent = text; status.hidden = !text;
      if (action) status.append(btn(action[0], action[1]));
      else if (text && ms) noteTimer = setTimeout(() => status.hidden = true, ms);
    }
    signal.addEventListener('abort', () => clearTimeout(noteTimer));

    // ---------- camera ----------
    const radiusOf = id => world.bodies[id].r;
    const aspectFit = () => { const a = canvas.clientWidth / canvas.clientHeight; return a < 1 ? 1 / Math.max(a, .45) : 1; };
    const overviewDist = () => ({ explorer: 215, distance: 1500, true: 1500 })[world.mode] * aspectFit() ** .8;
    const baseDist = (id, mode) => mode === 'system' ? overviewDist() : radiusOf(id) * (id === 'sun' ? 5.2 : id === 'saturn' ? 7.2 : id === 'uranus' ? 5.6 : 4.1) * aspectFit();
    const distance = () => baseDist(cam.target, cam.mode) * cam.k;
    const limits = () => cam.mode === 'system' ? [.04, 7] : [(cam.target === 'sun' ? 1.35 : 1.4) / (baseDist(cam.target, 'body') / radiusOf(cam.target)), 40];
    const sunSide = id => { const p = world.bodies[id].pos; return id === 'sun' ? cam.az : Math.atan2(-p.x, -p.z) + .72; };

    function flyTo(id, mode, view, seconds) {
      const fromOrigin = currentOrigin.clone(), d0 = currentDist;
      cam.target = id; cam.mode = mode; cam.k = 1;
      const az = view.az ?? cam.az; let delta = ((az - cam.az) % 6.2832 + 9.4248) % 6.2832 - 3.1416;
      const dur = calm ? 0 : seconds ?? 3.2;
      flight = dur ? { fromOrigin, d0, t: 0, dur, az0: cam.az, az1: cam.az + delta, el0: cam.el, el1: view.el ?? cam.el } : null;
      if (!dur) { cam.az = az; cam.el = view.el ?? cam.el; }
      settle = null;
    }

    function select(id, { quiet } = {}) {
      if (!byId[id] && !craftById[id]) return;
      leaveView();
      lastTarget = id; endFilmIfAny(); skipIntro(); closeSheet();
      if (world.cut) world.setCut(null, false);
      const b = byId[id] || craftById[id];
      // worlds too far to see in the overview get a gentler time step when visited
      if (!time.chosen) { time.speed = 2; syncTime(); }
      const APPROACH = { earth: { az: 1.15, el: .12, text: 'Approaching Earth: an ocean world under moving cloud, with its Moon beyond.' },
        saturn: { az: .25, el: .42, text: 'Saturn: watch the ring system open out. The dark gap is the Cassini Division.' },
        jupiter: { az: .6, el: .08, text: 'Jupiter: belts, zones and storms on a world eleven Earths wide.' },
        sun: { el: .12, text: 'The photosphere. Surface activity shown here is an illustration.' } }[id];
      let az = id === 'sun' ? cam.az : sunSide(id), el_ = APPROACH?.el ?? .18;
      if (id === 'saturn') { // view from the sunlit face of the rings, opened about 24°
        const p = world.bodies.saturn.pole, h = world.bodies.saturn.pos.clone().negate().normalize().applyAxisAngle(new T.Vector3(0, 1, 0), .6);
        const face = Math.sign(h.dot(p)) || 1; h.addScaledVector(p, -h.dot(p)).normalize().multiplyScalar(.91).addScaledVector(p, face * .42);
        az = Math.atan2(h.x, h.z); el_ = Math.asin(clamp(h.y, -1, 1));
      }
      flyTo(id, 'body', { az: az + (APPROACH?.az || 0) * .9, el: el_ + (APPROACH && !calm ? .12 : 0) });
      if (APPROACH && !calm && id !== 'sun') settle = { az, el: el_, wait: 3.2 };
      say(tour || quiet ? null : APPROACH?.text, 7);
      chips.forEach(c => c.setAttribute('aria-current', c.dataset.id === id || c.dataset.id === b.parent));
      rail.querySelector('[aria-current=true]')?.scrollIntoView({ inline: 'center', block: 'nearest', behavior: calm ? 'auto' : 'smooth' });
      kicker.textContent = b.kind === 'craft' ? 'Spacecraft' : b.parent ? `Moon of ${byId[b.parent].name}` : b.kind === 'dwarf' ? 'Dwarf planet' : b.kind === 'star' ? 'Our star' : 'Planet';
      name.textContent = b.name;
      panelTab = 'overview'; renderPanel(id);
      hdFailed = null;
      if (hdId !== id) dropDetail();
      idle = 0;
    }
    function goHome() {
      leaveView(); lastTarget = null;
      endFilmIfAny(); endTour(); skipIntro(); closeSheet(); if (world.cut) world.setCut(null, false); dropDetail();
      flyTo('sun', 'system', { el: .5 }); panel.hidden = true; kicker.textContent = 'Sol system'; name.textContent = 'Overview';
      chips.forEach(c => c.setAttribute('aria-current', false)); say(null);
    }
    function resetView() {
      leaveView();
      if (cam.mode === 'system') flyTo('sun', 'system', { az: .5, el: .5 }, 1.4);
      else flyTo(cam.target, 'body', { az: sunSide(cam.target), el: .18 }, 1.4);
    }

    // ---------- high-resolution surface for the world in view ----------
    function dropDetail() { hdJob?.abort(); hdJob = null; if (hdId) world.restore(hdId); hdId = null; }
    async function loadDetail(id) {
      if (q.tier === 'lite' || hdId === id || hdFailed === id || !HD[id] || (id === 'venus' && toggles.radar)) return;
      dropDetail(); hdId = id;
      const job = hdJob = new AbortController(); signal.addEventListener('abort', () => job.abort(), { once: true });
      const files = HD[id].map(n => n + '.webp').filter(f => manifest[f]);
      if (!files.length) return;
      const total = files.reduce((n, f) => n + manifest[f], 0), got = {};
      const cap = small ? 4096 : null;
      try {
        const maps = [];
        for (const f of files) {
          const bmp = await loadImage(f, { signal: job.signal, size: manifest[f], maxWidth: cap && /(mercury|earth|mars|moon)/.test(f) ? cap : null,
            onBytes: n => { got[f] = n; if (!job.signal.aborted) toast(`Sharpening ${byId[id].name}: ${Math.floor(Object.values(got).reduce((a, b) => a + b, 0) / total * 100)}%`, null, 0); } });
          if (job.signal.aborted || closed) { bmp.close(); return; }
          maps.push([f, bmp]);
        }
        const find = re => maps.find(([f]) => re.test(f))?.[1];
        const make = (b, data) => { const t = world.texture(b, { srgb: !data }); renderer.initTexture(t); return t; };
        const map = find(new RegExp(`^${id}-hd`)), normal = find(/normal/), clouds = find(/clouds/);
        world.detail(id, make(map), normal && make(normal, true), clouds && make(clouds, true));
        toast(`${byId[id].name}: high-resolution surface loaded (${map.width.toLocaleString()} px wide)`, null, 2500);
      } catch (e) {
        if (job.signal.aborted || closed) return;
        hdId = null; hdFailed = id; // wait for the visitor before trying again
        toast(`The high-resolution map for ${byId[id].name} did not load (${e.message}). You are seeing the standard map.`, ['Retry', () => { hdFailed = null; loadDetail(id); }]);
      }
    }

    // ---------- panel ----------
    const row = (dl, k, v) => { if (v == null) return; const d = el('div'); d.append(el('dt', '', k), el('dd', '', v)); dl.append(d); };
    const section = (parent, s) => { parent.append(el('h4', '', s.title)); s.paras.forEach(p => parent.append(el('p', '', p))); };
    const hours = h => h < 48 ? `${fmt(h, 1)} hours` : `${fmt(h / 24, 1)} Earth days`;
    function renderCraft(id) {
      const c = craftById[id];
      panel.hidden = false; panel.textContent = ''; panel.dataset.body = id;
      const head = el('div', 'x-phead');
      const collapse = btn(panel.classList.contains('min') ? '▴' : '▾', () => { const min = panel.classList.toggle('min'); collapse.textContent = min ? '▴' : '▾'; }, 'icon', 'Collapse details');
      head.append(el('div'), collapse); head.firstChild.append(el('h3', '', c.name), el('p', 'x-tag', 'NASA spacecraft, launched 1977'));
      const tabs = [['overview', 'Overview'], ['journey', 'Journey'], ['record', 'Golden Record']];
      if (!tabs.some(t => t[0] === panelTab)) panelTab = 'overview';
      const nav = el('div', 'x-tabs'); nav.setAttribute('role', 'tablist');
      for (const [key, label] of tabs) { const t = btn(label, () => { panelTab = key; renderCraft(id); }); t.setAttribute('role', 'tab'); t.setAttribute('aria-selected', key === panelTab); nav.append(t); }
      const body = el('div', 'x-pbody'); panel.append(head, nav, body);
      if (panelTab === 'overview') {
        const r = craftDistance(c, time.jd), launched = time.jd >= c.nodes[0][0];
        const fig = el('figure', 'x-craftpic'), img = el('img'); img.src = 'assets/space/voyager.jpg'; img.alt = 'Voyager spacecraft: white dish, gold record, three power generators and long booms'; img.width = 1200; img.height = 675;
        fig.append(img, el('figcaption', 'x-note', 'AI-made illustration, not a photograph. Both Voyagers share this design.')); body.append(fig);
        body.append(el('p', 'x-lead', c.line));
        if (!launched) body.append(el('p', 'x-note', 'The date on screen is before launch, so the spacecraft is not shown. Press “Today”.'));
        const dl = el('dl');
        if (launched && time.jd >= c.from[0]) { row(dl, 'Distance from Sun (date shown)', `≈ ${fmt(r, 1)} au (${fmt(r * .1496, 1)} billion km)`); row(dl, 'Sunlight takes', `≈ ${fmt(r * 8.317 / 60, 1)} hours to reach it`); }
        row(dl, 'Speed relative to the Sun', `about ${c.speed} km/s`); row(dl, 'Instruments still working', c.working); body.append(dl);
        body.append(el('p', 'x-note', 'Flyby dates and recent distances are from NASA/JPL-based sources; the drawn path between them is approximate. The model is simplified and hugely enlarged. Status as of December 2026.'));
        const actions = el('div', 'x-actions');
        actions.append(btn('See how far it has gone', () => { const p = world.bodies[id].pos.length(); goHome(); cam.k = clamp(p * 3.3 / overviewDist(), .04, 7); if (flight) flight.el1 = 1.05; else cam.el = 1.05; }, 'primary'));
        body.append(actions);
      } else if (panelTab === 'journey') {
        for (const [when, what] of c.history) { const m = el('div', 'x-mission'); m.append(el('b', '', when), el('p', '', what)); body.append(m); }
      } else {
        GOLDEN.forEach(t => body.append(el('p', '', t)));
        const a = el('a', '', 'See the record’s contents on NASA’s site'); a.href = 'https://science.nasa.gov/mission/voyager/golden-record-contents/'; a.target = '_blank'; a.rel = 'noopener'; body.append(a);
      }
    }
    function renderPanel(id) {
      if (craftById[id]) return renderCraft(id);
      const b = byId[id], c = CONTENT[id];
      panel.hidden = false; panel.textContent = ''; panel.dataset.body = id;
      const head = el('div', 'x-phead');
      const collapse = btn('▾', () => { const min = panel.classList.toggle('min'); collapse.textContent = min ? '▴' : '▾'; collapse.setAttribute('aria-expanded', !min); }, 'icon', 'Collapse details');
      collapse.textContent = panel.classList.contains('min') ? '▴' : '▾';
      head.append(el('div'), collapse);
      head.firstChild.append(el('h3', '', b.name), el('p', 'x-tag', c ? c.tag : `Moon of ${byId[b.parent].name}`));
      panel.append(head);
      const tabs = c ? [['overview', 'Overview'], ['signature', ({ venus: 'Why so hot', earth: 'Magnetic shield', saturn: 'Rings', uranus: 'The tilt', neptune: 'Winds', jupiter: 'Influence', mars: 'Water', pluto: 'Reclassified', mercury: 'Polar ice', moon: 'Far side', sun: 'Activity' })[id]], ['inside', 'Inside'], ['orbit', 'Motion'], ['explore', 'Missions'], ...(MOONS.some(m => m.parent === id) ? [['moons', 'Moons']] : [])]
        : [['overview', 'Overview'], ['orbit', 'Motion']];
      if (!tabs.some(t => t[0] === panelTab)) panelTab = 'overview';
      const nav = el('div', 'x-tabs'); nav.setAttribute('role', 'tablist');
      for (const [key, label] of tabs) { const t = btn(label, () => { panelTab = key; if (key !== 'inside' && world.cut) world.setCut(null, false); renderPanel(id); }); t.setAttribute('role', 'tab'); t.setAttribute('aria-selected', key === panelTab); nav.append(t); }
      const body = el('div', 'x-pbody'); panel.append(nav, body);
      const actions = el('div', 'x-actions');

      if (!c) { // smaller moons
        const m = b;
        if (panelTab === 'overview') {
          body.append(el('p', 'x-lead', m.note));
          const dl = el('dl'); row(dl, 'Diameter', `${fmt(m.r * 2, m.r < 20 ? 1 : 0)} km`); row(dl, 'Surface gravity', `${m.g} m/s² (${fmt(m.g / 9.81 * 100, 2)}% of Earth)`); row(dl, 'Size vs our Moon', `${fmt(m.r / 1737.4, 2)} ×`); body.append(dl);
          if (/triton|charon|pluto/.test(m.id)) body.append(el('p', 'x-note', 'Only part of this moon has been imaged; smooth featureless areas on the globe are unmapped.'));
          if (m.id === 'titan') body.append(el('p', 'x-note', 'The globe shows Titan’s surface as mapped through the haze by Cassini; to the eye it is a featureless orange ball.'));
        } else {
          const dl = el('dl'); row(dl, 'Distance from planet', `${fmt(m.a)} km`); row(dl, 'Orbital period', `${fmt(Math.abs(m.per), 2)} days${m.per < 0 ? ' (backwards)' : ''}`);
          row(dl, 'Rotation', 'Tidally locked: one face always inward'); row(dl, 'Orbit tilt to planet’s equator', `${m.inc}°`); body.append(dl);
          body.append(el('p', 'x-note', 'Where the moon sits along its orbit on a given date is illustrative.'));
        }
        actions.append(btn(`Back to ${byId[b.parent].name}`, () => select(b.parent)));
        body.append(actions); return;
      }

      if (panelTab === 'overview') {
        body.append(el('p', 'x-lead', c.line));
        const facts = el('div', 'x-facts'); for (const [v, k] of c.facts) { const f = el('div'); f.append(el('b', '', v), el('span', '', k)); facts.append(f); } body.append(facts);
        body.append(el('h4', '', 'Physical profile'));
        const dl = el('dl');
        row(dl, 'Mean diameter', `${fmt(b.r * 2)} km (${fmt(b.r / byId.earth.r, 2)} × Earth)`);
        row(dl, 'Mass', `${b.mass >= 1 ? fmt(b.mass, 1) : b.mass} × 10²⁴ kg (${fmt(b.mass / 5.97, b.mass < 1 ? 4 : 2)} × Earth)`);
        row(dl, 'Density', b.density ? `${b.density} g/cm³` : null);
        row(dl, id === 'sun' || /jupiter|saturn|uranus|neptune/.test(id) ? 'Gravity (visible level)' : 'Surface gravity', `${b.g} m/s² (${fmt(b.g / 9.81, 2)} g)`);
        row(dl, 'Escape speed', b.escape ? `${b.escape} km/s` : null);
        row(dl, id === 'sun' ? 'Temperature (surface / core)' : 'Temperature', id === 'sun' ? '≈ 5,500 °C / 15,000,000 °C' : id === 'moon' ? '−173 to 127 °C' : `${b.temp?.[0]} to ${b.temp?.[2]} °C (typical ${b.temp?.[1]})`);
        if (b.moons != null && id !== 'moon') row(dl, 'Known moons', String(b.moons));
        body.append(dl);
        c.sections.forEach(s => section(body, s));
        body.append(el('h4', '', 'Compared with Earth'), el('p', '', c.compare), el('h4', '', c.composition.label));
        const comp = el('div', 'x-compbars'); for (const [n, v] of c.composition.parts) { const r = el('div'), i = el('i'); i.style.width = v + '%'; r.append(el('span', '', n), i, el('em', '', v + '%')); comp.append(r); } body.append(comp);
      } else if (panelTab === 'signature') {
        section(body, c.signature);
        if (id === 'sun') {
          actions.append(btn('Trigger a flare', () => { watchSun(); world.sun.flare(facingRegion()); }, 'primary'),
            btn('Launch an eruption (CME)', () => { watchSun(); world.sun.eject(limbRegion()); }, 'primary'),
            btn(['View: AIA 193 Å', 'View: AIA 171 Å', 'View: AIA 304 Å', 'View: visible light'][+toggles.euv], () => { toggles.euv = (+toggles.euv + 1) % 4; world.sun.uniforms.setView(toggles.euv); renderPanel(id); }));
          body.append(el('p', 'x-note', 'Artistic visualization: sizes are enlarged and time is compressed.'));
        }
        if (id === 'earth') actions.append(btn(toggles.field ? 'Hide magnetic field' : 'Show magnetic field', () => { toggles.field = !toggles.field; world.field.visible = toggles.field; if (toggles.field) cam.k = Math.max(cam.k, 2.4); renderPanel(id); }, 'primary'),
          btn('Asteroid impact simulation', () => playFilm()));
        if (id === 'venus') {
          const bars = el('div', 'x-compbars');
          for (const [n, sun_, t] of [['Mercury', 100, 167], ['Venus', 28, 464], ['Earth', 15, 15]]) { const r = el('div'), i = el('i'); i.style.width = sun_ + '%'; r.append(el('span', '', `${n}: sunlight`), i, el('em', '', `${t} °C mean`)); bars.append(r); }
          body.append(el('h4', '', 'Less sunlight, more heat'), bars, el('p', 'x-note', 'Bar: sunlight arriving at the top of the atmosphere, relative to Mercury’s average.'));
          actions.append(btn(toggles.radar ? 'Restore the clouds' : 'Strip the clouds: radar surface', () => toggleRadar(), 'primary'));
          if (toggles.radar) body.append(el('p', 'x-note', 'Radar map from spacecraft data, shown in false colour.'));
        }
        if (id === 'jupiter') actions.append(btn('See the asteroid belt and Trojans', () => { goHome(); cam.el = 1.2; flight && (flight.el1 = 1.25); cam.k = .72; }, 'primary'));
      } else if (panelTab === 'inside') {
        const on = world.cut === id;
        actions.append(btn(on ? 'Close the cross-section' : 'Cut it open', () => { world.setCut(id, !on); if (!on) { time.playing = false; syncTime(); } renderPanel(id); }, 'primary'));
        body.append(actions);
        LAYERS[id].forEach((l, i) => {
          const r = el('button', 'x-layer'); r.type = 'button'; r.style.setProperty('--c', l.color);
          r.append(el('b', '', l.name), el('span', '', l.text), el('em', '', `inner edge ${fmt((LAYERS[id][i + 1]?.r ?? 0) * b.r)} km from centre`));
          const pic = ['mercury', 'venus', 'earth', 'moon', 'mars'].includes(id) && (/^Crust$/.test(l.name) ? 'crust' : /antle/.test(l.name) ? 'mantle' : /Inner core/.test(l.name) ? 'innercore' : /ore/.test(l.name) ? 'outercore' : null);
          if (pic) { r.classList.add('pic'); r.style.setProperty('--pic', `url("${new URL(`assets/interior/${pic}.jpg`, location.href)}")`); }
          r.onclick = () => { const was = r.classList.contains('on'); body.querySelectorAll('.x-layer').forEach(x => x.classList.remove('on')); r.classList.toggle('on', !was); world.highlightLayer(was ? -1 : i); };
          body.append(r);
        });
        body.append(el('p', 'x-note', 'Layer boundaries come from models constrained by gravity, seismic or magnetic data; some are very uncertain. Surface textures are AI-made illustrations (nobody has photographed a planet’s interior), and thin crusts are drawn thicker so you can see them. Time is paused while cut open.'));
        return;
      } else if (panelTab === 'orbit') {
        const dl = el('dl');
        if (b.el) { const a = b.el[0][0], e = b.el[0][1], i = b.el[0][2];
          row(dl, 'Mean distance from Sun', `${fmt(a, 3)} au (${fmt(a * 149.6, 1)} million km)`);
          row(dl, 'Closest / farthest', `${fmt(a * (1 - e), 3)} / ${fmt(a * (1 + e), 3)} au`);
          row(dl, 'Sunlight travel time', `${fmt(a * 8.317, 1)} minutes`);
          row(dl, 'Orbital period', b.year < 1000 ? `${fmt(b.year, 1)} days` : `${fmt(b.year / 365.25, 2)} years (${fmt(b.year)} days)`);
          row(dl, 'Average orbital speed', `${fmt(2 * Math.PI * a * 149597870.7 / (b.year * 86400), 1)} km/s`);
          row(dl, 'Eccentricity', fmt(e, 4)); row(dl, 'Inclination to ecliptic', `${fmt(Math.abs(i), 2)}°`);
        }
        if (id === 'moon') { row(dl, 'Distance from Earth', '363,300 – 405,500 km'); row(dl, 'Orbital period', '27.32 days (29.53 between new moons)'); row(dl, 'Inclination to ecliptic', '5.14°'); }
        row(dl, id === 'sun' ? 'Rotation at equator' : 'Rotation (sidereal)', id === 'moon' ? '27.32 days, locked to Earth' : hours(b.day) + (b.tilt > 90 ? ', backwards' : ''));
        row(dl, 'Axial tilt', `${b.tilt ?? 6.7}°`);
        body.append(dl);
        if (b.el) body.append(el('p', 'x-note', `On screen now: ${world.mode === 'explorer' ? 'orbit shape and direction are real, spacing is compressed.' : 'orbit spacing is to scale.'}`));
        actions.append(btn('Orbit map', () => openCompare('map')), btn('Compare years', () => openCompare('year')));
      } else if (panelTab === 'explore') {
        body.append(el('h4', '', 'Spacecraft'));
        for (const [n, t] of c.missions) { const m = el('div', 'x-mission'); m.append(el('b', '', n), el('p', '', t)); body.append(m); }
        for (const [title_, items] of [['Discoveries', c.discoveries], ['Open questions', c.questions]]) { const u = el('ul'); items.forEach(t => u.append(el('li', '', t))); body.append(el('h4', '', title_), u); }
        body.append(el('p', 'x-note', 'Mission status as of December 2026.'));
      } else if (panelTab === 'moons') {
        body.append(el('p', '', `${b.moons} known moon${b.moons === 1 ? '' : 's'}. Major ones:`));
        for (const m of MOONS.filter(m => m.parent === id)) {
          const r = el('button', 'x-moon'); r.type = 'button'; r.onclick = () => select(m.id);
          r.append(el('b', '', m.name), el('span', '', `${fmt(m.r * 2)} km · ${fmt(Math.abs(m.per), 2)} d`), el('em', '', m.note)); body.append(r);
        }
        if (id === 'pluto') body.append(el('p', 'x-note', 'The four small moons (Styx, Nix, Kerberos, Hydra) are not modelled.'));
      }
      if (id === 'earth' && panelTab === 'overview') actions.append(btn('Solar eclipse, 2 August 2027', () => { scaleSel.value = 'true'; scaleSel.onchange(); time.jd = jdFromDate(new Date('2027-08-02T10:07:00Z')); time.playing = false; time.chosen = true; shownDay = null; syncTime(); select('earth'); }));
      if (actions.childElementCount) body.append(actions);
    }

    function toggleRadar() {
      toggles.radar = !toggles.radar;
      const o = world.bodies.venus; dropDetail();
      o.plain ||= o.mat.uniforms.map.value;
      o.mat.uniforms.map.value = toggles.radar ? o.radar : o.plain; o.mat.uniforms.limb.value = toggles.radar ? 0 : 1; o.mat.uniforms.bump.value = toggles.radar ? 1 : 0; o.air.visible = !toggles.radar;
      renderPanel('venus');
    }

    const toRegionDir = i => world.sun.regions[i].clone().applyQuaternion(world.sun.spin.quaternion);
    const pickRegion = score => { const v = world.camera.position.clone().sub(world.sun.group.position).normalize(); let best = 0, top_ = -9;
      world.sun.regions.forEach((_, i) => { const s = score(toRegionDir(i).dot(v)); if (s > top_) { top_ = s; best = i; } }); return best; };
    const facingRegion = () => pickRegion(d => d), limbRegion = () => pickRegion(d => -Math.abs(d - .25));
    function watchSun() { if (cam.target !== 'sun' || cam.mode !== 'body') select('sun', { quiet: true }); cam.k = 1.25; if (world.cut) world.setCut(null, false); }
    world.sun.onEvent((type) => { if (cam.target === 'sun' && cam.mode === 'body') say(type === 'cme' ? 'Simulated coronal mass ejection (illustration, not an observation).' : 'Simulated solar flare (illustration, not an observation).', 6); });

    // ---------- captions, intro, tour ----------
    let captionLeft = 0;
    function say(text, seconds = 8) { captionLeft = text ? seconds : 0; caption.hidden = !text; caption.textContent = text || ''; }

    function skipIntro() { if (!intro) return; intro = null; root.classList.remove('intro'); say(null); skipBtn.remove(); }
    const skipBtn = btn('Skip introduction', () => { skipIntro(); }, 'x-skip');

    const TOUR = [
      ['sun', 'overview', 'The Sun holds nearly all the mass of the Solar System. Everything else orbits it.'],
      ['mercury', 'signature', 'Mercury: the closest planet, yet with water ice hidden in polar shadows.'],
      ['venus', 'signature', 'Venus is hotter than Mercury because a crushing carbon dioxide atmosphere traps its heat.'],
      ['earth', 'signature', 'Earth: liquid oceans, moving plates, and a magnetic field that turns aside the solar wind.'],
      ['moon', 'overview', 'The Moon, probably born from a giant impact, keeps one face turned to us.'],
      ['mars', 'signature', 'Mars once had rivers and lakes. Rovers are reading that history in its rocks.'],
      ['jupiter', 'signature', 'Jupiter, whose gravity shapes the asteroid belt and steers comets.'],
      ['saturn', 'signature', 'Saturn’s rings: countless pieces of ice, sculpted into gaps and waves by moons.'],
      ['uranus', 'signature', 'Uranus lies on its side, most likely the scar of ancient collisions.'],
      ['neptune', 'signature', 'Neptune: the windiest planet, powered largely by its own inner heat.'],
      ['pluto', 'signature', 'Pluto, reclassified in 2006, turned out to be a world with glaciers and mountains.'],
    ];
    let narrate = false;
    const tourBar = el('div', 'x-tourbar'); tourBar.hidden = true;
    const tCount = el('span'), bVoice = btn('Narration: off', () => { narrate = !narrate; bVoice.textContent = 'Narration: ' + (narrate ? 'on' : 'off'); bVoice.setAttribute('aria-pressed', narrate); narrate ? speak() : speechSynthesis.cancel(); });
    tourBar.append(btn('◂', () => stepTour(tour.i - 1), '', 'Previous stop'), tCount, btn('▸', () => stepTour(tour.i + 1), '', 'Next stop'), bVoice, btn('End tour', () => endTour()));
    if (!('speechSynthesis' in window)) bVoice.hidden = true;
    hud.append(tourBar);
    function speak() { if (!narrate || !tour) return; speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(TOUR[tour.i][2]); u.rate = .95; speechSynthesis.speak(u); }
    function stepTour(i) {
      if (i >= TOUR.length) { goHome(); return; }
      i = Math.max(0, i); tour = { i, t: 0 };
      const [id, tab, text] = TOUR[i];
      select(id, { quiet: true }); panelTab = tab; renderPanel(id); panel.classList.add('min');
      say(text, 1e9); tCount.textContent = `${i + 1} / ${TOUR.length}`; speak();
    }
    function startTour() { leaveView(); skipIntro(); tour = { i: 0, t: 0 }; tourBar.hidden = false; root.classList.add('touring'); relabel(bTour, 'End tour'); stepTour(0); }
    function endTour() { if (!tour) return; tour = null; tourBar.hidden = true; root.classList.remove('touring'); relabel(bTour, 'Guided tour'); panel.classList.remove('min'); say(null); try { speechSynthesis.cancel(); } catch {} }

    // ---------- comparisons and sheets ----------
    let compare = null;
    function openSheet(label, fill, cls = '') {
      sheet.hidden = false; sheet.className = 'x-sheet ' + cls; sheet.textContent = ''; sheet.setAttribute('role', 'dialog'); sheet.setAttribute('aria-label', label);
      const head = el('div', 'x-shead'); const x = btn('✕', closeSheet, 'icon', 'Close ' + label); head.append(el('h3', '', label), x);
      const inner = el('div', 'x-sbody'); sheet.append(head, inner); fill(inner); menu.hidden = true; x.focus({ preventScroll: true });
    }
    function closeSheet() { sheet.hidden = true; sheet.textContent = ''; compare = null; }
    function openCompare(tab) { leaveView(); endTour(); skipIntro(); openSheet('Compare worlds', inner => { compare = createCompare(inner, { getJd: () => time.jd, fly: id => select(id) }); compare.show(tab); }, 'wide'); }

    // ---------- asteroid impact simulation ----------
    async function playFilm() {
      if (root.querySelector('.sim-cover')) return;
      leaveView();
      const cover = el('div', 'sim-cover', 'Preparing the simulation…'); root.append(cover);
      try {
        if (!film) {
          const { createImpact } = await import('../impact.js');
          if (closed) return;
          const made = await createImpact({ wrap: root, onProgress: k => { cover.textContent = `Preparing the simulation… ${Math.round(k * 100)}%`; }, onStart: () => root.classList.add('cine'), onEnd: () => root.classList.remove('cine') });
          if (closed) return made.destroy();
          film ||= made;
          if (film !== made) made.destroy();
        }
        toast('');
        endTour(); skipIntro(); closeSheet();
        film.play();
        cover.remove();
      } catch (e) {
        cover.remove(); console.error(e); toast('The simulation could not be loaded: ' + e.message, ['Retry', () => { film = null; playFilm(); }]); }
    }
    function endFilmIfAny() { if (film?.playing) film.finish(); }

    // ---------- labels ----------
    const labels = [...ALL, ...CRAFT, ...COMETS.map(c => ({ id: c.id, name: c.name.split('/')[1], comet: c }))].map(b => {
      const n = btn(b.name, () => { if (b.comet) toast(`${b.comet.name}. ${b.comet.note}`, null, 7000); else { endTour(); select(b.id); } }, 'x-label' + (b.parent ? ' moon' : b.comet ? ' comet' : ''));
      labelLayer.append(n); return { b, n };
    });
    const v3 = new T.Vector3(), w3 = new T.Vector3();
    function placeLabels(w, h) {
      const used = [], f = world.camera.projectionMatrix.elements[5] * h / 2;
      const fBody = cam.mode === 'body' ? world.bodies[cam.target] : null;
      for (const { b, n } of labels) {
        let pos, r, show = toggles.labels;
        if (b.comet) { const k = world.comets.find(c => c.c === b.comet); pos = v3.copy(k.pos).sub(currentOrigin); r = 0; show &&= toggles.comets; }
        else { const o = world.bodies[b.id]; pos = v3.copy(o.pos).sub(currentOrigin); r = o.r; show &&= o.group.visible; }
        let x = 0, y = 0;
        if (show) {
          const d = w3.copy(pos).sub(world.camera.position).length();
          const px = r * f / d;
          v3.copy(pos).project(world.camera);
          x = (v3.x + 1) / 2 * w; y = (1 - v3.y) / 2 * h;
          show = v3.z < 1 && x > 0 && x < w && y > 0 && y < h && px < 40;
          if (b.parent) show &&= cam.mode === 'body' && (cam.target === b.parent || byId[cam.target]?.parent === b.parent);
          if (show && fBody && b.id !== cam.target) { // hidden behind the world in view
            const ray = w3.copy(pos).sub(world.camera.position), len = ray.length(); ray.divideScalar(len);
            const toC = world.camera.position.clone().negate(), along = toC.dot(ray);
            if (along > 0 && along < len && toC.lengthSq() - along * along < fBody.r * fBody.r) show = false;
          }
          y += px + 6;
          if (show && used.some(([ux, uy]) => Math.abs(ux - x) < 58 && Math.abs(uy - y) < 17)) show = false;
          if (show) used.push([x, y]);
        }
        n.hidden = !show;
        if (show) n.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translateX(-50%)`;
      }
    }

    // ---------- input ----------
    const pointers = new Map(); let moved = 0, pinch = 0;
    const touched = () => { skipIntro(); settle = null; idle = 0; menu.hidden = true; };
    const zoomBy = f => { if (view?.holding) return view.zoom(f); const [lo, hi] = limits(); cam.k = clamp(cam.k * f, lo, hi); };
    const rotate = (dx, dy) => { if (view?.holding) return view.rotate(dx, dy); cam.az -= dx * .0055; cam.el = clamp(cam.el + dy * .0045, -1.45, 1.45); if (flight) { flight.az0 = flight.az1 = cam.az; flight.el0 = flight.el1 = cam.el; } };
    canvas.addEventListener('pointerdown', e => { canvas.setPointerCapture(e.pointerId); pointers.set(e.pointerId, [e.clientX, e.clientY]); if (pointers.size === 1) moved = 0; pinch = 0; touched(); }, { signal });
    canvas.addEventListener('pointermove', e => {
      const p = pointers.get(e.pointerId); if (!p) return;
      const dx = e.clientX - p[0], dy = e.clientY - p[1]; pointers.set(e.pointerId, [e.clientX, e.clientY]); moved += Math.abs(dx) + Math.abs(dy);
      if (pointers.size > 1) { const [a, b] = [...pointers.values()], gap = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch && gap) zoomBy(pinch / gap); pinch = gap; moved = 99; return; }
      rotate(dx, dy);
    }, { signal });
    const up = e => {
      if (e.type === 'pointerup' && pointers.size === 1 && moved < 8 && !film?.playing && !view?.holding) {
        const box = canvas.getBoundingClientRect(), f = world.camera.projectionMatrix.elements[5] * box.height / 2;
        let best = Infinity, hit = null;
        for (const b of [...ALL, ...CRAFT]) {
          const o = world.bodies[b.id]; if (!o.group.visible) continue;
          const p = o.pos.clone().sub(currentOrigin), d = p.distanceTo(world.camera.position); p.project(world.camera);
          if (p.z > 1) continue;
          const dist = Math.hypot((p.x + 1) / 2 * box.width - (e.clientX - box.left), (1 - p.y) / 2 * box.height - (e.clientY - box.top));
          if (dist < Math.max(22, o.r * f / d) && d < best) { best = d; hit = b.id; }
        }
        if (hit) { endTour(); select(hit); }
      }
      pointers.delete(e.pointerId); pinch = 0;
    };
    canvas.addEventListener('pointerup', up, { signal }); canvas.addEventListener('pointercancel', up, { signal });
    canvas.addEventListener('wheel', e => { e.preventDefault(); touched(); zoomBy(Math.exp(clamp(e.deltaY, -120, 120) * .0016)); }, { passive: false, signal });
    addEventListener('keydown', e => {
      if (e.key === 'Escape') { if (film?.playing) film.finish(); else if (!sheet.hidden) closeSheet(); else if (!menu.hidden) menu.hidden = true; else if (view?.holding) leaveView(); else if (!document.fullscreenElement) close(); return; }
      if (e.key === 'Tab') { const f = [...root.querySelectorAll('button,select,input,a[href]')].filter(n => n.offsetParent && !n.disabled); if (!f.length) return;
        const i = f.indexOf(document.activeElement), next = e.shiftKey ? (i <= 0 ? f.length - 1 : i - 1) : (i + 1) % f.length; e.preventDefault(); f[next].focus(); return; }
      if (/INPUT|SELECT|BUTTON|A/.test(document.activeElement?.tagName)) return;
      const k = e.key;
      if (k === 'ArrowLeft') rotate(20, 0); else if (k === 'ArrowRight') rotate(-20, 0); else if (k === 'ArrowUp') rotate(0, 20); else if (k === 'ArrowDown') rotate(0, -20);
      else if (k === '+' || k === '=') zoomBy(.85); else if (k === '-') zoomBy(1.18); else if (k === ' ') { time.playing = !time.playing; syncTime(); } else return;
      e.preventDefault(); touched();
    }, { signal });

    scaleSel.onchange = () => {
      world.setMode(scaleSel.value, time.jd); world.update(time.jd, currentOrigin, 0, clock, cam.target);
      currentOrigin.copy(world.bodies[cam.target].pos); flight = null; cam.k = 1; currentDist = distance();
      scaleNote.textContent = { explorer: 'Easy view: sizes and distances compressed. Not to scale.', distance: 'Distances to scale. Worlds greatly enlarged.', true: 'True scale: worlds are tiny. Use names or labels to travel.' }[scaleSel.value];
    };
    scaleNote.textContent = 'Easy view: sizes and distances compressed. Not to scale.';

    // ---------- loop ----------
    const currentOrigin = new T.Vector3(); let currentDist = overviewDist(), sizeKey = '', offset = 0, tick = 0;
    function resize() {
      const w = root.clientWidth, h = root.clientHeight;
      if (!w || !h) return;
      // centre the world in the space the panel leaves free
      const sheet_ = view?.holding && root.querySelector('.x-opanel'), box = sheet_ || panel; // the close-up views have their own panel
      const wide = sheet_ ? w > 820 || h <= 520 : w > 820 && h > 520;
      const shown = (sheet_ || !panel.hidden) && !box.classList.contains('min') && !root.classList.contains('cine');
      const wantX = shown && wide ? box.offsetWidth / 2 : 0;
      const wantY = shown && !wide ? (!sheet_ && w > h ? 0 : box.offsetHeight / 2) : 0;
      offset += ((wide ? wantX : wantY) - offset) * .08;
      const key = `${w}x${h}:${offset.toFixed(0)}:${wide}`;
      if (key === sizeKey) return; sizeKey = key;
      renderer.setSize(w, h);
      const c = world.camera; c.aspect = w / h;
      c.setViewOffset(w, h, wide ? offset : 0, wide ? 0 : offset, w, h);
    }

    // keep motion smooth: draw fewer pixels when frames arrive late, sharpen again when there is room
    const topRatio = renderer.getPixelRatio(), lowRatio = Math.min(topRatio, q.tier === 'lite' ? .75 : 1);
    let frames = 0, spent = 0, fast = 0;
    function smooth(raw) {
      if (clock < 4 || raw > .5) return;
      frames++; spent += raw;
      if (frames < 40) return;
      const avg = spent / frames, now_ = renderer.getPixelRatio(); frames = spent = 0;
      fast = avg < 1 / 55 ? fast + 1 : 0;
      const next = avg > 1 / 40 ? Math.max(lowRatio, now_ * .85) : fast > 3 ? Math.min(topRatio, now_ * 1.1) : now_;
      if (next !== now_) { renderer.setPixelRatio(next); sizeKey = ''; fast = 0; }
    }

    let seen = 0, pace = 16.7, odd = false;
    function loop(now) {
      // a 120 Hz screen would draw everything twice as often for no visible gain here, and heat the phone
      pace += (Math.min(now - seen, 50) - pace) * .05; seen = now;
      if (pace < 9.5 && (odd = !odd)) return;
      const raw = (now - last) / 1000, dt = Math.min(raw, .05); last = now; clock += dt;
      if (document.hidden || paused) return;
      smooth(raw);
      resize();
      if (film?.playing) return; // the simulation covers the whole screen
      if (time.playing) {
        const next = time.jd + time.dir * SPEEDS[time.speed][1] * dt;
        if (next < JD_MIN || next > JD_MAX) { time.playing = false; syncTime(); toast('The orbit model is only valid from 1800 to 2050, so time has stopped here.'); }
        time.jd = clamp(next, JD_MIN, JD_MAX);
      }
      world.updatePositions(time.jd);
      // camera
      const target = world.bodies[cam.target];
      if (intro) {
        intro.t += dt;
        const k = clamp(intro.t / 11, 0, 1), s = ease(k);
        currentOrigin.set(0, 0, 0); currentDist = Math.exp(Math.log(overviewDist() * 9) * (1 - s) + Math.log(overviewDist()) * s);
        cam.az = .5 - 1.6 * (1 - s); cam.el = .08 + .42 * s;
        const line_ = k < .34 ? 'Somewhere in the Milky Way, one ordinary star.' : k < .68 ? 'Around it: eight planets, their moons, and countless smaller bodies.' : 'The Solar System, at its positions for today.';
        if (caption.textContent !== line_) say(line_, 6);
        if (k >= 1) skipIntro();
      } else if (flight) {
        flight.t += dt;
        const k = clamp(flight.t / flight.dur, 0, 1), s = ease(k), d1 = distance();
        currentOrigin.copy(flight.fromOrigin).lerp(target.pos, ease(clamp(k * 1.12, 0, 1)));
        const sep = flight.fromOrigin.distanceTo(target.pos);
        currentDist = Math.exp(Math.log(flight.d0) * (1 - s) + Math.log(d1) * s) + Math.sin(Math.PI * k) * sep * .35;
        cam.az = flight.az0 + (flight.az1 - flight.az0) * s; cam.el = flight.el0 + (flight.el1 - flight.el0) * s;
        if (k >= 1) flight = null;
      } else {
        currentOrigin.copy(target.pos);
        currentDist += (distance() - currentDist) * Math.min(1, dt * 10);
        if (settle) { settle.wait -= dt; const k = Math.min(1, dt * .55); cam.az += (settle.az - cam.az) * k; cam.el += (settle.el - cam.el) * k; if (settle.wait < -4) settle = null; }
        if (view?.holding && view.body) loadDetail(view.body);
        else if (cam.mode === 'body' && !view) { idle += dt; if (idle > .2) loadDetail(cam.target); }
      }
      const c = world.camera, R = target.r;
      c.position.set(Math.sin(cam.az) * Math.cos(cam.el), Math.sin(cam.el), Math.cos(cam.az) * Math.cos(cam.el)).multiplyScalar(currentDist);
      c.lookAt(0, 0, 0);
      const gap = currentDist - R * 1.1;
      c.near = Math.max(Math.min(gap * .25, currentDist * .05), currentDist * 1e-4, 1e-7); c.far = 1.5e5; c.updateProjectionMatrix(); c.updateMatrixWorld();
      world.update(time.jd, currentOrigin, calm && cam.target !== 'sun' ? 0 : dt, calm ? clock * .15 : clock, cam.target);
      if (cam.target === 'sun' && cam.mode === 'body' && !calm && !tour && !world.cut && !flight) world.sun.watch(dt);
      root.sound?.near(cam.target === 'sun' ? world.visRadius(byId.sun) / c.position.distanceTo(world.sun.group.position) : 0);
      if (frameHook && !frameHook(dt, calm) && view) { view = null; if (cam.mode === 'system') dropDetail(); }
      renderer.render(world.scene, c);
      if (++tick % 2 === 0) placeLabels(canvas.clientWidth, canvas.clientHeight);
      // interface
      const day = Math.floor(time.jd + .5);
      if (day !== shownDay && document.activeElement !== date) { shownDay = day; date.value = dateFromJd(time.jd).toISOString().slice(0, 10); }
      if (tick % 6 === 0) stamp.textContent = dateFromJd(time.jd).toISOString().slice(0, 16).replace('T', ' ') + ' UTC' + (time.playing ? '' : ' · paused');
      if (captionLeft > 0 && !tour && (captionLeft -= dt) <= 0) say(null);
      if (tour && !flight) { tour.t += dt; if (tour.t > 11) stepTour(tour.i + 1); }
    }

    syncTime();
    return {
      begin(loading) {
        loading.classList.add('out'); setTimeout(() => loading.remove(), 900);
        root.sound = createAudio();
        currentOrigin.set(0, 0, 0);
        renderer.setAnimationLoop(loop);
        if (start && (byId[start] || craftById[start])) select(start);
        else if (wantFilm) { select('earth', { quiet: true }); playFilm(); }
        else if (!calm) { intro = { t: 0 }; root.classList.add('intro'); hud.append(skipBtn); skipBtn.focus({ preventScroll: true }); }
        root.dataset.ready = 'true';
        // hooks used by the automated tests
        root.x = { world, time, cam, renderer, signal, select, goHome, openCompare, playFilm, startTour, enter: enterView, leave: leaveView,
          hook: f => { frameHook = f; }, pause: v => { paused = v; },
          get film() { return film; }, get hd() { return hdId; }, get flying() { return !!flight; }, get viewing() { return !!view?.holding; } };
        import('./extras.js').then(x => x.addMissions(root, T)).then(async m => (await import('./orbits.js')).addOrbits(root, T, root.x, m)).catch(e => console.error('Missions panel', e));
      },
    };
  }

  const first = check();
  if (first.ok) run(); else unsupported(first);
  return { close, root };
}
