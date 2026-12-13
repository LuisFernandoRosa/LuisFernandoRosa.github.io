/* ============================================================
   NOTEBOOK ENGINE
   1. lays content.js onto 7mm-ruled A6 pages (one line = 36px)
   2. renders the open spread with plain DOM text (always sharp)
   3. turns pages as nested CSS-3D strips, so the paper bends
   Content lives in content.js — this file should rarely change.
   ============================================================ */
(() => {
'use strict';

const W = 540, H = 756, L = 36, LINES = 18;   // A6 page; 18 ruled lines
const BODY_W = 456;
const C = window.NOTEBOOK;
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = s => document.querySelector(s);
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/* ── inline markdown ───────────────────────────────────── */
function link(label, url) {
  if (url.startsWith('#')) return `<a class="goto" data-id="${esc(url.slice(1))}" href="${esc(url)}">${label}</a>`;
  return `<a href="${esc(url)}" target="_blank" rel="noopener">${label}</a>`;
}
function inline(s) {
  const links = [];
  s = String(s).replace(/\[([^\]]+)\]\(([^)]+)\)/g, (m, t, u) => { links.push([t, u]); return `\u0000${links.length - 1}\u0000`; });
  s = esc(s)
    .replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>')
    .replace(/\*([^*]+)\*/g, '<i>$1</i>')
    .replace(/`([^`]+)`/g, '<code>$1</code>');
  return s.replace(/\u0000(\d+)\u0000/g, (m, i) => link(inline(links[i][0]), links[i][1]));
}
/* split text into words without breaking [links](…) or **bold runs** */
const words = s => String(s).match(/\[[^\]]*\]\([^)]*\)\S*|\*\*[^*]+\*\*\S*|\S+/g) || [];

function mdBlocks(text) {
  const out = [];
  for (const chunk of String(text).trim().split(/\n\s*\n/)) {
    const c = chunk.trim();
    if (!c) continue;
    if (c.startsWith('## ')) out.push({ t: 'h2', text: c.slice(3) });
    else if (c.startsWith('### ')) out.push({ t: 'h3', text: c.slice(4) });
    else if (c.startsWith('> ')) out.push({ t: 'quote', text: c.replace(/^> ?/gm, '').replace(/\n/g, ' ') });
    else if (/^[-*] /.test(c)) c.split(/\n(?=[-*] )/).forEach(li => out.push({ t: 'li', text: li.slice(2).replace(/\n/g, ' ') }));
    else out.push({ t: 'p', text: c.replace(/\n/g, ' ') });
  }
  return out;
}

/* ── the pen: ruler-straight lines with a little overshoot ─ */
function Pen(seed) {
  let x = seed % 2147483647 || 7;
  const r = () => (x = (x * 16807) % 2147483647) / 2147483647;
  const j = (v, a = .6) => v + (r() - .5) * 2 * a;
  const out = [];
  const pen = {
    out,
    line(x1, y1, x2, y2, o = {}) {
      const over = o.over ?? (2 + r() * 3), d = Math.hypot(x2 - x1, y2 - y1) || 1;
      const ux = (x2 - x1) / d, uy = (y2 - y1) / d, a = over * (.4 + r() * .6), b = over * (.4 + r() * .6);
      out.push(`<line x1="${j(x1 - ux * a).toFixed(1)}" y1="${j(y1 - uy * a).toFixed(1)}" x2="${j(x2 + ux * b).toFixed(1)}" y2="${j(y2 + uy * b).toFixed(1)}" stroke-width="${o.w || 1.35}"${o.dash ? ` stroke-dasharray="${o.dash}"` : ''}/>`);
      return pen;
    },
    dash(x1, y1, x2, y2) { return pen.line(x1, y1, x2, y2, { dash: '4 4', w: 1.1, over: 0 }); },
    box(x, y, w, h, label) {
      pen.line(x, y, x + w, y); pen.line(x + w, y, x + w, y + h); pen.line(x + w, y + h, x, y + h); pen.line(x, y + h, x, y);
      if (label) pen.text(x + w / 2, y + h / 2 + 6, label, 16, 'middle');
      return pen;
    },
    arrow(x1, y1, x2, y2) {
      pen.line(x1, y1, x2, y2, { over: 0 });
      const a = Math.atan2(y2 - y1, x2 - x1), k = 8;
      pen.line(x2, y2, x2 - k * Math.cos(a - .45), y2 - k * Math.sin(a - .45), { over: 0, w: 1.2 });
      pen.line(x2, y2, x2 - k * Math.cos(a + .45), y2 - k * Math.sin(a + .45), { over: 0, w: 1.2 });
      return pen;
    },
    circle(cx, cy, rr) {
      out.push(`<ellipse cx="${j(cx, .4).toFixed(1)}" cy="${j(cy, .4).toFixed(1)}" rx="${j(rr, .5).toFixed(1)}" ry="${j(rr, .5).toFixed(1)}" stroke-width="1.3" transform="rotate(${(r() * 20 - 10).toFixed(1)} ${cx} ${cy})"/>`);
      return pen;
    },
    /* 45° hatching clipped to a rectangle by hand (no clipPath ids to collide) */
    hatch(x, y, w, h, gap = 5) {
      for (let k = -h; k < w; k += gap) {
        let x1 = x + k, y1 = y + h, x2 = x + k + h, y2 = y;
        if (x1 < x) { y1 -= (x - x1); x1 = x; }
        if (x2 > x + w) { y2 += (x2 - x - w); x2 = x + w; }
        if (y1 > y2) out.push(`<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke-width=".75" opacity=".75"/>`);
      }
      return pen;
    },
    text(tx, ty, s, size = 16, anchor = 'start') {
      out.push(`<text x="${tx}" y="${ty}" font-size="${size}" text-anchor="${anchor}">${esc(s)}</text>`);
      return pen;
    },
  };
  return pen;
}

/* ── block → HTML ──────────────────────────────────────── */
let seed = 11;
function blockHTML(b) {
  const cont = b.cont ? ' cont' : '';
  switch (b.t) {
    case 'h1': return `<h1>${inline(b.text)}</h1>`;
    case 'h2': return `<h2><span>${inline(b.text)}</span></h2>`;
    case 'h3': return `<h3>${inline(b.text)}</h3>`;
    case 'meta': return `<div class="meta">${inline(b.text)}</div>`;
    case 'dek': return `<p class="dek">${inline(b.text)}</p>`;
    case 'p': return `<p class="${cont}">${inline(b.text)}</p>`;
    case 'li': return `<p class="li${cont}">${inline(b.text)}</p>`;
    case 'quote': return `<blockquote>${inline(b.text)}</blockquote>`;
    case 'note': return `<div class="note ${b.align || ''}"><span>${inline(b.text)}</span></div>`;
    case 'gap': return `<div class="gap" style="height:${(b.n || 1) * L}px"></div>`;
    case 'job': return `<div class="job"><div class="job-org">${inline(b.org)}<span>${inline(b.when)}</span></div><div class="job-role">${inline(b.role)}</div></div>`;
    case 'kv': return `<div class="kv"><div class="k">${inline(b.k)}</div><div class="v">${inline(b.v)}</div></div>`;
    case 'tags': return `<div class="tags">${b.items.map(t => `<span>${inline(t)}</span>`).join(' ')}</div>`;
    case 'links': return `<div class="links">${b.items.map(([t, u]) => `<div>→ ${link(inline(t), u)}</div>`).join('')}</div>`;
    case 'end': return `<div class="end">— ${inline(b.text || 'L.')}</div>`;
    case 'sketch': {
      const hpx = b.lines * L, pen = Pen(b.seed || (seed += 97));
      b.draw(pen);
      return `<svg class="sk" width="${BODY_W}" height="${hpx}" viewBox="0 -12 ${BODY_W} ${hpx}" aria-hidden="true">${pen.out.join('')}</svg>`;
    }
    case 'photo': {
      const hpx = b.lines * L - 26, tilt = b.tilt ?? ((seed += 31) % 5 - 2) * .7;
      const inner = b.src ? `<img src="${esc(b.src)}" alt="${esc(b.alt || b.caption || '')}">` : `<i class="ph-empty"></i>`;
      return `<figure class="photo${b.src ? '' : ' empty'}${b.small ? ' small' : ''}${b.wide ? ' wide' : ''}" style="height:${hpx}px;--tilt:${tilt}deg">${inner}<figcaption>${inline(b.caption || '')}</figcaption><b class="tape a"></b><b class="tape b"></b></figure>`;
    }
    case 'stickers': {
      /* vinyl stickers stuck on the page: items {text, sub?, shape:'round'|'tag'|'star', color?, x, y?, tilt?} */
      const hpx = b.lines * L;
      return `<div class="stickers" style="height:${hpx}px">${b.items.map(it => `<div class="stk ${it.shape || 'round'}" style="left:${it.x || 0}px;top:${it.y || 0}px;--tilt:${it.tilt ?? 0}deg;${it.color ? `--stk:${it.color};` : ''}"><b>${inline(it.text)}</b>${it.sub ? `<i>${inline(it.sub)}</i>` : ''}</div>`).join('')}</div>`;
    }
    default: return '';
  }
}

/* ── measuring + pagination ────────────────────────────── */
const meas = $('#measure .pg-body');
function linesOf(html) {
  meas.innerHTML = html;
  const h = meas.firstElementChild ? meas.firstElementChild.getBoundingClientRect().height : 0;
  return Math.max(1, Math.ceil((h - 2) / L));
}
const SPLITTABLE = new Set(['p', 'li', 'quote']);

function paginate(blocks, firstDate) {
  const pages = [];
  let page = { blocks: [], anchors: [], date: firstDate }, used = 0;
  const flush = () => { pages.push(page); page = { blocks: [], anchors: [] }; used = 0; };
  const q = blocks.slice();
  while (q.length) {
    const b = q.shift();
    if (b.t === 'anchor') { page.anchors.push(b.id); continue; }
    if (b.t === 'date') { if (!page.date) page.date = b.text; continue; }
    if (b.t === 'break') { if (used) flush(); continue; }
    if (b.t === 'gap' && used === 0 && !b.keep) continue;   // keep: a deliberate top margin
    const html = blockHTML(b), n = linesOf(html), room = LINES - used;
    const place = (h, k) => { page.blocks.push(`<div class="b b-${b.t}" style="height:${k * L}px">${h}</div>`); used += k; };
    if (n <= room) {
      const keep = ['h1', 'h2', 'h3', 'job', 'meta'].includes(b.t);
      const next = q.find(x => x.t !== 'anchor' && x.t !== 'date');
      if (keep && next && used > 0 && !SPLITTABLE.has(next.t) && n + linesOf(blockHTML(next)) > room) { flush(); q.unshift(b); continue; }
      if (keep && next && used > 0 && SPLITTABLE.has(next.t) && n + 2 > room) { flush(); q.unshift(b); continue; }
      place(html, n); continue;
    }
    if (SPLITTABLE.has(b.t) && room >= 2) {
      const ws = words(b.text);
      let lo = 1, hi = ws.length - 1, best = 0;
      while (lo <= hi) {
        const mid = (lo + hi) >> 1;
        if (linesOf(blockHTML({ ...b, text: ws.slice(0, mid).join(' ') })) <= room) { best = mid; lo = mid + 1; } else hi = mid - 1;
      }
      if (best >= 3) {
        const head = { ...b, text: ws.slice(0, best).join(' ') };
        place(blockHTML(head), linesOf(blockHTML(head)));
        q.unshift({ ...b, text: ws.slice(best).join(' '), cont: true });
        flush(); continue;
      }
    }
    if (used === 0) { place(html, Math.min(n, LINES)); flush(); continue; }
    flush(); q.unshift(b);
  }
  if (used || page.anchors.length) pages.push(page);
  return pages;
}

/* ── page templates ────────────────────────────────────── */
const marks = () => '<i class="mk d" style="left:25%"></i><i class="mk t"></i><i class="mk d" style="left:75%"></i>';
function paperHTML(pg, idx) {
  const side = idx % 2 ? 'left' : 'right';
  const gx = 30 + (idx * 37) % 40, gy = 25 + (idx * 53) % 45, rot = (idx * 71) % 360;
  const num = pg.num ? `<span class="num">${pg.num}</span>` : '';
  return `<div class="pg paper ${side}${pg.cls ? ' ' + pg.cls : ''}" style="--gx:${gx}%;--gy:${gy}%;--rot:${rot}deg">
    <div class="pg-top">${marks()}<span class="pt pt-no">No.</span><span class="pt pt-date">Date&nbsp;&nbsp;&nbsp;.&nbsp;&nbsp;&nbsp;&nbsp;.</span>${pg.date ? `<span class="hand-date">${esc(pg.date)}</span>` : ''}</div>
    <div class="pg-rule"></div>
    <div class="pg-body">${pg.html ?? (pg.blocks || []).join('')}</div>
    <div class="pg-foot">${marks()}${num}</div>
    <div class="pg-shade"></div>
  </div>`;
}
const kraft = (side, inner, cls = '') => `<div class="pg kraft ${side} ${cls}">${inner}<div class="kr-tex"></div><div class="pg-shade"></div></div>`;

function coverHTML() {
  const o = C.owner;
  return kraft('right', `
    <div class="cloth"></div>
    <div class="cv-mark"><span>LR</span></div>
    <div class="cv-title">Notebook<sup>No.1</sup></div>
    <div class="cv-sub">engineering · projects · writing</div>
    <div class="cv-label">
      <div class="cv-line"><span class="hand">${esc(o.name)}</span></div>
      <div class="cv-line"><span class="hand">${esc(o.role)}</span></div>
    </div>
    <div class="cv-spec"><b>A</b> 7mm · A6 · CV / Projects / Blog</div>
    <div class="cv-rules">${Array.from({ length: 9 }, (_, i) => `<i style="--i:${i}"></i>`).join('')}<em class="d" style="left:25%"></em><em class="t"></em><em class="d" style="left:75%"></em></div>
    <div class="cv-foot">${esc(o.place)} — since ${esc(o.started)}</div>`, 'cover');
}
function insideCoverHTML() {
  const row = (n, title, text, fig) => `<div class="ic-row"><div class="ic-fig">${fig}</div><div class="ic-txt"><div class="ic-h"><span class="ic-n">${n}</span>${title}</div><p>${text}</p></div></div>`;
  const svg = body => `<svg viewBox="0 0 120 80" aria-hidden="true">${body}</svg>`;
  return kraft('left', `
    <div class="ic-head"><span class="ic-box"></span>How to use this notebook<br><small>4 things worth knowing before you start</small></div>
    <div class="ic-frame">
      ${row(1, 'Turn the page', 'Click the <b>right-hand page</b> to turn forward. Every page turns on its own, like paper.', svg('<rect x="8" y="10" width="50" height="62"/><rect x="62" y="10" width="50" height="62"/><path d="M62 10 Q96 18 104 40"/><path d="M98 34 l6 6 l2 -8"/>'))}
      ${row(2, 'Go back', 'Click the <b>left-hand page</b> to return to the previous one. On a phone, tap the left edge or swipe.', svg('<rect x="8" y="10" width="50" height="62"/><rect x="62" y="10" width="50" height="62"/><path d="M58 10 Q24 18 16 40"/><path d="M22 34 l-6 6 l-2 -8"/>'))}
      ${row(3, 'Pull the ribbon', 'The ribbon hanging from the spine always brings you back to the <b>index</b>.', svg('<rect x="20" y="6" width="80" height="56"/><path d="M60 6 V74 l-5 -6 l-5 6 V6" />'))}
      ${row(4, 'Use the index', 'Pick a section or an entry in the index and the pages flip until you get there. Keys: <b>← →</b> turn, <b>I</b> index.', svg('<rect x="20" y="6" width="80" height="68"/><path d="M30 20 h50 M30 34 h40 M30 48 h46 M30 62 h34"/><path d="M84 34 h10"/>'))}
    </div>
    <div class="ic-foot">This notebook is a website: plain HTML, CSS and a little JavaScript.</div>`, 'inside');
}
function insideBackHTML(total) {
  const o = C.owner;
  return kraft('right', `
    <div class="ib">
      <div class="ib-h">Notebook No.1</div>
      <p>${total} pages · 7mm rule with thirds guides · A6</p>
      <p>Written by ${esc(o.name)}, ${esc(o.place)}.</p>
      <p class="ib-links">${link('GitHub', o.github)} · ${link('LinkedIn', o.linkedin)} · <a href="assets/Luis-Fernando-Rosa-Resume.pdf">résumé (PDF)</a></p>
    </div>`, 'inside');
}
function backCoverHTML() {
  return kraft('left', `<div class="cloth back"></div><div class="bc-mark"><span>LR</span></div><div class="bc-foot">luisfernandorosa.github.io</div>`, 'cover back');
}

/* ── build the whole book ──────────────────────────────── */
let PAGES = [];          // html per page
const ANCHOR = {};       // id → page index
let N = 0;               // leaves; spreads are 0..N

const fmtDate = iso => { const [y, m, d] = iso.split('-'); return `${d} · ${m} · ${y.slice(2)}`; };
const MONTHS = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
const longDate = iso => { const [y, m, d] = iso.split('-'); return `${+d} ${MONTHS[m - 1]} ${y}`; };

function parsePost(src) {
  const m = src.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
  const fm = {};
  if (m) m[1].split('\n').forEach(l => { const k = l.indexOf(':'); if (k > 0) fm[l.slice(0, k).trim()] = l.slice(k + 1).trim().replace(/^["']|["']$/g, ''); });
  return { fm, body: m ? m[2] : src };
}

async function loadPosts(sec) {
  return Promise.all(sec.posts.map(async p => {
    try {
      const r = await fetch(`writing/${p.slug}.md`);
      if (!r.ok) throw 0;
      const { fm, body } = parsePost(await r.text());
      return { ...p, fm, body };
    } catch (e) {
      return { ...p, fm: { title: p.slug, date: '' }, body: `This entry could not be read from \`writing/${p.slug}.md\`. Open this notebook through a web server (\`python3 -m http.server\`), not as a file.`, failed: true };
    }
  }));
}

