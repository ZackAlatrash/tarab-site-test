/* TARAB Arts, design D: "Strings & Stage". Port of designs/option-d/js/app.js.
   One clock (gsap.ticker) drives Lenis, ScrollTrigger, the string fields and the divider strings.
   Without motion (prefers-reduced-motion, ?static=1) everything is visible and still.

   Differences from D: all text is rendered at build time (no language swap; EN/NL are two pages and
   the switch is a pair of links that carry the current #section); concerts, programme and videos come
   from the rendered markup plus #tarab-data; past "Next on stage" rows are pruned on load
   (pruneStaleConcerts); GSAP and Lenis are bundled from npm instead of a CDN. */
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import Lenis from 'lenis';
import { amsterdamDay } from '../lib/concerts';
import { staleConcerts } from '../lib/prune';

type Data = {
  videos: Record<string, { ar: string; title: string; by: string }>;
  ui: { more: string; less: string; all: string; fewer: string; hintTouch: string; tickets: string };
};

const html = document.documentElement;
const q = new URLSearchParams(location.search);
const G = gsap;
G.registerPlugin(ScrollTrigger, SplitText);
const MOTION = html.classList.contains('motion');
const TOUCH = matchMedia('(hover: none), (pointer: coarse)').matches;
const WIDE = matchMedia('(min-width: 768px)').matches; // the string fields live only on tablets and up
const $ = <E extends Element = HTMLElement>(s: string, r: ParentNode = document) => r.querySelector<E>(s);
const $$ = <E extends Element = HTMLElement>(s: string, r: ParentNode = document) => [...r.querySelectorAll<E>(s)];
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const esc = (s: unknown) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

const D: Data = (() => {
  try {
    return JSON.parse($('#tarab-data')?.textContent || '{}');
  } catch {
    return {};
  }
})();
D.videos ||= {};
D.ui ||= { more: '', less: '', all: '', fewer: '', hintTouch: '', tickets: '' };

let lenis: Lenis | null = null;

/* ---------------- upcoming: rendered at build, pruned here if the page is older than today ---------------- */
/**
 * Removes "Next on stage" rows whose date is before `today` (YYYY-MM-DD, Amsterdam; the rule itself is
 * `staleConcerts` in lib/prune.ts). If rows remain, the hero shows the first one that is not cancelled;
 * if none remain, D's no-next state applies (band, nav links, hero date and stub gone; the hero's
 * "Past concerts" link shown). Returns how many concerts are still listed.
 */
export function pruneStaleConcerts(today: string): number {
  const rows = $$('.gig[data-date]').map((el) => ({ el, date: el.dataset.date || '' }));
  const heroRowBefore = rows.find((r) => r.el.dataset.status !== 'cancelled')?.el;
  staleConcerts(rows, today).forEach((r) => r.el.remove());
  const left = $$('.gig[data-date]');
  if (!left.length) {
    html.classList.add('no-next');
    $$('[data-next-only]').forEach((el) => el.remove());
    return 0;
  }
  html.classList.remove('no-next');
  const first = left.find((g) => g.dataset.status !== 'cancelled');
  if (!first) {
    // only cancelled concerts are left: the hero points to the past concerts instead
    $$('.hero__next, [data-hero-stub]').forEach((el) => el.remove());
    $$('[data-no-next]').forEach((el) => el.removeAttribute('data-no-next'));
    return left.length;
  }
  $$('[data-no-next]').forEach((el) => el.remove());
  if (first !== heroRowBefore) {
    const date = $('[data-next-date]');
    if (date) date.textContent = first.dataset.full || '';
    let stub = $<HTMLAnchorElement>('[data-hero-stub]');
    const url = first.dataset.ticket || '';
    if (!url) stub?.remove();
    else {
      if (!stub) {
        stub = document.createElement('a');
        stub.className = 'stub';
        stub.setAttribute('data-next-only', '');
        stub.setAttribute('data-hero-stub', '');
        $('.hero__next')?.after(stub);
      }
      stub.href = url;
      if (/^https?:/.test(url)) stub.rel = 'noopener'; else stub.removeAttribute('rel');
      stub.textContent = first.dataset.ticketLabel || '';
    }
  }
  return left.length;
}
if (q.get('upcoming') === '0') $$('.gig[data-date]').forEach((g) => g.remove());
pruneStaleConcerts(amsterdamDay(new Date()));

/* ---------------- past concerts: the printed programme's preview photo ---------------- */
function activate(idx: number) {
  const pv = $('[data-preview]');
  if (!pv || idx < 0) return;
  let cap = '';
  $$<HTMLImageElement>('img', pv).forEach((im) => {
    const on = +(im.dataset.idx ?? -1) === idx;
    im.classList.toggle('is-on', on);
    if (on) cap = im.dataset.cap || '';
  });
  $$('.ev[data-idx]').forEach((r) => r.classList.toggle('is-active', +(r.dataset.idx ?? -1) === idx));
  const c = $('[data-preview-cap]');
  if (c) c.textContent = cap;
}
$$('.ev[data-idx]').forEach((row) => {
  row.addEventListener('pointerenter', (e) => { activate(+row.dataset.idx!); pluckGroup(row, (e as PointerEvent).clientX); });
});

