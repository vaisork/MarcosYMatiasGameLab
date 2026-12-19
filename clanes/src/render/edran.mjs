import * as T from '../../vendor/three/three.module.js';
import { GLTFLoader } from '../../vendor/three/GLTFLoader.js';
import { Effect, EffectAttribute, EffectComposer, EffectPass, RenderPass, BlendFunction } from '../../vendor/postprocessing/index.js';

const names = {
  Zanquero: 'zanquero', Hortelano: 'hortelano', Carretero: 'carretero',
  'Hondero de Surcos': 'hondero', 'Salteador desesperado': 'salteador',
  'Granero Mayor': 'granero', 'Cobertizo de Campo': 'casa', 'Torre de Hondas': 'torre'
};
export function model(e) {
  return names[e.name] ?? (e.type === 'building' ? 'granero' : e.owner ? 'salteador' : 'hortelano');
}

// Bake the six imported clips once. Each rigid vertex fetches just one joint.
// One row per pose, not a skeleton, mixer and draw call per soldier.
function poses(gltf, mesh) {
  const mixer = new T.AnimationMixer(gltf.scene), clips = {};
  const rows = [], mat = new T.Matrix4();
  for (const clip of gltf.animations) {
    const action = mixer.clipAction(clip);
    action.setLoop(T.LoopOnce, 1).play();
    action.clampWhenFinished = true;
    const count = Math.round(clip.duration * 24) + 1;
    clips[clip.name] = { first: rows.length, count };
    for (let i = 0; i < count; i++) {
      mixer.setTime(i / 24);
      gltf.scene.updateMatrixWorld(true);
      const row = [];
      mesh.skeleton.bones.forEach((bone, j) => {
        mat.multiplyMatrices(bone.matrixWorld, mesh.skeleton.boneInverses[j])
          .multiply(mesh.bindMatrix).toArray(row, j * 16);
      });
      rows.push(row);
    }
    action.stop();
  }
  const tex = new T.DataTexture(new Float32Array(rows.flat()), rows[0].length / 4, rows.length, T.RGBAFormat, T.FloatType);
  tex.needsUpdate = true;
  return { tex, clips };
}

const vertexShader = `
attribute vec4 color;
varying vec2 paint;
varying vec3 light, rim;
uniform float time;
#ifdef RIG
  uniform sampler2D poses;
  attribute vec4 skinIndex;
  attribute float frame;
#endif
void main(){
  vec4 p = vec4(position,1.);
  vec3 n = normal;
  #ifdef RIG
    ivec2 i = ivec2(int(skinIndex.x)*4,int(frame));
    mat4 m = mat4(texelFetch(poses,i,0),texelFetch(poses,i+ivec2(1,0),0),
                  texelFetch(poses,i+ivec2(2,0),0),texelFetch(poses,i+ivec2(3,0),0));
    p = m*p;
    n = mat3(m)*n;
  #endif
  #ifdef WIND
    p.x += sin(time*2.+instanceMatrix[3].x*2.)*p.y*.028;
  #endif
  paint=uv;
  vec4 world = instanceMatrix*p;
  n = normalize(mat3(instanceMatrix)*n);
  #ifdef CAST
    // Project along the same 50° sun ray onto the level field.
    world.xz += world.y * vec2(.716,.437);
    world.y = .009;
    paint=world.xz;
  #else
    float sun = dot(n,vec3(-.548,.766,-.335));
    float ramp = .43*smoothstep(-.49,.08,sun)+.57*smoothstep(.27,.8,sun);
    vec3 sky = mix(vec3(.147,.102,.042),vec3(.342,.552,.807),.5+.5*n.y);
    light = color.rgb * min(vec3(1.),instanceColor) * (vec3(.07,.05,.147)+
      1.77*(.35*sky+vec3(.09,.063,.044)+vec3(1.,.807,.54)*ramp));
    rim=vec3(0.);
    #ifdef TREE
      float skyward=smoothstep(-.36,.96,sun);
      light=vec3(.33+.45*skyward);
      rim=vec3(.052,.064,.039);
    #endif
    #ifdef RIG
      float edge=1.-abs(dot(n,normalize(cameraPosition-world.xyz)));
      rim=vec3(1.,.694,.352)*edge*edge*smoothstep(.0,.7,-sun)*.68;
      if(instanceColor.r>1.) { light*=.38; rim=vec3(.46); }
    #endif
  #endif
  gl_Position=projectionMatrix*viewMatrix*world;
}`;
const fragmentShader = `
uniform sampler2D atlas;
varying vec3 light, rim;
varying vec2 paint;
void main(){ gl_FragColor=vec4(texture2D(atlas,paint).rgb*light+rim,1.); }
`;

