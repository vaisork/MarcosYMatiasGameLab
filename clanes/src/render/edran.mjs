import * as T from '../../vendor/three/three.module.js';
import { GLTFLoader } from '../../vendor/three/GLTFLoader.js';
import { Effect, EffectAttribute, EffectComposer, EffectPass, RenderPass, BlendFunction } from '../../vendor/postprocessing/index.js';

const names = {
  Zanquero: 'zanquero', Hortelano: 'hortelano', Carretero: 'carretero',
  'Hondero de Surcos': 'hondero', 'Salteador desesperado': 'salteador',
  'Granero Mayor': 'casa', 'Cobertizo de Campo': 'granero', 'Torre de Hondas': 'torre'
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
varying vec3 light;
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
  vec4 world = instanceMatrix*p;
  n = normalize(mat3(instanceMatrix)*n);
  float sun = dot(n,vec3(-.56,.77,.31));
  float ramp = .44*smoothstep(-.25,.08,sun)+.44*smoothstep(.4,.85,sun);
  light = color.rgb*(vec3(.72,.71,.85)+vec3(1.04,.93,.74)*ramp);
  light *= instanceColor;
  paint=uv;
  gl_Position=projectionMatrix*viewMatrix*world;
}`;
const fragmentShader = `
uniform sampler2D atlas;
varying vec3 light;
varying vec2 paint;
void main(){ gl_FragColor=vec4(texture2D(atlas,paint).rgb*light,1.); }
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
  await Promise.all([...Object.values(names), 'junco','roca','arbol','huerto','cerca','cuarzo'].map(async key => {
    const { gltf, source } = await load(key);
    atlas ??= source.material.map;
    const rig = source.isSkinnedMesh && poses(gltf, source);
    const material = new T.ShaderMaterial({
      uniforms: { atlas: {value: atlas}, time, poses: { value: rig?.tex } },
      defines: rig ? { RIG: 1 } : ['arbol','junco','huerto'].includes(key) ? { WIND: 1 } : {},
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
      result[name] = {
        mesh, frames,
        add(x, z, size, angle = 0, clip = 'idle', elapsed = 0, color = 0xffffff, height = 0) {
          const index = mesh.count;
          if (index >= capacity) return;
          mesh.count++;
          transform.position.set(x, height, z);
          transform.rotation.y = angle;
          transform.scale.setScalar(size);
          transform.updateMatrix();
          mesh.setMatrixAt(index, transform.matrix);
          mesh.setColorAt(index, tint.set(color));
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
  const composer = new EffectComposer(renderer);
  const grade = new Effect('Atardecer', `
    void mainImage(const in vec4 inputColor, const in vec2 uv, const in float depth, out vec4 outputColor) {
      vec2 d = texelSize * .93;
      float delta = max(max(depth-readDepth(uv+vec2(d.x,0.)), depth-readDepth(uv-vec2(d.x,0.))),
                        max(depth-readDepth(uv+vec2(0.,d.y)), depth-readDepth(uv-vec2(0.,d.y))));
      float edge=smoothstep(.003,.009,delta);
      vec3 c=inputColor.rgb;
      c=mix(vec3(dot(c,vec3(.23,.68,.09))),c,1.09);
      c=c*vec3(1.05,1.,.95)+vec3(.006,.002,.007);
      vec2 r=uv-.5;
      outputColor=vec4(mix(c,vec3(.029,.013,.032),edge*.69)*(1.06-.44*dot(r,r)),1.);
    }`, { attributes: EffectAttribute.DEPTH, blendFunction: BlendFunction.NORMAL });
  composer.addPass(new RenderPass(scene, camera));
  composer.addPass(new EffectPass(camera, grade));
  return composer;
}
