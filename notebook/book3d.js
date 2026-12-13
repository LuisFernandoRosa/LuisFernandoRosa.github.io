/* ============================================================
   BOOK 3D — the notebook as a real object (WebGL via three.js).
   notebook.js still lays the content out into page HTML; this file
   rasterizes each page (HTML → SVG foreignObject → canvas, fonts
   embedded) and maps it onto real geometry:
     · a page block with thickness, edges, and pages that curve down
       into the spine when open
     · kraft boards, a cloth spine, a fabric ribbon lying on the table
     · pages that turn as one continuous bending sheet (a conical curl)
     · one key light with soft shadows, a fill, and a contact shadow
   If anything here fails, notebook.js falls back to the flat version.
   ============================================================ */
import * as THREE from 'three';

const start = async () => {
  const NB = window.NB;
  if (!NB) return;
  let engine;
  try {
    engine = await create(NB);
    if (!NB.claim()) { engine.dispose(); return; }
    engine.run();
  } catch (e) {
    console.warn('[notebook] 3D unavailable, using the flat version:', e);
    try { engine && engine.dispose(); } catch (_) { /* ignore */ }
    NB.fallback();
  }
};
if (window.NB) start(); else addEventListener('nb:built', start, { once: true });

async function create(NB) {
  const PX = 0.01;                       // 1 CSS px of the page = 0.01 world units
  const W = NB.W * PX, H = NB.H * PX;    // 5.4 × 7.56
  const T = 0.34;                        // paper block when closed
  const C = 0.016;                       // board thickness
  const G = 0.62, DIP = 0.66;            // how far from the spine pages curve, and how deep
  const CONE = 0.26;                     // how much the bottom corner leads a turn
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const SLOW = +(new URLSearchParams(location.search).get('slow') || 1);   // debug: ?slow=8 stretches turns
  const narrowNow = () => innerWidth < 760 && innerWidth < innerHeight * 1.05;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const smooth = t => t * t * (3 - 2 * t);
  const easeSine = t => -(Math.cos(Math.PI * t) - 1) / 2;
  const lerp = (a, b, t) => a + (b - a) * t;

  /* ── renderer ─────────────────────────────────────────── */
  const host = document.getElementById('gl');
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;      // PCF honours shadow.radius → soft edges
  const maxAniso = renderer.capabilities.getMaxAnisotropy();

  /* ── page rasterizer ──────────────────────────────────── */
  const get = async (url, tries = 3) => {
    for (let k = 1; ; k++) {
      try { const r = await fetch(url); if (!r.ok) throw new Error(r.status); return r; }
      catch (e) { if (k >= tries) throw e; await new Promise(z => setTimeout(z, 300 * k)); }
    }
  };
  const toDataURL = async url => {
    const b = await (await get(url)).blob();
    return new Promise((res, rej) => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.onerror = rej; fr.readAsDataURL(b); });
  };
  async function embedFonts() {
    const link = document.querySelector('link[href*="fonts.googleapis.com/css2"]');
    if (!link) return '';
    const css = await (await get(link.href)).text();
    const blocks = [...css.matchAll(/\/\*\s*([^*]+?)\s*\*\/\s*(@font-face\s*\{[^}]*\})/g)].filter(m => m[1] === 'latin').map(m => m[2]);
    const out = await Promise.all(blocks.map(async b => {
      const m = b.match(/url\(([^)]+)\)/);
      if (!m) return '';
      return b.replace(m[0], `url(${await toDataURL(m[1].replace(/["']/g, ''))})`);
    }));
    return out.join('\n');
  }
  const [FONTS, CSS] = await Promise.all([
    embedFonts(),
    get(new URL('notebook.css', import.meta.url).href).then(r => r.text()).then(t => t.replace(':root{', ':root,.fo{')),
  ]);
  const imgData = {};
  const SCALE = narrowNow() ? 1.6 : 2;

  async function rasterize(i, scale) {
    const div = document.createElement('div');
    div.className = 'fo';
    div.setAttribute('style', 'position:relative;width:540px;height:756px;overflow:hidden');
    div.innerHTML = NB.PAGES[i];
    div.querySelectorAll('.pg').forEach(p => p.classList.add('in3d'));
    for (const im of div.querySelectorAll('img')) {
      const src = new URL(im.getAttribute('src'), location.href).href;
      if (!(src in imgData)) imgData[src] = await toDataURL(src).catch(() => '');
      im.setAttribute('src', imgData[src]);
    }
    const xhtml = new XMLSerializer().serializeToString(div);
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${540 * scale}" height="${756 * scale}" viewBox="0 0 540 756"><foreignObject x="0" y="0" width="540" height="756"><style xmlns="http://www.w3.org/1999/xhtml"><![CDATA[${FONTS}\n${CSS}]]></style>${xhtml}</foreignObject></svg>`;
    const img = new Image();
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    await img.decode();
    const cv = document.createElement('canvas');
    cv.width = Math.round(540 * scale); cv.height = Math.round(756 * scale);
    const ctx = cv.getContext('2d');
    ctx.drawImage(img, 0, 0, cv.width, cv.height);
    ctx.getImageData(0, 0, 1, 1);        // throws if the canvas is tainted → flat fallback
    return cv;
  }

  /* textures: hi-res for pages you read, lo-res for pages that fly past */
  const cache = new Map();    // i → { hi?:Promise, lo?:Promise, tex:{hi,lo} }
  const entry = i => { if (!cache.has(i)) cache.set(i, { tex: {} }); return cache.get(i); };
  function makeTex(cv) {
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = maxAniso;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    return t;
  }
  function tex(i, hi = true) {
    const e = entry(i);
    if (e.hi) return e.hi;
    if (!hi && e.lo) return e.lo;
    const k = hi ? 'hi' : 'lo';
    e[k] = rasterize(i, hi ? SCALE : 0.9).then(cv => (e.tex[k] = makeTex(cv)));
    return e[k];
  }
  const texNow = i => { const e = cache.get(i); return e && (e.tex.hi || e.tex.lo); };
  function evict(keep) {
    if (cache.size < 26) return;
    for (const [i, e] of cache) {
      if (keep.has(i) || !e.tex.hi && !e.tex.lo) continue;
      const far = Math.abs(Math.ceil(i / 2) - cur) > 4;
      if (!far) continue;
      Object.values(e.tex).forEach(t => t.dispose());
      cache.delete(i);
      if (cache.size < 20) break;
    }
  }

  /* links per page, measured from a hidden copy of the page */
  const measure = document.createElement('div');
  measure.id = 'raster';
  document.body.append(measure);
  const linkCache = {};
  function linksOf(i) {
    if (linkCache[i]) return linkCache[i];
    measure.innerHTML = NB.PAGES[i];
    const base = measure.getBoundingClientRect();
    return (linkCache[i] = [...measure.querySelectorAll('a')].map(a => {
      const r = a.getBoundingClientRect();
      return { x: r.left - base.left, y: r.top - base.top, w: r.width, h: r.height,
        id: a.dataset.id, href: a.getAttribute('href'),
        internal: a.classList.contains('goto') || a.classList.contains('ix') };
    }));
  }
  const textOf = i => { if (i < 0) return ''; measure.innerHTML = NB.PAGES[i]; return measure.textContent.replace(/\s+/g, ' ').trim(); };

  /* ── procedural material textures ─────────────────────── */
  const canvas = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); return c; };
  const noise = (ctx, w, h, amt) => {
    const d = ctx.getImageData(0, 0, w, h);
    for (let k = 0; k < d.data.length; k += 4) { const n = (Math.random() - .5) * amt; d.data[k] += n; d.data[k + 1] += n; d.data[k + 2] += n * .8; }
    ctx.putImageData(d, 0, 0);
  };
  const repeatTex = (cv, srgb = true) => { const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = maxAniso; return t; };

  const kraftTex = repeatTex(canvas(512, 512, (x, w, h) => {
    x.fillStyle = '#b08a5f'; x.fillRect(0, 0, w, h); noise(x, w, h, 26);
    for (let k = 0; k < 900; k++) { x.fillStyle = Math.random() < .8 ? 'rgba(250,240,220,.7)' : 'rgba(60,40,20,.5)'; x.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random(), 1 + Math.random()); }
  }));
  /* paper edges: one line per sheet, slightly uneven */
  const edgeCanvas = canvas(64, 128, (x, w, h) => {
    for (let y = 0; y < h; y++) {
      const l = y % 2 ? 214 + Math.random() * 10 : 236 + Math.random() * 8;
      x.fillStyle = `rgb(${l},${l - 5},${l - 17})`; x.fillRect(0, y, w, 1);
    }
    noise(x, w, h, 8);
  });
  const clothTex = repeatTex(canvas(128, 128, (x, w, h) => {
    x.fillStyle = '#1c1c1e'; x.fillRect(0, 0, w, h);
    for (let k = 0; k < w; k += 3) { x.fillStyle = 'rgba(255,255,255,.05)'; x.fillRect(k, 0, 1, h); x.fillStyle = 'rgba(0,0,0,.35)'; x.fillRect(0, k, w, 1); }
    noise(x, w, h, 10);
  }));
  clothTex.repeat.set(2, 14);
  const ribbonTex = repeatTex(canvas(64, 256, (x, w, h) => {
    x.fillStyle = '#3e8d7e'; x.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 2) { x.fillStyle = 'rgba(0,0,0,.12)'; x.fillRect(0, y, w, 1); }
    for (let k = 0; k < w; k += 4) { x.fillStyle = 'rgba(255,255,255,.06)'; x.fillRect(k, 0, 1, h); }
    const g = x.createLinearGradient(0, 0, w, 0);
    g.addColorStop(0, 'rgba(0,0,0,.25)'); g.addColorStop(.5, 'rgba(255,255,255,.08)'); g.addColorStop(1, 'rgba(0,0,0,.25)');
    x.fillStyle = g; x.fillRect(0, 0, w, h);
  }));
  const ribbonAlpha = new THREE.CanvasTexture(canvas(64, 256, (x, w, h) => {
    x.fillStyle = '#fff'; x.fillRect(0, 0, w, h);
    x.fillStyle = '#000'; x.beginPath(); x.moveTo(0, 0); x.lineTo(w, 0); x.lineTo(w / 2, 20); x.closePath(); x.fill();
  }));
  const contactTex = new THREE.CanvasTexture(canvas(256, 256, (x, w, h) => {
    x.filter = 'blur(22px)'; x.fillStyle = 'rgba(0,0,0,.95)'; x.fillRect(44, 44, w - 88, h - 88);
  }));

  /* ── scene ────────────────────────────────────────────── */
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(24, 1, 0.5, 200);
  scene.add(new THREE.HemisphereLight(0xfff6ea, 0x40372e, 1.35));
  const key = new THREE.DirectionalLight(0xfff1de, 2.5);
  key.position.set(-5.5, 5, 12);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8, near: 1, far: 40 });
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.02;
  key.shadow.radius = 7;
  key.shadow.blurSamples = 16;
  scene.add(key, key.target);
  const fill = new THREE.DirectionalLight(0xdfe8ff, 0.45);
  fill.position.set(8, -3, 6);
  scene.add(fill);

  const ground = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), new THREE.ShadowMaterial({ opacity: 0.42 }));
  ground.receiveShadow = true;
  scene.add(ground);
  const contact = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: 0x000000, alphaMap: contactTex, transparent: true, opacity: .6, depthWrite: false }));
  contact.position.z = 0.0008;
  scene.add(contact);

  const book = new THREE.Group();
  scene.add(book);

  /* a (nx × ny) grid: u across 0..1, v bottom→top 0..1, facing +z */
  function grid(nx, ny) {
    const g = new THREE.BufferGeometry();
    const n = (nx + 1) * (ny + 1);
    const uv = new Float32Array(n * 2), idx = [];
    for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const k = j * (nx + 1) + i; uv[2 * k] = i / nx; uv[2 * k + 1] = j / ny; }
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1;
      idx.push(a, b, d, a, d, c);
    }
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.userData = { nx, ny };
    return g;
  }
  const profile = (d, t, dip) => t * (1 - dip * DIP * Math.max(0, 1 - d / G) ** 2);
  const slope = (d, t, dip) => (d < G ? t * dip * DIP * 2 * (1 - d / G) / G : 0);

  /* one side of the open book: page block + board */
  /* the block's top casts like a turning sheet does (both faces), so the crease
     is shaded the same before, during and after a turn */
  const paperMat = () => new THREE.MeshStandardMaterial({ roughness: 0.92, metalness: 0, shadowSide: THREE.DoubleSide });
  const edgeMat = () => { const t = repeatTex(edgeCanvas); return new THREE.MeshStandardMaterial({ map: t, roughness: 0.95, side: THREE.DoubleSide }); };
  const kraftMat = new THREE.MeshStandardMaterial({ map: kraftTex, roughness: 0.86 });
  const NXT = 80;
  function makeSide(sgn) {
    const g = new THREE.Group();
    const top = new THREE.Mesh(grid(NXT, 1), paperMat());
    const eB = new THREE.Mesh(grid(NXT, 1), edgeMat());
    const eT = new THREE.Mesh(grid(NXT, 1), eB.material);
    const eO = new THREE.Mesh(grid(1, 1), edgeMat());
    const board = new THREE.Mesh(new THREE.BoxGeometry(W + .01, H + .01, C), kraftMat);
    board.position.set(sgn * (W / 2 + .005), 0, C / 2);
    [top, eB, eT, eO, board].forEach(m => { m.castShadow = true; m.receiveShadow = true; g.add(m); });
    book.add(g);
    const side = { g, top, eB, eT, eO, board, sgn, t: 0, page: -1 };
    side.update = (t, dip) => {
      side.t = t;
      const nx = NXT;
      const P = top.geometry.attributes.position.array, B = eB.geometry.attributes.position.array, Tt = eT.geometry.attributes.position.array;
      for (let i = 0; i <= nx; i++) {
        const u = i / nx, d = sgn > 0 ? u * W : (1 - u) * W, x = sgn * d, z = C + profile(d, t, dip);
        for (let j = 0; j <= 1; j++) {
          const k = (j * (nx + 1) + i) * 3;
          P[k] = x; P[k + 1] = -H / 2 + j * H; P[k + 2] = z;
          B[k] = x; B[k + 1] = -H / 2; B[k + 2] = j ? z : C;
          Tt[k] = x; Tt[k + 1] = H / 2; Tt[k + 2] = j ? z : C;
        }
      }
      const O = eO.geometry.attributes.position.array;
      [[0, 0], [1, 0], [0, 1], [1, 1]].forEach(([i, j], n) => { O[n * 3] = sgn * W; O[n * 3 + 1] = -H / 2 + i * H; O[n * 3 + 2] = j ? C + t : C; });
      [top, eB, eT, eO].forEach(m => { m.geometry.attributes.position.needsUpdate = true; m.geometry.computeVertexNormals(); m.geometry.computeBoundingSphere(); m.geometry.computeBoundingBox(); });
      const rep = Math.max(.15, t / T * NB.N / 64);
      eB.material.map.repeat.set(1, rep); eO.material.map.repeat.set(1, rep);
      const show = t > 0.0005;
      [eB, eT, eO].forEach(m => (m.visible = show));
    };
    side.show = page => {
      side.page = page;
      g.visible = page >= 0;
      if (page >= 0) { const tx = texNow(page); if (top.material.map !== tx) { top.material.map = tx; top.material.needsUpdate = true; } }
    };
    return side;
  }
  const R = makeSide(1), L = makeSide(-1);
  if (SLOW !== 1 || /[?&]debug\b/.test(location.search)) window.__nb3d = { R, L, renderer, scene, camera, key, contact, get leaves() { return leaves; }, poseLeaf, get view() { return view; }, get cur() { return cur; } };

  /* cloth spine: a strip of cloth that always joins the two covers' hinges.
     Closed, the hinges sit one block-thickness apart and the cloth bulges into a
     half-round; as a cover swings the top hinge travels with it, and open flat
     the hinges meet and the cloth lies flat under the gutter. Because it is
     reshaped every frame from the cover itself, it never pops in or out. */
  const spineMat = new THREE.MeshStandardMaterial({ map: clothTex, roughness: 0.8, side: THREE.DoubleSide });
  const NS = 28;
  const spine = new THREE.Mesh(grid(NS, 1), spineMat);
  spine.castShadow = true;
  spine.frustumCulled = false;
  book.add(spine);
  /* a: the hinge of the board lying flat, b: the hinge of the other board, sgn: side the cloth bulges to */
  function shapeSpine(ax, az, bx, bz, sgn) {
    const mx = (ax + bx) / 2, mz = (az + bz) / 2, hx = (bx - ax) / 2, hz = (bz - az) / 2;
    const r = Math.hypot(hx, hz);
    let nx = -hz, nz = hx; const l = Math.hypot(nx, nz) || 1; nx /= l; nz /= l;
    if (nx * sgn < 0) { nx = -nx; nz = -nz; }
    const P = spine.geometry.attributes.position.array;
    for (let i = 0; i <= NS; i++) {
      const th = Math.PI * i / NS, c = Math.cos(th), sn = Math.sin(th);
      const x = mx - hx * c + nx * r * sn, z = mz - hz * c + nz * r * sn;
      for (let j = 0; j <= 1; j++) {
        const k = (j * (NS + 1) + i) * 3;
        P[k] = x; P[k + 1] = -H / 2 - .005 + j * (H + .01); P[k + 2] = z;
      }
    }
    spine.geometry.attributes.position.needsUpdate = true;
    spine.geometry.computeVertexNormals();
    spine.visible = r > C * .6;             // open flat it is a sliver under the gutter
  }
  /* closed (or open) at rest */
  function restSpine(s) {
    if (s === 0) shapeSpine(0, -.001, 0, T + 2 * C - .001, -1);
    else if (s === N) shapeSpine(0, -.001, 0, T + 2 * C - .001, 1);
    else spine.visible = false;
  }
  /* while a cover turns: from the flat board's hinge to the moving cover's hinge */
  function followSpine(lf) {
    const P = lf.geo.attributes.position.array;
    const front = lf.li === 0, open = front ? lf.p : 1 - lf.p;     // 0 = closed, 1 = flat open
    if (open > .995) { spine.visible = false; return; }
    shapeSpine(0, -.001, P[0], P[2] - lf.lift + C * (1 - open) - .001, front ? -1 : 1);
  }

  /* ── the ribbon: fabric strip from the gutter to the table ── */
  const RK = 56;
  const ribbonGeo = grid(1, RK);
  const ribbon = new THREE.Mesh(ribbonGeo, new THREE.MeshPhysicalMaterial({
    map: ribbonTex, alphaMap: ribbonAlpha, alphaTest: 0.5, side: THREE.DoubleSide,
    roughness: 0.55, sheen: 1, sheenColor: new THREE.Color(0xa8e6d6), sheenRoughness: 0.45,
  }));
  ribbon.castShadow = true; ribbon.receiveShadow = true;
  book.add(ribbon);
  const ribbonHit = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 1.5), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false }));
  book.add(ribbonHit);
  const rib = { x: 0.24, amp: 0, phase: 0 };
  function updateRibbon(time) {
    const zE = C + Math.min(R.g.visible ? R.t : 9, L.g.visible ? L.t : 9) * (1 - DIP * view.dip) * .6 + .004;
    const x0 = rib.x, wob = rib.amp * Math.sin(time * 5.2 + rib.phase), drift = 0.035 * Math.sin(time * 0.6);
    const pts = [
      new THREE.Vector3(x0, -H / 2 + .05, zE),
      new THREE.Vector3(x0, -H / 2 - .03, zE * .85),
      new THREE.Vector3(x0 + .005, -H / 2 - .13, .006),
      new THREE.Vector3(x0 + .03 + wob * .4, -H / 2 - .45, .004),
      new THREE.Vector3(x0 + .02 + wob * .8 + drift * .5, -H / 2 - .85, .004),
      new THREE.Vector3(x0 + .07 + wob + drift, -H / 2 - 1.25, .004),
    ];
    const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
    const P = ribbonGeo.attributes.position.array, w = 0.09;
    for (let k = 0; k <= RK; k++) {
      const p = curve.getPoint(k / RK), tg = curve.getTangent(k / RK);
      let sx = -tg.y, sy = tg.x; const l = Math.hypot(sx, sy) || 1; sx /= l; sy /= l;
      if (Math.hypot(tg.x, tg.y) < .05) { sx = 1; sy = 0; }
      for (let i = 0; i <= 1; i++) {
        const n = (k * 2 + i) * 3, s = i ? w : -w;
        P[n] = p.x + sx * s; P[n + 1] = p.y + sy * s; P[n + 2] = p.z;
      }
    }
    /* uv: v runs from the tip (0) to the gutter (1) so the V-cut sits at the tail end */
    const UV = ribbonGeo.attributes.uv.array;
    for (let k = 0; k <= RK; k++) for (let i = 0; i <= 1; i++) { UV[(k * 2 + i) * 2] = i; UV[(k * 2 + i) * 2 + 1] = 1 - k / RK; }
    ribbonGeo.attributes.uv.needsUpdate = true;
    ribbonGeo.attributes.position.needsUpdate = true;
    ribbonGeo.computeVertexNormals(); ribbonGeo.computeBoundingSphere();
    ribbonHit.position.set(x0 + .04, -H / 2 - .7, .01);
  }

  /* ── leaves: the sheet that turns ─────────────────────── */
  const leaves = [];
  function makeLeaf(li, nx, ny, B, front, back) {
    const geo = grid(nx, ny);
    const bgeo = new THREE.BufferGeometry();
    bgeo.setAttribute('position', geo.attributes.position);
    bgeo.setIndex(geo.index);
    const buv = geo.attributes.uv.array.slice();
    for (let k = 0; k < buv.length; k += 2) buv[k] = 1 - buv[k];          // mirrored: the back is read from the other side
    bgeo.setAttribute('uv', new THREE.BufferAttribute(buv, 2));
    const fm = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: front, roughness: .92, side: THREE.FrontSide, shadowSide: THREE.DoubleSide }));
    const bm = new THREE.Mesh(bgeo, new THREE.MeshStandardMaterial({ map: back, roughness: .92, side: THREE.BackSide }));
    /* the sheet casts and takes shadow exactly like the block's top (same
       shadowSide, same receive), so nothing changes in shade when one is swapped
       for the other at the start and end of a turn */
    fm.castShadow = true; fm.receiveShadow = true; bm.receiveShadow = true;
    fm.frustumCulled = bm.frustumCulled = false;
    const g = new THREE.Group(); g.add(fm, bm); book.add(g);
    const lf = { li, g, geo, bgeo, fm, bm, nx, ny, B, phi: new Float32Array(nx + 1) };
    leaves.push(lf);
    return lf;
  }
  function dropLeaf(lf) {
    book.remove(lf.g);
    lf.geo.dispose(); lf.bgeo.dispose(); lf.fm.material.dispose(); lf.bm.material.dispose();
    leaves.splice(leaves.indexOf(lf), 1);
  }
  /* p: 0 = lying on the right, 1 = lying on the left */
  function poseLeaf(lf, p, dir) {
    const { nx, ny, B, phi } = lf, du = W / nx;
    const pe = easeSine(p), arc = Math.sin(Math.PI * pe), dip = view.dip;
    const tR = lf.tR, tL = lf.tL;                // where this sheet lies on each side
    const P = lf.geo.attributes.position.array;
    const lift = 0.0025;
    lf.p = p; lf.lift = lift;
    for (let j = 0; j <= ny; j++) {
      const v = j / ny, y = -H / 2 + v * H, cone = CONE * (0.5 - v) * arc;
      /* how far each column has turned (0 = flat on the right, 1 = flat on the left) */
      for (let i = 0; i <= nx; i++) {
        const s = clamp(i / nx + cone, 0, 1.2);
        phi[i] = dir > 0 ? smooth(clamp(pe * (1 + B) - B * (1 - s), 0, 1))
                         : 1 - smooth(clamp((1 - pe) * (1 + B) - B * (1 - s), 0, 1));
      }
      /* walk out from the spine. Each column's step is as long as the block's
         surface over that column (the paper is stretched over the gutter slope),
         so a sheet at rest lands vertex-for-vertex on the block: same x, same
         texture, nothing slides when the sheet is swapped for the block. */
      const f0 = phi[0];
      /* the hinge sits on top of whichever stack the sheet is leaning over and
         changes over only while the sheet stands upright, so it never dips into
         a block (that let a sliver of page show beside the spine) — opening or closing */
      const fh = smooth(clamp((f0 - .4) / .2, 0, 1));
      let x = 0, z = C + lerp(tR, tL, fh) * (1 - DIP * dip) + lift;
      for (let i = 0; i <= nx; i++) {
        if (i) {
          const f = (phi[i] + phi[i - 1]) / 2, dm = (i - .5) * du;
          const sR = slope(dm, tR, dip), sL = slope(dm, tL, dip);
          const a = Math.atan(sR), b = Math.PI - Math.atan(sL);
          const m = a + (b - a) * f, len = du * lerp(Math.hypot(1, sR), Math.hypot(1, sL), f);
          x += Math.cos(m) * len; z += Math.sin(m) * len;
        }
        const n = (j * (nx + 1) + i) * 3;
        P[n] = x; P[n + 1] = y; P[n + 2] = z;
      }
    }
    lf.geo.attributes.position.needsUpdate = true;
    lf.geo.computeVertexNormals();
    if (!lf.bgeo.attributes.normal) lf.bgeo.setAttribute('normal', lf.geo.attributes.normal);   // shared, so it follows the curl
    lf.geo.computeBoundingSphere();
  }

  /* ── view state ───────────────────────────────────────── */
  const N = NB.N;
  let cur = 0, busy = false, pending = null, focus = 'R';
  const leftOf = s => (s >= 1 ? 2 * s - 1 : -1);
  const rightOf = s => (s < N ? 2 * s : -1);
  const tLof = s => T * s / N, tRof = s => T * (N - s) / N;
  const view = { cx: W / 2, dist: 30, dip: 0, dipTo: 0, px: 0, py: 0, pxTo: 0, pyTo: 0 };
  let narrow = narrowNow();

  function aimX(s) {
    if (s === 0) return W / 2;
    if (s === N) return -W / 2;
    return narrow ? (focus === 'L' ? -W / 2 : W / 2) : 0;
  }
  function fitDist(s) {
    const open = s > 0 && s < N && !narrow;
    const wNeed = (open ? 2 * W : W) + (narrow ? .25 : .9), hNeed = H + (narrow ? 2.1 : 2.3);
    const t = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    return Math.max(hNeed / 2 / t, wNeed / 2 / (t * camera.aspect));
  }
  let target = { cx: W / 2, dist: 30 };
  function aim(s) { target = { cx: aimX(s), dist: fitDist(s) }; wake(); }

  function settle(s) {
    view.dipTo = (s === 0 || s === N) ? 0 : 1;
    L.show(leftOf(s)); R.show(rightOf(s));
    if (s === 0) { L.g.visible = false; }
    if (s === N) { R.g.visible = false; }
    R.update(tRof(s), view.dip); L.update(tLof(s), view.dip);
    setSpine(s);
    rib.x = s === 0 ? .24 : s === N ? -.24 : 0;
    const live = document.getElementById('live');
    live.textContent = s === 0 ? 'Notebook closed. ' + textOf(0) : s === N ? 'Back cover.' : `${textOf(leftOf(s))} ${textOf(rightOf(s))}`;
    prefetch(s);
  }
  const setSpine = s => restSpine(s);
  function prefetch(s) {
    const want = new Set();
    for (let k = s - 1; k <= s + 1; k++) { if (leftOf(k) >= 0) want.add(leftOf(k)); if (rightOf(k) >= 0 && k >= 0) want.add(rightOf(k)); }
    const ix = NB.indexSpread(); want.add(leftOf(ix)); want.add(rightOf(ix));
    evict(new Set([...want, R.page, L.page]));
    const idle = window.requestIdleCallback || (f => setTimeout(f, 200));
    [...want].filter(i => i >= 0 && i < NB.PAGES.length).forEach(i => idle(() => tex(i, true)));
  }

  /* ── turning ──────────────────────────────────────────── */
  let anims = [];
  async function turnTo(to, nextFocus) {
    to = clamp(to, 0, N);
    if (busy) { pending = [to, nextFocus]; return; }
    if (to === cur) { if (nextFocus && nextFocus !== focus && narrow) { focus = nextFocus; aim(cur); } else kick(); return; }
    busy = true;
    document.getElementById('hint').classList.add('gone');
    const dir = Math.sign(to - cur), count = Math.abs(to - cur);
    const a = dir > 0 ? cur : cur - 1, z = dir > 0 ? to - 1 : to;
    const m = Math.min(count, 7), ids = [];
    for (let k = 0; k < m; k++) { const v = Math.round(a + (z - a) * (m === 1 ? 0 : k / (m - 1))); if (!ids.includes(v)) ids.push(v); }
    const single = ids.length === 1;

    /* make sure every face we are about to show is drawn */
    const statics = [rightOf(to), leftOf(to)].filter(i => i >= 0);
    await Promise.all([
      ...statics.map(i => tex(i, true)),
      ...ids.flatMap((li, k) => [tex(2 * li, single || k === 0), tex(2 * li + 1, single || k === ids.length - 1)]),
    ]);

    if (nextFocus) focus = nextFocus;
    view.dipTo = (to === 0 || to === N) ? 0 : 1;
    if (!ids.some(li => li === 0 || li === N - 1)) spine.visible = false;
    rib.x = to === 0 ? .24 : to === N ? -.24 : 0;
    aim(to);
    kick();

    /* Sheets leave the top of one block and land on top of the other.
       Each sheet is lifted off exactly where the block's top was, and the
       block shows the next sheet underneath at that same moment, so the
       page content never jumps; it lands exactly where the other block's
       new top will be, so nothing pops when it settles. */
    const from = dir > 0 ? R : L, onto = dir > 0 ? L : R;
    const fromEnd = dir > 0 ? tRof(to) : tLof(to), ontoEnd = dir > 0 ? tLof(to) : tRof(to);
    const n = ids.length, dFrom = (from.t - fromEnd) / n, dOnto = (ontoEnd - onto.t) / n, onto0 = onto.t;
    const faceUnder = k => k + 1 < n ? (dir > 0 ? 2 * ids[k + 1] : 2 * ids[k + 1] + 1) : (dir > 0 ? rightOf(to) : leftOf(to));

    const sl = window.__nbSlow || SLOW;
    const dur = sl * (reduced ? 300 : single ? (ids[0] === 0 || ids[0] === N - 1 ? 1350 : 1150) : 820);
    const gap = sl * (single ? 0 : Math.min(160, 1100 / ids.length));
    const t0 = performance.now();
    const list = ids.map((li, k) => ({ li, k, start: k * gap, done: false, lf: null }));
    const lift = it => {
      const cover = it.li === 0 || it.li === N - 1;
      const lf = makeLeaf(it.li, single ? (cover ? 24 : 64) : 28, single ? 18 : 8, cover ? .1 : .55, texNow(2 * it.li), texNow(2 * it.li + 1));
      const fromTop = from.t, ontoTop = onto0 + (it.k + 1) * dOnto;
      lf.tR = dir > 0 ? fromTop : ontoTop;
      lf.tL = dir > 0 ? ontoTop : fromTop;
      poseLeaf(lf, dir > 0 ? 0 : 1, dir);
      from.update(Math.max(0, from.t - dFrom), view.dip);
      from.show(faceUnder(it.k));
      it.lf = lf;
    };
    lift(list[0]);
    await new Promise(resolve => {
      anims.push(now => {
        let all = true;
        for (const it of list) {
          if (it.done) continue;
          const u = window.__nbHold != null ? window.__nbHold : clamp((now - t0 - it.start) / dur, 0, 1);   // __nbHold: debug freeze
          if (!it.lf) { if (u <= 0) { all = false; continue; } lift(it); }
          poseLeaf(it.lf, dir > 0 ? u : 1 - u, dir);
          if (it.li === 0 || it.li === N - 1) followSpine(it.lf);
          if (u >= 1) {
            it.done = true;
            onto.g.visible = true;
            onto.show(dir > 0 ? 2 * it.li + 1 : 2 * it.li);
            onto.update(onto0 + (it.k + 1) * dOnto, view.dip);
            dropLeaf(it.lf);
          } else all = false;
        }
        if (all) { resolve(); return false; }
        return true;
      });
      wake();
    });
    cur = to;
    settle(cur);
    busy = false;
    wake();
    if (pending) { const [pt, pf] = pending; pending = null; turnTo(pt, pf); }
  }
  function forward() {
    if (narrow && cur >= 1 && cur < N && focus === 'L') { focus = 'R'; aim(cur); return; }
    if (cur < N) turnTo(cur + 1, 'L');
  }
  function backward() {
    if (narrow && cur >= 1 && cur < N && focus === 'R') { focus = 'L'; aim(cur); return; }
    if (cur > 0) turnTo(cur - 1, 'R');
  }
  function gotoId(id) { const p = NB.ANCHOR[id]; if (p != null) turnTo(Math.ceil(p / 2), p % 2 ? 'L' : 'R'); }
  const toIndex = () => turnTo(NB.indexSpread(), 'L');
  function kick() { rib.amp = 0.11; rib.phase = Math.random() * 6; wake(); }

  /* ── input ────────────────────────────────────────────── */
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  function pick(ev) {
    const r = renderer.domElement.getBoundingClientRect();
    ndc.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const targets = [ribbonHit, ribbon];
    if (R.g.visible) targets.push(R.top);
    if (L.g.visible) targets.push(L.top);
    const hit = ray.intersectObjects(targets, false)[0];
    if (!hit) return null;
    if (hit.object === ribbon || hit.object === ribbonHit) return { ribbon: true };
    const side = hit.object === R.top ? R : L;
    const px = hit.uv.x * 540, py = (1 - hit.uv.y) * 756;
    const link = side.page >= 0 && cur > 0 && cur < N ? linksOf(side.page).find(l => px >= l.x - 2 && px <= l.x + l.w + 2 && py >= l.y - 2 && py <= l.y + l.h + 2) : null;
    return { side: side === R ? 'R' : 'L', link };
  }
  let down = null;
  const el = renderer.domElement;
  el.addEventListener('pointerdown', e => { down = { x: e.clientX, y: e.clientY, t: performance.now() }; });
  el.addEventListener('pointerup', e => {
    if (!down) return;
    const dx = e.clientX - down.x, dy = e.clientY - down.y;
    down = null;
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.3) { dx < 0 ? forward() : backward(); return; }
    if (Math.hypot(dx, dy) > 10) return;
    const h = pick(e);
    if (h && h.ribbon) { toIndex(); return; }
    if (h && h.link) {
      if (h.link.internal) gotoId(h.link.id);
      else window.open(new URL(h.link.href, location.href).href, '_blank', 'noopener');
      return;
    }
    if (cur === 0) { if (h) forward(); return; }
    if (cur === N) { if (h) backward(); return; }
    if (narrow) { if (e.clientX < innerWidth * .28) backward(); else forward(); return; }
    if (h) h.side === 'R' ? forward() : backward();
  });
  let hoverQueued = false;
  el.addEventListener('pointermove', e => {
    if (hoverQueued) return;
    hoverQueued = true;
    requestAnimationFrame(() => { hoverQueued = false; const h = pick(e); el.style.cursor = h ? 'pointer' : 'default'; });
  });
  const onKey = e => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (['ArrowRight', 'PageDown', ' '].includes(e.key)) { e.preventDefault(); forward(); }
    else if (['ArrowLeft', 'PageUp'].includes(e.key)) { e.preventDefault(); backward(); }
    else if (e.key === 'i' || e.key === 'I' || e.key === 'Home') toIndex();
  };
  function resize() {
    narrow = narrowNow();
    renderer.setSize(innerWidth, innerHeight, false);
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    aim(cur);
  }

  /* ── frame loop (renders only while something moves) ──── */
  let awake = true, last = performance.now(), raf = 0;
  function wake() { if (!awake) { awake = true; last = performance.now(); raf = requestAnimationFrame(frame); } }
  function frame(now) {
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    let moving = false;
    anims = anims.filter(f => f(now));
    if (anims.length) moving = true;
    const k = 1 - Math.exp(-dt * 3.2), kp = 1 - Math.exp(-dt * 2.4);
    view.cx += (target.cx - view.cx) * k;
    view.dist += (target.dist - view.dist) * k;
    view.px += (view.pxTo - view.px) * kp;
    view.py += (view.pyTo - view.py) * kp;
    if (Math.abs(target.cx - view.cx) > 1e-4 || Math.abs(target.dist - view.dist) > 1e-3 || Math.abs(view.pxTo - view.px) > 1e-3 || Math.abs(view.pyTo - view.py) > 1e-3) moving = true;
    if (Math.abs(view.dipTo - view.dip) > 1e-3) {
      view.dip += (view.dipTo - view.dip) * (1 - Math.exp(-dt * 2.6));
      if (R.g.visible) R.update(R.t, view.dip);
      if (L.g.visible) L.update(L.t, view.dip);
      moving = true;
    }
    rib.amp *= Math.exp(-dt * 1.4);
    if (rib.amp > 0.002) moving = true;
    ribbonX += (rib.x - ribbonX) * k;
    if (Math.abs(rib.x - ribbonX) > 1e-4) moving = true;
    rib.x0 = ribbonX;
    updateRibbonAt(now / 1000);

    const tilt = THREE.MathUtils.degToRad(narrow ? 9 : 15), ty = -.5;
    const ox = view.px * .22, oy = -view.py * .16;
    camera.position.set(view.cx + ox, ty - view.dist * Math.sin(tilt) + oy, view.dist * Math.cos(tilt));
    camera.lookAt(view.cx, ty, 0);
    key.target.position.set(view.cx, 0, 0);
    key.position.set(view.cx - 5.5, 5, 12);
    const open = cur > 0 && cur < N;
    const fw = (open || anims.length ? 2 * W : W) + .7;
    contact.scale.set(fw, H + .6, 1);
    contact.position.x = (open || anims.length) ? 0 : (cur === 0 ? W / 2 : -W / 2);
    renderer.render(scene, camera);
    if (moving) raf = requestAnimationFrame(frame); else awake = false;
  }
  let ribbonX = rib.x;
  const updateRibbonAt = t => { const save = rib.x; rib.x = ribbonX; updateRibbon(t); rib.x = save; };

  /* ── first frame: everything the closed book needs ────── */
  await Promise.all([tex(0, true), tex(1, true), tex(2, true)]);
  host.append(renderer.domElement);

  return {
    run() {
      document.body.classList.add('gl');
      addEventListener('resize', resize);
      addEventListener('keydown', onKey);
      resize();
      settle(0);
      view.cx = target.cx; view.dist = target.dist;
      updateRibbon(0);
      const hint = document.getElementById('hint');
      hint.textContent = narrow ? 'Tap the cover to open' : 'Click the cover to open';
      requestAnimationFrame(() => document.body.classList.add('ready'));
      raf = requestAnimationFrame(frame);
      // deep link: /#post-<slug> (old post URLs redirect here) opens the book at that page
      const deep = decodeURIComponent(location.hash.slice(1));
      if (NB.ANCHOR[deep] != null) setTimeout(() => gotoId(deep), 600);
    },
    dispose() {
      cancelAnimationFrame(raf);
      removeEventListener('resize', resize);
      removeEventListener('keydown', onKey);
      renderer.domElement.remove();
      renderer.dispose();
      measure.remove();
    },
  };
}
