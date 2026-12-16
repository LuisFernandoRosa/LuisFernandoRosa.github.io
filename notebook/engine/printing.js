import * as THREE from 'three';

// Preserve the layout engine’s exact CSS metrics in the printed textures.
let resources;
export async function printing(NB, renderer, compact) {
  const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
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
    const url = new URL('../fonts/fonts.css', import.meta.url);
    const css = await (await get(url)).text();
    const blocks = css.match(/@font-face\s*\{[^}]*\}/g);
    const out = await Promise.all(blocks.map(async b => {
      const m = b.match(/url\(([^)]+)\)/);
      if (!m) return '';
      return b.replace(m[0], `url(${await toDataURL(new URL(m[1], url))})`);
    }));
    return out.join('\n');
  }
  const [FONTS, CSS] = await (resources ??= Promise.all([
    embedFonts(),
    get(new URL('../notebook.css', import.meta.url).href).then(r => r.text()).then(t => t.replace(':root{', ':root,.fo{')),
  ]));
  const imgData = {};
  const SCALE = compact ? 1.75 : 2;

  async function rasterize(i, scale) {
    const div = document.createElement('div');
    div.className = 'fo';
    div.setAttribute('style', 'position:relative;width:540px;height:756px;overflow:hidden');
    div.innerHTML = NB.PAGES[i];
    div.querySelectorAll('.pg').forEach(p => p.classList.add('in3d'));
    for (const im of div.querySelectorAll('img')) {
      if (im.src.startsWith('data:')) continue;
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
    const ctx = cv.getContext('2d', {willReadFrequently:true});
    ctx.drawImage(img, 0, 0, cv.width, cv.height);
    if (i === 0 || i === NB.PAGES.length - 1) {
      // Short pale fibres and dark inclusions pressed into the board.
      seed = i + 131;
      noise(ctx, cv.width, cv.height, 28);
      for (let j = 0; j < 9500; j++) {
        ctx.fillStyle = j % 2 ? '#ffe7bd45' : '#321d112b';
        const x = rand()*cv.width, y = rand()*cv.height;
        ctx.fillRect(x,y,1+rand()*4, .5+rand());
      }
    }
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
    e[k] = rasterize(i, hi ? SCALE : 0.9).then(cv => (e.tex[k] = makeTex(cv)))
      .catch(error => { delete e[k]; throw error; });
    return e[k];
  }
  const texNow = i => { const e = cache.get(i); return e && (e.tex.hi || e.tex.lo); };
  /* links per page, measured from a hidden copy of the page */
  const measure = document.createElement('div');
  measure.className = 'raster';
  document.body.append(measure);
  const linkCache = {};
  function linksOf(i) {
    if (i === 0 || i === NB.PAGES.length - 1) return [];
    if (linkCache[i]) return linkCache[i];
    measure.innerHTML = NB.PAGES[i];
    const base = measure.getBoundingClientRect();
    return (linkCache[i] = [...measure.querySelectorAll('a')].map(a => {
      const r = a.getBoundingClientRect();
      const title = (a.querySelector('.ix-t') || a).cloneNode(true);
      title.querySelector('.rn')?.remove();
      if (a.closest('.card')) title.querySelector('b')?.remove();
      return { x: r.left - base.left, y: r.top - base.top, w: r.width, h: r.height,
        roomy: a.classList.contains('roomy'), label: title.textContent.replace('↗', '').trim(), id: a.dataset.id, href: a.getAttribute('href'),
        internal: a.classList.contains('goto') || a.classList.contains('ix') };
    }));
  }
  const textOf = i => { if (i < 0) return ''; measure.innerHTML = NB.PAGES[i]; return measure.textContent.replace(/\s+/g, ' ').trim(); };

  let seed;
  const rand = () => (seed = seed * 16807 % 2147483647)/2147483647;
  const noise = (ctx, w, h, amt) => {
    const d = ctx.getImageData(0, 0, w, h);
    for (let k = 0; k < d.data.length; k += 4) { const n = (rand() - .5) * amt; d.data[k] += n; d.data[k + 1] += n; d.data[k + 2] += n * .8; }
    ctx.putImageData(d, 0, 0);
  };

  function trim(keep) {
    for (const [i, e] of cache) {
      if (keep.has(i)) continue;
      Object.values(e.tex).forEach(t => t.dispose());
      cache.delete(i);
    }
  }
  return { tex, texNow, linksOf, textOf, trim, dispose() { trim(new Set()); measure.remove(); } };
}
