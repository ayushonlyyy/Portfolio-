// Sun and Moon panels, deeper planet notes, living prominences.
// name: temperature range °C, axial tilt °, structure, formation and geology, compared with Earth
const D = {
  Mercury: ['-180 to 430', '0.03', 'Crust, thin mantle, very large metal core', 'Heavily cratered; long cliffs formed as the planet cooled and shrank', 'About 38% of Earth’s width'],
  Venus: ['about 464 everywhere', '177', 'Crust, mantle, iron core', 'Surface is mostly volcanic plains', 'Nearly Earth’s size, with about 90 times the surface pressure'],
  Earth: ['-89 to 57', '23.4', 'Crust, mantle, liquid outer and solid inner core', 'Formed about 4.5 billion years ago; plate tectonics renews the surface', 'The reference'],
  Mars: ['-140 to 20', '25.2', 'Crust, mantle, iron-rich core', 'Giant volcanoes, canyons and ancient river valleys', 'About half Earth’s width'],
  Jupiter: ['about -110 at cloud level', '3.1', 'Hydrogen and helium over metallic hydrogen and a diffuse core', 'Likely the first planet to form; no solid surface', 'About 11 Earths wide'],
  Saturn: ['about -140 at cloud level', '26.7', 'Like Jupiter, with less metallic hydrogen', 'No solid surface; less dense than water on average', 'About 9 Earths wide'],
  Uranus: ['about -195', '97.8', 'Gas envelope, icy mantle, rocky core', 'An ice giant, probably struck hard early on', 'About 4 Earths wide'],
  Neptune: ['about -200', '28.3', 'Gas envelope, icy mantle, rocky core', 'An ice giant that probably migrated outward', 'About 3.9 Earths wide'],
  Pluto: ['about -240 to -218', '120', 'Rocky core, water ice mantle', 'Nitrogen ice plains and water ice mountains', 'About 19% of Earth’s width']
};
export function createFinal(T, { scene, sun, card, button, home, chips }) {
  const describe = name => { const [t, tilt, inside, past, earth] = D[name]; card.insertAdjacentHTML('beforeend', `<br>Temperature range: ${t} °C<br>Axial tilt: ${tilt}°<br>Inside: ${inside}<br>History and surface: ${past}<br>Against Earth: ${earth}`); };
  chips.forEach(b => b.addEventListener('click', () => describe(b.textContent)));
  const panel = (label, html) => { button('.sol-actions', label).onclick = () => { home(); card.hidden = false; card.innerHTML = html; }; };
  panel('About the Sun', '<b>The Sun</b><br>A G-type star about 4.6 billion years old and 1.39 million km wide.<br>Inside: core, radiative zone, convective zone.<br>Visible surface about 5,500 °C; the corona exceeds 1 million °C.<br>Open question: what heats the corona so strongly?<br>Missions: SOHO, SDO, Parker Solar Probe, Solar Orbiter.');
  panel('About the Moon', '<b>The Moon</b><br>3,475 km wide, about 384,400 km from Earth, one orbit in 27.3 days.<br>Gravity 1.6 m/s². Temperature about -173 to 127 °C.<br>Likely formed from debris after a giant impact with the young Earth.<br>Surface: bright highlands and dark lava plains.<br>Missions: Apollo, LRO, Chang’e, Chandrayaan.');
  const arcs = new T.Group(); arcs.userData.extra = true; sun.parent.add(arcs);
  const mat = new T.MeshBasicMaterial({ color: 0xff6a1a, transparent: true, opacity: .55, blending: T.AdditiveBlending, depthWrite: false });
  for (let i = 0; i < 6; i++) {
    const a = new T.Mesh(new T.TorusGeometry(.55 + Math.random() * .5, .025, 6, 40, Math.PI), mat);
    const n = new T.Vector3().randomDirection(); a.position.copy(n).multiplyScalar(4.38); a.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), n); arcs.add(a);
  }
  let t = 0;
  return dt => { t += dt; arcs.children.forEach((a, i) => a.scale.set(1, .7 + .5 * Math.sin(t * .4 + i * 2), 1)); };
}
