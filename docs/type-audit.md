# Type definition audit

three.js 0.185.1; @types/three 0.185.4.

Runtime-exported WebGL core classes, existing core facades and every examples/jsm module that a companion module imports; the remaining modules are listed with the reason. Excludes audio/XR, private/protected members and names with an underscore prefix or suffix. Includes merged local property interfaces. Same-named WebGPU, node-material and transpiler declarations are outside. Inherited methods are counted on their declaring class; inherited constructors are reported on concrete subclasses with their original source location.

Mapped means at least one typed facade/overload exists, not full signature compatibility or both getter and setter coverage; a qualified binding name means another type or an equivalent function serves the member. Inherited means a subclass redeclares a member that a base facade binds and an as_*() conversion reaches. Excluded means deliberately unbound, for the stated reason. Partial means an indirect reference was detected. Unavailable means a math method declared in the types is absent from the pinned runtime. Namespace counts are separate. Other functions, constants, interfaces and structural option objects are inventoried in otherExports, outside class-member counts.

Classes with bindings: 419/421. Member names: 3349 mapped, 90 inherited, 28 partial, 0 missing, 524 excluded, 7 unavailable.

Run `just audit-api` to regenerate; `just check` rejects stale reports. Signatures, source locations, excluded classes and other exported contracts: [type-audit.json](type-audit.json).

## Known type/runtime differences

- `NURBSUtils.calcBSplineDerivatives / calcNURBSDerivatives`: types declare derivative arrays; runtime: r185 appends an extra entry and sets homogeneous zero-derivative weights to 1. MoonBit: returns orders 0..n and corrects higher homogeneous derivatives to zero before rational conversion.
- `NURBSUtils.calcSurfacePoint / calcVolumePoint`: types declare Vector3 return; runtime: void; writes to target. MoonBit: validated facade returns the supplied Vector3 target.
- `FBXLoader.parse`: types declare ArrayBuffer | string; runtime: ArrayBuffer. MoonBit: parse_ascii encodes text as UTF-8 before parsing.
- `SkeletonUtils.retargetClip target`: types declare Object3D | Skeleton; runtime: requires target.skeleton. MoonBit: SkinnedMesh target; source can be SkinnedMesh or Skeleton.
- `RetargetOptions`: types declare preserveHipPosition; runtime: preserveBonePositions. MoonBit: preserve_bone_positions controls the actual runtime flag.
- `SceneUtils.createMeshesFromMultiMaterialMesh`: types declare Group; runtime: returns the input Mesh for a single material; mutates geometry while merging groups. MoonBit: always returns a new Group and preserves input geometry.
- `SceneUtils.detach / attach`: types declare exported functions; runtime: removed; Object3D.attach and removeFromParent replace them. MoonBit: not exposed; use Object3D::attach / remove_from_parent.
- `Ray.distanceToPlane`: types declare number; runtime: number | null. MoonBit: Double?.
- `KeyframeTrack.values`: types declare Float32Array; runtime: String and Boolean tracks also inherit KeyframeTrack. MoonBit: number_values returns an Option; concrete string/boolean tracks expose typed values.
- `BufferGeometryUtils.interleaveAttributes`: types declare InterleavedBufferAttribute; runtime: InterleavedBufferAttribute[] | null. MoonBit: FixedArray[InterleavedBufferAttribute]?.
- `BufferGeometryUtils.deinterleaveAttribute`: types declare (BufferGeometry) => void; runtime: (InterleavedBufferAttribute) => BufferAttribute. MoonBit: (InterleavedBufferAttribute) -> PackedBufferAttribute.
- `BufferGeometryUtils.mergeAttributes / mergeGeometries`: types declare non-null result; runtime: null for incompatible inputs. MoonBit: optional result; empty input also returns None.
- `SVGResult.xml`: types declare XMLDocument; runtime: SVG root element. MoonBit: xml_string serializes the element; DOM internals are not exposed.
- `SelectionHelper pointer handlers and points`: types declare public methods and properties; runtime: underscore-prefixed private members. MoonBit: uses native event listeners; only public state and dispose are bound.
- `TransformControls.minx`: types declare minx; runtime: minX. MoonBit: min_x / set_min_x.
- `Flow.curveArray`: types declare number[]; runtime: Curve[] with empty slots before updateCurve. MoonBit: curve(index) returns Curve3?.
- `MeshSurfaceSampler.sampleFace / binarySearch`: types declare public methods; runtime: underscore-prefixed private methods. MoonBit: public sample / sample_full only.
- `MeshSurfaceSampler.setRandomGenerator`: types declare absent; runtime: public callback setter. MoonBit: set_random_generator(() -> Double).
- `Octree.getRayTriangles`: types declare Triangle[]; runtime: void; appends to the supplied array. MoonBit: ray_triangles returns the filled array.
- `BatchedMesh.getGeometryRangeAt / getBoundingBoxAt / getBoundingSphereAt`: types declare nullable results for invalid geometry IDs; runtime: range lookup throws on invalid/deleted IDs; bounds can retain deleted geometry. MoonBit: validate through range lookup and return None for invalid/deleted IDs.
- `CubeTexturePass.envMap`: types declare CubeTexture property; runtime: named `tCube`. MoonBit: texture / set_texture use tCube.
- `SSAOPass.dipose`: types declare dipose(); runtime: dispose(). MoonBit: dispose through Pass.
- `LineSegments2.resolution`: types declare Vector2 property; runtime: absent; the renderer sets LineMaterial.resolution before each draw. MoonBit: not exposed.
- `OutlineEffect renderer members`: types declare domElement, shadowMap, size, viewport and scissor methods; runtime: enabled, render, renderOutline and setSize; render reads an autoClear that is never set. MoonBit: the runtime members, with autoClear set to true; use the renderer for the rest.
- `TubePainter.stroke / updateGeometry`: types declare stroke and updateGeometry methods; runtime: moveTo, lineTo, setSize, setColor and update. MoonBit: move_to, line_to, set_size, set_color and update.
- `MarchingCubes.begin / end / render / generateGeometry`: types declare public methods; runtime: removed; update() fills the geometry. MoonBit: update.
- `Volume.map`: types declare (functionToMap: () => void, context); runtime: the callback receives value, index and data and returns the new value. MoonBit: map((Double, Int) -> Double).
- `VolumeSlice after Volume.extractSlice`: types declare usable slice; runtime: r185 clears iLength, jLength and sliceAccess, so repaint() throws until the geometry is updated. MoonBit: extract_slice repairs the slice.
- `MD2Loader.parse`: types declare BufferGeometry; runtime: undefined for a damaged file. MoonBit: raises LoadError.

## Excluded members

| Reason | Members |
| --- | ---: |
| Runtime type brand. MoonBit types and the optional `as_*()` narrowing methods replace it. | 118 |
| WebGLRenderer ignores it; only WebGPURenderer and node materials use it. | 9 |
| Empty function at runtime. | 1 |
| WebGLRenderer ignores line caps and joins. | 12 |
| WebXR is outside the binding scope. | 4 |
| Deprecated by three.js. Use `Timer` for `Clock`. | 12 |
| Base-class constructor. Construct a concrete type. | 6 |
| Declared in the types but private or absent in the r185 runtime. | 38 |
| Internal state of the WebGL renderer. | 8 |
| Internal targets, materials and steps of a post-processing pass. The settings and outputs are bound. | 172 |
| Intermediate stage or state of a loader, parser or exporter. The complete operation is bound. | 69 |
| Intermediate step or buffer of an algorithm whose result is bound. | 68 |
| Shader object that the class instantiates. Its uniforms are bound on the instance. | 2 |
| Takes or returns raw JavaScript data that has no typed MoonBit form. | 5 |

## Add-on modules

246 of 425 `examples/jsm` modules have bindings, 179 are excluded and 0 are missing. Exports of bound modules without a binding or a reason: 0.

