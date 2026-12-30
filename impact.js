// Asteroid impact simulation: an artistic visualisation shown full screen with its own controls.

const KEY = 'solar-muted';
let muted = (() => { try { return localStorage.getItem(KEY) === '1'; } catch { return false; } })();
const isMuted = () => muted;
const setMuted = v => { muted = v; try { localStorage.setItem(KEY, v ? '1' : '0'); } catch {} };
// downloads the film once, reporting progress, and keeps it on the device
async function prefetch(file, { onBytes }) {
  const res = await fetch(file);
  if (!res.ok) throw new Error('server answered ' + res.status);
  const parts = [], reader = res.body.getReader();
  let got = 0;
  for (;;) { const { done, value } = await reader.read(); if (done) break; parts.push(value); got += value.length; onBytes(got); }
  await (await caches.open('solar-planets-v1')).put(file, new Response(new Blob(parts)));
}

const FILE = 'assets/film/impact.mp4', SIZE = 12616260, HIT = 4.8, FRAME = 1 / 30;
const PHASES = [[0, 'Approach'], [4, 'Entry'], [HIT, 'Impact'], [6, 'Ejecta'], [8, 'Aftermath']];

export async function createImpact({ wrap, onStart, onEnd, onProgress = () => {} }) {
  // the whole file is on the device before it starts, so the network can never make it stutter
  const read = async () => (await (await caches.open('solar-planets-v1')).match(FILE))?.blob();
  let blob = null;
  try {
    blob = await read();
    if (blob?.size !== SIZE) { await prefetch(FILE, { size: SIZE, onBytes: n => onProgress(n / SIZE) }); blob = await read(); }
  } catch (e) { console.warn('Not saved on this device', e); }
  if (!blob) { const res = await fetch(FILE); if (!res.ok) throw new Error('server answered ' + res.status); blob = await res.blob(); }
  const url = URL.createObjectURL(blob.slice(0, blob.size, 'video/mp4'));

  const box = document.createElement('div');
  box.className = 'sim'; box.hidden = true;
  const b = (act, label) => `<button type="button" data-act="${act}">${label}</button>`;
  box.innerHTML = `<div class="sim-view"><video playsinline preload="auto" disablepictureinpicture disableremoteplayback controlslist="nodownload noremoteplayback"></video></div>
    <button type="button" class="sim-start" hidden>Tap to start</button>
    <div class="sim-ui">
      <div class="sim-read"><span class="sim-phase" aria-live="polite"></span><span class="sim-clock"></span></div>
      <input type="range" min="0" max="1000" value="0" aria-label="Timeline">
      <div class="sim-row">${PHASES.map(([t, n]) => `<button type="button" data-t="${t}">${n}</button>`).join('')}</div>
      <div class="sim-row">${b('play', 'Pause')}${b('back', '◂ Step')}${b('next', 'Step ▸')}${b('speed', 'Speed 1×')}${b('loop', 'Loop')}${b('out', 'Zoom −')}${b('in', 'Zoom +')}${b('sound', 'Sound on')}${b('replay', 'Replay')}${b('exit', 'Exit')}</div>
      <p class="sim-note">Artistic simulation · sizes and time are not to scale</p></div>`;
  wrap.append(box);
  const $ = s => box.querySelector(s);
  const view = $('.sim-view'), video = $('video'), start = $('.sim-start'), ui = $('.sim-ui'), line = $('input');
  const phase = $('.sim-phase'), clock = $('.sim-clock'), act = n => $(`[data-act=${n}]`), jumps = [...box.querySelectorAll('[data-t]')];
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  video.src = url;
  let playing = false, frame = 0, last = 0, zoom = 1, x = 0, y = 0, hide = 0, shown = '';

  const run = () => video.play().then(() => { start.hidden = true; }).catch(e => { if (e.name === 'NotAllowedError') start.hidden = false; }); // a pause right after play is not a blocked start
  // controls step aside while it runs; a tap brings them back
  function wake() {
    ui.classList.remove('away'); clearTimeout(hide);
    hide = setTimeout(() => { if (!video.paused) ui.classList.add('away'); }, 2500);
  }
  function jolt() { // the whole picture shakes for a second at the moment of impact
    navigator.vibrate?.([90, 40, 160]);
    if (calm.matches) return;
    view.animate(Array.from({ length: 22 }, (_, i) => { const f = i === 21 ? 0 : (1 - i / 21) ** 1.6 * 22; return { translate: `${(Math.random() - .5) * f}px ${(Math.random() - .5) * f}px` }; }), { duration: 1100 });
  }
  // the screen is only touched when something shown on it has changed
  function tick() {
    const t = video.currentTime;
    if (!video.paused && last < HIT && t >= HIT) jolt();
    last = t;
    const dt = t - HIT, text = `T${dt < 0 ? '−' : '+'}${Math.abs(dt).toFixed(1)} s`;
    const key = text + video.paused;
    if (key !== shown && !ui.classList.contains('away')) {
      shown = key;
      const i = PHASES.findLastIndex(p => t >= p[0]);
      phase.textContent = PHASES[i][1]; clock.textContent = text;
      jumps.forEach((j, k) => j.setAttribute('aria-pressed', k === i));
      if (video.duration) line.value = t / video.duration * 1000;
      act('play').textContent = video.paused ? 'Play' : 'Pause';
    }
    frame = requestAnimationFrame(tick);
  }
  const seek = t => { video.currentTime = Math.max(0, Math.min(video.duration || 0, t)); last = video.currentTime; };
  function place() {
    const mx = (zoom - 1) * box.clientWidth / 2, my = (zoom - 1) * box.clientHeight / 2;
    x = Math.max(-mx, Math.min(mx, x)); y = Math.max(-my, Math.min(my, y));
    video.style.transform = zoom > 1 ? `translate(${x}px,${y}px) scale(${zoom})` : '';
  }
  const voice = () => { video.muted = isMuted(); act('sound').textContent = isMuted() ? 'Sound off' : 'Sound on'; };
  const toggle = () => { if (video.paused) run(); else video.pause(); };
  const ACTS = {
    play: toggle,
    back: () => { video.pause(); seek(video.currentTime - FRAME); },
    next: () => { video.pause(); seek(video.currentTime + FRAME); },
    speed: () => { video.playbackRate = video.playbackRate === 1 ? .5 : 1; act('speed').textContent = `Speed ${video.playbackRate === 1 ? '1' : '0.5'}×`; },
    loop: () => { video.loop = !video.loop; act('loop').setAttribute('aria-pressed', video.loop); },
    out: () => { zoom = Math.max(1, zoom - .25); place(); },
    in: () => { zoom = Math.min(2, zoom + .25); place(); },
    sound: () => { setMuted(!isMuted()); voice(); },
    replay: () => { seek(0); run(); },
    exit: () => finish(),
  };
  ui.onclick = e => {
    const k = e.target.closest('button'); if (!k) return;
    if (k.dataset.t) { seek(+k.dataset.t); run(); } else ACTS[k.dataset.act]();
    wake();
  };
  line.oninput = () => { if (video.duration) seek(line.value / 1000 * video.duration); wake(); };
  start.onclick = () => { run(); wake(); };
  // a tap shows or hides the controls; a drag looks around when zoomed in
  let from = null, moved = 0;
  view.onpointerdown = e => { view.setPointerCapture(e.pointerId); from = [e.clientX, e.clientY]; moved = 0; };
  view.onpointermove = e => { if (!from) return; const dx = e.clientX - from[0], dy = e.clientY - from[1]; from = [e.clientX, e.clientY]; moved += Math.abs(dx) + Math.abs(dy); if (zoom > 1) { x += dx; y += dy; place(); } };
  view.onpointerup = () => { from = null; if (moved < 8) { if (ui.classList.contains('away')) wake(); else ui.classList.add('away'); } };
  view.onpointercancel = () => { from = null; };
  box.oncontextmenu = e => e.preventDefault(); // no long-press or right-click menu
  video.onpause = video.onended = () => { if (playing) wake(); };
  function finish() {
    if (!playing) return;
    playing = false; video.pause(); cancelAnimationFrame(frame); clearTimeout(hide); box.hidden = true;
    dispatchEvent(new CustomEvent('space-audio', { detail: 'end' })); onEnd();
  }
  return {
    get playing() { return playing; }, finish,
    play() {
      if (playing) return;
      playing = true; box.hidden = false; zoom = 1; x = y = 0; place(); shown = '';
      voice(); video.playbackRate = 1; video.loop = false; act('speed').textContent = 'Speed 1×'; act('loop').setAttribute('aria-pressed', false);
      seek(0); dispatchEvent(new CustomEvent('space-audio', { detail: 'film' })); onStart(); wake(); tick(); run();
    },
    destroy() { finish(); video.removeAttribute('src'); video.load(); URL.revokeObjectURL(url); box.remove(); },
  };
}
