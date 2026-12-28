// Scientific data only: no rendering code here.
// Orbits: JPL "Approximate Positions of the Planets" Keplerian elements (valid 1800–2050).
// Physical values: NASA/GSFC planetary fact sheets and JPL Solar System Dynamics (rounded).
// Pole directions and rotation: IAU Working Group on Cartographic Coordinates.
export const AU = 149597870.7; // km
export const SUN_R = 695700;

// [a (au), e, i (deg), mean longitude, longitude of perihelion, ascending node] + the same per century
const el = {
  mercury: [[.38709927,.20563593,7.00497902,252.2503235,77.45779628,48.33076593],[3.7e-7,1.906e-5,-.00594749,149472.67411175,.16047689,-.12534081]],
  venus:   [[.72333566,.00677672,3.39467605,181.9790995,131.60246718,76.67984255],[3.9e-6,-4.107e-5,-.0007889,58517.81538729,.00268329,-.27769418]],
  earth:   [[1.00000261,.01671123,-1.531e-5,100.46457166,102.93768193,0],[5.62e-6,-4.392e-5,-.01294668,35999.37244981,.32327364,0]],
  mars:    [[1.52371034,.0933941,1.84969142,-4.55343205,-23.94362959,49.55953891],[1.847e-5,7.882e-5,-.00813131,19140.30268499,.44441088,-.29257343]],
  jupiter: [[5.202887,.04838624,1.30439695,34.39644051,14.72847983,100.47390909],[-1.1607e-4,-1.3253e-4,-.00183714,3034.74612775,.21252668,.20469106]],
  saturn:  [[9.53667594,.05386179,2.48599187,49.95424423,92.59887831,113.66242448],[-.0012506,-5.0991e-4,.00193609,1222.49362201,-.41897216,-.28867794]],
  uranus:  [[19.18916464,.04725744,.77263783,313.23810451,170.9542763,74.01692503],[-.00196176,-4.397e-5,-.00242939,428.48202785,.40805281,.04240589]],
  neptune: [[30.06992276,.00859048,1.77004347,-55.12002969,44.96476227,131.78422574],[2.6291e-4,5.105e-5,3.5372e-4,218.45945325,-.32241464,-.00508664]],
  pluto:   [[39.48211675,.2488273,17.14001206,238.92903833,224.06891629,110.30393684],[-3.1596e-4,5.17e-5,4.818e-5,145.20780515,-.04062942,-.01183482]],
};

// radius km, mass 1e24 kg, gravity m/s², day = sidereal rotation hours, pole [RA, Dec], w0/wd = prime meridian,
// year in days, temp [min, mean, max] °C, tilt to orbit (deg), moons = known natural satellites (2026)
const P = (id, name, kind, r, mass, g, day, pole, w0, wd, year, temp, tilt, moons, extra) =>
  ({ id, name, kind, r, mass, g, day, pole, w0, wd, year, temp, tilt, moons, el: el[id], ...extra });

export const BODIES = [
  { id:'sun', name:'Sun', kind:'star', r:SUN_R, mass:1989100, g:274, day:609.12, pole:[286.13,63.87], w0:84.176, wd:14.1844,
    temp:[4100,5500,15000000], tilt:7.25, moons:0, density:1.41, escape:617.6 },
  P('mercury','Mercury','planet',2439.7,.330,3.7,1407.6,[281.01,61.41],329.55,6.1385,87.97,[-173,167,427],.03,0,{density:5.43,escape:4.3}),
  P('venus','Venus','planet',6051.8,4.87,8.9,5832.5,[272.76,67.16],160.2,-1.4814,224.70,[462,464,467],177.4,0,{density:5.24,escape:10.4}),
  P('earth','Earth','planet',6371,5.97,9.8,23.934,[0,90],190.147,360.9856235,365.256,[-89,15,57],23.4,1,{density:5.51,escape:11.2}),
  P('mars','Mars','planet',3389.5,.642,3.7,24.623,[317.68,52.89],176.63,350.892,686.98,[-153,-65,20],25.2,2,{density:3.93,escape:5.0}),
  P('jupiter','Jupiter','planet',69911,1898,23.1,9.925,[268.06,64.5],284.95,870.536,4332.59,[-145,-110,-108],3.1,115,{density:1.33,escape:59.5,polarR:66854,eqR:71492}),
  P('saturn','Saturn','planet',58232,568,9.0,10.656,[40.59,83.54],38.9,810.794,10759.2,[-178,-140,-139],26.7,293,{density:.69,escape:35.5,polarR:54364,eqR:60268}),
  P('uranus','Uranus','planet',25362,86.8,8.7,17.24,[257.31,-15.18],203.81,-501.16,30688.5,[-224,-195,-193],97.8,29,{density:1.27,escape:21.3}),
  P('neptune','Neptune','planet',24622,102,11.0,16.11,[299.36,43.46],249.98,541.14,60182,[-218,-200,-198],28.3,16,{density:1.64,escape:23.5}),
  P('pluto','Pluto','dwarf',1188.3,.0130,.62,153.29,[132.99,-6.16],302.7,56.362,90560,[-240,-232,-218],119.5,5,{density:1.85,escape:1.2}),
];