| Reason | Modules or exports |
| --- | --- |
| Runs on WebGPURenderer, node materials or TSL only. | `capabilities/WebGPU`, `csm/CSMShadowNode`, `generators/CityGenerator`, `generators/ForestGenerator`, `generators/TerrainGenerator`, `generators/TreeGenerator`, `generators/city/SidewalkGenerator`, `generators/city/SkyscraperGenerator`, `gpgpu/BitonicSort`, `helpers/LightProbeHelperGPU`, `helpers/TextureHelperGPU`, `inspector/` (20), `lighting/ClusteredLighting`, `lighting/DynamicLighting`, `lines/webgpu/Line2`, `lines/webgpu/LineSegments2`, `lines/webgpu/Wireframe`, `loaders/MaterialXLoader`, `materials/LDrawConditionalLineNodeMaterial`, `materials/WoodNodeMaterial`, `misc/ProgressiveLightMapGPU`, `modifiers/CurveModifierGPU`, `objects/LensflareMesh`, `objects/SkyMesh`, `objects/Water2Mesh`, `objects/WaterMesh`, `transpiler/AST`, `transpiler/GLSLDecoder`, `transpiler/Linker`, `transpiler/ShaderToyDecoder`, `transpiler/TSLEncoder`, `transpiler/Transpiler`, `transpiler/TranspilerUtils`, `transpiler/WGSLEncoder`, `tsl/` (61), `utils/ShadowMapViewerGPU`, `utils/WebGPUTextureUtils` |
| WebXR is outside the binding scope. | `webxr/` (13) |
| Audio is outside the binding scope. | `helpers/PositionalAudioHelper` |
| Another project's code, bundled for the examples. The add-ons that need it load it themselves. | `libs/` (20) |
| Imports its parser from a public CDN, which breaks bundling and offline use. | `loaders/LottieLoader`, `loaders/TTFLoader` |
| Needs a physics engine that has no binding: a global `Ammo`, or Jolt and Rapier from a CDN. | `helpers/RapierHelper`, `physics/AmmoPhysics`, `physics/JoltPhysics`, `physics/RapierPhysics` |
| Plugin for 3d-tiles-renderer, which has no binding. | `misc/TileCreasedNormalsPlugin` |
| Deprecated alias of a bound loader: `HDRLoader` or `USDLoader`. | `loaders/RGBELoader`, `loaders/USDZLoader` |
| Implementation detail of bound add-ons. | `csm/CSMShader`, `lights/RectAreaLightTexturesLib`, `loaders/collada/ColladaComposer`, `loaders/collada/ColladaParser`, `loaders/lwo/IFFParser`, `loaders/lwo/LWO2Parser`, `loaders/lwo/LWO3Parser`, `loaders/usd/USDAParser`, `loaders/usd/USDCParser`, `loaders/usd/USDComposer`, `renderers/Projector`, `utils/WorkerPool` |
| Re-exports the other modules. | `Addons` |
| Code of an official example rather than a reusable module. | `offscreen/jank`, `offscreen/offscreen`, `offscreen/scene` |
| three.js r185 has no material that decodes the packed attributes. | `utils/GeometryCompressionUtils` |
| Its GLSL uses words that WebGL 2 reserves (`sample`, `texture`), so it does not compile in r185. | `shaders/FreiChenShader`, `shaders/TriangleBlurShader` |
| `OutputPass` configures this raw shader for the renderer. | `shaders/OutputShader` |
| Implementation detail of the bound class or pass in the same module. | `controls/TransformControls#TransformControlsGizmo`, `controls/TransformControls#TransformControlsPlane`, `geometries/DecalGeometry#DecalVertex`, `loaders/DRACOLoader#DRACO_GLTF_CONFIG`, `math/ConvexHull#HalfEdge`, `math/ConvexHull#VertexNode`, `math/ConvexHull#VertexList`, `math/Lut#ColorMapKeywords`, `objects/MarchingCubes#edgeTable`, `objects/MarchingCubes#triTable`, `shaders/GTAOShader#generateMagicSquareNoise`, `shaders/PoissonDenoiseShader#generatePdSamplePointInitializer` |
| Deprecated by three.js. Use `VOXChunk::build_mesh` and `VOXChunk::build_data3d_texture`. | `loaders/VOXLoader#VOXMesh`, `loaders/VOXLoader#VOXData3DTexture` |
| Only WebGPURenderer can output extended sRGB. | `math/ColorSpaces#ExtendedSRGBColorSpace`, `math/ColorSpaces#ExtendedSRGBColorSpaceImpl` |

## Class coverage

