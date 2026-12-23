///|
fn plane(width : Double) -> @three.BufferGeometry {
  @three.PlaneGeometry(width, width).as_buffer_geometry()
}

///|
/// The orange square replaced by the add-on object that `name` selects.
fn replace_square(name : String, stage : Stage) -> Unit raise {
  let normals = solid(b'\x80', b'\x80', b'\xff')
  let green = solid(b'\x00', b'\xff', b'\x00')
  // Visible only in a mirror: it stands behind the camera.
  let behind = quad(4, 0x00ff00)
  behind.as_object3d().set_position_xyz(0, 0, 6)
  behind.as_object3d().rotate_y(@math.PI) |> ignore
  // Visible only through a transparent object.
  let beyond = quad(1, 0xff0000)
  beyond.as_object3d().set_position_xyz(0, 0, -2)
  stage.square.as_object3d().remove_from_parent() |> ignore
  let scene = stage.scene.as_object3d()
  match name {
    "Reflector" => {
      scene.add(behind.as_object3d()) |> ignore
      @three.Reflector(plane(1), texture_width=size, texture_height=size).add_to(
        scene,
      )
    }
    "ReflectorForSSRPass" => {
      scene.add(behind.as_object3d()) |> ignore
      let mirror = @three.ReflectorForSSRPass(
        plane(1),
        texture_width=size,
        texture_height=size,
      )
      // SSRPass normally updates and draws the mirror.
      mirror.do_render(stage.renderer, stage.scene, stage.camera)
      @three.TextureHelper(mirror.get_render_target().texture()).add_to(scene)
    }
    "Refractor" => {
      scene.add(beyond.as_object3d()) |> ignore
      @three.Refractor(plane(1), texture_width=size, texture_height=size).add_to(
        scene,
      )
    }
    "Water" => {
      let water = @three.Water(
        plane(1),
        normals,
        texture_width=size,
        texture_height=size,
      )
      water.set_time(1)
      scene.add(behind.as_object3d()) |> ignore
      water.add_to(scene)
    }
    "Water2" => {
      scene.add_children([behind.as_object3d(), beyond.as_object3d()])
      @three.Water2(plane(1), normals, normals, reflectivity=0.5).add_to(scene)
    }
    "Sky" => {
      let sky = @three.Sky()
      sky.set_uniform_scale(50)
      sky.sun_position().set(0, 1, -0.2) |> ignore
      sky.add_to(scene)
    }
    "GroundedSkybox" => @three.GroundedSkybox(green, 1, 50).add_to(scene)
    "TextureHelper" => @three.TextureHelper(green).add_to(scene)
    "Lensflare" => {
      let flare = @three.Lensflare()
      flare.add_element(@three.LensflareElement(green, size=32))
      flare.add_to(scene)
    }
    "LightProbeHelper" => {
      let harmonics = @three.SphericalHarmonics3()
      harmonics.coefficients()[0].set(1, 0, 0) |> ignore
      @three.LightProbeHelper(@three.LightProbe(harmonics, 1), size=0.5).add_to(
        scene,
      )
    }
    "MarchingCubes" => {
      let blobs = @three.MarchingCubes(
        16,
        @three.MeshBasicMaterial(0x00ff00).as_material(),
        max_poly_count=2000,
      )
      blobs.add_ball(0.5, 0.5, 0.5, 0.6, 12)
      blobs.update()
      blobs.add_to(scene)
    }
    "ShadowMesh" => {
      let caster = quad(1, 0xffffff)
      caster.as_object3d().set_position_xyz(0, 0, 1)
      let shadow = @three.ShadowMesh(caster)
      shadow.update(
        @three.Plane(@three.Vector3(0, 0, 1), 0),
        @three.Vector4(0, 0, 10, 0),
      )
      shadow.add_to(scene)
    }
    "LineSegments2" => {
      let line = @three.LineSegments2(
        @three.LineSegmentsGeometry().set_positions([-1, 0, 0, 1, 0, 0]),
        @three.LineMaterial(0x00ff00, 10),
      )
      line.as_mesh().add_to(scene)
    }
    "RectAreaLightHelper" => {
      let light = @three.RectAreaLight(0x00ff00, 1, 1, 1)
      light.look_at(@three.Vector3(0, 0, 3))
      scene.add(light.as_object3d()) |> ignore
      light.as_object3d().add(@three.RectAreaLightHelper(light).as_object3d())
      |> ignore
    }
    _ => fail("Unknown object \{name}")
  }
}

