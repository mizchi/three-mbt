///|
/// Bytes decoded by the KTX2 and Draco loaders: texture size and vertex count.
#export_name("decode_bytes")
pub fn decode_bytes(
  ktx2 : Bytes,
  draco_url : String,
  draco : Bytes,
) -> @js_async.Promise[FixedArray[Int32]] {
  @js_async.Promise::from_async(async fn() {
    let renderer = @three.WebGLRenderer(antialias=false)
    defer {
      renderer.dispose()
      renderer.force_context_loss()
    }
    let loader = @three.KTX2Loader()
      .set_transcoder_path("/basis/")
      .detect_support(renderer)
    defer loader.dispose()
    loader.preload()
    let texture = loader.parse(ktx2)
    let decoder = @three.DRACOLoader().set_decoder_path("/draco/")
    defer decoder.dispose() |> ignore
    let parsed = decoder.parse(draco)
    let loaded = decoder.load(draco_url)
    let mut rejected = 0
    try loader.parse(b"not a KTX2 file") catch {
      LoadError(_) => rejected = 1
    } noraise {
      _ => ()
    }
    [
      texture.source().get_size(@three.Vector3(0, 0, 0)).x().to_int(),
      parsed.get_attribute("position").unwrap().count(),
      loaded.get_attribute("position").unwrap().count(),
      rejected,
    ]
  })
}