| Class | Mapped | Inherited | Partial | Missing | Excluded | Unavailable |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| AfterimagePass | 3 | 0 | 0 | 0 | 2 | 0 |
| AmbientLight | 1 | 0 | 0 | 0 | 1 | 0 |
| AMFLoader | 2 | 0 | 0 | 0 | 0 | 0 |
| AnaglyphEffect | 8 | 0 | 0 | 0 | 0 | 0 |
| AnimationAction | 36 | 0 | 0 | 0 | 0 | 0 |
| AnimationClip | 18 | 0 | 0 | 0 | 0 | 0 |
| AnimationLoader | 2 | 0 | 0 | 0 | 0 | 0 |
| AnimationMixer | 13 | 0 | 0 | 0 | 0 | 0 |
| AnimationObjectGroup | 5 | 0 | 0 | 0 | 1 | 0 |
| AnimationPathHelper | 10 | 0 | 0 | 0 | 1 | 0 |
| AnimationUtils | 4 | 0 | 0 | 0 | 3 | 0 |
| ArcballControls | 32 | 0 | 0 | 0 | 0 | 0 |
| ArcCurve | 2 | 0 | 0 | 0 | 1 | 0 |
| ArrayCamera | 4 | 0 | 0 | 0 | 0 | 0 |
| ArrowHelper | 7 | 1 | 0 | 0 | 0 | 0 |
| AsciiEffect | 4 | 0 | 0 | 0 | 0 | 0 |
| AxesHelper | 3 | 0 | 0 | 0 | 0 | 0 |
| BatchedMesh | 33 | 0 | 0 | 0 | 1 | 0 |
| BezierInterpolant | 1 | 0 | 0 | 0 | 0 | 0 |
| BloomPass | 1 | 0 | 0 | 0 | 7 | 0 |
| BokehPass | 4 | 0 | 0 | 0 | 6 | 0 |
| Bone | 2 | 0 | 0 | 0 | 1 | 0 |
| BooleanKeyframeTrack | 1 | 0 | 0 | 0 | 0 | 0 |
| Box2 | 25 | 0 | 0 | 0 | 0 | 2 |
| Box3 | 36 | 0 | 0 | 0 | 1 | 0 |
| Box3Helper | 3 | 0 | 0 | 0 | 0 | 0 |
| BoxGeometry | 4 | 0 | 0 | 0 | 0 | 0 |
| BoxHelper | 5 | 1 | 0 | 0 | 0 | 0 |
| BoxLineGeometry | 1 | 0 | 0 | 0 | 0 | 0 |
| BufferAttribute | 41 | 0 | 1 | 0 | 0 | 0 |
| BufferGeometry | 40 | 0 | 3 | 0 | 5 | 0 |
| BufferGeometryLoader | 2 | 0 | 0 | 0 | 0 | 0 |
| BVHLoader | 4 | 0 | 0 | 0 | 0 | 0 |
| Camera | 9 | 0 | 0 | 0 | 1 | 0 |
| CameraHelper | 6 | 0 | 0 | 0 | 0 | 0 |
| CanvasTexture | 1 | 0 | 0 | 0 | 1 | 0 |
| Capsule | 10 | 0 | 0 | 0 | 1 | 0 |
| CapsuleGeometry | 4 | 0 | 0 | 0 | 0 | 0 |
| CatmullRomCurve3 | 6 | 0 | 0 | 0 | 1 | 0 |
| CCDIKHelper | 9 | 0 | 0 | 0 | 0 | 0 |
| CCDIKSolver | 6 | 0 | 0 | 0 | 0 | 0 |
| CinquefoilKnot | 2 | 0 | 0 | 0 | 0 | 0 |
| CircleGeometry | 4 | 0 | 0 | 0 | 0 | 0 |
| ClearMaskPass | 1 | 0 | 0 | 0 | 0 | 0 |
| ClearPass | 3 | 0 | 0 | 0 | 0 | 0 |
| Clock | 0 | 0 | 0 | 0 | 10 | 0 |
| ColladaLoader | 2 | 0 | 0 | 0 | 0 | 0 |
| Color | 41 | 0 | 0 | 0 | 1 | 0 |
| ColorEnvironment | 2 | 0 | 0 | 0 | 0 | 0 |
| ColorKeyframeTrack | 1 | 0 | 0 | 0 | 0 | 0 |
| CompressedArrayTexture | 5 | 0 | 0 | 0 | 1 | 0 |
| CompressedCubeTexture | 1 | 0 | 0 | 0 | 2 | 0 |
| CompressedTexture | 3 | 2 | 0 | 0 | 1 | 0 |
| CompressedTextureLoader | 2 | 0 | 0 | 0 | 0 | 0 |
| ConeGeometry | 4 | 0 | 0 | 0 | 0 | 0 |
| Controls | 7 | 0 | 0 | 0 | 1 | 0 |
| ConvexGeometry | 1 | 0 | 0 | 0 | 0 | 0 |
| ConvexHull | 9 | 0 | 0 | 0 | 19 | 0 |
| ConvexObjectBreaker | 4 | 0 | 0 | 0 | 0 | 0 |
| CSM | 24 | 0 | 0 | 0 | 8 | 0 |
| CSMFrustum | 7 | 0 | 0 | 0 | 0 | 0 |
| CSMHelper | 8 | 0 | 0 | 0 | 4 | 0 |
| CSS2DObject | 3 | 2 | 0 | 0 | 0 | 0 |
| CSS2DRenderer | 6 | 0 | 0 | 0 | 0 | 0 |
| CSS3DObject | 2 | 2 | 0 | 0 | 0 | 0 |
| CSS3DRenderer | 5 | 0 | 0 | 0 | 0 | 0 |
| CSS3DSprite | 1 | 0 | 0 | 0 | 0 | 0 |
| CubeCamera | 6 | 0 | 0 | 0 | 0 | 0 |
| CubeDepthTexture | 1 | 0 | 0 | 0 | 3 | 0 |
| CubeTexture | 2 | 2 | 0 | 0 | 1 | 0 |
| CubeTextureLoader | 2 | 0 | 0 | 0 | 0 | 0 |
| CubeTexturePass | 4 | 0 | 0 | 0 | 4 | 0 |
| CubicBezierCurve | 6 | 0 | 0 | 0 | 1 | 0 |
| CubicBezierCurve3 | 6 | 0 | 0 | 0 | 1 | 0 |
| CubicInterpolant | 1 | 0 | 0 | 0 | 0 | 0 |
| Curve | 17 | 0 | 0 | 0 | 0 | 0 |
| CurvePath | 12 | 0 | 0 | 0 | 0 | 0 |
| CylinderGeometry | 4 | 0 | 0 | 0 | 0 | 0 |
| Cylindrical | 9 | 0 | 0 | 0 | 0 | 0 |
| Data3DTexture | 2 | 5 | 0 | 0 | 1 | 0 |
| DataArrayTexture | 5 | 5 | 0 | 0 | 1 | 0 |
| DataTexture | 1 | 5 | 0 | 0 | 1 | 0 |
| DataTextureLoader | 4 | 0 | 0 | 0 | 0 | 0 |
| DataUtils | 2 | 0 | 0 | 0 | 0 | 0 |
| DDSLoader | 2 | 0 | 0 | 0 | 0 | 0 |
| DebugEnvironment | 1 | 0 | 0 | 0 | 0 | 0 |
| DecalGeometry | 1 | 0 | 0 | 0 | 0 | 0 |
| DecoratedTorusKnot4a | 2 | 0 | 0 | 0 | 0 | 0 |
| DecoratedTorusKnot4b | 2 | 0 | 0 | 0 | 0 | 0 |
| DecoratedTorusKnot5a | 2 | 0 | 0 | 0 | 0 | 0 |
| DecoratedTorusKnot5c | 2 | 0 | 0 | 0 | 0 | 0 |
| DepthTexture | 4 | 4 | 0 | 0 | 1 | 0 |
| DirectionalLight | 4 | 1 | 0 | 0 | 1 | 0 |
| DirectionalLightHelper | 7 | 0 | 0 | 0 | 0 | 0 |
| DiscreteInterpolant | 1 | 0 | 0 | 0 | 0 | 0 |
| DodecahedronGeometry | 3 | 0 | 0 | 0 | 0 | 0 |
| DotScreenPass | 2 | 0 | 0 | 0 | 2 | 0 |
| DRACOExporter | 2 | 0 | 0 | 0 | 0 | 0 |
| DRACOLoader | 7 | 0 | 0 | 0 | 1 | 0 |
| DragControls | 8 | 0 | 0 | 0 | 0 | 0 |
| EdgesGeometry | 3 | 0 | 0 | 0 | 0 | 0 |
| EdgeSplitModifier | 2 | 0 | 0 | 0 | 0 | 0 |
| EffectComposer | 20 | 0 | 0 | 0 | 0 | 0 |
| EllipseCurve | 10 | 0 | 0 | 0 | 1 | 0 |
| Euler | 17 | 0 | 0 | 0 | 1 | 0 |
| EventDispatcher | 5 | 0 | 0 | 0 | 0 | 0 |
| EXRExporter | 1 | 0 | 0 | 0 | 0 | 0 |
| EXRLoader | 8 | 0 | 0 | 0 | 0 | 0 |
| ExternalTexture | 2 | 0 | 0 | 0 | 1 | 0 |
| ExtrudeGeometry | 4 | 0 | 0 | 0 | 0 | 0 |
| Face | 5 | 0 | 0 | 0 | 6 | 0 |
| FBXLoader | 2 | 0 | 0 | 0 | 0 | 0 |
| FigureEightPolynomialKnot | 2 | 0 | 0 | 0 | 0 | 0 |
| FileLoader | 6 | 0 | 0 | 0 | 0 | 0 |
| FilmPass | 2 | 0 | 0 | 0 | 2 | 0 |
| FirstPersonControls | 15 | 0 | 0 | 0 | 1 | 0 |
| FlakesTexture | 1 | 0 | 0 | 0 | 0 | 0 |
| Float16BufferAttribute | 1 | 0 | 0 | 0 | 0 | 0 |
| Float32BufferAttribute | 1 | 0 | 0 | 0 | 0 | 0 |
| Flow | 6 | 0 | 2 | 0 | 0 | 0 |
| FlyControls | 5 | 0 | 0 | 0 | 0 | 0 |
| Fog | 7 | 0 | 0 | 0 | 1 | 0 |
| FogExp2 | 6 | 0 | 0 | 0 | 1 | 0 |
| Font | 2 | 0 | 1 | 0 | 2 | 0 |
| FontLoader | 3 | 0 | 0 | 0 | 0 | 0 |
| FramebufferTexture | 1 | 3 | 0 | 0 | 1 | 0 |
| Frustum | 11 | 0 | 0 | 0 | 0 | 0 |
| FrustumArray | 9 | 0 | 0 | 0 | 0 | 0 |
| FullScreenQuad | 4 | 0 | 0 | 0 | 0 | 0 |
| FXAAPass | 1 | 0 | 0 | 0 | 0 | 0 |
| GCodeLoader | 3 | 0 | 0 | 0 | 0 | 0 |
| GLBufferAttribute | 14 | 0 | 0 | 0 | 1 | 0 |
| GlitchPass | 3 | 0 | 0 | 0 | 6 | 0 |
| GLTFExporter | 7 | 0 | 0 | 0 | 0 | 0 |
| GLTFLoader | 11 | 0 | 0 | 0 | 0 | 0 |
| GLTFParser | 15 | 0 | 1 | 0 | 15 | 0 |
| GLTFWriter | 2 | 0 | 2 | 0 | 5 | 0 |
| GPUComputationRenderer | 15 | 0 | 0 | 0 | 0 | 0 |
| GrannyKnot | 1 | 0 | 0 | 0 | 0 | 0 |
| GridHelper | 2 | 0 | 0 | 0 | 0 | 0 |
| GroundedSkybox | 1 | 0 | 0 | 0 | 0 | 0 |
| Group | 1 | 0 | 0 | 0 | 1 | 0 |
| GTAOPass | 18 | 1 | 0 | 0 | 17 | 0 |
| Gyroscope | 1 | 0 | 0 | 0 | 0 | 0 |
| HalftonePass | 2 | 0 | 0 | 0 | 2 | 0 |
| HDRCubeTextureLoader | 5 | 0 | 0 | 0 | 0 | 0 |
| HDRLoader | 4 | 0 | 0 | 0 | 0 | 0 |
| HeartCurve | 2 | 0 | 0 | 0 | 0 | 0 |
| HelixCurve | 1 | 0 | 0 | 0 | 0 | 0 |
| HemisphereLight | 2 | 2 | 0 | 0 | 1 | 0 |
| HemisphereLightHelper | 6 | 0 | 0 | 0 | 0 | 0 |
| HTMLMesh | 2 | 0 | 0 | 0 | 0 | 0 |
| HTMLTexture | 1 | 0 | 0 | 0 | 1 | 0 |
| IcosahedronGeometry | 3 | 0 | 0 | 0 | 0 | 0 |
| IESLoader | 2 | 0 | 0 | 0 | 0 | 0 |
| ImageBitmapLoader | 4 | 0 | 0 | 0 | 1 | 0 |
| ImageLoader | 2 | 0 | 0 | 0 | 0 | 0 |
| ImageUtils | 2 | 0 | 0 | 0 | 0 | 0 |
| ImprovedNoise | 2 | 0 | 0 | 0 | 0 | 0 |
| InstancedBufferAttribute | 2 | 0 | 0 | 0 | 1 | 0 |
| InstancedBufferGeometry | 3 | 1 | 0 | 0 | 1 | 0 |
| InstancedFlow | 6 | 0 | 0 | 0 | 0 | 0 |
| InstancedInterleavedBuffer | 2 | 0 | 0 | 0 | 0 | 0 |
| InstancedMesh | 16 | 2 | 0 | 0 | 1 | 0 |
| Int16BufferAttribute | 1 | 0 | 0 | 0 | 0 | 0 |
| Int32BufferAttribute | 1 | 0 | 0 | 0 | 0 | 0 |
| Int8BufferAttribute | 1 | 0 | 0 | 0 | 0 | 0 |
| InteractionManager | 9 | 0 | 0 | 0 | 0 | 0 |
| InteractiveGroup | 5 | 0 | 0 | 0 | 2 | 0 |
| InterleavedBuffer | 18 | 0 | 0 | 0 | 2 | 0 |
| InterleavedBufferAttribute | 27 | 0 | 0 | 0 | 1 | 0 |
| Interpolant | 6 | 0 | 0 | 0 | 1 | 0 |
| KeyframeTrack | 20 | 0 | 0 | 0 | 2 | 0 |
| KMZLoader | 2 | 0 | 0 | 0 | 0 | 0 |
| KnotCurve | 1 | 0 | 0 | 0 | 0 | 0 |
| KTX2Exporter | 1 | 0 | 0 | 0 | 0 | 0 |
| KTX2Loader | 8 | 0 | 0 | 0 | 6 | 0 |
| KTXLoader | 2 | 0 | 0 | 0 | 0 | 0 |
| LatheGeometry | 4 | 0 | 0 | 0 | 0 | 0 |
| Layers | 10 | 0 | 0 | 0 | 0 | 0 |
| LDrawConditionalLineMaterial | 1 | 0 | 0 | 0 | 1 | 0 |
| LDrawLoader | 18 | 0 | 0 | 0 | 0 | 0 |
| Lensflare | 3 | 0 | 0 | 0 | 1 | 0 |
| LensflareElement | 5 | 0 | 0 | 0 | 0 | 0 |
| Light | 4 | 1 | 0 | 0 | 2 | 0 |
| LightProbe | 3 | 1 | 0 | 0 | 1 | 0 |
| LightProbeGenerator | 2 | 0 | 0 | 0 | 0 | 0 |
| LightProbeGrid | 11 | 0 | 0 | 0 | 1 | 0 |
| LightProbeGridHelper | 3 | 0 | 0 | 0 | 0 | 0 |
| LightProbeHelper | 4 | 0 | 0 | 0 | 0 | 0 |
| LightShadow | 21 | 0 | 0 | 0 | 3 | 0 |
| Line | 7 | 0 | 1 | 0 | 1 | 0 |
| Line2 | 3 | 0 | 0 | 0 | 1 | 0 |
| Line3 | 16 | 0 | 0 | 0 | 0 | 0 |
| LinearInterpolant | 1 | 0 | 0 | 0 | 0 | 0 |
| LineBasicMaterial | 5 | 1 | 0 | 0 | 3 | 0 |
| LineCurve | 4 | 0 | 0 | 0 | 1 | 0 |
| LineCurve3 | 4 | 0 | 0 | 0 | 1 | 0 |
| LineDashedMaterial | 4 | 1 | 0 | 0 | 1 | 0 |
| LineGeometry | 2 | 0 | 0 | 0 | 1 | 0 |
| LineLoop | 2 | 0 | 0 | 0 | 1 | 0 |
| LineMaterial | 9 | 0 | 0 | 0 | 1 | 0 |
| LineSegments | 2 | 0 | 0 | 0 | 1 | 0 |
| LineSegments2 | 4 | 1 | 0 | 0 | 2 | 0 |
| LineSegmentsGeometry | 7 | 0 | 0 | 0 | 1 | 0 |
| Loader | 15 | 0 | 0 | 0 | 1 | 0 |
| LoaderUtils | 2 | 0 | 0 | 0 | 0 | 0 |
| LoadingManager | 15 | 0 | 0 | 0 | 0 | 0 |
| LOD | 9 | 1 | 0 | 0 | 1 | 0 |
| LoftGeometry | 1 | 0 | 1 | 0 | 0 | 0 |
| Lut | 15 | 0 | 0 | 0 | 0 | 0 |
| LUT3dlLoader | 4 | 0 | 0 | 0 | 0 | 0 |
| LUTCubeLoader | 4 | 0 | 0 | 0 | 0 | 0 |
| LUTImageLoader | 3 | 0 | 0 | 0 | 2 | 0 |
| LUTPass | 3 | 0 | 0 | 0 | 0 | 0 |
| LWOLoader | 2 | 0 | 0 | 0 | 0 | 0 |
| MapControls | 1 | 0 | 0 | 0 | 0 | 0 |
| MarchingCubes | 18 | 0 | 0 | 0 | 22 | 0 |
| MaskPass | 4 | 0 | 0 | 0 | 0 | 0 |
| Material | 58 | 0 | 0 | 0 | 2 | 0 |
| MaterialCreator | 14 | 0 | 0 | 0 | 5 | 0 |
| MaterialLoader | 7 | 0 | 0 | 0 | 0 | 0 |
| Matrix2 | 6 | 0 | 0 | 0 | 0 | 0 |
| Matrix3 | 27 | 0 | 0 | 0 | 1 | 0 |
| Matrix4 | 39 | 0 | 0 | 0 | 0 | 0 |
| MD2Character | 21 | 0 | 0 | 0 | 0 | 0 |
| MD2CharacterComplex | 41 | 0 | 0 | 0 | 0 | 0 |
| MD2Loader | 2 | 0 | 0 | 0 | 0 | 0 |
| MDDLoader | 2 | 0 | 0 | 0 | 0 | 0 |
| Mesh | 7 | 1 | 1 | 0 | 2 | 0 |
| MeshBasicMaterial | 17 | 1 | 0 | 0 | 3 | 0 |
| MeshDepthMaterial | 9 | 1 | 0 | 0 | 1 | 0 |
| MeshDistanceMaterial | 6 | 1 | 0 | 0 | 1 | 0 |
| MeshLambertMaterial | 30 | 1 | 0 | 0 | 3 | 0 |
| MeshMatcapMaterial | 17 | 1 | 0 | 0 | 1 | 0 |
| MeshNormalMaterial | 12 | 1 | 0 | 0 | 1 | 0 |
| MeshPhongMaterial | 32 | 1 | 0 | 0 | 3 | 0 |
| MeshPhysicalMaterial | 33 | 1 | 0 | 0 | 1 | 0 |
| MeshStandardMaterial | 30 | 1 | 0 | 0 | 3 | 0 |
| MeshSurfaceSampler | 7 | 0 | 1 | 0 | 2 | 0 |
| MeshToonMaterial | 23 | 1 | 0 | 0 | 3 | 0 |
| MorphAnimMesh | 7 | 1 | 0 | 0 | 0 | 0 |
| MorphBlendMesh | 16 | 0 | 0 | 0 | 0 | 0 |
| MTLLoader | 4 | 0 | 0 | 0 | 0 | 0 |
| NRRDLoader | 2 | 3 | 0 | 0 | 2 | 0 |
| NumberKeyframeTrack | 1 | 0 | 0 | 0 | 0 | 0 |
| NURBSCurve | 8 | 0 | 0 | 0 | 0 | 0 |
| NURBSSurface | 2 | 0 | 0 | 0 | 0 | 0 |
| NURBSVolume | 9 | 0 | 0 | 0 | 0 | 0 |
| OBB | 19 | 0 | 0 | 0 | 0 | 0 |
| Object3D | 79 | 0 | 0 | 0 | 1 | 0 |
| ObjectLoader | 4 | 0 | 0 | 0 | 7 | 0 |
| OBJExporter | 2 | 0 | 0 | 0 | 0 | 0 |
| OBJLoader | 4 | 0 | 0 | 0 | 0 | 0 |
| OctahedronGeometry | 3 | 0 | 0 | 0 | 0 | 0 |
| Octree | 25 | 0 | 0 | 0 | 0 | 0 |
| OctreeHelper | 6 | 0 | 0 | 0 | 0 | 0 |
| OrbitControls | 47 | 0 | 0 | 0 | 0 | 0 |
| OrthographicCamera | 13 | 1 | 0 | 0 | 1 | 0 |
| OutlineEffect | 6 | 0 | 0 | 0 | 10 | 0 |
| OutlinePass | 14 | 0 | 0 | 0 | 30 | 0 |
| OutputPass | 1 | 0 | 0 | 0 | 3 | 0 |
| ParallaxBarrierEffect | 4 | 0 | 0 | 0 | 0 | 0 |
| ParametricGeometry | 3 | 0 | 0 | 0 | 0 | 0 |
| Pass | 8 | 0 | 0 | 0 | 1 | 0 |
| Path | 15 | 0 | 0 | 0 | 0 | 0 |
| PCDLoader | 3 | 0 | 0 | 0 | 0 | 0 |
| PDBLoader | 2 | 0 | 0 | 0 | 0 | 0 |
| PerspectiveCamera | 21 | 1 | 0 | 0 | 1 | 0 |
| Plane | 22 | 0 | 0 | 0 | 1 | 1 |
| PlaneGeometry | 4 | 0 | 0 | 0 | 0 | 0 |
| PlaneHelper | 4 | 0 | 0 | 0 | 0 | 0 |
| PLYExporter | 2 | 0 | 0 | 0 | 0 | 0 |
| PLYLoader | 6 | 0 | 0 | 0 | 0 | 0 |
| PMREMGenerator | 7 | 0 | 0 | 0 | 0 | 0 |
| PointerLockControls | 10 | 0 | 0 | 0 | 0 | 0 |
| PointLight | 6 | 1 | 0 | 0 | 1 | 0 |
| PointLightHelper | 5 | 0 | 0 | 0 | 0 | 0 |
| Points | 6 | 0 | 1 | 0 | 1 | 0 |
| PointsMaterial | 7 | 1 | 0 | 0 | 1 | 0 |
| PolarGridHelper | 2 | 0 | 0 | 0 | 0 | 0 |
| PolyhedronGeometry | 4 | 0 | 0 | 0 | 0 | 0 |
| ProgressiveLightMap | 8 | 0 | 0 | 0 | 10 | 0 |
| PropertyBinding | 11 | 0 | 0 | 0 | 0 | 0 |
| PropertyMixer | 13 | 0 | 0 | 0 | 0 | 0 |
| PVRLoader | 2 | 0 | 0 | 0 | 0 | 0 |
| QuadraticBezierCurve | 5 | 0 | 0 | 0 | 1 | 0 |
| QuadraticBezierCurve3 | 5 | 0 | 0 | 0 | 1 | 0 |
| Quaternion | 35 | 0 | 0 | 0 | 1 | 0 |
| QuaternionKeyframeTrack | 1 | 0 | 0 | 0 | 0 | 0 |
| QuaternionLinearInterpolant | 1 | 0 | 0 | 0 | 0 | 0 |
| RawShaderMaterial | 1 | 0 | 0 | 0 | 1 | 0 |
| Ray | 23 | 0 | 0 | 0 | 0 | 3 |
| Raycaster | 10 | 0 | 1 | 0 | 1 | 0 |
| RectAreaLight | 5 | 0 | 0 | 0 | 1 | 0 |
| RectAreaLightHelper | 4 | 0 | 0 | 0 | 0 | 0 |
| RectAreaLightUniformsLib | 1 | 0 | 0 | 0 | 0 | 0 |
| Reflector | 5 | 0 | 0 | 0 | 1 | 0 |
| ReflectorForSSRPass | 11 | 1 | 0 | 0 | 3 | 0 |
| Refractor | 5 | 0 | 0 | 0 | 0 | 0 |
| RenderPass | 8 | 1 | 0 | 0 | 1 | 0 |
| RenderPixelatedPass | 7 | 0 | 0 | 0 | 7 | 0 |
| RenderTarget | 21 | 0 | 0 | 0 | 1 | 0 |
| RenderTarget3D | 1 | 0 | 0 | 0 | 1 | 0 |
| RenderTransitionPass | 10 | 3 | 0 | 0 | 4 | 0 |
| Rhino3dmLoader | 5 | 0 | 0 | 0 | 0 | 0 |
| RingGeometry | 4 | 0 | 0 | 0 | 0 | 0 |
| RollerCoasterGeometry | 1 | 0 | 0 | 0 | 0 | 0 |
| RollerCoasterLiftersGeometry | 1 | 0 | 0 | 0 | 0 | 0 |
| RollerCoasterShadowGeometry | 1 | 0 | 0 | 0 | 0 | 0 |
| RoomEnvironment | 2 | 0 | 0 | 0 | 0 | 0 |
| RoundedBoxGeometry | 1 | 0 | 0 | 0 | 0 | 0 |
| SAOPass | 6 | 0 | 0 | 0 | 14 | 0 |
| SavePass | 3 | 0 | 0 | 0 | 3 | 0 |
| Scene | 10 | 2 | 0 | 0 | 1 | 0 |
| SceneOptimizer | 6 | 0 | 0 | 0 | 0 | 0 |
| SelectionBox | 8 | 0 | 2 | 0 | 0 | 0 |
| SelectionHelper | 6 | 0 | 0 | 0 | 6 | 0 |
| ShaderMaterial | 15 | 4 | 1 | 0 | 1 | 0 |
| ShaderPass | 4 | 0 | 0 | 0 | 1 | 0 |
| ShadowMapViewer | 7 | 0 | 0 | 0 | 0 | 0 |
| ShadowMaterial | 3 | 1 | 0 | 0 | 1 | 0 |
| ShadowMesh | 2 | 0 | 0 | 0 | 2 | 0 |
| Shape | 8 | 0 | 0 | 0 | 0 | 0 |
| ShapeGeometry | 4 | 0 | 0 | 0 | 0 | 0 |
| ShapePath | 10 | 0 | 0 | 0 | 1 | 0 |
| ShapeUtils | 3 | 0 | 0 | 0 | 0 | 0 |
| SimplexNoise | 4 | 0 | 0 | 0 | 3 | 0 |
| SimplifyModifier | 2 | 0 | 0 | 0 | 0 | 0 |
| Skeleton | 16 | 0 | 0 | 0 | 1 | 0 |
| SkeletonHelper | 5 | 0 | 0 | 0 | 1 | 0 |
| SkinnedMesh | 14 | 1 | 0 | 0 | 1 | 0 |
| Sky | 2 | 1 | 0 | 0 | 1 | 0 |
| SkyGeometry | 1 | 0 | 0 | 0 | 0 | 0 |
| SMAAPass | 1 | 0 | 0 | 0 | 13 | 0 |
| Source | 8 | 0 | 1 | 0 | 1 | 0 |
| Sphere | 23 | 0 | 0 | 0 | 1 | 1 |
| SphereGeometry | 4 | 0 | 0 | 0 | 0 | 0 |
| Spherical | 10 | 0 | 0 | 0 | 0 | 0 |
| SphericalHarmonics3 | 16 | 0 | 0 | 0 | 1 | 0 |
| SplineCurve | 3 | 0 | 0 | 0 | 1 | 0 |
| SpotLight | 10 | 1 | 0 | 0 | 1 | 0 |
| SpotLightHelper | 6 | 0 | 0 | 0 | 0 | 0 |
| Sprite | 6 | 0 | 0 | 0 | 2 | 0 |
| SpriteMaterial | 7 | 1 | 0 | 0 | 1 | 0 |
| SSAARenderPass | 8 | 0 | 0 | 0 | 4 | 0 |
| SSAOPass | 10 | 1 | 0 | 0 | 17 | 0 |
| SSRPass | 20 | 1 | 0 | 0 | 18 | 0 |
| StereoCamera | 6 | 0 | 0 | 0 | 0 | 0 |
| StereoEffect | 4 | 0 | 0 | 0 | 0 | 0 |
| STLExporter | 2 | 0 | 0 | 0 | 0 | 0 |
| STLLoader | 2 | 0 | 0 | 0 | 0 | 0 |
| StringKeyframeTrack | 1 | 0 | 0 | 0 | 0 | 0 |
| SVGLoader | 9 | 0 | 0 | 0 | 1 | 0 |
| SVGObject | 2 | 0 | 0 | 0 | 0 | 0 |
| SVGRenderer | 15 | 0 | 0 | 0 | 1 | 0 |
| TAARenderPass | 2 | 0 | 0 | 0 | 0 | 0 |
| TDSLoader | 2 | 1 | 0 | 0 | 26 | 0 |
| TeapotGeometry | 1 | 0 | 0 | 0 | 0 | 0 |
| TessellateModifier | 4 | 0 | 0 | 0 | 0 | 0 |
| TetrahedronGeometry | 3 | 0 | 0 | 0 | 0 | 0 |
| TextGeometry | 2 | 0 | 0 | 0 | 0 | 0 |
| Texture | 54 | 0 | 0 | 0 | 1 | 0 |
| TextureHelper | 4 | 0 | 0 | 0 | 0 | 0 |
| TextureLoader | 2 | 0 | 0 | 0 | 0 | 0 |
| TexturePass | 4 | 0 | 0 | 0 | 2 | 0 |
| TGALoader | 2 | 0 | 0 | 0 | 0 | 0 |
| ThreeMFLoader | 2 | 0 | 0 | 0 | 2 | 0 |
| TIFFLoader | 2 | 0 | 0 | 0 | 0 | 0 |
| Timer | 10 | 0 | 0 | 0 | 0 | 0 |
| TorusGeometry | 4 | 0 | 0 | 0 | 0 | 0 |
| TorusKnot | 2 | 0 | 0 | 0 | 0 | 0 |
| TorusKnotGeometry | 4 | 0 | 0 | 0 | 0 | 0 |
| TrackballControls | 20 | 0 | 0 | 0 | 0 | 0 |
| TransformControls | 40 | 0 | 2 | 0 | 0 | 0 |
| TreesGeometry | 1 | 0 | 0 | 0 | 0 | 0 |
| TrefoilKnot | 2 | 0 | 0 | 0 | 0 | 0 |
| TrefoilPolynomialKnot | 2 | 0 | 0 | 0 | 0 | 0 |
| Triangle | 26 | 0 | 0 | 0 | 0 | 0 |
| TubeGeometry | 7 | 0 | 0 | 0 | 0 | 0 |
| TubePainter | 4 | 0 | 0 | 0 | 0 | 0 |
| Uint16BufferAttribute | 1 | 0 | 0 | 0 | 0 | 0 |
| Uint32BufferAttribute | 1 | 0 | 0 | 0 | 0 | 0 |
| Uint8BufferAttribute | 1 | 0 | 0 | 0 | 0 | 0 |
| Uint8ClampedBufferAttribute | 1 | 0 | 0 | 0 | 0 | 0 |
| UltraHDRLoader | 5 | 0 | 0 | 0 | 0 | 0 |
| Uniform | 3 | 0 | 0 | 0 | 0 | 0 |
| UniformsGroup | 10 | 0 | 1 | 0 | 1 | 0 |
| UnrealBloomPass | 7 | 0 | 0 | 0 | 11 | 0 |
| USDLoader | 2 | 0 | 0 | 0 | 0 | 0 |
| USDZExporter | 5 | 0 | 0 | 0 | 0 | 0 |
| Vector2 | 57 | 0 | 0 | 0 | 0 | 0 |
| Vector3 | 79 | 0 | 0 | 0 | 0 | 0 |
| Vector4 | 56 | 0 | 0 | 0 | 0 | 0 |
| VectorKeyframeTrack | 1 | 0 | 0 | 0 | 0 | 0 |
| VertexNormalsHelper | 5 | 0 | 0 | 0 | 1 | 0 |
| VertexTangentsHelper | 5 | 0 | 0 | 0 | 0 | 0 |
| VideoFrameTexture | 2 | 0 | 0 | 0 | 0 | 0 |
| VideoTexture | 2 | 4 | 0 | 0 | 1 | 0 |
| ViewHelper | 9 | 0 | 1 | 0 | 1 | 0 |
| VivianiCurve | 2 | 0 | 0 | 0 | 0 | 0 |
| Volume | 20 | 0 | 0 | 0 | 0 | 0 |
| VolumeSlice | 11 | 0 | 0 | 0 | 4 | 0 |
| VOXLoader | 2 | 0 | 0 | 0 | 0 | 0 |
| VRMLLoader | 2 | 0 | 0 | 0 | 0 | 0 |
| VTKLoader | 2 | 0 | 0 | 0 | 0 | 0 |
| Water | 2 | 0 | 0 | 0 | 0 | 0 |
| Water | 2 | 0 | 0 | 0 | 0 | 0 |
| WebGL | 3 | 0 | 0 | 0 | 1 | 0 |
| WebGL3DRenderTarget | 2 | 1 | 0 | 0 | 1 | 0 |
| WebGLArrayRenderTarget | 2 | 1 | 0 | 0 | 1 | 0 |
| WebGLCapabilities | 17 | 0 | 0 | 0 | 2 | 0 |
| WebGLCubeRenderTarget | 4 | 1 | 0 | 0 | 0 | 0 |
| WebGLInfo | 2 | 0 | 3 | 0 | 2 | 0 |
| WebGLRenderer | 64 | 0 | 1 | 0 | 4 | 0 |
| WebGLRenderTarget | 1 | 0 | 0 | 0 | 1 | 0 |
| WebGLUtils | 0 | 0 | 0 | 0 | 2 | 0 |
| Wireframe | 2 | 0 | 0 | 0 | 1 | 0 |
| WireframeGeometry | 3 | 0 | 0 | 0 | 0 | 0 |
| WireframeGeometry2 | 1 | 0 | 0 | 0 | 1 | 0 |
| XYZLoader | 2 | 0 | 0 | 0 | 0 | 0 |

