import {Group} from 'three';

// Object3D settings that affect how an ordinary mesh is drawn. Transforms, names
// and user data are left to the caller.
export function copyDrawSettings(target,source) {
 target.castShadow=source.castShadow;target.receiveShadow=source.receiveShadow;
 target.layers.mask=source.layers.mask;target.frustumCulled=source.frustumCulled;
 // On a Group, renderOrder sorts all descendants against other groups. Other objects without geometry ignore it.
 target.renderOrder=target.isGroup&&!source.isGroup?0:source.renderOrder;
 return target;
}

// The group that replaces a mesh. The meshes inside it carry the render order.
export function groupLike(mesh) {
 return copyDrawSettings(new Group().copy(mesh,false),mesh);
}
