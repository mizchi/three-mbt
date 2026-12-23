///|
/// Side length of the square test canvas.
let size : Int32 = 64

///|
/// An orange 1x1 square in front of a dark blue background, seen from z = 3.
priv struct Stage {
  renderer : @three.WebGLRenderer
  scene : @three.Scene
  perspective : @three.PerspectiveCamera
  camera : @three.Camera
  square : @three.Mesh
}

///|
fn quad(width : Double, color : Int32) -> @three.Mesh {
  @three.Mesh(
    @three.PlaneGeometry(width, width).as_buffer_geometry(),
    @three.MeshBasicMaterial(color).as_material(),
  )
}

///|
fn Stage::Stage(alpha~ : Bool = false) -> Stage {
  let renderer = @three.WebGLRenderer(antialias=false, alpha~)
  renderer.set_pixel_ratio(1)
  renderer.set_size(size, size)
  renderer.dom_element().append_to_body()
  let scene = @three.Scene()
  scene.set_background(Some(@three.Color::from_hex(0x204060)))
  let perspective = @three.PerspectiveCamera(45, 1, 0.1, 100)
  perspective.as_object3d().set_position_xyz(0, 0, 3)
  perspective.as_object3d().update_matrix_world(true)
  let square = quad(1, 0xff8000)
  scene.add(square.as_object3d()) |> ignore
  { renderer, scene, perspective, camera: perspective.as_camera(), square, }
}

///|
fn Stage::draw(self : Stage) -> Bytes {
  self.renderer.render(self.scene, self.camera)
  read_canvas(self.renderer)
}

///|
fn Stage::dispose(self : Stage) -> Unit {
  self.renderer.dom_element().remove()
  self.renderer.dispose()
  self.renderer.force_context_loss()
}

///|
/// RGBA rows of the canvas from bottom to top, before the browser presents it.
extern "js" fn read_canvas(renderer : @three.WebGLRenderer) -> Bytes =
  #| renderer => {
  #|   const gl = renderer.getContext();
  #|   const { drawingBufferWidth: width, drawingBufferHeight: height } = gl;
  #|   const pixels = new Uint8Array(width * height * 4);
  #|   gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  #|   gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
  #|   return pixels;
  #| }

///|
/// A texture of one opaque color.
fn solid(red : Byte, green : Byte, blue : Byte) -> @three.Texture {
  let texture = @three.DataTexture::from_rgba(
    Bytes::from_array([red, green, blue, b'\xff']),
    1,
    1,
  ).as_texture()
  texture.mark_needs_update()
  texture
}

///|
/// All pixels of a byte render target.
fn Stage::read_target(self : Stage, target : @three.WebGLRenderTarget) -> Bytes {
  let pixels = Bytes::make(target.width() * target.height() * 4, b'\x00')
  self.renderer.read_render_target_pixels(
    target,
    0,
    0,
    target.width(),
    target.height(),
    pixels,
  )
  pixels
}