// Moons: parent, radius km, semi-major axis km, period days (negative = retrograde), inclination to parent's equator.
// tex: false would mean "no verified map". Orbit phase (except Earth's Moon) is illustrative.
const M = (id,name,parent,r,a,per,inc,g,note) => ({ id,name,parent,kind:'moon',r,a,per,inc,g,note });
export const MOONS = [
  M('moon','Moon','earth',1737.4,384400,27.322,5.14,1.62,'Formed from debris of a giant impact; slowly receding by 3.8 cm per year.'),
  M('phobos','Phobos','mars',11.1,9376,.319,1.1,.0057,'Orbits faster than Mars turns, and is spiralling inward.'),
  M('deimos','Deimos','mars',6.2,23463,1.263,1.8,.003,'Small, smooth outer moon covered in loose regolith.'),
  M('io','Io','jupiter',1821.6,421800,1.769,.04,1.8,'The most volcanically active body known, heated by tides.'),
  M('europa','Europa','jupiter',1560.8,671100,3.551,.47,1.31,'An ice shell over a global salt-water ocean.'),
  M('ganymede','Ganymede','jupiter',2634.1,1070400,7.155,.2,1.43,'Largest moon; the only one with its own magnetic field.'),
  M('callisto','Callisto','jupiter',2410.3,1882700,16.689,.19,1.24,'One of the most heavily cratered surfaces known.'),
  M('mimas','Mimas','saturn',198.2,185540,.942,1.57,.064,'Dominated by the 139 km crater Herschel.'),
  M('enceladus','Enceladus','saturn',252.1,238040,1.370,0,.113,'South-polar jets vent a subsurface ocean into space.'),
  M('tethys','Tethys','saturn',531,294670,1.888,1.12,.146,'Almost pure water ice, cut by the Ithaca Chasma rift.'),
  M('dione','Dione','saturn',561.4,377420,2.737,.02,.232,'Bright ice cliffs trace ancient fractures.'),
  M('rhea','Rhea','saturn',763.8,527070,4.518,.35,.264,'Saturn’s second-largest moon, an old icy world.'),
  M('titan','Titan','saturn',2574.7,1221870,15.945,.33,1.35,'Thick nitrogen atmosphere, rain and seas of methane.'),
  M('iapetus','Iapetus','saturn',734.5,3560840,79.32,15.5,.223,'One hemisphere is far darker than the other.'),
  M('miranda','Miranda','uranus',235.8,129900,1.413,4.34,.079,'Jumbled terrain with cliffs many kilometres high.'),
  M('ariel','Ariel','uranus',578.9,190900,2.520,.04,.269,'The brightest and geologically youngest large Uranian surface.'),
  M('umbriel','Umbriel','uranus',584.7,266000,4.144,.13,.2,'Dark, ancient, heavily cratered.'),
  M('titania','Titania','uranus',788.4,436300,8.706,.08,.367,'Largest moon of Uranus, split by great canyons.'),
  M('oberon','Oberon','uranus',761.4,583500,13.463,.07,.346,'Outermost large moon, old and cratered.'),
  M('triton','Triton','neptune',1353.4,354760,-5.877,157,.779,'Orbits backwards: almost certainly a captured Kuiper belt object.'),
  M('charon','Charon','pluto',606,19596,6.387,0,.288,'So large that the pair’s shared centre of mass lies outside Pluto.'),
];
Object.assign(MOONS[0], { mass: .0735, density: 3.34, escape: 2.4, temp: [-173, -20, 127], day: 655.7, tilt: 6.7 });
MOONS.forEach(m => { const p = BODIES.find(b => b.id === m.parent); m.pole = p.pole; if (m.id === 'moon') m.pole = [270,66.54]; });
export const ALL = [...BODIES, ...MOONS];
export const byId = Object.fromEntries(ALL.map(b => [b.id, b]));

// Comets: perihelion JD, a (au), e, i, node, argument of perihelion
export const COMETS = [
  { id:'halley', name:'1P/Halley', tp:2446470.96, a:17.834, e:.96714, i:162.26, node:58.42, peri:111.33, note:'Returns about every 75–76 years; next perihelion 2061.' },
  { id:'encke', name:'2P/Encke', tp:2460240.0, a:2.215, e:.848, i:11.78, node:334.57, peri:186.54, note:'Shortest-period bright comet: about 3.3 years.' },
  { id:'cg', name:'67P/Churyumov–Gerasimenko', tp:2459521.0, a:3.457, e:.6497, i:3.87, node:36.33, peri:22.13, note:'Orbited and landed on by ESA’s Rosetta mission, 2014–2016.' },
];
