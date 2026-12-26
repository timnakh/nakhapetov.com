export {};

/**
 * Interactions for the dark home page (personal hub).
 * The page reads fine without this script; everything here is decoration and toggles.
 */

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

type PostHogLike = { capture: (event: string, props?: Record<string, unknown>) => void };
const capture = (event: string, props: Record<string, unknown> = {}) =>
  (window as unknown as { posthog?: PostHogLike }).posthog?.capture(event, { site: 'hub', ...props });

/* ---------- cursor glow + orbit tilt ---------- */
const hub = document.getElementById('hub');
const glow = document.getElementById('glow');
const stage = document.getElementById('stage');
let raf = 0;
let last: MouseEvent | null = null;
hub?.addEventListener('mousemove', (e) => {
  last = e;
  if (raf) return;
  raf = requestAnimationFrame(() => {
    raf = 0;
    if (!last || !hub) return;
    const r = hub.getBoundingClientRect();
    if (glow) {
      glow.style.left = `${Math.round(last.clientX - r.left)}px`;
      glow.style.top = `${Math.round(last.clientY - r.top)}px`;
    }
    if (stage && !reduced) {
      const tx = last.clientX / window.innerWidth - 0.5;
      const ty = last.clientY / window.innerHeight - 0.5;
      stage.style.setProperty('--rx', `${Math.round(-14 - ty * 10)}deg`);
      stage.style.setProperty('--ry', `${Math.round(tx * 18)}deg`);
    }
  });
});

/* ---------- name: flashlight + scramble ---------- */
const nameBlock = document.getElementById('nameblock');
const n1 = Array.from(document.querySelectorAll<HTMLElement>('[data-n1]'));
const n2 = Array.from(document.querySelectorAll<HTMLElement>('[data-n2]'));
const GLYPHS = 'ABCDEFGHJKLMNPRSTVWXYZ#%&@*+?<>/0123456789';
let scrambling = false;

function scramble() {
  if (scrambling || reduced) return;
  scrambling = true;
  const A = 'TIM';
  const B = 'NAKHAPETOV';
  let f = 0;
  const mk = (s: string, off: number) =>
    s
      .split('')
      .map((ch, i) => (f - off > i * 2 + 3 ? ch : GLYPHS[Math.floor(Math.random() * GLYPHS.length)]))
      .join('');
  const id = window.setInterval(() => {
    f++;
    if (f > 30) {
      window.clearInterval(id);
      n1.forEach((el) => (el.textContent = A));
      n2.forEach((el) => (el.textContent = B));
      scrambling = false;
      fitName();
      return;
    }
    const a = mk(A, 0);
    const b = mk(B, 4);
    n1.forEach((el) => (el.textContent = a));
    n2.forEach((el) => (el.textContent = b));
  }, 45);
}

/** Fit the giant name to the container width exactly (font metrics vary by load). */
function fitName() {
  if (!nameBlock) return;
  const layers = Array.from(nameBlock.querySelectorAll<HTMLElement>('[data-fit]'));
  const probe = nameBlock.querySelector<HTMLElement>('[data-n2]');
  if (!layers.length || !probe) return;
  layers.forEach((l) => (l.style.fontSize = ''));
  const avail = nameBlock.clientWidth;
  const range = document.createRange();
  range.selectNodeContents(probe);
  const w = range.getBoundingClientRect().width;
  const cur = parseFloat(getComputedStyle(layers[0]).fontSize);
  if (!w || !cur) return;
  const next = Math.min(220, Math.floor((cur * avail * 0.995) / w));
  layers.forEach((l) => (l.style.fontSize = `${next}px`));
}

if (nameBlock) {
  document.fonts?.ready.then(fitName);
  window.addEventListener('resize', fitName);
  fitName();
  nameBlock.addEventListener('mousemove', (e) => {
    const r = nameBlock.getBoundingClientRect();
    nameBlock.style.setProperty('--mx', `${Math.round(e.clientX - r.left)}px`);
    nameBlock.style.setProperty('--my', `${Math.round(e.clientY - r.top)}px`);
  });
  nameBlock.addEventListener('mouseenter', scramble);
  scramble();
}

/* ---------- classes (facets + orbit cards) ---------- */
const facetButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-facet]'));
const cards = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-card]'));
const classed = Array.from(document.querySelectorAll<HTMLElement>('[data-class]'));
const facetLine = document.getElementById('facetline');
let current = 'all';

