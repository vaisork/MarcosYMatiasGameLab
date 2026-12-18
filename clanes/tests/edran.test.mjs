import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = name => readFileSync(new URL('../assets/edran/'+name,import.meta.url));
function inspect(name,limit) {
  const gltf=JSON.parse(read(name+'.gltf'));
  assert.equal(gltf.asset.version,'2.0');
  assert.equal(gltf.images[0].uri,'tela.png');
  for (const buf of gltf.buffers) assert.equal(read(buf.uri).length,buf.byteLength);
  const [mesh]=gltf.meshes;
  assert.equal(mesh.primitives.length,1);
  const [p]=mesh.primitives;
  const count=gltf.accessors[p.indices].count;
  assert.ok(count>0 && count%3===0 && count/3<=limit,name);
  for(const attr of ['POSITION','NORMAL','COLOR_0','TEXCOORD_0']) assert.ok(attr in p.attributes);
  return gltf;
}
test('Valdren has a shared 512² atlas and a single skinned primitive per troop at both distances',()=>{
  const png=read('tela.png');
  assert.deepEqual([png.readUInt32BE(16),png.readUInt32BE(20)],[512,512]);
  for(const name of ['zanquero','hortelano','hondero','carretero','salteador']) {
    const base=inspect(name,2500), lod=inspect(name+'-lod',1200);
    const joints=g=>g.skins[0].joints.map(i=>g.nodes[i].name);
    assert.deepEqual(joints(lod),joints(base));
    assert.ok(joints(base).length<=40);
    assert.deepEqual(base.animations.map(a=>a.name).sort(),['atacar','caminar','casa','golpe','idle','trabajar']);
  }
});
test('buildings and irrigation props respect the mesh budget',()=>{
  for(const name of ['torre','casa','granero']) {
    const building=inspect(name,6000);
    assert.equal(building.animations.length,3);
    assert.ok(building.skins[0].joints.length<=4);
  }
  for(const name of ['arbol','junco','roca','cerca','huerto','cuarzo']) inspect(name,300);
});

test('Valdren silhouettes keep their game-scale ratios and equipment',()=>{
  function bounds(name) {
    const doc=JSON.parse(read(name+'.gltf'));
    const {POSITION}=doc.meshes[0].primitives[0].attributes;
    const {min,max}=doc.accessors[POSITION];
    return max.map((v,i)=>v-min[i]);
  }
  const [,farmer]=bounds('hortelano'), [,scout]=bounds('zanquero');
  const [,driver,cart]=bounds('carretero');
  assert.ok(Math.abs(scout/farmer-1.5)<.01);
  assert.ok(cart>driver);
  assert.ok(Math.abs(bounds('granero')[1]*.75/(bounds('casa')[1]*.91)-1.4)<.02);
  assert.ok(bounds('torre')[1]>bounds('torre')[0]*2);
  assert.ok(inspect('hondero',2500).nodes.some(n=>n.name==='honda'));
  inspect('empalizada',300);
});