async function build() {
  const book = [];   // {kind, ...}
  book.push({ kind: 'cover' }, { kind: 'inside' });
  book.push({ kind: 'owner' });
  book.push({ kind: 'index-l' }, { kind: 'index-r' });
  ANCHOR.index = 3;

  for (const sec of C.sections) {
    let blocks = sec.blocks || [];
    if (sec.posts) {
      const posts = await loadPosts(sec);
      sec.items = [];
      blocks = [];
      posts.forEach((p, i) => {
        const id = 'post-' + p.slug;
        sec.items.push({ id, title: p.fm.title, meta: p.fm.date ? longDate(p.fm.date) : '' });
        if (i) blocks.push({ t: 'break' });
        blocks.push({ t: 'anchor', id });
        if (p.fm.date) blocks.push({ t: 'date', text: fmtDate(p.fm.date) });
        blocks.push({ t: 'meta', text: [p.fm.date && longDate(p.fm.date), p.fm.category, p.fm.reading_time].filter(Boolean).join(' · ') });
        blocks.push({ t: 'h1', text: p.fm.title });
        if (p.fm.dek) blocks.push({ t: 'dek', text: p.fm.dek });
        if (p.sketch) blocks.push({ t: 'sketch', ...p.sketch });
        blocks.push(...mdBlocks(p.body));
        blocks.push({ t: 'end', text: 'L.' });
      });
    }
    blocks = blocks.flatMap(b => b.t === 'md' ? mdBlocks(b.text) : [b]);
    // leave a blank line before each CV entry, except straight under a heading
    blocks = blocks.flatMap((b, i) => (b.t === 'job' && i && !['h2', 'anchor'].includes(blocks[i - 1].t)) ? [{ t: 'gap', n: 1 }, b] : [b]);
    if (book.length % 2) book.push({ kind: 'blank' });          // sections open on a right-hand page
    ANCHOR[sec.id] = book.length;
    book.push({ kind: 'section', sec });
    for (const pg of paginate(blocks)) {
      pg.anchors.forEach(a => { ANCHOR[a] = book.length; });
      book.push({ kind: 'paper', pg });
    }
  }
  book.push({ kind: 'blank', note: 'notes —' });
  book.push({ kind: 'blank' });
  if (book.length % 2) book.push({ kind: 'blank' });
  book.push({ kind: 'inside-back' }, { kind: 'back' });
  N = book.length / 2;

  const paperCount = book.length - 4;
  const num = i => i - 1;          // first paper page (index 2) is page 1
  const pref = id => ANCHOR[id] != null ? num(ANCHOR[id]) : '';
  const entry = (id, title, meta, cls = '') => `<a class="ix ${cls}" data-id="${id}" href="#${id}"><span class="ix-t">${title}</span>${meta ? `<span class="ix-m">${meta}</span>` : ''}<span class="ix-dots"></span><span class="ix-p">${pref(id)}</span></a>`;

  PAGES = book.map((b, i) => {
    switch (b.kind) {
      case 'cover': return coverHTML();
      case 'inside': return insideCoverHTML();
      case 'inside-back': return insideBackHTML(paperCount);
      case 'back': return backCoverHTML();
      case 'owner': {
        const o = C.owner;
        return paperHTML({ num: num(i), date: '', cls: 'owner', html: `
          <div class="b" style="height:${L}px"><div class="meta">this notebook belongs to</div></div>
          <div class="b" style="height:${2 * L}px"><h1>${esc(o.name)}</h1></div>
          <div class="b" style="height:${L}px"><div class="meta">${esc(o.role)} · ${esc(o.place)}</div></div>
          <div class="b own-split" style="height:${7 * L}px">
            ${blockHTML({ t: 'photo', lines: 7, src: o.portrait, caption: 'me, 2026', tilt: -2.2, small: true })}
            <p>${inline(o.hello)}</p>
          </div>
          <div class="b" style="height:${L}px"></div>
          <div class="b" style="height:${3 * L}px"><div class="links"><div class="meta">if found, return to</div><div>→ ${link('github.com/LuisFernandoRosa', o.github)}</div><div>→ ${link('linkedin.com/in/luisfernandodarosa', o.linkedin)}</div></div></div>
          <div class="b" style="height:${2 * L}px"><div class="note right"><span>index on the next page ↷</span></div></div>` }, i);
      }
      /* the index: each section heading once, with its entries under it —
         the CV on the left page, everything after it on the right */
      case 'index-l': case 'index-r': {
        const secs = b.kind === 'index-l' ? C.sections.slice(0, 1) : C.sections.slice(1);
        const list = secs.map(s => `<div class="b" style="height:${L}px">${entry(s.id, `<b class="rn">${s.numeral}</b> ${esc(s.title)}`, '', 'sec')}</div>
            ${s.items.map(it => `<div class="b" style="height:${L}px">${entry(it.id, esc(it.title), it.meta || '', 'sub')}</div>`).join('')}`).join(`<div class="b" style="height:${L}px"></div>`);
        return paperHTML({ num: num(i), date: '', html: b.kind === 'index-l' ? `
          <div class="b" style="height:${2 * L}px"><h1>Index</h1></div>
          <div class="b" style="height:${L}px"></div>
          ${list}
          <div class="b" style="height:${L}px"></div>
          <div class="b" style="height:${2 * L}px"><div class="note"><span>the ribbon always brings you back here</span></div></div>` : `
          <div class="b" style="height:${3 * L}px"></div>
          ${list}` }, i);
      }
      case 'section': {
        const s = b.sec;
        return paperHTML({ num: num(i), date: s.date, cls: 'section', html: `
          <div class="b" style="height:${3 * L}px"></div>
          <div class="b sec-head" style="height:${4 * L}px"><span class="sec-n">${s.numeral}</span><h1>${esc(s.title)}</h1></div>
          <div class="b" style="height:${2 * L}px"><div class="meta">${esc(s.subtitle)}</div></div>
          ${s.items.map(it => `<div class="b" style="height:${L}px">${entry(it.id, esc(it.title), '', 'sub')}</div>`).join('')}` }, i);
      }
      case 'blank': return paperHTML({ num: num(i), html: b.note ? `<div class="b" style="height:${L}px"><div class="meta">${b.note}</div></div>` : '' }, i);
      default: return paperHTML({ ...b.pg, num: num(i) }, i);
    }
  });
}

