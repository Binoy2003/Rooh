(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const times = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('');

  /* ---------- drawn flowers ---------- */
  const petal = (w, l) => `M0 0C${-w} ${-l * .3} ${-w * .9} ${-l * .82} 0 ${-l}C${w * .9} ${-l * .82} ${w} ${-l * .3} 0 0Z`;
  const seeds = times(70, i => {
    const a = i * 2.39996, r = 3.6 * Math.sqrt(i);
    return `<circle cx="${(Math.cos(a) * r).toFixed(1)}" cy="${(Math.sin(a) * r).toFixed(1)}" r="1.5"/>`;
  });
  const freckles = '<g fill="#b01450"><circle cx="-5" cy="-34" r="1.500"/><circle cx="6" cy="-40" r="1.500"/><circle cx="-7" cy="-47" r="1.300"/><circle cx="5" cy="-54" r="1.300"/><circle cx="8" cy="-30" r="1.300"/></g>';
  const lilyPetal = (a, w, l) => `<g transform="rotate(${a})"><path d="${petal(w, l)}" fill="url(#g-lily)" stroke="#fff" stroke-width="1.500"/><path d="M0 -14L0 ${-l * .86}" stroke="#d63a75" stroke-width="2" stroke-linecap="round" opacity=".7"/>${freckles}</g>`;
  $('#defs').innerHTML = `<defs>
    <linearGradient id="g-sun" x1="0" y1="1" x2="0" y2="0"><stop offset=".3" stop-color="#f08a12"/><stop offset=".75" stop-color="#ffc22e"/></linearGradient>
    <linearGradient id="g-lily" x1="0" y1="1" x2="0" y2="0"><stop offset=".08" stop-color="#e2447f"/><stop offset=".6" stop-color="#ff9fc0"/><stop offset="1" stop-color="#ffe1ec"/></linearGradient>
    <linearGradient id="g-a" x1="0" y1="1" x2="0" y2="0"><stop offset=".45" stop-color="#d92d6d"/><stop offset="1" stop-color="#f786ad"/></linearGradient>
    <linearGradient id="g-b" x1="0" y1="1" x2="0" y2="0"><stop offset=".5" stop-color="#f57aa5"/><stop offset="1" stop-color="#ffd0e0"/></linearGradient>
    <symbol id="sunflower" viewBox="0 0 200 200"><g transform="translate(100 100)">
      ${times(17, i => `<path d="${petal(17, 97)}" fill="#ec8f14" transform="rotate(${i * 21.18 + 10})"/>`)}
      ${times(17, i => `<path d="${petal(16, 90)}" fill="url(#g-sun)" transform="rotate(${i * 21.18})"/>`)}
      <circle r="38" fill="#4a1c12"/><circle r="31" fill="#6d2d17"/><g fill="#d98324">${seeds}</g></g></symbol>
    <symbol id="lily" viewBox="0 0 200 200"><g transform="translate(100 100)">
      ${[30, 150, 270].map(a => lilyPetal(a, 34, 92)).join('')}${[90, 210, 330].map(a => lilyPetal(a, 42, 97)).join('')}
      <circle r="9" fill="#c3d77a"/>
      ${times(6, i => `<g transform="rotate(${i * 60 + 12})"><path d="M0 0Q7 -20 2 -38" fill="none" stroke="#f3f0b4" stroke-width="2.500"/><ellipse cx="2" cy="-40" rx="6" ry="2.800" fill="#c4501b"/></g>`)}
      </g></symbol></defs>`;

  const ring = (n, w, l, fill, off, start, rib) => times(n, i => `<g transform="translate(300 300) rotate(${i * 360 / n + off})"><g class="pt" style="--i:${start + i}"><path d="${petal(w, l)}" fill="${fill}"/>${rib ? `<path d="M0 -170L0 ${-l * .88}" stroke="${rib}" stroke-width="2.500" stroke-linecap="round"/>` : ''}</g></g>`);
  const [back, front] = $$('.ring');
  back.innerHTML = ring(14, 64, 296, 'url(#g-a)', 0, 0, '#c9215f');
  front.innerHTML = ring(14, 54, 256, 'url(#g-b)', 12.8, 8, '#f0719d') + ring(24, 26, 207, 'url(#g-sun)', 0, 14);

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
    ['portrait', 'Evening lights'], ['river-sunset', 'Sunset on the river'], ['lotus-park', 'Lotus buds in the park'],
    ['coffee', 'Coffee for two'], ['flower-market', 'At the flower stall'], ['campus', 'A sunny day on the field'],
    ['evening-walk', 'An evening walk'], ['garden-dusk', 'Garden at dusk'], ['city-dinner', 'Dinner above the city']
  ];
  const track = $('#track'), gallery = $('#gallery');
  track.innerHTML = photos.map(([f, c], i) => `<button class="shot" type="button" data-i="${i}"><span><img src="images/${f}-440.webp" srcset="images/${f}-440.webp 440w, images/${f}.webp 738w" sizes="(max-width:820px) 74vw, 400px" width="440" height="584" loading="lazy" decoding="async" alt="Smita: ${c.toLowerCase()}"></span><em>${c}</em></button>`).join('');

  let travel = 0;
  const layoutGallery = () => {
    const pin = innerWidth > 820 && innerHeight > 600 && !calm;
    gallery.classList.toggle('pinned', pin);
    track.style.transform = '';
    travel = pin ? Math.max(0, track.scrollWidth - document.documentElement.clientWidth) : 0;
    gallery.style.height = pin ? `${travel + innerHeight}px` : '';
  };
  track.addEventListener('focusin', e => {
    if (!travel || !e.target.matches(':focus-visible')) return;
    const x = e.target.offsetLeft - innerWidth / 2 + e.target.offsetWidth / 2;
    scrollTo({ top: gallery.offsetTop + clamp(x, 0, travel), behavior: 'instant' });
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

  /* ---------- garden ---------- */
  const garden = $('#garden'), bed = $('.bed'), max = 34;
  const plant = (kind, x, h, delay = 0) => {
    const w = clamp(h * .42, 70, 150), lean = Math.random() * 16 - 8, el = document.createElement('div');
    el.className = 'fl';
    el.style.cssText = `left:${x}%;width:${w}px;height:${h}px;margin-left:${-w / 2}px;z-index:${Math.round(900 - h)};--d:${delay}s;--t:${(4 + Math.random() * 3).toFixed(1)}s`;
    const y = w / 2, m = (h + y) / 2;
    el.innerHTML = `<div><svg class="stem" viewBox="0 0 ${w} ${h}"><path d="M${w / 2} ${h}Q${w / 2 + lean} ${m} ${w / 2} ${y}" fill="none" stroke="#3f7233" stroke-width="6" stroke-linecap="round"/><path d="M${w / 2} ${h * .82}q${w * .1} ${-w * .32} ${w * .46} ${-w * .3}q${-w * .08} ${w * .34} ${-w * .46} ${w * .3}Z" fill="#4d8540"/><path d="M${w / 2} ${h * .7}q${-w * .1} ${-w * .3} ${-w * .44} ${-w * .26}q${w * .08} ${w * .32} ${w * .44} ${w * .26}Z" fill="#68a052"/></svg><svg class="head"><use href="#${kind}"/></svg></div>`;
    bed.append(el);
    if (bed.children.length > max) bed.firstElementChild.remove();
    return el;
  };
  const small = innerWidth < 700;
  const first = (small ? [6, 24, 42, 60, 78, 95] : [4, 12, 21, 30, 39, 49, 58, 67, 76, 86, 95])
    .map((x, i) => plant(i % 2 ? 'lily' : 'sunflower', x, garden.clientHeight * [.52, .36, .6, .42, .5][i % 5] * (small ? .82 : 1), i * .09));
  let next = 0;
  const grow = (kind, x, h) => { const el = plant(kind, x, h); void el.offsetWidth; el.classList.add('up'); };
  garden.addEventListener('click', e => {
    if (e.target.closest('button')) return;
    const r = garden.getBoundingClientRect(), b = bed.getBoundingClientRect();
    grow(next++ % 2 ? 'lily' : 'sunflower', clamp((e.clientX - r.left) / r.width * 100, 3, 97), clamp(b.bottom - e.clientY + 40, 130, r.height * .72));
  });
  const random = kind => grow(kind, 5 + Math.random() * 90, garden.clientHeight * (.3 + Math.random() * .3));
  $('#plant-sun').onclick = () => random('sunflower');
  $('#plant-lily').onclick = () => random('lily');

  /* ---------- reveal on scroll ---------- */
  const seen = new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting) { e.target.classList.add('in'); seen.unobserve(e.target); }
  }), { rootMargin: '0px 0px -12% 0px' });
  $$('[data-r],[data-open],[data-split]').forEach(el => seen.observe(el));
  $$('.facts [data-r]').forEach((el, i) => { el.style.transitionDelay = `${i * 90}ms`; });
  new IntersectionObserver(([e]) => {
    garden.classList.toggle('live', e.isIntersecting);
    if (e.isIntersecting) first.forEach(f => f.classList.add('up'));
  }, { threshold: .2 }).observe(garden);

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
    if (pos < vh * 1.3) {
      back.style.transform = `rotate(${pos * .06}deg)`;
      front.style.transform = `rotate(${-pos * .09}deg)`;
    }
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
    if (travel) track.style.transform = `translate3d(${-clamp(pos - gallery.offsetTop, 0, travel).toFixed(1)}px,0,0)`;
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
    x.fillStyle = p.c; x.beginPath(); x.moveTo(0, p.s);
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
