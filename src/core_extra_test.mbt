///|
#module("node:fs")
extern "js" fn read_core_fixture(path : String) -> Bytes = "readFileSync"

///|
/// FileLoader reports progress through this browser event, which Node.js lacks.
extern "js" fn provide_progress_event() -> Unit =
  #| () => { globalThis.ProgressEvent ??= class ProgressEvent extends Event {}; }

///|
/// A file served to loaders through a data: URL.
fn data_url(base64 : String) -> String {
  provide_progress_event()
  "data:application/octet-stream;base64," + base64
}

///|
test "property bindings resolve, read and write animated values" {
  let root = @three.Object3D()
  root.set_position_xyz(1, 2, 3)
  let position = @three.PropertyBinding(root, ".position")
  assert_eq(position.path(), ".position")
  assert_eq(position.track_name().property_name(), "position")
  assert_eq(position.get_values().unwrap(), [1, 2, 3])
  assert_true(position.set_values([4, 5, 6]))
  assert_eq(root.position().y(), 5)
  assert_true(!position.set_values([1, 2]))
  assert_eq(root.position().y(), 5)
  position.unbind()
  position.bind()
  assert_eq(position.node().unwrap().id(), root.id())
  assert_eq(position.root_node().id(), root.id())
  let visible = @three.PropertyBinding(root, ".visible")
  assert_eq(visible.get_values().unwrap(), [1])
  assert_true(visible.set_values([0]))
  assert_true(!root.visible())
  let rotation = @three.PropertyBinding(root, ".rotation")
  assert_eq(rotation.get_values().unwrap().length(), 3)
  assert_true(rotation.set_values([0.5, 0, 0]))
  assert_eq(root.rotation().x(), 0.5)
  assert_true(rotation.root_node().rotation().order() is XYZ)
  assert_true(@three.PropertyBinding(root, ".name").get_values() is None)
  try @three.PropertyBinding(root, "") catch {
    AnimationError(message) => assert_true(message.length() > 0)
  } noraise {
    _ => fail("an empty path is not a track name")
  }
}

///|
test "property mixer blends, applies and restores numeric values" {
  let root = @three.Object3D()
  root.set_position_xyz(1, 0, 0)
  let binding = @three.PropertyBinding(root, ".position")
  let mixer = @three.PropertyMixer(binding, BlendNumber, 3)
  assert_eq(mixer.value_size(), 3)
  mixer.save_original_state()
  assert_true(!mixer.set_incoming([1]))
  assert_true(mixer.set_incoming([3, 0, 0]))
  mixer.accumulate(0, 1)
  assert_true(mixer.set_incoming([5, 0, 0]))
  mixer.accumulate(0, 1)
  assert_eq(mixer.cumulative_weight(), 2)
  mixer.apply(0)
  assert_eq(root.position().x(), 4)
  assert_eq(mixer.cumulative_weight(), 0)
  mixer.restore_original_state()
  assert_eq(root.position().x(), 1)
  mixer.set_use_count(2)
  mixer.set_reference_count(3)
  assert_eq((mixer.use_count(), mixer.reference_count()), (2, 3))
  let visible = @three.PropertyMixer(
    @three.PropertyBinding(root, ".visible"),
    SelectBoolean,
    1,
  )
  visible.save_original_state()
  assert_true(visible.set_incoming([0]))
  visible.accumulate(0, 1)
  visible.apply(0)
  assert_true(!root.visible())
}