/* ── the stage ─────────────────────────────────────────── */
const book = $('#book'), camera = $('#camera'), stage = $('#stage');
const slotL = $('.slot.left'), slotR = $('.slot.right');
const castL = $('.cast.left'), castR = $('.cast.right');
const leavesEl = $('#leaves'), ribbon = $('#ribbon'), hint = $('#hint');
let cur = 0, busy = false, pending = null, focus = 'R', narrow = false, S = 1;
const INDEX_SPREAD = () => Math.ceil(ANCHOR.index / 2);

const leftOf = s => (s >= 1 ? PAGES[2 * s - 1] : '');
const rightOf = s => (s < N ? PAGES[2 * s] : '');
function setSlot(slot, html) { if (slot._html !== html) { slot._html = html; slot.innerHTML = html; } slot.classList.toggle('empty', !html); }

function stateOf(s) { return s === 0 ? 'closed-front' : s === N ? 'closed-back' : 'open'; }
function cameraX(s) {
  if (s === 0) return 1.5 * W;
  if (s === N) return .5 * W;
  return narrow ? (focus === 'L' ? .5 * W : 1.5 * W) : W;
}
function layout() {
  const vw = innerWidth, vh = innerHeight;
  narrow = vw < 760 && vw < vh * 1.05;
  S = narrow ? Math.min((vw * .92) / W, (vh * .78) / (H + 90)) : Math.min((vw * .9) / (2 * W + 40), (vh * .82) / (H + 110));
  stage.classList.toggle('narrow', narrow);
  aim(cur, true);
}
function aim(s, instant) {
  const cx = cameraX(s);
  if (instant) book.style.transition = 'none';
  book.style.left = `${-cx}px`;
  book.style.transformOrigin = `${cx}px ${H / 2}px`;
  book.style.transform = `scale(${S}) rotateX(${narrow ? 4 : 9}deg)`;
  if (instant) { void book.offsetWidth; book.style.transition = ''; }
}
function stacks(s) {
  const T = 16;
  book.style.setProperty('--tl', (T * s / N).toFixed(2) + 'px');
  book.style.setProperty('--tr', (T * (N - s) / N).toFixed(2) + 'px');
  $('.stack.left').classList.toggle('none', s === 0);
  $('.stack.right').classList.toggle('none', s === N);
}
function settle(s) {
  setSlot(slotL, leftOf(s)); setSlot(slotR, rightOf(s));
  book.dataset.state = stateOf(s);
  stacks(s);
}

