///|
test "polar grids and frustum arrays cover their native geometry and culling" {
  let grid = @three.PolarGridHelper(radius=2, sectors=4, rings=2, divisions=8)
  defer grid.dispose()
  let bounds = @three.Box3().set_from_object(grid.as_object3d())
  near(bounds.get_size(@three.Vector3(0, 0, 0)).x(), 4)
  let left = @three.PerspectiveCamera(50, 1, 0.1, 10)
  let right = @three.PerspectiveCamera(50, 1, 0.1, 10)
  left.as_object3d().position().set(-20, 0, 0) |> ignore
  right.as_object3d().position().set(20, 0, 0) |> ignore
  for camera in [left, right] {
    camera.as_object3d().update_matrix_world(true)
    camera
    .as_camera()
    .matrix_world_inverse()
    .copy(camera.as_object3d().matrix_world())
    .invert()
    |> ignore
  }
  let frustums = @three.FrustumArray().set_from_array_camera(
    @three.ArrayCamera([left, right]),
  )
  assert_eq(frustums.coordinate_system(), WebGL)
  assert_true(frustums.contains_point(@three.Vector3(-20, 0, -5)))
  assert_true(frustums.contains_point(@three.Vector3(20, 0, -5)))
  assert_false(frustums.contains_point(@three.Vector3(0, 0, -5)))
  let sphere = @three.Sphere(@three.Vector3(20, 0, -5), 1)
  assert_true(frustums.clone().intersects_sphere(sphere))
  assert_false(@three.FrustumArray().intersects_sphere(sphere))
}

///|
test "loader URLs and animation track names parse without throwing" {
  assert_eq(
    @three.LoaderUtils::extract_url_base("https://a.test/models/cat.glb"),
    "https://a.test/models/",
  )
  assert_eq(
    @three.LoaderUtils::resolve_url("/tex.png", "https://a.test/models/"),
    "https://a.test/tex.png",
  )
  assert_eq(
    @three.PropertyBinding::sanitize_node_name("left arm.001"),
    "left_arm001",
  )
  let name = @three.PropertyBinding::parse_track_name(
    "face.morphTargetInfluences[smile]",
  ).unwrap()
  assert_eq(name.node_name(), Some("face"))
  assert_eq(name.property_name(), "morphTargetInfluences")
  assert_eq(name.property_index(), Some("smile"))
  assert_eq(name.object_name(), None)
  assert_true(@three.PropertyBinding::parse_track_name("") is None)
  let root = @three.Object3D()
  let child = @three.Object3D()
  child.set_name("arm")
  root.add(child) |> ignore
  assert_true(
    @three.PropertyBinding::find_node(root, "arm")
    .unwrap()
    .same_reference(child),
  )
  assert_true(@three.PropertyBinding::find_node(root, "leg") is None)
}

///|
test "texture storage metadata round-trips and versions advance" {
  let data = @three.DataTexture::from_rgba(
    b"\x00\x00\x00\x00\x00\x00\x00\x00", 2, 1,
  )
  let texture = data.as_texture()
  defer texture.dispose()
  assert_eq((texture.width(), texture.height()), (2, 1))
  assert_eq(texture.data_type(), UnsignedByte)
  texture.set_data_type(HalfFloat)
  assert_eq(texture.data_type(), HalfFloat)
  assert_eq(texture.internal_format(), None)
  texture.set_internal_format(Some("RGBA16F"))
  assert_eq(texture.internal_format(), Some("RGBA16F"))
  texture.set_internal_format(None)
  assert_eq(texture.internal_format(), None)
  let version = texture.version()
  texture.mark_needs_update()
  assert_eq(texture.version(), version + 1)
  let pmrem_version = texture.pmrem_version()
  texture.mark_needs_pmrem_update()
  assert_eq(texture.pmrem_version(), pmrem_version + 1)
  assert_true(texture.render_target() is None)
  let anisotropy = @three.Texture::default_anisotropy()
  defer @three.Texture::set_default_anisotropy(anisotropy)
  @three.Texture::set_default_anisotropy(4)
  assert_eq(@three.Texture().anisotropy(), 4)
}