/* ---------------- video: local posters, YouTube (nocookie) only after a press, one player at a time ---------------- */
const player = $<HTMLDialogElement>('[data-player]');
let opener: HTMLElement | null = null;
function openPlayer(id: string, from: HTMLElement | null) {
  const v = D.videos[id];
  if (!v || !player) return;
  opener = from || (document.activeElement as HTMLElement);
  $('[data-player-title]')!.innerHTML =
    (v.ar ? `<span class="player__ar" lang="ar" dir="rtl">${esc(v.ar)}</span>` : '') +
    `<span class="player__en">${esc(v.title)}</span>` + `<span class="player__by">${esc(v.by)}</span>`;
  $('[data-player-frame]')!.innerHTML = `<iframe src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}?autoplay=1&rel=0&modestbranding=1&playsinline=1" title="${esc(v.title)}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe>`;
  if (typeof player.showModal === 'function') player.showModal(); else player.setAttribute('open', '');
  html.classList.add('is-playing');
  lenis?.stop();
  strung(player);
  // the music starts: the player's own string and the one you pressed both sound
  const ps = findLine($('.player__string', player)); if (ps) { ps.prog = 1; ps.resize(); ps.pluck(0.5, 6); }
  const row = from?.closest('li'); const rs = row && findLine($(':scope > .string', row)); if (rs) rs.pluck(0.5, 6);
  $<HTMLElement>('[data-player-close]')!.focus();
}
function closePlayer() { if (player?.open) player.close(); }
if (player) {
  player.addEventListener('close', () => {
    $('[data-player-frame]')!.innerHTML = '';
    html.classList.remove('is-playing');
    lenis?.start();
    if (opener?.isConnected) opener.focus({ preventScroll: true });
  });
  player.addEventListener('click', (e) => { if (e.target === player) closePlayer(); }); // backdrop
  $('[data-player-close]')!.addEventListener('click', closePlayer);
}
document.addEventListener('click', (e) => {
  const b = (e.target as Element).closest<HTMLElement>('[data-play]');
  if (b) openPlayer(b.dataset.play!, b);
});

/* ---------------- divider strings (SVG, pluckable) ---------------- */
const lines = new Set<LineString>();
const active = new Set<LineString>();
class LineString {
  el: HTMLElement; svg: SVGSVGElement; path: SVGPathElement;
  a = 0; v = 0; px = 0.5; prog = MOTION ? 0 : 1; w = 0; w0: number;
  constructor(el: HTMLElement) {
    this.el = el; el.classList.add('is-strung');
    el.innerHTML = '<svg aria-hidden="true" focusable="false" preserveAspectRatio="none"><path/></svg>';
    this.svg = el.firstChild as SVGSVGElement; this.path = this.svg.firstChild as SVGPathElement;
    this.w0 = 2 * Math.PI * (3.2 + Math.random() * 1.2);
    this.resize();
    // crossing a divider string plucks it; entering a strung row (li) plucks its string too
    const host = el.parentElement && el.parentElement.tagName === 'LI' ? el.parentElement : el;
    if (!TOUCH && !el.closest('.tlink, .hero__next, .film__play')) host.addEventListener('pointerenter', (e) => this.fromPointer(e as PointerEvent));
    lines.add(this);
    lineRO?.observe(el);
  }
  resize() { this.w = this.el.clientWidth || 1; this.svg.setAttribute('viewBox', `0 0 ${this.w} 24`); this.draw(); }
  fromPointer(e: PointerEvent) {
    const r = this.el.getBoundingClientRect();
    const dir = e.movementY ? Math.sign(e.movementY) : (e.clientY < r.top + r.height / 2 ? 1 : -1);
    this.pluck((e.clientX - r.left) / r.width, dir * 4.5);
  }
  pluck(px: number, amp: number) {
    if (!MOTION) return;
    this.px = clamp(px, 0.08, 0.92); this.v += amp * this.w0; active.add(this);
  }
  step(dt: number) {
    const acc = -this.w0 * this.w0 * this.a - 2 * 0.05 * this.w0 * this.v;
    this.v += acc * dt; this.a += this.v * dt;
    if (Math.abs(this.a) < 0.02 && Math.abs(this.v) < 0.2) { this.a = 0; this.v = 0; active.delete(this); }
    this.draw();
  }
  draw() {
    const x1 = this.w * this.prog;
    this.path.setAttribute('d', `M0 12 Q ${(this.px * x1).toFixed(1)} ${(12 + 2 * this.a).toFixed(2)} ${x1.toFixed(1)} 12`);
  }
}
const lineRO = 'ResizeObserver' in window
  ? new ResizeObserver((ents) => ents.forEach((en) => { for (const s of lines) if (s.el === en.target) s.resize(); }))
  : null;
