export {};

/**
 * Reading room: shelf → chapter view. Book text lives in /books/<id>.json.
 * URL hash keeps the place: #one-world/3 (chapter index, 0-based). Settings and last place go to localStorage.
 */

type Block = { h: boolean; x: string };
type Chapter = { kicker: string; title: string; note?: string; blocks: Block[] };
type Book = { id: string; title: string; subtitle: string; chapters: Chapter[] };
type Meta = { id: string; title: string; pdf: string; file: string };

const root = document.getElementById('reader') as HTMLElement;
const shelf = document.getElementById('shelf') as HTMLElement;
const reading = document.getElementById('reading') as HTMLElement;
const loading = document.getElementById('loading') as HTMLElement;
const metas: Meta[] = JSON.parse(document.getElementById('books-meta')?.textContent ?? '[]');

const $ = <T extends Element = HTMLElement>(sel: string) => root.querySelector(sel) as T;
const prog = $('[data-prog]');
const shelfBtn = $<HTMLButtonElement>('[data-shelf]');
const bookTitle = $('[data-booktitle]');
const themeBtn = $<HTMLButtonElement>('[data-theme]');
const rail = $('[data-rail]');
const kicker = $('[data-kicker]');
const chTitle = $('[data-chtitle]');
const note = $('[data-note]');
const text = $('[data-text]');
const prevSlot = $('[data-prevslot]');
const nextSlot = $('[data-nextslot]');
const railWrap = $('[data-railwrap]');
const bmBtn = $<HTMLButtonElement>('[data-bm]');
const goBmBtn = $<HTMLButtonElement>('[data-gobm]');
let currentBook: Book | null = null;
let currentCh = 0;

type Mark = { ch: number; p: number };
type Saved = {
  book?: string;
  ch?: number;
  size?: number;
  theme?: 'night' | 'paper';
  places?: Record<string, number>;
  bookmarks?: Record<string, Mark>;
};
const KEY = 'tn-reader';
let saved: Saved = {};
try {
  saved = JSON.parse(localStorage.getItem(KEY) ?? '{}') ?? {};
} catch {
  saved = {};
}
const save = () => {
  try {
    localStorage.setItem(KEY, JSON.stringify(saved));
  } catch {
    /* private mode */
  }
};

let size = saved.size ?? 19;
let theme: 'night' | 'paper' = saved.theme ?? 'night';
const cache = new Map<string, Book>();

function applySettings() {
  root.classList.toggle('paper', theme === 'paper');
  root.classList.toggle('night', theme === 'night');
  root.style.setProperty('--size', `${size}px`);
  themeBtn.textContent = theme === 'night' ? '☾ night' : '☀ paper';
}

async function load(id: string): Promise<Book> {
  const hit = cache.get(id);
  if (hit) return hit;
  const res = await fetch(`/books/${id}.json`);
  if (!res.ok) throw new Error(`book ${id}: ${res.status}`);
  const book = (await res.json()) as Book;
  cache.set(id, book);
  return book;
}

const label = (c: Chapter) => (c.kicker ? `${c.kicker} · ` : '') + c.title;
const shortLabel = (c: Chapter) => {
  const k = (c.kicker || '').replace('Fragile Shard ', 'F').replace('Dark Shard ', 'D');
  const t = c.title.replace('Chapter ', '');
  const l = (k ? `${k} · ` : '') + t;
  return l.length > 34 ? `${l.slice(0, 32)}…` : l;
};

function showShelf() {
  currentBook = null;
  railWrap.hidden = true;
  bmBtn.hidden = true;
  goBmBtn.hidden = true;
  reading.hidden = true;
  loading.hidden = true;
  shelf.hidden = false;
  shelfBtn.hidden = true;
  bookTitle.textContent = '';
  root.removeAttribute('data-book');
  prog.style.width = '0';
  root.querySelectorAll<HTMLButtonElement>('[data-cta]').forEach((b) => {
    const place = saved.places?.[b.dataset.cta ?? ''] ?? 0;
    b.textContent = place > 0 ? 'Continue reading' : 'Start reading';
  });
  root.querySelectorAll<HTMLButtonElement>('[data-shelfbm]').forEach((b) => {
    const id = b.dataset.shelfbm ?? '';
    const m = saved.bookmarks?.[id];
    b.hidden = !m;
    if (m) b.textContent = `Bookmark · ${chapterName(id, m.ch)}`;
  });
}