/* ── a leaf: nested strips, each hinged on the one before ──
   Many narrow strips + per-strip gradients (shading interpolated
   between neighbours) so the curve reads as one smooth sheet. */
function makeLeaf(li, n, B) {
  const front = PAGES[2 * li], back = PAGES[2 * li + 1];
  const wrap = el('div', 'leafwrap'), leaf = el('div', 'leaf');
  wrap.append(leaf);
  const sw = W / n, strips = [];
  let parent = leaf;
  for (let i = 0; i < n; i++) {
    const st = el('div', 'strip');
    st.style.cssText = `left:${i ? sw : 0}px;width:${sw}px`;
    const f = el('div', 'face front', `<div class="clip" style="left:${-i * sw}px">${front}</div><i class="sh"></i>`);
    const b = el('div', 'face back', `<div class="clip" style="left:${-(W - (i + 1) * sw)}px">${back}</div><i class="sh"></i>`);
    st.append(f, b); parent.append(st); parent = st;
    strips.push({ st, fs: f.lastChild, bs: b.lastChild });
  }
  leavesEl.append(wrap);
  return { wrap, leaf, strips, n, B, abs: new Float32Array(n) };
}
const smooth = t => t * t * (3 - 2 * t);
const easeIO = t => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeSine = t => -(Math.cos(Math.PI * t) - 1) / 2;
const RAD = Math.PI / 180;
/* light comes from the viewer and a little from the left */
const darkFront = a => .5 * (1 - clamp(Math.cos(a * RAD) * .93 - Math.sin(a * RAD) * .3, 0, 1));
const darkBack = a => .46 * (1 - clamp(-Math.cos(a * RAD) * .93 - Math.sin(a * RAD) * .3, 0, 1));

