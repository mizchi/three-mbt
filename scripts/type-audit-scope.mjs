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
  LDrawLoader: { ConditionalLineMaterial: ['LDrawLoader'], setConditionalLineMaterial: ['LDrawLoader'], materialLibrary: ['get_material', 'materials'] },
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
  SAOPass: { 'static OUTPUT': ['set_output'] },
  SSAOPass: { 'static OUTPUT': ['set_output'] },
  SSRPass: { 'static OUTPUT': ['set_output'] },
  SVGLoader: { 'static getStrokeStyle': ['StrokeStyle::StrokeStyle'], 'static createShapes': ['ShapePath::to_shapes'] },
  TextureLoader: { load: ['load'] },
  TransformControls: { minx: ['min_x', 'set_min_x'], getMode: ['mode'], setTranslationSnap: ['set_translation_snap'],
    setRotationSnap: ['set_rotation_snap'], setScaleSnap: ['set_scale_snap'], setSize: ['set_size'] },
  USDZExporter: { parse: ['export_usdz'] },
  TubePainter: { stroke: ['line_to'], updateGeometry: ['update'] },
  Vector2: { '[Symbol.iterator]': ['iter'] },
  Vector3: { '[Symbol.iterator]': ['iter'] },
  Vector4: { '[Symbol.iterator]': ['iter'] },
  VolumeSlice: { constructor: ['Volume::extract_slice'] },
  WebGLRenderer: { renderBufferDirect: ['render_buffer_direct'] },
};