## Namespace coverage

### MathUtils

24/24 exported member names mapped.

Remaining: none

### BufferGeometryUtils

13/13 exported member names mapped.

Remaining: none

### SceneUtils

8/10 exported member names mapped.

Remaining: `detach`, `attach`

### SkeletonUtils

0/0 exported member names mapped.

Remaining: none

### WebGLTextureUtils

1/1 exported member names mapped.

Remaining: none

### NURBSUtils

10/10 exported member names mapped.

Remaining: none

### AddonShader

0/0 exported member names mapped.

Remaining: none

### ParametricFunctions

0/0 exported member names mapped.

Remaining: none

### ColorUtils

0/0 exported member names mapped.

Remaining: none

### CameraUtils

1/1 exported member names mapped.

Remaining: none

### GeometryUtils

3/3 exported member names mapped.

Remaining: none

### SortUtils

1/1 exported member names mapped.

Remaining: none

## Remaining class members

Members without a label are missing. Excluded and inherited members are listed in the JSON report, except those excluded for a specific class.

### AfterimagePass

`compFsMaterial` (excluded: pass-internal), `copyFsMaterial` (excluded: pass-internal)

### AnimationUtils

`static convertArray` (excluded: raw-javascript), `static isTypedArray` (excluded: raw-javascript), `static flattenJSON` (excluded: raw-javascript)

