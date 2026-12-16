import * as THREE from 'three';
import { grid, canvas, H, W, clamp, lerp, smooth } from './common.js';
import { NX, NY, BOARD, columns, halfHeight, pose, stock } from './paper.js';

const perimeter = [];
for (let i=0;i<=NX;i++) perimeter.push(i);
for (let j=1;j<=NY;j++) perimeter.push(j*(NX+1)+NX);
for (let i=NX-1;i>=0;i--) perimeter.push(NY*(NX+1)+i);

// The board, individual leaves and exposed stacks all use the same cut path.
// Extra rows at the block edge create little steps between groups of sheets.
function edge(group, layers) {
  const geometry = grid(perimeter.length-1, layers);
  const pos = geometry.attributes.position;
  const colors = new THREE.BufferAttribute(new Float32Array(3*pos.count),3);
  geometry.setAttribute('color', colors);
  const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({
    vertexColors:true, side:THREE.DoubleSide, roughness:.9
  }));
  mesh.frustumCulled = false;
  mesh.receiveShadow = mesh.castShadow = true;
  group.add(mesh);
  return { mesh, draw(a,b,card,sign,open) {
    const stack = layers>1;
    for (let j=0;j<=layers;j++) {
      const t = j/layers;
      const board = stack && j >= layers-1;
      const boardTop = j === layers-1;
      const band = stack ? (j%2 ? .63 : .97) + Math.sin(123*j)*.06 : .86;
      for (let i=0;i<perimeter.length;i++) {
        const k=3*perimeter[i], n=j*perimeter.length+i;
        const u=columns[perimeter[i]%(NX+1)];
        let x = lerp(a[k],b[k],t), y=a[k+1], z=lerp(a[k+2],b[k+2],t);
        if (stack) {
          const spread = open*clamp(a[k+2]-.04)*.27;
          const depth = clamp((j-(card ? 1 : 0))/(layers-(card ? 3 : 2)));
          const stagger = .005*Math.sin(43*j+u*8) + .003*Math.cos(j*94);
          if (board) {
            x = sign*(W+.067+spread)*u;
            y += Math.sign(y)*(card ? 0 : .045);
            z = boardTop ? BOARD : 0;
          } else if (j && !(card && j===1)) {
            x = a[k]+sign*u*(depth*spread+stagger-(card ? .062 : 0));
            y += Math.sign(y)*(stagger*.65-(card ? .04 : 0));
            z = lerp(card ? b[k+2] : a[k+2],BOARD,depth);
          }
        }
        pos.setXYZ(n,x,y,z);
        const kraft = board || (card && (!stack || j<=1));
        if (kraft && u<.083) colors.setXYZ(n,.016,.015,.015);
        else if (kraft) colors.setXYZ(n,.39,.223,.105);
        else colors.setXYZ(n,band,band*.93,band*.78);
      }
    }
    pos.needsUpdate = colors.needsUpdate = true;
    geometry.computeVertexNormals();
  }};
}

function surface(group, reverse, colors, material) {
  const geo=grid(NX,NY);
  geo.setAttribute('color',colors);
  const uv = geo.attributes.uv;
  for(let i=0;i<uv.count;i++) {
    const u=columns[i%(NX+1)];
    uv.setX(i,reverse ? 1-u : u);
    // Trim the artwork with the die cut instead of warping rules into corners.
    const v=uv.getY(i);
    uv.setY(i,.5+(v-.5)*halfHeight(u,false)/(H/2));
  }
  const mesh = new THREE.Mesh(geo, material);
  mesh.frustumCulled=false;
  mesh.castShadow=mesh.receiveShadow=true;
  group.add(mesh);
  return mesh;
}

// Print maps are shared with the page cache. The monochrome relief follows the
// actual ink, folds and bookplate, so it responds to the moving light direction.
function printMaterial(reverse) {
  return new THREE.MeshStandardMaterial({
    side:reverse ? THREE.BackSide : THREE.FrontSide,
    vertexColors:true, roughness:.94, shadowSide:THREE.DoubleSide
  });
}
function ink(face, texture, card) {
  const m=face.material;
  if (m.map===texture) return;
  m.map=texture;
  m.bumpMap=texture;
  m.bumpScale=card ? .58 : .055;
  m.roughness=card ? .79 : .96;
  m.needsUpdate=true;
}

