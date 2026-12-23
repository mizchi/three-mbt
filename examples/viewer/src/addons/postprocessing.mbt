///|
/// Inverts every channel, in the format of LUTCubeLoader.
let inverting_lut : String =
  #|LUT_3D_SIZE 2
  #|1 1 1
  #|0 1 1
  #|1 0 1
  #|0 0 1
  #|1 1 0
  #|0 1 0
  #|1 0 0
  #|0 0 0

///|
/// Passes that follow a RenderPass, by class name.
fn filter_pass(name : String, stage : Stage) -> @three.Pass {
  match name {
    "AfterimagePass" => @three.AfterimagePass(damp=0.9).as_pass()
    "BloomPass" => @three.BloomPass(strength=2).as_pass()
    "ClearPass" => @three.ClearPass(color=0xff0000, alpha=1).as_pass()
    "DotScreenPass" => @three.DotScreenPass(scale=2).as_pass()
    "FXAAPass" => @three.FXAAPass().as_pass()
    "FilmPass" => @three.FilmPass(intensity=0.5, grayscale=true).as_pass()
    "GlitchPass" => {
      let glitch = @three.GlitchPass()
      glitch.set_go_wild(true)
      glitch.as_pass()
    }
    "HalftonePass" =>
      @three.HalftonePass(shape=SquareShape, radius=6, greyscale=true).as_pass()
    "LUTPass" => {
      let lut = try! @three.LUTCubeLoader().parse(inverting_lut)
      @three.LUTPass(lut=lut.texture()).as_pass()
    }
    "SAOPass" => {
      let sao = @three.SAOPass(stage.scene, stage.camera)
      sao.set_output(Normal)
      sao.as_pass()
    }
    "SSAOPass" => {
      let ssao = @three.SSAOPass(
        stage.scene,
        stage.camera,
        width=size,
        height=size,
      )
      ssao.set_output(Normal)
      ssao.as_pass()
    }
    "SSRPass" => {
      let ssr = @three.SSRPass(
        stage.renderer,
        stage.scene,
        stage.camera,
        width=size,
        height=size,
      )
      ssr.set_output(Normal)
      ssr.as_pass()
    }
    "TexturePass" =>
      @three.TexturePass(solid(b'\x00', b'\xff', b'\x00')).as_pass()
    _ => @three.ShaderPass(@three.AddonShader::copy(), "tDiffuse").as_pass()
  }
}

///|
/// The canvas after a RenderPass and the named pass.
#export_name("filtered_frame")
pub fn filtered_frame(name : String) -> Bytes {
  let stage = Stage()
  let composer = @three.EffectComposer(stage.renderer)
  composer.add_pass(@three.RenderPass(stage.scene, stage.camera).as_pass())
  composer.add_pass(filter_pass(name, stage))
  // BloomPass only updates the composer buffers.
  composer.add_pass(
    @three.ShaderPass(@three.AddonShader::copy(), "tDiffuse").as_pass(),
  )
  composer.render(0.016)
  if name == "AfterimagePass" {
    stage.square.as_object3d().set_visible(false)
    composer.render(0.016)
  }
  let pixels = read_canvas(stage.renderer)
  composer.dispose()
  stage.dispose()
  pixels
}

///|
/// The canvas after a pass that draws scenes itself.
#export_name("scene_pass_frame")
pub fn scene_pass_frame(name : String) -> Bytes {
  let stage = Stage()
  stage.square.as_object3d().rotate_z(0.3) |> ignore
  let composer = @three.EffectComposer(stage.renderer)
  let pass = match name {
    "SSAARenderPass" => {
      let pass = @three.SSAARenderPass(stage.scene, stage.camera)
      pass.set_sample_level(3)
      pass.as_pass()
    }
    "TAARenderPass" => {
      let pass = @three.TAARenderPass(stage.scene, stage.camera)
      pass.set_sample_level(2)
      pass.set_accumulate(true)
      pass.as_pass()
    }
    "RenderPixelatedPass" =>
      @three.RenderPixelatedPass(8, stage.scene, stage.camera).as_pass()
    "RenderTransitionPass" => {
      let other = @three.Scene()
      other.set_background(Some(@three.Color::from_hex(0x00ff00)))
      let pass = @three.RenderTransitionPass(
        stage.scene,
        stage.camera,
        other,
        stage.camera,
      )
      pass.use_texture(false)
      pass.set_transition(0.5)
      pass.as_pass()
    }
    "CubeTexturePass" => {
      // One row per color of a 1x1 lookup table: a square image.
      let table = try! @three.Lut().add_color_map("green", [0, 1], [
        0x00ff00, 0x00ff00,
      ])
      let face = table.set_color_map("green", count=1)
      let cube = @three.CubeTexture::from_images(
        FixedArray::make(6, face.create_canvas().as_texture_image()),
      )
      cube.as_texture().mark_needs_update()
      @three.CubeTexturePass(stage.perspective, cube).as_pass()
    }
    _ => @three.RenderPass(stage.scene, stage.camera).as_pass()
  }
  composer.add_pass(pass)
  for _ in 0..<4 {
    composer.render(0.016)
  }
  let pixels = read_canvas(stage.renderer)
  composer.dispose()
  stage.dispose()
  pixels
}

