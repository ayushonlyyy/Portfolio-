// "Missions" panel: real spacecraft models in their own viewer, landing photos, two visitors and the download list.
import { GLTFLoader } from './vendor/GLTFLoader.js';
import { DRACOLoader } from './vendor/DRACOLoader.js';
import { MeshoptDecoder } from './vendor/meshopt_decoder_module.js';
import { MISSIONS, infoHtml } from './missions.js';
const ITEMS = [
  ...Object.entries(MISSIONS).map(([name, m]) => [name, m.file, infoHtml(name)]),
  ['Apollo 11', 'apollo11.jpg', '20 July 1969, Sea of Tranquility (0.67° N, 23.47° E). The first people walked on the Moon. Photo: NASA.'],
  ['Chandrayaan-3', 'chandrayaan3.jpg', '23 August 2023, near the Moon’s south pole (69.37° S, 32.35° E). India’s first soft landing on the Moon. Photo: ISRO.'],
  ['Perseverance', 'perseverance.png', '18 February 2021, Jezero crater on Mars (18.44° N, 77.45° E). Photographed by its descent stage. Photo: NASA/JPL-Caltech.'],
  ['Apophis 2029', null, 'On 13 April 2029 this asteroid, roughly 340 m across, passes about 32,000 km above Earth. It will not hit.'],
  ['3I/ATLAS', null, 'A comet from another star system, found on 1 July 2025. It passed closest to the Sun in late October 2025, on a path that leaves the Solar System. No threat to Earth.'],
];
// every file the panel needs: name, path, type
const ASSETS = [
  ...Object.entries(MISSIONS).map(([name, m]) => [name + ' model', 'assets/models/' + m.file, '3D model (GLB)']),
  ['Apollo Lunar Module model', 'assets/models/apollo-lm.glb', '3D model (GLB)'],
  ['Perseverance rover model', 'assets/models/perseverance.glb', '3D model (GLB)'],
  ['Apophis model', 'assets/models/apophis.glb', '3D model (GLB)'],
  ['Apollo 11 photo', 'assets/missions/apollo11.jpg', 'Photograph (JPEG)'],
  ['Chandrayaan-3 photo', 'assets/missions/chandrayaan3.jpg', 'Photograph (JPEG)'],
  ['Perseverance photo', 'assets/missions/perseverance.png', 'Photograph (PNG)'],
  ['Draco decoder script', 'assets/models/draco/draco_wasm_wrapper.js', 'Decoder (JavaScript)'],
  ['Draco decoder core', 'assets/models/draco/draco_decoder.wasm', 'Decoder (WebAssembly)'],
];
// iss.glb holds seven ring-shaped meshes far above the station (y 41, the rest ends near 26). They are in the file itself,
// not caused by decoding, so they are only hidden on screen; the file stays untouched.
const tidy = (scene, file) => { if (file === 'iss.glb') scene.traverse(o => { if (/^(bendedtru|pCylinder)/.test(o.name)) o.visible = false; }); return scene; };
export const dispose = root3d => root3d?.traverse(o => { o.geometry?.dispose(); [].concat(o.material || []).forEach(m => { for (const v of Object.values(m)) v?.isTexture && v.dispose(); m.dispose(); }); });
export function fitBox(T, object) { // box of what is actually drawn, so hidden meshes do not shift the centre
  const box = new T.Box3(); object.updateMatrixWorld(true);
  object.traverseVisible(o => { if (o.isMesh) box.expandByObject(o); });
  return box;
}
const errors = {}; // path → last loading error
// files saved by the loading screen are read back from this device; anything fetched later is saved too
async function saved(url) {
  let cache;
  try { cache = await window.caches?.open('solar-planets-v1'); } catch {}
  try {
    let res = await cache?.match(url);
    if (!res) {
      res = await fetch(url);
      if (!res.ok) throw new Error('server answered ' + res.status);
      await cache?.put(url, res.clone()).catch(() => {});
    }
    const blob = await res.blob();
    delete errors[url];
    return blob;
  } catch (e) { errors[url] = e.message || String(e); throw e; }
}
export function addMissions(root, T) {
  const css = 'background:rgba(8,10,18,.9);border:1px solid rgba(255,255,255,.22);color:#fff;border-radius:10px;padding:8px 12px;cursor:pointer';
  const open = document.createElement('button'); open.type = 'button'; open.textContent = 'Missions'; open.className = 'x-tool x-extra';
  const box = document.createElement('div');
  box.className = 'x-missions';
  box.style.cssText = 'position:absolute;inset:0;z-index:20;background:#03050b;color:#fff;display:none;flex-direction:column;padding:calc(env(safe-area-inset-top,0px) + 8px) 8px calc(env(safe-area-inset-bottom,0px) + 8px)';
  box.innerHTML = `<div style="display:flex;gap:6px;overflow-x:auto;flex:none"><button type="button" style="${css}">Close</button>${ITEMS.map((it, i) => `<button type="button" data-i="${i}" style="${css};white-space:nowrap">${it[0]}</button>`).join('')}<button type="button" data-files style="${css};white-space:nowrap">Downloads</button></div>
    <div style="flex:1;min-height:0;position:relative;touch-action:none"></div><div style="margin:8px 4px;font-size:14px;line-height:1.5;flex:none;max-height:38%;overflow:auto" aria-live="polite"></div>`;
  root.querySelector('.x-tools').prepend(open); root.append(box);
  const [bar, stage, text] = box.children;
  let renderer, scene, cam, pivot, raf = 0, token = 0, zoom = 3, loading, decoder, urls = [], shown = false;
  const clear = () => { dispose(pivot); pivot?.clear(); stage.querySelectorAll('img,table').forEach(n => n.remove()); urls.forEach(URL.revokeObjectURL); urls = []; };
  const ready = () => loading ||= (async () => {
    const files = {}; for (const n of ['draco_wasm_wrapper.js', 'draco_decoder.wasm']) files[n] = URL.createObjectURL(await saved('assets/models/draco/' + n));
    const manager = new T.LoadingManager(); manager.setURLModifier(u => files[u.split('/').pop()] || u);
    decoder = new DRACOLoader(manager).setDecoderPath('draco/').setWorkerLimit(2);
    return new GLTFLoader(manager).setDRACOLoader(decoder).setMeshoptDecoder(MeshoptDecoder);
  })().catch(e => { loading = null; throw e; });
  // single merged, phone-sized HD files (the separate part files are far too heavy for a phone's memory)
  const HD = { 'iss.glb': 'iss-full.glb', 'roman.glb': 'roman-full.glb' };
  const load = async (file, light) => {
    if (!light && HD[file] && localStorage.getItem('solar-quality') !== 'lite') { try { return await one(HD[file]); } catch (e) { console.error(e); } }
    return one(file);
  };
  const one = async file => {
    const loader = await ready(), path = 'assets/models/' + file, data = await (await saved(path)).arrayBuffer();
    try {
      const { scene } = await loader.parseAsync(data, '');
      scene.traverse(o => [].concat(o.material || []).forEach(m => { if (m.metalness > .35) m.metalness = .35; // no surroundings to mirror here, so full metal would show black
        if (m.transmission) { m.transmission = 0; m.transparent = true; m.opacity = .45; } }));
      return tidy(scene, file);
    } catch (e) { errors[path] = e.message || String(e); throw e; }
  };
  function setup() {
    renderer = new T.WebGLRenderer({ antialias: true }); renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.toneMapping = T.ACESFilmicToneMapping; renderer.domElement.style.cssText = 'position:absolute;inset:0;width:100%;height:100%';
    stage.append(renderer.domElement);
    scene = new T.Scene(); cam = new T.PerspectiveCamera(40, 1, .01, 100); pivot = new T.Group();
    const sun = new T.DirectionalLight(0xfff4e6, 3.2); sun.position.set(3, 2, 4);
    const fill = new T.DirectionalLight(0x9fb8ff, 1.2); fill.position.set(-4, -1, -2);
    scene.add(pivot, sun, fill, new T.HemisphereLight(0xdde6ff, 0x221a14, 1.4));
    const dom = renderer.domElement, touch = new Map(); let gap = 0;
    const clampZoom = z => Math.max(1.2, Math.min(8, z));
    dom.onpointerdown = e => { touch.set(e.pointerId, [e.clientX, e.clientY]); gap = 0; dom.setPointerCapture(e.pointerId); };
    dom.onpointermove = e => {
      const last = touch.get(e.pointerId); if (!last) return;
      if (touch.size === 1) { pivot.rotation.y += (e.clientX - last[0]) * .008; pivot.rotation.x += (e.clientY - last[1]) * .008; }
      touch.set(e.pointerId, [e.clientX, e.clientY]);
      if (touch.size === 2) { const [a, b] = [...touch.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (gap && d) zoom = clampZoom(zoom * gap / d); gap = d; }
    };
    dom.onpointerup = dom.onpointercancel = e => { touch.delete(e.pointerId); gap = 0; };
    dom.onwheel = e => { e.preventDefault(); zoom = clampZoom(zoom * (1 + Math.sign(e.deltaY) * .1)); };
  }
  const frame = () => {
    if (!box.isConnected) { teardown(); return; }
    raf = requestAnimationFrame(frame);
    const w = stage.clientWidth, h = stage.clientHeight;
    if (!renderer || renderer.domElement.hidden || !w || !h) return;
    renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix();
    cam.position.set(0, 0, zoom * Math.max(1, 1 / cam.aspect)); renderer.render(scene, cam);
  };
  function teardown() { // give the second 3D view's memory back
    cancelAnimationFrame(raf); token++; clear();
    if (renderer) { renderer.dispose(); renderer.forceContextLoss(); renderer.domElement.remove(); renderer = null; }
  }
  const mark = i => bar.querySelectorAll('button').forEach(b => b.setAttribute('aria-current', b.dataset.i === String(i) || (i === 'files' && 'files' in b.dataset)));
  async function show(i) {
    const [name, file, info] = ITEMS[i], mine = ++token;
    mark(i); if (!renderer) setup();
    clear(); zoom = 3; pivot.rotation.set(.25, -.6, 0); renderer.domElement.hidden = !file?.endsWith('.glb');
    text.innerHTML = (file ? '<p>Loading ' + name + '…</p>' : '') + info; text.scrollTop = 0;
    if (!file) return;
    try {
      if (file.endsWith('.glb')) {
        const model = await load(file);
        if (mine !== token) return dispose(model);
        const b = fitBox(T, model), size = b.getSize(new T.Vector3()), fit = 2 / Math.max(size.x, size.y, size.z);
        model.scale.multiplyScalar(fit); model.position.sub(b.getCenter(new T.Vector3()).multiplyScalar(fit)); pivot.add(model);
        text.innerHTML = info + '<p><small>Drag to rotate, pinch or scroll to zoom.</small></p>';
      } else {
        const url = URL.createObjectURL(await saved('assets/missions/' + file));
        if (mine !== token) return URL.revokeObjectURL(url);
        urls.push(url); const img = new Image(); img.alt = name; img.src = url; img.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;object-fit:contain'; stage.append(img);
        text.innerHTML = info;
      }
    } catch (e) { console.error(e); if (mine === token) text.textContent = name + ' could not be loaded. ' + e.message; }
  }
  async function showFiles() {
    const mine = ++token; mark('files'); clear(); if (renderer) renderer.domElement.hidden = true;
    text.textContent = 'Checking the files on this device…';
    let sizes = {}, cache;
    try { sizes = await (await fetch('solar/manifest.json')).json(); } catch {}
    try { cache = await window.caches?.open('solar-planets-v1'); } catch {}
    const kb = n => n > 1e6 ? (n / 1e6).toFixed(1) + ' MB' : Math.round(n / 1e3) + ' KB';
    const rows = await Promise.all(ASSETS.map(async ([name, path, type]) => {
      const hit = await cache?.match(path), got = hit ? (await hit.blob()).size : 0, full = sizes[path];
      const state = !hit ? 'Not downloaded' : full && got !== full ? 'Incomplete (' + kb(got) + ')' : 'Downloaded';
      return { name, path, type, size: full, state, cached: !!hit && (!full || got === full), error: errors[path] };
    }));
    if (mine !== token) return;
    const table = document.createElement('table');
    table.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;overflow:auto;font-size:12px;border-spacing:0;text-align:left';
    table.innerHTML = '<tr><th>Asset</th><th>File type</th><th>Size</th><th>Download</th><th>Cached</th><th>Error</th></tr>' + rows.map(r =>
      `<tr data-path="${r.path}"><td>${r.name}</td><td>${r.type}</td><td>${r.size ? kb(r.size) : '?'}</td><td>${r.state}</td><td>${r.cached ? 'Yes' : 'No'}</td><td></td></tr>`).join('');
    rows.forEach((r, i) => { table.rows[i + 1].cells[5].textContent = r.error || 'None'; });
    table.querySelectorAll('th,td').forEach(n => { n.style.cssText = 'padding:6px 8px;border-bottom:1px solid rgba(255,255,255,.15);vertical-align:top'; });
    stage.append(table);
    const missing = rows.filter(r => !r.cached), done = rows.length - missing.length;
    text.textContent = `${done} of ${rows.length} files are saved on this device. `;
    if (missing.length && cache) {
      const again = document.createElement('button'); again.type = 'button'; again.textContent = 'Download missing files'; again.style.cssText = css;
      again.onclick = async () => {
        again.disabled = true; again.textContent = 'Downloading…';
        for (const r of missing) { await cache.delete(r.path); await saved(r.path).catch(() => {}); }
        if (mine === token) showFiles();
      };
      text.append(again);
    }
    if (!cache) text.append('This browser does not allow saving files, so nothing is kept for offline use.');
  }
  const close = () => { shown = false; box.style.display = 'none'; teardown(); root.x?.pause(false); open.focus({ preventScroll: true }); };
  open.onclick = () => { shown = true; root.x?.leave(); root.x?.pause(true); box.style.display = 'flex'; cancelAnimationFrame(raf); show(0); frame(); };
  bar.onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.i) show(+b.dataset.i); else if ('files' in b.dataset) showFiles(); else close(); };
  addEventListener('keydown', e => { if (shown && e.key === 'Escape') { e.stopImmediatePropagation(); close(); } }, { capture: true, signal: root.x?.signal });
  return { load, saved };
}