function setFacet(id: string) {
  current = id;
  facetButtons.forEach((b) => {
    const on = b.dataset.facet === id;
    b.classList.toggle('on', on);
    b.setAttribute('aria-pressed', on ? 'true' : 'false');
    if (on && facetLine) facetLine.textContent = b.dataset.line ?? '';
  });
  cards.forEach((c) => c.classList.toggle('on', c.dataset.card === id));
  capture('hub_class_pick', { class: id });
}

const sectionFor: Record<string, string> = { deal: 'deals', build: 'builds', story: 'stories', craft: 'crafts' };
function jumpTo(id: string) {
  const el = document.getElementById(sectionFor[id] ?? '');
  if (!el) return;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  // short pause so the highlight on the orbit is visible before the page moves
  setTimeout(() => el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' }), reduce ? 0 : 350);
}

facetButtons.forEach((b) =>
  b.addEventListener('click', () => {
    const id = b.dataset.facet ?? 'all';
    setFacet(id);
    if (id !== 'all') jumpTo(id);
  }),
);
cards.forEach((c) =>
  c.addEventListener('click', () => {
    const next = current === c.dataset.card ? 'all' : c.dataset.card ?? 'all';
    setFacet(next);
    if (next !== 'all') jumpTo(next);
  }),
);

/* ---------- stats: count-up when visible, flip on tap ---------- */
const counters = Array.from(document.querySelectorAll<HTMLElement>('[data-count]'));
const rings = Array.from(document.querySelectorAll<SVGCircleElement>('[data-ring]'));

function runCount() {
  const t0 = performance.now();
  const tick = (now: number) => {
    const k = reduced ? 1 : Math.min(1, (now - t0) / 1800);
    const e = 1 - Math.pow(1 - k, 3);
    counters.forEach((el) => {
      const to = Number(el.dataset.count ?? 0);
      const dec = Number(el.dataset.dec ?? 0);
      el.textContent = (to * e).toFixed(dec) + (el.dataset.suf ?? '');
    });
    rings.forEach((c) => c.setAttribute('stroke-dashoffset', String(Math.round(314 * (1 - e * Number(c.dataset.ring ?? 1))))));
    if (k < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

const statsGrid = counters[0]?.closest('section');
if (statsGrid && 'IntersectionObserver' in window) {
  const io = new IntersectionObserver(
    (entries) => {
      if (entries.some((en) => en.isIntersecting)) {
        io.disconnect();
        runCount();
      }
    },
    { threshold: 0.3 },
  );
  io.observe(statsGrid);
} else {
  runCount();
}

document.querySelectorAll<HTMLButtonElement>('[data-flip]').forEach((b) =>
  b.addEventListener('click', () => b.classList.toggle('flipped')),
);

/* ---------- copy email ---------- */
const copyBtn = document.getElementById('copyemail');
copyBtn?.addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText('hello@nakhapetov.com');
  } catch {
    /* clipboard may be blocked; the mailto link still works */
  }
  copyBtn.textContent = 'copied ✓';
  capture('hub_copy_email');
  window.setTimeout(() => (copyBtn.textContent = 'copy email'), 1800);
});

/* ---------- outbound clicks ---------- */
document.querySelectorAll<HTMLAnchorElement>('#hub a[href]').forEach((a) =>
  a.addEventListener('click', () => {
    const href = a.getAttribute('href') ?? '';
    if (href.startsWith('#')) return;
    capture('hub_link_click', { href });
  }),
);

/* ---------- LoFi Lich player: poster first, YouTube iframe on demand ---------- */
const player = document.querySelector<HTMLElement>('[data-player]');
const tracks = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-play]'));

function mountVideo(id: string, autoplay: boolean) {
  if (!player) return;
  player.dataset.current = id;
  const frame = document.createElement('iframe');
  frame.src = `https://www.youtube-nocookie.com/embed/${id}?rel=0&modestbranding=1${autoplay ? '&autoplay=1' : ''}`;
  frame.title = 'LoFi Lich on YouTube';
  frame.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
  frame.allowFullscreen = true;
  frame.referrerPolicy = 'strict-origin-when-cross-origin';
  player.replaceChildren(frame);
}

