///|
let color_vertex : String =
  #|varying vec2 vUv;
  #|void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }

///|
priv struct Stage {
  renderer : @three.WebGLRenderer
  target : @three.WebGLRenderTarget
  scene : @three.Scene
  camera : @three.Camera
}

///|
fn Stage::Stage() -> Stage {
  let renderer = @three.WebGLRenderer(antialias=false)
  let target = @three.WebGLRenderTarget(8, 8)
  renderer.set_render_target(Some(target))
  {
    renderer,
    target,
    scene: @three.Scene(),
    camera: @three.OrthographicCamera(-1, 1, 1, -1, 0, 2).as_camera(),
  }
}

///|
fn Stage::dispose(self : Stage) -> Unit {
  self.target.dispose()
  self.renderer.dispose()
  self.renderer.force_context_loss()
}

///|
/// The center pixel of a full-screen quad drawn with the texture.
fn Stage::sample(self : Stage, texture : @three.Texture) -> Int32 {
  let geometry = @three.PlaneGeometry(2, 2).as_buffer_geometry()
  let basic = @three.MeshBasicMaterial(0xffffff)
  basic.set_map(Some(texture))
  let mesh = @three.Mesh(geometry, basic.as_material())
  self.scene.add(mesh.as_object3d()) |> ignore
  self.renderer.render(self.scene, self.camera)
  mesh.as_object3d().remove_from_parent() |> ignore
  geometry.dispose()
  basic.as_material().dispose()
  center_pixel(self.renderer, self.target)
}

///|
/// The center pixel of a mirror that reflects a cube texture.
fn Stage::reflect(self : Stage, texture : @three.Texture) -> Int32 {
  let geometry = @three.PlaneGeometry(2, 2).as_buffer_geometry()
  let basic = @three.MeshBasicMaterial(0xffffff)
  basic.set_env_map(Some(texture))
  let mesh = @three.Mesh(geometry, basic.as_material())
  self.scene.add(mesh.as_object3d()) |> ignore
  self.renderer.render(self.scene, self.camera)
  mesh.as_object3d().remove_from_parent() |> ignore
  geometry.dispose()
  basic.as_material().dispose()
  center_pixel(self.renderer, self.target)
}

///|
/// A DXT1 block of one RGB565 color.
fn dxt1_level(color : Int32) -> @three.CompressedMipLevel {
  let blocks = Bytes::from_array([
    (color & 0xff).to_byte(),
    (color >> 8).to_byte(),
    b'\x00',
    b'\x00',
    b'\x00',
    b'\x00',
    b'\x00',
    b'\x00',
  ])
  @three.CompressedMipLevel(blocks, 4, 4)
}

///|
/// DXT1 support, then pixels of a 2D and a cube texture and the exporter results.
#export_name("compressed_textures")
pub fn compressed_textures() -> @js_async.Promise[FixedArray[Int32]] {
  @js_async.Promise::from_async(async fn() {
    let stage = Stage()
    defer stage.dispose()
    if !stage.renderer.has_extension("WEBGL_compressed_texture_s3tc") {
      return [0]
    }
    let red = @three.CompressedTexture(
      [dxt1_level(0xf800)],
      4,
      4,
      RGB_S3TC_DXT1,
    )
    red.as_texture().set_min_filter(@three.MinificationFilter::Linear)
    red.as_texture().mark_needs_update()
    let plain = stage.sample(red.as_texture())
    let blue = @three.CompressedTexture(
      [dxt1_level(0x001f)],
      4,
      4,
      RGB_S3TC_DXT1,
    )
    let cube = @three.CompressedCubeTexture(FixedArray::make(6, blue))
    cube.as_texture().set_min_filter(@three.MinificationFilter::Linear)
    cube.as_texture().mark_needs_update()
    let reflected = stage.reflect(cube.as_texture())
    let basic = @three.MeshBasicMaterial(0xffffff)
    basic.set_map(Some(red.as_texture()))
    let mesh = @three.Mesh(
      @three.PlaneGeometry(1, 1).as_buffer_geometry(),
      basic.as_material(),
    )
    let exporter = @three.GLTFExporter()
    let options = @three.GLTFExportOptions()
    let mut rejected = 0
    try exporter.export_glb(mesh.as_object3d(), options~) catch {
      _ => rejected = 1
    } noraise {
      _ => ()
    }
    let bytes = exporter
      .set_texture_utils(@three.WebGLTextureUtils())
      .export_glb(mesh.as_object3d(), options~)
    let has_image = red.as_texture().image() is Some(_)
    [
      1,
      plain,
      reflected,
      rejected,
      bytes.length(),
      if has_image {
        1
      } else {
        0
      },
    ]
  })
}

