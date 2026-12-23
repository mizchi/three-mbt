///|
#derive(Eq, Debug)
pub(all) enum ArcballOperation {
  ArcballPan
  ArcballRotate
  ArcballZoom
  ArcballFov
}

///|
#derive(Eq, Debug)
pub(all) enum ArcballInput {
  LeftButton
  MiddleButton
  RightButton
  MouseWheel
}

///|
#derive(Eq, Debug)
pub(all) enum ArcballModifier {
  NoModifier
  CtrlKey
  ShiftKey
}

///|
/// How cascaded shadow maps divide the camera frustum.
#derive(Eq, Debug)
pub(all) enum CascadeSplit {
  UniformSplit
  LogarithmicSplit
  PracticalSplit
}

///|
#derive(Eq, Debug)
pub(all) enum VolumeDataType {
  VolumeUint8
  VolumeInt8
  VolumeInt16
  VolumeUint16
  VolumeInt32
  VolumeUint32
  VolumeFloat32
  VolumeFloat64
}

///|
#derive(Eq, Debug)
pub(all) enum VolumeAxis {
  VolumeX
  VolumeY
  VolumeZ
}

///|
#derive(Eq, Debug)
pub(all) enum HalftoneShape {
  DotShape = 1
  EllipseShape = 2
  LineShape = 3
  SquareShape = 4
  DiamondShape = 5
}

///|
#derive(Eq, Debug)
pub(all) enum HalftoneBlending {
  HalftoneLinear = 1
  HalftoneMultiply = 2
  HalftoneAdd = 3
  HalftoneLighter = 4
  HalftoneDarker = 5
}

///|
#derive(Eq, Debug)
pub(all) enum SAOOutput {
  Default = 0
  SAO = 1
  Normal = 2
}

///|
#derive(Eq, Debug)
pub(all) enum SSAOOutput {
  Default = 0
  SSAO = 1
  Blur = 2
  Depth = 3
  Normal = 4
}

///|
#derive(Eq, Debug)
pub(all) enum SSROutput {
  Default = 0
  SSR = 1
  Beauty = 3
  Depth = 4
  Normal = 5
  Metalness = 7
}

///|
/// Character density of AsciiEffect.
#derive(Eq, Debug)
pub(all) enum AsciiQuality {
  LowQuality
  MediumQuality
  HighQuality
}

///|
/// Events that InteractiveGroup dispatches to its children.
#derive(Eq, Debug)
pub(all) enum InteractiveEvent {
  HoverOn
  PointerDown
  PointerUp
  PointerMove
  MouseDown
  MouseUp
  MouseMove
  Click
}

///|
/// Color spaces that three.js ships as add-on definitions.
#derive(Eq, Debug)
pub(all) enum WideColorSpace {
  DisplayP3
  LinearDisplayP3
  LinearRec2020
}

///|
#derive(Eq, Debug)
pub(all) enum EXRCompression {
  NoCompression = 0
  /// One deflated scan line per block.
  ZipsCompression = 2
  /// Sixteen deflated scan lines per block.
  ZipCompression = 3
}

///|
#derive(Eq, Debug)
pub(all) enum LUTDataType {
  UnsignedByte = 1009
  Float = 1015
}

///|
/// Creates a detached HTML element, for example `div`.
pub extern "js" fn HtmlElement::create(tag : String) -> HtmlElement =
  #| tag => document.createElement(tag)

///|
/// Creates a detached SVG element, for example `circle`.
pub extern "js" fn HtmlElement::svg(tag : String) -> HtmlElement =
  #| tag => document.createElementNS('http://www.w3.org/2000/svg', tag)
