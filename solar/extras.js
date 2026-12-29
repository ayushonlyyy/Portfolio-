// "Missions" panel: real spacecraft models in their own viewer, landing photos and two visitors.
import { GLTFLoader } from './vendor/GLTFLoader.js';
import { DRACOLoader } from './vendor/DRACOLoader.js';
import { MeshoptDecoder } from './vendor/meshopt_decoder_module.js';
const ITEMS = [
  ['ISS', 'iss.glb', 'International Space Station. About 400 km above Earth, crewed without a break since November 2000.'],
  ['James Webb', 'webb.glb', 'Infrared telescope launched 25 December 2021. It works about 1.5 million km away, around the Sun–Earth L2 point.'],
  ['Hubble', 'hubble.glb', 'Launched in 1990 into low Earth orbit.'],
  ['Chandra', 'chandra.glb', 'X-ray observatory launched in 1999.'],
  ['Fermi', 'fermi.glb', 'Gamma-ray space telescope launched in 2008.'],
  ['Roman', 'roman.glb', 'Nancy Grace Roman Space Telescope, NASA’s wide-field infrared survey telescope.'],
  ['Tiangong', 'tiangong.glb', 'China’s space station in low Earth orbit.'],
  ['Apollo 11', 'apollo11.jpg', '20 July 1969, Sea of Tranquility (0.67° N, 23.47° E). The first people walked on the Moon. Photo: NASA.'],
  ['Chandrayaan-3', 'chandrayaan3.jpg', '23 August 2023, near the Moon’s south pole (69.37° S, 32.35° E). India’s first soft landing on the Moon. Photo: ISRO.'],
  ['Perseverance', 'perseverance.png', '18 February 2021, Jezero crater on Mars (18.44° N, 77.45° E). Photographed by its descent stage. Photo: NASA/JPL-Caltech.'],
  ['Apophis 2029', null, 'On 13 April 2029 this asteroid, roughly 340 m across, passes about 32,000 km above Earth. It will not hit.'],
  ['3I/ATLAS', null, 'A comet from another star system, found on 1 July 2025. It passed closest to the Sun in late October 2025, on a path that leaves the Solar System. No threat to Earth.'],
];
// iss.glb holds seven ring-shaped meshes far above the station (y 41, the rest ends near 26). They are in the file itself,
// not caused by decoding, so they are only hidden on screen; the file stays untouched.
const tidy = (scene, file) => { if (file === 'iss.glb') scene.traverse(o => { if (/^(bendedtru|pCylinder)/.test(o.name)) o.visible = false; }); return scene; };
// files saved by the loading screen are read back from this device
async function saved(url) {
  const hit = await (await window.caches?.open('solar-planets-v1'))?.match(url), res = hit || await fetch(url);
  if (!res.ok) throw new Error(res.status);
  return res.blob();
}
export function addMissions(root, T) {
  const css = 'background:rgba(8,10,18,.9);border:1px solid rgba(255,255,255,.22);color:#fff;border-radius:10px;padding:8px 12px;cursor:pointer';
  const open = document.createElement('button'); open.type = 'button'; open.textContent = 'Missions';
  open.style.cssText = css + ';position:absolute;right:8px;top:22%;z-index:8';
  const box = document.createElement('div');
  box.style.cssText = 'position:absolute;inset:0;z-index:20;background:#03050b;color:#fff;display:none;flex-direction:column;padding:calc(env(safe-area-inset-top,0px) + 8px) 8px calc(env(safe-area-inset-bottom,0px) + 8px)';
  box.innerHTML = `<div style="display:flex;gap:6px;overflow-x:auto;flex:none"><button type="button" style="${css}">Close</button>${ITEMS.map((it, i) => `<button type="button" data-i="${i}" style="${css};white-space:nowrap">${it[0]}</button>`).join('')}</div>
    <div style="flex:1;min-height:0;position:relative;touch-action:none"></div><p style="margin:8px 4px;font-size:14px;line-height:1.5" aria-live="polite"></p>`;
  root.append(open, box);
  const [bar, stage, text] = box.children;
  let renderer, scene, cam, pivot, raf = 0, token = 0, zoom = 3, loader, urls = [];
  const clear = () => { pivot?.traverse(o => { o.geometry?.dispose(); [].concat(o.material || []).forEach(m => { for (const v of Object.values(m)) v?.isTexture && v.dispose(); m.dispose(); }); }); pivot?.clear(); stage.querySelector('img')?.remove(); urls.forEach(URL.revokeObjectURL); urls = []; };
  async function ready() {
    if (loader) return loader;
    const files = {}; for (const n of ['draco_wasm_wrapper.js', 'draco_decoder.wasm']) files[n] = URL.createObjectURL(await saved('assets/models/draco/' + n));
    const manager = new T.LoadingManager(); manager.setURLModifier(u => files[u.split('/').pop()] || u);
    return loader ||= new GLTFLoader(manager).setDRACOLoader(new DRACOLoader(manager).setDecoderPath('draco/')).setMeshoptDecoder(MeshoptDecoder);
  }
  const load = async file => tidy((await (await ready()).parseAsync(await (await saved('assets/models/' + file)).arrayBuffer(), '')).scene, file);
  async function setup() {
    renderer = new T.WebGLRenderer({ antialias: true }); renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.toneMapping = T.ACESFilmicToneMapping; renderer.domElement.style.cssText = 'position:absolute;inset:0;width:100%;height:100%';
    stage.append(renderer.domElement);
    scene = new T.Scene(); cam = new T.PerspectiveCamera(40, 1, .01, 100); pivot = new T.Group();
    const sun = new T.DirectionalLight(0xfff4e6, 3.2); sun.position.set(3, 2, 4);
    const fill = new T.DirectionalLight(0x9fb8ff, 1.2); fill.position.set(-4, -1, -2);
    scene.add(pivot, sun, fill, new T.HemisphereLight(0xdde6ff, 0x221a14, 1.4));
    await ready();
    let last = null;
    const dom = renderer.domElement;
    dom.onpointerdown = e => { last = [e.clientX, e.clientY]; dom.setPointerCapture(e.pointerId); };
    dom.onpointermove = e => { if (!last) return; pivot.rotation.y += (e.clientX - last[0]) * .008; pivot.rotation.x += (e.clientY - last[1]) * .008; last = [e.clientX, e.clientY]; };
    dom.onpointerup = dom.onpointercancel = () => { last = null; };
    dom.onwheel = e => { e.preventDefault(); zoom = Math.max(1.2, Math.min(8, zoom * (1 + Math.sign(e.deltaY) * .1))); };
  }
  const frame = () => {
    if (!box.isConnected) { renderer.dispose(); return; }
    const w = stage.clientWidth, h = stage.clientHeight;
    renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix();
    cam.position.set(0, 0, zoom * Math.max(1, 1 / cam.aspect)); renderer.render(scene, cam); raf = requestAnimationFrame(frame);
  };
  async function show(i) {
    const [name, file, info] = ITEMS[i], mine = ++token;
    if (!renderer) await (setup.p ||= setup());
    clear(); zoom = 3; pivot.rotation.set(.25, -.6, 0); renderer.domElement.hidden = !file?.endsWith('.glb');
    text.textContent = file ? 'Loading ' + name + '…' : info;
    if (!file) return;
    try {
      if (file.endsWith('.glb')) {
        const gltf = await loader.parseAsync(await (await saved('assets/models/' + file)).arrayBuffer(), '');
        if (mine !== token) return;
        tidy(gltf.scene, file);
        const b = new T.Box3(); gltf.scene.updateMatrixWorld(true); gltf.scene.traverse(o => { if (o.isMesh && o.visible) b.expandByObject(o); });
        const size = b.getSize(new T.Vector3()), fit = 2 / Math.max(size.x, size.y, size.z);
        gltf.scene.scale.multiplyScalar(fit); gltf.scene.position.sub(b.getCenter(new T.Vector3()).multiplyScalar(fit)); pivot.add(gltf.scene);
        text.textContent = info + ' Drag to rotate.';
      } else {
        const url = URL.createObjectURL(await saved('assets/missions/' + file));
        if (mine !== token) return;
        urls.push(url); const img = new Image(); img.alt = name; img.src = url; img.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;object-fit:contain'; stage.append(img);
        text.textContent = info;
      }
    } catch (e) { console.error(e); if (mine === token) text.textContent = name + ' could not be loaded. ' + e.message; }
  }
  open.onclick = async () => { box.style.display = 'flex'; await show(0); cancelAnimationFrame(raf); frame(); };
  bar.onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.i) show(+b.dataset.i); else { box.style.display = 'none'; cancelAnimationFrame(raf); token++; clear(); } };
  return { load, saved };
}
