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
    // Keep the fork open to the camera while varying the orientation.
    if(key==='arbol') angle=.24+.43*Math.sin(angle);
    props.push({ key,x,z,size,angle });
    if(key!=='arbol') dot(x+.11*size,z,size*.39,size*.29,'#3b2f4a73');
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
  // The banks and the floor use the same centre line as the terrain mesh.
  for(const [radius,tone] of [[.86,'#7E5634'],[.6,'#5C3F2A'],[.54,'#7E5634']]){
    ctx.beginPath();
    for(const side of [-1,1]) for(let j=0;j<=480;j++){
      const x=side<0?j/10:48-j/10;
      ctx.lineTo(x,canal(x)+side*(radius+.06*random()));
    }
    ctx.fillStyle=tone;ctx.fill();
  }
  ctx.save();
  ctx.beginPath();
  for(const side of [-1,1]) for(let j=0;j<=240;j++){
    const x=side<0?j/5:48-j/5;
    ctx.lineTo(x,canal(x)+side*.54);
  }
  ctx.clip();
  // Shrinkage cracks branch from scattered Y-junctions, tapering into the mud.
  for(let x=0;x<48;x+=.13+random()*.32){
    const z=canal(x)+random()*.96-.48, angle=random()*6.28;
    for(let arm=0;arm<3;arm++){
      let a=x,b=z;
      for(let j=0;j<3;j++){
        const theta=angle+arm*2.09+random()*1.38-.69, length=.044+random()*.108;
        ctx.beginPath();ctx.moveTo(a,b);
        a+=length*Math.cos(theta);b+=length*Math.sin(theta);
        ctx.lineTo(a,b);
        ctx.strokeStyle='#5C3F2A';ctx.lineWidth=.043-j*.014;ctx.stroke();
      }
    }
  }
  for(let x=.5;x<48;x+=1.77+random()){
    const z=canal(x)-.13+random()*.26;
    for(const [r,color] of [[1.15,'#5C3F2A'],[1,'#24708F'],[.76,'#3FA3C8']]){
      dot(x,z,r*.388,r*.168,color,.24);
      dot(x+.242,z+.051,r*.257,r*.133,color,-.39);
    }
    dot(x+.03,z-.044,.161,.019,'#cfe6f2');
  }
  ctx.restore();
  for(const x of [6.6,9.16,12.21]) place('junco',x,canal(x)+(x>10?.87:-.87),.84);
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
        if(abs(y)>.85 && c.g>c.r){
          float bank=1.-smoothstep(1.35,2.36,abs(y));
          c*=mix(.94,1.32,smoothstep(.135,.36,c.g));
          c+=bank*smoothstep(.08,.22,c.g)*vec3(.18,.215,.078);
        }
        // Offset the toe of the grade on dry clay. The far slope catches
        // sunlight, with a narrow occlusion seam where it meets the bed.
        if(abs(y)<.9 && (abs(w.x-10.3)>.73 || abs(y)>=.56) && c.r>c.g && (!flowing || abs(y)>.57)){
          float bank=smoothstep(.53,.82,abs(y));
          float light=mix(.64,y<0.?2.42:1.38,bank);
          c=vec3(.084)+light*max(vec3(.052,.018,0.),c*.87-vec3(.036));
        }
        float sight=texture2D(fogMap,p).r;
        c=mix(vec3(.066,.064,.097),c,.18+.82*sight);
        gl_FragColor=vec4(mix(c,vec3(.66,.48,.29),ash*.36),1.);
      }`
  });
  // Extra rows only along the cut. Leave a level crossing under the planks.
  const rows=[-Infinity,-.85,-.51,.51,.85,Infinity];
  const terrain=new T.PlaneGeometry(48,48,192,rows.length-1);
  const {position,uv}=terrain.attributes;
  for(let i=0;i<position.count;i++) {
    const x=position.getX(i)+24, offset=rows[Math.floor(i/193)];
    const z=T.MathUtils.clamp(canal(x)+offset,0,48);
    position.setY(i,24-z);
    if(Math.abs(offset)<.6 && Math.abs(x-10.3)>.74) position.setZ(i,-.2);
    uv.setY(i,1-z/48);
  }
  const plane=new T.Mesh(terrain,material);
  plane.rotation.x=-Math.PI/2;plane.position.set(24,0,24);scene.add(plane);
  return { props, flowing:material.uniforms.flowing, update(distant) {
    for(let i=0;i<2304;i++) fog.image.data[i]=distant?255:[0,102,255][game.map.fog[0][i]];
    fog.needsUpdate=true;
    if(game.opening) material.uniforms.ash.value=Math.max(0,(game.tick+game.opening.penalty)/game.opening.deadline*3-2);
  }};
}