/* p: 0 = lying on the right, 1 = lying on the left. The free edge leads,
   and the bottom corner leads a little more (a conical curl). */
function poseLeaf(lf, p, dir) {
  const { strips, n, B, abs } = lf;
  const pe = easeSine(p), arc = Math.sin(Math.PI * pe);
  for (let i = 0; i < n; i++) {
    const s = (i + .5) / n;
    let f;
    if (dir > 0) f = clamp(pe * (1 + B) - B * (1 - s), 0, 1);
    else f = 1 - clamp((1 - pe) * (1 + B) - B * (1 - s), 0, 1);
    abs[i] = -180 * (B > 0 ? smooth(f) : easeIO(f));
  }
  const twist = n > 1 ? (dir > 0 ? -1 : 1) * arc * (5.5 / n) : 0;   // degrees per strip
  let prev = 0, x = 0;
  for (let i = 0; i < n; i++) {
    const a = abs[i];
    strips[i].st.style.transform = `rotateY(${(a - prev).toFixed(3)}deg)${twist ? ` rotateZ(${twist.toFixed(3)}deg)` : ''}`;
    prev = a;
    const aL = i ? (abs[i - 1] + a) / 2 : a, aR = i < n - 1 ? (a + abs[i + 1]) / 2 : a;
    strips[i].fs.style.background = `linear-gradient(90deg,rgba(14,10,4,${darkFront(aL).toFixed(3)}),rgba(14,10,4,${darkFront(aR).toFixed(3)}))`;
    strips[i].bs.style.background = `linear-gradient(90deg,rgba(14,10,4,${darkBack(aR).toFixed(3)}),rgba(14,10,4,${darkBack(aL).toFixed(3)}))`;
    x += (W / n) * Math.cos(a * RAD);
  }
  /* the sheet rides up off the block while it travels */
  lf.leaf.style.transform = `translateZ(${(arc * 14).toFixed(2)}px)`;
  return { x, lift: Math.abs(Math.sin(prev * RAD)) };
}

