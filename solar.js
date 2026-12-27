// 3D solar system styled after the reference footage. Drag to rotate, tap a planet to zoom.
const st = document.getElementById('solar-stage'), $ = id => document.getElementById(id);

async function start() { try {
  const T = await import('https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.min.js');
  const { createImpact } = await import('./impact.js');
  const r = new T.WebGLRenderer({ antialias: true });
  r.setPixelRatio(Math.min(devicePixelRatio, 2));
  r.setClearColor(0x07080b);
  const s = new T.Scene(), cam = new T.PerspectiveCamera(40, 1, .1, 900), L = new T.TextureLoader();
  const load = f => { const t = L.load('assets/space/' + f); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t; };
  const ambient = new T.AmbientLight(0x8899bb, .45);
  s.add(ambient, new T.PointLight(0xfff2df, 2.8, 0, 0));
  const sky = load('sky.jpg'); sky.mapping = T.EquirectangularReflectionMapping; s.background = sky;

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
  const c = r.domElement; c.id = 'sol'; st.after(c); st.style.display = 'none';
  c.style.cssText = 'display:block;margin:20px auto 8px;border-radius:16px;touch-action:pan-y;cursor:grab';
  // the canvas lives in a wrapper so the impact film can take over the whole screen
  const wrap = document.createElement('div'); wrap.className = 'sol-wrap'; c.before(wrap); wrap.append(c);
  document.head.append(Object.assign(document.createElement('style'), { textContent: `
    .sol-wrap{position:relative}.cine-ui{display:none}
    .sol-wrap.cine{position:fixed;inset:0;z-index:2147483000;background:#000;overflow:hidden}
    .sol-wrap.cine #sol{margin:0!important;border-radius:0!important;touch-action:none;cursor:default}
    .cine .cine-ui{display:block;position:absolute;inset:0;pointer-events:none}
    .cine-white{position:absolute;inset:0;background:#fff4e0;opacity:0}
    .cine-bar{position:absolute;left:0;right:0;height:9%;background:#000}.cine-bar.top{top:0}
    .cine-bar.bottom{bottom:0;display:grid;place-items:center;color:#f0e9dc;font:600 13px 'Space Grotesk',sans-serif;letter-spacing:.18em;text-transform:uppercase;text-align:center;padding:0 12px}
    .cine-restore{position:absolute;left:50%;bottom:calc(9% + 22px);transform:translateX(-50%);pointer-events:auto;border:0;border-radius:99px;background:#f0e9dc;color:#17171c;padding:14px 24px;font:600 14px 'Space Grotesk',sans-serif;cursor:pointer;white-space:nowrap;animation:pop .45s cubic-bezier(.2,1.6,.4,1)}.cine-restore[hidden]{display:none}@keyframes pop{from{opacity:0;scale:.5}}
    .cine-skip{position:absolute;top:calc(9% + 12px);right:14px;pointer-events:auto;border:1px solid #ffffff55;border-radius:99px;background:#0008;color:#fff;padding:8px 14px;cursor:pointer}` }));
  const hint = document.createElement('small'); hint.textContent = 'DRAG TO ROTATE · TAP A PLANET TO ZOOM';
  hint.style.cssText = 'display:block;text-align:center;opacity:.55;margin-bottom:8px';
  const all = document.createElement('button'); all.type = 'button'; all.className = 'lab-button';
  all.textContent = 'View whole system'; wrap.after(hint, all);
  const tour = document.createElement('button'); tour.type = 'button'; tour.className = 'lab-button secondary';
  tour.textContent = '▶ Guided tour'; tour.style.marginLeft = '8px'; all.after(tour);
  const card = document.createElement('div'); card.hidden = true; card.setAttribute('aria-live', 'polite');
  card.style.cssText = 'margin:12px 0;padding:14px 16px;border:1px solid #ffffff22;border-radius:14px;background:#0d0f15;color:#e9e4dc;font-size:13px;line-height:1.8';
  tour.after(card);
  const strike = document.createElement('button'); strike.type = 'button'; strike.className = 'lab-button';
  strike.textContent = '☄ Comet impact'; strike.style.marginLeft = '8px'; tour.after(strike);
  // diameter km, distance from Sun (million km), one spin, one orbit, known moons (NASA, mid-2026)
  const INFO = {
    Pluto: ['2,377', '5,906', '6.4 days', '248 years', 5],
    Mercury: ['4,879', '58', '59 days', '88 days', 0], Venus: ['12,104', '108', '243 days', '225 days', 0],
    Earth: ['12,756', '150', '23.9 hours', '365 days', 1], Mars: ['6,792', '228', '24.6 hours', '687 days', 2],
    Jupiter: ['142,984', '778', '9.9 hours', '11.9 years', 115], Saturn: ['120,536', '1,434', '10.7 hours', '29.4 years', 293],
    Uranus: ['51,118', '2,871', '17.2 hours', '84 years', 29], Neptune: ['49,528', '4,495', '16.1 hours', '165 years', 16] };
  let timer = 0;
  const show = name => {
    if (film.playing) return;
    focus = P[name]; yaw = 0; window.choosePlanet(name);
    const [size, dist, spin, orbit, moons] = INFO[name];
    card.hidden = false;
    card.innerHTML = `<b style="font-size:18px">${name}${name === 'Pluto' ? ' · dwarf planet' : ''}</b><br>Diameter: ${size} km<br>From the Sun: ${dist} million km<br>` +
      `One spin: ${spin}<br>One orbit: ${orbit}<br>Known moons: ${moons}`;
  };
  const stop = () => { clearInterval(timer); timer = 0; tour.textContent = '▶ Guided tour'; };
  const home_ = () => { stop(); focus = null; yaw = 0; pitch = .33; card.hidden = true; };
  tour.onclick = () => {
    if (timer) return stop();
    const names = Object.keys(P); let i = 0;
    tour.textContent = '■ Stop tour'; pitch = .33; show(names[0]);
    timer = setInterval(() => { if (++i < names.length) show(names[i]); else home_(); }, 6000);
  };
  let focus = null, yaw = 0, pitch = .33, down = null, seen = true;
  let run = !matchMedia('(prefers-reduced-motion:reduce)').matches && !st.classList.contains('paused');
  if (!run) { st.classList.add('paused'); $('orbit-toggle').textContent = '▶ Resume orbits'; }
  all.onclick = home_;
  document.querySelectorAll('[data-pick]').forEach(b => b.addEventListener('click', () => { stop(); show(b.dataset.pick); }));
  // the page's own handler runs first and toggles the .paused class
  $('orbit-toggle').addEventListener('click', () => { run = !st.classList.contains('paused'); });
  c.onpointerdown = e => { down = { x: e.clientX, y: e.clientY, moved: 0 }; c.setPointerCapture(e.pointerId); };
  c.onpointermove = e => {
    if (!down || film.playing) return;
    const dx = e.clientX - down.x, dy = e.clientY - down.y;
    down.moved += Math.abs(dx) + Math.abs(dy); down.x = e.clientX; down.y = e.clientY;
    yaw -= dx * .007; pitch = Math.min(1.35, Math.max(.08, pitch + dy * .005));
  };
  c.onpointercancel = () => { down = null; };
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
    down = null;
  };
  const fit = () => {
    if (wrap.classList.contains('cine')) {
      r.setSize(innerWidth, innerHeight); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); return;
    }
    const cs = getComputedStyle(c.parentElement);
    const w = Math.min(c.parentElement.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight), 900), h = Math.round(w / 1.286);
    if (w > 0) { r.setSize(w, h); cam.aspect = w / h; cam.updateProjectionMatrix(); }
  };
  new ResizeObserver(fit).observe(wrap.parentElement); addEventListener('resize', fit); fit();
  // for the film, clear away the glowing dust disk and belts: black space, stars, one hard sunlight
  const dim = film => {
    [disk, haze, warmth, ...grains, ...belts, moonPath].forEach(o => { o.visible = !film; });
    s.backgroundIntensity = film ? .35 : 1; ambient.intensity = film ? .12 : .45;
  };
  const spot = document.createElement('div'); // holds the page's place while the film is full screen
  const film = createImpact(T, {
    scene: s, cam, earth: P.Earth, wrap, rockMap: load('rock1.jpg'),
    glowMap: radial([[0, '#fff'], [.25, '#fffb'], [.55, '#fff3'], [1, '#fff0']]),
    onStart: () => {
      stop(); focus = P.Earth; yaw = 0; pitch = .33; card.hidden = true; down = null; window.choosePlanet('Earth');
      moonAngle = Math.atan2(P.Earth.m.position.z, P.Earth.m.position.x) - .35; // behind, out of the comet's way
      dim(true); moveMoon(0);
      comet.visible = false; spot.style.height = wrap.offsetHeight + 'px';
      wrap.before(spot); document.body.append(wrap); wrap.classList.add('cine');
      document.body.style.overflow = 'hidden'; fit();
    },
    onEnd: () => {
      dim(false); spot.replaceWith(wrap); wrap.classList.remove('cine'); document.body.style.overflow = ''; fit();
      comet.visible = true; strike.textContent = '☄ Replay impact';
    }
  });
  strike.onclick = () => film.play();
  new IntersectionObserver(e => { seen = e[0].isIntersecting; }).observe(c);
  const home = new T.Vector3(18, 0, 0), look = home.clone(), want = new T.Vector3();
  let last = 0, first = true;
  r.setAnimationLoop(now => {
    const dt = Math.min((now - last) / 1000, .05); last = now;
    if (!seen && !film.playing) return;
    const v = film.playing ? 0 : run ? +$('orbit-speed').value || 1 : 0; // planets hold still for the film
    for (const p of Object.values(P)) {
      p.a -= p.v * v * dt * .8;
      p.m.position.set(Math.cos(p.a) * p.d, Math.sin(p.a) * p.d * p.lift, Math.sin(p.a) * p.d);
      p.pivot.rotation.y = -p.a; p.globe.rotation.y += dt * v * p.spin;
    }
    belts.forEach((b, i) => { b.rotation.y += dt * v * (.008 + i * .002); });
    sun.rotation.y += dt * v * .04;
    disk.rotation.z += dt * v * .006; haze.rotation.z += dt * v * .011;
    grains.forEach(g => { g.rotation.y += dt * v * g.userData.speed; });
    moveComet(dt * v * .12); moveMoon(dt * v);
    if (film.playing) { film.update(dt); r.render(s, cam); look.copy(P.Earth.m.position); return; }
    film.update(dt);
    const target = focus ? focus.m.position : home;
    const dist = focus ? focus.rad * (focus === P.Saturn ? 9 : 7) : 44;
    const base = focus ? focus.a * -1 - .9 : 0, az = base + yaw;
    want.set(target.x + Math.sin(az) * Math.cos(pitch) * dist, target.y + Math.sin(pitch) * dist,
      target.z + Math.cos(az) * Math.cos(pitch) * dist);
    const k = first ? 1 : .08; first = false;
    cam.position.lerp(want, k); look.lerp(target, k); cam.lookAt(look); aimComet(); r.render(s, cam);
  });
} catch (e) { console.warn('3D solar system unavailable', e); } }

if (st) new IntersectionObserver((e, o) => { if (e[0].isIntersecting) { o.disconnect(); start(); } },
  { rootMargin: '600px' }).observe(st);
