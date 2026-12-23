///|
/// Vertices of every mesh below an object.
fn vertices(root : @three.Object3D) -> Int32 {
  let mut count = 0
  root.traverse(object => {
    if object.as_mesh() is Some(mesh) {
      count += mesh.geometry().get_attribute("position").unwrap().count()
    }
  })
  count
}

///|
/// Vertex counts of files that need an XML parser, or a negative count.
#export_name("parse_document")
pub fn parse_document(format : String, bytes : Bytes) -> Int32 {
  try {
    match format {
      "amf" => vertices(@three.AMFLoader().parse(bytes).as_object3d())
      "kmz" => vertices(@three.KMZLoader().parse(bytes).scene())
      "vtp" =>
        @three.VTKLoader()
        .parse(bytes)
        .get_attribute("position")
        .unwrap()
        .count()
      _ => -2
    }
  } catch {
    _ => -1
  }
}

///|
/// The number of loaded texels, or the message of the LoadError.
#export_name("load_texture")
pub fn load_texture(format : String, url : String) -> @js_async.Promise[String] {
  @js_async.Promise::from_async(async fn() {
    try {
      let (width, height) = match format {
        "tga" => {
          let texture = @three.TGALoader().load(url)
          (texture.width(), texture.height())
        }
        "cube" => {
          let lut = @three.LUTCubeLoader().load(url)
          (lut.size(), lut.size())
        }
        _ => fail("Unknown format \{format}")
      }
      "\{width}x\{height}"
    } catch {
      @three.LoadError(message) => "LoadError: \{message}"
      error => "\{(error : Error)}"
    }
  })
}

///|
/// The color that a mirror shows after loading six Radiance faces.
#export_name("hdr_cube")
pub fn hdr_cube(url : String) -> @js_async.Promise[Bytes] {
  @js_async.Promise::from_async(async fn() {
    let cube = @three.HDRCubeTextureLoader().load(FixedArray::make(6, url))
    let stage = Stage()
    defer stage.dispose()
    let mirror = @three.MeshBasicMaterial(0xffffff)
    mirror.set_env_map(Some(cube.as_texture()))
    stage.square.set_material(mirror.as_material())
    stage.draw()
  })
}

///|
/// Reports the state of an animated Quake II character once its files arrived.
#export_name("md2_character")
pub fn md2_character(
  base_url : String,
  report : (FixedArray[String]) -> Unit,
) -> Unit {
  let character = @three.MD2Character()
  try! character.load_parts(
    base_url,
    "body.md2",
    ["skin.png"],
    ["weapon.md2"],
    ["skin.png"],
    () => {
      character.set_animation("run")
      character.set_weapon(0)
      character.update(0.05)
      report(
        FixedArray::from_array([
          character.active_animation().unwrap_or("none"),
          character.load_counter().to_string(),
          character.mesh_weapon().unwrap().as_object3d().visible().to_string(),
          character.mixer().unwrap().time().to_string(),
        ]),
      )
    },
  )
}