function cast(x, lift) {
  if (x >= 0) {
    castR.style.cssText = `opacity:${(lift * .55).toFixed(3)};left:${(W + Math.max(0, x) - 10).toFixed(1)}px;width:${(30 + 110 * lift).toFixed(1)}px`;
    castL.style.opacity = 0;
  } else {
    castL.style.cssText = `opacity:${(lift * .55).toFixed(3)};left:${(W + x - (20 + 110 * lift)).toFixed(1)}px;width:${(30 + 110 * lift).toFixed(1)}px`;
    castR.style.opacity = 0;
  }
}

/* ── turning ───────────────────────────────────────────── */
function turnTo(target, nextFocus) {
  target = clamp(target, 0, N);
  if (busy) { pending = [target, nextFocus]; return; }
  if (target === cur) { if (nextFocus && nextFocus !== focus) { focus = nextFocus; aim(cur); } else kick(); return; }
  busy = true; hideHint();
  const dir = Math.sign(target - cur), count = Math.abs(target - cur);
  const a = dir > 0 ? cur : cur - 1, z = dir > 0 ? target - 1 : target;
  const m = Math.min(count, 7), ids = [];
  for (let k = 0; k < m; k++) { const v = Math.round(a + (z - a) * (m === 1 ? 0 : k / (m - 1))); if (!ids.includes(v)) ids.push(v); }
  const single = ids.length === 1;
  const dur = reduced ? 260 : single ? (ids[0] === 0 || ids[0] === N - 1 ? 1150 : 1050) : 760;
  const gap = single ? 0 : Math.min(150, 1000 / ids.length);

  if (nextFocus) focus = nextFocus;
  if (dir > 0) setSlot(slotR, rightOf(target)); else setSlot(slotL, leftOf(target));
  if (target === 0 || target === N) book.dataset.state = stateOf(target);   // closing: shrink now; opening: on landing
  aim(target);

  const leaves = ids.map((li, k) => {
    const cover = li === 0 || li === N - 1;          // card bends a little; paper a lot
    const lf = makeLeaf(li, cover ? 12 : single ? 48 : 14, cover ? .12 : .55);
    lf.li = li; lf.k = k; lf.start = k * gap; lf.done = false;
    lf.wrap.style.zIndex = 100 - k;
    poseLeaf(lf, dir > 0 ? 0 : 1, dir);
    return lf;
  });
  kick();
  const t0 = performance.now();
  const frame = now => {
    const t = now - t0;
    let shadow = null, all = true;
    for (const lf of leaves) {
      if (lf.done) continue;
      const u = clamp((t - lf.start) / dur, 0, 1);
      const p = dir > 0 ? u : 1 - u;
      const r = poseLeaf(lf, p, dir);
      if (u > 0 && u < 1 && (!shadow || r.lift > shadow.lift)) shadow = r;
      if ((dir > 0 && p > .5) || (dir < 0 && p < .5)) lf.wrap.style.zIndex = 200 + lf.k;
      if (u >= 1) {
        lf.done = true; lf.wrap.remove();
        if (dir > 0) { setSlot(slotL, PAGES[2 * lf.li + 1]); stacks(lf.li + 1); }
        else { setSlot(slotR, PAGES[2 * lf.li]); stacks(lf.li); }
      } else all = false;
    }
    if (shadow) cast(shadow.x, shadow.lift); else { castL.style.opacity = 0; castR.style.opacity = 0; }
    if (!all) return requestAnimationFrame(frame);
    cur = target; settle(cur); busy = false;
    castL.style.opacity = 0; castR.style.opacity = 0;
    announce();
    if (pending) { const [pt, pf] = pending; pending = null; turnTo(pt, pf); }
  };
  requestAnimationFrame(frame);
}

