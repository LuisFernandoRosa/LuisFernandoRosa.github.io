import * as THREE from 'three';

export * from './math.js';
export function canvas(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  return c;
}

export function grid(nx, ny) {
  const g = new THREE.PlaneGeometry(1, 1, nx, ny);
  // PlaneGeometry starts at top left. Rows here follow increasing texture v.
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setY(i, 1-uv.getY(i));
  const idx = g.index.array;
  for (let i = 0; i < idx.length; i+=3) [idx[i],idx[i+1]] = [idx[i+1],idx[i]];
  return g;
}
