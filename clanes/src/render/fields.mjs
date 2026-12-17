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
    dot(x+.11*size,z,size*.39,size*.29,'#35233840');
  }
  ctx.fillStyle = '#91bc50';
  ctx.fillRect(0,0,48,48);
  for (let i=0;i<22000;i++) {
    const x=random()*48,z=random()*48;
    const wet = Math.sin(x*1.6+z)+Math.cos(z*2.5-x*.75);
    dot(x,z,.08+random()*.84,.08+random()*.33,wet>0?'#36854426':'#e9d25230',random());
  }
  function path(points,width) {
    ctx.lineCap = ctx.lineJoin = 'round';
    for (const [spread,paint] of [[1.48,'#b6b44e'],[1.19,'#d29951'],[1,'#e6b566'],[.66,'#efc478']]) {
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
    if(game.map.terrain[i]===2) ctx.fillStyle='#43bbc9',ctx.fillRect(x-.52,z-.52,1.04,1.04);
    else if(game.map.terrain[i]===1 && random()<.64) place('arbol',x,z,.65+random()*.65);
  }
  for (let i=0;i<79000;i++) {
    const x=random()*48,z=random()*48,r=.015+random()*.092;
    dot(x,z,r,r*.58,i%2?'#fff49f38':'#63422e26',random());
  }
  for (let i=0;i<540;i++) {
    const x=3+random()*24,z=16+random()*16;
    if (Math.abs(z-24.6)<1.02 || game.map.resources.some(r=>Math.hypot(x-r.x-.5,z-r.z-.5)<1.6)) continue;
    for(let j=0;j<8;j++) {
      const a=x+random()*.47,b=z+random()*.32;
      dot(a,b,.019,.089,j%2?'#679834':'#dae85a',random()*1.5-.75);
      if (i%4===1) dot(a,b-.074,.041,.04,j%3?'#fff297':'#ff9c2d');
    }
    if(i%5===0) place('roca',x,z,.15+random()*.33);
  }
  // Shallow, fordable irrigation channel. Deep blue cells still follow the path grid.
  const canal = x=>26.92+.51*Math.sin(x*.61);
  for(let i=0;i<960;i++){
    const x=i/20,z=canal(x);
    dot(x,z,.14,.74+random()*.074,'#795138');
    dot(x,z,.116,.638,'#d6ad61');
    dot(x,z,.105,.576,'#25afc7');
    dot(x,z,.086,.452,'#2285ad');
    if (i%8===0) {
      const side=i%16===0?1:-1;
      place(i%24===0?'junco':'roca',x,z+.613*side,.33+random()*.53);
    }
  }
  for(let i=0;i<37;i++){
    const x=1+i*.76;
    if(i<6 || i>17) place('arbol',x,20.15+random()*.77,.76+random()*.44);
    if(i%2===0) place('cerca',x,29.95+Math.sin(x)*.13,1,.05);
  }
  for (const [x,z] of [[6.05,23.7],[6.62,22.45],[7.67,21.45],[8.98,20.78],[14.57,21.1],[15.44,21.86],[7.4,28.89],[8.68,29.17],[9.89,29.33]]) {
    place('arbol',x,z,.88+random()*.33);
    place('roca',x+.24,z+.5,.93);
  }
  for (const [x,z] of [[8.51,22.56],[7.28,25.68],[14.05,22.55],[15.99,22.65]]) place('cerca',x,z,1,.09);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  const fog = new T.DataTexture(new Uint8Array(48*48),48,48,T.RedFormat);
  fog.magFilter = fog.minFilter = T.LinearFilter;
  const material = new T.ShaderMaterial({
    uniforms:{ map:{value:map}, time, fogMap:{value:fog}, ash:{value:0} },
    vertexShader:`varying vec2 p;void main(){p=vec2(uv.x,1.-uv.y);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`
      varying vec2 p;
      uniform sampler2D map,fogMap;
      uniform float time,ash;
      void main(){
        vec2 w=p*48.;
        vec3 c=texture2D(map,vec2(p.x,1.-p.y)).rgb;
        float y=w.y-26.92-.51*sin(w.x*.61);
        if(abs(y)<.57){
          float x=w.x-time*.62;
          float wave=sin(y*34.+sin(x*6.)+time*3.)+.6*sin(y*18.+x*4.-time*2.);
          float foam=smoothstep(.43,.54,abs(y)+.041*wave);
          c=mix(vec3(.012,.32,.49),vec3(.066,.74,.72),.39+.14*wave+y*.55);
          c+=vec3(.68,.88,.85)*(foam*.59+smoothstep(1.37,1.6,wave)*.86);
          float plank=abs(w.x-10.3);
          if(plank<.73 && abs(y)<.56){
            float f=fract(w.x*5.);
            c=mix(vec3(.178,.059,.029),vec3(.61,.305,.093),smoothstep(.04,.16,f)-.19*f+.083*sin(w.y*27.));
          }
        }
        float sight=texture2D(fogMap,p).r;
        c=mix(vec3(.29,.28,.33),c,.43+.57*sight);
        gl_FragColor=vec4(mix(c,vec3(.66,.48,.29),ash*.36),1.);
      }`
  });
  const plane=new T.Mesh(new T.PlaneGeometry(48,48),material);
  plane.rotation.x=-Math.PI/2;plane.position.set(24,0,24);scene.add(plane);
  return { props, update(distant) {
    for(let i=0;i<2304;i++) fog.image.data[i]=distant?255:[0,102,255][game.map.fog[0][i]];
    fog.needsUpdate=true;
    if(game.opening) material.uniforms.ash.value=Math.max(0,(game.tick+game.opening.penalty)/game.opening.deadline*3-2);
  }};
}
