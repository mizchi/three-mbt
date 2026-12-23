// Environments, helpers, special objects, probe lighting, cascaded shadows and
// the simulation or animation classes of examples/jsm/misc.
import { m, p, expr, nullable, upcast, node, cls } from '../helpers.mjs';
import { call } from '../core_gaps.mjs';
import { group, props, readonly, maybe, uniform, liveUniform, documented, upstream } from './support.mjs';

const { addon, functions, fn, module } = group('addon-scene');
const mesh = () => [...node(), upcast('mesh', 'Mesh')];
const support = names => ({ imports: [['./addon-support.js', names]] });
const three = (...names) => ['three', names];
const disposable = m('dispose');

const environments = [
  ...[['RoomEnvironment', ''], ['DebugEnvironment', ''], ['ColorEnvironment', 'color? : Int = 0xffffff']]
    .map(([type, args]) => addon(`environments/${type}`, type, args, [...node(), upcast('scene', 'Scene'), disposable])),
];

const helpers = [
  addon('helpers/AnimationPathHelper', 'AnimationPathHelper',
    'root : Object3D, clip : AnimationClip, object : Object3D, color? : Int = 0x00ff00, marker_color? : Int = 0xff0000, divisions? : Int = 100, show_markers? : Bool = true, marker_size? : Double = 5', [
      ...node(), p('root', 'Object3D'), p('clip', 'AnimationClip'), p('object', 'Object3D'), p('divisions', 'Int'), p('line', 'Line'),
      nullable('points', '', 'Points', 'self.points'), call('setColor', 'color : Int'), call('setMarkerColor', 'color : Int'), disposable,
    ], {
      build: `(() => {
  const helper = new AnimationPathHelper(root, clip, object, { color, markerColor: marker_color, divisions, showMarkers: show_markers, markerSize: marker_size });
  if (!helper.line) throw new Error('The clip has no track named ' + object.uuid + '.position');
  return helper;
})()`, factory: { throws: 'AnimationError', doc: 'Draws the path of `object`. Fails unless the clip has a track named `<uuid>.position`.' } }),
  addon('helpers/LightProbeHelper', 'LightProbeHelper', 'light_probe : LightProbe, size? : Double = 1',
    [...mesh(), ...props('LightProbe', 'lightProbe'), ...props('Double', 'size'), disposable]),
  addon('helpers/LightProbeGridHelper', 'LightProbeGridHelper', 'probes : LightProbeGrid, sphere_size? : Double = 0.12',
    [...node(), upcast('instanced_mesh', 'InstancedMesh'), ...props('LightProbeGrid', 'probes'), m('update'), disposable]),
  addon('helpers/OctreeHelper', 'OctreeHelper', 'octree : Octree, color? : Int = 0xffff00',
    [...node(), upcast('line_segments', 'LineSegments'), ...props('Octree', 'octree'), ...props('Int', 'color'), m('update'), disposable]),
  addon('helpers/RectAreaLightHelper', 'RectAreaLightHelper', 'light : RectAreaLight, color? : Int', [
    ...node(), upcast('line', 'Line'), p('light', 'RectAreaLight'),
    documented('None follows the color and intensity of the light.', nullable('color', '', 'Int', 'self.color')),
    { name: 'set_color', option: 'Int', expression: '{ self.color = value ?? undefined; }' }, disposable,
  ], { build: 'new RectAreaLightHelper(light, color)' }),
  addon('helpers/TextureHelper', 'TextureHelper', 'texture : Texture, width? : Double = 1, height? : Double = 1, depth? : Double = 1',
    [...mesh(), p('texture', 'Texture'), disposable]),
  addon('helpers/ViewHelper', 'ViewHelper', 'camera : Camera, canvas : Canvas', [
    ...node(), p('camera', 'Camera'), ...props('Bool', 'animating'), ...props('Vector3', 'center'),
    documented('Draws the gizmo over the last frame. Set auto_clear to false on the renderer and clear by hand.', m('render', 'renderer : WebGLRenderer')),
    { ...documented('Client coordinates of a pointer event. True when an axis was hit; the camera then turns while update() runs.',
      expr('handle_click', 'client_x : Double, client_y : Double', 'Bool', 'self.handleClick({ clientX: client_x, clientY: client_y })')) },
    m('update', 'delta_seconds : Double'), call('setLabels', 'x : String, y : String, z : String'),
    call('setLabelStyle', 'font : String, color : String, radius : Double'),
    documented('Distance in CSS pixels from the element edges; top and left win over bottom and right.',
      expr('set_location', 'top? : Double, right? : Double = 0, bottom? : Double = 0, left? : Double', 'Unit', '{ Object.assign(self.location, { top, right, bottom, left }); }')),
    disposable,
  ], { factories: [{ name: 'with_element', args: 'camera : Camera, element : HtmlElement', build: 'new ViewHelper(camera, element)' }] }),
];

