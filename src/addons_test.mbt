///|
fn close(
  actual : Double,
  expected : Double,
  within~ : Double = 0.00001,
) -> Unit raise {
  guard (actual - expected).abs() <= within else {
    fail("expected \{expected}, got \{actual}")
  }
}

///|
fn close_vector(
  value : @three.Vector3,
  x : Double,
  y : Double,
  z : Double,
) -> Unit raise {
  close(value.x(), x)
  close(value.y(), y)
  close(value.z(), z)
}

///|
fn vertex_count(geometry : @three.BufferGeometry) -> Int32 {
  geometry.get_attribute("position").unwrap().count()
}

///|
/// Little-endian file contents.
priv struct Writer {
  bytes : Array[Byte]
}

///|
fn Writer::Writer() -> Writer {
  { bytes: [], }
}

///|
fn Writer::u8(self : Writer, values : ArrayView[Int32]) -> Writer {
  for value in values {
    self.bytes.push(value.to_byte())
  }
  self
}

///|
fn Writer::u16(self : Writer, values : ArrayView[Int32]) -> Writer {
  for value in values {
    self.u8([value, value >> 8]) |> ignore
  }
  self
}

///|
fn Writer::u32(self : Writer, values : ArrayView[Int32]) -> Writer {
  for value in values {
    self.u16([value, value >> 16]) |> ignore
  }
  self
}

///|
fn Writer::f32(self : Writer, values : ArrayView[Double]) -> Writer {
  for value in values {
    self.u32([Float::from_double(value).reinterpret_as_int()]) |> ignore
  }
  self
}

///|
fn Writer::ascii(self : Writer, text : String) -> Writer {
  for char in text {
    self.bytes.push(char.to_int().to_byte())
  }
  self
}

///|
fn Writer::finish(self : Writer) -> Bytes {
  Bytes::from_array(self.bytes)
}

///|
test "Add-on geometries expose their shape and options" {
  let box = @three.BoxLineGeometry(width=2, height=4, depth=6)
  box.compute_bounding_box()
  let size = box.bounding_box().unwrap().max()
  close_vector(size, 1, 2, 3)
  // Six faces of four segments each.
  assert_eq(vertex_count(box.as_buffer_geometry()), 48)
  let teapot = @three.TeapotGeometry(size=1, segments=4)
  let lid = @three.TeapotGeometry(size=1, segments=4, body=false, bottom=false)
  assert_true(
    vertex_count(lid.as_buffer_geometry()) <
    vertex_count(teapot.as_buffer_geometry()),
  )
  let point = @three.Vector3(0, 0, 0)
  @three.ParametricFunctions::plane(0.25, 0.5, point)
  close_vector(point, 0.25, 0, 0.5)
  @three.ParametricFunctions::mobius(0.5, 0, point)
  close_vector(point, 2, 0, 0)
}

///|
test "Fat line segments convert from meshes, edges and colored positions" {
  let segments = @three.LineSegmentsGeometry()
    .set_positions([0, 0, 0, 1, 0, 0, 1, 0, 0, 1, 1, 0])
    .set_colors([1, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 0])
  assert_true(segments.has_attribute("instanceColorStart"))
  assert_eq(segments.get_attribute("instanceStart").unwrap().count(), 2)
  let material = @three.LineMaterial(0xffffff, 2)
  let line = @three.LineSegments2(segments, material).compute_line_distances()
  assert_true(
    line.material().as_material().same_reference(material.as_material()),
  )
  close(
    line.geometry().get_attribute("instanceDistanceEnd").unwrap().get_x(1),
    2,
  )
  let cube = @three.BoxGeometry(1, 1, 1).as_buffer_geometry()
  let edges = @three.LineSegmentsGeometry().from_edges_geometry(
    @three.EdgesGeometry(cube, 1),
  )
  assert_eq(edges.get_attribute("instanceStart").unwrap().count(), 12)
  let wireframe = @three.WireframeGeometry2(cube).as_line_segments_geometry()
  assert_eq(wireframe.get_attribute("instanceStart").unwrap().count(), 18)
  @three.Wireframe(wireframe, material).compute_line_distances() |> ignore
  let strip = @three.LineGeometry()
  assert_true(
    @three.Line2(strip, material)
    .as_line_segments2()
    .geometry()
    .as_buffer_geometry()
    .same_reference(strip.as_buffer_geometry()),
  )
}