///|
test "clips restore from JSON and tracks create interpolants per mode" {
  let track = @three.NumberKeyframeTrack(".position[x]", [0, 1, 2], [0, 10, 0]).as_keyframe_track()
  let clip = @three.AnimationClip("Move", 2, [track])
  let restored = @three.AnimationClip::from_json(clip.to_json())
  assert_eq(restored.name(), "Move")
  assert_eq(restored.duration(), 2)
  assert_eq(restored.tracks()[0].number_values().unwrap(), [0, 10, 0])
  try @three.AnimationClip::from_json_string("{") catch {
    SerializationError(_) => ()
  } noraise {
    _ => fail("invalid JSON must raise")
  }
  let linear = track.numeric_interpolant_with(Linear).unwrap()
  assert_eq(linear.evaluate(0.5), [5])
  let discrete = track.numeric_interpolant_with(Discrete).unwrap()
  assert_eq(discrete.evaluate(0.5), [0])
  let smooth = track.numeric_interpolant_with(Smooth).unwrap()
  let curved = smooth.evaluate(0.25)[0]
  let clamped = track.numeric_interpolant_with(Smooth).unwrap()
  clamped.set_endings(ZeroSlope, ZeroSlope)
  assert_true(clamped.evaluate(0.25)[0] < curved)
  let strings = @three.StringKeyframeTrack(".name", [0], ["a"]).as_keyframe_track()
  assert_true(strings.numeric_interpolant_with(Discrete) is None)
}

///|
test "events carry data, stop after removal and reach three.js objects" {
  let events = @three.EventDispatcher()
  let seen : Array[(String, Json?)] = []
  assert_true(!events.has_listeners("score"))
  let subscription = events.on("score", event => {
    seen.push((event.kind(), event.data()))
  })
  assert_true(events.has_listeners("score"))
  events.dispatch("score", data={ "value": 3 })
  events.dispatch("score")
  events.dispatch("other")
  assert_eq(seen, [("score", Some({ "value": 3 })), ("score", None)])
  subscription.unsubscribe()
  events.dispatch("score")
  assert_eq(seen.length(), 2)
  assert_true(!events.has_listeners("score"))
  let geometry = @three.BoxGeometry(1, 1, 1).as_buffer_geometry()
  let mut disposed = 0
  geometry.as_event_dispatcher().on("dispose", _ => disposed += 1) |> ignore
  geometry.dispose()
  assert_eq(disposed, 1)
  let parent = @three.Object3D()
  let child = @three.Object3D()
  let mut added = 0
  child
  .as_event_dispatcher()
  .on("added", event => if event.data() is None { added += 1 })
  |> ignore
  parent.add(child) |> ignore
  assert_eq(added, 1)
}

///|
test "vectors, quaternions and colors iterate their components" {
  assert_eq(@three.Vector2(1, 2).iter().to_array(), [1, 2])
  assert_eq(@three.Vector3(1, 2, 3).iter().to_array(), [1, 2, 3])
  assert_eq(@three.Vector4(1, 2, 3, 4).iter().to_array(), [1, 2, 3, 4])
  assert_eq(@three.Quaternion().iter().to_array(), [0, 0, 0, 1])
  let mut sum = 0.0
  for value in @three.Color::from_hex(0xffffff) {
    sum += value
  }
  assert_eq(sum, 3)
  assert_eq(@three.Color::named_hex("rebeccapurple"), Some(0x663399))
  assert_eq(@three.Color::named_hex("toString"), None)
  assert_true(@three.Color::names().contains("tomato"))
  let euler = @three.Euler(0, 0, 0, order=ZYX)
  assert_eq(euler.from_array([1, 2, 3]).to_array(), [1, 2, 3])
  assert_true(euler.order() is ZYX)
  assert_true(@three.Euler::default_order() is XYZ)
}

///|
test "triangle interpolation reports degenerate triangles" {
  let a = @three.Vector3(0, 0, 0)
  let b = @three.Vector3(1, 0, 0)
  let c = @three.Vector3(0, 1, 0)
  let uv = @three.Triangle::interpolate_points2(
    @three.Vector3(0.25, 0.5, 0),
    a,
    b,
    c,
    @three.Vector2(0, 0),
    @three.Vector2(4, 0),
    @three.Vector2(0, 4),
    @three.Vector2(0, 0),
  ).unwrap()
  assert_eq((uv.x(), uv.y()), (1, 2))
  assert_true(
    @three.Triangle::interpolate_points3(
      a,
      a,
      a,
      a,
      a,
      b,
      c,
      @three.Vector3(0, 0, 0),
    )
    is None,
  )
}