const mirror = 'color? : Int = 0x7f7f7f, texture_width? : Int = 512, texture_height? : Int = 512, clip_bias? : Double = 0';
const mirrorOptions = 'color, textureWidth: texture_width, textureHeight: texture_height, clipBias: clip_bias';
const target = call('getRenderTarget', '', 'WebGLRenderTarget');
const objects = [
  addon('objects/GroundedSkybox', 'GroundedSkybox', 'map : Texture, height : Double, radius : Double, resolution? : Int = 128', mesh(),
    { factory: { throws: 'ModelingError', doc: 'Fails unless height, radius and resolution are positive.' } }),
  addon('objects/Lensflare', 'Lensflare', '', [...mesh(), call('addElement', 'element : LensflareElement'), disposable]),
  addon('objects/Lensflare', 'LensflareElement', 'texture : Texture, size? : Double = 1, distance? : Double = 0, color? : Int = 0xffffff', [
    ...props('Texture', 'texture'), ...props('Double', 'size distance'), ...props('Color', 'color'),
  ], { build: 'new LensflareElement(texture, size, distance, new Color(color))', imports: [three('Color')] }),
  addon('objects/MarchingCubes', 'MarchingCubes',
    'resolution : Int, material : Material, enable_uvs? : Bool = false, enable_colors? : Bool = false, max_poly_count? : Int = 10000', [
      ...mesh(), ...readonly('Int', 'resolution size count'), ...props('Bool', 'enableUvs enableColors'), ...props('Double', 'isolation'),
      m('init', 'resolution : Int'), m('reset'), documented('Triangulates the field. Call after changing it.', m('update')),
      { ...expr('add_ball', 'x : Double, y : Double, z : Double, strength : Double, subtract : Double, color? : Color', 'Unit',
        'self.addBall(x, y, z, strength, subtract, color)'), upstream: 'addBall' },
      ...['X', 'Y', 'Z'].map(axis => m(`add_plane_${axis.toLowerCase()}`, 'strength : Double, subtract : Double', 'Unit', `addPlane${axis}`)),
      call('setCell', 'x : Int, y : Int, z : Int, value : Double'), call('getCell', 'x : Int, y : Int, z : Int', 'Double'), m('blur', 'intensity : Double'),
      expr('field', '', 'FixedArray[Double]', 'Array.from(self.field)'),
    ], { instanceMethods: true }),
  addon('objects/Reflector', 'Reflector', `geometry : BufferGeometry, ${mirror}, multisample? : Int = 4`, [
    ...mesh(), target, ...props('Bool', 'forceUpdate'), call('getReflectionCamera', 'camera : Camera', 'Camera'), disposable,
  ], { build: `new Reflector(geometry, { ${mirrorOptions}, multisample })`, instanceMethods: true }),
  addon('objects/ReflectorForSSRPass', 'ReflectorForSSRPass', `geometry : BufferGeometry, ${mirror}, use_depth_texture? : Bool = false, resolution? : Vector2`, [
    ...mesh(), target, ...props('Bool', 'needsUpdate distanceAttenuation fresnel'), ...props('Double', 'maxDistance opacity'), ...props('Color', 'color'), ...props('Vector2', 'resolution'),
    { ...documented('SSRPass calls this before each frame.', m('do_render', 'renderer : WebGLRenderer, scene : Scene, camera : Camera', 'Unit', 'doRender')) }, disposable,
  ], { build: `new ReflectorForSSRPass(geometry, { ${mirrorOptions}, useDepthTexture: use_depth_texture, resolution: resolution })`, instanceMethods: true,
    factory: { doc: 'A mirror for the ground plane: everything below y = 0 is clipped from the reflection.' } }),
  addon('objects/Refractor', 'Refractor', `geometry : BufferGeometry, ${mirror}, multisample? : Int = 4`,
    [...mesh(), target, p('camera', 'PerspectiveCamera'), disposable], { build: `new Refractor(geometry, { ${mirrorOptions}, multisample })`, instanceMethods: true }),
  addon('objects/ShadowMesh', 'ShadowMesh', 'mesh : Mesh', [
    ...mesh(), documented('The light is homogeneous: w is 1 for a point light and near 0 for a directional light.', m('update', 'plane : Plane, light_position : Vector4')),
  ]),
  addon('objects/Sky', 'Sky', '', [
    ...mesh(), p('material', 'ShaderMaterial'), expr('uniforms', '', 'Uniforms', 'self.material.uniforms'), ...liveUniform('Vector3', 'sunPosition up', 'material.uniforms'),
    ...uniform('Double', 'turbidity rayleigh mieCoefficient mieDirectionalG cloudScale cloudSpeed cloudCoverage cloudDensity cloudElevation time', 'material.uniforms'),
    documented('Whether the sun disc is drawn.', expr('show_sun_disc', '', 'Bool', '!!self.material.uniforms.showSunDisc.value')),
    expr('set_show_sun_disc', 'value : Bool', 'Unit', '{ self.material.uniforms.showSunDisc.value = value ? 1 : 0; }'),
  ]),
  addon('objects/Water', 'Water',
    `geometry : BufferGeometry, normal_map : Texture, texture_width? : Int = 512, texture_height? : Int = 512, clip_bias? : Double = 0, alpha? : Double = 1, time? : Double = 0, sun_direction? : Vector3, sun_color? : Int = 0xffffff, water_color? : Int = 0x7f7f7f, eye? : Vector3, distortion_scale? : Double = 20, side? : Side = FrontSide, fog? : Bool = false`, [
      ...mesh(), p('material', 'ShaderMaterial'), expr('uniforms', '', 'Uniforms', 'self.material.uniforms'), ...liveUniform('Vector3', 'sunDirection eye', 'material.uniforms'),
      ...liveUniform('Color', 'sunColor waterColor', 'material.uniforms'), ...uniform('Double', 'alpha time size distortionScale', 'material.uniforms'),
    ], {
      build: `new Water(geometry, { waterNormals: normal_map, textureWidth: texture_width, textureHeight: texture_height, clipBias: clip_bias, alpha, time, sunColor: sun_color, waterColor: water_color, distortionScale: distortion_scale, side, fog, ...(sun_direction && { sunDirection: sun_direction }), ...(eye && { eye }) })`,
      factory: { doc: 'The normal map must repeat: set both wrap modes to RepeatWrapping. Advance time() every frame.' },
    }),
  addon('objects/Water2', 'Water2',
    'geometry : BufferGeometry, normal_map0 : Texture, normal_map1 : Texture, color? : Int = 0xffffff, texture_width? : Int = 512, texture_height? : Int = 512, clip_bias? : Double = 0, flow_direction? : Vector2, flow_speed? : Double = 0.03, reflectivity? : Double = 0.02, scale? : Double = 1, flow_map? : Texture', [
      ...mesh(), p('material', 'ShaderMaterial'), expr('uniforms', '', 'Uniforms', 'self.material.uniforms'), ...uniform('Double', 'reflectivity', 'material.uniforms'), ...liveUniform('Color', 'color', 'material.uniforms'),
    ], {
      className: 'Water',
      build: `new WaterAsWater2(geometry, { color, textureWidth: texture_width, textureHeight: texture_height, clipBias: clip_bias, flowSpeed: flow_speed, reflectivity, scale, normalMap0: normal_map0, normalMap1: normal_map1, ...(flow_direction && { flowDirection: flow_direction }), ...(flow_map && { flowMap: flow_map }) })`,
      factory: { doc: 'Flowing water of objects/Water2.js. A flow map replaces the constant flow direction.' },
    }),
];

