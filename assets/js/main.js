/**
 * Stratum — scroll & interaction layer.
 * GSAP + ScrollTrigger drive every scroll-linked effect; Lenis provides the
 * smooth scroll. With prefers-reduced-motion the page renders statically.
 */
(function () {
  'use strict';

  const root = document.documentElement;
  root.classList.remove('no-js');

  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => Array.from(c.querySelectorAll(s));
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  document.querySelectorAll('[data-year]').forEach((el) => { el.textContent = new Date().getFullYear(); });

  /* ----------------------------------------------------------------------
     Static fallback: no GSAP or reduced motion
     ---------------------------------------------------------------------- */
  if (!window.gsap || !window.ScrollTrigger || reduced) {
    root.classList.add('no-motion');
    $('.loader')?.remove();
    document.body.classList.remove('is-loading');
    $$('[data-count]').forEach((el) => { el.textContent = el.dataset.count; });
    initMenu(null);
    initThemeObserver();
    return;
  }

  gsap.registerPlugin(ScrollTrigger);
  gsap.defaults({ ease: 'power3.out' });

  /* ----------------------------------------------------------------------
     Smooth scroll
     ---------------------------------------------------------------------- */
  ScrollTrigger.config({ ignoreMobileResize: true });
  const lenis = window.Lenis ? new Lenis({ lerp: 0.1, wheelMultiplier: 1, smoothWheel: true }) : null;
  if (lenis) {
    lenis.stop();
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add((t) => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
  }

  /* ----------------------------------------------------------------------
     Text splitting (chars inside words, so lines wrap naturally)
     ---------------------------------------------------------------------- */
  function splitChars(el) {
    const frag = document.createDocumentFragment();
    const label = el.textContent.trim().replace(/\s+/g, ' ');
    el.childNodes.forEach((node) => {
      const isEm = node.nodeType === 1;
      const text = node.textContent;
      text.split(/(\s+)/).forEach((part) => {
        if (!part) return;
        if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(' ')); return; }
        const word = document.createElement(isEm ? 'em' : 'span');
        word.className = 'word';
        word.setAttribute('aria-hidden', 'true');
        for (const ch of part) {
          const c = document.createElement('span');
          c.className = 'char';
          c.textContent = ch;
          word.appendChild(c);
        }
        frag.appendChild(word);
      });
    });
    el.textContent = '';
    el.appendChild(frag);
    el.setAttribute('aria-label', label);
    return $$('.char', el);
  }

  function splitWords(el) {
    const words = el.textContent.trim().split(/\s+/);
    el.setAttribute('aria-label', words.join(' '));
    el.innerHTML = words.map((w) => '<span class="word" aria-hidden="true">' + w + '</span>').join(' ');
    return $$('.word', el);
  }

  $$('[data-split]').forEach((el) => { el._chars = splitChars(el); });

  /* ----------------------------------------------------------------------
     Preloader → hero intro
     ---------------------------------------------------------------------- */
  const heroChars = $$('.hero__title .char');
  const floats = $$('.float');
  gsap.set(heroChars, { yPercent: 115, rotate: 6 });
  gsap.set(floats, { autoAlpha: 0, scale: 0.6 });
  gsap.set(['.hero__eyebrow', '.hero__intro', '.round-cta', '.hero__ticker', '.header'], { autoAlpha: 0, y: 24 });

  const counter = { v: 0 };
  const countEl = $('[data-loader-count]');
  const fontsReady = document.fonts ? document.fonts.ready : Promise.resolve();

  const loaderTl = gsap.timeline({ paused: true });
  loaderTl
    .to(counter, {
      v: 100, duration: 1.6, ease: 'power2.inOut',
      onUpdate: () => { countEl.textContent = Math.round(counter.v); },
    })
    .to('.loader__bar span', { scaleX: 1, duration: 1.6, ease: 'power2.inOut' }, 0)
    .to('.loader', { yPercent: -100, duration: 1.1, ease: 'expo.inOut' }, '+=0.15')
    .to('.loader__inner', { yPercent: 60, duration: 1.1, ease: 'expo.inOut' }, '<')
    .add(() => {
      document.body.classList.remove('is-loading');
      $('.loader').remove();
      lenis?.start();
      ScrollTrigger.refresh();
    })
    .to(heroChars, { yPercent: 0, rotate: 0, duration: 1.3, ease: 'expo.out', stagger: 0.025 }, '-=0.75')
    .to(floats, { autoAlpha: 1, scale: 1, duration: 1.6, ease: 'expo.out', stagger: 0.1 }, '<0.2')
    .to(['.hero__eyebrow', '.hero__intro', '.round-cta', '.hero__ticker', '.header'], { autoAlpha: 1, y: 0, duration: 1, stagger: 0.08, clearProps: 'transform' }, '<0.3');

  Promise.race([fontsReady, new Promise((r) => setTimeout(r, 2500))]).then(() => loaderTl.play());

  /* ----------------------------------------------------------------------
     Hero: scroll-driven depth separation + pointer parallax
     ---------------------------------------------------------------------- */
  const heroTl = gsap.timeline({
    scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true, invalidateOnRefresh: true },
    defaults: { ease: 'none' },
  });
  $$('.hero__title .line').forEach((line, i) => {
    heroTl.to(line, { yPercent: -40 - i * 35, xPercent: (i - 1) * 4 }, 0);
  });
  heroTl
    .to('.hero__content', { autoAlpha: 0.1, scale: 0.94, transformOrigin: '50% 100%' }, 0)
    .to('.aurora--a', { yPercent: 30, scale: 1.3 }, 0)
    .to('.aurora--b', { yPercent: 55, xPercent: -20 }, 0)
    .to('.aurora--c', { yPercent: 15, xPercent: 20 }, 0);
  floats.forEach((f) => {
    const speed = parseFloat(f.dataset.speed || 0);
    heroTl.to(f, { y: () => speed * window.innerHeight, rotate: speed * -25 }, 0);
  });

  if (finePointer) {
    // Pointer drives the individual `translate` property, which composes with
    // the scroll-driven `transform` GSAP writes. One ticker, frame-rate independent.
    const hero = $('.hero');
    const movers = $$('[data-depth]', hero).map((el) => ({ el, depth: parseFloat(el.dataset.depth) }));
    const target = { x: 0, y: 0 }, cur = { x: 0, y: 0 };
    let heroVisible = true;
    new IntersectionObserver(([en]) => { heroVisible = en.isIntersecting; }).observe(hero);
    hero.addEventListener('pointermove', (e) => {
      target.x = e.clientX / window.innerWidth - 0.5;
      target.y = e.clientY / window.innerHeight - 0.5;
    }, { passive: true });
    gsap.ticker.add((time, dt) => {
      if (!heroVisible) return;
      const k = 1 - Math.pow(0.94, dt / 16.67);
      const dx = target.x - cur.x, dy = target.y - cur.y;
      if (Math.abs(dx) < 0.0005 && Math.abs(dy) < 0.0005) return;
      cur.x += dx * k; cur.y += dy * k;
      for (const m of movers) {
        m.el.style.translate = (cur.x * -70 * m.depth).toFixed(2) + 'px ' + (cur.y * -50 * m.depth).toFixed(2) + 'px';
      }
    });
  }

  /* ----------------------------------------------------------------------
     Marquees: endless loop, accelerated and reversed by scroll velocity
     ---------------------------------------------------------------------- */
  $$('[data-marquee]').forEach((mq) => {
    const track = $('.marquee__track', mq);
    mq.appendChild(track.cloneNode(true)).setAttribute('aria-hidden', 'true');
    const tracks = $$('.marquee__track', mq);
    const dir = parseFloat(mq.dataset.direction || 1);
    const setX = gsap.quickSetter(tracks, 'xPercent');
    let pos = 0, boost = 0, scrollDir = 1, visible = false;
    new IntersectionObserver(([en]) => { visible = en.isIntersecting; }).observe(mq);
    gsap.ticker.add((time, dt) => {
      if (!visible) return;
      if (lenis) {
        if (lenis.direction) scrollDir = lenis.direction;
        boost += (Math.min(Math.abs(lenis.velocity) * 0.25, 6) - boost) * 0.1;
      }
      pos -= (1 + boost) * dt * 0.004 * dir * scrollDir;
      pos = ((pos % 100) - 100) % 100; // keep in (-100, 0]
      setX(pos);
    });
  });

  /* ----------------------------------------------------------------------
     Section headings: masked char reveal on enter
     ---------------------------------------------------------------------- */
  $$('[data-split]').forEach((el) => {
    if (el.closest('.hero')) return;
    gsap.from(el._chars, {
      yPercent: 115, rotate: 5, duration: 1.1, ease: 'expo.out', stagger: 0.022,
      scrollTrigger: { trigger: el, start: 'top 88%' },
    });
  });

  $$('.eyebrow').forEach((el) => {
    if (el.closest('.hero')) return;
    gsap.from(el, { autoAlpha: 0, x: -20, duration: 0.9, scrollTrigger: { trigger: el, start: 'top 90%' } });
  });

  /* ----------------------------------------------------------------------
     About: scroll-scrubbed word highlight, parallax collage, counters
     ---------------------------------------------------------------------- */
  const statement = $('[data-word-reveal]');
  if (statement) {
    const words = splitWords(statement);
    gsap.to(words, {
      opacity: 1, stagger: 0.1, ease: 'none',
      scrollTrigger: { trigger: statement, start: 'top 80%', end: 'bottom 45%', scrub: true },
    });
  }

  $$('.tile').forEach((el) => {
    const speed = parseFloat(el.dataset.speed || 0);
    gsap.fromTo(el, { y: () => speed * window.innerHeight * 0.5 }, {
      y: () => -speed * window.innerHeight * 0.5, ease: 'none',
      scrollTrigger: { trigger: '.about__collage', start: 'top bottom', end: 'bottom top', scrub: true, invalidateOnRefresh: true },
    });
    const art = $('.tile__art', el);
    gsap.fromTo(art, { scale: 0.78, opacity: 0.4 }, {
      scale: 1, opacity: 1, ease: 'power2.out',
      scrollTrigger: { trigger: el, start: 'top 95%', end: 'top 45%', scrub: true },
    });
  });

  $$('[data-count]').forEach((el) => {
    const target = parseFloat(el.dataset.count);
    const decimals = parseInt(el.dataset.decimals || 0, 10);
    const o = { v: 0 };
    gsap.to(o, {
      v: target, duration: 2.2, ease: 'power3.out',
      onUpdate: () => { el.textContent = o.v.toFixed(decimals); },
      scrollTrigger: { trigger: el, start: 'top 90%', once: true },
    });
  });

  gsap.from('.about__copy > *', {
    y: 50, autoAlpha: 0, duration: 1, stagger: 0.12,
    scrollTrigger: { trigger: '.about__grid', start: 'top 80%' },
  });

  /* ----------------------------------------------------------------------
     Services: stacked sticky layers that recede as the next one arrives
     ---------------------------------------------------------------------- */
  const cards = $$('.svc');
  cards.forEach((card, i) => {
    const next = cards[i + 1];
    if (next) {
      gsap.to(card, {
        scale: 0.9 + i * 0.02, ease: 'none',
        scrollTrigger: { trigger: next, start: 'top bottom', end: 'top 15%', scrub: true },
      });
      const shade = card.appendChild(document.createElement('span'));
      shade.className = 'svc__shade';
      gsap.to(shade, {
        opacity: 0.55, ease: 'none',
        scrollTrigger: { trigger: next, start: 'top bottom', end: 'top 15%', scrub: true },
      });
    }
    gsap.from($$('.svc__text > *', card), {
      y: 60, autoAlpha: 0, duration: 1, stagger: 0.08,
      scrollTrigger: { trigger: card, start: 'top 70%' },
    });
  });

  gsap.fromTo('.v-web', { rotateX: 35, rotateZ: -6, y: 80, transformPerspective: 1200 }, {
    rotateX: 0, rotateZ: 0, y: 0, ease: 'none',
    scrollTrigger: { trigger: '.svc--web', start: 'top bottom', end: 'top 20%', scrub: true },
  });
  gsap.from('.v-web__score', {
    scale: 0, rotate: -90, duration: 1.2, ease: 'back.out(1.6)',
    scrollTrigger: { trigger: '.svc--web', start: 'top 40%' },
  });
  gsap.fromTo('.v-app__phone--front', { y: 120 }, {
    y: -30, ease: 'none',
    scrollTrigger: { trigger: '.svc--app', start: 'top bottom', end: 'bottom top', scrub: true },
  });
  gsap.fromTo('.v-app__phone--back', { y: 40, rotate: -18 }, {
    y: -60, rotate: -6, ease: 'none',
    scrollTrigger: { trigger: '.svc--app', start: 'top bottom', end: 'bottom top', scrub: true },
  });
  gsap.to('.v-app__feed', {
    yPercent: -40, ease: 'none',
    scrollTrigger: { trigger: '.svc--app', start: 'top 80%', end: 'bottom top', scrub: true },
  });
  gsap.from('.v-infra__links path', {
    strokeDashoffset: 200, autoAlpha: 0, duration: 1.4, stagger: 0.06,
    scrollTrigger: { trigger: '.svc--infra', start: 'top 60%' },
  });
  gsap.from('.v-infra__nodes circle', {
    scale: 0, duration: 1, ease: 'back.out(2)', stagger: 0.07,
    scrollTrigger: { trigger: '.svc--infra', start: 'top 60%' },
  });

  /* ----------------------------------------------------------------------
     Work: pinned horizontal gallery on desktop, vertical parallax on mobile
     ---------------------------------------------------------------------- */
  const mm = gsap.matchMedia();
  mm.add('(min-width: 861px)', () => {
    const track = $('.work__track');
    const distance = () => track.scrollWidth - window.innerWidth;
    const horizontal = gsap.to(track, {
      x: () => -distance(), ease: 'none',
      scrollTrigger: {
        trigger: '.work__pin', start: 'top top', end: () => '+=' + distance(),
        pin: true, scrub: 1, invalidateOnRefresh: true, anticipatePin: 1,
      },
    });
    gsap.to('.work__progress span', {
      scaleX: 1, ease: 'none',
      scrollTrigger: { trigger: '.work__pin', start: 'top top', end: () => '+=' + distance(), scrub: true },
    });
    $$('.project').forEach((p) => {
      gsap.fromTo($('.project__img', p), { xPercent: -8 }, {
        xPercent: 8, ease: 'none',
        scrollTrigger: { trigger: p, containerAnimation: horizontal, start: 'left right', end: 'right left', scrub: true },
      });
      gsap.fromTo($('.project__media', p), { scale: 0.86 }, {
        scale: 1, ease: 'none',
        scrollTrigger: { trigger: p, containerAnimation: horizontal, start: 'left 100%', end: 'left 55%', scrub: true },
      });
    });
    gsap.from('.work__title', {
      xPercent: 20, autoAlpha: 0, duration: 1.2, ease: 'expo.out',
      scrollTrigger: { trigger: '.work', start: 'top 70%' },
    });
  });
  mm.add('(max-width: 860px)', () => {
    $$('.project').forEach((p) => {
      gsap.fromTo($('.project__img', p), { yPercent: -8 }, {
        yPercent: 8, ease: 'none',
        scrollTrigger: { trigger: p, start: 'top bottom', end: 'bottom top', scrub: true },
      });
    });
  });

  /* ----------------------------------------------------------------------
     Process: drawing rail, parallax numerals, active step
     ---------------------------------------------------------------------- */
  gsap.to('.timeline__fill', {
    scaleY: 1, ease: 'none',
    scrollTrigger: { trigger: '.timeline', start: 'top 60%', end: 'bottom 60%', scrub: true },
  });
  $$('.step').forEach((step, i) => {
    gsap.fromTo($('.step__num', step), { yPercent: 40 }, {
      yPercent: -40, ease: 'none',
      scrollTrigger: { trigger: step, start: 'top bottom', end: 'bottom top', scrub: true },
    });
    gsap.from($$('.step__body > :not(.codecard)', step), {
      y: 60, autoAlpha: 0, duration: 1, stagger: 0.1,
      scrollTrigger: { trigger: step, start: 'top 75%' },
    });
    ScrollTrigger.create({
      trigger: step, start: 'top 60%', end: 'bottom 60%',
      toggleClass: { targets: step, className: 'is-active' },
    });
  });
  gsap.from('.codecard', {
    rotateX: -40, y: 60, autoAlpha: 0, transformPerspective: 1000, transformOrigin: '50% 0%', duration: 1.2, ease: 'expo.out',
    scrollTrigger: { trigger: '.codecard', start: 'top 85%' },
  });

  /* ----------------------------------------------------------------------
     Contact: title growth, footer wordmark rising letter by letter
     ---------------------------------------------------------------------- */
  gsap.fromTo('.contact__title', { scale: 0.86, transformOrigin: '0% 50%' }, {
    scale: 1, ease: 'none',
    scrollTrigger: { trigger: '.contact__title', start: 'top bottom', end: 'top 30%', scrub: true },
  });
  gsap.from('.contact__info > div', {
    y: 40, autoAlpha: 0, duration: 0.9, stagger: 0.08,
    scrollTrigger: { trigger: '.contact__info', start: 'top 90%' },
  });
  gsap.from('.footer__word span', {
    yPercent: 100, ease: 'none', stagger: 0.06,
    scrollTrigger: { trigger: '.footer', start: 'top bottom', end: 'bottom bottom', scrub: true },
  });

  /* ----------------------------------------------------------------------
     Section themes, header, cursor, magnetic, menu, anchors
     ---------------------------------------------------------------------- */
  $$('main > section[data-theme]').forEach((sec) => {
    ScrollTrigger.create({
      trigger: sec, start: 'top 50%', end: 'bottom 50%',
      onToggle: (self) => { if (self.isActive) document.body.dataset.theme = sec.dataset.theme; },
    });
  });

  const header = $('[data-header]');
  $$('main > section[data-theme]').forEach((sec) => {
    ScrollTrigger.create({
      trigger: sec, start: 'top 40px', end: 'bottom 40px',
      onToggle: (self) => { if (self.isActive) header.dataset.theme = sec.dataset.theme; },
    });
  });
  let lastY = 0;
  ScrollTrigger.create({
    start: 0, end: 'max',
    onUpdate: (self) => {
      const y = self.scroll();
      header.classList.toggle('is-hidden', y > lastY && y > 200 && !header.classList.contains('menu-open'));
      lastY = y;
    },
  });

  if (finePointer) initCursor();
  if (finePointer) initMagnetic();
  initMenu(lenis);

  $$('a[href^="#"]').forEach((a) => {
    a.addEventListener('click', (e) => {
      const id = a.getAttribute('href');
      const target = id === '#' ? null : $(id);
      if (!target) return;
      e.preventDefault();
      if (lenis) lenis.scrollTo(target, { duration: 1.6, easing: (t) => 1 - Math.pow(1 - t, 4) });
      else target.scrollIntoView({ behavior: 'smooth' });
      if (target.tabIndex < 0 && !/^(A|BUTTON|INPUT)$/.test(target.tagName)) target.setAttribute('tabindex', '-1');
      target.focus({ preventScroll: true });
    });
  });

  window.addEventListener('load', () => ScrollTrigger.refresh());

  /* ===================================================================== */

  function initCursor() {
    const cursor = $('.cursor');
    const label = $('.cursor__label', cursor);
    const xTo = gsap.quickTo(cursor, 'x', { duration: 0.35, ease: 'power3.out' });
    const yTo = gsap.quickTo(cursor, 'y', { duration: 0.35, ease: 'power3.out' });
    window.addEventListener('pointermove', (e) => {
      xTo(e.clientX); yTo(e.clientY);
      cursor.style.opacity = 1;
    }, { passive: true });
    document.addEventListener('pointerleave', () => { cursor.style.opacity = 0; });
    document.addEventListener('pointerover', (e) => {
      const labelled = e.target.closest('[data-cursor]');
      const interactive = e.target.closest('a, button');
      cursor.classList.toggle('is-label', !!labelled);
      cursor.classList.toggle('is-hover', !labelled && !!interactive);
      label.textContent = labelled ? labelled.dataset.cursor : '';
    });
  }

  function initMagnetic() {
    $$('[data-magnetic]').forEach((el) => {
      const xTo = gsap.quickTo(el, 'x', { duration: 0.6, ease: 'elastic.out(1, 0.4)' });
      const yTo = gsap.quickTo(el, 'y', { duration: 0.6, ease: 'elastic.out(1, 0.4)' });
      const strength = el.classList.contains('big-btn') ? 0.4 : 0.25;
      el.addEventListener('pointermove', (e) => {
        const r = el.getBoundingClientRect();
        xTo((e.clientX - (r.left + r.width / 2)) * strength);
        yTo((e.clientY - (r.top + r.height / 2)) * strength);
      });
      el.addEventListener('pointerleave', () => { xTo(0); yTo(0); });
    });
  }

  function initMenu(lenisRef) {
    const btn = $('.burger');
    const menu = $('#menu');
    const head = $('[data-header]');
    if (!btn || !menu) return;
    const setOpen = (open) => {
      btn.setAttribute('aria-expanded', String(open));
      btn.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
      head.classList.toggle('menu-open', open);
      if (open) {
        menu.hidden = false;
        requestAnimationFrame(() => menu.classList.add('is-open'));
        lenisRef?.stop();
        $('a', menu)?.focus();
      } else {
        menu.classList.remove('is-open');
        lenisRef?.start();
        setTimeout(() => { if (!menu.classList.contains('is-open')) menu.hidden = true; }, 800);
      }
    };
    btn.addEventListener('click', () => setOpen(btn.getAttribute('aria-expanded') !== 'true'));
    $$('a', menu).forEach((a) => a.addEventListener('click', () => setOpen(false)));
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && btn.getAttribute('aria-expanded') === 'true') { setOpen(false); btn.focus(); }
    });
  }

  function initThemeObserver() {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => { if (en.isIntersecting) document.body.dataset.theme = en.target.dataset.theme; });
    }, { rootMargin: '-50% 0px -50% 0px' });
    $$('main > section[data-theme]').forEach((s) => io.observe(s));
  }
})();