const loader = new GLTFLoader().setPath('./assets/edran/');
async function load(key) {
  const gltf = await loader.loadAsync(key + '.gltf');
  let source;
  gltf.scene.traverse(o => { if (o.isMesh) source = o; });
  return { gltf, source };
}
const transform = new T.Object3D(), tint = new T.Color();
export async function batches(scene, time) {
  // glTF files share one image. Cache its in-flight decode as well as the result.
  T.Cache.enabled = true;
  const result = {};
  let atlas;
  await Promise.all([...Object.values(names), 'empalizada','junco','roca','arbol','huerto','cerca','cuarzo'].map(async key => {
    const { gltf, source } = await load(key);
    atlas ??= source.material.map;
    const rig = source.isSkinnedMesh && poses(gltf, source);
    const material = new T.ShaderMaterial({
      uniforms: { atlas: {value: atlas}, time, poses: { value: rig?.tex } },
      defines: rig ? { RIG: 1 } : key==='arbol' ? { TREE:1, WIND:1 } : ['junco','huerto'].includes(key) ? { WIND: 1 } : {},
      vertexShader, fragmentShader
    });
    function make(name, geometry) {
      const capacity = rig ? 220 : 650;
      const mesh = new T.InstancedMesh(geometry, material, capacity);
      const frames = new T.InstancedBufferAttribute(new Float32Array(capacity), 1);
      if (rig) geometry.setAttribute('frame', frames);
      mesh.frustumCulled = false;
      mesh.count = 0;
      scene.add(mesh);
      let cast;
      if (rig || key==='arbol' || key==='cerca' || key==='empalizada') {
        // Shared instance buffers. Stencil prevents stacking translucent shadows.
        cast=new T.InstancedMesh(geometry,new T.ShaderMaterial({
          uniforms:material.uniforms,defines:{...material.defines,CAST:1},vertexShader,
          fragmentShader:`
            varying vec2 paint;
            void main(){
              // The level shadow plane bridges the sunken ditch. Soften
              // its tint there to keep the clay visible under the eaves.
              float bank=abs(paint.y-26.92-.51*sin(paint.x*.61));
              float opacity=min(${key==='arbol'?'0.14':'0.45'},.16+.29*smoothstep(.52,.91,bank));
              gl_FragColor=vec4(.070,.050,.147,opacity);
            }`,
          transparent:true,depthWrite:false,stencilWrite:true,stencilRef:1,
          stencilFunc:T.NotEqualStencilFunc,stencilZPass:T.ReplaceStencilOp
        }),0);
        cast.instanceMatrix=mesh.instanceMatrix;
        cast.instanceColor=null;
        cast.frustumCulled=false;
        cast.renderOrder=-1;
        scene.add(cast);
      }
      result[name] = {
        cast,
        mesh, frames,
        add(x, z, size, angle = 0, clip = 'idle', elapsed = 0, color = 0xffffff, height = 0, flash = false, squash = 1) {
          const index = mesh.count;
          if (index >= capacity) return;
          mesh.count++;
          transform.position.set(x, height, z);
          transform.rotation.y = angle;
          transform.scale.set(size/squash,size*squash,size/squash);
          transform.updateMatrix();
          mesh.setMatrixAt(index, transform.matrix);
          mesh.setColorAt(index, flash ? tint.setRGB(2,1,1) : tint.set(color));
          if (rig) {
            const { first, count } = rig.clips[clip] ?? rig.clips.idle;
            frames.setX(index, first + Math.floor(elapsed * 24) % count);
          }
        }
      };
    }
    make(key, source.geometry);
    if (rig && rig.clips.caminar) {
      const low = await load(key+'-lod');
      make(key+'-lod', low.source.geometry);
    }
  }));
  return result;
}

// Shallow depth discontinuities draw an ink edge; grade the same sample in one pass.
export function finish(renderer, scene, camera) {
  const composer = new EffectComposer(renderer,{stencilBuffer:true});
  const grade = new Effect('Atardecer', `
    void mainImage(const in vec4 inputColor, const in vec2 uv, const in float depth, out vec4 outputColor) {
      vec2 d = texelSize * 2.2;
      float delta = max(max(depth-readDepth(uv+vec2(d.x,0.)), depth-readDepth(uv-vec2(d.x,0.))),
                        max(depth-readDepth(uv+vec2(0.,d.y)), depth-readDepth(uv-vec2(0.,d.y))));
      float edge=smoothstep(.28,.62,delta*.5/((1.-depth+.00278)*(1.-depth+.00278)));
      vec3 c=inputColor.rgb;
      c=mix(vec3(dot(c,vec3(.23,.68,.09))),c,.576);
      const vec3 shadow=vec3(.028,.024,.044);
      c=max(shadow,c*1.91-.161);
      c=mix(c,vec3(.624,.791,.888),.15*smoothstep(.72,1.,uv.y));
      vec2 r=uv-.5;
      // Keep the violet shadow floor through the vignette at the map edges.
      c=mix(c,vec3(.028,.023,.042),edge*.88)*max(.73,1.16-2.29*dot(r,r));
      outputColor=vec4(max(c,shadow*.84),1.);
    }`, { attributes: EffectAttribute.DEPTH, blendFunction: BlendFunction.NORMAL });
  composer.addPass(new RenderPass(scene, camera));
  composer.addPass(new EffectPass(camera, grade));
  return composer;
}