const findLine = (el: Element | null | undefined) => { for (const s of lines) if (s.el === el) return s; return null; };
function strung(root: ParentNode = document) {
  for (const s of lines) if (!s.el.isConnected) { lines.delete(s); active.delete(s); }
  $$('[data-string]:not(.is-strung)', root).forEach((el) => {
    const s = new LineString(el);
    if (MOTION) {
      ScrollTrigger.create({ trigger: el, start: 'top 94%', once: true, onEnter: () => {
        G.to(s, { prog: 1, duration: 1.5, ease: 'expo.out', onUpdate: () => s.draw(), onComplete: () => s.pluck(0.3 + Math.random() * 0.4, 2.2) });
      } });
    }
  });
}
function pluckGroup(row: Element, x?: number) {
  const g = row.closest('.yg'); const el = g && $(':scope > .string', g); const s = el && findLine(el);
  if (s && el) { const r = el.getBoundingClientRect(); s.pluck(x == null ? 0.5 : (x - r.left) / r.width, 4); }
}

/* ---------------- the string field (hero + coda canvas) ---------------- */
type FieldOpts = { top: (b0: number, lh: number) => number; idle?: boolean; shadow?: boolean; onPluck?: () => void };
type Course = { a: number; v: number; px: number; y: number; w0: number; lw: number };
class Field {
  host: HTMLElement; c: HTMLCanvasElement; ctx: CanvasRenderingContext2D; title: HTMLElement; o: FieldOpts;
  s: Course[] = []; pool: Course[] = []; intro = MOTION ? 0 : 99; visible = true; idleIn = 4; lastY: number | null = null; dirty = true;
  W = 0; H = 0; lh = 0; b0 = 0; last = 0;
  constructor(host: HTMLElement, canvas: HTMLCanvasElement, title: HTMLElement, opts: FieldOpts) {
    this.host = host; this.c = canvas; this.ctx = canvas.getContext('2d')!; this.title = title; this.o = opts;
    this.layout();
    if (!TOUCH) {
      host.addEventListener('pointermove', (e) => this.move(e), { passive: true });
      host.addEventListener('pointerleave', () => { this.lastY = null; });
    }
    host.addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch' || e.pointerType === 'pen') this.tap(e); }, { passive: true });
  }
  layout() {
    const host = this.host;
    const lh = parseFloat(getComputedStyle(this.title).lineHeight) || 100;
    host.style.setProperty('--L', lh + 'px');
    const r2 = host.getBoundingClientRect();
    const probe = this.title.querySelector<HTMLElement>('.probe');
    let b0 = lh * 0.06;
    for (let el: HTMLElement | null = probe; el && el !== host; el = el.offsetParent as HTMLElement | null) b0 += el.offsetTop;
    const n = Math.max(1, Math.round(this.title.offsetHeight / lh));
    const last = b0 + (n - 1) * lh;
    const top = this.o.top(b0, lh);
    const ys: number[] = [];
    for (let y = last; y >= top; y -= lh) ys.unshift(y);
    this.W = r2.width; this.H = r2.height; this.lh = lh; this.b0 = b0; this.last = last;
    const old = this.pool;
    this.s = ys.map((y, i) => {
      const k = i / Math.max(1, ys.length - 1);
      const s = old[i] || (old[i] = { a: 0, v: 0, px: this.W * 0.6, y: 0, w0: 0, lw: 0 });
      return Object.assign(s, { y, w0: 2 * Math.PI * (4.4 - 1.4 * k), lw: 0.8 + 0.8 * k });
    });
    const dpr = Math.min(2, devicePixelRatio || 1);
    this.c.width = Math.round(this.W * dpr); this.c.height = Math.round(this.H * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.dirty = true; this.draw();
  }
  move(e: PointerEvent) {
    if (!MOTION || e.pointerType === 'touch') return;
    const r = this.host.getBoundingClientRect(); const x = e.clientX - r.left, y = e.clientY - r.top;
    if (this.lastY !== null && Math.abs(y - this.lastY) < 160) {
      for (let i = 0; i < this.s.length; i++) {
        const s = this.s[i];
        if ((this.lastY - s.y) * (y - s.y) < 0) {
          const d = y - this.lastY;
          this.pluck(i, x, Math.sign(d) * clamp(Math.abs(d) * 0.45, 2.4, 9));
          this.o.onPluck?.();
        }
      }
    }
    this.lastY = y;
  }
  tap(e: PointerEvent) {
    if (!MOTION) return;
    const r = this.host.getBoundingClientRect(); const x = e.clientX - r.left, y = e.clientY - r.top;
    let best = -1, bd = 56;
    this.s.forEach((s, i) => { const d = Math.abs(s.y - y); if (d < bd) { bd = d; best = i; } });
    if (best > -1) { this.pluck(best, x, 7); this.o.onPluck?.(); }
  }
  pluck(i: number, x: number, amp: number, sym = true) {
    const s = this.s[i]; if (!s) return;
    s.px = clamp(x, this.W * 0.06, this.W * 0.94); s.v += amp * s.w0; this.dirty = true;
    if (!sym) return; // sympathetic resonance: the neighbours answer, softer and a moment later
    ([[1, 0.36, 0.07], [2, 0.14, 0.14]] as const).forEach(([k, f, dl]) => [i - k, i + k].forEach((j) => {
      if (this.s[j]) G.delayedCall(dl, () => this.pluck(j, x + (j - i) * 40, amp * f, false));
    }));
  }
  strum(amp = 5, x = this.W * 0.62) { this.s.forEach((_, i) => G.delayedCall(i * 0.055, () => this.pluck(i, x, amp * (i % 2 ? -1 : 1), false))); }
  tick(dt: number) {
    let e = 0;
    for (const s of this.s) {
      const acc = -s.w0 * s.w0 * s.a - 2 * 0.045 * s.w0 * s.v;
      s.v += acc * dt; s.a += s.v * dt; e += Math.abs(s.a) + Math.abs(s.v) * 0.01;
    }
    if (MOTION && this.o.idle && this.intro >= 90) { // idle: the room hums; one course stirs every few seconds
      this.idleIn -= dt;
      if (this.idleIn <= 0) { this.idleIn = 2.6 + Math.random() * 2.4; this.pluck((Math.random() * this.s.length) | 0, this.W * (0.2 + Math.random() * 0.6), 1.4, false); }
    }
    if (e > 0.01 || this.dirty) { this.draw(); this.dirty = e > 0.01; }
  }
  draw() {
    const ctx = this.ctx; ctx.clearRect(0, 0, this.W, this.H);
    const shadow = this.o.shadow;
    for (let i = 0; i < this.s.length; i++) {
      const s = this.s[i];
      const p = this.intro >= 90 ? 1 : 1 - Math.pow(2, -10 * clamp((this.intro - i * 0.045) / 1.0, 0, 1));
      if (p <= 0.001) continue;
      const x1 = this.W * p, glow = Math.min(1, Math.abs(s.a) / 6);
      const cx = Math.min(s.px, x1);
      for (const off of [-1.7, 1.7]) { // strings come in pairs, like the courses of an oud
        if (shadow) { // a soft dark bed keeps the gold legible over a bright photo
          ctx.strokeStyle = 'rgba(12, 10, 8, 0.32)'; ctx.lineWidth = s.lw + 2.2;
          ctx.beginPath(); ctx.moveTo(0, s.y + off + 0.6); ctx.quadraticCurveTo(cx, s.y + off + 0.6 + 2 * s.a, x1, s.y + off + 0.6); ctx.stroke();
        }
        ctx.strokeStyle = `rgba(222, 186, 116, ${0.62 + glow * 0.38})`;
        ctx.lineWidth = s.lw + glow * 0.7;
        ctx.beginPath(); ctx.moveTo(0, s.y + off);
        ctx.quadraticCurveTo(cx, s.y + off + 2 * s.a, x1, s.y + off);
        ctx.stroke();
      }
    }
  }
}

const hero = $('[data-hero]');
const heroTitle = $('[data-hero-title]');
const topH = () => ($('[data-top]')?.offsetHeight || 76) + 6;
let heroField: Field | null = null, codaField: Field | null = null;

/* ---------------- progressive disclosure on phones ---------------- */
const NARROW = matchMedia('(max-width: 767px)');
function syncDisclosure() {
  const narrow = NARROW.matches;
  $$('[data-more]').forEach((b) => {
    const panel = document.getElementById(b.getAttribute('aria-controls')!);
    if (!panel) return;
    const open = !narrow || b.getAttribute('aria-expanded') === 'true';
    panel.classList.toggle('is-open', open);
    panel.inert = !open;
    b.querySelector('span')!.textContent = b.getAttribute('aria-expanded') === 'true' ? D.ui.less : D.ui.more;
  });
  const pm = $('[data-past-more]'), prog = $('.prog');
  if (prog) {
    const all = pm?.getAttribute('aria-expanded') === 'true';
    prog.classList.toggle('is-all', all || !narrow || !pm);
    if (pm) pm.querySelector('span')!.textContent = all ? D.ui.fewer : D.ui.all;
  }
}
document.addEventListener('click', (e) => {
  const b = (e.target as Element).closest('[data-more], [data-past-more]');
  if (!b) return;
  const open = b.getAttribute('aria-expanded') !== 'true';
  b.setAttribute('aria-expanded', String(open));
  syncDisclosure();
  if (b.hasAttribute('data-past-more') && !open) $('#concerts')?.scrollIntoView({ block: 'start' });
  const s = findLine($('.string', b)); if (s) s.pluck(0.5, 5);
  setTimeout(() => ScrollTrigger.refresh(), 650);
});
NARROW.addEventListener?.('change', syncDisclosure);

/* swipe rows: a quiet "2 / 4" under each row on phones */
$$('[data-swipe]').forEach((row) => {
  const out = $(`[data-swipe-count="${row.dataset.swipe}"]`);
  if (!out) return;
  const items = () => [...(row.matches('ul, ol') ? row.children : (row.querySelector('ul, ol') || row).children)].filter((x) => (x as HTMLElement).offsetWidth) as HTMLElement[];
  const upd = () => {
    const it = items(); if (!it.length) return;
    const step = it.length > 1 ? it[1].offsetLeft - it[0].offsetLeft : it[0].offsetWidth;
    const max = row.scrollWidth - row.clientWidth;
    const i = row.scrollLeft >= max - 4 ? it.length : Math.min(it.length, Math.round(row.scrollLeft / (step || 1)) + 1);
    out.textContent = `${i} / ${it.length}`;
  };
  row.addEventListener('scroll', upd, { passive: true }); addEventListener('resize', upd); setTimeout(upd, 300);
});

/* ---------------- first paint of the dynamic bits (D's applyLang, minus the language) ---------------- */
const hint = $('[data-hint]');
if (hint && TOUCH && D.ui.hintTouch) hint.textContent = D.ui.hintTouch;
strung();
syncDisclosure();

/* the language switch keeps the section you are reading */
document.addEventListener('click', (e) => {
  const a = (e.target as Element).closest<HTMLAnchorElement>('a.lang__btn');
  if (a && location.hash) a.href = a.pathname + location.hash;
});

/* touch and keyboard reach the strings too: a tap or focus inside a strung row plucks it */
const pluckNear = (target: EventTarget | null, x?: number) => {
  const t = target as Element | null;
  if (!t?.closest) return;
  if (t.closest('.tlink, .hero__next, .film__btn')) return;
  const ev = t.closest('.ev'); if (ev) { pluckGroup(ev, x); return; }
  const li = t.closest('li, .gig');
  const el = li && $(':scope > .string', li);
  const s = el && findLine(el);
  if (s && el) s.pluck(x == null ? 0.5 : (x - el.getBoundingClientRect().left) / el.clientWidth, 4);
};
const pluckLink = (a: Element | null, x?: number) => {
  const el = a && $('.string', a); const s = el && findLine(el);
  if (s && el) s.pluck(x == null ? 0.5 : (x - el.getBoundingClientRect().left) / el.clientWidth, 3.4);
};
const linkOf = (t: EventTarget | null) => (t as Element | null)?.closest?.('.tlink, .hero__next, .film__btn') ?? null;
document.addEventListener('pointerover', (e) => { const a = linkOf(e.target); if (a && !a.contains(e.relatedTarget as Node | null)) pluckLink(a, e.clientX); });
document.addEventListener('focusin', (e) => { const a = linkOf(e.target); if (a) pluckLink(a); else pluckNear(e.target); });
document.addEventListener('pointerdown', (e) => {
  if (e.pointerType === 'mouse') return;
  const a = linkOf(e.target);
  if (a) pluckLink(a, e.clientX); else pluckNear(e.target, e.clientX);
}, { passive: true });

/* ---------------- fields ---------------- */
if (WIDE && hero && heroTitle) {
  heroField = new Field(hero, $<HTMLCanvasElement>('[data-strings="hero"]')!, heroTitle, {
    top: () => topH(), idle: true, shadow: true,
    onPluck: () => { if (!hero.classList.contains('is-plucked')) G.delayedCall(1.2, () => hero.classList.add('is-plucked')); },
  });
}
const coda = $('[data-coda]');
if (WIDE && coda) {
  codaField = new Field(coda, $<HTMLCanvasElement>('[data-strings="coda"]')!, $('[data-coda-title]')!, {
    top: (b0, lh) => b0 - lh * 1.02, idle: true,
  });
}
let rz: gsap.core.Tween | null = null;
const relayout = () => { heroField?.layout(); codaField?.layout(); for (const s of lines) s.resize(); };
addEventListener('resize', () => { rz?.kill(); rz = G.delayedCall(0.15, relayout); });
document.fonts?.ready.then(() => { relayout(); if (MOTION) ScrollTrigger.refresh(); });

/* ---------------- menu ---------------- */
const menu = $('#menu')!, menuBtn = $('.menu-btn')!;
function openMenu() {
  menu.hidden = false; menuBtn.setAttribute('aria-expanded', 'true'); lenis?.stop();
  document.body.style.overflow = 'hidden';
  if (MOTION) {
    G.fromTo(menu, { clipPath: 'inset(0 0 100% 0)' }, { clipPath: 'inset(0 0 0% 0)', duration: 0.8, ease: 'expo.inOut' });
    G.fromTo($$('.menu__list a', menu), { yPercent: 110 }, { yPercent: 0, duration: 0.9, ease: 'expo.out', stagger: 0.04, delay: 0.3 });
  }
  $('.menu__list a', menu)?.focus();
}
function closeMenu(restore = true) {
  menuBtn.setAttribute('aria-expanded', 'false'); document.body.style.overflow = ''; lenis?.start();
  const done = () => { menu.hidden = true; if (restore) menuBtn.focus(); };
  if (MOTION) G.to(menu, { clipPath: 'inset(0 0 100% 0)', duration: 0.6, ease: 'expo.inOut', onComplete: done }); else done();
}
menuBtn?.addEventListener('click', openMenu);
$('.menu-close')?.addEventListener('click', () => closeMenu());
menu?.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') { closeMenu(); return; }
  if (e.key !== 'Tab') return;
  const f = $$('a, button', menu).filter((x) => x.offsetParent !== null);
  if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
  else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
});