export const exclusions = [
  { id: 'type-brand', reason: 'Runtime type brand. MoonBit types and the optional `as_*()` narrowing methods replace it.',
    matches: member => member.kind === 'property' && /^is[A-Z]/.test(member.key), members: { Font: 'type', ShapePath: 'type' } },
  { id: 'webgpu', reason: 'WebGLRenderer ignores it; only WebGPURenderer and node materials use it.', members: {
    BufferGeometry: 'indirect indirectOffset setIndirect getIndirect', Mesh: 'count', Sprite: 'count', LightShadow: 'biasNode',
    KTX2Loader: 'detectSupportAsync', WebGLRenderer: 'setNodesHandler' } },
  { id: 'no-operation', reason: 'Empty function at runtime.', members: { SVGRenderer: 'setPixelRatio' } },
  { id: 'no-effect', reason: 'WebGLRenderer ignores line caps and joins.', members: { LineBasicMaterial: 'linecap linejoin',
    ...Object.fromEntries(['Basic', 'Lambert', 'Phong', 'Standard', 'Toon'].map(name => [`Mesh${name}Material`, 'wireframeLinecap wireframeLinejoin'])) } },
  { id: 'xr', reason: 'WebXR is outside the binding scope.', members: { Raycaster: 'setFromXRController', WebGLRenderer: 'xr',
    InteractiveGroup: 'listenToXRControllerEvents disconnectXrControllerEvents' } },
  { id: 'deprecated', reason: 'Deprecated by three.js. Use `Timer` for `Clock`.', members: {
    Clock: 'constructor autoStart startTime oldTime elapsedTime running start stop getElapsedTime getDelta', DRACOLoader: 'setDecoderConfig',
    FirstPersonControls: 'handleResize' } },
  { id: 'abstract', reason: 'Base-class constructor. Construct a concrete type.', members: { Controls: 'constructor', Interpolant: 'constructor',
    Light: 'constructor', LightShadow: 'constructor', Loader: 'constructor', Material: 'constructor' } },
  { id: 'not-at-runtime', reason: 'Declared in the types but private or absent in the r185 runtime.', members: { Capsule: 'checkAABBAxis',
    MeshSurfaceSampler: 'binarySearch sampleFace', SelectionHelper: 'pointBottomRight pointTopLeft startPoint onSelectStart onSelectMove onSelectOver',
    SimplexNoise: 'dot dot3 dot4', Skeleton: 'frame', UnrealBloomPass: 'needsUpdate', LineSegments2: 'resolution', ReflectorForSSRPass: 'options renderTarget', SSAOPass: 'dipose',
    MarchingCubes: 'hasPositions hasNormals hasColors hasUvs begin end render generateGeometry generateBufferGeometry',
    OutlineEffect: 'domElement shadowMap clear getPixelRatio getSize setRenderTarget setPixelRatio setScissor setScissorTest setViewport',
    WebGL: 'static.getErrorMessage' } },
  { id: 'renderer-internal', reason: 'Internal state of the WebGL renderer.', members: { LightShadow: 'mapPass', WebGLCapabilities: 'constructor',
    WebGLInfo: 'constructor update', WebGLRenderer: 'renderLists state', WebGLUtils: 'constructor convert' } },
  { id: 'pass-internal', reason: 'Internal targets, materials and steps of a post-processing pass. The settings and outputs are bound.', members: {
    AfterimagePass: 'compFsMaterial copyFsMaterial',
    BloomPass: 'renderTargetX renderTargetY copyUniforms materialCopy convolutionUniforms materialConvolution fsQuad',
    CubeTexturePass: 'cubeShader cubeMesh cubeScene cubeCamera',
    ...Object.fromEntries(['DotScreenPass', 'FilmPass', 'HalftonePass', 'TexturePass'].map(name => [name, 'material fsQuad'])),
    GlitchPass: 'material fsQuad curF randX generateTrigger generateHeightmap',
    RenderPixelatedPass: 'resolution renderResolution pixelatedMaterial normalMaterial fsQuad beautyRenderTarget normalRenderTarget',
    RenderTransitionPass: 'fsQuad renderTargetA renderTargetB createMaterial',
    SAOPass: `originalClearColor oldClearColor oldClearAlpha saoRenderTarget blurIntermediateRenderTarget normalRenderTarget normalMaterial saoMaterial
      vBlurMaterial hBlurMaterial materialCopy fsQuad renderPass renderOverride`,
    SavePass: 'textureID material fsQuad', SSAARenderPass: 'copyUniforms copyMaterial fsQuad sampleRenderTarget',
    SSAOPass: `kernel noiseTexture normalRenderTarget ssaoRenderTarget blurRenderTarget ssaoMaterial normalMaterial blurMaterial depthRenderMaterial
      copyMaterial fsQuad originalClearColor generateSampleKernel generateRandomKernelRotations renderPass renderOverride`,
    SSRPass: `tempColor beautyRenderTarget prevRenderTarget normalRenderTarget metalnessRenderTarget ssrRenderTarget blurRenderTarget blurRenderTarget2
      ssrMaterial normalMaterial metalnessOnMaterial metalnessOffMaterial blurMaterial blurMaterial2 depthRenderMaterial copyMaterial fsQuad originalClearColor`,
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
    LUTImageLoader: 'getImageData horz2Vert', NRRDLoader: 'fieldFunctions parseChars',
    TDSLoader: `debug group materials meshes position debugMessage endChunk nextChunk readByte readChunk readColor readDWord readFaceArray readFile readFloat
      readInt readMap readMesh readMeshData readMaterialEntry readMaterialGroup readNamedObject readShort readString readWord resetPosition`,
    MaterialCreator: 'materialsInfo nameLookup setMaterials convert getTextureParams',
    ObjectLoader: 'parseGeometries parseMaterials parseAnimations parseImages parseImagesAsync parseTextures parseObject',
    SVGLoader: 'static.pointsToStrokeWithBuffers' } },
  { id: 'algorithm-internal', reason: 'Intermediate step or buffer of an algorithm whose result is bound.', members: {
    ConvexHull: `newFaces assigned unassigned vertices addAdjoiningFace addNewFaces addVertexToFace addVertexToHull cleanup compute computeExtremes
      computeHorizon computeInitialHull deleteFaceVertices nextVertexToAdd reindexFaces removeAllVerticesFromFace removeVertexFromFace resolveUnassignedPoints`,
    CSM: 'shaders createLights initCascades updateShadowBounds getBreaks injectInclude updateUniforms getExtendedBreaks',
    CSMHelper: 'frustumLines cascadeLines cascadePlanes shadowLines',
    MarchingCubes: 'size2 size3 halfsize delta yd zd normal_cache palette maxCount positionArray normalArray uvArray colorArray',
    ProgressiveLightMap: 'renderer lightMapContainers scene buffer1Active firstUpdate warned labelMesh blurringPlane uvMat uv_boxes',
    ShadowMesh: 'meshMatrix', VolumeSlice: 'canvasBuffer ctx ctxBuffer sliceAccess',
    CubeDepthTexture: 'images', Face: 'constructor outside mark edge static.create compute', KeyframeTrack: 'TimeBufferType ValueBufferType' } },
  { id: 'shader-source', reason: 'Shader object that the class instantiates. Its uniforms are bound on the instance.', members: {
    ReflectorForSSRPass: 'static.ReflectorShader', Sky: 'static.SkyShader' } },
  { id: 'raw-javascript', reason: 'Takes or returns raw JavaScript data that has no typed MoonBit form.', members: {
    AnimationUtils: 'static.convertArray static.isTypedArray static.flattenJSON', ThreeMFLoader: 'availableExtensions addExtension' } },
].map(({ members, ...rule }) => ({ ...rule, members: new Map(Object.entries(members).map(([name, keys]) => [name, words(keys)])) }));