///|
test "Knot and curve extras evaluate finite points and honor their scale" {
  let curves : Array[@three.Curve3] = [
    @three.GrannyKnot().as_curve3(),
    @three.KnotCurve().as_curve3(),
    @three.HelixCurve().as_curve3(),
    @three.HeartCurve().as_curve3(),
    @three.VivianiCurve().as_curve3(),
    @three.TrefoilKnot().as_curve3(),
    @three.TorusKnot().as_curve3(),
    @three.CinquefoilKnot().as_curve3(),
    @three.TrefoilPolynomialKnot().as_curve3(),
    @three.FigureEightPolynomialKnot().as_curve3(),
    @three.DecoratedTorusKnot4a().as_curve3(),
    @three.DecoratedTorusKnot4b().as_curve3(),
    @three.DecoratedTorusKnot5a().as_curve3(),
    @three.DecoratedTorusKnot5c().as_curve3(),
  ]
  for curve in curves {
    let length = curve.get_length()
    assert_true(length > 0 && !length.is_nan() && !length.is_inf())
  }
  close_vector(@three.HelixCurve().as_curve3().get_point(0), 30, 0, 0)
  let heart = @three.HeartCurve(scale=1)
  close_vector(heart.as_curve3().get_point(0), 0, 5, 0)
  heart.set_scale(2)
  close_vector(heart.as_curve3().get_point(0), 0, 10, 0)
}

///|
test "Lut maps values, clamps, and rejects incomplete color maps" {
  let lut = @three.Lut(color_map="grayscale", count=2).set_min(10).set_max(20)
  assert_eq(lut.count(), 2)
  close(lut.get_color(0).r(), lut.get_color(10).r())
  assert_true(lut.get_color(20).r() > lut.get_color(10).r())
  let custom = @three.Lut().add_color_map("binary", [0, 1], [0x000000, 0x0000ff])
  custom.set_color_map("binary", count=16) |> ignore
  close(custom.set_max(1).get_color(1).b(), 1)
  close(custom.get_color(1).r(), 0)
  let copy = @three.Lut().copy(custom)
  assert_true(copy.get_color(1).equals(custom.get_color(1)))
  let failure = try custom.add_color_map("short", [0], [0]) catch {
    @three.ModelingError(message) => message
  } noraise {
    _ => "accepted"
  }
  assert_true(failure.contains("at least two positions"))
}

///|
test "HSV, color temperature and wide-gamut spaces convert colors" {
  let color = @three.ColorConverter::set_hsv(
    @three.Color::from_hex(0),
    0.5,
    1,
    0.5,
  )
  let hsv = @three.ColorConverter::get_hsv(color)
  close(hsv.h(), 0.5)
  close(hsv.s(), 1)
  close(hsv.v(), 0.5)
  let warm = @three.ColorUtils::set_kelvin(@three.Color::from_hex(0), 2000)
  assert_true(warm.r() > warm.b())
  let red = @three.Color::from_hex(0xff0000)
  let p3 = @three.ColorSpaces::get_rgb(
    red,
    @three.Color::from_hex(0),
    DisplayP3,
  )
  close(p3.r(), 0.9175, within=0.001)
  close(p3.g(), 0.2003, within=0.001)
  close(p3.b(), 0.1386, within=0.001)
  let back = @three.ColorSpaces::set_rgb(
    @three.Color::from_hex(0),
    p3.r(),
    p3.g(),
    p3.b(),
    DisplayP3,
  )
  close(back.r(), 1, within=0.001)
  close(back.g(), 0, within=0.001)
  let texture = @three.DataTexture::from_rgba(b"\xff\x00\x00\xff", 1, 1)
  @three.ColorSpaces::set_texture_color_space(texture.as_texture(), DisplayP3)
  @three.ColorSpaces::set_working_color_space(LinearRec2020)
  let rec2020 = @three.Color::from_hex(0xff0000)
  @three.ColorSpaces::reset_working_color_space()
  close(rec2020.r(), 0.6274, within=0.001)
  close(@three.Color::from_hex(0xff0000).r(), 1)
}