function forward() {
  if (narrow && cur >= 1 && cur < N && focus === 'L') { focus = 'R'; aim(cur); return; }
  if (cur >= N) return;
  turnTo(cur + 1, 'L');
}
function backward() {
  if (narrow && cur >= 1 && cur < N && focus === 'R' && cur !== N) { focus = 'L'; aim(cur); return; }
  if (cur <= 0) return;
  turnTo(cur - 1, 'R');
}
function gotoId(id) {
  const p = ANCHOR[id];
  if (p == null) return;
  turnTo(Math.ceil(p / 2), p % 2 ? 'L' : 'R');
}
function toIndex() { turnTo(INDEX_SPREAD(), 'L'); }

function kick() {
  ribbon.classList.remove('kick'); void ribbon.offsetWidth; ribbon.classList.add('kick');
}
function hideHint() { hint.classList.add('gone'); }
function announce() {
  const live = $('#live');
  live.textContent = cur === 0 ? 'Notebook closed.' : cur === N ? 'Back cover.' : `Pages ${2 * cur - 2} and ${2 * cur - 1}.`;
}

/* ── input ─────────────────────────────────────────────── */
let swallow = false;
stage.addEventListener('click', e => {
  if (swallow) { swallow = false; return; }
  const a = e.target.closest('a');
  if (a) {
    if (a.classList.contains('goto') || a.classList.contains('ix')) { e.preventDefault(); gotoId(a.dataset.id); }
    return;  // external links open normally
  }
  if (e.target.closest('#ribbon')) { toIndex(); return; }
  if (narrow) {
    if (cur === 0) forward();
    else if (cur === N) backward();
    else if (e.clientX < innerWidth * .28) backward(); else forward();
    return;
  }
  if (e.target.closest('.slot.right')) forward();
  else if (e.target.closest('.slot.left')) backward();
});
let tx = null, ty = 0;
stage.addEventListener('touchstart', e => { tx = e.touches[0].clientX; ty = e.touches[0].clientY; }, { passive: true });
stage.addEventListener('touchend', e => {
  if (tx == null) return;
  const dx = e.changedTouches[0].clientX - tx, dy = e.changedTouches[0].clientY - ty;
  tx = null;
  if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.3) { swallow = true; setTimeout(() => (swallow = false), 400); dx < 0 ? forward() : backward(); }
});
addEventListener('keydown', e => {
  if (mode !== 'dom') return;
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if (['ArrowRight', 'PageDown', ' '].includes(e.key)) { e.preventDefault(); forward(); }
  else if (['ArrowLeft', 'PageUp'].includes(e.key)) { e.preventDefault(); backward(); }
  else if (e.key === 'i' || e.key === 'I' || e.key === 'Home') toIndex();
});
addEventListener('resize', () => { if (mode === 'dom') layout(); });