player?.querySelector('[data-poster]')?.addEventListener('click', () => {
  mountVideo(player.dataset.current ?? '', true);
  capture('hub_lich_play', { video: player.dataset.current });
});

tracks.forEach((t) =>
  t.addEventListener('click', () => {
    if (!player) return;
    const id = t.dataset.play ?? '';
    tracks.forEach((x) => x.classList.toggle('on', x === t));
    const poster = player.querySelector<HTMLElement>('[data-poster]');
    if (poster) {
      player.dataset.current = id;
      const img = poster.querySelector<HTMLImageElement>('[data-thumb]');
      if (img) img.src = `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
      const now = poster.querySelector('[data-nowtitle]');
      if (now) now.textContent = t.dataset.title ?? '';
      poster.setAttribute('aria-label', `Play ${t.dataset.title ?? ''}`);
    } else {
      mountVideo(id, true);
    }
    capture('hub_lich_pick', { video: id });
  }),
);

/* ---------- starfield behind the hero (parallax with the mouse) ---------- */
const canvas = document.getElementById('stars') as HTMLCanvasElement | null;
if (canvas && !reduced) {
  const ctx = canvas.getContext('2d');
  type Star = { x: number; y: number; z: number; r: number; tw: number; c: string };
  let stars: Star[] = [];
  let w = 0;
  let h = 0;
  let mx = 0;
  let my = 0;
  let visible = true;
  const colors = ['#EDEAF5', '#C4B5FD', '#5EEAD4', '#F0ABFC'];
  const resize = () => {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    w = canvas.clientWidth;
    h = canvas.clientHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx?.setTransform(dpr, 0, 0, dpr, 0, 0);
    const n = Math.round((w * h) / 9000);
    stars = Array.from({ length: n }, () => ({
      x: Math.random() * w,
      y: Math.random() * h,
      z: 0.2 + Math.random() * 0.8,
      r: Math.random() < 0.08 ? 1.6 : 0.4 + Math.random() * 0.8,
      tw: Math.random() * Math.PI * 2,
      c: colors[Math.random() < 0.8 ? 0 : 1 + Math.floor(Math.random() * 3)],
    }));
  };
  resize();
  window.addEventListener('resize', resize);
  window.addEventListener('mousemove', (e) => {
    mx = e.clientX / window.innerWidth - 0.5;
    my = e.clientY / window.innerHeight - 0.5;
  });
  new IntersectionObserver((en) => (visible = en[0]?.isIntersecting ?? true)).observe(canvas);
  let t = 0;
  const draw = () => {
    requestAnimationFrame(draw);
    if (!visible || !ctx) return;
    t += 0.016;
    ctx.clearRect(0, 0, w, h);
    for (const s of stars) {
      const px = s.x - mx * 40 * s.z;
      const py = s.y - my * 30 * s.z - ((t * 6 * s.z) % h);
      const y = py < 0 ? py + h : py;
      const a = 0.35 + 0.65 * Math.abs(Math.sin(t * (0.6 + s.z) + s.tw));
      ctx.globalAlpha = a * (0.4 + s.z * 0.6) * Math.max(0, 1 - y / h);
      ctx.fillStyle = s.c;
      ctx.beginPath();
      ctx.arc(px, y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
  };
  draw();
}

/* ---------- reveal on scroll ---------- */
if (!reduced && 'IntersectionObserver' in window) {
  const sel =
    '#deals h2, #deals > div > div > p, .proof-item, .trail-step, #builds h2, #builds .lift, #stories h2, #stories > div > div > p, .book, .lich, .flip, #contact h2, .social';
  const els = Array.from(document.querySelectorAll<HTMLElement>(sel));
  const io = new IntersectionObserver(
    (entries) => {
      entries.forEach((en) => {
        if (!en.isIntersecting) return;
        const el = en.target as HTMLElement;
        io.unobserve(el);
        el.classList.add('in');
        const done = () => {
          el.classList.remove('rv', 'in');
          el.style.transitionDelay = '';
        };
        el.addEventListener('transitionend', done, { once: true });
        window.setTimeout(done, 2000);
      });
    },
    { threshold: 0.15, rootMargin: '0px 0px -40px 0px' },
  );
  els.forEach((el) => {
    if (el.getBoundingClientRect().top < window.innerHeight) return;
    const sibs = el.parentElement ? Array.from(el.parentElement.children).indexOf(el) : 0;
    el.style.transitionDelay = `${Math.min(sibs, 6) * 70}ms`;
    el.classList.add('rv');
    io.observe(el);
  });
}

/* ---------- magnetic buttons ---------- */
if (!reduced && window.matchMedia('(hover: hover)').matches) {
  document
    .querySelectorAll<HTMLElement>('.lich-yt, header nav a:last-child, a[href^="/read"], a[href^="mailto:"], #copyemail, .lich-play')
    .forEach((el) => {
      el.classList.add('magnet');
      el.addEventListener('mousemove', (e) => {
        const r = el.getBoundingClientRect();
        const dx = e.clientX - (r.left + r.width / 2);
        const dy = e.clientY - (r.top + r.height / 2);
        el.style.translate = `${dx * 0.22}px ${dy * 0.3}px`;
      });
      el.addEventListener('mouseleave', () => (el.style.translate = ''));
    });
}


/* ---------- crafter showcase ---------- */
const cs = document.querySelector<HTMLElement>('[data-cs]');
if (cs) {
  const stage = cs.querySelector<HTMLAnchorElement>('.cs-stage')!;
  const img = cs.querySelector<HTMLImageElement>('[data-cs-img]')!;
  const no = cs.querySelector<HTMLElement>('[data-cs-no]')!;
  const title = cs.querySelector<HTMLElement>('[data-cs-title]')!;
  const ths = Array.from(cs.querySelectorAll<HTMLButtonElement>('[data-cs-i]'));
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let i = 0, t0 = performance.now(), paused = false, raf = 0, visible = false;
  const DUR = 4200;
  const show = (k: number, user = false) => {
    i = (k + ths.length) % ths.length;
    const b = ths[i];
    ths.forEach((x, j) => { x.classList.toggle('on', j === i); x.setAttribute('aria-selected', String(j === i)); x.style.setProperty('--p', '0%'); });
    img.style.opacity = '0';
    const src = `/img/crochet/${b.dataset.id}.webp`;
    const pre = new Image(); pre.src = src;
    pre.onload = () => { img.src = src; img.alt = b.dataset.title ?? ''; img.style.opacity = '1'; };
    no.textContent = `${String(i + 1).padStart(2, '0')} / ${String(ths.length).padStart(2, '0')}`;
    title.textContent = b.dataset.title ?? '';
    t0 = performance.now();
    if (user) paused = true;
    if (user && matchMedia('(max-width: 760px)').matches) b.scrollIntoView({ inline: 'nearest', block: 'nearest', behavior: 'smooth' });
  };
  ths.forEach((b, k) => b.addEventListener('click', () => show(k, true)));
  const tick = (now: number) => {
    if (!paused && visible && !reduce) {
      const p = Math.min(1, (now - t0) / DUR);
      ths[i].style.setProperty('--p', `${p * 100}%`);
      if (p >= 1) show(i + 1);
    } else t0 = now - (parseFloat(ths[i].style.getPropertyValue('--p')) || 0) / 100 * DUR;
    raf = requestAnimationFrame(tick);
  };
  new IntersectionObserver((es) => { visible = es[0].isIntersecting; }, { threshold: 0.3 }).observe(cs);
  raf = requestAnimationFrame(tick);
  if (matchMedia('(pointer: fine)').matches && !reduce) {
    stage.addEventListener('pointermove', (e) => {
      const r = stage.getBoundingClientRect(); const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
      stage.style.transform = `perspective(1000px) rotateY(${(x - .5) * 10}deg) rotateX(${(.5 - y) * 8}deg)`;
      stage.style.setProperty('--gx', `${x * 100}%`); stage.style.setProperty('--gy', `${y * 100}%`);
      paused = true;
    });
    stage.addEventListener('pointerleave', () => { stage.style.transform = ''; paused = false; });
  }
  let sx = 0;
  stage.addEventListener('touchstart', (e) => { sx = e.touches[0].clientX; }, { passive: true });
  stage.addEventListener('touchend', (e) => { const dx = e.changedTouches[0].clientX - sx; if (Math.abs(dx) > 40) { e.preventDefault(); show(i + (dx < 0 ? 1 : -1), true); } });
}
