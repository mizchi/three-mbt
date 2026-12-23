///|
fn center_pixel(
  renderer : @three.WebGLRenderer,
  target : @three.WebGLRenderTarget,
) -> Int32 {
  let pixel = Bytes::make(4, b'\x00')
  renderer.read_render_target_pixels(target, 4, 4, 1, 1, pixel)
  (pixel[0].to_int() << 16) | (pixel[1].to_int() << 8) | pixel[2].to_int()
}

///|
fn full_screen_quad(
  geometry : @three.BufferGeometry,
  color : Int32,
) -> @three.Mesh {
  let material = @three.MeshBasicMaterial(color).as_material()
  material.set_depth_test(false)
  @three.Mesh(geometry, material)
}

///|
/// Pixels for default order, custom order, restored order, unsorted, override
/// material, and a frame that keeps the previous color buffer.
#export_name("render_order")
pub fn render_order() -> FixedArray[Int32] {
  let renderer = @three.WebGLRenderer(antialias=false)
  defer {
    renderer.dispose()
    renderer.force_context_loss()
  }
  let target = @three.WebGLRenderTarget(8, 8)
  defer target.dispose()
  let geometry = @three.PlaneGeometry(2, 2).as_buffer_geometry()
  defer geometry.dispose()
  let red = full_screen_quad(geometry, 0xff0000)
  let blue = full_screen_quad(geometry, 0x0000ff)
  let green = @three.MeshBasicMaterial(0x00ff00).as_material()
  defer green.dispose()
  defer red.materials()[0].dispose()
  defer blue.materials()[0].dispose()
  let scene = @three.Scene()
  scene.add(blue.as_object3d()) |> ignore
  scene.add(red.as_object3d()) |> ignore
  let camera = @three.OrthographicCamera(-1, 1, 1, -1, 0, 2).as_camera()
  renderer.set_render_target(Some(target))
  let draw = () => {
    renderer.render(scene, camera)
    center_pixel(renderer, target)
  }
  // Equal depth: the default order draws the lower material id first.
  let default_order = draw()
  renderer.set_opaque_sort((a, b) => {
    (b.object().id() - a.object().id()).to_double()
  })
  let custom = draw()
  renderer.clear_opaque_sort()
  let restored = draw()
  renderer.set_sort_objects(false)
  let unsorted = draw()
  renderer.set_sort_objects(true)
  scene.set_override_material(Some(green))
  let overridden = draw()
  scene.set_override_material(None)
  red.set_visible(false)
  blue.set_visible(false)
  renderer.set_auto_clear_color(false)
  let kept = draw()
  renderer.clear_color()
  let cleared = center_pixel(renderer, target)
  [default_order, custom, restored, unsorted, overridden, kept, cleared]
}

///|
/// One entry per renderer contract; every value must be true.
#export_name("renderer_settings")
pub fn renderer_settings() -> FixedArray[Bool] {
  let renderer = @three.WebGLRenderer(antialias=false)
  defer {
    renderer.dispose()
    renderer.force_context_loss()
  }
  renderer.set_clear_color(@three.Color::from_hex(0x336699), 0.5)
  let clear_color = renderer
    .get_clear_color(@three.Color::from_hex(0))
    .get_hex() ==
    0x336699 &&
    renderer.get_clear_alpha() == 0.5
  renderer.set_clear_alpha(0.25)
  let clear_alpha = renderer.get_clear_alpha() == 0.25
  renderer.set_drawing_buffer_size(10, 6, 2)
  let size = renderer.get_drawing_buffer_size(@three.Vector2(0, 0))
  let viewport = renderer.get_current_viewport(@three.Vector4(0, 0, 0, 0))
  let capabilities = renderer.capabilities()
  let limits = capabilities.max_vertex_uniforms() > 0 &&
    capabilities.max_fragment_uniforms() > 0 &&
    capabilities.max_varyings() > 0 &&
    capabilities.max_vertex_textures() > 0
  let formats = capabilities.get_max_precision("highp") == "highp" &&
    capabilities.texture_format_readable(RGBA) &&
    capabilities.texture_type_readable(UnsignedByte)
  [
    clear_color,
    clear_alpha,
    size.equals(@three.Vector2(20, 12)),
    viewport.z() == 20 && viewport.w() == 12,
    limits,
    formats,
    renderer.coordinate_system() == WebGL,
    renderer.check_shader_errors(),
  ]
}

