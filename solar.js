// 3D solar system styled after the reference footage. Drag to rotate, tap a planet to zoom.
const st = document.getElementById('solar-stage'), $ = id => document.getElementById(id);

// pictures and sounds are kept on the device for the next visit
navigator.serviceWorker?.register('sw.js').catch(() => {});

const veil = document.createElement('div');
veil.className = 'solar-loading'; veil.setAttribute('role', 'status');
veil.innerHTML = '<div class="sl-sky"><i class="sl-sun"></i><i class="sl-orbit a"><b></b></i><i class="sl-orbit b"><b></b></i></div><p>Waking up the solar system…</p><div class="sl-bar"><span></span></div><small>0%</small>';
document.head.append(Object.assign(document.createElement('style'), { textContent: `
  #solar-stage{position:relative}
  .solar-loading{position:absolute;inset:0;z-index:30;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;background:#000;border-radius:16px;color:#e9e4dc;font:600 12px 'Space Grotesk',sans-serif;letter-spacing:.08em;transition:opacity .6s}
  .sl-sky{position:relative;width:130px;height:130px}.sl-sun{position:absolute;inset:47px;border-radius:50%;background:radial-gradient(circle,#fff3c4,#ffad3b 55%,#ff6a00);box-shadow:0 0 30px 8px #ff932f66}
  .sl-orbit{position:absolute;border:1px solid #ffffff26;border-radius:50%;animation:sl-spin 2.4s linear infinite}.sl-orbit.a{inset:27px}.sl-orbit.b{inset:4px;animation-duration:4s}
  .sl-orbit b{position:absolute;top:-5px;left:calc(50% - 5px);width:10px;height:10px;border-radius:50%;background:#6fc3ff;box-shadow:0 0 10px #6fc3ff}.sl-orbit.b b{background:#ffb38a;box-shadow:0 0 10px #ffb38a}
  .sl-bar{width:min(220px,60%);height:5px;border-radius:9px;background:#ffffff1c;overflow:hidden}.sl-bar span{display:block;height:100%;width:0;background:linear-gradient(90deg,#6fc3ff,#ffb38a);transition:width .3s}
  .solar-loading p{margin:0}@keyframes sl-spin{to{transform:rotate(360deg)}}` }));

