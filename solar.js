// The Solar System lives on its own site. This card opens it through a doorway screen, and keeps
// the asteroid impact simulation here.
const SOLAR_URL = 'https://example.com/'; // TODO: replace with the Solar System site's address
const stage = document.getElementById('solar-stage');

if (stage) {
  document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href: 'sim.css' }));
  const card = stage.closest('.space-lab') || stage.parentElement;
  const portal = document.createElement('div');
  portal.className = 'x-portal';
  portal.innerHTML = `<div class="x-portal-art" aria-hidden="true"></div>
    <div class="x-portal-copy">
      <p>Real orbits, spacecraft, landing sites and comets, in 3D</p>
      <div class="x-portal-go"><button type="button" class="primary" data-enter>View Solar System</button><button type="button" data-film>Asteroid impact simulation</button></div>
      <p class="x-portal-error" role="alert" hidden></p>
    </div>`;
  stage.style.display = 'none';
  card.querySelectorAll('.solar-controls,.planet-legend').forEach(n => { n.style.display = 'none'; });
  stage.after(portal);
  const note = document.querySelector('.cosmos-footnote');
  if (note) note.firstChild.textContent = 'A scientific visualization with clearly marked scale settings. ';

  let door = null, timer = 0;
  portal.querySelector('[data-enter]').onclick = () => {
    if (door) return;
    document.querySelectorAll('audio').forEach(a => a.pause());
    door = Object.assign(document.createElement('div'), { className: 'door', innerHTML: '<i aria-hidden="true"></i><span>Entering the Solar System</span>' });
    door.setAttribute('role', 'status');
    document.body.append(door);
    timer = setTimeout(() => location.assign(SOLAR_URL), 1400);
  };
  // coming back with the Back button must not leave the doorway on screen
  addEventListener('pageshow', () => { clearTimeout(timer); door?.remove(); door = null; });

  let film = null, busy = false;
  portal.querySelector('[data-film]').onclick = async () => {
    if (busy || film?.playing) return;
    busy = true;
    const error = portal.querySelector('.x-portal-error'); error.hidden = true;
    document.querySelectorAll('audio').forEach(a => a.pause());
    const wrap = Object.assign(document.createElement('div'), { className: 'x-root' });
    const cover = Object.assign(document.createElement('div'), { className: 'sim-cover', textContent: 'Preparing the simulation…' });
    const overflow = document.body.style.overflow;
    const close = () => { wrap.remove(); document.body.style.overflow = overflow; film = null; };
    wrap.append(cover); document.body.append(wrap); document.body.style.overflow = 'hidden';
    try {
      const { createImpact } = await import('./impact.js');
      film = await createImpact({ wrap, onProgress: k => { cover.textContent = `Preparing the simulation… ${Math.min(100, Math.round(k * 100))}%`; }, onStart: () => {}, onEnd: () => { film.destroy?.(); close(); } });
      cover.remove(); film.play();
    } catch (e) {
      close(); console.error(e);
      error.hidden = false; error.textContent = 'The simulation could not be loaded. Check your connection and try again.';
    }
    busy = false;
  };
}