const lighting = [
  addon('lighting/LightProbeGrid', 'LightProbeGrid',
    'width? : Double = 1, height? : Double = 1, depth? : Double = 1, width_probes? : Int, height_probes? : Int, depth_probes? : Int', [
      ...node(), ...props('Double', 'width height depth'), p('resolution', 'Vector3'), p('bounding_box', 'Box3', 'boundingBox'),
      documented('The baked irradiance atlas; None before bake().', nullable('texture', '', 'Data3DTexture', 'self.texture')),
      call('getProbePosition', 'x : Int, y : Int, z : Int, target : Vector3', 'Vector3'), call('updateBoundingBox'),
      documented('Renders the scene from every probe. Add the grid to the scene so that lit materials sample it.', {
        ...expr('bake', 'renderer : WebGLRenderer, scene : Scene, cubemap_size? : Int = 8, near? : Double = 0.1, far? : Double = 100, bounces? : Int = 0', 'Unit',
          'self.bake(renderer, scene, { cubemapSize: cubemap_size, near, far, bounces })'), upstream: 'bake' }), disposable,
    ], { build: 'new LightProbeGrid(width, height, depth, width_probes, height_probes, depth_probes)' }),
  functions('lights/LightProbeGenerator', 'LightProbeGenerator', [
    fn('fromCubeTexture', 'texture : CubeTexture', 'LightProbe', 'LightProbeGenerator.fromCubeTexture(texture)',
      { throws: 'RenderError', doc: 'Reads the six images through a 2D canvas, so they must be loaded and same-origin.' }),
    fn('fromCubeRenderTarget', 'renderer : WebGLRenderer, target : WebGLCubeRenderTarget', 'LightProbe',
      'LightProbeGenerator.fromCubeRenderTarget(renderer, target)', { throws: 'RenderError', async: true }),
  ], { imports: [['three/addons/lights/LightProbeGenerator.js', ['LightProbeGenerator']]], namespace: false }),
  addon('csm/CSM', 'CSM',
    'camera : Camera, parent : Object3D, cascades? : Int = 3, max_far? : Double = 100000, mode? : CascadeSplit = PracticalSplit, custom_split? : (Int, Double, Double) -> FixedArray[Double], shadow_map_size? : Int = 2048, shadow_bias? : Double = 0.000001, light_direction? : Vector3, light_intensity? : Double = 3, light_near? : Double = 1, light_far? : Double = 2000, light_margin? : Double = 200', [
      p('camera', 'Camera'), expr('set_camera', 'value : Camera', 'Unit', '{ self.camera = value; }'), p('parent', 'Object3D'), p('cascades', 'Int'),
      ...props('Double', 'maxFar shadowBias lightIntensity lightNear lightFar lightMargin'), p('shadow_map_size', 'Int', 'shadowMapSize'),
      ...props('Vector3', 'lightDirection'), ...props('Bool', 'fade'), expr('breaks', '', 'FixedArray[Double]', 'self.breaks.slice()'),
      expr('lights', '', 'FixedArray[DirectionalLight]', 'self.lights.slice()'), p('main_frustum', 'CSMFrustum', 'mainFrustum'),
      expr('frustums', '', 'FixedArray[CSMFrustum]', 'self.frustums.slice()'),
      documented('Adds the cascade code to a lit material. Call before its first render.', call('setupMaterial', 'material : Material')),
      documented('Moves the cascade lights. Call every frame after the camera moved.', m('update')),
      documented('Recomputes the splits after the camera projection, max_far or fade changed.', call('updateFrustums')),
      documented('Removes the lights from the parent.', m('remove')), disposable,
      documented('Applied by update_frustums().', expr('set_mode', 'value : CascadeSplit', 'Unit', '{ self.mode = ["uniform", "logarithmic", "practical"][value]; }')),
      { ...documented('Fractions of the far distance, ascending and ending with 1. Receives the cascade count, near and far.',
        expr('set_custom_split', 'split : (Int, Double, Double) -> FixedArray[Double]', 'Unit',
          "{ self.mode = 'custom'; self.customSplitsCallback = (cascades, near, far, breaks) => { breaks.push(...split(cascades, near, far)); }; }")), upstream: ['customSplitsCallback', 'mode'] },
      { ...documented('None for a custom split.', nullable('mode', '', 'CascadeSplit', '{ const index = ["uniform", "logarithmic", "practical"].indexOf(self.mode); return index < 0 ? null : index; }')), upstream: 'mode' },
    ], {
      build: `new CSM({ camera, parent, cascades, maxFar: max_far, mode: custom_split ? 'custom' : ['uniform', 'logarithmic', 'practical'][mode], shadowMapSize: shadow_map_size, shadowBias: shadow_bias, lightIntensity: light_intensity, lightNear: light_near, lightFar: light_far, lightMargin: light_margin, ...(light_direction && { lightDirection: light_direction }), ...(custom_split && { customSplitsCallback: (count, near, far, breaks) => { breaks.push(...custom_split(count, near, far)); } }) })`,
      factory: { doc: 'Cascaded shadow maps. Replaces shared shader chunks for the whole page: create it before any lit material compiles, and do not combine it with LightProbeGrid. A numeric 0 selects the default.' },
    }),
  addon('csm/CSMFrustum', 'CSMFrustum', 'projection? : Matrix4, max_far? : Double = 10000, coordinate_system? : CoordinateSystem = WebGL, reversed_depth? : Bool = false', [
    documented('Live corner vectors: top right, bottom right, bottom left, top left.', upstream('vertices', p('near_vertices', 'FixedArray[Vector3]', 'vertices.near'))),
    upstream('vertices', p('far_vertices', 'FixedArray[Vector3]', 'vertices.far')),
    expr('set_from_projection_matrix', 'matrix : Matrix4, max_far : Double', 'Unit', '{ self.setFromProjectionMatrix(matrix, max_far); }'),
    documented('Break fractions as in CSM::breaks().', upstream('split', expr('split', 'breaks : FixedArray[Double]', 'FixedArray[CSMFrustum]', '{ const target = []; self.split(breaks, target); return target; }'))),
    call('toSpace', 'matrix : Matrix4, target : CSMFrustum'), documented('Clip-space depth of the near and far planes.', p('z_near', 'Double', 'zNear')), p('z_far', 'Double', 'zFar'),
  ], { build: 'new CSMFrustum({ webGL: coordinate_system === 2000, reversedDepth: reversed_depth, ...(projection && { projectionMatrix: projection, maxFar: max_far }) })' }),
  addon('csm/CSMHelper', 'CSMHelper', 'csm : CSM', [
    ...node(), upcast('group', 'Group'), p('csm', 'CSM'), ...props('Bool', 'displayFrustum displayPlanes displayShadowBounds'),
    documented('Applies the display flags.', call('updateVisibility')), m('update'), disposable,
  ]),
];

