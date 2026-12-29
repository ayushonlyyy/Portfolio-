// The explorer's sound, with no on-screen controls. Track 1 repeats for ever. It fades out as the view closes in on the
// Sun (the Sun sonification takes over) and carries on from where it stopped when the view moves away again.
// During the impact film the film's own sounds play instead.
const FILES = { music: 'assets/music/track1.mp3', horror: 'assets/audio/asteroid_horror_ambience.ogg', blast: 'assets/audio/asteroid_impact_blast.ogg', sun: 'assets/audio/sun_helioseismic_sonification.ogg' };
const LEVEL = { music: .4, horror: .64, blast: .72, sun: .64 };
const FAR = .09, CLOSE = .18; // apparent size of the Sun (radius / distance) where the fade starts and ends

export function createAudio() {
  document.querySelectorAll('audio').forEach(a => a.pause()); // no double playback with the portfolio player
  const ac = new AbortController(), on = (t, e, f) => t.addEventListener(e, f, { signal: ac.signal });
  const ch = {};
  let film = null, paused = false, sunny = 0;
  for (const [name, src] of Object.entries(FILES)) {
    const a = new Audio(); a.preload = 'auto'; a.loop = name !== 'blast'; a.src = src; ch[name] = { a, gain: 0 };
  }
  const goal = name => film ? +(name === (film === 'impact' ? 'blast' : 'horror'))
    : name === 'music' ? 1 - sunny : name === 'sun' ? sunny : 0;
  function tick() {
    for (const [name, c] of Object.entries(ch)) {
      const g = goal(name), step = name === 'blast' && g ? 1 : .025; // about 2 s for a full fade
      c.gain += Math.max(-step, Math.min(step, g - c.gain));
      c.a.volume = Math.max(0, Math.min(1, c.gain * LEVEL[name]));
      const want = !paused && c.gain > .001 && !(name === 'blast' && c.a.ended);
      // a blocked autoplay is retried on the next tap
      if (want && c.a.paused) c.a.play().catch(() => {});
      else if (!want && !c.a.paused) c.a.pause(); // pausing keeps the position
    }
  }
  const timer = setInterval(tick, 50);
  on(window, 'space-audio', e => {
    if (e.detail === 'pause' || e.detail === 'resume') { paused = e.detail === 'pause'; return tick(); }
    paused = false; film = e.detail === 'end' ? null : e.detail;
    if (e.detail === 'approach') { ch.horror.a.currentTime = 0; ch.blast.a.load(); }
    if (e.detail === 'impact') ch.blast.a.currentTime = 0;
    tick();
  });
  on(document, 'pointerdown', () => setTimeout(tick));
  tick();
  return {
    near(size) { this.size = size; const k = Math.max(0, Math.min(1, (size - FAR) / (CLOSE - FAR))); sunny = k * k * (3 - 2 * k); },
    state() { return { size: +this.size?.toFixed(3), sunny: +sunny.toFixed(2), playing: Object.keys(ch).filter(n => !ch[n].a.paused), at: +ch.music.a.currentTime.toFixed(1) }; },
    stop() { ac.abort(); clearInterval(timer); Object.values(ch).forEach(c => { c.a.pause(); c.a.removeAttribute('src'); c.a.load(); }); },
  };
}
