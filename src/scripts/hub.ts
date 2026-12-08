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
  classed.forEach((s) => s.classList.toggle('dim', id !== 'all' && s.dataset.class !== id));
  capture('hub_class_pick', { class: id });
}

facetButtons.forEach((b) => b.addEventListener('click', () => setFacet(b.dataset.facet ?? 'all')));
cards.forEach((c) =>
  c.addEventListener('click', () => setFacet(current === c.dataset.card ? 'all' : c.dataset.card ?? 'all')),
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