///|
test "Camera, geometry and animation helpers return checked values" {
  let camera = @three.PerspectiveCamera(50, 1, 0.1, 100)
  camera.as_object3d().position().set(0, 0, 5) |> ignore
  let corner = @three.Vector3(-1, -1, 0)
  @three.CameraUtils::frame_corners(
    camera,
    corner,
    @three.Vector3(3, -1, 0),
    @three.Vector3(-1, 2, 0),
  )
  camera.as_object3d().update_matrix_world(true)
  let projected = corner.clone().project(camera.as_camera())
  close(projected.x(), -1)
  close(projected.y(), -1)
  assert_eq(@three.GeometryUtils::hilbert2d(iterations=1).length(), 16)
  assert_eq(@three.GeometryUtils::hilbert3d(iterations=1).length(), 64)
  close_vector(
    @three.GeometryUtils::hilbert2d(
      center=@three.Vector3(1, 0, 0),
      size=2,
      iterations=0,
    )[0],
    0,
    0,
    -1,
  )
  assert_eq(@three.GeometryUtils::gosper().length() % 3, 0)
  let mesh = @three.Mesh(
    @three.BoxGeometry(1, 1, 1).as_buffer_geometry(),
    @three.MeshBasicMaterial(0xffffff).as_material(),
  )
  let play = (clip : @three.AnimationClip, time : Double) => {
    let mixer = @three.AnimationMixer(mesh.as_object3d())
    mixer.clip_action(clip).play() |> ignore
    mixer.update(time) |> ignore
  }
  play(@three.AnimationClipCreator::create_rotation_animation(1, axis="y"), 0.5)
  close(mesh.as_object3d().rotation().y(), 180)
  play(@three.AnimationClipCreator::create_scale_axis_animation(1), 0.5)
  close(mesh.as_object3d().scale().x(), 0.5)
  play(@three.AnimationClipCreator::create_visibility_animation(1), 0.75)
  assert_true(!mesh.as_object3d().visible())
  play(
    @three.AnimationClipCreator::create_material_color_animation(1, [
      @three.Color::from_hex(0xff0000),
      @three.Color::from_hex(0x0000ff),
    ]),
    0.25,
  )
  close(mesh.materials()[0].as_basic_material().unwrap().color().b(), 0.25)
  assert_eq(
    @three.AnimationClipCreator::create_shake_animation(
      2,
      @three.Vector3(1, 1, 1),
    ).duration(),
    2,
  )
  assert_eq(
    @three.AnimationClipCreator::create_pulsation_animation(3, 1).duration(),
    3,
  )
}

///|
/// A mesh child of a parsed model.
fn child_mesh(root : @three.Object3D, index : Int32) -> @three.Mesh {
  root.children()[index].as_mesh().unwrap()
}

///|
fn[T] load_failure(parse : () -> T raise @three.LoadError) -> String {
  try parse() catch {
    @three.LoadError(message) => message
  } noraise {
    _ => "accepted"
  }
}

