// 3D solar system styled after the reference footage. Drag to rotate, tap a planet to zoom.
const st = document.getElementById('solar-stage'), $ = id => document.getElementById(id);

async function start() { try {
  const T = await import('https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.min.js');
  const r = new T.WebGLRenderer({ antialias: true });
  r.setPixelRatio(Math.min(devicePixelRatio, 2));
  r.setClearColor(0x07080b);
  const s = new T.Scene(), cam = new T.PerspectiveCamera(40, 1, .1, 900), L = new T.TextureLoader();
  const load = f => L.load('assets/planets/' + f, t => { t.colorSpace = T.SRGBColorSpace; });
  s.add(new T.AmbientLight(0x8899bb, .35), new T.PointLight(0xffedd0, 3.2, 0, 0));

  // canvas-painted textures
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

  // dust disk
  const dust = paint(2048, (x, n) => {
    const h = n / 2;
    for (let i = 0; i < 520; i++) {
      const k = Math.random(), rad = 60 + k * (h - 80), a = Math.random() * 6.283;
      const warm = Math.max(0, 1 - rad / h);
      x.strokeStyle = `rgba(${150 + 105 * warm | 0},${135 + 80 * warm | 0},${125 + 35 * warm | 0},${(.02 + Math.random() * .1) * (1 - k * .75)})`;
      x.lineWidth = 2 + Math.random() * 22;
      x.beginPath(); x.arc(h, h, rad, a, a + 2 + Math.random() * 4.3); x.stroke();
    }
    for (let i = 0; i < 14000; i++) {
      const rad = 80 + Math.random() * (h - 90), a = Math.random() * 6.283;
      x.fillStyle = `rgba(235,215,185,${Math.random() * .5 * (1 - rad / h)})`;
      x.fillRect(h + Math.cos(a) * rad, h + Math.sin(a) * rad, 2, 2);
    }
  });
  const flat = (w, h, map, extra) => {
    const m = new T.Mesh(new T.PlaneGeometry(w, h),
      new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false, ...extra }));
    m.rotation.x = -Math.PI / 2; return m;
  };
  const disk = flat(84, 84, dust); disk.position.y = -1.2; s.add(disk);
  // disk image; the painted disk stays as a fallback
  L.load('assets/disk.jpg', t => {
    t.colorSpace = T.SRGBColorSpace;
    Object.assign(disk.material, { map: t, blending: T.AdditiveBlending, opacity: .9 });
    disk.material.needsUpdate = true; warmth.material.opacity = .45;
  }, undefined, () => {});
  const warmth = flat(50, 50, radial([[0, 'rgba(255,205,130,.75)'], [.3, 'rgba(255,170,90,.28)'], [1, 'rgba(255,150,80,0)']]),
    { blending: T.AdditiveBlending });
  warmth.position.y = -1.1; s.add(warmth);

  // sun
  const ball = (rad, mat) => new T.Mesh(new T.SphereGeometry(rad, 48, 32), mat);
  const surface = paint(512, (x, n) => {
    x.fillStyle = '#ffcf5a'; x.fillRect(0, 0, n, n);
    for (let i = 0; i < 9000; i++) {
      x.fillStyle = ['#fff3b0', '#ff9a1f', '#ffe27a', '#ff7a00'][i % 4];
      x.globalAlpha = .45; x.beginPath();
      x.arc(Math.random() * n, Math.random() * n, 1 + Math.random() * 5, 0, 7); x.fill();
    }
  });
  const sun = ball(4.4, new T.MeshBasicMaterial({ map: surface })); s.add(sun);
  for (const [size, stops] of [[17, [[0, '#fff8'], [.45, '#ffd36ecc'], [.62, '#ff8c2a44'], [1, '#ff6a0000']]],
    [38, [[0, '#ffb55c66'], [1, '#ff7a2000']]]]) {
    const g = new T.Sprite(new T.SpriteMaterial({ map: radial(stops), blending: T.AdditiveBlending, depthWrite: false }));
    g.scale.setScalar(size); s.add(g);
  }

  // planets: name, radius, x, z (start positions copy the footage), texture
  const shade = paint(256, (x, n) => {
    const g = x.createLinearGradient(0, 0, n, 0);
    g.addColorStop(0, 'rgba(0,0,0,.75)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g; x.filter = 'blur(14px)'; x.fillRect(0, 70, n, 116);
  });
  const P = {}, meshes = [];
  [['Mercury', .24, 8, 0, 'mercury'], ['Venus', .36, 10, -.3, 'venus'], ['Earth', .42, 12.4, 3, 'earth'],
   ['Mars', .32, 8.4, 8.4, 'mars'], ['Jupiter', 1.05, 17.7, 0, 'jupiter'], ['Saturn', .9, 23.7, 0, 'saturn'],
   ['Uranus', .5, 28, 0, 'uranus'], ['Neptune', .48, 31.7, 0, 'neptune']].forEach(([name, rad, x, z, file]) => {
    const m = ball(rad, new T.MeshStandardMaterial({ map: load(file + '.jpg'), roughness: .9 }));
    m.userData.name = name; meshes.push(m); s.add(m);
    if (name === 'Saturn') {
      const g = new T.RingGeometry(rad * 1.3, rad * 2.3, 96), p = g.attributes.position, uv = g.attributes.uv;
      for (let i = 0; i < p.count; i++) uv.setXY(i, (Math.hypot(p.getX(i), p.getY(i)) - rad * 1.3) / rad, .5);
      const ring = new T.Mesh(g, new T.MeshBasicMaterial({ map: load('saturn_ring.png'), side: 2, transparent: true }));
      ring.rotation.x = -1.45; m.add(ring);
    }
    const tail = flat(rad * 12, rad * 2.2, shade), pivot = new T.Group();
    tail.position.set(rad * 6, -1, 0); pivot.add(tail); s.add(pivot);
    const d = Math.hypot(x, z);
    P[name] = { m, pivot, rad, d, a: Math.atan2(z, x), v: 1 / Math.pow(d, 1.5) };
  });

  // asteroids and stars
  const rocks = new T.InstancedMesh(new T.DodecahedronGeometry(1, 0),
    new T.MeshStandardMaterial({ color: 0x8a7a68, roughness: 1, flatShading: true }), 900), o = new T.Object3D();
  for (let i = 0; i < 900; i++) {
    const a = Math.random() * 6.283, d = i < 600 ? 13 + Math.random() * 3 : 6 + Math.random() * 34;
    o.position.set(Math.cos(a) * d, -.7 + Math.random() * .6, Math.sin(a) * d);
    o.rotation.set(a, d, i); o.scale.setScalar(.025 + Math.random() ** 4 * .2); o.updateMatrix();
    rocks.setMatrixAt(i, o.matrix);
  }
  s.add(rocks, new T.Points(new T.BufferGeometry().setFromPoints(Array.from({ length: 1200 },
    () => new T.Vector3().randomDirection().multiplyScalar(300))),
    new T.PointsMaterial({ color: 0x9aa3b8, size: 1, sizeAttenuation: false })));

  // canvas and controls
  const c = r.domElement; c.id = 'sol'; st.after(c); st.style.display = 'none';
  c.style.cssText = 'display:block;margin:20px auto 8px;border-radius:16px;touch-action:pan-y;cursor:grab';
  const hint = document.createElement('small'); hint.textContent = 'DRAG TO ROTATE · TAP A PLANET TO ZOOM';
  hint.style.cssText = 'display:block;text-align:center;opacity:.55;margin-bottom:8px';
  const all = document.createElement('button'); all.type = 'button'; all.className = 'lab-button';
  all.textContent = 'View whole system'; c.after(hint, all);
  let focus = null, yaw = 0, pitch = .33, down = null, seen = true;
  let run = !matchMedia('(prefers-reduced-motion:reduce)').matches && !st.classList.contains('paused');
  if (!run) { st.classList.add('paused'); $('orbit-toggle').textContent = '▶ Resume orbits'; }
  all.onclick = () => { focus = null; yaw = 0; pitch = .33; };
  document.querySelectorAll('[data-pick]').forEach(b => b.addEventListener('click', () => { focus = P[b.dataset.pick]; }));
  // the page's own handler runs first and toggles the .paused class
  $('orbit-toggle').addEventListener('click', () => { run = !st.classList.contains('paused'); });
  c.onpointerdown = e => { down = { x: e.clientX, y: e.clientY, moved: 0 }; c.setPointerCapture(e.pointerId); };
  c.onpointermove = e => {
    if (!down) return;
    const dx = e.clientX - down.x, dy = e.clientY - down.y;
    down.moved += Math.abs(dx) + Math.abs(dy); down.x = e.clientX; down.y = e.clientY;
    yaw -= dx * .007; pitch = Math.min(1.35, Math.max(.08, pitch + dy * .005));
  };
  c.onpointercancel = () => { down = null; };
  c.onpointerup = e => {
    if (down && down.moved < 8) {
      // nearest planet on screen, so small planets are easy to tap
      const b = c.getBoundingClientRect(); let best = 28, hit = null;
      for (const m of meshes) {
        const p = m.position.clone().project(cam);
        const d = Math.hypot((p.x + 1) / 2 * b.width - (e.clientX - b.left), (1 - p.y) / 2 * b.height - (e.clientY - b.top));
        if (d < best) { best = d; hit = m.userData.name; }
      }
      if (hit) { window.choosePlanet(hit); focus = P[hit]; }
    }
    down = null;
  };
  const fit = () => {
    const cs = getComputedStyle(c.parentElement);
    const w = Math.min(c.parentElement.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight), 900), h = Math.round(w / 1.286);
    if (w > 0) { r.setSize(w, h); cam.aspect = w / h; cam.updateProjectionMatrix(); }
  };
  new ResizeObserver(fit).observe(c.parentElement); fit();
  new IntersectionObserver(e => { seen = e[0].isIntersecting; }).observe(c);
  const home = new T.Vector3(16, 0, 0), look = home.clone(), want = new T.Vector3();
  let last = 0, first = true;
  r.setAnimationLoop(now => {
    const dt = Math.min((now - last) / 1000, .05); last = now;
    if (!seen) return;
    const v = run ? +$('orbit-speed').value || 1 : 0;
    for (const p of Object.values(P)) {
      p.a -= p.v * v * dt * .8;
      p.m.position.set(Math.cos(p.a) * p.d, 0, Math.sin(p.a) * p.d);
      p.pivot.rotation.y = -p.a; p.m.rotation.y += dt * v * .25;
    }
    sun.rotation.y += dt * v * .05;
    const target = focus ? focus.m.position : home;
    const dist = focus ? focus.rad * 7 : 39;
    const base = focus ? focus.a * -1 - .9 : 0, az = base + yaw;
    want.set(target.x + Math.sin(az) * Math.cos(pitch) * dist, target.y + Math.sin(pitch) * dist,
      target.z + Math.cos(az) * Math.cos(pitch) * dist);
    const k = first ? 1 : .08; first = false;
    cam.position.lerp(want, k); look.lerp(target, k); cam.lookAt(look); r.render(s, cam);
  });
} catch (e) { console.warn('3D solar system unavailable', e); } }

if (st) new IntersectionObserver((e, o) => { if (e[0].isIntersecting) { o.disconnect(); start(); } },
  { rootMargin: '600px' }).observe(st);
