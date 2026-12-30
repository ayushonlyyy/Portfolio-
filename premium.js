// Premium layer: device-aware motion, section entrances, nav indicator.
(() => {
  const root = document.documentElement, KEY = 'pm-motion';
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let choice = null;
  try { choice = localStorage.getItem(KEY); } catch {}
  const weak = () => navigator.connection?.saveData === true ||
    (navigator.deviceMemory || 8) <= 2 || (navigator.hardwareConcurrency || 8) <= 2 ||
    ((navigator.deviceMemory || 8) <= 4 && (navigator.hardwareConcurrency || 8) <= 4);
  let lite = choice ? choice === 'lite' : weak();

  const mode = Object.assign(document.createElement('button'), { id: 'pm-mode', type: 'button' });
  const apply = () => {
    root.classList.toggle('lite', lite);
    mode.textContent = lite ? 'Effects: light' : 'Effects: full';
    mode.setAttribute('aria-pressed', lite);
  };
  mode.onclick = () => {
    lite = !lite; choice = lite ? 'lite' : 'full';
    try { localStorage.setItem(KEY, choice); } catch {}
    apply();
  };
  document.querySelector('footer')?.append(mode);
  apply();

  // Each section gets its own entrance. translate/scale/rotate leave existing transforms alone.
  const FX = [
    ['#about .paper', [{ clipPath: 'inset(0 0 100% 0)' }, { clipPath: 'inset(0 0 0 0)' }], 1100],
    ['main h2', [{ letterSpacing: '.06em', filter: 'blur(6px)', opacity: 0 }, { filter: 'blur(0)', opacity: 1 }], 900],
    ['#cosmos .space-lab', [{ scale: '.94', opacity: 0 }, { scale: '1', opacity: 1 }], 1000],
    ['#earth .space-lab', [{ clipPath: 'circle(8% at 50% 45%)' }, { clipPath: 'circle(120% at 50% 45%)' }], 1200],
    ['#astro .pg', [{ filter: 'brightness(.15)', scale: '1.05' }, { filter: 'brightness(1)', scale: '1' }], 1400],
    ['#iss .card2', [{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0 0 0)' }], 900],
    ['#apod .card2', [{ filter: 'saturate(0) brightness(.4)' }, { filter: 'none' }], 1300],
    ['#work .card', [{ translate: '0 36px', rotate: '3deg', opacity: 0 }, { translate: '0 0', rotate: '0deg', opacity: 1 }], 700],
    ['#sh3 > *', [{ translate: '0 -24px', opacity: 0 }, { translate: '0 0', opacity: 1 }], 550],
    ['#music .card2', [{ scale: '1 .9', opacity: 0 }, { scale: '1 1.02', opacity: 1, offset: .7 }, { scale: '1 1' }], 800],
    ['#cinema .split > *', [{ clipPath: 'inset(48% 0)' }, { clipPath: 'inset(0 0)' }], 1000],
    ['.sts .st', [{ scale: '1.3', opacity: 0 }, { scale: '1', opacity: 1 }], 500],
    ['#trk', [{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0 0 0)' }], 1600],
    ['#people .bkstage', [{ rotate: '-4deg', translate: '-28px 0', opacity: 0 }, { rotate: '0deg', translate: '0 0', opacity: 1 }], 900],
    ['#contact .dv', [{ filter: 'brightness(2.4)', scale: '1 .04' }, { filter: 'brightness(1)', scale: '1 1' }], 650]
  ];
  const specs = new Map();
  const io = new IntersectionObserver(entries => {
    let n = 0;
    for (const { target, isIntersecting } of entries) {
      if (!isIntersecting) continue;
      io.unobserve(target);
      if (lite || reduced.matches || !target.animate) continue;
      const [frames, duration] = specs.get(target);
      target.animate(frames, { duration, delay: Math.min(n++, 6) * 90, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'backwards' });
    }
  }, { rootMargin: '0px 0px -8%' });

  // Runtime check: switch to light if frames are slow and the visitor has not chosen.
  const measure = () => {
    if (choice || lite || document.hidden) return;
    let count = 0, start = 0;
    const tick = t => {
      start ||= t;
      if (++count < 60) return requestAnimationFrame(tick);
      if (!document.hidden && (t - start) / 59 > 34) { lite = true; apply(); }
    };
    requestAnimationFrame(tick);
  };

  const start = () => {
    for (const [selector, frames, duration] of FX)
      for (const el of document.querySelectorAll(selector)) {
        if (specs.has(el)) continue;
        specs.set(el, [frames, duration]); io.observe(el);
      }
    setTimeout(measure, 1500);
  };
  // Wait for the existing loading screen to leave.
  if (!document.getElementById('ld')) start();
  else new MutationObserver((_, o) => {
    if (!document.getElementById('ld')) { o.disconnect(); start(); }
  }).observe(document.body, { childList: true, subtree: true });

  const nav = document.getElementById('dots');
  if (nav) {
    const ind = nav.appendChild(Object.assign(document.createElement('i'), { id: 'pm-ind' }));
    const move = () => {
      const a = nav.querySelector('a[aria-current]');
      ind.style.width = a ? a.offsetWidth - 26 + 'px' : '0';
      if (!a) return;
      ind.style.translate = a.offsetLeft + 13 + 'px';
      nav.scrollTo({ left: a.offsetLeft - (nav.clientWidth - a.offsetWidth) / 2, behavior: lite || reduced.matches ? 'auto' : 'smooth' });
    };
    new MutationObserver(move).observe(nav, { subtree: true, attributeFilter: ['aria-current'] });
    addEventListener('resize', move);
    move();
  }
})();