///|
/// Pixels drawn from a caller-owned GPU buffer before and after a type change.
#export_name("gl_buffers")
pub fn gl_buffers() -> FixedArray[Int32] {
  let stage = Stage()
  defer stage.dispose()
  let context = stage.renderer.get_context()
  let floats = context.create_float_buffer(
    [-1, -1, 0, 3, -1, 0, -1, 3, 0],
    StaticDraw,
  )
  let attribute = @three.GLBufferAttribute(floats, GLFloat, 3, 3, false)
  let geometry = @three.BufferGeometry().set_gl_attribute("position", attribute)
  let bounds = @three.Sphere(@three.Vector3(0, 0, 0), 4)
  geometry.set_bounding_sphere(Some(bounds))
  let material = @three.MeshBasicMaterial(0xff0000).as_material()
  let mesh = @three.Mesh(geometry, material)
  stage.scene.add(mesh.as_object3d()) |> ignore
  stage.renderer.render(stage.scene, stage.camera)
  let from_floats = center_pixel(stage.renderer, stage.target)
  // Signed bytes: (-1, -1, 0), (3, -1, 0), (-1, 3, 0), each padded to a stride of three.
  let bytes = context.create_buffer(
    b"\xff\xff\x00\x03\xff\x00\xff\x03\x00",
    StaticDraw,
  )
  attribute.set_buffer(bytes).set_component_type(GLByte) |> ignore
  attribute.mark_needs_update()
  let element_size = attribute.element_size()
  let other = @three.MeshBasicMaterial(0x00ff00).as_material()
  let replaced = @three.Mesh(
    @three.BufferGeometry().set_gl_attribute("position", attribute),
    other,
  )
  replaced.geometry().set_bounding_sphere(Some(bounds))
  mesh.as_object3d().remove_from_parent() |> ignore
  stage.scene.add(replaced.as_object3d()) |> ignore
  stage.renderer.render(stage.scene, stage.camera)
  let from_bytes = center_pixel(stage.renderer, stage.target)
  let found = if geometry.gl_attribute("position") is Some(_) { 1 } else { 0 }
  let error = context.get_error()
  context.delete_buffer(floats)
  context.delete_buffer(bytes)
  [from_floats, from_bytes, element_size, found, error]
}

///|
/// Pixels from a video frame, a canvas image, cube faces and a shared GPU texture.
#export_name("image_sources")
pub fn image_sources(
  green : @three.Canvas,
  png_url : String,
) -> @js_async.Promise[FixedArray[Int32]] {
  @js_async.Promise::from_async(async fn() {
    let stage = Stage()
    defer stage.dispose()
    let frames = @three.VideoFrameTexture()
    let frame = @three.VideoFrame::from_canvas(green, 0)
    frames.set_frame(frame)
    let from_frame = stage.sample(frames.as_texture())
    let frame_size = frames.as_texture().image().unwrap().width()
    frame.close()
    let picture = @three.Texture::from_image(green.as_texture_image())
    let from_canvas = stage.sample(picture)
    let cube = @three.CubeTexture::from_images(
      FixedArray::make(6, green.as_texture_image()),
    )
    let from_cube = stage.reflect(cube.as_texture())
    let shared = @three.ExternalTexture()
    shared.set_source_texture(stage.renderer.gl_texture(picture))
    shared.as_texture().mark_needs_update()
    let from_gpu = stage.sample(shared.as_texture())
    let element = @three.ImageLoader().load(png_url)
    let from_element = stage.sample(
      @three.Texture::from_image(element.as_texture_image()),
    )
    let options = @three.ImageBitmapOptions()
    options.set_resize(4, 2)
    let bitmap = @three.ImageBitmapLoader().set_options(options).load(png_url)
    let bitmap_size = bitmap.width() * 10 + bitmap.height()
    let from_bitmap = stage.sample(
      @three.Texture::from_image(bitmap.as_texture_image()),
    )
    bitmap.close()
    let encoded = @three.ImageUtils::get_data_url(
      green.as_texture_image(),
      "image/png",
    ).has_prefix("data:image/png")
    [
      from_frame,
      frame_size,
      from_canvas,
      from_cube,
      from_gpu,
      from_element,
      bitmap_size,
      from_bitmap,
      if encoded {
        1
      } else {
        0
      },
      cube.images().length(),
    ]
  })
}

///|
/// Swaps the red and blue channels of the previous pass.
fn swap_channels_pass() -> (@three.Pass, FixedArray[Int32]) {
  let uniforms = @three.Uniforms()
  let material = @three.ShaderMaterial(
    color_vertex,
    (
      #|uniform sampler2D source;
      #|varying vec2 vUv;
      #|void main() { gl_FragColor = texture2D(source, vUv).bgra; }
    ),
    uniforms,
  )
  let quad = @three.FullScreenQuad(material.as_material())
  let size : FixedArray[Int32] = [0, 0]
  let mut pass : @three.Pass? = None
  let created = @three.Pass::custom(context => {
    uniforms.set_texture("source", context.read_buffer().texture())
    let on_screen = pass is Some(pass) && pass.render_to_screen()
    context
    .renderer()
    .set_render_target(
      if on_screen {
        None
      } else {
        Some(context.write_buffer())
      },
    )
    quad.render(context.renderer())
  })
  pass = Some(created)
  created.set_on_resize((width, height) => {
    size[0] = width
    size[1] = height
  })
  (created, size)
}

