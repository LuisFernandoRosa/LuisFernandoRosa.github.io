import * as THREE from 'three';
import { canvas, H, W, lerp, clamp, smooth } from './common.js';

// A shadow for each cover, foreshortened independently as its hinge rises.
// The broad penumbra and the darker contact band share one baked texture.
function shadow(scene, sign) {
  const map=new THREE.CanvasTexture(canvas(512,640,(c,w,h)=>{
    c.fillStyle='#211b11';
    for(const [radius,opacity,x,y] of [[38,.44,20,31],[16,.46,10,16],[5,.48,3,4]]) {
      c.filter='blur('+radius+'px)';
      c.globalAlpha=opacity;
      c.beginPath();
      c.roundRect(84+x,84+y,w-168,h-168,10);
      c.fill();
    }
  }));
  const mesh=new THREE.Mesh(new THREE.PlaneGeometry(1,1),new THREE.MeshBasicMaterial({
    map,transparent:true,depthWrite:false
  }));
  scene.add(mesh);
  return exposure=>{
    mesh.visible=exposure>0;
    mesh.material.opacity=exposure;
    mesh.scale.set((W+.15)*exposure*512/344,(H+.1)*640/472,1);
    mesh.position.x=sign*(W+.15)*exposure/2;
  };
}

export function studio(scene, renderer, reduced) {
  const camera=new THREE.PerspectiveCamera(25,1,.5,80);
  const leftShadow=shadow(scene,-1), rightShadow=shadow(scene,1);
  const daylight=new THREE.DirectionalLight(0xfff4de,2.03);
  daylight.position.set(-6,6,13);
  daylight.castShadow=true;
  Object.assign(daylight.shadow.camera,{left:-7,right:7,bottom:-7,top:7,near:.5,far:36});
  daylight.shadow.mapSize.set(2048,2048);
  daylight.shadow.bias=-.00018;
  daylight.shadow.normalBias=.016;
  daylight.shadow.radius=5;
  const bounce=new THREE.DirectionalLight(0xe7eeff,.59);
  bounce.position.set(7,-4,5);
  scene.add(daylight,bounce,new THREE.HemisphereLight(0xfffdf9,0xb7ad98,1.46));
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.autoUpdate=false;
  renderer.shadowMap.type=THREE.PCFShadowMap;

  let compact=false;
  const mouse=new THREE.Vector2(), aim=new THREE.Vector2();
  function resize() {
    camera.aspect=innerWidth/innerHeight;
    compact=camera.aspect<.99;
    camera.updateProjectionMatrix();
    const budget=Math.sqrt(4e6/(innerWidth*innerHeight));
    renderer.setPixelRatio(Math.min(budget,clamp(devicePixelRatio,1.4,2)));
    renderer.setSize(innerWidth,innerHeight,false);
  }
  resize();
  function point(x,y) {
    if (!reduced) aim.set(2*x/innerWidth-1,2*y/innerHeight-1);
  }
  function frame(dt,signed,focus,lift) {
    const closed=Math.abs(signed);
    mouse.lerp(aim,1-Math.exp(-dt*7.5));
    const wide=2*W+1.5;
    const width=lerp(compact ? W+.55 : wide,W+1.32,closed);
    const height=lerp(H+2,H+3.18,closed);
    // Compensate focal length as the page rises toward the lens. The raised
    // corners stay framed without a large change in the size of the spread.
    const arc=smooth(lift);
    const fov=lerp(25,13,arc);
    if (camera.fov!==fov) {
      camera.fov=fov;
      camera.updateProjectionMatrix();
    }
    const field=Math.max(height,width/camera.aspect);
    const dist=field/(2*Math.tan(fov*Math.PI/360))*(1+.068*arc);
    // Leave room for the cut end of the bookmark on a left-hand page.
    const center=W*.5*signed+(compact ? (W*.5*focus+.115*(1-focus)/2)*(1-closed) : 0);
    const tilt=THREE.MathUtils.degToRad(lerp((compact ? 4 : 8.5)+closed*10,4,arc));
    const x=closed*2.85+mouse.x*lerp(.40,1.09,closed);
    const y=-.48+.49*arc;
    camera.position.set(center+x,y-dist*Math.sin(tilt)-mouse.y*lerp(.28,.77,closed),dist*Math.cos(tilt));
    camera.lookAt(center,y,.18);
    camera.rotateZ(-signed*(compact ? .054 : .086)*(1-arc));
    camera.updateMatrixWorld();
    const cast=smooth(clamp(1-2*closed));
    leftShadow(signed>0 ? cast : 1);
    rightShadow(signed<0 ? cast : 1);
    return mouse.distanceToSquared(aim)>1e-6;
  }
  return {camera, resize, frame, point, get compact(){return compact;},
    get scale(){return innerHeight/(2*camera.position.z*Math.tan(camera.fov*Math.PI/360));}};
}