///|
test "depth textures and render targets expose attachment settings" {
  let depth = @three.DepthTexture(8, 4)
  assert_eq(depth.format(), Depth)
  assert_eq(depth.data_type(), UnsignedInt)
  depth.set_format(DepthStencil)
  depth.set_data_type(UnsignedInt248)
  depth.set_compare_function(Some(LessEqual))
  assert_eq(depth.compare_function(), Some(@three.LessEqual))
  depth.set_compare_function(None)
  assert_eq(depth.compare_function(), None)
  let target = @three.WebGLRenderTarget(8, 4)
  defer target.dispose()
  target.set_depth_texture(Some(depth))
  assert_true(target.texture().is_render_target_texture())
  assert_eq(target.texture().render_target().unwrap().width(), 8)
  target.set_scissor_test(true)
  target.scissor().set(1, 1, 2, 2) |> ignore
  target.set_resolve_depth_buffer(false)
  let copy = target.clone()
  defer copy.dispose()
  assert_true(copy.scissor_test())
  assert_eq(copy.scissor().x(), 1)
  assert_eq(copy.viewport().z(), 8)
  assert_false(copy.resolve_depth_buffer())
  assert_false(copy.texture().same_reference(target.texture()))
  let cube_target = @three.WebGLCubeRenderTarget(16)
  defer cube_target.dispose()
  let camera = @three.CubeCamera(0.1, 10, cube_target)
  assert_eq(camera.coordinate_system(), None)
  camera.set_coordinate_system(Some(WebGL))
  camera.update_coordinate_system()
  assert_eq(camera.render_target().as_render_target().width(), 16)
}

///|
test "instanced bounds, sprites and scene overrides are readable after mutation" {
  let geometry = @three.BoxGeometry(2, 2, 2).as_buffer_geometry()
  let material = @three.MeshBasicMaterial(0xffffff).as_material()
  defer geometry.dispose()
  defer material.dispose()
  let mesh = @three.InstancedMesh(geometry, material, 2)
  defer mesh.dispose()
  let matrix = @three.Matrix4()
  mesh.set_matrix_at(0, matrix)
  mesh.set_matrix_at(1, matrix.make_translation(10, 0, 0))
  assert_true(mesh.bounding_box() is None)
  assert_true(mesh.bounding_sphere() is None)
  mesh.compute_bounding_box()
  mesh.compute_bounding_sphere()
  assert_eq(mesh.bounding_box().unwrap().max().x(), 11)
  assert_eq(mesh.bounding_sphere().unwrap().center().x(), 5)
  assert_true(mesh.instance_color() is None)
  mesh.set_color_at(0, @three.Color::from_hex(0xff0000))
  assert_eq(mesh.instance_color().unwrap().as_buffer_attribute().count(), 2)
  assert_eq(mesh.instance_matrix().as_buffer_attribute().get_x(1), 1)
  let sprite_material = @three.SpriteMaterial(0xffffff)
  let sprite = @three.Sprite(@three.SpriteMaterial(0))
  sprite.set_material(sprite_material)
  assert_true(
    sprite
    .material()
    .as_material()
    .same_reference(sprite_material.as_material()),
  )
  assert_true(sprite.geometry().has_attribute("position"))
  let scene = @three.Scene()
  assert_true(scene.override_material() is None)
  scene.set_override_material(Some(material))
  assert_true(scene.override_material().unwrap().same_reference(material))
  scene.set_override_material(None)
  assert_true(scene.override_material() is None)
}

///|
test "raycast tests one object and global transform defaults are restorable" {
  let geometry = @three.BoxGeometry(2, 2, 2).as_buffer_geometry()
  let material = @three.MeshBasicMaterial(0xffffff).as_material()
  defer geometry.dispose()
  defer material.dispose()
  let parent = @three.Mesh(geometry, material).as_object3d()
  let child = @three.Mesh(geometry, material).as_object3d()
  child.position().set(0, 0, -5) |> ignore
  parent.add(child) |> ignore
  parent.update_matrix_world(true)
  let raycaster = @three.Raycaster(
    @three.Vector3(0, 0, 10),
    @three.Vector3(0, 0, -1),
  )
  let hits = parent.raycast(raycaster)
  assert_true(hits.length() > 0)
  assert_true(hits.all(hit => hit.object().same_reference(parent)))
  let fallback = @three.Object3D::default_matrix_auto_update()
  defer @three.Object3D::set_default_matrix_auto_update(fallback)
  @three.Object3D::set_default_matrix_auto_update(false)
  assert_false(@three.Object3D().matrix_auto_update())
  assert_eq(@three.Object3D::default_up().y(), 1)
  assert_true(@three.Object3D::default_matrix_world_auto_update())
  let layers = @three.Layers()
  layers.set_mask(0x80000001U)
  assert_eq(layers.mask(), 0x80000001U)
  assert_true(layers.is_enabled(0))
  assert_true(layers.is_enabled(31))
  assert_false(layers.is_enabled(1))
  layers.enable_all()
  assert_eq(layers.mask(), 0xFFFFFFFFU)
}