///|
#export_name("object_frame")
pub fn object_frame(name : String) -> Bytes {
  let stage = Stage()
  defer stage.dispose()
  replace_square(name, stage) catch {
    error => abort("\{name}: \{(error : Error)}")
  }
  stage.draw()
}

///|
/// Float texels of a render target.
extern "js" fn read_floats(
  renderer : @three.WebGLRenderer,
  target : @three.WebGLRenderTarget,
) -> FixedArray[Double] =
  #| (renderer, target) => {
  #|   const pixels = new Float32Array(target.width * target.height * 4);
  #|   renderer.readRenderTargetPixels(target, 0, 0, target.width, target.height, pixels);
  #|   return Array.from(pixels);
  #| }

///|
/// Two variables after three steps: one doubles itself, one adds the other.
#export_name("gpu_computation")
pub fn gpu_computation() -> FixedArray[FixedArray[Double]] {
  let stage = Stage()
  defer stage.dispose()
  let gpu = @three.GPUComputationRenderer(2, 2, stage.renderer)
  defer gpu.dispose()
  let doubling =
    #|void main() { gl_FragColor = texture2D(state, gl_FragCoord.xy / resolution) * 2.0; }
  let summing =
    #|void main() {
    #|  vec2 uv = gl_FragCoord.xy / resolution;
    #|  gl_FragColor = texture2D(total, uv) + texture2D(state, uv);
    #|}
  let initial = try! gpu.create_texture_from(
    FixedArray::makei(16, index => index.to_double()),
  )
  let state = gpu.add_variable("state", doubling, initial.as_texture())
  let total = gpu.add_variable(
    "total",
    summing,
    gpu.create_texture().as_texture(),
  )
  gpu.set_variable_dependencies(state, [state])
  gpu.set_variable_dependencies(total, [state, total])
  try! gpu.init()
  for _ in 0..<3 {
    gpu.compute()
  }
  [
    read_floats(stage.renderer, gpu.get_current_render_target(state)),
    read_floats(stage.renderer, gpu.get_current_render_target(total)),
  ]
}

///|
/// Errors for a texture of the wrong size and for a foreign dependency.
#export_name("gpu_computation_errors")
pub fn gpu_computation_errors() -> FixedArray[String] {
  let stage = Stage()
  defer stage.dispose()
  let gpu = @three.GPUComputationRenderer(2, 2, stage.renderer)
  let other = @three.GPUComputationRenderer(2, 2, stage.renderer)
  let size_error = try gpu.create_texture_from([1, 2, 3]) catch {
    @three.RenderError(message) => message
  } noraise {
    _ => "accepted"
  }
  let shader = "void main() { gl_FragColor = vec4(0.0); }"
  let zeros = gpu.create_texture().as_texture()
  let own = gpu.add_variable("own", shader, zeros)
  gpu.set_variable_dependencies(own, [
    other.add_variable("foreign", shader, zeros),
  ])
  let dependency_error = try gpu.init() catch {
    @three.RenderError(message) => message
  } noraise {
    _ => "accepted"
  }
  [size_error, dependency_error]
}

///|
/// Pixels of a floor under a box: lit by cascades, and the split distances.
#export_name("cascaded_shadows")
pub fn cascaded_shadows() -> FixedArray[Bytes] {
  let stage = Stage()
  defer stage.dispose()
  stage.square.as_object3d().remove_from_parent() |> ignore
  stage.renderer.set_shadows_enabled(true)
  let root = stage.scene.as_object3d()
  let csm = @three.CSM(
    stage.camera,
    root,
    cascades=2,
    max_far=10,
    mode=UniformSplit,
    shadow_map_size=256,
    light_direction=@three.Vector3(0, 0, -1),
    light_intensity=3,
  )
  let wall = @three.MeshLambertMaterial(0xffffff).as_material()
  csm.setup_material(wall)
  let floor = @three.Mesh(plane(4), wall)
  floor.as_object3d().set_receive_shadow(true)
  root.add(floor.as_object3d()) |> ignore
  // The camera ignores the blocker, the light does not.
  let blocker = quad(0.5, 0x0000ff)
  let hidden = blocker.materials()[0]
  hidden.set_color_write(false)
  hidden.set_depth_write(false)
  hidden.set_side(DoubleSide)
  blocker.as_object3d().set_position_xyz(0, 0, 0.5)
  blocker.as_object3d().set_cast_shadow(true)
  root.add(blocker.as_object3d()) |> ignore
  csm.update()
  let shadowed = stage.draw()
  blocker.as_object3d().set_cast_shadow(false)
  let lit = stage.draw()
  csm.remove()
  csm.dispose()
  [shadowed, lit]
}

