///|
extern "js" fn SceneUtils::for_each_vertex(
  self : SceneUtils,
  object : Object3D,
  visit : (Vector3) -> Unit,
) -> Unit =
  #| (self, object, visit) => { self.reduceVertices(object, (_, vertex) => visit(vertex), undefined); }

///|
/// Fold the world-space vertices of every visible descendant, after morphing and
/// skinning. The vertex is reused between calls; clone it to keep it.
pub fn[T] SceneUtils::reduce_vertices(
  self : SceneUtils,
  object : Object3D,
  initial : T,
  f : (T, Vector3) -> T,
) -> T {
  let result = Ref(initial)
  self.for_each_vertex(object, fn(vertex) { result.val = f(result.val, vertex) })
  result.val
}