const animation = 'moving : String, idle : String, jump : String, attack : String, crouch_move : String, crouch_idle : String, crouch_attack : String';
const parts = 'base_url : String, body : String, skins : FixedArray[String], weapon_models : FixedArray[String], weapon_skins : FixedArray[String]';
const loadParts = extra => `{ if (weapon_models.length !== weapon_skins.length) throw new RangeError('Each weapon needs a model and a skin'); self.onLoadComplete = on_load; self.loadParts({ baseUrl: base_url, body, skins, weapons: weapon_models.map((model, index) => [model, weapon_skins[index]])${extra} }); }`;
const loadDoc = 'Loads base_url + body, base_url + weapon models and base_url + "skins/" + textures. on_load does not run when a file fails; three.js then logs the error.';
const character = [
  p('root', 'Object3D'), ...props('Double', 'scale'), nullable('mesh_body', '', 'Mesh', 'self.meshBody'), nullable('mesh_weapon', '', 'Mesh', 'self.meshWeapon'),
  ...props('Double', 'animationFPS'),
  ...['skinsBody', 'skinsWeapon'].map(js => expr(js === 'skinsBody' ? 'skins_body' : 'skins_weapon', '', 'FixedArray[Texture]', `self.${js}.slice()`)),
  expr('weapons', '', 'FixedArray[Mesh]', 'self.weapons.slice()'), p('load_counter', 'Int', 'loadCounter'),
  call('setPlaybackRate', 'rate : Double'), call('setWireframe', 'enabled : Bool'), call('setSkin', 'index : Int'), call('setWeapon', 'index : Int'), m('update', 'delta_seconds : Double'),
];
const track = names => names.map(([js, args, returns = 'Unit']) => m(js.replace(/FPS/, '_fps').replace(/([a-z])([A-Z])/g, '$1_$2').toLowerCase(), `name : String${args ? `, ${args}` : ''}`, returns, js));
const misc = [
  addon('misc/Gyroscope', 'Gyroscope', '', node()),
  addon('misc/ConvexObjectBreaker', 'ConvexObjectBreaker', 'min_size_for_break? : Double = 1.4, small_delta? : Double = 0.0001', [
    documented('Stores mass, velocities and the breakable flag in the user data of a convex mesh with flat normals.',
      call('prepareBreakableObject', 'mesh : Mesh, mass : Double, velocity : Vector3, angular_velocity : Vector3, breakable : Bool')),
    call('subdivideByImpact', 'mesh : Mesh, point : Vector3, normal : Vector3, max_radial_iterations : Int, max_random_iterations : Int', 'FixedArray[Mesh]'),
    { ...expr('cut_by_plane', 'mesh : Mesh, plane : Plane', 'ConvexCut',
      '{ const output = { object1: null, object2: null }; const count = self.cutByPlane(mesh, plane, output); return { count, ...output }; }'), upstream: 'cutByPlane' },
  ]),
  cls('ConvexCut', '', [p('count', 'Int'), nullable('object1', '', 'Mesh', 'self.object1'), nullable('object2', '', 'Mesh', 'self.object2')], { factory: null }),
  addon('misc/GPUComputationRenderer', 'GPUComputationRenderer', 'width : Int, height : Int, renderer : WebGLRenderer', [
    documented('Float (default) or HalfFloat. Set before init().', call('setDataType', 'data_type : TextureDataType', 'GPUComputationRenderer')),
    documented('The shader reads the variables it depends on as sampler2D uniforms and finds its size in the `resolution` define.',
      call('addVariable', 'name : String, fragment_shader : String, initial_value : Texture', 'GPUComputationVariable')),
    expr('set_variable_dependencies', 'variable : GPUComputationVariable, dependencies : FixedArray[GPUComputationVariable]', 'Unit', 'self.setVariableDependencies(variable, dependencies.slice())'),
    { ...expr('init', '', 'Unit', '{ const error = self.init(); if (error !== null) throw error; }'), throws: 'RenderError' },
    m('compute'), call('getCurrentRenderTarget', 'variable : GPUComputationVariable', 'WebGLRenderTarget'),
    call('getAlternateRenderTarget', 'variable : GPUComputationVariable', 'WebGLRenderTarget'), call('addResolutionDefine', 'material : ShaderMaterial'),
    { ...expr('create_shader_material', 'fragment_shader : String, uniforms? : Uniforms', 'ShaderMaterial', 'self.createShaderMaterial(fragment_shader, uniforms)'), upstream: 'createShaderMaterial' },
    { ...expr('create_render_target', 'width? : Int, height? : Int, wrap_s? : Wrapping = ClampToEdgeWrapping, wrap_t? : Wrapping = ClampToEdgeWrapping, min_filter? : MinificationFilter = Nearest, mag_filter? : MagnificationFilter = Nearest', 'WebGLRenderTarget',
      'self.createRenderTarget(width, height, wrap_s, wrap_t, min_filter, mag_filter)'), upstream: 'createRenderTarget' },
    documented('A zero-filled RGBA float texture of the computation size.', call('createTexture', '', 'DataTexture')),
    { ...documented('Fails unless there are exactly four values per texel.', expr('create_texture_from', 'values : FixedArray[Double]', 'DataTexture',
      "{ const texture = self.createTexture(); if (values.length !== texture.image.data.length) throw new RangeError('Expected ' + texture.image.data.length + ' values'); texture.image.data.set(values); return texture; }")),
      throws: 'RenderError', upstream: 'createTexture' },
    call('renderTexture', 'input : Texture, output : WebGLRenderTarget'), call('doRenderTarget', 'material : Material, output : WebGLRenderTarget'), disposable,
  ], { instanceMethods: true }),
  cls('GPUComputationVariable', '', [
    p('name', 'String'), p('material', 'ShaderMaterial'), p('initial_value_texture', 'Texture', 'initialValueTexture'),
    ...props('Wrapping', 'wrapS wrapT').filter(({ name }) => name.startsWith('set_')).map(method => documented('Applied by GPUComputationRenderer::init().', method)),
    ...props('MinificationFilter', 'minFilter'), ...props('MagnificationFilter', 'magFilter'),
    expr('dependencies', '', 'FixedArray[GPUComputationVariable]', '(self.dependencies ?? []).slice()'), expr('render_targets', '', 'FixedArray[WebGLRenderTarget]', 'self.renderTargets.slice()'),
  ], { factory: null }),
  addon('misc/MorphAnimMesh', 'MorphAnimMesh', 'geometry : BufferGeometry, material : Material', [
    ...mesh(), p('mixer', 'AnimationMixer'), nullable('active_action', '', 'AnimationAction', 'self.activeAction'), call('setDirectionForward'), call('setDirectionBackward'),
    { ...documented('Fails when the geometry has no clip of that name.', call('playAnimation', 'name : String, fps : Double')), throws: 'AnimationError' },
    call('updateAnimation', 'delta_seconds : Double'),
  ]),
  addon('misc/MorphBlendMesh', 'MorphBlendMesh', 'geometry : BufferGeometry, material : Material', [
    ...mesh(), documented('One animation per name prefix of the morph targets, such as run_000.', call('autoCreateAnimations', 'fps : Double')),
    ...track([['createAnimation', 'start : Int, end : Int, fps : Double'], ['setAnimationDirectionForward'], ['setAnimationDirectionBackward'], ['setAnimationFPS', 'fps : Double'],
      ['setAnimationDuration', 'seconds : Double'], ['setAnimationWeight', 'weight : Double'], ['setAnimationTime', 'seconds : Double'],
      ['getAnimationTime', '', 'Double'], ['getAnimationDuration', '', 'Double'], ['playAnimation'], ['stopAnimation']]),
    upstream(['animationsList', 'animationsMap'], expr('animation_names', '', 'FixedArray[String]', 'Object.keys(self.animationsMap)')), m('update', 'delta_seconds : Double'),
  ], { factory: { throws: 'AnimationError', doc: 'Fails when the geometry has no morph targets.' } }),
  addon('misc/MD2Character', 'MD2Character', '', [
    ...character, documented(loadDoc, { ...upstream(['loadParts', 'onLoadComplete'], expr('load_parts', `${parts}, on_load : () -> Unit`, 'Unit', loadParts(''))), throws: 'LoadError' }),
    call('setAnimation', 'name : String'), call('syncWeaponAnimation'), nullable('mixer', '', 'AnimationMixer', 'self.mixer'),
    upstream('activeAnimation', nullable('active_animation', '', 'String', 'self.activeAnimationClipName')),
  ]),
  addon('misc/MD2CharacterComplex', 'MD2CharacterComplex', '', [
    ...character, documented(loadDoc, { ...upstream(['loadParts', 'onLoadComplete', 'animations'], expr('load_parts', `${parts}, animations : MD2Animations, walk_speed : Double, crouch_speed : Double, on_load : () -> Unit`, 'Unit',
      loadParts(', animations, walkSpeed: walk_speed, crouchSpeed: crouch_speed'))), throws: 'LoadError' }),
    ...props('Double', 'transitionFrames maxSpeed maxReverseSpeed frontAcceleration backAcceleration frontDeceleration angularSpeed speed bodyOrientation walkSpeed crouchSpeed'),
    ...maybe('MD2Controls', 'controls'), nullable('current_skin', '', 'Int', 'self.currentSkin'), expr('meshes', '', 'FixedArray[MorphBlendMesh]', 'self.meshes.slice()'),
    call('enableShadows', 'enabled : Bool'), call('setVisible', 'visible : Bool'), call('shareParts', 'original : MD2CharacterComplex'), call('setAnimation', 'name : String'),
    nullable('active_animation', '', 'String', 'self.activeAnimation'), nullable('old_animation', '', 'String', 'self.oldAnimation'),
    call('updateAnimations', 'delta_seconds : Double'), call('updateBehaviors'), call('updateMovementModel', 'delta_seconds : Double'),
  ]),
  cls('MD2Animations', animation, [], { factory: { name: 'MD2Animations', module: 'addon-scene', js: 'mD2Animations', args: animation,
    build: '({ move: moving, idle, jump, attack, crouchMove: crouch_move, crouchIdle: crouch_idle, crouchAttack: crouch_attack })', doc: 'Animation names that MD2CharacterComplex plays for each behavior.' } }),
  cls('MD2Controls', '', props('Bool', 'crouch jump attack moveForward moveBackward moveLeft moveRight'), { factory: { name: 'MD2Controls', module: 'addon-scene', js: 'mD2Controls', args: '',
    build: '({ crouch: false, jump: false, attack: false, moveForward: false, moveBackward: false, moveLeft: false, moveRight: false })', doc: 'Pressed-key flags that MD2CharacterComplex reads in update().' } }),
  addon('misc/ProgressiveLightMap', 'ProgressiveLightMap', 'renderer : WebGLRenderer, resolution? : Int = 1024', [
    p('resolution', 'Int', 'res'), documented('Unwraps the objects into one shared light map. Every mesh needs uv coordinates; lights go in the same list.', call('addObjectsToLightMap', 'objects : FixedArray[Object3D]')),
    { ...documented('Accumulates one sample. Move the lights a little between calls.', expr('update', 'camera : Camera, blend_window? : Double = 100, blur_edges? : Bool = true', 'Unit', 'self.update(camera, blend_window, blur_edges)')), upstream: 'update' },
    { ...expr('show_debug_lightmap', 'visible : Bool, position? : Vector3', 'Unit', 'self.showDebugLightmap(visible, position)'), upstream: 'showDebugLightmap' },
    ...['1', '2'].map(n => p(`target${n}`, 'WebGLRenderTarget', `progressiveLightMap${n}`)), disposable,
  ]),
  ...[['RollerCoasterGeometry', 'curve : Curve3, divisions : Int'], ['RollerCoasterLiftersGeometry', 'curve : Curve3, divisions : Int'],
    ['RollerCoasterShadowGeometry', 'curve : Curve3, divisions : Int'], ['SkyGeometry', ''], ['TreesGeometry', 'landscape : Mesh']]
    .map(([type, args]) => addon('misc/RollerCoaster', type, args, [upcast('buffer_geometry', 'BufferGeometry')])),
  addon('misc/TubePainter', 'TubePainter', '', [
    p('mesh', 'Mesh'), documented('Starts a new tube.', call('moveTo', 'position : Vector3')), documented('Continues the tube with the current size and color.', call('lineTo', 'position : Vector3')),
    call('setSize', 'size : Double'), call('setColor', 'color : Color'), documented('Uploads what was drawn since the last call.', m('update')),
  ], { instanceMethods: true }),
  addon('misc/Volume', 'Volume', 'x_length : Int, y_length : Int, z_length : Int, data_type : VolumeDataType, bytes : Bytes', [
    ...readonly('Int', 'xLength yLength zLength'), ...props('Double', 'lowerThreshold upperThreshold windowLow windowHigh'),
    ...['spacing', 'offset'].flatMap(name => [expr(name, '', 'FixedArray[Double]', `self.${name}.slice()`), expr(`set_${name}`, 'x : Double, y : Double, z : Double', 'Unit', `{ self.${name} = [x, y, z]; }`)]),
    expr('axis_order', '', 'FixedArray[String]', 'self.axisOrder.slice()'), p('matrix', 'Matrix4'), p('data_length', 'Int', 'data.length'), expr('values', '', 'FixedArray[Double]', 'Array.from(self.data)'),
    call('getData', 'i : Int, j : Int, k : Int', 'Double'), m('access', 'i : Int, j : Int, k : Int', 'Int'), call('reverseAccess', 'index : Int', 'FixedArray[Double]'),
    documented('Replaces every value in place. Receives the value and its index.', upstream('map', expr('map', 'transform : (Double, Int) -> Double', 'Volume', 'self.map((value, index) => transform(value, index))'))),
    documented('Draws one slice to a canvas-backed mesh. Needs a browser document.', { ...expr('extract_slice', 'axis : VolumeAxis, index : Int', 'VolumeSlice', "extractSlice(self, axis, index)"), throws: 'LoadError', upstream: ['extractSlice', 'extractPerpendicularPlane'], module, ...support(['extractSlice']) }),
    expr('slices', '', 'FixedArray[VolumeSlice]', 'self.sliceList.slice()'), call('repaintAllSlices', '', 'Volume'), call('computeMinMax', '', 'FixedArray[Double]'),
  ].flat(), { build: 'createVolume(x_length, y_length, z_length, data_type, bytes)', factory: { throws: 'LoadError', doc: 'Native-endian voxels, x first. Fails unless the byte count matches. The window starts at the data range.' },
    ...support(['createVolume']) }),
  addon('misc/VolumeSlice', 'VolumeSlice', '', [
    p('volume', 'Volume'), p('mesh', 'Mesh'), p('canvas', 'Canvas'), ...props('Int', 'index'), ...props('Bool', 'geometryNeedsUpdate'), p('i_length', 'Int', 'iLength'), p('j_length', 'Int', 'jLength'), p('matrix', 'Matrix4'),
    { ...expr('axis', '', 'VolumeAxis', "['x', 'y', 'z'].indexOf(self.axis)"), upstream: 'axis' }, documented('Redraws after the index, window or thresholds changed.', m('repaint')), call('updateGeometry'),
  ], { factory: null }),
];

