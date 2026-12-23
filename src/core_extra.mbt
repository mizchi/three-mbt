///|
/// An invalid track name or a property that cannot be animated.
#derive(Debug)
pub suberror AnimationError {
  AnimationError(String)
}

///|
/// The components in x, y order, so `for value in vector` works.
pub fn Vector2::iter(self : Vector2) -> Iter[Double] {
  [self.x(), self.y()].iter()
}

///|
pub fn Vector3::iter(self : Vector3) -> Iter[Double] {
  [self.x(), self.y(), self.z()].iter()
}

///|
pub fn Vector4::iter(self : Vector4) -> Iter[Double] {
  [self.x(), self.y(), self.z(), self.w()].iter()
}

///|
pub fn Quaternion::iter(self : Quaternion) -> Iter[Double] {
  [self.x(), self.y(), self.z(), self.w()].iter()
}

///|
/// The red, green and blue components in the working color space.
pub fn Color::iter(self : Color) -> Iter[Double] {
  [self.r(), self.g(), self.b()].iter()
}

///|
/// The rotation order of Euler values created by three.js itself.
pub fn Euler::default_order() -> EulerOrder {
  XYZ
}

///|
extern "js" fn html_element_from_id(id : String) -> Nullable[HtmlElement] =
  #| id => document.getElementById(id)

///|
pub fn HtmlElement::from_id(id : String) -> HtmlElement? {
  html_element_from_id(id).to_option()
}

///|
extern "js" fn EventDispatcher::dispatch_ffi(
  self : EventDispatcher,
  kind : String,
  data : Nullable[String],
) -> Unit =
  #| (self, kind, data) => self.dispatchEvent(data === null ? { type: kind } : { type: kind, data: JSON.parse(data) })

///|
/// Calls every listener of kind in registration order before returning.
pub fn EventDispatcher::dispatch(
  self : EventDispatcher,
  kind : String,
  data? : Json,
) -> Unit {
  self.dispatch_ffi(kind, Nullable::from_option(data.map(x => x.stringify())))
}

///|
extern "js" fn DispatchedEvent::data_text(
  self : DispatchedEvent,
) -> Nullable[String] =
  #| self => { try { return self.data === undefined ? null : JSON.stringify(self.data) ?? null; } catch { return null; } }

///|
/// The payload passed to dispatch(). None when absent or not serializable.
pub fn DispatchedEvent::data(self : DispatchedEvent) -> Json? {
  match self.data_text().to_option() {
    None => None
    Some(text) => (@json.parse(text) |> Some) catch { _ => None }
  }
}

///|
/// Run a raising parser and keep its error inside the JavaScript loader.
fn[T] guarded_parser(parse : (Bytes) -> T raise) -> (Bytes) -> JsResult[T] {
  bytes => {
    JsResult::from_result(Ok(parse(bytes))) catch {
      LoadError(message) => JsResult::from_result(Err(message))
      error => JsResult::from_result(Err(error.to_string()))
    }
  }
}

///|
#module("@mizchi/three-mbt/core-extra")
extern "js" fn new_data_texture_loader(
  parse : (Bytes) -> JsResult[TextureData],
) -> DataTextureLoader = "dataTextureLoader"

///|
/// Loads a custom uncompressed format. parse receives the whole file; an error
/// it raises reaches the caller as LoadError.
pub fn DataTextureLoader::DataTextureLoader(
  parse : (Bytes) -> TextureData raise,
) -> DataTextureLoader {
  new_data_texture_loader(guarded_parser(parse))
}

///|
#module("@mizchi/three-mbt/core-extra")
extern "js" fn new_compressed_texture_loader(
  parse : (Bytes) -> JsResult[CompressedTextureData],
) -> CompressedTextureLoader = "compressedTextureLoader"

///|
/// Loads a custom block-compressed container. parse receives each file; an error
/// it raises reaches the caller as LoadError.
pub fn CompressedTextureLoader::CompressedTextureLoader(
  parse : (Bytes) -> CompressedTextureData raise,
) -> CompressedTextureLoader {
  new_compressed_texture_loader(guarded_parser(parse))
}

///|
#module("@mizchi/three-mbt/core-extra")
extern "js" fn renderer_with_options(
  canvas : Nullable[Canvas],
  antialias : Bool,
  alpha : Bool,
  depth : Bool,
  stencil : Bool,
  premultiplied_alpha : Bool,
  preserve_drawing_buffer : Bool,
  power_preference : PowerPreference,
  logarithmic_depth_buffer : Bool,
  reversed_depth_buffer : Bool,
  output_buffer_type : TextureDataType,
) -> WebGLRenderer = "rendererWithOptions"

///|
/// Creates a renderer with explicit context settings. Defaults follow three.js,
/// except that antialias is on, as in WebGLRenderer().
pub fn WebGLRenderer::with_options(
  canvas? : Canvas,
  antialias~ : Bool = true,
  alpha~ : Bool = false,
  depth~ : Bool = true,
  stencil~ : Bool = false,
  premultiplied_alpha~ : Bool = true,
  preserve_drawing_buffer~ : Bool = false,
  power_preference~ : PowerPreference = DefaultPower,
  logarithmic_depth_buffer~ : Bool = false,
  reversed_depth_buffer~ : Bool = false,
  output_buffer_type~ : TextureDataType = UnsignedByte,
) -> WebGLRenderer {
  renderer_with_options(
    Nullable::from_option(canvas),
    antialias,
    alpha,
    depth,
    stencil,
    premultiplied_alpha,
    preserve_drawing_buffer,
    power_preference,
    logarithmic_depth_buffer,
    reversed_depth_buffer,
    output_buffer_type,
  )
}

///|
extern "js" fn WebGLRenderer::render_buffer_direct_ffi(
  self : WebGLRenderer,
  camera : Camera,
  scene : Scene,
  geometry : BufferGeometry,
  material : Material,
  object : Object3D,
  group : Nullable[GeometryGroup],
) -> Unit =
  #| (self, camera, scene, geometry, material, object, group) => self.renderBufferDirect(camera, scene, geometry, material, object, group)

///|
/// Issues one draw call inside a render callback, without culling or sorting.
pub fn WebGLRenderer::render_buffer_direct(
  self : WebGLRenderer,
  camera : Camera,
  scene : Scene,
  geometry : BufferGeometry,
  material : Material,
  object : Object3D,
  group? : GeometryGroup,
) -> Unit {
  self.render_buffer_direct_ffi(
    camera,
    scene,
    geometry,
    material,
    object,
    Nullable::from_option(group),
  )
}
