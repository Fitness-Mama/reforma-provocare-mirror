// Effects (design «Milk & Blue»): plain script, no imports, safe to inline (preview.mjs) and to re-run.
// 1) .acc words and the stages bar get .is-in when they scroll into view (shine / sequential fill).
// 2) Hero: pointer parallax (--mx/--my) on devices with a fine pointer.
// 3) Schedule track: --p (0…1) on .track follows the scroll, the rail fills up to the reading line.
// 4) Countdowns to the Sprint start ([data-countdown]: sticky bar, final band); hidden once the start has passed.
//    The sticky bar hides over the hero and over the final band.
// 5) Desktop only: a butterfly companion drifts down the right margin while scrolling,
//    appears after the hero and hides before the final band. Off with prefers-reduced-motion.
(function () {
  let cleanup = () => {};

  function init() {
    cleanup();
    const root = document.documentElement;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    root.classList.add('fx');

    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); } }),
      { rootMargin: '0px 0px -12% 0px' },
    );
    document.querySelectorAll('.acc, .tl-bar, [data-fx]').forEach((el) => (reduced ? el.classList.add('is-in') : io.observe(el)));

    let stopParallax = () => {};
    const hero = document.querySelector('.hero');
    if (!reduced && hero && matchMedia('(hover: hover) and (pointer: fine)').matches) {
      const move = (e) => {
        const r = hero.getBoundingClientRect();
        hero.style.setProperty('--mx', (((e.clientX - r.left) / r.width) * 2 - 1).toFixed(3));
        hero.style.setProperty('--my', (((e.clientY - r.top) / r.height) * 2 - 1).toFixed(3));
      };
      const leave = () => { hero.style.setProperty('--mx', 0); hero.style.setProperty('--my', 0); };
      hero.addEventListener('pointermove', move);
      hero.addEventListener('pointerleave', leave);
      stopParallax = () => { hero.removeEventListener('pointermove', move); hero.removeEventListener('pointerleave', leave); };
    }

    let stopFlyer = () => {};
    const wide = matchMedia('(min-width: 1180px)');
    const src = document.querySelector('.bfly--hero');
    if (!reduced && wide.matches && src) stopFlyer = flyer(src);

    let stopTrack = () => {};
    const track = document.querySelector('.track');
    if (track && reduced) track.style.setProperty('--p', 1);
    else if (track) {
      let raf = 0;
      const update = () => {
        raf = 0;
        const r = track.getBoundingClientRect();
        const p = Math.min(1, Math.max(0, (innerHeight * 0.6 - r.top) / r.height));
        track.style.setProperty('--p', p.toFixed(3));
      };
      const onScroll = () => { if (!raf) raf = requestAnimationFrame(update); };
      addEventListener('scroll', onScroll, { passive: true });
      addEventListener('resize', onScroll);
      update();
      stopTrack = () => { removeEventListener('scroll', onScroll); removeEventListener('resize', onScroll); cancelAnimationFrame(raf); };
    }

    let stopCountdown = () => {};
    const cds = [...document.querySelectorAll('[data-countdown]')].map((el) => {
      const cells = {};
      el.querySelectorAll('[data-cd]').forEach((b) => (cells[b.dataset.cd] = b));
      return { el, end: Date.parse(el.dataset.countdown), cells };
    });
    if (cds.length) {
      const pad = (n) => String(n).padStart(2, '0');
      const tick = () => {
        let running = false;
        cds.forEach(({ el, end, cells }) => {
          const left = Math.floor((end - Date.now()) / 1000);
          el.hidden = !(left > 0);
          if (!(left > 0)) return;
          running = true;
          cells.d.textContent = Math.floor(left / 86400);
          cells.h.textContent = pad(Math.floor((left % 86400) / 3600));
          cells.m.textContent = pad(Math.floor((left % 3600) / 60));
          cells.s.textContent = pad(left % 60);
        });
        if (!running) clearInterval(timer);
      };
      const timer = setInterval(tick, 1000);
      tick();
      stopCountdown = () => clearInterval(timer);
    }

    // Sticky bar: hidden while the hero (it has its own button) or the final band (form + button) is on screen.
    let stopSticky = () => {};
    const bar = document.querySelector('[data-sticky-cta]');
    if (bar && 'IntersectionObserver' in window) {
      const heroEl = document.querySelector('.hero');
      const fin = document.querySelector('.final');
      const o1 = heroEl && new IntersectionObserver(([e]) => bar.classList.toggle('is-top', e.isIntersecting), { threshold: 0.15 });
      const o2 = fin && new IntersectionObserver(([e]) => bar.classList.toggle('is-hidden', e.isIntersecting));
      if (o1) o1.observe(heroEl);
      if (o2) o2.observe(fin);
      stopSticky = () => { if (o1) o1.disconnect(); if (o2) o2.disconnect(); };
    }

    cleanup = () => { io.disconnect(); stopFlyer(); stopParallax(); stopTrack(); stopCountdown(); stopSticky(); };
  }

  function flyer(src) {
    const el = document.createElement('div');
    el.className = 'bfly-fly';
    el.setAttribute('aria-hidden', 'true');
    el.innerHTML = src.innerHTML.replace(/bf([ws]?)-hero/g, 'bf$1-fly');
    document.body.appendChild(el);
    const hero = document.querySelector('.hero');
    const fin = document.querySelector('.final');
    const pos = { x: 0, y: 0, r: 0 };
    let target = { x: 0, y: 0, r: 0 };
    let raf = 0;
    let lastY = scrollY;
    let first = true;

    const aim = () => {
      const max = Math.max(1, document.documentElement.scrollHeight - innerHeight);
      const p = scrollY / max;
      const gutter = Math.max(80, (innerWidth - 1120) / 2);
      const v = scrollY - lastY;
      lastY = scrollY;
      target = {
        x: innerWidth - gutter / 2 - 28 + Math.sin(p * 17) * Math.min(36, gutter / 4),
        y: innerHeight * (0.3 + 0.38 * (0.5 + 0.5 * Math.sin(p * 11))),
        r: Math.max(-28, Math.min(28, v * 0.6 + Math.cos(p * 17) * 10)),
      };
      const heroGone = hero ? hero.getBoundingClientRect().bottom < innerHeight * 0.35 : true;
      const finNear = fin ? fin.getBoundingClientRect().top < innerHeight * 0.9 : false;
      el.classList.toggle('is-on', heroGone && !finNear);
      if (first) { Object.assign(pos, target); first = false; }
      if (!raf) raf = requestAnimationFrame(step);
    };
    const step = () => {
      raf = 0;
      pos.x += (target.x - pos.x) * 0.07;
      pos.y += (target.y - pos.y) * 0.07;
      pos.r += (target.r - pos.r) * 0.1;
      el.style.transform = `translate3d(${pos.x.toFixed(1)}px, ${pos.y.toFixed(1)}px, 0) rotate(${pos.r.toFixed(1)}deg)`;
      if (Math.abs(target.x - pos.x) + Math.abs(target.y - pos.y) + Math.abs(target.r - pos.r) > 0.3) raf = requestAnimationFrame(step);
      else target.r *= 0.5;
    };
    addEventListener('scroll', aim, { passive: true });
    addEventListener('resize', aim);
    aim();
    return () => {
      removeEventListener('scroll', aim);
      removeEventListener('resize', aim);
      cancelAnimationFrame(raf);
      el.remove();
    };
  }

  window.reformaFx = init;
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