///|
/// Shadow-map allocation before/after a manual update, then upload callbacks.
#export_name("renderer_updates")
pub fn renderer_updates() -> FixedArray[Int32] {
  let renderer = @three.WebGLRenderer(antialias=false)
  defer {
    renderer.dispose()
    renderer.force_context_loss()
  }
  renderer.set_shadows_enabled(true)
  renderer.set_shadow_map_auto_update(false)
  let texture = @three.DataTexture::from_rgba(b"\xff\x00\x00\xff", 1, 1).as_texture()
  defer texture.dispose()
  // Data textures upload only after an explicit update request.
  texture.mark_needs_update()
  let uploads = Ref(0)
  texture.set_on_update(updated => {
    if updated.same_reference(texture) {
      uploads.val += 1
    }
  })
  let geometry = @three.BoxGeometry(1, 1, 1).as_buffer_geometry()
  let material = @three.MeshStandardMaterial(0xffffff)
  defer geometry.dispose()
  defer material.as_material().dispose()
  material.set_map(Some(texture))
  let mesh = @three.Mesh(geometry, material.as_material())
  mesh.set_cast_shadow(true)
  let light = @three.DirectionalLight(0xffffff, 1)
  light.set_cast_shadow(true)
  light.position().set(0, 0, 5) |> ignore
  let scene = @three.Scene()
  scene.add(mesh.as_object3d()) |> ignore
  scene.add(light.as_object3d()) |> ignore
  let camera = @three.PerspectiveCamera(60, 1, 0.1, 10)
  camera.position().set(0, 0, 3) |> ignore
  let has_map = () => if light.shadow().map() is Some(_) { 1 } else { 0 }
  // The first shadow pass is always pending; consume it with shadows disabled.
  renderer.set_shadows_enabled(false)
  renderer.render(scene, camera.as_camera())
  let before = has_map()
  let first_upload = uploads.val
  renderer.set_shadows_enabled(true)
  renderer.mark_shadow_map_needs_update()
  renderer.render(scene, camera.as_camera())
  let after = has_map()
  texture.mark_needs_update()
  renderer.render(scene, camera.as_camera())
  let second_upload = uploads.val
  texture.clear_on_update()
  texture.mark_needs_update()
  renderer.render(scene, camera.as_camera())
  [before, after, first_upload, second_upload, uploads.val]
}

///|
/// Red scene pixels through a RenderPass override, plus composer buffer state.
#export_name("composer_state")
pub fn composer_state() -> FixedArray[Bool] {
  let renderer = @three.WebGLRenderer(antialias=false)
  defer {
    renderer.dispose()
    renderer.force_context_loss()
  }
  renderer.set_size(8, 8)
  let geometry = @three.PlaneGeometry(2, 2).as_buffer_geometry()
  let white = @three.MeshBasicMaterial(0xffffff).as_material()
  let red = @three.MeshBasicMaterial(0xff0000).as_material()
  defer geometry.dispose()
  defer white.dispose()
  defer red.dispose()
  let scene = @three.Scene()
  scene.add(@three.Mesh(geometry, white).as_object3d()) |> ignore
  let camera = @three.OrthographicCamera(-1, 1, 1, -1, 0, 2).as_camera()
  let composer = @three.EffectComposer::with_render_target(
    renderer,
    @three.WebGLRenderTarget(8, 8),
  )
  defer composer.dispose()
  composer.set_render_to_screen(false)
  let empty = @three.RenderPass(@three.Scene(), camera)
  let pass_ = @three.RenderPass(scene, camera)
  pass_.set_override_material(Some(red))
  composer.add_pass(empty.as_pass())
  composer.add_pass(pass_.as_pass())
  let last = !composer.is_last_enabled_pass(0) &&
    composer.is_last_enabled_pass(1)
  pass_.as_pass().set_enabled(false)
  let skipped = composer.is_last_enabled_pass(0)
  pass_.as_pass().set_enabled(true)
  let read = composer.read_buffer().texture()
  composer.swap_buffers()
  let swapped = composer.write_buffer().texture().same_reference(read)
  composer.reset()
  let recreated = !composer.read_buffer().texture().same_reference(read) &&
    composer.render_target1().width() == 8
  composer.render(0.016)
  let material_kept = scene.override_material() is None
  let timer = composer.timer()
  timer.connect()
  timer.disconnect()
  [last, skipped, swapped, recreated, material_kept]
}
