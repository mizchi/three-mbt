///|
#derive(Eq, Debug)
pub(all) enum DracoEncodingMethod {
  SequentialEncoding = 0
  EdgeBreakerEncoding = 1
}

///|
#derive(Eq, Debug)
pub(all) enum MouseAction {
  MouseRotate = 0
  MouseDolly = 1
  MousePan = 2
  MouseDisabled = 3
}

///|
#derive(Eq, Debug)
pub(all) enum TouchAction {
  TouchRotate = 0
  TouchPan = 1
  TouchDollyPan = 2
  TouchDollyRotate = 3
  TouchDisabled = 4
}

///|
#derive(Eq, Debug)
pub(all) enum OrbitCursorStyle {
  AutoCursor
  GrabCursor
}

///|
#derive(Eq, Debug)
pub(all) enum TextDirection {
  LeftToRight
  RightToLeft
  TopToBottom
}

///|
#derive(Eq, Debug)
pub(all) enum StrokeLineJoin {
  MiterJoin
  RoundJoin
  BevelJoin
}

///|
#derive(Eq, Debug)
pub(all) enum StrokeLineCap {
  ButtCap
  RoundCap
  SquareCap
}

///|
#derive(Eq, Debug)
pub(all) enum Side {
  FrontSide = 0
  BackSide = 1
  DoubleSide = 2
}

///|
#derive(Eq, Debug)
pub(all) enum Wrapping {
  RepeatWrapping = 1000
  ClampToEdgeWrapping = 1001
  MirroredRepeatWrapping = 1002
}

///|
#derive(Eq, Debug)
pub(all) enum MagnificationFilter {
  Nearest = 1003
  Linear = 1006
}

///|
#derive(Eq, Debug)
pub(all) enum MinificationFilter {
  Nearest = 1003
  NearestMipmapNearest = 1004
  NearestMipmapLinear = 1005
  Linear = 1006
  LinearMipmapNearest = 1007
  LinearMipmapLinear = 1008
}

///|
#derive(Eq, Debug)
pub(all) enum ToneMapping {
  NoToneMapping = 0
  LinearToneMapping = 1
  ReinhardToneMapping = 2
  CineonToneMapping = 3
  ACESFilmicToneMapping = 4
  AgXToneMapping = 6
  NeutralToneMapping = 7
}

///|
#derive(Eq, Debug)
pub(all) enum LoopMode {
  LoopOnce = 2200
  LoopRepeat = 2201
  LoopPingPong = 2202
}

///|
#derive(Eq, Debug)
pub(all) enum ColorSpace {
  NoColorSpace
  SRGB
  LinearSRGB
}

///|
#derive(Eq, Debug)
pub(all) enum HDRDataType {
  Float = 1015
  HalfFloat = 1016
}

///|
#derive(Eq, Debug)
pub(all) enum TextureMapping {
  UV = 300
  CubeReflection = 301
  CubeRefraction = 302
  EquirectangularReflection = 303
  EquirectangularRefraction = 304
  CubeUVReflection = 306
}

///|
extern "js" fn Texture::color_space_ffi(self : Texture) -> String =
  #| self => self.colorSpace

///|
pub fn Texture::color_space(self : Texture) -> ColorSpace {
  match self.color_space_ffi() {
    "srgb" => SRGB
    "srgb-linear" => LinearSRGB
    _ => NoColorSpace
  }
}

///|
#derive(Eq, Debug)
pub(all) enum OutputColorSpace {
  SRGB
  LinearSRGB
}

///|
fn OutputColorSpace::to_js(self : OutputColorSpace) -> String {
  match self {
    SRGB => "srgb"
    LinearSRGB => "srgb-linear"
  }
}

///|
fn ColorSpace::to_js(self : ColorSpace) -> String {
  match self {
    NoColorSpace => ""
    SRGB => "srgb"
    LinearSRGB => "srgb-linear"
  }
}

///|
extern "js" fn Texture::set_color_space_ffi(
  self : Texture,
  value : String,
) -> Unit =
  #| (self, value) => { self.colorSpace = value; }

///|
pub fn Texture::set_color_space(self : Texture, value : ColorSpace) -> Unit {
  self.set_color_space_ffi(value.to_js())
}

///|
extern "js" fn WebGLRenderer::set_output_color_space_ffi(
  self : WebGLRenderer,
  value : String,
) -> Unit =
  #| (self, value) => { self.outputColorSpace = value; }

///|
pub fn WebGLRenderer::set_output_color_space(
  self : WebGLRenderer,
  value : OutputColorSpace,
) -> Unit {
  self.set_output_color_space_ffi(value.to_js())
}

///|
#derive(Eq, Debug)
pub(all) enum NormalMapType {
  TangentSpace = 0
  ObjectSpace = 1
}

///|
#derive(Eq, Debug)
pub(all) enum ShadowMapType {
  Basic = 0
  PCF = 1
  PCFSoft = 2
  VSM = 3
}

///|
#derive(Eq, Debug)
pub(all) enum TransformMode {
  Translate = 0
  Rotate = 1
  Scale = 2
}

///|
#derive(Eq, Debug)
pub(all) enum TransformSpace {
  World = 0
  Local = 1
}

///|
#derive(Eq, Debug)
pub(all) enum BufferUsage {
  StaticDraw = 35044
  DynamicDraw = 35048
  StreamDraw = 35040
}

///|
#derive(Eq, Debug)
pub(all) enum CatmullRomType {
  Centripetal = 0
  Chordal = 1
  CatmullRom = 2
}

///|
#derive(Eq, Debug)
pub(all) enum TextureFormat {
  RGBA = 1023
  Red = 1028
  RG = 1030
}

