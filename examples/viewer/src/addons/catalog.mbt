// One instance of every add-on class, created with its default arguments. The
// browser test compares each binding with the members of these objects.

///|
#external
priv type Instance

///|
/// A typed facade as the plain JavaScript object behind it.
fn[T] instance(value : T) -> Instance = "%identity"

///|
#external
priv type Entry

///|
extern "js" fn entry(name : String, value : Instance) -> Entry =
  #| (name, value) => ({ name, value })

///|
/// Exports cannot return package-local external types.
extern "js" fn publish(entries : FixedArray[Entry]) -> Unit =
  #| entries => { globalThis.addonCatalog = entries; }

///|
/// Shared constructor arguments.
priv struct Kit {
  canvas : @three.Canvas
  element : @three.HtmlElement
  renderer : @three.WebGLRenderer
  scene : @three.Scene
  perspective : @three.PerspectiveCamera
  camera : @three.Camera
  geometry : @three.BufferGeometry
  material : @three.Material
  mesh : @three.Mesh
  texture : @three.Texture
  cube : @three.CubeTexture
  clip : @three.AnimationClip
  curve : @three.Curve3
  segments : @three.LineSegmentsGeometry
  line_material : @three.LineMaterial
}

///|
fn Kit::Kit() -> Kit {
  let renderer = @three.WebGLRenderer()
  let perspective = @three.PerspectiveCamera(50, 1, 0.1, 100)
  let geometry = @three.PlaneGeometry(2, 2).as_buffer_geometry()
  let material = @three.MeshBasicMaterial(0xffffff).as_material()
  let texture = @three.DataTexture::from_rgba(b"\xff\xff\xff\xff", 1, 1).as_texture()
  let mesh = @three.Mesh(geometry, material)
  let track = @three.VectorKeyframeTrack(
    "\{mesh.as_object3d().uuid()}.position",
    [0, 1],
    [0, 0, 0, 1, 0, 0],
  )
  {
    canvas: renderer.dom_element(),
    element: @three.HtmlElement::create("div"),
    renderer,
    scene: @three.Scene(),
    perspective,
    camera: perspective.as_camera(),
    geometry,
    material,
    mesh,
    texture,
    cube: @three.CubeTexture(),
    clip: @three.AnimationClip("move", 1, [track.as_keyframe_track()]),
    curve: @three.TorusKnot().as_curve3(),
    segments: @three.LineSegmentsGeometry().set_positions([0, 0, 0, 1, 0, 0]),
    line_material: @three.LineMaterial(0xffffff, 1),
  }
}

///|
/// A triangle with a two-frame `run` animation, named like the frames of MD2 files.
fn morph_geometry() -> @three.BufferGeometry {
  let positions = [0.0, 0, 0, 1, 0, 0, 0, 1, 0]
  let geometry = @three.BufferGeometry()
  geometry.set_attribute(
    "position",
    @three.BufferAttribute::from_floats(FixedArray::from_array(positions), 3),
  )
  |> ignore
  let frames = FixedArray::makei(2, frame => {
    let moved = positions.map(value => value + frame.to_double())
    let attribute = @three.BufferAttribute::from_floats(
      FixedArray::from_array(moved),
      3,
    )
    attribute.set_name("run_00\{frame}")
    attribute
  })
  geometry.set_morph_attributes("position", frames)
  geometry
}

///|
#export_name("publish_catalog")
pub fn publish_catalog() -> Unit {
  let kit = Kit()
  let entries = [
    ..controls_catalog(kit),
    ..try! scene_catalog(kit),
    ..passes_catalog(kit),
    ..views_catalog(kit),
    ..geometry_catalog(kit),
    ..loaders_catalog(),
  ]
  publish(FixedArray::from_array(entries))
}

