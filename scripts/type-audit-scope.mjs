// Members that another typed entry point serves, and members kept out of the
// facade with the reason. type-audit.mjs rejects entries that no longer apply.
const words = text => text.trim().split(/\s+/).map(name => name.replace(/^static\./, 'static '));

// Same-named declarations of other renderers and tools; three-mbt binds the WebGL ones.
export const foreignFiles = [
  'examples/jsm/lines/webgpu/', 'examples/jsm/modifiers/CurveModifierGPU.d.ts', 'examples/jsm/transpiler/',
  'src/renderers/common/', 'src/renderers/webgl-fallback/',
];

// upstream class → member → MoonBit functions (qualified when they belong to another type).
export const served = {
  AnimationAction: { constructor: ['AnimationMixer::clip_action'] },
  AnimationClip: { 'static toJSON': ['to_json'] },
  BufferAttribute: { onUploadCallback: ['PackedBufferAttribute::on_upload'] },
  BufferGeometry: { index: ['get_index', 'set_indices'] },
  Color: { '[Symbol.iterator]': ['iter'] },
  CompressedTextureLoader: { constructor: ['CompressedTextureLoader'] },
  CubeTextureLoader: { load: ['load'] },
  DataTextureLoader: { constructor: ['DataTextureLoader'], parse: ['DataTextureLoader', 'create_data_texture'] },
  Euler: { 'static DEFAULT_ORDER': ['default_order'], '[Symbol.iterator]': ['to_array', 'order'] },
  EventDispatcher: { dispatchEvent: ['dispatch'] },
  EXRLoader: { parse: ['parse'] },
  FileLoader: { load: ['load_bytes', 'load_text'] },
  Font: { constructor: ['FontLoader::load', 'FontLoader::parse_json'] },
  FontLoader: { load: ['load'] },
  GLTFExporter: { parse: ['export_glb', 'export_gltf'] },
  GLTFParser: { loadBufferView: ['get_buffer_view'] },
  GTAOPass: { 'static OUTPUT': ['set_output'], depthTexture: ['set_gbuffer'], normalTexture: ['set_gbuffer'],
    ...Object.fromEntries(['pdRings', 'pdRadiusExponent', 'pdSamples'].map(key => [key, ['update_denoise']])) },
  HDRLoader: { parse: ['parse'] },
  InterleavedBuffer: { onUploadCallback: ['on_upload'] },
  InterleavedBufferAttribute: { array: ['data', 'get_component', 'set_component'] },
  KeyframeTrack: { constructor: ['NumberKeyframeTrack::NumberKeyframeTrack', 'VectorKeyframeTrack::VectorKeyframeTrack', 'QuaternionKeyframeTrack::QuaternionKeyframeTrack'] },
  Loader: { load: ['FileLoader::load_bytes', 'TextureLoader::load', 'ObjectLoader::load'], loadAsync: ['FileLoader::load_bytes', 'TextureLoader::load', 'ObjectLoader::load'] },
  LoadingManager: { abortController: ['abort'], removeHandler: ['LoadingHandler::remove'] },
  MaterialCreator: { constructor: ['MTLLoader::load', 'MTLLoader::parse'], options: ['MTLMaterialCreator::side', 'MTLMaterialCreator::wrap'],
    materials: ['MTLMaterialCreator::create', 'MTLMaterialCreator::materials'], loadTexture: ['TextureLoader::load'] },
  MaterialLoader: { 'static createMaterialFromType': ['create_material_from_type'] },
  MeshSurfaceSampler: { positionAttribute: ['geometry'] },
  MTLLoader: { materialOptions: ['set_material_options'] },
  ObjectLoader: { load: ['load'] },
  OBJLoader: { materials: ['set_materials'] },
  PLYLoader: { propertyNameMapping: ['set_property_name_mapping'], customPropertyMapping: ['set_custom_property_name_mapping'] },
  PropertyBinding: { 'static create': ['PropertyBinding'] },
  Quaternion: { '[Symbol.iterator]': ['iter'] },
  RenderTarget3D: { constructor: ['WebGL3DRenderTarget::WebGL3DRenderTarget'] },
  SVGLoader: { 'static getStrokeStyle': ['StrokeStyle::StrokeStyle'], 'static createShapes': ['ShapePath::to_shapes'] },
  TextureLoader: { load: ['load'] },
  TransformControls: { minx: ['min_x', 'set_min_x'], getMode: ['mode'], setTranslationSnap: ['set_translation_snap'],
    setRotationSnap: ['set_rotation_snap'], setScaleSnap: ['set_scale_snap'], setSize: ['set_size'] },
  USDZExporter: { parse: ['export_usdz'] },
  Vector2: { '[Symbol.iterator]': ['iter'] },
  Vector3: { '[Symbol.iterator]': ['iter'] },
  Vector4: { '[Symbol.iterator]': ['iter'] },
  WebGLRenderer: { renderBufferDirect: ['render_buffer_direct'] },
};