/** Chapter title for a bookmark line, before the book JSON is loaded. */
function chapterName(id: string, ch: number) {
  const book = cache.get(id);
  if (book?.chapters[ch]) return label(book.chapters[ch]);
  return id === 'one-world' ? `chapter ${ch + 1}` : `story ${ch + 1}`;
}

async function openBook(id: string, ch: number, push = true, para?: number) {
  const meta = metas.find((m) => m.id === id);
  if (!meta) return showShelf();
  shelf.hidden = true;
  loading.hidden = false;
  root.dataset.book = id;
  let book: Book;
  try {
    book = await load(id);
  } catch {
    loading.textContent = 'Could not open the book. Try the PDF instead.';
    return;
  }
  const ci = Math.max(0, Math.min(ch, book.chapters.length - 1));
  const c = book.chapters[ci];
  loading.hidden = true;
  reading.hidden = false;
  shelfBtn.hidden = false;
  railWrap.hidden = false;
  bmBtn.hidden = false;
  bookTitle.textContent = meta.title;
  currentBook = book;
  currentCh = ci;

  rail.replaceChildren(
    ...book.chapters.map((chap, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = (i === ci ? 'rr-chip on' : 'rr-chip') + (saved.bookmarks?.[id]?.ch === i ? ' hasbm' : '');
      b.textContent = shortLabel(chap);
      if (i === ci) b.setAttribute('aria-current', 'true');
      b.addEventListener('click', () => openBook(id, i));
      return b;
    }),
  );
  rail.querySelector('.on')?.scrollIntoView({ block: 'nearest', inline: 'center' });

  kicker.textContent = c.kicker ?? '';
  chTitle.textContent = c.title;
  note.textContent = c.note ?? '';

  const frag = document.createDocumentFragment();
  let fresh = true;
  for (const b of c.blocks) {
    if (b.h) {
      const d = document.createElement('div');
      d.className = 'rr-pov';
      d.textContent = b.x;
      frag.appendChild(d);
      fresh = true;
    } else {
      const p = document.createElement('p');
      if (fresh) p.className = 'first';
      p.textContent = b.x;
      frag.appendChild(p);
      fresh = false;
    }
  }
  text.replaceChildren(frag);

  const navBtn = (dir: 'prev' | 'next', target: number) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `rr-navbtn ${dir}`;
    const s = document.createElement('small');
    s.textContent = dir === 'prev' ? '← Previous' : 'Next →';
    const t = document.createElement('span');
    t.textContent = label(book.chapters[target]);
    b.append(s, t);
    b.addEventListener('click', () => openBook(id, target));
    return b;
  };
  prevSlot.replaceChildren(...(ci > 0 ? [navBtn('prev', ci - 1)] : []));
  if (ci < book.chapters.length - 1) {
    nextSlot.replaceChildren(navBtn('next', ci + 1));
  } else {
    const a = document.createElement('a');
    a.className = 'rr-navbtn next';
    a.href = meta.pdf;
    a.download = meta.file;
    const s = document.createElement('small');
    s.textContent = 'The end. Thank you for reading.';
    const t = document.createElement('span');
    t.textContent = 'Keep the PDF ↓';
    a.append(s, t);
    nextSlot.replaceChildren(a);
  }

  saved.book = id;
  saved.places = { ...(saved.places ?? {}), [id]: ci };
  save();
  const hash = `#${id}/${ci}`;
  if (push && location.hash !== hash) history.pushState(null, '', hash);
  if (para !== undefined) {
    const target = text.querySelectorAll('p')[para];
    if (target) requestAnimationFrame(() => target.scrollIntoView({ block: 'start' }));
    else window.scrollTo({ top: 0 });
  } else {
    window.scrollTo({ top: 0 });
  }
  paintBookmark();
  onScroll();
  (window as unknown as { posthog?: { capture: (e: string, p?: Record<string, unknown>) => void } }).posthog?.capture(
    'reader_open_chapter',
    { site: 'hub', book: id, chapter: ci },
  );
}

function route(push = false) {
  const m = location.hash.slice(1).match(/^([a-z-]+)(?:\/(\d+))?$/);
  if (m && metas.some((x) => x.id === m[1])) {
    const ch = m[2] !== undefined ? Number(m[2]) : saved.places?.[m[1]] ?? 0;
    openBook(m[1], ch, push);
  } else {
    showShelf();
  }
}

