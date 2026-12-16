// One scene unit is 100 layout pixels.
// The same parametric sheet describes a block's top, a flying leaf, and its
// landing. Face coordinates always run from the sewn edge to the fore-edge.
import { W, H, lerp, smooth, clamp } from './math.js';

export const BOARD = .054, PAGES = .46;
// A6 is 105 mm across 5.4 scene units. The physical paper is about 0.1 mm.
const PAPER_THICKNESS = .005;
export const NX = 72, NY = 16;
export const columns = Array.from({length: NX+1}, (_, i) => {
  const u = i/NX;
  return u - .82*Math.sin(2*Math.PI*u)/(2*Math.PI);
});

// Rounded fore-edge corners. The inside edge is cut square for binding.
export function halfHeight(u, card) {
  const radius = card ? .155 : .122;
  const dx = Math.max(0, radius - W*(1-u));
  return H/2 + (card ? .045 : 0) - radius + Math.sqrt(radius*radius-dx*dx);
}

export function stock(index, count) {
  const card = index === 0 || index === count-1;
  const gauge = card ? BOARD : PAGES/(count-2);
  const left = index === 0 ? 0 : BOARD + (index-1)*PAGES/(count-2);
  const right = 2*BOARD + PAGES - left - gauge;
  // Gauge allocates the binding among content spreads. The actual paper
  // has the same caliper on the stack, in a swipe and in a held turn.
  const thickness = card ? BOARD : Math.min(gauge, PAPER_THICKNESS);
  return { index, gauge, thickness, card, left, right };
}

// The sewn margins are compressed while the free part of the paper arches
// over a stack. The covers are rigid, with a scored hinge in the cloth.
function profile(d, depth, card, open) {
  if (card) return depth - .012*Math.exp(-((d-.16)**2)/.0018);
  const load = clamp((depth-BOARD)/PAGES);
  const rise = .11 + .105*load;
  const hollow = .79*(depth-BOARD) + rise;
  return depth + open*(rise*Math.exp(-d*d/6.5) - hollow*Math.exp(-d/.43)
    + .014*Math.sin(d*1.6)*Math.sin(Math.PI*d/W));
}

// Integrate across each row with fixed segment lengths. Outward columns lead
// the turn, with a shorter delay on the edge held by the reader. At p=0,1
// the rotation disappears exactly and every vertex equals its resting pose.
// The hinge changes stacks only while the inner margin is nearly upright.
export function pose(sheet, p, open, grip, front, back, tint, direction = 1, dragged = false, support = 0) {
  const { card, gauge, thickness, left, right } = sheet;
  const loose = dragged && !card;
  const inset = (gauge-thickness)/2;
  const arc = Math.sin(Math.PI*p);

  const width = W + (card ? .065 : 0);
  function height(d, base) {
    const depth = base+gauge/2;
    const z = profile(d,depth,card,open);
    // Keep the exposed stack one sheet below the lifting corner. Transfer
    // the remaining book depth gradually, following the hand in either direction.
    if (!support || card) return z+inset;
    const underLeaf = profile(d,depth+gauge,false,open)-thickness;
    return lerp(z,underLeaf,support)+inset;
  }
  const z0 = height(0,right);
  const z1 = height(0,left);
  const bend = direction * (card ? .022 : .235);
  // Transfer load just after the sewn margin passes vertical. Preserve the
  // taller stack's clearance until the leaf is entirely on the shorter side.
  const inner = p - arc*bend*.86;
  const transfer = z0>z1 ? smooth(clamp((inner-.54)/.17)) : smooth(clamp((inner-.29)/.17));
  const hinge = lerp(z0,z1,transfer);
  const rest = p === 0 || p === 1;
  const rows = rest ? 0 : NY;
  // A cross-section is shared by all rows. Compute the two resting
  // tangents just once before varying their interpolation with grip height.
  const sections = columns.map(u=>{
    const d = width*u;
    return { d, r:height(d,right), l:height(d,left),
      h:halfHeight(u,card), occlusion:1-open*(card ? .25 : .42)*Math.exp(-d/.27)
        -.075*Math.exp(-(width-d)/.035) };
  });
  for (let j=0; j<=rows; j++) {
    const v = j/NY;
    let x = 0, z = hinge;
    const bias = (v-.5)*(grip-.5)*2*arc*(card ? .012 : loose ? .32 : .22);
    for (let i=0; i<=NX; i++) {
      const u = columns[i], {d,r,l,h,occlusion} = sections[i];
      const q = (u + (i ? columns[i-1] : 0))/2;
      // Let the free edge curl more than the sewn margin under the finger.
      // The extra bend dies away on landing, including a reversed drag.
      const curl = loose ? .46*q*q*arc : 0;
      const f = clamp(p + arc*bend*((2*q-1)*(.86+curl) + bias*3*q));
      const section = sections[i];
      if (!rest && i && j===0) {
        const previous = sections[i-1];
        const step = d-previous.d, dr = r-previous.r, dl = l-previous.l;
        section.a = Math.atan2(dr,step);
        section.b = Math.PI-Math.atan2(dl,step);
        section.length = Math.hypot(step,lerp(dr,dl,p));
      }
      if (rest) {
        x = p ? -d : d;
        z = p ? l : r;
      } else if (i) {
        const angle = lerp(section.a,section.b,f), length = section.length;
        x += Math.cos(angle)*length;
        z += Math.sin(angle)*length;
      }
      const offset = thickness/2;
      const nx = -Math.sin(Math.PI*f)*offset, nz = Math.cos(Math.PI*f)*offset;
      // A resting sheet is cylindrical, so reuse its cross-section for every row.
      for (let row=j; row<=(rest ? NY : j); row++) {
        const k = 3*(row*(NX+1)+i);
        const y = (2*row/NY-1)*h;
        front[k]=x+nx; front[k+1]=y; front[k+2]=z+nz;
        back[k]=x-nx; back[k+1]=y; back[k+2]=z-nz;
        tint[k]=occlusion; tint[k+1]=occlusion; tint[k+2]=occlusion;
      }
    }
  }
}
