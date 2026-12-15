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
import { printing } from './engine/printing.js';
import { bookmark } from './engine/bookmark.js';

const start = async () => {
  const NB = window.NB;
  if (!NB || new URLSearchParams(location.search).has('flat')) return;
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
  const T = 0.47;                        // paper block when closed
  const C = 0.032;                       // board thickness
  const G = 0.88, DIP = 0.8;            // how far from the spine pages curve, and how deep
  const CONE = 0.26;                     // how much the bottom corner leads a turn
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const SLOW = +(new URLSearchParams(location.search).get('slow') || 1);   // debug: ?slow=8 stretches turns
  const narrowNow = () => innerWidth < innerHeight * .99;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const smooth = t => t * t * (3 - 2 * t);
  const easeSine = t => -(Math.cos(Math.PI * t) - 1) / 2;
  const lerp = (a, b, t) => a + (b - a) * t;

  /* ── renderer ─────────────────────────────────────────── */
  const host = document.getElementById('gl');
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;      // PCF honours shadow.radius → soft edges
  const maxAniso = renderer.capabilities.getMaxAnisotropy();

  const print = await printing(NB, renderer, narrowNow());
  const { tex, texNow, linksOf, textOf, trim: evict } = print;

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
      const l = y % 2 ? 172 + Math.random() * 27 : 236 + Math.random() * 8;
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
  // Separate the wide penumbra from the short occlusion at the binding.
  const contactTex = new THREE.CanvasTexture(canvas(512, 512, (x, w, h) => {
    x.fillStyle = '#191910';
    for (const [blur, opacity, offset] of [[32,.52,22],[13,.42,10],[4,.52,3]]) {
      x.filter = 'blur(' + blur + 'px)';
      x.globalAlpha = opacity;
      x.fillRect(80 + offset*.55, 80 + offset, w-160,h-160);
    }
  }));

  /* ── scene ────────────────────────────────────────────── */
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(24, 1, 0.5, 200);
  scene.add(new THREE.HemisphereLight(0xfffaf4, 0xbfb7a2, 1.48));
  const key = new THREE.DirectionalLight(0xfff5e6, 2.02);
  key.position.set(-5.5, 5, 12);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8, near: 1, far: 40 });
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.02;
  key.shadow.radius = 7;
  key.shadow.blurSamples = 16;
  scene.add(key, key.target);
  const fill = new THREE.DirectionalLight(0xdfe8ff, 0.52);
  fill.position.set(8, -3, 6);
  scene.add(fill);

  const contact = new THREE.Mesh(new THREE.PlaneGeometry(1, 1),
    new THREE.MeshBasicMaterial({map:contactTex, transparent:true, depthWrite:false}));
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
      // Fan the lower sheets outwards, preserving the exact surface used by the turn.
      const fan = t * dip * .36;
      const rim = W + fan + .025;
      board.scale.set(rim/(W+.01), (H+.055)/(H+.01), 1);
      board.position.x = sgn * rim/2;
      const nx = NXT;
      const P = top.geometry.attributes.position.array, B = eB.geometry.attributes.position.array, Tt = eT.geometry.attributes.position.array;
      for (let i = 0; i <= nx; i++) {
        const u = i / nx, d = sgn > 0 ? u * W : (1 - u) * W, x = sgn * d, z = C + profile(d, t, dip);
        for (let j = 0; j <= 1; j++) {
          const k = (j * (nx + 1) + i) * 3;
          P[k] = x; P[k + 1] = -H / 2 + j * H; P[k + 2] = z;
          B[k] = x * (j ? 1 : 1+fan/W); B[k + 1] = -H / 2; B[k + 2] = j ? z : C;
          Tt[k] = B[k]; Tt[k + 1] = H / 2; Tt[k + 2] = j ? z : C;
        }
      }
      const O = eO.geometry.attributes.position.array;
      [[0, 0], [1, 0], [0, 1], [1, 1]].forEach(([i, j], n) => { O[n * 3] = sgn * (j ? W : W+fan); O[n * 3 + 1] = -H / 2 + i * H; O[n * 3 + 2] = j ? C + t : C; });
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
    rib.binding = s === 0 ? 1 : s === N ? -1 : 0;
    if (s === 0) shapeSpine(0, -.001, 0, T + C - .001, -1);
    else if (s === N) shapeSpine(0, -.001, 0, T + C - .001, 1);
    else spine.visible = false;
  }
  /* while a cover turns: from the flat board's hinge to the moving cover's hinge */
  function followSpine(lf) {
    const P = lf.geo.attributes.position.array;
    const front = lf.li === 0, open = front ? lf.p : 1 - lf.p;     // 0 = closed, 1 = flat open
    rib.binding = (front ? 1 : -1) * (1 - smooth(open));
    if (open > .995) { spine.visible = false; return; }
    shapeSpine(0, -.001, P[0], P[2] - lf.lift - .001, front ? -1 : 1);
  }

  /* ── the ribbon: fabric strip from the gutter to the table ── */
  const { rib, updateRibbon, targets: [ribbon, ribbonHit] } = bookmark(book, reduced);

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
    const pe = lerp(p, easeSine(p), .24), arc = Math.sin(Math.PI * pe), dip = view.dip;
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
  const view = { cx: W / 2, dist: 30, dip: 0, dipTo: 0, closed: 1, px: 0, py: 0, pxTo: 0, pyTo: 0 };
  let narrow = narrowNow();

  function aimX(s) {
    if (s === 0) return W / 2;
    if (s === N) return -W / 2;
    return narrow ? (focus === 'L' ? -W / 2 : W / 2) : 0;
  }
  function fitDist(s) {
    const open = s > 0 && s < N && !narrow;
    const closed = s === 0 || s === N;
    const wNeed = (open ? 2 * W : W) + (narrow ? (closed ? 1.25 : .45) : 1.45);
    const hNeed = H + (closed ? 3.05 : 1.95);
    const t = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    return Math.max(hNeed / 2 / t, wNeed / 2 / (t * camera.aspect));
  }
  let target = { cx: W / 2, dist: 30 };
  function aim(s) { target = { cx: aimX(s), dist: fitDist(s), closed: +(s === 0 || s === N) }; wake(); }

  function settle(s) {
    shadowDirty = true;
    view.dipTo = (s === 0 || s === N) ? 0 : 1;
    L.show(leftOf(s)); R.show(rightOf(s));
    if (s === 0) { L.g.visible = false; }
    if (s === N) { R.g.visible = false; }
    R.update(tRof(s), view.dip); L.update(tLof(s), view.dip);
    setSpine(s);
    const live = document.getElementById('live');
    live.textContent = s === 0 ? 'Notebook closed. ' + textOf(0) : s === N ? 'Back cover.' : `${textOf(leftOf(s))} ${textOf(rightOf(s))}`;
    updateLinks();
    prefetch(s);
  }
  const setSpine = s => restSpine(s);
  function prefetch(s) {
    const want = new Set();
    for (let k = s - 1; k <= s + 1; k++) { if (leftOf(k) >= 0) want.add(leftOf(k)); if (rightOf(k) >= 0 && k >= 0) want.add(rightOf(k)); }
    const ix = NB.indexSpread(); want.add(leftOf(ix)); want.add(rightOf(ix));
    evict(new Set([...want, R.page, L.page]));
    const idle = window.requestIdleCallback || (f => setTimeout(f, 200));
    [...want].filter(i => i >= 0 && i < NB.PAGES.length).forEach(i => idle(() => tex(i).catch(() => {})));
  }

  /* ── turning ──────────────────────────────────────────── */
  let anims = [];
  function finishTurn() {
    settle(cur);
    aim(cur);
    busy = false;
    wake();
    if (pending) { const [pt, pf] = pending; pending = null; turnTo(pt, pf); }
  }
  async function turnTo(to, nextFocus, drag = null) {
    to = clamp(to, 0, N);
    if (busy) { pending = [to, nextFocus]; return; }
    if (to === cur) { if (nextFocus && nextFocus !== focus && narrow) { focus = nextFocus; aim(cur); updateLinks(); } return; }
    busy = true;
    highlight(null);
    const oldFocus = focus;
    const origin = { ...target, dip: view.dipTo };
    document.getElementById('hint').classList.add('gone');
    const dir = Math.sign(to - cur), count = Math.abs(to - cur);
    const a = dir > 0 ? cur : cur - 1, z = dir > 0 ? to - 1 : to;
    const m = reduced ? 1 : Math.min(count, 6), ids = [];
    for (let k = 0; k < m; k++) { const v = Math.round(a + (z - a) * (m === 1 ? 0 : k / (m - 1))); if (!ids.includes(v)) ids.push(v); }
    const single = ids.length === 1;

    /* make sure every face we are about to show is drawn */
    const statics = [rightOf(to), leftOf(to)].filter(i => i >= 0);
    try {
      const faces = reduced ? [] : ids.flatMap((li, k) => [
        tex(2 * li, single || k === 0),
        tex(2 * li + 1, single || k === ids.length - 1)
      ]);
      await Promise.all([...statics.map(i => tex(i)), ...faces]);
    } catch (error) {
      console.warn('[notebook] Could not draw this spread', error);
      finishTurn();
      return;
    }

    if (nextFocus) focus = nextFocus;
    view.dipTo = (to === 0 || to === N) ? 0 : 1;
    if (!ids.some(li => li === 0 || li === N - 1)) spine.visible = false;
    aim(to);
    const destination = { ...target, dip: view.dipTo };
    if (drag) drag.start = performance.now();

    /* Sheets leave the top of one block and land on top of the other.
       Each sheet is lifted off exactly where the block's top was, and the
       block shows the next sheet underneath at that same moment, so the
       page content never jumps; it lands exactly where the other block's
       new top will be, so nothing pops when it settles. */
    if (reduced) {
      cur = to;
      view.dip = view.dipTo;
      finishTurn();
      return;
    }
    const from = dir > 0 ? R : L, onto = dir > 0 ? L : R;
    const fromEnd = dir > 0 ? tRof(to) : tLof(to), ontoEnd = dir > 0 ? tLof(to) : tRof(to);
    const n = ids.length, dFrom = (from.t - fromEnd) / n, dOnto = (ontoEnd - onto.t) / n, onto0 = onto.t;
    const faceUnder = k => k + 1 < n ? (dir > 0 ? 2 * ids[k + 1] : 2 * ids[k + 1] + 1) : (dir > 0 ? rightOf(to) : leftOf(to));

    const sl = window.__nbSlow || SLOW;
    const dur = sl * (single ? (ids[0] === 0 || ids[0] === N - 1 ? 940 : 740) : 570);
    const gap = sl * (single ? 0 : Math.min(110, 580 / ids.length));
    const t0 = performance.now();
    const list = ids.map((li, k) => ({ li, k, start: k * gap, done: false, lf: null }));
    const lift = it => {
      const cover = it.li === 0 || it.li === N - 1;
      const lf = makeLeaf(it.li, NXT, single ? 18 : 8, cover ? .045 : .48, texNow(2 * it.li), texNow(2 * it.li + 1));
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
          let u = window.__nbHold ?? clamp((now - t0 - it.start) / dur, 0, 1);
          if (drag) {
            // Drive the same sheet in both directions. A short pull rolls back.
            u = drag.progress;
            if (drag.release != null) {
              const end = drag.commit ? 1 : 0;
              const duration = Math.max(140, Math.abs(end-u)*dur*.76);
              const t = clamp((now - Math.max(drag.release, drag.start))/duration, 0, 1);
              u = lerp(u, end, t*(2-t));
              if (!drag.commit && t === 1) {
                dropLeaf(it.lf);
                resolve();
                return false;
              }
            }
          }
          if (single && (drag || origin.closed !== destination.closed)) {
            const f = smooth(u);
            for (const key of ['closed','cx','dist']) target[key] = lerp(origin[key], destination[key], f);
            view.dipTo = lerp(origin.dip, destination.dip, f);
          }
          if (!it.lf) { if (u <= 0) { all = false; continue; } lift(it); }
          poseLeaf(it.lf, dir > 0 ? u : 1 - u, dir);
          if (it.li === 0 || it.li === N - 1) followSpine(it.lf);
          if (u >= 1 && (!drag || drag.commit)) {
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
    if (drag && !drag.commit) {
      focus = oldFocus;
      if (!cur) document.getElementById('hint').classList.remove('gone');
    } else cur = to;
    finishTurn();
  }
  function forward() {
    if (narrow && cur >= 1 && cur < N && focus === 'L') { focus = 'R'; aim(cur); updateLinks(); return; }
    if (cur < N) turnTo(cur + 1, narrow && cur === 0 ? 'R' : 'L');
  }
  function backward() {
    if (narrow && cur >= 1 && cur < N && focus === 'R') { focus = 'L'; aim(cur); updateLinks(); return; }
    if (cur > 0) turnTo(cur - 1, 'R');
  }
  function gotoId(id) { const p = NB.ANCHOR[id]; if (p != null) turnTo(Math.ceil(p / 2), p % 2 ? 'L' : 'R'); }
  const toIndex = () => turnTo(NB.indexSpread(), 'L');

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
  // The same measured links serve ray picking, keyboard focus and the pen stroke.
  const stroke = new THREE.Mesh(new THREE.PlaneGeometry(), new THREE.MeshBasicMaterial({
    color:0xdf491e, transparent:true, opacity:.82, depthWrite:false
  }));
  stroke.visible = false;
  book.add(stroke);
  function highlight(h) {
    stroke.visible = !!h?.link && !busy;
    if (stroke.visible) {
      const { x, y, w, h: height } = h.link;
      const side = h.side === 'R' ? R : L;
      const cx = (x+w/2)*PX - (side === L ? W : 0);
      stroke.scale.set(w*PX,.027,1);
      stroke.position.set(cx,H/2-(y+height-4)*PX,C+side.t+.006);
      stroke.rotation.z = side.page === 1 ? .052 : .006;
    }
    wake();
  }
  const hitList = document.getElementById('hit');
  function updateLinks() {
    hitList.replaceChildren();
    for (const side of [L,R]) {
      const name = side === L ? 'L' : 'R';
      if (side.page < 0 || (narrow && focus !== name)) continue;
      for (const link of linksOf(side.page)) {
        const a = document.createElement('a');
        a.href = link.href;
        a.textContent = link.label;
        a.onfocus = () => highlight({side:name, link});
        a.onblur = () => highlight(null);
        if (link.internal) a.onclick = e => { e.preventDefault(); gotoId(link.id); };
        else { a.target = '_blank'; a.rel = 'noopener'; }
        hitList.append(a);
      }
    }
  }
  let down = null;
  const el = renderer.domElement;
  el.addEventListener('pointerdown', e => {
    if (!e.isPrimary || e.button || busy) return;
    el.setPointerCapture(e.pointerId);
    down = { id:e.pointerId, x:e.clientX, y:e.clientY, t:performance.now(), hit:pick(e) };
  });
  function release(commit) {
    if (down?.hit?.ribbon) {
      rib.pull = rib.tension = 0;
      el.style.cursor = 'pointer';
      wake();
    }
    if (down?.drag) {
      down.drag.commit = commit;
      down.drag.release = performance.now();
      el.style.cursor = 'default';
      wake();
    }
    down = null;
  }
  el.addEventListener('lostpointercapture', e => { if (down?.id === e.pointerId) release(false); });
  el.addEventListener('pointerup', e => {
    if (down?.id !== e.pointerId) return;
    const dx = e.clientX - down.x, dy = e.clientY - down.y;
    if (down.drag) {
      const distance = -dx*down.drag.dir;
      release(distance > Math.min(innerWidth*.2,140) || (distance > 40 && performance.now()-down.t < 290));
      return;
    }
    if (down.hit?.ribbon) {
      release(false);
      if (dy > 8 || Math.hypot(dx, dy) <= 10) toIndex();
      return;
    }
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
    if (down?.id === e.pointerId && down.hit?.ribbon) {
      if (reduced) return;
      // Scale by the projected length so the same tug works on a phone.
      const px = innerHeight / (2 * view.dist * Math.tan(camera.fov * Math.PI / 360));
      const dx = (e.clientX - down.x) / px, dy = (e.clientY - down.y) / px;
      rib.tension = Math.tanh(Math.max(0, dy)*3);
      rib.pull = .7 * Math.tanh(dx*1.9/(1 + Math.max(0,dy)));
      el.style.cursor = 'grabbing';
      wake();
      return;
    }
    if (!reduced && down?.id === e.pointerId && down.hit?.side) {
      const dx = down.x-e.clientX, dir = Math.sign(dx);
      const pan = narrow && cur > 0 && cur < N && focus === (dir > 0 ? 'L' : 'R');
      if (!busy && !pan && Math.abs(dx)>Math.max(10,Math.abs(down.y-e.clientY)) && cur+dir>=0 && cur+dir<=N) {
        down.drag = {dir, progress:0};
        turnTo(cur+dir, dir<0 || (narrow && cur===0) ? 'R' : 'L', down.drag);
      }
      if (down.drag) {
        down.drag.progress = clamp(dx*down.drag.dir/Math.min(innerWidth*.86,innerHeight*.85),0,.985);
        el.style.cursor = 'grabbing';
        wake();
        return;
      }
    }
    if (busy) return;
    if (!reduced && e.pointerType === 'mouse') {
      view.pxTo = e.clientX / innerWidth * 2 - 1;
      view.pyTo = e.clientY / innerHeight * 2 - 1;
      wake();
    }
    if (hoverQueued) return;
    hoverQueued = true;
    requestAnimationFrame(() => { hoverQueued = false; const h = pick(e); highlight(h); el.style.cursor = h?.link || h?.ribbon || (h && !cur) ? 'pointer' : h ? 'grab' : 'default'; });
  });
  el.addEventListener('pointerleave', () => { view.pxTo = view.pyTo = 0; highlight(null); });
  const onKey = e => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === 'Enter' && cur === 0 && e.target === document.body) { forward(); return; }
    if (['ArrowRight', 'PageDown', ' '].includes(e.key)) { e.preventDefault(); forward(); }
    else if (['ArrowLeft', 'PageUp'].includes(e.key)) { e.preventDefault(); backward(); }
    else if (e.key === 'i' || e.key === 'I' || e.key === 'Home') toIndex();
  };
  function resize() {
    narrow = narrowNow();
    if (!busy) updateLinks();
    // Supersample fine handwriting on low-DPI displays, cap large framebuffers.
    const budget = Math.sqrt(4000000 / (innerWidth * innerHeight));
    renderer.setPixelRatio(clamp(devicePixelRatio || 1, Math.min(1.5, budget), Math.min(2, budget)));
    renderer.setSize(innerWidth, innerHeight, false);
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    aim(cur);
  }

  /* ── frame loop (renders only while something moves) ──── */
  renderer.shadowMap.autoUpdate = false;
  let shadowDirty = true;
  let awake = true, last = performance.now(), raf = 0;
  function wake() { if (!awake) { awake = true; last = performance.now(); raf = requestAnimationFrame(frame); } }
  function frame(now) {
    const dt = clamp((now - last) / 1000, 0, .05); last = now;
    let moving = false;
    anims = anims.filter(f => f(now));
    if (anims.length) moving = true;
    const k = reduced ? 1 : 1 - Math.exp(-dt * (anims.length ? 13 : narrow ? 9 : 6)), kp = 1 - Math.exp(-dt * 7);
    view.closed += (target.closed - view.closed) * k;
    if (Math.abs(target.closed - view.closed) > .001) moving = true;
    else view.closed = target.closed;
    view.cx += (target.cx - view.cx) * k;
    view.dist += (target.dist - view.dist) * k;
    view.px += (view.pxTo - view.px) * kp;
    view.py += (view.pyTo - view.py) * kp;
    if (Math.abs(target.cx - view.cx) > 1e-4 || Math.abs(target.dist - view.dist) > 1e-3 || Math.abs(view.pxTo - view.px) > 1e-3 || Math.abs(view.pyTo - view.py) > 1e-3) moving = true;
    const geometryMoving = anims.length > 0 || Math.abs(view.dipTo - view.dip) > .001;
    if (Math.abs(view.dipTo - view.dip) > 1e-3) {
      view.dip += (view.dipTo - view.dip) * (1 - Math.exp(-dt * 6));
      if (R.g.visible) R.update(R.t, view.dip);
      if (L.g.visible) L.update(L.t, view.dip);
      moving = true;
    }
    const ribbonMoved = updateRibbon(dt);
    if (ribbonMoved) moving = true;

    const tilt = THREE.MathUtils.degToRad((narrow ? 4 : 8) + view.closed * 10);
    const ty = -.49, ox = view.closed * 2.65 + view.px * lerp(.40, 1.09, view.closed);
    const oy = -view.py * lerp(.28, .77, view.closed);
    camera.position.set(view.cx + ox, ty - view.dist * Math.sin(tilt) + oy, view.dist * Math.cos(tilt));
    camera.lookAt(view.cx, ty, .12);
    camera.rotateZ(-view.closed * (narrow ? .062 : .096));
    const width = W * (2 - view.closed);
    contact.scale.set(width * 512/352, H * 512/352, 1);
    contact.position.x = narrow ? view.closed * view.cx : view.cx;
    renderer.shadowMap.needsUpdate = geometryMoving || ribbonMoved || shadowDirty;
    shadowDirty = geometryMoving;
    renderer.render(scene, camera);
    if (moving) raf = requestAnimationFrame(frame); else awake = false;
  }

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
      print.dispose();
    },
  };
}
