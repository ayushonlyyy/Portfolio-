// Asteroid impact simulation: an artistic visualisation shown full screen with its own controls.
const FILE = 'assets/film/impact.mp4', HIT = 4.8;
const PHASES = [[0, 'Approach'], [4, 'Atmospheric entry'], [HIT, 'Impact'], [6, 'Ejecta and shock wave'], [8, 'Aftermath']];

export async function createImpact({ wrap, onStart, onEnd }) {
  // use the copy saved by the loading screen, so it starts at once and never streams
  let url = FILE, local = null;
  try { const hit = await (await caches.open('solar-planets-v1')).match(FILE); if (hit) url = local = URL.createObjectURL(await hit.blob()); } catch {}
  const box = document.createElement('div');
  box.className = 'sim'; box.hidden = true;
  box.innerHTML = `<video playsinline preload="auto"></video>
    <button type="button" class="sim-start" hidden>Tap to start</button>
    <div class="sim-ui"><p class="sim-phase" aria-live="polite"></p>
      <input type="range" min="0" max="1000" value="0" aria-label="Timeline">
      <div class="sim-bar"><button type="button">Pause</button><button type="button">Replay</button><button type="button" aria-pressed="false">Slow motion</button><button type="button">Exit</button></div>
      <p class="sim-note">Artistic simulation · sizes and time are not to scale</p></div>`;
  wrap.append(box);
  const video = box.querySelector('video'), start = box.querySelector('.sim-start'), phase = box.querySelector('.sim-phase'), line = box.querySelector('input');
  const [hold, again, slow, exit] = box.querySelectorAll('.sim-bar button');
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  video.src = url;
  let playing = false, frame = 0, last = 0;

  const run = () => video.play().then(() => { start.hidden = true; }).catch(() => { start.hidden = false; });
  function jolt() { // the whole picture shakes for a second at the moment of impact
    navigator.vibrate?.([90, 40, 160]);
    if (calm.matches) return;
    video.animate(Array.from({ length: 22 }, (_, i) => { const f = i === 21 ? 0 : (1 - i / 21) ** 1.6 * 22; return { transform: `translate(${(Math.random() - .5) * f}px,${(Math.random() - .5) * f}px)` }; }), { duration: 1100 });
  }
  function tick() {
    const t = video.currentTime;
    if (!video.paused && last < HIT && t >= HIT) jolt();
    last = t;
    const name = PHASES.findLast(p => t >= p[0])[1];
    if (phase.textContent !== name) phase.textContent = name;
    if (video.duration) line.value = t / video.duration * 1000;
    hold.textContent = video.paused ? 'Play' : 'Pause';
    frame = requestAnimationFrame(tick);
  }
  const seek = t => { video.currentTime = t; last = t; };
  hold.onclick = () => { if (video.paused) run(); else video.pause(); };
  again.onclick = () => { seek(0); run(); };
  slow.onclick = () => { const on = video.playbackRate === 1; video.playbackRate = on ? .4 : 1; slow.setAttribute('aria-pressed', on); };
  line.oninput = () => { if (video.duration) seek(line.value / 1000 * video.duration); };
  start.onclick = run;
  video.onclick = hold.onclick;
  function finish() {
    if (!playing) return;
    playing = false; video.pause(); cancelAnimationFrame(frame); box.hidden = true;
    dispatchEvent(new CustomEvent('space-audio', { detail: 'end' })); onEnd();
  }
  exit.onclick = finish;
  return {
    get playing() { return playing; }, finish,
    play() {
      if (playing) return;
      playing = true; box.hidden = false; video.playbackRate = 1; slow.setAttribute('aria-pressed', false); seek(0);
      dispatchEvent(new CustomEvent('space-audio', { detail: 'film' })); onStart(); tick(); run();
    },
    destroy() { finish(); video.removeAttribute('src'); video.load(); if (local) URL.revokeObjectURL(local); box.remove(); },
  };
}
