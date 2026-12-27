// Every supplied still image, at its original resolution.
const ITEMS = [['arrokoth.jpg','Arrokoth, a Kuiper belt object'],['vesta.jpg','Asteroid Vesta'],['venus_surface.jpg','Venus surface map (not visible light)'],['venus.jpg','Venus atmosphere'],['earth_day.jpg','Earth surface map'],['earth_clouds.jpg','Earth with clouds, saved composite'],['earth_night.jpg','Earth at night, Black Marble 2016'],['moon.jpg','Moon, LRO colour map'],['mercury.jpg','Mercury map'],['mars.jpg','Mars map'],['jupiter.jpg','Jupiter map'],['saturn.jpg','Saturn map'],['ring.png','Saturn ring strip'],['pluto.jpg','Pluto map, black where not imaged'],['sun_0094.jpg','Sun, SDO 94 Å'],['sun_0171.jpg','Sun, SDO 171 Å'],['sun_0193.jpg','Sun, SDO 193 Å'],['sun_0304.jpg','Sun, SDO 304 Å'],['sun_HMII.jpg','Sun, HMI intensitygram'],['20240510_000918_512_0304.jpg','Sun 304 Å, 10 May 2024, 00:09'],['20240510_100854_512_0304.jpg','Sun 304 Å, 10 May 2024, 10:08'],['20240510_200730_512_0304.jpg','Sun 304 Å, 10 May 2024, 20:07']];
export function showGallery(card) {
  card.hidden = false;
  card.innerHTML = '<b>Image library</b><br><select aria-label="Image" style="max-width:100%"></select><img alt="" style="display:block;width:100%;margin-top:8px"><a target="_blank" rel="noopener" style="color:#8fd0ff">Open full resolution</a> <small></small>';
  const [pick, img, link, note] = ['select', 'img', 'a', 'small'].map(q => card.querySelector(q));
  for (const [file, label] of ITEMS) pick.add(new Option(label, file));
  pick.onchange = () => {
    note.textContent = 'Loading…';
    img.onload = () => { note.textContent = `${img.naturalWidth} × ${img.naturalHeight}`; };
    img.onerror = () => { note.textContent = 'Failed to load. Choose it again to retry.'; };
    img.src = link.href = 'assets/space/hd/' + pick.value;
  };
  pick.onchange();
}