///|
#derive(Eq, Debug)
pub(all) enum GLSLVersion {
  GLSL1 = 100
  GLSL3 = 300
}

///|
#derive(Eq, Debug)
pub(all) enum InterpolationMode {
  Discrete = 2300
  Linear = 2301
  Smooth = 2302
  Bezier = 2303
}

///|
#derive(Eq, Debug)
pub(all) enum AnimationBlendMode {
  Normal = 2500
  Additive = 2501
}

///|
#derive(Eq, Debug)
pub(all) enum CoordinateSystem {
  WebGL = 2000
  WebGPU = 2001
}

///|
#derive(Eq, Debug)
pub(all) enum CombineOperation {
  Multiply = 0
  Mix = 1
  Add = 2
}

///|
#derive(Eq, Debug)
pub(all) enum InterpolationEnding {
  ZeroCurvature = 2400
  ZeroSlope = 2401
  WrapAround = 2402
}

///|
#derive(Eq, Debug)
pub(all) enum AttributeGPUType {
  Float = 1015
  Int = 1013
}

///|
#derive(Eq, Debug)
pub(all) enum TrianglesDrawMode {
  Triangles = 0
  Strip = 1
  Fan = 2
}

///|
#derive(Eq, Debug)
pub(all) enum GTAOOutput {
  Off = 7
  Default = 0
  Diffuse = 1
  Depth = 2
  Normal = 3
  AO = 4
  Denoise = 5
}

///|
/// WebGL component type of texture data.
#derive(Eq, Debug)
pub(all) enum TextureDataType {
  UnsignedByte = 1009
  Byte = 1010
  Short = 1011
  UnsignedShort = 1012
  Int = 1013
  UnsignedInt = 1014
  Float = 1015
  HalfFloat = 1016
  UnsignedShort4444 = 1017
  UnsignedShort5551 = 1018
  UnsignedInt248 = 1020
  UnsignedInt5999 = 35902
  UnsignedInt101111 = 35899
}

///|
#derive(Eq, Debug)
pub(all) enum DepthTextureFormat {
  Depth = 1026
  DepthStencil = 1027
}

///|
/// Depth comparison used when sampling a depth texture as a shadow sampler.
#derive(Eq, Debug)
pub(all) enum TextureComparison {
  Never = 512
  Less = 513
  Equal = 514
  LessEqual = 515
  Greater = 516
  NotEqual = 517
  GreaterEqual = 518
  Always = 519
}

///|
#derive(Eq, Debug)
pub(all) enum ShaderPrecision {
  HighP
  MediumP
  LowP
}

///|
/// Attached meshes share world space with their skeleton. Detached meshes keep
/// bind_matrix, which allows several meshes to share one skeleton.
#derive(Eq, Debug)
pub(all) enum SkinBindMode {
  Attached
  Detached
}

///|
/// Axis sequences for classic (proper) Euler angles.
#derive(Eq, Debug)
pub(all) enum ProperEulerOrder {
  XYX
  YZY
  ZXZ
  XZX
  YXY
  ZYZ
}

///|
/// Block formats for precompressed texture data. The GPU must support the
/// matching extension; check it with WebGLRenderer::has_extension.
#derive(Eq, Debug)
pub(all) enum CompressedTextureFormat {
  RGB_S3TC_DXT1 = 33776
  RGBA_S3TC_DXT1 = 33777
  RGBA_S3TC_DXT3 = 33778
  RGBA_S3TC_DXT5 = 33779
  RGB_PVRTC_4BPPV1 = 35840
  RGB_PVRTC_2BPPV1 = 35841
  RGBA_PVRTC_4BPPV1 = 35842
  RGBA_PVRTC_2BPPV1 = 35843
  RGB_ETC1 = 36196
  RGB_ETC2 = 37492
  RGBA_ETC2_EAC = 37496
  R11_EAC = 37488
  SIGNED_R11_EAC = 37489
  RG11_EAC = 37490
  SIGNED_RG11_EAC = 37491
  RGBA_ASTC_4x4 = 37808
  RGBA_ASTC_5x4 = 37809
  RGBA_ASTC_5x5 = 37810
  RGBA_ASTC_6x5 = 37811
  RGBA_ASTC_6x6 = 37812
  RGBA_ASTC_8x5 = 37813
  RGBA_ASTC_8x6 = 37814
  RGBA_ASTC_8x8 = 37815
  RGBA_ASTC_10x5 = 37816
  RGBA_ASTC_10x6 = 37817
  RGBA_ASTC_10x8 = 37818
  RGBA_ASTC_10x10 = 37819
  RGBA_ASTC_12x10 = 37820
  RGBA_ASTC_12x12 = 37821
  RGBA_BPTC = 36492
  RGB_BPTC_SIGNED = 36494
  RGB_BPTC_UNSIGNED = 36495
  RED_RGTC1 = 36283
  SIGNED_RED_RGTC1 = 36284
  RED_GREEN_RGTC2 = 36285
  SIGNED_RED_GREEN_RGTC2 = 36286
}

///|
/// WebGL component types of a GLBufferAttribute.
#derive(Eq, Debug)
pub(all) enum GLComponentType {
  GLByte = 5120
  GLUnsignedByte = 5121
  GLShort = 5122
  GLUnsignedShort = 5123
  GLInt = 5124
  GLUnsignedInt = 5125
  GLFloat = 5126
  GLHalfFloat = 5131
}

///|
/// How a PropertyMixer combines values. Boolean values are selected, not blended.
#derive(Eq, Debug)
pub(all) enum PropertyMixerKind {
  BlendNumber
  BlendQuaternion
  SelectBoolean
}

///|
#derive(Eq, Debug)
pub(all) enum PowerPreference {
  DefaultPower
  HighPerformance
  LowPower
}