///|
test "every parametric geometry restores from its own JSON" {
  let sphere = @three.SphereGeometry(2, 8, 6)
  sphere.as_buffer_geometry().set_name("Ball")
  let json = sphere.as_buffer_geometry().to_json()
  let restored = @three.SphereGeometry::from_json(json).as_buffer_geometry()
  assert_eq(restored.name(), "Ball")
  assert_eq(restored.uuid(), sphere.as_buffer_geometry().uuid())
  assert_eq(
    restored.get_attribute("position").unwrap().count(),
    sphere.as_buffer_geometry().get_attribute("position").unwrap().count(),
  )
  try @three.BoxGeometry::from_json(json) catch {
    SerializationError(message) => assert_true(message.contains("BoxGeometry"))
  } noraise {
    _ => fail("the geometry type must match")
  }
  let shape = @three.Shape()
  shape.as_path().move_to(0, 0) |> ignore
  shape.as_path().line_to(1, 0) |> ignore
  shape.as_path().line_to(0, 1) |> ignore
  let flat = @three.ShapeGeometry([shape], 12)
    .as_buffer_geometry()
    .to_json_string()
  let rebuilt = @three.ShapeGeometry::from_json_string(flat, [shape])
  assert_eq(
    rebuilt.as_buffer_geometry().get_attribute("position").unwrap().count(),
    3,
  )
  try @three.ShapeGeometry::from_json_string(flat, []) catch {
    SerializationError(message) => assert_true(message.contains(shape.uuid()))
  } noraise {
    _ => fail("a missing shape must raise")
  }
  let edges = @three.EdgesGeometry(sphere.as_buffer_geometry(), 30)
  assert_eq(edges.threshold_angle(), 30)
  assert_eq(
    edges.source_geometry().unwrap().uuid(),
    sphere.as_buffer_geometry().uuid(),
  )
}

///|
test "materials accept native values and restore from JSON" {
  let material = @three.MeshStandardMaterial(0xff0000).as_material()
  material.set_values({ "roughness": 0.25, "color": 65280, "side": 2 })
  let standard = material.as_standard_material().unwrap()
  assert_eq(standard.roughness(), 0.25)
  assert_eq(standard.color().get_hex(), 0x00ff00)
  assert_true(material.side() is DoubleSide)
  let copy = @three.MeshStandardMaterial(0).as_material()
  copy.from_json(material.to_json(), @three.TextureDictionary()) |> ignore
  assert_eq(copy.as_standard_material().unwrap().roughness(), 0.25)
  assert_eq(copy.as_standard_material().unwrap().color().get_hex(), 0x00ff00)
  try material.set_values_string("nope") catch {
    SerializationError(_) => ()
  } noraise {
    _ => fail("invalid JSON must raise")
  }
  let shader = @three.ShaderMaterial("", "", @three.Uniforms())
  assert_eq(shader.default_attribute_value("uv").unwrap(), [0, 0])
  assert_true(shader.default_attribute_value("constructor") is None)
  shader.set_default_attribute_value("tint", [1, 0.5, 0])
  assert_eq(shader.default_attribute_value("tint").unwrap(), [1, 0.5, 0])
  let texture = @three.DataTexture::from_rgba(b"\x01\x02\x03\x04", 1, 1).as_texture()
  texture.set_values({ "anisotropy": 4, "wrapS": 1000 })
  assert_eq(texture.anisotropy(), 4)
  assert_true(texture.wrap_s() is RepeatWrapping)
}

///|
test "skeleton JSON relinks bones by UUID" {
  let root = @three.Bone()
  let tip = @three.Bone()
  root.add(tip.as_object3d()) |> ignore
  let skeleton = @three.Skeleton([root, tip])
  let json = skeleton.to_json()
  let restored = @three.Skeleton([]).from_json(json, [tip, root])
  assert_eq(restored.uuid(), skeleton.uuid())
  assert_eq(restored.bones().map(bone => bone.uuid()), [root.uuid(), tip.uuid()])
  try @three.Skeleton([]).from_json(json, [root]) catch {
    SerializationError(message) => assert_true(message.contains(tip.uuid()))
  } noraise {
    _ => fail("a missing bone must raise")
  }
}

