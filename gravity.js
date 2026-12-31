// Hold the button: visible text falls. Release: it plays backwards into place.
(() => {
  const btn = Object.assign(document.createElement('button'), { id: 'grav', type: 'button', textContent: 'Hold: Zero-G' });
  btn.setAttribute('aria-pressed', 'false');
  document.body.append(btn);
  let held = false, items = [], run = 0;

  const collect = () => {
    const found = new Set();
    for (const node of document.body.querySelectorAll('*')) {
      if (node.closest('svg,script,style,#ld,#grav,[hidden]')) continue;
      if (!node.matches('button,input') && ![...node.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())) continue;
      let el = node; // inline boxes cannot be moved, so move their block parent
      while (el !== document.body && getComputedStyle(el).display === 'inline') el = el.parentElement;
      const r = el.getBoundingClientRect();
      if (el === document.body || !r.width || r.bottom < 0 || r.top > innerHeight || r.height > innerHeight * .5) continue;
      found.add(el);
    }
    return [...found].filter(el => { for (let p = el.parentElement; p; p = p.parentElement) if (found.has(p)) return false; return true; });
  };

  const reset = () => {
    for (const { a, el } of items) { a.cancel(); el.style.removeProperty('will-change'); }
    items = [];
    document.querySelectorAll('.g-free').forEach(e => e.classList.remove('g-free'));
  };

  const fall = () => {
    if (held) return;
    held = true; run++;
    btn.setAttribute('aria-pressed', 'true');
    if (items.length) return items.forEach(({ a }) => { a.playbackRate = 1; a.play(); });
    const els = collect();
    items = els.map(el => {
      const r = el.getBoundingClientRect(), floor = Math.max(0, innerHeight - r.bottom - Math.random() * 60);
      for (let p = el.parentElement; p && !p.matches('body,main'); p = p.parentElement) p.classList.add('g-free');
      el.style.willChange = 'translate, rotate';
      const a = el.animate([{ translate: '0 0', rotate: '0deg' },
        { translate: `${Math.random() * 40 - 20}px ${floor}px`, rotate: `${Math.random() * 50 - 25}deg` }],
        { duration: 600 + Math.random() * 500, delay: Math.random() * 200, easing: 'cubic-bezier(.55,0,1,.6)', fill: 'both' });
      return { a, el };
    });
  };

  const rise = () => {
    if (!held) return;
    held = false;
    btn.setAttribute('aria-pressed', 'false');
    const mine = run;
    items.forEach(({ a }) => a.reverse());
    Promise.all(items.map(({ a }) => a.finished)).then(() => { if (!held && mine === run) reset(); }, () => {});
  };

  btn.addEventListener('pointerdown', e => { if (e.button) return; btn.setPointerCapture(e.pointerId); fall(); });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture', 'blur']) btn.addEventListener(type, rise);
  btn.addEventListener('keydown', e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); fall(); } });
  btn.addEventListener('keyup', rise);
  btn.addEventListener('contextmenu', e => e.preventDefault());
  document.addEventListener('visibilitychange', () => { if (document.hidden) rise(); });
})();
