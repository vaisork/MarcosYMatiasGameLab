import * as T from '../../vendor/three/three.module.js';
import { sample } from './nimbora.mjs';

export function fields(scene, game, time) {
  const canvas = document.createElement('canvas'), ctx = canvas.getContext('2d');
  canvas.width = canvas.height = 2048;
  ctx.scale(2048/48,2048/48);
  let sequence = 0;
  const random = () => sample(sequence++, 73, game.seed);
  const dot = (x,z,w,h,color,angle=0) => {
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.ellipse(x,z,w,h,angle,0,Math.PI*2); ctx.fill();
  };
  const props = [];
  function place(key,x,z,size,angle = random()*6.28) {
    props.push({ key,x,z,size,angle });
    dot(x+.11*size,z,size*.39,size*.29,'#3b2f4a73');
  }
  ctx.fillStyle = '#668A3A';
  ctx.fillRect(0,0,48,48);
  for (let i=0;i<640;i++) {
    const x=random()*48,z=random()*48;
    const tone=Math.sin(x*.86+z)+Math.cos(z*.73-x*.5);
    dot(x,z,1+random()*1.4,.67+random()*.55,tone>0?'#7FA347':'#4A6634',random()-.5);
  }
  function path(points,width) {
    ctx.lineCap = ctx.lineJoin = 'round';
    for (const [spread,paint] of [[1.32,'#7E5634'],[1.18,'#98673c'],[1,'#B08048'],[.66,'#c69460']]) {
      ctx.strokeStyle=paint;ctx.lineWidth=width*spread;ctx.beginPath();
      for(const [x,z] of points) ctx.lineTo(x,z);
      ctx.stroke();
    }
  }
  path([[0,29],[6,27.3],[8.55,25.6],[11,25],[13.6,24.2],[17,25.3],[20,24.5],[24,24],[32,26],[48,19]],1.13);
  for (const r of game.map.resources) {
    const x=r.x+.5,z=r.z+.5;
    path([[x,z],[x-.43,(z+24.7)*.5],[x-1,24.7]],.48);
    if (r.kind!=='Carga') continue;
    ctx.fillStyle='#966037';ctx.fillRect(x-1.17,z-.9,2.34,1.8);
    for(let j=-2;j<=2;j++) {
      dot(x+j*.46,z,.219,.87,'#663d34');
      dot(x+j*.46-.03,z,.172,.84,'#bd7039');
    }
    for(const s of [-1,1]) place('cerca',x+1.18*s,z,.995,Math.PI/2);
  }
  for(let i=0;i<48*48;i++) {
    const x=i%48+.5,z=Math.floor(i/48)+.5;
    if(game.map.terrain[i]===2) ctx.fillStyle='#24708F',ctx.fillRect(x-.52,z-.52,1.04,1.04);
    else if(game.map.terrain[i]===1 && random()<.22) place('arbol',x,z,.58+random()*.26);
  }
  // A few clusters beside the cottage, away from the order targets.
  for(const [x,z] of [[7,21],[8,21.6],[9,21.3]]) for(let j=0;j<10;j++) {
    const a=x+random()*.44,b=z+random()*.29;
    dot(a,b,.042,.098,'#4A6634',random()*1.5-.75);
    dot(a,b-.074,.044,.04,j%3?'#fff3dc':'#e3b341');
  }
  // Shallow, fordable irrigation channel. Deep blue cells still follow the path grid.
  const canal = x=>26.92+.51*Math.sin(x*.61);
  for(let i=0;i<960;i++){
    const x=i/20,z=canal(x);
    dot(x,z,.14,.74+random()*.074,'#795138');
    dot(x,z,.116,.66,'#5C3F2A');
    dot(x,z,.105,.558,'#7E5634');
    if (i%23===0) {
      const side=i%16===0?1:-1;
      place('junco',x,z+.613*side,.33+random()*.53);
    }
  }
  // Staggered clay plates share their jagged boundaries along the channel.
  ctx.save();
  ctx.beginPath();
  for(const side of [-1,1]) for(let j=0;j<=240;j++){
    const x=side<0?j/5:48-j/5;
    ctx.lineTo(x,canal(x)+side*.548);
  }
  ctx.clip();
  let previous;
  for(let i=0;i<=161;i++){
    const row=[];
    for(let j=0;j<=5;j++){
      const x=i*.302+random()*.174-.171;
      const z=canal(x)-.81+j*.318+random()*.184;
      row.push([x,z]);
      if (!i || !j) continue;
      ctx.beginPath();
      for(const point of [previous[j-1],previous[j],row[j],row[j-1]]) ctx.lineTo(...point);
      ctx.closePath();
      ctx.fillStyle=['#90613e','#7E5634','#986946'][i*j%3];ctx.fill();
      ctx.strokeStyle='#503424';ctx.lineWidth=.023;ctx.stroke();
    }
    previous=row;
  }
  for(let x=.5;x<48;x+=1.77+random()){
    const z=canal(x)-.13+random()*.26;
    for(const [r,color] of [[1.15,'#5C3F2A'],[1,'#516776'],[.76,'#7493a0']]){
      dot(x,z,r*.388,r*.168,color,.24);
      dot(x+.242,z+.051,r*.257,r*.133,color,-.39);
    }
    dot(x+.03,z-.044,.161,.019,'#cfe6f2');
  }
  ctx.restore();
  for(const x of [5,6,7,8,9,13,14,15,16,17,24,25,26]) place('empalizada',x,30.4+Math.sin(x)*.13,1,.05);
  for(const [x,z] of [[6,20],[7,17],[14,18],[15,20],[7,29],[14,31],[21,19],[26,29]])
    place('arbol',x,z,.76+random()*.22);
  for(const [x,z,size] of [[7,26.1,.84],[7.55,26,.48],[7.5,26.3,.29],[15,26,.88],[20,27,.43]])
    place('roca',x,z,size);
  for(const [x,z] of [[6.1,22],[14.05,22.55],[15.99,22.65]]) place('cerca',x,z,1,.09);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  const fog = new T.DataTexture(new Uint8Array(48*48),48,48,T.RedFormat);
  fog.magFilter = fog.minFilter = T.LinearFilter;
  const material = new T.ShaderMaterial({
    uniforms:{ flowing:{value:!game.opening}, map:{value:map}, time, fogMap:{value:fog}, ash:{value:0} },
    vertexShader:`varying vec2 p;void main(){p=vec2(uv.x,1.-uv.y);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`
      varying vec2 p;
      uniform sampler2D map,fogMap;
      uniform float time,ash;
      uniform bool flowing;
      void main(){
        vec2 w=p*48.;
        vec2 stroke=sin(w.yx*5.+sin(w*3.))*.052+sin(w.yx*13.)*.021;
        vec3 c=texture2D(map,vec2(p.x,1.-p.y)+stroke*vec2(1.,-1.)/48.).rgb;
        float y=w.y-26.92-.51*sin(w.x*.61);
        if(abs(y)<.57){
          if(flowing){
            float x=w.x-time*.62;
            float wave=sin(y*34.+sin(x*6.)+time*3.)+.6*sin(y*18.+x*4.-time*2.);
            float foam=smoothstep(.43,.54,abs(y)+.041*wave);
            c=mix(vec3(.018,.162,.275),vec3(.05,.366,.578),smoothstep(.12,.52,abs(y)));
            c+=vec3(.806,.921,.939)*foam*.64;
            c+=vec3(.15,.196,.235)*(1.-smoothstep(.01,.07,abs(y+.16+.049*wave)));
          }
          float plank=abs(w.x-10.3);
          if(plank<.73 && abs(y)<.56){
            float f=fract(w.x*5.);
            c=mix(vec3(.178,.059,.029),vec3(.61,.305,.093),smoothstep(.04,.16,f)-.19*f+.083*sin(w.y*27.));
          }
        }
        float sight=texture2D(fogMap,p).r;
        c=mix(vec3(.064,.058,.103),c,.31+.69*sight);
        gl_FragColor=vec4(mix(c,vec3(.66,.48,.29),ash*.36),1.);
      }`
  });
  const plane=new T.Mesh(new T.PlaneGeometry(48,48),material);
  plane.rotation.x=-Math.PI/2;plane.position.set(24,0,24);scene.add(plane);
  return { props, flowing:material.uniforms.flowing, update(distant) {
    for(let i=0;i<2304;i++) fog.image.data[i]=distant?255:[0,102,255][game.map.fog[0][i]];
    fog.needsUpdate=true;
    if(game.opening) material.uniforms.ash.value=Math.max(0,(game.tick+game.opening.penalty)/game.opening.deadline*3-2);
  }};
}