function onScroll() {
  if (reading.hidden) return;
  paintBookmarkButton();
  const el = document.scrollingElement ?? document.documentElement;
  const max = el.scrollHeight - el.clientHeight;
  prog.style.width = `${max > 0 ? (el.scrollTop / max) * 100 : 0}%`;
}

/* ---------- bookmarks ---------- */
function firstVisiblePara(): number {
  const ps = Array.from(text.querySelectorAll('p'));
  const top = (root.querySelector('.rr-bar') as HTMLElement).getBoundingClientRect().bottom + 8;
  const i = ps.findIndex((p) => p.getBoundingClientRect().bottom > top);
  return Math.max(0, i);
}

function paintBookmark() {
  if (!currentBook) return;
  const id = root.dataset.book ?? '';
  const m = saved.bookmarks?.[id];
  text.querySelectorAll('p.bmark').forEach((p) => p.classList.remove('bmark'));
  if (m && m.ch === currentCh) text.querySelectorAll('p')[m.p]?.classList.add('bmark');
  rail.querySelectorAll<HTMLButtonElement>('.rr-chip').forEach((c, i) => c.classList.toggle('hasbm', m?.ch === i));
  paintBookmarkButton();
}

function paintBookmarkButton() {
  if (!currentBook) return;
  const id = root.dataset.book ?? '';
  const m = saved.bookmarks?.[id];
  const here = !!m && m.ch === currentCh && Math.abs(firstVisiblePara() - m.p) <= 2;
  bmBtn.setAttribute('aria-pressed', here ? 'true' : 'false');
  (bmBtn.querySelector('span') as HTMLElement).textContent = here ? 'Bookmarked' : 'Bookmark';
  const showGo = !!m && !here;
  goBmBtn.hidden = !showGo;
  if (m && showGo) goBmBtn.textContent = `↪ ${m.ch === currentCh ? 'to bookmark' : label(currentBook.chapters[m.ch])}`;
}

bmBtn.addEventListener('click', () => {
  const id = root.dataset.book ?? '';
  if (!id) return;
  const m = saved.bookmarks?.[id];
  const p = firstVisiblePara();
  const bookmarks = { ...(saved.bookmarks ?? {}) };
  if (m && m.ch === currentCh && Math.abs(p - m.p) <= 2) delete bookmarks[id];
  else bookmarks[id] = { ch: currentCh, p };
  saved.bookmarks = bookmarks;
  save();
  paintBookmark();
});

goBmBtn.addEventListener('click', () => {
  const id = root.dataset.book ?? '';
  const m = saved.bookmarks?.[id];
  if (m) openBook(id, m.ch, true, m.p);
});

root.querySelectorAll<HTMLButtonElement>('[data-shelfbm]').forEach((b) =>
  b.addEventListener('click', () => {
    const id = b.dataset.shelfbm ?? '';
    const m = saved.bookmarks?.[id];
    if (m) openBook(id, m.ch, true, m.p);
  }),
);

root.querySelectorAll<HTMLButtonElement>('[data-open]').forEach((b) =>
  b.addEventListener('click', () => {
    const id = b.dataset.open ?? '';
    openBook(id, saved.places?.[id] ?? 0);
  }),
);
shelfBtn.addEventListener('click', () => {
  history.pushState(null, '', '/read');
  showShelf();
  window.scrollTo({ top: 0 });
});
$('[data-smaller]').addEventListener('click', () => {
  size = Math.max(15, size - 1);
  saved.size = size;
  save();
  applySettings();
});
$('[data-bigger]').addEventListener('click', () => {
  size = Math.min(26, size + 1);
  saved.size = size;
  save();
  applySettings();
});
themeBtn.addEventListener('click', () => {
  theme = theme === 'night' ? 'paper' : 'night';
  saved.theme = theme;
  save();
  applySettings();
});
let scrollRaf = 0;
window.addEventListener(
  'scroll',
  () => {
    if (scrollRaf) return;
    scrollRaf = requestAnimationFrame(() => {
      scrollRaf = 0;
      onScroll();
    });
  },
  { passive: true },
);
window.addEventListener('popstate', () => route(false));

applySettings();
route(false);