// examples/jsm modules without a facade. A pattern ending in `/` covers a directory.
const modules = text => text.trim().split(/\s+/);
export const excludedModules = [
  { id: 'webgpu', reason: 'Runs on WebGPURenderer, node materials or TSL only.', patterns: modules(`
    tsl/ inspector/ transpiler/ generators/ lines/webgpu/ capabilities/WebGPU csm/CSMShadowNode gpgpu/BitonicSort helpers/LightProbeHelperGPU
    helpers/TextureHelperGPU lighting/ClusteredLighting lighting/DynamicLighting loaders/MaterialXLoader materials/LDrawConditionalLineNodeMaterial
    materials/WoodNodeMaterial misc/ProgressiveLightMapGPU modifiers/CurveModifierGPU objects/LensflareMesh objects/SkyMesh objects/Water2Mesh
    objects/WaterMesh utils/ShadowMapViewerGPU utils/WebGPUTextureUtils`) },
  { id: 'xr', reason: 'WebXR is outside the binding scope.', patterns: ['webxr/'] },
  { id: 'audio', reason: 'Audio is outside the binding scope.', patterns: ['helpers/PositionalAudioHelper'] },
  { id: 'third-party', reason: 'Another project\'s code, bundled for the examples. The add-ons that need it load it themselves.', patterns: ['libs/'] },
  { id: 'remote-code', reason: 'Imports its parser from a public CDN, which breaks bundling and offline use.', patterns: modules('loaders/TTFLoader loaders/LottieLoader') },
  { id: 'physics', reason: 'Needs a physics engine that has no binding: a global `Ammo`, or Jolt and Rapier from a CDN.', patterns: modules('physics/ helpers/RapierHelper') },
  { id: 'other-library', reason: 'Plugin for 3d-tiles-renderer, which has no binding.', patterns: ['misc/TileCreasedNormalsPlugin'] },
  { id: 'deprecated-alias', reason: 'Deprecated alias of a bound loader: `HDRLoader` or `USDLoader`.', patterns: modules('loaders/RGBELoader loaders/USDZLoader') },
  { id: 'internal-module', reason: 'Implementation detail of bound add-ons.', patterns: modules(`
    csm/CSMShader lights/RectAreaLightTexturesLib loaders/collada/ loaders/lwo/ loaders/usd/ renderers/Projector utils/WorkerPool`) },
  { id: 'index', reason: 'Re-exports the other modules.', patterns: ['Addons'] },
  { id: 'demo', reason: 'Code of an official example rather than a reusable module.', patterns: ['offscreen/'] },
  { id: 'no-decoder', reason: 'three.js r185 has no material that decodes the packed attributes.', patterns: ['utils/GeometryCompressionUtils'] },
  { id: 'broken-shader', reason: 'Its GLSL uses words that WebGL 2 reserves (`sample`, `texture`), so it does not compile in r185.', patterns: modules('shaders/FreiChenShader shaders/TriangleBlurShader') },
  { id: 'covered-elsewhere', reason: '`OutputPass` configures this raw shader for the renderer.', patterns: ['shaders/OutputShader'] },
];

// Exports of a bound module that stay out, as `module#export`.
export const excludedExports = [
  { id: 'internal-export', reason: 'Implementation detail of the bound class or pass in the same module.', patterns: modules(`
    controls/TransformControls#TransformControlsGizmo controls/TransformControls#TransformControlsPlane loaders/DRACOLoader#DRACO_GLTF_CONFIG geometries/DecalGeometry#DecalVertex
    math/ConvexHull#HalfEdge math/ConvexHull#VertexNode math/ConvexHull#VertexList math/Lut#ColorMapKeywords objects/MarchingCubes#edgeTable
    objects/MarchingCubes#triTable shaders/GTAOShader#generateMagicSquareNoise shaders/PoissonDenoiseShader#generatePdSamplePointInitializer`) },
  { id: 'deprecated-export', reason: 'Deprecated by three.js. Use `VOXChunk::build_mesh` and `VOXChunk::build_data3d_texture`.',
    patterns: modules('loaders/VOXLoader#VOXMesh loaders/VOXLoader#VOXData3DTexture') },
  { id: 'webgpu-export', reason: 'Only WebGPURenderer can output extended sRGB.',
    patterns: modules('math/ColorSpaces#ExtendedSRGBColorSpace math/ColorSpaces#ExtendedSRGBColorSpaceImpl') },
];

// Exports that a facade serves without importing them, as `module#export` → public names.
export const servedExports = {
  ...Object.fromEntries(['NO', 'ZIPS', 'ZIP'].map(name => [`exporters/EXRExporter#${name}_COMPRESSION`, ['EXRExportOptions::set_compression']])),
  'loaders/FontLoader#Font': ['FontLoader::load', 'FontLoader::parse_json'],
  'math/ConvexHull#Face': ['HullFace::normal', 'HullFace::vertices'],
};
