import { paint } from './sprites.mjs';
import * as T from '../../vendor/three/three.module.js';

// Orthographic impostors at < 30 pixels. Bake the same rig and light from eight
// directions. Camera tilt is fixed. No runtime readback during ordinary draws.
const clips = { idle:[0,48,4], caminar:[4,16,8], atacar:[12,15,6], trabajar:[18,24,6], golpe:[24,9,3], casa:[27,18,5] };
const size=32, step=Math.PI/4;
export async function distantAtlas(view) {
  const { renderer, camera, models }=view;
  const atlas = document.createElement('canvas'), ctx = atlas.getContext('2d',{willReadFrequently:true});
  atlas.width=512;atlas.height=512*5;
  const scene=new T.Scene(), c=new T.OrthographicCamera(-14,14,14,-14,.1,100);
  c.position.copy(camera.position).sub(view.center);c.lookAt(0,0,0);c.updateMatrixWorld();
  const right=new T.Vector3().setFromMatrixColumn(camera.matrixWorld,0);
  const up=new T.Vector3().setFromMatrixColumn(camera.matrixWorld,1);
  const pos=new T.Vector3(), offset={};
  const ratio=renderer.getPixelRatio();
  renderer.setPixelRatio(1);renderer.setSize(512,512,false);
  renderer.setClearColor(0,0);
  let row=0;
  for (const [name,batch] of Object.entries(models)) {
    if (!name.endsWith('-lod')) continue;
    const { mesh,frames }=batch;
    offset[name]=512*row++;
    // The contact shadow is part of each distant pose.
    ctx.fillStyle='#28163e66';
    for(let cell=0;cell<256;cell++) {
      ctx.beginPath();
      ctx.ellipse((cell%16+.5)*size,offset[name]+(Math.floor(cell/16)+.74)*size,8.8,4.8,0,0,2*Math.PI);
      ctx.fill();
    }
    scene.add(mesh);mesh.visible=true;
    // Split the atlas in two to stay within instance capacity.
    for (const half of [0,1]) {
      mesh.count=0;
      for(const [clip,[start,period,length]] of Object.entries(clips)) for(let i=0;i<length;i++) {
        const frame=start+i;
        if((frame>>4)!==half) continue;
        for (let a=0;a<8;a++) {
          pos.copy(right).multiplyScalar(((frame%16)-7.5)*1.75).addScaledVector(up,(7.5-2*a-half-.24)*1.75);
          batch.add(pos.x,pos.z,.334,step*a,clip,period*i/length/24,0xffffff,pos.y);
        }
      }
      mesh.instanceMatrix.needsUpdate=mesh.instanceColor.needsUpdate=frames.needsUpdate=true;
      renderer.render(scene,c);
      ctx.drawImage(renderer.domElement,0,offset[name]);
    }
    view.scene.add(mesh);mesh.count=0;
  }
  renderer.setPixelRatio(ratio);renderer.setSize(view.w,view.h,false);
  const canvas=view.ink.canvas.cloneNode();
  view.ink.canvas.before(canvas);
  let worker,local,pending=false;
  if(canvas.transferControlToOffscreen && window.Worker) {
    worker=new Worker(new URL('./sprites.mjs',import.meta.url),{type:'module'});
    const bitmap=await createImageBitmap(atlas);
    const target=canvas.transferControlToOffscreen();
    worker.postMessage({canvas:target,atlas:bitmap},[target,bitmap]);
    worker.onmessage=()=>{pending=false;};
  } else local=canvas.getContext('2d');
  let data=new Float32Array(4*220);
  return units=>{
    canvas.hidden=!units;
    if(!units || pending) return;
    if(data.length<units.length*4) data=new Float32Array(units.length*4);
    let i=0;
    for(const {key,x,y,angle,clip,elapsed} of units) {
      const [first,period,length]=clips[clip];
      const frame=first+Math.floor(elapsed*24*length/period)%length;
      const direction=(Math.round(angle/step)+8)%8;
      data[i++]=(frame%16)*size;
      data[i++]=offset[key]+(direction*2+(frame>>4))*size;
      data[i++]=x;data[i++]=y;
    }
    const message={w:view.w,h:view.h,pixels:Math.round(.875*view.h/view.camera.top),items:data.subarray(0,i)};
    if(worker) {
      worker.postMessage(message);
      pending=true;
    } else paint(local,atlas,message);
  };
}

// At map scale the sight mask changes more frequently than the landscape.
// Project the 48×48 mask onto the same ground plane as the resource nodes.
export function mapMist(view, fog) {
  const colors=[0x92463735,0x59463735,0];
  for(let i=0;i<fog.length;i++) view.sightColors[i]=colors[fog[i]];
  view.mist.putImageData(view.sight,0,0);
  if(view.dirty) {
    const c=view.camera, m=new T.Matrix4().multiplyMatrices(c.projectionMatrix,c.matrixWorldInverse);
    // Homogeneous world-to-CSS transform. Map canvas Y runs along world Z.
    const css=new T.Matrix4().set(view.w/2,0,0,view.w/2,0,-view.h/2,0,view.h/2,0,0,0,0,0,0,0,1);
    css.multiply(m).multiply(new T.Matrix4().makeRotationX(Math.PI/2));
    view.mist.canvas.style.transform='matrix3d('+css.elements.join(',')+')';
  }
}