/* ---------------- anchors (with Lenis) ---------------- */
document.addEventListener('click', (e) => {
  const a = (e.target as Element).closest('a[href^="#"]');
  if (!a) return;
  const id = a.getAttribute('href')!;
  if (id === '#') { e.preventDefault(); return; }
  const target = id === '#top' ? document.body : $(id);
  if (!target) return;
  e.preventDefault();
  if (!menu.hidden) closeMenu(false);
  const focusIt = () => { const f = id === '#top' ? $('#main')! : target; if (!f.hasAttribute('tabindex')) f.setAttribute('tabindex', '-1'); f.focus({ preventScroll: true }); };
  if (lenis) lenis.scrollTo(id === '#top' ? 0 : target, { offset: id === '#top' ? 0 : -8, duration: 1.4, onComplete: focusIt });
  else { if (id === '#top') window.scrollTo({ top: 0 }); else target.scrollIntoView(); focusIt(); }
  history.replaceState(null, '', id === '#top' ? location.pathname + location.search : id);
});

/* ---------------- horizontal strips (orchestra photos, performances): text-link controls ---------------- */
([['[data-strip-track]', '[data-strip]', 'strip'], ['[data-rail]', '[data-rail-go]', 'railGo']] as const).forEach(([tSel, bSel, key]) => {
  const track = $(tSel); const btns = $$<HTMLButtonElement>(bSel);
  if (!track) return;
  const sync = () => {
    const max = track.scrollWidth - track.clientWidth - 6;
    btns.forEach((b) => { b.disabled = +b.dataset[key]! < 0 ? track.scrollLeft < 6 : track.scrollLeft > max; });
  };
  btns.forEach((b) => b.addEventListener('click', () => {
    const item = $('.strip__item', track);
    const w = item ? item.getBoundingClientRect().width + 20 : track.clientWidth * 0.6;
    track.scrollBy({ left: +b.dataset[key]! * w, behavior: MOTION ? 'smooth' : 'auto' });
  }));
  track.addEventListener('scroll', sync, { passive: true }); addEventListener('resize', sync); sync();
});