///|
test "materials, lights, fog and skinning expose their remaining settings" {
  let material = @three.MeshBasicMaterial(0xffffff).as_material()
  defer material.dispose()
  assert_eq(material.precision(), None)
  material.set_precision(Some(MediumP))
  assert_eq(material.precision(), Some(MediumP))
  assert_eq(material.clone().precision(), Some(MediumP))
  material.set_precision(None)
  assert_eq(material.precision(), None)
  let area = @three.RectAreaLight(0xffffff, 1, 2, 3)
  area.set_power(12 * @math.PI)
  near(area.as_light().intensity(), 2)
  near(area.power(), 12 * @math.PI)
  let area_copy = @three.RectAreaLight(0xffffff, 1, 1, 1).copy(area)
  assert_eq((area_copy.width(), area_copy.height()), (2, 3))
  let shadow = @three.DirectionalLight(0xffffff, 1).shadow()
  assert_true(shadow.map() is None)
  assert_eq(shadow.map_type(), UnsignedByte)
  shadow.set_map_type(HalfFloat)
  assert_eq(shadow.map_type(), HalfFloat)
  let fog = @three.Fog(0x123456, 1, 2)
  fog.set_name("mist")
  let copy = fog.clone()
  assert_eq((copy.color().get_hex(), copy.far()), (0x123456, 2))
  assert_eq(fog.name(), "mist")
  assert_eq(@three.FogExp2(0, 0.5).clone().density(), 0.5)
  let geometry = @three.BoxGeometry(1, 1, 1).as_buffer_geometry()
  defer geometry.dispose()
  let mesh = @three.SkinnedMesh(geometry, material)
  assert_eq(mesh.bind_mode(), Attached)
  mesh.set_bind_mode(Detached)
  assert_eq(mesh.bind_mode(), Detached)
}

///|
test "lines and points share the mesh morph API" {
  let geometry = @three.BufferGeometry()
  defer geometry.dispose()
  let position = @three.BufferAttribute::from_floats([0, 0, 0, 1, 0, 0], 3)
  let target = @three.BufferAttribute::from_floats([0, 1, 0, 1, 1, 0], 3)
  target.set_name("raised")
  geometry.set_attribute("position", position) |> ignore
  geometry.set_morph_attributes("position", [target])
  let material = @three.LineBasicMaterial(0xffffff).as_material()
  defer material.dispose()
  let line = @three.Line(geometry, material)
  assert_eq(line.morph_target_names(), ["raised"])
  assert_true(line.set_morph_weight("raised", 0.5))
  assert_eq(line.morph_influence(0), Some(0.5))
  assert_false(line.set_morph_influence(1, 1))
  assert_true(line.material().same_reference(material))
  let points = @three.Points(geometry, material)
  assert_eq(points.morph_target_index("raised"), Some(0))
  points.update_morph_targets()
  assert_eq(points.morph_target_influences(), [0])
}

///|
test "helpers follow their sources and accept color overrides" {
  let object = @three.Object3D()
  let geometry = @three.BoxGeometry(2, 2, 2).as_buffer_geometry()
  let material = @three.MeshBasicMaterial(0xffffff).as_material()
  defer geometry.dispose()
  defer material.dispose()
  object.add(@three.Mesh(geometry, material).as_object3d()) |> ignore
  let bounds = @three.BoxHelper(object, 0xffff00)
  defer bounds.dispose()
  object.scale().set(2, 1, 1) |> ignore
  bounds.update()
  assert_eq(@three.Box3().set_from_object(bounds.as_object3d()).max().x(), 2)
  let other = @three.Mesh(geometry, material).as_object3d()
  bounds.set_from_object(other) |> ignore
  assert_true(bounds.object().same_reference(other))
  let camera = @three.PerspectiveCamera(50, 1, 1, 10)
  let camera_helper = @three.CameraHelper(camera.as_camera())
  defer camera_helper.dispose()
  let red = @three.Color::from_hex(0xff0000)
  camera_helper.set_colors(red, red, red, red, red)
  camera_helper.update()
  assert_eq(
    camera_helper.camera().as_object3d().id(),
    camera.as_object3d().id(),
  )
  let axes = @three.AxesHelper(1)
  defer axes.dispose()
  axes.set_colors(red, red, red)
  let arrow = @three.ArrowHelper(
    @three.Vector3(0, 1, 0),
    @three.Vector3(0, 0, 0),
    3,
    0xff0000,
  )
  defer arrow.dispose()
  assert_true(arrow.cone().as_object3d().position().y() == 3)
  assert_true(arrow.line().as_object3d().scale().y() > 2)
  let plane_helper = @three.PlaneHelper(
    @three.Plane(@three.Vector3(0, 1, 0), 0),
    2,
    0xffffff,
  )
  defer plane_helper.dispose()
  plane_helper.set_size(5)
  assert_eq(plane_helper.size(), 5)
  assert_eq(plane_helper.plane().normal().y(), 1)
  let box_helper = @three.Box3Helper(@three.Box3(), 0xffffff)
  defer box_helper.dispose()
  let unit = @three.Box3().set(@three.Vector3(0, 0, 0), @three.Vector3(1, 1, 1))
  box_helper.set_box(unit)
  assert_true(box_helper.box().equals(unit))
}