### BloomPass

`renderTargetX` (excluded: pass-internal), `renderTargetY` (excluded: pass-internal), `copyUniforms` (excluded: pass-internal), `materialCopy` (excluded: pass-internal), `convolutionUniforms` (excluded: pass-internal), `materialConvolution` (excluded: pass-internal), `fsQuad` (excluded: pass-internal)

### BokehPass

`renderTargetColor` (excluded: pass-internal), `renderTargetDepth` (excluded: pass-internal), `materialDepth` (excluded: pass-internal), `materialBokeh` (excluded: pass-internal), `fsQuad` (excluded: pass-internal), `oldClearColor` (excluded: pass-internal)

### Box2

`empty` (unavailable) (deprecated), `isIntersectionBox` (unavailable) (deprecated)

### BufferAttribute

`isBufferAttribute` (partial)

### BufferGeometry

`indirect` (excluded: webgpu), `indirectOffset` (excluded: webgpu), `attributes` (partial), `morphAttributes` (partial), `drawRange` (partial), `setIndirect` (excluded: webgpu), `getIndirect` (excluded: webgpu)

### Capsule

`checkAABBAxis` (excluded: not-at-runtime)

### Clock

`constructor` (excluded: deprecated) (deprecated), `autoStart` (excluded: deprecated), `startTime` (excluded: deprecated), `oldTime` (excluded: deprecated), `elapsedTime` (excluded: deprecated), `running` (excluded: deprecated), `start` (excluded: deprecated), `stop` (excluded: deprecated), `getElapsedTime` (excluded: deprecated), `getDelta` (excluded: deprecated)