///|
fn controls_catalog(kit : Kit) -> Array[Entry] {
  [
    entry(
      "DragControls",
      instance(
        @three.DragControls([kit.mesh.as_object3d()], kit.camera, kit.canvas),
      ),
    ),
    entry(
      "DragControls",
      instance(
        @three.DragControls::with_element(
          [kit.mesh.as_object3d()],
          kit.camera,
          kit.element,
        ),
      ),
    ),
    entry(
      "FirstPersonControls",
      instance(@three.FirstPersonControls(kit.camera, kit.canvas)),
    ),
    entry(
      "FirstPersonControls",
      instance(
        @three.FirstPersonControls::with_element(kit.camera, kit.element),
      ),
    ),
    entry("FlyControls", instance(@three.FlyControls(kit.camera, kit.canvas))),
    entry(
      "FlyControls",
      instance(@three.FlyControls::with_element(kit.camera, kit.element)),
    ),
    entry(
      "TrackballControls",
      instance(@three.TrackballControls(kit.camera, kit.canvas)),
    ),
    entry(
      "TrackballControls",
      instance(@three.TrackballControls::with_element(kit.camera, kit.element)),
    ),
    entry(
      "ArcballControls",
      instance(@three.ArcballControls(kit.camera, kit.canvas)),
    ),
    entry(
      "ArcballControls",
      instance(@three.ArcballControls::with_element(kit.camera, kit.element)),
    ),
  ]
}

///|
fn scene_catalog(kit : Kit) -> Array[Entry] raise {
  [
    entry("RoomEnvironment", instance(@three.RoomEnvironment())),
    entry("DebugEnvironment", instance(@three.DebugEnvironment())),
    entry("ColorEnvironment", instance(@three.ColorEnvironment())),
    entry(
      "AnimationPathHelper",
      instance(
        @three.AnimationPathHelper(
          kit.mesh.as_object3d(),
          kit.clip,
          kit.mesh.as_object3d(),
        ),
      ),
    ),
    entry(
      "LightProbeHelper",
      instance(
        @three.LightProbeHelper(
          @three.LightProbe(@three.SphericalHarmonics3(), 1),
        ),
      ),
    ),
    entry(
      "LightProbeGridHelper",
      instance(@three.LightProbeGridHelper(@three.LightProbeGrid())),
    ),
    entry("OctreeHelper", instance(@three.OctreeHelper(@three.Octree()))),
    entry(
      "RectAreaLightHelper",
      instance(
        @three.RectAreaLightHelper(@three.RectAreaLight(0xffffff, 1, 1, 1)),
      ),
    ),
    entry("TextureHelper", instance(@three.TextureHelper(kit.texture))),
    entry("ViewHelper", instance(@three.ViewHelper(kit.camera, kit.canvas))),
    entry(
      "ViewHelper",
      instance(@three.ViewHelper::with_element(kit.camera, kit.element)),
    ),
    entry("GroundedSkybox", instance(@three.GroundedSkybox(kit.texture, 1, 2))),
    entry("Lensflare", instance(@three.Lensflare())),
    entry("LensflareElement", instance(@three.LensflareElement(kit.texture))),
    entry("MarchingCubes", instance(@three.MarchingCubes(8, kit.material))),
    entry("Reflector", instance(@three.Reflector(kit.geometry))),
    entry(
      "ReflectorForSSRPass",
      instance(@three.ReflectorForSSRPass(kit.geometry)),
    ),
    entry("Refractor", instance(@three.Refractor(kit.geometry))),
    entry("ShadowMesh", instance(@three.ShadowMesh(kit.mesh))),
    entry("Sky", instance(@three.Sky())),
    entry("Water", instance(@three.Water(kit.geometry, kit.texture))),
    entry(
      "Water2",
      instance(@three.Water2(kit.geometry, kit.texture, kit.texture)),
    ),
    entry("LightProbeGrid", instance(@three.LightProbeGrid())),
    entry("CSM", instance(@three.CSM(kit.camera, kit.scene.as_object3d()))),
    entry("CSMFrustum", instance(@three.CSMFrustum())),
    entry(
      "CSMHelper",
      instance(
        @three.CSMHelper(@three.CSM(kit.camera, kit.scene.as_object3d())),
      ),
    ),
    entry("Gyroscope", instance(@three.Gyroscope())),
    entry("ConvexObjectBreaker", instance(@three.ConvexObjectBreaker())),
    entry(
      "GPUComputationRenderer",
      instance(@three.GPUComputationRenderer(8, 8, kit.renderer)),
    ),
    entry(
      "MorphAnimMesh",
      instance(@three.MorphAnimMesh(kit.geometry, kit.material)),
    ),
    entry(
      "MorphBlendMesh",
      instance(@three.MorphBlendMesh(morph_geometry(), kit.material)),
    ),
    entry("MD2Character", instance(@three.MD2Character())),
    entry("MD2CharacterComplex", instance(@three.MD2CharacterComplex())),
    entry(
      "MD2Animations",
      instance(
        @three.MD2Animations(
          "moving", "idle", "jump", "attack", "crouch_move", "crouch_idle", "crouch_attack",
        ),
      ),
    ),
    entry("MD2Controls", instance(@three.MD2Controls())),
    entry(
      "ProgressiveLightMap",
      instance(@three.ProgressiveLightMap(kit.renderer)),
    ),
    entry(
      "RollerCoasterGeometry",
      instance(@three.RollerCoasterGeometry(kit.curve, 8)),
    ),
    entry(
      "RollerCoasterLiftersGeometry",
      instance(@three.RollerCoasterLiftersGeometry(kit.curve, 8)),
    ),
    entry(
      "RollerCoasterShadowGeometry",
      instance(@three.RollerCoasterShadowGeometry(kit.curve, 8)),
    ),
    entry("SkyGeometry", instance(@three.SkyGeometry())),
    entry("TreesGeometry", instance(@three.TreesGeometry(kit.mesh))),
    entry("TubePainter", instance(@three.TubePainter())),
    entry(
      "Volume",
      instance(
        @three.Volume(2, 2, 2, VolumeUint8, b"\x00\x01\x02\x03\x04\x05\x06\x07"),
      ),
    ),
    entry("SceneOptimizer", instance(@three.SceneOptimizer(kit.scene))),
    entry(
      "ShadowMapViewer",
      instance(
        @three.ShadowMapViewer(@three.DirectionalLight(0xffffff, 1).as_light()),
      ),
    ),
  ]
}

