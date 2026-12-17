// One atlas for the whole lot. Keep the skeleton and curves editable in standard glTF.
import { NodeIO } from '../../vendor/gltf-transform/core.mjs';
import { readdir, writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';

const io = new NodeIO(), dir = process.argv[2];
for (const file of (await readdir(dir)).filter(f => f.endsWith('.glb')).sort()) {
  const name = file.slice(0, -4), doc = await io.read(dir + '/' + file), root = doc.getRoot();
  const mesh = root.listMeshes()[0].listPrimitives()[0], tris = mesh.getIndices().getCount() / 3;
  const skin = root.listSkins()[0], joints = skin?.listJoints().length ?? 0;
  const lod = name.endsWith('-lod'), clips = root.listAnimations().length;
  assert.equal(clips, !skin || lod ? 0 : joints > 4 ? 6 : 3);
  assert(tris <= (lod ? 1200 : !skin ? 300 : joints > 4 ? 2500 : 6000));
  assert(joints <= 40 && mesh.getAttribute('COLOR_0') && mesh.getAttribute('TEXCOORD_0'));
  const tex = root.listTextures()[0];
  assert.deepEqual(tex.getSize(), [512, 512]);
  tex.setURI('tela.png');
  // Quantize normalized attributes supported by core glTF, deduplicate sampler data.
  for (const field of ['COLOR_0', 'WEIGHTS_0', 'TEXCOORD_0']) {
    const attr = mesh.getAttribute(field);
    if (!attr) continue;
    const values = attr.getArray(), range = attr.getNormalized() ? 65535 : 1;
    const uv = field === 'TEXCOORD_0', Type = uv ? Uint16Array : Uint8Array;
    attr.setArray(Type.from(values, n => Math.round(n / range * (uv ? 65535 : 255)))).setNormalized(true);
  }
  const shared = new Map();
  for (const anim of root.listAnimations()) for (const smp of anim.listSamplers()) {
    for (const part of ['Input', 'Output']) {
      const a = smp['get'+part](), key = a.getType()+':'+a.getArray().join(',');
      if (!shared.has(key)) shared.set(key, a);
      else smp['set'+part](shared.get(key));
    }
  }
  for (const a of root.listAccessors()) if (a.listParents().length === 1) a.dispose();
  const { json, resources } = await io.writeJSON(doc, { basename: name });
  await writeFile('assets/edran/'+name+'.gltf', JSON.stringify(json)+'\n');
  for (const [uri, bytes] of Object.entries(resources)) await writeFile('assets/edran/'+uri, bytes);
  console.log(name, tris, joints, clips);
}