export const exclusions = [
  { id: 'type-brand', reason: 'Runtime type brand. MoonBit types and the optional `as_*()` narrowing methods replace it.',
    matches: member => member.kind === 'property' && /^is[A-Z]/.test(member.key), members: { Font: 'type', ShapePath: 'type' } },
  { id: 'webgpu', reason: 'WebGLRenderer ignores it; only WebGPURenderer and node materials use it.', members: {
    BufferGeometry: 'indirect indirectOffset setIndirect getIndirect', Mesh: 'count', Sprite: 'count', LightShadow: 'biasNode',
    KTX2Loader: 'detectSupportAsync', WebGLRenderer: 'setNodesHandler' } },
  { id: 'no-effect', reason: 'WebGLRenderer ignores line caps and joins.', members: { LineBasicMaterial: 'linecap linejoin',
    ...Object.fromEntries(['Basic', 'Lambert', 'Phong', 'Standard', 'Toon'].map(name => [`Mesh${name}Material`, 'wireframeLinecap wireframeLinejoin'])) } },
  { id: 'xr', reason: 'WebXR is outside the binding scope.', members: { Raycaster: 'setFromXRController', WebGLRenderer: 'xr' } },
  { id: 'deprecated', reason: 'Deprecated by three.js. Use `Timer` for `Clock`.', members: {
    Clock: 'constructor autoStart startTime oldTime elapsedTime running start stop getElapsedTime getDelta', DRACOLoader: 'setDecoderConfig' } },
  { id: 'abstract', reason: 'Base-class constructor. Construct a concrete type.', members: { Controls: 'constructor', Interpolant: 'constructor',
    Light: 'constructor', LightShadow: 'constructor', Loader: 'constructor', Material: 'constructor' } },
  { id: 'not-at-runtime', reason: 'Declared in the types but private or absent in the r185 runtime.', members: { Capsule: 'checkAABBAxis',
    MeshSurfaceSampler: 'binarySearch sampleFace', SelectionHelper: 'pointBottomRight pointTopLeft startPoint onSelectStart onSelectMove onSelectOver',
    SimplexNoise: 'dot dot3 dot4', UnrealBloomPass: 'needsUpdate' } },
  { id: 'renderer-internal', reason: 'Internal state of the WebGL renderer.', members: { LightShadow: 'mapPass', WebGLCapabilities: 'constructor',
    WebGLInfo: 'constructor update', WebGLRenderer: 'renderLists state', WebGLUtils: 'constructor convert' } },
  { id: 'pass-internal', reason: 'Internal targets, materials and steps of a post-processing pass. The settings and outputs are bound.', members: {
    BokehPass: 'renderTargetColor renderTargetDepth materialDepth materialBokeh fsQuad oldClearColor',
    GTAOPass: `gtaoNoiseTexture pdNoiseTexture gtaoRenderTarget pdRenderTarget gtaoMaterial normalMaterial pdMaterial depthRenderMaterial copyMaterial
      blendMaterial fsQuad originalClearColor renderPass renderOverride overrideVisibility restoreVisibility generateNoise`,
    OutlinePass: `maskBufferMaterial renderTargetMaskBuffer depthMaterial prepareMaskMaterial renderTargetDepthBuffer renderTargetMaskDownSampleBuffer
      renderTargetBlurBuffer1 renderTargetBlurBuffer2 edgeDetectionMaterial renderTargetEdgeBuffer1 renderTargetEdgeBuffer2 separableBlurMaterial1
      separableBlurMaterial2 overlayMaterial copyUniforms materialCopy oldClearColor oldClearAlpha fsQuad tempPulseColor1 tempPulseColor2 textureMatrix
      updateSelectionCache changeVisibilityOfSelectedObjects changeVisibilityOfNonSelectedObjects updateTextureMatrix getPrepareMaskMaterial
      getEdgeDetectionMaterial getSeparableBlurMaterial getOverlayMaterial`,
    OutputPass: 'uniforms material', ShaderPass: 'fsQuad',
    SMAAPass: `edgesRT weightsRT areaTexture searchTexture uniformsEdges materialEdges uniformsWeights materialWeights uniformsBlend materialBlend fsQuad
      getAreaTexture getSearchTexture`,
    UnrealBloomPass: `renderTargetsHorizontal renderTargetsVertical nMips renderTargetBright highPassUniforms materialHighPassFilter
      separableBlurMaterials compositeMaterial copyUniforms blendMaterial` } },
  { id: 'loader-internal', reason: 'Intermediate stage or state of a loader, parser or exporter. The complete operation is bound.', members: {
    GLTFParser: `options fileLoader textureLoader plugins extensions setExtensions setPlugins parse loadBuffer loadImageSource assignTexture getMaterialType
      createNodeMesh loadGeometries loadSkin`,
    GLTFWriter: 'constructor textureUtils setPlugins setTextureUtils writeAsync', InterleavedBuffer: 'toJSON',
    KTX2Loader: 'transcoderBinary transcoderPending workerPool workerSourceURL workerConfig',
    MaterialCreator: 'materialsInfo nameLookup setMaterials convert getTextureParams',
    ObjectLoader: 'parseGeometries parseMaterials parseAnimations parseImages parseImagesAsync parseTextures parseObject',
    SVGLoader: 'static.pointsToStrokeWithBuffers' } },
  { id: 'algorithm-internal', reason: 'Intermediate step or buffer of an algorithm whose result is bound.', members: {
    ConvexHull: `newFaces assigned unassigned vertices addAdjoiningFace addNewFaces addVertexToFace addVertexToHull cleanup compute computeExtremes
      computeHorizon computeInitialHull deleteFaceVertices nextVertexToAdd reindexFaces removeAllVerticesFromFace removeVertexFromFace resolveUnassignedPoints`,
    CubeDepthTexture: 'images', Face: 'constructor outside mark edge static.create compute', KeyframeTrack: 'TimeBufferType ValueBufferType' } },
  { id: 'raw-javascript', reason: 'Takes or returns raw JavaScript data that has no typed MoonBit form.', members: {
    AnimationUtils: 'static.convertArray static.isTypedArray static.flattenJSON', ThreeMFLoader: 'availableExtensions addExtension' } },
].map(({ members, ...rule }) => ({ ...rule, members: new Map(Object.entries(members).map(([name, keys]) => [name, words(keys)])) }));