### Controls

`constructor` (excluded: abstract)

### ConvexHull

`newFaces` (excluded: algorithm-internal), `assigned` (excluded: algorithm-internal), `unassigned` (excluded: algorithm-internal), `vertices` (excluded: algorithm-internal), `addAdjoiningFace` (excluded: algorithm-internal), `addNewFaces` (excluded: algorithm-internal), `addVertexToFace` (excluded: algorithm-internal), `addVertexToHull` (excluded: algorithm-internal), `cleanup` (excluded: algorithm-internal), `compute` (excluded: algorithm-internal), `computeExtremes` (excluded: algorithm-internal), `computeHorizon` (excluded: algorithm-internal), `computeInitialHull` (excluded: algorithm-internal), `deleteFaceVertices` (excluded: algorithm-internal), `nextVertexToAdd` (excluded: algorithm-internal), `reindexFaces` (excluded: algorithm-internal), `removeAllVerticesFromFace` (excluded: algorithm-internal), `removeVertexFromFace` (excluded: algorithm-internal), `resolveUnassignedPoints` (excluded: algorithm-internal)

### CSM

`shaders` (excluded: algorithm-internal), `createLights` (excluded: algorithm-internal), `initCascades` (excluded: algorithm-internal), `updateShadowBounds` (excluded: algorithm-internal), `getBreaks` (excluded: algorithm-internal), `injectInclude` (excluded: algorithm-internal), `updateUniforms` (excluded: algorithm-internal), `getExtendedBreaks` (excluded: algorithm-internal)

### CSMHelper

`frustumLines` (excluded: algorithm-internal), `cascadeLines` (excluded: algorithm-internal), `cascadePlanes` (excluded: algorithm-internal), `shadowLines` (excluded: algorithm-internal)

### CubeDepthTexture

`images` (excluded: algorithm-internal)

### CubeTexturePass

`cubeShader` (excluded: pass-internal), `cubeMesh` (excluded: pass-internal), `cubeScene` (excluded: pass-internal), `cubeCamera` (excluded: pass-internal)

### DotScreenPass

`material` (excluded: pass-internal), `fsQuad` (excluded: pass-internal)

### DRACOLoader

`setDecoderConfig` (excluded: deprecated) (deprecated)

### Face

`constructor` (excluded: algorithm-internal), `outside` (excluded: algorithm-internal), `mark` (excluded: algorithm-internal), `edge` (excluded: algorithm-internal), `static create` (excluded: algorithm-internal), `compute` (excluded: algorithm-internal)

### FilmPass

`material` (excluded: pass-internal), `fsQuad` (excluded: pass-internal)

### FirstPersonControls

`handleResize` (excluded: deprecated) (deprecated)

### Flow

`curveArray` (partial), `curveLengthArray` (partial)

### Font

