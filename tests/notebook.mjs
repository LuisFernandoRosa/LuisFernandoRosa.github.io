// Run with node --test tests/notebook.mjs. No DOM, CDN or GPU needed.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { motion, route } from '../notebook/engine/motion.js';
import { stock, pose, NX, NY } from '../notebook/engine/paper.js';
import { smooth } from '../notebook/engine/math.js';

const count=18;
function geometry(index,p,open,grip,direction,dragged=false,support=0,n=count) {
  const buffers=Array.from({length:3},()=>new Float32Array(3*(NX+1)*(NY+1)));
  pose(stock(index,n),p,open,grip,...buffers,direction,dragged,support);
  return buffers;
}

test('lifting and landing converge to identical faces from either direction',()=>{
  for(const i of [0,1,8,16,17]) {
    for(const p of [0,1]) {
      const open=Number(!((i===0 && p===0) || (i===17 && p===1)));
      const rest=geometry(i,p,open,.5,1);
      for(const dir of [-1,1]) {
        const moving=geometry(i,p ? 1-1e-8 : 1e-8,open,.8,dir);
        assert.ok(moving.every((buffer,j)=>buffer.every((v,k)=>Math.abs(v-rest[j][k])<.00001)));
      }
    }
  }
});

test('the sheet clears both stacks from either corner throughout a turn',()=>{
  for (const n of [5,7,count]) for (let i=0;i<n;i++) {
    for(let step=1;step<100;step++) {
      const p=step/100;
      const open=i===0 ? smooth(p) : i===n-1 ? 1-smooth(p) : 1;
      for (const dragged of [false,true]) {
        const held=dragged && i>0 && i<n-1;
        const left=i>0 && geometry(i-1,1,open,.5,1,false,held?smooth(p):0,n)[1];
        const right=i<n-1 && geometry(i+1,0,open,.5,1,false,held?1-smooth(p):0,n)[0];
        for (const grip of [0,1]) for (const dir of [-1,1]) {
          const [a,b]=geometry(i,p,open,grip,dir,dragged,0,n);
          for (const row of [0,NY/2,NY]) for(let j=1;j<=NX;j++) {
            const k=3*(row*(NX+1)+j);
            const x=(a[k]+b[k])/2;
            const block=x<0 ? left : right;
            if(!block || Math.abs(x)>Math.abs(block[3*NX])) continue;
            let c=3;
            while(c<3*NX && Math.abs(block[c])<Math.abs(x)) c+=3;
            const t=(x-block[c-3])/(block[c]-block[c-3]);
            const z=block[c-1]+t*(block[c+2]-block[c-1]);
            assert.ok(Math.max(a[k+2],b[k+2])+.0001>=z,
              'intersection on leaf '+i+' at '+p+' in direction '+dir);
          }
        }
      }
    }
  }
});

test('the grip controls which corner leads the bend',()=>{
  for(const dir of [-1,1]) {
    const top=3*NY*(NX+1)+NX*3, bottom=NX*3;
    for(const grip of [0,1]) {
      const [face]=geometry(7,dir>0 ? .32 : .68,1,grip,dir);
      assert.equal(face[top+2]>face[bottom+2],grip===1);
    }
  }
});

test('all sampled runs expose the source and destination and settle on time',()=>{
  for(const fps of [30,60,120]) for(const [from,to] of [[0,1],[0,15],[15,2],[2,18],[18,2],[18,0],[8,9]]) {
    const path=route(from,to);
    assert.equal(path[0],Math.min(from,to));
    assert.equal(path.at(-1),Math.max(from,to)-1);
    assert.ok(path.length<=6);
    const tick=motion(from,to,count,null,1);
    let state;
    for(let i=0;i<2*fps;i++) {
      state=tick(1/fps);
      if (state.done) break;
    }
    assert.ok(state.done);
    assert.equal(state.spread,to);
    assert.equal(state.flying.length,0);
    assert.equal(state.binding,to===0 ? 1 : to===count ? -1 : 0);
  }
});

test('a reversed drag returns to the same page without advancing',()=>{
  const drag={amount:.68,grip:.75};
  const tick=motion(4,5,count,drag,1);
  for(let i=0;i<12;i++) tick(1/60);
  drag.amount=.1;
  for(let i=0;i<6;i++) tick(1/60);
  drag.released=true;
  drag.commit=false;
  let state;
  for(let i=0;i<60 && !state?.done;i++) state=tick(1/60);
  assert.ok(state.cancelled);
  assert.equal(state.spread,4);
  assert.equal(state.flying.length,0);
});

test('a held sheet can sleep, then respond to a new drag and release',()=>{
  const drag={amount:.42,grip:.1};
  const tick=motion(3,4,count,drag,1);
  for(let i=0;i<60;i++) tick(1/60);
  const held=tick(1/60);
  assert.ok(held.resting);
  assert.equal(held.flying[0].p,drag.amount);
  drag.amount=.68;
  const moved=tick(1/60);
  assert.ok(!moved.resting && moved.progress>held.progress);
  drag.released=drag.commit=true;
  let state;
  for(let i=0;i<60 && !state?.done;i++) state=tick(1/60);
  assert.equal(state.spread,4);
  assert.ok(state.done);
});

test('paper stays a single thin sheet and meets the exposed stack face',()=>{
  for(const n of [5,7,18]) for(const i of [1,n-2]) {
    const sheet=stock(i,n);
    const buffers=()=>Array.from({length:3},()=>new Float32Array(3*(NX+1)*(NY+1)));
    const moving=buffers(), rest=buffers();
    for(const dir of [-1,1]) for(const grip of [0,1]) {
      for(const p of [1e-8,.1,.35,.5,.65,.9,1-1e-8]) {
        pose(sheet,p,1,grip,...moving,dir,true);
        const [a,b]=moving;
        for(let k=0;k<a.length;k+=3) {
          const thickness=Math.hypot(a[k]-b[k],a[k+1]-b[k+1],a[k+2]-b[k+2]);
          assert.ok(Math.abs(thickness-.005)<1e-6);
        }
        if(p<.001 || p>.999) {
          const side=Math.round(p);
          pose(sheet,side,1,.5,...rest);
          assert.ok(moving[side].every((v,k)=>Math.abs(v-rest[side][k])<1e-5));
        }
      }
    }
  }
});

test('drag geometry persists through release and never applies to a click or stiff cover',()=>{
  const drag={amount:.45,grip:.8};
  const tick=motion(1,2,5,drag,1);
  assert.equal(tick(.04).flying[0].dragged,true);
  drag.released=drag.commit=true;
  assert.equal(tick(.04).flying[0].dragged,true);
  assert.equal(motion(1,2,5,null,1)(.04).flying[0].dragged,false);
  const cover=geometry(0,.4,smooth(.4),.8,1);
  const pulled=cover.map(a=>new Float32Array(a.length));
  pose(stock(0,count),.4,smooth(.4),.8,...pulled,1,true);
  assert.deepEqual(pulled,cover);
});

test('a turn exposes one sheet of depth at pickup and at landing',()=>{
  for (const n of [5,7,18]) for(let i=2;i<n-2;i++) {
    for(const side of [0,1]) {
      const page=geometry(i,side,1,.5,1,false,0,n);
      const below=geometry(i+(side?-1:1),side,1,.5,1,false,1,n);
      for(let k=2;k<page[side].length;k+=3) {
        assert.ok(Math.abs(page[side][k]-below[side][k]-.005)<1e-6);
        assert.ok(Math.abs(page[side][k]-page[1-side][k]-.005)<1e-6);
      }
    }
  }
});