/* ---------------- ambient loops: muted, looping, only in view; poster only under reduced motion / Save-Data ---------------- */
/* src without extension; .webm is tried first, then .mp4. phone: suffix used below 1000 px (or always). */
const LOOPS: Record<string, { src: string; phone?: string; always?: boolean; afterLoad?: boolean }> = {
  hero: { src: '/video/hero-choir-and-ensemble', phone: '-960', afterLoad: true },
  who: { src: '/video/choir-singers-closeup', phone: '-960', always: true },
  ney: { src: '/video/maestro-ney' },
};
const saveData = !!(navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
const startLoops = (afterLoad: boolean) => $$('[data-loop]').forEach((host) => {
  const cfg = LOOPS[host.dataset.loop!];
  if (!cfg || !!cfg.afterLoad !== afterLoad || host.querySelector('video')) return;
  if (!html.classList.contains('motion') || saveData) return;
  const file = cfg.src + (cfg.phone && (cfg.always || innerWidth < 1000) ? cfg.phone : '');
  const img = $<HTMLImageElement>('img', host);
  const vid = document.createElement('video');
  vid.muted = true; vid.loop = true; vid.playsInline = true; vid.preload = 'none';
  vid.setAttribute('muted', ''); vid.setAttribute('playsinline', ''); vid.setAttribute('aria-hidden', 'true'); vid.tabIndex = -1;
  if (img) vid.poster = img.currentSrc || img.src;
  vid.className = 'loop';
  vid.innerHTML = `<source src="${esc(file)}.webm" type="video/webm"><source src="${esc(file)}.mp4" type="video/mp4">`;
  vid.addEventListener('playing', () => vid.classList.add('is-live'), { once: true });
  const pic = host.querySelector('picture') || img;
  if (pic && pic.parentNode === host) pic.after(vid); else host.appendChild(vid);
  new IntersectionObserver(([en]) => { if (en.isIntersecting) vid.play().catch(() => {}); else vid.pause(); }, { rootMargin: '120px' }).observe(host);
});
startLoops(false);
// the hero clip waits until the page has loaded, so it never competes with the headline or the photo
const heroLoop = () => setTimeout(() => startLoops(true), 700);
if (document.readyState === 'complete') heroLoop(); else addEventListener('load', heroLoop, { once: true });

/* ---------------- programme preview: keyboard and touch too ---------------- */
document.addEventListener('focusin', (e) => { const r = (e.target as Element).closest?.<HTMLElement>('.ev[data-idx]'); if (r) activate(+r.dataset.idx!); });

/* ---------------- motion ---------------- */
function startMotion() {
  lenis = new Lenis({ lerp: 0.1, smoothWheel: true });
  lenis.on('scroll', ScrollTrigger.update);
  G.ticker.add((time) => lenis!.raf(time * 1000));
  G.ticker.lagSmoothing(0);
  html.classList.add('ready');

  // one clock for every string
  G.ticker.add(() => {
    const dt = Math.min(0.033, G.ticker.deltaRatio(60) / 60);
    if (heroField?.visible) heroField.tick(dt);
    if (codaField?.visible) codaField.tick(dt);
    for (const s of active) s.step(dt);
  });
  if (heroField && hero) ScrollTrigger.create({ trigger: hero, start: 'top bottom', end: 'bottom top', onToggle: (st) => { heroField!.visible = st.isActive; } });
  if (codaField && coda) {
    const cf = codaField;
    cf.visible = false;
    ScrollTrigger.create({ trigger: coda, start: 'top bottom', end: 'bottom top', onToggle: (st) => { cf.visible = st.isActive; } });
    ScrollTrigger.create({ trigger: coda, start: 'top 80%', once: true, onEnter: () => G.fromTo(cf, { intro: 0 }, { intro: 1.3 + cf.s.length * 0.06, duration: 1.3 + cf.s.length * 0.06, ease: 'none', onUpdate: () => { cf.dirty = true; }, onComplete: () => { cf.intro = 99; cf.strum(4, cf.W * 0.3); } }) });
  }

  // header: solid once the hero starts to move, steps aside on scroll down, returns on scroll up
  let lastY = 0;
  const onY = (y: number) => {
    if (Math.abs(y - lastY) < 4) return;
    html.classList.toggle('top-solid', y > 40);
    html.classList.toggle('top-away', y > 240 && y > lastY && menu.hidden);
    lastY = y;
  };
  lenis.on('scroll', (l: Lenis) => onY(l.scroll));
  ScrollTrigger.create({ start: 40, end: 'max', onToggle: (st) => html.classList.toggle('top-solid', st.isActive) });

  // touch: scrolling over the hero makes the strings tremble with the scroll speed
  if (TOUCH && heroField) {
    const hf = heroField;
    lenis.on('scroll', (l: Lenis) => {
      if (!hf.visible) return;
      const v = clamp(l.velocity, -30, 30);
      if (Math.abs(v) > 2) hf.s.forEach((s) => { s.v += v * 0.18 * (Math.random() - 0.5) * s.w0 * 0.1; hf.dirty = true; });
    });
  }

  // house lights: light sections turn the whole page parchment through one variable set on <html>
  const activeTone = new Set<Element>();
  $$('[data-tone="light"]').forEach((sec) => ScrollTrigger.create({
    trigger: sec, start: 'top 55%', end: 'bottom 55%',
    onToggle: (st) => { if (st.isActive) activeTone.add(sec); else activeTone.delete(sec); html.dataset.tone = activeTone.size ? 'light' : 'dark'; },
  }));

  // current section in the nav
  $$('.nav__link').forEach((a) => {
    const sec = $(a.getAttribute('href')!);
    if (!sec) return;
    ScrollTrigger.create({ trigger: sec, start: 'top 50%', end: 'bottom 50%', onToggle: (st) => (st.isActive ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')) });
  });

  // the spot finds the word: the haze beam swings into place as the tarab entry arrives
  const beam = $('[data-beam]');
  if (beam) G.fromTo(beam, { rotation: -7, opacity: 0.15, scale: 1.06 }, { rotation: 0, opacity: 0.95, scale: 1, ease: 'none', scrollTrigger: { trigger: '.tarab', start: 'top 95%', end: 'top 15%', scrub: 0.6 } });

  // reveals
  const shown = (el: HTMLElement) => { el.style.opacity = '1'; el.style.visibility = 'visible'; el.style.transform = 'none'; };
  const splitLines = (el: HTMLElement) => {
    const sp = SplitText.create(el, { type: 'lines', mask: 'lines', linesClass: 'split-line' });
    G.set(el, { opacity: 1 });
    return G.from(sp.lines, { yPercent: 108, duration: 1.2, ease: 'expo.out', stagger: 0.08, onComplete: () => sp.revert() });
  };
  const doSplit = (el: HTMLElement) => { if (el.dataset.done) return; el.dataset.done = '1'; splitLines(el); };
  const doReveal = (el: HTMLElement) => { if (el.dataset.done) return; el.dataset.done = '1'; G.fromTo(el, { autoAlpha: 0, y: 22 }, { autoAlpha: 1, y: 0, duration: 0.75, ease: 'expo.out', delay: +(el.dataset.delay || 0) }); };
  const doOpen = (fig: HTMLElement) => {
    if (fig.dataset.done) return; fig.dataset.done = '1';
    const frame = $('.frame', fig), img = $('img', fig);
    const curtain = fig.dataset.open === 'curtain';
    G.fromTo(frame, { clipPath: curtain ? 'inset(0% 50% 0% 50%)' : 'inset(50% 0% 50% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: curtain ? 1.2 : 0.95, ease: 'expo.out',
      onComplete: () => { fig.classList.add('is-open'); G.set(frame, { clearProps: 'clipPath' }); } });
    if (img) G.fromTo(img, { scale: 1.12 }, { scale: 1, duration: curtain ? 1.8 : 1.5, ease: 'expo.out', clearProps: 'scale,transform' });
  };
  // stagger siblings a little (programme rows, senses)
  $$('.entry__senses [data-reveal]').forEach((el, i) => { el.dataset.delay = (i * 0.12).toFixed(2); });
  $$('.work__item [data-open]').forEach((el, i) => { el.dataset.i = String(i); });
  $$('[data-split]').forEach((el) => ScrollTrigger.create({ trigger: el, start: 'top 92%', once: true, onEnter: () => doSplit(el) }));
  $$('[data-reveal]').forEach((el) => ScrollTrigger.create({ trigger: el, start: 'top 95%', once: true, onEnter: () => doReveal(el) }));
  $$('[data-open]').forEach((fig) => ScrollTrigger.create({ trigger: fig, start: 'top 98%', once: true, onEnter: () => (fig.dataset.i ? G.delayedCall(+fig.dataset.i * 0.09, () => doOpen(fig)) : doOpen(fig)) }));
  // the heritage photos drift slowly while the strip is on screen
  $$('.strip__list .frame img').forEach((img) => G.fromTo(img, { xPercent: -3, scale: 1.08 }, { xPercent: 3, ease: 'none', scrollTrigger: { trigger: img, start: 'top bottom', end: 'bottom top', scrub: true } }));

  // safety net: anything that should be on screen by now is shown, even if a trigger was skipped
  const sweep = () => {
    const vh = innerHeight;
    const onScreen = (el: Element) => { const r = el.getBoundingClientRect(); return r.top < vh * 1.02 && r.bottom > 0 && r.width > 0; };
    $$('[data-open]:not(.is-open)').forEach((f) => { if (onScreen(f)) doOpen(f); });
    $$('[data-reveal], [data-split]').forEach((el) => {
      if (!onScreen(el)) return;
      if (!el.dataset.done) (el.hasAttribute('data-split') ? doSplit : doReveal)(el);
    });
    // anything far above the viewport that never ran: show it at once
    $$('[data-reveal]:not([data-done]), [data-split]:not([data-done])').forEach((el) => { if (el.getBoundingClientRect().bottom < 0) { el.dataset.done = '1'; shown(el); } });
    $$('[data-open]:not(.is-open)').forEach((f) => { if (f.getBoundingClientRect().bottom < 0) { f.dataset.done = '1'; f.classList.add('is-open'); } });
  };
  ScrollTrigger.addEventListener('scrollEnd', sweep);
  addEventListener('load', () => G.delayedCall(1.6, sweep));

  /* ---------------- hero intro: the curtain opens, the strings draw across the stage, words rise, one strum ---------------- */
  const heroMedia = $('[data-hero-media]');
  const intro = G.timeline({ delay: 0.05 });
  // the curtain: two night-coloured halves part over the stage (the photo itself is never clipped, so it paints whole at once)
  intro.fromTo('.hero__curtain span', { scaleX: 0.52 }, { scaleX: 0, duration: 0.95, ease: 'expo.inOut', onComplete: () => hero?.classList.add('is-in') }, 0);
  if (heroMedia) {
    intro.fromTo(heroMedia, { filter: 'brightness(0.45)' }, { filter: 'brightness(1)', duration: 1.1, ease: 'power2.out', clearProps: 'filter' }, 0);
    const heroImg = $('img', heroMedia);
    if (heroImg) intro.fromTo(heroImg, { scale: 1.1 }, { scale: 1, duration: 1.8, ease: 'expo.out' }, 0);
  }
  if (heroField) { const hf = heroField; intro.to(hf, { intro: 1.0 + hf.s.length * 0.045, duration: 1.0 + hf.s.length * 0.045, ease: 'none', onUpdate: () => { hf.dirty = true; }, onComplete: () => { hf.intro = 99; } }, 0.25); }
  intro.fromTo(['.hero__kicker', '.hero__foot'], { autoAlpha: 0, y: 18 }, { autoAlpha: 1, y: 0, duration: 0.8, ease: 'expo.out', stagger: 0.1 }, 0.4);
  intro.to(['.hero__hint', '.hero__caption'].filter((s) => $(s)), { opacity: 1, duration: 0.6 }, 0.9);
  if (heroField) { const hf = heroField; intro.add(() => hf.strum(5.5), 0.85); }
  // a slow drift of the photo as the hero leaves
  if (heroMedia && hero) G.to(heroMedia, { yPercent: 9, ease: 'none', scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: true } });
}

if (MOTION) startMotion();
else {
  /* no motion: everything visible and still */
  html.classList.add('ready');
  const solid = () => html.classList.toggle('top-solid', scrollY > 40);
  addEventListener('scroll', solid, { passive: true }); solid();
}