///|
fn passes_catalog(kit : Kit) -> Array[Entry] {
  [
    entry("AfterimagePass", instance(@three.AfterimagePass())),
    entry("BloomPass", instance(@three.BloomPass())),
    entry("ClearPass", instance(@three.ClearPass())),
    entry(
      "CubeTexturePass",
      instance(@three.CubeTexturePass(kit.perspective, kit.cube)),
    ),
    entry("DotScreenPass", instance(@three.DotScreenPass())),
    entry("FXAAPass", instance(@three.FXAAPass())),
    entry("FilmPass", instance(@three.FilmPass())),
    entry("GlitchPass", instance(@three.GlitchPass())),
    entry("HalftonePass", instance(@three.HalftonePass())),
    entry("LUTPass", instance(@three.LUTPass())),
    entry("MaskPass", instance(@three.MaskPass(kit.scene, kit.camera))),
    entry("ClearMaskPass", instance(@three.ClearMaskPass())),
    entry(
      "RenderPixelatedPass",
      instance(@three.RenderPixelatedPass(2, kit.scene, kit.camera)),
    ),
    entry(
      "RenderTransitionPass",
      instance(
        @three.RenderTransitionPass(
          kit.scene,
          kit.camera,
          kit.scene,
          kit.camera,
        ),
      ),
    ),
    entry("SAOPass", instance(@three.SAOPass(kit.scene, kit.camera))),
    entry(
      "SSAARenderPass",
      instance(@three.SSAARenderPass(kit.scene, kit.camera)),
    ),
    entry(
      "TAARenderPass",
      instance(@three.TAARenderPass(kit.scene, kit.camera)),
    ),
    entry("SSAOPass", instance(@three.SSAOPass(kit.scene, kit.camera))),
    entry(
      "SSRPass",
      instance(@three.SSRPass(kit.renderer, kit.scene, kit.camera)),
    ),
    entry("SavePass", instance(@three.SavePass())),
    entry("TexturePass", instance(@three.TexturePass(kit.texture))),
    entry("AnaglyphEffect", instance(@three.AnaglyphEffect(kit.renderer))),
    entry(
      "ParallaxBarrierEffect",
      instance(@three.ParallaxBarrierEffect(kit.renderer)),
    ),
    entry("StereoEffect", instance(@three.StereoEffect(kit.renderer))),
    entry("AsciiEffect", instance(@three.AsciiEffect(kit.renderer))),
    entry("OutlineEffect", instance(@three.OutlineEffect(kit.renderer))),
  ]
}