///|
/// A green texture limited to the square, then to everything around it.
#export_name("masked_frames")
pub fn masked_frames() -> FixedArray[Bytes] {
  let stage = Stage()
  let mask_scene = @three.Scene()
  mask_scene.add(quad(1, 0xffffff).as_object3d()) |> ignore
  let target = @three.WebGLRenderTarget(size, size)
  target.set_stencil_buffer(true)
  let composer = @three.EffectComposer::with_render_target(
    stage.renderer,
    target,
  )
  let render_pass = @three.RenderPass(stage.scene, stage.camera)
  let mask = @three.MaskPass(mask_scene, stage.camera)
  composer.add_pass(render_pass.as_pass())
  composer.add_pass(mask.as_pass())
  composer.add_pass(
    @three.TexturePass(solid(b'\x00', b'\xff', b'\x00')).as_pass(),
  )
  composer.add_pass(@three.ClearMaskPass().as_pass())
  composer.add_pass(
    @three.ShaderPass(@three.AddonShader::copy(), "tDiffuse").as_pass(),
  )
  composer.render(0.016)
  let inside = read_canvas(stage.renderer)
  mask.set_inverse(true)
  composer.render(0.016)
  let outside = read_canvas(stage.renderer)
  composer.dispose()
  stage.dispose()
  [inside, outside]
}

///|
/// The target of a SavePass between a RenderPass and a ClearPass.
#export_name("saved_frame")
pub fn saved_frame() -> Bytes {
  let stage = Stage()
  let saved = @three.WebGLRenderTarget(size, size)
  let composer = @three.EffectComposer(stage.renderer)
  composer.add_pass(@three.RenderPass(stage.scene, stage.camera).as_pass())
  composer.add_pass(@three.SavePass(target=saved).as_pass())
  composer.add_pass(@three.ClearPass(color=0xff0000).as_pass())
  composer.render(0.016)
  let pixels = stage.read_target(saved)
  composer.dispose()
  stage.dispose()
  pixels
}

///|
/// The canvas after an effect that wraps the renderer.
#export_name("effect_frame")
pub fn effect_frame(name : String) -> Bytes {
  let stage = Stage()
  match name {
    "AnaglyphEffect" => {
      let effect = @three.AnaglyphEffect(
        stage.renderer,
        width=size,
        height=size,
      )
      effect.set_eye_sep(0.5)
      effect.set_plane_distance(6)
      effect.render(stage.scene, stage.perspective)
    }
    "ParallaxBarrierEffect" => {
      let effect = @three.ParallaxBarrierEffect(stage.renderer)
      effect.set_size(size, size)
      effect.render(stage.scene, stage.perspective)
    }
    "StereoEffect" => {
      let effect = @three.StereoEffect(stage.renderer)
      effect.set_size(size, size)
      effect.render(stage.scene, stage.perspective)
    }
    _ => {
      let effect = @three.OutlineEffect(
        stage.renderer,
        thickness=0.05,
        color=@three.Color::from_hex(0x00ff00),
      )
      let ball = @three.Mesh(
        @three.SphereGeometry(0.7, 16, 16).as_buffer_geometry(),
        @three.MeshBasicMaterial(0xff0000).as_material(),
      )
      stage.square.as_object3d().remove_from_parent() |> ignore
      stage.scene.add(ball.as_object3d()) |> ignore
      effect.render(stage.scene, stage.camera)
    }
  }
  let pixels = read_canvas(stage.renderer)
  stage.dispose()
  pixels
}

///|
/// Text that AsciiEffect draws for the orange square on black.
#export_name("ascii_frame")
pub fn ascii_frame() -> String {
  let stage = Stage()
  stage.scene.set_background(Some(@three.Color::from_hex(0)))
  let effect = @three.AsciiEffect(
    stage.renderer,
    characters=" .#",
    resolution=0.5,
    invert=true,
  )
  effect.set_size(size, size)
  effect.dom_element().append_to_body()
  effect.render(stage.scene, stage.camera)
  let text = effect.dom_element().text_content()
  effect.dom_element().remove()
  stage.dispose()
  text
}