///|
test "Text loaders parse toolpaths, points, molecules and surfaces" {
  let gcode =
    #|G1 X0 Y0 Z0 E0
    #|G1 X10 Y0 Z0 E1
    #|G1 X10 Y10 Z1 E2
  let loader = @three.GCodeLoader()
  assert_eq(loader.parse(gcode).as_object3d().children().length(), 2)
  loader.set_split_layer(true)
  assert_eq(loader.parse(gcode).as_object3d().children().length(), 4)
  let xyz = @three.XYZLoader().parse("1 2 3 255 0 0\n4 5 6 0 255 0\n")
  close(xyz.get_attribute("position").unwrap().get_z(1), 6)
  close(xyz.get_attribute("color").unwrap().get_y(1), 1)
  let pcd =
    #|VERSION .7
    #|FIELDS x y z
    #|SIZE 4 4 4
    #|TYPE F F F
    #|COUNT 1 1 1
    #|WIDTH 2
    #|HEIGHT 1
    #|VIEWPOINT 0 0 0 1 0 0 0
    #|POINTS 2
    #|DATA ascii
    #|1 2 3
    #|4 5 6
  let points = @three.PCDLoader().parse(Writer().ascii(pcd).finish())
  close(points.geometry().get_attribute("position").unwrap().get_x(1), 4)
  let pdb =
    #|ATOM      1  N   ALA A   1      11.104   6.134  -6.504  1.00  0.00           N
    #|ATOM      2  CA  ALA A   1      11.639   6.071  -5.147  1.00  0.00           C
    #|CONECT    1    2
  let molecule = @three.PDBLoader().parse(pdb)
  assert_eq(molecule.atom_symbols(), ["N", "C"])
  close(
    molecule.geometry_atoms().get_attribute("position").unwrap().get_y(1),
    // three.js r185 drops the last digit of the eight-column coordinates.
    6.07,
  )
  assert_eq(vertex_count(molecule.geometry_bonds()), 2)
  let vtk =
    #|# vtk DataFile Version 3.0
    #|A single triangle; three.js inspects the first 250 bytes, so shorter files are rejected. ------------------------------------------------------------------------
    #|ASCII
    #|DATASET POLYDATA
    #|POINTS 3 float
    #|0 0 0 1 0 0 0 1 0
    #|POLYGONS 1 4
    #|3 0 1 2
  let surface = @three.VTKLoader().parse(Writer().ascii(vtk).finish())
  assert_eq(surface.get_index().unwrap().count(), 3)
  let vrml =
    #|#VRML V2.0 utf8
    #|Transform {
    #|  translation 1 2 3
    #|  children Shape { geometry Box { size 2 2 2 } }
    #|}
  let scene = @three.VRMLLoader().parse(vrml)
  close_vector(scene.as_object3d().children()[0].position(), 1, 2, 3)
}

///|
test "Lookup-table loaders fill 3D textures and report malformed input" {
  let cube =
    #|TITLE "invert"
    #|LUT_3D_SIZE 2
    #|DOMAIN_MAX 1 1 1
    #|1 1 1
    #|0 1 1
    #|1 0 1
    #|0 0 1
    #|1 1 0
    #|0 1 0
    #|1 0 0
    #|0 0 0
  let loader = @three.LUTCubeLoader()
  assert_eq(loader.data_type(), UnsignedByte)
  loader.set_data_type(Float)
  let lut = loader.parse(cube)
  assert_eq(lut.title(), Some("invert"))
  assert_eq(lut.size(), 2)
  close_vector(lut.domain_max(), 1, 1, 1)
  assert_eq(lut.texture().depth(), 2)
  assert_true(load_failure(() => loader.parse("TITLE")).contains("LUT_3D_SIZE"))
  let grid = "0 1023\n" + "0 0 0\n".repeat(7) + "1023 1023 1023\n"
  assert_eq(@three.LUT3dlLoader().parse(grid).size(), 2)
  let pixels = Bytes::make(32, b'\x7f')
  assert_eq(@three.LUTImageLoader().parse(pixels, 2).texture().width(), 2)
  assert_true(
    load_failure(() => @three.LUTImageLoader().parse(pixels, 3)).contains(
      "RGBA",
    ),
  )
  let ies =
    #|IESNA:LM-63-1995
    #|TILT=NONE
    #|1 1000 1 2 2 1 2 0 0 0
    #|1 1 10
    #|0 90
    #|0 360
    #|100 50
    #|100 50
  let profile = @three.IESLoader()
  assert_eq(profile.data_type(), HalfFloat)
  assert_eq(profile.parse(ies).as_texture().source().data_ready(), true)
}