`data` (partial)

### GlitchPass

`material` (excluded: pass-internal), `fsQuad` (excluded: pass-internal), `curF` (excluded: pass-internal), `randX` (excluded: pass-internal), `generateTrigger` (excluded: pass-internal), `generateHeightmap` (excluded: pass-internal)

### GLTFParser

`json` (partial), `options` (excluded: loader-internal), `fileLoader` (excluded: loader-internal), `textureLoader` (excluded: loader-internal), `plugins` (excluded: loader-internal), `extensions` (excluded: loader-internal), `setExtensions` (excluded: loader-internal), `setPlugins` (excluded: loader-internal), `parse` (excluded: loader-internal), `loadBuffer` (excluded: loader-internal), `loadImageSource` (excluded: loader-internal), `assignTexture` (excluded: loader-internal), `getMaterialType` (excluded: loader-internal), `createNodeMesh` (excluded: loader-internal), `loadGeometries` (excluded: loader-internal), `loadSkin` (excluded: loader-internal)

### GLTFWriter

`textureUtils` (excluded: loader-internal), `extensionsUsed` (partial), `extensionsRequired` (partial), `constructor` (excluded: loader-internal), `setPlugins` (excluded: loader-internal), `setTextureUtils` (excluded: loader-internal), `writeAsync` (excluded: loader-internal)

### GTAOPass

`gtaoNoiseTexture` (excluded: pass-internal), `pdNoiseTexture` (excluded: pass-internal), `gtaoRenderTarget` (excluded: pass-internal), `pdRenderTarget` (excluded: pass-internal), `gtaoMaterial` (excluded: pass-internal), `normalMaterial` (excluded: pass-internal), `pdMaterial` (excluded: pass-internal), `depthRenderMaterial` (excluded: pass-internal), `copyMaterial` (excluded: pass-internal), `blendMaterial` (excluded: pass-internal), `fsQuad` (excluded: pass-internal), `originalClearColor` (excluded: pass-internal), `renderPass` (excluded: pass-internal), `renderOverride` (excluded: pass-internal), `overrideVisibility` (excluded: pass-internal), `restoreVisibility` (excluded: pass-internal), `generateNoise` (excluded: pass-internal)

### HalftonePass

`material` (excluded: pass-internal), `fsQuad` (excluded: pass-internal)

### InteractiveGroup

`listenToXRControllerEvents` (excluded: xr), `disconnectXrControllerEvents` (excluded: xr)

### InterleavedBuffer

`toJSON` (excluded: loader-internal)

### Interpolant

`constructor` (excluded: abstract)

### KeyframeTrack

`TimeBufferType` (excluded: algorithm-internal), `ValueBufferType` (excluded: algorithm-internal)

### KTX2Loader

`transcoderBinary` (excluded: loader-internal), `transcoderPending` (excluded: loader-internal), `workerPool` (excluded: loader-internal), `workerSourceURL` (excluded: loader-internal), `workerConfig` (excluded: loader-internal), `detectSupportAsync` (excluded: webgpu)

### Light

`constructor` (excluded: abstract)

### LightShadow

`constructor` (excluded: abstract), `biasNode` (excluded: webgpu), `mapPass` (excluded: renderer-internal)

### Line

`morphTargetDictionary` (partial)

### LineBasicMaterial

`linecap` (excluded: no-effect), `linejoin` (excluded: no-effect)

### LineSegments2

`resolution` (excluded: not-at-runtime)

### Loader

`constructor` (excluded: abstract)

### LoftGeometry

`parameters` (partial)

### LUTImageLoader

`getImageData` (excluded: loader-internal), `horz2Vert` (excluded: loader-internal)

### MarchingCubes

`size2` (excluded: algorithm-internal), `size3` (excluded: algorithm-internal), `halfsize` (excluded: algorithm-internal), `delta` (excluded: algorithm-internal), `yd` (excluded: algorithm-internal), `zd` (excluded: algorithm-internal), `normal_cache` (excluded: algorithm-internal), `palette` (excluded: algorithm-internal), `maxCount` (excluded: algorithm-internal), `hasPositions` (excluded: not-at-runtime), `hasNormals` (excluded: not-at-runtime), `hasColors` (excluded: not-at-runtime), `hasUvs` (excluded: not-at-runtime), `positionArray` (excluded: algorithm-internal), `normalArray` (excluded: algorithm-internal), `uvArray` (excluded: algorithm-internal), `colorArray` (excluded: algorithm-internal), `begin` (excluded: not-at-runtime), `end` (excluded: not-at-runtime), `render` (excluded: not-at-runtime), `generateGeometry` (excluded: not-at-runtime), `generateBufferGeometry` (excluded: not-at-runtime)

### Material

`constructor` (excluded: abstract)

### MaterialCreator

`materialsInfo` (excluded: loader-internal), `nameLookup` (excluded: loader-internal), `setMaterials` (excluded: loader-internal), `convert` (excluded: loader-internal), `getTextureParams` (excluded: loader-internal)

### Mesh

`morphTargetDictionary` (partial), `count` (excluded: webgpu)

### MeshBasicMaterial

`wireframeLinecap` (excluded: no-effect), `wireframeLinejoin` (excluded: no-effect)

### MeshLambertMaterial

`wireframeLinecap` (excluded: no-effect), `wireframeLinejoin` (excluded: no-effect)

### MeshPhongMaterial

`wireframeLinecap` (excluded: no-effect), `wireframeLinejoin` (excluded: no-effect)

### MeshStandardMaterial

`wireframeLinecap` (excluded: no-effect), `wireframeLinejoin` (excluded: no-effect)

### MeshSurfaceSampler

`weightAttribute` (partial), `binarySearch` (excluded: not-at-runtime), `sampleFace` (excluded: not-at-runtime)

### MeshToonMaterial

`wireframeLinecap` (excluded: no-effect), `wireframeLinejoin` (excluded: no-effect)

### NRRDLoader

`fieldFunctions` (excluded: loader-internal), `parseChars` (excluded: loader-internal)

### ObjectLoader

`parseGeometries` (excluded: loader-internal), `parseMaterials` (excluded: loader-internal), `parseAnimations` (excluded: loader-internal), `parseImages` (excluded: loader-internal), `parseImagesAsync` (excluded: loader-internal), `parseTextures` (excluded: loader-internal), `parseObject` (excluded: loader-internal)

### OutlineEffect

`domElement` (excluded: not-at-runtime), `shadowMap` (excluded: not-at-runtime), `clear` (excluded: not-at-runtime), `getPixelRatio` (excluded: not-at-runtime), `getSize` (excluded: not-at-runtime), `setRenderTarget` (excluded: not-at-runtime), `setPixelRatio` (excluded: not-at-runtime), `setScissor` (excluded: not-at-runtime), `setScissorTest` (excluded: not-at-runtime), `setViewport` (excluded: not-at-runtime)

### OutlinePass

`maskBufferMaterial` (excluded: pass-internal), `renderTargetMaskBuffer` (excluded: pass-internal), `depthMaterial` (excluded: pass-internal), `prepareMaskMaterial` (excluded: pass-internal), `renderTargetDepthBuffer` (excluded: pass-internal), `renderTargetMaskDownSampleBuffer` (excluded: pass-internal), `renderTargetBlurBuffer1` (excluded: pass-internal), `renderTargetBlurBuffer2` (excluded: pass-internal), `edgeDetectionMaterial` (excluded: pass-internal), `renderTargetEdgeBuffer1` (excluded: pass-internal), `renderTargetEdgeBuffer2` (excluded: pass-internal), `separableBlurMaterial1` (excluded: pass-internal), `separableBlurMaterial2` (excluded: pass-internal), `overlayMaterial` (excluded: pass-internal), `copyUniforms` (excluded: pass-internal), `materialCopy` (excluded: pass-internal), `oldClearColor` (excluded: pass-internal), `oldClearAlpha` (excluded: pass-internal), `fsQuad` (excluded: pass-internal), `tempPulseColor1` (excluded: pass-internal), `tempPulseColor2` (excluded: pass-internal), `textureMatrix` (excluded: pass-internal), `updateSelectionCache` (excluded: pass-internal), `changeVisibilityOfSelectedObjects` (excluded: pass-internal), `changeVisibilityOfNonSelectedObjects` (excluded: pass-internal), `updateTextureMatrix` (excluded: pass-internal), `getPrepareMaskMaterial` (excluded: pass-internal), `getEdgeDetectionMaterial` (excluded: pass-internal), `getSeparableBlurMaterial` (excluded: pass-internal), `getOverlayMaterial` (excluded: pass-internal)

### OutputPass

`uniforms` (excluded: pass-internal), `material` (excluded: pass-internal)

### Plane

`isIntersectionLine` (unavailable) (deprecated)

### Points

`morphTargetDictionary` (partial)

### ProgressiveLightMap

