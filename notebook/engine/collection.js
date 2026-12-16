import * as THREE from 'three';
import {W,lerp,clamp,smooth} from './common.js';
import {shadow} from './studio.js';
import {model} from './model.js';
import {printing} from './printing.js';
import {bookmark} from './bookmark.js';

// All three bindings stay in one scene. At full zoom the selected group's
// transform is identity, so every sheet and link uses the native paper frame.
export async function collection(scene,renderer,compact,library,reduced,wake) {
  const {desk,volumes}=library;
  const books=await Promise.all(volumes.map(async volume=>{
    const group=new THREE.Group(), binding=new THREE.Group();
    scene.add(group);
    group.add(binding);
    const print=await printing(volume,renderer,compact);
    await print.tex(0);
    const book=model(binding,volume.N,print.texNow);
    const ribbon=bookmark(binding,reduced);
    const left=shadow(group,-1),right=shadow(group,1);
    book.draw(0,[],1);
    ribbon.updateRibbon(0);
    return {group,binding,book,ribbon,print,volume,left,right,lift:0,hover:false};
  }));
  function listen() {
    books.forEach((item,i)=>{
      const link=desk.links[i];
      const hover=()=>{
        item.hover=link.matches(':focus-visible') || (matchMedia('(hover:hover)').matches && link.matches(':hover'));
        wake();
      };
      for(const event of ['pointerenter','pointerleave','focus','blur']) link.addEventListener(event,hover);
    });
  }
  let zoom=0, flight=null;
  function travel(target) {
    return new Promise(resolve=>{
      flight={start:performance.now(),from:zoom,target,resolve};
      wake();
    });
  }
  function arrange(now,dt,current,signed) {
    let moving=false;
    if(flight) {
      const t=reduced ? 1 : clamp((now-flight.start)/610);
      zoom=lerp(flight.from,flight.target,smooth(t));
      if(t===1) {flight.resolve();flight=null;}
      else moving=true;
    }
    const unit=16/innerHeight;
    books.forEach((item,i)=>{
      const {group,binding,left,right}=item;
      const selected=item===current;
      group.visible=selected || zoom<1;
      if(!group.visible) return;
      const {size,x,y,angle}=desk.slots[i];
      const goal=item.hover && desk.active<0 && !reduced ? 1 : 0;
      item.lift=lerp(item.lift,goal,reduced ? 1 : 1-Math.exp(-dt*14));
      if(Math.abs(goal-item.lift)<.001) item.lift=goal;
      else moving=true;
      const lift=item.lift;
      const scale=lerp(size*unit/W,1,selected ? zoom : 0);
      const rotation=-angle*Math.PI/180*(1-(selected ? zoom : 0));
      group.rotation.z=rotation;
      group.scale.setScalar(scale);
      // Move neighbours past the framing edge while the camera follows the
      // chosen book. Keep the shadow on the desk when the binding is picked up.
      const origin=desk.slots[desk.active] || desk.slots[0];
      const stacked=innerWidth/innerHeight<=.8 && Math.abs(y-origin.y)>size;
      const dx=selected ? x*(1-zoom) : x+(stacked ? 0 : Math.sign(x-origin.x)*innerWidth*zoom);
      const dy=selected ? y*(1-zoom) : y+(stacked ? Math.sign(y)*innerHeight*zoom : 0);
      group.position.set(W*.5+dx*unit-Math.cos(rotation)*scale*W*.5,
        -dy*unit-Math.sin(rotation)*scale*W*.5,0);
      binding.position.set(0,lift*.19,lift*.42);
      binding.rotation.y=-lift*.047;
      const side=selected ? signed : 1;
      const cast=smooth(clamp(1-2*Math.abs(side)));
      left(side>0 ? cast : 1);
      right((side<0 ? cast : 1)*(1-lift*.28));
    });
    return moving;
  }
  return {books,travel,arrange,listen,get zoom(){return zoom;},get flying(){return !!flight;}};
}