///|
test "Binary model loaders read triangles, voxels, volumes and morph caches" {
  // One triangle named T: 3DS stores nested length-prefixed chunks.
  let mesh_size = 6 + 44 + 16
  let object_size = 6 + 2 + mesh_size
  let tds = Writer()
    .u16([0x4d4d])
    .u32([6 + 6 + object_size])
    .u16([0x3d3d])
    .u32([6 + object_size])
    .u16([0x4000])
    .u32([object_size])
    .ascii("T")
    .u8([0])
    .u16([0x4100])
    .u32([mesh_size])
    .u16([0x4110])
    .u32([44])
    .u16([3])
    .f32([0, 0, 0, 1, 0, 0, 0, 0, 1])
    .u16([0x4120])
    .u32([16])
    .u16([1, 0, 1, 2, 0])
    .finish()
  let model = child_mesh(@three.TDSLoader().parse(tds).as_object3d(), 0)
  assert_eq(model.as_object3d().name(), "T")
  assert_eq(vertex_count(model.geometry()), 3)
  let vox = Writer()
    .ascii("VOX ")
    .u32([150])
    .ascii("MAIN")
    .u32([0, 24 + 16])
    .ascii("SIZE")
    .u32([12, 0, 2, 3, 4])
    .ascii("XYZI")
    .u32([8, 0, 1])
    .u8([1, 2, 3, 5])
    .finish()
  let result = @three.VOXLoader().parse(vox)
  let chunk = result.chunks()[0]
  assert_eq((chunk.size_x(), chunk.size_y(), chunk.size_z()), (2, 3, 4))
  assert_eq(chunk.data(), b"\x01\x02\x03\x05")
  // Six quads around a lone voxel.
  assert_eq(vertex_count(chunk.build_mesh().geometry()), 24)
  assert_eq(chunk.build_data3d_texture().width(), 2)
  let nrrd = Writer()
    .ascii(
      "NRRD0004\ntype: uint8\ndimension: 3\nencoding: raw\nsizes: 2 2 1\n#\n\n",
    )
    .u8([1, 2, 3, 4])
    .finish()
  let volume = @three.NRRDLoader().parse(nrrd)
  assert_eq((volume.x_length(), volume.y_length()), (2, 2))
  close(volume.get_data(1, 1, 0), 4)
  let mdd = Bytes::from_array([
    // Big-endian: two frames of one point.
    0, 0, 0, 2, 0, 0, 0, 1, 0, 0, 0, 0, 0x3f, 0x80, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
    0, 0, 0, 0, 0x40, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
  ])
  let cache = @three.MDDLoader().parse(mdd)
  assert_eq(cache.clip().duration(), 1)
  close(cache.morph_targets()[1].get_x(0), 2)
}

///|
test "Texture loaders expose texels, block data and damaged files" {
  let tga = Writer()
    .u8([0, 0, 2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 1, 0, 24, 0x20])
    .u8([1, 2, 3])
    .finish()
  let texels = @three.TGALoader().parse(tga)
  assert_eq((texels.width(), texels.height()), (1, 1))
  let header = [
    0x20534444, 124, 0x1007, 4, 4, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 32,
    4, 0x31545844, 0, 0, 0, 0, 0, 0x1000, 0, 0, 0, 0,
  ]
  let dds = Writer().u32(header).u8([0, 0xf8, 0, 0, 0, 0, 0, 0]).finish()
  let blocks = @three.DDSLoader().parse(dds)
  assert_eq((blocks.width(), blocks.height()), (4, 4))
  assert_eq(blocks.format(), RGB_S3TC_DXT1)
  let pvr = Writer()
    .u32([0x03525650, 0, 2, 0, 0, 0, 8, 8, 1, 1, 1, 1, 0])
    .u8(Array::make(32, 0))
    .finish()
  assert_eq(@three.PVRLoader().parse(pvr).width(), 8)
  assert_true(
    load_failure(() => @three.TGALoader().parse(Writer().u8([1]).finish())) !=
    "accepted",
  )
}

