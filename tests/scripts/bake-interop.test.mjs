import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {bakeMeshGeometry, bakeMeshHierarchy} from '../../js/bake.js';

test('baking freezes morph positions and bone normals while preserving hierarchy transforms', () => {
 const geometry=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute([0,0,0,1,0,0,0,1,0],3));
 geometry.computeVertexNormals();
 geometry.morphTargetsRelative=true;
 geometry.morphAttributes.position=[new T.Float32BufferAttribute([0,0,2,0,0,2,0,0,2],3)];
 geometry.setAttribute('skinIndex',new T.Uint16BufferAttribute(Array(12).fill(0),4));
 geometry.setAttribute('skinWeight',new T.Float32BufferAttribute([1,0,0,0,1,0,0,0,1,0,0,0],4));
 const mesh=new T.SkinnedMesh(geometry,new T.MeshStandardMaterial());
 const bone=new T.Bone();mesh.add(bone);mesh.bind(new T.Skeleton([bone]));
 mesh.morphTargetInfluences[0]=0.5;bone.rotation.y=Math.PI/2;
 const group=new T.Group();group.position.x=3;group.add(mesh);group.updateMatrixWorld(true);
 const result=bakeMeshGeometry(mesh);assert.equal(result.ok,true,result.error);
 const p=result.value.getAttribute('position'),n=result.value.getAttribute('normal');
 assert.ok(Math.abs(p.getX(0)-1)<1e-6);assert.ok(Math.abs(n.getX(0)-1)<1e-6);
 assert.equal(result.value.getAttribute('skinWeight'),undefined);
 assert.deepEqual(result.value.morphAttributes,{});
 const hierarchy=bakeMeshHierarchy(group);assert.equal(hierarchy.ok,true,hierarchy.error);
 assert.equal(hierarchy.value.children[0].position.x,3);assert.equal(hierarchy.value.children[0].children[0].isSkinnedMesh,undefined);
 assert.equal(mesh.morphTargetInfluences[0],0.5);assert.equal(geometry.getAttribute('position').getZ(0),0);
});

test('baked hierarchies keep the shadow and drawing-order settings of every mesh', () => {
 const root=new T.Group(),plain=new T.Object3D(),mesh=new T.Mesh(new T.BoxGeometry(),new T.MeshStandardMaterial());root.add(mesh,plain);
 root.renderOrder=3;plain.renderOrder=4;mesh.castShadow=mesh.receiveShadow=true;mesh.renderOrder=5;mesh.frustumCulled=false;
 const result=bakeMeshHierarchy(root);assert.equal(result.ok,true,result.error);
 const [baked]=result.value.children,[child,empty]=baked.children;
 assert.equal(baked.renderOrder,3);assert.equal(baked.castShadow,false);assert.equal(baked.frustumCulled,true);
 assert.equal(child.castShadow,true);assert.equal(child.receiveShadow,true);assert.equal(child.renderOrder,5);assert.equal(child.frustumCulled,false);
 assert.equal(empty.renderOrder,3);assert.equal(result.value.renderOrder,0);
 const nested=bakeMeshHierarchy(plain);assert.equal(nested.value.renderOrder,3);assert.equal(nested.value.children[0].renderOrder,3);
});