///|
test "light helpers switch between the light color and an override" {
  let light = @three.HemisphereLight(0x0000ff, 0x00ff00, 1)
  let helper = @three.HemisphereLightHelper(light, 1)
  defer helper.dispose()
  let material = helper.as_object3d().children()[0]
    .as_mesh()
    .unwrap()
    .materials()[0]
  assert_true(helper.color() is None)
  assert_true(material.vertex_colors())
  helper.set_color(Some(@three.Color::from_hex(0xff0000)))
  assert_false(material.vertex_colors())
  let basic = material.as_basic_material().unwrap()
  assert_eq(basic.color().get_hex(), 0xff0000)
  helper.set_color(None)
  assert_true(helper.color() is None)
  assert_true(material.vertex_colors())
  assert_eq(basic.color().get_hex(), 0xffffff)
  let directional = @three.DirectionalLight(0x00ff00, 1)
  let direction_helper = @three.DirectionalLightHelper(directional, 1)
  defer direction_helper.dispose()
  direction_helper.set_color(Some(@three.Color::from_hex(0xff0000)))
  assert_eq(direction_helper.color().unwrap().get_hex(), 0xff0000)
  direction_helper.set_color(None)
  assert_true(direction_helper.color() is None)
  assert_eq(direction_helper.light().as_light().color().get_hex(), 0x00ff00)
}

///|
test "proper Euler angles and component normalization match the formulas" {
  near(@three.MathUtils::deg2rad() * 180, @math.PI)
  near(@three.MathUtils::rad2deg() * @math.PI, 180)
  let actual = @three.Quaternion::from_xyzw(0, 0, 0, 1)
  @three.MathUtils::set_quaternion_from_proper_euler(actual, 0.3, 0.5, 0.7, ZXZ)
  let axis = (x : Double, z : Double, angle : Double) => {
    @three.Quaternion::from_xyzw(0, 0, 0, 1).set_from_axis_angle(
      @three.Vector3(x, 0, z),
      angle,
    )
  }
  let expected = axis(0, 1, 0.3)
    .multiply(axis(1, 0, 0.5))
    .multiply(axis(0, 1, 0.7))
  near(actual.dot(expected).abs(), 1)
  let bytes = @three.Uint8BufferAttribute([0U, 255U], 1, true).as_buffer_attribute()
  assert_eq(@three.MathUtils::normalize(1, bytes), 255)
  assert_eq(@three.MathUtils::denormalize(255, bytes), 1)
  let shorts = @three.Int16BufferAttribute([0], 1, true).as_buffer_attribute()
  assert_eq(@three.MathUtils::denormalize(-32767, shorts), -1)
}

///|
test "morph sequences become named clips with sorted keyframes" {
  let order = @three.AnimationUtils::get_keyframe_order([2, 0, 1])
  assert_eq(order, [1, 2, 0])
  assert_eq(
    @three.AnimationUtils::sorted_array([20, 21, 0, 1, 10, 11], 2, order),
    [0, 1, 10, 11, 20, 21],
  )
  let clips = @three.AnimationClip::clips_from_morph_targets(
    ["walk_001", "walk_002", "run_001", "run_002", "run_003", "neutral"],
    10,
    false,
  )
  assert_eq(clips.map(clip => clip.name()), ["walk_", "run_"])
  let run = @three.AnimationClip::find_by_name(clips, "run_").unwrap()
  assert_eq(run.tracks().length(), 3)
  // Keyframe times are stored as Float32.
  assert_true((run.duration() - 0.3).abs() < 0.000001)
  assert_true(@three.AnimationClip::find_by_name(clips, "jump") is None)
  let once = @three.AnimationClip::from_morph_targets(
    "once",
    ["a", "b", "c"],
    10,
    true,
  )
  assert_true((once.duration() - 0.2).abs() < 0.000001)
}