///|
test "Volumes validate their byte count and expose window and access order" {
  let volume = @three.Volume(
    2,
    2,
    2,
    VolumeUint16,
    Writer().u16([1, 2, 3, 4, 5, 6, 7, 800]).finish(),
  )
  assert_eq(volume.data_length(), 8)
  close(volume.get_data(1, 0, 0), 2)
  assert_eq(volume.access(1, 1, 1), 7)
  assert_eq(volume.reverse_access(7), [1, 1, 1])
  assert_eq(volume.compute_min_max(), [1, 800])
  assert_eq((volume.window_low(), volume.window_high()), (1, 800))
  volume.map((value, _) => value * 2) |> ignore
  close(volume.get_data(0, 0, 0), 2)
  assert_true(
    load_failure(() => @three.Volume(2, 2, 2, VolumeFloat32, b"\x00")).contains(
      "Expected 32 bytes",
    ),
  )
}

///|
fn unit_box() -> @three.Mesh {
  @three.Mesh(
    @three.BoxGeometry(2, 2, 2).as_buffer_geometry().to_non_indexed(),
    @three.MeshStandardMaterial(0xffffff).as_material(),
  )
}

///|
test "Scene add-ons cut, batch, shadow and paint without a renderer" {
  let breaker = @three.ConvexObjectBreaker()
  let mesh = unit_box()
  breaker.prepare_breakable_object(
    mesh,
    4,
    @three.Vector3(0, 0, 0),
    @three.Vector3(0, 0, 0),
    true,
  )
  let cut = breaker.cut_by_plane(mesh, @three.Plane(@three.Vector3(1, 0, 0), 0))
  assert_eq(cut.count(), 2)
  assert_true(cut.object1() is Some(_) && cut.object2() is Some(_))
  let scene = @three.Scene()
  let box = @three.BoxGeometry(1, 1, 1).as_buffer_geometry()
  let material = @three.MeshStandardMaterial(0xffffff).as_material()
  for _ in 0..<3 {
    scene.add(@three.Mesh(box, material).as_object3d()) |> ignore
  }
  @three.SceneOptimizer(scene).to_batched_mesh() |> ignore
  assert_eq(scene.as_object3d().children().length(), 1)
  let shadow = @three.ShadowMesh(mesh)
  shadow.update(
    @three.Plane(@three.Vector3(0, 1, 0), 1),
    @three.Vector4(0, 10, 0, 0),
  )
  let painter = @three.TubePainter()
  painter.set_size(0.1)
  painter.move_to(@three.Vector3(0, 0, 0))
  painter.line_to(@three.Vector3(1, 0, 0))
  painter.line_to(@three.Vector3(2, 0, 0))
  painter.update()
  assert_true(painter.mesh().geometry().draw_range_count() > 0)
  let blobs = @three.MarchingCubes(16, material, max_poly_count=2000)
  blobs.add_ball(0.5, 0.5, 0.5, 0.5, 12)
  blobs.update()
  assert_true(blobs.count() > 0)
  assert_eq(blobs.resolution(), 16)
  let curve = @three.HelixCurve().as_curve3()
  assert_true(
    vertex_count(@three.RollerCoasterGeometry(curve, 20).as_buffer_geometry()) >
    0,
  )
}

///|
test "Cascade frustums split along the view depth" {
  let camera = @three.PerspectiveCamera(60, 1, 1, 100)
  let frustum = @three.CSMFrustum(
    projection=camera.as_camera().projection_matrix(),
    max_far=100,
  )
  close(frustum.near_vertices()[0].z(), -1, within=0.001)
  close(frustum.far_vertices()[0].z(), -100, within=0.01)
  let parts = frustum.split([0.25, 1])
  assert_eq(parts.length(), 2)
  close(
    parts[0].far_vertices()[0].z(),
    parts[1].near_vertices()[0].z(),
    within=0.001,
  )
}

