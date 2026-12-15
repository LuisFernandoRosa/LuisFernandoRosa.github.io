import * as THREE from 'three';
import { grid, canvas, clamp, smooth, lerp, H } from './common.js';

export function bookmark(book, reduced) {
  const repeatTex = c => {
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
  const ribbonTex = repeatTex(canvas(64, 256, (x, w, h) => {
    x.fillStyle = '#c5361c'; x.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 2) { x.fillStyle = 'rgba(0,0,0,.12)'; x.fillRect(0, y, w, 1); }
    for (let k = 0; k < w; k += 4) { x.fillStyle = 'rgba(255,255,255,.06)'; x.fillRect(k, 0, 1, h); }
    const g = x.createLinearGradient(0, 0, w, 0);
    g.addColorStop(0, 'rgba(0,0,0,.25)'); g.addColorStop(.5, 'rgba(255,255,255,.08)'); g.addColorStop(1, 'rgba(0,0,0,.25)');
    x.fillStyle = g; x.fillRect(0, 0, w, h);
  }));
  const ribbonAlpha = new THREE.CanvasTexture(canvas(64, 256, (x, w, h) => {
    x.fillStyle = '#fff'; x.fillRect(0, 0, w, h);
    x.fillStyle = '#000'; x.beginPath(); x.moveTo(0, h); x.lineTo(w, h); x.lineTo(w / 2, h - 27); x.closePath(); x.fill();
  }));
  const RK = 48, RW = 6;
  const ribbonGeo = grid(RW, RK);
  const ribbon = new THREE.Mesh(ribbonGeo, new THREE.MeshPhysicalMaterial({
    map: ribbonTex, alphaMap: ribbonAlpha, alphaTest: 0.5, side: THREE.DoubleSide,
    roughness: 0.55, sheen: 1, sheenColor: new THREE.Color(0xf68e66), sheenRoughness: 0.45,
  }));
  ribbon.castShadow = true; ribbon.receiveShadow = true;
  book.add(ribbon);
  const ribbonHit = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 1.5), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false }));
  book.add(ribbonHit);
  // The binding carries the root. The stiffer fold and the free end bend
  // at different rates, retaining their velocity through reversals.
  const rib = { binding: 1, root: .24, pull: 0, tension: 0 };
  const fold = { angle: 0, speed: 0 };
  const tail = { angle: 0, speed: 0 };
  function bend(part, target, frequency, damping, dt) {
    const acceleration = (target - part.angle) * frequency ** 2
      - 2 * damping * frequency * part.speed;
    part.speed += acceleration * dt;
    part.angle += part.speed * dt;
    if (Math.abs(part.angle - target) < .0002 && Math.abs(part.speed) < .002) {
      part.angle = target;
      part.speed = 0;
    }
  }

  // A soft contact shadow follows the cut end, including when pulled sideways.
  const shadeGeo = grid(1, RK);
  const shade = new THREE.Mesh(shadeGeo, new THREE.MeshBasicMaterial({
    map: new THREE.CanvasTexture(canvas(128, 512, (x, w, h) => {
      x.filter = 'blur(10px)';
      x.fillStyle = '#201608';
      x.beginPath();
      x.moveTo(26, 0); x.lineTo(102, 0); x.lineTo(102, h);
      x.lineTo(64, h - 50); x.lineTo(26, h); x.fill();
    })),
    side: THREE.DoubleSide, transparent: true, opacity: .24, depthWrite: false
  }));
  shade.renderOrder = 1;
  book.add(shade);
  for (const geo of [ribbonGeo, shadeGeo]) {
    const uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i));
  }

  function updateRibbon(dt) {
    // The bookmark is tucked into the binding. Only moving a cover shifts
    // its exit point. Camera parallax and changes to the visible page do not.
    const root = .24 * rib.binding;
    const delta = root - rib.root;
    const baseBend = rib.pull*.68 - rib.tension*.14;
    const tipBend = rib.pull - rib.tension*.46;
    if (dt && !delta && !fold.speed && !tail.speed &&
        fold.angle === baseBend && tail.angle === tipBend) return false;
    rib.root = root;
    const velocity = dt && !reduced ? clamp(delta / dt, -1.4, 1.4) : 0;
    // Substep the springs to keep damping consistent on slow displays.
    const steps = Math.ceil(dt * 120);
    for (let i = 0; i < steps; i++) {
      bend(fold, baseBend - velocity*.06, 30, .95, dt/steps);
      bend(tail, tipBend - velocity*.19, 17, .78, dt/steps);
    }

    // Integrate unit tangents instead of stretching a spline. The strip rolls
    // over the edge then lies nearly flat, with a slight twist at its cut end.
    const pos = ribbonGeo.attributes.position, shadow = shadeGeo.attributes.position;
    const length = 1.17, ds = length / RK;
    let x = root, y = -H/2 + .035;
    const drop = .004 + .224 * Math.abs(rib.binding);
    let z = .015 + drop;
    for (let k = 0; k <= RK; k++) {
      const u = k / RK;
      const angle = .46*u*u + lerp(fold.angle, tail.angle, smooth(u))*smooth(Math.min(1,u*5));
      const sin = Math.sin(angle), cos = Math.cos(angle);
      if (k) {
        const nextZ = .015 + drop * (1 - smooth(Math.min(1, u/.32)));
        const step = Math.sqrt(Math.max(0, ds*ds - (nextZ-z)**2));
        x += sin*step; y -= cos*step; z = nextZ;
      }
      const twist = (.085 + .08*tail.angle) * Math.sin(2*Math.PI*u);
      for (let i = 0; i <= RW; i++) {
        const v = 2*i/RW - 1, s = v*.125;
        pos.setXYZ(k*(RW+1)+i, x + cos*s, y + sin*s, z + twist*s + .009*(1-v*v));
      }
      for (let i = 0; i < 2; i++) {
        const s = i ? .21 : -.21;
        shadow.setXYZ(2*k+i, x + cos*s + .014, y + sin*s - .027, .001);
      }
    }
    pos.needsUpdate = shadow.needsUpdate = true;
    ribbonGeo.computeVertexNormals();
    ribbonGeo.computeBoundingSphere();
    shadeGeo.computeBoundingSphere();
    ribbonHit.position.set((x+root)/2, (y-H/2)/2, .01);
    ribbonHit.rotation.z = Math.atan2(x-root, -H/2-y);
    return true;
  }

  return { rib, updateRibbon, targets: [ribbon, ribbonHit] };
}
