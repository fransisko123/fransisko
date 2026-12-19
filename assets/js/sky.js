/**
 * Hero sky: three depth layers of stars that drift with the pointer and
 * scroll at different rates. Rendering pauses when the hero is off screen.
 */
(function () {
  'use strict';

  const canvas = document.querySelector('.hero__sky');
  if (!canvas) return;

  const ctx = canvas.getContext('2d');
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const LAYERS = [
    { count: 0.00018, size: [0.4, 1.0], depth: 0.15, alpha: 0.5 },
    { count: 0.00008, size: [0.8, 1.6], depth: 0.4, alpha: 0.75 },
    { count: 0.00002, size: [1.4, 2.4], depth: 0.9, alpha: 1 },
  ];

  let w = 0, h = 0, dpr = 1;
  let stars = [];
  let pointer = { x: 0, y: 0 }, eased = { x: 0, y: 0 };
  let scrollY = 0;
  let visible = true;
  let raf = 0;

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    w = canvas.clientWidth;
    h = canvas.clientHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    seed();
    if (reduced) draw(0);
  }

  function seed() {
    stars = [];
    const area = w * h;
    LAYERS.forEach((layer) => {
      const n = Math.round(area * layer.count);
      for (let i = 0; i < n; i++) {
        stars.push({
          x: Math.random() * w,
          y: Math.random() * h * 1.6,
          r: layer.size[0] + Math.random() * (layer.size[1] - layer.size[0]),
          depth: layer.depth,
          alpha: layer.alpha,
          phase: Math.random() * Math.PI * 2,
          speed: 0.6 + Math.random() * 1.6,
          tint: Math.random() < 0.12 ? 'violet' : Math.random() < 0.08 ? 'amber' : 'white',
        });
      }
    });
  }

  const TINTS = { white: '255,255,255', violet: '165,139,255', amber: '255,194,122' };

  function draw(t) {
    ctx.clearRect(0, 0, w, h);
    eased.x += (pointer.x - eased.x) * 0.05;
    eased.y += (pointer.y - eased.y) * 0.05;

    for (let i = 0; i < stars.length; i++) {
      const s = stars[i];
      const px = s.x + eased.x * 40 * s.depth;
      let py = s.y - scrollY * s.depth * 0.6 + eased.y * 30 * s.depth;
      py = ((py % (h * 1.6)) + h * 1.6) % (h * 1.6) - h * 0.3;
      if (py < -4 || py > h + 4) continue;
      const twinkle = reduced ? 1 : 0.55 + 0.45 * Math.sin(t * 0.001 * s.speed + s.phase);
      ctx.fillStyle = 'rgba(' + TINTS[s.tint] + ',' + (s.alpha * twinkle).toFixed(3) + ')';
      ctx.beginPath();
      ctx.arc(px, py, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const ticker = window.gsap ? window.gsap.ticker : null;
  function loop(t) {
    draw(ticker ? t * 1000 : t);
    if (!ticker) raf = visible ? requestAnimationFrame(loop) : 0;
  }
  function start() {
    if (reduced || raf) return;
    if (ticker) { ticker.add(loop); raf = 1; } else raf = requestAnimationFrame(loop);
  }
  function stop() {
    if (!raf) return;
    if (ticker) ticker.remove(loop); else cancelAnimationFrame(raf);
    raf = 0;
  }

  window.addEventListener('resize', debounce(resize, 150));
  window.addEventListener('pointermove', (e) => {
    pointer.x = e.clientX / window.innerWidth - 0.5;
    pointer.y = e.clientY / window.innerHeight - 0.5;
  }, { passive: true });
  window.addEventListener('scroll', () => { scrollY = window.scrollY; }, { passive: true });

  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    visible ? start() : stop();
  }).observe(canvas);

  function debounce(fn, ms) {
    let id;
    return () => { clearTimeout(id); id = setTimeout(fn, ms); };
  }

  resize();
  start();
})();