function leaf(parent, block) {
  const group=new THREE.Group();
  parent.add(group);
  const colors = new THREE.BufferAttribute(new Float32Array(3*(NX+1)*(NY+1)),3);
  const front=surface(group,false,colors,printMaterial(false));
  const back=surface(group,true,colors,printMaterial(true));
  const rim=edge(group,1);
  const stackGroup=new THREE.Group();
  group.add(stackGroup);
  const stack=block ? edge(stackGroup,26) : null;
  const a=front.geometry.attributes.position, b=back.geometry.attributes.position;
  function place(sheet,p,open,grip,tex,direction,dragged,support) {
    const left=p===1;
    const pile=block && (left ? sheet.left : sheet.right)>.001;
    group.visible=true;
    front.visible=!block || !left;
    back.visible=!block || left;
    // One double-sided shadow caster per sheet, at both endpoints too.
    front.castShadow=!left && p<=.5;
    back.castShadow=!front.castShadow;
    pose(sheet,p,open,grip,a.array,b.array,colors.array,direction,dragged,support);
    colors.needsUpdate=true;
    for (const mesh of [front,back]) {
      if (!mesh.visible) continue;
      const geo=mesh.geometry;
      geo.attributes.position.needsUpdate=true;
      geo.computeVertexNormals();
      geo.computeBoundingSphere();
      ink(mesh,tex(2*sheet.index+Number(mesh===back)),sheet.card);
    }
    rim.mesh.visible=!pile;
    stackGroup.visible=pile;
    if (pile) stack.draw(left ? b.array : a.array,left ? a.array : b.array,sheet.card,left ? -1 : 1,open);
    else rim.draw(a.array,b.array,sheet.card);
  }
  return { group, place, front, back };
}

function binding(parent) {
  const geo=grid(36,1);
  const weave=new THREE.CanvasTexture(canvas(96,96,(c,w,h)=>{
    c.fillStyle='#252426'; c.fillRect(0,0,w,h);
    for(let i=0;i<w;i+=3){
      c.fillStyle='#080709'; c.fillRect(i,0,1,h);
      c.fillStyle='#dad4ba24'; c.fillRect(0,i,w,1);
    }
  }));
  weave.wrapS=weave.wrapT=THREE.RepeatWrapping;
  weave.repeat.set(2,16);
  weave.colorSpace=THREE.SRGBColorSpace;
  const cloth=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({
    map:weave,bumpMap:weave,bumpScale:.2,side:THREE.DoubleSide,roughness:.86
  }));
  cloth.frustumCulled=false;
  cloth.castShadow=true;
  parent.add(cloth);
  return (signed, hinge) => {
    const s=Math.sign(signed), closed=Math.abs(signed);
    cloth.visible=closed>.002;
    if (!cloth.visible) return;
    // The end of the cloth is sewn to the moving board's outside corner.
    const x=hinge?.getX(0) ?? 0;
    const z=hinge?.getZ(0) ?? .568;
    const r=Math.hypot(x,z)*.5;
    for(let j=0;j<=1;j++) for(let i=0;i<=36;i++){
      const theta=i*Math.PI/36;
      const t=(1-Math.cos(theta))*.5;
      geo.attributes.position.setXYZ(j*37+i,x*t-s*r*Math.sin(theta), (j-.5)*(H+.09), .001+z*t);
    }
    geo.attributes.position.needsUpdate=true;
    geo.computeVertexNormals();
  };
}

export function model(scene,count,tex) {
  const paper=Array.from({length:count},(_,i)=>stock(i,count));
  const blocks=[leaf(scene,true),leaf(scene,true)];
  const airborne=[];
  const sew=binding(scene);
  let last=[];
  function draw(spread, flying, signed, path=[]) {
    const open=1-Math.abs(signed);
    // Hidden sheets in a long run travel with the sampled leaf above them.
    const first=flying.length ? path.indexOf(flying[0].index) : -1;
    const lastFlying=flying.length ? path.indexOf(flying.at(-1).index) : -1;
    const left=flying.length ? path[first-1] ?? path[0]-1 : spread-1;
    const right=flying.length ? path[lastFlying+1] ?? path.at(-1)+1 : spread;
    const held=flying.length===1 && flying[0].dragged && !paper[flying[0].index].card;
    const progress=held ? smooth(flying[0].p) : null;
    for(const [side,index] of [left,right].entries()){
      const block=blocks[side];
      block.group.visible=!!paper[index];
      if (block.group.visible && (index!==last[side] || open!==last[2] || progress!==last[4])) {
        const support=held ? (side ? 1-progress : progress) : 0;
        block.place(paper[index],1-side,open,.5,tex,1,false,support);
      }
    }
    let hinge;
    flying.forEach(({index,p,grip,direction,dragged},k)=>{
      airborne[k] ??= leaf(scene,false);
      airborne[k].place(paper[index],p,open,grip,tex,direction,dragged);
      if(paper[index].card) {
        const outside=index===0 ? airborne[k].front : airborne[k].back;
        hinge=outside.geometry.attributes.position;
      }
    });
    if(hinge || signed!==last[3]) sew(signed,hinge);
    last=[left,right,open,signed,progress];
    for(let i=flying.length;i<airborne.length;i++) {
      const leaf=airborne[i];
      if (!leaf.group.visible) continue;
      leaf.group.visible=false;
      // The mesh pool lives longer than the page cache. Release old canvases.
      for(const face of [leaf.front,leaf.back]) face.material.map=face.material.bumpMap=null;
    }
  }
  function targets() {
    return [blocks[0].back,blocks[1].front].filter(mesh=>mesh.parent.visible);
  }
  return {draw,targets,blocks,airborne};
}