///|
test "Morph animation meshes play named frame ranges" {
  let positions = [0.0, 0, 0, 1, 0, 0, 0, 1, 0]
  let geometry = @three.BufferGeometry()
  geometry.set_attribute(
    "position",
    @three.BufferAttribute::from_floats(FixedArray::from_array(positions), 3),
  )
  |> ignore
  let material = @three.MeshBasicMaterial(0xffffff).as_material()
  let rejected = try @three.MorphBlendMesh(geometry, material) catch {
    @three.AnimationError(message) => message
  } noraise {
    _ => "accepted"
  }
  assert_true(rejected != "accepted")
  geometry.set_morph_attributes(
    "position",
    FixedArray::makei(4, frame => {
      let target = @three.BufferAttribute::from_floats(
        FixedArray::from_array(
          positions.map(value => value + frame.to_double()),
        ),
        3,
      )
      target.set_name(
        if frame < 2 {
          "run_00\{frame}"
        } else {
          "die_00\{frame}"
        },
      )
      target
    }),
  )
  let mesh = @three.MorphBlendMesh(geometry, material)
  mesh.auto_create_animations(10)
  assert_true(mesh.animation_names().contains("run"))
  close(mesh.get_animation_duration("run"), 0.1)
  mesh.set_animation_weight("run", 1)
  mesh.play_animation("run")
  mesh.update(0.05)
  assert_true(mesh.get_animation_time("run") > 0)
  let missing = try
    @three.MorphAnimMesh(geometry, material).play_animation("none", 1)
  catch {
    @three.AnimationError(message) => message
  } noraise {
    _ => "accepted"
  }
  assert_true(missing != "accepted")
}

///|
fn Writer::u16be(self : Writer, values : ArrayView[Int32]) -> Writer {
  for value in values {
    self.u8([value >> 8, value]) |> ignore
  }
  self
}

///|
fn Writer::u32be(self : Writer, values : ArrayView[Int32]) -> Writer {
  for value in values {
    self.u16be([value >> 16, value]) |> ignore
  }
  self
}

///|
fn Writer::f32be(self : Writer, values : ArrayView[Double]) -> Writer {
  for value in values {
    self.u32be([Float::from_double(value).reinterpret_as_int()]) |> ignore
  }
  self
}

///|
/// An IFF chunk: tag, big-endian byte count and contents.
fn Writer::chunk(self : Writer, tag : String, contents : Writer) -> Writer {
  self.ascii(tag).u32be([contents.bytes.length()]).append(contents)
}

///|
fn Writer::append(self : Writer, other : Writer) -> Writer {
  self.bytes.append(other.bytes)
  self
}

///|
test "LightWave and Quake II files keep surfaces and frame names" {
  let surface = Writer()
    .ascii("Red")
    .u8([0, 0, 0])
    .ascii("COLR")
    .u16be([14])
    .f32be([1, 0, 0])
    .u16be([0])
  let layer = Writer().u16be([0, 0]).f32be([0, 0, 0]).ascii("Wing").u8([0, 0])
  let lwo = Writer().ascii("FORM")
  let body = Writer()
    .ascii("LWO2")
    .chunk("TAGS", Writer().ascii("Red").u8([0]))
    .chunk("LAYR", layer)
    .chunk("PNTS", Writer().f32be([0, 0, 0, 1, 0, 0, 0, 1, 0]))
    .chunk("POLS", Writer().ascii("FACE").u16be([3, 0, 1, 2]))
    .chunk("PTAG", Writer().ascii("SURF").u16be([0, 0]))
    .chunk("SURF", surface)
  lwo.u32be([body.bytes.length()]).append(body) |> ignore
  let result = @three.LWOLoader().parse(lwo.finish(), model_name="wing")
  assert_eq(result.meshes().length(), 1)
  assert_eq(result.materials()[0].name(), "Red")
  let frame_size = 40 + 3 * 4
  let offsets = [68, 68, 80, 92, 92 + 2 * frame_size, 92 + 2 * frame_size]
  let md2 = Writer()
    .u32([844121161, 8, 1, 1, frame_size, 0, 3, 3, 1, 0, 2])
    .u32(offsets)
    .u16([0, 0, 1, 0, 0, 1])
    .u16([0, 1, 2, 0, 1, 2])
  for frame in 0..<2 {
    md2
    .f32([1, 1, 1, frame.to_double(), 0, 0])
    .ascii("run\{frame + 1}")
    .u8(Array::make(12, 0))
    .u8([0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0])
    |> ignore
  }
  let geometry = @three.MD2Loader().parse(md2.finish())
  assert_eq(vertex_count(geometry), 3)
  let frames = geometry.morph_attributes("position")
  assert_eq(frames.map(frame => frame.name()), ["run1", "run2"])
  close(frames[1].get_x(0), 1)
  assert_true(
    load_failure(() => @three.MD2Loader().parse(Bytes::make(68, b'\x00'))).contains(
      "MD2",
    ),
  )
}

