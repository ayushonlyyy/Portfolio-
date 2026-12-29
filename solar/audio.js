// One audio manager for the explorer. Priority: impact blast > asteroid ambience > Sun sonification > background music.
const MUSIC = ['assets/music/track1.mp3', 'assets/music/track2.mp3', 'assets/music/track3.mp3'];
const FILES = { horror: 'assets/audio/asteroid_horror_ambience.ogg', blast: 'assets/audio/asteroid_impact_blast.ogg', sun: 'assets/audio/sun_helioseismic_sonification.ogg' };
export function createAudio(root) {
  document.querySelectorAll('audio').forEach(a => a.pause());
  const ac = new AbortController(), on = (t, e, f) => t.addEventListener(e, f, { signal: ac.signal });
  const vol = { master: .8, music: .5, fx: .8 }, ch = {}, missing = new Set();
  let track = 0, film = null, body = null, muted = false, paused = false;
  for (const [name, src] of Object.entries({ music: MUSIC[0], ...FILES })) {
    const a = new Audio(); a.preload = 'auto'; a.loop = name !== 'blast' && name !== 'music'; a.src = src; ch[name] = { a, gain: 0 };
    on(a, 'error', () => { missing.add(name); apply(); });
  }
  const box = document.createElement('div'); box.dataset.audio = ''; box.style.cssText = 'position:absolute;right:8px;top:26%;z-index:9;display:flex;flex-direction:column;align-items:flex-end;gap:6px;pointer-events:none';
  const ui = 'pointer-events:auto;background:rgba(8,10,18,.86);border:1px solid rgba(255,255,255,.2);color:#fff;border-radius:12px';
  const slider = (k, label) => `<label style="display:flex;justify-content:space-between;gap:8px">${label}<input type="range" min="0" max="1" step=".05" value="${vol[k]}" data-v="${k}" style="width:110px"></label>`;
  box.innerHTML = `<button type="button" aria-label="Sound controls" aria-expanded="false" style="${ui};width:44px;height:44px;font-size:11px">Audio</button>
    <div hidden style="${ui};padding:10px;width:220px;font-size:12px;flex-direction:column;gap:8px"><div style="display:flex;gap:6px"><button type="button" data-a="play" style="${ui};flex:1;padding:6px">Pause</button><button type="button" data-a="mute" style="${ui};flex:1;padding:6px">Mute</button></div>
    ${slider('master', 'Master')}${slider('music', 'Music')}${slider('fx', 'Effects')}<select aria-label="Track" style="${ui};padding:4px"><option value="0">Track 1</option><option value="1">Track 2</option><option value="2">Track 3</option></select><small></small></div>`;
  root.append(box);
  const [toggle, panel] = box.children, small = box.querySelector('small'), play = box.querySelector('[data-a=play]'), mute = box.querySelector('[data-a=mute]');
  const scene = () => film ? (film === 'impact' ? 'blast' : 'horror') : body === 'sun' ? 'sun' : 'music';
  const target = () => missing.has(scene()) ? 'music' : scene(); // a missing file falls back to quiet background music
  function note() {
    const lines = [...missing].map(n => 'Missing: ' + (FILES[n] || MUSIC[track]));
    if (scene() === 'sun') lines.unshift('Sun sound is an artistic sonification. Sound does not travel through space.');
    small.textContent = lines.join(' | ');
  }
  const start = c => c.a.play().catch(() => {}); // blocked autoplay: retried on the next tap
  function apply() {
    const t = target(), c = ch[t];
    if (!paused && c.a.paused && !(t === 'blast' && c.a.ended)) start(c);
    note();
  }
  const timer = setInterval(() => { // fades: about 1.2 s between scenes, the blast arrives at once
    const t = target();
    for (const [name, c] of Object.entries(ch)) {
      const goal = name === t ? 1 : 0;
      c.gain = name === 'blast' && goal ? 1 : Math.max(0, Math.min(1, c.gain + (goal ? .04 : t === 'blast' ? -.2 : -.04)));
      const duck = name === 'music' && scene() !== 'music' ? .3 : 1;
      c.a.volume = muted ? 0 : c.gain * duck * vol.master * (name === 'music' ? vol.music : vol.fx) * (name === 'blast' ? .9 : 1);
      if (!c.gain && !c.a.paused) c.a.pause();
    }
  }, 50);
  on(window, 'space-audio', e => {
    if (e.detail === 'pause') { paused = true; Object.values(ch).forEach(c => c.a.pause()); return; }
    if (e.detail === 'resume') { paused = false; apply(); return; }
    paused = false; play.textContent = 'Pause';
    film = e.detail === 'end' ? null : e.detail;
    if (e.detail === 'approach') { ch.horror.a.currentTime = 0; ch.blast.a.load(); }
    if (e.detail === 'impact') ch.blast.a.currentTime = 0;
    apply();
  });
  on(window, 'space-select', e => { body = e.detail; apply(); });
  on(document, 'pointerdown', () => setTimeout(apply));
  on(ch.music.a, 'ended', () => setTrack((track + 1) % MUSIC.length));
  function setTrack(i) { track = i; box.querySelector('select').value = i; missing.delete('music'); ch.music.a.src = MUSIC[i]; apply(); }
  toggle.onclick = () => { panel.hidden = !panel.hidden; panel.style.display = panel.hidden ? 'none' : 'flex'; toggle.setAttribute('aria-expanded', !panel.hidden); };
  play.onclick = () => { paused = !paused; play.textContent = paused ? 'Play' : 'Pause'; if (paused) Object.values(ch).forEach(c => c.a.pause()); else apply(); };
  mute.onclick = () => { muted = !muted; mute.textContent = muted ? 'Unmute' : 'Mute'; };
  box.querySelector('select').onchange = e => setTrack(+e.target.value);
  box.querySelectorAll('[data-v]').forEach(i => { i.oninput = () => { vol[i.dataset.v] = +i.value; }; });
  apply();
  return {
    state: () => ({ scene: scene(), missing: [...missing], playing: Object.keys(ch).filter(n => !ch[n].a.paused), vol: Object.fromEntries(Object.entries(ch).map(([n, c]) => [n, +c.a.volume.toFixed(2)])) }),
    stop() { ac.abort(); clearInterval(timer); Object.values(ch).forEach(c => { c.a.pause(); c.a.removeAttribute('src'); c.a.load(); }); box.remove(); },
  };
}
