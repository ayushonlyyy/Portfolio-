// Meteor layer and "Your age in space". Nothing is stored or sent.
(() => {
  const $ = id => document.getElementById(id), root = document.documentElement;
  const rnd = (a, b) => a + Math.random() * (b - a);
  const calm = () => root.classList.contains('lite') || matchMedia('(prefers-reduced-motion: reduce)').matches;
  const dark = () => true; // both themes have a dark sky

  const FACTS = [
    'Most meteors come from particles no bigger than a grain of sand.',
    'Meteoroids hit the atmosphere at roughly 11 to 72 km per second.',
    'It is a meteoroid in space, a meteor while it glows, and a meteorite if it reaches the ground.',
    'The Perseids, which peak in mid-August, are debris from comet Swift–Tuttle.',
    'The December Geminids come from an asteroid-like body called 3200 Phaethon, not a typical comet.',
    'NASA estimates about 44 tonnes of meteoritic material fall on Earth each day.'
  ];
  let f = Math.floor(rnd(0, FACTS.length));
  const fact = $('fact');
  const tell = () => { $('fact-text').textContent = FACTS[f++ % FACTS.length]; fact.hidden = false; };
  $('fact-close').onclick = () => { fact.hidden = true; };
  addEventListener('keydown', e => { if (e.key === 'Escape') fact.hidden = true; });

  const cv = $('meteor'), c = cv.getContext('2d');
  let m = null, raf = 0;
  const clear = () => { cancelAnimationFrame(raf); raf = 0; m = null; c.clearRect(0, 0, cv.width, cv.height); };
  const launch = () => {
    if (calm() || !dark() || document.hidden) return;
    clear();
    const d = Math.min(devicePixelRatio || 1, 2), w = innerWidth, h = innerHeight;
    cv.width = w * d; cv.height = h * d; c.setTransform(d, 0, 0, d, 0, 0);
    const dir = Math.random() < .5 ? 1 : -1, a = rnd(.3, 1), len = Math.min(w, h) * rnd(.45, .9);
    const ux = Math.cos(a) * dir, uy = Math.sin(a);
    m = { ux, uy, len, x: w * rnd(.25, .75) - ux * len / 2, y: h * rnd(.05, .4), dur: rnd(500, 1200),
      tail: len * rnd(.45, .75), power: rnd(.6, 1), flare: Math.random() < .35, t0: performance.now() };
    raf = requestAnimationFrame(draw);
  };
  function draw(now) {
    const age = Math.max(0, now - m.t0), t = Math.min(1, age / m.dur), after = Math.max(0, age - m.dur);
    const { ux, uy } = m, s = m.len * t, hx = m.x + ux * s, hy = m.y + uy * s;
    m.hx = hx; m.hy = hy;
    c.clearRect(0, 0, innerWidth, innerHeight);
    c.globalCompositeOperation = 'lighter';
    // lingering ionised track
    const glow = .16 * m.power * Math.max(0, 1 - after / 900) * Math.min(1, t * 2);
    const g0 = c.createLinearGradient(m.x, m.y, hx + .1, hy);
    g0.addColorStop(0, 'rgba(160,220,200,0)'); g0.addColorStop(1, `rgba(170,215,220,${glow})`);
    c.strokeStyle = g0; c.lineWidth = 1.2; c.beginPath(); c.moveTo(m.x, m.y); c.lineTo(hx, hy); c.stroke();
    if (t < 1) {
      let b = Math.pow(Math.sin(Math.PI * Math.min(.98, t * .9 + .04)), .7) * m.power;
      if (m.flare) b += .7 * Math.exp(-(((t - .8) / .05) ** 2));
      const L = Math.min(s, m.tail), tx = hx - ux * L, ty = hy - uy * L;
      const g = c.createLinearGradient(hx, hy, tx + .1, ty);
      g.addColorStop(0, `rgba(255,255,255,${Math.min(1, b)})`);
      g.addColorStop(.18, `rgba(185,225,255,${b * .75})`);
      g.addColorStop(.5, `rgba(150,235,195,${b * .35})`);
      g.addColorStop(.8, `rgba(255,165,95,${b * .14})`);
      g.addColorStop(1, 'rgba(255,140,70,0)');
      c.fillStyle = g;
      for (const half of [1.5, .7]) {
        c.beginPath(); c.moveTo(hx - uy * half, hy + ux * half); c.lineTo(tx, ty);
        c.lineTo(hx + uy * half, hy - ux * half); c.fill();
      }
      const R = 5 + 7 * b, r = c.createRadialGradient(hx, hy, 0, hx, hy, R);
      r.addColorStop(0, `rgba(255,255,255,${Math.min(1, b)})`);
      r.addColorStop(.18, `rgba(215,240,255,${b * .7})`);
      r.addColorStop(1, 'rgba(140,200,255,0)');
      c.fillStyle = r; c.beginPath(); c.arc(hx, hy, R, 0, 7); c.fill();
    }
    if (after < 900 && dark()) raf = requestAnimationFrame(draw); else clear();
  }
  const later = () => setTimeout(() => { launch(); later(); }, rnd(15000, 40000));
  later();
  document.addEventListener('visibilitychange', () => { if (document.hidden) clear(); });
  // Generous touch area: within 48px of the path travelled so far.
  addEventListener('click', e => {
    if (!m || m.hx == null || e.target.closest('a,button,input,label,[role=button],#fact')) return;
    const dx = m.hx - m.x, dy = m.hy - m.y;
    const k = Math.max(0, Math.min(1, ((e.clientX - m.x) * dx + (e.clientY - m.y) * dy) / (dx * dx + dy * dy || 1)));
    if (Math.hypot(e.clientX - m.x - dx * k, e.clientY - m.y - dy * k) < 48) tell();
  });
  $('catch').onclick = () => { launch(); tell(); };

  // name, sidereal orbit in Earth days, band colours
  const P = [
    ['Mercury', 87.969, ['#8d867e', '#aaa197', '#6f6962']],
    ['Venus', 224.701, ['#d9b877', '#efd9a7', '#c49a5c']],
    ['Earth', 365.256, ['#1d4f86', '#2a66a0', '#174270']],
    ['Mars', 686.98, ['#a94f2c', '#c8693c', '#83391f']],
    ['Jupiter', 4332.59, ['#d8c3a5', '#a9744f', '#eadcc4', '#b98d66', '#cdb094']],
    ['Saturn', 10759.22, ['#d9c08c', '#c2a56e', '#e8d6a8', '#b89a66']],
    ['Uranus', 30688.5, ['#9fd8dc', '#8fccd3', '#a9dee0']],
    ['Neptune', 60182, ['#3b62c4', '#4a75d6', '#2f4fa6']]
  ];
  const paint = ([name, , cols]) => {
    const el = document.createElement('canvas'), g = el.getContext('2d'), R = name === 'Saturn' ? 46 : 64;
    el.width = 192; el.height = 144; el.setAttribute('aria-hidden', 'true'); g.translate(96, 72);
    const ring = (a, b) => [[1.85, '#cbb58a99', 9], [1.55, '#e8d9b0cc', 11]].forEach(([k, col, w]) => {
      g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.ellipse(0, 0, R * k, R * k * .3, -.25, a, b); g.stroke();
    });
    if (name === 'Saturn') ring(Math.PI, Math.PI * 2);
    g.save(); g.beginPath(); g.arc(0, 0, R, 0, 7); g.clip();
    const bands = g.createLinearGradient(0, -R, 0, R);
    for (let i = 0; i < 9; i++) bands.addColorStop(i / 8, cols[i % cols.length]);
    g.fillStyle = bands; g.fillRect(-R, -R, R * 2, R * 2);
    const rocky = name === 'Mercury' || name === 'Mars';
    const blobs = rocky ? 90 : name === 'Earth' ? 45 : 0;
    for (let i = 0; i < blobs; i++) {
      g.fillStyle = name === 'Earth' ? (i % 3 ? '#5f7d4a99' : '#ffffff55') : (i % 2 ? '#0003' : '#ffffff22');
      g.beginPath(); g.ellipse(rnd(-R, R), rnd(-R, R), rnd(2, rocky ? 8 : 16), rnd(2, 7), rnd(0, 3), 0, 7); g.fill();
    }
    const shade = g.createRadialGradient(-R * .45, -R * .4, R * .1, -R * .1, -R * .1, R * 1.35);
    shade.addColorStop(0, '#ffffff44'); shade.addColorStop(.45, '#0000'); shade.addColorStop(1, '#000e');
    g.fillStyle = shade; g.fillRect(-R, -R, R * 2, R * 2); g.restore();
    if (name === 'Saturn') ring(0, Math.PI);
    return el;
  };
  const art = P.map(paint), DAY = 864e5;
  const dob = $('dob'), years = $('yrs'), msg = $('age-msg'), out = $('age-out');
  dob.oninput = () => { years.value = ''; };
  years.oninput = () => { dob.value = ''; };
  $('age-form').onsubmit = e => {
    e.preventDefault();
    const n = new Date(), today = Date.UTC(n.getFullYear(), n.getMonth(), n.getDate());
    out.textContent = '';
    let days, born = null;
    if (dob.value) {
      born = new Date(dob.value);
      days = (today - born) / DAY;
      if (!(days >= 0 && days <= 130 * 365.2425)) return void (msg.textContent = 'Enter a birth date from the last 130 years, not in the future.');
    } else {
      const y = Number(years.value);
      if (!years.value || !(y >= 0 && y <= 130)) return void (msg.textContent = 'Enter a birth date, or an age from 0 to 130.');
      days = y * 365.2425;
    }
    msg.textContent = born ? '' : 'Estimated from your age. Add your birth date for exact countdowns.';
    P.forEach(([name, period], i) => {
      let age = days / period, wait = Math.ceil((Math.floor(age) + 1) * period - days);
      if (born && name === 'Earth') {
        const on = yr => Date.UTC(yr, born.getUTCMonth(), born.getUTCDate());
        let yr = n.getFullYear();
        age = yr - born.getUTCFullYear() - (on(yr) > today ? 1 : 0);
        if (on(yr) <= today) yr++;
        wait = Math.round((on(yr) - today) / DAY);
      }
      const li = document.createElement('li');
      li.append(art[i], name);
      li.insertAdjacentHTML('beforeend', `<b>${age.toFixed(born && name === 'Earth' ? 0 : 2)}</b>years<br>${born ? '' : '≈ '}${wait.toLocaleString()} days to birthday`);
      out.append(li);
    });
  };
})();
