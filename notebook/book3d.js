// The layout engine owns all text and pagination. This module owns navigation
// and schedules frames only while the physical book, camera or ribbon moves.
import * as THREE from 'three';
import { clamp, lerp, smooth, H, W } from './engine/common.js';
import { collection } from './engine/collection.js';
import { studio } from './engine/studio.js';
import { motion, route } from './engine/motion.js';
import { NX, columns } from './engine/paper.js';

const options=new URLSearchParams(location.search);
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
const NB=window.NB || await new Promise(resolve=>
  addEventListener('nb:built',()=>resolve(window.NB),{once:true}));

async function start() {
  if(NB.claimed) return;
  const {desk}=NB;
  let selected,count,volume,print,book,ribbon,closing;
  const renderer=new THREE.WebGLRenderer({alpha:true,antialias:true});
  const scene=new THREE.Scene();
  const cameraRig=studio(scene,renderer,reduced);
  const {camera}=cameraRig;
  const canvas=renderer.domElement;
  const hit=document.getElementById('hit');
  const live=document.getElementById('live');
  const pages=s=>[2*s-1,2*s].filter(i=>i>=0 && i<2*count);
  const binding=s=>s===0 ? 1 : s===count ? -1 : 0;
  let spread=0, focus=1, pan=1, signed=1;
  let turning=null, loading=false, pending=null, down=null;
  let frameId=0, previous=0, refresh=true;
  const gallery=await collection(scene,renderer,cameraRig.compact,NB,reduced,wake);
  const busy=()=>loading || !!turning;
  const blocked=()=>desk.active<0 || gallery.flying || closing;


  // Link strokes are printed along the actual curved page, using the same
  // cross-section as the raycast. Keyboard and pointer use identical targets.
  const stroke=new THREE.Mesh(new THREE.PlaneGeometry(1,1,32,1),
    new THREE.MeshBasicMaterial({color:0xc94321,side:THREE.DoubleSide,transparent:true,opacity:.85}));
  stroke.visible=false;
  stroke.frustumCulled=false;
  scene.add(stroke);
  function highlight(link,side) {
    stroke.visible=!!link && !busy();
    if (stroke.visible) {
      const mesh=side<0 ? book.blocks[0].back : book.blocks[1].front;
      const src=mesh.geometry.attributes.position;
      const dst=stroke.geometry.attributes.position;
      for(let i=0;i<=32;i++) {
        const x=link.x+link.w*i/32;
        const u=clamp(side<0 ? 1-x/volume.W : x/volume.W);
        let col=1;
        while(col<NX && columns[col]<u) col++;
        const f=(u-columns[col-1])/(columns[col]-columns[col-1]);
        const slope=spread===1 && side<0 ? (link.w*(i/32-.5)*.052) : 0;
        const y=H/2-(link.y+link.h-(link.roomy ? 22 : 4)-slope)/100;
        for(let j=0;j<2;j++) dst.setXYZ(j*33+i,
          lerp(src.getX(col-1),src.getX(col),f),y-j*.027,
          lerp(src.getZ(col-1),src.getZ(col),f)+.009);
      }
      dst.needsUpdate=true;
    }
    wake();
  }

  function links() {
    hit.replaceChildren();
    for(const page of pages(spread)) {
      const side=page%2 ? -1 : 1;
      if (cameraRig.compact && focus!==side) continue;
      for(const link of print.linksOf(page)) {
        const a=document.createElement('a');
        a.href=link.href;
        a.textContent=link.label;
        a.onfocus=()=>highlight(link,side);
        a.onblur=()=>highlight();
        if (link.internal) a.onclick=e=>{e.preventDefault();desk.visit(link.id);};
        else {a.target='_blank';a.rel='noopener';}
        hit.append(a);
      }
    }
  }
  function announce() {
    live.textContent=pages(spread)
      .filter(page=>!cameraRig.compact || (page%2 ? -1 : 1)===focus)
      .map(print.textOf).join(' ');
    links();
  }

  // Only keep the spread, its neighbours and the index resident. Loading one
  // page per idle callback avoids a burst of canvas work after each landing.
  let generation=0;
  function warm() {
    const token=++generation;
    const keep=new Set([spread,spread+1,spread-1,volume.indexSpread()].flatMap(pages));
    print.trim(keep);
    const todo=[...keep].filter(i=>!print.texNow(i));
    const idle=window.requestIdleCallback || (fn=>setTimeout(fn,80));
    function next() {
      if (todo.length) idle(async()=>{
        if(token!==generation || busy()) return;
        try {await print.tex(todo.shift());} catch { /* retry on demand */ }
        next();
      });
    }
    next();
  }

  function finish() {
    signed=binding(spread);
    turning=null;
    refresh=true;
    wake();
    if(closing) {
      pending=null;
      if(spread) navigate(0,1);
      else closing();
      return;
    }
    if(!spread) {
      pending=null;
      desk.visit('');
      return;
    }
    announce();
    warm();
    if(pending) {
      const request=pending;
      pending=null;
      navigate(...request);
    }
  }
  async function navigate(to,side,drag=null,grip) {
    if (to<0 || to>count) return;
    if (busy()) { if(!drag) pending=[to,side]; return; }
    highlight();
    if (to===spread) {
      focus=side;
      announce();
      wake();
      return;
    }
    loading=true;
    generation++;
    const path=reduced ? [] : route(spread,to);
    const high=new Set([...pages(spread),...pages(to)]);
    const needed=new Set([...high,...path.flatMap(i=>[2*i,2*i+1])]);
    try {
      await Promise.all([...needed].map(i=>print.tex(i,high.has(i)||path.length===1)));
    } catch(error) {
      console.warn('Unable to draw notebook spread',error);
      loading=false;
      if(closing) spread=0;
      finish();
      return;
    }
    loading=false;
    if(reduced || (drag?.released && !drag.commit)) {
      if (!drag || drag.commit) {spread=to;focus=side;}
      pan=focus;
      finish();
      return;
    }
    const slow=clamp(Number(window.__nbSlow || options.get('slow')) || 1,.1,50);
    turning={to,side,path,step:motion(spread,to,count,drag,slow,grip)};
    wake();
  }
  function go(id) {
    const page=volume.ANCHOR[id];
    if(Number.isInteger(page)) navigate(Math.ceil(page/2),page%2 ? -1 : 1);
  }
  function step(dir,grip) {
    const current=turning?.to ?? spread;
    const side=turning?.side ?? focus;
    if(cameraRig.compact && current>0 && current<count && side!==dir) navigate(current,dir);
    else if(current===count-1 && dir===1) desk.visit('');
    else navigate(current+dir,current===0 ? 1 : -dir,null,grip);
  }

  const ray=new THREE.Raycaster(), cursor=new THREE.Vector2();
  function pick(e) {
    cursor.set(e.clientX*2/innerWidth-1,1-e.clientY*2/innerHeight);
    ray.setFromCamera(cursor,camera);
    const hit=ray.intersectObjects([...book.targets(),...ribbon.targets],false)[0];
    if (!hit) return null;
    if (ribbon.targets.includes(hit.object)) return {ribbon:true};
    const side=hit.object===book.blocks[0].back ? -1 : 1;
    const x=hit.uv.x*volume.W, y=(1-hit.uv.y)*volume.H;
    const page=spread*2+(side<0 ? -1 : 0);
    const link=print.linksOf(page).find(l=>x>=l.x-2 && x<=l.x+l.w+2 && y>=l.y-2 && y<=l.y+l.h+2);
    return {link,side,grip:hit.uv.y};
  }
  // Native pinch zoom remains available for fine print on short screens.
  function touchMode() {
    canvas.style.touchAction=window.visualViewport?.scale>1.01 ? 'auto' : 'pinch-zoom';
  }
  canvas.onpointerdown=e=>{
    if(window.visualViewport?.scale>1.01) return;
    if (blocked() || !e.isPrimary || e.button || busy()) return;
    canvas.setPointerCapture(e.pointerId);
    down={id:e.pointerId,x:e.clientX,y:e.clientY,hit:pick(e),at:e.timeStamp,scale:cameraRig.scale};
  };
  canvas.onpointermove=e=>{
    if (blocked() || !e.isPrimary) return;
    if (down && down.id===e.pointerId) {
      const dx=e.clientX-down.x, dy=e.clientY-down.y;
      if (down.hit?.ribbon) {
        if (!reduced) {
          const depth=Math.max(0,dy/cameraRig.scale);
          ribbon.rib.tension=Math.tanh(3*depth);
          ribbon.rib.pull=.7*Math.tanh(1.9*dx/cameraRig.scale/(1+depth));
          canvas.style.cursor='grabbing';
          wake();
        }
        return;
      }
      const dir=-Math.sign(dx);
      const leaf=spread>0 && spread<count;
      // In portrait mode the first swipe across an open spread moves the
      // camera to the facing page. Keep that pan attached to the same finger.
      if (!busy() && !reduced && cameraRig.compact && leaf && !down.drag &&
          (down.panning || (focus!==dir && Math.abs(dx)>Math.max(8,Math.abs(dy))))) {
        down.panning=true;
        down.pan=focus*(1-2*clamp(dx*focus/(W*down.scale)));
        wake();
        return;
      }
      const canTurn=cameraRig.compact ? !leaf || focus===dir : down.hit?.side===dir;
      if (!reduced && !busy() && down.hit && canTurn && Math.abs(dx)>Math.max(8,Math.abs(dy)) &&
          spread+dir>=0 && spread+dir<count) {
        down.drag={dir,amount:0,grip:down.hit.grip,velocity:0,last:e.timeStamp};
        navigate(spread+dir,spread===0 ? 1 : -dir,down.drag);
      }
      if (down.drag) {
        const d=down.drag;
        const distance=Math.min(innerWidth*.87,down.scale*W*1.55);
        const amount=clamp(-dx*d.dir/distance,0,.996);
        d.velocity=lerp(d.velocity,(amount-d.amount)*1000/Math.max(8,e.timeStamp-d.last),.48);
        d.amount=amount;
        d.last=e.timeStamp;
        canvas.style.cursor='grabbing';
        wake();
      }
      return;
    }
    if (busy() || e.pointerType!=='mouse') return;
    cameraRig.point(e.clientX,e.clientY);
    const h=pick(e);
    canvas.style.cursor=h?.link || h?.ribbon || (h && !spread) ? 'pointer' : h ? 'grab' : 'default';
    highlight(h?.link,h?.side);
  };
  function release(commit) {
    if (down?.drag) Object.assign(down.drag,{released:true,commit});
    ribbon.rib.pull=ribbon.rib.tension=0;
    down=null;
    canvas.style.cursor='default';
    wake();
  }
  canvas.onlostpointercapture=e=>{if(down?.id===e.pointerId) release(false);};
  canvas.onpointerup=e=>{
    if(down?.id!==e.pointerId) return;
    const {drag,hit,at,panning}=down;
    const dx=e.clientX-down.x,dy=e.clientY-down.y;
    if (drag) {
      const speed=e.timeStamp-drag.last<90 ? drag.velocity : 0;
      release(drag.amount+clamp(speed*.14,-.35,.35)>.29);
      return;
    }
    release(false);
    if (panning) {
      if (dx*focus>Math.min(105,innerWidth*.24) || (dx*focus>40 && e.timeStamp-at<290)) step(-focus);
      return;
    }
    if (hit?.ribbon) {
      if(dy>8 || Math.hypot(dx,dy)<=10) desk.visit(volume.id);
      return;
    }
    if(Math.abs(dx)>Math.max(40,Math.abs(dy)*1.25)) { step(-Math.sign(dx));return; }
    if(Math.hypot(dx,dy)>10 || e.timeStamp-at>900) return;
    if (hit?.link) {
      if(hit.link.internal) desk.visit(hit.link.id);
      else window.open(hit.link.href,'_blank','noopener');
    } else if (cameraRig.compact && spread>0 && spread<count) step(e.clientX<innerWidth*.28 ? -1 : 1,hit?.grip);
    else if (hit) step(hit.side,hit.grip);
  };
  canvas.onpointerleave=()=>{cameraRig.point(innerWidth/2,innerHeight/2);highlight();};
  function key(e) {
    if (blocked() || (e.target.closest('button') && ['Enter',' '].includes(e.key))) return;
    if (e.altKey || e.metaKey || e.ctrlKey) return;
    if(['ArrowRight',' ','PageDown'].includes(e.key) || (!spread && e.key==='Enter')) step(1);
    else if(['ArrowLeft','PageUp'].includes(e.key)) step(-1);
    else if(['Home','i','I'].includes(e.key)) desk.visit(volume.id);
    else return;
    e.preventDefault();
  }
  function wake() {
    if(frameId) return;
    previous=performance.now();
    frameId=requestAnimationFrame(frame);
  }
  function frame(now) {
    if(!selected) {frameId=0;return;}
    const dt=clamp((now-previous)/1000,0,.05);
    previous=now;
    let lift=0, moving=false;
    if (turning) {
      const state=turning.step(dt);
      lift=state.lift;
      signed=state.binding;
      pan=lerp(focus,turning.side,smooth(state.progress));
      if (state.done) {
        if(!state.cancelled) {spread=turning.to;focus=turning.side;}
        finish();
      } else {
        book.draw(state.spread,state.flying,signed,turning.path);
        moving=!state.resting;
      }
    }
    if (!turning) {
      if(refresh) book.draw(spread,[],signed);
      const goal=down?.pan ?? focus;
      pan=lerp(pan,goal,reduced ? 1 : 1-Math.exp(-dt*(down?.panning ? 32 : 11)));
      if (Math.abs(pan-goal)>.0001) moving=true;
      else pan=goal;
    }
    ribbon.rib.binding=signed;
    const cloth=ribbon.updateRibbon(dt);
    const arranging=gallery.arrange(now,dt,selected,signed);
    const cameraMoving=cameraRig.frame(dt,signed,pan,lift,gallery.zoom);
    renderer.shadowMap.needsUpdate=gallery.zoom===1 && (refresh || !!turning || cloth || !spread);
    renderer.render(scene,camera);
    refresh=false;
    frameId=arranging || moving || cameraMoving || cloth ? requestAnimationFrame(frame) : 0;
  }

  function bind(i) {
    selected=gallery.books[i];
    ({volume,print,book,ribbon}=selected);
    count=volume.N;
    spread=0;focus=pan=signed=1;
    refresh=true;
  }
  bind(0);
  if(!NB.claimed) frame(performance.now());
  if(!NB.claim()) {
    for(const item of gallery.books) item.print.dispose();
    renderer.dispose();
    return;
  }
  gallery.listen();
  touchMode();
  window.visualViewport?.addEventListener('resize',touchMode);
  document.getElementById('gl').append(canvas);
  document.body.classList.add('gl','ready');
  addEventListener('keydown',key);
  addEventListener('resize',()=>{cameraRig.resize();if(!blocked()) announce();wake();});
  if(options.has('debug') || options.has('slow')) window.__nb3d={
    renderer,camera,scene,get book(){return book;},get cur(){return spread;},
    get leaves(){return book.airborne.filter(l=>l.group.visible);}
  };
  desk.connect({
    select(i) {
      bind(i);
      warm();
      return gallery.travel(1);
    },
    go,
    async close() {
      release(false);
      highlight();
      generation++;
      pending=null;
      if(spread || busy()) await new Promise(resolve=>{
        closing=resolve;
        if(!busy()) navigate(0,1);
      });
      closing=null;
      print.trim(new Set([0]));
      hit.replaceChildren();
      cameraRig.point(innerWidth/2,innerHeight/2);
      await gallery.travel(0);
    }
  });
}

try { await start(); }
catch(error) { console.warn('Using CSS notebook',error); NB.fallback(); }