///|
test "bounds restore from JSON and invalid JSON raises" {
  let box = @three.Box3().set(
    @three.Vector3(-1, -2, -3),
    @three.Vector3(1, 2, 3),
  )
  assert_true(@three.Box3().from_json(box.to_json()).equals(box))
  let sphere = @three.Sphere(@three.Vector3(1, 2, 3), 4)
  let restored = @three.Sphere(@three.Vector3(0, 0, 0), 0).from_json_string(
    sphere.to_json_string(),
  )
  assert_true(restored.equals(sphere))
  let failed = try @three.Box3().from_json_string("{") catch {
    SerializationError(_) => true
  } noraise {
    _ => false
  }
  assert_true(failed)
}

///|
test "curve and geometry kinds identify concrete three.js types" {
  let curve = @three.CatmullRomCurve3([
    @three.Vector3(0, 0, 0),
    @three.Vector3(1, 0, 0),
  ])
  assert_eq(curve.kind(), "CatmullRomCurve3")
  assert_eq(curve.as_curve3().kind(), "CatmullRomCurve3")
  assert_eq(curve.curve_type(), Centripetal)
  curve.set_curve_type(CatmullRom)
  assert_eq(curve.curve_type(), CatmullRom)
  let line = @three.LineCurve(@three.Vector2(0, 0), @three.Vector2(1, 0))
  assert_eq(line.kind(), "LineCurve")
  let geometry = @three.BoxGeometry(1, 1, 1)
  defer geometry.dispose()
  assert_eq(geometry.kind(), "BoxGeometry")
}

///|
test "scene utilities list objects and fold visible world vertices" {
  let utils = @three.SceneUtils()
  let root = @three.Object3D()
  let geometry = @three.BoxGeometry(2, 2, 2).as_buffer_geometry()
  let material = @three.MeshBasicMaterial(0xffffff).as_material()
  defer geometry.dispose()
  defer material.dispose()
  let shown = @three.Mesh(geometry, material).as_object3d()
  let hidden = @three.Mesh(geometry, material).as_object3d()
  shown.position().set(5, 0, 0) |> ignore
  hidden.position().set(50, 0, 0) |> ignore
  hidden.set_visible(false)
  root.add(shown) |> ignore
  root.add(hidden) |> ignore
  assert_eq(utils.list_objects(root).length(), 3)
  assert_eq(utils.list_visible_objects(root).length(), 2)
  let ancestors = utils.list_ancestors(shown)
  assert_eq(ancestors.length(), 1)
  assert_true(ancestors[0].same_reference(root))
  let (count, max_x) = utils.reduce_vertices(root, (0, 0.0), (state, vertex) => {
    (state.0 + 1, if vertex.x() > state.1 { vertex.x() } else { state.1 })
  })
  assert_eq(count, 24)
  assert_eq(max_x, 6)
}

///|
test "pass and loader options update without a renderer" {
  let scene = @three.Scene()
  let camera = @three.PerspectiveCamera(50, 1, 0.1, 10).as_camera()
  let render = @three.RenderPass(scene, camera)
  assert_true(render.clear())
  assert_true(render.override_material() is None)
  assert_eq(render.clear_alpha(), None)
  render.set_clear_alpha(Some(0.5))
  render.set_clear_color(Some(@three.Color::from_hex(0xff0000)))
  assert_eq(render.clear_alpha(), Some(0.5))
  assert_eq(render.clear_color().unwrap().get_hex(), 0xff0000)
  let exr = @three.EXRLoader()
  assert_eq(exr.output_format(), RGBA)
  assert_eq(exr.set_output_format(Red).set_part(2).part(), 2)
  assert_eq(exr.output_format(), Red)
  let ktx2 = @three.KTX2Loader().set_transcoder_path("/basis/")
  assert_eq(ktx2.set_worker_limit(2).transcoder_path(), "/basis/")
}