///|
fn views_catalog(kit : Kit) -> Array[Entry] {
  [
    entry("CSS2DRenderer", instance(@three.CSS2DRenderer())),
    entry("CSS2DObject", instance(@three.CSS2DObject(kit.element))),
    entry("CSS3DRenderer", instance(@three.CSS3DRenderer())),
    entry("CSS3DObject", instance(@three.CSS3DObject(kit.element))),
    entry("CSS3DSprite", instance(@three.CSS3DSprite(kit.element))),
    entry("SVGRenderer", instance(@three.SVGRenderer())),
    entry("SVGObject", instance(@three.SVGObject(kit.element))),
    entry("HTMLMesh", instance(@three.HTMLMesh(kit.element))),
    entry("InteractiveGroup", instance(@three.InteractiveGroup())),
    entry("InteractionManager", instance(@three.InteractionManager())),
  ]
}

///|
fn geometry_catalog(kit : Kit) -> Array[Entry] {
  [
    entry("BoxLineGeometry", instance(@three.BoxLineGeometry())),
    entry("TeapotGeometry", instance(@three.TeapotGeometry())),
    entry("LineSegmentsGeometry", instance(@three.LineSegmentsGeometry())),
    entry(
      "WireframeGeometry2",
      instance(@three.WireframeGeometry2(kit.geometry)),
    ),
    entry(
      "LineSegments2",
      instance(@three.LineSegments2(kit.segments, kit.line_material)),
    ),
    entry(
      "Wireframe",
      instance(@three.Wireframe(kit.segments, kit.line_material)),
    ),
    entry("GrannyKnot", instance(@three.GrannyKnot())),
    entry("KnotCurve", instance(@three.KnotCurve())),
    entry("HelixCurve", instance(@three.HelixCurve())),
    entry("HeartCurve", instance(@three.HeartCurve())),
    entry("VivianiCurve", instance(@three.VivianiCurve())),
    entry("TrefoilKnot", instance(@three.TrefoilKnot())),
    entry("TorusKnot", instance(@three.TorusKnot())),
    entry("CinquefoilKnot", instance(@three.CinquefoilKnot())),
    entry("TrefoilPolynomialKnot", instance(@three.TrefoilPolynomialKnot())),
    entry(
      "FigureEightPolynomialKnot",
      instance(@three.FigureEightPolynomialKnot()),
    ),
    entry("DecoratedTorusKnot4a", instance(@three.DecoratedTorusKnot4a())),
    entry("DecoratedTorusKnot4b", instance(@three.DecoratedTorusKnot4b())),
    entry("DecoratedTorusKnot5a", instance(@three.DecoratedTorusKnot5a())),
    entry("DecoratedTorusKnot5c", instance(@three.DecoratedTorusKnot5c())),
    entry("Lut", instance(@three.Lut())),
  ]
}

///|
fn loaders_catalog() -> Array[Entry] {
  [
    entry("AMFLoader", instance(@three.AMFLoader())),
    entry("DDSLoader", instance(@three.DDSLoader())),
    entry("KTXLoader", instance(@three.KTXLoader())),
    entry("PVRLoader", instance(@three.PVRLoader())),
    entry("GCodeLoader", instance(@three.GCodeLoader())),
    entry("HDRCubeTextureLoader", instance(@three.HDRCubeTextureLoader())),
    entry("IESLoader", instance(@three.IESLoader())),
    entry("KMZLoader", instance(@three.KMZLoader())),
    entry("LDrawLoader", instance(@three.LDrawLoader())),
    entry(
      "LDrawConditionalLineMaterial",
      instance(@three.LDrawConditionalLineMaterial()),
    ),
    entry("LUT3dlLoader", instance(@three.LUT3dlLoader())),
    entry("LUTCubeLoader", instance(@three.LUTCubeLoader())),
    entry("LUTImageLoader", instance(@three.LUTImageLoader())),
    entry("LWOLoader", instance(@three.LWOLoader())),
    entry("MD2Loader", instance(@three.MD2Loader())),
    entry("MDDLoader", instance(@three.MDDLoader())),
    entry("NRRDLoader", instance(@three.NRRDLoader())),
    entry("PCDLoader", instance(@three.PCDLoader())),
    entry("PDBLoader", instance(@three.PDBLoader())),
    entry("TDSLoader", instance(@three.TDSLoader())),
    entry("TGALoader", instance(@three.TGALoader())),
    entry("TIFFLoader", instance(@three.TIFFLoader())),
    entry("UltraHDRLoader", instance(@three.UltraHDRLoader())),
    entry("VOXLoader", instance(@three.VOXLoader())),
    entry("VRMLLoader", instance(@three.VRMLLoader())),
    entry("VTKLoader", instance(@three.VTKLoader())),
    entry("XYZLoader", instance(@three.XYZLoader())),
  ]
}
