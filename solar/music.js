// Background music: starts once the explorer has finished loading. Edit TRACKS to change the paths.
const TRACKS = [['Track 1', 'assets/music/track1.mp3'], ['Track 2', 'assets/music/track2.mp3'], ['Track 3', 'assets/music/track3.mp3']];
export function createMusic(root) {
  document.querySelectorAll('audio').forEach(a => a.pause()); // no double playback with the portfolio player
  const audio = new Audio(), bar = document.createElement('div');
  bar.style.cssText = 'position:absolute;left:8px;top:calc(env(safe-area-inset-top,0px) + 64px);z-index:6;display:flex;gap:6px;align-items:center';
  bar.innerHTML = '<button type="button" aria-label="Play or pause">▶</button><button type="button" aria-label="Mute">🔊</button><input type="range" min="0" max="1" step=".05" value=".4" aria-label="Volume" style="width:70px"><select aria-label="Track"></select>';
  const [play, mute, vol, pick] = bar.children;
  TRACKS.forEach(([name], i) => pick.add(new Option(name, i)));
  const sync = () => { play.textContent = audio.paused ? '▶' : '⏸'; mute.textContent = audio.muted ? '🔇' : '🔊'; };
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