///|
/// A custom pass in EffectComposer: pixel and the size it was told.
#export_name("custom_pass")
pub fn custom_pass() -> FixedArray[Int32] {
  let stage = Stage()
  defer stage.dispose()
  stage.scene.set_background(Some(@three.Color::from_hex(0xff0000)))
  let composer = @three.EffectComposer(stage.renderer)
  defer composer.dispose()
  composer.set_render_to_screen(false)
  let (pass, size) = swap_channels_pass()
  composer.add_pass(@three.RenderPass(stage.scene, stage.camera).as_pass())
  composer.add_pass(pass)
  composer.set_size(16, 12)
  composer.render(0)
  let blue = composer.read_buffer()
  let pixel = FixedArray::make(4, 0.0)
  read_half_float(stage.renderer, blue, pixel)
  [
    (pixel[0] * 255).to_int(),
    (pixel[1] * 255).to_int(),
    (pixel[2] * 255).to_int(),
    size[0],
    size[1],
  ]
}

///|
extern "js" fn read_half_float(
  renderer : @three.WebGLRenderer,
  target : @three.WebGLRenderTarget,
  pixel : FixedArray[Double],
) -> Unit =
  #| (renderer, target, pixel) => {
  #|   const half = new Uint16Array(4);
  #|   renderer.readRenderTargetPixels(target, 4, 4, 1, 1, half);
  #|   for (let i = 0; i < 4; i++) {
  #|     const exponent = (half[i] >> 10) & 31, fraction = half[i] & 1023;
  #|     pixel[i] = exponent === 0 ? fraction / 16777216 : (1 + fraction / 1024) * 2 ** (exponent - 15);
  #|   }
  #| }

///|
/// Renders through renderer effects, then without them, into the given canvas.
#export_name("renderer_effects")
pub fn renderer_effects(
  canvas : @three.Canvas,
  effects : Bool,
) -> FixedArray[Bool] {
  let renderer = @three.WebGLRenderer::with_options(
    canvas~,
    antialias=false,
    alpha=true,
    preserve_drawing_buffer=true,
    power_preference=HighPerformance,
    output_buffer_type=HalfFloat,
  )
  renderer.set_size(8, 8)
  let scene = @three.Scene()
  scene.set_background(Some(@three.Color::from_hex(0xff0000)))
  let camera = @three.OrthographicCamera(-1, 1, 1, -1, 0, 2).as_camera()
  let (pass, _) = swap_channels_pass()
  renderer.set_effects([pass])
  if !effects {
    renderer.clear_effects()
  }
  renderer.render(scene, camera)
  let attributes = renderer.context_attributes()
  [
    attributes.alpha(),
    !attributes.antialias(),
    attributes.preserve_drawing_buffer(),
    attributes.power_preference() == "high-performance",
    renderer.get_context().drawing_buffer_width() == 8,
    !renderer.get_context().is_context_lost(),
  ]
}

///|
/// Failure reports, whether they carry logs and source, and a second report
/// count after the callback is removed.
#export_name("shader_errors")
pub fn shader_errors() -> FixedArray[Int32] {
  let stage = Stage()
  defer stage.dispose()
  let mut reports = 0
  let mut detailed = 0
  stage.renderer.set_on_shader_error(info => {
    reports += 1
    if info.fragment_log().contains("missing_value") &&
      info.fragment_source().contains("missing_value") &&
      info.vertex_source().contains("gl_Position") {
      detailed += 1
    }
  })
  let draw = (value : String) => {
    let material = @three.ShaderMaterial(
      color_vertex,
      "void main() { gl_FragColor = vec4(" + value + "); }",
      @three.Uniforms(),
    )
    let mesh = @three.Mesh(
      @three.PlaneGeometry(2, 2).as_buffer_geometry(),
      material.as_material(),
    )
    stage.scene.add(mesh.as_object3d()) |> ignore
    stage.renderer.render(stage.scene, stage.camera)
    mesh.as_object3d().remove_from_parent() |> ignore
  }
  draw("missing_value")
  let first = reports
  stage.renderer.clear_on_shader_error()
  draw("missing_value + 1.0")
  [first, detailed, reports]
}