///|
test "compressed textures keep block data, dimensions and format" {
  let level = @three.CompressedMipLevel(Bytes::make(8, b'\x00'), 4, 4)
  let texture = @three.CompressedTexture([level], 4, 4, RGB_S3TC_DXT1)
  assert_true(texture.format() is RGB_S3TC_DXT1)
  assert_eq(texture.mipmaps()[0].blocks().length(), 8)
  assert_true(!texture.as_texture().flip_y())
  assert_true(!texture.as_texture().generate_mipmaps())
  let cube = @three.CompressedCubeTexture(FixedArray::make(6, texture))
  assert_true(cube.as_compressed_texture().format() is RGB_S3TC_DXT1)
  assert_true(cube.as_texture().mapping() is CubeReflection)
  let layers = @three.CompressedArrayTexture(
    [@three.CompressedMipLevel(Bytes::make(16, b'\x00'), 4, 4)],
    4,
    4,
    2,
    RGBA_S3TC_DXT1,
  )
  layers.set_wrap_r(RepeatWrapping)
  assert_true(layers.wrap_r() is RepeatWrapping)
  layers.add_layer_update(1)
  assert_eq(layers.layer_updates(), [1])
  layers.clear_layer_updates()
  assert_eq(layers.layer_updates().length(), 0)
  let depth = @three.CubeDepthTexture(16)
  assert_true(depth.as_texture().mapping() is CubeReflection)
  let external = @three.ExternalTexture()
  assert_true(external.source_texture() is None)
}

///|
async test "custom texture loaders return data and report parser errors" {
  let loader = @three.DataTextureLoader(bytes => {
    if bytes.length() != 4 {
      raise @three.LoadError("expected four bytes")
    }
    let data = @three.TextureData(bytes, 1, 1)
    data.set_format(RGBA)
    data.set_color_space(SRGB)
    data.set_mag_filter(@three.MagnificationFilter::Nearest)
    data
  })
  let texture = loader.load(data_url("AQIDBA=="))
  assert_eq(texture.values(), [1, 2, 3, 4])
  assert_true(texture.as_texture().color_space() is SRGB)
  assert_true(
    texture.as_texture().mag_filter() is @three.MagnificationFilter::Nearest,
  )
  assert_eq(loader.create_data_texture(b"\x05\x06\x07\x08").values()[3], 8)
  try loader.create_data_texture(b"\x00") catch {
    LoadError(message) => assert_true(message.contains("expected four bytes"))
  } noraise {
    _ => fail("the parser error must reach the caller")
  }
  try loader.load(data_url("AQ==")) catch {
    LoadError(message) => assert_true(message.contains("expected four bytes"))
  } noraise {
    _ => fail("the parser error must reach the caller")
  }
  let floats = @three.DataTextureLoader(_ => {
    @three.TextureData::from_floats([0.25, 0.5, 1, 1], 1, 1)
  })
  assert_eq(floats.load(data_url("AA==")).values(), [0.25, 0.5, 1, 1])
}

///|
async test "custom compressed loaders handle one file, six faces and failures" {
  let loader = @three.CompressedTextureLoader(bytes => {
    guard bytes.length() == 8 else { fail("expected one block") }
    @three.CompressedTextureData(
      [@three.CompressedMipLevel(bytes, 4, 4)],
      4,
      4,
      RGB_S3TC_DXT1,
    )
  })
  let block = data_url("AAECAwQFBgc=")
  let texture = loader.load(block)
  assert_true(texture.format() is RGB_S3TC_DXT1)
  assert_eq(texture.mipmaps()[0].blocks()[7].to_int(), 7)
  let cube = loader.load_cube(FixedArray::make(6, block))
  assert_true(cube.format() is RGB_S3TC_DXT1)
  assert_eq(cube.mipmaps().length(), 0)
  for
    urls in [
      FixedArray::make(6, data_url("AQ==")),
      [block, block, block, data_url("AQ=="), block, block],
    ] {
    try loader.load_cube(urls) catch {
      LoadError(message) => assert_true(message.contains("expected one block"))
    } noraise {
      _ => fail("a bad face must reject")
    }
  }
  try loader.load(data_url("AQ==")) catch {
    LoadError(message) => assert_true(message.contains("expected one block"))
  } noraise {
    _ => fail("the parser error must reject instead of hanging")
  }
  try loader.load_cube([block]) catch {
    LoadError(_) => ()
  } noraise {
    _ => fail("six faces are required")
  }
}

