# Stratum — agency website

Static site, no build step. Serve the folder with any static server:

```bash
python3 -m http.server 4173
# open http://127.0.0.1:4173
```

## Structure

```
index.html              all sections (hero, about, services, work, process, contact)
assets/css/style.css    design tokens at the top, then one block per section
assets/js/main.js       scroll + interaction layer (GSAP / ScrollTrigger / Lenis)
assets/js/sky.js        hero starfield canvas (3 depth layers, pauses off screen)
assets/vendor/          GSAP 3.15.1, ScrollTrigger, Lenis 1.3.32 (local, no CDN)
```

Fonts load from Fontshare (Clash Display) and Google Fonts (Instrument Sans, JetBrains Mono).

## Notes

- **Placeholder content.** The studio name "Stratum", address, phone, email, stats and the
  five case studies are invented. Replace them before launch.
- **Project visuals** are drawn in CSS (`.pj-1` … `.pj-5`). To use real screenshots, put an
  `<img>` inside `.project__img`. The parallax and scale-on-hover still apply.
- **Section colour themes** come from `data-theme="dark|light|violet"` on each `<section>`;
  the body background cross-fades as each section reaches mid-screen.
- **Reduced motion:** with `prefers-reduced-motion`, Lenis, the loader and all scroll animation
  are skipped and the page renders statically. Without JavaScript, the content is still readable.