/* ── go ────────────────────────────────────────────────────
   After the pages are built, the 3D renderer (book3d.js) may claim
   the book. If it can't (no WebGL, blocked CDN, ?flat in the URL),
   this flat CSS version runs instead. */
let mode = null;
function startDOM() {
  layout();
  settle(0);
  announce();
  hint.textContent = 'Click the cover to open';
  document.body.classList.add('ready', 'flat');
  const deep = decodeURIComponent(location.hash.slice(1));   // /#post-<slug> opens at that page
  if (ANCHOR[deep] != null) setTimeout(() => gotoId(deep), 400);
}
(async () => {
  try {
    await Promise.all(['300 21px Kalam', '400 21px Kalam', '500 26px Caveat', '600 40px "Cormorant Garamond"', '500 13px "Zen Kaku Gothic New"', '700 13px "Zen Kaku Gothic New"'].map(f => document.fonts.load(f)));
    await document.fonts.ready;
  } catch (e) { /* fonts are optional; layout still works */ }
  await build();
  window.NB = {
    W, H, get N() { return N; }, get PAGES() { return PAGES; }, ANCHOR,
    indexSpread: INDEX_SPREAD,
    claim() { if (mode) return false; mode = '3d'; return true; },
    fallback() { if (mode) return; mode = 'dom'; startDOM(); },
  };
  if (/[?&]flat\b/.test(location.search) || !window.WebGLRenderingContext) { NB.fallback(); return; }
  dispatchEvent(new Event('nb:built'));
  setTimeout(() => NB.fallback(), 12000);
})();
})();