const stage = (n, text) => { const p = veil.querySelector('p'); if (p) p.textContent = `${n}/8 ${text}`; };
async function start() { try {
  st.append(veil);
  const gl = document.createElement('canvas').getContext('webgl2');
  const max = gl ? gl.getParameter(gl.MAX_TEXTURE_SIZE) : 0;
  gl?.getExtension('WEBGL_lose_context')?.loseContext();
  if (max < 8192) {
    veil.innerHTML = `<div style="max-width:320px;padding:16px;text-align:center;line-height:1.7"><b>YOUR DEVICE CANNOT SUPPORT THIS EXPERIENCE</b><p>This Solar System exploration experience requires more powerful graphics hardware. Unfortunately, your current device does not meet the minimum requirements for this experience.</p><p>Detected: ${gl ? 'maximum texture size ' + max : 'WebGL 2 is not available'}. Required: WebGL 2 and 8192 textures. Try an up-to-date browser with hardware acceleration on.</p><button type="button">Check again</button> <a href="#" style="color:#6fc3ff">Back to portfolio</a></div>`;
    veil.querySelector('button').onclick = () => { veil.innerHTML = ''; veil.remove(); location.reload(); };
    veil.querySelector('a').onclick = e => { e.preventDefault(); scrollTo({ top: 0, behavior: 'smooth' }); };
    return;
  }
  if (navigator.deviceMemory < 4) veil.append('Low device memory detected: large maps may load slowly.');
  const { createHD, showSun } = await import('./hd.js');
  const { createExplore } = await import('./explore.js');
  const { createVisuals } = await import('./visuals.js');
  const { createFinale } = await import('./finale.js');
  const { showGallery } = await import('./gallery.js');
  const { createFinal } = await import('./final.js');
  const { createRealism } = await import('./realism.js');
  stage(1, 'Initializing space environment');
  const T = await import('https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.min.js');
  const { createImpact } = await import('./impact.js');
  const manager = new T.LoadingManager();
  manager.onProgress = (file, loaded, total) => {
    const k = Math.round(loaded / total * 100);
    veil.querySelector('.sl-bar span').style.width = `${k}%`; veil.querySelector('small').textContent = `${k}% · ${loaded}/${total}`;
    stage(2, `Loading astronomical assets: ${file.split('/').pop()}`);
  };
  // the blast's pictures load separately, after the solar system is already on screen
  const extras = new T.LoadingManager();
  let startExtras; const whenShown = new Promise(done => { startExtras = done; });
  const r = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  r.setPixelRatio(Math.min(devicePixelRatio, innerWidth < 700 ? 2 : 3)); // full screen resolution, also on sharp phone screens
  r.setClearColor(0x07080b);
  const s = new T.Scene(), cam = new T.PerspectiveCamera(40, 1, .1, 900), L = new T.TextureLoader(manager);
  const failed = [];
  manager.onError = file => failed.push(file.split('/').pop());
  manager.itemStart('scene'); // held open until everything below has been set up
  const load = f => { const t = L.load('assets/space/' + f); t.colorSpace = T.SRGBColorSpace; t.anisotropy = r.capabilities.getMaxAnisotropy(); return t; };
  const ambient = new T.AmbientLight(0x8899bb, .45);
  s.add(ambient, new T.PointLight(0xfff2df, 2.8, 0, 0));
  const sky = L.load('assets/skins/stars.jpg'); sky.colorSpace = T.SRGBColorSpace; sky.mapping = T.EquirectangularReflectionMapping; s.background = sky;

  // canvas-painted gradients for glows and shadows
  const paint = (size, draw) => {
    const c = document.createElement('canvas'); c.width = c.height = size;
    draw(c.getContext('2d'), size);
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t;
  };
  const radial = stops => paint(512, (x, n) => {
    const g = x.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
    stops.forEach(([p, col]) => g.addColorStop(p, col));
    x.fillStyle = g; x.fillRect(0, 0, n, n);
  });

  const flat = (w, h, map, extra) => {
    const m = new T.Mesh(new T.PlaneGeometry(w, h),
      new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false, ...extra }));
    m.rotation.x = -Math.PI / 2; return m;
  };
  // dust disk: main picture, a fainter second layer above it, and thousands of real 3D grains
  const disk = flat(84, 84, load('disk.jpg'), { blending: T.AdditiveBlending });
  disk.position.y = -1.3; s.add(disk);
  const haze = flat(86, 86, load('disk2.jpg'), { blending: T.AdditiveBlending, opacity: .22 });
  haze.position.y = -1.05; s.add(haze);
  const grains = [];
  L.load('assets/space/disk.jpg', t => {
    const c = document.createElement('canvas'), n = c.width = c.height = 512, x = c.getContext('2d');
    x.drawImage(t.image, 0, 0, n, n);
    const px = x.getImageData(0, 0, n, n).data, total = innerWidth < 700 ? 3000 : 6000;
    const dot = radial([[0, '#fff'], [.4, '#fffc'], [1, '#fff0']]);
    // three bands, so inner dust can circle faster than outer dust
    [[5, 15, .016], [15, 26, .009], [26, 39, .005]].forEach(([near, far, speed]) => {
      const pos = [], col = [];
      for (let i = 0; i < total * 3 && pos.length < total * 3; i++) {
        const a = Math.random() * 6.283, d = near + Math.random() * (far - near);
        const vx = Math.cos(a) * d, vz = Math.sin(a) * d;
        const k = (Math.floor((vz / 84 + .5) * n) * n + Math.floor((vx / 84 + .5) * n)) * 4;
        if (px[k] + px[k + 1] + px[k + 2] < 90) continue; // keep the dark gaps empty
        pos.push(vx, -1.1 + (Math.random() + Math.random() - 1) * .4, vz);
        const color = new T.Color().setRGB(px[k] / 255, px[k + 1] / 255, px[k + 2] / 255, T.SRGBColorSpace);
        col.push(color.r, color.g, color.b);
      }
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
      g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
      const cloud = new T.Points(g, new T.PointsMaterial({ size: .13, map: dot, vertexColors: true,
        transparent: true, opacity: .8, depthWrite: false, blending: T.AdditiveBlending }));
      cloud.userData.speed = speed; s.add(cloud); grains.push(cloud);
    });
  });
  const warmth = flat(50, 50, radial([[0, 'rgba(255,205,130,.75)'], [.3, 'rgba(255,170,90,.28)'], [1, 'rgba(255,150,80,0)']]),
    { blending: T.AdditiveBlending });
  warmth.material.opacity = .2; warmth.position.y = -1.1; s.add(warmth);

  stage(4, 'Constructing celestial bodies');
  // sun
  const ball = (rad, mat) => new T.Mesh(new T.SphereGeometry(rad, 48, 32), mat);
  const sun = ball(4.4, new T.MeshBasicMaterial({ map: load('sun.jpg') })); s.add(sun);
  for (const [size, stops] of [[17, [[0, '#ffcc6622'], [.45, '#ffbb5566'], [.56, '#ff8c2a55'], [1, '#ff6a0000']]],
    [30, [[0, '#ffb55c33'], [1, '#ff7a2000']]]]) {
    const g = new T.Sprite(new T.SpriteMaterial({ map: radial(stops), blending: T.AdditiveBlending, depthWrite: false }));
    g.scale.setScalar(size); s.add(g);
  }

  // planets: name, radius, orbit, start angle, axial tilt (rad), spin (negative = backwards)
  const shade = paint(256, (x, n) => {
    const g = x.createLinearGradient(0, 0, n, 0);
    g.addColorStop(0, 'rgba(0,0,0,.75)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g; x.filter = 'blur(14px)'; x.fillRect(0, 70, n, 116);
  });
  const P = {}, meshes = [];
  [['Mercury', .24, 7, 0, 0, .15], ['Venus', .36, 9, .03, .05, -.08], ['Earth', .42, 11.2, .24, .41, .5],
   ['Mars', .32, 13.2, .7, .44, .48], ['Jupiter', 1.05, 18.4, 0, .05, .9], ['Saturn', .9, 23.8, 0, .47, .8],
   ['Uranus', .55, 28.5, 0, 1.71, -.6], ['Neptune', .52, 32.3, 0, .49, .62], ['Pluto', .22, 36.5, 0, .3, -.12]]
  .forEach(([name, rad, d, a, tilt, spin]) => {
    // body holds position and tilt, so spinning the globe never wobbles the ring
    const body = new T.Group(), globe = ball(rad, new T.MeshStandardMaterial({ map: load(name.toLowerCase() + '.jpg'), roughness: .95 }));
    body.rotation.z = tilt; body.add(globe); meshes.push(body); body.userData.name = name; s.add(body);
    if (name === 'Saturn') {
      const g = new T.RingGeometry(rad * 1.3, rad * 2.3, 128), p = g.attributes.position, uv = g.attributes.uv;
      for (let i = 0; i < p.count; i++) uv.setXY(i, (Math.hypot(p.getX(i), p.getY(i)) - rad * 1.3) / rad, .5);
      const ring = new T.Mesh(g, new T.MeshBasicMaterial({ map: load('ring.png'), side: T.DoubleSide, transparent: true, depthWrite: false }));
      ring.rotation.x = -Math.PI / 2; body.add(ring);
    }
    let pivot = new T.Group();
    if (name !== 'Pluto') {
      const tail = flat(rad * 12, rad * 2.2, shade); tail.position.set(rad * 6, -1, 0); pivot.add(tail); s.add(pivot);
    }
    P[name] = { m: body, globe, pivot, rad, d, a, spin, lift: name === 'Pluto' ? .12 : 0, v: 1 / Math.pow(d, 1.5) };
  });

  // asteroid belt (between Mars and Jupiter) and Kuiper belt (beyond Neptune), four rock types
  const o = new T.Object3D(), belts = [1, 2, 3, 4].map(n => {
    const g = new T.IcosahedronGeometry(1, 2), p = g.attributes.position, q = new T.Vector3();
    for (let i = 0; i < p.count; i++) {
      q.fromBufferAttribute(p, i);
      q.multiplyScalar(1 + .28 * Math.sin(q.x * 3.1 + n) * Math.sin(q.y * 4.3 + n * 2) + .18 * Math.sin(q.z * 6.7 + n * 3));
      p.setXYZ(i, q.x, q.y, q.z);
    }
    g.computeVertexNormals();
    const count = 220, rocks = new T.InstancedMesh(g,
      new T.MeshStandardMaterial({ map: load('rock' + n + '.jpg'), roughness: 1, flatShading: true }), count);
    for (let i = 0; i < count; i++) {
      const a = Math.random() * 6.283, far = i > 150, d = far ? 34 + Math.random() * 7 : 14.6 + Math.random() * 1.9;
      o.position.set(Math.cos(a) * d, -.6 + Math.random() * .5, Math.sin(a) * d);
      o.rotation.set(a, d, i);
      const size = .04 + Math.random() ** 4 * .18;
      o.scale.set(size * (1 + Math.random() * .6), size * (.6 + Math.random() * .4), size); o.updateMatrix();
      rocks.setMatrixAt(i, o.matrix);
    }
    s.add(rocks); return rocks;
  });

  // distant nebula and galaxy, placed just above the far edge of the disk
  const glow = (file, w, h, opacity) => new T.Sprite(new T.SpriteMaterial({ map: load(file), blending: T.AdditiveBlending,
    depthWrite: false, transparent: true, opacity }));
  for (const [file, w, h, dir] of [['nebula.jpg', 110, 55, [-.45, -.04, -1]], ['galaxy.jpg', 30, 30, [.42, -.06, -1]]]) {
    const g = glow(file, w, h, .75); g.scale.set(w, h, 1);
    g.position.set(...dir).normalize().multiplyScalar(240).add(new T.Vector3(18, 12, 40)); s.add(g);
  }

  // comet on a stretched orbit around the Sun; its tail always points away from the Sun
  const comet = glow('comet.jpg', 0, 0, 1); comet.center.set(.19, .56); comet.scale.set(12, 6, 1); s.add(comet);
  let cometAngle = 2.4;
  const sunOnScreen = new T.Vector3(), headOnScreen = new T.Vector3();
  const moveComet = step => {
    let d = 14 / (1 + .6 * Math.cos(cometAngle));
    cometAngle += step * 14 / (d * d);
    d = 14 / (1 + .6 * Math.cos(cometAngle));
    comet.position.set(Math.cos(cometAngle) * d, 3.5 + Math.sin(cometAngle) * 2, Math.sin(cometAngle) * d * .8);
  };
  const aimComet = () => {
    cam.updateMatrixWorld();
    sunOnScreen.set(0, 0, 0).project(cam); headOnScreen.copy(comet.position).project(cam);
    // .21 rad is the slope of the tail inside the picture
    comet.material.rotation = Math.atan2(headOnScreen.y - sunOnScreen.y, (headOnScreen.x - sunOnScreen.x) * cam.aspect) + .21;
  };

  // the Moon circles the Earth (size and distance not to scale)
  const moon = ball(.12, new T.MeshStandardMaterial({ map: load('moon.jpg'), roughness: 1 })); s.add(moon);
  const moonPath = new T.LineLoop(new T.BufferGeometry().setFromPoints(Array.from({ length: 96 }, (_, i) =>
    new T.Vector3(Math.cos(i / 96 * 6.283) * .85, Math.sin(i / 96 * 6.283) * .09, Math.sin(i / 96 * 6.283) * .85))),
    new T.LineBasicMaterial({ color: 0xaab4c8, transparent: true, opacity: .22, depthWrite: false }));
  s.add(moonPath);
  let moonAngle = 1;
  const moveMoon = step => {
    moonAngle += step * .9;
    moonPath.position.copy(P.Earth.m.position);
    moon.position.set(Math.cos(moonAngle) * .85, Math.sin(moonAngle) * .09, Math.sin(moonAngle) * .85).add(moonPath.position);
    moon.rotation.y = -moonAngle;
  };

  // canvas and controls
  const c = r.domElement; c.id = 'sol';
  // the wrapper holds the picture and every button, so all of it works in full screen too
  const wrap = document.createElement('div'); wrap.className = 'sol-wrap';
  wrap.innerHTML = '<div class="sol-view"></div><button type="button" class="sol-full" aria-label="Full screen">⛶</button><div class="sol-card" hidden aria-live="polite"></div>' +
    '<div class="sol-bar"><div class="sol-chips"></div><div class="sol-actions"></div><small>Drag to rotate · tap a planet · pinch or scroll to zoom in full screen</small></div>';
  wrap.querySelector('.sol-view').append(c);
  document.head.append(Object.assign(document.createElement('style'), { textContent: `
    .sol-wrap{position:relative;width:100%;max-width:900px;margin:20px auto 8px;font-family:'Space Grotesk',sans-serif}
    .sol-view{position:relative;line-height:0}#sol{display:block;margin:0 auto;border-radius:16px;touch-action:pan-y;cursor:grab}
    .sol-full{position:absolute;top:10px;right:10px;width:42px;height:42px;border-radius:12px;border:1px solid #ffffff40;background:#07080bb8;color:#fff;font-size:20px;cursor:pointer;z-index:3}
    .sol-bar{display:flex;flex-direction:column;gap:8px;padding-top:10px}
    .sol-chips{display:flex;gap:6px;overflow-x:auto;scrollbar-width:none;padding:2px;justify-content:safe center}
    .sol-chips button{flex:none;border:1px solid #ffffff2e;border-radius:99px;background:#0d0f15cc;color:#e9e4dc;font:600 11px 'Space Grotesk',sans-serif;padding:8px 12px;cursor:pointer}
    .sol-chips button[aria-pressed=true]{background:#f0e9dc;color:#17171c}
    .sol-actions{display:grid;grid-template-columns:repeat(4,auto);gap:8px;justify-content:center}
    .sol-actions button{border:1px solid #ffffff32;border-radius:99px;background:#0d0f15cc;color:#f0e9dc;font:600 12px 'Space Grotesk',sans-serif;padding:11px 16px;cursor:pointer;white-space:nowrap}
    .sol-actions .hit{background:linear-gradient(90deg,#ff7a2f,#e0321a);border-color:#ffb38a;color:#fff;box-shadow:0 0 18px #ff5a1f66}
    .sol-bar small{display:block;text-align:center;opacity:.5;font-size:10px}
    .sol-card{margin-top:10px;padding:14px 16px;border:1px solid #ffffff22;border-radius:14px;background:#0d0f15e6;color:#e9e4dc;font-size:13px;line-height:1.8}.sol-card[hidden]{display:none}.sol-card{max-height:45vh;overflow:auto}
    @media(max-width:560px){.sol-actions{grid-template-columns:1fr 1fr}.sol-chips{justify-content:flex-start}}
    .sol-wrap.full{position:fixed;inset:0;z-index:2147483000;max-width:none;width:100%;height:100%;margin:0;background:#000;overflow:hidden}
    .full .sol-view{position:absolute;inset:0}.full #sol{border-radius:0;touch-action:none}
    .full .sol-full{top:calc(12px + env(safe-area-inset-top));right:calc(12px + env(safe-area-inset-right))}
    .full .sol-bar{position:absolute;left:0;right:0;bottom:0;padding:24px 10px calc(10px + env(safe-area-inset-bottom));background:linear-gradient(transparent,#000c)}
    .full .sol-card{position:absolute;top:calc(12px + env(safe-area-inset-top));left:12px;margin:0;max-width:min(260px,62%);font-size:12px;line-height:1.7}
    @media(max-height:520px){.full .sol-bar small{display:none}.full .sol-card{font-size:11px;line-height:1.5}}
    .cine .sol-bar,.cine .sol-card,.cine .sol-full{display:none}.cine-ui{display:none}
    .cine .cine-ui{display:block;position:absolute;inset:0;pointer-events:none;z-index:4}
    .cine-shade{position:absolute;inset:0;background:radial-gradient(ellipse at center,transparent 45%,#000b 100%)}
    .cine-white{position:absolute;inset:0;background:#fff4e0;opacity:0}
    .cine-bar{position:absolute;left:0;right:0;height:10%;background:#000;animation:bars .7s ease-out}.cine-bar.top{top:0}@keyframes bars{from{height:0}}
    .cine-bar.bottom{bottom:0;display:grid;place-items:center;color:#f0e9dc;font:600 13px 'Space Grotesk',sans-serif;letter-spacing:.28em;text-transform:uppercase;text-align:center;padding:0 12px}
    .cine-restore{position:absolute;left:50%;bottom:calc(10% + 22px);transform:translateX(-50%);pointer-events:auto;border:0;border-radius:99px;background:#f0e9dc;color:#17171c;padding:14px 24px;font:600 14px 'Space Grotesk',sans-serif;cursor:pointer;white-space:nowrap;animation:pop .45s cubic-bezier(.2,1.6,.4,1)}.cine-restore[hidden]{display:none}@keyframes pop{from{opacity:0;scale:.5}}
    .cine-skip{position:absolute;top:calc(10% + 12px);right:14px;pointer-events:auto;border:1px solid #ffffff55;border-radius:99px;background:#0008;color:#fff;padding:8px 14px;cursor:pointer}` }));
  st.after(wrap);
  const button = (parent, label, cls = '') => {
    const b = Object.assign(document.createElement('button'), { type: 'button', textContent: label, className: cls });
    wrap.querySelector(parent).append(b); return b;
  };
  const strike = button('.sol-actions', '☄ Comet impact', 'hit');
  const tour = button('.sol-actions', '▶ Guided tour');
  const all = button('.sol-actions', '◎ Whole system');
  const pause = button('.sol-actions', 'Ⅱ Pause orbits');
  const card = wrap.querySelector('.sol-card');
  // diameter km, distance from Sun (million km), one spin, one orbit, known moons (NASA, mid-2026)
  const INFO = {
    Pluto: ['2,377', '5,906', '6.4 days', '248 years', 5],
    Mercury: ['4,879', '58', '59 days', '88 days', 0], Venus: ['12,104', '108', '243 days', '225 days', 0],
    Earth: ['12,756', '150', '23.9 hours', '365 days', 1], Mars: ['6,792', '228', '24.6 hours', '687 days', 2],
    Jupiter: ['142,984', '778', '9.9 hours', '11.9 years', 115], Saturn: ['120,536', '1,434', '10.7 hours', '29.4 years', 293],
    Uranus: ['51,118', '2,871', '17.2 hours', '84 years', 29], Neptune: ['49,528', '4,495', '16.1 hours', '165 years', 16] };
  let timer = 0;
  const upgrade = createHD(T, r);
  const show = name => {
    if (film.playing) return;
    focus = P[name]; yaw = 0; window.choosePlanet(name);
    const [size, dist, spin, orbit, moons] = INFO[name];
    card.hidden = false;
    chips.forEach(b => b.setAttribute('aria-pressed', b.textContent === name));
    card.innerHTML = `<b style="font-size:18px">${name}${name === 'Pluto' ? ' · dwarf planet' : ''}</b><br>Diameter: ${size} km<br>From the Sun: ${dist} million km<br>` +
      `One spin: ${spin}<br>One orbit: ${orbit}<br>Known moons: ${moons}`;
    upgrade(name, P[name], moon, card);
  };
  const stop = () => { clearInterval(timer); timer = 0; tour.textContent = '▶ Guided tour'; };
  const home_ = () => { stop(); focus = null; yaw = 0; pitch = .33; zoom = 1; card.hidden = true; chips.forEach(b => b.setAttribute('aria-pressed', false)); };
  const chips = Object.keys(P).map(name => { const b = button('.sol-chips', name); b.onclick = () => { stop(); zoom = 1; show(name); }; return b; });
  tour.onclick = () => {
    if (timer) return stop();
    const names = Object.keys(P); let i = 0;
    tour.textContent = '■ Stop tour'; pitch = .33; show(names[0]);
    timer = setInterval(() => { if (++i < names.length) show(names[i]); else home_(); }, 6000);
  };
  button('.sol-actions', '☀ Sun images').onclick = () => { home_(); showSun(card); };
  button('.sol-actions', '▦ Image library').onclick = () => { home_(); showGallery(card); };
  let focus = null, yaw = 0, pitch = .33, down = null, seen = true, zoom = 1, pinch = 0;
  const touches = new Map();
  let run = !matchMedia('(prefers-reduced-motion:reduce)').matches && !st.classList.contains('paused');
  if (!run) { st.classList.add('paused'); $('orbit-toggle').textContent = '▶ Resume orbits'; }
  all.onclick = home_;
  const legend = document.querySelector('.planet-legend'); if (legend) legend.style.display = 'none';
  document.querySelectorAll('[data-pick]').forEach(b => b.addEventListener('click', () => { stop(); show(b.dataset.pick); }));
  // the page's own handler runs first and toggles the .paused class
  const label = () => { pause.textContent = run ? 'Ⅱ Pause orbits' : '▶ Resume orbits'; };
  $('orbit-toggle').addEventListener('click', () => { run = !st.classList.contains('paused'); label(); });
  pause.onclick = () => $('orbit-toggle').click(); label();
  c.onpointerdown = e => {
    down = { x: e.clientX, y: e.clientY, moved: 0 }; touches.set(e.pointerId, e); pinch = 0; c.setPointerCapture(e.pointerId);
  };
  c.onpointermove = e => {
    if (!down || !touches.has(e.pointerId)) return;
    touches.set(e.pointerId, e);
    if (touches.size > 1) {
      const [p, q] = [...touches.values()], gap = Math.hypot(p.clientX - q.clientX, p.clientY - q.clientY);
      if (pinch && !film.playing) zoom = Math.min(2.5, Math.max(.35, zoom * pinch / gap));
      pinch = gap; down.moved = 99; return;
    }
    const dx = e.clientX - down.x, dy = e.clientY - down.y;
    down.moved += Math.abs(dx) + Math.abs(dy); down.x = e.clientX; down.y = e.clientY;
    if (film.playing) return film.orbit(dx, dy);
    yaw -= dx * .007; pitch = Math.min(1.35, Math.max(.08, pitch + dy * .005));
  };
  c.onpointercancel = e => { touches.delete(e.pointerId); down = null; pinch = 0; };
  c.addEventListener('wheel', e => {
    if (!wrap.classList.contains('full') || film.playing) return;
    e.preventDefault(); zoom = Math.min(2.5, Math.max(.35, zoom * Math.exp(e.deltaY * .001)));
  }, { passive: false });
  c.onpointerup = e => {
    if (!film.playing && down && down.moved < 8) {
      // nearest planet on screen, so small planets are easy to tap
      const b = c.getBoundingClientRect(); let best = 28, hit = null;
      for (const m of meshes) {
        const p = m.position.clone().project(cam);
        const d = Math.hypot((p.x + 1) / 2 * b.width - (e.clientX - b.left), (1 - p.y) / 2 * b.height - (e.clientY - b.top));
        if (d < best) { best = d; hit = m.userData.name; }
      }
      if (hit) { stop(); show(hit); }
    }
    touches.delete(e.pointerId); pinch = 0; down = null;
  };
  const fit = () => {
    const full = wrap.classList.contains('full'), host = wrap.parentElement;
    let w, h;
    if (full) { w = wrap.clientWidth; h = wrap.clientHeight; }
    else {
      const cs = getComputedStyle(host);
      w = Math.min(host.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight), 900);
      h = Math.round(w / (w < 560 ? 1 : 1.5));
    }
    if (w > 0 && h > 0) { r.setSize(w, h); cam.aspect = w / h; cam.updateProjectionMatrix(); }
  };
  const spot = document.createElement('div'); // holds the page's place while in full screen
  const fullButton = wrap.querySelector('.sol-full');
  const setFull = on => {
    if (on === wrap.classList.contains('full')) return;
    if (on) {
      spot.style.height = wrap.offsetHeight + 'px'; wrap.before(spot); document.body.append(wrap);
      wrap.classList.add('full'); document.body.style.overflow = 'hidden';
      // iPhones have no element full screen; the fixed overlay above covers that case
      wrap.requestFullscreen?.().catch(() => {});
    } else {
      wrap.classList.remove('full'); document.body.style.overflow = ''; spot.replaceWith(wrap);
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    }
    fullButton.textContent = on ? '✕' : '⛶'; fullButton.setAttribute('aria-label', on ? 'Exit full screen' : 'Full screen');
    fit();
  };
  fullButton.onclick = () => setFull(!wrap.classList.contains('full'));
  document.addEventListener('fullscreenchange', () => {
    if (!document.fullscreenElement && wrap.classList.contains('full')) { film.finish(); setFull(false); }
    else fit();
  });
  addEventListener('keydown', e => { if (e.key === 'Escape' && !film.playing) setFull(false); });
  new ResizeObserver(fit).observe(wrap.parentElement); new ResizeObserver(fit).observe(wrap); addEventListener('resize', fit); fit();
  // for the film, clear away the glowing dust disk and belts: black space, stars, one hard sunlight
  const dim = film => {
    [disk, haze, warmth, ...grains, ...belts, moonPath].forEach(o => { o.visible = !film; });
    s.children.forEach(o => {
      if (!o.userData.extra) return;
      if (film) { o.userData.was = o.visible; o.visible = false; } else o.visible = o.userData.was ?? o.visible;
    });
    s.backgroundIntensity = film ? .55 : .9; ambient.intensity = film ? .12 : .45;
  };
  let wasFull = false;
  const film = createImpact(T, {
    scene: s, cam, earth: P.Earth, wrap, rockMap: load('rock1.jpg'), manager: extras, when: whenShown,
    glowMap: radial([[0, '#fff'], [.25, '#fffb'], [.55, '#fff3'], [1, '#fff0']]),
    onStart: () => {
      stop(); focus = P.Earth; yaw = 0; pitch = .33; zoom = 1; card.hidden = true; down = null; window.choosePlanet('Earth');
      moonAngle = Math.atan2(P.Earth.m.position.z, P.Earth.m.position.x) - .35; // behind, out of the comet's way
      dim(true); moveMoon(0); comet.visible = false;
      wasFull = wrap.classList.contains('full'); wrap.classList.add('cine'); setFull(true); fit();
    },
    onEnd: () => {
      dim(false); wrap.classList.remove('cine'); if (!wasFull) setFull(false); fit();
      comet.visible = true; strike.textContent = '☄ Replay impact';
    }
  });
  strike.onclick = () => film.play();
  const armed = () => { if (!film.playing && strike.disabled) { strike.disabled = false; strike.textContent = '☄ Comet impact'; } };
  strike.disabled = true; strike.textContent = '⏳ Loading blast…';
  extras.onLoad = armed; setTimeout(armed, 25000);
  new IntersectionObserver(e => { seen = e[0].isIntersecting; if (!seen && !film.playing) upgrade.release(); }).observe(c);
  // lift the loading screen only when every picture has arrived and the effects are warmed up
  let shown = false;
  const reveal = () => {
    if (shown) return;
    shown = true; wrap.style.display = ''; st.style.display = 'none'; veil.remove(); fit(); startExtras();
  };
  wrap.style.display = 'none';
  manager.onLoad = async () => {
    if (!failed.length) {
      stage(3, 'Preparing planetary textures');
      await r.compileAsync(s, cam).catch(e => console.warn(e));
      stage(8, 'Entering the Solar System'); return reveal();
    }
    veil.querySelector('p').textContent = `Could not load: ${failed.join(', ')}`;
    for (const [textContent, onclick] of [['Retry', () => location.reload()], ['Continue without them', reveal]])
      veil.append(Object.assign(document.createElement('button'), { type: 'button', textContent, onclick }));
  };
  // after 20 s, say so and let the visitor choose; nothing is revealed early by itself
  setTimeout(() => {
    if (shown) return;
    const b = Object.assign(document.createElement('button'), { type: 'button', textContent: 'Still loading. Enter now', onclick: reveal });
    veil.append(b);
  }, 20000);
  setTimeout(() => manager.itemEnd('scene'), 0);
  const home = new T.Vector3(18, 0, 0), look = home.clone(), want = new T.Vector3();
  stage(5, 'Initializing orbital mechanics');
  const explore = createExplore(T, { scene: s, P, wrap, card, button, home: home_, intro: () => { zoom = 4; let t = setInterval(() => { zoom = Math.max(1, zoom * .96); if (zoom === 1) clearInterval(t); }, 40); c.addEventListener('pointerdown', () => clearInterval(t), { once: true }); } });
  stage(6, 'Preparing lighting and atmosphere');
  const visuals = createVisuals(T, { renderer: r, scene: s, sun, P, moon });
  stage(7, 'Calibrating camera and interactions');
  const finale = createFinale(T, { scene: s, P, sun, wrap, card, button, home: home_, isTrue: explore.isTrue,
    view: (body, z, p, y) => { focus = body; zoom = z; pitch = p; yaw = y; } });
  const prominences = createFinal(T, { scene: s, sun, card, button, home: home_, chips });
  addEventListener('pagehide', e => {
    if (e.persisted) return;
    r.setAnimationLoop(null);
    s.traverse(o => { o.geometry?.dispose(); for (const m of [o.material].flat()) if (m) { m.map?.dispose(); m.dispose(); } });
    r.dispose();
  });
  const realism = createRealism(T, { scene: s, P, sun, moon });
  let last = 0, first = true;
  r.setAnimationLoop(now => {
    const dt = Math.min((now - last) / 1000, .05); last = now;
    if (!seen && !film.playing) return;
    const v = film.playing ? 0 : run ? (+$('orbit-speed').value || 1) * explore.rate() : 0; // planets hold still for the film
    for (const p of Object.values(P)) {
      p.a -= p.v * v * dt * .8;
      p.m.position.set(Math.cos(p.a) * p.d, Math.sin(p.a) * p.d * p.lift, Math.sin(p.a) * p.d);
      p.pivot.rotation.y = -p.a; p.globe.rotation.y += dt * v * p.spin;
    }
    belts.forEach((b, i) => { b.rotation.y += dt * v * (.008 + i * .002); });
    sun.rotation.y += dt * v * .04;
    disk.rotation.z += dt * v * .006; haze.rotation.z += dt * v * .011;
    grains.forEach(g => { g.rotation.y += dt * v * g.userData.speed; });
    if (!film.playing) explore(dt, run);
    visuals(dt); finale(dt); prominences(dt); realism(dt);
    moveComet(dt * v * .12); moveMoon(dt * v);
    if (film.playing) { film.update(dt); r.render(s, cam); look.copy(P.Earth.m.position); return; }
    film.update(dt);
    const target = focus ? focus.m.position : home;
    const dist = (focus ? focus.rad * (focus === P.Saturn ? 9 : 7) : 44) * zoom * (cam.aspect < 1 ? 1.5 : 1);
    const base = focus ? focus.a * -1 - .9 : 0, az = base + yaw;
    want.set(target.x + Math.sin(az) * Math.cos(pitch) * dist, target.y + Math.sin(pitch) * dist,
      target.z + Math.cos(az) * Math.cos(pitch) * dist);
    const k = first ? 1 : .08; first = false;
    cam.position.lerp(want, k); look.lerp(target, k); cam.lookAt(look); aimComet(); r.render(s, cam);
  });
} catch (e) {
  veil.innerHTML = '<p>The 3D solar system could not start.</p><button type="button">Retry</button>';
  veil.querySelector('button').onclick = () => location.reload();
  console.warn('3D solar system unavailable', e);
} }

if (st) new IntersectionObserver((e, o) => { if (e[0].isIntersecting) { o.disconnect(); start(); } },
  { rootMargin: '600px' }).observe(st);
