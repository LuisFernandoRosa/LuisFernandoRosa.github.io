# CLAUDE.md

Personal website + blog for Luis Fernando da Rosa. Since Dec 2026 the site
**is a notebook**: a 3D A6 paper notebook (kraft cover, black cloth spine,
7 mm ruled pages, a fabric ribbon) that opens on the homepage and is turned
page by page. CV, projects and blog are written inside it.

## The rules (never violate)

1. **The notebook is the interface.** No menus or panels floating over it;
   navigation is turning pages, the index, and the ribbon.
2. **It has to look like paper, not like a website.** Hand-lettered type on
   ruled lines, pen sketches, taped-in photos, stickers. No UI chrome on pages.
3. **It has to survive a bad post.** This exists to be written in, not admired:
   content is plain data in `notebook/content.js` and Markdown in `writing/`.

## Where things live

    index.html                 the homepage: the notebook's page shell
    notebook/content.js        EVERYTHING written in the notebook (CV, projects, blog list)
    notebook/notebook.js       lays content onto pages; also the flat CSS fallback
    notebook/book3d.js         the real 3D book (three.js / WebGL)
    notebook/notebook.css      paper, ink, typography, page components
    notebook/img/              images used on pages
    writing/<slug>.md          blog posts (the notebook reads these)
    writing/<slug>.html        redirect stubs → /#post-<slug> (keep old post links working)
    assets/                    portrait, icons, résumé PDF
    cv.html                    redirect stub → / (keeps old links working)

The notebook is the **only** site. There is no second "plain" version of any
page; old URLs are no-JS redirect stubs into the notebook. `/#post-<slug>`
(or any anchor id) opens the book at that page.

- **Content →** `notebook/content.js`. Its header documents every block type
  (`h1`, `p`, `job`, `sketch`, `photo`, `stickers`, `gap`, `break`, …). You never
  place anything on a page by hand: the engine paginates onto 18 ruled lines
  per page, keeps headings with what follows, and opens each section on a
  right-hand page. Paths in it resolve from the site root.
- **Look (paper, ink, fonts, stickers) →** `notebook/notebook.css` `:root`.
  Changing a font means the `:root` variable **and** the Google Fonts `<link>`
  in `index.html`.
- **The 3D book (geometry, lighting, page turns) →** `notebook/book3d.js`.
  Read the comments before touching the turn: a turning sheet must start and
  land vertex-for-vertex on the page block, sit on top of whichever stack it
  leans over, and follow the same shadow rules as the block — every one of
  those was a visible glitch once.
- **Analytics →** a GoatCounter pixel (`<img>`, no JS) at the bottom of each
  page's `<body>`. Dashboard: <https://luisfernandorosa.goatcounter.com> —
  private, and stays that way. Every page needs its **own** `?p=` matching its
  URL, or they all collapse into one row. The homepage is `?p=/`.

## JavaScript

The homepage uses JavaScript — a book whose pages bend, flip in runs and move
a ribbon can't be done in CSS. three.js is loaded from jsDelivr through an
import map, **pinned to 0.170.0**. If WebGL or the CDN fails, the page falls
back on its own to the flat CSS version in `notebook.js`; add `?flat` to the
URL to force it. The redirect stubs and the analytics pixel stay JS-free.

Debug switches (do nothing unless set): `?slow=8` stretches turns 8×;
`?debug` exposes `window.__nb3d`; in the console `__nbSlow = n` changes turn
speed live and `__nbHold = 0..1` freezes a turn at that point.

## Run it

No build step, no dependencies — but it needs an HTTP server (the notebook
reads `writing/*.md`, which browsers won't load from `file://`):

    python3 -m http.server 8000

## Add a blog post

Write the post in Markdown and hand it over.

1. Keep it as `writing/<slug>.md` with front matter (`title`, `slug`, `date`,
   `category`, `tags`, `dek`, `reading_time`). The notebook reads it directly.
2. Add `{ slug: '<slug>' }` (optionally with a `sketch`) to the top of the blog
   `posts` list in `notebook/content.js` — newest first. That puts it in the
   notebook and its index.
3. Bump `<lastmod>` on `/` in `sitemap.xml` (hand-maintained).
4. Add it to the `<noscript>` list in `index.html` as `#post-<slug>`, which is
   what crawlers and no-JS readers see.

No HTML page per post: a post exists only in the notebook.

## Crawlers

`robots.txt` allows everything, deliberately — this is written to be read,
quoted, and cited, by people and machines alike. The notebook draws text onto
a canvas, so machines read the site through the `<noscript>` block in
`index.html`, the Markdown in `writing/`, and `sitemap.xml` (absolute
`https://luisfernandorosa.github.io/` URLs). **Adding a custom domain means
rewriting every `<loc>` in the sitemap, the `Sitemap:` line in `robots.txt`,
and the canonical link in `index.html`.**

## Deploy

GitHub Pages serves the repo directly (`.nojekyll`). Target repo:
`LuisFernandoRosa.github.io` (root URL). Push to the default branch = live.

