(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  /* ---------- headings split into words ---------- */
  const split = el => {
    el.innerHTML = el.textContent.trim().split(/\s+/).map((w, i) => {
      const s = document.createElement('span'); s.textContent = w;
      return `<span class="w" style="--i:${i}"><i>${s.innerHTML}</i></span>`;
    }).join(' ');
  };
  $$('[data-split]').forEach(split);

  /* ---------- gallery ---------- */
  const photos = [
    ['portrait', 'Evening lights'], ['flower-beds', 'Among the flower beds'], ['river-sunset', 'Sunset on the river'], ['lotus-bouquet', 'A bouquet of lotus'], ['roses-table', 'Roses on the table'], ['petunia-steps', 'Petunias on the steps'], ['lotus-park', 'Lotus buds in the park'],
    ['window-light', 'Sunlight by the window'], ['coffee', 'Coffee for two'], ['flower-market', 'At the flower stall'], ['sunflower-night', 'A sunflower at night'], ['campus', 'A sunny day on the field'], ['lotus-rose', 'Lotus buds and a rose'],
    ['evening-walk', 'An evening walk'], ['garden-dusk', 'Garden at dusk'], ['city-dinner', 'Dinner above the city']
  ];
  const track = $('#track'), gallery = $('#gallery');
  track.innerHTML = photos.map(([f, c], i) => `<button class="shot" type="button" data-i="${i}"><span><img src="images/${f}-440.webp" srcset="images/${f}-440.webp 440w, images/${f}.webp 800w" sizes="(max-width:820px) 74vw, 400px" width="440" height="584" loading="lazy" decoding="async" alt="Smita: ${c.toLowerCase()}"></span><em>${c}</em></button>`).join('');

  let travel = 0;
  const PACE = .7, shots = $$('.shot');
  /* photos turn in 3D as they pass the middle of the screen */
  const turn = () => {
    if (calm) return;
    const mid = innerWidth / 2, all = shots.map(s => s.getBoundingClientRect());
    all.forEach((r, i) => {
      if (r.right < -200 || r.left > innerWidth + 200) return;
      const d = clamp((r.left + r.width / 2 - mid) / innerWidth, -.8, .8);
      shots[i].firstElementChild.style.transform = `rotateY(${(-d * 34).toFixed(2)}deg) translateZ(${(-Math.abs(d) * 70).toFixed(1)}px)`;
    });
  };
  let turning = 0;
  track.addEventListener('scroll', () => { if (!turning) turning = requestAnimationFrame(() => { turning = 0; turn(); }); }, { passive: true });
  const layoutGallery = () => {
    const pin = innerWidth > 820 && innerHeight > 600 && !calm;
    gallery.classList.toggle('pinned', pin);
    track.style.transform = '';
    travel = pin ? Math.max(0, track.scrollWidth - document.documentElement.clientWidth) : 0;
    gallery.style.height = pin ? `${travel * PACE + innerHeight}px` : '';
    shots.forEach(s => { s.firstElementChild.style.transform = ''; });
    turn();
  };
  track.addEventListener('focusin', e => {
    if (!travel || !e.target.matches(':focus-visible')) return;
    const x = e.target.offsetLeft - innerWidth / 2 + e.target.offsetWidth / 2;
    scrollTo({ top: gallery.offsetTop + clamp(x, 0, travel) * PACE, behavior: 'instant' });
  });

  /* ---------- viewer ---------- */
  const viewer = $('#viewer'), vImg = $('#v-img');
  let cur = 0;
  const show = i => {
    cur = (i + photos.length) % photos.length;
    const [f, c] = photos[cur];
    vImg.style.animation = 'none'; void vImg.offsetWidth; vImg.style.animation = '';
    vImg.src = `images/${f}.webp`; vImg.alt = `Smita: ${c.toLowerCase()}`;
    $('#v-cap').textContent = c;
  };
  track.addEventListener('click', e => {
    const b = e.target.closest('.shot'); if (!b) return;
    show(+b.dataset.i); viewer.showModal(); document.documentElement.style.overflow = 'hidden';
  });
  viewer.addEventListener('close', () => { document.documentElement.style.overflow = ''; });
  $('#v-prev').onclick = () => show(cur - 1);
  $('#v-next').onclick = () => show(cur + 1);
  $('#v-close').onclick = () => viewer.close();
  viewer.addEventListener('click', e => { if (e.target === viewer) viewer.close(); });
  viewer.addEventListener('keydown', e => {
    if (e.key === 'ArrowLeft') show(cur - 1);
    if (e.key === 'ArrowRight') show(cur + 1);
  });
  let sx = null;
  viewer.addEventListener('pointerdown', e => { sx = e.clientX; });
  viewer.addEventListener('pointerup', e => {
    if (sx !== null && Math.abs(e.clientX - sx) > 50) show(cur + (e.clientX < sx ? 1 : -1));
    sx = null;
  });
  vImg.draggable = false;

  /* ---------- 3D flowers, loaded after the page is readable ---------- */
  const garden = $('#garden'), lilies = ['lily-white', 'lily-pink', 'lily-magenta'];
  let meadow = null, li = 0, mixed = 0;
  const nextLily = () => {
    const k = lilies[li++ % 3];
    $('#next-lily').src = `images/${lilies[li % 3]}.webp`;
    return k;
  };
  $('#plant-sun').onclick = () => meadow?.plant('sunflower');
  $('#plant-lily').onclick = () => { if (meadow) meadow.plant(nextLily()); };
  garden.addEventListener('click', e => {
    if (!meadow || e.target.closest('button')) return;
    const r = garden.getBoundingClientRect();
    meadow.plantAt(mixed++ % 2 ? nextLily() : 'sunflower', (e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2);
  });
  const flat = () => document.documentElement.classList.add('flat');
  const near = (el, margin, f) => { const o = new IntersectionObserver(([e]) => { if (e.isIntersecting) { o.disconnect(); f(); } }, { rootMargin: margin }); o.observe(el); };
  const engine = () => import('./flowers.js');
  near($('#wreath'), '0px', () => engine().then(f => f.wreath($('#wreath'), calm)).catch(flat));
  near($('#tulips'), '0px', () => engine().then(f => f.tulipBed($('#tulips'), calm)).catch(flat));
  /* build the garden while the page is idle, so scrolling to it never stutters */
  let sown = false;
  const sow = () => {
    if (sown) return; sown = true;
    engine().then(f => {
      meadow = f.garden($('#meadow'), calm);
      near($('.plant'), '0px', () => meadow.wake());
    }).catch(flat);
  };
  near(garden, '900px', sow);
  addEventListener('load', () => setTimeout(() => (window.requestIdleCallback || setTimeout)(sow), 5000));

  /* ---------- reveal on scroll ---------- */
  const seen = new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting) { e.target.classList.add('in'); seen.unobserve(e.target); }
  }), { rootMargin: '0px 0px -12% 0px' });
  $$('[data-r],[data-open],[data-split]').forEach(el => seen.observe(el));
  $$('.facts [data-r]').forEach((el, i) => { el.style.transitionDelay = `${i * 90}ms`; });

  const links = $$('.nav a');
  const spy = new IntersectionObserver(es => es.forEach(e => {
    const a = links.find(l => l.hash === `#${e.target.id}`);
    a.classList.toggle('on', e.isIntersecting);
    if (e.isIntersecting) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
  }), { rootMargin: '-50% 0px -50% 0px' });
  links.forEach(a => spy.observe($(a.hash)));

  /* ---------- scroll-linked motion ---------- */
  const box = $('.path-box'), vine = $('.vine'), ghost = $('.ghost'), live = $('.live'), sunball = $('.sunball');
  const pars = $$('[data-par]');
  let vineLen = 0;
  const layoutVine = () => {
    const end = $('.path li:last-child').offsetTop + 40;
    let d = 'M40 0', y = 0, s = 1;
    while (y < end) { const n = Math.min(y + 60, end); d += `Q${40 + 16 * s} ${(y + n) / 2} 40 ${n}`; y = n; s = -s; }
    ghost.setAttribute('d', d); live.setAttribute('d', d);
    vineLen = live.getTotalLength();
    live.style.strokeDasharray = vineLen;
  };
  let pos = scrollY, raf = 0;
  const paint = () => {
    const vh = innerHeight, lag = scrollY - pos;
    for (const im of pars) {
      const r = im.parentElement.getBoundingClientRect();
      if (r.bottom < -200 || r.top > vh + 200) continue;
      const p = clamp((vh - r.top - lag) / (vh + r.height));
      im.style.transform = `translate3d(0,${(-p * 10.7).toFixed(2)}%,0)`;
    }
    const v = box.getBoundingClientRect();
    live.style.strokeDashoffset = vineLen * (1 - clamp((vh * .72 - v.top - lag) / v.height));
    const g = garden.getBoundingClientRect();
    if (g.top < vh && g.bottom > 0) sunball.style.transform = `translate3d(0,${((g.top + lag) / vh * 130).toFixed(1)}px,0)`;
    if (travel && pos > gallery.offsetTop - vh && pos < gallery.offsetTop + travel * PACE + vh) {
      track.style.transform = `translate3d(${-clamp((pos - gallery.offsetTop) / PACE, 0, travel).toFixed(1)}px,0,0)`; turn();
    }
  };
  const step = () => {
    pos += (scrollY - pos) * .14;
    const done = Math.abs(scrollY - pos) < .4;
    if (done) pos = scrollY;
    paint();
    raf = done ? 0 : requestAnimationFrame(step);
  };
  const kick = () => { if (!raf) raf = requestAnimationFrame(step); };
  const layout = () => { layoutGallery(); layoutVine(); pos = scrollY; calm ? (live.style.strokeDashoffset = 0) : paint(); };
  layout();
  if (!calm) addEventListener('scroll', kick, { passive: true });
  let lastW = innerWidth, lastH = innerHeight, rt;
  addEventListener('resize', () => {
    /* phones resize when the address bar hides: ignore those */
    if (innerWidth === lastW && innerWidth <= 820 && Math.abs(innerHeight - lastH) < 160) return;
    lastW = innerWidth; lastH = innerHeight;
    clearTimeout(rt); rt = setTimeout(layout, 120);
  });
  document.fonts?.ready.then(layout);
  addEventListener('load', layout);

  /* ---------- falling petals ---------- */
  const colours = ['#f786ad', '#ffb3cb', '#e8558b', '#ffc93d', '#fff5f9'];
  const fit = c => {
    const d = Math.min(devicePixelRatio || 1, 2), w = c.clientWidth, h = c.clientHeight;
    c.width = w * d; c.height = h * d;
    const x = c.getContext('2d'); x.setTransform(d, 0, 0, d, 0, 0);
    return { x, w, h };
  };
  const drawPetal = (x, p) => {
    x.save(); x.translate(p.x, p.y); x.rotate(p.a); x.scale(1, .45 + .55 * Math.abs(Math.cos(p.f)));
    const g = x.createLinearGradient(0, p.s, 0, -p.s); g.addColorStop(0, p.c); g.addColorStop(1, '#fff0f5');
    x.fillStyle = g; x.beginPath(); x.moveTo(0, p.s);
    x.bezierCurveTo(-p.s, p.s * .2, -p.s * .7, -p.s, 0, -p.s * .8);
    x.bezierCurveTo(p.s * .7, -p.s, p.s, p.s * .2, 0, p.s); x.fill(); x.restore();
  };
  if (!calm) {
    const c = $('.petals'); let s = fit(c), on = false, id = 0, last = 0;
    const make = top => ({ x: Math.random() * s.w, y: top ? -20 : Math.random() * s.h, s: 6 + Math.random() * 9, a: Math.random() * 6, f: Math.random() * 6, v: 26 + Math.random() * 34, d: 10 + Math.random() * 22, r: Math.random() - .5, c: colours[Math.random() * colours.length | 0] });
    let ps = Array.from({ length: innerWidth < 700 ? 14 : 28 }, () => make());
    const loop = t => {
      const k = Math.min(.05, (t - last) / 1000 || 0); last = t;
      s.x.clearRect(0, 0, s.w, s.h);
      ps = ps.map(p => {
        p.y += p.v * k; p.x += Math.sin(p.f) * p.d * k + 8 * k; p.a += p.r * k; p.f += 1.5 * k;
        drawPetal(s.x, p); return p.y > s.h + 20 ? make(true) : p;
      });
      id = on ? requestAnimationFrame(loop) : 0;
    };
    new IntersectionObserver(([e]) => { on = e.isIntersecting; if (on && !id) { last = 0; id = requestAnimationFrame(loop); } }).observe(c);
    new ResizeObserver(() => { s = fit(c); }).observe(c);
  }

  /* ---------- birthday, all dates in Bangladesh time (UTC+6) ---------- */
  const H6 = 216e5, DAY = 864e5;
  const uiu = Date.UTC(2024, 4, 25) - H6;
  const title = $('#bday-title'); let isDay = false;
  const tick = () => {
    const now = Date.now(), local = new Date(now + H6), y = local.getUTCFullYear();
    $('#uiu-days').textContent = `${Math.floor((now - uiu) / DAY).toLocaleString('en')} days`;
    const today = local.getUTCMonth() === 4 && local.getUTCDate() === 7;
    if (today !== isDay) {
      isDay = today; $('#count').hidden = today;
      title.textContent = today ? 'Happy birthday, Smita!' : 'Counting down to 7 May'; split(title);
      $('#count').style.display = today ? 'none' : '';
      title.style.marginBottom = today ? '32px' : '';
    }
    let t = Date.UTC(y, 4, 7) - H6; if (t < now) t = Date.UTC(y + 1, 4, 7) - H6;
    const s = Math.floor((t - now) / 1000);
    $('#cd-d').textContent = Math.floor(s / 86400);
    $('#cd-h').textContent = Math.floor(s / 3600) % 24;
    $('#cd-m').textContent = Math.floor(s / 60) % 60;
    $('#cd-s').textContent = s % 60;
  };
  tick(); setInterval(tick, 1000);

  const cake = $('.cake'), btn = $('#candle');
  const burst = () => {
    if (calm) return;
    const s = fit($('.burst')), t0 = performance.now(); let last = t0;
    const ps = Array.from({ length: 70 }, () => {
      const a = -Math.PI / 2 + (Math.random() - .5) * 2.6, v = 180 + Math.random() * 380;
      return { x: s.w / 2, y: s.h * .3, vx: Math.cos(a) * v, vy: Math.sin(a) * v, s: 7 + Math.random() * 9, a: Math.random() * 6, f: Math.random() * 6, c: colours[Math.random() * 3 | 0] };
    });
    const loop = t => {
      const k = Math.min(.04, (t - last) / 1000); last = t;
      s.x.clearRect(0, 0, s.w, s.h);
      s.x.globalAlpha = clamp((3200 - (t - t0)) / 900);
      ps.forEach(p => { p.vy += 420 * k; p.vx *= 1 - 1.2 * k; p.vy *= 1 - 1.4 * k; p.x += p.vx * k; p.y += p.vy * k; p.a += 2 * k; p.f += 4 * k; drawPetal(s.x, p); });
      if (t - t0 < 3200) requestAnimationFrame(loop); else s.x.clearRect(0, 0, s.w, s.h);
    };
    requestAnimationFrame(loop);
  };
  btn.onclick = () => {
    const out = cake.classList.toggle('out');
    btn.textContent = out ? 'Light it again' : 'Blow out the candle';
    if (out) burst();
  };
})();