///|
/// Pixels of overlapping batch instances for each draw order, then of a mesh
/// that draws again from its render callback.
#export_name("draw_order")
pub fn draw_order() -> FixedArray[Int32] {
  let stage = Stage()
  defer stage.dispose()
  let material = @three.MeshBasicMaterial(0xffffff).as_material()
  material.set_depth_test(false)
  let batch = @three.BatchedMesh(2, 8, 12, material)
  let quad = batch.add_geometry(@three.PlaneGeometry(2, 2).as_buffer_geometry())
  let red = batch.add_instance(quad)
  let blue = batch.add_instance(quad)
  batch.set_color_at(red, @three.Color::from_hex(0xff0000)) |> ignore
  batch.set_color_at(blue, @three.Color::from_hex(0x0000ff)) |> ignore
  let near = @three.Matrix4().make_translation(0, 0, -0.5)
  let far = @three.Matrix4().make_translation(0, 0, -1)
  batch.set_matrix_at(red, near) |> ignore
  batch.set_matrix_at(blue, far) |> ignore
  stage.scene.add(batch.as_object3d()) |> ignore
  let draw = () => {
    stage.renderer.render(stage.scene, stage.camera)
    center_pixel(stage.renderer, stage.target)
  }
  let front_to_back = draw()
  let mut counts = 0
  batch.set_custom_sort((a, b, _) => {
    counts = a.count() + b.count()
    b.z() - a.z()
  })
  |> ignore
  let back_to_front = draw()
  batch.clear_custom_sort() |> ignore
  let restored = draw()
  batch.as_object3d().remove_from_parent() |> ignore
  let base = @three.MeshBasicMaterial(0xff0000).as_material()
  let overlay = @three.MeshBasicMaterial(0x00ff00).as_material()
  overlay.set_depth_test(false)
  let mesh = @three.Mesh(@three.PlaneGeometry(2, 2).as_buffer_geometry(), base)
  mesh
  .as_object3d()
  .set_on_after_render(context => {
    context
    .renderer()
    .render_buffer_direct(
      context.camera(),
      context.scene(),
      context.geometry(),
      overlay,
      context.object(),
    )
  })
  stage.scene.add(mesh.as_object3d()) |> ignore
  [front_to_back, back_to_front, restored, counts, draw()]
}

///|
/// Base controls switch input; the gizmo follows programmatic pointers.
#export_name("base_controls")
pub fn base_controls() -> FixedArray[Bool] {
  let renderer = @three.WebGLRenderer(antialias=false)
  defer {
    renderer.dispose()
    renderer.force_context_loss()
  }
  renderer.set_size(100, 100)
  let camera = @three.PerspectiveCamera(50, 1, 0.1, 100)
  camera.set_position_xyz(0, 0, 5)
  camera.as_object3d().update_matrix_world(true)
  let canvas = renderer.dom_element()
  let orbit = @three.OrbitControls(camera.as_camera(), canvas).as_controls()
  let connected = orbit.dom_element() is Some(_)
  orbit.disconnect()
  orbit.connect(canvas)
  orbit.set_enabled(false)
  let target = @three.Object3D()
  let scene = @three.Scene()
  scene.add(target) |> ignore
  let gizmo = @three.TransformControls(camera.as_camera(), canvas)
  gizmo.attach(target) |> ignore
  scene.add(gizmo.get_helper()) |> ignore
  scene.as_object3d().update_matrix_world(true)
  let mut changes = 0
  gizmo
  .as_controls()
  .as_event_dispatcher()
  .on("objectChange", _ => changes += 1)
  |> ignore
  gizmo.pointer_hover(0.25, 0)
  let axis = gizmo.axis()
  gizmo.pointer_down(0.25, 0, 0)
  let dragging = gizmo.dragging()
  gizmo.pointer_move(0.5, 0)
  gizmo.pointer_up(0.5, 0, 0)
  let results : FixedArray[Bool] = [
    connected,
    !orbit.enabled(),
    orbit.object().unwrap().id() == camera.as_object3d().id(),
    axis == Some("X"),
    dragging,
    target.position().x() > 0.3,
    target.position().y().abs() < 0.0001,
    changes == 1,
    !gizmo.dragging(),
    gizmo.as_controls().object().unwrap().id() == target.id(),
  ]
  gizmo.as_controls().dispose()
  orbit.dispose()
  results
}

///|
/// HTMLTexture keeps its element and detaches without the experimental API.
#export_name("html_texture")
pub fn html_texture(id : String) -> FixedArray[Bool] {
  let missing = @three.HtmlElement::from_id(id + "-missing") is None
  let element = @three.HtmlElement::from_id(id).unwrap()
  let texture = @three.HTMLTexture(element)
  let mut disposed = false
  texture.as_texture().as_event_dispatcher().on("dispose", _ => disposed = true)
  |> ignore
  let mipmaps = texture.as_texture().generate_mipmaps()
  texture.dispose()
  [missing, !mipmaps, disposed]
}
