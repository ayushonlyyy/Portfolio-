// Mission facts shown by the Missions viewer and the live-scene panels. Status lines are dated: they
// describe what the named source said when last checked (December 2026) and are not live.
export const MISSIONS = {
  ISS: {
    file: 'iss.glb', full: 'International Space Station', agency: 'NASA, Roscosmos, ESA, JAXA, CSA', launch: '20 November 1998 (first module)',
    purpose: 'Crewed research laboratory in low Earth orbit, about 400 km up.',
    status: 'Crewed. Expedition 75 was aboard (NASA station blog, 23 December 2026).',
    facts: ['People have lived aboard without a break since November 2000.', 'It circles Earth about once every 93 minutes.'],
    source: ['NASA station blog', 'https://www.nasa.gov/blogs/spacestation/'],
  },
  'James Webb': {
    file: 'webb.glb', full: 'James Webb Space Telescope', agency: 'NASA, ESA, CSA', launch: '25 December 2021, on an Ariane 5',
    purpose: 'Infrared observatory studying the first galaxies, the birth of stars and the atmospheres of exoplanets.',
    status: 'Active mission (NASA mission page, December 2026).',
    facts: ['Reached its orbit around Sun–Earth L2, about 1.5 million km away, on 24 January 2022.', 'Its main mirror is 6.5 m across.', 'In 2022 it made a clear detection of carbon dioxide in the atmosphere of the exoplanet WASP-39b.'],
    source: ['NASA Webb', 'https://science.nasa.gov/mission/webb/'],
  },
  Hubble: {
    file: 'hubble.glb', full: 'Hubble Space Telescope', agency: 'NASA, ESA', launch: '24 April 1990, aboard shuttle Discovery',
    purpose: 'Observatory for ultraviolet, visible and near-infrared light.',
    status: 'Operating, pointing with a single gyroscope (Scientific American, checked December 2026).',
    facts: ['A flaw in its 2.4 m mirror was corrected by astronauts in 1993.', 'It has made more than 1.7 million observations.'],
    source: ['Scientific American', 'https://www.scientificamerican.com/article/why-the-hubble-space-telescope-still-matters/'],
  },
  Chandra: {
    file: 'chandra.glb', full: 'Chandra X-ray Observatory', agency: 'NASA', launch: '23 July 1999, aboard shuttle Columbia',
    purpose: 'Sees X-rays from hot gas, exploded stars and matter around black holes.',
    status: 'Operating, all subsystems nominal except one detector part, HRC-S (Chandra status report, 14 August 2026).',
    facts: ['Its long elliptical orbit keeps it above Earth’s radiation belts for most of each loop.', 'Its observations of the Bullet Cluster gave strong evidence for dark matter.'],
    source: ['Chandra status', 'https://chandra.si.edu/press/chandraStatus.html?id=1482'],
  },
  Fermi: {
    file: 'fermi.glb', full: 'Fermi Gamma-ray Space Telescope', agency: 'NASA with US and international partners', launch: '11 June 2008',
    purpose: 'Surveys the whole sky in gamma rays, the most energetic light.',
    status: 'Extended mission, spacecraft and instruments healthy (NASA mission page, December 2026).',
    facts: ['Found the Fermi Bubbles, two huge lobes above and below the centre of the Milky Way.', 'Saw gamma rays from the 2017 neutron-star merger also detected in gravitational waves.', 'Has found more than 300 gamma-ray pulsars.'],
    source: ['NASA Fermi', 'https://science.nasa.gov/mission/fermi/'],
  },
  Roman: {
    file: 'roman.glb', full: 'Nancy Grace Roman Space Telescope', agency: 'NASA', launch: '30 August 2026, on a Falcon Heavy',
    purpose: 'Wide-field infrared survey of dark energy, dark matter and exoplanets.',
    status: 'Launched and bound for Sun–Earth L2. NASA’s launch page did not yet report the start of science work (checked December 2026).',
    facts: ['Its mirror is 2.4 m, the same size as Hubble’s.', 'Its camera sees a patch of sky at least 100 times larger than Hubble’s infrared camera.'],
    source: ['NASA Roman launch', 'https://science.nasa.gov/mission/roman-space-telescope/roman-launch/'],
  },
  Tiangong: {
    file: 'tiangong.glb', full: 'Tiangong space station', agency: 'China Manned Space Agency', launch: '29 April 2021 (Tianhe core module)',
    purpose: 'China’s crewed space station and laboratory.',
    status: 'Crewed. The Shenzhou-24 crew arrived on 25 November 2026 (Wikipedia, checked December 2026).',
    facts: ['It orbits about 390 km up, tilted 41.5° to the equator.'],
    source: ['Shenzhou 24', 'https://en.wikipedia.org/wiki/Shenzhou_24'],
  },
};
export const infoHtml = name => {
  const m = MISSIONS[name];
  return `<b>${m.full}</b><br>Agency: ${m.agency}<br>Launched: ${m.launch}<br>Purpose: ${m.purpose}<br>Status: ${m.status}<ul style="margin:6px 0;padding-left:18px">${m.facts.map(f => `<li>${f}</li>`).join('')}</ul><a href="${m.source[1]}" target="_blank" rel="noopener" style="color:#8fd3ff">Source: ${m.source[0]}</a>`;
};
