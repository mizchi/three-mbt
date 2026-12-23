///|
/// A canvas in the top left corner of the page.
fn interactive_stage() -> Stage {
  let stage = Stage()
  stage.renderer.set_size(size * 4, size * 4)
  stage.draw() |> ignore
  stage
}

///|
fn round(value : Double) -> Double {
  (value * 1000).round() / 1000
}

///|
fn coordinates(position : @three.Vector3) -> FixedArray[Double] {
  [round(position.x()), round(position.y()), round(position.z())]
}

///|
/// Names of the drag events so far and the position of the square.
#export_name("drag_controls")
pub fn drag_controls() -> () -> (FixedArray[String], FixedArray[Double]) {
  let stage = interactive_stage()
  let square = stage.square.as_object3d()
  let controls = @three.DragControls(
    [square],
    stage.camera,
    stage.renderer.dom_element(),
  )
  let log : Array[String] = []
  let record = name => {
    (target : @three.Object3D) => {
      if target.same_reference(square) && !log.contains(name) {
        log.push(name)
      }
    }
  }
  controls.on_hover_on(record("hoveron")) |> ignore
  controls.on_hover_off(record("hoveroff")) |> ignore
  controls.on_drag_start(record("dragstart")) |> ignore
  controls.on_drag(record("drag")) |> ignore
  controls.on_drag_end(record("dragend")) |> ignore
  () => (FixedArray::from_array(log), coordinates(square.position()))
}

///|
/// Moves the named controls by one step and returns the camera position, its
/// viewing direction and the number of change events.
#export_name("camera_controls")
pub fn camera_controls(name : String) -> (Double) -> FixedArray[Double] {
  let stage = interactive_stage()
  let canvas = stage.renderer.dom_element()
  let changes = Ref(0)
  let count = () => changes.val += 1
  let update : (Double) -> Unit = match name {
    "FlyControls" => {
      let controls = @three.FlyControls(stage.camera, canvas)
      controls.set_movement_speed(2)
      controls.on_change(count) |> ignore
      delta => controls.update(delta)
    }
    "FirstPersonControls" => {
      let controls = @three.FirstPersonControls(stage.camera, canvas)
      controls.set_movement_speed(2)
      controls.set_look_speed(0)
      controls.set_damping_factor(1)
      delta => controls.update(delta)
    }
    "TrackballControls" => {
      let controls = @three.TrackballControls(stage.camera, canvas)
      controls.set_static_moving(true)
      controls.set_rotate_speed(3)
      controls.on_change(count) |> ignore
      _ => controls.update()
    }
    _ => {
      let controls = @three.ArcballControls(
        stage.camera,
        canvas,
        scene=stage.scene,
      )
      controls.set_enable_animations(false)
      controls.on_change(count) |> ignore
      _ => ()
    }
  }
  delta => {
    update(delta)
    let camera = stage.perspective.as_object3d()
    let direction = camera.get_world_direction(@three.Vector3(0, 0, 0))
    FixedArray::from_array(
      [
        ..coordinates(camera.position()),
        ..coordinates(direction),
        changes.val.to_double(),
      ],
    )
  }
}

///|
fn label(text : String) -> @three.HtmlElement {
  let element = @three.HtmlElement::create("div")
  element.set_text_content(text)
  element.set_css_text("width: 40px; height: 20px; background: #0f0;")
  element
}

///|
/// Adds the DOM output of a renderer to the page and returns its element.
#export_name("dom_renderers")
pub fn dom_renderers() -> Unit {
  let stage = Stage()
  let square = stage.square.as_object3d()
  let flat = @three.CSS2DRenderer()
  flat.set_size(size * 4, size * 4)
  flat.dom_element().set_attribute("id", "css2d")
  flat.dom_element().append_to_body()
  let tag = @three.CSS2DObject(label("label"))
  tag.center().set(0, 0) |> ignore
  tag.as_object3d().set_position_xyz(0.5, 0.5, 0)
  tag.add_to(square)
  let hidden = @three.CSS2DObject(label("behind"))
  hidden.as_object3d().set_position_xyz(0, 0, 10)
  hidden.add_to(square)
  flat.render(stage.scene, stage.camera)
  let spatial = @three.CSS3DRenderer()
  spatial.set_size(size * 4, size * 4)
  spatial.dom_element().set_attribute("id", "css3d")
  spatial.dom_element().append_to_body()
  let panel = @three.CSS3DObject(label("panel"))
  panel.set_uniform_scale(0.02)
  panel.as_object3d().rotate_y(0.5) |> ignore
  panel.add_to(square)
  spatial.render(stage.scene, stage.camera)
  let vector = @three.SVGRenderer()
  vector.set_size(size * 4, size * 4)
  vector.dom_element().set_attribute("id", "svg")
  vector.dom_element().append_to_body()
  let circle = @three.HtmlElement::svg("circle")
  circle.set_attribute("r", "5")
  @three.SVGObject(circle).add_to(square)
  vector.render(stage.scene, stage.camera)
  stage.dispose()
}

///|
/// An HTML panel in the scene. Returns its center color and the texture
/// coordinates of the clicks that InteractiveGroup reported.
#export_name("html_panel")
pub fn html_panel() -> () -> (FixedArray[Int32], FixedArray[Double], String) {
  let stage = interactive_stage()
  stage.square.as_object3d().remove_from_parent() |> ignore
  let element = label("")
  element.append_to_body()
  let panel = @three.HTMLMesh(element)
  // HTMLMesh draws one unit per 1000 CSS pixels.
  panel.set_uniform_scale(25)
  let group = @three.InteractiveGroup()
  group.listen_to_pointer_events(stage.renderer, stage.camera)
  group.add(panel.as_object3d()) |> ignore
  group.add_to(stage.scene.as_object3d())
  let clicks : Array[Double] = []
  group.on_pointer(panel.as_object3d(), Click, (x, y) => {
    clicks.push(round(x))
    clicks.push(round(y))
  })
  |> ignore
  let clicked = Ref("none")
  element.on_event("click", () => clicked.val = "element") |> ignore
  () => {
    let pixels = stage.draw()
    let index = (size * 4 * size * 2 + size * 2) * 4
    (
      FixedArray::makei(3, channel => pixels[index + channel].to_int()),
      FixedArray::from_array(clicks),
      clicked.val,
    )
  }
}
