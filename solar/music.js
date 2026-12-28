// Background music: starts once the explorer has finished loading. Edit TRACKS to change the paths.
const TRACKS = [['Track 1', 'assets/music/track1.mp3'], ['Track 2', 'assets/music/track2.mp3'], ['Track 3', 'assets/music/track3.mp3']];
export function createMusic(root) {
  document.querySelectorAll('audio').forEach(a => a.pause()); // no double playback with the portfolio player
  const audio = new Audio(), bar = document.createElement('div');
  bar.style.cssText = 'position:absolute;left:8px;top:calc(env(safe-area-inset-top,0px) + 64px);z-index:6;display:flex;gap:8px;align-items:center;padding:6px 10px;border-radius:999px;background:rgba(8,10,18,.78);border:1px solid rgba(255,255,255,.18);color:#fff;max-width:calc(100% - 16px)';
  const icon = d => `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
  const PLAY = 'M7 5l12 7-12 7z', PAUSE = 'M8 5v14M16 5v14', ON = 'M4 9h4l5-4v14l-5-4H4zM17 9a4 4 0 010 6', OFF = 'M4 9h4l5-4v14l-5-4H4zM17 9l5 6M22 9l-5 6';
  bar.innerHTML = '<button type="button" aria-label="Play or pause" style="display:grid;place-items:center;width:32px;height:32px;padding:0;background:none;border:0;color:#fff;cursor:pointer"></button><button type="button" aria-label="Mute" style="display:grid;place-items:center;width:32px;height:32px;padding:0;background:none;border:0;color:#fff;cursor:pointer"></button><input type="range" min="0" max="1" step=".05" value=".4" aria-label="Volume" style="width:70px"><select aria-label="Track" style="background:#10131f;color:#fff;border:0;padding:4px"></select>';
  const [play, mute, vol, pick] = bar.children;
  TRACKS.forEach(([name], i) => pick.add(new Option(name, i)));
  const sync = () => { play.innerHTML = icon(audio.paused ? PLAY : PAUSE); mute.innerHTML = icon(audio.muted ? OFF : ON); };
  sync();
  const start = () => audio.play().catch(sync); // blocked autoplay: the ▶ button starts it
  const load = i => { pick.value = i; audio.src = TRACKS[i][1]; start(); };
  audio.volume = .4;
  audio.onplay = audio.onpause = audio.onvolumechange = sync;
  audio.onended = () => load((+pick.value + 1) % TRACKS.length);
  play.onclick = () => audio.paused ? start() : audio.pause();
  mute.onclick = () => { audio.muted = !audio.muted; };
  vol.oninput = () => { audio.volume = +vol.value; };
  pick.onchange = () => load(+pick.value);
  root.append(bar); load(0);
  return { stop() { audio.onended = null; audio.pause(); audio.removeAttribute('src'); bar.remove(); } };
}
