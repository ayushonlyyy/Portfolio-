// Entry point for the Solar System explorer. Only a small card loads with the page;
// the 3D engine and its imagery are fetched when the visitor chooses to enter.
const stage = document.getElementById('solar-stage');

navigator.serviceWorker?.register('sw.js').catch(() => {});

if (stage) {
  document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href: 'solar/solar.css' }));
  const card = stage.closest('.space-lab') || stage.parentElement;
  const portal = document.createElement('div');
  portal.className = 'x-portal';
  portal.innerHTML = `<div class="x-portal-art" aria-hidden="true"></div>
    <div class="x-portal-copy">
      <p>Real orbits for any date from 1800 to 2050 · spacecraft-based maps · 30+ worlds</p>
      <div class="x-portal-go"><button type="button" class="primary" data-enter>Enter the Solar System</button><button type="button" data-film>Asteroid impact simulation</button></div>
      <div class="x-portal-picks" aria-label="Go straight to"></div>
      <small>HD downloads about 70 MB once and keeps it on your device; older phones get a light 7 MB version. Needs WebGL 2 graphics.</small>
      <small class="x-portal-error" role="alert" hidden></small>
    </div>`;
  stage.style.display = 'none';
  card.querySelectorAll('.solar-controls,.planet-legend').forEach(n => { n.style.display = 'none'; });
  stage.after(portal);
  const note = document.querySelector('.cosmos-footnote');
  if (note) note.firstChild.textContent = 'A scientific visualization with clearly marked scale settings. ';

  let open = false;
  async function enter(options) {
    if (open) return; open = true;
    const error = portal.querySelector('.x-portal-error'); error.hidden = true;
    try {
      const { openExplorer } = await import('./solar/app.js');
      await openExplorer({ ...options, onClose: () => { open = false; } });
    } catch (e) {
      open = false; error.hidden = false;
      error.textContent = 'The explorer could not start. Check your connection, then reload the page to try again.';
      console.error(e);
    }
  }
  portal.querySelector('[data-enter]').onclick = () => enter({});
  portal.querySelector('[data-film]').onclick = () => enter({ film: true });
  for (const [id, name] of [['sun', 'Sun'], ['earth', 'Earth'], ['mars', 'Mars'], ['jupiter', 'Jupiter'], ['saturn', 'Saturn'], ['pluto', 'Pluto'], ['voyager1', 'Voyager 1']]) {
    const b = Object.assign(document.createElement('button'), { type: 'button', textContent: name, onclick: () => enter({ start: id }) });
    portal.querySelector('.x-portal-picks').append(b);
  }
}