///|
/// A white sphere in a red room, before and after baking the light probes, and
/// with the probe spheres of the helper.
#export_name("baked_probes")
pub fn baked_probes() -> FixedArray[Bytes] {
  let stage = Stage()
  defer stage.dispose()
  stage.square.as_object3d().remove_from_parent() |> ignore
  let root = stage.scene.as_object3d()
  let walls = @three.MeshBasicMaterial(0xff0000).as_material()
  walls.set_side(BackSide)
  let room = @three.Mesh(
    @three.BoxGeometry(8, 8, 8).as_buffer_geometry(),
    walls,
  )
  root.add(room.as_object3d()) |> ignore
  let ball = @three.Mesh(
    @three.SphereGeometry(0.6, 16, 16).as_buffer_geometry(),
    @three.MeshStandardMaterial(0xffffff).as_material(),
  )
  let dark = {
    root.add(ball.as_object3d()) |> ignore
    stage.draw()
  }
  ball.as_object3d().set_visible(false)
  let grid = @three.LightProbeGrid(
    width=2,
    height=2,
    depth=2,
    width_probes=2,
    height_probes=2,
    depth_probes=2,
  )
  grid.bake(stage.renderer, stage.scene, cubemap_size=16)
  grid.add_to(root)
  ball.as_object3d().set_visible(true)
  let baked = stage.draw()
  let helper = @three.LightProbeGridHelper(grid, sphere_size=0.4)
  ball.as_object3d().set_visible(false)
  helper.add_to(root)
  let probes = stage.draw()
  grid.dispose()
  [dark, baked, probes]
}

///|
/// A slice through a 4x4x4 volume whose values grow along x, as canvas pixels.
#export_name("volume_slice")
pub fn volume_slice() -> FixedArray[Bytes] {
  let values = Bytes::makei(64, index => (index % 4 * 80).to_byte())
  let volume = try! @three.Volume(4, 4, 4, VolumeUint8, values)
  let slice = try! volume.extract_slice(VolumeZ, 1)
  let before = canvas_pixels(slice.canvas())
  volume.set_window_high(80)
  volume.repaint_all_slices() |> ignore
  [before, canvas_pixels(slice.canvas())]
}

///|
extern "js" fn canvas_pixels(canvas : @three.Canvas) -> Bytes =
  #| canvas => new Uint8Array(canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data)

///|
/// The orientation gizmo in its default place, the bottom right corner.
#export_name("view_helper")
pub fn view_helper() -> Bytes {
  let stage = Stage()
  defer stage.dispose()
  stage.scene.as_object3d().clear() |> ignore
  stage.renderer.set_auto_clear(false)
  stage.renderer.clear(true, true, true)
  let helper = @three.ViewHelper(stage.camera, stage.renderer.dom_element())
  helper.set_labels("X", "Y", "Z")
  helper.render(stage.renderer)
  let pixels = read_canvas(stage.renderer)
  helper.dispose()
  pixels
}

///|
/// The accumulated light map of a lit floor.
#export_name("progressive_light_map")
pub fn progressive_light_map() -> FixedArray[Double] {
  let stage = Stage()
  defer stage.dispose()
  stage.square.as_object3d().remove_from_parent() |> ignore
  stage.renderer.set_shadows_enabled(true)
  let root = stage.scene.as_object3d()
  let floor = @three.Mesh(
    plane(2),
    @three.MeshPhongMaterial(0xffffff, 0).as_material(),
  )
  let light = @three.DirectionalLight(0xffffff, 3)
  light.as_object3d().set_position_xyz(0, 0, 5)
  light.as_object3d().set_cast_shadow(true)
  root.add(floor.as_object3d()) |> ignore
  root.add(light.as_object3d()) |> ignore
  let map = @three.ProgressiveLightMap(stage.renderer, resolution=32)
  map.add_objects_to_light_map([light.as_object3d(), floor.as_object3d()])
  stage.draw() |> ignore
  for _ in 0..<4 {
    map.update(stage.camera, blend_window=2, blur_edges=false)
    stage.draw() |> ignore
  }
  let texels = read_floats(stage.renderer, map.target1())
  map.dispose()
  texels
}