///|
async test "glTF parser loads single definitions and tracks their origin" {
  let gltf = @three.GLTFLoader().parse_glb(
    read_core_fixture("tests/fixtures/triangle.glb"),
  )
  let parser = gltf.parser()
  let mesh = parser.load_mesh(0)
  assert_true(mesh.as_mesh() is Some(_))
  assert_eq(parser.load_accessor(0).count(), 3)
  assert_eq(parser.load_animation(0).name(), "Move")
  assert_eq(parser.get_all_animations().length(), 1)
  assert_eq(parser.get_all_cameras().length(), 1)
  assert_eq(parser.get_all_textures().length(), 0)
  let shown = gltf
    .scene()
    .unwrap()
    .as_object3d()
    .get_object_by_name("Triangle")
    .unwrap()
  assert_eq(parser.object_association(shown).unwrap().mesh(), Some(0))
  assert_true(parser.object_association(@three.Object3D()) is None)
  let material = parser.get_material(0)
  assert_eq(parser.material_association(material).unwrap().material(), Some(0))
  let first = parser.create_unique_name("Part")
  assert_true(parser.create_unique_name("Part") != first)
  try parser.load_material(99) catch {
    LoadError(_) => ()
  } noraise {
    _ => fail("an invalid index must reject")
  }
}

///|
test "loader state and custom material types are readable" {
  assert_eq(@three.Loader::default_material_name(), "__DEFAULT")
  let gltf = @three.GLTFLoader()
  assert_true(gltf.draco_loader() is None)
  assert_true(gltf.ktx2_loader() is None)
  assert_true(!gltf.meshopt_enabled())
  let draco = @three.DRACOLoader()
  gltf.set_draco_loader(draco) |> ignore
  assert_true(gltf.draco_loader() is Some(_))
  assert_true(@three.HDRLoader().set_data_type(Float).data_type() is Float)
  let mut created = 0
  @three.MaterialLoader::register_material("GlowMaterial", () => {
    created += 1
    @three.MeshBasicMaterial(0x123456).as_material()
  })
  let material = @three.MaterialLoader().parse_json({
    "type": "GlowMaterial",
    "opacity": 0.5,
  })
  assert_eq(created, 1)
  assert_eq(material.opacity(), 0.5)
  let root = @three.Object3D()
  root.set_name("Root")
  let restored = @three.ObjectLoader().parse_json_sync(root.to_json())
  assert_eq(restored.name(), "Root")
  let mtl = @three.MTLLoader().parse(
    "newmtl First\nKd 1 0 0\nnewmtl Second\nKd 0 1 0\n", "textures/",
  )
  mtl.preload()
  assert_eq(mtl.base_url(), "textures/")
  assert_eq(mtl.get_index("missing"), None)
  mtl.materials() |> ignore
  assert_eq(mtl.get_index("Second"), Some(1))
}

///|
test "helpers and modifiers expose their generated parts" {
  let light = @three.DirectionalLight(0xffffff, 1)
  let helper = @three.DirectionalLightHelper(light, 1)
  assert_eq(
    helper.light_plane().geometry().get_attribute("position").unwrap().count(),
    5,
  )
  assert_true(helper.target_line().as_object3d().visible())
  let camera = @three.PerspectiveCamera(50, 1, 0.1, 10)
  let camera_helper = @three.CameraHelper(camera.as_camera())
  assert_true(camera_helper.point_indices("n1").unwrap().length() > 1)
  assert_true(camera_helper.point_indices("toString") is None)
  let root = @three.Bone()
  let tip = @three.Bone()
  root.add(tip.as_object3d()) |> ignore
  let geometry = @three.BoxGeometry(1, 1, 1).as_buffer_geometry()
  let count = geometry.get_attribute("position").unwrap().count()
  geometry
  .set_attribute(
    "skinIndex",
    @three.BufferAttribute::from_uint16(
      FixedArray::make(count * 4, 0U),
      4,
      false,
    ),
  )
  .set_attribute(
    "skinWeight",
    @three.BufferAttribute::from_floats(
      FixedArray::makei(count * 4, i => if i % 4 == 0 { 1.0 } else { 0.0 }),
      4,
    ),
  )
  |> ignore
  let mesh = @three.SkinnedMesh(
    geometry,
    @three.MeshBasicMaterial(0xffffff).as_material(),
  )
  mesh.add(root.as_object3d()) |> ignore
  mesh.bind(@three.Skeleton([root, tip]), @three.Matrix4())
  let chain = @three.IKChain(1, 1, [@three.IKLink(0)])
  assert_eq(@three.CCDIKSolver(mesh, [chain]).chains()[0].target(), 1)
  let ik = @three.CCDIKHelper(mesh, [chain], 0.5)
  assert_eq(ik.chains().length(), 1)
  assert_eq(ik.root().as_object3d().id(), mesh.as_object3d().id())
  assert_true(ik.link_material().color().get_hex() != 0)
  assert_true(
    ik.sphere_geometry().as_buffer_geometry().get_attribute("position")
    is Some(_),
  )
  ik.dispose()
}