`renderer` (excluded: algorithm-internal), `lightMapContainers` (excluded: algorithm-internal), `scene` (excluded: algorithm-internal), `buffer1Active` (excluded: algorithm-internal), `firstUpdate` (excluded: algorithm-internal), `warned` (excluded: algorithm-internal), `labelMesh` (excluded: algorithm-internal), `blurringPlane` (excluded: algorithm-internal), `uvMat` (excluded: algorithm-internal), `uv_boxes` (excluded: algorithm-internal)

### Ray

`isIntersectionBox` (unavailable) (deprecated), `isIntersectionPlane` (unavailable) (deprecated), `isIntersectionSphere` (unavailable) (deprecated)

### Raycaster

`params` (partial), `setFromXRController` (excluded: xr)

### ReflectorForSSRPass

`options` (excluded: not-at-runtime), `static ReflectorShader` (excluded: shader-source), `renderTarget` (excluded: not-at-runtime)

### RenderPixelatedPass

`resolution` (excluded: pass-internal), `renderResolution` (excluded: pass-internal), `pixelatedMaterial` (excluded: pass-internal), `normalMaterial` (excluded: pass-internal), `fsQuad` (excluded: pass-internal), `beautyRenderTarget` (excluded: pass-internal), `normalRenderTarget` (excluded: pass-internal)

### RenderTransitionPass

`fsQuad` (excluded: pass-internal), `renderTargetA` (excluded: pass-internal), `renderTargetB` (excluded: pass-internal), `createMaterial` (excluded: pass-internal)

### SAOPass

`originalClearColor` (excluded: pass-internal), `oldClearColor` (excluded: pass-internal), `oldClearAlpha` (excluded: pass-internal), `saoRenderTarget` (excluded: pass-internal), `blurIntermediateRenderTarget` (excluded: pass-internal), `normalRenderTarget` (excluded: pass-internal), `normalMaterial` (excluded: pass-internal), `saoMaterial` (excluded: pass-internal), `vBlurMaterial` (excluded: pass-internal), `hBlurMaterial` (excluded: pass-internal), `materialCopy` (excluded: pass-internal), `fsQuad` (excluded: pass-internal), `renderPass` (excluded: pass-internal), `renderOverride` (excluded: pass-internal)

### SavePass

`textureID` (excluded: pass-internal), `material` (excluded: pass-internal), `fsQuad` (excluded: pass-internal)

### SelectionBox

`instances` (partial), `batches` (partial)

### SelectionHelper

`pointBottomRight` (excluded: not-at-runtime), `pointTopLeft` (excluded: not-at-runtime), `startPoint` (excluded: not-at-runtime), `onSelectStart` (excluded: not-at-runtime), `onSelectMove` (excluded: not-at-runtime), `onSelectOver` (excluded: not-at-runtime)

### ShaderMaterial

`extensions` (partial)

### ShaderPass

`fsQuad` (excluded: pass-internal)

### ShadowMesh

`meshMatrix` (excluded: algorithm-internal)

### SimplexNoise

`dot` (excluded: not-at-runtime), `dot3` (excluded: not-at-runtime), `dot4` (excluded: not-at-runtime)

### Skeleton

`frame` (excluded: not-at-runtime)

### Sky

`static SkyShader` (excluded: shader-source)

### SMAAPass

`edgesRT` (excluded: pass-internal), `weightsRT` (excluded: pass-internal), `areaTexture` (excluded: pass-internal), `searchTexture` (excluded: pass-internal), `uniformsEdges` (excluded: pass-internal), `materialEdges` (excluded: pass-internal), `uniformsWeights` (excluded: pass-internal), `materialWeights` (excluded: pass-internal), `uniformsBlend` (excluded: pass-internal), `materialBlend` (excluded: pass-internal), `fsQuad` (excluded: pass-internal), `getAreaTexture` (excluded: pass-internal), `getSearchTexture` (excluded: pass-internal)

### Source

`data` (partial)

### Sphere

`empty` (unavailable) (deprecated)

### Sprite

`count` (excluded: webgpu)

### SSAARenderPass

`copyUniforms` (excluded: pass-internal), `copyMaterial` (excluded: pass-internal), `fsQuad` (excluded: pass-internal), `sampleRenderTarget` (excluded: pass-internal)

### SSAOPass

`kernel` (excluded: pass-internal), `noiseTexture` (excluded: pass-internal), `normalRenderTarget` (excluded: pass-internal), `ssaoRenderTarget` (excluded: pass-internal), `blurRenderTarget` (excluded: pass-internal), `ssaoMaterial` (excluded: pass-internal), `normalMaterial` (excluded: pass-internal), `blurMaterial` (excluded: pass-internal), `depthRenderMaterial` (excluded: pass-internal), `copyMaterial` (excluded: pass-internal), `fsQuad` (excluded: pass-internal), `originalClearColor` (excluded: pass-internal), `dipose` (excluded: not-at-runtime), `generateSampleKernel` (excluded: pass-internal), `generateRandomKernelRotations` (excluded: pass-internal), `renderPass` (excluded: pass-internal), `renderOverride` (excluded: pass-internal)

### SSRPass

`tempColor` (excluded: pass-internal), `beautyRenderTarget` (excluded: pass-internal), `prevRenderTarget` (excluded: pass-internal), `normalRenderTarget` (excluded: pass-internal), `metalnessRenderTarget` (excluded: pass-internal), `ssrRenderTarget` (excluded: pass-internal), `blurRenderTarget` (excluded: pass-internal), `blurRenderTarget2` (excluded: pass-internal), `ssrMaterial` (excluded: pass-internal), `normalMaterial` (excluded: pass-internal), `metalnessOnMaterial` (excluded: pass-internal), `metalnessOffMaterial` (excluded: pass-internal), `blurMaterial` (excluded: pass-internal), `blurMaterial2` (excluded: pass-internal), `depthRenderMaterial` (excluded: pass-internal), `copyMaterial` (excluded: pass-internal), `fsQuad` (excluded: pass-internal), `originalClearColor` (excluded: pass-internal)

### SVGLoader

`static pointsToStrokeWithBuffers` (excluded: loader-internal)

### SVGRenderer

`setPixelRatio` (excluded: no-operation)

### TDSLoader

`debug` (excluded: loader-internal), `group` (excluded: loader-internal), `materials` (excluded: loader-internal), `meshes` (excluded: loader-internal), `position` (excluded: loader-internal), `debugMessage` (excluded: loader-internal), `endChunk` (excluded: loader-internal), `nextChunk` (excluded: loader-internal), `readByte` (excluded: loader-internal), `readChunk` (excluded: loader-internal), `readColor` (excluded: loader-internal), `readDWord` (excluded: loader-internal), `readFaceArray` (excluded: loader-internal), `readFile` (excluded: loader-internal), `readFloat` (excluded: loader-internal), `readInt` (excluded: loader-internal), `readMap` (excluded: loader-internal), `readMesh` (excluded: loader-internal), `readMeshData` (excluded: loader-internal), `readMaterialEntry` (excluded: loader-internal), `readMaterialGroup` (excluded: loader-internal), `readNamedObject` (excluded: loader-internal), `readShort` (excluded: loader-internal), `readString` (excluded: loader-internal), `readWord` (excluded: loader-internal), `resetPosition` (excluded: loader-internal)

### TexturePass

`material` (excluded: pass-internal), `fsQuad` (excluded: pass-internal)

### ThreeMFLoader

`availableExtensions` (excluded: raw-javascript), `addExtension` (excluded: raw-javascript)

### TransformControls

`mode` (partial), `space` (partial)

### UniformsGroup

`uniforms` (partial)

### UnrealBloomPass

`needsUpdate` (excluded: not-at-runtime), `renderTargetsHorizontal` (excluded: pass-internal), `renderTargetsVertical` (excluded: pass-internal), `nMips` (excluded: pass-internal), `renderTargetBright` (excluded: pass-internal), `highPassUniforms` (excluded: pass-internal), `materialHighPassFilter` (excluded: pass-internal), `separableBlurMaterials` (excluded: pass-internal), `compositeMaterial` (excluded: pass-internal), `copyUniforms` (excluded: pass-internal), `blendMaterial` (excluded: pass-internal)

### ViewHelper

`location` (partial)

### VolumeSlice

`canvasBuffer` (excluded: algorithm-internal), `ctx` (excluded: algorithm-internal), `ctxBuffer` (excluded: algorithm-internal), `sliceAccess` (excluded: algorithm-internal)

### WebGL

`static getErrorMessage` (excluded: not-at-runtime)

### WebGLCapabilities

`constructor` (excluded: renderer-internal)

### WebGLInfo

`constructor` (excluded: renderer-internal), `memory` (partial), `programs` (partial), `render` (partial), `update` (excluded: renderer-internal)

### WebGLRenderer

`shadowMap` (partial), `renderLists` (excluded: renderer-internal), `state` (excluded: renderer-internal), `xr` (excluded: xr), `setNodesHandler` (excluded: webgpu)

### WebGLUtils

`constructor` (excluded: renderer-internal), `convert` (excluded: renderer-internal)