///|
test "KTX and TIFF files expose their formats" {
  let ktx = Writer()
    .u8([0xab, 0x4b, 0x54, 0x58, 0x20, 0x31, 0x31, 0xbb, 0x0d, 0x0a, 0x1a, 0x0a])
    .u32([0x04030201, 0, 1, 0, 33776, 6407, 4, 4, 0, 0, 1, 1, 0, 8])
    .u8([0, 0xf8, 0, 0, 0, 0, 0, 0])
    .finish()
  let data = @three.KTXLoader().parse(ktx)
  assert_eq((data.width(), data.height()), (4, 4))
  assert_eq(data.format(), RGB_S3TC_DXT1)
  assert_true(
    load_failure(() => @three.KTXLoader().parse(Bytes::make(64, b'\x00'))) !=
    "accepted",
  )
  let entry = (tag, kind, count, value) => [tag, kind, count, 0, value, 0]
  let tiff = Writer().ascii("II").u16([42]).u32([8]).u16([9])
  for
    field in [
      entry(256, 3, 1, 2),
      entry(257, 3, 1, 1),
      entry(258, 3, 1, 8),
      entry(259, 3, 1, 1),
      entry(262, 3, 1, 1),
      entry(273, 4, 1, 122),
      entry(277, 3, 1, 1),
      entry(278, 3, 1, 1),
      entry(279, 4, 1, 2),
    ] {
    tiff.u16(field) |> ignore
  }
  let image = @three.TIFFLoader().parse(tiff.u32([0]).u8([0x40, 0xff]).finish())
  assert_eq((image.width(), image.height()), (2, 1))
}

///|
async test "LDraw models resolve embedded parts and merge by material" {
  let model =
    #|0 FILE main.ldr
    #|1 4 0 0 0 1 0 0 0 1 0 0 0 1 tile.dat
    #|1 2 40 0 0 1 0 0 0 1 0 0 0 1 tile.dat
    #|0 NOFILE
    #|0 FILE tile.dat
    #|3 16 0 0 0 10 0 0 0 10 0
    #|2 24 0 0 0 10 0 0
    #|0 NOFILE
  let loader = @three.LDrawLoader()
  loader.add_default_materials() |> ignore
  let group = loader.parse(model)
  assert_eq(group.as_object3d().children().length(), 2)
  close(group.as_object3d().children()[1].position().x(), 40)
  let merged = @three.LDrawUtils::merge_object(group.as_object3d())
  assert_true(merged.as_object3d().children().length() > 0)
}

///|
async test "Ultra HDR data without a gain map is rejected" {
  let message = @three.UltraHDRLoader().parse(b"not a jpeg") catch {
    @three.LoadError(message) => {
      assert_true(message.length() > 0)
      return
    }
  }
  fail("accepted \{message.width()} pixels")
}
