// High-resolution maps from the supplied asset pack, loaded only for the body being viewed.
const HD = { Mercury: 'mercury', Venus: 'venus', Mars: 'mars', Jupiter: 'jupiter', Saturn: 'saturn', Pluto: 'pluto', Moon: 'moon' };
// mean temperature °C, gravity m/s² (rounded NASA fact sheet values), one explanation each
export const FACTS = {
  Mercury: [167, 3.7, 'With almost no atmosphere to hold heat, its nights fall far below freezing while its days are hot enough to melt lead.'],
  Venus: [464, 8.9, 'It is hotter than Mercury because a thick carbon dioxide atmosphere traps heat. The map shows its cloud tops, which hide the ground in visible light.'],
  Earth: [15, 9.8, 'A magnetic field generated in the liquid outer core deflects much of the solar wind.'],
  Mars: [-65, 3.7, 'Olympus Mons and the Valles Marineris canyons record a long volcanic and tectonic past.'],
  Jupiter: [-110, 23.1, 'It holds more than twice the mass of all the other planets combined, and its gravity shapes gaps in the asteroid belt.'],
  Saturn: [-140, 9.0, 'The rings are countless pieces of mostly water ice. Moon resonances help carve their divisions.'],
  Uranus: [-195, 8.7, 'Its axis is tipped about 98°, probably by one or more giant impacts early in its history.'],
  Neptune: [-200, 11.0, 'It radiates more heat than it receives from the Sun, which helps drive extremely fast winds.'],
  Pluto: [-225, 0.7, 'Reclassified as a dwarf planet in 2006 because it has not cleared its orbital neighbourhood. Black areas on the map were not imaged.']
};
// composition, missions, open question
const MORE = {
  Mercury: ['Large iron core, thin rocky shell', 'Mariner 10, MESSENGER, BepiColombo', 'Why is its core so large for its size?'],
  Venus: ['Rock and metal; mostly CO₂ air', 'Venera, Magellan, Akatsuki', 'Are its volcanoes erupting regularly today?'],
  Earth: ['Iron core, rocky mantle; nitrogen and oxygen air', 'Landsat, Terra, Aqua', 'How did Earth get its water?'],
  Mars: ['Iron-rich core and rock; thin CO₂ air', 'Viking, Curiosity, Perseverance', 'Did Mars ever host life?'],
  Jupiter: ['Mostly hydrogen and helium', 'Galileo, Juno, Europa Clipper (en route)', 'What is its deep core like?'],
  Saturn: ['Mostly hydrogen and helium', 'Voyager, Cassini–Huygens', 'How old are the rings?'],
  Uranus: ['Water, ammonia and methane ices around a rocky core', 'Voyager 2 (1986)', 'Why does it give off so little internal heat?'],
  Neptune: ['Water, ammonia and methane ices around a rocky core', 'Voyager 2 (1989)', 'What powers its fierce winds?'],
  Pluto: ['Rock and water ice, with nitrogen ice on the surface', 'New Horizons (2015)', 'Is there an ocean under the ice?']
};
export function createHD(T, renderer) {
  const loader = new T.TextureLoader(), done = new Set();
  const held = [];
  const set = (m, t) => { m.map = t; if (m.isRing) m.emissiveMap = t; m.needsUpdate = true; };
  function swap(mesh, file, note) {
    if (done.has(file)) return;
    done.add(file);
    note.textContent = 'Loading high-resolution map…';
    loader.load('assets/space/hd/' + file, t => {
      t.colorSpace = T.SRGBColorSpace; t.anisotropy = renderer.capabilities.getMaxAnisotropy();
      if (!done.has(file)) return t.dispose(); // viewer has moved on
      const old = mesh.material.map; set(mesh.material, t);
      held.push(() => { set(mesh.material, old); t.dispose(); });
      note.textContent = 'High-resolution map loaded';
    }, undefined, () => { done.delete(file); note.textContent = 'High-resolution map failed. Tap the planet again to retry.'; });
  }
  const release = () => { held.splice(0).reverse().forEach(f => f()); done.clear(); };
  const show = (name, planet, moon, card) => {
    // free the previous body’s large maps before loading the next
    release();
    const [temp, g, text] = FACTS[name], note = document.createElement('small');
    card.insertAdjacentHTML('beforeend', `<br>Mean temperature: ${temp} °C<br>Gravity: ${g} m/s² (Earth 9.8)<p style="margin:6px 0">${text}</p>Composition: ${MORE[name][0]}<br>Missions: ${MORE[name][1]}<br>Open question: ${MORE[name][2]}<br>`);
    card.append(note);
    if (HD[name]) swap(planet.globe, HD[name] + '.jpg', note);
    if (name === 'Saturn') swap(planet.m.children[1], 'ring.png', note);
    if (name === 'Earth') swap(moon, 'moon.jpg', note);
    const alt = { Venus: ['venus_surface.jpg', 'Show surface map'], Earth: ['earth_clouds.jpg', 'Show cloud composite'] }[name];
    if (alt) {
      const b = Object.assign(document.createElement('button'), { type: 'button', textContent: alt[1], onclick: () => { swap(planet.globe, alt[0], note); b.textContent = 'Tap the planet name to restore'; } });
      card.append(b);
    }
  };
  return Object.assign(show, { release });
}
// Real SDO images, shown as pictures: they are single-wavelength views, not surface maps.
export function showSun(card) {
  const views = { '304': '304 Å: chromosphere and prominences', '171': '171 Å: quiet corona and coronal loops', '193': '193 Å: hotter corona', '0094': '94 Å: very hot flaring regions', HMII: 'HMI intensitygram: visible surface and sunspots' };
  card.hidden = false;
  card.innerHTML = '<b style="font-size:18px">The Sun in NASA SDO images</b><br><select aria-label="Wavelength"></select><img alt="" style="display:block;width:100%;margin-top:8px"><small></small>';
  const [pick, img, note] = ['select', 'img', 'small'].map(q => card.querySelector(q));
  for (const [k, label] of Object.entries(views)) pick.add(new Option(label, k));
  pick.onchange = () => {
    note.textContent = 'Loading…';
    img.onload = () => { note.textContent = 'Saved observation, not live. False colour except HMI.'; };
    img.onerror = () => { note.textContent = 'Image failed to load. Choose it again to retry.'; };
    img.src = `assets/space/hd/sun_${pick.value === '304' ? '0304' : pick.value === '171' ? '0171' : pick.value === '193' ? '0193' : pick.value}.jpg`;
  };
  pick.onchange();
}