const optimizers = [
  addon('utils/SceneOptimizer', 'SceneOptimizer', 'scene : Scene, debug? : Bool = false', [
    p('scene', 'Scene'), ...props('Bool', 'debug'), documented('Merges meshes with equal materials into BatchedMesh objects, in place.', call('toBatchedMesh', '', 'Scene')),
    call('removeEmptyNodes', 'object : Object3D'), upstream('disposeMeshes', expr('dispose_meshes', 'meshes : FixedArray[Mesh]', 'Unit', 'self.disposeMeshes(new Set(meshes))')),
  ], { build: 'new SceneOptimizer(scene, { debug })' }),
  addon('utils/ShadowMapViewer', 'ShadowMapViewer', 'light : Light', [
    ...props('Bool', 'enabled'), ...['width', 'height'].map(name => upstream('size', p(name, 'Double', `size.${name}`))), ...['x', 'y'].map(name => upstream('position', p(name, 'Double', `position.${name}`))),
    upstream('size', expr('set_size', 'width : Double, height : Double', 'Unit', 'self.size.set(width, height)')),
    documented('Pixels from the top left corner of the window.', upstream('position', expr('set_position', 'x : Double, y : Double', 'Unit', 'self.position.set(x, y)'))),
    documented('Draws over the last frame once the light has a shadow map.', m('render', 'renderer : WebGLRenderer')), m('update'), call('updateForWindowResize'),
  ], { instanceMethods: true }),
];

export const addonScene = [...environments, ...helpers, ...objects, ...lighting, ...misc, ...optimizers];