///|
test "fat lines copy positions and expose pick width" {
  let geometry = @three.BufferGeometry()
  geometry.set_attribute(
    "position",
    @three.BufferAttribute::from_floats([0, 0, 0, 1, 0, 0, 1, 1, 0], 3),
  )
  |> ignore
  let line = @three.Line(
    geometry,
    @three.LineBasicMaterial(0xffffff).as_material(),
  )
  let fat = @three.LineGeometry().from_line(line)
  let mesh = @three.Line2(fat, @three.LineMaterial(0xffffff, 2))
  assert_eq(
    mesh
    .geometry()
    .as_buffer_geometry()
    .get_attribute("instanceStart")
    .unwrap()
    .count(),
    2,
  )
  mesh.material().set_linewidth(4)
  assert_eq(mesh.material().linewidth(), 4)
  let raycaster = @three.Raycaster(
    @three.Vector3(0, 0, 1),
    @three.Vector3(0, 0, -1),
  )
  assert_eq(raycaster.line2_threshold(), 0)
  raycaster.set_line2_threshold(3)
  assert_eq(raycaster.line2_threshold(), 3)
}

///|
test "assignable properties update native objects" {
  let geometry = @three.BoxGeometry(1, 1, 1).as_buffer_geometry()
  geometry.set_bounding_sphere(Some(@three.Sphere(@three.Vector3(0, 0, 0), 9)))
  assert_eq(geometry.bounding_sphere().unwrap().radius(), 9)
  geometry.set_bounding_sphere(None)
  assert_true(geometry.bounding_sphere() is None)
  geometry.set_bounding_box(
    Some(@three.Box3().set(@three.Vector3(0, 0, 0), @three.Vector3(2, 2, 2))),
  )
  assert_eq(geometry.bounding_box().unwrap().max().x(), 2)
  let light = @three.DirectionalLight(0xffffff, 1)
  let target = @three.Object3D()
  light.set_target(target)
  assert_eq(light.target().id(), target.id())
  let track = @three.NumberKeyframeTrack(".x", [0, 1], [0, 1]).as_keyframe_track()
  track.set_name("Arm.scale")
  let clip = @three.AnimationClip("Old", 1, [track])
  clip.set_name("New")
  clip.set_duration(4)
  assert_eq(
    (clip.name(), clip.duration(), clip.tracks()[0].name()),
    ("New", 4.0, "Arm.scale"),
  )
  let object = @three.Object3D()
  object.rotation().set_y(@math.PI / 2)
  assert_true((object.quaternion().y() - 0.5.sqrt()).abs() < 0.000001)
  object.quaternion().set_w(1)
  object.quaternion().set_y(0)
  assert_eq(object.rotation().y(), 0)
  let color = @three.Color::from_hex(0)
  color.set_g(1)
  assert_eq(color.get_hex(), 0x00ff00)
  let points = @three.Points(
    geometry,
    @three.PointsMaterial(0xffffff, 1).as_material(),
  )
  let other = @three.PlaneGeometry(1, 1).as_buffer_geometry()
  points.set_geometry(other)
  assert_eq(points.geometry().uuid(), other.uuid())
}
