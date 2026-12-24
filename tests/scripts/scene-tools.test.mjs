import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {sceneUtils} from '../../js/scene-tools.js';
test('mesh expansion preserves instance colors and leaves source groups unchanged',()=>{
 const geometry=new T.BoxGeometry();const red=new T.MeshBasicMaterial({color:0xffffff});
 const instanced=new T.InstancedMesh(geometry,red,2);instanced.setColorAt(1,new T.Color(0,1,0));
 const group=sceneUtils().meshesFromInstances(instanced);
 assert.equal(group.children[1].material.color.g,1);assert.equal(group.children[1].material.color.r,0);
 assert.equal(red.color.r,1);
 const mesh=new T.Mesh(geometry,[red,red,red,red,red,red]);const groups=JSON.stringify(geometry.groups);
 const split=sceneUtils().meshesFromMaterials(mesh);
 assert.ok(split.isGroup);assert.equal(split.children.length,6);assert.equal(JSON.stringify(geometry.groups),groups);
 assert.ok(sceneUtils().meshesFromMaterials(new T.Mesh(geometry,red)).isGroup);
});
const drawing=({castShadow,receiveShadow,layers,renderOrder,frustumCulled})=>({castShadow,receiveShadow,layers:layers.mask,renderOrder,frustumCulled});
test('expanded meshes keep the shadow, layer and drawing-order settings of their source',()=>{
 const geometry=new T.BoxGeometry(),material=new T.MeshBasicMaterial();
 const configure=mesh=>{mesh.castShadow=mesh.receiveShadow=true;mesh.layers.set(2);mesh.renderOrder=5;mesh.frustumCulled=false;return mesh;};
 const expected={castShadow:true,receiveShadow:true,layers:4,renderOrder:5,frustumCulled:false};
 const instances=sceneUtils().meshesFromInstances(configure(new T.InstancedMesh(geometry,material,2)));
 const parts=sceneUtils().meshesFromMaterials(configure(new T.Mesh(geometry,Array(6).fill(material))));
 assert.equal(instances.children.length,2);assert.equal(parts.children.length,6);
 const batch=configure(new T.BatchedMesh(1,24,36,material));batch.addInstance(batch.addGeometry(geometry));
 const batched=sceneUtils().meshesFromBatch(batch,false);assert.equal(batched.children.length,1);
 for(const group of [instances,parts,batched]) {
  // A nonzero order here would sort the whole group after every mesh outside it.
  assert.equal(group.renderOrder,0);
  for(const mesh of group.children)assert.deepEqual(drawing(mesh),expected);
 }
});
test('expanded meshes keep the sorting group of a source inside an ordered group',()=>{
 const geometry=new T.BoxGeometry(),material=new T.MeshBasicMaterial();
 const batch=new T.BatchedMesh(1,24,36,material);batch.addInstance(batch.addGeometry(geometry));
 const tools=sceneUtils();
 for(const [source,expand] of [
  [new T.InstancedMesh(geometry,material,1),tools.meshesFromInstances],
  [new T.Mesh(geometry,material),tools.meshesFromMaterials],
  [batch,mesh=>tools.meshesFromBatch(mesh,false)],
 ]) {
  // The nearest Group decides, also through objects that are not groups.
  const outer=new T.Group(),inner=new T.Group(),plain=new T.Object3D();
  outer.renderOrder=9;inner.renderOrder=5;outer.add(inner);inner.add(plain);plain.add(source);source.renderOrder=2;
  const group=expand(source);
  assert.equal(group.renderOrder,5);assert.equal(group.children[0].renderOrder,2);
 }
});
test('instance expansion rejects untintable materials before cloning any',()=>{
 const tinted=new T.MeshBasicMaterial(),untintable=new T.MeshNormalMaterial();let clones=0;
 tinted.clone=()=>{clones++;return new T.MeshBasicMaterial();};
 const instanced=new T.InstancedMesh(new T.BoxGeometry(),[tinted,untintable],1);instanced.setColorAt(0,new T.Color(0,1,0));
 assert.throws(()=>sceneUtils().meshesFromInstances(instanced),/color-based material/);
 assert.equal(clones,0);
});
