import {Group} from 'three';

// three.js sorts by the renderOrder of the nearest Group first, then by that of
// the mesh. A new Group must repeat the order that applied to the source.
export function inheritedGroupOrder(object) {
 for(let parent=object.parent;parent;parent=parent.parent)if(parent.isGroup)return parent.renderOrder;
 return 0;
}

// Object3D settings that affect how an ordinary mesh is drawn. Transforms, names
// and user data are left to the caller.
export function copyDrawSettings(target,source) {
 target.castShadow=source.castShadow;target.receiveShadow=source.receiveShadow;
 target.layers.mask=source.layers.mask;target.frustumCulled=source.frustumCulled;
 target.renderOrder=target.isGroup&&!source.isGroup?inheritedGroupOrder(source):source.renderOrder;
 return target;
}

// The group that replaces a mesh. The meshes inside it carry the render order.
export function groupLike(mesh) {
 return copyDrawSettings(new Group().copy(mesh,false),mesh);
}
